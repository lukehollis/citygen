import type { V2 } from './geo'
import { pointInPolygon } from './geo'
import type { Ground } from './ground'
import { GroundSurface, type GroundMesh } from './land'
import { cellNoise, hashString, makeRng, type Rng } from './rng'
import { MeshBuilder, PAVING, rgb, shade, SURF, type Solid } from './solids'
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

interface Stone {
  center: V2
  c: string
  life: Life
  paving: number
  angle: number
  lift: number
  rng: Rng
}

function rotated(point: V2, center: V2, angle: number): V2 {
  const cs = Math.cos(angle), sn = Math.sin(angle)
  return [center[0] + point[0] * cs - point[1] * sn, center[1] + point[0] * sn + point[1] * cs]
}

export function meshGroundRelief(m: MeshBuilder, stone: Extract<Solid, { t: 'ext' }>) {
  m.life = stone.life ?? { begun: -100000, from: -100000, to: 100000 }
  m.ground = stone.g ?? stone.y
  m.surface = { k: SURF.plain }
  const y = stone.y + stone.h, color = rgb(stone.c), pts = stone.pts
  let area = 0
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) area += (pts[j][0] - pts[i][0]) * (pts[j][1] + pts[i][1])
  const p = (k: number) => [pts[k][0], y, pts[k][1]]
  for (let i = 1; i < pts.length - 1; i++) {
    if (area > 0) m.tri(p(0), p(i + 1), p(i), color)
    else m.tri(p(0), p(i), p(i + 1), color)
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

/** Irregular raised stones are generated only for the close chunk currently being meshed. */
export function groundReliefForChunk(
  quads: readonly GroundReliefQuad[],
  chunkX: number,
  chunkZ: number,
  chunkSize: number,
  ground: Pick<Ground, 'height' | 'wet'>,
  surface?: GroundReliefSurface,
): Extract<Solid, { t: 'ext' }>[] {
  const out: Extract<Solid, { t: 'ext' }>[] = []
  const occupied = new Set<string>()
  const chunkMinX = chunkX * chunkSize, chunkMinZ = chunkZ * chunkSize
  const minX = surface ? Math.max(chunkMinX, surface.center[0] - surface.radius) : chunkMinX
  const minZ = surface ? Math.max(chunkMinZ, surface.center[1] - surface.radius) : chunkMinZ
  const maxX = surface ? Math.min(chunkMinX + chunkSize, surface.center[0] + surface.radius) : chunkMinX + chunkSize
  const maxZ = surface ? Math.min(chunkMinZ + chunkSize, surface.center[1] + surface.radius) : chunkMinZ + chunkSize
  if (minX >= maxX || minZ >= maxZ) return out

  const emit = (stone: Stone) => {
    const { center, rng } = stone
    if (ground.wet(center[0], center[1])) return
    if (surface && Math.hypot(center[0] - surface.center[0], center[1] - surface.center[1]) > surface.radius) return
    const key = `${Math.floor(center[0] / 0.38)},${Math.floor(center[1] / 0.38)}`
    if (occupied.has(key)) return
    occupied.add(key)
    const largeSlab = stone.paving === PAVING.marble || stone.paving === PAVING.pattern
    const stepX = largeSlab ? 1.34 : 0.68, stepZ = largeSlab ? 0.88 : 0.54
    const gy = ground.height(center[0], center[1])
    const w = stepX * rng.range(0.78, 1.08), d = stepZ * rng.range(0.78, 1.06)
    const b0 = Math.min(w, d) * rng.range(0.07, 0.18), b1 = Math.min(w, d) * rng.range(0.05, 0.17)
    const clipped: V2[] = [
      [-w / 2 + b0, -d / 2], [w / 2 - b1, -d / 2 + rng.range(-0.025, 0.025)],
      [w / 2, -d / 2 + b1], [w / 2 + rng.range(-0.025, 0.025), d / 2 - b0],
      [w / 2 - b0, d / 2], [-w / 2 + b1, d / 2 + rng.range(-0.025, 0.025)],
      [-w / 2, d / 2 - b1], [-w / 2 + rng.range(-0.025, 0.025), -d / 2 + b0],
    ]
    const local = largeSlab ? clipped : [clipped[0], clipped[2], clipped[4], clipped[6]]
    const turn = stone.angle + rng.range(-0.12, 0.12)
    const pts = local.map(p => rotated(p, center, turn))
    out.push({
      t: 'ext', pts, y: gy + stone.lift, h: rng.range(0.035, largeSlab ? 0.075 : 0.095),
      c: shade(stone.c, rng.range(0.89, 1.09)), surf: { k: SURF.plain },
      life: stone.life, g: gy, detail: true,
    })
  }

  for (const quad of quads) {
    if (quad.pts.length < 3 || quad.paving === PAVING.earth || quad.paving === PAVING.asphalt) continue
    const xs = quad.pts.map(p => p[0]), zs = quad.pts.map(p => p[1])
    const qMinX = Math.min(...xs), qMaxX = Math.max(...xs)
    const qMinZ = Math.min(...zs), qMaxZ = Math.max(...zs)
    if (qMaxX < minX || qMinX > maxX || qMaxZ < minZ || qMinZ > maxZ) continue
    const rng = makeRng(hashString(`${qMinX.toFixed(2)}|${qMinZ.toFixed(2)}|${quad.paving}`))
    const edgeA = quad.pts[0], edgeB = quad.pts[1]
    const angle = Math.atan2(edgeB[1] - edgeA[1], edgeB[0] - edgeA[0])
    const largeSlab = quad.paving === PAVING.marble || quad.paving === PAVING.pattern
    const stepX = largeSlab ? 1.34 : 0.68, stepZ = largeSlab ? 0.88 : 0.54
    for (let x = Math.max(minX, qMinX) + stepX * 0.5; x < Math.min(maxX, qMaxX); x += stepX) {
      for (let z = Math.max(minZ, qMinZ) + stepZ * 0.5; z < Math.min(maxZ, qMaxZ); z += stepZ) {
        const center: V2 = [x + rng.range(-0.11, 0.11), z + rng.range(-0.08, 0.08)]
        if (Math.floor(center[0] / chunkSize) !== chunkX || Math.floor(center[1] / chunkSize) !== chunkZ) continue
        if (!pointInPolygon(center, quad.pts)) continue
        emit({ center, c: quad.c, life: quad.life, paving: quad.paving, angle, lift: 0.18, rng })
      }
    }
  }

  if (!surface) return out
  const mesh = surface.mesh
  const n = Math.round(Math.sqrt(mesh.positions.length / 3))
  if (n < 2) return out
  const half = -mesh.positions[0], cell = mesh.positions[3] - mesh.positions[0]
  const stepX = 1.34, stepZ = 0.88
  const firstRow = Math.floor(minZ / stepZ) - 1, lastRow = Math.ceil(maxZ / stepZ) + 1
  for (let row = firstRow; row <= lastRow; row++) {
    const stagger = (row & 1) * stepX * 0.5
    const firstCol = Math.floor((minX - stagger) / stepX) - 1, lastCol = Math.ceil((maxX - stagger) / stepX) + 1
    for (let col = firstCol; col <= lastCol; col++) {
      const seed = hashString(`ground|${col}|${row}`)
      const rng = makeRng(seed)
      const center: V2 = [col * stepX + stagger + rng.range(-0.13, 0.13), row * stepZ + rng.range(-0.09, 0.09)]
      if (center[0] < minX || center[0] >= maxX || center[1] < minZ || center[1] >= maxZ) continue
      const i = Math.max(0, Math.min(n - 1, Math.round((center[0] + half) / cell)))
      const j = Math.max(0, Math.min(n - 1, Math.round((center[1] + half) / cell)))
      const k = j * n + i
      const a1 = surface.year >= mesh.l1[k * 2] && surface.year < mesh.l1[k * 2 + 1]
      const a2 = surface.year >= mesh.l2[k * 2] && surface.year < mesh.l2[k * 2 + 1]
      const layer = a1 && a2 ? (mesh.l2[k * 2] > mesh.l1[k * 2] ? 2 : 1) : a1 ? 1 : a2 ? 2 : 0
      const type = layer === 1 ? mesh.s1[k] : layer === 2 ? mesh.s2[k] : mesh.sBase[k]
      const paving = surfacePaving(type)
      if (paving === null) continue
      const c = colorAt(layer === 1 ? mesh.c1 : layer === 2 ? mesh.c2 : mesh.base, k)
      const from = layer === 1 ? mesh.l1[k * 2] : layer === 2 ? mesh.l2[k * 2] : -100000
      const to = layer === 1 ? mesh.l1[k * 2 + 1] : layer === 2 ? mesh.l2[k * 2 + 1] : 100000
      const angle = (cellNoise(Math.floor(center[0] / 90), Math.floor(center[1] / 90), 211) - 0.5) * 0.16
      const life = { begun: from, from, to }
      if (paving === PAVING.marble || paving === PAVING.pattern) {
        emit({ center, c, life, paving, angle, lift: 0.012, rng })
      } else {
        for (const dx of [-0.25, 0.25]) for (const dz of [-0.22, 0.22]) {
          const small: V2 = [center[0] + dx * stepX + rng.range(-0.06, 0.06), center[1] + dz * stepZ + rng.range(-0.05, 0.05)]
          if (small[0] >= minX && small[0] < maxX && small[1] >= minZ && small[1] < maxZ) {
            emit({ center: small, c, life, paving, angle, lift: 0.012, rng })
          }
        }
      }
    }
  }
  return out
}
