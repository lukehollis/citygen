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

// Inner Seven Hills + Janiculum + Vatican (LOCKED — never alter heights inside r < 2300m!)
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

// Outer Campagna hills strictly outside the urban core (masked by smoothstep(2350, 3250, distance))
const OUTER_HILLS: RomanHill[] = [
  // Monte Mario (139m summit NW of Vatican — home of Silva Maesia)
  { at: [41.9245, 12.4470], height: 86, rx: 1450, rz: 1650, rotation: -0.32 },
  // Monti Parioli ridge overlooking Tiber & Via Flaminia
  { at: [41.9265, 12.4875], height: 40, rx: 1120, rz: 760, rotation: 0.18 },
  // Monte Antenne bluff overlooking the Aniene-Tiber confluence
  { at: [41.9345, 12.5015], height: 44, rx: 740, rz: 620, rotation: -0.14 },
  // Monte Sacro (Mons Sacer) north of Ponte Nomentano
  { at: [41.9395, 12.5360], height: 40, rx: 960, rz: 820, rotation: 0.25 },
  // Monteverde / Colli Portuensi olive ridge SW
  { at: [41.8685, 12.4425], height: 50, rx: 1380, rz: 1480, rotation: -0.22 },
  // Vatican Western Ridge (Pineta Sacchetti / Via Aurelia hills)
  { at: [41.9035, 12.4235], height: 58, rx: 1450, rz: 1350, rotation: 0.10 },
  // Appia Antica / Capo di Bove lava ridge SE
  { at: [41.8520, 12.5330], height: 34, rx: 1450, rz: 1150, rotation: -0.45 },
  // Pietralata / Tiburtine upland rise ENE
  { at: [41.9185, 12.5580], height: 34, rx: 1300, rz: 1050, rotation: 0.22 },
]

const romanGround = new WeakSet<Ground>()

/** Add Rome's broad local relief before any rivers or basins are carved. */
export function shapeRomanTerrain(ground: Ground, toLocal: (at: LatLng) => V2): void {
  const prep = (list: RomanHill[]) => list.map(hill => {
    const [x, z] = toLocal(hill.at)
    const a = hill.rotation ?? 0
    return { ...hill, x, z, cs: Math.cos(a), sn: Math.sin(a) }
  })
  const hills = prep(HILLS)
  const outerHills = prep(OUTER_HILLS)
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

      // Outer named Campagna hills strictly outside the urban core (zero impact inside r <= 2350m!)
      let outerRelief = 0
      const outerMask = smoothstep(2350, 3250, distance)
      if (outerMask > 0.001) {
        let or = 0, ow = 0
        for (const hill of outerHills) {
          const dx = x - hill.x, dz = z - hill.z
          const u = (dx * hill.cs - dz * hill.sn) / hill.rx
          const v = (dx * hill.sn + dz * hill.cs) / hill.rz
          const d2 = u * u + v * v
          if (d2 > 4.2) continue
          const w = Math.exp(-1.8 * d2)
          or += hill.height * w
          ow += w
        }
        outerRelief = outerMask * (or / Math.max(1, ow))
      }

      const undulation = outside * (
        (smoothNoise(x / 3600, z / 3600, 97) - 0.5) * 15
        + (smoothNoise(x / 2100, z / 2100, 101) - 0.5) * 10
        + (smoothNoise(x / 870, z / 870, 103) - 0.5) * 4.5
        + (smoothNoise(x / 410, z / 410, 105) - 0.5) * 2.2
      )
      const plain = 6 + (smoothNoise(x / 560, z / 560, 107) - 0.5) * 1.2
      ground.h[j * ground.n + i] += plain + relief * civicCalm + outerRelief + undulation
    }
  }
  romanGround.add(ground)
}

/**
 * Pure elevation sampler for the Latium / Roman Campagna far-land (`6–48 km`), usable both
 * during baking and at runtime (e.g., for placing distant city & mountain labels cleanly).
 *
 * Sculpted around real Latium topography:
 * - Alban Hills volcanic massif SE (Monte Cavo & Lake Albano/Nemi calderas)
 * - Monti Tiburtini & Lucretili ENE (above Tivoli & Aniene falls)
 * - Monti Sabini NE + isolated Mt. Soratte north
 * - Sabatini / Bracciano & Tolfa volcanic hills NW
 * - Tiber & Aniene wide floodplains and coastal slope down into the Tyrrhenian Sea SW!
 */
