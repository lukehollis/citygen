// The people of the city: each walks the street graph between home and the places their kind of
// person goes at that time of day, drawn as blocky low-poly figures in their role's clothes. Every
// body part is one InstancedMesh, so thousands of people cost a handful of draw calls.
//
// Kinematics are deterministic and stateless with respect to `(year, hour)` so any two visitors
// viewing the same year on the shared Rome world clock see the same citizens in roughly the same
// streets, plazas, and interior rooms — with zero per-NPC network traffic and zero frame-rate drift.
import {
  BoxGeometry, BufferAttribute, BufferGeometry, Camera, Color, CylinderGeometry, DynamicDrawUsage, Frustum, Group, IcosahedronGeometry,
  InstancedBufferAttribute, InstancedMesh, Matrix4, MeshLambertMaterial, Object3D, Quaternion, Sphere, Vector3,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { crowdMesh, type AnimName, type CharacterAsset } from './characters'
import type { Flow } from './economy'
import { buildDailyPlan, dayPlanStopAt, type DayPlanStop, type PlanPlace, type PlannedActivity } from './dayPlan'
import { lifeStageForAge, type CitizenRecord, type RomanPopulationRegistry } from './demographics'
import type { Places } from './places'
import { isChristianBasilica } from './interiorEvolution'
import type { InteriorDestination } from './interiors'
import type { RomanInteriorLibrary } from './interiorLibrary'
import { mark, t } from './i18n'
import { GOODS, phrase, seedOf, type Region } from './society'
import type { GeneratedCity } from './generate'
import { lookFor, type Carry, type Headwear, type Palette, type RoleLook } from './palette'
import { makeRng } from './rng'
import { romanCalendarFor, type RomanCalendarDay } from './romanCalendar'
import { connectedNodeFinder } from './streets'
import type { CityPlan, Culture } from './types'
import { WORLD_DAY_SECONDS } from './worldClock'
import { createEmptyWalkSurfaceData, createWalkSurfaceIndex, type WalkSurfaceIndex } from './walkSurface'
import {
  LivingRomanWorld,
  isMilitaryRole,
  militaryProfileFor,
  type AgentEconomySnapshot,
  type CarriedPropKind,
  type CityEconomySummary,
  type ShopEconomySnapshot,
} from './livingWorld'
import {
  UrbanAffordanceIndex,
  behHashU32,
  behHashUnit,
  computeCitizenTemperament,
  describeMicroBehavior,
  evaluateInnerDrives,
  lerpAngle,
  postureForBehavior,
  smoothstep01,
  unrollStochasticEpisodes,
  type CitizenTemperament,
  type InnerLifeSnapshot,
  type NpcMicroBehavior,
  type NpcPosture,
} from './npcBehavior'
import { CONDITION_CODE, type RealityYearState } from './realityTypes'
import { cityUniforms } from './materials'

const WALK_SPEED = 1.35 // m/s baseline Roman pedestrian pace
const FIGURE_SCALE = 1.15 // a little larger than life, so people read from above
const UPDATE_RADIUS = 520 // people farther from the camera than this are not drawn
const ROUTE_SOLVE_RADIUS = UPDATE_RADIUS + 90
const MAX_CACHED_ROUTES = 8000
const SHOP_GRID_CELL = 200

type PartName =
  | 'legL' | 'legR' | 'armL' | 'armR' | 'bodyShort' | 'bodyLong' | 'skirt' | 'drape' | 'head' | 'hair'
  | Exclude<Headwear, 'none'> | Exclude<Carry, 'none'>

interface CachedRoute {
  nodes: Int32Array
  cumDist: Float32Array
  totalLen: number
}

interface Agent {
  role: string
  body: 'male' | 'female' | 'child'
  look: RoleLook
  scale: number
  x: number; y: number; z: number
  heading: number
  home: number
  node: number
  phase: number
  walking: boolean
  talking: boolean
  offset: number
  hidden: boolean
  goingHome: boolean
  patrol: boolean
  colors: Partial<Record<PartName, Color>>
  /** drawn with a character: which one, its palette variant, and where its animation cycles start */
  char: number
  variant: number
  animPhase: number
  /** the years their home stands, and their place in line: fewer people are out when the city is smaller */
  homeFrom: number
  homeTo: number
  rank: number
  /** not living in the city in the year shown */
  absent: boolean
  /** who they are: a stable seed, their house (index into the city's lots), their work */
  seed: number
  lot: number
  work: { node: number; lot: number; label: string; labelShown: string; occupation: string } | null
  /** a carrier's flow of goods (index), which way they're going, and what they carry */
  flow: number
  leg: 0 | 1
  carrying: string | null
  /** the room and floor occupied after arriving at an interior destination */
  inside?: InteriorDestination
  /** their stable, individual 24-hour itinerary */
  schedule: DayPlanStop[]
  /** what they are doing now, in words: in English (it goes to civs when they're talked to) and for the screen */
  activity: string
  activityShown: string
  /** Persistent generational dynasty seed & currently living CitizenRecord at `this.year` */
  dynastySeed: number
  citizen?: CitizenRecord
  /** Which stop index of `schedule` they are currently inside or heading to */
  stopIndex: number
  /** Whether exact A* polyline sampling was applied for the latest hour (vs coarse fallback) */
  routeExact: boolean
  /** Whether deterministic kinematics have evaluated this agent at least once for the current year */
  positioned: boolean
  /** Softly held world spot when another visitor is actively talking to this NPC */
  engagedHold?: { x: number; y: number; z: number; heading: number }
  /** Active physical 3D social cluster mode for this evaluation tick */
  socialCluster?: 'salutatio' | 'escort' | 'conversation' | 'circle'
  /** Evaluation stamp to ensure patrons evaluate once per hour before any escorting retainers */
  evalStamp: number
  /** Innate temperament & personality traits governing stochastic micro-behaviors */
  temperament: CitizenTemperament
  /** True for nocturnal watchmen & Lex Iulia night freight workers (inverted circadian cycle) */
  nightWork: boolean
  /** Current situated micro-behavior & visual posture */
  behavior: NpcMicroBehavior
  posture: NpcPosture
  /** Current physical ground speed in m/s (drives non-skating walk clip speed) */
  moveSpeed: number
  /** Live inner drives, mood & era-authentic inner thought */
  innerLife: InnerLifeSnapshot
  /** Real 3D prop kind or room currently engaged with, if any */
  anchorKind?: string
  /** Active social group size (2 for pairs, 3..5 for social circles) */
  circleSize?: number
  /** Pure deterministic memoization of the active plaza episode (exact bit-for-bit replay cache) */
  plazaEpCache?: {
    key: string
    stopKey: string
    epCount: number
    epSeed: number
    curX: number
    curY: number
    curZ: number
    curHeading: number
    target: { x: number; y: number; z: number; heading: number | null; anchorKind?: string; seatOutward: boolean }
    settledSafe: { x: number; y: number; z: number }
  }
  /** Pure deterministic memoization of the active situated street episode (exact bit-for-bit replay cache) */
  streetEpCache?: {
    key: string
    curNode: number
    curBase: { x: number; y: number; z: number }
    spotX: number
    spotY: number
    spotZ: number
    spotHeading: number
    anchorKind?: string
    seatOutward: boolean
  }
}

/** the economy the crowd lives in: the supply flows, the city's places, and how people are named */
export interface Society {
  flows: Flow[]
  places: Places
  culture: Culture
  region: Region
  cityName: string
  interiors?: RomanInteriorLibrary
  demographics?: RomanPopulationRegistry
}

/**
 * World-space height of the currently rendered, upward-facing walking surface at an agent's x/z.
 * For interiors, restrict hits to the destination's lot/site and floor. Return null to use fallbackY.
 */
export type CrowdFootSurfaceSampler = (
  x: number,
  z: number,
  fallbackY: number,
  inside: InteriorDestination | null,
) => number | null | undefined

function hashU32(seed: number, salt: number): number {
  let x = (seed ^ Math.imul(salt | 0, 0x9e3779b1)) >>> 0
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0
  return (x ^ (x >>> 16)) >>> 0
}

function hashUnit(seed: number, salt: number): number {
  return hashU32(seed, salt) / 4294967296
}

/** roles whose people work in shops and carry goods */
const WORKING_ROLES = new Set(['plebeian', 'woman', 'merchant', 'slave', 'peasant', 'worker', 'commoner', 'craftsman', 'farmer', 'citizen', 'resident', 'commuter', 'scribe'])
const CARRYING_ROLES = new Set(['plebeian', 'slave', 'peasant', 'worker', 'commoner', 'farmer', 'craftsman'])

const OUTDOOR_SHARE_BY_ACTIVITY: Record<PlannedActivity, number> = {
  patrol: 0.95,
  freight: 0.94,
  market: 0.82,
  leisure: 0.72,
  civic: 0.80,
  gym: 0.38,
  worship: 0.44,
  work: 0.50,
  meal: 0.42,
  school: 0.34,
  home: 0.28,
}

/** Compressed adjacency of the street graph, with edge lengths */
class Graph {
  start: Int32Array
  next: Int32Array
  len: Float32Array
  /** the years each edge can be walked */
  from: Float32Array
  to: Float32Array
  year = 0
  constructor(public nodes: Float32Array, edges: Uint32Array, edgeLife?: Float32Array) {
    const n = nodes.length / 3
    const deg = new Int32Array(n + 1)
    for (let i = 0; i < edges.length; i += 2) { deg[edges[i]]++; deg[edges[i + 1]]++ }
    this.start = new Int32Array(n + 1)
    for (let i = 0; i < n; i++) this.start[i + 1] = this.start[i] + deg[i]
    this.next = new Int32Array(this.start[n])
    this.len = new Float32Array(this.start[n])
    this.from = new Float32Array(this.start[n]).fill(-1e6)
    this.to = new Float32Array(this.start[n]).fill(1e6)
    const fill = this.start.slice(0, n)
    for (let i = 0; i < edges.length; i += 2) {
      const a = edges[i], b = edges[i + 1]
      const d = Math.hypot(nodes[a * 3] - nodes[b * 3], nodes[a * 3 + 2] - nodes[b * 3 + 2])
      const f = edgeLife ? edgeLife[i] : -1e6, t = edgeLife ? edgeLife[i + 1] : 1e6
      this.next[fill[a]] = b; this.from[fill[a]] = f; this.to[fill[a]] = t; this.len[fill[a]++] = d
      this.next[fill[b]] = a; this.from[fill[b]] = f; this.to[fill[b]] = t; this.len[fill[b]++] = d
    }
  }
  get size() { return this.nodes.length / 3 }

  /** Deterministic standing neighbor node for a local street stroll (returns -1 if isolated). */
  standingNeighbor(node: number, seed: number, avoid = -1): number {
    if (node < 0 || node >= this.size) return -1
    const candidates: number[] = []
    for (let e = this.start[node]; e < this.start[node + 1]; e++) {
      if (this.year < this.from[e] || this.year >= this.to[e]) continue
      const nb = this.next[e]
      if (nb !== avoid) candidates.push(nb)
    }
    if (!candidates.length) return -1
    candidates.sort((a, b) => a - b)
    return candidates[hashU32(seed, node + 17) % candidates.length]
  }

  /** A* from a to b; null if they aren't connected */
  path(a: number, b: number, maxVisit = 20000): number[] | null {
    if (a === b) return [a]
    if (a < 0 || b < 0 || a >= this.size || b >= this.size) return null
    const n = this.size, nodes = this.nodes
    const g = new Float32Array(n).fill(Infinity)
    const from = new Int32Array(n).fill(-1)
    const heap: number[] = [], prio: number[] = []
    const bx = nodes[b * 3], bz = nodes[b * 3 + 2]
    const h = (i: number) => Math.hypot(nodes[i * 3] - bx, nodes[i * 3 + 2] - bz)
    const push = (i: number, p: number) => {
      heap.push(i); prio.push(p)
      let k = heap.length - 1
      while (k > 0) {
        const up = (k - 1) >> 1
        if (prio[up] <= prio[k]) break
        ;[heap[up], heap[k]] = [heap[k], heap[up]];[prio[up], prio[k]] = [prio[k], prio[up]]
        k = up
      }
    }
    const pop = () => {
      const top = heap[0]
      const li = heap.pop()!, lp = prio.pop()!
      if (heap.length) {
        heap[0] = li; prio[0] = lp
        let k = 0
        for (;;) {
          const l = 2 * k + 1, r = l + 1
          let m = k
          if (l < heap.length && prio[l] < prio[m]) m = l
          if (r < heap.length && prio[r] < prio[m]) m = r
          if (m === k) break
          ;[heap[m], heap[k]] = [heap[k], heap[m]];[prio[m], prio[k]] = [prio[k], prio[m]]
          k = m
        }
      }
      return top
    }
    g[a] = 0
    push(a, h(a))
    let visits = 0
    while (heap.length && visits++ < maxVisit) {
      const cur = pop()
      if (cur === b) {
        const out = [b]
        let k = b
        while (from[k] >= 0) { k = from[k]; out.push(k) }
        return out.reverse()
      }
      for (let e = this.start[cur]; e < this.start[cur + 1]; e++) {
        // only the streets of the year shown
        if (this.year < this.from[e] || this.year >= this.to[e]) continue
        const nb = this.next[e], ng = g[cur] + this.len[e]
        if (ng < g[nb]) { g[nb] = ng; from[nb] = cur; push(nb, ng + h(nb)) }
      }
    }
    return null
  }
}

function partGeometries(voxel: boolean): Record<PartName, BufferGeometry> {
  const box = (w: number, h: number, d: number, y: number, x = 0, z = 0) => new BoxGeometry(w, h, d).translate(x, y, z)
  const cyl = (rt: number, rb: number, h: number, y: number, seg = 6) => new CylinderGeometry(rt, rb, h, seg).translate(0, y, 0)
  const longBody = voxel ? box(0.46, 1.32, 0.3, 0.76) : cyl(0.2, 0.3, 1.32, 0.76, 6)
  return {
    // legs hang from the hip at y 0.82 (their geometry starts at the pivot and goes down)
    legL: box(0.15, 0.82, 0.17, -0.41, 0.1), legR: box(0.15, 0.82, 0.17, -0.41, -0.1),
    // arms hang from the shoulder
    armL: box(0.12, 0.6, 0.13, -0.3), armR: box(0.12, 0.6, 0.13, -0.3),
    bodyShort: box(0.42, 0.66, 0.25, 1.12),
    bodyLong: longBody,
    skirt: voxel ? box(0.46, 0.34, 0.28, 0.66) : cyl(0.22, 0.27, 0.34, 0.66, 6),
    drape: box(0.18, 0.95, 0.29, 1.05, 0.05).rotateZ(0.42),
    head: voxel ? box(0.25, 0.26, 0.25, 1.63) : new IcosahedronGeometry(0.15, 0).translate(0, 1.62, 0),
    hair: box(0.27, 0.1, 0.27, 1.75, 0, -0.01),
    helmet: mergeGeometries([box(0.3, 0.17, 0.3, 1.76), box(0.05, 0.14, 0.26, 1.9)]),
    veil: box(0.31, 0.34, 0.32, 1.66, 0, -0.03),
    hat: cyl(0.2, 0.22, 0.12, 1.79, 8),
    cap: box(0.27, 0.1, 0.27, 1.78),
    turban: cyl(0.17, 0.17, 0.16, 1.8, 7),
    hood: box(0.31, 0.32, 0.31, 1.68, 0, -0.03),
    crown: cyl(0.16, 0.14, 0.08, 1.81, 6),
    headdress: box(0.34, 0.36, 0.1, 1.9, 0, -0.08),
    shield: box(0.07, 0.95, 0.6, 1.0, 0.3),
    spear: box(0.04, 2.3, 0.04, 1.15, -0.32),
    basket: box(0.34, 0.2, 0.34, 1.9),
    staff: box(0.05, 1.7, 0.05, 0.85, -0.3),
    jar: cyl(0.1, 0.13, 0.36, 1.45, 6).translate(0.22, 0, 0),
    bag: box(0.08, 0.26, 0.22, 0.9, 0.26),
    scroll: cyl(0.04, 0.04, 0.3, 1.05, 5).rotateZ(Math.PI / 2).translate(-0.25, 0, 0.12),
  }
}

const LONG = new Set(['toga', 'robe', 'dress', 'long_tunic'])
// Only genuinely open civic/market/harbor spaces use free-roaming piazza strolls;
// enclosed roofed buildings (temples, basilicas, baths, churches, theaters) stroll on adjacent streets/forecourts.
const OPEN_PLACES = new Set(['forum', 'plaza', 'agora', 'market', 'harbor'])
const SKIRTED = new Set(['tunic', 'kilt', 'armor', 'coat'])

const CARRIED_PROP_KINDS: readonly Exclude<CarriedPropKind, 'none'>[] = ['basket', 'amphora', 'scroll', 'sack', 'lantern', 'bread', 'cup']

function buildCarriedPropGeometries(): Record<Exclude<CarriedPropKind, 'none'>, BufferGeometry> {
  const box = (w: number, h: number, d: number, x: number, y: number, z: number) =>
    new BoxGeometry(w, h, d).translate(x, y, z)
  const cyl = (rt: number, rb: number, h: number, x: number, y: number, z: number, seg = 6) =>
    new CylinderGeometry(rt, rb, h, seg).translate(x, y, z)
  const paint = (g: BufferGeometry, hex: string): BufferGeometry => {
    const out = g.index ? g.toNonIndexed() : g
    if (out !== g) g.dispose()
    const col = new Color(hex)
    const count = out.getAttribute('position').count
    const arr = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      arr[i * 3] = col.r
      arr[i * 3 + 1] = col.g
      arr[i * 3 + 2] = col.b
    }
    out.setAttribute('color', new BufferAttribute(arr, 3))
    return out
  }
  const mergeParts = (parts: BufferGeometry[]): BufferGeometry => {
    const normalized = parts.map(p => (p.index ? p.toNonIndexed() : p))
    const merged = mergeGeometries(normalized, false)
    if (!merged) throw new Error('Failed to merge carried prop geometries')
    for (const p of parts) p.dispose()
    for (const n of normalized) {
      if (!parts.includes(n)) n.dispose()
    }
    return merged
  }
  return {
    basket: mergeParts([
      paint(cyl(0.20, 0.14, 0.19, 0.30, 0.96, 0.16, 7), '#c89b56'),
      paint(new IcosahedronGeometry(0.135, 0).scale(1.05, 0.72, 1.05).translate(0.30, 1.07, 0.16), '#8f3932'),
    ]),
    amphora: mergeParts([
      // Classic tapered Dressel belly + slender neck + flared rim + twin ear-handles
      paint(cyl(0.11, 0.055, 0.27, 0.28, 1.29, 0.08, 7), '#c46a42'),
      paint(cyl(0.055, 0.075, 0.11, 0.28, 1.47, 0.08, 6), '#c46a42'),
      paint(cyl(0.088, 0.055, 0.045, 0.28, 1.545, 0.08, 6), '#d27c52'),
      paint(box(0.028, 0.13, 0.028, 0.28 + 0.095, 1.44, 0.08), '#b55c37'),
      paint(box(0.028, 0.13, 0.028, 0.28 - 0.095, 1.44, 0.08), '#b55c37'),
    ]),
    scroll: paint(cyl(0.038, 0.038, 0.32, 0, 0, 0, 6).rotateZ(Math.PI / 2).translate(-0.27, 1.06, 0.20), '#efe5c8'),
    sack: mergeParts([
      // Shifted cleanly outward over left shoulder (x=-0.34, y=1.44) — zero head intersection!
      paint(new IcosahedronGeometry(0.18, 0).scale(0.92, 1.15, 0.85).translate(-0.34, 1.42, -0.09), '#b89a6e'),
      paint(cyl(0.055, 0.085, 0.08, -0.34, 1.61, -0.09, 6), '#a28256'),
    ]),
    lantern: mergeParts([
      // Dark cast bronze handle, base pan & RIGHT-SIDE-UP conical hood + bright glowing amber oil core!
      paint(box(0.028, 0.12, 0.028, 0.30, 1.22, 0.34), '#3d332b'),
      paint(cyl(0.038, 0.115, 0.065, 0.30, 1.155, 0.34, 7), '#4b3f34'),
      paint(cyl(0.095, 0.075, 0.035, 0.30, 0.945, 0.34, 7), '#4b3f34'),
      paint(cyl(0.078, 0.074, 0.16, 0.30, 1.04, 0.34, 7), '#ffe085'),
    ]),
    bread: mergeParts([
      // Golden scored Roman hearth loaf (panis quadratus) cradled in the right hand
      paint(new IcosahedronGeometry(0.11, 0).scale(1.15, 0.62, 1.15).translate(0.24, 1.08, 0.25), '#c98d44'),
      paint(new IcosahedronGeometry(0.085, 0).scale(1.05, 0.50, 1.05).translate(0.24, 1.12, 0.25), '#d9a45b'),
    ]),
    cup: mergeParts([
      // Terracotta Roman wine beaker (calix) with flared lip & warm wine meniscus
      paint(cyl(0.064, 0.044, 0.13, 0.23, 1.12, 0.26, 7), '#b96543'),
      paint(cyl(0.056, 0.056, 0.018, 0.23, 1.175, 0.26, 7), '#6e232c'),
      paint(box(0.022, 0.075, 0.022, 0.295, 1.12, 0.26), '#a85939'),
    ]),
  }
}

export class Crowd {
  group = new Group()
  private graph: Graph
  private agents: Agent[] = []
  private meshes = new Map<PartName, InstancedMesh>()
  private carriedPropMeshes = new Map<Exclude<CarriedPropKind, 'none'>, InstancedMesh>()
  /** Stride-5 buffer `[flameX, flameY, flameZ, footY, scale]` of currently visible carried night lanterns */
  private activeLanterns = new Float32Array(256 * 5)
  private activeLanternCount = 0
  private pois: GeneratedCity['pois']
  private poiByNode = new Map<number, GeneratedCity['pois'][number]>()
  private homes: GeneratedCity['homes']
  private gates: number[]
  private m = new Matrix4()
  private local = new Matrix4()
  private tmp = new Matrix4()
  private q = new Quaternion()
  private zero = new Matrix4().makeScale(0, 0, 0)
  private pathBudget = 64
  private footSurfaceSampler: CrowdFootSurfaceSampler | null = null

