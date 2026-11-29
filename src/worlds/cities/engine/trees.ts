// Trees by species, in the low-poly Ancient Empire manner: a faceted, tapering trunk that forks into a
// few branches, under canopies of irregular faceted blobs; conifers as stacked or spindle cones; palms
// with fronds. One geometry per species, drawn instanced for every tree of that kind.
import { BufferAttribute, BufferGeometry, type Camera, Color, Frustum, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, Sphere, Vector3 } from 'three'
import { tinyGladeArtDB } from '@/art-db/registry'
import { setInstanceLife, treeDepthMaterial, treeMaterial } from './materials'
import { makeRng, type Rng } from './rng'
import type { TreeKind } from './types'

interface Spec {
  /** overall height, m */
  h: number
  /** trunk: share of the height that is bare trunk, radius at the foot, color */
  bare: number
  trunk: number
  bark: string
  /** canopy form and colors */
  form: 'round' | 'umbrella' | 'spindle' | 'column' | 'cone' | 'tiers' | 'palm' | 'weeping' | 'bush' | 'bamboo' | 'flat'
  /** canopy width relative to height */
  spread: number
  leaf: string[]
  /** branches forking from the trunk */
  branches?: number
  /** a few dots of fruit or blossom */
  dots?: string
}

const SAGE = ['#8f9a5e', '#9aa266', '#868f56']
const OLIVE_GREEN = ['#7d8a50', '#8a9558', '#6f7c46']

