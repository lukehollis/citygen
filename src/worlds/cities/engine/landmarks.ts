// Landmarks, built from an architectural kit in the low-poly Ancient Empire manner: podiums and stepped
// bases, colonnades of the right order (painted at the foot where that was the custom), entablatures and
// pediments, low tiled roofs, arcaded tiers drawn round ellipses, vaults and domes on drums, campaniles,
// Gothic buttresses and spires, minarets, crenellated towers. Each type is drawn from its size, order,
// columns, levels, towers, dome, material and culture, so the same plan field draws a Doric temple in
// Athens, a Corinthian one in Rome, a basilica-church in the Middle Ages and a domed one in the Baroque.
//
// Local frame: u along the landmark's length, v across it. Deep buildings (temples, churches, theaters)
// face +u; wide-front buildings (arches, gates, stoas, palaces) face +v.
import { tinyGladeArtDB } from '@/art-db/registry'
import type { V2 } from './geo'
import { rotate } from './geo'
import type { Palette } from './palette'
import { makeRng, type Rng } from './rng'
import { MASONRY, PAVING, ROOF, shade, SURF, type Solid, type Surface } from './solids'
import type { Culture, Landmark, LandmarkType, Material, Order } from './types'

export interface Placed {
  c: V2
  L: number
  W: number
  H: number
  rot: number
  y: number
  color?: string
  /** a harbour's longest jetty: a fraction of the open water in front of its quay, so a river port's jetties never
   * reach across the river (set where the harbour is placed, generate.ts) */
  jetty?: number
}

// typical [length, width, height] in meters
export const DEFAULT_SIZE: Record<LandmarkType, [number, number, number]> = {
  round_temple: [20, 20, 16], odeon: [70, 60, 20], hippodrome: [450, 120, 15], agora: [160, 120, 0], gymnasium: [120, 90, 10],
  domus: [40, 25, 8], insula: [30, 22, 18], fountain: [6, 6, 3], nymphaeum: [30, 10, 12], shrine: [4, 3, 4], altar: [6, 4, 2],
  synagogue: [30, 20, 14], monastery: [90, 70, 18], portico: [80, 12, 9], dock: [120, 20, 2], school: [40, 30, 12],
  barracks: [120, 80, 10], granary: [40, 30, 10], mill: [12, 12, 14], well: [3, 3, 1.5], town_hall: [50, 30, 22],
  temple: [36, 20, 18], amphitheater: [188, 156, 48], circus: [600, 140, 20], theater: [150, 110, 30],
  stadium: [200, 40, 10], forum: [120, 80, 0], plaza: [90, 70, 0], basilica: [100, 45, 25], baths: [220, 180, 30],
  palace: [160, 120, 22], aqueduct: [0, 6, 22], bridge: [0, 10, 12], triumphal_arch: [25, 12, 21], column: [6, 6, 38],
  obelisk: [3, 3, 25], statue: [4, 4, 8], pyramid: [230, 230, 146], step_pyramid: [60, 60, 30], ziggurat: [64, 46, 30],
  church: [60, 24, 22], cathedral: [130, 45, 40], mosque: [80, 70, 25], pagoda: [16, 16, 45], tower: [12, 12, 40],
  castle: [120, 90, 25], fortress: [200, 160, 15], gate: [24, 14, 18], lighthouse: [30, 30, 100], market: [80, 60, 6],
  warehouse: [90, 60, 12], harbor: [180, 80, 3], tomb: [24, 24, 12], mausoleum: [87, 87, 42], stoa: [115, 20, 10],
  library: [40, 30, 16], skyscraper: [40, 40, 180], station: [150, 70, 25], arena: [180, 140, 35], monument: [10, 10, 12],
  building: [30, 20, 15], villa: [120, 80, 14], house: [20, 14, 10], hut: [6, 5, 4], ruins: [40, 30, 5],
  colonnade: [60, 6, 12], stairs: [40, 25, 0], museum: [80, 50, 20], hospital: [120, 70, 18], university: [140, 90, 20],
  factory: [90, 40, 14], mole: [0, 14, 2],
}

/** Landmarks whose main façade is a long side: their length runs across the way they face */
export const WIDE_FRONT = new Set<LandmarkType>([
  'triumphal_arch', 'gate', 'stoa', 'portico', 'colonnade', 'palace', 'villa', 'nymphaeum', 'market', 'warehouse',
  'town_hall', 'museum', 'station', 'hospital', 'university', 'school', 'basilica',
])

const MATERIAL_COLOR: Record<Material, string> = {
  marble: '#f3efe7', travertine: '#e8dfcb', limestone: '#e4d9c1', tufa: '#cfbd92', brick: '#c07a58', concrete: '#cfc8b8',
  mudbrick: '#cfae7e', granite: '#a8a29a', sandstone: '#dcbf8f', wood: '#8a6a4a', plaster: '#f1e9dc', glass: '#9cb6c8',
  steel: '#8c939b',
}

const TILES: Surface = { k: SURF.roof, s: ROOF.terracotta, a: 0.5 }
const LEAD: Surface = { k: SURF.roof, s: ROOF.metal, a: 1 }
const SLATE: Surface = { k: SURF.roof, s: ROOF.slate, a: 0.4 }
const ASHLAR: Surface = { k: SURF.masonry, s: MASONRY.ashlar, a: 0.6, b: 1.3 }
const BIG_ASHLAR: Surface = { k: SURF.masonry, s: MASONRY.ashlar, a: 0.9, b: 1.8 }
const BRICK: Surface = { k: SURF.masonry, s: MASONRY.brick, a: 0.18, b: 0.45 }
const MARBLE_FLOOR: Surface = { k: SURF.paving, s: PAVING.marble, a: 1.2 }
const LEAD_GREY = '#8d949b'
const BRONZE = '#8a6a3a'
const GILT = '#c9a23a'
const WATER = '#5f9fb5'
const SAND = '#e3d2a4'

function orderFor(lm: Landmark | undefined, culture: string): Order {
  if (lm?.order) return lm.order
  if (culture === 'greek') return 'doric'
  if (culture === 'egyptian') return 'egyptian'
  if (culture === 'roman' || culture === 'byzantine' || culture === 'renaissance' || culture === 'early_modern' || culture === 'industrial') return 'corinthian'
  return 'tuscan'
}
const colOrder = (o: Order): 'doric' | 'ionic' | 'corinthian' | 'tuscan' | 'egyptian' | 'plain' =>
  o === 'composite' ? 'corinthian' : o === 'none' ? 'plain' : o

/** The kit: solids placed in a landmark's own frame */
class Kit {
  out: Solid[] = []
  constructor(public p: Placed) {}
  at(u: number, v: number): V2 {
    const q = rotate([u, v], this.p.rot)
    return [this.p.c[0] + q[0], this.p.c[1] + q[1]]
  }
  push(s: Solid) { this.out.push(s); return s }
  box(u: number, v: number, y: number, w: number, d: number, h: number, c: string, surf?: Surface, top?: Surface, turn = 0) {
    const [x, z] = this.at(u, v)
    return this.push({ t: 'box', x, y, z, w, d, h, rot: this.p.rot + turn, c, surf, top })
  }
  frustum(u: number, v: number, y: number, w: number, d: number, h: number, w2: number, d2: number, c: string, surf?: Surface) {
    const [x, z] = this.at(u, v)
    return this.push({ t: 'frustum', x, y, z, w, d, h, w2, d2, rot: this.p.rot, c, surf })
  }
  cyl(u: number, v: number, y: number, r: number, h: number, c: string, seg = 12, r2?: number, surf?: Surface) {
    const [x, z] = this.at(u, v)
    return this.push({ t: 'cyl', x, y, z, r, h, r2, seg, c, surf })
  }
  col(u: number, v: number, y: number, r: number, h: number, order: Order, c: string, paint?: string) {
    const [x, z] = this.at(u, v)
    return this.push({ t: 'column', x, y, z, r, h, order: colOrder(order), c, paint })
  }
  /** a row of columns from (u0,v0) to (u1,v1) */
  row(u0: number, v0: number, u1: number, v1: number, n: number, y: number, h: number, r: number, order: Order, c: string, paint?: string) {
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0.5 : i / (n - 1)
      this.col(u0 + (u1 - u0) * t, v0 + (v1 - v0) * t, y, r, h, order, c, paint)
    }
  }
  gable(u: number, v: number, y: number, w: number, d: number, h: number, c: string, surf = TILES, c2?: string, turn = 0) {
    const [x, z] = this.at(u, v)
    return this.push({ t: 'gable', x, y, z, w, d, h, rot: this.p.rot + turn, c, surf, c2, top: { k: SURF.plain } })
  }
  hip(u: number, v: number, y: number, w: number, d: number, h: number, c: string, surf = TILES, turn = 0) {
    const [x, z] = this.at(u, v)
    return this.push({ t: 'hip', x, y, z, w, d, h, rot: this.p.rot + turn, c, surf })
  }
  pyr(u: number, v: number, y: number, w: number, d: number, h: number, c: string, surf?: Surface) {
    const [x, z] = this.at(u, v)
    return this.push({ t: 'pyr', x, y, z, w, d, h, rot: this.p.rot, c, surf })
  }
  dome(u: number, v: number, y: number, r: number, h: number, c: string, seg = 18, surf?: Surface) {
    const [x, z] = this.at(u, v)
    return this.push({ t: 'dome', x, y, z, r, h, seg, c, surf })
  }
  vault(u: number, v: number, y: number, w: number, d: number, h: number, c: string, turn = 0, surf?: Surface) {
    const [x, z] = this.at(u, v)
    return this.push({ t: 'vault', x, y, z, w, d, h, rot: this.p.rot + turn, seg: 8, c, surf })
  }
  arcade(u: number, v: number, y: number, w: number, d: number, h: number, n: number, aw: number, ah: number, c: string, turn = 0, surf?: Surface) {
    const [x, z] = this.at(u, v)
    return this.push({ t: 'arcade', x, y, z, w, d, h, n, aw, ah, rot: this.p.rot + turn, c, surf })
  }
  ring(y: number, rx: number, rz: number, th: number, h: number, c: string, a0?: number, a1?: number, seg = 48, surf?: Surface, cu = 0, cv = 0) {
    const [x, z] = this.at(cu, cv)
    return this.push({ t: 'ring', x, y, z, rx, rz, th, h, rot: this.p.rot, seg, a0, a1, c, surf })
  }
  /** steps rising toward +u (dir 1) or -u (dir -1), from y to y + h, starting at u0 */
  steps(u0: number, v: number, y: number, w: number, depth: number, h: number, n: number, c: string, dir = 1, across = false) {
    for (let i = 0; i < n; i++) {
      const sh = (h * (i + 1)) / n
      const run = depth * (1 - i / n)
      const u = u0 + dir * (depth - run / 2 - (depth * i) / n / 2) * 0 + dir * (run / 2)
      if (across) this.box(v, u, y, w, run, sh, c, undefined, { k: SURF.paving, s: PAVING.marble, a: 0.8 })
      else this.box(u, v, y, run, w, sh, c, undefined, { k: SURF.paving, s: PAVING.marble, a: 0.8 })
    }
  }
  /** an elliptical wall of arches, one arch per bay, tangent to the ellipse (amphitheaters, theaters) */
  ellipseArcade(y: number, rx: number, rz: number, h: number, bays: number, d: number, c: string, a0 = 0, a1 = Math.PI * 2, archW = 0.62, archH = 0.55, pilaster?: { r: number; order: Order; c: string }, surf?: Surface) {
    const span = a1 - a0
    const pt = (a: number): V2 => [Math.cos(a) * rx, Math.sin(a) * rz]
    for (let i = 0; i < bays; i++) {
      const t0 = a0 + (span * i) / bays, t1 = a0 + (span * (i + 1)) / bays
      const p0 = pt(t0), p1 = pt(t1)
      const mid: V2 = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2]
      const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1])
      const ang = Math.atan2(p1[1] - p0[1], p1[0] - p0[0])
      this.arcade(mid[0], mid[1], y, len + 0.05, d, h, 1, len * archW, h * archH, c, ang, surf)
      if (pilaster) this.col(p0[0] * 1.012, p0[1] * 1.012, y + h * 0.04, pilaster.r, h * 0.9, pilaster.order, pilaster.c)
    }
  }
  /** a statue on a pedestal: a sculpted standing figure or classical equestrian rider */
  statue(u: number, v: number, y: number, h: number, c = BRONZE, mounted = false, pedestal = true) {
    let base = y
    if (pedestal) {
      this.box(u, v, y, h * 0.54, h * 0.54, h * 0.14, '#e5dfd2', ASHLAR).detail = true
      this.box(u, v, y + h * 0.14, h * 0.46, h * 0.46, h * 0.35, '#ece6da', ASHLAR).detail = true
      this.box(u, v, y + h * 0.49, h * 0.54, h * 0.54, h * 0.07, '#f1ece2', ASHLAR).detail = true
      base = y + h * 0.56
    }
    const accent = shade(c, 1.08), dark = shade(c, 0.86)
    if (mounted) {
      this.box(u, v, base, h * 0.54, h * 0.2, h * 0.035, dark).detail = true
      const b0 = base + h * 0.03
      this.box(u, v, b0 + h * 0.24, h * 0.44, h * 0.17, h * 0.18, c).detail = true
      this.dome(u + h * 0.16, v, b0 + h * 0.24, h * 0.11, h * 0.19, accent, 8).detail = true
      this.dome(u - h * 0.16, v, b0 + h * 0.24, h * 0.11, h * 0.18, c, 8).detail = true
      this.cyl(u - h * 0.19, v - h * 0.055, b0, h * 0.026, h * 0.27, dark, 7, h * 0.035).detail = true
      this.cyl(u - h * 0.19, v + h * 0.055, b0, h * 0.026, h * 0.27, dark, 7, h * 0.035).detail = true
      this.cyl(u + h * 0.19, v - h * 0.055, b0, h * 0.025, h * 0.27, dark, 7, h * 0.034).detail = true
      this.cyl(u + h * 0.21, v + h * 0.055, b0 + h * 0.14, h * 0.028, h * 0.14, c, 7, h * 0.033).detail = true
      this.box(u + h * 0.27, v + h * 0.055, b0 + h * 0.13, h * 0.12, h * 0.045, h * 0.045, dark).detail = true
      this.cyl(u - h * 0.26, v, b0 + h * 0.11, h * 0.03, h * 0.24, dark, 7, h * 0.018).detail = true
      this.frustum(u + h * 0.23, v, b0 + h * 0.34, h * 0.13, h * 0.1, h * 0.19, h * 0.085, h * 0.07, c).detail = true
      this.box(u + h * 0.29, v, b0 + h * 0.47, h * 0.14, h * 0.075, h * 0.08, accent).detail = true
      this.cyl(u, v, b0 + h * 0.42, h * 0.072, h * 0.29, accent, 8, h * 0.086).detail = true
      this.dome(u + h * 0.01, v, b0 + h * 0.71, h * 0.058, h * 0.095, accent, 8).detail = true
    } else {
      this.cyl(u, v, base, h * 0.125, h * 0.6, c, 8, h * 0.095).detail = true
      this.box(u - h * 0.02, v, base + h * 0.38, h * 0.2, h * 0.13, h * 0.22, accent).detail = true
      this.dome(u, v, base + h * 0.6, h * 0.068, h * 0.125, accent, 8).detail = true
      this.box(u + h * 0.09, v, base + h * 0.45, h * 0.13, h * 0.055, h * 0.06, c).detail = true
    }
  }
  /** merlons along a wall top from (u0,v0) to (u1,v1) */
  merlons(u0: number, v0: number, u1: number, v1: number, y: number, t: number, c: string, size = 1.2) {
    const len = Math.hypot(u1 - u0, v1 - v0)
    const n = Math.max(1, Math.floor(len / (size * 2)))
    const ang = Math.atan2(v1 - v0, u1 - u0)
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n
      this.box(u0 + (u1 - u0) * k, v0 + (v1 - v0) * k, y, size, t, size * 1.1, c, undefined, undefined, ang).detail = true
    }
  }
}

export interface LandmarkLook {
  pal: Palette
  culture: string
  lm?: Landmark
}

/** Footprint polygon of a placed landmark (for keeping houses and streets off it) */
export function footprintOf(p: Placed, margin = 0): V2[] {
  return ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as V2[]).map(([u, v]) => {
    const q = rotate([u * (p.L / 2 + margin), v * (p.W / 2 + margin)], p.rot)
    return [p.c[0] + q[0], p.c[1] + q[1]] as V2
  })
}

export function generateLandmark(type: LandmarkType, p: Placed, pal: Palette, culture: string, lm?: Landmark): Solid[] {
  const custom = tinyGladeArtDB.buildLandmark(type, p, pal, culture as Culture, lm)
  if (custom && custom.length > 0) return custom
  const k = new Kit(p)
  const rng = makeRng(Math.round(p.c[0] * 13 + p.c[1] * 7 + p.L))
  const mat = lm?.material ? MATERIAL_COLOR[lm.material] : undefined
  const marble = p.color ?? mat ?? pal.marble
  const stone = p.color ?? mat ?? pal.stone
  const roof = culture === 'medieval' || culture === 'renaissance' || culture === 'early_modern' ? pal.roofs[0] : '#c27a52'
  const order = orderFor(lm, culture)
  const look = { k, p, rng, pal, culture, lm, marble, stone, roof, order }
  switch (type) {
    case 'temple': return temple(look)
    case 'round_temple': return roundTemple(look)
    case 'amphitheater': case 'arena': return culture === 'modern' || culture === 'future' ? modernStadium(look) : amphitheater(look)
    case 'circus': case 'hippodrome': return circus(look, true)
    case 'stadium': return culture === 'modern' || culture === 'future' || culture === 'industrial' ? modernStadium(look) : circus(look, false)
    case 'theater': case 'odeon': return theater(look, type === 'odeon')
    case 'forum': case 'agora': case 'plaza': return forum(look, type)
    case 'market': return market(look)
    case 'basilica': return lm?.style && /church|christian|romanesque|gothic|baroque|renaissance/i.test(lm.style) ? church(look, false) : basilica(look)
    case 'library': case 'school': case 'town_hall': case 'museum': case 'hospital': case 'university':
      return civic(look, type)
    case 'baths': return baths(look)
    case 'palace': case 'villa': return palace(look, type === 'villa')
    case 'domus': case 'house': return domus(look)
    case 'insula': return insula(look)
    case 'triumphal_arch': return arch(look)
    case 'gate': return gate(look)
    case 'column': return honoraryColumn(look)
    case 'obelisk': return obelisk(look)
    case 'statue':
      k.statue(0, 0, p.y, Math.max(3, p.H), lm?.material === 'marble' ? marble : BRONZE, /equestri|rider|horse/i.test(lm?.name ?? ''))
      return k.out
    case 'monument':
      return monument(look)
    case 'fountain': case 'nymphaeum': return fountain(look, type === 'nymphaeum')
    case 'shrine': case 'altar': return altar(look, type === 'shrine')
    case 'tomb': case 'mausoleum': return mausoleum(look, type === 'tomb')
    case 'pyramid': k.pyr(0, 0, p.y, p.L, p.W, p.H, p.color ?? mat ?? '#e2cf9e', BIG_ASHLAR); return k.out
    case 'step_pyramid': case 'ziggurat': return stepPyramid(look, type === 'ziggurat')
    case 'church': return church(look, false)
    case 'cathedral': return church(look, true)
    case 'monastery': return monastery(look)
    case 'mosque': return mosque(look)
    case 'synagogue': return synagogue(look)
    case 'pagoda': return pagoda(look)
    case 'tower': return tower(look)
    case 'lighthouse': return lighthouse(look)
    case 'castle': case 'fortress': case 'barracks': return castle(look, type)
    case 'stoa': case 'portico': case 'colonnade': return stoa(look, type)
    case 'warehouse': case 'granary': return warehouse(look)
    case 'harbor': case 'dock': return harbor(look)
    case 'gymnasium': return gymnasium(look)
    case 'station': return station(look)
    case 'factory': case 'mill': return factory(look, type === 'mill')
    case 'skyscraper': return skyscraper(look)
    case 'well': k.ring(p.y, 1.4, 1.4, 0.4, 1, stone, undefined, undefined, 12); k.box(-1.3, 0, p.y, 0.2, 0.2, 2.6, '#7a5a3e'); k.box(1.3, 0, p.y, 0.2, 0.2, 2.6, '#7a5a3e'); k.box(0, 0, p.y + 2.5, 3, 0.2, 0.2, '#7a5a3e'); return k.out
    case 'hut': k.cyl(0, 0, p.y, Math.min(p.L, p.W) / 2, Math.max(1.6, p.H * 0.45), '#8a6a4a', 9); k.cyl(0, 0, p.y + Math.max(1.5, p.H * 0.42), Math.min(p.L, p.W) / 2 * 1.2, Math.max(2, p.H * 0.6), '#b39b62', 9, 0, { k: SURF.roof, s: ROOF.thatch, a: 0.4 }); return k.out
    case 'ruins': return ruinField(look)
    case 'stairs': return stairs(look)
    case 'aqueduct': case 'bridge': case 'mole': return k.out // drawn along their paths, see generateLinear
    case 'building': default: return civic(look, 'building')
  }
}

type Look = {
  k: Kit; p: Placed; rng: Rng; pal: Palette; culture: string; lm?: Landmark
  marble: string; stone: string; roof: string; order: Order
}

// --- temples ----------------------------------------------------------------------------------------

/** an entablature (architrave, frieze, cornice) and a pediment with its tiled roof, ridge beam and acroteria, over a box of L x W */
function roofWithPediment(k: Kit, u: number, v: number, y: number, L: number, W: number, entH: number, marble: string, roof: string, pitch = 0.16) {
  const roofH = W * pitch
  k.box(u, v, y, L, W, entH * 0.48, marble, BIG_ASHLAR)
  k.box(u, v, y + entH * 0.48, L + 0.15, W + 0.15, entH * 0.3, shade(marble, 0.92))
  k.box(u, v, y + entH * 0.78, L + 0.9, W + 0.9, entH * 0.22, shade(marble, 1.03))
  k.gable(u, v, y + entH, L + 1.2, W + 1.2, roofH, roof, TILES, marble)
  // terracotta/marble ridge beam along the crest
  k.box(u, v, y + entH + roofH - 0.15, L + 1.3, 0.5, 0.32, shade(roof, 0.85)).detail = true
  // sculpted tympanum relief block & corner acroteria on the front and back pediments
  for (const su of [-1, 1]) {
    const pu = u + su * (L / 2 + 0.55)
    k.box(pu, v, y + entH + 0.15, 0.25, W * 0.46, roofH * 0.44, shade(marble, 0.95)).detail = true
    for (const sv of [-1, 1]) {
      k.box(pu, v + sv * (W / 2 + 0.35), y + entH, 0.65, 0.65, 0.5, marble).detail = true
      k.cyl(pu, v + sv * (W / 2 + 0.35), y + entH + 0.5, 0.28, 0.95, GILT, 6, 0.08).detail = true
    }
  }
}

