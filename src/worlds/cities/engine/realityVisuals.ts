// Tiny Glade Painterly 3D Visual Layer & GPU Spatial Field Renderer for Counterfactual Realities.
//
// Translates any `RealityYearState` into:
//   1. Dual 128×128 world-space GPU DataTextures (`uRealityTexA`, `uRealityTexB`) driving live
//      building/monument/ground charring, glowing embers, crumbling plaster, creeping moss, pale
//      construction limestone dust, battle mud, plague pallor, and golden prosperity sheen — with
//      0 overhead and bit-for-bit identical baseline rendering when `uRealityActive === 0`.
//   2. 10 Tiny-Glade-styled instanced 3D procedural overlay layers:
//      - Animated 3D crossed gouache flame tongues & rising ember sparks on `burning` lots/monuments
//      - Tall billowing charcoal conflagration plumes, siege camp smoke & pale plague fumigation smoke
//      - Timber construction scaffolding frames & Roman `polyspastos` treadwheel cranes on `under_construction`
//      - Masonry/charred rubble piles & wild creeping bramble scrub on `ruined` and `disrepair` lots
//      - Wind-fluttering crimson Enemy War Standards & gilded Civic Prosperity Banners
//      - Wooden siege chevaux-de-frise barricades, enemy siege tents & crimson-ochre plague quarantine markers
//      - Animated patrolling armored invader warriors marching along invaded fronts & breached gates

import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CustomBlending,
  CylinderGeometry,
  DataTexture,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  LinearFilter,
  Matrix4,
  MeshStandardMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  Quaternion,
  RGBAFormat,
  ShaderMaterial,
  SrcAlphaFactor,
  UnsignedByteType,
  Vector2,
  Vector3,
  ZeroFactor,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { getSoftSmokePuffTexture } from '@/art-db/materials/tinyGladeCityMaterials'
import type { GeneratedCity } from './generate'
import { cityUniforms, NEUTRAL_REALITY_TEX } from './materials'
import { CONDITION_CODE, type RealityYearState } from './realityTypes'

const FIELD_RES = 128

const MAX_FLAMES = 1200
const MAX_EMBERS = 600
const MAX_SMOKE = 650
const MAX_SCAFFOLDING = 1800
const MAX_CRANES = 280
const MAX_RUBBLE = 2200
const MAX_SCRUB = 1600
const MAX_BANNERS = 520
const MAX_BARRICADES = 480
const MAX_TENTS = 220
const MAX_QUARANTINE = 640
const MAX_INVADERS = 260

const SMOKE_PUFFS = 5
const EMBER_SPARKS = 6

export interface RealityVisualStats {
  active: boolean
  branchId: string
  year: number
  fieldNonZeroCells: number
  flames: number
  embers: number
  smokePlumes: number
  scaffolding: number
  cranes: number
  rubble: number
  scrub: number
  banners: number
  barricades: number
  tents: number
  quarantineMarkers: number
  invaders: number
}

interface InvaderPatrolTrack {
  cx: number
  cz: number
  rx: number
  rz: number
  speed: number
  phase: number
  scale: number
}

function hashU32(seed: number, salt: number): number {
  let x = (seed ^ Math.imul(salt | 0, 0x9e3779b1)) >>> 0
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0
  return (x ^ (x >>> 16)) >>> 0
}

function hashUnit(seed: number, salt: number): number {
  return hashU32(seed, salt) / 4294967296
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v
}

function nonIndexed(g: BufferGeometry): BufferGeometry {
  const out = g.index ? g.toNonIndexed() : g.clone()
  out.deleteAttribute('uv')
  if (!out.getAttribute('normal')) out.computeVertexNormals()
  return out
}

function addColorAttr(g: BufferGeometry, hex: string): BufferGeometry {
  const out = nonIndexed(g)
  const col = new Color(hex)
  const n = out.getAttribute('position').count
  const arr = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    arr[i * 3] = col.r
    arr[i * 3 + 1] = col.g
    arr[i * 3 + 2] = col.b
  }
  out.setAttribute('color', new BufferAttribute(arr, 3))
  return out
}

// --- Sculpted Tiny Glade Procedural Geometries ---------------------------------------------------

/** Crossed 3-plane vertical tapered flame bouquet (reads full 3D from any camera angle). */
function buildFlameGeometry(): BufferGeometry {
  const planes: BufferGeometry[] = []
  for (let k = 0; k < 3; k++) {
    const p = new PlaneGeometry(1.0, 1.0, 2, 4)
    p.translate(0, 0.5, 0)
    p.rotateY((k * Math.PI) / 3)
    planes.push(p)
  }
  const merged = mergeGeometries(planes, false)
  for (const p of planes) p.dispose()
  return merged
}

/** Multi-spark rising ember quad cluster. */
function buildEmberGeometry(): BufferGeometry {
  const base = new PlaneGeometry(0.24, 0.24)
  const srcPos = base.getAttribute('position').array as Float32Array
  const srcUv = base.getAttribute('uv').array as Float32Array
  const srcIdx = base.getIndex()!.array
  const vPer = srcPos.length / 3
  const iPer = srcIdx.length

  const pos = new Float32Array(vPer * EMBER_SPARKS * 3)
  const uvs = new Float32Array(vPer * EMBER_SPARKS * 2)
  const spark = new Float32Array(vPer * EMBER_SPARKS)
  const idx = new Uint16Array(iPer * EMBER_SPARKS)

  for (let s = 0; s < EMBER_SPARKS; s++) {
    pos.set(srcPos, s * vPer * 3)
    uvs.set(srcUv, s * vPer * 2)
    spark.fill(s, s * vPer, (s + 1) * vPer)
    for (let k = 0; k < iPer; k++) idx[s * iPer + k] = srcIdx[k] + s * vPer
  }
  base.dispose()
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(pos, 3))
  g.setAttribute('uv', new BufferAttribute(uvs, 2))
  g.setAttribute('aSpark', new BufferAttribute(spark, 1))
  g.setIndex(new BufferAttribute(idx, 1))
  return g
}

/** Multi-puff billowing smoke quad cluster. */
function buildSmokeClusterGeometry(): BufferGeometry {
  const base = new PlaneGeometry(1.0, 1.0)
  const srcPos = base.getAttribute('position').array as Float32Array
  const srcUv = base.getAttribute('uv').array as Float32Array
  const srcIdx = base.getIndex()!.array
  const vPer = srcPos.length / 3
  const iPer = srcIdx.length

  const pos = new Float32Array(vPer * SMOKE_PUFFS * 3)
  const uvs = new Float32Array(vPer * SMOKE_PUFFS * 2)
  const puff = new Float32Array(vPer * SMOKE_PUFFS)
  const idx = new Uint16Array(iPer * SMOKE_PUFFS)

  for (let p = 0; p < SMOKE_PUFFS; p++) {
    pos.set(srcPos, p * vPer * 3)
    uvs.set(srcUv, p * vPer * 2)
    puff.fill(p, p * vPer, (p + 1) * vPer)
    for (let k = 0; k < iPer; k++) idx[p * iPer + k] = srcIdx[k] + p * vPer
  }
  base.dispose()
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(pos, 3))
  g.setAttribute('uv', new BufferAttribute(uvs, 2))
  g.setAttribute('aPuff', new BufferAttribute(puff, 1))
  g.setIndex(new BufferAttribute(idx, 1))
  return g
}

/** Unit 1×1×1 perimeter timber scaffolding cage (skirted poles, ledgers, plank catwalks, diagonal braces). */
function buildScaffoldingGeometry(): BufferGeometry {
  const parts: BufferGeometry[] = []
  const poleR = 0.016
  const corners: [number, number][] = [
    [-0.54, -0.54],
    [0.54, -0.54],
    [0.54, 0.54],
    [-0.54, 0.54],
    [0, -0.54],
    [0, 0.54],
    [-0.54, 0],
    [0.54, 0],
  ]
  // Extend poles -0.18 below y=0 so downhill corners on Roman hills stay grounded!
  for (const [cx, cz] of corners) {
    parts.push(addColorAttr(new CylinderGeometry(poleR, poleR * 1.12, 1.24, 5).translate(cx, 0.44, cz), '#8f6943'))
  }
  // 3 horizontal timber tiers + wooden plank walkways
  const tiers = [0.32, 0.65, 0.96]
  for (const ty of tiers) {
    parts.push(addColorAttr(new BoxGeometry(1.12, 0.024, 0.07).translate(0, ty, -0.54), '#b48a5a'))
    parts.push(addColorAttr(new BoxGeometry(1.12, 0.024, 0.07).translate(0, ty, 0.54), '#b48a5a'))
    parts.push(addColorAttr(new BoxGeometry(0.07, 0.024, 1.12).translate(-0.54, ty, 0), '#a87d4f'))
    parts.push(addColorAttr(new BoxGeometry(0.07, 0.024, 1.12).translate(0.54, ty, 0), '#a87d4f'))
  }
  // Diagonal timber sway braces
  const braceA = new BoxGeometry(1.25, 0.022, 0.022).rotateZ(0.68).translate(0, 0.52, -0.55)
  const braceB = new BoxGeometry(1.25, 0.022, 0.022).rotateZ(-0.68).translate(0, 0.52, 0.55)
  parts.push(addColorAttr(braceA, '#7d5b39'), addColorAttr(braceB, '#7d5b39'))
  const merged = mergeGeometries(parts, false)
  for (const p of parts) p.dispose()
  return merged
}

