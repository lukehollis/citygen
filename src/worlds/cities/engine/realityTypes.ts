// Data-scientist-grade Counterfactual Reality Branching types for Mused historical cities.
// Supports arbitrary recursive timeline forks (e.g., baseline -> plague -> plague + infinite treasury),
// composable spatial-temporal shocks & policies, per-lot/per-site 3D structural states, demographic
// growth/death accounting, economic/epidemiological telemetry, and tidy panel/diff exports.

import type { LatLng } from './types'

/** Discrete visible structural & operational state of any building lot or monument. */
export type BuildingCondition =
  | 'intact'
  | 'flourishing'
  | 'under_construction'
  | 'disrepair'
  | 'burning'
  | 'ruined'
  | 'invaded'
  | 'quarantined'

export const BUILDING_CONDITIONS: readonly BuildingCondition[] = [
  'intact',
  'flourishing',
  'under_construction',
  'disrepair',
  'burning',
  'ruined',
  'invaded',
  'quarantined',
] as const

/** Numeric code matching `BUILDING_CONDITIONS` order for compact typed-array storage. */
export const CONDITION_CODE: Record<BuildingCondition, number> = {
  intact: 0,
  flourishing: 1,
  under_construction: 2,
  disrepair: 3,
  burning: 4,
  ruined: 5,
  invaded: 6,
  quarantined: 7,
}

/** Composable counterfactual shock, crisis, windfall, or structural policy kinds. */
export type InterventionKind =
  | 'invasion'
  | 'plague'
  | 'infinite_money'
  | 'fire'
  | 'famine'
  | 'construction_boom'
  | 'unrest'
  | 'earthquake'
  | 'flood'
  | 'policy'

/** Spatial scope where an intervention initiates or applies. */
export type SpatialTarget =
  | { scope: 'city' }
  | { scope: 'point'; x: number; z: number; radiusM: number }
  | { scope: 'latlng'; lat: number; lng: number; radiusM: number }
  | { scope: 'district'; districtIds: string[] }
  | { scope: 'gate'; gateName?: string; bearingDeg?: number; radiusM?: number }
  | { scope: 'riverbank'; maxDistM?: number }

/** Optional domain-specific parameters for fine-grained counterfactual experiments. */
export interface InterventionParams {
  // --- Invasion / Siege / Sack ---
  /** Probability/rate of structures set ablaze along the invasion front (0..1) */
  arsonRate?: number
  /** Rate of looting & structural damage in occupied blocks (0..1) */
  lootingRate?: number
  /** External supply blockade severity cutting harbor & gate flows (0..1) */
  siegeBlockade?: number
  /** Local wall/garrison resistance slowing enemy advance (0..1) */
  garrisonDefense?: number
  /** If true, invaders hold occupied zones after the initial assault; if false, they withdraw after a sack */
  occupyingForce?: boolean
  /** Speed at which the invasion front pushes inward (meters per simulated year) */
  advanceMetersPerYear?: number

  // --- Plague / Epidemiology (SEIR) ---
  /** Basic reproduction number R0 driving spatial transmission across quarters */
  r0?: number
  /** Case fatality rate among infected inhabitants (0..1) */
  caseFatalityRate?: number
  /** Quarantine / lockdown intensity curbing street movement & transmission (0..1) */
  quarantineStrength?: number
  /** Public sanitation / aqueduct mitigation reducing transmission (0..1) */
  sanitationMitigation?: number
  /** Probability of secondary resurgence wave after initial trough (0..1) */
  waveResurgence?: number

  // --- Infinite Money / Fiscal & Monetary Policy ---
  /** 'infinite' unlocks boundless civic treasury; 'multiplier' scales baseline fiscal capacity */
  treasuryMode?: 'infinite' | 'multiplier'
  /** Multiplier on private household & merchant liquidity (>= 0.1) */
  wealthMultiplier?: number
  /** Whether infinite money imports real labor/materials or collides with fixed local supply (hyperinflation) */
  inflationMode?: 'real_abundance' | 'supply_constrained'
  /** Public subsidy accelerating building repairs and new construction (0..3) */
  buildingSubsidy?: number
  /** Multiplier on grain dole / civic welfare reducing famine & unrest (0..4) */
  doleMultiplier?: number

  // --- Conflagration / Urban Fire ---
  /** Wind bearing in compass degrees (0 north, 90 east) carrying fire plumes & spread */
  windBearingDeg?: number
  /** Spatial fire propagation speed across contiguous dense fabric (0..2) */
  spreadRate?: number
  /** How strongly dense/wooden quarters amplify fire spread (0..2) */
  fuelSensitivity?: number
  /** Speed of post-fire reconstruction once flames subside (0..2) */
  rebuildSpeed?: number

