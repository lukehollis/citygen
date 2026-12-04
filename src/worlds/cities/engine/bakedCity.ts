// Canonical offline-baked binary city bundle serializer, deserializer, and browser network loader.
// Schema v2 uses quantized MeshData (Uint16 positions/base/lifeId, Uint8 wall direction, delta-encoded
// indices), palette-indexed compact binary Solid[] streams for per-chunk near/detail geometry, and
// lazy per-chunk streaming so cities stay compact on disk, fast over HTTP, safe in WebGL VRAM, and
// 100% consistent across every user and session with zero client-side procedural regeneration.
import { withBasePath } from '../../../lib/appBasePath'
import type { GeneratedCity, SerializedWaterMask } from './generate'
import type { V2 } from './geo'
import { distToSegment, pointInPolygon } from './geo'
import type { GroundReliefQuad } from './groundRelief'
import type { GroundMesh } from './land'
import type { MeshData, Solid, Surface } from './solids'
import type { Life } from './time'
import type { Biome, Culture, TreeKind } from './types'
import type { CityUrbanAtlas } from './urbanAtlas'
import { createEmptyWalkSurfaceData } from './walkSurface'

export const BAKED_SCHEMA_VERSION = 2
const ERA_BIN_MAGIC = 0x54474342 // 'TGCB'
const CHUNK_BIN_MAGIC = 0x5447434b // 'TGCK'

export interface TypedSlice {
  byteOffset: number
  length: number
}

export interface QuantizedMeshSlice {
  vertexCount: number
  posMin: [number, number, number]
  posScale: [number, number, number]
  positions: TypedSlice // Uint16Array (3 * vertexCount)
  colors: TypedSlice // Uint8Array (3 * vertexCount)
  surf: TypedSlice // Uint8Array (4 * vertexCount)
  baseMin: number
  baseScale: number
  base: TypedSlice // Uint16Array (vertexCount)
  lifeId: TypedSlice & { bits: 16 | 32 } // Uint16Array or Uint32Array
  wdir?: TypedSlice // Uint8Array (vertexCount)
  indices: TypedSlice & { bits: 16 | 32; delta: true } // Int32Array delta-encoded
}

export interface GroundSlice {
  positions: TypedSlice
  base: TypedSlice
  c1: TypedSlice
  c2: TypedSlice
  sBase: TypedSlice
  s1: TypedSlice
  s2: TypedSlice
  l1: TypedSlice
  l2: TypedSlice
  indices: TypedSlice
}

export interface BakedChunkMeta {
  key: string
  /** Quantized distant hull (or full mesh when chunk has no separate near/detail payload) */
  far: QuantizedMeshSlice
  /** True when the chunk has a separate higher-detail base mesh or canonical near/detail solids */
  detailFile?: string
  hasSeparateBaseMesh?: boolean
  hasNearSolids?: boolean
  hasDetailSolids?: boolean
  groundReliefRange?: { start: number; count: number }
  groundSurfaceRelief?: boolean
}

export interface WalkSurfaceSlice {
  boxGeom: TypedSlice
  boxLife: TypedSlice
  boxFlags: TypedSlice
  discGeom: TypedSlice
  discLife: TypedSlice
  discFlags: TypedSlice
  ringGeom: TypedSlice
  ringLife: TypedSlice
  ringFlags: TypedSlice
  polyMeta: TypedSlice
  polyPts: TypedSlice
  polyLife: TypedSlice
  polyFlags: TypedSlice
}

export interface BakedEraMeta {
  schemaVersion: number
  city: string
  window: [number, number]
  era: { id: string; name: string; culture: Culture }
  chunkSize: number
  extent: number
  voxel: number
  seaLevel: number | null
  biome: Biome
  stats: GeneratedCity['stats']
  waterMask: SerializedWaterMask
  districts: GeneratedCity['districts']
  streetNames: GeneratedCity['streetNames']
  sites: GeneratedCity['sites']
  atlas: CityUrbanAtlas
  gates: number[]
  gateList: GeneratedCity['gateList']
  labels: GeneratedCity['labels']
  pois: GeneratedCity['pois']
  homes: GeneratedCity['homes']
  lotTrades: string[]
  lotNames: string[]
  lotStories?: string[]
  ground: GroundSlice
  far: QuantizedMeshSlice
  water: QuantizedMeshSlice
  lifeTable: TypedSlice
  trees: { kind: TreeKind; data: TypedSlice }[]
  props: { kind: string; data: TypedSlice }[]
  smoke: TypedSlice
  ivyWalls: TypedSlice
  walkSurface?: WalkSurfaceSlice
  nav: {
    nodes: TypedSlice
    edges: TypedSlice
    edgeLife: TypedSlice
  }
  lots: {
    f: TypedSlice
    district: TypedSlice
    street: TypedSlice
    works: TypedSlice
  }
  groundReliefFloats: TypedSlice
  groundReliefRgb: TypedSlice
  chunks: BakedChunkMeta[]
}

export interface BakedEraManifestEntry {
  id: string
  name: string
  culture: Culture
  from: number
  to: number
  metaPath: string
  binPath: string
  metaBytes: number
  binBytes: number
  detailChunks: number
  detailBytes: number
  sha256: string
  stats: GeneratedCity['stats']
}

export interface BakedCityManifest {
  schemaVersion: number
  city: string
  cityName: string
  planHash: string
  generatedAt: string
  defaultYear: number
  eras: BakedEraManifestEntry[]
}

export interface BakedWorldStatePayload {
  manifest: BakedCityManifest
  assetBaseUrl: string
  worldClock: {
    serverNowMs: number
    epochMs: number
    daySeconds: number
    worldHour: number
  }
}

export interface BakedChunkDetailPayload {
  mesh?: MeshData
  nearSolids?: Solid[]
  detailSolids?: Solid[]
}

class BinaryPacker {
  private parts: Uint8Array[] = []
  private offset = 0

  constructor(magic: number) {
    const hdr = new Uint32Array([magic, BAKED_SCHEMA_VERSION])
    this.appendRaw(new Uint8Array(hdr.buffer), 4)
  }

  private pad(align: number) {
    const rem = this.offset % align
    if (rem === 0) return
    const padLen = align - rem
    this.parts.push(new Uint8Array(padLen))
    this.offset += padLen
  }

