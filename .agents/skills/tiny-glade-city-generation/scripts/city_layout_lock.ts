// Layout lock: the gate that keeps a city's monuments and documented streets where the evidence put them.
//
//   bun .agents/skills/tiny-glade-city-generation/scripts/city_layout_lock.ts --city rome            # check every era
//   bun .agents/skills/tiny-glade-city-generation/scripts/city_layout_lock.ts --city rome --until 476 # the ancient city
//   bun .agents/skills/tiny-glade-city-generation/scripts/city_layout_lock.ts --city rome --update   # rewrite the lock
//
// Generates each era of the plan once (few houses, every landmark) and checks, on the solids the builders actually
// emit rather than the plan's boxes:
//   1. no two landmarks, linear landmarks (aqueducts, bridges, moles, stoas), or city walls (`plan.walls`, minus their
//      `GATE_GAP` portals) that stand at the same time overlap above the ground, beyond a shared wall (the larger of
//      12 m2 and 1.5% of the smaller); a designed contact (an arch in a circus's end, an aqueduct over a triumphal arch,
//      columns on a rostra) is listed under `allow` in the lock with its reason and a ceiling;
//   2. every documented street (plan.streets) keeps its course: no stretch longer than 3 m is cut by a monument, a
//      wall without a gate, or the water, unless the lock lists that street as entering that landmark (`enters`);
//   3. every landmark keeps the placement recorded in the lock (centre within 0.5 m, axis within 0.5 degrees, sides
//      within 0.5 m): a builder or plan change that moves a monument fails until the lock is deliberately updated.
// Two landmarks/walls stand together when their built years overlap ([from, to)); one replacing another (to = from) does not.
// Eras that begin after the lock's `locked_until` have not been corrected yet: their findings are reported as
// warnings until someone corrects them and raises `locked_until`.
//
// The lock is public/worlds/cities/plans/<city>.layout-lock.json. --update rewrites its placements from this run
// (keeping `allow`, `enters` and `locked_until`); never use it to bless a new overlap: move or resize the monument.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { registerAllTinyGladeArtShards } from '../../../../src/art-db/shards'
import { generateCity, type GeneratedCity } from '../../../../src/worlds/cities/engine/generate'
import { dist, distToSegment, makeFrame, pointInPolygon, resample, toLocal, type V2 } from '../../../../src/worlds/cities/engine/geo'
import type { Solid } from '../../../../src/worlds/cities/engine/solids'
import { timelineOf } from '../../../../src/worlds/cities/engine/time'
import type { CityPlan } from '../../../../src/worlds/cities/engine/types'

interface Lock {
  /** designed contacts: the pair may overlap up to max_m2 */
  allow: { a: string; b: string; max_m2: number; reason: string }[]
  /** a documented street that runs into a landmark and stops there (the Argiletum into the Forum of Nerva) */
  enters: { street: string; landmark: string; reason: string }[]
  /** the last year of the corrected eras: findings in eras beginning after it are warnings, not failures */
  locked_until: number
  /** each landmark's resolved placement the first era it stands in: centre x, z, axis (degrees), length, width */
  placements: Record<string, [number, number, number, number, number]>
}

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..')
const args = process.argv.slice(2)
const option = (name: string, fallback: string) => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback
}
const citySlug = option('city', 'rome')
const until = Number(option('until', 'Infinity'))
const update = args.includes('--update')
const planPath = join(root, 'public/worlds/cities/plans', `${citySlug}.json`)
const lockPath = join(root, 'public/worlds/cities/plans', `${citySlug}.layout-lock.json`)
const plan = JSON.parse(readFileSync(planPath, 'utf8')) as CityPlan
const lock: Lock = existsSync(lockPath)
  ? { allow: [], enters: [], locked_until: -Infinity, placements: {}, ...JSON.parse(readFileSync(lockPath, 'utf8')) }
  : { allow: [], enters: [], locked_until: -Infinity, placements: {} }
