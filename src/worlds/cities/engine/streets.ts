// Streets: the plan's named streets, and the lanes the generator lays out inside each district, each
// with its lifetime. The walking graph keeps every street's years on its edges, so people only walk the
// streets of the year shown.
import type { V2 } from './geo'
import { centroid, clipLineToPolygon, dist, orientedBox, pointInPolygon, polylineLength, resample } from './geo'
import type { Ground } from './ground'
import { clearLine, type Obstacle, type Obstacles } from './obstacles'
import type { Rng } from './rng'
import type { Life } from './time'

export interface StreetLine {
  id: string
  name?: string
  pts: V2[]
  width: number
  major: boolean
  /** laid out by the generator inside a district */
  auto: boolean
  life: Life
  surface?: string
  trees?: boolean
  color?: string
}

/** The direction a district's lanes run: along the main street through it, or its long axis */
export function districtAngle(poly: V2[], streets: StreetLine[]): number {
  const c = centroid(poly)
  let best: { len: number; ang: number } | null = null
  for (const s of streets) {
    for (let i = 1; i < s.pts.length; i++) {
      const a = s.pts[i - 1], b = s.pts[i]
      const mid: V2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
      if (!pointInPolygon(mid, poly)) continue
      const len = dist(a, b) * (s.major ? 2 : 1) / (1 + dist(mid, c) / 500)
      if (!best || len > best.len) best = { len, ang: Math.atan2(b[1] - a[1], b[0] - a[0]) }
    }
  }
  return best ? best.ang : orientedBox(poly).rot
}

/**
 * Lanes inside a district: a grid turned to its angle, wavy if organic, and only where this district owns the ground.
 * Full-footprint, lifetime-aware clearance is applied to the finished network by clearStreets.
 */
export function gridStreets(
  id: string, poly: V2[], angle: number, spacing: number, organic: boolean, rng: Rng, life: Life,
  owns: (p: V2) => boolean, width: number,
): StreetLine[] {
  const out: StreetLine[] = []
  const box = orientedBox(poly)
  const reach = Math.hypot(box.L, box.W) / 2 + spacing
  const c = box.c
  let n = 0
  for (const [dirAng, sp] of [[angle, spacing], [angle + Math.PI / 2, spacing * (organic ? 1.25 : 1.5)]] as [number, number][]) {
    const dir: V2 = [Math.cos(dirAng), Math.sin(dirAng)], nrm: V2 = [-dir[1], dir[0]]
    for (let o = -reach + rng.range(0, sp); o < reach; o += sp * (organic ? rng.range(0.75, 1.3) : 1)) {
      const a: V2 = [c[0] + nrm[0] * o - dir[0] * reach, c[1] + nrm[1] * o - dir[1] * reach]
      const b: V2 = [c[0] + nrm[0] * o + dir[0] * reach, c[1] + nrm[1] * o + dir[1] * reach]
      for (const [p, q] of clipLineToPolygon(a, b, poly)) {
        let pts: V2[] = resample([p, q], organic ? 14 : 1e9).map(s => s.p)
        if (organic) {
          const phase = rng() * 10, amp = sp * 0.12
          pts = pts.map((pt, i) => {
            const k = Math.sin(i * 0.7 + phase) * amp + rng.range(-1.5, 1.5)
            return [pt[0] + nrm[0] * k, pt[1] + nrm[1] * k] as V2
          })
        }
        let run: V2[] = []
        const flush = () => {
          if (run.length >= 2 && polylineLength(run) > sp * 0.5) out.push({ id: `${id}:${n++}`, pts: run, width, major: false, auto: true, life })
          run = []
        }
        for (const s of resample(pts, 4)) {
          if (!owns(s.p)) flush()
          else run.push(s.p)
        }
        flush()
        // the odd lane is left out, so blocks vary in size
        if (organic && out.length && rng.chance(0.18)) out.pop()
      }
    }
  }
  return out
}

/**
 * Lanes of an organic ancient quarter. Long streets run a block's depth apart and bend together, so the blocks between
 * them keep their depth while the fabric curves; short alleys cross one block at a time and stagger from block to block
 * (T-junctions, never a through grid). This is the pattern of the Severan Marble Plan's Subura and Trastevere fragments:
 * elongated insula blocks lined with tabernae and cut by irregular angiportus.
 */
