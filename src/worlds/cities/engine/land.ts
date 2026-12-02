// The land the city stands on and the countryside around it, to the horizon: what covers the ground in
// each era (fields, vineyards, olive groves, pasture, woods, marsh, scrub) and the trees, by species.
// Built-up ground and gardens are painted over it with their years, so the city spreads over its fields.
import type { V2 } from './geo'
import { pointInPolygon } from './geo'
import type { Ground } from './ground'
import type { Obstacles } from './obstacles'
import { romanCampagnaHeight } from './romanTerrain'
import { cellNoise, type Rng } from './rng'
import { MASONRY, mix, rgb, shade, SURF, type MeshData, type Solid } from './solids'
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
    grass: '#7c9a4c', dry: '#c3ad68', soil: '#b28758', rock: '#aba08b', sand: '#dcc99c', marsh: '#4f7344', forestFloor: '#476a3b',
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
    // Campagna field crops, c. 700 BCE - AD 300: golden ripe emmer/bread wheat, sunlit barley, green legumes, warm sienna plowed loam
    case 'field': return ['#dec26b', '#d4b35c', '#c9a354', '#b9b859', '#97ab54', '#c59960', '#d8bd73', '#b8945d']
    case 'pasture': return [b.grass, shade(b.grass, 1.07), mix(b.grass, b.dry, 0.28)]
    case 'vineyard': return [mix('#b08354', b.grass, 0.22), mix('#a87a4e', b.grass, 0.35)]
    case 'orchard': return [shade(b.grass, 1.02), mix(b.grass, b.dry, 0.18)]
    case 'olive': return [mix(b.dry, b.grass, 0.42), mix('#b8a566', b.grass, 0.35)]
    case 'forest': return [b.forestFloor, shade(b.forestFloor, 0.94)]
    case 'marsh': return ['#486d42', '#527848', '#446a53']
    case 'scrub': return [mix(b.dry, b.grass, 0.45), mix(b.dry, b.rock, 0.25)]
    case 'desert': return [b.sand, shade(b.sand, 0.95), mix(b.sand, b.rock, 0.2)]
    case 'paddy': return ['#7fa36a', '#86a89a', '#93b070']
    case 'suburb': return [mix(b.grass, '#b5a284', 0.4), mix(b.grass, '#b9a688', 0.32)]
  }
}

function parcelSurface(kind: CountrysideKind): GroundSurface {
  switch (kind) {
    case 'field': case 'vineyard': case 'paddy': return GroundSurface.Field
    case 'forest': return GroundSurface.Forest
    case 'orchard': return GroundSurface.Garden
    case 'desert': return GroundSurface.Sand
    case 'suburb': return GroundSurface.Earth
    default: return GroundSurface.Meadow
  }
}

// --- ground cover through time ----------------------------------------------------------------------

/** Stable GPU surface IDs; colors remain independent so every culture keeps its own palette. */
export enum GroundSurface {
  Meadow = 0,
  Forest = 1,
  Garden = 2,
  Field = 3,
  Earth = 4,
  Gravel = 5,
  Basalt = 6,
  Cobbles = 7,
  Flagstones = 8,
  Sand = 9,
  Asphalt = 10,
}

/**
 * What covers each ground vertex: the era's countryside, and up to two later or earlier coverings
 * (built-up ground, a garden, a street) each with its years and surface. The shader picks the one that applies.
 */
export class GroundCover {
  readonly base: Uint8Array
  readonly c1: Uint8Array
  readonly c2: Uint8Array
  readonly sBase: Uint8Array
  readonly s1: Uint8Array
  readonly s2: Uint8Array
  readonly l1: Float32Array
  readonly l2: Float32Array
  private p1: Int8Array
  private p2: Int8Array

  constructor(readonly ground: Ground, private w0: number, private w1: number) {
    const n = ground.n * ground.n
    this.base = new Uint8Array(n * 3)
    this.c1 = new Uint8Array(n * 3)
    this.c2 = new Uint8Array(n * 3)
    this.sBase = new Uint8Array(n)
    this.s1 = new Uint8Array(n)
    this.s2 = new Uint8Array(n)
    this.l1 = new Float32Array(n * 2).fill(ALWAYS)
    this.l2 = new Float32Array(n * 2).fill(ALWAYS)
    this.p1 = new Int8Array(n).fill(-1)
    this.p2 = new Int8Array(n).fill(-1)
  }

  setBase(k: number, hex: string, surface = GroundSurface.Meadow) {
    const [r, g, b] = rgb(hex)
    this.base[k * 3] = r; this.base[k * 3 + 1] = g; this.base[k * 3 + 2] = b
    this.sBase[k] = surface
  }

  /** the era's countryside colour at vertex k, as hex */
  baseHex(k: number): string {
    const h = (v: number) => v.toString(16).padStart(2, '0')
    return `#${h(this.base[k * 3])}${h(this.base[k * 3 + 1])}${h(this.base[k * 3 + 2])}`
  }

  baseSurface(k: number): GroundSurface {
    return this.sBase[k] as GroundSurface
  }

  private overlap(from: number, to: number) {
    return Math.max(0, Math.min(to, this.w1) - Math.max(from, this.w0))
  }

  /** cover one vertex with a color and surface for some years; higher priority wins where two coverings compete */
  cover(k: number, hex: string, life: Life, priority: number, surface = GroundSurface.Earth) {
    const from = life.from, to = life.to
    if (this.overlap(from, to) <= 0) return
    const [r, g, b] = rgb(hex)
    const put = (c: Uint8Array, s: Uint8Array, l: Float32Array, p: Int8Array) => {
      c[k * 3] = r; c[k * 3 + 1] = g; c[k * 3 + 2] = b
      s[k] = surface
      l[k * 2] = from; l[k * 2 + 1] = to
      p[k] = priority
    }
    const same1 = this.l1[k * 2] === from && this.l1[k * 2 + 1] === to
    const same2 = this.l2[k * 2] === from && this.l2[k * 2 + 1] === to
    if (this.p1[k] < 0 || (same1 && priority >= this.p1[k])) return put(this.c1, this.s1, this.l1, this.p1)
    if (same1) return
    if (this.p2[k] < 0 || (same2 && priority >= this.p2[k])) return put(this.c2, this.s2, this.l2, this.p2)
    if (same2) return
    // both slots taken: replace the weaker of the two, if this one is stronger
    const s1 = this.p1[k] * 1e6 + this.overlap(this.l1[k * 2], this.l1[k * 2 + 1])
    const s2 = this.p2[k] * 1e6 + this.overlap(this.l2[k * 2], this.l2[k * 2 + 1])
    const mine = priority * 1e6 + this.overlap(from, to)
    if (s1 <= s2 && mine > s1) put(this.c1, this.s1, this.l1, this.p1)
    else if (s2 < s1 && mine > s2) put(this.c2, this.s2, this.l2, this.p2)
  }

