/**
 * HUD simplicity gate (static, under a second): the player-facing rules that a young audience needs and that
 * agents kept breaking. Each check is a mistake that shipped once (December 2026):
 *
 *   1. No tab strips in any panel (`role="tablist"` / `role="tab"`): detail sits one step inside behind a link.
 *   2. No first-person view offered anywhere in player-facing text: only "From above" and "On foot".
 *   3. The view switch has exactly two views, labelled "From above" and "On foot".
 *   4. The walk camera never hides the player's own body (`setFirstPerson` must not make the actor invisible).
 *   5. Ambient landmark labels are capped (<= 5 close in, <= 10 far back); the rest show on hover.
 *   6. One event speech bubble at a time.
 *   7. The top bar shows at most 3 city numbers (plus the player's coins), each with its word.
 *   8. At most 6 panel medals in the dock (plus Famous days and Time): detail panels live inside City.
 *
 *   bun .agents/skills/tiny-glade-cinematic-scenes-and-onboarding/scripts/hud_simplicity_gate.ts
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const failures: string[] = []
const fail = (msg: string) => failures.push(msg)
const read = (rel: string) => readFileSync(path.join(ROOT, rel), 'utf8')

/** source with comments blanked (line numbers kept) */
function stripComments(src: string): string {
  return src
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .split('\n')
    .map((l) => l.replace(/(^|[^:'"`])\/\/.*$/, '$1'))
    .join('\n')
}

const uiFiles: string[] = []
const walk = (dir: string) => {
  if (!existsSync(dir)) return
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name)
    // server routes (src/app/api) write prompts for the resident AI, whose "first person" is a narrative voice
    if (e.isDirectory()) {
      if (path.relative(ROOT, full) !== path.join('src', 'app', 'api')) walk(full)
    } else if (/\.(ts|tsx)$/.test(e.name)) uiFiles.push(full)
  }
}
walk(path.join(ROOT, 'src/components'))
walk(path.join(ROOT, 'src/app'))

// 1 + 2: tab strips and first-person copy, anywhere in the player's UI
const tabHits: string[] = []
const fpHits: string[] = []
// words, not identifiers: with comments stripped, "first person" / "first-person" / "1st person" can only be a
// string or JSX text (the camera code may still name its close follow mode `firstPerson`; check 4 keeps it third person)
const firstPersonText = /\b(first|1st)[\s-]+person\b/i
for (const file of uiFiles) {
  const lines = stripComments(readFileSync(file, 'utf8')).split('\n')
  lines.forEach((line, i) => {
    const at = `${path.relative(ROOT, file)}:${i + 1}`
    if (/role=["'](tablist|tab)["']/.test(line)) tabHits.push(at)
    if (firstPersonText.test(line)) fpHits.push(`${at}: ${line.trim().slice(0, 90)}`)
  })
}
if (tabHits.length) fail(`tab strips in panels (use one list + a link one step inside): ${tabHits.slice(0, 6).join(', ')}`)
if (fpHits.length) fail(`player-facing first-person copy (only "From above" and "On foot" exist):\n    ${fpHits.slice(0, 6).join('\n    ')}`)

// 3: two views
const hud = stripComments(read('src/components/rome-hud/RomeHud.tsx'))
const viewsBlock = hud.match(/const VIEWS[^=]*=\s*\[([\s\S]*?)\n\];/)
const viewIds = viewsBlock ? [...viewsBlock[1].matchAll(/\bid:\s*"([a-z]+)"/g)].map((m) => m[1]) : []
const viewLabels = viewsBlock ? [...viewsBlock[1].matchAll(/\blabel:\s*"([^"]+)"/g)].map((m) => m[1]) : []
if (viewIds.length !== 2 || viewLabels.join('|') !== 'From above|On foot') {
  fail(`the view switch must offer exactly "From above" and "On foot" (found ${viewLabels.join(', ') || 'none'})`)
}

// 4: the walk camera keeps the player's body
const walkSrc = stripComments(read('src/components/rome-hud/walkController.ts'))
const fpFn = walkSrc.match(/setFirstPerson\([^)]*\)\s*\{([\s\S]*?)\n  \}/)
if (!fpFn || /visible\s*=\s*false/.test(fpFn[1]) || /visible\s*=\s*!/.test(fpFn[1])) {
  fail('walkController.setFirstPerson must keep the third-person follow camera and the player visible')
}

// 5: ambient label cap
const sceneSrc = read('src/worlds/cities/engine/scene.ts')
const cap = sceneSrc.match(/ambientMax\s*=\s*isFarBack\s*\?\s*(\d+)\s*:\s*(\d+)/)
if (!cap || Number(cap[1]) > 10 || Number(cap[2]) > 5) {
  fail(`ambient landmark labels must be capped at <= 5 close in and <= 10 far back (found ${cap ? `${cap[2]} / ${cap[1]}` : 'no cap'})`)
}

// 6: one speaker at a time
const stageSrc = read('src/components/rome-hud/historicalEventStage.ts')
const keep = stageSrc.match(/if \(kept\.length >= (\d+)\) break;/)
if (!keep || Number(keep[1]) > 1) fail(`event speech bubbles: one at a time (found ${keep ? keep[1] : 'no cap'})`)

// 7: top bar numbers
const chipsBlock = hud.match(/const chips:[\s\S]*?\?\s*\[([\s\S]*?)\n\s*\]\s*\n\s*:\s*\[\];/)
const chipCount = chipsBlock ? [...chipsBlock[1].matchAll(/\bid:\s*"/g)].length : -1
const chipLabels = chipsBlock ? [...chipsBlock[1].matchAll(/\blabel:/g)].length : 0
if (chipCount > 0 && chipLabels < chipCount) fail(`top bar: every number needs its word (label) beside it (${chipLabels} of ${chipCount})`)
if (chipCount < 0 || chipCount > 3) fail(`top bar: at most 3 labelled city numbers plus coins (found ${chipCount < 0 ? 'unparsed' : chipCount})`)
if (/\.rh-figures \.rh-chip span\s*\{\s*display:\s*none/.test(read('src/components/rome-hud/rome-hud.css').replace(/@media \(max-width: (?:[0-9]{1,3}|10[0-9]{2})px\)[\s\S]*?\n\}/g, ''))) {
  fail('top bar numbers must keep their words at desktop widths')
}

// 8: dock medals
const dockBlock = hud.match(/const DOCK[^=]*=\s*\[([\s\S]*?)\n\];/)
const dockAll = dockBlock ? [...dockBlock[1].matchAll(/\{[^}]*\}/g)].map((m) => m[0]) : []
const dockShown = dockAll.filter((d) => !/inCity:\s*true/.test(d)).length
if (!dockBlock || dockShown > 6) fail(`dock: at most 6 panel medals besides Famous days and Time (found ${dockShown})`)

console.log(
  `hud simplicity gate: ${uiFiles.length} UI files · tabs=${tabHits.length} · first-person copy=${fpHits.length} · views=${viewLabels.join('/')}` +
    ` · ambient labels=${cap ? `${cap[2]}/${cap[1]}` : '?'} · bubbles=${keep ? keep[1] : '?'} · top numbers=${chipCount} · dock=${dockShown}`,
)
if (failures.length) {
  console.error(`\nHUD SIMPLICITY GATE FAILED:\n  - ${failures.join('\n  - ')}`)
  process.exit(1)
}
console.log('hud simplicity gate: passed')
