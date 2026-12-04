// Full Villa Rustica Botanical, 3D Climbing Ivy, Painterly Brush-Leaf Canopy & Living Meadow Engine
// for Mused Historical Cities (`/rome` and all eras).
//
// Streams camera-centered, world-coordinate-locked GPU instanced flora directly from the city's
// real terrain surface types, building/monument footprints, millimeter-true exterior wall panels
// (`city.ivyWalls`), and plaza tree/garden prop anchors (`plaza-tree-planter`, `roman-garden-bed`):
//   1. 288,000-blade (32,000 x 9-blade) Tiny Glade arched meadow & wall-foot grass carpet with
//      2-layer traveling 2D FBM wind-gust ribbons, upward soft normals, golden SSS & alpha = 0.25.
//   2. 5,200 dainty meadow florets (chamomile daisies, pink clover, buttercups, wild thyme).
//   3. 4,000 shadow-receiving lavender/lupine/foxglove/red-valerian spikes hugging stone bases.
//   4. True Villa Rustica 3D sculpted climbing Hedera ivy: crooked Y-forking #3f2e22 woody twigs,
//      56,000 discrete 10-vertex V-folded cordate 3D leaves (midrib + lateral veins, sage-to-gold
//      age gradient, petiole-pinned wind flutter) & 6,500 5-petal cupped salmon/rose/cream blossoms.
//   5. Genuine Villa Rustica painterly brush-leaf card canopies (`createBrushLeafTexture`) for every
//      `plaza-tree-planter`, `roman-garden-bed`, and 1,250 streamed ground shrubs (zero sphere blobs!).
//   6. Sunlit drifting golden pollen motes (day/sunset) shifting into warm fireflies at dusk.

import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DataTexture,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  MeshDepthMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  Points,
  RGBADepthPacking,
  ShaderMaterial,
  SRGBColorSpace,
  type Texture,
  Vector3,
} from 'three'
import { createBrushLeafTexture, createFlowerSpikeTexture } from '@/scene/textures'
import type { GeneratedCity } from './generate'
import { GroundSurface } from './land'
import { cityUniforms } from './materials'
import { PROP_KINDS } from './props'
import type { WalkSurfaceIndex } from './walkSurface'

const MAX_GRASS = 44000
const MAX_FLORETS = 6400
const MAX_SPIKES = 4200
const MAX_MOSS_CUSHIONS = 5500
const MAX_IVY_STEMS = 16000
const MAX_IVY_LEAVES = 56000
const MAX_IVY_BLOSSOMS = 6500
const MAX_SHRUB_CARDS = 20000

const OPEN_SITE_TYPES = new Set(['plaza', 'forum', 'agora', 'market', 'park', 'garden', 'cemetery'])
const PAVED_SITE_TYPES = new Set(['plaza', 'forum', 'agora', 'market'])
/** cell of the street-quad index the grass carpet consults (metres) */
const PAVED_CELL = 8

const GLSL_WIND_NOISE = /* glsl */ `
  float gHash2(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float gNoise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(gHash2(i), gHash2(i + vec2(1.0, 0.0)), f.x),
      mix(gHash2(i + vec2(0.0, 1.0)), gHash2(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }
  float gFbmWind(vec2 p) {
    return gNoise2(p) * 0.62 + gNoise2(p * 2.13 + 5.7) * 0.38;
  }
`

// --- deterministic fast world hashes ---------------------------------------------------------------

function hash2i(ix: number, iz: number, salt: number): number {
  let h = (Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(salt, 2246822519)) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

function makeSeedRng(seed: number): () => number {
  let s = seed | 0
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function noise2D(x: number, z: number, salt = 17): number {
  const ix = Math.floor(x)
  const iz = Math.floor(z)
  const fx = x - ix
  const fz = z - iz
  const ux = fx * fx * (3 - 2 * fx)
  const uz = fz * fz * (3 - 2 * fz)
  const a = hash2i(ix, iz, salt)
  const b = hash2i(ix + 1, iz, salt)
  const c = hash2i(ix, iz + 1, salt)
  const d = hash2i(ix + 1, iz + 1, salt)
  return (a * (1 - ux) + b * ux) * (1 - uz) + (c * (1 - ux) + d * ux) * uz
}

function fbm2D(x: number, z: number, salt = 17): number {
  return noise2D(x, z, salt) * 0.62 + noise2D(x * 2.07 + 7.3, z * 2.07 - 4.1, salt + 31) * 0.38
}

// --- Villa Rustica exact botanical geometries & textures -------------------------------------------

let sharedBrushLeafTex: Texture | null = null
let sharedFlowerSpikeTex: Texture | null = null
let sharedFloretTex: Texture | null = null

function getBrushLeafTex(): Texture {
  if (sharedBrushLeafTex) return sharedBrushLeafTex
  if (typeof document === 'undefined') {
    const t = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)
    t.needsUpdate = true
    sharedBrushLeafTex = t
    return t
  }
  sharedBrushLeafTex = createBrushLeafTexture()
  return sharedBrushLeafTex
}

function getFlowerSpikeTex(): Texture {
  if (sharedFlowerSpikeTex) return sharedFlowerSpikeTex
  if (typeof document === 'undefined') {
    const t = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)
    t.needsUpdate = true
    sharedFlowerSpikeTex = t
    return t
  }
  sharedFlowerSpikeTex = createFlowerSpikeTexture()
  return sharedFlowerSpikeTex
}

function getDaintyFloretTex(): Texture {
  if (sharedFloretTex) return sharedFloretTex
  if (typeof document === 'undefined') {
    const t = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)
    t.needsUpdate = true
    sharedFloretTex = t
    return t
  }
  const size = 64
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, size, size)
  const c = size * 0.5
  ctx.fillStyle = 'rgba(255, 255, 255, 0.98)'
  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2
    ctx.beginPath()
    ctx.arc(c + Math.cos(ang) * 11, c + Math.sin(ang) * 11, 9.5, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = 'rgba(255, 205, 75, 1.0)'
  ctx.beginPath()
  ctx.arc(c, c, 6.5, 0, Math.PI * 2)
  ctx.fill()
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  sharedFloretTex = tex
  return tex
}

/** Exact 9-blade gracefully arched Villa Rustica grass tuft with per-blade phase & stiffness. */
function createTinyGladeGrassTuftGeometry(): BufferGeometry {
  const BLADES = 9
  const VERTS_PER_BLADE = 9
  const INDICES_PER_BLADE = 21
  const positions = new Float32Array(BLADES * VERTS_PER_BLADE * 3)
  const normals = new Float32Array(BLADES * VERTS_PER_BLADE * 3)
  const uvs = new Float32Array(BLADES * VERTS_PER_BLADE * 2)
  const subVar = new Float32Array(BLADES * VERTS_PER_BLADE * 2)
  const indices = new Uint16Array(BLADES * INDICES_PER_BLADE)
  const rng = makeSeedRng(9911)
  const baseIdx = [0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5, 4, 5, 6, 6, 5, 7, 6, 7, 8]

  for (let b = 0; b < BLADES; b++) {
    const az = (b / BLADES) * Math.PI * 2 + (rng() - 0.5) * 0.45
    const radial = b === 0 ? 0.02 : 0.06 + rng() * 0.14
    const rootX = Math.cos(az) * radial
    const rootZ = Math.sin(az) * radial
    const w0 = 0.024 + rng() * 0.011
    const h = 0.15 + rng() * 0.13
    const archReach = 0.055 + rng() * 0.065
    const yawBlade = az + (rng() - 0.5) * 0.6
    const dirX = Math.cos(yawBlade)
    const dirZ = Math.sin(yawBlade)
    const sideX = -dirZ
    const sideZ = dirX
    const subPhase = b / BLADES + rng() * 0.15
    const subStiff = 0.3 + rng() * 0.7
    const tiers: [number, number, number][] = [
      [0.0, 1.0, 0.0],
      [0.28, 0.80, 0.16],
      [0.56, 0.56, 0.44],
      [0.82, 0.28, 0.76],
    ]
    const vBase = b * VERTS_PER_BLADE
    for (let t = 0; t < 4; t++) {
      const [hFrac, wFrac, bendFrac] = tiers[t]
      const hw = w0 * 0.5 * wFrac
      const py = h * hFrac
      const reach = archReach * bendFrac
      for (let side = -1; side <= 1; side += 2) {
        const vi = vBase + t * 2 + (side > 0 ? 1 : 0)
        positions[vi * 3 + 0] = rootX + dirX * reach + sideX * (side * hw)
        positions[vi * 3 + 1] = py
        positions[vi * 3 + 2] = rootZ + dirZ * reach + sideZ * (side * hw)
        normals[vi * 3 + 0] = sideX * side * 0.2
        normals[vi * 3 + 1] = 0.98
        normals[vi * 3 + 2] = sideZ * side * 0.2
        uvs[vi * 2 + 0] = side > 0 ? 1 : 0
        uvs[vi * 2 + 1] = hFrac
        subVar[vi * 2 + 0] = subPhase
        subVar[vi * 2 + 1] = subStiff
      }
    }
    const apexVi = vBase + 8
    positions[apexVi * 3 + 0] = rootX + dirX * archReach
    positions[apexVi * 3 + 1] = h
    positions[apexVi * 3 + 2] = rootZ + dirZ * archReach
    normals[apexVi * 3 + 0] = 0
    normals[apexVi * 3 + 1] = 1
    normals[apexVi * 3 + 2] = 0
    uvs[apexVi * 2 + 0] = 0.5
    uvs[apexVi * 2 + 1] = 1.0
    subVar[apexVi * 2 + 0] = subPhase
    subVar[apexVi * 2 + 1] = subStiff
    const iBase = b * INDICES_PER_BLADE
    for (let k = 0; k < INDICES_PER_BLADE; k++) indices[iBase + k] = vBase + baseIdx[k]
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(positions, 3))
  geo.setAttribute('normal', new BufferAttribute(normals, 3))
  geo.setAttribute('uv', new BufferAttribute(uvs, 2))
  geo.setAttribute('aBladeSubVar', new BufferAttribute(subVar, 2))
  geo.setIndex(new BufferAttribute(indices, 1))
  return geo
}

/** Exact Villa Rustica 10-vertex 3D V-folded 3-lobed cordate Hedera ivy leaf. */
function createSculpted3DIvyLeafGeometry(): BufferGeometry {
  const verts: [number, number, number][] = [
    [0.0, 0.0, 0.0],
    [-0.34, -0.07, 0.03],
    [0.34, -0.07, 0.03],
    [0.0, 0.34, -0.035],
    [-0.52, 0.36, 0.045],
    [0.52, 0.36, 0.045],
    [-0.29, 0.57, 0.02],
    [0.29, 0.57, 0.02],
    [0.0, 0.68, -0.02],
    [0.0, 1.0, -0.05],
  ]
  const positions = new Float32Array(verts.length * 3)
  const uvs = new Float32Array(verts.length * 2)
  for (let i = 0; i < verts.length; i++) {
    const [x, y, z] = verts[i]
    positions[i * 3 + 0] = x
    positions[i * 3 + 1] = y
    positions[i * 3 + 2] = z
    uvs[i * 2 + 0] = x + 0.5
    uvs[i * 2 + 1] = Math.max(0.0, Math.min(1.0, y))
  }
  const indices = new Uint16Array([
    0, 2, 3, 3, 2, 5, 3, 5, 7, 3, 7, 8, 8, 7, 9,
    0, 3, 1, 3, 4, 1, 3, 6, 4, 3, 8, 6, 8, 9, 6,
  ])
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(positions, 3))
  geo.setAttribute('uv', new BufferAttribute(uvs, 2))
  geo.setIndex(new BufferAttribute(indices, 1))
  geo.computeVertexNormals()
  return geo
}

/** Exact Villa Rustica 5-petal cupped 3D climbing blossom around a golden stamen cushion. */
function createSculpted3DIvyBlossomGeometry(): BufferGeometry {
  const posList: number[] = []
  const uvList: number[] = []
  const idxList: number[] = []
  const PETALS = 5
  for (let p = 0; p < PETALS; p++) {
    const ang = (p / PETALS) * Math.PI * 2
    const base = posList.length / 3
    const ringSpecs: [number, number, number, number][] = [
      [0.10, 0.0, 0.09, 0.05],
      [0.30, -0.30, 0.16, 0.42],
      [0.30, 0.30, 0.16, 0.42],
      [0.47, -0.21, 0.25, 0.80],
      [0.47, 0.21, 0.25, 0.80],
      [0.55, 0.0, 0.22, 1.0],
    ]
    for (const [rad, dAng, zLift, vRad] of ringSpecs) {
      const a = ang + dAng
      posList.push(Math.cos(a) * rad, Math.sin(a) * rad, zLift)
      uvList.push(1.0, vRad)
    }
    idxList.push(
      base + 0, base + 1, base + 2,
      base + 1, base + 3, base + 2,
      base + 2, base + 3, base + 4,
      base + 3, base + 5, base + 4,
    )
  }
  const centerIdx = posList.length / 3
  posList.push(0.0, 0.0, 0.21)
  uvList.push(0.0, 1.0)
  for (let p = 0; p < PETALS; p++) {
    const a = (p / PETALS) * Math.PI * 2 + Math.PI / PETALS
    posList.push(Math.cos(a) * 0.145, Math.sin(a) * 0.145, 0.11)
    uvList.push(0.0, 0.15)
  }
  for (let p = 0; p < PETALS; p++) {
    const r0 = centerIdx + 1 + p
    const r1 = centerIdx + 1 + ((p + 1) % PETALS)
    idxList.push(centerIdx, r0, r1)
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array(posList), 3))
  geo.setAttribute('uv', new BufferAttribute(new Float32Array(uvList), 2))
  geo.setIndex(new BufferAttribute(new Uint16Array(idxList), 1))
  geo.computeVertexNormals()
  return geo
}

function createCrossedSpikeGeometry(): BufferGeometry {
  const pa = new PlaneGeometry(0.22, 0.38)
  pa.translate(0, 0.18, 0)
  const pb = new PlaneGeometry(0.22, 0.38)
  pb.rotateY(Math.PI * 0.5)
  pb.translate(0, 0.18, 0)
  const pos = new Float32Array(8 * 3)
  const nrm = new Float32Array(8 * 3)
  const uv = new Float32Array(8 * 2)
  pos.set(pa.attributes.position.array as Float32Array, 0)
  pos.set(pb.attributes.position.array as Float32Array, 12)
  nrm.set(pa.attributes.normal.array as Float32Array, 0)
  nrm.set(pb.attributes.normal.array as Float32Array, 12)
  uv.set(pa.attributes.uv.array as Float32Array, 0)
  uv.set(pb.attributes.uv.array as Float32Array, 8)
  const idx = new Uint16Array([0, 2, 1, 2, 3, 1, 4, 6, 5, 6, 7, 5])
  pa.dispose()
  pb.dispose()
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(pos, 3))
  geo.setAttribute('normal', new BufferAttribute(nrm, 3))
  geo.setAttribute('uv', new BufferAttribute(uv, 2))
  geo.setIndex(new BufferAttribute(idx, 1))
  return geo
}

/**
 * Irregular 3-lobe velvety 3D bryophyte moss cushion pillow (matches Tiny Glade Artboard 07 & Villa Rustica).
 * Bakes normalized dome height into `uv.y` (`0` = damp olive-umber root, `1` = sunlit chartreuse velvety crown).
 */