  // --- Famine / Blockade / Aqueduct Cut ---
  /** Fraction of harbor/river imports cut off (0..1) */
  harborCutoff?: number
  /** Fraction of countryside gate deliveries cut off (0..1) */
  gateCutoff?: number
  /** Severity of aqueduct/water disruption (0..1) */
  aqueductCut?: number
  /** Exogenous food price shock multiplier (>= 1) */
  priceShock?: number

  // --- Construction Boom / Urban Renewal ---
  /** Fraction of disrepair/ruined lots entered into rebuilding per year (0..1) */
  repairRate?: number
  /** Rate at which intact/modest lots undergo renovation/expansion (0..1) */
  newBuildRate?: number
  /** Annual in-migration pull rate driven by wages and civic splendor (0..0.3) */
  migrationPull?: number

  // --- Unrest / Civil War / Faction Riot ---
  /** Whether conflict concentrates between rival civic factions */
  factionConflict?: boolean
  /** Military/watch suppression intensity (0..1) */
  militiaCrackdown?: number

  // --- Earthquake / Flood ---
  /** Multiplier on tall/dense building vulnerability (0..2) */
  structuralVulnerability?: number
  /** Floodwater rise above normal river elevation in meters */
  waterLevelRiseM?: number

  // --- General Policy / Demographic Structural Overrides ---
  /** Multiplier on crude birth rate (default 1.0) */
  birthRateMult?: number
  /** Multiplier on baseline non-crisis mortality rate (default 1.0) */
  mortalityRateMult?: number
  /** Exogenous annual net migration rate (-0.5..+0.5) */
  migrationRate?: number
  /** Annual civic maintenance investment multiplier (0..3) */
  maintenanceRate?: number
  /** Trade openness multiplier affecting supply throughput (0..2.5) */
  tradeOpenness?: number
  /** Public sanitation index delta (-1..+1) */
  sanitationIndex?: number
  /** Tax burden delta (-1..+1; positive raises revenue & unrest, negative stimulates trade) */
  taxRate?: number
  /** Public security index delta (-1..+1) */
  securityIndex?: number
}

/** A single counterfactual shock, condition, or policy rule attached to a reality branch. */
export interface RealityIntervention {
  id: string
  kind: InterventionKind
  label: string
  /** First year this condition takes effect */
  startYear: number
  /** Number of years the shock stays active (omit or Infinity for permanent regimes like infinite money) */
  durationYears?: number
  /** Headline strength scalar (typically 0.1..1.0; >1 allowed for extreme stress tests) */
  intensity: number
  /** Spatial footprint or entry point; defaults to city-wide or kind-appropriate origin */
  target?: SpatialTarget
  params?: InterventionParams
}

/** Input when creating an intervention (id optional; deterministically generated if omitted). */
export type RealityInterventionInput = Omit<RealityIntervention, 'id'> & { id?: string }

/** A branch in the city's counterfactual reality tree. */
export interface RealityBranch {
  id: string
  /** Parent branch ID (`null` only for the canonical `'baseline'` root) */
  parentId: string | null
  name: string
  description?: string
  /** Year at which this reality diverges from its parent */
  forkYear: number
  /** Deterministic PRNG seed for this branch */
  seed: number
  tags: string[]
  createdAtIso: string
  /** Interventions newly introduced in this branch (ancestors' interventions are inherited automatically) */
  interventions: RealityIntervention[]
}

export interface ForkRealityOptions {
  /** Optional explicit branch ID; auto-generated deterministically if omitted */
  id?: string
  /** Parent branch to fork from (default `'baseline'`) */
  parentId?: string
  /** Human-readable name for the counterfactual reality */
  name: string
  description?: string
  /** Year the branch forks from its parent */
  forkYear: number
  /** Optional deterministic RNG seed */
  seed?: number
  tags?: string[]
  /** One or more interventions introduced at or after `forkYear` */
  interventions: RealityInterventionInput[]
}

export type RealityPresetId =
  | 'enemy_invasion'
  | 'plague_outbreak'
  | 'infinite_money'
  | 'infinite_money_hyperinflation'
  | 'great_fire'
  | 'aqueduct_siege_famine'
  | 'urban_renewal'
  | 'civil_unrest'
  | 'earthquake'
  | 'tiber_flood'

export interface ForkPresetOptions {
  id?: string
  parentId?: string
  forkYear: number
  name?: string
  description?: string
  intensity?: number
  durationYears?: number
  target?: SpatialTarget
  params?: Partial<InterventionParams>
  seed?: number
  tags?: string[]
}

