#!/usr/bin/env bun
/**
 * Captures the art review stations of a city (art_stations.json) in headless Chrome, one JPEG per station, for the
 * pixel gate (art_frame_gate.py) and the reference review (SKILL.md).
 *
 *   bun .agents/skills/tiny-glade-city-art-direction/scripts/capture_art_stations.ts --out scratch/art-review/latest
 *       [--base http://localhost:3040] [--only 320-forum,320-subura-walk] [--years 320] [--settle 9000] [--max-settle 45000] [--port 9473]
 *
 * The page must be served by a running dev or production server. Use `localhost`, never `127.0.0.1`: Next blocks dev
 * resources for other origins and the page reloads for ever. Headless Chrome draws with the GPU (Metal on macOS);
 * frames are 1600 x 1000 at device pixel ratio 1, the HUD and labels hidden, the clock frozen.
 */
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

interface Station {
  id: string
  kind: string
  year: number
  hour: number
  view?: string
  cam?: [number, number, number, number, number]
}
interface StationFile { route: string; stations: Station[] }

const HERE = path.dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2)
const option = (name: string, fallback: string): string => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback
}
const outDir = option('out', '')
if (!outDir) throw new Error('--out <dir> is required')
const base = option('base', 'http://localhost:3040')
if (base.includes('127.0.0.1')) throw new Error('use http://localhost:<port>, not 127.0.0.1 (the dev server reload-loops for other origins)')
const settleMs = Number(option('settle', '9000'))
/** the longest a station waits for its picture to stop changing after the settle time */
const maxSettleMs = Number(option('max-settle', '45000'))
const port = Number(option('port', '9473'))
const only = option('only', '').split(',').map(s => s.trim()).filter(Boolean)
const yearsOnly = option('years', '').split(',').map(s => s.trim()).filter(Boolean).map(Number)
const file = JSON.parse(readFileSync(option('stations', path.join(HERE, 'art_stations.json')), 'utf8')) as StationFile
const stations = file.stations.filter(s => (!only.length || only.includes(s.id)) && (!yearsOnly.length || yearsOnly.includes(s.year)))
if (!stations.length) throw new Error('no stations selected')

const W = 1600, H = 1000
mkdirSync(outDir, { recursive: true })
const sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms))

// Ensure local HTTP_PROXY settings never intercept localhost / 127.0.0.1 CDP or page fetches
const existingNoProxy = (process.env.NO_PROXY ?? process.env.no_proxy ?? '').split(',').map(s => s.trim()).filter(Boolean)
for (const host of ['localhost', '127.0.0.1']) {
  if (!existingNoProxy.includes(host)) existingNoProxy.push(host)
}
const mergedNoProxy = existingNoProxy.join(',')
process.env.NO_PROXY = mergedNoProxy
process.env.no_proxy = mergedNoProxy

const chrome = spawn(
  process.env.CHROME_BIN ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  [
    '--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${path.join(os.tmpdir(), `tg-art-stations-${port}`)}`,
    '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', `--window-size=${W},${H}`, '--hide-scrollbars', '--mute-audio',
    '--proxy-bypass-list=<-loopback>',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
    '--js-flags=--max-old-space-size=12000', 'about:blank',
  ],
  { stdio: 'ignore', env: { ...process.env, NO_PROXY: mergedNoProxy, no_proxy: mergedNoProxy } },
)

async function debuggerUrl(): Promise<string> {
  for (let i = 0; i < 150; i++) {
    const response = await fetch(`http://127.0.0.1:${port}/json/list`).catch(() => null)
    if (response?.ok) {
      const pages = (await response.json()) as { type: string; webSocketDebuggerUrl: string }[]
      const page = pages.find(p => p.type === 'page')
      if (page) return page.webSocketDebuggerUrl
    }
    await sleep(200)
  }
  throw new Error('headless Chrome did not start')
}

