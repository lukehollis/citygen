#!/usr/bin/env bun
/**
 * Art surface & assemblage audit for Tiny Glade procedural cities (headless, deterministic, no browser).
 *
 * Generates each requested era and fails (exit 1) when the generated world breaks one of the art contracts that can
 * be measured without looking at it:
 *
 *   1. Untextured surface share: the area of near structure meshed as `SURF.plain` (a flat tint the surface shader
 *      cannot weather) within the urban core. Plain is for small trim only; walls, roofs, paving and timber carry a
 *      typed surface so they take courses, wash, moss and wear.
 *   2. Footways off carriageways: no raised footway slab may lie on another street's carriageway (kerb stones used to
 *      cross the road at every junction).
 *   3. Ceremonial squares stay clear of trade: no stall, pavilion or tavern on an imperial forum; no food or goods
 *      stall on the Forum Romanum after 46 BC (its bankers' pavilions are designed and stay).
 *   4. Fitted paving: the close-up relief stones tile their street (no overlaps, tight joints, low tops).
 *   5. Hedgerows on the painted bounds: the CPU mirror of the shader's arable plots (fieldPlots.ts) inverts cleanly,
 *      and in every era that farms, thousands of hedge plants stand within a few metres of a plot bound.
 *   6. Ruin forms: a hall is never cut down to a flat-topped block, a round hall never to a disc, rubble is never a
 *      pyramid; a hall's walls stand at three or more heights, a podium that carries a colonnade stays whole.
 *   7. Medieval fabric: in a medieval era the tower house stands on a few lots in a hundred (never a quarter of
 *      towers), the ordinary row house on nearly all the rest, the generic block on few.
 *   8. No planks: no long, low slab of foliage lying on the ground (a crop row or a bed drawn as a raised green box).
 *   9. Ground paint by the fragment: the ground shader chooses each fragment's surface itself, not a whole triangle
 *      of the coarse grid from one corner (the saw teeth along every road and precinct).
 *  10. Generic blocks among Roman houses: the share of lots no blueprint fits, which get the plain block (a flat wall
 *      with drawn windows). This is a DEBT: the audit prints it against its target and fails only when it grows past
 *      its ceiling. Lower the ceiling whenever the share falls.
 *
 * The limits are the tightest the generated world meets today (2026-12-03), not a comfortable distance from it: a
 * change that makes any of them worse fails. A limit is loosened only with the reason written in the art review.
 *
 * Usage:
 *   bun .agents/skills/tiny-glade-city-art-direction/scripts/art_surface_audit.ts --city rome --years -700,320,1100
 *   bun .agents/skills/tiny-glade-city-art-direction/scripts/art_surface_audit.ts --city rome --years 320 --max-plain 0.2
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { tinyGladeArtDB } from '../../../../src/art-db/registry'
import { registerAllTinyGladeArtShards } from '../../../../src/art-db/shards'
import { plotSite, plotToWorld, toPlotSpace } from '../../../../src/worlds/cities/engine/fieldPlots'
import { generateCity, type GeneratedCity } from '../../../../src/worlds/cities/engine/generate'
import { pointInPolygon, type V2 } from '../../../../src/worlds/cities/engine/geo'
import { groundReliefForChunk, type GroundReliefQuad } from '../../../../src/worlds/cities/engine/groundRelief'
import { makeRng } from '../../../../src/worlds/cities/engine/rng'
import { ruinify } from '../../../../src/worlds/cities/engine/ruins'
import { MASONRY, MeshBuilder, meshSolid, PAVING, SURF, type MeshData, type Solid } from '../../../../src/worlds/cities/engine/solids'
import type { CityPlan } from '../../../../src/worlds/cities/engine/types'
import { PROP_COLLIDERS } from '../../../../src/worlds/cities/engine/walkSurface'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..')
const args = process.argv.slice(2)
const option = (name: string, fallback: string): string => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback
}

const citySlug = option('city', 'rome').toLowerCase()
const years = option('years', '320').split(',').map(s => Number(s.trim())).filter(Number.isFinite)
const maxBuildings = Number(option('max-buildings', '26000'))
const coreRadius = Number(option('core-radius', '1600'))
/** ceiling on the share of near-structure area left `SURF.plain` in the urban core */
const maxPlain = Number(option('max-plain', '0.13'))
/** metres of footway allowed on other streets' carriageways (sampling slack only) */
const maxFootwayOnRoad = Number(option('max-footway-on-road', '6'))
/** hedge plants wanted on the plot bounds in an era that farms (shrubs elsewhere fall on a bound by chance: a few hundred) */
const minHedgerow = Number(option('min-hedgerow', '8000'))
/** the most medieval houses that may be tower houses, the fewest towers in an era that has them, the most generic blocks */
const maxTowerShare = Number(option('max-tower-share', '0.05'))
const minTowers = Number(option('min-towers', '150'))
const maxGenericShare = Number(option('max-generic-share', '0.08'))
/** DEBT: Roman lots that get the generic block. Target: <= 10%. Locked down from 41.7% to 8% after Roman seenYear fix. */
const targetGenericRoman = Number(option('target-generic-roman', '0.10'))
const ceilingGenericRoman = Number(option('ceiling-generic-roman', '0.08'))
/** the year the tower house appears (its blueprint's era) */
const TOWER_AGE = 1084

const planPath = path.join(ROOT, 'public/worlds/cities/plans', `${citySlug}.json`)
if (!existsSync(planPath)) throw new Error(`City plan not found at ${planPath}`)
const plan = JSON.parse(readFileSync(planPath, 'utf8')) as CityPlan
if (!years.length) throw new Error('No valid --years given')
registerAllTinyGladeArtShards()

