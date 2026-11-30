// Turns a city plan into meshes, a street graph for the crowd, labels and trees. A plan with a timeline
// is built one era at a time: everything that stands at any moment of the era is generated once, with
// its lifetime in its vertices, so the shader shows the city of any year in the era without rebuilding.
// Pure data in, typed arrays out, so it runs in a worker.
import { tinyGladeArtDB } from '@/art-db/registry'
import type { V2 } from './geo'
import { centroid, circle, dist, distToSegment, makeFrame, orientedBox, pointInPolygon, polygonArea, polylineLength, pushAll, resample, toLocal } from './geo'
import { Ground } from './ground'
import type { GroundReliefQuad } from './groundRelief'
import { chinampas, fillGaps, LotIndex } from './gaps'
import { districtHouses, type DistrictCtx, type Lot } from './houses'
import { placeProps, type PropInput, type PropSpot } from './props'
import { pickTrade, regionOf, tradesFor } from './society'
import { BIOMES, countryside, farLand, GroundCover, GroundSurface, groundMesh, type GroundMesh, type TreeInstance } from './land'
import { footprintOf, generateLandmark, generateLinear, landmarkSize, towerOnFootprint, WIDE_FRONT, type Placed } from './landmarks'
import { Obstacles } from './obstacles'
import { paletteFor, type Palette } from './palette'
import { hashString, makeRng } from './rng'
import { ruinify } from './ruins'
import { shapeRomanTerrain } from './romanTerrain'
import { beginLifeTable, MeshBuilder, meshSolid, mix, PAVING, shade, stamp, SURF, VoxelGrid, type Solid } from './solids'
import { buildNav, districtAngle, gridStreets, nearestNodeFinder, resampleWithNormals, type Nav, type StreetLine } from './streets'
import { ALWAYS, cultureOf, eraAt, hasTimeline, lifeOf, present, ruinLifeOf, timelineOf, type Life } from './time'
import type { Biome, CityPlan, Culture, District, Era, LandmarkType, TreeKind } from './types'

export type { MeshData } from './solids'
import type { MeshData } from './solids'
export type { GroundMesh } from './land'

export interface GeneratedCity {
  /** the years this generation covers (an era), and the era */
  window: [number, number]
  era: { id: string; name: string; culture: Culture }
  /** buildings, landmarks, walls and streets, in chunks for culling; far: the same, simplified for distance */
  chunks: { key: string; mesh: MeshData; far: MeshData; detailSolids?: Solid[]; groundRelief?: GroundReliefQuad[]; groundSurfaceRelief?: boolean }[]
  /** the chunks' size in meters (a chunk "i,j" spans [i, i+1) * size in x and z) */
  chunkSize: number
  /** Ground polygons used to stream irregular raised cobbles and slabs per close chunk. */
  groundRelief: Record<string, GroundReliefQuad[]>
  /** Actual water exclusion shared with procedural ground detail. */
  wetAt: (point: V2) => boolean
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
  nav: Nav
  pois: { id: string; type: string; name: string; node: number; x: number; z: number; r: number; from: number; to: number }[]
  /** where people live: a street node, the years the house stands, and the house (index into lots) */
  homes: { node: number; from: number; to: number; lot: number }[]
  /** every house: x, z, rot, w, d, from, to, floors per house; its district, plan street (or -1), trade */
  lots: { f: Float32Array; district: Int32Array; street: Int32Array; trade: string[]; works: Uint8Array; name: string[] }
  /** the districts; `own` when the plan gives a quarter its own culture (a Jewish or Armenian quarter, say) */
  districts: { id: string; name: string; use: string; wealth: number; culture: Culture; own: boolean; from: number; to: number }[]
  streetNames: { id: string; name: string }[]
  /** the landmarks standing in the era, with their footprints and their stories */
  sites: { id: string; name: string; type: string; x: number; z: number; rot: number; L: number; W: number; H: number; from: number; built: number; to: number; ruin?: number; culture: Culture; description?: string; dating?: string; cite?: string[] }[]
  gates: number[]
  /** the city's gates with their names and years, where the countryside's goods come in */
  gateList: { node: number; name: string; x: number; z: number; from: number; to: number }[]
  labels: { id: string; name: string; type: string; x: number; y: number; z: number; from: number; to: number }[]
  extent: number
  voxel: number
  /** the sea's level (local height), for coastal cities */
  seaLevel: number | null
  biome: Biome
  stats: { buildings: number; landmarks: number; streetsKm: number; triangles: number; trees: number; props: number; gaps: number; ms: number }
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
const SURFACE_GROUND: Record<string, GroundSurface> = {
  basalt: GroundSurface.Basalt, stone: GroundSurface.Flagstones, cobble: GroundSurface.Cobbles, brick: GroundSurface.Cobbles,
  gravel: GroundSurface.Gravel, dirt: GroundSurface.Earth, asphalt: GroundSurface.Asphalt,
}
// today's footprints stop at three times this (the backend ships at most that many, nearest first: featured.py MAX_FOOTPRINTS)
const DEFAULT_MAX_BUILDINGS = 16000
const MAX_TREES = 42000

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
  const cover = new GroundCover(ground, w0, w1)
  const obstacles = new Obstacles()
  const solids: Solid[] = []
  const flatQuads: { pts: V2[]; c: string; life: Life; paving: number }[] = []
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
  for (const w of plan.water ?? []) {
    const pts = (w.points ?? []).map(L)
    if (pts.length < 2) continue
    const life = lifeOf(w)
    const river = w.kind === 'river' || w.kind === 'canal'
    if (river) {
      const width = w.width_m ?? (w.kind === 'river' ? 80 : 14)
      obstacles.add({ life, line: pts, width: width + 4, kind: 'water', id: w.id })
      if (!inWindow(w)) continue
      rivers.push({ pts, width })
      const level = ground.carveRiver(pts, width)
      waters.push({ kind: 'river', pts, width, y: level - 0.6, life })
      waterMesh.life = life
      const rs = resampleWithNormals(pts, 12)
      for (let i = 1; i < rs.length; i++) {
        const p0 = rs[i - 1], p1 = rs[i]
        const y = level - 0.6
        const a0 = add(p0.p, scale(p0.n, width / 2 + 8)), b0 = add(p0.p, scale(p0.n, -width / 2 - 8))
        const a1 = add(p1.p, scale(p1.n, width / 2 + 8)), b1 = add(p1.p, scale(p1.n, -width / 2 - 8))
        waterMesh.quad([a0[0], y, a0[1]], [a1[0], y, a1[1]], [b1[0], y, b1[1]], [b0[0], y, b0[1]], [63, 127, 159])
      }
      if (w.embanked) {
        // stone embankments along both banks
        for (const side of [1, -1]) {
          const line = rs.map(r => add(r.p, scale(r.n, side * (width / 2 + 1))))
          for (let i = 1; i < line.length; i++) {
            const a = line[i - 1], b = line[i], m: V2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
            solids.push({ t: 'box', x: m[0], y: level - 2, z: m[1], w: dist(a, b) + 0.3, d: 1.6, h: ground.height(m[0], m[1]) - level + 2.6, rot: Math.atan2(b[1] - a[1], b[0] - a[0]), c: '#cdb498', surf: { k: SURF.masonry, s: 0, a: 0.6, b: 1.4 }, life, g: level - 2 })
          }
        }
      }
    } else if (pts.length >= 3) {
      obstacles.add({ life, poly: pts, kind: 'water', id: w.id })
      if (!inWindow(w)) continue
      rivers.push({ pts: [...pts, pts[0]], width: 2 })
      // the sea and its harbors are the sea itself: cut into whatever land stands there today, as shallows, under the
      // sea plane (a surface of their own would show its edges through the water)
      if ((w.kind === 'sea' || w.kind === 'harbor') && seaLevel !== null) {
        ground.carveBasin(pts, seaLevel + 1.5)
        waters.push({ kind: 'sea', pts, width: 0, y: seaLevel - 0.3, life })
        continue
      }
      const shared = bodyLevel.get(bodyKey(w))
      const level = ground.carveBasin(pts, shared !== undefined && Number.isFinite(shared) ? shared : undefined)
      basins.push({ pts, surface: level - 0.6, life })
      // (a basin at or below the sea, a harbour drawn as its own outline, is the sea's surface where it shows)
      waters.push({ kind: 'basin', pts, width: 0, y: seaLevel !== null && level - 0.6 < seaLevel ? seaLevel - 0.3 : level - 0.6, life })
      const m = new MeshBuilder()
      meshSolid(m, { t: 'ext', pts, y: level - 1.1, h: 0.5, c: eraPal.water, life })
      waterMesh.append(m.build())
    }
  }

