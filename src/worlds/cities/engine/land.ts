// The land the city stands on and the countryside around it, to the horizon: what covers the ground in
// each era (fields, vineyards, olive groves, pasture, woods, marsh, scrub) and the trees, by species.
// Built-up ground and gardens are painted over it with their years, so the city spreads over its fields.
import type { V2 } from './geo'
import { pointInPolygon } from './geo'
import type { Ground } from './ground'
import type { Obstacles } from './obstacles'
import { cellNoise, type Rng } from './rng'
import { mix, rgb, shade, type MeshData, type Solid } from './solids'
import { ALWAYS, type Life } from './time'
import type { Biome, CountrysideKind, Era, TreeKind } from './types'

// --- colors of the land ---------------------------------------------------------------------------

interface BiomeLook {
  grass: string; dry: string; soil: string; rock: string; sand: string; marsh: string; forestFloor: string
  trees: TreeKind[]; riverTrees: TreeKind[]
  countryside: Partial<Record<CountrysideKind, number>>
}

export const BIOMES: Record<Biome, BiomeLook> = {
  mediterranean: {
    grass: '#93984e', dry: '#c0a75e', soil: '#a58560', rock: '#a59c8a', sand: '#d8c9a0', marsh: '#6f7a4a', forestFloor: '#5f6f3a',
    trees: ['stone_pine', 'holm_oak', 'cypress', 'olive', 'oak'], riverTrees: ['poplar', 'willow', 'plane'],
    countryside: { field: 0.35, olive: 0.15, vineyard: 0.15, pasture: 0.15, scrub: 0.1, forest: 0.1 },
  },
  temperate: {
    grass: '#7a9f4c', dry: '#a5a860', soil: '#7d6448', rock: '#8e8a80', sand: '#cfc29a', marsh: '#5f7048', forestFloor: '#4f6a36',
    trees: ['oak', 'beech', 'elm', 'linden', 'birch'], riverTrees: ['willow', 'poplar', 'elm'],
    countryside: { field: 0.45, pasture: 0.25, forest: 0.2, orchard: 0.05, marsh: 0.05 },
  },
  continental: {
    grass: '#7fa04f', dry: '#a8a662', soil: '#6f5a40', rock: '#8a8478', sand: '#cdbf98', marsh: '#5c6c44', forestFloor: '#4a6232',
    trees: ['oak', 'birch', 'spruce', 'linden', 'maple'], riverTrees: ['willow', 'poplar'],
    countryside: { field: 0.5, pasture: 0.2, forest: 0.25, marsh: 0.05 },
  },
  desert: {
    grass: '#a9a466', dry: '#cdb98a', soil: '#b79a70', rock: '#b8a48a', sand: '#e0cc9a', marsh: '#7a8450', forestFloor: '#7f8a4a',
    trees: ['date_palm', 'tamarisk', 'acacia', 'sycamore_fig'], riverTrees: ['date_palm', 'tamarisk', 'sycamore_fig'],
    countryside: { field: 0.25, desert: 0.6, orchard: 0.1, marsh: 0.05 },
  },
  steppe: {
    grass: '#a3a463', dry: '#c2b47e', soil: '#a08462', rock: '#a09582', sand: '#d6c69c', marsh: '#6f7a4a', forestFloor: '#6a7440',
    trees: ['elm', 'poplar', 'mulberry', 'shrub'], riverTrees: ['poplar', 'willow', 'elm'],
    countryside: { field: 0.45, pasture: 0.35, scrub: 0.15, orchard: 0.05 },
  },
  tropical: {
    grass: '#6f9a48', dry: '#93a056', soil: '#8a5e40', rock: '#857c6c', sand: '#d9c99b', marsh: '#4f6a3e', forestFloor: '#3f6030',
    trees: ['ceiba', 'fan_palm', 'fig', 'acacia'], riverTrees: ['fan_palm', 'ceiba'],
    countryside: { field: 0.3, forest: 0.45, pasture: 0.15, marsh: 0.1 },
  },
  subtropical: {
    grass: '#78a84a', dry: '#a3a95c', soil: '#8a6a48', rock: '#8a8478', sand: '#d2c49c', marsh: '#5a6e46', forestFloor: '#476638',
    trees: ['japanese_pine', 'cherry', 'maple', 'bamboo', 'mulberry', 'ginkgo'], riverTrees: ['willow', 'bamboo'],
    countryside: { field: 0.3, paddy: 0.3, forest: 0.3, orchard: 0.1 },
  },
  highland: {
    grass: '#8aa852', dry: '#b0ab68', soil: '#8a7058', rock: '#958c7c', sand: '#cdbf98', marsh: '#5f7048', forestFloor: '#516a3a',
    // native trees only: eucalyptus came to Mexico from Australia in the 1860s (modern eras list it themselves)
    trees: ['ahuehuete', 'oak', 'fir', 'willow', 'cypress'], riverTrees: ['ahuehuete', 'willow'],
    countryside: { field: 0.45, pasture: 0.25, forest: 0.2, marsh: 0.1 },
  },
  boreal: {
    grass: '#7f9a56', dry: '#9c9d66', soil: '#6a5640', rock: '#85827a', sand: '#c9bd98', marsh: '#566a44', forestFloor: '#3f5a30',
    trees: ['spruce', 'fir', 'birch', 'larch'], riverTrees: ['birch', 'willow'],
    countryside: { field: 0.3, pasture: 0.2, forest: 0.45, marsh: 0.05 },
  },
}