function createBryophyteMossCushionGeometry(): BufferGeometry {
  const lobes: [number, number, number, number, number][] = [
    [0.0, 0.0, 0.30, 0.13, 0.24],
    [0.20, 0.08, 0.21, 0.10, 0.18],
    [-0.18, -0.07, 0.19, 0.09, 0.16],
  ]
  const segU = 7
  const segV = 4
  const posList: number[] = []
  const uvList: number[] = []
  const idxList: number[] = []
  const rng = makeSeedRng(7741)

  for (const [ox, oz, rx, ry, rz] of lobes) {
    const baseV = posList.length / 3
    for (let iv = 0; iv <= segV; iv++) {
      const vFrac = iv / segV
      const phi = vFrac * (Math.PI * 0.5)
      const cosP = Math.cos(phi)
      const sinP = Math.sin(phi)
      for (let iu = 0; iu <= segU; iu++) {
        const uFrac = iu / segU
        const theta = uFrac * Math.PI * 2
        const lump = 0.88 + 0.24 * Math.sin(theta * 3.0 + ox * 9.0) * Math.cos(phi * 2.0) + (rng() - 0.5) * 0.06
        const px = ox + Math.cos(theta) * cosP * rx * lump
        const py = Math.max(-0.015, sinP * ry * lump - (vFrac < 0.01 ? 0.012 : 0.0))
        const pz = oz + Math.sin(theta) * cosP * rz * lump
        posList.push(px, py, pz)
        uvList.push(uFrac, vFrac)
      }
    }
    const stride = segU + 1
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = baseV + iv * stride + iu
        const b = a + 1
        const c = a + stride
        const d = c + 1
        idxList.push(a, c, b, b, c, d)
      }
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array(posList), 3))
  geo.setAttribute('uv', new BufferAttribute(new Float32Array(uvList), 2))
  geo.setIndex(new BufferAttribute(new Uint16Array(idxList), 1))
  geo.computeVertexNormals()
  return geo
}

// --- spatial helpers for city footprints & ivy wall panels -----------------------------------------

interface LotEntry {
  x: number
  z: number
  c: number
  s: number
  hw: number
  hd: number
  from: number
  to: number
}

interface SiteEntry {
  x: number
  z: number
  c: number
  s: number
  hL: number
  hW: number
  from: number
  to: number
  ruin: number
  open: boolean
  paved: boolean
}

interface IvyPanel {
  cx: number
  cy: number
  cz: number
  nx: number
  nz: number
  tx: number
  tz: number
  w: number
  h: number
  from: number
  to: number
  lush: number
}

interface BrushCardInstance {
  ax: number
  ay: number
  az: number
  cx: number
  cy: number
  cz: number
  size: number
  roll: number
  phase: number
  radius: number
  lit: Color
  mid: Color
  shade: Color
  from: number
  to: number
}

const CANOPY_PALETTES: [Color, Color, Color][] = [
  // Quiet Tiny Glade Sage-Mint Oak
  [new Color('#9bb87c'), new Color('#587d47'), new Color('#294933')],
  // Quiet Warm Olive-Honey Oak
  [new Color('#c8b46d'), new Color('#858644'), new Color('#44522f')],
  // Warm Autumnal Blush / Ochre Accent
  [new Color('#d8a66a'), new Color('#a27245'), new Color('#544232')],
  // Mediterranean Silvery Olive & Holm Oak
  [new Color('#a5b88a'), new Color('#627f52'), new Color('#314c33')],
  // Classic Roman Laurel / Umbrella Pine
  [new Color('#7ea260'), new Color('#46703f'), new Color('#22412c')],
]

const SHRUB_PALETTES: [Color, Color, Color][] = [
  [new Color('#7ea062'), new Color('#49703c'), new Color('#213d27')],
  [new Color('#72945c'), new Color('#436738'), new Color('#1e3824')],
  [new Color('#8da270'), new Color('#547344'), new Color('#2a442c')],
  [new Color('#6c8d56'), new Color('#3e6237'), new Color('#1b3423')],
]

const FLORET_PALETTE = [
  new Color('#f5eedc'), // Wild white chamomile / daisy
  new Color('#dfa4b7'), // Soft meadow clover pink
  new Color('#e8c966'), // Golden buttercup
  new Color('#b094d8'), // Wild thyme violet
  new Color('#dc9382'), // Warm Roman pimpernel coral
]

const SPIKE_PALETTE = [
  new Color('#8866c4'), // Soft lavender
  new Color('#7059b4'), // Deep lupine
  new Color('#be72a4'), // Rose foxglove
  new Color('#9c79cc'), // Lilac
  new Color('#eadbb5'), // Warm cream snapdragon
  new Color('#cf6556'), // Roman red valerian
]

const IVY_DEEP = new Color('#2a4b21')
const IVY_MID = new Color('#40662d')
const IVY_TIP = new Color('#62843c')

const BLOSSOM_PALETTE = [
  new Color('#e37e6b'), // Tiny Glade salmon-coral
  new Color('#efa395'), // Dusty-rose
  new Color('#f8ebd4'), // Warm cream
]

export class CityLivingNatureLayer {
  readonly group = new Group()

  private readonly city: GeneratedCity
  private readonly heightAt: (x: number, z: number) => number
  private readonly walkSurface?: WalkSurfaceIndex
  private readonly groundN: number
  private readonly groundHalf: number
  private readonly groundCell: number

  private readonly lotGrid = new Map<string, LotEntry[]>()
  private readonly ivyGrid = new Map<string, IvyPanel[]>()
  private readonly siteList: SiteEntry[] = []
  /** street and square quads by 8 m cell, indexed per chunk the first time grass is wanted there */
  private readonly pavedCells = new Map<string, Map<number, GeneratedCity['groundRelief'][string]>>()

  // GPU meshes
  private readonly grassMesh: InstancedMesh
  private readonly grassTuftSeed: InstancedBufferAttribute
  private readonly floretMesh: InstancedMesh
  private readonly floretColAttr: InstancedBufferAttribute
  private readonly spikeMesh: InstancedMesh
  private readonly spikeTintAttr: InstancedBufferAttribute
  private readonly mossMesh: InstancedMesh
  private readonly mossSeedAttr: InstancedBufferAttribute
  private readonly ivyStemMesh: InstancedMesh
  private readonly ivyLeafMesh: InstancedMesh
  private readonly ivyLeafColAttr: InstancedBufferAttribute
  private readonly ivyLeafPhaseAttr: InstancedBufferAttribute
  private readonly ivyBlossomMesh: InstancedMesh
  private readonly ivyBlossomColAttr: InstancedBufferAttribute
  private readonly ivyBlossomPhaseAttr: InstancedBufferAttribute

  // Painterly brush-leaf canopies for plaza-tree-planter & roman-garden-bed (permanent) + streamed ground shrubs
  private readonly propCanopyMesh: InstancedMesh | null
  private readonly propShadowMesh: InstancedMesh | null
  private readonly shrubCanopyMesh: InstancedMesh
  private readonly shrubAnchorAttr: InstancedBufferAttribute
  private readonly shrubCenterAttr: InstancedBufferAttribute
  private readonly shrubParamsAttr: InstancedBufferAttribute
  private readonly shrubLitAttr: InstancedBufferAttribute
  private readonly shrubMidAttr: InstancedBufferAttribute
  private readonly shrubShadeAttr: InstancedBufferAttribute

  // Sunlit drifting pollen motes / dusk fireflies
  private readonly motePoints: Points
  private readonly moteFocusUniform = { value: new Vector3() }

  private readonly ownedMaterials: { dispose: () => void }[] = []
  private readonly ownedGeometries: BufferGeometry[] = []

  private lastFocusX = 1e9
  private lastFocusZ = 1e9
  private lastYear = 1e9

  constructor(city: GeneratedCity, heightAt: (x: number, z: number) => number, walkSurface?: WalkSurfaceIndex) {
    this.city = city
    this.heightAt = heightAt
    this.walkSurface = walkSurface
    this.group.name = 'TinyGladeCityLivingNature'

    this.groundN = Math.round(Math.sqrt(city.ground.positions.length / 3))
    this.groundHalf = this.groundN > 1 ? -city.ground.positions[0] : 2000
    this.groundCell = this.groundN > 1 ? city.ground.positions[3] - city.ground.positions[0] : 16

    // 1. Index lots (24m buckets)
    const lf = city.lots.f
    const lotCount = Math.floor(lf.length / 8)
    for (let i = 0; i < lotCount; i++) {
      const o = i * 8
      const x = lf[o], z = lf[o + 1], rot = lf[o + 2], w = lf[o + 3], d = lf[o + 4]
      const entry: LotEntry = {
        x, z, c: Math.cos(rot), s: Math.sin(rot),
        hw: w * 0.5, hd: d * 0.5, from: lf[o + 5], to: lf[o + 6],
      }
      const r = Math.hypot(entry.hw, entry.hd) + 2
      const gx0 = Math.floor((x - r) / 24), gx1 = Math.floor((x + r) / 24)
      const gz0 = Math.floor((z - r) / 24), gz1 = Math.floor((z + r) / 24)
      for (let gx = gx0; gx <= gx1; gx++) {
        for (let gz = gz0; gz <= gz1; gz++) {
          const key = `${gx},${gz}`
          let bucket = this.lotGrid.get(key)
          if (!bucket) this.lotGrid.set(key, (bucket = []))
          bucket.push(entry)
        }
      }
    }

    // 2. Index sites
    for (const s of city.sites) {
      this.siteList.push({
        x: s.x, z: s.z, c: Math.cos(s.rot), s: Math.sin(s.rot),
        hL: s.L * 0.5, hW: s.W * 0.5, from: s.built, to: s.to,
        ruin: s.ruin ?? s.to,
        open: OPEN_SITE_TYPES.has(s.type),
        paved: PAVED_SITE_TYPES.has(s.type),
      })
    }

    // 3. Index millimeter-true exterior wall panels (`city.ivyWalls`, stride 10) into 32m buckets
    const iw = city.ivyWalls
    const panelCount = iw ? Math.floor(iw.length / 10) : 0
    for (let i = 0; i < panelCount; i++) {
      const o = i * 10
      const cx = iw[o], cy = iw[o + 1], cz = iw[o + 2]
      const nx = iw[o + 3], nz = iw[o + 4]
      const w = iw[o + 5], h = iw[o + 6]
      const from = iw[o + 7], to = iw[o + 8], lush = iw[o + 9]
      const nLen = Math.hypot(nx, nz) || 1
      const unx = nx / nLen, unz = nz / nLen
      const panel: IvyPanel = {
        cx, cy, cz, nx: unx, nz: unz,
        tx: -unz, tz: unx,
        w, h, from, to, lush,
      }
      const reach = w * 0.5 + 2
      const gx0 = Math.floor((cx - reach) / 32), gx1 = Math.floor((cx + reach) / 32)
      const gz0 = Math.floor((cz - reach) / 32), gz1 = Math.floor((cz + reach) / 32)
      for (let gx = gx0; gx <= gx1; gx++) {
        for (let gz = gz0; gz <= gz1; gz++) {
          const key = `${gx},${gz}`
          let bucket = this.ivyGrid.get(key)
          if (!bucket) this.ivyGrid.set(key, (bucket = []))
          bucket.push(panel)
        }
      }
    }

    // --- Layer 1: Villa Rustica 9-Blade Meadow & Verge Grass Carpet ---
    const grassGeo = createTinyGladeGrassTuftGeometry()
    this.grassTuftSeed = new InstancedBufferAttribute(new Float32Array(MAX_GRASS * 2), 2)
    grassGeo.setAttribute('aTuftSeed', this.grassTuftSeed)
    this.ownedGeometries.push(grassGeo)

    const grassMat = this.buildGrassMaterial()
    this.ownedMaterials.push(grassMat)
    this.grassMesh = new InstancedMesh(grassGeo, grassMat, MAX_GRASS)
    this.grassMesh.count = 0
    this.grassMesh.receiveShadow = true
    this.grassMesh.castShadow = false
    this.grassMesh.frustumCulled = false
    this.group.add(this.grassMesh)

    // --- Layer 2: Dainty Meadow Florets (Daisies, Pink Clover, Buttercups) ---
    const floretGeo = new PlaneGeometry(0.13, 0.13)
    floretGeo.rotateX(-Math.PI * 0.36)
    floretGeo.translate(0, 0.11, 0)
    this.floretColAttr = new InstancedBufferAttribute(new Float32Array(MAX_FLORETS * 3), 3)
    floretGeo.setAttribute('aFloretCol', this.floretColAttr)
    this.ownedGeometries.push(floretGeo)

    const floretMat = this.buildFloretMaterial()
    this.ownedMaterials.push(floretMat)
    this.floretMesh = new InstancedMesh(floretGeo, floretMat, MAX_FLORETS)
    this.floretMesh.count = 0
    this.floretMesh.receiveShadow = true
    this.floretMesh.frustumCulled = false
    this.group.add(this.floretMesh)

    // --- Layer 3: Lavender / Lupine / Foxglove / Red Valerian Spikes ---
    const spikeGeo = createCrossedSpikeGeometry()
    this.spikeTintAttr = new InstancedBufferAttribute(new Float32Array(MAX_SPIKES * 3), 3)
    spikeGeo.setAttribute('aFlowerTint', this.spikeTintAttr)
    this.ownedGeometries.push(spikeGeo)

    const spikeMat = this.buildSpikeMaterial()
    this.ownedMaterials.push(spikeMat)
    this.spikeMesh = new InstancedMesh(spikeGeo, spikeMat, MAX_SPIKES)
    this.spikeMesh.count = 0
    this.spikeMesh.receiveShadow = true
    this.spikeMesh.frustumCulled = false
    this.group.add(this.spikeMesh)

    // --- Layer 3B: 3D Velvety Bryophyte Moss Cushions (Grazing Chartreuse Velvet Rim!) ---
    const mossGeo = createBryophyteMossCushionGeometry()
    this.mossSeedAttr = new InstancedBufferAttribute(new Float32Array(MAX_MOSS_CUSHIONS * 2), 2)
    mossGeo.setAttribute('aMossSeed', this.mossSeedAttr)
    this.ownedGeometries.push(mossGeo)
    const mossMat = this.buildBryophyteMossMaterial()
    this.ownedMaterials.push(mossMat)
    this.mossMesh = new InstancedMesh(mossGeo, mossMat, MAX_MOSS_CUSHIONS)
    this.mossMesh.count = 0
    this.mossMesh.castShadow = false
    this.mossMesh.receiveShadow = true
    this.mossMesh.frustumCulled = false
    this.group.add(this.mossMesh)

    // --- Layer 4: True Villa Rustica 3D Sculpted Climbing Hedera Ivy & Cupped Blossoms ---
    const stemGeo = new CylinderGeometry(0.68, 1.0, 1.0, 5, 1)
    stemGeo.translate(0, 0.5, 0)
    this.ownedGeometries.push(stemGeo)
    const stemMat = new MeshStandardMaterial({ color: '#453122', roughness: 0.94, metalness: 0.0 })
    this.ownedMaterials.push(stemMat)
    this.ivyStemMesh = new InstancedMesh(stemGeo, stemMat, MAX_IVY_STEMS)
    this.ivyStemMesh.count = 0
    this.ivyStemMesh.castShadow = false
    this.ivyStemMesh.receiveShadow = true
    this.ivyStemMesh.frustumCulled = false
    this.group.add(this.ivyStemMesh)

    const ivyLeafGeo = createSculpted3DIvyLeafGeometry()
    this.ivyLeafColAttr = new InstancedBufferAttribute(new Float32Array(MAX_IVY_LEAVES * 3), 3)
    this.ivyLeafPhaseAttr = new InstancedBufferAttribute(new Float32Array(MAX_IVY_LEAVES), 1)
    ivyLeafGeo.setAttribute('aIvyCol', this.ivyLeafColAttr)
    ivyLeafGeo.setAttribute('aIvyPhase', this.ivyLeafPhaseAttr)
    this.ownedGeometries.push(ivyLeafGeo)
    const ivyLeafMat = this.buildIvyLeafMaterial()
    this.ownedMaterials.push(ivyLeafMat)
    this.ivyLeafMesh = new InstancedMesh(ivyLeafGeo, ivyLeafMat, MAX_IVY_LEAVES)
    this.ivyLeafMesh.count = 0
    this.ivyLeafMesh.castShadow = true
    this.ivyLeafMesh.receiveShadow = true
    this.ivyLeafMesh.frustumCulled = false
    this.group.add(this.ivyLeafMesh)

    const blossomGeo = createSculpted3DIvyBlossomGeometry()
    this.ivyBlossomColAttr = new InstancedBufferAttribute(new Float32Array(MAX_IVY_BLOSSOMS * 3), 3)
    this.ivyBlossomPhaseAttr = new InstancedBufferAttribute(new Float32Array(MAX_IVY_BLOSSOMS), 1)
    blossomGeo.setAttribute('aBlossomCol', this.ivyBlossomColAttr)
    blossomGeo.setAttribute('aBlossomPhase', this.ivyBlossomPhaseAttr)
    this.ownedGeometries.push(blossomGeo)
    const blossomMat = this.buildIvyBlossomMaterial()
    this.ownedMaterials.push(blossomMat)
    this.ivyBlossomMesh = new InstancedMesh(blossomGeo, blossomMat, MAX_IVY_BLOSSOMS)
    this.ivyBlossomMesh.count = 0
    this.ivyBlossomMesh.castShadow = false
    this.ivyBlossomMesh.receiveShadow = true
    this.ivyBlossomMesh.frustumCulled = false
    this.group.add(this.ivyBlossomMesh)

    // --- Layer 5A: Villa Rustica Painterly Brush-Leaf Canopies on Plaza Tree Planters & Garden Beds ---
    const propCanopyBuilt = this.buildPropBrushLeafCanopies()
    this.propCanopyMesh = propCanopyBuilt.canopy
    this.propShadowMesh = propCanopyBuilt.shadow
    if (this.propCanopyMesh) this.group.add(this.propCanopyMesh)
    if (this.propShadowMesh) this.group.add(this.propShadowMesh)

    // --- Layer 5B: Camera-Streamed Villa Rustica Painterly Brush-Leaf Ground Shrubs ---
    const shrubGeo = new PlaneGeometry(1.0, 1.0)
    this.shrubAnchorAttr = new InstancedBufferAttribute(new Float32Array(MAX_SHRUB_CARDS * 3), 3)
    this.shrubCenterAttr = new InstancedBufferAttribute(new Float32Array(MAX_SHRUB_CARDS * 3), 3)
    this.shrubParamsAttr = new InstancedBufferAttribute(new Float32Array(MAX_SHRUB_CARDS * 4), 4)
    this.shrubLitAttr = new InstancedBufferAttribute(new Float32Array(MAX_SHRUB_CARDS * 3), 3)
    this.shrubMidAttr = new InstancedBufferAttribute(new Float32Array(MAX_SHRUB_CARDS * 3), 3)
    this.shrubShadeAttr = new InstancedBufferAttribute(new Float32Array(MAX_SHRUB_CARDS * 3), 3)
    shrubGeo.setAttribute('aCardAnchor', this.shrubAnchorAttr)
    shrubGeo.setAttribute('aTreeCenter', this.shrubCenterAttr)
    shrubGeo.setAttribute('aCardParams', this.shrubParamsAttr)
    shrubGeo.setAttribute('aColLit', this.shrubLitAttr)
    shrubGeo.setAttribute('aColMid', this.shrubMidAttr)
    shrubGeo.setAttribute('aColShade', this.shrubShadeAttr)
    this.ownedGeometries.push(shrubGeo)
    const shrubMat = this.buildPainterlyCardMaterial(false)
    this.ownedMaterials.push(shrubMat)
    this.shrubCanopyMesh = new InstancedMesh(shrubGeo, shrubMat, MAX_SHRUB_CARDS)
    this.shrubCanopyMesh.count = 0
    this.shrubCanopyMesh.frustumCulled = false
    const ident = new Matrix4()
    for (let i = 0; i < MAX_SHRUB_CARDS; i++) this.shrubCanopyMesh.setMatrixAt(i, ident)
    this.shrubCanopyMesh.instanceMatrix.needsUpdate = true
    this.group.add(this.shrubCanopyMesh)

    // --- Layer 6: Sunlit Golden Pollen Motes & Cozy Dusk Fireflies ---
    this.motePoints = this.buildPollenAndFireflies()
    this.group.add(this.motePoints)
  }

