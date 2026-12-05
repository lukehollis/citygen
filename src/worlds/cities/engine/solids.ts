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
  /** plaster walls (SURF.plaster) on boxes: which of the box's ends along its local x are a building's corners (1 the
   * -x end, 2 the +x end; default both), where the shader wears the render back to the stone */
  corners?: number
}

// plaster: lime render over a wall with real openings (the vernacular blueprints' walls); the shader weathers it and
// wears it back at its corners and foot. Its faces carry their own extent (see MeshBuilder.vert)
export const SURF = { plain: 0, facade: 1, roof: 2, paving: 3, masonry: 4, ground: 5, glass: 6, wood: 7, foliage: 8, cloth: 9, plaster: 10 } as const
// facade styles
export const FACADE = { insula: 0, domus: 1, greek: 2, timber: 3, townhouse: 4, office: 5, tower: 6, mudbrick: 7, lattice: 8, temple: 9 } as const
// roof styles
export const ROOF = { terracotta: 0, slate: 1, thatch: 2, metal: 3, flatTiles: 4 } as const
// paving styles
export const PAVING = { basalt: 0, marble: 1, cobbles: 2, asphalt: 3, earth: 4, brick: 5, pattern: 6 } as const
// masonry styles
export const MASONRY = { ashlar: 0, brick: 1, rustic: 2, reticulate: 3, tufelli: 4 } as const
// plaster styles: lime intonaco, a coarser tufa-grey render, and render over a brick ground floor (spalls show brick)
export const PLASTER = { limewash: 0, tufaRender: 1, overBrick: 2 } as const

/** life: when it stands (rising from begun, gone at to); the shader shows it only then. g: the ground it
 * rises from (the foot of the whole building, not of this part). detail: only drawn up close */
type Base = {
  c: string; surf?: Surface; top?: Surface; life?: Life; g?: number; detail?: boolean
  /** near: structure meshed only once its chunk is close to the camera (streamed, never at load); far: the stand-in
   * hull drawn in its place at distance. Unset: in both the near and the far mesh, built at load */
  lod?: 'near' | 'far'
}

/** Give every part of one building its lifetime and the ground it rises from */
export function stamp<T extends Solid>(solids: T[], life: Life, ground: number): T[] {
  for (const s of solids) { s.life = life; s.g = ground }
  return solids
}

export type BevelSolid = Base & {
  /** center x,z, base y, full size w,d,h, yaw rot, and requested edge bevel in meters */
  t: 'bevel'; x: number; y: number; z: number; w: number; d: number; h: number; rot?: number; bevel: number
}