const SURF_NAME = Object.fromEntries(Object.entries(SURF).map(([name, id]) => [id, name])) as Record<number, string>
const IMPERIAL_FORUM = /forum of (trajan|augustus|caesar|nerva|peace|transitorium|julius|vespasian)|forum (julium|august|transitorium|pacis|traiani)|templum pacis/i
const CEREMONIAL_BASILICAS = new Set(['a-basilica-julia', 'a-basilica-aemilia', 'a4-basilica-ulpia', 'a3-basilica-maxentius'])
const STALL_KIND = /stall|goods-table|produce-baskets|thermopolium-counter|market-pavilion|tavern-cluster/
const FORUM_ROMANUM = 'a-forum-square'
const FORUM_MARKET_ENDS = -46

/** Area of a mesh by surface kind, for triangles whose centroid lies within `radius` of the plan's centre. */
function areaByKind(mesh: MeshData, radius: number, into: Map<number, number>) {
  const p = mesh.positions, s = mesh.surf
  for (let t = 0; t + 8 < p.length; t += 9) {
    const cx = (p[t] + p[t + 3] + p[t + 6]) / 3, cz = (p[t + 2] + p[t + 5] + p[t + 8]) / 3
    if (cx * cx + cz * cz > radius * radius) continue
    const ux = p[t + 3] - p[t], uy = p[t + 4] - p[t + 1], uz = p[t + 5] - p[t + 2]
    const vx = p[t + 6] - p[t], vy = p[t + 7] - p[t + 1], vz = p[t + 8] - p[t + 2]
    const area = 0.5 * Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx)
    const kind = Math.floor(s[(t / 3) * 4] / 10)
    into.set(kind, (into.get(kind) ?? 0) + area)
  }
}

function insideBox(x: number, z: number, site: GeneratedCity['sites'][number], pad: number): boolean {
  const dx = x - site.x, dz = z - site.z
  const cs = Math.cos(site.rot), sn = Math.sin(site.rot)
  return Math.abs(dx * cs + dz * sn) <= site.L / 2 + pad && Math.abs(-dx * sn + dz * cs) <= site.W / 2 + pad
}

/** Fitted relief on a synthetic silex street: the stones must tile it. */
function reliefFit(): { stones: number; coverage: number; maxTop: number; overlaps: number } {
  const quad: GroundReliefQuad = { pts: [[20, 20], [44, 20], [44, 27], [20, 27]], c: '#786b63', life: { begun: -1000, from: -1000, to: 3000 }, paving: PAVING.basalt }
  const stones = groundReliefForChunk([quad], 0, 0, 320, { height: () => 0, wet: () => false })
  let area = 0, maxTop = 0, overlaps = 0
  const mids: V2[] = []
  for (const st of stones) {
    if (st.h <= 0) continue
    let a = 0
    for (let i = 0, j = st.pts.length - 1; i < st.pts.length; j = i++) a += (st.pts[j][0] - st.pts[i][0]) * (st.pts[j][1] + st.pts[i][1])
    area += Math.abs(a) / 2
    maxTop = Math.max(maxTop, st.h + st.crown)
    mids.push([st.pts.reduce((n, q) => n + q[0], 0) / st.pts.length, st.pts.reduce((n, q) => n + q[1], 0) / st.pts.length])
  }
  const raised = stones.filter(st => st.h > 0)
  for (let i = 0; i < raised.length; i++) {
    for (let j = 0; j < mids.length; j++) if (i !== j && pointInPolygon(mids[j], raised[i].pts)) overlaps++
  }
  return { stones: raised.length, coverage: area / (24 * 7), maxTop, overlaps }
}

/** Ruin forms on a synthetic precinct: a podium under a colonnade, a hall, a round hall and a long arcade, forty times. */
function ruinForms() {
  const stone = { k: SURF.masonry, s: MASONRY.ashlar, a: 0.5, b: 1.1 }
  const brick = { k: SURF.masonry, s: MASONRY.brick, a: 0.16, b: 0.44 }
  const r = { trials: 0, lids: 0, discs: 0, pyramids: 0, levelled: 0, rings: 0, podiums: 0, arcadesLevel: 0, giantTurf: 0 }
  for (let seed = 1; seed <= 40; seed++) {
    const parts: Solid[] = [
      { t: 'box', x: 0, y: 0, z: 0, w: 30, d: 18, h: 3.6, c: '#d8cfbf', surf: stone },
      ...[-12, -6, 0, 6, 12].map((u): Solid => ({ t: 'column', x: u, y: 3.6, z: 7, r: 0.5, h: 8, order: 'ionic', c: '#eeeeee' })),
      { t: 'box', x: 60, y: 0, z: 0, w: 40, d: 22, h: 14, c: '#be6f4e', surf: brick },
      { t: 'cyl', x: 120, y: 0, z: 0, r: 11, h: 15, c: '#be6f4e', surf: brick },
      { t: 'arcade', x: 190, y: 0, z: 0, w: 60, d: 1.4, h: 9, n: 12, aw: 3.2, ah: 4.5, c: '#d8cfbf', surf: stone },
    ]
    const out = ruinify(parts, makeRng(seed * 7919), 0, 0.5)
    r.trials++
    const hall = out.filter(s => (s.t === 'box' || s.t === 'bevel') && Math.abs(s.x - 60) < 24 && Math.abs(s.z) < 14)
    for (const s of hall) if ((s.t === 'box' || s.t === 'bevel') && Math.min(s.w, s.d) > 5.5 && s.h >= 3.2) r.lids++
    if (new Set(hall.filter(s => s.y < 0.1).map(s => s.h.toFixed(1))).size >= 3) r.levelled++
    for (const s of out) {
      if (s.t === 'cyl' && s.r > 6) r.discs++
      if (s.t === 'pyr') r.pyramids++
      if (s.t === 'ext' && s.surf?.k === SURF.paving && s.surf.s === PAVING.earth && s.pts.length >= 6) {
        const xs = s.pts.map(p => p[0]), zs = s.pts.map(p => p[1])
        const span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs))
        if (span > 6.0) r.giantTurf++
      }
    }
    if (out.some(s => s.t === 'ring' && Math.abs(s.x - 120) < 1)) r.rings++
    if (out.some(s => s.t === 'box' && Math.abs(s.x) < 1 && s.w === 30 && s.h === 3.6)) r.podiums++
    const runs = out.filter(s => s.t === 'arcade' && Math.abs(s.x - 190) < 31)
    if (runs.length === 1 && runs[0].t === 'arcade' && runs[0].n === 12) r.arcadesLevel++
  }
  return r
}

