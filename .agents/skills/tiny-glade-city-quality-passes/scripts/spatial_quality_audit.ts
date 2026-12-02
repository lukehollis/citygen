#!/usr/bin/env bun
/**
 * Automated Spatial Quality & Anti-Artifact Auditor for Tiny Glade Procedural Cities.
 *
 * Checks every generated era for:
 *   1. Finite geometry (`badFloats == 0` across chunks, ground, far land, water, lots, trees, props, ivyWalls, nav).
 *   2. Zero commercial/urban prop intrusion inside protected parks/horti/cemeteries (`isGreenPolicy`).
 *   3. Zero `Infinity`/`NaN` district areas or quotas and healthy suburban/dense coverage.
 *   4. Canopy clearance: zero planted tree trunks sitting inside standing buildings or walls.
 *   5. Temporal obstacle hygiene: expired water/landmark footprints from earlier eras do not leave
 *      unexplained empty voids when inside a dense standing district.
 *   6. Generation latency check (guards against quadratic O(S^2 + G*S) spatial regressions).
 *
 * Usage:
 *   bun .agents/skills/tiny-glade-city-quality-passes/scripts/spatial_quality_audit.ts --city rome --years -700,320,1200
 *   bun .agents/skills/tiny-glade-city-quality-passes/scripts/spatial_quality_audit.ts --city rome --all --max-buildings 16000
 */
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { registerAllTinyGladeArtShards } from '../../../../src/art-db/shards'
import { generateCity, type GeneratedCity } from '../../../../src/worlds/cities/engine/generate'
import { makeFrame, pointInPolygon, polygonArea, toLocal, type V2 } from '../../../../src/worlds/cities/engine/geo'
import { eraAt, present, timelineOf } from '../../../../src/worlds/cities/engine/time'
import type { CityPlan } from '../../../../src/worlds/cities/engine/types'
import { isGreenPolicy, resolveAtlasAt } from '../../../../src/worlds/cities/engine/urbanAtlas'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..')
const args = process.argv.slice(2)

function option(name: string, fallback?: string): string | undefined {
  const i = args.indexOf(`--${name}`)
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback
}

const citySlug = (option('city', 'rome') ?? 'rome').toLowerCase()
const yearsRaw = option('years')
const auditAll = args.includes('--all')
const maxBuildings = Number(option('max-buildings', '16000'))
const maxGenMs = Number(option('max-gen-ms', '90000'))

const planPath = path.join(ROOT, 'public/worlds/cities/plans', `${citySlug}.json`)
if (!existsSync(planPath)) {
  throw new Error(`City plan not found at ${planPath}`)
}
const plan = JSON.parse(readFileSync(planPath, 'utf8')) as CityPlan
const tl = timelineOf(plan)
const frame = makeFrame(plan.center)
const L = (p: [number, number]): V2 => toLocal(frame, p)

registerAllTinyGladeArtShards()

const targetYears: number[] = yearsRaw
  ? yearsRaw.split(',').map(s => Number(s.trim())).filter(Number.isFinite)
  : auditAll
    ? tl.eras.map(e => (Number.isFinite(e.from) && Math.abs(e.from) < 1e6 ? Math.round((e.from + Math.min(e.to, e.from + 400)) / 2) : tl.default))
    : [tl.default]

if (!targetYears.length) {
  throw new Error('No valid target years resolved for spatial quality audit')
}

function countBadFloats(arr: ArrayLike<number>): number {
  let bad = 0
  for (let i = 0; i < arr.length; i++) {
    if (!Number.isFinite(arr[i])) bad++
  }
  return bad
}

// Props that are strictly forbidden inside serene parks, horti, mausoleum lawns & cemeteries
const FORBIDDEN_PARK_PROPS = new Set([
  'stall', 'market-stall', 'cart', 'handcart', 'wagon', 'barrel', 'crate', 'sack',
  'anvil', 'forge', 'kiln', 'vat', 'tannery', 'drying-rack', 'shop-awning', 'table-goods',
  'amphora-stack', 'fish-stall', 'meat-stall', 'crane',
])

const failures: string[] = []
const eraReports: Record<string, unknown>[] = []