  private surfaceAt(x: number, z: number, year: number): GroundSurface {
    const n = this.groundN
    if (n < 2) return GroundSurface.Meadow
    const i = Math.max(0, Math.min(n - 1, Math.round((x + this.groundHalf) / this.groundCell)))
    const j = Math.max(0, Math.min(n - 1, Math.round((z + this.groundHalf) / this.groundCell)))
    const k = j * n + i
    const g = this.city.ground
    const a1 = year >= g.l1[k * 2] && year < g.l1[k * 2 + 1]
    const a2 = year >= g.l2[k * 2] && year < g.l2[k * 2 + 1]
    if (a1 && a2) return (g.l2[k * 2] > g.l1[k * 2] ? g.s2[k] : g.s1[k]) as GroundSurface
    if (a1) return g.s1[k] as GroundSurface
    if (a2) return g.s2[k] as GroundSurface
    return g.sBase[k] as GroundSurface
  }

  private insideLot(x: number, z: number, year: number, pad = 0.25): boolean {
    const gx = Math.floor(x / 24), gz = Math.floor(z / 24)
    const bucket = this.lotGrid.get(`${gx},${gz}`)
    if (!bucket) return false
    for (const l of bucket) {
      if (year < l.from || year >= l.to) continue
      const dx = x - l.x, dz = z - l.z
      const u = dx * l.c + dz * l.s
      const v = -dx * l.s + dz * l.c
      if (Math.abs(u) <= l.hw + pad && Math.abs(v) <= l.hd + pad) return true
    }
    return false
  }

  private insideBlockedSite(x: number, z: number, year: number, pad = 0.35, blockPaved = true): boolean {
    for (const s of this.siteList) {
      if (year < s.from || year >= s.to) continue
      // Ruined monuments are open to the sky with robbed earth paving: let patchy grass & wildflowers reclaim them!
      if (year >= s.ruin) continue
      if (s.open && (!blockPaved || !s.paved)) continue
      const dx = x - s.x, dz = z - s.z
      if (Math.abs(dx) > s.hL + s.hW + pad || Math.abs(dz) > s.hL + s.hW + pad) continue
      const u = dx * s.c + dz * s.s
      const v = -dx * s.s + dz * s.c
      if (Math.abs(u) <= s.hL + pad && Math.abs(v) <= s.hW + pad) return true
    }
    return false
  }

  private insideRuinedSite(x: number, z: number, year: number): boolean {
    for (const s of this.siteList) {
      if (year < s.ruin || year >= s.to) continue
      const dx = x - s.x, dz = z - s.z
      if (Math.abs(dx) > s.hL + s.hW || Math.abs(dz) > s.hL + s.hW) continue
      const u = dx * s.c + dz * s.s
      const v = -dx * s.s + dz * s.c
      if (Math.abs(u) <= s.hL && Math.abs(v) <= s.hW) return true
    }
    return false
  }