/** the colors a kind of land shows in a parcel (one is picked per parcel) */
function parcelColors(kind: CountrysideKind, b: BiomeLook): string[] {
  switch (kind) {
    case 'field': return ['#d4bf74', '#c9b062', '#a7b25a', '#93a650', '#9a7a52', '#b49c68', mix(b.grass, '#d4bf74', 0.4)]
    case 'pasture': return [b.grass, shade(b.grass, 1.06), mix(b.grass, b.dry, 0.3)]
    case 'vineyard': return [mix(b.soil, b.grass, 0.25), mix(b.soil, b.grass, 0.4)]
    case 'orchard': return [shade(b.grass, 0.97), mix(b.grass, b.dry, 0.2)]
    case 'olive': return [mix(b.dry, b.soil, 0.25), mix(b.dry, b.grass, 0.3)]
    case 'forest': return [b.forestFloor, shade(b.forestFloor, 0.93)]
    case 'marsh': return [b.marsh, shade(b.marsh, 0.9), mix(b.marsh, '#5f7f8f', 0.25)]
    case 'scrub': return [mix(b.dry, b.grass, 0.5), mix(b.dry, b.rock, 0.3)]
    case 'desert': return [b.sand, shade(b.sand, 0.95), mix(b.sand, b.rock, 0.2)]
    case 'paddy': return ['#7fa36a', '#86a89a', '#93b070']
    case 'suburb': return [mix(b.grass, '#a8a49a', 0.45), mix(b.grass, '#b0a898', 0.35)]
  }
}

// --- ground cover through time ----------------------------------------------------------------------

/**
 * What covers each ground vertex: the era's countryside, and up to two later or earlier coverings
 * (built-up ground, a garden, a street) each with its years. The shader picks the one that applies.
 */
export class GroundCover {
  readonly base: Uint8Array
  readonly c1: Uint8Array
  readonly c2: Uint8Array
  readonly l1: Float32Array
  readonly l2: Float32Array
  private p1: Int8Array
  private p2: Int8Array

  constructor(readonly ground: Ground, private w0: number, private w1: number) {
    const n = ground.n * ground.n
    this.base = new Uint8Array(n * 3)
    this.c1 = new Uint8Array(n * 3)
    this.c2 = new Uint8Array(n * 3)
    this.l1 = new Float32Array(n * 2).fill(ALWAYS)
    this.l2 = new Float32Array(n * 2).fill(ALWAYS)
    this.p1 = new Int8Array(n).fill(-1)
    this.p2 = new Int8Array(n).fill(-1)
  }

  setBase(k: number, hex: string) {
    const [r, g, b] = rgb(hex)
    this.base[k * 3] = r; this.base[k * 3 + 1] = g; this.base[k * 3 + 2] = b
  }

  private overlap(from: number, to: number) {
    return Math.max(0, Math.min(to, this.w1) - Math.max(from, this.w0))
  }

