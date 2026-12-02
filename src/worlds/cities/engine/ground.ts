// The ground under the city: real elevation (from the plan's terrain grid) resampled to a finer
// grid, with river channels carved in, and colored by what covers it.
import type { V2 } from './geo'
import { distToSegment, pointInPolygon } from './geo'
import type { Terrain } from './types'

class RiverSegmentIndex {
  private readonly buckets = new Map<string, number[]>()
  private readonly cell: number

  constructor(private readonly line: V2[], private readonly reach: number) {
    this.cell = Math.max(1, reach)
    for (let k = 1; k < line.length; k++) {
      const a = line[k - 1], b = line[k]
      const i0 = this.index(Math.min(a[0], b[0]) - reach), i1 = this.index(Math.max(a[0], b[0]) + reach)
      const j0 = this.index(Math.min(a[1], b[1]) - reach), j1 = this.index(Math.max(a[1], b[1]) + reach)
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const key = `${i},${j}`
        const bucket = this.buckets.get(key)
        if (bucket) bucket.push(k)
        else this.buckets.set(key, [k])
      }
    }
  }

  private index(v: number) {
    return Math.floor(v / this.cell)
  }

  distance(x: number, z: number): number {
    const candidates = this.buckets.get(`${this.index(x)},${this.index(z)}`)
    if (!candidates) return Infinity
    let d = Infinity
    const p: V2 = [x, z]
    for (const k of candidates) d = Math.min(d, distToSegment(p, this.line[k - 1], this.line[k]))
    return d
  }
}

export class Ground {
  readonly size: number
  readonly n: number
  readonly cell: number
  readonly h: Float32Array
  readonly base: number
  /** the open sea's level in local heights, or null inland (see findSea) */
  private sea: number | null = null
  /** the water level over each grid point a basin was carved into (NaN elsewhere), for settling its banks */
  private wetLevel: Float32Array | null = null

  constructor(size: number, cell: number, terrain?: Terrain) {
    this.size = size
    this.n = Math.max(2, Math.round(size / cell) + 1)
    this.cell = size / (this.n - 1)
    this.h = new Float32Array(this.n * this.n)
    let base = 0
    if (terrain && terrain.n >= 2 && terrain.heights?.length === terrain.n * terrain.n) {
      const src = terrain.heights
      base = Math.min(...src.filter(Number.isFinite))
      const tn = terrain.n, ts = terrain.size_m
      for (let j = 0; j < this.n; j++) {
        for (let i = 0; i < this.n; i++) {
          const x = -size / 2 + i * this.cell, z = -size / 2 + j * this.cell
          // terrain grid: row 0 north (z = -ts/2), col 0 west (x = -ts/2)
          const fi = Math.max(0, Math.min(tn - 1.001, ((x + ts / 2) / ts) * (tn - 1)))
          const fj = Math.max(0, Math.min(tn - 1.001, ((z + ts / 2) / ts) * (tn - 1)))
          const i0 = Math.floor(fi), j0 = Math.floor(fj), tx = fi - i0, tz = fj - j0
          const v = (a: number, b: number) => {
            const k = src[b * tn + a]
            return Number.isFinite(k) ? k : base
          }
          const h0 = v(i0, j0) * (1 - tx) + v(i0 + 1, j0) * tx
          const h1 = v(i0, j0 + 1) * (1 - tx) + v(i0 + 1, j0 + 1) * tx
          this.h[j * this.n + i] = h0 * (1 - tz) + h1 * tz - base
        }
      }
    }
    this.base = base
    if (terrain && terrain.n >= 2) this.findSea()
  }