  private chars: CharacterAsset[] = []
  private charMeshes: InstancedMesh[] = []
  private frustum = new Frustum()
  private viewProj = new Matrix4()
  private bounds = new Sphere(new Vector3(), 1.3)

  /** the year shown, calendar day, and the share of the era's peak population living then */
  private year = 0
  private planYear = Number.NaN
  private share = 1
  private daySeconds = WORLD_DAY_SECONDS
  private lastHour = 12
  private calendarDayIndex = 0
  private calendar: RomanCalendarDay = romanCalendarFor(0, 0)
  private evalStamp = 0

  private society: Society | null = null
  private heroAgents = new Set<number>()
  private engagedAgents = new Set<number>()
  private selectedAgentIndex = -1
  private interiorKey: string | null = null
  private interiorFloor: number | null = null
  private city: GeneratedCity
  private walkSurface: WalkSurfaceIndex
  /** O(1) spatial urban furniture index (benches, thermopolia, fountains, stalls, notices, shrines) */
  private affordances: UrbanAffordanceIndex
  /** shops standing in the year: lot, nearest street node, what it sells & needs */
  private shops: { lot: number; node: number; x: number; z: number; tradeId: string; tradeLabel: string; sells: string[]; needs: string[]; label: string; labelShown: string }[] = []
  private shopByLot = new Map<number, { lot: number; node: number; x: number; z: number; tradeId: string; tradeLabel: string; sells: string[]; needs: string[]; label: string; labelShown: string }>()
  private shopGrid = new Map<string, number[]>()
  /** Cached deterministic A* street polylines for the current `graph.year` */
  private routeCache = new Map<string, CachedRoute | null>()
  /** Lazily compiled deterministic social graph, personal inventories & closed-loop economy */
  private livingWorld: LivingRomanWorld | null = null
  /** Active non-baseline counterfactual reality state (null on canonical baseline) */
  private realityState: RealityYearState | null = null

  constructor(city: GeneratedCity, plan: CityPlan, pal: Palette, voxel: boolean, maxPeople = 2500, chars: CharacterAsset[] = [], people?: number, year = 0, society?: Society, walkSurface?: WalkSurfaceIndex) {
    this.society = society ?? null
    this.city = city
    this.walkSurface = walkSurface ?? createWalkSurfaceIndex({
      data: city.walkSurface ?? createEmptyWalkSurfaceData(),
      lifeTable: city.lifeTable,
      ground: city.ground,
      groundRelief: city.groundRelief,
      chunkSize: city.chunkSize,
      wetAt: city.wetAt,
      lots: city.lots,
    })
    this.affordances = new UrbanAffordanceIndex(city.props)
    const yr = Math.round(year)
    this.graph = new Graph(city.nav.nodes, city.nav.edges, city.nav.edgeLife)
    this.year = yr
    this.calendar = romanCalendarFor(yr, this.calendarDayIndex)
    this.graph.year = yr
    this.pois = city.pois
    for (const p of this.pois) {
      if (!this.poiByNode.has(p.node)) this.poiByNode.set(p.node, p)
    }
    this.homes = city.homes.length ? city.homes : Array.from({ length: Math.min(500, this.graph.size) }, (_, i) => ({ node: i, from: -1e6, to: 1e6, lot: -1 }))
    this.gates = city.gates
    if (this.graph.size < 2) return

    const total = people ?? plan.population?.total ?? 20000
    const count = Math.max(200, Math.min(maxPeople, Math.round(Math.sqrt(total) * 7.8)))
    const roles = (plan.population?.roles?.length ? plan.population.roles : pal.defaultRoles).filter(r => r.share > 0)
    const sum = roles.reduce((s, r) => s + r.share, 0) || 1
    const rng = makeRng(42)
    // Partition homes by radial urban density so the dense monumental core (Forum, Palatine,
    // Subura, Campus Martius, Pantheon, Colosseum) is never starved by the huge outer suburban area.
    const innerHomes: GeneratedCity['homes'] = []
    const midHomes: GeneratedCity['homes'] = []
    const outerHomes: GeneratedCity['homes'] = []
    for (const h of this.homes) {
      const hx = this.graph.nodes[h.node * 3]
      const hz = this.graph.nodes[h.node * 3 + 2]
      const r = Math.hypot(hx, hz)
      if (r <= 650) innerHomes.push(h)
      else if (r <= 1200) midHomes.push(h)
      else outerHomes.push(h)
    }
    const pickWeightedHome = () => {
      const u = rng()
      if (u < 0.46 && innerHomes.length) return rng.pick(innerHomes)
      if (u < 0.82 && midHomes.length) return rng.pick(midHomes)
      if (outerHomes.length) return rng.pick(outerHomes)
      if (midHomes.length) return rng.pick(midHomes)
      if (innerHomes.length) return rng.pick(innerHomes)
      return rng.pick(this.homes)
    }
    for (let i = 0; i < count; i++) {
      let pick = rng() * sum, role = roles[0].role
      for (const r of roles) { if ((pick -= r.share) <= 0) { role = r.role; break } }
      const look = lookFor(pal, role)
      this.roleOf[role] = look
      const homeRec = pickWeightedHome()
      const home = homeRec.node
      const validLot = homeRec.lot >= 0 ? homeRec.lot : (this.homes.find(h => h.lot >= 0)?.lot ?? 0)
      const skin = new Color(rng.pick(pal.skin)), hair = new Color(rng.pick(pal.hair))
      const cloth = new Color(rng.pick(look.colors))
      const colors: Agent['colors'] = {
        legL: skin, legR: skin, armL: cloth, armR: cloth, head: skin, hair,
        bodyShort: cloth, bodyLong: cloth, skirt: cloth,
        drape: new Color(look.trim ?? look.colors[0]),
      }
      if (look.garment === 'armor') { colors.bodyShort = new Color(look.trim ?? '#9aa0a6'); colors.armL = colors.armR = skin }
      if (look.garment === 'loincloth') { colors.bodyShort = skin; colors.armL = colors.armR = skin }
      if (look.garment === 'suit' || look.garment === 'jumpsuit' || look.garment === 'coat') colors.legL = colors.legR = cloth.clone().multiplyScalar(0.6)
      if (look.head && look.head !== 'none') colors[look.head] = new Color(look.head === 'helmet' ? (look.trim ?? '#9aa0a6') : look.head === 'veil' || look.head === 'hood' ? cloth : look.trim ?? look.colors[0])
      if (look.carry && look.carry !== 'none') {
        colors[look.carry] = new Color(({ shield: '#a3262a', spear: '#7a6a5a', basket: '#b08d57', staff: '#6b4a2a', jar: '#b5653a', bag: '#6b4a2a', scroll: '#efe6cf' } as Record<string, string>)[look.carry] ?? '#7a6a5a')
      }
      const seed = seedOf(plan.name, city.era.id, i)
      // Deterministic body independent of whether GLB assets have loaded yet so procedural and
      // GLB-upgraded crowds always bind the exact same CitizenRecord and 24-hour day plan.
      const body: 'male' | 'female' | 'child' =
        role === 'child' ? 'child'
          : role === 'woman' ? 'female'
            : role === 'plebeian' && hashUnit(seed, 101) < 0.45 ? 'female'
              : 'male'
      const scaleJitter = rng.range(0.94, 1.06)
      const initHeading = rng() * Math.PI * 2
      const initPhase = rng() * 10
      const offset = rng.range(-1.6, 1.6)
      const variant = rng.int(0, 3)
      const animPhase = rng() * 10
      const rank = rng()
      const initTemp = computeCitizenTemperament({
        seed,
        role,
        body,
        lifeStage: body === 'child' ? 'child' : 'adult',
        patrol: !!look.patrol,
      })
      this.agents.push({
        role,
        body,
        look,
        scale: (chars.length ? 1.06 : (look.scale ?? 1) * FIGURE_SCALE) * scaleJitter,
        x: this.graph.nodes[home * 3],
        y: this.graph.nodes[home * 3 + 1],
        z: this.graph.nodes[home * 3 + 2],
        heading: initHeading,
        home,
        node: home,
        phase: initPhase,
        walking: false,
        talking: false,
        offset,
        hidden: false,
        char: -1,
        variant,
        animPhase,
        homeFrom: homeRec.from,
        homeTo: homeRec.to,
        rank,
        absent: yr < homeRec.from || yr >= homeRec.to || rank > this.share,
        seed,
        lot: validLot,
        work: null,
        flow: -1,
        leg: 0,
        carrying: null,
        schedule: [],
        activity: 'out in the city',
        activityShown: t('out in the city'),
        dynastySeed: seedOf(plan.name, 'crowd-dynasty', validLot, i),
        stopIndex: -1,
        goingHome: false,
        patrol: !!look.patrol,
        colors,
        routeExact: false,
        positioned: false,
        evalStamp: 0,
        temperament: initTemp,
        nightWork: false,
        behavior: 'strolling',
        posture: 'idle',
        moveSpeed: 0,
        innerLife: {
          temperament: initTemp.archetype,
          mood: 'content',
          behavior: 'strolling',
          posture: 'idle',
          thought: 'Stepping out into the neighborhood.',
          energy: 0.72,
          hunger: 0.35,
          social: 0.55,
          curiosity: 0.52,
        },
      })
    }

    if (society) this.assignWork(city, society, yr)
    this.setupCarriedProps()

    if (chars.length) {
      this.setupCharacters(chars, makeRng(seedOf(plan.name, city.era.id, 'chars')))
      return
    }
    const geos = partGeometries(voxel)
    const mat = new MeshLambertMaterial({ flatShading: true })
    const parts = Object.keys(geos) as PartName[]
    for (const name of parts) {
      const users = this.agents.filter(a => this.uses(a, name))
      if (!users.length) continue
      const mesh = new InstancedMesh(geos[name], mat, this.agents.length)
      mesh.instanceMatrix.setUsage(DynamicDrawUsage)
      mesh.frustumCulled = false
      mesh.castShadow = true
      for (let i = 0; i < this.agents.length; i++) {
        mesh.setMatrixAt(i, this.zero)
        mesh.setColorAt(i, this.agents[i].colors[name] ?? this.agents[i].colors.bodyShort ?? new Color('#888'))
      }
      this.meshes.set(name, mesh)
      this.group.add(mesh)
    }
  }

  get size() { return this.agents.length }

  get currentCalendar(): RomanCalendarDay { return this.calendar }

  private setupCarriedProps() {
    if (!this.agents.length) return
    const geos = buildCarriedPropGeometries()
    const matSpecs: Record<Exclude<CarriedPropKind, 'none'>, MeshLambertMaterial> = {
      basket: new MeshLambertMaterial({ vertexColors: true, flatShading: true }),
      amphora: new MeshLambertMaterial({ vertexColors: true, flatShading: true }),
      scroll: new MeshLambertMaterial({ vertexColors: true, flatShading: true }),
      sack: new MeshLambertMaterial({ vertexColors: true, flatShading: true }),
      bread: new MeshLambertMaterial({ vertexColors: true, flatShading: true }),
      cup: new MeshLambertMaterial({ vertexColors: true, flatShading: true }),
      lantern: (() => {
        const lm = new MeshLambertMaterial({
          vertexColors: true,
          flatShading: true,
        })
        lm.onBeforeCompile = shader => {
          shader.uniforms['uNight'] = cityUniforms.uNight
          shader.uniforms['uTime'] = cityUniforms.uTime
          shader.vertexShader = shader.vertexShader
            .replace('#include <common>', `#include <common>\nvarying vec3 vLanternWorld;`)
            .replace(
              '#include <worldpos_vertex>',
              `#include <worldpos_vertex>\nvLanternWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;`,
            )
          shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', `#include <common>\nuniform float uNight;\nuniform float uTime;\nvarying vec3 vLanternWorld;`)
            .replace(
              '#include <emissivemap_fragment>',
              `#include <emissivemap_fragment>
              // Only the warm amber horn/glass core emits light; bronze handle, hood & pan stay dark bronze
              float coreMask = smoothstep(0.45, 0.72, diffuseColor.r) * smoothstep(0.32, 0.58, diffuseColor.g);
              float flick = 0.90 + 0.10 * sin(uTime * 6.2 + vLanternWorld.x * 1.9 + vLanternWorld.z * 2.3);
              totalEmissiveRadiance += vec3(1.22, 0.78, 0.26) * coreMask * (0.45 + uNight * 2.45) * flick;`,
            )
        }
        lm.customProgramCacheKey = () => 'tg-crowd-lantern-v1'
        return lm
      })(),
    }
    for (const kind of CARRIED_PROP_KINDS) {
      const mesh = new InstancedMesh(geos[kind], matSpecs[kind], Math.max(1, this.agents.length))
      mesh.instanceMatrix.setUsage(DynamicDrawUsage)
      mesh.frustumCulled = false
      mesh.castShadow = false
      mesh.count = 0
      this.carriedPropMeshes.set(kind, mesh)
      this.group.add(mesh)
    }
  }

  /** Switch the shared Roman calendar day (season, Nundinae, Ludi, feasts, Mare Clausum). */
  setCalendarDay(dayIndex: number) {
    const nextIdx = Math.floor(Number.isFinite(dayIndex) ? dayIndex : 0)
    const nextCal = romanCalendarFor(this.year, nextIdx)
    const changed =
      nextIdx !== this.calendarDayIndex ||
      nextCal.season !== this.calendar.season ||
      nextCal.dayKind !== this.calendar.dayKind ||
      nextCal.year !== this.calendar.year
    this.calendarDayIndex = nextIdx
    this.calendar = nextCal
    if (changed && this.society) {
      this.assignDayPlans()
      this.livingWorld = null
      this.repositionForHour(this.lastHour)
    }
  }

  setDaySeconds(seconds: number) {
    const clamped = Math.max(60, seconds)
    if (clamped !== this.daySeconds) {
      this.daySeconds = clamped
      this.livingWorld = null
    }
  }

  setSelectedAgent(agentIndex: number) {
    this.selectedAgentIndex = agentIndex
  }

  setEngagedAgents(indices: Iterable<number>) {
    const next = new Set(indices)
    for (const i of this.engagedAgents) {
      if (!next.has(i) && this.agents[i]) {
        this.agents[i].engagedHold = undefined
      }
    }
    for (const i of next) {
      const a = this.agents[i]
      if (a && a.positioned && !a.absent && !a.inside && !a.engagedHold) {
        a.engagedHold = { x: a.x, y: a.y, z: a.z, heading: a.heading }
      }
    }
    this.engagedAgents = next
  }

  private setupCharacters(chars: CharacterAsset[], rng: ReturnType<typeof makeRng>) {
    this.chars = chars
    const counts = new Array(chars.length).fill(0)
    for (const a of this.agents) {
      const role = a.role
      // Prefer exact (role, body) match so male/female plebeian meshes stay aligned with CitizenRecord
      let pool = chars.map((c, i) => [c, i] as const).filter(([c]) => c.role === role && c.body === a.body)
      if (!pool.length) pool = chars.map((c, i) => [c, i] as const).filter(([c]) => c.role === role)
      if (!pool.length) pool = chars.map((c, i) => [c, i] as const).filter(([c]) => c.body === a.body)
      if (!pool.length) pool = chars.map((c, i) => [c, i] as const)
      const [c, idx] = rng.pick(pool)
      a.char = idx
      // the colorways that suit this period (the atlas has four)
      a.variant = c.variants?.length ? rng.pick(c.variants) : rng.int(0, 3)
      counts[idx]++
    }
    this.charMeshes = chars.map((c, i) => {
      const mesh = crowdMesh(c, Math.max(1, counts[i]))
      mesh.instanceMatrix.setUsage(DynamicDrawUsage)
      for (const name of ['aAnim', 'aUvOffset']) (mesh.geometry.getAttribute(name) as InstancedBufferAttribute).setUsage(DynamicDrawUsage)
      mesh.count = 0
      mesh.castShadow = false
      this.group.add(mesh)
      return mesh
    })
  }

  /** Each frame, every character's InstancedMesh gets just the people in view, packed at the front, so the
   * GPU skins only those */
  setHeroAgents(indices: Iterable<number>) {
    this.heroAgents = new Set(indices)
  }

  setInteriorLocation(key: string | null, floor: number | null = null) {
    this.interiorKey = key
    this.interiorFloor = floor
  }

  setFootSurfaceSampler(sampler: CrowdFootSurfaceSampler | null) {
    this.footSurfaceSampler = sampler
  }

  private clearPathCache() {
    this.routeCache.clear()
    for (const a of this.agents) a.routeExact = false
  }

  private buildCachedRoute(raw: number[] | null): CachedRoute | null {
    if (!raw || raw.length < 2) return null
    const nodes = Int32Array.from(raw)
    const cumDist = new Float32Array(nodes.length)
    const pos = this.graph.nodes
    let total = 0
    for (let i = 1; i < nodes.length; i++) {
      const a = nodes[i - 1], b = nodes[i]
      total += Math.hypot(pos[b * 3] - pos[a * 3], pos[b * 3 + 2] - pos[a * 3 + 2])
      cumDist[i] = total
    }
    return { nodes, cumDist, totalLen: total }
  }

  private getCachedRoute(
    fromNode: number,
    toNode: number,
    allowSolve: boolean,
    budget?: { left: number },
  ): { solved: boolean; route: CachedRoute | null } {
    if (fromNode === toNode) return { solved: true, route: null }
    const key = `${fromNode}>${toNode}`
    if (this.routeCache.has(key)) {
      return { solved: true, route: this.routeCache.get(key) ?? null }
    }
    // Check reverse direction in cache (street graph is undirected for walking!)
    const revKey = `${toNode}>${fromNode}`
    if (this.routeCache.has(revKey)) {
      const rev = this.routeCache.get(revKey)
      if (!rev) {
        this.routeCache.set(key, null)
        return { solved: true, route: null }
      }
      const len = rev.nodes.length
      const fwdNodes = new Int32Array(len)
      const fwdCum = new Float32Array(len)
      const total = rev.totalLen
      for (let i = 0; i < len; i++) {
        fwdNodes[i] = rev.nodes[len - 1 - i]
        fwdCum[i] = Math.max(0, total - rev.cumDist[len - 1 - i])
      }
      const fwd: CachedRoute = { nodes: fwdNodes, cumDist: fwdCum, totalLen: total }
      this.routeCache.set(key, fwd)
      return { solved: true, route: fwd }
    }
    if (!allowSolve) return { solved: false, route: null }
    if (budget) {
      if (budget.left <= 0) return { solved: false, route: null }
      budget.left--
    }
    if (this.routeCache.size >= MAX_CACHED_ROUTES) {
      this.routeCache.clear()
    }
    const raw = this.graph.path(fromNode, toNode, 18000)
    const built = this.buildCachedRoute(raw)
    this.routeCache.set(key, built)
    return { solved: true, route: built }
  }

  /**
   * Deterministically attenuate a lateral street offset along the SAME side with real pedestrian
   * body clearance (`0.34 m` radius) so narrow alleys, monument balustrades, noticeboards, stalls,
   * benches, and columns never let walkers clip through props or walls.
   */
  private resolveWalkableOffset(
    cx: number,
    cz: number,
    nx: number,
    nz: number,
    offset: number,
  ): { x: number; y: number; z: number } {
    const center = this.walkSurface.sample(cx, cz, this.year)
    const centerClear = center.walkable ? this.walkSurface.isClearPoint(cx, cz, this.year, 0.34, 0.80, center) : null
    if (centerClear && Math.abs(offset) < 0.05) return { x: cx, y: centerClear.y, z: cz }
    if (Math.abs(offset) >= 0.05) {
      for (const scale of [1.0, 0.60, 0.25]) {
        const tx = cx + nx * offset * scale
        const tz = cz + nz * offset * scale
        const res = this.walkSurface.isClearPoint(tx, tz, this.year, 0.34, 0.80)
        if (res && Math.abs(res.y - center.y) <= 0.85) {
          return { x: tx, y: res.y, z: tz }
        }
      }
    }
    if (centerClear) return { x: cx, y: centerClear.y, z: cz }
    // Centerline itself grazes a solid prop, balustrade wall, or monument corner: bypass cleanly
    // keeping strictly on the walker's preferred side first so pedestrians never teleport across the street!
    const sign = offset >= 0 ? 1 : -1
    for (const dist of [0.55, 1.15, 1.75, 2.35, -0.55, -1.15, -1.75, -2.35]) {
      const tx = cx + nx * dist * sign
      const tz = cz + nz * dist * sign
      const res = this.walkSurface.isClearPoint(tx, tz, this.year, 0.34, 0.80)
      if (res && Math.abs(res.y - center.y) <= 1.25) {
        return { x: tx, y: res.y, z: tz }
      }
    }
    // Wide prop/stall fallback: search lateral-first angles with bounded radius (<= 1.45 m)
    // so bypassing an obstacle never throws a walker 2.5 m forward/backward along the carriageway.
    const baseAng = Math.atan2(nz * sign, nx * sign)
    for (const r of [0.9, 1.45]) {
      for (const dk of [0, 1, -1, 4, 3, -3, 2, -2]) {
        const a = baseAng + (dk / 8) * Math.PI * 2
        const tx = cx + Math.cos(a) * r
        const tz = cz + Math.sin(a) * r
        const res = this.walkSurface.isClearPoint(tx, tz, this.year, 0.34, 0.80)
        if (res && Math.abs(res.y - center.y) <= 1.35) {
          return { x: tx, y: res.y, z: tz }
        }
      }
    }
    if (center.walkable) return { x: cx, y: center.y, z: cz }
    return { x: cx, y: center.y, z: cz }
  }

