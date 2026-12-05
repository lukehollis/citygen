// Turns a city plan into meshes, a street graph for the crowd, labels and trees. A plan with a timeline
// is built one era at a time: everything that stands at any moment of the era is generated once, with
// its lifetime in its vertices, so the shader shows the city of any year in the era without rebuilding.
// Pure data in, typed arrays out, so it runs in a worker.
import { tinyGladeArtDB } from '@/art-db/registry'
import { buildExtramuralFeatures, createRegionalLandscape } from './campagna'
import type { V2 } from './geo'
import { centroid, circle, dist, distToSegment, makeFrame, orientedBox, pointInPolygon, polygonArea, polylineLength, pushAll, resample, toLocal } from './geo'
import { Ground } from './ground'
import type { GroundReliefQuad } from './groundRelief'
import { chinampas, fillGaps, LotIndex } from './gaps'
import { districtHouses, insulaBlockDepth, isInsulaFabric, type DistrictCtx, type Lot } from './houses'
import { placeProps, type PropInput, type PropSpot, type UrbanContextSpot } from './props'
import { placeUrbanPlanting, type HouseWalls } from './planting'
import { pickTrade, regionOf, tradeIn, tradesFor } from './society'
import { buildCanonicalLotStory } from './stories'
import { BIOMES, countryside, farLand, GroundCover, GroundSurface, groundMesh, type GroundMesh, type TreeInstance } from './land'
import { footprintOf, generateLandmark, generateLinear, harborPlan, landmarkSize, towerOnFootprint, WIDE_FRONT, type Placed } from './landmarks'
import { clearLine, Obstacles } from './obstacles'
import { paletteFor, type Palette } from './palette'
import { hashString, makeRng } from './rng'
import { ruinify } from './ruins'
import { appendRiverSurface, riverBodyKey, sharedRiverLevel, waterBodyWidth, type RiverSection } from './riverSurface'
import { shapeRomanTerrain } from './romanTerrain'
import { beginLifeTable, MeshBuilder, meshSolid, mix, PAVING, registerLife, shade, stamp, SURF, VoxelGrid, type Solid } from './solids'
import { buildNav, clearStreets, districtAngle, gridStreets, nearestNodeFinder, resampleWithNormals, stripStreets, type Nav, type StreetLine } from './streets'
import { ALWAYS, cultureOf, eraAt, hasTimeline, lifeOf, present, ruinLifeOf, timelineOf, type Life } from './time'
import type { Biome, CityPlan, Culture, District, Era, Green, LandmarkType, TreeKind } from './types'
import { activePhaseAt, buildInitialUrbanAtlas, enrichAtlasStreetsAndClearings, isGreenPolicy, pickAtlasTradeAt, registerUrbanClearings, resolveAtlasAt, type CityUrbanAtlas, type PropPolicy } from './urbanAtlas'
import { createWalkSurfaceIndex, WalkSurfaceBuilder, type WalkSurfaceData } from './walkSurface'

export type { MeshData } from './solids'
import type { MeshData } from './solids'
export type { GroundMesh } from './land'

export interface SerializedWaterMask {
  rivers: { pts: V2[]; width: number }[]
  basins: V2[][]
  raisedLands: V2[][]
}

export interface GeneratedCity {
  /** the years this generation covers (an era), and the era */
  window: [number, number]
  era: { id: string; name: string; culture: Culture }
  /** buildings, landmarks, walls and streets, in chunks for culling; far: the same, simplified for distance */
  chunks: {
    key: string
    mesh: MeshData
    far: MeshData
    nearSolids?: Solid[]
    detailSolids?: Solid[]
    bakedDetailUrl?: string
    groundRelief?: GroundReliefQuad[]
    groundSurfaceRelief?: boolean
  }[]
  /** the chunks' size in meters (a chunk "i,j" spans [i, i+1) * size in x and z) */
  chunkSize: number
  /** Ground polygons used to stream irregular raised cobbles and slabs per close chunk. */
  groundRelief: Record<string, GroundReliefQuad[]>
  /** Actual water exclusion shared with procedural ground detail. */
  wetAt: (point: V2) => boolean
  /** Serializable water mask so offline-baked cities reconstruct wetAt identically without running generation. */
  waterMask?: SerializedWaterMask
  ground: GroundMesh
  /** the land beyond, to the horizon */
  far: MeshData
  water: MeshData
  /** the meshes' lifetimes (begun, from, to, ground) four to an entry: MeshData.lifeId indexes it */
  lifeTable: Float32Array
  /** set once its meshes have gone to the GPU and their arrays been let go (CityView): not to be shown again */
  spent?: boolean
  /** trees by kind: x, y, z, scale, rotation, from, to per tree */
  trees: { kind: TreeKind; data: Float32Array }[]
  /** the props (boats, carts, lamps, stalls, goods) by kind: x, y, z, scale, rotation, from, to each (props.ts) */
  props: { kind: string; data: Float32Array }[]
  /** smoking chimneys: x, y, z, from, to each */
  smoke: Float32Array
  /** exterior structural wall panels for true 3D climbing ivy & blossoms: stride 10 [cx, cy, cz, nx, nz, w, h, from, to, lush] */
  ivyWalls: Float32Array
  /** Canonical offline-baked walkable slabs, steps, bridge decks, and ground-level obstacle volumes */
  walkSurface?: WalkSurfaceData
  nav: Nav
  pois: { id: string; type: string; name: string; node: number; x: number; z: number; r: number; from: number; to: number }[]
  /** where people live: a street node, the years the house stands, and the house (index into lots) */
  homes: { node: number; from: number; to: number; lot: number }[]
  /** every house: x, z, rot, w, d, from, to, floors per house; its district, plan street (or -1), trade, and canonical story */
  lots: { f: Float32Array; district: Int32Array; street: Int32Array; trade: string[]; works: Uint8Array; name: string[]; story?: string[] }
  /** the districts; `own` when the plan gives a quarter its own culture (a Jewish or Armenian quarter, say) */
  districts: { id: string; name: string; use: string; wealth: number; culture: Culture; own: boolean; from: number; to: number }[]
  streetNames: { id: string; name: string }[]
  /** the landmarks standing in the era, with their footprints and their stories */
  sites: { id: string; name: string; type: string; x: number; z: number; rot: number; L: number; W: number; H: number; from: number; built: number; to: number; ruin?: number; culture: Culture; description?: string; dating?: string; cite?: string[]; jetty?: number }[]
  /** Time-evolving Urban Atlas mapping every quarter, merging village, guild street, park, piazza, and clearing */
  atlas: CityUrbanAtlas
  gates: number[]
  /** the city's gates with their names and years, where the countryside's goods come in */
  gateList: { node: number; name: string; x: number; z: number; from: number; to: number }[]
  labels: { id: string; name: string; type: string; x: number; y: number; z: number; from: number; to: number }[]
  extent: number
  voxel: number
  /** the sea's level (local height), for coastal cities */
  seaLevel: number | null
  biome: Biome
  stats: { buildings: number; landmarks: number; streetsKm: number; triangles: number; farTriangles: number; solids: number; detailSolids: number; streamedSolids: number; trees: number; props: number; gaps: number; ms: number }
  /** Plan-view audit data (city_plan_audit.ts): the cleared street corridors and each quarter's building budget. */
  audit: {
    streets: { id: string; pts: V2[]; width: number; surface: string; major: boolean; auto: boolean; from: number; to: number }[]
    districts: { id: string; use: string; density: number; area: number; estimate: number; quota: number; placed: number; from: number; to: number; poly: V2[] }[]
    constrained: boolean
    demand: number
  }
}

export interface GenerateOptions {
  /** the year whose era is built (default: the timeline's opening year) */
  year?: number
  /**
   * today's building footprints, for eras from plan.osm_from: each [height_m or 0, levels or 0, lat, lng,
   * lat, lng, ...]
   */
  osmBuildings?: number[][]
  /** the year each of osmBuildings was built (0 where unknown): it goes up then, and the quarter's houses on its ground
   * give way to it then */
  osmYears?: number[]
  /** the most houses the scene may hold (default MAX_BUILDINGS): lower for a weak device, higher for a capture */
  maxBuildings?: number
  /** audit only (layout gates): receives every landmark's emitted solids, before they are stamped and meshed */
  onLandmarkParts?: (id: string, parts: Solid[], groundY: number) => void
}

const CHUNK = 320
const STREET_WIDTH: Record<string, number> = { avenue: 14, street: 7, lane: 4, road: 9, stairs: 4 }
const LINE_TYPES = new Set<LandmarkType>(['aqueduct', 'bridge', 'mole'])
// ground per house in a quarter at full density, as a multiple of its lot (lanes, yards, gaps), and how the number of
// houses grows with density: calibrated on uncapped quarters of Alexandria (Rhakotis, the medieval walled city, Pharos)
const LOT_SHARE = 1.6
const DENSITY_POWER = 0.75
const APRON = new Set<LandmarkType>(['temple', 'amphitheater', 'circus', 'baths', 'basilica', 'forum', 'theater', 'stadium', 'agora', 'hippodrome', 'triumphal_arch', 'mosque', 'church', 'palace', 'monument', 'obelisk', 'fountain'])
const FLAT_LANDMARKS = new Set<LandmarkType>(['forum', 'plaza', 'market', 'circus', 'stadium', 'amphitheater', 'arena', 'harbor', 'agora', 'hippodrome', 'stairs'])
/** the cells (m) in which the city's holes and its monuments' ground are worked out */
const MONUMENT_CELL = 80
/** landmarks a documented street runs through rather than stopping at (an arch spans it, a bridge carries it) */
const STREET_PASSES = new Set<LandmarkType>(['triumphal_arch', 'gate', 'aqueduct', 'bridge', 'plaza', 'stairs'])
/** monuments that stand at a street's edge without the apron a building keeps */
const SMALL_MONUMENTS = new Set<LandmarkType>(['tomb', 'column', 'statue', 'obelisk', 'altar', 'shrine', 'fountain', 'well'])
/** the opening a wall is built with at each of its gates, either side of the gate's point */
const GATE_GAP = 9
/** what a gate lets through either side of its point: its opening and the flanking towers' bases, so a road that
 * crosses the wall at an angle is not clipped by the ends of the curtain */
const GATE_PASSAGE = GATE_GAP + 5

/** a wall's line in runs between its gates: the parts more than GATE_PASSAGE from every gate */
function wallRuns(pts: V2[], gates: V2[]): V2[][] {
  if (!gates.length) return [pts]
  const runs: V2[][] = []
  let run: V2[] = []
  const open = (p: V2) => gates.some(g => dist(g, p) < GATE_PASSAGE)
  for (const s of resample(pts, 2)) {
    if (open(s.p)) { if (run.length >= 2) runs.push(run); run = []; continue }
    run.push(s.p)
  }
  if (run.length >= 2) runs.push(run)
  return runs
}
/** what a culture's own lanes were surfaced with, by default: Rome's basalt; beaten earth in most ancient,
 * Asian and American cities and in medieval Islamic ones; gravel in medieval Europe (paving came to main
 * streets only from the 13th century); cobbles and setts from the Renaissance and in Ottoman cities */
const LANE_SURFACE: Partial<Record<string, NonNullable<District['street_surface']>>> = {
  roman: 'basalt', byzantine: 'cobble', ottoman: 'cobble', renaissance: 'cobble', early_modern: 'cobble', industrial: 'cobble',
  modern: 'asphalt', future: 'asphalt', medieval: 'gravel',
  prehistoric: 'dirt', greek: 'dirt', egyptian: 'dirt', mesopotamian: 'dirt', levantine: 'dirt', persian: 'dirt', indian: 'dirt',
  east_asian: 'dirt', islamic: 'dirt', mesoamerican: 'dirt', andean: 'dirt', native_american: 'dirt',
}
const SURFACE_PAVING: Record<string, number> = { basalt: PAVING.basalt, stone: PAVING.marble, cobble: PAVING.cobbles, brick: PAVING.brick, gravel: PAVING.earth, dirt: PAVING.earth, asphalt: PAVING.asphalt }
// today's footprints stop at three times this (the backend ships at most that many, nearest first: featured.py MAX_FOOTPRINTS)
const DEFAULT_MAX_BUILDINGS = 26000
const MAX_TREES = 56000

export function biomeFor(culture: Culture): Biome {
  switch (culture) {
    case 'egyptian': case 'mesopotamian': case 'persian': case 'islamic': return 'desert'
    case 'east_asian': return 'subtropical'
    case 'mesoamerican': case 'andean': return 'highland'
    case 'medieval': case 'industrial': case 'native_american': return 'temperate'
    case 'indian': return 'subtropical'
    default: return 'mediterranean'
  }
}

