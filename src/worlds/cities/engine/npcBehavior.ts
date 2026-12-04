// Deterministic Stochastic Inner-Life, Homeostatic Drives, Semi-Markov Micro-Behaviors &
// Urban Prop Affordance Engine for Tiny Glade procedural historical cities.
//
// Eliminates "drone walking point-to-point" crowds while preserving strict UTC lockstep
// (max Δpos < 1e-3 m across independent browser sessions) and zero per-NPC network packets:
//   1. Every resident carries an innate Temperament & Personality Vector derived from seed/role/age.
//   2. Continuous circadian + homeostatic drives (energy, hunger, social, curiosity) & mood evolve
//      organically over the 24-hour seasonal clock and vary day-to-day by `calendarDayIndex`.
//   3. A spatial UrbanAffordanceIndex binds real 3D city props (benches, exedrae, thermopolia,
//      taverns, fountains, wells, market stalls, noticeboards, shrines, statues, pigeon flocks)
//      to verified walkable slots (`walkSurface.isClearPoint`) with zero wall/prop clipping.
//   4. Variable-duration Semi-Markov renewal episodes break mechanical 14s metronomes and single-edge
//      ping-pong treadmills into natural strolling, sitting, dozing, eating, drinking, browsing,
//      reading, praying, drawing water, dallying, people-watching, playing, and sleeping.
import type { LifeStage, PlannedActivity } from './dayPlan'
import type { RomanCalendarDay } from './romanCalendar'
import type { Status } from './society'
import { PROP_COLLIDERS, type WalkSurfaceIndex } from './walkSurface'

export type TemperamentArchetype =
  | 'gregarious'
  | 'contemplative'
  | 'restless'
  | 'epicurean'
  | 'diligent'
  | 'devout'
  | 'watchful'
  | 'playful'

export type NpcMood =
  | 'content'
  | 'cheerful'
  | 'curious'
  | 'weary'
  | 'hungry'
  | 'focused'
  | 'devout'
  | 'anxious'
  | 'convivial'
  | 'drowsy'

export type NpcPosture =
  | 'walk'
  | 'idle'
  | 'talk'
  | 'sit'
  | 'eat'
  | 'sleep'
  | 'cheer'
  | 'work'

export type NpcMicroBehavior =
  | 'commuting'
  | 'strolling'
  | 'meandering'
  | 'patrolling'
  | 'hauling'
  | 'escorting'
  | 'fleeing'
  | 'sleeping'
  | 'dozing'
  | 'sitting_resting'
  | 'eating_meal'
  | 'snacking'
  | 'drinking_tavern'
  | 'chatting_pair'
  | 'social_circle'
  | 'haggling'
  | 'salutatio_queue'
  | 'listening_orator'
  | 'cheering'
  | 'playing_games'
  | 'dallying'
  | 'people_watching'
  | 'browsing_stall'
  | 'reading_notice'
  | 'drawing_water'
  | 'praying'
  | 'tending_work'

export type AffordanceCategory =
  | 'seat'
  | 'dining'
  | 'water'
  | 'stall'
  | 'notice'
  | 'shrine'

export interface CitizenTemperament {
  archetype: TemperamentArchetype
  /** 0..1 affinity for conversation circles, tavern company, greetings */
  sociability: number
  /** 0..1 tendency to pause, read notices, browse stalls, admire monuments, dally */
  curiosity: number
  /** 0..1 work-ethic focus and steadier stride during errands */
  diligence: number
  /** 0..1 pull toward thermopolia, bakeries, taverns, and snacks */
  appetite: number
  /** 0..1 physical endurance (lower -> more bench rests & shade siestas) */
  stamina: number
  /** 0..1 draw toward shrines, altars, and church porches */
  piety: number
  /** Individual natural walking cadence multiplier (~0.80..1.16) */
  paceFactor: number
}

export interface InnerLifeSnapshot {
  temperament: TemperamentArchetype
  mood: NpcMood
  behavior: NpcMicroBehavior
  posture: NpcPosture
  /** Concise, era-authentic inner intent / thought grounded in real drives & location */
  thought: string
  /** 0..1 current physiological energy (low at night / hot summer meridies) */
  energy: number
  /** 0..1 current hunger (peaks before ientaculum, prandium & cena; drops after eating) */
  hunger: number
  /** 0..1 social fulfillment (boosted by conversations, circles, meals, baths) */
  social: number
  /** 0..1 active curiosity / environmental engagement */
  curiosity: number
  /** Real 3D prop kind or interior room the citizen is currently engaging with, if any */
  anchorKind?: string
  /** Size of active social group (2 for pair, 3..5 for social circle) */
  circleSize?: number
}

export interface AffordanceSpot {
  x: number
  y: number
  z: number
  heading: number
  kind: string
  category: AffordanceCategory
  propIndex: number
  /** True when seated outward along a bench/exedra/rim rather than facing inward */
  seatOutward: boolean
}

export interface StochasticEpisode {
  /** Monotonic episode index within the current stop dwell */
  episodeIndex: number
  /** Chosen situated or walking micro-behavior */
  behavior: NpcMicroBehavior
  /** Duration of this episode in real simulation seconds */
  durationSec: number
  /** Seconds elapsed since the start of this episode */
  elapsedInEpisode: number
  /** Normalized progress [0..1] within this episode */
  progress: number
  /** Deterministic seed unique to (agent, day, stop, episodeIndex) */
  episodeSeed: number
  /** Optional preferred urban prop affordance categories for this episode */
  preferredAffordances: readonly AffordanceCategory[]
}

// --- Pure deterministic hashing helpers (zero shared RNG state) ----------------------------------

export function behHashU32(seed: number, salt: number): number {
  let x = (seed ^ Math.imul(salt | 0, 0x9e3779b1)) >>> 0
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0
  return (x ^ (x >>> 16)) >>> 0
}

export function behHashUnit(seed: number, salt: number): number {
  return behHashU32(seed, salt) / 4294967296
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v
}

export function smoothstep01(t: number): number {
  const c = clamp01(t)
  return c * c * (3 - 2 * c)
}

/** Shortest signed angle difference in (-PI, PI] for smooth turning without snap-flips. */
export function lerpAngle(a: number, b: number, t: number): number {
  const diff = Math.atan2(Math.sin(b - a), Math.cos(b - a))
  return a + diff * clamp01(t)
}

// --- 1. Innate Temperament & Personality Compiler ------------------------------------------------

