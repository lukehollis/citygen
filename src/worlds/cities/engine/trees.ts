// Painterly Tiny Glade Trees by species:
// Near trees (d < nearDist) combine gnarled multi-segment Roman trunks/boughs + root moss collars
// with Villa Rustica-style camera-facing painterly brush-leaf cards (spherical crown normals,
// 3-tone gouache grading, golden subsurface rim glow, traveling 2D FBM wind gusts) adapted into
// authentic Mediterranean & world species silhouettes, plus an invisible shadow-proxy hull for crisp
// canopy shadows. Distant trees transition seamlessly to calibrated low-poly instanced gouache meshes.
import {
  BufferAttribute,
  BufferGeometry,
  type Camera,
  Color,
  Frustum,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  Quaternion,
  Sphere,
  Vector3,
} from 'three'
import { tinyGladeArtDB } from '@/art-db/registry'
import { setInstanceLife, treeDepthMaterial, treeLeafCardMaterial, treeMaterial } from './materials'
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
  /** Villa Rustica 3-tone painterly palette [sunlit, mid, deep shade] */
  painterly?: [string, string, string]
  /** branches forking from the trunk */
  branches?: number
  /** a few dots of fruit or blossom */
  dots?: string
}

const SAGE = ['#8f9a5e', '#9aa266', '#868f56']
const OLIVE_GREEN = ['#7d8a50', '#8a9558', '#6f7c46']