for (const year of targetYears) {
  const era = eraAt(tl, year)
  const city: GeneratedCity = generateCity(plan, { year, maxBuildings })
  const [w0, w1] = city.window

  // 1. Finite float audit across all typed buffers
  let badFloats = 0
  badFloats += countBadFloats(city.ground.positions)
  badFloats += countBadFloats(city.far.positions)
  badFloats += countBadFloats(city.water.positions)
  badFloats += countBadFloats(city.lifeTable)
  badFloats += countBadFloats(city.lots.f)
  badFloats += countBadFloats(city.smoke)
  badFloats += countBadFloats(city.ivyWalls)
  badFloats += countBadFloats(city.nav.nodes)
  for (const ch of city.chunks) {
    badFloats += countBadFloats(ch.mesh.positions)
    if (ch.far !== ch.mesh) badFloats += countBadFloats(ch.far.positions)
  }
  for (const t of city.trees) badFloats += countBadFloats(t.data)
  for (const p of city.props) badFloats += countBadFloats(p.data)
  if (badFloats > 0) failures.push(`${era.id} (${year}): ${badFloats} non-finite floats in generated buffers`)

  // 2. District audit sanity (no Infinity/NaN effectiveArea or quota)
  let badQuotas = 0
  for (const d of city.audit.districts) {
    if (!Number.isFinite(d.area) || !Number.isFinite(d.estimate) || !Number.isFinite(d.quota)) badQuotas++
  }
  if (badQuotas > 0) failures.push(`${era.id} (${year}): ${badQuotas} districts have non-finite area/estimate/quota`)

  // 3. Protected greenery intrusion audit (commercial/industrial props inside parks/horti/cemeteries)
  let parkIntrusions = 0
  const intrusionSamples: string[] = []
  for (const group of city.props) {
    if (!FORBIDDEN_PARK_PROPS.has(group.kind)) continue
    const data = group.data
    for (let i = 0; i < data.length; i += 7) {
      const px = data[i], pz = data[i + 2], pFrom = data[i + 5], pTo = data[i + 6]
      if (year < pFrom || year >= pTo) continue
      const res = resolveAtlasAt(city.atlas, px, pz, year, { includeStreets: false })
      if (res.isProtectedGreen || isGreenPolicy(res.propPolicy)) {
        parkIntrusions++
        if (intrusionSamples.length < 5) {
          intrusionSamples.push(`${group.kind}@(${Math.round(px)},${Math.round(pz)}) in ${res.zone?.id ?? 'green'}`)
        }
      }
    }
  }
  if (parkIntrusions > 0) {
    failures.push(`${era.id} (${year}): ${parkIntrusions} commercial/industrial props intrude into protected parks/horti (${intrusionSamples.join(', ')})`)
  }

  // 4. Tree trunk inside standing lot footprint check
  const CELL = 36
  const lotGrid = new Map<number, number[]>()
  const keyOf = (i: number, j: number) => (i + 32768) * 65536 + (j + 32768)
  const lf = city.lots.f
  const nLots = Math.floor(lf.length / 8)
  for (let i = 0; i < nLots; i++) {
    if (year < lf[i * 8 + 5] || year >= lf[i * 8 + 6]) continue
    const k = keyOf(Math.floor(lf[i * 8] / CELL), Math.floor(lf[i * 8 + 1] / CELL))
    let arr = lotGrid.get(k)
    if (!arr) lotGrid.set(k, (arr = []))
    arr.push(i)
  }
  let treesInBuildings = 0
  for (const tg of city.trees) {
    if (tg.kind === 'shrub') continue
    const td = tg.data
    for (let i = 0; i < td.length; i += 7) {
      const tx = td[i], tz = td[i + 2], tFrom = td[i + 5], tTo = td[i + 6]
      if (year < tFrom || year >= tTo) continue
      const ci = Math.floor(tx / CELL), cj = Math.floor(tz / CELL)
      let hit = false
      for (let di = -1; di <= 1 && !hit; di++) {
        for (let dj = -1; dj <= 1 && !hit; dj++) {
          const bucket = lotGrid.get(keyOf(ci + di, cj + dj))
          if (!bucket) continue
          for (const li of bucket) {
            const dx = tx - lf[li * 8], dz = tz - lf[li * 8 + 1]
            const c = Math.cos(-lf[li * 8 + 2]), s = Math.sin(-lf[li * 8 + 2])
            const u = dx * c - dz * s, v = dx * s + dz * c
            if (Math.abs(u) < lf[li * 8 + 3] * 0.48 && Math.abs(v) < lf[li * 8 + 4] * 0.48) {
              hit = true
              break
            }
          }
        }
      }
      if (hit) treesInBuildings++
    }
  }
  if (treesInBuildings > 0) {
    failures.push(`${era.id} (${year}): ${treesInBuildings} non-shrub tree trunks stand inside active building footprints`)
  }

  // 5. Expired-water ghost-hole check: expired basins wholly inside a dense standing district should contain lots
  const standingDensePolys = city.audit.districts
    .filter(d => year >= d.from && year < d.to && d.density >= 0.65 && !['garden', 'farmland', 'civic', 'religious', 'palace'].includes(d.use))
    .map(d => d.poly)
  const ghostHoles: string[] = []
  for (const w of plan.water ?? []) {
    if (w.kind === 'river' || w.kind === 'canal' || (w.points?.length ?? 0) < 3) continue
    if (present(w, w0, w1)) continue // active in this era, not expired
    const pts = w.points.map(L)
    if (Math.abs(polygonArea(pts)) < 15000) continue
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length
    const cz = pts.reduce((s, p) => s + p[1], 0) / pts.length
    const inDense = standingDensePolys.some(poly => pointInPolygon([cx, cz], poly))
    if (!inDense) continue
    // Check whether at least one standing lot or site occupies the reclaimed footprint
    let occupied = false
    for (let i = 0; i < nLots; i++) {
      if (year < lf[i * 8 + 5] || year >= lf[i * 8 + 6]) continue
      if (pointInPolygon([lf[i * 8], lf[i * 8 + 1]], pts)) { occupied = true; break }
    }
    if (!occupied && city.sites.some(st => year >= st.from && year < st.to && pointInPolygon([st.x, st.z], pts))) {
      occupied = true
    }
    if (!occupied) ghostHoles.push(w.id)
  }
  if (ghostHoles.length > 0) {
    failures.push(`${era.id} (${year}): expired water features left empty ghost holes inside dense districts: ${ghostHoles.join(', ')}`)
  }

  // 6. Generation latency guard (catches O(S^2 + G*S) spatial regressions)
  if (city.stats.ms > maxGenMs) {
    failures.push(`${era.id} (${year}): generation took ${city.stats.ms} ms (> ${maxGenMs} ms budget)`)
  }

  eraReports.push({
    year,
    era: era.id,
    culture: era.culture,
    generationMs: city.stats.ms,
    buildings: city.stats.buildings,
    landmarks: city.stats.landmarks,
    trees: city.stats.trees,
    props: city.stats.props,
    badFloats,
    badQuotas,
    parkIntrusions,
    treesInBuildings,
    ghostHoles,
  })
}

console.log(JSON.stringify({ city: citySlug, maxBuildings, eras: eraReports, failures }, null, 2))
if (failures.length > 0) process.exit(1)
