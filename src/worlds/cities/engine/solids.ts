// Solids are the building blocks of every building, landmark, wall and prop. Each can be meshed as
// flat-shaded low-poly geometry or rasterized into voxel columns, so one plan renders in either
// style. Every face carries a surface (facade, roof tiles, paving, masonry...) that the city shader
// paints its fine detail from: windows and shutters, tile rows, paving stones, block courses.
import { ShapeUtils, Vector2 } from 'three'
import type { V2 } from './geo'
import { cellNoise } from './rng'
import { FOREVER, type Life } from './time'

/** How a face is painted. Facade styles: see SURF_STYLE. */
export interface Surface {
  /** SURF.* */
  k: number
  /** style within the kind (0-9) */
  s?: number
  /** facade: floor height; roof: tile size; paving: stone size; masonry: course height (meters) */
  a?: number
  /** facade: bay width; masonry: block length (meters) */
  b?: number
  /** facade: the height of the wall's foot, so floors count from the ground */
  base?: number
  /** facade: the wall stands on a course of squared stone */
  stoneBase?: boolean
  /** box facades: which side faces the street (0 local -z, 1 +x, 2 +z, 3 -x), where the door goes */
  front?: number
}

export const SURF = { plain: 0, facade: 1, roof: 2, paving: 3, masonry: 4, ground: 5, glass: 6, wood: 7, foliage: 8, cloth: 9 } as const
// facade styles
export const FACADE = { insula: 0, domus: 1, greek: 2, timber: 3, townhouse: 4, office: 5, tower: 6, mudbrick: 7, lattice: 8, temple: 9 } as const
// roof styles
export const ROOF = { terracotta: 0, slate: 1, thatch: 2, metal: 3, flatTiles: 4 } as const
// paving styles
export const PAVING = { basalt: 0, marble: 1, cobbles: 2, asphalt: 3, earth: 4, brick: 5, pattern: 6 } as const
// masonry styles
export const MASONRY = { ashlar: 0, brick: 1, rustic: 2, reticulate: 3 } as const

/** life: when it stands (rising from begun, gone at to); the shader shows it only then. g: the ground it
 * rises from (the foot of the whole building, not of this part). detail: only drawn up close */
type Base = { c: string; surf?: Surface; top?: Surface; life?: Life; g?: number; detail?: boolean }

/** Give every part of one building its lifetime and the ground it rises from */
export function stamp<T extends Solid>(solids: T[], life: Life, ground: number): T[] {
  for (const s of solids) { s.life = life; s.g = ground }
  return solids
}

export type Solid = Base & (
  // a block: center x,z, base y, w along its local x, d along its local z, turned by rot (radians)
  | { t: 'box'; x: number; y: number; z: number; w: number; d: number; h: number; rot?: number }
  // a cylinder, or a cone/frustum when r2 is set (top radius)
  | { t: 'cyl'; x: number; y: number; z: number; r: number; h: number; r2?: number; seg?: number }
  // a gabled roof with its ridge along local x; c2 colors its two end triangles (a pediment)
  | { t: 'gable'; x: number; y: number; z: number; w: number; d: number; h: number; rot?: number; c2?: string }
  // a block tapering from w x d at its foot to w2 x d2 at its top (pylons, obelisks, battered walls)
  | { t: 'frustum'; x: number; y: number; z: number; w: number; d: number; h: number; w2: number; d2: number; rot?: number }
  // a hipped roof (all four sides slope)
  | { t: 'hip'; x: number; y: number; z: number; w: number; d: number; h: number; rot?: number }
  // a pyramid with its apex over the center
  | { t: 'pyr'; x: number; y: number; z: number; w: number; d: number; h: number; rot?: number }
  | { t: 'dome'; x: number; y: number; z: number; r: number; h: number; seg?: number }
  // a half cylinder lying along local x (barrel vaults over baths and basilicas)
  | { t: 'vault'; x: number; y: number; z: number; w: number; d: number; h: number; rot?: number; seg?: number }
  // an elliptical ring wall: outer radii rx, rz, thickness th, optionally only between angles a0..a1
  | { t: 'ring'; x: number; y: number; z: number; rx: number; rz: number; th: number; h: number; rot?: number; seg?: number; a0?: number; a1?: number }
  // a polygon footprint pushed up by h
  | { t: 'ext'; pts: V2[]; y: number; h: number }
  // a straight wall with n arched openings (aw wide, springing at ah, round heads), along local x
  | { t: 'arcade'; x: number; y: number; z: number; w: number; d: number; h: number; rot?: number; n: number; aw: number; ah: number }
  // a classical column: base, tapering shaft and capital of its order; paint colors the foot of the shaft
  | { t: 'column'; x: number; y: number; z: number; r: number; h: number; order: 'doric' | 'ionic' | 'corinthian' | 'tuscan' | 'egyptian' | 'plain'; paint?: string }
)

// --- colors ---------------------------------------------------------------------------------------

const colorCache = new Map<string, [number, number, number]>()
export function rgb(hex: string): [number, number, number] {
  let c = colorCache.get(hex)
  if (!c) {
    const h = hex.replace('#', '')
    const n = parseInt(h.length === 3 ? h.split('').map(ch => ch + ch).join('') : h, 16)
    c = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
    colorCache.set(hex, c)
  }
  return c
}

