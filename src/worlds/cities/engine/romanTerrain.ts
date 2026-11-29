import type { V2 } from './geo'
import type { Ground } from './ground'
import { cellNoise } from './rng'
import type { LatLng } from './types'

interface RomanHill {
  at: LatLng
  height: number
  rx: number
  rz: number
  rotation?: number
}

const HILLS: RomanHill[] = [
  { at: [41.8893, 12.486], height: 31, rx: 390, rz: 540, rotation: -0.08 },
  { at: [41.892, 12.483], height: 29, rx: 300, rz: 390, rotation: 0.12 },
  { at: [41.8827, 12.4842], height: 36, rx: 650, rz: 760, rotation: -0.12 },
  { at: [41.8873, 12.4935], height: 34, rx: 650, rz: 780, rotation: 0.18 },
  { at: [41.8955, 12.4985], height: 38, rx: 940, rz: 720, rotation: -0.22 },
  { at: [41.8995, 12.495], height: 34, rx: 880, rz: 460, rotation: -0.42 },
  { at: [41.9015, 12.4885], height: 36, rx: 980, rz: 520, rotation: -0.3 },
  { at: [41.89, 12.4615], height: 62, rx: 1050, rz: 1750, rotation: -0.1 },
  { at: [41.905, 12.453], height: 42, rx: 940, rz: 1080, rotation: 0.2 },
]

const romanGround = new WeakSet<Ground>()

/** Add Rome's broad local relief before any rivers or basins are carved. */
export function shapeRomanTerrain(ground: Ground, toLocal: (at: LatLng) => V2): void {
  const hills = HILLS.map(hill => {
    const [x, z] = toLocal(hill.at)
    const a = hill.rotation ?? 0
    return { ...hill, x, z, cs: Math.cos(a), sn: Math.sin(a) }
  })
  const [coreX, coreZ] = toLocal([41.8932, 12.4865])
  const half = ground.size / 2
  for (let j = 0; j < ground.n; j++) {
    for (let i = 0; i < ground.n; i++) {
      const x = -half + i * ground.cell, z = -half + j * ground.cell
      let relief = 0, weights = 0
      for (const hill of hills) {
        const dx = x - hill.x, dz = z - hill.z
        const u = (dx * hill.cs - dz * hill.sn) / hill.rx
        const v = (dx * hill.sn + dz * hill.cs) / hill.rz
        const w = Math.exp(-1.9 * (u * u + v * v))
        relief += hill.height * w
        weights += w
      }
      relief /= Math.max(1, weights)

      const cx = (x - coreX) / 620, cz = (z - coreZ) / 470
      const civicCalm = 1 - 0.52 * Math.exp(-2.2 * (cx * cx + cz * cz))
      const distance = Math.hypot(x - coreX, z - coreZ)
      const outside = smoothstep(1300, 5200, distance)
      const undulation = outside * (
        (smoothNoise(x / 3600, z / 3600, 97) - 0.5) * 15
        + (smoothNoise(x / 2100, z / 2100, 101) - 0.5) * 10
        + (smoothNoise(x / 870, z / 870, 103) - 0.5) * 4.5
        + (smoothNoise(x / 410, z / 410, 105) - 0.5) * 2.2
      )
      const plain = 6 + (smoothNoise(x / 560, z / 560, 107) - 0.5) * 1.2
      ground.h[j * ground.n + i] += plain + relief * civicCalm + undulation
    }
  }
  romanGround.add(ground)
}

/** The fallback horizon for shaped Rome ground, in the same local height frame. */
export function romanCampagnaHeight(ground: Ground, x: number, z: number): number | null {
  if (!romanGround.has(ground)) return null
  const wx = x + (smoothNoise(x / 11000, z / 11000, 109) - 0.5) * 2600
  const wz = z + (smoothNoise(x / 11000, z / 11000, 113) - 0.5) * 2600
  const rolling = 48
    + (smoothNoise(wx / 7200, wz / 7200, 127) - 0.5) * 82
    + (smoothNoise(wx / 3300, wz / 3300, 131) - 0.5) * 40
    + (smoothNoise(wx / 1550, wz / 1550, 137) - 0.5) * 20
    + (smoothNoise(wx / 730, wz / 730, 139) - 0.5) * 8

  // Uneven crests and long foothills keep the named ranges from reading as isolated smooth bumps.
  const alban = range(x, z, 17500, 19500, 11000, 13500, -0.38) * 245
    * (0.82 + smoothNoise(wx / 3100, wz / 3100, 229) * 0.34)
  const sabine = range(x, z, 23500, -16500, 14500, 9800, 0.42) * 225
    * (0.8 + smoothNoise(wx / 3500, wz / 3500, 233) * 0.38)
  const tiburtine = range(x, z, 15500, -7200, 10500, 6200, 0.25) * 105
    * (0.8 + smoothNoise(wx / 2400, wz / 2400, 239) * 0.36)
  const tolfa = range(x, z, -19000, -15500, 10500, 12000, -0.28) * 185
    * (0.84 + smoothNoise(wx / 3300, wz / 3300, 241) * 0.3)
  const bracciano = range(x, z, -10500, -27000, 9000, 10500, 0.18) * 125
  const albanFoothills = range(x, z, 10800, 12400, 9800, 7800, -0.3) * 48
  const sabineFoothills = range(x, z, 14200, -10800, 10500, 6500, 0.38) * 42
  const tiburtineFoothills = range(x, z, 9400, -5100, 7200, 4900, 0.2) * 32
  return Math.max(5, rolling + alban + sabine + tiburtine + tolfa + bracciano + albanFoothills + sabineFoothills + tiburtineFoothills)
}

function range(x: number, z: number, cx: number, cz: number, rx: number, rz: number, rotation: number): number {
  const dx = x - cx, dz = z - cz
  const cs = Math.cos(rotation), sn = Math.sin(rotation)
  const u = (dx * cs - dz * sn) / rx
  const v = (dx * sn + dz * cs) / rz
  return Math.exp(-1.45 * (u * u + v * v))
}

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

function smoothNoise(x: number, z: number, seed: number): number {
  const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz)
  const a = cellNoise(i, j, seed), b = cellNoise(i + 1, j, seed)
  const c = cellNoise(i, j + 1, seed), d = cellNoise(i + 1, j + 1, seed)
  return (a * (1 - sx) + b * sx) * (1 - sz) + (c * (1 - sx) + d * sx) * sz
}