export function stripStreets(
  id: string, poly: V2[], angle: number, blockDepth: number, rng: Rng, life: Life, owns: (p: V2) => boolean, width: number,
): StreetLine[] {
  const out: StreetLine[] = []
  const box = orientedBox(poly)
  const reach = Math.hypot(box.L, box.W) / 2 + blockDepth
  const c = box.c
  const dir: V2 = [Math.cos(angle), Math.sin(angle)], nrm: V2 = [-dir[1], dir[0]]
  const TAU = Math.PI * 2
  const bendA = blockDepth * rng.range(0.28, 0.52), bendL = rng.range(260, 430), bendP = rng() * TAU
  const kinkA = blockDepth * rng.range(0.05, 0.12), kinkL = rng.range(95, 150), kinkP = rng() * TAU
  const shared = (t: number) => Math.sin((t / bendL) * TAU + bendP) * bendA + Math.sin((t / kinkL) * TAU + kinkP) * kinkA
  const lanes: { o: number; a: number; l: number; p: number }[] = []
  for (let o = -reach + rng.range(0, blockDepth); o < reach; o += blockDepth * rng.range(0.84, 1.2)) {
    lanes.push({ o, a: rng.range(0.5, 1.6), l: rng.range(55, 95), p: rng() * TAU })
  }
  const at = (k: number, t: number): V2 => {
    const lane = lanes[k]
    const off = lane.o + shared(t) + Math.sin((t / lane.l) * TAU + lane.p) * lane.a
    return [c[0] + dir[0] * t + nrm[0] * off, c[1] + dir[1] * t + nrm[1] * off]
  }
  let n = 0
  const emit = (pts: V2[], w: number, minLength: number) => {
    let run: V2[] = []
    const flush = () => {
      if (run.length >= 2 && polylineLength(run) > minLength) out.push({ id: `${id}:${n++}`, pts: run, width: w, major: false, auto: true, life })
      run = []
    }
    for (const s of resample(pts, 4)) {
      if (!pointInPolygon(s.p, poly) || !owns(s.p)) flush()
      else run.push(s.p)
    }
    flush()
  }
  for (let k = 0; k < lanes.length; k++) {
    const pts: V2[] = []
    for (let t = -reach; t <= reach; t += 8) pts.push(at(k, t))
    emit(pts, width, blockDepth * 0.6)
  }
  const blockLength = Math.max(64, Math.min(130, blockDepth * 2.3))
  const alleyWidth = Math.max(2.6, width * 0.7)
  for (let k = 0; k + 1 < lanes.length; k++) {
    for (let t = -reach + rng.range(0, blockLength); t < reach; t += blockLength * rng.range(0.62, 1.5)) {
      const a = at(k, t), b = at(k + 1, t + rng.range(-5, 5))
      // the alley meets each street at its kerb line, so both ends join the walking graph
      emit([a, b], alleyWidth, 8)
    }
  }
  return out
}

/** the share of a documented street's width that must stay clear of obstacles (the rest is footway) */
const DOCUMENTED_CARRIAGEWAY = 0.6
/** the keep-out every landmark, wall and water obstacle is registered with on each side (generate.ts) */
const OBSTACLE_APRON = 2

/** Clear every street corridor against dated solid ground uses without discarding its clear historical sections. */
export function clearStreets(
  streets: StreetLine[], obstacles: Obstacles, window: [number, number],
  /** obstacles this street runs through rather than stopping at */
  passes?: (o: Obstacle, s: StreetLine) => boolean,
): StreetLine[] {
  const out: StreetLine[] = []
  for (const s of streets) {
    // a documented street follows its surveyed course: its carriageway must not enter a monument, a wall or the water,
    // but it may pass inside the 2 m apron those obstacles carry (generate.ts) and its footways may run along a podium
    // or under a portico; generated lanes clear their full width and the aprons
    const width = s.auto ? s.width + 0.2 : Math.max(1.2, s.width * DOCUMENTED_CARRIAGEWAY - 2 * OBSTACLE_APRON + 0.2)
    const parts = clearLine(obstacles, s.pts, width, s.life,
      o => o.kind === 'street' || o.life.to <= window[0] || o.life.begun >= window[1] || !!passes?.(o, s))
    if (!parts.length) continue
    const unchanged = parts.length === 1 && parts[0].life.begun === s.life.begun && parts[0].life.from === s.life.from
      && parts[0].life.to === s.life.to && Math.abs(polylineLength(parts[0].pts) - polylineLength(s.pts)) < 1e-6
    if (unchanged) { out.push(s); continue }
    for (const [i, part] of parts.entries()) out.push({ ...s, id: parts.length > 1 ? `${s.id}:clear-${i}` : s.id, pts: part.pts, life: part.life })
  }
  return out
}