function temple(t: Look): Solid[] {
  const { k, p, culture, lm, marble, stone, roof, order } = t
  const { L, W, H, y } = p
  if (culture === 'egyptian') return egyptianTemple(t)
  if (culture === 'mesoamerican' || culture === 'andean') return stepPyramid(t, false)
  if (culture === 'east_asian') return hall(t)
  if (culture === 'mesopotamian' || culture === 'persian') return stepPyramid(t, true)
  if (lm?.roof === 'dome' || lm?.dome_diameter_m) return pantheon(t)
  if (lm?.style === 'herodian') return herodianTemple(t)
  const greek = culture === 'greek'
  const nFront = Math.max(4, Math.min(12, lm?.columns ?? (W > 28 ? 8 : 6)))
  const entH = H * 0.13
  const roofH = W * 0.16
  if (greek) {
    // the crepidoma: three steps all round, then a peristyle of columns
    const sh = Math.max(0.35, H * 0.035)
    for (let i = 0; i < 3; i++) k.box(0, 0, y + i * sh, L - i * 1.4, W - i * 1.4, sh, stone, ASHLAR, MARBLE_FLOOR)
    const top = y + 3 * sh
    const colH = H - 3 * sh - entH - roofH
    const inset = 1.8
    const sp = (W - 2 * inset) / (nFront - 1)
    const nSide = Math.max(nFront + 1, Math.round((L - 2 * inset) / sp) + 1)
    const r = sp * (order === 'doric' ? 0.22 : 0.18)
    for (const v of [-W / 2 + inset, W / 2 - inset]) k.row(-L / 2 + inset, v, L / 2 - inset, v, nSide, top, colH, r, order, marble)
    for (const u of [-L / 2 + inset, L / 2 - inset]) k.row(u, -W / 2 + inset + sp, u, W / 2 - inset - sp, nFront - 2, top, colH, r, order, marble)
    // the cella inside, with its porches
    k.box(0, 0, top, L * 0.66, W * 0.56, colH, shade(marble, 0.96), BIG_ASHLAR)
    roofWithPediment(k, 0, 0, top + colH, L - 2.4, W - 2.4, entH, marble, roof)
    return k.out
  }
  // a Roman temple: a high podium with stairs at the front flanked by cheek-walls (parotids), a deep porch, the cella behind
  const podH = Math.max(2.5, H * 0.18)
  const stairD = Math.min(L * 0.18, podH * 1.7)
  const stairW = W * 0.72
  const cheekW = (W - stairW) / 2
  k.box(0, 0, y, L, W + 0.5, podH * 0.16, stone, ASHLAR)
  k.box(-stairD / 2, 0, y + podH * 0.16, L - stairD, W, podH * 0.69, stone, BIG_ASHLAR)
  k.box(-stairD / 2, 0, y + podH * 0.85, L - stairD + 0.4, W + 0.4, podH * 0.15, shade(stone, 1.04), undefined, MARBLE_FLOOR)
  // the two podium cheek-walls (parotids) flanking the front steps, with bronze statues/tripods on their piers
  for (const sv of [-1, 1]) {
    const cv = sv * (W / 2 - cheekW / 2)
    k.box(L / 2 - stairD / 2, cv, y + podH * 0.16, stairD, cheekW, podH * 0.84, stone, BIG_ASHLAR, MARBLE_FLOOR)
    k.statue(L / 2 - 1.1, cv, y + podH, Math.min(2.6, podH * 0.65), BRONZE, false, false)
  }
  // stairs rising between the cheek-walls to the pronaos
  k.steps(L / 2 - stairD, 0, y, stairW, stairD, podH, Math.max(5, Math.round(podH / 0.32)), shade(marble, 0.98), 1)
  const top = y + podH
  const colH = H - podH - entH - roofH
  const porch = L * 0.36
  const sp = (W - 1.6) / (nFront - 1)
  const r = Math.min(1.2, sp * 0.17)
  k.row(L / 2 - 1.2, -W / 2 + 0.8, L / 2 - 1.2, W / 2 - 0.8, nFront, top, colH, r, order, marble)
  k.row(L / 2 - 1.2 - sp, -W / 2 + 0.8, L / 2 - 1.2 - sp, W / 2 - 0.8, 2, top, colH, r, order, marble)
  if (porch > sp * 2.2) k.row(L / 2 - 1.2 - sp * 2, -W / 2 + 0.8, L / 2 - 1.2 - sp * 2, W / 2 - 0.8, 2, top, colH, r, order, marble)
  // the cella, with engaged half-columns along its flanks and monumental bronze doors in the pronaos
  const cellaL = L - porch - 0.6
  const cellaFront = -L / 2 + cellaL + 0.3
  k.box(-L / 2 + cellaL / 2 + 0.3, 0, top, cellaL, W - 1.2, colH, shade(marble, 0.96), BIG_ASHLAR)
  const doorW = Math.min(W * 0.28, 5.2), doorH = colH * 0.68
  k.box(cellaFront + 0.18, 0, top, 0.36, doorW + 1.1, doorH + 0.7, marble)
  k.box(cellaFront + 0.28, 0, top + doorH + 0.5, 0.55, doorW + 1.6, 0.45, shade(marble, 1.04))
  k.box(cellaFront + 0.3, 0, top + 0.1, 0.22, doorW, doorH, '#5b4328')
  const nSide = Math.max(3, Math.round(cellaL / sp))
  for (const v of [-W / 2 + 0.6, W / 2 - 0.6]) k.row(-L / 2 + 1, v, L / 2 - porch, v, nSide, top, colH, r * 0.85, order, marble)
  roofWithPediment(k, 0, 0, top + colH, L, W, entH, marble, roof)
  // a statue group (quadriga or deity) on the apex of the pediment
  k.statue(L / 2 + 0.2, 0, top + colH + entH + roofH * 0.9, 2.6, GILT, W > 26, false)
  return k.out
}

/**
 * The Jerusalem Temple as Herod rebuilt it (Josephus, War 5.207-226; Mishnah Middot 4): not a Greek temple but a
 * tall house "narrow behind and broad in front" — a porch 100 cubits wide and high, its façade plated with gold
 * round a doorless opening 70 cubits high and 25 wide with the golden vine above, the house behind it narrower
 * and (as most reconstructions draw it) lower, a flat roof set with golden spikes against birds, and twelve steps
 * up from the Court of the Priests. L is the 100 cubits along the axis, the façade at +L/2.
 */
function herodianTemple(t: Look): Solid[] {
  const { k, p } = t
  const { L, W, H, y } = p
  const c = L / 100
  const white = p.color ?? '#efe9dc', gold = '#c8a45e'
  const baseH = 6 * c, stairD = 6 * c, porchD = 21 * c
  const front = L / 2 - stairD
  // the raised floor of the house and the twelve steps up to the porch
  k.box(-stairD / 2, 0, y, L - stairD, W * 0.72, baseH, white, BIG_ASHLAR)
  k.box(front - porchD / 2, 0, y, porchD, W, baseH, white, BIG_ASHLAR)
  k.steps(front, 0, y, W * 0.5, stairD, baseH, 12, shade(white, 0.97), 1)
  // the porch: the full height and breadth, gilded across its face
  const top = y + baseH, ph = H - baseH
  k.box(front - porchD / 2, 0, top, porchD, W, ph, white, BIG_ASHLAR)
  // gold plates in panels within a white stone margin
  for (let r = 0; r < 4; r++) for (let q = 0; q < 6; q++) {
    const pw = (W - 4) / 6, phh = (ph - 4) / 4
    k.box(front + 0.12, -W / 2 + 2 + pw * (q + 0.5), top + 1.6 + phh * r, 0.22, pw - 0.5, phh - 0.5, shade(gold, 0.94 + ((r + q) % 3) * 0.04))
  }
  k.box(front + 0.3, 0, top, 0.2, 25 * c, 70 * c, '#2b2117')
  k.box(front + 0.38, 0, top + 70 * c, 0.3, 32 * c, 3.5 * c, '#e6c66a')
  // the house behind: the holy place and the holy of holies within, storeys of chambers along its sides
  const rearL = L - stairD - porchD, rearH = ph * 0.62
  k.box(-L / 2 + rearL / 2, 0, top, rearL, W * 0.7, rearH, white, { k: SURF.facade, s: 9, a: rearH / 3, b: 6, base: top })
  // parapets and the golden spikes along them
  k.box(front - porchD / 2, 0, top + ph, porchD + 0.4, W + 0.4, 1.2, shade(white, 0.96))
  k.box(-L / 2 + rearL / 2, 0, top + rearH, rearL + 0.4, W * 0.7 + 0.4, 1, shade(white, 0.96))
  for (let v = -W / 2 + 1; v <= W / 2 - 1; v += 2.2) k.cyl(front, v, top + ph + 1.2, 0.12, 1.4, gold, 4, 0.01).detail = true
  for (let u = -L / 2 + 1; u < front - porchD; u += 2.2) {
    for (const sv of [-1, 1]) k.cyl(u, sv * (W * 0.35), top + rearH + 1, 0.12, 1.3, gold, 4, 0.01).detail = true
  }
  return k.out
}

/** the Pantheon's kind: a portico before a domed rotunda */
function pantheon(t: Look): Solid[] {
  const { k, p, lm, marble, stone, roof, order } = t
  const { L, W, H, y } = p
  const D = lm?.dome_diameter_m ?? Math.min(W * 1.25, L * 0.62)
  const R = D / 2 + 3
  const cu = -L / 2 + R
  const drumH = D * 0.5
  k.cyl(cu, 0, y, R, drumH, shade(stone, 1.02), 32, undefined, BRICK)
  k.ring(y + drumH - 3, R + 0.4, R + 0.4, 1.4, 1.2, marble, undefined, undefined, 32, undefined, cu, 0)
  // the dome rises in steps at its foot, then the shallow cap with the oculus
  for (let i = 0; i < 4; i++) k.cyl(cu, 0, y + drumH + i * 1.6, R - i * 1.5, 1.6, LEAD_GREY, 32)
  k.dome(cu, 0, y + drumH + 4, R - 4, D * 0.33, LEAD_GREY, 28, LEAD)
  k.ring(y + drumH + 4 + D * 0.33 - 0.6, 4.6, 4.6, 0.8, 0.7, '#7a7f84', undefined, undefined, 16, undefined, cu, 0)
  // the intermediate block and the portico of three rows
  const blockU = cu + R - 2
  k.box(blockU + 4, 0, y, 10, W * 0.95, H * 0.62, marble, BIG_ASHLAR)
  const front = L / 2
  const porticoD = front - (blockU + 9)
  const nFront = lm?.columns ?? 8
  const colH = H * 0.4
  const sp = (W - 2) / (nFront - 1)
  for (let row = 0; row < 3; row++) {
    const u = front - 1.2 - row * (porticoD - 2) / 2
    if (row === 0) k.row(u, -W / 2 + 1, u, W / 2 - 1, nFront, y + 1.4, colH, 0.75, order, '#c9bfae')
    else for (const v of [-W / 2 + 1, -W / 2 + 1 + sp * 2, W / 2 - 1 - sp * 2, W / 2 - 1]) k.col(u, v, y + 1.4, 0.75, colH, order, '#b9ad9a')
  }
  k.steps(front - 1, 0, y, W * 0.8, 3, 1.4, 5, marble, 1)
  roofWithPediment(k, front - porticoD / 2, 0, y + 1.4 + colH, porticoD + 1, W, H * 0.09, marble, roof, 0.2)
  return k.out
}

function roundTemple(t: Look): Solid[] {
  const { k, p, lm, marble, stone, roof, order } = t
  const { L, H, y } = p
  const R = L / 2
  for (let i = 0; i < 3; i++) k.cyl(0, 0, y + i * 0.4, R - i * 0.5, 0.4, stone, 24)
  const top = y + 1.2
  const n = lm?.columns ?? 18
  const colH = H * 0.62
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    k.col(Math.cos(a) * (R - 1.8), Math.sin(a) * (R - 1.8), top, R * 0.055, colH, order, marble)
  }
  k.cyl(0, 0, top, R * 0.62, colH, shade(marble, 0.96), 20, undefined, BIG_ASHLAR)
  k.cyl(0, 0, top + colH, R - 1.2, H * 0.08, marble, 24)
  if (lm?.roof === 'dome') k.dome(0, 0, top + colH + H * 0.08, R - 1.2, R * 0.5, LEAD_GREY, 20, LEAD)
  else k.cyl(0, 0, top + colH + H * 0.08, R + 0.3, R * 0.45, roof, 20, 0, TILES)
  return k.out
}

function egyptianTemple(t: Look): Solid[] {
  const { k, p, stone } = t
  const { L, W, H, y } = p
  const sand = p.color ?? '#dcc79a'
  // the pylon: two battered towers flanking the gate, then a court, the hypostyle hall and the sanctuary
  const pu = L / 2 - 6
  for (const v of [-W * 0.28, W * 0.28]) k.frustum(pu, v, y, 10, W * 0.4, H, 8, W * 0.34, sand, BIG_ASHLAR)
  k.box(pu, 0, y, 8, W * 0.18, H * 0.62, shade(sand, 0.95), BIG_ASHLAR)
  const courtL = L * 0.3
  for (const v of [-W / 2 + 1, W / 2 - 1]) k.row(pu - 8, v, pu - courtL, v, Math.max(4, Math.round(courtL / 6)), y, H * 0.5, 1.2, 'egyptian', sand)
  const hallU = pu - courtL - L * 0.15
  k.box(hallU, 0, y, L * 0.28, W * 0.9, H * 0.62, shade(sand, 0.98), BIG_ASHLAR)
  for (let i = 0; i < 3; i++) for (const v of [-W * 0.18, 0, W * 0.18]) k.col(hallU + (i - 1) * L * 0.08, v, y + H * 0.62, 1.4, H * 0.12, 'egyptian', sand)
  k.box(-L / 2 + L * 0.12, 0, y, L * 0.24, W * 0.6, H * 0.45, shade(stone, 0.97), BIG_ASHLAR)
  return k.out
}

function hall(t: Look): Solid[] {
  const { k, p, pal } = t
  const { L, W, H, y } = p
  k.box(0, 0, y, L, W, 1.5, '#cfc6b6', ASHLAR, MARBLE_FLOOR)
  const n = Math.max(4, Math.round(L / 4))
  for (const v of [-W / 2 + 1, W / 2 - 1]) k.row(-L / 2 + 1, v, L / 2 - 1, v, n, y + 1.5, H * 0.45, 0.35, 'none', '#a33a2a')
  k.box(0, 0, y + 1.5, L - 3, W - 3, H * 0.45, '#efe6d6', { k: SURF.facade, s: 8, a: H * 0.45, b: 3, base: y + 1.5 })
  k.hip(0, 0, y + 1.5 + H * 0.45, L + 3, W + 3, H * 0.4, pal.roofs[0] ?? '#4f4f55', SLATE)
  return k.out
}

// --- spectacle --------------------------------------------------------------------------------------

function amphitheater(t: Look): Solid[] {
  const { k, p, lm, stone, marble } = t
  const { L, W, H, y } = p
  const rx = L / 2, rz = W / 2
  const levels = Math.max(2, Math.min(5, lm?.levels ?? 4))
  const travertine = lm?.material ? stone : '#e3d8c2'
  const tierH = H / (levels - 0.15)
  const bays = Math.max(24, Math.min(80, Math.round((Math.PI * (rx + rz)) / 7.5)))
  const orders: Order[] = ['tuscan', 'ionic', 'corinthian']
  // the arcaded tiers of the outer wall, each with its order of engaged columns, statues in the upper arches, and a cornice between
  for (let i = 0; i < levels - 1; i++) {
    const yy = y + i * tierH
    k.ellipseArcade(yy, rx, rz, tierH, bays, 2.6, travertine, 0, Math.PI * 2, 0.6, 0.5, { r: 0.55, order: orders[Math.min(2, i)], c: shade(travertine, 1.03) }, ASHLAR)
    k.ring(yy + tierH - 0.6, rx + 0.5, rz + 0.5, 3.2, 0.7, shade(travertine, 1.05), undefined, undefined, bays)
    if (i >= 1 && L > 100) {
      for (let b = 0; b < bays; b += 2) {
        const a = ((b + 0.5) / bays) * Math.PI * 2
        k.cyl(Math.cos(a) * (rx - 0.6), Math.sin(a) * (rz - 0.6), yy + 0.4, 0.42, tierH * 0.38, b % 4 === 0 ? BRONZE : marble, 6, 0.28).detail = true
      }
    }
  }
  // the attic: a solid wall with pilasters, bronze shields (clipea), small square windows, and the velarium masts
  const atticY = y + (levels - 1) * tierH
  const atticH = H - (levels - 1) * tierH
  k.ring(atticY, rx, rz, 2.6, atticH, travertine, undefined, undefined, bays, { k: SURF.facade, s: 6, a: 3.4, b: (Math.PI * (rx + rz)) / bays, base: atticY })
  k.ring(y + H - 0.7, rx + 0.7, rz + 0.7, 3.4, 0.8, shade(travertine, 1.06), undefined, undefined, bays)
  if (L > 100) {
    const masts = Math.min(60, bays)
    for (let m = 0; m < masts; m++) {
      const a = (m / masts) * Math.PI * 2
      k.cyl(Math.cos(a) * (rx + 0.35), Math.sin(a) * (rz + 0.35), atticY + atticH * 0.55, 0.16, atticH * 0.45 + 3.8, '#7a5a3a', 5).detail = true
    }
  }
  // the cavea inside: rows of seats stepping down to the podium wall round the arena, in sections
  // (maeniana) divided by walkways, with the linen velarium awning ring overhead
  const th = Math.min(rx, rz) * 0.42
  const rows = 12
  const top = H - 4, podium = 4.2
  for (let i = 0; i < rows; i++) {
    const kk = i / rows
    const h = podium + (top - podium) * (1 - kk)
    const walkway = i === 4 || i === 8
    k.ring(y, rx - 2.6 - th * kk, rz - 2.6 - th * kk, th / rows + 0.4, h, shade(marble, walkway ? 0.9 : 1 - kk * 0.04), undefined, undefined, Math.round(bays * 0.7), { k: SURF.masonry, s: 0, a: 0.42, b: 3.2 })
  }
  if (L > 100) {
    k.ring(y + H - 2.2, rx - 2.2, rz - 2.2, th * 0.46, 0.35, '#ebe1cb', undefined, undefined, Math.round(bays * 0.7), { k: SURF.cloth })
    // the imperial boxes (pulvinaria) on the short axis
    for (const sv of [-1, 1]) {
      const pv = sv * (rz - 2.6 - th * 0.85)
      k.box(0, pv, y + podium, 14, 5.5, 4.8, marble, BIG_ASHLAR)
      k.row(-5.5, pv - sv * 2.2, 5.5, pv - sv * 2.2, 4, y + podium, 4.2, 0.38, 'corinthian', marble)
      k.gable(0, pv, y + podium + 4.2, 14.8, 6.2, 1.4, '#c27a52', TILES, marble)
    }
  }
  k.ring(y, rx - 2.6 - th, rz - 2.6 - th, 1.2, podium, shade(marble, 0.92), undefined, undefined, 48)
  // the arena's sand
  k.ring(y, rx - 3.8 - th, rz - 3.8 - th, Math.min(rx, rz) - th - 4, 0.5, SAND, undefined, undefined, 40)
  return k.out
}

function circus(t: Look, chariots: boolean): Solid[] {
  const { k, p, stone, marble } = t
  const { L, W, H, y } = p
  // faces from the curved end toward the starting gates at +u
  const stand = Math.min(W * 0.28, chariots ? 30 : 14)
  const standH = chariots ? Math.max(H, 12) : Math.max(H, 8)
  const straight = L - W / 2
  const su = -W / 4 + 0.0
  for (const v of [-W / 2 + stand / 2, W / 2 - stand / 2]) {
    // two-tier arcaded travertine exterior and stepped marble seating within
    const outerV = v + (v > 0 ? stand / 2 - 1.2 : -stand / 2 + 1.2)
    const nBays = Math.max(8, Math.round(straight / 7))
    k.arcade(su + straight / 2 - L / 2 + W / 4, outerV, y, straight, 2.4, standH * 0.48, nBays, 4.2, standH * 0.26, stone, v > 0 ? 0 : Math.PI, ASHLAR)
    k.arcade(su + straight / 2 - L / 2 + W / 4, outerV, y + standH * 0.48, straight, 2.2, standH * 0.38, nBays, 3.8, standH * 0.2, shade(stone, 1.03), v > 0 ? 0 : Math.PI, ASHLAR)
    for (let i = 0; i < 4; i++) {
      const kk = i / 4
      k.box(su + straight / 2 - L / 2 + W / 4, v + (v > 0 ? -1 : 1) * stand * kk * 0.45, y, straight, stand * (1 - kk * 0.45), standH * (1 - kk * 0.55), shade(marble, 1 - kk * 0.04), { k: SURF.masonry, s: 0, a: 0.5, b: 2.4 })
    }
  }
  // the curved end (sphendone) with its triumphal arch in the middle
  const eu = -L / 2 + W / 2
  k.ring(y, W / 2, W / 2, stand, standH, stone, Math.PI / 2, Math.PI * 1.5, 26, ASHLAR, eu, 0)
  // the track and, in a circus, the spina with its obelisk, lap-counters, shrines and turning posts (metae)
  k.box(0, 0, y, L - 2, W - stand * 2, 0.3, SAND)
  if (chariots) {
    const spU = L * 0.06, spL = L * 0.58
    k.box(spU, 0, y + 0.3, spL, 7.2, 1.8, marble, ASHLAR, MARBLE_FLOOR)
    // central Egyptian obelisk on its stepped base
    k.box(spU, 0, y + 2.1, 4.2, 4.2, 2.2, marble, BIG_ASHLAR)
    k.frustum(spU, 0, y + 4.3, 2.5, 2.5, 22, 1.5, 1.5, '#c9a27a')
    k.pyr(spU, 0, y + 26.3, 1.6, 1.6, 1.6, GILT)
    // shrines, honorary columns and lap-counter frames (ova et delphini) along the spina
    for (const du of [-spL * 0.26, spL * 0.26]) {
      k.row(spU + du - 2.2, 0, spU + du + 2.2, 0, 2, y + 2.1, 4.6, 0.35, 'corinthian', marble)
      k.box(spU + du, 0, y + 6.7, 5.2, 1.4, 0.65, marble)
      k.statue(spU + du, 0, y + 7.35, 2.4, GILT, false, false)
    }
    // the metae: three gilded bronze cones on a semicircular podium at each end of the spina
    for (const u of [spU - spL / 2 - 2.5, spU + spL / 2 + 2.5]) {
      k.cyl(u, 0, y + 0.3, 3.6, 2.2, marble, 14, undefined, BIG_ASHLAR)
      for (let i = 0; i < 3; i++) k.cyl(u, (i - 1) * 1.9, y + 2.5, 0.72, 5.8, GILT, 8, 0.12)
    }
    // the carceres: starting gates at the straight end flanked by towers and crowned with a quadriga
    const cw = W - stand * 2
    k.arcade(L / 2 - 4, 0, y, cw, 6, 9, 12, 2.6, 4.2, shade(stone, 1.02), Math.PI / 2, ASHLAR)
    k.box(L / 2 - 4, 0, y + 9, 6.4, cw * 0.24, 3.8, marble, BIG_ASHLAR)
    k.statue(L / 2 - 4, 0, y + 12.8, 3.6, GILT, true, false)
  }
  return k.out
}

function theater(t: Look, roofed: boolean): Solid[] {
  const { k, p, marble, stone, roof, order } = t
  const { L, W, H, y } = p
  // the cavea opens toward +u, where the stage is
  const R = Math.min(L, W) / 2
  const bays = Math.max(12, Math.round((Math.PI * R) / 7))
  const tiers = H > 22 ? 3 : 2
  const tierH = H / tiers
  // the curved outer wall, arcaded like an amphitheater's (the Theatre of Marcellus)
  for (let i = 0; i < tiers; i++) {
    k.ellipseArcade(y + i * tierH, R, R, tierH, bays, 2.4, stone, Math.PI / 2, Math.PI * 1.5, 0.6, 0.52, i < 2 ? { r: 0.5, order: i ? 'ionic' : 'tuscan', c: shade(stone, 1.03) } : undefined, ASHLAR)
    k.ring(y + (i + 1) * tierH - 0.5, R + 0.4, R + 0.4, 3, 0.6, shade(stone, 1.05), Math.PI / 2, Math.PI * 1.5, bays)
  }
  // the seats, row upon row down to the orchestra
  const rows = 10
  for (let i = 0; i < rows; i++) {
    const kk = i / rows
    k.ring(y, R - 2.4 - R * 0.6 * kk, R - 2.4 - R * 0.6 * kk, (R * 0.6) / rows + 0.4, 1 + (H - 3) * (1 - kk), shade(marble, i === 5 ? 0.9 : 1 - kk * 0.04), Math.PI / 2, Math.PI * 1.5, 24, { k: SURF.masonry, s: 0, a: 0.42, b: 3.2 })
  }
  // the orchestra and the stage building with its columned front
  k.cyl(0, 0, y, R * 0.3, 0.3, shade(marble, 0.95), 20)
  const sceneU = R * 0.36
  k.box(sceneU + 3, 0, y, 7, R * 2 * 0.92, H * 0.92, shade(stone, 1.02), ASHLAR)
  k.box(sceneU - 2, 0, y, 5, R * 1.6, 1.4, marble, undefined, MARBLE_FLOOR)
  for (let tier = 0; tier < 2; tier++) k.row(sceneU - 0.4, -R * 0.78, sceneU - 0.4, R * 0.78, 10, y + 1.4 + tier * H * 0.38, H * 0.34, 0.45, order, marble)
  if (roofed) k.hip(0, 0, y + H, L + 1, W + 1, Math.min(L, W) * 0.18, roof, TILES)
  return k.out
}

