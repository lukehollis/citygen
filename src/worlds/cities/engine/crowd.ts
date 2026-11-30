// The people of the city: each walks the street graph between home and the places their kind of
// person goes at that time of day, drawn as blocky low-poly figures in their role's clothes. Every
// body part is one InstancedMesh, so thousands of people cost a handful of draw calls.
import {
  BoxGeometry, BufferGeometry, Camera, Color, CylinderGeometry, DynamicDrawUsage, Frustum, Group, IcosahedronGeometry,
  InstancedBufferAttribute, InstancedMesh, Matrix4, MeshLambertMaterial, Object3D, Quaternion, Sphere, Vector3,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { crowdMesh, type AnimName, type CharacterAsset } from './characters'
import type { Flow } from './economy'
import { buildDailyPlan, dayPlanStopAt, type DayPlanStop, type PlanPlace } from './dayPlan'
import type { Places } from './places'
import type { InteriorDestination } from './interiors'
import type { RomanInteriorLibrary } from './interiorLibrary'
import { mark, t } from './i18n'
import { GOODS, phrase, seedOf, type Region } from './society'
import type { GeneratedCity } from './generate'
import { lookFor, type Carry, type Headwear, type Palette, type RoleLook } from './palette'
import { makeRng } from './rng'
import { nearestNodeFinder } from './streets'
import type { CityPlan, Culture } from './types'

const WALK_SPEED = 1.35 // m/s
const FIGURE_SCALE = 1.15 // a little larger than life, so people read from above
const UPDATE_RADIUS = 480 // people farther from the RTS camera than this are not drawn

type PartName =
  | 'legL' | 'legR' | 'armL' | 'armR' | 'bodyShort' | 'bodyLong' | 'skirt' | 'drape' | 'head' | 'hair'
  | Exclude<Headwear, 'none'> | Exclude<Carry, 'none'>

interface Agent {
  role: string
  look: RoleLook
  scale: number
  x: number; y: number; z: number
  heading: number
  path: number[] | null
  seg: number
  segT: number
  wait: number
  home: number
  node: number
  phase: number
  walking: boolean
  offset: number
  /** milling around an open place: where they're strolling to, and how many strolls are left */
  stroll: { x: number; z: number; left: number; poi: number } | null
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
}

/** the economy the crowd lives in: the supply flows, the city's places, and how people are named */
export interface Society {
  flows: Flow[]
  places: Places
  culture: Culture
  region: Region
  cityName: string
  interiors?: RomanInteriorLibrary
}

/** roles whose people work in shops and carry goods */
const WORKING_ROLES = new Set(['plebeian', 'woman', 'merchant', 'slave', 'peasant', 'worker', 'commoner', 'craftsman', 'farmer', 'citizen', 'resident', 'commuter', 'scribe'])
const CARRYING_ROLES = new Set(['plebeian', 'slave', 'peasant', 'worker', 'commoner', 'farmer', 'craftsman'])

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

  /** A* from a to b; null if they aren't connected */
  path(a: number, b: number, maxVisit = 20000): number[] | null {
    if (a === b) return [a]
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

export class Crowd {
  group = new Group()
  private graph: Graph
  private agents: Agent[] = []
  private meshes = new Map<PartName, InstancedMesh>()
  private pois: GeneratedCity['pois']
  private homes: GeneratedCity['homes']
  private gates: number[]
  private rng = makeRng(42)
  private pending: number[] = []
  private m = new Matrix4()
  private local = new Matrix4()
  private tmp = new Matrix4()
  private q = new Quaternion()
  private zero = new Matrix4().makeScale(0, 0, 0)
  private pathBudget = 30

  private chars: CharacterAsset[] = []
  private charMeshes: InstancedMesh[] = []
  private frustum = new Frustum()
  private viewProj = new Matrix4()
  private bounds = new Sphere(new Vector3(), 1.3)

  /** the year shown, and the share of the era's peak population living then */
  private year = 0
  private share = 1

  private society: Society | null = null
  private heroAgents = new Set<number>()
  private interiorKey: string | null = null
  private interiorFloor: number | null = null
  private city: GeneratedCity
  /** shops standing in the year: lot, nearest street node, what it sells */
  private shops: { lot: number; node: number; x: number; z: number; sells: string[]; label: string; labelShown: string }[] = []

  constructor(city: GeneratedCity, plan: CityPlan, pal: Palette, voxel: boolean, maxPeople = 2500, chars: CharacterAsset[] = [], people?: number, year = 0, society?: Society) {
    this.society = society ?? null
    this.city = city
    this.graph = new Graph(city.nav.nodes, city.nav.edges, city.nav.edgeLife)
    this.year = year
    this.graph.year = year
    this.pois = city.pois
    this.homes = city.homes.length ? city.homes : Array.from({ length: Math.min(500, this.graph.size) }, (_, i) => ({ node: i, from: -1e6, to: 1e6, lot: -1 }))
    this.gates = city.gates
    if (this.graph.size < 2) return

    const total = people ?? plan.population?.total ?? 20000
    const count = Math.max(200, Math.min(maxPeople, Math.round(Math.sqrt(total) * 4)))
    const roles = (plan.population?.roles?.length ? plan.population.roles : pal.defaultRoles).filter(r => r.share > 0)
    const sum = roles.reduce((s, r) => s + r.share, 0) || 1
    const rng = this.rng
    for (let i = 0; i < count; i++) {
      let pick = rng() * sum, role = roles[0].role
      for (const r of roles) { if ((pick -= r.share) <= 0) { role = r.role; break } }
      const look = lookFor(pal, role)
      this.roleOf[role] = look
      const homeRec = rng.pick(this.homes)
      const home = homeRec.node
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
      // about half the city is out in its public places, the rest on the streets near home
      const atPoi = this.pois.length && rng.chance(0.45) ? rng.pick(this.pois) : null
      const node = atPoi ? atPoi.node : rng.chance(0.6) ? home : rng.int(0, this.graph.size - 1)
      this.agents.push({
        role, look, scale: (chars.length ? 1.06 : (look.scale ?? 1) * FIGURE_SCALE) * rng.range(0.94, 1.06),
        x: this.graph.nodes[node * 3], y: this.graph.nodes[node * 3 + 1], z: this.graph.nodes[node * 3 + 2],
        heading: rng() * Math.PI * 2, path: null, seg: 0, segT: 0, wait: rng.range(0, 20), home, node,
        phase: rng() * 10, walking: false, offset: rng.range(-1.6, 1.6), hidden: false,
        char: -1, variant: rng.int(0, 3), animPhase: rng() * 10,
        homeFrom: homeRec.from, homeTo: homeRec.to, rank: rng(), absent: false,
        seed: seedOf(plan.name, city.era.id, i), lot: homeRec.lot, work: null, flow: -1, leg: 0, carrying: null, schedule: [], activity: 'out in the city', activityShown: t('out in the city'),
        stroll: atPoi && OPEN_PLACES.has(atPoi.type) ? this.strollIn(atPoi, rng.int(2, 6)) : null, goingHome: false, patrol: !!look.patrol, colors,
      })
    }

    if (society) this.assignWork(city, society, year)

    if (chars.length) {
      this.setupCharacters(chars, rng)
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

  private setupCharacters(chars: CharacterAsset[], rng: ReturnType<typeof makeRng>) {
    this.chars = chars
    const counts = new Array(chars.length).fill(0)
    for (const a of this.agents) {
      const role = a.role
      let pool = chars.map((c, i) => [c, i] as const).filter(([c]) => c.role === role)
      if (!pool.length) {
        // nobody drawn for this role: someone of the same build
        const body = role === 'child' ? 'child' : role === 'woman' ? 'female' : 'male'
        pool = chars.map((c, i) => [c, i] as const).filter(([c]) => c.body === body)
      }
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

  private hiddenFromView(a: Agent): boolean {
    if (!a.inside) return false
    const key = a.inside.lot !== undefined ? `lot:${a.inside.lot}` : `site:${a.inside.siteId ?? ''}`
    return this.interiorKey !== key || this.interiorFloor !== a.inside.floor
  }

  private arriveAtDestination(a: Agent, hour: number, node: number) {
    a.node = node
    a.path = null
    const scheduled = dayPlanStopAt(a.schedule, hour)
    if (scheduled?.interior && scheduled.node === node) {
      a.inside = scheduled.interior
      a.stroll = null
      a.x = scheduled.interior.x; a.y = scheduled.interior.y; a.z = scheduled.interior.z
      a.hidden = false
      a.wait = this.rng.range(60, 180)
      return
    }
    if (a.goingHome && node === a.home && !a.patrol) a.hidden = true
    a.wait = this.rng.range(8, 60)
    const poi = this.pois.find(p => p.node === node)
    if (poi && OPEN_PLACES.has(poi.type) && !a.goingHome) { a.stroll = this.strollIn(poi, this.rng.int(2, 6)); a.wait = 0 }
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
    for (const [agentIndex, a] of this.agents.entries()) {
      if (this.heroAgents.has(agentIndex) || this.hiddenFromView(a)) continue
      const walking = !!a.path || (!!a.stroll && a.walking)
      a.walking = false
      if (a.hidden || a.absent || (a.x - cam.x) ** 2 + (a.z - cam.z) ** 2 > r2) continue
      this.bounds.center.set(a.x, a.y + 0.9 * a.scale, a.z)
      if (camera && !this.frustum.intersectsSphere(this.bounds)) continue
      const anim: AnimName = walking ? 'Walk' : a.stroll ? (a.phase % 3 < 1 ? 'Talk' : 'Idle') : 'Idle'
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

  private strollIn(poi: GeneratedCity['pois'][number], left: number): Agent['stroll'] {
    const r = Math.max(6, poi.r * 0.75)
    const a = this.rng() * Math.PI * 2, d = Math.sqrt(this.rng()) * r
    return { x: poi.x + Math.cos(a) * d, z: poi.z + Math.sin(a) * d, left, poi: this.pois.indexOf(poi) }
  }

  /** of a few candidate places, the nearest: people don't cross the whole city for the market */
  private nearestOf(a: Agent, candidates: number[]): number {
    const nodes = this.graph.nodes
    let best = candidates[0], bd = Infinity
    for (const n of candidates) {
      const d = Math.hypot(nodes[n * 3] - a.x, nodes[n * 3 + 2] - a.z)
      if (d < bd) { bd = d; best = n }
    }
    return best
  }

  /** the way along the streets of the year shown from one node to another (for the goods map) */
  route(from: number, to: number): number[] | null {
    return this.graph.path(from, to, 60000)
  }

  get economy(): Society | null { return this.society }

  /** a new economy (the year moved on): everyone's work is given out again */
  setSociety(soc: Society, year: number) {
    if (soc === this.society) return
    this.society = soc
    this.shops = []
    for (const a of this.agents) { a.work = null; a.flow = -1; a.leg = 0; a.carrying = null }
    this.assignWork(this.city, soc, year)
  }

  /** give people their work: a shop or workshop near home, or a round carrying goods along a supply flow */
  private assignWork(city: GeneratedCity, soc: Society, year: number) {
    const rng = makeRng(seedOf(soc.cityName, city.era.id, 'work'))
    const L = city.lots
    const nearest = nearestNodeFinder(city.nav.nodes)
    for (let i = 0; i < L.trade.length; i++) {
      if (!L.trade[i]) continue
      if (year < L.f[i * 8 + 5] || year >= L.f[i * 8 + 6]) continue
      const trade = soc.places.tradeOfLot(i, year, soc.culture)
      if (!trade) continue
      const node = nearest(L.f[i * 8], L.f[i * 8 + 1], 60)
      if (node < 0) continue
      this.shops.push({ lot: i, node, x: L.f[i * 8], z: L.f[i * 8 + 1], sells: trade.sells, label: soc.places.lotLabel(i, year, soc.culture), labelShown: soc.places.lotLabelShown(i, year, soc.culture) })
    }
    // a grid of shops, to find the ones near a home
    const cell = 200
    const grid = new Map<string, number[]>()
    this.shops.forEach((sh, k) => {
      const key = `${Math.floor(sh.x / cell)},${Math.floor(sh.z / cell)}`
      const l = grid.get(key)
      if (l) l.push(k)
      else grid.set(key, [k])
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
        const kx = Math.floor(hx / cell), kz = Math.floor(hz / cell)
        const near: number[] = []
        for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) near.push(...(grid.get(`${kx + dx},${kz + dz}`) ?? []))
        if (!near.length) continue
        const sh = this.shops[near[Math.floor(rng() * near.length)]]
        const trade = soc.places.tradeOfLot(sh.lot, year, soc.culture)
        a.work = { node: sh.node, lot: sh.lot, label: sh.label, labelShown: sh.labelShown, occupation: trade?.worker ?? mark('shop worker') }
      }
    }
    this.assignDayPlans()
  }

  private assignDayPlans() {
    const culture = this.society?.culture ?? this.city.era.culture
    for (const a of this.agents) {
      const homeLabel = this.society?.places.homeLabel(a.lot, this.year, culture) ?? 'home'
      const homeLabelShown = this.society?.places.homeLabelShown(a.lot, this.year, culture) ?? t('home')
      const home: PlanPlace = { node: a.home, activity: 'home', label: homeLabel, labelShown: homeLabelShown, interior: this.society?.interiors?.lotDestination(a.lot, 'home', a.seed) }
      const hx = this.graph.nodes[a.home * 3], hz = this.graph.nodes[a.home * 3 + 2]
      const shopping = this.shops
        .filter(sh => Math.hypot(sh.x - hx, sh.z - hz) < 900)
        .sort((p, q) => Math.hypot(p.x - hx, p.z - hz) - Math.hypot(q.x - hx, q.z - hz))
        .slice(0, 8)
        .map(sh => ({ node: sh.node, activity: 'market' as const, label: sh.label, labelShown: sh.labelShown }))
      const leisure = this.pois
        .filter(p => this.year >= p.from && this.year < p.to)
        .sort((p, q) => Math.hypot(p.x - hx, p.z - hz) - Math.hypot(q.x - hx, q.z - hz))
        .slice(0, 8)
        .map(p => ({ node: p.node, activity: 'leisure' as const, label: p.name, labelShown: p.name, interior: this.society?.interiors?.siteDestination(p.id, a.seed) }))
      const patrol = a.patrol ? this.gates.map(node => ({ node, activity: 'patrol' as const, label: 'the city gate on watch', labelShown: t('the city gate on watch') })) : undefined
      const work = a.work ? { node: a.work.node, activity: a.patrol ? 'patrol' as const : 'work' as const, label: a.work.label, labelShown: a.work.labelShown, interior: this.society?.interiors?.lotDestination(a.work.lot, 'work', a.seed) } : undefined
      const flow = a.flow >= 0 ? this.society?.flows[a.flow] : undefined
      const nightWork = flow ? flow.hours[0] > flow.hours[1] : a.patrol && a.seed % 3 !== 0
      a.schedule = buildDailyPlan({ seed: seedOf(a.seed, 'individual-day', this.city.era.id), home, work, shopping, leisure, patrol, nightWork })
    }
  }

  private doing(a: Agent, p: { en: string; shown: string }) {
    a.activity = p.en
    a.activityShown = p.shown
  }

  /** where this person heads next, given the hour */
  private pickDestination(a: Agent, hour: number): number {
    a.inside = undefined
    const rng = this.rng
    const night = hour < 5.5 || hour >= 21.5
    const soc = this.society
    // carriers work their flow in its hours: to the source, then laden to a shop it supplies
    if (soc && a.flow >= 0) {
      const f = soc.flows[a.flow]
      const inHours = f.hours[0] < f.hours[1] ? hour >= f.hours[0] && hour < f.hours[1] : hour >= f.hours[0] || hour < f.hours[1]
      if (inHours) {
        if (a.leg === 0 && a.node === f.from.node) {
          // loaded at the source: off to a shop it supplies
          a.carrying = f.good
          a.leg = 1
          const lot = f.to.lots.length ? f.to.lots[Math.floor(rng() * f.to.lots.length)] : -1
          const dest = lot >= 0 ? this.shops.find(s => s.lot === lot)?.node ?? f.to.node : f.to.node
          const good = GOODS[f.good]?.label ?? f.good
          this.doing(a, phrase(mark('carrying {goods} from {from} to {to}'),
            { goods: good, from: f.from.name, to: lot >= 0 ? soc.places.lotLabel(lot, this.year, soc.culture) : f.to.name },
            { goods: t(good), from: f.from.nameShown, to: lot >= 0 ? soc.places.lotLabelShown(lot, this.year, soc.culture) : f.to.nameShown }))
          return dest
        }
        // delivered (or not yet started): back to the source for the next load
        a.carrying = null
        a.leg = 0
        const good = GOODS[f.good]?.label ?? f.good
        this.doing(a, phrase(mark('going to {place} for another load of {goods}'), { place: f.from.name, goods: good }, { place: f.from.nameShown, goods: t(good) }))
        return f.from.node
      }
      a.carrying = null
    }
    const scheduled = dayPlanStopAt(a.schedule, hour)
    if (scheduled) {
      a.goingHome = scheduled.activity === 'home'
      if (scheduled.activity === 'home') {
        this.doing(a, phrase(night ? mark('going home for the night') : mark('going home')))
      } else if (scheduled.activity === 'work' || scheduled.activity === 'patrol') {
        this.doing(a, a.node === scheduled.node && a.work
          ? phrase(mark('at work: {occupation} at {place}'), { occupation: a.work.occupation, place: scheduled.label }, { occupation: t(a.work.occupation), place: scheduled.labelShown })
          : phrase(scheduled.activity === 'patrol' ? mark('going on watch at {place}') : mark('going to work at {place}'), { place: scheduled.label }, { place: scheduled.labelShown }))
      } else {
        this.doing(a, phrase(mark('going to the {place}'), { place: scheduled.label }, { place: scheduled.labelShown }))
      }
      return scheduled.node
    }
    if (night && !a.patrol) { a.goingHome = true; this.doing(a, phrase(mark('going home for the night'))); return a.home }
    // shopkeepers and workers keep to their shop or workshop through the working day
    if (soc && a.work && a.flow < 0 && hour >= 7 && hour < 19) {
      if (a.node !== a.work.node || rng.chance(0.7)) {
        this.doing(a, a.node === a.work.node
          ? phrase(mark('at work: {occupation} at {place}'), { occupation: a.work.occupation, place: a.work.label }, { occupation: t(a.work.occupation), place: a.work.labelShown })
          : phrase(mark('going to work at {place}'), { place: a.work.label }, { place: a.work.labelShown }))
        return a.work.node
      }
    }
    // the morning's shopping: bread, vegetables, oil
    if (soc && this.shops.length && hour >= 6 && hour < 12 && rng.chance(0.25)) {
      const want = rng.pick(['bread', 'produce', 'oil', 'wine', 'meat', 'fish', 'goods', 'coffee'])
      const near = this.shops.filter(s => s.sells.includes(want) && Math.abs(s.x - a.x) < 500 && Math.abs(s.z - a.z) < 500)
      if (near.length) {
        const sh = rng.pick(near)
        const good = GOODS[want]?.label ?? want
        this.doing(a, phrase(mark('going to buy {goods} at {place}'), { goods: good, place: sh.label }, { goods: t(good), place: sh.labelShown }))
        return sh.node
      }
    }
    if (a.patrol && this.gates.length && rng.chance(0.5)) return rng.pick(this.gates)
    const haunts = a.look.haunts ?? []
    // mornings at work and the market, afternoons at the baths and shows, evenings home
    if (hour > 19 && rng.chance(0.6)) { a.goingHome = true; this.doing(a, phrase(mark('going home'))); return a.home }
    const y = this.year
    const open = this.pois.filter(p => y >= p.from && y < p.to)
    const wanted = haunts.length && rng.chance(0.75) ? open.filter(p => haunts.includes(p.type)) : []
    if (wanted.length) {
      const choice = [rng.pick(wanted), rng.pick(wanted), rng.pick(wanted)]
      const node = this.nearestOf(a, choice.map(p => p.node))
      const poi = choice.find(p => p.node === node)
      this.doing(a, poi ? phrase(mark('going to the {place}'), { place: poi.name }) : phrase(mark('out in the city')))
      return node
    }
    if (rng.chance(0.3) && open.length) {
      const poi = rng.pick(open)
      this.doing(a, phrase(mark('going to the {place}'), { place: poi.name }))
      return poi.node
    }
    const homes = this.homes.filter(h => y >= h.from && y < h.to)
    if (rng.chance(0.5) && homes.length) { this.doing(a, phrase(mark('visiting friends'))); return rng.pick(homes).node }
    this.doing(a, phrase(mark('out walking')))
    return rng.int(0, this.graph.size - 1)
  }

  /**
   * The year shown, and the share of the era's peak population living then: people whose house doesn't
   * stand that year, or who are beyond the city's size, stay out of the picture
   */
  setYear(year: number, share: number) {
    if (year === this.year && share === this.share) return
    // a big jump in time sends everyone on fresh routes over the streets of the new year
    const changedStreets = Math.abs(year - this.graph.year) > 30
    this.year = year
    this.share = share
    this.graph.year = year
    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i]
      const absent = year < a.homeFrom || year >= a.homeTo || a.rank > share
      if (absent && !a.absent) { a.path = null; a.stroll = null }
      if (!absent && a.absent) { a.wait = this.rng.range(0, 6); if (!this.pending.includes(i)) this.pending.push(i) }
      a.absent = absent
      // a path over a street that is gone is dropped
      if (changedStreets && a.path && !absent) { a.path = null; a.wait = this.rng.range(0, 3); if (!this.pending.includes(i)) this.pending.push(i) }
    }
  }

  update(dt: number, hour: number, cam: Vector3, camera?: Camera) {
    if (!this.agents.length) return
    dt = Math.min(dt, 0.1)
    const nodes = this.graph.nodes
    let budget = this.pathBudget
    // routes are found a few per frame, so a crowd setting off at once doesn't stall a frame
    while (budget-- > 0 && this.pending.length) {
      const i = this.pending.shift()!
      const a = this.agents[i]
      const dest = this.pickDestination(a, hour)
      a.path = this.graph.path(a.node, dest)
      a.seg = 0; a.segT = 0
      if (a.path?.length === 1) this.arriveAtDestination(a, hour, a.path[0])
      else if (!a.path || a.path.length < 2) { a.path = null; a.wait = this.rng.range(5, 30) }
    }
    const night = hour < 5.5 || hour >= 21.5
    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i]
      if (a.hidden) {
        // back out in the morning
        if (!night && this.rng.chance(dt * 0.02)) { a.hidden = false; a.goingHome = false; this.pending.push(i) }
        continue
      }
      if (a.inside) {
        a.wait -= dt
        if (a.wait <= 0 && !this.pending.includes(i)) {
          a.wait = 1e9
          this.pending.push(i)
        }
        continue
      }
      a.y = a.stroll ? this.graph.nodes[a.node * 3 + 1] : a.y
      if (a.stroll) {
        const dx = a.stroll.x - a.x, dz = a.stroll.z - a.z, d = Math.hypot(dx, dz)
        if (d < 0.5) {
          a.wait -= dt
          if (a.wait <= 0) {
            const poi = this.pois[a.stroll.poi]
            a.stroll = a.stroll.left > 0 && poi ? this.strollIn(poi, a.stroll.left - 1) : null
            a.wait = this.rng.range(2, 25)
            if (!a.stroll) {
              // walk back to the street before heading on
              a.path = [a.node, a.node]; a.seg = 0; a.segT = 0
              a.x = nodes[a.node * 3]; a.z = nodes[a.node * 3 + 2]
            }
          }
        } else {
          const step = Math.min(d, WALK_SPEED * 0.7 * dt)
          a.x += (dx / d) * step; a.z += (dz / d) * step
          a.heading = Math.atan2(dx, dz)
          a.phase += dt * 6
          a.walking = true
        }
        continue
      }
      if (!a.path) {
        a.wait -= dt
        if (a.wait <= 0 && !this.pending.includes(i)) { a.wait = 1e9; this.pending.push(i) }
        continue
      }
      // walk along the path
      let move = WALK_SPEED * dt * (a.look.scale && a.look.scale < 1 ? 1.15 : 1)
      while (move > 0 && a.path) {
        const p0 = a.path[a.seg], p1 = a.path[a.seg + 1]
        if (p1 === undefined) {
          this.arriveAtDestination(a, hour, p0)
          break
        }
        const x0 = nodes[p0 * 3], z0 = nodes[p0 * 3 + 2], x1 = nodes[p1 * 3], z1 = nodes[p1 * 3 + 2]
        const L = Math.hypot(x1 - x0, z1 - z0) || 0.01
        const left = (1 - a.segT) * L
        if (move >= left) { move -= left; a.seg++; a.segT = 0; continue }
        a.segT += move / L
        move = 0
        const t = a.segT
        const dx = (x1 - x0) / L, dz = (z1 - z0) / L
        a.x = x0 + (x1 - x0) * t - dz * a.offset
        a.z = z0 + (z1 - z0) * t + dx * a.offset
        a.y = nodes[p0 * 3 + 1] + (nodes[p1 * 3 + 1] - nodes[p0 * 3 + 1]) * t
        const want = Math.atan2(dx, dz)
        let d = want - a.heading
        while (d > Math.PI) d -= Math.PI * 2
        while (d < -Math.PI) d += Math.PI * 2
        a.heading += d * Math.min(1, dt * 8)
        a.phase += dt * 7.5
      }
    }
    this.draw(cam, camera)
  }

  private draw(cam: Vector3, camera?: Camera) {
    if (this.charMeshes.length) return this.drawCharacters(cam, camera)
    const up = new Vector3(0, 1, 0)
    const pos = new Vector3(), scl = new Vector3()
    const r2 = UPDATE_RADIUS * UPDATE_RADIUS
    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i]
      const far = (a.x - cam.x) ** 2 + (a.z - cam.z) ** 2 > r2
      if (this.heroAgents.has(i) || this.hiddenFromView(a) || a.hidden || a.absent || far) {
        for (const mesh of this.meshes.values()) mesh.setMatrixAt(i, this.zero)
        continue
      }
      const walking = !!a.path || (!!a.stroll && a.walking)
      a.walking = false
      const swing = walking ? Math.sin(a.phase) * 0.55 : 0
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
      if (a.hidden || a.absent || a.role === 'child' || exclude?.has(i)) return
      const d = (a.x - x) ** 2 + (a.z - z) ** 2
      if (d < bd) { bd = d; best = i }
    })
    return best
  }

  /** everything about a person, for their info panel */
  agentInfo(i: number) {
    const a = this.agents[i]
    if (!a) return null
    const c = this.chars[a.char]
    return {
      index: i, role: a.role, body: c?.body ?? (a.role === 'child' ? 'child' : a.role === 'woman' ? 'female' : 'male'), charId: c?.id,
      seed: a.seed, lot: a.lot, work: a.work, carrying: a.carrying, activity: a.activity, activityShown: a.activityShown, x: a.x, y: a.y, z: a.z,
      schedule: a.schedule.map(stop => ({ ...stop })),
      heading: a.heading,
      active: !a.hidden && !a.absent && !this.hiddenFromView(a),
      walking: a.walking || !!a.path,
      inside: a.inside,
      flow: a.flow >= 0 && this.society ? this.society.flows[a.flow] : null,
    }
  }

  /** where a person is now (for following them with the camera) */
  position(i: number): Vector3 | null {
    const a = this.agents[i]
    return a ? new Vector3(a.x, a.y, a.z) : null
  }

  /** how many people are out in the streets right now */
  visibleCount(): number {
    let n = 0
    for (const a of this.agents) if (!a.hidden && !a.absent) n++
    return n
  }

  dispose() {
    for (const mesh of this.charMeshes) { mesh.geometry.dispose(); (mesh.material as MeshLambertMaterial).dispose() }
    for (const mesh of this.meshes.values()) mesh.geometry.dispose()
    this.meshes.clear()
    this.group.clear()
  }
}

export type { Object3D }