export function computeCitizenTemperament(input: {
  seed: number
  role: string
  body: 'male' | 'female' | 'child'
  lifeStage: LifeStage
  status?: Status
  patrol?: boolean
}): CitizenTemperament {
  const s = input.seed
  const u0 = behHashUnit(s, 1101)
  const u1 = behHashUnit(s, 1102)
  const u2 = behHashUnit(s, 1103)
  const u3 = behHashUnit(s, 1104)
  const u4 = behHashUnit(s, 1105)
  const u5 = behHashUnit(s, 1106)

  const isChild = input.body === 'child' || input.lifeStage === 'child'
  const isElder = input.lifeStage === 'elder'
  const isClergy = input.status === 'clergy' || input.role === 'priest' || input.role === 'monk' || input.role === 'clergy'
  const isElite = input.status === 'elite' || input.role === 'senator' || input.role === 'noble'
  const isPatrol = Boolean(input.patrol) || input.role === 'legionary' || input.role === 'soldier' || input.role === 'guard'

  const sociability = clamp01(0.25 + u0 * 0.65 + (isChild ? 0.14 : 0) + (isElite ? 0.08 : 0) - (isPatrol ? 0.14 : 0))
  const curiosity = clamp01(0.22 + u1 * 0.68 + (isChild ? 0.18 : 0) + (isElder ? 0.06 : 0))
  const diligence = clamp01(0.24 + u2 * 0.64 + (isPatrol ? 0.18 : 0) - (isChild ? 0.25 : 0))
  const appetite = clamp01(0.25 + u3 * 0.65 + (isChild ? 0.10 : 0))
  const stamina = clamp01(
    (isElder ? 0.24 + u4 * 0.34 : isChild ? 0.62 + u4 * 0.32 : isPatrol ? 0.64 + u4 * 0.32 : 0.38 + u4 * 0.52),
  )
  const piety = clamp01(0.18 + u5 * 0.62 + (isClergy ? 0.30 : 0) + (isElder ? 0.14 : 0))

  let archetype: TemperamentArchetype
  if (isChild && u0 < 0.72) archetype = 'playful'
  else if (isPatrol && u2 > 0.32) archetype = 'watchful'
  else if (isClergy && piety > 0.55) archetype = 'devout'
  else {
    // Pick dominant trait deterministically
    const scored: [TemperamentArchetype, number][] = [
      ['gregarious', sociability * 1.05],
      ['contemplative', (1 - diligence * 0.4) * 0.45 + curiosity * 0.55 + (isElder ? 0.16 : 0)],
      ['restless', stamina * 0.65 + (1 - sociability * 0.3) * 0.35],
      ['epicurean', appetite * 1.06],
      ['diligent', diligence * 1.04],
      ['devout', piety * 0.96],
    ]
    scored.sort((a, b) => b[1] - a[1])
    archetype = scored[0][0]
  }

  const paceFactor = Number(
    (
      (isElder ? 0.80 : isChild ? 1.06 : 0.96) +
      (stamina - 0.5) * 0.16 +
      (diligence - 0.5) * 0.10 -
      (curiosity - 0.5) * 0.08
    ).toFixed(3),
  )

  return {
    archetype,
    sociability,
    curiosity,
    diligence,
    appetite,
    stamina,
    piety,
    paceFactor: Math.max(0.74, Math.min(1.18, paceFactor)),
  }
}

// --- 2. Continuous Homeostatic Drives & Mood Curve -----------------------------------------------

export interface DriveInput {
  seed: number
  year: number
  calendarDayIndex: number
  hour: number
  temperament: CitizenTemperament
  calendar: RomanCalendarDay
  stopActivity: PlannedActivity
  isNightWork: boolean
  behavior: NpcMicroBehavior
  inSocialCluster: boolean
  isCrisis: boolean
}