registerAllTinyGladeArtShards()
const frame = makeFrame(plan.center)

// --- solids to plan-view outlines, rasterised at 1.5 m ----------------------------------------------------------
const CELL = 1.5
const cellKey = (i: number, j: number) => (i + 30000) * 60000 + (j + 30000)
const rect = (x: number, z: number, w: number, d: number, rot = 0): V2[] => {
  const c = Math.cos(rot), s = Math.sin(rot)
  return ([[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]] as V2[]).map(([u, v]) => [x + u * c - v * s, z + u * s + v * c])
}
const disc = (x: number, z: number, r: number): V2[] =>
  Array.from({ length: 12 }, (_, k) => [x + Math.cos((k / 12) * Math.PI * 2) * r, z + Math.sin((k / 12) * Math.PI * 2) * r] as V2)
function outlines(s: Solid): V2[][] {
  switch (s.t) {
    case 'box': case 'bevel': case 'gable': case 'frustum': case 'hip': case 'pyr': case 'vault': case 'arcade':
      return [rect(s.x, s.z, s.w, s.d, s.rot)]
    case 'cyl': return [disc(s.x, s.z, Math.max(s.r, s.r2 ?? 0))]
    case 'dome': case 'column': return [disc(s.x, s.z, s.r)]
    case 'ext': return [s.pts]
    case 'ring': {
      const a0 = s.a0 ?? 0, a1 = s.a1 ?? Math.PI * 2, n = Math.max(6, Math.round((48 * (a1 - a0)) / (Math.PI * 2)))
      const cr = Math.cos(s.rot ?? 0), sr = Math.sin(s.rot ?? 0)
      const at = (a: number, k: number): V2 => {
        const u = Math.cos(a) * Math.max(0.1, s.rx - k), v = Math.sin(a) * Math.max(0.1, s.rz - k)
        return [s.x + u * cr - v * sr, s.z + u * sr + v * cr]
      }
      return Array.from({ length: n }, (_, i) => {
        const t0 = a0 + ((a1 - a0) * i) / n, t1 = a0 + ((a1 - a0) * (i + 1)) / n
        return [at(t0, 0), at(t1, 0), at(t1, s.th), at(t0, s.th)]
      })
    }
  }
}
function raster(poly: V2[], into: Set<number>) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
  for (const [x, z] of poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z) }
  if (!Number.isFinite(x0) || (x1 - x0) * (z1 - z0) > 4e6) return
  for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) {
    for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
      if (pointInPolygon([(i + 0.5) * CELL, (j + 0.5) * CELL], poly)) into.add(cellKey(i, j))
    }
  }
}
const WALL_GATE_GAP = 9
function wallRunsOpenAtGates(pts: V2[], gates: V2[]): V2[][] {
  if (!gates.length) return [pts]
  const runs: V2[][] = []
  let run: V2[] = []
  const open = (p: V2) => gates.some(g => dist(g, p) < WALL_GATE_GAP)
  for (const s of resample(pts, 2)) {
    if (open(s.p)) { if (run.length >= 2) runs.push(run); run = []; continue }
    run.push(s.p)
  }
  if (run.length >= 2) runs.push(run)
  return runs
}
function rasterPolyline(pts: V2[], halfW: number, into: Set<number>) {
  for (let i = 1; i < pts.length; i++) {
    const [x0, z0] = pts[i - 1], [x1, z1] = pts[i]
    const len = Math.hypot(x1 - x0, z1 - z0)
    if (len < 0.1) continue
    const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5
    const rot = Math.atan2(z1 - z0, x1 - x0)
    raster(rect(cx, cz, len, halfW * 2, rot), into)
  }
}

const planLandmarkMeta = new Map((plan.landmarks ?? []).map(lm => [lm.id, lm]))

