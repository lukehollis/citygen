#!/usr/bin/env bun
/**
 * Automated Spatial Quality & Anti-Artifact Auditor for Tiny Glade Procedural Cities.
 *
 * Checks every generated era for:
 *   1. Finite geometry (`badFloats == 0` across chunks, ground, far land, water, lots, trees, props, ivyWalls, nav).
 *   2. Zero stationary commercial/industrial prop intrusion inside protected parks/horti/cemeteries
 *      (excluding documented thoroughfare carriageways passing alongside/through parks).
 *   3. Zero `Infinity`/`NaN` district areas or quotas.
 *   4. Canopy & trunk clearance: zero non-shrub trees standing inside closed standing landmarks or wall curtains,
 *      and zero wild/forest trees standing inside building roofs (excluding intentional inner peristyle/light-court trees).
 *   5. Temporal obstacle hygiene: at production building budgets (unconstrained or >= 20k lots), expired water basins
 *      wholly inside dense standing districts must not leave empty ghost holes.
 *   6. Generation latency check (guards against quadratic O(S^2 + G*S) spatial regressions).
 *
 * Usage:
 *   bun .agents/skills/tiny-glade-city-quality-passes/scripts/spatial_quality_audit.ts --city rome --years -700,320,1200
 *   bun .agents/skills/tiny-glade-city-quality-passes/scripts/spatial_quality_audit.ts --city rome --all
 */
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { registerAllTinyGladeArtShards } from '../../../../src/art-db/shards'
import { generateCity, type GeneratedCity } from '../../../../src/worlds/cities/engine/generate'
import { distToSegment, makeFrame, pointInPolygon, polygonArea, toLocal, type V2 } from '../../../../src/worlds/cities/engine/geo'
import { makeRng } from '../../../../src/worlds/cities/engine/rng'
import { ruinify } from '../../../../src/worlds/cities/engine/ruins'
import { SURF, type Solid } from '../../../../src/worlds/cities/engine/solids'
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
const maxBuildings = Number(option('max-buildings', '26000'))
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

// Stationary commercial/industrial props strictly forbidden inside serene parks, horti, mausoleum lawns & cemeteries
const FORBIDDEN_PARK_PROPS = new Set([
  'stall', 'market-stall', 'barrel', 'crate', 'sack',
  'anvil', 'forge', 'kiln', 'vat', 'tannery', 'drying-rack', 'shop-awning', 'table-goods',
  'amphora-stack', 'fish-stall', 'meat-stall', 'crane',
])

const OPEN_LANDMARKS = new Set([
  'plaza', 'forum', 'agora', 'market', 'park', 'garden', 'cemetery',
  'aqueduct', 'bridge', 'mole', 'stoa', 'wall', 'gate', 'triumphal_arch',
  'harbor', 'dock', 'stairs',
])
const COURTYARD_TREE_SPECIES = new Set(['fig', 'olive', 'citrus', 'apple', 'mulberry'])

const failures: string[] = []
const eraReports: Record<string, unknown>[] = []