  coverPoly(
    poly: V2[],
    hex: string,
    life: Life,
    priority: number,
    vary = 0,
    surface = GroundSurface.Earth,
    opts?: { feather?: number; mask?: (p: V2) => boolean },
  ) {
    const g = this.ground
    let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity
    for (const [x, z] of poly) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z) }
    const half = g.size / 2
    const feather = opts?.feather ?? 0
    const mask = opts?.mask
    const i0 = Math.max(0, Math.floor((minX + half) / g.cell)), i1 = Math.min(g.n - 1, Math.ceil((maxX + half) / g.cell))
    const j0 = Math.max(0, Math.floor((minZ + half) / g.cell)), j1 = Math.min(g.n - 1, Math.ceil((maxZ + half) / g.cell))
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const x = -half + i * g.cell, z = -half + j * g.cell
        const p: V2 = [x, z]
        if (!pointInPolygon(p, poly)) continue
        if (mask && !mask(p)) continue
        const k = j * g.n + i
        let cHex = vary ? shade(hex, 1 + (cellNoise(i, j, 7) - 0.5) * vary) : hex
        let surf = surface
        if (feather > 0) {
          let ed = Infinity
          for (let e = 0; e < poly.length; e++) {
            const d = segDist(p, poly[e], poly[(e + 1) % poly.length])
            if (d < ed) ed = d
          }
          const wobble = (smoothNoise(x / 26, z / 26, 307) - 0.5) * feather * 0.72
          const t = saturate((ed + wobble) / feather)
          if (t < 0.08) continue
          if (t < 1) {
            cHex = mix(this.baseHex(k), cHex, t * t * (3 - 2 * t))
            if (t < 0.42) surf = this.baseSurface(k)
          }
        }
        this.cover(k, cHex, life, priority, surf)
      }
    }
  }

  /** Soft organic feathered earth or garden disc (e.g. worn earth around Iron Age hilltop hut clusters). */
  coverDisc(x: number, z: number, r: number, hex: string, life: Life, priority: number, surface = GroundSurface.Earth, strength = 0.72) {
    const g = this.ground
    const half = g.size / 2
    const i0 = Math.max(0, Math.floor((x - r + half) / g.cell)), i1 = Math.min(g.n - 1, Math.ceil((x + r + half) / g.cell))
    const j0 = Math.max(0, Math.floor((z - r + half) / g.cell)), j1 = Math.min(g.n - 1, Math.ceil((z + r + half) / g.cell))
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const px = -half + i * g.cell, pz = -half + j * g.cell
        const d = Math.hypot(px - x, pz - z) / r
        const wobble = (smoothNoise(px / 18, pz / 18, 311) - 0.5) * 0.35
        const t = saturate(1 - (d + wobble))
        if (t <= 0.05) continue
        const k = j * g.n + i
        const blend = t * t * (3 - 2 * t) * strength
        this.cover(k, mix(this.baseHex(k), hex, blend), life, priority, blend > 0.36 ? surface : this.baseSurface(k))
      }
    }
  }

  coverLine(pts: V2[], width: number, hex: string, life: Life, priority: number, surface = GroundSurface.Earth) {
    this.paintLine(pts, width, (k, shadeHex) => this.cover(k, shadeHex, life, priority, surface), hex)
  }

  /** Riverbanks and shores belong to the permanent land, not to either timed urban overlay. */
  baseLine(pts: V2[], width: number, hex: string, surface = GroundSurface.Sand) {
    this.paintLine(pts, width, (k, shadeHex) => this.setBase(k, shadeHex, surface), hex)
  }

  private paintLine(pts: V2[], width: number, paint: (k: number, hex: string) => void, hex: string) {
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
          if (Math.hypot(vx - x, vz - z) <= width / 2 + g.cell * 0.3) paint(j * g.n + i, hex)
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
  /** the ground of the city's monuments, their precincts and squares: never fields */
  civic?: (p: V2) => boolean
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

  // Index water first: it drives both regional moisture and the parcels' unobstructed bank margins.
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
  const riverDistance = (p: V2) => {
    let distance = Infinity
    const segments = riverCells.get((Math.floor(p[0] / RC) + 32768) * 65536 + (Math.floor(p[1] / RC) + 32768)) ?? []
    for (const [a, b, width] of segments) distance = Math.min(distance, segDist(p, a, b) - width / 2)
    return distance
  }
  // Broad regions set the palette; small noise only modulates them. Banks stay cooler and richer than dry heights.
  for (let j = 0; j < ground.n; j++) {
    for (let i = 0; i < ground.n; i++) {
      const x = -half + i * ground.cell, z = -half + j * ground.cell, p: V2 = [x, z]
      const slope = ground.slope(x, z)
      const region = smoothNoise(x / 460, z / 460, 3), patch = smoothNoise(x / 115, z / 115, 13)
      const moisture = saturate(1 - riverDistance(p) / 135)
      let c = mix(biome.grass, biome.dry, saturate(slope * 1.35 + region * 0.28 + (patch - 0.5) * 0.18))
      const shadeRegion = saturate((0.5 - region) * 0.85 + moisture * 0.72) * (1 - saturate(slope * 1.8))
      c = mix(c, biome.forestFloor, shadeRegion * 0.3)
      if (slope < 0.12) c = mix(c, biome.marsh, moisture * 0.12)
      let surface = GroundSurface.Meadow
      if (slope > 0.55) {
        c = mix(c, biome.rock, Math.min(1, (slope - 0.55) * 2))
        surface = GroundSurface.Earth
      }
      // sand along the shore and under the shallows
      const sea = ground.seaLevel()
      if (sea !== null && ground.h[j * ground.n + i] < sea + 1.5) {
        c = biome.sand
        surface = GroundSurface.Sand
      }
      cover.setBase(j * ground.n + i, shade(c, 0.975 + smoothNoise(x / 29, z / 29, 11) * 0.05), surface)
    }
  }
  for (const river of inp.rivers) {
    cover.baseLine(river.pts, river.width + 38, mix(biome.grass, biome.forestFloor, 0.32), GroundSurface.Meadow)
    cover.baseLine(river.pts, river.width + 10, mix(biome.sand, biome.soil, 0.18), GroundSurface.Sand)
  }

  // Warped, uneven holdings share broad ecological regions rather than rolling independent land-use dice.
  const roman = romanCampagnaHeight(ground, 0, 0) !== null
  const size = era.culture === 'modern' || era.culture === 'industrial' || era.culture === 'future' ? 150 : roman ? 86 : 95
  const regionAngle = rng() * Math.PI
  const cs = Math.cos(regionAngle), sn = Math.sin(regionAngle)
  const lim = extent * 1.42
  // Reserve the first part of the tree budget for continuous ecological structure, not just parcel ornament.
  for (const r of inp.rivers) {
    for (let i = 1; i < r.pts.length; i++) {
      const a = r.pts[i - 1], b = r.pts[i]
      const len = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (len < 0.01) continue
      for (let t = 0; t < len; t += rng.range(7, 19)) {
        const k = t / len
        const nx = -(b[1] - a[1]) / len, nz = (b[0] - a[0]) / len
        const x = a[0] + (b[0] - a[0]) * k, z = a[1] + (b[1] - a[1]) * k
        const cluster = smoothNoise(x / 85, z / 85, 239)
        if (cluster < 0.25) continue
        for (const side of [-1, 1]) {
          if (!rng.chance(0.38 + cluster * 0.5)) continue
          const off = r.width / 2 + rng.range(5, 14)
          const bank: V2 = [x + nx * off * side, z + nz * off * side]
          addTree(trees, inp, rng.chance(0.48) ? 'shrub' : rng.pick(biome.riverTrees), bank, rng.range(0.48, 0.82))
          if (cluster > 0.48) {
            const outer = off + rng.range(7, 19)
            addTree(trees, inp, rng.pick(biome.riverTrees), [x + nx * outer * side + rng.range(-4, 4), z + nz * outer * side + rng.range(-4, 4)], rng.range(0.72, 1.12))
          }
        }
      }
    }
  }

  for (let u = -lim; u < lim;) {
    const column = size * rng.range(roman ? 0.68 : 0.82, 1.3)
    for (let v = -lim; v < lim;) {
      const row = size * rng.range(0.46, 1.16)
      const w = column * rng.range(0.7, 1.08)
      const d = row * rng.range(roman ? 0.78 : 0.7, 1.06)
      const cu = u + rng.range(-size * 0.16, size * 0.16), cv = v + rng.range(-size * 0.16, size * 0.16)
      const warpU = (smoothNoise(u / 380, v / 380, 167) - 0.5) * (roman ? 48 : 34) + (smoothNoise(u / 125, v / 125, 227) - 0.5) * 12
      const warpV = (smoothNoise(u / 410, v / 410, 173) - 0.5) * (roman ? 48 : 34) + (smoothNoise(u / 137, v / 137, 229) - 0.5) * 12
      const c: V2 = [(cu + warpU) * cs - (cv + warpV) * sn, (cu + warpU) * sn + (cv + warpV) * cs]
      v += row
      if (Math.abs(c[0]) > half - 10 || Math.abs(c[1]) > half - 10) continue
      if (ground.wet(c[0], c[1])) continue
      const slope = ground.slope(c[0], c[1])
      const bankDistance = riverDistance(c), wet = bankDistance < 120
      const riparian = saturate(1 - bankDistance / 105)
      const woodland = smoothNoise(cu / 310, cv / 310, 191), worked = smoothNoise(cu / 370, cv / 370, 197)
      const ecotone = saturate(1 - Math.abs(woodland - 0.52) * 3.4)
      const weight = (k: CountrysideKind) => {
        const s = shares[k] ?? 0
        if (!s) return 0
        switch (k) {
          case 'field': case 'paddy': return s * (slope < 0.18 ? 1.4 : slope < 0.3 ? 0.6 : 0.1) * (0.45 + (1 - woodland) * 1.5)
          case 'vineyard': case 'olive': case 'orchard': return s * (slope < 0.4 ? 1 : 0.3) * (0.45 + worked * 1.55)
          case 'forest': return s * (0.45 + slope * 3.2 + riparian * 0.65) * (0.2 + woodland * 3.4)
          case 'scrub': return s * (0.35 + slope * 2.1 + ecotone * 1.3) * (0.4 + woodland * 1.65)
          case 'marsh': return s * (wet && slope < 0.08 ? 6 : 0.05)
          case 'desert': return s * (wet ? 0.1 : 1.2)
          default: return s
        }
      }
      let total = 0
      for (const k of kinds) total += weight(k)
      if (total <= 0) continue
      const regionPick = saturate((smoothNoise(cu / 235, cv / 235, 211) - 0.18) / 0.64)
      let pick = regionPick * total, kind: CountrysideKind = kinds[0]
      for (const k of kinds) { if ((pick -= weight(k)) <= 0) { kind = k; break } }
      const e = Math.max(12, ground.cell * 2)
      const gx = (ground.height(c[0] + e, c[1]) - ground.height(c[0] - e, c[1])) / (2 * e)
      const gz = (ground.height(c[0], c[1] + e) - ground.height(c[0], c[1] - e)) / (2 * e)
      const contour = Math.atan2(gz, gx) + Math.PI / 2
      const contourTurn = Math.atan2(Math.sin(contour - regionAngle), Math.cos(contour - regionAngle))
      // Coherent hillside agricultural belts: adjacent fields follow the same regional grain & gentle slope contour
      const system = (smoothNoise(cu / 1450, cv / 1450, 157) - 0.5) * 0.95
      const rot = regionAngle + system + (smoothNoise(cu / 720, cv / 720, 163) - 0.5) * 0.24 + contourTurn * Math.min(0.26, slope * 0.7)
      const poly = fieldPoly(c, w, d, rot, rng)
      // Rich sunlit wheat, barley, warm terracotta tilled earth, and olive/vineyard quilts — never washed into flat green soup!
      const colors = parcelColors(kind, biome)
      const colorRegion = saturate(smoothNoise(c[0] / 260, c[1] / 260, 149) * 0.76 + smoothNoise(cu / 90, cv / 90, 151) * 0.24)
      const regional = mix(biome.grass, biome.dry, saturate(regionPick * 0.22 + slope * 0.65))
      const calm = kind === 'field' ? 0.14 : kind === 'vineyard' || kind === 'olive' ? 0.22 : kind === 'forest' ? 0.18 : 0.42
      const col = mix(colors[Math.min(colors.length - 1, Math.floor(colorRegion * colors.length))], regional, calm)
      const wooded = kind === 'forest' || kind === 'scrub'
      if (!wooded) paintBase(cover, poly, col, parcelSurface(kind), kind, biome, p => riverDistance(p) < 6 + smoothNoise(p[0] / 34, p[1] / 34, 233) * 11)
      const before = trees.length
      plantParcel(trees, inp, kind, poly, c, w, d, rot, eraTrees)
      // a wood is its trees: the ground darkens in soft discs under the trees placed, never as the parcel's square
      // (when the tree budget has run out a wooded parcel stays meadow)
      if (wooded) for (let t = before; t < trees.length; t++) shadeUnder(cover, trees[t].x, trees[t].z, kind === 'forest' ? 9 : 5, col)
      // Close-up lush 3D grain & vine rows (`detail: true` so aerial views show the rich painterly wheat-furrow shader with ZERO sparse barcode sticks!)
      const seen = Math.hypot(c[0], c[1]) < extent * (roman ? 0.85 : 0.9)
      if (seen && (kind === 'vineyard' || (kind === 'field' && rng.chance(roman ? 0.88 : 0.65)) || kind === 'paddy')) rows(solids, inp, kind, poly, c, rot)
      const life = rowLife(inp, c)
      if (!life) continue
      // Soft Mediterranean hedgerows & occasional low mossy stone edges on select hillside olive/vineyard plots (never harsh wireframe boxes!)
      const enclosed = roman && Math.hypot(c[0], c[1]) < extent * 0.68 && (kind === 'vineyard' || kind === 'olive')
        && cellNoise(Math.floor(c[0] / 80), Math.floor(c[1] / 80), 179) < 0.34
      if (enclosed) fieldBoundaries(solids, inp, kind, poly, life)
      if (roman && seen && (kind === 'field' || kind === 'pasture' || enclosed) && rng.chance(0.14)) ruralTrack(solids, inp, poly, life)
      if (roman && seen && (kind === 'field' || kind === 'pasture' || kind === 'vineyard')) fieldEdgeTrees(trees, inp, poly, eraTrees)
      if (!enclosed) parcels.push({ kind, c, w, d, rot, life })
    }
    u += column
  }

  return { trees, solids, parcels, lifeAt: p => rowLife(inp, p) }
}