export function romanCampagnaHeightAt(x: number, z: number): number {
  const wx = x + (smoothNoise(x / 10500, z / 10500, 109) - 0.5) * 2400
  const wz = z + (smoothNoise(x / 10500, z / 10500, 113) - 0.5) * 2400

  // Gentle volcanic tuff rolling Campagna hills
  const rolling = 36
    + (smoothNoise(wx / 6800, wz / 6800, 127) - 0.5) * 62
    + (smoothNoise(wx / 3200, wz / 3200, 131) - 0.5) * 34
    + (smoothNoise(wx / 1450, wz / 1450, 137) - 0.5) * 18
    + (smoothNoise(wx / 680, wz / 680, 139) - 0.5) * 7

  const ridgeNoise = (seed: number, scale: number) => {
    const n = smoothNoise(wx / scale, wz / scale, seed)
    return 0.78 + 0.44 * (1 - Math.abs(n * 2 - 1))
  }

  // 1. Alban Hills (Castelli Romani — Monte Cavo & Tusculum ridge SE)
  const alban = range(x, z, 18200, 18600, 10800, 11800, -0.36) * 560 * ridgeNoise(229, 3200)
  const albanFoothills = range(x, z, 11600, 12600, 9600, 7400, -0.32) * 115
  // Tusculum high northern shoulder (where Tusculum & Frascati perch!)
  const tusculumRidge = range(x, z, 18800, 10600, 6200, 4200, -0.25) * 290 * ridgeNoise(251, 2400)
  // Carve volcanic caldera depressions for Lake Albano & Lake Nemi!
  const albanoCaldera = range(x, z, 15150, 16080, 1650, 2150, -0.2) * 220
  const nemiCaldera = range(x, z, 18050, 19950, 1100, 1250, 0.1) * 195

  // 2. Monti Tiburtini / Lucretili / Prenestini (ENE & E above Tivoli & Palestrina)
  const tiburtine = range(x, z, 28500, -7600, 12500, 8200, 0.24) * 640 * ridgeNoise(239, 3100)
  const tiburtineFoothills = range(x, z, 16500, -5800, 9200, 5600, 0.20) * 125
  const prenestini = range(x, z, 34500, 5800, 10500, 8800, -0.18) * 580 * ridgeNoise(257, 3400)

  // 3. Monti Sabini (NE) + iconic isolated Monte Soratte north
  const sabine = range(x, z, 24500, -21500, 14800, 10800, 0.42) * 610 * ridgeNoise(233, 3600)
  const sabineFoothills = range(x, z, 13800, -11800, 9800, 6400, 0.36) * 95
  const soratte = range(x, z, 4800, -34500, 3200, 6200, -0.42) * 440 * ridgeNoise(263, 1800)

  // 4. Sabatini / Lake Bracciano & Monti della Tolfa (NNW / WNW)
  const tolfa = range(x, z, -24500, -16500, 11500, 12500, -0.28) * 420 * ridgeNoise(241, 3400)
  const bracciano = range(x, z, -14800, -25500, 11500, 10500, 0.18) * 320 * ridgeNoise(269, 3100)
  const braccianoBasin = range(x, z, -21100, -25200, 4800, 4600, 0) * 190
  // Veii tufa plateau ridge NNW
  const veiiHills = range(x, z, -7200, -14600, 5200, 4400, -0.2) * 92

  let h = rolling + alban + albanFoothills + tusculumRidge - albanoCaldera - nemiCaldera
    + tiburtine + tiburtineFoothills + prenestini
    + sabine + sabineFoothills + soratte
    + tolfa + bracciano - braccianoBasin + veiiHills

  // 5. Gently carve the Tiber & Aniene floodplains so continuing rivers sit in natural valleys
  // Lower Tiber valley SW toward Ostia: line from (-2250, 5900) to (-16000, 15800)
  const tiberSwD = lineDistApprox(x, z, -2250, 5900, -16500, 15800)
  const tiberSwCut = Math.exp(-Math.pow(tiberSwD / 2400, 2))
  // Upper Tiber valley NNE past Fidenae: line from (960, -6100) to (5200, -28000)
  const tiberNCut = Math.exp(-Math.pow(lineDistApprox(x, z, 960, -6100, 5200, -28000) / 2200, 2))
  // Aniene valley ENE toward Tibur: line from (5600, -4080) to (25500, -7400)
  const anieneCut = Math.exp(-Math.pow(lineDistApprox(x, z, 5600, -4080, 25500, -7400) / 1850, 2))
  h = h * (1 - 0.72 * tiberSwCut) + 10 * 0.72 * tiberSwCut
  h = h * (1 - 0.65 * tiberNCut) + 18 * 0.65 * tiberNCut
  h = h * (1 - 0.52 * anieneCut) + 32 * 0.52 * anieneCut

  // 6. Tyrrhenian coastal plain & open sea shelf in the SW!
  // Coastline runs NW-SE past Ostia/Portus (~[-18200, 14800])
  const dCoast = (x + 18200) * 0.64 - (z - 14800) * 0.768
    + Math.exp(-Math.pow((x + 18500) / 5500, 2) - Math.pow((z - 14200) / 5500, 2)) * 2200
    + (smoothNoise(x / 7500, z / 7500, 611) - 0.5) * 1800
  const coastalDrop = smoothstep(-200, 7200, dCoast)
  if (dCoast < 0) {
    // Open Tyrrhenian Sea: flat water surface gently below coastal beach
    return -3.5
  }
  h = 4.5 + (h - 4.5) * coastalDrop
  return Math.max(3, h)
}

/** The fallback horizon for shaped Rome ground, in the same local height frame. */
export function romanCampagnaHeight(ground: Ground, x: number, z: number): number | null {
  if (!romanGround.has(ground)) return null
  return romanCampagnaHeightAt(x, z)
}

function lineDistApprox(x: number, z: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax, dz = bz - az
  const l2 = dx * dx + dz * dz || 1
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2))
  return Math.hypot(x - (ax + dx * t), z - (az + dz * t))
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