  private appendRaw(bytes: Uint8Array, align: number): number {
    this.pad(align)
    const start = this.offset
    this.parts.push(bytes)
    this.offset += bytes.byteLength
    return start
  }

  addTyped(
    arr: Float32Array | Int32Array | Uint32Array | Uint16Array | Int16Array | Uint8Array,
  ): TypedSlice {
    const align = arr.BYTES_PER_ELEMENT
    const bytes = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength)
    const byteOffset = this.appendRaw(bytes, align)
    return { byteOffset, length: arr.length }
  }

  addQuantizedMesh(m: MeshData): QuantizedMeshSlice {
    const vCount = Math.floor(m.positions.length / 3)
    if (vCount === 0) {
      return {
        vertexCount: 0,
        posMin: [0, 0, 0],
        posScale: [1, 1, 1],
        positions: this.addTyped(new Uint16Array(0)),
        colors: this.addTyped(new Uint8Array(0)),
        surf: this.addTyped(new Uint8Array(0)),
        baseMin: 0,
        baseScale: 1,
        base: this.addTyped(new Uint16Array(0)),
        lifeId: { ...this.addTyped(new Uint16Array(0)), bits: 16 },
        indices: { ...this.addTyped(new Int32Array(0)), bits: 16, delta: true },
      }
    }

    let minX = Infinity, maxX = -Infinity
    let minY = Infinity, maxY = -Infinity
    let minZ = Infinity, maxZ = -Infinity
    for (let i = 0; i < m.positions.length; i += 3) {
      const x = m.positions[i], y = m.positions[i + 1], z = m.positions[i + 2]
      if (x < minX) minX = x
      if (x > maxX) maxX = x
      if (y < minY) minY = y
      if (y > maxY) maxY = y
      if (z < minZ) minZ = z
      if (z > maxZ) maxZ = z
    }
    const sx = Math.max(1e-4, maxX - minX)
    const sy = Math.max(1e-4, maxY - minY)
    const sz = Math.max(1e-4, maxZ - minZ)
    const qPos = new Uint16Array(m.positions.length)
    for (let i = 0; i < m.positions.length; i += 3) {
      qPos[i] = Math.round(((m.positions[i] - minX) / sx) * 65535)
      qPos[i + 1] = Math.round(((m.positions[i + 1] - minY) / sy) * 65535)
      qPos[i + 2] = Math.round(((m.positions[i + 2] - minZ) / sz) * 65535)
    }

    let minB = Infinity, maxB = -Infinity
    for (let i = 0; i < m.base.length; i++) {
      const v = m.base[i]
      if (v < minB) minB = v
      if (v > maxB) maxB = v
    }
    if (!Number.isFinite(minB)) { minB = 0; maxB = 1 }
    const sb = Math.max(1e-4, maxB - minB)
    const qBase = new Uint16Array(m.base.length)
    for (let i = 0; i < m.base.length; i++) {
      qBase[i] = Math.round(((m.base[i] - minB) / sb) * 65535)
    }

    let maxLife = 0
    for (let i = 0; i < m.lifeId.length; i++) {
      if (m.lifeId[i] > maxLife) maxLife = m.lifeId[i]
    }
    const lifeBits: 16 | 32 = maxLife <= 65535 ? 16 : 32
    const qLife = lifeBits === 16 ? new Uint16Array(m.lifeId.length) : new Uint32Array(m.lifeId.length)
    for (let i = 0; i < m.lifeId.length; i++) qLife[i] = Math.round(m.lifeId[i])

    let qWdir: Uint8Array | undefined
    if (m.wdir) {
      qWdir = new Uint8Array(m.wdir.length)
      const TWO_PI = Math.PI * 2
      for (let i = 0; i < m.wdir.length; i++) {
        const norm = (((m.wdir[i] % TWO_PI) + TWO_PI) % TWO_PI) / TWO_PI
        qWdir[i] = Math.round(norm * 255) & 255
      }
    }

    const dIdx = new Int32Array(m.indices.length)
    let prev = 0
    for (let i = 0; i < m.indices.length; i++) {
      const cur = m.indices[i]
      dIdx[i] = cur - prev
      prev = cur
    }

    return {
      vertexCount: vCount,
      posMin: [minX, minY, minZ],
      posScale: [sx, sy, sz],
      positions: this.addTyped(qPos),
      colors: this.addTyped(m.colors),
      surf: this.addTyped(m.surf),
      baseMin: minB,
      baseScale: sb,
      base: this.addTyped(qBase),
      lifeId: { ...this.addTyped(qLife), bits: lifeBits },
      wdir: qWdir ? this.addTyped(qWdir) : undefined,
      indices: {
        ...this.addTyped(dIdx),
        bits: m.indices instanceof Uint16Array ? 16 : 32,
        delta: true,
      },
    }
  }

  finish(): Uint8Array {
    const out = new Uint8Array(this.offset)
    let pos = 0
    for (const part of this.parts) {
      out.set(part, pos)
      pos += part.byteLength
    }
    return out
  }
}

function viewF32(buf: ArrayBuffer, s: TypedSlice): Float32Array {
  return new Float32Array(buf, s.byteOffset, s.length)
}
function viewI32(buf: ArrayBuffer, s: TypedSlice): Int32Array {
  return new Int32Array(buf, s.byteOffset, s.length)
}
function viewU32(buf: ArrayBuffer, s: TypedSlice): Uint32Array {
  return new Uint32Array(buf, s.byteOffset, s.length)
}
function viewU16(buf: ArrayBuffer, s: TypedSlice): Uint16Array {
  return new Uint16Array(buf, s.byteOffset, s.length)
}
function viewU8(buf: ArrayBuffer, s: TypedSlice): Uint8Array {
  return new Uint8Array(buf, s.byteOffset, s.length)
}

