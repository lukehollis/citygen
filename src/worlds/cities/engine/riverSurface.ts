import type { V2 } from './geo'
import type { MeshBuilder } from './solids'

export interface RiverSection {
  pts: V2[]
  width: number
}

export interface RiverSurfaceOptions {
  /** Maximum spacing between cross-sections; authored bends are always retained. */
  step?: number
  /** Extra water width under the banks on each side. */
  bankOverlap?: number
  /** Distance from the channel's reference level to its visible surface. */
  surfaceDrop?: number
}

export interface RiverSurfaceGeometry {
  positions: Float32Array
  indices: Uint32Array
}

export function waterBodyWidth(w: { width_m?: number; width?: number }, fallback = 80): number {
  for (const width of [w.width_m, w.width]) if (width !== undefined && Number.isFinite(width) && width > 0) return width
  return fallback
}

/** Group arms of one named body, but never different historical windows. */
export function riverBodyKey(w: { id: string; name?: string; from?: number; to?: number }): string {
  const name = w.name?.trim().replace(/\s*\(.*/, '') || w.id
  return `${name}|${w.from ?? ''}|${w.to ?? ''}`
}

/** Sample every arm before carving any of them, using Ground.carveRiver's original percentile. */
export function sharedRiverLevel(sections: readonly RiverSection[], height: (x: number, z: number) => number): number {
  const samples: number[] = []
  for (const section of sections) for (const [x, z] of section.pts) {
    const h = height(x, z)
    if (Number.isFinite(h)) samples.push(h)
  }
  samples.sort((a, b) => a - b)
  return samples[Math.floor(samples.length * 0.15)] ?? 0
}

function cleanCenterline(pts: V2[]): V2[] {
  const out: V2[] = []
  for (const p of pts) {
    if (!Number.isFinite(p[0]) || !Number.isFinite(p[1])) continue
    const last = out[out.length - 1]
    if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) > 1e-6) out.push([p[0], p[1]])
  }
  return out
}

function direction(a: V2, b: V2): V2 {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  return [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
}

function sampleCenterline(pts: V2[], step: number): V2[] {
  const line = cleanCenterline(pts)
  if (line.length < 2) return line
  const out: V2[] = [line[0]]
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i]
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    const parts = Math.max(1, Math.ceil(length / step))
    for (let part = 1; part <= parts; part++) {
      const t = part / parts
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
    }
  }
  return out
}

interface SweepEdge {
  a: V2
  b: V2
  polygon: number
}

function sourceStrips(sections: readonly RiverSection[], options: RiverSurfaceOptions): V2[][] {
  const step = options.step !== undefined && Number.isFinite(options.step) && options.step > 0 ? options.step : 12
  const overlap = options.bankOverlap !== undefined && Number.isFinite(options.bankOverlap) ? Math.max(0, options.bankOverlap) : 8
  const polygons: V2[][] = []
  for (const section of sections) {
    const line = sampleCenterline(section.pts, step)
    if (line.length < 2 || !Number.isFinite(section.width) || section.width <= 0) continue
    const half = section.width / 2 + overlap
    const normals: V2[] = []
    for (let i = 1; i < line.length; i++) {
      const d = direction(line[i - 1], line[i]), n: V2 = [-d[1], d[0]], a = line[i - 1], b = line[i]
      normals.push(n)
      polygons.push([
        [a[0] + n[0] * half, a[1] + n[1] * half], [b[0] + n[0] * half, b[1] + n[1] * half],
        [b[0] - n[0] * half, b[1] - n[1] * half], [a[0] - n[0] * half, a[1] - n[1] * half],
      ])
    }
    for (let i = 1; i < line.length - 1; i++) {
      const a = normals[i - 1], b = normals[i], p = line[i]
      if (Math.abs(a[0] * b[1] - a[1] * b[0]) < 1e-9) continue
      for (const side of [1, -1]) polygons.push([
        p, [p[0] + a[0] * half * side, p[1] + a[1] * half * side],
        [p[0] + b[0] * half * side, p[1] + b[1] * half * side],
      ])
    }
  }
  return polygons
}

function surfaceLevel(level: number, options: RiverSurfaceOptions): number {
  if (!Number.isFinite(level)) throw new RangeError('A river body needs one finite shared level')
  const drop = options.surfaceDrop !== undefined && Number.isFinite(options.surfaceDrop) ? Math.max(0, options.surfaceDrop) : 0.6
  return level - drop
}

function atX(edge: SweepEdge, x: number): number {
  return edge.a[1] + ((x - edge.a[0]) / (edge.b[0] - edge.a[0])) * (edge.b[1] - edge.a[1])
}

/**
 * Clip the union of all channel spans into vertical, non-overlapping trapezoids. Every edge crossing is an event,
 * so offset curves can fold at tight bends and island arms can rejoin without coplanar faces stacking up.
 */