  ground.settleBanks()

  // land that stood above the water in the era and is under it today: raised after the water is cut
  for (const g of plan.land ?? []) {
    const pts = (g.points ?? []).map(L)
    if (pts.length < 3 || !inWindow(g)) continue
    ground.raise(pts, (seaLevel ?? ground.minUnder(pts)) + (g.height_m ?? 1.5))
  }

  // water at a point in the era: the sea, a basin or a river
  const wetAt = (q: V2) => ground.wet(q[0], q[1]) || waters.some(w => w.kind === 'river'
    ? w.pts.some((a, i) => i > 0 && distToSegment(q, w.pts[i - 1], a) < w.width / 2)
    : pointInPolygon(q, w.pts))

  // --- what occupies the ground, through all time (so houses know when they would be cleared) -------
  const placedLandmarks: { lm: NonNullable<CityPlan['landmarks']>[number]; p: Placed; poly: V2[]; line?: V2[] }[] = []
  for (const lm of plan.landmarks ?? []) {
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
    const wide = WIDE_FRONT.has(lm.type) || (lm.type === 'monument' && dl > dw * 1.5)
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
    obstacles.add({ life, poly: poly ? fp : footprintOf(p, 2), kind: 'landmark', id: lm.id })
    placedLandmarks.push({ lm, p, poly: fp })
  }
  for (const w of plan.walls ?? []) {
    const pts = (w.points ?? []).map(L)
    if (pts.length < 2) continue
    if (w.closed !== false && pts.length > 2 && dist(pts[0], pts[pts.length - 1]) > 1) pts.push(pts[0])
    obstacles.add({ life: { ...lifeOf(w), to: w.to ?? ALWAYS }, line: pts, width: (w.thickness_m ?? 3.5) + 4, kind: 'wall', id: w.id })
  }
  const planStreets: StreetLine[] = []
  for (const s of plan.streets ?? []) {
    const pts = (s.points ?? []).map(L)
    if (pts.length < 2) continue
    const width = s.width_m ?? STREET_WIDTH[s.kind ?? 'street'] ?? 7
    const life = { ...lifeOf(s), to: s.to ?? ALWAYS }
    obstacles.add({ life, line: pts, width: width + 1, kind: 'street', id: s.id })
    planStreets.push({ id: s.id, name: s.name, pts, width, major: width >= 8 || s.kind === 'avenue' || s.kind === 'road', auto: false, life, surface: s.surface, trees: s.trees })
  }
  const BLOCKING_GREEN = new Set(['park', 'garden', 'grove', 'cemetery', 'forest', 'vineyard', 'orchard'])
  for (const g of plan.greenery ?? []) {
    const pts = (g.points ?? []).map(L)
    if (pts.length >= 3 && BLOCKING_GREEN.has(g.kind)) obstacles.add({ life: { ...lifeOf(g), to: g.to ?? ALWAYS }, poly: pts, kind: 'green', id: g.id })
  }
  for (const b of plan.buildings ?? []) {
    if (!b.footprint || b.footprint.length < 3) continue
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
        let y = port ? avgUnder(ground, footprintOf(landHalf)) : flat ? avgUnder(ground, poly) : ground.minUnder(poly)
        // a building of an era when the land here stood above the sea (since sunk, or never filled in): a platform
        if (seaLevel !== null && y < seaLevel + 0.6) {
          y = seaLevel + 1.2
          ground.raise(footprintOf(port ? landHalf : p, 4), y)
        }
        if (port) ground.flatten(footprintOf(landHalf, 3), y)
        else if (flat) ground.flatten(footprintOf(p, 6), y)
        else ground.flatten(poly, y)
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
        sites.push({ id: lm.id, name: lm.name, type: lm.type, x: p.c[0], z: p.c[1], rot: p.rot, L: p.L, W: p.W, H: p.H, from: life.begun, built: life.from, to: lm.to ?? ALWAYS, ruin: lm.ruin, culture, description: lm.description, dating: lm.dating_note, cite: lm.cite })
        // the ground under a landmark is paved or packed while it stands
        const stonePrecinct = flat || (APRON.has(lm.type) && !['native_american', 'prehistoric'].includes(culture))
        cover.coverPoly(footprintOf(p, 3), flat ? pal.plaza : mix(pal.plaza, pal.dirt, 0.4), { ...life, to: lm.to ?? ALWAYS }, 3, 0,
          stonePrecinct ? GroundSurface.Flagstones : GroundSurface.Earth)
        // and round the public monuments of the ancient and southern city, a paved apron (the travertine round the
        // Colosseum and the Meta Sudans, the courts of the imperial fora, the temple precincts)
        if (APRON.has(lm.type) && biomeName !== 'temperate' && biomeName !== 'continental' && !['modern', 'future', 'native_american', 'prehistoric'].includes(culture)) {
          const m = Math.min(28, Math.max(8, Math.min(p.L, p.W) * 0.25))
          cover.coverPoly(footprintOf(p, m), mix(pal.plaza, pal.dirt, 0.25), { ...life, to: lm.to ?? ALWAYS }, 2.5, 0, GroundSurface.Flagstones)
        }
      }
      pushAll(solids, stamp(parts, life, groundY))
      if (ruin && ruin.begun < w1) pushAll(solids, stamp(ruinify(parts.map(s => ({ ...s })), lrng, groundY, 0.5), ruin, groundY))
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
    pushAll(solids, stamp(parts, lifeOf(b), y))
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
      if (gates.some(g => dist(g.p, mid) < 9)) continue
      const len = dist(a.p, b.p)
      const rot = Math.atan2(b.p[1] - a.p[1], b.p[0] - a.p[0])
      const y = Math.min(ground.height(a.p[0], a.p[1]), ground.height(b.p[0], b.p[1])) - 1
      const wallC = aurelian ? shade('#aa7357', wrng.range(0.96, 1.045)) : low && earth ? '#c8ad84' : pal.stone
      if (aurelian) {
        parts.push({ t: 'box', x: mid[0], y, z: mid[1], w: len + 0.45, d: T + 0.7, h: 1.15, rot, c: shade(wallC, 0.82), surf: masonry, g: y })
        parts.push({ t: 'frustum', x: mid[0], y: y + 0.45, z: mid[1], w: len + 0.4, d: T + 0.45, w2: len + 0.4, d2: T, h: H + 0.55, rot, c: wallC, surf: masonry, g: y })
        parts.push({ t: 'box', x: mid[0], y: y + H * 0.68, z: mid[1], w: len + 0.42, d: T + 0.18, h: 0.22, rot, c: '#c49a7a', g: y, detail: true })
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
    if (ruin && ruin.begun < w1) pushAll(solids, ruinify(parts.map(s => ({ ...s })), wrng, 0, 0.4).map(s => ({ ...s, life: ruin, g: s.g ?? 0 })))
    for (const { p, g } of gates) {
      if (!inWindow({ from: g.from ?? w.from, begun: g.begun, to: g.to ?? w.to })) continue
      let best = samples[0]
      for (const s of samples) if (dist(s.p, p) < dist(best.p, p)) best = s
      const rot = Math.atan2(best.dir[1], best.dir[0])
      const y = ground.height(p[0], p[1])
      const glife = lifeOf({ from: g.from ?? w.from, begun: g.begun ?? w.begun, to: g.to ?? w.ruin ?? w.to })
      solids.push(...stamp(generateLandmark('gate', { c: p, L: 12, W: T + 2, H: H * 1.1, rot, y }, pal, culture), glife, y))
      gateNodes.push({ p, life: glife, name: g.name ?? '' })
    }
  }