export function shade(hex: string, f: number): string {
  const [r, g, b] = rgb(hex)
  const k = (v: number) => Math.max(0, Math.min(255, Math.round(v * f))).toString(16).padStart(2, '0')
  return `#${k(r)}${k(g)}${k(b)}`
}

export function mix(a: string, b: string, t: number): string {
  const A = rgb(a), B = rgb(b)
  const k = (i: number) => Math.round(A[i] + (B[i] - A[i]) * t).toString(16).padStart(2, '0')
  return `#${k(0)}${k(1)}${k(2)}`
}

// --- mesh building --------------------------------------------------------------------------------

class Grow<T extends Float32Array | Uint8Array | Uint32Array> {
  arr: T
  n = 0
  constructor(private make: (n: number) => T, cap: number) { this.arr = make(cap) }
  // (fixed arities rather than a rest parameter: a city writes tens of millions of vertices, and an array per call is
  // most of its garbage)
  private room(k: number) {
    if (this.n + k > this.arr.length) {
      const bigger = this.make(Math.max(this.arr.length * 2, this.n + k))
      bigger.set(this.arr)
      this.arr = bigger
    }
  }
  push(a: number) { this.room(1); this.arr[this.n++] = a }
  push3(a: number, b: number, c: number) { this.room(3); const r = this.arr; r[this.n] = a; r[this.n + 1] = b; r[this.n + 2] = c; this.n += 3 }
  push4(a: number, b: number, c: number, d: number) { this.room(4); const r = this.arr; r[this.n] = a; r[this.n + 1] = b; r[this.n + 2] = c; r[this.n + 3] = d; this.n += 4 }
  push6(a: number, b: number, c: number, d: number, e: number, f: number) { this.push3(a, b, c); this.push3(d, e, f) }
  /** a whole array at once */
  pushAll(v: ArrayLike<number>, add = 0) { this.room(v.length); for (let i = 0; i < v.length; i++) this.arr[this.n++] = v[i] + add }
  done(): T { return this.arr.slice(0, this.n) as T }
}

export interface MeshData {
  positions: Float32Array
  colors: Uint8Array
  /** per vertex: surface kind*10+style, a*25, b*25, flags (1 stone base, 2 street front) */
  surf: Uint8Array
  /** per vertex: height of the wall's foot (facades), and where a rising building grows from */
  base: Float32Array
  /** per vertex: the index of the lifetime of what it belongs to in the city's life table (LifeTable: begun, from,
   * to, and the ground it rises from); the shader reads it from a texture of the table */
  lifeId: Float32Array
  /** per vertex: the compass angle of its face's horizontal direction, so wall patterns don't depend on
   * screen-space derivatives (which lose precision far from the origin) */
  wdir?: Float32Array
  /** 16-bit where the mesh has fewer than 65536 vertices */
  indices: Uint32Array | Uint16Array
}

/**
 * The lifetimes of a city's features, shared by all its meshes: (begun, from, to, ground) four to an entry. A vertex
 * holds only its entry's index, a quarter of the memory of the lifetime itself (a city has tens of millions of
 * vertices and some hundred thousand lifetimes). One table is current while a city is generated.
 */
export class LifeTable {
  private data = new Grow(n => new Float32Array(n), 4 * 65536)
  private ids = new Map<string, number>()
  id(life: Life, ground: number): number {
    const key = `${life.begun}|${life.from}|${life.to}|${ground}`
    let i = this.ids.get(key)
    if (i === undefined) {
      i = this.data.n / 4
      this.ids.set(key, i)
      this.data.push4(life.begun, life.from, life.to, ground)
    }
    return i
  }
  get size() { return this.data.n / 4 }
  done(): Float32Array { return this.data.done() }
}
let lifeTable = new LifeTable()
/** start a fresh life table for the city about to be generated */
export function beginLifeTable(): LifeTable {
  lifeTable = new LifeTable()
  return lifeTable
}

/** the angle of a face's horizontal tangent (-n.z, n.x), from three of its corners in order */
function faceDir(a: number[], b: number[], c: number[]): number {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2]
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]
  const nx = uy * vz - uz * vy, nz = ux * vy - uy * vx
  return nx * nx + nz * nz < 1e-12 ? 0 : Math.atan2(nx, -nz)
}

/** Indexed triangles with a color and a surface per vertex; the material shades them flat */
export class MeshBuilder {
  private pos = new Grow(n => new Float32Array(n), 3 * 4096)
  private col = new Grow(n => new Uint8Array(n), 3 * 4096)
  private srf = new Grow(n => new Uint8Array(n), 4 * 4096)
  private bas = new Grow(n => new Float32Array(n), 4096)
  private lif = new Grow(n => new Float32Array(n), 4096)
  private lastLife: Life | null = null
  private lastGround = NaN
  private lastId = 0
  private wdr = new Grow(n => new Float32Array(n), 4096)
  private idx = new Grow(n => new Uint32Array(n), 6 * 4096)
  surface: Surface = { k: 0 }
  /** set by the wall builder for the face being written: it faces the street */
  front = false
  life: Life = FOREVER
  /** the ground the current feature rises from */
  ground = 0
  get vertexCount() { return this.pos.n / 3 }
  get triangleCount() { return this.idx.n / 3 }