const MAX_COUNTRYSIDE_SOLIDS = 240000

/** Plush, continuous golden wheat/barley carpets and leafy Mediterranean vineyard trellises (close-range `detail: true`, zero sparse aerial barcode lines). */
function rows(solids: Solid[], inp: CountrysideInput, kind: CountrysideKind, poly: V2[], c: V2, rot: number) {
  const { rng, ground } = inp
  if (solids.length >= MAX_COUNTRYSIDE_SOLIDS) return
  const roman = romanCampagnaHeight(ground, 0, 0) !== null
  const gap = kind === 'vineyard' ? 3.2 : 2.35
  const cs = Math.cos(rot), sn = Math.sin(rot)
  const local = poly.map(p => [(p[0] - c[0]) * cs + (p[1] - c[1]) * sn, -(p[0] - c[0]) * sn + (p[1] - c[1]) * cs] as V2)
  const minV = Math.min(...local.map(p => p[1])), maxV = Math.max(...local.map(p => p[1]))
  const color = kind === 'vineyard' ? rng.pick(['#5c7c33', '#6b8b3c', '#54732d']) : kind === 'paddy' ? '#86aa66' : rng.pick(['#dec167', '#d4b258', '#c6a04e', '#b6b858'])
  const h = kind === 'vineyard' ? 1.25 : kind === 'paddy' ? 0.35 : 0.72
  const distance = Math.hypot(c[0], c[1]) / Math.max(1, inp.extent)
  let ri = 0
  for (let v = minV + gap; v < maxV - gap / 2; v += gap * (0.9 + smoothNoise(c[0] / 47 + ri * 0.19, c[1] / 47, 241) * 0.2), ri++) {
    const rv = v + (smoothNoise(c[0] / 39, c[1] / 39 + ri * 0.17, 251) - 0.5) * gap * 0.28
    const span = rowSpan(local, rv)
    if (!span) continue
    const headland = (smoothNoise(c[0] / 53 + ri * 0.13, c[1] / 53, 257) - 0.5) * 4.2
    const from = span[0] + 2 + headland, to = span[1] - 2 + headland * 0.45
    if (to - from < 1.5) continue
    v = rv
    const piece = (roman ? 18 : 24) + Math.min(30, distance * 28)
    const n = Math.ceil((to - from) / piece)
    const step = (to - from) / n
    for (let k = 0; k < n && solids.length < MAX_COUNTRYSIDE_SOLIDS; k++) {
      const u = from + (k + 0.5) * step
      const x = c[0] + u * cs - v * sn, z = c[1] + u * sn + v * cs
      if (ground.wet(x, z)) continue
      if (kind === 'field' && smoothNoise(x / 28, z / 28, 263) > 0.94) continue
      const life = rowLife(inp, [x, z])
      if (!life) continue
      const a = ground.height(c[0] + (u - step / 2) * cs - v * sn, c[1] + (u - step / 2) * sn + v * cs)
      const b = ground.height(c[0] + (u + step / 2) * cs - v * sn, c[1] + (u + step / 2) * sn + v * cs)
      const gy = ground.height(x, z), y = Math.min(a, gy, b) - 0.12
      const height = h * rng.range(0.84, 1.18)
      // Continuous plush crop width (`d: 2.05m` for grain, `1.05m` for vines) & unified `detail: true` so distant views use the rich painterly wheat-furrow ground shader cleanly!
      solids.push({ t: 'box', x, y, z, w: Math.max(0.2, step - 0.1), d: kind === 'vineyard' ? 1.05 : 2.05, h: height, rot, c: shade(color, rng.range(0.93, 1.07)), surf: { k: SURF.foliage }, life, g: gy, detail: true })
      if (kind === 'vineyard' && (k + ri) % 5 === 0 && solids.length < MAX_COUNTRYSIDE_SOLIDS) {
        solids.push({ t: 'cyl', x, y: gy - 0.08, z, r: 0.075, h: 1.5, seg: 5, c: '#756044', surf: { k: SURF.wood }, life, g: gy, detail: true })
      }
    }
  }
}

