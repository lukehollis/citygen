// Coupled Spatial-Temporal Counterfactual Reality Branching & Urban Science Simulation Engine.
//
// Enables arbitrary recursive timeline forks (`baseline -> plague -> plague + infinite_money`, etc.),
// deterministic year-by-year urban, demographic, epidemiological (spatial SEIR), economic, and
// structural dynamics across every building lot, monument, and district — reflected directly in
// 3D graphics, crowd behavior, living economy, and exportable scientific comparison tables.

import type { GeneratedCity } from './generate'
import { toLocal, type Frame } from './geo'
import { hashString } from './rng'
import { populationAt } from './time'
import type { Timeline } from './types'
import {
  BUILDING_CONDITIONS,
  CONDITION_CODE,
  type BuildingCondition,
  type CounterfactualComparison,
  type CounterfactualYearDelta,
  type DistrictRealityMetrics,
  type ForkPresetOptions,
  type ForkRealityOptions,
  type InvasionFrontAnchor,
  type LotRealityBuffers,
  type LotRealityState,
  type RealityBranch,
  type RealityCrowdModifiers,
  type RealityIntervention,
  type RealityInterventionInput,
  type RealityPresetId,
  type RealityTreeSnapshot,
  type RealityYearMetrics,
  type RealityYearState,
  type SiteRealityState,
  type SpatialTarget,
} from './realityTypes'

export const BASELINE_REALITY_ID = 'baseline'

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v
}

function hashU32(seed: number, salt: number): number {
  let x = (seed ^ Math.imul(salt | 0, 0x9e3779b1)) >>> 0
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0
  return (x ^ (x >>> 16)) >>> 0
}

function hashUnit(seed: number, salt: number): number {
  return hashU32(seed, salt) / 4294967296
}

function emptyConditionCounts(): Record<BuildingCondition, number> {
  return {
    intact: 0,
    flourishing: 0,
    under_construction: 0,
    disrepair: 0,
    burning: 0,
    ruined: 0,
    invaded: 0,
    quarantined: 0,
  }
}

function cloneIntervention(iv: RealityIntervention): RealityIntervention {
  return {
    ...iv,
    target: iv.target
      ? iv.target.scope === 'district'
        ? { scope: 'district', districtIds: [...iv.target.districtIds] }
        : { ...iv.target }
      : undefined,
    params: iv.params ? { ...iv.params } : undefined,
  }
}

function cloneBranch(b: RealityBranch): RealityBranch {
  return {
    ...b,
    tags: [...b.tags],
    interventions: b.interventions.map(cloneIntervention),
  }
}

function slugify(s: string): string {
  const cleaned = s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32)
  return cleaned || 'branch'
}

function resolveCondition(
  integrity: number,
  fire: number,
  disrepair: number,
  construction: number,
  invasion: number,
  plague: number,
  prosperity: number,
): BuildingCondition {
  if (fire >= 0.34) return 'burning'
  if (construction > 0.02 && construction < 0.99) return 'under_construction'
  if (integrity < 0.36) return 'ruined'
  if (invasion >= 0.36) return 'invaded'
  if (plague >= 0.36) return 'quarantined'
  if (disrepair >= 0.34) return 'disrepair'
  if (prosperity >= 0.42 && integrity >= 0.85) return 'flourishing'
  return 'intact'
}

// --- Precomputed Spatial Index for Fast O(N) Annual Stepping -------------------------------------

interface DistrictSpatialMeta {
  index: number
  id: string
  name: string
  use: string
  wealth: number
  from: number
  to: number
  cx: number
  cz: number
  radius: number
  lotIndices: number[]
  densityFactor: number
  isPoor: boolean
  isHarbor: boolean
  isCivic: boolean
}

interface GateAnchor {
  name: string
  x: number
  z: number
  bearingDeg: number
  from: number
  to: number
}

interface CitySpatialIndex {
  eraId: string
  extent: number
  lotCount: number
  lotX: Float32Array
  lotZ: Float32Array
  lotFrom: Float32Array
  lotTo: Float32Array
  lotFloors: Float32Array
  lotDistrict: Int32Array
  lotIsShop: Uint8Array
  lotNearRiver: Float32Array
  lotHeight: Float32Array
  lotFuel: Float32Array
  minGroundY: number
  districts: DistrictSpatialMeta[]
  districtDistMatrix: Float32Array
  gates: GateAnchor[]
  siteCount: number
  siteDistrict: Int32Array
  siteNearRiver: Float32Array
  siteHeight: Float32Array
}

function buildSpatialIndex(
  city: GeneratedCity,
  heightAt: (x: number, z: number) => number,
): CitySpatialIndex {
  const L = city.lots
  const lotCount = Math.floor(L.f.length / 8)
  const lotX = new Float32Array(lotCount)
  const lotZ = new Float32Array(lotCount)
  const lotFrom = new Float32Array(lotCount)
  const lotTo = new Float32Array(lotCount)
  const lotFloors = new Float32Array(lotCount)
  const lotDistrict = new Int32Array(lotCount)
  const lotIsShop = new Uint8Array(lotCount)
  const lotNearRiver = new Float32Array(lotCount)
  const lotHeight = new Float32Array(lotCount)
  const lotFuel = new Float32Array(lotCount)

  // Coarse wet-distance grid (step 45 m) for fast riverbank / flood exposure queries
  const wetGridN = 64
  const extent = Math.max(400, city.extent)
  const cellM = (extent * 2) / wetGridN
  const wetCells = new Uint8Array(wetGridN * wetGridN)
  const wetPts: [number, number][] = []
  for (let gz = 0; gz < wetGridN; gz++) {
    const z = -extent + (gz + 0.5) * cellM
    for (let gx = 0; gx < wetGridN; gx++) {
      const x = -extent + (gx + 0.5) * cellM
      if (city.wetAt([x, z])) {
        wetCells[gz * wetGridN + gx] = 1
        wetPts.push([x, z])
      }
    }
  }

  const riverProximity = (x: number, z: number): number => {
    if (!wetPts.length) return 0
    const gx = clamp(Math.floor((x + extent) / cellM), 0, wetGridN - 1)
    const gz = clamp(Math.floor((z + extent) / cellM), 0, wetGridN - 1)
    let bestD2 = Infinity
    for (let dz = -5; dz <= 5; dz++) {
      const nz = gz + dz
      if (nz < 0 || nz >= wetGridN) continue
      for (let dx = -5; dx <= 5; dx++) {
        const nx = gx + dx
        if (nx < 0 || nx >= wetGridN) continue
        if (!wetCells[nz * wetGridN + nx]) continue
        const wx = -extent + (nx + 0.5) * cellM
        const wz = -extent + (nz + 0.5) * cellM
        const d2 = (x - wx) ** 2 + (z - wz) ** 2
        if (d2 < bestD2) bestD2 = d2
      }
    }
    if (!Number.isFinite(bestD2)) return 0
    return clamp(1 - Math.sqrt(bestD2) / 260, 0, 1)
  }

  const districtCount = city.districts.length
  const dSumX = new Float64Array(districtCount)
  const dSumZ = new Float64Array(districtCount)
  const dLots: number[][] = Array.from({ length: districtCount }, () => [])

  let minGroundY = Infinity
  for (let i = 0; i < lotCount; i++) {
    const x = L.f[i * 8]
    const z = L.f[i * 8 + 1]
    const from = L.f[i * 8 + 5]
    const to = L.f[i * 8 + 6]
    const floors = Math.max(1, L.f[i * 8 + 7] || 1)
    const dIdx = L.district[i]
    const gy = heightAt(x, z)
    if (gy < minGroundY) minGroundY = gy
    lotX[i] = x
    lotZ[i] = z
    lotFrom[i] = from
    lotTo[i] = to
    lotFloors[i] = floors
    lotDistrict[i] = dIdx
    lotIsShop[i] = L.trade[i] ? 1 : 0
    lotHeight[i] = gy
    lotNearRiver[i] = riverProximity(x, z)
    if (dIdx >= 0 && dIdx < districtCount) {
      dSumX[dIdx] += x
      dSumZ[dIdx] += z
      dLots[dIdx].push(i)
    }
  }
  if (!Number.isFinite(minGroundY)) minGroundY = 0

  const districts: DistrictSpatialMeta[] = []
  for (let d = 0; d < districtCount; d++) {
    const src = city.districts[d]
    const list = dLots[d]
    const cx = list.length ? dSumX[d] / list.length : 0
    const cz = list.length ? dSumZ[d] / list.length : 0
    let maxR = 80
    let sumFloors = 0
    for (let k = 0; k < list.length; k++) {
      const idx = list[k]
      const r = Math.hypot(lotX[idx] - cx, lotZ[idx] - cz)
      if (r > maxR) maxR = r
      sumFloors += lotFloors[idx]
    }
    const meanFloors = list.length ? sumFloors / list.length : 1.5
    const areaKm2 = Math.max(0.02, (Math.PI * maxR * maxR) / 1e6)
    const densityFactor = clamp((list.length / areaKm2) / 1400 * (0.65 + 0.18 * meanFloors), 0.35, 2.2)
    const useLower = (src.use || '').toLowerCase()
    const nameLower = (src.name || src.id || '').toLowerCase()
    districts.push({
      index: d,
      id: src.id,
      name: src.name || src.id,
      use: src.use,
      wealth: clamp(src.wealth ?? 0.5, 0.05, 1),
      from: src.from,
      to: src.to,
      cx,
      cz,
      radius: maxR,
      lotIndices: list,
      densityFactor,
      isPoor: useLower === 'slum' || (src.wealth ?? 0.5) < 0.35 || /subura|trastevere|emporium/.test(nameLower),
      isHarbor: useLower === 'port' || /emporium|harbor|harbour|port|ripa|quay|dock/.test(nameLower),
      isCivic: useLower === 'civic' || useLower === 'palace' || useLower === 'religious' || /forum|palatin|capitol/.test(nameLower),
    })
  }

  for (let i = 0; i < lotCount; i++) {
    const dIdx = lotDistrict[i]
    const dm = dIdx >= 0 && dIdx < districts.length ? districts[dIdx] : null
    // Dense multi-storey timber/tenement insulae burn hotter & faster than stone villas
    const heightFuel = clamp(0.5 + (lotFloors[i] - 1) * 0.18, 0.5, 1.35)
    const wealthFuel = dm ? 1.18 - dm.wealth * 0.45 : 0.9
    const densityFuel = dm ? clamp(0.75 + dm.densityFactor * 0.28, 0.7, 1.4) : 0.95
    lotFuel[i] = clamp(heightFuel * wealthFuel * densityFuel, 0.4, 1.8)
  }

  const districtDistMatrix = new Float32Array(districtCount * districtCount)
  for (let i = 0; i < districtCount; i++) {
    for (let j = i + 1; j < districtCount; j++) {
      const distM = Math.hypot(districts[i].cx - districts[j].cx, districts[i].cz - districts[j].cz)
      districtDistMatrix[i * districtCount + j] = distM
      districtDistMatrix[j * districtCount + i] = distM
    }
  }

  // Outer gates or outer road entry points for invasions
  const gates: GateAnchor[] = city.gateList.map(g => ({
    name: g.name || 'City Gate',
    x: g.x,
    z: g.z,
    bearingDeg: ((Math.atan2(g.x, -g.z) * 180) / Math.PI + 360) % 360,
    from: g.from,
    to: g.to,
  }))
  if (!gates.length) {
    const r = Math.min(extent * 0.55, 950)
    const fallbackDirs: [string, number][] = [
      ['North Approach', 0],
      ['East Approach', 90],
      ['South Approach', 180],
      ['West Approach', 270],
    ]
    for (const [name, deg] of fallbackDirs) {
      const rad = (deg * Math.PI) / 180
      gates.push({ name, x: Math.sin(rad) * r, z: -Math.cos(rad) * r, bearingDeg: deg, from: -100000, to: 100000 })
    }
  }

  const siteCount = city.sites.length
  const siteDistrict = new Int32Array(siteCount).fill(-1)
  const siteNearRiver = new Float32Array(siteCount)
  const siteHeight = new Float32Array(siteCount)
  for (let s = 0; s < siteCount; s++) {
    const st = city.sites[s]
    siteHeight[s] = heightAt(st.x, st.z)
    siteNearRiver[s] = riverProximity(st.x, st.z)
    let bestD = -1
    let bestDist = Infinity
    for (let d = 0; d < districts.length; d++) {
      if (!districts[d].lotIndices.length) continue
      const distM = Math.hypot(st.x - districts[d].cx, st.z - districts[d].cz)
      if (distM < bestDist) {
        bestDist = distM
        bestD = d
      }
    }
    siteDistrict[s] = bestD
  }

  return {
    eraId: city.era.id,
    extent,
    lotCount,
    lotX,
    lotZ,
    lotFrom,
    lotTo,
    lotFloors,
    lotDistrict,
    lotIsShop,
    lotNearRiver,
    lotHeight,
    lotFuel,
    minGroundY,
    districts,
    districtDistMatrix,
    gates,
    siteCount,
    siteDistrict,
    siteNearRiver,
    siteHeight,
  }
}

// --- Preset Factory for Iconic Counterfactual Studies --------------------------------------------

export const REALITY_PRESET_DESCRIPTIONS: Record<RealityPresetId, { name: string; description: string }> = {
  enemy_invasion: {
    name: 'Enemy Invasion & Siege',
    description: 'Hostile force breaches an outer gate, pushing inward with arson, siege barricades, supply blockade, and refugee flight.',
  },
  plague_outbreak: {
    name: 'Epidemic Plague Outbreak',
    description: 'Spatial SEIR pestilence radiating from harbor & dense quarters, driving excess mortality, quarantine, post-plague disrepair, and rising real wages.',
  },
  infinite_money: {
    name: 'Infinite Treasury (Real Abundance)',
    description: 'Boundless civic treasury funding rapid repairs, citywide construction boom, zero stockouts, lush prosperity, and population growth.',
  },
  infinite_money_hyperinflation: {
    name: 'Infinite Money (Supply-Constrained Hyperinflation)',
    description: 'Unbounded monetary injection colliding with fixed local supply, triggering runaway price inflation alongside frantic building speculation.',
  },
  great_fire: {
    name: 'Great Conflagration',
    description: 'Wind-driven urban firestorm tearing across dense quarters into charred ruins, followed by a multi-year rebuilding wave.',
  },
  aqueduct_siege_famine: {
    name: 'Aqueduct Cut & Grain Blockade',
    description: 'Severed water supply and maritime grain blockade driving famine mortality, food price surges, shop stockouts, and urban decay.',
  },
  urban_renewal: {
    name: 'Imperial Urban Renewal',
    description: 'Sustained public works, masonry repair, and civic investment restoring neglected neighborhoods into flourishing quarters.',
  },
  civil_unrest: {
    name: 'Factional Civil Unrest & Riots',
    description: 'Urban uprising and rival faction clashes bringing street barricades, localized fires, looted shops, and capital flight.',
  },
  earthquake: {
    name: 'Major Seismic Shock',
    description: 'Severe earthquake fracturing tall insulae and monuments, creating rubble and disrepair followed by reconstruction.',
  },
  tiber_flood: {
    name: 'Catastrophic River Flood',
    description: 'Historic river inundation swamping low-lying riverfront warehouses and quarters, driving damage and rebuilding.',
  },
}