  private vert(p: number[], c: [number, number, number], dir: number) {
    const s = this.surface
    this.pos.push3(p[0], p[1], p[2])
    this.wdr.push(dir)
    this.col.push3(c[0], c[1], c[2])
    this.srf.push4(s.k * 10 + (s.s ?? 0), Math.min(255, Math.round((s.a ?? 0) * 25)), Math.min(255, Math.round((s.b ?? 0) * 25)), (s.stoneBase ? 1 : 0) | (this.front ? 2 : 0))
    this.bas.push(s.base ?? 0)
    if (this.life !== this.lastLife || this.ground !== this.lastGround) {
      this.lastId = lifeTable.id(this.life, this.ground)
      this.lastLife = this.life
      this.lastGround = this.ground
    }
    this.lif.push(this.lastId)
    return this.pos.n / 3 - 1
  }

  tri(a: number[], b: number[], c: number[], color: [number, number, number]) {
    const dir = faceDir(a, b, c)
    const i = this.vert(a, color, dir)
    this.vert(b, color, dir)
    this.vert(c, color, dir)
    this.idx.push3(i, i + 1, i + 2)
  }

  /** a quad a-b-c-d, counter-clockwise seen from outside */
  quad(a: number[], b: number[], c: number[], d: number[], color: [number, number, number]) {
    // the face's direction from its larger triangle, in case one corner is doubled
    const dir = faceDir(a, b, c) || faceDir(a, c, d)
    const i = this.vert(a, color, dir)
    this.vert(b, color, dir)
    this.vert(c, color, dir)
    this.vert(d, color, dir)
    this.idx.push6(i, i + 1, i + 2, i, i + 2, i + 3)
  }

  append(o: MeshData) {
    const off = this.vertexCount
    this.pos.pushAll(o.positions)
    this.col.pushAll(o.colors)
    this.srf.pushAll(o.surf)
    this.bas.pushAll(o.base)
    this.lif.pushAll(o.lifeId)
    const n = o.positions.length / 3
    for (let i = 0; i < n; i++) this.wdr.push(o.wdir ? o.wdir[i] : 0)
    this.idx.pushAll(o.indices, off)
  }

  build(): MeshData {
    const idx = this.idx.done()
    return { positions: this.pos.done(), colors: this.col.done(), surf: this.srf.done(), base: this.bas.done(), lifeId: this.lif.done(), wdir: this.wdr.done(), indices: this.vertexCount < 65536 ? Uint16Array.from(idx) : idx }
  }
}

/** A slightly varied color for one face, so flat surfaces read as low-poly facets */
function faceColor(hex: string, seed: number, amount = 0.04): [number, number, number] {
  const [r, g, b] = rgb(hex)
  const f = 1 + (cellNoise(seed, seed * 7 + 3) - 0.5) * 2 * amount
  return [Math.min(255, r * f), Math.min(255, g * f), Math.min(255, b * f)]
}

let faceSeed = 1

export function corners(x: number, z: number, w: number, d: number, rot = 0): V2[] {
  const c = Math.cos(rot), s = Math.sin(rot)
  return ([[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]] as V2[])
    .map(([u, v]) => [x + u * c - v * s, z + u * s + v * c] as V2)
}

function signedArea(pts: V2[]) {
  let a = 0
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) a += (pts[j][0] - pts[i][0]) * (pts[j][1] + pts[i][1])
  return a / 2
}

/** Walls around a closed outline, from y0 to y1 */
function walls(m: MeshBuilder, pts: V2[], y0: number, y1: number, hex: string) {
  const ccw = signedArea(pts) > 0
  const front = m.surface.front
  for (let i = 0; i < pts.length; i++) {
    let a = pts[i], b = pts[(i + 1) % pts.length]
    if (!ccw) [a, b] = [b, a]
    m.front = front === i
    m.quad([a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], [b[0], y0, b[1]], faceColor(hex, faceSeed++))
  }
  m.front = false
}

function capTop(m: MeshBuilder, pts: V2[], y: number, hex: string) {
  const c = faceColor(hex, faceSeed++)
  const up = signedArea(pts) > 0
  if (pts.length === 4 || pts.length === 3) {
    const order = up ? [...pts].reverse() : pts
    if (order.length === 4) m.quad(...(order.map(p => [p[0], y, p[1]]) as [number[], number[], number[], number[]]), c)
    else m.tri([order[0][0], y, order[0][1]], [order[1][0], y, order[1][1]], [order[2][0], y, order[2][1]], c)
    return
  }
  const tris = ShapeUtils.triangulateShape(pts.map(p => new Vector2(p[0], p[1])), [])
  for (const [a, b, d] of tris) {
    const A = [pts[a][0], y, pts[a][1]], B = [pts[b][0], y, pts[b][1]], D = [pts[d][0], y, pts[d][1]]
    if (up) m.tri(A, D, B, c)
    else m.tri(A, B, D, c)
  }
}

const PLAIN: Surface = { k: SURF.plain }

/**
 * Mesh a solid. lod 1 is for distant chunks: details are left out, columns become plain shafts, and
 * round things have fewer sides
 */
