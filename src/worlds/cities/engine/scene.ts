// Pure vanilla Three.js scene builder & simulation controller for Mused historical cities.
// Replaces the React Three Fiber / Router wrapper (`CityView.tsx`) with a framework-agnostic
// Three.js `Group` + update/pick/timeline controller compatible with Three 0.187+ and Next.js.
import { withBasePath } from '../../../lib/appBasePath'
import {
  AmbientLight,
  BufferAttribute,
  BufferGeometry,
  type Camera,
  Color,
  type DataTexture,
  DirectionalLight,
  Fog,
  Frustum,
  Group,
  HemisphereLight,
  type Material,
  Matrix4,
  Mesh,
  type Object3D,
  Raycaster,
  ShaderMaterial,
  Sphere,
  Vector2,
  Vector3,
} from 'three'
import { characterIndex, charactersFor, crowdTime, loadCharacter, type CharacterAsset } from './characters'
import { Crowd, type Society } from './crowd'
import type { DayPlanStop } from './dayPlan'
import { DayPlanRouteOverlay, type ProjectedRouteBadge, type RouteBounds } from './dayPlanRoute'
import { citizenToPerson, RomanPopulationRegistry } from './demographics'
import { buildFlows, type Flow } from './economy'
import { flowMesh, pickFlow } from './flowmap'
import { fetchBakedChunkDetail } from './bakedCity'
import { generateCity, type GenerateOptions, type GeneratedCity, type GroundMesh, type MeshData } from './generate'
import { makeFrame, toLocal, type Frame } from './geo'
import type { Ground } from './ground'
import { groundReliefForChunk, meshGroundRelief, type GroundReliefQuad, type GroundReliefSurface } from './groundRelief'
import { interiorEpochBucket } from './interiorEvolution'
import { RomanInteriorLibrary } from './interiorLibrary'
import { validateRomanInterior, type InteriorDestination, type RomanInterior, type RoomEvolutionPhase } from './interiors'
import { cityMaterial, cityUniforms, farMaterial, groundMaterial, lifeDepthMaterial, lifeTexture, waterMaterial } from './materials'
import { paletteFor } from './palette'
import { houseKind, Places, type LotInfo } from './places'
import { currentLifeTableSize, hydrateLifeTable, MeshBuilder, meshSolid, snapshotLifeTable, type Solid } from './solids'
import { roomRoleAndStory } from './stories'
import { PropLayer } from './propLayer'
import { CityLivingNatureLayer } from './livingNature'
import { CityNightGlowLayer } from './nightGlow'
import type { AgentEconomySnapshot, CityEconomySummary, ShopEconomySnapshot } from './livingWorld'
import type { InnerLifeSnapshot } from './npcBehavior'
import { BASELINE_REALITY_ID, RealityEngine } from './realityEngine'
import type {
  CounterfactualComparison,
  ForkPresetOptions,
  ForkRealityOptions,
  LotRealityState,
  RealityBranch,
  RealityPresetId,
  RealityYearState,
  SiteRealityState,
} from './realityTypes'
import { RealityVisualLayer, type RealityVisualStats } from './realityVisuals'
import { romanCalendarFor, type RomanCalendarDay } from './romanCalendar'
import { romanCampagnaHeightAt } from './romanTerrain'
import { AtmosphereLayer, disposeDistantHills, horizonColor, makeClouds, makeDistantHills, makeSkyDome, updateClouds, updateDistantHills, updateSky, type SkyState } from './sky'
import { SmokeLayer } from './smoke'
import { personFor, regionOf, type Person, type Region } from './society'
import { eraAt, hasTimeline, populationAt, timelineOf } from './time'
import { TreeLayer } from './trees'
import type { CityPlan, Timeline } from './types'
import { activePhaseAt, resolveAtlasAt, type AtlasClearing, type AtlasPhase, type AtlasStreet, type AtlasZone } from './urbanAtlas'
import { createEmptyWalkSurfaceData, createWalkSurfaceIndex, type WalkSurfaceIndex } from './walkSurface'
import {
  WORLD_CLOCK_EPOCH_MS,
  WORLD_DAY_SECONDS,
  worldAnimSecondsAt,
  worldDayIndexAt,
  worldHourAt,
  type WorldClockMode,
} from './worldClock'

export interface MusedCityCameraSpec {
  lat?: number
  lng?: number
  x?: number
  z?: number
  /** Absolute target elevation, used by elevated interior floors */
  targetY?: number
  /** Meters from target (default 320) */
  distance?: number
  /** Compass bearing in degrees (0 north, 90 east) */
  heading?: number
  /** Pitch in degrees (-90 straight down, default -48) */
  pitch?: number
}

export type MusedCitySelection =
  | { kind: 'person'; index: number; person: Person; activity: string; activityShown: string; carrying: string | null; schedule: DayPlanStop[]; inside?: InteriorDestination; economy?: AgentEconomySnapshot; innerLife?: InnerLifeSnapshot; x: number; y: number; z: number }
  | { kind: 'lot'; index: number; lot: LotInfo; shopEconomy?: ShopEconomySnapshot; realityState?: LotRealityState; x: number; z: number }
  | { kind: 'site'; index: number; site: GeneratedCity['sites'][number]; realityState?: SiteRealityState }
  | { kind: 'flow'; index: number; flow: Flow }
  | {
      kind: 'atlas'
      x: number
      z: number
      title: string
      latinTitle?: string
      category: string
      prediction: string
      dominantTrades: string[]
      zone?: AtlasZone
      street?: AtlasStreet
      clearing?: AtlasClearing
      activePhase?: AtlasPhase
      phases: AtlasPhase[]
    }

export interface ProjectedAtlasLabel {
  id: string
  kind: 'zone' | 'park' | 'street' | 'clearing' | 'site' | 'lot' | 'village' | 'city' | 'forest' | 'region' | 'road'
  category: string
  name: string
  subtitle: string
  x: number
  y: number
  worldX: number
  worldZ: number
  priority: number
  lotIndex?: number
  siteIndex?: number
  /** the label under the pointer: drawn with its second line, everything else is a quiet name */
  focus?: boolean
}

export interface MusedInteriorView {
  key: string
  title?: string
  buildingKind?: string
  year?: number
  lot?: number
  siteId?: string
  center: [number, number]
  w: number
  d: number
  rot: number
  activeFloor: number
  floors: {
    index: number
    y: number
    rooms: {
      id: string
      name: string
      nameShown: string
      kind: string
      role: string
      story: string
      purpose: string
      purposeHistory: RoomEvolutionPhase[]
    }[]
  }[]
  occupants: { index: number; name: string; occupation: string; room: string; roomId?: string; activity: string }[]
}

export interface ProjectedInteriorRoomLabel {
  id: string
  x: number
  y: number
  visible: boolean
  nameShown: string
  kind: string
  role: string
  story: string
  purpose: string
  occupantCount: number
}

export interface AtlasLabelProjectionOptions {
  leftInset?: number
  rightInset?: number
  topInset?: number
  bottomInset?: number
  avoidBoxes?: { x: number; y: number; hw: number; hh: number }[]
  /** where the pointer is over the view (px), or null: the place under it is named on demand */
  pointer?: { x: number; y: number } | null
}

export interface RoomLabelProjectionOptions {
  leftInset?: number
  rightInset?: number
  topInset?: number
  bottomInset?: number
}

const INTERIOR_WATER_COLORS = new Set(['#4b91a6', '#669ca0', '#477f9c'])

export interface BuildMusedCitySceneOptions extends GenerateOptions {
  /** Initial simulated hour of day [0..24), default 15.25 (or live synced world clock when `clockMode === 'live'`) */
  hour?: number
  /** Whether the 24-hour clock tracks the shared UTC world clock (`'live'`) or runs locally (`'local'`) */
  clockMode?: WorldClockMode
  /** Real seconds per 24-hour Roman day (default WORLD_DAY_SECONDS = 720s) */
  daySeconds?: number
  /** Server clock offset (`serverNowMs - localNowMs`) for live world-clock synchronization */
  clockOffsetMs?: number
  /** Explicit Roman calendar day index override (for deterministic testing / season inspection) */
  calendarDayIndex?: number
  /** Maximum simulated crowd agents (default 1500) */
  maxPeople?: number
  /** Load low-poly GLB skeletal characters from `/worlds/cities/characters/` (default true; falls back to procedural figures) */
  loadGlbCharacters?: boolean
  /** Load instanced GLB street/harbor props from `/worlds/cities/props/` (default true) */
  loadGlbProps?: boolean
  /** Include sky dome, horizon cumulus rings, and volumetric atmosphere layer (default true) */
  includeSkyAndAtmosphere?: boolean
  /** Include sun/hemisphere/ambient lights on the root group (default true) */
  includeLights?: boolean
  /** Shadow map resolution (default 2048) */
  shadowMapSize?: number
  /** Show supply-chain flow ribbons initially (default false) */
  showGoodsFlows?: boolean
  /** Pre-baked canonical era data for the initial year (avoids client-side procedural city generation) */
  initialCity?: GeneratedCity
  /** Async networked loader for canonical pre-baked eras when crossing era boundaries */
  loadBakedEra?: (eraId: string) => Promise<GeneratedCity>
  /** When true, never call generateCity() in the client; require canonical pre-baked eras */
  bakedOnly?: boolean
}

export interface MusedCitySceneController {
  readonly group: Group
  readonly plan: CityPlan
  readonly timeline: Timeline
  readonly frame: Frame
  readonly region: Region
  readonly fog: Fog
  readonly horizonColor: Color
  readonly skyDome: Mesh | null
  readonly clouds: Group | null
  readonly distantHills: Group | null
  readonly atmosphere: AtmosphereLayer | null
  readonly sunLight: DirectionalLight | null
  readonly hemiLight: HemisphereLight | null
  readonly ambientLight: AmbientLight | null
  /** Current generated era data */
  readonly city: GeneratedCity
  readonly places: Places
  readonly flows: Flow[]
  readonly crowd: Crowd
  readonly demographics: RomanPopulationRegistry
  /** Current historical year */
  readonly year: number
  /** Current time of day [0..24) */
  readonly hour: number
  /** Whether the clock is currently synced to the shared live world clock or detached locally */
  readonly clockMode: WorldClockMode
  /** Real seconds per 24-hour simulated day */
  readonly daySeconds: number
  /** Active shared Roman calendar day (season, Nundinae, Ludi/feast, Mare Clausum, horae length) */
  readonly calendar: RomanCalendarDay
  /** Synchronized calendar-aware daylight factor [0..1] for post-processing exposure & bloom */
  readonly dayFactor: number
  /** Synchronized sun direction vector for post-processing volumetric light */
  readonly sunDirection: Vector3
  /** Ground elevation at local meters (x east, z south) */
  heightAt: (x: number, z: number) => number
  /** Canonical baked walkable surface index (slabs, fora, steps, bridge decks, solid obstacles) */
  readonly walkSurface: WalkSurfaceIndex
  /** Walkable architectural floor height at local (x, z) for the active year */
  walkHeightAt: (x: number, z: number, refY?: number) => number
  readonly interior: MusedInteriorView | null
  openInterior: (lotOrSite: number | string, floor?: number) => MusedInteriorView | null
  setInteriorFloor: (floor: number) => void
  closeInterior: () => void
  projectInteriorRoomLabels: (camera: Camera, width: number, height: number, opts?: RoomLabelProjectionOptions) => ProjectedInteriorRoomLabel[]
  /** Project distance-adaptive 3D labels for zones, merging villages, parks, guild quarters, streets, clearings & close-up shops */
  projectAtlasLabels: (camera: Camera, width: number, height: number, opts?: AtlasLabelProjectionOptions) => ProjectedAtlasLabel[]
  /** Inspect the Urban Atlas zone, street, piazza, park or clearing at any local (x, z) ground coordinate */
  selectAtlasPoint: (x: number, z: number) => MusedCitySelection | null
  /** Highlight a selected citizen's 24-hour day-plan route across the city */
  selectPerson: (agentIndex: number) => MusedCitySelection | null
  selectNearestResident: (x: number, z: number) => MusedCitySelection | null
  selectResidentForLot: (lotIndex: number) => MusedCitySelection | null
  clearSelectedRoute: () => void
  getSelectedRouteBounds: () => RouteBounds | null
  projectSelectedRouteBadges: (camera: Camera, width: number, height: number) => ProjectedRouteBadge[]
  /** Recommended initial RTS camera target & position over the city's civic heart */
  initialCameraPlacement: () => { position: Vector3; target: Vector3; maxDistance: number }
  /** Position any Three.js Camera (and optional Orbit/MapControls target) from lat/lng or local x/z */
  placeCamera: (camera: Camera, spec: MusedCityCameraSpec, targetOut?: Vector3) => Vector3
  /** Advance or jump to any year on the city's timeline (rebuilds seamlessly only when crossing an Era boundary) */
  setYear: (year: number) => void
  /** Async era-aware year jump: fetches canonical pre-baked era bundle when crossing an Era boundary */
  setYearAsync: (year: number) => Promise<void>
  /**
   * Time control: draw and label the city as it stood in `year` (the buildings' life windows only)
   * while its people, trade and interiors stay at `year` of the last setYear. Costs one uniform, so
   * the years can run every frame. Only within the loaded era (returns false otherwise); `null`
   * and every setYear clear it.
   */
  setViewYear: (year: number | null) => boolean
  /** Set time of day [0..24), optionally repositioning the crowd to their scheduled rooms/streets */
  setHour: (hour: number, repositionCrowd?: boolean) => void
  /** Switch between shared live UTC world-clock sync (`'live'`) and local time-travel (`'local'`) */
  setClockMode: (mode: WorldClockMode) => void
  /** Apply server time anchor (`serverNowMs - localNowMs`) and optional canonical cycle parameters */
  syncWorldClock: (clockOffsetMs: number, daySeconds?: number, epochMs?: number) => void
  /** Explicitly pin the Roman calendar day index (season, Nundinae, Ludi, Mare Clausum) */
  setCalendarDay: (dayIndex: number | null) => void
  /** Softly hold crowd agents that another visitor is currently conversing with */
  setEngagedAgents: (indices: Iterable<number>) => void
  /** Live personal inventory, purse, social graph & daily ledger for an agent at current hour */
  agentEconomy: (agentIndex: number) => AgentEconomySnapshot | null
  /** Live shop stock, prices, sales & customers for a lot at current hour */
  shopEconomy: (lotIndex: number) => ShopEconomySnapshot | null
  /** City-wide economic & social pulse for the current year and Roman hour */
  cityEconomy: () => CityEconomySummary | null
  /** Counterfactual reality branching & spatial-temporal urban simulation engine */
  readonly realities: RealityEngine
  /** Currently active reality branch ID (`'baseline'` by default) */
  readonly activeRealityId: string
  /** Latest evaluated counterfactual state snapshot for `(activeRealityId, year)` */
  readonly realityState: RealityYearState | null
  /** Fork a new counterfactual reality branch from `'baseline'` or any existing branch */
  forkReality: (options: ForkRealityOptions) => RealityBranch
  /** Fork a scientifically calibrated counterfactual scenario preset (invasion, plague, infinite_money, fire, etc.) */
  forkRealityPreset: (preset: RealityPresetId, options: ForkPresetOptions) => RealityBranch
  /** Switch the live 3D city, shaders, crowd, and economy instantaneously to another reality branch */
  setReality: (branchId: string) => RealityYearState
  /** Compare two reality branches year-by-year for causal treatment-effect analysis */
  compareRealities: (treatmentBranchId: string, controlBranchId?: string, years?: number[]) => CounterfactualComparison
  /** Inspect the simulated physical/operational state of any lot in the active reality */
  lotRealityState: (lotIndex: number) => LotRealityState | null
  /** Inspect the simulated physical/operational state of any monument/site in the active reality */
  siteRealityState: (siteId: string) => SiteRealityState | null
  /** Live 3D counterfactual overlay instance counts & GPU field statistics */
  realityVisualStats: () => RealityVisualStats
  /** Multiplier for 24-hour clock speed (default 1) */
  setTimeScale: (scale: number) => void
  /** Render selected agents through an external high-quality R15 rig instead of the crowd mesh */
  setHeroAgents: (indices: Iterable<number>) => void
  /** Toggle animated supply-chain goods ribbons */
  setShowGoodsFlows: (visible: boolean, pickedFlowIndex?: number) => void
  /** Per-frame simulation, shader uniform, LOD chunk culling, sun/sky, and crowd update */
  update: (dt: number, camera: Camera, focusTarget?: Vector3) => void
  /** Raycast/screen-space pick for residents, houses/shops, landmarks, and goods flows */
  pick: (px: number, py: number, camera: Camera, width: number, height: number) => MusedCitySelection | null
  /** Dispose all GPU geometries, textures, and materials owned by this scene */
  dispose: () => void
}

