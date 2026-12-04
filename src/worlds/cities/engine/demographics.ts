// Generational Roman population, lifespan, and genealogy engine.
// Hydrated from the Gemini Flash/Flash-Lite corpus + 250,000+ simulated Roman cohort shards,
// with deterministic multi-generational family trees that age, marry, pass workshops to children,
// survive historical crises, and transition cleanly across generations when scrubbing Rome's timeline.
import { withBasePath } from '../../../lib/appBasePath'
import type { ArchetypeHoraSlot, LifeStage } from './dayPlan'
import { makeRng } from './rng'
import { seedOf, type Person, type Status } from './society'
import { formatYear } from './time'

export interface RelativeSummary {
  id: string
  relation: 'father' | 'mother' | 'spouse' | 'child' | 'sibling' | 'grandparent' | 'patron'
  name: string
  sex: 'm' | 'f'
  birthYear: number
  deathYear: number
  occupation: string
  aliveAtYear: boolean
  ageAtYear?: number
}

export interface LifeMilestone {
  year: number
  event: string
}

export interface CitizenRecord {
  id: string
  code: string
  /** Numeric SQLite ID if sourced directly from the 250k microsimulation cohort */
  ledgerId?: number
  name: string
  given: string
  nomen: string
  sex: 'm' | 'f'
  status: Status
  birthYear: number
  deathYear: number
  age: number
  lifeStage: LifeStage
  causeOfDeath: string
  gensId: string
  gensName: string
  gensTrait?: string
  roomTradition?: string
  generation: number
  occupation: string
  religion: string
  district?: string
  archetypeId?: string
  personality?: string
  voiceStyle?: string
  dailyWorry?: string
  typicalFood?: string
  archetypeSlots?: ArchetypeHoraSlot[]
  father?: RelativeSummary
  mother?: RelativeSummary
  spouse?: RelativeSummary
  children: RelativeSummary[]
  siblings: RelativeSummary[]
  grandparents: RelativeSummary[]
  marriageYear?: number
  manumissionYear?: number
  lifeEvents: LifeMilestone[]
  /** Concise English family line for civs.mused.com */
  familyLine: string
}

export interface CompactCohortCitizen {
  id: number
  code: string
  name: string
  given: string
  nomen: string
  sex: 'm' | 'f'
  status: Status
  b: number
  d: number
  cause: string
  gens: string
  gen: number
  fa: number | null
  mo: number | null
  sp: number | null
  my: number | null
  man: number | null
  ch: number[]
  dist: string
  trade: string
  occ: string
  rel: string
  arch: string
  ev: [number, string][]
}

export interface RomanGensSummary {
  gens_id: string
  nomen: string
  origin: string
  social_tier: string
  active_from: number
  active_to: number
  preferred_districts: string[]
  praenomina_m: string[]
  cognomina_m: string[]
  cognomina_f: string[]
  hereditary_trades: string[]
  religion_shift: string
  family_trait: string
  room_tradition: string
}

export interface RomanArchetypeSummary {
  archetype_id: string
  era_group: string
  role: string
  occupation: string
  sex: 'm' | 'f'
  life_stage: LifeStage
  status: Status
  personality: string
  voice_style: string
  typical_food: string
  daily_worry: string
  horae_plan: ArchetypeHoraSlot[]
}

export interface RomanEraDemographicSummary {
  era_id: string
  name: string
  from_year: number
  to_year: number
  culture: string
  simulated_total: number
  avg_lifespan: number
  adult_avg_lifespan: number
  max_generation: number
  multi_gen_count: number
  religions: string[]
  daily_foods: string[]
  historical_concerns: string[]
  room_evolution_notes: string[]
}

export interface RomanPopulationSummary {
  version: number
  total_simulated_romans: number
  year_range: [number, number]
  gentes_count: number
  archetypes_count: number
  room_typologies_count: number
  crises: { from: number; to: number; label: string }[]
  eras: RomanEraDemographicSummary[]
  gentes: RomanGensSummary[]
  archetypes: RomanArchetypeSummary[]
}

export interface RomanEraCohort {
  era_id: string
  name: string
  from_year: number
  to_year: number
  total_simulated_in_era: number
  cohort_size: number
  citizens: CompactCohortCitizen[]
}