function buildPresetIntervention(preset: RealityPresetId, opts: ForkPresetOptions): RealityInterventionInput {
  const startYear = Math.round(opts.forkYear)
  const baseIntensity = opts.intensity ?? 0.82
  const p = opts.params ?? {}

  switch (preset) {
    case 'enemy_invasion':
      return {
        kind: 'invasion',
        label: opts.name ?? 'Enemy Invasion & Breach',
        startYear,
        durationYears: opts.durationYears ?? 4,
        intensity: baseIntensity,
        target: opts.target ?? { scope: 'gate', bearingDeg: 115 },
        params: {
          arsonRate: 0.42,
          lootingRate: 0.55,
          siegeBlockade: 0.72,
          garrisonDefense: 0.34,
          occupyingForce: true,
          advanceMetersPerYear: 460,
          ...p,
        },
      }
    case 'plague_outbreak':
      return {
        kind: 'plague',
        label: opts.name ?? 'Great Pestilence',
        startYear,
        durationYears: opts.durationYears ?? 6,
        intensity: baseIntensity,
        target: opts.target ?? { scope: 'city' },
        params: {
          r0: 3.1,
          caseFatalityRate: 0.34,
          quarantineStrength: 0.48,
          sanitationMitigation: 0.14,
          waveResurgence: 0.25,
          ...p,
        },
      }
    case 'infinite_money':
      return {
        kind: 'infinite_money',
        label: opts.name ?? 'Infinite Imperial Treasury',
        startYear,
        durationYears: opts.durationYears, // permanent by default
        intensity: opts.intensity ?? 1.0,
        target: opts.target ?? { scope: 'city' },
        params: {
          treasuryMode: 'infinite',
          wealthMultiplier: 8.0,
          inflationMode: 'real_abundance',
          buildingSubsidy: 2.2,
          doleMultiplier: 2.5,
          repairRate: 0.58,
          newBuildRate: 0.32,
          migrationPull: 0.085,
          ...p,
        },
      }
    case 'infinite_money_hyperinflation':
      return {
        kind: 'infinite_money',
        label: opts.name ?? 'Infinite Money (Hyperinflation Regime)',
        startYear,
        durationYears: opts.durationYears,
        intensity: opts.intensity ?? 1.0,
        target: opts.target ?? { scope: 'city' },
        params: {
          treasuryMode: 'infinite',
          wealthMultiplier: 12.0,
          inflationMode: 'supply_constrained',
          buildingSubsidy: 1.8,
          doleMultiplier: 1.6,
          repairRate: 0.42,
          newBuildRate: 0.26,
          migrationPull: 0.035,
          ...p,
        },
      }
    case 'great_fire':
      return {
        kind: 'fire',
        label: opts.name ?? 'Great Urban Conflagration',
        startYear,
        durationYears: opts.durationYears ?? 2,
        intensity: opts.intensity ?? 0.9,
        target: opts.target,
        params: {
          windBearingDeg: 55,
          spreadRate: 1.25,
          fuelSensitivity: 1.3,
          rebuildSpeed: 0.55,
          ...p,
        },
      }
    case 'aqueduct_siege_famine':
      return {
        kind: 'famine',
        label: opts.name ?? 'Aqueduct Cut & Grain Blockade',
        startYear,
        durationYears: opts.durationYears ?? 5,
        intensity: baseIntensity,
        target: opts.target ?? { scope: 'city' },
        params: {
          harborCutoff: 0.82,
          gateCutoff: 0.65,
          aqueductCut: 0.85,
          priceShock: 2.6,
          ...p,
        },
      }
    case 'urban_renewal':
      return {
        kind: 'construction_boom',
        label: opts.name ?? 'Civic Urban Renewal Program',
        startYear,
        durationYears: opts.durationYears ?? 8,
        intensity: opts.intensity ?? 0.85,
        target: opts.target ?? { scope: 'city' },
        params: {
          repairRate: 0.48,
          newBuildRate: 0.24,
          migrationPull: 0.045,
          buildingSubsidy: 1.5,
          ...p,
        },
      }
    case 'civil_unrest':
      return {
        kind: 'unrest',
        label: opts.name ?? 'Factional Riots & Civil Unrest',
        startYear,
        durationYears: opts.durationYears ?? 3,
        intensity: opts.intensity ?? 0.78,
        target: opts.target ?? { scope: 'city' },
        params: {
          factionConflict: true,
          arsonRate: 0.26,
          lootingRate: 0.42,
          militiaCrackdown: 0.35,
          ...p,
        },
      }
    case 'earthquake':
      return {
        kind: 'earthquake',
        label: opts.name ?? 'Severe Seismic Shock',
        startYear,
        durationYears: opts.durationYears ?? 1,
        intensity: opts.intensity ?? 0.85,
        target: opts.target ?? { scope: 'city' },
        params: {
          structuralVulnerability: 1.25,
          rebuildSpeed: 0.4,
          ...p,
        },
      }
    case 'tiber_flood':
      return {
        kind: 'flood',
        label: opts.name ?? 'Catastrophic River Flood',
        startYear,
        durationYears: opts.durationYears ?? 2,
        intensity: opts.intensity ?? 0.85,
        target: opts.target ?? { scope: 'riverbank', maxDistM: 260 },
        params: {
          waterLevelRiseM: 6.5,
          rebuildSpeed: 0.45,
          ...p,
        },
      }
  }
}

// --- Internal Running State During Forward Year-by-Year Simulation -------------------------------

interface SimRunState {
  year: number
  population: number
  cumulativeExcessDeaths: number
  treasuryReserve: number
  cumulativeFiscalSpend: number
  infrastructureHealth: number
  unrestIndex: number
  // District SEIR epidemiology arrays
  distS: Float32Array
  distI: Float32Array
  distR: Float32Array
  distPop: Float32Array
  distWealth: Float32Array
  // Lot continuous state arrays
  lotCondition: Uint8Array
  lotIntegrity: Float32Array
  lotFire: Float32Array
  lotScorch: Float32Array
  lotDisrepair: Float32Array
  lotConstruction: Float32Array
  lotInvasion: Float32Array
  lotPlague: Float32Array
  lotProsperity: Float32Array
  lotOccupancy: Float32Array
  lotCause: Int16Array
  // Site continuous state arrays
  siteIntegrity: Float32Array
  siteFire: Float32Array
  siteScorch: Float32Array
  siteDisrepair: Float32Array
  siteConstruction: Float32Array
  siteInvasion: Float32Array
  sitePlague: Float32Array
  siteProsperity: Float32Array
  siteCause: Int16Array
  causeTable: string[]
  causeLookup: Map<string, number>
}

function internCause(state: SimRunState, label: string): number {
  const existing = state.causeLookup.get(label)
  if (existing !== undefined) return existing
  const idx = state.causeTable.length
  state.causeTable.push(label)
  state.causeLookup.set(label, idx)
  return idx
}

function cloneLotBuffers(run: SimRunState): LotRealityBuffers {
  return {
    count: run.lotCondition.length,
    condition: new Uint8Array(run.lotCondition),
    integrity: new Float32Array(run.lotIntegrity),
    fireIntensity: new Float32Array(run.lotFire),
    scorch: new Float32Array(run.lotScorch),
    disrepair: new Float32Array(run.lotDisrepair),
    constructionProgress: new Float32Array(run.lotConstruction),
    invasionIntensity: new Float32Array(run.lotInvasion),
    plagueIntensity: new Float32Array(run.lotPlague),
    prosperity: new Float32Array(run.lotProsperity),
    occupancy: new Float32Array(run.lotOccupancy),
    causeIndex: new Int16Array(run.lotCause),
    causeTable: [...run.causeTable],
  }
}

function makeLotGetter(buffers: LotRealityBuffers): (lotIndex: number) => LotRealityState | null {
  return (lotIndex: number) => {
    if (lotIndex < 0 || lotIndex >= buffers.count) return null
    const code = buffers.condition[lotIndex]
    const condition = BUILDING_CONDITIONS[code] ?? 'intact'
    const cIdx = buffers.causeIndex[lotIndex]
    const cause = cIdx >= 0 && cIdx < buffers.causeTable.length ? buffers.causeTable[cIdx] : undefined
    const changed =
      condition !== 'intact' ||
      buffers.scorch[lotIndex] > 0.04 ||
      buffers.disrepair[lotIndex] > 0.06 ||
      buffers.prosperity[lotIndex] > 0.08
    return {
      lotIndex,
      condition,
      integrity: buffers.integrity[lotIndex],
      fireIntensity: buffers.fireIntensity[lotIndex],
      scorch: buffers.scorch[lotIndex],
      disrepair: buffers.disrepair[lotIndex],
      constructionProgress: buffers.constructionProgress[lotIndex],
      invasionIntensity: buffers.invasionIntensity[lotIndex],
      plagueIntensity: buffers.plagueIntensity[lotIndex],
      prosperity: buffers.prosperity[lotIndex],
      occupancy: buffers.occupancy[lotIndex],
      cause,
      changedSinceBaseline: changed,
    }
  }
}

// --- Main Counterfactual Reality Branching Engine ------------------------------------------------

export class RealityEngine {
  private branches = new Map<string, RealityBranch>()
  private activeBranchId = BASELINE_REALITY_ID
  private branchCounter = 0

  private city: GeneratedCity
  private timeline: Timeline
  private frame: Frame
  private spatial: CitySpatialIndex
  private readonly cityName: string

  /** Cache keyed by `${eraId}|${branchId}|${year}` */
  private stateCache = new Map<string, RealityYearState>()
  /** Running checkpoint cache keyed by `${eraId}|${branchId}` for fast incremental stepping */
  private runCheckpoints = new Map<string, SimRunState>()

  constructor(
    cityName: string,
    city: GeneratedCity,
    timeline: Timeline,
    frame: Frame,
    heightAt: (x: number, z: number) => number,
  ) {
    this.cityName = cityName
    this.city = city
    this.timeline = timeline
    this.frame = frame
    this.spatial = buildSpatialIndex(city, heightAt)
    this.branches.set(BASELINE_REALITY_ID, {
      id: BASELINE_REALITY_ID,
      parentId: null,
      name: 'Historical Baseline',
      description: 'Canonical historical trajectory with zero counterfactual perturbations.',
      forkYear: timeline.start,
      seed: hashString(`${cityName}|baseline`),
      tags: ['baseline', 'canonical'],
      createdAtIso: '2026-01-01T00:00:00.000Z',
      interventions: [],
    })
  }

  /** Re-bind spatial geometry when the scene crosses into a different Era bundle. */
  bindCity(city: GeneratedCity, heightAt: (x: number, z: number) => number) {
    if (this.city === city && this.spatial.eraId === city.era.id) return
    this.city = city
    this.spatial = buildSpatialIndex(city, heightAt)
    this.stateCache.clear()
    this.runCheckpoints.clear()
  }

  get activeId(): string {
    return this.activeBranchId
  }

  get activeBranch(): RealityBranch {
    return this.branches.get(this.activeBranchId)!
  }

  setActiveBranch(branchId: string): RealityBranch {
    const branch = this.branches.get(branchId)
    if (!branch) {
      throw new Error(`Unknown reality branch "${branchId}". Available: ${Array.from(this.branches.keys()).join(', ')}`)
    }
    this.activeBranchId = branchId
    return cloneBranch(branch)
  }

  getBranch(branchId: string): RealityBranch | null {
    const b = this.branches.get(branchId)
    return b ? cloneBranch(b) : null
  }

  listBranches(): RealityBranch[] {
    return Array.from(this.branches.values()).map(cloneBranch)
  }

  /** Ordered lineage from `'baseline'` down to `branchId`. */
  getLineage(branchId: string): RealityBranch[] {
    const chain: RealityBranch[] = []
    let cur = this.branches.get(branchId)
    if (!cur) throw new Error(`Unknown reality branch "${branchId}".`)
    const seen = new Set<string>()
    while (cur) {
      if (seen.has(cur.id)) throw new Error(`Cycle detected in reality branch tree at "${cur.id}".`)
      seen.add(cur.id)
      chain.push(cloneBranch(cur))
      cur = cur.parentId ? this.branches.get(cur.parentId) : undefined
    }
    return chain.reverse()
  }

  getChildren(parentId: string): RealityBranch[] {
    const out: RealityBranch[] = []
    for (const b of this.branches.values()) {
      if (b.parentId === parentId) out.push(cloneBranch(b))
    }
    return out
  }

  /** All interventions active along a branch's full lineage from root to leaf. */
  effectiveInterventions(branchId: string): RealityIntervention[] {
    const lineage = this.getLineage(branchId)
    const out: RealityIntervention[] = []
    for (const b of lineage) {
      for (const iv of b.interventions) out.push(cloneIntervention(iv))
    }
    out.sort((a, b) => a.startYear - b.startYear || a.id.localeCompare(b.id))
    return out
  }

  /** Fork a new counterfactual reality from `'baseline'` or any existing branch. */
  fork(options: ForkRealityOptions): RealityBranch {
    const parentId = options.parentId ?? BASELINE_REALITY_ID
    const parent = this.branches.get(parentId)
    if (!parent) {
      throw new Error(`Cannot fork from unknown parent reality "${parentId}".`)
    }
    const forkYear = Math.round(options.forkYear)
    if (parent.parentId !== null && forkYear < parent.forkYear) {
      throw new Error(
        `Fork year ${forkYear} cannot precede parent branch "${parent.id}" fork year ${parent.forkYear}.`,
      )
    }
    this.branchCounter++
    const baseId = options.id?.trim() || `${slugify(options.name)}-${forkYear}-${this.branchCounter}`
    if (this.branches.has(baseId)) {
      throw new Error(`Reality branch ID "${baseId}" already exists.`)
    }
    const seed =
      options.seed !== undefined
        ? Math.floor(options.seed)
        : hashString(`${this.cityName}|${parentId}|${baseId}|${forkYear}`)

    const normalizedInterventions: RealityIntervention[] = options.interventions.map((iv, idx) => {
      if (!Number.isFinite(iv.intensity) || iv.intensity < 0) {
        throw new Error(`Intervention "${iv.label}" intensity must be a non-negative finite number, got ${iv.intensity}.`)
      }
      const startYear = Math.round(iv.startYear)
      if (startYear < forkYear) {
        throw new Error(
          `Intervention "${iv.label}" startYear (${startYear}) cannot precede branch forkYear (${forkYear}).`,
        )
      }
      return {
        ...iv,
        id: iv.id?.trim() || `${baseId}:iv-${idx + 1}-${iv.kind}`,
        startYear,
        durationYears:
          iv.durationYears !== undefined && Number.isFinite(iv.durationYears)
            ? Math.max(1, Math.round(iv.durationYears))
            : undefined,
        target: iv.target
          ? iv.target.scope === 'district'
            ? { scope: 'district', districtIds: [...iv.target.districtIds] }
            : { ...iv.target }
          : undefined,
        params: iv.params ? { ...iv.params } : undefined,
      }
    })

    const branch: RealityBranch = {
      id: baseId,
      parentId,
      name: options.name,
      description: options.description,
      forkYear,
      seed,
      tags: options.tags ? [...options.tags] : Array.from(new Set(normalizedInterventions.map(i => i.kind))),
      createdAtIso: new Date().toISOString(),
      interventions: normalizedInterventions,
    }
    this.branches.set(branch.id, branch)
    return cloneBranch(branch)
  }