const NEAR_CHUNK = 360
const FAR_CHUNK = 920
const SHADOW_CHUNK = 280

const SUN_HIGH = new Color('#fff3dc')
// Golden afternoon sun: warm honey-apricot rather than saturated orange so clay roofs keep quiet families
const SUN_LOW = new Color('#ffbe78')
const HEMI_SKY = new Color('#96a8c8')
// a low sun's sky is hazed warm near the horizon: the fill on paving must not turn the squares lavender
const HEMI_SKY_LOW = new Color('#c9bcaf')
const HEMI_SCRATCH = new Color()
const HEMI_GROUND = new Color('#9c7358')
// Tiny Glade twilight cobalt-teal (G clearly above R so stone & plazas never turn lavender-plum at night)
const NIGHT_SKY = new Color('#366096')
const DUSK_SKY = new Color('#4c76ae')
const NIGHT_GROUND = new Color('#1a314e')
const DUSK_GROUND = new Color('#2a425e')
const NIGHT_BOUNCE = new Color('#26476d')
const BOUNCE_WARM = new Color('#f2c096')
const SMOKE_HAZE_COLOR = new Color('#5a4942')
const FIRE_SUN_COLOR = new Color('#e87b3a')
const FIRE_HORIZON_GLOW = new Color('#b8441e')
const PLAGUE_MIST_COLOR = new Color('#9da494')
const PROSPERITY_SUN_COLOR = new Color('#fff3d4')

/** Fetch a `CityPlan` JSON by slug (`rome` -> `/worlds/cities/plans/rome.json`) or full URL. */
export async function loadMusedCityPlan(slugOrUrl: string): Promise<CityPlan> {
  const url = slugOrUrl.includes('/') || slugOrUrl.endsWith('.json')
    ? withBasePath(slugOrUrl)
    : withBasePath(`/worlds/cities/plans/${slugOrUrl}.json`)
  const res = await fetch(url)
  if (!res.ok) {
    throw new Error(`Failed to load Mused city plan from ${url}: HTTP ${res.status}`)
  }
  return (await res.json()) as CityPlan
}

export function meshDataToGeometry(m: MeshData): BufferGeometry {
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(m.positions, 3))
  g.setAttribute('color', new BufferAttribute(m.colors, 3, true))
  if (m.surf?.length) g.setAttribute('surf', new BufferAttribute(m.surf, 4))
  if (m.base?.length) g.setAttribute('base', new BufferAttribute(m.base, 1))
  if (m.lifeId?.length) g.setAttribute('lifeId', new BufferAttribute(m.lifeId, 1))
  if (m.wdir?.length) g.setAttribute('wdir', new BufferAttribute(m.wdir, 1))
  g.setIndex(new BufferAttribute(m.indices, 1))
  g.computeBoundingSphere()
  return g
}

interface DetailReliefBuild {
  quads: readonly GroundReliefQuad[]
  chunkX: number
  chunkZ: number
  chunkSize: number
  ground: Pick<Ground, 'height' | 'wet'>
  surface: GroundReliefSurface
}

function detailChunkGeometry(solids: Solid[], center: [number, number], radius: number): BufferGeometry {
  const builder = new MeshBuilder()
  for (const solid of solids) {
    const p = solid.t === 'ext' ? solid.pts[0] : [solid.x, solid.z]
    if (Math.hypot(p[0] - center[0], p[1] - center[1]) > radius) continue
    meshSolid(builder, solid)
  }
  return meshDataToGeometry(builder.build())
}

function reliefChunkGeometry(relief: DetailReliefBuild): BufferGeometry {
  const builder = new MeshBuilder()
  const stones = groundReliefForChunk(relief.quads, relief.chunkX, relief.chunkZ, relief.chunkSize, relief.ground, relief.surface)
  for (const solid of stones) meshGroundRelief(builder, solid)
  return meshDataToGeometry(builder.build())
}

export function groundMeshToGeometry(m: GroundMesh): BufferGeometry {
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(m.positions, 3))
  g.setAttribute('cBase', new BufferAttribute(m.base, 3, true))
  g.setAttribute('c1', new BufferAttribute(m.c1, 3, true))
  g.setAttribute('c2', new BufferAttribute(m.c2, 3, true))
  g.setAttribute('sBase', new BufferAttribute(m.sBase, 1))
  g.setAttribute('s1', new BufferAttribute(m.s1, 1))
  g.setAttribute('s2', new BufferAttribute(m.s2, 1))
  g.setAttribute('l1', new BufferAttribute(m.l1, 2))
  g.setAttribute('l2', new BufferAttribute(m.l2, 2))
  g.setIndex(new BufferAttribute(m.indices, 1))
  g.computeVertexNormals()
  exaggerateRelief(g, RELIEF_SHADING)
  g.computeBoundingSphere()
  return g
}

/** how much steeper the ground is lit than it is: Rome's 30-60 m hills read from the overview, nothing moves */
const RELIEF_SHADING = 3.2

/** Tilt the ground's normals as if its slopes were `k` times steeper; shading only, the heights stay as they are. */
function exaggerateRelief(g: BufferGeometry, k: number) {
  const n = g.getAttribute('normal')
  for (let i = 0; i < n.count; i++) {
    const x = n.getX(i) * k, y = n.getY(i), z = n.getZ(i) * k
    const l = Math.hypot(x, y, z) || 1
    n.setXYZ(i, x / l, y / l, z / l)
  }
  n.needsUpdate = true
}

export function createGroundHeightSampler(g: GroundMesh): (x: number, z: number) => number {
  const n = Math.round(Math.sqrt(g.positions.length / 3))
  const half = -g.positions[0]
  const cell = g.positions[3] - g.positions[0]
  return (x: number, z: number) => {
    const fi = Math.max(0, Math.min(n - 1.001, (x + half) / cell))
    const fj = Math.max(0, Math.min(n - 1.001, (z + half) / cell))
    const i = Math.floor(fi)
    const j = Math.floor(fj)
    const tx = fi - i
    const tz = fj - j
    const h = (a: number, b: number) => g.positions[((j + b) * n + (i + a)) * 3 + 1]
    return (h(0, 0) * (1 - tx) + h(1, 0) * tx) * (1 - tz) + (h(0, 1) * (1 - tx) + h(1, 1) * tx) * tz
  }
}

const FOOT_SURFACE_CELL = 2
const FOOT_SURFACE_CACHE_LIMIT = 6
const INTERIOR_SURFACE_RANGE = 0.22

interface FootSurfaceEntry {
  positions: Float32Array
  lifeIds: Float32Array
  lifeTable: Float32Array
  cells: Map<number, number[]>
  world: Float32Array
}

function footCellKey(x: number, z: number): number {
  return (Math.floor(x / FOOT_SURFACE_CELL) << 16) ^ (Math.floor(z / FOOT_SURFACE_CELL) & 0xffff)
}

function visibleHierarchy(object: Object3D): boolean {
  for (let current: Object3D | null = object; current; current = current.parent) {
    if (!current.visible) return false
  }
  return true
}

class FootSurfaceCache {
  private entries = new Map<BufferGeometry, FootSurfaceEntry>()

  deleteGeometry(geometry: BufferGeometry) {
    this.entries.delete(geometry)
  }

  clear() {
    this.entries.clear()
  }

  private build(mesh: Mesh, lifeTable: Float32Array): FootSurfaceEntry {
    const geometry = mesh.geometry
    const position = geometry.getAttribute('position')
    const index = geometry.index
    const lifeId = geometry.getAttribute('lifeId')
    const positions: number[] = [], lifeIds: number[] = []
    const cells = new Map<number, number[]>()
    const a = new Vector3(), b = new Vector3(), c = new Vector3()
    const read = (vertex: number, out: Vector3) => {
      out.set(position.getX(vertex), position.getY(vertex), position.getZ(vertex)).applyMatrix4(mesh.matrixWorld)
    }
    const triangleCount = Math.floor((index?.count ?? position.count) / 3)
    for (let tri = 0; tri < triangleCount; tri++) {
      const ia = index ? index.getX(tri * 3) : tri * 3
      const ib = index ? index.getX(tri * 3 + 1) : tri * 3 + 1
      const ic = index ? index.getX(tri * 3 + 2) : tri * 3 + 2
      read(ia, a); read(ib, b); read(ic, c)
      const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z
      const vx = c.x - a.x, vy = c.y - a.y, vz = c.z - a.z
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
      if (ny / Math.max(1e-12, Math.hypot(nx, ny, nz)) < 0.72) continue
      const triangle = lifeIds.length
      positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z)
      lifeIds.push(lifeId ? lifeId.getX(ia) : -1)
      const minX = Math.min(a.x, b.x, c.x), maxX = Math.max(a.x, b.x, c.x)
      const minZ = Math.min(a.z, b.z, c.z), maxZ = Math.max(a.z, b.z, c.z)
      for (let x = Math.floor(minX / FOOT_SURFACE_CELL); x <= Math.floor(maxX / FOOT_SURFACE_CELL); x++) {
        for (let z = Math.floor(minZ / FOOT_SURFACE_CELL); z <= Math.floor(maxZ / FOOT_SURFACE_CELL); z++) {
          const key = (x << 16) ^ (z & 0xffff), list = cells.get(key)
          if (list) list.push(triangle)
          else cells.set(key, [triangle])
        }
      }
    }
    return { positions: Float32Array.from(positions), lifeIds: Float32Array.from(lifeIds), lifeTable, cells, world: Float32Array.from(mesh.matrixWorld.elements) }
  }

  sample(mesh: Mesh, x: number, z: number, year: number, lifeTable: Float32Array): number | null {
    mesh.updateWorldMatrix(true, false)
    let entry = this.entries.get(mesh.geometry)
    if (entry && entry.world.some((value, i) => value !== mesh.matrixWorld.elements[i])) {
      this.entries.delete(mesh.geometry)
      entry = undefined
    }
    if (!entry) {
      entry = this.build(mesh, lifeTable)
      this.entries.set(mesh.geometry, entry)
      if (this.entries.size > FOOT_SURFACE_CACHE_LIMIT) this.entries.delete(this.entries.keys().next().value!)
    } else {
      this.entries.delete(mesh.geometry)
      this.entries.set(mesh.geometry, entry)
    }
    const triangles = entry.cells.get(footCellKey(x, z))
    if (!triangles) return null
    let best: number | null = null
    for (const tri of triangles) {
      const o = tri * 9, p = entry.positions
      const ax = p[o], az = p[o + 2], bx = p[o + 3], bz = p[o + 5], cx = p[o + 6], cz = p[o + 8]
      const den = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz)
      if (Math.abs(den) < 1e-10) continue
      const wa = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / den
      const wb = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / den
      const wc = 1 - wa - wb
      if (wa < -1e-7 || wb < -1e-7 || wc < -1e-7) continue
      const lifeIndex = entry.lifeIds[tri] * 4
      let rise = 1, ground = 0
      if (lifeIndex >= 0) {
        if (lifeIndex + 3 >= entry.lifeTable.length) continue
        const life = entry.lifeTable
        if (year < life[lifeIndex] || year >= life[lifeIndex + 2]) continue
        ground = life[lifeIndex + 3]
        rise = life[lifeIndex + 1] > life[lifeIndex]
          ? Math.max(0, Math.min(1, (year - life[lifeIndex]) / Math.max(0.001, life[lifeIndex + 1] - life[lifeIndex])))
          : 1
      }
      const ya = ground + (p[o + 1] - ground) * rise
      const yb = ground + (p[o + 4] - ground) * rise
      const yc = ground + (p[o + 7] - ground) * rise
      const y = wa * ya + wb * yb + wc * yc
      if (best === null || y > best) best = y
    }
    return best
  }
}

interface EraRuntime {
  city: GeneratedCity
  eraGroup: Group
  chunksGroup: Group
  chunkGeometries: { near: BufferGeometry; far: BufferGeometry | null }[]
  groundGeo: BufferGeometry
  farGeo: BufferGeometry
  waterGeo: BufferGeometry
  cityMat: Material
  depthMat: Material
  groundMat: Material
  farMat: Material
  waterMat: Material
  lifeTex: DataTexture
  trees: TreeLayer
  props: PropLayer | null
  livingNature: CityLivingNatureLayer
  nightGlow: CityNightGlowLayer
  realityVisuals: RealityVisualLayer
  smoke: SmokeLayer
  places: Places
  interiors: RomanInteriorLibrary
  flows: Flow[]
  society: Society
  crowd: Crowd
  peakPopInEra: number
  heightAt: (x: number, z: number) => number
  walkSurface: WalkSurfaceIndex
  flowOverlay: Mesh | null
  flowsRouted: number
  detailMeshesBuilt: number
  detailGeometries: BufferGeometry[]
  footSurfaces: FootSurfaceCache
  dispose: () => void
}