const FALLBACK_PRAENOMINA = ['Gaius', 'Lucius', 'Marcus', 'Publius', 'Quintus', 'Titus', 'Sextus', 'Aulus', 'Decimus', 'Tiberius', 'Servius', 'Gnaeus']
const FALLBACK_NOMINA = ['Cornelius', 'Iulius', 'Claudius', 'Valerius', 'Aemilius', 'Fabius', 'Aurelius', 'Flavius', 'Caecilius', 'Domitius', 'Licinius', 'Annius', 'Vettius', 'Calpurnius', 'Sempronius', 'Sulpicius', 'Octavius', 'Ulpius', 'Popidius', 'Statilius']
const FALLBACK_COGNOMINA_M = ['Felix', 'Rufus', 'Severus', 'Maximus', 'Priscus', 'Saturninus', 'Secundus', 'Celer', 'Faustus', 'Clemens', 'Proculus', 'Sabinus', 'Vitalis', 'Paulinus', 'Crispus', 'Verus']
const FALLBACK_COGNOMINA_F = ['Prima', 'Secunda', 'Tertia', 'Paulla', 'Rufina', 'Severa', 'Faustina', 'Sabina', 'Marcella', 'Lucilla', 'Procula', 'Domitilla', 'Maxima', 'Vitalis']
const FALLBACK_SERVILE_M = ['Onesimus', 'Hermes', 'Eros', 'Philetus', 'Epaphroditus', 'Hilarus', 'Alexander', 'Tychicus', 'Callistus', 'Chrysanthus']
const FALLBACK_SERVILE_F = ['Chrysis', 'Daphne', 'Irene', 'Phoebe', 'Tyche', 'Helpis', 'Musa', 'Thallusa', 'Glycera', 'Nice']
const MEDIEVAL_M = ['Giovanni', 'Pietro', 'Paolo', 'Nicola', 'Angelo', 'Lorenzo', 'Stefano', 'Matteo', 'Giacomo', 'Leone', 'Benedetto', 'Gregorio']
const MEDIEVAL_F = ['Maria', 'Giovanna', 'Teodora', 'Costanza', 'Agnese', 'Francesca', 'Stefania', 'Bona', 'Elena', 'Caterina']
const MEDIEVAL_CLANS = ['Frangipane', 'Pierleoni', 'Colonna', 'Orsini', 'Savelli', 'Conti', 'Annibaldi', 'Caetani', 'Crescenzi', 'Capocci']

const ROMAN_CRISES = [
  { from: -390, to: -388, label: 'Gallic Sack of Rome' },
  { from: -218, to: -201, label: 'Second Punic War' },
  { from: 64, to: 65, label: 'Great Fire of Rome (64 CE)' },
  { from: 165, to: 180, label: 'Antonine Plague' },
  { from: 249, to: 262, label: 'Plague of Cyprian' },
  { from: 410, to: 411, label: 'Visigothic Sack of Rome (410 CE)' },
  { from: 455, to: 456, label: 'Vandal Sack of Rome (455 CE)' },
  { from: 537, to: 554, label: 'Gothic Wars & Aqueduct Cut' },
  { from: 1348, to: 1350, label: 'Black Death' },
]

function femNomen(nomen: string): string {
  if (nomen.endsWith('ius')) return `${nomen.slice(0, -2)}a`
  if (nomen.endsWith('us')) return `${nomen.slice(0, -2)}a`
  return nomen
}

function pluralGens(nomen: string): string {
  if (nomen.endsWith('ius')) return `${nomen.slice(0, -3)}ii`
  if (nomen.endsWith('us')) return `${nomen.slice(0, -2)}i`
  return nomen
}

export function lifeStageForAge(age: number): LifeStage {
  if (age < 14) return 'child'
  if (age < 20) return 'youth'
  if (age < 55) return 'adult'
  return 'elder'
}

export class RomanPopulationRegistry {
  summary: RomanPopulationSummary | null = null
  private gensById = new Map<string, RomanGensSummary>()
  private archById = new Map<string, RomanArchetypeSummary>()
  private cohorts = new Map<string, RomanEraCohort>()
  private cohortById = new Map<number, CompactCohortCitizen>()
  /** Persistent era-stable generational buckets so the EXACT SAME person ages year-over-year until death, then passes to their living child/kin */
  private eraBuckets = new Map<string, CompactCohortCitizen[][]>()
  private loadingSummary: Promise<RomanPopulationSummary | null> | null = null
  private loadingCohorts = new Map<string, Promise<RomanEraCohort | null>>()

  hydrateSummary(summary: RomanPopulationSummary) {
    this.summary = summary
    this.gensById.clear()
    this.archById.clear()
    for (const g of summary.gentes) this.gensById.set(g.gens_id, g)
    for (const a of summary.archetypes) this.archById.set(a.archetype_id, a)
  }