let failed = false
const ws = new WebSocket(await debuggerUrl())
await new Promise(resolve => ws.addEventListener('open', resolve, { once: true }))
let seq = 0
const pending = new Map<number, (message: { result?: Record<string, unknown>; error?: unknown }) => void>()
const consoleErrors = new Set<string>()
ws.addEventListener('message', event => {
  const message = JSON.parse(String(event.data)) as {
    id?: number; method?: string; result?: Record<string, unknown>; error?: unknown
    params?: { type?: string; args?: { value?: unknown; description?: string }[]; exceptionDetails?: { text?: string; exception?: { description?: string } } }
  }
  if (message.method === 'Runtime.consoleAPICalled' && message.params?.type === 'error') {
    consoleErrors.add((message.params.args ?? []).map(a => String(a.value ?? a.description ?? '')).join(' ').slice(0, 500))
  }
  if (message.method === 'Runtime.exceptionThrown') {
    consoleErrors.add(`exception: ${message.params?.exceptionDetails?.exception?.description ?? message.params?.exceptionDetails?.text ?? ''}`.slice(0, 700))
  }
  if (message.id !== undefined) {
    pending.get(message.id)?.(message)
    pending.delete(message.id)
  }
})
function send(method: string, params: Record<string, unknown> = {}): Promise<Record<string, unknown>> {
  const id = ++seq
  ws.send(JSON.stringify({ id, method, params }))
  return new Promise((resolve, reject) =>
    pending.set(id, message => (message.error ? reject(new Error(JSON.stringify(message.error))) : resolve(message.result ?? {}))),
  )
}
async function evaluate<T>(expression: string): Promise<T> {
  const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
  const thrown = result.exceptionDetails as { text?: string; exception?: { description?: string } } | undefined
  if (thrown) throw new Error(thrown.exception?.description ?? thrown.text ?? 'evaluate failed')
  return (result.result as { value: T }).value
}
async function waitReady(limitMs: number): Promise<void> {
  const t0 = Date.now()
  for (;;) {
    const ready = await evaluate<boolean>('Boolean(window.__tgReview && window.__tgReview.ready)').catch(() => false)
    if (ready) return
    if (Date.now() - t0 > limitMs) throw new Error(`the page was not ready after ${limitMs / 1000} s (is the server running, is the era baked?)`)
    await sleep(500)
  }
}

await send('Page.enable')
await send('Runtime.enable')
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false })

const byYear = new Map<number, Station[]>()
for (const s of stations) byYear.set(s.year, [...(byYear.get(s.year) ?? []), s])
const manifest: { id: string; kind: string; year: number; hour: number; file: string; triangles: number; calls: number }[] = []
for (const [year, list] of byYear) {
  await send('Page.navigate', { url: `${base}${file.route}?year=${year}&hour=${list[0].hour}&freeze=1&hud=0&labels=0` })
  await sleep(1500)
  await waitReady(Number(process.env.READY_MS ?? 180000))
  await evaluate('window.__tgReview.setPaused(true)')
  await evaluate('window.__tgReview.setLabels(false)')
  for (const s of list) {
    await evaluate('window.__tgReview.setPaused(true)')
    await evaluate(`window.__tgReview.setHour(${s.hour})`)
    const placed = s.cam
      ? await evaluate<boolean>(`(window.__tgReview.goto({ x: ${s.cam[0]}, z: ${s.cam[1]}, distance: ${s.cam[2]}, pitch: ${s.cam[3]}, heading: ${s.cam[4]} }), true)`)
      : await evaluate<boolean>(`window.__tgReview.view(${JSON.stringify(s.view)})`)
    if (!placed) {
      failed = true
      console.error(`FAIL ${s.id}: the page has no view "${s.view}"`)
      continue
    }
    // detail, paving relief, planting and shadows stream in after the camera lands: wait the settle time, then until
    // the picture stops changing. On a loaded machine the near detail of a quarter can take half a minute to arrive,
    // and a frame taken before it shows the far hulls (flat walls, one saturated colour: a false hot-orange failure,
    // art review 2026-12-03).
    await sleep(settleMs)
    let lastThumb = '', still = 0
    const deadline = Date.now() + maxSettleMs
    while (still < 2 && Date.now() < deadline) {
      const thumb = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: W, height: H, scale: 0.08 } })
      still = thumb.data === lastThumb ? still + 1 : 0
      lastThumb = thumb.data as string
      if (still < 2) await sleep(1500)
    }
    if (still < 2) console.warn(`  ${s.id}: still changing after ${maxSettleMs} ms (captured anyway)`)
    const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 92 })
    const name = `${s.id}.jpg`
    writeFileSync(path.join(outDir, name), Buffer.from(shot.data as string, 'base64'))
    const info = await evaluate<{ calls: number; triangles: number }>('window.__tgReview.renderInfo()')
    manifest.push({ id: s.id, kind: s.kind, year: s.year, hour: s.hour, file: name, triangles: info.triangles, calls: info.calls })
    console.log(`captured ${s.id}`)
  }
}
writeFileSync(path.join(outDir, 'capture.json'), JSON.stringify({ base, capturedAt: new Date().toISOString(), frames: manifest, consoleErrors: [...consoleErrors] }, null, 2))
chrome.kill()
if (consoleErrors.size) {
  failed = true
  console.error(`FAIL ${consoleErrors.size} console error(s):\n  ${[...consoleErrors].slice(0, 10).join('\n  ')}`)
}
console.log(failed ? 'art station capture: FAILED' : `art station capture: ${manifest.length} frames in ${outDir}`)
process.exit(failed ? 1 : 0)