  /**
   * The open sea: ground at or below sea level (elevation datasets give the sea a flat 0) reached from the edge
   * of the grid. It is lowered into a shelf deepening away from the shore so the sea shows above it; ground
   * below sea level that the sea cannot reach (a reclaimed lake bed, a desert depression) is kept just above
   * the water, since a plan's lakes carve their own basins.
   */
  private findSea() {
    const n = this.n, h = this.h, level = -this.base
    if (this.base > 4) return
    const low = (k: number) => h[k] <= level + 0.5
    const dist = new Int32Array(n * n).fill(-1)
    const queue: number[] = []
    for (let i = 0; i < n; i++) {
      for (const k of [i, (n - 1) * n + i, i * n, i * n + n - 1]) {
        if (dist[k] < 0 && low(k)) { dist[k] = 0; queue.push(k) }
      }
    }
    for (let q = 0; q < queue.length; q++) {
      const k = queue[q], i = k % n, j = (k - i) / n
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = i + di, b = j + dj
        if (a < 0 || b < 0 || a >= n || b >= n) continue
        const m = b * n + a
        if (dist[m] < 0 && low(m)) { dist[m] = 0; queue.push(m) }
      }
    }
    // nearly all of it at sea level is a flat or failed elevation grid, not the sea
    if (!queue.length || queue.length > n * n * 0.85) return
    this.sea = level
    // distance from the shore, in cells, by a second sweep from the land's edge
    const shore = new Int32Array(n * n).fill(-1)
    const front: number[] = []
    for (const k of queue) {
      const i = k % n, j = (k - i) / n
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([di, dj]) => {
        const a = i + di, b = j + dj
        return a >= 0 && b >= 0 && a < n && b < n && dist[b * n + a] < 0
      })) { shore[k] = 0; front.push(k) }
    }
    for (let q = 0; q < front.length; q++) {
      const k = front[q], i = k % n, j = (k - i) / n
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = i + di, b = j + dj
        if (a < 0 || b < 0 || a >= n || b >= n) continue
        const m = b * n + a
        if (dist[m] === 0 && shore[m] < 0) { shore[m] = shore[k] + 1; front.push(m) }
      }
    }
    for (let k = 0; k < n * n; k++) {
      if (dist[k] === 0) {
        const d = shore[k] < 0 ? 40 : shore[k] * this.cell
        h[k] = Math.min(h[k], level - 1.2 - Math.min(10, d / 25))
      } else if (h[k] < level + 0.4) h[k] = level + 0.4
    }
  }

  /** whether x,z lies under the sea (or a basin carved below its level) */
  wet(x: number, z: number): boolean {
    return this.sea !== null && this.height(x, z) < this.sea + 0.1
  }

  /** Raise the ground under a footprint to at least a level (a quay or platform standing where the sea is now) */
  raise(poly: V2[], level: number) {
    const xs = poly.map(p => p[0]), zs = poly.map(p => p[1])
    const pad = Math.max(this.cell * 1.2, 6)
    const cell = (v: number) => Math.round((v + this.size / 2) / this.cell)
    const i0 = Math.max(0, cell(Math.min(...xs) - pad) - 1), i1 = Math.min(this.n - 1, cell(Math.max(...xs) + pad) + 1)
    const j0 = Math.max(0, cell(Math.min(...zs) - pad) - 1), j1 = Math.min(this.n - 1, cell(Math.max(...zs) + pad) + 1)
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const x = -this.size / 2 + i * this.cell, z = -this.size / 2 + j * this.cell
        const k = j * this.n + i
        if (pointInPolygon([x, z], poly)) {
          if (this.h[k] < level) this.h[k] = level
          if (this.wetLevel) this.wetLevel[k] = NaN
        } else {
          let d = Infinity
          for (let e = 0; e < poly.length; e++) {
            d = Math.min(d, distToSegment([x, z], poly[e], poly[(e + 1) % poly.length]))
          }
          if (d < pad) {
            const t = 1 - d / pad
            const shoulder = this.h[k] + (level - this.h[k]) * t * t
            if (shoulder > this.h[k]) this.h[k] = shoulder
            if (d < this.cell * 0.55 && this.wetLevel) this.wetLevel[k] = NaN
          }
        }
      }
    }
  }

  /** ground height at x,z (meters above the lowest point) */
  height(x: number, z: number): number {
    const fi = Math.max(0, Math.min(this.n - 1.001, (x + this.size / 2) / this.cell))
    const fj = Math.max(0, Math.min(this.n - 1.001, (z + this.size / 2) / this.cell))
    const i = Math.floor(fi), j = Math.floor(fj), tx = fi - i, tz = fj - j
    const n = this.n, h = this.h
    const a = h[j * n + i] * (1 - tx) + h[j * n + i + 1] * tx
    const b = h[(j + 1) * n + i] * (1 - tx) + h[(j + 1) * n + i + 1] * tx
    return a * (1 - tz) + b * tz
  }

  /** steepness at x,z: rise over run */
  slope(x: number, z: number): number {
    const e = this.cell
    const dx = (this.height(x + e, z) - this.height(x - e, z)) / (2 * e)
    const dz = (this.height(x, z + e) - this.height(x, z - e)) / (2 * e)
    return Math.hypot(dx, dz)
  }

  /** the sea's level in the ground's heights, if the land here comes down to the sea (null inland) */
  seaLevel(): number | null {
    return this.sea
  }

  /** the lowest ground under a footprint, so buildings sit into slopes instead of floating */
  minUnder(pts: V2[]): number {
    let m = Infinity
    for (const p of pts) m = Math.min(m, this.height(p[0], p[1]))
    return m
  }

  /** Cut a river channel along a centerline; `at` gives every section of one body the same water level. */
  carveRiver(line: V2[], width: number, at?: number): number {
    const samples: number[] = []
    for (const p of line) samples.push(this.height(p[0], p[1]))
    samples.sort((a, b) => a - b)
    const sampled = samples[Math.floor(samples.length * 0.15)] ?? 0
    const level = at !== undefined && Number.isFinite(at) ? at : sampled
    if (line.length < 2 || !Number.isFinite(width) || width <= 0) return level
    const half = width / 2, bank = Math.max(12, width * 0.35), reach = half + bank
    const index = new RiverSegmentIndex(line, reach)
    const grid = (v: number) => (v + this.size / 2) / this.cell
    let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity
    for (const [x, z] of line) {
      minX = Math.min(minX, x)
      maxX = Math.max(maxX, x)
      minZ = Math.min(minZ, z)
      maxZ = Math.max(maxZ, z)
    }
    const i0 = Math.max(0, Math.ceil(grid(minX - reach))), i1 = Math.min(this.n - 1, Math.floor(grid(maxX + reach)))
    const j0 = Math.max(0, Math.ceil(grid(minZ - reach))), j1 = Math.min(this.n - 1, Math.floor(grid(maxZ + reach)))
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const x = -this.size / 2 + i * this.cell, z = -this.size / 2 + j * this.cell
        const d = index.distance(x, z)
        if (d >= reach) continue
        const idx = j * this.n + i
        if (d < half) {
          this.h[idx] = Math.min(this.h[idx], level - 2.5)
          if (!this.wetLevel) this.wetLevel = new Float32Array(this.n * this.n).fill(NaN)
          const had = this.wetLevel[idx]
          this.wetLevel[idx] = Number.isNaN(had) ? level : Math.min(had, level)
        } else {
          const t = (d - half) / bank
          this.h[idx] = Math.min(this.h[idx], level + 0.6 + (this.h[idx] - level - 0.6) * t * t)
        }
      }
    }
    return level
  }

  /** Lower the ground inside a lake or harbor outline; returns the water level (the sea's, for the sea and its harbors) */
  carveBasin(poly: V2[], at?: number): number {
    let level = at ?? Infinity
    if (at === undefined) for (const p of poly) level = Math.min(level, this.height(p[0], p[1]))
    if (!Number.isFinite(level)) level = 0
    // row by row: where the row crosses the outline's edges, and the grid points between each pair of crossings
    const xs: number[] = []
    for (let j = 0; j < this.n; j++) {
      const z = -this.size / 2 + j * this.cell
      xs.length = 0
      for (let e = 0, f = poly.length - 1; e < poly.length; f = e++) {
        const [x1, z1] = poly[e], [x2, z2] = poly[f]
        if ((z1 > z) !== (z2 > z)) xs.push(x1 + ((z - z1) * (x2 - x1)) / (z2 - z1))
      }
      if (xs.length < 2) continue
      xs.sort((a, b) => a - b)
      for (let q = 0; q + 1 < xs.length; q += 2) {
        const i0 = Math.max(0, Math.ceil((xs[q] + this.size / 2) / this.cell)), i1 = Math.min(this.n - 1, Math.floor((xs[q + 1] + this.size / 2) / this.cell))
        for (let i = i0; i <= i1; i++) {
          this.h[j * this.n + i] = Math.min(this.h[j * this.n + i], level - 3)
          if (!this.wetLevel) this.wetLevel = new Float32Array(this.n * this.n).fill(NaN)
          const k = j * this.n + i, had = this.wetLevel[k]
          this.wetLevel[k] = Number.isNaN(had) ? level : Math.min(had, level)
        }
      }
    }
    return level
  }

  /**
   * Settle the land along the basins' edges toward their water: a bank a little above the water within a few cells of
   * it, rising back to the ground beyond. (A basin's outline cuts the coarse grid sharply, and the ground just outside
   * it, an elevation model's buildings and embankments included, stood up in ridges and pyramids along the Seine)
   */
  settleBanks(reach = 3) {
    const wl = this.wetLevel
    if (!wl) return
    const n = this.n, h = this.h
    const near = new Float32Array(n * n).fill(NaN), dist = new Float32Array(n * n).fill(Infinity)
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = j * n + i
      if (!Number.isNaN(wl[k])) continue
      for (let dj = -reach; dj <= reach; dj++) for (let di = -reach; di <= reach; di++) {
        const a = i + di, b = j + dj
        if (a < 0 || b < 0 || a >= n || b >= n) continue
        const lv = wl[b * n + a]
        if (Number.isNaN(lv)) continue
        const d = Math.hypot(di, dj)
        if (d < dist[k]) { dist[k] = d; near[k] = lv }
      }
    }
    for (let k = 0; k < n * n; k++) {
      if (Number.isNaN(near[k])) continue
      const t = Math.min(1, Math.max(0, dist[k] - 1) / (reach - 1))
      const cap = near[k] + 0.9 + t * t * Math.max(0, h[k] - near[k] - 0.9)
      if (h[k] > cap) h[k] = cap
    }
  }

  /** Flatten the ground under a footprint to a level (plazas, circuses, monument platforms) */
  flatten(poly: V2[], level: number) {
    if (poly.length < 3) return
    const xs = poly.map(p => p[0]), zs = poly.map(p => p[1])
    const pad = this.cell * 0.8
    const cellIdx = (v: number) => Math.round((v + this.size / 2) / this.cell)
    const i0 = Math.max(0, cellIdx(Math.min(...xs) - pad) - 1), i1 = Math.min(this.n - 1, cellIdx(Math.max(...xs) + pad) + 1)
    const j0 = Math.max(0, cellIdx(Math.min(...zs) - pad) - 1), j1 = Math.min(this.n - 1, cellIdx(Math.max(...zs) + pad) + 1)
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const x = -this.size / 2 + i * this.cell, z = -this.size / 2 + j * this.cell
        const k = j * this.n + i
        if (pointInPolygon([x, z], poly)) {
          this.h[k] = level
        } else {
          let d = Infinity
          for (let e = 0; e < poly.length; e++) {
            d = Math.min(d, distToSegment([x, z], poly[e], poly[(e + 1) % poly.length]))
          }
          if (d < pad) {
            if (this.h[k] > level) this.h[k] = level
            else if (d < this.cell * 0.55 && (this.sea === null || this.h[k] > this.sea + 0.5) && (!this.wetLevel || Number.isNaN(this.wetLevel[k]))) {
              this.h[k] = level
            }
          }
        }
      }
    }
  }
}