function modernStadium(t: Look): Solid[] {
  const { k, p } = t
  const { L, W, H, y } = p
  const rx = L / 2, rz = W / 2
  for (let i = 0; i < 4; i++) {
    const kk = i / 4
    k.ring(y, rx - rx * 0.32 * kk, rz - rz * 0.32 * kk, rx * 0.1, H * (1 - kk * 0.7), shade('#cfcac0', 1 - kk * 0.05), undefined, undefined, 56, { k: SURF.masonry, s: 0, a: 0.5, b: 3 })
  }
  k.ring(y + H, rx + 2, rz + 2, rx * 0.22, 1.2, '#e8eaec', undefined, undefined, 56)
  k.ring(y, rx * 0.66, rz * 0.66, Math.min(rx, rz) * 0.66, 0.4, '#5f9a4a', undefined, undefined, 40)
  return k.out
}

// --- public squares, halls and baths -----------------------------------------------------------------

/** where a public square gets a statue: Greek, Roman and European towns, not aniconic or other traditions */
const STATUE_CULTURES = ['roman', 'greek', 'byzantine', 'medieval', 'renaissance', 'early_modern', 'industrial', 'modern']

function forum(t: Look, type: LandmarkType): Solid[] {
  const { k, p, culture, marble, roof, order, lm } = t
  const { L, W, y } = p
  if (lm?.style === 'walled-court') return walledCourt(t)
  // the Herodian Temple Mount: porticoes round the esplanade (the Royal Stoa, Solomon's Portico), never a statue
  const statue = STATUE_CULTURES.includes(culture) && lm?.style !== 'herodian'
  if (type === 'agora') {
    // a Greek agora was open ground of beaten earth, its edge marked by boundary stones (Athens' horos of c. 500
    // BC still stands: "I am the boundary of the Agora"); its stoas, fountain houses and altars are buildings of
    // their own, not a colonnade round the square as in a Roman forum
    k.box(0, 0, y, L, W, 0.14, '#cbb48c', undefined, { k: SURF.paving, s: PAVING.earth, a: 1 })
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]) {
      k.box(u * (L / 2 - 1.5), v * (W / 2 - 1.5), y, 0.4, 0.28, 1.15, marble)
    }
    return k.out
  }
  // a classical forum is paved in marble or travertine; a later square in cobbles or setts, a modern one in slabs
  const classical = ['roman', 'greek', 'byzantine'].includes(culture)
  const modernSq = culture === 'modern' || culture === 'future'
  // (the patterned squares: the fora, and the Italian and Ottoman piazzas from the Renaissance)
  const herodPave = lm?.style === 'herodian'
  const patterned = classical || herodPave || ((culture === 'renaissance' || culture === 'ottoman') && type === 'plaza')
  // (the Temple Mount's esplanade of golden Jerusalem limestone, not glaring white marble)
  k.box(0, 0, y, L, W, 0.35, herodPave ? '#d2bd94' : classical ? '#e6e0d4' : patterned ? '#ddd3c2' : modernSq ? '#cbc5ba' : '#b3a690', undefined,
    patterned ? { k: SURF.paving, s: PAVING.pattern, a: classical || herodPave ? 1.5 : 1.2 } : modernSq ? { k: SURF.paving, s: PAVING.marble, a: 1.2 } : { k: SURF.paving, s: PAVING.cobbles, a: 0.3 })
  if (type === 'plaza' && !herodPave) {
    // an open paved square (the Forum Romanum esplanade surrounded by its own basilicas and temples, or a later piazza):
    // bordered by low marble curbing in classical cities, with a statue or honorary monuments where appropriate
    if (classical) {
      for (const sv of [-1, 1]) k.box(0, sv * (W / 2 - 0.5), y + 0.35, L, 0.9, 0.22, shade(marble, 0.96))
      if (L > 80 && statue) {
        for (let i = -2; i <= 2; i++) {
          k.statue(i * (L * 0.16), -W * 0.36, y + 0.35, 3.8, i === 0 ? GILT : BRONZE, i === 0)
        }
      }
    } else if (L > 40 && statue) {
      t.k.statue(0, 0, y + 0.35, 6, BRONZE, false)
    }
    return k.out
  }
  // porticoes round three sides, and an altar or a statue in the open; the Herodian Temple Mount had double porticoes
  // (Josephus' stoas, some 15 m deep and 13 m high) on all four sides of its esplanade
  const herod = lm?.style === 'herodian'
  const colH = herod ? 12 : 7.5, depth = herod ? 14 : 7, inset = herod ? depth / 2 + 1 : 4
  for (const v of [-W / 2 + inset, W / 2 - inset]) portico(k, -L / 2 + 2, v, L / 2 - 2, v, y + 0.35, colH, depth, marble, roof, order, v < 0 ? -1 : 1)
  portico(k, -L / 2 + inset, -W / 2 + depth + 2, -L / 2 + inset, W / 2 - depth - 2, y + 0.35, colH, depth, marble, roof, order, -1, true)
  if (herod) portico(k, L / 2 - inset, -W / 2 + depth + 2, L / 2 - inset, W / 2 - depth - 2, y + 0.35, colH, depth, marble, roof, order, 1, true)
  if (statue) k.statue(L * 0.15, 0, y + 0.35, 5.5, BRONZE, true)
  return k.out
}

/**
 * A court inside high walls with a gatehouse in the middle of each side and chambers along the inside (the courts
 * of the Jerusalem Temple, Middot 1-2 and 5): paved in stone, the walls of H
 */
function walledCourt(t: Look): Solid[] {
  const { k, p, stone, lm } = t
  const { L, W, H, y } = p
  const wallH = Math.max(6, H || 12), th = 2.4
  if (lm?.id === 'ancient-court-of-the-priests') {
    // The raised Hel terrace (14 steps up from the Court of the Gentiles) and the Soreg stone balustrade with warning stelae
    const helL = L + 18, helW = W + 18
    k.box(0, 0, y, helL, helW, 1.8, shade(stone, 0.99), ASHLAR, { k: SURF.paving, s: PAVING.marble, a: 1.4 })
    for (const sgn of [-1, 1]) {
      k.box(0, sgn * (helW / 2 - 0.35), y + 1.8, helL, 0.55, 1.35, shade(stone, 1.04), ASHLAR)
      k.box(sgn * (helL / 2 - 0.35), 0, y + 1.8, 0.55, helW, 1.35, shade(stone, 1.04), ASHLAR)
    }
  }
  k.box(0, 0, y, L, W, 0.3, shade(stone, 1.04), undefined, { k: SURF.paving, s: PAVING.marble, a: 1.4 })
  const gate = Math.min(10, Math.min(L, W) * 0.16)
  const side = (u0: number, v0: number, u1: number, v1: number) => {
    const alongU = Math.abs(u1 - u0) > Math.abs(v1 - v0)
    const len = alongU ? Math.abs(u1 - u0) : Math.abs(v1 - v0)
    const half = (len - gate) / 2
    for (const sgn of [-1, 1]) {
      const m = sgn * (gate / 2 + half / 2)
      if (alongU) k.box(m, v0, y, half, th, wallH, stone, ASHLAR)
      else k.box(u0, m, y, th, half, wallH, stone, ASHLAR)
      // chambers along the inside of the wall
      const inward = alongU ? -Math.sign(v0) : -Math.sign(u0)
      if (alongU) k.box(m, v0 + inward * (th / 2 + 2.5), y, half * 0.9, 5, wallH * 0.45, shade(stone, 0.97), ASHLAR)
      else k.box(u0 + inward * (th / 2 + 2.5), m, y, 5, half * 0.9, wallH * 0.45, shade(stone, 0.97), ASHLAR)
    }
    // the gatehouse, taller than the wall
    if (alongU) k.box(0, v0, y, gate + 3, th + 3, wallH * 1.25, shade(stone, 1.02), ASHLAR)
    else k.box(u0, 0, y, th + 3, gate + 3, wallH * 1.25, shade(stone, 1.02), ASHLAR)
  }
  side(-L / 2, -W / 2 + th / 2, L / 2, -W / 2 + th / 2)
  side(-L / 2, W / 2 - th / 2, L / 2, W / 2 - th / 2)
  side(-L / 2 + th / 2, -W / 2, -L / 2 + th / 2, W / 2)
  side(L / 2 - th / 2, -W / 2, L / 2 - th / 2, W / 2)
  return k.out
}

/** a covered colonnade: columns in front, a back wall, a lean-to roof; back = side the wall stands on */
function portico(k: Kit, u0: number, v0: number, u1: number, v1: number, y: number, h: number, depth: number, marble: string, roof: string, order: Order, back: number, alongV = false) {
  const len = Math.hypot(u1 - u0, v1 - v0)
  const n = Math.max(2, Math.round(len / 3.6))
  const off = (back * depth) / 2
  if (!alongV) {
    k.row(u0, v0 - off + back * 0.6, u1, v1 - off + back * 0.6, n, y, h, 0.38, order, marble)
    k.box((u0 + u1) / 2, v0 + back * 0.4, y, len, 0.8, h + 0.9, shade(marble, 0.94), { k: SURF.facade, s: 9, a: h, b: 4, base: y })
    k.box((u0 + u1) / 2, v0, y + h, len + 0.6, depth + 0.6, 0.9, marble)
    k.gable((u0 + u1) / 2, v0, y + h + 0.9, len + 0.8, depth + 1, depth * 0.2, roof)
  } else {
    k.row(u0 - off + back * 0.6, v0, u1 - off + back * 0.6, v1, n, y, h, 0.38, order, marble)
    k.box(u0 + back * 0.4, (v0 + v1) / 2, y, 0.8, len, h + 0.9, shade(marble, 0.94))
    k.box(u0, (v0 + v1) / 2, y + h, depth + 0.6, len + 0.6, 0.9, marble)
    k.gable(u0, (v0 + v1) / 2, y + h + 0.9, len + 0.8, depth + 1, depth * 0.2, roof, TILES, undefined, Math.PI / 2)
  }
}

const MARKET_LINEN = ['#ddd0b4', '#d8c8a8', '#a8573f', '#c9a46a', '#7d8a96', '#8a8f5a', '#b98a6a', '#e6dcc6']
const MARKET_WARES = ['#c8423a', '#e0b83a', '#6f9244', '#b8603a', '#d9c89a', '#8a5a3a', '#9a6ac0', '#e8dcc2']

function market(t: Look): Solid[] {
  const { k, p, culture, pal } = t
  const { L, W, H, y } = p
  if ((culture === 'roman') && L > 60) {
    // Trajan's Market: tiers of brick shops in a great hemicycle
    const R = Math.min(L / 2, W)
    for (let i = 0; i < 3; i++) {
      k.ellipseArcade(y + i * 6, R - i * 7, R - i * 7, 6, Math.round((Math.PI * (R - i * 7)) / 4.5), 6, '#c07a58', Math.PI, Math.PI * 2, 0.5, 0.45, undefined, BRICK)
      k.ring(y + i * 6 + 6, R - i * 7 + 0.3, R - i * 7 + 0.3, 7, 0.5, '#d9c9b0', Math.PI, Math.PI * 2, 24)
    }
    return k.out
  }
  const st = (t.lm?.style ?? '').toLowerCase()
  if (st.includes('round')) {
    // a round corn exchange (the Halle au blé, 1763-67): a ring of arcades round a court, domed over from 1783
    const R = Math.min(L, W) / 2, wall = p.color ?? '#e6dac3'
    k.ellipseArcade(y, R, R, H * 0.45, Math.round((Math.PI * 2 * R) / 5), R * 0.22, wall, 0, Math.PI * 2, 0.5, 0.55)
    k.ring(y + H * 0.45, R, R, R * 0.22, H * 0.4, wall, undefined, undefined, 40, { k: SURF.facade, s: 4, a: H * 0.4, b: 3, base: y + H * 0.45 })
    k.ring(y + H * 0.85, R + 0.4, R + 0.4, R * 0.24, 0.6, shade(wall, 0.9), undefined, undefined, 40)
    const dome = t.lm?.dome_diameter_m
    if (dome) k.dome(0, 0, y + H * 0.85, dome / 2, dome * 0.32, (t.lm?.material === 'glass' ? '#9fb6bf' : '#7c9a8e'), 28, LEAD)
    return k.out
  }
  if (st.includes('halls')) {
    // covered halls of timber on stone walls under steep tiled roofs, side by side (the medieval Halles)
    const n = Math.max(2, Math.round(W / 22)), hw = W / n - 3
    for (let i = 0; i < n; i++) {
      const v = -W / 2 + (i + 0.5) * (W / n)
      k.box(0, v, y, L, hw, H * 0.42, pal.walls[0], { k: SURF.facade, s: 1, a: H * 0.42, b: 6, base: y })
      k.gable(0, v, y + H * 0.42, L + 1, hw + 1.4, hw * 0.55, pal.roofs[0], TILES)
    }
    return k.out
  }
  if (st.includes('baltard')) {
    // Baltard's pavilions of cast iron and glass (1852-74) in two groups along covered streets
    const pw = Math.min(42, W * 0.45), gap = 14
    const per = Math.max(2, Math.floor((L + gap) / (pw + gap)))
    for (let j = 0; j < per; j++) {
      for (const sv of [-1, 1]) {
        const u = -L / 2 + pw / 2 + j * ((L - pw) / Math.max(1, per - 1)), v = sv * (pw / 2 + gap / 2)
        k.box(u, v, y, pw, pw, H * 0.55, '#8c9aa3', { k: SURF.facade, s: 3, a: H * 0.27, b: 3, base: y })
        k.hip(u, v, y + H * 0.55, pw + 1, pw + 1, pw * 0.12, '#59646d', SLATE)
        k.box(u, v, y + H * 0.55 + pw * 0.08, pw * 0.4, pw * 0.4, H * 0.22, '#9fb0b8')
        k.hip(u, v, y + H * 0.77 + pw * 0.08, pw * 0.44, pw * 0.44, pw * 0.08, '#59646d', SLATE)
      }
      // the covered street between the two rows
      if (j < per - 1) {
        const u = -L / 2 + pw + gap / 2 + j * ((L - pw) / Math.max(1, per - 1))
        k.box(u, 0, y + H * 0.45, gap, pw * 2 + gap, 0.4, '#6d7a83')
      }
    }
    return k.out
  }
  k.box(0, 0, y, L, W, 0.3, '#ddd3c0', undefined, { k: SURF.paving, s: PAVING.cobbles, a: 0.3 })
  // rows of stalls under awnings of undyed and plant-dyed linen, a gap here and there, wares on the counters
  const rows = Math.max(2, Math.floor(W / 11)), per = Math.max(3, Math.floor(L / 7))
  const h = (a: number, b: number) => { const x = Math.sin(a * 127.1 + b * 311.7 + p.c[0] * 0.013) * 43758.5453; return x - Math.floor(x) }
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < per; j++) {
      if (h(i, j) < 0.14) continue
      const u = -L / 2 + 4 + (j * (L - 8)) / Math.max(1, per - 1) + (h(j, i) - 0.5) * 1.6, v = -W / 2 + 5 + (i * (W - 10)) / Math.max(1, rows - 1)
      k.box(u, v, y + 0.3, 2.8, 1.6, 0.95, '#8a6a4a', { k: SURF.wood })
      for (const du of [-1.4, 1.4]) k.box(u + du, v - 0.8, y + 0.3, 0.12, 0.12, 2.3, '#6b4a2a')
      k.gable(u, v - 0.2, y + 2.4, 3.2, 2.6, 0.5, MARKET_LINEN[Math.floor(h(i + 7, j) * MARKET_LINEN.length)], { k: SURF.cloth })
      for (let g = 0; g < 3; g++) k.box(u - 0.9 + g * 0.9, v, y + 1.25, 0.7, 1.1, 0.22, MARKET_WARES[Math.floor(h(i + g, j + 3) * MARKET_WARES.length)])
    }
  }
  void H
  void pal
  return k.out
}

/** a Roman civil basilica: a high nave with a clerestory, lower aisles, and two-storey travertine arcades on the forum */
function basilica(t: Look): Solid[] {
  const { k, p, marble, stone, roof, order, lm } = t
  const { L, W, H, y } = p
  if (lm?.roof === 'vault') {
    // the Basilica of Maxentius: three great vaulted bays and a higher central nave
    const bay = L / 3
    for (let i = 0; i < 3; i++) k.vault((i - 1) * bay, -W * 0.3, y + H * 0.45, bay * 0.94, W * 0.36, H * 0.3, shade(stone, 1.0), Math.PI / 2, BRICK)
    k.box(0, -W * 0.3, y, L, W * 0.4, H * 0.45, '#c9a27e', BRICK)
    k.box(0, W * 0.05, y, L, W * 0.3, H * 0.75, '#c9a27e', BRICK)
    k.vault(0, W * 0.05, y + H * 0.75, L, W * 0.3, H * 0.22, '#b88d6a', 0, BRICK)
    return k.out
  }
  // stepped marble crepidoma, central clerestory nave, lower aisles, and two-storey arcades with engaged columns
  const baseH = 1.1
  k.box(0, 0, y, L + 1.4, W + 1.4, baseH * 0.5, stone, ASHLAR, MARBLE_FLOOR)
  k.box(0, 0, y + baseH * 0.5, L + 0.4, W + 0.4, baseH * 0.5, marble, undefined, MARBLE_FLOOR)
  const top = y + baseH
  const nave = W * 0.44
  const naveH = H * 0.82
  k.box(0, 0, top, L * 0.96, nave, naveH, shade(marble, 0.96), { k: SURF.facade, s: 4, a: naveH * 0.5, b: 6, base: top })
  k.box(0, 0, top + naveH - 0.5, L * 0.98, nave + 0.8, 0.55, shade(marble, 1.03))
  k.gable(0, 0, top + naveH, L * 0.98, nave + 1.2, nave * 0.22, roof)
  k.box(0, 0, top + naveH + nave * 0.22 - 0.14, L, 0.48, 0.3, shade(roof, 0.85)).detail = true
  const aisleW = (W - nave) / 2
  const aisleH = H * 0.52
  const tier1H = aisleH * 0.54, tier2H = aisleH * 0.46
  const n = Math.max(6, Math.round(L / 5.5))
  for (const sv of [-1, 1]) {
    const v = sv * (nave / 2 + aisleW / 2)
    k.box(0, v, top, L - 2.4, aisleW - 1.6, aisleH, shade(marble, 0.94), BIG_ASHLAR)
    const faceV = sv * (W / 2 - 0.6)
    k.arcade(0, faceV, top, L, 1.3, tier1H, n, (L / n) * 0.62, tier1H * 0.66, marble, 0, BIG_ASHLAR)
    k.box(0, faceV, top + tier1H - 0.35, L + 0.6, 1.7, 0.45, shade(marble, 1.04))
    k.arcade(0, faceV, top + tier1H, L, 1.2, tier2H, n, (L / n) * 0.58, tier2H * 0.62, marble, 0, BIG_ASHLAR)
    k.box(0, faceV, top + aisleH - 0.4, L + 0.8, 1.8, 0.5, shade(marble, 1.05))
    const colV = sv * (W / 2 + 0.15)
    k.row(-L / 2 + 0.8, colV, L / 2 - 0.8, colV, n + 1, top, tier1H - 0.35, 0.42, order === 'corinthian' ? 'tuscan' : order, shade(marble, 1.02))
    k.row(-L / 2 + 0.8, colV, L / 2 - 0.8, colV, n + 1, top + tier1H + 0.1, tier2H - 0.45, 0.36, 'ionic', shade(marble, 1.02))
    k.gable(0, v, top + aisleH, L + 0.6, aisleW + 0.8, aisleW * 0.16, roof)
  }
  return k.out
}

/** a public building of later ages: a block with a columned porch or a clock tower, by culture */
function civic(t: Look, type: string): Solid[] {
  const { k, p, culture, pal, marble, roof, order, lm } = t
  const { L, W, H, y } = p
  const modern = culture === 'modern' || culture === 'future'
  const wall = p.color ?? (modern ? '#d8d4cc' : pal.walls[0])
  const floors = lm?.levels ?? Math.max(1, Math.round(H / (modern ? 3.8 : 5)))
  const fh = H / floors
  // where the houses have flat roofs (Mesopotamia, Egypt, the Levant, the Islamic world, Mesoamerica) so do the big buildings
  const flat = !modern && culture !== 'industrial' && pal.flatRoofs >= 0.7
  const surf: Surface = { k: SURF.facade, s: modern ? 5 : flat ? 7 : 4, a: fh, b: modern ? 3.8 : 4.2, base: y, stoneBase: !modern && !flat, front: 2 }
  k.box(0, 0, y, L, W, H, wall, surf)
  if (modern) {
    k.box(0, 0, y + H, L + 0.4, W + 0.4, 0.6, shade(wall, 0.9))
    return k.out
  }
  if (flat) {
    // a parapet round the roof terrace; stepped battlements in Mesopotamia and Persia
    k.box(0, 0, y + H, L + 0.3, W + 0.3, 0.5, shade(wall, 0.94))
    if (culture === 'mesopotamian' || culture === 'persian') {
      steppedMerlons(k, -L / 2, -W / 2, L / 2, -W / 2, y + H + 0.5, wall)
      steppedMerlons(k, -L / 2, W / 2, L / 2, W / 2, y + H + 0.5, wall)
      steppedMerlons(k, -L / 2, -W / 2, -L / 2, W / 2, y + H + 0.5, wall)
      steppedMerlons(k, L / 2, -W / 2, L / 2, W / 2, y + H + 0.5, wall)
    }
    return k.out
  }
  // a cornice, a tiled hip roof, and a temple front on the façade for the grander ones
  k.box(0, 0, y + H, L + 0.8, W + 0.8, 0.7, shade(wall, 0.92))
  k.hip(0, 0, y + H + 0.7, L + 0.8, W + 0.8, Math.min(L, W) * 0.16, roof, culture === 'industrial' ? SLATE : TILES)
  if (type === 'museum' || type === 'university' || type === 'library' || (type === 'town_hall' && culture !== 'medieval')) {
    const n = 6, porchW = Math.min(L * 0.45, 26)
    k.steps(0, W / 2 + 4, y, porchW, 4, 1.6, 5, marble, 1, true)
    k.row(-porchW / 2, W / 2 + 2.4, porchW / 2, W / 2 + 2.4, n, y + 1.6, H * 0.62, 0.55, order, marble)
    k.gable(0, W / 2 + 1.6, y + 1.6 + H * 0.62, porchW + 1, 5, porchW * 0.16, roof, TILES, marble, Math.PI / 2 * 0)
  }
  if (type === 'town_hall' || (lm?.towers ?? 0) > 0) {
    const th = H * 1.7
    k.box(-L * 0.25, 0, y, 8, 8, th, shade(wall, 0.97), { k: SURF.facade, s: 6, a: 5, b: 3, base: y })
    k.pyr(-L * 0.25, 0, y + th, 9, 9, 7, roof, TILES)
  }
  return k.out
}

function baths(t: Look): Solid[] {
  const { k, p, stone, marble, roof } = t
  const { L, W, H, y } = p
  const brick = '#c69b78'
  // the precinct wall with its exedrae, the central block on the axis, courts and the open pool
  k.box(0, 0, y, L, W, 0.6, '#e2d8c4', undefined, MARBLE_FLOOR)
  for (const v of [-W / 2 + 1.5, W / 2 - 1.5]) k.box(0, v, y, L, 3, H * 0.28, brick, BRICK)
  for (const u of [-L / 2 + 1.5, L / 2 - 1.5]) k.box(u, 0, y, 3, W, H * 0.28, brick, BRICK)
  const bL = L * 0.62, bW = W * 0.5
  // the frigidarium: a great hall under three cross vaults
  k.box(0, 0, y, bL, bW * 0.5, H * 0.72, brick, { k: SURF.facade, s: 9, a: H * 0.36, b: 8, base: y })
  for (let i = 0; i < 3; i++) k.vault((i - 1) * bL * 0.3, 0, y + H * 0.72, bL * 0.28, bW * 0.5, H * 0.2, shade(brick, 0.96), Math.PI / 2, BRICK)
  // the caldarium: a domed rotunda on the far side, the tepidarium between
  k.cyl(0, bW * 0.5, y, bW * 0.32, H * 0.6, brick, 24, undefined, BRICK)
  k.dome(0, bW * 0.5, y + H * 0.6, bW * 0.32, H * 0.28, LEAD_GREY, 20, LEAD)
  k.box(0, bW * 0.22, y, bL * 0.3, bW * 0.2, H * 0.5, brick, BRICK)
  // wings with halls under vaults, and the natatio
  for (const su of [-1, 1]) {
    k.box(su * bL * 0.38, 0, y, bL * 0.24, bW, H * 0.55, brick, BRICK)
    k.vault(su * bL * 0.38, 0, y + H * 0.55, bL * 0.24, bW, H * 0.16, shade(brick, 0.95), 0, BRICK)
    // the palaestra courts with colonnades
    const cu = su * L * 0.36
    k.box(cu, -W * 0.28, y + 0.6, L * 0.18, W * 0.22, 0.1, '#9aa85e')
    portico(k, cu - L * 0.09, -W * 0.28 - W * 0.11, cu + L * 0.09, -W * 0.28 - W * 0.11, y + 0.6, 6, 4, marble, roof, 'tuscan', -1)
  }
  k.box(0, -bW * 0.42, y + 0.6, bL * 0.5, bW * 0.22, 0.25, WATER)
  void stone
  return k.out
}