/** The horizontal section through a parcel, leaving its clipped corners free of crops. */
function rowSpan(poly: V2[], v: number): [number, number] | null {
  let lo = Infinity, hi = -Infinity
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length]
    if ((a[1] <= v && b[1] > v) || (b[1] <= v && a[1] > v)) {
      const u = a[0] + ((v - a[1]) / (b[1] - a[1])) * (b[0] - a[0])
      lo = Math.min(lo, u); hi = Math.max(hi, u)
    }
  }
  return Number.isFinite(lo) && hi - lo > 0.01 ? [lo, hi] : null
}

/** Soft Mediterranean hedgerows & occasional low mossy stone segments along 1-2 parcel edges (never rigid 4-sided wireframe boxes). */
function fieldBoundaries(solids: Solid[], inp: CountrysideInput, kind: CountrysideKind, poly: V2[], life: Life) {
  if (solids.length >= MAX_COUNTRYSIDE_SOLIDS) return
  const center = poly.reduce((a, p) => [a[0] + p[0] / poly.length, a[1] + p[1] / poly.length] as V2, [0, 0] as V2)
  const stone = cellNoise(Math.floor(center[0] / 80), Math.floor(center[1] / 80), 183) < (kind === 'olive' ? 0.36 : 0.22)
  for (let e = 0; e < poly.length && solids.length < MAX_COUNTRYSIDE_SOLIDS; e++) {
    // Only dress roughly half of the irregular edge segments so fields breathe organically into the meadow!
    if (cellNoise(Math.floor(center[0] / 40) + e * 3, Math.floor(center[1] / 40) - e * 5, 185) < 0.48) continue
    const a = poly[e], b = poly[(e + 1) % poly.length]
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz)
    if (len < 1) continue
    const rot = Math.atan2(dz, dx), n = Math.max(1, Math.ceil(len / 8))
    for (let k = 0; k < n && solids.length < MAX_COUNTRYSIDE_SOLIDS; k++) {
      const along = (k + 0.5) * len / n
      const x = a[0] + dx * along / len, z = a[1] + dz * along / len
      if (smoothNoise(x / 19, z / 19, 269) < 0.28) continue
      if (inp.ground.wet(x, z)) continue
      const open = rowLife(inp, [x, z])
      if (!open) continue
      const gy = inp.ground.height(x, z), y = gy - 0.14
      const use = { ...life, to: Math.min(life.to, open.to) }
      solids.push(stone
        ? { t: 'box', x, y, z, w: len / n + 0.08, d: 0.65, h: 0.52, rot, c: shade(inp.biome.rock, 0.93 + cellNoise(k, e, 187) * 0.14), surf: { k: SURF.masonry, s: MASONRY.rustic, a: 0.22, b: 0.65 }, life: use, g: gy, detail: true }
        : { t: 'box', x, y, z, w: len / n + 0.14, d: 1.25, h: 0.95 + cellNoise(k, e, 189) * 0.42, rot, c: shade(mix(inp.biome.forestFloor, inp.biome.grass, 0.35), 0.92 + cellNoise(k, e, 191) * 0.16), surf: { k: SURF.foliage }, life: use, g: gy, detail: true })
    }
  }
}