export function pointAlong(pts: V2[], s: number): { p: V2; dir: V2 } {
  let acc = 0
  for (let i = 1; i < pts.length; i++) {
    const L = dist(pts[i - 1], pts[i])
    if (acc + L >= s || i === pts.length - 1) {
      const t = L ? Math.min(1, (s - acc) / L) : 0
      const dir: V2 = L ? [(pts[i][0] - pts[i - 1][0]) / L, (pts[i][1] - pts[i - 1][1]) / L] : [1, 0]
      return { p: [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t], dir }
    }
    acc += L
  }
  return { p: pts[0], dir: [1, 0] }
}

export function resampleWithNormals(pts: V2[], step: number): { p: V2; n: V2 }[] {
  return resample(pts, step).map(s => ({ p: s.p, n: [-s.dir[1], s.dir[0]] as V2 }))
}

// --- the walking graph ----------------------------------------------------------------------------

export interface Nav {
  /** node positions x, y, z */
  nodes: Float32Array
  /** pairs of node indices */
  edges: Uint32Array
  /** per edge: the years it can be walked (from, to) */
  edgeLife: Float32Array
}

export function buildNav(streets: StreetLine[], ground: Ground): Nav {
  const nodes: number[] = []
  const edges: number[] = []
  const lives: number[] = []
  const hash = new Map<string, number[]>()
  const H = 8
  const addNode = (p: V2) => {
    // reuse a node within 2.5 m, which joins streets that meet
    const kx = Math.floor(p[0] / H), kz = Math.floor(p[1] / H)
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      for (const i of hash.get(`${kx + dx},${kz + dz}`) ?? []) {
        if (Math.hypot(nodes[i * 3] - p[0], nodes[i * 3 + 2] - p[1]) < 2.5) return i
      }
    }
    const i = nodes.length / 3
    nodes.push(p[0], ground.height(p[0], p[1]) + 0.2, p[1])
    const k = `${kx},${kz}`
    const list = hash.get(k)
    if (list) list.push(i)
    else hash.set(k, [i])
    return i
  }
  // which streets a node belongs to, to give the links between streets a lifetime
  const nodeLife: [number, number][] = []
  for (const s of streets) {
    const chain = resample(s.pts, 10).map(x => addNode(x.p))
    for (const i of chain) {
      const l = nodeLife[i]
      nodeLife[i] = l ? [Math.min(l[0], s.life.from), Math.max(l[1], s.life.to)] : [s.life.from, s.life.to]
    }
    for (let i = 1; i < chain.length; i++) {
      if (chain[i] === chain[i - 1]) continue
      edges.push(chain[i - 1], chain[i])
      lives.push(s.life.from, s.life.to)
    }
  }
  // link streets that cross or nearly touch, for as long as both stand
  const n = nodes.length / 3
  for (let i = 0; i < n; i++) {
    const x = nodes[i * 3], z = nodes[i * 3 + 2]
    const kx = Math.floor(x / H), kz = Math.floor(z / H)
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      for (const j of hash.get(`${kx + dx},${kz + dz}`) ?? []) {
        if (j <= i) continue
        const d = Math.hypot(nodes[j * 3] - x, nodes[j * 3 + 2] - z)
        if (d >= 7) continue
        const a = nodeLife[i] ?? [-1e5, 1e5], b = nodeLife[j] ?? [-1e5, 1e5]
        const from = Math.max(a[0], b[0]), to = Math.min(a[1], b[1])
        if (to <= from) continue
        edges.push(i, j)
        lives.push(from, to)
      }
    }
  }
  return { nodes: new Float32Array(nodes), edges: new Uint32Array(edges), edgeLife: new Float32Array(lives) }
}

export function nearestNodeFinder(nodes: Float32Array) {
  const H = 50
  const hash = new Map<string, number[]>()
  for (let i = 0; i < nodes.length / 3; i++) {
    const k = `${Math.floor(nodes[i * 3] / H)},${Math.floor(nodes[i * 3 + 2] / H)}`
    const l = hash.get(k)
    if (l) l.push(i)
    else hash.set(k, [i])
  }
  return (x: number, z: number, maxDist: number): number => {
    let best = -1, bd = maxDist
    const r = Math.ceil(maxDist / H)
    const kx = Math.floor(x / H), kz = Math.floor(z / H)
    for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
      for (const i of hash.get(`${kx + dx},${kz + dz}`) ?? []) {
        const d = Math.hypot(nodes[i * 3] - x, nodes[i * 3 + 2] - z)
        if (d < bd) { bd = d; best = i }
      }
    }
    return best
  }
}