export const TREE_SPECS: Record<TreeKind, Spec> = {
  stone_pine: { h: 15, bare: 0.62, trunk: 0.35, bark: '#6e5038', form: 'umbrella', spread: 0.85, leaf: ['#5e7440', '#667c46', '#58703c'], branches: 3 },
  cypress: { h: 14, bare: 0.06, trunk: 0.22, bark: '#5a4232', form: 'spindle', spread: 0.18, leaf: ['#40593a', '#4a6340', '#3a5234'] },
  olive: { h: 6, bare: 0.38, trunk: 0.3, bark: '#7a6a58', form: 'round', spread: 1.05, leaf: ['#9aa67a', '#8e9a70', '#a3ad82'], branches: 3 },
  holm_oak: { h: 10, bare: 0.3, trunk: 0.35, bark: '#5e4a3a', form: 'round', spread: 0.95, leaf: ['#4e663a', '#57703f', '#486036'], branches: 3 },
  oak: { h: 15, bare: 0.32, trunk: 0.5, bark: '#6a5240', form: 'round', spread: 1.0, leaf: OLIVE_GREEN, branches: 4 },
  // the fruit tree of a northern garden (apple, pear, plum): low, spreading, a few red dots of fruit
  apple: { h: 5.5, bare: 0.35, trunk: 0.2, bark: '#5e4a3a', form: 'round', spread: 1.15, leaf: ['#6f9446', '#7a9e4c', '#86a852'], branches: 3, dots: '#c0442e' },
  plane: { h: 20, bare: 0.36, trunk: 0.5, bark: '#9a9378', form: 'round', spread: 0.8, leaf: ['#86a04e', '#90a856', '#7c9648'], branches: 4 },
  poplar: { h: 20, bare: 0.12, trunk: 0.3, bark: '#857a66', form: 'column', spread: 0.24, leaf: ['#7f9a4a', '#88a252', '#76914a'] },
  willow: { h: 11, bare: 0.3, trunk: 0.4, bark: '#6a5a44', form: 'weeping', spread: 1.0, leaf: ['#9ab060', '#a3b868', '#8fa658'], branches: 3 },
  elm: { h: 18, bare: 0.38, trunk: 0.45, bark: '#5e4c3c', form: 'round', spread: 0.75, leaf: OLIVE_GREEN, branches: 4 },
  beech: { h: 20, bare: 0.3, trunk: 0.45, bark: '#8a8a80', form: 'round', spread: 0.8, leaf: ['#7a984a', '#84a052', '#708e44'], branches: 3 },
  birch: { h: 14, bare: 0.4, trunk: 0.18, bark: '#e6e2d8', form: 'round', spread: 0.45, leaf: ['#9ab45a', '#a6bd62'], branches: 2 },
  fir: { h: 22, bare: 0.1, trunk: 0.35, bark: '#5a4232', form: 'cone', spread: 0.36, leaf: ['#3f5a3a', '#46613f', '#3a5436'] },
  spruce: { h: 24, bare: 0.08, trunk: 0.35, bark: '#5a4232', form: 'tiers', spread: 0.34, leaf: ['#3a5638', '#41603c'] },
  larch: { h: 22, bare: 0.12, trunk: 0.32, bark: '#6a4e3a', form: 'cone', spread: 0.32, leaf: ['#7a9a52', '#84a258'] },
  cedar: { h: 20, bare: 0.25, trunk: 0.5, bark: '#5e4636', form: 'flat', spread: 0.9, leaf: ['#4f6a48', '#58724e'], branches: 4 },
  date_palm: { h: 14, bare: 0.86, trunk: 0.25, bark: '#8a6e4e', form: 'palm', spread: 0.5, leaf: ['#7a9a48', '#86a452', '#6e8e42'] },
  fan_palm: { h: 10, bare: 0.85, trunk: 0.22, bark: '#7a6a58', form: 'palm', spread: 0.45, leaf: ['#6e9448', '#78a050'] },
  tamarisk: { h: 6, bare: 0.3, trunk: 0.22, bark: '#6a5a48', form: 'round', spread: 1.0, leaf: ['#9aa88a', '#a4b090'], branches: 3 },
  acacia: { h: 8, bare: 0.6, trunk: 0.25, bark: '#6a5a46', form: 'umbrella', spread: 1.3, leaf: ['#8a9a50', '#94a456'], branches: 3 },
  fig: { h: 7, bare: 0.35, trunk: 0.3, bark: '#8a8070', form: 'round', spread: 1.1, leaf: ['#6f8e44', '#7a984a'], branches: 3 },
  sycamore_fig: { h: 12, bare: 0.35, trunk: 0.55, bark: '#8a7c62', form: 'round', spread: 1.2, leaf: ['#6f8a44', '#78944a'], branches: 4 },
  citrus: { h: 4.5, bare: 0.3, trunk: 0.15, bark: '#5e4c3a', form: 'round', spread: 0.9, leaf: ['#4f7a3a', '#588440'], dots: '#e89a2a' },
  cherry: { h: 7, bare: 0.38, trunk: 0.22, bark: '#5a3e34', form: 'round', spread: 1.1, leaf: ['#eab8c6', '#f2c8d2', '#e2aabb'], branches: 3 },
  maple: { h: 12, bare: 0.35, trunk: 0.32, bark: '#5e4a3a', form: 'round', spread: 0.9, leaf: ['#8aa04a', '#b8742e', '#94a850'], branches: 3 },
  ginkgo: { h: 14, bare: 0.35, trunk: 0.3, bark: '#6a5a48', form: 'column', spread: 0.5, leaf: ['#a8b450', '#b4bc58'] },
  bamboo: { h: 9, bare: 0.4, trunk: 0.06, bark: '#8a9a50', form: 'bamboo', spread: 0.35, leaf: ['#8aa652', '#96b05a'] },
  japanese_pine: { h: 9, bare: 0.45, trunk: 0.28, bark: '#5a4232', form: 'flat', spread: 1.1, leaf: ['#3f5a3a', '#4a6440'], branches: 3 },
  mulberry: { h: 9, bare: 0.35, trunk: 0.3, bark: '#6a5644', form: 'round', spread: 1.0, leaf: ['#6f9044', '#78984a'], branches: 3 },
  chestnut: { h: 18, bare: 0.32, trunk: 0.5, bark: '#5e4a38', form: 'round', spread: 0.95, leaf: ['#6a8a40', '#749446'], branches: 4 },
  linden: { h: 18, bare: 0.3, trunk: 0.45, bark: '#5e4c3c', form: 'round', spread: 0.7, leaf: ['#7a9a48', '#84a24e'], branches: 3 },
  ahuehuete: { h: 20, bare: 0.3, trunk: 0.9, bark: '#6a5a48', form: 'round', spread: 0.9, leaf: ['#5a7a40', '#648446'], branches: 4 },
  ceiba: { h: 24, bare: 0.55, trunk: 0.8, bark: '#8a8a7a', form: 'umbrella', spread: 1.0, leaf: ['#5e8a3e', '#689446'], branches: 4 },
  jacaranda: { h: 11, bare: 0.4, trunk: 0.3, bark: '#5e4c3c', form: 'round', spread: 1.1, leaf: ['#9a7ac2', '#a888ca', '#8e6eb8'], branches: 3 },
  eucalyptus: { h: 22, bare: 0.45, trunk: 0.35, bark: '#c8bca8', form: 'round', spread: 0.55, leaf: ['#8a9e7a', '#94a684'], branches: 3 },
  shrub: { h: 1.6, bare: 0, trunk: 0.06, bark: '#5a4a3a', form: 'bush', spread: 1.2, leaf: SAGE },
}