function palace(t: Look, villa: boolean): Solid[] {
  const { k, p, culture, pal, marble, roof, order, lm } = t
  const { L, W, H, y } = p
  if ((lm?.style ?? '').includes('gothic') && culture === 'industrial') return gothicPalace(t)
  // a medieval great house round its court (the Palais de la Cité, the Hôtel de Sens), and the French palaces of the
  // Renaissance and after under their tall slate roofs (the Louvre, the Tuileries, the Luxembourg)
  if (culture === 'medieval') return gothicHotel(t)
  if ((lm?.style ?? '').includes('french')) return frenchPalace(t)
  const wall = p.color ?? (culture === 'renaissance' || culture === 'early_modern' ? '#e9d8bf' : pal.walls[0])
  if (culture === 'roman' || culture === 'byzantine' || culture === 'greek') {
    // an imperial palace or villa: wings round peristyle courts, a great hall, a garden
    const courtW = W * 0.45
    for (const v of [-W / 2 + (W - courtW) / 4, W / 2 - (W - courtW) / 4]) {
      k.box(0, v, y, L, (W - courtW) / 2, H, wall, { k: SURF.facade, s: 1, a: H / 2, b: 5, base: y, stoneBase: true })
      k.hip(0, v, y + H, L + 0.8, (W - courtW) / 2 + 0.8, (W - courtW) * 0.08, roof)
    }
    k.box(-L / 2 + L * 0.1, 0, y, L * 0.2, courtW, H * 1.25, shade(wall, 0.97), { k: SURF.facade, s: 9, a: H, b: 6, base: y })
    k.vault(-L / 2 + L * 0.1, 0, y + H * 1.25, L * 0.2, courtW, H * 0.25, shade(wall, 0.95), Math.PI / 2, TILES)
    k.box(L * 0.1, 0, y + 0.1, L * 0.6, courtW - 4, 0.18, '#6e5e49', { k: SURF.paving, s: PAVING.earth, a: 1.2 })
    const n = Math.max(4, Math.round((L * 0.6) / 4))
    for (const v of [-courtW / 2 + 1.5, courtW / 2 - 1.5]) k.row(-L * 0.2, v, L * 0.4, v, n, y, H * 0.7, 0.35, order, marble)
    k.box(L * 0.1, 0, y + 0.3, L * 0.18, courtW * 0.25, 0.3, WATER)
    return k.out
  }
  // a Renaissance or Baroque palazzo: a block round a courtyard, a rusticated ground floor, a heavy cornice
  const floors = t.lm?.levels ?? 3
  const fh = H / floors
  const ring = Math.min(W, L) * 0.28
  const surf = (front: number): Surface => ({ k: SURF.facade, s: 4, a: fh, b: 4.4, base: y, stoneBase: true, front })
  k.box(0, W / 2 - ring / 2, y, L, ring, H, wall, surf(2))
  k.box(0, -W / 2 + ring / 2, y, L, ring, H, wall, surf(0))
  k.box(-L / 2 + ring / 2, 0, y, ring, W - ring * 2, H, wall, surf(3))
  k.box(L / 2 - ring / 2, 0, y, ring, W - ring * 2, H, wall, surf(1))
  k.box(0, W / 2 - 0.4, y, L + 0.3, 1.2, fh * 0.9, shade('#d8ccb6', 0.96), BIG_ASHLAR)
  k.box(0, 0, y + H, L + 1.4, W + 1.4, 1.1, shade(wall, 0.9))
  for (const [u, v, w, d] of [[0, W / 2 - ring / 2, L, ring], [0, -W / 2 + ring / 2, L, ring], [-L / 2 + ring / 2, 0, ring, W - ring * 2], [L / 2 - ring / 2, 0, ring, W - ring * 2]] as const) {
    k.hip(u, v, y + H + 1.1, w + 0.8, d + 0.8, Math.min(w, d) * 0.22, roof)
  }
  if (villa) {
    // gardens in parterres before the house (recessed earth beds, never flat green foliage planks)
    for (let i = 0; i < 4; i++) k.box((i - 1.5) * L * 0.22, W / 2 + 18, y + 0.1, L * 0.18, 20, 0.18, '#6e5e49', { k: SURF.paving, s: PAVING.earth, a: 1.4 })
  }
  return k.out
}

const SLATE_GREY = '#5f6870'

/** a round turret with a conical slate roof (a pepper-pot), standing from y */
function turret(k: Kit, u: number, v: number, y: number, r: number, h: number, wall: string) {
  k.cyl(u, v, y, r, h, shade(wall, 0.97), 12, undefined, ASHLAR)
  k.cyl(u, v, y + h, r * 1.12, r * 2.4, SLATE_GREY, 12, 0, SLATE)
}

/**
 * A medieval French great house (the Palais de la Cité, the Hôtel Saint-Pol, the Hôtel de Sens and the Hôtel de
 * Cluny): ranges of dressed stone round a court under steep slate roofs, round turrets at the corners, a stair turret
 * in the court
 */
function gothicHotel(t: Look): Solid[] {
  const { k, p } = t
  const { L, W, H, y } = p
  const wall = p.color ?? '#d9cfba'
  const surf = (front: number): Surface => ({ k: SURF.facade, s: 6, a: Math.max(3.5, H / 3), b: 3.4, base: y, front })
  const big = Math.min(L, W) > 26
  const ring = big ? Math.min(W, L) * 0.3 : Math.min(W, L)
  const parts: [number, number, number, number, number][] = big
    ? [[0, W / 2 - ring / 2, L, ring, 2], [0, -W / 2 + ring / 2, L, ring, 0], [-L / 2 + ring / 2, 0, ring, W - ring * 2, 3], [L / 2 - ring / 2, 0, ring, W - ring * 2, 1]]
    : [[0, 0, L, W, 2]]
  for (const [u, v, w, d, f] of parts) {
    k.box(u, v, y, w, d, H, wall, surf(f))
    const along = w >= d
    k.hip(u, v, y + H, (along ? w : d) + 0.6, (along ? d : w) + 0.6, Math.min(w, d) * 0.62, SLATE_GREY, SLATE, along ? 0 : Math.PI / 2)
  }
  const r = Math.max(2.2, Math.min(L, W) * 0.07)
  for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) turret(k, (su * L) / 2, (sv * W) / 2, y, r, H * 1.08, wall)
  // the stair turret, a little higher than the roofs
  const sr = Math.max(1.8, r * 0.8)
  k.cyl(L * 0.15, big ? W / 2 - ring - sr * 0.6 : W / 2 + sr * 0.6, y, sr, H * 1.35, shade(wall, 1.02), 8, undefined, ASHLAR)
  k.cyl(L * 0.15, big ? W / 2 - ring - sr * 0.6 : W / 2 + sr * 0.6, y + H * 1.35, sr * 1.1, sr * 2.2, SLATE_GREY, 8, 0, SLATE)
  if (big) k.box(0, 0, y + 0.1, L - ring * 2 - 1, W - ring * 2 - 1, 0.2, '#a39a86', { k: SURF.paving, s: PAVING.cobbles, a: 1.2 })
  return k.out
}

/**
 * A French palace (the Louvre of Lescot and Le Vau, the Tuileries, the Luxembourg, the Invalides): ranges of pale
 * limestone under tall hipped slate roofs, and square pavilions at the corners (and the middle of a long front) rising a
 * storey higher under their own steep roofs; a long single range when the palace is narrow, its middle pavilion domed
 * where the style asks
 */
function frenchPalace(t: Look): Solid[] {
  const { k, p, lm } = t
  const { L, W, H, y } = p
  const wall = p.color ?? '#ebdfc9'
  const floors = lm?.levels ?? 3
  const fh = H / floors
  const surf = (front: number): Surface => ({ k: SURF.facade, s: 4, a: fh, b: 4.2, base: y, stoneBase: true, front })
  const roofH = (d: number) => d * 0.5
  const pav = (u: number, v: number, w: number, d: number, dome: boolean) => {
    const ph = H + fh * 0.9
    k.box(u, v, y, w, d, ph, shade(wall, 1.02), surf(2))
    k.box(u, v, y + ph, w + 0.6, d + 0.6, 0.6, shade(wall, 0.92))
    if (dome) k.dome(u, v, y + ph + 0.6, Math.min(w, d) * 0.5, Math.min(w, d) * 0.6, SLATE_GREY, 16, SLATE)
    else k.hip(u, v, y + ph + 0.6, w + 0.4, d + 0.4, Math.min(w, d) * 0.62, SLATE_GREY, SLATE)
  }
  const domed = (lm?.style ?? '').includes('dome')
  if (W < 40) {
    // a long range: the body, then pavilions at the ends and the middle
    k.box(0, 0, y, L, W, H, wall, surf(2))
    k.box(0, 0, y + H, L + 0.6, W + 0.6, 0.7, shade(wall, 0.92))
    k.hip(0, 0, y + H + 0.7, L + 0.4, W + 0.4, roofH(W), SLATE_GREY, SLATE)
    const pw = Math.min(L * 0.12, W * 1.4)
    for (const u of [-L / 2 + pw / 2, L / 2 - pw / 2]) pav(u, 0, pw, W + 2, false)
    if (L > 120) pav(0, 0, pw * 1.1, W + 4, domed)
    return k.out
  }
  const ring = Math.min(W, L) * 0.2
  for (const [u, v, w, d, f] of [[0, W / 2 - ring / 2, L, ring, 2], [0, -W / 2 + ring / 2, L, ring, 0], [-L / 2 + ring / 2, 0, ring, W - ring * 2, 3], [L / 2 - ring / 2, 0, ring, W - ring * 2, 1]] as const) {
    k.box(u, v, y, w, d, H, wall, surf(f))
    k.box(u, v, y + H, w + 0.6, d + 0.6, 0.7, shade(wall, 0.92))
    const along = w >= d
    k.hip(u, v, y + H + 0.7, (along ? w : d) + 0.4, (along ? d : w) + 0.4, roofH(Math.min(w, d)), SLATE_GREY, SLATE, along ? 0 : Math.PI / 2)
  }
  const pw = ring * 1.35
  for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pav((su * (L - pw)) / 2, (sv * (W - pw)) / 2, pw, pw, false)
  // the middle pavilion of the entrance front (the Pavillon de l'Horloge), domed where the style asks
  pav(0, W / 2 - ring / 2, pw * 1.1, ring + 3, domed)
  k.box(0, 0, y + 0.1, L - ring * 2 - 1, W - ring * 2 - 1, 0.2, '#b8ad96', { k: SURF.paving, s: PAVING.cobbles, a: 1.2 })
  return k.out
}

function domus(t: Look): Solid[] {
  const { k, p, pal, marble, roof } = t
  const { L, W, H, y } = p
  const wall = p.color ?? pal.walls[2] ?? '#f2ebe0'
  const h = Math.max(4.5, H * 0.7)
  // the atrium block at the front, the peristyle garden behind
  const aL = L * 0.5
  for (const v of [-W / 2 + W * 0.15, W / 2 - W * 0.15]) {
    k.box(L / 2 - aL / 2, v, y, aL, W * 0.3, h, wall, { k: SURF.facade, s: 1, a: h, b: 4, base: y, stoneBase: true })
    k.hip(L / 2 - aL / 2, v, y + h, aL + 0.6, W * 0.3 + 0.6, W * 0.06, roof)
  }
  k.box(L / 2 - aL / 2, 0, y, aL, W * 0.4, h * 0.75, wall)
  k.box(L / 2 - aL / 2, 0, y + 0.1, aL * 0.25, W * 0.15, 0.25, WATER)
  k.box(-L / 2 + 1, 0, y, 2, W, h, wall, { k: SURF.facade, s: 1, a: h, b: 4, base: y })
  const gL = L - aL - 2
  k.box(-L / 2 + 2 + gL / 2, 0, y + 0.1, gL - 2, W - 4, 0.25, '#8fa058')
  const n = Math.max(3, Math.round(gL / 3))
  for (const v of [-W / 2 + 1.8, W / 2 - 1.8]) k.row(-L / 2 + 2.5, v, L / 2 - aL - 0.5, v, n, y, h * 0.75, 0.25, 'tuscan', marble, '#a8432f')
  return k.out
}

function insula(t: Look): Solid[] {
  const { k, p, pal, roof } = t
  const { L, W, H, y } = p
  const floors = t.lm?.levels ?? Math.max(3, Math.round(H / 3.3))
  const fh = H / floors
  const wall = p.color ?? '#e6c9a8'
  k.box(0, 0, y, L, W, H, wall, { k: SURF.facade, s: 0, a: fh, b: 3.2, base: y, stoneBase: true, front: 2 })
  k.box(0, W / 2 + 0.8, y + fh * 1.02, L * 0.92, 1.6, 0.25, '#7a5a3e')
  k.gable(0, W / 2 + 0.8, y + fh * 1.02 + 0.25, L * 0.92, 1.6, 0.4, roof)
  k.box(0, W / 2 + 0.6, y + fh * 2, L * 0.7, 1.1, 0.2, '#7a5a3e')
  k.hip(0, 0, y + H, L + 0.8, W + 0.8, Math.min(L, W) * 0.14, roof)
  void pal
  return k.out
}

// --- arches, gates, columns, obelisks ----------------------------------------------------------------

function arch(t: Look): Solid[] {
  const { k, p, marble, order, lm } = t
  const { L, W, H, y } = p
  // faces +v; three passages for the grand arches (Septimius Severus, Constantine), one for Titus
  const three = L > 18 && !/titus|janus/i.test(lm?.name ?? '')
  const bodyH = H * 0.72
  if (three) {
    // central bay and two flanking side bays, each with its own open archway
    k.arcade(0, 0, y, L * 0.44, W, bodyH, 1, L * 0.25, bodyH * 0.56, marble, 0, BIG_ASHLAR)
    for (const su of [-1, 1]) {
      k.arcade(su * L * 0.36, 0, y, L * 0.28, W, bodyH * 0.62, 1, L * 0.14, bodyH * 0.36, marble, 0, BIG_ASHLAR)
      k.box(su * L * 0.36, 0, y + bodyH * 0.62, L * 0.28, W, bodyH * 0.38, marble, BIG_ASHLAR)
      for (const sv of [-1, 1]) {
        k.box(su * L * 0.36, sv * (W / 2 + 0.08), y + bodyH * 0.66, L * 0.2, 0.18, bodyH * 0.26, shade(marble, 0.94))
      }
    }
  } else {
    k.arcade(0, 0, y, L, W, bodyH, 1, L * 0.38, bodyH * 0.5, marble, 0, BIG_ASHLAR)
  }
  // columns on tall sculpted pedestals before the piers, front and back, with projecting entablature blocks
  const cols = three ? [-L * 0.46, -L * 0.2, L * 0.2, L * 0.46] : [-L * 0.42, -L * 0.26, L * 0.26, L * 0.42]
  const colOrd = order === 'doric' ? 'corinthian' : order
  for (const sv of [-1, 1]) for (const u of cols) {
    k.box(u, sv * (W / 2 + 0.7), y, 1.5, 1.4, bodyH * 0.24, shade(marble, 0.96), ASHLAR)
    k.col(u, sv * (W / 2 + 0.7), y + bodyH * 0.24, 0.52, bodyH * 0.68, colOrd, marble)
    k.box(u, sv * (W / 2 + 0.7), y + bodyH * 0.92, 1.5, 1.5, bodyH * 0.08 + 0.85, shade(marble, 1.03))
  }
  // the main cornice, the attic with its framed inscription tablet and relief panels, and the bronze quadriga on top
  k.box(0, 0, y + bodyH, L + 0.9, W + 0.9, 0.85, shade(marble, 1.04))
  const atticH = H - bodyH - 0.85
  k.box(0, 0, y + bodyH + 0.85, L, W, atticH, shade(marble, 0.98), BIG_ASHLAR)
  k.box(0, 0, y + H - 0.5, L + 0.7, W + 0.7, 0.55, shade(marble, 1.04))
  for (const sv of [-1, 1]) {
    k.box(0, sv * (W / 2 + 0.08), y + bodyH + 1.4, L * 0.44, 0.18, atticH * 0.62, '#d8cdb6')
    if (three) {
      for (const su of [-1, 1]) k.box(su * L * 0.36, sv * (W / 2 + 0.06), y + bodyH + 1.4, L * 0.18, 0.16, atticH * 0.58, shade(marble, 0.93))
    }
  }
  // bronze quadriga (four horses abreast and triumphal chariot) flanked by trophies
  k.box(0, 0, y + H, Math.min(6, L * 0.32), Math.min(3.6, W * 0.5), 0.7, shade(marble, 0.96))
  k.statue(0, 0, y + H + 0.7, 4.2, GILT, true, false)
  if (three) {
    for (const su of [-1, 1]) {
      k.statue(su * L * 0.12, 0.4, y + H + 0.7, 3.2, BRONZE, true, false)
      k.statue(su * L * 0.42, 0, y + H, 2.8, BRONZE, false, false)
    }
  }
  return k.out
}

function gate(t: Look): Solid[] {
  const { k, p, stone, culture } = t
  const { L, W, H, y } = p
  if (culture === 'mesopotamian' || culture === 'persian') return mesopotamianGate(t)
  // a passage flanked by towers (round for the Aurelian Wall, square elsewhere), with crenellations
  const towerW = Math.min(L * 0.32, 12)
  const round = culture === 'roman' || culture === 'byzantine'
  k.arcade(0, 0, y, L - towerW * 1.4, W, H * 0.8, 1, Math.min(6, L * 0.3), H * 0.4, stone, 0, ASHLAR)
  k.merlons(-(L - towerW * 1.4) / 2, 0, (L - towerW * 1.4) / 2, 0, y + H * 0.8, W * 0.9, stone)
  for (const su of [-1, 1]) {
    const u = su * (L / 2 - towerW / 2)
    if (round) {
      k.box(u, -W * 0.1, y, towerW, W * 0.8, H * 1.15, stone, ASHLAR)
      k.cyl(u, W * 0.3, y, towerW / 2, H * 1.15, shade(stone, 1.02), 14, undefined, ASHLAR)
    } else k.box(u, 0, y, towerW, W + 2, H * 1.2, stone, ASHLAR)
    for (let i = 0; i < 4; i++) k.box(u + (i % 2 - 0.5) * towerW * 0.6, (Math.floor(i / 2) - 0.5) * W * 0.6, y + H * 1.15, 1.3, 1.3, 1.4, stone)
  }
  return k.out
}

/**
 * A Mesopotamian gate (after Koldewey's excavation of the Ishtar Gate): an outer gate between two towers and a
 * taller inner gate behind it, stepped merlons; style "glazed" faces it in blue glazed brick with rows of
 * aurochs and dragons (mushhushshu) in yellow and white relief, rosettes along the top
 */
function mesopotamianGate(t: Look): Solid[] {
  const { k, p, lm } = t
  const { L, W, H, y } = p
  const glazed = lm?.style === 'glazed'
  // (the glazed brick's lapis blue as it survives in Berlin, bright under the sun)
  const brick = p.color ?? (glazed ? '#3a74bd' : '#b98a5e')
  const tw = Math.min(L * 0.28, 11)
  const outerD = W * 0.42, innerD = W * 0.58
  const vOuter = -W / 2 + outerD / 2, vInner = W / 2 - innerD / 2
  const parts: [number, number, number][] = [[vOuter, outerD, H * 0.78], [vInner, innerD, H]]
  for (const [v, d, h] of parts) {
    // the passage block with its arch, and a tower on either side
    k.arcade(0, v, y, L - tw * 2, d, h * 0.85, 1, Math.min(5.5, L * 0.18), h * 0.45, brick, 0, BRICK)
    for (const su of [-1, 1]) {
      const u = su * (L / 2 - tw / 2)
      k.box(u, v, y, tw, d + 1.2, h, brick, BRICK)
      steppedMerlons(k, u - tw / 2, v - d / 2 - 0.6, u + tw / 2, v - d / 2 - 0.6, y + h, brick)
    }
    steppedMerlons(k, -(L / 2 - tw), v - d / 2, L / 2 - tw, v - d / 2, y + h * 0.85, brick)
  }
  if (glazed) {
    // rows of beasts on the outer faces, alternating aurochs (yellow) and dragons (white), a rosette band above
    // both faces of the towers: the outer gate's front, and the inner gate's back
    for (const face of [-W / 2 - 0.68, W / 2 + 0.68]) {
      const hh = face < 0 ? H * 0.78 : H
      // the beasts stand proud of the towers' faces and of the wall between them (the passage's own face lies back)
      for (let row = 0; row < 4; row++) {
        const yy = y + hh * (0.18 + row * 0.15)
        const beast = row % 2 === 0 ? '#e0b048' : '#efe8d2'
        for (const su of [-1, 1]) {
          const u0 = su * (L / 2 - tw), u1 = su * (L / 2)
          for (let u = Math.min(u0, u1) + 1; u < Math.max(u0, u1) - 0.8; u += 2.4) {
            k.box(u, face, yy, 1.6, 0.2, 1.1, beast)
          }
        }
        const fd = (face < 0 ? -1 : 1) * 0.6
        for (let u = -(L / 2 - tw) + 1.2; u < L / 2 - tw - 1.2; u += 2.4) {
          if (Math.abs(u) < Math.min(5.5, L * 0.18) / 2 + 0.8 && yy < y + hh * 0.5) continue
          k.box(u, face - fd, yy, 1.6, 0.2, 1.1, beast)
        }
      }
      // the white-and-yellow rosette band and the bands framing the rows
      for (let u = -L / 2 + 0.6; u < L / 2 - 0.4; u += 1.1) k.box(u, face, y + hh * 0.8, 0.5, 0.16, 0.5, '#f2ead6')
      for (const by of [0.14, 0.76]) k.box(0, face, y + hh * by, L, 0.14, 0.22, '#e9d9a6').detail = true
    }
  }
  return k.out
}

/** the stepped battlements of Mesopotamian and Achaemenid walls, along a line */
function steppedMerlons(k: Kit, u0: number, v0: number, u1: number, v1: number, y: number, c: string) {
  const len = Math.hypot(u1 - u0, v1 - v0)
  const n = Math.max(1, Math.floor(len / 2.2))
  const ang = Math.atan2(v1 - v0, u1 - u0)
  for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / n
    const u = u0 + (u1 - u0) * f, v = v0 + (v1 - v0) * f
    k.box(u, v, y, 1.5, 0.9, 0.7, c, undefined, undefined, ang)
    k.box(u, v, y + 0.7, 0.9, 0.9, 0.6, c, undefined, undefined, ang)
  }
}

function honoraryColumn(t: Look): Solid[] {
  const { k, p, marble } = t
  const { H, y } = p
  // pedestal, a colossal shaft (Trajan's and Marcus's are about 3.7 m across), the capital and a statue
  const r = Math.min(2.0, Math.max(0.6, H / 21))
  k.box(0, 0, y, r * 3.2, r * 3.2, H * 0.17, marble, BIG_ASHLAR)
  k.box(0, 0, y + H * 0.17, r * 3.4, r * 3.4, 0.7, shade(marble, 1.03))
  k.col(0, 0, y + H * 0.17 + 0.7, r, H * 0.72, 'doric', shade(marble, 0.98))
  k.statue(0, 0, y + H * 0.17 + 0.7 + H * 0.72, Math.max(2.5, H * 0.11), BRONZE, false, false)
  return k.out
}

function obelisk(t: Look): Solid[] {
  const { k, p, marble } = t
  const { H, y } = p
  const granite = p.color ?? '#c3a68a'
  const base = Math.max(1.2, H * 0.085)
  k.box(0, 0, y, base * 2.6, base * 2.6, H * 0.08, marble, BIG_ASHLAR)
  k.box(0, 0, y + H * 0.08, base * 2.2, base * 2.2, H * 0.06, shade(marble, 0.97))
  k.frustum(0, 0, y + H * 0.14, base, base, H * 0.8, base * 0.66, base * 0.66, granite)
  k.pyr(0, 0, y + H * 0.94, base * 0.66, base * 0.66, H * 0.06, shade(granite, 1.05))
  return k.out
}