/** Sculpted Roman `polyspastos` timber treadwheel crane with converging A-frame, grounded drum & connected rope. */
function buildCraneGeometry(): BufferGeometry {
  const parts: BufferGeometry[] = []
  // Timber base sill (with slight below-grade embed for slopes)
  parts.push(addColorAttr(new BoxGeometry(3.2, 0.34, 2.4).translate(0, 0.11, 0), '#7a5634'))
  // Converging A-frame inclined masts (left leans +X via -0.135 rad, right leans -X via +0.135 rad, meeting at apex (0, 9.4, 0)!)
  parts.push(addColorAttr(new BoxGeometry(0.24, 9.5, 0.24).rotateZ(-0.135).translate(-0.64, 4.78, 0), '#8f6841'))
  parts.push(addColorAttr(new BoxGeometry(0.24, 9.5, 0.24).rotateZ(0.135).translate(0.64, 4.78, 0), '#8f6841'))
  // Cross tie beam uniting A-frame
  parts.push(addColorAttr(new BoxGeometry(1.45, 0.20, 0.22).translate(0, 4.8, 0), '#7a5634'))
  // Grounded angled jib boom running from sill base through A-frame apex (0, 9.4, 0) out to jib tip (0, 12.15, 4.10)
  // Vector from (0, 0.30, -0.75) to (0, 12.15, 4.10): dy=11.85, dz=4.85, len=12.80, tilt=+0.388 rad around X
  parts.push(addColorAttr(new BoxGeometry(0.26, 12.8, 0.26).rotateX(0.388).translate(0, 6.22, 1.675), '#9c7349'))
  // Grounded twin axle stanchions supporting wooden treadwheel drum cleanly onto base sill!
  parts.push(addColorAttr(new BoxGeometry(0.16, 2.25, 0.20).translate(-0.52, 1.25, -0.70), '#7a5634'))
  parts.push(addColorAttr(new BoxGeometry(0.16, 2.25, 0.20).translate(0.52, 1.25, -0.70), '#7a5634'))
  parts.push(addColorAttr(new CylinderGeometry(0.11, 0.11, 1.25, 8).rotateZ(Math.PI / 2).translate(0, 2.0, -0.70), '#5f4328'))
  parts.push(addColorAttr(new CylinderGeometry(1.45, 1.45, 0.72, 12).rotateZ(Math.PI / 2).translate(0, 2.0, -0.70), '#a67b4d'))
  // Pulley block & taut hoist rope anchored directly at jib tip (0, 12.15, 4.10) down to cut travertine ashlar block!
  parts.push(addColorAttr(new BoxGeometry(0.32, 0.36, 0.32).translate(0, 11.98, 4.10), '#5f4328'))
  parts.push(addColorAttr(new CylinderGeometry(0.04, 0.04, 5.75, 5).translate(0, 9.10, 4.10), '#d6c3a1'))
  parts.push(addColorAttr(new BoxGeometry(1.15, 0.85, 0.95).translate(0, 6.05, 4.10), '#e7dcc5'))
  const merged = mergeGeometries(parts, false)
  for (const p of parts) p.dispose()
  return merged
}

/** Composite angular stone/brick/broken-terracotta rubble heap. */
function buildRubbleGeometry(): BufferGeometry {
  const parts: BufferGeometry[] = []
  parts.push(addColorAttr(new ConeGeometry(1.45, 0.75, 7).translate(0, 0.34, 0), '#9c9284'))
  parts.push(addColorAttr(new BoxGeometry(0.75, 0.42, 0.55).rotateY(0.4).rotateZ(0.18).translate(-0.52, 0.28, 0.32), '#b8ab96'))
  parts.push(addColorAttr(new BoxGeometry(0.62, 0.36, 0.48).rotateY(1.2).rotateX(-0.22).translate(0.48, 0.24, -0.26), '#a87d68'))
  parts.push(addColorAttr(new IcosahedronGeometry(0.38, 0).scale(1.2, 0.7, 1.0).translate(0.15, 0.54, 0.22), '#8d8476'))
  parts.push(addColorAttr(new BoxGeometry(1.15, 0.14, 0.16).rotateY(0.75).rotateZ(0.34).translate(-0.18, 0.52, -0.15), '#6b4f36'))
  const merged = mergeGeometries(parts, false)
  for (const p of parts) p.dispose()
  return merged
}

/** Multi-frond wild bramble / ruin-overgrowth scrub cluster (zero plastic icosphere blobs!). */
function buildScrubGeometry(): BufferGeometry {
  const parts: BufferGeometry[] = []
  const shades = ['#3d5424', '#4a642c', '#5e7834', '#6d843c']
  // Woody central bramble twigs + 9 radiating tapered foliage fronds
  for (let k = 0; k < 9; k++) {
    const ang = (k / 9) * Math.PI * 2 + (k % 2) * 0.18
    const tilt = 0.35 + (k % 3) * 0.22
    const r = 0.26 + (k % 3) * 0.09
    const h = 0.78 + (k % 3) * 0.24
    const frond = new ConeGeometry(r, h, 4)
      .scale(1.0, 1.0, 0.42)
      .rotateX(tilt)
      .rotateY(ang)
      .translate(Math.sin(ang) * 0.28, h * 0.42, Math.cos(ang) * 0.28)
    parts.push(addColorAttr(frond, shades[k % shades.length]))
  }
  const merged = mergeGeometries(parts, false)
  for (const p of parts) p.dispose()
  return merged
}

/** Tall banner pole + subdivided fluttering cloth pennant (stays cleanly within 1.35m crossbar!). */
function buildBannerGeometry(): BufferGeometry {
  // We pack pole + pennant into one indexed BufferGeometry with aCloth attribute (0 = wood/iron pole, 1 = cloth)
  const pole = new CylinderGeometry(0.055, 0.07, 5.4, 6).translate(0, 2.7, 0)
  const finial = new ConeGeometry(0.13, 0.34, 6).translate(0, 5.52, 0)
  const cross = new BoxGeometry(0.07, 0.07, 1.38).translate(0, 4.95, 0.67)
  const poleMerged = mergeGeometries([pole, finial, cross], false)
  pole.dispose()
  finial.dispose()
  cross.dispose()

  const cloth = new PlaneGeometry(1.26, 2.02, 6, 4)
  cloth.rotateY(Math.PI / 2)
  cloth.translate(0, 3.92, 0.69)

  const pPos = poleMerged.getAttribute('position')
  const cPos = cloth.getAttribute('position')
  const pNrm = poleMerged.getAttribute('normal')
  const cNrm = cloth.getAttribute('normal')
  const pIdx = poleMerged.getIndex()!
  const cIdx = cloth.getIndex()!

  const totalV = pPos.count + cPos.count
  const pos = new Float32Array(totalV * 3)
  const nrm = new Float32Array(totalV * 3)
  const clothMask = new Float32Array(totalV)
  const clothU = new Float32Array(totalV)

  pos.set(pPos.array as Float32Array, 0)
  nrm.set(pNrm.array as Float32Array, 0)
  pos.set(cPos.array as Float32Array, pPos.count * 3)
  nrm.set(cNrm.array as Float32Array, pPos.count * 3)

  for (let i = 0; i < cPos.count; i++) {
    const v = pPos.count + i
    clothMask[v] = 1
    clothU[v] = clamp((cPos.getZ(i) - 0.05) / 1.26, 0, 1)
  }

  const idx = new Uint16Array(pIdx.count + cIdx.count)
  idx.set(pIdx.array as Uint16Array, 0)
  for (let i = 0; i < cIdx.count; i++) idx[pIdx.count + i] = cIdx.getX(i) + pPos.count

  poleMerged.dispose()
  cloth.dispose()

  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(pos, 3))
  g.setAttribute('normal', new BufferAttribute(nrm, 3))
  g.setAttribute('aCloth', new BufferAttribute(clothMask, 1))
  g.setAttribute('aClothU', new BufferAttribute(clothU, 1))
  g.setIndex(new BufferAttribute(idx, 1))
  return g
}