  /** cover one vertex with a color for some years; higher priority wins where two coverings compete */
  cover(k: number, hex: string, life: Life, priority: number) {
    const from = life.from, to = life.to
    if (this.overlap(from, to) <= 0) return
    const [r, g, b] = rgb(hex)
    const put = (c: Uint8Array, l: Float32Array, p: Int8Array) => {
      c[k * 3] = r; c[k * 3 + 1] = g; c[k * 3 + 2] = b
      l[k * 2] = from; l[k * 2 + 1] = to
      p[k] = priority
    }
    const same1 = this.l1[k * 2] === from && this.l1[k * 2 + 1] === to
    const same2 = this.l2[k * 2] === from && this.l2[k * 2 + 1] === to
    if (this.p1[k] < 0 || (same1 && priority >= this.p1[k])) return put(this.c1, this.l1, this.p1)
    if (same1) return
    if (this.p2[k] < 0 || (same2 && priority >= this.p2[k])) return put(this.c2, this.l2, this.p2)
    if (same2) return
    // both slots taken: replace the weaker of the two, if this one is stronger
    const s1 = this.p1[k] * 1e6 + this.overlap(this.l1[k * 2], this.l1[k * 2 + 1])
    const s2 = this.p2[k] * 1e6 + this.overlap(this.l2[k * 2], this.l2[k * 2 + 1])
    const mine = priority * 1e6 + this.overlap(from, to)
    if (s1 <= s2 && mine > s1) put(this.c1, this.l1, this.p1)
    else if (s2 < s1 && mine > s2) put(this.c2, this.l2, this.p2)
  }

  coverPoly(poly: V2[], hex: string, life: Life, priority: number, vary = 0) {
    const g = this.ground
    let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity
    for (const [x, z] of poly) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z) }
    const half = g.size / 2
    const i0 = Math.max(0, Math.floor((minX + half) / g.cell)), i1 = Math.min(g.n - 1, Math.ceil((maxX + half) / g.cell))
    const j0 = Math.max(0, Math.floor((minZ + half) / g.cell)), j1 = Math.min(g.n - 1, Math.ceil((maxZ + half) / g.cell))
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const x = -half + i * g.cell, z = -half + j * g.cell
        if (!pointInPolygon([x, z], poly)) continue
        this.cover(j * g.n + i, vary ? shade(hex, 1 + (cellNoise(i, j, 7) - 0.5) * vary) : hex, life, priority)
      }
    }
  }

  coverLine(pts: V2[], width: number, hex: string, life: Life, priority: number) {
    const g = this.ground
    const half = g.size / 2
    for (let s = 1; s < pts.length; s++) {
      const a = pts[s - 1], b = pts[s]
      const len = Math.hypot(b[0] - a[0], b[1] - a[1])
      const steps = Math.max(1, Math.ceil(len / (g.cell * 0.5)))
      for (let t = 0; t <= steps; t++) {
        const x = a[0] + ((b[0] - a[0]) * t) / steps, z = a[1] + ((b[1] - a[1]) * t) / steps
        const r = Math.max(1, Math.ceil(width / 2 / g.cell))
        const ci = Math.round((x + half) / g.cell), cj = Math.round((z + half) / g.cell)
        for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
          const i = ci + di, j = cj + dj
          if (i < 0 || j < 0 || i >= g.n || j >= g.n) continue
          const vx = -half + i * g.cell, vz = -half + j * g.cell
          if (Math.hypot(vx - x, vz - z) <= width / 2 + g.cell * 0.3) this.cover(j * g.n + i, hex, life, priority)
        }
      }
    }
  }
}

// --- the countryside ----------------------------------------------------------------------------------

export interface TreeInstance { kind: TreeKind; x: number; y: number; z: number; s: number; r: number; from: number; to: number }

export interface Countryside {
  trees: TreeInstance[]
  /** rows of vines and crops, as solids for the city mesh */
  solids: Solid[]
  /** the parcels, for their fences, herds and haystacks (props.ts), with the years they lie open */
  parcels: { kind: CountrysideKind; c: V2; w: number; d: number; rot: number; life: Life }[]
  /** the years a spot of the countryside stays open (until a quarter is built over it), or null if it never is in the era */
  lifeAt: (p: V2) => Life | null
}

interface CountrysideInput {
  ground: Ground
  cover: GroundCover
  obstacles: Obstacles
  biome: BiomeLook
  era: Era
  /** areas built up at some time in the window, with their years: no fields there while they stand */
  builtUp: { poly: V2[]; life: Life }[]
  /** water outlines and river lines (no fields, trees along the banks) */
  rivers: { pts: V2[]; width: number }[]
  /** how far the detailed land reaches */
  extent: number
  window: [number, number]
  rng: Rng
  maxTrees: number
}