export function generateCity(plan: CityPlan, opts: GenerateOptions = {}): GeneratedCity {
  const MAX_BUILDINGS = opts.maxBuildings ?? DEFAULT_MAX_BUILDINGS
  const t0 = Date.now()
  const lifeTable = beginLifeTable()
  const tl = timelineOf(plan)
  const timed = hasTimeline(plan)
  const era: Era = eraAt(tl, opts.year ?? tl.default)
  const w0 = timed ? era.from : -ALWAYS, w1 = timed ? era.to : ALWAYS
  const inWindow = (f: { from?: number; begun?: number; to?: number }) => present(f, w0, w1)
  const biomeName = plan.biome ?? biomeFor(plan.culture)
  const biome = BIOMES[biomeName]
  const pals = new Map<string, Palette>()
  const palOf = (c: Culture, e?: Era) => {
    // the culture's look, with the era's own colors where the plan gives them
    const key = `${c}|${e?.palette ? e.id : ''}`
    let p = pals.get(key)
    if (!p) {
      p = paletteFor(c)
      if (e?.palette) p = { ...p, walls: e.palette.walls?.length ? e.palette.walls : p.walls, roofs: e.palette.roofs?.length ? e.palette.roofs : p.roofs }
      pals.set(key, p)
    }
    return p
  }
  const eraOf = (y: number | undefined) => (timed && y !== undefined ? eraAt(tl, y) : undefined)
  const eraPal = palOf(era.culture, era)
  const seed = plan.seed ?? hashString(`${plan.name}|${plan.year ?? ''}`)
  const rngFor = (id: string) => makeRng(hashString(`${seed}|${id}`))
  const rng = rngFor(`window:${era.id}`)
  const frame = makeFrame(plan.center)
  const L = (p: [number, number]) => toLocal(frame, p)
  const voxelMode = plan.style === 'voxel'
  const radius = Math.max(150, Math.min(6000, plan.radius_m || 1200))
  const extent = Math.max(radius * 1.35, (plan.terrain?.size_m ?? 0) / 2 || 0, radius + 300)

  const cell = Math.max(6, Math.min(20, extent / 220))
  const ground = new Ground(extent * 2, cell, plan.terrain)
  if (plan.name === 'Rome') shapeRomanTerrain(ground, L)
  const campagna = createRegionalLandscape(frame, plan.name, era, timed ? Math.round((w0 + w1) * 0.5) : (plan.year ?? 120), extent)
  const cover = new GroundCover(ground, w0, w1)
  const obstacles = new Obstacles()
  const solids: Solid[] = []
  const walkBuilder = new WalkSurfaceBuilder()
  const flatQuads: { pts: V2[]; c: string; life: Life; paving: number; regional?: boolean }[] = []
  const waterMesh = new MeshBuilder()
  const labels: GeneratedCity['labels'] = []
  const treeList: TreeInstance[] = []
  const seaLevel = ground.seaLevel()

  // --- water: carve channels first so everything else sits on the final ground ----------------------
  const rivers: { pts: V2[]; width: number }[] = []
  // the water surfaces cut in the era, for buildings that stand over the water (on a bridge)
  const basins: { pts: V2[]; surface: number; life: Life }[] = []
  // the era's water as its boats see it: the surface's height
  const waters: PropInput['waters'] = []
  // the pieces of one water body (a river cut into pieces round its islands: the same name and years) share one level,
  // taken from the ground before any is carved; a piece carved after its neighbour would otherwise find its edge in the
  // neighbour's trench and sink below it
  const bodyKey = (w: { id: string; name?: string; from?: number; to?: number }) => `${w.name ?? w.id}|${w.from ?? ''}|${w.to ?? ''}`
  const bodyLevel = new Map<string, number>()
  for (const w of plan.water ?? []) {
    if (w.kind === 'river' || w.kind === 'canal' || (w.points?.length ?? 0) < 3) continue
    let lv = bodyLevel.get(bodyKey(w)) ?? Infinity
    for (const p of w.points) {
      const q = L(p)
      if (Math.abs(q[0]) < extent && Math.abs(q[1]) < extent) lv = Math.min(lv, ground.height(q[0], q[1]))
    }
    bodyLevel.set(bodyKey(w), lv)
  }
  const riverGroups = new Map<string, { sections: RiverSection[]; life: Life; level: number }>()
  for (const w of plan.water ?? []) {
    if (!['river', 'canal'].includes(w.kind) || !inWindow(w) || w.points.length < 2) continue
    const key = riverBodyKey(w)
    let group = riverGroups.get(key)
    if (!group) riverGroups.set(key, (group = { sections: [], life: lifeOf(w), level: 0 }))
    group.sections.push({ pts: w.points.map(L), width: waterBodyWidth(w, w.kind === 'river' ? 80 : 14) })
  }
  for (const group of riverGroups.values()) group.level = sharedRiverLevel(group.sections, (x, z) => ground.height(x, z))
  for (const w of plan.water ?? []) {
    const pts = (w.points ?? []).map(L)
    if (pts.length < 2) continue
    const life = lifeOf(w)
    const river = w.kind === 'river' || w.kind === 'canal'
    if (river) {
      if (!inWindow(w)) continue
      const width = waterBodyWidth(w, w.kind === 'river' ? 80 : 14)
      obstacles.add({ life, line: pts, width: width + 4, kind: 'water', id: w.id })
      rivers.push({ pts, width })
      const level = riverGroups.get(riverBodyKey(w))!.level
      ground.carveRiver(pts, width, level)
      waters.push({ kind: 'river', pts, width, y: level - 0.6, life })
      const rs = w.embanked ? resampleWithNormals(pts, 12) : []
      if (w.embanked) {
        // stone embankments along both banks
        for (const side of [1, -1]) {
          const line = rs.map(r => add(r.p, scale(r.n, side * (width / 2 + 1))))
          for (let i = 1; i < line.length; i++) {
            const a = line[i - 1], b = line[i], m: V2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
            const emb: Solid = { t: 'box', x: m[0], y: level - 2, z: m[1], w: dist(a, b) + 0.3, d: 1.6, h: ground.height(m[0], m[1]) - level + 2.6, rot: Math.atan2(b[1] - a[1], b[0] - a[0]), c: '#cdb498', surf: { k: SURF.masonry, s: 0, a: 0.6, b: 1.4 }, life, g: level - 2 }
            solids.push(emb)
            walkBuilder.addSolids([emb], 'embankment', level, life)
          }
        }
      }
    } else if (pts.length >= 3) {
      if (!inWindow(w)) continue
      const isMarshLake = /marsh|palus/i.test(w.name ?? w.id)
      const lakePts = w.kind === 'lake' && pts.length < 12 ? organicPoly(pts, hashString(`${seed}|water|${w.id}`), 2) : pts
      obstacles.add({ life, poly: lakePts, kind: 'water', id: w.id })
      rivers.push({ pts: [...lakePts, lakePts[0]], width: 2 })
      // the sea and its harbors are the sea itself: cut into whatever land stands there today, as shallows, under the
      // sea plane (a surface of their own would show its edges through the water)
      if ((w.kind === 'sea' || w.kind === 'harbor') && seaLevel !== null) {
        ground.carveBasin(lakePts, seaLevel + 1.5)
        waters.push({ kind: 'sea', pts: lakePts, width: 0, y: seaLevel - 0.3, life })
        continue
      }
      const shared = bodyLevel.get(bodyKey(w))
      const level = ground.carveBasin(lakePts, shared !== undefined && Number.isFinite(shared) ? shared : undefined)
      basins.push({ pts: lakePts, surface: level - 0.6, life })
      // (a basin at or below the sea, a harbour drawn as its own outline, is the sea's surface where it shows)
      waters.push({ kind: 'basin', pts: lakePts, width: 0, y: seaLevel !== null && level - 0.6 < seaLevel ? seaLevel - 0.3 : level - 0.6, life, marsh: isMarshLake })
      const m = new MeshBuilder()
      meshSolid(m, { t: 'ext', pts: lakePts, y: level - 1.1, h: 0.5, c: isMarshLake ? '#3d6b66' : eraPal.water, life })
      waterMesh.append(m.build())
    }
  }
  for (const group of riverGroups.values()) {
    waterMesh.life = group.life
    appendRiverSurface(waterMesh, group.sections, group.level)
  }

  // Regional near-ground tributary rivers (e.g., Rome's Aniene River joining the Tiber north of Antemnae)
  const primaryRiverLevel = [...riverGroups.values()][0]?.level
  for (const rr of campagna.rivers) {
    if (!rr.inNearGround || rr.pts.length < 2) continue
    const rrLife: Life = { begun: -ALWAYS, from: -ALWAYS, to: ALWAYS }
    const level = primaryRiverLevel !== undefined
      ? primaryRiverLevel
      : sharedRiverLevel([{ pts: rr.pts, width: rr.width }], (x, z) => ground.height(x, z))
    obstacles.add({ life: rrLife, line: rr.pts, width: rr.width + 6, kind: 'water', id: rr.id })
    rivers.push({ pts: rr.pts, width: rr.width })
    ground.carveRiver(rr.pts, rr.width, level)
    waters.push({ kind: 'river', pts: rr.pts, width: rr.width, y: level - 0.6, life: rrLife })
    waterMesh.life = rrLife
    appendRiverSurface(waterMesh, [{ pts: rr.pts, width: rr.width }], level)
  }

  ground.settleBanks()

  // land that stood above the water in the era (e.g. Tiber Island) and was carved or flooded: raise cleanly above river/sea level
  const raisedLands: V2[][] = []
  for (const g of plan.land ?? []) {
    const pts = (g.points ?? []).map(L)
    if (pts.length < 3 || !inWindow(g)) continue
    raisedLands.push(pts)
    const c = centroid(pts)
    let waterRef = seaLevel ?? Infinity
    if (!Number.isFinite(waterRef)) {
      let bestDist = Infinity
      for (const w of waters) {
        if (w.kind !== 'river') continue
        for (const p of w.pts) {
          const d = dist(p, c)
          if (d < bestDist) { bestDist = d; waterRef = w.y + 0.6 }
        }
      }
    }
    if (!Number.isFinite(waterRef)) waterRef = ground.minUnder(pts)
    const topY = waterRef + (g.height_m ?? 2.4)
    ground.raise(pts, topY)
    const life = lifeOf(g)
    cover.coverPoly(pts, '#c9ba9e', life, 6, 0, GroundSurface.Flagstones)
    // Travertine boat-hull stone revetment embankment lining the raised river island perimeter
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length]
      const len = dist(a, b)
      if (len < 1) continue
      const mid: V2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
      const rot = Math.atan2(b[1] - a[1], b[0] - a[0])
      const rev: Solid = {
        t: 'box', x: mid[0], y: waterRef - 1.6, z: mid[1],
        w: len + 0.6, d: 2.2, h: (topY - (waterRef - 1.6)) + 0.18,
        rot, c: '#d8c9b0', surf: { k: SURF.masonry, s: 0, a: 0.65, b: 1.5 }, life, g: waterRef - 1.6,
      }
      solids.push(rev)
      walkBuilder.addSolids([rev], 'revetment', topY, life)
    }
  }

  // Precompute AABBs and a fast 120 m river segment grid so wetAt() runs in O(1) across 500k+ queries
  const polyBox = (pts: V2[]) => {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity
    for (let i = 0; i < pts.length; i++) {
      const [px, pz] = pts[i]
      if (px < x0) x0 = px; if (px > x1) x1 = px
      if (pz < z0) z0 = pz; if (pz > z1) z1 = pz
    }
    return { pts, x0, z0, x1, z1 }
  }
  const raisedBoxes = raisedLands.map(polyBox)
  const basinBoxes = waters.filter(w => w.kind !== 'river').map(w => polyBox(w.pts))
  const WET_CELL = 120
  const wetKey = (i: number, j: number) => (i + 32768) * 65536 + (j + 32768)
  const riverSegGrid = new Map<number, { a: V2; b: V2; hw: number }[]>()
  for (const w of waters) {
    if (w.kind !== 'river') continue
    const hw = w.width / 2
    for (let i = 1; i < w.pts.length; i++) {
      const a = w.pts[i - 1], b = w.pts[i]
      const seg = { a, b, hw }
      const i0 = Math.floor((Math.min(a[0], b[0]) - hw) / WET_CELL)
      const i1 = Math.floor((Math.max(a[0], b[0]) + hw) / WET_CELL)
      const j0 = Math.floor((Math.min(a[1], b[1]) - hw) / WET_CELL)
      const j1 = Math.floor((Math.max(a[1], b[1]) + hw) / WET_CELL)
      for (let ci = i0; ci <= i1; ci++) for (let cj = j0; cj <= j1; cj++) {
        const k = wetKey(ci, cj), arr = riverSegGrid.get(k)
        if (arr) arr.push(seg); else riverSegGrid.set(k, [seg])
      }
    }
  }
  // water at a point in the era: the sea, a basin or a river (never inside an explicitly raised island landmass!)
  const wetAt = (q: V2) => {
    const qx = q[0], qz = q[1]
    for (let i = 0; i < raisedBoxes.length; i++) {
      const rb = raisedBoxes[i]
      if (qx >= rb.x0 && qx <= rb.x1 && qz >= rb.z0 && qz <= rb.z1 && pointInPolygon(q, rb.pts)) return false
    }
    if (ground.wet(qx, qz)) return true
    const segs = riverSegGrid.get(wetKey(Math.floor(qx / WET_CELL), Math.floor(qz / WET_CELL)))
    if (segs) {
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i]
        if (distToSegment(q, s.a, s.b) < s.hw) return true
      }
    }
    for (let i = 0; i < basinBoxes.length; i++) {
      const bb = basinBoxes[i]
      if (qx >= bb.x0 && qx <= bb.x1 && qz >= bb.z0 && qz <= bb.z1 && pointInPolygon(q, bb.pts)) return true
    }
    return false
  }

  // --- what occupies the ground in this era (so expired or future features never punch ghost holes) ---
  const placedLandmarks: { lm: NonNullable<CityPlan['landmarks']>[number]; p: Placed; poly: V2[]; line?: V2[] }[] = []
  for (const lm of plan.landmarks ?? []) {
    if (!inWindow(lm)) continue
    const [dl, dw, dh] = landmarkSize(lm)
    const life: Life = { ...lifeOf(lm), to: lm.to ?? ALWAYS }
    if (LINE_TYPES.has(lm.type) || (lm.type === 'stoa' && lm.points && lm.points.length >= 2)) {
      const pts = (lm.points ?? []).map(L)
      if (pts.length < 2) continue
      obstacles.add({ life, line: pts, width: (lm.width_m ?? dw) + 2, kind: 'landmark', id: lm.id })
      placedLandmarks.push({ lm, p: { c: pts[0], L: dl, W: dw, H: dh, rot: 0, y: 0 }, poly: [], line: pts })
      continue
    }
    // the length axis: along the bearing it faces for deep buildings, across it for wide-front ones
    const wide = lm.entrance ? lm.entrance === 'side' : WIDE_FRONT.has(lm.type) || (lm.type === 'monument' && dl > dw * 1.5)
    const facing = bearingToAngle(lm.rotation_deg ?? 90)
    let c: V2, len = dl, wid = dw, rot = wide ? facing - Math.PI / 2 : facing
    let poly: V2[] | null = null
    if (lm.footprint && lm.footprint.length >= 3) {
      poly = lm.footprint.map(L)
      const box = orientedBox(poly)
      c = box.c; len = Math.max(4, box.L); wid = Math.max(4, box.W)
      if (lm.rotation_deg === undefined) rot = box.rot
      else {
        // turn the outline's box to face the given bearing, swapping its sides if its long axis lies across
        const want = rot
        const diff = (a: number) => Math.abs(Math.atan2(Math.sin(a - want), Math.cos(a - want)))
        const options = [box.rot, box.rot + Math.PI, box.rot + Math.PI / 2, box.rot - Math.PI / 2]
        const best = options.reduce((a, b) => (diff(b) < diff(a) ? b : a))
        if (best !== box.rot && best !== box.rot + Math.PI) [len, wid] = [wid, len]
        rot = best
      }
    } else if (lm.at) c = L(lm.at)
    else continue
    const p: Placed = { c, L: len, W: wid, H: lm.height_m ?? dh, rot, y: 0, color: lm.color }
    // a harbour placed by a point out in its basin (Alexandria's Royal Harbour, the Kibotos): its quay goes to the nearest
    // shore and its jetties run out from it over the water
    if ((lm.type === 'harbor' || lm.type === 'dock') && !poly && wetAt(c)) {
      let shore: { d: V2; r: number } | null = null
      for (let r = 15; r <= 360 && !shore; r += 15) {
        for (let k = 0; k < 24; k++) {
          const a = (k / 24) * Math.PI * 2, d: V2 = [Math.cos(a), Math.sin(a)]
          if (!wetAt([c[0] + d[0] * r, c[1] + d[1] * r])) { shore = { d, r }; break }
        }
      }
      if (shore) {
        const toWater: V2 = [-shore.d[0], -shore.d[1]]
        // (rotateV([0, 1], rot) = toWater)
        p.rot = Math.atan2(-toWater[0], toWater[1])
        const edge = -wid / 2 + Math.max(14, wid * 0.55)
        const s0: V2 = [c[0] + shore.d[0] * shore.r, c[1] + shore.d[1] * shore.r]
        p.c = [s0[0] - toWater[0] * edge, s0[1] - toWater[1] * edge]
      }
    }
    const fp = poly ?? footprintOf(p)
    // a building keeps a 2 m apron round it; a small freestanding monument (a tomb at a gate, a shrine at the roadside, a
    // column on its base) stands at the edge of the street, as it did. When an irregular OSM `poly` is given, keep `poly`
    // as the `landmark` obstacle so adjacent curving streets (e.g. Via Papalis beside Odeon of Domitian) are never cut,
    // and also add `footprintOf(p, 0.5)` as a `building` obstacle so procedural houses can never spawn inside the built box
    // (Circus Maximus, Domus Augustana, Odeon of Domitian, Trajan's Markets).
    const obsMargin = SMALL_MONUMENTS.has(lm.type) ? 0.5 : 2
    obstacles.add({ life, poly: poly ? fp : footprintOf(p, obsMargin), kind: 'landmark', id: lm.id })
    if (poly) obstacles.add({ life, poly: footprintOf(p, 0.5), kind: 'building', id: `lm-box:${lm.id}` })
    placedLandmarks.push({ lm, p, poly: fp })
  }
  for (const w of plan.walls ?? []) {
    if (!inWindow(w)) continue
    const pts = (w.points ?? []).map(L)
    if (pts.length < 2) continue
    if (w.closed !== false && pts.length > 2 && dist(pts[0], pts[pts.length - 1]) > 1) pts.push(pts[0])
    // a wall stops nothing at its gates (GATE_PASSAGE), so the roads that run
    // through them stay whole
    const gates = (w.gates ?? []).map(g => L(g.at))
    for (const run of wallRuns(pts, gates)) {
      obstacles.add({ life: { ...lifeOf(w), to: w.to ?? ALWAYS }, line: run, width: (w.thickness_m ?? 3.5) + 4, kind: 'wall', id: w.id })
    }
  }
  const planStreets: StreetLine[] = []
  for (const s of plan.streets ?? []) {
    if (!inWindow(s)) continue
    const pts = (s.points ?? []).map(L)
    if (pts.length < 2) continue
    const width = s.width_m ?? STREET_WIDTH[s.kind ?? 'street'] ?? 7
    const life = { ...lifeOf(s), to: s.to ?? ALWAYS }
    obstacles.add({ life, line: pts, width: width + 1, kind: 'street', id: s.id })
    planStreets.push({ id: s.id, name: s.name, pts, width, major: width >= 8 || s.kind === 'avenue' || s.kind === 'road', auto: false, life, surface: s.surface, trees: s.trees })
  }
  const BLOCKING_GREEN = new Set(['park', 'garden', 'grove', 'cemetery', 'forest', 'vineyard', 'orchard'])
  const greeneryPoly = (g: Green, rawPts: V2[]): V2[] => {
    if (rawPts.length >= 10) return rawPts
    if (['marsh', 'meadow', 'grove', 'cemetery', 'vineyard', 'orchard', 'field', 'pasture', 'forest'].includes(g.kind)) {
      return organicPoly(rawPts, hashString(`${seed}|grn|${g.id}`), 2)
    }
    if (g.kind === 'garden' && !/precinct/i.test(g.id)) {
      return organicPoly(rawPts, hashString(`${seed}|grn|${g.id}`), 2)
    }
    return rawPts
  }
  const activeWallLines: V2[][] = []
  for (const w of plan.walls ?? []) {
    if (!inWindow(w)) continue
    const wpts = (w.points ?? []).map(L)
    if (wpts.length >= 2) activeWallLines.push(wpts)
  }
  for (const g of plan.greenery ?? []) {
    if (!inWindow(g)) continue
    const rawPts = (g.points ?? []).map(L)
    if (rawPts.length < 3) continue
    const pts = greeneryPoly(g, rawPts)
    if (BLOCKING_GREEN.has(g.kind)) obstacles.add({ life: { ...lifeOf(g), to: g.to ?? ALWAYS }, poly: pts, kind: 'green', id: g.id })
  }
  for (const b of plan.buildings ?? []) {
    if (!inWindow(b) || !b.footprint || b.footprint.length < 3) continue
    obstacles.add({ life: { ...lifeOf(b), to: b.to ?? ALWAYS }, poly: b.footprint.map(L), kind: 'building', id: b.id ?? '' })
  }

  // --- landmarks standing in the era -----------------------------------------------------------------
  // Level forums, plazas, circuses and arenas first so surrounding temples, basilicas and arches inherit their terrace
  for (const { lm, p, poly, line } of placedLandmarks) {
    if (line || !inWindow(lm) || !FLAT_LANDMARKS.has(lm.type) || lm.type === 'harbor' || lm.type === 'dock') continue
    let y = avgUnder(ground, poly)
    if (seaLevel !== null && y < seaLevel + 0.6) y = seaLevel + 1.2
    ground.flatten(footprintOf(p, 8), y)
  }
  const pois: GeneratedCity['pois'] = []
  const poiSites: { id: string; type: string; name: string; c: V2; r: number; life: Life }[] = []
  const sites: GeneratedCity['sites'] = []
  const siteSlabTop = new Map<string, number>()
  const ivyWallList: number[] = []
  const IVY_SKIP_SURF = new Set<number>([SURF.roof, SURF.paving, SURF.foliage, SURF.ground, SURF.cloth])
  const collectLandmarkIvyWalls = (parts: Solid[], lmType: string, life: Life, groundY: number, isRuin: boolean) => {
    const boxes: { x: number; y: number; z: number; w: number; d: number; h: number; c: number; s: number; arcade: boolean }[] = []
    for (const s of parts) {
      if (s.detail || s.lod === 'far') continue
      if (s.t !== 'box' && s.t !== 'bevel' && s.t !== 'arcade') continue
      if (s.h < 2.6 || s.y > groundY + 2.2) continue
      if (s.surf && IVY_SKIP_SURF.has(s.surf.k)) continue
      if (s.w < 1.2 || s.d < 0.7) continue
      const rot = s.rot ?? 0
      boxes.push({ x: s.x, y: s.y, z: s.z, w: s.w, d: s.d, h: s.h, c: Math.cos(rot), s: Math.sin(rot), arcade: s.t === 'arcade' })
    }
    if (!boxes.length) return
    const insideOther = (px: number, py: number, pz: number, skip: number) => {
      for (let i = 0; i < boxes.length; i++) {
        if (i === skip) continue
        const b = boxes[i]
        if (py < b.y - 0.1 || py > b.y + b.h + 0.1) continue
        const dx = px - b.x, dz = pz - b.z
        const u = dx * b.c + dz * b.s
        const v = -dx * b.s + dz * b.c
        if (Math.abs(u) < b.w * 0.5 + 0.15 && Math.abs(v) < b.d * 0.5 + 0.15) return true
      }
      return false
    }
    const baseLush = isRuin ? 0.96
      : (lmType === 'wall' || lmType === 'aqueduct' || lmType === 'tomb' || lmType === 'villa' || lmType === 'house' || lmType === 'garden' || lmType === 'park') ? 0.88
      : (lmType === 'baths' || lmType === 'thermae' || lmType === 'palace' || lmType === 'portico' || lmType === 'warehouse' || lmType === 'horrea') ? 0.76
      : (lmType === 'basilica' || lmType === 'temple' || lmType === 'round_temple' || lmType === 'triumphal_arch' || lmType === 'theater' || lmType === 'amphitheater') ? 0.62
      : 0.70
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i]
      // Skip thin floor slabs or gigantic interior cores > 60m unless they are wall segments
      if (b.h < 2.8) continue
      const faces: [number, number, number, number, number][] = b.arcade
        ? [
            // For arcades, climb the solid end piers (+u/-u) and the outer face corners cleanly
            [b.x + b.c * (b.w * 0.5), b.z + b.s * (b.w * 0.5), b.c, b.s, b.d],
            [b.x - b.c * (b.w * 0.5), b.z - b.s * (b.w * 0.5), -b.c, -b.s, b.d],
          ]
        : [
            [b.x - b.s * (b.d * 0.5), b.z + b.c * (b.d * 0.5), -b.s, b.c, b.w],
            [b.x + b.s * (b.d * 0.5), b.z - b.c * (b.d * 0.5), b.s, -b.c, b.w],
            [b.x + b.c * (b.w * 0.5), b.z + b.s * (b.w * 0.5), b.c, b.s, b.d],
            [b.x - b.c * (b.w * 0.5), b.z - b.s * (b.w * 0.5), -b.c, -b.s, b.d],
          ]
      for (const [fx, fz, nx, nz, fw] of faces) {
        if (fw < 1.8) continue
        if (insideOther(fx + nx * 0.55, b.y + Math.min(2.2, b.h * 0.5), fz + nz * 0.55, i)) continue
        ivyWallList.push(fx, b.y, fz, nx, nz, fw, b.h, life.from, life.to, baseLush)
      }
    }
  }
  let landmarkCount = 0
  for (const { lm, p, poly, line } of placedLandmarks) {
    if (!inWindow(lm)) continue
    try {
      const culture = cultureOf(tl, lm, plan.culture)
      const pal = palOf(culture)
      const life = lifeOf(lm), ruin = ruinLifeOf(lm)
      const lrng = rngFor(`lm:${lm.id}`)
      let parts: Solid[]
      let groundY: number
      if (line) {
        const [, dw, dh] = landmarkSize(lm)
        const samples = resample(line, lm.type === 'aqueduct' ? 7 : 9).map(s => ({ p: s.p, dir: s.dir, y: ground.height(s.p[0], s.p[1]) }))
        const lowest = Math.min(...samples.map(s => s.y))
        if (lm.type === 'bridge') {
          const ends = Math.max(samples[0].y, samples[samples.length - 1].y)
          for (const s of samples) s.y = ends - (lm.height_m ?? 10)
        } else if (lm.type === 'mole') {
          // level along its length, its top a little above the sea (or the lake, at its lower end)
          const end = Math.min(samples[0].y, samples[samples.length - 1].y)
          const top = (seaLevel !== null ? Math.max(seaLevel, Math.min(end, seaLevel + 2)) : end) + (lm.height_m ?? dh)
          for (const s of samples) s.y = top
        }
        // a long bridge works out its own deck from the water (the samples keep the ground under it)
        if (lm.type === 'bridge' && /suspension|truss/.test(lm.style ?? '')) for (const [i, s] of resample(line, 9).entries()) samples[i].y = ground.height(s.p[0], s.p[1])
        parts = generateLinear(lm.type as 'aqueduct' | 'bridge' | 'mole' | 'stoa', samples, lm.width_m ?? dw, lm.height_m ?? dh, pal, lm.color, lm)
        groundY = lm.type === 'mole' ? lowest : Math.min(...samples.map(s => s.y))
        const mid = line[Math.floor(line.length / 2)]
        labels.push({ id: lm.id, name: lm.name, type: lm.type, x: mid[0], y: ground.height(mid[0], mid[1]) + (lm.height_m ?? dh) + 6, z: mid[1], from: life.begun, to: lm.to ?? ALWAYS })
      } else {
        const flat = FLAT_LANDMARKS.has(lm.type)
        const port = lm.type === 'harbor' || lm.type === 'dock'
        const toWater = rotateV([0, 1], p.rot)
        if (port) {
          // a harbour faces its water (its quay on the land side, its jetties out over the water): turned round if the
          // plan has it the other way
          const ahead = wetAt(add(p.c, scale(toWater, p.W / 2 + 12))), behind = wetAt(add(p.c, scale(toWater, -p.W / 2 - 12)))
          if (behind && !ahead) { p.rot += Math.PI; toWater[0] = -toWater[0]; toWater[1] = -toWater[1] }
        }
        // (a harbour levels only its landward half: the water side stays water)
        const landHalf: Placed = { ...p, c: add(p.c, scale(toWater, -p.W / 4)), W: p.W / 2 }
        const floatingMill = lm.type === 'mill' && wetAt(p.c)
        let y = port ? avgUnder(ground, footprintOf(landHalf)) : flat ? avgUnder(ground, poly) : ground.minUnder(poly)
        if (floatingMill) {
          // Floating river mills (mole natanti) ride cleanly on the water surface instead of sinking to the carved riverbed
          const riverHit = waters.find(w => w.kind === 'river')
          if (riverHit) y = Math.max(y, riverHit.y - 0.08)
        }
        // a building of an era when the land here stood above the sea (since sunk, or never filled in): a platform
        if (!floatingMill && seaLevel !== null && y < seaLevel + 0.6) {
          y = seaLevel + 1.2
          ground.raise(footprintOf(port ? landHalf : p, 4), y)
        }
        if (port) {
          ground.flatten(footprintOf(landHalf, 3), y)
          // the open water in front of the quay, sounded at both ends and the middle: a river port's jetties reach a
          // fifth of the way across at most (the Tiber at the Emporium is about 100 m wide; the open sea is not limited)
          const along = rotateV([1, 0], p.rot), quay = harborPlan(p.L, p.W).edge
          let open = Infinity
          for (const u of [-p.L * 0.4, 0, p.L * 0.4]) {
            const q0 = add(add(p.c, scale(along, u)), scale(toWater, quay))
            let shore = 0
            while (shore < 40 && !wetAt(add(q0, scale(toWater, shore)))) shore += 2
            let d = shore
            while (d < shore + 400 && wetAt(add(q0, scale(toWater, d + 2)))) d += 4
            if (d < shore + 400) open = Math.min(open, d - shore)
          }
          if (Number.isFinite(open)) p.jetty = Math.max(6, open * 0.2)
        } else if (flat) ground.flatten(footprintOf(p, 6), y)
        else if (!floatingMill) ground.flatten(poly, y)
        p.y = y
        groundY = y
        const customHero = tinyGladeArtDB.buildLandmark(lm.type, p, pal, culture, lm)
        parts = customHero && customHero.length > 0
          ? customHero
          : (poly.length >= 3 && lm.type === 'building' && lm.footprint)
            ? [{ t: 'ext', pts: poly, y, h: p.H, c: lm.color ?? pal.stone, surf: { k: SURF.facade, s: 4, a: pal.floorHeight, b: 3.4, base: y, stoneBase: true } } as Solid]
            // a tower on its own footprint (New York's), by its style
            : (poly.length >= 3 && lm.type === 'skyscraper' && lm.footprint)
              ? towerOnFootprint(poly, y, p.H, lm, culture)
              : generateLandmark(lm.type, p, pal, culture, lm)
        labels.push({ id: lm.id, name: lm.name, type: lm.type, x: p.c[0], y: y + p.H + 8, z: p.c[1], from: life.begun, to: lm.to ?? ALWAYS })
        poiSites.push({ id: lm.id, type: lm.type, name: lm.name, c: p.c, r: Math.min(p.L, p.W) / 2, life: { ...life, to: lm.to ?? ALWAYS } })
        sites.push({ id: lm.id, name: lm.name, type: lm.type, x: p.c[0], z: p.c[1], rot: p.rot, L: p.L, W: p.W, H: p.H, from: life.begun, built: life.from, to: lm.to ?? ALWAYS, ruin: lm.ruin, culture, description: lm.description, dating: lm.dating_note, cite: lm.cite, jetty: p.jetty })
        if (['plaza', 'forum', 'portico', 'agora', 'market'].includes(lm.type)) {
          let topY = y + 0.35
          for (const s of parts) {
            const top = s.y + s.h
            if (top > y + 2.2 || top <= y) continue
            const wide = ('w' in s && 'd' in s && s.w >= 14 && s.d >= 14) || (s.t === 'ext' && Math.abs(polygonArea(s.pts)) >= 180)
            if (wide && top > topY) topY = top
          }
          siteSlabTop.set(lm.id, topY)
        }
        // the ground under a landmark is paved or packed while it stands (`life` ends when it falls to ruin). Round a
        // ruin nobody sweeps: the precinct lies under earth going green, and the apron goes back to the land.
        const stonePrecinct = flat || (APRON.has(lm.type) && !['native_american', 'prehistoric'].includes(culture))
        cover.coverPoly(footprintOf(p, 3), flat ? pal.plaza : mix(pal.plaza, pal.dirt, 0.4), life, 3, 0,
          stonePrecinct ? GroundSurface.Flagstones : GroundSurface.Earth)
        if (ruin) cover.coverPoly(footprintOf(p, 3), mix(mix(pal.plaza, pal.dirt, 0.6), '#7f8a4f', 0.3), ruin, 3, 0.08, GroundSurface.Earth, { feather: 8 })
        // and round the public monuments of the ancient and southern city, a paved apron (the travertine round the
        // Colosseum and the Meta Sudans, the courts of the imperial fora, the temple precincts)
        if (APRON.has(lm.type) && biomeName !== 'temperate' && biomeName !== 'continental' && !['modern', 'future', 'native_american', 'prehistoric'].includes(culture)) {
          const m = Math.min(28, Math.max(8, Math.min(p.L, p.W) * 0.25))
          cover.coverPoly(footprintOf(p, m), mix(pal.plaza, pal.dirt, 0.25), life, 2.5, 0, GroundSurface.Flagstones)
        }
      }
      opts.onLandmarkParts?.(lm.id, parts, groundY)
      collectLandmarkIvyWalls(parts, lm.type, life, groundY, false)
      const stampedParts = stamp(parts, life, groundY)
      pushAll(solids, stampedParts)
      walkBuilder.addSolids(stampedParts, lm.type, groundY, life)
      if (ruin && ruin.begun < w1) {
        const ruinedParts = ruinify(parts.map(s => ({ ...s })), lrng, groundY, 0.5)
        collectLandmarkIvyWalls(ruinedParts, lm.type, ruin, groundY, true)
        const stampedRuins = stamp(ruinedParts, ruin, groundY)
        pushAll(solids, stampedRuins)
        walkBuilder.addSolids(stampedRuins, 'ruins', groundY, ruin)
      }
      landmarkCount++
    } catch (e) {
      console.warn('[city] landmark failed', lm, e)
    }
  }

  // today's footprints take over from the plan's osm_from, or earlier in quarters that say so
  const firstHandover = Math.min(plan.osm_from ?? ALWAYS, ...(plan.districts ?? []).map(d => d.osm_from ?? ALWAYS))
  const handsOver = firstHandover < ALWAYS

  // --- explicit buildings (real footprints) --------------------------------------------------------
  let buildingCount = 0
  // today's footprints have their own allowance (MAX_BUILDINGS * 3); each costs the quarters' houses half a house of
  // theirs (a footprint is one plain block), so a city mapped in its core still has houses round it
  let footprintCount = 0
  // buildings with real footprints are houses too (to click on, live and keep shop in): their lots join the
  // districts' once the districts are laid out
  const lateLots: { lot: Lot; district?: string }[] = []
  for (const b of plan.buildings ?? []) {
    if (!b.footprint || b.footprint.length < 3 || !inWindow(b)) continue
    const pts = b.footprint.map(L)
    if (pts.some(p => Math.abs(p[0]) > extent || Math.abs(p[1]) > extent)) continue
    const culture = cultureOf(tl, b, era.culture)
    const pal = palOf(culture)
    const brng = rngFor(`b:${b.id ?? centroid(pts).join(',')}`)
    const h = b.height_m ?? (b.levels ? b.levels * pal.floorHeight : pal.floorHeight * brng.int(pal.floors[0], pal.floors[1]))
    let y = ground.minUnder(pts)
    if (b.base_m !== undefined) {
      // a building raised above the ground or the water under it (the houses on Old London Bridge, on its deck)
      const c = centroid(pts), from = b.from ?? -ALWAYS
      const over = basins.find(w => w.life.begun <= from + 1 && w.life.to > from && pointInPolygon(c, w.pts))
      y = (over ? over.surface : y) + b.base_m
    }
    const wall = b.color ?? brng.pick(pal.walls)
    const parts: Solid[] = [{ t: 'ext', pts, y, h, c: wall, surf: { k: SURF.facade, s: 4, a: pal.floorHeight, b: 3.4, base: y } }]
    if (b.roof === 'mansard') {
      // a mansard of slate or zinc: a steep lower slope a storey high and a low one on top (the places royales)
      const box = orientedBox(pts)
      const inset = Math.min(1.6, box.W * 0.16), h1 = pal.floorHeight * 0.95, roofC = b.roof_color ?? brng.pick(pal.roofs)
      parts.push({ t: 'frustum', x: box.c[0], y: y + h, z: box.c[1], w: box.L + 0.3, d: box.W + 0.3, w2: box.L - inset * 2, d2: box.W - inset * 2, h: h1, rot: box.rot, c: roofC, surf: { k: SURF.roof, s: 1, a: 0.35 } })
      parts.push({ t: 'hip', x: box.c[0], y: y + h + h1, z: box.c[1], w: box.L - inset * 2, d: box.W - inset * 2, h: Math.min(box.W * 0.18, 3), rot: box.rot, c: shade(roofC, 1.08), surf: { k: SURF.roof, s: 1, a: 0.35 } })
    } else if (b.roof === 'gable' || b.roof === 'hip' || (!b.roof && brng() > pal.flatRoofs && pts.length <= 6)) {
      const box = orientedBox(pts)
      parts.push({ t: b.roof === 'gable' ? 'gable' : 'hip', x: box.c[0], y: y + h, z: box.c[1], w: box.L + 0.5, d: box.W + 0.5, h: Math.min(box.W * 0.3, 6), rot: box.rot, c: b.roof_color ?? brng.pick(pal.roofs), surf: { k: SURF.roof, s: b.roof_color ? 1 : 0, a: 0.5 } })
    }
    const stampedExplicit = stamp(parts, lifeOf(b), y)
    pushAll(solids, stampedExplicit)
    walkBuilder.addSolids(stampedExplicit, 'building', y, lifeOf(b))
    const box = orientedBox(pts)
    lateLots.push({ lot: { c: box.c, rot: box.rot, w: box.L, d: box.W, life: lifeOf(b), floors: b.levels ?? Math.max(1, Math.round(h / pal.floorHeight)), name: b.name } })
    buildingCount++
  }

  // --- today's footprints, from the year the plan hands over to them ----------------------------------
  // the year each goes up, as worked out below: the quarters' houses on its ground give way then (see `mapped`)
  const osmBuilt = new Float64Array(opts.osmBuildings?.length ?? 0).fill(NaN)
  if (handsOver && opts.osmBuildings?.length && w1 > firstHandover) {
    const handOf = (d?: District) => d?.osm_from ?? plan.osm_from ?? ALWAYS
    const tallFrom = plan.tall_from_m ?? 40
    const ds = (plan.districts ?? [])
      .filter(d => (d.to ?? ALWAYS) > handOf(d) && (d.points?.length ?? 0) >= 3)
      .map(d => ({ d, poly: d.points.map(L), area: Math.abs(polygonArea(d.points.map(L))) }))
      .sort((a, b) => a.area - b.area)
    const brng = rngFor('osm')
    for (const [ri, rec] of opts.osmBuildings.entries()) {
      if (rec.length < 8 || buildingCount >= MAX_BUILDINGS * 3) continue
      const known = opts.osmYears?.[ri] ?? 0
      const pts: V2[] = []
      for (let i = 2; i + 1 < rec.length; i += 2) pts.push(L([rec[i], rec[i + 1]]))
      const c = centroid(pts)
      if (Math.abs(c[0]) > extent || Math.abs(c[1]) > extent) continue
      // dated by the district it stands in: built up between the district's begun and from
      // a building the plan draws as a landmark (a cathedral, a tower) isn't drawn twice
      const home = ds.find(x => pointInPolygon(c, x.poly))
      const d = home?.d
      const osmFrom = handOf(d)
      if (osmFrom >= ALWAYS) continue
      let start = Math.max(osmFrom, d?.begun ?? d?.from ?? osmFrom)
      let end = Math.max(start, d?.from ?? osmFrom)
      // a quarter handed over over a span of years (its renewal): its buildings go up one by one in it
      const until = d?.osm_until ?? (d?.rebuilt && d.rebuilt.to > osmFrom ? d.rebuilt.to : undefined)
      if (until !== undefined && until > start) { start = Math.max(start, osmFrom); end = until }
      let built = start + (end - start) * brng()
      // today's tall buildings are recent: above some 40 m (the plan's tall_from_m) they go up from the 1950s, the
      // taller the later (dated by height, a rule of thumb, where the map gives no date)
      const tall = rec[0] || (rec[1] || 0) * 3.3
      if (tall > tallFrom) built = Math.max(built, 1955 + Math.min(60, (tall - tallFrom) * 0.5) + brng() * 6)
      // the survey's own year, where it gives one, unless the building is taller than anything of that year could be:
      // a survey dates a rebuilt site by its first building (26 Broadway's 159 m Standard Oil tower of the 1920s is
      // "1885"), so a tower waits for the years of its height (a spire the plan draws as a landmark isn't a footprint)
      if (known > 0) built = Math.max(known, tallestYear(tall)) + brng() * 0.9
      // a building the plan draws as a landmark (a cathedral, a tower) isn't drawn twice; one that went up after a
      // landmark here came down (One Liberty Plaza on the Singer Building's site) is
      if (obstacles.at(c).some(o => o.kind === 'landmark' && o.life.to > built)) continue
      osmBuilt[ri] = built
      const life: Life = { begun: built - 1.5, from: built, to: d?.to ?? ALWAYS }
      if (life.begun >= w1 || life.to <= w0) continue
      const culture = cultureOf(tl, { from: built }, era.culture)
      const pal = palOf(culture, eraOf(built))
      const levels = rec[1] || 0
      const h = rec[0] || (levels ? levels * 3.3 : pal.floorHeight * brng.int(Math.max(2, pal.floors[0]), Math.max(3, pal.floors[1])))
      const y = ground.minUnder(pts)
      const wall = brng.pick(pal.walls)
      const parts: Solid[] = [{ t: 'ext', pts, y, h, c: wall, surf: { k: SURF.facade, s: h > 30 ? 5 : 4, a: Math.min(4, h / Math.max(1, levels || Math.round(h / 3.3))), b: 3.6, base: y, stoneBase: culture !== 'modern' } }]
      const roofKind = d?.rebuilt?.roof ?? d?.roof
      if (roofKind === 'mansard' && h < tallFrom && pts.length <= 12) {
        // the quarter's mansards (Paris): a steep slope of zinc or slate a storey high, a low one on top
        const box = orientedBox(pts)
        const inset = Math.min(1.6, box.W * 0.16), h1 = Math.min(3.2, h * 0.16), roofC = brng.pick(pal.roofs)
        parts.push({ t: 'frustum', x: box.c[0], y: y + h, z: box.c[1], w: box.L + 0.2, d: box.W + 0.2, w2: Math.max(1, box.L - inset * 2), d2: Math.max(1, box.W - inset * 2), h: h1, rot: box.rot, c: roofC, surf: { k: SURF.roof, s: 1, a: 0.35 } })
        parts.push({ t: 'hip', x: box.c[0], y: y + h + h1, z: box.c[1], w: Math.max(1, box.L - inset * 2), d: Math.max(1, box.W - inset * 2), h: Math.min(box.W * 0.15, 2.5), rot: box.rot, c: shade(roofC, 1.08), surf: { k: SURF.roof, s: 1, a: 0.35 } })
      } else if (brng() > pal.flatRoofs && pts.length <= 8 && h < 30) {
        const box = orientedBox(pts)
        parts.push({ t: 'hip', x: box.c[0], y: y + h, z: box.c[1], w: box.L + 0.4, d: box.W + 0.4, h: Math.min(box.W * 0.22, 4), rot: box.rot, c: brng.pick(pal.roofs), surf: { k: SURF.roof, s: 0, a: 0.5 } })
      } else if (pts.length <= 16 && h < 160) {
        // a flat roof: a projecting cornice (stone, or pressed metal painted dark) under a parapet, a stair bulkhead, and on
        // New York's roofs from the 1880s the wooden water tank on its steel legs
        const c0 = centroid(pts)
        const rad = pts.reduce((sum, p) => sum + dist(p, c0), 0) / pts.length
        const out = (k: number) => pts.map(p => [c0[0] + (p[0] - c0[0]) * (1 + k / Math.max(3, rad)), c0[1] + (p[1] - c0[1]) * (1 + k / Math.max(3, rad))] as V2)
        const corniceC = culture === 'modern' || culture === 'future' ? shade(wall, 0.9) : brng.pick(['#d8cfbf', '#5a4a3e', '#8a6a52', '#cfc6b4', shade(wall, 0.82)])
        parts.push({ t: 'ext', pts: out(0.4), y: y + h - 0.55, h: 0.55, c: corniceC, detail: h > 40 ? false : true })
        parts.push({ t: 'ext', pts: out(-0.1), y: y + h, h: 0.7, c: shade(wall, 0.92), detail: true })
        const box = orientedBox(pts)
        if (box.L > 8 && box.W > 8) {
          parts.push({ t: 'box', x: c0[0], y: y + h, z: c0[1], w: 2.6, d: 2.4, h: 2.4, rot: box.rot, c: shade(wall, 0.85), detail: true })
          const tank = regionOf(plan.center) === 'northamerica' && built >= 1880 && built < 1990 && h > 14 && h < 120 && brng.chance(0.55)
          if (tank) {
            const tq = rotateV([box.L / 4, 0], box.rot)
            parts.push({ t: 'box', x: c0[0] + tq[0], y: y + h, z: c0[1] + tq[1], w: 2.4, d: 2.4, h: 2.2, rot: box.rot, c: '#3a3d42', detail: true })
            parts.push({ t: 'cyl', x: c0[0] + tq[0], y: y + h + 2.2, z: c0[1] + tq[1], r: 1.5, h: 3.2, seg: 10, c: '#7a5a3e', surf: { k: SURF.wood, s: 0, a: 0 }, detail: true })
            parts.push({ t: 'cyl', x: c0[0] + tq[0], y: y + h + 5.4, z: c0[1] + tq[1], r: 1.55, r2: 0.1, h: 1.0, seg: 10, c: '#5a4636', detail: true })
          }
        }
      }
      pushAll(solids, stamp(parts, life, y))
      // a shop or workshop on the ground floor of many, as along the streets of any city then
      const use = d?.use ?? 'residential'
      const pShop = use === 'market' || use === 'commercial' ? 0.75 : use === 'industrial' || use === 'port' ? 0.5
        : ['palace', 'religious', 'military', 'garden', 'farmland'].includes(use) ? 0 : 0.4
      let trade: string | undefined
      if (brng() < pShop) trade = pickTrade(brng, tradesFor(culture, built), use === 'market' || use === 'commercial' ? 'market' : use === 'port' ? 'port' : 'any').id
      const box = orientedBox(pts)
      lateLots.push({ lot: { c: box.c, rot: box.rot, w: box.L, d: box.W, life, floors: Math.max(1, levels || Math.round(h / 3.3)), trade, works: !!trade && use === 'industrial' }, district: d?.id })
      buildingCount++
      footprintCount++
    }
  }

  // --- walls and gates -------------------------------------------------------------------------------
  const gateNodes: { p: V2; life: Life; name: string }[] = []
  for (const w of plan.walls ?? []) {
    if (!inWindow(w)) continue
    const pts = (w.points ?? []).map(L)
    if (pts.length < 2) continue
    if (w.closed !== false && pts.length > 2 && dist(pts[0], pts[pts.length - 1]) > 1) pts.push(pts[0])
    const culture = cultureOf(tl, w as never, plan.culture)
    const pal = palOf(culture)
    const H = w.height_m ?? 10, T = w.thickness_m ?? 3.5, every = w.towers_every_m ?? 30
    const life = lifeOf(w), ruin = ruinLifeOf(w)
    const wrng = rngFor(`wall:${w.id}`)
    const gates = (w.gates ?? []).map(g => ({ p: L(g.at), g }))
    const samples = resample(pts, 8)
    const parts: Solid[] = []
    let sinceTower = 0
    // (a low wall of rammed earth or mud brick: a Chinese ward's, of loess)
    const low = H < 6, earth = w.material === 'mudbrick' && culture === 'east_asian'
    const masonry = { k: SURF.masonry, s: w.material === 'brick' ? 1 : 0, a: w.material === 'brick' ? 0.3 : earth ? 1.1 : 0.7, b: w.material === 'brick' ? 0.6 : earth ? 3 : 1.4 }
    const aurelian = /aurelian/i.test(`${w.id} ${w.name ?? ''}`)
    for (let i = 1; i < samples.length; i++) {
      const a = samples[i - 1], b = samples[i]
      const mid: V2 = [(a.p[0] + b.p[0]) / 2, (a.p[1] + b.p[1]) / 2]
      if (gates.some(g => dist(g.p, mid) < GATE_GAP)) continue
      const len = dist(a.p, b.p)
      const rot = Math.atan2(b.p[1] - a.p[1], b.p[0] - a.p[0])
      const y = Math.min(ground.height(a.p[0], a.p[1]), ground.height(b.p[0], b.p[1])) - 1
      const wallC = aurelian ? shade('#aa7357', wrng.range(0.96, 1.045)) : low && earth ? '#c8ad84' : pal.stone
      if (aurelian) {
        parts.push({ t: 'box', x: mid[0], y, z: mid[1], w: len + 0.45, d: T + 0.7, h: 1.15, rot, c: shade(wallC, 0.82), surf: masonry, g: y })
        parts.push({ t: 'frustum', x: mid[0], y: y + 0.45, z: mid[1], w: len + 0.4, d: T + 0.45, w2: len + 0.4, d2: T, h: H + 0.55, rot, c: wallC, surf: masonry, g: y })
        parts.push({ t: 'box', x: mid[0], y: y + H * 0.68, z: mid[1], w: len + 0.42, d: T + 0.18, h: 0.22, rot, c: '#c49a7a', g: y, detail: true })
        // Bold far-LOD defensive silhouette so the Aurelian circuit stays crisp in wide Horizon & Seven Hills views
        parts.push({ t: 'box', x: mid[0], y, z: mid[1], w: len + 0.85, d: T + 3.2, h: H + 2.4, rot, c: shade(wallC, 1.03), surf: masonry, g: y, lod: 'far' })
      } else {
        parts.push({ t: 'box', x: mid[0], y, z: mid[1], w: len + 0.4, d: T, h: H + 1, rot, c: wallC, surf: masonry, g: y })
      }
      if (!low) {
        if (aurelian) {
          parts.push({ t: 'box', x: mid[0], y: y + H + 1, z: mid[1], w: len + 0.45, d: T + 0.35, h: 0.24, rot, c: shade(wallC, 1.08), g: y })
          const n = Math.max(2, Math.round(len / 2.2))
          for (let k = 0; k < n; k++) {
            const q = rotateV([-len / 2 + (k + 0.5) * len / n, 0], rot)
            parts.push({ t: 'box', x: mid[0] + q[0], y: y + H + 1.24, z: mid[1] + q[1], w: len / n * 0.55, d: T * 0.72, h: 1.05, rot, c: shade(wallC, 1.03), surf: masonry, g: y })
          }
        } else {
          // crenellations along the top
          parts.push({ t: 'box', x: mid[0], y: y + H + 1, z: mid[1], w: len * 0.5, d: T * 0.35, h: 1, rot, c: shade(pal.stone, 0.97), g: y })
        }
      } else {
        // a low wall (a ward's, a garden's, a precinct's) has a coping, not battlements: in China a ridge of grey tile
        parts.push({ t: 'box', x: mid[0], y: y + H + 1, z: mid[1], w: len + 0.4, d: T + 0.5, h: 0.35, rot, c: culture === 'east_asian' ? pal.roofs[0] : shade(pal.stone, 0.9), g: y })
      }
      sinceTower += len
      if (sinceTower >= every && !low) {
        sinceTower = 0
        if (aurelian) {
          const th = H * 1.35 + 1
          parts.push({ t: 'box', x: mid[0], y, z: mid[1], w: T * 2.55, d: T * 2.55, h: 1.3, rot, c: shade(wallC, 0.84), surf: masonry, g: y })
          parts.push({ t: 'frustum', x: mid[0], y: y + 0.55, z: mid[1], w: T * 2.45, d: T * 2.45, w2: T * 2.15, d2: T * 2.15, h: th - 0.55, rot, c: shade(wallC, 0.98), surf: masonry, g: y })
          parts.push({ t: 'box', x: mid[0], y: y + th, z: mid[1], w: T * 2.35, d: T * 2.35, h: 0.28, rot, c: shade(wallC, 1.08), g: y })
          parts.push({ t: 'box', x: mid[0], y, z: mid[1], w: T * 3.2, d: T * 3.2, h: th + 2.2, rot, c: shade(wallC, 1.02), surf: masonry, g: y, lod: 'far' })
          for (const u of [-0.7, 0, 0.7]) for (const v of [-0.82, 0.82]) {
            const q = rotateV([u * T, v * T], rot)
            parts.push({ t: 'box', x: mid[0] + q[0], y: y + th + 0.28, z: mid[1] + q[1], w: T * 0.42, d: T * 0.42, h: 1.15, rot, c: shade(wallC, 1.02), surf: masonry, g: y })
          }
        } else {
          parts.push({ t: 'box', x: mid[0], y, z: mid[1], w: T * 2.2, d: T * 2.2, h: H * 1.35 + 1, rot, c: shade(pal.stone, 0.96), surf: masonry, g: y })
        }
      }
    }
    for (const s of parts) { s.life = life }
    pushAll(solids, parts)
    walkBuilder.addSolids(parts, 'wall', parts[0]?.g ?? 0, life)
    if (ruin && ruin.begun < w1) {
      const ruinedWall = ruinify(parts.map(s => ({ ...s })), wrng, 0, 0.4).map(s => ({ ...s, life: ruin, g: s.g ?? 0 }))
      pushAll(solids, ruinedWall)
      walkBuilder.addSolids(ruinedWall, 'wall', ruinedWall[0]?.g ?? 0, ruin)
    }
    for (const { p, g } of gates) {
      if (!inWindow({ from: g.from ?? w.from, begun: g.begun, to: g.to ?? w.to })) continue
      let best = samples[0]
      for (const s of samples) if (dist(s.p, p) < dist(best.p, p)) best = s
      const rot = Math.atan2(best.dir[1], best.dir[0])
      const y = ground.height(p[0], p[1])
      const glife = lifeOf({ from: g.from ?? w.from, begun: g.begun ?? w.begun, to: g.to ?? w.ruin ?? w.to })
      const gateParts = stamp(generateLandmark('gate', { c: p, L: 12, W: T + 2, H: H * 1.1, rot, y }, pal, culture), glife, y)
      solids.push(...gateParts)
      walkBuilder.addSolids(gateParts, 'gate', y, glife)
      gateNodes.push({ p, life: glife, name: g.name ?? '' })
    }
  }

  // --- greenery: gardens, parks, groves, fields within the city ------------------------------------
  const distToWall = (q: V2): number => {
    let best = Infinity
    for (const line of activeWallLines) {
      for (let i = 1; i < line.length; i++) {
        const d = distToSegment(q, line[i - 1], line[i])
        if (d < best) best = d
      }
    }
    return best
  }
  for (const g of plan.greenery ?? []) {
    if (!inWindow(g)) continue
    const rawPts = (g.points ?? []).map(L)
    if (rawPts.length < 3) continue
    const pts = greeneryPoly(g, rawPts)
    const life = { ...lifeOf(g), to: g.to ?? ALWAYS }
    const grng = rngFor(`green:${g.id}`)
    const isRomanHorti = g.kind === 'garden' && /horti/i.test(g.id) && era.culture === 'roman'
    const colors: Record<string, string> = {
      field: '#d8bc68', vineyard: mix('#b08354', biome.grass, 0.28), orchard: shade(biome.grass, 1.02), meadow: shade(biome.grass, 1.05),
      pasture: biome.grass, marsh: '#486d42', forest: biome.forestFloor, scrub: mix(biome.dry, biome.grass, 0.45), cemetery: shade(biome.grass, 0.94),
    }
    const greenSurface = g.kind === 'field' || g.kind === 'vineyard' ? GroundSurface.Field
      : g.kind === 'forest' ? GroundSurface.Forest
      : ['park', 'garden', 'orchard', 'cemetery'].includes(g.kind) ? GroundSurface.Garden
      : GroundSurface.Meadow
    cover.coverPoly(pts, colors[g.kind] ?? shade(biome.grass, 0.96), life, 4, 0.06, greenSurface, {
      feather: g.kind === 'marsh' ? 28 : g.kind === 'meadow' ? 22 : (g.kind === 'garden' || g.kind === 'cemetery') ? 18 : 14,
    })
    const area = Math.abs(polygonArea(pts))
    const density = ({ forest: 1 / 140, grove: 1 / 150, park: 1 / 300, garden: isRomanHorti ? 1 / 390 : 1 / 280, orchard: 1 / 90, vineyard: 0, field: 0, meadow: 1 / 2500, pasture: 1 / 3000, marsh: 1 / 2400, scrub: 1 / 500, cemetery: 1 / 260 } as Record<string, number>)[g.kind] ?? 1 / 400
    const kinds: TreeKind[] = g.trees?.length
      ? g.trees
      : isRomanHorti
        ? ['stone_pine', 'cypress', 'olive', 'holm_oak']
        : g.kind === 'marsh' ? ['willow', 'poplar', 'shrub']
        : g.kind === 'vineyard' ? ['shrub']
        : g.kind === 'cemetery' ? ['cypress', 'stone_pine']
        : (era.trees?.length ? era.trees : biome.trees)
    const n = Math.min(3000, Math.round(area * density))
    const box = orientedBox(pts)
    const canPlaceGreenFeature = (p: Placed, margin = 7): boolean => {
      const fp = footprintOf(p, margin)
      if (!pointInPolygon(p.c, pts) || wetAt(p.c) || distToWall(p.c) < 18) return false
      for (const corner of fp) {
        if (!pointInPolygon(corner, pts) || wetAt(corner) || distToWall(corner) < 14) return false
      }
      return obstacles.intersectingPolygon(fp, o => o.kind === 'green').length === 0
    }
    // Roman Imperial Horti pleasure estates: terraced peristyle villas, marble garden porticoes,
    // round belvedere temples, turquoise reflecting pools (euripi), gravel walks, and paired cypresses.
    // (Strictly skipped on a5-campus-lawns `kind: 'park'` so Augustus's Mausoleum park stays pure serene parkland.)
    if (isRomanHorti && area > 60000) {
      const gardenNodes: V2[] = []
      const estatePlan: { type: 'villa' | 'portico' | 'round_temple'; L: [number, number]; W: [number, number]; H: [number, number] }[] = [
        { type: 'villa', L: [46, 58], W: [30, 38], H: [8.5, 10.5] },
        { type: 'portico', L: [44, 62], W: [9.5, 11.5], H: [7.2, 8.6] },
        { type: 'round_temple', L: [16, 20], W: [16, 20], H: [11, 13.5] },
        ...(area > 170000 ? [{ type: 'villa' as const, L: [38, 48] as [number, number], W: [26, 32] as [number, number], H: [7.5, 9.5] as [number, number] }] : []),
        ...(area > 220000 ? [{ type: 'portico' as const, L: [38, 52] as [number, number], W: [9, 11] as [number, number], H: [7, 8.2] as [number, number] }] : []),
      ]
      for (let ei = 0; ei < estatePlan.length; ei++) {
        const spec = estatePlan[ei]
        const Lval = grng.range(spec.L[0], spec.L[1])
        const Wval = spec.type === 'round_temple' ? Lval : grng.range(spec.W[0], spec.W[1])
        const Hval = grng.range(spec.H[0], spec.H[1])
        let placed: Placed | null = null
        for (let attempt = 0; attempt < 22; attempt++) {
          const u = grng.range(-box.L * 0.34, box.L * 0.34)
          const v = grng.range(-box.W * 0.32, box.W * 0.32)
          const q = rotateV([u, v], box.rot)
          const c: V2 = [box.c[0] + q[0], box.c[1] + q[1]]
          if (gardenNodes.some(gn => dist(gn, c) < 58)) continue
          const rot = box.rot + (attempt % 2 === 0 ? 0 : Math.PI / 2) + grng.range(-0.12, 0.12)
          const cand: Placed = { c, L: Lval, W: Wval, H: Hval, rot, y: 0, color: spec.type === 'round_temple' ? '#f1eadc' : '#ebd9bd' }
          if (canPlaceGreenFeature(cand, 7)) { placed = cand; break }
        }
        if (!placed) continue
        const fp = footprintOf(placed, 2.5)
        const py = avgUnder(ground, fp)
        ground.flatten(footprintOf(placed, 3), py)
        placed.y = py
        const parts = generateLandmark(spec.type, placed, eraPal, 'roman')
        collectLandmarkIvyWalls(parts, spec.type, life, py, false)
        const stampedPav = stamp(parts, life, py)
        pushAll(solids, stampedPav)
        walkBuilder.addSolids(stampedPav, spec.type, py, life)
        obstacles.add({ life, poly: footprintOf(placed, 3), kind: 'building', id: `horti-pav:${g.id}:${ei}` })
        cover.coverPoly(footprintOf(placed, 4), mix(eraPal.plaza, '#dccfae', 0.42), life, 5, 0.04, GroundSurface.Flagstones, { feather: 4 })
        gardenNodes.push(placed.c)
        // Pair tall Italian cypresses flanking the villa/belvedere terrace corners
        for (const su of [-1, 1]) {
          if (treeList.length >= MAX_TREES) break
          const off = rotateV([su * (placed.L * 0.56 + 3.5), placed.W * 0.42 + 3], placed.rot)
          const tp: V2 = [placed.c[0] + off[0], placed.c[1] + off[1]]
          if (pointInPolygon(tp, pts) && !wetAt(tp)) {
            treeList.push({ kind: 'cypress', x: tp[0], y: ground.height(tp[0], tp[1]), z: tp[1], s: grng.range(1.0, 1.25), r: grng() * Math.PI * 2, from: life.from, to: life.to })
          }
        }
      }
      // 1-2 marble-rimmed reflecting garden pools (euripi) bordered by cypresses
      const poolTarget = area > 180000 ? 2 : 1
      for (let pi = 0; pi < poolTarget; pi++) {
        const pL = grng.range(28, 40), pW = grng.range(9.5, 12.5)
        let poolPlaced: Placed | null = null
        for (let attempt = 0; attempt < 20; attempt++) {
          const q = rotateV([grng.range(-box.L * 0.3, box.L * 0.3), grng.range(-box.W * 0.28, box.W * 0.28)], box.rot)
          const c: V2 = [box.c[0] + q[0], box.c[1] + q[1]]
          if (gardenNodes.some(gn => dist(gn, c) < 42)) continue
          const cand: Placed = { c, L: pL, W: pW, H: 1.1, rot: box.rot + (pi % 2 === 0 ? 0 : Math.PI / 2), y: 0 }
          if (canPlaceGreenFeature(cand, 6)) { poolPlaced = cand; break }
        }
        if (!poolPlaced) continue
        const py = avgUnder(ground, footprintOf(poolPlaced, 2))
        ground.flatten(footprintOf(poolPlaced, 3), py)
        const curbT = 0.85
        const rimColor = '#ece2cf'
        const curbSurf = { k: SURF.masonry, s: 0, a: 0.6, b: 1.4 }
        const poolSolids: Solid[] = []
        const pushRim = (du: number, dv: number, w: number, d: number, h: number, c: string) => {
          const q = rotateV([du, dv], poolPlaced!.rot)
          const rim: Solid = { t: 'box', x: poolPlaced!.c[0] + q[0], y: py, z: poolPlaced!.c[1] + q[1], w, d, h, rot: poolPlaced!.rot, c, surf: curbSurf, life, g: py }
          solids.push(rim)
          poolSolids.push(rim)
        }
        pushRim(0, -(pW / 2 - curbT / 2), pL, curbT, 0.85, rimColor)
        pushRim(0, (pW / 2 - curbT / 2), pL, curbT, 0.85, rimColor)
        pushRim(-(pL / 2 - curbT / 2), 0, curbT, pW - curbT * 2, 0.85, rimColor)
        pushRim((pL / 2 - curbT / 2), 0, curbT, pW - curbT * 2, 0.85, rimColor)
        // Shimmering turquoise water inset
        const waterSolid: Solid = { t: 'box', x: poolPlaced.c[0], y: py + 0.15, z: poolPlaced.c[1], w: pL - curbT * 2, d: pW - curbT * 2, h: 0.42, rot: poolPlaced.rot, c: '#5497ae', life, g: py }
        solids.push(waterSolid)
        poolSolids.push(waterSolid)
        walkBuilder.addSolids(poolSolids, 'fountain', py, life)
        cover.coverPoly(footprintOf(poolPlaced, 3.2), '#dad0ba', life, 5, 0.03, GroundSurface.Gravel, { feather: 3 })
        obstacles.add({ life, poly: footprintOf(poolPlaced, 2.5), kind: 'building', id: `horti-pool:${g.id}:${pi}` })
        gardenNodes.push(poolPlaced.c)
        for (const side of [-1, 1]) {
          for (let k = -1; k <= 1; k++) {
            if (treeList.length >= MAX_TREES) break
            const off = rotateV([k * (pL * 0.34), side * (pW * 0.5 + 3.4)], poolPlaced.rot)
            const tp: V2 = [poolPlaced.c[0] + off[0], poolPlaced.c[1] + off[1]]
            if (pointInPolygon(tp, pts) && !wetAt(tp)) {
              treeList.push({ kind: 'cypress', x: tp[0], y: ground.height(tp[0], tp[1]), z: tp[1], s: grng.range(0.95, 1.2), r: grng() * Math.PI * 2, from: life.from, to: life.to })
            }
          }
        }
      }
      // Winding warm gravel garden promenades connecting estate pavilions & reflecting pools
      for (let gi = 1; gi < gardenNodes.length; gi++) {
        const a = gardenNodes[gi - 1], b = gardenNodes[gi]
        const mid: V2 = [(a[0] + b[0]) / 2 + grng.range(-12, 12), (a[1] + b[1]) / 2 + grng.range(-12, 12)]
        cover.coverLine([a, mid, b], 4.2, '#d6c8a8', life, 5, GroundSurface.Gravel)
      }
    }
    // Roman Via Appia funerary groves: marble drum mausolea & house tombs framed by Italian cypresses
    if (g.kind === 'cemetery' && area > 40000 && era.culture === 'roman') {
      const tombNodes: V2[] = []
      const tombTarget = Math.min(9, Math.max(5, Math.round(area / 18000)))
      for (let ti = 0; ti < tombTarget; ti++) {
        const isDrum = ti % 3 === 0
        const Lval = isDrum ? grng.range(13, 16) : grng.range(8.5, 11.5)
        const Wval = isDrum ? Lval : grng.range(7.5, 10)
        const Hval = isDrum ? grng.range(10, 13.5) : grng.range(7.5, 10)
        let placed: Placed | null = null
        for (let attempt = 0; attempt < 18; attempt++) {
          const q = rotateV([grng.range(-box.L * 0.36, box.L * 0.36), grng.range(-box.W * 0.34, box.W * 0.34)], box.rot)
          const c: V2 = [box.c[0] + q[0], box.c[1] + q[1]]
          if (tombNodes.some(tn => dist(tn, c) < 32)) continue
          const cand: Placed = { c, L: Lval, W: Wval, H: Hval, rot: box.rot + grng.range(-0.3, 0.3), y: 0, color: '#efe7d6' }
          if (canPlaceGreenFeature(cand, 5)) { placed = cand; break }
        }
        if (!placed) continue
        const py = avgUnder(ground, footprintOf(placed, 2))
        ground.flatten(footprintOf(placed, 2.5), py)
        placed.y = py
        const parts = generateLandmark('tomb', placed, eraPal, 'roman')
        collectLandmarkIvyWalls(parts, 'tomb', life, py, false)
        const stampedTomb = stamp(parts, life, py)
        pushAll(solids, stampedTomb)
        walkBuilder.addSolids(stampedTomb, 'tomb', py, life)
        obstacles.add({ life, poly: footprintOf(placed, 2.5), kind: 'building', id: `cemetery-tomb:${g.id}:${ti}` })
        cover.coverDisc(placed.c[0], placed.c[1], Math.max(Lval, Wval) * 0.9, '#d6cab2', life, 5, GroundSurface.Gravel, 0.45)
        tombNodes.push(placed.c)
        for (const side of [-1, 1]) {
          if (treeList.length >= MAX_TREES) break
          const off = rotateV([side * (Lval * 0.65 + 2.5), grng.range(-3, 3)], placed.rot)
          const tp: V2 = [placed.c[0] + off[0], placed.c[1] + off[1]]
          if (pointInPolygon(tp, pts) && !wetAt(tp)) {
            treeList.push({ kind: 'cypress', x: tp[0], y: ground.height(tp[0], tp[1]), z: tp[1], s: grng.range(1.05, 1.32), r: grng() * Math.PI * 2, from: life.from, to: life.to })
          }
        }
      }
      for (let ti = 1; ti < tombNodes.length; ti++) {
        cover.coverLine([tombNodes[ti - 1], tombNodes[ti]], 3.4, '#d2c4a6', life, 5, GroundSurface.Gravel)
      }
    }
    // Natural shallow gleaming reed-ponds inside marsh basins (`a5-forum-marsh`, `a5-palus-caprae`)
    if (g.kind === 'marsh' && area > 5000) {
      const poolCount = Math.min(5, Math.max(2, Math.round(area / 14000)))
      for (let pi = 0; pi < poolCount; pi++) {
        const q = rotateV([grng.range(-box.L * 0.24, box.L * 0.24), grng.range(-box.W * 0.24, box.W * 0.24)], box.rot)
        const pc: V2 = [box.c[0] + q[0], box.c[1] + q[1]]
        if (!pointInPolygon(pc, pts)) continue
        const rx = grng.range(16, Math.min(34, box.L * 0.22))
        const rz = grng.range(12, Math.min(24, box.W * 0.22))
        const rotP = grng() * Math.PI
        const pPts: V2[] = Array.from({ length: 14 }, (_, k) => {
          const a = (k / 14) * Math.PI * 2
          const wob = 0.78 + 0.34 * Math.sin(a * 3 + pi * 2.1) * 0.5 + grng.range(-0.08, 0.08)
          const u = Math.cos(a) * rx * wob, v = Math.sin(a) * rz * wob
          return [pc[0] + u * Math.cos(rotP) - v * Math.sin(rotP), pc[1] + u * Math.sin(rotP) + v * Math.cos(rotP)] as V2
        })
        if (pPts.some(pt => !pointInPolygon(pt, pts))) continue
        const py = ground.height(pc[0], pc[1]) + 0.06
        const wm = new MeshBuilder()
        meshSolid(wm, { t: 'ext', pts: pPts, y: py - 0.14, h: 0.18, c: '#3d6d66', life })
        waterMesh.append(wm.build())
        waters.push({ kind: 'basin', pts: pPts, width: 0, y: py, life, marsh: true })
        cover.coverDisc(pc[0], pc[1], Math.max(rx, rz) * 1.45, '#3f6239', life, 5, GroundSurface.Forest, 0.55)
      }
    }
    if (g.kind === 'vineyard') {
      // Soft broken close-range (`detail: true`) vine trellises set back inside the organic vineyard silhouette so aerial Horizon views never show a boxy striped grid!
      const cs = Math.cos(box.rot), sn = Math.sin(box.rot)
      for (let v = -box.W / 2 + 8; v < box.W / 2 - 8; v += grng.range(4.2, 5.4)) {
        const row = v + grng.range(-0.4, 0.4)
        for (let u = -box.L / 2 + 8; u < box.L / 2 - 8; u += grng.range(10, 15)) {
          if (grng.chance(0.28)) continue
          const len = Math.min(grng.range(6.5, 9.5), box.L / 2 - 8 - u)
          const x = box.c[0] + (u + len / 2) * cs - row * sn, z = box.c[1] + (u + len / 2) * sn + row * cs
          if (len < 3.5 || !pointInPolygon([x, z], pts)) continue
          let edgeD = Infinity
          for (let k = 0; k < pts.length; k++) edgeD = Math.min(edgeD, distToSegment([x, z], pts[k], pts[(k + 1) % pts.length]))
          if (edgeD < 9) continue
          const yy = ground.height(x, z), rot = box.rot + grng.range(-0.04, 0.04)
          const half = len / 2, width = grng.range(0.42, 0.62)
          const outline: V2[] = [[-half, -0.22], [-half * 0.65, -width], [-half * 0.1, -width * 0.75], [half * 0.55, -width], [half, -0.18], [half * 0.72, width * 0.78], [half * 0.05, width], [-half * 0.7, width * 0.7]]
            .map(([du, dv]) => { const q = rotateV([du, dv], rot); return [x + q[0], z + q[1]] as V2 })
          solids.push({ t: 'ext', pts: outline, y: yy + grng.range(-0.1, 0.04), h: grng.range(0.85, 1.15), c: shade(grng.pick(['#5e7a3b', '#6b8543', '#547032']), grng.range(0.93, 1.06)), surf: { k: SURF.foliage }, life, g: yy, detail: true })
          if (grng.chance(0.35)) for (const side of [-1, 1]) {
            const q = rotateV([side * half * 0.82, 0], rot)
            solids.push({ t: 'box', x: x + q[0], y: yy - 0.1, z: z + q[1], w: 0.12, d: 0.12, h: 1.4, rot, c: '#72563b', surf: { k: SURF.wood }, life, g: yy, detail: true })
          }
        }
      }
    }
    const useGladeNoise = ['garden', 'park', 'cemetery', 'grove', 'forest'].includes(g.kind)
    const gladePhase = (hashString(`${seed}|glade|${g.id}`) % 1000) * 0.01
    for (let i = 0, made = 0; i < n * 5 && made < n && treeList.length < MAX_TREES; i++) {
      const q = rotateV([grng.range(-box.L / 2, box.L / 2), grng.range(-box.W / 2, box.W / 2)], box.rot)
      const p: V2 = [box.c[0] + q[0], box.c[1] + q[1]]
      if (!pointInPolygon(p, pts)) continue
      if (useGladeNoise) {
        // Billowing woodland-glade clusters + soft edge taper so parks & Horti never look like uniform square stamps
        const glade = 0.52 + 0.30 * Math.sin(p[0] * 0.022 + gladePhase) * Math.cos(p[1] * 0.024 - gladePhase * 0.7)
          + 0.22 * Math.sin((p[0] + p[1]) * 0.036 + gladePhase * 1.4)
        let ed = Infinity
        for (let k = 0; k < pts.length; k++) ed = Math.min(ed, distToSegment(p, pts[k], pts[(k + 1) % pts.length]))
        const edgeFade = ed < 24 ? 0.32 + 0.68 * (ed / 24) : 1
        if (grng() > Math.max(0.08, glade * edgeFade)) continue
      }
      made++
      const end = obstacles.until([p], { begun: life.begun, from: life.from, to: life.to }, o => o.kind === 'green')
      if (end === null) continue
      treeList.push({ kind: grng.pick(kinds), x: p[0], y: ground.height(p[0], p[1]), z: p[1], s: g.kind === 'vineyard' ? 0.35 : grng.range(0.85, 1.28), r: grng() * Math.PI * 2, from: life.from, to: end })
    }
  }

  // --- streets of the era ----------------------------------------------------------------------------
  const streets: StreetLine[] = planStreets.filter(s => s.life.begun < w1 && s.life.to > w0)

  // --- districts and their houses ---------------------------------------------------------------------
  const districts: DistrictCtx[] = []
  for (const d0 of plan.districts ?? []) {
    const poly = (d0.points ?? []).map(L)
    if (poly.length < 3) continue
    // a quarter rebuilt before the era (New York's old wards as stores after the fire of 1835, the City of London after
    // 1666) stands in its rebuilt form, its houses dated in the rebuilding
    const rb = d0.rebuilt
    // (a rebuilding nearly done when the era opens counts as done: its last houses rise in the era's first years)
    const before = !!rb && rb.from <= w0 && rb.to <= w0 + 15 && rb.from > (d0.from ?? -ALWAYS)
    const d: District = before ? {
      ...d0, floors: rb.floors ?? d0.floors, use: rb.use ?? d0.use, density: rb.density ?? d0.density, roof: rb.roof ?? d0.roof,
      begun: rb.from, from: rb.to, rebuilt: undefined,
      osm_until: d0.osm_until ?? (rb.to > (d0.osm_from ?? plan.osm_from ?? ALWAYS) ? rb.to : undefined),
    } : d0
    const culture = before ? rb.culture ?? cultureOf(tl, { from: (rb.from + rb.to) / 2 }, era.culture) : cultureOf(tl, d, era.culture)
    const built = eraOf(before ? (rb.from + rb.to) / 2 : d.from ?? d.begun)
    // (a quarter that names its own culture keeps that culture's stock colours, unless it is the culture of the era it
    // was built in: then the era's own colours are its colours too, as for a quarter that names none)
    districts.push({ d, poly, angle: 0, life: { begun: d.begun ?? d.from ?? -ALWAYS, from: d.from ?? -ALWAYS, to: d.to ?? ALWAYS }, culture, pal: palOf(culture, d.culture && !before && built?.culture !== culture ? undefined : built), area: Math.abs(polygonArea(poly)), biome: biomeName })
  }
  // a plan of one moment with no districts (or that asks for it) gets houses everywhere inside its walls
  if (!timed && plan.fill_gaps !== false) {
    const wallPoly = (plan.walls ?? []).find(w => (w.points?.length ?? 0) > 3 && w.closed !== false)
    const poly = wallPoly ? wallPoly.points.map(L) : circle([0, 0], radius * 0.92, 40)
    districts.push({ d: { id: 'city', use: 'residential', density: districts.length ? 0.6 : 0.85, points: [] }, poly, angle: 0, life: { begun: -ALWAYS, from: -ALWAYS, to: ALWAYS }, culture: plan.culture, pal: palOf(plan.culture), area: Infinity, biome: biomeName })
  }
  // the city's holes: ground inside the built-up city that none of the plan's quarters covers (between them, round a
  // cluster of monuments, inside a standing wall) is built up in the era's own manner, so the city reads as one fabric
  // rather than islands of houses in fields. An infill quarter never takes ground from a real one (its area counts as
  // infinite) and only builds on its holes (its mask)
  // the ground round the era's monuments (cells of MONUMENT_CELL m): paved as their precincts, and never farmed
  const monumentGround = new Set<number>()
  const monumentSpots: V2[] = []
  const monumentCell = (i: number, j: number) => (i + 4096) * 8192 + (j + 4096)
  if (timed && era.culture !== 'prehistoric') pushAll(districts, infillDistricts())
  function infillDistricts(): DistrictCtx[] {
    const standing = districts.filter(c => c.life.begun < w1 && c.life.to > w0 && !['garden', 'farmland'].includes(c.d.use ?? ''))
    if (standing.length < 3) return []
    const bx = standing.map(c => ({ c, b: bbox(c.poly) }))
    const C = MONUMENT_CELL
    // (a city's walls, not a citadel's: the Acropolis's or a fort's ring encloses a sanctuary or a garrison, not houses)
    const walled: V2[][] = []
    const openWalls: V2[][] = []
    for (const w of plan.walls ?? []) {
      if (!inWindow(w) || (w.points?.length ?? 0) < 4) continue
      const pts = w.points.map(L)
      if (w.closed !== false) {
        if (Math.abs(polygonArea(pts)) > 600000) walled.push(pts)
      } else {
        openWalls.push(pts)
      }
    }
    // Stitch open perimeter fortification chains that bridge across river crossings (e.g. Aurelian main + Trastevere + river walls)
    if (openWalls.length) {
      const remaining = openWalls.map(pts => [...pts])
      while (remaining.length) {
        remaining.sort((a, b) => b.length - a.length)
        const chain = remaining.shift()!
        let merged = true
        while (merged && remaining.length) {
          merged = false
          let bestIdx = -1, bestDist = 650, reverse = false, prepend = false
          const head = chain[0], tail = chain[chain.length - 1]
          for (let i = 0; i < remaining.length; i++) {
            const seg = remaining[i]
            const s0 = seg[0], s1 = seg[seg.length - 1]
            const cands: [number, boolean, boolean][] = [
              [dist(tail, s0), false, false],
              [dist(tail, s1), true, false],
              [dist(head, s1), false, true],
              [dist(head, s0), true, true],
            ]
            for (const [d, rev, pre] of cands) {
              if (d < bestDist) { bestDist = d; bestIdx = i; reverse = rev; prepend = pre }
            }
          }
          if (bestIdx >= 0) {
            const seg = remaining.splice(bestIdx, 1)[0]
            if (reverse) seg.reverse()
            if (prepend) chain.unshift(...seg)
            else chain.push(...seg)
            merged = true
          }
        }
        if (chain.length >= 10 && Math.abs(polygonArea(chain)) > 600000) walled.push(chain)
      }
    }
    let wallExtent = radius * 1.1
    for (const w of walled) for (const [wx, wz] of w) wallExtent = Math.max(wallExtent, Math.abs(wx) + C, Math.abs(wz) + C)
    const R = Math.min(extent - C, wallExtent), N = Math.ceil(R / C)
    const lmPts = placedLandmarks.filter(x => inWindow(x.lm)).map(x => x.p.c)
    const cellOf = new Map<number, number>()
    const key = (i: number, j: number) => (i + 4096) * 8192 + (j + 4096)
    // 1: a district; 2: a monument's ground; 0: open
    const kind = (i: number, j: number) => {
      const k = key(i, j)
      let v = cellOf.get(k)
      if (v !== undefined) return v
      const p: V2 = [(i + 0.5) * C, (j + 0.5) * C]
      v = bx.some(({ c, b }) => p[0] >= b[0] && p[0] <= b[2] && p[1] >= b[1] && p[1] <= b[3] && pointInPolygon(p, c.poly)) ? 1
        : lmPts.some(q => Math.abs(q[0] - p[0]) < 55 && Math.abs(q[1] - p[1]) < 55) ? 2 : 0
      cellOf.set(k, v)
      return v
    }
    const urbanHole = new Set<number>()
    const beltHole = new Set<number>()
    const allowRomanSuburbBelt = era.culture === 'roman' && w0 < 520
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]
    // the open ground among the monuments of a classical or southern city is paved or trodden, never meadow
    const paveMonuments = !['temperate', 'continental'].includes(biomeName) && !['native_american', 'prehistoric', 'modern', 'future'].includes(era.culture)
    const activeBlockAt = (p: V2, pad: number) => {
      const probes: V2[] = pad > 0 ? [p, [p[0] + pad, p[1]], [p[0] - pad, p[1]], [p[0], p[1] + pad], [p[0], p[1] - pad]] : [p]
      return obstacles.covering(probes).some(o => (o.kind === 'water' || o.kind === 'green' || o.kind === 'landmark' || o.kind === 'wall') && o.life.begun < w1 && o.life.to > w0)
    }
    for (let i = -N; i < N; i++) {
      for (let j = -N; j < N; j++) {
        const kd = kind(i, j)
        const p: V2 = [(i + 0.5) * C, (j + 0.5) * C]
        // (a monument's ground is its own: its precinct, its apron, its square)
        if (kd === 2) {
          monumentGround.add(monumentCell(i, j))
          if (!ground.wet(p[0], p[1])) monumentSpots.push(p)
          if (paveMonuments && !ground.wet(p[0], p[1]) && !obstacles.at(p).some(o => (o.kind === 'water' || o.kind === 'green') && o.life.begun < w1 && o.life.to > w0)) {
            const sq: V2[] = [[i * C, j * C], [(i + 1) * C, j * C], [(i + 1) * C, (j + 1) * C], [i * C, (j + 1) * C]]
            cover.coverPoly(sq, mix(eraPal.plaza, eraPal.dirt, 0.45), { begun: -ALWAYS, from: -ALWAYS, to: ALWAYS }, 1.5, 0.05, GroundSurface.Flagstones)
          }
          continue
        }
        if (kd !== 0) continue
        if (ground.wet(p[0], p[1]) || wetAt(p)) continue
        // (an avenue between walled wards, Chang'an's or a Roman city's, is no hole)
        if (obstacles.at(p).some(o => (o.kind === 'street' || o.kind === 'water' || o.kind === 'green') && o.life.begun < w1 && o.life.to > w0)) continue
        let hits = 0
        for (const [di, dj] of dirs) {
          for (let s = 1; s <= 8; s++) if (kind(i + di * s, j + dj * s) > 0) { hits++; break }
        }
        if (hits >= 7) {
          urbanHole.add(key(i, j))
        } else if (walled.some(w => pointInPolygon(p, w))) {
          if (allowRomanSuburbBelt) {
            // Preserve the historic via pomerialis patrol strip (>= 24m inside walls) and 16m buffer around Horti/parks/monuments
            if (distToWall(p) >= 24 && !activeBlockAt(p, 16)) beltHole.add(key(i, j))
          } else {
            // Non-Roman walled cities keep standard infill inside closed city walls (skip post-520 Roman Disabitato!)
            if (era.culture !== 'roman' && !plan.walls?.some(w => inWindow(w) && w.closed === false && (w.points?.length ?? 0) >= 10)) {
              urbanHole.add(key(i, j))
            }
          }
        }
      }
    }
    if (!urbanHole.size && !beltHole.size) return []
    const dens = standing.map(c => c.d.density ?? 0.7).sort((a, b) => a - b)[Math.floor(standing.length / 2)]
    const out: DistrictCtx[] = []
    // Dense urban infill in 3 x 3 cell tiles; leafy suburban villa belt in coarser 5 x 5 tiles for smoother lanes & fast gen
    for (let ti = Math.floor(-N / 3) - 1; ti <= Math.ceil(N / 3); ti++) {
      for (let tj = Math.floor(-N / 3) - 1; tj <= Math.ceil(N / 3); tj++) {
        let nu = 0
        for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) if (urbanHole.has(key(ti * 3 + a, tj * 3 + b))) nu++
        if (nu < 2) continue
        const x0 = ti * 3 * C, z0 = tj * 3 * C, x1 = x0 + 3 * C, z1 = z0 + 3 * C
        out.push({
          d: { id: `infill-${ti}-${tj}`, use: 'residential', density: Math.min(0.9, dens), wealth: 0.35, points: [] },
          poly: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], angle: 0, life: { begun: -ALWAYS, from: -ALWAYS, to: ALWAYS },
          culture: era.culture, pal: eraPal, area: Infinity, biome: biomeName,
          mask: (p: V2) => urbanHole.has(key(Math.floor(p[0] / C), Math.floor(p[1] / C))),
        })
      }
    }
    if (beltHole.size) {
      for (let ti = Math.floor(-N / 5) - 1; ti <= Math.ceil(N / 5); ti++) {
        for (let tj = Math.floor(-N / 5) - 1; tj <= Math.ceil(N / 5); tj++) {
          let nb = 0
          for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) if (beltHole.has(key(ti * 5 + a, tj * 5 + b))) nb++
          if (nb < 2) continue
          const x0 = ti * 5 * C, z0 = tj * 5 * C, x1 = x0 + 5 * C, z1 = z0 + 5 * C
          // Classical Roman Intra-Mural Suburban Villa & Garden Estates (continentia aedificia) between city hills and Aurelian Wall
          out.push({
            d: {
              id: `suburb-belt-${ti}-${tj}`,
              use: 'residential',
              density: 0.38,
              wealth: 0.84,
              floors: 2,
              trees: 0.85,
              street_pattern: 'organic',
              street_spacing_m: 58,
              street_surface: 'gravel',
              points: [],
            },
            poly: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], angle: 0, life: { begun: -ALWAYS, from: -ALWAYS, to: ALWAYS },
            culture: era.culture, pal: eraPal, area: Infinity, biome: biomeName,
            mask: (p: V2) => beltHole.has(key(Math.floor(p[0] / C), Math.floor(p[1] / C))),
          })
        }
      }
    }
    return out
  }
  const activeGreenery = (plan.greenery ?? [])
    .filter(g => inWindow(g) && (g.points?.length ?? 0) >= 3)
    .map(g => ({ g, pts: greeneryPoly(g, g.points.map(L)), life: { ...lifeOf(g), to: g.to ?? ALWAYS } }))
  const isRomeCity = /rome|roma/i.test(plan.name ?? '') || regionOf(plan.center) === 'italy'
  const urbanAtlas = buildInitialUrbanAtlas({
    plan,
    isRome: isRomeCity,
    culture: era.culture,
    w0,
    w1,
    districts,
    greenery: activeGreenery,
    sites,
    streets,
    campagna,
  })
  const eraMidYear = Math.round((w0 + w1) / 2)
  for (const ctx of districts) {
    ctx.angle = districtAngle(ctx.poly, streets)
    ctx.until = w1
    ctx.pickAtlasTrade = (p, _st, yr, trades, r) => {
      const sampleYear = yr >= w0 && yr < w1 ? yr : eraMidYear
      return pickAtlasTradeAt(urbanAtlas, p[0], p[1], sampleYear, trades, r)
    }
  }
  // where two districts overlap while both stand, the smaller one owns the ground (one that stands only in another era,
  // a medieval town inside an ancient quarter, say, doesn't take it from this one); each district's possible rivals are
  // found once, by era and bounding box, so the test per point stays cheap in a city of many quarters
  const boxOf = (poly: V2[]) => {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity
    for (const [x, z] of poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z) }
    return [x0, z0, x1, z1]
  }
  const boxes = new Map(districts.map(ctx => [ctx, boxOf(ctx.poly)]))
  const owner = (ctx: DistrictCtx) => {
    const [ax0, az0, ax1, az1] = boxes.get(ctx)!
    const rivals = districts.filter(o => {
      if (o === ctx || !(o.area < ctx.area)) return false
      if (!(o.life.begun < ctx.life.to && o.life.to > ctx.life.begun && o.life.begun < w1 && (o.life.to > w0 || o.d.ruin !== undefined))) return false
      const [bx0, bz0, bx1, bz1] = boxes.get(o)!
      return bx0 <= ax1 && bx1 >= ax0 && bz0 <= az1 && bz1 >= az0
    }).map(o => ({ poly: o.poly, box: boxes.get(o)! }))
    return (p: V2) => !rivals.some(o => p[0] >= o.box[0] && p[0] <= o.box[2] && p[1] >= o.box[1] && p[1] <= o.box[3] && pointInPolygon(p, o.poly))
  }
  const lots: Lot[] = []
  const lotIndex = new LotIndex()
  const lotDistrict: number[] = []
  const districtAudit: GeneratedCity['audit']['districts'] = []
  const propSpots: PropSpot[] = []
  const houseWalls: HouseWalls[] = []
  const housePlants: { kind: string; x: number; y: number; z: number; r: number; s: number; life: Life }[] = []
  const smokeList: number[] = []
  // Estimate every quarter before laying any out, including the masked infill tiles. Their nominal area is infinite so
  // they yield to named quarters in overlaps; a small sampled area gives them a fair share of the building budget.
  const effectiveAreas = new Map<DistrictCtx, number>()
  const effectiveArea = (ctx: DistrictCtx) => {
    const cached = effectiveAreas.get(ctx)
    if (cached !== undefined) return cached
    let area = ctx.area
    if (!Number.isFinite(area)) {
      area = ctx.mask ? 0 : Math.abs(polygonArea(ctx.poly))
      if (ctx.mask) {
        const [x0, z0, x1, z1] = bbox(ctx.poly)
        const step = 40
        for (let x = x0 + step / 2; x < x1; x += step) for (let z = z0 + step / 2; z < z1; z += step) {
          const p: V2 = [x, z]
          if (pointInPolygon(p, ctx.poly) && ctx.mask(p)) area += step * step
        }
      }
    }
    effectiveAreas.set(ctx, area)
    return area
  }
  const estimate = (ctx: DistrictCtx) => {
    const stands = ctx.life.begun < w1 && ctx.life.to > w0 && !['garden', 'farmland'].includes(ctx.d.use ?? '')
    if (!stands) return 0
    // a lot of the culture's frontage and depth (wider for the rich), with its share of the lanes
    const lot = ((ctx.pal.frontage[0] + ctx.pal.frontage[1]) / 2) * ((ctx.pal.depth[0] + ctx.pal.depth[1]) / 2) * ((ctx.d.wealth ?? 0) > 0.7 ? 1.5 : 1)
    // a district rebuilt during the era holds its old houses and their successors
    const rb = ctx.d.rebuilt
    const twice = rb && rb.to > w0 && rb.from < w1 ? 1.9 : 1
    // a quarter whose houses today's footprints stand for before the era keeps only its unmapped corners
    const hand = ctx.d.osm_from ?? plan.osm_from
    const handEnd = Math.max(hand ?? 0, ctx.d.osm_until ?? (rb && hand !== undefined && rb.to > hand ? rb.to : hand ?? 0))
    let mappedShare = !mapped || hand === undefined || w0 < hand ? 1
      : w0 >= handEnd ? 0.12 : 1 - 0.88 * ((w0 - hand) / Math.max(1, handEnd - hand))
    // where the survey gives the buildings' years, the share of the quarter whose building goes up after the era (or
    // where none is mapped) keeps its houses
    if (mapped && opts.osmYears && hand !== undefined && w0 >= hand) {
      // (a footprint of unknown year takes over somewhere in the quarter's hand-over span)
      const late = handEnd > hand ? Math.min(1, Math.max(0, (handEnd - w0) / (handEnd - hand))) : 0
      mappedShare = Math.max(0.05, standingShare(ctx, 0.12 + 0.88 * late))
    }
    // insula rows line every street of the quarter: about three fifths of its ground at full density, in lots ~16.5 m
    // wide (measured on the generated Subura, Trastevere and Quirinal; the estimate only has to bound the fill)
    if (isInsulaFabric(ctx)) {
      const depth = Math.min(24, (insulaBlockDepth(ctx) - 3) / 2 + 1.5)
      return (mappedShare * twice * effectiveArea(ctx) * (0.34 + 0.9 * (ctx.d.density ?? 0.85))) / (16.5 * depth)
    }
    return (mappedShare * twice * effectiveArea(ctx) * Math.pow(ctx.d.density ?? 0.85, DENSITY_POWER)) / (lot * LOT_SHARE)
  }
  const shares = new Map<DistrictCtx, number>()
  const standingShare = (ctx: DistrictCtx, unknown: number) => {
    let v = shares.get(ctx)
    if (v !== undefined) return v
    let n = 0, keep = 0
    const [x0, z0, x1, z1] = bbox(ctx.poly)
    const step = Math.max(40, Math.sqrt(((x1 - x0) * (z1 - z0)) / 400))
    for (let x = x0 + step / 2; x < x1; x += step) {
      for (let z = z0 + step / 2; z < z1; z += step) {
        if (!pointInPolygon([x, z], ctx.poly)) continue
        n++
        const y = mapped!([x, z])
        if (y === null || y > w0) keep++
        else if (y < 0) keep += unknown
      }
    }
    v = n ? keep / n : 1
    shares.set(ctx, v)
    return v
  }
  // where today's footprints are mapped (cells of 30 m holding one, and their neighbours): only there do they take over
  // from the quarters' houses at the hand-over year; unmapped ground keeps its generated houses
  // where the survey gives the footprints' years, a cell holds the earliest of them: the houses there give way then
  // (-1: a footprint of unknown year, which takes over at the quarter's hand-over)
  let mapped: ((p: V2) => number | null) | undefined
  if (handsOver && opts.osmBuildings?.length) {
    const cells = new Map<number, number>()
    const key = (i: number, j: number) => (i + 32768) * 65536 + (j + 32768)
    for (const [ri, rec] of opts.osmBuildings.entries()) {
      if (rec.length < 4) continue
      const [x, z] = L([rec[2], rec[3]])
      const k = key(Math.floor(x / 30), Math.floor(z / 30))
      // the year the footprint goes up as drawn (a tower of unknown year from the 1950s, by its height); one not drawn in
      // this era keeps the survey's year, or the quarter's hand-over (-1)
      const y = Number.isFinite(osmBuilt[ri]) ? osmBuilt[ri] : (opts.osmYears?.[ri] ?? 0) > 0 ? opts.osmYears![ri] : -1
      const had = cells.get(k)
      cells.set(k, had === undefined ? y : Math.min(had, y))
    }
    mapped = (p: V2) => {
      const i = Math.floor(p[0] / 30), j = Math.floor(p[1] / 30)
      // the house's own cell first; the neighbours' only where its own holds no footprint
      const own = cells.get(key(i, j))
      if (own !== undefined) return own
      let best: number | null = null
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
        const y = cells.get(key(i + di, j + dj))
        if (y !== undefined && (best === null || y < best)) best = y
      }
      return best
    }
  }
  const estimates = new Map(districts.map(ctx => [ctx, estimate(ctx)]))
  const demand = [...estimates.values()].reduce((sum, e) => sum + e, 0)
  const roomForDistricts = Math.max(0, MAX_BUILDINGS - (buildingCount - footprintCount * 0.5))
  const constrained = demand > roomForDistricts
  const quotas = new Map<DistrictCtx, number>()
  if (!constrained) {
    for (const [ctx, e] of estimates) quotas.set(ctx, e)
  } else {
    // First reserve a connected neighbourhood in every standing quarter, scaled to its size. Only the remaining room is
    // divided by unmet demand: no radial core can consume the whole cap while outer quarters stay empty.
    const bases = districts.map(ctx => {
      const e = estimates.get(ctx) ?? 0
      const reserve = Math.max(48, Math.min(160, Math.sqrt(effectiveArea(ctx)) * 0.18))
      return { ctx, e, base: Math.min(e, reserve) }
    })
    const baseTotal = bases.reduce((sum, it) => sum + it.base, 0)
    const baseScale = baseTotal > 0 ? Math.min(1, roomForDistricts / baseTotal) : 0
    let reserved = 0, unmet = 0
    for (const it of bases) {
      const q = it.base * baseScale
      quotas.set(it.ctx, q)
      reserved += q
      unmet += Math.max(0, it.e - q)
    }
    const extra = Math.max(0, roomForDistricts - reserved)
    for (const it of bases) {
      const q = quotas.get(it.ctx) ?? 0
      quotas.set(it.ctx, q + (unmet > 0 ? extra * Math.max(0, it.e - q) / unmet : 0))
    }
  }
  // Importance and centrality make generation order stable; each quarter's reserved quota, not this order, sets its share.
  const RANK: Record<string, number> = { palace: 0, civic: 0, religious: 0, market: 1, commercial: 1 }
  const order = [...districts.entries()].sort(([, a], [, b]) => {
    const ra = RANK[a.d.use ?? ''] ?? 2, rb = RANK[b.d.use ?? ''] ?? 2
    if (ra !== rb) return ra - rb
    return Math.hypot(...centroid(a.poly)) - Math.hypot(...centroid(b.poly))
  })
  // Every quarter's lanes are laid out before any house is placed, and indexed together: a house of one quarter must not
  // stand in the lane of the next, whichever of the two is built up first.
  const lanesOf = new Map<DistrictCtx, StreetLine[]>()
  const laneIndex = new Obstacles()
  for (const [, ctx] of order) {
    if (!(ctx.life.begun < w1 && (ctx.life.to > w0 || ctx.d.ruin !== undefined)) || ctx.life.to <= w0) continue
    const drng = rngFor(`lanes:${ctx.d.id}`)
    const ownsLand = owner(ctx)
    const owns = (p: V2) => !ground.wet(p[0], p[1]) && ownsLand(p) && (!ctx.mask || ctx.mask(p))
    const d = ctx.d
    let mine: StreetLine[] = []
    if (d.street_pattern !== 'none' && !['garden', 'farmland'].includes(d.use ?? '')) {
      const spacing = d.street_spacing_m ?? ctx.pal.streetSpacing * (d.use === 'slum' ? 0.7 : d.use === 'palace' ? 1.6 : 1)
      const organic = (d.street_pattern ?? ctx.pal.pattern) === 'organic'
      const romanFabric = organic && (ctx.culture === 'roman' || ctx.culture === 'byzantine') && isInsulaFabric(ctx) && !(globalThis as { TG_LEGACY_FABRIC?: boolean }).TG_LEGACY_FABRIC
      mine = romanFabric
        ? stripStreets(`d:${d.id}`, ctx.poly, ctx.angle, insulaBlockDepth(ctx), drng, ctx.life, owns, 4.5)
        : gridStreets(`d:${d.id}`, ctx.poly, ctx.angle, spacing, organic, drng, ctx.life, owns, organic ? 4.5 : 5.5)
      // Rome's censors first let contracts to pave the city's streets in basalt in 174 BCE (Livy 41.27), and the frontagers
      // kept them paved thereafter (Tabula Heracleensis 20-55): the streets of a built-up quarter are silex with raised
      // footways; only the alleys of a thin quarter and the lanes of the early city are beaten earth
      const silex = w1 > -174
      for (const s of mine) {
        const planned = d.street_surface ?? LANE_SURFACE[ctx.culture] ?? 'cobble'
        const ordinaryRomanLane = ctx.culture === 'roman' && !d.street_surface && !['civic', 'religious', 'market'].includes(d.use ?? '')
        const alley = s.width < 4
        s.surface = ordinaryRomanLane ? (silex && (!alley || (d.density ?? 0.85) >= 0.7) ? 'basalt' : 'dirt') : planned
      }
    }
    lanesOf.set(ctx, mine)
    for (const s of mine) laneIndex.add({ life: s.life, line: s.pts, width: s.width + 0.8, kind: 'street', id: s.id })
  }
  // Shared spatial hash of previously placed lots across all districts so houses straddling district seams
  // never overlap temporally co-existing neighbours in adjacent districts.
  const sharedTakenLots = new Map<number, Lot[]>()
  const sharedLotKey = (x: number, z: number) => (Math.floor(x / 40) + 32768) * 65536 + (Math.floor(z / 40) + 32768)
  for (const [di, ctx] of order) {
    if (!(ctx.life.begun < w1 && (ctx.life.to > w0 || ctx.d.ruin !== undefined))) continue
    if (ctx.life.to <= w0) continue
    const drng = rngFor(`district:${ctx.d.id}`)
    const ownsLand = owner(ctx)
    // nobody builds in the sea
    const owns = (p: V2) => !ground.wet(p[0], p[1]) && ownsLand(p) && (!ctx.mask || ctx.mask(p))
    const d = ctx.d
    const mine = lanesOf.get(ctx) ?? []
    // plan streets that run through the district while it stands
    const through = planStreets.filter(s => s.life.begun < ctx.life.to && s.life.to > ctx.life.begun && s.pts.some(p => pointInPolygon(p, ctx.poly)))
    const quota = quotas.get(ctx) ?? 0
    const room = Math.max(0, MAX_BUILDINGS - (buildingCount - footprintCount * 0.5))
    const budget = Math.min(quota, room)
    // Keep a substantial interior allowance: perimeter buildings and their courts make occupied blocks, not just street strips.
    const frontageBudget = constrained ? Math.min(budget, Math.ceil(quota * 0.62)) : budget
    // the quarter as it is rebuilt after the hand-over, where today's map has no footprints
    let later: DistrictCtx | undefined
    const handover = d.osm_from ?? plan.osm_from
    if (mapped && handover !== undefined && w1 > handover) {
      const y = Math.max(handover + 15, w0)
      const c = cultureOf(tl, { from: y }, era.culture)
      if (c !== ctx.culture) later = { ...ctx, culture: c, pal: palOf(c, eraOf(y)) }
    }
    // a district rebuilt in a later style over a span of years
    const rb = d.rebuilt
    const renew = rb && rb.to > w0 && rb.from < w1 ? (() => {
      const c = rb.culture ?? cultureOf(tl, { from: (rb.from + rb.to) / 2 }, era.culture)
      const dd: District = { ...d, floors: rb.floors ?? d.floors, use: rb.use ?? d.use, density: rb.density ?? d.density, roof: rb.roof ?? d.roof }
      return { from: rb.from, to: rb.to, ctx: { ...ctx, d: dd, culture: c, pal: palOf(c, eraOf((rb.from + rb.to) / 2)) } }
    })() : undefined
    // (with no footprints loaded, nothing takes the houses' places: they stay)
    const out = districtHouses(ctx, [...through, ...mine], obstacles, ground, drng, owns, budget, mapped ? handover : undefined, mapped, later, renew, frontageBudget, laneIndex, sharedTakenLots)
    const connectedAutoStreets = ctx.culture === 'roman' || ctx.culture === 'byzantine'
    pushAll(streets, constrained && !connectedAutoStreets ? mine.filter(s => out.streetIds.has(s.id)) : mine)
    pushAll(solids, out.solids)
    pushAll(lots, out.lots)
    for (const l of out.lots) {
      lotIndex.add(l)
      const sk = sharedLotKey(l.c[0], l.c[1])
      const slist = sharedTakenLots.get(sk)
      if (slist) slist.push(l)
      else sharedTakenLots.set(sk, [l])
    }
    pushAll(propSpots, out.spots)
    pushAll(houseWalls, out.walls)
    pushAll(housePlants, out.plants)
    pushAll(smokeList, out.smoke)
    // the yards' trees: fruit trees in a northern garden, the era's trees in a big one (never inside paved streets or lanes!)
    for (const t of out.trees) {
      if (treeList.length >= MAX_TREES) break
      const p: V2 = [t.x, t.z]
      const hitsRoad =
        obstacles.at(p).some(o => (o.kind === 'street' || o.kind === 'landmark' || o.kind === 'building') && o.life.to > t.from && o.life.begun < t.to) ||
        laneIndex.at(p).some(o => o.life.to > t.from && o.life.begun < t.to)
      if (hitsRoad) continue
      const kind = t.fruit && biomeName !== 'desert' ? (biomeName === 'mediterranean' ? drng.pick(['olive', 'fig', 'citrus'] as const) : 'apple')
        : drng.pick(era.trees?.length ? era.trees : biome.trees)
      treeList.push({ kind, x: t.x, y: ground.height(t.x, t.z), z: t.z, s: t.s, r: drng() * Math.PI * 2, from: t.from, to: t.to })
    }
    for (let i = 0; i < out.lots.length; i++) lotDistrict.push(di)
    buildingCount += out.count
    districtAudit.push({
      id: d.id, use: d.use ?? 'residential', density: d.density ?? 0.85, area: effectiveArea(ctx), estimate: estimates.get(ctx) ?? 0,
      quota, placed: out.count, from: ctx.life.from, to: ctx.life.to, poly: ctx.poly,
    })
    // Urban ground is warm dirt, stone or paving. Green belongs to the named gardens and the small planted plots,
    // not to a universal meadow beneath the city; a building cap never changes the ground's material.
    const dens = d.density ?? 0.5
    const pavedPrecinct = (d.use === 'religious' || d.use === 'civic') && ['mesoamerican', 'andean', 'mesopotamian', 'egyptian', 'levantine'].includes(ctx.culture)
    const roman = ctx.culture === 'roman' || ctx.culture === 'byzantine'
    const groundColor = d.use === 'garden' || d.use === 'farmland' ? shade(biome.grass, 0.95)
      : pavedPrecinct || (roman && ['religious', 'civic', 'palace'].includes(d.use ?? '')) ? mix(ctx.pal.plaza, '#e8e2d4', 0.4)
      : roman && ['port', 'industrial'].includes(d.use ?? '') ? mix(ctx.pal.dirt, '#a89b88', 0.48)
      : roman && ['market', 'commercial'].includes(d.use ?? '') ? mix('#b79b73', ctx.pal.dirt, 0.20)
      : roman ? mix('#b5986f', ctx.pal.dirt, 0.16 + dens * 0.08)
      : ctx.culture === 'modern' || ctx.culture === 'future' || era.culture === 'modern' || era.culture === 'future' || w0 >= 1900 ? mix('#b4b0a6', ctx.pal.plaza, 0.35)
      : (ctx.culture === 'early_modern' || ctx.culture === 'industrial') && ['commercial', 'market', 'port', 'industrial'].includes(d.use ?? '') ? mix(ctx.pal.dirt, '#a39a8a', 0.82)
      : ctx.culture === 'early_modern' || ctx.culture === 'industrial' ? mix(ctx.pal.dirt, '#a9a090', 0.62)
      : ctx.culture === 'medieval' || ctx.culture === 'renaissance' ? mix('#b8a07c', ctx.pal.dirt, 0.34)
      : ctx.culture === 'east_asian' ? mix(ctx.pal.dirt, '#b6a27e', 0.25)
      : mix(ctx.pal.dirt, ctx.pal.plaza, dens >= 0.7 ? 0.35 : 0.18)
    const groundSurface = d.use === 'farmland' ? GroundSurface.Field
      : d.use === 'garden' ? GroundSurface.Garden
      : pavedPrecinct || (roman && ['religious', 'civic', 'palace'].includes(d.use ?? '')) ? GroundSurface.Flagstones
      : ['port', 'industrial'].includes(d.use ?? '') ? GroundSurface.Gravel
      : d.use === 'market' && !['modern', 'future'].includes(ctx.culture) ? GroundSurface.Cobbles
      : GroundSurface.Earth
    const groundLife = { begun: ctx.life.begun, from: ctx.life.begun, to: d.to ?? ALWAYS }
    const isSuburbBelt = d.id.startsWith('suburb-belt-')
    const sparseMeadowDistrict =
      ctx.culture === 'prehistoric' ||
      isSuburbBelt ||
      ((dens < 0.25 || (ctx.culture === 'medieval' && dens <= 0.62)) &&
        !['civic', 'religious', 'market', 'port'].includes(d.use ?? ''))
    if (sparseMeadowDistrict) {
      // Hilltop villages, intra-mural Roman suburban villa estates, and medieval quarters
      // sit on sunlit green meadow/garden slopes with warm earth/gravel courtyards around
      // actual houses & lanes (merging naturally in dense clusters without stamping a bare slab over ruins!).
      const padColor = isSuburbBelt ? mix('#d6c6a2', ctx.pal.plaza, 0.35) : ctx.culture === 'medieval' ? mix('#baa280', ctx.pal.dirt, 0.34) : mix('#b8915f', ctx.pal.dirt, 0.35)
      const padSurf = isSuburbBelt ? GroundSurface.Gravel : GroundSurface.Earth
      const padReach = ctx.culture === 'medieval' && dens > 0.42 ? 9.5 : isSuburbBelt ? 5.5 : 4.5
      const padStrength = ctx.culture === 'medieval' && dens > 0.42 ? 0.76 : isSuburbBelt ? 0.45 : 0.56
      for (const l of out.lots) {
        cover.coverDisc(l.c[0], l.c[1], Math.max(l.w, l.d) * (isSuburbBelt ? 0.95 : 1.15) + padReach, padColor, l.life, 2, padSurf, padStrength)
      }
      for (const st of mine) {
        if (st.pts.length >= 2) cover.coverLine(st.pts, Math.max(3.6, st.width * 0.95), padColor, st.life, 2, padSurf)
      }
    } else {
      cover.coverPoly(ctx.poly, groundColor, groundLife, 2, 0.07, groundSurface, {
        feather: ctx.mask ? 10 : 14,
        mask: ctx.mask,
      })
    }
    // courtyard and garden trees
    const trees = d.trees ?? (d.wealth ?? 0.4) * (ctx.culture === 'east_asian' ? 0.65 : 0.4)
    if (trees > 0.02) {
      const n = Math.min(1500, Math.round((effectiveArea(ctx) / 2500) * trees * (isSuburbBelt ? 11 : 8)))
      const kinds: TreeKind[] = isSuburbBelt ? ['stone_pine', 'cypress', 'olive', 'holm_oak'] : (era.trees?.length ? era.trees : biome.trees)
      const box = orientedBox(ctx.poly)
      for (let i = 0; i < n && treeList.length < MAX_TREES; i++) {
        const q = rotateV([drng.range(-box.L / 2, box.L / 2), drng.range(-box.W / 2, box.W / 2)], box.rot)
        const p: V2 = [box.c[0] + q[0], box.c[1] + q[1]]
        if (!pointInPolygon(p, ctx.poly) || !owns(p)) continue
        if (lotIndex.near(p).some(l => Math.abs(l.c[0] - p[0]) < l.w / 2 + 1.5 && Math.abs(l.c[1] - p[1]) < l.d / 2 + 1.5)) continue
        const end = obstacles.until([p], ctx.life)
        if (end === null) continue
        treeList.push({ kind: drng.pick(kinds), x: p[0], y: ground.height(p[0], p[1]), z: p[1], s: drng.range(isSuburbBelt ? 0.85 : 0.7, isSuburbBelt ? 1.25 : 1.05), r: drng() * Math.PI * 2, from: ctx.life.from, to: end })
      }
    }
  }

  // the real footprints' lots, each in the smallest district around it while both stand
  const districtIndex = new Map(districts.map((c, i) => [c.d.id, i]))
  for (const { lot, district } of lateLots) {
    let di = district !== undefined ? districtIndex.get(district) ?? -1 : -1
    if (di < 0) {
      let best = Infinity
      districts.forEach((c, k) => {
        if (c.area < best && c.life.begun < lot.life.to && c.life.to > lot.life.from && pointInPolygon(lot.c, c.poly)) { best = c.area; di = k }
      })
    }
    lots.push(lot)
    lotIndex.add(lot)
    lotDistrict.push(di)
    if (((lots.length * 2654435761) >>> 0) % 10 < 1) {
      const sy = ground.height(lot.c[0], lot.c[1]) + lot.floors * 3.3 + 0.6
      smokeList.push(lot.c[0] + lot.w * 0.2, sy, lot.c[1] + lot.d * 0.2, lot.life.from, lot.life.to)
    }
  }
  // sacred altar incense, pyramid braziers, bathhouse steam and skyscraper rooftop steam vents
  for (const st of sites) {
    const to = st.ruin ?? st.to
    const gy = ground.height(st.x, st.z)
    if (['temple', 'ziggurat', 'pyramid', 'altar', 'sanctuary'].includes(st.type) && ['roman', 'greek', 'byzantine', 'egyptian', 'levantine', 'mesopotamian', 'mesoamerican', 'east_asian'].includes(st.culture)) {
      const top = st.type === 'pyramid' || st.type === 'ziggurat'
      const ox = top ? 0 : Math.cos(st.rot) * (st.L * 0.36)
      const oz = top ? 0 : Math.sin(st.rot) * (st.L * 0.36)
      const sy = gy + (top ? st.H * 0.92 : 3.2)
      smokeList.push(st.x + ox, sy, st.z + oz, st.built, to)
      if (top) smokeList.push(st.x - Math.sin(st.rot) * 4, sy, st.z + Math.cos(st.rot) * 4, st.built, to)
    } else if (['baths', 'thermae', 'factory', 'station', 'skyscraper', 'palace'].includes(st.type)) {
      smokeList.push(st.x + st.L * 0.12, gy + st.H * 0.9, st.z - st.W * 0.12, st.built, to)
    }
  }

  // the chinampas of a lake city's farmland quarters (Tenochtitlan's margins)
  for (const ctx of districts) {
    if (ctx.d.use !== 'farmland' || ctx.culture !== 'mesoamerican' || !(ctx.life.begun < w1 && ctx.life.to > w0)) continue
    const own = owner(ctx)
    const ch = chinampas(ctx.poly, ctx.angle, { begun: ctx.life.begun, from: ctx.life.from, to: ctx.d.ruin ?? ctx.life.to }, ground, obstacles, lotIndex, ctx.d.id, own)
    pushAll(solids, ch.solids)
    pushAll(propSpots, ch.spots)
    for (const t of ch.trees) if (treeList.length < MAX_TREES) treeList.push(t)
  }

  // the open ground among the houses: kitchen gardens, orchards, work yards, wharves, car parks (gaps.ts)
  const gaps = fillGaps({
    lots, lotCulture: i => districts[lotDistrict[i]]?.culture ?? era.culture, lotUse: i => districts[lotDistrict[i]]?.d.use ?? 'residential',
    obstacles, laneIndex, ground, waters, radius, seed, w0, w1, biome: biomeName, eraTrees: era.trees?.length ? era.trees : biome.trees,
  })
  pushAll(solids, gaps.solids)
  pushAll(propSpots, gaps.spots)
  for (const t of gaps.trees) {
    if (treeList.length >= MAX_TREES) break
    const p: V2 = [t.x, t.z]
    if (
      obstacles.at(p).some(o => (o.kind === 'street' || o.kind === 'landmark' || o.kind === 'building') && o.life.to > t.from && o.life.begun < t.to) ||
      laneIndex.at(p).some(o => o.life.to > t.from && o.life.begun < t.to)
    ) continue
    treeList.push(t)
  }

  // plane trees round the agoras and the gymnasia (Kimon planted the Agora's, Plutarch says; the Academy and the Lyceum
  // were groves), and round the squares of the 19th-century city
  for (const s of sites) {
    const greek = (s.type === 'agora' || s.type === 'gymnasium') && ['greek', 'roman', 'byzantine', 'egyptian', 'levantine'].includes(s.culture)
    const planted = s.type === 'plaza' && (s.culture === 'industrial' || s.culture === 'modern' || s.culture === 'future')
    if (!greek && !planted) continue
    const along: V2 = [Math.cos(s.rot), Math.sin(s.rot)], across: V2 = [-along[1], along[0]]
    const tr = rngFor(`sq-trees:${s.id}`)
    for (const side of [-1, 1]) {
      for (let u = -s.L / 2 + 6; u <= s.L / 2 - 6 && treeList.length < MAX_TREES; u += 9) {
        if (greek && tr.chance(0.25)) continue
        const v = side * (s.W / 2 - 4)
        const p: V2 = [s.x + along[0] * u + across[0] * v, s.z + along[1] * u + across[1] * v]
        treeList.push({ kind: greek ? 'plane' : (era.trees?.[0] ?? 'plane'), x: p[0], y: ground.height(p[0], p[1]), z: p[1], s: tr.range(0.85, 1.1), r: tr() * 6.28, from: s.built, to: s.to })
      }
    }
  }

  // Clip surfaces and the walking network against the complete dated obstacle footprints, not just their center points.
  // A documented street keeps its course through what it historically passed: under arches and aqueducts, onto
  // bridges, across open squares and through gardens (walls already open at their gates); generated lanes avoid them.
  const landmarkType = new Map((plan.landmarks ?? []).map(lm => [lm.id, lm.type]))
  const clearedStreets = clearStreets(streets, obstacles, [w0, w1], (o, s) =>
    !s.auto && (o.kind === 'green' || (o.kind === 'landmark' && STREET_PASSES.has(landmarkType.get(o.id) ?? 'building'))))
  // Prune tiny detached auto-generated street stubs left stranded on monument aprons after obstacle clipping
  // (never drop documented historical streets `!s.auto`, which must stay continuous through arches & gates)
  streets.length = 0
  for (const s of clearedStreets) {
    if (s.auto && polylineLength(s.pts) < 7.0) continue
    streets.push(s)
  }

  // Helper: detect whether a point sits on a paved monument precinct/apron (suppresses stray chopped footways & orphan auto-street slivers)
  const NON_APRON_TYPES = new Set(['aqueduct', 'bridge', 'mole', 'stoa', 'wall', 'gate', 'triumphal_arch', 'arch', 'shrine', 'altar', 'column', 'obelisk', 'fountain'])
  const monumentAprons = sites
    .filter(st => !NON_APRON_TYPES.has(st.type) && Math.max(st.L, st.W) >= 35)
    .map(st => ({ x: st.x, z: st.z, hL: st.L / 2 + 40, hW: st.W / 2 + 40, cos: Math.cos(st.rot), sin: Math.sin(st.rot), from: st.built, to: st.to }))
  const hasNearbyLot = (p: V2, life: Life, margin = 13) => {
    const f0 = Math.max(life.from, w0), t0 = Math.min(life.to, w1)
    if (t0 <= f0) return false
    const seen = new Set<Lot>()
    for (const ox of [-margin, margin]) for (const oz of [-margin, margin]) {
      for (const l of lotIndex.near([p[0] + ox, p[1] + oz])) {
        if (seen.has(l)) continue
        seen.add(l)
        if (l.life.from >= t0 || l.life.to <= f0) continue
        const dx = p[0] - l.c[0], dz = p[1] - l.c[1]
        const c = Math.cos(l.rot), s = Math.sin(l.rot)
        const u = dx * c + dz * s, v = -dx * s + dz * c
        if (Math.abs(u) <= l.w / 2 + margin && Math.abs(v) <= l.d / 2 + margin) return true
      }
    }
    return false
  }
  const onMonumentApron = (p: V2, life?: Life) => {
    if (monumentGround.has(monumentCell(Math.floor(p[0] / MONUMENT_CELL), Math.floor(p[1] / MONUMENT_CELL)))) return true
    const f0 = life ? Math.max(life.from, w0) : w0
    const t0 = life ? Math.min(life.to, w1) : w1
    if (t0 <= f0) return false
    for (const st of monumentAprons) {
      if (st.from >= t0 || st.to <= f0) continue
      const dx = p[0] - st.x, dz = p[1] - st.z
      if (Math.abs(dx) > st.hL + st.hW || Math.abs(dz) > st.hL + st.hW) continue
      const u = dx * st.cos + dz * st.sin
      const v = -dx * st.sin + dz * st.cos
      if (Math.abs(u) <= st.hL && Math.abs(v) <= st.hW) return true
    }
    return false
  }

  // Rome's raised stone footways run along its lanes as well as its avenues; the later city's wider flagged sidewalks
  // follow the main streets (London's Westminster Paving Act of 1762, Paris's from the 1820s, New York's).
  const footwayWidth = (s: (typeof streets)[number]): number => {
    const romanFootways = ['roman', 'byzantine'].includes(era.culture) && w0 < 700 && s.width >= 4.5
    const footways = s.surface !== 'dirt' && s.surface !== 'gravel' && (romanFootways || (s.width >= 9
      && (['industrial', 'modern', 'future'].includes(era.culture) || (era.culture === 'early_modern' && w1 > 1765))))
    return footways ? Math.min(romanFootways ? 1.6 : 3.2, s.width * (romanFootways ? 0.2 : 0.18)) : 0
  }
  // Every street's carriageway by 16 m cell: a footway stops where it would cross another street. (The kerb stones of
  // one lane lay straight across the next at every junction: the footways were cleared of everything but streets.)
  const CARRIAGE_CELL = 16
  const carriageCells = new Map<string, { a: V2; b: V2; half: number; fw: number; street: number; life: Life }[]>()
  streets.forEach((s, street) => {
    const fw = footwayWidth(s), half = s.width / 2 - fw
    const rs = resampleWithNormals(s.pts, 8)
    for (let i = 1; i < rs.length; i++) {
      const a = rs[i - 1].p, b = rs[i].p, reach = s.width / 2
      const seg = { a, b, half, fw, street, life: s.life }
      for (let cx = Math.floor((Math.min(a[0], b[0]) - reach) / CARRIAGE_CELL); cx <= Math.floor((Math.max(a[0], b[0]) + reach) / CARRIAGE_CELL); cx++) {
        for (let cz = Math.floor((Math.min(a[1], b[1]) - reach) / CARRIAGE_CELL); cz <= Math.floor((Math.max(a[1], b[1]) + reach) / CARRIAGE_CELL); cz++) {
          const key = `${cx},${cz}`
          const list = carriageCells.get(key)
          if (list) list.push(seg)
          else carriageCells.set(key, [seg])
        }
      }
    }
  })
  /** Would a footway of street `self`, `width` wide and centred on p, lie on another street's carriageway? Where two
   * footways meet at a corner the earlier street's runs through and the later one's stops against it. */
  const onOtherCarriageway = (p: V2, self: number, life: Life, width: number): boolean => {
    const list = carriageCells.get(`${Math.floor(p[0] / CARRIAGE_CELL)},${Math.floor(p[1] / CARRIAGE_CELL)}`)
    if (!list) return false
    for (const seg of list) {
      if (seg.street === self || seg.life.to <= life.from || seg.life.begun >= life.to) continue
      const dx = seg.b[0] - seg.a[0], dz = seg.b[1] - seg.a[1]
      const l2 = dx * dx + dz * dz
      const t = l2 > 0 ? Math.max(0, Math.min(1, ((p[0] - seg.a[0]) * dx + (p[1] - seg.a[1]) * dz) / l2)) : 0
      const qx = seg.a[0] + dx * t - p[0], qz = seg.a[1] + dz * t - p[1]
      // (half a sampling step and the slab's corner at an oblique crossing: 0.4 m more than the bare widths)
      const reach = seg.half + (seg.street < self ? seg.fw : 0) + width * 0.5 + 0.4
      if (qx * qx + qz * qz < reach * reach) return true
    }
    return false
  }

  // street surfaces, with their years; avenues with trees get them
  let streetLen = 0
  for (let streetIx = 0; streetIx < streets.length; streetIx++) {
    const s = streets[streetIx]
    const sLen = polylineLength(s.pts)
    streetLen += sLen
    // Detached short auto-generated street stubs with no houses along them are clipping artifacts: skip paving them
    if (s.auto && sLen < 18 && !s.pts.some(pt => hasNearbyLot(pt, s.life, 14))) continue
    const pal = eraPal
    // (Apollo's tans and warm greys, never a neutral grey: asphalt a blue slate, Rome's basalt a warm dark grey, setts a
    // grey-tan, earth and gravel a pale tan)
    const color = s.surface === 'asphalt' ? '#55636a' : s.surface === 'basalt' ? '#786b63' : s.surface === 'cobble' ? '#a7957f' : s.surface === 'dirt' || s.surface === 'gravel' ? '#d2b591' : s.major ? pal.streetMajor : pal.streetMinor
    const rs = resampleWithNormals(s.pts, 8)
    const fw = footwayWidth(s)
    for (let i = 1; i < rs.length; i++) {
      const a = rs[i - 1], b = rs[i]
      const segMid: V2 = [(a.p[0] + b.p[0]) / 2, (a.p[1] + b.p[1]) / 2]
      // Auto-generated filler street segments inside a monument apron (e.g. Colosseum / Baths of Agrippa) with no fronting houses stay clean travertine
      const apronNoHouse = onMonumentApron(segMid, s.life) && !hasNearbyLot(segMid, s.life, 13)
      if (s.auto && apronNoHouse) continue
      const q: V2[] = [add(a.p, scale(a.n, s.width / 2 - fw)), add(b.p, scale(b.n, s.width / 2 - fw)), add(b.p, scale(b.n, -s.width / 2 + fw)), add(a.p, scale(a.n, -s.width / 2 + fw))]
      flatQuads.push({ pts: q, c: color, life: s.life, paving: SURFACE_PAVING[s.surface ?? ''] ?? (s.major ? PAVING.marble : PAVING.earth) })
      // The carriageway is drawn by its own quad and is not painted on the land under it. The land's grid (a vertex
      // every 6 to 20 m) cannot hold a road's edge: a road's colour and paving on the few vertices that fall inside it
      // showed as dark teeth and stray patches of paving stones along every road (art review 2026-12-03). The ground
      // of a built-up quarter is painted by the quarter, and a lane's worn earth by its houses' pads.
      if (fw && !apronNoHouse) for (const side of [1, -1]) {
        const m0 = add(a.p, scale(a.n, side * (s.width / 2 - fw / 2))), m1 = add(b.p, scale(b.n, side * (s.width / 2 - fw / 2)))
        const life = era.culture === 'early_modern' ? { begun: Math.max(s.life.begun, 1765), from: Math.max(s.life.from, 1766), to: s.life.to } : s.life
        const parts = clearLine(obstacles, [m0, m1], fw + 0.2, life, o => o.kind === 'street' || o.id.startsWith('lm-box:') || o.life.to <= w0 || o.life.begun >= w1)
        for (const part of parts) for (let j = 1; j < part.pts.length; j++) {
          const p0 = part.pts[j - 1], p1 = part.pts[j]
          const mid: V2 = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2], len = dist(p0, p1)
          if (len < 3.5 || (onMonumentApron(mid, part.life) && !hasNearbyLot(mid, part.life, 13))) continue
          // kept in runs between the streets it meets (sampled every 0.8 m): whole when it meets none
          const rot = Math.atan2(p1[1] - p0[1], p1[0] - p0[0])
          const steps = Math.max(1, Math.ceil(len / 0.8))
          let runFrom = -1
          for (let k = 0; k <= steps; k++) {
            const t = (k + 0.5) / steps
            const keep = k < steps && !onOtherCarriageway([p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t], streetIx, part.life, fw)
            if (keep) {
              if (runFrom < 0) runFrom = k
              continue
            }
            if (runFrom < 0) continue
            const whole = runFrom === 0 && k === steps
            const t0 = runFrom / steps, t1 = k / steps
            runFrom = -1
            const runLen = whole ? len : (t1 - t0) * len
            if (runLen < 1.1) continue
            const c: V2 = whole ? mid : [p0[0] + (p1[0] - p0[0]) * (t0 + t1) / 2, p0[1] + (p1[1] - p0[1]) * (t0 + t1) / 2]
            const gy = ground.height(c[0], c[1])
            solids.push({ t: 'box', x: c[0], y: gy, z: c[1], w: runLen, d: fw, h: 0.32, rot, c: '#c8b9a2', top: { k: SURF.paving, s: PAVING.marble, a: 0.9 }, life: part.life, g: gy, detail: true })
          }
        }
      }
    }
    if (s.trees) {
      const trng = rngFor(`st:${s.id}`)
      for (const r of resample(s.pts, 14)) {
        for (const side of [1, -1]) {
          if (treeList.length >= MAX_TREES) break
          const p: V2 = [r.p[0] - r.dir[1] * side * (s.width / 2 - 1.5), r.p[1] + r.dir[0] * side * (s.width / 2 - 1.5)]
          const end = obstacles.until([p], s.life, o => o.kind === 'street')
          if (end === null) continue
          treeList.push({ kind: trng.pick(era.trees?.length ? era.trees : ['plane']), x: p[0], y: ground.height(p[0], p[1]), z: p[1], s: trng.range(0.9, 1.1), r: trng() * 6.28, from: s.life.from, to: end })
        }
      }
    }
  }

  // --- extramural settlements, continuing consular highways & regional bridges (isolated RNG!) --------
  const builtUp = districts.map(d => ({ poly: d.poly, life: { ...d.life, to: d.d.to ?? ALWAYS } }))
  const activeBuiltBoxes = builtUp
    .filter(b => b.life.to > w0 && b.life.begun < w1)
    .map(b => ({ poly: b.poly, box: boxOf(b.poly) }))
  const isUrbanPoint = (p: V2) => {
    if (monumentGround.has(monumentCell(Math.floor(p[0] / MONUMENT_CELL), Math.floor(p[1] / MONUMENT_CELL)))) return true
    for (let i = 0; i < activeBuiltBoxes.length; i++) {
      const b = activeBuiltBoxes[i]
      if (p[0] < b.box[0] || p[0] > b.box[2] || p[1] < b.box[1] || p[1] > b.box[3]) continue
      if (pointInPolygon(p, b.poly)) return true
    }
    return false
  }
  const extramural = buildExtramuralFeatures({
    ctx: campagna,
    ground,
    obstacles,
    isUrban: isUrbanPoint,
    wetAt,
    paintYard: (poly, hex, life, priority, surface) => cover.coverPoly(poly, hex, life, priority, 0, surface as GroundSurface),
    paintDisc: (x, z, r, hex, life, priority, surface, strength) => cover.coverDisc(x, z, r, hex, life, priority, surface as GroundSurface, strength),
    extent,
    window: [w0, w1],
    era,
    seed,
    surfaces: {
      earth: GroundSurface.Earth,
      gravel: GroundSurface.Gravel,
      basalt: GroundSurface.Basalt,
      cobbles: GroundSurface.Cobbles,
      garden: GroundSurface.Garden,
      field: GroundSurface.Field,
    },
    pavings: { basalt: PAVING.basalt, cobbles: PAVING.cobbles, earth: PAVING.earth },
  })
  pushAll(solids, extramural.solids)
  for (const es of extramural.solids) {
    const [ex, ez] = solidCenter(es)
    const isBridgeDeck = wetAt([ex, ez]) && (es.top?.k === SURF.paving || es.surf?.k === SURF.paving)
    walkBuilder.addSolids([es], isBridgeDeck ? 'bridge' : 'building', es.g ?? ground.height(ex, ez), es.life)
  }
  for (const rq of extramural.roadQuads) flatQuads.push({ ...rq, regional: true })
  pushAll(treeList, extramural.trees)

  // --- the countryside of the era, to the edge of the detailed land ---------------------------------
  // Reserve a guaranteed countryside forest/grove tree budget so urban parks never starve outer woodlands
  const land = countryside({
    ground, cover, obstacles, biome, era, campagna, builtUp, rivers, extent, window: [w0, w1], rng,
    maxTrees: Math.max(46000, MAX_TREES - treeList.length),
    // no fields, crop rows or field walls among the monuments (the Forum had been laid out as pasture with haystacks)
    civic: p => monumentGround.has(monumentCell(Math.floor(p[0] / MONUMENT_CELL), Math.floor(p[1] / MONUMENT_CELL))),
  })
  pushAll(treeList, land.trees)
  pushAll(solids, land.solids)

  // Enrich the Urban Atlas with all finalized cleared streets, piazzas, park glades, and monument forecourts.
  enrichAtlasStreetsAndClearings(urbanAtlas, streets, sites, w0, w1)

  // Build strictly built-fabric-anchored, greenery-free, architecturally aligned urban context spots driven by
  // the time-evolving Urban Atlas. Zero spillover into parks/horti/groves/cemeteries and zero generic fill in
  // unbuilt meadows: every spot must anchor to a standing house lot, non-park monument apron, or city gate.
  const urbanContexts: UrbanContextSpot[] = []
  const clearingCandidates: { p: V2; axis: number; propPolicy: PropPolicy; zone?: CityUrbanAtlas['zones'][number]; isCrossroads?: boolean }[] = []
  if (['roman', 'byzantine', 'greek', 'medieval'].includes(era.culture)) {
    const midYear = Math.round((w0 + w1) / 2)
    // Open ceremonial piazzas, arenas & imperial fora whose central open floors are intentional design
    const openCeremonialCenters = sites
      .filter(st => ['forum', 'plaza', 'circus', 'stadium', 'amphitheater', 'theater'].includes(st.type) && Math.max(st.L, st.W) >= 36)
      .map(st => ({ x: st.x, z: st.z, hL: st.L * 0.44, hW: st.W * 0.44, cos: Math.cos(st.rot), sin: Math.sin(st.rot) }))
    // Non-park built landmarks whose paved stone aprons host contextual civic, market, port, or military life
    const NON_APRON_ANCHOR = new Set(['mausoleum', 'tomb', 'pyramid', 'bridge', 'aqueduct', 'wall', 'mole', 'hut', 'stairs', 'column', 'obelisk', 'statue', 'shrine', 'altar', 'fountain'])
    const anchorSites = sites
      .filter(st => !NON_APRON_ANCHOR.has(st.type) && Math.max(st.L, st.W) >= 16)
      .map(st => ({
        st,
        hL: st.L * 0.5,
        hW: st.W * 0.5,
        cos: Math.cos(st.rot),
        sin: Math.sin(st.rot),
        reach: Math.max(st.L, st.W) * 0.5 + 36,
      }))
    // Fast spatial bucket over streets for O(1) street tangent alignment & crossroads detection
    const ST_CELL = 40
    const stGrid = new Map<string, { a: V2; b: V2; dir: V2; major: boolean }[]>()
    for (const st of streets) {
      if (st.width < 3.5 || st.pts.length < 2) continue
      for (let i = 1; i < st.pts.length; i++) {
        const a = st.pts[i - 1], b = st.pts[i]
        const len = dist(a, b)
        if (len < 1) continue
        const seg = { a, b, dir: [(b[0] - a[0]) / len, (b[1] - a[1]) / len] as V2, major: st.major }
        const i0 = Math.floor((Math.min(a[0], b[0]) - 20) / ST_CELL), i1 = Math.floor((Math.max(a[0], b[0]) + 20) / ST_CELL)
        const j0 = Math.floor((Math.min(a[1], b[1]) - 20) / ST_CELL), j1 = Math.floor((Math.max(a[1], b[1]) + 20) / ST_CELL)
        for (let ci = i0; ci <= i1; ci++) for (let cj = j0; cj <= j1; cj++) {
          const k = `${ci},${cj}`
          let arr = stGrid.get(k)
          if (!arr) stGrid.set(k, (arr = []))
          arr.push(seg)
        }
      }
    }
    const nearestStreetAxis = (p: V2): { dist: number; axis: number; nearTwo: boolean } => {
      const list = stGrid.get(`${Math.floor(p[0] / ST_CELL)},${Math.floor(p[1] / ST_CELL)}`)
      if (!list) return { dist: Infinity, axis: 0, nearTwo: false }
      let bestD = Infinity, bestAxis = 0, closeCount = 0
      for (const seg of list) {
        const d = distToSegment(p, seg.a, seg.b)
        if (d < 16) closeCount++
        if (d < bestD) { bestD = d; bestAxis = Math.atan2(-seg.dir[1], seg.dir[0]) }
      }
      return { dist: bestD, axis: bestAxis, nearTwo: closeCount >= 2 }
    }
    const greenPolys = activeGreenery.map(g => ({ pts: g.pts, box: boxOf(g.pts) }))
    const inProtectedGreenery = (p: V2): boolean => {
      for (const g of greenPolys) {
        if (p[0] < g.box[0] - 8 || p[0] > g.box[2] + 8 || p[1] < g.box[1] - 8 || p[1] > g.box[3] + 8) continue
        if (pointInPolygon(p, g.pts)) return true
        for (let i = 0; i < g.pts.length; i++) {
          if (distToSegment(p, g.pts[i], g.pts[(i + 1) % g.pts.length]) < 7.5) return true
        }
      }
      return obstacles.at(p).some(o => o.kind === 'green' && o.life.begun < w1 && o.life.to > w0)
    }
    const GAP_CELL = 15
    const maxR = Math.min(radius * 1.15, 2300)
    const GN = Math.ceil(maxR / GAP_CELL)
    for (let gi = -GN; gi < GN; gi++) {
      for (let gj = -GN; gj < GN; gj++) {
        const p: V2 = [(gi + 0.5) * GAP_CELL, (gj + 0.5) * GAP_CELL]
        if (Math.hypot(p[0], p[1]) > maxR) continue
        if (ground.wet(p[0], p[1]) || ground.slope(p[0], p[1]) > 0.30) continue
        // 1. STRICTLY protect all parks, imperial horti, sacred groves, mausoleum lawns & cemeteries!
        if (inProtectedGreenery(p)) continue
        // 2. Keep intentional open ceremonial piazza/forum/arena floors legible
        let inCeremonial = false
        for (const oc of openCeremonialCenters) {
          const dx = p[0] - oc.x, dz = p[1] - oc.z
          if (Math.abs(dx) > oc.hL + oc.hW || Math.abs(dz) > oc.hL + oc.hW) continue
          const u = dx * oc.cos + dz * oc.sin
          const v = -dx * oc.sin + dz * oc.cos
          if (Math.abs(u) <= oc.hL && Math.abs(v) <= oc.hW) { inCeremonial = true; break }
        }
        if (inCeremonial) continue

        // 3. Require genuine anchoring to built urban fabric (STRICTLY OUTSIDE standing lots & solid monuments!)
        let nearestLot: Lot | undefined
        let nearestLotEdge = Infinity
        let insideLot = false
        for (const l of lotIndex.near(p)) {
          if (l.life.from >= w1 || l.life.to <= w0) continue
          const dx = p[0] - l.c[0], dz = p[1] - l.c[1]
          const c = Math.cos(l.rot), s = Math.sin(l.rot)
          const u = Math.abs(dx * c + dz * s) - l.w * 0.5
          const v = Math.abs(-dx * s + dz * c) - l.d * 0.5
          if (u < 1.6 && v < 1.6) { insideLot = true; break }
          const edgeD = Math.hypot(Math.max(0, u), Math.max(0, v))
          if (edgeD < nearestLotEdge) { nearestLotEdge = edgeD; nearestLot = l }
        }
        if (insideLot) continue
        let nearestSite: (typeof anchorSites)[number] | undefined
        let nearestSiteEdge = Infinity
        let insideSite = false
        for (const as of anchorSites) {
          const dx = p[0] - as.st.x, dz = p[1] - as.st.z
          if (Math.abs(dx) > as.reach || Math.abs(dz) > as.reach) continue
          const u = Math.abs(dx * as.cos + dz * as.sin) - as.hL
          const v = Math.abs(-dx * as.sin + dz * as.cos) - as.hW
          if (u < 1.0 && v < 1.0 && !['forum', 'plaza', 'market', 'portico'].includes(as.st.type)) {
            insideSite = true
            break
          }
          const edgeD = Math.hypot(Math.max(0, u), Math.max(0, v))
          if (edgeD < nearestSiteEdge) { nearestSiteEdge = edgeD; nearestSite = as }
        }
        if (insideSite) continue
        const nearGate = gateNodes.find(g => dist(p, g.p) < 38)
        const anchoredToLot = nearestLot !== undefined && nearestLotEdge >= 1.6 && nearestLotEdge <= 14.5
        const anchoredToSite = nearestSite !== undefined && nearestSiteEdge <= 32.0
        if (!anchoredToLot && !anchoredToSite && !nearGate) continue

        // 4. Resolve Urban Atlas zone, time-duration phase & prop policy
        const res = resolveAtlasAt(urbanAtlas, p[0], p[1], midYear)
        if (res.isProtectedGreen || isGreenPolicy(res.propPolicy)) continue
        const stInfo = nearestStreetAxis(p)
        const axis = stInfo.dist < 14
          ? stInfo.axis
          : anchoredToSite && nearestSiteEdge < nearestLotEdge
            ? -nearestSite!.st.rot
            : nearestLot
              ? -nearestLot.rot
              : 0

        let policy: PropPolicy = res.propPolicy
        if (nearGate) {
          policy = 'military_castra'
        } else if (anchoredToSite && !anchoredToLot) {
          const stType = nearestSite!.st.type
          if (stType === 'barracks' || nearestSite!.st.id === 'a3-ludus-magnus') policy = 'military_castra'
          else if (stType === 'harbor' || stType === 'dock' || stType === 'warehouse') policy = 'port_marble_cargo'
          else if (stType === 'market') policy = policy.startsWith('market_') ? policy : 'market_general'
          else if (['temple', 'round_temple', 'forum', 'palace', 'baths', 'theater', 'odeon', 'nymphaeum'].includes(stType)) {
            policy = 'ceremonial_plaza'
          } else if (['basilica', 'portico', 'building', 'triumphal_arch', 'amphitheater', 'plaza'].includes(stType)) {
            policy = policy === 'market_fish' ? 'market_fish' : 'forum_approach'
          }
        }
        const ph = res.zone ? activePhaseAt(res.zone.phases, midYear) : undefined
        const life: Life = ph
          ? { begun: Math.max(w0 - 1, ph.from), from: Math.max(w0 - 1, ph.from), to: Math.min(w1 + 1, ph.to) }
          : { begun: w0 - 1, from: w0 - 1, to: w1 + 1 }
        if (life.to <= life.from) continue
        urbanContexts.push({
          p,
          policy,
          axis,
          trade: nearestLot?.trade,
          life,
          tight: nearestLotEdge < 6.5,
          zoneId: res.zone?.id,
        })
        clearingCandidates.push({ p, axis, propPolicy: policy, zone: res.zone, isCrossroads: stInfo.nearTwo })
      }
    }
    registerUrbanClearings(urbanAtlas, clearingCandidates, w0, w1)
  }

  // Fast O(1) rotated-box standing-lot blocker with precomputed cos/sin on a fine 20 m grid
  const lotBlockGrid = new Map<number, { x: number; z: number; c: number; s: number; hw: number; hd: number; begun: number; to: number }[]>()
  const LB_CELL = 20
  const lbKey = (i: number, j: number) => (i + 32768) * 65536 + (j + 32768)
  for (let li = 0; li < lots.length; li++) {
    const l = lots[li]
    if (l.life.to <= w0 || l.life.begun >= w1) continue
    const entry = {
      x: l.c[0], z: l.c[1], c: Math.cos(l.rot), s: Math.sin(l.rot),
      hw: l.w * 0.5 + 0.18, hd: l.d * 0.5 + 0.18, begun: l.life.begun, to: l.life.to,
    }
    const r = Math.hypot(entry.hw, entry.hd)
    for (let cx = Math.floor((entry.x - r) / LB_CELL); cx <= Math.floor((entry.x + r) / LB_CELL); cx++) {
      for (let cz = Math.floor((entry.z - r) / LB_CELL); cz <= Math.floor((entry.z + r) / LB_CELL); cz++) {
        const k = lbKey(cx, cz), arr = lotBlockGrid.get(k)
        if (arr) arr.push(entry); else lotBlockGrid.set(k, [entry])
      }
    }
  }
  const lotBlocks = (samples: V2[], life: Life): boolean => {
    for (let si = 0; si < samples.length; si++) {
      const q = samples[si]
      const arr = lotBlockGrid.get(lbKey(Math.floor(q[0] / LB_CELL), Math.floor(q[1] / LB_CELL)))
      if (!arr) continue
      for (let li = 0; li < arr.length; li++) {
        const l = arr[li]
        if (l.to <= life.from || l.begun >= life.to) continue
        const dx = q[0] - l.x, dz = q[1] - l.z
        if (Math.abs(dx * l.c + dz * l.s) < l.hw && Math.abs(-dx * l.s + dz * l.c) < l.hd) return true
      }
    }
    return false
  }
  // Build ground mesh + pre-prop architectural WalkSurfaceIndex so props placed inside monument
  // courtyards and aprons (Saepta Julia, Forum Romanum, Imperial Fora) never clip interior balustrades,
  // columns, reflecting pools, or colonnade walls.
  const groundData = groundMesh(cover)
  const archWalkSurface = createWalkSurfaceIndex({
    data: walkBuilder.build(),
    lifeTable: lifeTable.done(),
    ground: groundData,
    groundRelief: {},
    chunkSize: CHUNK,
    wetAt,
  })
  // --- the props: boats, traffic, lamps, stalls, goods, washing ----------------------------------------
  const propList = placeProps({
    culture: era.culture, region: regionOf(plan.center), w0, w1, radius, seed, ground, obstacles, seaLevel, waters, streets, lots,
    lotBlocks,
    walkSurface: archWalkSurface,
    lotCulture: i => districts[lotDistrict[i]]?.culture ?? era.culture,
    lotUse: i => districts[lotDistrict[i]]?.d.use ?? 'residential',
    squares: sites.map(s => ({ id: s.id, type: s.type, name: s.name, culture: s.culture, c: [s.x, s.z] as V2, L: s.L, W: s.W, rot: s.rot, life: { begun: s.from, from: s.built, to: s.ruin ?? s.to }, jetty: s.jetty,
      slabTop: siteSlabTop.get(s.id),
      quay: s.type === 'harbor' || s.type === 'dock' ? tinyGladeArtDB.getQuayPlan(s.id, s.L, s.W, s.H) ?? undefined : undefined })),
    gates: gateNodes.map(g => ({ p: g.p, life: g.life })),
    parks: activeGreenery.map(({ g, pts, life }) => ({ id: g.id, name: g.name, pts, life, kind: g.kind })),
    spots: propSpots,
    monumentSpots,
    urbanContexts,
    lines: placedLandmarks.filter(x => x.line && inWindow(x.lm)).map(x => ({ type: x.lm.type, pts: x.line!, width: x.lm.width_m ?? 8, life: { ...lifeOf(x.lm), to: x.lm.to ?? ALWAYS } })),
    parcels: land.parcels, lifeAt: land.lifeAt, biome: biomeName, extent,
    plantTree: (fruit, x, z, s, life) => {
      if (treeList.length >= MAX_TREES + 4000) return
      const kind: TreeKind = fruit ? (biomeName === 'mediterranean' ? (x * 7 + z * 3) % 3 < 1 ? 'olive' : (x + z) % 2 < 1 ? 'fig' : 'citrus' : biomeName === 'subtropical' || biomeName === 'continental' && era.culture === 'east_asian' ? 'mulberry' : 'apple')
        : (era.trees?.length ? era.trees : biome.trees)[Math.abs(Math.floor(x * 13 + z * 7)) % (era.trees?.length ? era.trees : biome.trees).length]
      treeList.push({ kind, x, y: ground.height(x, z), z, s, r: (x * 0.37 + z * 0.11) % 6.28, from: life.from, to: life.to })
    },
  })
  // the planting at the houses' wall feet and in their light courts (its own seed: the other props stay as they were)
  pushAll(propList, placeUrbanPlanting({
    houses: houseWalls, ground, obstacles, seed, w0, w1,
    plantTree: (x, z, s, life) => {
      if (treeList.length >= MAX_TREES + 8000) return
      treeList.push({ kind: biomeName === 'mediterranean' ? 'fig' : 'apple', x, y: ground.height(x, z), z, s, r: (x * 0.37 + z * 0.11) % 6.28, from: life.from, to: life.to })
    },
  }))
  // the plants the houses' blueprints asked for (window boxes, terrace pots and pergolas, court laurels)
  for (const p of housePlants) {
    const from = Math.max(p.life.from, w0 - 1), to = Math.min(p.life.to, w1 + 1)
    if (to > from) {
      // Clamp ground-anchored wall-ivy against sloped Seven-Hills terrain so uphill walls never bury vines underground!
      const py = p.kind === 'wall-ivy' ? Math.max(p.y, ground.height(p.x, p.z) - 0.12) : p.y
      propList.push({ kind: p.kind, x: p.x, y: py, z: p.z, s: p.s, r: p.r, from, to })
    }
  }
  // Export exact real exterior wall faces of houses (skipping party walls!) for true 3D Villa Rustica climbing ivy
  const houseCellSize = 24
  const houseGrid = new Map<string, number[]>()
  houseWalls.forEach((h, idx) => {
    const reach = Math.max(h.f - h.b, h.r - h.l) + 2
    for (let gx = Math.floor((h.c[0] - reach) / houseCellSize); gx <= Math.floor((h.c[0] + reach) / houseCellSize); gx++) {
      for (let gz = Math.floor((h.c[1] - reach) / houseCellSize); gz <= Math.floor((h.c[1] + reach) / houseCellSize); gz++) {
        const key = `${gx},${gz}`
        let arr = houseGrid.get(key)
        if (!arr) houseGrid.set(key, (arr = []))
        arr.push(idx)
      }
    }
  })
  const houseCovered = (px: number, pz: number, life: Life, skip: number) => {
    const arr = houseGrid.get(`${Math.floor(px / houseCellSize)},${Math.floor(pz / houseCellSize)}`)
    if (!arr) return false
    for (const j of arr) {
      if (j === skip) continue
      const o = houseWalls[j]
      if (o.life.to <= life.from || o.life.from >= life.to) continue
      const dx = px - o.c[0], dz = pz - o.c[1]
      const pf = dx * o.front[0] + dz * o.front[1]
      const pa = dx * Math.cos(o.rot) + dz * Math.sin(o.rot)
      if (pf < o.f + 0.35 && pf > o.b - 0.35 && pa > o.l - 0.35 && pa < o.r + 0.35) return true
    }
    return false
  }
  houseWalls.forEach((h, idx) => {
    const from = Math.max(h.life.from, w0 - 1), to = Math.min(h.life.to, w1 + 1)
    if (to <= from) return
    const ax = Math.cos(h.rot), az = Math.sin(h.rot)
    const fr = h.front
    const midA = (h.l + h.r) * 0.5, midF = (h.f + h.b) * 0.5
    const wFront = Math.max(0, h.r - h.l), wSide = Math.max(0, h.f - h.b)
    const wallH = 5.4 + Math.min(4.6, (1 - h.wealth * 0.25) * 2.8 + h.density * 2.2)
    const faces: [number, number, number, number, number, number][] = [
      // Front street wall (corner-biased ivy so shop doors stay open)
      [h.c[0] + fr[0] * h.f + ax * midA, h.c[1] + fr[1] * h.f + az * midA, fr[0], fr[1], wFront, h.shop ? 0.52 : 0.68],
      // Rear courtyard wall (lush climbing ivy & roses!)
      [h.c[0] + fr[0] * h.b + ax * midA, h.c[1] + fr[1] * h.b + az * midA, -fr[0], -fr[1], wFront, 0.92],
      // Right alley wall
      [h.c[0] + fr[0] * midF + ax * h.r, h.c[1] + fr[1] * midF + az * h.r, ax, az, wSide, 0.84],
      // Left alley wall
      [h.c[0] + fr[0] * midF + ax * h.l, h.c[1] + fr[1] * midF + az * h.l, -ax, -az, wSide, 0.84],
    ]
    for (const [fx, fz, nx, nz, fw, lush] of faces) {
      if (fw < 2.2) continue
      if (houseCovered(fx + nx * 0.55, fz + nz * 0.55, h.life, idx)) continue
      ivyWallList.push(fx, h.y, fz, nx, nz, fw, wallH, from, to, lush)
    }
  })
  // Register solid ground-level urban props into WalkSurfaceBuilder BEFORE building WalkSurfaceData & navmesh
  // so navmesh edges, strolling NPCs, and first-person walking never pass through noticeboards, stalls,
  // fountains, tree planters, benches, carts, or shrines.
  walkBuilder.addProps(propList, { maxRadius: Math.max(radius * 1.15, 2600) })
  const propsByKind = new Map<string, number[]>()
  for (const p of propList) {
    let a = propsByKind.get(p.kind)
    if (!a) propsByKind.set(p.kind, (a = []))
    a.push(p.x, p.y, p.z, p.s, p.r, p.from, p.to)
  }
  const props = [...propsByKind.entries()].map(([kind, a]) => ({ kind, data: new Float32Array(a) }))

  // the sea, where the land comes down to it, out to the horizon
  if (seaLevel !== null) {
    const m = new MeshBuilder()
    const S = Math.max(extent * 9, 60000)
    m.quad([-S, seaLevel - 0.3, -S], [-S, seaLevel - 0.3, S], [S, seaLevel - 0.3, S], [S, seaLevel - 0.3, -S], [58, 120, 150])
    waterMesh.append(m.build())
  }

  // --- mesh everything ---------------------------------------------------------------------------------
  const chunks = new Map<string, MeshBuilder>()
  const farChunks = new Map<string, MeshBuilder>()
  const detailChunks = new Map<string, Solid[]>()
  const nearChunks = new Map<string, Solid[]>()
  const chunkKeyCache = new Map<number, string>()
  const chunkKeyOf = (x: number, z: number): string => {
    const ci = Math.floor(x / CHUNK), cj = Math.floor(z / CHUNK)
    const ik = (ci + 32768) * 65536 + (cj + 32768)
    let key = chunkKeyCache.get(ik)
    if (!key) { key = `${ci},${cj}`; chunkKeyCache.set(ik, key) }
    return key
  }
  const chunkForKey = (key: string, far = false) => {
    const map = far ? farChunks : chunks
    let m = map.get(key)
    if (!m) map.set(key, (m = new MeshBuilder()))
    return m
  }
  const chunkFor = (x: number, z: number, far = false) => chunkForKey(chunkKeyOf(x, z), far)
  const VOXEL = voxelMode ? (radius > 1800 ? 2.5 : 2) : 0
  if (voxelMode) {
    const grid = new VoxelGrid(VOXEL)
    for (const s of solids) if (s.lod !== 'far') grid.add(s)
    for (const [key, m] of grid.mesh(CHUNK)) {
      const existing = chunks.get(key)
      if (existing) existing.append(m.build())
      else chunks.set(key, m)
    }
  } else {
    for (let si = 0; si < solids.length; si++) {
      const s = solids[si]
      const [x, z] = solidCenter(s)
      const key = chunkKeyOf(x, z)
      if (s.detail) {
        registerLife(s.life, s.g ?? ('y' in s ? s.y : 0))
        const details = detailChunks.get(key)
        if (details) details.push(s)
        else detailChunks.set(key, [s])
      } else if (s.lod === 'near') {
        // streamed structure: kept as solids and meshed by the scene when the chunk comes close; its lifetime enters
        // the table now, because the table goes to the GPU with the city
        chunkForKey(key)
        registerLife(s.life, s.g ?? ('y' in s ? s.y : 0))
        const near = nearChunks.get(key)
        if (near) near.push(s)
        else nearChunks.set(key, [s])
      } else if (s.lod !== 'far') {
        meshSolid(chunkForKey(key), s)
      }
      if (s.lod !== 'near') meshSolid(chunkForKey(key, true), s, 1)
    }
    for (const q of flatQuads) {
      const c = centroid(q.pts)
      const distR = Math.hypot(c[0], c[1])
      const outerRoad = Boolean(q.regional) || distR > 1350
      const centerH = ground.height(c[0], c[1])
      // On rolling 20m Campagna terrain triangles, prevent chord-clipping dotted roads by sampling
      // midpoint terrain & lifting outer/regional roads cleanly onto a raised Roman agger crown with sloped verges!
      const ysNear = q.pts.map((p, idx) => {
        const h0 = ground.height(p[0], p[1])
        if (!outerRoad) return h0 + 0.18
        const next = q.pts[(idx + 1) % 4]
        const prev = q.pts[(idx + 3) % 4]
        const hMid = Math.max(
          centerH,
          ground.height((p[0] + next[0]) * 0.5, (p[1] + next[1]) * 0.5),
          ground.height((p[0] + prev[0]) * 0.5, (p[1] + prev[1]) * 0.5),
        )
        return Math.max(h0, hMid * 0.72 + h0 * 0.28) + (q.regional ? 0.56 : 0.34)
      })
      const col = rgb3(q.c)
      const vergeCol: [number, number, number] = [Math.round(col[0] * 0.84), Math.round(col[1] * 0.82), Math.round(col[2] * 0.78)]
      const emitQuad = (m: MeshBuilder, lift: number, widen: number) => {
        m.life = q.life
        m.surface = { k: SURF.paving, s: q.paving, a: q.paving === PAVING.basalt ? 1.1 : 0.6 }
        m.ground = Math.min(...ysNear)
        let pts = q.pts
        if (widen > 0) {
          // Cross-axis edges are (0-3) and (1-2); expand slightly in far LOD so consular highways read unbroken from 6 km up!
          const expand = (a: V2, b: V2): [V2, V2] => {
            const dx = a[0] - b[0], dz = a[1] - b[1], l = Math.hypot(dx, dz) || 1
            return [[a[0] + (dx / l) * widen, a[1] + (dz / l) * widen], [b[0] - (dx / l) * widen, b[1] - (dz / l) * widen]]
          }
          const [p0, p3] = expand(q.pts[0], q.pts[3])
          const [p1, p2] = expand(q.pts[1], q.pts[2])
          pts = [p0, p1, p2, p3]
        }
        const y0 = ysNear[0] + lift, y1 = ysNear[1] + lift, y2 = ysNear[2] + lift, y3 = ysNear[3] + lift
        m.quad([pts[0][0], y0, pts[0][1]], [pts[1][0], y1, pts[1][1]], [pts[2][0], y2, pts[2][1]], [pts[3][0], y3, pts[3][1]], col)
        // Sloped stone/earth embankment skirts on regional roads so they seat seamlessly into hillsides (zero floating!)
        if (q.regional) {
          const skirt = (pa: V2, pb: V2, ya: number, yb: number, outSign: number) => {
            const dx = pb[0] - pa[0], dz = pb[1] - pa[1], l = Math.hypot(dx, dz) || 1
            const nx = (-dz / l) * outSign * 1.6, nz = (dx / l) * outSign * 1.6
            const qa: V2 = [pa[0] + nx, pa[1] + nz], qb: V2 = [pb[0] + nx, pb[1] + nz]
            const ga = ground.height(qa[0], qa[1]) - 0.65, gb = ground.height(qb[0], qb[1]) - 0.65
            if (outSign > 0) m.quad([pa[0], ya, pa[1]], [qa[0], ga, qa[1]], [qb[0], gb, qb[1]], [pb[0], yb, pb[1]], vergeCol)
            else m.quad([pb[0], yb, pb[1]], [qb[0], gb, qb[1]], [qa[0], ga, qa[1]], [pa[0], ya, pa[1]], vergeCol)
          }
          skirt(pts[0], pts[1], y0, y1, 1)
          skirt(pts[3], pts[2], y3, y2, -1)
        }
      }
      emitQuad(chunkFor(c[0], c[1]), 0, 0)
      emitQuad(chunkFor(c[0], c[1], true), q.regional ? 0.35 : outerRoad ? 0.20 : 0, q.regional ? 1.8 : outerRoad ? 0.8 : 0)
    }
  }

  // --- road relief, lots, baked walk surface & detailed walking graph ----------------------------------
  const reliefChunks = new Map<string, GroundReliefQuad[]>()
  for (const q of flatQuads) {
    const xs = q.pts.map(p => p[0]), zs = q.pts.map(p => p[1])
    const i0 = Math.floor(Math.min(...xs) / CHUNK), i1 = Math.floor(Math.max(...xs) / CHUNK)
    const j0 = Math.floor(Math.min(...zs) / CHUNK), j1 = Math.floor(Math.max(...zs) / CHUNK)
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const key = `${i},${j}`
      const relief = reliefChunks.get(key)
      if (relief) relief.push(q)
      else reliefChunks.set(key, [q])
    }
  }
  const groundRelief = Object.fromEntries(reliefChunks)

  // the houses, compactly, for the people and the shops in them (with offline-baked canonical stories for every building)
  const streetIndex = new Map(planStreets.map((s, i) => [s.id, i]))
  const lotStories: string[] = new Array<string>(lots.length)
  const lotData: GeneratedCity['lots'] = {
    f: new Float32Array(lots.length * 8), district: new Int32Array(lots.length), street: new Int32Array(lots.length),
    trade: lots.map(l => l.trade ?? ''), works: new Uint8Array(lots.length), name: lots.map(l => l.name ?? ''),
    story: lotStories,
  }
  const midYr = Math.round((w0 + w1) / 2)
  lots.forEach((l, i) => {
    lotData.f.set([l.c[0], l.c[1], l.rot, l.w, l.d, l.life.from, l.life.to, l.floors], i * 8)
    const di = lotDistrict[i] ?? -1
    const si = l.street ? streetIndex.get(l.street) ?? -1 : -1
    lotData.district[i] = di
    lotData.street[i] = si
    lotData.works[i] = l.works ? 1 : 0
    const dCtx = di >= 0 ? districts[di] : undefined
    const dCulture = dCtx?.culture ?? era.culture
    const dWealth = dCtx?.d.wealth ?? 0.4
    const floors = Math.max(1, Math.round(l.floors))
    const kind = dCulture === 'prehistoric' ? 'hut'
      : (dCulture === 'roman' || dCulture === 'byzantine') ? (floors >= 3 ? 'insula' : dWealth > 0.65 ? 'domus' : 'house')
      : dCulture === 'medieval' ? (floors >= 4 ? 'tower house' : 'house')
      : 'house'
    const tradeObj = l.trade ? tradeIn(l.trade, era.culture, midYr, hashString(`${plan.name}|trade|${i}`)) : undefined
    const atlasRes = resolveAtlasAt(urbanAtlas, l.c[0], l.c[1], midYr)
    lotStories[i] = buildCanonicalLotStory({
      index: i,
      culture: dCulture,
      kind,
      floors,
      wealth: dWealth,
      districtName: dCtx?.d.name || dCtx?.d.id || '',
      districtId: dCtx?.d.id || '',
      streetName: (si >= 0 ? planStreets[si]?.name : undefined) ?? atlasRes.street?.name,
      zoneName: atlasRes.zone?.name,
      tradeLabel: tradeObj?.label,
      tradeWorker: tradeObj?.worker,
      from: l.life.from,
      to: l.life.to,
      eraMidYear: midYr,
    })
  })

  const finalLifeTable = lifeTable.done()
  const walkSurfaceData = walkBuilder.build()
  const walkSurfaceIndex = createWalkSurfaceIndex({
    data: walkSurfaceData,
    lifeTable: finalLifeTable,
    ground: groundData,
    groundRelief,
    chunkSize: CHUNK,
    wetAt,
    lots: lotData,
  })

  const navBridges = placedLandmarks
    .filter(x => x.lm.type === 'bridge' && x.line && x.line.length >= 2 && inWindow(x.lm))
    .map(x => {
      const life = lifeOf(x.lm)
      return { pts: x.line!, from: life.from, to: x.lm.to ?? ALWAYS }
    })
  const nav = buildNav(streets, ground, { walkSurface: walkSurfaceIndex, sites, bridges: navBridges, window: [w0, w1] })
  // Compute connected components & walkability of nav nodes per standing sub-window so POIs, homes,
  // and gates (including late-era monuments like Forum of Trajan 112 CE or Theatre of Pompey 55 BCE!)
  // ALWAYS snap to a node that is alive, walkable, and in the main connected network during their own
  // standing window — never an expired early-era stub or isolated `compSize = 1` node!
  const navN = nav.nodes.length / 3
  const navEl = nav.edgeLife
  interface YearNavState {
    comp: Int32Array
    compSize: number[]
    majorMin: number
    walkable: Uint8Array
    alive: Uint8Array
  }
  const yearNavCache = new Map<number, YearNavState>()
  const yearNavState = (yr: number): YearNavState => {
    const key = Math.round(yr / 10) * 10
    const cached = yearNavCache.get(key)
    if (cached) return cached
    const adj: number[][] = Array.from({ length: navN }, () => [])
    const alive = new Uint8Array(navN)
    for (let i = 0; i < nav.edges.length; i += 2) {
      const f = navEl ? navEl[i] : -ALWAYS
      const t = navEl ? navEl[i + 1] : ALWAYS
      if (yr < f || yr >= t) continue
      const a = nav.edges[i], b = nav.edges[i + 1]
      adj[a].push(b)
      adj[b].push(a)
      alive[a] = 1
      alive[b] = 1
    }
    const comp = new Int32Array(navN).fill(-1)
    const compSize: number[] = []
    for (let i = 0; i < navN; i++) {
      if (comp[i] >= 0 || !alive[i]) continue
      const cid = compSize.length
      const q = [i]
      comp[i] = cid
      for (let qi = 0; qi < q.length; qi++) {
        for (const nb of adj[q[qi]]) {
          if (comp[nb] < 0) { comp[nb] = cid; q.push(nb) }
        }
      }
      compSize.push(q.length)
    }
    const largest = compSize.length ? Math.max(...compSize) : 0
    const majorMin = Math.max(8, Math.min(40, Math.floor(largest * 0.05)))
    const walkable = new Uint8Array(navN)
    for (let i = 0; i < navN; i++) {
      if (!alive[i]) continue
      if (walkSurfaceIndex.isClearPoint(nav.nodes[i * 3], nav.nodes[i * 3 + 2], yr, 0.34, 0.85)) {
        walkable[i] = 1
      }
    }
    const state: YearNavState = { comp, compSize, majorMin, walkable, alive }
    yearNavCache.set(key, state)
    return state
  }
  const finderCache = new Map<string, (x: number, z: number, r: number) => number>()
  const snapFinderForWindow = (fromYr: number, toYr: number) => {
    const lo = Math.max(w0, fromYr)
    const hi = Math.min(w1, toYr)
    const y1 = hi > lo ? Math.min(hi - 0.1, lo + (hi - lo) * 0.5) : Math.max(w0, Math.min(w1 - 0.1, fromYr))
    const y2 = hi - lo > 45 ? Math.min(hi - 0.1, lo + (hi - lo) * 0.82) : y1
    const k1 = Math.round(y1 / 10) * 10
    const k2 = Math.round(y2 / 10) * 10
    const ck = `${k1}|${k2}`
    const cached = finderCache.get(ck)
    if (cached) return cached
    const st1 = yearNavState(y1)
    const st2 = k2 !== k1 ? yearNavState(y2) : st1
    const isMajorBoth = (i: number) =>
      st1.walkable[i] === 1 && st1.comp[i] >= 0 && st1.compSize[st1.comp[i]] >= st1.majorMin &&
      st2.walkable[i] === 1 && st2.comp[i] >= 0 && st2.compSize[st2.comp[i]] >= st2.majorMin
    const isMajorLate = (i: number) =>
      st2.walkable[i] === 1 && st2.comp[i] >= 0 && st2.compSize[st2.comp[i]] >= st2.majorMin
    const isWalkable = (i: number) =>
      st2.walkable[i] === 1 && st2.comp[i] >= 0 && st2.compSize[st2.comp[i]] >= 2
    const nBoth = nearestNodeFinder(nav.nodes, isMajorBoth)
    const nLate = nearestNodeFinder(nav.nodes, isMajorLate)
    const nWalk = nearestNodeFinder(nav.nodes, isWalkable)
    const nAny = nearestNodeFinder(nav.nodes)
    const fn = (x: number, z: number, r: number): number => {
      const a = nBoth(x, z, r)
      if (a >= 0) return a
      const b = nBoth(x, z, Math.max(r * 2.5, 280))
      if (b >= 0) return b
      const c = nLate(x, z, Math.max(r * 2.5, 280))
      if (c >= 0) return c
      const d = nWalk(x, z, Math.max(r, 120))
      if (d >= 0) return d
      return nAny(x, z, r)
    }
    finderCache.set(ck, fn)
    return fn
  }
  for (const s of poiSites) {
    const snap = snapFinderForWindow(s.life.from, s.life.to)
    const node = snap(s.c[0], s.c[1], s.r + 75)
    if (node >= 0) pois.push({ id: s.id, type: s.type, name: s.name, node, x: s.c[0], z: s.c[1], r: s.r, from: s.life.from, to: s.life.to })
  }
  const homes: GeneratedCity['homes'] = []
  for (let i = 0; i < lots.length; i += Math.max(1, Math.floor(lots.length / 5000))) {
    if (lots[i].trade && lots[i].works) continue
    const snap = snapFinderForWindow(lots[i].life.from, lots[i].life.to)
    const n = snap(lots[i].c[0], lots[i].c[1], 55)
    if (n >= 0) homes.push({ node: n, from: lots[i].life.from, to: lots[i].life.to, lot: i })
  }
  const gates = gateNodes.map(g => snapFinderForWindow(g.life.from, g.life.to)(g.p[0], g.p[1], 75)).filter(n => n >= 0)
  const gateList = gateNodes
    .map(g => ({ node: snapFinderForWindow(g.life.from, g.life.to)(g.p[0], g.p[1], 75), name: g.name, x: g.p[0], z: g.p[1], from: g.life.begun, to: g.life.to }))
    .filter(g => g.node >= 0)

  // Post-house species-aware canopy clearance pass: zero trunks or canopies intersecting roofs, houses, monuments, or walls
  const OPEN_LANDMARKS = new Set(['plaza', 'forum', 'agora', 'market', 'park', 'garden', 'cemetery'])
  const canopyRadiusOf = (kind: TreeKind): number => {
    switch (kind) {
      case 'stone_pine': return 7.6
      case 'plane': case 'oak': case 'elm': case 'beech': case 'chestnut': case 'linden':
      case 'holm_oak': case 'cedar': case 'ahuehuete': case 'ceiba': return 6.6
      case 'willow': case 'sycamore_fig': case 'maple': case 'mulberry': case 'eucalyptus': return 5.8
      case 'olive': case 'fig': case 'apple': case 'cherry': case 'tamarisk': case 'acacia':
      case 'jacaranda': case 'japanese_pine': return 4.8
      case 'cypress': case 'poplar': case 'fir': case 'spruce': case 'larch': case 'birch':
      case 'ginkgo': case 'date_palm': case 'fan_palm': return 3.4
      case 'citrus': case 'bamboo': return 3.0
      case 'shrub': return 1.8
    }
  }
  const byKind = new Map<TreeKind, number[]>()
  const ringDirOuter: [number, number][] = Array.from({ length: 8 }, (_, k) => [Math.cos((k / 8) * Math.PI * 2), Math.sin((k / 8) * Math.PI * 2)])
  const ringDirInner: [number, number][] = Array.from({ length: 4 }, (_, k) => [Math.cos((k / 4) * Math.PI * 2 + 0.39), Math.sin((k / 4) * Math.PI * 2 + 0.39)])
  const treeRing: V2[] = Array.from({ length: 13 }, () => [0, 0])
  // the countryside's hedgerows last: the capped plantings above (yards, courts, gardens) never count them
  pushAll(treeList, land.hedgerows)
  const treeLifeBuf: Life = { begun: 0, from: 0, to: 0 }
  const skipTreeObstacle = (o: { kind: string; id: string }) => {
    if (o.kind === 'building' || o.kind === 'wall') return false
    if (o.kind === 'landmark') return OPEN_LANDMARKS.has(landmarkType.get(o.id) ?? 'building')
    return true
  }
  for (let ti = 0; ti < treeList.length; ti++) {
    const t = treeList[ti]
    treeRing[0][0] = t.x; treeRing[0][1] = t.z
    if (wetAt(treeRing[0])) continue
    const cr = canopyRadiusOf(t.kind) * Math.max(0.75, t.s)
    const rOuter = cr * 1.05
    const rInner = cr * 0.55
    for (let k = 0; k < 8; k++) {
      treeRing[1 + k][0] = t.x + ringDirOuter[k][0] * rOuter
      treeRing[1 + k][1] = t.z + ringDirOuter[k][1] * rOuter
    }
    for (let k = 0; k < 4; k++) {
      treeRing[9 + k][0] = t.x + ringDirInner[k][0] * rInner
      treeRing[9 + k][1] = t.z + ringDirInner[k][1] * rInner
    }
    treeLifeBuf.begun = t.from; treeLifeBuf.from = t.from; treeLifeBuf.to = t.to
    const endObs = obstacles.until(treeRing, treeLifeBuf, skipTreeObstacle)
    if (endObs === null || endObs <= t.from) continue
    let end = Math.min(t.to, endObs)
    // Also guarantee zero wild/countryside/street trees erupt through procedural district houses
    // (preserving deliberate East Asian inner courtyard trees).
    if (era.culture !== 'east_asian') {
      const trunkPad = t.kind === 'shrub' ? 0.35 : 0.95
      for (const l of lotIndex.near([t.x, t.z])) {
        if (l.life.to <= t.from || l.life.begun >= end) continue
        const dx = t.x - l.c[0], dz = t.z - l.c[1]
        const cs = Math.cos(-l.rot), sn = Math.sin(-l.rot)
        const u = dx * cs - dz * sn, v = dx * sn + dz * cs
        if (Math.abs(u) < l.w / 2 + trunkPad && Math.abs(v) < l.d / 2 + trunkPad) {
          end = Math.min(end, l.life.begun)
          if (end <= t.from) break
        }
      }
    }
    if (end <= t.from) continue
    let a = byKind.get(t.kind)
    if (!a) byKind.set(t.kind, (a = []))
    a.push(t.x, ground.height(t.x, t.z), t.z, t.s, t.r, t.from, end)
  }
  const trees = [...byKind.entries()].map(([kind, a]) => ({ kind, data: new Float32Array(a) }))

  const far = farLand(ground, biome, era, rng, seaLevel, plan.far_terrain, campagna)
  const surfaceReliefChunks = new Set<string>()
  const isPavedSurface = (s: number) => s === GroundSurface.Basalt || s === GroundSurface.Cobbles || s === GroundSurface.Flagstones
  for (let k = 0; k < groundData.sBase.length; k++) {
    if (!isPavedSurface(groundData.sBase[k]) && !isPavedSurface(groundData.s1[k]) && !isPavedSurface(groundData.s2[k])) continue
    surfaceReliefChunks.add(chunkKeyOf(groundData.positions[k * 3], groundData.positions[k * 3 + 2]))
  }
  const chunkKeys = new Set([...chunks.keys(), ...surfaceReliefChunks])
  const builtChunks = [...chunkKeys].filter(key => {
    const m = chunks.get(key)
    return !!m && (m.vertexCount > 0 || nearChunks.has(key) || detailChunks.has(key) || reliefChunks.has(key)) || surfaceReliefChunks.has(key)
  }).map(key => {
    const [i, j] = key.split(',').map(Number)
    const m = chunks.get(key) ?? chunkFor(i * CHUNK, j * CHUNK)
    const mesh = m.build()
    const f = farChunks.get(key)
    return {
      key,
      mesh,
      far: f && f.vertexCount > 0 ? f.build() : mesh,
      nearSolids: nearChunks.get(key),
      detailSolids: detailChunks.get(key),
      groundRelief: reliefChunks.get(key),
      groundSurfaceRelief: surfaceReliefChunks.has(key),
    }
  })
  const waterMask: SerializedWaterMask = {
    rivers: waters.filter(w => w.kind === 'river').map(w => ({ pts: w.pts, width: w.width })),
    basins: waters.filter(w => w.kind !== 'river').map(w => w.pts),
    raisedLands,
  }
  const triangles = builtChunks.reduce((n, c) => n + c.mesh.indices.length / 3, 0) + groundData.indices.length / 3
  return {
    window: [w0, w1], era: { id: era.id, name: era.name, culture: era.culture },
    lots: lotData,
    districts: districts.map(c => ({ id: c.d.id, name: c.d.name ?? '', use: c.d.use ?? 'residential', wealth: c.d.wealth ?? 0.4, culture: c.culture, own: !!c.d.culture, from: c.life.from, to: c.life.to })),
    streetNames: planStreets.map(s => ({ id: s.id, name: s.name ?? '' })),
    sites,
    atlas: urbanAtlas,
    chunks: builtChunks, chunkSize: CHUNK, ground: groundData, groundRelief, wetAt, waterMask, far, water: waterMesh.build(), lifeTable: finalLifeTable, trees, props, smoke: new Float32Array(smokeList), ivyWalls: new Float32Array(ivyWallList), walkSurface: walkSurfaceData, nav, pois, homes, gates, gateList, labels,
    extent, voxel: VOXEL, seaLevel, biome: biomeName,
    stats: {
      buildings: buildingCount, landmarks: landmarkCount, streetsKm: Math.round(streetLen / 100) / 10, triangles,
      farTriangles: builtChunks.reduce((n, c) => n + (c.far === c.mesh ? 0 : c.far.indices.length / 3), 0),
      solids: solids.length, detailSolids: solids.reduce((n, s) => n + (s.detail ? 1 : 0), 0),
      streamedSolids: [...nearChunks.values()].reduce((n, list) => n + list.length, 0),
      trees: treeList.length, props: propList.length, gaps: gaps.cells, ms: Date.now() - t0,
    },
    audit: {
      streets: streets.map(s => ({ id: s.id, pts: s.pts, width: s.width, surface: s.surface ?? '', major: s.major, auto: s.auto, from: s.life.from, to: s.life.to })),
      districts: districtAudit, constrained, demand,
    },
  }
}