/** A short farm track continuing an existing parcel headland toward the open countryside. */
function ruralTrack(solids: Solid[], inp: CountrysideInput, poly: V2[], life: Life) {
  if (solids.length >= MAX_COUNTRYSIDE_SOLIDS) return
  const center = poly.reduce((a, p) => [a[0] + p[0] / poly.length, a[1] + p[1] / poly.length] as V2, [0, 0] as V2)
  let a = poly[0], b = poly[1], best = Infinity
  for (let e = 0; e < poly.length; e += 2) {
    const p = poly[e], q = poly[(e + 1) % poly.length]
    const m: V2 = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]
    const d = Math.hypot(m[0], m[1])
    if (d < best) { best = d; a = p; b = q }
  }
  const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2
  const out = Math.atan2(mz - center[1], mx - center[0]), cs = Math.cos(out), sn = Math.sin(out)
  const n = 6, step = 6.5
  for (let k = 0; k < n && solids.length + 3 <= MAX_COUNTRYSIDE_SOLIDS; k++) {
    const t = -3 + (k + 0.5) * step
    const x = mx + cs * t, z = mz + sn * t
    if (inp.ground.wet(x, z)) continue
    const open = rowLife(inp, [x, z])
    if (!open) continue
    const gy = inp.ground.height(x, z), use = { ...life, to: Math.min(life.to, open.to) }
    solids.push({ t: 'box', x, y: gy - 0.04, z, w: step + 0.18, d: 2.7, h: 0.08, rot: out, c: mix(inp.biome.soil, inp.biome.dry, 0.42), surf: { k: SURF.ground }, life: use, g: gy })
    for (const side of [-1, 1]) {
      const rx = x - sn * side * 0.66, rz = z + cs * side * 0.66
      const ry = inp.ground.height(rx, rz)
      solids.push({ t: 'box', x: rx, y: ry + 0.035, z: rz, w: step + 0.12, d: 0.24, h: 0.035, rot: out, c: shade(inp.biome.soil, 0.82), life: use, g: ry, detail: true })
    }
  }
}

