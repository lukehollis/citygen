// The arable plots the ground shader paints on `GroundSurface.Field` (tinyGladeCityMaterials.ts, "farm patchwork"),
// worked out again on the CPU: the same hash, noise, displacement, basis and Voronoi sites, in the shader's single
// precision. Hedgerows are planted on these bounds (land.ts), so a painted field edge carries a real hedge.
//
// KEEP IN STEP with the shader: `gh`, `gnoise`, `gfbm`, `gpavingEdgeInfo`, and in the Field branch `qWarp`,
// `fieldBasis` and `hedgeBreak`. A change on one side alone moves every hedge off its painted bound.
import type { V2 } from './geo'

const f32 = Math.fround
const fract = (x: number) => f32(x - Math.floor(x))
const K_HASH = f32(0.1031), K_DOT = f32(33.33)

/** `gh`: the ground shader's hash of a lattice point */
export function plotHash(x: number, y: number): number {
  const a0 = fract(f32(f32(x) * K_HASH)), b0 = fract(f32(f32(y) * K_HASH))
  // p3 = fract(p.xyx * .1031); p3 += dot(p3, p3.yzx + 33.33); fract((p3.x + p3.y) * p3.z)
  const d = f32(f32(f32(a0 * f32(b0 + K_DOT)) + f32(b0 * f32(a0 + K_DOT))) + f32(a0 * f32(a0 + K_DOT)))
  const a = f32(a0 + d), b = f32(b0 + d)
  return fract(f32(f32(a + b) * a))
}

/** `gnoise`: value noise on that hash */
export function plotNoise(x: number, y: number): number {
  const ix = Math.floor(x), iy = Math.floor(y)
  const fx = x - ix, fy = y - iy
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy)
  const a = plotHash(ix, iy), b = plotHash(ix + 1, iy), c = plotHash(ix, iy + 1), d = plotHash(ix + 1, iy + 1)
  return (a + (b - a) * ux) + ((c + (d - c) * ux) - (a + (b - a) * ux)) * uy
}

/** `gfbm` */
function plotFbm(x: number, y: number): number {
  return plotNoise(x, y) * 0.57 + plotNoise(x * 2.07 + 11.7, y * 2.07 + 11.7) * 0.29 + plotNoise(x * 4.13 + 27.1, y * 4.13 + 27.1) * 0.14
}

const PLOT_W = 155, PLOT_D = 118
const M00 = 0.92, M01 = 0.39, M10 = -0.39, M11 = 0.92
const DET = M00 * M11 - M01 * M10

/** `qWarp`: the displacement that takes the ruler out of the plot edges (metres) */
function plotWarp(gx: number, gz: number): V2 {
  return [
    (plotFbm(gx / 240 + 3.1, gz / 240 + 3.1) - 0.5) * 18 + (plotNoise(gx / 31 + 5.1, gz / 31 + 5.1) - 0.5) * 7.5,
    (plotFbm(gx / 240 + 17.7, gz / 240 + 17.7) - 0.5) * 18 + (plotNoise(gx / 31 + 23.9, gz / 31 + 23.9) - 0.5) * 7.5,
  ]
}

/** `fieldBasis`: a world point in plot space, where one unit is one plot */
export function toPlotSpace(g: V2): V2 {
  const w = plotWarp(g[0], g[1])
  const qx = (g[0] + w[0]) / PLOT_W, qz = (g[1] + w[1]) / PLOT_D
  return [M00 * qx + M01 * qz, M10 * qx + M11 * qz]
}

/** The world point a plot-space point is painted at (the displacement is undone by fixed-point steps) */
export function plotToWorld(b: V2): V2 {
  const tx = ((M11 * b[0] - M01 * b[1]) / DET) * PLOT_W, tz = ((-M10 * b[0] + M00 * b[1]) / DET) * PLOT_D
  let gx = tx, gz = tz
  for (let k = 0; k < 10; k++) {
    const w = plotWarp(gx, gz)
    gx = tx - w[0]
    gz = tz - w[1]
  }
  return [gx, gz]
}

/** A plot's Voronoi site in plot space (`gpavingEdgeInfo`) */
export function plotSite(ix: number, iy: number): V2 {
  return [ix + 0.14 + plotHash(ix, iy) * 0.72, iy + 0.14 + plotHash(ix + 7.3, iy + 7.3) * 0.72]
}

/** `hedgeBreak`: how strongly the shader draws the hedge at a world point, 0 where it leaves a gap */
export function hedgeStrength(g: V2): number {
  const t = Math.max(0, Math.min(1, (plotNoise(g[0] / 42 + 7.4, g[1] / 42 + 7.4) - 0.26) / 0.46))
  return t * t * (3 - 2 * t)
}

export interface PlotEdge {
  /** the edge's ends in plot space */
  a: V2
  b: V2
  /** the neighbouring plot across it, as an offset from this one */
  di: number
  dj: number
}

/** A plot's bounds: the edges of its Voronoi cell, each with the neighbour it is shared with */
export function plotEdges(ix: number, iy: number): PlotEdge[] {
  const s = plotSite(ix, iy)
  const R = 2.6
  let pts: V2[] = [[s[0] - R, s[1] - R], [s[0] + R, s[1] - R], [s[0] + R, s[1] + R], [s[0] - R, s[1] + R]]
  // tag[k]: the neighbour (as a 5 x 5 index) whose bisector the edge from pts[k] lies on, or -1 for the starting box
  let tags: number[] = [-1, -1, -1, -1]
  for (let di = -2; di <= 2; di++) for (let dj = -2; dj <= 2; dj++) {
    if (di === 0 && dj === 0) continue
    const n = plotSite(ix + di, iy + dj)
    const dx = n[0] - s[0], dz = n[1] - s[1]
    const len = Math.hypot(dx, dz), nx = dx / len, nz = dz / len, limit = len / 2
    const tag = (di + 2) * 5 + (dj + 2)
    const out: V2[] = [], outTags: number[] = []
    for (let k = 0; k < pts.length; k++) {
      const a = pts[k], b = pts[(k + 1) % pts.length]
      const da = (a[0] - s[0]) * nx + (a[1] - s[1]) * nz - limit
      const db = (b[0] - s[0]) * nx + (b[1] - s[1]) * nz - limit
      if (da <= 0) { out.push(a); outTags.push(tags[k]) }
      if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
        const t = da / (da - db)
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
        // leaving the half-plane: the next edge runs along the bisector; entering: it carries on along this edge
        outTags.push(da < 0 ? tag : tags[k])
      }
    }
    pts = out
    tags = outTags
    if (pts.length < 3) return []
  }
  const edges: PlotEdge[] = []
  for (let k = 0; k < pts.length; k++) {
    if (tags[k] < 0) continue
    edges.push({ a: pts[k], b: pts[(k + 1) % pts.length], di: Math.floor(tags[k] / 5) - 2, dj: (tags[k] % 5) - 2 })
  }
  return edges
}
