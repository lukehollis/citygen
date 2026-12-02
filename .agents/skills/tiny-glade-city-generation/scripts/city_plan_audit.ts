// Plan-view audit of a generated city: numbers and a top-down drawing that can be laid beside a historical map.
//
//   bun .agents/skills/tiny-glade-city-generation/scripts/city_plan_audit.ts --city rome --year 320 \
//     --view subura=380,-300,420 --view forum=0,0,700 --out scratch/plan-audit
//
// Writes <out>/<city>-<year>-<view>.svg and .png (one per view plus "city") and prints a JSON report. Exits 1 when a
// hard gate fails, so it can stand in a verification loop. The drawing is north-up: +x east, +z south.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tinyGladeArtDB } from '../../../../src/art-db/registry'
import { registerAllTinyGladeArtShards } from '../../../../src/art-db/shards'
import { generateCity } from '../../../../src/worlds/cities/engine/generate'
import { makeFrame, pointInPolygon, toLocal, type V2 } from '../../../../src/worlds/cities/engine/geo'
import type { CityPlan } from '../../../../src/worlds/cities/engine/types'

interface View { name: string; x: number; z: number; span: number }
interface LotRect { x: number; z: number; rot: number; w: number; d: number; floors: number; district: number }

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..')
const args = process.argv.slice(2)
const option = (name: string, fallback: string) => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback
}
const citySlug = option('city', 'rome')
const year = Number(option('year', '320'))
const maxBuildings = Number(option('max-buildings', '16000'))
const outDir = resolve(root, option('out', 'scratch/plan-audit'))
const views: View[] = []
for (let i = 0; i < args.length; i++) {
  if (args[i] !== '--view' || !args[i + 1]) continue
  const [name, rest] = args[i + 1].split('=')
  const [x, z, span] = (rest ?? '').split(',').map(Number)
  if (!name || ![x, z, span].every(Number.isFinite)) throw new Error(`--view expects name=x,z,span, got "${args[i + 1]}"`)
  views.push({ name, x, z, span })
}

const planPath = join(root, 'public/worlds/cities/plans', `${citySlug}.json`)
if (!existsSync(planPath)) throw new Error(`No city plan at ${planPath}`)
const plan = JSON.parse(readFileSync(planPath, 'utf8')) as CityPlan
registerAllTinyGladeArtShards()
if (process.env.TG_LEGACY_FABRIC) (globalThis as { TG_LEGACY_FABRIC?: boolean }).TG_LEGACY_FABRIC = true
const city = generateCity(plan, { year, maxBuildings })
const frame = makeFrame(plan.center)
const local = (p: [number, number]): V2 => toLocal(frame, p)
const standing = (from: number | undefined, to: number | undefined) => year >= (from ?? -1e9) && year < (to ?? 1e9)

// --- the standing lots, streets and sites --------------------------------------------------------------
const lots: LotRect[] = []
for (let i = 0; i < city.lots.f.length; i += 8) {
  const f = city.lots.f
  if (!(year >= f[i + 5] && year < f[i + 6])) continue
  lots.push({ x: f[i], z: f[i + 1], rot: f[i + 2], w: f[i + 3], d: f[i + 4], floors: f[i + 7], district: city.lots.district[i / 8] })
}
const streets = city.audit.streets.filter(s => standing(s.from, s.to))
const sites = city.sites.filter(s => standing(s.built, s.to))

const corners = (r: { x: number; z: number; rot: number; w: number; d: number }): V2[] => {
  const c = Math.cos(r.rot), s = Math.sin(r.rot)
  return ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as V2[]).map(([a, b]) => [r.x + (a * r.w / 2) * c - (b * r.d / 2) * s, r.z + (a * r.w / 2) * s + (b * r.d / 2) * c])
}
/** Separating-axis gap between two oriented rectangles: 0 when they touch or overlap (a lower bound at corners). */
const rectGap = (a: V2[], b: V2[]): number => {
  let gap = 0
  for (const poly of [a, b]) {
    for (let i = 0; i < 2; i++) {
      const ex = poly[i + 1][0] - poly[i][0], ez = poly[i + 1][1] - poly[i][1]
      const len = Math.hypot(ex, ez) || 1
      const nx = -ez / len, nz = ex / len
      let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity
      for (const p of a) { const t = p[0] * nx + p[1] * nz; a0 = Math.min(a0, t); a1 = Math.max(a1, t) }
      for (const p of b) { const t = p[0] * nx + p[1] * nz; b0 = Math.min(b0, t); b1 = Math.max(b1, t) }
      gap = Math.max(gap, Math.max(a0 - b1, b0 - a1))
    }
  }
  return gap
}
const distToSegment = (p: V2, a: V2, b: V2) => {
  const dx = b[0] - a[0], dz = b[1] - a[1]
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)))
  return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t)
}