export const TREE_SPECS: Record<TreeKind, Spec> = {
  stone_pine: {
    h: 15, bare: 0.62, trunk: 0.36, bark: '#7a5239', form: 'umbrella', spread: 0.88,
    leaf: ['#5e7440', '#667c46', '#58703c'],
    painterly: ['#88a650', '#4f7236', '#284223'],
    branches: 4,
  },
  cypress: {
    h: 14, bare: 0.06, trunk: 0.22, bark: '#5a4232', form: 'spindle', spread: 0.19,
    leaf: ['#40593a', '#4a6340', '#3a5234'],
    painterly: ['#638448', '#395a34', '#1e3725'],
  },
  olive: {
    h: 6.2, bare: 0.36, trunk: 0.32, bark: '#7e6e5c', form: 'round', spread: 1.08,
    leaf: ['#9aa67a', '#8e9a70', '#a3ad82'],
    painterly: ['#c4ce9e', '#889b6d', '#546646'],
    branches: 4,
  },
  holm_oak: {
    h: 10.5, bare: 0.3, trunk: 0.36, bark: '#5e4a3a', form: 'round', spread: 0.96,
    leaf: ['#4e663a', '#57703f', '#486036'],
    painterly: ['#769649', '#456634', '#243c23'],
    branches: 4,
  },
  oak: {
    h: 15, bare: 0.32, trunk: 0.5, bark: '#6a5240', form: 'round', spread: 1.0,
    leaf: OLIVE_GREEN,
    painterly: ['#9eb74e', '#5d8435', '#315127'],
    branches: 4,
  },
  apple: {
    h: 5.5, bare: 0.35, trunk: 0.2, bark: '#5e4a3a', form: 'round', spread: 1.15,
    leaf: ['#6f9446', '#7a9e4c', '#86a852'],
    painterly: ['#a8bf54', '#69923a', '#385a29'],
    branches: 3, dots: '#c0442e',
  },
  plane: {
    h: 19, bare: 0.36, trunk: 0.5, bark: '#9c947a', form: 'round', spread: 0.82,
    leaf: ['#86a04e', '#90a856', '#7c9648'],
    painterly: ['#a9c155', '#688f3b', '#38592a'],
    branches: 4,
  },
  poplar: {
    h: 19, bare: 0.12, trunk: 0.3, bark: '#857a66', form: 'column', spread: 0.25,
    leaf: ['#7f9a4a', '#88a252', '#76914a'],
    painterly: ['#acc254', '#6d923a', '#385828'],
  },
  willow: {
    h: 11, bare: 0.3, trunk: 0.4, bark: '#6a5a44', form: 'weeping', spread: 1.0,
    leaf: ['#9ab060', '#a3b868', '#8fa658'],
    painterly: ['#bad066', '#7ca146', '#42622e'],
    branches: 3,
  },
  elm: {
    h: 18, bare: 0.38, trunk: 0.45, bark: '#5e4c3c', form: 'round', spread: 0.76,
    leaf: OLIVE_GREEN,
    painterly: ['#9bb44c', '#5c8234', '#315026'],
    branches: 4,
  },
  beech: { h: 20, bare: 0.3, trunk: 0.45, bark: '#8a8a80', form: 'round', spread: 0.8, leaf: ['#7a984a', '#84a052', '#708e44'], painterly: ['#a4be52', '#648b39', '#345528'], branches: 3 },
  birch: { h: 14, bare: 0.4, trunk: 0.18, bark: '#e6e2d8', form: 'round', spread: 0.45, leaf: ['#9ab45a', '#a6bd62'], painterly: ['#bdd166', '#83a845', '#496a2f'], branches: 2 },
  fir: { h: 22, bare: 0.1, trunk: 0.35, bark: '#5a4232', form: 'cone', spread: 0.36, leaf: ['#3f5a3a', '#46613f', '#3a5436'], painterly: ['#5f8147', '#3a5935', '#1f3624'] },
  spruce: { h: 24, bare: 0.08, trunk: 0.35, bark: '#5a4232', form: 'tiers', spread: 0.34, leaf: ['#3a5638', '#41603c'], painterly: ['#5b7c46', '#355432', '#1d3422'] },
  larch: { h: 22, bare: 0.12, trunk: 0.32, bark: '#6a4e3a', form: 'cone', spread: 0.32, leaf: ['#7a9a52', '#84a258'], painterly: ['#a6be56', '#6c8f3e', '#3a592b'] },
  cedar: { h: 20, bare: 0.25, trunk: 0.5, bark: '#5e4636', form: 'flat', spread: 0.9, leaf: ['#4f6a48', '#58724e'], painterly: ['#759355', '#47653e', '#263e28'], branches: 4 },
  date_palm: { h: 14, bare: 0.86, trunk: 0.25, bark: '#8a6e4e', form: 'palm', spread: 0.5, leaf: ['#7a9a48', '#86a452', '#6e8e42'] },
  fan_palm: { h: 10, bare: 0.85, trunk: 0.22, bark: '#7a6a58', form: 'palm', spread: 0.45, leaf: ['#6e9448', '#78a050'] },
  tamarisk: { h: 6, bare: 0.3, trunk: 0.22, bark: '#6a5a48', form: 'round', spread: 1.0, leaf: ['#9aa88a', '#a4b090'], painterly: ['#c2cda5', '#8e9e74', '#5a6a4d'], branches: 3 },
  acacia: { h: 8, bare: 0.6, trunk: 0.25, bark: '#6a5a46', form: 'umbrella', spread: 1.3, leaf: ['#8a9a50', '#94a456'], painterly: ['#b0be5b', '#768c3e', '#43582a'], branches: 3 },
  fig: { h: 7, bare: 0.35, trunk: 0.3, bark: '#8a8070', form: 'round', spread: 1.1, leaf: ['#6f8e44', '#7a984a'], painterly: ['#96b24c', '#5d8135', '#325126'], branches: 3 },
  sycamore_fig: { h: 12, bare: 0.35, trunk: 0.55, bark: '#8a7c62', form: 'round', spread: 1.2, leaf: ['#6f8a44', '#78944a'], painterly: ['#94b04b', '#5b7e34', '#314f25'], branches: 4 },
  citrus: { h: 4.5, bare: 0.3, trunk: 0.15, bark: '#5e4c3a', form: 'round', spread: 0.9, leaf: ['#4f7a3a', '#588440'], painterly: ['#7aa348', '#487334', '#264622'], dots: '#e89a2a' },
  cherry: { h: 7, bare: 0.38, trunk: 0.22, bark: '#5a3e34', form: 'round', spread: 1.1, leaf: ['#eab8c6', '#f2c8d2', '#e2aabb'], painterly: ['#fbdce4', '#e5a7b8', '#b56f84'], branches: 3 },
  maple: { h: 12, bare: 0.35, trunk: 0.32, bark: '#5e4a3a', form: 'round', spread: 0.9, leaf: ['#8aa04a', '#b8742e', '#94a850'], painterly: ['#d89a45', '#9d6c32', '#5c4124'], branches: 3 },
  ginkgo: { h: 14, bare: 0.35, trunk: 0.3, bark: '#6a5a48', form: 'column', spread: 0.5, leaf: ['#a8b450', '#b4bc58'], painterly: ['#d8cf5e', '#a4a83f', '#636c29'] },
  bamboo: { h: 9, bare: 0.4, trunk: 0.06, bark: '#8a9a50', form: 'bamboo', spread: 0.35, leaf: ['#8aa652', '#96b05a'], painterly: ['#b4ca60', '#7ca142', '#47682c'] },
  japanese_pine: { h: 9, bare: 0.45, trunk: 0.28, bark: '#5a4232', form: 'flat', spread: 1.1, leaf: ['#3f5a3a', '#4a6440'], painterly: ['#68884c', '#3c5d36', '#213a24'], branches: 3 },
  mulberry: { h: 9, bare: 0.35, trunk: 0.3, bark: '#6a5644', form: 'round', spread: 1.0, leaf: ['#6f9044', '#78984a'], painterly: ['#96b24c', '#5e8336', '#335227'], branches: 3 },
  chestnut: { h: 18, bare: 0.32, trunk: 0.5, bark: '#5e4a38', form: 'round', spread: 0.95, leaf: ['#6a8a40', '#749446'], painterly: ['#96b04b', '#5a7e34', '#2f4e25'], branches: 4 },
  linden: { h: 18, bare: 0.3, trunk: 0.45, bark: '#5e4c3c', form: 'round', spread: 0.7, leaf: ['#7a9a48', '#84a24e'], painterly: ['#a4be52', '#648b39', '#345528'], branches: 3 },
  ahuehuete: { h: 20, bare: 0.3, trunk: 0.9, bark: '#6a5a48', form: 'round', spread: 0.9, leaf: ['#5a7a40', '#648446'], painterly: ['#83a24c', '#4f7334', '#2a4724'], branches: 4 },
  ceiba: { h: 24, bare: 0.55, trunk: 0.8, bark: '#8a8a7a', form: 'umbrella', spread: 1.0, leaf: ['#5e8a3e', '#689446'], painterly: ['#8ab04b', '#527e35', '#2a4d24'], branches: 4 },
  jacaranda: { h: 11, bare: 0.4, trunk: 0.3, bark: '#5e4c3c', form: 'round', spread: 1.1, leaf: ['#9a7ac2', '#a888ca', '#8e6eb8'], painterly: ['#c7a8eb', '#9570c4', '#5b418a'], branches: 3 },
  eucalyptus: { h: 22, bare: 0.45, trunk: 0.35, bark: '#c8bca8', form: 'round', spread: 0.55, leaf: ['#8a9e7a', '#94a684'], painterly: ['#b5c49a', '#7c926c', '#4a5d46'], branches: 3 },
  shrub: {
    h: 1.7, bare: 0, trunk: 0.06, bark: '#5a4a3a', form: 'bush', spread: 1.25,
    leaf: SAGE,
    painterly: ['#a2b65a', '#68853e', '#38542a'],
  },
}

// --- low-poly far LOD & trunk/bough builder ---------------------------------------------------------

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

/** a smooth-tapered multi-sided organic limb segment from a to b */
function limb(g: Geo, a: Vector3, b: Vector3, r0: number, r1: number, sides: number, color: string, rng: Rng) {
  const dir = b.clone().sub(a)
  if (dir.lengthSq() < 1e-8) return
  dir.normalize()
  const ref = Math.abs(dir.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0)
  const u = new Vector3().crossVectors(dir, ref).normalize()
  const v = new Vector3().crossVectors(dir, u).normalize()
  const ring = (c: Vector3, r: number) => Array.from({ length: sides }, (_, i) => {
    const t = (i / sides) * Math.PI * 2
    return c.clone().add(u.clone().multiplyScalar(Math.cos(t) * r)).add(v.clone().multiplyScalar(Math.sin(t) * r))
  })
  const A = ring(a, r0), B = ring(b, r1)
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides
    const c = shadeColor(color, 0.88 + rng() * 0.22)
    g.tri(A[i], B[i], B[j], c)
    g.tri(A[i], B[j], A[j], c)
  }
}

