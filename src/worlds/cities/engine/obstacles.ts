// What occupies the ground, and when: landmarks, buildings, walls, streets, water and planting. Houses ask it whether a lot is
// free when they would be built, and learn when a later street or monument will clear them away.
import type { V2 } from './geo'
import { dist, distToSegment, pointInPolygon, segmentIntersection } from './geo'
import type { Life } from './time'

export interface Obstacle {
  life: Life
  /** an outline, or a line with a width */
  poly?: V2[]
  line?: V2[]
  width?: number
  minX: number; minZ: number; maxX: number; maxZ: number
  /** what it is, for debugging and for exceptions (a street doesn't block its own lots) */
  kind: 'landmark' | 'wall' | 'street' | 'water' | 'green' | 'building'
  id: string
}

const CELL = 32

export class Obstacles {
  private cells = new Map<number, Obstacle[]>()
  /** obstacles that cover a whole cell: no shape test needed there */
  private full = new Map<number, Obstacle[]>()
  readonly all: Obstacle[] = []

  private key(i: number, j: number) { return (i + 32768) * 65536 + (j + 32768) }

  add(o: Omit<Obstacle, 'minX' | 'minZ' | 'maxX' | 'maxZ'>) {
    // a long line (an avenue, a lane of many bends) goes in as short pieces, so a test meets a few segments, not all
    if (o.line && o.line.length > 6) {
      for (let i = 0; i < o.line.length - 1; i += 4) this.add({ ...o, line: o.line.slice(i, Math.min(o.line.length, i + 5)) })
      return
    }
    const pts = o.poly ?? o.line ?? []
    if (!pts.length) return
    const pad = (o.width ?? 0) / 2
    let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity
    for (const [x, z] of pts) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z) }
    const ob: Obstacle = { ...o, minX: minX - pad, minZ: minZ - pad, maxX: maxX + pad, maxZ: maxZ + pad }
    this.all.push(ob)
    const i0 = Math.floor(ob.minX / CELL), i1 = Math.floor(ob.maxX / CELL), j0 = Math.floor(ob.minZ / CELL), j1 = Math.floor(ob.maxZ / CELL)
    // a big outline (a river, a park, a palace's grounds): cells wholly inside it are covered without testing, cells
    // wholly outside don't hold it, and only the cells its edges cross keep the exact test
    if (o.poly && (i1 - i0 + 1) * (j1 - j0 + 1) > 16) {
      const edge = new Set<number>()
      for (let e = 0; e < o.poly.length; e++) {
        const a = o.poly[e], b = o.poly[(e + 1) % o.poly.length]
        const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (CELL * 0.5)))
        for (let t = 0; t <= steps; t++) {
          const x = a[0] + ((b[0] - a[0]) * t) / steps, z = a[1] + ((b[1] - a[1]) * t) / steps
          edge.add(this.key(Math.floor(x / CELL), Math.floor(z / CELL)))
        }
      }
      for (let i = i0; i <= i1; i++) {
        for (let j = j0; j <= j1; j++) {
          const k = this.key(i, j)
          if (edge.has(k)) this.push(this.cells, k, ob)
          else if (pointInPolygon([(i + 0.5) * CELL, (j + 0.5) * CELL], o.poly)) this.push(this.full, k, ob)
        }
      }
      return
    }
    if (o.line && (i1 - i0 + 1) * (j1 - j0 + 1) > 16) {
      const brush = Math.max(1, Math.ceil(pad / CELL))
      const visited = new Set<number>()
      for (let e = 1; e < o.line.length; e++) {
        const a = o.line[e - 1], b = o.line[e]
        const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (CELL * 0.5)))
        for (let t = 0; t <= steps; t++) {
          const x = a[0] + ((b[0] - a[0]) * t) / steps, z = a[1] + ((b[1] - a[1]) * t) / steps
          const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL)
          for (let di = -brush; di <= brush; di++) {
            const ni = ci + di
            if (ni < i0 || ni > i1) continue
            for (let dj = -brush; dj <= brush; dj++) {
              const nj = cj + dj
              if (nj < j0 || nj > j1) continue
              const k = this.key(ni, nj)
              if (visited.has(k)) continue
              visited.add(k)
              this.push(this.cells, k, ob)
            }
          }
        }
      }
      return
    }
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) this.push(this.cells, this.key(i, j), ob)
  }

  private push(map: Map<number, Obstacle[]>, k: number, ob: Obstacle) {
    const list = map.get(k)
    if (list) list.push(ob)
    else map.set(k, [ob])
  }

  /** obstacles whose shape covers the point */
  at(p: V2): Obstacle[] {
    const k = this.key(Math.floor(p[0] / CELL), Math.floor(p[1] / CELL))
    const fulls = this.full.get(k)
    const list = this.cells.get(k)
    if (!fulls && !list) return []
    const out: Obstacle[] = fulls ? fulls.slice() : []
    if (list) {
      for (let i = 0; i < list.length; i++) {
        const o = list[i]
        if (p[0] < o.minX || p[0] > o.maxX || p[1] < o.minZ || p[1] > o.maxZ) continue
        if (covers(o, p)) out.push(o)
      }
    }
    return out
  }

  /** Obstacles intersecting the full width of a line, found through the same spatial index as point queries. */
  intersecting(line: V2[], width = 0, skip?: (o: Obstacle) => boolean): Obstacle[] {
    if (line.length < 2) return []
    const pad = width / 2
    let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity
    for (const [x, z] of line) {
      minX = Math.min(minX, x - pad); maxX = Math.max(maxX, x + pad)
      minZ = Math.min(minZ, z - pad); maxZ = Math.max(maxZ, z + pad)
    }
    const seen = new Set<Obstacle>()
    const out: Obstacle[] = []
    const testList = (list: Obstacle[] | undefined) => {
      if (!list) return
      for (let idx = 0; idx < list.length; idx++) {
        const o = list[idx]
        if (seen.has(o) || (skip && skip(o))) continue
        seen.add(o)
        if (maxX < o.minX || minX > o.maxX || maxZ < o.minZ || minZ > o.maxZ) continue
        if (lineIntersectsObstacle(line, width, o)) out.push(o)
      }
    }
    for (let i = Math.floor(minX / CELL); i <= Math.floor(maxX / CELL); i++) {
      for (let j = Math.floor(minZ / CELL); j <= Math.floor(maxZ / CELL); j++) {
        const k = this.key(i, j)
        testList(this.full.get(k))
        testList(this.cells.get(k))
      }
    }
    return out
  }

  /** Obstacles intersecting a filled polygon, including containment and edge-only crossings. */
  intersectingPolygon(poly: V2[], skip?: (o: Obstacle) => boolean): Obstacle[] {
    if (poly.length < 3) return []
    let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity
    for (const [x, z] of poly) {
      minX = Math.min(minX, x); maxX = Math.max(maxX, x)
      minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z)
    }
    const seen = new Set<Obstacle>()
    const out: Obstacle[] = []
    const testList = (list: Obstacle[] | undefined) => {
      if (!list) return
      for (let idx = 0; idx < list.length; idx++) {
        const o = list[idx]
        if (seen.has(o) || (skip && skip(o))) continue
        seen.add(o)
        if (maxX < o.minX || minX > o.maxX || maxZ < o.minZ || minZ > o.maxZ) continue
        if (o.poly && polygonsIntersect(poly, o.poly)) out.push(o)
        else if (o.line && lineIntersectsPolygon(o.line, (o.width ?? 0) / 2, poly)) out.push(o)
      }
    }
    for (let i = Math.floor(minX / CELL); i <= Math.floor(maxX / CELL); i++) {
      for (let j = Math.floor(minZ / CELL); j <= Math.floor(maxZ / CELL); j++) {
        const k = this.key(i, j)
        testList(this.full.get(k))
        testList(this.cells.get(k))
      }
    }
    return out
  }

  /** the obstacles over any of `pts` */
  covering(pts: V2[], skip?: (o: Obstacle) => boolean): Obstacle[] {
    const seen = new Set<Obstacle>()
    for (const p of pts) {
      const k = this.key(Math.floor(p[0] / CELL), Math.floor(p[1] / CELL))
      for (const o of this.full.get(k) ?? []) if (!(skip && skip(o))) seen.add(o)
      for (const o of this.cells.get(k) ?? []) {
        if (seen.has(o) || (skip && skip(o))) continue
        if (p[0] < o.minX || p[0] > o.maxX || p[1] < o.minZ || p[1] > o.maxZ || !covers(o, p)) continue
        seen.add(o)
      }
    }
    return [...seen]
  }

  until(pts: V2[], life: Life, skip?: (o: Obstacle) => boolean): number | null {
    let end = life.to
    const seen = new Set<Obstacle>()
    for (const p of pts) {
      const k = this.key(Math.floor(p[0] / CELL), Math.floor(p[1] / CELL))
      const fulls = this.full.get(k)
      if (fulls) {
        for (let i = 0; i < fulls.length; i++) {
          const o = fulls[i]
          if (seen.has(o) || (skip && skip(o))) continue
          seen.add(o)
          if (o.life.to <= life.begun) continue
          if (o.life.begun <= life.begun) return null
          if (o.life.begun < end) end = o.life.begun
        }
      }
      const list = this.cells.get(k)
      if (list) {
        for (let i = 0; i < list.length; i++) {
          const o = list[i]
          if (seen.has(o) || (skip && skip(o))) continue
          if (p[0] < o.minX || p[0] > o.maxX || p[1] < o.minZ || p[1] > o.maxZ || !covers(o, p)) continue
          seen.add(o)
          if (o.life.to <= life.begun) continue // gone before it was built
          if (o.life.begun <= life.begun) return null // there already
          if (o.life.begun < end) end = o.life.begun // cleared away for it
        }
      }
    }
    return end > life.from ? end : null
  }
}