export function meshSolid(m: MeshBuilder, s: Solid, lod = 0) {
  if (lod && s.detail) return
  if (lod && s.t === 'column') {
    if (s.r < 0.3) return
    return meshSolid(m, { t: 'cyl', x: s.x, y: s.y, z: s.z, r: s.r * 0.95, h: s.h, seg: 6, c: s.c, life: s.life, g: s.g }, 0)
  }
  if (lod && (s.t === 'cyl' || s.t === 'dome' || s.t === 'ring' || s.t === 'vault')) {
    const seg = s.seg ?? (s.t === 'ring' ? 40 : s.t === 'dome' ? 16 : s.t === 'vault' ? 8 : 10)
    s = { ...s, seg: Math.max(s.t === 'ring' ? 12 : 5, Math.round(seg / 2)) }
  }
  m.life = s.life ?? FOREVER
  m.ground = s.g ?? ('y' in s ? s.y : 0)
  const side = s.surf ?? PLAIN
  const top = s.top ?? (s.surf && s.surf.k !== SURF.facade ? s.surf : PLAIN)
  m.surface = side
  switch (s.t) {
    case 'box': {
      const pts = corners(s.x, s.z, s.w, s.d, s.rot)
      walls(m, pts, s.y, s.y + s.h, s.c)
      m.surface = top
      capTop(m, pts, s.y + s.h, s.c)
      return
    }
    case 'ext': {
      if (s.pts.length < 3) return
      walls(m, s.pts, s.y, s.y + s.h, s.c)
      m.surface = top
      capTop(m, s.pts, s.y + s.h, shade(s.c, 1.04))
      return
    }
    case 'cyl': {
      const seg = s.seg ?? 10
      const r2 = s.r2 ?? s.r
      const bot: number[][] = [], tp: number[][] = []
      for (let i = 0; i < seg; i++) {
        const a = (i / seg) * Math.PI * 2
        bot.push([s.x + Math.cos(a) * s.r, s.y, s.z + Math.sin(a) * s.r])
        tp.push([s.x + Math.cos(a) * r2, s.y + s.h, s.z + Math.sin(a) * r2])
      }
      for (let i = 0; i < seg; i++) {
        const j = (i + 1) % seg
        if (r2 > 0.001) m.quad(bot[i], tp[i], tp[j], bot[j], faceColor(s.c, faceSeed++))
        else m.tri(bot[i], [s.x, s.y + s.h, s.z], bot[j], faceColor(s.c, faceSeed++))
      }
      if (r2 > 0.001) {
        m.surface = top
        const c = faceColor(s.c, faceSeed++, 0.03)
        const apex = [s.x, s.y + s.h, s.z]
        for (let i = 0; i < seg; i++) m.tri(apex, tp[(i + 1) % seg], tp[i], c)
      }
      return
    }
    case 'gable': {
      const p = corners(s.x, s.z, s.w, s.d, s.rot)
      const y0 = s.y, y1 = s.y + s.h
      const rot = s.rot ?? 0
      const ux = Math.cos(rot) * (s.w / 2), uz = Math.sin(rot) * (s.w / 2)
      const r0 = [s.x - ux, y1, s.z - uz], r1 = [s.x + ux, y1, s.z + uz]
      m.quad([p[0][0], y0, p[0][1]], r0, r1, [p[1][0], y0, p[1][1]], faceColor(s.c, faceSeed++))
      m.quad([p[2][0], y0, p[2][1]], r1, r0, [p[3][0], y0, p[3][1]], faceColor(shade(s.c, 0.9), faceSeed++))
      // the gable ends are wall, not roof
      m.surface = s.top ?? PLAIN
      const endC = s.c2 ?? shade(s.c, 0.95)
      m.tri([p[1][0], y0, p[1][1]], r1, [p[2][0], y0, p[2][1]], faceColor(endC, faceSeed++))
      m.tri([p[3][0], y0, p[3][1]], r0, [p[0][0], y0, p[0][1]], faceColor(endC, faceSeed++))
      return
    }
    case 'frustum': {
      const b = corners(s.x, s.z, s.w, s.d, s.rot), t = corners(s.x, s.z, s.w2, s.d2, s.rot)
      const y0 = s.y, y1 = s.y + s.h
      const ccw = signedArea(b) > 0
      for (let i = 0; i < 4; i++) {
        let j = (i + 1) % 4, a = i
        if (!ccw) [a, j] = [j, a]
        m.quad([b[a][0], y0, b[a][1]], [t[a][0], y1, t[a][1]], [t[j][0], y1, t[j][1]], [b[j][0], y0, b[j][1]], faceColor(s.c, faceSeed++))
      }
      m.surface = top
      capTop(m, t, y1, shade(s.c, 1.03))
      return
    }
    case 'hip':
    case 'pyr': {
      const p = corners(s.x, s.z, s.w, s.d, s.rot)
      const y0 = s.y, y1 = s.y + s.h
      const rot = s.rot ?? 0
      const half = s.t === 'pyr' ? 0 : Math.max(0, (s.w - s.d) / 2)
      const ux = Math.cos(rot) * half, uz = Math.sin(rot) * half
      const r0 = [s.x - ux, y1, s.z - uz], r1 = [s.x + ux, y1, s.z + uz]
      m.quad([p[0][0], y0, p[0][1]], r0, r1, [p[1][0], y0, p[1][1]], faceColor(s.c, faceSeed++))
      m.quad([p[2][0], y0, p[2][1]], r1, r0, [p[3][0], y0, p[3][1]], faceColor(shade(s.c, 0.9), faceSeed++))
      m.tri([p[1][0], y0, p[1][1]], r1, [p[2][0], y0, p[2][1]], faceColor(shade(s.c, 0.95), faceSeed++))
      m.tri([p[3][0], y0, p[3][1]], r0, [p[0][0], y0, p[0][1]], faceColor(shade(s.c, 0.97), faceSeed++))
      return
    }
    case 'dome': {
      const seg = s.seg ?? 16
      const rings = 5
      const ring = (k: number) => {
        const phi = (k / rings) * (Math.PI / 2)
        const rr = Math.cos(phi) * s.r, y = s.y + Math.sin(phi) * s.h
        return Array.from({ length: seg }, (_, i) => {
          const a = (i / seg) * Math.PI * 2
          return [s.x + Math.cos(a) * rr, y, s.z + Math.sin(a) * rr]
        })
      }
      for (let k = 0; k < rings; k++) {
        const lo = ring(k)
        if (k === rings - 1) {
          const apex = [s.x, s.y + s.h, s.z]
          for (let i = 0; i < seg; i++) m.tri(lo[i], apex, lo[(i + 1) % seg], faceColor(s.c, faceSeed++))
        } else {
          const hi = ring(k + 1)
          for (let i = 0; i < seg; i++) {
            const j = (i + 1) % seg
            m.quad(lo[i], hi[i], hi[j], lo[j], faceColor(s.c, faceSeed++))
          }
        }
      }
      return
    }
    case 'vault': {
      const seg = s.seg ?? 8
      const rot = s.rot ?? 0, c = Math.cos(rot), sn = Math.sin(rot)
      const at = (u: number, v: number, y: number) => [s.x + u * c - v * sn, y, s.z + u * sn + v * c]
      const arc = (i: number) => {
        const a = Math.PI - (i / seg) * Math.PI
        return [Math.cos(a) * (s.d / 2), Math.sin(a) * s.h] as V2
      }
      for (let i = 0; i < seg; i++) {
        const [v0, y0] = arc(i), [v1, y1] = arc(i + 1)
        m.quad(at(-s.w / 2, v0, s.y + y0), at(-s.w / 2, v1, s.y + y1), at(s.w / 2, v1, s.y + y1), at(s.w / 2, v0, s.y + y0), faceColor(s.c, faceSeed++))
      }
      // the half-moon ends
      m.surface = s.top ?? PLAIN
      for (const u of [-s.w / 2, s.w / 2]) {
        const centre = at(u, 0, s.y)
        for (let i = 0; i < seg; i++) {
          const [v0, y0] = arc(i), [v1, y1] = arc(i + 1)
          if (u < 0) m.tri(centre, at(u, v1, s.y + y1), at(u, v0, s.y + y0), faceColor(shade(s.c, 0.95), faceSeed))
          else m.tri(centre, at(u, v0, s.y + y0), at(u, v1, s.y + y1), faceColor(shade(s.c, 0.95), faceSeed))
        }
      }
      return
    }
    case 'ring': {
      const seg = s.seg ?? 40
      const a0 = s.a0 ?? 0, a1 = s.a1 ?? Math.PI * 2
      const full = Math.abs(a1 - a0 - Math.PI * 2) < 1e-6
      const rot = s.rot ?? 0
      const cr = Math.cos(rot), sr = Math.sin(rot)
      const at = (a: number, shrink: number, y: number) => {
        const u = Math.cos(a) * Math.max(0.1, s.rx - shrink), v = Math.sin(a) * Math.max(0.1, s.rz - shrink)
        return [s.x + u * cr - v * sr, y, s.z + u * sr + v * cr]
      }
      const n = Math.max(3, Math.round((seg * (a1 - a0)) / (Math.PI * 2)))
      const y0 = s.y, y1 = s.y + s.h
      for (let i = 0; i < n; i++) {
        const t0 = a0 + ((a1 - a0) * i) / n, t1 = a0 + ((a1 - a0) * (i + 1)) / n
        m.surface = side
        m.quad(at(t1, 0, y0), at(t1, 0, y1), at(t0, 0, y1), at(t0, 0, y0), faceColor(s.c, faceSeed++))
        m.quad(at(t0, s.th, y0), at(t0, s.th, y1), at(t1, s.th, y1), at(t1, s.th, y0), faceColor(shade(s.c, 0.9), faceSeed++))
        m.surface = top
        m.quad(at(t0, 0, y1), at(t1, 0, y1), at(t1, s.th, y1), at(t0, s.th, y1), faceColor(shade(s.c, 1.05), faceSeed++))
      }
      if (!full) {
        m.surface = side
        m.quad(at(a0, s.th, y0), at(a0, 0, y0), at(a0, 0, y1), at(a0, s.th, y1), faceColor(s.c, faceSeed++))
        m.quad(at(a1, 0, y0), at(a1, s.th, y0), at(a1, s.th, y1), at(a1, 0, y1), faceColor(s.c, faceSeed++))
      }
      return
    }
    case 'arcade': {
      meshArcade(m, s, side, top)
      return
    }
    case 'column': {
      meshColumn(m, s)
      return
    }
  }
}