let SUBDIVIDE = true

function blob(g: Geo, c: Vector3, rx: number, ry: number, rz: number, colors: string[], rng: Rng, flatBottom = 0.3) {
  const t = (1 + Math.sqrt(5)) / 2
  const V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]]
    .map(([x, y, z]) => new Vector3(x, y, z).normalize())
  const F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]]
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

// --- Villa Rustica-style Painterly Tree Builder (Gnarled Wood + Instanced Brush-Leaf Card Canopy) ----

interface CanopyPuff {
  cx: number
  cy: number
  cz: number
  rx: number
  ry: number
  rz: number
  cards: number
}

interface PainterlyTreeAsset {
  wood: BufferGeometry
  canopy: BufferGeometry | null
  shadow: BufferGeometry
}

function paletteForSpec(kind: TreeKind, s: Spec, variant: number): [Color, Color, Color] {
  // Villa Rustica multi-hue woodland warmth: deciduous variant 1 introduces golden-ochre & warm blush crowns!
  if (variant === 1 && (kind === 'oak' || kind === 'plane' || kind === 'elm' || kind === 'chestnut' || kind === 'linden')) {
    return [new Color('#c9c26c'), new Color('#93a04c'), new Color('#4c5c2e')]
  }
  if (variant === 1 && (kind === 'fig' || kind === 'apple' || kind === 'beech' || kind === 'maple')) {
    return [new Color('#ebb065'), new Color('#b37c42'), new Color('#5c4632')]
  }
  if (s.painterly) {
    return [new Color(s.painterly[0]), new Color(s.painterly[1]), new Color(s.painterly[2])]
  }
  const mid = new Color(s.leaf[0])
  const lit = mid.clone().offsetHSL(0.015, 0.06, 0.14)
  const shade = mid.clone().offsetHSL(-0.02, 0.04, -0.14)
  return [lit, mid, shade]
}