export function evaluateInnerDrives(inp: DriveInput): {
  energy: number
  hunger: number
  social: number
  curiosity: number
  mood: NpcMood
} {
  const h = ((inp.hour % 24) + 24) % 24
  // Shift biological circadian clock by 12 h for nocturnal watchmen & Lex Iulia night carters
  const bioH = inp.isNightWork ? (h + 12) % 24 : h
  const dayJitter = (behHashUnit(inp.seed, 1201 + inp.calendarDayIndex * 17) - 0.5) * 0.14

  // Circadian energy curve: recovers across night sleep (22..6), peaks ~9:30, dips at midday heat (13:30..15:00), declines after 19:00
  let energy: number
  if (bioH < 6.0) {
    energy = 0.22 + (bioH / 6.0) * 0.66
  } else if (bioH < 12.5) {
    energy = 0.88 - ((bioH - 6.0) / 6.5) * 0.20
  } else if (bioH < 15.5) {
    // Mediterranean meridies siesta trough (stronger in summer and for low-stamina elders)
    const heatDip = (inp.calendar.season === 'summer' ? 0.24 : inp.calendar.season === 'winter' ? 0.09 : 0.15)
      * (1.28 - inp.temperament.stamina * 0.55)
    const trough = Math.sin(((bioH - 12.5) / 3.0) * Math.PI)
    energy = 0.68 - heatDip * trough
  } else if (bioH < 21.5) {
    energy = 0.66 - ((bioH - 15.5) / 6.0) * 0.42
  } else {
    energy = Math.max(0.10, 0.24 - ((bioH - 21.5) / 2.5) * 0.14)
  }
  energy += (inp.temperament.stamina - 0.5) * 0.16 + dayJitter * 0.5
  if (inp.behavior === 'sleeping') energy = Math.min(1, energy + 0.14)
  else if (inp.behavior === 'dozing' || inp.behavior === 'sitting_resting') energy = Math.min(1, energy + 0.08)
  energy = clamp01(energy)

  // Hunger sawtooth around historical Roman meals: ientaculum (~6.5), prandium (~12.6), cena (~19.5)
  const mealTimes = [6.6, 12.6, 19.6]
  let sinceMeal = 6.0
  for (const mt of mealTimes) {
    const diff = (bioH - mt + 24) % 24
    if (diff < sinceMeal) sinceMeal = diff
  }
  let hunger = clamp01(0.14 + (sinceMeal / 6.2) * 0.72 + (inp.temperament.appetite - 0.5) * 0.18 + dayJitter * 0.4)
  if (inp.behavior === 'eating_meal' || inp.behavior === 'snacking' || inp.behavior === 'drinking_tavern') {
    hunger = clamp01(hunger * 0.42)
  } else if (inp.stopActivity === 'meal') {
    hunger = clamp01(hunger * 0.55)
  } else if (inp.behavior === 'sleeping') {
    hunger = clamp01(hunger * 0.60)
  }

  // Social fulfillment: boosted during social interactions, meals, baths, festivals; decays slightly during lone transit/work
  let social = clamp01(
    0.45 +
    (inp.temperament.sociability - 0.5) * 0.22 +
    Math.sin(((bioH - 8) / 14) * Math.PI) * 0.14 +
    dayJitter * 0.6,
  )
  if (inp.inSocialCluster || inp.behavior === 'chatting_pair' || inp.behavior === 'social_circle' || inp.behavior === 'haggling') {
    social = clamp01(social + 0.26)
  } else if (inp.stopActivity === 'gym' || inp.stopActivity === 'leisure' || inp.calendar.spectacleActive) {
    social = clamp01(social + 0.14)
  } else if (inp.behavior === 'commuting' || inp.behavior === 'hauling') {
    social = clamp01(social - 0.12)
  }

  // Environmental curiosity: peaks outdoors during market days, festivals, plazas, and dallying
  let curiosity = clamp01(
    0.34 +
    (inp.temperament.curiosity - 0.5) * 0.36 +
    (inp.calendar.dayKind === 'nundinae' || inp.calendar.spectacleActive ? 0.16 : 0) +
    (inp.behavior === 'dallying' || inp.behavior === 'browsing_stall' || inp.behavior === 'reading_notice' || inp.behavior === 'people_watching' ? 0.22 : 0) +
    dayJitter * 0.5,
  )
  if (inp.behavior === 'sleeping' || inp.behavior === 'dozing') curiosity *= 0.25

  // Resolve primary mood from drives + context
  let mood: NpcMood = 'content'
  if (inp.isCrisis || inp.behavior === 'fleeing') {
    mood = 'anxious'
  } else if (inp.behavior === 'sleeping' || inp.behavior === 'dozing' || energy < 0.26) {
    mood = 'drowsy'
  } else if (inp.behavior === 'praying' || (inp.stopActivity === 'worship' && inp.temperament.piety > 0.55)) {
    mood = 'devout'
  } else if (inp.behavior === 'cheering' || inp.behavior === 'playing_games' || inp.behavior === 'drinking_tavern' || inp.behavior === 'social_circle') {
    mood = 'convivial'
  } else if (hunger > 0.72 && inp.behavior !== 'eating_meal') {
    mood = 'hungry'
  } else if (energy < 0.44 || inp.behavior === 'sitting_resting') {
    mood = 'weary'
  } else if (inp.behavior === 'chatting_pair' || inp.calendar.spectacleActive) {
    mood = 'cheerful'
  } else if (inp.behavior === 'dallying' || inp.behavior === 'reading_notice' || inp.behavior === 'browsing_stall' || inp.behavior === 'people_watching' || curiosity > 0.68) {
    mood = 'curious'
  } else if (inp.behavior === 'tending_work' || inp.behavior === 'patrolling' || inp.behavior === 'hauling' || inp.behavior === 'haggling') {
    mood = 'focused'
  }

  return {
    energy: Number(energy.toFixed(2)),
    hunger: Number(hunger.toFixed(2)),
    social: Number(social.toFixed(2)),
    curiosity: Number(curiosity.toFixed(2)),
    mood,
  }
}

// --- 3. Spatial Urban Prop Affordance Index (O(1) lookup, zero rebake required!) -----------------

interface IndexedPropAffordance {
  kind: string
  category: AffordanceCategory
  x: number
  y: number
  z: number
  s: number
  rot: number
  from: number
  to: number
  propIndex: number
}

interface PropAffordanceSpec {
  category: AffordanceCategory
  /** Half-width along local X for multi-slot spread (m) */
  spreadX: number
  /** Forward distance from prop center onto clear walkable pavement (m) */
  frontDist: number
  /** Additional local yaw offset matching PROP_KINDS / PROP_COLLIDERS */
  yawOffset: number
  /** True for radial props (fountains, altars, wells, planters) */
  radial?: boolean
  /** True when the primary interaction sits facing outward (benches, exedrae) */
  seatOutward?: boolean
}

const PROP_AFFORDANCE_SPECS: Readonly<Record<string, PropAffordanceSpec>> = {
  // Seating & shaded stone rests
  bench: { category: 'seat', spreadX: 0.55, frontDist: 0.80, yawOffset: 0, seatOutward: true },
  'exedra-bench': { category: 'seat', spreadX: 1.05, frontDist: 1.00, yawOffset: Math.PI, seatOutward: true },
  'pergola-exedra': { category: 'seat', spreadX: 1.85, frontDist: 2.35, yawOffset: Math.PI, seatOutward: true },
  'flower-bed-stone': { category: 'seat', spreadX: 0.90, frontDist: 1.32, yawOffset: 0, seatOutward: true },

  // Street food, hot stew counters, bakeries & taverns
  'thermopolium-counter': { category: 'dining', spreadX: 0.95, frontDist: 1.25, yawOffset: Math.PI },
  'tavern-cluster': { category: 'dining', spreadX: 1.80, frontDist: 2.15, yawOffset: Math.PI },
  'bakery-oven-stall': { category: 'dining', spreadX: 1.20, frontDist: 1.65, yawOffset: 0 },

  // Public water basins, fountains & neighborhood wells
  'plaza-fountain': { category: 'water', spreadX: 0, frontDist: 3.55, yawOffset: 0, radial: true },
  fountain: { category: 'water', spreadX: 0, frontDist: 2.08, yawOffset: 0, radial: true },
  well: { category: 'water', spreadX: 0, frontDist: 1.78, yawOffset: 0, radial: true },
  trough: { category: 'water', spreadX: 0.75, frontDist: 1.08, yawOffset: 0 },

  // Market stalls, artisan booths & shop goods
  'market-pavilion': { category: 'stall', spreadX: 2.40, frontDist: 2.60, yawOffset: Math.PI },
  'stall-linen': { category: 'stall', spreadX: 1.05, frontDist: 1.60, yawOffset: 0 },
  'stall-red': { category: 'stall', spreadX: 0.95, frontDist: 1.65, yawOffset: 0 },
  'stall-blue': { category: 'stall', spreadX: 0.95, frontDist: 1.65, yawOffset: 0 },
  'stall-yellow': { category: 'stall', spreadX: 0.95, frontDist: 1.65, yawOffset: 0 },
  'fishmonger-butcher-stall': { category: 'stall', spreadX: 1.05, frontDist: 1.82, yawOffset: 0 },
  'herbalist-apothecary-stall': { category: 'stall', spreadX: 0.95, frontDist: 1.72, yawOffset: 0 },
  'goods-table': { category: 'stall', spreadX: 0.55, frontDist: 1.05, yawOffset: 0 },
  'produce-baskets': { category: 'stall', spreadX: 0.55, frontDist: 1.28, yawOffset: 0 },
  'artisan-bench': { category: 'stall', spreadX: 0.75, frontDist: 1.15, yawOffset: 0 },
  'smithy-forge-stall': { category: 'stall', spreadX: 1.10, frontDist: 1.98, yawOffset: 0 },
  'potter-kiln-stall': { category: 'stall', spreadX: 1.10, frontDist: 1.68, yawOffset: 0 },
  'fullery-dye-vats': { category: 'stall', spreadX: 1.10, frontDist: 1.65, yawOffset: 0 },
  'sculptor-mason-yard': { category: 'stall', spreadX: 1.10, frontDist: 1.88, yawOffset: 0 },

  // Civic notices, monuments, planters & street life
  'noticeboard-album': { category: 'notice', spreadX: 0.80, frontDist: 1.12, yawOffset: 0 },
  'civic-monument-cluster': { category: 'notice', spreadX: 1.40, frontDist: 2.55, yawOffset: Math.PI },
  'statue-equestrian': { category: 'notice', spreadX: 0.90, frontDist: 1.55, yawOffset: 0 },
  'statue-bronze': { category: 'notice', spreadX: 0, frontDist: 1.55, yawOffset: 0, radial: true },
  'statue-marble': { category: 'notice', spreadX: 0, frontDist: 1.55, yawOffset: 0, radial: true },
  'plaza-tree-planter': { category: 'notice', spreadX: 0, frontDist: 2.38, yawOffset: 0, radial: true, seatOutward: true },
  'roman-garden-bed': { category: 'notice', spreadX: 1.80, frontDist: 2.45, yawOffset: 0 },
  'pigeon-flock': { category: 'notice', spreadX: 0, frontDist: 1.65, yawOffset: 0, radial: true },

  // Neighborhood compitum shrines & votive altars
  'votive-altar': { category: 'shrine', spreadX: 0, frontDist: 1.32, yawOffset: 0, radial: true },
  'shrine-compitum': { category: 'shrine', spreadX: 0, frontDist: 1.75, yawOffset: 0, radial: true },
  'shrine-cn': { category: 'shrine', spreadX: 0, frontDist: 1.60, yawOffset: 0, radial: true },
}