/** An arched opening's outline in the wall's (u, v) plane, counter-clockwise */
function archOutline(cu: number, aw: number, ah: number, steps = 7): V2[] {
  const r = aw / 2
  const pts: V2[] = [[cu - r, 0], [cu + r, 0]]
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI
    pts.push([cu + Math.cos(a) * r, ah + Math.sin(a) * r])
  }
  return pts
}

function meshArcade(m: MeshBuilder, s: Extract<Solid, { t: 'arcade' }>, side: Surface, top: Surface) {
  const rot = s.rot ?? 0, c = Math.cos(rot), sn = Math.sin(rot)
  const at = (u: number, v: number, y: number) => [s.x + u * c - v * sn, s.y + y, s.z + u * sn + v * c]
  const W = s.w, D = s.d / 2, H = s.h
  const bay = W / s.n
  const holes = Array.from({ length: s.n }, (_, i) => archOutline(-W / 2 + bay * (i + 0.5), Math.min(s.aw, bay * 0.86), Math.min(s.ah, H - s.aw / 2 - 0.3)))
  const outline = [new Vector2(-W / 2, 0), new Vector2(W / 2, 0), new Vector2(W / 2, H), new Vector2(-W / 2, H)]
  const holeVecs = holes.map(h => h.map(p => new Vector2(p[0], p[1])))
  const all = [...outline, ...holeVecs.flat()]
  const tris = ShapeUtils.triangulateShape(outline, holeVecs)
  const col = faceColor(s.c, faceSeed++)
  m.surface = side
  for (const v of [-D, D]) {
    for (const [a, b, d] of tris) {
      const A = at(all[a].x, v, all[a].y), B = at(all[b].x, v, all[b].y), C = at(all[d].x, v, all[d].y)
      if (v > 0) m.tri(A, B, C, col)
      else m.tri(A, C, B, col)
    }
  }
  // the soffits of the arches, darker inside
  const inner = faceColor(shade(s.c, 0.72), faceSeed++)
  m.surface = PLAIN
  for (const h of holes) {
    for (let i = 0; i < h.length; i++) {
      const p = h[i], q = h[(i + 1) % h.length]
      if (p[1] === 0 && q[1] === 0) continue
      m.quad(at(p[0], -D, p[1]), at(q[0], -D, q[1]), at(q[0], D, q[1]), at(p[0], D, p[1]), inner)
    }
  }
  m.surface = top
  m.quad(at(-W / 2, -D, H), at(W / 2, -D, H), at(W / 2, D, H), at(-W / 2, D, H), faceColor(shade(s.c, 1.04), faceSeed++))
  m.surface = side
  m.quad(at(-W / 2, D, 0), at(-W / 2, D, H), at(-W / 2, -D, H), at(-W / 2, -D, 0), col)
  m.quad(at(W / 2, -D, 0), at(W / 2, -D, H), at(W / 2, D, H), at(W / 2, D, 0), col)
}