function fieldEdgeTrees(trees: TreeInstance[], inp: CountrysideInput, poly: V2[], eraTrees: TreeKind[]) {
  const preferred = eraTrees.filter(t => t === 'elm' || t === 'holm_oak' || t === 'oak' || t === 'stone_pine' || t === 'cypress' || t === 'plane')
  const species = preferred.length ? preferred : eraTrees
  if (!species.length) return
  const start = inp.rng.int(0, Math.max(0, poly.length / 2 - 1)) * 2
  for (let k = 0; k < 3; k++) {
    if (!inp.rng.chance(0.32)) continue
    const p = poly[(start + k * 2) % poly.length]
    addTree(trees, inp, inp.rng.pick(species), p, inp.rng.range(0.65, 0.95))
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
  if (inp.civic?.(p)) return null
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
  const along = (fn: (p: V2) => void, rowGap: number, step: number, jitter = 0.6) => {
    const cs = Math.cos(rot), sn = Math.sin(rot)
    for (let v = -d / 2 + rowGap / 2; v < d / 2; v += rowGap) {
      for (let u = -w / 2 + step / 2; u < w / 2; u += step) {
        fn([c[0] + u * cs - v * sn + rng.range(-jitter, jitter), c[1] + u * sn + v * cs + rng.range(-jitter, jitter)])
      }
    }
  }
  switch (kind) {
    case 'olive':
      // Old trees in loose clumps and gaps, not an immaculate modern orchard grid.
      along(p => {
        if (pointInPolygon(p, poly) && smoothNoise(p[0] / 38, p[1] / 38, 167) > 0.3) addTree(trees, inp, 'olive', p, rng.range(0.65, 1.05))
      }, 11, 11, 2.8)
      break
    case 'orchard': along(p => {
      if (pointInPolygon(p, poly)) addTree(trees, inp, rng.pick(['citrus', 'fig', 'cherry', 'mulberry'].filter(t => eraTrees.includes(t as TreeKind)) as TreeKind[]) ?? 'fig', p, 0.75)
    }, 9, 9); break
    case 'vineyard': break // drawn as rows of vines
    case 'forest': {
      const n = Math.round((w * d) / 205)
      for (let i = 0; i < n; i++) {
        const p = inPoly(c, w, d, rot, rng)
        if (!pointInPolygon(p, poly)) continue
        const grove = smoothNoise(p[0] / 52, p[1] / 52, 173)
        if (grove > 0.25) addTree(trees, inp, rng.pick(eraTrees), p, rng.range(0.72, 1.4))
        else if (grove > 0.17 && rng.chance(0.5)) addTree(trees, inp, 'shrub', p, rng.range(0.55, 0.9))
      }
      break
    }
    case 'scrub': {
      const n = Math.round((w * d) / 950)
      for (let i = 0; i < n; i++) {
        const p = inPoly(c, w, d, rot, rng)
        if (pointInPolygon(p, poly) && smoothNoise(p[0] / 43, p[1] / 43, 271) > 0.31) {
          addTree(trees, inp, rng.chance(0.74) ? 'shrub' : rng.pick(eraTrees), p, rng.range(0.5, 1))
        }
      }
      break
    }
    case 'pasture': case 'field': {
      if (rng.chance(0.24)) addTree(trees, inp, rng.pick(eraTrees), inPoly(c, w, d, rot, rng))
      const wild = smoothNoise(c[0] / 310, c[1] / 310, 191)
      const n = Math.floor((w * d) / 1700)
      for (let i = 0; i < n; i++) {
        const p = inPoly(c, w, d, rot, rng)
        const copse = smoothNoise(p[0] / 48, p[1] / 48, 277)
        if (pointInPolygon(p, poly) && copse > 0.59 && wild + copse > (kind === 'pasture' ? 0.92 : 1.08)) {
          addTree(trees, inp, copse < 0.68 || rng.chance(0.62) ? 'shrub' : rng.pick(eraTrees), p, rng.range(0.48, 0.92))
        }
      }
      break
    }
    case 'marsh': {
      const n = Math.round((w * d) / 1400)
      for (let i = 0; i < n; i++) {
        const p = inPoly(c, w, d, rot, rng)
        if (pointInPolygon(p, poly)) addTree(trees, inp, rng.chance(0.7) ? 'shrub' : 'willow', p, rng.range(0.5, 0.9))
      }
      break
    }
    default: break
  }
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

function paintBase(cover: GroundCover, poly: V2[], hex: string, surface: GroundSurface, kind: CountrysideKind, biome: BiomeLook, preserve: (p: V2) => boolean) {
  const g = cover.ground
  const half = g.size / 2
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity
  for (const [x, z] of poly) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z) }
  const i0 = Math.max(0, Math.floor((minX + half) / g.cell)), i1 = Math.min(g.n - 1, Math.ceil((maxX + half) / g.cell))
  const j0 = Math.max(0, Math.floor((minZ + half) / g.cell)), j1 = Math.min(g.n - 1, Math.ceil((maxZ + half) / g.cell))
  const worked = kind === 'field' || kind === 'vineyard' || kind === 'paddy' || kind === 'olive' || kind === 'orchard'
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const p: V2 = [-half + i * g.cell, -half + j * g.cell]
    if (!pointInPolygon(p, poly) || preserve(p)) continue
    // a headland shows on some edges only; elsewhere the crop runs to its neighbour (a quilt of outlined plots is what
    // reads as a checkerboard from the air)
    let edge = Infinity
    for (let e = 0; e < poly.length; e++) {
      const a = poly[e], b = poly[(e + 1) % poly.length]
      if (cellNoise(Math.round((a[0] + b[0]) / 7), Math.round((a[1] + b[1]) / 7), 287) < 0.55) continue
      edge = Math.min(edge, segDist(p, a, b))
    }
    if (!Number.isFinite(edge)) edge = 1e3
    const margin = g.cell * (worked ? 0.4 : 0.2) + (worked ? 2.5 : 1.0)
    if (edge < margin && smoothNoise(p[0] / 21, p[1] / 21, 281) < (worked ? 0.43 : 0.27)) continue
    const feather = saturate(edge / (margin + g.cell * 0.75))
    const local = mix(biome.grass, hex, 0.46 + feather * 0.54)
    cover.setBase(j * g.n + i, shade(local, 0.985 + smoothNoise(p[0] / 48, p[1] / 48, 283) * 0.03), feather < 0.18 ? GroundSurface.Meadow : surface)
  }
}