// --- fabric metrics -------------------------------------------------------------------------------------
const CELL = 48
const cellKey = (i: number, j: number) => `${i},${j}`
const lotGrid = new Map<string, number[]>()
const lotCorners = lots.map(corners)
lots.forEach((l, i) => {
  const key = cellKey(Math.floor(l.x / CELL), Math.floor(l.z / CELL))
  const list = lotGrid.get(key)
  if (list) list.push(i)
  else lotGrid.set(key, [i])
})
const nearestGap = lots.map((l, i) => {
  let best = Infinity
  const ci = Math.floor(l.x / CELL), cj = Math.floor(l.z / CELL)
  for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
    for (const k of lotGrid.get(cellKey(ci + di, cj + dj)) ?? []) {
      if (k !== i) best = Math.min(best, rectGap(lotCorners[i], lotCorners[k]))
    }
  }
  return best
})
const streetGrid = new Map<string, { a: V2; b: V2; half: number; id: string }[]>()
for (const s of streets) {
  for (let i = 1; i < s.pts.length; i++) {
    const a = s.pts[i - 1], b = s.pts[i]
    const i0 = Math.floor((Math.min(a[0], b[0]) - 20) / CELL), i1 = Math.floor((Math.max(a[0], b[0]) + 20) / CELL)
    const j0 = Math.floor((Math.min(a[1], b[1]) - 20) / CELL), j1 = Math.floor((Math.max(a[1], b[1]) + 20) / CELL)
    for (let ci = i0; ci <= i1; ci++) for (let cj = j0; cj <= j1; cj++) {
      const key = cellKey(ci, cj)
      const seg = { a, b, half: s.width / 2, id: s.id }
      const list = streetGrid.get(key)
      if (list) list.push(seg)
      else streetGrid.set(key, [seg])
    }
  }
}
/** Distance from a lot's nearest edge to the nearest street kerb; negative when the lot stands in the carriageway. */
const kerbGap = lots.map((l, i) => {
  let best = Infinity
  const reach = Math.hypot(l.w, l.d) / 2
  for (const seg of streetGrid.get(cellKey(Math.floor(l.x / CELL), Math.floor(l.z / CELL))) ?? []) {
    const centre = distToSegment([l.x, l.z], seg.a, seg.b)
    if (centre - reach - seg.half > best) continue
    // sample the lot's outline and centre against the street axis
    let d = centre
    const c = lotCorners[i]
    for (let k = 0; k < 4; k++) {
      const p = c[k], q = c[(k + 1) % 4]
      for (const t of [0, 0.25, 0.5, 0.75]) d = Math.min(d, distToSegment([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t], seg.a, seg.b))
    }
    best = Math.min(best, d - seg.half)
  }
  return best
})
const share = (n: number, of: number) => (of ? Math.round((n / of) * 1000) / 10 : 0)
const attached = nearestGap.filter(g => g <= 0.8).length
const isolated = nearestGap.filter(g => g > 5).length
const fronting = kerbGap.filter(g => g <= 3.5).length
const inRoad = kerbGap.filter(g => g < -0.6).length
// a landmark's own outline where the plan draws one (a circus, a forum, a palace are not rectangles), else its box
const outlineOf = new Map((plan.landmarks ?? []).filter(lm => (lm.footprint?.length ?? 0) >= 3).map(lm => [lm.id, lm.footprint!.map(local)]))
const siteRects = sites.map(s => ({ s, c: outlineOf.get(s.id) ?? corners({ x: s.x, z: s.z, rot: s.rot, w: s.L, d: s.W }) }))
const LINEAR = new Set(['aqueduct', 'bridge', 'mole', 'stoa', 'wall', 'gate'])
const lotsOnSites: string[] = []
lots.forEach((l, i) => {
  for (const { s, c } of siteRects) {
    if (LINEAR.has(s.type) || Math.hypot(l.x - s.x, l.z - s.z) > Math.hypot(s.L, s.W) / 2 + Math.hypot(l.w, l.d) / 2) continue
    if (pointInPolygon([l.x, l.z], c) && lotCorners[i].filter(corner => pointInPolygon(corner, c)).length >= 2) { lotsOnSites.push(s.id); break }
  }
})
let streetOnSiteMetres = 0
const streetOnSite = new Map<string, number>()
for (const s of streets) {
  for (let i = 1; i < s.pts.length; i++) {
    const a = s.pts[i - 1], b = s.pts[i], len = Math.hypot(b[0] - a[0], b[1] - a[1])
    const m: V2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    for (const { s: site, c } of siteRects) {
      // open public squares are crossed by streets, and arches span them; standing structures are not
      if (LINEAR.has(site.type) || ['forum', 'plaza', 'market', 'agora', 'harbor', 'dock', 'stairs', 'triumphal_arch'].includes(site.type)) continue
      if (Math.hypot(m[0] - site.x, m[1] - site.z) > Math.hypot(site.L, site.W) / 2) continue
      if (pointInPolygon(m, c)) { streetOnSiteMetres += len; streetOnSite.set(site.id, (streetOnSite.get(site.id) ?? 0) + len); break }
    }
  }
}