function buildNearPainterlyTree(kind: TreeKind, variant: number): PainterlyTreeAsset {
  const s = TREE_SPECS[kind]
  const rng = makeRng(3100 + variant * 131 + kind.length * 29 + kind.charCodeAt(0) * 7)
  const g = new Geo()
  const H = s.h
  const top = H * s.bare
  const W = H * s.spread
  const leanX = rng.range(-0.38, 0.38) * Math.min(1.4, s.trunk * 3.2)
  const leanZ = rng.range(-0.38, 0.38) * Math.min(1.4, s.trunk * 3.2)
  const trunkTop = new Vector3(leanX, Math.max(top, H * 0.18), leanZ)
  const branchEnds: Vector3[] = []

  // 1. Gnarled sinuous multi-segment trunk + root buttress flares + basal moss cushions
  if (s.form === 'palm') {
    // Palms keep arched sculptural fronds directly in wood geometry (no puffy round cards)
    const full = treeGeometry(kind, variant, 0)
    return { wood: full, canopy: null, shadow: treeGeometry(kind, variant, 1) }
  }

  if (s.form === 'bamboo') {
    const puffs: CanopyPuff[] = []
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + rng() * 0.45
      const r = rng() * W * 0.38
      const foot = new Vector3(Math.cos(a) * r, -0.15, Math.sin(a) * r)
      const hCulm = H * rng.range(0.72, 1.0)
      const midPt = foot.clone().add(new Vector3(rng.range(-0.22, 0.22), hCulm * 0.52, rng.range(-0.22, 0.22)))
      const tip = foot.clone().add(new Vector3(rng.range(-0.65, 0.65), hCulm, rng.range(-0.65, 0.65)))
      limb(g, foot, midPt, 0.065, 0.052, 5, s.bark, rng)
      limb(g, midPt, tip, 0.052, 0.032, 5, s.bark, rng)
      if (i % 2 === 0) puffs.push({ cx: tip.x, cy: tip.y - 0.6, cz: tip.z, rx: 1.05, ry: 1.25, rz: 1.05, cards: 6 })
    }
    const wood = finalizeGeo(g)
    return { wood, canopy: buildLeafCardsFromPuffs(puffs, new Vector3(0, H * 0.72, 0), W * 0.65, kind, s, variant, rng), shadow: treeGeometry(kind, variant, 1) }
  }

  if (s.form !== 'bush') {
    // 4-segment curving trunk with buttress flare & root moss collar
    const p0 = new Vector3(0, -0.35, 0)
    const p1 = new Vector3(leanX * 0.14, Math.min(1.1, trunkTop.y * 0.18), leanZ * 0.14)
    const p2 = new Vector3(leanX * 0.48 + rng.range(-0.18, 0.18) * s.trunk * 2, trunkTop.y * 0.56, leanZ * 0.48 + rng.range(-0.18, 0.18) * s.trunk * 2)
    const p3 = trunkTop.clone()
    limb(g, p0, p1, s.trunk * 1.48, s.trunk * 1.06, 7, s.bark, rng)
    limb(g, p1, p2, s.trunk * 1.06, s.trunk * 0.80, 7, s.bark, rng)
    limb(g, p2, p3, s.trunk * 0.80, s.trunk * 0.58, 6, s.bark, rng)
    // Exposed flaring root knees + subtle mossy root cushions
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + rng() * 0.55
      const rootOut = new Vector3(Math.cos(a) * s.trunk * 2.1, -0.18, Math.sin(a) * s.trunk * 2.1)
      limb(g, new Vector3(Math.cos(a) * s.trunk * 0.55, 0.55, Math.sin(a) * s.trunk * 0.55), rootOut, s.trunk * 0.46, s.trunk * 0.18, 5, s.bark, rng)
      if (k % 2 === 0) {
        SUBDIVIDE = false
        blob(g, new Vector3(Math.cos(a) * s.trunk * 1.35, 0.08, Math.sin(a) * s.trunk * 1.35), s.trunk * 0.95, s.trunk * 0.42, s.trunk * 0.85, ['#547c30', '#70983c'], rng, 0.1)
      }
    }
    // Forked primary & secondary boughs reaching cleanly into crown lobes
    const bCount = s.branches ?? (s.form === 'umbrella' ? 4 : 0)
    for (let i = 0; i < bCount; i++) {
      const a = (i / Math.max(1, bCount)) * Math.PI * 2 + rng() * 0.65
      const reach = s.form === 'umbrella' ? W * rng.range(0.32, 0.44) : W * rng.range(0.24, 0.36)
      const lift = s.form === 'umbrella' ? H * rng.range(0.14, 0.22) : H * rng.range(0.08, 0.18)
      const forkBase = p2.clone().lerp(p3, rng.range(0.65, 0.95))
      const elbow = forkBase.clone().add(new Vector3(Math.cos(a) * reach * 0.52, lift * 0.58, Math.sin(a) * reach * 0.52))
      const end = forkBase.clone().add(new Vector3(Math.cos(a) * reach, lift, Math.sin(a) * reach))
      limb(g, forkBase, elbow, s.trunk * 0.54, s.trunk * 0.34, 5, s.bark, rng)
      limb(g, elbow, end, s.trunk * 0.34, s.trunk * 0.18, 5, s.bark, rng)
      branchEnds.push(end)
    }
  } else {
    // Low woody stems inside bush
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + rng() * 0.6
      limb(g, new Vector3(0, -0.1, 0), new Vector3(Math.cos(a) * H * 0.35, H * 0.5, Math.sin(a) * H * 0.35), 0.06, 0.025, 4, s.bark, rng)
    }
  }

  // 2. Build species-authentic Villa Rustica multi-puff painterly brush-leaf card canopy!
  const puffs: CanopyPuff[] = []
  const crownY = top + (H - top) * 0.5
  let crownCenter = new Vector3(leanX, crownY, leanZ)
  let crownRadius = Math.max(W * 0.48, (H - top) * 0.48)

  switch (s.form) {
    case 'umbrella': {
      // Iconic Roman Umbrella Stone Pine (Pinus pinea): broad layered pillowy dome atop sweeping bare boughs
      const baseY = H * 0.80
      crownCenter = new Vector3(leanX, H * 0.82, leanZ)
      crownRadius = W * 0.52
      // Lush central flattened crest + 6 scalloped radial umbrella lobes
      puffs.push({ cx: leanX, cy: H * 0.90, cz: leanZ, rx: W * 0.34, ry: H * 0.11, rz: W * 0.34, cards: 14 })
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + rng() * 0.38
        const r = W * rng.range(0.24, 0.34)
        puffs.push({
          cx: leanX + Math.cos(a) * r,
          cy: baseY + rng.range(0.02, 0.09) * H,
          cz: leanZ + Math.sin(a) * r,
          rx: W * rng.range(0.24, 0.30),
          ry: H * rng.range(0.085, 0.12),
          rz: W * rng.range(0.24, 0.30),
          cards: 9,
        })
      }
      break
    }
    case 'spindle': {
      // Tuscan / Roman Flame Cypress (Cupressus sempervirens): slender tapering vertical flame spire!
      crownCenter = new Vector3(leanX * 0.4, H * 0.48, leanZ * 0.4)
      crownRadius = H * 0.46
      const tiers = [
        [0.14, 0.44, 0.11, 7],
        [0.30, 0.54, 0.14, 9],
        [0.48, 0.50, 0.14, 9],
        [0.65, 0.40, 0.13, 8],
        [0.80, 0.28, 0.12, 7],
        [0.92, 0.16, 0.09, 5],
      ]
      for (const [hf, wf, ryf, cnt] of tiers) {
        puffs.push({
          cx: leanX * hf + rng.range(-0.12, 0.12),
          cy: H * hf,
          cz: leanZ * hf + rng.range(-0.12, 0.12),
          rx: W * wf,
          ry: H * ryf,
          rz: W * wf,
          cards: cnt,
        })
      }
      break
    }
    case 'column': {
      // Shimmering columnar Italian Poplar / Ginkgo
      crownCenter = new Vector3(leanX * 0.5, top + (H - top) * 0.48, leanZ * 0.5)
      crownRadius = (H - top) * 0.48
      for (let i = 0; i < 6; i++) {
        const t = i / 5
        const wf = 0.38 + 0.22 * Math.sin(t * Math.PI)
        puffs.push({
          cx: leanX * 0.5 + rng.range(-0.22, 0.22),
          cy: top + (H - top) * (0.14 + t * 0.78),
          cz: leanZ * 0.5 + rng.range(-0.22, 0.22),
          rx: W * wf,
          ry: (H - top) * 0.16,
          rz: W * wf,
          cards: 8,
        })
      }
      break
    }
    case 'cone':
    case 'tiers': {
      crownCenter = new Vector3(leanX * 0.3, top + (H - top) * 0.44, leanZ * 0.3)
      crownRadius = (H - top) * 0.48
      for (let i = 0; i < 6; i++) {
        const t = i / 5
        const rTier = W * 0.48 * (1.0 - t * 0.76)
        puffs.push({
          cx: leanX * 0.3,
          cy: top + (H - top) * (0.10 + t * 0.80),
          cz: leanZ * 0.3,
          rx: Math.max(0.65, rTier),
          ry: (H - top) * 0.14,
          rz: Math.max(0.65, rTier),
          cards: Math.max(5, Math.round(10 - t * 4)),
        })
      }
      break
    }
    case 'flat': {
      // Cedar / pruned pine horizontal layered cloud plates
      crownCenter = new Vector3(leanX, top + (H - top) * 0.55, leanZ)
      crownRadius = W * 0.52
      for (let i = 0; i < 5; i++) {
        const e = branchEnds[i % Math.max(1, branchEnds.length)] ?? trunkTop
        puffs.push({
          cx: e.x * 1.15,
          cy: e.y + H * (0.04 + i * 0.05),
          cz: e.z * 1.15,
          rx: W * 0.30,
          ry: H * 0.08,
          rz: W * 0.30,
          cards: 10,
        })
      }
      puffs.push({ cx: leanX, cy: H * 0.93, cz: leanZ, rx: W * 0.24, ry: H * 0.08, rz: W * 0.24, cards: 9 })
      break
    }
    case 'weeping': {
      // Tiber Riverbank Weeping Willow: cascading sunlit-chartreuse curtains drooping around boughs
      crownCenter = new Vector3(leanX, crownY, leanZ)
      crownRadius = W * 0.50
      puffs.push({ cx: leanX, cy: crownY + (H - top) * 0.18, cz: leanZ, rx: W * 0.34, ry: (H - top) * 0.34, rz: W * 0.34, cards: 12 })
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + rng() * 0.35
        const r = W * rng.range(0.24, 0.34)
        puffs.push({
          cx: leanX + Math.cos(a) * r,
          cy: crownY - (H - top) * rng.range(0.04, 0.24),
          cz: leanZ + Math.sin(a) * r,
          rx: W * rng.range(0.20, 0.27),
          ry: (H - top) * rng.range(0.32, 0.44),
          rz: W * rng.range(0.20, 0.27),
          cards: 8,
        })
      }
      break
    }
    case 'bush': {
      crownCenter = new Vector3(0, H * 0.46, 0)
      crownRadius = H * 0.85
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + rng() * 0.5
        const r = i === 0 ? 0.08 : H * 0.30
        puffs.push({
          cx: Math.cos(a) * r,
          cy: H * (0.42 + (i === 0 ? 0.10 : 0)),
          cz: Math.sin(a) * r,
          rx: H * 0.56,
          ry: H * 0.44,
          rz: H * 0.56,
          cards: 8,
        })
      }
      break
    }
    default: {
      // Olive, Holm Oak, Plane, Oak, Elm, Fig, Apple, Citrus — Villa Rustica multi-puff sculpted gouache dome!
      const isOlive = kind === 'olive'
      crownCenter = new Vector3(leanX, crownY, leanZ)
      crownRadius = Math.max(W * 0.48, (H - top) * 0.48)
      puffs.push({
        cx: leanX,
        cy: crownY + (H - top) * 0.16,
        cz: leanZ,
        rx: W * 0.34,
        ry: (H - top) * (isOlive ? 0.30 : 0.36),
        rz: W * 0.34,
        cards: 13,
      })
      const sidePuffs = isOlive ? 5 : 6
      for (let i = 0; i < sidePuffs; i++) {
        const a = (i / sidePuffs) * Math.PI * 2 + rng() * 0.45
        const e = branchEnds[i % Math.max(1, branchEnds.length)]
        const r = W * rng.range(0.22, 0.32)
        const px = e ? e.x * 0.65 + Math.cos(a) * W * 0.14 : leanX + Math.cos(a) * r
        const pz = e ? e.z * 0.65 + Math.sin(a) * W * 0.14 : leanZ + Math.sin(a) * r
        puffs.push({
          cx: px,
          cy: crownY + rng.range(-0.14, 0.22) * (H - top),
          cz: pz,
          rx: W * rng.range(0.21, 0.29),
          ry: (H - top) * rng.range(0.22, 0.32),
          rz: W * rng.range(0.21, 0.29),
          cards: 9,
        })
      }
      break
    }
  }

  // Subtle fruit accents for orchard trees (apple / citrus)
  if (s.dots) {
    SUBDIVIDE = false
    for (let i = 0; i < 8; i++) {
      const a = rng() * Math.PI * 2
      blob(g, new Vector3(leanX + Math.cos(a) * W * 0.34, crownY + rng.range(-0.22, 0.24) * (H - top), leanZ + Math.sin(a) * W * 0.34), 0.16, 0.16, 0.16, [s.dots], rng)
    }
  }

  const wood = finalizeGeo(g)
  const canopy = buildLeafCardsFromPuffs(puffs, crownCenter, crownRadius, kind, s, variant, rng)
  const shadow = treeGeometry(kind, variant, 1)
  return { wood, canopy, shadow }
}