// --- one era ------------------------------------------------------------------------------------------------------
const allowed = (a: string, b: string) => lock.allow.find(x => (x.a === a && x.b === b) || (x.a === b && x.b === a))
const failures: string[] = []
const warnings: string[] = []
const placements: Lock['placements'] = {}
const eraRows: { era: string; landmarks: number; overlaps: number; streetCuts: number }[] = []
const tl = timelineOf(plan)
for (const era of tl.eras) {
  if (era.from > until) continue
  const report = era.from > lock.locked_until ? warnings : failures
  const year = Number.isFinite(era.from) && Math.abs(era.from) < 1e6 ? era.from : (tl.default ?? 0)
  const stand = new Map<string, Set<number>>()
  const city: GeneratedCity = generateCity(plan, {
    year, maxBuildings: 200,
    onLandmarkParts: (id, parts, groundY) => {
      const cells = new Set<number>()
      for (const s of parts) {
        if (s.y + s.h <= groundY + 1.2) continue // paving, kerbs and steps: other monuments may stand on them
        for (const poly of outlines(s)) raster(poly, cells)
      }
      stand.set(id, cells)
    },
  })
  const sites = city.sites
  for (const s of sites) {
    if (placements[s.id]) continue
    placements[s.id] = [s.x, s.z, (s.rot * 180) / Math.PI, s.L, s.W].map(v => Math.round(v * 10) / 10) as Lock['placements'][string]
  }

  // 1. overlaps between landmarks, linear landmarks (aqueducts/bridges/moles/stoas), and city walls standing together
  const wallMeta = new Map<string, { type: string; built: number; to: number }>()
  for (const w of plan.walls ?? []) {
    const wf = w.from ?? -Infinity
    const wt = w.to ?? Infinity
    const wBegun = w.begun ?? wf
    if (wt <= era.from || wBegun >= era.to) continue
    const pts = (w.points ?? []).map(p => toLocal(frame, p))
    if (pts.length < 2) continue
    if (w.closed !== false && pts.length > 2 && dist(pts[0], pts[pts.length - 1]) > 1) pts.push(pts[0])
    const gates = (w.gates ?? []).map(g => toLocal(frame, g.at))
    const cells = new Set<number>()
    const halfW = (w.thickness_m ?? 3.5) * 0.5
    for (const run of wallRunsOpenAtGates(pts, gates)) rasterPolyline(run, halfW, cells)
    if (cells.size > 0) {
      stand.set(w.id, cells)
      wallMeta.set(w.id, { type: 'wall', built: wf, to: wt })
    }
  }
  const byCell = new Map<number, string[]>()
  for (const [id, cells] of stand) for (const k of cells) {
    const list = byCell.get(k)
    if (list) list.push(id)
    else byCell.set(k, [id])
  }
  const shared = new Map<string, number>()
  for (const ids of byCell.values()) {
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      const key = [ids[i], ids[j]].sort().join('|')
      shared.set(key, (shared.get(key) ?? 0) + 1)
    }
  }
  const siteOf = new Map(sites.map(s => [s.id, s]))
  const metaOf = (id: string): { type: string; built: number; to: number } => {
    const s = siteOf.get(id)
    if (s) return { type: s.type, built: s.built, to: s.to }
    const w = wallMeta.get(id)
    if (w) return w
    const lm = planLandmarkMeta.get(id)
    return { type: lm?.type ?? 'linear', built: lm?.from ?? -Infinity, to: lm?.to ?? Infinity }
  }
  let overlaps = 0
  for (const [key, n] of shared) {
    const [a, b] = key.split('|')
    const A = metaOf(a), B = metaOf(b)
    if (Math.max(A.built, B.built) >= Math.min(A.to, B.to)) continue // never stand together
    const m2 = n * CELL * CELL
    const smaller = Math.min(stand.get(a)!.size, stand.get(b)!.size) * CELL * CELL
    if (m2 <= Math.max(12, smaller * 0.015)) continue // a shared wall
    const allow = allowed(a, b)
    if (allow && m2 <= allow.max_m2) continue
    overlaps++
    const text = `${era.id}: ${a} (${A.type}) overlaps ${b} (${B.type}) by ${Math.round(m2)} m2`
    report.push(allow ? `${text}, above its allowed ${allow.max_m2} m2 (${allow.reason})` : text)
  }

  // 2. documented streets keep their course
  let streetCuts = 0
  const sampleYears = [year, Math.round((era.from + era.to) / 2), era.to - 1].filter(y => Number.isFinite(y) && Math.abs(y) < 1e6)
  for (const s of plan.streets ?? []) {
    const pts = (s.points ?? []).map(p => toLocal(frame, p))
    if (pts.length < 2) continue
    for (const y of sampleYears) {
      if (y < (s.begun ?? s.from ?? -Infinity) || y >= (s.to ?? Infinity)) continue
      const kept = city.audit.streets.filter(c => (c.id === s.id || c.id.startsWith(`${s.id}:clear-`)) && y >= c.from && y < c.to)
      const runs: V2[][] = []
      let run: V2[] = []
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1])
        for (let t = 0; t < L; t += 1) {
          const p: V2 = [a[0] + ((b[0] - a[0]) * t) / L, a[1] + ((b[1] - a[1]) * t) / L]
          if (Math.abs(p[0]) > city.extent || Math.abs(p[1]) > city.extent) continue
          const on = kept.some(c => c.pts.some((q, j) => j > 0 && distToSegment(p, c.pts[j - 1], q) < 0.6))
          if (on) { if (run.length) runs.push(run); run = [] } else run.push(p)
        }
      }
      if (run.length) runs.push(run)
      for (const r of runs) {
        if (r.length <= 3) continue
        const m = r[Math.floor(r.length / 2)]
        const box = (x: (typeof sites)[number]): V2[] => {
          const c = Math.cos(x.rot), sn = Math.sin(x.rot), u = x.L / 2 + 2.5, v = x.W / 2 + 2.5
          return ([[-u, -v], [u, -v], [u, v], [-u, v]] as V2[]).map(([du, dv]) => [x.x + du * c - dv * sn, x.z + du * sn + dv * c])
        }
        const at = sites.find(x => y >= x.from && y < x.to && pointInPolygon(m, box(x)))
        if (at && lock.enters.some(e => e.street === s.id && e.landmark === at.id)) continue
        streetCuts++
        const cause = at ? `${at.id} (${at.type})` : city.wetAt(m) ? 'the water (no bridge)' : 'a wall without a gate, or another obstacle'
        report.push(`${era.id} ${y}: ${s.id} is cut for ${r.length} m at (${Math.round(m[0])}, ${Math.round(m[1])}) by ${cause}`)
      }
    }
  }
  eraRows.push({ era: era.id, landmarks: sites.length, overlaps, streetCuts })
}