const districtRows = city.audit.districts
  .filter(d => standing(d.from, d.to) && d.estimate > 0)
  .map(d => {
    const index = city.districts.findIndex(c => c.id === d.id)
    const mine = lots.filter(l => l.district === index)
    const built = mine.reduce((sum, l) => sum + l.w * l.d, 0)
    return {
      id: d.id, use: d.use, density: d.density, hectares: Math.round(d.area / 1000) / 10, estimate: Math.round(d.estimate), quota: Math.round(d.quota),
      placed: d.placed, standing: mine.length, coverage: d.area > 0 && Number.isFinite(d.area) ? Math.round((built / d.area) * 100) / 100 : 0,
    }
  })
const dense = districtRows.filter(d => d.density >= 0.75 && !['civic', 'religious', 'palace', 'garden', 'farmland', 'military'].includes(d.use) && d.hectares >= 1)
const denseCoverage = dense.length ? dense.reduce((sum, d) => sum + d.coverage * d.hectares, 0) / dense.reduce((sum, d) => sum + d.hectares, 0) : 0
const streetKm = (filter: (s: (typeof streets)[number]) => boolean) =>
  Math.round(streets.filter(filter).reduce((sum, s) => sum + s.pts.slice(1).reduce((n, p, i) => n + Math.hypot(p[0] - s.pts[i][0], p[1] - s.pts[i][1]), 0), 0) / 100) / 10

const report = {
  city: citySlug, year, era: city.era.name, generationMs: city.stats.ms, triangles: city.stats.triangles, farTriangles: city.stats.farTriangles, solids: city.stats.solids, detailSolids: city.stats.detailSolids, streamedSolids: city.stats.streamedSolids, trees: city.stats.trees, props: city.stats.props,
  rejections: tinyGladeArtDB.getVernacularRejections(),
  buildings: lots.length, landmarks: sites.length, constrained: city.audit.constrained, demand: Math.round(city.audit.demand), maxBuildings,
  fabric: {
    attachedPct: share(attached, lots.length), isolatedPct: share(isolated, lots.length), streetFrontingPct: share(fronting, lots.length),
    medianNeighbourGapM: Math.round([...nearestGap].sort((a, b) => a - b)[Math.floor(lots.length / 2)] * 10) / 10,
    denseQuarterCoverage: Math.round(denseCoverage * 100) / 100, denseQuarters: dense.length,
  },
  streets: {
    plannedKm: streetKm(s => !s.auto), generatedKm: streetKm(s => s.auto),
    pavedKm: streetKm(s => !['dirt', 'gravel', ''].includes(s.surface)), earthKm: streetKm(s => ['dirt', 'gravel', ''].includes(s.surface)),
  },
  collisions: { lotsInCarriageway: inRoad, lotsOnLandmarks: lotsOnSites.length, streetMetresThroughLandmarks: Math.round(streetOnSiteMetres) },
  worstDenseQuarters: [...dense].sort((a, b) => a.coverage - b.coverage).slice(0, 12),
  streetsThroughLandmarks: [...streetOnSite.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([id, m]) => ({ id, metres: Math.round(m) })),
  lotsOnLandmarksBySite: Object.entries(lotsOnSites.reduce<Record<string, number>>((count, id) => { count[id] = (count[id] ?? 0) + 1; return count }, {})),
  carriagewayLotsByDistrict: Object.entries(lots.reduce<Record<string, number>>((count, l, i) => {
    if (kerbGap[i] < -0.6) { const id = city.districts[l.district]?.id ?? 'none'; count[id] = (count[id] ?? 0) + 1 }
    return count
  }, {})).sort((a, b) => b[1] - a[1]).slice(0, 14),
}