/** The ground under a tree of a wood or scrub: a soft disc of the wood's floor colour, feathered into what is there. */
function shadeUnder(cover: GroundCover, x: number, z: number, r: number, hex: string) {
  const g = cover.ground
  const half = g.size / 2
  const i0 = Math.max(0, Math.floor((x - r + half) / g.cell)), i1 = Math.min(g.n - 1, Math.ceil((x + r + half) / g.cell))
  const j0 = Math.max(0, Math.floor((z - r + half) / g.cell)), j1 = Math.min(g.n - 1, Math.ceil((z + r + half) / g.cell))
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const px = -half + i * g.cell, pz = -half + j * g.cell
    const d = Math.hypot(px - x, pz - z) / r
    if (d >= 1) continue
    const k = j * g.n + i
    const cur = cover.baseHex(k)
    cover.setBase(k, mix(cur, hex, (1 - d * d) * 0.55), cover.baseSurface(k))
  }
}

/** Clipped corners and bowed, broken sides keep a holding legible without leaving a rectangular stamp. */
function fieldPoly(c: V2, w: number, d: number, rot: number, rng: Rng): V2[] {
  const x = Array.from({ length: 4 }, () => w * rng.range(0.05, 0.2))
  const z = Array.from({ length: 4 }, () => d * rng.range(0.06, 0.24))
  const corners: V2[] = [
    [-w / 2 + x[0], -d / 2], [w / 2 - x[1], -d / 2],
    [w / 2, -d / 2 + z[0]], [w / 2, d / 2 - z[1]],
    [w / 2 - x[2], d / 2], [-w / 2 + x[3], d / 2],
    [-w / 2, d / 2 - z[2]], [-w / 2, -d / 2 + z[3]],
  ]
  const pts: V2[] = []
  for (let i = 0; i < corners.length; i++) {
    const a = corners[i], b = corners[(i + 1) % corners.length]
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz) || 1
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2
    const bow = (rng.range(-0.035, 0.065) + (smoothNoise((c[0] + mx) / 115, (c[1] + mz) / 115, 293) - 0.5) * 0.055) * Math.min(w, d)
    pts.push(a, [mx - dz / len * bow, mz + dx / len * bow])
  }
  const cs = Math.cos(rot), sn = Math.sin(rot)
  return pts.map(([u, v]) => [c[0] + u * cs - v * sn, c[1] + u * sn + v * cs] as V2)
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
  /** the era's countryside color and surface, and two coverings with their years and surfaces */
  base: Uint8Array
  c1: Uint8Array
  c2: Uint8Array
  sBase: Uint8Array
  s1: Uint8Array
  s2: Uint8Array
  l1: Float32Array
  l2: Float32Array
  indices: Uint32Array
}

/** The ground as one indexed grid; the shader picks each triangle's color and surface for the year */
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
  return { positions, base: cover.base, c1: cover.c1, c2: cover.c2, sBase: cover.sBase, s1: cover.s1, s2: cover.s2, l1: cover.l1, l2: cover.l2, indices }
}

/**
 * The land beyond the detailed city, out to the horizon: real heights where the plan has them (the
 * far terrain), otherwise the edge of the near ground carried outward into gentle hills; colored in
 * the era's countryside, fading into the haze.
 */