/** Simulated physical & operational state of a single lot (house/insula/domus/shop). */
export interface LotRealityState {
  lotIndex: number
  condition: BuildingCondition
  /** Structural integrity 0 (rubble) .. 1 (sound) */
  integrity: number
  /** Active fire flame intensity 0..1 */
  fireIntensity: number
  /** Cumulative soot / burn scar 0..1 */
  scorch: number
  /** Cumulative neglect / weathering / crumbling 0..1 */
  disrepair: number
  /** 0..1 progress while `under_construction` (1 when complete) */
  constructionProgress: number
  /** Enemy military presence / occupation intensity 0..1 */
  invasionIntensity: number
  /** Epidemic infection / quarantine intensity 0..1 */
  plagueIntensity: number
  /** Wealth / renovation / flourishing intensity 0..1 */
  prosperity: number
  /** Household/shop occupancy fraction 0..1 */
  occupancy: number
  /** Human-readable causal attribution for why this lot is in its current state */
  cause?: string
  changedSinceBaseline: boolean
}

/** Simulated physical & operational state of a standing landmark / monument. */
export interface SiteRealityState {
  siteId: string
  siteIndex: number
  name: string
  type: string
  condition: BuildingCondition
  integrity: number
  fireIntensity: number
  scorch: number
  disrepair: number
  constructionProgress: number
  invasionIntensity: number
  plagueIntensity: number
  prosperity: number
  cause?: string
  changedSinceBaseline: boolean
}

/** Neighborhood-level panel metrics for spatial inequality & urban-science studies. */
export interface DistrictRealityMetrics {
  districtIndex: number
  districtId: string
  name: string
  use: string
  center: [number, number]
  standingLots: number
  population: number
  baselinePopulation: number
  births: number
  deaths: number
  excessDeaths: number
  infectedShare: number
  recoveredShare: number
  activeFireShare: number
  invadedShare: number
  disrepairMean: number
  constructionShare: number
  ruinedShare: number
  flourishingShare: number
  quarantinedShare: number
  wealthIndex: number
  unrestIndex: number
}

/** Macro urban, demographic, epidemiological, and economic metrics for one simulated year. */
export interface RealityYearMetrics {
  branchId: string
  branchName: string
  year: number
  isBaseline: boolean

  // --- Demography (Growth & Death) ---
  population: number
  baselinePopulation: number
  populationRatio: number
  births: number
  deaths: number
  naturalDeaths: number
  plagueDeaths: number
  warDeaths: number
  fireDeaths: number
  famineDeaths: number
  disasterDeaths: number
  excessDeaths: number
  cumulativeExcessDeaths: number
  netMigration: number
  crudeBirthRatePer1000: number
  crudeDeathRatePer1000: number
  lifeExpectancy: number

  // --- Epidemiology (SEIR) ---
  susceptibleShare: number
  infectedShare: number
  recoveredShare: number
  effectiveR: number

  // --- Economy & Urban Metabolism ---
  treasuryMode: 'finite' | 'infinite'
  /** Remaining civic treasury index (Infinity when `treasuryMode === 'infinite'`) */
  treasuryReserve: number
  /** Cumulative counterfactual public expenditure index since fork */
  cumulativeFiscalSpend: number
  gdpIndex: number
  realWageIndex: number
  priceIndex: number
  wealthMultiplier: number
  supplyThroughput: number
  foodSecurity: number
  stockoutPressure: number
  activeShops: number
  shutteredShops: number
  giniIndex: number

  // --- Built Environment & Order ---
  standingLots: number
  buildingCounts: Record<BuildingCondition, number>
  buildingShares: Record<BuildingCondition, number>
  siteCounts: Record<BuildingCondition, number>
  averageIntegrity: number
  averageDisrepair: number
  invasionControl: number
  unrestIndex: number
  infrastructureHealth: number
  outdoorMobilityMult: number

  // --- Visual / Atmospheric Drivers ---
  smokeHaze: number
  plaguePallor: number
  prosperityGlow: number
  fireGlow: number
  activeCrisisLabel?: string

  // --- Spatial Disaggregation & Active Interventions ---
  districts: DistrictRealityMetrics[]
  activeInterventions: {
    id: string
    kind: InterventionKind
    label: string
    intensity: number
  }[]
}

/** Economic modifiers injected cleanly into `LivingRomanWorld` for the active branch. */
export interface RealityEconomyModifiers {
  branchId: string
  branchName: string
  crisisLabel?: string
  priceMultiplier: number
  wageMultiplier: number
  wealthMultiplier: number
  supplyMultiplier: number
  stockoutBias: number
  treasuryMode: 'finite' | 'infinite'
  /** Lot indices whose shops are physically shuttered (burning, ruined, quarantined, or looted) */
  shutteredLots: ReadonlySet<number>
  /** Good-specific price multipliers (e.g. grain/bread during famine, timber/stone during fire/boom) */
  goodPriceMultipliers: Record<string, number>
}