  /** Convenience helper to fork a scientifically calibrated counterfactual scenario preset. */
  forkPreset(preset: RealityPresetId, options: ForkPresetOptions): RealityBranch {
    const meta = REALITY_PRESET_DESCRIPTIONS[preset]
    if (!meta) {
      throw new Error(
        `Unknown RealityPresetId "${String(preset)}". Valid presets: ${Object.keys(REALITY_PRESET_DESCRIPTIONS).join(', ')}`,
      )
    }
    const iv = buildPresetIntervention(preset, options)
    return this.fork({
      id: options.id,
      parentId: options.parentId,
      name: options.name ?? meta.name,
      description: options.description ?? meta.description,
      forkYear: options.forkYear,
      seed: options.seed,
      tags: options.tags ?? [preset, iv.kind],
      interventions: [iv],
    })
  }

  /** Add an additional intervention to an existing non-baseline branch (invalidates its cached evaluations). */
  addIntervention(branchId: string, intervention: RealityInterventionInput): RealityBranch {
    if (branchId === BASELINE_REALITY_ID) {
      throw new Error('Cannot mutate the canonical baseline reality. Fork a child branch instead.')
    }
    const branch = this.branches.get(branchId)
    if (!branch) throw new Error(`Unknown reality branch "${branchId}".`)
    const nextIdx = branch.interventions.length + 1
    const startYear = Math.round(intervention.startYear)
    if (startYear < branch.forkYear) {
      throw new Error(
        `Intervention "${intervention.label}" startYear (${startYear}) cannot precede branch "${branchId}" forkYear (${branch.forkYear}).`,
      )
    }
    branch.interventions.push({
      ...intervention,
      id: intervention.id?.trim() || `${branchId}:iv-${nextIdx}-${intervention.kind}`,
      startYear,
      durationYears:
        intervention.durationYears !== undefined && Number.isFinite(intervention.durationYears)
          ? Math.max(1, Math.round(intervention.durationYears))
          : undefined,
      target: intervention.target
        ? intervention.target.scope === 'district'
          ? { scope: 'district', districtIds: [...intervention.target.districtIds] }
          : { ...intervention.target }
        : undefined,
      params: intervention.params ? { ...intervention.params } : undefined,
    })
    this.invalidateSubtree(branchId)
    return cloneBranch(branch)
  }

  /** Remove a branch and its descendant subtree (baseline cannot be deleted). */
  removeBranch(branchId: string): string[] {
    if (branchId === BASELINE_REALITY_ID) {
      throw new Error('Cannot remove the canonical baseline reality.')
    }
    if (!this.branches.has(branchId)) return []
    const toRemove: string[] = []
    const queue = [branchId]
    while (queue.length) {
      const cur = queue.shift()!
      toRemove.push(cur)
      for (const b of this.branches.values()) {
        if (b.parentId === cur) queue.push(b.id)
      }
    }
    for (const id of toRemove) {
      this.branches.delete(id)
      this.invalidateBranchCache(id)
      if (this.activeBranchId === id) this.activeBranchId = BASELINE_REALITY_ID
    }
    return toRemove
  }

  exportTree(): RealityTreeSnapshot {
    return {
      version: 1,
      cityName: this.cityName,
      activeBranchId: this.activeBranchId,
      branches: this.listBranches(),
    }
  }

  importTree(snapshot: RealityTreeSnapshot) {
    if (snapshot.version !== 1) {
      throw new Error(`Unsupported RealityTreeSnapshot version: ${snapshot.version}`)
    }
    const baseline = this.branches.get(BASELINE_REALITY_ID)!
    this.branches.clear()
    this.branches.set(BASELINE_REALITY_ID, baseline)
    for (const b of snapshot.branches) {
      if (b.id === BASELINE_REALITY_ID) continue
      this.branches.set(b.id, cloneBranch(b))
    }
    // Validate lineage integrity (fails loudly on broken parent references or cycles)
    for (const id of this.branches.keys()) {
      this.getLineage(id)
    }
    this.activeBranchId = this.branches.has(snapshot.activeBranchId)
      ? snapshot.activeBranchId
      : BASELINE_REALITY_ID
    this.stateCache.clear()
    this.runCheckpoints.clear()
  }

  private invalidateBranchCache(branchId: string) {
    for (const key of Array.from(this.stateCache.keys())) {
      if (key.includes(`|${branchId}|`)) this.stateCache.delete(key)
    }
    for (const key of Array.from(this.runCheckpoints.keys())) {
      if (key.endsWith(`|${branchId}`)) this.runCheckpoints.delete(key)
    }
  }

  private invalidateSubtree(rootId: string) {
    const queue = [rootId]
    while (queue.length) {
      const cur = queue.shift()!
      this.invalidateBranchCache(cur)
      for (const b of this.branches.values()) {
        if (b.parentId === cur) queue.push(b.id)
      }
    }
  }

  // --- Evaluation & Time-Series Scientific Simulation ---------------------------------------------

  /** Evaluate the complete spatial-temporal state of `branchId` at `year` (100% deterministic & path-independent). */
  evaluate(branchId: string, year: number): RealityYearState {
    const branch = this.branches.get(branchId)
    if (!branch) {
      throw new Error(`Unknown reality branch "${branchId}".`)
    }
    const yr = Math.round(year)
    const cacheKey = `${this.spatial.eraId}|${branchId}|${yr}`
    const cached = this.stateCache.get(cacheKey)
    if (cached) return cached

    const lineage = this.getLineage(branchId)
    const interventions = this.effectiveInterventions(branchId)
    const earliestStart = interventions.length
      ? Math.min(...interventions.map(i => i.startYear))
      : Infinity

    if (branchId === BASELINE_REALITY_ID || !interventions.length || yr < earliestStart) {
      const baselineState = this.buildBaselineState(branch, yr)
      this.stateCache.set(cacheKey, baselineState)
      return baselineState
    }

    const cpKey = `${this.spatial.eraId}|${branchId}`
    let run = this.runCheckpoints.get(cpKey)
    // If checkpoint doesn't exist or is ahead of target year, restart deterministically from earliestStart - 1
    if (!run || run.year > yr) {
      run = this.initRunState(earliestStart - 1)
    }

    let latestState: RealityYearState | null = null
    while (run.year < yr) {
      const nextYear = run.year + 1
      const stepState = this.stepYear(run, branch, lineage, interventions, nextYear)
      this.stateCache.set(`${this.spatial.eraId}|${branchId}|${nextYear}`, stepState)
      latestState = stepState
    }
    this.runCheckpoints.set(cpKey, run)

    const out = latestState ?? this.stateCache.get(cacheKey) ?? this.buildBaselineState(branch, yr)
    return out
  }

  /** Run a longitudinal trajectory across `[startYear .. endYear]` for urban/social-science analysis. */
  simulateTrajectory(
    branchId: string,
    startYear: number,
    endYear: number,
    stepYears = 1,
  ): RealityYearMetrics[] {
    const lo = Math.round(Math.min(startYear, endYear))
    const hi = Math.round(Math.max(startYear, endYear))
    const step = Math.max(1, Math.round(stepYears))
    const out: RealityYearMetrics[] = []
    for (let y = lo; y <= hi; y += step) {
      out.push(this.evaluate(branchId, y).metrics)
    }
    if (out.length === 0 || out[out.length - 1].year !== hi) {
      out.push(this.evaluate(branchId, hi).metrics)
    }
    return out
  }

  /** Compute year-by-year causal treatment effects (`treatment - control`) for any two branches. */
  compareRealities(
    treatmentBranchId: string,
    controlBranchId = BASELINE_REALITY_ID,
    years?: number[],
  ): CounterfactualComparison {
    const treatBranch = this.branches.get(treatmentBranchId)
    const ctrlBranch = this.branches.get(controlBranchId)
    if (!treatBranch) throw new Error(`Unknown treatment branch "${treatmentBranchId}".`)
    if (!ctrlBranch) throw new Error(`Unknown control branch "${controlBranchId}".`)

    const resolvedYears =
      years && years.length > 0
        ? Array.from(new Set(years.map(y => Math.round(y)))).sort((a, b) => a - b)
        : Array.from({ length: 11 }, (_, k) => treatBranch.forkYear + k)

    const yearly: CounterfactualYearDelta[] = []
    let peakBurning = { year: resolvedYears[0], count: 0 }
    let peakInvaded = { year: resolvedYears[0], count: 0 }
    let peakQuarantined = { year: resolvedYears[0], count: 0 }
    let peakConstruction = { year: resolvedYears[0], count: 0 }
    let peakDisrepair = { year: resolvedYears[0], value: 0 }
    let peakPrice = { year: resolvedYears[0], value: 0 }
    let sumGdpDelta = 0

    for (const yr of resolvedYears) {
      const tm = this.evaluate(treatmentBranchId, yr).metrics
      const cm = this.evaluate(controlBranchId, yr).metrics
      const deltaPop = tm.population - cm.population
      const popPct = cm.population > 0 ? (deltaPop / cm.population) * 100 : 0
      const deltaCounts = emptyConditionCounts()
      for (const cond of BUILDING_CONDITIONS) {
        deltaCounts[cond] = tm.buildingCounts[cond] - cm.buildingCounts[cond]
      }

      const ctrlByDist = new Map<string, DistrictRealityMetrics>()
      for (const d of cm.districts) ctrlByDist.set(d.districtId, d)
      const districtDeltas = tm.districts.map(td => {
        const cd = ctrlByDist.get(td.districtId)
        return {
          districtId: td.districtId,
          name: td.name,
          deltaPopulation: td.population - (cd?.population ?? 0),
          deltaExcessDeaths: td.excessDeaths - (cd?.excessDeaths ?? 0),
          deltaDisrepair: Number((td.disrepairMean - (cd?.disrepairMean ?? 0)).toFixed(4)),
          deltaActiveFireShare: Number((td.activeFireShare - (cd?.activeFireShare ?? 0)).toFixed(4)),
          deltaInvadedShare: Number((td.invadedShare - (cd?.invadedShare ?? 0)).toFixed(4)),
          deltaConstructionShare: Number((td.constructionShare - (cd?.constructionShare ?? 0)).toFixed(4)),
        }
      })

      if (tm.buildingCounts.burning >= peakBurning.count) peakBurning = { year: yr, count: tm.buildingCounts.burning }
      if (tm.buildingCounts.invaded >= peakInvaded.count) peakInvaded = { year: yr, count: tm.buildingCounts.invaded }
      if (tm.buildingCounts.quarantined >= peakQuarantined.count) peakQuarantined = { year: yr, count: tm.buildingCounts.quarantined }
      if (tm.buildingCounts.under_construction >= peakConstruction.count) peakConstruction = { year: yr, count: tm.buildingCounts.under_construction }
      if (tm.averageDisrepair >= peakDisrepair.value) peakDisrepair = { year: yr, value: tm.averageDisrepair }
      if (tm.priceIndex >= peakPrice.value) peakPrice = { year: yr, value: tm.priceIndex }
      sumGdpDelta += tm.gdpIndex - cm.gdpIndex

      yearly.push({
        year: yr,
        deltaPopulation: deltaPop,
        populationPctChange: Number(popPct.toFixed(2)),
        deltaDeaths: tm.deaths - cm.deaths,
        deltaBirths: tm.births - cm.births,
        deltaCumulativeExcessDeaths: tm.cumulativeExcessDeaths - cm.cumulativeExcessDeaths,
        deltaGdpIndex: Number((tm.gdpIndex - cm.gdpIndex).toFixed(4)),
        deltaPriceIndex: Number((tm.priceIndex - cm.priceIndex).toFixed(4)),
        deltaRealWageIndex: Number((tm.realWageIndex - cm.realWageIndex).toFixed(4)),
        deltaUnrestIndex: Number((tm.unrestIndex - cm.unrestIndex).toFixed(4)),
        deltaAverageDisrepair: Number((tm.averageDisrepair - cm.averageDisrepair).toFixed(4)),
        deltaAverageIntegrity: Number((tm.averageIntegrity - cm.averageIntegrity).toFixed(4)),
        deltaBuildingCounts: deltaCounts,
        districtDeltas,
      })
    }

    const last = yearly[yearly.length - 1]
    return {
      treatmentBranchId: treatBranch.id,
      treatmentBranchName: treatBranch.name,
      controlBranchId: ctrlBranch.id,
      controlBranchName: ctrlBranch.name,
      years: resolvedYears,
      yearly,
      summary: {
        finalYear: last.year,
        finalDeltaPopulation: last.deltaPopulation,
        finalPopulationPctChange: last.populationPctChange,
        cumulativeLivesDelta: -last.deltaCumulativeExcessDeaths,
        peakBurningLots: peakBurning,
        peakInvadedLots: peakInvaded,
        peakQuarantinedLots: peakQuarantined,
        peakUnderConstructionLots: peakConstruction,
        peakDisrepairMean: { year: peakDisrepair.year, value: Number(peakDisrepair.value.toFixed(4)) },
        peakPriceIndex: { year: peakPrice.year, value: Number(peakPrice.value.toFixed(3)) },
        meanGdpDelta: Number((sumGdpDelta / Math.max(1, yearly.length)).toFixed(4)),
      },
    }
  }

  /** Export a tidy CSV panel across multiple branches & years ready for Python/R/notebooks. */
  exportPanelCSV(branchIds: string[], years: number[]): string {
    const header = [
      'branch_id',
      'branch_name',
      'year',
      'population',
      'baseline_population',
      'population_ratio',
      'births',
      'deaths',
      'natural_deaths',
      'plague_deaths',
      'war_deaths',
      'fire_deaths',
      'famine_deaths',
      'disaster_deaths',
      'excess_deaths',
      'cumulative_excess_deaths',
      'net_migration',
      'life_expectancy',
      'infected_share',
      'recovered_share',
      'effective_r',
      'treasury_mode',
      'gdp_index',
      'price_index',
      'real_wage_index',
      'supply_throughput',
      'food_security',
      'unrest_index',
      'invasion_control',
      'average_integrity',
      'average_disrepair',
      'standing_lots',
      'intact_lots',
      'flourishing_lots',
      'under_construction_lots',
      'disrepair_lots',
      'burning_lots',
      'ruined_lots',
      'invaded_lots',
      'quarantined_lots',
    ]
    const esc = (v: string | number) => {
      const s = String(v)
      return s.includes(',') || s.includes('"') ? `"${s.replace(/"/g, '""')}"` : s
    }
    const rows = [header.join(',')]
    for (const id of branchIds) {
      for (const y of years) {
        const m = this.evaluate(id, y).metrics
        rows.push(
          [
            m.branchId,
            m.branchName,
            m.year,
            m.population,
            m.baselinePopulation,
            m.populationRatio.toFixed(4),
            m.births,
            m.deaths,
            m.naturalDeaths,
            m.plagueDeaths,
            m.warDeaths,
            m.fireDeaths,
            m.famineDeaths,
            m.disasterDeaths,
            m.excessDeaths,
            m.cumulativeExcessDeaths,
            m.netMigration,
            m.lifeExpectancy.toFixed(2),
            m.infectedShare.toFixed(4),
            m.recoveredShare.toFixed(4),
            m.effectiveR.toFixed(3),
            m.treasuryMode,
            m.gdpIndex.toFixed(4),
            m.priceIndex.toFixed(4),
            m.realWageIndex.toFixed(4),
            m.supplyThroughput.toFixed(4),
            m.foodSecurity.toFixed(4),
            m.unrestIndex.toFixed(4),
            m.invasionControl.toFixed(4),
            m.averageIntegrity.toFixed(4),
            m.averageDisrepair.toFixed(4),
            m.standingLots,
            m.buildingCounts.intact,
            m.buildingCounts.flourishing,
            m.buildingCounts.under_construction,
            m.buildingCounts.disrepair,
            m.buildingCounts.burning,
            m.buildingCounts.ruined,
            m.buildingCounts.invaded,
            m.buildingCounts.quarantined,
          ]
            .map(esc)
            .join(','),
        )
      }
    }
    return rows.join('\n')
  }