let failed = false
const fail = (msg: string) => { failed = true; console.error(`  FAIL ${msg}`) }

const forms = ruinForms()
console.log(`ruin forms (${forms.trials} trials): halls cut to a flat block ${forms.lids}, round halls left as a solid drum ${forms.discs}, pyramid mounds ${forms.pyramids}; halls with walls at 3+ heights ${forms.levelled}, round halls as broken rings ${forms.rings}, podiums kept whole ${forms.podiums}, arcades left level end to end ${forms.arcadesLevel}`)
if (forms.lids > 0) fail(`${forms.lids} ruined hall(s) were cut down to a flat-topped block: a volume's outer walls must stand broken, open to the sky (ruins.ts brokenShell)`)
if (forms.discs > 0) fail(`${forms.discs} ruined round hall(s) are a solid drum cut flat: they must stand as a broken ring`)
if (forms.pyramids > 0) fail(`${forms.pyramids} rubble mound(s) are pyramids: rubble lies in low rounded heaps`)
if (forms.levelled < forms.trials) fail(`only ${forms.levelled} of ${forms.trials} ruined halls stand at three or more wall heights: ruins end in broken stepped courses`)
if (forms.rings < forms.trials) fail(`${forms.trials - forms.rings} ruined round hall(s) left no ring of wall`)
if (forms.podiums < forms.trials) fail(`${forms.trials - forms.podiums} podium(s) carrying a colonnade were hollowed out or cut down: a podium is solid through and stands`)
if (forms.arcadesLevel > 0) fail(`${forms.arcadesLevel} of ${forms.trials} long arcades stand level from end to end: an arcade falls in runs`)
if (forms.giantTurf > 0) fail(`${forms.giantTurf} ruined platform turf patch(es) exceed 6 m diameter: keep turfOn drifts subtle (r <= 1.9 m)`)