/**
 * Build a complete, interactive vanilla Three.js historical city scene from any Mused `CityPlan`.
 */
export function buildMusedCityScene(plan: CityPlan, options: BuildMusedCitySceneOptions = {}): MusedCitySceneController {
  const timeline = timelineOf(plan)
  const timed = hasTimeline(plan)
  const clampYear = (y: number) => (timed ? Math.max(timeline.start, Math.min(timeline.end, y)) : y)
  let currentYear = clampYear(options.year ?? timeline.default)
  /** the year the city is drawn and labelled at while the time control runs (see setViewYear) */
  let viewYearOverride: number | null = null
  const shownYear = () => viewYearOverride ?? currentYear
  const heroAgentIndices = new Set<number>()
  const engagedAgentIndices = new Set<number>()
  let daySeconds = Math.max(60, options.daySeconds ?? WORLD_DAY_SECONDS)
  let epochMs = WORLD_CLOCK_EPOCH_MS
  let clockOffsetMs = options.clockOffsetMs ?? 0
  let clockMode: WorldClockMode = options.clockMode ?? (options.hour !== undefined ? 'local' : 'live')
  let calendarDayOverride: number | null = options.calendarDayIndex !== undefined ? Math.floor(options.calendarDayIndex) : null
  const resolveCalendarDayIndex = () =>
    calendarDayOverride !== null
      ? calendarDayOverride
      : clockMode === 'live'
        ? worldDayIndexAt(Date.now() + clockOffsetMs, daySeconds, epochMs)
        : 0
  let calendarDayIndex = resolveCalendarDayIndex()
  let currentHour = clockMode === 'live'
    ? worldHourAt(Date.now() + clockOffsetMs, daySeconds, epochMs)
    : (options.hour ?? 15.25)
  let timeScale = 1.0
  let showGoods = options.showGoodsFlows ?? false
  let pickedFlow = -1
  let selectedAgentIndex = -1
  let disposed = false

  const frame = makeFrame(plan.center)
  const region = regionOf(plan.center)
  const demographics = new RomanPopulationRegistry()
  const routeOverlay = new DayPlanRouteOverlay()
  const root = new Group()
  root.name = `MusedCity_${plan.name}`
  root.add(routeOverlay.group)

  const includeSky = options.includeSkyAndAtmosphere !== false
  const includeLights = options.includeLights !== false
  const maxPeople = options.maxPeople ?? 1500
  const loadGlbChars = options.loadGlbCharacters !== false && typeof fetch !== 'undefined'
  const loadGlbProps = options.loadGlbProps !== false && typeof fetch !== 'undefined'

  const skyDome = includeSky ? makeSkyDome() : null
  let clouds: Group | null = null
  let atmosphere: AtmosphereLayer | null = null
  if (skyDome) root.add(skyDome)

  let hemiLight: HemisphereLight | null = null
  let ambientLight: AmbientLight | null = null
  let sunLight: DirectionalLight | null = null
  let bounceLight: DirectionalLight | null = null

  if (includeLights) {
    hemiLight = new HemisphereLight('#98a7c6', '#aa7354', 1.25)
    ambientLight = new AmbientLight('#8c9db0', 0.34)
    sunLight = new DirectionalLight('#ff9b50', 2.85)
    sunLight.castShadow = true
    const mapSz = options.shadowMapSize ?? 2048
    sunLight.shadow.mapSize.set(mapSz, mapSz)
    sunLight.shadow.bias = -0.00032
    sunLight.shadow.normalBias = 0.06
    sunLight.shadow.radius = 2.0
    sunLight.shadow.camera.left = -220
    sunLight.shadow.camera.right = 220
    sunLight.shadow.camera.top = 220
    sunLight.shadow.camera.bottom = -220
    sunLight.shadow.camera.near = 10
    sunLight.shadow.camera.far = 4200
    // Villa Rustica opposite-azimuth warm stucco/terracotta radiosity fill (zero harsh murky grey shadows!)
    bounceLight = new DirectionalLight('#ffb98a', 0.44)
    bounceLight.castShadow = false
    root.add(hemiLight, ambientLight, sunLight, sunLight.target, bounceLight, bounceLight.target)
  }

  const skyState: SkyState = { day: 1, sun: new Vector3(0.5, 0.6, 0.45).normalize() }
  const horizon = new Color('#d9ebf3')
  const fog = new Fog('#d9ebf3', 280, 4800)

  const frustum = new Frustum()
  const projScreen = new Matrix4()
  const chunkSphere = new Sphere(new Vector3(), 280)
  const raycaster = new Raycaster()
  const ndc = new Vector2()

  const eraCityCache = new Map<string, GeneratedCity>()
  if (options.initialCity) eraCityCache.set(options.initialCity.era.id, options.initialCity)
  const inFlightEraLoads = new Map<string, Promise<GeneratedCity>>()
  let eraSwapSeq = 0

  const buildEraRuntime = (atYear: number, preloaded?: GeneratedCity): EraRuntime => {
    const targetEra = eraAt(timeline, atYear)
    let city = preloaded ?? eraCityCache.get(targetEra.id)
    if (!city) {
      if (options.bakedOnly) {
        throw new Error(
          `Canonical pre-baked era "${targetEra.id}" is not loaded yet. Use setYearAsync(${atYear}) to fetch it from the server.`,
        )
      }
      city = generateCity(plan, { ...options, year: atYear })
      eraCityCache.set(city.era.id, city)
    }
    hydrateLifeTable(city.lifeTable)
    const pal = paletteFor(city.era.culture)
    const voxel = plan.style === 'voxel'

    const eraGroup = new Group()
    eraGroup.name = `Era_${city.era.id}`

    const lifeTex = lifeTexture(city.lifeTable)
    cityUniforms.uLifeTex.value = lifeTex
    cityUniforms.uYear.value = atYear

    const cityMat = cityMaterial(city.voxel)
    const depthMat = lifeDepthMaterial()
    const groundMat = groundMaterial()
    const farMat = farMaterial()
    const waterMat = waterMaterial('#' + new Color(pal.water).lerp(new Color('#a4dddb'), 0.25).getHexString())

    const farGeo = meshDataToGeometry(city.far)
    farGeo.computeVertexNormals()
    const groundGeo = groundMeshToGeometry(city.ground)
    const waterGeo = meshDataToGeometry(city.water)

    const farMesh = new Mesh(farGeo, farMat)
    const groundMeshObj = new Mesh(groundGeo, groundMat)
    groundMeshObj.receiveShadow = true
    const waterMeshObj = new Mesh(waterGeo, waterMat)
    eraGroup.add(farMesh, groundMeshObj, waterMeshObj)

    const chunksGroup = new Group()
    const detailGeometries: BufferGeometry[] = []
    const chunkGeometries = city.chunks.map(c => ({
      key: c.key,
      near: meshDataToGeometry(c.mesh),
      far: c.far === c.mesh ? null : meshDataToGeometry(c.far),
      nearSolids: c.nearSolids,
      detailSolids: c.detailSolids,
      bakedDetailUrl: c.bakedDetailUrl,
      groundRelief: c.groundRelief,
      groundSurfaceRelief: c.groundSurfaceRelief,
    }))
    const nearChunks = new Map<string, Mesh>()
    for (const c of chunkGeometries) {
      const [i, j] = c.key.split(',').map(Number)
      const center = new Vector3((i + 0.5) * city.chunkSize, 0, (j + 0.5) * city.chunkSize)
      const near = new Mesh(c.near, cityMat)
      near.castShadow = true
      near.receiveShadow = true
      near.frustumCulled = false
      near.customDepthMaterial = depthMat
      near.userData.center = center
      near.userData.sourceChunk = c
      nearChunks.set(c.key, near)
      chunksGroup.add(near)
      if (c.far) {
        const far = new Mesh(c.far, cityMat)
        far.receiveShadow = true
        far.castShadow = false
        far.frustumCulled = false
        far.customDepthMaterial = depthMat
        far.userData.center = center
        far.userData.far = true
        far.visible = false
        near.userData.twin = far
        chunksGroup.add(far)
      }
    }
    eraGroup.add(chunksGroup)

    const trees = new TreeLayer(city.trees)
    const props = loadGlbProps ? new PropLayer(city.props) : null
    const smoke = new SmokeLayer(city.smoke)
    eraGroup.add(trees.group, smoke.group)
    if (props) eraGroup.add(props.group)

    let peakPopInEra = plan.population?.total ?? 20000
    if (timed) {
      let m = 0
      const [w0, w1] = city.window
      const lo = Math.max(timeline.start, w0)
      const hi = Math.min(timeline.end, w1)
      for (let k = 0; k <= 12; k++) {
        m = Math.max(m, populationAt(timeline, lo + ((hi - lo) * k) / 12))
      }
      if (m > 0) peakPopInEra = m
    }

    const heightAt = createGroundHeightSampler(city.ground)
    const walkSurface = createWalkSurfaceIndex({
      data: city.walkSurface ?? createEmptyWalkSurfaceData(),
      lifeTable: city.lifeTable,
      ground: city.ground,
      groundRelief: city.groundRelief,
      chunkSize: city.chunkSize,
      wetAt: city.wetAt,
      lots: city.lots,
    })
    const livingNature = new CityLivingNatureLayer(city, heightAt, walkSurface)
    const nightGlow = new CityNightGlowLayer(city, heightAt, walkSurface)
    const realityVisuals = new RealityVisualLayer(city, heightAt)
    eraGroup.add(livingNature.group, nightGlow.group, realityVisuals.group)
    const places = new Places(city, plan.name, region, demographics)
    const interiors = new RomanInteriorLibrary(city, heightAt, Math.round(atYear))
    const flowYear = Math.max(city.window[0], Math.min(city.window[1] - 1, Math.round(atYear)))
    const flows = buildFlows(city, flowYear, city.era.culture, i => places.tradeOfLot(i, flowYear))
    const society: Society = { flows, places, culture: city.era.culture, region, cityName: plan.name, interiors, demographics }
    const footSurfaces = new FootSurfaceCache()
    const sampleFootSurface = (x: number, z: number, fallbackY: number, inside: InteriorDestination | null): number | null => {
      if (inside) {
        const key = inside.lot !== undefined ? `lot:${inside.lot}` : `site:${inside.siteId ?? ''}`
        if (!activeInterior || activeInterior.plan.key !== key || activeInterior.activeFloor !== inside.floor) return null
        const floor = activeInterior.group.children.find(child => child.name === `Floor_${inside.floor}`)
        if (!floor?.visible) return null
        let best: number | null = null
        for (const child of floor.children) {
          const mesh = child as Mesh
          if (!mesh.isMesh || mesh.material !== cityMat || !visibleHierarchy(mesh)) continue
          const y = footSurfaces.sample(mesh, x, z, currentYear, city.lifeTable)
          if (y === null || Math.abs(y - fallbackY) > INTERIOR_SURFACE_RANGE) continue
          if (best === null || y > best) best = y
        }
        return best
      }
      if (!visibleHierarchy(groundMeshObj)) return null
      const key = `${Math.floor(x / city.chunkSize)},${Math.floor(z / city.chunkSize)}`
      const chunk = nearChunks.get(key)
      if (!chunk?.visible) return null
      const relief = chunk.userData.groundDetail as Mesh | undefined
      if (!relief || !visibleHierarchy(relief)) return null
      return footSurfaces.sample(relief, x, z, currentYear, city.lifeTable)
    }

    const shareForYear = (yr: number) =>
      timed ? Math.min(1, Math.sqrt(populationAt(timeline, yr) / Math.max(1, peakPopInEra))) : 1

    // Start immediately with procedural low-poly crowd figures so there is zero pop-in delay
    const crowd = new Crowd(city, plan, pal, voxel, maxPeople, [], peakPopInEra, flowYear, society, walkSurface)
    crowd.setDaySeconds(daySeconds)
    crowd.setCalendarDay(calendarDayIndex)
    crowd.setYear(Math.round(atYear), shareForYear(atYear))
    crowd.setSelectedAgent(selectedAgentIndex)
    crowd.setHeroAgents(heroAgentIndices)
    crowd.setEngagedAgents(engagedAgentIndices)
    crowd.repositionForHour(currentHour)
    crowd.setFootSurfaceSampler(sampleFootSurface)
    eraGroup.add(crowd.group)

    const rt: EraRuntime = {
      city,
      eraGroup,
      chunksGroup,
      chunkGeometries,
      groundGeo,
      farGeo,
      waterGeo,
      cityMat,
      depthMat,
      groundMat,
      farMat,
      waterMat,
      lifeTex,
      trees,
      props,
      livingNature,
      nightGlow,
      realityVisuals,
      smoke,
      places,
      interiors,
      flows,
      society,
      crowd,
      peakPopInEra,
      heightAt,
      walkSurface,
      flowOverlay: null,
      flowsRouted: 0,
      detailMeshesBuilt: 0,
      detailGeometries,
      footSurfaces,
      dispose: () => {
        for (const cg of chunkGeometries) {
          cg.near.dispose()
          cg.far?.dispose()
        }
        for (const geometry of detailGeometries) geometry.dispose()
        groundGeo.dispose()
        farGeo.dispose()
        waterGeo.dispose()
        cityMat.dispose()
        depthMat.dispose()
        groundMat.dispose()
        farMat.dispose()
        waterMat.dispose()
        lifeTex.dispose()
        interiors.clear()
        trees.dispose()
        props?.dispose()
        livingNature.dispose()
        nightGlow.dispose()
        realityVisuals.dispose()
        smoke.dispose()
        rt.crowd.setFootSurfaceSampler(null)
        rt.crowd.dispose()
        footSurfaces.clear()
        if (rt.flowOverlay) {
          rt.flowOverlay.geometry.dispose()
          ;(rt.flowOverlay.material as Material).dispose()
        }
      },
    }

    if (loadGlbChars) {
      const midYear = (city.window[0] + city.window[1]) / 2
      characterIndex().then(index =>
        Promise.all(charactersFor(index, city.era.culture, region, midYear).map(c => loadCharacter(c).catch(() => null)))
      ).then(loaded => {
        const assets = loaded.filter((a): a is CharacterAsset => a !== null)
        if (disposed || runtime !== rt || !assets.length) return
        eraGroup.remove(rt.crowd.group)
        rt.crowd.setFootSurfaceSampler(null)
        rt.crowd.dispose()
        const upgraded = new Crowd(city, plan, pal, voxel, maxPeople, assets, peakPopInEra, Math.round(currentYear), rt.society, walkSurface)
        upgraded.setDaySeconds(daySeconds)
        upgraded.setCalendarDay(calendarDayIndex)
        upgraded.setYear(Math.round(currentYear), shareForYear(currentYear))
        upgraded.setSelectedAgent(selectedAgentIndex)
        upgraded.setHeroAgents(heroAgentIndices)
        upgraded.setEngagedAgents(engagedAgentIndices)
        upgraded.setRealityState(currentRealityState)
        upgraded.repositionForHour(currentHour)
        upgraded.setFootSurfaceSampler(sampleFootSurface)
        rt.crowd = upgraded
        eraGroup.add(upgraded.group)
      }).catch(() => {})
    }

    // Hydrate the 266k multi-generational Roman population summary + era cohort asynchronously
    if (region === 'italy' && typeof fetch !== 'undefined') {
      Promise.all([
        demographics.loadSummary(),
        demographics.loadEraCohort(city.era.id),
      ]).then(() => {
        if (disposed || runtime !== rt) return
        rt.crowd.refreshDemographics()
        rt.crowd.repositionForHour(currentHour)
      }).catch(() => {})
    }

    return rt
  }

  let currentRealityState: RealityYearState | null = null
  let runtime = buildEraRuntime(currentYear)
  root.add(runtime.eraGroup)
  const realities = new RealityEngine(plan.name, runtime.city, timeline, frame, runtime.heightAt)

  const syncRealityState = (): RealityYearState => {
    realities.bindCity(runtime.city, runtime.heightAt)
    const nextState = realities.evaluate(realities.activeId, currentYear)
    currentRealityState = nextState
    runtime.realityVisuals.applyState(nextState)
    runtime.crowd.setRealityState(nextState)
    if (activeInterior) runtime.realityVisuals.group.visible = false
    return nextState
  }

  const forkReality = (forkOpts: ForkRealityOptions): RealityBranch => realities.fork(forkOpts)
  const forkRealityPreset = (preset: RealityPresetId, forkOpts: ForkPresetOptions): RealityBranch =>
    realities.forkPreset(preset, forkOpts)
  const setReality = (branchId: string): RealityYearState => {
    realities.setActiveBranch(branchId)
    return syncRealityState()
  }
  const compareRealities = (
    treatmentBranchId: string,
    controlBranchId = BASELINE_REALITY_ID,
    years?: number[],
  ): CounterfactualComparison => {
    realities.bindCity(runtime.city, runtime.heightAt)
    return realities.compareRealities(treatmentBranchId, controlBranchId, years)
  }
  const lotRealityState = (lotIndex: number): LotRealityState | null => {
    const st = currentRealityState ?? realities.evaluate(realities.activeId, currentYear)
    return st.getLotState(lotIndex)
  }
  const siteRealityState = (siteId: string): SiteRealityState | null => {
    const st = currentRealityState ?? realities.evaluate(realities.activeId, currentYear)
    return st.getSiteState(siteId)
  }
  const realityVisualStats = (): RealityVisualStats => runtime.realityVisuals.getStats()
  const distantHills = includeSky
    ? makeDistantHills(Math.max(42000, runtime.city.extent * 7.2))
    : null
  if (distantHills) root.add(distantHills)

  if (includeSky) {
    clouds = makeClouds(Math.max(9000, runtime.city.extent * 2.4))
    atmosphere = new AtmosphereLayer(plan.name, runtime.city.era.culture)
    root.add(clouds, atmosphere.group)
  }
  fog.far = Math.min(6000, runtime.city.extent * 2.2)

  const syncChunks = (camera: Camera, focusTarget?: Vector3) => {
    const focusDistance = focusTarget ? camera.position.distanceTo(focusTarget) : 0
    const groundRadius = Math.min(64, 24 + focusDistance * 0.18)
    const groundCenter: [number, number] = [focusTarget?.x ?? camera.position.x, focusTarget?.z ?? camera.position.z]
    const groundKey = `${Math.round(groundCenter[0] / 24)},${Math.round(groundCenter[1] / 24)},${Math.round(groundRadius / 8)}`
    const size = runtime.city.chunkSize
    projScreen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(projScreen)
    const camY = Math.max(0, camera.position.y)
    const nearCut = NEAR_CHUNK + camY * 0.35
    const farCut = Math.max(FAR_CHUNK + camY * 0.75, focusDistance * 4.0)
    const detailCut = Math.min(nearCut, 110 + focusDistance * 0.22)
    const shadowCut = SHADOW_CHUNK + camY * 0.25
    chunkSphere.radius = size * 0.85
    let builtArchitecture = false, builtGround = false
    // the nearest chunk whose streamed structure is still to be meshed
    let pendingStructure: Mesh | null = null, pendingDistance = Infinity

    for (const child of runtime.chunksGroup.children) {
      const m = child as Mesh
      if (m.userData.far) continue
      const twin = m.userData.twin as Mesh | undefined
      const c = m.userData.center as Vector3
      const d = Math.hypot(camera.position.x - c.x, camera.position.z - c.z) - size * 0.65
      if (d > farCut) {
        m.visible = false
        if (twin) twin.visible = false
        continue
      }
      if (d > size * 0.45) {
        chunkSphere.center.set(c.x, camY * 0.12, c.z)
        if (!frustum.intersectsSphere(chunkSphere)) {
          m.visible = false
          if (twin) twin.visible = false
          continue
        }
      }
      const source = m.userData.sourceChunk as {
        near?: BufferGeometry
        nearSolids?: Solid[]
        detailSolids?: Solid[]
        bakedDetailUrl?: string
        groundRelief?: GroundReliefQuad[]
        groundSurfaceRelief?: boolean
      }
      const wantsNear = d < nearCut || !twin
      const wantsDetail = wantsNear && d < detailCut
      // Pre-baked canonical chunks stream quantized base mesh + compact canonical solids over HTTP on demand.
      const failCount = (m.userData.bakedDetailFails as number | undefined) ?? 0
      const retryAfter = (m.userData.bakedDetailRetryAfter as number | undefined) ?? 0
      if (
        source.bakedDetailUrl &&
        (wantsNear || wantsDetail) &&
        !m.userData.bakedDetailLoading &&
        !m.userData.bakedDetailReady &&
        failCount < 3 &&
        performance.now() >= retryAfter
      ) {
        m.userData.bakedDetailLoading = true
        const targetRuntime = runtime
        const url = source.bakedDetailUrl
        fetchBakedChunkDetail(url)
          .then(({ mesh: baseMeshData, nearSolids, detailSolids }) => {
            if (disposed || targetRuntime !== runtime) return
            if (baseMeshData && baseMeshData.positions.length > 0) {
              const nextGeo = meshDataToGeometry(baseMeshData)
              const oldGeo = m.geometry
              m.geometry = nextGeo
              source.near = nextGeo
              oldGeo.dispose()
            }
            if (nearSolids?.length) source.nearSolids = nearSolids
            if (detailSolids?.length) source.detailSolids = detailSolids
            m.userData.bakedDetailReady = true
            m.userData.bakedDetailLoading = false
            m.userData.bakedDetailFails = 0
          })
          .catch(err => {
            const nextFails = failCount + 1
            m.userData.bakedDetailLoading = false
            m.userData.bakedDetailFails = nextFails
            m.userData.bakedDetailRetryAfter = performance.now() + Math.min(15000, 1000 * (1 << nextFails))
            console.error('[city] Failed to load canonical baked chunk detail:', url, err)
          })
      }
      // A chunk's modelled buildings are shown once its canonical payload is loaded and streamed; its distant hulls stand until then.
      const bakedLoaded = !source.bakedDetailUrl || m.userData.bakedDetailReady === true
      const structureReady = bakedLoaded && (!source.nearSolids?.length || m.userData.structure !== undefined)
      if (bakedLoaded && wantsNear && !structureReady && d < pendingDistance) { pendingStructure = m; pendingDistance = d }
      const near = wantsNear && (structureReady || !twin)
      m.visible = near
      m.castShadow = near && d < shadowCut
      if (twin) twin.visible = !near
      const structure = m.userData.structure as Mesh | undefined
      if (structure) structure.castShadow = m.castShadow

      if (bakedLoaded && !builtArchitecture && wantsDetail && m.userData.detailKey !== groundKey && source.detailSolids?.length) {
        const previous = m.userData.detailMesh as Mesh | undefined
        if (previous) {
          m.remove(previous)
          previous.geometry.dispose()
          runtime.detailGeometries = runtime.detailGeometries.filter(g => g !== previous.geometry)
        }
        const geometry = detailChunkGeometry(source.detailSolids, groundCenter, Math.min(110, 36 + focusDistance * 0.25))
        syncLifeTexture()
        const detail = new Mesh(geometry, runtime.cityMat)
        detail.customDepthMaterial = runtime.depthMat
        detail.receiveShadow = true
        detail.frustumCulled = false
        detail.name = 'Streamed_TinyGlade_Detail'
        m.add(detail)
        m.userData.detailMesh = detail
        m.userData.detailKey = groundKey
        runtime.detailGeometries.push(geometry)
        runtime.detailMeshesBuilt++
        builtArchitecture = true
      }
      const wantsGroundDetail = near && d < groundRadius + 30
      if (!builtGround && wantsGroundDetail && m.userData.groundKey !== groundKey && (source.groundRelief?.length || source.groundSurfaceRelief)) {
        const previous = m.userData.groundDetail as Mesh | undefined
        if (previous) {
          m.remove(previous)
          runtime.footSurfaces.deleteGeometry(previous.geometry)
          previous.geometry.dispose()
          runtime.detailGeometries = runtime.detailGeometries.filter(g => g !== previous.geometry)
        }
        const geometry = reliefChunkGeometry({
          quads: source.groundRelief ?? [],
          chunkX: Math.floor(c.x / size),
          chunkZ: Math.floor(c.z / size),
          chunkSize: size,
          ground: { height: runtime.heightAt, wet: (x, z) => runtime.city.wetAt([x, z]) },
          surface: { mesh: runtime.city.ground, year: currentYear, center: groundCenter, radius: groundRadius },
        })
        syncLifeTexture()
        const detail = new Mesh(geometry, runtime.cityMat)
        detail.customDepthMaterial = runtime.depthMat
        detail.receiveShadow = true
        detail.frustumCulled = false
        detail.name = 'Streamed_TinyGlade_Ground'
        m.add(detail)
        m.userData.groundDetail = detail
        m.userData.groundKey = groundKey
        runtime.detailGeometries.push(geometry)
        runtime.detailMeshesBuilt++
        builtGround = true
      }
      const detail = m.userData.detailMesh as Mesh | undefined
      if (detail) {
        detail.visible = wantsDetail
        detail.castShadow = wantsDetail && d < shadowCut
      }
      const groundDetail = m.userData.groundDetail as Mesh | undefined
      if (groundDetail) {
        groundDetail.visible = wantsGroundDetail
        groundDetail.castShadow = wantsGroundDetail && d < shadowCut
      }
    }
    if (pendingStructure) streamStructure(pendingStructure)
  }

  const syncLifeTexture = () => {
    const needed = currentLifeTableSize()
    const currentCap = runtime.lifeTex.image.width * runtime.lifeTex.image.height
    if (needed <= runtime.city.lifeTable.length / 4 && needed <= currentCap) return
    const nextTable = snapshotLifeTable()
    runtime.city.lifeTable = nextTable
    const prev = runtime.lifeTex
    runtime.lifeTex = lifeTexture(nextTable)
    cityUniforms.uLifeTex.value = runtime.lifeTex
    prev.dispose()
  }

  /** Mesh a chunk's streamed buildings a few milliseconds at a time, then show them in place of their hulls. */
  const STRUCTURE_BUDGET_MS = 9
  const streamStructure = (m: Mesh) => {
    const solids = (m.userData.sourceChunk as { nearSolids?: Solid[] }).nearSolids
    if (!solids?.length) return
    const builder = (m.userData.structureBuilder as MeshBuilder | undefined) ?? new MeshBuilder()
    m.userData.structureBuilder = builder
    let cursor = (m.userData.structureCursor as number | undefined) ?? 0
    const started = performance.now()
    while (cursor < solids.length) {
      const stop = Math.min(solids.length, cursor + 160)
      for (; cursor < stop; cursor++) meshSolid(builder, solids[cursor])
      if (performance.now() - started > STRUCTURE_BUDGET_MS) break
    }
    m.userData.structureCursor = cursor
    if (cursor < solids.length) return
    syncLifeTexture()
    const geometry = meshDataToGeometry(builder.build())
    const structure = new Mesh(geometry, runtime.cityMat)
    structure.customDepthMaterial = runtime.depthMat
    structure.receiveShadow = true
    structure.frustumCulled = false
    structure.name = 'Streamed_TinyGlade_Structure'
    m.add(structure)
    m.userData.structure = structure
    delete m.userData.structureBuilder
    runtime.detailGeometries.push(geometry)
    runtime.detailMeshesBuilt++
  }

  const rebuildFlowsForYear = (yr: number) => {
    const flowYear = Math.max(runtime.city.window[0], Math.min(runtime.city.window[1] - 1, Math.round(yr)))
    runtime.interiors.setYear(flowYear)
    runtime.flows = buildFlows(runtime.city, flowYear, runtime.city.era.culture, i => runtime.places.tradeOfLot(i, flowYear))
    runtime.society = { flows: runtime.flows, places: runtime.places, culture: runtime.city.era.culture, region, cityName: plan.name, interiors: runtime.interiors, demographics }
    runtime.crowd.setSociety(runtime.society, flowYear)
    runtime.flowsRouted = 0
    if (runtime.flowOverlay) {
      runtime.eraGroup.remove(runtime.flowOverlay)
      runtime.flowOverlay.geometry.dispose()
      ;(runtime.flowOverlay.material as Material).dispose()
      runtime.flowOverlay = null
    }
  }

  const clearGroundDetails = () => {
    const stale = new Set<BufferGeometry>()
    for (const child of runtime.chunksGroup.children) {
      const m = child as Mesh
      const detail = m.userData.groundDetail as Mesh | undefined
      if (!detail) continue
      m.remove(detail)
      stale.add(detail.geometry)
      runtime.footSurfaces.deleteGeometry(detail.geometry)
      detail.geometry.dispose()
      delete m.userData.groundDetail
      delete m.userData.groundKey
    }
    runtime.detailGeometries = runtime.detailGeometries.filter(g => !stale.has(g))
  }

  let activeInterior: { plan: RomanInterior; group: Group; activeFloor: number; targetRef: number | string } | null = null

  const interiorView = (): MusedInteriorView | null => {
    if (!activeInterior) return null
    const { plan, activeFloor } = activeInterior
    return {
      key: plan.key,
      title: plan.title,
      buildingKind: plan.buildingKind,
      year: plan.year,
      lot: plan.lot,
      siteId: plan.siteId,
      center: [...plan.center],
      w: plan.w,
      d: plan.d,
      rot: plan.rot,
      activeFloor,
      floors: plan.floors.map(floor => ({
        index: floor.index,
        y: floor.y,
        rooms: floor.rooms.map(room => {
          const lotCulture = plan.lot !== undefined ? runtime.places.cultureOfLot(plan.lot, runtime.city.era.culture) : runtime.city.era.culture
          const rs = roomRoleAndStory(room.kind, room.nameShown, room.purpose, floor.index, `${plan.key}|${room.id}|${Math.round(currentYear)}`, { culture: lotCulture, year: Math.round(currentYear) })
          return {
            id: room.id,
            name: room.name,
            nameShown: room.nameShown,
            kind: room.kind,
            role: rs.role,
            story: rs.story,
            purpose: room.purpose,
            purposeHistory: room.purposeHistory,
          }
        }),
      })),
      occupants: runtime.crowd.agentsInInterior(plan.key, activeFloor),
    }
  }

  const closeInterior = () => {
    if (!activeInterior) return
    runtime.eraGroup.remove(activeInterior.group)
    activeInterior.group.traverse(obj => {
      if ((obj as Mesh).isMesh) {
        runtime.footSurfaces.deleteGeometry((obj as Mesh).geometry)
        ;(obj as Mesh).geometry.dispose()
      }
    })
    activeInterior = null
    runtime.chunksGroup.visible = true
    if (runtime.props) runtime.props.group.visible = true
    runtime.livingNature.group.visible = true
    runtime.realityVisuals.group.visible = Boolean(currentRealityState && !currentRealityState.isBaseline)
    runtime.crowd.setInteriorLocation(null)
    if (selectedAgentIndex >= 0) routeOverlay.group.visible = true
  }

  const openInterior = (lotOrSite: number | string, initialFloor = 0): MusedInteriorView | null => {
    closeInterior()
    const yr = Math.round(currentYear)
    runtime.interiors.setYear(yr)
    const plan = typeof lotOrSite === 'number' ? runtime.interiors.lot(lotOrSite, yr) : runtime.interiors.site(lotOrSite, yr)
    const issues = validateRomanInterior(plan)
    if (issues.length) throw new Error(`Invalid Roman interior ${plan.key}: ${issues.join('; ')}`)
    const clampedFloor = plan.floors.some(f => f.index === initialFloor) ? initialFloor : 0
    const group = new Group()
    group.name = `Interior_${plan.key}`
    for (const floor of plan.floors) {
      const floorGroup = new Group()
      floorGroup.name = `Floor_${floor.index}`
      floorGroup.visible = floor.index === clampedFloor
      const builder = new MeshBuilder()
      const waterBuilder = new MeshBuilder()
      for (const room of floor.rooms) for (const solid of room.solids) {
        meshSolid(INTERIOR_WATER_COLORS.has(solid.c) ? waterBuilder : builder, solid)
      }
      let visibleLifeId = 0
      for (let k = 0; k < runtime.city.lifeTable.length; k += 4) {
        if (currentYear >= runtime.city.lifeTable[k + 1] && currentYear < runtime.city.lifeTable[k + 2]) {
          visibleLifeId = k / 4
          break
        }
      }
      const data = builder.build()
      data.lifeId.fill(visibleLifeId)
      const mesh = new Mesh(meshDataToGeometry(data), runtime.cityMat)
      mesh.customDepthMaterial = runtime.depthMat
      mesh.receiveShadow = true
      mesh.frustumCulled = false
      floorGroup.add(mesh)
      const waterData = waterBuilder.build()
      if (waterData.positions.length) {
        waterData.lifeId.fill(visibleLifeId)
        const water = new Mesh(meshDataToGeometry(waterData), runtime.waterMat)
        water.frustumCulled = false
        water.renderOrder = 2
        floorGroup.add(water)
      }
      group.add(floorGroup)
    }
    runtime.eraGroup.add(group)
    runtime.chunksGroup.visible = false
    if (runtime.props) runtime.props.group.visible = false
    runtime.livingNature.group.visible = false
    runtime.realityVisuals.group.visible = false
    routeOverlay.group.visible = false
    runtime.crowd.setInteriorLocation(plan.key, clampedFloor)
    activeInterior = { plan, group, activeFloor: clampedFloor, targetRef: lotOrSite }
    return interiorView()
  }

  const setInteriorFloor = (floor: number) => {
    if (!activeInterior || !activeInterior.plan.floors.some(candidate => candidate.index === floor)) return
    activeInterior.activeFloor = floor
    for (const child of activeInterior.group.children) child.visible = child.name === `Floor_${floor}`
    runtime.crowd.setInteriorLocation(activeInterior.plan.key, floor)
  }

  const projectInteriorRoomLabels = (
    camera: Camera,
    width: number,
    height: number,
    opts?: RoomLabelProjectionOptions,
  ): ProjectedInteriorRoomLabel[] => {
    if (!activeInterior || width <= 0 || height <= 0) return []
    const floor = activeInterior.plan.floors.find(f => f.index === activeInterior!.activeFloor)
    if (!floor) return []
    const occupants = runtime.crowd.agentsInInterior(activeInterior.plan.key, floor.index)
    const leftBound = Math.max(118, (opts?.leftInset ?? 0) + 118)
    const rightBound = Math.max(leftBound + 80, width - Math.max(128, (opts?.rightInset ?? 0) + 148))
    const topBound = Math.max(92, opts?.topInset ?? 92)
    const bottomBound = Math.max(topBound + 80, height - Math.max(136, opts?.bottomInset ?? 136))
    const v = new Vector3()
    const projected: ProjectedInteriorRoomLabel[] = floor.rooms.map(room => {
      v.set(room.center[0], floor.y + 1.85, room.center[1]).project(camera)
      const visible = v.z >= -1 && v.z <= 1 && v.x >= -1.05 && v.x <= 1.05 && v.y >= -1.05 && v.y <= 1.05
      const count = occupants.filter(o => o.roomId === room.id || o.room === room.nameShown).length
      const lotCulture = activeInterior!.plan.lot !== undefined ? runtime.places.cultureOfLot(activeInterior!.plan.lot, runtime.city.era.culture) : runtime.city.era.culture
      const rs = roomRoleAndStory(room.kind, room.nameShown, room.purpose, floor.index, `${activeInterior!.plan.key}|${room.id}|${Math.round(currentYear)}`, { culture: lotCulture, year: Math.round(currentYear) })
      return {
        id: room.id,
        x: Math.max(leftBound, Math.min(rightBound, (v.x * 0.5 + 0.5) * width)),
        y: Math.max(topBound, Math.min(bottomBound, (-v.y * 0.5 + 0.5) * height)),
        visible,
        nameShown: room.nameShown,
        kind: room.kind,
        role: rs.role,
        story: rs.story,
        purpose: room.purpose,
        occupantCount: count,
      }
    })
    // Iterative 2D screen-space separation so dense multi-room floor plans (insula flats + stairs) NEVER collide!
    const vis = projected.filter(r => r.visible)
    const minDx = 158
    const minDy = 46
    for (let iter = 0; iter < 6; iter++) {
      for (let i = 0; i < vis.length; i++) {
        for (let j = i + 1; j < vis.length; j++) {
          const a = vis[i], b = vis[j]
          const dx = b.x - a.x
          const dy = b.y - a.y
          if (Math.abs(dx) < minDx && Math.abs(dy) < minDy) {
            const pushY = (minDy - Math.abs(dy)) * 0.54
            const dirY = dy >= 0 ? 1 : -1
            a.y = Math.max(topBound, Math.min(bottomBound, a.y - dirY * pushY))
            b.y = Math.max(topBound, Math.min(bottomBound, b.y + dirY * pushY))
            if (Math.abs(dx) < minDx * 0.65) {
              const pushX = (minDx * 0.65 - Math.abs(dx)) * 0.25
              const dirX = dx >= 0 ? 1 : -1
              a.x = Math.max(leftBound, Math.min(rightBound, a.x - dirX * pushX))
              b.x = Math.max(leftBound, Math.min(rightBound, b.x + dirX * pushX))
            }
          }
        }
      }
    }
    return projected
  }

  const clearSelectedRoute = () => {
    selectedAgentIndex = -1
    runtime.crowd.setSelectedAgent(-1)
    routeOverlay.clear()
  }

  const selectPerson = (agentIndex: number): MusedCitySelection | null => {
    const info = runtime.crowd.agentInfo(agentIndex)
    if (!info) return null
    const yr = Math.round(currentYear)
    const culture = runtime.city.era.culture
    const home = runtime.places.homeLabel(info.lot, yr, culture)
    const homeShown = runtime.places.homeLabelShown(info.lot, yr, culture)
    const person = info.citizen
      ? citizenToPerson(info.citizen, home, homeShown, info.work?.label, info.work?.labelShown)
      : personFor({
          culture: info.lot >= 0 ? runtime.places.peopleCulture(info.lot) : culture,
          region,
          year: yr,
          role: info.role,
          body: info.body,
          seed: info.seed,
          home,
          homeShown,
          work: info.work ? { occupation: info.work.occupation, place: info.work.label, placeShown: info.work.labelShown } : undefined,
        })
    selectedAgentIndex = agentIndex
    runtime.crowd.setSelectedAgent(agentIndex)
    routeOverlay.setRoute(
      info.schedule,
      runtime.city.nav.nodes,
      (from, to) => runtime.crowd.route(from, to),
      (x, z) => runtime.walkSurface.heightAt(x, z, currentYear),
    )
    routeOverlay.updatePersonPosition(info.x, info.y, info.z, currentHour)
    return {
      kind: 'person',
      index: agentIndex,
      person,
      activity: info.activity,
      activityShown: info.activityShown,
      carrying: info.carrying,
      schedule: info.schedule,
      inside: info.inside,
      economy: runtime.crowd.agentEconomy(agentIndex, currentHour) ?? undefined,
      innerLife: info.innerLife,
      x: info.x,
      y: info.y,
      z: info.z,
    }
  }

  const selectNearestResident = (x: number, z: number): MusedCitySelection | null => {
    const idx = runtime.crowd.nearest(x, z, 600)
    const resolved = idx >= 0 ? idx : runtime.crowd.nearestActive(x, z, 3000)
    if (resolved < 0) return null
    return selectPerson(resolved)
  }

  const selectResidentForLot = (lotIndex: number): MusedCitySelection | null => {
    const idx = runtime.crowd.agentForLot(lotIndex)
    if (idx < 0) return null
    return selectPerson(idx)
  }

  const getSelectedRouteBounds = (): RouteBounds | null => routeOverlay.getRouteBounds()

  const projectSelectedRouteBadges = (camera: Camera, width: number, height: number): ProjectedRouteBadge[] =>
    routeOverlay.projectStopBadges(camera, width, height)

  const setYear = (year: number) => {
    const clamped = clampYear(year)
    viewYearOverride = null
    if (clamped === currentYear) {
      cityUniforms.uYear.value = currentYear
      return
    }
    const prevYear = currentYear
    const prevBucket = interiorEpochBucket(prevYear)
    const reopenTarget = activeInterior ? { ref: activeInterior.targetRef, floor: activeInterior.activeFloor } : null
    currentYear = clamped
    if (clockMode === 'live') {
      currentHour = worldHourAt(Date.now() + clockOffsetMs, daySeconds, epochMs)
    }
    const targetEra = eraAt(timeline, currentYear)
    if (timed && targetEra.id !== runtime.city.era.id) {
      closeInterior()
      clearSelectedRoute()
      engagedAgentIndices.clear()
      root.remove(runtime.eraGroup)
      runtime.dispose()
      runtime = buildEraRuntime(currentYear)
      root.add(runtime.eraGroup)
      if (atmosphere) {
        root.remove(atmosphere.group)
        atmosphere.dispose()
        atmosphere = new AtmosphereLayer(plan.name, runtime.city.era.culture)
        root.add(atmosphere.group)
      }
    } else {
      clearGroundDetails()
      const yr = Math.round(currentYear)
      const yearIntChanged = yr !== Math.round(prevYear)
      runtime.interiors.setYear(yr)
      if (yearIntChanged) {
        engagedAgentIndices.clear()
        runtime.crowd.setEngagedAgents(engagedAgentIndices)
        // Path-independent economy & work rebuild for exact `yr` so jumping from any year
        // yields the exact same flows, shops, and citizen day plans as opening directly on `yr`.
        rebuildFlowsForYear(yr)
      }
      if (timed) {
        const share = Math.min(1, Math.sqrt(populationAt(timeline, currentYear) / Math.max(1, runtime.peakPopInEra)))
        runtime.crowd.setYear(yr, share)
      }
      if (yearIntChanged) {
        runtime.crowd.repositionForHour(currentHour)
      }
      if (reopenTarget && interiorEpochBucket(currentYear) !== prevBucket) {
        openInterior(reopenTarget.ref, reopenTarget.floor)
      }
      if (selectedAgentIndex >= 0) {
        const info = runtime.crowd.agentInfo(selectedAgentIndex)
        if (info && !info.absent) {
          routeOverlay.setRoute(
            info.schedule,
            runtime.city.nav.nodes,
            (from, to) => runtime.crowd.route(from, to),
            (x, z) => runtime.walkSurface.heightAt(x, z, currentYear),
          )
        }
      }
    }
    cityUniforms.uYear.value = currentYear
    cityUniforms.uLifeTex.value = runtime.lifeTex
    if (realities.activeId !== BASELINE_REALITY_ID) {
      syncRealityState()
    } else {
      realities.bindCity(runtime.city, runtime.heightAt)
      currentRealityState = null
      runtime.realityVisuals.applyState(null)
    }
  }

  const setYearAsync = async (year: number): Promise<void> => {
    const clamped = clampYear(year)
    const targetEra = eraAt(timeline, clamped)
    if (timed && targetEra.id !== runtime.city.era.id && !eraCityCache.has(targetEra.id)) {
      if (options.loadBakedEra) {
        const seq = ++eraSwapSeq
        let pending = inFlightEraLoads.get(targetEra.id)
        if (!pending) {
          pending = options.loadBakedEra(targetEra.id).finally(() => {
            inFlightEraLoads.delete(targetEra.id)
          })
          inFlightEraLoads.set(targetEra.id, pending)
        }
        const loaded = await pending
        eraCityCache.set(loaded.era.id, loaded)
        if (disposed || seq !== eraSwapSeq) return
      } else if (options.bakedOnly) {
        throw new Error(
          `Canonical pre-baked era "${targetEra.id}" cannot be loaded without loadBakedEra.`,
        )
      }
    }
    if (!disposed) setYear(clamped)
  }

  const setViewYear = (year: number | null): boolean => {
    if (year === null) {
      viewYearOverride = null
      cityUniforms.uYear.value = currentYear
      return true
    }
    const clamped = clampYear(year)
    if (timed && eraAt(timeline, clamped).id !== runtime.city.era.id) return false
    viewYearOverride = clamped
    cityUniforms.uYear.value = clamped
    return true
  }

  const setHour = (hour: number, repositionCrowd = false) => {
    currentHour = ((hour % 24) + 24) % 24
    if (repositionCrowd) runtime.crowd.repositionForHour(currentHour)
  }

  const setClockMode = (mode: WorldClockMode) => {
    clockMode = mode
    if (mode === 'live') {
      const worldNowMs = Date.now() + clockOffsetMs
      currentHour = worldHourAt(worldNowMs, daySeconds, epochMs)
      if (calendarDayOverride === null) {
        calendarDayIndex = worldDayIndexAt(worldNowMs, daySeconds, epochMs)
        runtime.crowd.setCalendarDay(calendarDayIndex)
      }
      runtime.crowd.repositionForHour(currentHour)
    }
  }

  const syncWorldClock = (nextOffsetMs: number, nextDaySeconds?: number, nextEpochMs?: number) => {
    clockOffsetMs = nextOffsetMs
    if (nextDaySeconds !== undefined && Number.isFinite(nextDaySeconds) && nextDaySeconds >= 60) {
      daySeconds = nextDaySeconds
      runtime.crowd.setDaySeconds(daySeconds)
    }
    if (nextEpochMs !== undefined && Number.isFinite(nextEpochMs)) {
      epochMs = nextEpochMs
    }
    if (clockMode === 'live') {
      const worldNowMs = Date.now() + clockOffsetMs
      currentHour = worldHourAt(worldNowMs, daySeconds, epochMs)
      if (calendarDayOverride === null) {
        calendarDayIndex = worldDayIndexAt(worldNowMs, daySeconds, epochMs)
        runtime.crowd.setCalendarDay(calendarDayIndex)
      }
      runtime.crowd.repositionForHour(currentHour)
    }
  }

  const setCalendarDay = (dayIndex: number | null) => {
    calendarDayOverride = dayIndex === null ? null : Math.floor(dayIndex)
    calendarDayIndex = resolveCalendarDayIndex()
    runtime.crowd.setCalendarDay(calendarDayIndex)
  }

  const setEngagedAgents = (indices: Iterable<number>) => {
    engagedAgentIndices.clear()
    for (const index of indices) engagedAgentIndices.add(index)
    runtime.crowd.setEngagedAgents(engagedAgentIndices)
  }

  const setTimeScale = (scale: number) => {
    timeScale = Math.max(0, Math.min(60, scale))
  }

  const setShowGoodsFlows = (visible: boolean, pickedFlowIndex = -1) => {
    showGoods = visible
    pickedFlow = pickedFlowIndex
    if (!visible && runtime.flowOverlay) {
      runtime.flowOverlay.visible = false
    } else if (visible && runtime.flowOverlay) {
      runtime.flowOverlay.visible = true
      ;(runtime.flowOverlay.material as ShaderMaterial).uniforms.uPick.value = pickedFlow
    }
  }

  const defaultFocus = new Vector3()

  const update = (dt: number, camera: Camera, focusTarget?: Vector3) => {
    const clampedDt = Math.min(Math.max(dt, 0), 0.1)
    if (clockMode === 'live' && clampedDt > 0) {
      const worldNowMs = Date.now() + clockOffsetMs
      currentHour = worldHourAt(worldNowMs, daySeconds, epochMs)
      crowdTime.value = worldAnimSecondsAt(worldNowMs, epochMs)
      if (calendarDayOverride === null) {
        const nextDayIdx = worldDayIndexAt(worldNowMs, daySeconds, epochMs)
        if (nextDayIdx !== calendarDayIndex) {
          calendarDayIndex = nextDayIdx
          runtime.crowd.setCalendarDay(calendarDayIndex)
        }
      }
    } else {
      currentHour = (currentHour + (clampedDt * timeScale * 24) / daySeconds) % 24
      crowdTime.value += clampedDt
    }

    cityUniforms.uLifeTex.value = runtime.lifeTex
    cityUniforms.uYear.value = shownYear()
    cityUniforms.uTime.value += clampedDt

    const focusDistance = focusTarget ? camera.position.distanceTo(focusTarget) : 0
    syncChunks(camera, focusTarget)
    runtime.trees.update(camera.position, camera, focusDistance, shownYear())
    runtime.props?.update(camera.position, camera, shownYear(), focusDistance)
    runtime.smoke.update(camera.position, camera)

    if (timed) {
      const share = Math.min(1, Math.sqrt(populationAt(timeline, currentYear) / Math.max(1, runtime.peakPopInEra)))
      runtime.crowd.setYear(Math.round(currentYear), share)
    }
    runtime.crowd.update(clampedDt, currentHour, camera.position, camera)

    if (selectedAgentIndex >= 0) {
      const pos = runtime.crowd.position(selectedAgentIndex)
      if (pos) routeOverlay.updatePersonPosition(pos.x, pos.y, pos.z, currentHour)
    }
    routeOverlay.update(clampedDt > 0 ? clampedDt : 0.016, camera)

    if (showGoods) {
      if (runtime.flowsRouted < runtime.flows.length) {
        const budgetEnd = performance.now() + 5
        while (runtime.flowsRouted < runtime.flows.length && performance.now() < budgetEnd) {
          const f = runtime.flows[runtime.flowsRouted++]
          if (f.path === undefined) f.path = runtime.crowd.route(f.from.node, f.to.node)
        }
        if (runtime.flowOverlay) {
          runtime.eraGroup.remove(runtime.flowOverlay)
          runtime.flowOverlay.geometry.dispose()
          ;(runtime.flowOverlay.material as Material).dispose()
        }
        runtime.flowOverlay = flowMesh(runtime.flows, runtime.city.nav.nodes)
        if (runtime.flowOverlay) runtime.eraGroup.add(runtime.flowOverlay)
      }
      if (runtime.flowOverlay) {
        runtime.flowOverlay.visible = true
        const u = (runtime.flowOverlay.material as ShaderMaterial).uniforms
        u.uTime.value += clampedDt
        u.uPick.value = pickedFlow
      }
    }

    const cal = romanCalendarFor(currentYear, calendarDayIndex)
    const daySpan = Math.max(4, cal.duskHour - cal.dawnHour)
    const nightSpan = 24 - daySpan
    const a = currentHour >= cal.dawnHour && currentHour <= cal.duskHour
      ? ((currentHour - cal.dawnHour) / daySpan) * Math.PI
      : currentHour > cal.duskHour
        ? Math.PI + ((currentHour - cal.duskHour) / nightSpan) * Math.PI
        : Math.PI + ((currentHour + 24 - cal.duskHour) / nightSpan) * Math.PI
    const elev = Math.sin(a)
    const sunDir = skyState.sun.set(Math.cos(a), Math.max(-0.4, elev), 0.45).normalize()
    // Keep 20.4h blue-hour twilight distinct from 23.0h deep night while keeping 16.6h bright golden afternoon
    const twilightCarry = Math.max(0, Math.min(1, (elev + 0.74) / 0.74))
    const day = elev >= 0
      ? Math.max(0, Math.min(1, 0.42 + elev * 2.3))
      : 0.42 * twilightCarry * Math.sqrt(twilightCarry)
    const blueHour = elev < 0 ? Math.max(0, Math.min(1, (elev + 0.74) / 0.42)) : 0
    skyState.day = day
    cityUniforms.uNight.value = Math.max(0, Math.min(1, (0.52 - day) * 2.05))

    const target = focusTarget ?? defaultFocus.set(0, runtime.heightAt(0, 0), 0)
    runtime.livingNature.update(target, currentYear)
    runtime.nightGlow.update(clampedDt, currentYear, camera, target, runtime.crowd.getActiveLanterns())
    runtime.realityVisuals.update(clampedDt)
    if (skyDome) updateSky(skyDome, skyState)
    if (clouds) {
      clouds.visible = camera.position.y < 1450
      updateClouds(clouds, skyState, clampedDt)
    }
    if (distantHills) updateDistantHills(distantHills, skyState, target)
    if (atmosphere) atmosphere.update(target, skyState, cityUniforms.uTime.value)
    horizonColor(skyState, horizon)

    const rAtmo = currentRealityState && !currentRealityState.isBaseline ? currentRealityState.atmosphereMod : null
    if (rAtmo) {
      if (rAtmo.smokeHaze > 0.01) {
        horizon.lerp(SMOKE_HAZE_COLOR, Math.min(0.62, rAtmo.smokeHaze * 0.58))
      }
      if (rAtmo.fireGlow > 0.01) {
        horizon.lerp(FIRE_HORIZON_GLOW, Math.min(0.42, rAtmo.fireGlow * (0.16 + cityUniforms.uNight.value * 0.34)))
      }
      if (rAtmo.plaguePallor > 0.01) {
        horizon.lerp(PLAGUE_MIST_COLOR, Math.min(0.45, rAtmo.plaguePallor * 0.42))
      }
    }
    fog.color.copy(horizon)

    const lookDist = camera.position.distanceTo(target)
    const fogSmokeTighten = rAtmo ? 1 - Math.min(0.42, rAtmo.smokeHaze * 0.38 + rAtmo.plaguePallor * 0.16) : 1
    const isFarView = lookDist >= 1100 || camera.position.y >= 850
    const nearFog = rAtmo
      ? Math.max(160, lookDist * 1.25 * fogSmokeTighten)
      : isFarView
        ? Math.max(3200, lookDist * 1.45)
        : Math.max(320, lookDist * 1.35)
    const fogLimit = Math.min(72000, Math.max(26000, runtime.city.extent * 10.5))
    const farFog = rAtmo
      ? Math.min(fogLimit, nearFog + Math.max(7000, lookDist * 2.8) * fogSmokeTighten)
      : isFarView
        ? Math.min(fogLimit, nearFog + Math.max(34000, lookDist * 5.2))
        : Math.min(fogLimit, nearFog + Math.max(20000, lookDist * 3.8))
    // (a frozen scene has no time to ease in: the fog follows the camera at once, or a jump would leave it wrong)
    const fogEase = clampedDt > 0 ? Math.min(1, clampedDt * 3) : 1
    fog.near += (nearFog - fog.near) * fogEase
    fog.far += (farFog - fog.far) * fogEase

    if (sunLight) {
      sunLight.position.set(target.x + sunDir.x * 1600, target.y + Math.max(120, sunDir.y * 1600), target.z + sunDir.z * 1600)
      sunLight.target.position.copy(target)
      sunLight.target.updateMatrixWorld()
      const high = Math.max(0, Math.min(1, sunDir.y * 1.9))
      sunLight.intensity = day > 0.08
        ? 0.46 + day * (3.32 + Math.max(0, 1 - high) * 0.84)
        : 0.58 + blueHour * 0.34
      if (day > 0.14) sunLight.color.copy(SUN_LOW).lerp(SUN_HIGH, high)
      else sunLight.color.setRGB(0.34 + blueHour * 0.10, 0.58 + blueHour * 0.08, 0.86 + blueHour * 0.04)
      if (rAtmo) {
        if (rAtmo.smokeHaze > 0.01) {
          sunLight.color.lerp(FIRE_SUN_COLOR, Math.min(0.55, rAtmo.smokeHaze * 0.5))
          sunLight.intensity *= 1 - Math.min(0.32, rAtmo.smokeHaze * 0.3)
        }
        if (rAtmo.plaguePallor > 0.01) {
          sunLight.color.lerp(PLAGUE_MIST_COLOR, Math.min(0.32, rAtmo.plaguePallor * 0.28))
          sunLight.intensity *= 1 - Math.min(0.2, rAtmo.plaguePallor * 0.18)
        }
        if (rAtmo.prosperityGlow > 0.05) {
          sunLight.color.lerp(PROSPERITY_SUN_COLOR, Math.min(0.24, rAtmo.prosperityGlow * 0.22))
          sunLight.intensity *= 1 + Math.min(0.1, rAtmo.prosperityGlow * 0.08)
        }
      }

      const span = Math.max(85, Math.min(280, lookDist * 0.62))
      const sc = sunLight.shadow.camera
      if (Math.abs(sc.right - span) > 12) {
        sc.left = -span
        sc.right = span
        sc.top = span
        sc.bottom = -span
        sc.updateProjectionMatrix()
      }
    }
    if (bounceLight) {
      bounceLight.position.set(target.x - sunDir.x * 500, target.y + 220, target.z - sunDir.z * 500)
      bounceLight.target.position.copy(target)
      bounceLight.target.updateMatrixWorld()
      bounceLight.color.copy(BOUNCE_WARM).lerp(SUN_HIGH, 0.25)
      if (day < 0.35) {
        bounceLight.color.lerp(NIGHT_BOUNCE, 1 - day / 0.35)
      }
      bounceLight.intensity = (sunLight ? sunLight.intensity : 2.2) * (0.09 + 0.07 * Math.min(1, day * 2.5))
    }
    if (hemiLight) {
      hemiLight.intensity = 0.46 + blueHour * 0.22 + 0.50 * day
      const lowSun = 1 - Math.max(0, Math.min(1, sunDir.y * 1.9))
      HEMI_SCRATCH.copy(HEMI_SKY).lerp(HEMI_SKY_LOW, lowSun * 0.55)
      hemiLight.color.copy(NIGHT_SKY).lerp(DUSK_SKY, blueHour).lerp(HEMI_SCRATCH, day)
      hemiLight.groundColor.copy(NIGHT_GROUND).lerp(DUSK_GROUND, blueHour).lerp(HEMI_GROUND, day)
    }
    if (ambientLight) {
      ambientLight.intensity = 0.11 + blueHour * 0.06 + 0.08 * day
    }
    cityUniforms.uSunDir.value.copy(sunDir)
    cityUniforms.uSunColor.value.copy(sunLight ? sunLight.color : SUN_HIGH)
    cityUniforms.uSkyColor.value.copy(hemiLight ? hemiLight.color : HEMI_SKY).lerp(horizon, 0.35)
    cityUniforms.uFogColor.value.copy(horizon)
    cityUniforms.uSunIntensity.value = sunLight ? sunLight.intensity : 0.35 + day * 2.4
  }

  const initialCameraPlacement = () => {
    const y = currentYear
    const sites = runtime.city.sites
    const heart =
      sites.find(s => y >= s.from && y < s.to && (s.type === 'forum' || s.type === 'agora' || s.type === 'plaza')) ??
      sites.find(s => y >= s.from && y < s.to && Math.hypot(s.x, s.z) < 600) ??
      sites.find(s => y >= s.from && y < s.to)
    const tx = heart ? heart.x : 0
    const tz = heart ? heart.z : 0
    const ty = runtime.heightAt(tx, tz)
    const d = Math.min(340, Math.max(240, plan.radius_m * 0.14))
    const pitch = (-50 * Math.PI) / 180
    const heading = (28 * Math.PI) / 180
    const horiz = Math.cos(-pitch) * d
    const position = new Vector3(tx - Math.sin(heading) * horiz, ty + Math.sin(-pitch) * d, tz + Math.cos(heading) * horiz)
    const target = new Vector3(tx, ty, tz)
    const maxDistance = Math.min(820, Math.max(480, plan.radius_m * 0.35))
    return { position, target, maxDistance }
  }

  const placeCamera = (camera: Camera, spec: MusedCityCameraSpec, targetOut = new Vector3()): Vector3 => {
    const [tx, tz] =
      spec.lat !== undefined && spec.lng !== undefined
        ? toLocal(frame, [spec.lat, spec.lng])
        : [spec.x ?? 0, spec.z ?? 0]
    const ty = spec.targetY ?? runtime.heightAt(tx, tz)
    const d = spec.distance ?? 320
    const pitch = (Math.min(-5, Math.max(-89, spec.pitch ?? -48)) * Math.PI) / 180
    const heading = ((spec.heading ?? 28) * Math.PI) / 180
    const horiz = Math.cos(-pitch) * d
    camera.position.set(tx - Math.sin(heading) * horiz, ty + Math.sin(-pitch) * d, tz + Math.cos(heading) * horiz)
    targetOut.set(tx, ty, tz)
    camera.lookAt(targetOut)
    return targetOut
  }

  const pick = (px: number, py: number, camera: Camera, width: number, height: number): MusedCitySelection | null => {
    const yr = Math.round(currentYear)
    ndc.set((px / width) * 2 - 1, -(py / height) * 2 + 1)
    raycaster.setFromCamera(ndc, camera)
    const o = raycaster.ray.origin
    const d = raycaster.ray.direction
    let bestKind: 'lot' | 'site' | null = null
    let bestIdx = -1
    let bestT = rayGround(o, d, runtime.heightAt, runtime.city.extent * 3)

    const f = runtime.city.lots.f
    for (let i = 0; i < f.length / 8; i++) {
      if (yr < f[i * 8 + 5] || yr >= f[i * 8 + 6]) continue
      const x = f[i * 8]
      const z = f[i * 8 + 1]
      const t = rayBox(o, d, x, z, f[i * 8 + 2], f[i * 8 + 3], f[i * 8 + 4], runtime.heightAt(x, z) - 1, f[i * 8 + 7] * 3.4 + 3.5)
      if (t < bestT) {
        bestT = t
        bestKind = 'lot'
        bestIdx = i
      }
    }

    for (let i = 0; i < runtime.city.sites.length; i++) {
      const st = runtime.city.sites[i]
      if (yr < st.from || yr >= st.to) continue
      const t = rayBox(o, d, st.x, st.z, st.rot, st.L, st.W, runtime.heightAt(st.x, st.z) - 2, Math.max(3, st.H))
      const smallerInside =
        t < bestT + 25 &&
        bestKind === 'site' &&
        st.L * st.W < runtime.city.sites[bestIdx].L * runtime.city.sites[bestIdx].W
      if (t < bestT - 0.5 || smallerInside) {
        bestT = t
        bestKind = 'site'
        bestIdx = i
      }
    }

    const hitPerson = runtime.crowd.pick(px, py, camera, width, height)
    if (hitPerson && hitPerson.dist < bestT + 4) {
      const picked = selectPerson(hitPerson.index)
      if (picked) return picked
    }

    if (showGoods) {
      const fi = pickFlow(runtime.flows, runtime.city.nav.nodes, px, py, camera, width, height)
      if (fi >= 0) {
        clearSelectedRoute()
        return { kind: 'flow', index: fi, flow: runtime.flows[fi] }
      }
    }

    if (bestKind === 'lot' && bestIdx >= 0) {
      clearSelectedRoute()
      return {
        kind: 'lot',
        index: bestIdx,
        lot: runtime.places.lot(bestIdx, yr, runtime.city.era.culture),
        shopEconomy: runtime.crowd.shopEconomy(bestIdx, currentHour) ?? undefined,
        realityState: currentRealityState && !currentRealityState.isBaseline
          ? (currentRealityState.getLotState(bestIdx) ?? undefined)
          : undefined,
        x: f[bestIdx * 8],
        z: f[bestIdx * 8 + 1],
      }
    }
    if (bestKind === 'site' && bestIdx >= 0) {
      clearSelectedRoute()
      const st = runtime.city.sites[bestIdx]
      return {
        kind: 'site',
        index: bestIdx,
        site: st,
        realityState: currentRealityState && !currentRealityState.isBaseline
          ? (currentRealityState.getSiteState(st.id) ?? undefined)
          : undefined,
      }
    }
    if (bestT < Infinity) {
      const gx = o.x + d.x * bestT
      const gz = o.z + d.z * bestT
      const atlasSel = selectAtlasPoint(gx, gz)
      if (atlasSel) return atlasSel
    }
    clearSelectedRoute()
    return null
  }

  const selectAtlasPoint = (x: number, z: number): MusedCitySelection | null => {
    const atlas = runtime.city.atlas
    if (!atlas) return null
    const yr = Math.round(currentYear)
    const res = resolveAtlasAt(atlas, x, z, yr)
    if (!res.zone && !res.street && !res.clearing) return null
    clearSelectedRoute()
    const title = res.clearing && res.clearing.kind !== 'park_glade' && !res.isProtectedGreen
      ? res.clearing.name
      : res.street && (!res.zone || res.zone.priority < 70)
        ? res.street.name
        : res.zone?.name ?? res.clearing?.name ?? res.street?.name ?? 'Rome'
    const latinTitle = res.zone?.latinName ?? res.street?.latinName ?? res.clearing?.latinName
    const category = res.isProtectedGreen
      ? (res.zone?.category === 'cemetery' ? 'cemetery' : 'park_horti')
      : res.clearing && res.clearing.kind !== 'park_glade'
        ? res.clearing.kind
        : res.zone?.category ?? (res.street ? 'street' : 'district')
    const phases = res.zone?.phases.length
      ? res.zone.phases
      : res.clearing?.phases.length
        ? res.clearing.phases
        : res.street?.phases ?? []
    return {
      kind: 'atlas',
      x,
      z,
      title,
      latinTitle,
      category,
      prediction: res.prediction,
      dominantTrades: res.dominantTrades,
      zone: res.zone,
      street: res.street,
      clearing: res.clearing,
      activePhase: res.phase,
      phases,
    }
  }

  const projectAtlasLabels = (
    camera: Camera,
    width: number,
    height: number,
    opts?: AtlasLabelProjectionOptions,
  ): ProjectedAtlasLabel[] => {
    const atlas = runtime.city.atlas
    if (!atlas || width <= 0 || height <= 0) return []
    const yr = Math.round(shownYear())
    const camPos = camera.position
    const camAlt = Math.max(20, camPos.y - runtime.heightAt(camPos.x, camPos.z))
    const camRadial = Math.hypot(camPos.x, camPos.z)
    const isFarBack = camAlt >= 900 || camRadial > 2200
    const leftSafe = Math.max(24, opts?.leftInset ?? 0)
    const rightSafe = Math.max(24, opts?.rightInset ?? 0)
    const topSafeBase = Math.max(108, opts?.topInset ?? 108)
    const bottomSafe = Math.max(196, opts?.bottomInset ?? 196)
    const avoidBoxes = opts?.avoidBoxes ?? []
    const extentLim = runtime.city.extent - 50
    const elevAt = (wx: number, wz: number): number => {
      if (Math.abs(wx) <= extentLim && Math.abs(wz) <= extentLim) return runtime.heightAt(wx, wz)
      return plan.name === 'Rome' ? romanCampagnaHeightAt(wx, wz) : runtime.heightAt(wx, wz)
    }
    const v = new Vector3()
    const candidates: (ProjectedAtlasLabel & { sortScore: number })[] = []

    const project = (wx: number, wy: number, wz: number, topMin = topSafeBase): [number, number] | null => {
      v.set(wx, wy, wz).project(camera)
      if (v.z < -1 || v.z > 1) return null
      const sx = (v.x * 0.5 + 0.5) * width
      const sy = (-v.y * 0.5 + 0.5) * height
      // Safe HUD frame margins: pill anchors bottom-center (translateY -100%), refined with pill half-width below!
      if (sx < leftSafe + 40 || sx > width - rightSafe - 40 || sy < topMin || sy > height - bottomSafe) return null
      return [sx, sy]
    }

    // 1. Urban & Regional Atlas zones: Protected Parks, Guild Quarters, Districts + Extramural Villages,
    //    Nearby Cities, Forested Areas, Farming Plains, and Consular Roads on far-back zoom!
    for (const zn of atlas.zones) {
      if (yr < zn.from || yr >= zn.to) continue
      const ph = activePhaseAt(zn.phases, yr)
      if (!ph) continue
      const distCam = Math.hypot(zn.center[0] - camPos.x, zn.center[1] - camPos.z)
      const isRegional = zn.category === 'suburb_village' || zn.category === 'nearby_city'
        || zn.category === 'forest_region' || zn.category === 'farm_region'
        || zn.category === 'consular_road' || zn.category === 'river_hill'

      if (isRegional) {
        if (zn.category === 'nearby_city' || zn.category === 'river_hill') {
          if (!isFarBack && distCam > 4800) continue
          if (distCam > 44000) continue
        } else if (zn.category === 'forest_region' || zn.category === 'farm_region') {
          if (!isFarBack && distCam > 2400) continue
          if (distCam > 24000) continue
        } else {
          // Extramural villages & consular roads appear at both mid-Campagna and far-back views
          if (distCam > Math.max(2600, camAlt * 4.8)) continue
        }
      } else {
        if (zn.priority < 50 && camAlt < 210) continue
        if (distCam > Math.max(900, camAlt * 3.4)) continue
      }

      const gy = elevAt(zn.center[0], zn.center[1])
      const yLift = zn.category === 'nearby_city' ? 110
        : zn.category === 'forest_region' || zn.category === 'farm_region' || zn.category === 'river_hill' ? 55
          : zn.category === 'suburb_village' ? 32
            : zn.priority >= 95 ? 18 : 26
      const sp = project(zn.center[0], gy + yLift, zn.center[1], zn.category === 'nearby_city' ? 92 : 108)
      if (!sp) continue

      let kind: ProjectedAtlasLabel['kind'] = zn.priority >= 95 ? 'park' : 'zone'
      if (zn.category === 'suburb_village') kind = 'village'
      else if (zn.category === 'nearby_city') kind = 'city'
      else if (zn.category === 'forest_region') kind = 'forest'
      else if (zn.category === 'farm_region' || zn.category === 'river_hill') kind = 'region'
      else if (zn.category === 'consular_road') kind = 'road'

      const hasArrow = zn.name.includes('→')
      let shortName = hasArrow || zn.phases.length > 1
        ? (ph.latinLabel ?? zn.name.split('—')[0].trim())
        : zn.name.split('—')[0].trim()
      if (isRegional) {
        // Show clean era-aware historical place name on ALL regional cartographic badges (zero anachronistic names!)
        shortName = ph.label.replace(/\s*\(.*\)$/, '')
      } else {
        shortName = shortName
          .replace(/\s*\(.*\)$/, '')
          .replace(/\s+in the Vatican$/i, '')
          .replace(/^Public lawns of the northern\s+/i, '')
          .replace(/^Gardens of the Baths of Caracalla$/i, 'Caracalla Gardens')
          .replace(/^Vineyards and convent gardens of the\s+/i, 'Vineyards of the ')
          .replace(/^Vineyards and monasteries of the\s+/i, 'Vineyards of the ')
      }
      const isVillaEstate = /villa/i.test(zn.id) || /villa/i.test(shortName)
      const isPortCity = /ostia|portus/i.test(zn.id)
      const subtitle = zn.category === 'nearby_city'
        ? (isVillaEstate
          ? (yr >= 550 ? 'Ruined Imperial Villa' : 'Imperial Villa Estate')
          : isPortCity
            ? (ph.stage === 'medieval' ? 'Fortified River Port' : 'Maritime Port City')
            : ph.stage === 'medieval' ? 'Town · Medieval' : ph.stage === 'contracted' ? 'Town · Ruins' : 'Nearby City')
        : zn.category === 'suburb_village'
          ? (ph.stage === 'medieval' ? 'Extramural Borgo' : ph.stage === 'village' ? 'Outer Hamlet' : 'Suburbium')
          : zn.category === 'forest_region'
            ? (yr < -500 ? 'Primeval Forest' : 'Forest')
            : zn.category === 'farm_region'
              ? (yr < -350 ? 'Pastures & Clearings' : yr >= 540 ? 'Agro Romano' : zn.id.startsWith('orchard-') ? 'Vineyards & Olives' : 'Farmlands')
              : zn.category === 'consular_road'
                ? (yr < -312 ? 'Ancient Salt & Trade Track' : yr >= 550 ? 'Pilgrim & Trade Road' : 'Consular Highway')
                : zn.category === 'river_hill'
                  ? (ph.latinLabel ?? 'Region')
                  : ph.stage === 'village'
                    ? `Village · ${ph.label}`
                    : ph.stage === 'merging'
                      ? `Merging · ${ph.label}`
                      : ph.label

      // On far-back views, boost regional labels so nearby cities, forests, villages, farms & roads ALL shine cleanly!
      const farBoost = isFarBack && isRegional
        ? (kind === 'city' ? 280 : kind === 'forest' ? 235 : kind === 'village' ? 215 : kind === 'region' ? 195 : 165)
        : 0
      const distPenalty = isRegional ? distCam * 0.004 : distCam * 0.04
      candidates.push({
        id: zn.id,
        kind,
        category: zn.category,
        name: shortName,
        subtitle,
        x: sp[0],
        y: sp[1],
        worldX: zn.center[0],
        worldZ: zn.center[1],
        priority: zn.priority + (ph.stage === 'village' || ph.stage === 'merging' ? 12 : 0),
        sortScore: zn.priority * 10 + farBoost - distPenalty,
      })
    }

    // 2. Named historical streets & guild vici (medium and close zoom; skip generic village tracks from high altitude)
    if (camAlt < 680) {
      for (const st of atlas.streets) {
        if (yr < st.from || yr >= st.to) continue
        const isNamed = st.kind === 'consular_via' || st.kind === 'guild_vicus' || st.kind === 'clivus'
        if (!isNamed && camAlt > (yr < -625 ? 120 : 165)) continue
        if (yr < -625 && camAlt > 220 && st.id.startsWith('d:')) continue
        const distCam = Math.hypot(st.center[0] - camPos.x, st.center[1] - camPos.z)
        if (distCam > (isNamed ? 520 : 190)) continue
        const gy = runtime.heightAt(st.center[0], st.center[1])
        const sp = project(st.center[0], gy + 7, st.center[1])
        if (!sp) continue
        candidates.push({
          id: `st:${st.id}`,
          kind: 'street',
          category: st.kind,
          name: st.latinName,
          subtitle: st.name !== st.latinName ? st.name : (st.dominantTrades[0] ? `Guild street` : 'Street'),
          x: sp[0],
          y: sp[1],
          worldX: st.center[0],
          worldZ: st.center[1],
          priority: isNamed ? 68 : 44,
          sortScore: (isNamed ? 680 : 420) - distCam * 0.15,
        })
      }
    }

    // 3. Piazzas, Forum Forecourts, Park Glades, Market Courts & Neighborhood Clearings
    if (camAlt < 560) {
      for (const cl of atlas.clearings) {
        if (yr < cl.from || yr >= cl.to) continue
        if (cl.kind === 'forum_apron' && camAlt > 130) continue
        const major = cl.kind === 'piazza' || cl.kind === 'market_court' || cl.kind === 'quay_yard' || cl.kind === 'parade_ground'
        if (!major && camAlt > 195) continue
        const distCam = Math.hypot(cl.center[0] - camPos.x, cl.center[1] - camPos.z)
        if (distCam > (major ? 560 : 210)) continue
        const gy = runtime.heightAt(cl.center[0], cl.center[1])
        const sp = project(cl.center[0], gy + 10, cl.center[1])
        if (!sp) continue
        candidates.push({
          id: cl.id,
          kind: cl.kind === 'park_glade' ? 'park' : 'clearing',
          category: cl.kind,
          name: cl.name,
          subtitle: cl.latinName,
          x: sp[0],
          y: sp[1],
          worldX: cl.center[0],
          worldZ: cl.center[1],
          priority: major ? 74 : 52,
          sortScore: (major ? 740 : 500) - distCam * 0.12,
        })
      }
    }

    // 4. Close-up individual buildings & guild shops (so when zooming into ANY street, every shop/house is labeled!)
    if (camAlt < 135) {
      const f = runtime.city.lots.f
      const nLots = Math.floor(f.length / 8)
      for (let i = 0; i < nLots; i++) {
        if (yr < f[i * 8 + 5] || yr >= f[i * 8 + 6]) continue
        const lx = f[i * 8], lz = f[i * 8 + 1]
        const distCam = Math.hypot(lx - camPos.x, lz - camPos.z)
        if (distCam > 145) continue
        const trade = runtime.places.tradeOfLot(i, yr, runtime.city.era.culture)
        const gy = runtime.heightAt(lx, lz)
        const sp = project(lx, gy + f[i * 8 + 7] * 3.2 + 3.2, lz)
        if (!sp) continue
        const floors = Math.round(f[i * 8 + 7])
        const lotCulture = runtime.places.cultureOfLot(i, runtime.city.era.culture)
        const lotKind = houseKind(lotCulture, floors, runtime.places.wealthOf(i))
        const capKind = lotKind.replace(/\b\w/g, m => m.toUpperCase())
        const labelName = trade
          ? trade.label
          : lotCulture === 'prehistoric'
            ? 'Hilltop Hut'
            : lotCulture === 'medieval'
              ? `${floors}-storey ${lotKind === 'tower house' ? 'Medieval Tower House' : 'Medieval House'}`
              : `${floors}-storey ${capKind}`
        candidates.push({
          id: `lot:${i}`,
          kind: 'lot',
          category: trade ? 'shop' : 'building',
          name: labelName.charAt(0).toUpperCase() + labelName.slice(1),
          subtitle: trade ? `${trade.worker} · click for rooms` : 'Click for floor plan & rooms',
          x: sp[0],
          y: sp[1],
          worldX: lx,
          worldZ: lz,
          priority: trade ? 60 : 38,
          sortScore: (trade ? 620 : 360) - distCam * 2.1,
          lotIndex: i,
        })
      }
    }

    // 5. Major standing Landmarks
    for (let i = 0; i < runtime.city.sites.length; i++) {
      const st = runtime.city.sites[i]
      if (yr < st.from || yr >= st.to) continue
      if (Math.max(st.L, st.W) < 28 && camAlt > 220) continue
      const distCam = Math.hypot(st.x - camPos.x, st.z - camPos.z)
      if (distCam > Math.max(650, camAlt * 2.8)) continue
      const gy = runtime.heightAt(st.x, st.z)
      const sp = project(st.x, gy + Math.max(8, st.H) + 5, st.z)
      if (!sp) continue
      candidates.push({
        id: `site:${st.id}`,
        kind: 'site',
        category: st.type,
        name: st.name.replace(/\s*\(.*\)$/, ''),
        subtitle: st.type.replace(/_/g, ' '),
        x: sp[0],
        y: sp[1],
        worldX: st.x,
        worldZ: st.z,
        priority: 76,
        sortScore: 760 - distCam * 0.08,
        siteIndex: i,
      })
    }

    // Few names, and the rest on demand. A view is read by its landmarks: from the streets up only the
    // biggest monuments and the great parks and quarters keep a quiet name (five at most), from far back
    // the towns, forests and roads around the city (ten at most). Every other place (a street, a square,
    // a shop) is named only when the pointer comes to it, so the city is never buried under its labels.
    candidates.sort((a, b) => b.sortScore - a.sortScore)
    const accepted: ProjectedAtlasLabel[] = []
    const seenNames = new Set<string>()
    const ambientMax = isFarBack ? 10 : 5
    const counts = { urban: 0, village: 0, city: 0, forest: 0, region: 0, road: 0 }
    const halfW = (c: { name: string }) => Math.min(176, 20 + c.name.length * 4.4)
    const fits = (c: ProjectedAtlasLabel & { sortScore: number }) => {
      const hw = halfW(c)
      if (c.x - hw < leftSafe || c.x + hw > width - rightSafe) return false
      return !avoidBoxes.some(b => Math.abs(b.x - c.x) < b.hw + hw && Math.abs(b.y - c.y) < b.hh + 22)
    }
    const toLabel = (c: ProjectedAtlasLabel & { sortScore: number }, focus: boolean): ProjectedAtlasLabel => ({
      id: c.id,
      kind: c.kind,
      category: c.category,
      name: c.name,
      subtitle: c.subtitle,
      x: c.x,
      y: c.y,
      worldX: c.worldX,
      worldZ: c.worldZ,
      priority: c.priority,
      lotIndex: c.lotIndex,
      siteIndex: c.siteIndex,
      focus,
    })

    // 1. the place under the pointer (its pill sits just above its anchor)
    const ptr = opts?.pointer ?? null
    if (ptr) {
      let best: (ProjectedAtlasLabel & { sortScore: number }) | null = null
      let bestD = Infinity
      for (const c of candidates) {
        const dx = Math.abs(ptr.x - c.x)
        const dy = Math.abs(ptr.y - (c.y - 14))
        if (dx > Math.max(64, halfW(c)) || dy > 40) continue
        const d = dx + dy * 1.6 - c.priority * 0.4
        if (d < bestD && fits(c)) {
          bestD = d
          best = c
        }
      }
      if (best) {
        accepted.push(toLabel(best, true))
        seenNames.add(best.kind === 'lot' ? `lot:${best.name.trim().toLowerCase()}` : best.name.trim().toLowerCase())
      }
    }

    // 2. the landmarks that name the view
    const ambientKinds: ProjectedAtlasLabel['kind'][] = isFarBack
      ? ['city', 'village', 'forest', 'region', 'road', 'site', 'park', 'zone']
      : ['site', 'park', 'zone', 'city', 'village', 'forest', 'region']
    let ambient = 0
    for (const c of candidates) {
      if (ambient >= ambientMax) break
      if (!ambientKinds.includes(c.kind)) continue
      // close in, only the big monuments and the great named precincts: not every house-sized shrine
      if (!isFarBack && c.kind === 'site' && c.siteIndex !== undefined) {
        const st = runtime.city.sites[c.siteIndex]
        if (st && Math.max(st.L, st.W) < 34) continue
      }
      if (!isFarBack && c.kind === 'zone' && c.priority < 80) continue
      if (isFarBack) {
        if ((c.kind === 'site' || c.kind === 'zone' || c.kind === 'park') && counts.urban >= 2) continue
        if (c.kind === 'village' && counts.village >= 2) continue
        if (c.kind === 'city' && counts.city >= 3) continue
        if (c.kind === 'forest' && counts.forest >= 2) continue
        if (c.kind === 'region' && counts.region >= 2) continue
        if (c.kind === 'road' && counts.road >= 2) continue
      }
      if (!fits(c)) continue
      const dedupeKey = c.name.trim().toLowerCase()
      if (seenNames.has(dedupeKey)) continue
      // Deduplicate co-located multilingual monument/district synonyms (e.g. "Colosseum" + "Colosseo" within 180 m)
      const normWord = dedupeKey.replace(/[^a-z0-9]+/g, '')
      const colocatedSynonym = accepted.some(o => {
        if (Math.hypot(o.worldX - c.worldX, o.worldZ - c.worldZ) > 190) return false
        const ow = o.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '')
        return ow.length >= 6 && normWord.length >= 6 && ow.slice(0, 6) === normWord.slice(0, 6)
      })
      if (colocatedSynonym) continue
      const overlaps = accepted.some(o => Math.abs(o.x - c.x) < halfW(o) + halfW(c) + 24 && Math.abs(o.y - c.y) < 40)
      if (overlaps) continue
      seenNames.add(dedupeKey)
      if (c.kind === 'site' || c.kind === 'zone' || c.kind === 'park') counts.urban++
      else if (c.kind === 'village') counts.village++
      else if (c.kind === 'city') counts.city++
      else if (c.kind === 'forest') counts.forest++
      else if (c.kind === 'region') counts.region++
      else if (c.kind === 'road') counts.road++
      accepted.push(toLabel(c, false))
      ambient++
    }
    return accepted
  }

  const dispose = () => {
    disposed = true
    closeInterior()
    routeOverlay.dispose()
    runtime.dispose()
    if (skyDome) {
      skyDome.geometry.dispose()
      ;(skyDome.material as Material).dispose()
    }
    if (clouds) {
      const seenGeo = new Set<BufferGeometry>()
      const seenMat = new Set<Material>()
      clouds.traverse(obj => {
        if ((obj as Mesh).isMesh) {
          const m = obj as Mesh
          seenGeo.add(m.geometry)
          seenMat.add(m.material as Material)
        }
      })
      seenGeo.forEach(g => g.dispose())
      seenMat.forEach(m => m.dispose())
    }
    if (distantHills) disposeDistantHills(distantHills)
    atmosphere?.dispose()
    root.clear()
  }

  return {
    group: root,
    plan,
    timeline,
    frame,
    region,
    fog,
    horizonColor: horizon,
    skyDome,
    clouds,
    distantHills,
    atmosphere,
    sunLight,
    hemiLight,
    ambientLight,
    get city() {
      return runtime.city
    },
    get places() {
      return runtime.places
    },
    get flows() {
      return runtime.flows
    },
    get crowd() {
      return runtime.crowd
    },
    demographics,
    get interior() {
      return interiorView()
    },
    openInterior,
    setInteriorFloor,
    closeInterior,
    projectInteriorRoomLabels,
    projectAtlasLabels,
    selectAtlasPoint,
    selectPerson,
    selectNearestResident,
    selectResidentForLot,
    clearSelectedRoute,
    getSelectedRouteBounds,
    projectSelectedRouteBadges,
    get year() {
      return currentYear
    },
    setViewYear,
    get hour() {
      return currentHour
    },
    get clockMode() {
      return clockMode
    },
    get daySeconds() {
      return daySeconds
    },
    get calendar() {
      return romanCalendarFor(currentYear, calendarDayIndex)
    },
    get dayFactor() {
      return skyState.day
    },
    get sunDirection() {
      return skyState.sun
    },
    heightAt: (x: number, z: number) => runtime.heightAt(x, z),
    get walkSurface() {
      return runtime.walkSurface
    },
    walkHeightAt: (x: number, z: number, refY?: number) => runtime.walkSurface.heightAt(x, z, currentYear, refY),
    initialCameraPlacement,
    placeCamera,
    setYear,
    setYearAsync,
    setHour,
    setClockMode,
    syncWorldClock,
    setCalendarDay,
    setEngagedAgents,
    agentEconomy: (agentIndex: number) => runtime.crowd.agentEconomy(agentIndex, currentHour),
    shopEconomy: (lotIndex: number) => runtime.crowd.shopEconomy(lotIndex, currentHour),
    cityEconomy: () => runtime.crowd.cityEconomy(currentHour),
    realities,
    get activeRealityId() {
      return realities.activeId
    },
    get realityState() {
      return currentRealityState
    },
    forkReality,
    forkRealityPreset,
    setReality,
    compareRealities,
    lotRealityState,
    siteRealityState,
    realityVisualStats,
    setTimeScale,
    setHeroAgents: indices => {
      heroAgentIndices.clear()
      for (const index of indices) heroAgentIndices.add(index)
      runtime.crowd.setHeroAgents(heroAgentIndices)
    },
    setShowGoodsFlows,
    update,
    pick,
    dispose,
  }
}