/**
 * For something that would stand over `pts` from `life.begun`: the year it can go up (once whatever stands there then
 * has gone) and the year it must give way to something built there later (or its own end); null if the ground is
 * never free in its lifetime
 */
export function clearSpan(obstacles: Obstacles, pts: V2[], life: Life, skip?: (o: Obstacle) => boolean): { begun: number; to: number } | null {
  const found = obstacles.covering(pts, skip)
  let begun = life.begun
  for (let moved = true; moved;) {
    moved = false
    for (const o of found) {
      if (o.life.begun <= begun && o.life.to > begun) { begun = o.life.to; moved = true }
    }
  }
  let to = life.to
  for (const o of found) if (o.life.begun > begun) to = Math.min(to, o.life.begun)
  return to > Math.max(begun, life.from) ? { begun, to } : null
}

export interface ClearLinePart {
  pts: V2[]
  life: Life
}

/**
 * Split a line around the full footprints of obstacles throughout its life. Only intersecting fragments are removed;
 * later construction and demolition produce separate dated parts rather than deleting or blocking the whole route.
 */
export function clearLine(
  obstacles: Obstacles, pts: V2[], width: number, life: Life, skip?: (o: Obstacle) => boolean,
): ClearLinePart[] {
  const out: ClearLinePart[] = []
  const push = (a: V2, b: V2, span: Life) => {
    if (dist(a, b) < 1e-6 || span.to <= span.begun) return
    const last = out[out.length - 1]
    if (last && dist(last.pts[last.pts.length - 1], a) < 1e-6
      && last.life.begun === span.begun && last.life.from === span.from && last.life.to === span.to) {
      last.pts.push(b)
    } else out.push({ pts: [a, b], life: span })
  }
  const emit = (a: V2, b: V2, span: Life, blockers: Obstacle[], depth: number) => {
    const hits = blockers.filter(o => lineIntersectsObstacle([a, b], width, o))
    if (!hits.length) { push(a, b, span); return }
    // A fragment still touching an obstacle at the resolution limit is withheld, never emitted speculatively.
    if (depth >= 8 || dist(a, b) <= 0.0625) return
    const m: V2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    emit(a, m, span, hits, depth + 1)
    emit(m, b, span, hits, depth + 1)
  }
  for (let i = 1; i < pts.length; i++) {
    const start = pts[i - 1], end = pts[i]
    const length = dist(start, end)
    if (length < 1e-6) continue
    const pieces = Math.max(1, Math.ceil(length / 8))
    for (let k = 0; k < pieces; k++) {
      const t0 = k / pieces, t1 = (k + 1) / pieces
      const a: V2 = [start[0] + (end[0] - start[0]) * t0, start[1] + (end[1] - start[1]) * t0]
      const b: V2 = [start[0] + (end[0] - start[0]) * t1, start[1] + (end[1] - start[1]) * t1]
      const hits = obstacles.intersecting([a, b], width, skip)
        .filter(o => o.life.begun < life.to && o.life.to > life.begun)
      if (!hits.length) { push(a, b, life); continue }
      const years = [life.begun, life.to]
      for (const o of hits) {
        if (o.life.begun > life.begun && o.life.begun < life.to) years.push(o.life.begun)
        if (o.life.to > life.begun && o.life.to < life.to) years.push(o.life.to)
      }
      years.sort((x, y) => x - y)
      for (let y = 1; y < years.length; y++) {
        const from = years[y - 1], to = years[y]
        if (to <= from) continue
        const span: Life = {
          begun: Math.max(life.begun, from),
          from: Math.min(to, Math.max(life.from, from)),
          to,
        }
        const active = hits.filter(o => o.life.begun <= from && o.life.to > from)
        if (!active.length) push(a, b, span)
        else emit(a, b, span, active, 0)
      }
    }
  }
  const spans = new Map<string, ClearLinePart[]>()
  for (const part of out) {
    const key = `${part.life.begun}|${part.life.from}|${part.life.to}`
    const group = spans.get(key)
    if (group) group.push(part)
    else spans.set(key, [part])
  }
  const merged: ClearLinePart[] = []
  for (const group of spans.values()) {
    const combined: ClearLinePart[] = []
    for (const part of group) {
      const last = combined[combined.length - 1]
      if (last && dist(last.pts[last.pts.length - 1], part.pts[0]) < 1e-6) {
        for (let i = 1; i < part.pts.length; i++) last.pts.push(part.pts[i])
      } else combined.push({ pts: [...part.pts], life: part.life })
    }
    for (const part of combined) merged.push(part)
  }
  return merged
}