// --- small helpers --------------------------------------------------------------------------------

const add = (a: V2, b: V2): V2 => [a[0] + b[0], a[1] + b[1]]
const scale = (a: V2, k: number): V2 => [a[0] * k, a[1] * k]
const rotateV = (p: V2, ang: number): V2 => [p[0] * Math.cos(ang) - p[1] * Math.sin(ang), p[0] * Math.sin(ang) + p[1] * Math.cos(ang)]

/** a compass bearing (0 north, 90 east) to an angle in the local x/z frame */
/** the first year a building of this height could stand: the tallest buildings of their day (the World Building of
 * 1890, Park Row of 1899, the Singer of 1908, the Woolworth of 1913, the Chrysler of 1930) */
export function tallestYear(h: number): number {
  return h > 320 ? 1930 : h > 245 ? 1913 : h > 190 ? 1908 : h > 120 ? 1899 : h > 95 ? 1890 : 0
}

export function bearingToAngle(deg: number) {
  const b = (deg * Math.PI) / 180
  return Math.atan2(-Math.cos(b), Math.sin(b))
}

function avgUnder(ground: Ground, poly: V2[]) {
  let s = 0
  for (const p of poly) s += ground.height(p[0], p[1])
  const c = centroid(poly)
  return (s + ground.height(c[0], c[1])) / (poly.length + 1)
}