export function farLand(ground: Ground, biome: BiomeLook, era: Era, rng: Rng, seaLevel: number | null, far?: { size_m: number; n: number; heights: number[] }): MeshData {
  const inner = ground.size / 2
  const outer = Math.max(inner * 8, 48000)
  const roman = romanCampagnaHeight(ground, 0, 0) !== null
  const rings = roman ? 64 : 26, seg = roman ? 192 : 96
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
    const y = (h(0, 0) * (1 - tx) + h(1, 0) * tx) * (1 - tz) + (h(0, 1) * (1 - tx) + h(1, 1) * tx) * tz - ground.base
    return Number.isFinite(y) ? y : null
  }
  const vRow: number[][] = []
  for (let r = 0; r <= rings; r++) {
    const t = r / rings
    const joinT = Math.min(1, t / 0.18)
    const join = joinT * joinT * (3 - 2 * joinT)
    const row: number[] = []
    for (let s = 0; s < seg; s++) {
      const a = (s / seg) * Math.PI * 2
      const cs = Math.cos(a), sn = Math.sin(a)
      const k = Math.max(Math.abs(cs), Math.abs(sn))
      const edgeRadius = inner * 0.995 / k
      const rad = edgeRadius + (outer - edgeRadius) * t * t
      let x = cs * rad, z = sn * rad
      if (r === 0) {
        // keep the original square-edge seam, including its exact sampling positions
        x = (cs / k) * inner * 0.995
        z = (sn / k) * inner * 0.995
      }
      const campagna = romanCampagnaHeight(ground, x, z)
      const target = farHeight(x, z) ?? campagna ?? hills(x, z)
      let y = r === 0 ? edgeHeight(a) : edgeHeight(a) * (1 - join) + target * join
      if (!Number.isFinite(y)) y = edgeHeight(a)
      // the sea, and land at its level (elevation datasets give the sea a flat 0)
      if (seaLevel !== null && y < seaLevel + 0.5) y = seaLevel - 1.5
      row.push(pos.length / 3)
      pos.push(x, y, z)
      // Broad ecological regions dominate; the old parcel cell only supplies a restrained local accent.
      const cell = cellNoise(Math.floor(x / 700), Math.floor(z / 700), 9)
      const region = saturate(smoothNoise(x / 2700, z / 2700, 9) * 0.8 + cell * 0.2)
      let pick = region * kinds.reduce((s0, k) => s0 + (shares[k] ?? 0), 0), kind: CountrysideKind = kinds[0] ?? 'pasture'
      for (const k of kinds) { if ((pick -= shares[k] ?? 0) <= 0) { kind = k; break } }
      const colors = parcelColors(kind, biome)
      let c = colors[Math.min(colors.length - 1, Math.floor(smoothNoise(x / 950, z / 950, 4) * colors.length))]
      if (campagna !== null) c = romanFarColor(ground, biome, shares, kinds, x, z, y)
      else if (y > 180) c = mix(c, biome.forestFloor, Math.min(0.7, (y - 180) / 400))
      if (seaLevel !== null && y <= seaLevel - 1) c = biome.sand
      const variation = campagna !== null ? 0.95 + smoothNoise(x / 520, z / 520, 157) * 0.1 : 0.96 + rng() * 0.06
      const [cr, cg, cb] = rgb(shade(c, variation))
      col.push(cr, cg, cb)
    }
    vRow.push(row)
  }
  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < seg; s++) {
      const a = vRow[r][s], b = vRow[r][(s + 1) % seg], c = vRow[r + 1][(s + 1) % seg], d = vRow[r + 1][s]
      idx.push(a, c, d, a, b, c)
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

/** Broad, warped holdings and tracks on the Campagna, with exposed dry heights and wooded slopes. */
function romanFarColor(ground: Ground, biome: BiomeLook, shares: Partial<Record<CountrysideKind, number>>, kinds: CountrysideKind[], x: number, z: number, y: number): string {
  const wx = x + (smoothNoise(x / 5100, z / 5100, 191) - 0.5) * 850 + (smoothNoise(x / 930, z / 930, 307) - 0.5) * 135
  const wz = z + (smoothNoise(x / 5100, z / 5100, 193) - 0.5) * 850 + (smoothNoise(x / 1010, z / 1010, 311) - 0.5) * 135
  const angle = 0.2 + (smoothNoise(x / 12000, z / 12000, 197) - 0.5) * 0.5
  const cs = Math.cos(angle), sn = Math.sin(angle)
  const u = (wx * cs - wz * sn) / 570, v = (wx * sn + wz * cs) / 390
  const iu = Math.floor(u), iv = Math.floor(v)
  const cell = cellNoise(iu, iv, 199)
  const region = saturate(smoothNoise(x / 1550, z / 1550, 199) * 0.74 + cell * 0.26)
  let pick = region * kinds.reduce((sum, k) => sum + (shares[k] ?? 0), 0), kind: CountrysideKind = kinds[0] ?? 'pasture'
  for (const k of kinds) { if ((pick -= shares[k] ?? 0) <= 0) { kind = k; break } }
  const colors = parcelColors(kind, biome)
  const colorRegion = saturate(smoothNoise(x / 1200, z / 1200, 211) * 0.85 + cellNoise(iu, iv, 213) * 0.15)
  let c = colors[Math.min(colors.length - 1, Math.floor(colorRegion * colors.length))]
  const meadow = smoothNoise(x / 2600, z / 2600, 149)
  c = mix(c, biome.grass, kind === 'pasture' ? 0.28 + meadow * 0.25 : 0.08 + meadow * 0.16)
  const dry = Math.min(0.42, Math.max(0, y - 50) / 480) * (0.65 + meadow * 0.35)
  c = mix(c, biome.dry, dry)
  const groves = Math.max(0, smoothNoise(x / 3900, z / 3900, 151) - 0.54) * 1.65
  const highWood = Math.max(0, Math.min(0.52, (y - 135) / 420))
  c = mix(c, biome.forestFloor, Math.min(0.72, groves + highWood + (kind === 'forest' ? 0.28 : 0)))
  const ecotone = saturate(1 - Math.abs(smoothNoise(x / 1050, z / 1050, 313) - 0.5) * 5.5)
  c = mix(c, mix(biome.grass, biome.forestFloor, 0.42), ecotone * 0.2)

  const fu = u - iu, fv = v - iv
  const edge = Math.min(fu, 1 - fu, fv, 1 - fv)
  const broken = saturate((smoothNoise(x / 115, z / 115, 317) - 0.22) * 1.55)
  const boundary = (1 - saturate(edge / 0.065)) * broken
  c = mix(c, cellNoise(iu, iv, 223) < 0.58 ? biome.soil : biome.forestFloor, boundary * 0.13)
  if (Math.abs(fv - 0.5) < 0.014 && cellNoise(iu, iv, 227) > 0.8) c = mix(c, biome.dry, 0.5)

  const e = 180
  const h = (px: number, pz: number) => romanCampagnaHeight(ground, px, pz) ?? y
  const sx = (h(x + e, z) - h(x - e, z)) / (2 * e), sz = (h(x, z + e) - h(x, z - e)) / (2 * e)
  const slope = Math.hypot(sx, sz)
  const rock = Math.max(0, Math.min(0.58, (slope - 0.075) * 3.2 + (y - 330) / 650))
  c = mix(c, biome.rock, rock)
  return shade(c, 0.98 + Math.max(-0.055, Math.min(0.055, (-sx - sz) * 0.75)))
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

function saturate(v: number): number {
  return Math.max(0, Math.min(1, v))
}

function smoothNoise(x: number, z: number, seed: number): number {
  const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j
  const s = (t: number) => t * t * (3 - 2 * t)
  const a = cellNoise(i, j, seed), b = cellNoise(i + 1, j, seed), c = cellNoise(i, j + 1, seed), d = cellNoise(i + 1, j + 1, seed)
  return (a * (1 - s(fx)) + b * s(fx)) * (1 - s(fz)) + (c * (1 - s(fx)) + d * s(fx)) * s(fz)
}