function meshColumn(m: MeshBuilder, s: Extract<Solid, { t: 'column' }>) {
  const r = s.r, H = s.h
  const seg = r > 0.6 ? 12 : 8
  const lathe = (y0: number, y1: number, r0: number, r1: number, hex: string, sides = seg) => {
    for (let i = 0; i < sides; i++) {
      const a0 = (i / sides) * Math.PI * 2, a1 = ((i + 1) / sides) * Math.PI * 2
      const p = (a: number, rr: number, y: number) => [s.x + Math.cos(a) * rr, s.y + y, s.z + Math.sin(a) * rr]
      m.quad(p(a0, r0, y0), p(a0, r1, y1), p(a1, r1, y1), p(a1, r0, y0), faceColor(hex, faceSeed++, 0.02))
    }
  }
  const block = (y: number, h: number, half: number, hex: string) => {
    const pts = corners(s.x, s.z, half * 2, half * 2, 0)
    walls(m, pts, s.y + y, s.y + y + h, hex)
    capTop(m, pts, s.y + y + h, hex)
  }
  m.surface = PLAIN
  const light = shade(s.c, 1.04)
  if (s.order === 'egyptian') {
    lathe(0, H * 0.88, r * 1.05, r * 0.9, s.c)
    lathe(H * 0.88, H * 0.97, r * 0.9, r * 1.35, light)
    block(H * 0.97, H * 0.03, r * 1.1, light)
    return
  }
  const hasBase = s.order !== 'doric'
  const baseH = hasBase ? r * 0.5 : 0
  if (hasBase) {
    block(0, r * 0.2, r * 1.35, light)
    lathe(r * 0.2, baseH, r * 1.25, r * 1.1, light)
  }
  const capH = s.order === 'corinthian' ? r * 2.2 : s.order === 'ionic' ? r * 0.9 : r * 0.7
  const shaftTop = H - capH
  // the shaft tapers by about a sixth (entasis); fluting reads from the many facets. A painted column has
  // its lower third colored, with a band between (as in Pompeii, and the Ancient Empire style)
  const sides = s.order === 'tuscan' || s.order === 'plain' ? seg : seg + 4
  if (s.paint) {
    const t1 = baseH + (shaftTop - baseH) * 0.34, t2 = t1 + (shaftTop - baseH) * 0.05
    const r1 = r - (r - r * 0.84) * 0.34, r2 = r - (r - r * 0.84) * 0.39
    lathe(baseH, t1, r, r1, s.paint, sides)
    lathe(t1, t2, r1, r2, '#8a8780', sides)
    lathe(t2, shaftTop, r2, r * 0.84, s.c, sides)
  } else lathe(baseH, shaftTop, r, r * 0.84, s.c, sides)
  if (s.order === 'corinthian') {
    lathe(shaftTop, H - r * 0.35, r * 0.86, r * 1.25, light)
    block(H - r * 0.35, r * 0.35, r * 1.35, light)
  } else if (s.order === 'ionic') {
    lathe(shaftTop, shaftTop + capH * 0.4, r * 0.86, r * 1.0, light)
    block(shaftTop + capH * 0.4, capH * 0.6, r * 1.3, light)
    // the volutes, as two rolls across the front
    for (const side of [-1, 1]) {
      const vx = s.x + side * r * 1.25
      const pts = corners(vx, s.z, r * 0.4, r * 2.4, 0)
      walls(m, pts, s.y + shaftTop, s.y + shaftTop + capH * 0.7, light)
    }
  } else {
    // doric and tuscan: echinus and abacus
    lathe(shaftTop, shaftTop + capH * 0.5, r * 0.86, r * 1.2, light)
    block(shaftTop + capH * 0.5, capH * 0.5, r * 1.25, light)
  }
}