/** Lay out the era's countryside in parcels shaped by the terrain, and plant it */
export function countryside(inp: CountrysideInput): Countryside {
  const { ground, cover, biome, era, rng, extent } = inp
  const shares = { ...(era.countryside ?? biome.countryside) }
  const kinds = Object.keys(shares) as CountrysideKind[]
  const trees: TreeInstance[] = []
  const solids: Solid[] = []
  const parcels: Countryside['parcels'] = []
  const eraTrees = era.trees?.length ? era.trees : biome.trees
  const half = ground.size / 2

  // natural ground first: grass, drier on slopes and heights, rock on cliffs, sand by the water
  for (let j = 0; j < ground.n; j++) {
    for (let i = 0; i < ground.n; i++) {
      const x = -half + i * ground.cell, z = -half + j * ground.cell
      const slope = ground.slope(x, z)
      const n = cellNoise(Math.floor(x / 90), Math.floor(z / 90), 3)
      let c = mix(biome.grass, biome.dry, Math.min(1, slope * 1.6 + n * 0.25))
      if (slope > 0.55) c = mix(c, biome.rock, Math.min(1, (slope - 0.55) * 2))
      // sand along the shore and under the shallows
      const sea = ground.seaLevel()
      if (sea !== null && ground.h[j * ground.n + i] < sea + 1.5) c = biome.sand
      cover.setBase(j * ground.n + i, shade(c, 0.97 + cellNoise(i, j, 11) * 0.06))
    }
  }

  // parcels on a jittered grid, turned to the lie of the land
  const size = era.culture === 'modern' || era.culture === 'industrial' || era.culture === 'future' ? 150 : 95
  const regionAngle = rng() * Math.PI
  const cs = Math.cos(regionAngle), sn = Math.sin(regionAngle)
  const lim = extent * 1.42
  // the rivers' and shores' segments in cells of 200 m, so a parcel tests only the segments near it
  const RC = 200
  const riverCells = new Map<number, [V2, V2, number][]>()
  for (const r of inp.rivers) {
    for (let i = 1; i < r.pts.length; i++) {
      const a = r.pts[i - 1], b = r.pts[i]
      const x0 = Math.floor((Math.min(a[0], b[0]) - 150) / RC), x1 = Math.floor((Math.max(a[0], b[0]) + 150) / RC)
      const z0 = Math.floor((Math.min(a[1], b[1]) - 150) / RC), z1 = Math.floor((Math.max(a[1], b[1]) + 150) / RC)
      for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
        const k = (x + 32768) * 65536 + (z + 32768)
        const l = riverCells.get(k)
        if (l) l.push([a, b, r.width]); else riverCells.set(k, [[a, b, r.width]])
      }
    }
  }
  const nearRiver = (p: V2, d: number) => (riverCells.get((Math.floor(p[0] / RC) + 32768) * 65536 + (Math.floor(p[1] / RC) + 32768)) ?? [])
    .some(([a, b, width]) => segDist(p, a, b) < width / 2 + d)
  for (let u = -lim; u < lim; u += size) {
    for (let v = -lim; v < lim; v += size * rng.range(0.55, 0.85)) {
      const w = size * rng.range(0.75, 1.05), d = size * rng.range(0.45, 0.8)
      const cu = u + rng.range(-8, 8), cv = v + rng.range(-8, 8)
      const c: V2 = [cu * cs - cv * sn, cu * sn + cv * cs]
      if (Math.abs(c[0]) > half - 10 || Math.abs(c[1]) > half - 10) continue
      if (ground.wet(c[0], c[1])) continue
      const slope = ground.slope(c[0], c[1])
      const wet = nearRiver(c, 120)
      // suitability: ploughland on gentle ground, woods and scrub on steep, marsh by slow water
      const weight = (k: CountrysideKind) => {
        const s = shares[k] ?? 0
        if (!s) return 0
        switch (k) {
          case 'field': case 'paddy': return s * (slope < 0.18 ? 1.4 : slope < 0.3 ? 0.6 : 0.1)
          case 'vineyard': case 'olive': case 'orchard': return s * (slope < 0.4 ? 1 : 0.3)
          case 'forest': return s * (0.5 + slope * 3)
          case 'scrub': return s * (0.4 + slope * 2)
          case 'marsh': return s * (wet && slope < 0.08 ? 6 : 0.05)
          case 'desert': return s * (wet ? 0.1 : 1.2)
          default: return s
        }
      }
      let total = 0
      for (const k of kinds) total += weight(k)
      if (total <= 0) continue
      let pick = rng() * total, kind: CountrysideKind = kinds[0]
      for (const k of kinds) { if ((pick -= weight(k)) <= 0) { kind = k; break } }
      const poly = rectPoly(c, w, d, regionAngle)
      // countryside is the base; built-up areas paint over it in their years
      // a calm patchwork, after Townscaper's limited palette: each parcel's color drawn part way toward the
      // natural ground, so from above the fields read as gentle variation rather than speckle
      const col = mix(rng.pick(parcelColors(kind, biome)), biome.grass, kind === 'field' || kind === 'vineyard' || kind === 'olive' ? 0.3 : 0.15)
      paintBase(cover, poly, col)
      plantParcel(trees, inp, kind, poly, c, w, d, regionAngle, eraTrees)
      // rows of crops drawn where they can be seen from the city (beyond, the parcels' colours carry them)
      const seen = Math.hypot(c[0], c[1]) < extent * 0.95
      if (seen && (kind === 'vineyard' || (kind === 'field' && rng.chance(0.65)) || kind === 'paddy')) rows(solids, inp, kind, c, w, d, regionAngle)
      const life = rowLife(inp, c)
      if (life) parcels.push({ kind, c, w, d, rot: regionAngle, life })
    }
  }

  // trees along the rivers and the edges of fields
  for (const r of inp.rivers) {
    for (let i = 1; i < r.pts.length; i++) {
      const a = r.pts[i - 1], b = r.pts[i]
      const len = Math.hypot(b[0] - a[0], b[1] - a[1])
      for (let t = 0; t < len; t += rng.range(9, 26)) {
        const k = t / len
        const nx = -(b[1] - a[1]) / len, nz = (b[0] - a[0]) / len
        for (const side of [-1, 1]) {
          if (!rng.chance(0.55)) continue
          const off = r.width / 2 + rng.range(6, 22)
          addTree(trees, inp, rng.pick(biome.riverTrees), [a[0] + (b[0] - a[0]) * k + nx * off * side, a[1] + (b[1] - a[1]) * k + nz * off * side])
        }
      }
    }
  }
  return { trees, solids, parcels, lifeAt: p => rowLife(inp, p) }
}