function monument(t: Look): Solid[] {
  const { k, p, marble, order, culture, lm } = t
  const { L, W, H, y } = p
  if (lm?.style === 'tzompantli') return tzompantli(t)
  if (/rostra/i.test(lm?.name ?? '')) {
    // the Rostra in the Roman Forum: a broad marble speakers' platform with steps behind, balustrade, honorary columns,
    // and two tiers of captured bronze ships' rams (rostra) projecting from its front face
    const ph = Math.max(3, H || 3.5)
    k.box(0, 0, y, L, W * 0.78, ph * 0.2, shade(marble, 0.95), ASHLAR)
    k.box(0, 0, y + ph * 0.2, L - 0.6, W * 0.74, ph * 0.68, '#a4644e', BIG_ASHLAR)
    k.box(0, 0, y + ph * 0.88, L + 0.4, W * 0.8, ph * 0.12, marble, undefined, MARBLE_FLOOR)
    k.steps(-L * 0.35, 0, y, W * 0.65, L * 0.28, ph, 7, marble, 1)
    // bronze prows (rostra) along the +u front face
    const nRams = Math.max(5, Math.round(W / 2.2))
    for (let i = 0; i < nRams; i++) {
      const rv = -W * 0.32 + (i / (nRams - 1)) * (W * 0.64)
      k.box(L / 2 + 0.35, rv, y + ph * 0.35, 1.1, 0.32, 0.48, BRONZE)
      if (i % 2 === 0) k.box(L / 2 + 0.3, rv, y + ph * 0.62, 0.95, 0.28, 0.42, GILT)
    }
    // marble balustrades (plutei) and honorary columns with statues on top
    for (const sv of [-1, 1]) k.box(0, sv * (W * 0.36), y + ph, L * 0.75, 0.35, 1.15, marble)
    for (const f of [-0.28, 0, 0.28]) {
      k.col(-L * 0.2, f * W, y + ph, 0.35, 5.2, 'corinthian', marble)
      k.statue(-L * 0.2, f * W, y + ph + 5.2, 2.2, f === 0 ? GILT : BRONZE, false, false)
    }
    return k.out
  }
  if (L < 60 || !['renaissance', 'early_modern', 'industrial', 'modern'].includes(culture)) {
    // a memorial: a stepped plinth and a stele (a statue on it where statues were the custom)
    const bw = Math.max(1.5, Math.min(L, W))
    k.box(0, 0, y, bw, bw, Math.min(1.2, H * 0.15), shade(marble, 0.96), BIG_ASHLAR)
    k.box(0, 0, y + Math.min(1.2, H * 0.15), bw * 0.7, bw * 0.7, H * 0.35, marble, BIG_ASHLAR)
    if (STATUE_CULTURES.includes(culture) && H > 4) k.statue(0, 0, y + Math.min(1.2, H * 0.15) + H * 0.35, H * 0.45, BRONZE, false, false)
    else k.frustum(0, 0, y + Math.min(1.2, H * 0.15) + H * 0.35, bw * 0.4, bw * 0.25, H * 0.45, bw * 0.3, bw * 0.18, marble)
    return k.out
  }
  // a great stepped monument with a colonnade (the Vittoriano's kind), faces +v
  for (let i = 0; i < 4; i++) k.box(0, -i * W * 0.1, y + i * H * 0.1, L * (1 - i * 0.08), W * (1 - i * 0.2), H * 0.1, marble, BIG_ASHLAR)
  const top = y + H * 0.4
  k.row(-L * 0.42, -W * 0.25, L * 0.42, -W * 0.25, Math.max(8, Math.round(L / 5)), top, H * 0.45, 0.8, order, marble)
  k.box(0, -W * 0.35, top, L * 0.86, W * 0.15, H * 0.45, shade(marble, 0.97), BIG_ASHLAR)
  k.box(0, -W * 0.3, top + H * 0.45, L * 0.9, W * 0.3, H * 0.06, marble)
  for (const su of [-1, 1]) {
    k.box(su * L * 0.44, -W * 0.28, top, L * 0.1, W * 0.3, H * 0.55, marble, BIG_ASHLAR)
    k.statue(su * L * 0.44, -W * 0.28, top + H * 0.55, 6, BRONZE, true, false)
  }
  k.statue(0, W * 0.15, y + H * 0.2, 10, BRONZE, true)
  return k.out
}

/**
 * The Mexica skull rack (tzompantli), as excavated by the INAH in 2015-17 west of the Templo Mayor: a stone platform
 * with a timber rack of posts and crossbars strung with the skulls of the sacrificed, and round towers of skulls set in
 * lime mortar. Drawn as the structure seen from a distance: posts, bars and pale rows, no closer detail.
 */
function tzompantli(t: Look): Solid[] {
  const { k, p } = t
  const { L, W, H, y } = p
  const plat = Math.min(1.6, H * 0.3)
  k.box(0, 0, y, L, W, plat, '#d9d0bc', BIG_ASHLAR)
  const rows = 3, posts = Math.max(4, Math.round(L / 3))
  for (let r = 0; r < rows; r++) {
    const v = -W * 0.3 + (r * W * 0.6) / (rows - 1)
    for (let i = 0; i < posts; i++) k.box(-L * 0.42 + (i * L * 0.84) / (posts - 1), v, y + plat, 0.22, 0.22, H - plat, '#6b5038').detail = true
    for (let b = 0; b < 4; b++) {
      const yy = y + plat + 0.6 + b * (H - plat - 0.8) / 4
      k.box(0, v, yy, L * 0.84, 0.1, 0.1, '#6b5038').detail = true
      k.box(0, v, yy - 0.2, L * 0.82, 0.16, 0.18, '#e6dfcf').detail = true
    }
  }
  for (const su of [-1, 1]) k.cyl(su * (L / 2 - 3), 0, y + plat, 2.6, H * 0.9, '#e2dac8', 12)
  return k.out
}

function fountain(t: Look, nymphaeum: boolean): Solid[] {
  const { k, p, marble, order, culture, lm } = t
  const { L, W, H, y } = p
  if (/meta\s*sudans|sweating\s*cone/i.test(lm?.name ?? '')) {
    // the Meta Sudans before the Colosseum: a circular travertine basin surrounding a tall conical brick-and-marble meta
    const R = Math.min(L, W) / 2
    k.ring(y, R, R, 0.85, 1.25, marble, undefined, undefined, 24, ASHLAR)
    k.cyl(0, 0, y, R - 0.6, 0.85, WATER, 24)
    k.cyl(0, 0, y, R * 0.34, 2.2, marble, 16, undefined, BIG_ASHLAR)
    k.cyl(0, 0, y + 2.2, R * 0.28, H - 2.6, '#c68863', 18, 0.45, BRICK)
    k.dome(0, 0, y + H - 0.4, 0.65, 0.8, GILT, 10)
    return k.out
  }
  if (nymphaeum || (L > 22 && L > W * 1.3)) {
    // a backdrop: an apsed wall of niches with columns, water falling into a long basin (and the Trevi's kind)
    const baroque = culture === 'early_modern' || culture === 'renaissance'
    k.arcade(0, -W / 2 + 1.5, y, L, 3, H, Math.max(3, Math.round(L / 6)), Math.min(4, L / 8), H * 0.45, marble, 0, BIG_ASHLAR)
    k.row(-L / 2 + 1, -W / 2 + 3.4, L / 2 - 1, -W / 2 + 3.4, Math.max(4, Math.round(L / 6)) + 1, y + 1, H * 0.62, 0.5, order, marble)
    if (baroque) {
      k.box(0, -W / 2 + 1.5, y + H, L * 0.4, 3, H * 0.25, marble)
      k.statue(0, -W / 2 + 4.5, y + 1, 5.5, marble, false, false)
      for (let i = 0; i < 6; i++) k.dome((i - 2.5) * L * 0.12, -W / 2 + 6, y, 2.4, 1.8, '#cfc6b4', 6)
    }
    k.ring(y, L * 0.45, W * 0.38, 0.8, 1, marble, 0, Math.PI, 30, undefined, 0, -W * 0.05)
    k.box(0, W * 0.05, y + 0.1, L * 0.82, W * 0.55, 0.5, WATER)
    return k.out
  }
  // a round basin with a central piece
  const R = Math.max(1.5, Math.min(L, W) / 2)
  k.ring(y, R, R, 0.5, 0.9, marble, undefined, undefined, 20)
  k.cyl(0, 0, y, R - 0.4, 0.6, WATER, 18)
  k.cyl(0, 0, y, R * 0.18, H * 0.6, marble, 10)
  k.cyl(0, 0, y + H * 0.6, R * 0.45, 0.3, marble, 14, R * 0.25)
  return k.out
}

function altar(t: Look, shrine: boolean): Solid[] {
  const { k, p, marble, roof, order } = t
  const { L, W, H, y } = p
  if (shrine) {
    // an aedicula: two columns and a pediment over a niche
    k.box(0, 0, y, L, W, 0.6, marble)
    k.box(0, -W * 0.3, y + 0.6, L * 0.9, W * 0.35, H * 0.7, shade(marble, 0.95))
    k.row(-L * 0.38, W * 0.25, L * 0.38, W * 0.25, 2, y + 0.6, H * 0.6, 0.2, order, marble)
    k.gable(0, 0, y + 0.6 + H * 0.65, L + 0.3, W + 0.3, L * 0.18, roof, TILES, marble, Math.PI / 2)
    return k.out
  }
  // an altar enclosure on a podium (the Ara Pacis): marble walls with doors, the altar inside
  if (L > 8) {
    k.box(0, 0, y, L + 2, W + 2, 1, marble, BIG_ASHLAR)
    for (const sv of [-1, 1]) k.box(0, sv * (W / 2 - 0.4), y + 1, L, 0.8, H * 0.85, marble, BIG_ASHLAR)
    for (const su of [-1, 1]) for (const sv of [-1, 1]) k.box(su * (L / 2 - 0.4), sv * W * 0.3, y + 1, 0.8, W * 0.4, H * 0.85, marble, BIG_ASHLAR)
    k.box(0, 0, y + 1, L * 0.5, W * 0.45, H * 0.45, shade(marble, 0.96))
    return k.out
  }
  k.box(0, 0, y, L, W, H, marble, BIG_ASHLAR)
  return k.out
}

function mausoleum(t: Look, small: boolean): Solid[] {
  const { k, p, marble, culture, lm } = t
  const { L, W, H, y } = p
  if (small) {
    // a drum tomb on the road (Caecilia Metella) or a small house tomb
    if (L > 12) { k.box(0, 0, y, L, W, H * 0.3, marble, BIG_ASHLAR); k.cyl(0, 0, y + H * 0.3, L * 0.45, H * 0.6, marble, 20, undefined, BIG_ASHLAR); return k.out }
    k.box(0, 0, y, L, W, H * 0.7, marble, BIG_ASHLAR)
    k.gable(0, 0, y + H * 0.7, L + 0.3, W + 0.3, W * 0.2, '#c27a52', TILES, marble)
    return k.out
  }
  if (/hadrian|sant'angelo|castel/i.test(lm?.name ?? '') || W < L * 0.8) {
    // a square base, a great drum, and the mound and statue above (Hadrian's)
    k.box(0, 0, y, L, L, H * 0.25, marble, BIG_ASHLAR)
    k.cyl(0, 0, y + H * 0.25, L * 0.38, H * 0.45, shade(marble, 0.98), 32, undefined, BIG_ASHLAR)
    k.cyl(0, 0, y + H * 0.7, L * 0.38, H * 0.15, '#6f8a42', 24, L * 0.15, { k: SURF.foliage })
    k.cyl(0, 0, y + H * 0.85, L * 0.12, H * 0.08, marble, 16)
    k.statue(0, 0, y + H * 0.93, 5, BRONZE, true, false)
    return k.out
  }
  // concentric drums planted with cypresses, a statue on top (Augustus's)
  const R = L / 2
  k.cyl(0, 0, y, R, H * 0.3, marble, 36, undefined, BIG_ASHLAR)
  k.cyl(0, 0, y + H * 0.3, R * 0.95, H * 0.12, '#6f8a42', 32, R * 0.62, { k: SURF.foliage })
  k.cyl(0, 0, y + H * 0.42, R * 0.6, H * 0.25, marble, 28, undefined, BIG_ASHLAR)
  k.cyl(0, 0, y + H * 0.67, R * 0.6, H * 0.2, '#6f8a42', 24, R * 0.18, { k: SURF.foliage })
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; k.cyl(Math.cos(a) * R * 0.78, Math.sin(a) * R * 0.78, y + H * 0.3, 1.1, 9, '#41593a', 6, 0) }
  k.statue(0, 0, y + H * 0.87, 6, BRONZE, false, true)
  void culture
  return k.out
}

function stepPyramid(t: Look, ziggurat: boolean): Solid[] {
  const { k, p, stone, roof } = t
  const { L, W, H, y } = p
  const color = p.color ?? (ziggurat ? '#c9a876' : '#cfc3a6')
  const steps = ziggurat ? 3 : Math.max(4, Math.round(H / 6))
  for (let i = 0; i < steps; i++) {
    const kk = i / steps
    k.frustum(0, 0, y + kk * H, L * (1 - kk * 0.7), W * (1 - kk * 0.7), H / steps, L * (1 - (kk + 0.9 / steps) * 0.7), W * (1 - (kk + 0.9 / steps) * 0.7), shade(color, 1 - kk * 0.04), ziggurat ? BRICK : BIG_ASHLAR)
  }
  // the stair up the front and the shrine on top; a twin temple (towers: 2, like the Mexica Templo Mayor) has two stairs
  // and two shrines side by side, the one red and the other blue
  const twin = !ziggurat && t.lm?.towers === 2
  for (const v of twin ? [-W * 0.12, W * 0.12] : [0]) {
    k.frustum(L * 0.4, v, y, L * 0.25, W * (twin ? 0.11 : 0.18), H * 0.95, L * 0.06, W * (twin ? 0.08 : 0.14), shade(color, 0.9))
  }
  if (twin) {
    for (const [v, c] of [[-W * 0.12, '#a33a2a'], [W * 0.12, '#3f6f9f']] as const) {
      k.box(0, v, y + H, L * 0.24, W * 0.16, H * 0.2, '#e8dccb', { k: SURF.facade, s: 9, a: 4, b: 3, base: y + H })
      k.hip(0, v, y + H * 1.2, L * 0.28, W * 0.19, H * 0.12, c)
    }
  } else if (!ziggurat) {
    k.box(0, 0, y + H, L * 0.26, W * 0.24, H * 0.2, '#e8dccb', { k: SURF.facade, s: 9, a: 4, b: 3, base: y + H })
    k.hip(0, 0, y + H * 1.2, L * 0.3, W * 0.28, H * 0.1, roof)
  } else k.box(0, 0, y + H, L * 0.22, W * 0.22, H * 0.15, '#3f6f9f')
  void stone
  return k.out
}

// --- churches, mosques, towers, castles -----------------------------------------------------------------

function church(t: Look, cathedral: boolean): Solid[] {
  const { k, p, culture, pal, lm, marble, roof } = t
  const { L, W, H, y } = p
  const style = (lm?.style ?? '').toLowerCase()
  const gothic = cathedral && (style.includes('gothic') || (!style && culture === 'medieval' && W > 30))
  // a Gothic church built late (Saint-Eustache, Saint-Étienne-du-Mont) stays Gothic
  const baroque = !style.includes('gothic') && (style.includes('baroque') || style.includes('renaissance') || culture === 'renaissance' || culture === 'early_modern')
  // a medieval stone church (a Gothic or Norman parish church, not only a cathedral) is faced in stone, not brick
  const stoneStyle = gothic || style.includes('gothic') || style.includes('norman') || style.includes('romanesque') || style.includes('perpendicular')
  const wall = p.color ?? (baroque ? '#ece2d0' : stoneStyle ? '#cfc7b6' : '#d9b48f')
  const brick = !baroque && !stoneStyle && (culture === 'medieval' || culture === 'byzantine' || culture === 'roman')
  const wallSurf: Surface = brick ? BRICK : { k: SURF.facade, s: 9, a: H, b: 6, base: y }
  const naveW = W * (gothic ? 0.36 : 0.42), aisleW = (W - naveW) / 2
  const naveH = H * (gothic ? 0.8 : 0.72)
  const front = L / 2, back = -L / 2
  const towerAt = lm?.tower_at ?? 'side'
  // English churches (a tower on the west front or over the crossing) end square in the east; others in an apse
  const squareEnd = towerAt !== 'side' && !baroque
  // the nave and aisles, front at +u, apse at -u
  k.box(0, 0, y, L, naveW, naveH, wall, wallSurf)
  // stone churches of the north were roofed in slate or lead, not tile
  const roofC = lm?.roof_color ?? (stoneStyle ? '#5f6870' : roof)
  const roofS = stoneStyle || (lm?.roof_color && !/^#[a-c]/i.test(lm.roof_color)) ? SLATE : TILES
  k.gable(0, 0, y + naveH, L + 0.6, naveW + 1, naveW * (gothic ? 0.5 : 0.24), roofC, roofS, wall)
  for (const sv of [-1, 1]) {
    const v = sv * (naveW / 2 + aisleW / 2)
    k.box(0, v, y, L * 0.98, aisleW, naveH * 0.55, shade(wall, 0.97), wallSurf)
    k.gable(0, v, y + naveH * 0.55, L, aisleW + 0.6, aisleW * 0.2, roofC, roofS, shade(wall, 0.97))
    if (gothic) {
      // flying buttresses along the aisles
      for (let i = 0; i < Math.round(L / 9); i++) {
        const u = back + 6 + i * 9
        k.box(u, sv * (W / 2 + 1), y, 2, 2.4, naveH * 0.7, shade(wall, 0.95))
        k.box(u, sv * (naveW / 2 + aisleW * 0.55), y + naveH * 0.7, 1.2, aisleW * 1.1, 1.2, shade(wall, 0.95), undefined, undefined, 0)
      }
    }
  }
  // the apse
  if (!squareEnd) {
    k.cyl(back, 0, y, naveW / 2, naveH * 0.85, wall, 14, undefined, wallSurf)
    // a Gothic chevet under a conical roof, a Romanesque or Byzantine apse under its half-dome
    if (gothic || style.includes('gothic')) k.cyl(back, 0, y + naveH * 0.85, naveW / 2 + 0.4, naveW * 0.45, roofC, 14, 0, roofS)
    else k.dome(back, 0, y + naveH * 0.85, naveW / 2, naveW * 0.3, roofC, 14, roofS)
  }
  // a transept and a dome at the crossing for Renaissance and Baroque churches
  const domeD = lm?.dome_diameter_m ?? (baroque ? Math.min(W * 0.8, naveW * 1.6) : 0)
  if (domeD > 0 || cathedral) {
    const tu = back + L * 0.22
    k.box(tu, 0, y, naveW * 1.2, W * 1.35, naveH, wall, wallSurf)
    k.gable(tu, 0, y + naveH, W * 1.4, naveW * 1.25, naveW * (gothic ? 0.5 : 0.24), roofC, roofS, wall, Math.PI / 2)
    if (domeD > 0) {
      const R = domeD / 2
      if (domeD >= 28) {
        // a great dome (St Peter's, St Paul's): a high drum ringed with a colonnade and an attic, the dome, and a
        // lantern as tall as the dome is high
        const drumH = R * 2, base = y + naveH
        k.cyl(tu, 0, base, R * 1.12, drumH * 0.62, wall, 28, undefined, { k: SURF.facade, s: 9, a: drumH * 0.62, b: 3.5, base })
        const nc = Math.max(16, Math.round((Math.PI * 2 * R * 1.2) / 3.2))
        for (let i = 0; i < nc; i++) {
          const a = (i / nc) * Math.PI * 2
          k.col(tu + Math.cos(a) * R * 1.22, Math.sin(a) * R * 1.22, base, Math.max(0.5, R * 0.045), drumH * 0.6, 'corinthian', wall)
        }
        k.cyl(tu, 0, base + drumH * 0.62, R * 1.02, drumH * 0.38, shade(wall, 0.97), 28, undefined, { k: SURF.facade, s: 4, a: drumH * 0.38, b: 3, base: base + drumH * 0.62 })
        k.dome(tu, 0, base + drumH, R, R * 1.45, LEAD_GREY, 28, LEAD)
        const lt = base + drumH + R * 1.4
        k.cyl(tu, 0, lt, R * 0.2, R * 0.85, wall, 12, undefined, { k: SURF.facade, s: 6, a: R * 0.4, b: 1.5, base: lt })
        k.cyl(tu, 0, lt + R * 0.85, R * 0.22, R * 0.3, LEAD_GREY, 12, 0.06)
        k.cyl(tu, 0, lt + R * 1.15, R * 0.05, R * 0.35, '#d4ad57', 6, 0.01)
      } else {
        k.cyl(tu, 0, y + naveH, R * 1.05, R * 0.75, wall, 24, undefined, { k: SURF.facade, s: 4, a: R * 0.75, b: 3.5, base: y + naveH })
        k.dome(tu, 0, y + naveH + R * 0.75, R, R * 1.15, LEAD_GREY, 24, LEAD)
        k.cyl(tu, 0, y + naveH + R * 1.9, R * 0.16, R * 0.4, wall, 10)
        k.cyl(tu, 0, y + naveH + R * 2.3, R * 0.18, R * 0.2, LEAD_GREY, 10, 0.05)
      }
    }
  }
  // the façade (a Gothic cathedral's pair of west towers unless the plan places its towers itself)
  if (gothic && towerAt === 'side') {
    // a French cathedral's towers end flat behind a balustrade, their spires never built (Notre-Dame, Reims, Amiens)
    const flatTop = style.includes('flat')
    for (const sv of [-1, 1]) {
      const th = lm?.tower_height_m ?? H * 1.35
      const tv = sv * (naveW / 2 + aisleW * 0.4)
      const tw = flatTop ? Math.max(11, aisleW * 1.2) : 11
      k.box(front - tw / 2, tv, y, tw, aisleW * 0.95, th, wall, { k: SURF.facade, s: 6, a: 6, b: 3, base: y })
      if (flatTop) {
        // the belfry stage: two tall lancets on each face, deep in shadow, and the gallery under them
        const by = y + th * 0.62, bh = th * 0.3, td = aisleW * 0.95
        k.arcade(front - tw / 2, tv + (sv * td) / 2 + sv * 0.05, by, tw * 0.9, 0.5, bh, 2, tw * 0.26, bh * 0.72, shade(wall, 0.9))
        k.arcade(front + 0.05, tv, by, td * 0.9, 0.5, bh, 2, td * 0.26, bh * 0.72, shade(wall, 0.9), Math.PI / 2)
        k.box(front - tw / 2, tv, by - 2.2, tw + 0.5, td + 0.5, 1.2, shade(wall, 0.93))
        k.box(front - tw / 2, tv, y + th, tw + 0.6, aisleW * 0.95 + 0.6, 0.5, shade(wall, 0.94))
        for (const [du, dv] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) k.box(front - tw / 2 + du * (tw / 2 - 0.4), tv + dv * (aisleW * 0.47 - 0.4), y + th + 0.5, 0.8, 0.8, 1.6, wall)
      } else k.pyr(front - 5, tv, y + th, 10, aisleW * 0.9, H * 0.55, '#6a7078', SLATE)
    }
    if (flatTop) {
      // the screen between the towers: the gallery over the rose
      k.box(front - 2, 0, y, 4, naveW, naveH * 1.08, wall, { k: SURF.facade, s: 6, a: 6, b: 3, base: y })
    }
    k.cyl(front + (flatTop ? 0.1 : 0.3), 0, y + naveH * 0.55, naveW * 0.3, 0.4, '#5f6f8f', 20)
  } else if (baroque) {
    // a two-storey front with a pediment and volutes
    k.box(front - 1, 0, y, 2.4, W * 0.98, naveH * 0.55, shade(wall, 1.02), { k: SURF.facade, s: 9, a: naveH * 0.55, b: 5, base: y, stoneBase: true })
    k.box(front - 1, 0, y + naveH * 0.55, 2.4, naveW * 1.05, naveH * 0.45, shade(wall, 1.02))
    for (const sv of [-1, 1]) k.frustum(front - 1, sv * (naveW * 0.62), y + naveH * 0.55, 2.4, aisleW * 0.8, naveH * 0.25, 2.4, 0.4, shade(wall, 1.0))
    k.gable(front - 1, 0, y + naveH, naveW * 1.05, 2.6, naveW * 0.2, marble, TILES, shade(wall, 1.04), Math.PI / 2)
  } else if (towerAt !== 'west') {
    k.box(front + 2, 0, y, 4, W * 0.9, naveH * 0.42, shade(wall, 0.98), wallSurf)
  }
  if (towerAt === 'side' && lm?.spire_height_m && stoneStyle) {
    // a flèche: a slender spire of oak and lead on the ridge, over the crossing or the middle of the roof
    const fu = domeD > 0 || cathedral ? back + L * 0.22 : (front + back) / 2 + L * 0.08
    const ridge = y + naveH + naveW * (gothic ? 0.5 : 0.24)
    const fh = Math.max(6, y + lm.spire_height_m - ridge)
    const fr = Math.max(1.2, naveW * 0.12)
    k.cyl(fu, 0, ridge - naveW * 0.15, fr, fh * 0.18, '#5d636a', 8, undefined, LEAD)
    k.cyl(fu, 0, ridge - naveW * 0.15 + fh * 0.18, fr, fh * 0.82, '#5d636a', 8, 0.08, LEAD)
  }
  if (towerAt !== 'side') {
    const steeple = baroque
    const spire = lm?.spire_height_m
    if (towerAt === 'crossing') {
      const tu = back + L * 0.22
      const tw = naveW * 1.05
      churchTower(k, tu, 0, y, tw, lm?.tower_height_m ?? naveH * 1.9, spire, wall, steeple)
    }
    const n = towerAt === 'west' ? (lm?.towers ?? 1) : (lm?.towers ?? 0)
    for (let i = 0; i < n; i++) {
      const tw = n === 1 ? Math.max(5, naveW * 0.85) : Math.max(5, aisleW * 0.95)
      const tv = n === 1 ? 0 : (i % 2 ? -1 : 1) * (naveW / 2 + aisleW * 0.45)
      churchTower(k, front - tw / 2, tv, y, tw, lm?.tower_height_m ?? Math.max(naveH * 1.5, naveH + 10), spire, wall, steeple)
    }
    void pal
    return k.out
  }
  // the campanile
  const towers = lm?.towers ?? (gothic ? 0 : 1)
  for (let i = 0; i < towers; i++) {
    const th = Math.max(H * 1.3, naveH + 12)
    const tv = (i % 2 ? -1 : 1) * (W / 2 + 3)
    const tu = front - 6 - Math.floor(i / 2) * 10
    const tw = Math.max(5, W * 0.18)
    k.box(tu, tv, y, tw, tw, th * 0.55, brick ? '#c48a68' : wall, brick ? BRICK : wallSurf)
    for (let j = 0; j < 3; j++) k.arcade(tu, tv + tw / 2 + 0.02, y + th * (0.55 + j * 0.13), tw, 0.6, th * 0.13, 2, tw * 0.28, th * 0.06, brick ? '#c48a68' : wall)
    k.box(tu, tv, y + th * 0.55, tw - 0.6, tw - 0.6, th * 0.39, brick ? '#c48a68' : wall, brick ? BRICK : undefined)
    k.pyr(tu, tv, y + th * 0.94, tw + 0.6, tw + 0.6, th * 0.1, roof, TILES)
  }
  void pal
  return k.out
}

/**
 * A church tower standing on the church: a medieval one with battlements and corner pinnacles (and a lead spire
 * when the plan gives one, as on Old St Paul's), or a Wren steeple — a belfry stage over the tower, diminishing
 * stages above it and an obelisk spire up to the steeple's top
 */
function churchTower(k: Kit, u: number, v: number, y: number, tw: number, th: number, spireTop: number | undefined, wall: string, steeple: boolean) {
  const surf: Surface = { k: SURF.facade, s: 6, a: Math.max(4, th / 6), b: Math.max(2.5, tw / 2.5), base: y }
  k.box(u, v, y, tw, tw, th, wall, surf)
  const top = y + th
  if (steeple) {
    // the belfry with its arched openings, then stages each narrower, then the obelisk
    const rise = Math.max(8, (spireTop ?? y + th * 1.8) - top)
    let yy = top, w = tw * 0.82
    k.box(u, v, yy, tw + 0.4, tw + 0.4, 0.6, shade(wall, 0.95))
    yy += 0.6
    for (const [f, hf] of [[0.82, 0.22], [0.6, 0.18], [0.42, 0.14]] as const) {
      w = tw * f
      const h = rise * hf
      k.box(u, v, yy, w, w, h, wall, { k: SURF.facade, s: 6, a: h, b: Math.max(1.5, w / 2), base: yy })
      k.box(u, v, yy + h, w + 0.5, w + 0.5, 0.4, shade(wall, 0.95))
      yy += h + 0.4
    }
    k.cyl(u, v, yy, w * 0.32, Math.max(2, (spireTop ?? yy + rise * 0.4) - yy), LEAD_GREY, 8, 0.04)
    return
  }
  // battlements along the four edges and a pinnacle at each corner
  for (const [u0, v0, u1, v1] of [[-1, -1, 1, -1], [-1, 1, 1, 1], [-1, -1, -1, 1], [1, -1, 1, 1]]) {
    k.merlons(u + (u0 * tw) / 2, v + (v0 * tw) / 2, u + (u1 * tw) / 2, v + (v1 * tw) / 2, top, 0.5, wall, 0.8)
  }
  for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    k.box(u + (su * (tw - 0.8)) / 2, v + (sv * (tw - 0.8)) / 2, top, 0.8, 0.8, 1.6, wall)
    k.pyr(u + (su * (tw - 0.8)) / 2, v + (sv * (tw - 0.8)) / 2, top + 1.6, 0.9, 0.9, 1.8, wall)
  }
  if (spireTop && spireTop > top + 4) k.cyl(u, v, top, tw * 0.42, spireTop - top, LEAD_GREY, 8, 0.05, LEAD)
}