  /** Is (x, z) on a street's or a square's own surface in `year`? The ground mesh is too coarse to say: it calls a
   * dense quarter 'earth' straight through its lanes, and grass then stands in the carriageway. */
  private onPaving(x: number, z: number, year: number): boolean {
    const size = this.city.chunkSize
    const chunkKey = `${Math.floor(x / size)},${Math.floor(z / size)}`
    let cells = this.pavedCells.get(chunkKey)
    if (!cells) {
      cells = new Map()
      for (const quad of this.city.groundRelief[chunkKey] ?? []) {
        let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
        for (const pt of quad.pts) {
          if (pt[0] < x0) x0 = pt[0]
          if (pt[0] > x1) x1 = pt[0]
          if (pt[1] < z0) z0 = pt[1]
          if (pt[1] > z1) z1 = pt[1]
        }
        for (let cx = Math.floor(x0 / PAVED_CELL); cx <= Math.floor(x1 / PAVED_CELL); cx++) {
          for (let cz = Math.floor(z0 / PAVED_CELL); cz <= Math.floor(z1 / PAVED_CELL); cz++) {
            const k = cx * 73856093 + cz * 19349663
            const list = cells.get(k)
            if (list) list.push(quad)
            else cells.set(k, [quad])
          }
        }
      }
      this.pavedCells.set(chunkKey, cells)
    }
    const list = cells.get(Math.floor(x / PAVED_CELL) * 73856093 + Math.floor(z / PAVED_CELL) * 19349663)
    if (!list) return false
    for (const quad of list) {
      if (year < quad.life.begun || year >= quad.life.to) continue
      // inside a convex quad: on one side of every edge
      const pts = quad.pts
      let pos = false, neg = false
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length]
        const cross = (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0])
        if (cross > 1e-9) pos = true
        else if (cross < -1e-9) neg = true
      }
      if (!(pos && neg)) return true
    }
    return false
  }

  /** Rebuild streamed Villa Rustica grass, flowers, 3D climbing ivy & shrubs when focus or year shifts. */
  update(focus: Vector3, year: number): void {
    this.moteFocusUniform.value.set(focus.x, this.heightAt(focus.x, focus.z), focus.z)
    const dx = focus.x - this.lastFocusX
    const dz = focus.z - this.lastFocusZ
    if (dx * dx + dz * dz < 16 * 16 && Math.abs(year - this.lastYear) < 0.99) return
    this.lastFocusX = focus.x
    this.lastFocusZ = focus.z
    this.lastYear = year

    this.populateMeadowAndWallFlora(focus.x, focus.z, year)
    this.populateClimbingIvy(focus.x, focus.z, year)
  }

  private populateMeadowAndWallFlora(fx: number, fz: number, year: number): void {
    const dummy = new Object3D()
    const gSeed = this.grassTuftSeed.array as Float32Array
    const fCol = this.floretColAttr.array as Float32Array
    const sCol = this.spikeTintAttr.array as Float32Array
    const mSeed = this.mossSeedAttr.array as Float32Array
    const shAnchor = this.shrubAnchorAttr.array as Float32Array
    const shCenter = this.shrubCenterAttr.array as Float32Array
    const shParams = this.shrubParamsAttr.array as Float32Array
    const shLit = this.shrubLitAttr.array as Float32Array
    const shMid = this.shrubMidAttr.array as Float32Array
    const shShade = this.shrubShadeAttr.array as Float32Array

    let gCount = 0
    let flCount = 0
    let spCount = 0
    let mCount = 0
    let shCards = 0
    const tmpC = new Color()

    const pushMoss = (x: number, y: number, z: number, scXZ: number, scY: number, yaw: number, hash: number, hue: number) => {
      if (mCount >= MAX_MOSS_CUSHIONS) return
      dummy.position.set(x, y - 0.015, z)
      dummy.rotation.set(0, yaw, 0)
      dummy.scale.set(scXZ, scY, scXZ)
      dummy.updateMatrix()
      this.mossMesh.setMatrixAt(mCount, dummy.matrix)
      mSeed[mCount * 2 + 0] = hash
      mSeed[mCount * 2 + 1] = hue
      mCount++
    }

    const pushGrass = (x: number, y: number, z: number, scXZ: number, scY: number, yaw: number, phase: number, hue: number) => {
      if (gCount >= MAX_GRASS) return
      dummy.position.set(x, y - 0.02, z)
      dummy.rotation.set(0, yaw, 0)
      dummy.scale.set(scXZ, scY, scXZ)
      dummy.updateMatrix()
      this.grassMesh.setMatrixAt(gCount, dummy.matrix)
      gSeed[gCount * 2 + 0] = phase
      gSeed[gCount * 2 + 1] = hue
      gCount++
    }

    const pushFloret = (x: number, y: number, z: number, sc: number, yaw: number, pick: number) => {
      if (flCount >= MAX_FLORETS) return
      dummy.position.set(x, y + 0.04, z)
      dummy.rotation.set(0, yaw, 0)
      dummy.scale.setScalar(sc)
      dummy.updateMatrix()
      this.floretMesh.setMatrixAt(flCount, dummy.matrix)
      const c = FLORET_PALETTE[Math.floor(pick * FLORET_PALETTE.length) % FLORET_PALETTE.length]
      fCol[flCount * 3 + 0] = c.r
      fCol[flCount * 3 + 1] = c.g
      fCol[flCount * 3 + 2] = c.b
      flCount++
    }

    const pushSpike = (x: number, y: number, z: number, sc: number, yaw: number, tiltX: number, tiltZ: number, pick: number) => {
      if (spCount >= MAX_SPIKES) return
      dummy.position.set(x, y - 0.02, z)
      dummy.rotation.set(tiltX, yaw, tiltZ)
      dummy.scale.setScalar(sc)
      dummy.updateMatrix()
      this.spikeMesh.setMatrixAt(spCount, dummy.matrix)
      const c = pick < 0.36 ? SPIKE_PALETTE[0]
        : pick < 0.58 ? SPIKE_PALETTE[1]
        : pick < 0.74 ? SPIKE_PALETTE[3]
        : pick < 0.88 ? SPIKE_PALETTE[2]
        : pick < 0.94 ? SPIKE_PALETTE[4]
        : SPIKE_PALETTE[5]
      sCol[spCount * 3 + 0] = c.r
      sCol[spCount * 3 + 1] = c.g
      sCol[spCount * 3 + 2] = c.b
      spCount++
    }

    const pushBrushShrub = (bx: number, by: number, bz: number, rad: number, seed: number) => {
      const CARDS = 14
      if (shCards + CARDS > MAX_SHRUB_CARDS) return
      const rng = makeSeedRng(seed)
      const pal = SHRUB_PALETTES[Math.floor(rng() * SHRUB_PALETTES.length)]
      const hShift = (rng() - 0.5) * 0.028
      const lit = tmpC.copy(pal[0]).offsetHSL(hShift, 0, 0).clone()
      const mid = new Color().copy(pal[1]).offsetHSL(hShift, 0, 0)
      const shade = new Color().copy(pal[2]).offsetHSL(hShift, 0, 0)
      const cy = by + rad * 0.52
      const rx = rad * 1.14, ry = rad * 0.80, rz = rad * 1.14
      for (let k = 0; k < CARDS; k++) {
        const theta = k * 2.3999632 + (rng() - 0.5) * 0.35
        const u = ((k + 0.5) / CARDS) * 2 - 1 + (rng() - 0.5) * 0.18
        const cu = Math.max(-0.98, Math.min(0.98, u))
        const st = Math.sqrt(Math.max(0, 1 - cu * cu))
        const shell = 0.48 + 0.52 * Math.pow(rng(), 0.55)
        const i3 = shCards * 3, i4 = shCards * 4
        shAnchor[i3 + 0] = bx + Math.cos(theta) * st * rx * shell
        shAnchor[i3 + 1] = cy + cu * ry * shell
        shAnchor[i3 + 2] = bz + Math.sin(theta) * st * rz * shell
        shCenter[i3 + 0] = bx
        shCenter[i3 + 1] = by + rad * 0.18
        shCenter[i3 + 2] = bz
        shParams[i4 + 0] = Math.max(rx, ry) * (0.90 + rng() * 0.30)
        shParams[i4 + 1] = rng() * Math.PI * 2
        shParams[i4 + 2] = rng() * 100.0
        shParams[i4 + 3] = Math.max(0.6, rad * 1.35)
        shLit[i3 + 0] = lit.r; shLit[i3 + 1] = lit.g; shLit[i3 + 2] = lit.b
        shMid[i3 + 0] = mid.r; shMid[i3 + 1] = mid.g; shMid[i3 + 2] = mid.b
        shShade[i3 + 0] = shade.r; shShade[i3 + 1] = shade.g; shShade[i3 + 2] = shade.b
        shCards++
      }
    }

    // A. Wall-foot lush grass, lupine/lavender flower spikes, florets & cozy Villa Rustica brush-leaf shrubs
    //    tucked cleanly right along real building & monument outer walls (`city.ivyWalls`)!
    const wallReach = 155
    const gx0 = Math.floor((fx - wallReach) / 32), gx1 = Math.floor((fx + wallReach) / 32)
    const gz0 = Math.floor((fz - wallReach) / 32), gz1 = Math.floor((fz + wallReach) / 32)
    const seenPanels = new Set<IvyPanel>()
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const bucket = this.ivyGrid.get(`${gx},${gz}`)
        if (!bucket) continue
        for (const p of bucket) {
          if (seenPanels.has(p)) continue
          seenPanels.add(p)
          if (year < p.from || year >= p.to) continue
          const dWall = Math.hypot(p.cx - fx, p.cz - fz)
          if (dWall > wallReach) continue
          const pSeed = Math.imul(Math.round(p.cx * 10), 73856093) ^ Math.imul(Math.round(p.cz * 10), 19349663)
          const rng = makeSeedRng(pSeed)
          // Broken natural clusters at corners and spaced organically along wall bases
          const nClusters = Math.max(1, Math.min(6, Math.floor(p.w / 4.2)))
          for (let ci = 0; ci < nClusters; ci++) {
            const atCorner = ci === 0 || ci === nClusters - 1
            if (!atCorner && rng() > 0.36 + p.lush * 0.32) continue
            const u = atCorner
              ? (ci === 0 ? -p.w * 0.46 + rng() * 0.75 : p.w * 0.46 - rng() * 0.75)
              : (rng() - 0.5) * (p.w - 1.2)
            const outD = 0.28 + rng() * 0.55
            const wx = p.cx + p.tx * u + p.nx * outD
            const wz = p.cz + p.tz * u + p.nz * outD
            if (this.city.wetAt([wx, wz])) continue
            const gy = this.heightAt(wx, wz)
            // Skip walls standing far above ground (balcony parapets, elevated terraces)
            if (Math.abs(p.cy - gy) > 1.85) continue
            const baseY = Math.max(gy, p.cy)

            // 3-4 compact wall-foot grass tufts hugging the masonry base
            const tufts = atCorner ? 4 : 3
            for (let t = 0; t < tufts; t++) {
              const jx = wx + p.tx * (rng() - 0.5) * 1.15 + p.nx * rng() * 0.45
              const jz = wz + p.tz * (rng() - 0.5) * 1.15 + p.nz * rng() * 0.45
              if (this.city.wetAt([jx, jz])) continue
              pushGrass(jx, baseY, jz, 0.65 + rng() * 0.35, 0.68 + rng() * 0.38, rng() * Math.PI * 2, rng(), rng())
            }
            // Velvety 3D Tiny Glade bryophyte moss cushions nestled right into damp masonry corners & plinth edges!
            const mossN = atCorner ? 3 : 2
            for (let mi = 0; mi < mossN; mi++) {
              if (rng() > (atCorner ? 0.88 : 0.62)) continue
              const mx = p.cx + p.tx * (u + (rng() - 0.5) * 1.1) + p.nx * (0.14 + rng() * 0.34)
              const mz = p.cz + p.tz * (u + (rng() - 0.5) * 1.1) + p.nz * (0.14 + rng() * 0.34)
              if (this.city.wetAt([mx, mz])) continue
              pushMoss(mx, baseY, mz, 0.82 + rng() * 0.85, 0.78 + rng() * 0.65, rng() * Math.PI * 2, rng(), rng())
            }
            // Signature Villa Rustica purple/lavender/rose lupine spikes tucked beside masonry corners & walls!
            if (rng() < (atCorner ? 0.72 : 0.46)) {
              const sCnt = atCorner ? 3 : 2
              for (let s = 0; s < sCnt; s++) {
                const sx = wx + p.tx * (rng() - 0.5) * 1.05 + p.nx * (0.12 + rng() * 0.48)
                const sz = wz + p.tz * (rng() - 0.5) * 1.05 + p.nz * (0.12 + rng() * 0.48)
                pushSpike(sx, baseY, sz, 0.78 + rng() * 0.56, rng() * Math.PI * 2, (rng() - 0.5) * 0.14, (rng() - 0.5) * 0.14, rng())
              }
            }
            // Dainty daisies & pink clover florets scattered right at the grassy stone verge
            if (rng() < 0.65) {
              for (let f = 0; f < 3; f++) {
                const flx = wx + p.tx * (rng() - 0.5) * 1.45 + p.nx * (0.20 + rng() * 0.65)
                const flz = wz + p.tz * (rng() - 0.5) * 1.45 + p.nz * (0.20 + rng() * 0.65)
                pushFloret(flx, baseY, flz, 0.82 + rng() * 0.68, rng() * Math.PI * 2, rng())
              }
            }
            // Fluffy Villa Rustica brush-leaf ground shrubs hugging lush corners & garden walls
            if (atCorner && p.lush >= 0.62 && rng() < 0.42 && dWall < 145) {
              pushBrushShrub(wx + p.nx * 0.35, baseY, wz + p.nz * 0.35, 0.62 + rng() * 0.46, pSeed + ci * 997)
            }
          }
        }
      }
    }

    // B. Plush Camera-Streamed Living Meadow, Garden, Park, Hillside & Verge Carpet!
    const innerR = 92
    const innerStep = 1.90
    const iMinX = Math.floor((fx - innerR) / innerStep)
    const iMaxX = Math.ceil((fx + innerR) / innerStep)
    const iMinZ = Math.floor((fz - innerR) / innerStep)
    const iMaxZ = Math.ceil((fz + innerR) / innerStep)

    for (let cz = iMinZ; cz <= iMaxZ; cz++) {
      for (let cx = iMinX; cx <= iMaxX; cx++) {
        if (gCount >= MAX_GRASS - 1200) break
        const cellX = (cx + 0.5) * innerStep
        const cellZ = (cz + 0.5) * innerStep
        const dist = Math.hypot(cellX - fx, cellZ - fz)
        if (dist > innerR) continue
        if (this.city.wetAt([cellX, cellZ])) continue

        const surf = this.surfaceAt(cellX, cellZ, year)
        const inRuin = this.insideRuinedSite(cellX, cellZ, year)
        const isLush = surf === GroundSurface.Meadow || surf === GroundSurface.Garden || surf === GroundSurface.Forest
        const isVerge = surf === GroundSurface.Earth || surf === GroundSurface.Field || surf === GroundSurface.Gravel || inRuin
        if (!isLush && !isVerge) continue

        if (this.insideLot(cellX, cellZ, year, 0.25)) continue
        if (this.insideBlockedSite(cellX, cellZ, year, 0.45, true)) continue

        const h0 = hash2i(cx, cz, 101)
        const patch = fbm2D(cellX * 0.085, cellZ * 0.085, 43)

        if (inRuin) {
          // Organic weed/grass drifts colonizing robbed ruin earth (skipping intact travertine flagstones)
          if (patch < 0.36 && h0 > 0.32) continue
        } else if (isVerge) {
          // Organic grassy patches on earth yards, unpaved alleys & field headlands (not uniform turf!)
          if (patch < 0.46 && h0 > 0.24) continue
        }

        const tuftsHere = inRuin
          ? (dist < 38 ? 4 : 2)
          : isLush
            ? (dist < 28 ? 8 : dist < 50 ? 5 : dist < 80 ? 3 : 2)
            : (patch > 0.58 ? 2 : 1)
        for (let t = 0; t < tuftsHere; t++) {
          const r1 = hash2i(cx * 3 + t, cz * 5 + 11, 211)
          const r2 = hash2i(cx * 7 + 13, cz * 3 + t, 223)
          const r3 = hash2i(cx + t * 17, cz - t * 19, 229)
          const r4 = hash2i(cx * 11 + t, cz * 13, 233)
          const gx = (cx + r1) * innerStep
          const gz = (cz + r2) * innerStep
          if (this.city.wetAt([gx, gz]) || this.onPaving(gx, gz, year)) continue
          let gy = this.heightAt(gx, gz)
          if (inRuin && this.walkSurface) {
            const ws = this.walkSurface.sample(gx, gz, year, gy, false)
            if (ws.blocked || ws.y > gy + 2.2) continue
            gy = ws.y
          }
          const gardenBoost = surf === GroundSurface.Garden ? 1.08 : 1.0
          const scXZ = (0.72 + r3 * 0.36) * gardenBoost
          const scY = (0.64 + r4 * 0.40) * (isLush ? 1.04 : 0.84) * gardenBoost
          pushGrass(gx, gy, gz, scXZ, scY, r3 * Math.PI * 2, r4, r1)
        }

        // Clustered daisies, pink clover & buttercup florets in sunlit meadow/garden/ruin patches!
        if ((isLush || inRuin) && patch > 0.36 && h0 < 0.58) {
          const flx = (cx + hash2i(cx, cz, 307)) * innerStep
          const flz = (cz + hash2i(cx, cz, 311)) * innerStep
          if (!this.onPaving(flx, flz, year)) {
            let fly = this.heightAt(flx, flz)
            let ok = true
            if (inRuin && this.walkSurface) {
              const ws = this.walkSurface.sample(flx, flz, year, fly, false)
              if (ws.blocked || ws.y > fly + 2.2) ok = false
              else fly = ws.y
            }
            if (ok) pushFloret(flx, fly, flz, 0.72 + hash2i(cx, cz, 313) * 0.48, h0 * Math.PI * 2, hash2i(cx, cz, 317))
          }
        }

        // Dainty swaying lavender/lupine flower drifts in gardens, hill meadows, ruins & wildflower verges!
        if ((surf === GroundSurface.Garden && h0 < 0.24) || ((isLush || inRuin) && patch > 0.54 && h0 < 0.16)) {
          const sx = (cx + hash2i(cx, cz, 401)) * innerStep
          const sz = (cz + hash2i(cx, cz, 409)) * innerStep
          if (!this.onPaving(sx, sz, year)) {
            let sy = this.heightAt(sx, sz)
            let ok = true
            if (inRuin && this.walkSurface) {
              const ws = this.walkSurface.sample(sx, sz, year, sy, false)
              if (ws.blocked || ws.y > sy + 2.2) ok = false
              else sy = ws.y
            }
            if (ok) pushSpike(sx, sy, sz, 0.65 + hash2i(cx, cz, 419) * 0.42, h0 * Math.PI * 2, (h0 - 0.5) * 0.14, (patch - 0.5) * 0.14, hash2i(cx, cz, 421))
          }
        }

        // Fluffy Villa Rustica painterly brush-leaf shrubs dotted organically across gardens, forest edges & hillsides!
        // (in thickets with open sward between them: one bush in every few cells, evenly, is a pattern of dots from
        // above. A slow field says where scrub has taken hold; there the bushes crowd and grow larger.)
        const thicket = surf === GroundSurface.Garden ? 0.56 : fbm2D(cellX * 0.021, cellZ * 0.021, 59)
        const bushChance = thicket > 0.6 ? 0.15 : thicket > 0.5 ? 0.03 : 0.003
        if (isLush && h0 > 1 - bushChance && dist < 140) {
          const bx = (cx + 0.15 + hash2i(cx, cz, 509) * 0.7) * innerStep
          const bz = (cz + 0.15 + hash2i(cx, cz, 521) * 0.7) * innerStep
          const bRad = surf === GroundSurface.Garden ? 0.75 + hash2i(cx, cz, 503) * 0.55 : (0.7 + hash2i(cx, cz, 503) * 0.75) * (thicket > 0.6 ? 1.25 : 0.9)
          pushBrushShrub(bx, this.heightAt(bx, bz), bz, bRad, Math.imul(cx, 92837111) ^ Math.imul(cz, 689287499))
        }
      }
    }

    // C. Outer bridging meadow ring (122m..185m) so hillsides fade seamlessly into the horizon!
    const outerR = 185
    const outerStep = 3.8
    const oMinX = Math.floor((fx - outerR) / outerStep)
    const oMaxX = Math.ceil((fx + outerR) / outerStep)
    const oMinZ = Math.floor((fz - outerR) / outerStep)
    const oMaxZ = Math.ceil((fz + outerR) / outerStep)
    for (let cz = oMinZ; cz <= oMaxZ && gCount < MAX_GRASS; cz++) {
      for (let cx = oMinX; cx <= oMaxX && gCount < MAX_GRASS; cx++) {
        const cellX = (cx + 0.5) * outerStep
        const cellZ = (cz + 0.5) * outerStep
        const dist = Math.hypot(cellX - fx, cellZ - fz)
        if (dist <= innerR || dist > outerR) continue
        if (this.city.wetAt([cellX, cellZ])) continue
        const surf = this.surfaceAt(cellX, cellZ, year)
        if (surf !== GroundSurface.Meadow && surf !== GroundSurface.Garden && surf !== GroundSurface.Forest) continue
        if (this.insideLot(cellX, cellZ, year, 0.4) || this.insideBlockedSite(cellX, cellZ, year, 0.5, true)) continue
        const r1 = hash2i(cx, cz, 601), r2 = hash2i(cx, cz, 607)
        const gx = (cx + r1) * outerStep, gz = (cz + r2) * outerStep
        if (this.onPaving(gx, gz, year)) continue
        pushGrass(gx, this.heightAt(gx, gz), gz, 0.95 + r1 * 0.45, 0.85 + r2 * 0.42, r1 * Math.PI * 2, r2, r1)
      }
    }

    // Flush GPU instance buffers
    this.grassMesh.count = gCount
    if (gCount > 0) {
      this.grassMesh.instanceMatrix.clearUpdateRanges()
      this.grassMesh.instanceMatrix.addUpdateRange(0, gCount * 16)
      this.grassMesh.instanceMatrix.needsUpdate = true
      this.grassTuftSeed.clearUpdateRanges()
      this.grassTuftSeed.addUpdateRange(0, gCount * 2)
      this.grassTuftSeed.needsUpdate = true
    }

    this.floretMesh.count = flCount
    if (flCount > 0) {
      this.floretMesh.instanceMatrix.clearUpdateRanges()
      this.floretMesh.instanceMatrix.addUpdateRange(0, flCount * 16)
      this.floretMesh.instanceMatrix.needsUpdate = true
      this.floretColAttr.clearUpdateRanges()
      this.floretColAttr.addUpdateRange(0, flCount * 3)
      this.floretColAttr.needsUpdate = true
    }

    this.spikeMesh.count = spCount
    if (spCount > 0) {
      this.spikeMesh.instanceMatrix.clearUpdateRanges()
      this.spikeMesh.instanceMatrix.addUpdateRange(0, spCount * 16)
      this.spikeMesh.instanceMatrix.needsUpdate = true
      this.spikeTintAttr.clearUpdateRanges()
      this.spikeTintAttr.addUpdateRange(0, spCount * 3)
      this.spikeTintAttr.needsUpdate = true
    }

    this.mossMesh.count = mCount
    if (mCount > 0) {
      this.mossMesh.instanceMatrix.clearUpdateRanges()
      this.mossMesh.instanceMatrix.addUpdateRange(0, mCount * 16)
      this.mossMesh.instanceMatrix.needsUpdate = true
      this.mossSeedAttr.clearUpdateRanges()
      this.mossSeedAttr.addUpdateRange(0, mCount * 2)
      this.mossSeedAttr.needsUpdate = true
    }

    this.shrubCanopyMesh.count = shCards
    if (shCards > 0) {
      for (const [attr, stride] of [
        [this.shrubAnchorAttr, 3],
        [this.shrubCenterAttr, 3],
        [this.shrubParamsAttr, 4],
        [this.shrubLitAttr, 3],
        [this.shrubMidAttr, 3],
        [this.shrubShadeAttr, 3],
      ] as [InstancedBufferAttribute, number][]) {
        attr.clearUpdateRanges()
        attr.addUpdateRange(0, shCards * stride)
        attr.needsUpdate = true
      }
    }
  }

  /**
   * Streams true Villa Rustica 3D climbing Hedera ivy (crooked Y-forking woody stems + 10-vertex
   * sculpted V-folded cordate 3D leaves + 5-petal cupped climbing blossoms) flush against real
   * Roman building, Basilica, Curia, Temple, Aqueduct, Arcade, and Ruin wall faces around focus.
   */
  private populateClimbingIvy(fx: number, fz: number, year: number): void {
    const reach = 185
    const gx0 = Math.floor((fx - reach) / 32), gx1 = Math.floor((fx + reach) / 32)
    const gz0 = Math.floor((fz - reach) / 32), gz1 = Math.floor((fz + reach) / 32)
    const seen = new Set<IvyPanel>()

    const leafCol = this.ivyLeafColAttr.array as Float32Array
    const leafPhase = this.ivyLeafPhaseAttr.array as Float32Array
    const blosCol = this.ivyBlossomColAttr.array as Float32Array
    const blosPhase = this.ivyBlossomPhaseAttr.array as Float32Array

    let stemCount = 0
    let leafCount = 0
    let blossomCount = 0

    const pA = new Vector3()
    const pB = new Vector3()
    const vDir = new Vector3()
    const vNorm = new Vector3()
    const vRight = new Vector3()
    const bRight = new Vector3()
    const bUp = new Vector3()
    const vScale = new Vector3()
    const mat4 = new Matrix4()
    const tmpCol = new Color()
    const segUp = new Vector3()
    const segSide = new Vector3()
    const segFwd = new Vector3()

    const pushStem = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, radius: number) => {
      if (stemCount >= MAX_IVY_STEMS) return
      segUp.set(bx - ax, by - ay, bz - az)
      const len = segUp.length()
      if (len < 0.04) return
      segUp.divideScalar(len)
      if (Math.abs(segUp.y) < 0.95) segSide.set(-segUp.z, 0, segUp.x).normalize()
      else segSide.set(1, 0, 0)
      segFwd.crossVectors(segSide, segUp).normalize()
      segSide.crossVectors(segUp, segFwd).normalize()
      mat4.makeBasis(segSide, segUp, segFwd)
      mat4.scale(vScale.set(radius, len, radius))
      mat4.setPosition(ax, ay, az)
      this.ivyStemMesh.setMatrixAt(stemCount, mat4)
      stemCount++
    }

    const pushLeaf = (
      px: number, py: number, pz: number,
      dx: number, dy: number, dz: number,
      nx: number, ny: number, nz: number,
      size: number, ageTip: number, rng: () => number,
    ) => {
      if (leafCount >= MAX_IVY_LEAVES) return
      vDir.set(dx, dy, dz)
      if (vDir.lengthSq() < 1e-6) vDir.set(0, 1, 0)
      else vDir.normalize()
      vNorm.set(nx, ny, nz)
      vNorm.addScaledVector(vDir, -vNorm.dot(vDir))
      if (vNorm.lengthSq() < 1e-6) {
        vNorm.set(Math.abs(vDir.y) < 0.9 ? 0 : 1, Math.abs(vDir.y) < 0.9 ? 1 : 0, 0)
        vNorm.addScaledVector(vDir, -vNorm.dot(vDir))
      }
      vNorm.normalize()
      vRight.crossVectors(vDir, vNorm).normalize()
      vNorm.crossVectors(vRight, vDir).normalize()
      mat4.makeBasis(vRight, vDir, vNorm)
      mat4.scale(vScale.set(size * (0.92 + rng() * 0.16), size, size))
      mat4.setPosition(px, py, pz)
      this.ivyLeafMesh.setMatrixAt(leafCount, mat4)

      const t = Math.max(0, Math.min(1, ageTip))
      if (t < 0.5) tmpCol.copy(IVY_DEEP).lerp(IVY_MID, t * 2)
      else tmpCol.copy(IVY_MID).lerp(IVY_TIP, (t - 0.5) * 2)
      tmpCol.offsetHSL((rng() - 0.5) * 0.025, (rng() - 0.5) * 0.055, (rng() - 0.5) * 0.04)
      leafCol[leafCount * 3 + 0] = tmpCol.r
      leafCol[leafCount * 3 + 1] = tmpCol.g
      leafCol[leafCount * 3 + 2] = tmpCol.b
      leafPhase[leafCount] = rng() * Math.PI * 2
      leafCount++
    }

    const pushBlossom = (
      px: number, py: number, pz: number,
      nx: number, ny: number, nz: number,
      size: number, rng: () => number,
    ) => {
      if (blossomCount >= MAX_IVY_BLOSSOMS) return
      vNorm.set(nx, ny, nz).normalize()
      vDir.set(0, 1, 0)
      vDir.addScaledVector(vNorm, -vDir.dot(vNorm))
      if (vDir.lengthSq() < 1e-6) vDir.set(1, 0, 0)
      vDir.normalize()
      vRight.crossVectors(vDir, vNorm).normalize()
      const spin = rng() * Math.PI * 2
      const cs = Math.cos(spin), sn = Math.sin(spin)
      bRight.copy(vRight).multiplyScalar(cs).addScaledVector(vDir, sn)
      bUp.copy(vDir).multiplyScalar(cs).addScaledVector(vRight, -sn)
      mat4.makeBasis(bRight, bUp, vNorm)
      mat4.scale(vScale.setScalar(size))
      mat4.setPosition(px, py, pz)
      this.ivyBlossomMesh.setMatrixAt(blossomCount, mat4)

      const pick = rng()
      const base = pick < 0.38 ? BLOSSOM_PALETTE[0] : pick < 0.72 ? BLOSSOM_PALETTE[1] : BLOSSOM_PALETTE[2]
      tmpCol.copy(base).offsetHSL((rng() - 0.5) * 0.018, (rng() - 0.5) * 0.045, (rng() - 0.5) * 0.03)
      blosCol[blossomCount * 3 + 0] = tmpCol.r
      blosCol[blossomCount * 3 + 1] = tmpCol.g
      blosCol[blossomCount * 3 + 2] = tmpCol.b
      blosPhase[blossomCount] = rng() * Math.PI * 2
      blossomCount++
    }

    // Collect panels sorted nearest-first so foreground buildings & Forum monuments always get full richness!
    const activePanels: { panel: IvyPanel; dist: number }[] = []
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const bucket = this.ivyGrid.get(`${gx},${gz}`)
        if (!bucket) continue
        for (const panel of bucket) {
          if (seen.has(panel)) continue
          seen.add(panel)
          if (year < panel.from || year >= panel.to) continue
          const dist = Math.hypot(panel.cx - fx, panel.cz - fz)
          if (dist > reach) continue
          activePanels.push({ panel, dist })
        }
      }
    }
    activePanels.sort((a, b) => a.dist - b.dist)

    for (const { panel, dist } of activePanels) {
      if (leafCount >= MAX_IVY_LEAVES - 64 || stemCount >= MAX_IVY_STEMS - 18) break
      const pSeed =
        Math.imul(Math.round(panel.cx * 10), 73856093) ^
        Math.imul(Math.round(panel.cz * 10), 19349663) ^
        Math.imul(Math.round(panel.nx * 100), 83492791)
      const rng = makeSeedRng(pSeed)
      if (rng() > panel.lush * 0.88) continue

      const maxClimb = Math.max(1.8, Math.min(panel.h - 0.35, 3.2 + rng() * 5.8 * (0.6 + 0.5 * panel.lush)))
      const colonies = panel.w > 18 ? Math.min(4, Math.floor(panel.w / 11) + 1) : (panel.w > 8 && rng() < 0.65 ? 2 : 1)
      const lodScale = dist < 85 ? 1.0 : 0.65

      for (let c = 0; c < colonies; c++) {
        if (leafCount >= MAX_IVY_LEAVES - 40) break
        // Anchor organically near masonry corners / pilasters (never smack in the middle of shop doors)
        let uStart: number
        if (colonies === 1) {
          const side = rng() < 0.5 ? -1 : 1
          uStart = side * (panel.w * 0.5 - 0.45 - rng() * Math.min(1.6, panel.w * 0.22))
        } else {
          const frac = c / (colonies - 1)
          uStart = (-0.46 + frac * 0.92) * panel.w + (rng() - 0.5) * Math.min(1.4, panel.w * 0.12)
        }
        const uMin = -panel.w * 0.48
        const uMax = panel.w * 0.48

        // 2 primary crooked Y-forking woody runners climbing upward from the root crown
        const mainRunners = dist < 105 ? 2 : 1
        for (let r = 0; r < mainRunners; r++) {
          let u = Math.max(uMin, Math.min(uMax, uStart + (r - 0.5) * 0.42 + (rng() - 0.5) * 0.25))
          let y = 0.04
          const topY = maxClimb * (0.68 + rng() * 0.32)
          let thick = 0.036
          const outWall = 0.095 // +9.5cm proud of masonry face: zero z-fighting, zero buried leaves!

          while (y < topY && stemCount < MAX_IVY_STEMS - 4 && leafCount < MAX_IVY_LEAVES - 16) {
            const stepY = 0.42 + rng() * 0.34
            const nu = Math.max(uMin, Math.min(uMax, u + (rng() - 0.5) * 0.58))
            const ny = Math.min(topY, y + stepY)

            pA.set(panel.cx + panel.tx * u + panel.nx * outWall, panel.cy + y, panel.cz + panel.tz * u + panel.nz * outWall)
            pB.set(panel.cx + panel.tx * nu + panel.nx * (outWall + 0.012), panel.cy + ny, panel.cz + panel.tz * nu + panel.nz * (outWall + 0.012))
            pushStem(pA.x, pA.y, pA.z, pB.x, pB.y, pB.z, thick)

            const ageFrac = ny / Math.max(1.0, maxClimb)
            // Root-bushiness to bare-shoot decay (Artboard 07 V04!): lush foliage low/mid, airy twigs at exploratory tips!
            const leavesThisSeg = Math.max(2, Math.round((5.8 - ageFrac * 2.6) * lodScale))
            for (let li = 0; li < leavesThisSeg; li++) {
              const t = (li + 0.3 + rng() * 0.4) / leavesThisSeg
              const lx = pA.x + (pB.x - pA.x) * t + panel.nx * (0.018 + rng() * 0.038)
              const ly = pA.y + (pB.y - pA.y) * t + (rng() - 0.5) * 0.08
              const lz = pA.z + (pB.z - pA.z) * t + panel.nz * (0.018 + rng() * 0.038)
              const sideSign = li % 2 === 0 ? 1 : -1
              const spread = 0.45 + rng() * 0.85
              const ldx = panel.tx * sideSign * spread + panel.nx * (0.20 + rng() * 0.25)
              const ldy = (rng() - 0.55) * 0.95
              const ldz = panel.tz * sideSign * spread + panel.nz * (0.20 + rng() * 0.25)
              const lSize = (0.12 + rng() * 0.08) * (1.12 - 0.24 * ageFrac)
              pushLeaf(lx, ly, lz, ldx, ldy, ldz, panel.nx, 0.24 + rng() * 0.22, panel.nz, lSize, ageFrac, rng)
            }

            // Cupped 5-petal salmon-coral / dusty-rose / cream climbing blossoms above y > 0.85m!
            if (ny > 0.85 && rng() < 0.24 * lodScale) {
              pushBlossom(
                pB.x + panel.nx * 0.055,
                pB.y + (rng() - 0.5) * 0.14,
                pB.z + panel.nz * 0.055,
                panel.nx + (rng() - 0.5) * 0.25,
                0.28 + rng() * 0.22,
                panel.nz + (rng() - 0.5) * 0.25,
                0.12 + rng() * 0.05,
                rng,
              )
            }

            // Asymmetric Y-fork side runner branching across the masonry face!
            if (rng() < 0.52 && ny > 0.65 && stemCount < MAX_IVY_STEMS - 3) {
              const fSide = rng() < 0.5 ? -1 : 1
              const fu1 = Math.max(uMin, Math.min(uMax, nu + fSide * (0.42 + rng() * 0.55)))
              const fy1 = Math.min(topY + 0.25, ny + rng() * 0.42)
              const fu2 = Math.max(uMin, Math.min(uMax, fu1 + fSide * (0.28 + rng() * 0.45)))
              const fy2 = Math.min(topY + 0.35, fy1 + (rng() < 0.32 ? -0.38 : 0.26)) // occasional wispy hanging tendril!
              const fx1 = panel.cx + panel.tx * fu1 + panel.nx * (outWall + 0.018)
              const fz1 = panel.cz + panel.tz * fu1 + panel.nz * (outWall + 0.018)
              const fx2 = panel.cx + panel.tx * fu2 + panel.nx * (outWall + 0.026)
              const fz2 = panel.cz + panel.tz * fu2 + panel.nz * (outWall + 0.026)
              pushStem(pB.x, pB.y, pB.z, fx1, panel.cy + fy1, fz1, thick * 0.72)
              pushStem(fx1, panel.cy + fy1, fz1, fx2, panel.cy + fy2, fz2, Math.max(0.011, thick * 0.48))
              const fLeaves = Math.max(2, Math.round(4 * lodScale))
              for (let fl = 0; fl < fLeaves; fl++) {
                const ft = (fl + 0.4) / fLeaves
                const px = pB.x + (fx2 - pB.x) * ft + panel.nx * 0.024
                const py = pB.y + (panel.cy + fy2 - pB.y) * ft
                const pz = pB.z + (fz2 - pB.z) * ft + panel.nz * 0.024
                const ldx = panel.tx * fSide * (0.55 + rng() * 0.6) + panel.nx * 0.22
                const ldy = (rng() - 0.62) * 0.9
                const ldz = panel.tz * fSide * (0.55 + rng() * 0.6) + panel.nz * 0.22
                pushLeaf(px, py, pz, ldx, ldy, ldz, panel.nx, 0.25, panel.nz, 0.15 + rng() * 0.08, Math.min(1, ageFrac + 0.18), rng)
              }
              if (rng() < 0.22) {
                pushBlossom(fx1 + panel.nx * 0.05, panel.cy + fy1, fz1 + panel.nz * 0.05, panel.nx, 0.30, panel.nz, 0.115 + rng() * 0.045, rng)
              }
            }

            u = nu
            y = ny
            thick = Math.max(0.012, thick * 0.90)
          }

          // Artboard 07 V01/V04: bare crooked woody explorer shoot extending delicately past topmost leaves!
          if (stemCount < MAX_IVY_STEMS - 3 && y < panel.h - 0.15) {
            const tipU1 = Math.max(uMin, Math.min(uMax, u + (rng() - 0.5) * 0.42))
            const tipY1 = Math.min(panel.h - 0.10, y + 0.24 + rng() * 0.22)
            const tipU2 = Math.max(uMin, Math.min(uMax, tipU1 + (rng() - 0.5) * 0.36))
            const tipY2 = Math.min(panel.h - 0.05, tipY1 + 0.18 + rng() * 0.20)
            const ax = panel.cx + panel.tx * u + panel.nx * (outWall + 0.012)
            const az = panel.cz + panel.tz * u + panel.nz * (outWall + 0.012)
            const bx = panel.cx + panel.tx * tipU1 + panel.nx * (outWall + 0.016)
            const bz = panel.cz + panel.tz * tipU1 + panel.nz * (outWall + 0.016)
            const cx = panel.cx + panel.tx * tipU2 + panel.nx * (outWall + 0.020)
            const cz = panel.cz + panel.tz * tipU2 + panel.nz * (outWall + 0.020)
            pushStem(ax, panel.cy + y, az, bx, panel.cy + tipY1, bz, Math.max(0.009, thick * 0.72))
            pushStem(bx, panel.cy + tipY1, bz, cx, panel.cy + tipY2, cz, 0.007)
            // Single tiny tender golden-green tip leaf on the penultimate elbow
            if (rng() < 0.65) {
              pushLeaf(bx, panel.cy + tipY1, bz, panel.tx * (rng() < 0.5 ? 1 : -1) * 0.6 + panel.nx * 0.3, 0.4, panel.tz * 0.6 + panel.nz * 0.3, panel.nx, 0.35, panel.nz, 0.11 + rng() * 0.04, 0.98, rng)
            }
          }
        }
      }

      // Artboard 07 V05: Tiny 3-leaf mortar-crack micro-weeds sprouting horizontally from stone plinth seams!
      if (dist < 110 && leafCount < MAX_IVY_LEAVES - 12 && rng() < 0.72) {
        const crackN = Math.min(3, Math.max(1, Math.floor(panel.w / 6.0)))
        for (let ci = 0; ci < crackN; ci++) {
          const cu = (rng() - 0.5) * (panel.w - 1.0)
          const cyCrack = 0.28 + rng() * Math.min(1.65, panel.h * 0.45)
          const mx = panel.cx + panel.tx * cu + panel.nx * 0.075
          const my = panel.cy + cyCrack
          const mz = panel.cz + panel.tz * cu + panel.nz * 0.075
          for (let ml = 0; ml < 3; ml++) {
            const fan = (ml - 1) * 0.72 + (rng() - 0.5) * 0.25
            const dx = panel.tx * Math.sin(fan) + panel.nx * 0.65
            const dy = 0.28 + Math.cos(fan) * 0.45
            const dz = panel.tz * Math.sin(fan) + panel.nz * 0.65
            pushLeaf(mx, my, mz, dx, dy, dz, panel.nx, 0.55, panel.nz, 0.09 + rng() * 0.045, 0.72 + rng() * 0.28, rng)
          }
        }
      }
    }

    this.ivyStemMesh.count = stemCount
    if (stemCount > 0) {
      this.ivyStemMesh.instanceMatrix.clearUpdateRanges()
      this.ivyStemMesh.instanceMatrix.addUpdateRange(0, stemCount * 16)
      this.ivyStemMesh.instanceMatrix.needsUpdate = true
    }

    this.ivyLeafMesh.count = leafCount
    if (leafCount > 0) {
      this.ivyLeafMesh.instanceMatrix.clearUpdateRanges()
      this.ivyLeafMesh.instanceMatrix.addUpdateRange(0, leafCount * 16)
      this.ivyLeafMesh.instanceMatrix.needsUpdate = true
      this.ivyLeafColAttr.clearUpdateRanges()
      this.ivyLeafColAttr.addUpdateRange(0, leafCount * 3)
      this.ivyLeafColAttr.needsUpdate = true
      this.ivyLeafPhaseAttr.clearUpdateRanges()
      this.ivyLeafPhaseAttr.addUpdateRange(0, leafCount)
      this.ivyLeafPhaseAttr.needsUpdate = true
    }

    this.ivyBlossomMesh.count = blossomCount
    if (blossomCount > 0) {
      this.ivyBlossomMesh.instanceMatrix.clearUpdateRanges()
      this.ivyBlossomMesh.instanceMatrix.addUpdateRange(0, blossomCount * 16)
      this.ivyBlossomMesh.instanceMatrix.needsUpdate = true
      this.ivyBlossomColAttr.clearUpdateRanges()
      this.ivyBlossomColAttr.addUpdateRange(0, blossomCount * 3)
      this.ivyBlossomColAttr.needsUpdate = true
      this.ivyBlossomPhaseAttr.clearUpdateRanges()
      this.ivyBlossomPhaseAttr.addUpdateRange(0, blossomCount)
      this.ivyBlossomPhaseAttr.needsUpdate = true
    }
  }

  /**
   * Builds genuine Villa Rustica painterly brush-leaf card canopies + invisible shadow proxies for
   * every `plaza-tree-planter` and `roman-garden-bed` in the era (ZERO plastic green spheres!).
   */
  private buildPropBrushLeafCanopies(): { canopy: InstancedMesh | null; shadow: InstancedMesh | null } {
    const cards: BrushCardInstance[] = []
    const shadowMatrices: Matrix4[] = []
    const shadowLives: [number, number][] = []
    const dummy = new Object3D()

    const addPuff = (
      px: number, py: number, pz: number,
      cx: number, cy: number, cz: number,
      rx: number, ry: number, rz: number,
      nCards: number, crownRadius: number,
      lit: Color, mid: Color, shade: Color,
      from: number, to: number, rng: () => number,
    ) => {
      for (let k = 0; k < nCards; k++) {
        const theta = k * 2.3999632 + (rng() - 0.5) * 0.36
        const u = ((k + 0.5) / nCards) * 2 - 1 + (rng() - 0.5) * 0.18
        const cu = Math.max(-0.98, Math.min(0.98, u))
        const st = Math.sqrt(Math.max(0, 1 - cu * cu))
        const shell = 0.48 + 0.52 * Math.pow(rng(), 0.55)
        cards.push({
          ax: px + Math.cos(theta) * st * rx * shell,
          ay: py + cu * ry * shell,
          az: pz + Math.sin(theta) * st * rz * shell,
          cx, cy, cz,
          size: Math.max(rx, ry) * (0.94 + rng() * 0.32),
          roll: rng() * Math.PI * 2,
          phase: rng() * 100.0,
          radius: crownRadius,
          lit, mid, shade, from, to,
        })
      }
      dummy.position.set(px, py, pz)
      dummy.scale.set(rx * 0.80, ry * 0.78, rz * 0.80)
      dummy.updateMatrix()
      shadowMatrices.push(dummy.matrix.clone())
      shadowLives.push([from, to])
    }

    // Bough tip offsets (Three.js Y-up matching `roman_city_ensembles_forge.py` export_yup=True)
    const PLANTER_BOUGHS: [number, number, number, number, number][] = [
      [1.58, 4.18, -0.68, 1.48, 1.05],
      [-1.52, 4.34, -0.88, 1.45, 1.04],
      [0.86, 4.08, 1.54, 1.42, 1.02],
      [-1.18, 4.44, 1.28, 1.46, 1.05],
      [0.12, 5.18, -0.18, 1.72, 1.18],
    ]

    for (const group of this.city.props) {
      if (group.kind !== 'plaza-tree-planter' && group.kind !== 'roman-garden-bed') continue
      const kScale = PROP_KINDS[group.kind]?.scale ?? 1.0
      const data = group.data
      const n = Math.floor(data.length / 7)
      for (let i = 0; i < n; i++) {
        const o = i * 7
        const px = data[o], py = data[o + 1], pz = data[o + 2]
        const sc = data[o + 3] * kScale
        const rot = data[o + 4]
        const from = data[o + 5], to = data[o + 6]
        const cs = Math.cos(rot), sn = Math.sin(rot)
        const rng = makeSeedRng(Math.imul(Math.round(px * 10), 73856093) ^ Math.imul(Math.round(pz * 10), 19349663) ^ i)

        // Pick varied Villa Rustica palettes (mostly oak/olive/pine with occasional golden & warm blush accents!)
        const pRoll = rng()
        const pal = group.kind === 'roman-garden-bed'
          ? (pRoll < 0.55 ? CANOPY_PALETTES[3] : pRoll < 0.85 ? CANOPY_PALETTES[4] : CANOPY_PALETTES[1])
          : (pRoll < 0.44 ? CANOPY_PALETTES[0] : pRoll < 0.68 ? CANOPY_PALETTES[4] : pRoll < 0.84 ? CANOPY_PALETTES[1] : pRoll < 0.93 ? CANOPY_PALETTES[3] : CANOPY_PALETTES[2])
        const hShift = (rng() - 0.5) * 0.026
        const lit = pal[0].clone().offsetHSL(hShift, 0, 0)
        const mid = pal[1].clone().offsetHSL(hShift, 0, 0)
        const shade = pal[2].clone().offsetHSL(hShift, 0, 0)

        const toWorld = (lx: number, ly: number, lz: number): [number, number, number] => [
          px + (lx * cs + lz * sn) * sc,
          py + ly * sc,
          pz + (-lx * sn + lz * cs) * sc,
        ]

        if (group.kind === 'plaza-tree-planter') {
          const [cx, cy, cz] = toWorld(0, 4.35, 0)
          for (let b = 0; b < PLANTER_BOUGHS.length; b++) {
            const [bx, by, bz, rx, ry] = PLANTER_BOUGHS[b]
            const [wx, wy, wz] = toWorld(bx, by, bz)
            addPuff(wx, wy, wz, cx, cy, cz, rx * sc, ry * sc, rx * sc, b === 4 ? 18 : 14, 3.1 * sc, lit, mid, shade, from, to, rng)
          }
        } else {
          // `roman-garden-bed`: twin sculpted dwarf olive/laurel trees at local x = ±1.75m, y = 2.45m
          for (const tx of [-1.75, 1.75]) {
            const [cx, cy, cz] = toWorld(tx, 2.48, 0)
            addPuff(cx, cy + 0.34 * sc, cz, cx, cy, cz, 1.05 * sc, 0.78 * sc, 1.05 * sc, 13, 1.65 * sc, lit, mid, shade, from, to, rng)
            for (let k = 0; k < 3; k++) {
              const ang = (k / 3) * Math.PI * 2 + (tx > 0 ? 0.5 : -0.3)
              const [wx, wy, wz] = toWorld(tx + Math.cos(ang) * 0.56, 2.38, Math.sin(ang) * 0.56)
              addPuff(wx, wy, wz, cx, cy, cz, 0.82 * sc, 0.64 * sc, 0.82 * sc, 9, 1.65 * sc, lit, mid, shade, from, to, rng)
            }
          }
        }
      }
    }

    if (cards.length === 0) return { canopy: null, shadow: null }

    const count = cards.length
    const cardGeo = new PlaneGeometry(1.0, 1.0)
    const aAnchor = new Float32Array(count * 3)
    const aCenter = new Float32Array(count * 3)
    const aParams = new Float32Array(count * 4)
    const aLit = new Float32Array(count * 3)
    const aMid = new Float32Array(count * 3)
    const aShade = new Float32Array(count * 3)
    const aLife = new Float32Array(count * 2)

    for (let i = 0; i < count; i++) {
      const c = cards[i]
      const i3 = i * 3, i4 = i * 4, i2 = i * 2
      aAnchor[i3 + 0] = c.ax; aAnchor[i3 + 1] = c.ay; aAnchor[i3 + 2] = c.az
      aCenter[i3 + 0] = c.cx; aCenter[i3 + 1] = c.cy; aCenter[i3 + 2] = c.cz
      aParams[i4 + 0] = c.size; aParams[i4 + 1] = c.roll; aParams[i4 + 2] = c.phase; aParams[i4 + 3] = c.radius
      aLit[i3 + 0] = c.lit.r; aLit[i3 + 1] = c.lit.g; aLit[i3 + 2] = c.lit.b
      aMid[i3 + 0] = c.mid.r; aMid[i3 + 1] = c.mid.g; aMid[i3 + 2] = c.mid.b
      aShade[i3 + 0] = c.shade.r; aShade[i3 + 1] = c.shade.g; aShade[i3 + 2] = c.shade.b
      aLife[i2 + 0] = c.from; aLife[i2 + 1] = c.to
    }

    cardGeo.setAttribute('aCardAnchor', new InstancedBufferAttribute(aAnchor, 3))
    cardGeo.setAttribute('aTreeCenter', new InstancedBufferAttribute(aCenter, 3))
    cardGeo.setAttribute('aCardParams', new InstancedBufferAttribute(aParams, 4))
    cardGeo.setAttribute('aColLit', new InstancedBufferAttribute(aLit, 3))
    cardGeo.setAttribute('aColMid', new InstancedBufferAttribute(aMid, 3))
    cardGeo.setAttribute('aColShade', new InstancedBufferAttribute(aShade, 3))
    cardGeo.setAttribute('aLife', new InstancedBufferAttribute(aLife, 2))
    this.ownedGeometries.push(cardGeo)

    const mat = this.buildPainterlyCardMaterial(true)
    this.ownedMaterials.push(mat)
    const canopy = new InstancedMesh(cardGeo, mat, count)
    canopy.frustumCulled = false
    const ident = new Matrix4()
    for (let i = 0; i < count; i++) canopy.setMatrixAt(i, ident)
    canopy.instanceMatrix.needsUpdate = true

    const shadowGeo = new IcosahedronGeometry(1.0, 1)
    const sLifeArr = new Float32Array(shadowLives.length * 2)
    for (let i = 0; i < shadowLives.length; i++) {
      sLifeArr[i * 2] = shadowLives[i][0]
      sLifeArr[i * 2 + 1] = shadowLives[i][1]
    }
    shadowGeo.setAttribute('aLife', new InstancedBufferAttribute(sLifeArr, 2))
    this.ownedGeometries.push(shadowGeo)
    const shadowMat = new MeshBasicMaterial({ colorWrite: false, depthWrite: false })
    this.ownedMaterials.push(shadowMat)
    // Lifetime-gated depth material so canopy shadow proxies NEVER leak shadows outside [from, to)!
    const shadowDepthMat = new MeshDepthMaterial({ depthPacking: RGBADepthPacking })
    shadowDepthMat.onBeforeCompile = (shader) => {
      shader.uniforms['uYear'] = cityUniforms.uYear
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aLife;\nuniform float uYear;')
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nfloat sAlive = step(aLife.x, uYear) * (1.0 - step(aLife.y, uYear));\ntransformed *= sAlive;',
        )
    }
    this.ownedMaterials.push(shadowDepthMat)
    const shadow = new InstancedMesh(shadowGeo, shadowMat, shadowMatrices.length)
    shadow.customDepthMaterial = shadowDepthMat
    shadow.castShadow = true
    shadow.frustumCulled = false
    shadowMatrices.forEach((m, idx) => shadow.setMatrixAt(idx, m))
    shadow.instanceMatrix.needsUpdate = true

    return { canopy, shadow }
  }

  private buildGrassMaterial(): MeshStandardMaterial {
    const mat = new MeshStandardMaterial({
      color: '#5b8534',
      roughness: 0.88,
      metalness: 0.0,
      side: DoubleSide,
    })
    mat.onBeforeCompile = (shader) => {
      shader.uniforms['uTime'] = cityUniforms.uTime
      shader.uniforms['uSunDir'] = cityUniforms.uSunDir
      shader.uniforms['uSunColor'] = cityUniforms.uSunColor
      shader.uniforms['uNight'] = cityUniforms.uNight
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          /* glsl */ `
          #include <common>
          attribute vec2 aBladeSubVar;
          attribute vec2 aTuftSeed;
          uniform float uTime;
          varying float vBladeH;
          varying float vTuftHue;
          varying vec3 vGrassWorld;
          varying vec3 vUpViewNormal;
          varying float vGustHighlight;
          ${GLSL_WIND_NOISE}
          `,
        )
        .replace(
          '#include <begin_vertex>',
          /* glsl */ `
          #include <begin_vertex>
          vBladeH = clamp(uv.y, 0.0, 1.0);
          vTuftHue = aTuftSeed.y;
          vec3 tuftRootW = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          float indivPhase = aTuftSeed.x * 6.283185 + aBladeSubVar.x * 2.39996;
          float stiffness = 0.68 + 0.68 * aBladeSubVar.y;
          float calmSwayX = sin(uTime * (1.05 + 0.55 * aBladeSubVar.y) + indivPhase) * 0.022;
          float calmSwayZ = cos(uTime * (0.92 + 0.48 * aBladeSubVar.x) + indivPhase * 1.3) * 0.020;

          vec2 windDir = normalize(vec2(0.82, 0.57));
          vec2 crossDir = vec2(-windDir.y, windDir.x);
          vec2 gustUV1 = tuftRootW.xz * 0.068 - windDir * (uTime * 0.82);
          vec2 gustUV2 = tuftRootW.xz * 0.19 - (windDir * 0.72 + crossDir * 0.48) * (uTime * 1.38);
          float rawGust = gFbmWind(gustUV1) * 0.65 + gNoise2(gustUV2) * 0.35;
          float gustPocket = smoothstep(0.45, 0.85, rawGust);
          vGustHighlight = gustPocket;

          float flutter = sin(uTime * (6.8 + aBladeSubVar.y * 5.2) + indivPhase * 1.9) * 0.048 * gustPocket;
          float bendCurve = vBladeH * vBladeH;
          vec2 worldDisp = (
            vec2(calmSwayX, calmSwayZ) +
            windDir * (gustPocket * 0.21 + flutter) +
            crossDir * (flutter * 0.55)
          ) * (bendCurve / stiffness);

          vec3 rCol0 = instanceMatrix[0].xyz;
          vec3 rCol2 = instanceMatrix[2].xyz;
          vec3 instRight = length(rCol0) > 1e-5 ? normalize(rCol0) : vec3(1.0, 0.0, 0.0);
          vec3 instFwd = length(rCol2) > 1e-5 ? normalize(rCol2) : vec3(0.0, 0.0, 1.0);
          transformed.x += dot(vec3(worldDisp.x, 0.0, worldDisp.y), instRight);
          transformed.z += dot(vec3(worldDisp.x, 0.0, worldDisp.y), instFwd);
          transformed.y -= length(worldDisp) * 0.24 * bendCurve;

          vGrassWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
          vec3 softWorldN = normalize(vec3(worldDisp.x * 0.85, 1.0, worldDisp.y * 0.85));
          vUpViewNormal = normalize((viewMatrix * vec4(softWorldN, 0.0)).xyz);
          `,
        )
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          /* glsl */ `
          #include <common>
          varying float vBladeH;
          varying float vTuftHue;
          varying vec3 vGrassWorld;
          varying vec3 vUpViewNormal;
          varying float vGustHighlight;
          uniform vec3 uSunDir;
          uniform vec3 uSunColor;
          uniform float uNight;
          ${GLSL_WIND_NOISE}
          `,
        )
        .replace(
          '#include <color_fragment>',
          /* glsl */ `
          #include <color_fragment>
          float m1 = gNoise2(vGrassWorld.xz * 0.09);
          float m2 = gNoise2(vGrassWorld.xz * 0.65);
          float patchTone = smoothstep(0.24, 0.78, m1 * 0.65 + m2 * 0.35);

          vec3 rootLush = vec3(0.16, 0.31, 0.14);
          vec3 rootWarm = vec3(0.26, 0.38, 0.17);
          vec3 rootCol = mix(rootLush, rootWarm, patchTone);

          vec3 tipEmerald = vec3(0.28, 0.46, 0.21);
          vec3 tipGolden = vec3(0.42, 0.49, 0.24);
          vec3 tipStraw = vec3(0.50, 0.48, 0.27);
          vec3 tipCol = mix(tipEmerald, tipGolden, clamp(patchTone * 0.65 + vTuftHue * 0.45, 0.0, 1.0));
          tipCol = mix(tipCol, tipStraw, smoothstep(0.78, 0.98, vTuftHue) * 0.48);
          tipCol += vec3(0.05, 0.06, 0.03) * vGustHighlight * vBladeH;
          diffuseColor.rgb = mix(rootCol, tipCol, pow(max(vBladeH, 1e-4), 0.78));
          `,
        )
        .replace(
          '#include <normal_fragment_begin>',
          /* glsl */ `
          #include <normal_fragment_begin>
          normal = length(vUpViewNormal) > 1e-4 ? normalize(vUpViewNormal) : vec3(0.0, 0.0, 1.0);
          `,
        )
        .replace(
          '#include <dithering_fragment>',
          /* glsl */ `
          #include <dithering_fragment>
          vec3 toCamG = cameraPosition - vGrassWorld;
          vec3 viewDirW = length(toCamG) > 1e-4 ? (toCamG / length(toCamG)) : vec3(0.0, 1.0, 0.0);
          vec3 sunG = length(uSunDir) > 1e-4 ? normalize(uSunDir) : vec3(0.0, 1.0, 0.0);
          float dayGateG = 1.0 - smoothstep(0.10, 0.55, uNight);
          float backSun = pow(max(1e-5, clamp(dot(-viewDirW, sunG), 0.0, 1.0)), 2.8) * vBladeH * dayGateG;
          gl_FragColor.rgb += uSunColor * backSun * 0.12;
          gl_FragColor.a = 0.25;
          `,
        )
    }
    mat.customProgramCacheKey = () => 'tg-city-living-grass-v3'
    return mat
  }

  /** Villa Rustica 3D Bryophyte Moss Cushion Velvet Shader with Grazing Chartreuse Fresnel Rim (#aac74e). */
  private buildBryophyteMossMaterial(): MeshStandardMaterial {
    const mat = new MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.95,
      metalness: 0.0,
    })
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          /* glsl */ `
          #include <common>
          attribute vec2 aMossSeed;
          varying vec2 vMossUv;
          varying vec2 vMossSeed;
          varying vec3 vMossWorld;
          `,
        )
        .replace(
          '#include <begin_vertex>',
          /* glsl */ `
          #include <begin_vertex>
          vMossUv = uv;
          vMossSeed = aMossSeed;
          vMossWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
          `,
        )
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          /* glsl */ `
          #include <common>
          varying vec2 vMossUv;
          varying vec2 vMossSeed;
          varying vec3 vMossWorld;
          ${GLSL_WIND_NOISE}
          vec3 mossSrgb(float r, float g, float b) { return pow(vec3(r, g, b) / 255.0, vec3(2.2)); }
          `,
        )
        .replace(
          '#include <color_fragment>',
          /* glsl */ `
          #include <color_fragment>
          float spore = gNoise2(vMossWorld.xz * 65.0 + vMossWorld.y * 48.0 + vMossSeed.x * 19.0);
          float tuft = gFbmWind(vMossWorld.xz * 12.0 + vMossSeed.x * 7.3);
          vec3 mossBase = mossSrgb(28.0, 50.0, 18.0);
          vec3 mossBodyA = mossSrgb(54.0, 88.0, 30.0);
          vec3 mossBodyB = mossSrgb(79.0, 112.0, 39.0);
          vec3 body = mix(mossBodyA, mossBodyB, clamp(tuft * 0.65 + vMossSeed.y * 0.35, 0.0, 1.0));
          body *= (0.90 + 0.20 * spore);
          float lift = smoothstep(0.0, 0.72, clamp(vMossUv.y + (tuft - 0.5) * 0.22, 0.0, 1.0));
          diffuseColor.rgb = mix(mossBase, body, lift);
          `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          /* glsl */ `
          #include <normal_fragment_maps>
          float vLenM = length(vViewPosition);
          vec3 vDirM = vLenM > 1e-4 ? (vViewPosition / vLenM) : vec3(0.0, 0.0, 1.0);
          float bryoRim = pow(max(1e-5, clamp(1.0 - abs(dot(normal, vDirM)), 0.0, 1.0)), 2.1);
          diffuseColor.rgb = mix(diffuseColor.rgb, mossSrgb(126.0, 158.0, 56.0), bryoRim * 0.34);
          `,
        )
        .replace(
          '#include <dithering_fragment>',
          /* glsl */ `
          #include <dithering_fragment>
          gl_FragColor.a = 0.25;
          `,
        )
    }
    mat.customProgramCacheKey = () => 'tg-city-living-moss-v2'
    return mat
  }

  private buildFloretMaterial(): MeshStandardMaterial {
    const mat = new MeshStandardMaterial({
      map: getDaintyFloretTex(),
      alphaTest: 0.45,
      roughness: 0.84,
      side: DoubleSide,
    })
    mat.onBeforeCompile = (shader) => {
      shader.uniforms['uTime'] = cityUniforms.uTime
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          /* glsl */ `
          #include <common>
          attribute vec3 aFloretCol;
          varying vec3 vFloretCol;
          varying vec3 vFloretUpView;
          uniform float uTime;
          ${GLSL_WIND_NOISE}
          `,
        )
        .replace(
          '#include <begin_vertex>',
          /* glsl */ `
          #include <begin_vertex>
          vFloretCol = aFloretCol;
          vec3 rootW = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          vec2 wDir = normalize(vec2(0.82, 0.57));
          float gust = smoothstep(0.45, 0.85, gFbmWind(rootW.xz * 0.068 - wDir * uTime * 0.82));
          transformed.x += (sin(uTime * 1.6 + rootW.x * 2.1) * 0.018 + gust * 0.09);
          vFloretUpView = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
          `,
        )
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vFloretCol;\nvarying vec3 vFloretUpView;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vFloretCol;')
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vFloretUpView);')
        .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = 0.25;')
    }
    mat.customProgramCacheKey = () => 'tg-city-living-floret-v1'
    return mat
  }

  private buildSpikeMaterial(): MeshStandardMaterial {
    const mat = new MeshStandardMaterial({
      map: getFlowerSpikeTex(),
      alphaTest: 0.44,
      roughness: 0.85,
      side: DoubleSide,
    })
    mat.onBeforeCompile = (shader) => {
      shader.uniforms['uTime'] = cityUniforms.uTime
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          /* glsl */ `
          #include <common>
          attribute vec3 aFlowerTint;
          varying vec3 vTint;
          varying vec2 vFlUv;
          varying vec3 vFlUpView;
          uniform float uTime;
          ${GLSL_WIND_NOISE}
          `,
        )
        .replace(
          '#include <begin_vertex>',
          /* glsl */ `
          #include <begin_vertex>
          vTint = aFlowerTint;
          vFlUv = uv;
          vec3 rootW = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          float h = clamp(position.y / 0.78, 0.0, 1.0);
          float phase = fract(sin(dot(rootW.xz, vec2(12.9898, 78.233))) * 43758.5453) * 6.28318;
          vec2 wDir = normalize(vec2(0.82, 0.57));
          float gust = smoothstep(0.45, 0.85, gFbmWind(rootW.xz * 0.068 - wDir * uTime * 0.82));
          float sway = (sin(uTime * 1.45 + phase) * 0.018 + gust * 0.11 + sin(uTime * 6.5 + phase * 2.0) * 0.028 * gust) * h * h;
          transformed.x += sway;
          transformed.z += sway * 0.5;
          vFlUpView = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
          `,
        )
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vTint;\nvarying vec2 vFlUv;\nvarying vec3 vFlUpView;')
        .replace(
          '#include <color_fragment>',
          /* glsl */ `
          #include <color_fragment>
          float isBlossom = smoothstep(0.01, 0.08, diffuseColor.r - diffuseColor.g + 0.06) * smoothstep(0.18, 0.36, vFlUv.y);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vTint * 1.18, isBlossom);
          `,
        )
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vFlUpView);')
        .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = 0.25;')
    }
    mat.customProgramCacheKey = () => 'tg-city-living-spike-v1'
    return mat
  }

  private buildIvyLeafMaterial(): MeshStandardMaterial {
    const mat = new MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.78,
      metalness: 0.0,
      side: DoubleSide,
    })
    mat.onBeforeCompile = (shader) => {
      shader.uniforms['uTime'] = cityUniforms.uTime
      shader.uniforms['uSunDir'] = cityUniforms.uSunDir
      shader.uniforms['uSunColor'] = cityUniforms.uSunColor
      shader.uniforms['uNight'] = cityUniforms.uNight
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          /* glsl */ `
          #include <common>
          attribute vec3 aIvyCol;
          attribute float aIvyPhase;
          varying vec3 vIvyCol;
          varying vec2 vLeafUv;
          varying vec3 vIvyWorld;
          varying vec3 vIvySoftViewN;
          uniform float uTime;
          ${GLSL_WIND_NOISE}
          `,
        )
        .replace(
          '#include <begin_vertex>',
          /* glsl */ `
          #include <begin_vertex>
          vIvyCol = aIvyCol;
          vLeafUv = uv;
          vec3 petioleW = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          vec2 wDir = normalize(vec2(0.82, 0.57));
          float gust = smoothstep(0.42, 0.86, gFbmWind(petioleW.xz * 0.11 - wDir * uTime * 0.82 + petioleW.y * 0.06));
          float lever = clamp(position.y, 0.0, 1.0);
          float calmSway = sin(uTime * (1.85 + fract(aIvyPhase * 0.31) * 0.85) + aIvyPhase) * 0.028;
          float gustFlutter = sin(uTime * (7.1 + fract(aIvyPhase * 0.73) * 4.4) + aIvyPhase * 1.9) * 0.088 * gust;
          transformed.z += (calmSway + gustFlutter + gust * 0.05) * lever;
          transformed.x += (calmSway * 0.42 + gustFlutter * 0.52) * lever * lever;
          vIvyWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
          vec3 col2I = instanceMatrix[2].xyz;
          vec3 col2N = length(col2I) > 1e-5 ? normalize(col2I) : vec3(0.0, 0.0, 1.0);
          vec3 outW = mat3(modelMatrix) * col2N + vec3(0.0, 0.38, 0.0);
          outW = length(outW) > 1e-4 ? normalize(outW) : vec3(0.0, 1.0, 0.0);
          vIvySoftViewN = normalize((viewMatrix * vec4(outW, 0.0)).xyz);
          `,
        )
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          /* glsl */ `
          #include <common>
          varying vec3 vIvyCol;
          varying vec2 vLeafUv;
          varying vec3 vIvyWorld;
          varying vec3 vIvySoftViewN;
          uniform vec3 uSunDir;
          uniform vec3 uSunColor;
          uniform float uNight;
          `,
        )
        .replace(
          '#include <color_fragment>',
          /* glsl */ `
          #include <color_fragment>
          vec3 leafCol = vIvyCol;
          float petioleAO = mix(0.68, 1.0, smoothstep(0.0, 0.28, vLeafUv.y));
          leafCol *= petioleAO;
          float dxLeaf = abs(vLeafUv.x - 0.5);
          float midVein = (1.0 - smoothstep(0.0, 0.035, dxLeaf)) * (1.0 - vLeafUv.y * 0.7);
          float tLat = clamp(dxLeaf / 0.48, 0.0, 1.0);
          float latDist = abs(vLeafUv.y - (0.14 + tLat * 0.21)) * 0.92;
          float latVein = (1.0 - smoothstep(0.0, 0.025, latDist)) * smoothstep(0.015, 0.075, dxLeaf) * (1.0 - tLat * 0.72) * step(dxLeaf, 0.50);
          float veinMask = clamp(midVein + latVein * 0.72, 0.0, 1.0);
          // Rich chlorophyll leaf veins (never pale grey paper lines)
          vec3 veinTint = mix(leafCol * 1.18, vec3(0.22, 0.34, 0.16), 0.26);
          leafCol = mix(leafCol, veinTint, veinMask * 0.38);
          float marginGlow = smoothstep(0.28, 0.50, dxLeaf + max(0.0, vLeafUv.y - 0.56) * 0.45);
          leafCol *= (1.0 + marginGlow * 0.04);
          diffuseColor.rgb = leafCol;
          `,
        )
        .replace(
          '#include <normal_fragment_begin>',
          /* glsl */ `
          #include <normal_fragment_begin>
          vec3 mixNI = mix(normal, vIvySoftViewN, 0.38);
          normal = length(mixNI) > 1e-4 ? normalize(mixNI) : vIvySoftViewN;
          `,
        )
        .replace(
          '#include <dithering_fragment>',
          /* glsl */ `
          #include <dithering_fragment>
          vec3 toCamI = cameraPosition - vIvyWorld;
          vec3 vDir = length(toCamI) > 1e-4 ? (toCamI / length(toCamI)) : vec3(0.0, 1.0, 0.0);
          vec3 sunI = length(uSunDir) > 1e-4 ? normalize(uSunDir) : vec3(0.0, 1.0, 0.0);
          float dayGateI = 1.0 - smoothstep(0.10, 0.55, uNight);
          float sss = pow(max(1e-5, clamp(dot(-vDir, sunI), 0.0, 1.0)), 2.6) * (0.45 + 0.55 * vLeafUv.y) * dayGateI;
          gl_FragColor.rgb += uSunColor * sss * 0.11;
          gl_FragColor.a = 0.25;
          `,
        )
    }
    mat.customProgramCacheKey = () => 'tg-city-living-ivy-leaf-v3'
    return mat
  }

  private buildIvyBlossomMaterial(): MeshStandardMaterial {
    const mat = new MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.76,
      metalness: 0.0,
      side: DoubleSide,
    })
    mat.onBeforeCompile = (shader) => {
      shader.uniforms['uTime'] = cityUniforms.uTime
      shader.uniforms['uSunDir'] = cityUniforms.uSunDir
      shader.uniforms['uSunColor'] = cityUniforms.uSunColor
      shader.uniforms['uNight'] = cityUniforms.uNight
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          /* glsl */ `
          #include <common>
          attribute vec3 aBlossomCol;
          attribute float aBlossomPhase;
          varying vec3 vBlossomCol;
          varying vec2 vBlossomUv;
          varying vec3 vBlossomWorld;
          varying vec3 vBlossomSoftN;
          uniform float uTime;
          ${GLSL_WIND_NOISE}
          `,
        )
        .replace(
          '#include <begin_vertex>',
          /* glsl */ `
          #include <begin_vertex>
          vBlossomCol = aBlossomCol;
          vBlossomUv = uv;
          vec3 stemW = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          vec2 wDir = normalize(vec2(0.82, 0.57));
          float gust = smoothstep(0.42, 0.86, gFbmWind(stemW.xz * 0.11 - wDir * uTime * 0.82 + stemW.y * 0.06));
          float nod = (sin(uTime * 2.1 + aBlossomPhase) * 0.024 + sin(uTime * 6.8 + aBlossomPhase * 1.7) * 0.068 * gust) * uv.y;
          transformed.x += nod;
          transformed.y += nod * 0.65;
          vBlossomWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
          vec3 col2B = instanceMatrix[2].xyz;
          vec3 col2BN = length(col2B) > 1e-5 ? normalize(col2B) : vec3(0.0, 0.0, 1.0);
          vec3 outW = mat3(modelMatrix) * col2BN + vec3(0.0, 0.35, 0.0);
          outW = length(outW) > 1e-4 ? normalize(outW) : vec3(0.0, 1.0, 0.0);
          vBlossomSoftN = normalize((viewMatrix * vec4(outW, 0.0)).xyz);
          `,
        )
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          /* glsl */ `
          #include <common>
          varying vec3 vBlossomCol;
          varying vec2 vBlossomUv;
          varying vec3 vBlossomWorld;
          varying vec3 vBlossomSoftN;
          uniform vec3 uSunDir;
          uniform vec3 uSunColor;
          uniform float uNight;
          `,
        )
        .replace(
          '#include <color_fragment>',
          /* glsl */ `
          #include <color_fragment>
          if (vBlossomUv.x < 0.5) {
            diffuseColor.rgb = mix(vec3(0.68, 0.32, 0.05), vec3(0.96, 0.70, 0.16), vBlossomUv.y);
          } else {
            vec3 throatWarm = mix(vBlossomCol * 0.82, vec3(0.92, 0.78, 0.46), 0.38);
            diffuseColor.rgb = mix(throatWarm, vBlossomCol * 1.08, smoothstep(0.08, 0.88, vBlossomUv.y));
          }
          `,
        )
        .replace(
          '#include <normal_fragment_begin>',
          /* glsl */ `
          #include <normal_fragment_begin>
          vec3 mixNB = mix(normal, vBlossomSoftN, 0.38);
          normal = length(mixNB) > 1e-4 ? normalize(mixNB) : vBlossomSoftN;
          `,
        )
        .replace(
          '#include <dithering_fragment>',
          /* glsl */ `
          #include <dithering_fragment>
          vec3 toCamB = cameraPosition - vBlossomWorld;
          vec3 vDir = length(toCamB) > 1e-4 ? (toCamB / length(toCamB)) : vec3(0.0, 1.0, 0.0);
          vec3 sunB = length(uSunDir) > 1e-4 ? normalize(uSunDir) : vec3(0.0, 1.0, 0.0);
          float dayGateB = 1.0 - smoothstep(0.10, 0.55, uNight);
          float sss = pow(max(1e-5, clamp(dot(-vDir, sunB), 0.0, 1.0)), 2.4) * dayGateB;
          gl_FragColor.rgb += uSunColor * sss * 0.12;
          gl_FragColor.a = 0.25;
          `,
        )
    }
    mat.customProgramCacheKey = () => 'tg-city-living-ivy-blossom-v3'
    return mat
  }

  /** Exact Villa Rustica camera-facing painterly brush-leaf card ShaderMaterial for planters & shrubs. */
  private buildPainterlyCardMaterial(useLife: boolean): ShaderMaterial {
    return new ShaderMaterial({
      uniforms: {
        uLeafMap: { value: getBrushLeafTex() },
        uYear: cityUniforms.uYear,
        uTime: cityUniforms.uTime,
        uSunDir: cityUniforms.uSunDir,
        uSunColor: cityUniforms.uSunColor,
        uSkyColor: cityUniforms.uSkyColor,
        uFogColor: cityUniforms.uFogColor,
        uSunIntensity: cityUniforms.uSunIntensity,
      },
      side: DoubleSide,
      vertexShader: /* glsl */ `
        ${useLife ? 'attribute vec2 aLife;' : ''}
        attribute vec3 aCardAnchor;
        attribute vec3 aTreeCenter;
        attribute vec4 aCardParams;
        attribute vec3 aColLit;
        attribute vec3 aColMid;
        attribute vec3 aColShade;

        uniform float uYear;
        uniform float uTime;

        varying vec2 vUv;
        varying vec3 vCrownNormal;
        varying vec3 vWorldPos;
        varying vec3 vColLit;
        varying vec3 vColMid;
        varying vec3 vColShade;
        varying float vOuterShell;
        ${GLSL_WIND_NOISE}

        void main() {
          vUv = uv;
          vColLit = aColLit;
          vColMid = aColMid;
          vColShade = aColShade;
          ${
            useLife
              ? `if (uYear < aLife.x || uYear >= aLife.y) {
                   vCrownNormal = vec3(0.0, 1.0, 0.0);
                   vWorldPos = vec3(0.0, -100000.0, 0.0);
                   vOuterShell = 0.0;
                   gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
                   return;
                 }`
              : ''
          }
          float cardSize = aCardParams.x;
          float roll = aCardParams.y;
          float phase = aCardParams.z;
          float crownRadius = max(0.5, aCardParams.w);

          vec2 windDir = normalize(vec2(0.84, 0.54));
          float gust = smoothstep(0.42, 0.86, gFbmWind(aCardAnchor.xz * 0.065 - windDir * uTime * 0.68));
          float flutter = sin(uTime * (2.5 + fract(phase * 0.17) * 2.1) + phase) * (0.025 + 0.105 * gust);
          vec3 anchor = aCardAnchor + vec3(flutter, flutter * 0.34, flutter * 0.58);

          float c = cos(roll + flutter * 0.42);
          float s = sin(roll + flutter * 0.42);
          vec2 rotPos = vec2(position.x * c - position.y * s, position.x * s + position.y * c) * cardSize;

          vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
          vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
          vec3 worldPos = anchor + camRight * rotPos.x + camUp * rotPos.y;
          vWorldPos = worldPos;

          vec3 crownVec = worldPos - aTreeCenter;
          float cvLen = length(crownVec);
          vOuterShell = clamp(cvLen / crownRadius, 0.0, 1.0);
          vec3 safeBase = anchor - aTreeCenter + vec3(0.0, 0.18 * crownRadius, 0.0);
          vec3 nVec = cvLen > 0.05 ? crownVec : safeBase;
          float nLen = length(nVec);
          vCrownNormal = nLen > 1e-4 ? (nVec / nLen) : vec3(0.0, 1.0, 0.0);

          gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uLeafMap;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uSkyColor;
        uniform vec3 uFogColor;
        uniform float uSunIntensity;

        varying vec2 vUv;
        varying vec3 vCrownNormal;
        varying vec3 vWorldPos;
        varying vec3 vColLit;
        varying vec3 vColMid;
        varying vec3 vColShade;
        varying float vOuterShell;

        void main() {
          vec4 tex = texture2D(uLeafMap, vUv);
          if (tex.a < 0.50) discard;

          float cnLen = length(vCrownNormal);
          vec3 N = cnLen > 1e-4 ? (vCrownNormal / cnLen) : vec3(0.0, 1.0, 0.0);
          float sLen = length(uSunDir);
          vec3 L = sLen > 1e-4 ? (uSunDir / sLen) : vec3(0.0, 1.0, 0.0);
          vec3 toCam = cameraPosition - vWorldPos;
          float vLen = length(toCam);
          vec3 V = vLen > 1e-4 ? (toCam / vLen) : vec3(0.0, 1.0, 0.0);

          float ndl = dot(N, L) * 0.5 + 0.5;
          float topBias = clamp(N.y * 0.5 + 0.5, 0.0, 1.0);
          float leafStroke = (tex.r - 0.72) * 0.72;
          float leafDepth = mix(0.72, 1.08, smoothstep(0.42, 0.96, tex.r));
          float lightFactor = clamp((ndl * 0.68 + topBias * 0.32) * mix(0.68, 1.04, vOuterShell) + leafStroke * 0.44, 0.0, 1.0);

          vec3 col = mix(vColShade, vColMid, smoothstep(0.10, 0.58, lightFactor));
          col = mix(col, vColLit, smoothstep(0.54, 0.95, lightFactor));
          col *= leafDepth;

          float duskDim = smoothstep(0.35, 2.2, uSunIntensity);
          // Grounded exposure so unshadowed roadside shrubs stay rich & quiet inside shaded lanes (never glowing pastel lime!)
          float dayExposure = mix(0.20, 0.76, duskDim);
          vec3 envTint = mix(
            uSkyColor * 0.88,
            mix(vec3(0.96), uSunColor * 1.02, 0.30),
            smoothstep(0.28, 0.88, lightFactor) * duskDim
          );
          col *= envTint * dayExposure * mix(0.66, 1.02, smoothstep(0.14, 0.92, vOuterShell)) * mix(0.80, 1.0, topBias);

          // Apply sage shift AFTER warm sunlight tinting so low golden sun never pushes green crowns back into lime!
          {
            float leafYellow = max(0.0, min(col.r, col.g) - col.b) * smoothstep(-0.02, 0.05, col.g - col.r);
            col += vec3(-0.30, -0.08, 0.42) * leafYellow;
          }

          float backDot = max(1e-5, clamp(dot(-V, L), 0.0, 1.0));
          float backScatter = pow(backDot, 3.0) * smoothstep(0.40, 0.98, vOuterShell);
          col += uSunColor * backScatter * 0.08 * duskDim;

          float dist = vLen;
          float fogF = smoothstep(260.0, 3200.0, dist) * 0.65;
          col = mix(col, uFogColor, clamp(fogF, 0.0, 0.72));

          gl_FragColor = vec4(col, 0.25);
        }
      `,
    })
  }

  private buildPollenAndFireflies(): Points {
    const COUNT = 360
    const rng = makeSeedRng(202699)
    const pos = new Float32Array(COUNT * 3)
    const phase = new Float32Array(COUNT)
    for (let i = 0; i < COUNT; i++) {
      pos[i * 3 + 0] = (rng() - 0.5) * 160.0
      pos[i * 3 + 1] = 0.8 + rng() * 14.5
      pos[i * 3 + 2] = (rng() - 0.5) * 160.0
      phase[i] = rng() * 100.0
    }
    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(pos, 3))
    geo.setAttribute('aPhase', new BufferAttribute(phase, 1))
    this.ownedGeometries.push(geo)

    const mat = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: {
        uTime: cityUniforms.uTime,
        uSunColor: cityUniforms.uSunColor,
        uNight: cityUniforms.uNight,
        uFocus: this.moteFocusUniform,
      },
      vertexShader: /* glsl */ `
        attribute float aPhase;
        uniform float uTime;
        uniform vec3 uFocus;
        uniform float uNight;
        varying float vTwinkle;
        void main() {
          vec3 local = position;
          local.x = mod(local.x + sin(uTime * 0.38 + aPhase) * 2.2 - uFocus.x + 80.0, 160.0) - 80.0;
          local.z = mod(local.z + cos(uTime * 0.34 + aPhase * 0.7) * 2.2 - uFocus.z + 80.0, 160.0) - 80.0;
          vec3 wp = vec3(uFocus.x + local.x, uFocus.y + local.y + sin(uTime * 0.55 + aPhase * 1.3) * 0.75, uFocus.z + local.z);
          float pulse = clamp(0.5 + 0.5 * sin(uTime * (1.8 + uNight * 1.4) + aPhase * 2.3), 0.0, 1.0);
          vTwinkle = mix(0.32 + 0.68 * pulse, pow(max(pulse, 1e-4), 1.85), uNight);
          vec4 mv = modelViewMatrix * vec4(wp, 1.0);
          gl_PointSize = clamp((28.0 + uNight * 30.0) / max(1.0, -mv.z * 0.42), 1.6, mix(5.4, 9.6, uNight));
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uSunColor;
        uniform float uNight;
        varying float vTwinkle;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d >= 0.5) discard;
          float dayDisc = 1.0 - smoothstep(0.08, 0.5, d);
          float nightOrb = exp(-d * d * 24.0) * 0.95 + exp(-d * d * 6.0) * 0.44 * (1.0 - smoothstep(0.28, 0.5, d));
          float a = mix(dayDisc * 0.46, nightOrb * 0.88, uNight) * vTwinkle;
          vec3 col = mix(uSunColor * 1.18, vec3(1.0, 0.86, 0.36) * 1.65, uNight);
          gl_FragColor = vec4(col, a);
        }
      `,
    })
    this.ownedMaterials.push(mat)
    const pts = new Points(geo, mat)
    pts.frustumCulled = false
    return pts
  }

  dispose(): void {
    for (const g of this.ownedGeometries) g.dispose()
    for (const m of this.ownedMaterials) m.dispose()
  }
}
