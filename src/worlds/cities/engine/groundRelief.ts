import type { V2 } from './geo'
import { pointInPolygon } from './geo'
import type { Ground } from './ground'
import { GroundSurface, type GroundMesh } from './land'
import { cellNoise, hashString, makeRng } from './rng'
import { MeshBuilder, PAVING, rgb, shade, SURF } from './solids'
import type { Life } from './time'

export interface GroundReliefQuad {
  pts: V2[]
  c: string
  life: Life
  paving: number
}

export interface GroundReliefSurface {
  mesh: GroundMesh
  year: number
  center: V2
  radius: number
}

/** One raised paving stone of the close-up patch: a top that domes a little toward its middle (fitted stones) or lies
 * flat (slabs), and for fitted stones the bed it lies in, which covers the painted paving of the road underneath. */
export interface ReliefStone {
  t: 'ext'
  pts: V2[]
  y: number
  h: number
  c: string
  life: Life
  g: number
  detail: true
  /** rise of the top's middle above its rim: every facet of the fan takes the light on its own */
  crown: number
  /** the whole cell at the road's surface in the joint's colour (earth, or moss where the joint is damp) */
  bed?: { pts: V2[]; c: string }
}

// Fitted polygonal stones (silex basalt, cobbles) come from one jittered lattice in world space, so they tile without
// overlaps or gaps across street segments, crossroads, chunk borders and successive focus patches. The colours are the
// ones the paving shader paints beyond the patch (tinyGladeCityMaterials, kind 3 style 0): keep the two in step.
const FITTED = {
  [PAVING.basalt]: { step: 0.50, joint: 0.026, seed: 71, rise: [0.020, 0.044] as const },
  [PAVING.cobbles]: { step: 0.38, joint: 0.032, seed: 173, rise: [0.018, 0.038] as const },
} as const
const SILEX = ['#75706a', '#7e776e', '#867f74', '#6d6b69', '#7d7368', '#8d8478', '#777673', '#817a71']
const SILEX_JOINT = '#3b352e'
const SILEX_JOINT_MOSS = '#47512f'
// near 1 the cells lose the honeycomb a low jitter leaves: fitted silex is big stones beside small, no two alike
const JITTER = 0.94
/** coursed slabs (travertine, marble): one stone's bed, joint included */
const SLAB_X = 1.34
const SLAB_Z = 0.88
/** a stone lost from the paving every so often: its bed shows, as in any street mended for centuries */
const LOST_STONE = 0.014

function rotated(point: V2, center: V2, angle: number): V2 {
  const cs = Math.cos(angle), sn = Math.sin(angle)
  return [center[0] + point[0] * cs - point[1] * sn, center[1] + point[0] * sn + point[1] * cs]
}

function latticeSite(i: number, j: number, step: number, seed: number): V2 {
  return [
    (i + 0.5 + (cellNoise(i, j, seed) - 0.5) * JITTER) * step,
    (j + 0.5 + (cellNoise(i, j, seed + 37) - 0.5) * JITTER) * step,
  ]
}

/** The part of a convex polygon with (p - o) . n <= limit */
function clipHalfPlane(poly: V2[], o: V2, nx: number, nz: number, limit: number): V2[] {
  const out: V2[] = []
  for (let k = 0; k < poly.length; k++) {
    const a = poly[k], b = poly[(k + 1) % poly.length]
    const da = (a[0] - o[0]) * nx + (a[1] - o[1]) * nz - limit
    const db = (b[0] - o[0]) * nx + (b[1] - o[1]) * nz - limit
    if (da <= 0) out.push(a)
    if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
      const t = da / (da - db)
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
    }
  }
  return out
}