const AFF_CELL = 32

export class UrbanAffordanceIndex {
  private cells = new Map<number, IndexedPropAffordance[]>()
  private totalCount = 0

  constructor(props: readonly { kind: string; data: Float32Array }[]) {
    let propIdx = 0
    for (const group of props) {
      const spec = PROP_AFFORDANCE_SPECS[group.kind]
      if (!spec) continue
      const d = group.data
      for (let i = 0; i + 6 < d.length; i += 7) {
        const x = d[i]
        const y = d[i + 1]
        const z = d[i + 2]
        const s = d[i + 3] || 1
        const rot = d[i + 4]
        const from = d[i + 5]
        const to = d[i + 6]
        const item: IndexedPropAffordance = {
          kind: group.kind,
          category: spec.category,
          x,
          y,
          z,
          s,
          rot,
          from,
          to,
          propIndex: propIdx++,
        }
        const key = this.cellKey(Math.floor(x / AFF_CELL), Math.floor(z / AFF_CELL))
        const arr = this.cells.get(key)
        if (arr) arr.push(item)
        else this.cells.set(key, [item])
        this.totalCount++
      }
    }
  }

  get size(): number {
    return this.totalCount
  }

  private cellKey(ci: number, cj: number): number {
    return (ci + 32768) * 65536 + (cj + 32768)
  }

  /**
   * Deterministically find a verified walkable interaction slot (`walkSurface.isClearPoint`)
   * next to a standing real 3D urban prop matching one of `categories` within `radius` meters.
   */
  findSpotNear(
    cx: number,
    cz: number,
    radius: number,
    year: number,
    categories: readonly AffordanceCategory[],
    seed: number,
    walkSurface: WalkSurfaceIndex,
  ): AffordanceSpot | null {
    if (this.totalCount === 0 || categories.length === 0) return null
    const ci0 = Math.floor((cx - radius) / AFF_CELL)
    const ci1 = Math.floor((cx + radius) / AFF_CELL)
    const cj0 = Math.floor((cz - radius) / AFF_CELL)
    const cj1 = Math.floor((cz + radius) / AFF_CELL)
    const r2 = radius * radius

    const candidates: IndexedPropAffordance[] = []
    for (let ci = ci0; ci <= ci1; ci++) {
      for (let cj = cj0; cj <= cj1; cj++) {
        const bucket = this.cells.get(this.cellKey(ci, cj))
        if (!bucket) continue
        for (let k = 0; k < bucket.length; k++) {
          const item = bucket[k]
          if (year < item.from || year >= item.to) continue
          if (!categories.includes(item.category)) continue
          const dx = item.x - cx
          const dz = item.z - cz
          if (dx * dx + dz * dz <= r2) {
            candidates.push(item)
          }
        }
      }
    }
    if (candidates.length === 0) return null

    // Try up to 5 deterministically chosen props (sorted by propIndex for 100% platform-independent order)
    candidates.sort((a, b) => a.propIndex - b.propIndex)
    const startIdx = behHashU32(seed, 1401) % candidates.length
    const tries = Math.min(5, candidates.length)
    for (let t = 0; t < tries; t++) {
      const prop = candidates[(startIdx + t) % candidates.length]
      const spot = this.resolvePropSlot(prop, seed + t * 31, year, walkSurface)
      if (spot) return spot
    }
    return null
  }