  hydrateCohort(cohort: RomanEraCohort) {
    this.cohorts.set(cohort.era_id, cohort)
    for (const c of cohort.citizens) {
      if (c.name.includes('iii household')) {
        c.name = c.name.replace(/([A-Za-z]+)iii household\b/g, '$1ii household')
      }
      if (c.ev) {
        for (const ev of c.ev) {
          if (ev[1].includes('iii household')) {
            ev[1] = ev[1].replace(/([A-Za-z]+)iii household\b/g, '$1ii household')
          }
        }
      }
      this.cohortById.set(c.id, c)
    }
    // Build stable generational family buckets grouped by gens_id (sorted chronologically by birth year)
    const byGens = new Map<string, CompactCohortCitizen[]>()
    for (const c of cohort.citizens) {
      const list = byGens.get(c.gens)
      if (list) list.push(c)
      else byGens.set(c.gens, [c])
    }
    const buckets: CompactCohortCitizen[][] = []
    for (const list of byGens.values()) {
      list.sort((a, b) => a.b - b.b || a.id - b.id)
      buckets.push(list)
    }
    buckets.sort((a, b) => a[0].gens.localeCompare(b[0].gens))
    this.eraBuckets.set(cohort.era_id, buckets)
  }

  async loadSummary(): Promise<RomanPopulationSummary | null> {
    if (this.summary) return this.summary
    if (this.loadingSummary) return this.loadingSummary
    if (typeof fetch === 'undefined') return null
    this.loadingSummary = fetch(withBasePath('/worlds/cities/population/rome_demographics_summary.json'))
      .then(r => (r.ok ? (r.json() as Promise<RomanPopulationSummary>) : null))
      .then(data => {
        if (data) this.hydrateSummary(data)
        return data
      })
      .catch(() => null)
    return this.loadingSummary
  }

  async loadEraCohort(eraId: string): Promise<RomanEraCohort | null> {
    const existing = this.cohorts.get(eraId)
    if (existing) return existing
    const inflight = this.loadingCohorts.get(eraId)
    if (inflight) return inflight
    if (typeof fetch === 'undefined') return null
    const p = fetch(withBasePath(`/worlds/cities/population/cohorts/${encodeURIComponent(eraId)}.json`))
      .then(r => (r.ok ? (r.json() as Promise<RomanEraCohort>) : null))
      .then(data => {
        if (data) this.hydrateCohort(data)
        return data
      })
      .catch(() => null)
    this.loadingCohorts.set(eraId, p)
    return p
  }

  eraStatsAt(year: number): RomanEraDemographicSummary | null {
    if (!this.summary?.eras.length) return null
    return this.summary.eras.find(e => year >= e.from_year && year < e.to_year)
      ?? (year < this.summary.eras[0].from_year ? this.summary.eras[0] : this.summary.eras[this.summary.eras.length - 1])
  }

  /**
   * Resolve a real, biologically consistent Roman citizen alive in `year` for a persistent
   * household or crowd slot (`slotSeed`). When `year` moves across decades, the exact same
   * citizen ages; when `year` moves past their death or before their birth, the slot transitions
   * to their child, grandchild, or parent in the same multi-generational family dynasty!
   */
  citizenForSlot(opts: {
    slotSeed: number
    year: number
    eraId: string
    role: string
    body: 'male' | 'female' | 'child'
    district?: string
    occupation?: string
    statusOverride?: Status
  }): CitizenRecord {
    const yr = Math.round(opts.year)
    // 1. If a real microsimulated era cohort is loaded, bind this slot persistently to a stable
    //    gens family bucket so the EXACT SAME Roman citizen ages continuously across years until death,
    //    and then transitions cleanly to their living child / next generation in the same gens!
    const cohort = this.cohorts.get(opts.eraId)
    const buckets = this.eraBuckets.get(opts.eraId)
    // Reserve cohort slots deterministically without crowding 6,800 agents onto 260 repeated names
    const slotTakesCohort = (Math.abs(opts.slotSeed) % 10) < 2
    if (slotTakesCohort && cohort && buckets && buckets.length) {
      const wantSex: 'm' | 'f' | null = opts.body === 'male' ? 'm' : opts.body === 'female' ? 'f' : null
      const wantChild = opts.body === 'child'
      const isConnected = (c: CompactCohortCitizen) =>
        (c.fa !== null && this.cohortById.has(c.fa))
        || (c.mo !== null && this.cohortById.has(c.mo))
        || (c.sp !== null && c.my !== null && yr >= c.my && this.cohortById.has(c.sp))
        || c.ch.some(chId => {
          const ch = this.cohortById.get(chId)
          return ch !== undefined && ch.b <= yr
        })
      const wantEliteRole = opts.role === 'senator' || opts.role === 'noble' || opts.role === 'official'
      const wantLowStatus = opts.role === 'plebeian' || opts.role === 'slave' || opts.role === 'woman'
      const wantMilitaryRole = opts.role === 'legionary' || opts.role === 'soldier' || opts.role === 'guard' || opts.role === 'warrior'
      const matches = (c: CompactCohortCitizen) => {
        if (yr < c.b || yr >= c.d) return false
        const age = yr - c.b
        if (wantChild) return age >= 5 && age <= 14
        if (age < 14) return false
        if (wantMilitaryRole && (c.sex !== 'm' || age < 17 || age > 54)) return false
        if (wantSex && c.sex !== wantSex) return false
        // Never house a Roman consul, senator, or curule magistrate in a plebeian tenement flat or shop slot!
        if (!wantEliteRole && /\bconsul\b|\bsenator\b|\bmagistrat|\bpatrician\b/i.test(c.occ)) return false
        if (wantLowStatus && c.status === 'elite') return false
        return true
      }

      // Probe deterministically from the slot's assigned gens bucket (independent of `yr`!)
      const startBucket = Math.abs(opts.slotSeed) % buckets.length
      const memberOffset = Math.abs(Math.floor(opts.slotSeed / 97))
      let fallbackMatch: CompactCohortCitizen | null = null
      for (let step = 0; step < Math.min(buckets.length, 24); step++) {
        const list = buckets[(startBucket + step) % buckets.length]
        // Within a gens bucket, scan deterministically from the slot's stable anchor offset so a living person stays pinned across years!
        const startM = memberOffset % list.length
        for (let k = 0; k < list.length; k++) {
          const cand = list[(startM + k) % list.length]
          if (!matches(cand)) continue
          if (isConnected(cand)) {
            return this.materializeCohortCitizen(cand, yr, opts.occupation, opts.district)
          }
          if (!fallbackMatch) fallbackMatch = cand
        }
      }
      if (fallbackMatch) {
        return this.materializeCohortCitizen(fallbackMatch, yr, opts.occupation, opts.district)
      }
    }

    // 2. Deterministic multi-generational pedigree synthesis (guaranteed live even before async fetch completes!)
    return this.synthesizeGenerationalCitizen(opts, yr)
  }