// --- building one tree --------------------------------------------------------------------------------

class Geo {
  pos: number[] = []
  col: number[] = []
  tri(a: Vector3, b: Vector3, c: Vector3, color: Color) {
    this.pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z)
    for (let i = 0; i < 3; i++) this.col.push(color.r, color.g, color.b)
  }
}

function shadeColor(hex: string, f: number): Color {
  return new Color(hex).multiplyScalar(f)
}

/** a leaf colour, deepened and a little richer: the comparanda's woods read dark green against golden ground */
const leafCache = new Map<string, Color>()
const hsl = { h: 0, s: 0, l: 0 }
function leafColor(hex: string, f: number): Color {
  let c = leafCache.get(hex)
  if (!c) {
    c = new Color(hex)
    c.getHSL(hsl)
    c.setHSL(hsl.h, Math.min(1, hsl.s * 1.15), hsl.l * 0.84)
    leafCache.set(hex, c)
  }
  return c.clone().multiplyScalar(f)
}

/** a faceted tapering tube from a to b */
function limb(g: Geo, a: Vector3, b: Vector3, r0: number, r1: number, sides: number, color: string, rng: Rng) {
  const dir = b.clone().sub(a).normalize()
  const ref = Math.abs(dir.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0)
  const u = new Vector3().crossVectors(dir, ref).normalize(), v = new Vector3().crossVectors(dir, u).normalize()
  const ring = (c: Vector3, r: number) => Array.from({ length: sides }, (_, i) => {
    const t = (i / sides) * Math.PI * 2
    return c.clone().add(u.clone().multiplyScalar(Math.cos(t) * r)).add(v.clone().multiplyScalar(Math.sin(t) * r))
  })
  const A = ring(a, r0), B = ring(b, r1)
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides
    const c = shadeColor(color, 0.9 + rng() * 0.2)
    g.tri(A[i], B[i], B[j], c)
    g.tri(A[i], B[j], A[j], c)
  }
}

/** subdivide the canopy blobs (near trees) or not (far trees) */
let SUBDIVIDE = true