  private resolvePropSlot(
    prop: IndexedPropAffordance,
    seed: number,
    year: number,
    walkSurface: WalkSurfaceIndex,
  ): AffordanceSpot | null {
    const spec = PROP_AFFORDANCE_SPECS[prop.kind]
    if (!spec) return null
    const collider = PROP_COLLIDERS[prop.kind]
    const scale = prop.s || 1
    const baseRot = prop.rot + spec.yawOffset

    if (spec.radial) {
      const minR = collider && collider.shape === 'disc' ? collider.r * scale + 0.56 : spec.frontDist * scale
      const dist = Math.max(spec.frontDist * scale, minR)
      const baseAng = behHashUnit(seed, 1421) * Math.PI * 2
      for (let k = 0; k < 6; k++) {
        const ang = baseAng + (k * Math.PI) / 3
        const sx = prop.x + Math.cos(ang) * dist
        const sz = prop.z + Math.sin(ang) * dist
        const clear = walkSurface.isClearPoint(sx, sz, year, 0.34, 0.78)
        if (!clear || Math.abs(clear.y - prop.y) > 0.95) continue
        const heading = spec.seatOutward
          ? Math.atan2(sx - prop.x, sz - prop.z)
          : Math.atan2(prop.x - sx, prop.z - sz)
        return {
          x: sx,
          y: clear.y,
          z: sz,
          heading,
          kind: prop.kind,
          category: prop.category,
          propIndex: prop.propIndex,
          seatOutward: Boolean(spec.seatOutward),
        }
      }
      return null
    }

    // Oriented box furniture: try front (+Z) and back (-Z) clear lips, spread along local X
    const minDepth = collider && collider.shape === 'box' ? collider.d * 0.5 * scale + 0.54 : spec.frontDist * scale
    const frontD = Math.max(spec.frontDist * scale, minDepth)
    const spread = spec.spreadX * scale
    const slotFrac = (behHashU32(seed, 1433) % 3) - 1 // -1, 0, +1
    const cosR = Math.cos(baseRot)
    const sinR = Math.sin(baseRot)

    for (const side of [1, -1] as const) {
      for (const frac of [slotFrac, 0, -slotFrac] as const) {
        const lx = frac * spread * 0.72
        const lz = side * frontD
        // Rotate local (lx, lz) by Y-rotation `baseRot` matching Three.js Matrix4.makeRotationY
        const sx = prop.x + lx * cosR + lz * sinR
        const sz = prop.z - lx * sinR + lz * cosR
        const clear = walkSurface.isClearPoint(sx, sz, year, 0.34, 0.78)
        if (!clear || Math.abs(clear.y - prop.y) > 0.95) continue
        // Outward normal from prop center through slot
        const outX = lz * sinR
        const outZ = lz * cosR
        const heading = spec.seatOutward
          ? Math.atan2(outX, outZ)
          : Math.atan2(-outX, -outZ)
        return {
          x: sx,
          y: clear.y,
          z: sz,
          heading,
          kind: prop.kind,
          category: prop.category,
          propIndex: prop.propIndex,
          seatOutward: Boolean(spec.seatOutward),
        }
      }
    }
    return null
  }
}

// --- 4. Semi-Markov Stochastic Micro-Episode Generator -------------------------------------------

function preferredAffordancesFor(beh: NpcMicroBehavior): readonly AffordanceCategory[] {
  switch (beh) {
    case 'sitting_resting':
    case 'dozing':
      return ['seat', 'water', 'notice']
    case 'eating_meal':
    case 'snacking':
    case 'drinking_tavern':
      return ['dining', 'seat']
    case 'browsing_stall':
    case 'haggling':
      return ['stall', 'dining']
    case 'reading_notice':
      return ['notice', 'stall']
    case 'drawing_water':
      return ['water']
    case 'praying':
      return ['shrine', 'notice']
    case 'people_watching':
    case 'dallying':
      return ['notice', 'water', 'seat', 'stall']
    case 'tending_work':
      return ['stall', 'dining', 'water']
    default:
      return []
  }
}

function episodeDurationSec(beh: NpcMicroBehavior, epSeed: number, temp: CitizenTemperament): number {
  const u = behHashUnit(epSeed, 1511)
  // Skewed log-like variation (u * u pulls most episodes brisk, occasional long lingering!)
  const skew = 0.55 * u + 0.45 * u * u
  switch (beh) {
    case 'sitting_resting':
      return 16 + skew * (24 + (1 - temp.stamina) * 14)
    case 'dozing':
      return 22 + skew * 28
    case 'eating_meal':
    case 'drinking_tavern':
      return 18 + skew * 24
    case 'snacking':
      return 11 + skew * 14
    case 'browsing_stall':
    case 'reading_notice':
    case 'drawing_water':
    case 'praying':
      return 10 + skew * 16
    case 'dallying':
    case 'people_watching':
      return 8 + skew * 14
    case 'playing_games':
    case 'cheering':
      return 10 + skew * 14
    case 'tending_work':
      return 14 + skew * 18
    case 'strolling':
    case 'meandering':
      return 8.5 + skew * 9.5
    case 'patrolling':
      return 10 + skew * 10
    default:
      return 12 + skew * 14
  }
}

export interface EpisodeSampleInput {
  seed: number
  year: number
  calendarDayIndex: number
  stopIndex: number
  dwellSec: number
  hour: number
  stopActivity: PlannedActivity
  body: 'male' | 'female' | 'child'
  temperament: CitizenTemperament
  energy: number
  hunger: number
  curiosity: number
  isOpenPlaza: boolean
  isLudiOrFeast: boolean
  isNundinae: boolean
  isSummer: boolean
}

/**
 * Deterministically unrolls a citizen's variable-duration Semi-Markov micro-behavior chain
 * from `t = 0` through `inp.dwellSec`. Every citizen has unique skewed episode lengths,
 * homeostatically biased transitions, and zero synchronized metronome resets!
 */
export function unrollStochasticEpisodes(inp: EpisodeSampleInput): StochasticEpisode[] {
  const isIronAge = inp.year < -625
  const isMedieval = inp.year >= 550
  const isChild = inp.body === 'child'
  const h = ((inp.hour % 24) + 24) % 24
  const isSiestaHeat = h >= 12.6 && h <= 15.6
  const isMealHour = (h >= 11.8 && h <= 14.0) || (h >= 18.2 && h <= 20.8)

  const out: StochasticEpisode[] = []
  let t = 0
  let epIdx = 0
  let prev: NpcMicroBehavior | null = null

  for (let iter = 0; iter < 192; iter++) {
    const epSeed = behHashU32(
      inp.seed ^ Math.imul(inp.calendarDayIndex + 19, 0x27d4eb2d),
      1600 + inp.stopIndex * 131 + epIdx * 29,
    )
    const next = pickNextEpisodeBehavior(
      prev,
      epIdx,
      epSeed,
      inp,
      isIronAge,
      isMedieval,
      isChild,
      isSiestaHeat,
      isMealHour,
    )
    const dur = episodeDurationSec(next, epSeed, inp.temperament)
    const isCurrent = t + dur > inp.dwellSec || iter === 191
    const elapsedInEpisode = isCurrent ? Math.max(0, inp.dwellSec - t) : dur
    out.push({
      episodeIndex: epIdx,
      behavior: next,
      durationSec: dur,
      elapsedInEpisode,
      progress: clamp01(elapsedInEpisode / Math.max(0.01, dur)),
      episodeSeed: epSeed,
      preferredAffordances: preferredAffordancesFor(next),
    })
    if (isCurrent) break
    t += dur
    prev = next
    epIdx++
  }
  return out
}