function buildLeafCardsFromPuffs(
  puffs: CanopyPuff[],
  crownCenter: Vector3,
  crownRadius: number,
  kind: TreeKind,
  spec: Spec,
  variant: number,
  rng: Rng,
): BufferGeometry {
  const [baseLit, baseMid, baseShade] = paletteForSpec(kind, spec, variant)
  // Match Villa Rustica lushness (1.35x denser overlapping painterly brush-leaf cards per puff)
  const boosted = puffs.map(pf => ({ ...pf, cards: Math.min(20, Math.round(pf.cards * 1.35)) }))
  let totalCards = 0
  for (const pf of boosted) totalCards += pf.cards

  const positions = new Float32Array(totalCards * 4 * 3)
  const uvs = new Float32Array(totalCards * 4 * 2)
  const aCardLocal = new Float32Array(totalCards * 4 * 3)
  const aCrownCenter = new Float32Array(totalCards * 4 * 3)
  const aCardParams = new Float32Array(totalCards * 4 * 4)
  const aColLit = new Float32Array(totalCards * 4 * 3)
  const aColMid = new Float32Array(totalCards * 4 * 3)
  const aColShade = new Float32Array(totalCards * 4 * 3)
  const indices = new Uint16Array(totalCards * 6)

  const corners: [number, number, number, number][] = [
    [-0.5, -0.5, 0, 0],
    [0.5, -0.5, 1, 0],
    [0.5, 0.5, 1, 1],
    [-0.5, 0.5, 0, 1],
  ]

  let cIdx = 0
  const tmpLit = new Color()
  const tmpMid = new Color()
  const tmpShade = new Color()

  for (const pf of boosted) {
    // Subtle per-puff painterly tonal drift (like Villa Rustica's multi-hue brush dabs)
    const hueShift = (rng() - 0.5) * 0.028
    const lumShift = (rng() - 0.5) * 0.045
    tmpLit.copy(baseLit).offsetHSL(hueShift, 0, lumShift)
    tmpMid.copy(baseMid).offsetHSL(hueShift, 0, lumShift * 0.8)
    tmpShade.copy(baseShade).offsetHSL(hueShift, 0, lumShift * 0.6)

    for (let k = 0; k < pf.cards; k++) {
      const theta = k * 2.3999632 + (rng() - 0.5) * 0.38
      const u = ((k + 0.5) / pf.cards) * 2 - 1 + (rng() - 0.5) * 0.18
      const clampedU = Math.max(-0.98, Math.min(0.98, u))
      const sinT = Math.sqrt(Math.max(0, 1 - clampedU * clampedU))
      const shell = 0.48 + 0.52 * Math.pow(rng(), 0.55)

      const lx = pf.cx + Math.cos(theta) * sinT * pf.rx * shell
      const ly = pf.cy + clampedU * pf.ry * shell
      const lz = pf.cz + Math.sin(theta) * sinT * pf.rz * shell

      const cardSize = Math.max(pf.rx, pf.ry) * (0.95 + rng() * 0.34)
      const roll = rng() * Math.PI * 2
      const phase = rng() * 100.0

      const vBase = cIdx * 4
      for (let c = 0; c < 4; c++) {
        const vi = vBase + c
        const [qx, qy, qu, qv] = corners[c]
        positions[vi * 3 + 0] = qx
        positions[vi * 3 + 1] = qy
        positions[vi * 3 + 2] = 0

        uvs[vi * 2 + 0] = qu
        uvs[vi * 2 + 1] = qv

        aCardLocal[vi * 3 + 0] = lx
        aCardLocal[vi * 3 + 1] = ly
        aCardLocal[vi * 3 + 2] = lz

        aCrownCenter[vi * 3 + 0] = crownCenter.x
        aCrownCenter[vi * 3 + 1] = crownCenter.y
        aCrownCenter[vi * 3 + 2] = crownCenter.z

        aCardParams[vi * 4 + 0] = cardSize
        aCardParams[vi * 4 + 1] = roll
        aCardParams[vi * 4 + 2] = phase
        aCardParams[vi * 4 + 3] = crownRadius

        aColLit[vi * 3 + 0] = tmpLit.r
        aColLit[vi * 3 + 1] = tmpLit.g
        aColLit[vi * 3 + 2] = tmpLit.b

        aColMid[vi * 3 + 0] = tmpMid.r
        aColMid[vi * 3 + 1] = tmpMid.g
        aColMid[vi * 3 + 2] = tmpMid.b

        aColShade[vi * 3 + 0] = tmpShade.r
        aColShade[vi * 3 + 1] = tmpShade.g
        aColShade[vi * 3 + 2] = tmpShade.b
      }
      const iBase = cIdx * 6
      indices[iBase + 0] = vBase + 0
      indices[iBase + 1] = vBase + 1
      indices[iBase + 2] = vBase + 2
      indices[iBase + 3] = vBase + 0
      indices[iBase + 4] = vBase + 2
      indices[iBase + 5] = vBase + 3
      cIdx++
    }
  }

  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(positions, 3))
  geo.setAttribute('uv', new BufferAttribute(uvs, 2))
  geo.setAttribute('aCardLocal', new BufferAttribute(aCardLocal, 3))
  geo.setAttribute('aCrownCenter', new BufferAttribute(aCrownCenter, 3))
  geo.setAttribute('aCardParams', new BufferAttribute(aCardParams, 4))
  geo.setAttribute('aColLit', new BufferAttribute(aColLit, 3))
  geo.setAttribute('aColMid', new BufferAttribute(aColMid, 3))
  geo.setAttribute('aColShade', new BufferAttribute(aColShade, 3))
  geo.setIndex(new BufferAttribute(indices, 1))
  return geo
}