  /** Export neighborhood-level spatial panel CSV comparing districts across branches at a target year. */
  exportDistrictPanelCSV(branchIds: string[], year: number): string {
    const header = [
      'branch_id',
      'year',
      'district_id',
      'district_name',
      'use',
      'standing_lots',
      'population',
      'baseline_population',
      'births',
      'deaths',
      'excess_deaths',
      'infected_share',
      'recovered_share',
      'active_fire_share',
      'invaded_share',
      'disrepair_mean',
      'construction_share',
      'ruined_share',
      'flourishing_share',
      'quarantined_share',
      'wealth_index',
      'unrest_index',
    ]
    const esc = (v: string | number) => {
      const s = String(v)
      return s.includes(',') || s.includes('"') ? `"${s.replace(/"/g, '""')}"` : s
    }
    const rows = [header.join(',')]
    for (const id of branchIds) {
      const m = this.evaluate(id, year).metrics
      for (const d of m.districts) {
        rows.push(
          [
            id,
            m.year,
            d.districtId,
            d.name,
            d.use,
            d.standingLots,
            d.population,
            d.baselinePopulation,
            d.births,
            d.deaths,
            d.excessDeaths,
            d.infectedShare.toFixed(4),
            d.recoveredShare.toFixed(4),
            d.activeFireShare.toFixed(4),
            d.invadedShare.toFixed(4),
            d.disrepairMean.toFixed(4),
            d.constructionShare.toFixed(4),
            d.ruinedShare.toFixed(4),
            d.flourishingShare.toFixed(4),
            d.quarantinedShare.toFixed(4),
            d.wealthIndex.toFixed(4),
            d.unrestIndex.toFixed(4),
          ]
            .map(esc)
            .join(','),
        )
      }
    }
    return rows.join('\n')
  }

  // --- Baseline & Simulation Step Internals -------------------------------------------------------

  private initRunState(startYear: number): SimRunState {
    const sp = this.spatial
    const basePop = Math.max(500, Math.round(populationAt(this.timeline, startYear)))
    const dCount = sp.districts.length
    const distS = new Float32Array(dCount).fill(1)
    const distI = new Float32Array(dCount)
    const distR = new Float32Array(dCount)
    const distPop = new Float32Array(dCount)
    const distWealth = new Float32Array(dCount)

    // Allocate initial baseline population across districts proportional to weighted floor area
    let totalWeight = 0
    const dWeights = new Float64Array(dCount)
    for (let d = 0; d < dCount; d++) {
      const dm = sp.districts[d]
      distWealth[d] = dm.wealth
      let w = 0
      for (const idx of dm.lotIndices) {
        if (startYear + 1 >= sp.lotFrom[idx] && startYear + 1 < sp.lotTo[idx]) {
          w += sp.lotFloors[idx]
        }
      }
      dWeights[d] = w
      totalWeight += w
    }
    for (let d = 0; d < dCount; d++) {
      distPop[d] = totalWeight > 0 ? (basePop * dWeights[d]) / totalWeight : basePop / Math.max(1, dCount)
    }

    const lotIntegrity = new Float32Array(sp.lotCount).fill(1)
    const lotOccupancy = new Float32Array(sp.lotCount).fill(0.92)
    const lotCause = new Int16Array(sp.lotCount).fill(-1)

    const siteIntegrity = new Float32Array(sp.siteCount).fill(1)
    const siteCause = new Int16Array(sp.siteCount).fill(-1)

    return {
      year: startYear,
      population: basePop,
      cumulativeExcessDeaths: 0,
      treasuryReserve: 100,
      cumulativeFiscalSpend: 0,
      infrastructureHealth: 0.94,
      unrestIndex: 0.06,
      distS,
      distI,
      distR,
      distPop,
      distWealth,
      lotCondition: new Uint8Array(sp.lotCount),
      lotIntegrity,
      lotFire: new Float32Array(sp.lotCount),
      lotScorch: new Float32Array(sp.lotCount),
      lotDisrepair: new Float32Array(sp.lotCount),
      lotConstruction: new Float32Array(sp.lotCount),
      lotInvasion: new Float32Array(sp.lotCount),
      lotPlague: new Float32Array(sp.lotCount),
      lotProsperity: new Float32Array(sp.lotCount),
      lotOccupancy,
      lotCause,
      siteIntegrity,
      siteFire: new Float32Array(sp.siteCount),
      siteScorch: new Float32Array(sp.siteCount),
      siteDisrepair: new Float32Array(sp.siteCount),
      siteConstruction: new Float32Array(sp.siteCount),
      siteInvasion: new Float32Array(sp.siteCount),
      sitePlague: new Float32Array(sp.siteCount),
      siteProsperity: new Float32Array(sp.siteCount),
      siteCause,
      causeTable: [],
      causeLookup: new Map<string, number>(),
    }
  }

  private buildBaselineState(branch: RealityBranch, year: number): RealityYearState {
    const sp = this.spatial
    const basePop = Math.max(500, Math.round(populationAt(this.timeline, year)))
    const prevPop = Math.max(500, Math.round(populationAt(this.timeline, year - 1)))
    const naturalDeaths = Math.round(basePop * 0.036)
    const births = Math.max(0, Math.round(basePop * 0.036 + (basePop - prevPop)))

    const condition = new Uint8Array(sp.lotCount)
    const integrity = new Float32Array(sp.lotCount).fill(1)
    const occupancy = new Float32Array(sp.lotCount).fill(0.92)
    const causeIndex = new Int16Array(sp.lotCount).fill(-1)

    let standingLots = 0
    let activeShops = 0
    const distLotStanding = new Int32Array(sp.districts.length)
    const distFloorSum = new Float64Array(sp.districts.length)
    let totalFloors = 0

    for (let i = 0; i < sp.lotCount; i++) {
      if (year < sp.lotFrom[i] || year >= sp.lotTo[i]) continue
      standingLots++
      if (sp.lotIsShop[i]) activeShops++
      const d = sp.lotDistrict[i]
      if (d >= 0 && d < sp.districts.length) {
        distLotStanding[d]++
        distFloorSum[d] += sp.lotFloors[i]
      }
      totalFloors += sp.lotFloors[i]
    }

    const buildingCounts = emptyConditionCounts()
    buildingCounts.intact = standingLots
    const buildingShares = emptyConditionCounts()
    buildingShares.intact = standingLots > 0 ? 1 : 0

    const siteStates = new Map<string, SiteRealityState>()
    const siteCounts = emptyConditionCounts()
    for (let s = 0; s < sp.siteCount; s++) {
      const st = this.city.sites[s]
      if (year < st.from || year >= st.to) continue
      const cond: BuildingCondition =
        year < st.built
          ? 'under_construction'
          : st.ruin !== undefined && year >= st.ruin
            ? 'ruined'
            : 'intact'
      siteCounts[cond]++
      siteStates.set(st.id, {
        siteId: st.id,
        siteIndex: s,
        name: st.name,
        type: st.type,
        condition: cond,
        integrity: cond === 'ruined' ? 0.3 : 1,
        fireIntensity: 0,
        scorch: 0,
        disrepair: cond === 'ruined' ? 0.7 : 0,
        constructionProgress: cond === 'under_construction'
          ? clamp((year - st.from) / Math.max(1, st.built - st.from), 0.1, 0.95)
          : 1,
        invasionIntensity: 0,
        plagueIntensity: 0,
        prosperity: 0,
        changedSinceBaseline: false,
      })
    }

    const districts: DistrictRealityMetrics[] = sp.districts
      .filter(dm => distLotStanding[dm.index] > 0)
      .map(dm => {
        const share = totalFloors > 0 ? distFloorSum[dm.index] / totalFloors : 0
        const dPop = Math.round(basePop * share)
        return {
          districtIndex: dm.index,
          districtId: dm.id,
          name: dm.name,
          use: dm.use,
          center: [dm.cx, dm.cz],
          standingLots: distLotStanding[dm.index],
          population: dPop,
          baselinePopulation: dPop,
          births: Math.round(births * share),
          deaths: Math.round(naturalDeaths * share),
          excessDeaths: 0,
          infectedShare: 0,
          recoveredShare: 0,
          activeFireShare: 0,
          invadedShare: 0,
          disrepairMean: 0,
          constructionShare: 0,
          ruinedShare: 0,
          flourishingShare: 0,
          quarantinedShare: 0,
          wealthIndex: dm.wealth,
          unrestIndex: 0.06,
        }
      })

    const lotBuffers: LotRealityBuffers = {
      count: sp.lotCount,
      condition,
      integrity,
      fireIntensity: new Float32Array(sp.lotCount),
      scorch: new Float32Array(sp.lotCount),
      disrepair: new Float32Array(sp.lotCount),
      constructionProgress: new Float32Array(sp.lotCount),
      invasionIntensity: new Float32Array(sp.lotCount),
      plagueIntensity: new Float32Array(sp.lotCount),
      prosperity: new Float32Array(sp.lotCount),
      occupancy,
      causeIndex,
      causeTable: [],
    }

    const metrics: RealityYearMetrics = {
      branchId: branch.id,
      branchName: branch.name,
      year,
      isBaseline: true,
      population: basePop,
      baselinePopulation: basePop,
      populationRatio: 1,
      births,
      deaths: naturalDeaths,
      naturalDeaths,
      plagueDeaths: 0,
      warDeaths: 0,
      fireDeaths: 0,
      famineDeaths: 0,
      disasterDeaths: 0,
      excessDeaths: 0,
      cumulativeExcessDeaths: 0,
      netMigration: 0,
      crudeBirthRatePer1000: Number(((births / Math.max(1, basePop)) * 1000).toFixed(1)),
      crudeDeathRatePer1000: Number(((naturalDeaths / Math.max(1, basePop)) * 1000).toFixed(1)),
      lifeExpectancy: 27.5,
      susceptibleShare: 1,
      infectedShare: 0,
      recoveredShare: 0,
      effectiveR: 0,
      treasuryMode: 'finite',
      treasuryReserve: 100,
      cumulativeFiscalSpend: 0,
      gdpIndex: 1,
      realWageIndex: 1,
      priceIndex: 1,
      wealthMultiplier: 1,
      supplyThroughput: 1,
      foodSecurity: 0.94,
      stockoutPressure: 0,
      activeShops,
      shutteredShops: 0,
      giniIndex: 0.44,
      standingLots,
      buildingCounts,
      buildingShares,
      siteCounts,
      averageIntegrity: 1,
      averageDisrepair: 0,
      invasionControl: 0,
      unrestIndex: 0.06,
      infrastructureHealth: 0.94,
      outdoorMobilityMult: 1,
      smokeHaze: 0,
      plaguePallor: 0,
      prosperityGlow: 0,
      fireGlow: 0,
      districts,
      activeInterventions: [],
    }

    return {
      branch: cloneBranch(branch),
      year,
      isBaseline: true,
      metrics,
      lotBuffers,
      siteStates,
      invasionFronts: [],
      crowdMod: {
        populationRatio: 1,
        outdoorMobilityMult: 1,
        stance: 'normal',
        hazardZones: [],
        economy: {
          branchId: branch.id,
          branchName: branch.name,
          priceMultiplier: 1,
          wageMultiplier: 1,
          wealthMultiplier: 1,
          supplyMultiplier: 1,
          stockoutBias: 0,
          treasuryMode: 'finite',
          shutteredLots: new Set<number>(),
          goodPriceMultipliers: {},
        },
      },
      atmosphereMod: {
        smokeHaze: 0,
        plaguePallor: 0,
        prosperityGlow: 0,
        fireGlow: 0,
        windBearingRad: (55 * Math.PI) / 180,
      },
      getLotState: makeLotGetter(lotBuffers),
      getSiteState: (siteId: string) => siteStates.get(siteId) ?? null,
    }
  }

  private resolveTargetOrigin(
    iv: RealityIntervention,
    year: number,
  ): { x: number; z: number; radiusM: number; gate?: GateAnchor; districtSet?: Set<number>; riverbankMaxDist?: number } {
    const sp = this.spatial
    const target: SpatialTarget = iv.target ?? { scope: 'city' }

    if (target.scope === 'point') {
      return { x: target.x, z: target.z, radiusM: Math.max(80, target.radiusM) }
    }
    if (target.scope === 'latlng') {
      const [x, z] = toLocal(this.frame, [target.lat, target.lng])
      return { x, z, radiusM: Math.max(80, target.radiusM) }
    }
    if (target.scope === 'district') {
      const set = new Set<number>()
      let sx = 0
      let sz = 0
      let cnt = 0
      for (const dm of sp.districts) {
        const hit = target.districtIds.some(
          q =>
            dm.id.toLowerCase() === q.toLowerCase() ||
            dm.name.toLowerCase().includes(q.toLowerCase()),
        )
        if (hit) {
          set.add(dm.index)
          sx += dm.cx
          sz += dm.cz
          cnt++
        }
      }
      return { x: cnt ? sx / cnt : 0, z: cnt ? sz / cnt : 0, radiusM: 500, districtSet: set }
    }
    if (target.scope === 'gate') {
      const standingGates = sp.gates.filter(g => year >= g.from && year < g.to)
      const pool = standingGates.length ? standingGates : sp.gates
      let chosen = pool[0]
      if (target.gateName) {
        const q = target.gateName.toLowerCase()
        const exact = pool.find(g => g.name.toLowerCase().includes(q))
        if (exact) chosen = exact
      } else if (target.bearingDeg !== undefined) {
        const want = ((target.bearingDeg % 360) + 360) % 360
        let bestErr = Infinity
        for (const g of pool) {
          const raw = Math.abs(g.bearingDeg - want)
          const err = Math.min(raw, 360 - raw)
          if (err < bestErr) {
            bestErr = err
            chosen = g
          }
        }
      } else {
        // Outermost standing gate
        let bestR = -1
        for (const g of pool) {
          const r = Math.hypot(g.x, g.z)
          if (r > bestR) {
            bestR = r
            chosen = g
          }
        }
      }
      return {
        x: chosen.x,
        z: chosen.z,
        radiusM: Math.max(180, target.radiusM ?? 340),
        gate: chosen,
      }
    }
    if (target.scope === 'riverbank') {
      return { x: 0, z: 0, radiusM: target.maxDistM ?? 260, riverbankMaxDist: target.maxDistM ?? 260 }
    }
    if (iv.kind === 'fire' && !iv.target) {
      // Automatically ignite in the densest high-fuel urban quarter (e.g. Subura in Rome)
      let best = sp.districts[0]
      let bestScore = -1
      for (const dm of sp.districts) {
        if (dm.lotIndices.length < 15) continue
        const score = dm.densityFactor * (1.25 - dm.wealth * 0.45) * Math.sqrt(dm.lotIndices.length)
        if (score > bestScore) {
          bestScore = score
          best = dm
        }
      }
      return {
        x: best ? best.cx : 0,
        z: best ? best.cz : 0,
        radiusM: clamp(sp.extent * 0.24, 320, 560),
      }
    }
    return { x: 0, z: 0, radiusM: sp.extent }
  }