export function sampleStochasticEpisode(inp: EpisodeSampleInput): StochasticEpisode {
  const chain = unrollStochasticEpisodes(inp)
  return chain[chain.length - 1]
}

function pickNextEpisodeBehavior(
  prev: NpcMicroBehavior | null,
  epIdx: number,
  epSeed: number,
  inp: EpisodeSampleInput,
  isIronAge: boolean,
  isMedieval: boolean,
  isChild: boolean,
  isSiestaHeat: boolean,
  isMealHour: boolean,
): NpcMicroBehavior {
  const temp = inp.temperament
  const act = inp.stopActivity
  const prevWasWalk = prev === 'strolling' || prev === 'meandering' || prev === 'patrolling'

  // Build weighted stochastic Markov candidates (explicitly dampening back-to-back repeats)
  const weights: [NpcMicroBehavior, number][] = []
  const push = (b: NpcMicroBehavior, w: number) => {
    if (w <= 0.001) return
    const repeatDamp = prev === b ? 0.28 : 1.0
    weights.push([b, w * repeatDamp])
  }

  // Movement weights (~54–60% steady-state daytime outdoor walking to stay lively & un-frozen)
  const walkBoost = prevWasWalk ? 1.05 : 1.78
  if (act === 'patrol') {
    push('patrolling', 5.6 * walkBoost)
    push('people_watching', 1.1)
    push('dallying', 0.45)
    push('sitting_resting', 0.30 * (1.2 - inp.energy))
  } else {
    const strollBase = (act === 'leisure' || act === 'civic' || act === 'market' ? 4.8 : act === 'meal' ? 2.0 : 4.0)
      * (0.84 + temp.stamina * 0.28)
      * walkBoost
    push(inp.isOpenPlaza ? 'meandering' : 'strolling', strollBase)
    // Occasional slower meandering vs brisker strolling
    push(inp.isOpenPlaza ? 'strolling' : 'meandering', strollBase * 0.38)
  }

  // Sitting & resting on benches / exedrae / fountain rims
  const sitWeight =
    (0.55 + (1 - inp.energy) * 1.45 + (1 - temp.stamina) * 0.85 + (isSiestaHeat ? 0.55 : 0))
    * (act === 'home' || act === 'leisure' || act === 'gym' || act === 'civic' ? 1.25 : 0.72)
  push('sitting_resting', sitWeight)

  // Midday shade dozing / light nap on benches for tired / summer / elder citizens
  if ((isSiestaHeat && (inp.isSummer || inp.energy < 0.52)) || inp.energy < 0.30) {
    push('dozing', 0.45 + (0.55 - Math.min(0.55, inp.energy)) * 1.4)
  }

  // Eating & drinking outdoors (thermopolia, taverns, bakeries, bench snacks)
  const hungerPull = Math.max(0, inp.hunger - 0.35) * 1.9 + temp.appetite * 0.55
  if (act === 'meal') {
    push('eating_meal', 2.4 + hungerPull)
    if (!isIronAge) push('drinking_tavern', 1.35 + temp.sociability * 0.6)
    push('snacking', 0.9)
  } else if (isMealHour || inp.hunger > 0.52) {
    push('snacking', 0.52 + hungerPull * 0.75)
    if (!isIronAge && (act === 'market' || act === 'leisure' || act === 'home')) {
      push('drinking_tavern', 0.38 + temp.sociability * 0.32)
    }
  } else {
    push('snacking', 0.16 + temp.appetite * 0.20)
  }

  // Market browsing & craft tending
  if (act === 'market') {
    push('browsing_stall', 1.65 + temp.curiosity * 0.65 + (inp.isNundinae ? 0.6 : 0))
    push('people_watching', 0.45)
  } else if (act === 'work') {
    push('tending_work', 1.55 + temp.diligence * 0.75)
    push('browsing_stall', 0.45)
  } else if (act !== 'patrol') {
    push('browsing_stall', 0.38 + temp.curiosity * 0.32)
  }

  // Reading civic notices, admiring statues/monuments, dallying, people-watching
  if (!isIronAge && (act === 'civic' || act === 'school' || inp.isOpenPlaza)) {
    push('reading_notice', 0.55 + temp.curiosity * 0.55)
  }
  push('dallying', 0.55 + temp.curiosity * 0.55)
  push('people_watching', 0.48 + temp.sociability * 0.30 + (inp.isOpenPlaza ? 0.35 : 0))

  // Drawing water at public fountains & wells (stronger in morning / late afternoon & domestic errands)
  if (act === 'home' || act === 'market' || act === 'work' || act === 'leisure') {
    push('drawing_water', (isIronAge ? 0.25 : 0.42) + (inp.body === 'female' ? 0.28 : 0.08))
  }

  // Shrine & temple devotion
  if (act === 'worship') {
    push('praying', 1.9 + temp.piety * 0.9)
  } else if (temp.piety > 0.45) {
    push('praying', 0.18 + temp.piety * 0.28)
  }

  // Children playing games & festival cheering
  if (isChild) {
    push('playing_games', 1.45 + (inp.isOpenPlaza ? 0.7 : 0))
    push('cheering', 0.55)
  } else if (inp.isLudiOrFeast && (act === 'leisure' || act === 'civic' || inp.isOpenPlaza)) {
    push('cheering', 0.65 + temp.sociability * 0.45)
  }

  // First episode right after arriving at a stop slightly favors starting with a stroll/browse instead of instant freeze
  if (epIdx === 0 && act !== 'meal' && !isChild) {
    push(inp.isOpenPlaza ? 'meandering' : 'strolling', 1.2)
  }

  let totalW = 0
  for (let i = 0; i < weights.length; i++) totalW += weights[i][1]
  if (totalW <= 0) return 'strolling'

  let r = behHashUnit(epSeed, 1523) * totalW
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i][1]
    if (r <= 0) return weights[i][0]
  }
  return weights[weights.length - 1][0]
}

// --- 5. Posture Resolution & Historical Thought/Activity Narration -------------------------------