// 3. placements against the lock
const moved: string[] = []
for (const [id, now] of Object.entries(placements)) {
  const was = lock.placements[id]
  if (!was) { if (Object.keys(lock.placements).length) moved.push(`${id}: new landmark, not in the lock`); continue }
  const turn = Math.abs(((now[2] - was[2] + 540) % 360) - 180)
  if (Math.hypot(now[0] - was[0], now[1] - was[1]) > 0.5 || turn > 0.5 || Math.abs(now[3] - was[3]) > 0.5 || Math.abs(now[4] - was[4]) > 0.5) {
    moved.push(`${id}: was (${was.join(', ')}), now (${now.join(', ')})`)
  }
}
if (!update) for (const m of moved) failures.push(`placement changed: ${m}`)

if (update) {
  const next: Lock = { locked_until: lock.locked_until, allow: lock.allow, enters: lock.enters, placements: Number.isFinite(until) ? { ...lock.placements, ...placements } : placements }
  writeFileSync(lockPath, JSON.stringify(next, null, 1) + '\n')
}
console.log(JSON.stringify({ city: citySlug, lockedUntil: lock.locked_until, eras: eraRows, moved: update ? moved : undefined, warnings, failures, lock: update ? `${lockPath} written` : lockPath }, null, 2))
if (failures.length && !update) process.exit(1)