function monastery(t: Look): Solid[] {
  const { k, p, pal } = t
  const { L, W, H, y } = p
  // the church along one side, the cloister court with its arcade, ranges of buildings round it
  const churchW = W * 0.3
  const sub: Placed = { ...p, c: k.at(0, W / 2 - churchW / 2), L, W: churchW }
  const c = church({ ...t, k: new Kit(sub), p: sub }, false)
  k.out.push(...c)
  const cw = W - churchW
  const wall = pal.walls[0]
  for (const [u, v, w, d] of [[0, -W / 2 + 6, L, 12], [-L / 2 + 6, -churchW / 2, 12, cw - 12], [L / 2 - 6, -churchW / 2, 12, cw - 12]] as const) {
    k.box(u, v, y, w, d, H * 0.45, wall, { k: SURF.facade, s: 4, a: H * 0.22, b: 4, base: y, stoneBase: true })
    k.hip(u, v, y + H * 0.45, w + 0.6, d + 0.6, Math.min(w, d) * 0.2, pal.roofs[0])
  }
  k.box(0, -churchW / 2, y + 0.1, L - 26, cw - 26, 0.2, '#8fa058')
  return k.out
}

function mosque(t: Look): Solid[] {
  const { k, p, lm, culture } = t
  const { L, W, H, y } = p
  const wall = p.color ?? '#ece2d0'
  const ottoman = culture === 'ottoman' || (lm?.style ?? '').toLowerCase().includes('ottoman')
  // the prayer hall at the back (-u), the courtyard with its arcades in front
  const hallL = L * 0.55
  k.box(-L / 2 + hallL / 2, 0, y, hallL, W, H * 0.45, wall, { k: SURF.facade, s: 9, a: H * 0.45, b: 5, base: y })
  const D = lm?.dome_diameter_m ?? Math.min(hallL, W) * 0.55
  const hu = -L / 2 + hallL / 2
  k.cyl(hu, 0, y + H * 0.45, D * 0.55, H * 0.1, wall, 20)
  k.dome(hu, 0, y + H * 0.55, D / 2, D * 0.45, ottoman ? LEAD_GREY : '#7fa8b0', 24, LEAD)
  if (ottoman) for (const su of [-1, 1]) k.dome(hu + su * D * 0.55, 0, y + H * 0.45, D * 0.32, D * 0.28, LEAD_GREY, 16, LEAD)
  const cL = L - hallL
  const cu = L / 2 - cL / 2
  for (const sv of [-1, 1]) k.arcade(cu, sv * (W / 2 - 1), y, cL, 2, H * 0.25, Math.max(4, Math.round(cL / 4)), 2.6, H * 0.12, wall, 0)
  k.arcade(L / 2 - 1, 0, y, W, 2, H * 0.25, Math.max(4, Math.round(W / 4)), 2.6, H * 0.12, wall, Math.PI / 2)
  k.box(cu, 0, y + 0.1, cL - 4, W - 4, 0.15, '#e2d8c4', undefined, MARBLE_FLOOR)
  k.cyl(cu, 0, y, 2, 1.2, '#7fa8b0', 8)
  // the minarets
  const n = lm?.towers ?? (ottoman ? 4 : 1)
  const spots: V2[] = [[-L / 2, -W / 2], [-L / 2, W / 2], [L / 2, -W / 2], [L / 2, W / 2], [0, -W / 2], [0, W / 2]]
  for (let i = 0; i < n; i++) {
    const [u, v] = spots[i % spots.length]
    // an Ottoman minaret: a slender fluted shaft on a square base, two or three balconies (şerefe) on corbels, and a
    // tall lead-sheathed pencil cone; an older one a stouter shaft with one balcony and a small cap
    const mh = ottoman ? H * 2.1 : H * 1.6, r = ottoman ? 1.55 : 2.2
    k.box(u, v, y, r * 2.6, r * 2.6, mh * 0.12, wall)
    k.cyl(u, v, y + mh * 0.12, r * 1.15, mh * 0.04, wall, 12, r)
    k.cyl(u, v, y + mh * 0.16, r, mh * 0.68, wall, 12, r * 0.92)
    for (const f of ottoman ? [0.5, 0.66] : [0.62]) {
      k.cyl(u, v, y + mh * f - 0.8, r * 0.95, 0.8, shade(wall, 0.92), 12, r * 1.5)
      k.cyl(u, v, y + mh * f, r * 1.55, 0.5, wall, 12)
      k.cyl(u, v, y + mh * f + 0.5, r * 1.5, 1.0, shade(wall, 1.03), 12, r * 1.5)
    }
    k.cyl(u, v, y + mh * 0.84, r * 0.85, mh * 0.03, wall, 12)
    k.cyl(u, v, y + mh * 0.87, r * 1.05, ottoman ? mh * 0.2 : mh * 0.12, ottoman ? LEAD_GREY : '#7fa8b0', 12, 0)
    k.cyl(u, v, y + mh * (ottoman ? 1.07 : 0.99), 0.12, 2.2, '#c9a44a', 4)
  }
  return k.out
}

function synagogue(t: Look): Solid[] {
  const { k, p, lm } = t
  const { L, W, H, y } = p
  const wall = p.color ?? '#e9dcc4'
  k.box(0, 0, y, L, W, H * 0.6, wall, { k: SURF.facade, s: 4, a: H * 0.3, b: 4, base: y, stoneBase: true, front: 1 })
  if (lm?.roof === 'dome' || (lm?.style ?? '').match(/eclectic|assyr|babylon|dome/i)) {
    k.box(0, 0, y + H * 0.6, W * 0.6, W * 0.6, H * 0.12, wall)
    k.pyr(0, 0, y + H * 0.72, W * 0.62, W * 0.62, H * 0.28, '#a8b4b8', LEAD)
  } else k.hip(0, 0, y + H * 0.6, L + 0.6, W + 0.6, W * 0.18, '#c27a52')
  return k.out
}

function pagoda(t: Look): Solid[] {
  const { k, p, roof } = t
  const { L, W, H, y } = p
  const tiers = 5
  for (let i = 0; i < tiers; i++) {
    const s = 1 - (i / tiers) * 0.5
    const yy = y + (i * H) / tiers
    k.box(0, 0, yy, L * s * 0.65, W * s * 0.65, (H / tiers) * 0.68, '#a33a2a', { k: SURF.facade, s: 8, a: (H / tiers) * 0.68, b: 2.5, base: yy })
    k.pyr(0, 0, yy + (H / tiers) * 0.62, L * s * 1.15, W * s * 1.15, (H / tiers) * 0.38, roof, SLATE)
  }
  k.cyl(0, 0, y + H, 0.35, 6, GILT, 6, 0.1)
  return k.out
}

function tower(t: Look): Solid[] {
  const { k, p, culture, pal, lm } = t
  const { L, W, H, y } = p
  if ((lm?.style ?? '').includes('eiffel')) return eiffelTower(t)
  if ((lm?.style ?? '').includes('gothic') && (culture === 'industrial' || culture === 'modern')) return clockTower(t)
  if (culture === 'modern' || culture === 'future' || culture === 'industrial') return skyscraper(t)
  const st = (lm?.style ?? '').toLowerCase()
  const stone = p.color ?? '#d6cbb3'
  if (st.includes('round')) {
    // a round tower with a conical slate roof (the towers of the Conciergerie, the Tour de Nesle)
    turret(k, 0, 0, y, Math.min(L, W) / 2, H, stone)
    return k.out
  }
  if (st.includes('donjon')) {
    // a square keep with round turrets at its corners and a tall roof (the Temple's tower, the Louvre's keep)
    k.box(0, 0, y, L, W, H, stone, { k: SURF.facade, s: 6, a: 5, b: 3, base: y })
    k.pyr(0, 0, y + H, L + 0.6, W + 0.6, Math.min(L, W) * 0.75, SLATE_GREY, SLATE)
    const r = Math.min(L, W) * 0.2
    for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) turret(k, (su * L) / 2, (sv * W) / 2, y, r, H * 1.04, stone)
    return k.out
  }
  if (st.includes('belfry')) {
    // a Gothic bell tower standing alone (the Tour Saint-Jacques): the church's tower with its pinnacles
    churchTower(k, 0, 0, y, Math.min(L, W), H * 0.93, undefined, stone, false)
    return k.out
  }
  // a medieval tower house of brick, battered at the foot, with merlons
  const brick = p.color ?? (culture === 'medieval' ? '#c48a68' : pal.stone)
  k.frustum(0, 0, y, L * 1.08, W * 1.08, H * 0.2, L, W, brick, BRICK)
  k.box(0, 0, y + H * 0.2, L, W, H * 0.8, brick, { k: SURF.facade, s: 6, a: 5, b: 3.2, base: y })
  k.box(0, 0, y + H, L + 0.6, W + 0.6, 0.6, shade(brick, 0.92))
  k.merlons(-L / 2, -W / 2, L / 2, -W / 2, y + H + 0.6, 0.6, brick)
  k.merlons(-L / 2, W / 2, L / 2, W / 2, y + H + 0.6, 0.6, brick)
  k.merlons(-L / 2, -W / 2, -L / 2, W / 2, y + H + 0.6, 0.6, brick)
  k.merlons(L / 2, -W / 2, L / 2, W / 2, y + H + 0.6, 0.6, brick)
  return k.out
}

/**
 * A lattice tower of puddled iron on four splayed legs (Eiffel's, 1889): the legs in stepped pieces leaning in to the
 * first platform with its arches between them, the second stage's four piers, the long tapering shaft, the top with its
 * lantern and antennas; painted Eiffel brown
 */
function eiffelTower(t: Look): Solid[] {
  const { k, p } = t
  const { L, H, y } = p
  const iron = p.color ?? '#6b5847'
  const dark = shade(iron, 0.85)
  const scale = H / 330
  const P1 = 57 * scale, P2 = 116 * scale, P3 = 276 * scale
  const base = L / 2
  // the four legs: each a stack of short frustums stepping inward as they rise
  const legW = L * 0.2
  const steps = 6
  for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    for (let i = 0; i < steps; i++) {
      const f0 = i / steps, f1 = (i + 1) / steps
      const off0 = base - legW / 2 - (base * 0.42) * f0, off1 = base - legW / 2 - (base * 0.42) * f1
      const off = (off0 + off1) / 2
      const w0 = legW * (1 - 0.35 * f0), w1 = legW * (1 - 0.35 * f1)
      k.frustum(su * off, sv * off, y + P1 * f0, w0, w0, P1 / steps + 0.4, w1, w1, i % 2 ? iron : dark)
    }
  }
  // the first platform and its arches between the legs
  const p1w = L * 0.56
  k.box(0, 0, y + P1, p1w, p1w, 6 * scale + 1, iron)
  for (const [u, v, turn] of [[0, -p1w / 2, 0], [0, p1w / 2, 0], [-p1w / 2, 0, Math.PI / 2], [p1w / 2, 0, Math.PI / 2]] as const) {
    k.arcade(u, v, y + P1 * 0.55, p1w * 0.9, 0.8, P1 * 0.45, 1, p1w * 0.6, P1 * 0.3, dark, turn)
  }
  // the second stage: four piers leaning in to the second platform
  const s2 = p1w * 0.82, pw = s2 * 0.22
  for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    for (let i = 0; i < 3; i++) {
      const f0 = i / 3, f1 = (i + 1) / 3
      const off = (s2 / 2 - pw / 2) * (1 - 0.32 * (f0 + f1) / 2)
      k.frustum(su * off, sv * off, y + P1 + (P2 - P1) * f0 + 1, pw, pw, (P2 - P1) / 3 + 0.4, pw * 0.85, pw * 0.85, i % 2 ? iron : dark)
    }
  }
  const p2w = s2 * 0.62
  k.box(0, 0, y + P2, p2w, p2w, 4 * scale + 0.8, iron)
  // the shaft, tapering to the top
  k.frustum(0, 0, y + P2 + 4 * scale, p2w * 0.72, p2w * 0.72, (P3 - P2) * 0.55, p2w * 0.42, p2w * 0.42, dark)
  k.frustum(0, 0, y + P2 + (P3 - P2) * 0.55, p2w * 0.42, p2w * 0.42, (P3 - P2) * 0.45, p2w * 0.22, p2w * 0.22, iron)
  k.box(0, 0, y + P3, p2w * 0.32, p2w * 0.32, 6 * scale, iron)
  k.cyl(0, 0, y + P3 + 6 * scale, p2w * 0.09, (H - P3) * 0.7, '#9a9da2', 8, p2w * 0.05)
  return k.out
}

/**
 * A Victorian Gothic clock tower (the Elizabeth Tower): a panelled shaft, a wider clock stage with a dial on each face,
 * the belfry, and a steep iron spire with pinnacles at its foot
 */
function clockTower(t: Look): Solid[] {
  const { k, p } = t
  const { L, W, H, y } = p
  const stone = p.color ?? '#d6c49b'
  const shaft = H * 0.58
  k.box(0, 0, y, L, W, shaft, stone, { k: SURF.facade, s: 6, a: Math.max(4, shaft / 10), b: Math.max(1.5, L / 4), base: y })
  const cs = y + shaft, ch = H * 0.12
  k.box(0, 0, cs, L * 1.12, W * 1.12, ch, stone, { k: SURF.facade, s: 9, a: ch, b: L, base: cs })
  // the four dials, gilt-framed opal glass
  for (const [u, v, w, d] of [[L * 0.57, 0, 0.3, W * 0.8], [-L * 0.57, 0, 0.3, W * 0.8], [0, W * 0.57, L * 0.8, 0.3], [0, -W * 0.57, L * 0.8, 0.3]] as const) {
    k.box(u, v, cs + ch * 0.1, w, d, ch * 0.8, '#f2ecd8')
    k.box(u * 1.01, v * 1.01, cs + ch * 0.46, w * 1.05, d * 1.05, ch * 0.08, '#2f2a26')
  }
  const bs = cs + ch, bh = H * 0.1
  k.arcade(0, 0, bs, L * 0.96, W * 0.96, bh, 3, L * 0.18, bh * 0.6, stone)
  const rs = bs + bh
  for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k.pyr(su * L * 0.42, sv * W * 0.42, rs, 1.4, 1.4, H * 0.06, '#c9a95a')
  k.pyr(0, 0, rs, L * 0.9, W * 0.9, H - (rs - y) - H * 0.04, '#5f6870', SLATE)
  k.cyl(0, 0, y + H * 0.96, 0.3, H * 0.04, '#c9a95a', 6, 0.05)
  return k.out
}

/**
 * A Victorian Gothic palace on a river (Barry and Pugin's Palace of Westminster): long ranges round courts behind a
 * panelled river front set with pinnacles, the great square tower at one end (the Victoria Tower, 98 m), the octagonal
 * central lantern with its spire, and steep iron roofs
 */
function gothicPalace(t: Look): Solid[] {
  const { k, p } = t
  const { L, W, H, y } = p
  const stone = p.color ?? '#d6c49b'
  const surf: Surface = { k: SURF.facade, s: 6, a: H / 5, b: 3.2, base: y }
  // three long ranges and the cross ranges between them
  for (const v of [-W * 0.38, 0, W * 0.38]) {
    k.box(0, v, y, L, W * 0.2, H, stone, surf)
    k.gable(0, v, y + H, L, W * 0.2 + 0.6, W * 0.06, '#5f6870', SLATE, stone)
  }
  for (let i = 0; i < 6; i++) {
    const u = -L / 2 + (L * (i + 0.5)) / 6
    k.box(u, 0, y, 9, W * 0.8, H * 0.92, stone, surf)
  }
  // pinnacles along the river front and its parapet
  for (let u = -L / 2 + 2; u <= L / 2 - 2; u += 6) {
    k.box(u, -W * 0.48, y + H, 0.8, 0.8, 2.2, stone)
    k.pyr(u, -W * 0.48, y + H + 2.2, 0.9, 0.9, 1.8, stone)
  }
  // the Victoria Tower at the south end and the central lantern
  const vt = Math.min(24, W * 0.35)
  k.box(-L / 2 + vt / 2 + 2, W * 0.15, y, vt, vt, H * 3.1, stone, { k: SURF.facade, s: 6, a: 6, b: 3, base: y })
  for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    k.cyl(-L / 2 + vt / 2 + 2 + (su * vt) / 2, W * 0.15 + (sv * vt) / 2, y + H * 3.1, 1.1, 5, stone, 8, 0.2)
  }
  k.cyl(L * 0.02, 0, y, 9, H * 2.1, stone, 8, undefined, { k: SURF.facade, s: 6, a: 6, b: 2.5, base: y })
  k.cyl(L * 0.02, 0, y + H * 2.1, 8, H * 0.9, '#5f6870', 8, 0.4, SLATE)
  return k.out
}

function lighthouse(t: Look): Solid[] {
  const { k, p, marble } = t
  const { L, H, y } = p
  // three stages: square, octagonal, round, and the fire at the top (the Pharos)
  k.frustum(0, 0, y, L, L, H * 0.55, L * 0.88, L * 0.88, marble, BIG_ASHLAR)
  k.cyl(0, 0, y + H * 0.55, L * 0.36, H * 0.27, marble, 8, L * 0.32, BIG_ASHLAR)
  k.cyl(0, 0, y + H * 0.82, L * 0.18, H * 0.12, marble, 12)
  k.cyl(0, 0, y + H * 0.94, L * 0.16, H * 0.04, '#e89a3a', 10)
  k.statue(0, 0, y + H * 0.98, 6, BRONZE, false, false)
  return k.out
}