  private sampleRoutePoint(route: CachedRoute, dist: number, offset: number): { x: number; y: number; z: number; heading: number; node: number; segIdx: number; onIdealLane: boolean } {
    const pos = this.graph.nodes
    const cum = route.cumDist
    const nodes = route.nodes
    const last = nodes.length - 1
    const d = Math.max(0, Math.min(route.totalLen, dist))
    let lo = 0, hi = last - 1
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1
      if (cum[mid] <= d) lo = mid
      else hi = mid - 1
    }
    const segLen = Math.max(0.001, cum[lo + 1] - cum[lo])
    const t = Math.max(0, Math.min(1, (d - cum[lo]) / segLen))
    const p0 = nodes[lo], p1 = nodes[lo + 1]
    const x0 = pos[p0 * 3], z0 = pos[p0 * 3 + 2]
    const x1 = pos[p1 * 3], z1 = pos[p1 * 3 + 2]
    const dx = (x1 - x0) / segLen
    const dz = (z1 - z0) / segLen
    const cx = x0 + (x1 - x0) * t
    const cz = z0 + (z1 - z0) * t
    // Smooth lateral normal & corner-offset taper across polyline bends so turning sharp corners
    // never produces a discontinuous sidewalk jump (corner-whip velocity spike).
    let nx = -dz, nz = dx
    let effOff = offset
    const dStart = d - cum[lo]
    const dEnd = cum[lo + 1] - d
    const cornerBlend = Math.min(2.6, segLen * 0.48)
    if (lo > 0 && dStart < cornerBlend && cornerBlend > 0.05) {
      const pPrev = nodes[lo - 1]
      const pdx = x0 - pos[pPrev * 3], pdz = z0 - pos[pPrev * 3 + 2]
      const pLen = Math.hypot(pdx, pdz)
      if (pLen > 0.001) {
        const pnx = -pdz / pLen, pnz = pdx / pLen
        const dot = Math.max(-1, Math.min(1, pnx * nx + pnz * nz))
        const u = dStart / cornerBlend // 0 at vertex -> 1 interior
        const w = u * u * (3 - 2 * u)
        const mx = pnx + nx, mz = pnz + nz
        const mLen = Math.hypot(mx, mz)
        if (mLen > 0.15) {
          const bnx = (mx / mLen) * (1 - w) + nx * w
          const bnz = (mz / mLen) * (1 - w) + nz * w
          const bLen = Math.hypot(bnx, bnz)
          if (bLen > 0.001) { nx = bnx / bLen; nz = bnz / bLen }
        }
        const sharpScale = 0.25 + 0.75 * Math.max(0, (dot + 1) * 0.5)
        effOff *= sharpScale * (1 - w) + w
      }
    } else if (lo + 1 < last && dEnd < cornerBlend && cornerBlend > 0.05) {
      const pNext = nodes[lo + 2]
      const ndx = pos[pNext * 3] - x1, ndz = pos[pNext * 3 + 2] - z1
      const nLen = Math.hypot(ndx, ndz)
      if (nLen > 0.001) {
        const nnx = -ndz / nLen, nnz = ndx / nLen
        const dot = Math.max(-1, Math.min(1, nnx * nx + nnz * nz))
        const u = dEnd / cornerBlend // 0 at vertex -> 1 interior
        const w = u * u * (3 - 2 * u)
        const mx = nnx + nx, mz = nnz + nz
        const mLen = Math.hypot(mx, mz)
        if (mLen > 0.15) {
          const bnx = (mx / mLen) * (1 - w) + nx * w
          const bnz = (mz / mLen) * (1 - w) + nz * w
          const bLen = Math.hypot(bnx, bnz)
          if (bLen > 0.001) { nx = bnx / bLen; nz = bnz / bLen }
        }
        const sharpScale = 0.25 + 0.75 * Math.max(0, (dot + 1) * 0.5)
        effOff *= sharpScale * (1 - w) + w
      }
    }
    const placed = this.resolveWalkableOffset(cx, cz, nx, nz, effOff)
    const idealX = cx + nx * effOff
    const idealZ = cz + nz * effOff
    const onIdealLane = Math.abs(placed.x - idealX) < 0.06 && Math.abs(placed.z - idealZ) < 0.06
    return { x: placed.x, y: placed.y, z: placed.z, heading: Math.atan2(dx, dz), node: t < 0.5 ? p0 : p1, segIdx: lo, onIdealLane }
  }

  private sampleRouteSmooth(route: CachedRoute, dist: number, offset: number, reverse = false): { x: number; y: number; z: number; heading: number; node: number } {
    const d = reverse ? route.totalLen - dist : dist
    const effOff = reverse ? -offset : offset
    const p = this.sampleRoutePoint(route, d, effOff)
    const lookStep = 1.6
    const dAhead = reverse ? Math.max(0, d - lookStep) : Math.min(route.totalLen, d + lookStep)
    const cum = route.cumDist
    // Straightaway fast path: when not near a polyline vertex and un-deflected, tangent equals segment heading without a 2nd walkSurface sweep
    if (p.onIdealLane && dAhead >= cum[p.segIdx] + 0.05 && dAhead <= cum[p.segIdx + 1] - 0.05) {
      return { x: p.x, y: p.y, z: p.z, heading: reverse ? p.heading + Math.PI : p.heading, node: p.node }
    }
    const pAhead = this.sampleRoutePoint(route, dAhead, effOff)
    const dx = pAhead.x - p.x
    const dz = pAhead.z - p.z
    const heading = Math.hypot(dx, dz) > 0.02 ? Math.atan2(dx, dz) : reverse ? p.heading + Math.PI : p.heading
    return { x: p.x, y: p.y, z: p.z, heading, node: p.node }
  }

  private exteriorSurfaceY(x: number, z: number): number {
    return this.walkSurface.heightAt(x, z, this.year)
  }

  private groundAgent(a: Agent) {
    if (a.inside) {
      const sampledY = this.footSurfaceSampler?.(a.x, a.z, a.inside.y, a.inside)
      a.y = sampledY !== null && sampledY !== undefined && Number.isFinite(sampledY) ? sampledY : a.inside.y
      return
    }
    a.y = this.walkSurface.heightAt(a.x, a.z, this.year)
  }

  /** Visual-only micro-lift onto close-up 3D cobblestones without perturbing canonical UTC-lockstep `a.y`. */
  private renderFootY(a: Agent): number {
    if (a.inside || !this.footSurfaceSampler) return a.y
    const sampledY = this.footSurfaceSampler(a.x, a.z, a.y, null)
    if (sampledY !== null && sampledY !== undefined && Number.isFinite(sampledY) && sampledY > a.y && sampledY <= a.y + 0.14) {
      return sampledY
    }
    return a.y
  }

  private hiddenFromView(a: Agent): boolean {
    if (!a.inside) return this.interiorKey !== null
    const key = a.inside.lot !== undefined ? `lot:${a.inside.lot}` : `site:${a.inside.siteId ?? ''}`
    return this.interiorKey !== key || this.interiorFloor !== a.inside.floor
  }

  private drawCharacters(cam: Vector3, camera?: Camera) {
    const up = new Vector3(0, 1, 0)
    const xAxis = new Vector3(1, 0, 0)
    const qTilt = new Quaternion()
    const pos = new Vector3(), scl = new Vector3()
    const r2 = UPDATE_RADIUS * UPDATE_RADIUS
    if (camera) {
      this.viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      this.frustum.setFromProjectionMatrix(this.viewProj)
    }
    const n = new Array(this.charMeshes.length).fill(0)
    const anims = this.charMeshes.map(m => m.geometry.getAttribute('aAnim') as InstancedBufferAttribute)
    const uvs = this.charMeshes.map(m => m.geometry.getAttribute('aUvOffset') as InstancedBufferAttribute)
    const visibleForProps: number[] = []
    for (const [agentIndex, a] of this.agents.entries()) {
      if (this.heroAgents.has(agentIndex) || this.hiddenFromView(a)) continue
      if (a.hidden || a.absent || (a.x - cam.x) ** 2 + (a.z - cam.z) ** 2 > r2) continue
      this.groundAgent(a)
      const footY = this.renderFootY(a)
      this.bounds.center.set(a.x, footY + 0.9 * a.scale, a.z)
      if (camera && !this.frustum.intersectsSphere(this.bounds)) continue
      visibleForProps.push(agentIndex)

      // Map rich posture onto all 5 baked GLB clips (Walk, Idle, Sit, Cheer, Talk) + ergonomic transforms
      let anim: AnimName = 'Idle'
      let fps = 26
      let yOff = 0
      let pitchX = 0
      if (a.walking || a.posture === 'walk') {
        anim = 'Walk'
        const speedRatio = Math.max(0.65, Math.min(1.38, (a.moveSpeed > 0.05 ? a.moveSpeed : WALK_SPEED) / WALK_SPEED))
        fps = 30 * speedRatio * (a.scale < 0.9 ? 1.22 : 1)
      } else if (a.posture === 'sleep') {
        if (a.inside) {
          // Reclined horizontally on bed/pallet/hearth mat inside cutaway rooms
          anim = 'Idle'
          fps = 6
          yOff = 0.30 * a.scale
          pitchX = -Math.PI * 0.5
        } else {
          // Drowsy midday shade doze seated on a stone bench/exedra
          anim = 'Sit'
          fps = 8
          yOff = -0.06 * a.scale
          pitchX = 0.14
        }
      } else if (a.posture === 'sit') {
        anim = 'Sit'
        fps = a.talking ? 26 : 18
        yOff = -0.05 * a.scale
      } else if (a.posture === 'cheer') {
        anim = 'Cheer'
        fps = 28
      } else if (a.posture === 'eat') {
        anim = a.talking ? 'Talk' : 'Idle'
        fps = 20
      } else if (a.talking || a.posture === 'talk') {
        anim = 'Talk'
        fps = 27 + (a.seed % 6)
      } else if (a.posture === 'work') {
        anim = a.behavior === 'browsing_stall' || a.behavior === 'tending_work' ? 'Talk' : 'Idle'
        fps = 22
      } else {
        anim = 'Idle'
        fps = 22 + (a.seed % 7)
      }

      const c = this.chars[a.char]
      const clip = c.clips[anim] ?? c.clips['Idle'] ?? Object.values(c.clips)[0]
      const i = n[a.char]++
      anims[a.char].setXYZW(i, clip.row, clip.frames, a.animPhase, fps)
      uvs[a.char].setXY(i, (a.variant % 2) * 0.5, Math.floor(a.variant / 2) * 0.5)
      this.q.setFromAxisAngle(up, a.heading)
      if (pitchX !== 0) {
        qTilt.setFromAxisAngle(xAxis, pitchX)
        this.q.multiply(qTilt)
      }
      pos.set(a.x, footY + yOff, a.z)
      scl.setScalar(a.scale)
      this.m.compose(pos, this.q, scl)
      this.charMeshes[a.char].setMatrixAt(i, this.m)
    }
    this.charMeshes.forEach((mesh, k) => {
      mesh.count = n[k]
      if (!n[k]) return
      for (const attr of [mesh.instanceMatrix, anims[k], uvs[k]]) {
        attr.clearUpdateRanges()
        attr.addUpdateRange(0, n[k] * attr.itemSize)
        attr.needsUpdate = true
      }
    })
    this.updateCarriedProps(visibleForProps)
  }

  private updateCarriedProps(visibleIndices: number[]) {
    this.activeLanternCount = 0
    if (!this.carriedPropMeshes.size) return
    const lw = this.ensureLivingWorld()
    const counts: Record<Exclude<CarriedPropKind, 'none'>, number> = {
      basket: 0,
      amphora: 0,
      scroll: 0,
      sack: 0,
      lantern: 0,
      bread: 0,
      cup: 0,
    }
    if (lw) {
      const up = new Vector3(0, 1, 0)
      const pos = new Vector3()
      const scl = new Vector3()
      for (let idx = 0; idx < visibleIndices.length; idx++) {
        const agentIndex = visibleIndices[idx]
        const a = this.agents[agentIndex]
        const prop = lw.carriedPropAt(agentIndex, this.lastHour, a.carrying, a.walking, a.behavior)
        if (prop === 'none') continue
        // Children never hoist heavy adult amphorae/grain sacks or lit oil lanterns or wine cups
        if (a.body === 'child' && (prop === 'sack' || prop === 'amphora' || prop === 'lantern' || prop === 'cup')) continue
        const mesh = this.carriedPropMeshes.get(prop)
        if (!mesh) continue
        const slot = counts[prop]++
        const bob = a.walking ? Math.abs(Math.sin(a.phase)) * 0.045 : 0
        const sitDrop = a.posture === 'sit' ? -0.26 * a.scale : 0
        const bodyScale = a.body === 'child' ? 0.64 : 1.0
        const s = a.scale * bodyScale
        const footY = this.renderFootY(a)
        this.q.setFromAxisAngle(up, a.heading)
        // Shift soldier night lanterns to left hand so they never clip baked GLB right-hand spear/gladius gear
        const leftShift = this.chars.length > 0 && prop === 'lantern' && isMilitaryRole(a.role) ? -0.58 * s : 0
        const cosH = Math.cos(a.heading)
        const sinH = Math.sin(a.heading)
        const sx = leftShift !== 0 ? cosH * leftShift : 0
        const sz = leftShift !== 0 ? -sinH * leftShift : 0
        pos.set(a.x + sx, footY + bob + sitDrop, a.z + sz)
        scl.setScalar(s)
        this.m.compose(pos, this.q, scl)
        mesh.setMatrixAt(slot, this.m)
        if (prop === 'lantern' && this.activeLanternCount < 256) {
          // Exact world position of the glowing lantern horn core (local [0.30, 1.04, 0.34] rotated by heading)
          const lx = 0.30 * s + leftShift
          const lz = 0.34 * s
          const o = this.activeLanternCount * 5
          this.activeLanterns[o] = a.x + lx * cosH + lz * sinH
          this.activeLanterns[o + 1] = footY + bob + sitDrop + 1.04 * s
          this.activeLanterns[o + 2] = a.z - lx * sinH + lz * cosH
          this.activeLanterns[o + 3] = footY
          this.activeLanterns[o + 4] = s
          this.activeLanternCount++
        }
      }
    }
    for (const kind of CARRIED_PROP_KINDS) {
      const mesh = this.carriedPropMeshes.get(kind)
      if (!mesh) continue
      mesh.count = counts[kind]
      if (counts[kind] > 0) {
        mesh.instanceMatrix.clearUpdateRanges()
        mesh.instanceMatrix.addUpdateRange(0, counts[kind] * 16)
        mesh.instanceMatrix.needsUpdate = true
      }
    }
  }

  /**
   * Read-only view of currently visible carried night lanterns for `CityNightGlowLayer`.
   * Each entry is 5 floats: `[flameX, flameY, flameZ, footY, scale]`.
   */
  getActiveLanterns(): { data: Float32Array; count: number } {
    return { data: this.activeLanterns, count: this.activeLanternCount }
  }

  private roleOf: Record<string, RoleLook> = {}

  private uses(a: Agent, name: PartName): boolean {
    const g = a.look.garment
    switch (name) {
      case 'legL': case 'legR': case 'armL': case 'armR': case 'head': return true
      case 'hair': return !a.look.head || a.look.head === 'none' || a.look.head === 'crown' || a.look.head === 'headdress'
      case 'bodyLong': return LONG.has(g)
      case 'bodyShort': return !LONG.has(g)
      case 'skirt': return SKIRTED.has(g)
      case 'drape': return g === 'toga' || !!(a.look.trim && g === 'robe')
      default: return a.look.head === name || (!this.carriedPropMeshes.size && a.look.carry === name)
    }
  }

  /** the way along the streets of the year shown from one node to another (for the goods map) */
  route(from: number, to: number): number[] | null {
    return this.graph.path(from, to, 60000)
  }

  get economy(): Society | null { return this.society }

  /** a new economy (the year moved on): everyone's work is given out again */
  setSociety(soc: Society, year: number) {
    const yr = Math.round(year)
    if (soc === this.society && yr === this.year && yr === this.planYear) return
    this.society = soc
    this.year = yr
    this.calendar = romanCalendarFor(yr, this.calendarDayIndex)
    if (this.graph.year !== yr) {
      this.graph.year = yr
      this.clearPathCache()
    }
    this.shops = []
    this.shopByLot.clear()
    this.shopGrid.clear()
    this.livingWorld = null
    this.syncAbsentState(yr, this.share)
    for (const a of this.agents) { a.work = null; a.flow = -1; a.leg = 0; a.carrying = null; a.engagedHold = undefined; a.positioned = false }
    this.assignWork(this.city, soc, yr)
  }

  /** give people their work: a shop or workshop near home, or a round carrying goods along a supply flow */
  private assignWork(city: GeneratedCity, soc: Society, year: number) {
    const yr = Math.round(year)
    const rng = makeRng(seedOf(soc.cityName, city.era.id, 'work'))
    const L = city.lots
    const nearest = connectedNodeFinder(city.nav, yr, this.walkSurface)
    this.shops = []
    this.shopByLot.clear()
    this.shopGrid.clear()
    for (let i = 0; i < L.trade.length; i++) {
      if (!L.trade[i]) continue
      if (yr < L.f[i * 8 + 5] || yr >= L.f[i * 8 + 6]) continue
      const trade = soc.places.tradeOfLot(i, yr, soc.culture)
      if (!trade) continue
      const node = nearest(L.f[i * 8], L.f[i * 8 + 1], 60)
      if (node < 0) continue
      const shop = {
        lot: i,
        node,
        x: L.f[i * 8],
        z: L.f[i * 8 + 1],
        tradeId: trade.id,
        tradeLabel: trade.label,
        sells: trade.sells,
        needs: trade.needs,
        label: soc.places.lotLabel(i, yr, soc.culture),
        labelShown: soc.places.lotLabelShown(i, yr, soc.culture),
      }
      this.shops.push(shop)
      this.shopByLot.set(i, shop)
    }
    // a grid of shops, to find the ones near a home (reused by assignDayPlans in O(1))
    this.shops.forEach((sh, k) => {
      const key = `${Math.floor(sh.x / SHOP_GRID_CELL)},${Math.floor(sh.z / SHOP_GRID_CELL)}`
      const l = this.shopGrid.get(key)
      if (l) l.push(k)
      else this.shopGrid.set(key, [k])
    })
    const flowWeights = soc.flows.map(f => Math.sqrt(f.volume))
    const flowTotal = flowWeights.reduce((s, w) => s + w, 0)
    for (const a of this.agents) {
      if (a.role === 'child' || a.patrol) continue
      const r = rng()
      if (CARRYING_ROLES.has(a.role) && r < 0.2 && soc.flows.length) {
        let pick = rng() * flowTotal, fi = 0
        for (let k = 0; k < flowWeights.length; k++) { if ((pick -= flowWeights[k]) <= 0) { fi = k; break } }
        a.flow = fi
        const f = soc.flows[fi]
        a.work = { node: f.from.node, lot: -1, label: f.from.name, labelShown: f.from.nameShown, occupation: f.mode === 'cart' ? mark('carter') : f.mode === 'van' ? mark('delivery driver') : f.good === 'water' ? mark('water carrier') : mark('porter') }
      } else if (WORKING_ROLES.has(a.role) && r < 0.55 && this.shops.length) {
        // a shop near home: most people worked within a walk of where they lived
        const hx = city.nav.nodes[a.home * 3], hz = city.nav.nodes[a.home * 3 + 2]
        const kx = Math.floor(hx / SHOP_GRID_CELL), kz = Math.floor(hz / SHOP_GRID_CELL)
        const near: number[] = []
        for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) near.push(...(this.shopGrid.get(`${kx + dx},${kz + dz}`) ?? []))
        if (!near.length) continue
        const sh = this.shops[near[Math.floor(rng() * near.length)]]
        const trade = soc.places.tradeOfLot(sh.lot, yr, soc.culture)
        a.work = { node: sh.node, lot: sh.lot, label: sh.label, labelShown: sh.labelShown, occupation: trade?.worker ?? mark('shop worker') }
      }
    }
    this.assignDayPlans()
  }

  /** Hydrate every agent's real generational CitizenRecord alive at `year`. Returns true if any generation changed. */
  private hydrateCitizens(year: number): boolean {
    const soc = this.society
    if (!soc?.demographics || soc.region !== 'italy') return false
    let changedGeneration = false
    const yr = Math.round(year)
    for (const a of this.agents) {
      const prevId = a.citizen?.id
      const district = a.lot >= 0 ? soc.places.districtOf(a.lot) : undefined
      const isMilitary = a.patrol || a.role === 'legionary' || a.role === 'soldier' || a.role === 'guard' || a.role === 'warrior'
      const milOcc = isMilitary ? militaryProfileFor(yr, a.seed).occupation : undefined
      a.citizen = soc.demographics.citizenForSlot({
        slotSeed: a.dynastySeed,
        year: yr,
        eraId: this.city.era.id,
        role: a.role,
        body: a.body,
        district,
        occupation: milOcc ?? a.work?.occupation,
      })
      if (prevId && prevId !== a.citizen.id) changedGeneration = true
    }
    return changedGeneration
  }

  /** Call after async Roman demographics summary / era cohort loads to upgrade every agent in-place. */
  refreshDemographics() {
    for (const a of this.agents) {
      a.plazaEpCache = undefined
      a.streetEpCache = undefined
    }
    this.hydrateCitizens(this.year)
    this.assignDayPlans()
  }

  private nearestShopsFor(hx: number, hz: number, limit = 8) {
    const kx = Math.floor(hx / SHOP_GRID_CELL), kz = Math.floor(hz / SHOP_GRID_CELL)
    const cand: typeof this.shops = []
    // Expanding square rings up to +/-5 cells (1000m) for O(1) lookup
    for (let ring = 0; ring <= 5 && cand.length < limit * 2; ring++) {
      for (let dx = -ring; dx <= ring; dx++) {
        for (let dz = -ring; dz <= ring; dz++) {
          if (ring > 0 && Math.abs(dx) !== ring && Math.abs(dz) !== ring) continue
          const bucket = this.shopGrid.get(`${kx + dx},${kz + dz}`)
          if (!bucket) continue
          for (const idx of bucket) cand.push(this.shops[idx])
        }
      }
    }
    const pool = cand.length ? cand : this.shops.slice(0, Math.min(this.shops.length, 16))
    return pool
      .filter(sh => Math.hypot(sh.x - hx, sh.z - hz) < 1100 || !cand.length)
      .sort((p, q) => (Math.hypot(p.x - hx, p.z - hz) - Math.hypot(q.x - hx, q.z - hz)) || (p.lot - q.lot))
      .slice(0, limit)
  }

  private assignDayPlans() {
    const soc = this.society
    const interiors = soc?.interiors
    if (!soc || !interiors) return
    const yr = Math.round(this.year)
    this.planYear = yr
    interiors.setYear(yr)
    this.hydrateCitizens(yr)

    const culture = soc.culture
    const standingPois = this.pois.filter(p => yr >= p.from && yr < p.to)

    // Pre-index standing sites by Roman civic/religious/leisure/military function
    const bathPois = standingPois.filter(p => ['baths', 'thermae', 'gymnasium'].includes(p.type))
    const paganPois = standingPois.filter(p => ['temple', 'round_temple', 'shrine', 'altar'].includes(p.type))
    const churchPois = standingPois.filter(p => ['church', 'cathedral', 'monastery', 'synagogue'].includes(p.type) || isChristianBasilica(p))
    const worshipPois = yr >= 391 && churchPois.length
      ? churchPois
      : yr >= 313 && churchPois.length
        ? [...churchPois, ...paganPois]
        : paganPois.length ? paganPois : standingPois
    const civicPois = standingPois.filter(p => ['forum', 'agora', 'town_hall', 'palace', 'portico'].includes(p.type) || (p.type === 'basilica' && !isChristianBasilica(p)))
    const schoolPois = standingPois.filter(p => ['library', 'school', 'university', 'forum', 'portico'].includes(p.type) || (p.type === 'basilica' && !isChristianBasilica(p)))
    const leisurePois = standingPois.filter(p => ['theater', 'amphitheater', 'circus', 'stadium', 'arena', 'baths', 'forum', 'plaza', 'portico', 'palace', 'round_temple', 'harbor'].includes(p.type))
    const patrolPois = standingPois.filter(p => ['barracks', 'fortress', 'castle', 'tower', 'gate', 'wall', 'palace', 'forum'].includes(p.type))
    const activeGates = this.city.gateList.filter(g => yr >= g.from && yr < g.to && g.node >= 0 && g.node < this.graph.size)
    const freightPois = standingPois.filter(p => ['warehouse', 'granary', 'harbor', 'dock', 'market'].includes(p.type))

    const toSitePlace = (
      poi: GeneratedCity['pois'][number],
      activity: PlanPlace['activity'],
      seed: number,
    ): PlanPlace | null => {
      const dest = interiors.siteDestination(poi.id, seed, activity, yr)
      if (!dest) return null
      return { node: poi.node, activity, label: poi.name, labelShown: poi.name, interior: dest }
    }

    // Iconic central Roman hubs (Forum, Imperial Fora, Palatine palaces, Pantheon, Saepta, Colosseum,
    // Markets, Baths, and the Emporium river port) draw heavy pedestrian & worker crowds across the city.
    const ICONIC_HUB_TYPES = new Set(['forum', 'plaza', 'agora', 'palace', 'portico', 'round_temple', 'amphitheater', 'baths', 'thermae', 'market', 'basilica', 'harbor'])
    const centralHubsFor = (pool: GeneratedCity['pois']) => {
      const base = pool
        .filter(p => ICONIC_HUB_TYPES.has(p.type) && Math.hypot(p.x, p.z) <= (p.type === 'harbor' ? 1850 : 1150))
        .sort((a, b) => a.id.localeCompare(b.id))
      const src = base.length ? base : pool.filter(p => Math.hypot(p.x, p.z) <= 1150).sort((a, b) => a.id.localeCompare(b.id))
      const weighted: GeneratedCity['pois'] = []
      for (const p of src) {
        const w =
          p.id === 'a-forum-square' ? 8
            : p.id === 'a3-colosseum' ? 10
              : p.type === 'palace' || p.type === 'amphitheater' ? 5
              : p.type === 'forum' || p.type === 'plaza' || p.type === 'portico' || p.type === 'market' || p.type === 'harbor' ? 4
                : p.type === 'round_temple' || p.type === 'baths' || p.type === 'thermae' ? 3
                  : 1
        for (let k = 0; k < w; k++) weighted.push(p)
      }
      return weighted
    }
    const centralCivicHubs = centralHubsFor(civicPois)
    const centralLeisureHubs = centralHubsFor(leisurePois)
    const centralWorshipHubs = centralHubsFor(worshipPois)
    const centralPatrolHubs = centralHubsFor(patrolPois)
    const centralMarketHubs = centralHubsFor(standingPois.filter(p => ['forum', 'plaza', 'market', 'portico', 'harbor', 'amphitheater'].includes(p.type)))

    const nearestPlaces = (
      pool: GeneratedCity['pois'],
      hx: number,
      hz: number,
      activity: PlanPlace['activity'],
      seed: number,
      limit = 5,
      centralHubs?: GeneratedCity['pois'],
    ): PlanPlace[] => {
      const hubSlots = centralHubs && centralHubs.length > 0 && limit >= 5 ? 3 : centralHubs && centralHubs.length > 0 && limit >= 4 ? 2 : 0
      const localCount = Math.max(1, limit - hubSlots)
      const sorted = [...pool]
        .sort((p, q) => (Math.hypot(p.x - hx, p.z - hz) - Math.hypot(q.x - hx, q.z - hz)) || p.id.localeCompare(q.id))
        .slice(0, localCount)
      const picked = [...sorted]
      if (centralHubs && centralHubs.length > 0 && picked.length < limit) {
        const seenIds = new Set(picked.map(p => p.id))
        for (let k = 0; k < 8 && picked.length < limit; k++) {
          const hub = centralHubs[hashU32(seed, 911 + k * 29) % centralHubs.length]
          if (!seenIds.has(hub.id)) {
            seenIds.add(hub.id)
            picked.push(hub)
          }
        }
      }
      const out: PlanPlace[] = []
      picked.forEach((p, idx) => {
        const place = toSitePlace(p, activity, seed + idx * 17)
        if (place) out.push(place)
      })
      return out
    }

    const fallbackLot = this.shops[0]?.lot ?? (this.city.lots.trade.length > 0 ? 0 : -1)

    for (const a of this.agents) {
      const homeLot = a.lot >= 0 && a.lot < this.city.lots.trade.length ? a.lot : fallbackLot
      const homeDest = interiors.lotDestination(homeLot, 'home', a.seed, yr)
        ?? (standingPois[0] ? interiors.siteDestination(standingPois[0].id, a.seed, 'home', yr) : undefined)
      if (!homeDest) continue
      const homeLabel = soc.places.homeLabel(homeLot, yr, culture)
      const homeLabelShown = soc.places.homeLabelShown(homeLot, yr, culture)
      const home: PlanPlace = { node: a.home, activity: 'home', label: homeLabel, labelShown: homeLabelShown, interior: homeDest }

      const mealDest = interiors.lotDestination(homeLot, 'meal', a.seed + 7, yr) ?? homeDest
      const homeMeal: PlanPlace = { node: a.home, activity: 'meal', label: homeLabel, labelShown: homeLabelShown, interior: mealDest }
      const morningDest = interiors.lotDestination(homeLot, 'civic', a.seed + 13, yr) ?? homeDest
      const homeMorning: PlanPlace = { node: a.home, activity: 'civic', label: homeLabel, labelShown: homeLabelShown, interior: morningDest }

      const hx = this.graph.nodes[a.home * 3], hz = this.graph.nodes[a.home * 3 + 2]

      // Nearest standing shops plus iconic central market/forum/portico hubs so shoppers throng civic plazas too
      const shopPool = this.nearestShopsFor(hx, hz, 6)
      const shopping: PlanPlace[] = []
      shopPool.forEach((sh, idx) => {
        const dest = interiors.lotDestination(sh.lot, 'market', a.seed + idx * 11, yr)
        if (dest) shopping.push({ node: sh.node, activity: 'market', label: sh.label, labelShown: sh.labelShown, interior: dest })
      })
      if (centralMarketHubs.length) {
        for (let k = 0; k < 2; k++) {
          const mHub = centralMarketHubs[hashU32(a.seed, 977 + k * 31) % centralMarketHubs.length]
          const place = toSitePlace(mHub, 'market', a.seed + 131 + k * 19)
          if (place) shopping.push(place)
        }
      }

      const baths = nearestPlaces(bathPois.length ? bathPois : standingPois, hx, hz, 'gym', a.seed + 31, 4)
      const worship = nearestPlaces(worshipPois.length ? worshipPois : standingPois, hx, hz, 'worship', a.seed + 47, 5, centralWorshipHubs)
      const civic = nearestPlaces(civicPois.length ? civicPois : standingPois, hx, hz, 'civic', a.seed + 59, 5, centralCivicHubs)
      const school = nearestPlaces(schoolPois.length ? schoolPois : standingPois, hx, hz, 'school', a.seed + 71, 4)
      const leisure = nearestPlaces(leisurePois.length ? leisurePois : standingPois, hx, hz, 'leisure', a.seed + 83, 6, centralLeisureHubs)
      let patrol = a.patrol ? nearestPlaces(patrolPois.length ? patrolPois : civicPois.length ? civicPois : standingPois, hx, hz, 'patrol', a.seed + 97, 5, centralPatrolHubs) : undefined
      // Include real standing Servian/Aurelian/Leonine wall gates in garrison patrol rotations!
      if (a.patrol && activeGates.length && patrol && patrol.length > 0) {
        const nearestGate = [...activeGates].sort((g1, g2) => (Math.hypot(g1.x - hx, g1.z - hz) - Math.hypot(g2.x - hx, g2.z - hz)))[0]
        if (nearestGate && patrol[0]) {
          const gName = nearestGate.name || 'City Gate'
          patrol = [
            ...patrol,
            {
              node: nearestGate.node,
              activity: 'patrol',
              label: gName,
              labelShown: gName,
              interior: patrol[0].interior,
            },
          ]
        }
      }
      const freight = a.flow >= 0 ? nearestPlaces(freightPois.length ? freightPois : standingPois, hx, hz, 'freight', a.seed + 109, 4) : undefined

      // Real interior work destination (whether shop lot OR monument/port/warehouse site!)
      let work: PlanPlace | undefined
      if (a.work) {
        if (a.work.lot >= 0) {
          const dest = interiors.lotDestination(a.work.lot, 'work', a.seed + 5, yr)
          if (dest) work = { node: a.work.node, activity: a.patrol ? 'patrol' : 'work', label: a.work.label, labelShown: a.work.labelShown, interior: dest }
        } else {
          // Freight carrier or site worker -> resolve exact flow origin site interior or nearest freight/market interior
          const flowPoi = standingPois.find(p => p.node === a.work!.node)
            ?? (freightPois.length ? freightPois[Math.abs(a.seed) % freightPois.length] : standingPois[0])
          const dest = flowPoi ? interiors.siteDestination(flowPoi.id, a.seed + 5, 'freight', yr) : undefined
          if (dest && flowPoi) {
            work = { node: flowPoi.node, activity: 'freight', label: flowPoi.name, labelShown: flowPoi.name, interior: dest }
          } else if (shopping[0]) {
            work = { ...shopping[0], activity: 'work' }
          }
        }
      }

      const flow = a.flow >= 0 ? soc.flows[a.flow] : undefined
      const milNightBias = a.patrol ? militaryProfileFor(yr, a.seed).nightDutyBias : 0
      const nightWork = flow ? flow.hours[0] > flow.hours[1] : a.patrol && hashUnit(a.seed, 117) < milNightBias
      const cit = a.citizen
      const sex: 'm' | 'f' = cit?.sex ?? (a.body === 'female' ? 'f' : 'm')
      const status = cit?.status ?? (a.role === 'senator' ? 'elite' : a.role === 'slave' ? 'enslaved' : a.role === 'priest' || a.role === 'monk' ? 'clergy' : a.role === 'citizen' ? 'citizen' : 'commoner')
      const lifeStage = cit?.lifeStage ?? (a.body === 'child' ? 'child' : lifeStageForAge(30))
      a.nightWork = nightWork
      a.temperament = computeCitizenTemperament({
        seed: a.seed,
        role: a.role,
        body: a.body,
        lifeStage,
        status,
        patrol: a.patrol,
      })

      a.schedule = buildDailyPlan({
        seed: seedOf(a.seed, 'individual-day', this.city.era.id, cit?.generation ?? 1),
        year: yr,
        role: a.role,
        sex,
        status,
        lifeStage,
        home,
        homeMeal,
        homeMorning,
        work,
        shopping: shopping.length ? shopping : [home],
        baths: baths.length ? baths : leisure.length ? leisure : [home],
        leisure: leisure.length ? leisure : shopping.length ? shopping : [home],
        worship: worship.length ? worship : leisure.length ? leisure : [home],
        civic: civic.length ? civic : leisure.length ? leisure : [home],
        school: school.length ? school : civic.length ? civic : [home],
        patrol,
        freight,
        nightWork,
        archetypeSlots: cit?.archetypeSlots,
        calendar: this.calendar,
      })
      a.routeExact = false
    }
    this.livingWorld = null
  }

  private doing(a: Agent, p: { en: string; shown: string }) {
    a.activity = p.en
    a.activityShown = p.shown
  }

  private agentWalkSpeed(a: Agent): number {
    const lifeBoost = a.body === 'child' ? 1.06 : a.citizen?.lifeStage === 'elder' ? 0.84 : 1.0
    const tempPace = a.temperament?.paceFactor ?? 1.0
    return WALK_SPEED * lifeBoost * tempPace
  }

  /** Populate `a.behavior`, `a.posture`, and `a.innerLife` from real homeostatic drives & context. */
  private syncInnerLife(
    a: Agent,
    behavior: NpcMicroBehavior,
    stopActivity: PlannedActivity,
    hour: number,
    opts?: {
      posture?: NpcPosture
      placeLabel?: string
      placeLabelShown?: string
      roomShown?: string
      partnerName?: string
      anchorKind?: string
      circleSize?: number
      inSocialCluster?: boolean
      isCrisis?: boolean
      customThought?: string
      updateActivity?: boolean
      seedSalt?: number
    },
  ) {
    const drives = evaluateInnerDrives({
      seed: a.seed,
      year: this.year,
      calendarDayIndex: this.calendarDayIndex,
      hour,
      temperament: a.temperament,
      calendar: this.calendar,
      stopActivity,
      isNightWork: a.nightWork,
      behavior,
      inSocialCluster: Boolean(opts?.inSocialCluster || a.socialCluster),
      isCrisis: Boolean(opts?.isCrisis),
    })
    const posture = opts?.posture ?? postureForBehavior(behavior, false)
    const desc = describeMicroBehavior({
      behavior,
      year: this.year,
      placeLabel: opts?.placeLabel ?? 'Rome',
      placeLabelShown: opts?.placeLabelShown ?? opts?.placeLabel ?? 'Rome',
      roomShown: opts?.roomShown,
      occupation: a.citizen?.occupation ?? a.work?.occupation ?? a.role,
      partnerName: opts?.partnerName,
      circleSize: opts?.circleSize,
      anchorKind: opts?.anchorKind,
      mood: drives.mood,
      calendar: this.calendar,
      seed: a.seed ^ Math.imul(this.calendarDayIndex + 11, 0x45d9f3b) ^ (opts?.seedSalt ?? 0),
    })
    a.behavior = behavior
    a.posture = posture
    a.anchorKind = opts?.anchorKind
    a.circleSize = opts?.circleSize
    a.innerLife = {
      temperament: a.temperament.archetype,
      mood: drives.mood,
      behavior,
      posture,
      thought: opts?.customThought ?? desc.thought,
      energy: drives.energy,
      hunger: drives.hunger,
      social: drives.social,
      curiosity: drives.curiosity,
      anchorKind: opts?.anchorKind,
      circleSize: opts?.circleSize,
    }
    if (opts?.updateActivity) {
      this.doing(a, { en: desc.en, shown: desc.shown })
    }
  }

  /**
   * Pure deterministic kinematics for agent `i` at Roman hour `hour ∈ [0, 24)`.
   * Never mutates a shared RNG and never depends on frame-rate or join time.
   */
  private evaluateAgentAt(
    a: Agent,
    agentIndex: number,
    hour: number,
    allowSolve: boolean,
    budget?: { left: number },
  ) {
    if (a.absent) {
      a.walking = false
      a.talking = false
      a.socialCluster = undefined
      return
    }
    const isEngaged = this.engagedAgents.has(agentIndex)
    if (isEngaged && a.engagedHold) {
      a.x = a.engagedHold.x
      a.y = a.engagedHold.y
      a.z = a.engagedHold.z
      a.heading = a.engagedHold.heading
      a.walking = false
      a.talking = true
      a.moveSpeed = 0
      a.hidden = false
      a.inside = undefined
      a.routeExact = true
      a.socialCluster = undefined
      a.evalStamp = this.evalStamp
      this.syncInnerLife(a, 'chatting_pair', 'civic', hour, {
        posture: 'talk',
        partnerName: 'a visitor',
        customThought: 'Pausing my day to speak with a curious traveler.',
      })
      this.doing(a, phrase(mark('speaking with a visitor in Rome')))
      return
    }
    this.evaluateDeterministic(a, agentIndex, hour, allowSolve || isEngaged, budget)
    // If an escort retainer fell through while their patron's A* route was still unsolved,
    // keep `a.routeExact = false` so the retainer re-evaluates once the patron's route solves!
    const escCheck = this.livingWorld?.escortPlan(agentIndex)
    if (escCheck && a.socialCluster !== 'escort') {
      const patron = this.agents[escCheck.patronIndex]
      if (patron && !patron.absent && !patron.routeExact) {
        a.routeExact = false
      }
    }
    a.positioned = true
    a.evalStamp = this.evalStamp
    if (isEngaged && !a.inside) {
      a.engagedHold = { x: a.x, y: a.y, z: a.z, heading: a.heading }
      a.walking = false
      a.talking = true
      a.moveSpeed = 0
      a.socialCluster = undefined
      this.syncInnerLife(a, 'chatting_pair', 'civic', hour, {
        posture: 'talk',
        partnerName: 'a visitor',
        customThought: 'Pausing my day to speak with a curious traveler.',
      })
      this.doing(a, phrase(mark('speaking with a visitor in Rome')))
    }
  }

  private evaluateDeterministic(
    a: Agent,
    agentIndex: number,
    hour: number,
    allowSolve: boolean,
    budget?: { left: number },
  ) {
    const h = ((hour % 24) + 24) % 24
    const secPerHour = this.daySeconds / 24
    const nodes = this.graph.nodes
    const soc = this.society
    const vBase = this.agentWalkSpeed(a)
    a.socialCluster = undefined

    // 1. Supply-chain carriers shuttle smoothly along their deterministic A* flow route during shift hours
    if (soc && a.flow >= 0 && a.flow < soc.flows.length) {
      const f = soc.flows[a.flow]
      const inHours = f.hours[0] < f.hours[1]
        ? h >= f.hours[0] && h < f.hours[1]
        : h >= f.hours[0] || h < f.hours[1]
      if (inHours) {
        const hoursInShift = f.hours[0] < f.hours[1]
          ? h - f.hours[0]
          : h >= f.hours[0] ? h - f.hours[0] : h + 24 - f.hours[0]
        const secInShift = hoursInShift * secPerHour
        const lot = f.to.lots.length ? f.to.lots[hashU32(a.seed, 203) % f.to.lots.length] : -1
        const destNode = lot >= 0 ? (this.shopByLot.get(lot)?.node ?? f.to.node) : f.to.node
        const srcNode = f.from.node
        const { solved, route } = this.getCachedRoute(srcNode, destNode, allowSolve, budget)
        const straightDist = Math.hypot(
          nodes[destNode * 3] - nodes[srcNode * 3],
          nodes[destNode * 3 + 2] - nodes[srcNode * 3 + 2],
        )
        const totalLen = route ? route.totalLen : Math.max(20, straightDist)
        const vCarrier = Math.min(2.2, vBase * 1.15)
        const walkSec = Math.max(12, totalLen / vCarrier)
        const pauseSec = 9
        const cycleSec = 2 * (walkSec + pauseSec)
        const phaseSec = hashUnit(a.seed, 202) * cycleSec
        const tCycle = ((secInShift + phaseSec) % cycleSec + cycleSec) % cycleSec

        const good = GOODS[f.good]?.label ?? f.good
        const toLabel = lot >= 0 ? soc.places.lotLabel(lot, this.year, soc.culture) : f.to.name
        const toLabelShown = lot >= 0 ? soc.places.lotLabelShown(lot, this.year, soc.culture) : f.to.nameShown

        a.inside = undefined
        a.hidden = false
        a.talking = false
        a.routeExact = solved
        const scheduledNow = dayPlanStopAt(a.schedule, h)
        a.stopIndex = scheduledNow ? a.schedule.indexOf(scheduledNow) : -1

        if (tCycle < pauseSec) {
          a.node = srcNode
          const p = this.resolveWalkableOffset(nodes[srcNode * 3], nodes[srcNode * 3 + 2], 1, 0, a.offset * 0.5)
          a.x = p.x
          a.y = p.y
          a.z = p.z
          a.heading = hashUnit(a.seed, 210) * Math.PI * 2
          a.walking = false
          a.moveSpeed = 0
          a.carrying = null
          a.leg = 0
          this.syncInnerLife(a, 'tending_work', 'freight', h, { posture: 'work', placeLabel: f.from.name, placeLabelShown: f.from.nameShown })
          this.doing(a, phrase(mark('loading {goods} at {place}'), { goods: good, place: f.from.name }, { goods: t(good), place: f.from.nameShown }))
          return
        }
        if (tCycle < pauseSec + walkSec) {
          const progress = (tCycle - pauseSec) / walkSec
          const dist = progress * totalLen
          if (route) {
            const p = this.sampleRouteSmooth(route, dist, a.offset, false)
            a.x = p.x; a.y = p.y; a.z = p.z; a.heading = p.heading; a.node = p.node
            a.walking = true
            a.moveSpeed = vCarrier
          } else {
            // Never crow-flies lerp straight through walls/props when no route exists or off-camera cache is cold
            const holdNode = progress < 0.5 ? srcNode : destNode
            const p = this.resolveWalkableOffset(nodes[holdNode * 3], nodes[holdNode * 3 + 2], 1, 0, a.offset * 0.5)
            a.x = p.x; a.y = p.y; a.z = p.z; a.node = holdNode
            a.heading = hashUnit(a.seed, 212) * Math.PI * 2
            a.walking = false
            a.moveSpeed = 0
          }
          a.carrying = f.good
          a.leg = 1
          a.phase = secInShift * 7.5 + a.animPhase
          this.syncInnerLife(a, a.walking ? 'hauling' : 'tending_work', 'freight', h, {
            posture: a.walking ? 'walk' : 'work',
            placeLabel: toLabel,
            placeLabelShown: toLabelShown,
          })
          this.doing(a, phrase(mark('carrying {goods} from {from} to {to}'),
            { goods: good, from: f.from.name, to: toLabel },
            { goods: t(good), from: f.from.nameShown, to: toLabelShown }))
          return
        }
        if (tCycle < 2 * pauseSec + walkSec) {
          a.node = destNode
          const p = this.resolveWalkableOffset(nodes[destNode * 3], nodes[destNode * 3 + 2], 1, 0, a.offset * 0.5)
          a.x = p.x
          a.y = p.y
          a.z = p.z
          a.heading = hashUnit(a.seed, 211) * Math.PI * 2
          a.walking = false
          a.moveSpeed = 0
          a.carrying = f.good
          a.leg = 1
          this.syncInnerLife(a, 'tending_work', 'freight', h, { posture: 'work', placeLabel: toLabel, placeLabelShown: toLabelShown })
          this.doing(a, phrase(mark('unloading {goods} at {to}'), { goods: good, to: toLabel }, { goods: t(good), to: toLabelShown }))
          return
        }
        const progress = (tCycle - (2 * pauseSec + walkSec)) / walkSec
        const dist = progress * totalLen
        if (route) {
          const p = this.sampleRouteSmooth(route, dist, a.offset, true)
          a.x = p.x; a.y = p.y; a.z = p.z; a.heading = p.heading; a.node = p.node
          a.walking = true
          a.moveSpeed = vCarrier
        } else {
          const holdNode = progress < 0.5 ? destNode : srcNode
          const p = this.resolveWalkableOffset(nodes[holdNode * 3], nodes[holdNode * 3 + 2], 1, 0, a.offset * 0.5)
          a.x = p.x; a.y = p.y; a.z = p.z; a.node = holdNode
          a.heading = hashUnit(a.seed, 213) * Math.PI * 2
          a.walking = false
          a.moveSpeed = 0
        }
        a.carrying = null
        a.leg = 0
        a.phase = secInShift * 7.5 + a.animPhase
        this.syncInnerLife(a, a.walking ? 'hauling' : 'tending_work', 'freight', h, {
          posture: a.walking ? 'walk' : 'work',
          placeLabel: f.from.name,
          placeLabelShown: f.from.nameShown,
        })
        this.doing(a, phrase(mark('going to {place} for another load of {goods}'),
          { place: f.from.name, goods: good },
          { place: f.from.nameShown, goods: t(good) }))
        return
      }
      a.carrying = null
    }

    // 2. Physical 3D Social Clustering (Dawn Salutatio queues, Patron walking escorts, Face-to-Face Conversations)
    //    Suppressed during active counterfactual hazards (burning/invaded/quarantined lot or severe citywide lockdown!)
    const lw = this.ensureLivingWorld()
    const rStateEarly = this.realityState
    let socialClusterBlocked = false
    if (rStateEarly) {
      if (rStateEarly.crowdMod.outdoorMobilityMult < 0.55) {
        socialClusterBlocked = true
      } else if (a.lot >= 0 && a.lot < rStateEarly.lotBuffers.count) {
        const homeCond = rStateEarly.lotBuffers.condition[a.lot]
        if (
          homeCond === CONDITION_CODE.burning ||
          homeCond === CONDITION_CODE.invaded ||
          homeCond === CONDITION_CODE.quarantined ||
          homeCond === CONDITION_CODE.ruined
        ) {
          socialClusterBlocked = true
        }
      }
    }
    if (lw && a.flow < 0 && !socialClusterBlocked) {
      // 2A. Dawn Salutatio client queue outside patron's domus doorway
      const sal = lw.salutatioPlan(agentIndex)
      if (sal && h >= sal.fromHour && h < sal.toHour) {
        const patron = this.agents[sal.patronIndex]
        if (patron && !patron.absent && sal.patronHomeNode >= 0 && sal.patronHomeNode < this.graph.size) {
          const px = nodes[sal.patronHomeNode * 3]
          const pz = nodes[sal.patronHomeNode * 3 + 2]
          const baseAng = -0.95 + sal.queueSlot * 0.38
          const baseRad = 2.1 + (sal.queueSlot % 2) * 0.65
          const pCenter = this.walkSurface.sample(px, pz, this.year)
          let sx = px + Math.cos(baseAng) * baseRad
          let sz = pz + Math.sin(baseAng) * baseRad
          let sy = pCenter.y
          let foundSal = false
          for (const [angOff, radScale] of [
            [0, 1.0],
            [Math.PI, 1.0],
            [0, 0.65],
            [Math.PI, 0.65],
            [Math.PI * 0.5, 0.85],
            [-Math.PI * 0.5, 0.85],
          ] as const) {
            const cx = px + Math.cos(baseAng + angOff) * baseRad * radScale
            const cz = pz + Math.sin(baseAng + angOff) * baseRad * radScale
            const sample = this.walkSurface.isClearPoint(cx, cz, this.year, 0.34, 0.75)
            if (sample && Math.abs(sample.y - pCenter.y) <= 0.85) {
              sx = cx; sz = cz; sy = sample.y; foundSal = true
              break
            }
          }
          if (!foundSal) {
            const safe = this.resolveWalkableOffset(px, pz, Math.cos(baseAng), Math.sin(baseAng), 0.55)
            sx = safe.x
            sz = safe.z
            sy = safe.y
          }
          a.x = sx
          a.z = sz
          a.y = sy
          a.heading = Math.atan2(px - a.x, pz - a.z)
          a.inside = undefined
          a.hidden = false
          a.walking = false
          a.talking = true
          a.moveSpeed = 0
          a.carrying = null
          a.node = sal.patronHomeNode
          a.routeExact = true
          a.socialCluster = 'salutatio'
          const scheduledNow = dayPlanStopAt(a.schedule, h)
          a.stopIndex = scheduledNow ? a.schedule.indexOf(scheduledNow) : -1
          this.syncInnerLife(a, 'salutatio_queue', scheduledNow?.activity ?? 'civic', h, {
            posture: 'talk',
            partnerName: sal.patronName,
            inSocialCluster: true,
          })
          this.doing(a, phrase(mark('waiting at morning salutatio for {patron}'), { patron: sal.patronName }))
          return
        }
      }

      // 2B. Patron-Client / Baron-Retainer walking escorts (adsectatores / armigeri)
      // Uses a time-lagged trail along the patron's own exact path (never a rigid heading lever arm)
      // so retainers turn street corners smoothly without building clipping or corner-whip velocity spikes.
      const esc = lw.escortPlan(agentIndex)
      if (esc && h >= this.calendar.dawnHour && h < this.calendar.duskHour + 1.5) {
        const patron = this.agents[esc.patronIndex]
        if (patron && !patron.absent) {
          if (patron.evalStamp !== this.evalStamp || (allowSolve && !patron.routeExact)) {
            this.evaluateAgentAt(patron, esc.patronIndex, hour, allowSolve, budget)
          }
          if (patron.walking && !patron.inside && !patron.hidden && patron.flow < 0) {
            const lagSec = esc.followRank === 1 ? 1.25 : 2.25
            const lagHour = (h - (lagSec / this.daySeconds) * 24 + 24) % 24
            const latShift = esc.followRank === 1 ? 0.36 : -0.36
            const trail: Agent = {
              ...patron,
              offset: Math.max(-1.6, Math.min(1.6, patron.offset + latShift)),
            }
            this.evaluateDeterministic(trail, esc.patronIndex, lagHour, allowSolve, budget)
            const sameStopNear =
              trail.walking &&
              !trail.inside &&
              !trail.hidden &&
              trail.flow < 0 &&
              trail.stopIndex === patron.stopIndex &&
              Math.hypot(trail.x - patron.x, trail.z - patron.z) <= 8.0
            if (sameStopNear) {
              a.x = trail.x
              a.z = trail.z
              a.y = this.exteriorSurfaceY(a.x, a.z)
              a.heading = trail.heading
            } else {
              const backDist = 1.25 * esc.followRank
              const sinH = Math.sin(patron.heading)
              const cosH = Math.cos(patron.heading)
              const placed = this.resolveWalkableOffset(
                patron.x - sinH * backDist,
                patron.z - cosH * backDist,
                -cosH,
                sinH,
                latShift,
              )
              a.x = placed.x
              a.z = placed.z
              a.y = placed.y
              a.heading = patron.heading
            }
            a.walking = true
            a.talking = false
            a.moveSpeed = patron.moveSpeed > 0.1 ? patron.moveSpeed : vBase
            a.inside = undefined
            a.hidden = false
            a.carrying = null
            a.node = sameStopNear ? trail.node : patron.node
            a.phase = (sameStopNear ? trail.phase : patron.phase) + esc.followRank * 1.15
            a.routeExact = patron.routeExact && (!sameStopNear || trail.routeExact)
            a.socialCluster = 'escort'
            const scheduledNow = dayPlanStopAt(a.schedule, h)
            // While actively escorting, the retainer's kinematics track the patron's itinerary stop
            a.stopIndex = patron.stopIndex
            this.syncInnerLife(a, 'escorting', scheduledNow?.activity ?? 'civic', h, {
              posture: 'walk',
              partnerName: esc.patronName,
              inSocialCluster: true,
            })
            this.doing(a, phrase(mark('escorting {patron}'), { patron: esc.patronName }))
            return
          }
        }
      }

      // 2C. Face-to-Face Pairwise Outdoor Conversation Clusters
      const cl = lw.activeOutdoorCluster(agentIndex, h)
      if (cl && !esc && !lw.escortPlan(cl.partnerIndex)) {
        const partner = this.agents[cl.partnerIndex]
        const partnerSal = lw.salutatioPlan(cl.partnerIndex)
        const partnerInSal = Boolean(partnerSal && h >= partnerSal.fromHour && h < partnerSal.toHour)
        let partnerHazard = false
        if (rStateEarly && partner && partner.lot >= 0 && partner.lot < rStateEarly.lotBuffers.count) {
          const pc = rStateEarly.lotBuffers.condition[partner.lot]
          if (pc === CONDITION_CODE.burning || pc === CONDITION_CODE.invaded || pc === CONDITION_CODE.quarantined || pc === CONDITION_CODE.ruined) {
            partnerHazard = true
          }
        }
        if (
          partner &&
          !partner.absent &&
          !partnerInSal &&
          !partnerHazard &&
          !this.engagedAgents.has(cl.partnerIndex) &&
          cl.anchorNode >= 0 &&
          cl.anchorNode < this.graph.size
        ) {
          const loIdx = Math.min(agentIndex, cl.partnerIndex)
          const hiIdx = Math.max(agentIndex, cl.partnerIndex)
          const pairAngle = hashUnit(loIdx * 73 + hiIdx * 19, 773) * Math.PI * 2
          const axisAngle = pairAngle + 1.1
          const ax = nodes[cl.anchorNode * 3]
          const az = nodes[cl.anchorNode * 3 + 2]
          const anchorSample = this.walkSurface.sample(ax, az, this.year)
          const halfSep = 0.68 // 1.36 m face-to-face conversation distance
          const baseRad = 1.9 + hashUnit(loIdx * 41 + hiIdx * 97, 779) * 3.6
          let cx = ax
          let cz = az
          let chosenAxis = axisAngle
          let foundClear = false
          let yPlus = anchorSample.y
          let yMinus = anchorSample.y
          // Deterministic symmetric pair placement so BOTH partners select the exact same clear outdoor spot
          for (const [angStep, radScale, axOff] of [
            [0, 1.0, 0],
            [Math.PI, 1.0, 0],
            [Math.PI * 0.5, 0.85, 0],
            [-Math.PI * 0.5, 0.85, 0],
            [0, 0.45, Math.PI * 0.5],
            [0, 0.0, 0],
            [0, 0.0, Math.PI * 0.5],
            [0.6, 1.75, 0],
            [2.2, 1.75, Math.PI * 0.5],
            [3.8, 1.75, 0],
            [5.3, 1.75, Math.PI * 0.5],
          ] as const) {
            const tryCx = ax + Math.cos(pairAngle + angStep) * baseRad * radScale
            const tryCz = az + Math.sin(pairAngle + angStep) * baseRad * radScale
            const tryAxis = axisAngle + axOff
            const p1 = this.walkSurface.isClearPoint(tryCx + Math.cos(tryAxis) * halfSep, tryCz + Math.sin(tryAxis) * halfSep, this.year, 0.34, 0.75)
            const p2 = this.walkSurface.isClearPoint(tryCx - Math.cos(tryAxis) * halfSep, tryCz - Math.sin(tryAxis) * halfSep, this.year, 0.34, 0.75)
            if (
              p1 &&
              p2 &&
              Math.abs(p1.y - anchorSample.y) <= 0.95 &&
              Math.abs(p2.y - anchorSample.y) <= 0.95 &&
              Math.abs(p1.y - p2.y) <= 0.55
            ) {
              cx = tryCx
              cz = tryCz
              chosenAxis = tryAxis
              yPlus = p1.y
              yMinus = p2.y
              foundClear = true
              break
            }
          }
          if (foundClear) {
            const myTargetX = cx + Math.cos(chosenAxis) * halfSep * cl.side
            const myTargetZ = cz + Math.sin(chosenAxis) * halfSep * cl.side
            const otherX = cx - Math.cos(chosenAxis) * halfSep * cl.side
            const otherZ = cz - Math.sin(chosenAxis) * halfSep * cl.side
            a.x = myTargetX
            a.z = myTargetZ
            a.y = cl.side > 0 ? yPlus : yMinus
            a.heading = Math.atan2(otherX - a.x, otherZ - a.z)
            a.inside = undefined
            a.hidden = false
            a.walking = false
            a.talking = true
            a.moveSpeed = 0
            a.carrying = null
            a.node = cl.anchorNode
            a.routeExact = true
            a.socialCluster = 'conversation'
            const scheduledNow = dayPlanStopAt(a.schedule, h)
            a.stopIndex = scheduledNow ? a.schedule.indexOf(scheduledNow) : -1
            const pairBeh: NpcMicroBehavior = cl.relation === 'regular' ? 'haggling' : 'chatting_pair'
            this.syncInnerLife(a, pairBeh, scheduledNow?.activity ?? 'civic', h, {
              posture: 'talk',
              placeLabel: cl.place,
              placeLabelShown: cl.place,
              partnerName: cl.partnerName,
              circleSize: 2,
              inSocialCluster: true,
            })
            this.doing(a, phrase(mark('talking with {partner} at {place}'), { partner: cl.partnerName, place: cl.place }))
            return
          }
        }
      }

      // 2D. Multi-Person 3–5 Citizen Outdoor Social Circles (gossip rings, Forum orators + cheering
      //     listeners, tavern drinking tables, and children's knucklebones games)
      const circ = lw.activeSocialCircle(agentIndex, h)
      if (circ && !esc && circ.anchorNode >= 0 && circ.anchorNode < this.graph.size) {
        let allValid = true
        for (let m = 0; m < circ.memberIndices.length; m++) {
          const mIdx = circ.memberIndices[m]
          const mem = this.agents[mIdx]
          if (!mem || mem.absent || this.engagedAgents.has(mIdx)) {
            allValid = false
            break
          }
          const mSal = lw.salutatioPlan(mIdx)
          if (mSal && h >= mSal.fromHour && h < mSal.toHour) {
            allValid = false
            break
          }
          if (lw.escortPlan(mIdx)) {
            allValid = false
            break
          }
          if (rStateEarly && mem.lot >= 0 && mem.lot < rStateEarly.lotBuffers.count) {
            const mc = rStateEarly.lotBuffers.condition[mem.lot]
            if (mc === CONDITION_CODE.burning || mc === CONDITION_CODE.invaded || mc === CONDITION_CODE.quarantined || mc === CONDITION_CODE.ruined) {
              allValid = false
              break
            }
          }
        }
        if (allValid) {
          const nMembers = circ.memberIndices.length
          const ax = nodes[circ.anchorNode * 3]
          const az = nodes[circ.anchorNode * 3 + 2]
          const anchorSample = this.walkSurface.sample(ax, az, this.year)
          const ringAngle = behHashUnit(circ.ringSeed, 1981) * Math.PI * 2
          const baseRad = 2.8 + behHashUnit(circ.ringSeed, 1983) * 4.4
          const ringR = circ.kind === 'orator' ? 1.55 : nMembers >= 5 ? 1.38 : nMembers === 4 ? 1.24 : 1.08

          const slotCoords = (tryCx: number, tryCz: number, baseSpin: number, slot: number): [number, number] => {
            if (circ.kind === 'orator') {
              if (slot === 0) {
                return [tryCx - Math.cos(baseSpin) * 0.85, tryCz - Math.sin(baseSpin) * 0.85]
              }
              const listeners = Math.max(1, nMembers - 1)
              const frac = listeners === 1 ? 0 : ((slot - 1) / (listeners - 1) - 0.5) * 1.95
              const ang = baseSpin + frac
              return [tryCx + Math.cos(ang) * ringR, tryCz + Math.sin(ang) * ringR]
            }
            const ang = baseSpin + (slot / nMembers) * Math.PI * 2
            return [tryCx + Math.cos(ang) * ringR, tryCz + Math.sin(ang) * ringR]
          }

          let foundRing = false
          let ringCx = ax
          let ringCz = az
          let chosenSpin = ringAngle
          let myX = ax
          let myY = anchorSample.y
          let myZ = az
          let speakerX = ax
          let speakerZ = az

          for (const [angStep, radScale] of [
            [0, 1.0],
            [Math.PI, 1.0],
            [Math.PI * 0.5, 0.85],
            [-Math.PI * 0.5, 0.85],
            [0.7, 1.55],
            [2.4, 1.55],
            [4.2, 1.55],
            [0, 0.25],
          ] as const) {
            const tryCx = ax + Math.cos(ringAngle + angStep) * baseRad * radScale
            const tryCz = az + Math.sin(ringAngle + angStep) * baseRad * radScale
            const spin = ringAngle + angStep * 0.5
            let allClear = true
            let slotY = anchorSample.y
            let spX = tryCx
            let spZ = tryCz
            for (let s = 0; s < nMembers; s++) {
              const [sx, sz] = slotCoords(tryCx, tryCz, spin, s)
              const res = this.walkSurface.isClearPoint(sx, sz, this.year, 0.34, 0.75)
              if (!res || Math.abs(res.y - anchorSample.y) > 0.95) {
                allClear = false
                break
              }
              if (s === 0) { spX = sx; spZ = sz }
              if (s === circ.slotIndex) {
                myX = sx; myZ = sz; slotY = res.y
              }
            }
            if (allClear) {
              ringCx = tryCx
              ringCz = tryCz
              chosenSpin = spin
              myY = slotY
              speakerX = spX
              speakerZ = spZ
              foundRing = true
              break
            }
          }

          if (foundRing) {
            const clockSec = h * secPerHour
            const turnSlot = Math.floor(clockSec / 7.2 + (circ.ringSeed % 7)) % nMembers
            const reactBeat = Math.floor(clockSec / 5.5 + circ.slotIndex * 3 + (circ.ringSeed % 5)) % 5
            let beh: NpcMicroBehavior = 'social_circle'
            let posture: NpcPosture = 'idle'
            let talking = false

            if (circ.kind === 'orator') {
              if (circ.slotIndex === 0) {
                beh = 'social_circle'
                posture = 'talk'
                talking = true
                a.heading = Math.atan2(ringCx - myX, ringCz - myZ)
              } else {
                const applaud = reactBeat === 0
                beh = applaud ? 'cheering' : 'listening_orator'
                posture = applaud ? 'cheer' : 'idle'
                talking = false
                a.heading = Math.atan2(speakerX - myX, speakerZ - myZ) + Math.sin(clockSec * 0.45 + circ.slotIndex) * 0.14
              }
            } else if (circ.kind === 'games') {
              const cheerTurn = turnSlot === circ.slotIndex
              beh = cheerTurn ? 'cheering' : 'playing_games'
              // Open-plaza game circles stand/lean/gesture around the dice/knucklebones — never float-sit without a bench!
              posture = cheerTurn ? 'cheer' : (circ.slotIndex % 2 === 0 ? 'idle' : 'talk')
              talking = posture === 'talk'
              a.heading = Math.atan2(ringCx - myX, ringCz - myZ)
            } else if (circ.kind === 'tavern') {
              const isSpeaker = turnSlot === circ.slotIndex
              beh = isSpeaker ? 'social_circle' : 'drinking_tavern'
              posture = isSpeaker ? 'talk' : (reactBeat === 0 ? 'cheer' : 'eat')
              talking = isSpeaker
              a.heading = Math.atan2(ringCx - myX, ringCz - myZ)
            } else {
              // Gossip ring: natural turn-taking (1 speaker in Talk, others listen/nod/occasionally laugh)
              const isSpeaker = turnSlot === circ.slotIndex
              beh = 'social_circle'
              posture = isSpeaker ? 'talk' : (reactBeat === 0 && circ.slotIndex === (turnSlot + 1) % nMembers ? 'cheer' : 'idle')
              talking = isSpeaker
              // Listeners glance gently toward the active speaker!
              const [actX, actZ] = slotCoords(ringCx, ringCz, chosenSpin, turnSlot)
              const lookX = isSpeaker ? ringCx : actX * 0.65 + ringCx * 0.35
              const lookZ = isSpeaker ? ringCz : actZ * 0.65 + ringCz * 0.35
              a.heading = Math.atan2(lookX - myX, lookZ - myZ)
            }

            a.x = myX
            a.y = myY
            a.z = myZ
            a.inside = undefined
            a.hidden = false
            a.walking = false
            a.talking = talking
            a.moveSpeed = 0
            a.carrying = null
            a.node = circ.anchorNode
            a.routeExact = true
            a.socialCluster = 'circle'
            const scheduledNow = dayPlanStopAt(a.schedule, h)
            a.stopIndex = scheduledNow ? a.schedule.indexOf(scheduledNow) : -1
            this.syncInnerLife(a, beh, scheduledNow?.activity ?? 'leisure', h, {
              posture,
              placeLabel: circ.place,
              placeLabelShown: circ.place,
              circleSize: nMembers,
              inSocialCluster: true,
              updateActivity: true,
              seedSalt: circ.circleId,
            })
            return
          }
        }
      }
    }

    // 3. Scheduled 24-hour Roman horae itinerary
    if (!a.schedule.length) {
      a.inside = undefined
      a.hidden = false
      a.walking = false
      a.talking = false
      a.moveSpeed = 0
      a.node = a.home
      const p = this.resolveWalkableOffset(nodes[a.home * 3], nodes[a.home * 3 + 2], 1, 0, a.offset)
      a.x = p.x
      a.y = p.y
      a.z = p.z
      a.routeExact = true
      this.syncInnerLife(a, 'dallying', 'home', h, { posture: 'idle' })
      return
    }

    const stop = dayPlanStopAt(a.schedule, h)!
    const sIdx = a.schedule.indexOf(stop)
    const prevStop = a.schedule[(sIdx - 1 + a.schedule.length) % a.schedule.length]
    a.stopIndex = sIdx
    a.goingHome = stop.activity === 'home'
    a.carrying = null

    const spanH = Math.max(0.08, stop.to - stop.from)
    const elapsedH = Math.max(0, h - stop.from)
    const spanSec = spanH * secPerHour
    const elapsedSec = elapsedH * secPerHour

    const vBrisk = Math.min(1.92, vBase * 1.20)
    const maxArriveSec = Math.min(spanSec * 0.48, 62)
    const daySalt = Math.imul(this.calendarDayIndex + 13, 0x27d4eb2d)

    // Phase A: Arrival commute along the exact A* street route from prevStop.node -> stop.node,
    // with occasional stochastic mid-route dallying (pausing to glance at a stall/monument/passerby)
    // while keeping `arriveSec` strictly endpoint-geometry-based so warm/cold sessions stay in 0-drift lockstep.
    let arriveSec = 0
    if (prevStop.node !== stop.node) {
      const straightIn = Math.hypot(
        nodes[stop.node * 3] - nodes[prevStop.node * 3],
        nodes[stop.node * 3 + 2] - nodes[prevStop.node * 3 + 2],
      )
      arriveSec = Math.min(maxArriveSec, Math.max(4, (straightIn * 1.28) / vBase))
      if (elapsedSec < arriveSec) {
        const { solved, route } = this.getCachedRoute(prevStop.node, stop.node, allowSolve, budget)
        if (route) {
          const lenIn = route.totalLen
          a.inside = undefined
          a.hidden = false
          a.talking = false
          a.routeExact = solved

          // Relaxed daytime errands occasionally pause mid-route to dally, look around, or catch breath
          const canDally =
            arriveSec >= 22 &&
            stop.activity !== 'patrol' &&
            stop.activity !== 'freight' &&
            !this.realityState &&
            behHashUnit(a.seed ^ daySalt, 2101 + sIdx * 17) < (0.16 + a.temperament.curiosity * 0.24)
          const dallyDur = canDally ? 4.5 + behHashUnit(a.seed ^ daySalt, 2102 + sIdx * 17) * 4.5 : 0
          const dallyStart = canDally
            ? (0.32 + behHashUnit(a.seed ^ daySalt, 2103 + sIdx * 17) * 0.34) * (arriveSec - dallyDur)
            : arriveSec + 10
          const dallyEnd = dallyStart + dallyDur
          const activeWalkSec = Math.max(4, arriveSec - dallyDur)
          const approachLen = Math.min(lenIn, vBrisk * activeWalkSec)
          const startDist = Math.max(0, lenIn - approachLen)

          if (canDally && elapsedSec >= dallyStart && elapsedSec < dallyEnd) {
            const dallyU = (elapsedSec - dallyStart) / Math.max(0.1, dallyDur)
            const distAlong = startDist + (dallyStart / activeWalkSec) * approachLen
            const p = this.sampleRouteSmooth(route, distAlong, a.offset, false)
            a.x = p.x; a.y = p.y; a.z = p.z; a.node = p.node
            // Smooth curious look-around while pausing along the street
            const gazeSide = behHashU32(a.seed, 2105 + sIdx) % 2 === 0 ? 1 : -1
            a.heading = p.heading + Math.sin(dallyU * Math.PI) * 0.58 * gazeSide
            a.walking = false
            a.moveSpeed = 0
            this.syncInnerLife(a, 'dallying', stop.activity, h, {
              posture: 'idle',
              placeLabel: stop.label,
              placeLabelShown: stop.labelShown,
              updateActivity: true,
              seedSalt: 2100 + sIdx,
            })
            return
          }

          const effWalkElapsed = canDally && elapsedSec >= dallyEnd ? elapsedSec - dallyDur : elapsedSec
          const frac = activeWalkSec > 0.01 ? Math.min(1, effWalkElapsed / activeWalkSec) : 1
          const distAlong = startDist + frac * approachLen
          const p = this.sampleRouteSmooth(route, distAlong, a.offset, false)
          a.x = p.x; a.y = p.y; a.z = p.z; a.heading = p.heading; a.node = p.node
          a.walking = true
          a.moveSpeed = approachLen / Math.max(0.5, activeWalkSec)
          a.phase = elapsedSec * 7.2 + a.animPhase
          this.syncInnerLife(a, stop.activity === 'patrol' ? 'patrolling' : 'commuting', stop.activity, h, {
            posture: 'walk',
            placeLabel: stop.label,
            placeLabelShown: stop.labelShown,
          })
          this.describeTransit(a, stop, h)
          return
        }
        if (!solved) {
          // Off-camera route not solved yet: hold cleanly on a walkable node instead of flying through walls!
          const frac = arriveSec > 0.01 ? elapsedSec / arriveSec : 1
          const holdNode = frac < 0.5 ? prevStop.node : stop.node
          const p = this.resolveWalkableOffset(nodes[holdNode * 3], nodes[holdNode * 3 + 2], 1, 0, a.offset * 0.5)
          a.inside = undefined
          a.hidden = false
          a.walking = false
          a.talking = false
          a.moveSpeed = 0
          a.routeExact = false
          a.x = p.x; a.y = p.y; a.z = p.z; a.node = holdNode
          a.heading = hashUnit(a.seed, 311 + sIdx) * Math.PI * 2
          this.syncInnerLife(a, 'dallying', stop.activity, h, {
            posture: 'idle',
            placeLabel: stop.label,
            placeLabelShown: stop.labelShown,
          })
          this.describeTransit(a, stop, h)
          return
        }
        // `solved && !route`: genuinely disconnected endpoints (e.g., across an unbridged prehistoric river).
        // Fall straight through to Phase B dwelling cleanly at `stop.node` — NEVER crow-flies lerp through walls!
      }
    }

    // Phase B: Dwelling at `stop` — deterministically split between real labeled interior room
    // and stochastic, affordance-anchored outdoor life near `stop.node`.
    const isSleep =
      stop.activity === 'home' &&
      (a.nightWork ? (h >= 5.5 && h <= 13.5) : (h < 5.4 || h >= 21.6))
    let outdoorProb = isSleep ? 0.04 : (OUTDOOR_SHARE_BY_ACTIVITY[stop.activity] ?? 0.35)
    const rState = this.realityState
    let lotCond = CONDITION_CODE.intact
    if (rState) {
      const checkLot = stop.interior.lot !== undefined ? stop.interior.lot : a.lot
      if (checkLot >= 0 && checkLot < rState.lotBuffers.count) {
        lotCond = rState.lotBuffers.condition[checkLot]
      }
      if (lotCond === CONDITION_CODE.burning || lotCond === CONDITION_CODE.ruined) {
        outdoorProb = 1.0
      } else if (lotCond === CONDITION_CODE.quarantined) {
        outdoorProb *= 0.15
      } else if (lotCond === CONDITION_CODE.invaded) {
        outdoorProb = a.patrol ? Math.max(0.85, outdoorProb) : outdoorProb * 0.25
      } else if (lotCond === CONDITION_CODE.under_construction) {
        outdoorProb = Math.min(0.88, outdoorProb * 1.25)
      } else {
        outdoorProb = Math.max(0.03, Math.min(0.92, outdoorProb * rState.crowdMod.outdoorMobilityMult))
      }
    }
    const dwellSec = Math.max(0, elapsedSec - arriveSec)
    // Hold indoor/outdoor decision steady across the stop (no mid-stop popping onto pathways!)
    const isOutdoors = hashUnit(a.seed ^ daySalt, 400 + sIdx * 31) < outdoorProb

    if (isOutdoors) {
      a.inside = undefined
      a.hidden = false
      a.routeExact = true
      const poi = this.poiByNode.get(stop.node)
      const isFleeing = Boolean(rState && (lotCond === CONDITION_CODE.burning || (lotCond === CONDITION_CODE.invaded && !a.patrol)))
      const paceMult = isFleeing ? 1.45 : 1.0
      // Anchor stop-level homeostatic drives at the stop's midpoint hour so earlier episode
      // transitions in the Semi-Markov chain stay 100% temporally invariant within a stop!
      const stopAnchorHour = (stop.from + stop.to) * 0.5
      const anchorDrives = evaluateInnerDrives({
        seed: a.seed,
        year: this.year,
        calendarDayIndex: this.calendarDayIndex,
        hour: stopAnchorHour,
        temperament: a.temperament,
        calendar: this.calendar,
        stopActivity: stop.activity,
        isNightWork: a.nightWork,
        behavior: 'strolling',
        inSocialCluster: false,
        isCrisis: isFleeing,
      })

      if (poi && (OPEN_PLACES.has(poi.type) || (poi.type === 'portico' && poi.r >= 24))) {
        this.evaluateStochasticPlazaLife(a, poi, stop, dwellSec, sIdx, h, vBase * paceMult, anchorDrives, isFleeing)
      } else {
        this.evaluateStochasticStreetLife(a, stop, dwellSec, sIdx, h, vBase * paceMult, anchorDrives, isFleeing)
      }

      if (rState && lotCond === CONDITION_CODE.burning) {
        this.syncInnerLife(a, 'fleeing', stop.activity, h, {
          posture: a.walking ? 'walk' : 'idle',
          placeLabel: stop.label,
          placeLabelShown: stop.labelShown,
          isCrisis: true,
        })
        this.doing(a, phrase(mark('fleeing the fire near {place}'), { place: stop.label }, { place: stop.labelShown }))
      } else if (rState && lotCond === CONDITION_CODE.ruined) {
        this.syncInnerLife(a, stop.activity === 'work' ? 'tending_work' : 'dallying', stop.activity, h, {
          posture: a.walking ? 'walk' : 'work',
          placeLabel: stop.label,
          placeLabelShown: stop.labelShown,
          isCrisis: true,
        })
        this.doing(
          a,
          phrase(
            stop.activity === 'work' ? mark('clearing rubble near ruined {place}') : mark('displaced outside ruined {place}'),
            { place: stop.label },
            { place: stop.labelShown },
          ),
        )
      } else if (rState && lotCond === CONDITION_CODE.invaded) {
        this.syncInnerLife(a, a.patrol ? 'patrolling' : 'fleeing', stop.activity, h, {
          posture: a.walking ? 'walk' : 'idle',
          placeLabel: stop.label,
          placeLabelShown: stop.labelShown,
          isCrisis: true,
        })
        this.doing(
          a,
          phrase(
            a.patrol ? mark('defending {place} against invaders') : mark('fleeing the attack near {place}'),
            { place: stop.label },
            { place: stop.labelShown },
          ),
        )
      } else if (rState && lotCond === CONDITION_CODE.under_construction && (stop.activity === 'work' || stop.activity === 'market')) {
        this.syncInnerLife(a, 'tending_work', stop.activity, h, {
          posture: a.walking ? 'walk' : 'work',
          placeLabel: stop.label,
          placeLabelShown: stop.labelShown,
        })
        this.doing(a, phrase(mark('rebuilding and hauling masonry at {place}'), { place: stop.label }, { place: stop.labelShown }))
      }
      return
    }

    // Inside real labeled interior room — with real sleeping, dining, prayer, work & domestic life!
    a.inside = stop.interior
    a.node = stop.node
    a.x = stop.interior.x
    a.y = stop.interior.y
    a.z = stop.interior.z
    a.heading = hashUnit(a.seed, 700 + sIdx * 11) * Math.PI * 2
    a.walking = false
    a.moveSpeed = 0
    a.hidden = false
    a.routeExact = true

    const indoorBeat = Math.floor(dwellSec / 28)
    let indoorBeh: NpcMicroBehavior = 'sitting_resting'
    let indoorPosture: NpcPosture = 'idle'
    let indoorTalk = false

    if (isSleep) {
      indoorBeh = 'sleeping'
      indoorPosture = 'sleep'
      indoorTalk = false
    } else if (stop.activity === 'meal') {
      indoorBeh = 'eating_meal'
      indoorPosture = 'sit'
      indoorTalk = behHashU32(a.seed, 710 + sIdx + indoorBeat) % 3 === 0
    } else if (stop.activity === 'worship') {
      indoorBeh = 'praying'
      indoorPosture = 'work'
      indoorTalk = false
    } else if (stop.activity === 'work') {
      indoorBeh = 'tending_work'
      indoorPosture = 'work'
      indoorTalk = behHashU32(a.seed, 711 + sIdx + indoorBeat) % 4 === 0
    } else if (stop.activity === 'school') {
      indoorBeh = 'reading_notice'
      indoorPosture = 'sit'
      indoorTalk = behHashU32(a.seed, 712 + sIdx + indoorBeat) % 3 === 0
    } else {
      const roll = behHashU32(a.seed ^ daySalt, 713 + sIdx * 19 + indoorBeat * 7) % 5
      if (roll === 0) {
        indoorBeh = 'sitting_resting'
        indoorPosture = 'sit'
        indoorTalk = false
      } else if (roll === 1) {
        indoorBeh = 'chatting_pair'
        indoorPosture = 'talk'
        indoorTalk = true
      } else if (roll === 2) {
        indoorBeh = 'snacking'
        indoorPosture = 'eat'
        indoorTalk = false
      } else if (roll === 3) {
        indoorBeh = 'tending_work'
        indoorPosture = 'work'
        indoorTalk = false
      } else {
        indoorBeh = 'dallying'
        indoorPosture = 'idle'
        indoorTalk = false
      }
    }

    a.talking = indoorTalk
    this.syncInnerLife(a, indoorBeh, stop.activity, h, {
      posture: indoorPosture,
      placeLabel: stop.label,
      placeLabelShown: stop.labelShown,
      roomShown: stop.interior.roomShown,
      anchorKind: stop.interior.roomKind,
      isCrisis: Boolean(rState && (lotCond === CONDITION_CODE.quarantined || lotCond === CONDITION_CODE.invaded)),
      seedSalt: 700 + indoorBeat,
    })

    if (rState && lotCond === CONDITION_CODE.quarantined) {
      this.doing(a, phrase(mark('sheltering indoors during the plague at {place}'), { place: stop.label }, { place: stop.labelShown }))
    } else if (rState && lotCond === CONDITION_CODE.invaded) {
      this.doing(a, phrase(mark('barricaded indoors during the attack at {place}'), { place: stop.label }, { place: stop.labelShown }))
    } else if (isSleep) {
      this.doing(a, phrase(mark('sleeping in {room}'), { room: stop.interior.roomShown }))
    } else if (stop.activity === 'meal') {
      this.doing(a, phrase(mark('dining in {room} at {place}'),
        { room: stop.interior.roomShown, place: stop.label },
        { room: stop.interior.roomShown, place: stop.labelShown }))
    } else {
      this.describeIndoorStop(a, stop)
    }
  }

  /**
   * Stochastic open-plaza life (Forum Romanum, Imperial Fora, Markets, Saepta Julia):
   * Unrolls a continuous chain of variable-duration Semi-Markov micro-episodes where each resident
   * physically walks to real nearby urban furniture (benches, exedrae, thermopolia, fountains,
   * market stalls, noticeboards, votive altars, pigeon flocks) or meanders to clear paving spots,
   * then sits, eats, drinks, browses, prays, reads, plays, or dallies with smooth turning and zero teleports.
   */
  private evaluateStochasticPlazaLife(
    a: Agent,
    poi: GeneratedCity['pois'][number],
    stop: DayPlanStop,
    dwellSec: number,
    sIdx: number,
    hour: number,
    vBase: number,
    anchorDrives: { energy: number; hunger: number; curiosity: number },
    isFleeing: boolean,
  ) {
    const pos = this.graph.nodes
    const radius = Math.max(10, Math.min(48, poi.r * 0.92))
    const strollSpeed = Math.min(1.65, Math.max(0.72, vBase * 0.72))

    const episodes = unrollStochasticEpisodes({
      seed: a.seed,
      year: this.year,
      calendarDayIndex: this.calendarDayIndex,
      stopIndex: sIdx,
      dwellSec,
      hour: (stop.from + stop.to) * 0.5,
      stopActivity: stop.activity,
      body: a.body,
      temperament: a.temperament,
      energy: anchorDrives.energy,
      hunger: anchorDrives.hunger,
      curiosity: anchorDrives.curiosity,
      isOpenPlaza: true,
      isLudiOrFeast: this.calendar.spectacleActive,
      isNundinae: this.calendar.dayKind === 'nundinae',
      isSummer: this.calendar.season === 'summer',
    })

    const isWalkBehavior = (b: NpcMicroBehavior) =>
      b === 'strolling' || b === 'meandering' || b === 'patrolling' || b === 'fleeing'

    const activeEp = episodes[episodes.length - 1]
    const prevEp = episodes.length >= 2 ? episodes[episodes.length - 2] : undefined
    const stopKey = `${this.year}|${this.calendarDayIndex}|${sIdx}|${stop.from.toFixed(3)}|${stop.to.toFixed(3)}|${poi.id}|${a.temperament.archetype}|${isFleeing ? 1 : 0}|${strollSpeed.toFixed(4)}`
    const epKey = `${stopKey}|${episodes.length}|${activeEp.episodeSeed}`

    let curX: number
    let curY: number
    let curZ: number
    let curHeading: number
    let target: { x: number; y: number; z: number; heading: number | null; anchorKind?: string; seatOutward: boolean }
    let settledSafe: { x: number; y: number; z: number }

    const prevCache = a.plazaEpCache
    if (prevCache && prevCache.key === epKey) {
      curX = prevCache.curX
      curY = prevCache.curY
      curZ = prevCache.curZ
      curHeading = prevCache.curHeading
      target = prevCache.target
      settledSafe = prevCache.settledSafe
    } else {
      const pickPlazaTarget = (
        fromX: number,
        fromY: number,
        fromZ: number,
        ep: (typeof episodes)[number],
      ): { x: number; y: number; z: number; heading: number | null; anchorKind?: string; seatOutward: boolean } => {
        const walkMode = isFleeing || isWalkBehavior(ep.behavior)
        const maxStep = Math.min(walkMode ? 19.0 : 10.5, strollSpeed * Math.max(4.0, ep.durationSec * (walkMode ? 0.90 : 0.42)))
        const minWalkStep = walkMode ? Math.min(maxStep * 0.72, 9.5) : 0

        // 1. For situated episodes, seek a real standing 3D prop affordance within reach & clear line of travel!
        if (!walkMode && ep.preferredAffordances.length > 0) {
          const spot = this.affordances.findSpotNear(
            fromX,
            fromZ,
            Math.min(maxStep, 14),
            this.year,
            ep.preferredAffordances,
            ep.episodeSeed,
            this.walkSurface,
          )
          if (
            spot &&
            Math.hypot(spot.x - fromX, spot.z - fromZ) <= maxStep &&
            Math.abs(spot.y - fromY) <= 0.85 &&
            this.walkSurface.isSegmentClear(fromX, fromZ, spot.x, spot.z, this.year, 0.55, 0.34, 0.75)
          ) {
            return {
              x: spot.x,
              y: spot.y,
              z: spot.z,
              heading: spot.heading,
              anchorKind: spot.kind,
              seatOutward: spot.seatOutward,
            }
          }
        }

        // 2. Otherwise pick an organic obstacle-cleared paving step inside the plaza radius
        for (let attempt = 0; attempt < 8; attempt++) {
          const saltBase = 520 + attempt * 7
          const ang = behHashUnit(ep.episodeSeed, saltBase) * Math.PI * 2
          const rad = Math.sqrt(behHashUnit(ep.episodeSeed, saltBase + 1)) * radius
          let tx = poi.x + Math.cos(ang) * rad
          let tz = poi.z + Math.sin(ang) * rad
          const dx = tx - fromX
          const dz = tz - fromZ
          const d = Math.hypot(dx, dz)
          if (d > maxStep && d > 1e-6) {
            tx = fromX + (dx / d) * maxStep
            tz = fromZ + (dz / d) * maxStep
          } else if (walkMode && d < minWalkStep && d > 1e-6) {
            const desired = minWalkStep + behHashUnit(ep.episodeSeed, saltBase + 2) * Math.max(0, maxStep - minWalkStep)
            tx = fromX + (dx / d) * desired
            tz = fromZ + (dz / d) * desired
          }
          const end = this.walkSurface.isClearPoint(tx, tz, this.year, 0.36, 0.75)
          if (!end || Math.abs(end.y - fromY) > 0.85) continue
          if (this.walkSurface.isSegmentClear(fromX, fromZ, tx, tz, this.year, 0.55, 0.34, 0.75)) {
            return { x: tx, y: end.y, z: tz, heading: null, seatOutward: false }
          }
        }
        return { x: fromX, y: fromY, z: fromZ, heading: null, seatOutward: false }
      }

      if (prevCache && prevCache.stopKey === stopKey && episodes.length === prevCache.epCount + 1 && prevEp && prevCache.epSeed === prevEp.episodeSeed) {
        // Exact incremental step from episode N -> N+1 (algebraically identical to full 0..N replay!)
        const dPrev = Math.hypot(prevCache.target.x - prevCache.curX, prevCache.target.z - prevCache.curZ)
        curHeading = dPrev > 0.25 ? Math.atan2(prevCache.target.x - prevCache.curX, prevCache.target.z - prevCache.curZ) : prevCache.curHeading
        curX = prevCache.target.x
        curY = prevCache.target.y
        curZ = prevCache.target.z
        target = pickPlazaTarget(curX, curY, curZ, activeEp)
      } else {
        const safeAnchor = this.resolveWalkableOffset(pos[poi.node * 3], pos[poi.node * 3 + 2], 1, 0, 0)
        curX = safeAnchor.x
        curY = safeAnchor.y
        curZ = safeAnchor.z
        curHeading = hashUnit(a.seed, 549 + sIdx) * Math.PI * 2
        target = { x: curX, y: curY, z: curZ, heading: null, seatOutward: false }
        for (let k = 0; k < episodes.length; k++) {
          target = pickPlazaTarget(curX, curY, curZ, episodes[k])
          if (k < episodes.length - 1) {
            const d = Math.hypot(target.x - curX, target.z - curZ)
            if (d > 0.25) curHeading = Math.atan2(target.x - curX, target.z - curZ)
            curX = target.x
            curY = target.y
            curZ = target.z
          }
        }
      }
      settledSafe = this.resolveWalkableOffset(target.x, target.z, 1, 0, 0)
      a.plazaEpCache = {
        key: epKey,
        stopKey,
        epCount: episodes.length,
        epSeed: activeEp.episodeSeed,
        curX,
        curY,
        curZ,
        curHeading,
        target,
        settledSafe,
      }
    }

    const walkBeh: NpcMicroBehavior = isFleeing ? 'fleeing' : isWalkBehavior(activeEp.behavior) ? activeEp.behavior : 'meandering'
    const dx = target.x - curX
    const dz = target.z - curZ
    const dist = Math.hypot(dx, dz)
    const speedMult = isFleeing ? 1.35 : activeEp.behavior === 'meandering' ? 0.84 : 1.0
    const legSpeed = Math.min(1.85, strollSpeed * speedMult)
    const walkDur = dist / Math.max(0.55, legSpeed)
    const walkHeading = dist > 0.15 ? Math.atan2(dx, dz) : curHeading

    if (activeEp.elapsedInEpisode < walkDur && dist > 0.30) {
      // Smooth ease-in/ease-out walk toward target (zero abrupt starts/stops, bounded velocity!)
      const rawU = activeEp.elapsedInEpisode / walkDur
      const edgeBlend = Math.min(0.18, 0.65 / Math.max(1.2, walkDur))
      const u = rawU < edgeBlend
        ? edgeBlend * smoothstep01(rawU / edgeBlend)
        : rawU > 1 - edgeBlend
          ? 1 - edgeBlend * (1 - smoothstep01((rawU - (1 - edgeBlend)) / edgeBlend))
          : rawU
      const wx = curX + dx * u
      const wz = curZ + dz * u
      const nx = -dz / dist
      const nz = dx / dist
      const safe = this.resolveWalkableOffset(wx, wz, nx, nz, 0)
      a.x = safe.x
      a.y = safe.y
      a.z = safe.z
      a.heading = lerpAngle(curHeading, walkHeading, smoothstep01(activeEp.elapsedInEpisode / 0.65))
      a.walking = true
      a.talking = false
      a.moveSpeed = legSpeed
      a.phase = dwellSec * (4.6 + legSpeed * 1.4) + a.animPhase
      a.node = poi.node
      this.syncInnerLife(a, walkBeh, stop.activity, hour, {
        posture: 'walk',
        placeLabel: stop.label,
        placeLabelShown: stop.labelShown,
        updateActivity: true,
        seedSalt: activeEp.episodeSeed,
      })
      return
    }

    // Arrived at target: execute situated micro-behavior with smooth settling turn & natural look-around!
    const safe = settledSafe
    a.x = safe.x
    a.y = safe.y
    a.z = safe.z
    a.node = poi.node
    a.walking = false
    a.moveSpeed = 0

    const sitTime = Math.max(0, activeEp.elapsedInEpisode - walkDur)
    const naturalRestHeading = target.heading !== null
      ? target.heading
      : Math.atan2(poi.x - safe.x, poi.z - safe.z) + (behHashUnit(activeEp.episodeSeed, 555) - 0.5) * 1.4
    // Gentle organic head/body gaze drift while dallying, people-watching, sitting, or browsing
    const lookAmplitude =
      activeEp.behavior === 'dozing' ? 0.04
        : activeEp.behavior === 'praying' || activeEp.behavior === 'reading_notice' ? 0.12
          : 0.30
    const gazeSway = Math.sin(sitTime * 0.52 + a.animPhase) * lookAmplitude
    a.heading = lerpAngle(walkHeading, naturalRestHeading + gazeSway, smoothstep01(sitTime / 0.85))

    const rawRestBeh: NpcMicroBehavior = isWalkBehavior(activeEp.behavior)
      ? (behHashU32(activeEp.episodeSeed, 561) % 2 === 0 ? 'people_watching' : 'dallying')
      : activeEp.behavior
    // Only sit outdoors when genuinely anchored to a real bench/exedra/planter/curb prop (`seatOutward`);
    // otherwise stay standing (`people_watching`/`dallying`) so nobody hovers in a sit pose on bare flagstones.
    const wantsSeat = rawRestBeh === 'sitting_resting' || rawRestBeh === 'dozing'
    const restBeh: NpcMicroBehavior = wantsSeat && !target.seatOutward
      ? (behHashU32(activeEp.episodeSeed, 562) % 2 === 0 ? 'people_watching' : 'dallying')
      : rawRestBeh
    const seated =
      target.seatOutward && (
        restBeh === 'sitting_resting' ||
        restBeh === 'dozing' ||
        restBeh === 'eating_meal' ||
        restBeh === 'snacking' ||
        restBeh === 'drinking_tavern'
      )
    const posture = postureForBehavior(restBeh, seated)
    a.talking = posture === 'talk' || (restBeh === 'browsing_stall' && behHashU32(activeEp.episodeSeed, 563) % 2 === 0)

    this.syncInnerLife(a, restBeh, stop.activity, hour, {
      posture,
      placeLabel: stop.label,
      placeLabelShown: stop.labelShown,
      anchorKind: target.anchorKind,
      updateActivity: true,
      seedSalt: activeEp.episodeSeed,
    })
  }

  /**
   * Stochastic street & neighborhood life (replacing mechanical 1-edge ping-pong treadmills!):
   * Residents branch naturally across connected neighborhood lanes (1–2 hops from their stop),
   * and during situated episodes smoothly step off the sidewalk onto real nearby urban props
   * (benches, thermopolia, taverns, fountains, wells, stalls, shrines, noticeboards) — then rejoin
   * cleanly at episode end with guaranteed C0 position continuity and zero wall/prop clipping.
   */
  private evaluateStochasticStreetLife(
    a: Agent,
    stop: DayPlanStop,
    dwellSec: number,
    sIdx: number,
    hour: number,
    vBase: number,
    anchorDrives: { energy: number; hunger: number; curiosity: number },
    isFleeing: boolean,
  ) {
    const pos = this.graph.nodes
    const anchorNode = stop.node
    const episodes = unrollStochasticEpisodes({
      seed: a.seed,
      year: this.year,
      calendarDayIndex: this.calendarDayIndex,
      stopIndex: sIdx,
      dwellSec,
      hour: (stop.from + stop.to) * 0.5,
      stopActivity: stop.activity,
      body: a.body,
      temperament: a.temperament,
      energy: anchorDrives.energy,
      hunger: anchorDrives.hunger,
      curiosity: anchorDrives.curiosity,
      isOpenPlaza: false,
      isLudiOrFeast: this.calendar.spectacleActive,
      isNundinae: this.calendar.dayKind === 'nundinae',
      isSummer: this.calendar.season === 'summer',
    })

    const isWalkBehavior = (b: NpcMicroBehavior) =>
      b === 'strolling' || b === 'meandering' || b === 'patrolling' || b === 'fleeing'

    // Advance node position cleanly across completed walking episodes (staying <= 2 hops from anchorNode)
    let curNode = anchorNode
    let prevNode = -1
    let hopsFromAnchor = 0

    const chooseNeighbor = (node: number, avoid: number, epSeed: number, wantReturn: boolean): { nb: number; len: number } => {
      if (wantReturn && avoid >= 0) {
        const dBack = Math.hypot(pos[avoid * 3] - pos[node * 3], pos[avoid * 3 + 2] - pos[node * 3 + 2])
        if (dBack > 0.5 && dBack <= 36) return { nb: avoid, len: dBack }
      }
      const nb = this.graph.standingNeighbor(node, epSeed, avoid)
      if (nb >= 0) {
        const d = Math.hypot(pos[nb * 3] - pos[node * 3], pos[nb * 3 + 2] - pos[node * 3 + 2])
        return { nb, len: d }
      }
      const fallback = this.graph.standingNeighbor(node, epSeed, -1)
      if (fallback >= 0) {
        const d = Math.hypot(pos[fallback * 3] - pos[node * 3], pos[fallback * 3 + 2] - pos[node * 3 + 2])
        return { nb: fallback, len: d }
      }
      return { nb: -1, len: 0 }
    }

    const edgeSpeedFor = (beh: NpcMicroBehavior) =>
      Math.min(2.05, Math.max(0.78, vBase * (beh === 'meandering' ? 0.78 : 0.92)))
    const canCompleteEdge = (len: number, ep: (typeof episodes)[number]) =>
      len >= 2.5 && len <= Math.min(34, edgeSpeedFor(ep.behavior) * ep.durationSec * 0.90)

    for (let k = 0; k < episodes.length - 1; k++) {
      const ep = episodes[k]
      if (!isFleeing && !isWalkBehavior(ep.behavior)) continue
      const { nb, len } = chooseNeighbor(curNode, prevNode, ep.episodeSeed, hopsFromAnchor >= 3)
      // Only advance topological node when edge completes cleanly at natural walking speed within the episode
      if (nb >= 0 && canCompleteEdge(len, ep)) {
        prevNode = curNode
        curNode = nb
        hopsFromAnchor = curNode === anchorNode ? 0 : Math.min(3, hopsFromAnchor + 1)
      }
    }

    const activeEp = episodes[episodes.length - 1]
    const walkMode = isFleeing || isWalkBehavior(activeEp.behavior)
    const streetEpKey = `${this.year}|${this.calendarDayIndex}|${sIdx}|${stop.node}|${curNode}|${isFleeing ? 1 : 0}|${episodes.length}|${activeEp.episodeSeed}|${vBase.toFixed(4)}`
    const cachedStreet = !walkMode && a.streetEpCache?.key === streetEpKey ? a.streetEpCache : null
    const curBase = cachedStreet
      ? cachedStreet.curBase
      : this.resolveWalkableOffset(pos[curNode * 3], pos[curNode * 3 + 2], 1, 0, 0)

    if (walkMode) {
      const { nb, len } = chooseNeighbor(curNode, prevNode, activeEp.episodeSeed, hopsFromAnchor >= 3)
      if (nb < 0 || len < 1.5) {
        a.x = curBase.x; a.y = curBase.y; a.z = curBase.z; a.node = curNode
        a.heading = behHashUnit(activeEp.episodeSeed, 601) * Math.PI * 2
        a.walking = false; a.talking = false; a.moveSpeed = 0
        this.syncInnerLife(a, 'dallying', stop.activity, hour, {
          posture: 'idle',
          placeLabel: stop.label,
          placeLabelShown: stop.labelShown,
          updateActivity: true,
          seedSalt: activeEp.episodeSeed,
        })
        return
      }

      const x0 = pos[curNode * 3], z0 = pos[curNode * 3 + 2]
      const x1 = pos[nb * 3], z1 = pos[nb * 3 + 2]
      const dx = (x1 - x0) / len
      const dz = (z1 - z0) / len
      const vWalk = edgeSpeedFor(activeEp.behavior)
      const elapsed = activeEp.elapsedInEpisode

      if (canCompleteEdge(len, activeEp)) {
        // Complete connected edge walk `curNode -> nb` at bounded natural speed, followed by a brief glance pause
        const minPaceDur = Math.min(activeEp.durationSec * 0.88, len / Math.max(0.68, vWalk * 0.72))
        const walkDur = Math.max(2.0, Math.min(activeEp.durationSec * 0.90, Math.max(len / vWalk, minPaceDur)))
        const effSpeed = len / walkDur
        if (elapsed < walkDur) {
          const u = elapsed / walkDur
          const latShift = a.offset * 0.65 * Math.min(1, u * 5, (1 - u) * 5)
          const placed = this.resolveWalkableOffset(x0 + (x1 - x0) * u, z0 + (z1 - z0) * u, -dz, dx, latShift)
          a.x = placed.x; a.y = placed.y; a.z = placed.z
          a.heading = Math.atan2(dx, dz)
          a.walking = true
          a.talking = false
          a.moveSpeed = effSpeed
          a.node = u < 0.5 ? curNode : nb
          a.phase = dwellSec * (4.8 + effSpeed * 1.4) + a.animPhase
          this.syncInnerLife(a, isFleeing ? 'fleeing' : activeEp.behavior, stop.activity, hour, {
            posture: 'walk',
            placeLabel: stop.label,
            placeLabelShown: stop.labelShown,
            updateActivity: true,
            seedSalt: activeEp.episodeSeed,
          })
          return
        }
        // Brief unhurried pause at `nb` glancing down the crossing lane before the next episode
        const endPlaced = this.resolveWalkableOffset(x1, z1, 1, 0, 0)
        const pauseT = elapsed - walkDur
        a.x = endPlaced.x; a.y = endPlaced.y; a.z = endPlaced.z; a.node = nb
        a.heading = Math.atan2(dx, dz) + Math.sin(pauseT * 0.7 + a.animPhase) * 0.42
        a.walking = false; a.talking = false; a.moveSpeed = 0
        this.syncInnerLife(a, 'dallying', stop.activity, hour, {
          posture: 'idle',
          placeLabel: stop.label,
          placeLabelShown: stop.labelShown,
          updateActivity: true,
          seedSalt: activeEp.episodeSeed,
        })
        return
      }

      // Long avenue edge: take a smooth out-and-back meander that finishes back at `curNode` (zero jump!)
      const maxSpan = Math.min(18, len * 0.48, vWalk * Math.max(2.5, activeEp.durationSec * 0.44))
      const legDur = Math.max(2.2, maxSpan / vWalk)
      const midPause = Math.max(0.9, activeEp.durationSec - legDur * 2)
      let distAlong = 0
      let dir = 1
      let walking = false
      if (elapsed < legDur) {
        distAlong = (elapsed / legDur) * maxSpan
        dir = 1
        walking = true
      } else if (elapsed < legDur + midPause) {
        distAlong = maxSpan
        dir = 1
        walking = false
      } else {
        const backU = Math.min(1, (elapsed - legDur - midPause) / Math.max(0.5, legDur))
        distAlong = (1 - backU) * maxSpan
        dir = -1
        walking = backU < 0.99
      }
      const u = distAlong / len
      const latShift = a.offset * 0.65 * Math.min(1, (distAlong / Math.max(1.5, maxSpan)) * 4)
      const placed = this.resolveWalkableOffset(x0 + (x1 - x0) * u, z0 + (z1 - z0) * u, -dz, dx, latShift)
      a.x = placed.x; a.y = placed.y; a.z = placed.z
      a.walking = walking
      a.talking = false
      a.moveSpeed = walking ? vWalk : 0
      a.node = curNode
      if (walking) {
        a.heading = Math.atan2(dx * dir, dz * dir)
        a.phase = dwellSec * (4.8 + vWalk * 1.4) + a.animPhase
        this.syncInnerLife(a, isFleeing ? 'fleeing' : activeEp.behavior, stop.activity, hour, {
          posture: 'walk',
          placeLabel: stop.label,
          placeLabelShown: stop.labelShown,
          updateActivity: true,
          seedSalt: activeEp.episodeSeed,
        })
      } else {
        const pauseT = elapsed - legDur
        const turnU = smoothstep01(pauseT / Math.max(0.8, midPause))
        a.heading = lerpAngle(Math.atan2(dx, dz), Math.atan2(-dx, -dz), turnU * 0.7) + Math.sin(pauseT * 0.65) * 0.25
        this.syncInnerLife(a, 'people_watching', stop.activity, hour, {
          posture: 'idle',
          placeLabel: stop.label,
          placeLabelShown: stop.labelShown,
          updateActivity: true,
          seedSalt: activeEp.episodeSeed,
        })
      }
      return
    }

    // Situated street episode (sit on bench, eat at thermopolium, drink at tavern, browse stall,
    // draw water at fountain/well, pray at compitum shrine, read noticeboard, play, or dally):
    // Walks smoothly off the lane to the real prop slot, performs the activity, then walks cleanly back!
    let spotX = curBase.x
    let spotY = curBase.y
    let spotZ = curBase.z
    let spotHeading = behHashUnit(activeEp.episodeSeed, 611) * Math.PI * 2
    let anchorKind: string | undefined
    let seatOutward = false

    const vStep = Math.min(1.35, Math.max(0.70, vBase * 0.72))
    if (cachedStreet) {
      spotX = cachedStreet.spotX
      spotY = cachedStreet.spotY
      spotZ = cachedStreet.spotZ
      spotHeading = cachedStreet.spotHeading
      anchorKind = cachedStreet.anchorKind
      seatOutward = cachedStreet.seatOutward
    } else {
      const maxAffDist = Math.min(8.5, vStep * activeEp.durationSec * 0.24)
      const aff = maxAffDist >= 0.8 ? this.affordances.findSpotNear(
        curBase.x,
        curBase.z,
        maxAffDist,
        this.year,
        activeEp.preferredAffordances,
        activeEp.episodeSeed,
        this.walkSurface,
      ) : null
      if (
        aff &&
        Math.hypot(aff.x - curBase.x, aff.z - curBase.z) <= maxAffDist &&
        Math.abs(aff.y - curBase.y) <= 0.85 &&
        this.walkSurface.isSegmentClear(curBase.x, curBase.z, aff.x, aff.z, this.year, 0.55, 0.34, 0.75)
      ) {
        spotX = aff.x
        spotY = aff.y
        spotZ = aff.z
        spotHeading = aff.heading
        anchorKind = aff.kind
        seatOutward = aff.seatOutward
      } else {
        // Quiet alley fallback: step 0.8..2.2 m aside onto clear curb/paving so they don't stand dead center in traffic
        const maxFallbackR = Math.min(2.2, maxAffDist)
        for (let k = 0; k < 5 && maxFallbackR >= 0.8; k++) {
          const ang = behHashUnit(activeEp.episodeSeed, 621 + k * 2) * Math.PI * 2
          const r = 0.8 + behHashUnit(activeEp.episodeSeed, 622 + k * 2) * Math.max(0, maxFallbackR - 0.8)
          const tx = curBase.x + Math.cos(ang) * r
          const tz = curBase.z + Math.sin(ang) * r
          const cl = this.walkSurface.isClearPoint(tx, tz, this.year, 0.34, 0.75)
          if (cl && Math.abs(cl.y - curBase.y) <= 0.75 && this.walkSurface.isSegmentClear(curBase.x, curBase.z, tx, tz, this.year, 0.55, 0.34, 0.75)) {
            spotX = tx; spotY = cl.y; spotZ = tz
            spotHeading = Math.atan2(curBase.x - tx, curBase.z - tz)
            break
          }
        }
      }
      a.streetEpCache = {
        key: streetEpKey,
        curNode,
        curBase,
        spotX,
        spotY,
        spotZ,
        spotHeading,
        anchorKind,
        seatOutward,
      }
    }

    const dx = spotX - curBase.x
    const dz = spotZ - curBase.z
    const dist = Math.hypot(dx, dz)
    const rawWalk = dist > 0.35 ? dist / vStep : 0
    const walkOut = Math.min(rawWalk, activeEp.durationSec * 0.24)
    const walkBack = walkOut
    const elapsed = activeEp.elapsedInEpisode
    const dur = activeEp.durationSec
    const stepSpeed = walkOut > 0.05 ? dist / walkOut : 0

    if (walkOut > 0.15 && elapsed < walkOut) {
      const u = elapsed / walkOut
      const safe = this.resolveWalkableOffset(curBase.x + dx * u, curBase.z + dz * u, -dz / dist, dx / dist, 0)
      a.x = safe.x; a.y = safe.y; a.z = safe.z
      a.heading = Math.atan2(dx, dz)
      a.walking = true; a.talking = false; a.moveSpeed = stepSpeed
      a.node = curNode
      a.phase = dwellSec * (4.6 + stepSpeed * 1.4) + a.animPhase
      this.syncInnerLife(a, 'meandering', stop.activity, hour, {
        posture: 'walk',
        placeLabel: stop.label,
        placeLabelShown: stop.labelShown,
        updateActivity: true,
        seedSalt: activeEp.episodeSeed,
      })
      return
    }
    if (walkBack > 0.15 && elapsed > dur - walkBack) {
      const u = Math.min(1, (elapsed - (dur - walkBack)) / walkBack)
      const safe = this.resolveWalkableOffset(spotX - dx * u, spotZ - dz * u, dz / dist, -dx / dist, 0)
      a.x = safe.x; a.y = safe.y; a.z = safe.z
      a.heading = Math.atan2(-dx, -dz)
      a.walking = true; a.talking = false; a.moveSpeed = stepSpeed
      a.node = curNode
      a.phase = dwellSec * (4.6 + stepSpeed * 1.4) + a.animPhase
      this.syncInnerLife(a, 'strolling', stop.activity, hour, {
        posture: 'walk',
        placeLabel: stop.label,
        placeLabelShown: stop.labelShown,
        updateActivity: true,
        seedSalt: activeEp.episodeSeed,
      })
      return
    }

    // Settled at the bench / thermopolium / fountain / stall / shrine / curb
    a.x = spotX; a.y = spotY; a.z = spotZ; a.node = curNode
    a.walking = false; a.moveSpeed = 0
    const sitT = Math.max(0, elapsed - walkOut)
    const walkH = dist > 0.15 ? Math.atan2(dx, dz) : spotHeading
    const gazeAmp = activeEp.behavior === 'dozing' ? 0.04 : activeEp.behavior === 'praying' ? 0.10 : 0.28
    a.heading = lerpAngle(walkH, spotHeading + Math.sin(sitT * 0.55 + a.animPhase) * gazeAmp, smoothstep01(sitT / 0.8))

    const wantsStreetSeat = activeEp.behavior === 'sitting_resting' || activeEp.behavior === 'dozing'
    const streetBeh: NpcMicroBehavior = wantsStreetSeat && !seatOutward
      ? (behHashU32(activeEp.episodeSeed, 628) % 2 === 0 ? 'people_watching' : 'dallying')
      : activeEp.behavior
    const seated =
      seatOutward && (
        streetBeh === 'sitting_resting' ||
        streetBeh === 'dozing' ||
        streetBeh === 'eating_meal' ||
        streetBeh === 'snacking' ||
        streetBeh === 'drinking_tavern'
      )
    const posture = postureForBehavior(streetBeh, seated)
    a.talking = posture === 'talk' || (streetBeh === 'browsing_stall' && behHashU32(activeEp.episodeSeed, 629) % 2 === 0)

    this.syncInnerLife(a, streetBeh, stop.activity, hour, {
      posture,
      placeLabel: stop.label,
      placeLabelShown: stop.labelShown,
      anchorKind,
      updateActivity: true,
      seedSalt: activeEp.episodeSeed,
    })
  }

  private describeTransit(a: Agent, target: DayPlanStop, hour: number) {
    const night = hour < 5.5 || hour >= 21.5
    if (target.activity === 'home') {
      this.doing(a, phrase(night ? mark('going home for the night') : mark('going home')))
    } else if (target.activity === 'work' || target.activity === 'patrol') {
      this.doing(a, phrase(target.activity === 'patrol' ? mark('going on watch at {place}') : mark('going to work at {place}'),
        { place: target.label }, { place: target.labelShown }))
    } else {
      this.doing(a, phrase(mark('heading to {room} at {place}'),
        { room: target.interior.roomShown, place: target.label },
        { room: target.interior.roomShown, place: target.labelShown }))
    }
  }

  private describeIndoorStop(a: Agent, stop: DayPlanStop) {
    const room = stop.interior.roomShown
    if (stop.activity === 'home') {
      this.doing(a, phrase(mark('at home in {room}'), { room }))
    } else if (stop.activity === 'work' && a.work) {
      this.doing(a, phrase(mark('at work as {occupation} in {room} ({place})'),
        { occupation: a.work.occupation, room, place: stop.label },
        { occupation: t(a.work.occupation), room, place: stop.labelShown }))
    } else {
      this.doing(a, phrase(mark('inside {room} at {place}'),
        { room, place: stop.label },
        { room, place: stop.labelShown }))
    }
  }

  /** Apply a counterfactual reality branch snapshot (or null / baseline to restore canonical history). */
  setRealityState(state: RealityYearState | null) {
    const next = state && !state.isBaseline ? state : null
    if (this.realityState === next) return
    this.realityState = next
    const effShare = next
      ? Math.min(1, this.share * Math.sqrt(Math.max(0.05, next.crowdMod.populationRatio)))
      : this.share
    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i]
      const nextAbsent = this.year < a.homeFrom || this.year >= a.homeTo || a.rank > effShare
      a.absent = nextAbsent
      if (a.absent) a.engagedHold = undefined
    }
    this.livingWorld = null
    this.repositionForHour(this.lastHour)
  }

  private syncAbsentState(yr: number, share: number): boolean {
    const effShare = this.realityState
      ? Math.min(1, share * Math.sqrt(Math.max(0.05, this.realityState.crowdMod.populationRatio)))
      : share
    let absentChanged = false
    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i]
      const nextAbsent = yr < a.homeFrom || yr >= a.homeTo || a.rank > effShare
      if (nextAbsent !== a.absent) absentChanged = true
      a.absent = nextAbsent
      if (a.absent) a.engagedHold = undefined
    }
    return absentChanged
  }

  /**
   * The year shown, and the share of the era's peak population living then: people whose house doesn't
   * stand that year, or who are beyond the city's size, stay out of the picture.
   * Strictly path-independent: depends only on `Math.round(year)` and `share`, never `prevYear`.
   */
  setYear(year: number, share: number) {
    const yr = Math.round(year)
    const absentChangedPre = this.syncAbsentState(yr, share)
    if (yr === this.year && share === this.share && this.planYear === yr && !absentChangedPre) return
    const yearChanged = yr !== this.year
    this.year = yr
    this.share = share
    this.calendar = romanCalendarFor(yr, this.calendarDayIndex)
    if (this.graph.year !== yr) {
      this.graph.year = yr
      this.clearPathCache()
    }
    if (yearChanged || this.planYear !== yr) {
      this.society?.interiors?.setYear(yr)
      this.assignDayPlans()
    }
    const absentChanged = this.syncAbsentState(yr, share) || absentChangedPre
    if (yearChanged || absentChanged) {
      this.livingWorld = null
    }
    if (yearChanged || absentChanged) {
      this.repositionForHour(this.lastHour)
    }
  }

  /** Jump the crowd cleanly to reflect a new hour of day (both inside scheduled rooms and commuting along streets). */
  repositionForHour(hour: number) {
    const h = ((hour % 24) + 24) % 24
    this.lastHour = h
    this.evalStamp++
    // Solve A* routes immediately for selected/hero agents; others stay O(1) until near camera or queried
    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i]
      if (a.absent) continue
      const eager = i === this.selectedAgentIndex || this.heroAgents.has(i)
      this.evaluateAgentAt(a, i, h, eager)
    }
  }

  update(_dt: number, hour: number, cam: Vector3, camera?: Camera) {
    if (!this.agents.length) return
    const h = ((hour % 24) + 24) % 24
    const rawDelta = Math.abs(h - this.lastHour)
    const hourJump = !Number.isFinite(this.lastHour) || Math.min(rawDelta, 24 - rawDelta) > 0.02
    this.lastHour = h
    this.evalStamp++
    const nodes = this.graph.nodes
    const visR2 = UPDATE_RADIUS * UPDATE_RADIUS
    const solveR2 = ROUTE_SOLVE_RADIUS * ROUTE_SOLVE_RADIUS
    const farCullR2 = (ROUTE_SOLVE_RADIUS + 80) * (ROUTE_SOLVE_RADIUS + 80)
    const budget = { left: this.pathBudget }

    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i]
      if (a.absent) continue
      if (a.evalStamp === this.evalStamp && a.routeExact) continue
      const priority = i === this.selectedAgentIndex || this.heroAgents.has(i) || this.engagedAgents.has(i)
      // Quick proximity check using current coords or scheduled stop coords before deciding whether to spend A* budget
      const stop = a.schedule.length ? dayPlanStopAt(a.schedule, h) : undefined
      const sx = stop ? nodes[stop.node * 3] : a.x
      const sz = stop ? nodes[stop.node * 3 + 2] : a.z
      const dCur2 = (a.x - cam.x) ** 2 + (a.z - cam.z) ** 2
      const dStop2 = (sx - cam.x) ** 2 + (sz - cam.z) ** 2
      // Stagger far-off-camera agents across 6 frames during smooth playback (never skip on clock jump / tab wake!)
      if (!hourJump && !priority && a.positioned && dCur2 > farCullR2 && dStop2 > farCullR2 && (i + this.evalStamp) % 6 !== 0) {
        continue
      }
      const nearVisible = dCur2 <= visR2 || dStop2 <= visR2
      const nearCam = nearVisible || dCur2 <= solveR2 || dStop2 <= solveR2
      // Visible on-screen citizens always solve their exact street route (cached O(1) thereafter)
      this.evaluateAgentAt(a, i, h, nearCam || priority, priority || nearVisible ? undefined : budget)
    }
    this.draw(cam, camera)
  }

  private draw(cam: Vector3, camera?: Camera) {
    if (this.charMeshes.length) return this.drawCharacters(cam, camera)
    const up = new Vector3(0, 1, 0)
    const xAxis = new Vector3(1, 0, 0)
    const qTilt = new Quaternion()
    const pos = new Vector3(), scl = new Vector3()
    const r2 = UPDATE_RADIUS * UPDATE_RADIUS
    const visibleForProps: number[] = []
    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i]
      const far = (a.x - cam.x) ** 2 + (a.z - cam.z) ** 2 > r2
      if (this.heroAgents.has(i) || this.hiddenFromView(a) || a.hidden || a.absent || far) {
        for (const mesh of this.meshes.values()) mesh.setMatrixAt(i, this.zero)
        continue
      }
      this.groundAgent(a)
      const footY = this.renderFootY(a)
      visibleForProps.push(i)
      const swing = a.walking ? Math.sin(a.phase) * 0.55 : 0
      const isSeated = a.posture === 'sit' || (a.posture === 'sleep' && !a.inside)
      const isSleepingIndoors = a.posture === 'sleep' && Boolean(a.inside)
      const yOff = isSleepingIndoors ? 0.30 * a.scale : isSeated ? -0.26 * a.scale : 0
      this.q.setFromAxisAngle(up, a.heading)
      if (isSleepingIndoors) {
        qTilt.setFromAxisAngle(xAxis, -Math.PI * 0.5)
        this.q.multiply(qTilt)
      }
      pos.set(a.x, footY + yOff, a.z)
      scl.setScalar(a.scale)
      this.m.compose(pos, this.q, scl)
      for (const [name, mesh] of this.meshes) {
        if (!this.uses(a, name)) { mesh.setMatrixAt(i, this.zero); continue }
        if (name === 'legL' || name === 'legR') {
          const legRot = isSeated ? -1.25 : name === 'legL' ? swing : -swing
          this.local.makeTranslation(0, 0.82, 0).multiply(this.tmp.makeRotationX(legRot))
          mesh.setMatrixAt(i, this.tmp.multiplyMatrices(this.m, this.local))
        } else if (name === 'armL' || name === 'armR') {
          const side = name === 'armL' ? 0.27 : -0.27
          let armRot = name === 'armL' ? -swing * 0.8 : swing * 0.8
          if (a.posture === 'cheer') armRot = -2.45 + Math.sin(a.phase * 1.6) * 0.22
          else if (a.posture === 'eat' && name === 'armR') armRot = -1.15
          else if (a.talking) armRot = (name === 'armL' ? -0.55 : -0.68) + Math.sin(a.animPhase * 2.1 + (name === 'armL' ? 0 : 1.7)) * 0.25
          this.local.makeTranslation(side, 1.42, 0).multiply(this.tmp.makeRotationX(armRot))
          mesh.setMatrixAt(i, this.tmp.multiplyMatrices(this.m, this.local))
        } else mesh.setMatrixAt(i, this.m)
      }
    }
    for (const mesh of this.meshes.values()) mesh.instanceMatrix.needsUpdate = true
    this.updateCarriedProps(visibleForProps)
  }

  /** the person drawn nearest a point on the screen (pixels), if close enough, and how far they are from the camera */
  pick(px: number, py: number, camera: Camera, width: number, height: number, maxPx = 22): { index: number; dist: number } | null {
    const v = new Vector3()
    const cam = camera.position
    const r2 = UPDATE_RADIUS * UPDATE_RADIUS
    let best = -1, bd = Infinity
    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i]
      if (this.hiddenFromView(a) || a.hidden || a.absent || (a.x - cam.x) ** 2 + (a.z - cam.z) ** 2 > r2) continue
      v.set(a.x, a.y + 0.9 * a.scale, a.z).project(camera)
      if (v.z > 1 || v.z < -1) continue
      const sx = (v.x * 0.5 + 0.5) * width, sy = (-v.y * 0.5 + 0.5) * height
      // a person is about two meters tall on screen: the click may land anywhere on them
      const d = Math.hypot(a.x - cam.x, a.y - cam.y, a.z - cam.z)
      const tall = Math.max(6, (height * 1.9 * a.scale) / (d * 0.7))
      const dx = sx - px, dy = sy - py
      const off = dx * dx + Math.max(0, Math.abs(dy) - tall / 2) ** 2
      if (off > maxPx * maxPx) continue
      // the nearest to the camera among those under the pointer
      const score = off + d * 0.5
      if (score < bd) { bd = score; best = i }
    }
    if (best < 0) return null
    const a = this.agents[best]
    return { index: best, dist: Math.hypot(a.x - cam.x, a.y - cam.y, a.z - cam.z) }
  }

  /** the people drawn near a point within r meters (to show who is at a place) */
  countNear(x: number, z: number, r: number): number {
    let n = 0
    for (const a of this.agents) if (!a.hidden && !a.absent && (a.x - x) ** 2 + (a.z - z) ** 2 < r * r) n++
    return n
  }

  /** the person out nearest a point, within r meters (-1: nobody); the guided tour finds someone to meet with it */
  nearest(x: number, z: number, r = 250, exclude?: ReadonlySet<number>): number {
    let best = -1, bd = r * r
    this.agents.forEach((a, i) => {
      if (a.hidden || a.absent || a.inside || a.role === 'child' || exclude?.has(i)) return
      const d = (a.x - x) ** 2 + (a.z - z) ** 2
      if (d < bd) { bd = d; best = i }
    })
    return best
  }

  /** Find the nearest living agent (even if currently inside a building) so clicking a building resident or "Meet a Resident" always resolves. */
  nearestActive(x: number, z: number, r = 2000, exclude?: ReadonlySet<number>): number {
    let best = -1, bd = r * r
    this.agents.forEach((a, i) => {
      if (a.absent || !a.schedule.length || exclude?.has(i)) return
      const d = (a.x - x) ** 2 + (a.z - z) ** 2
      if (d < bd) { bd = d; best = i }
    })
    return best
  }

  /** Find an active crowd agent who lives or works in `lotIndex` (or nearest active agent to that lot). */
  agentForLot(lotIndex: number): number {
    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i]
      if (a.absent) continue
      if (a.lot === lotIndex || a.work?.lot === lotIndex) return i
    }
    const f = this.city.lots.f
    if (lotIndex >= 0 && lotIndex * 8 + 1 < f.length) {
      return this.nearestActive(f[lotIndex * 8], f[lotIndex * 8 + 1], 1200)
    }
    return -1
  }

  /** Living crowd agents currently inside a specific cutaway building and floor. */
  agentsInInterior(buildingKey: string, floor: number): { index: number; name: string; occupation: string; room: string; roomId?: string; activity: string }[] {
    const out: { index: number; name: string; occupation: string; room: string; roomId?: string; activity: string }[] = []
    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i]
      if (a.absent || !a.inside) continue
      const key = a.inside.buildingKey ?? (a.inside.lot !== undefined ? `lot:${a.inside.lot}` : `site:${a.inside.siteId ?? ''}`)
      if (key !== buildingKey || a.inside.floor !== floor) continue
      out.push({
        index: i,
        name: a.citizen?.name ?? `${a.role} #${i + 1}`,
        occupation: a.citizen?.occupation ?? a.work?.occupation ?? a.role,
        room: a.inside.roomShown,
        roomId: a.inside.roomId,
        activity: a.activityShown,
      })
    }
    return out
  }

  /** Ensure exact A* evaluation for an agent when inspected or followed. */
  private ensureExactAgent(i: number) {
    const a = this.agents[i]
    if (!a || a.absent) return
    const lw = this.ensureLivingWorld()
    const esc = lw?.escortPlan(i)
    if (esc) {
      const patron = this.agents[esc.patronIndex]
      if (patron && !patron.absent && (!patron.routeExact || patron.evalStamp !== this.evalStamp)) {
        this.evaluateAgentAt(patron, esc.patronIndex, this.lastHour, true)
      }
      this.evaluateAgentAt(a, i, this.lastHour, true)
      return
    }
    if (a.routeExact && a.evalStamp === this.evalStamp) return
    this.evaluateAgentAt(a, i, this.lastHour, true)
  }

  /** Lightweight non-blocking snapshot of a person for list/search UIs (zero synchronous A* solving). */
  agentSummary(i: number) {
    const a = this.agents[i]
    if (!a) return null
    return {
      index: i,
      role: a.role,
      work: a.work,
      activity: a.activity,
      activityShown: a.activityShown,
      behavior: a.behavior,
      posture: a.posture,
      mood: a.innerLife.mood,
      x: a.x,
      y: a.y,
      z: a.z,
      active: !a.hidden && !a.absent && !this.hiddenFromView(a),
      absent: a.absent,
      walking: a.walking,
      inside: a.inside,
      citizen: a.citizen,
    }
  }

  /** everything about a person, for their info panel */
  agentInfo(i: number) {
    const a = this.agents[i]
    if (!a) return null
    this.ensureExactAgent(i)
    this.groundAgent(a)
    const c = this.chars[a.char]
    const lw = this.ensureLivingWorld()
    const carriedProp: CarriedPropKind = lw && !a.absent ? lw.carriedPropAt(i, this.lastHour, a.carrying, a.walking, a.behavior) : 'none'
    return {
      index: i, role: a.role, body: a.body, charId: c?.id,
      seed: a.seed, lot: a.lot, work: a.work, carrying: a.carrying, carriedProp,
      socialCluster: a.socialCluster,
      behavior: a.behavior,
      posture: a.posture,
      moveSpeed: a.moveSpeed,
      anchorKind: a.anchorKind,
      circleSize: a.circleSize,
      innerLife: { ...a.innerLife },
      activity: a.activity, activityShown: a.activityShown, x: a.x, y: a.y, z: a.z,
      schedule: a.schedule.map(stop => ({ ...stop })),
      stopIndex: a.stopIndex,
      heading: a.heading,
      active: !a.hidden && !a.absent && !this.hiddenFromView(a),
      absent: a.absent,
      walking: a.walking,
      talking: a.talking,
      inside: a.inside,
      citizen: a.citizen,
      flow: a.flow >= 0 && this.society ? this.society.flows[a.flow] : null,
    }
  }

  /** where a person is now (for following them with the camera) */
  position(i: number): Vector3 | null {
    const a = this.agents[i]
    if (!a) return null
    this.ensureExactAgent(i)
    this.groundAgent(a)
    return new Vector3(a.x, a.y, a.z)
  }

  private ensureLivingWorld(): LivingRomanWorld | null {
    if (this.livingWorld) return this.livingWorld
    const soc = this.society
    if (!soc || !this.agents.length) return null
    const nodes = this.graph.nodes
    this.livingWorld = new LivingRomanWorld(
      this.year,
      this.agents.map((a, index) => ({
        index,
        seed: a.seed,
        role: a.role,
        body: a.body,
        absent: a.absent,
        lot: a.lot,
        homeNode: a.home,
        homeX: nodes[a.home * 3],
        homeZ: nodes[a.home * 3 + 2],
        district: a.lot >= 0 ? soc.places.districtOf(a.lot) : undefined,
        work: a.work,
        flow: a.flow,
        schedule: a.schedule,
        citizen: a.citizen,
      })),
      this.shops.map(sh => ({
        lot: sh.lot,
        node: sh.node,
        x: sh.x,
        z: sh.z,
        tradeId: sh.tradeId,
        tradeLabel: sh.tradeLabel,
        sells: sh.sells,
        needs: sh.needs,
        label: sh.label,
      })),
      soc.flows,
      this.daySeconds,
      this.calendar,
      this.realityState?.crowdMod.economy,
    )
    return this.livingWorld
  }

  /** Live personal inventory, coin purse, social graph, transactions & encounters for agent `i`. */
  agentEconomy(i: number, hour = this.lastHour): AgentEconomySnapshot | null {
    const a = this.agents[i]
    if (!a || a.absent) return null
    this.ensureExactAgent(i)
    return this.ensureLivingWorld()?.agentSnapshot(i, hour, a.carrying) ?? null
  }

  /** Live shop stock levels, period prices, daily sales/deliveries, staff & regulars for lot `lotIndex`. */
  shopEconomy(lotIndex: number, hour = this.lastHour): ShopEconomySnapshot | null {
    return this.ensureLivingWorld()?.shopSnapshot(lotIndex, hour) ?? null
  }

  /** City-wide economic & social pulse for the current year and Roman hour. */
  cityEconomy(hour = this.lastHour): CityEconomySummary | null {
    return this.ensureLivingWorld()?.citySummary(hour) ?? null
  }

  /** how many living citizens are active in the current year and reality branch */
  activeCount(): number {
    let n = 0
    for (const a of this.agents) if (!a.absent) n++
    return n
  }

  /** how many people are out in the streets right now */
  visibleCount(): number {
    let n = 0
    for (const a of this.agents) if (!a.hidden && !a.absent && !a.inside) n++
    return n
  }

  dispose() {
    for (const mesh of this.charMeshes) { mesh.geometry.dispose(); (mesh.material as MeshLambertMaterial).dispose() }
    for (const mesh of this.meshes.values()) mesh.geometry.dispose()
    for (const mesh of this.carriedPropMeshes.values()) {
      mesh.geometry.dispose()
      ;(mesh.material as MeshLambertMaterial).dispose()
    }
    this.meshes.clear()
    this.carriedPropMeshes.clear()
    this.routeCache.clear()
    this.livingWorld = null
    this.group.clear()
  }
}

export type { Object3D }
