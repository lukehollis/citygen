// What occupies the ground, and when: landmarks, walls, streets, water. Houses ask it whether a lot is
// free when they would be built, and learn when a later street or monument will clear them away.
import type { V2 } from './geo'
import { distToSegment, pointInPolygon } from './geo'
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
    const out: Obstacle[] = [...(this.full.get(k) ?? [])]
    for (const o of this.cells.get(k) ?? []) {
      if (p[0] < o.minX || p[0] > o.maxX || p[1] < o.minZ || p[1] > o.maxZ) continue
      if (covers(o, p)) out.push(o)
    }
    return out
  }

  /**
   * For something standing over `pts` from `life.from`: null if the ground is taken then, otherwise the
   * year it must give way (the start of the first later obstacle), or its own end
   */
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
      const fulls = this.full.get(k) ?? []
      for (const o of [...fulls, ...(this.cells.get(k) ?? [])]) {
        if (seen.has(o) || (skip && skip(o))) continue
        if (!fulls.includes(o) && (p[0] < o.minX || p[0] > o.maxX || p[1] < o.minZ || p[1] > o.maxZ || !covers(o, p))) continue
        seen.add(o)
        if (o.life.to <= life.begun) continue // gone before it was built
        if (o.life.begun <= life.begun) return null // there already
        end = Math.min(end, o.life.begun) // cleared away for it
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

function covers(o: Obstacle, p: V2): boolean {
  if (o.poly) return pointInPolygon(p, o.poly)
  if (o.line) {
    const half = (o.width ?? 0) / 2
    for (let i = 1; i < o.line.length; i++) if (distToSegment(p, o.line[i - 1], o.line[i]) <= half) return true
  }
  return false
}

/** Points spread over a rotated rectangle, to test it against the obstacles */
export function rectSamples(c: V2, w: number, d: number, rot: number, n = 3): V2[] {
  const cs = Math.cos(rot), sn = Math.sin(rot)
  const out: V2[] = []
  for (let a = 0; a < n; a++) {
    for (let b = 0; b < n; b++) {
      const u = (a / (n - 1) - 0.5) * w * 0.96, v = (b / (n - 1) - 0.5) * d * 0.96
      out.push([c[0] + u * cs - v * sn, c[1] + u * sn + v * cs])
    }
  }
  return out
}
