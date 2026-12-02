// The people of the city: each walks the street graph between home and the places their kind of
// person goes at that time of day, drawn as blocky low-poly figures in their role's clothes. Every
// body part is one InstancedMesh, so thousands of people cost a handful of draw calls.
//
// Kinematics are deterministic and stateless with respect to `(year, hour)` so any two visitors
// viewing the same year on the shared Rome world clock see the same citizens in roughly the same
// streets, plazas, and interior rooms — with zero per-NPC network traffic and zero frame-rate drift.
import {
  BoxGeometry, BufferGeometry, Camera, Color, CylinderGeometry, DynamicDrawUsage, Frustum, Group, IcosahedronGeometry,
  InstancedBufferAttribute, InstancedMesh, Matrix4, MeshLambertMaterial, Object3D, Quaternion, Sphere, Vector3,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { crowdMesh, type AnimName, type CharacterAsset } from './characters'
import type { Flow } from './economy'
import type { V2 } from './geo'
import { buildDailyPlan, dayPlanStopAt, type DayPlanStop, type PlanPlace, type PlannedActivity } from './dayPlan'
import { lifeStageForAge, type CitizenRecord, type RomanPopulationRegistry } from './demographics'
import type { Places } from './places'
import type { InteriorDestination } from './interiors'
import type { RomanInteriorLibrary } from './interiorLibrary'
import { mark, t } from './i18n'
import { GOODS, phrase, seedOf, type Region } from './society'
import type { GeneratedCity } from './generate'
import { lookFor, type Carry, type Headwear, type Palette, type RoleLook } from './palette'
import { makeRng } from './rng'
import { romanCalendarFor, type RomanCalendarDay } from './romanCalendar'
import { nearestNodeFinder } from './streets'
import type { CityPlan, Culture } from './types'
import { WORLD_DAY_SECONDS } from './worldClock'
import {
  LivingRomanWorld,
  type AgentEconomySnapshot,
  type CarriedPropKind,
  type CityEconomySummary,
  type ShopEconomySnapshot,
} from './livingWorld'
import { CONDITION_CODE, type RealityYearState } from './realityTypes'

const WALK_SPEED = 1.35 // m/s baseline Roman pedestrian pace
const FIGURE_SCALE = 1.15 // a little larger than life, so people read from above
const UPDATE_RADIUS = 480 // people farther from the RTS camera than this are not drawn
const ROUTE_SOLVE_RADIUS = UPDATE_RADIUS + 90
const MAX_CACHED_ROUTES = 6000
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
  socialCluster?: 'salutatio' | 'escort' | 'conversation'
  /** Evaluation stamp to ensure patrons evaluate once per hour before any escorting retainers */
  evalStamp: number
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

function triangleSurfaceY(
  x: number, z: number,
  a: V2, b: V2, c: V2,
  ay: number, by: number, cy: number,
): number | null {
  const den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
  if (Math.abs(den) < 1e-9) return null
  const wa = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (z - c[1])) / den
  const wb = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (z - c[1])) / den
  const wc = 1 - wa - wb
  if (wa < -1e-7 || wb < -1e-7 || wc < -1e-7) return null
  return wa * ay + wb * by + wc * cy
}

/** roles whose people work in shops and carry goods */
const WORKING_ROLES = new Set(['plebeian', 'woman', 'merchant', 'slave', 'peasant', 'worker', 'commoner', 'craftsman', 'farmer', 'citizen', 'resident', 'commuter', 'scribe'])
const CARRYING_ROLES = new Set(['plebeian', 'slave', 'peasant', 'worker', 'commoner', 'farmer', 'craftsman'])

const OUTDOOR_SHARE_BY_ACTIVITY: Record<PlannedActivity, number> = {
  patrol: 0.86,
  freight: 0.82,
  market: 0.64,
  leisure: 0.62,
  civic: 0.54,
  gym: 0.42,
  worship: 0.4,
  work: 0.36,
  meal: 0.34,
  school: 0.28,
  home: 0.24,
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
const OPEN_PLACES = new Set(['forum', 'plaza', 'market', 'baths', 'harbor', 'stoa', 'circus', 'amphitheater', 'temple', 'basilica', 'mosque', 'church', 'cathedral', 'station', 'arena', 'theater', 'stadium'])
const SKIRTED = new Set(['tunic', 'kilt', 'armor', 'coat'])

const CARRIED_PROP_KINDS: readonly Exclude<CarriedPropKind, 'none'>[] = ['basket', 'amphora', 'scroll', 'sack', 'lantern']

function buildCarriedPropGeometries(): Record<Exclude<CarriedPropKind, 'none'>, BufferGeometry> {
  const box = (w: number, h: number, d: number, x: number, y: number, z: number) =>
    new BoxGeometry(w, h, d).translate(x, y, z)
  const cyl = (rt: number, rb: number, h: number, x: number, y: number, z: number, seg = 6) =>
    new CylinderGeometry(rt, rb, h, seg).translate(x, y, z)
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
      cyl(0.20, 0.14, 0.19, 0.30, 0.96, 0.16, 7),
      new IcosahedronGeometry(0.14, 0).translate(0.30, 1.07, 0.16),
    ]),
    amphora: mergeParts([
      cyl(0.11, 0.06, 0.28, 0.27, 1.30, 0.08, 7),
      cyl(0.05, 0.08, 0.13, 0.27, 1.48, 0.08, 6),
    ]),
    scroll: cyl(0.038, 0.038, 0.32, 0, 0, 0, 6).rotateZ(Math.PI / 2).translate(-0.27, 1.06, 0.20),
    sack: mergeParts([
      new IcosahedronGeometry(0.19, 0).scale(0.95, 1.2, 0.85).translate(-0.22, 1.50, -0.09),
      cyl(0.06, 0.09, 0.09, -0.22, 1.71, -0.09, 6),
    ]),
    lantern: mergeParts([
      box(0.03, 0.12, 0.03, 0.30, 1.18, 0.34),
      cyl(0.09, 0.08, 0.18, 0.30, 1.04, 0.34, 6),
      cyl(0.11, 0.04, 0.06, 0.30, 1.15, 0.34, 6),
    ]),
  }
}