  // --- greenery: gardens, parks, groves, fields within the city ------------------------------------
  for (const g of plan.greenery ?? []) {
    if (!inWindow(g)) continue
    const pts = (g.points ?? []).map(L)
    if (pts.length < 3) continue
    const life = { ...lifeOf(g), to: g.to ?? ALWAYS }
    const grng = rngFor(`green:${g.id}`)
    const colors: Record<string, string> = {
      field: '#c9b062', vineyard: mix(biome.soil, biome.grass, 0.35), orchard: shade(biome.grass, 0.97), meadow: shade(biome.grass, 1.04),
      pasture: biome.grass, marsh: biome.marsh, forest: biome.forestFloor, scrub: mix(biome.dry, biome.grass, 0.5), cemetery: shade(biome.grass, 0.92),
    }
    const greenSurface = g.kind === 'field' || g.kind === 'vineyard' ? GroundSurface.Field
      : g.kind === 'forest' ? GroundSurface.Forest
      : ['park', 'garden', 'orchard', 'cemetery'].includes(g.kind) ? GroundSurface.Garden
      : GroundSurface.Meadow
    cover.coverPoly(pts, colors[g.kind] ?? shade(biome.grass, 0.95), life, 4, 0.05, greenSurface)
    const area = polygonArea(pts)
    const density = ({ forest: 1 / 140, grove: 1 / 150, park: 1 / 300, garden: 1 / 280, orchard: 1 / 90, vineyard: 0, field: 0, meadow: 1 / 2500, pasture: 1 / 3000, marsh: 1 / 900, scrub: 1 / 500, cemetery: 1 / 200 } as Record<string, number>)[g.kind] ?? 1 / 400
    const kinds: TreeKind[] = g.trees?.length ? g.trees : g.kind === 'vineyard' ? ['shrub'] : g.kind === 'cemetery' ? ['cypress', 'stone_pine'] : (era.trees?.length ? era.trees : biome.trees)
    const n = Math.min(3000, Math.round(area * density))
    const box = orientedBox(pts)
    if (g.kind === 'vineyard') {
      // Viticulture stays in rows, but each vine strip has a lobed silhouette, uneven foliage and the odd chestnut stake.
      const cs = Math.cos(box.rot), sn = Math.sin(box.rot)
      for (let v = -box.W / 2 + 2; v < box.W / 2 - 1; v += grng.range(2.9, 3.5)) {
        const row = v + grng.range(-0.3, 0.3)
        for (let u = -box.L / 2 + 2; u < box.L / 2 - 2; u += 24) {
          const len = Math.min(grng.range(19, 22), box.L / 2 - 2 - u)
          const x = box.c[0] + (u + len / 2) * cs - row * sn, z = box.c[1] + (u + len / 2) * sn + row * cs
          if (len < 4 || !pointInPolygon([x, z], pts)) continue
          const yy = ground.height(x, z), rot = box.rot + grng.range(-0.025, 0.025)
          const half = len / 2, width = grng.range(0.48, 0.72)
          const outline: V2[] = [[-half, -0.25], [-half * 0.65, -width], [-half * 0.1, -width * 0.75], [half * 0.55, -width], [half, -0.2], [half * 0.72, width * 0.8], [half * 0.05, width], [-half * 0.7, width * 0.72]]
            .map(([du, dv]) => { const q = rotateV([du, dv], rot); return [x + q[0], z + q[1]] as V2 })
          solids.push({ t: 'ext', pts: outline, y: yy + grng.range(-0.12, 0.04), h: grng.range(1.05, 1.4), c: shade(grng.pick(['#627d3f', '#6f8746', '#7c8e4b']), grng.range(0.94, 1.05)), surf: { k: SURF.foliage }, life, g: yy })
          if (grng.chance(0.42)) for (const side of [-1, 1]) {
            const q = rotateV([side * half * 0.82, 0], rot)
            solids.push({ t: 'box', x: x + q[0], y: yy - 0.1, z: z + q[1], w: 0.12, d: 0.12, h: 1.65, rot, c: '#72563b', surf: { k: SURF.wood }, life, g: yy, detail: true })
          }
        }
      }
    }
    for (let i = 0, made = 0; i < n * 3 && made < n && treeList.length < MAX_TREES; i++) {
      const q = rotateV([grng.range(-box.L / 2, box.L / 2), grng.range(-box.W / 2, box.W / 2)], box.rot)
      const p: V2 = [box.c[0] + q[0], box.c[1] + q[1]]
      if (!pointInPolygon(p, pts)) continue
      made++
      const end = obstacles.until([p], { begun: life.begun, from: life.from, to: life.to }, o => o.kind === 'green')
      if (end === null) continue
      treeList.push({ kind: grng.pick(kinds), x: p[0], y: ground.height(p[0], p[1]), z: p[1], s: g.kind === 'vineyard' ? 0.35 : grng.range(0.85, 1.25), r: grng() * Math.PI * 2, from: life.from, to: end })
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
    districts.push({ d, poly, angle: 0, life: { begun: d.begun ?? d.from ?? -ALWAYS, from: d.from ?? -ALWAYS, to: d.to ?? ALWAYS }, culture, pal: palOf(culture, d.culture && !before ? undefined : built), area: Math.abs(polygonArea(poly)), biome: biomeName })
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
  if (timed) pushAll(districts, infillDistricts())
  function infillDistricts(): DistrictCtx[] {
    const standing = districts.filter(c => c.life.begun < w1 && c.life.to > w0 && !['garden', 'farmland'].includes(c.d.use ?? ''))
    if (standing.length < 3) return []
    const bx = standing.map(c => ({ c, b: bbox(c.poly) }))
    const C = 80, R = radius * 1.1, N = Math.ceil(R / C)
    // (a city's walls, not a citadel's: the Acropolis's or a fort's ring encloses a sanctuary or a garrison, not houses)
    const walled = (plan.walls ?? []).filter(w => inWindow(w) && w.closed !== false && (w.points?.length ?? 0) > 3).map(w => w.points.map(L))
      .filter(pts => Math.abs(polygonArea(pts)) > 600000)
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
    const hole = new Set<number>()
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]
    // the open ground among the monuments of a classical or southern city is paved or trodden, never meadow
    const paveMonuments = !['temperate', 'continental'].includes(biomeName) && !['native_american', 'prehistoric', 'modern', 'future'].includes(era.culture)
    for (let i = -N; i < N; i++) {
      for (let j = -N; j < N; j++) {
        const kd = kind(i, j)
        const p: V2 = [(i + 0.5) * C, (j + 0.5) * C]
        // (a monument's ground is its own: its precinct, its apron, its square)
        if (kd === 2) {
          if (paveMonuments && !ground.wet(p[0], p[1]) && !obstacles.at(p).some(o => (o.kind === 'water' || o.kind === 'green') && o.life.begun < w1 && o.life.to > w0)) {
            const sq: V2[] = [[i * C, j * C], [(i + 1) * C, j * C], [(i + 1) * C, (j + 1) * C], [i * C, (j + 1) * C]]
            cover.coverPoly(sq, mix(eraPal.plaza, eraPal.dirt, 0.45), { begun: -ALWAYS, from: -ALWAYS, to: ALWAYS }, 1.5, 0.05, GroundSurface.Flagstones)
          }
          continue
        }
        if (kd !== 0) continue
        if (ground.wet(p[0], p[1])) continue
        // (an avenue between walled wards, Chang'an's or a Roman city's, is no hole)
        if (obstacles.at(p).some(o => (o.kind === 'street' || o.kind === 'water' || o.kind === 'green') && o.life.begun < w1 && o.life.to > w0)) continue
        let enclosed = walled.some(w => pointInPolygon(p, w))
        if (!enclosed) {
          let hits = 0
          for (const [di, dj] of dirs) {
            for (let s = 1; s <= 8; s++) if (kind(i + di * s, j + dj * s) > 0) { hits++; break }
          }
          enclosed = hits >= 7
        }
        if (enclosed) hole.add(key(i, j))
      }
    }
    if (!hole.size) return []
    const dens = standing.map(c => c.d.density ?? 0.7).sort((a, b) => a - b)[Math.floor(standing.length / 2)]
    const out: DistrictCtx[] = []
    // in tiles of 3 x 3 cells, each an infill quarter with its own lanes
    for (let ti = Math.floor(-N / 3) - 1; ti <= Math.ceil(N / 3); ti++) {
      for (let tj = Math.floor(-N / 3) - 1; tj <= Math.ceil(N / 3); tj++) {
        let n = 0
        for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) if (hole.has(key(ti * 3 + a, tj * 3 + b))) n++
        if (n < 2) continue
        const x0 = ti * 3 * C, z0 = tj * 3 * C, x1 = x0 + 3 * C, z1 = z0 + 3 * C
        out.push({
          d: { id: `infill-${ti}-${tj}`, use: 'residential', density: Math.min(0.9, dens), wealth: 0.35, points: [] },
          poly: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], angle: 0, life: { begun: -ALWAYS, from: -ALWAYS, to: ALWAYS },
          culture: era.culture, pal: eraPal, area: Infinity, biome: biomeName,
          mask: (p: V2) => hole.has(key(Math.floor(p[0] / C), Math.floor(p[1] / C))),
        })
      }
    }
    return out
  }
  for (const ctx of districts) { ctx.angle = districtAngle(ctx.poly, streets); ctx.until = w1 }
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
  const propSpots: PropSpot[] = []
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
  for (const [di, ctx] of order) {
    if (!(ctx.life.begun < w1 && (ctx.life.to > w0 || ctx.d.ruin !== undefined))) continue
    if (ctx.life.to <= w0) continue
    const drng = rngFor(`district:${ctx.d.id}`)
    const ownsLand = owner(ctx)
    // nobody builds in the sea
    const owns = (p: V2) => !ground.wet(p[0], p[1]) && ownsLand(p) && (!ctx.mask || ctx.mask(p))
    const d = ctx.d
    let mine: StreetLine[] = []
    if (d.street_pattern !== 'none' && !['garden', 'farmland'].includes(d.use ?? '')) {
      const spacing = d.street_spacing_m ?? ctx.pal.streetSpacing * (d.use === 'slum' ? 0.7 : d.use === 'palace' ? 1.6 : 1)
      const organic = (d.street_pattern ?? ctx.pal.pattern) === 'organic'
      mine = gridStreets(`d:${d.id}`, ctx.poly, ctx.angle, spacing, organic, drng, ctx.life, obstacles, owns, organic ? 4.5 : 5.5)
      for (const s of mine) {
        const planned = d.street_surface ?? LANE_SURFACE[ctx.culture] ?? 'cobble'
        const ordinaryRomanLane = ctx.culture === 'roman' && !d.street_surface && !['civic', 'religious', 'market'].includes(d.use ?? '')
        s.surface = ordinaryRomanLane ? (hashString(`lane-surface:${s.id}`) % 5 === 0 ? 'basalt' : 'dirt') : planned
      }
    }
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
    const out = districtHouses(ctx, [...through, ...mine], obstacles, ground, drng, owns, budget, mapped ? handover : undefined, mapped, later, renew, frontageBudget)
    const connectedAutoStreets = ctx.culture === 'roman' || ctx.culture === 'byzantine'
    pushAll(streets, constrained && !connectedAutoStreets ? mine.filter(s => out.streetIds.has(s.id)) : mine)
    pushAll(solids, out.solids)
    pushAll(lots, out.lots)
    for (const l of out.lots) lotIndex.add(l)
    pushAll(propSpots, out.spots)
    pushAll(smokeList, out.smoke)
    // the yards' trees: fruit trees in a northern garden, the era's trees in a big one
    for (const t of out.trees) {
      if (treeList.length >= MAX_TREES) break
      const kind = t.fruit && biomeName !== 'desert' ? (biomeName === 'mediterranean' ? drng.pick(['olive', 'fig', 'citrus'] as const) : 'apple')
        : drng.pick(era.trees?.length ? era.trees : biome.trees)
      treeList.push({ kind, x: t.x, y: ground.height(t.x, t.z), z: t.z, s: t.s, r: drng() * Math.PI * 2, from: t.from, to: t.to })
    }
    for (let i = 0; i < out.lots.length; i++) lotDistrict.push(di)
    buildingCount += out.count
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
      : ctx.culture === 'medieval' || ctx.culture === 'renaissance' ? mix(ctx.pal.dirt, '#a59b88', 0.58)
      : ctx.culture === 'east_asian' ? mix(ctx.pal.dirt, '#b6a27e', 0.25)
      : mix(ctx.pal.dirt, ctx.pal.plaza, dens >= 0.7 ? 0.35 : 0.18)
    const groundSurface = d.use === 'farmland' ? GroundSurface.Field
      : d.use === 'garden' ? GroundSurface.Garden
      : pavedPrecinct || (roman && ['religious', 'civic', 'palace'].includes(d.use ?? '')) ? GroundSurface.Flagstones
      : ['port', 'industrial'].includes(d.use ?? '') ? GroundSurface.Gravel
      : d.use === 'market' && !['modern', 'future'].includes(ctx.culture) ? GroundSurface.Cobbles
      : GroundSurface.Earth
    cover.coverPoly(ctx.poly, groundColor, { begun: ctx.life.begun, from: ctx.life.begun, to: d.to ?? ALWAYS }, 2, 0.07, groundSurface)
    // courtyard and garden trees
    const trees = d.trees ?? (d.wealth ?? 0.4) * (ctx.culture === 'east_asian' ? 0.65 : 0.4)
    if (trees > 0.02) {
      const n = Math.min(1500, Math.round((ctx.area / 2500) * trees * 8))
      const kinds = era.trees?.length ? era.trees : biome.trees
      for (let i = 0; i < n && treeList.length < MAX_TREES; i++) {
        const box = orientedBox(ctx.poly)
        const q = rotateV([drng.range(-box.L / 2, box.L / 2), drng.range(-box.W / 2, box.W / 2)], box.rot)
        const p: V2 = [box.c[0] + q[0], box.c[1] + q[1]]
        if (!pointInPolygon(p, ctx.poly) || !owns(p)) continue
        if (lotIndex.near(p).some(l => Math.abs(l.c[0] - p[0]) < l.w / 2 + 1 && Math.abs(l.c[1] - p[1]) < l.d / 2 + 1)) continue
        const end = obstacles.until([p], ctx.life)
        if (end === null) continue
        treeList.push({ kind: drng.pick(kinds), x: p[0], y: ground.height(p[0], p[1]), z: p[1], s: drng.range(0.7, 1.05), r: drng() * Math.PI * 2, from: ctx.life.from, to: end })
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
    if (((lots.length * 2654435761) >>> 0) % 10 < 5) {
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
    obstacles, ground, waters, radius, seed, w0, w1, biome: biomeName, eraTrees: era.trees?.length ? era.trees : biome.trees,
  })
  pushAll(solids, gaps.solids)
  pushAll(propSpots, gaps.spots)
  for (const t of gaps.trees) if (treeList.length < MAX_TREES) treeList.push(t)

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

  // street surfaces, with their years; avenues with trees get them
  let streetLen = 0
  for (const s of streets) {
    streetLen += polylineLength(s.pts)
    const pal = eraPal
    // (Apollo's tans and warm greys, never a neutral grey: asphalt a blue slate, Rome's basalt a warm dark grey, setts a
    // grey-tan, earth and gravel a pale tan)
    const color = s.surface === 'asphalt' ? '#55636a' : s.surface === 'basalt' ? '#786b63' : s.surface === 'cobble' ? '#a7957f' : s.surface === 'dirt' || s.surface === 'gravel' ? '#d2b591' : s.major ? pal.streetMajor : pal.streetMinor
    const rs = resampleWithNormals(s.pts, 8)
    // Rome's raised stone footways run along its lanes as well as its avenues; the later city's wider flagged sidewalks
    // follow the main streets (London's Westminster Paving Act of 1762, Paris's from the 1820s, New York's).
    const romanFootways = ['roman', 'byzantine'].includes(era.culture) && w0 < 700 && s.width >= 4.5
    const footways = s.surface !== 'dirt' && s.surface !== 'gravel' && (romanFootways || (s.width >= 9
      && (['industrial', 'modern', 'future'].includes(era.culture) || (era.culture === 'early_modern' && w1 > 1765))))
    const fw = footways ? Math.min(romanFootways ? 1.6 : 3.2, s.width * (romanFootways ? 0.2 : 0.18)) : 0
    for (let i = 1; i < rs.length; i++) {
      const a = rs[i - 1], b = rs[i]
      const q: V2[] = [add(a.p, scale(a.n, s.width / 2 - fw)), add(b.p, scale(b.n, s.width / 2 - fw)), add(b.p, scale(b.n, -s.width / 2 + fw)), add(a.p, scale(a.n, -s.width / 2 + fw))]
      flatQuads.push({ pts: q, c: color, life: s.life, paving: SURFACE_PAVING[s.surface ?? ''] ?? (s.major ? PAVING.marble : PAVING.earth) })
      const groundSurface = SURFACE_GROUND[s.surface ?? ''] ?? (s.major ? GroundSurface.Flagstones : GroundSurface.Earth)
      cover.coverPoly(q, color, s.life, 5, 0, groundSurface)
      if (fw) for (const side of [1, -1]) {
        const m0 = add(a.p, scale(a.n, side * (s.width / 2 - fw / 2))), m1 = add(b.p, scale(b.n, side * (s.width / 2 - fw / 2)))
        const mid: V2 = [(m0[0] + m1[0]) / 2, (m0[1] + m1[1]) / 2], len = dist(m0, m1)
        if (len < 0.5) continue
        const gy = ground.height(mid[0], mid[1])
        solids.push({ t: 'box', x: mid[0], y: gy, z: mid[1], w: len + 0.1, d: fw, h: 0.32, rot: Math.atan2(m1[1] - m0[1], m1[0] - m0[0]), c: '#c8b9a2', top: { k: SURF.paving, s: PAVING.marble, a: 0.9 }, life: era.culture === 'early_modern' ? { begun: Math.max(s.life.begun, 1765), from: Math.max(s.life.from, 1766), to: s.life.to } : s.life, g: gy, detail: true })
      }
    }
    if (s.trees) {
      const trng = rngFor(`st:${s.id}`)
      for (const r of resample(s.pts, 14)) {
        for (const side of [1, -1]) {
          if (treeList.length >= MAX_TREES) break
          const p: V2 = [r.p[0] - r.dir[1] * side * (s.width / 2 - 1.5), r.p[1] + r.dir[0] * side * (s.width / 2 - 1.5)]
          treeList.push({ kind: trng.pick(era.trees?.length ? era.trees : ['plane']), x: p[0], y: ground.height(p[0], p[1]), z: p[1], s: trng.range(0.9, 1.1), r: trng() * 6.28, from: s.life.from, to: s.life.to })
        }
      }
    }
  }

  // --- the countryside of the era, to the edge of the detailed land ---------------------------------
  const builtUp = districts.map(d => ({ poly: d.poly, life: { ...d.life, to: d.d.to ?? ALWAYS } }))
  const land = countryside({
    ground, cover, obstacles, biome, era, builtUp, rivers, extent, window: [w0, w1], rng, maxTrees: Math.max(0, MAX_TREES - treeList.length),
  })
  pushAll(treeList, land.trees)
  pushAll(solids, land.solids)

  // --- the props: boats, traffic, lamps, stalls, goods, washing ----------------------------------------
  const propList = placeProps({
    culture: era.culture, region: regionOf(plan.center), w0, w1, radius, seed, ground, obstacles, seaLevel, waters, streets, lots,
    lotCulture: i => districts[lotDistrict[i]]?.culture ?? era.culture,
    lotUse: i => districts[lotDistrict[i]]?.d.use ?? 'residential',
    squares: sites.map(s => ({ type: s.type, name: s.name, culture: s.culture, c: [s.x, s.z] as V2, L: s.L, W: s.W, rot: s.rot, life: { begun: s.from, from: s.built, to: s.to } })),
    gates: gateNodes.map(g => ({ p: g.p, life: g.life })),
    parks: (plan.greenery ?? []).filter(g => ['park', 'garden', 'pasture', 'meadow'].includes(g.kind) && inWindow(g) && (g.points?.length ?? 0) >= 3)
      .map(g => ({ pts: g.points.map(L), life: { ...lifeOf(g), to: g.to ?? ALWAYS }, kind: g.kind })),
    spots: propSpots,
    lines: placedLandmarks.filter(x => x.line && inWindow(x.lm)).map(x => ({ type: x.lm.type, pts: x.line!, width: x.lm.width_m ?? 8, life: { ...lifeOf(x.lm), to: x.lm.to ?? ALWAYS } })),
    parcels: land.parcels, lifeAt: land.lifeAt, biome: biomeName, extent,
    plantTree: (fruit, x, z, s, life) => {
      if (treeList.length >= MAX_TREES + 4000) return
      const kind: TreeKind = fruit ? (biomeName === 'mediterranean' ? (x * 7 + z * 3) % 3 < 1 ? 'olive' : (x + z) % 2 < 1 ? 'fig' : 'citrus' : biomeName === 'subtropical' || biomeName === 'continental' && era.culture === 'east_asian' ? 'mulberry' : 'apple')
        : (era.trees?.length ? era.trees : biome.trees)[Math.abs(Math.floor(x * 13 + z * 7)) % (era.trees?.length ? era.trees : biome.trees).length]
      treeList.push({ kind, x, y: ground.height(x, z), z, s, r: (x * 0.37 + z * 0.11) % 6.28, from: life.from, to: life.to })
    },
  })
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
  const chunkFor = (x: number, z: number, far = false) => {
    const key = `${Math.floor(x / CHUNK)},${Math.floor(z / CHUNK)}`
    const map = far ? farChunks : chunks
    let m = map.get(key)
    if (!m) map.set(key, (m = new MeshBuilder()))
    return m
  }
  const VOXEL = voxelMode ? (radius > 1800 ? 2.5 : 2) : 0
  if (voxelMode) {
    const grid = new VoxelGrid(VOXEL)
    for (const s of solids) grid.add(s)
    for (const [key, m] of grid.mesh(CHUNK)) {
      const existing = chunks.get(key)
      if (existing) existing.append(m.build())
      else chunks.set(key, m)
    }
  } else {
    for (const s of solids) {
      const [x, z] = solidCenter(s)
      if (s.detail) {
        const key = `${Math.floor(x / CHUNK)},${Math.floor(z / CHUNK)}`
        const details = detailChunks.get(key)
        if (details) details.push(s)
        else detailChunks.set(key, [s])
      } else {
        meshSolid(chunkFor(x, z), s)
      }
      meshSolid(chunkFor(x, z, true), s, 1)
    }
    for (const q of flatQuads) {
      const c = centroid(q.pts)
      const ys = q.pts.map(p => ground.height(p[0], p[1]) + 0.18)
      const col = rgb3(q.c)
      for (const m of [chunkFor(c[0], c[1]), chunkFor(c[0], c[1], true)]) {
        m.life = q.life
        m.surface = { k: SURF.paving, s: q.paving, a: q.paving === PAVING.basalt ? 1.1 : 0.6 }
        m.ground = Math.min(...ys)
        m.quad([q.pts[0][0], ys[0], q.pts[0][1]], [q.pts[1][0], ys[1], q.pts[1][1]], [q.pts[2][0], ys[2], q.pts[2][1]], [q.pts[3][0], ys[3], q.pts[3][1]], col)
      }
    }
  }

  // --- the walking graph and the places people go ------------------------------------------------------
  const nav = buildNav(streets, ground)
  const nearest = nearestNodeFinder(nav.nodes)
  for (const s of poiSites) {
    const node = nearest(s.c[0], s.c[1], s.r + 60)
    if (node >= 0) pois.push({ id: s.id, type: s.type, name: s.name, node, x: s.c[0], z: s.c[1], r: s.r, from: s.life.from, to: s.life.to })
  }
  const homes: GeneratedCity['homes'] = []
  for (let i = 0; i < lots.length; i += Math.max(1, Math.floor(lots.length / 5000))) {
    if (lots[i].trade && lots[i].works) continue
    const n = nearest(lots[i].c[0], lots[i].c[1], 40)
    if (n >= 0) homes.push({ node: n, from: lots[i].life.from, to: lots[i].life.to, lot: i })
  }
  // the houses, compactly, for the people and the shops in them
  const streetIndex = new Map(planStreets.map((s, i) => [s.id, i]))
  const lotData: GeneratedCity['lots'] = {
    f: new Float32Array(lots.length * 8), district: new Int32Array(lots.length), street: new Int32Array(lots.length),
    trade: lots.map(l => l.trade ?? ''), works: new Uint8Array(lots.length), name: lots.map(l => l.name ?? ''),
  }
  lots.forEach((l, i) => {
    lotData.f.set([l.c[0], l.c[1], l.rot, l.w, l.d, l.life.from, l.life.to, l.floors], i * 8)
    lotData.district[i] = lotDistrict[i] ?? -1
    lotData.street[i] = l.street ? streetIndex.get(l.street) ?? -1 : -1
    lotData.works[i] = l.works ? 1 : 0
  })
  const gates = gateNodes.map(g => nearest(g.p[0], g.p[1], 60)).filter(n => n >= 0)
  const gateList = gateNodes
    .map(g => ({ node: nearest(g.p[0], g.p[1], 60), name: g.name, x: g.p[0], z: g.p[1], from: g.life.begun, to: g.life.to }))
    .filter(g => g.node >= 0)

  // trees, grouped by kind
  const byKind = new Map<TreeKind, number[]>()
  for (const t of treeList) {
    let a = byKind.get(t.kind)
    if (!a) byKind.set(t.kind, (a = []))
    a.push(t.x, t.y, t.z, t.s, t.r, t.from, t.to)
  }
  const trees = [...byKind.entries()].map(([kind, a]) => ({ kind, data: new Float32Array(a) }))

  const groundData = groundMesh(cover)
  const far = farLand(ground, biome, era, rng, seaLevel, plan.far_terrain)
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
  const surfaceReliefChunks = new Set<string>()
  const groundPaving = [GroundSurface.Basalt, GroundSurface.Cobbles, GroundSurface.Flagstones]
  for (let k = 0; k < groundData.sBase.length; k++) {
    if (!groundPaving.includes(groundData.sBase[k]) && !groundPaving.includes(groundData.s1[k]) && !groundPaving.includes(groundData.s2[k])) continue
    surfaceReliefChunks.add(`${Math.floor(groundData.positions[k * 3] / CHUNK)},${Math.floor(groundData.positions[k * 3 + 2] / CHUNK)}`)
  }
  const chunkKeys = new Set([...chunks.keys(), ...surfaceReliefChunks])
  const builtChunks = [...chunkKeys].filter(key => {
    const m = chunks.get(key)
    return !!m && (m.vertexCount > 0 || detailChunks.has(key) || reliefChunks.has(key)) || surfaceReliefChunks.has(key)
  }).map(key => {
    const [i, j] = key.split(',').map(Number)
    const m = chunks.get(key) ?? chunkFor(i * CHUNK, j * CHUNK)
    const mesh = m.build()
    const f = farChunks.get(key)
    return { key, mesh, far: f && f.vertexCount > 0 ? f.build() : mesh, detailSolids: detailChunks.get(key), groundRelief: reliefChunks.get(key), groundSurfaceRelief: surfaceReliefChunks.has(key) }
  })
  const triangles = builtChunks.reduce((n, c) => n + c.mesh.indices.length / 3, 0) + groundData.indices.length / 3
  return {
    window: [w0, w1], era: { id: era.id, name: era.name, culture: era.culture },
    lots: lotData,
    districts: districts.map(c => ({ id: c.d.id, name: c.d.name ?? '', use: c.d.use ?? 'residential', wealth: c.d.wealth ?? 0.4, culture: c.culture, own: !!c.d.culture, from: c.life.from, to: c.life.to })),
    streetNames: planStreets.map(s => ({ id: s.id, name: s.name ?? '' })),
    sites,
    chunks: builtChunks, chunkSize: CHUNK, ground: groundData, groundRelief, wetAt, far, water: waterMesh.build(), lifeTable: lifeTable.done(), trees, props, smoke: new Float32Array(smokeList), nav, pois, homes, gates, gateList, labels,
    extent, voxel: VOXEL, seaLevel, biome: biomeName,
    stats: { buildings: buildingCount, landmarks: landmarkCount, streetsKm: Math.round(streetLen / 100) / 10, triangles, trees: treeList.length, props: propList.length, gaps: gaps.cells, ms: Date.now() - t0 },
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
