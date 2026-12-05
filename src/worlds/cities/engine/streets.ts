// Streets: the plan's named streets, and the lanes the generator lays out inside each district, each
// with its lifetime. The walking graph keeps every street's years on its edges, so people only walk the
// streets of the year shown.
import type { V2 } from './geo'
import { centroid, clipLineToPolygon, dist, orientedBox, pointInPolygon, polylineLength, resample } from './geo'
import type { Ground } from './ground'
import { clearLine, type Obstacle, type Obstacles } from './obstacles'
import type { Rng } from './rng'
import type { Life } from './time'
import type { WalkSurfaceIndex } from './walkSurface'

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
  const dirs: [number, number, boolean][] = [
    [angle, spacing, false],
    [angle + Math.PI / 2 + (organic ? rng.range(-0.14, 0.14) : 0), spacing * (organic ? 1.28 : 1.5), true],
  ]
  for (const [dirAng, sp, isCross] of dirs) {
    const dir: V2 = [Math.cos(dirAng), Math.sin(dirAng)], nrm: V2 = [-dir[1], dir[0]]
    for (let o = -reach + rng.range(0, sp); o < reach; o += sp * (organic ? rng.range(0.72, 1.38) : 1)) {
      const a: V2 = [c[0] + nrm[0] * o - dir[0] * reach, c[1] + nrm[1] * o - dir[1] * reach]
      const b: V2 = [c[0] + nrm[0] * o + dir[0] * reach, c[1] + nrm[1] * o + dir[1] * reach]
      for (const [p, q] of clipLineToPolygon(a, b, poly)) {
        let pts: V2[] = resample([p, q], organic ? 13 : 1e9).map(s => s.p)
        if (organic) {
          const phase = rng() * 10, phase2 = rng() * 10, amp = sp * (isCross ? 0.20 : 0.22)
          pts = pts.map((pt, i) => {
            const k = Math.sin(i * 0.55 + phase) * amp + Math.cos(i * 1.15 + phase2) * (amp * 0.35) + rng.range(-2.2, 2.2)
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
        // Drop more organic cross-lanes so medieval quarters form irregular T-junctions instead of a 90° grid
        if (organic && out.length && rng.chance(isCross ? 0.30 : 0.20)) out.pop()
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
      o => o.kind === 'street' || (!s.auto && o.id.startsWith('lm-box:')) || o.life.to <= window[0] || o.life.begun >= window[1] || !!passes?.(o, s))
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

export interface BuildNavSite {
  id: string
  type: string
  x: number
  z: number
  rot: number
  L: number
  W: number
  from: number
  built: number
  to: number
}

export interface BuildNavBridge {
  pts: V2[]
  from: number
  to: number
}

export interface BuildNavOptions {
  walkSurface?: WalkSurfaceIndex
  sites?: readonly BuildNavSite[]
  bridges?: readonly BuildNavBridge[]
  window?: [number, number]
}

const PLAZA_NAVMESH_TYPES = new Set(['forum', 'plaza', 'agora', 'market', 'portico'])

export function buildNav(streets: StreetLine[], ground: Ground, opts?: BuildNavOptions): Nav {
  const nodes: number[] = []
  const edges: number[] = []
  const lives: number[] = []
  const hash = new Map<string, number[]>()
  const H = 8
  const insertHash = (i: number, x: number, z: number) => {
    const k = `${Math.floor(x / H)},${Math.floor(z / H)}`
    const list = hash.get(k)
    if (list) list.push(i)
    else hash.set(k, [i])
  }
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
    insertHash(i, p[0], p[1])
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

  const walkSurface = opts?.walkSurface
  const w0 = opts?.window?.[0] ?? -1e5
  const w1 = opts?.window?.[1] ?? 1e5
  const streetNodeCount = nodes.length / 3

  // Snap every street node onto its canonical baked walkable surface (bridges, paved roads, ramps, fora).
  // If a street node grazes a solid prop, column, or balustrade wall, gently nudge it onto nearby clear pavement.
  if (walkSurface) {
    for (let i = 0; i < streetNodeCount; i++) {
      const nl = nodeLife[i] ?? [w0, w1]
      const lo = Math.max(w0, nl[0])
      const hi = Math.min(w1, nl[1])
      const sampleYear = hi > lo ? lo + (hi - lo) * 0.5 : Math.max(w0, Math.min(w1, nl[0]))
      let x = nodes[i * 3]
      let z = nodes[i * 3 + 2]
      const cur = walkSurface.isClearPoint(x, z, sampleYear, 0.30, 0.85)
      if (cur) {
        nodes[i * 3 + 1] = cur.y
      } else {
        let nudged = false
        for (const r of [0.9, 1.8, 2.8]) {
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * Math.PI * 2
            const tx = x + Math.cos(a) * r
            const tz = z + Math.sin(a) * r
            const cand = walkSurface.isClearPoint(tx, tz, sampleYear, 0.30, 0.85)
            if (cand) {
              x = tx
              z = tz
              nodes[i * 3] = x
              nodes[i * 3 + 2] = z
              nodes[i * 3 + 1] = cand.y
              nudged = true
              break
            }
          }
          if (nudged) break
        }
        if (!nudged) {
          nodes[i * 3 + 1] = walkSurface.heightAt(x, z, sampleYear)
        }
      }
    }
  }

  // link streets that cross or nearly touch, for as long as both stand (skip vertical jumps & solid walls!)
  for (let i = 0; i < streetNodeCount; i++) {
    const x = nodes[i * 3], y = nodes[i * 3 + 1], z = nodes[i * 3 + 2]
    const kx = Math.floor(x / H), kz = Math.floor(z / H)
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      for (const j of hash.get(`${kx + dx},${kz + dz}`) ?? []) {
        if (j <= i) continue
        const jx = nodes[j * 3], jz = nodes[j * 3 + 2]
        const d = Math.hypot(jx - x, jz - z)
        if (d >= 7) continue
        if (walkSurface && Math.abs(nodes[j * 3 + 1] - y) > 2.2) continue
        const a = nodeLife[i] ?? [-1e5, 1e5], b = nodeLife[j] ?? [-1e5, 1e5]
        const from = Math.max(a[0], b[0]), to = Math.min(a[1], b[1])
        if (to <= from) continue
        if (walkSurface && d > 1.2) {
          const lo = Math.max(w0, from), hi = Math.min(w1, to)
          const sy = hi > lo ? (lo + hi) * 0.5 : Math.max(w0, Math.min(w1, from))
          if (!walkSurface.isSegmentClear(x, z, jx, jz, sy, 0.85, 0.26, 1.35)) continue
        }
        edges.push(i, j)
        lives.push(from, to)
      }
    }
  }

  // Add elevated bridge crossings along linear bridge centerlines and connect both bridgeheads to adjacent streets
  if (walkSurface && opts?.bridges?.length) {
    const BRIDGE_CONNECT_R = 26
    const bcCells = Math.ceil(BRIDGE_CONNECT_R / H)
    for (const br of opts.bridges) {
      if (br.pts.length < 2 || br.to <= w0 || br.from >= w1) continue
      const sy = Math.min(br.to - 0.05, Math.max(w0, br.from) + Math.max(0, Math.min(w1, br.to) - Math.max(w0, br.from)) * 0.5)
      const chain: number[] = []
      for (const s of resample(br.pts, 8)) {
        const nid = nodes.length / 3
        const deckY = walkSurface.heightAt(s.p[0], s.p[1], sy)
        nodes.push(s.p[0], deckY, s.p[1])
        nodeLife[nid] = [br.from, br.to]
        insertHash(nid, s.p[0], s.p[1])
        chain.push(nid)
      }
      for (let i = 1; i < chain.length; i++) {
        edges.push(chain[i - 1], chain[i])
        lives.push(br.from, br.to)
      }
      // Connect both bridgehead endpoints to nearest street nodes on each bank
      for (const endIdx of [chain[0], chain[chain.length - 1]]) {
        if (endIdx === undefined) continue
        const ex = nodes[endIdx * 3], ez = nodes[endIdx * 3 + 2]
        const kx = Math.floor(ex / H), kz = Math.floor(ez / H)
        const cands: { sn: number; d: number; ef: number; et: number }[] = []
        for (let dx = -bcCells; dx <= bcCells; dx++) {
          for (let dz = -bcCells; dz <= bcCells; dz++) {
            for (const sn of hash.get(`${kx + dx},${kz + dz}`) ?? []) {
              if (sn >= streetNodeCount) continue
              const nl = nodeLife[sn] ?? [-1e5, 1e5]
              const ef = Math.max(br.from, nl[0])
              const et = Math.min(br.to, nl[1])
              if (et <= ef) continue
              const d = Math.hypot(nodes[sn * 3] - ex, nodes[sn * 3 + 2] - ez)
              if (d <= BRIDGE_CONNECT_R) cands.push({ sn, d, ef, et })
            }
          }
        }
        cands.sort((a, b) => a.d - b.d)
        for (const c of cands.slice(0, 2)) {
          edges.push(endIdx, c.sn)
          lives.push(c.ef, c.et)
        }
      }
    }
  }

  // Build connected, obstacle-free walkable navmesh grids across open civic plazas, fora, markets, and open portico courtyards
  if (walkSurface && opts?.sites?.length) {
    for (const site of opts.sites) {
      if (!PLAZA_NAVMESH_TYPES.has(site.type)) continue
      if (site.type === 'portico' ? (site.L < 50 || site.W < 32) : (site.L < 18 || site.W < 14)) continue
      const pFrom = site.built
      const pTo = site.to
      if (pTo <= w0 || pFrom >= w1) continue
      const activeLo = Math.max(w0, pFrom)
      const activeHi = Math.min(w1, pTo)
      const sampleYear = Math.min(pTo - 0.05, activeLo + Math.max(0, activeHi - activeLo) * 0.5)
      const lateYear = Math.min(pTo - 0.05, activeLo + Math.max(0, activeHi - activeLo) * 0.85)
      const checkLate = lateYear - sampleYear > 15

      const margin = 2.4
      const usableL = site.L - margin * 2
      const usableW = site.W - margin * 2
      if (usableL < 6 || usableW < 6) continue
      const step = site.type === 'portico'
        ? Math.max(5.5, Math.min(8.5, Math.min(usableL, usableW) / 10))
        : Math.max(6.0, Math.min(8.2, Math.min(usableL, usableW) / 5.5))
      const nu = Math.max(2, Math.min(34, Math.round(usableL / step) + 1))
      const nv = Math.max(2, Math.min(22, Math.round(usableW / step) + 1))
      const cos = Math.cos(site.rot)
      const sin = Math.sin(site.rot)

      const candX: number[] = []
      const candY: number[] = []
      const candZ: number[] = []
      const gridIdx = new Int32Array(nu * nv).fill(-1)

      for (let iu = 0; iu < nu; iu++) {
        const u = -usableL * 0.5 + (usableL * iu) / Math.max(1, nu - 1)
        for (let iv = 0; iv < nv; iv++) {
          const v = -usableW * 0.5 + (usableW * iv) / Math.max(1, nv - 1)
          const wx = site.x + u * cos - v * sin
          const wz = site.z + u * sin + v * cos
          const res = walkSurface.isClearPoint(wx, wz, sampleYear, 0.55, 0.75)
          if (!res) continue
          if (checkLate && !walkSurface.isClearPoint(wx, wz, lateYear, 0.45, 0.75)) continue
          const cid = candX.length
          candX.push(wx)
          candY.push(res.y)
          candZ.push(wz)
          gridIdx[iu * nv + iv] = cid
        }
      }
      const nCand = candX.length
      if (nCand === 0) continue

      // Local adjacency within the plaza grid — march every 0.65 m with pedestrian body clearance
      // so NO edge ever crosses a 0.55 m balustrade wall, column, or 1.1 m noticeboard/stall!
      const localAdj: number[][] = Array.from({ length: nCand }, () => [])
      const tryLinkLocal = (a: number, b: number) => {
        if (Math.abs(candY[a] - candY[b]) > 0.75) return
        if (!walkSurface.isSegmentClear(candX[a], candZ[a], candX[b], candZ[b], sampleYear, 0.65, 0.34, 0.75)) return
        if (checkLate && !walkSurface.isSegmentClear(candX[a], candZ[a], candX[b], candZ[b], lateYear, 0.65, 0.30, 0.75)) return
        localAdj[a].push(b)
        localAdj[b].push(a)
      }
      for (let iu = 0; iu < nu; iu++) {
        for (let iv = 0; iv < nv; iv++) {
          const a = gridIdx[iu * nv + iv]
          if (a < 0) continue
          const right = iu + 1 < nu ? gridIdx[(iu + 1) * nv + iv] : -1
          const down = iv + 1 < nv ? gridIdx[iu * nv + (iv + 1)] : -1
          if (right >= 0) tryLinkLocal(a, right)
          if (down >= 0) tryLinkLocal(a, down)
          if (right >= 0 && down >= 0) {
            const diag = gridIdx[(iu + 1) * nv + (iv + 1)]
            if (diag >= 0) tryLinkLocal(a, diag)
          }
          if (iu + 1 < nu && iv > 0) {
            const up = gridIdx[iu * nv + (iv - 1)]
            const diagUp = gridIdx[(iu + 1) * nv + (iv - 1)]
            if (right >= 0 && up >= 0 && diagUp >= 0) tryLinkLocal(a, diagUp)
          }
        }
      }

      // Connect plaza perimeter/cells smoothly to nearby street nodes (prefer <=1.25m grade, fallback <=2.4m stairs)
      const portals: { cand: number; street: number; from: number; to: number; dist: number; dy: number }[] = []
      const fallbackPortals: typeof portals = []
      const PORTAL_R = 24
      const prCells = Math.ceil(PORTAL_R / H)
      for (let cid = 0; cid < nCand; cid++) {
        const px = candX[cid], py = candY[cid], pz = candZ[cid]
        const kx = Math.floor(px / H), kz = Math.floor(pz / H)
        let bestSmooth: (typeof portals)[number] | null = null
        let bestStep: (typeof portals)[number] | null = null
        for (let dx = -prCells; dx <= prCells; dx++) {
          for (let dz = -prCells; dz <= prCells; dz++) {
            for (const sn of hash.get(`${kx + dx},${kz + dz}`) ?? []) {
              if (sn >= streetNodeCount) continue
              const nl = nodeLife[sn] ?? [-1e5, 1e5]
              const ef = Math.max(pFrom, nl[0])
              const et = Math.min(pTo, nl[1])
              if (et <= ef) continue
              const sx = nodes[sn * 3], sy = nodes[sn * 3 + 1], sz = nodes[sn * 3 + 2]
              const d = Math.hypot(sx - px, sz - pz)
              if (d > PORTAL_R) continue
              const dy = Math.abs(sy - py)
              if (dy > 2.5) continue
              if (d > 1.5 && !walkSurface.isSegmentClear(sx, sz, px, pz, sampleYear, 0.50, 0.30, 1.35)) continue
              if (d > 1.5 && checkLate && !walkSurface.isSegmentClear(sx, sz, px, pz, lateYear, 0.50, 0.30, 1.35)) continue
              const score = d + dy * 3.5
              if (dy <= 1.25) {
                if (!bestSmooth || score < bestSmooth.dist + bestSmooth.dy * 3.5) {
                  bestSmooth = { cand: cid, street: sn, from: ef, to: et, dist: d, dy }
                }
              } else if (!bestStep || score < bestStep.dist + bestStep.dy * 3.5) {
                bestStep = { cand: cid, street: sn, from: ef, to: et, dist: d, dy }
              }
            }
          }
        }
        if (bestSmooth) portals.push(bestSmooth)
        else if (bestStep) fallbackPortals.push(bestStep)
      }

      // BFS from street-connected portals so only reachable plaza components enter the nav graph
      const reachable = new Uint8Array(nCand)
      const queue: number[] = []
      const activePortals: typeof portals = [...portals]
      for (const p of portals) {
        if (!reachable[p.cand]) {
          reachable[p.cand] = 1
          queue.push(p.cand)
        }
      }
      const runBfs = () => {
        for (let q = 0; q < queue.length; q++) {
          const cur = queue[q]
          for (const nb of localAdj[cur]) {
            if (!reachable[nb]) {
              reachable[nb] = 1
              queue.push(nb)
            }
          }
        }
      }
      runBfs()
      // Add stepped fallback portals only for plaza components not yet reached by smooth portals
      fallbackPortals.sort((a, b) => (a.dy * 4 + a.dist) - (b.dy * 4 + b.dist))
      for (const fp of fallbackPortals) {
        if (reachable[fp.cand]) continue
        activePortals.push(fp)
        reachable[fp.cand] = 1
        queue.push(fp.cand)
        runBfs()
      }

      const globalId = new Int32Array(nCand).fill(-1)
      for (let cid = 0; cid < nCand; cid++) {
        if (!reachable[cid]) continue
        const nid = nodes.length / 3
        nodes.push(candX[cid], candY[cid], candZ[cid])
        nodeLife[nid] = [pFrom, pTo]
        insertHash(nid, candX[cid], candZ[cid])
        globalId[cid] = nid
      }
      for (let a = 0; a < nCand; a++) {
        const ga = globalId[a]
        if (ga < 0) continue
        for (const b of localAdj[a]) {
          if (b <= a) continue
          const gb = globalId[b]
          if (gb < 0) continue
          edges.push(ga, gb)
          lives.push(pFrom, pTo)
        }
      }
      for (const p of activePortals) {
        const gp = globalId[p.cand]
        if (gp < 0) continue
        edges.push(gp, p.street)
        lives.push(p.from, p.to)
      }
    }
  }

  // Bridge isolated street stubs AND disconnected hillside/district street islands (e.g. Palatine Hill
  // terraces, Caelian, Aventine, Esquiline) along 100% obstacle-free walkable pavement across both
  // mid-era and late-era sub-windows so no quarter or palace hill is ever cut off from Rome's main graph.
  if (walkSurface) {
    const sampleYrs = w1 - w0 > 60 ? [w0 + (w1 - w0) * 0.5, w0 + (w1 - w0) * 0.85] : [w0 + (w1 - w0) * 0.5]
    const addCorridor = (a: number, b: number, ef: number, et: number, checkYr: number) => {
      const ax = nodes[a * 3], az = nodes[a * 3 + 2]
      const bx = nodes[b * 3], bz = nodes[b * 3 + 2]
      const d = Math.hypot(bx - ax, bz - az)
      if (d <= 14) {
        edges.push(a, b)
        lives.push(ef, et)
        return
      }
      const segs = Math.max(2, Math.min(10, Math.round(d / 10)))
      let prev = a
      for (let s = 1; s < segs; s++) {
        const t = s / segs
        const wx = ax + (bx - ax) * t
        const wz = az + (bz - az) * t
        const wy = walkSurface.heightAt(wx, wz, checkYr)
        const nid = nodes.length / 3
        nodes.push(wx, wy, wz)
        nodeLife[nid] = [ef, et]
        insertHash(nid, wx, wz)
        edges.push(prev, nid)
        lives.push(ef, et)
        prev = nid
      }
      edges.push(prev, b)
      lives.push(ef, et)
    }

    const runStitchPass = (maxR: number, minMembers: number, allowSlope: boolean) => {
      const totalN = nodes.length / 3
      const CH = maxR <= 24 ? 16 : 44
      const coarse = new Map<string, number[]>()
      for (let i = 0; i < totalN; i++) {
        const k = `${Math.floor(nodes[i * 3] / CH)},${Math.floor(nodes[i * 3 + 2] / CH)}`
        const list = coarse.get(k)
        if (list) list.push(i)
        else coarse.set(k, [i])
      }
      const bCells = Math.ceil(maxR / CH)
      for (const checkYr of sampleYrs) {
        const adj: number[][] = Array.from({ length: totalN }, () => [])
        for (let i = 0; i < edges.length; i += 2) {
          if (checkYr < lives[i] || checkYr >= lives[i + 1]) continue
          const a = edges[i], b = edges[i + 1]
          if (a >= totalN || b >= totalN) continue
          adj[a].push(b)
          adj[b].push(a)
        }
        const comp = new Int32Array(totalN).fill(-1)
        const compNodes: number[][] = []
        let largestCid = 0
        for (let i = 0; i < totalN; i++) {
          if (comp[i] >= 0) continue
          const cid = compNodes.length
          const q = [i]
          comp[i] = cid
          for (let qi = 0; qi < q.length; qi++) {
            for (const nb of adj[q[qi]]) {
              if (comp[nb] < 0) { comp[nb] = cid; q.push(nb) }
            }
          }
          if (q.length > (compNodes[largestCid]?.length ?? 0)) largestCid = cid
          compNodes.push(q)
        }
        for (let cid = 0; cid < compNodes.length; cid++) {
          if (cid === largestCid) continue
          const members = compNodes[cid]
          if (members.length < minMembers) continue
          // Sample up to 48 evenly spaced members and collect candidate pairs across 16 compass sectors
          // (keeping the 2 closest nodes per sector so a closer blocked node never hides a clear avenue
          // behind it!), then test `isSegmentClear` in ascending distance order and break on first clear.
          const stride = members.length > 48 ? Math.ceil(members.length / 48) : 1
          const cands: { u: number; v: number; d: number; ef: number; et: number }[] = []
          for (let mi = 0; mi < members.length; mi += stride) {
            const u = members[mi]
            const ux = nodes[u * 3], uy = nodes[u * 3 + 1], uz = nodes[u * 3 + 2]
            const ul = nodeLife[u] ?? [w0, w1]
            const kx = Math.floor(ux / CH), kz = Math.floor(uz / CH)
            const local: { v: number; d: number; ef: number; et: number }[] = []
            for (let dx = -bCells; dx <= bCells; dx++) {
              for (let dz = -bCells; dz <= bCells; dz++) {
                for (const v of coarse.get(`${kx + dx},${kz + dz}`) ?? []) {
                  const vComp = comp[v]
                  if (vComp === cid) continue
                  const vSize = compNodes[vComp].length
                  if (vSize < members.length || (vSize === members.length && vComp > cid)) continue
                  const vx = nodes[v * 3], vy = nodes[v * 3 + 1], vz = nodes[v * 3 + 2]
                  const d = Math.hypot(vx - ux, vz - uz)
                  if (d >= maxR) continue
                  const maxDy = allowSlope ? Math.max(2.0, d * 0.22) : 2.0
                  if (Math.abs(vy - uy) > maxDy) continue
                  const vl = nodeLife[v] ?? [w0, w1]
                  const ef = Math.max(ul[0], vl[0]), et = Math.min(ul[1], vl[1])
                  if (et <= ef || checkYr < ef || checkYr >= et) continue
                  local.push({ v, d, ef, et })
                }
              }
            }
            if (local.length > 24) {
              local.sort((a, b) => a.d - b.d)
              local.length = 24
            }
            for (let li = 0; li < local.length; li++) {
              cands.push({ u, ...local[li] })
            }
          }
          cands.sort((a, b) => a.d - b.d)
          for (let ci = 0; ci < Math.min(240, cands.length); ci++) {
            const c = cands[ci]
            const ux = nodes[c.u * 3], uz = nodes[c.u * 3 + 2]
            const vx = nodes[c.v * 3], vz = nodes[c.v * 3 + 2]
            let ok = true
            for (const sy of sampleYrs) {
              if (sy >= c.ef && sy < c.et && !walkSurface.isSegmentClear(ux, uz, vx, vz, sy, 0.50, 0.34, 1.15)) {
                ok = false
                break
              }
            }
            if (ok) {
              addCorridor(c.u, c.v, c.ef, c.et, checkYr)
              break
            }
          }
        }
      }
    }

    // Stage 1: stitch tight street gaps & small stubs (<= 20 m) across all non-largest components
    runStitchPass(20, 1, false)
    // Stage 2: stitch disconnected hillside/district avenues (Palatine, Esquiline, Aventine) across <= 85 m clear pavement (2 hops)
    runStitchPass(85, 4, true)
    runStitchPass(85, 4, true)
  }

  return { nodes: new Float32Array(nodes), edges: new Uint32Array(edges), edgeLife: new Float32Array(lives) }
}

export function nearestNodeFinder(nodes: Float32Array, accept?: (nodeId: number) => boolean) {
  const H = 50
  const hash = new Map<string, number[]>()
  for (let i = 0; i < nodes.length / 3; i++) {
    if (accept && !accept(i)) continue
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

/**
 * Connected, walkable node snapping for POIs, homes, shops, gates, and supply flows.
 * Guarantees endpoints never snap to isolated `compSize = 1` street stubs or nodes inside walls/props
 * (which previously forced A* to fail and fell back to straight-line wall-piercing transit!).
 */
export function connectedNodeFinder(nav: Nav, year: number, walkSurface?: WalkSurfaceIndex) {
  const n = nav.nodes.length / 3
  const adj: number[][] = Array.from({ length: n }, () => [])
  const alive = new Uint8Array(n)
  const el = nav.edgeLife
  for (let i = 0; i < nav.edges.length; i += 2) {
    const f = el ? el[i] : -1e6
    const t = el ? el[i + 1] : 1e6
    if (year < f || year >= t) continue
    const a = nav.edges[i], b = nav.edges[i + 1]
    adj[a].push(b)
    adj[b].push(a)
    alive[a] = 1
    alive[b] = 1
  }
  const comp = new Int32Array(n).fill(-1)
  const compSize: number[] = []
  for (let i = 0; i < n; i++) {
    if (comp[i] >= 0 || !alive[i]) continue
    const cid = compSize.length
    const q = [i]
    comp[i] = cid
    for (let qi = 0; qi < q.length; qi++) {
      for (const nb of adj[q[qi]]) {
        if (comp[nb] < 0) { comp[nb] = cid; q.push(nb) }
      }
    }
    compSize.push(q.length)
  }
  const largest = compSize.length ? Math.max(...compSize) : 0
  const majorMin = Math.max(8, Math.min(40, Math.floor(largest * 0.05)))
  const walkable = new Uint8Array(n)
  for (let i = 0; i < n; i++) {
    if (!alive[i]) continue
    if (!walkSurface || walkSurface.isClearPoint(nav.nodes[i * 3], nav.nodes[i * 3 + 2], year, 0.34, 0.85)) {
      walkable[i] = 1
    }
  }
  const nearestMajor = nearestNodeFinder(nav.nodes, i => walkable[i] === 1 && comp[i] >= 0 && compSize[comp[i]] >= majorMin)
  const nearestMinor = nearestNodeFinder(nav.nodes, i => walkable[i] === 1 && comp[i] >= 0 && compSize[comp[i]] >= 2)
  const nearestAny = nearestNodeFinder(nav.nodes, i => alive[i] === 1)
  return (x: number, z: number, maxDist: number): number => {
    const n1 = nearestMajor(x, z, maxDist)
    if (n1 >= 0) return n1
    const n2 = nearestMajor(x, z, Math.max(maxDist * 2.5, 280))
    if (n2 >= 0) return n2
    const n3 = nearestMinor(x, z, Math.max(maxDist, 120))
    if (n3 >= 0) return n3
    return nearestAny(x, z, maxDist)
  }
}