export type Solid = Base & (
  // a block: center x,z, base y, w along its local x, d along its local z, turned by rot (radians)
  | { t: 'box'; x: number; y: number; z: number; w: number; d: number; h: number; rot?: number }
  | BevelSolid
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

/** Clamp the requested bevel so every loft ring remains convex, including thin furniture. */
export function bevelSize(s: Pick<BevelSolid, 'w' | 'd' | 'h' | 'bevel'>): number {
  if (!Number.isFinite(s.w) || !Number.isFinite(s.d) || !Number.isFinite(s.h) || !Number.isFinite(s.bevel) || s.w <= 0 || s.d <= 0 || s.h <= 0) return 0
  return Math.min(Math.max(0, s.bevel), s.w * 0.18, s.d * 0.18, s.h * 0.18)
}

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
  room(k: number) {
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
  /** per vertex: surface kind*10+style, a*25, b*25, flags (1 stone base, 2 street front). Plaster faces: width*5,
   * 0, flags (4 its first end is a building corner, 8 its last end is), and base holds the along-face coordinate of
   * its first end (so the shader knows how far a point is from the corners). Roofs: base is the eave's height and b
   * the roof's rise, so the shader grades the tiles from eave to ridge */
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
  private lastBegun = NaN
  private lastFrom = NaN
  private lastTo = NaN
  private lastGround = NaN
  private lastId = 0
  id(life: Life, ground: number): number {
    // Canonicalize to Float32 before keying so Float32Array serialization & hydrateLifeTable round-trip bit-for-bit!
    const b = Math.fround(life.begun), f = Math.fround(life.from), t = Math.fround(life.to), g = Math.fround(ground)
    if (b === this.lastBegun && f === this.lastFrom && t === this.lastTo && g === this.lastGround) {
      return this.lastId
    }
    const key = `${b}|${f}|${t}|${g}`
    let i = this.ids.get(key)
    if (i === undefined) {
      i = this.data.n / 4
      this.ids.set(key, i)
      this.data.push4(b, f, t, g)
    }
    this.lastBegun = b
    this.lastFrom = f
    this.lastTo = t
    this.lastGround = g
    this.lastId = i
    return i
  }
  /** Hydrate directly from a pre-baked Float32Array preserving exact 0..N-1 indices without deduplicating or shifting rows. */
  hydrateExact(table: Float32Array): void {
    this.data.pushAll(table)
    for (let i = 0; i < table.length; i += 4) {
      const idx = i / 4
      const key = `${table[i]}|${table[i + 1]}|${table[i + 2]}|${table[i + 3]}`
      if (!this.ids.has(key)) this.ids.set(key, idx)
    }
  }
  get size() { return this.data.n / 4 }
  done(): Float32Array { return this.data.done() }
}
let lifeTable = new LifeTable()
/** Enter a lifetime in the current table without meshing anything: streamed solids find their entry there later. */
export function registerLife(life: Life | undefined, ground: number): number {
  return lifeTable.id(life ?? FOREVER, ground)
}

/** start a fresh life table for the city about to be generated */
export function beginLifeTable(): LifeTable {
  lifeTable = new LifeTable()
  return lifeTable
}

/** rehydrate the active life table from a pre-baked era preserving exact GPU row indices */
export function hydrateLifeTable(table: Float32Array): LifeTable {
  const next = new LifeTable()
  next.hydrateExact(table)
  lifeTable = next
  return next
}

export function currentLifeTableSize(): number {
  return lifeTable.size
}

export function snapshotLifeTable(): Float32Array {
  return lifeTable.done()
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
  /** set by the wall builder for a plaster face: its width, its first end's along-face coordinate, and corner flags */
  plasterFace: { width: number; x0: number; corners: number } | null = null
  life: Life = FOREVER
  /** the ground the current feature rises from */
  ground = 0
  get vertexCount() { return this.pos.n / 3 }
  get triangleCount() { return this.idx.n / 3 }

  tri(a: number[], b: number[], c: number[], color: [number, number, number]) {
    const dir = faceDir(a, b, c)
    const s = this.surface, pf = this.plasterFace
    const s0 = s.k * 10 + (s.s ?? 0)
    const s1 = pf ? Math.min(255, Math.round(pf.width * 5)) : Math.min(255, Math.round((s.a ?? 0) * 25))
    const s2 = pf ? 0 : Math.min(255, Math.round((s.b ?? 0) * 25))
    const s3 = (s.stoneBase ? 1 : 0) | (this.front ? 2 : 0) | (pf ? pf.corners : 0)
    const baseVal = pf ? pf.x0 : (s.base ?? 0)
    if (this.life !== this.lastLife || this.ground !== this.lastGround) {
      this.lastId = lifeTable.id(this.life, this.ground)
      this.lastLife = this.life
      this.lastGround = this.ground
    }
    const lid = this.lastId
    const i = this.pos.n / 3
    this.pos.room(9); const pa = this.pos.arr; let pn = this.pos.n
    pa[pn++] = a[0]; pa[pn++] = a[1]; pa[pn++] = a[2]
    pa[pn++] = b[0]; pa[pn++] = b[1]; pa[pn++] = b[2]
    pa[pn++] = c[0]; pa[pn++] = c[1]; pa[pn++] = c[2]
    this.pos.n = pn
    this.col.room(9); const ca = this.col.arr; let cn = this.col.n
    const c0 = color[0], c1 = color[1], c2 = color[2]
    ca[cn++] = c0; ca[cn++] = c1; ca[cn++] = c2
    ca[cn++] = c0; ca[cn++] = c1; ca[cn++] = c2
    ca[cn++] = c0; ca[cn++] = c1; ca[cn++] = c2
    this.col.n = cn
    this.srf.room(12); const sa = this.srf.arr; let sn = this.srf.n
    sa[sn++] = s0; sa[sn++] = s1; sa[sn++] = s2; sa[sn++] = s3
    sa[sn++] = s0; sa[sn++] = s1; sa[sn++] = s2; sa[sn++] = s3
    sa[sn++] = s0; sa[sn++] = s1; sa[sn++] = s2; sa[sn++] = s3
    this.srf.n = sn
    this.wdr.room(3); const wa = this.wdr.arr; const wn = this.wdr.n
    wa[wn] = dir; wa[wn + 1] = dir; wa[wn + 2] = dir; this.wdr.n = wn + 3
    this.bas.room(3); const ba = this.bas.arr; const bn = this.bas.n
    ba[bn] = baseVal; ba[bn + 1] = baseVal; ba[bn + 2] = baseVal; this.bas.n = bn + 3
    this.lif.room(3); const la = this.lif.arr; const ln = this.lif.n
    la[ln] = lid; la[ln + 1] = lid; la[ln + 2] = lid; this.lif.n = ln + 3
    this.idx.push3(i, i + 1, i + 2)
  }

  /** a quad a-b-c-d, counter-clockwise seen from outside */
  quad(a: number[], b: number[], c: number[], d: number[], color: [number, number, number]) {
    // the face's direction from its larger triangle, in case one corner is doubled
    const dir = faceDir(a, b, c) || faceDir(a, c, d)
    const s = this.surface, pf = this.plasterFace
    const s0 = s.k * 10 + (s.s ?? 0)
    const s1 = pf ? Math.min(255, Math.round(pf.width * 5)) : Math.min(255, Math.round((s.a ?? 0) * 25))
    const s2 = pf ? 0 : Math.min(255, Math.round((s.b ?? 0) * 25))
    const s3 = (s.stoneBase ? 1 : 0) | (this.front ? 2 : 0) | (pf ? pf.corners : 0)
    const baseVal = pf ? pf.x0 : (s.base ?? 0)
    if (this.life !== this.lastLife || this.ground !== this.lastGround) {
      this.lastId = lifeTable.id(this.life, this.ground)
      this.lastLife = this.life
      this.lastGround = this.ground
    }
    const lid = this.lastId
    const i = this.pos.n / 3
    this.pos.room(12); const pa = this.pos.arr; let pn = this.pos.n
    pa[pn++] = a[0]; pa[pn++] = a[1]; pa[pn++] = a[2]
    pa[pn++] = b[0]; pa[pn++] = b[1]; pa[pn++] = b[2]
    pa[pn++] = c[0]; pa[pn++] = c[1]; pa[pn++] = c[2]
    pa[pn++] = d[0]; pa[pn++] = d[1]; pa[pn++] = d[2]
    this.pos.n = pn
    this.col.room(12); const ca = this.col.arr; let cn = this.col.n
    const c0 = color[0], c1 = color[1], c2 = color[2]
    ca[cn++] = c0; ca[cn++] = c1; ca[cn++] = c2
    ca[cn++] = c0; ca[cn++] = c1; ca[cn++] = c2
    ca[cn++] = c0; ca[cn++] = c1; ca[cn++] = c2
    ca[cn++] = c0; ca[cn++] = c1; ca[cn++] = c2
    this.col.n = cn
    this.srf.room(16); const sa = this.srf.arr; let sn = this.srf.n
    sa[sn++] = s0; sa[sn++] = s1; sa[sn++] = s2; sa[sn++] = s3
    sa[sn++] = s0; sa[sn++] = s1; sa[sn++] = s2; sa[sn++] = s3
    sa[sn++] = s0; sa[sn++] = s1; sa[sn++] = s2; sa[sn++] = s3
    sa[sn++] = s0; sa[sn++] = s1; sa[sn++] = s2; sa[sn++] = s3
    this.srf.n = sn
    this.wdr.room(4); const wa = this.wdr.arr; const wn = this.wdr.n
    wa[wn] = dir; wa[wn + 1] = dir; wa[wn + 2] = dir; wa[wn + 3] = dir; this.wdr.n = wn + 4
    this.bas.room(4); const ba = this.bas.arr; const bn = this.bas.n
    ba[bn] = baseVal; ba[bn + 1] = baseVal; ba[bn + 2] = baseVal; ba[bn + 3] = baseVal; this.bas.n = bn + 4
    this.lif.room(4); const la = this.lif.arr; const ln = this.lif.n
    la[ln] = lid; la[ln + 1] = lid; la[ln + 2] = lid; la[ln + 3] = lid; this.lif.n = ln + 4
    this.idx.room(6); const ia = this.idx.arr; const in0 = this.idx.n
    ia[in0] = i; ia[in0 + 1] = i + 1; ia[in0 + 2] = i + 2
    ia[in0 + 3] = i; ia[in0 + 4] = i + 2; ia[in0 + 5] = i + 3
    this.idx.n = in0 + 6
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

/**
 * Walls around a closed outline, from y0 to y1. corner(i) says whether the outline's point i is a corner of the
 * building (plaster walls wear back there); without it every point is
 */
function walls(m: MeshBuilder, pts: V2[], y0: number, y1: number, hex: string, corner?: (i: number) => boolean) {
  const ccw = signedArea(pts) > 0
  const front = m.surface.front
  const plaster = m.surface.k === SURF.plaster
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length
    let a = pts[i], b = pts[j]
    let ia = i, ib = j
    if (!ccw) { [a, b] = [b, a]; [ia, ib] = [ib, ia] }
    m.front = front === i
    if (plaster) {
      // the face runs a -> b: its tangent is the direction faceDir gives it (the shader's along-face axis)
      const dx = b[0] - a[0], dz = b[1] - a[1]
      const width = Math.hypot(dx, dz)
      const t = Math.fround(Math.atan2(dz, dx))
      m.plasterFace = {
        width,
        x0: a[0] * Math.cos(t) + a[1] * Math.sin(t),
        corners: (!corner || corner(ia) ? 4 : 0) | (!corner || corner(ib) ? 8 : 0),
      }
    }
    m.quad([a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], [b[0], y0, b[1]], faceColor(hex, faceSeed++))
  }
  m.front = false
  m.plasterFace = null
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

/** a roof surface that knows its eave height and rise, so the shader grades its tiles from eave to ridge */
function roofGrade(side: Surface, y: number, h: number): Surface {
  return { ...side, base: y, b: h }
}

function bevelRing(s: BevelSolid, y: number, inset: number, cut: number): number[][] {
  const hw = s.w / 2 - inset, hd = s.d / 2 - inset
  const rot = s.rot ?? 0, c = Math.cos(rot), sn = Math.sin(rot)
  const pts: V2[] = [
    [-hw + cut, -hd], [hw - cut, -hd], [hw, -hd + cut], [hw, hd - cut],
    [hw - cut, hd], [-hw + cut, hd], [-hw, hd - cut], [-hw, -hd + cut],
  ]
  return pts.map(([u, v]) => [s.x + u * c - v * sn, y, s.z + u * sn + v * c])
}

function bevelFront(front: number | undefined, edge: number): boolean {
  return (front === 0 && edge === 0) || (front === 1 && edge === 2) ||
    (front === 2 && edge === 4) || (front === 3 && edge === 6)
}

function capFan(m: MeshBuilder, ring: number[][], center: number[], up: boolean, hex: string) {
  const color = faceColor(hex, faceSeed++)
  for (let i = 0; i < ring.length; i++) {
    const j = (i + 1) % ring.length
    if (up) m.tri(center, ring[j], ring[i], color)
    else m.tri(center, ring[i], ring[j], color)
  }
}

function meshBevel(m: MeshBuilder, s: BevelSolid, top: Surface, lod: number) {
  const b = bevelSize(s)
  if (b < 1e-6) {
    const pts = corners(s.x, s.z, s.w, s.d, s.rot)
    walls(m, pts, s.y, s.y + s.h, s.c)
    m.surface = top
    capTop(m, pts, s.y + s.h, s.c)
    return
  }

  // The far mesh retains the clipped plan but collapses the two arris bands into vertical sides.
  const levels = lod
    ? [[s.y, 0, b], [s.y + s.h, 0, b]]
    : [[s.y, b, b * 0.65], [s.y + b, 0, b], [s.y + s.h - b, 0, b], [s.y + s.h, b, b * 0.65]]
  const rings = levels.map(([y, inset, cut]) => bevelRing(s, y, inset, cut))
  for (let level = 0; level < rings.length - 1; level++) {
    const lo = rings[level], hi = rings[level + 1]
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8
      m.front = bevelFront(m.surface.front, i)
      m.quad(lo[i], hi[i], hi[j], lo[j], faceColor(s.c, faceSeed++))
    }
  }
  m.front = false
  m.surface = top
  capFan(m, rings[rings.length - 1], [s.x, s.y + s.h, s.z], true, shade(s.c, 1.03))
  m.surface = PLAIN
  capFan(m, rings[0], [s.x, s.y, s.z], false, shade(s.c, 0.92))
}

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
  const top = s.top ?? (s.surf && s.surf.k !== SURF.facade && s.surf.k !== SURF.plaster ? s.surf : PLAIN)
  m.surface = side
  switch (s.t) {
    case 'box': {
      const pts = corners(s.x, s.z, s.w, s.d, s.rot)
      // corners() runs -x,-z / +x,-z / +x,+z / -x,+z: points 0 and 3 are the box's -x end, 1 and 2 its +x end
      const ends = side.k === SURF.plaster ? side.corners ?? 3 : 3
      walls(m, pts, s.y, s.y + s.h, s.c, ends === 3 ? undefined : i => (i === 0 || i === 3 ? (ends & 1) > 0 : (ends & 2) > 0))
      m.surface = top
      capTop(m, pts, s.y + s.h, s.c)
      return
    }
    case 'bevel': {
      meshBevel(m, s, top, lod)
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
      if (side.k === SURF.roof) m.surface = roofGrade(side, s.y, s.h)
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
      if (side.k === SURF.roof) m.surface = roofGrade(side, s.y, s.h)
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
      // close the overhanging eave soffit underside (-Y normal) with typed wood/parent surface so street views show no sky-slit or flat plain slab
      m.surface = side.k === SURF.roof ? { k: SURF.wood } : side
      m.quad([p[0][0], y0, p[0][1]], [p[1][0], y0, p[1][1]], [p[2][0], y0, p[2][1]], [p[3][0], y0, p[3][1]], faceColor(shade(endC, 0.72), faceSeed++))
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
      if (side.k === SURF.roof) m.surface = roofGrade(side, s.y, s.h)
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
      // close overhanging hip/pyramid eave soffit underside (-Y normal) with typed wood/parent surface
      m.surface = side.k === SURF.roof ? { k: SURF.wood } : side
      m.quad([p[0][0], y0, p[0][1]], [p[1][0], y0, p[1][1]], [p[2][0], y0, p[2][1]], [p[3][0], y0, p[3][1]], faceColor(shade(s.c, 0.68), faceSeed++))
      return
    }
    case 'dome': {
      if (side.k === SURF.roof) m.surface = roofGrade(side, s.y, s.h)
      const seg = s.seg ?? (s.r >= 5 ? 28 : 16)
      const rings = s.r >= 5 ? 12 : s.r >= 2 ? 7 : 5
      // Monumental architectural domes (Pantheon, baths, sanctuaries) need clean curved facets without
      // noisy per-quad vertex brightness jitter; foliage domes keep organic color scatter.
      const smoothArch = s.r >= 5 && side.k !== SURF.foliage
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
        const bandCol = smoothArch ? rgb(shade(s.c, 0.94 + (k / rings) * 0.08)) : null
        if (k === rings - 1) {
          const apex = [s.x, s.y + s.h, s.z]
          for (let i = 0; i < seg; i++) m.tri(lo[i], apex, lo[(i + 1) % seg], bandCol ?? faceColor(s.c, faceSeed++))
        } else {
          const hi = ring(k + 1)
          for (let i = 0; i < seg; i++) {
            const j = (i + 1) % seg
            m.quad(lo[i], hi[i], hi[j], lo[j], bandCol ?? faceColor(s.c, faceSeed++))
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
      let a0 = s.a0 ?? 0, a1 = s.a1 ?? Math.PI * 2
      if (a1 < a0) { const tmp = a0; a0 = a1; a1 = tmp }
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
        // Outer wall (+radial normal) & inner wall (-radial normal)
        m.quad(at(t0, 0, y0), at(t0, 0, y1), at(t1, 0, y1), at(t1, 0, y0), faceColor(s.c, faceSeed++))
        m.quad(at(t1, s.th, y0), at(t1, s.th, y1), at(t0, s.th, y1), at(t0, s.th, y0), faceColor(shade(s.c, 0.9), faceSeed++))
        // Top cap (+Y normal)
        m.surface = top
        m.quad(at(t0, 0, y1), at(t0, s.th, y1), at(t1, s.th, y1), at(t1, 0, y1), faceColor(shade(s.c, 1.05), faceSeed++))
      }
      if (!full) {
        m.surface = side
        // Open-arc end caps (outward normals away from the arc)
        m.quad(at(a0, s.th, y1), at(a0, 0, y1), at(a0, 0, y0), at(a0, s.th, y0), faceColor(s.c, faceSeed++))
        m.quad(at(a1, 0, y1), at(a1, s.th, y1), at(a1, s.th, y0), at(a1, 0, y0), faceColor(s.c, faceSeed++))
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
  // the soffits of the arches, darker inside (normals facing into the arch opening; keep parent masonry/stone surface)
  const inner = faceColor(shade(s.c, 0.72), faceSeed++)
  m.surface = side
  for (const h of holes) {
    for (let i = 0; i < h.length; i++) {
      const p = h[i], q = h[(i + 1) % h.length]
      if (p[1] === 0 && q[1] === 0) continue
      m.quad(at(p[0], D, p[1]), at(q[0], D, q[1]), at(q[0], -D, q[1]), at(p[0], -D, p[1]), inner)
    }
  }
  // top cap (+Y normal)
  m.surface = top
  m.quad(at(-W / 2, -D, H), at(-W / 2, D, H), at(W / 2, D, H), at(W / 2, -D, H), faceColor(shade(s.c, 1.04), faceSeed++))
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
      case 'bevel':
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
          if (s.t === 'bevel') {
            const b = bevelSize(s)
            if (b > 0 && Math.abs(u) + Math.abs(w) > hw + hd - b) return
          }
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

// --- direct bevel probes ---------------------------------------------------------------------------

export const BEVEL_SOLID_EXAMPLES: Record<'tinyFurniture' | 'thickWall', BevelSolid> = {
  tinyFurniture: {
    t: 'bevel', x: 0.3, y: 0.43, z: -0.2, w: 0.34, d: 0.24, h: 0.075, rot: 0.41, bevel: 0.025,
    c: '#8a6746', surf: { k: SURF.wood }, top: { k: SURF.wood }, g: 0.4, detail: true,
    life: { begun: -80, from: -75, to: 500 },
  },
  thickWall: {
    t: 'bevel', x: -2, y: 0.12, z: 1, w: 6.4, d: 0.72, h: 3.1, rot: -0.18, bevel: 0.09,
    c: '#b7a58b', surf: { k: SURF.masonry, s: MASONRY.ashlar, a: 0.28, b: 0.62, base: 0.12, stoneBase: true },
    g: 0, life: { begun: -120, from: -110, to: 640 },
  },
}

export interface BevelSolidProbeCase {
  name: string
  nearTriangles: number
  farTriangles: number
  voxelColumns: number
}

export interface BevelSolidProbeReport {
  passed: boolean
  failures: string[]
  cases: BevelSolidProbeCase[]
}

function probeMesh(s: Solid, lod: number): MeshData {
  const previousSeed = faceSeed, previousLifeTable = lifeTable
  faceSeed = 1
  lifeTable = new LifeTable()
  try {
    const m = new MeshBuilder()
    meshSolid(m, s, lod)
    return m.build()
  } finally {
    faceSeed = previousSeed
    lifeTable = previousLifeTable
  }
}

function sameMesh(a: MeshData, b: MeshData): boolean {
  const keys = ['positions', 'colors', 'surf', 'base', 'lifeId', 'wdir', 'indices'] as const
  return keys.every(key => {
    const aa = a[key], bb = b[key]
    if (!aa || !bb || aa.length !== bb.length) return aa === bb
    for (let i = 0; i < aa.length; i++) if (aa[i] !== bb[i]) return false
    return true
  })
}

function meshBounds(mesh: MeshData): number[] {
  if (mesh.positions.length === 0) return []
  const out = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]
  for (let i = 0; i < mesh.positions.length; i += 3) {
    for (let axis = 0; axis < 3; axis++) {
      const v = mesh.positions[i + axis]
      out[axis] = Math.min(out[axis], v)
      out[axis + 3] = Math.max(out[axis + 3], v)
    }
  }
  return out
}

function expectedBevelBounds(s: BevelSolid): number[] {
  const b = bevelSize(s), hw = s.w / 2, hd = s.d / 2
  const pts: V2[] = [
    [-hw + b, -hd], [hw - b, -hd], [hw, -hd + b], [hw, hd - b],
    [hw - b, hd], [-hw + b, hd], [-hw, hd - b], [-hw, -hd + b],
  ]
  const rot = s.rot ?? 0, c = Math.cos(rot), sn = Math.sin(rot)
  const world = pts.map(([u, v]) => [s.x + u * c - v * sn, s.z + u * sn + v * c])
  return [
    Math.min(...world.map(p => p[0])), s.y, Math.min(...world.map(p => p[1])),
    Math.max(...world.map(p => p[0])), s.y + s.h, Math.max(...world.map(p => p[1])),
  ]
}

function expectedBoxBounds(s: BevelSolid): number[] {
  const pts = corners(s.x, s.z, s.w, s.d, s.rot)
  return [
    Math.min(...pts.map(p => p[0])), s.y, Math.min(...pts.map(p => p[1])),
    Math.max(...pts.map(p => p[0])), s.y + s.h, Math.max(...pts.map(p => p[1])),
  ]
}

function auditProbeMesh(label: string, mesh: MeshData, requireBottom: boolean, failures: string[], center?: number[]) {
  if (mesh.positions.length % 3 !== 0 || mesh.indices.length % 3 !== 0) {
    failures.push(`${label}: malformed position or index array`)
    return
  }
  const vertexCount = mesh.positions.length / 3
  for (const key of ['positions', 'base', 'lifeId', 'wdir'] as const) {
    const values = mesh[key]
    if (values && !values.every(Number.isFinite)) failures.push(`${label}: non-finite ${key}`)
  }
  if (![...mesh.indices].every(index => Number.isInteger(index) && index >= 0 && index < vertexCount)) {
    failures.push(`${label}: non-finite or out-of-range index`)
  }
  let topCaps = 0, bottomCaps = 0
  const y = meshBounds(mesh)[1], topY = meshBounds(mesh)[4]
  for (let i = 0; i < mesh.indices.length; i += 3) {
    const ia = mesh.indices[i] * 3, ib = mesh.indices[i + 1] * 3, ic = mesh.indices[i + 2] * 3
    const ax = mesh.positions[ia], ay = mesh.positions[ia + 1], az = mesh.positions[ia + 2]
    const ux = mesh.positions[ib] - ax, uy = mesh.positions[ib + 1] - ay, uz = mesh.positions[ib + 2] - az
    const vx = mesh.positions[ic] - ax, vy = mesh.positions[ic + 1] - ay, vz = mesh.positions[ic + 2] - az
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
    if (nx * nx + ny * ny + nz * nz <= 1e-20) failures.push(`${label}: degenerate triangle ${i / 3}`)
    if (center) {
      const cx = (ax + mesh.positions[ib] + mesh.positions[ic]) / 3 - center[0]
      const cy = (ay + mesh.positions[ib + 1] + mesh.positions[ic + 1]) / 3 - center[1]
      const cz = (az + mesh.positions[ib + 2] + mesh.positions[ic + 2]) / 3 - center[2]
      if (nx * cx + ny * cy + nz * cz <= 0) failures.push(`${label}: inward triangle ${i / 3}`)
    }
    const top = Math.abs(ay - topY) < 1e-5 && Math.abs(mesh.positions[ib + 1] - topY) < 1e-5 && Math.abs(mesh.positions[ic + 1] - topY) < 1e-5
    const bottom = Math.abs(ay - y) < 1e-5 && Math.abs(mesh.positions[ib + 1] - y) < 1e-5 && Math.abs(mesh.positions[ic + 1] - y) < 1e-5
    if (top) {
      topCaps++
      if (ny <= 0) failures.push(`${label}: top cap normal points inward`)
    } else if (bottom) {
      bottomCaps++
      if (ny >= 0) failures.push(`${label}: bottom cap normal points inward`)
    }
  }
  if (topCaps === 0) failures.push(`${label}: missing top cap`)
  if (requireBottom && bottomCaps === 0) failures.push(`${label}: missing bottom cap`)
}

/** Direct deterministic geometry probes; no scene assets use these fixtures. */
export function probeBevelSolids(): BevelSolidProbeReport {
  const failures: string[] = []
  const cases: BevelSolidProbeCase[] = []
  for (const [name, s] of Object.entries(BEVEL_SOLID_EXAMPLES)) {
    const box: Solid = {
      t: 'box', x: s.x, y: s.y, z: s.z, w: s.w, d: s.d, h: s.h, rot: s.rot,
      c: s.c, surf: s.surf, top: s.top, life: s.life, g: s.g, detail: s.detail,
    }
    let nearTriangles = 0, farTriangles = 0
    for (const lod of [0, 1]) {
      const label = `${name} lod ${lod}`
      const bevel = probeMesh(s, lod), bevelAgain = probeMesh(s, lod)
      const plainBox = probeMesh(box, lod), boxAgain = probeMesh(box, lod)
      if (!sameMesh(bevel, bevelAgain)) failures.push(`${label}: non-deterministic bevel output`)
      if (!sameMesh(plainBox, boxAgain)) failures.push(`${label}: non-deterministic box output`)
      if (lod === 0) nearTriangles = bevel.indices.length / 3
      else farTriangles = bevel.indices.length / 3
      if (lod && s.detail) {
        if (bevel.indices.length !== 0 || plainBox.indices.length !== 0) failures.push(`${label}: detail was not skipped`)
        continue
      }
      const center = [s.x, s.y + s.h / 2, s.z]
      auditProbeMesh(`${label} bevel`, bevel, true, failures, center)
      auditProbeMesh(`${label} box`, plainBox, false, failures, center)
      const expected = expectedBevelBounds(s), expectedBox = expectedBoxBounds(s)
      const bevelBounds = meshBounds(bevel), boxBounds = meshBounds(plainBox)
      const tolerance = 1e-5 * Math.max(1, s.w, s.d, s.h)
      for (let i = 0; i < expected.length; i++) {
        if (Math.abs(bevelBounds[i] - expected[i]) > tolerance) failures.push(`${label}: incorrect bevel bounds`)
        if (Math.abs(boxBounds[i] - expectedBox[i]) > tolerance) failures.push(`${label}: incorrect box bounds`)
        if (i < 3 ? bevelBounds[i] < boxBounds[i] - tolerance : bevelBounds[i] > boxBounds[i] + tolerance) {
          failures.push(`${label}: bevel exceeds box bounds`)
        }
      }
      if (lod && bevel.indices.length >= nearTriangles * 3) failures.push(`${label}: far LOD did not reduce triangles`)
    }
    const grid = new VoxelGrid(name === 'tinyFurniture' ? 0.01 : 0.1)
    grid.add(s)
    if (grid.cols.size === 0) failures.push(`${name}: voxel footprint is empty`)
    for (const [key, builder] of grid.mesh(16)) {
      auditProbeMesh(`${name} voxel ${key}`, builder.build(), false, failures)
    }
    cases.push({ name, nearTriangles, farTriangles, voxelColumns: grid.cols.size })
  }
  return { passed: failures.length === 0, failures, cases }
}