function castle(t: Look, type: LandmarkType): Solid[] {
  const { k, p, stone, culture, pal, lm } = t
  const { L, W, H, y } = p
  if (lm?.style === 'concentric') return concentricCastle(t)
  if (lm?.style === 'bastille') return bastille(t)
  if (lm?.style === 'bastioned') return bastionedFort(t)
  if (lm?.style === 'ring-roof') {
    // a low roof of slate over a round fort's ring, on a drum of windows, with a lantern (Castle Garden, 1845-1941)
    const R = Math.min(L, W) / 2
    k.cyl(0, 0, y + H, R * 0.96, 3, '#d8cfbf', 36)
    k.cyl(0, 0, y + H + 3, R + 0.6, R * 0.32, p.color ?? '#6f7378', 36, R * 0.14, LEAD)
    k.cyl(0, 0, y + H + 3 + R * 0.32, R * 0.14, 3, '#d8cfbf', 12)
    k.cyl(0, 0, y + H + 6 + R * 0.32, R * 0.17, 2.5, p.color ?? '#6f7378', 12, 0.2)
    return k.out
  }
  if (lm?.style === 'round') {
    // a round fort of the 1800s (Castle Clinton, Castle Williams): a ring of sandstone with gun ports, open inside
    const R = Math.min(L, W) / 2
    k.ring(y, R, R, Math.max(2.5, R * 0.12), H, p.color ?? stone, undefined, undefined, 36, ASHLAR)
    k.ellipseArcade(y + H * 0.35, R + 0.05, R + 0.05, H * 0.35, Math.round((Math.PI * 2 * R) / 7), 0.6, shade(p.color ?? stone, 0.9), 0, Math.PI * 2, 0.3, 0.6)
    k.ring(y + H, R + 0.3, R + 0.3, Math.max(2.8, R * 0.13), 0.6, shade(p.color ?? stone, 0.95), undefined, undefined, 36)
    return k.out
  }
  const roman = culture === 'roman' || culture === 'byzantine'
  const wallH = type === 'barracks' ? Math.max(6, H * 0.6) : type === 'castle' ? H * 0.6 : H
  const T = 3.5
  for (const [u, v, w, d] of [[0, -W / 2, L, T], [0, W / 2, L, T], [-L / 2, 0, T, W], [L / 2, 0, T, W]] as const) {
    k.box(u, v, y, w, d, wallH, stone, roman ? BRICK : ASHLAR)
    k.merlons(u - w / 2 + (w > d ? 0 : 0), v, u + w / 2, v, y + wallH, T * 0.4, stone)
  }
  for (const [u, v] of [[-L / 2, -W / 2], [L / 2, -W / 2], [L / 2, W / 2], [-L / 2, W / 2]] as V2[]) {
    if (roman) k.box(u, v, y, 7, 7, wallH * 1.3, shade(stone, 0.96), BRICK)
    else {
      k.cyl(u, v, y, 6, wallH * 1.3, shade(stone, 0.96), 12, undefined, ASHLAR)
      // French and English castles roofed their towers in slate or lead, not tile
      if (type === 'castle') k.cyl(u, v, y + wallH * 1.3, 6.5, 9, culture === 'medieval' ? SLATE_GREY : pal.roofs[0], 12, 0, SLATE)
    }
  }
  if (type === 'barracks') {
    // rows of barrack blocks inside the camp
    const rows = Math.max(2, Math.floor((W - 20) / 16))
    for (let i = 0; i < rows; i++) {
      const v = -W / 2 + 14 + i * 16
      k.box(0, v, y, L - 20, 8, 5, pal.walls[0], { k: SURF.facade, s: 1, a: 5, b: 4, base: y })
      k.gable(0, v, y + 5, L - 19, 9, 2, pal.roofs[0])
    }
  } else if (type === 'castle' && !(lm?.style ?? '').includes('keep-apart')) {
    // the keep: a great tower, not more than a third of the bailey (unless the plan gives it as a landmark of its own)
    const kl = Math.min(L * 0.3, 32), kw = Math.min(W * 0.3, 28)
    k.box(L * 0.12, 0, y, kl, kw, H, shade(stone, 1.03), { k: SURF.facade, s: 6, a: 5, b: 3, base: y })
    k.merlons(L * 0.12 - kl / 2, -kw / 2, L * 0.12 + kl / 2, -kw / 2, y + H, 0.6, stone)
  }
  return k.out
}

/**
 * A bastioned fort of the 17th and 18th centuries (Fort Amsterdam, Fort George): low ramparts of earth faced with
 * stone, battered outward, an arrowhead bastion at each corner, a parapet, and a parade inside with the barracks and
 * the church or the governor's house along its sides
 */
function bastionedFort(t: Look): Solid[] {
  const { k, p, stone, pal } = t
  const { L, W, H, y } = p
  const h = Math.max(4, H), T = Math.max(5, Math.min(L, W) * 0.1)
  const wall = p.color ?? stone
  // the curtains, battered
  for (const [u, v, w, d] of [[0, -W / 2, L * 0.7, T], [0, W / 2, L * 0.7, T], [-L / 2, 0, T, W * 0.7], [L / 2, 0, T, W * 0.7]] as const) {
    k.frustum(u, v, y, w + (w > d ? 0 : T * 0.6), d + (d > w ? 0 : T * 0.6), h, w, d, wall, ASHLAR)
    k.box(u, v, y + h, w, d * 0.35, 0.9, shade(wall, 0.95))
  }
  // the bastions: arrowheads pointing out from the corners
  const b = Math.min(L, W) * 0.22
  for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const u = (su * L) / 2, v = (sv * W) / 2
    k.frustum(u + su * b * 0.25, v + sv * b * 0.25, y, b * 1.5, b * 1.5, h, b * 1.2, b * 1.2, shade(wall, 0.97), ASHLAR)
    k.pyr(u + su * b * 0.6, v + sv * b * 0.6, y, b * 1.1, b * 1.1, h * 0.98, shade(wall, 0.96), ASHLAR)
  }
  // the parade and its buildings along two sides
  k.box(0, 0, y + 0.1, L * 0.75, W * 0.75, 0.2, '#b7a989', { k: SURF.paving, s: PAVING.earth, a: 1 })
  k.box(-L * 0.2, W * 0.25, y, L * 0.3, W * 0.14, h * 0.9, pal.walls[0], { k: SURF.facade, s: 1, a: h * 0.45, b: 4, base: y })
  k.gable(-L * 0.2, W * 0.25, y + h * 0.9, L * 0.3 + 0.6, W * 0.14 + 0.6, W * 0.06, pal.roofs[0])
  k.box(L * 0.2, -W * 0.22, y, L * 0.22, W * 0.16, h * 1.1, pal.walls[1] ?? pal.walls[0], { k: SURF.facade, s: 1, a: h * 0.55, b: 4, base: y })
  k.gable(L * 0.2, -W * 0.22, y + h * 1.1, L * 0.22 + 0.6, W * 0.16 + 0.6, W * 0.08, pal.roofs[0])
  // the flagstaff
  k.cyl(-L * 0.42, -W * 0.42, y + h, 0.15, 12, '#6b4a2a', 5)
  return k.out
}

/**
 * The Bastille Saint-Antoine (1370-83): a rectangle of eight round towers, four on each long side, joined by curtains as
 * high as they are (some 24 m), all flat-topped behind battlements, in a ditch
 */
function bastille(t: Look): Solid[] {
  const { k, p, stone } = t
  const { L, W, H, y } = p
  const r = Math.max(4, W * 0.17)
  k.box(0, 0, y, L, W, H * 0.96, stone, ASHLAR)
  for (const [u0, v0, u1, v1] of [[-L / 2, -W / 2, L / 2, -W / 2], [-L / 2, W / 2, L / 2, W / 2], [-L / 2, -W / 2, -L / 2, W / 2], [L / 2, -W / 2, L / 2, W / 2]]) {
    k.merlons(u0, v0, u1, v1, y + H * 0.96, 0.8, stone)
  }
  for (const sv of [-1, 1]) {
    for (const f of [-0.5, -1 / 6, 1 / 6, 0.5]) {
      const u = f * L, v = (sv * W) / 2
      k.cyl(u, v, y, r, H, shade(stone, 0.97), 14, undefined, ASHLAR)
      k.cyl(u, v, y + H, r * 1.08, 0.9, shade(stone, 0.92), 14)
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2
        k.box(u + Math.cos(a) * r * 0.95, v + Math.sin(a) * r * 0.95, y + H + 0.9, 1, 1, 1.1, stone)
      }
    }
  }
  // the ditch round it, dry and walled
  k.box(0, 0, y - 0.05, L + 26, W + 26, 0.1, '#7f7a6a')
  return k.out
}

/**
 * A concentric castle (the Tower of London after Henry III and Edward I): a low outer curtain with round towers at its
 * corners, a higher inner curtain inset within it set with mural towers, a gatehouse pair on the outer line, and the
 * wards left open — the keep, where there is one, is a landmark of its own
 */
function concentricCastle(t: Look): Solid[] {
  const { k, p, stone } = t
  const { L, W, H, y } = p
  const outerH = Math.max(6, H * 0.55), innerH = Math.max(9, H * 0.85), T = 3
  const ring = (l: number, w: number, h: number, every: number, r: number, th: number) => {
    for (const [u, v, a, b] of [[0, -w / 2, l, th], [0, w / 2, l, th], [-l / 2, 0, th, w], [l / 2, 0, th, w]] as const) {
      k.box(u, v, y, a, b, h, stone, ASHLAR)
      if (a > b) k.merlons(u - a / 2, v, u + a / 2, v, y + h, th * 0.4, stone)
      else k.merlons(u, v - b / 2, u, v + b / 2, y + h, th * 0.4, stone)
    }
    // towers at the corners and along the sides
    for (const [u0, v0, u1, v1] of [[-l / 2, -w / 2, l / 2, -w / 2], [-l / 2, w / 2, l / 2, w / 2], [-l / 2, -w / 2, -l / 2, w / 2], [l / 2, -w / 2, l / 2, w / 2]]) {
      const len = Math.hypot(u1 - u0, v1 - v0), n = Math.max(1, Math.round(len / every))
      for (let i = 0; i <= n; i++) {
        const f = i / n
        k.cyl(u0 + (u1 - u0) * f, v0 + (v1 - v0) * f, y, r, h * 1.3, shade(stone, 0.97), 12, undefined, ASHLAR)
      }
    }
  }
  ring(L - 6, W - 6, outerH, 70, 5.5, T)
  ring(L * 0.62, W * 0.62, innerH, 34, 5, T + 0.5)
  // the gatehouse pair on the outer line (the Middle and Byward Towers)
  for (const sv of [-1, 1]) k.cyl(-L / 2 + 3, sv * 7, y, 6.5, outerH * 1.5, shade(stone, 1.0), 14, undefined, ASHLAR)
  return k.out
}

function stoa(t: Look, type: LandmarkType): Solid[] {
  const { k, p, marble, roof, order } = t
  const { L, W, H, y } = p
  if (type === 'colonnade') {
    // a free-standing row of columns with their entablature (or surviving columns, without)
    const n = t.lm?.columns ?? Math.max(3, Math.round(L / 4))
    k.row(-L / 2 + 0.6, 0, L / 2 - 0.6, 0, n, y, H * 0.86, Math.min(0.9, (L / n) * 0.15), order, marble)
    if (n > 3) k.box(0, 0, y + H * 0.86, L, Math.max(1.6, W * 0.4), H * 0.14, marble, BIG_ASHLAR)
    return k.out
  }
  if (type === 'portico' && /terrace|piazza/i.test(t.lm?.style ?? '')) {
    // a terrace of houses over an arcaded walk along its front (Inigo Jones's Piazzas at Covent Garden): a stone arcade,
    // the shops behind the walk, three storeys of brick above it carried over the walk, and a hipped slate roof
    const wall = p.color ?? '#a4573f', stone = '#d8cdb3'
    const walk = Math.min(6, W * 0.4), ah = Math.min(6.5, H * 0.38)
    const bays = Math.max(4, Math.round(L / 4.4))
    k.arcade(0, W / 2 - 0.45, y, L, 0.9, ah, bays, (L / bays) * 0.62, ah * 0.74, stone, 0, ASHLAR)
    k.box(0, -walk / 2, y, L, W - walk, ah, shade(stone, 0.9), { k: SURF.facade, s: 4, a: ah, b: L / bays, base: y })
    k.box(0, W / 2 - walk / 2, y + 0.02, L - 1, walk - 0.6, 0.12, shade(stone, 0.84), { k: SURF.paving, s: PAVING.marble, a: 0.5 })
    k.box(0, 0, y + ah, L, W, H - ah, wall, { k: SURF.facade, s: 4, a: (H - ah) / 3, b: L / bays, base: y + ah })
    k.box(0, 0, y + ah - 0.3, L + 0.3, W + 0.3, 0.45, stone, ASHLAR)
    k.hip(0, 0, y + H, L + 0.8, W + 0.8, W * 0.3, t.lm?.roof_color ?? '#6f757b', SLATE)
    // each house's chimney stack on the party wall, astride the ridge
    for (let i = 1; i < bays / 2; i++) k.box(-L / 2 + (i * L) / Math.floor(bays / 2), 0, y + H, 0.9, 3.2, W * 0.3 + 1.6, shade(wall, 0.9), BRICK)
    return k.out
  }
  if (type === 'portico' && W > 30) {
    // a quadriporticus: colonnades round a court (the Porticus of Octavia)
    for (const v of [-W / 2 + 3, W / 2 - 3]) portico(k, -L / 2 + 2, v, L / 2 - 2, v, y, H * 0.75, 6, marble, roof, order, v < 0 ? -1 : 1)
    for (const u of [-L / 2 + 3, L / 2 - 3]) portico(k, u, -W / 2 + 8, u, W / 2 - 8, y, H * 0.75, 6, marble, roof, order, u < 0 ? -1 : 1, true)
    k.box(0, 0, y + 0.1, L - 14, W - 14, 0.2, '#9aa85e')
    return k.out
  }
  // a long stoa facing +v: two storeys of columns before a wall of rooms
  const twoStorey = H > 11
  const sh = twoStorey ? H / 2 : H
  for (let s = 0; s < (twoStorey ? 2 : 1); s++) {
    const n = Math.max(4, Math.round(L / 3.6))
    k.row(-L / 2 + 1, W / 2 - 1, L / 2 - 1, W / 2 - 1, n, y + s * sh, sh * 0.88, 0.4, s ? 'ionic' : order, marble)
    if (twoStorey) k.box(0, W / 2 - 1, y + sh * (s + 1) - sh * 0.12, L, 1.2, sh * 0.12, marble)
  }
  k.box(0, -W * 0.15, y, L, W * 0.55, H, shade(marble, 0.95), { k: SURF.facade, s: 1, a: sh, b: 5, base: y })
  k.gable(0, 0, y + H, L + 1, W + 1, W * 0.18, roof)
  return k.out
}

function warehouse(t: Look): Solid[] {
  const { k, p, culture, pal, roof } = t
  const { L, W, H, y } = p
  const wall = culture === 'roman' ? '#c9906a' : pal.walls[0]
  const surf: Surface = culture === 'roman' ? BRICK : { k: SURF.facade, s: 1, a: H / 2, b: 4, base: y }
  // horrea: two storeys of rooms round a court
  const d = Math.min(W * 0.3, 16)
  for (const [u, v, w, dd] of [[0, -W / 2 + d / 2, L, d], [0, W / 2 - d / 2, L, d], [-L / 2 + d / 2, 0, d, W - 2 * d], [L / 2 - d / 2, 0, d, W - 2 * d]] as const) {
    k.box(u, v, y, w, dd, H, wall, surf)
    k.hip(u, v, y + H, w + 0.6, dd + 0.6, Math.min(w, dd) * 0.18, roof)
  }
  return k.out
}

/**
 * A harbour or a river port, its water on the +v side: a paved quay of squared stone stepping down into the water
 * (the Emporium's steps on the Tiber, Alexandria's quays), jetties running out over the water, bollards along the edge,
 * and the warehouses behind (the horrea; the medieval and later bonded stores). Its ships, cranes and cargoes are props
 * (props.ts), placed by the same plan (harborPlan)
 */
function harbor(t: Look): Solid[] {
  const { k, p, stone, roof, culture, pal } = t
  const { L, W, y } = p
  const hp = harborPlan(L, W, p.jetty)
  const modern = culture === 'modern' || culture === 'future' || culture === 'industrial'
  const paving = { k: SURF.paving, s: modern ? PAVING.cobbles : PAVING.marble, a: 1.3 }
  // the quay, its face stepping down into the water
  k.box(0, -W / 2 + hp.deck / 2, y - 2.2, L, hp.deck, 2.2 + hp.top, stone, ASHLAR, paving)
  for (let i = 0; i < 3; i++) k.box(0, -W / 2 + hp.deck + 0.9 + i * 1.8, y - 2.6, L, 1.8, 2.6 + hp.top - (i + 1) * 0.75, shade(stone, 0.95 - i * 0.04), ASHLAR, paving)
  // the jetties
  for (const u of hp.jetties) {
    k.box(u, hp.jettyMid, y - 2.6, 6.5, hp.jettyLen, 2.6 + hp.top - 0.3, shade(stone, 0.97), ASHLAR, paving)
    for (let v = hp.jettyMid - hp.jettyLen / 2 + 4; v < hp.jettyMid + hp.jettyLen / 2; v += 8) for (const sv of [-1, 1]) k.cyl(u + sv * 2.7, v, y + hp.top - 0.3, 0.28, 0.65, '#5a5048', 6)
  }
  for (let u = -L / 2 + 3; u < L / 2 - 2; u += 9) k.cyl(u, hp.edge - 0.6, y + hp.top, 0.3, 0.7, '#5a5048', 6)
  // the warehouses behind, their doors to the quay
  if (hp.stores) {
    const wall = modern ? '#9a5a42' : culture === 'roman' || culture === 'byzantine' || culture === 'greek' ? '#c9825c' : pal.walls[0]
    const h = modern ? 13 : 7.5
    for (const u of hp.stores.us) {
      k.box(u, hp.stores.v, y + hp.top, hp.stores.w - 1.6, hp.stores.d, h, wall, { k: SURF.facade, s: modern ? 4 : 3, a: h / 2, b: 4.5, base: y + hp.top })
      k.gable(u, hp.stores.v, y + hp.top + h, hp.stores.w - 1.2, hp.stores.d + 0.9, hp.stores.d * 0.22, roof, TILES, wall, Math.PI / 2)
    }
  }
  return k.out
}

/** where a harbour's parts lie, in its own frame (u along the quay, v toward the water): shared with props.ts */
export function harborPlan(L: number, W: number, jetty?: number) {
  const deck = Math.max(14, W * 0.55)
  const edge = -W / 2 + deck
  const n = Math.max(2, Math.round(L / 45))
  const jetties = Array.from({ length: n }, (_, i) => -L / 2 + (i + 0.5) * (L / n))
  const jettyLen = Math.min(jetty ?? Infinity, Math.max(14, W / 2 - deck + W / 2 + 18))
  const ns = Math.max(1, Math.round(L / 40)), sd = Math.min(16, deck * 0.45)
  const stores = W >= 30 ? { us: Array.from({ length: ns }, (_, i) => -L / 2 + (i + 0.5) * (L / ns)), w: L / ns, d: sd, v: -W / 2 + sd / 2 + 1 } : null
  return { deck, edge, top: 1.0, jetties, jettyLen, jettyMid: edge + 5.4 + jettyLen / 2, stores, bayGap: L / n }
}

/** a low-poly merchant ship: hull, deck, mast and furled sail */
export function ship(k: Kit, u: number, v: number, y: number, len: number) {
  k.frustum(u, v, y, len * 0.72, len * 0.22, len * 0.12, len, len * 0.3, '#6b4a2a', { k: SURF.wood })
  k.box(u, v, y + len * 0.12, len * 0.9, len * 0.26, 0.3, '#8a6a4a', { k: SURF.wood })
  k.cyl(u, v, y + len * 0.12, 0.25, len * 0.55, '#5a3f25', 5)
  k.box(u, v, y + len * 0.5, 0.4, len * 0.42, len * 0.22, '#efe6cf', { k: SURF.cloth })
}

function gymnasium(t: Look): Solid[] {
  const { k, p, marble, roof, order } = t
  const { L, W, y } = p
  k.box(0, 0, y, L, W, 0.3, SAND)
  for (const v of [-W / 2 + 3, W / 2 - 3]) portico(k, -L / 2 + 2, v, L / 2 - 2, v, y, 6.5, 6, marble, roof, order, v < 0 ? -1 : 1)
  return k.out
}

function station(t: Look): Solid[] {
  const { k, p, culture, marble } = t
  const { L, W, H, y } = p
  // the façade building along the square, the train shed behind
  const wall = culture === 'modern' ? '#e8e2d6' : '#e2d2b8'
  k.box(0, W / 2 - 10, y, L, 20, H * 0.7, wall, { k: SURF.facade, s: culture === 'modern' ? 5 : 4, a: H * 0.23, b: 4, base: y, stoneBase: true, front: 2 })
  k.box(0, W / 2 - 10, y + H * 0.7, L + 0.6, 20.6, 0.8, shade(wall, 0.92))
  const sheds = Math.max(1, Math.round((W - 20) / 30))
  for (let i = 0; i < sheds; i++) k.vault(0, W / 2 - 20 - (i + 0.5) * ((W - 20) / sheds), y + 6, L * 0.95, (W - 20) / sheds - 1, H * 0.5, '#9aa4ab', 0, { k: SURF.glass })
  void marble
  return k.out
}

function factory(t: Look, mill: boolean): Solid[] {
  const { k, p, pal } = t
  const { L, W, H, y } = p
  if (mill) {
    k.cyl(0, 0, y, L * 0.35, H * 0.7, pal.walls[0], 10, L * 0.28)
    k.cyl(0, 0, y + H * 0.7, L * 0.32, H * 0.2, pal.roofs[0], 10, 0)
    for (let i = 0; i < 4; i++) k.box(0, L * 0.38, y + H * 0.62, 0.4, H * 0.75, 1.4, '#7a5a3e', undefined, undefined, (i * Math.PI) / 4)
    return k.out
  }
  const brick = '#a5583e'
  k.box(0, 0, y, L, W, H * 0.6, brick, { k: SURF.facade, s: 4, a: H * 0.3, b: 4, base: y })
  const n = Math.max(2, Math.round(L / 12))
  for (let i = 0; i < n; i++) k.gable(-L / 2 + (i + 0.5) * (L / n), 0, y + H * 0.6, L / n, W + 0.4, (L / n) * 0.35, '#6f7378', SLATE, brick, Math.PI / 2)
  k.cyl(L * 0.4, W * 0.35, y, 1.8, H * 1.6, brick, 10, 1.3, BRICK)
  return k.out
}

function skyscraper(t: Look): Solid[] {
  const { k, p, culture, pal, lm } = t
  const { L, W, H, y } = p
  const stone = culture === 'future' ? '#8fb3c0' : p.color ?? '#c8c0b0'
  const trim = shade(stone, 0.88)
  const metal = culture === 'future' ? pal.accent[0] : '#b8bec4'
  // 5-storey street-wall podium filling the lot, then 1916-zoning Art Deco setbacks rising to a central tower shaft
  const podiumH = Math.min(22, H * 0.09)
  k.box(0, 0, y, L, W, podiumH, shade(stone, 0.96), { k: SURF.facade, s: 4.5, a: 4.0, b: 2.8, base: y })
  k.box(0, 0, y + podiumH, L + 0.6, W + 0.6, 0.8, trim)
  let yy = y + podiumH
  const remH = Math.max(12, H - podiumH)
  const tiers: [number, number, number][] = H > 180
    ? [[0.86, 0.82, 0.16], [0.74, 0.70, 0.18], [0.60, 0.56, 0.48], [0.46, 0.44, 0.12], [0.34, 0.34, 0.06]]
    : H > 90
      ? [[0.86, 0.84, 0.22], [0.70, 0.68, 0.54], [0.52, 0.50, 0.16], [0.38, 0.38, 0.08]]
      : [[0.88, 0.86, 0.35], [0.68, 0.66, 0.50], [0.48, 0.48, 0.15]]
  for (const [su, sv, sh] of tiers) {
    const th = remH * sh
    const tu = L * su, tv = W * sv
    k.box(0, 0, yy, tu, tv, th, stone, { k: SURF.facade, s: 4.2, a: 3.6, b: 2.8, base: yy })
    // corner spandrel wings / vertical Art Deco piers
    if (th > 18) {
      k.box(0, 0, yy, tu * 1.04, tv * 0.64, th * 0.92, shade(stone, 1.03), { k: SURF.facade, s: 4.2, a: 3.6, b: 2.6, base: yy })
      k.box(0, 0, yy, tu * 0.64, tv * 1.04, th * 0.92, shade(stone, 1.03), { k: SURF.facade, s: 4.2, a: 3.6, b: 2.6, base: yy })
    }
    k.box(0, 0, yy + th - 0.6, tu + 0.4, tv + 0.4, 0.6, trim)
    yy += th
  }
  const spireTower = H > 180 || /empire|chrysler|woolworth|bank|singer/i.test(lm?.id ?? '')
  if (spireTower || culture === 'future') {
    const mastH = Math.min(62, H * 0.16)
    k.cyl(0, 0, yy, Math.min(L, W) * 0.12, mastH * 0.45, metal, 8, 0.82)
    k.cyl(0, 0, yy + mastH * 0.45, Math.min(L, W) * 0.06, mastH * 0.35, shade(metal, 1.08), 8, 0.5)
    k.cyl(0, 0, yy + mastH * 0.80, 0.45, mastH * 0.30, shade(metal, 1.15), 6, 0.15)
  }
  return k.out
}