/** The lattice site's Voronoi cell, drawn in from every neighbour by `inset` (half a joint): null when nothing is left */
function fittedCell(i: number, j: number, step: number, seed: number, inset: number): V2[] | null {
  const s = latticeSite(i, j, step, seed)
  const r = step * 1.7
  let poly: V2[] = [[s[0] - r, s[1] - r], [s[0] + r, s[1] - r], [s[0] + r, s[1] + r], [s[0] - r, s[1] + r]]
  for (let di = -2; di <= 2; di++) for (let dj = -2; dj <= 2; dj++) {
    if (di === 0 && dj === 0) continue
    const n = latticeSite(i + di, j + dj, step, seed)
    const dx = n[0] - s[0], dz = n[1] - s[1]
    const len = Math.hypot(dx, dz)
    const limit = len * 0.5 - inset
    if (limit <= 0.03) return null
    poly = clipHalfPlane(poly, s, dx / len, dz / len, limit)
    if (poly.length < 3) return null
  }
  return poly
}

function centroid(pts: V2[]): V2 {
  let x = 0, z = 0
  for (const p of pts) { x += p[0]; z += p[1] }
  return [x / pts.length, z / pts.length]
}

/** A stone's top never reads as a wall's foot (no ground-contact gradient) and keeps its own colour: paving with the
 * one style the surface shader leaves alone. */
const STONE_SURFACE = { k: SURF.paving, s: PAVING.asphalt }

export function meshGroundRelief(m: MeshBuilder, stone: ReliefStone) {
  m.life = stone.life ?? { begun: -100000, from: -100000, to: 100000 }
  m.ground = stone.g ?? stone.y
  m.surface = STONE_SURFACE
  const pts = stone.pts, n = pts.length
  const yRim = stone.y + stone.h, color = rgb(stone.c)
  const mid = centroid(pts)
  // faces are wound from the direction they must look, whatever order the outline came in
  const face = (a: number[], b: number[], c: number[], nx: number, ny: number, nz: number, col: [number, number, number]) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2]
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]
    const dot = (uy * vz - uz * vy) * nx + (uz * vx - ux * vz) * ny + (ux * vy - uy * vx) * nz
    if (dot >= 0) m.tri(a, b, c, col)
    else m.tri(a, c, b, col)
  }
  if (stone.bed) {
    const bed = stone.bed.pts, bedColor = rgb(stone.bed.c), by = stone.y + 0.004
    for (let k = 1; k < bed.length - 1; k++) {
      face([bed[0][0], by, bed[0][1]], [bed[k][0], by, bed[k][1]], [bed[k + 1][0], by, bed[k + 1][1]], 0, 1, 0, bedColor)
    }
  }
  if (stone.h <= 0) return
  if (stone.crown <= 0) {
    // a flat slab: its top alone (a square of them is thousands, and their few centimetres of side are never seen)
    for (let k = 1; k < n - 1; k++) {
      face([pts[0][0], yRim, pts[0][1]], [pts[k][0], yRim, pts[k][1]], [pts[k + 1][0], yRim, pts[k + 1][1]], 0, 1, 0, color)
    }
    return
  }
  // a fitted stone: a fan to its raised middle PLUS beveled side skirts down to the bed so sloped streets never
  // expose floating hollow gaps under the stone rims at walking pitch.
  const top = [mid[0], yRim + stone.crown, mid[1]]
  const yBase = stone.y + 0.002
  const rimShade: [number, number, number] = [color[0] * 0.72, color[1] * 0.71, color[2] * 0.69]
  for (let k = 0; k < n; k++) {
    const a = pts[k], b = pts[(k + 1) % n]
    face(top, [a[0], yRim, a[1]], [b[0], yRim, b[1]], 0, 1, 0, color)
    const ex = b[0] - a[0], ez = b[1] - a[1]
    const mx = (a[0] + b[0]) * 0.5 - mid[0], mz = (a[1] + b[1]) * 0.5 - mid[1]
    // Outward horizontal edge normal
    let nx = ez, nz = -ex
    if (nx * mx + nz * mz < 0) { nx = -nx; nz = -nz }
    const aTop = [a[0], yRim, a[1]], bTop = [b[0], yRim, b[1]]
    const aBot = [a[0], yBase, a[1]], bBot = [b[0], yBase, b[1]]
    face(aTop, aBot, bBot, nx, 0, nz, rimShade)
    face(aTop, bBot, bTop, nx, 0, nz, rimShade)
  }
}