export function postureForBehavior(beh: NpcMicroBehavior, isSeated = false): NpcPosture {
  switch (beh) {
    case 'commuting':
    case 'strolling':
    case 'meandering':
    case 'patrolling':
    case 'hauling':
    case 'escorting':
    case 'fleeing':
      return 'walk'
    case 'sleeping':
    case 'dozing':
      return 'sleep'
    case 'sitting_resting':
      return 'sit'
    case 'eating_meal':
    case 'snacking':
    case 'drinking_tavern':
      return isSeated ? 'sit' : 'eat'
    case 'chatting_pair':
    case 'social_circle':
    case 'haggling':
    case 'salutatio_queue':
      return 'talk'
    case 'cheering':
    case 'playing_games':
      return 'cheer'
    case 'browsing_stall':
    case 'drawing_water':
    case 'praying':
    case 'tending_work':
      return 'work'
    case 'reading_notice':
    case 'listening_orator':
    case 'dallying':
    case 'people_watching':
      return 'idle'
  }
}

export function describeMicroBehavior(opts: {
  behavior: NpcMicroBehavior
  year: number
  placeLabel: string
  placeLabelShown: string
  roomShown?: string
  occupation?: string
  partnerName?: string
  circleSize?: number
  anchorKind?: string
  mood: NpcMood
  calendar: RomanCalendarDay
  seed: number
}): { en: string; shown: string; thought: string } {
  const isIronAge = opts.year < -625
  const isMedieval = opts.year >= 550
  const place = opts.placeLabel
  const placeS = opts.placeLabelShown
  const room = opts.roomShown ?? placeS
  const variant = behHashU32(opts.seed, 1701) % 3

  const anchorReadable = (): string => {
    switch (opts.anchorKind) {
      case 'exedra-bench': return 'stone exedra'
      case 'pergola-exedra': return 'shaded pergola bench'
      case 'bench': return 'street bench'
      case 'flower-bed-stone': return 'garden stone ledge'
      case 'thermopolium-counter': return 'thermopolium counter'
      case 'tavern-cluster': return isMedieval ? 'osteria table' : 'wine tavern table'
      case 'bakery-oven-stall': return 'bakery oven stall'
      case 'plaza-fountain':
      case 'fountain': return 'public fountain'
      case 'well': return 'neighborhood well'
      case 'noticeboard-album': return 'civic noticeboard'
      case 'votive-altar': return 'votive altar'
      case 'shrine-compitum': return 'crossroads Lares shrine'
      case 'pigeon-flock': return 'pigeons on the flagstones'
      case 'market-pavilion': return 'market pavilion'
      default: return ''
    }
  }
  const aLabel = anchorReadable()

  switch (opts.behavior) {
    case 'sleeping': {
      const thought = isIronAge
        ? 'Fast asleep beside the banked hearth embers until first light.'
        : isMedieval
          ? 'Sleeping soundly behind barred wooden shutters.'
          : 'Deep asleep in the quiet dark until prima luce.'
      return {
        en: `sleeping in ${room}`,
        shown: `sleeping in ${room}`,
        thought,
      }
    }
    case 'dozing': {
      const spot = aLabel ? ` on the ${aLabel}` : ''
      const thought = opts.calendar.season === 'summer'
        ? 'Too warm at meridies to hurry—resting my eyes in the shade.'
        : 'Taking a brief drowsy nod before getting back on my feet.'
      return {
        en: `dozing${spot} near ${place}`,
        shown: `dozing${spot} near ${placeS}`,
        thought,
      }
    }
    case 'sitting_resting': {
      const spot = aLabel ? ` on the ${aLabel}` : ''
      const thoughts = isIronAge
        ? [
            'Catching my breath on the hilltop overlooking the Tiber ford.',
            'Easing sore legs after tending the hill paths.',
            'Sitting quietly and listening to the village hearths.',
          ]
        : [
            `Resting my knees${spot ? ` ${spot.trim()}` : ''} and watching Rome pass by.`,
            'No need to rush—a quiet sit in the warm air does wonders.',
            'Letting my feet recover before the next errand.',
          ]
      return {
        en: `sitting and resting${spot} at ${place}`,
        shown: `sitting and resting${spot} at ${placeS}`,
        thought: thoughts[variant],
      }
    }
    case 'eating_meal': {
      const meal = isIronAge
        ? 'spelt porridge and curds'
        : isMedieval
          ? 'warm bread, bean pottage, and wine'
          : 'hot chickpea puls, olives, and watered wine'
      const spot = aLabel ? ` at the ${aLabel}` : opts.roomShown ? ` in ${opts.roomShown}` : ` at ${place}`
      return {
        en: `eating ${meal}${spot}`,
        shown: `eating ${meal}${aLabel ? ` at the ${aLabel}` : opts.roomShown ? ` in ${opts.roomShown}` : ` at ${placeS}`}`,
        thought: `Taking a proper meal of ${meal} while it is hot.`,
      }
    }
    case 'snacking': {
      const bite = isIronAge
        ? 'a spelt hearth-cake and dried figs'
        : isMedieval
          ? 'crusty bread and pecorino cheese'
          : 'a warm hearth loaf and pickled olives'
      return {
        en: `eating ${bite} near ${place}`,
        shown: `eating ${bite} near ${placeS}`,
        thought: `My stomach was grumbling—${bite} will tide me over.`,
      }
    }
    case 'drinking_tavern': {
      const drink = isMedieval ? 'a cup of Castelli wine' : 'a cup of watered Sabine wine'
      const spot = aLabel ? ` at the ${aLabel}` : ` near ${place}`
      return {
        en: `drinking ${drink}${spot}`,
        shown: `drinking ${drink}${aLabel ? ` at the ${aLabel}` : ` near ${placeS}`}`,
        thought: `Unwinding over ${drink} and listening to street gossip.`,
      }
    }
    case 'social_circle': {
      const n = opts.circleSize ?? 3
      const thoughts = isIronAge
        ? [
            'Trading hill-clan stories and ford news with neighbors.',
            'Listening to the elders settle grazing rights.',
            'Laughing with kin around the open square.',
          ]
        : isMedieval
          ? [
              'Swapping news of pilgrims, guilds, and rione rumors with neighbors.',
              'Debating the price of grain and the Commune council.',
              'Sharing a lively round of stories in the square.',
            ]
          : [
              `Trading news about ${opts.calendar.gossipHeadline.toLowerCase()} with ${n - 1} citizens.`,
              'Always hear the truest news in a street circle before the heralds cry it.',
              'Debating prices, patrons, and afternoon plans with familiar faces.',
            ]
      return {
        en: `conversing in a group of ${n} at ${place}`,
        shown: `conversing in a group of ${n} at ${placeS}`,
        thought: thoughts[variant],
      }
    }
    case 'listening_orator': {
      return {
        en: `listening to a speaker at ${place}`,
        shown: `listening to a speaker at ${placeS}`,
        thought: isMedieval
          ? 'Pausing to hear the town crier and street preacher.'
          : 'Stopping to catch what the speaker is arguing before the crowd.',
      }
    }
    case 'chatting_pair': {
      const who = opts.partnerName ?? 'a neighbor'
      return {
        en: `talking with ${who} at ${place}`,
        shown: `talking with ${who} at ${placeS}`,
        thought: `Catching up with ${who} about the day’s happenings.`,
      }
    }
    case 'haggling': {
      const who = opts.partnerName ? ` with ${opts.partnerName}` : ''
      return {
        en: `bargaining${who} at ${place}`,
        shown: `bargaining${who} at ${placeS}`,
        thought: isIronAge
          ? 'Weighing salt cakes and wool fleeces for a fair barter.'
          : 'Checking the weight and haggling down the vendor’s first price.',
      }
    }
    case 'browsing_stall': {
      const thoughts = isIronAge
        ? [
            'Inspecting coiled impasto jars and dried hides.',
            'Checking the quality of wool and river salt.',
            'Comparing bronze pins before offering a trade.',
          ]
        : [
            'Eyeing the fresh figs, olive oil, and warm loaves on display.',
            'Comparing stall prices before parting with coin.',
            'Checking whether fresh goods arrived up from the river quay.',
          ]
      return {
        en: `browsing ${aLabel || 'stalls'} at ${place}`,
        shown: `browsing ${aLabel || 'stalls'} at ${placeS}`,
        thought: thoughts[variant],
      }
    }
    case 'reading_notice': {
      return {
        en: `reading ${aLabel || 'posted notices'} at ${place}`,
        shown: `reading ${aLabel || 'posted notices'} at ${placeS}`,
        thought: isMedieval
          ? 'Reading the guild ordinances and feast announcements posted in the square.'
          : 'Scanning the painted album notices for edicts, auctions, and games.',
      }
    }
    case 'drawing_water': {
      const spot = aLabel || (isIronAge ? 'the spring' : 'the fountain')
      return {
        en: `drawing water at ${spot} near ${place}`,
        shown: `drawing water at ${spot} near ${placeS}`,
        thought: `Filling a pitcher at ${spot} and cooling my wrists in the splash.`,
      }
    }
    case 'praying': {
      const spot = aLabel || (opts.year >= 391 ? 'the sanctuary' : 'the shrine')
      const thought = isIronAge
        ? 'Offering a quiet word to the hilltop spirits for the flocks and hearth.'
        : opts.year >= 391
          ? 'Pausing in quiet prayer and lighting a thought for family.'
          : 'Pausing before the altar to ask the Lares and gods for safe passage.'
      return {
        en: `pausing in devotion at ${spot}`,
        shown: `pausing in devotion at ${spot}`,
        thought,
      }
    }
    case 'playing_games': {
      return {
        en: `playing knucklebones and street games at ${place}`,
        shown: `playing knucklebones and street games at ${placeS}`,
        thought: 'Tossing knucklebones on the warm stones and trying to beat my friends!',
      }
    }
    case 'cheering': {
      return {
        en: `cheering and celebrating at ${place}`,
        shown: `cheering and celebrating at ${placeS}`,
        thought: opts.calendar.spectacleActive
          ? `Caught up in the excitement of ${opts.calendar.latinLabel}!`
          : 'Applauding a sharp point made in the square!',
      }
    }
    case 'dallying': {
      const thoughts = [
        aLabel ? `Lingering by the ${aLabel}, taking my time.` : 'No hurry at all—lingering along the flagstones for a moment.',
        'Pausing to take in the light on the roofs and the noise of the quarter.',
        'Dallying along the way to see if any familiar face turns the corner.',
      ]
      return {
        en: `dallying near ${place}`,
        shown: `dallying near ${placeS}`,
        thought: thoughts[variant],
      }
    }
    case 'people_watching': {
      return {
        en: `watching the crowd go by at ${place}`,
        shown: `watching the crowd go by at ${placeS}`,
        thought: aLabel === 'pigeons on the flagstones'
          ? 'Watching the pigeons scatter across the sunny paving stones.'
          : 'Standing aside for a bit just to watch the bustle of the street.',
      }
    }
    case 'tending_work': {
      const occ = opts.occupation ?? 'craftsman'
      return {
        en: `tending duties as ${occ} at ${place}`,
        shown: `tending duties as ${occ} at ${placeS}`,
        thought: `Keeping my ${occ} tasks moving while the daylight holds.`,
      }
    }
    case 'meandering': {
      return {
        en: `wandering leisurely around ${place}`,
        shown: `wandering leisurely around ${placeS}`,
        thought: 'Taking an unhurried turn around the square with no fixed path.',
      }
    }
    case 'patrolling': {
      return {
        en: `patrolling near ${place}`,
        shown: `patrolling near ${placeS}`,
        thought: 'Keeping a watchful eye on the lanes, fire braziers, and passing carts.',
      }
    }
    case 'salutatio_queue': {
      const who = opts.partnerName ?? 'their patron'
      return {
        en: `waiting at morning salutatio for ${who}`,
        shown: `waiting at morning salutatio for ${who}`,
        thought: `Waiting my turn outside ${who}’s doorway to offer dawn greetings.`,
      }
    }
    case 'escorting': {
      const who = opts.partnerName ?? 'their patron'
      return {
        en: `escorting ${who}`,
        shown: `escorting ${who}`,
        thought: `Keeping close step behind ${who} through the crowded lanes.`,
      }
    }
    case 'hauling': {
      return {
        en: `hauling goods near ${place}`,
        shown: `hauling goods near ${placeS}`,
        thought: 'Shifting the load on my shoulders—steady pace to the drop-off.',
      }
    }
    case 'fleeing': {
      return {
        en: `fleeing danger near ${place}`,
        shown: `fleeing danger near ${placeS}`,
        thought: 'Get clear of the smoke and confusion as fast as my legs will carry me!',
      }
    }
    case 'commuting': {
      return {
        en: `making way toward ${place}`,
        shown: `making way toward ${placeS}`,
        thought: `Heading toward ${placeS}—might pause if something catches my eye.`,
      }
    }
    case 'strolling':
    default: {
      const thoughts = [
        `Strolling through the lanes around ${placeS}.`,
        'Taking the sunlit side of the street while out on errands.',
        'Seeing who is about in the neighborhood today.',
      ]
      return {
        en: `strolling near ${place}`,
        shown: `strolling near ${placeS}`,
        thought: thoughts[variant],
      }
    }
  }
}
