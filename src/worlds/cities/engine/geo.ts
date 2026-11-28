// Local frame for a city: x is meters east of the center, z is meters south (three.js -z is north),
// y is up. Plus the small 2D geometry helpers the generator needs.
import type { LatLng } from './types'

export type V2 = [number, number] // [x, z]

const M_PER_DEG_LAT = 110_540
const M_PER_DEG_LNG = 111_320

export interface Frame {
  lat0: number
  lng0: number
  cos0: number
}

export function makeFrame(center: LatLng): Frame {
  return { lat0: center[0], lng0: center[1], cos0: Math.cos((center[0] * Math.PI) / 180) }
}

export function toLocal(f: Frame, p: LatLng): V2 {
  return [(p[1] - f.lng0) * f.cos0 * M_PER_DEG_LNG, -(p[0] - f.lat0) * M_PER_DEG_LAT]
}

export function toLatLng(f: Frame, x: number, z: number): LatLng {
  return [f.lat0 - z / M_PER_DEG_LAT, f.lng0 + x / (f.cos0 * M_PER_DEG_LNG)]
}

export const dist = (a: V2, b: V2) => Math.hypot(a[0] - b[0], a[1] - b[1])

export function polylineLength(pts: V2[]): number {
  let L = 0
  for (let i = 1; i < pts.length; i++) L += dist(pts[i - 1], pts[i])
  return L
}

/** Points every `step` meters along a polyline, with the direction at each */
export function resample(pts: V2[], step: number): { p: V2; dir: V2; s: number }[] {
  const out: { p: V2; dir: V2; s: number }[] = []
  if (pts.length < 2) return out
  let carry = 0
  let s = 0
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i]
    const L = dist(a, b)
    if (L < 1e-6) continue
    const dir: V2 = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]
    let t = carry
    while (t <= L) {
      out.push({ p: [a[0] + dir[0] * t, a[1] + dir[1] * t], dir, s: s + t })
      t += step
    }
    carry = t - L
    s += L
  }
  const last = pts[pts.length - 1], prev = pts[pts.length - 2]
  const L = dist(prev, last) || 1
  out.push({ p: last, dir: [(last[0] - prev[0]) / L, (last[1] - prev[1]) / L], s })
  return out
}

export function pointInPolygon(p: V2, poly: V2[]): boolean {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j]
    if (zi > p[1] !== zj > p[1] && p[0] < ((xj - xi) * (p[1] - zi)) / (zj - zi) + xi) inside = !inside
  }
  return inside
}

export function polygonArea(poly: V2[]): number {
  let a = 0
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) a += (poly[j][0] + poly[i][0]) * (poly[j][1] - poly[i][1])
  return Math.abs(a / 2)
}

export function centroid(poly: V2[]): V2 {
  let x = 0, z = 0
  for (const p of poly) { x += p[0]; z += p[1] }
  return [x / poly.length, z / poly.length]
}

export function bounds(pts: V2[]): { minX: number; minZ: number; maxX: number; maxZ: number } {
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity
  for (const [x, z] of pts) {
    if (x < minX) minX = x
    if (z < minZ) minZ = z
    if (x > maxX) maxX = x
    if (z > maxZ) maxZ = z
  }
  return { minX, minZ, maxX, maxZ }
}

/** The oriented box around a footprint: its center, long side, short side and the angle of the long side */
export function orientedBox(poly: V2[]): { c: V2; L: number; W: number; rot: number } {
  // try the direction of each edge and keep the tightest box (rotating calipers, roughly)
  let best = { c: centroid(poly), L: 1, W: 1, rot: 0, area: Infinity }
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length]
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0])
    const c = Math.cos(ang), s = Math.sin(ang)
    let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity
    for (const p of poly) {
      const u = p[0] * c + p[1] * s
      const v = -p[0] * s + p[1] * c
      if (u < minU) minU = u
      if (u > maxU) maxU = u
      if (v < minV) minV = v
      if (v > maxV) maxV = v
    }
    const area = (maxU - minU) * (maxV - minV)
    if (area < best.area) {
      const cu = (minU + maxU) / 2, cv = (minV + maxV) / 2
      const box = { c: [cu * c - cv * s, cu * s + cv * c] as V2, L: maxU - minU, W: maxV - minV, rot: ang, area }
      if (box.W > box.L) { [box.L, box.W] = [box.W, box.L]; box.rot += Math.PI / 2 }
      best = box
    }
  }
  return { c: best.c, L: best.L, W: best.W, rot: best.rot }
}

/** The main direction of a polygon (angle of its longest axis) */
export function principalAngle(poly: V2[]): number {
  return orientedBox(poly).rot
}

export function distToSegment(p: V2, a: V2, b: V2): number {
  const dx = b[0] - a[0], dz = b[1] - a[1]
  const L2 = dx * dx + dz * dz
  let t = L2 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L2 : 0
  t = Math.max(0, Math.min(1, t))
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dz))
}

export function segmentIntersection(a: V2, b: V2, c: V2, d: V2): { t: number; u: number; p: V2 } | null {
  const r: V2 = [b[0] - a[0], b[1] - a[1]]
  const s: V2 = [d[0] - c[0], d[1] - c[1]]
  const den = r[0] * s[1] - r[1] * s[0]
  if (Math.abs(den) < 1e-9) return null
  const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den
  const u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den
  if (t < 0 || t > 1 || u < 0 || u > 1) return null
  return { t, u, p: [a[0] + t * r[0], a[1] + t * r[1]] }
}

/** The parts of a straight line that lie inside a polygon, as segments */
export function clipLineToPolygon(a: V2, b: V2, poly: V2[]): [V2, V2][] {
  const ts: number[] = [0, 1]
  for (let i = 0; i < poly.length; i++) {
    const hit = segmentIntersection(a, b, poly[i], poly[(i + 1) % poly.length])
    if (hit) ts.push(hit.t)
  }
  ts.sort((x, y) => x - y)
  const out: [V2, V2][] = []
  for (let i = 1; i < ts.length; i++) {
    const t0 = ts[i - 1], t1 = ts[i]
    if (t1 - t0 < 1e-6) continue
    const m = (t0 + t1) / 2
    const mid: V2 = [a[0] + (b[0] - a[0]) * m, a[1] + (b[1] - a[1]) * m]
    if (pointInPolygon(mid, poly)) {
      out.push([
        [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0],
        [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1],
      ])
    }
  }
  return out
}

/** A circle as a polygon */
export function circle(c: V2, r: number, n = 48): V2[] {
  const out: V2[] = []
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    out.push([c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r])
  }
  return out
}

export function rotate(p: V2, ang: number): V2 {
  const c = Math.cos(ang), s = Math.sin(ang)
  return [p[0] * c - p[1] * s, p[0] * s + p[1] * c]
}

/** append every item of from to to: like to.push(...from), which overflows the call stack for long arrays */
export function pushAll<T>(to: T[], from: readonly T[]): T[] {
  for (let i = 0; i < from.length; i++) to.push(from[i])
  return to
}