function solidCenter(s: Solid): V2 {
  if (s.t === 'ext') return centroid(s.pts)
  return [s.x, s.z]
}

function rgb3(hex: string): [number, number, number] {
  const h = hex.replace('#', '')
  const n = parseInt(h, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function bbox(poly: V2[]): [number, number, number, number] {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity
  for (const [x, z] of poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z) }
  return [x0, z0, x1, z1]
}

/** Smooth a coarse angular lake/marsh polygon with Chaikin corner-cutting + gentle organic shoreline wobble (stays inside original hull). */
function organicPoly(pts: V2[], seed: number, passes = 2): V2[] {
  let cur = pts
  for (let p = 0; p < passes; p++) {
    const next: V2[] = []
    for (let i = 0; i < cur.length; i++) {
      const a = cur[i], b = cur[(i + 1) % cur.length]
      next.push([a[0] * 0.74 + b[0] * 0.26, a[1] * 0.74 + b[1] * 0.26])
      next.push([a[0] * 0.26 + b[0] * 0.74, a[1] * 0.26 + b[1] * 0.74])
    }
    cur = next
  }
  const c = centroid(cur)
  const rng = makeRng(seed)
  return cur.map((pt, i) => {
    const dx = pt[0] - c[0], dz = pt[1] - c[1]
    const wave = 0.89 + 0.065 * Math.sin(i * 1.45 + seed * 0.01) + rng.range(-0.03, 0.03)
    return [c[0] + dx * wave, c[1] + dz * wave] as V2
  })
}