  private spatialExposureAt(
    x: number,
    z: number,
    dIdx: number,
    nearRiver: number,
    iv: RealityIntervention,
    origin: ReturnType<RealityEngine['resolveTargetOrigin']>,
    elapsedYears: number,
  ): number {
    const target = iv.target ?? { scope: 'city' }
    if (iv.kind === 'fire' && !iv.target) {
      const windDeg = iv.params?.windBearingDeg ?? 55
      const windRad = (windDeg * Math.PI) / 180
      const wx = Math.sin(windRad)
      const wz = -Math.cos(windRad)
      const spread = iv.params?.spreadRate ?? 1.2
      const rx = origin.radiusM * (0.75 + elapsedYears * 0.45 * spread)
      const dx = x - origin.x
      const dz = z - origin.z
      const along = dx * wx + dz * wz
      const across = -dx * wz + dz * wx
      const downwindBias = along > 0 ? 1.55 : 0.72
      const effDist = Math.hypot(along / downwindBias, across)
      return clamp(1 - effDist / Math.max(100, rx), 0, 1)
    }
    if (target.scope === 'city') return 1.0
    if (target.scope === 'district') {
      if (origin.districtSet?.has(dIdx)) return 1.0
      return 0.08
    }
    if (target.scope === 'riverbank') {
      const scale = clamp(260 / Math.max(80, origin.riverbankMaxDist ?? 260), 0.4, 2.0)
      return clamp(nearRiver * scale, 0, 1)
    }
    if (iv.kind === 'invasion' && target.scope === 'gate') {
      const advance = iv.params?.advanceMetersPerYear ?? 450
      const defense = clamp(iv.params?.garrisonDefense ?? 0.32, 0, 0.9)
      const reach = origin.radiusM + elapsedYears * advance * (1 - defense * 0.52)
      const d = Math.hypot(x - origin.x, z - origin.z)
      if (d > reach * 1.18) return 0
      return clamp(1.12 - (d / Math.max(120, reach)) * 0.85, 0, 1)
    }
    if (iv.kind === 'fire') {
      const windDeg = iv.params?.windBearingDeg ?? 55
      const windRad = (windDeg * Math.PI) / 180
      const wx = Math.sin(windRad)
      const wz = -Math.cos(windRad)
      const spread = iv.params?.spreadRate ?? 1.2
      const rx = origin.radiusM * (0.75 + elapsedYears * 0.45 * spread)
      const dx = x - origin.x
      const dz = z - origin.z
      const along = dx * wx + dz * wz
      const across = -dx * wz + dz * wx
      // Elliptical downwind elongation
      const downwindBias = along > 0 ? 1.55 : 0.72
      const effDist = Math.hypot(along / downwindBias, across)
      return clamp(1 - effDist / Math.max(100, rx), 0, 1)
    }
    const d = Math.hypot(x - origin.x, z - origin.z)
    return clamp(1 - d / Math.max(80, origin.radiusM), 0, 1)
  }