/** vines on their trellises, or a standing crop, in rows across a parcel */
function rows(solids: Solid[], inp: CountrysideInput, kind: CountrysideKind, c: V2, w: number, d: number, rot: number) {
  const { rng, ground } = inp
  const gap = kind === 'vineyard' ? 3.2 : 2.4
  const cs = Math.cos(rot), sn = Math.sin(rot)
  const color = kind === 'vineyard' ? '#6f8a3e' : kind === 'paddy' ? '#8fb070' : rng.pick(['#c9b062', '#d4bf74', '#a7b25a'])
  const h = kind === 'vineyard' ? 1.3 : kind === 'paddy' ? 0.35 : 0.8
  for (let v = -d / 2 + gap; v < d / 2 - gap / 2; v += gap) {
    const x = c[0] - v * sn, z = c[1] + v * cs
    const len = w - 4
    // a row stands until something is built over its middle
    const life = rowLife(inp, [x, z])
    if (!life) continue
    const y = Math.min(ground.height(x + cs * len / 2, z + sn * len / 2), ground.height(x - cs * len / 2, z - sn * len / 2), ground.height(x, z))
    solids.push({ t: 'box', x, y: y - 0.1, z, w: len, d: kind === 'vineyard' ? 0.9 : 1.4, h, rot, c: shade(color, rng.range(0.92, 1.06)), surf: { k: 8 }, life, g: y, detail: kind !== 'vineyard' })
  }
}

/** the built-up areas in cells of 200 m, worked out once per countryside */
const builtIndex = new WeakMap<CountrysideInput, Map<number, CountrysideInput['builtUp']>>()
function builtNear(inp: CountrysideInput, p: V2): CountrysideInput['builtUp'] {
  let idx = builtIndex.get(inp)
  if (!idx) {
    idx = new Map()
    for (const b of inp.builtUp) {
      if (b.life.to <= inp.window[0]) continue
      const bb = boxOf(b.poly)
      for (let i = Math.floor(bb[0] / 200); i <= Math.floor(bb[2] / 200); i++) {
        for (let j = Math.floor(bb[1] / 200); j <= Math.floor(bb[3] / 200); j++) {
          const k = (i + 32768) * 65536 + (j + 32768), l = idx.get(k)
          if (l) l.push(b); else idx.set(k, [b])
        }
      }
    }
    builtIndex.set(inp, idx)
  }
  return idx.get((Math.floor(p[0] / 200) + 32768) * 65536 + (Math.floor(p[1] / 200) + 32768)) ?? []
}