for (const year of targetYears) {
  const era = eraAt(tl, year)
  const rawLandmarks = new Map<string, { parts: Solid[]; gy: number }>()
  const city: GeneratedCity = generateCity(plan, {
    year,
    maxBuildings,
    onLandmarkParts: (id, parts, gy) => { rawLandmarks.set(id, { parts, gy }) },
  })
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

  // 3. Protected greenery intrusion audit (stationary commercial/industrial props inside parks/horti/cemeteries, off documented roads)
  const documentedStreets = city.audit.streets.filter(s => !s.auto && year >= s.from && year < s.to)
  const onDocumentedRoad = (p: V2): boolean => {
    for (const s of documentedStreets) {
      const half = s.width * 0.5 + 2.5
      for (let i = 1; i < s.pts.length; i++) {
        if (distToSegment(p, s.pts[i - 1], s.pts[i]) <= half) return true
      }
    }
    return false
  }
  const activeParkPolys = city.atlas.zones
    .filter(z => z.priority >= 95 && z.poly && z.poly.length >= 3 && year >= z.from && year < z.to && z.category !== 'district')
    .map(z => ({ id: z.id, pts: z.poly! }))

  let parkIntrusions = 0
  const intrusionSamples: string[] = []
  for (const group of city.props) {
    if (!FORBIDDEN_PARK_PROPS.has(group.kind)) continue
    const data = group.data
    for (let i = 0; i < data.length; i += 7) {
      const px = data[i], pz = data[i + 2], pFrom = data[i + 5], pTo = data[i + 6]
      if (year < pFrom || year >= pTo) continue
      const p: V2 = [px, pz]
      const hitPark = activeParkPolys.find(g => pointInPolygon(p, g.pts))
      if (!hitPark) continue
      if (onDocumentedRoad(p)) continue
      const res = resolveAtlasAt(city.atlas, px, pz, year, { includeStreets: false })
      if (res.isProtectedGreen || isGreenPolicy(res.propPolicy)) {
        parkIntrusions++
        if (intrusionSamples.length < 5) {
          intrusionSamples.push(`${group.kind}@(${Math.round(px)},${Math.round(pz)}) in ${hitPark.id}`)
        }
      }
    }
  }
  if (parkIntrusions > 0) {
    failures.push(`${era.id} (${year}): ${parkIntrusions} commercial/industrial props intrude into protected parks/horti (${intrusionSamples.join(', ')})`)
  }

  // 4. Tree trunk clearance against closed standing landmarks (using exact plan footprint when present) and non-courtyard building roofs
  const landmarkOutlines = new Map(
    (plan.landmarks ?? [])
      .filter(lm => (lm.footprint?.length ?? 0) >= 3)
      .map(lm => [lm.id, lm.footprint!.map(L)]),
  )
  const closedSites = city.sites
    .filter(st => year >= st.built && year < st.to && !OPEN_LANDMARKS.has(st.type))
    .map(st => ({ st, poly: landmarkOutlines.get(st.id) }))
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
  let treesInLandmarks = 0
  let wildTreesInBuildings = 0
  for (const tg of city.trees) {
    if (tg.kind === 'shrub') continue
    const td = tg.data
    const canBeCourtTree = COURTYARD_TREE_SPECIES.has(tg.kind)
    for (let i = 0; i < td.length; i += 7) {
      const tx = td[i], tz = td[i + 2], tScale = td[i + 3], tFrom = td[i + 5], tTo = td[i + 6]
      if (year < tFrom || year >= tTo) continue
      for (const { st, poly } of closedSites) {
        if (Math.abs(tx - st.x) > st.L + st.W || Math.abs(tz - st.z) > st.L + st.W) continue
        if (poly) {
          if (pointInPolygon([tx, tz], poly)) { treesInLandmarks++; break }
        } else {
          const dx = tx - st.x, dz = tz - st.z
          const c = Math.cos(-st.rot), s = Math.sin(-st.rot)
          const u = dx * c - dz * s, v = dx * s + dz * c
          if (Math.abs(u) < st.L * 0.46 && Math.abs(v) < st.W * 0.46) {
            treesInLandmarks++
            break
          }
        }
      }
      const ci = Math.floor(tx / CELL), cj = Math.floor(tz / CELL)
      let hit = false
      for (let di = -1; di <= 1 && !hit; di++) {
        for (let dj = -1; dj <= 1 && !hit; dj++) {
          const bucket = lotGrid.get(keyOf(ci + di, cj + dj))
          if (!bucket) continue
          for (const li of bucket) {
            const w = lf[li * 8 + 3], d = lf[li * 8 + 4]
            const dx = tx - lf[li * 8], dz = tz - lf[li * 8 + 1]
            const c = Math.cos(-lf[li * 8 + 2]), s = Math.sin(-lf[li * 8 + 2])
            const u = dx * c - dz * s, v = dx * s + dz * c
            if (Math.abs(u) < w * 0.46 && Math.abs(v) < d * 0.46) {
              // Allow intentional peristyle / inner light-court trees inside large courtyard footprints
              const inInnerCourt = canBeCourtTree && tScale <= 1.05 && Math.min(w, d) >= 9.5 && Math.abs(u) < w * 0.32 && Math.abs(v) < d * 0.32
              if (!inInnerCourt) { hit = true; break }
            }
          }
        }
      }
      if (hit) wildTreesInBuildings++
    }
  }
  if (treesInLandmarks > 0) {
    failures.push(`${era.id} (${year}): ${treesInLandmarks} tree trunks stand inside closed standing landmarks`)
  }
  if (wildTreesInBuildings > 0) {
    failures.push(`${era.id} (${year}): ${wildTreesInBuildings} non-courtyard tree trunks stand inside active building footprints`)
  }

  // 5. Expired-water ghost-hole check (enforced at production building budgets when not artificially capped low)
  const standingDensePolys = city.audit.districts
    .filter(d => year >= d.from && year < d.to && d.density >= 0.65 && !['garden', 'farmland', 'civic', 'religious', 'palace'].includes(d.use))
    .map(d => d.poly)
  const ghostHoles: string[] = []
  if (!city.audit.constrained || maxBuildings >= 20000) {
    for (const w of plan.water ?? []) {
      if (w.kind === 'river' || w.kind === 'canal' || (w.points?.length ?? 0) < 3) continue
      if (present(w, w0, w1)) continue
      const pts = w.points.map(L)
      if (Math.abs(polygonArea(pts)) < 15000) continue
      const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length
      const cz = pts.reduce((s, p) => s + p[1], 0) / pts.length
      if (!standingDensePolys.some(poly => pointInPolygon([cx, cz], poly))) continue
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
  }

  // 6. Generation latency guard (catches O(S^2 + G*S) spatial regressions)
  if (city.stats.ms > maxGenMs) {
    failures.push(`${era.id} (${year}): generation took ${city.stats.ms} ms (> ${maxGenMs} ms budget)`)
  }

  // 7. Ruin structural physics & gravity DAG audit (zero floating beams/slabs/statues, zero stripped tree poles, zero perishable roof/wood/cloth fragments)
  let floatingRuinSolids = 0
  let bareRuinTreeTrunks = 0
  let perishableRuinSolids = 0
  const floatingRuinSamples: string[] = []
  for (const st of city.sites) {
    if (st.ruin === undefined || year < st.ruin || year >= st.to) continue
    const raw = rawLandmarks.get(st.id)
    if (!raw || raw.parts.length === 0) continue
    const ruined = ruinify(raw.parts.map(p => ({ ...p })), makeRng(12345), raw.gy, 0.5)
    const foliage = ruined.filter(p => p.surf?.k === SURF.foliage || p.top?.k === SURF.foliage)
    for (const p of ruined) {
      const gY = p.g ?? raw.gy
      if (p.t === 'cyl' && p.surf?.k === SURF.wood && p.r <= 0.85) {
        const hasCrown = foliage.some(f => 'x' in f && Math.hypot(f.x - p.x, f.z - p.z) <= 4.5 && f.y >= p.y + p.h * 0.1)
        if (!hasCrown) bareRuinTreeTrunks++
        continue
      }
      const k = p.surf?.k, tk = p.top?.k
      if ((k === SURF.roof || tk === SURF.roof || k === SURF.wood || tk === SURF.wood || k === SURF.cloth || tk === SURF.cloth) && !((p.t === 'dome' || p.t === 'vault') && p.h > 12)) {
        perishableRuinSolids++
      }
      if (k !== SURF.foliage && tk !== SURF.foliage && p.y > gY + 1.0) {
        const hasLower = ruined.some(b => {
          if (b === p || b.surf?.k === SURF.foliage || b.top?.k === SURF.foliage) return false
          if (b.y >= p.y - 0.04 || b.y + b.h < p.y - 0.35) return false
          if ('x' in p && 'x' in b) {
            const rP = 'w' in p ? Math.hypot(p.w, p.d) * 0.5 : 'r' in p ? p.r : 'rx' in p ? Math.max(p.rx, p.rz) : 2
            const rB = 'w' in b ? Math.hypot(b.w, b.d) * 0.5 : 'r' in b ? b.r : 'rx' in b ? Math.max(b.rx, b.rz) : 2
            return Math.hypot(p.x - b.x, p.z - b.z) <= rP + rB + 1.2
          }
          return true
        })
        if (!hasLower) {
          floatingRuinSolids++
          if (floatingRuinSamples.length < 5) floatingRuinSamples.push(`${st.id}:${p.t}@y=${p.y.toFixed(1)}(g=${gY.toFixed(1)})`)
        }
      }
    }
  }
  if (floatingRuinSolids > 0) {
    failures.push(`${era.id} (${year}): ${floatingRuinSolids} floating ruined-landmark solids (${floatingRuinSamples.join(', ')})`)
  }
  if (bareRuinTreeTrunks > 0) {
    failures.push(`${era.id} (${year}): ${bareRuinTreeTrunks} canopy-less bare tree trunks left standing in ruined landmarks`)
  }
  if (perishableRuinSolids > 0) {
    failures.push(`${era.id} (${year}): ${perishableRuinSolids} perishable roof/wood/cloth solids survived in ruined landmarks`)
  }

  // 8. Cross-district house↔house severe overlaps & house↔monument (real rotated footprint) intrusions
  let severeHouseOverlaps = 0
  let houseInMonuments = 0
  const houseOverlapSamples: string[] = []
  const houseMonumentSamples: string[] = []
  const activeLots: { idx: number; x: number; z: number; rot: number; w: number; d: number }[] = []
  for (let i = 0; i < nLots; i++) {
    if (year < lf[i * 8 + 5] || year >= lf[i * 8 + 6]) continue
    activeLots.push({ idx: i, x: lf[i * 8], z: lf[i * 8 + 1], rot: lf[i * 8 + 2], w: lf[i * 8 + 3], d: lf[i * 8 + 4] })
  }
  const hGrid = new Map<number, number[]>()
  for (let i = 0; i < activeLots.length; i++) {
    const b = activeLots[i]
    const k = keyOf(Math.floor(b.x / 30), Math.floor(b.z / 30))
    let arr = hGrid.get(k)
    if (!arr) hGrid.set(k, (arr = []))
    arr.push(i)
  }
  for (let i = 0; i < activeLots.length; i++) {
    const bi = activeLots[i]
    const ri = Math.min(bi.w, bi.d) * 0.42
    const cx = Math.floor(bi.x / 30), cz = Math.floor(bi.z / 30)
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const arr = hGrid.get(keyOf(cx + dx, cz + dz))
        if (!arr) continue
        for (const j of arr) {
          if (j <= i) continue
          const bj = activeLots[j]
          const rj = Math.min(bj.w, bj.d) * 0.42
          const dist = Math.hypot(bi.x - bj.x, bi.z - bj.z)
          if (dist < (ri + rj) * 0.65) {
            severeHouseOverlaps++
            if (houseOverlapSamples.length < 5) {
              houseOverlapSamples.push(`lot#${bi.idx}@(${bi.x.toFixed(0)},${bi.z.toFixed(0)}) vs lot#${bj.idx}@(${bj.x.toFixed(0)},${bj.z.toFixed(0)}) d=${dist.toFixed(1)}m`)
            }
          }
        }
      }
    }
  }
  for (const { st } of closedSites) {
    if (st.type === 'stairs' || st.type === 'harbor' || st.type === 'wall' || st.type === 'aqueduct' || st.type === 'bridge') continue
    const hw = st.L * 0.5 - 0.8, hd = st.W * 0.5 - 0.8
    if (hw <= 1 || hd <= 1) continue
    const c = Math.cos(-st.rot), s = Math.sin(-st.rot)
    const maxR = Math.hypot(st.L, st.W) * 0.5 + 20
    for (const b of activeLots) {
      if (Math.abs(b.x - st.x) > maxR || Math.abs(b.z - st.z) > maxR) continue
      const dx = b.x - st.x, dz = b.z - st.z
      const u = dx * c - dz * s, v = dx * s + dz * c
      if (Math.abs(u) < hw && Math.abs(v) < hd) {
        houseInMonuments++
        if (houseMonumentSamples.length < 5) {
          houseMonumentSamples.push(`lot#${b.idx}@(${b.x.toFixed(0)},${b.z.toFixed(0)}) in ${st.id}`)
        }
      }
    }
  }
  if (severeHouseOverlaps > 0) {
    failures.push(`${era.id} (${year}): ${severeHouseOverlaps} severe house↔house overlaps (${houseOverlapSamples.join(', ')})`)
  }
  if (houseInMonuments > 0) {
    failures.push(`${era.id} (${year}): ${houseInMonuments} houses stand inside closed monument footprints (${houseMonumentSamples.join(', ')})`)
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
    treesInLandmarks,
    wildTreesInBuildings,
    ghostHoles,
    floatingRuinSolids,
    bareRuinTreeTrunks,
    perishableRuinSolids,
    severeHouseOverlaps,
    houseInMonuments,
  })
}

console.log(JSON.stringify({ city: citySlug, maxBuildings, eras: eraReports, failures }, null, 2))
if (failures.length > 0) process.exit(1)