  private materializeCohortCitizen(
    c: CompactCohortCitizen,
    year: number,
    occupationOverride?: string,
    districtOverride?: string,
  ): CitizenRecord {
    const age = Math.max(1, year - c.b)
    const gens = this.gensById.get(c.gens)
    const arch = this.archById.get(c.arch)
    const normalizeMaleRomanName = (name: string, sex: 'm' | 'f'): string => {
      if (sex !== 'm') return name
      const parts = name.split(' ')
      if (parts.length >= 2 && /^[A-Z][a-z]+ia$/.test(parts[1])) {
        parts[1] = `${parts[1].slice(0, -1)}us`
        return parts.join(' ')
      }
      return name
    }
    const makeRel = (relId: number | null, relation: RelativeSummary['relation']): RelativeSummary | undefined => {
      if (!relId) return undefined
      const r = this.cohortById.get(relId)
      if (!r) return undefined
      const alive = year >= r.b && year < r.d
      return {
        id: r.code,
        relation,
        name: normalizeMaleRomanName(r.name, r.sex),
        sex: r.sex,
        birthYear: r.b,
        deathYear: r.d,
        occupation: r.occ,
        aliveAtYear: alive,
        ageAtYear: alive ? Math.max(0, year - r.b) : undefined,
      }
    }
    const father = makeRel(c.fa, 'father')
    const mother = makeRel(c.mo, 'mother')
    const spouse = c.my !== null && year >= c.my ? makeRel(c.sp, 'spouse') : undefined
    const children: RelativeSummary[] = []
    for (const chId of c.ch) {
      const ch = this.cohortById.get(chId)
      if (!ch || ch.b > year) continue // Only children already born by `year`!
      const rel = makeRel(chId, 'child')
      if (rel) children.push(rel)
    }
    const siblings: RelativeSummary[] = []
    if (c.fa) {
      for (const other of this.cohortById.values()) {
        if (other.id !== c.id && other.fa === c.fa && other.b <= year) {
          const rel = makeRel(other.id, 'sibling')
          if (rel) siblings.push(rel)
          if (siblings.length >= 4) break
        }
      }
    }
    const grandparents: RelativeSummary[] = []
    if (c.fa) {
      const f = this.cohortById.get(c.fa)
      const gf = f ? makeRel(f.fa, 'grandparent') : undefined
      const gm = f ? makeRel(f.mo, 'grandparent') : undefined
      if (gf) grandparents.push(gf)
      if (gm) grandparents.push(gm)
    }

    const lifeEvents: LifeMilestone[] = c.ev
      .filter(([ey]) => ey <= c.d)
      .map(([ey, ev]) => ({ year: ey, event: ev }))

    const familyParts: string[] = []
    if (spouse) {
      familyParts.push(spouse.aliveAtYear ? `married to ${spouse.name}` : `widowed of ${spouse.name}`)
    } else if (age < 16 && father) {
      familyParts.push(`child of ${father.name}${mother ? ` and ${mother.name}` : ''}`)
    } else {
      familyParts.push('unmarried')
    }
    if (children.length) {
      const livingKids = children.filter(k => k.aliveAtYear).length
      familyParts.push(`${children.length} ${children.length === 1 ? 'child' : 'children'} (${livingKids} living)`)
    }
    if (father && age >= 16) {
      familyParts.push(`${c.sex === 'm' ? 'son' : 'daughter'} of ${father.name}`)
    }

    const cleanName = normalizeMaleRomanName(c.name, c.sex)
    const cleanNomen = c.sex === 'm' && /^[A-Z][a-z]+ia$/.test(c.nomen) ? `${c.nomen.slice(0, -1)}us` : c.nomen

    return {
      id: c.code,
      code: c.code,
      ledgerId: c.id,
      name: cleanName,
      given: c.given,
      nomen: cleanNomen,
      sex: c.sex,
      status: c.status,
      birthYear: c.b,
      deathYear: c.d,
      age,
      lifeStage: lifeStageForAge(age),
      causeOfDeath: c.cause,
      gensId: c.gens,
      gensName: gens?.nomen ?? c.nomen,
      gensTrait: gens?.family_trait,
      roomTradition: gens?.room_tradition,
      generation: c.gen,
      occupation: age < 14 ? 'child' : (occupationOverride ?? c.occ),
      religion: c.rel,
      district: districtOverride ?? c.dist,
      archetypeId: c.arch,
      personality: arch?.personality,
      voiceStyle: arch?.voice_style,
      dailyWorry: arch?.daily_worry,
      typicalFood: arch?.typical_food,
      archetypeSlots: arch?.horae_plan,
      father,
      mother,
      spouse,
      children,
      siblings,
      grandparents,
      marriageYear: c.my ?? undefined,
      manumissionYear: c.man ?? undefined,
      lifeEvents,
      familyLine: familyParts.join('; '),
    }
  }