function rayBox(o: Vector3, d: Vector3, cx: number, cz: number, rot: number, L: number, W: number, y0: number, H: number): number {
  const c = Math.cos(rot)
  const s = Math.sin(rot)
  const ox = o.x - cx
  const oz = o.z - cz
  const ou = ox * c + oz * s
  const ov = -ox * s + oz * c
  const oy = o.y - y0
  const du = d.x * c + d.z * s
  const dv = -d.x * s + d.z * c
  const dy = d.y
  let t0 = 0
  let t1 = Infinity
  for (const [p, q, lo, hi] of [
    [ou, du, -L / 2, L / 2],
    [ov, dv, -W / 2, W / 2],
    [oy, dy, 0, H],
  ]) {
    if (Math.abs(q) < 1e-9) {
      if (p < lo || p > hi) return Infinity
      continue
    }
    let a = (lo - p) / q
    let b = (hi - p) / q
    if (a > b) [a, b] = [b, a]
    if (a > t0) t0 = a
    if (b < t1) t1 = b
    if (t0 > t1) return Infinity
  }
  return t0
}

function rayGround(o: Vector3, d: Vector3, heightAt: (x: number, z: number) => number, maxT: number): number {
  let prev = 0
  for (let t = 0; t < maxT; t += Math.max(1, t * 0.01)) {
    if (o.y + d.y * t > heightAt(o.x + d.x * t, o.z + d.z * t)) {
      prev = t
      continue
    }
    let a = prev
    let b = t
    for (let i = 0; i < 24; i++) {
      const m = (a + b) / 2
      if (o.y + d.y * m > heightAt(o.x + d.x * m, o.z + d.z * m)) a = m
      else b = m
    }
    return b
  }
  return Infinity
}