function unpackQuantizedMesh(buf: ArrayBuffer, s: QuantizedMeshSlice): MeshData {
  if (s.vertexCount === 0) {
    return {
      positions: new Float32Array(0),
      colors: new Uint8Array(0),
      surf: new Uint8Array(0),
      base: new Float32Array(0),
      lifeId: new Float32Array(0),
      indices: new Uint16Array(0),
    }
  }
  const qPos = viewU16(buf, s.positions)
  const positions = new Float32Array(qPos.length)
  const [minX, minY, minZ] = s.posMin
  const sx = s.posScale[0] / 65535
  const sy = s.posScale[1] / 65535
  const sz = s.posScale[2] / 65535
  for (let i = 0; i < qPos.length; i += 3) {
    positions[i] = minX + qPos[i] * sx
    positions[i + 1] = minY + qPos[i + 1] * sy
    positions[i + 2] = minZ + qPos[i + 2] * sz
  }

  const qBase = viewU16(buf, s.base)
  const base = new Float32Array(qBase.length)
  const sb = s.baseScale / 65535
  for (let i = 0; i < qBase.length; i++) base[i] = s.baseMin + qBase[i] * sb

  const qLife = s.lifeId.bits === 16 ? viewU16(buf, s.lifeId) : viewU32(buf, s.lifeId)
  const lifeId = new Float32Array(qLife.length)
  for (let i = 0; i < qLife.length; i++) lifeId[i] = qLife[i]

  let wdir: Float32Array | undefined
  if (s.wdir) {
    const qw = viewU8(buf, s.wdir)
    wdir = new Float32Array(qw.length)
    const k = (Math.PI * 2) / 255
    for (let i = 0; i < qw.length; i++) wdir[i] = qw[i] * k
  }

  const dIdx = viewI32(buf, s.indices)
  const indices = s.indices.bits === 16 ? new Uint16Array(dIdx.length) : new Uint32Array(dIdx.length)
  let acc = 0
  for (let i = 0; i < dIdx.length; i++) {
    acc += dIdx[i]
    indices[i] = acc
  }

  return {
    positions,
    colors: viewU8(buf, s.colors),
    surf: viewU8(buf, s.surf),
    base,
    lifeId,
    wdir,
    indices,
  }
}

// ============================================================================
// Compact palette-indexed binary Solid[] encoder / decoder
// ============================================================================
const SOLID_TYPES = [
  'box', 'bevel', 'cyl', 'gable', 'frustum', 'hip', 'pyr', 'dome', 'vault', 'ring', 'ext', 'arcade', 'column',
] as const
const SOLID_TYPE_TO_ID = new Map<string, number>(SOLID_TYPES.map((t, i) => [t, i]))
const COLUMN_ORDERS = ['doric', 'ionic', 'corinthian', 'tuscan', 'egyptian', 'plain'] as const
const ORDER_TO_ID = new Map<string, number>(COLUMN_ORDERS.map((o, i) => [o, i]))

interface PackedSolidsSlice {
  count: number
  colors: string[]
  surfaces: Surface[]
  lives: [number, number, number][] // [begun, from, to]
  kinds: TypedSlice // Uint8Array (count)
  flags: TypedSlice // Uint8Array (count) — bit0=detail, bit1=lodNear, bit2=lodFar, bit3=hasG, bit4=hasExtraColor
  metaU16: TypedSlice // Uint16Array (count * 5): [colorIdx, surfIdx+1, topIdx+1, lifeIdx+1, extraColorIdx+1]
  floats: TypedSlice // Float32Array (variable payload per solid)
}

function packSolidsInto(p: BinaryPacker, solids: Solid[]): PackedSolidsSlice {
  const n = solids.length
  const colors: string[] = []
  const colorMap = new Map<string, number>()
  const colorId = (c: string): number => {
    let idx = colorMap.get(c)
    if (idx === undefined) {
      idx = colors.length
      colors.push(c)
      colorMap.set(c, idx)
    }
    return idx
  }
  const surfaces: Surface[] = []
  const surfMap = new Map<string, number>()
  const surfId = (s: Surface | undefined): number => {
    if (!s) return 0
    const key = `${s.k}|${s.s ?? ''}|${s.a ?? ''}|${s.b ?? ''}|${s.base ?? ''}|${s.stoneBase ? 1 : 0}|${s.front ?? ''}|${s.corners ?? ''}`
    let idx = surfMap.get(key)
    if (idx === undefined) {
      idx = surfaces.length + 1
      surfaces.push(s)
      surfMap.set(key, idx)
    }
    return idx
  }
  const lives: [number, number, number][] = []
  const lifeMap = new Map<string, number>()
  const lifeId = (l: Life | undefined): number => {
    if (!l) return 0
    const key = `${l.begun}|${l.from}|${l.to}`
    let idx = lifeMap.get(key)
    if (idx === undefined) {
      idx = lives.length + 1
      lives.push([l.begun, l.from, l.to])
      lifeMap.set(key, idx)
    }
    return idx
  }

  const kinds = new Uint8Array(n)
  const flags = new Uint8Array(n)
  const metaU16 = new Uint16Array(n * 5)
  const floatsArr: number[] = []

  for (let i = 0; i < n; i++) {
    const s = solids[i]
    const tid = SOLID_TYPE_TO_ID.get(s.t) ?? 0
    kinds[i] = tid
    let fl = 0
    if (s.detail) fl |= 1
    if (s.lod === 'near') fl |= 2
    else if (s.lod === 'far') fl |= 4
    if (s.g !== undefined) fl |= 8
    const extraColor = s.t === 'gable' ? s.c2 : s.t === 'column' ? s.paint : undefined
    if (extraColor) fl |= 16
    flags[i] = fl
    metaU16[i * 5] = colorId(s.c)
    metaU16[i * 5 + 1] = surfId(s.surf)
    metaU16[i * 5 + 2] = surfId(s.top)
    metaU16[i * 5 + 3] = lifeId(s.life)
    metaU16[i * 5 + 4] = extraColor ? colorId(extraColor) + 1 : 0
    if (s.g !== undefined) floatsArr.push(s.g)

    switch (s.t) {
      case 'box':
      case 'gable':
      case 'hip':
      case 'pyr':
        floatsArr.push(s.x, s.y, s.z, s.w, s.d, s.h, s.rot ?? 0)
        break
      case 'bevel':
        floatsArr.push(s.x, s.y, s.z, s.w, s.d, s.h, s.rot ?? 0, s.bevel)
        break
      case 'cyl':
        floatsArr.push(s.x, s.y, s.z, s.r, s.h, s.r2 ?? -1, s.seg ?? 0)
        break
      case 'frustum':
        floatsArr.push(s.x, s.y, s.z, s.w, s.d, s.h, s.w2, s.d2, s.rot ?? 0)
        break
      case 'dome':
        floatsArr.push(s.x, s.y, s.z, s.r, s.h, s.seg ?? 0)
        break
      case 'vault':
        floatsArr.push(s.x, s.y, s.z, s.w, s.d, s.h, s.rot ?? 0, s.seg ?? 0)
        break
      case 'ring':
        floatsArr.push(s.x, s.y, s.z, s.rx, s.rz, s.th, s.h, s.rot ?? 0, s.seg ?? 0, s.a0 ?? -999, s.a1 ?? -999)
        break
      case 'ext':
        floatsArr.push(s.y, s.h, s.pts.length)
        for (const [px, pz] of s.pts) floatsArr.push(px, pz)
        break
      case 'arcade':
        floatsArr.push(s.x, s.y, s.z, s.w, s.d, s.h, s.rot ?? 0, s.n, s.aw, s.ah)
        break
      case 'column':
        floatsArr.push(s.x, s.y, s.z, s.r, s.h, ORDER_TO_ID.get(s.order) ?? 0)
        break
    }
  }

  return {
    count: n,
    colors,
    surfaces,
    lives,
    kinds: p.addTyped(kinds),
    flags: p.addTyped(flags),
    metaU16: p.addTyped(metaU16),
    floats: p.addTyped(new Float32Array(floatsArr)),
  }
}