function rowLife(inp: CountrysideInput, p: V2): { begun: number; from: number; to: number } | null {
  let to = ALWAYS
  for (const b of builtNear(inp, p)) {
    const bb = boxOf(b.poly)
    if (b.life.to <= inp.window[0] || p[0] < bb[0] || p[0] > bb[2] || p[1] < bb[1] || p[1] > bb[3] || !pointInPolygon(p, b.poly)) continue
    if (b.life.begun <= inp.window[0]) return null
    to = Math.min(to, b.life.begun)
  }
  const end = inp.obstacles.until([p], { begun: inp.window[0], from: inp.window[0], to })
  return end === null ? null : { begun: -ALWAYS, from: -ALWAYS, to: end }
}

const boxes = new WeakMap<V2[], [number, number, number, number]>()
/** an outline's bounding box (minX, minZ, maxX, maxZ), worked out once */
function boxOf(poly: V2[]): [number, number, number, number] {
  let b = boxes.get(poly)
  if (!b) {
    b = [Infinity, Infinity, -Infinity, -Infinity]
    for (const [x, z] of poly) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], z); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], z) }
    boxes.set(poly, b)
  }
  return b
}

function plantParcel(trees: TreeInstance[], inp: CountrysideInput, kind: CountrysideKind, poly: V2[], c: V2, w: number, d: number, rot: number, eraTrees: TreeKind[]) {
  const { rng } = inp
  const along = (fn: (p: V2) => void, rowGap: number, step: number) => {
    const cs = Math.cos(rot), sn = Math.sin(rot)
    for (let v = -d / 2 + rowGap / 2; v < d / 2; v += rowGap) {
      for (let u = -w / 2 + step / 2; u < w / 2; u += step) {
        fn([c[0] + u * cs - v * sn + rng.range(-0.6, 0.6), c[1] + u * sn + v * cs + rng.range(-0.6, 0.6)])
      }
    }
  }
  switch (kind) {
    case 'olive': along(p => addTree(trees, inp, 'olive', p, 0.8), 11, 11); break
    case 'orchard': along(p => addTree(trees, inp, rng.pick(['citrus', 'fig', 'cherry', 'mulberry'].filter(t => eraTrees.includes(t as TreeKind)) as TreeKind[]) ?? 'fig', p, 0.75), 9, 9); break
    case 'vineyard': break // drawn as rows of vines
    case 'forest': {
      const n = Math.round((w * d) / 260)
      for (let i = 0; i < n; i++) addTree(trees, inp, rng.pick(eraTrees), inPoly(c, w, d, rot, rng), rng.range(0.9, 1.35))
      break
    }
    case 'scrub': {
      const n = Math.round((w * d) / 1600)
      for (let i = 0; i < n; i++) addTree(trees, inp, rng.chance(0.6) ? 'shrub' : rng.pick(eraTrees), inPoly(c, w, d, rot, rng), rng.range(0.6, 1))
      break
    }
    case 'pasture': case 'field': {
      // a lone tree or two, and hedges in temperate lands
      if (rng.chance(0.3)) addTree(trees, inp, rng.pick(eraTrees), inPoly(c, w, d, rot, rng))
      break
    }
    case 'marsh': {
      const n = Math.round((w * d) / 1400)
      for (let i = 0; i < n; i++) addTree(trees, inp, rng.chance(0.7) ? 'shrub' : 'willow', inPoly(c, w, d, rot, rng), rng.range(0.5, 0.9))
      break
    }
    default: break
  }
  void poly
}

function addTree(trees: TreeInstance[], inp: CountrysideInput, kind: TreeKind, p: V2, scale = 1) {
  if (trees.length >= inp.maxTrees) return
  const half = inp.ground.size / 2
  if (Math.abs(p[0]) > half - 4 || Math.abs(p[1]) > half - 4) return
  if (inp.ground.wet(p[0], p[1])) return
  // a tree stands until something is built over it: a district, a landmark, a street, water
  let to = ALWAYS
  for (const b of inp.builtUp) {
    const bb = boxOf(b.poly)
    if (b.life.to <= inp.window[0] || p[0] < bb[0] || p[0] > bb[2] || p[1] < bb[1] || p[1] > bb[3] || !pointInPolygon(p, b.poly)) continue
    if (b.life.begun <= inp.window[0]) return
    to = Math.min(to, b.life.begun)
  }
  const end = inp.obstacles.until([p], { begun: inp.window[0], from: inp.window[0], to })
  if (end === null) return
  trees.push({ kind, x: p[0], y: inp.ground.height(p[0], p[1]), z: p[1], s: scale * inp.rng.range(0.8, 1.2), r: inp.rng() * Math.PI * 2, from: -ALWAYS, to: end })
}