// 9 & 13. Shader & grade invariants (per-fragment ground paint, textured relief stones, organic robbed paving, non-plum AO, day-gated night SSS, NaN-proof finish)
const groundShader = readFileSync(path.join(ROOT, 'src/art-db/materials/tinyGladeCityMaterials.ts'), 'utf8')
const postShader = readFileSync(path.join(ROOT, 'src/art-db/materials/tinyGladeCityPostPipeline.ts'), 'utf8')
const natureSrc = readFileSync(path.join(ROOT, 'src/worlds/cities/engine/livingNature.ts'), 'utf8')
const perFragment = groundShader.includes('vGs0[k]') && !/float surface = floor\(vGroundSurface/.test(groundShader)
const reliefPavingTextured = /else if \(style == 3\.0\)\s*\{[\s\S]*?grainA[\s\S]*?crackLine/.test(groundShader)
const robbedNotChecker = !/float gone = step\(h21\(floor\(/.test(groundShader)
const nonPlumAo = !/aoDayColor\s*=\s*['"]#3d3037['"]/i.test(postShader)
const nanSafeFinish = postShader.includes('sanitizeFinish') && postShader.includes('isnan(')
const dayGatedSss = natureSrc.includes('dayGate') && natureSrc.includes('uNight')
console.log(`shader & grade gates: perFragment=${perFragment}, reliefPaving=${reliefPavingTextured}, organicRobbed=${robbedNotChecker}, nonPlumAo=${nonPlumAo}, nanSafeFinish=${nanSafeFinish}, dayGatedSss=${dayGatedSss}`)
if (!perFragment) fail('the ground shader takes each triangle\'s surface from one corner (flat vGroundSurface): every edge of paving, earth and field becomes saw teeth the size of the land grid')
if (!reliefPavingTextured) fail('SURF.paving style == 3.0 (PAVING.asphalt used by fitted relief stones) is missing procedural mineral stone texturing in tinyGladeCityMaterials.ts')
if (!robbedNotChecker) fail('robbed ruin paving uses a hard axis-aligned grid checkerboard (step(h21(floor(...)))) instead of organic domain-warped erosion')
if (!nonPlumAo) fail('tinyGladeCityPostPipeline.ts uses plum aoDayColor (#3d3037); daytime contact AO must be warm umber or cool grey')
if (!nanSafeFinish) fail('tinyGladeCityPostPipeline.ts must sanitize NaN/Inf both pre-bloom and post-bloom (sanitizeFinish)')
if (!dayGatedSss) fail('livingNature.ts must gate grass/ivy/blossom SSS by daytime factor (uNight / dayGate) so night foliage never glows neon green')

// 7, 10. which blueprint each medieval and each Roman lot gets (counted as the city is generated)
const medievalHouses = new Map<string, number>()
const romanHouses = new Map<string, number>()
const debts: string[] = []
const buildHouse = tinyGladeArtDB.buildVernacularHouse.bind(tinyGladeArtDB)
;(tinyGladeArtDB as { buildVernacularHouse: typeof buildHouse }).buildVernacularHouse = (ctx, accept) => {
  const built = buildHouse(ctx, accept)
  const tally = ctx.culture === 'medieval' ? medievalHouses : ctx.culture === 'roman' ? romanHouses : null
  if (tally) {
    const id = built?.blueprintId ?? 'generic'
    tally.set(id, (tally.get(id) ?? 0) + 1)
  }
  return built
}

const fit = reliefFit()
console.log(`relief fit: ${fit.stones} stones, coverage ${(fit.coverage * 100).toFixed(1)}%, highest top ${fit.maxTop.toFixed(3)} m, overlaps ${fit.overlaps}`)
if (fit.stones < 200) fail(`fitted silex laid only ${fit.stones} stones on a 24 x 7 m street (expected several hundred)`)
if (fit.coverage < 0.78 || fit.coverage > 0.99) fail(`fitted silex covers ${(fit.coverage * 100).toFixed(1)}% of its street (want 78-99%: tight joints, no overlaps)`)
if (fit.overlaps > 0) fail(`${fit.overlaps} fitted stones overlap a neighbour`)
if (fit.maxTop > 0.08) fail(`a relief stone stands ${fit.maxTop.toFixed(3)} m proud (feet are grounded to within 0.14 m: keep tops <= 0.08 m)`)

// the plot mirror must undo its own displacement: a hedge is placed through plotToWorld, and tested through toPlotSpace
let worstRoundTrip = 0
for (let k = 0; k < 400; k++) {
  const b: V2 = [((k * 37) % 61) - 30 + 0.37, ((k * 53) % 59) - 29 + 0.61]
  const back = toPlotSpace(plotToWorld(b))
  worstRoundTrip = Math.max(worstRoundTrip, Math.hypot(back[0] - b[0], back[1] - b[1]))
}
console.log(`plot mirror: worst round trip ${(worstRoundTrip * 130).toFixed(3)} m`)
if (worstRoundTrip * 130 > 0.25) fail(`the plot mirror does not invert its displacement (${(worstRoundTrip * 130).toFixed(2)} m off): hedges would leave their painted bounds`)

for (const year of years) {
  const t0 = performance.now()
  medievalHouses.clear()
  romanHouses.clear()
  const city = generateCity(plan, { year, maxBuildings })
  const [w0, w1] = city.window
  console.log(`\n${citySlug} ${year} (${city.era.id}, window ${w0}..${w1}), generated in ${((performance.now() - t0) / 1000).toFixed(1)} s`)

  // 7. medieval fabric
  if (city.era.culture === 'medieval') {
    const all = [...medievalHouses.values()].reduce((a, b) => a + b, 0)
    const towers = [...medievalHouses.entries()].filter(([id]) => /casa-torre/.test(id)).reduce((a, [, n]) => a + n, 0)
    const generic = medievalHouses.get('generic') ?? 0
    console.log(`  medieval houses: ${all}; tower houses ${towers} (${(100 * towers / Math.max(1, all)).toFixed(1)}%), generic blocks ${generic} (${(100 * generic / Math.max(1, all)).toFixed(1)}%)`)
    if (all > 500) {
      if (towers / all > maxTowerShare) fail(`${(100 * towers / all).toFixed(1)}% of medieval houses are tower houses (limit ${(maxTowerShare * 100).toFixed(0)}%): towers stand among rows of ordinary houses, never a quarter of towers`)
      if (w1 > TOWER_AGE && towers < minTowers) fail(`only ${towers} tower houses in an era of towers (want >= ${minTowers}): the skyline has lost them`)
      if (generic / all > maxGenericShare) fail(`${(100 * generic / all).toFixed(1)}% of medieval houses are the generic block (limit ${(maxGenericShare * 100).toFixed(0)}%): a lot the row-house blueprint does not fit`)
    }
  }

  // 10. generic blocks among Roman houses (a debt with a ceiling)
  if (city.era.culture === 'roman') {
    const all = [...romanHouses.values()].reduce((a, b) => a + b, 0)
    const generic = romanHouses.get('generic') ?? 0
    if (all > 2000) {
      const share = generic / all
      console.log(`  Roman houses: ${all}; generic blocks ${generic} (${(100 * share).toFixed(1)}%; target ${(targetGenericRoman * 100).toFixed(0)}%, ceiling ${(ceilingGenericRoman * 100).toFixed(0)}%)`)
      if (share > ceilingGenericRoman) fail(`${(100 * share).toFixed(1)}% of Roman houses are the generic block, past the ceiling of ${(ceilingGenericRoman * 100).toFixed(0)}%: this debt may only come down`)
      else if (share > targetGenericRoman) debts.push(`${year}: ${(100 * share).toFixed(1)}% of Roman houses are the generic block (target ${(targetGenericRoman * 100).toFixed(0)}%): narrow and shallow lots need a blueprint of their own`)
      if (share < ceilingGenericRoman - 0.03) debts.push(`${year}: the generic-block share (${(100 * share).toFixed(1)}%) is well under its ceiling: lower --ceiling-generic-roman's default to lock the gain in`)
    }
  }

  // 8. no foliage planks OR flat rectangular garden slabs (catches both narrow hedge planks and compact palace courtyard green rectangles like old Domus Tiberiana)
  let planks = 0
  const plankAt: string[] = []
  for (const chunk of city.chunks) {
    for (const s of [...(chunk.detailSolids ?? []), ...(chunk.nearSolids ?? [])]) {
      if (s.t !== 'box' || s.h > 0.65) continue
      if (s.surf?.k !== SURF.foliage && s.top?.k !== SURF.foliage) continue
      if (s.life && (s.life.to <= w0 || s.life.from >= w1)) continue
      const longDim = Math.max(s.w, s.d), shortDim = Math.min(s.w, s.d)
      const isGroundPlank = longDim >= 4 && shortDim <= 1.6 && !(s.g !== undefined && s.y - s.g > 0.15)
      const isLongBedPlank = longDim >= 8 && shortDim <= 2.6
      const isPrecinctFoliageSlab = longDim >= 3.0 && longDim * shortDim >= 8.0
      if (!isGroundPlank && !isLongBedPlank && !isPrecinctFoliageSlab) continue
      planks++
      if (plankAt.length < 6) plankAt.push(`(${s.x.toFixed(0)}, ${s.z.toFixed(0)}, ${longDim.toFixed(1)}x${shortDim.toFixed(1)})`)
    }
  }
  console.log(`  planks/flat foliage slabs: ${planks}${plankAt.length ? ` e.g. ${plankAt.join(' ')}` : ''}`)
  if (planks > 0) fail(`${planks} flat foliage plank/slab(s) exist: beds and courtyard gardens must use recessed earth with layered organic shrub domes (k.gardenBed), never flat green boxes`)

  // 8b. No roof-mounted quay props (e.g., amphorae/dolia/cargo/carts teleported onto Emporium warehouse roofs at ~18.4 m)
  const empSite = city.sites.find(st => st.id === 'a2-emporium' && year >= st.from && year < st.to)
  if (empSite) {
    let roofProps = 0
    const roofAt: string[] = []
    const cs = Math.cos(-empSite.rot), sn = Math.sin(-empSite.rot)
    const gp = city.ground.positions
    const gN = Math.round(Math.sqrt(gp.length / 3))
    const gHalf = gN >= 2 ? -gp[0] : 1
    const gCell = gN >= 2 ? gp[3] - gp[0] : 1
    const gi = Math.max(0, Math.min(gN - 1, Math.round((empSite.x + gHalf) / gCell)))
    const gj = Math.max(0, Math.min(gN - 1, Math.round((empSite.z + gHalf) / gCell)))
    const empCenterGroundY = gp[(gj * gN + gi) * 3 + 1] ?? 0
    for (const grp of city.props) {
      if (['pigeon-flock', 'bird', 'seagull', 'wall-ivy'].includes(grp.kind)) continue
      const d = grp.data
      for (let i = 0; i < d.length; i += 7) {
        const px = d[i], py = d[i + 1], pz = d[i + 2], pFrom = d[i + 5], pTo = d[i + 6]
        if (year < pFrom || year >= pTo) continue
        const dx = px - empSite.x, dz = pz - empSite.z
        const u = dx * cs - dz * sn, v = dx * sn + dz * cs
        if (Math.abs(u) <= empSite.L * 0.49 && Math.abs(v) <= empSite.W * 0.49) {
          if (py > empCenterGroundY + 4.5) {
            roofProps++
            if (roofAt.length < 4) roofAt.push(`${grp.kind}@(${px.toFixed(0)},${py.toFixed(1)},${pz.toFixed(0)})`)
          }
        }
      }
    }
    console.log(`  Emporium roof-mounted props: ${roofProps}${roofAt.length ? ` e.g. ${roofAt.join(' ')}` : ''}`)
    if (roofProps > 0) fail(`${roofProps} Emporium prop(s) are standing on warehouse roofs (>4.5 m above quay center): clamp quay placement to the open deck`)
  }

  // 1. untextured share of the near structure in the urban core
  const near = new Map<number, number>()
  for (const chunk of city.chunks) areaByKind(chunk.mesh, coreRadius, near)
  const total = [...near.values()].reduce((a, b) => a + b, 0)
  const plain = (near.get(SURF.plain) ?? 0) / Math.max(1, total)
  const rows = [...near.entries()].sort((a, b) => b[1] - a[1]).map(([k, a]) => `${SURF_NAME[k] ?? k} ${(100 * a / total).toFixed(1)}%`)
  console.log(`  surfaces within ${coreRadius} m: ${rows.join(', ')}`)
  if (total > 5000 && plain > maxPlain) fail(`${(plain * 100).toFixed(1)}% of near structure is SURF.plain (limit ${(maxPlain * 100).toFixed(0)}%): give walls, roofs, paving and timber a typed surface`)

  // 2. footways off other streets' carriageways
  const quads = new Set<GroundReliefQuad>()
  for (const list of Object.values(city.groundRelief)) for (const q of list) quads.add(q)
  const CELL = 16
  const cells = new Map<string, GroundReliefQuad[]>()
  for (const q of quads) {
    const xs = q.pts.map(p => p[0]), zs = q.pts.map(p => p[1])
    for (let cx = Math.floor(Math.min(...xs) / CELL); cx <= Math.floor(Math.max(...xs) / CELL); cx++) {
      for (let cz = Math.floor(Math.min(...zs) / CELL); cz <= Math.floor(Math.max(...zs) / CELL); cz++) {
        const key = `${cx},${cz}`
        const list = cells.get(key)
        if (list) list.push(q)
        else cells.set(key, [q])
      }
    }
  }
  let footways = 0, footwayM = 0, onRoadM = 0
  const worst: string[] = []
  for (const chunk of city.chunks) {
    for (const s of chunk.detailSolids ?? []) {
      if (s.t !== 'box' || s.h !== 0.32 || s.top?.k !== SURF.paving || s.c !== '#c8b9a2') continue
      footways++
      footwayM += s.w
      const dx = Math.cos(s.rot ?? 0), dz = Math.sin(s.rot ?? 0)
      const n = Math.max(1, Math.round(s.w / 0.5))
      let bad = 0
      for (let k = 0; k < n; k++) {
        const u = ((k + 0.5) / n - 0.5) * s.w
        const p: V2 = [s.x + dx * u, s.z + dz * u]
        const list = cells.get(`${Math.floor(p[0] / CELL)},${Math.floor(p[1] / CELL)}`)
        if (!list) continue
        const life = s.life
        if (list.some(q => (!life || (q.life.to > life.from && q.life.begun < life.to)) && pointInPolygon(p, q.pts))) bad++
      }
      if (bad) {
        onRoadM += (bad / n) * s.w
        if (worst.length < 5) worst.push(`(${s.x.toFixed(0)}, ${s.z.toFixed(0)})`)
      }
    }
  }
  console.log(`  footways: ${footways} slabs, ${footwayM.toFixed(0)} m; on other carriageways ${onRoadM.toFixed(1)} m${worst.length ? ` e.g. ${worst.join(' ')}` : ''}`)
  if (onRoadM > maxFootwayOnRoad) fail(`${onRoadM.toFixed(1)} m of footway lies on another street's carriageway (limit ${maxFootwayOnRoad} m)`)

  // 5. hedge plants on the painted plot bounds
  let onBound = 0, shrubs = 0
  for (const group of city.trees) {
    if (group.kind !== 'shrub') continue
    for (let i = 0; i + 6 < group.data.length; i += 7) {
      shrubs++
      const b = toPlotSpace([group.data[i], group.data[i + 2]])
      const ix = Math.floor(b[0]), iy = Math.floor(b[1])
      let d1 = Infinity, d2 = Infinity
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        const site = plotSite(ix + dx, iy + dy)
        const d = Math.hypot(site[0] - b[0], site[1] - b[1])
        if (d < d1) { d2 = d1; d1 = d } else if (d < d2) d2 = d
      }
      // (the gap between the two nearest sites' distances is about twice the distance to their bound, in plots of ~130 m)
      if (d2 - d1 < 0.05) onBound++
    }
  }
  const farms = city.era.culture !== 'prehistoric'
  console.log(`  hedgerows: ${onBound} of ${shrubs} shrubs stand on a painted plot bound${farms ? '' : ' (an era that does not farm: none wanted)'}`)
  if (farms && onBound < minHedgerow) fail(`only ${onBound} hedge plants stand on the painted plot bounds (want >= ${minHedgerow}): the fields would lie bare, or the plot mirror has left the shader`)

  // 3. ceremonial squares & flanking Forum basilicas stay completely clear of ALL market stalls, pavilions & taverns
  const ceremonial = city.sites.filter(
    s => (s.id === FORUM_ROMANUM || CEREMONIAL_BASILICAS.has(s.id) || (s.type === 'forum' && IMPERIAL_FORUM.test(s.name)))
      && s.built < w1 && (s.ruin ?? s.to) > w0,
  )
  let stalls = 0
  const where = new Set<string>()
  for (const group of city.props) {
    if (!STALL_KIND.test(group.kind)) continue
    for (let i = 0; i + 6 < group.data.length; i += 7) {
      const x = group.data[i], z = group.data[i + 2], from = group.data[i + 5], to = group.data[i + 6]
      for (const site of ceremonial) {
        if (!insideBox(x, z, site, 4)) continue
        const clearFrom = site.id === FORUM_ROMANUM || CEREMONIAL_BASILICAS.has(site.id) ? Math.max(w0, FORUM_MARKET_ENDS) : w0
        if (to > clearFrom && from < w1 && clearFrom < w1) { stalls++; where.add(`${site.name}: ${group.kind}`) }
      }
    }
  }
  console.log(`  ceremonial fora & basilicas: ${ceremonial.length} standing, stalls/pavilions on or flanking them ${stalls}${stalls ? ` (${[...where].slice(0, 6).join('; ')})` : ''}`)
  if (stalls > 0) fail(`${stalls} market stall(s)/pavilion(s) stand on or flank a ceremonial forum or basilica`)

  // 14. Restrained smoke emitter share (<= 18% of active lots so rooftops never drown in fog)
  let activeLots = 0
  const lf = city.lots.f
  for (let i = 0; i + 7 < lf.length; i += 8) {
    if (year >= lf[i + 5] && year < lf[i + 6]) activeLots++
  }
  let activeSmoke = 0
  for (let i = 0; i + 4 < city.smoke.length; i += 5) {
    if (year >= city.smoke[i + 3] && year < city.smoke[i + 4]) activeSmoke++
  }
  const smokeShare = activeLots > 0 ? activeSmoke / activeLots : 0
  console.log(`  smoke emitters: ${activeSmoke} active across ${activeLots} standing lots (${(smokeShare * 100).toFixed(1)}%, limit <= 18%)`)
  if (activeLots >= 100 && smokeShare > 0.18) {
    fail(`${activeSmoke} smoke emitters across ${activeLots} lots (${(smokeShare * 100).toFixed(1)}% > 18%): cut domestic chimney emission rates`)
  }

  // 15. Zero anachronistic modern/masonry yard props in prehistoric eras
  if (city.era.culture === 'prehistoric') {
    const bannedPrehistoric = new Set(['washing-line', 'farmyard', 'well'])
    let preAnach = 0
    const badKinds = new Set<string>()
    for (const group of city.props) {
      if (!bannedPrehistoric.has(group.kind)) continue
      for (let i = 0; i + 6 < group.data.length; i += 7) {
        if (year >= group.data[i + 5] && year < group.data[i + 6]) {
          preAnach++
          badKinds.add(group.kind)
        }
      }
    }
    console.log(`  prehistoric anachronistic yard props (washing-line/farmyard/well): ${preAnach}${badKinds.size ? ` (${[...badKinds].join(', ')})` : ''}`)
    if (preAnach > 0) fail(`${preAnach} anachronistic yard prop(s) (${[...badKinds].join(', ')}) placed in prehistoric era ${year}`)
  }

  // 11. organic clustered prop assemblage (zero ruler-straight conveyor rows + zero props clipping Saepta balustrades/basin)
  const openCourts = city.sites.filter(
    s => ['portico', 'forum', 'plaza'].includes(s.type) && s.L >= 55 && s.W >= 32 && s.built <= year && (s.ruin ?? s.to) > year,
  )
  let courtGridFails = 0
  let saeptaWallClips = 0
  const courtNotes: string[] = []
  for (const site of openCourts) {
    const cs = Math.cos(site.rot), sn = Math.sin(site.rot)
    const pts: { u: number; v: number; kind: string }[] = []
    for (const group of city.props) {
      if (!PROP_COLLIDERS[group.kind]) continue
      for (let i = 0; i + 6 < group.data.length; i += 7) {
        const from = group.data[i + 5], to = group.data[i + 6]
        if (year < from || year >= to) continue
        const dx = group.data[i] - site.x, dz = group.data[i + 2] - site.z
        const u = dx * cs + dz * sn
        const v = -dx * sn + dz * cs
        if (Math.abs(u) <= site.L * 0.45 && Math.abs(v) <= site.W * 0.40) {
          pts.push({ u, v, kind: group.kind })
        }
      }
    }
    // 11a: Reject ruler-straight conveyor-belt lanes (where >= 24 solid props collapse into <= 4 thin 3m v-strips!)
    if (pts.length >= 24) {
      const bins = new Map<number, number[]>()
      for (const p of pts) {
        const b = Math.round(p.v / 3) * 3
        const arr = bins.get(b)
        if (arr) arr.push(p.u)
        else bins.set(b, [p.u])
      }
      const sortedBins = [...bins.entries()].sort((a, b) => b[1].length - a[1].length)
      const top4Count = sortedBins.slice(0, 4).reduce((s, [, arr]) => s + arr.length, 0)
      const top4Share = top4Count / pts.length
      // Also detect dead-regular mechanical u-spacing along any dense lane (>= 10 props in one 3m strip with CV < 0.22)
      let rigidRow = false
      for (const [, us] of sortedBins) {
        if (us.length < 10) continue
        us.sort((a, b) => a - b)
        const gaps: number[] = []
        for (let k = 1; k < us.length; k++) {
          const g = us[k] - us[k - 1]
          if (g > 2.0) gaps.push(g)
        }
        if (gaps.length >= 8) {
          const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length
          const sd = Math.sqrt(gaps.reduce((a, b) => a + (b - mean) ** 2, 0) / gaps.length)
          if (mean > 0 && sd / mean < 0.22) rigidRow = true
        }
      }
      if (top4Share > 0.72 || rigidRow) {
        courtGridFails++
        courtNotes.push(`${site.id}(n=${pts.length}, top4=${(top4Share * 100).toFixed(0)}%${rigidRow ? ', rigid-row' : ''})`)
      }
    }
    // 11b: Zero solid props clipping Saepta Julia's 4 voting-lane balustrade walls or central reflecting pool
    if (site.id === 'a4-saepta') {
      const hallD = Math.min(20, site.W * 0.17)
      const endD = Math.min(18, site.L * 0.08)
      const innerW = Math.max(12, site.W - hallD * 2 - 3.6)
      const courtL = Math.max(24, site.L - endD * 2 - 12)
      const courtW = Math.max(16, innerW - 8)
      const wallHalfL = courtL * 0.17
      const basinHalfL = Math.min(24, courtL * 0.14) * 0.5 + 0.7
      const basinHalfW = Math.min(13, courtW * 0.24) * 0.5 + 0.7
      for (const p of pts) {
        if (Math.abs(p.u) <= basinHalfL + 0.5 && Math.abs(p.v) <= basinHalfW + 0.5) {
          saeptaWallClips++
          continue
        }
        for (const su of [-1, 1]) {
          if (Math.abs(p.u - su * courtL * 0.27) > wallHalfL + 0.4) continue
          for (const li of [-2, -1, 1, 2]) {
            if (Math.abs(p.v - li * courtW * 0.14) < 0.75) {
              saeptaWallClips++
              break
            }
          }
        }
      }
    }
  }
  console.log(`  courtyard props: ${openCourts.length} large courts checked, conveyor-grid failures=${courtGridFails}, Saepta balustrade/pool clips=${saeptaWallClips}${courtNotes.length ? ` (${courtNotes.join(', ')})` : ''}`)
  if (courtGridFails > 0) fail(`${courtGridFails} large courtyard(s) arrange props in ruler-straight conveyor rows: ${courtNotes.join(', ')}`)
  if (saeptaWallClips > 0) fail(`${saeptaWallClips} prop(s) inside Saepta Julia clip its marble balustrade walls or central reflecting pool`)
}

// 12. Player-facing UI branding & period-authentic loading screen gate (run once)
{
  const uiRoots = [path.join(ROOT, 'src/app'), path.join(ROOT, 'src/components')]
  const uiFiles: string[] = []
  const walkUi = (dir: string) => {
    if (!existsSync(dir)) return
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) walkUi(full)
      else if (/\.(ts|tsx)$/.test(entry.name)) uiFiles.push(full)
    }
  }
  for (const r of uiRoots) walkUi(r)

  const forbidden = /\b(?:tiny\s+glade|blender\s+\d+(?:\.\d+)?)\b/i
  const leaks: string[] = []
  for (const file of uiFiles) {
    const raw = readFileSync(file, 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
      .replace(/\{\/\*[\s\S]*?\*\/\}/g, (m) => m.replace(/[^\n]/g, ' '))
    const lines = raw.split('\n')
    for (let li = 0; li < lines.length; li++) {
      const code = lines[li].replace(/\/\/.*$/, '')
      if (forbidden.test(code)) {
        leaks.push(`${path.relative(ROOT, file)}:${li + 1}: ${code.trim().slice(0, 100)}`)
      }
    }
  }
  const loaderPath = path.join(ROOT, 'src/components/rome-hud/RomeLoadingScreen.tsx')
  const appPath = path.join(ROOT, 'src/components/RomeTinyGladeApp.tsx')
  const hasRomeLoader = existsSync(loaderPath) && readFileSync(appPath, 'utf8').includes('<RomeLoadingScreen')
  console.log(`\nui branding & loading gate: scanned ${uiFiles.length} UI files, internal-brand leaks=${leaks.length}, period-authentic RomeLoadingScreen=${hasRomeLoader ? 'wired' : 'MISSING'}`)
  if (leaks.length > 0) {
    fail(`player-facing UI leaks internal engine/style branding:\n    ${leaks.slice(0, 8).join('\n    ')}`)
  }
  if (!hasRomeLoader) {
    fail('RomeTinyGladeApp.tsx must wire the period-authentic typed RomeLoadingScreen component')
  }
}

// 13. Primitive mesh outward-winding & roof underside soffit closure gate (run once)
{
  const checkOutward = (s: Solid, test: (cx: number, cy: number, cz: number, nx: number, ny: number, nz: number) => boolean) => {
    const mb = new MeshBuilder()
    meshSolid(mb, s, 0)
    const md = mb.build()
    let bad = 0, total = 0
    for (let i = 0; i < md.indices.length; i += 3) {
      const ia = md.indices[i] * 3, ib = md.indices[i + 1] * 3, ic = md.indices[i + 2] * 3
      const ax = md.positions[ia], ay = md.positions[ia + 1], az = md.positions[ia + 2]
      const bx = md.positions[ib], by = md.positions[ib + 1], bz = md.positions[ib + 2]
      const cx = md.positions[ic], cy = md.positions[ic + 1], cz = md.positions[ic + 2]
      const ux = bx - ax, uy = by - ay, uz = bz - az
      const vx = cx - ax, vy = cy - ay, vz = cz - az
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
      if (Math.hypot(nx, ny, nz) < 1e-6) continue
      total++
      if (!test((ax + bx + cx) / 3, (ay + by + cy) / 3, (az + bz + cz) / 3, nx, ny, nz)) bad++
    }
    return { bad, total }
  }
  const ringCheck = (s: Solid, ro: number, ri: number, h: number) =>
    checkOutward(s, (mx, my, mz, nx, ny, nz) => {
      if (Math.abs(ny) > Math.hypot(nx, nz) * 2) return my > h * 0.5 ? ny > 0 : ny < 0
      const r = Math.hypot(mx, mz)
      if (Math.abs(r - ro) < 0.15) return mx * nx + mz * nz > 0
      if (Math.abs(r - ri) < 0.15) return mx * nx + mz * nz < 0
      return true
    })
  const rFull = ringCheck({ t: 'ring', x: 0, y: 0, z: 0, rx: 10, rz: 10, th: 4, h: 4, seg: 24, c: '#d8c8b0' }, 10, 6, 4)
  const rArc = ringCheck({ t: 'ring', x: 0, y: 0, z: 0, rx: 10, rz: 10, th: 4, h: 4, seg: 16, a0: 0, a1: Math.PI, c: '#d8c8b0' }, 10, 6, 4)
  const arcRes = checkOutward(
    { t: 'arcade', x: 0, y: 0, z: 0, w: 24, d: 2, h: 6, n: 3, aw: 5, ah: 4.2, c: '#d8c8b0' },
    (_mx, my, _mz, nx, ny, nz) => {
      // Top cap (+Y) must face up; inner arch soffits below top must face downward (-Y)
      if (Math.abs(my - 6) < 0.05 && Math.abs(ny) > Math.hypot(nx, nz) * 2) return ny > 0
      if (my > 0.2 && my < 5.5 && Math.abs(ny) > Math.hypot(nx, nz) * 0.4) return ny < 0
      return true
    },
  )
  let missingSoffit = 0
  for (const kind of ['gable', 'hip', 'pyr'] as const) {
    const mb = new MeshBuilder()
    meshSolid(mb, { t: kind, x: 0, y: 0, z: 0, w: 8, d: 6, h: 2.5, c: '#b8714f' }, 0)
    const md = mb.build()
    let downTris = 0
    for (let i = 0; i < md.indices.length; i += 3) {
      const ia = md.indices[i] * 3, ib = md.indices[i + 1] * 3, ic = md.indices[i + 2] * 3
      const ux = md.positions[ib] - md.positions[ia], uz = md.positions[ib + 2] - md.positions[ia + 2]
      const vx = md.positions[ic] - md.positions[ia], vz = md.positions[ic + 2] - md.positions[ia + 2]
      if (uz * vx - ux * vz < -0.1) downTris++
    }
    if (downTris < 2) missingSoffit++
  }
  console.log(`primitive winding & soffit gate: ringFull=${rFull.bad}/${rFull.total} bad, ringArc=${rArc.bad}/${rArc.total} bad, arcade=${arcRes.bad}/${arcRes.total} bad, missingRoofSoffits=${missingSoffit}`)
  if (rFull.bad > 0 || rArc.bad > 0 || arcRes.bad > 0 || missingSoffit > 0) {
    fail(`primitive winding/soffit failure (ringFull=${rFull.bad}, ringArc=${rArc.bad}, arcade=${arcRes.bad}, missingRoofSoffits=${missingSoffit})`)
  }
}

if (debts.length) {
  console.log(`\nDEBT (held at a ceiling, not excused; name it in the review):`)
  for (const d of debts) console.log(`  ${d}`)
}
if (failed) {
  console.error('\nart surface audit: FAILED')
  process.exit(1)
}
console.log(`\nart surface audit: passed${debts.length ? ` with ${debts.length} debt(s) outstanding` : ''}`)