export class Crowd {
  group = new Group()
  private graph: Graph
  private agents: Agent[] = []
  private meshes = new Map<PartName, InstancedMesh>()
  private carriedPropMeshes = new Map<Exclude<CarriedPropKind, 'none'>, InstancedMesh>()
  private pois: GeneratedCity['pois']
  private poiByNode = new Map<number, GeneratedCity['pois'][number]>()
  private homes: GeneratedCity['homes']
  private gates: number[]
  private m = new Matrix4()
  private local = new Matrix4()
  private tmp = new Matrix4()
  private q = new Quaternion()
  private zero = new Matrix4().makeScale(0, 0, 0)
  private pathBudget = 16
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

  constructor(city: GeneratedCity, plan: CityPlan, pal: Palette, voxel: boolean, maxPeople = 2500, chars: CharacterAsset[] = [], people?: number, year = 0, society?: Society) {
    this.society = society ?? null
    this.city = city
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
    const count = Math.max(200, Math.min(maxPeople, Math.round(Math.sqrt(total) * 4)))
    const roles = (plan.population?.roles?.length ? plan.population.roles : pal.defaultRoles).filter(r => r.share > 0)
    const sum = roles.reduce((s, r) => s + r.share, 0) || 1
    const rng = makeRng(42)
    for (let i = 0; i < count; i++) {
      let pick = rng() * sum, role = roles[0].role
      for (const r of roles) { if ((pick -= r.share) <= 0) { role = r.role; break } }
      const look = lookFor(pal, role)
      this.roleOf[role] = look
      const homeRec = rng.pick(this.homes)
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
      basket: new MeshLambertMaterial({ color: '#c89b56', flatShading: true }),
      amphora: new MeshLambertMaterial({ color: '#c0653e', flatShading: true }),
      scroll: new MeshLambertMaterial({ color: '#efe5c8', flatShading: true }),
      sack: new MeshLambertMaterial({ color: '#b89a6e', flatShading: true }),
      lantern: new MeshLambertMaterial({
        color: '#ffe092',
        emissive: '#ff9824',
        emissiveIntensity: 1.85,
        flatShading: true,
      }),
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

  private sampleRoutePoint(route: CachedRoute, dist: number, offset: number): { x: number; y: number; z: number; heading: number; node: number } {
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
    const x0 = pos[p0 * 3], y0 = pos[p0 * 3 + 1], z0 = pos[p0 * 3 + 2]
    const x1 = pos[p1 * 3], y1 = pos[p1 * 3 + 1], z1 = pos[p1 * 3 + 2]
    const dx = (x1 - x0) / segLen
    const dz = (z1 - z0) / segLen
    const x = x0 + (x1 - x0) * t - dz * offset
    const z = z0 + (z1 - z0) * t + dx * offset
    const y = y0 + (y1 - y0) * t
    return { x, y, z, heading: Math.atan2(dx, dz), node: t < 0.5 ? p0 : p1 }
  }

  private sampleRouteSmooth(route: CachedRoute, dist: number, offset: number, reverse = false): { x: number; y: number; z: number; heading: number; node: number } {
    const d = reverse ? route.totalLen - dist : dist
    const p = this.sampleRoutePoint(route, d, reverse ? -offset : offset)
    const lookStep = 1.6
    const dAhead = reverse ? Math.max(0, d - lookStep) : Math.min(route.totalLen, d + lookStep)
    const pAhead = this.sampleRoutePoint(route, dAhead, reverse ? -offset : offset)
    const dx = pAhead.x - p.x
    const dz = pAhead.z - p.z
    const heading = Math.hypot(dx, dz) > 0.02 ? Math.atan2(dx, dz) : reverse ? p.heading + Math.PI : p.heading
    return { x: p.x, y: p.y, z: p.z, heading, node: p.node }
  }

  private terrainY(x: number, z: number): number {
    const g = this.city.ground
    const n = Math.round(Math.sqrt(g.positions.length / 3))
    if (n < 2) return 0
    const half = -g.positions[0], cell = g.positions[3] - g.positions[0]
    const fi = Math.max(0, Math.min(n - 1.001, (x + half) / cell))
    const fj = Math.max(0, Math.min(n - 1.001, (z + half) / cell))
    const i = Math.floor(fi), j = Math.floor(fj), tx = fi - i, tz = fj - j
    const y = (a: number, b: number) => g.positions[((j + b) * n + i + a) * 3 + 1]
    const ya = y(0, 0), yb = y(1, 0), yc = y(1, 1), yd = y(0, 1)
    if ((i + j) % 2) {
      return tz >= tx
        ? ya + (yd - ya) * (tz - tx) + (yc - ya) * tx
        : ya + (yb - ya) * (tx - tz) + (yc - ya) * tz
    }
    return tx + tz <= 1
      ? ya + (yb - ya) * tx + (yd - ya) * tz
      : yc + (yb - yc) * (1 - tz) + (yd - yc) * (1 - tx)
  }

  private exteriorSurfaceY(x: number, z: number): number {
    let surfaceY = this.terrainY(x, z)
    const size = this.city.chunkSize
    const quads = this.city.groundRelief[`${Math.floor(x / size)},${Math.floor(z / size)}`]
    if (!quads) return surfaceY
    for (const quad of quads) {
      if (this.year < quad.life.begun || this.year >= quad.life.to || quad.pts.length !== 4) continue
      const [a, b, c, d] = quad.pts
      const ta = this.terrainY(a[0], a[1]), tb = this.terrainY(b[0], b[1])
      const tc = this.terrainY(c[0], c[1]), td = this.terrainY(d[0], d[1])
      const ground = Math.min(ta, tb, tc, td) + 0.18
      const rise = quad.life.from > quad.life.begun
        ? Math.max(0, Math.min(1, (this.year - quad.life.begun) / (quad.life.from - quad.life.begun)))
        : 1
      const ay = ground + (ta + 0.18 - ground) * rise, by = ground + (tb + 0.18 - ground) * rise
      const cy = ground + (tc + 0.18 - ground) * rise, dy = ground + (td + 0.18 - ground) * rise
      const roadY = triangleSurfaceY(x, z, a, b, c, ay, by, cy) ?? triangleSurfaceY(x, z, a, c, d, ay, cy, dy)
      if (roadY !== null) surfaceY = Math.max(surfaceY, roadY)
    }
    return surfaceY
  }

  private groundAgent(a: Agent) {
    const fallbackY = a.inside ? a.inside.y : this.exteriorSurfaceY(a.x, a.z)
    const sampledY = this.footSurfaceSampler?.(a.x, a.z, fallbackY, a.inside ?? null)
    a.y = sampledY !== null && sampledY !== undefined && Number.isFinite(sampledY) ? sampledY : fallbackY
  }

  private hiddenFromView(a: Agent): boolean {
    if (!a.inside) return false
    const key = a.inside.lot !== undefined ? `lot:${a.inside.lot}` : `site:${a.inside.siteId ?? ''}`
    return this.interiorKey !== key || this.interiorFloor !== a.inside.floor
  }

  private drawCharacters(cam: Vector3, camera?: Camera) {
    const up = new Vector3(0, 1, 0)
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
      this.bounds.center.set(a.x, a.y + 0.9 * a.scale, a.z)
      if (camera && !this.frustum.intersectsSphere(this.bounds)) continue
      visibleForProps.push(agentIndex)
      const anim: AnimName = a.walking ? 'Walk' : a.talking ? 'Talk' : 'Idle'
      const c = this.chars[a.char]
      const clip = c.clips[anim] ?? c.clips['Idle'] ?? Object.values(c.clips)[0]
      const fps = anim === 'Walk' ? 30 * (a.scale < 0.9 ? 1.25 : 1) : 30
      const i = n[a.char]++
      anims[a.char].setXYZW(i, clip.row, clip.frames, a.animPhase, fps)
      uvs[a.char].setXY(i, (a.variant % 2) * 0.5, Math.floor(a.variant / 2) * 0.5)
      this.q.setFromAxisAngle(up, a.heading)
      pos.set(a.x, a.y, a.z)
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
    if (!this.carriedPropMeshes.size) return
    const lw = this.ensureLivingWorld()
    const counts: Record<Exclude<CarriedPropKind, 'none'>, number> = {
      basket: 0,
      amphora: 0,
      scroll: 0,
      sack: 0,
      lantern: 0,
    }
    if (lw) {
      const up = new Vector3(0, 1, 0)
      const pos = new Vector3()
      const scl = new Vector3()
      for (let idx = 0; idx < visibleIndices.length; idx++) {
        const agentIndex = visibleIndices[idx]
        const a = this.agents[agentIndex]
        const prop = lw.carriedPropAt(agentIndex, this.lastHour, a.carrying)
        if (prop === 'none') continue
        const mesh = this.carriedPropMeshes.get(prop)
        if (!mesh) continue
        const slot = counts[prop]++
        const bob = a.walking ? Math.abs(Math.sin(a.phase)) * 0.045 : 0
        this.q.setFromAxisAngle(up, a.heading)
        pos.set(a.x, a.y + bob, a.z)
        scl.setScalar(a.scale)
        this.m.compose(pos, this.q, scl)
        mesh.setMatrixAt(slot, this.m)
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
      default: return a.look.head === name || a.look.carry === name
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
    for (const a of this.agents) { a.work = null; a.flow = -1; a.leg = 0; a.carrying = null; a.engagedHold = undefined; a.positioned = false }
    this.assignWork(this.city, soc, yr)
  }

  /** give people their work: a shop or workshop near home, or a round carrying goods along a supply flow */
  private assignWork(city: GeneratedCity, soc: Society, year: number) {
    const yr = Math.round(year)
    const rng = makeRng(seedOf(soc.cityName, city.era.id, 'work'))
    const L = city.lots
    const nearest = nearestNodeFinder(city.nav.nodes)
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
      a.citizen = soc.demographics.citizenForSlot({
        slotSeed: a.dynastySeed,
        year: yr,
        eraId: this.city.era.id,
        role: a.role,
        body: a.body,
        district,
        occupation: a.work?.occupation,
      })
      if (prevId && prevId !== a.citizen.id) changedGeneration = true
    }
    return changedGeneration
  }

  /** Call after async Roman demographics summary / era cohort loads to upgrade every agent in-place. */
  refreshDemographics() {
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

    // Pre-index standing sites by Roman civic/religious/leisure function
    const bathPois = standingPois.filter(p => ['baths', 'thermae', 'gymnasium'].includes(p.type))
    const paganPois = standingPois.filter(p => ['temple', 'round_temple', 'shrine', 'altar'].includes(p.type))
    const churchPois = standingPois.filter(p => ['church', 'cathedral', 'monastery', 'synagogue'].includes(p.type))
    const worshipPois = yr >= 391 && churchPois.length
      ? churchPois
      : yr >= 313 && churchPois.length
        ? [...churchPois, ...paganPois]
        : paganPois.length ? paganPois : standingPois
    const civicPois = standingPois.filter(p => ['forum', 'agora', 'basilica', 'town_hall', 'palace'].includes(p.type))
    const schoolPois = standingPois.filter(p => ['library', 'school', 'university', 'basilica', 'forum'].includes(p.type))
    const leisurePois = standingPois.filter(p => ['theater', 'amphitheater', 'circus', 'stadium', 'arena', 'baths', 'forum', 'plaza'].includes(p.type))
    const patrolPois = standingPois.filter(p => ['barracks', 'fortress', 'castle', 'gate', 'wall'].includes(p.type))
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

    const nearestPlaces = (
      pool: GeneratedCity['pois'],
      hx: number,
      hz: number,
      activity: PlanPlace['activity'],
      seed: number,
      limit = 5,
    ): PlanPlace[] => {
      const sorted = [...pool]
        .sort((p, q) => (Math.hypot(p.x - hx, p.z - hz) - Math.hypot(q.x - hx, q.z - hz)) || p.id.localeCompare(q.id))
        .slice(0, limit)
      const out: PlanPlace[] = []
      sorted.forEach((p, idx) => {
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

      // Nearest standing shops — EVERY stop resolves to a real labeled ground-floor shop interior!
      const shopPool = this.nearestShopsFor(hx, hz, 8)
      const shopping: PlanPlace[] = []
      shopPool.forEach((sh, idx) => {
        const dest = interiors.lotDestination(sh.lot, 'market', a.seed + idx * 11, yr)
        if (dest) shopping.push({ node: sh.node, activity: 'market', label: sh.label, labelShown: sh.labelShown, interior: dest })
      })

      const baths = nearestPlaces(bathPois.length ? bathPois : standingPois, hx, hz, 'gym', a.seed + 31, 4)
      const worship = nearestPlaces(worshipPois.length ? worshipPois : standingPois, hx, hz, 'worship', a.seed + 47, 4)
      const civic = nearestPlaces(civicPois.length ? civicPois : standingPois, hx, hz, 'civic', a.seed + 59, 4)
      const school = nearestPlaces(schoolPois.length ? schoolPois : standingPois, hx, hz, 'school', a.seed + 71, 4)
      const leisure = nearestPlaces(leisurePois.length ? leisurePois : standingPois, hx, hz, 'leisure', a.seed + 83, 6)
      const patrol = a.patrol ? nearestPlaces(patrolPois.length ? patrolPois : civicPois.length ? civicPois : standingPois, hx, hz, 'patrol', a.seed + 97, 4) : undefined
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
      const nightWork = flow ? flow.hours[0] > flow.hours[1] : a.patrol && a.seed % 3 !== 0
      const cit = a.citizen
      const sex: 'm' | 'f' = cit?.sex ?? (a.body === 'female' ? 'f' : 'm')
      const status = cit?.status ?? (a.role === 'senator' ? 'elite' : a.role === 'slave' ? 'enslaved' : a.role === 'priest' || a.role === 'monk' ? 'clergy' : a.role === 'citizen' ? 'citizen' : 'commoner')
      const lifeStage = cit?.lifeStage ?? (a.body === 'child' ? 'child' : lifeStageForAge(30))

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
    const lifeBoost = a.body === 'child' ? 1.08 : a.citizen?.lifeStage === 'elder' ? 0.84 : 1.0
    const jitter = 0.92 + hashUnit(a.seed, 301) * 0.22
    return WALK_SPEED * lifeBoost * jitter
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
      a.hidden = false
      a.inside = undefined
      a.routeExact = true
      a.socialCluster = undefined
      a.evalStamp = this.evalStamp
      this.doing(a, phrase(mark('speaking with a visitor in Rome')))
      return
    }
    this.evaluateDeterministic(a, agentIndex, hour, allowSolve || isEngaged, budget)
    a.positioned = true
    a.evalStamp = this.evalStamp
    if (isEngaged && !a.inside) {
      a.engagedHold = { x: a.x, y: a.y, z: a.z, heading: a.heading }
      a.walking = false
      a.talking = true
      a.socialCluster = undefined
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
          a.x = nodes[srcNode * 3] + a.offset * 0.5
          a.y = nodes[srcNode * 3 + 1]
          a.z = nodes[srcNode * 3 + 2]
          a.heading = hashUnit(a.seed, 210) * Math.PI * 2
          a.walking = false
          a.carrying = null
          a.leg = 0
          this.doing(a, phrase(mark('loading {goods} at {place}'), { goods: good, place: f.from.name }, { goods: t(good), place: f.from.nameShown }))
          return
        }
        if (tCycle < pauseSec + walkSec) {
          const progress = (tCycle - pauseSec) / walkSec
          const dist = progress * totalLen
          if (route) {
            const p = this.sampleRouteSmooth(route, dist, a.offset, false)
            a.x = p.x; a.y = p.y; a.z = p.z; a.heading = p.heading; a.node = p.node
          } else {
            this.lerpNodes(a, srcNode, destNode, progress)
          }
          a.walking = true
          a.carrying = f.good
          a.leg = 1
          a.phase = secInShift * 7.5 + a.animPhase
          this.doing(a, phrase(mark('carrying {goods} from {from} to {to}'),
            { goods: good, from: f.from.name, to: toLabel },
            { goods: t(good), from: f.from.nameShown, to: toLabelShown }))
          return
        }
        if (tCycle < 2 * pauseSec + walkSec) {
          a.node = destNode
          a.x = nodes[destNode * 3] + a.offset * 0.5
          a.y = nodes[destNode * 3 + 1]
          a.z = nodes[destNode * 3 + 2]
          a.heading = hashUnit(a.seed, 211) * Math.PI * 2
          a.walking = false
          a.carrying = f.good
          a.leg = 1
          this.doing(a, phrase(mark('unloading {goods} at {to}'), { goods: good, to: toLabel }, { goods: t(good), to: toLabelShown }))
          return
        }
        const progress = (tCycle - (2 * pauseSec + walkSec)) / walkSec
        const dist = progress * totalLen
        if (route) {
          const p = this.sampleRouteSmooth(route, dist, a.offset, true)
          a.x = p.x; a.y = p.y; a.z = p.z; a.heading = p.heading; a.node = p.node
        } else {
          this.lerpNodes(a, destNode, srcNode, progress)
        }
        a.walking = true
        a.carrying = null
        a.leg = 0
        a.phase = secInShift * 7.5 + a.animPhase
        this.doing(a, phrase(mark('going to {place} for another load of {goods}'),
          { place: f.from.name, goods: good },
          { place: f.from.nameShown, goods: t(good) }))
        return
      }
      a.carrying = null
    }

    // 2. Physical 3D Social Clustering (Dawn Salutatio queues, Patron walking escorts, Face-to-Face Conversations)
    const lw = this.ensureLivingWorld()
    if (lw && a.flow < 0) {
      // 2A. Dawn Salutatio client queue outside patron's domus doorway
      const sal = lw.salutatioPlan(agentIndex)
      if (sal && h >= sal.fromHour && h < sal.toHour) {
        const patron = this.agents[sal.patronIndex]
        if (patron && !patron.absent && sal.patronHomeNode >= 0 && sal.patronHomeNode < this.graph.size) {
          const px = nodes[sal.patronHomeNode * 3]
          const pz = nodes[sal.patronHomeNode * 3 + 2]
          const ang = -0.95 + sal.queueSlot * 0.38
          const rad = 2.1 + (sal.queueSlot % 2) * 0.65
          a.x = px + Math.cos(ang) * rad
          a.z = pz + Math.sin(ang) * rad
          a.y = this.exteriorSurfaceY(a.x, a.z)
          a.heading = Math.atan2(px - a.x, pz - a.z)
          a.inside = undefined
          a.hidden = false
          a.walking = false
          a.talking = true
          a.carrying = null
          a.node = sal.patronHomeNode
          a.routeExact = true
          a.socialCluster = 'salutatio'
          const scheduledNow = dayPlanStopAt(a.schedule, h)
          a.stopIndex = scheduledNow ? a.schedule.indexOf(scheduledNow) : -1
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
            const trail: Agent = {
              ...patron,
              offset: Math.max(-1.6, Math.min(1.6, patron.offset + (esc.followRank === 1 ? 0.36 : -0.36))),
            }
            this.evaluateDeterministic(trail, esc.patronIndex, lagHour, allowSolve, budget)
            if (trail.walking && !trail.inside && !trail.hidden && trail.flow < 0) {
              a.x = trail.x
              a.z = trail.z
              a.y = this.exteriorSurfaceY(a.x, a.z)
              a.heading = trail.heading
              a.walking = true
              a.talking = false
              a.inside = undefined
              a.hidden = false
              a.carrying = null
              a.node = trail.node
              a.phase = trail.phase + esc.followRank * 1.15
              a.routeExact = patron.routeExact && trail.routeExact
              a.socialCluster = 'escort'
              const scheduledNow = dayPlanStopAt(a.schedule, h)
              a.stopIndex = scheduledNow ? a.schedule.indexOf(scheduledNow) : -1
              this.doing(a, phrase(mark('escorting {patron}'), { patron: esc.patronName }))
              return
            }
          }
        }
      }

      // 2C. Face-to-Face Pairwise Outdoor Conversation Clusters
      const cl = lw.activeOutdoorCluster(agentIndex, h)
      if (cl && !esc && !lw.escortPlan(cl.partnerIndex)) {
        const partner = this.agents[cl.partnerIndex]
        const partnerSal = lw.salutatioPlan(cl.partnerIndex)
        const partnerInSal = Boolean(partnerSal && h >= partnerSal.fromHour && h < partnerSal.toHour)
        if (
          partner &&
          !partner.absent &&
          !partnerInSal &&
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
          const cx = ax + Math.cos(pairAngle) * (1.8 + Math.abs(cl.slotOffset) * 0.35)
          const cz = az + Math.sin(pairAngle) * (1.8 + Math.abs(cl.slotOffset) * 0.35)
          const halfSep = 0.68 // 1.36 m face-to-face conversation distance
          a.x = cx + Math.cos(axisAngle) * halfSep * cl.side
          a.z = cz + Math.sin(axisAngle) * halfSep * cl.side
          a.y = this.exteriorSurfaceY(a.x, a.z)
          const otherX = cx - Math.cos(axisAngle) * halfSep * cl.side
          const otherZ = cz - Math.sin(axisAngle) * halfSep * cl.side
          a.heading = Math.atan2(otherX - a.x, otherZ - a.z)
          a.inside = undefined
          a.hidden = false
          a.walking = false
          a.talking = true
          a.carrying = null
          a.node = cl.anchorNode
          a.routeExact = true
          a.socialCluster = 'conversation'
          const scheduledNow = dayPlanStopAt(a.schedule, h)
          a.stopIndex = scheduledNow ? a.schedule.indexOf(scheduledNow) : -1
          this.doing(a, phrase(mark('talking with {partner} at {place}'), { partner: cl.partnerName, place: cl.place }))
          return
        }
      }
    }

    // 3. Scheduled 24-hour Roman horae itinerary
    if (!a.schedule.length) {
      a.inside = undefined
      a.hidden = false
      a.walking = false
      a.talking = false
      a.node = a.home
      a.x = nodes[a.home * 3] + a.offset
      a.y = nodes[a.home * 3 + 1]
      a.z = nodes[a.home * 3 + 2]
      a.routeExact = true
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

    const vBrisk = Math.min(2.8, vBase * 1.65)
    const maxArriveSec = Math.min(spanSec * 0.48, 62)

    // Phase A: Arrival commute along the exact A* street route from prevStop.node -> stop.node.
    // `arriveSec` depends ONLY on pure endpoint geometry (never on whether A* is cached yet), so
    // Phase A -> Phase B timing and `dwellSec` are mathematically identical across warm and cold sessions.
    let arriveSec = 0
    if (prevStop.node !== stop.node) {
      const straightIn = Math.hypot(
        nodes[stop.node * 3] - nodes[prevStop.node * 3],
        nodes[stop.node * 3 + 2] - nodes[prevStop.node * 3 + 2],
      )
      arriveSec = Math.min(maxArriveSec, Math.max(4, (straightIn * 1.28) / vBase))
      if (elapsedSec < arriveSec) {
        const { solved, route } = this.getCachedRoute(prevStop.node, stop.node, allowSolve, budget)
        const lenIn = route ? route.totalLen : Math.max(8, straightIn * 1.28)
        a.inside = undefined
        a.hidden = false
        a.walking = true
        a.talking = false
        a.routeExact = solved
        const frac = arriveSec > 0.01 ? elapsedSec / arriveSec : 1
        const approachLen = Math.min(lenIn, vBrisk * arriveSec)
        const startDist = Math.max(0, lenIn - approachLen)
        const distAlong = startDist + frac * approachLen
        if (route) {
          const p = this.sampleRouteSmooth(route, distAlong, a.offset, false)
          a.x = p.x; a.y = p.y; a.z = p.z; a.heading = p.heading; a.node = p.node
        } else {
          this.lerpNodes(a, prevStop.node, stop.node, Math.max(0, Math.min(1, distAlong / Math.max(1, lenIn))))
        }
        a.phase = elapsedSec * 7.5 + a.animPhase
        this.describeTransit(a, stop, h)
        return
      }
    }

    // Phase B: Dwelling at `stop` — deterministically split between labeled interior room
    // and lively outdoor piazza/street strolling near `stop.node`.
    const isSleep = stop.activity === 'home' && (h < 5.2 || h >= 21.8)
    let outdoorProb = isSleep ? 0.04 : (OUTDOOR_SHARE_BY_ACTIVITY[stop.activity] ?? 0.35)
    const rState = this.realityState
    let lotCond = CONDITION_CODE.intact
    if (rState) {
      const checkLot = stop.interior.lot !== undefined ? stop.interior.lot : a.lot
      if (checkLot >= 0 && checkLot < rState.lotBuffers.count) {
        lotCond = rState.lotBuffers.condition[checkLot]
      }
      if (lotCond === CONDITION_CODE.burning) {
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
    // Re-roll indoor vs outdoor roughly once per ~75 real seconds of dwell so people stay steady
    const dwellSec = Math.max(0, elapsedSec - arriveSec)
    const dwellBlock = Math.floor(dwellSec / 75)
    const isOutdoors = hashUnit(a.seed, 400 + sIdx * 31 + dwellBlock * 7) < outdoorProb

    if (isOutdoors) {
      a.inside = undefined
      a.hidden = false
      a.routeExact = true
      const poi = this.poiByNode.get(stop.node)
      const paceMult = lotCond === CONDITION_CODE.burning || (lotCond === CONDITION_CODE.invaded && !a.patrol) ? 1.45 : 1.0
      if (poi && OPEN_PLACES.has(poi.type)) {
        this.evaluateOpenPiazzaStroll(a, poi, dwellSec, sIdx)
      } else {
        this.evaluateLocalStreetStroll(a, stop.node, dwellSec, sIdx, vBase * paceMult)
      }
      if (rState && lotCond === CONDITION_CODE.burning) {
        this.doing(a, phrase(mark('fleeing the fire near {place}'), { place: stop.label }, { place: stop.labelShown }))
      } else if (rState && lotCond === CONDITION_CODE.invaded) {
        this.doing(
          a,
          phrase(
            a.patrol ? mark('defending {place} against invaders') : mark('fleeing the attack near {place}'),
            { place: stop.label },
            { place: stop.labelShown },
          ),
        )
      } else if (rState && lotCond === CONDITION_CODE.under_construction && (stop.activity === 'work' || stop.activity === 'market')) {
        this.doing(a, phrase(mark('rebuilding and hauling masonry at {place}'), { place: stop.label }, { place: stop.labelShown }))
      } else {
        this.describeOutdoorStop(a, stop)
      }
      return
    }

    // Inside real labeled interior room
    a.inside = stop.interior
    a.node = stop.node
    a.x = stop.interior.x
    a.y = stop.interior.y
    a.z = stop.interior.z
    a.heading = hashUnit(a.seed, 700 + sIdx * 11) * Math.PI * 2
    a.walking = false
    a.talking = hashU32(a.seed, 710 + sIdx + dwellBlock) % 3 === 0 && !isSleep
    a.hidden = false
    a.routeExact = true
    if (rState && lotCond === CONDITION_CODE.quarantined) {
      this.doing(a, phrase(mark('sheltering indoors during the plague at {place}'), { place: stop.label }, { place: stop.labelShown }))
    } else if (rState && lotCond === CONDITION_CODE.invaded) {
      this.doing(a, phrase(mark('barricaded indoors during the attack at {place}'), { place: stop.label }, { place: stop.labelShown }))
    } else {
      this.describeIndoorStop(a, stop)
    }
  }

  private lerpNodes(a: Agent, fromNode: number, toNode: number, t: number) {
    const pos = this.graph.nodes
    const x0 = pos[fromNode * 3], y0 = pos[fromNode * 3 + 1], z0 = pos[fromNode * 3 + 2]
    const x1 = pos[toNode * 3], y1 = pos[toNode * 3 + 1], z1 = pos[toNode * 3 + 2]
    const dx = x1 - x0, dz = z1 - z0
    const len = Math.hypot(dx, dz) || 1
    a.x = x0 + dx * t - (dz / len) * a.offset
    a.z = z0 + dz * t + (dx / len) * a.offset
    a.y = y0 + (y1 - y0) * t
    a.heading = Math.atan2(dx, dz)
    a.node = t < 0.5 ? fromNode : toNode
  }

  private evaluateOpenPiazzaStroll(
    a: Agent,
    poi: GeneratedCity['pois'][number],
    dwellSec: number,
    sIdx: number,
  ) {
    const pos = this.graph.nodes
    const anchorX = pos[poi.node * 3]
    const anchorZ = pos[poi.node * 3 + 2]
    const radius = Math.max(6, Math.min(18, poi.r * 0.55))
    const legPeriod = 16 // up to 10s gentle stroll + >=6s pause/talk
    const strollSpeed = WALK_SPEED * 0.65 // ~0.88 m/s
    const maxStepDist = strollSpeed * 9.5 // <= ~8.3 m per leg so speed never exceeds strollSpeed
    const cycle = Math.floor(dwellSec / legPeriod)
    const inCycle = dwellSec - cycle * legPeriod

    const targetPt = (k: number): readonly [number, number] => {
      if (k <= 0) return [anchorX, anchorZ]
      const ang = hashUnit(a.seed, 520 + sIdx * 97 + k * 2) * Math.PI * 2
      const rad = Math.sqrt(hashUnit(a.seed, 521 + sIdx * 97 + k * 2)) * radius
      return [poi.x + Math.cos(ang) * rad, poi.z + Math.sin(ang) * rad]
    }
    const clampStep = (from: readonly [number, number], to: readonly [number, number]): readonly [number, number] => {
      const dx = to[0] - from[0]
      const dz = to[1] - from[1]
      const d = Math.hypot(dx, dz)
      if (d <= maxStepDist || d < 1e-6) return to
      const s = maxStepDist / d
      return [from[0] + dx * s, from[1] + dz * s]
    }
    // Walk deterministically from anchor -> bounded local steps (cycle is small, <= ~20 per stop)
    let cur = targetPt(0)
    for (let k = 1; k <= cycle; k++) {
      cur = clampStep(cur, targetPt(k))
    }
    const [x0, z0] = cur
    const [x1, z1] = clampStep(cur, targetPt(cycle + 1))
    const dist = Math.hypot(x1 - x0, z1 - z0)
    const walkDur = dist / Math.max(0.5, strollSpeed)

    if (inCycle < walkDur && dist > 0.3) {
      const u = inCycle / walkDur
      a.x = x0 + (x1 - x0) * u
      a.z = z0 + (z1 - z0) * u
      a.y = this.exteriorSurfaceY(a.x, a.z)
      a.heading = Math.atan2(x1 - x0, z1 - z0)
      a.walking = true
      a.talking = false
      a.phase = dwellSec * 6 + a.animPhase
    } else {
      a.x = x1
      a.z = z1
      a.y = this.exteriorSurfaceY(a.x, a.z)
      a.heading = Math.atan2(poi.x - x1, poi.z - z1) + (hashUnit(a.seed, 550 + cycle) - 0.5) * 1.4
      a.walking = false
      a.talking = hashU32(a.seed, 560 + cycle) % 3 === 0
    }
    a.node = poi.node
  }

  private evaluateLocalStreetStroll(
    a: Agent,
    anchorNode: number,
    dwellSec: number,
    sIdx: number,
    vBase: number,
  ) {
    const pos = this.graph.nodes
    const nb = this.graph.standingNeighbor(anchorNode, a.seed + sIdx * 19)
    if (nb < 0) {
      a.node = anchorNode
      a.x = pos[anchorNode * 3] + a.offset
      a.y = pos[anchorNode * 3 + 1]
      a.z = pos[anchorNode * 3 + 2]
      a.heading = hashUnit(a.seed, 601 + sIdx) * Math.PI * 2
      a.walking = false
      a.talking = hashU32(a.seed, 602 + sIdx) % 2 === 0
      return
    }
    const x0 = pos[anchorNode * 3], y0 = pos[anchorNode * 3 + 1], z0 = pos[anchorNode * 3 + 2]
    const x1 = pos[nb * 3], y1 = pos[nb * 3 + 1], z1 = pos[nb * 3 + 2]
    const segDist = Math.hypot(x1 - x0, z1 - z0)
    const span = Math.max(4, Math.min(30, segDist))
    const maxT = segDist > 0.1 ? span / segDist : 1
    const vStroll = vBase * 0.72
    const walkSec = Math.max(4, span / Math.max(0.5, vStroll))
    const pauseSec = 7
    const fullCycle = 2 * (walkSec + pauseSec)
    // Start smoothly at anchorNode (dwellSec = 0) with zero teleport jump from arrival commute
    const c = dwellSec % fullCycle
    const dx = (x1 - x0) / Math.max(0.01, segDist)
    const dz = (z1 - z0) / Math.max(0.01, segDist)

    let u = 0
    let dir = 1
    let walking = false
    if (c < walkSec) {
      u = (c / walkSec) * maxT
      dir = 1
      walking = true
    } else if (c < walkSec + pauseSec) {
      u = maxT
      dir = 1
      walking = false
    } else if (c < 2 * walkSec + pauseSec) {
      u = (1 - (c - walkSec - pauseSec) / walkSec) * maxT
      dir = -1
      walking = true
    } else {
      u = 0
      dir = -1
      walking = false
    }
    a.x = x0 + (x1 - x0) * u - dz * a.offset
    a.z = z0 + (z1 - z0) * u + dx * a.offset
    a.y = y0 + (y1 - y0) * u
    a.heading = Math.atan2(dx * dir, dz * dir)
    a.walking = walking
    a.talking = !walking && hashU32(a.seed, 620 + Math.floor(dwellSec / fullCycle)) % 3 === 0
    a.node = u < 0.5 ? anchorNode : nb
    if (walking) a.phase = dwellSec * 6.5 + a.animPhase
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

  private describeOutdoorStop(a: Agent, stop: DayPlanStop) {
    if (stop.activity === 'patrol') {
      this.doing(a, phrase(mark('on watch near {place}'), { place: stop.label }, { place: stop.labelShown }))
    } else if (stop.activity === 'market') {
      this.doing(a, phrase(mark('browsing stalls at {place}'), { place: stop.label }, { place: stop.labelShown }))
    } else if (stop.activity === 'work' && a.work) {
      this.doing(a, phrase(mark('at work: {occupation} outside {place}'),
        { occupation: a.work.occupation, place: stop.label },
        { occupation: t(a.work.occupation), place: stop.labelShown }))
    } else if (stop.activity === 'home') {
      this.doing(a, phrase(mark('outside {place}'), { place: stop.label }, { place: stop.labelShown }))
    } else {
      this.doing(a, phrase(mark('gathering at {place}'), { place: stop.label }, { place: stop.labelShown }))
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

  /**
   * The year shown, and the share of the era's peak population living then: people whose house doesn't
   * stand that year, or who are beyond the city's size, stay out of the picture.
   * Strictly path-independent: depends only on `Math.round(year)` and `share`, never `prevYear`.
   */
  setYear(year: number, share: number) {
    const yr = Math.round(year)
    if (yr === this.year && share === this.share && this.planYear === yr) return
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
    if (yearChanged || absentChanged) {
      this.livingWorld = null
    }
    if (yearChanged) {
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
    this.lastHour = h
    this.evalStamp++
    const nodes = this.graph.nodes
    const solveR2 = ROUTE_SOLVE_RADIUS * ROUTE_SOLVE_RADIUS
    const budget = { left: this.pathBudget }

    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i]
      if (a.absent) continue
      if (a.evalStamp === this.evalStamp && a.routeExact) continue
      // Quick proximity check using current coords or scheduled stop coords before deciding whether to spend A* budget
      const stop = a.schedule.length ? dayPlanStopAt(a.schedule, h) : undefined
      const sx = stop ? nodes[stop.node * 3] : a.x
      const sz = stop ? nodes[stop.node * 3 + 2] : a.z
      const nearCam =
        (a.x - cam.x) ** 2 + (a.z - cam.z) ** 2 <= solveR2 ||
        (sx - cam.x) ** 2 + (sz - cam.z) ** 2 <= solveR2
      const priority = i === this.selectedAgentIndex || this.heroAgents.has(i)
      this.evaluateAgentAt(a, i, h, nearCam || priority, priority ? undefined : budget)
    }
    this.draw(cam, camera)
  }

  private draw(cam: Vector3, camera?: Camera) {
    if (this.charMeshes.length) return this.drawCharacters(cam, camera)
    const up = new Vector3(0, 1, 0)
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
      visibleForProps.push(i)
      const swing = a.walking ? Math.sin(a.phase) * 0.55 : 0
      this.q.setFromAxisAngle(up, a.heading)
      pos.set(a.x, a.y, a.z)
      scl.setScalar(a.scale)
      this.m.compose(pos, this.q, scl)
      for (const [name, mesh] of this.meshes) {
        if (!this.uses(a, name)) { mesh.setMatrixAt(i, this.zero); continue }
        if (name === 'legL' || name === 'legR') {
          this.local.makeTranslation(0, 0.82, 0).multiply(this.tmp.makeRotationX(name === 'legL' ? swing : -swing))
          mesh.setMatrixAt(i, this.tmp.multiplyMatrices(this.m, this.local))
        } else if (name === 'armL' || name === 'armR') {
          const side = name === 'armL' ? 0.27 : -0.27
          const s = name === 'armL' ? -swing * 0.8 : swing * 0.8
          this.local.makeTranslation(side, 1.42, 0).multiply(this.tmp.makeRotationX(s))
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
    const patronNeedsSolve = esc ? !this.agents[esc.patronIndex]?.routeExact : false
    if (a.routeExact && !patronNeedsSolve) return
    this.evaluateAgentAt(a, i, this.lastHour, true)
  }

  /** everything about a person, for their info panel */
  agentInfo(i: number) {
    const a = this.agents[i]
    if (!a) return null
    this.ensureExactAgent(i)
    this.groundAgent(a)
    const c = this.chars[a.char]
    const lw = this.ensureLivingWorld()
    const carriedProp: CarriedPropKind = lw && !a.absent ? lw.carriedPropAt(i, this.lastHour, a.carrying) : 'none'
    return {
      index: i, role: a.role, body: a.body, charId: c?.id,
      seed: a.seed, lot: a.lot, work: a.work, carrying: a.carrying, carriedProp,
      socialCluster: a.socialCluster,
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