function lineIntersectsObstacle(line: V2[], width: number, o: Obstacle): boolean {
  const half = width / 2
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i]
    if (o.poly) {
      const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz)
      if (length < 1e-9) continue
      const nx = -dz / length * half, nz = dx / length * half
      const quad: V2[] = [[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]]
      if (polygonsIntersect(quad, o.poly)) return true
    } else if (o.line) {
      for (let j = 1; j < o.line.length; j++) {
        if (segmentDistance(a, b, o.line[j - 1], o.line[j]) <= half + (o.width ?? 0) / 2 + 1e-7) return true
      }
    }
  }
  return false
}

function polygonsIntersect(a: V2[], b: V2[]): boolean {
  if (a.some(p => pointInPolygon(p, b)) || b.some(p => pointInPolygon(p, a))) return true
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < b.length; j++) {
      if (segmentIntersection(a[i], a[(i + 1) % a.length], b[j], b[(j + 1) % b.length])) return true
    }
  }
  return false
}

function segmentDistance(a: V2, b: V2, c: V2, d: V2): number {
  if (segmentIntersection(a, b, c, d)) return 0
  return Math.min(distToSegment(a, c, d), distToSegment(b, c, d), distToSegment(c, a, b), distToSegment(d, a, b))
}

function lineIntersectsPolygon(line: V2[], radius: number, poly: V2[]): boolean {
  if (line.some(p => pointInPolygon(p, poly))) return true
  for (let i = 1; i < line.length; i++) {
    for (let j = 0; j < poly.length; j++) {
      if (segmentDistance(line[i - 1], line[i], poly[j], poly[(j + 1) % poly.length]) <= radius + 1e-7) return true
    }
  }
  return false
}

function covers(o: Obstacle, p: V2): boolean {
  if (o.poly) return pointInPolygon(p, o.poly)
  if (o.line) {
    const half = (o.width ?? 0) / 2
    for (let i = 1; i < o.line.length; i++) if (distToSegment(p, o.line[i - 1], o.line[i]) <= half) return true
  }
  return false
}

/** Points spread over a rotated rectangle, to test it against the obstacles */
export function rectSamples(c: V2, w: number, d: number, rot: number, n = 3, cover = 0.96): V2[] {
  const cs = Math.cos(rot), sn = Math.sin(rot)
  const out: V2[] = []
  for (let a = 0; a < n; a++) {
    for (let b = 0; b < n; b++) {
      const u = (a / (n - 1) - 0.5) * w * cover, v = (b / (n - 1) - 0.5) * d * cover
      out.push([c[0] + u * cs - v * sn, c[1] + u * sn + v * cs])
    }
  }
  return out
}