function ruinField(t: Look): Solid[] {
  const { k, p, rng, stone, marble } = t
  const { L, W, H, y } = p
  // broken walls and column stumps over the site, half buried in grass
  k.box(0, 0, y, L, W, 0.2, '#a8a888')
  const n = Math.max(4, Math.round((L * W) / 120))
  for (let i = 0; i < n; i++) {
    const u = rng.range(-L / 2 + 2, L / 2 - 2), v = rng.range(-W / 2 + 2, W / 2 - 2)
    if (rng.chance(0.45)) k.col(u, v, y, 0.45, rng.range(0.6, Math.max(1, H)), 'none', marble)
    else k.box(u, v, y, rng.range(2, 7), 0.8, rng.range(0.6, Math.max(1, H * 0.8)), shade(stone, rng.range(0.85, 1)), ASHLAR, undefined, rng() * Math.PI)
  }
  return k.out
}

function stairs(t: Look): Solid[] {
  const { k, p, marble } = t
  const { L, W, H, y } = p
  // flights rising toward +u, with landings (the Spanish Steps' kind)
  const rise = Math.max(2, H || 12)
  const flights = Math.max(2, Math.round(rise / 6))
  const fl = L / (flights * 1.4)
  for (let f = 0; f < flights; f++) {
    const u0 = -L / 2 + f * fl * 1.4
    const y0 = y + (rise * f) / flights
    k.steps(u0, 0, y0, W * (f % 2 ? 0.7 : 1), fl, rise / flights, Math.max(6, Math.round(rise / flights / 0.16)), marble, 1)
    k.box(u0 + fl * 1.2, 0, y, fl * 0.4, W, (y0 - y) + rise / flights, shade(marble, 0.97), undefined, MARBLE_FLOOR)
  }
  return k.out
}

/** Landmarks that follow a line: aqueducts on arcades, bridges on arches, long stoas */
export function generateLinear(type: 'aqueduct' | 'bridge' | 'mole' | 'stoa', pts: { p: V2; dir: V2; y: number }[], W: number, H: number, pal: Palette, color?: string, lm?: Landmark): Solid[] {
  const customLinear = tinyGladeArtDB.buildLinear(type, pts, W, H, pal, lm)
  if (customLinear && customLinear.length > 0) return customLinear
  const st = (lm?.style ?? '').toLowerCase()
  if (type === 'bridge' && (st.includes('suspension') || st.includes('truss'))) return longBridge(pts, W, H, color, lm!, st)
  const out: Solid[] = []
  const stone = color ?? (type === 'aqueduct' ? '#c9a27e' : pal.stone)
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i]
    const mid: V2 = [(a.p[0] + b.p[0]) / 2, (a.p[1] + b.p[1]) / 2]
    const len = Math.hypot(b.p[0] - a.p[0], b.p[1] - a.p[1])
    if (len < 0.5) continue
    const rot = Math.atan2(b.p[1] - a.p[1], b.p[0] - a.p[0])
    const ground = Math.min(a.y, b.y)
    if (type === 'aqueduct') {
      // the channel keeps its level; arches carry it where the ground falls away
      const top = Math.max(a.y, b.y) + H
      const tall = top - ground
      const tiers = tall > 22 ? 2 : 1
      const th = (tall - 2.2) / tiers
      for (let tIdx = 0; tIdx < tiers; tIdx++) {
        out.push({ t: 'arcade', x: mid[0], y: ground - 0.5 + tIdx * th, z: mid[1], w: len + 0.05, d: W * 0.7, h: th + 0.5, n: 1, aw: Math.min(len * 0.66, th * 0.7), ah: th * 0.5, rot, c: stone, surf: BRICK })
      }
      out.push({ t: 'box', x: mid[0], y: top - 2.2, z: mid[1], w: len + 0.1, d: W * 0.72, h: 2.2, rot, c: shade(stone, 1.04), surf: ASHLAR })
    } else if (type === 'bridge') {
      const deck = Math.max(a.y, b.y) + H
      out.push({ t: 'arcade', x: mid[0], y: ground - 3, z: mid[1], w: len + 0.05, d: W, h: deck - ground + 3 - 1.2, n: 1, aw: len * 0.72, ah: (deck - ground) * 0.35, rot: rot + 0, c: stone, surf: ASHLAR })
      out.push({ t: 'box', x: mid[0], y: deck - 1.2, z: mid[1], w: len + 0.1, d: W, h: 1.2, rot, c: shade(stone, 1.02), top: { k: SURF.paving, s: PAVING.basalt, a: 1.1 } })
      for (const sv of [-1, 1]) {
        const ox = -Math.sin(rot) * sv * (W / 2 - 0.3), oz = Math.cos(rot) * sv * (W / 2 - 0.3)
        out.push({ t: 'box', x: mid[0] + ox, y: deck, z: mid[1] + oz, w: len + 0.1, d: 0.5, h: 1.1, rot, c: shade(stone, 1.04) })
      }
    } else if (type === 'mole') {
      // a causeway or breakwater of stone blocks, solid from the bottom to a paved top; the samples carry its top
      const top = a.y
      const base = Math.min(ground, top) - 9
      out.push({ t: 'box', x: mid[0], y: base, z: mid[1], w: len + 0.6, d: W, h: top - base, rot, c: stone, surf: ASHLAR, top: { k: SURF.paving, s: PAVING.marble, a: 1.2 } })
      for (const sv of [-1, 1]) {
        const ox = -Math.sin(rot) * sv * (W / 2 - 0.4), oz = Math.cos(rot) * sv * (W / 2 - 0.4)
        out.push({ t: 'box', x: mid[0] + ox, y: top, z: mid[1] + oz, w: len + 0.6, d: 0.8, h: 0.9, rot, c: shade(stone, 0.96) })
      }
    } else {
      out.push({ t: 'column', x: a.p[0], y: ground, z: a.p[1], r: 0.45, h: H, order: 'tuscan', c: pal.marble })
      out.push({ t: 'box', x: mid[0], y: ground + H, z: mid[1], w: len, d: W, h: 0.9, rot, c: pal.marble })
      out.push({ t: 'gable', x: mid[0], y: ground + H + 0.9, z: mid[1], w: len + 0.1, d: W + 0.6, h: W * 0.2, rot, c: '#c27a52', surf: TILES })
    }
  }
  return out
}

/**
 * A long bridge over a tidal river: 'suspension' (the Brooklyn Bridge's granite towers with their pointed arches, or
 * steel towers where the style says 'steel'), its deck rising from the ends over masonry approaches to its height at
 * the towers, the four cables sagging between the towers and down to the anchorages; or 'truss' (the Queensboro's
 * steel cantilevers on stone piers). H is the deck's height over the water at mid-span, tower_height_m the towers'.
 */
function longBridge(pts: { p: V2; dir: V2; y: number }[], W: number, H: number, color: string | undefined, lm: Landmark, st: string): Solid[] {
  const out: Solid[] = []
  const n = pts.length
  if (n < 2) return out
  const acc: number[] = [0]
  for (let i = 1; i < n; i++) acc.push(acc[i - 1] + Math.hypot(pts[i].p[0] - pts[i - 1].p[0], pts[i].p[1] - pts[i - 1].p[1]))
  const total = acc[n - 1]
  const water = Math.min(...pts.map(q => q.y))
  const steel = st.includes('steel') || st.includes('truss')
  const stone = color ?? (steel ? '#6f7a82' : '#c9b28e')
  const deckC = steel ? '#5d666d' : '#7b7466'
  const towerH = lm.tower_height_m ?? H * 2
  const span = total * (st.includes('truss') ? 0.6 : 0.27)
  const t1 = 0.5 - span / total / 2, t2 = 0.5 + span / total / 2
  const side = st.includes('truss') ? 0 : span * 0.58
  const a1 = Math.max(0.02, t1 - side / total), a2 = Math.min(0.98, t2 + side / total)
  const at = (t: number): { p: V2; rot: number; g: number } => {
    const d = t * total
    let i = 1
    while (i < n - 1 && acc[i] < d) i++
    const f = (d - acc[i - 1]) / Math.max(0.01, acc[i] - acc[i - 1])
    const a = pts[i - 1], b = pts[i]
    return { p: [a.p[0] + (b.p[0] - a.p[0]) * f, a.p[1] + (b.p[1] - a.p[1]) * f], rot: Math.atan2(b.p[1] - a.p[1], b.p[0] - a.p[0]), g: a.y + (b.y - a.y) * f }
  }
  const endsY = Math.max(pts[0].y, pts[n - 1].y)
  const deckAt = (t: number) => {
    // up from the ends to the full height at the anchorages' span, level across the river
    const ramp = t < a1 ? t / a1 : t > a2 ? (1 - t) / (1 - a2) : 1
    return Math.max(endsY, water + H) * (ramp >= 1 ? 1 : 0) + (ramp < 1 ? endsY + (water + H - endsY) * Math.max(0, ramp) : 0)
  }
  const steps = Math.max(12, Math.round(total / 25))
  for (let i = 0; i < steps; i++) {
    const ta = i / steps, tb = (i + 1) / steps
    const A = at(ta), B = at(tb)
    const ya = deckAt(ta), yb = deckAt(tb)
    const mid: V2 = [(A.p[0] + B.p[0]) / 2, (A.p[1] + B.p[1]) / 2]
    const len = Math.hypot(B.p[0] - A.p[0], B.p[1] - A.p[1]) + 0.2
    const y = Math.min(ya, yb)
    out.push({ t: 'box', x: mid[0], y: y - (steel ? 4 : 2), z: mid[1], w: len, d: W, h: (steel ? 4 : 2) + Math.abs(ya - yb), rot: A.rot, c: deckC, top: { k: SURF.paving, s: PAVING.asphalt, a: 1 } })
    if (st.includes('truss')) {
      for (const sv of [-1, 1]) {
        const ox = -Math.sin(A.rot) * sv * (W / 2), oz = Math.cos(A.rot) * sv * (W / 2)
        out.push({ t: 'box', x: mid[0] + ox, y, z: mid[1] + oz, w: len, d: 0.8, h: 14 + 22 * Math.abs(Math.sin(Math.PI * ((ta * 5) % 1))), rot: A.rot, c: stone })
      }
    }
    // the approaches stand on masonry over the land, piers over the water
    const ground = Math.min(A.g, B.g)
    if (ta < a1 || tb > a2) {
      if (y - ground > 3) out.push({ t: 'arcade', x: mid[0], y: ground - 1, z: mid[1], w: len, d: W * 0.95, h: y - ground + 1, n: 1, aw: len * 0.6, ah: (y - ground) * 0.5, rot: A.rot, c: steel ? '#a48a6e' : stone, surf: ASHLAR })
    } else if (st.includes('truss') && i % 6 === 0) {
      out.push({ t: 'box', x: mid[0], y: water - 3, z: mid[1], w: 12, d: W + 4, h: y - water + 3, rot: A.rot, c: '#b9a98c', surf: ASHLAR })
    }
  }
  if (st.includes('truss')) return out
  // the towers
  for (const t of [t1, t2]) {
    const T = at(t), base = water - 2
    const tw = W * 1.25, td = 14
    if (steel) {
      for (const sv of [-1, 1]) {
        const ox = -Math.sin(T.rot) * sv * (W / 2 + 1), oz = Math.cos(T.rot) * sv * (W / 2 + 1)
        out.push({ t: 'box', x: T.p[0] + ox, y: base, z: T.p[1] + oz, w: 6, d: 6, h: towerH - base + water, rot: T.rot, c: stone })
      }
      out.push({ t: 'box', x: T.p[0], y: water + towerH - 6, z: T.p[1], w: 6, d: W + 8, h: 6, rot: T.rot, c: stone })
    } else {
      out.push({ t: 'arcade', x: T.p[0], y: base, z: T.p[1], w: td, d: tw, h: water + towerH - base, n: 2, aw: W * 0.3, ah: water + H + 30 - base, rot: T.rot + Math.PI / 2, c: stone, surf: ASHLAR })
      out.push({ t: 'box', x: T.p[0], y: water + towerH, z: T.p[1], w: td + 1, d: tw + 1, h: 2, rot: T.rot, c: shade(stone, 0.95) })
    }
  }
  // the cables: down from each tower top to the deck at mid-span, and to the anchorages
  const top = water + towerH - 3
  const cable = (ta: number, tb: number, ya: number, yb: number, sag: number) => {
    const segs = 10
    for (let i = 0; i < segs; i++) {
      const u0 = i / segs, u1 = (i + 1) / segs
      const A = at(ta + (tb - ta) * u0), B = at(ta + (tb - ta) * u1)
      const y0 = ya + (yb - ya) * u0 - sag * 4 * u0 * (1 - u0), y1 = ya + (yb - ya) * u1 - sag * 4 * u1 * (1 - u1)
      const len = Math.hypot(B.p[0] - A.p[0], B.p[1] - A.p[1], y1 - y0)
      for (const sv of [-1, 1]) {
        const ox = -Math.sin(A.rot) * sv * (W / 2 - 1), oz = Math.cos(A.rot) * sv * (W / 2 - 1)
        out.push({ t: 'box', x: (A.p[0] + B.p[0]) / 2 + ox, y: (y0 + y1) / 2 - 0.3, z: (A.p[1] + B.p[1]) / 2 + oz, w: len, d: 0.6, h: 0.6, rot: A.rot, c: '#5b5f63' })
      }
    }
  }
  cable(t1, t2, top, top, top - (water + H + 2))
  cable(a1, t1, deckAt(a1) + 2, top, (top - deckAt(a1)) * 0.15)
  cable(t2, a2, top, deckAt(a2) + 2, (top - deckAt(a2)) * 0.15)
  return out
}

export function landmarkSize(l: Landmark): [number, number, number] {
  const d = DEFAULT_SIZE[l.type] ?? DEFAULT_SIZE.building
  return [l.length_m ?? d[0], l.width_m ?? d[1], l.height_m ?? d[2]]
}

// --- towers on their real footprints (New York) --------------------------------------------------------------------------

function scaled(poly: V2[], s: number): V2[] {
  let cx = 0, cz = 0
  for (const [x, z] of poly) { cx += x; cz += z }
  cx /= poly.length; cz /= poly.length
  return poly.map(([x, z]) => [cx + (x - cx) * s, cz + (z - cz) * s] as V2)
}

function centre(poly: V2[]): V2 {
  let cx = 0, cz = 0
  for (const [x, z] of poly) { cx += x; cz += z }
  return [cx / poly.length, cz / poly.length]
}

/**
 * A tower drawn on its own footprint, by its style: the setback tiers of the zoning law of 1916 and a crown of its kind:
 *   'empire' the Empire State's limestone shaft and mast; 'chrysler' its terraced steel arches and needle;
 *   'woolworth' the Gothic tower on its base and its green copper crown; 'campanile' the Met Life's clock and pyramid;
 *   'singer' the Beaux-Arts tower under its mansard dome; 'twin' the Twin Towers' close aluminium stripes;
 *   'taper' One World Trade Center's chamfered glass and spire; 'flatiron' the wedge with its cornice;
 *   'setback' (the default) a wedding cake of tiers; 'glass' a plain curtain wall
 */
export function towerOnFootprint(poly: V2[], y: number, H: number, lm: Landmark, culture: string): Solid[] {
  const st = (lm.style ?? 'setback').toLowerCase()
  const masonry = lm.color ?? (st === 'glass' || st === 'taper' || st === 'twin' ? '#9fb2bd' : '#cdbfa6')
  const out: Solid[] = []
  const face = (base: number, h: number, glass = false): Surface => ({ k: SURF.facade, s: glass ? 5 : 4, a: 3.8, b: glass ? 3 : 2.2, base, stoneBase: !glass })
  const ext = (pts: V2[], y0: number, h: number, c: string, glass = false) => out.push({ t: 'ext', pts, y: y0, h, c, surf: face(y0, h, glass) })
  const [cx, cz] = centre(poly)
  const spire = lm.spire_height_m ? Math.max(0, lm.spire_height_m - H) : 0
  if (st === 'empire') {
    const rot = polyRot(poly), side = Math.sqrt(polyArea(poly))
    // 5-storey Fifth Ave podium + stepped 1916-zoning setbacks (floors 6-20, 21-30, 31-72, 73-80, 81-86) + mooring mast
    ext(poly, y, H * 0.06, shade(masonry, 0.96))
    ext(scaled(poly, 0.86), y + H * 0.06, H * 0.12, shade(masonry, 0.98))
    ext(scaled(poly, 0.74), y + H * 0.18, H * 0.12, masonry)
    ext(scaled(poly, 0.58), y + H * 0.30, H * 0.42, shade(masonry, 1.02))
    // Art Deco vertical corner/wing piers flanking the recessed light courts
    out.push({ t: 'box', x: cx, y: y + H * 0.18, z: cz, w: side * 0.92, d: side * 0.36, h: H * 0.54, rot, c: shade(masonry, 1.04), surf: face(y + H * 0.18, H * 0.54) })
    out.push({ t: 'box', x: cx, y: y + H * 0.30, z: cz, w: side * 0.40, d: side * 0.72, h: H * 0.48, rot, c: shade(masonry, 1.05), surf: face(y + H * 0.30, H * 0.48) })
    ext(scaled(poly, 0.48), y + H * 0.72, H * 0.12, shade(masonry, 1.04))
    ext(scaled(poly, 0.36), y + H * 0.84, H * 0.09, shade(masonry, 1.06))
    ext(scaled(poly, 0.24), y + H * 0.93, H * 0.07, shade(masonry, 1.08))
    out.push({ t: 'cyl', x: cx, y: y + H, z: cz, r: 4.2, h: Math.max(22, spire * 0.52), r2: 2.6, seg: 8, c: '#d9d3c6' })
    out.push({ t: 'cyl', x: cx, y: y + H + Math.max(22, spire * 0.52), z: cz, r: 1.4, h: Math.max(14, spire * 0.48), r2: 0.25, seg: 6, c: '#b8bec4' })
    return out
  }
  if (st === 'chrysler') {
    ext(poly, y, H * 0.2, masonry)
    ext(scaled(poly, 0.82), y + H * 0.2, H * 0.5, masonry)
    // the crown: seven terraced arches of stainless steel, narrowing, and the needle
    const steel = '#cfd6dc'
    for (let i = 0; i < 6; i++) {
      const s0 = 0.62 - i * 0.08, h = H * 0.05
      out.push({ t: 'frustum', x: cx, y: y + H * 0.7 + i * h, z: cz, w: Math.sqrt(polyArea(poly)) * s0, d: Math.sqrt(polyArea(poly)) * s0, h, w2: Math.sqrt(polyArea(poly)) * (s0 - 0.06), d2: Math.sqrt(polyArea(poly)) * (s0 - 0.06), rot: polyRot(poly), c: i % 2 ? steel : shade(steel, 0.9) })
    }
    out.push({ t: 'cyl', x: cx, y: y + H, z: cz, r: 1.4, h: Math.max(30, spire), r2: 0.05, seg: 8, c: steel })
    return out
  }
  if (st === 'woolworth') {
    ext(poly, y, H * 0.29, masonry)
    const tw = scaled(poly, 0.5)
    ext(tw, y + H * 0.29, H * 0.52, masonry)
    ext(scaled(poly, 0.38), y + H * 0.81, H * 0.07, shade(masonry, 1.03))
    const side = Math.sqrt(polyArea(poly)) * 0.36
    out.push({ t: 'pyr', x: cx, y: y + H * 0.88, z: cz, w: side, d: side, h: H * 0.12, rot: polyRot(poly), c: '#6f9a86', surf: { k: SURF.roof, s: ROOF.metal, a: 1 } })
    for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const q = rotate([su * side * 0.45, sv * side * 0.45], polyRot(poly))
      out.push({ t: 'cyl', x: cx + q[0], y: y + H * 0.81, z: cz + q[1], r: 1.2, h: H * 0.12, r2: 0.1, seg: 6, c: masonry })
    }
    return out
  }
  if (st === 'campanile') {
    const sp = scaled(poly, 0.9)
    ext(sp, y, H * 0.72, masonry)
    ext(scaled(poly, 0.92), y + H * 0.72, H * 0.06, '#efe9dc')
    const side = Math.sqrt(polyArea(poly)) * 0.85
    out.push({ t: 'pyr', x: cx, y: y + H * 0.78, z: cz, w: side, d: side, h: H * 0.17, rot: polyRot(poly), c: '#8aa597', surf: { k: SURF.roof, s: ROOF.metal, a: 1 } })
    out.push({ t: 'cyl', x: cx, y: y + H * 0.95, z: cz, r: side * 0.08, h: H * 0.05, seg: 8, c: '#d4ad57' })
    return out
  }
  if (st === 'singer') {
    ext(poly, y, H * 0.3, masonry)
    ext(scaled(poly, 0.55), y + H * 0.3, H * 0.55, shade(masonry, 0.95))
    const r = Math.sqrt(polyArea(poly)) * 0.3
    out.push({ t: 'dome', x: cx, y: y + H * 0.85, z: cz, r, h: H * 0.11, seg: 12, c: '#5f6870' })
    out.push({ t: 'cyl', x: cx, y: y + H * 0.96, z: cz, r: r * 0.25, h: H * 0.04, seg: 8, c: '#d9cdb6' })
    return out
  }
  if (st === 'taper') {
    const side = Math.sqrt(polyArea(poly))
    out.push({ t: 'box', x: cx, y, z: cz, w: side, d: side, h: H * 0.05, rot: polyRot(poly), c: '#b5bec4', surf: face(y, H * 0.05, true) })
    out.push({ t: 'frustum', x: cx, y: y + H * 0.05, z: cz, w: side * 0.98, d: side * 0.98, h: H * 0.95, w2: side * 0.48, d2: side * 0.48, rot: polyRot(poly) + Math.PI / 4, c: '#a7c0cc', surf: face(y, H, true) })
    out.push({ t: 'cyl', x: cx, y: y + H, z: cz, r: 1.6, h: Math.max(60, spire), r2: 0.3, seg: 8, c: '#d9dcdf' })
    return out
  }
  if (st === 'twin') {
    ext(poly, y, H, masonry, true)
    out.push({ t: 'box', x: cx, y: y + H, z: cz, w: 8, d: 8, h: 3, rot: polyRot(poly), c: '#8f9499' })
    if (spire) out.push({ t: 'cyl', x: cx, y: y + H, z: cz, r: 1.5, h: spire, r2: 0.4, seg: 6, c: '#b9bdc2' })
    return out
  }
  if (st === 'flatiron') {
    ext(poly, y, H * 0.97, masonry)
    ext(scaled(poly, 1.02), y + H * 0.97, H * 0.03, shade(masonry, 0.9))
    return out
  }
  if (st === 'glass') {
    ext(poly, y, H, masonry, true)
    if (spire) out.push({ t: 'cyl', x: cx, y: y + H, z: cz, r: 1.2, h: spire, r2: 0.2, seg: 6, c: '#b9bdc2' })
    return out
  }
  // the default wedding cake: tiers stepping back, a small temple or a spire on top
  const tiers: [number, number, number][] = [[0, 0.3, 1], [0.3, 0.62, 0.8], [0.62, 0.85, 0.6], [0.85, 0.97, 0.4]]
  for (const [a, b, s] of tiers) ext(scaled(poly, s), y + H * a, H * (b - a), shade(masonry, 1 + a * 0.05))
  const top = Math.sqrt(polyArea(poly)) * 0.3
  out.push({ t: 'pyr', x: cx, y: y + H * 0.97, z: cz, w: top, d: top, h: H * 0.06, rot: polyRot(poly), c: shade(masonry, 0.9) })
  if (spire) out.push({ t: 'cyl', x: cx, y: y + H * 1.03, z: cz, r: 1, h: spire, r2: 0.1, seg: 6, c: '#b9bdc2' })
  void culture
  return out
}

function polyArea(poly: V2[]): number {
  let s = 0
  for (let i = 0; i < poly.length; i++) {
    const [x1, z1] = poly[i], [x2, z2] = poly[(i + 1) % poly.length]
    s += x1 * z2 - x2 * z1
  }
  return Math.abs(s) / 2
}

/** the direction of a footprint's longest edge */
function polyRot(poly: V2[]): number {
  let best = 0, rot = 0
  for (let i = 0; i < poly.length; i++) {
    const [x1, z1] = poly[i], [x2, z2] = poly[(i + 1) % poly.length]
    const l = Math.hypot(x2 - x1, z2 - z1)
    if (l > best) { best = l; rot = Math.atan2(z2 - z1, x2 - x1) }
  }
  return rot
}