/** an irregular faceted blob: an icosahedron with its corners pushed about */
function blob(g: Geo, c: Vector3, rx: number, ry: number, rz: number, colors: string[], rng: Rng, flatBottom = 0.3) {
  const t = (1 + Math.sqrt(5)) / 2
  const V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]]
    .map(([x, y, z]) => new Vector3(x, y, z).normalize())
  const F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]]
  // subdivide once for a rounder blob
  const verts = V.map(v => v.clone())
  const mid = new Map<string, number>()
  const midpoint = (a: number, b: number) => {
    const k = a < b ? `${a},${b}` : `${b},${a}`
    let i = mid.get(k)
    if (i === undefined) { i = verts.length; verts.push(verts[a].clone().add(verts[b]).normalize()); mid.set(k, i) }
    return i
  }
  const faces: number[][] = []
  for (const [a, b, d] of F) {
    if (!SUBDIVIDE) { faces.push([a, b, d]); continue }
    const ab = midpoint(a, b), bd = midpoint(b, d), da = midpoint(d, a)
    faces.push([a, ab, da], [b, bd, ab], [d, da, bd], [ab, bd, da])
  }
  const P = verts.map(v => {
    const k = 0.82 + rng() * 0.3
    const y = v.y < -flatBottom ? -flatBottom - (v.y + flatBottom) * 0.25 : v.y
    return new Vector3(c.x + v.x * rx * k, c.y + y * ry * k, c.z + v.z * rz * k)
  })
  for (const [a, b, d] of faces) {
    // lighter on top, as the sun catches it
    const up = (verts[a].y + verts[b].y + verts[d].y) / 3
    g.tri(P[a], P[d], P[b], leafColor(colors[Math.floor(rng() * colors.length)], 0.88 + up * 0.12 + rng() * 0.06))
  }
}

function cone(g: Geo, base: Vector3, r: number, h: number, sides: number, colors: string[], rng: Rng) {
  const apex = base.clone().add(new Vector3(0, h, 0))
  const ring = Array.from({ length: sides }, (_, i) => {
    const t = (i / sides) * Math.PI * 2 + rng() * 0.2
    const k = 0.85 + rng() * 0.3
    return base.clone().add(new Vector3(Math.cos(t) * r * k, rng() * h * 0.06, Math.sin(t) * r * k))
  })
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides
    g.tri(ring[i], apex, ring[j], leafColor(colors[i % colors.length], 0.9 + rng() * 0.15))
    g.tri(ring[j], base, ring[i], leafColor(colors[0], 0.7))
  }
}

export function clearTreeGeometryCache() {
  geoCache.clear()
}