  private synthesizeGenerationalCitizen(
    opts: {
      slotSeed: number
      year: number
      eraId: string
      role: string
      body: 'male' | 'female' | 'child'
      district?: string
      occupation?: string
      statusOverride?: Status
    },
    year: number,
  ): CitizenRecord {
    // Persistent dynasty root seeded only by slotSeed (independent of year!) so generations form a real continuous chain
    const dynastyRng = makeRng(seedOf('dynasty-root', opts.slotSeed))
    const activeGentes = this.summary?.gentes.filter(g => year >= g.active_from - 80 && year <= g.active_to + 80) ?? []
    const gens = activeGentes.length
      ? activeGentes[Math.floor(dynastyRng() * activeGentes.length)]
      : undefined

    const baseNomen = gens?.nomen ?? (year >= 550
      ? MEDIEVAL_CLANS[Math.floor(dynastyRng() * MEDIEVAL_CLANS.length)]
      : FALLBACK_NOMINA[Math.floor(dynastyRng() * FALLBACK_NOMINA.length)])
    const gensId = gens?.gens_id ?? `gens_${baseNomen.toLowerCase()}`
    const genSpan = 26 // Average Roman generation interval (Saller 1994)
    const offset = dynastyRng.int(0, genSpan - 1)
    // Generation index active at `year` so a person born in this generation is alive at `year`
    const targetAgeBucket = opts.body === 'child' ? 9 : opts.role === 'senator' || opts.role === 'elder' ? 48 : 30
    const genIndex = Math.floor((year - targetAgeBucket + 1100 - offset) / genSpan)
    const genSeed = seedOf('dynasty-gen', opts.slotSeed, genIndex)
    const rng = makeRng(genSeed)

    const sex: 'm' | 'f' = opts.body === 'female' ? 'f' : opts.body === 'male' ? 'm' : rng.chance(0.5) ? 'm' : 'f'
    const status: Status = opts.statusOverride ?? (
      opts.role === 'senator' || opts.role === 'noble' || opts.role === 'official' ? 'elite'
        : opts.role === 'citizen' ? 'citizen'
          : opts.role === 'slave' ? 'enslaved'
            : opts.role === 'priest' || opts.role === 'monk' || opts.role === 'clergy' ? 'clergy'
              : rng.chance(0.28) ? 'freed' : 'commoner'
    )

    // Compute biologically realistic birthYear & deathYear bracketing `year`
    const rawBirth = -1100 + offset + genIndex * genSpan + rng.int(-4, 4)
    // Ensure birthYear <= year - (child ? 5 : 15) and deathYear > year
    const birthYear = Math.min(year - (opts.body === 'child' ? 5 : 15), Math.max(year - (opts.body === 'child' ? 13 : 68), rawBirth))
    const age = Math.max(1, year - birthYear)
    const remaining = age < 14 ? rng.int(12, 48) : age < 45 ? rng.int(8, 34) : rng.int(3, 18)
    const deathYear = year + Math.max(2, Math.min(84 - age, remaining))
    const ageAtDeath = deathYear - birthYear

    const formatPersonName = (pRng: ReturnType<typeof makeRng>, pSex: 'm' | 'f', pStatus: Status, pYear: number, fatherGiven?: string) => {
      if (pYear >= 550) {
        const g = pRng.pick(pSex === 'm' ? MEDIEVAL_M : MEDIEVAL_F)
        if (pStatus === 'elite') return { full: `${g} ${baseNomen}`, given: g, nomen: baseNomen }
        return { full: `${g} di ${fatherGiven ?? pRng.pick(MEDIEVAL_M)}`, given: g, nomen: baseNomen }
      }
      if (pStatus === 'enslaved') {
        const g = pRng.pick(pSex === 'm' ? FALLBACK_SERVILE_M : FALLBACK_SERVILE_F)
        return { full: `${g} of the ${pluralGens(baseNomen)} household`, given: g, nomen: baseNomen }
      }
      const activeNomen = pYear >= 212 && pYear < 340 && (pStatus === 'commoner' || pStatus === 'freed') && pRng.chance(0.32)
        ? 'Aurelius'
        : pYear >= 324 && pYear < 550 && (pStatus === 'elite' || pStatus === 'citizen') && pRng.chance(0.22)
          ? 'Flavius'
          : baseNomen
      if (pSex === 'f') {
        const fem = femNomen(activeNomen)
        const cogPool = pStatus === 'freed' ? FALLBACK_SERVILE_F : (gens?.cognomina_f.length ? gens.cognomina_f : FALLBACK_COGNOMINA_F)
        let cog = pRng.pick(cogPool)
        if (cog === fem) cog = pRng.pick(FALLBACK_COGNOMINA_F)
        return { full: `${fem} ${cog}`, given: cog, nomen: activeNomen }
      }
      const prae = pRng.pick(gens?.praenomina_m.length ? gens.praenomina_m : FALLBACK_PRAENOMINA)
      const cogPool = pStatus === 'freed' ? FALLBACK_SERVILE_M : (gens?.cognomina_m.length ? gens.cognomina_m : FALLBACK_COGNOMINA_M)
      let cog = pRng.pick(cogPool)
      if (cog.toLowerCase() === activeNomen.toLowerCase()) cog = pRng.pick(FALLBACK_COGNOMINA_M)
      if (pYear >= 300 && pRng.chance(0.5)) return { full: `${activeNomen} ${cog}`, given: cog, nomen: activeNomen }
      return { full: `${prae} ${activeNomen} ${cog}`, given: prae, nomen: activeNomen }
    }

    // Father & mother from generation `genIndex - 1`
    const fRng = makeRng(seedOf('dynasty-father', opts.slotSeed, genIndex - 1))
    const mRng = makeRng(seedOf('dynasty-mother', opts.slotSeed, genIndex - 1))
    const fBirth = birthYear - fRng.int(24, 34)
    const fDeath = Math.max(birthYear + 1, fBirth + fRng.int(36, 68))
    const mBirth = birthYear - mRng.int(18, 28)
    const mDeath = Math.max(birthYear + 2, mBirth + mRng.int(32, 66))
    const fName = formatPersonName(fRng, 'm', status === 'enslaved' ? 'enslaved' : status, fBirth + 20)
    const motherNomen = mRng.pick(FALLBACK_NOMINA)
    const mName = year >= 550
      ? { full: `${mRng.pick(MEDIEVAL_F)} di ${mRng.pick(MEDIEVAL_M)}`, given: mRng.pick(MEDIEVAL_F), nomen: motherNomen }
      : { full: `${femNomen(motherNomen)} ${mRng.pick(FALLBACK_COGNOMINA_F)}`, given: femNomen(motherNomen), nomen: motherNomen }

    const selfName = formatPersonName(rng, sex, status, birthYear + 15, fName.given)
    const father: RelativeSummary = {
      id: `dyn_${opts.slotSeed}_g${genIndex - 1}_f`,
      relation: 'father',
      name: fName.full,
      sex: 'm',
      birthYear: fBirth,
      deathYear: fDeath,
      occupation: opts.occupation ?? 'artisan',
      aliveAtYear: year >= fBirth && year < fDeath,
      ageAtYear: year >= fBirth && year < fDeath ? year - fBirth : undefined,
    }
    const mother: RelativeSummary = {
      id: `dyn_${opts.slotSeed}_g${genIndex - 1}_m`,
      relation: 'mother',
      name: mName.full,
      sex: 'f',
      birthYear: mBirth,
      deathYear: mDeath,
      occupation: status === 'elite' ? 'matrona' : 'keeper of the household',
      aliveAtYear: year >= mBirth && year < mDeath,
      ageAtYear: year >= mBirth && year < mDeath ? year - mBirth : undefined,
    }

    // Grandparents (generation `genIndex - 2`)
    const gpRng = makeRng(seedOf('dynasty-gp', opts.slotSeed, genIndex - 2))
    const gfBirth = fBirth - gpRng.int(24, 32)
    const gfDeath = Math.max(fBirth + 2, gfBirth + gpRng.int(40, 70))
    const gfName = formatPersonName(gpRng, 'm', status === 'enslaved' ? 'enslaved' : status, gfBirth + 20)
    const grandparents: RelativeSummary[] = [{
      id: `dyn_${opts.slotSeed}_g${genIndex - 2}_gf`,
      relation: 'grandparent',
      name: gfName.full,
      sex: 'm',
      birthYear: gfBirth,
      deathYear: gfDeath,
      occupation: 'paterfamilias',
      aliveAtYear: year >= gfBirth && year < gfDeath,
      ageAtYear: year >= gfBirth && year < gfDeath ? year - gfBirth : undefined,
    }]

    // Spouse & children (if married age reached)
    let spouse: RelativeSummary | undefined
    let marriageYear: number | undefined
    const children: RelativeSummary[] = []
    const minMarry = sex === 'f' ? 18 : 23
    if (age >= minMarry && status !== 'clergy' && rng.chance(0.76)) {
      const spRng = makeRng(seedOf('dynasty-spouse', opts.slotSeed, genIndex))
      marriageYear = birthYear + spRng.int(minMarry, Math.min(age, minMarry + 9))
      const spSex: 'm' | 'f' = sex === 'm' ? 'f' : 'm'
      const spBirth = spSex === 'f' ? birthYear + spRng.int(2, 7) : birthYear - spRng.int(2, 7)
      const spDeath = Math.max(marriageYear + 3, spBirth + spRng.int(34, 68))
      const spNomen = spRng.pick(FALLBACK_NOMINA)
      const spFull = year >= 550
        ? `${spRng.pick(spSex === 'm' ? MEDIEVAL_M : MEDIEVAL_F)} di ${spRng.pick(MEDIEVAL_M)}`
        : spSex === 'f'
          ? `${femNomen(spNomen)} ${spRng.pick(FALLBACK_COGNOMINA_F)}`
          : `${spRng.pick(FALLBACK_PRAENOMINA)} ${spNomen} ${spRng.pick(FALLBACK_COGNOMINA_M)}`
      spouse = {
        id: `dyn_${opts.slotSeed}_g${genIndex}_sp`,
        relation: 'spouse',
        name: spFull,
        sex: spSex,
        birthYear: spBirth,
        deathYear: spDeath,
        occupation: spSex === 'f' ? (status === 'elite' ? 'matrona' : 'weaver') : (opts.occupation ?? 'citizen'),
        aliveAtYear: year >= spBirth && year < spDeath,
        ageAtYear: year >= spBirth && year < spDeath ? year - spBirth : undefined,
      }
      const kidCount = Math.min(4, Math.max(0, Math.floor((year - marriageYear) / 3)))
      for (let k = 0; k < kidCount; k++) {
        const kRng = makeRng(seedOf('dynasty-child', opts.slotSeed, genIndex + 1, k))
        const kb = marriageYear + 1 + k * kRng.int(2, 3)
        if (kb > year) break
        const kd = kb + kRng.int(18, 62)
        const kSex: 'm' | 'f' = kRng.chance(0.5) ? 'm' : 'f'
        const kName = formatPersonName(kRng, kSex, status === 'freed' ? 'citizen' : status, kb + 12, sex === 'm' ? selfName.given : spFull.split(' ')[0])
        children.push({
          id: `dyn_${opts.slotSeed}_g${genIndex + 1}_c${k}`,
          relation: 'child',
          name: kName.full,
          sex: kSex,
          birthYear: kb,
          deathYear: kd,
          occupation: year - kb < 14 ? 'child' : (opts.occupation ?? 'apprentice'),
          aliveAtYear: year >= kb && year < kd,
          ageAtYear: year >= kb && year < kd ? year - kb : undefined,
        })
      }
    }

    // Sibling from same parents
    const sibRng = makeRng(seedOf('dynasty-sib', opts.slotSeed, genIndex))
    const siblings: RelativeSummary[] = []
    if (sibRng.chance(0.68)) {
      const sb = birthYear + (sibRng.chance(0.5) ? -3 : 3)
      const sd = sb + sibRng.int(22, 62)
      const sSex: 'm' | 'f' = sibRng.chance(0.5) ? 'm' : 'f'
      const sName = formatPersonName(sibRng, sSex, status, sb + 15, fName.given)
      if (sb <= year) {
        siblings.push({
          id: `dyn_${opts.slotSeed}_g${genIndex}_sib`,
          relation: 'sibling',
          name: sName.full,
          sex: sSex,
          birthYear: sb,
          deathYear: sd,
          occupation: year - sb < 14 ? 'child' : (opts.occupation ?? 'artisan'),
          aliveAtYear: year >= sb && year < sd,
          ageAtYear: year >= sb && year < sd ? year - sb : undefined,
        })
      }
    }

    const causeOfDeath = ageAtDeath >= 62
      ? 'old age'
      : ROMAN_CRISES.find(c => deathYear >= c.from && deathYear <= c.to)?.label ?? rng.pick(['tertian malaria fever', 'winter lung fever', 'autumnal flux'])

    const religion = year < 150
      ? 'Roman Civic & Household Lares'
      : year < 313
        ? rng.chance(0.22) ? 'Early Christian (House-Church)' : 'Traditional Roman & Lares'
        : year < 391
          ? rng.chance(0.65) ? 'Nicene Christian' : 'Traditional Roman Cult'
          : 'Nicene Christian'

    // Match a Gemini archetype if loaded!
    const archCandidates = this.summary?.archetypes.filter(a => a.sex === sex && (a.status === status || a.life_stage === lifeStageForAge(age))) ?? []
    const arch = archCandidates.length ? archCandidates[Math.abs(genSeed) % archCandidates.length] : undefined

    const lifeEvents: LifeMilestone[] = [{ year: birthYear, event: `Born in ${opts.district ?? 'Rome'}` }]
    if (ageAtDeath >= 15) {
      lifeEvents.push({
        year: birthYear + (sex === 'm' ? 16 : 14),
        event: sex === 'm' && (status === 'elite' || status === 'citizen') && birthYear + 16 >= -625 && birthYear + 16 < 476
          ? 'Assumed the toga virilis in the Forum'
          : `Began work as ${opts.occupation ?? arch?.occupation ?? 'artisan'}`,
      })
    }
    if (marriageYear && spouse) lifeEvents.push({ year: marriageYear, event: `Married ${spouse.name}` })
    for (const cr of ROMAN_CRISES) {
      if (birthYear + 6 <= cr.from && deathYear > cr.to) {
        lifeEvents.push({ year: cr.from, event: `Survived the ${cr.label}` })
        break
      }
    }
    lifeEvents.push({ year: deathYear, event: `Died aged ${ageAtDeath} (${causeOfDeath})` })

    const familyParts: string[] = []
    if (spouse) familyParts.push(spouse.aliveAtYear ? `married to ${spouse.name}` : `widowed of ${spouse.name}`)
    else if (age < 15) familyParts.push(`child of ${father.name} and ${mother.name}`)
    else familyParts.push('unmarried')
    if (children.length) familyParts.push(`${children.length} ${children.length === 1 ? 'child' : 'children'}`)
    if (age >= 15) familyParts.push(`${sex === 'm' ? 'son' : 'daughter'} of ${father.name}`)

    const code = `dyn_${Math.abs(opts.slotSeed).toString(36)}_g${genIndex}`
    return {
      id: code,
      code,
      name: selfName.full,
      given: selfName.given,
      nomen: selfName.nomen,
      sex,
      status,
      birthYear,
      deathYear,
      age,
      lifeStage: lifeStageForAge(age),
      causeOfDeath,
      gensId,
      gensName: baseNomen,
      gensTrait: gens?.family_trait,
      roomTradition: gens?.room_tradition,
      generation: Math.max(1, genIndex + 30),
      occupation: age < 14 ? 'child' : (opts.occupation ?? arch?.occupation ?? 'artisan'),
      religion,
      district: opts.district,
      archetypeId: arch?.archetype_id,
      personality: arch?.personality,
      voiceStyle: arch?.voice_style,
      dailyWorry: arch?.daily_worry,
      typicalFood: arch?.typical_food,
      archetypeSlots: arch?.horae_plan,
      father,
      mother,
      spouse,
      children,
      siblings,
      grandparents,
      marriageYear,
      lifeEvents,
      familyLine: familyParts.join('; '),
    }
  }
}

export function citizenToPerson(c: CitizenRecord, home: string, homeShown: string, work?: string, workShown?: string): Person {
  return {
    name: c.name,
    given: c.given,
    sex: c.sex,
    age: c.age,
    status: c.status,
    occupation: c.occupation,
    family: c.familyLine,
    familyShown: c.familyLine,
    home,
    homeShown,
    work,
    workShown,
    citizen: c,
  }
}

export function formatLifespan(c: Pick<CitizenRecord, 'birthYear' | 'deathYear' | 'age' | 'causeOfDeath'>): string {
  return `Born ${formatYear(c.birthYear)} – Died ${formatYear(c.deathYear)} (aged ${c.deathYear - c.birthYear}, ${c.causeOfDeath})`
}