function finalizeGeo(g: Geo): BufferGeometry {
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array(g.pos), 3))
  geo.setAttribute('color', new BufferAttribute(new Float32Array(g.col), 3))
  geo.computeVertexNormals()
  return geo
}

export function clearTreeGeometryCache() {
  geoCache.clear()
  painterlyCache.clear()
}

export function treeGeometry(kind: TreeKind, variant = 0, lod = 0): BufferGeometry {
  if (lod === 0) {
    const customFlora = tinyGladeArtDB.getFloraBlueprint(kind)
    if (customFlora) return customFlora.buildGeometry(variant, lod)
  }
  SUBDIVIDE = lod === 0
  const s = TREE_SPECS[kind]
  const rng = makeRng(1000 + variant * 97 + kind.length * 13 + kind.charCodeAt(0))
  const g = new Geo()
  const H = s.h, top = H * s.bare
  const trunkTop = new Vector3(rng.range(-0.3, 0.3) * s.trunk * 2, Math.max(top, H * 0.15), rng.range(-0.3, 0.3) * s.trunk * 2)
  const W = H * s.spread
  if (s.form !== 'bush' && s.form !== 'bamboo') {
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
  const farPalette = s.painterly ? [s.painterly[1], s.painterly[0], s.painterly[2]] : s.leaf
  switch (s.form) {
    case 'round': case 'weeping': {
      const n = 4 + Math.round(rng() * 2)
      blob(g, new Vector3(0, crownY + (H - top) * 0.12, 0), W * 0.36, (H - top) * 0.42, W * 0.36, farPalette, rng)
      for (let i = 0; i < n; i++) {
        const e = branchEnds[i % Math.max(1, branchEnds.length)] ?? new Vector3(0, crownY, 0)
        const a = rng() * Math.PI * 2
        const c = new Vector3(e.x + Math.cos(a) * W * 0.1, crownY + rng.range(-0.15, 0.25) * (H - top) - (s.form === 'weeping' ? (H - top) * 0.15 : 0), e.z + Math.sin(a) * W * 0.1)
        blob(g, c, W * rng.range(0.2, 0.3), (H - top) * rng.range(0.24, 0.34) * (s.form === 'weeping' ? 1.3 : 1), W * rng.range(0.2, 0.3), farPalette, rng)
      }
      break
    }
    case 'umbrella': {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + rng() * 0.5
        const r = i === 0 ? 0 : W * 0.26
        blob(g, new Vector3(Math.cos(a) * r, H * 0.86 + rng() * H * 0.04, Math.sin(a) * r), W * 0.3, H * 0.09, W * 0.3, farPalette, rng, 0.1)
      }
      break
    }
    case 'spindle': {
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
        const c = leafColor(farPalette[(i + k) % farPalette.length], 0.88 + rng() * 0.16)
        g.tri(pts[k][i], pts[k + 1][i], pts[k + 1][j], c)
        g.tri(pts[k][i], pts[k + 1][j], pts[k][j], c)
      }
      break
    }
    case 'column': {
      for (let i = 0; i < 4; i++) blob(g, new Vector3(rng.range(-0.3, 0.3), top + (H - top) * (0.15 + i * 0.22), rng.range(-0.3, 0.3)), W * 0.5, (H - top) * 0.2, W * 0.5, farPalette, rng)
      break
    }
    case 'cone': {
      cone(g, new Vector3(0, top, 0), W * 0.5, H - top, 8, farPalette, rng)
      break
    }
    case 'tiers': {
      for (let i = 0; i < 4; i++) {
        const y = top + (H - top) * i * 0.22
        cone(g, new Vector3(0, y, 0), W * 0.5 * (1 - i * 0.2), (H - top) * 0.38, 8, farPalette, rng)
      }
      break
    }
    case 'flat': {
      for (let i = 0; i < 4; i++) {
        const e = branchEnds[i % Math.max(1, branchEnds.length)] ?? trunkTop
        blob(g, new Vector3(e.x * 1.1, e.y + H * 0.04 + i * H * 0.05, e.z * 1.1), W * 0.3, H * 0.06, W * 0.3, farPalette, rng, 0.05)
      }
      blob(g, new Vector3(0, H * 0.95, 0), W * 0.2, H * 0.06, W * 0.2, farPalette, rng, 0.05)
      break
    }
    case 'palm': {
      const crown = new Vector3(0, H, 0)
      blob(g, crown, 0.6, 0.5, 0.6, [s.bark], rng)
      for (let i = 0; i < 11; i++) {
        const a = (i / 11) * Math.PI * 2 + rng() * 0.3
        const len = W * rng.range(0.85, 1.1)
        const droop = rng.range(0.35, 0.7)
        const mid = crown.clone().add(new Vector3(Math.cos(a) * len * 0.5, 0.9, Math.sin(a) * len * 0.5))
        const tip = crown.clone().add(new Vector3(Math.cos(a) * len, -len * droop * 0.6, Math.sin(a) * len))
        const side = new Vector3(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(len * 0.16)
        const c = leafColor(farPalette[i % farPalette.length], 0.9 + rng() * 0.15)
        g.tri(crown, mid.clone().add(side), mid, c)
        g.tri(crown, mid, mid.clone().sub(side), c)
        g.tri(mid, mid.clone().add(side), tip, c)
        g.tri(mid, tip, mid.clone().sub(side), leafColor(farPalette[0], 0.8))
      }
      break
    }
    case 'bush': {
      for (let i = 0; i < 3; i++) blob(g, new Vector3(rng.range(-0.4, 0.4) * H, H * 0.4, rng.range(-0.4, 0.4) * H), H * 0.55, H * 0.45, H * 0.55, farPalette, rng)
      break
    }
    case 'bamboo': {
      for (let i = 0; i < 9; i++) {
        const a = rng() * Math.PI * 2, r = rng() * W * 0.4
        const foot = new Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)
        const tip = foot.clone().add(new Vector3(rng.range(-0.6, 0.6), H * rng.range(0.75, 1), rng.range(-0.6, 0.6)))
        limb(g, foot, tip, 0.06, 0.04, 4, s.bark, rng)
        blob(g, tip.clone().sub(new Vector3(0, 0.8, 0)), 0.7, 1.0, 0.7, farPalette, rng)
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
  return finalizeGeo(g)
}

const geoCache = new Map<string, BufferGeometry>()
function cachedGeometry(kind: TreeKind, variant: number, lod: number) {
  const k = `${kind}:${variant}:${lod}`
  let g = geoCache.get(k)
  if (!g) geoCache.set(k, (g = treeGeometry(kind, variant, lod)))
  return g
}

const painterlyCache = new Map<string, PainterlyTreeAsset>()
function cachedPainterlyTree(kind: TreeKind, variant: number): PainterlyTreeAsset {
  const k = `${kind}:${variant}`
  let a = painterlyCache.get(k)
  if (!a) painterlyCache.set(k, (a = buildNearPainterlyTree(kind, variant)))
  return a
}

interface TreeSet {
  nearWood: InstancedMesh
  nearCanopy: InstancedMesh | null
  nearShadow: InstancedMesh | null
  far: InstancedMesh
  matrices: Float32Array
  lives: Float32Array
  xyz: Float32Array
}

/**
 * The trees of a city: per species & shape, near trees render gnarled Roman trunks/boughs +
 * Villa Rustica-style painterly brush-leaf card canopies + crisp canopy shadow proxies;
 * distant trees transition smoothly to calibrated low-poly gouache meshes.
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
  private mat = treeMaterial()
  private leafMat = treeLeafCardMaterial()
  private depth = treeDepthMaterial()
  private shadowProxyMat = new MeshBasicMaterial({ colorWrite: false, depthWrite: false })

  constructor(trees: { kind: TreeKind; data: Float32Array }[], private nearDist = 640, private farDist = 1280) {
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

        const asset = cachedPainterlyTree(kind, variant)

        // 1. Near gnarled trunk, boughs & root moss mesh
        const woodGeo = asset.wood.clone()
        setInstanceLife(woodGeo, new Float32Array(idx.length * 2))
        const nearWood = new InstancedMesh(woodGeo, this.mat, idx.length)
        nearWood.count = 0
        nearWood.frustumCulled = false
        nearWood.receiveShadow = true
        nearWood.castShadow = true
        nearWood.customDepthMaterial = this.depth
        this.group.add(nearWood)

        // 2. Near Villa Rustica painterly brush-leaf card crown mesh
        let nearCanopy: InstancedMesh | null = null
        let nearShadow: InstancedMesh | null = null
        if (asset.canopy) {
          const canopyGeo = asset.canopy.clone()
          setInstanceLife(canopyGeo, new Float32Array(idx.length * 2))
          nearCanopy = new InstancedMesh(canopyGeo, this.leafMat, idx.length)
          nearCanopy.count = 0
          nearCanopy.frustumCulled = false
          nearCanopy.receiveShadow = false
          nearCanopy.castShadow = false
          this.group.add(nearCanopy)

          // Invisible shadow-caster hull for lush soft ground shadows without solid canopy blobs!
          const shadowGeo = asset.shadow.clone()
          setInstanceLife(shadowGeo, new Float32Array(idx.length * 2))
          nearShadow = new InstancedMesh(shadowGeo, this.shadowProxyMat, idx.length)
          nearShadow.count = 0
          nearShadow.frustumCulled = false
          nearShadow.receiveShadow = false
          nearShadow.castShadow = true
          nearShadow.customDepthMaterial = this.depth
          this.group.add(nearShadow)
        }

        // 3. Far LOD calibrated instanced gouache mesh
        const farGeo = cachedGeometry(kind, variant, 1).clone()
        setInstanceLife(farGeo, new Float32Array(idx.length * 2))
        const far = new InstancedMesh(farGeo, this.mat, idx.length)
        far.count = 0
        far.frustumCulled = false
        far.receiveShadow = true
        far.castShadow = false
        far.customDepthMaterial = this.depth
        this.group.add(far)

        this.sets.push({ nearWood, nearCanopy, nearShadow, far, matrices, lives, xyz })
      }
    }
  }

  /** sort the visible active-year trees between near painterly leaf-cards and far LOD for a camera position and frustum */
  private lastYear = -1e9
  private lastWalkMode = false
  update(cam: Vector3, camera?: Camera, focusDistance = 0, year?: number) {
    if (camera) camera.getWorldDirection(this.dir)
    const camY = Math.max(0, cam.y)
    const walkMode = focusDistance > 0 && focusDistance < 14 && camY < 60
    const yearMoved = year !== undefined && Math.abs(year - this.lastYear) >= 0.5
    if (
      !yearMoved &&
      walkMode === this.lastWalkMode &&
      Math.hypot(cam.x - this.last.x, cam.z - this.last.z) < 15 &&
      Math.abs(cam.y - this.last.y) < 15 &&
      (!camera || this.dir.distanceToSquared(this.lastDir) < 0.008)
    ) return
    this.last.copy(cam)
    this.lastWalkMode = walkMode
    if (year !== undefined) this.lastYear = year
    if (camera) {
      this.lastDir.copy(this.dir)
      this.viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      this.frustum.setFromProjectionMatrix(this.viewProj)
    }
    // At high aerial / far-back altitudes, switch cleanly to calibrated volumetric far-LOD canopies;
    // on foot, pull near high-poly leaf-card transition to 240 m so occluded background forests use far LOD cleanly.
    const near2 = camY > 720 ? 0 : walkMode ? 240 * 240 : (this.nearDist + camY * 0.28) ** 2
    const farReach = Math.max(this.farDist + camY * 1.45, focusDistance * 4.2, camY > 900 ? 11800 : 0)
    const far2 = farReach * farReach
    const castShadows = camY < 320
    const checkYear = year !== undefined

    for (const s of this.sets) {
      const wm = s.nearWood.instanceMatrix.array as Float32Array
      const wl = (s.nearWood.geometry.getAttribute('aLife') as InstancedBufferAttribute).array as Float32Array
      const cm = s.nearCanopy ? (s.nearCanopy.instanceMatrix.array as Float32Array) : null
      const cl = s.nearCanopy ? ((s.nearCanopy.geometry.getAttribute('aLife') as InstancedBufferAttribute).array as Float32Array) : null
      const sm = s.nearShadow ? (s.nearShadow.instanceMatrix.array as Float32Array) : null
      const sl = s.nearShadow ? ((s.nearShadow.geometry.getAttribute('aLife') as InstancedBufferAttribute).array as Float32Array) : null
      const fm = s.far.instanceMatrix.array as Float32Array
      const fl = (s.far.geometry.getAttribute('aLife') as InstancedBufferAttribute).array as Float32Array

      let a = 0, b = 0
      const count = s.lives.length / 2
      for (let i = 0; i < count; i++) {
        const l0 = s.lives[i * 2], l1 = s.lives[i * 2 + 1]
        if (checkYear && (year! < l0 || year! >= l1)) continue
        const x = s.xyz[i * 3], y = s.xyz[i * 3 + 1], z = s.xyz[i * 3 + 2]
        const dx = x - cam.x, dz = z - cam.z
        const d2 = dx * dx + dz * dz
        if (d2 > far2) continue
        if (camera && d2 > 900) {
          this.bounds.center.set(x, y + 6, z)
          if (!this.frustum.intersectsSphere(this.bounds)) continue
        }
        if (d2 < near2) {
          const matSlice = s.matrices.subarray(i * 16, i * 16 + 16)
          wm.set(matSlice, a * 16)
          wl[a * 2] = l0; wl[a * 2 + 1] = l1
          if (cm && cl) {
            cm.set(matSlice, a * 16)
            cl[a * 2] = l0; cl[a * 2 + 1] = l1
          }
          if (sm && sl) {
            sm.set(matSlice, a * 16)
            sl[a * 2] = l0; sl[a * 2 + 1] = l1
          }
          a++
        } else {
          fm.set(s.matrices.subarray(i * 16, i * 16 + 16), b * 16)
          fl[b * 2] = l0; fl[b * 2 + 1] = l1
          b++
        }
      }

      s.nearWood.count = a
      s.nearWood.castShadow = castShadows && a > 0
      if (s.nearCanopy) s.nearCanopy.count = a
      if (s.nearShadow) {
        s.nearShadow.count = castShadows ? a : 0
        s.nearShadow.castShadow = castShadows && a > 0
      }
      s.far.count = b

      const syncMesh = (mesh: InstancedMesh | null, n: number) => {
        if (!mesh || n <= 0) return
        mesh.instanceMatrix.clearUpdateRanges()
        mesh.instanceMatrix.addUpdateRange(0, n * 16)
        mesh.instanceMatrix.needsUpdate = true
        const life = mesh.geometry.getAttribute('aLife') as InstancedBufferAttribute
        life.clearUpdateRanges()
        life.addUpdateRange(0, n * 2)
        life.needsUpdate = true
      }
      syncMesh(s.nearWood, a)
      syncMesh(s.nearCanopy, a)
      syncMesh(s.nearShadow, castShadows ? a : 0)
      syncMesh(s.far, b)
    }
  }

  dispose() {
    for (const s of this.sets) {
      s.nearWood.geometry.dispose()
      s.nearCanopy?.geometry.dispose()
      s.nearShadow?.geometry.dispose()
      s.far.geometry.dispose()
    }
    this.mat.dispose()
    this.leafMat.dispose()
    this.depth.dispose()
    this.shadowProxyMat.dispose()
  }
}