// --- voxels ---------------------------------------------------------------------------------------

/** Vertical runs of one color in one column of the voxel grid */
type Span = { y0: number; y1: number; c: string; s: Surface; life: Life; g: number }

/** Rasterizes solids into columns on a voxel grid, then merges columns into as few boxes as it can */
export class VoxelGrid {
  cols = new Map<number, Span[]>()
  constructor(public v: number) {}

  private key(ix: number, iz: number) { return (ix + 32768) * 65536 + (iz + 32768) }

  span(ix: number, iz: number, y0: number, y1: number, c: string, s: Surface = PLAIN, life: Life = this.life, g = this.g) {
    const q0 = Math.round(y0 / this.v) * this.v
    const q1 = Math.round(y1 / this.v) * this.v
    if (q1 - q0 < this.v * 0.5) return
    const k = this.key(ix, iz)
    let list = this.cols.get(k)
    if (!list) this.cols.set(k, (list = []))
    list.push({ y0: q0, y1: q1, c, s, life, g })
  }

  private cells(minX: number, minZ: number, maxX: number, maxZ: number, fn: (ix: number, iz: number, cx: number, cz: number) => void) {
    const v = this.v
    for (let ix = Math.floor(minX / v); ix <= Math.floor(maxX / v); ix++) {
      for (let iz = Math.floor(minZ / v); iz <= Math.floor(maxZ / v); iz++) fn(ix, iz, (ix + 0.5) * v, (iz + 0.5) * v)
    }
  }

  /** the lifetime and ground given to spans added without them */
  life: Life = FOREVER
  g = 0