// --- the drawing ------------------------------------------------------------------------------------------
const esc = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const path = (pts: V2[], close = false) => pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('') + (close ? 'Z' : '')
const SURFACE_INK: Record<string, string> = { basalt: '#5d544f', stone: '#b9ad97', cobble: '#8e806f', brick: '#a2674d', asphalt: '#55636a', gravel: '#cdb48d', dirt: '#cdb48d', '': '#cdb48d' }
function draw(view: View, px: number): string {
  const half = view.span / 2
  const x0 = view.x - half, z0 = view.z - half
  const inView = (x: number, z: number, pad: number) => Math.abs(x - view.x) < half + pad && Math.abs(z - view.z) < half + pad
  const detail = view.span <= 1600
  const out: string[] = []
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="${x0} ${z0} ${view.span} ${view.span}" font-family="Helvetica, Arial, sans-serif">`)
  out.push(`<rect x="${x0}" y="${z0}" width="${view.span}" height="${view.span}" fill="#a9b48a"/>`)
  for (const d of city.audit.districts) {
    if (!standing(d.from, d.to) || !d.poly.length) continue
    const fill = d.use === 'garden' ? '#9db27c' : d.use === 'farmland' ? '#b6b98a' : ['civic', 'religious', 'palace'].includes(d.use) ? '#e3d9c4' : '#dccaa6'
    out.push(`<path d="${path(d.poly, true)}" fill="${fill}" stroke="#b9a57f" stroke-width="${view.span / 900}" stroke-opacity="0.5"/>`)
  }
  for (const g of plan.greenery ?? []) {
    if (!standing(g.from, g.to) || (g.points?.length ?? 0) < 3) continue
    out.push(`<path d="${path(g.points.map(local), true)}" fill="#8fae6f" fill-opacity="0.8"/>`)
  }
  for (const w of plan.water ?? []) {
    if (!standing(w.from, w.to) || (w.points?.length ?? 0) < 2) continue
    const pts = w.points.map(local)
    if (w.kind === 'river' || w.kind === 'canal') {
      const width = w.width_m ?? (w as { width?: number }).width ?? (w.kind === 'river' ? 80 : 14)
      out.push(`<path d="${path(pts)}" fill="none" stroke="#6fa3bd" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="butt"/>`)
    } else out.push(`<path d="${path(pts, true)}" fill="#6fa3bd"/>`)
  }
  for (const s of streets) {
    if (!s.pts.some(p => inView(p[0], p[1], 200))) continue
    out.push(`<path d="${path(s.pts)}" fill="none" stroke="${SURFACE_INK[s.surface] ?? '#8e806f'}" stroke-width="${s.width}" stroke-linejoin="round"${s.auto ? '' : ' stroke-linecap="round"'}/>`)
  }
  if (detail) for (const s of streets) {
    if (s.auto || !s.pts.some(p => inView(p[0], p[1], 200))) continue
    out.push(`<path d="${path(s.pts)}" fill="none" stroke="#fff3d6" stroke-width="${Math.max(0.6, view.span / 900)}" stroke-dasharray="${view.span / 160} ${view.span / 160}"/>`)
  }
  for (const [i, l] of lots.entries()) {
    if (!inView(l.x, l.z, 40)) continue
    const shadeOf = Math.max(0, Math.min(1, (l.floors - 1) / 5))
    const r = Math.round(196 - shadeOf * 70), g = Math.round(120 - shadeOf * 52), b = Math.round(88 - shadeOf * 40)
    const lonely = nearestGap[i] > 5
    out.push(`<path d="${path(lotCorners[i], true)}" fill="rgb(${r},${g},${b})"${detail ? ` stroke="${lonely ? '#1d5fd1' : '#5a3524'}" stroke-width="${lonely ? 0.9 : 0.35}"` : ''}/>`)
  }
  for (const w of plan.walls ?? []) {
    if (!standing(w.from, w.to) || (w.points?.length ?? 0) < 2) continue
    const pts = w.points.map(local)
    out.push(`<path d="${path(pts, w.closed !== false && pts.length > 2)}" fill="none" stroke="#6b3f2c" stroke-width="${Math.max(w.thickness_m ?? 3.5, view.span / 500)}"/>`)
  }
  for (const { s, c } of siteRects) {
    if (!inView(s.x, s.z, Math.max(s.L, s.W))) continue
    if (LINEAR.has(s.type)) continue
    const open = ['forum', 'plaza', 'market', 'agora', 'circus', 'stadium'].includes(s.type)
    out.push(`<path d="${path(c, true)}" fill="${open ? '#efe6d2' : '#f6f1e6'}" fill-opacity="${open ? 0.7 : 0.95}" stroke="#3b3a36" stroke-width="${Math.max(0.6, view.span / 700)}"/>`)
    if (detail && Math.max(s.L, s.W) > view.span / 28) {
      out.push(`<text x="${s.x.toFixed(1)}" y="${s.z.toFixed(1)}" font-size="${(view.span / 75).toFixed(1)}" text-anchor="middle" fill="#2a2926">${esc(s.name.split('(')[0].trim().slice(0, 34))}</text>`)
    }
  }
  for (const lm of plan.landmarks ?? []) {
    if (!standing(lm.from, lm.to) || !LINEAR.has(lm.type) || (lm.points?.length ?? 0) < 2) continue
    out.push(`<path d="${path(lm.points!.map(local))}" fill="none" stroke="${lm.type === 'aqueduct' ? '#8a5a44' : '#3b3a36'}" stroke-width="${Math.max(lm.width_m ?? 6, view.span / 600)}" stroke-opacity="0.85"/>`)
  }
  // scale bar and title
  const bar = [50, 100, 250, 500, 1000, 2000].find(m => m >= view.span / 6) ?? 2000
  const pad = view.span * 0.03, fs = view.span / 55
  out.push(`<rect x="${x0 + pad}" y="${z0 + view.span - pad - fs * 0.5}" width="${bar}" height="${fs * 0.3}" fill="#1f1e1c"/>`)
  out.push(`<text x="${x0 + pad}" y="${z0 + view.span - pad - fs * 0.9}" font-size="${fs}" fill="#1f1e1c">${bar} m</text>`)
  out.push(`<text x="${x0 + pad}" y="${z0 + pad + fs}" font-size="${fs * 1.2}" font-weight="700" fill="#1f1e1c">${esc(`${plan.name} ${year < 0 ? `${-year} BCE` : `${year} CE`} · ${view.name} · north up`)}</text>`)
  out.push('</svg>')
  return out.join('\n')
}

mkdirSync(outDir, { recursive: true })
const files: string[] = []
for (const view of [{ name: 'city', x: 0, z: 0, span: city.extent * 1.5 }, ...views]) {
  const svgPath = join(outDir, `${citySlug}-${year}-${view.name}.svg`)
  writeFileSync(svgPath, draw(view, 1800))
  const pngPath = svgPath.replace(/\.svg$/, '.png')
  execFileSync('rsvg-convert', ['-w', '1800', '-o', pngPath, svgPath])
  files.push(pngPath)
}

// --- gates -----------------------------------------------------------------------------------------------------
const failures: string[] = []
if (report.collisions.lotsInCarriageway > 0) failures.push(`${report.collisions.lotsInCarriageway} buildings stand in a carriageway`)
if (report.collisions.lotsOnLandmarks > 0) failures.push(`${report.collisions.lotsOnLandmarks} buildings stand on landmark footprints`)
if (report.collisions.streetMetresThroughLandmarks > 0) failures.push(`${report.collisions.streetMetresThroughLandmarks} m of street run through standing landmarks`)
if (report.fabric.isolatedPct > 12) failures.push(`${report.fabric.isolatedPct}% of buildings are isolated (> 5 m from any neighbour); dense fabric needs <= 12%`)
if (report.fabric.attachedPct < 60) failures.push(`only ${report.fabric.attachedPct}% of buildings share a party wall; dense fabric needs >= 60%`)
if (dense.length && report.fabric.denseQuarterCoverage < 0.42) failures.push(`dense quarters are ${Math.round(report.fabric.denseQuarterCoverage * 100)}% built over; insula blocks need >= 42%`)
console.log(JSON.stringify({ ...report, files, failures }, null, 2))
if (failures.length) process.exit(1)