function paintBase(cover: GroundCover, poly: V2[], hex: string) {
  const g = cover.ground
  const half = g.size / 2
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity
  for (const [x, z] of poly) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z) }
  const i0 = Math.max(0, Math.floor((minX + half) / g.cell)), i1 = Math.min(g.n - 1, Math.ceil((maxX + half) / g.cell))
  const j0 = Math.max(0, Math.floor((minZ + half) / g.cell)), j1 = Math.min(g.n - 1, Math.ceil((maxZ + half) / g.cell))
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const x = -half + i * g.cell, z = -half + j * g.cell
    if (pointInPolygon([x, z], poly)) cover.setBase(j * g.n + i, shade(hex, 0.97 + cellNoise(i, j, 5) * 0.06))
  }
}

function rectPoly(c: V2, w: number, d: number, rot: number): V2[] {
  const cs = Math.cos(rot), sn = Math.sin(rot)
  return ([[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]] as V2[]).map(([u, v]) => [c[0] + u * cs - v * sn, c[1] + u * sn + v * cs] as V2)
}

function inPoly(c: V2, w: number, d: number, rot: number, rng: Rng): V2 {
  const u = rng.range(-w / 2, w / 2), v = rng.range(-d / 2, d / 2)
  return [c[0] + u * Math.cos(rot) - v * Math.sin(rot), c[1] + u * Math.sin(rot) + v * Math.cos(rot)]
}

function segDist(p: V2, a: V2, b: V2): number {
  const dx = b[0] - a[0], dz = b[1] - a[1]
  const L2 = dx * dx + dz * dz || 1
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L2))
  return Math.hypot(p[0] - (a[0] + dx * t), p[1] - (a[1] + dz * t))
}

// --- ground meshes -------------------------------------------------------------------------------------

export interface GroundMesh {
  positions: Float32Array
  /** the era's countryside color, and two coverings with their years */
  base: Uint8Array
  c1: Uint8Array
  c2: Uint8Array
  l1: Float32Array
  l2: Float32Array
  indices: Uint32Array
}

/** The ground as one indexed grid; the shader picks each triangle's color for the year */
export function groundMesh(cover: GroundCover): GroundMesh {
  const g = cover.ground
  const n = g.n, half = g.size / 2
  const positions = new Float32Array(n * n * 3)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i
    positions[k * 3] = -half + i * g.cell
    positions[k * 3 + 1] = g.h[k]
    positions[k * 3 + 2] = -half + j * g.cell
  }
  const indices = new Uint32Array((n - 1) * (n - 1) * 6)
  let o = 0
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
    const a = j * n + i, b = a + 1, c = a + n + 1, d = a + n
    // alternate the diagonal so the facets don't all lean one way
    if ((i + j) % 2) { indices.set([a, d, c, a, c, b], o) } else { indices.set([a, d, b, b, d, c], o) }
    o += 6
  }
  return { positions, base: cover.base, c1: cover.c1, c2: cover.c2, l1: cover.l1, l2: cover.l2, indices }
}

/**
 * The land beyond the detailed city, out to the horizon: real heights where the plan has them (the
 * far terrain), otherwise the edge of the near ground carried outward into gentle hills; colored in
 * the era's countryside, fading into the haze.
 */