export function treeGeometry(kind: TreeKind, variant = 0, lod = 0): BufferGeometry {
  const customFlora = tinyGladeArtDB.getFloraBlueprint(kind)
  if (customFlora) return customFlora.buildGeometry(variant, lod)
  SUBDIVIDE = lod === 0
  const s = TREE_SPECS[kind]
  const rng = makeRng(1000 + variant * 97 + kind.length * 13 + kind.charCodeAt(0))
  const g = new Geo()
  const H = s.h, top = H * s.bare
  const trunkTop = new Vector3(rng.range(-0.3, 0.3) * s.trunk * 2, Math.max(top, H * 0.15), rng.range(-0.3, 0.3) * s.trunk * 2)
  const W = H * s.spread
  if (s.form !== 'bush' && s.form !== 'bamboo') {
    // the trunk, flaring a little at the foot
    limb(g, new Vector3(0, -0.3, 0), new Vector3(0, 0.6, 0), s.trunk * 1.35, s.trunk, 5, s.bark, rng)
    limb(g, new Vector3(0, 0.6, 0), trunkTop, s.trunk, s.trunk * 0.62, 5, s.bark, rng)
  }
  const branchEnds: Vector3[] = []
  for (let i = 0; i < (s.branches ?? 0); i++) {
    const a = (i / (s.branches ?? 1)) * Math.PI * 2 + rng() * 0.8
    const end = trunkTop.clone().add(new Vector3(Math.cos(a) * W * 0.32, H * (0.08 + rng() * 0.12), Math.sin(a) * W * 0.32))
    limb(g, trunkTop.clone().sub(new Vector3(0, H * 0.06, 0)), end, s.trunk * 0.55, s.trunk * 0.25, 4, s.bark, rng)
    branchEnds.push(end)
  }
  const crownY = top + (H - top) * 0.5
  switch (s.form) {
    case 'round': case 'weeping': {
      const n = 4 + Math.round(rng() * 2)
      blob(g, new Vector3(0, crownY + (H - top) * 0.12, 0), W * 0.36, (H - top) * 0.42, W * 0.36, s.leaf, rng)
      for (let i = 0; i < n; i++) {
        const e = branchEnds[i % Math.max(1, branchEnds.length)] ?? new Vector3(0, crownY, 0)
        const a = rng() * Math.PI * 2
        const c = new Vector3(e.x + Math.cos(a) * W * 0.1, crownY + rng.range(-0.15, 0.25) * (H - top) - (s.form === 'weeping' ? (H - top) * 0.15 : 0), e.z + Math.sin(a) * W * 0.1)
        blob(g, c, W * rng.range(0.2, 0.3), (H - top) * rng.range(0.24, 0.34) * (s.form === 'weeping' ? 1.3 : 1), W * rng.range(0.2, 0.3), s.leaf, rng)
      }
      break
    }
    case 'umbrella': {
      // a broad flat crown on long branches: the stone pine
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + rng() * 0.5
        const r = i === 0 ? 0 : W * 0.26
        blob(g, new Vector3(Math.cos(a) * r, H * 0.86 + rng() * H * 0.04, Math.sin(a) * r), W * 0.3, H * 0.09, W * 0.3, s.leaf, rng, 0.1)
      }
      break
    }
    case 'spindle': {
      // the cypress: a tall faceted flame
      const sides = 7
      const rings = [0.0, 0.18, 0.5, 0.82, 1.0]
      const widths = [0.55, 1.0, 0.85, 0.45, 0]
      const pts = rings.map((t, k) => Array.from({ length: sides }, (_, i) => {
        const a = (i / sides) * Math.PI * 2
        const r = W * 0.5 * widths[k] * (0.9 + rng() * 0.2)
        return new Vector3(Math.cos(a) * r, H * 0.08 + t * H * 0.92, Math.sin(a) * r)
      }))
      for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides
        const c = leafColor(s.leaf[(i + k) % s.leaf.length], 0.88 + rng() * 0.16)
        g.tri(pts[k][i], pts[k + 1][i], pts[k + 1][j], c)
        g.tri(pts[k][i], pts[k + 1][j], pts[k][j], c)
      }
      break
    }
    case 'column': {
      for (let i = 0; i < 4; i++) blob(g, new Vector3(rng.range(-0.3, 0.3), top + (H - top) * (0.15 + i * 0.22), rng.range(-0.3, 0.3)), W * 0.5, (H - top) * 0.2, W * 0.5, s.leaf, rng)
      break
    }
    case 'cone': {
      cone(g, new Vector3(0, top, 0), W * 0.5, H - top, 8, s.leaf, rng)
      break
    }
    case 'tiers': {
      for (let i = 0; i < 4; i++) {
        const y = top + (H - top) * i * 0.22
        cone(g, new Vector3(0, y, 0), W * 0.5 * (1 - i * 0.2), (H - top) * 0.38, 8, s.leaf, rng)
      }
      break
    }
    case 'flat': {
      // layered plates: cedars and pruned pines
      for (let i = 0; i < 4; i++) {
        const e = branchEnds[i % Math.max(1, branchEnds.length)] ?? trunkTop
        blob(g, new Vector3(e.x * 1.1, e.y + H * 0.04 + i * H * 0.05, e.z * 1.1), W * 0.3, H * 0.06, W * 0.3, s.leaf, rng, 0.05)
      }
      blob(g, new Vector3(0, H * 0.95, 0), W * 0.2, H * 0.06, W * 0.2, s.leaf, rng, 0.05)
      break
    }
    case 'palm': {
      // a crown of fronds arching out and down
      const crown = new Vector3(0, H, 0)
      blob(g, crown, 0.6, 0.5, 0.6, [s.bark], rng)
      for (let i = 0; i < 11; i++) {
        const a = (i / 11) * Math.PI * 2 + rng() * 0.3
        const len = W * rng.range(0.85, 1.1)
        const droop = rng.range(0.35, 0.7)
        const mid = crown.clone().add(new Vector3(Math.cos(a) * len * 0.5, 0.9, Math.sin(a) * len * 0.5))
        const tip = crown.clone().add(new Vector3(Math.cos(a) * len, -len * droop * 0.6, Math.sin(a) * len))
        const side = new Vector3(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(len * 0.16)
        const c = leafColor(s.leaf[i % s.leaf.length], 0.9 + rng() * 0.15)
        g.tri(crown, mid.clone().add(side), mid, c)
        g.tri(crown, mid, mid.clone().sub(side), c)
        g.tri(mid, mid.clone().add(side), tip, c)
        g.tri(mid, tip, mid.clone().sub(side), leafColor(s.leaf[0], 0.8))
      }
      break
    }
    case 'bush': {
      for (let i = 0; i < 3; i++) blob(g, new Vector3(rng.range(-0.4, 0.4) * H, H * 0.4, rng.range(-0.4, 0.4) * H), H * 0.55, H * 0.45, H * 0.55, s.leaf, rng)
      break
    }
    case 'bamboo': {
      for (let i = 0; i < 9; i++) {
        const a = rng() * Math.PI * 2, r = rng() * W * 0.4
        const foot = new Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)
        const tip = foot.clone().add(new Vector3(rng.range(-0.6, 0.6), H * rng.range(0.75, 1), rng.range(-0.6, 0.6)))
        limb(g, foot, tip, 0.06, 0.04, 4, s.bark, rng)
        blob(g, tip.clone().sub(new Vector3(0, 0.8, 0)), 0.7, 1.0, 0.7, s.leaf, rng)
      }
      break
    }
  }
  if (s.dots) {
    for (let i = 0; i < 10; i++) {
      const a = rng() * Math.PI * 2
      blob(g, new Vector3(Math.cos(a) * W * 0.38, crownY + rng.range(-0.3, 0.3) * (H - top), Math.sin(a) * W * 0.38), 0.14, 0.14, 0.14, [s.dots], rng)
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array(g.pos), 3))
  geo.setAttribute('color', new BufferAttribute(new Float32Array(g.col), 3))
  geo.computeVertexNormals()
  return geo
}