function unpackSolidsFrom(buf: ArrayBuffer, ps: PackedSolidsSlice, bodyOffset: number): Solid[] {
  const shift = (s: TypedSlice): TypedSlice => ({ byteOffset: s.byteOffset + bodyOffset, length: s.length })
  const kinds = viewU8(buf, shift(ps.kinds))
  const flags = viewU8(buf, shift(ps.flags))
  const metaU16 = viewU16(buf, shift(ps.metaU16))
  const f = viewF32(buf, shift(ps.floats))
  const out = new Array<Solid>(ps.count)
  let fi = 0

  for (let i = 0; i < ps.count; i++) {
    const t = SOLID_TYPES[kinds[i]]
    const fl = flags[i]
    const c = ps.colors[metaU16[i * 5]]
    const sIdx = metaU16[i * 5 + 1]
    const tIdx = metaU16[i * 5 + 2]
    const lIdx = metaU16[i * 5 + 3]
    const ecIdx = metaU16[i * 5 + 4]
    const surf = sIdx > 0 ? ps.surfaces[sIdx - 1] : undefined
    const top = tIdx > 0 ? ps.surfaces[tIdx - 1] : undefined
    const lRaw = lIdx > 0 ? ps.lives[lIdx - 1] : undefined
    const life: Life | undefined = lRaw ? { begun: lRaw[0], from: lRaw[1], to: lRaw[2] } : undefined
    const g = fl & 8 ? f[fi++] : undefined
    const detail = (fl & 1) !== 0 ? true : undefined
    const lod: 'near' | 'far' | undefined = fl & 2 ? 'near' : fl & 4 ? 'far' : undefined
    const extraColor = ecIdx > 0 ? ps.colors[ecIdx - 1] : undefined

    const base = { c, surf, top, life, g, detail, lod }
    switch (t) {
      case 'box':
        out[i] = { ...base, t: 'box', x: f[fi++], y: f[fi++], z: f[fi++], w: f[fi++], d: f[fi++], h: f[fi++], rot: f[fi++] }
        break
      case 'gable':
        out[i] = { ...base, t: 'gable', x: f[fi++], y: f[fi++], z: f[fi++], w: f[fi++], d: f[fi++], h: f[fi++], rot: f[fi++], c2: extraColor }
        break
      case 'hip':
        out[i] = { ...base, t: 'hip', x: f[fi++], y: f[fi++], z: f[fi++], w: f[fi++], d: f[fi++], h: f[fi++], rot: f[fi++] }
        break
      case 'pyr':
        out[i] = { ...base, t: 'pyr', x: f[fi++], y: f[fi++], z: f[fi++], w: f[fi++], d: f[fi++], h: f[fi++], rot: f[fi++] }
        break
      case 'bevel':
        out[i] = { ...base, t: 'bevel', x: f[fi++], y: f[fi++], z: f[fi++], w: f[fi++], d: f[fi++], h: f[fi++], rot: f[fi++], bevel: f[fi++] }
        break
      case 'cyl': {
        const x = f[fi++], y = f[fi++], z = f[fi++], r = f[fi++], h = f[fi++], r2 = f[fi++], seg = f[fi++]
        out[i] = { ...base, t: 'cyl', x, y, z, r, h, r2: r2 >= 0 ? r2 : undefined, seg: seg > 0 ? seg : undefined }
        break
      }
      case 'frustum':
        out[i] = { ...base, t: 'frustum', x: f[fi++], y: f[fi++], z: f[fi++], w: f[fi++], d: f[fi++], h: f[fi++], w2: f[fi++], d2: f[fi++], rot: f[fi++] }
        break
      case 'dome': {
        const x = f[fi++], y = f[fi++], z = f[fi++], r = f[fi++], h = f[fi++], seg = f[fi++]
        out[i] = { ...base, t: 'dome', x, y, z, r, h, seg: seg > 0 ? seg : undefined }
        break
      }
      case 'vault': {
        const x = f[fi++], y = f[fi++], z = f[fi++], w = f[fi++], d = f[fi++], h = f[fi++], rot = f[fi++], seg = f[fi++]
        out[i] = { ...base, t: 'vault', x, y, z, w, d, h, rot, seg: seg > 0 ? seg : undefined }
        break
      }
      case 'ring': {
        const x = f[fi++], y = f[fi++], z = f[fi++], rx = f[fi++], rz = f[fi++], th = f[fi++], h = f[fi++], rot = f[fi++], seg = f[fi++], a0 = f[fi++], a1 = f[fi++]
        out[i] = { ...base, t: 'ring', x, y, z, rx, rz, th, h, rot, seg: seg > 0 ? seg : undefined, a0: a0 > -900 ? a0 : undefined, a1: a1 > -900 ? a1 : undefined }
        break
      }
      case 'ext': {
        const y = f[fi++], h = f[fi++], len = Math.round(f[fi++])
        const pts: V2[] = new Array<V2>(len)
        for (let k = 0; k < len; k++) pts[k] = [f[fi++], f[fi++]]
        out[i] = { ...base, t: 'ext', pts, y, h }
        break
      }
      case 'arcade':
        out[i] = { ...base, t: 'arcade', x: f[fi++], y: f[fi++], z: f[fi++], w: f[fi++], d: f[fi++], h: f[fi++], rot: f[fi++], n: f[fi++], aw: f[fi++], ah: f[fi++] }
        break
      case 'column': {
        const x = f[fi++], y = f[fi++], z = f[fi++], r = f[fi++], h = f[fi++], ordId = Math.round(f[fi++])
        out[i] = { ...base, t: 'column', x, y, z, r, h, order: COLUMN_ORDERS[ordId] ?? 'tuscan', paint: extraColor }
        break
      }
    }
  }
  return out
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.startsWith('#') ? hex.slice(1) : hex
  const n = Number.parseInt(clean, 16)
  if (!Number.isFinite(n)) return [180, 168, 148]
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function rgbToHex(r: number, g: number, b: number): string {
  const h = (v: number) => v.toString(16).padStart(2, '0')
  return `#${h(r)}${h(g)}${h(b)}`
}

interface ChunkDetailHeader {
  mesh: QuantizedMeshSlice | null
  nearSolids: PackedSolidsSlice | null
  detailSolids: PackedSolidsSlice | null
}

/** Pack a single chunk's higher-detail base mesh + canonical nearSolids + detailSolids into a compact binary bundle. */
export function packChunkDetail(
  mesh?: MeshData,
  nearSolids?: Solid[],
  detailSolids?: Solid[],
): Uint8Array {
  const p = new BinaryPacker(CHUNK_BIN_MAGIC)
  const header: ChunkDetailHeader = {
    mesh: mesh ? p.addQuantizedMesh(mesh) : null,
    nearSolids: nearSolids?.length ? packSolidsInto(p, nearSolids) : null,
    detailSolids: detailSolids?.length ? packSolidsInto(p, detailSolids) : null,
  }
  const body = p.finish()
  const headerJson = new TextEncoder().encode(JSON.stringify(header))
  const pad = (4 - (headerJson.byteLength % 4)) % 4
  const out = new Uint8Array(8 + headerJson.byteLength + pad + body.byteLength)
  const dv = new DataView(out.buffer)
  dv.setUint32(0, CHUNK_BIN_MAGIC, true)
  dv.setUint32(4, headerJson.byteLength, true)
  out.set(headerJson, 8)
  out.set(body, 8 + headerJson.byteLength + pad)
  return out
}

function shiftQuantizedMesh(m: QuantizedMeshSlice, delta: number): QuantizedMeshSlice {
  const sh = (s: TypedSlice): TypedSlice => ({ byteOffset: s.byteOffset + delta, length: s.length })
  return {
    ...m,
    positions: sh(m.positions),
    colors: sh(m.colors),
    surf: sh(m.surf),
    base: sh(m.base),
    lifeId: { ...sh(m.lifeId), bits: m.lifeId.bits },
    wdir: m.wdir ? sh(m.wdir) : undefined,
    indices: { ...sh(m.indices), bits: m.indices.bits, delta: true },
  }
}

/** Unpack a per-chunk detail binary buffer into quantized MeshData + canonical Solid[] arrays. */
export function unpackChunkDetail(buf: ArrayBuffer): BakedChunkDetailPayload {
  if (buf.byteLength < 12) throw new Error(`Corrupt baked chunk detail buffer (${buf.byteLength} bytes)`)
  const dv = new DataView(buf)
  const magic = dv.getUint32(0, true)
  if (magic !== CHUNK_BIN_MAGIC) {
    throw new Error(`Invalid baked chunk detail magic 0x${magic.toString(16)}`)
  }
  const jsonLen = dv.getUint32(4, true)
  const pad = (4 - (jsonLen % 4)) % 4
  const bodyOffset = 8 + jsonLen + pad
  const headerStr = new TextDecoder().decode(new Uint8Array(buf, 8, jsonLen))
  const header = JSON.parse(headerStr) as ChunkDetailHeader
  return {
    mesh: header.mesh ? unpackQuantizedMesh(buf, shiftQuantizedMesh(header.mesh, bodyOffset)) : undefined,
    nearSolids: header.nearSolids ? unpackSolidsFrom(buf, header.nearSolids, bodyOffset) : undefined,
    detailSolids: header.detailSolids ? unpackSolidsFrom(buf, header.detailSolids, bodyOffset) : undefined,
  }
}

export function chunkKeyToFilename(key: string): string {
  return `${key.replace(',', '_')}.bin`
}

/** Pack a GeneratedCity into compact, quantized, canonical offline-baked artifacts (schema v2). */
export function packBakedEra(
  citySlug: string,
  city: GeneratedCity,
): { meta: BakedEraMeta; bin: Uint8Array; chunkBins: Map<string, Uint8Array> } {
  if (!city.waterMask) {
    throw new Error(`Cannot bake ${citySlug}/${city.era.id}: GeneratedCity missing waterMask`)
  }
  const p = new BinaryPacker(ERA_BIN_MAGIC)

  const ground: GroundSlice = {
    positions: p.addTyped(city.ground.positions),
    base: p.addTyped(city.ground.base),
    c1: p.addTyped(city.ground.c1),
    c2: p.addTyped(city.ground.c2),
    sBase: p.addTyped(city.ground.sBase),
    s1: p.addTyped(city.ground.s1),
    s2: p.addTyped(city.ground.s2),
    l1: p.addTyped(city.ground.l1),
    l2: p.addTyped(city.ground.l2),
    indices: p.addTyped(city.ground.indices),
  }
  const far = p.addQuantizedMesh(city.far)
  const water = p.addQuantizedMesh(city.water)
  const lifeTable = p.addTyped(city.lifeTable)
  const trees = city.trees.map(t => ({ kind: t.kind, data: p.addTyped(t.data) }))
  const props = city.props.map(pr => ({ kind: pr.kind, data: p.addTyped(pr.data) }))
  const smoke = p.addTyped(city.smoke)
  const ivyWalls = p.addTyped(city.ivyWalls)
  const ws = city.walkSurface ?? createEmptyWalkSurfaceData()
  const walkSurface: WalkSurfaceSlice = {
    boxGeom: p.addTyped(ws.boxGeom),
    boxLife: p.addTyped(ws.boxLife),
    boxFlags: p.addTyped(ws.boxFlags),
    discGeom: p.addTyped(ws.discGeom),
    discLife: p.addTyped(ws.discLife),
    discFlags: p.addTyped(ws.discFlags),
    ringGeom: p.addTyped(ws.ringGeom),
    ringLife: p.addTyped(ws.ringLife),
    ringFlags: p.addTyped(ws.ringFlags),
    polyMeta: p.addTyped(ws.polyMeta),
    polyPts: p.addTyped(ws.polyPts),
    polyLife: p.addTyped(ws.polyLife),
    polyFlags: p.addTyped(ws.polyFlags),
  }
  const nav = {
    nodes: p.addTyped(city.nav.nodes),
    edges: p.addTyped(city.nav.edges),
    edgeLife: p.addTyped(city.nav.edgeLife),
  }
  const lots = {
    f: p.addTyped(city.lots.f),
    district: p.addTyped(city.lots.district),
    street: p.addTyped(city.lots.street),
    works: p.addTyped(city.lots.works),
  }

  let totalQuads = 0
  for (const ch of city.chunks) totalQuads += ch.groundRelief?.length ?? 0
  const reliefFloats = new Float32Array(totalQuads * 12)
  const reliefRgb = new Uint8Array(totalQuads * 3)
  let qCursor = 0

  const chunkBins = new Map<string, Uint8Array>()
  const chunks: BakedChunkMeta[] = []
  for (const ch of city.chunks) {
    const farHull = ch.far
    const farSlice = p.addQuantizedMesh(farHull)
    const hasSeparateBaseMesh = ch.mesh !== ch.far && ch.mesh.positions.length > 0
    const hasNearSolids = Boolean(ch.nearSolids?.length)
    const hasDetailSolids = Boolean(ch.detailSolids?.length)

    let groundReliefRange: { start: number; count: number } | undefined
    if (ch.groundRelief?.length) {
      const start = qCursor
      for (const q of ch.groundRelief) {
        const fo = qCursor * 12
        const p0 = q.pts[0] ?? [0, 0]
        const p1 = q.pts[1] ?? p0
        const p2 = q.pts[2] ?? p1
        const p3 = q.pts[3] ?? p2
        reliefFloats[fo] = p0[0]
        reliefFloats[fo + 1] = p0[1]
        reliefFloats[fo + 2] = p1[0]
        reliefFloats[fo + 3] = p1[1]
        reliefFloats[fo + 4] = p2[0]
        reliefFloats[fo + 5] = p2[1]
        reliefFloats[fo + 6] = p3[0]
        reliefFloats[fo + 7] = p3[1]
        reliefFloats[fo + 8] = q.life.begun
        reliefFloats[fo + 9] = q.life.from
        reliefFloats[fo + 10] = q.life.to
        reliefFloats[fo + 11] = q.paving
        const [r, g, b] = hexToRgb(q.c)
        const co = qCursor * 3
        reliefRgb[co] = r
        reliefRgb[co + 1] = g
        reliefRgb[co + 2] = b
        qCursor++
      }
      groundReliefRange = { start, count: ch.groundRelief.length }
    }

    let detailFile: string | undefined
    if (hasSeparateBaseMesh || hasNearSolids || hasDetailSolids) {
      detailFile = chunkKeyToFilename(ch.key)
      chunkBins.set(
        detailFile,
        packChunkDetail(
          hasSeparateBaseMesh ? ch.mesh : undefined,
          ch.nearSolids,
          ch.detailSolids,
        ),
      )
    }

    chunks.push({
      key: ch.key,
      far: farSlice,
      detailFile,
      hasSeparateBaseMesh,
      hasNearSolids,
      hasDetailSolids,
      groundReliefRange,
      groundSurfaceRelief: ch.groundSurfaceRelief,
    })
  }

  const groundReliefFloats = p.addTyped(reliefFloats)
  const groundReliefRgb = p.addTyped(reliefRgb)

  const meta: BakedEraMeta = {
    schemaVersion: BAKED_SCHEMA_VERSION,
    city: citySlug,
    window: city.window,
    era: city.era,
    chunkSize: city.chunkSize,
    extent: city.extent,
    voxel: city.voxel,
    seaLevel: city.seaLevel,
    biome: city.biome,
    stats: city.stats,
    waterMask: city.waterMask,
    districts: city.districts,
    streetNames: city.streetNames,
    sites: city.sites,
    atlas: city.atlas,
    gates: city.gates,
    gateList: city.gateList,
    labels: city.labels,
    pois: city.pois,
    homes: city.homes,
    lotTrades: city.lots.trade,
    lotNames: city.lots.name,
    lotStories: city.lots.story,
    ground,
    far,
    water,
    lifeTable,
    trees,
    props,
    smoke,
    ivyWalls,
    walkSurface,
    nav,
    lots,
    groundReliefFloats,
    groundReliefRgb,
    chunks,
  }

  return { meta, bin: p.finish(), chunkBins }
}

function buildGroundHeightAt(ground: GroundMesh): (x: number, z: number) => number {
  const pos = ground.positions
  const nVerts = Math.floor(pos.length / 3)
  const n = Math.round(Math.sqrt(nVerts))
  if (n < 2 || n * n !== nVerts) return () => 0
  const x0 = pos[0]
  const z0 = pos[2]
  const stepX = pos[3] - x0
  const stepZ = pos[n * 3 + 2] - z0
  if (Math.abs(stepX) < 1e-6 || Math.abs(stepZ) < 1e-6) return () => 0
  return (x: number, z: number): number => {
    const gx = Math.max(0, Math.min(n - 1.0001, (x - x0) / stepX))
    const gz = Math.max(0, Math.min(n - 1.0001, (z - z0) / stepZ))
    const i = Math.floor(gx), j = Math.floor(gz)
    const fx = gx - i, fz = gz - j
    const h00 = pos[(j * n + i) * 3 + 1]
    const h10 = pos[(j * n + i + 1) * 3 + 1]
    const h01 = pos[((j + 1) * n + i) * 3 + 1]
    const h11 = pos[((j + 1) * n + i + 1) * 3 + 1]
    return (h00 * (1 - fx) + h10 * fx) * (1 - fz) + (h01 * (1 - fx) + h11 * fx) * fz
  }
}

const EMPTY_MESH: MeshData = {
  positions: new Float32Array(0),
  colors: new Uint8Array(0),
  surf: new Uint8Array(0),
  base: new Float32Array(0),
  lifeId: new Float32Array(0),
  indices: new Uint16Array(0),
}

/** Reconstruct a live GeneratedCity from schema-v2 pre-baked metadata and binary ArrayBuffer. */
export function unpackBakedEra(
  meta: BakedEraMeta,
  binBuf: ArrayBuffer,
  chunkDetailUrlFor?: (detailFile: string) => string,
): GeneratedCity {
  if (meta.schemaVersion !== BAKED_SCHEMA_VERSION) {
    throw new Error(`Unsupported baked city schemaVersion ${meta.schemaVersion} (expected ${BAKED_SCHEMA_VERSION})`)
  }
  if (binBuf.byteLength < 8) {
    throw new Error(`Corrupt baked era binary (${binBuf.byteLength} bytes)`)
  }
  const hdr = new Uint32Array(binBuf, 0, 2)
  if (hdr[0] !== ERA_BIN_MAGIC || hdr[1] !== BAKED_SCHEMA_VERSION) {
    throw new Error(`Invalid baked era binary header (magic=0x${hdr[0].toString(16)}, ver=${hdr[1]})`)
  }

  const ground: GroundMesh = {
    positions: viewF32(binBuf, meta.ground.positions),
    base: viewU8(binBuf, meta.ground.base),
    c1: viewU8(binBuf, meta.ground.c1),
    c2: viewU8(binBuf, meta.ground.c2),
    sBase: viewU8(binBuf, meta.ground.sBase),
    s1: viewU8(binBuf, meta.ground.s1),
    s2: viewU8(binBuf, meta.ground.s2),
    l1: viewF32(binBuf, meta.ground.l1),
    l2: viewF32(binBuf, meta.ground.l2),
    indices: viewU32(binBuf, meta.ground.indices),
  }

  const heightAt = buildGroundHeightAt(ground)
  const { rivers, basins, raisedLands } = meta.waterMask
  const seaLevel = meta.seaLevel
  // Precompute AABBs and a fast 120 m river segment grid (mirroring generate.ts) so runtime wetAt() runs in O(1)
  const polyBox = (pts: V2[]) => {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity
    for (let i = 0; i < pts.length; i++) {
      const [px, pz] = pts[i]
      if (px < x0) x0 = px; if (px > x1) x1 = px
      if (pz < z0) z0 = pz; if (pz > z1) z1 = pz
    }
    return { pts, x0, z0, x1, z1 }
  }
  const raisedBoxes = raisedLands.map(polyBox)
  const basinBoxes = basins.map(polyBox)
  const WET_CELL = 120
  const wetKey = (i: number, j: number) => (i + 32768) * 65536 + (j + 32768)
  const riverSegGrid = new Map<number, { a: V2; b: V2; hw: number }[]>()
  for (const r of rivers) {
    const hw = r.width / 2
    for (let i = 1; i < r.pts.length; i++) {
      const a = r.pts[i - 1], b = r.pts[i]
      const seg = { a, b, hw }
      const i0 = Math.floor((Math.min(a[0], b[0]) - hw) / WET_CELL)
      const i1 = Math.floor((Math.max(a[0], b[0]) + hw) / WET_CELL)
      const j0 = Math.floor((Math.min(a[1], b[1]) - hw) / WET_CELL)
      const j1 = Math.floor((Math.max(a[1], b[1]) + hw) / WET_CELL)
      for (let ci = i0; ci <= i1; ci++) for (let cj = j0; cj <= j1; cj++) {
        const k = wetKey(ci, cj), arr = riverSegGrid.get(k)
        if (arr) arr.push(seg); else riverSegGrid.set(k, [seg])
      }
    }
  }
  const wetAt = (q: V2): boolean => {
    const qx = q[0], qz = q[1]
    for (let i = 0; i < raisedBoxes.length; i++) {
      const rb = raisedBoxes[i]
      if (qx >= rb.x0 && qx <= rb.x1 && qz >= rb.z0 && qz <= rb.z1 && pointInPolygon(q, rb.pts)) return false
    }
    if (seaLevel !== null && heightAt(qx, qz) < seaLevel + 0.1) return true
    const segs = riverSegGrid.get(wetKey(Math.floor(qx / WET_CELL), Math.floor(qz / WET_CELL)))
    if (segs) {
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i]
        if (distToSegment(q, s.a, s.b) < s.hw) return true
      }
    }
    for (let i = 0; i < basinBoxes.length; i++) {
      const bb = basinBoxes[i]
      if (qx >= bb.x0 && qx <= bb.x1 && qz >= bb.z0 && qz <= bb.z1 && pointInPolygon(q, bb.pts)) return true
    }
    return false
  }

  const reliefFloats = viewF32(binBuf, meta.groundReliefFloats)
  const reliefRgb = viewU8(binBuf, meta.groundReliefRgb)
  const groundRelief: Record<string, GroundReliefQuad[]> = {}

  const chunks: GeneratedCity['chunks'] = meta.chunks.map(cm => {
    const farMesh = unpackQuantizedMesh(binBuf, cm.far)
    const hasDeferredBase = Boolean(cm.hasSeparateBaseMesh && cm.detailFile)
    let chunkRelief: GroundReliefQuad[] | undefined
    if (cm.groundReliefRange && cm.groundReliefRange.count > 0) {
      const { start, count } = cm.groundReliefRange
      chunkRelief = new Array<GroundReliefQuad>(count)
      for (let k = 0; k < count; k++) {
        const qi = start + k
        const fo = qi * 12
        const co = qi * 3
        chunkRelief[k] = {
          pts: [
            [reliefFloats[fo], reliefFloats[fo + 1]],
            [reliefFloats[fo + 2], reliefFloats[fo + 3]],
            [reliefFloats[fo + 4], reliefFloats[fo + 5]],
            [reliefFloats[fo + 6], reliefFloats[fo + 7]],
          ],
          c: rgbToHex(reliefRgb[co], reliefRgb[co + 1], reliefRgb[co + 2]),
          life: { begun: reliefFloats[fo + 8], from: reliefFloats[fo + 9], to: reliefFloats[fo + 10] },
          paving: reliefFloats[fo + 11],
        }
      }
      groundRelief[cm.key] = chunkRelief
    }
    return {
      key: cm.key,
      mesh: hasDeferredBase ? EMPTY_MESH : farMesh,
      far: farMesh,
      bakedDetailUrl: cm.detailFile && chunkDetailUrlFor ? chunkDetailUrlFor(cm.detailFile) : undefined,
      groundRelief: chunkRelief,
      groundSurfaceRelief: cm.groundSurfaceRelief,
    }
  })

  return {
    window: meta.window,
    era: meta.era,
    chunks,
    chunkSize: meta.chunkSize,
    groundRelief,
    wetAt,
    waterMask: meta.waterMask,
    ground,
    far: unpackQuantizedMesh(binBuf, meta.far),
    water: unpackQuantizedMesh(binBuf, meta.water),
    lifeTable: viewF32(binBuf, meta.lifeTable),
    trees: meta.trees.map(t => ({ kind: t.kind, data: viewF32(binBuf, t.data) })),
    props: meta.props.map(pr => ({ kind: pr.kind, data: viewF32(binBuf, pr.data) })),
    smoke: viewF32(binBuf, meta.smoke),
    ivyWalls: viewF32(binBuf, meta.ivyWalls),
    walkSurface: meta.walkSurface
      ? {
          boxGeom: viewF32(binBuf, meta.walkSurface.boxGeom),
          boxLife: viewU32(binBuf, meta.walkSurface.boxLife),
          boxFlags: viewU8(binBuf, meta.walkSurface.boxFlags),
          discGeom: viewF32(binBuf, meta.walkSurface.discGeom),
          discLife: viewU32(binBuf, meta.walkSurface.discLife),
          discFlags: viewU8(binBuf, meta.walkSurface.discFlags),
          ringGeom: viewF32(binBuf, meta.walkSurface.ringGeom),
          ringLife: viewU32(binBuf, meta.walkSurface.ringLife),
          ringFlags: viewU8(binBuf, meta.walkSurface.ringFlags),
          polyMeta: viewF32(binBuf, meta.walkSurface.polyMeta),
          polyPts: viewF32(binBuf, meta.walkSurface.polyPts),
          polyLife: viewU32(binBuf, meta.walkSurface.polyLife),
          polyFlags: viewU8(binBuf, meta.walkSurface.polyFlags),
        }
      : undefined,
    nav: {
      nodes: viewF32(binBuf, meta.nav.nodes),
      edges: viewU32(binBuf, meta.nav.edges),
      edgeLife: viewF32(binBuf, meta.nav.edgeLife),
    },
    pois: meta.pois,
    homes: meta.homes,
    lots: {
      f: viewF32(binBuf, meta.lots.f),
      district: viewI32(binBuf, meta.lots.district),
      street: viewI32(binBuf, meta.lots.street),
      trade: meta.lotTrades,
      works: viewU8(binBuf, meta.lots.works),
      name: meta.lotNames,
      story: meta.lotStories,
    },
    districts: meta.districts,
    streetNames: meta.streetNames,
    sites: meta.sites,
    atlas: meta.atlas,
    gates: meta.gates,
    gateList: meta.gateList,
    labels: meta.labels,
    extent: meta.extent,
    voxel: meta.voxel,
    seaLevel: meta.seaLevel,
    biome: meta.biome,
    stats: meta.stats,
    audit: {
      streets: [],
      districts: [],
      constrained: false,
      demand: meta.stats.buildings,
    },
  }
}