/** Crowd kinematics & behavior modifiers driven by the active reality branch. */
export interface RealityCrowdModifiers {
  /** Population ratio scaling active crowd count relative to baseline */
  populationRatio: number
  /** Multiplier on probability of being outdoors vs sheltering indoors (0.15..1.35) */
  outdoorMobilityMult: number
  /** Active crisis headline influencing NPC activity phrasing */
  crisisLabel?: string
  /** Dominant behavioral stance for street citizens */
  stance: 'normal' | 'plague' | 'invasion' | 'fire' | 'famine' | 'unrest' | 'boom'
  /** Active hazard centers (burning or front-line invaded clusters) citizens steer away from */
  hazardZones: { x: number; z: number; radius: number; kind: 'fire' | 'invasion' | 'plague' }[]
  economy: RealityEconomyModifiers
}

/** Atmospheric, lighting & sky tint modifiers driven by the active reality branch. */
export interface RealityAtmosphereModifiers {
  /** 0..1 dense dark smoke & ember haze across horizon and sun */
  smokeHaze: number
  /** 0..1 muted olive-grey pestilence pallor */
  plaguePallor: number
  /** 0..1 warm sunlit golden prosperity glow */
  prosperityGlow: number
  /** 0..1 ambient firelight horizon glow at dusk/night */
  fireGlow: number
  /** Wind bearing in radians for smoke & banner animation */
  windBearingRad: number
}

/** Compact typed-array backing store for O(1) lot-level rendering & queries across 26,000+ lots. */
export interface LotRealityBuffers {
  count: number
  /** Condition code in `0..7` matching `CONDITION_CODE` */
  condition: Uint8Array
  integrity: Float32Array
  fireIntensity: Float32Array
  scorch: Float32Array
  disrepair: Float32Array
  constructionProgress: Float32Array
  invasionIntensity: Float32Array
  plagueIntensity: Float32Array
  prosperity: Float32Array
  occupancy: Float32Array
  /** Index into `causeTable` (`-1` = none) */
  causeIndex: Int16Array
  causeTable: string[]
}

/** Spatial invasion front anchor used by 3D banners, barricades, tents, and invader patrols. */
export interface InvasionFrontAnchor {
  x: number
  z: number
  originX: number
  originZ: number
  frontRadiusM: number
  intensity: number
  label: string
}

/** Complete evaluated spatial-temporal snapshot for a branch at a given year. */
export interface RealityYearState {
  branch: RealityBranch
  year: number
  isBaseline: boolean
  metrics: RealityYearMetrics
  lotBuffers: LotRealityBuffers
  siteStates: Map<string, SiteRealityState>
  invasionFronts: InvasionFrontAnchor[]
  crowdMod: RealityCrowdModifiers
  atmosphereMod: RealityAtmosphereModifiers
  /** Convenience O(1) accessor returning full `LotRealityState` for a lot index. */
  getLotState: (lotIndex: number) => LotRealityState | null
  /** Convenience O(1) accessor returning `SiteRealityState` for a landmark ID. */
  getSiteState: (siteId: string) => SiteRealityState | null
}

/** Year-by-year causal treatment effect (`treatment - control`) comparing two realities. */
export interface CounterfactualYearDelta {
  year: number
  deltaPopulation: number
  populationPctChange: number
  deltaDeaths: number
  deltaBirths: number
  deltaCumulativeExcessDeaths: number
  deltaGdpIndex: number
  deltaPriceIndex: number
  deltaRealWageIndex: number
  deltaUnrestIndex: number
  deltaAverageDisrepair: number
  deltaAverageIntegrity: number
  deltaBuildingCounts: Record<BuildingCondition, number>
  districtDeltas: {
    districtId: string
    name: string
    deltaPopulation: number
    deltaExcessDeaths: number
    deltaDisrepair: number
    deltaActiveFireShare: number
    deltaInvadedShare: number
    deltaConstructionShare: number
  }[]
}

/** Full scientific comparison object returned by `compareRealities(treatment, control, years)`. */
export interface CounterfactualComparison {
  treatmentBranchId: string
  treatmentBranchName: string
  controlBranchId: string
  controlBranchName: string
  years: number[]
  yearly: CounterfactualYearDelta[]
  summary: {
    finalYear: number
    finalDeltaPopulation: number
    finalPopulationPctChange: number
    cumulativeLivesDelta: number
    peakBurningLots: { year: number; count: number }
    peakInvadedLots: { year: number; count: number }
    peakQuarantinedLots: { year: number; count: number }
    peakUnderConstructionLots: { year: number; count: number }
    peakDisrepairMean: { year: number; value: number }
    peakPriceIndex: { year: number; value: number }
    meanGdpDelta: number
  }
}

/** JSON-serializable snapshot of an entire reality branching tree for persistence or UI replay. */
export interface RealityTreeSnapshot {
  version: number
  cityName: string
  activeBranchId: string
  branches: RealityBranch[]
}