  add(s: Solid) {
    this.life = s.life ?? FOREVER
    this.g = s.g ?? ('y' in s ? s.y : 0)
    const surf = s.surf ?? PLAIN
    switch (s.t) {
      case 'frustum': {
        const rot = s.rot ?? 0, c = Math.cos(rot), sn = Math.sin(rot)
        const R = Math.hypot(s.w, s.d) / 2
        this.cells(s.x - R, s.z - R, s.x + R, s.z + R, (ix, iz, cx, cz) => {
          const dx = cx - s.x, dz = cz - s.z
          const u = Math.abs(dx * c + dz * sn), w = Math.abs(-dx * sn + dz * c)
          // the height where the tapering sides pass over this cell
          const tu = s.w > s.w2 ? (s.w / 2 - u) / ((s.w - s.w2) / 2) : u <= s.w / 2 ? 1 : 0
          const tw = s.d > s.d2 ? (s.d / 2 - w) / ((s.d - s.d2) / 2) : w <= s.d / 2 ? 1 : 0
          const k = Math.min(1, tu, tw)
          if (k <= 0) return
          this.span(ix, iz, s.y, s.y + Math.max(this.v, s.h * k), s.c, surf)
        })
        return
      }
      case 'box':
      case 'gable':
      case 'hip':
      case 'pyr':
      case 'vault':
      case 'arcade': {
        const rot = s.rot ?? 0, c = Math.cos(rot), sn = Math.sin(rot)
        const R = Math.hypot(s.w, s.d) / 2
        const hw = s.w / 2, hd = s.d / 2
        this.cells(s.x - R, s.z - R, s.x + R, s.z + R, (ix, iz, cx, cz) => {
          const dx = cx - s.x, dz = cz - s.z
          const u = dx * c + dz * sn, w = -dx * sn + dz * c
          if (Math.abs(u) > hw || Math.abs(w) > hd) return
          if (s.t === 'arcade') {
            // under an arch the column starts at the arch's crown line
            const bay = s.w / s.n
            const k = (u + hw) / bay - Math.floor((u + hw) / bay) - 0.5
            const half = Math.min(s.aw, bay * 0.86) / 2 / bay
            if (Math.abs(k) < half) {
              const r = half * bay, du = Math.abs(k) * bay
              const crown = Math.min(s.ah, s.h - s.aw / 2 - 0.3) + Math.sqrt(Math.max(0, r * r - du * du))
              this.span(ix, iz, s.y + crown, s.y + s.h, s.c, surf)
              return
            }
            this.span(ix, iz, s.y, s.y + s.h, s.c, surf)
            return
          }
          let top = s.h
          if (s.t === 'gable') top = s.h * (1 - Math.abs(w) / hd)
          else if (s.t === 'pyr') top = s.h * Math.min(1 - Math.abs(u) / hw, 1 - Math.abs(w) / hd)
          else if (s.t === 'hip') top = s.h * Math.min(1 - Math.abs(w) / hd, (hw - Math.abs(u)) / hd)
          else if (s.t === 'vault') top = s.h * Math.sqrt(Math.max(0, 1 - (w / hd) ** 2))
          this.span(ix, iz, s.y, s.y + Math.max(this.v, top), s.c, s.t === 'box' ? surf : s.surf ?? PLAIN)
        })
        return
      }
      case 'cyl':
      case 'column': {
        const r2 = s.t === 'cyl' ? s.r2 ?? s.r : s.r
        const R = Math.max(s.r, r2)
        this.cells(s.x - R, s.z - R, s.x + R, s.z + R, (ix, iz, cx, cz) => {
          const d = Math.hypot(cx - s.x, cz - s.z)
          if (d > R + this.v * 0.3) return
          let top = s.h
          if (r2 < s.r) top = d <= r2 ? s.h : s.h * (1 - (d - r2) / (s.r - r2))
          this.span(ix, iz, s.y, s.y + Math.max(this.v, top), s.c, surf)
        })
        return
      }
      case 'dome': {
        this.cells(s.x - s.r, s.z - s.r, s.x + s.r, s.z + s.r, (ix, iz, cx, cz) => {
          const d = Math.hypot(cx - s.x, cz - s.z) / s.r
          if (d > 1) return
          this.span(ix, iz, s.y, s.y + Math.max(this.v, s.h * Math.sqrt(1 - d * d)), s.c, surf)
        })
        return
      }
      case 'ring': {
        const rot = s.rot ?? 0, c = Math.cos(rot), sn = Math.sin(rot)
        const R = Math.max(s.rx, s.rz)
        const a0 = s.a0 ?? 0, a1 = s.a1 ?? Math.PI * 2
        this.cells(s.x - R, s.z - R, s.x + R, s.z + R, (ix, iz, cx, cz) => {
          const dx = cx - s.x, dz = cz - s.z
          const u = dx * c + dz * sn, w = -dx * sn + dz * c
          const outer = (u / s.rx) ** 2 + (w / s.rz) ** 2
          const inner = (u / Math.max(0.1, s.rx - s.th)) ** 2 + (w / Math.max(0.1, s.rz - s.th)) ** 2
          if (outer > 1 || inner < 1) return
          let ang = Math.atan2(w / s.rz, u / s.rx)
          if (ang < a0) ang += Math.PI * 2
          if (ang > a1) return
          this.span(ix, iz, s.y, s.y + s.h, s.c, surf)
        })
        return
      }
      case 'ext': {
        let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity
        for (const [x, z] of s.pts) {
          minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z)
        }
        this.cells(minX, minZ, maxX, maxZ, (ix, iz, cx, cz) => {
          if (inPoly(cx, cz, s.pts)) this.span(ix, iz, s.y, s.y + s.h, s.c, surf)
        })
        return
      }
    }
  }

  /** Merge columns into boxes and mesh them, split into square chunks of `chunk` meters */
  mesh(chunk: number): Map<string, MeshBuilder> {
    const v = this.v
    const sig = (list: Span[]) => list.map(s => `${s.y0},${s.y1},${s.c},${s.s.k},${s.s.s ?? 0},${s.s.base ?? 0},${s.life.begun},${s.life.from},${s.life.to},${s.g}`).sort().join('|')
    const rows = new Map<number, { ix: number; sig: string; spans: Span[] }[]>()
    for (const [k, list] of this.cols) {
      const ix = Math.floor(k / 65536) - 32768, iz = (k % 65536) - 32768
      let row = rows.get(iz)
      if (!row) rows.set(iz, (row = []))
      row.push({ ix, sig: sig(list), spans: list })
    }
    type Run = { ix0: number; ix1: number; iz0: number; iz1: number; spans: Span[]; sig: string }
    const open = new Map<string, Run>()
    const done: Run[] = []
    for (const iz of [...rows.keys()].sort((a, b) => a - b)) {
      const row = rows.get(iz)!.sort((a, b) => a.ix - b.ix)
      const runs: Run[] = []
      for (const cell of row) {
        const last = runs[runs.length - 1]
        if (last && last.ix1 === cell.ix - 1 && last.sig === cell.sig) last.ix1 = cell.ix
        else runs.push({ ix0: cell.ix, ix1: cell.ix, iz0: iz, iz1: iz, spans: cell.spans, sig: cell.sig })
      }
      const next = new Map<string, Run>()
      for (const r of runs) {
        const key = `${r.ix0}:${r.ix1}:${r.sig}`
        const prev = open.get(key)
        if (prev && prev.iz1 === iz - 1) {
          prev.iz1 = iz
          next.set(key, prev)
          open.delete(key)
        } else next.set(key, r)
      }
      for (const r of open.values()) done.push(r)
      open.clear()
      for (const [k, r] of next) open.set(k, r)
    }
    for (const r of open.values()) done.push(r)

    const out = new Map<string, MeshBuilder>()
    for (const r of done) {
      const x0 = r.ix0 * v, x1 = (r.ix1 + 1) * v, z0 = r.iz0 * v, z1 = (r.iz1 + 1) * v
      const key = `${Math.floor((x0 + x1) / 2 / chunk)},${Math.floor((z0 + z1) / 2 / chunk)}`
      let m = out.get(key)
      if (!m) out.set(key, (m = new MeshBuilder()))
      for (const s of r.spans) {
        const n = cellNoise(r.ix0, r.iz0, Math.round(s.y0 / v))
        const c = shade(s.c, 0.95 + n * 0.1)
        const pts: V2[] = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]
        m.surface = s.s
        m.life = s.life
        m.ground = s.g
        walls(m, pts, s.y0, s.y1, c)
        m.surface = s.s.k === SURF.facade ? PLAIN : s.s
        capTop(m, pts, s.y1, shade(c, 1.05))
      }
    }
    return out
  }
}

function inPoly(x: number, z: number, poly: V2[]) {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j]
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside
  }
  return inside
}