  private stepYear(
    run: SimRunState,
    branch: RealityBranch,
    lineage: RealityBranch[],
    interventions: RealityIntervention[],
    year: number,
  ): RealityYearState {
    run.year = year
    const sp = this.spatial
    const dCount = sp.districts.length
    const basePop = Math.max(500, Math.round(populationAt(this.timeline, year)))
    const prevBasePop = Math.max(500, Math.round(populationAt(this.timeline, year - 1)))
    const baseGrowthRate = clamp((basePop - prevBasePop) / Math.max(1, prevBasePop), -0.15, 0.15)

    // 1. Resolve all active interventions in `year`
    const activeIvs: {
      iv: RealityIntervention
      elapsed: number
      origin: ReturnType<RealityEngine['resolveTargetOrigin']>
      causeId: number
    }[] = []

    let treasuryInfinite = false
    let fiscalWealthMult = 1.0
    let fiscalInflationMode: 'real_abundance' | 'supply_constrained' = 'real_abundance'
    let buildingSubsidy = 0
    let doleMult = 1.0
    let policyBirthMult = 1.0
    let policyMortMult = 1.0
    let policyMigration = 0
    let policyMaintenance = 1.0
    let policyTradeOpenness = 1.0
    let policySanitation = 0
    let policyTax = 0
    let policySecurity = 0
    let activeWindDeg = 55

    let invasionBlockade = 0
    let famineHarborCut = 0
    let famineGateCut = 0
    let famineAqueductCut = 0
    let faminePriceShock = 1.0
    let maxPlagueQuarantine = 0
    let maxPlagueSanitation = 0
    let maxPlagueIntensity = 0
    let plagueR0 = 0
    let plagueCfr = 0
    let activeUnrestPush = 0
    let activeRebuildSpeed = 0.22
    let activeRepairRate = 0.08
    let activeNewBuildRate = 0.0
    let activeMigrationPull = 0

    const invasionFronts: InvasionFrontAnchor[] = []

    for (const iv of interventions) {
      const elapsed = year - iv.startYear
      if (elapsed < 0) continue
      const isPermanent = iv.durationYears === undefined || !Number.isFinite(iv.durationYears)
      const active = isPermanent || elapsed < iv.durationYears!
      if (!active) {
        // Post-invasion occupation persists if `occupyingForce` was enabled
        if (iv.kind === 'invasion' && iv.params?.occupyingForce && elapsed < (iv.durationYears ?? 4) + 12) {
          const origin = this.resolveTargetOrigin(iv, year)
          const decay = clamp(1 - (elapsed - (iv.durationYears ?? 4)) / 14, 0.25, 0.85)
          invasionFronts.push({
            x: origin.x * 0.45,
            z: origin.z * 0.45,
            originX: origin.x,
            originZ: origin.z,
            frontRadiusM: origin.radiusM + (iv.durationYears ?? 4) * (iv.params?.advanceMetersPerYear ?? 450) * 0.65,
            intensity: iv.intensity * decay * 0.55,
            label: `${iv.label} (Occupation)`,
          })
        }
        continue
      }

      const origin = this.resolveTargetOrigin(iv, year)
      const causeId = internCause(run, iv.label)
      activeIvs.push({ iv, elapsed, origin, causeId })

      const k = clamp(iv.intensity, 0, 2.5)
      const p = iv.params ?? {}

      switch (iv.kind) {
        case 'infinite_money': {
          if ((p.treasuryMode ?? 'infinite') === 'infinite') treasuryInfinite = true
          fiscalWealthMult = Math.max(fiscalWealthMult, (p.wealthMultiplier ?? 8.0) * clamp(k, 0.5, 2.0))
          if (p.inflationMode === 'supply_constrained') fiscalInflationMode = 'supply_constrained'
          buildingSubsidy += (p.buildingSubsidy ?? 2.0) * k
          doleMult = Math.max(doleMult, p.doleMultiplier ?? 2.4)
          activeRepairRate = Math.max(activeRepairRate, (p.repairRate ?? 0.55) * clamp(k, 0.4, 1.5))
          activeNewBuildRate = Math.max(activeNewBuildRate, (p.newBuildRate ?? 0.30) * clamp(k, 0.4, 1.5))
          activeRebuildSpeed = Math.max(activeRebuildSpeed, 0.85)
          activeMigrationPull += (p.migrationPull ?? 0.08) * clamp(k, 0.4, 1.5)
          policyMaintenance += 1.6 * k
          break
        }
        case 'construction_boom': {
          buildingSubsidy += (p.buildingSubsidy ?? 1.4) * k
          activeRepairRate = Math.max(activeRepairRate, (p.repairRate ?? 0.48) * clamp(k, 0.4, 1.5))
          activeNewBuildRate = Math.max(activeNewBuildRate, (p.newBuildRate ?? 0.24) * clamp(k, 0.4, 1.5))
          activeRebuildSpeed = Math.max(activeRebuildSpeed, 0.72)
          activeMigrationPull += (p.migrationPull ?? 0.045) * k
          policyMaintenance += 0.9 * k
          break
        }
        case 'invasion': {
          invasionBlockade = Math.max(invasionBlockade, (p.siegeBlockade ?? 0.7) * k)
          activeUnrestPush += 0.35 * k
          const adv = p.advanceMetersPerYear ?? 450
          const def = clamp(p.garrisonDefense ?? 0.32, 0, 0.9)
          const frontR = origin.radiusM + (elapsed + 0.5) * adv * (1 - def * 0.52)
          const inward = clamp(frontR / Math.max(250, Math.hypot(origin.x, origin.z) + 1), 0.12, 0.95)
          invasionFronts.push({
            x: origin.x * (1 - inward * 0.65),
            z: origin.z * (1 - inward * 0.65),
            originX: origin.x,
            originZ: origin.z,
            frontRadiusM: frontR,
            intensity: k,
            label: iv.label,
          })
          break
        }
        case 'plague': {
          maxPlagueIntensity = Math.max(maxPlagueIntensity, k)
          plagueR0 = Math.max(plagueR0, (p.r0 ?? 3.0) * (0.75 + 0.35 * k))
          plagueCfr = Math.max(plagueCfr, clamp((p.caseFatalityRate ?? 0.34) * (0.7 + 0.35 * k), 0.05, 0.75))
          maxPlagueQuarantine = Math.max(maxPlagueQuarantine, clamp((p.quarantineStrength ?? 0.45) * k, 0, 0.95))
          maxPlagueSanitation = Math.max(maxPlagueSanitation, clamp(p.sanitationMitigation ?? 0.12, 0, 0.85))
          break
        }
        case 'fire': {
          activeWindDeg = p.windBearingDeg ?? activeWindDeg
          activeRebuildSpeed = Math.max(activeRebuildSpeed, p.rebuildSpeed ?? 0.5)
          activeUnrestPush += 0.22 * k
          break
        }
        case 'famine': {
          famineHarborCut = Math.max(famineHarborCut, clamp((p.harborCutoff ?? 0.78) * k, 0, 0.98))
          famineGateCut = Math.max(famineGateCut, clamp((p.gateCutoff ?? 0.6) * k, 0, 0.98))
          famineAqueductCut = Math.max(famineAqueductCut, clamp((p.aqueductCut ?? 0.8) * k, 0, 0.98))
          faminePriceShock = Math.max(faminePriceShock, 1 + ((p.priceShock ?? 2.4) - 1) * k)
          activeUnrestPush += 0.32 * k
          break
        }
        case 'unrest': {
          activeUnrestPush += 0.55 * k
          break
        }
        case 'earthquake':
        case 'flood': {
          activeRebuildSpeed = Math.max(activeRebuildSpeed, p.rebuildSpeed ?? 0.42)
          activeUnrestPush += 0.18 * k
          break
        }
        case 'policy': {
          if (p.birthRateMult !== undefined) policyBirthMult *= p.birthRateMult
          if (p.mortalityRateMult !== undefined) policyMortMult *= p.mortalityRateMult
          if (p.migrationRate !== undefined) policyMigration += p.migrationRate
          if (p.maintenanceRate !== undefined) policyMaintenance *= p.maintenanceRate
          if (p.tradeOpenness !== undefined) policyTradeOpenness *= p.tradeOpenness
          if (p.sanitationIndex !== undefined) policySanitation += p.sanitationIndex
          if (p.taxRate !== undefined) policyTax += p.taxRate
          if (p.securityIndex !== undefined) policySecurity += p.securityIndex
          if (p.treasuryMode === 'infinite') treasuryInfinite = true
          if (p.wealthMultiplier !== undefined) fiscalWealthMult *= p.wealthMultiplier
          if (p.buildingSubsidy !== undefined) buildingSubsidy += p.buildingSubsidy
          if (p.doleMultiplier !== undefined) doleMult *= p.doleMultiplier
          break
        }
      }
    }

    // 2. Spatial District SEIR Epidemic Diffusion (4 seasonal sub-steps/year for realistic wave shape)
    const distNewPlagueDeathRate = new Float32Array(dCount)
    let cityEffectiveR = 0

    if (maxPlagueIntensity > 0 || run.distI.some(v => v > 0.002)) {
      const plagueIvs = activeIvs.filter(a => a.iv.kind === 'plague')
      // Seed epidemic in year 0 of any plague shock (or resurgence)
      for (const pIv of plagueIvs) {
        const resurgence = pIv.iv.params?.waveResurgence ?? 0.2
        if (pIv.elapsed === 0) {
          let seededAny = false
          for (let d = 0; d < dCount; d++) {
            const dm = sp.districts[d]
            const exp = this.spatialExposureAt(dm.cx, dm.cz, d, dm.isHarbor ? 1 : 0, pIv.iv, pIv.origin, 0)
            const isEpicenter =
              pIv.iv.target && pIv.iv.target.scope !== 'city'
                ? exp > 0.35
                : dm.isHarbor || dm.isPoor
            if (isEpicenter) {
              const seedInf = clamp(0.14 * pIv.iv.intensity * Math.max(0.4, exp), 0.03, 0.32)
              const take = Math.min(run.distS[d], seedInf)
              run.distS[d] -= take
              run.distI[d] += take
              seededAny = true
            }
          }
          if (!seededAny && dCount > 0) {
            run.distS[0] = Math.max(0, run.distS[0] - 0.16)
            run.distI[0] += 0.16
          }
        } else if (pIv.elapsed >= 3 && resurgence > 0.05) {
          // Partial waning immunity allows a realistic second echo wave
          for (let d = 0; d < dCount; d++) {
            const wane = run.distR[d] * resurgence * 0.22
            run.distR[d] -= wane
            run.distS[d] += wane
            if (run.distI[d] < 0.02 && run.distS[d] > 0.25) {
              const spark = 0.025 * pIv.iv.intensity
              run.distS[d] -= spark
              run.distI[d] += spark
            }
          }
        }
      }

      const activePlague = plagueIvs.length > 0
      const baseR0 = activePlague ? Math.max(1.5, plagueR0) : 0.75
      const sanitationMod = clamp(1 - maxPlagueSanitation - policySanitation * 0.35 - (run.infrastructureHealth - 0.8) * 0.25, 0.35, 1.45)
      const quarantineMod = clamp(1 - maxPlagueQuarantine * 0.42, 0.38, 1.0)
      // Quarterly sub-step epidemic time constants calibrated for multi-year urban waves (2-5 yr arc)
      const gammaStep = 0.22
      const cfr = activePlague ? plagueCfr : 0.22

      let rWeightedSum = 0
      let rPopWeight = 0
      const nextS = new Float32Array(dCount)
      const nextI = new Float32Array(dCount)
      const nextR = new Float32Array(dCount)

      for (let sub = 0; sub < 4; sub++) {
        for (let d = 0; d < dCount; d++) {
          const dm = sp.districts[d]
          // Spatial force of infection from own district + distance-decayed neighbors
          let extForce = 0
          for (let o = 0; o < dCount; o++) {
            if (o === d || run.distI[o] <= 0.001) continue
            const distM = sp.districtDistMatrix[d * dCount + o]
            extForce += run.distI[o] * Math.exp(-distM / 900) * 0.28
          }
          const crowding = clamp(0.74 + dm.densityFactor * 0.38 + (1 - dm.wealth) * 0.32, 0.62, 1.85)
          const rLocal = baseR0 * crowding * sanitationMod * quarantineMod
          const betaStep = rLocal * gammaStep * 0.92
          const newlyInf = Math.min(run.distS[d], betaStep * run.distS[d] * clamp(run.distI[d] + extForce, 0, 1))
          const removed = run.distI[d] * gammaStep
          nextS[d] = clamp(run.distS[d] - newlyInf, 0, 1)
          nextI[d] = clamp(run.distI[d] + newlyInf - removed, 0, 1)
          nextR[d] = clamp(run.distR[d] + removed * (1 - cfr), 0, 1)
          distNewPlagueDeathRate[d] += removed * cfr
          if (sub === 1) {
            const pw = Math.max(1, run.distPop[d])
            rWeightedSum += rLocal * run.distS[d] * pw
            rPopWeight += pw
          }
        }
        run.distS.set(nextS)
        run.distI.set(nextI)
        run.distR.set(nextR)
      }
      cityEffectiveR = rPopWeight > 0 ? rWeightedSum / rPopWeight : 0
    } else {
      // Natural slow immunity fade over decades when no epidemic is present
      for (let d = 0; d < dCount; d++) {
        const fade = run.distR[d] * 0.06
        run.distR[d] -= fade
        run.distS[d] = clamp(run.distS[d] + fade, 0, 1)
      }
    }

    // 3. Macro Economic, Treasury, Supply & Unrest Coupling
    const prevPopRatio = clamp(run.population / Math.max(1, basePop), 0.05, 3.0)
    const supplyCut = clamp(
      Math.max(invasionBlockade * 0.78, famineHarborCut * 0.58 + famineGateCut * 0.42) + maxPlagueQuarantine * 0.22,
      0,
      0.92,
    )
    const abundanceBoost =
      treasuryInfinite && fiscalInflationMode === 'real_abundance'
        ? 0.42
        : buildingSubsidy > 0.5
          ? 0.14
          : 0
    const supplyThroughput = clamp((1 - supplyCut + abundanceBoost) * policyTradeOpenness, 0.08, 2.2)

    const foodSecurity = clamp(
      supplyThroughput * (0.82 + 0.16 * clamp(doleMult, 0.5, 2.5)) - famineAqueductCut * 0.25,
      0.08,
      1.0,
    )

    // Nominal Price Index: scarcity raises prices; supply-constrained infinite money triggers hyperinflation!
    const scarcityPrice = clamp(1 + (1 - supplyThroughput) * 1.9 + Math.max(0, 0.82 - foodSecurity) * 1.6, 0.75, 5.5) * faminePriceShock
    const monetaryInflation =
      treasuryInfinite && fiscalInflationMode === 'supply_constrained'
        ? 1.0 + Math.min(8.5, 1.45 * fiscalWealthMult * 0.28 * (1 + run.cumulativeFiscalSpend * 0.008))
        : treasuryInfinite
          ? 1.06
          : 1.0
    const priceIndex = clamp(scarcityPrice * monetaryInflation, 0.72, 14.0)

    // Labor scarcity raises real wages after plagues/wars (classic historical urban finding),
    // while real-abundance boom raises real wages and supply-constrained hyperinflation erodes them
    const laborScarcityBoost = prevPopRatio < 0.96 ? clamp((1 - prevPopRatio) * 0.75, 0, 0.55) : 0
    const boomWageBoost = treasuryInfinite && fiscalInflationMode === 'real_abundance' ? 0.34 : buildingSubsidy * 0.09
    const inflationWageDrag =
      treasuryInfinite && fiscalInflationMode === 'supply_constrained'
        ? clamp(1 / Math.sqrt(monetaryInflation), 0.42, 1.0)
        : 1.0
    const realWageIndex = clamp((1 + laborScarcityBoost + boomWageBoost) * inflationWageDrag * (0.72 + 0.28 * supplyThroughput), 0.45, 2.4)

    // Treasury reserve & fiscal maintenance capacity
    const fiscalCapacity = treasuryInfinite
      ? 3.0
      : clamp((run.treasuryReserve / 100) * policyMaintenance + buildingSubsidy * 0.65, 0.12, 2.4)
    if (treasuryInfinite) {
      run.treasuryReserve = Infinity
      run.cumulativeFiscalSpend += 45 + buildingSubsidy * 35
    } else {
      const taxIncome = 18 * prevPopRatio * (1 + policyTax * 0.45) * clamp(supplyThroughput, 0.3, 1.5)
      const crisisDrain =
        activeIvs.filter(a => a.iv.kind === 'invasion' || a.iv.kind === 'fire' || a.iv.kind === 'plague').length * 14 +
        buildingSubsidy * 12
      run.treasuryReserve = clamp(run.treasuryReserve + taxIncome - 16 - crisisDrain, 5, 400)
      if (buildingSubsidy > 0) run.cumulativeFiscalSpend += buildingSubsidy * 18
    }

    // Unrest responds to hunger, invasion, riots, tax burden, dampened by dole, security & prosperity
    const targetUnrest = clamp(
      0.06 +
        activeUnrestPush +
        Math.max(0, 0.78 - foodSecurity) * 0.75 +
        Math.max(0, policyTax) * 0.25 -
        policySecurity * 0.25 -
        (doleMult - 1) * 0.14 -
        (treasuryInfinite && fiscalInflationMode === 'real_abundance' ? 0.12 : 0),
      0.02,
      1.0,
    )
    run.unrestIndex = clamp(run.unrestIndex * 0.42 + targetUnrest * 0.58, 0.02, 1.0)

    // 4. Per-Lot Spatial Dynamics (burning, invaded, quarantined, disrepair, ruined, under_construction, flourishing)
    const buildingCounts = emptyConditionCounts()
    const shutteredLots = new Set<number>()
    const distLotStanding = new Int32Array(dCount)
    const distFireLots = new Int32Array(dCount)
    const distInvadedLots = new Int32Array(dCount)
    const distRuinedLots = new Int32Array(dCount)
    const distConstructionLots = new Int32Array(dCount)
    const distFlourishingLots = new Int32Array(dCount)
    const distQuarantinedLots = new Int32Array(dCount)
    const distDisrepairSum = new Float64Array(dCount)
    const distIntegritySum = new Float64Array(dCount)

    let standingLots = 0
    let activeShops = 0
    let shutteredShops = 0
    let sumIntegrity = 0
    let sumDisrepair = 0
    let sumInvasion = 0
    let sumFire = 0
    let sumProsperity = 0

    // Hazard clusters for crowd avoidance
    const fireCentroidX = new Float64Array(dCount)
    const fireCentroidZ = new Float64Array(dCount)

    // Causal consistency: for any year before a child's forkYear, use the governing ancestor's seed
    // so pre-fork history is bit-for-bit identical between parent and child branches!
    let governingSeed = branch.seed
    for (let k = lineage.length - 1; k >= 0; k--) {
      if (lineage[k].parentId === null || lineage[k].forkYear <= year) {
        governingSeed = lineage[k].seed
        break
      }
    }
    const branchYearSeed = hashU32(governingSeed, year * 131 + 17)

    for (let i = 0; i < sp.lotCount; i++) {
      if (year < sp.lotFrom[i] || year >= sp.lotTo[i]) continue
      standingLots++

      const x = sp.lotX[i]
      const z = sp.lotZ[i]
      const dIdx = sp.lotDistrict[i]
      const nearRiver = sp.lotNearRiver[i]
      const floors = sp.lotFloors[i]
      const fuel = sp.lotFuel[i]
      const r1 = hashUnit(branchYearSeed, i * 19 + 3)
      const r2 = hashUnit(branchYearSeed, i * 37 + 11)
      const r3 = hashUnit(branchYearSeed, i * 53 + 29)

      let integrity = run.lotIntegrity[i]
      let fire = run.lotFire[i]
      let scorch = run.lotScorch[i]
      let disrepair = run.lotDisrepair[i]
      let construction = run.lotConstruction[i]
      let invasion = run.lotInvasion[i]
      let plague = run.lotPlague[i]
      let prosperity = run.lotProsperity[i]
      let occupancy = run.lotOccupancy[i]
      let causeId = run.lotCause[i]

      // 4A. Natural carry-over & decay from previous year
      // Active fires burn out over 1 year into scorched damage/ruin unless re-fed by an ongoing conflagration/arson
      if (fire > 0.05) {
        const burnDmg = fire * (0.48 + 0.22 * r1)
        integrity = clamp(integrity - burnDmg, 0.08, 1)
        scorch = clamp(Math.max(scorch, fire * 0.92), 0, 1)
        disrepair = clamp(disrepair + fire * 0.35, 0, 1)
        fire *= 0.14
      } else {
        fire = 0
      }

      // Invasion presence decays slowly if invaders withdrew, stays elevated if occupying force
      const hasOccupying = interventions.some(
        iv => iv.kind === 'invasion' && iv.params?.occupyingForce && year >= iv.startYear && year < iv.startYear + (iv.durationYears ?? 4) + 12,
      )
      invasion *= hasOccupying ? 0.84 : 0.42
      if (invasion < 0.04) invasion = 0

      // Plague quarantine intensity tracks current district infection wave
      const dInf = dIdx >= 0 && dIdx < dCount ? run.distI[dIdx] : 0
      const dRec = dIdx >= 0 && dIdx < dCount ? run.distR[dIdx] : 0
      if (dInf > 0.015) {
        const lotSus = 0.55 + r2 * 0.9
        const targetPlague = clamp(dInf * (2.6 + maxPlagueQuarantine * 1.4) * lotSus, 0, 1)
        plague = Math.max(plague * 0.55, targetPlague)
        if (targetPlague > 0.32) {
          const pIv = activeIvs.find(a => a.iv.kind === 'plague')
          if (pIv) causeId = pIv.causeId
        }
      } else {
        plague *= 0.32
        if (plague < 0.04) plague = 0
      }

      // 4B. Apply active spatial interventions to this lot
      for (let aIdx = 0; aIdx < activeIvs.length; aIdx++) {
        const { iv, elapsed, origin, causeId: ivCause } = activeIvs[aIdx]
        const exp = this.spatialExposureAt(x, z, dIdx, nearRiver, iv, origin, elapsed)
        if (exp <= 0.02) continue
        const strength = iv.intensity * exp
        const p = iv.params ?? {}

        switch (iv.kind) {
          case 'invasion': {
            const loot = p.lootingRate ?? 0.55
            const arson = p.arsonRate ?? 0.42
            const invHit = clamp(strength * (0.72 + 0.55 * r1), 0, 1)
            if (invHit > 0.22) {
              invasion = Math.max(invasion, invHit)
              prosperity *= 0.25
              occupancy = Math.max(0.15, occupancy - invHit * 0.38)
              disrepair = clamp(disrepair + invHit * loot * 0.42, 0, 1)
              integrity = clamp(integrity - invHit * loot * 0.28, 0.12, 1)
              causeId = ivCause
              // Arson along the advancing battlefront sets buildings visibly ablaze!
              const arsonProb = clamp(arson * invHit * fuel * 0.62, 0, 0.85)
              if (r2 < arsonProb) {
                fire = Math.max(fire, clamp(0.45 + 0.55 * invHit * r3, 0, 1))
                scorch = Math.max(scorch, fire * 0.72)
              }
            }
            break
          }
          case 'fire': {
            const fuelSens = p.fuelSensitivity ?? 1.25
            const igniteChance = clamp(strength * fuel * fuelSens * 0.78, 0, 0.96)
            if (r1 < igniteChance && scorch < 0.75) {
              const fVal = clamp(0.42 + strength * (0.48 + 0.3 * r2), 0, 1)
              fire = Math.max(fire, fVal)
              scorch = Math.max(scorch, fVal * 0.8)
              prosperity *= 0.2
              causeId = ivCause
            } else if (strength > 0.3) {
              scorch = Math.max(scorch, strength * 0.35)
            }
            break
          }
          case 'unrest': {
            const arson = p.arsonRate ?? 0.24
            const loot = p.lootingRate ?? 0.4
            const dm = dIdx >= 0 && dIdx < dCount ? sp.districts[dIdx] : null
            const riotBias = dm && (dm.isPoor || dm.isCivic) ? 1.35 : 0.75
            if (r1 < strength * loot * riotBias * 0.45) {
              disrepair = clamp(disrepair + 0.28 * strength, 0, 1)
              integrity = clamp(integrity - 0.14 * strength, 0.25, 1)
              prosperity *= 0.5
              causeId = ivCause
            }
            if (r2 < strength * arson * riotBias * 0.32) {
              fire = Math.max(fire, clamp(0.42 + 0.45 * strength * r3, 0, 1))
              scorch = Math.max(scorch, fire * 0.65)
              causeId = ivCause
            }
            break
          }
          case 'earthquake': {
            if (elapsed === 0) {
              const vuln = (p.structuralVulnerability ?? 1.2) * (0.55 + floors * 0.22)
              const quakeHit = clamp(strength * vuln * (0.35 + 0.85 * r1), 0, 1)
              if (quakeHit > 0.28) {
                integrity = clamp(integrity - quakeHit * 0.72, 0.12, 1)
                disrepair = clamp(disrepair + quakeHit * 0.65, 0, 1)
                causeId = ivCause
              }
            }
            break
          }
          case 'flood': {
            const lowBonus = clamp(1 - (sp.lotHeight[i] - sp.minGroundY) / Math.max(3, p.waterLevelRiseM ?? 6.5), 0, 1)
            const floodHit = clamp(strength * (0.55 + 0.65 * lowBonus), 0, 1)
            if (floodHit > 0.22) {
              integrity = clamp(integrity - floodHit * 0.44, 0.2, 1)
              disrepair = clamp(disrepair + floodHit * 0.68, 0, 1)
              occupancy = Math.max(0.2, occupancy - floodHit * 0.35)
              causeId = ivCause
            }
            break
          }
          case 'famine': {
            const dm = dIdx >= 0 && dIdx < dCount ? sp.districts[dIdx] : null
            const povertyBias = dm ? 1.35 - dm.wealth * 0.65 : 1.0
            if (r1 < strength * povertyBias * 0.35) {
              disrepair = clamp(disrepair + 0.22 * strength * povertyBias, 0, 1)
              occupancy = Math.max(0.3, occupancy - 0.14 * strength)
              prosperity *= 0.5
              causeId = ivCause
            }
            break
          }
          case 'infinite_money':
          case 'construction_boom': {
            // Covered in unified construction/renovation pass below, record causal attribution if triggered
            if (r3 < strength * 0.45 && (disrepair > 0.15 || integrity < 0.85 || prosperity < 0.6)) {
              causeId = ivCause
            }
            break
          }
        }
      }

      // 4C. Coupled Demographic Neglect (depopulation -> vacant lots -> progressive disrepair!)
      const dPopRatio =
        dIdx >= 0 && dIdx < dCount && basePop > 0
          ? clamp(run.population / basePop, 0.12, 2.2)
          : prevPopRatio
      const targetOcc = clamp(dPopRatio * (1 - plague * 0.45 - invasion * 0.4 - fire * 0.9), 0.08, 1.0)
      occupancy = clamp(occupancy * 0.45 + targetOcc * 0.55, 0.08, 1.0)

      if (occupancy < 0.72 && fire < 0.2 && construction <= 0.02) {
        const neglect = (0.72 - occupancy) * (0.48 + 0.32 * r3) * clamp(1.15 - fiscalCapacity * 0.45, 0.15, 1.35)
        disrepair = clamp(disrepair + neglect, 0, 1)
        integrity = clamp(integrity - neglect * 0.24, 0.2, 1)
        if (disrepair > 0.34 && causeId < 0 && dRec + dInf > 0.15) {
          causeId = internCause(run, 'Post-epidemic depopulation & neglect')
        }
      }

      // 4D. Construction, Repair & Prosperity Lifecycle!
      // Ruined / disrepair lots enter `under_construction` when not actively burning or invaded
      const canBuild = fire < 0.2 && invasion < 0.35 && plague < 0.38
      if (canBuild) {
        if (construction > 0.02 && construction < 0.99) {
          // Advance active scaffolding toward completion!
          const stepProg = clamp(0.38 + activeRebuildSpeed * 0.48 + (treasuryInfinite ? 0.22 : 0), 0.25, 0.88)
          construction = clamp(construction + stepProg * (0.78 + 0.4 * r2), 0, 1)
          integrity = clamp(Math.max(integrity, 0.45 + construction * 0.55), 0, 1)
          disrepair = clamp(disrepair * (1 - stepProg * 0.8), 0, 1)
          scorch = clamp(scorch * (1 - stepProg * 0.85), 0, 1)
          if (construction >= 0.99) {
            construction = 0 // Completed!
            integrity = 1.0
            disrepair = 0
            scorch = 0
            if (treasuryInfinite || buildingSubsidy > 0.6) {
              prosperity = clamp(Math.max(prosperity, 0.76 + 0.24 * r1), 0, 1)
            }
          }
        } else if (integrity < 0.75 || disrepair > 0.28 || scorch > 0.3) {
          // Chance to initiate rebuilding / restoration
          const repairProb = clamp(activeRepairRate * fiscalCapacity * (0.65 + 0.55 * r1), 0, 0.92)
          if (r2 < repairProb) {
            construction = clamp(0.18 + 0.28 * r3, 0.12, 0.48)
            disrepair *= 0.65
            scorch *= 0.65
            const boomIv = activeIvs.find(a => a.iv.kind === 'infinite_money' || a.iv.kind === 'construction_boom')
            if (boomIv) causeId = boomIv.causeId
            else if (causeId < 0) causeId = internCause(run, 'Urban reconstruction')
          }
        } else if (activeNewBuildRate > 0.01 && prosperity < 0.65) {
          // Expansion / renovation boom upgrades intact buildings -> under_construction -> flourishing!
          const upgradeProb = clamp(activeNewBuildRate * (0.7 + 0.5 * r1), 0, 0.72)
          if (r2 < upgradeProb) {
            construction = clamp(0.22 + 0.34 * r3, 0.15, 0.58)
            const boomIv = activeIvs.find(a => a.iv.kind === 'infinite_money' || a.iv.kind === 'construction_boom')
            if (boomIv) causeId = boomIv.causeId
          } else if (treasuryInfinite && r3 < 0.52) {
            prosperity = clamp(prosperity + 0.38, 0, 1)
          }
        } else if (treasuryInfinite || buildingSubsidy > 0.8) {
          prosperity = clamp(prosperity + 0.24, 0, 1)
          disrepair = clamp(disrepair * 0.55, 0, 1)
        } else {
          prosperity *= 0.94
        }
      } else {
        // Active fire or combat halts construction
        construction = 0
        prosperity *= 0.4
      }

      const condition = resolveCondition(integrity, fire, disrepair, construction, invasion, plague, prosperity)
      const code = CONDITION_CODE[condition]

      run.lotCondition[i] = code
      run.lotIntegrity[i] = integrity
      run.lotFire[i] = fire
      run.lotScorch[i] = scorch
      run.lotDisrepair[i] = disrepair
      run.lotConstruction[i] = construction
      run.lotInvasion[i] = invasion
      run.lotPlague[i] = plague
      run.lotProsperity[i] = prosperity
      run.lotOccupancy[i] = occupancy
      run.lotCause[i] = causeId

      buildingCounts[condition]++
      sumIntegrity += integrity
      sumDisrepair += disrepair
      sumInvasion += invasion
      sumFire += fire
      sumProsperity += prosperity

      const shopDown =
        condition === 'burning' ||
        condition === 'ruined' ||
        condition === 'quarantined' ||
        (condition === 'invaded' && invasion > 0.55) ||
        (condition === 'disrepair' && disrepair > 0.72)
      if (sp.lotIsShop[i]) {
        if (shopDown) {
          shutteredShops++
          shutteredLots.add(i)
        } else {
          activeShops++
        }
      }

      if (dIdx >= 0 && dIdx < dCount) {
        distLotStanding[dIdx]++
        distDisrepairSum[dIdx] += disrepair
        distIntegritySum[dIdx] += integrity
        if (condition === 'burning') {
          distFireLots[dIdx]++
          fireCentroidX[dIdx] += x
          fireCentroidZ[dIdx] += z
        } else if (condition === 'invaded') distInvadedLots[dIdx]++
        else if (condition === 'ruined') distRuinedLots[dIdx]++
        else if (condition === 'under_construction') distConstructionLots[dIdx]++
        else if (condition === 'flourishing') distFlourishingLots[dIdx]++
        else if (condition === 'quarantined') distQuarantinedLots[dIdx]++
      }
    }

    // 5. Monument / Landmark Structural States
    const siteStates = new Map<string, SiteRealityState>()
    const siteCounts = emptyConditionCounts()
    for (let s = 0; s < sp.siteCount; s++) {
      const st = this.city.sites[s]
      if (year < st.from || year >= st.to) continue
      const dIdx = sp.siteDistrict[s]
      const nearRiver = sp.siteNearRiver[s]
      const r1 = hashUnit(branchYearSeed, 50000 + s * 23)
      const r2 = hashUnit(branchYearSeed, 50000 + s * 41)

      let integrity = run.siteIntegrity[s]
      let fire = run.siteFire[s]
      let scorch = run.siteScorch[s]
      let disrepair = run.siteDisrepair[s]
      let construction = run.siteConstruction[s]
      let invasion = run.siteInvasion[s]
      let plague = run.sitePlague[s]
      let prosperity = run.siteProsperity[s]
      let causeId = run.siteCause[s]

      // Historical baseline ruin/construction floor
      if (year < st.built) {
        construction = clamp((year - st.from) / Math.max(1, st.built - st.from), 0.1, 0.95)
      } else if (st.ruin !== undefined && year >= st.ruin && !treasuryInfinite && buildingSubsidy < 0.8) {
        integrity = Math.min(integrity, 0.32)
        disrepair = Math.max(disrepair, 0.65)
      }

      if (fire > 0.05) {
        integrity = clamp(integrity - fire * 0.35, 0.18, 1)
        scorch = clamp(Math.max(scorch, fire * 0.85), 0, 1)
        disrepair = clamp(disrepair + fire * 0.25, 0, 1)
        fire *= 0.16
      } else {
        fire = 0
      }

      invasion *= 0.6
      if (invasion < 0.05) invasion = 0
      plague = dIdx >= 0 && dIdx < dCount ? clamp(run.distI[dIdx] * 2.2, 0, 1) : 0

      for (const { iv, elapsed, origin, causeId: ivCause } of activeIvs) {
        const exp = this.spatialExposureAt(st.x, st.z, dIdx, nearRiver, iv, origin, elapsed)
        if (exp <= 0.05) continue
        const strength = iv.intensity * exp
        if (iv.kind === 'invasion') {
          invasion = Math.max(invasion, clamp(strength * (0.65 + 0.4 * r1), 0, 1))
          if (r2 < (iv.params?.arsonRate ?? 0.4) * strength * 0.45) {
            fire = Math.max(fire, clamp(0.45 + 0.5 * strength, 0, 1))
            scorch = Math.max(scorch, fire * 0.7)
          }
          integrity = clamp(integrity - strength * 0.18, 0.2, 1)
          causeId = ivCause
        } else if (iv.kind === 'fire') {
          if (r1 < strength * 0.58) {
            fire = Math.max(fire, clamp(0.42 + 0.5 * strength * r2, 0, 1))
            scorch = Math.max(scorch, fire * 0.78)
            causeId = ivCause
          }
        } else if (iv.kind === 'earthquake' && elapsed === 0) {
          const tallness = clamp(st.H / 16, 0.5, 1.8)
          const hit = clamp(strength * tallness * (0.4 + 0.6 * r1), 0, 1)
          if (hit > 0.3) {
            integrity = clamp(integrity - hit * 0.55, 0.22, 1)
            disrepair = clamp(disrepair + hit * 0.55, 0, 1)
            causeId = ivCause
          }
        } else if (iv.kind === 'flood') {
          const floodHit = clamp(strength * nearRiver, 0, 1)
          if (floodHit > 0.28) {
            disrepair = clamp(disrepair + floodHit * 0.5, 0, 1)
            causeId = ivCause
          }
        }
      }

      if (fire < 0.2 && invasion < 0.35) {
        if (construction > 0.02 && construction < 0.99 && year >= st.built) {
          construction = clamp(construction + 0.42 + (treasuryInfinite ? 0.25 : 0), 0, 1)
          if (construction >= 0.99) {
            construction = 0
            integrity = 1
            disrepair = 0
            scorch = 0
            prosperity = Math.max(prosperity, 0.8)
          }
        } else if ((integrity < 0.8 || disrepair > 0.3) && (treasuryInfinite || activeRepairRate > 0.25) && r1 < activeRepairRate * 1.1) {
          construction = 0.35
          const boomIv = activeIvs.find(a => a.iv.kind === 'infinite_money' || a.iv.kind === 'construction_boom')
          if (boomIv) causeId = boomIv.causeId
        } else if (treasuryInfinite || buildingSubsidy > 0.9) {
          prosperity = clamp(prosperity + 0.35, 0, 1)
          disrepair *= 0.5
        }
      }

      const condition = resolveCondition(integrity, fire, disrepair, construction, invasion, plague, prosperity)
      run.siteIntegrity[s] = integrity
      run.siteFire[s] = fire
      run.siteScorch[s] = scorch
      run.siteDisrepair[s] = disrepair
      run.siteConstruction[s] = construction
      run.siteInvasion[s] = invasion
      run.sitePlague[s] = plague
      run.siteProsperity[s] = prosperity
      run.siteCause[s] = causeId

      siteCounts[condition]++
      const cause = causeId >= 0 && causeId < run.causeTable.length ? run.causeTable[causeId] : undefined
      siteStates.set(st.id, {
        siteId: st.id,
        siteIndex: s,
        name: st.name,
        type: st.type,
        condition,
        integrity,
        fireIntensity: fire,
        scorch,
        disrepair,
        constructionProgress: construction > 0.02 ? construction : 1,
        invasionIntensity: invasion,
        plagueIntensity: plague,
        prosperity,
        cause,
        changedSinceBaseline: condition !== 'intact' || scorch > 0.05 || disrepair > 0.06 || prosperity > 0.08,
      })
    }

    // 6. Coupled Demography (Growth & Death by Cause!) across every District
    const avgIntegrity = standingLots > 0 ? sumIntegrity / standingLots : 1
    const avgDisrepair = standingLots > 0 ? sumDisrepair / standingLots : 0
    const invasionControl = standingLots > 0 ? clamp(sumInvasion / standingLots, 0, 1) : 0
    const activeFireFraction = standingLots > 0 ? buildingCounts.burning / standingLots : 0

    run.infrastructureHealth = clamp(
      run.infrastructureHealth * 0.55 +
        (avgIntegrity * (1 - famineAqueductCut * 0.45) + (treasuryInfinite ? 0.14 : 0)) * 0.45,
      0.1,
      1.0,
    )

    let totalBirths = 0
    let totalNaturalDeaths = 0
    let totalPlagueDeaths = 0
    let totalWarDeaths = 0
    let totalFireDeaths = 0
    let totalFamineDeaths = 0
    let totalDisasterDeaths = 0
    let totalNetMigration = 0
    let newTotalPop = 0

    const districtMetrics: DistrictRealityMetrics[] = []
    const hazardZones: RealityCrowdModifiers['hazardZones'] = []
    let totalDistInfPop = 0
    let totalDistRecPop = 0
    let totalDistSusPop = 0

    const hasEarthquakeThisYear = activeIvs.some(a => a.iv.kind === 'earthquake' && a.elapsed === 0)
    const hasFloodThisYear = activeIvs.some(a => a.iv.kind === 'flood')

    // Compute baseline district population share for excess comparison
    let totalStandingForShare = 0
    for (let d = 0; d < dCount; d++) totalStandingForShare += distLotStanding[d]

    for (let d = 0; d < dCount; d++) {
      const dm = sp.districts[d]
      const dStanding = distLotStanding[d]
      if (dStanding <= 0) continue

      const dPopPrev = Math.max(10, run.distPop[d])
      const dBasePop = Math.round(basePop * (dStanding / Math.max(1, totalStandingForShare)))
      const dFireShare = distFireLots[d] / dStanding
      const dInvShare = distInvadedLots[d] / dStanding
      const dRuinShare = distRuinedLots[d] / dStanding
      const dConstShare = distConstructionLots[d] / dStanding
      const dFlourishShare = distFlourishingLots[d] / dStanding
      const dQuarShare = distQuarantinedLots[d] / dStanding
      const dDisrepairMean = distDisrepairSum[d] / dStanding

      // Crude vital rates per district
      const sanitationBonus = (run.infrastructureHealth - 0.85) * 0.008 + policySanitation * 0.006
      const prosBonus = dFlourishShare * 0.006 + (treasuryInfinite && fiscalInflationMode === 'real_abundance' ? 0.005 : 0)
      const natDeathRate = clamp((0.036 - sanitationBonus - prosBonus + dDisrepairMean * 0.012) * policyMortMult, 0.016, 0.08)
      const crisisBirthDrag = clamp(1 - dInvShare * 0.45 - run.distI[d] * 0.5 - Math.max(0, 0.72 - foodSecurity) * 0.55, 0.35, 1.0)
      const birthRate = clamp((0.036 + Math.max(0, baseGrowthRate) + prosBonus * 1.2) * crisisBirthDrag * policyBirthMult, 0.012, 0.085)

      const dNatDeaths = Math.round(dPopPrev * natDeathRate)
      const dBirths = Math.round(dPopPrev * birthRate)
      const dPlagueDeaths = Math.round(dPopPrev * clamp(distNewPlagueDeathRate[d], 0, 0.55))
      const dWarDeaths = Math.round(dPopPrev * dInvShare * 0.14)
      const dFireDeaths = Math.round(dPopPrev * dFireShare * 0.085)
      const dFamineDeaths = foodSecurity < 0.7
        ? Math.round(dPopPrev * (0.7 - foodSecurity) * (0.14 + (1 - dm.wealth) * 0.12))
        : 0
      const dDisasterDeaths =
        (hasEarthquakeThisYear ? Math.round(dPopPrev * dRuinShare * 0.16) : 0) +
        (hasFloodThisYear ? Math.round(dPopPrev * dDisrepairMean * (dm.isHarbor ? 0.08 : 0.03)) : 0)

      // Migration: refugee outflow from burning/invaded/starving/ruined quarters; inflow to prosperous booming quarters
      const pushOut = dInvShare * 0.18 + dFireShare * 0.14 + dRuinShare * 0.10 + Math.max(0, 0.65 - foodSecurity) * 0.12 + run.distI[d] * 0.08
      const pullIn = activeMigrationPull * (0.7 + dFlourishShare * 0.6 + dConstShare * 0.5) + policyMigration
      const dMig = Math.round(dPopPrev * clamp(pullIn - pushOut, -0.35, 0.25))

      const dDeathsTotal = dNatDeaths + dPlagueDeaths + dWarDeaths + dFireDeaths + dFamineDeaths + dDisasterDeaths
      const dExpectedNat = Math.round(dBasePop * 0.036)
      const dExcess = Math.max(0, dDeathsTotal - dExpectedNat)

      // Housing capacity gently bounds runaway population growth
      const housingCap = Math.max(50, dBasePop * (1.35 + dFlourishShare * 0.35 + dConstShare * 0.15) * Math.max(0.22, 1 - dRuinShare * 0.72))
      const nextPop = clamp(Math.round(dPopPrev + dBirths - dDeathsTotal + dMig), 10, Math.round(housingCap))
      run.distPop[d] = nextPop
      run.distWealth[d] = clamp(
        dm.wealth * (0.7 + 0.3 * clamp(fiscalWealthMult, 0.5, 2.2)) * (1 - dInvShare * 0.35 - dRuinShare * 0.3) + dFlourishShare * 0.18,
        0.04,
        1.0,
      )

      totalBirths += dBirths
      totalNaturalDeaths += dNatDeaths
      totalPlagueDeaths += dPlagueDeaths
      totalWarDeaths += dWarDeaths
      totalFireDeaths += dFireDeaths
      totalFamineDeaths += dFamineDeaths
      totalDisasterDeaths += dDisasterDeaths
      totalNetMigration += dMig
      newTotalPop += nextPop

      totalDistSusPop += run.distS[d] * nextPop
      totalDistInfPop += run.distI[d] * nextPop
      totalDistRecPop += run.distR[d] * nextPop

      if (distFireLots[d] >= 3) {
        hazardZones.push({
          x: fireCentroidX[d] / distFireLots[d],
          z: fireCentroidZ[d] / distFireLots[d],
          radius: clamp(dm.radius * 0.55, 45, 220),
          kind: 'fire',
        })
      } else if (dInvShare >= 0.35) {
        hazardZones.push({ x: dm.cx, z: dm.cz, radius: clamp(dm.radius * 0.65, 60, 260), kind: 'invasion' })
      } else if (dQuarShare >= 0.35) {
        hazardZones.push({ x: dm.cx, z: dm.cz, radius: clamp(dm.radius * 0.55, 50, 200), kind: 'plague' })
      }

      districtMetrics.push({
        districtIndex: d,
        districtId: dm.id,
        name: dm.name,
        use: dm.use,
        center: [dm.cx, dm.cz],
        standingLots: dStanding,
        population: nextPop,
        baselinePopulation: dBasePop,
        births: dBirths,
        deaths: dDeathsTotal,
        excessDeaths: dExcess,
        infectedShare: Number(run.distI[d].toFixed(4)),
        recoveredShare: Number(run.distR[d].toFixed(4)),
        activeFireShare: Number(dFireShare.toFixed(4)),
        invadedShare: Number(dInvShare.toFixed(4)),
        disrepairMean: Number(dDisrepairMean.toFixed(4)),
        constructionShare: Number(dConstShare.toFixed(4)),
        ruinedShare: Number(dRuinShare.toFixed(4)),
        flourishingShare: Number(dFlourishShare.toFixed(4)),
        quarantinedShare: Number(dQuarShare.toFixed(4)),
        wealthIndex: Number(run.distWealth[d].toFixed(4)),
        unrestIndex: Number(clamp(run.unrestIndex * (0.75 + (1 - dm.wealth) * 0.5 + dInvShare * 0.4), 0, 1).toFixed(4)),
      })
    }

    run.population = Math.max(100, newTotalPop || Math.round(run.population * 0.95))
    const totalDeaths =
      totalNaturalDeaths + totalPlagueDeaths + totalWarDeaths + totalFireDeaths + totalFamineDeaths + totalDisasterDeaths
    const baselineDeaths = Math.round(basePop * 0.036)
    const excessDeaths = Math.max(0, totalDeaths - baselineDeaths)
    run.cumulativeExcessDeaths += excessDeaths

    const popRatio = run.population / Math.max(1, basePop)
    const crudeBirth = (totalBirths / Math.max(1, run.population)) * 1000
    const crudeDeath = (totalDeaths / Math.max(1, run.population)) * 1000
    // Coale-Demeny inspired urban e0 response to mortality rate
    const lifeExpectancy = clamp(27.5 * (36 / Math.max(14, crudeDeath)), 8.5, 58.0)

    const susceptibleShare = newTotalPop > 0 ? totalDistSusPop / newTotalPop : 1
    const infectedShare = newTotalPop > 0 ? totalDistInfPop / newTotalPop : 0
    const recoveredShare = newTotalPop > 0 ? totalDistRecPop / newTotalPop : 0

    const buildingShares = emptyConditionCounts()
    if (standingLots > 0) {
      for (const cond of BUILDING_CONDITIONS) {
        buildingShares[cond] = Number((buildingCounts[cond] / standingLots).toFixed(4))
      }
    }

    // Economic output, inequality & mobility
    const shopRatio = (activeShops + shutteredShops) > 0 ? activeShops / (activeShops + shutteredShops) : 1
    const gdpIndex = clamp(
      popRatio *
        shopRatio *
        supplyThroughput *
        (0.85 + buildingShares.flourishing * 0.45 + buildingShares.under_construction * 0.25) *
        (1 - invasionControl * 0.35 - activeFireFraction * 0.35),
      0.08,
      3.8,
    )
    const giniIndex = clamp(
      0.44 +
        (treasuryInfinite && fiscalInflationMode === 'supply_constrained' ? 0.14 : 0) +
        (faminePriceShock > 1.2 ? 0.08 : 0) -
        (treasuryInfinite && fiscalInflationMode === 'real_abundance' ? 0.06 : 0) -
        laborScarcityBoost * 0.12,
      0.24,
      0.78,
    )
    const stockoutPressure = clamp(
      (1 - supplyThroughput) * 0.85 + (1 - shopRatio) * 0.45 + (treasuryInfinite && fiscalInflationMode === 'supply_constrained' ? 0.28 : 0) - (treasuryInfinite && fiscalInflationMode === 'real_abundance' ? 0.5 : 0),
      0,
      1,
    )

    const outdoorMobilityMult = clamp(
      1.0 -
        infectedShare * 0.72 -
        maxPlagueQuarantine * 0.35 -
        invasionControl * 0.45 -
        activeFireFraction * 0.5 +
        buildingShares.flourishing * 0.18 +
        buildingShares.under_construction * 0.1,
      0.16,
      1.32,
    )

    // Atmospheric & lighting visual drivers
    const smokeHaze = clamp(activeFireFraction * 3.8 + (sumFire / Math.max(1, standingLots)) * 2.2 + invasionControl * 0.42, 0, 1)
    const fireGlow = clamp(activeFireFraction * 4.5 + (sumFire / Math.max(1, standingLots)) * 2.6, 0, 1)
    const plaguePallor = clamp(infectedShare * 2.4 + buildingShares.quarantined * 1.4, 0, 1)
    const prosperityGlow = clamp(
      (sumProsperity / Math.max(1, standingLots)) * 1.25 * (1 - smokeHaze * 0.75) * (1 - plaguePallor * 0.6),
      0,
      1,
    )

    // Dominant behavioral stance & crisis label
    let stance: RealityCrowdModifiers['stance'] = 'normal'
    if (activeFireFraction >= 0.03) stance = 'fire'
    else if (invasionControl >= 0.08 || buildingCounts.invaded >= 15) stance = 'invasion'
    else if (infectedShare >= 0.05 || buildingCounts.quarantined >= 20) stance = 'plague'
    else if (foodSecurity < 0.62) stance = 'famine'
    else if (run.unrestIndex >= 0.42) stance = 'unrest'
    else if (treasuryInfinite || buildingShares.flourishing >= 0.2 || buildingShares.under_construction >= 0.12) stance = 'boom'

    const activeCrisisLabel = activeIvs.length
      ? activeIvs.map(a => a.iv.label).slice(0, 2).join(' + ')
      : buildingCounts.ruined > standingLots * 0.12
        ? `${branch.name} (Aftermath)`
        : branch.name

    const goodPriceMultipliers: Record<string, number> = {}
    if (foodSecurity < 0.8) {
      const foodBoost = clamp(1 + (0.8 - foodSecurity) * 2.4, 1, 3.8)
      goodPriceMultipliers.grain = foodBoost
      goodPriceMultipliers.bread = foodBoost
      goodPriceMultipliers.flour = foodBoost
      goodPriceMultipliers.produce = foodBoost * 0.85
    }
    if (famineAqueductCut > 0.2) {
      goodPriceMultipliers.water = clamp(1 + famineAqueductCut * 2.8, 1, 4.0)
    }
    if (buildingShares.under_construction > 0.08 || activeFireFraction > 0.04) {
      const matBoost = treasuryInfinite && fiscalInflationMode === 'real_abundance' ? 0.92 : 1.55
      goodPriceMultipliers.timber = matBoost
      goodPriceMultipliers.stone = matBoost
      goodPriceMultipliers.metal = matBoost
    }

    const metrics: RealityYearMetrics = {
      branchId: branch.id,
      branchName: branch.name,
      year,
      isBaseline: false,
      population: run.population,
      baselinePopulation: basePop,
      populationRatio: Number(popRatio.toFixed(4)),
      births: totalBirths,
      deaths: totalDeaths,
      naturalDeaths: totalNaturalDeaths,
      plagueDeaths: totalPlagueDeaths,
      warDeaths: totalWarDeaths,
      fireDeaths: totalFireDeaths,
      famineDeaths: totalFamineDeaths,
      disasterDeaths: totalDisasterDeaths,
      excessDeaths,
      cumulativeExcessDeaths: run.cumulativeExcessDeaths,
      netMigration: totalNetMigration,
      crudeBirthRatePer1000: Number(crudeBirth.toFixed(1)),
      crudeDeathRatePer1000: Number(crudeDeath.toFixed(1)),
      lifeExpectancy: Number(lifeExpectancy.toFixed(2)),
      susceptibleShare: Number(susceptibleShare.toFixed(4)),
      infectedShare: Number(infectedShare.toFixed(4)),
      recoveredShare: Number(recoveredShare.toFixed(4)),
      effectiveR: Number(cityEffectiveR.toFixed(3)),
      treasuryMode: treasuryInfinite ? 'infinite' : 'finite',
      treasuryReserve: treasuryInfinite ? Infinity : Number(run.treasuryReserve.toFixed(1)),
      cumulativeFiscalSpend: Number(run.cumulativeFiscalSpend.toFixed(1)),
      gdpIndex: Number(gdpIndex.toFixed(4)),
      realWageIndex: Number(realWageIndex.toFixed(4)),
      priceIndex: Number(priceIndex.toFixed(4)),
      wealthMultiplier: Number(fiscalWealthMult.toFixed(3)),
      supplyThroughput: Number(supplyThroughput.toFixed(4)),
      foodSecurity: Number(foodSecurity.toFixed(4)),
      stockoutPressure: Number(stockoutPressure.toFixed(4)),
      activeShops,
      shutteredShops,
      giniIndex: Number(giniIndex.toFixed(4)),
      standingLots,
      buildingCounts,
      buildingShares,
      siteCounts,
      averageIntegrity: Number(avgIntegrity.toFixed(4)),
      averageDisrepair: Number(avgDisrepair.toFixed(4)),
      invasionControl: Number(invasionControl.toFixed(4)),
      unrestIndex: Number(run.unrestIndex.toFixed(4)),
      infrastructureHealth: Number(run.infrastructureHealth.toFixed(4)),
      outdoorMobilityMult: Number(outdoorMobilityMult.toFixed(4)),
      smokeHaze: Number(smokeHaze.toFixed(4)),
      plaguePallor: Number(plaguePallor.toFixed(4)),
      prosperityGlow: Number(prosperityGlow.toFixed(4)),
      fireGlow: Number(fireGlow.toFixed(4)),
      activeCrisisLabel,
      districts: districtMetrics,
      activeInterventions: activeIvs.map(a => ({
        id: a.iv.id,
        kind: a.iv.kind,
        label: a.iv.label,
        intensity: a.iv.intensity,
      })),
    }

    const lotBuffers = cloneLotBuffers(run)

    return {
      branch: cloneBranch(branch),
      year,
      isBaseline: false,
      metrics,
      lotBuffers,
      siteStates,
      invasionFronts,
      crowdMod: {
        populationRatio: clamp(popRatio, 0.1, 1.8),
        outdoorMobilityMult,
        crisisLabel: activeCrisisLabel,
        stance,
        hazardZones,
        economy: {
          branchId: branch.id,
          branchName: branch.name,
          crisisLabel: activeCrisisLabel,
          priceMultiplier: priceIndex,
          wageMultiplier: realWageIndex,
          wealthMultiplier: fiscalWealthMult,
          supplyMultiplier: supplyThroughput,
          stockoutBias: stockoutPressure,
          treasuryMode: treasuryInfinite ? 'infinite' : 'finite',
          shutteredLots,
          goodPriceMultipliers,
        },
      },
      atmosphereMod: {
        smokeHaze,
        plaguePallor,
        prosperityGlow,
        fireGlow,
        windBearingRad: (activeWindDeg * Math.PI) / 180,
      },
      getLotState: makeLotGetter(lotBuffers),
      getSiteState: (siteId: string) => siteStates.get(siteId) ?? null,
    }
  }
}