export function farLand(ground: Ground, biome: BiomeLook, era: Era, rng: Rng, seaLevel: number | null, far?: { size_m: number; n: number; heights: number[] }): MeshData {
  const inner = ground.size / 2
  const outer = Math.max(inner * 8, 24000)
  const rings = 26, seg = 96
  const shares = era.countryside ?? biome.countryside
  const kinds = Object.keys(shares) as CountrysideKind[]
  const pos: number[] = [], col: number[] = [], idx: number[] = []
  const edgeHeight = (a: number) => {
    // the near ground's height where this direction leaves it
    const x = Math.cos(a) * inner * 0.995, z = Math.sin(a) * inner * 0.995
    const k = Math.max(Math.abs(x), Math.abs(z)) / (inner * 0.995)
    return ground.height(x / k, z / k)
  }
  const farHeight = (x: number, z: number): number | null => {
    if (!far || far.n < 2) return null
    const fi = ((x + far.size_m / 2) / far.size_m) * (far.n - 1), fj = ((z + far.size_m / 2) / far.size_m) * (far.n - 1)
    if (fi < 0 || fj < 0 || fi > far.n - 1 || fj > far.n - 1) return null
    const i = Math.min(far.n - 2, Math.floor(fi)), j = Math.min(far.n - 2, Math.floor(fj)), tx = fi - i, tz = fj - j
    const h = (a: number, b: number) => far.heights[(j + b) * far.n + (i + a)]
    return (h(0, 0) * (1 - tx) + h(1, 0) * tx) * (1 - tz) + (h(0, 1) * (1 - tx) + h(1, 1) * tx) * tz - ground.base
  }
  const vRow: number[][] = []
  for (let r = 0; r <= rings; r++) {
    const t = r / rings
    // rings closer together near the city
    const rad = inner * 0.98 + (outer - inner) * t * t
    const row: number[] = []
    for (let s = 0; s < seg; s++) {
      const a = (s / seg) * Math.PI * 2
      let x = Math.cos(a) * rad, z = Math.sin(a) * rad
      if (r === 0) {
        // the inner ring follows the square edge of the near ground
        const k = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)))
        x = (Math.cos(a) / k) * inner * 0.995
        z = (Math.sin(a) / k) * inner * 0.995
      }
      let y = r === 0 ? edgeHeight(a) : (farHeight(x, z) ?? (edgeHeight(a) * (1 - t) + hills(x, z) * Math.min(1, t * 3)))
      // the sea, and land at its level (elevation datasets give the sea a flat 0)
      if (seaLevel !== null && y < seaLevel + 0.5) y = seaLevel - 1.5
      row.push(pos.length / 3)
      pos.push(x, y, z)
      // countryside color by noise-made parcels, darker woods on the heights
      const cell = cellNoise(Math.floor(x / 700), Math.floor(z / 700), 9)
      let pick = cell * kinds.reduce((s0, k) => s0 + (shares[k] ?? 0), 0), kind: CountrysideKind = kinds[0] ?? 'pasture'
      for (const k of kinds) { if ((pick -= shares[k] ?? 0) <= 0) { kind = k; break } }
      let c = parcelColors(kind, biome)[Math.floor(cellNoise(Math.floor(x / 300), Math.floor(z / 300), 4) * 3) % 2]
      if (y > 180) c = mix(c, biome.forestFloor, Math.min(0.7, (y - 180) / 400))
      if (seaLevel !== null && y <= seaLevel - 1) c = biome.sand
      const [cr, cg, cb] = rgb(shade(c, 0.96 + rng() * 0.06))
      col.push(cr, cg, cb)
    }
    vRow.push(row)
  }
  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < seg; s++) {
      const a = vRow[r][s], b = vRow[r][(s + 1) % seg], c = vRow[r + 1][(s + 1) % seg], d = vRow[r + 1][s]
      idx.push(a, d, c, a, c, b)
    }
  }
  const nV = pos.length / 3
  return {
    positions: new Float32Array(pos), colors: new Uint8Array(col), surf: new Uint8Array(nV * 4), base: new Float32Array(nV),
    // (the far land always stands: its material reads no lifetimes)
    lifeId: new Float32Array(nV),
    indices: new Uint32Array(idx),
  }
}

/** low rolling hills from layered noise, for land with no measured heights */
function hills(x: number, z: number): number {
  let h = 0, amp = 60, f = 1 / 4000
  for (let o = 0; o < 4; o++) {
    h += (smoothNoise(x * f, z * f, o) - 0.5) * amp
    amp *= 0.45
    f *= 2.3
  }
  return h + 20
}

function smoothNoise(x: number, z: number, seed: number): number {
  const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j
  const s = (t: number) => t * t * (3 - 2 * t)
  const a = cellNoise(i, j, seed), b = cellNoise(i + 1, j, seed), c = cellNoise(i, j + 1, seed), d = cellNoise(i + 1, j + 1, seed)
  return (a * (1 - s(fx)) + b * s(fx)) * (1 - s(fz)) + (c * (1 - s(fx)) + d * s(fx)) * s(fz)
}