export function riverSurfaceGeometry(sections: readonly RiverSection[], level: number, options: RiverSurfaceOptions = {}): RiverSurfaceGeometry {
  const y = surfaceLevel(level, options)
  const polygons = sourceStrips(sections, options)
  type BoxEdge = SweepEdge & { minX: number; maxX: number; minZ: number; maxZ: number }
  type PolySpan = { minX: number; maxX: number; edges: BoxEdge[] }
  const edges: BoxEdge[] = [], byPolygon: PolySpan[] = [], events = new Set<number>()
  for (let p = 0; p < polygons.length; p++) {
    const poly = polygons[p], list: BoxEdge[] = []
    let pMinX = Infinity, pMaxX = -Infinity
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length]
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1e-9) continue
      const minX = a[0] < b[0] ? a[0] : b[0], maxX = a[0] > b[0] ? a[0] : b[0]
      const minZ = a[1] < b[1] ? a[1] : b[1], maxZ = a[1] > b[1] ? a[1] : b[1]
      if (minX < pMinX) pMinX = minX
      if (maxX > pMaxX) pMaxX = maxX
      const edge: BoxEdge = { a, b, polygon: p, minX, maxX, minZ, maxZ }
      edges.push(edge)
      list.push(edge)
      events.add(a[0])
      events.add(b[0])
    }
    if (list.length) byPolygon.push({ minX: pMinX, maxX: pMaxX, edges: list })
  }
  // Sort edges by minX so the crossing sweep terminates immediately once b.minX >= a.maxX
  edges.sort((a, b) => a.minX - b.minX)
  for (let i = 0; i < edges.length; i++) {
    const a = edges[i]
    for (let j = i + 1; j < edges.length; j++) {
      const b = edges[j]
      if (b.minX >= a.maxX) break
      if (a.polygon === b.polygon || b.maxX <= a.minX) continue
      if (a.maxZ < b.minZ || b.maxZ < a.minZ) continue
      const rx = a.b[0] - a.a[0], rz = a.b[1] - a.a[1], sx = b.b[0] - b.a[0], sz = b.b[1] - b.a[1]
      const denominator = rx * sz - rz * sx
      if (Math.abs(denominator) < 1e-10) continue
      const qx = b.a[0] - a.a[0], qz = b.a[1] - a.a[1]
      const t = (qx * sz - qz * sx) / denominator, u = (qx * rz - qz * rx) / denominator
      if (t > 0 && t < 1 && u > 0 && u < 1) events.add(a.a[0] + t * rx)
    }
  }
  byPolygon.sort((a, b) => a.minX - b.minX)
  const xs = [...events].filter(Number.isFinite).sort((a, b) => a - b).filter((x, i, all) => i === 0 || x - all[i - 1] > 1e-7)
  const positions: number[] = [], indices: number[] = [], vertices = new Map<string, number>()
  const vertex = (x: number, z: number) => {
    const key = `${Math.round(x * 1e6)},${Math.round(z * 1e6)}`
    const old = vertices.get(key)
    if (old !== undefined) return old
    const index = positions.length / 3
    positions.push(x, y, z)
    vertices.set(key, index)
    return index
  }
  const triangle = (a: V2, b: V2, c: V2) => {
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    if (Math.abs(area) < 1e-8) return
    const ia = vertex(a[0], a[1]), ib = vertex(b[0], b[1]), ic = vertex(c[0], c[1])
    if (area < 0) indices.push(ia, ib, ic)
    else indices.push(ia, ic, ib)
  }
  // Active polygon sweep pointer so each vertical strip only touches polygons straddling mid
  let polyCursor = 0
  const activePolys: PolySpan[] = []
  for (let s = 1; s < xs.length; s++) {
    const x0 = xs[s - 1], x1 = xs[s], mid = (x0 + x1) / 2
    while (polyCursor < byPolygon.length && byPolygon[polyCursor].minX <= mid) {
      if (byPolygon[polyCursor].maxX > mid) activePolys.push(byPolygon[polyCursor])
      polyCursor++
    }
    let write = 0
    for (let k = 0; k < activePolys.length; k++) {
      if (activePolys[k].maxX > mid) activePolys[write++] = activePolys[k]
    }
    activePolys.length = write
    type Interval = { low: number; high: number; low0: number; low1: number; high0: number; high1: number }
    const intervals: Interval[] = []
    for (let pi = 0; pi < activePolys.length; pi++) {
      const list = activePolys[pi].edges
      const crossings: { z: number; z0: number; z1: number }[] = []
      for (let ei = 0; ei < list.length; ei++) {
        const edge = list[ei]
        if ((edge.a[0] > mid) === (edge.b[0] > mid)) continue
        crossings.push({ z: atX(edge, mid), z0: atX(edge, x0), z1: atX(edge, x1) })
      }
      crossings.sort((a, b) => a.z - b.z)
      for (let i = 1; i < crossings.length; i += 2) {
        const low = crossings[i - 1], high = crossings[i]
        if (high.z - low.z > 1e-8) intervals.push({ low: low.z, high: high.z, low0: low.z0, low1: low.z1, high0: high.z0, high1: high.z1 })
      }
    }
    intervals.sort((a, b) => a.low - b.low)
    const joined: Interval[] = []
    for (const interval of intervals) {
      const last = joined[joined.length - 1]
      if (!last || interval.low > last.high + 1e-8) joined.push(interval)
      else {
        last.low0 = Math.min(last.low0, interval.low0)
        last.low1 = Math.min(last.low1, interval.low1)
        if (interval.high > last.high) {
          last.high = interval.high
          last.high0 = interval.high0
          last.high1 = interval.high1
        }
      }
    }
    for (const interval of joined) {
      const a: V2 = [x0, interval.low0], b: V2 = [x0, interval.high0], c: V2 = [x1, interval.high1], d: V2 = [x1, interval.low1]
      triangle(a, b, c)
      triangle(a, c, d)
    }
  }
  return { positions: Float32Array.from(positions), indices: Uint32Array.from(indices) }
}

/** Append one clipped body mesh with the city's existing lifetime and color path. */
export function appendRiverSurface(mesh: MeshBuilder, sections: readonly RiverSection[], level: number, color: [number, number, number] = [63, 127, 159], options: RiverSurfaceOptions = {}): void {
  const geometry = riverSurfaceGeometry(sections, level, options)
  const p = geometry.positions
  for (let i = 0; i < geometry.indices.length; i += 3) {
    const point = (offset: number) => {
      const v = geometry.indices[i + offset] * 3
      return [p[v], p[v + 1], p[v + 2]]
    }
    mesh.tri(point(0), point(1), point(2), color)
  }
}