function colorAt(colors: Uint8Array, k: number): string {
  const hex = (v: number) => v.toString(16).padStart(2, '0')
  return `#${hex(colors[k * 3])}${hex(colors[k * 3 + 1])}${hex(colors[k * 3 + 2])}`
}

function surfacePaving(surface: number): number | null {
  if (surface === GroundSurface.Basalt) return PAVING.basalt
  if (surface === GroundSurface.Cobbles) return PAVING.cobbles
  if (surface === GroundSurface.Flagstones) return PAVING.pattern
  return null
}

/** Raised paving stones are generated only for the close chunk currently being meshed: fitted polygonal silex and
 * cobbles from the world lattice, coursed slabs laid along their street or square. */
export function groundReliefForChunk(
  quads: readonly GroundReliefQuad[],
  chunkX: number,
  chunkZ: number,
  chunkSize: number,
  ground: Pick<Ground, 'height' | 'wet'>,
  surface?: GroundReliefSurface,
): ReliefStone[] {
  const out: ReliefStone[] = []
  const occupied = new Set<string>()
  const chunkMinX = chunkX * chunkSize, chunkMinZ = chunkZ * chunkSize
  const minX = surface ? Math.max(chunkMinX, surface.center[0] - surface.radius) : chunkMinX
  const minZ = surface ? Math.max(chunkMinZ, surface.center[1] - surface.radius) : chunkMinZ
  const maxX = surface ? Math.min(chunkMinX + chunkSize, surface.center[0] + surface.radius) : chunkMinX + chunkSize
  const maxZ = surface ? Math.min(chunkMinZ + chunkSize, surface.center[1] + surface.radius) : chunkMinZ + chunkSize
  if (minX >= maxX || minZ >= maxZ) return out

  const inPatch = (p: V2): boolean => {
    if (p[0] < minX || p[0] >= maxX || p[1] < minZ || p[1] >= maxZ) return false
    if (Math.floor(p[0] / chunkSize) !== chunkX || Math.floor(p[1] / chunkSize) !== chunkZ) return false
    if (surface && Math.hypot(p[0] - surface.center[0], p[1] - surface.center[1]) > surface.radius) return false
    return !ground.wet(p[0], p[1])
  }

  /** One fitted stone of the world lattice; `tone` null paints the silex the street shader paints. */
  const fitted = (paving: number, i: number, j: number, life: Life, lift: number, tone: string | null) => {
    const spec = FITTED[paving as keyof typeof FITTED]
    const key = `v${paving}|${i}|${j}`
    if (occupied.has(key)) return
    const site = latticeSite(i, j, spec.step, spec.seed)
    if (!inPatch(site)) return
    occupied.add(key)
    const bed = fittedCell(i, j, spec.step, spec.seed, 0)
    if (!bed) return
    const pts = fittedCell(i, j, spec.step, spec.seed, spec.joint * 0.5)
    const gy = ground.height(site[0], site[1])
    const pick = cellNoise(i, j, spec.seed + 5)
    const base = tone ?? SILEX[Math.floor(pick * SILEX.length)]
    // damp reaches of a street grow moss in the joints; the patches are metres across
    const damp = cellNoise(Math.floor(site[0] / 3.4), Math.floor(site[1] / 3.4), 911) * 0.7 + cellNoise(i, j, spec.seed + 9) * 0.3
    const jointColor = tone ? shade(tone, 0.56) : SILEX_JOINT
    const bedColor = damp > 0.62 ? (tone ? shade(tone, 0.62) : SILEX_JOINT_MOSS) : jointColor
    const lost = !pts || cellNoise(i, j, spec.seed + 13) < LOST_STONE
    const worn = cellNoise(i, j, spec.seed + 17)
    out.push({
      t: 'ext', pts: lost ? bed : pts, y: gy + lift,
      h: lost ? 0 : spec.rise[0] + (spec.rise[1] - spec.rise[0]) * cellNoise(i, j, spec.seed + 21),
      c: shade(base, 0.92 + worn * 0.17), life, g: gy, detail: true,
      crown: 0.005 + cellNoise(i, j, spec.seed + 29) * 0.011,
      bed: { pts: bed, c: bedColor },
    })
  }

  /** One coursed slab (travertine, marble): squared, corners knocked off, laid tight in running bond. */
  const slab = (center: V2, angle: number, c: string, life: Life, lift: number, seed: number) => {
    if (!inPatch(center)) return
    const key = `s${Math.floor(center[0] / 0.62)},${Math.floor(center[1] / 0.62)}`
    if (occupied.has(key)) return
    occupied.add(key)
    const rng = makeRng(seed)
    const w = SLAB_X - rng.range(0.026, 0.05), d = SLAB_Z - rng.range(0.026, 0.05)
    const b0 = rng.range(0.012, 0.05), b1 = rng.range(0.012, 0.05), b2 = rng.range(0.012, 0.05), b3 = rng.range(0.012, 0.05)
    const local: V2[] = [
      [-w / 2 + b0, -d / 2], [w / 2 - b1, -d / 2], [w / 2, -d / 2 + b1], [w / 2, d / 2 - b2],
      [w / 2 - b2, d / 2], [-w / 2 + b3, d / 2], [-w / 2, d / 2 - b3], [-w / 2, -d / 2 + b0],
    ]
    const gy = ground.height(center[0], center[1])
    out.push({
      t: 'ext', pts: local.map(p => rotated(p, center, angle)), y: gy + lift, h: rng.range(0.014, 0.034),
      // a slab's top is one plane: a crowned fan of facets under a low sun reads as a woven chequer
      c: shade(c, rng.range(0.93, 1.07)), life, g: gy, detail: true, crown: 0,
    })
  }

  for (const quad of quads) {
    if (quad.pts.length < 3) continue
    if (quad.paving === PAVING.earth || quad.paving === PAVING.asphalt || quad.paving === PAVING.brick) continue
    const xs = quad.pts.map(p => p[0]), zs = quad.pts.map(p => p[1])
    const qMinX = Math.max(minX, Math.min(...xs)), qMaxX = Math.min(maxX, Math.max(...xs))
    const qMinZ = Math.max(minZ, Math.min(...zs)), qMaxZ = Math.min(maxZ, Math.max(...zs))
    if (qMaxX <= qMinX || qMaxZ <= qMinZ) continue
    if (quad.paving in FITTED) {
      const step = FITTED[quad.paving as keyof typeof FITTED].step, seed = FITTED[quad.paving as keyof typeof FITTED].seed
      for (let i = Math.floor(qMinX / step) - 1; i <= Math.floor(qMaxX / step) + 1; i++) {
        for (let j = Math.floor(qMinZ / step) - 1; j <= Math.floor(qMaxZ / step) + 1; j++) {
          if (pointInPolygon(latticeSite(i, j, step, seed), quad.pts)) fitted(quad.paving, i, j, quad.life, 0.18, null)
        }
      }
      continue
    }
    // slabs course along the quad's first edge; the lattice is the world's, turned to that edge, so the quads of
    // one straight street share their courses
    const edgeA = quad.pts[0], edgeB = quad.pts[1]
    const angle = Math.atan2(edgeB[1] - edgeA[1], edgeB[0] - edgeA[0])
    const origin: V2 = [0, 0]
    const corners: V2[] = [[qMinX, qMinZ], [qMaxX, qMinZ], [qMaxX, qMaxZ], [qMinX, qMaxZ]].map(p => rotated(p as V2, origin, -angle))
    const u0 = Math.min(...corners.map(p => p[0])), u1 = Math.max(...corners.map(p => p[0]))
    const v0 = Math.min(...corners.map(p => p[1])), v1 = Math.max(...corners.map(p => p[1]))
    for (let row = Math.floor(v0 / SLAB_Z); row <= Math.floor(v1 / SLAB_Z); row++) {
      const stagger = (row & 1) * SLAB_X * 0.5
      for (let col = Math.floor((u0 - stagger) / SLAB_X); col <= Math.floor((u1 - stagger) / SLAB_X); col++) {
        const center = rotated([(col + 0.5) * SLAB_X + stagger, (row + 0.5) * SLAB_Z], origin, angle)
        if (!pointInPolygon(center, quad.pts)) continue
        slab(center, angle, quad.c, quad.life, 0.18, hashString(`slab|${col}|${row}|${angle.toFixed(3)}`))
      }
    }
  }

  if (!surface) return out
  const mesh = surface.mesh
  const n = Math.round(Math.sqrt(mesh.positions.length / 3))
  if (n < 2) return out
  const half = -mesh.positions[0], cell = mesh.positions[3] - mesh.positions[0]
  /** the ground's own surface at a point: its paving, colour and the years it lies there */
  const groundAt = (p: V2): { paving: number; c: string; life: Life } | null => {
    const i = Math.max(0, Math.min(n - 1, Math.round((p[0] + half) / cell)))
    const j = Math.max(0, Math.min(n - 1, Math.round((p[1] + half) / cell)))
    const k = j * n + i
    const a1 = surface.year >= mesh.l1[k * 2] && surface.year < mesh.l1[k * 2 + 1]
    const a2 = surface.year >= mesh.l2[k * 2] && surface.year < mesh.l2[k * 2 + 1]
    const layer = a1 && a2 ? (mesh.l2[k * 2] > mesh.l1[k * 2] ? 2 : 1) : a1 ? 1 : a2 ? 2 : 0
    const type = layer === 1 ? mesh.s1[k] : layer === 2 ? mesh.s2[k] : mesh.sBase[k]
    const paving = surfacePaving(type)
    if (paving === null) return null
    const from = layer === 1 ? mesh.l1[k * 2] : layer === 2 ? mesh.l2[k * 2] : -100000
    const to = layer === 1 ? mesh.l1[k * 2 + 1] : layer === 2 ? mesh.l2[k * 2 + 1] : 100000
    return { paving, c: colorAt(layer === 1 ? mesh.c1 : layer === 2 ? mesh.c2 : mesh.base, k), life: { begun: from, from, to } }
  }
  for (const paving of [PAVING.basalt, PAVING.cobbles] as const) {
    const { step, seed } = FITTED[paving]
    for (let i = Math.floor(minX / step) - 1; i <= Math.floor(maxX / step) + 1; i++) {
      for (let j = Math.floor(minZ / step) - 1; j <= Math.floor(maxZ / step) + 1; j++) {
        const at = groundAt(latticeSite(i, j, step, seed))
        if (at && at.paving === paving) fitted(paving, i, j, at.life, 0.012, at.c)
      }
    }
  }
  for (let row = Math.floor(minZ / SLAB_Z) - 1; row <= Math.ceil(maxZ / SLAB_Z) + 1; row++) {
    const stagger = (row & 1) * SLAB_X * 0.5
    for (let col = Math.floor((minX - stagger) / SLAB_X) - 1; col <= Math.ceil((maxX - stagger) / SLAB_X) + 1; col++) {
      const center: V2 = [(col + 0.5) * SLAB_X + stagger, (row + 0.5) * SLAB_Z]
      const at = groundAt(center)
      if (!at || at.paving !== PAVING.pattern) continue
      slab(center, 0, at.c, at.life, 0.012, hashString(`ground|${col}|${row}`))
    }
  }
  return out
}