const geoCache = new Map<string, BufferGeometry>()
function cachedGeometry(kind: TreeKind, variant: number, lod: number) {
  const k = `${kind}:${variant}:${lod}`
  let g = geoCache.get(k)
  if (!g) geoCache.set(k, (g = treeGeometry(kind, variant, lod)))
  return g
}

interface TreeSet { near: InstancedMesh; far: InstancedMesh; matrices: Float32Array; lives: Float32Array; xyz: Float32Array }

/**
 * The trees of a city: per species and shape, two InstancedMeshes — the detailed trees near the camera
 * (casting shadows) and plainer ones beyond — with only the instances inside the camera frustum and view
 * distance drawn each frame
 */
export class TreeLayer {
  group = new Group()
  private sets: TreeSet[] = []
  private last = new Vector3(1e9, 0, 1e9)
  private lastDir = new Vector3(0, 0, 1)
  private dir = new Vector3()
  private frustum = new Frustum()
  private viewProj = new Matrix4()
  private bounds = new Sphere(new Vector3(), 18)

  constructor(trees: { kind: TreeKind; data: Float32Array }[], private nearDist = 280, private farDist = 820) {
    const mat = treeMaterial()
    const depth = treeDepthMaterial()
    const m = new Matrix4(), q = new Quaternion(), p = new Vector3(), sc = new Vector3(), up = new Vector3(0, 1, 0)
    for (const { kind, data } of trees) {
      const n = data.length / 7
      for (const variant of [0, 1]) {
        const idx: number[] = []
        for (let i = variant; i < n; i += 2) idx.push(i)
        if (!idx.length) continue
        const matrices = new Float32Array(idx.length * 16), lives = new Float32Array(idx.length * 2), xyz = new Float32Array(idx.length * 3)
        idx.forEach((i, k) => {
          const o = i * 7
          p.set(data[o], data[o + 1], data[o + 2])
          q.setFromAxisAngle(up, data[o + 4])
          sc.setScalar(data[o + 3])
          m.compose(p, q, sc)
          m.toArray(matrices, k * 16)
          lives[k * 2] = data[o + 5]; lives[k * 2 + 1] = data[o + 6]
          xyz[k * 3] = data[o]; xyz[k * 3 + 1] = data[o + 1]; xyz[k * 3 + 2] = data[o + 2]
        })
        const make = (lod: number) => {
          const geo = cachedGeometry(kind, variant, lod).clone()
          setInstanceLife(geo, new Float32Array(idx.length * 2))
          const mesh = new InstancedMesh(geo, mat, idx.length)
          mesh.count = 0
          mesh.frustumCulled = false
          mesh.receiveShadow = true
          mesh.castShadow = lod === 0
          mesh.customDepthMaterial = depth
          this.group.add(mesh)
          return mesh
        }
        this.sets.push({ near: make(0), far: make(1), matrices, lives, xyz })
      }
    }
  }