/** Fetch the canonical networked world state (manifest + authoritative clock) for Rome. */
export async function fetchBakedWorldState(citySlug = 'rome'): Promise<BakedWorldStatePayload> {
  const res = await fetch(withBasePath(`/api/${encodeURIComponent(citySlug)}/world`), { cache: 'no-store' })
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(`Canonical world state unavailable (${res.status}): ${text || res.statusText}`)
  }
  return (await res.json()) as BakedWorldStatePayload
}

async function decodeBakedResponseBuffer(res: Response, url: string): Promise<ArrayBuffer> {
  const raw = await res.arrayBuffer()
  const u8 = new Uint8Array(raw)
  const isGzip =
    res.headers.get('x-baked-encoding') === 'gzip' ||
    (u8.byteLength >= 2 && u8[0] === 0x1f && u8[1] === 0x8b)
  if (isGzip) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error(`Browser lacks DecompressionStream('gzip') required to decode canonical asset ${url}`)
    }
    const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))
    return new Response(stream).arrayBuffer()
  }
  return raw
}

/** Fetch and unpack a canonical pre-baked era bundle from the networked asset server. */
export async function fetchBakedEra(
  manifest: BakedCityManifest,
  assetBaseUrl: string,
  eraId: string,
): Promise<GeneratedCity> {
  const entry = manifest.eras.find(e => e.id === eraId)
  if (!entry) {
    throw new Error(
      `Canonical baked era "${eraId}" is missing from ${manifest.city} manifest. Run \`pnpm bake:${manifest.city} --era ${eraId}\` offline to generate it.`,
    )
  }
  const v = encodeURIComponent(`${entry.sha256.slice(0, 12)}-gz2`)
  const metaUrl = `${assetBaseUrl}/${entry.metaPath}?v=${v}`
  const binUrl = `${assetBaseUrl}/${entry.binPath}?v=${v}`
  const [metaRes, binRes] = await Promise.all([fetch(metaUrl), fetch(binUrl)])
  if (!metaRes.ok) {
    throw new Error(`Failed to fetch canonical era metadata ${metaUrl} (${metaRes.status})`)
  }
  if (!binRes.ok) {
    throw new Error(`Failed to fetch canonical era binary ${binUrl} (${binRes.status})`)
  }
  const [metaBuf, binBuf] = await Promise.all([
    decodeBakedResponseBuffer(metaRes, metaUrl),
    decodeBakedResponseBuffer(binRes, binUrl),
  ])
  const meta = JSON.parse(new TextDecoder().decode(metaBuf)) as BakedEraMeta
  return unpackBakedEra(meta, binBuf, detailFile => `${assetBaseUrl}/${entry.id}/chunks/${detailFile}?v=${v}`)
}

/** Fetch and unpack a single close-up chunk's canonical base mesh + near/detail solids. */
export async function fetchBakedChunkDetail(url: string): Promise<BakedChunkDetailPayload> {
  const res = await fetch(url)
  if (!res.ok) {
    throw new Error(`Failed to fetch baked chunk detail ${url} (${res.status})`)
  }
  return unpackChunkDetail(await decodeBakedResponseBuffer(res, url))
}