/** Wooden siege chevaux-de-frise barricade (central beam + crossed sharpened stakes). */
function buildBarricadeGeometry(): BufferGeometry {
  const parts: BufferGeometry[] = []
  parts.push(addColorAttr(new CylinderGeometry(0.14, 0.14, 3.6, 6).rotateZ(Math.PI / 2).translate(0, 0.72, 0), '#6d4d31'))
  for (let k = -2; k <= 2; k++) {
    const x = k * 0.72
    parts.push(addColorAttr(new ConeGeometry(0.075, 1.95, 5).rotateX(0.68).translate(x, 0.78, 0.25), '#87623f'))
    parts.push(addColorAttr(new ConeGeometry(0.075, 1.95, 5).rotateX(-0.68).translate(x, 0.78, -0.25), '#755336'))
  }
  const merged = mergeGeometries(parts, false)
  for (const p of parts) p.dispose()
  return merged
}

/** Classical rectangular pitched Roman military `papilio` leather/canvas campaign tent. */
function buildTentGeometry(): BufferGeometry {
  const parts: BufferGeometry[] = []
  // Low vertical leather side walls + gabled end walls + twin pitched roof slopes + ridge pole
  parts.push(addColorAttr(new BoxGeometry(2.9, 0.78, 2.7).translate(0, 0.39, 0), '#7c4c3a'))
  parts.push(addColorAttr(new BoxGeometry(3.05, 0.10, 1.95).rotateX(0.66).translate(0, 1.32, 0.72), '#963b2f'))
  parts.push(addColorAttr(new BoxGeometry(3.05, 0.10, 1.95).rotateX(-0.66).translate(0, 1.32, -0.72), '#8a352a'))
  parts.push(addColorAttr(new CylinderGeometry(0.055, 0.055, 3.25, 6).rotateZ(Math.PI / 2).translate(0, 1.92, 0), '#563c27'))
  for (const sx of [-1.42, 1.42]) {
    parts.push(addColorAttr(new CylinderGeometry(0.05, 0.05, 2.02, 5).translate(sx, 1.01, 0), '#563c27'))
  }
  const merged = mergeGeometries(parts, false)
  for (const p of parts) p.dispose()
  return merged
}

/** Plague quarantine warning post + non-overlapping red-ochre X-cross + grounded 3-leg bronze fumigation brazier. */
function buildQuarantineGeometry(): BufferGeometry {
  const parts: BufferGeometry[] = []
  parts.push(addColorAttr(new BoxGeometry(0.14, 2.35, 0.14).translate(0, 1.18, 0), '#5c422c'))
  // Offset cross beams in Z (0.06 vs 0.10) to eliminate coplanar Z-fighting!
  parts.push(addColorAttr(new BoxGeometry(1.55, 0.15, 0.07).rotateZ(0.45).translate(0, 1.45, 0.06), '#a83428'))
  parts.push(addColorAttr(new BoxGeometry(1.55, 0.15, 0.07).rotateZ(-0.45).translate(0, 1.45, 0.10), '#9a2d22'))
  // Bronze tripod fumigation brazier grounded solidly on 3 angled legs (y=0.0..0.72)!
  for (let k = 0; k < 3; k++) {
    const ang = (k / 3) * Math.PI * 2 + 0.3
    const leg = new CylinderGeometry(0.032, 0.038, 0.78, 5)
      .rotateZ(Math.cos(ang) * 0.24)
      .rotateX(-Math.sin(ang) * 0.24)
      .translate(0.95 + Math.cos(ang) * 0.20, 0.38, 0.20 + Math.sin(ang) * 0.20)
    parts.push(addColorAttr(leg, '#433a33'))
  }
  parts.push(addColorAttr(new CylinderGeometry(0.42, 0.22, 0.42, 8).translate(0.95, 0.78, 0.20), '#4e443b'))
  parts.push(addColorAttr(new CylinderGeometry(0.32, 0.32, 0.12, 8).translate(0.95, 1.00, 0.20), '#ff8630'))
  const merged = mergeGeometries(parts, false)
  for (const p of parts) p.dispose()
  return merged
}

/** Low-poly armored invader warrior with articulated arms holding crimson shield & spear cleanly. */
function buildInvaderGeometry(): BufferGeometry {
  const parts: BufferGeometry[] = []
  // Legs / greaves
  parts.push(addColorAttr(new BoxGeometry(0.16, 0.78, 0.18).translate(-0.11, 0.39, 0), '#2d2a2e'))
  parts.push(addColorAttr(new BoxGeometry(0.16, 0.78, 0.18).translate(0.11, 0.39, 0), '#2d2a2e'))
  // Dark iron cuirass & crimson war cloak
  parts.push(addColorAttr(new BoxGeometry(0.48, 0.68, 0.30).translate(0, 1.12, 0), '#3b3c42'))
  parts.push(addColorAttr(new BoxGeometry(0.42, 0.72, 0.12).translate(0, 1.02, -0.19), '#8f221d'))
  // Armored left & right arms bridging shoulders solidly to spear and shield (zero floating weapons!)
  parts.push(addColorAttr(new BoxGeometry(0.14, 0.50, 0.16).rotateZ(0.18).translate(-0.29, 1.14, 0.04), '#3b3c42'))
  parts.push(addColorAttr(new BoxGeometry(0.14, 0.48, 0.16).rotateZ(-0.18).translate(0.28, 1.14, 0.06), '#3b3c42'))
  // Head + crested iron helm
  parts.push(addColorAttr(new IcosahedronGeometry(0.16, 0).translate(0, 1.62, 0), '#d6b499'))
  parts.push(addColorAttr(new CylinderGeometry(0.16, 0.20, 0.22, 7).translate(0, 1.72, 0), '#47494f'))
  parts.push(addColorAttr(new BoxGeometry(0.06, 0.20, 0.32).translate(0, 1.88, 0), '#b52821'))
  // Crimson round shield & tall spear gripped firmly by hands
  parts.push(addColorAttr(new CylinderGeometry(0.36, 0.36, 0.08, 9).rotateZ(Math.PI / 2).translate(0.33, 1.08, 0.10), '#98231e'))
  parts.push(addColorAttr(new CylinderGeometry(0.03, 0.03, 2.35, 5).translate(-0.33, 1.18, 0.08), '#5f4328'))
  parts.push(addColorAttr(new ConeGeometry(0.07, 0.28, 5).translate(-0.33, 2.46, 0.08), '#bfc4cc'))
  const merged = mergeGeometries(parts, false)
  for (const p of parts) p.dispose()
  return merged
}

// --- Custom Tiny Glade Painterly Animated Shader Materials ---------------------------------------

function createFlameMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    uniforms: {
      uTime: cityUniforms.uTime,
      uWindDir: { value: new Vector2(0.8, 0.5) },
    },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      uniform float uTime;
      uniform vec2 uWindDir;
      varying vec2 vUv;
      varying float vSeed;
      void main() {
        vUv = uv;
        vSeed = aSeed;
        vec3 p = position;
        float h = clamp(uv.y, 0.0, 1.0);
        // Taper upward into a dancing lick of flame
        float taper = mix(1.0, 0.14, pow(h, 0.85));
        p.xz *= taper;
        float sway = sin(uTime * (6.2 + fract(aSeed * 7.3) * 3.8) + aSeed * 31.4 + h * 4.5) * 0.22 * h;
        p.x += sway + uWindDir.x * 0.28 * h * h;
        p.z += cos(uTime * 5.4 + aSeed * 19.7 + h * 3.8) * 0.18 * h + uWindDir.y * 0.28 * h * h;
        p.y *= 0.88 + 0.24 * sin(uTime * 8.5 + aSeed * 43.0);
        vec4 worldPos = modelMatrix * instanceMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying float vSeed;
      float fh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float fn(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(fh(i), fh(i + vec2(1.0, 0.0)), f.x), mix(fh(i + vec2(0.0, 1.0)), fh(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        float x = abs(vUv.x - 0.5) * 2.0;
        float y = vUv.y;
        float turb = fn(vec2(vUv.x * 4.0 + vSeed * 13.0, y * 5.2 - uTime * 3.8));
        float shape = (1.0 - smoothstep(0.15, 0.92 - y * 0.45, x + (turb - 0.5) * 0.32)) * smoothstep(0.0, 0.12, y) * (1.0 - smoothstep(0.58, 1.0, y + (0.5 - turb) * 0.25));
        if (shape < 0.04) discard;
        vec3 core = vec3(1.0, 0.92, 0.52);
        vec3 mid = vec3(1.0, 0.46, 0.08);
        vec3 tip = vec3(0.76, 0.14, 0.02);
        vec3 col = mix(core, mid, smoothstep(0.08, 0.52, y + x * 0.35));
        col = mix(col, tip, smoothstep(0.45, 0.92, y));
        gl_FragColor = vec4(col * 1.15, shape * 0.85);
      }
    `,
  })
}

function createEmberMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uTime: cityUniforms.uTime,
      uWindDir: { value: new Vector2(0.8, 0.5) },
    },
    vertexShader: /* glsl */ `
      attribute float aSpark;
      attribute float aSeed;
      uniform float uTime;
      uniform vec2 uWindDir;
      varying vec2 vUv;
      varying float vAlpha;
      void main() {
        vUv = uv;
        vec3 ip = vec3(instanceMatrix[3]);
        float s = fract(aSeed + aSpark * 0.6180339);
        float t = fract(uTime * (0.28 + s * 0.24) + s + aSpark / ${EMBER_SPARKS}.0);
        vec3 drift = vec3(
          uWindDir.x * t * (6.0 + s * 7.0) + sin(t * 9.0 + s * 20.0) * 1.4,
          t * (12.0 + s * 10.0),
          uWindDir.y * t * (6.0 + s * 7.0) + cos(t * 7.5 + s * 17.0) * 1.4
        );
        vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        float sz = (0.7 + s * 0.9) * (1.0 - t * 0.6);
        vec3 worldPos = ip + drift + camRight * (position.x * sz) + camUp * (position.y * sz);
        vAlpha = smoothstep(0.0, 0.12, t) * (1.0 - smoothstep(0.55, 1.0, t));
        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying float vAlpha;
      void main() {
        vec2 d = (vUv - 0.5) * 2.0;
        float r2 = dot(d, d);
        if (r2 >= 1.0) discard;
        float g = pow(1.0 - r2, 1.8);
        gl_FragColor = vec4(1.0, 0.58, 0.14, g * vAlpha * 0.92);
      }
    `,
  })
}

function createCrisisSmokeMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: CustomBlending,
    blendSrc: SrcAlphaFactor,
    blendDst: OneMinusSrcAlphaFactor,
    blendSrcAlpha: OneFactor,
    blendDstAlpha: ZeroFactor,
    uniforms: {
      uTime: cityUniforms.uTime,
      uNight: cityUniforms.uNight,
      uPuffMap: { value: getSoftSmokePuffTexture() },
      uWindDir: { value: new Vector2(0.8, 0.5) },
    },
    vertexShader: /* glsl */ `
      attribute float aPuff;
      attribute vec3 aSmokeColor;
      attribute vec2 aSmokeSize;
      uniform float uTime;
      uniform vec2 uWindDir;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vFade;
      void main() {
        vUv = uv;
        vColor = aSmokeColor;
        vec3 ip = vec3(instanceMatrix[3]);
        float seed = fract(sin(dot(ip.xz, vec2(12.9898, 78.233))) * 43758.5453);
        float ps = fract(seed + aPuff * 0.6180339);
        float t = fract(uTime * (0.042 + seed * 0.025) + aPuff / ${SMOKE_PUFFS}.0 + seed);
        float riseH = aSmokeSize.x;
        float baseR = aSmokeSize.y;
        float sx = baseR * (0.65 + t * 2.4) * (0.75 + ps * 0.45);
        float sy = sx * (1.05 + ps * 0.25);
        float roll = (ps - 0.5) * 2.0 + t * (seed > 0.5 ? 0.65 : -0.65);
        float cr = cos(roll), sr = sin(roll);
        vec2 q = vec2(position.x * cr - position.y * sr, position.x * sr + position.y * cr);
        vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 drift = vec3(
          uWindDir.x * t * t * riseH * 0.48 + sin(t * 4.5 + ps * 6.28) * 1.4,
          t * riseH,
          uWindDir.y * t * t * riseH * 0.48 + cos(t * 3.8 + ps * 6.28) * 1.2
        );
        vec3 worldPos = ip + drift + camRight * (q.x * sx) + camUp * (q.y * sy);
        float distFade = 1.0 - smoothstep(1400.0, 2600.0, distance(ip.xz, cameraPosition.xz));
        vFade = smoothstep(0.0, 0.14, t) * (1.0 - smoothstep(0.48, 0.96, t)) * distFade;
        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uPuffMap;
      uniform float uNight;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vFade;
      void main() {
        vec2 d = (vUv - 0.5) * 2.0;
        float r2 = dot(d, d);
        if (r2 >= 1.0) discard;
        float radial = pow(max(0.0, 1.0 - r2), 1.55);
        float texA = texture2D(uPuffMap, vUv).a;
        float alpha = texA * radial * vFade * mix(0.42, 0.22, uNight);
        if (alpha < 0.006) discard;
        vec3 col = mix(vColor, vColor * vec3(0.45, 0.48, 0.58), uNight * 0.65);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  })
}

function createBannerMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    side: DoubleSide,
    uniforms: {
      uTime: cityUniforms.uTime,
      uSunDir: cityUniforms.uSunDir,
      uNight: cityUniforms.uNight,
    },
    vertexShader: /* glsl */ `
      attribute float aCloth;
      attribute float aClothU;
      attribute vec3 aBannerColor;
      uniform float uTime;
      varying vec3 vColor;
      varying vec3 vWorldN;
      varying float vCloth;
      void main() {
        vColor = aBannerColor;
        vCloth = aCloth;
        vec3 p = position;
        if (aCloth > 0.5) {
          vec3 ip = vec3(instanceMatrix[3]);
          float phase = ip.x * 0.13 + ip.z * 0.11;
          float wave = sin(uTime * 4.8 + phase + aClothU * 5.2) * 0.24 * aClothU;
          float wave2 = cos(uTime * 3.1 + phase * 1.7 + aClothU * 3.0) * 0.10 * aClothU;
          p.x += wave + wave2;
          p.y -= aClothU * aClothU * 0.14;
        }
        vec4 worldPos = modelMatrix * instanceMatrix * vec4(p, 1.0);
        vWorldN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform float uNight;
      varying vec3 vColor;
      varying vec3 vWorldN;
      varying float vCloth;
      void main() {
        vec3 baseCol = vCloth > 0.5 ? vColor : vec3(0.32, 0.24, 0.17);
        float ndl = 0.58 + 0.42 * max(0.0, dot(normalize(vWorldN), normalize(uSunDir)));
        vec3 col = baseCol * ndl * mix(1.0, 0.38, uNight);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
}

// --- Main 3D Reality Visual Layer ----------------------------------------------------------------

export class RealityVisualLayer {
  readonly group = new Group()

  private readonly fieldDataA = new Uint8Array(FIELD_RES * FIELD_RES * 4)
  private readonly fieldDataB = new Uint8Array(FIELD_RES * FIELD_RES * 4)
  readonly fieldTexA: DataTexture
  readonly fieldTexB: DataTexture

  private flamesMesh: InstancedMesh
  private embersMesh: InstancedMesh
  private smokeMesh: InstancedMesh
  private scaffoldingMesh: InstancedMesh
  private cranesMesh: InstancedMesh
  private rubbleMesh: InstancedMesh
  private scrubMesh: InstancedMesh
  private bannersMesh: InstancedMesh
  private barricadesMesh: InstancedMesh
  private tentsMesh: InstancedMesh
  private quarantineMesh: InstancedMesh
  private invadersMesh: InstancedMesh

  private flameMat: ShaderMaterial
  private emberMat: ShaderMaterial
  private smokeMat: ShaderMaterial
  private bannerMat: ShaderMaterial
  private matteMat: MeshStandardMaterial
  private rubbleMat: MeshStandardMaterial

  private invaderTracks: InvaderPatrolTrack[] = []
  private animClock = 0
  private active = false

  private stats: RealityVisualStats = {
    active: false,
    branchId: 'baseline',
    year: 0,
    fieldNonZeroCells: 0,
    flames: 0,
    embers: 0,
    smokePlumes: 0,
    scaffolding: 0,
    cranes: 0,
    rubble: 0,
    scrub: 0,
    banners: 0,
    barricades: 0,
    tents: 0,
    quarantineMarkers: 0,
    invaders: 0,
  }

  private readonly dummyMat = new Matrix4()
  private readonly dummyPos = new Vector3()
  private readonly dummyQuat = new Quaternion()
  private readonly dummyScale = new Vector3()
  private readonly upAxis = new Vector3(0, 1, 0)

  constructor(
    private readonly city: GeneratedCity,
    private readonly heightAt: (x: number, z: number) => number,
  ) {
    this.group.name = 'Reality_Counterfactual_3D_Layer'
    this.group.visible = false

    this.fieldTexA = new DataTexture(this.fieldDataA, FIELD_RES, FIELD_RES, RGBAFormat, UnsignedByteType)
    this.fieldTexA.minFilter = LinearFilter
    this.fieldTexA.magFilter = LinearFilter
    this.fieldTexA.generateMipmaps = false
    this.fieldTexA.needsUpdate = true

    this.fieldTexB = new DataTexture(this.fieldDataB, FIELD_RES, FIELD_RES, RGBAFormat, UnsignedByteType)
    this.fieldTexB.minFilter = LinearFilter
    this.fieldTexB.magFilter = LinearFilter
    this.fieldTexB.generateMipmaps = false
    this.fieldTexB.needsUpdate = true

    this.matteMat = new MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      roughness: 0.9,
      metalness: 0.04,
    })
    this.rubbleMat = new MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      roughness: 0.94,
      metalness: 0.0,
    })

    // 1. Flames
    const flameGeo = buildFlameGeometry()
    flameGeo.setAttribute('aSeed', new InstancedBufferAttribute(new Float32Array(MAX_FLAMES), 1))
    this.flameMat = createFlameMaterial()
    this.flamesMesh = new InstancedMesh(flameGeo, this.flameMat, MAX_FLAMES)
    this.flamesMesh.count = 0
    this.flamesMesh.frustumCulled = false
    this.flamesMesh.renderOrder = 4

    // 2. Embers
    const emberGeo = buildEmberGeometry()
    emberGeo.setAttribute('aSeed', new InstancedBufferAttribute(new Float32Array(MAX_EMBERS), 1))
    this.emberMat = createEmberMaterial()
    this.embersMesh = new InstancedMesh(emberGeo, this.emberMat, MAX_EMBERS)
    this.embersMesh.count = 0
    this.embersMesh.frustumCulled = false
    this.embersMesh.renderOrder = 5

    // 3. Crisis / Conflagration / Plague Smoke Plumes
    const smokeGeo = buildSmokeClusterGeometry()
    smokeGeo.setAttribute('aSmokeColor', new InstancedBufferAttribute(new Float32Array(MAX_SMOKE * 3), 3))
    smokeGeo.setAttribute('aSmokeSize', new InstancedBufferAttribute(new Float32Array(MAX_SMOKE * 2), 2))
    this.smokeMat = createCrisisSmokeMaterial()
    this.smokeMesh = new InstancedMesh(smokeGeo, this.smokeMat, MAX_SMOKE)
    this.smokeMesh.count = 0
    this.smokeMesh.frustumCulled = false
    this.smokeMesh.renderOrder = 3

    // 4. Construction Scaffolding
    this.scaffoldingMesh = new InstancedMesh(buildScaffoldingGeometry(), this.matteMat, MAX_SCAFFOLDING)
    this.scaffoldingMesh.count = 0
    this.scaffoldingMesh.castShadow = true
    this.scaffoldingMesh.receiveShadow = true
    this.scaffoldingMesh.frustumCulled = false

    // 5. Construction Cranes
    this.cranesMesh = new InstancedMesh(buildCraneGeometry(), this.matteMat, MAX_CRANES)
    this.cranesMesh.count = 0
    this.cranesMesh.castShadow = true
    this.cranesMesh.receiveShadow = true
    this.cranesMesh.frustumCulled = false

    // 6. Rubble Mounds (per-instance colorable for burned charcoal vs weathered limestone)
    this.rubbleMesh = new InstancedMesh(buildRubbleGeometry(), this.rubbleMat, MAX_RUBBLE)
    this.rubbleMesh.count = 0
    this.rubbleMesh.receiveShadow = true
    this.rubbleMesh.frustumCulled = false

    // 7. Ruin Overgrowth Scrub
    this.scrubMesh = new InstancedMesh(buildScrubGeometry(), this.matteMat, MAX_SCRUB)
    this.scrubMesh.count = 0
    this.scrubMesh.frustumCulled = false

    // 8. Wind-Animated War & Prosperity Banners
    const bannerGeo = buildBannerGeometry()
    bannerGeo.setAttribute('aBannerColor', new InstancedBufferAttribute(new Float32Array(MAX_BANNERS * 3), 3))
    this.bannerMat = createBannerMaterial()
    this.bannersMesh = new InstancedMesh(bannerGeo, this.bannerMat, MAX_BANNERS)
    this.bannersMesh.count = 0
    this.bannersMesh.frustumCulled = false

    // 9. Siege Barricades, Siege Tents, Quarantine Markers
    this.barricadesMesh = new InstancedMesh(buildBarricadeGeometry(), this.matteMat, MAX_BARRICADES)
    this.barricadesMesh.count = 0
    this.barricadesMesh.castShadow = true
    this.barricadesMesh.frustumCulled = false

    this.tentsMesh = new InstancedMesh(buildTentGeometry(), this.matteMat, MAX_TENTS)
    this.tentsMesh.count = 0
    this.tentsMesh.castShadow = true
    this.tentsMesh.receiveShadow = true
    this.tentsMesh.frustumCulled = false

    this.quarantineMesh = new InstancedMesh(buildQuarantineGeometry(), this.matteMat, MAX_QUARANTINE)
    this.quarantineMesh.count = 0
    this.quarantineMesh.frustumCulled = false

    // 10. Patrolling Invader Warriors
    this.invadersMesh = new InstancedMesh(buildInvaderGeometry(), this.matteMat, MAX_INVADERS)
    this.invadersMesh.count = 0
    this.invadersMesh.castShadow = true
    this.invadersMesh.frustumCulled = false

    this.group.add(
      this.scaffoldingMesh,
      this.cranesMesh,
      this.rubbleMesh,
      this.scrubMesh,
      this.barricadesMesh,
      this.tentsMesh,
      this.quarantineMesh,
      this.bannersMesh,
      this.invadersMesh,
      this.smokeMesh,
      this.flamesMesh,
      this.embersMesh,
    )
  }

  getStats(): RealityVisualStats {
    return { ...this.stats }
  }

  /** Synchronize GPU world-space field textures and all 3D procedural overlay meshes for `state`. */
  applyState(state: RealityYearState | null) {
    if (!state || state.isBaseline) {
      this.clearToBaseline(state?.year ?? 0)
      return
    }

    this.active = true
    this.group.visible = true

    const extent = Math.max(400, this.city.extent)
    const windRad = state.atmosphereMod.windBearingRad
    const wx = Math.sin(windRad)
    const wz = -Math.cos(windRad)
    ;(this.flameMat.uniforms['uWindDir'].value as Vector2).set(wx, wz)
    ;(this.emberMat.uniforms['uWindDir'].value as Vector2).set(wx, wz)
    ;(this.smokeMat.uniforms['uWindDir'].value as Vector2).set(wx, wz)

    // 1. Rasterize dual 128×128 GPU spatial field textures
    const nonZeroCells = this.rasterizeFieldTextures(state, extent)
    cityUniforms.uRealityActive.value = 1
    cityUniforms.uRealityBounds.value.set(
      extent,
      1 / (2 * extent),
      state.atmosphereMod.smokeHaze,
      state.atmosphereMod.fireGlow,
    )
    cityUniforms.uRealityTexA.value = this.fieldTexA
    cityUniforms.uRealityTexB.value = this.fieldTexB

    // 2. Populate 3D procedural instanced overlays across lots, sites, and invasion fronts
    this.populateOverlays(state, nonZeroCells)
  }

  private clearToBaseline(year: number) {
    this.active = false
    this.group.visible = false
    this.fieldDataA.fill(0)
    this.fieldDataB.fill(0)
    this.fieldTexA.needsUpdate = true
    this.fieldTexB.needsUpdate = true
    cityUniforms.uRealityActive.value = 0
    cityUniforms.uRealityBounds.value.set(Math.max(400, this.city.extent), 1 / (2 * Math.max(400, this.city.extent)), 0, 0)
    cityUniforms.uRealityTexA.value = NEUTRAL_REALITY_TEX
    cityUniforms.uRealityTexB.value = NEUTRAL_REALITY_TEX

    this.flamesMesh.count = 0
    this.embersMesh.count = 0
    this.smokeMesh.count = 0
    this.scaffoldingMesh.count = 0
    this.cranesMesh.count = 0
    this.rubbleMesh.count = 0
    this.scrubMesh.count = 0
    this.bannersMesh.count = 0
    this.barricadesMesh.count = 0
    this.tentsMesh.count = 0
    this.quarantineMesh.count = 0
    this.invadersMesh.count = 0
    this.invaderTracks = []

    this.stats = {
      active: false,
      branchId: 'baseline',
      year,
      fieldNonZeroCells: 0,
      flames: 0,
      embers: 0,
      smokePlumes: 0,
      scaffolding: 0,
      cranes: 0,
      rubble: 0,
      scrub: 0,
      banners: 0,
      barricades: 0,
      tents: 0,
      quarantineMarkers: 0,
      invaders: 0,
    }
  }

  private rasterizeFieldTextures(state: RealityYearState, extent: number): number {
    const n = FIELD_RES
    const accA = new Float32Array(n * n * 4)
    const accB = new Float32Array(n * n * 4)
    const weight = new Float32Array(n * n)
    const inv2E = 1 / (2 * extent)

    const splat = (
      x: number,
      z: number,
      burn: number,
      ruin: number,
      disrepair: number,
      construct: number,
      invaded: number,
      plague: number,
      prosper: number,
      radiusCells: number,
    ) => {
      const fx = (x + extent) * inv2E * (n - 1)
      const fz = (z + extent) * inv2E * (n - 1)
      const cx = Math.round(fx)
      const cz = Math.round(fz)
      if (cx < -radiusCells || cx >= n + radiusCells || cz < -radiusCells || cz >= n + radiusCells) return
      for (let dz = -radiusCells; dz <= radiusCells; dz++) {
        const iz = cz + dz
        if (iz < 0 || iz >= n) continue
        for (let dx = -radiusCells; dx <= radiusCells; dx++) {
          const ix = cx + dx
          if (ix < 0 || ix >= n) continue
          const d = Math.hypot(dx, dz)
          if (d > radiusCells + 0.35) continue
          const w = 1 - d / (radiusCells + 0.65)
          const idx = iz * n + ix
          const o = idx * 4
          weight[idx] += w
          accA[o] = Math.max(accA[o], burn * w)
          accA[o + 1] = Math.max(accA[o + 1], ruin * w)
          accA[o + 2] = Math.max(accA[o + 2], disrepair * w)
          accA[o + 3] = Math.max(accA[o + 3], construct * w)
          accB[o] = Math.max(accB[o], invaded * w)
          accB[o + 1] = Math.max(accB[o + 1], plague * w)
          accB[o + 2] = Math.max(accB[o + 2], prosper * w)
        }
      }
    }

    const L = this.city.lots.f
    const b = state.lotBuffers
    const yr = state.year
    for (let i = 0; i < b.count; i++) {
      if (yr < L[i * 8 + 5] || yr >= L[i * 8 + 6]) continue
      const burn = b.fireIntensity[i]
      const ruin = Math.max(b.scorch[i], b.integrity[i] < 0.45 ? (0.45 - b.integrity[i]) * 2.1 : 0)
      const disrepair = b.disrepair[i]
      const construct = b.constructionProgress[i] > 0.02 && b.constructionProgress[i] < 0.99 ? 1 - b.constructionProgress[i] * 0.45 : 0
      const invaded = b.invasionIntensity[i]
      const plague = b.plagueIntensity[i]
      const prosper = b.prosperity[i]
      if (burn + ruin + disrepair + construct + invaded + plague + prosper < 0.04) continue
      splat(L[i * 8], L[i * 8 + 1], burn, ruin, disrepair, construct, invaded, plague, prosper, 1)
    }

    for (const sState of state.siteStates.values()) {
      if (!sState.changedSinceBaseline) continue
      const st = this.city.sites[sState.siteIndex]
      const ruin = Math.max(sState.scorch, sState.integrity < 0.45 ? (0.45 - sState.integrity) * 2.1 : 0)
      const construct = sState.condition === 'under_construction' ? 0.85 : 0
      splat(
        st.x,
        st.z,
        sState.fireIntensity,
        ruin,
        sState.disrepair,
        construct,
        sState.invasionIntensity,
        sState.plagueIntensity,
        sState.prosperity,
        2,
      )
    }

    let nonZero = 0
    for (let i = 0; i < n * n; i++) {
      const o = i * 4
      const a0 = clamp(Math.round(accA[o] * 255), 0, 255)
      const a1 = clamp(Math.round(accA[o + 1] * 255), 0, 255)
      const a2 = clamp(Math.round(accA[o + 2] * 255), 0, 255)
      const a3 = clamp(Math.round(accA[o + 3] * 255), 0, 255)
      const b0 = clamp(Math.round(accB[o] * 255), 0, 255)
      const b1 = clamp(Math.round(accB[o + 1] * 255), 0, 255)
      const b2 = clamp(Math.round(accB[o + 2] * 255), 0, 255)
      this.fieldDataA[o] = a0
      this.fieldDataA[o + 1] = a1
      this.fieldDataA[o + 2] = a2
      this.fieldDataA[o + 3] = a3
      this.fieldDataB[o] = b0
      this.fieldDataB[o + 1] = b1
      this.fieldDataB[o + 2] = b2
      this.fieldDataB[o + 3] = weight[i] > 0 ? 255 : 0
      if ((a0 | a1 | a2 | a3 | b0 | b1 | b2) !== 0) nonZero++
    }
    this.fieldTexA.needsUpdate = true
    this.fieldTexB.needsUpdate = true
    return nonZero
  }

  private populateOverlays(state: RealityYearState, nonZeroCells: number) {
    const L = this.city.lots.f
    const b = state.lotBuffers
    const yr = state.year
    const seed = hashU32(state.branch.seed, yr * 73 + 9)

    const flameSeeds = (this.flamesMesh.geometry.getAttribute('aSeed') as InstancedBufferAttribute).array as Float32Array
    const emberSeeds = (this.embersMesh.geometry.getAttribute('aSeed') as InstancedBufferAttribute).array as Float32Array
    const smokeColors = (this.smokeMesh.geometry.getAttribute('aSmokeColor') as InstancedBufferAttribute).array as Float32Array
    const smokeSizes = (this.smokeMesh.geometry.getAttribute('aSmokeSize') as InstancedBufferAttribute).array as Float32Array
    const bannerColors = (this.bannersMesh.geometry.getAttribute('aBannerColor') as InstancedBufferAttribute).array as Float32Array

    let nFlames = 0
    let nEmbers = 0
    let nSmoke = 0
    let nScaffold = 0
    let nCranes = 0
    let nRubble = 0
    let nScrub = 0
    let nBanners = 0
    let nBarricades = 0
    let nTents = 0
    let nQuarantine = 0
    this.invaderTracks = []

    const pushMatrix = (
      mesh: InstancedMesh,
      slot: number,
      x: number,
      y: number,
      z: number,
      rotY: number,
      sx: number,
      sy: number,
      sz: number,
    ) => {
      this.dummyPos.set(x, y, z)
      this.dummyQuat.setFromAxisAngle(this.upAxis, rotY)
      this.dummyScale.set(sx, sy, sz)
      this.dummyMat.compose(this.dummyPos, this.dummyQuat, this.dummyScale)
      mesh.setMatrixAt(slot, this.dummyMat)
    }

    const pushSmoke = (x: number, y: number, z: number, r: number, g: number, bl: number, height: number, width: number) => {
      if (nSmoke >= MAX_SMOKE) return
      const s = nSmoke++
      pushMatrix(this.smokeMesh, s, x, y, z, 0, 1, 1, 1)
      smokeColors[s * 3] = r
      smokeColors[s * 3 + 1] = g
      smokeColors[s * 3 + 2] = bl
      smokeSizes[s * 2] = height
      smokeSizes[s * 2 + 1] = width
    }

    const pushBanner = (x: number, y: number, z: number, rotY: number, scale: number, r: number, g: number, bl: number) => {
      if (nBanners >= MAX_BANNERS) return
      const s = nBanners++
      pushMatrix(this.bannersMesh, s, x, y, z, rotY, scale, scale, scale)
      bannerColors[s * 3] = r
      bannerColors[s * 3 + 1] = g
      bannerColors[s * 3 + 2] = bl
    }

    const colCharred = new Color('#292422')
    const colLimestone = new Color('#b4aa97')

    // Deterministically thin dense categories so visual density spans the whole affected footprint
    const counts = state.metrics.buildingCounts
    const burnStride = Math.max(1, Math.ceil(counts.burning / (MAX_FLAMES * 0.48)))
    const constructStride = Math.max(1, Math.ceil(counts.under_construction / (MAX_SCAFFOLDING * 0.85)))
    const ruinStride = Math.max(1, Math.ceil((counts.ruined + counts.disrepair) / (MAX_RUBBLE * 0.82)))
    const invadedStride = Math.max(1, Math.ceil(counts.invaded / 320))
    const plagueStride = Math.max(1, Math.ceil(counts.quarantined / (MAX_QUARANTINE * 0.85)))
    const flourishStride = Math.max(1, Math.ceil(counts.flourishing / 220))

    let seenBurn = 0
    let seenConstruct = 0
    let seenRuin = 0
    let seenInvaded = 0
    let seenPlague = 0
    let seenFlourish = 0
    let keptBurn = 0
    let keptConstruct = 0
    let keptRuin = 0
    let keptInvaded = 0
    let keptPlague = 0

    // A. Lot-level 3D visual states
    for (let i = 0; i < b.count; i++) {
      if (yr < L[i * 8 + 5] || yr >= L[i * 8 + 6]) continue
      const cond = b.condition[i]
      if (cond === CONDITION_CODE.intact) continue

      const x = L[i * 8]
      const z = L[i * 8 + 1]
      const rot = L[i * 8 + 2]
      const w = Math.max(4, L[i * 8 + 3])
      const d = Math.max(4, L[i * 8 + 4])
      const floors = Math.max(1, L[i * 8 + 7] || 1)
      const h = floors * 3.2 + 2.4
      const gy = this.heightAt(x, z)
      const u1 = hashUnit(seed, i * 17 + 1)
      const u2 = hashUnit(seed, i * 31 + 5)

      if (cond === CONDITION_CODE.burning) {
        if (seenBurn++ % burnStride !== 0) continue
        const kb = keptBurn++
        const intensity = clamp(b.fireIntensity[i], 0.35, 1.0)
        // 1-2 overlapping 3D flame tongues bursting from roof & upper eaves
        const tongues = intensity > 0.68 ? 2 : 1
        for (let t = 0; t < tongues && nFlames < MAX_FLAMES; t++) {
          const ox = (t === 0 ? 0 : (u1 - 0.5) * w * 0.45)
          const oz = (t === 0 ? 0 : (u2 - 0.5) * d * 0.45)
          const fw = Math.min(w, d) * (0.45 + 0.35 * intensity)
          const fh = (3.4 + 4.8 * intensity) * (0.85 + 0.3 * u1)
          const slot = nFlames++
          pushMatrix(this.flamesMesh, slot, x + ox, gy + h * (0.68 + 0.16 * t), z + oz, rot + t * 0.9, fw, fh, fw)
          flameSeeds[slot] = u1 + t * 0.37
        }
        if (nEmbers < MAX_EMBERS && kb % 2 === 0) {
          const slot = nEmbers++
          pushMatrix(this.embersMesh, slot, x, gy + h * 0.85, z, 0, 1, 1, 1)
          emberSeeds[slot] = u2
        }
        if (kb % 2 === 0) {
          pushSmoke(x, gy + h * 0.95, z, 0.14, 0.12, 0.11, 28 + 24 * intensity, 4.2 + 3.4 * intensity)
        }
      } else if (cond === CONDITION_CODE.under_construction) {
        if (seenConstruct++ % constructStride !== 0) continue
        const kc = keptConstruct++
        const prog = clamp(b.constructionProgress[i], 0.2, 0.95)
        if (nScaffold < MAX_SCAFFOLDING) {
          const slot = nScaffold++
          pushMatrix(this.scaffoldingMesh, slot, x, gy, z, rot, w * 1.06, Math.max(3.6, h * (0.45 + prog * 0.55)), d * 1.06)
        }
        // Major rising buildings get a Roman treadwheel crane perched alongside!
        if (nCranes < MAX_CRANES && (floors >= 3 || kc % 7 === 0)) {
          const off = Math.max(w, d) * 0.52 + 1.4
          const cx = x + Math.cos(rot) * off
          const cz = z + Math.sin(rot) * off
          const slot = nCranes++
          pushMatrix(this.cranesMesh, slot, cx, this.heightAt(cx, cz), cz, rot + Math.PI * 0.5, 0.78 + u1 * 0.32, 0.82 + u2 * 0.35, 0.78 + u1 * 0.32)
        }
      } else if (cond === CONDITION_CODE.ruined || cond === CONDITION_CODE.disrepair) {
        if (seenRuin++ % ruinStride !== 0) continue
        const kr = keptRuin++
        const isRuined = cond === CONDITION_CODE.ruined
        const isCharred = b.scorch[i] > 0.38
        if (nRubble < MAX_RUBBLE) {
          const off = Math.min(w, d) * 0.42
          const rx = x + Math.cos(rot + u1 * 6.28) * off
          const rz = z + Math.sin(rot + u1 * 6.28) * off
          const sc = (isRuined ? 1.25 : 0.82) * (0.75 + u2 * 0.55)
          const slot = nRubble++
          pushMatrix(this.rubbleMesh, slot, rx, this.heightAt(rx, rz), rz, u1 * Math.PI * 2, sc, sc * (isRuined ? 1.15 : 0.85), sc)
          this.rubbleMesh.setColorAt(slot, isCharred ? colCharred : colLimestone)
        }
        if (nScrub < MAX_SCRUB && (isRuined || b.disrepair[i] > 0.48)) {
          const sx = x + (u2 - 0.5) * w * 0.72
          const sz = z + (u1 - 0.5) * d * 0.72
          const sc = 0.85 + u1 * 0.95
          const slot = nScrub++
          pushMatrix(this.scrubMesh, slot, sx, this.heightAt(sx, sz), sz, u2 * Math.PI * 2, sc, sc, sc)
        }
        if (isCharred && isRuined && kr % 8 === 0) {
          pushSmoke(x, gy + 2.4, z, 0.24, 0.22, 0.21, 14, 2.4)
        }
      } else if (cond === CONDITION_CODE.invaded) {
        if (seenInvaded++ % invadedStride !== 0) continue
        const ki = keptInvaded++
        const off = Math.max(w, d) * 0.52 + 1.2
        const bx = x + Math.cos(rot) * off
        const bz = z + Math.sin(rot) * off
        const bgy = this.heightAt(bx, bz)
        if (ki % 2 === 0) {
          // Crimson-obsidian enemy war standard offset cleanly +2.2m laterally from the barricade (zero skewering!)
          const fx = bx - Math.sin(rot) * 2.2
          const fz = bz + Math.cos(rot) * 2.2
          pushBanner(fx, this.heightAt(fx, fz), fz, rot, 0.95 + u1 * 0.28, 0.72, 0.10, 0.08)
        }
        if (nBarricades < MAX_BARRICADES) {
          const slot = nBarricades++
          pushMatrix(this.barricadesMesh, slot, bx, bgy, bz, rot + Math.PI * 0.5, 0.9 + u2 * 0.35, 1.0, 1.0)
        }
        if (nTents < MAX_TENTS && ki % 6 === 0) {
          const tx = x - Math.cos(rot) * (off + 1.8)
          const tz = z - Math.sin(rot) * (off + 1.8)
          const slot = nTents++
          pushMatrix(this.tentsMesh, slot, tx, this.heightAt(tx, tz), tz, u1 * Math.PI * 2, 0.92 + u2 * 0.25, 0.95, 0.92 + u2 * 0.25)
          pushSmoke(tx + 1.6, this.heightAt(tx, tz) + 0.8, tz + 1.2, 0.34, 0.28, 0.24, 12, 1.9)
        }
        if (this.invaderTracks.length < MAX_INVADERS && ki % 2 === 0) {
          this.invaderTracks.push({
            cx: bx,
            cz: bz,
            rx: 2.8 + u1 * 4.5,
            rz: 2.2 + u2 * 4.2,
            speed: (0.42 + u1 * 0.35) * (ki % 4 === 0 ? 1 : -1),
            phase: u2 * Math.PI * 2,
            scale: 0.96 + u1 * 0.10,
          })
        }
      } else if (cond === CONDITION_CODE.quarantined) {
        if (seenPlague++ % plagueStride !== 0) continue
        const kp = keptPlague++
        const off = Math.min(w, d) * 0.5 + 1.1
        const qx = x + Math.cos(rot) * off
        const qz = z + Math.sin(rot) * off
        const qgy = this.heightAt(qx, qz)
        const qs = 0.95 + u1 * 0.2
        if (nQuarantine < MAX_QUARANTINE) {
          const slot = nQuarantine++
          pushMatrix(this.quarantineMesh, slot, qx, qgy, qz, rot, qs, qs, qs)
        }
        // Pale sulfur-herb fumigation brazier smoke aligned exactly with rotated brazier anchor (0.95, 0.20)!
        if (kp % 4 === 0) {
          const cs = Math.cos(rot), sn = Math.sin(rot)
          const smx = qx + (0.95 * cs + 0.20 * sn) * qs
          const smz = qz + (-0.95 * sn + 0.20 * cs) * qs
          pushSmoke(smx, qgy + 1.04 * qs, smz, 0.76, 0.77, 0.62, 11 + u2 * 5, 1.85)
        }
      } else if (cond === CONDITION_CODE.flourishing) {
        if (seenFlourish++ % flourishStride !== 0) continue
        // Festive gilded gold/tyrian civic standards celebrating prosperity / infinite treasury!
        const off = Math.min(w, d) * 0.5 + 1.0
        const px = x + Math.cos(rot) * off
        const pz = z + Math.sin(rot) * off
        const isGold = u1 > 0.42
        pushBanner(
          px,
          this.heightAt(px, pz),
          pz,
          rot,
          0.88 + u2 * 0.25,
          isGold ? 0.92 : 0.66,
          isGold ? 0.72 : 0.18,
          isGold ? 0.22 : 0.34,
        )
      }
    }

    // B. Monument / Landmark-level 3D visual states (extra heroic flames, cranes, war banners!)
    for (const sState of state.siteStates.values()) {
      if (!sState.changedSinceBaseline) continue
      const st = this.city.sites[sState.siteIndex]
      const gy = this.heightAt(st.x, st.z)
      const mh = Math.max(7, st.H)

      if (sState.condition === 'burning') {
        for (let k = 0; k < 3 && nFlames < MAX_FLAMES; k++) {
          const ang = (k / 3) * Math.PI * 2 + st.rot
          const fx = st.x + Math.cos(ang) * Math.min(12, st.L * 0.26)
          const fz = st.z + Math.sin(ang) * Math.min(12, st.W * 0.26)
          const slot = nFlames++
          pushMatrix(this.flamesMesh, slot, fx, gy + mh * 0.65, fz, ang, 6.5, 9.5, 6.5)
          flameSeeds[slot] = hashUnit(seed, 9000 + sState.siteIndex * 7 + k)
        }
        pushSmoke(st.x, gy + mh * 0.92, st.z, 0.11, 0.10, 0.09, 48, 7.5)
      } else if (sState.condition === 'under_construction') {
        if (nCranes < MAX_CRANES) {
          const slot = nCranes++
          pushMatrix(this.cranesMesh, slot, st.x + st.L * 0.36, gy, st.z, st.rot, 1.35, 1.45, 1.35)
        }
        if (nScaffold < MAX_SCAFFOLDING) {
          const slot = nScaffold++
          // Clamp monument scaffolding spans so timber poles never bloat into giant trunks
          pushMatrix(this.scaffoldingMesh, slot, st.x, gy, st.z, st.rot, Math.min(20, st.L * 0.80), Math.min(18, mh * 0.78), Math.min(20, st.W * 0.80))
        }
      } else if (sState.condition === 'invaded') {
        // Plant war standard proudly atop the monument crest/cornice (clear of roof interior!)
        pushBanner(st.x, gy + mh * 0.96, st.z, st.rot, 1.45, 0.74, 0.08, 0.07)
      } else if (sState.condition === 'ruined' && nRubble < MAX_RUBBLE) {
        const slot = nRubble++
        pushMatrix(this.rubbleMesh, slot, st.x + st.L * 0.25, gy, st.z, st.rot, 2.6, 2.2, 2.6)
        this.rubbleMesh.setColorAt(slot, sState.scorch > 0.35 ? colCharred : colLimestone)
      }
    }

    // C. Invasion Front Anchors (breached gate war camp, flags, barricades, marching vanguard!)
    for (let fIdx = 0; fIdx < state.invasionFronts.length; fIdx++) {
      const front = state.invasionFronts[fIdx]
      const campPts: [number, number][] = [
        [front.originX, front.originZ],
        [front.x, front.z],
      ]
      for (let cIdx = 0; cIdx < campPts.length; cIdx++) {
        const [cx, cz] = campPts[cIdx]
        for (let k = 0; k < 6; k++) {
          const ang = (k / 6) * Math.PI * 2 + fIdx * 0.5
          const r = 10 + (k % 2) * 8
          const px = cx + Math.cos(ang) * r
          const pz = cz + Math.sin(ang) * r
          const pgy = this.heightAt(px, pz)
          pushBanner(px, pgy, pz, ang, 1.25, 0.78, 0.09, 0.07)
          if (nBarricades < MAX_BARRICADES) {
            const slot = nBarricades++
            pushMatrix(this.barricadesMesh, slot, px + Math.cos(ang) * 3, pgy, pz + Math.sin(ang) * 3, ang + Math.PI * 0.5, 1.15, 1.1, 1.1)
          }
          if (k < 4 && nTents < MAX_TENTS) {
            const tx = cx + Math.cos(ang + 0.4) * (r + 5)
            const tz = cz + Math.sin(ang + 0.4) * (r + 5)
            const slot = nTents++
            pushMatrix(this.tentsMesh, slot, tx, this.heightAt(tx, tz), tz, ang, 1.1, 1.1, 1.1)
          }
          if (this.invaderTracks.length < MAX_INVADERS) {
            this.invaderTracks.push({
              cx: px,
              cz: pz,
              rx: 5 + (k % 3) * 3.5,
              rz: 4.5 + ((k + 1) % 3) * 3.2,
              speed: 0.48 * (k % 2 === 0 ? 1 : -1),
              phase: ang,
              scale: 1.22,
            })
          }
        }
      }
    }

    // Finalize instance counts & GPU upload flags
    this.finalizeInstanced(this.flamesMesh, nFlames, ['aSeed'])
    this.finalizeInstanced(this.embersMesh, nEmbers, ['aSeed'])
    this.finalizeInstanced(this.smokeMesh, nSmoke, ['aSmokeColor', 'aSmokeSize'])
    this.finalizeInstanced(this.scaffoldingMesh, nScaffold)
    this.finalizeInstanced(this.cranesMesh, nCranes)
    this.finalizeInstanced(this.rubbleMesh, nRubble, [], true)
    this.finalizeInstanced(this.scrubMesh, nScrub)
    this.finalizeInstanced(this.bannersMesh, nBanners, ['aBannerColor'])
    this.finalizeInstanced(this.barricadesMesh, nBarricades)
    this.finalizeInstanced(this.tentsMesh, nTents)
    this.finalizeInstanced(this.quarantineMesh, nQuarantine)

    this.updateInvaderPatrols(0)

    this.stats = {
      active: true,
      branchId: state.branch.id,
      year: state.year,
      fieldNonZeroCells: nonZeroCells,
      flames: nFlames,
      embers: nEmbers,
      smokePlumes: nSmoke,
      scaffolding: nScaffold,
      cranes: nCranes,
      rubble: nRubble,
      scrub: nScrub,
      banners: nBanners,
      barricades: nBarricades,
      tents: nTents,
      quarantineMarkers: nQuarantine,
      invaders: this.invaderTracks.length,
    }
  }

  private finalizeInstanced(
    mesh: InstancedMesh,
    count: number,
    extraAttrs: string[] = [],
    hasInstanceColor = false,
  ) {
    mesh.count = count
    if (count > 0) {
      mesh.instanceMatrix.clearUpdateRanges()
      mesh.instanceMatrix.addUpdateRange(0, count * 16)
      mesh.instanceMatrix.needsUpdate = true
      if (hasInstanceColor && mesh.instanceColor) {
        mesh.instanceColor.clearUpdateRanges()
        mesh.instanceColor.addUpdateRange(0, count * 3)
        mesh.instanceColor.needsUpdate = true
      }
      for (const name of extraAttrs) {
        const attr = mesh.geometry.getAttribute(name) as InstancedBufferAttribute | undefined
        if (!attr) continue
        attr.clearUpdateRanges()
        attr.addUpdateRange(0, count * attr.itemSize)
        attr.needsUpdate = true
      }
    }
  }

  private updateInvaderPatrols(dt: number) {
    const count = this.invaderTracks.length
    this.invadersMesh.count = count
    if (count === 0) return
    this.animClock += dt
    for (let i = 0; i < count; i++) {
      const tr = this.invaderTracks[i]
      const ang = this.animClock * tr.speed + tr.phase
      const x = tr.cx + Math.cos(ang) * tr.rx
      const z = tr.cz + Math.sin(ang) * tr.rz
      const vx = -Math.sin(ang) * tr.speed * tr.rx
      const vz = Math.cos(ang) * tr.speed * tr.rz
      const heading = Math.atan2(vx, vz)
      const y = this.heightAt(x, z) + Math.abs(Math.sin(this.animClock * 6.5 + tr.phase)) * 0.06
      this.dummyPos.set(x, y, z)
      this.dummyQuat.setFromAxisAngle(this.upAxis, heading)
      this.dummyScale.setScalar(tr.scale)
      this.dummyMat.compose(this.dummyPos, this.dummyQuat, this.dummyScale)
      this.invadersMesh.setMatrixAt(i, this.dummyMat)
    }
    this.invadersMesh.instanceMatrix.clearUpdateRanges()
    this.invadersMesh.instanceMatrix.addUpdateRange(0, count * 16)
    this.invadersMesh.instanceMatrix.needsUpdate = true
  }

  /** Per-frame lightweight animation for patrolling invaders (flames/smoke/banners animate purely on GPU). */
  update(dt: number) {
    if (!this.active) return
    if (this.invaderTracks.length > 0) {
      this.updateInvaderPatrols(dt)
    }
  }

  dispose() {
    this.fieldTexA.dispose()
    this.fieldTexB.dispose()
    if (cityUniforms.uRealityTexA.value === this.fieldTexA) {
      cityUniforms.uRealityActive.value = 0
      cityUniforms.uRealityTexA.value = NEUTRAL_REALITY_TEX
      cityUniforms.uRealityTexB.value = NEUTRAL_REALITY_TEX
    }
    for (const m of [
      this.flamesMesh,
      this.embersMesh,
      this.smokeMesh,
      this.scaffoldingMesh,
      this.cranesMesh,
      this.rubbleMesh,
      this.scrubMesh,
      this.bannersMesh,
      this.barricadesMesh,
      this.tentsMesh,
      this.quarantineMesh,
      this.invadersMesh,
    ]) {
      m.geometry.dispose()
    }
    this.flameMat.dispose()
    this.emberMat.dispose()
    this.smokeMat.dispose()
    this.bannerMat.dispose()
    this.matteMat.dispose()
    this.rubbleMat.dispose()
    this.group.clear()
  }
}