  /** sort the visible trees between near and far for a camera position and frustum */
  update(cam: Vector3, camera?: Camera, focusDistance = 0) {
    if (camera) camera.getWorldDirection(this.dir)
    if (Math.hypot(cam.x - this.last.x, cam.z - this.last.z) < 15 && Math.abs(cam.y - this.last.y) < 15 && (!camera || this.dir.distanceToSquared(this.lastDir) < 0.008)) return
    this.last.copy(cam)
    if (camera) {
      this.lastDir.copy(this.dir)
      this.viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      this.frustum.setFromProjectionMatrix(this.viewProj)
    }
    const camY = Math.max(0, cam.y)
    const near2 = (this.nearDist + camY * 0.25) ** 2
    const farReach = Math.max(this.farDist + camY * 0.5, focusDistance * 3.2)
    const far2 = farReach * farReach
    for (const s of this.sets) {
      const nm = s.near.instanceMatrix.array as Float32Array, fm = s.far.instanceMatrix.array as Float32Array
      const nl = (s.near.geometry.getAttribute('aLife') as InstancedBufferAttribute).array as Float32Array
      const fl = (s.far.geometry.getAttribute('aLife') as InstancedBufferAttribute).array as Float32Array
      let a = 0, b = 0
      const count = s.lives.length / 2
      for (let i = 0; i < count; i++) {
        const x = s.xyz[i * 3], y = s.xyz[i * 3 + 1], z = s.xyz[i * 3 + 2]
        const dx = x - cam.x, dz = z - cam.z
        const d2 = dx * dx + dz * dz
        if (d2 > far2) continue
        if (camera && d2 > 900) {
          this.bounds.center.set(x, y + 6, z)
          if (!this.frustum.intersectsSphere(this.bounds)) continue
        }
        if (d2 < near2) {
          nm.set(s.matrices.subarray(i * 16, i * 16 + 16), a * 16)
          nl[a * 2] = s.lives[i * 2]; nl[a * 2 + 1] = s.lives[i * 2 + 1]
          a++
        } else {
          fm.set(s.matrices.subarray(i * 16, i * 16 + 16), b * 16)
          fl[b * 2] = s.lives[i * 2]; fl[b * 2 + 1] = s.lives[i * 2 + 1]
          b++
        }
      }
      s.near.count = a
      s.far.count = b
      for (const [mesh, n] of [[s.near, a], [s.far, b]] as const) {
        if (n > 0) {
          mesh.instanceMatrix.clearUpdateRanges()
          mesh.instanceMatrix.addUpdateRange(0, n * 16)
          mesh.instanceMatrix.needsUpdate = true
          const life = mesh.geometry.getAttribute('aLife') as InstancedBufferAttribute
          life.clearUpdateRanges()
          life.addUpdateRange(0, n * 2)
          life.needsUpdate = true
        }
      }
    }
  }

  dispose() {
    for (const s of this.sets) { s.near.geometry.dispose(); s.far.geometry.dispose() }
  }
}
