// Deterministic, clock-synced Roman Social Graph, Personal Inventory, Factions/Vici,
// Calendar-Driven Closed-Loop Economy, and 3D Physical Social-Clustering Engine.
//
// Built directly over the living Crowd agents, their 24-hour DayPlanStop schedules, standing trade
// lots, supply-chain flows, and the shared Roman calendar day. Because every social edge, personal
// item, coin purse / barter balance, shop stock level, delivery, purchase, wage, sportula handout,
// faction allegiance, salutatio queue, walking escort, and face-to-face street encounter is compiled
// deterministically from `(year, calendar, crowd, schedules, flows)` and evaluated purely at
// `hour ∈ [0, 24)`:
//   1. Any two visitors viewing the same year on the shared Rome clock see the exact same purses,
//      inventories, shop stock levels, prices, social ties, clusters, and daily transactions.
//   2. Jumping to any year (same era or across eras) is 100% path-independent and automatically
//      adapts Iron Age barter, Roman coinage, guild collegia, factions, Mare Clausum seasonality,
//      crisis inflation, and household inventories without anachronism.
import type { DayPlanStop } from './dayPlan'
import type { CitizenRecord } from './demographics'
import type { Flow } from './economy'
import type { NpcMicroBehavior } from './npcBehavior'
import type { RealityEconomyModifiers } from './realityTypes'
import { romanCalendarFor, scaleRomanHora, type RomanCalendarDay } from './romanCalendar'
import { GOODS, seedOf, type Status } from './society'

export type SocialRelationKind =
  | 'patron'
  | 'client'
  | 'kin'
  | 'collegium'
  | 'coworker'
  | 'neighbor'
  | 'regular'
  | 'friend'
  | 'creditor'
  | 'debtor'
  | 'rival'

export type CarriedPropKind = 'none' | 'basket' | 'amphora' | 'scroll' | 'sack' | 'lantern' | 'bread' | 'cup'

export interface SocialEdge {
  targetIndex: number
  targetName: string
  targetOccupation: string
  targetRole: string
  relation: SocialRelationKind
  label: string
  /** -100 (bitter rival) to +100 (close kin/patron) */
  affinity: number
  sharedPlace?: string
  debtBase?: number
}

export interface InventoryItem {
  id: string
  name: string
  category: 'gear' | 'tool' | 'food' | 'good' | 'cargo' | 'token' | 'heirloom'
  qty: number
  goodId?: string
  acquiredAt?: number
  source?: string
}

export type EconomicEventKind =
  | 'sportula'
  | 'dole'
  | 'purchase'
  | 'meal'
  | 'sale'
  | 'delivery'
  | 'wage'
  | 'stipendium'
  | 'bank_service'
  | 'grooming'
  | 'bath_fee'
  | 'offering'
  | 'rent'

export interface EconomicEvent {
  hour: number
  kind: EconomicEventKind
  /** Signed delta in base sestertius-quarter units (4 units = 1 Imperial HS) for this actor */
  deltaBase: number
  formattedAmount: string
  summary: string
  counterpartyIndex?: number
  counterpartyName?: string
  lotIndex?: number
  goodId?: string
  qty?: number
  stockout?: boolean
}

export interface SocialEncounter {
  hour: number
  withIndex: number
  withName: string
  relation: SocialRelationKind
  place: string
  note: string
}

export interface CoinageSystem {
  id: string
  eraLabel: string
  majorUnit: string
  minorUnit: string
  /** Multiplier applied to base HS-quarter units for nominal period pricing */
  inflationMultiplier: number
  crisisLabel?: string
  crisisMultiplier: number
}

export interface SalutatioPlan {
  patronIndex: number
  patronName: string
  patronHomeNode: number
  fromHour: number
  toHour: number
  queueSlot: number
}

export interface EscortPlan {
  patronIndex: number
  patronName: string
  followRank: 1 | 2
}

export interface OutdoorEncounterCluster {
  partnerIndex: number
  partnerName: string
  relation: SocialRelationKind
  anchorNode: number
  place: string
  fromHour: number
  toHour: number
  side: -1 | 1
  slotOffset: number
}

export type SocialCircleKind = 'gossip' | 'orator' | 'tavern' | 'games'

export interface SocialCircleCluster {
  circleId: number
  kind: SocialCircleKind
  anchorNode: number
  place: string
  fromHour: number
  toHour: number
  memberIndices: number[]
  slotIndex: number
  ringSeed: number
}

export interface AgentEconomySnapshot {
  agentIndex: number
  coinage: CoinageSystem
  calendar: RomanCalendarDay
  purseBase: number
  purseFormatted: string
  earnedTodayBase: number
  earnedTodayFormatted: string
  spentTodayBase: number
  spentTodayFormatted: string
  wealthTier: 'destitute' | 'modest' | 'comfortable' | 'prosperous' | 'patrician'
  collegium?: string
  faction?: string
  vicus?: string
  debtSummary?: string
  items: InventoryItem[]
  socialGraph: SocialEdge[]
  ledgerToday: EconomicEvent[]
  encountersToday: SocialEncounter[]
}

export interface ShopStockEntry {
  goodId: string
  label: string
  qty: number
  capacity: number
  unitPriceBase: number
  unitPriceFormatted: string
  color: string
}

export interface ShopEconomySnapshot {
  lotIndex: number
  tradeId: string
  tradeLabel: string
  coinage: CoinageSystem
  calendar: RomanCalendarDay
  treasuryBase: number
  treasuryFormatted: string
  revenueTodayBase: number
  revenueTodayFormatted: string
  salesToday: number
  stockoutsToday: number
  deliveriesToday: number
  stock: ShopStockEntry[]
  staff: { index: number; name: string; occupation: string }[]
  regulars: { index: number; name: string; occupation: string }[]
  recentEvents: EconomicEvent[]
}

export interface RomanMilitaryProfile {
  corpsId: string
  corpsName: string
  unitName: string
  rankTitle: string
  occupation: string
  equipmentName: string
  dailyStipendiumBase: number
  treasuryName: string
  nightDutyBias: number
}

export interface CityMilitaryCorpsCount {
  corpsId: string
  corpsName: string
  agents: number
  estimatedStrength: number
  payTier: string
}

export interface CityGovernanceMilitaryOverview {
  regimeLabel: string
  commanderTitle: string
  treasuryName: string
  customsTaxLabel: string
  annonaOfficeName: string | null
  estimatedGarrisonStrength: number
  garrisonAgents: number
  corpsBreakdown: CityMilitaryCorpsCount[]
  doctrineNote: string
}

export interface CityEconomySummary {
  year: number
  hour: number
  coinage: CoinageSystem
  calendar: RomanCalendarDay
  activeCitizens: number
  activeShops: number
  socialEdgeCount: number
  transactionsToday: number
  deliveriesToday: number
  encountersToday: number
  stockoutsToday: number
  salutatioQueues: number
  escortRetainers: number
  outdoorClusterPairs: number
  socialCircles: number
  totalTradeVolumeFormatted: string
  priceIndexPct: number
  topGoods: { goodId: string; label: string; sales: number; unitPriceFormatted: string }[]
  /** Fiscal & state administration pulse */
  treasuryName: string
  customsTaxLabel: string
  customsRevenueTodayBase: number
  customsRevenueTodayFormatted: string
  militaryPayrollTodayBase: number
  militaryPayrollTodayFormatted: string
  bankingVolumeTodayBase: number
  bankingVolumeTodayFormatted: string
  annonaOfficeName: string | null
  annonaRationsToday: number
  garrisonCount: number
  corpsBreakdown: CityMilitaryCorpsCount[]
  governance: CityGovernanceMilitaryOverview
}

export interface LivingWorldAgentInput {
  index: number
  seed: number
  role: string
  body: 'male' | 'female' | 'child'
  absent: boolean
  lot: number
  homeNode?: number
  homeX: number
  homeZ: number
  district?: string
  work: { node: number; lot: number; label: string; labelShown: string; occupation: string } | null
  flow: number
  schedule: DayPlanStop[]
  citizen?: CitizenRecord
}

export interface LivingWorldShopInput {
  lot: number
  node: number
  x: number
  z: number
  tradeId: string
  tradeLabel: string
  sells: string[]
  needs: string[]
  label: string
}

// --- Deterministic hashing helpers ---------------------------------------------------------------

function hashU32(seed: number, salt: number): number {
  let x = (seed ^ Math.imul(salt | 0, 0x9e3779b1)) >>> 0
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0
  return (x ^ (x >>> 16)) >>> 0
}

function hashUnit(seed: number, salt: number): number {
  return hashU32(seed, salt) / 4294967296
}

// --- Historical Roman Coinage, Barter, Crisis Shocks & Prices ------------------------------------
// Base unit = 1 Imperial `as` (= 1/4 sestertius = 1/16 denarius).
// Historical anchor prices (Duncan-Jones 1982; Scheidel 2010):
//   Bread loaf = 2 asses (0.5 HS), Wine sextarius = 4 asses (1 HS), Hot meal = 4 asses (1 HS),
//   Bath fee = 1 as (0.25 HS / quadrans), Olive oil = 8 asses (2 HS), Meat/fish = 6 asses (1.5 HS),
//   Laborer daily wage = 14 asses (3.5 HS), Artisan wage = 28 asses (7 HS), Sportula = 25 asses (6.25 HS).

const GOOD_BASE_ASSES: Record<string, number> = {
  grain: 3,
  flour: 3,
  bread: 2,
  wine: 4,
  oil: 8,
  water: 1,
  fish: 6,
  meat: 7,
  produce: 3,
  cloth: 22,
  pottery: 5,
  metal: 18,
  timber: 14,
  stone: 16,
  fuel: 4,
  books: 20,
  luxuries: 44,
  coffee: 6,
  goods: 8,
}

const SEASONAL_SHIPPED_GOODS = new Set(['grain', 'flour', 'bread', 'oil', 'wine', 'luxuries', 'produce'])
const MARITIME_HARBOR_GOODS = new Set(['grain', 'oil', 'wine', 'luxuries', 'stone', 'cloth', 'fish'])
const RURAL_NUNDINAE_GOODS = new Set(['produce', 'meat', 'grain', 'bread', 'cloth', 'wine', 'fuel'])

const GOOD_ITEM_NAMES: Record<string, string[]> = {
  bread: ['Panis quadratus (hearth loaf)', 'Spelt & sesame loaves', 'Warm bakery flatbread'],
  flour: ['Sack of milled emmer flour', 'Fine siligo wheat meal'],
  grain: ['Modius of African wheat', 'Grain measure in linen sack'],
  wine: ['Sextarius of Sabine table wine', 'Pitch-sealed Campanian wine jug', 'Spiced mulsum wine flask'],
  oil: ['Terracotta flask of olive oil', 'Pressed Baetican lamp oil'],
  water: ['Sealed spring-water pitcher', 'Aqueduct amphora'],
  fish: ['Salted mackerel & garum jar', 'Fresh Tiber mullet wrapped in leaves'],
  meat: ['Lucanian pork sausages', 'Salted ham cut in cloth'],
  produce: ['Basket of figs, olives & leeks', 'Fresh greens, lentils & onions', 'Pomegranates & orchard apples'],
  cloth: ['Dyed wool tunic cloth', 'Stitched leather caligae sandals', 'Bleached linen cloak'],
  pottery: ['Red-slip terracotta oil lamp', 'Cooking olla & pitcher', 'Samian ware bowl'],
  metal: ['Forged iron nails & hinges', 'Bronze clasp & repair rivets', 'Sharpened iron knife'],
  timber: ['Seasoned oak beams', 'Split pine joinery planks'],
  stone: ['Dressed travertine blocks', 'Lime mortar & roof tiles'],
  fuel: ['Bundle of dry oak charcoal', 'Kindling faggots'],
  books: ['Copied papyrus roll', 'Wax-coated writing tablets', 'Ink reed & parchment quire'],
  luxuries: ['Glass phial of Syrian myrrh', 'Cinnamon & frankincense packet', 'Fine blown-glass beaker'],
  coffee: ['Roasted coffee & sugar tin'],
  goods: ['Wrapped market parcel'],
}

const IRON_AGE_ITEM_NAMES: Record<string, string[]> = {
  bread: ['Unleavened spelt hearth-cake', 'Ash-baked emmer flatbread'],
  flour: ['Coarse stone-ground spelt meal', 'Woven sack of hulled emmer'],
  grain: ['Basket of upland emmer wheat', 'Parched barley & spelt measure'],
  wine: ['Clay jar of wild grape must', 'Fermented honey mead flask'],
  oil: ['Pressed olive-oil clay cruet', 'Rendered sheep tallow jar'],
  water: ['Impasto clay water pitcher', 'River-spring gourd'],
  fish: ['Smoked Tiber mullet bundle', 'Dried river eels on reed cord'],
  meat: ['Salted mutton shoulder', 'Smoked boar haunch in wool wrap'],
  produce: ['Woven basket of broad beans & figs', 'Wild greens, hazelnuts & leeks'],
  cloth: ['Homespun unbleached sheep wool', 'Tanned goat hide & sinew cord'],
  pottery: ['Hand-coiled dark impasto cooking olla', 'Burnished clay hearth bowl'],
  metal: ['Cast bronze fibula clasp', 'Hammered bronze sickle blade'],
  timber: ['Split oak palisade poles', 'Seasoned ash spear shafts'],
  stone: ['Volcanic tufa hearth stones', 'River-worn grinding quern'],
  fuel: ['Faggot of dry oak & brushwood', 'Charcoal basket'],
  goods: ['Tiber salt cake wrapped in reeds', 'Wool & salt barter bundle'],
}

const HISTORICAL_CRISES: { from: number; to: number; label: string; mult: number; goods?: Record<string, number> }[] = [
  { from: -390, to: -387, label: 'Gallic Sack of Rome', mult: 1.85, goods: { grain: 2.4, bread: 2.3, timber: 1.9 } },
  { from: -218, to: -201, label: 'Second Punic War', mult: 1.45, goods: { grain: 1.8, metal: 1.9, meat: 1.6 } },
  { from: 64, to: 67, label: 'Great Fire of Rome (64 CE)', mult: 1.65, goods: { timber: 2.2, stone: 2.0, bread: 1.9, fuel: 1.7 } },
  { from: 165, to: 181, label: 'Antonine Plague', mult: 1.4, goods: { luxuries: 1.8, grain: 1.5, produce: 1.45 } },
  { from: 249, to: 263, label: 'Plague of Cyprian', mult: 1.55, goods: { grain: 1.7, oil: 1.6, wine: 1.45 } },
  { from: 410, to: 413, label: 'Visigothic Sack of Rome (410 CE)', mult: 2.15, goods: { grain: 2.6, bread: 2.5, oil: 2.1 } },
  { from: 455, to: 458, label: 'Vandal Sack of Rome (455 CE)', mult: 1.95, goods: { grain: 2.3, oil: 2.0, wine: 1.8 } },
  { from: 537, to: 556, label: 'Gothic Wars & Aqueduct Cut', mult: 2.25, goods: { water: 3.0, bread: 2.4, grain: 2.5, cloth: 1.9 } },
  { from: 1348, to: 1351, label: 'Black Death', mult: 1.7, goods: { luxuries: 2.1, grain: 1.65, cloth: 1.5 } },
]

export function coinageForYear(year: number, calendar?: RomanCalendarDay): CoinageSystem {
  const yr = Math.round(year)
  const crisis = HISTORICAL_CRISES.find(c => yr >= c.from && yr <= c.to)
  const seasonalNoise = 0.94 + hashUnit(seedOf('rome-prices', yr), 11) * 0.12
  const calMult = calendar?.mareClausum ? calendar.grainPriceMult : 1.0
  const crisisMultiplier = Number(((crisis?.mult ?? 1.0) * seasonalNoise * (calendar?.mareClausum ? 1.0 + (calMult - 1.0) * 0.55 : 1.0)).toFixed(2))
  const crisisLabel = crisis?.label ?? (calendar?.mareClausum ? 'Mare Clausum (Winter Shipping Closure)' : undefined)

  if (yr < -625) {
    return {
      id: 'barter',
      eraLabel: 'Iron Age Pastoral Barter (Spelt, Salt & Flocks)',
      majorUnit: 'spelt measures',
      minorUnit: 'salt cakes',
      inflationMultiplier: 1,
      crisisLabel,
      crisisMultiplier,
    }
  }
  if (yr < -269) {
    return {
      id: 'aes_rude',
      eraLabel: 'Archaic Bronze Bullion (Aes Rude)',
      majorUnit: 'librae aeris',
      minorUnit: 'unciae',
      inflationMultiplier: 1,
      crisisLabel,
      crisisMultiplier,
    }
  }
  if (yr < -211) {
    return {
      id: 'aes_grave',
      eraLabel: 'Early Republican Cast Bronze (Aes Grave)',
      majorUnit: 'asses',
      minorUnit: 'quadrantes',
      inflationMultiplier: 1,
      crisisLabel,
      crisisMultiplier,
    }
  }
  if (yr < 274) {
    return {
      id: 'imperial_hs',
      eraLabel: yr < -27 ? 'Republican Denarius & Sestertius' : 'Imperial Sestertius (HS) & Denarius',
      majorUnit: 'HS',
      minorUnit: 'asses',
      inflationMultiplier: yr >= 235 ? 2.4 : yr >= 193 ? 1.45 : 1.0,
      crisisLabel,
      crisisMultiplier,
    }
  }
  if (yr < 312) {
    return {
      id: 'diocletian_dc',
      eraLabel: 'Tetrarchic Denarii Communes (Price Edict)',
      majorUnit: 'd.c.',
      minorUnit: 'nummi',
      inflationMultiplier: 32,
      crisisLabel,
      crisisMultiplier,
    }
  }
  if (yr < 554) {
    return {
      id: 'solidus',
      eraLabel: 'Late Antique Solidus & Folles',
      majorUnit: 'solidi',
      minorUnit: 'folles',
      inflationMultiplier: 1.2,
      crisisLabel,
      crisisMultiplier,
    }
  }
  return {
    id: 'medieval_denari',
    eraLabel: yr >= 1252 ? 'Medieval Roman Soldi & Florins' : 'Medieval Roman Denari & Soldi',
    majorUnit: 'soldi',
    minorUnit: 'denari',
    inflationMultiplier: 1.15,
    crisisLabel,
    crisisMultiplier,
  }
}

export function formatPeriodMoney(baseAsses: number, coinage: CoinageSystem): string {
  const sign = baseAsses < 0 ? '-' : ''
  const abs = Math.abs(baseAsses) * coinage.inflationMultiplier
  switch (coinage.id) {
    case 'barter': {
      // Pre-monetary Iron Age barter units: salt cakes & woven spelt measures (zero coins!)
      if (abs < 0.5) return '0 salt cakes'
      const measures = abs / 8
      if (measures >= 1) {
        const whole = Number(measures.toFixed(1))
        return `${sign}${whole} ${whole === 1 ? 'spelt measure' : 'spelt measures'}`
      }
      const cakes = Math.max(1, Math.round(abs * 0.5))
      return `${sign}${cakes} ${cakes === 1 ? 'salt cake' : 'salt cakes'}`
    }
    case 'aes_rude': {
      const librae = abs / 12
      if (librae >= 1) return `${sign}${librae.toFixed(1)} librae aeris`
      return `${sign}${Math.max(1, Math.round(abs))} unciae bronze`
    }
    case 'aes_grave': {
      return `${sign}${Math.round(abs)} asses`
    }
    case 'imperial_hs': {
      const hs = abs / 4
      if (hs >= 40) return `${sign}${Math.round(hs)} HS (${Math.round(hs / 4)} denarii)`
      if (hs >= 1) return `${sign}${Number(hs.toFixed(2))} HS`
      return `${sign}${Math.max(1, Math.round(abs))} asses`
    }
    case 'diocletian_dc': {
      return `${sign}${Math.max(1, Math.round(abs)).toLocaleString()} d.c.`
    }
    case 'solidus': {
      const folles = Math.round(abs * 1.5)
      if (folles >= 288) {
        const sol = Math.floor(folles / 288)
        const rem = Math.round((folles % 288) / 12)
        return rem > 0 ? `${sign}${sol} ${sol === 1 ? 'solidus' : 'solidi'}, ${rem} siliquae` : `${sign}${sol} ${sol === 1 ? 'solidus' : 'solidi'}`
      }
      return `${sign}${Math.max(1, folles)} folles`
    }
    default: {
      // 12 denari = 1 soldo, 20 soldi = 1 lira
      const denari = Math.max(1, Math.round(abs))
      if (denari >= 240) {
        const lire = Math.floor(denari / 240)
        const sol = Math.floor((denari % 240) / 12)
        return sol > 0 ? `${sign}${lire} lire, ${sol} soldi` : `${sign}${lire} lire`
      }
      if (denari >= 12) {
        const sol = Math.floor(denari / 12)
        const rem = denari % 12
        return rem > 0 ? `${sign}${sol} soldi, ${rem} d.` : `${sign}${sol} soldi`
      }
      return `${sign}${denari} denari`
    }
  }
}

function unitPriceBaseFor(
  goodId: string,
  year: number,
  coinage: CoinageSystem,
  calendar: RomanCalendarDay,
  lotSeed = 0,
  realityMod?: RealityEconomyModifiers,
): number {
  const base = GOOD_BASE_ASSES[goodId] ?? 5
  const crisis = HISTORICAL_CRISES.find(c => year >= c.from && year <= c.to)
  const seasonalMult = SEASONAL_SHIPPED_GOODS.has(goodId) ? calendar.grainPriceMult : 1.0
  const realityMult = realityMod
    ? realityMod.priceMultiplier * (realityMod.goodPriceMultipliers[goodId] ?? 1.0)
    : 1.0
  const goodMult = (crisis?.goods?.[goodId] ?? (crisis?.mult ?? 1.0)) * seasonalMult * realityMult
  const shopVar = 0.88 + hashUnit(lotSeed, goodId.charCodeAt(0) * 31) * 0.24
  return Math.max(1, Math.round(base * goodMult * shopVar))
}

function vicusFor(agent: LivingWorldAgentInput, year: number): string {
  const dist = agent.district?.trim()
  if (year < -625) {
    const pagi = ['Pagus Palatinus', 'Pagus Quirinalis', 'Pagus Velia', 'Pagus Esquilinus', 'Vicus Vadi Tiberis']
    return dist ? `Pagus ${dist}` : pagi[hashU32(agent.seed, 601) % pagi.length]
  }
  if (year >= 550) {
    const rioni = ['Rione Monti', 'Rione Trastevere', 'Rione Ponte', 'Rione Parione', 'Rione Regola', 'Rione Campitelli', 'Rione Borgo']
    return dist ? `Rione ${dist}` : rioni[hashU32(agent.seed, 603) % rioni.length]
  }
  const vici = [
    'Vicus Patricius',
    'Vicus Tuscus',
    'Vicus Jugarius',
    'Vicus Suburanus',
    'Vicus Longus',
    'Vicus Piscinae Publicae',
    'Vicus Sandaliarius',
  ]
  const base = dist ? `${dist} Vicus` : vici[hashU32(agent.seed, 605) % vici.length]
  return year >= 391 ? `${base} · Titulus Parish` : `${base} · Lares Compitales`
}

function factionFor(agent: LivingWorldAgentInput, status: Status, year: number): string {
  const s = agent.seed
  if (year < -625) {
    const clans = ['Palatine Hill Clan', 'Quirinal Sabine Clan', 'Velian Herdsmen', 'Esquiline Hearth-Kin']
    return clans[hashU32(s, 611) % clans.length]
  }
  if (year < -133) {
    if (status === 'elite') return 'Patrician Curia'
    if (status === 'clergy') return 'Pontifical College'
    return hashUnit(s, 613) < 0.72 ? 'Plebeian Assembly' : 'Tiber Merchant Syndicate'
  }
  if (year < -27) {
    if (status === 'elite') return hashUnit(s, 615) < 0.64 ? 'Optimates' : 'Populares'
    if (status === 'clergy') return 'Pontifical College'
    return hashUnit(s, 615) < 0.72 ? 'Populares' : 'Optimates'
  }
  if (year < 550) {
    // Circus Factions: Blues (Veneta) & Greens (Prasina) dominant, Reds & Whites historic minorities
    const u = hashUnit(s, 617)
    if (u < 0.37) return 'Factio Veneta (Blues)'
    if (u < 0.74) return 'Factio Prasina (Greens)'
    if (u < 0.88) return 'Factio Russata (Reds)'
    return 'Factio Albata (Whites)'
  }
  // Medieval Rome (550 .. 1419 CE)
  if (status === 'clergy') return 'Papal Curia'
  if (status === 'elite') return hashUnit(s, 619) < 0.5 ? 'House Colonna' : 'House Orsini'
  const u = hashUnit(s, 621)
  if (u < 0.34) return 'Roman Commune (Popolo)'
  if (u < 0.62) return 'House Colonna'
  if (u < 0.88) return 'House Orsini'
  return 'Papal Curia'
}

function areRivalFactions(a: string | undefined, b: string | undefined): boolean {
  if (!a || !b || a === b) return false
  const pair = [a, b].sort().join('|')
  return (
    pair === 'Factio Prasina (Greens)|Factio Veneta (Blues)' ||
    pair === 'Optimates|Populares' ||
    pair === 'House Colonna|House Orsini' ||
    pair === 'Palatine Hill Clan|Quirinal Sabine Clan'
  )
}

export function annonaOfficeForYear(year: number): string | null {
  if (year < -123 || year >= 537) return null
  if (year < -27) return 'Horrea Sempronia (Lex Frumentaria)'
  if (year < 330) return 'Porticus Minucia Frumentaria'
  return 'Gradus Panis (Imperial Bread Steps)'
}

export function treasuryNameForYear(year: number): string {
  if (year < -625) return 'Hill-Clan Hearth Stock'
  if (year < -509) return 'Regal Treasury'
  if (year < -27) return 'Aerarium Saturni'
  if (year < 284) return 'Fiscus Caesaris & Aerarium Militare'
  if (year < 550) return 'Sacrae Largitiones'
  if (year < 1143) return 'Camera Apostolica & Ducal Chest'
  return 'Camera Urbis (Capitol Treasury)'
}

export function customsTaxLabelForYear(year: number): string {
  if (year < -625) return 'Tiber Ford Salt Tribute'
  if (year < 550) return 'Portoria (2.5% Quadragesima Gate & Quay Toll)'
  return 'Gabella (Medieval Gate & Tiber Wharf Duty)'
}

/**
 * Deterministic, strictly non-anachronistic Roman military & urban watch unit assignment.
 * Models Iron Age hill-clan levies, Servian centuries, Republican legions & Triumviri Nocturni,
 * Imperial Praetorians (23..311 CE), Equites Singulares (98..311 CE), Urban Cohorts, 7 Vigiles
 * fire-brigade cohorts, Castra Peregrina frumentarii, Late Antique post-Milvian Bridge Aurelian
 * Wall garrisons, and Medieval Rione Militias (Caporioni/Bandere) & Baronial Masnadieri.
 */
export function militaryProfileFor(year: number, seed: number): RomanMilitaryProfile {
  const u = hashUnit(seed, 643)
  const cohortNum = (hashU32(seed, 647) % 7) + 1
  const romanNum = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV']
  const treasuryName = treasuryNameForYear(year)

  // 1. Iron Age Hill Villages (< -625 BCE)
  if (year < -625) {
    const curia = ['Curia Palatina', 'Curia Quirinalis', 'Curia Velia', 'Curia Caelia'][hashU32(seed, 651) % 4]
    return {
      corpsId: 'hill_levy',
      corpsName: 'Populus Quiritium (Hill-Clan Levy)',
      unitName: `${curia} Watch`,
      rankTitle: u < 0.2 ? 'clan spear-leader' : 'hill-clan spearman',
      occupation: u < 0.2 ? 'hill-clan watch leader' : 'hill-clan spearman',
      equipmentName: 'Ash-shaft bronze spear & boiled-hide buckler',
      dailyStipendiumBase: 0,
      treasuryName,
      nightDutyBias: 0.35,
    }
  }

  // 2. Regal & Servian Rome (-625 .. -510 BCE)
  if (year < -509) {
    const isRoyal = u < 0.24
    return {
      corpsId: isRoyal ? 'celeres' : 'servian_classis',
      corpsName: isRoyal ? 'Celeres (Royal Bodyguard)' : 'Exercitus Servianus (Centuriate Levy)',
      unitName: isRoyal ? 'Celeres Escort Squadron' : `Centuria ${romanNum[(hashU32(seed, 653) % 10)]} (Prima Classis)`,
      rankTitle: isRoyal ? 'celer guardsman' : u < 0.4 ? 'servian centurion' : 'hoplite militiaman',
      occupation: isRoyal ? 'royal guard (celer)' : 'Servian hoplite & gate watchman',
      equipmentName: 'Bronze helmet, round clipeus shield & iron spear',
      dailyStipendiumBase: isRoyal ? 14 : 8,
      treasuryName,
      nightDutyBias: 0.3,
    }
  }

  // 3. Roman Republic (-509 .. -28 BCE): no standing Praetorians or Augustan Vigiles!
  if (year < -27) {
    const basePay = year >= -46 ? 20 : 12 // Julius Caesar doubled legionary stipendium in 46 BCE
    if (u < 0.34) {
      return {
        corpsId: 'triumviri_nocturni',
        corpsName: 'Triumviri Nocturni (Republican Night Watch)',
        unitName: 'Servian Gate & Fire Watch',
        rankTitle: 'night watchman',
        occupation: 'night watchman (Triumviri Nocturni)',
        equipmentName: 'Bronze lantern, pitched fire-bucket & iron cudgel',
        dailyStipendiumBase: Math.round(basePay * 0.9),
        treasuryName,
        nightDutyBias: 0.82,
      }
    }
    if (u < 0.50) {
      return {
        corpsId: 'lictores',
        corpsName: 'Lictores & Consular Attendants',
        unitName: 'Decuria Lictorum (Forum Escort)',
        rankTitle: 'lictor',
        occupation: 'consular lictor',
        equipmentName: 'Bound birch fasces & ceremonial magistrate staff',
        dailyStipendiumBase: Math.round(basePay * 1.25),
        treasuryName,
        nightDutyBias: 0.1,
      }
    }
    const legNum = romanNum[hashU32(seed, 659) % 4]
    const isOfficer = u > 0.88
    return {
      corpsId: 'republican_legion',
      corpsName: 'Exercitus Romanus (Republican Citizen Levy)',
      unitName: `Legio ${legNum} Urbana (Campus Martius Muster)`,
      rankTitle: isOfficer ? 'centurion' : 'miles legionarius',
      occupation: isOfficer ? 'Republican centurion' : 'Republican legionary (miles)',
      equipmentName: 'Lorica hamata mail, iron pilum, gladius & oval scutum',
      dailyStipendiumBase: isOfficer ? Math.round(basePay * 2.2) : basePay,
      treasuryName,
      nightDutyBias: 0.22,
    }
  }

  // 4. Principate & High Empire (-27 .. 311 CE): Full multi-corps Roman urban garrison!
  if (year < 312) {
    const hasCastraPraetoria = year >= 23
    const hasEquitesSingulares = year >= 98
    const hasVigiles = year >= 6
    const hasPeregrina = year >= 100
    const payScale = year >= 212 ? 1.55 : year >= 84 ? 1.25 : 1.0 // Domitian & Caracalla pay raises

    if (u < 0.28) {
      const praetCoh = romanNum[hashU32(seed, 661) % 9]
      const isOptio = u < 0.05
      return {
        corpsId: 'praetorian_guard',
        corpsName: 'Cohortes Praetoriae (Praetorian Guard)',
        unitName: hasCastraPraetoria ? `Cohors ${praetCoh} Praetoria (Castra Praetoria)` : `Cohors ${praetCoh} Praetoria`,
        rankTitle: isOptio ? 'Praetorian optio' : 'Praetorian guardsman',
        occupation: isOptio ? 'Praetorian optio' : 'Praetorian guardsman',
        equipmentName: 'Plumed Attic helm, curved scutum, gladius & belted cingulum',
        dailyStipendiumBase: Math.round((isOptio ? 78 : 60) * payScale),
        treasuryName,
        nightDutyBias: 0.32,
      }
    }
    if (hasEquitesSingulares && u < 0.38) {
      return {
        corpsId: 'equites_singulares',
        corpsName: 'Equites Singulares Augusti (Imperial Horse Guard)',
        unitName: 'Turma III (Castra Nova Lateranensia)',
        rankTitle: 'eques singularis',
        occupation: 'imperial horse guard (Eques Singularis)',
        equipmentName: 'Cavalry spatha, oval parma shield & silvered bridle',
        dailyStipendiumBase: Math.round(48 * payScale),
        treasuryName,
        nightDutyBias: 0.18,
      }
    }
    if (u < 0.64) {
      const urbCoh = romanNum[9 + (hashU32(seed, 663) % 4)] // Cohortes X–XIII Urbanae
      return {
        corpsId: 'urban_cohorts',
        corpsName: 'Cohortes Urbanae (City Prefect’s Garrison)',
        unitName: `Cohors ${urbCoh} Urbana (Praefectus Urbi)`,
        rankTitle: u < 0.44 ? 'urban centurion' : 'urbanicianus',
        occupation: u < 0.44 ? 'Urban Cohort centurion' : 'Urban Cohort soldier (urbanicianus)',
        equipmentName: 'Bronze-trimmed galea, hasta spear, pugio & Prefect warrant',
        dailyStipendiumBase: Math.round(32 * payScale),
        treasuryName,
        nightDutyBias: 0.35,
      }
    }
    if (hasPeregrina && u >= 0.92) {
      return {
        corpsId: 'frumentarii',
        corpsName: 'Castra Peregrina (Frumentarii & Supply Couriers)',
        unitName: 'Castra Peregrina (Caelian Hill)',
        rankTitle: 'frumentarius',
        occupation: 'imperial courier (frumentarius)',
        equipmentName: 'Sealed imperial dispatch case, bronze ring & riding cloak',
        dailyStipendiumBase: Math.round(28 * payScale),
        treasuryName,
        nightDutyBias: 0.25,
      }
    }
    return {
      corpsId: 'vigiles',
      corpsName: hasVigiles ? 'Cohortes Vigilum (Fire Brigade & Night Watch)' : 'Servian Fire Watch',
      unitName: hasVigiles ? `Cohors ${romanNum[cohortNum - 1]} Vigilum (Excubitorium)` : 'Night Fire Watch',
      rankTitle: u > 0.84 ? 'siphonarius (pump engineer)' : 'vigil fire-watchman',
      occupation: u > 0.84 ? 'Vigiles fire-pump engineer' : 'Vigiles night watchman',
      equipmentName: 'Iron dolabra fire-axe, pitched hama bucket, rope & bronze lantern',
      dailyStipendiumBase: Math.round(20 * payScale),
      treasuryName,
      nightDutyBias: 0.78,
    }
  }

  // 5. Late Antiquity (312 .. 549 CE): Post-Milvian Bridge (Praetorians disbanded by Constantine in 312 CE!)
  if (year < 550) {
    if (u < 0.42) {
      return {
        corpsId: 'aurelian_garrison',
        corpsName: year >= 536 ? 'Exercitus Belisarii (Aurelian Wall Defense)' : 'Limitanei & Aurelian Gate Garrison',
        unitName: year >= 536 ? 'Porta Pinciana & Aurelian Wall Bastion' : 'Aurelian Wall Gate Garrison',
        rankTitle: 'wall garrison soldier',
        occupation: year >= 536 ? 'Aurelian Wall defender (miles)' : 'Aurelian Wall gate soldier',
        equipmentName: 'Iron spangenhelm, oval chi-rho shield, plumbata darts & spatha',
        dailyStipendiumBase: 28,
        treasuryName,
        nightDutyBias: 0.45,
      }
    }
    if (u < 0.72) {
      return {
        corpsId: 'urban_cohorts',
        corpsName: 'Cohortes Urbanae (Praefectus Urbi)',
        unitName: 'Officium Praefecti Urbi',
        rankTitle: 'urbanicianus',
        occupation: 'Urban Cohort guard (urbanicianus)',
        equipmentName: 'Ridge helmet, spear, red military cloak & city warrant',
        dailyStipendiumBase: 26,
        treasuryName,
        nightDutyBias: 0.35,
      }
    }
    return {
      corpsId: 'vigiles',
      corpsName: 'Cohortes Vigilum (Civic Fire Watch)',
      unitName: `Cohors ${romanNum[cohortNum - 1]} Vigilum`,
      rankTitle: 'vigil fire-watchman',
      occupation: 'Vigiles night watchman',
      equipmentName: 'Iron fire-axe, horn lantern & pitched water bucket',
      dailyStipendiumBase: 18,
      treasuryName,
      nightDutyBias: 0.75,
    }
  }

  // 6. Medieval Rome (550 .. 1419 CE)
  if (year < 754) {
    return {
      corpsId: 'byzantine_exercitus',
      corpsName: 'Exercitus Romanus (Byzantine Ducatus)',
      unitName: 'Schola Militiae & Castel Sant’Angelo Garrison',
      rankTitle: 'miles Romanus',
      occupation: 'Byzantine wall garrison soldier',
      equipmentName: 'Scale corselet, oval shield, iron spear & helm',
      dailyStipendiumBase: 22,
      treasuryName,
      nightDutyBias: 0.45,
    }
  }
  if (year < 1143) {
    const isPapal = u < 0.46
    return {
      corpsId: isPapal ? 'papal_scholae' : 'militia_urbis',
      corpsName: isPapal ? 'Scholae Peregrinorum & Papal Guard' : 'Militia Urbis Romae',
      unitName: isPapal ? 'Leonine Wall & Borgo Watch' : 'Castel Sant’Angelo & River Gate Watch',
      rankTitle: isPapal ? 'Leonine watchman' : 'civic militiaman',
      occupation: isPapal ? 'Papal Borgo watchman' : 'Roman city militiaman',
      equipmentName: 'Mail hauberk, kite shield, iron spear & horn lantern',
      dailyStipendiumBase: 22,
      treasuryName,
      nightDutyBias: 0.50,
    }
  }
  // Roman Commune & Baronial Age (1143 .. 1419 CE)
  if (u < 0.56) {
    const rioni = ['Rione Monti', 'Rione Parione', 'Rione Ponte', 'Rione Regola', 'Rione Trastevere', 'Rione Borgo']
    const rione = rioni[hashU32(seed, 673) % rioni.length]
    const isCap = u < 0.12
    return {
      corpsId: 'milizia_rioni',
      corpsName: 'Milizia dei Rioni (Caporioni & Bandere)',
      unitName: `Bandera di ${rione}`,
      rankTitle: isCap ? 'Caporione captain' : 'rione crossbowman',
      occupation: isCap ? `Rione watch captain (${rione})` : `Rione militia crossbowman (${rione})`,
      equipmentName: 'Iron kettle helm, crossbow, billhook & rione banner badge',
      dailyStipendiumBase: isCap ? 34 : 22,
      treasuryName,
      nightDutyBias: 0.52,
    }
  }
  const house = u < 0.78 ? 'Colonna' : 'Orsini'
  return {
    corpsId: 'baronial_masnadieri',
    corpsName: 'Baronial Masnadieri (Tower Retainers)',
    unitName: `Casa-Torre ${house} Garrison`,
    rankTitle: 'man-at-arms (masnadiero)',
    occupation: `House ${house} tower man-at-arms`,
    equipmentName: 'Brigandine coat, steel sallet, halberd & house badge',
    dailyStipendiumBase: 28,
    treasuryName,
    nightDutyBias: 0.42,
  }
}

export function cityGovernanceAndMilitary(
  year: number,
  corpsCounts: Map<string, { corpsName: string; agents: number; paySum: number }>,
): CityGovernanceMilitaryOverview {
  const treasuryName = treasuryNameForYear(year)
  const customsTaxLabel = customsTaxLabelForYear(year)
  const annonaOfficeName = annonaOfficeForYear(year)
  let garrisonAgents = 0
  for (const v of corpsCounts.values()) garrisonAgents += v.agents

  let regimeLabel: string
  let commanderTitle: string
  let estimatedGarrisonStrength: number
  let doctrineNote: string

  if (year < -625) {
    regimeLabel = 'Iron Age Hill-Clan Federation (Septimontium)'
    commanderTitle = 'Hill-Clan Elders & War-Leaders'
    estimatedGarrisonStrength = 450
    doctrineNote = 'No professional army: armed pastoralists muster by curia along the Palatine and Quirinal palisades.'
  } else if (year < -509) {
    regimeLabel = 'Roman Kingdom (Servian Constitution)'
    commanderTitle = 'Rex & Magister Equitum'
    estimatedGarrisonStrength = 3200
    doctrineNote = 'Citizen hoplite centuries organized by wealth class defend the Servian agger and Tiber crossings.'
  } else if (year < -27) {
    regimeLabel = 'Senatus Populusque Romanus (Roman Republic)'
    commanderTitle = 'Consuls & Triumviri Nocturni'
    estimatedGarrisonStrength = year < -200 ? 4500 : 8500
    doctrineNote = 'Sacred pomerium bars armed legions inside the walls; citizen levies muster on the Campus Martius while Triumviri Nocturni patrol fires by night.'
  } else if (year < 312) {
    regimeLabel = 'Principate & Roman Empire'
    commanderTitle = 'Praefectus Praetorio, Praefectus Urbi & Praefectus Vigilum'
    estimatedGarrisonStrength = year >= 23 ? (year >= 193 ? 28000 : 19500) : 12000
    doctrineNote = year >= 23
      ? 'Praetorian Cohorts at Castra Praetoria (3× pay), Imperial Horse Guard, Urban Cohorts, and 7 Vigiles fire-brigade cohorts keep order across all 14 Augustan Regiones.'
      : 'Augustus established the Praetorian Guard, Urban Cohorts, and 7 Vigiles fire cohorts to police and protect the imperial capital.'
  } else if (year < 550) {
    regimeLabel = year >= 476 ? 'Ostrogothic & Byzantine Prefecture of Rome' : 'Late Roman Empire (Post-Milvian Bridge)'
    commanderTitle = year >= 536 ? 'Magister Militum (Belisarius) & Praefectus Urbi' : 'Praefectus Urbi & Tribunus Vigilum'
    estimatedGarrisonStrength = year >= 536 ? 5000 : year >= 410 ? 6500 : 11000
    doctrineNote = 'Constantine disbanded the Praetorians in 312 CE; defense centers on the 19 km Aurelian Walls, fortified gates, and civic Urban Cohorts.'
  } else if (year < 1143) {
    regimeLabel = year < 754 ? 'Byzantine Duchy of Rome' : 'Papal Rome & Leonine City'
    commanderTitle = year < 754 ? 'Dux Romae' : 'Papal Prefect & Militia Captains'
    estimatedGarrisonStrength = 2600
    doctrineNote = 'Defense pivots to Castel Sant’Angelo, the Leonine Wall protecting St. Peter’s, and regional scholae guarding the gates.'
  } else {
    regimeLabel = 'Roman Commune (Senato del Popolo) & Papacy'
    commanderTitle = 'Senator of Rome & 13 Rione Caporioni'
    estimatedGarrisonStrength = 4200
    doctrineNote = 'Civic Milizia dei Rioni musters under 13 neighborhood Caporioni banners alongside rival Colonna and Orsini casa-torre retainers.'
  }

  const totalSim = Math.max(1, garrisonAgents)
  const corpsBreakdown: CityMilitaryCorpsCount[] = Array.from(corpsCounts.entries())
    .sort((a, b) => b[1].agents - a[1].agents || a[0].localeCompare(b[0]))
    .map(([corpsId, info]) => {
      const avgPay = info.agents > 0 ? Math.round(info.paySum / info.agents) : 0
      const payTier = year < -625 ? 'Hearth levy' : avgPay >= 55 ? '3× elite stipendium' : avgPay >= 30 ? '1.5×–2.5× pay' : 'Standard stipendium'
      return {
        corpsId,
        corpsName: info.corpsName,
        agents: info.agents,
        estimatedStrength: Math.max(50, Math.round((info.agents / totalSim) * estimatedGarrisonStrength)),
        payTier,
      }
    })

  return {
    regimeLabel,
    commanderTitle,
    treasuryName,
    customsTaxLabel,
    annonaOfficeName,
    estimatedGarrisonStrength,
    garrisonAgents,
    corpsBreakdown,
    doctrineNote,
  }
}

export function isMilitaryRole(role: string): boolean {
  return role === 'legionary' || role === 'soldier' || role === 'guard' || role === 'warrior'
}

function collegiumFor(agent: LivingWorldAgentInput, tradeId: string | undefined, year: number): string | undefined {
  if (isMilitaryRole(agent.role)) {
    return militaryProfileFor(year, agent.seed).corpsName
  }
  if (year < -625) {
    const curiae = ['Curia Palatina', 'Curia Quirinalis', 'Curia Velia', 'Curia Caelia']
    return agent.flow >= 0 ? 'Tiber Ford Salt-Carriers' : curiae[hashU32(agent.seed, 631) % curiae.length]
  }
  const medieval = year >= 550
  if (agent.citizen?.status === 'elite' || agent.role === 'senator' || agent.role === 'noble') {
    return medieval ? 'Consiglio dei Baroni & Nobili' : 'Ordo Senatorius'
  }
  if (agent.citizen?.status === 'clergy' || agent.role === 'priest' || agent.role === 'monk' || agent.role === 'clergy') {
    return year >= 313 ? 'Clerus Romanus (Diocesan Clergy)' : 'Collegium Pontificum & Temple Attendants'
  }
  if (agent.flow >= 0) {
    return medieval ? 'Arte dei Barcaioli e Carrettieri' : 'Collegium Naviculariorum & Saccarii'
  }
  if (!tradeId) return undefined
  switch (tradeId) {
    case 'pistrinum': case 'fornaio': case 'horrearius':
      return medieval ? 'Università dei Fornai' : 'Collegium Pistorum (Bakers’ Guild)'
    case 'faber': case 'fabbro': case 'aerarius': case 'bronzista': case 'plumbarius':
      return medieval ? 'Arte dei Fabbri' : 'Collegium Fabrorum Tignariorum'
    case 'fullonica': case 'tinctor': case 'tintore': case 'lanarius': case 'tessitore': case 'lintearius': case 'drappiere':
      return medieval ? 'Arte della Lana e Tintori' : 'Collegium Fullonum & Centonariorum'
    case 'coriarius': case 'conciatore': case 'sutor': case 'calzolaio':
      return medieval ? 'Università dei Calzolai e Conciatori' : 'Collegium Sutorum & Coriariorum'
    case 'vinarius': case 'caupona': case 'osteria': case 'thermopolium':
      return medieval ? 'Arte degli Osti e Vinattieri' : 'Collegium Negotiantium Vinariorum'
    case 'lanius': case 'macellaio': case 'piscarius': case 'pescivendolo': case 'salinator': case 'salumaio':
      return medieval ? 'Arte dei Macellai e Pescivendoli' : 'Collegium Suariorum & Piscatorum'
    case 'aurifex': case 'orefice': case 'argentarius': case 'cambiavalute':
      return medieval ? 'Arte degli Orefici e Banchieri' : 'Collegium Argentariorum & Aurificum'
    case 'marmorarius': case 'scalpellino': case 'lignarius': case 'carpentiere': case 'carpentarius':
      return medieval ? 'Arte dei Marmorari e Falegnami' : 'Collegium Dendrophororum & Marmorariorum'
    case 'figulus': case 'vasaio': case 'vitrarius': case 'vetraio':
      return medieval ? 'Arte dei Vasai e Vetrai' : 'Collegium Figulorum & Vitrariorum'
    case 'medicus': case 'speziale': case 'unguentarius':
      return medieval ? 'Arte degli Speziali e Medici' : 'Schola Medicorum & Aromatarii'
    case 'librarius': case 'scriba': case 'notaio':
      return medieval ? 'Collegio dei Notai' : 'Decuria Scribarum & Librariorum'
    case 'navicularius': case 'barcaiolo':
      return medieval ? 'Arte dei Barcaioli del Tevere' : 'Collegium Lenunculariorum (Tiber Boatmen)'
    default:
      return medieval ? 'Arti e Mestieri di Roma' : 'Collegium Mercatorum'
  }
}

function baseGearFor(agent: LivingWorldAgentInput, tradeId: string | undefined, year: number): InventoryItem[] {
  const items: InventoryItem[] = []
  const status: Status = agent.citizen?.status ?? 'commoner'
  const s = agent.seed
  const isIronAge = year < -625
  const medieval = year >= 550

  // 0. Iron Age Latin/Sabine pastoral kit (zero classical coins, togas, strigils, or annona tokens)
  if (isIronAge) {
    if (agent.body === 'child') {
      items.push({ id: 'child-iron', name: 'Clay spindle whorl & knucklebones', category: 'heirloom', qty: 1 })
      items.push({ id: 'child-sling', name: 'Braided wool sling & carved wooden whistle', category: 'tool', qty: 1 })
      return items
    }
    items.push({
      id: 'iron-cloak',
      name: status === 'elite'
        ? 'Checkered dyed wool mantle & cast bronze fibula'
        : 'Homespun wool tunic, leather belt & bronze pin',
      category: status === 'elite' ? 'heirloom' : 'gear',
      qty: 1,
    })
    items.push({
      id: 'iron-tool',
      name: isMilitaryRole(agent.role)
        ? 'Ash-shaft bronze spear & boiled-hide buckler'
        : agent.flow >= 0
          ? 'Woven reed salt-pannier & hemp shoulder yoke'
          : status === 'clergy'
            ? 'Burnished impasto libation bowl & flint fire-striker'
            : agent.body === 'female'
              ? 'Clay spindle whorl, bone needle & willow basket'
              : 'Wooden shepherd’s crook, flint blade & salt pouch',
      category: 'tool',
      qty: 1,
    })
    return items
  }

  // 1. Identity / status personal attire & heirloom
  if (status === 'elite' || agent.role === 'senator' || agent.role === 'noble') {
    items.push({
      id: 'attire',
      name: medieval
        ? 'Fur-trimmed wool surcoat, tower key & family signet seal'
        : (agent.body === 'female' ? 'Dyed stola, palla & gold fibula' : 'Toga with purple stripe & gold signet ring'),
      category: 'heirloom',
      qty: 1,
    })
    items.push({
      id: 'tablets',
      name: medieval
        ? 'Parchment estate roll & wax-sealed charter case'
        : 'Ivory pugillares wax tablets & bronze stylus',
      category: 'gear',
      qty: 1,
    })
  } else if (status === 'clergy' || agent.role === 'priest' || agent.role === 'monk' || agent.role === 'clergy') {
    items.push({
      id: 'sacred',
      name: medieval
        ? 'Linen stole, illuminated psalter quire & beeswax candle'
        : year >= 313
          ? 'Linen stole, psalter quire & brass lamp'
          : 'Bronze patera libation dish & incense box',
      category: 'gear',
      qty: 1,
    })
  } else if (agent.body === 'child') {
    items.push({
      id: 'child-amulet',
      name: year < 400 ? 'Protective bulla amulet & knucklebones' : 'Carved wooden spinning top & chalk slate',
      category: 'heirloom',
      qty: 1,
    })
    items.push({
      id: 'school-kit',
      name: medieval ? 'Parish primer hornbook & reed pen' : 'Wax school tablet & bone stylus',
      category: 'tool',
      qty: 1,
    })
  } else if (status === 'enslaved') {
    items.push({
      id: 'tunic',
      name: 'Coarse undyed wool tunic & woven cord belt',
      category: 'gear',
      qty: 1,
    })
  } else {
    items.push({
      id: 'attire',
      name: medieval
        ? 'Belted wool tunic, leather scrip & pilgrim badge'
        : (agent.body === 'female' ? 'Woven stola, hairpins & market basket' : 'Belted wool tunic, leather purse & brass key'),
      category: 'gear',
      qty: 1,
    })
  }

  // 2. Roman annona grain-dole token (citizens between 123 BCE and 537 CE ONLY)
  if ((status === 'citizen' || status === 'freed') && agent.body !== 'child' && year >= -123 && year < 537 && hashUnit(s, 41) < 0.72) {
    items.push({
      id: 'annona-token',
      name: 'Tessera frumentaria (state grain-dole token)',
      category: 'token',
      qty: 1,
    })
  }

  // 3. Bath kit ONLY when public thermae actually operate (-264..536 CE)
  if (year >= -264 && year < 537 && agent.schedule.some(st => st.activity === 'gym')) {
    items.push({
      id: 'bath-kit',
      name: 'Bronze strigil & glass oil flask (aryballos)',
      category: 'gear',
      qty: 1,
    })
  }

  // 4. Trade & military tools matching actual corps/occupation
  if (isMilitaryRole(agent.role)) {
    const mil = militaryProfileFor(year, agent.seed)
    items.push({
      id: 'watch-gear',
      name: mil.equipmentName,
      category: 'tool',
      qty: 1,
    })
  } else if (agent.flow >= 0) {
    items.push({ id: 'porter-gear', name: 'Hemp shoulder harness, rope sling & tally stick', category: 'tool', qty: 1 })
  } else if (tradeId) {
    const toolMap: Record<string, string> = {
      pistrinum: 'Wooden bread peel & brass grain-weight scale',
      fornaio: 'Long wooden oven peel & flour scoop',
      thermopolium: 'Bronze ladle, spice jar & clay tally counter',
      caupona: 'Bronze wine dipper & resin amphora stopper',
      osteria: 'Pewter wine jug & chalk tavern slate',
      faber: 'Forging tongs, coal hammer & leather apron',
      fabbro: 'Iron hammer, tongs & bellows leather',
      aerarius: 'Chasing hammer, bronze crucible & calipers',
      aurifex: 'Touchstone, goldsmith’s scale & graver',
      orefice: 'Jeweler’s balance & silver wire shears',
      sutor: 'Curved awl, waxed linen thread & cobbler’s knife',
      calzolaio: 'Cobbler’s awl, iron last & waxed twine',
      fullonica: 'Fuller’s comb, fuller’s earth clay & sulfur pot',
      tinctor: 'Murex & madder dye swatchbook & stirring rod',
      lanarius: 'Bone shuttle, bronze shears & spindle whorl',
      medicus: 'Bronze scalpels, mortar & dried-herb pouch',
      speziale: 'Apothecary pestle, dried saffron & glass vials',
      librarius: 'Reed pen, soot inkwell & pumice roll-smoother',
      scriba: 'Bronze stylus, sealing wax & legal formulary',
      notaio: 'Goose quill, iron-gall inkhorn & notarial seal',
      argentarius: 'Bronze coin-balance, wax ledger & strongbox key',
      cambiavalute: 'Assay touchstone, balance & parchment ledger',
      figulus: 'Wooden rib scraper, clay wire & lamp mold',
      marmorarius: 'Point chisel, plumb-bob & iron mallet',
      lignarius: 'Bow-saw, iron adze & chalk line',
      lanius: 'Iron cleaver, whetstone & steel hook',
      piscarius: 'Wicker fish creel, gutting knife & salt horn',
    }
    const tool = toolMap[tradeId]
    if (tool) items.push({ id: `tool-${tradeId}`, name: tool, category: 'tool', qty: 1 })
  }

  return items
}

function startingPurseBase(agent: LivingWorldAgentInput, year: number): number {
  const status: Status = agent.citizen?.status ?? 'commoner'
  const age = agent.citizen?.age ?? 30
  const jitter = 0.72 + hashUnit(agent.seed, 77) * 0.65
  if (year < -625) {
    // Iron Age household barter stores (spelt measures & salt cakes)
    if (agent.body === 'child') return Math.max(1, Math.round(2 * jitter))
    return status === 'elite' ? Math.round(72 * jitter) : Math.round(22 * jitter)
  }
  if (agent.body === 'child') return Math.max(1, Math.round(3 * jitter))
  switch (status) {
    case 'elite': return Math.round((480 + age * 8) * jitter)
    case 'clergy': return Math.round((85 + age * 2) * jitter)
    case 'citizen': return Math.round((70 + age * 1.6) * jitter)
    case 'freed': return Math.round((56 + age * 1.4) * jitter)
    case 'enslaved': return Math.round((8 + age * 0.3) * jitter)
    default: return Math.round((32 + age * 0.9) * jitter)
  }
}

function wealthTierOf(purseBase: number, status: Status, year: number): AgentEconomySnapshot['wealthTier'] {
  if (year < -625) {
    if (status === 'elite' || purseBase >= 56) return 'prosperous'
    if (purseBase >= 22) return 'comfortable'
    if (purseBase >= 8) return 'modest'
    return 'destitute'
  }
  if (status === 'elite' || purseBase >= 360) return 'patrician'
  if (purseBase >= 140) return 'prosperous'
  if (purseBase >= 55) return 'comfortable'
  if (purseBase >= 16) return 'modest'
  return 'destitute'
}

// --- Internal compiled daily records -------------------------------------------------------------

interface CompiledAgent {
  input: LivingWorldAgentInput
  name: string
  occupation: string
  status: Status
  tradeId?: string
  collegium?: string
  faction?: string
  vicus?: string
  basePurse: number
  baseGear: InventoryItem[]
  edges: SocialEdge[]
  events: EconomicEvent[]
  encounters: SocialEncounter[]
  /** Precomputed purchase/dole carry intervals for O(1) 3D carried-prop resolution */
  carryWindows: { from: number; to: number; prop: CarriedPropKind }[]
  defaultDayProp: CarriedPropKind
}

interface CompiledShop {
  input: LivingWorldShopInput
  initialTreasury: number
  initialStock: Map<string, { qty: number; capacity: number; unitPrice: number }>
  staff: number[]
  regulars: number[]
  events: EconomicEvent[]
}

interface StockEvent {
  hour: number
  goodId: string
  deltaQty: number
  deltaTreasury: number
  kind: 'sale' | 'delivery' | 'wage' | 'stockout'
  event: EconomicEvent
}

function propForGood(goodId: string): CarriedPropKind {
  if (goodId === 'wine' || goodId === 'oil' || goodId === 'water' || goodId === 'fish') return 'amphora'
  if (goodId === 'books') return 'scroll'
  if (goodId === 'grain' || goodId === 'flour' || goodId === 'fuel' || goodId === 'stone' || goodId === 'timber' || goodId === 'cloth') return 'sack'
  return 'basket'
}

export class LivingRomanWorld {
  readonly year: number
  readonly calendar: RomanCalendarDay
  readonly coinage: CoinageSystem
  private readonly realityMod?: RealityEconomyModifiers
  private agents = new Map<number, CompiledAgent>()
  private shops = new Map<number, CompiledShop>()
  private shopStockEvents = new Map<number, StockEvent[]>()
  private salutatioByClient = new Map<number, SalutatioPlan>()
  private escortByRetainer = new Map<number, EscortPlan>()
  private escortedPatrons = new Set<number>()
  private outdoorClustersByAgent = new Map<number, OutdoorEncounterCluster[]>()
  private socialCirclesByAgent = new Map<number, SocialCircleCluster[]>()
  private totalEdgeCount = 0
  private outdoorClusterPairCount = 0
  private socialCircleCount = 0
  private corpsCounts = new Map<string, { corpsName: string; agents: number; paySum: number }>()
  private allTxHours: { hour: number; kind: EconomicEventKind; absBase: number; goodId?: string; stockout?: boolean; customsBase?: number; rations?: number }[] = []
  private allEncounterHours: number[] = []

  constructor(
    year: number,
    agents: LivingWorldAgentInput[],
    shops: LivingWorldShopInput[],
    flows: Flow[],
    daySeconds: number,
    calendar?: RomanCalendarDay,
    realityMod?: RealityEconomyModifiers,
  ) {
    this.year = Math.round(year)
    this.calendar = calendar ?? romanCalendarFor(this.year, 0)
    this.realityMod = realityMod
    const baseCoinage = coinageForYear(this.year, this.calendar)
    this.coinage = realityMod
      ? {
          ...baseCoinage,
          crisisMultiplier: Number((baseCoinage.crisisMultiplier * realityMod.priceMultiplier).toFixed(2)),
          crisisLabel: realityMod.crisisLabel ?? baseCoinage.crisisLabel,
        }
      : baseCoinage
    const activeAgents = agents.filter(a => !a.absent)
    const shopByLot = new Map<number, LivingWorldShopInput>()
    for (const sh of shops) shopByLot.set(sh.lot, sh)

    // 1. Initialize compiled shops
    for (const sh of shops) {
      const shuttered = realityMod?.shutteredLots.has(sh.lot) ?? false
      const stockMap = new Map<string, { qty: number; capacity: number; unitPrice: number }>()
      const goods = Array.from(new Set([...sh.sells, ...sh.needs]))
      for (const g of goods) {
        const cap = sh.sells.includes(g) ? 24 : 16
        const winterLean = this.calendar.mareClausum && MARITIME_HARBOR_GOODS.has(g) ? 0.72 : 1.0
        const rawQty = Math.max(3, Math.round(cap * winterLean * (0.45 + hashUnit(sh.lot * 31 + this.year, g.charCodeAt(0)) * 0.35)))
        const initQty = shuttered
          ? 0
          : realityMod
            ? Math.max(0, Math.min(cap, Math.round(rawQty * Math.max(0.15, realityMod.supplyMultiplier * (1 - realityMod.stockoutBias * 0.55)))))
            : rawQty
        stockMap.set(g, {
          qty: initQty,
          capacity: cap,
          unitPrice: unitPriceBaseFor(g, this.year, this.coinage, this.calendar, sh.lot * 17 + this.year, realityMod),
        })
      }
      const rawTreasury = Math.round((160 + hashUnit(sh.lot, 91) * 280))
      const treasury = realityMod ? Math.round(rawTreasury * realityMod.wealthMultiplier) : rawTreasury
      this.shops.set(sh.lot, {
        input: sh,
        initialTreasury: treasury,
        initialStock: stockMap,
        staff: [],
        regulars: [],
        events: [],
      })
      this.shopStockEvents.set(sh.lot, [])
    }

    // 2. Initialize compiled agents with era-accurate factions, vici, collegia, military corps & base gear
    for (const a of activeAgents) {
      const isSoldier = isMilitaryRole(a.role)
      const mil = isSoldier ? militaryProfileFor(this.year, a.seed) : undefined
      if (mil) {
        const entry = this.corpsCounts.get(mil.corpsId)
        if (entry) {
          entry.agents++
          entry.paySum += mil.dailyStipendiumBase
        } else {
          this.corpsCounts.set(mil.corpsId, { corpsName: mil.corpsName, agents: 1, paySum: mil.dailyStipendiumBase })
        }
      }
      const name = a.citizen?.name ?? `${a.role} #${a.index + 1}`
      const occupation = mil ? mil.occupation : (a.citizen?.occupation ?? a.work?.occupation ?? a.role)
      const status: Status = a.citizen?.status ?? (
        a.role === 'senator' || a.role === 'noble' ? 'elite'
          : a.role === 'slave' ? 'enslaved'
            : a.role === 'priest' || a.role === 'monk' || a.role === 'clergy' ? 'clergy'
              : a.role === 'citizen' ? 'citizen'
                : 'commoner'
      )
      const workShop = a.work && a.work.lot >= 0 ? shopByLot.get(a.work.lot) : undefined
      const tradeId = workShop?.tradeId
      const collegium = collegiumFor(a, tradeId, this.year)
      const faction = factionFor(a, status, this.year)
      const vicus = vicusFor(a, this.year)
      const defaultDayProp: CarriedPropKind =
        this.year >= -625 && (status === 'elite' || status === 'clergy' || tradeId === 'scriba' || tradeId === 'librarius' || tradeId === 'notaio')
          ? 'scroll'
          : a.flow >= 0
            ? 'sack'
            : a.body === 'female' && hashUnit(a.seed, 661) < 0.45
              ? 'basket'
              : 'none'
      this.agents.set(a.index, {
        input: a,
        name,
        occupation,
        status,
        tradeId,
        collegium,
        faction,
        vicus,
        basePurse: realityMod
          ? Math.max(1, Math.round(startingPurseBase(a, this.year) * realityMod.wealthMultiplier))
          : startingPurseBase(a, this.year),
        baseGear: baseGearFor(a, tradeId, this.year),
        edges: [],
        events: [],
        encounters: [],
        carryWindows: [],
        defaultDayProp,
      })
      if (workShop) {
        this.shops.get(workShop.lot)?.staff.push(a.index)
      }
    }

    // 3. Build deterministic bidirectional cross-NPC Social Graph + Patronage / Escort rosters
    this.buildSocialGraph(activeAgents)

    // 4. Compile closed-loop 24-hour economic & social encounter timeline + 3D clusters
    this.compileDailyLedger(activeAgents, flows, daySeconds)
  }

  private linkPair(
    idxA: number,
    idxB: number,
    relA: SocialRelationKind,
    relB: SocialRelationKind,
    labelA: string,
    labelB: string,
    affinity: number,
    sharedPlace?: string,
    debtBase?: number,
  ) {
    if (idxA === idxB) return
    const ca = this.agents.get(idxA)
    const cb = this.agents.get(idxB)
    if (!ca || !cb) return
    // Never link two agents who share the same cohort record or identical full name (prevents clone kin links)
    if (ca.name === cb.name) return
    if (ca.input.citizen?.id && ca.input.citizen.id === cb.input.citizen?.id) return
    if (ca.edges.length >= 9 || cb.edges.length >= 9) return
    if (ca.edges.some(e => e.targetIndex === idxB || e.targetName === cb.name)) return
    if (cb.edges.some(e => e.targetIndex === idxA || e.targetName === ca.name)) return
    // Faction loyalty subtly shifts social affinity
    const facDelta =
      ca.faction && cb.faction
        ? ca.faction === cb.faction
          ? 8
          : areRivalFactions(ca.faction, cb.faction)
            ? -14
            : 0
        : 0
    const clampedAff = Math.max(-100, Math.min(100, affinity + facDelta))
    ca.edges.push({
      targetIndex: idxB,
      targetName: cb.name,
      targetOccupation: cb.occupation,
      targetRole: cb.input.role,
      relation: relA,
      label: labelA,
      affinity: clampedAff,
      sharedPlace,
      debtBase,
    })
    cb.edges.push({
      targetIndex: idxA,
      targetName: ca.name,
      targetOccupation: ca.occupation,
      targetRole: ca.input.role,
      relation: relB,
      label: labelB,
      affinity: clampedAff,
      sharedPlace,
      debtBase,
    })
    this.totalEdgeCount++
  }

  private buildSocialGraph(activeAgents: LivingWorldAgentInput[]) {
    const isIronAge = this.year < -625
    const isMedieval = this.year >= 550
    const cell = 100
    const homeGrid = new Map<string, number[]>()
    const byGens = new Map<string, number[]>()
    const byLot = new Map<number, number[]>()
    const byCollegium = new Map<string, number[]>()
    const byFlow = new Map<number, number[]>()
    const byTradeDistrict = new Map<string, number[]>()
    const byVicus = new Map<string, number[]>()
    const patrons: number[] = []
    const potentialClients: number[] = []
    const bankers: number[] = []

    for (const a of activeAgents) {
      const ca = this.agents.get(a.index)!
      const gk = `${Math.floor(a.homeX / cell)},${Math.floor(a.homeZ / cell)}`
      const cellList = homeGrid.get(gk)
      if (cellList) cellList.push(a.index)
      else homeGrid.set(gk, [a.index])

      if (a.citizen?.gensId) {
        const list = byGens.get(a.citizen.gensId)
        if (list) list.push(a.index)
        else byGens.set(a.citizen.gensId, [a.index])
      }
      if (a.lot >= 0) {
        const list = byLot.get(a.lot)
        if (list) list.push(a.index)
        else byLot.set(a.lot, [a.index])
      }
      if (ca.collegium) {
        const list = byCollegium.get(ca.collegium)
        if (list) list.push(a.index)
        else byCollegium.set(ca.collegium, [a.index])
      }
      if (ca.vicus) {
        const list = byVicus.get(ca.vicus)
        if (list) list.push(a.index)
        else byVicus.set(ca.vicus, [a.index])
      }
      if (a.flow >= 0) {
        const list = byFlow.get(a.flow)
        if (list) list.push(a.index)
        else byFlow.set(a.flow, [a.index])
      }
      if (ca.tradeId) {
        const tdKey = `${ca.tradeId}|${a.district ?? 'rome'}`
        const list = byTradeDistrict.get(tdKey)
        if (list) list.push(a.index)
        else byTradeDistrict.set(tdKey, [a.index])
        if (!isIronAge && (ca.tradeId === 'argentarius' || ca.tradeId === 'cambiavalute')) bankers.push(a.index)
      }
      if (ca.status === 'elite' || a.role === 'senator' || a.role === 'noble') {
        patrons.push(a.index)
      } else if (a.body !== 'child' && (ca.status === 'citizen' || ca.status === 'freed' || ca.status === 'commoner')) {
        potentialClients.push(a.index)
      }
    }

    // 1. Gens / Clan kin living simultaneously in Rome
    for (const list of byGens.values()) {
      for (let i = 0; i < list.length; i++) {
        if (list.length < 2) break
        const a = list[i]
        const ca = this.agents.get(a)!
        const partner = list[(i + 1) % list.length]
        const gensName = ca.input.citizen?.gensName ?? (isIronAge ? 'Hill Clan' : 'Gens')
        this.linkPair(
          a,
          partner,
          'kin',
          'kin',
          isIronAge ? `${gensName} hearth-kin` : `Gens ${gensName} kinsman`,
          isIronAge ? `${gensName} hearth-kin` : `Gens ${gensName} kinsman`,
          78,
        )
      }
    }

    // 2. Insula / Domus / Hut cluster co-residents & street neighbors
    for (const [lot, list] of byLot) {
      for (let i = 0; i + 1 < list.length && i < 6; i++) {
        this.linkPair(
          list[i],
          list[i + 1],
          'neighbor',
          'neighbor',
          isIronAge ? 'Neighboring hilltop hut' : 'Same-building neighbor',
          isIronAge ? 'Neighboring hilltop hut' : 'Same-building neighbor',
          62,
          `Lot #${lot}`,
        )
      }
    }

    // 3. Patron–Client (clientela) & Medieval Baronial Retainers (NEVER in Iron Age!)
    const salutatioSlotsByPatron = new Map<number, number>()
    const escortCountByPatron = new Map<number, number>()
    if (!isIronAge && patrons.length) {
      const salFrom = scaleRomanHora(6.25, this.calendar)
      const salTo = scaleRomanHora(8.25, this.calendar)
      for (let i = 0; i < potentialClients.length; i++) {
        const cliIdx = potentialClients[i]
        const cli = this.agents.get(cliIdx)!
        if (hashUnit(cli.input.seed, 801) > 0.45) continue
        // Prefer same gens or same faction, else deterministic patron
        let patIdx = patrons[hashU32(cli.input.seed, 802) % patrons.length]
        for (const cand of patrons) {
          const pc = this.agents.get(cand)!
          if (pc.input.citizen?.gensId && pc.input.citizen.gensId === cli.input.citizen?.gensId) {
            patIdx = cand
            break
          }
          if (isMedieval && pc.faction && pc.faction === cli.faction) {
            patIdx = cand
          }
        }
        const patron = this.agents.get(patIdx)!
        const sportulaStr = formatPeriodMoney(isMedieval ? 18 : 25, this.coinage)
        this.linkPair(
          cliIdx,
          patIdx,
          'patron',
          'client',
          isMedieval
            ? `Baronial lord (${patron.faction ?? 'House'} retainer · ${sportulaStr})`
            : `Patron (morning salutatio & ${sportulaStr} sportula)`,
          isMedieval
            ? `Tower retainer (${cli.occupation})`
            : `Client (attends morning salutatio)`,
          58,
          isMedieval ? 'Baronial Casa-Torre' : 'Morning Salutatio',
        )

        // Register deterministic dawn Salutatio physical queue outside patron's home node (Classical/Late Antique)
        const patHomeNode = patron.input.homeNode ?? patron.input.schedule[0]?.node ?? -1
        if (!isMedieval && patHomeNode >= 0 && cli.input.flow < 0) {
          const slot = salutatioSlotsByPatron.get(patIdx) ?? 0
          if (slot < 6) {
            salutatioSlotsByPatron.set(patIdx, slot + 1)
            this.salutatioByClient.set(cliIdx, {
              patronIndex: patIdx,
              patronName: patron.name,
              patronHomeNode: patHomeNode,
              fromHour: salFrom + slot * 0.06,
              toHour: Math.min(salTo + 0.15, salFrom + 1.5 + slot * 0.08),
              queueSlot: slot,
            })
          }
        }

        // Register 1-2 living walking escorts (adsectatores / baronial armigeri) per elite patron
        if (cli.input.flow < 0) {
          const esc = escortCountByPatron.get(patIdx) ?? 0
          if (esc < 2) {
            const rank = (esc + 1) as 1 | 2
            escortCountByPatron.set(patIdx, rank)
            this.escortByRetainer.set(cliIdx, {
              patronIndex: patIdx,
              patronName: patron.name,
              followRank: rank,
            })
            this.escortedPatrons.add(patIdx)
          }
        }
      }
    }

    // 4. Coworkers (same shop lot or same supply flow)
    for (const shop of this.shops.values()) {
      for (let i = 0; i + 1 < shop.staff.length && i < 6; i++) {
        this.linkPair(shop.staff[i], shop.staff[i + 1], 'coworker', 'coworker', `Coworker at ${shop.input.label}`, `Coworker at ${shop.input.label}`, 54, shop.input.label)
      }
    }
    for (const list of byFlow.values()) {
      for (let i = 0; i + 1 < list.length && i < 10; i += 2) {
        this.linkPair(list[i], list[i + 1], 'coworker', 'coworker', 'Fellow supply carrier', 'Fellow supply carrier', 50)
      }
    }

    // 5. Collegium / Arti / Hill-Curia peers
    for (const [guild, list] of byCollegium) {
      if (list.length < 2) continue
      for (let i = 0; i < list.length; i++) {
        const a = list[i]
        const b = list[(i + 1 + (hashU32(a, 811) % Math.min(4, list.length - 1))) % list.length]
        this.linkPair(a, b, 'collegium', 'collegium', `${guild} peer`, `${guild} peer`, 52, guild)
      }
    }

    // 6. Regular customers <-> shopkeepers
    for (const a of activeAgents) {
      const ca = this.agents.get(a.index)!
      for (const stop of a.schedule) {
        if ((stop.activity === 'market' || stop.activity === 'meal') && stop.interior.lot !== undefined) {
          const shop = this.shops.get(stop.interior.lot)
          if (!shop) continue
          if (shop.regulars.length < 18 && !shop.regulars.includes(a.index)) {
            shop.regulars.push(a.index)
          }
          if (shop.staff.length && ca.edges.length < 7) {
            const keeperIdx = shop.staff[hashU32(a.seed, 821) % shop.staff.length]
            this.linkPair(
              a.index,
              keeperIdx,
              'regular',
              'regular',
              isIronAge ? `Ford barter partner (${shop.input.tradeLabel})` : `Regular vendor (${shop.input.tradeLabel})`,
              isIronAge ? `Ford barter partner` : `Regular customer at ${shop.input.tradeLabel}`,
              44,
              shop.input.label,
            )
            break
          }
        }
      }
    }

    // 7. Shared-haunt friends & faction/vicus companions (and opposite-faction rivals!)
    const byHaunt = new Map<string, number[]>()
    for (const a of activeAgents) {
      for (const stop of a.schedule) {
        if (stop.activity === 'gym' || stop.activity === 'civic' || stop.activity === 'leisure' || stop.activity === 'worship') {
          const bKey = stop.interior.buildingKey ?? `node:${stop.node}`
          const hKey = `${bKey}@${Math.floor(stop.from / 2)}`
          const list = byHaunt.get(hKey)
          if (list) list.push(a.index)
          else byHaunt.set(hKey, [a.index])
        }
      }
    }
    for (const list of byHaunt.values()) {
      if (list.length < 2) continue
      for (let i = 0; i + 1 < list.length && i < 24; i += 2) {
        const a = list[i], b = list[i + 1]
        const ca = this.agents.get(a)!, cb = this.agents.get(b)!
        const sharedStop = ca.input.schedule.find(st =>
          st.activity === 'gym' || st.activity === 'civic' || st.activity === 'leisure' || st.activity === 'worship',
        )
        const place = sharedStop?.labelShown ?? 'the Forum'
        if (areRivalFactions(ca.faction, cb.faction) && hashUnit(ca.input.seed ^ cb.input.seed, 833) < 0.35) {
          this.linkPair(
            a,
            b,
            'rival',
            'rival',
            `Faction rival (${cb.faction}) at ${place}`,
            `Faction rival (${ca.faction}) at ${place}`,
            -42,
            place,
          )
        } else {
          this.linkPair(a, b, 'friend', 'friend', `Companion at ${place}`, `Companion at ${place}`, 48, place)
        }
      }
    }

    // 8. Vicus shrine neighbors & trade rivals
    for (const [vicusName, list] of byVicus) {
      if (list.length < 2) continue
      for (let i = 0; i + 1 < list.length && i < 16; i += 2) {
        const a = list[i], b = list[i + 1]
        const ca = this.agents.get(a)!, cb = this.agents.get(b)!
        if (ca.edges.length >= 7 || cb.edges.length >= 7) continue
        this.linkPair(a, b, 'neighbor', 'neighbor', `Fellow ${vicusName} resident`, `Fellow ${vicusName} resident`, 42, vicusName)
      }
    }

    for (const list of byTradeDistrict.values()) {
      if (list.length < 2) continue
      for (let i = 0; i + 1 < list.length && i < 6; i += 2) {
        const a = list[i], b = list[i + 1]
        const ca = this.agents.get(a)!, cb = this.agents.get(b)!
        if (ca.input.work?.lot === cb.input.work?.lot) continue
        this.linkPair(a, b, 'rival', 'rival', `Competing ${ca.occupation} nearby`, `Competing ${cb.occupation} nearby`, -38, ca.input.district ?? 'Rome')
      }
    }

    // 9. Banker creditors & debtors (zero moneylenders/usury in pre-coinage Iron Age!)
    if (!isIronAge && bankers.length) {
      for (const a of activeAgents) {
        const ca = this.agents.get(a.index)!
        if (ca.edges.length >= 8 || a.body === 'child' || ca.status === 'elite') continue
        if (hashUnit(a.seed, 841) < 0.12) {
          const bankerIdx = bankers[hashU32(a.seed, 842) % bankers.length]
          const debtBase = Math.round(28 + hashUnit(a.seed, 843) * 90)
          const debtStr = formatPeriodMoney(debtBase, this.coinage)
          this.linkPair(
            a.index,
            bankerIdx,
            'creditor',
            'debtor',
            `Creditor (${debtStr} taberna loan)`,
            `Debtor (${debtStr} owed)`,
            -14,
            isMedieval ? 'Banco di Cambio' : 'Mensa Argentaria',
            debtBase,
          )
        }
      }
    }

    // Guarantee every active citizen has at least 2 real living neighbors/contacts
    for (const a of activeAgents) {
      const ca = this.agents.get(a.index)!
      if (ca.edges.length >= 2) continue
      const kx = Math.floor(a.homeX / cell), kz = Math.floor(a.homeZ / cell)
      for (let dx = -1; dx <= 1 && ca.edges.length < 3; dx++) {
        for (let dz = -1; dz <= 1 && ca.edges.length < 3; dz++) {
          const bucket = homeGrid.get(`${kx + dx},${kz + dz}`)
          if (!bucket) continue
          for (const nbIdx of bucket) {
            if (nbIdx === a.index) continue
            this.linkPair(a.index, nbIdx, 'neighbor', 'neighbor', 'Neighborhood acquaintance', 'Neighborhood acquaintance', 36, a.district ?? 'Rome')
            if (ca.edges.length >= 3) break
          }
        }
      }
      // Sparse outer-suburb fallback: connect to nearest living resident with open edge capacity
      if (ca.edges.length < 1 && activeAgents.length > 1) {
        let bestIdx = -1
        let bestD2 = Infinity
        for (const cand of activeAgents) {
          if (cand.index === a.index) continue
          const cb = this.agents.get(cand.index)
          if (!cb || cb.edges.length >= 9 || cb.name === ca.name) continue
          if (ca.input.citizen?.id && ca.input.citizen.id === cb.input.citizen?.id) continue
          const d2 = (cand.homeX - a.homeX) ** 2 + (cand.homeZ - a.homeZ) ** 2
          if (d2 < bestD2) {
            bestD2 = d2
            bestIdx = cand.index
          }
        }
        if (bestIdx >= 0) {
          this.linkPair(a.index, bestIdx, 'neighbor', 'neighbor', 'District acquaintance', 'District acquaintance', 34, a.district ?? 'Rome')
        }
      }
    }
  }

  private compileDailyLedger(activeAgents: LivingWorldAgentInput[], flows: Flow[], daySeconds: number) {
    interface RawMarketAction {
      hour: number
      kind: 'delivery' | 'purchase' | 'meal' | 'wage' | 'stipendium' | 'bank_service' | 'grooming' | 'sportula' | 'dole' | 'bath_fee' | 'offering' | 'rent'
      actorIndex: number
      counterpartyIndex?: number
      lotIndex?: number
      goodId?: string
      qty?: number
      amountBase: number
      placeLabel: string
      itemName?: string
      customsBase?: number
    }

    const actions: RawMarketAction[] = []
    const secPerHour = daySeconds / 24
    const isIronAge = this.year < -625
    const isMedieval = this.year >= 550
    const isNundinae = this.calendar.dayKind === 'nundinae'
    const mareClausum = this.calendar.mareClausum

    // A. Carrier supply-flow deliveries (respecting Mare Clausum winter shipping thinning & Nundinae boost!)
    for (const a of activeAgents) {
      if (a.flow < 0 || a.flow >= flows.length) continue
      const f = flows[a.flow]
      const lot = f.to.lots.length ? f.to.lots[hashU32(a.seed, 203) % f.to.lots.length] : -1
      const shop = lot >= 0 ? this.shops.get(lot) : undefined
      if (!shop) continue
      const shiftHours = f.hours[0] < f.hours[1] ? (f.hours[1] - f.hours[0]) : (24 - f.hours[0] + f.hours[1])
      let deliveriesCount = Math.max(1, Math.min(4, Math.floor(shiftHours / 3)))
      if (isNundinae && RURAL_NUNDINAE_GOODS.has(f.good)) {
        deliveriesCount = Math.min(5, deliveriesCount + 1)
      }
      const unitPrice = unitPriceBaseFor(f.good, this.year, this.coinage, this.calendar, lot * 17 + this.year, this.realityMod)
      const batchQty = f.mode === 'cart' ? 8 : 4
      const wholesaleCost = Math.max(2, Math.round(unitPrice * batchQty * 0.55))
      for (let d = 0; d < deliveriesCount; d++) {
        // Winter Mare Clausum cuts maritime/Emporium arrival waves (~48% reduction)
        if (mareClausum && MARITIME_HARBOR_GOODS.has(f.good) && hashUnit(a.seed, 907 + d) > this.calendar.harborFlowMult) {
          continue
        }
        // Counterfactual siege blockades, famines, or shuttered shops curb supply deliveries
        if (this.realityMod) {
          if (this.realityMod.shutteredLots.has(lot)) continue
          if (this.realityMod.supplyMultiplier < 1 && hashUnit(a.seed, 909 + d) > this.realityMod.supplyMultiplier) {
            continue
          }
        }
        const offsetH = ((d + 0.35 + hashUnit(a.seed, 900 + d) * 0.45) / deliveriesCount) * shiftHours
        const hour = (f.hours[0] + offsetH) % 24
        const portoriumBase = !isIronAge && (f.from.kind === 'harbor' || f.from.kind === 'gate' || f.from.kind === 'store')
          ? Math.max(1, Math.round(wholesaleCost * 0.025))
          : 0
        actions.push({
          hour,
          kind: 'delivery',
          actorIndex: a.index,
          lotIndex: lot,
          goodId: f.good,
          qty: batchQty,
          amountBase: wholesaleCost,
          placeLabel: shop.input.label,
          customsBase: portoriumBase,
        })
      }
    }

    // B. Schedule-driven purchases, barter, meals, banking, barbershop, sportula, annona dole, wages/stipendium, baths, offerings & rent
    const annonaOffice = annonaOfficeForYear(this.year)
    const priceScaleMod = this.realityMod ? this.realityMod.priceMultiplier : 1.0
    const wealthScaleMod = this.realityMod ? this.realityMod.wealthMultiplier : 1.0

    for (const a of activeAgents) {
      const ca = this.agents.get(a.index)!
      const isSoldier = isMilitaryRole(a.role)
      const mil = isSoldier ? militaryProfileFor(this.year, a.seed) : undefined

      // Morning sportula / baronial retainer stipend (NEVER Iron Age)
      const patronEdge = !isIronAge ? ca.edges.find(e => e.relation === 'patron') : undefined
      if (patronEdge) {
        const sal = this.salutatioByClient.get(a.index)
        const sportulaHour = sal
          ? Math.min(23.5, sal.fromHour + 0.25 + hashUnit(a.seed, 911) * 0.6)
          : scaleRomanHora(6.5 + hashUnit(a.seed, 911) * 1.8, this.calendar)
        const rawSportula = isMedieval ? 18 : 25
        actions.push({
          hour: sportulaHour,
          kind: 'sportula',
          actorIndex: a.index,
          counterpartyIndex: patronEdge.targetIndex,
          amountBase: this.realityMod ? Math.max(2, Math.round(rawSportula * wealthScaleMod)) : rawSportula,
          placeLabel: isMedieval ? 'Baronial Casa-Torre' : 'Morning Salutatio',
        })
      }

      // Annona state grain-dole collection (strictly 123 BCE .. 536 CE token holders)
      if (annonaOffice && ca.baseGear.some(item => item.id === 'annona-token')) {
        const doleHour = scaleRomanHora(7.2 + hashUnit(a.seed, 912) * 2.1, this.calendar)
        actions.push({
          hour: doleHour,
          kind: 'dole',
          actorIndex: a.index,
          goodId: 'bread',
          qty: 2,
          amountBase: 0,
          placeLabel: annonaOffice,
          itemName: this.year >= 330 ? 'Annona state baked loaves (panis gradilis)' : 'Annona state grain & bread ration',
        })
      }

      // Banker / money-changer interest & coin-assay settlement (so argentarii & cambiavalute benches have live ledgers!)
      const creditorEdge = !isIronAge ? ca.edges.find(e => e.relation === 'creditor' && e.debtBase) : undefined
      if (creditorEdge && hashUnit(a.seed, 915) < 0.65) {
        const bankerAgent = this.agents.get(creditorEdge.targetIndex)
        const bankLot = bankerAgent?.input.work && bankerAgent.input.work.lot >= 0 ? bankerAgent.input.work.lot : undefined
        if (bankLot !== undefined && this.shops.has(bankLot)) {
          const bankHour = scaleRomanHora(9.2 + hashUnit(a.seed, 916) * 4.5, this.calendar)
          const rawFee = Math.max(2, Math.round((creditorEdge.debtBase ?? 40) * 0.06))
          actions.push({
            hour: bankHour,
            kind: 'bank_service',
            actorIndex: a.index,
            counterpartyIndex: creditorEdge.targetIndex,
            lotIndex: bankLot,
            amountBase: this.realityMod ? Math.max(1, Math.round(rawFee * priceScaleMod)) : rawFee,
            placeLabel: this.shops.get(bankLot)!.input.label,
            itemName: isMedieval ? 'coin assay & florin exchange fee' : 'monthly interest & denarius assay',
          })
        }
      }

      let earnedWageToday = false
      const itemNamesTable = isIronAge ? IRON_AGE_ITEM_NAMES : GOOD_ITEM_NAMES
      for (let sIdx = 0; sIdx < a.schedule.length; sIdx++) {
        const stop = a.schedule[sIdx]
        const span = Math.max(0.2, stop.to - stop.from)
        const txHour = Math.min(23.92, stop.from + Math.min(span * 0.35, 25 / secPerHour))

        if (stop.activity === 'market' && stop.interior.lot !== undefined) {
          const shop = this.shops.get(stop.interior.lot)
          if (shop && (shop.input.tradeId === 'argentarius' || shop.input.tradeId === 'cambiavalute') && !isIronAge) {
            const feeBase = Math.max(2, Math.round((isMedieval ? 4 : 5) * priceScaleMod))
            actions.push({
              hour: txHour,
              kind: 'bank_service',
              actorIndex: a.index,
              lotIndex: shop.input.lot,
              amountBase: feeBase,
              placeLabel: shop.input.label,
              itemName: isMedieval ? 'bill of exchange & coin weighing' : 'coin assay & deposit ledger entry',
            })
          } else if (shop && shop.input.tradeId === 'tonsor' && !isIronAge && a.body === 'male') {
            const shaveBase = Math.max(1, Math.round(2 * priceScaleMod))
            actions.push({
              hour: txHour,
              kind: 'grooming',
              actorIndex: a.index,
              lotIndex: shop.input.lot,
              amountBase: shaveBase,
              placeLabel: shop.input.label,
              itemName: 'razor shave, trim & street gossip',
            })
          } else if (shop && shop.input.sells.length) {
            const goodId = shop.input.sells[hashU32(a.seed, 920 + sIdx) % shop.input.sells.length]
            const stockEntry = shop.initialStock.get(goodId)
            const unitPrice = stockEntry?.unitPrice ?? unitPriceBaseFor(goodId, this.year, this.coinage, this.calendar, shop.input.lot, this.realityMod)
            const names = itemNamesTable[goodId] ?? GOOD_ITEM_NAMES[goodId] ?? [GOODS[goodId]?.label ?? goodId]
            const itemName = names[hashU32(a.seed, 930 + sIdx) % names.length]
            actions.push({
              hour: txHour,
              kind: 'purchase',
              actorIndex: a.index,
              lotIndex: shop.input.lot,
              goodId,
              qty: 1,
              amountBase: unitPrice,
              placeLabel: shop.input.label,
              itemName,
            })
            // Nundinae market days bring brisker basket-filling (extra produce/bread buy on a second beat)
            if (isNundinae && span >= 0.8 && shop.input.sells.length > 0 && hashUnit(a.seed, 936 + sIdx) < 0.42) {
              const g2 = shop.input.sells[hashU32(a.seed, 937 + sIdx) % shop.input.sells.length]
              const p2 = shop.initialStock.get(g2)?.unitPrice ?? unitPriceBaseFor(g2, this.year, this.coinage, this.calendar, shop.input.lot, this.realityMod)
              const n2 = itemNamesTable[g2] ?? GOOD_ITEM_NAMES[g2] ?? [GOODS[g2]?.label ?? g2]
              actions.push({
                hour: Math.min(23.94, stop.from + span * 0.68),
                kind: 'purchase',
                actorIndex: a.index,
                lotIndex: shop.input.lot,
                goodId: g2,
                qty: 1,
                amountBase: p2,
                placeLabel: shop.input.label,
                itemName: n2[hashU32(a.seed, 938 + sIdx) % n2.length],
              })
            }
          }
        } else if (stop.activity === 'meal' && stop.interior.lot !== undefined && stop.interior.lot !== a.lot) {
          const shop = this.shops.get(stop.interior.lot)
          if (shop) {
            const goodId = shop.input.sells[0] ?? 'bread'
            const unitPrice = unitPriceBaseFor(goodId, this.year, this.coinage, this.calendar, shop.input.lot, this.realityMod)
            actions.push({
              hour: txHour,
              kind: 'meal',
              actorIndex: a.index,
              lotIndex: shop.input.lot,
              goodId,
              qty: 1,
              amountBase: Math.max(2, Math.round(unitPrice * 1.15)),
              placeLabel: shop.input.label,
              itemName: isIronAge ? 'Spelt porridge & smoked mutton' : isMedieval ? 'Bean pottage & Castelli wine' : 'Hot puls stew & diluted wine',
            })
          }
        } else if (stop.activity === 'gym' && this.year >= -264 && this.year < 537) {
          actions.push({
            hour: txHour,
            kind: 'bath_fee',
            actorIndex: a.index,
            amountBase: this.realityMod ? Math.max(1, Math.round(1 * priceScaleMod)) : 1,
            placeLabel: stop.labelShown,
          })
        } else if (stop.activity === 'worship' && a.body !== 'child') {
          const rawOff = isIronAge ? 2 : ca.status === 'elite' ? 6 : 2
          actions.push({
            hour: txHour,
            kind: 'offering',
            actorIndex: a.index,
            amountBase: this.realityMod ? Math.max(1, Math.round(rawOff * priceScaleMod)) : rawOff,
            placeLabel: stop.labelShown,
          })
        } else if ((stop.activity === 'work' || stop.activity === 'patrol' || stop.activity === 'freight') && !earnedWageToday) {
          earnedWageToday = true
          const payHour = Math.min(23.85, stop.to - 0.15)
          const wageMult = this.realityMod
            ? this.realityMod.wageMultiplier
            : this.coinage.crisisLabel?.includes('Plague') || this.coinage.crisisLabel?.includes('Black Death') ? 1.45 : 1.0
          if (mil && !isIronAge && mil.dailyStipendiumBase > 0) {
            const stipBase = Math.max(4, Math.round(mil.dailyStipendiumBase * wageMult))
            actions.push({
              hour: payHour,
              kind: 'stipendium',
              actorIndex: a.index,
              amountBase: stipBase,
              placeLabel: `${mil.unitName} (${mil.treasuryName})`,
            })
          } else {
            const skilled = ca.tradeId !== undefined || ca.status === 'citizen' || ca.status === 'clergy'
            const wageRaw = isIronAge ? (skilled ? 10 : 6) : ca.status === 'enslaved' ? 3 : skilled ? 26 : 15
            const wageBase = Math.max(2, Math.round(wageRaw * wageMult * (0.85 + hashUnit(a.seed, 941) * 0.35)))
            actions.push({
              hour: payHour,
              kind: 'wage',
              actorIndex: a.index,
              lotIndex: a.work && a.work.lot >= 0 ? a.work.lot : undefined,
              amountBase: wageBase,
              placeLabel: stop.labelShown,
            })
          }
        }
      }

      // Daily insula/house rent accrual for non-elite adult tenants (NEVER Iron Age clan huts!)
      if (!isIronAge && a.body !== 'child' && ca.status !== 'elite' && ca.status !== 'enslaved') {
        const rawRent = (ca.status === 'citizen' ? 10 : 6) * (this.coinage.crisisLabel?.includes('Fire') ? 1.6 : 1.0)
        const rentBase = Math.max(2, Math.round(rawRent * (this.realityMod ? priceScaleMod : 1.0)))
        actions.push({
          hour: Math.min(23.7, scaleRomanHora(20.4, this.calendar) + hashUnit(a.seed, 951) * 0.7),
          kind: 'rent',
          actorIndex: a.index,
          amountBase: rentBase,
          placeLabel: isMedieval
            ? (a.district ? `Rione house rent (${a.district})` : 'Rione lodging rent')
            : (a.district ? `Insula rent (${a.district})` : 'Insula lodging rent'),
        })
      }
    }

    // Sort ALL daily economic events chronologically so shop stocks deplete & restock in true causal order
    actions.sort((a, b) => a.hour - b.hour || a.actorIndex - b.actorIndex)

    const liveStock = new Map<number, Map<string, number>>()
    for (const [lot, sh] of this.shops) {
      const m = new Map<string, number>()
      for (const [g, info] of sh.initialStock) m.set(g, info.qty)
      liveStock.set(lot, m)
    }

    for (const act of actions) {
      const actor = this.agents.get(act.actorIndex)
      if (!actor) continue
      const fmt = (v: number) => formatPeriodMoney(v, this.coinage)

      if (act.kind === 'delivery' && act.lotIndex !== undefined && act.goodId) {
        const shop = this.shops.get(act.lotIndex)
        const sMap = liveStock.get(act.lotIndex)
        if (!shop || !sMap) continue
        const entry = shop.initialStock.get(act.goodId)
        const cap = entry?.capacity ?? 24
        const prevQty = sMap.get(act.goodId) ?? 0
        const added = Math.max(1, Math.min(act.qty ?? 4, cap - prevQty + 4))
        sMap.set(act.goodId, Math.min(cap, prevQty + added))
        const haulFee = Math.max(2, Math.round(act.amountBase * 0.25))
        const goodLabel = GOODS[act.goodId]?.label ?? act.goodId
        const evCarrier: EconomicEvent = {
          hour: act.hour,
          kind: 'delivery',
          deltaBase: haulFee,
          formattedAmount: `+${fmt(haulFee)}`,
          summary: `Delivered ${added}× ${goodLabel} to ${act.placeLabel}`,
          lotIndex: act.lotIndex,
          goodId: act.goodId,
          qty: added,
        }
        const evShop: EconomicEvent = {
          hour: act.hour,
          kind: 'delivery',
          deltaBase: -act.amountBase,
          formattedAmount: `-${fmt(act.amountBase)}`,
          summary: `Restocked +${added} ${goodLabel} from ${actor.name}`,
          counterpartyIndex: actor.input.index,
          counterpartyName: actor.name,
          lotIndex: act.lotIndex,
          goodId: act.goodId,
          qty: added,
        }
        actor.events.push(evCarrier)
        shop.events.push(evShop)
        this.shopStockEvents.get(act.lotIndex)!.push({
          hour: act.hour,
          goodId: act.goodId,
          deltaQty: added,
          deltaTreasury: -act.amountBase,
          kind: 'delivery',
          event: evShop,
        })
        this.allTxHours.push({ hour: act.hour, kind: 'delivery', absBase: act.amountBase, goodId: act.goodId, customsBase: act.customsBase ?? 0 })
        continue
      }

      if ((act.kind === 'purchase' || act.kind === 'meal') && act.lotIndex !== undefined && act.goodId) {
        const shop = this.shops.get(act.lotIndex)
        const sMap = liveStock.get(act.lotIndex)
        if (!shop || !sMap) continue
        const curQty = sMap.get(act.goodId) ?? 0
        const goodLabel = GOODS[act.goodId]?.label ?? act.goodId
        if (curQty <= 0) {
          const stockoutEv: EconomicEvent = {
            hour: act.hour,
            kind: act.kind,
            deltaBase: 0,
            formattedAmount: fmt(0),
            summary: `Found ${act.placeLabel} out of ${goodLabel} (${mareClausum ? 'winter Mare Clausum shortage' : 'awaiting cart'})`,
            lotIndex: act.lotIndex,
            goodId: act.goodId,
            stockout: true,
          }
          actor.events.push(stockoutEv)
          shop.events.push({
            ...stockoutEv,
            summary: `Turned away ${actor.name} — out of ${goodLabel}`,
            counterpartyIndex: actor.input.index,
            counterpartyName: actor.name,
          })
          this.shopStockEvents.get(act.lotIndex)!.push({
            hour: act.hour,
            goodId: act.goodId,
            deltaQty: 0,
            deltaTreasury: 0,
            kind: 'stockout',
            event: stockoutEv,
          })
          this.allTxHours.push({ hour: act.hour, kind: act.kind, absBase: 0, goodId: act.goodId, stockout: true })
          continue
        }
        sMap.set(act.goodId, curQty - 1)
        const keeperIdx = shop.staff[0]
        const keeper = keeperIdx !== undefined ? this.agents.get(keeperIdx) : undefined
        const verb = isIronAge ? 'Bartered for' : 'Bought'
        const evBuyer: EconomicEvent = {
          hour: act.hour,
          kind: act.kind,
          deltaBase: -act.amountBase,
          formattedAmount: `-${fmt(act.amountBase)}`,
          summary: act.kind === 'meal'
            ? `Ate ${act.itemName ?? goodLabel} at ${act.placeLabel}`
            : `${verb} ${act.itemName ?? goodLabel} at ${act.placeLabel}`,
          counterpartyIndex: keeperIdx,
          counterpartyName: keeper?.name,
          lotIndex: act.lotIndex,
          goodId: act.goodId,
          qty: 1,
        }
        const evShop: EconomicEvent = {
          hour: act.hour,
          kind: 'sale',
          deltaBase: act.amountBase,
          formattedAmount: `+${fmt(act.amountBase)}`,
          summary: `${isIronAge ? 'Traded' : 'Sold'} ${act.itemName ?? goodLabel} to ${actor.name}`,
          counterpartyIndex: actor.input.index,
          counterpartyName: actor.name,
          lotIndex: act.lotIndex,
          goodId: act.goodId,
          qty: 1,
        }
        actor.events.push(evBuyer)
        if (act.kind === 'purchase') {
          actor.carryWindows.push({
            from: act.hour,
            to: Math.min(23.9, act.hour + 2.8),
            prop: propForGood(act.goodId),
          })
        }
        shop.events.push(evShop)
        this.shopStockEvents.get(act.lotIndex)!.push({
          hour: act.hour,
          goodId: act.goodId,
          deltaQty: -1,
          deltaTreasury: act.amountBase,
          kind: 'sale',
          event: evShop,
        })
        this.allTxHours.push({ hour: act.hour, kind: act.kind, absBase: act.amountBase, goodId: act.goodId })
        continue
      }

      if (act.kind === 'sportula' && act.counterpartyIndex !== undefined) {
        const patron = this.agents.get(act.counterpartyIndex)
        if (!patron) continue
        actor.events.push({
          hour: act.hour,
          kind: 'sportula',
          deltaBase: act.amountBase,
          formattedAmount: `+${fmt(act.amountBase)}`,
          summary: isMedieval
            ? `Received retainer stipend from ${patron.name}`
            : `Received morning sportula from patron ${patron.name}`,
          counterpartyIndex: patron.input.index,
          counterpartyName: patron.name,
        })
        patron.events.push({
          hour: act.hour,
          kind: 'sportula',
          deltaBase: -act.amountBase,
          formattedAmount: `-${fmt(act.amountBase)}`,
          summary: isMedieval
            ? `Paid tower retainer stipend to ${actor.name}`
            : `Distributed morning sportula to client ${actor.name}`,
          counterpartyIndex: actor.input.index,
          counterpartyName: actor.name,
        })
        this.allTxHours.push({ hour: act.hour, kind: 'sportula', absBase: act.amountBase })
        continue
      }

      if (act.kind === 'dole') {
        actor.events.push({
          hour: act.hour,
          kind: 'dole',
          deltaBase: 0,
          formattedAmount: 'Free (Annona)',
          summary: `Collected ${act.itemName ?? 'state grain ration'} (${act.placeLabel})`,
          goodId: 'bread',
          qty: act.qty ?? 2,
        })
        actor.carryWindows.push({ from: act.hour, to: Math.min(23.9, act.hour + 2.5), prop: 'basket' })
        this.allTxHours.push({ hour: act.hour, kind: 'dole', absBase: 0, rations: act.qty ?? 2 })
        continue
      }

      if (act.kind === 'bank_service' && act.lotIndex !== undefined) {
        const shop = this.shops.get(act.lotIndex)
        if (!shop) continue
        const keeperIdx = act.counterpartyIndex ?? shop.staff[0]
        const keeper = keeperIdx !== undefined ? this.agents.get(keeperIdx) : undefined
        const evClient: EconomicEvent = {
          hour: act.hour,
          kind: 'bank_service',
          deltaBase: -act.amountBase,
          formattedAmount: `-${fmt(act.amountBase)}`,
          summary: `Settled ${act.itemName ?? 'bank assay'} at ${act.placeLabel}`,
          counterpartyIndex: keeperIdx,
          counterpartyName: keeper?.name,
          lotIndex: act.lotIndex,
        }
        const evBank: EconomicEvent = {
          hour: act.hour,
          kind: 'sale',
          deltaBase: act.amountBase,
          formattedAmount: `+${fmt(act.amountBase)}`,
          summary: `Collected ${act.itemName ?? 'bank fee'} from ${actor.name}`,
          counterpartyIndex: actor.input.index,
          counterpartyName: actor.name,
          lotIndex: act.lotIndex,
        }
        actor.events.push(evClient)
        shop.events.push(evBank)
        this.shopStockEvents.get(act.lotIndex)!.push({
          hour: act.hour,
          goodId: '',
          deltaQty: 0,
          deltaTreasury: act.amountBase,
          kind: 'sale',
          event: evBank,
        })
        this.allTxHours.push({ hour: act.hour, kind: 'bank_service', absBase: act.amountBase })
        continue
      }

      if (act.kind === 'grooming' && act.lotIndex !== undefined) {
        const shop = this.shops.get(act.lotIndex)
        if (!shop) continue
        const keeperIdx = shop.staff[0]
        const keeper = keeperIdx !== undefined ? this.agents.get(keeperIdx) : undefined
        const evCust: EconomicEvent = {
          hour: act.hour,
          kind: 'grooming',
          deltaBase: -act.amountBase,
          formattedAmount: `-${fmt(act.amountBase)}`,
          summary: `Paid barber for ${act.itemName ?? 'shave & trim'} at ${act.placeLabel}`,
          counterpartyIndex: keeperIdx,
          counterpartyName: keeper?.name,
          lotIndex: act.lotIndex,
        }
        const evBarber: EconomicEvent = {
          hour: act.hour,
          kind: 'sale',
          deltaBase: act.amountBase,
          formattedAmount: `+${fmt(act.amountBase)}`,
          summary: `Shaved & trimmed ${actor.name}`,
          counterpartyIndex: actor.input.index,
          counterpartyName: actor.name,
          lotIndex: act.lotIndex,
        }
        actor.events.push(evCust)
        shop.events.push(evBarber)
        this.shopStockEvents.get(act.lotIndex)!.push({
          hour: act.hour,
          goodId: '',
          deltaQty: 0,
          deltaTreasury: act.amountBase,
          kind: 'sale',
          event: evBarber,
        })
        this.allTxHours.push({ hour: act.hour, kind: 'grooming', absBase: act.amountBase })
        continue
      }

      if (act.kind === 'stipendium') {
        actor.events.push({
          hour: act.hour,
          kind: 'stipendium',
          deltaBase: act.amountBase,
          formattedAmount: `+${fmt(act.amountBase)}`,
          summary: `Drew military stipendium as ${actor.occupation} — ${act.placeLabel}`,
        })
        this.allTxHours.push({ hour: act.hour, kind: 'stipendium', absBase: act.amountBase })
        continue
      }

      if (act.kind === 'wage') {
        actor.events.push({
          hour: act.hour,
          kind: 'wage',
          deltaBase: act.amountBase,
          formattedAmount: `+${fmt(act.amountBase)}`,
          summary: isIronAge
            ? `Earned hearth share of spelt & salt as ${actor.occupation} (${act.placeLabel})`
            : `Earned daily pay as ${actor.occupation} (${act.placeLabel})`,
          lotIndex: act.lotIndex,
        })
        if (act.lotIndex !== undefined && this.shops.has(act.lotIndex)) {
          const shop = this.shops.get(act.lotIndex)!
          const evWage: EconomicEvent = {
            hour: act.hour,
            kind: 'wage',
            deltaBase: -act.amountBase,
            formattedAmount: `-${fmt(act.amountBase)}`,
            summary: `Paid daily share to ${actor.name} (${actor.occupation})`,
            counterpartyIndex: actor.input.index,
            counterpartyName: actor.name,
            lotIndex: act.lotIndex,
          }
          shop.events.push(evWage)
          this.shopStockEvents.get(act.lotIndex)!.push({
            hour: act.hour,
            goodId: '',
            deltaQty: 0,
            deltaTreasury: -act.amountBase,
            kind: 'wage',
            event: evWage,
          })
        }
        this.allTxHours.push({ hour: act.hour, kind: 'wage', absBase: act.amountBase })
        continue
      }

      if (act.kind === 'bath_fee') {
        actor.events.push({
          hour: act.hour,
          kind: 'bath_fee',
          deltaBase: -act.amountBase,
          formattedAmount: `-${fmt(act.amountBase)}`,
          summary: `Paid balneaticum admission at ${act.placeLabel}`,
        })
        this.allTxHours.push({ hour: act.hour, kind: 'bath_fee', absBase: act.amountBase })
        continue
      }

      if (act.kind === 'offering') {
        actor.events.push({
          hour: act.hour,
          kind: 'offering',
          deltaBase: -act.amountBase,
          formattedAmount: `-${fmt(act.amountBase)}`,
          summary: isIronAge
            ? `Milk & spelt hearth offering at ${act.placeLabel}`
            : this.year >= 391
              ? `Alms & lamp oil offering at ${act.placeLabel}`
              : `Incense & votive offering at ${act.placeLabel}`,
        })
        this.allTxHours.push({ hour: act.hour, kind: 'offering', absBase: act.amountBase })
        continue
      }

      if (act.kind === 'rent') {
        actor.events.push({
          hour: act.hour,
          kind: 'rent',
          deltaBase: -act.amountBase,
          formattedAmount: `-${fmt(act.amountBase)}`,
          summary: `Set aside daily lodging rent (${act.placeLabel})`,
        })
        this.allTxHours.push({ hour: act.hour, kind: 'rent', absBase: act.amountBase })
      }
    }

    // C. Compile mutual social encounters + deterministic 3D face-to-face outdoor clusters!
    const seenPairs = new Set<string>()
    const gossipTopics = [
      this.calendar.gossipHeadline,
      this.coinage.crisisLabel
        ? `rising prices during the ${this.coinage.crisisLabel}`
        : isIronAge
          ? 'salt caravans crossing the Tiber ford'
          : isMedieval
            ? 'pilgrims arriving down the Via Francigena'
            : 'grain barges unloading down at the Emporium',
      isIronAge
        ? 'grazing rights between the Palatine and Quirinal flocks'
        : isMedieval
          ? 'baronial rivalries between Colonna and Orsini towers'
          : 'Circus chariot heats between the Blues and Greens',
      isIronAge
        ? 'ironwork and bronze clasps traded up the river'
        : isMedieval
          ? 'guild wages and Capitol market rates'
          : 'guild wages, contracts, and civic notices near the Forum',
      'family news, kinship ties, and marriage prospects',
    ]

    const addCluster = (idx: number, cl: OutdoorEncounterCluster) => {
      const list = this.outdoorClustersByAgent.get(idx)
      if (list) list.push(cl)
      else this.outdoorClustersByAgent.set(idx, [cl])
    }
    const hasOverlapCluster = (idx: number, fromH: number, toH: number): boolean => {
      const list = this.outdoorClustersByAgent.get(idx)
      if (!list) return false
      return list.some(c => !(toH <= c.fromHour - 0.1 || fromH >= c.toHour + 0.1))
    }

    for (const [idxA, ca] of this.agents) {
      for (const edge of ca.edges) {
        const idxB = edge.targetIndex
        const pairKey = idxA < idxB ? `${idxA}:${idxB}` : `${idxB}:${idxA}`
        if (seenPairs.has(pairKey)) continue
        seenPairs.add(pairKey)
        const cb = this.agents.get(idxB)
        if (!cb) continue

        let meetHour: number | null = null
        let meetPlace = edge.sharedPlace ?? 'Rome'
        let meetNode = -1
        let noteA = ''
        let noteB = ''

        if (edge.relation === 'patron' || edge.relation === 'client') {
          const client = edge.relation === 'patron' ? ca : cb
          const spEv = client.events.find(e => e.kind === 'sportula')
          meetHour = spEv?.hour ?? scaleRomanHora(7.2, this.calendar)
          meetPlace = isMedieval ? 'Baronial Casa-Torre' : 'Morning Salutatio'
          noteA = edge.relation === 'patron'
            ? (isMedieval ? `Reported to lord ${cb.name} at the tower hall` : `Greeted patron ${cb.name} at dawn salutatio and discussed petitions`)
            : (isMedieval ? `Met retainer ${cb.name} at the tower hall` : `Received client ${cb.name} during morning salutatio`)
          noteB = edge.relation === 'patron'
            ? (isMedieval ? `Met retainer ${ca.name} at the tower hall` : `Received client ${ca.name} during morning salutatio`)
            : (isMedieval ? `Reported to lord ${ca.name} at the tower hall` : `Greeted patron ${ca.name} at dawn salutatio and discussed petitions`)
        } else {
          for (const sa of ca.input.schedule) {
            const keyA = sa.interior.buildingKey ?? `node:${sa.node}`
            for (const sb of cb.input.schedule) {
              const keyB = sb.interior.buildingKey ?? `node:${sb.node}`
              if (keyA !== keyB) continue
              const lo = Math.max(sa.from, sb.from)
              const hi = Math.min(sa.to, sb.to)
              if (hi - lo >= 0.25) {
                meetHour = lo + Math.min(0.45, (hi - lo) * 0.35)
                meetPlace = sa.labelShown
                meetNode = sa.node
                const topic = gossipTopics[hashU32(ca.input.seed ^ cb.input.seed, 971) % gossipTopics.length]
                const factionTension = areRivalFactions(ca.faction, cb.faction)
                noteA = edge.relation === 'rival' || factionTension
                  ? `Exchanged heated words with ${cb.name} (${cb.faction ?? 'rival'}) at ${meetPlace} over ${topic}`
                  : `Spoke with ${cb.name} at ${meetPlace} about ${topic}`
                noteB = edge.relation === 'rival' || factionTension
                  ? `Exchanged heated words with ${ca.name} (${ca.faction ?? 'rival'}) at ${meetPlace} over ${topic}`
                  : `Spoke with ${ca.name} at ${meetPlace} about ${topic}`
                break
              }
            }
            if (meetHour !== null) break
          }
        }

        if (meetHour !== null) {
          ca.encounters.push({ hour: meetHour, withIndex: idxB, withName: cb.name, relation: edge.relation, place: meetPlace, note: noteA })
          const revRel = cb.edges.find(e => e.targetIndex === idxA)?.relation ?? edge.relation
          cb.encounters.push({ hour: meetHour, withIndex: idxA, withName: ca.name, relation: revRel, place: meetPlace, note: noteB })
          this.allEncounterHours.push(meetHour)

          // Schedule a physical 3D face-to-face outdoor conversation cluster for daytime non-carrier pairs
          if (
            meetNode >= 0 &&
            ca.input.flow < 0 &&
            cb.input.flow < 0 &&
            meetHour >= this.calendar.dawnHour &&
            meetHour <= this.calendar.duskHour + 1.4
          ) {
            const cFrom = Math.max(this.calendar.dawnHour, meetHour - 0.06)
            const cTo = Math.min(23.5, meetHour + 0.32)
            if (
              !hasOverlapCluster(idxA, cFrom, cTo) &&
              !hasOverlapCluster(idxB, cFrom, cTo) &&
              (this.outdoorClustersByAgent.get(idxA)?.length ?? 0) < 3 &&
              (this.outdoorClustersByAgent.get(idxB)?.length ?? 0) < 3
            ) {
              const slotOffset = (hashUnit(ca.input.seed ^ cb.input.seed, 977) - 0.5) * 4.5
              addCluster(idxA, {
                partnerIndex: idxB,
                partnerName: cb.name,
                relation: edge.relation,
                anchorNode: meetNode,
                place: meetPlace,
                fromHour: cFrom,
                toHour: cTo,
                side: -1,
                slotOffset,
              })
              addCluster(idxB, {
                partnerIndex: idxA,
                partnerName: ca.name,
                relation: revRel,
                anchorNode: meetNode,
                place: meetPlace,
                fromHour: cFrom,
                toHour: cTo,
                side: 1,
                slotOffset,
              })
              this.outdoorClusterPairCount++
            }
          }
        }
      }
    }

    // D. Compile 3- to 5-person dynamic outdoor Social Circles (plaza gossips, orator listeners,
    //    tavern companions, and children's knucklebones games) for daytime non-carrier citizens
    //    without conflicting with existing salutatio, escort, or 2-person conversation clusters.
    const daySeedSalt = Math.imul(this.calendar.dayIndex + 37, 0x45d9f3b)
    const hasOverlapCircle = (idx: number, fromH: number, toH: number): boolean => {
      if (hasOverlapCluster(idx, fromH, toH)) return true
      const list = this.socialCirclesByAgent.get(idx)
      if (!list) return false
      return list.some(c => !(toH <= c.fromHour - 0.12 || fromH >= c.toHour + 0.12))
    }
    const circleBuckets = new Map<string, { node: number; place: string; activity: DayPlanStop['activity']; members: { idx: number; seed: number; body: 'male' | 'female' | 'child'; from: number; to: number }[] }>()
    const bucketStep = 1.5
    const circleStartH = Math.max(7.2, this.calendar.dawnHour + 1.0)
    const circleEndH = Math.min(21.4, this.calendar.duskHour + 1.4)

    for (const a of activeAgents) {
      if (a.flow >= 0 || this.escortByRetainer.has(a.index)) continue
      const sal = this.salutatioByClient.get(a.index)
      for (const st of a.schedule) {
        if (
          st.activity === 'patrol' ||
          st.activity === 'freight' ||
          st.activity === 'home' ||
          st.activity === 'school' ||
          st.activity === 'gym'
        ) continue
        if (st.node < 0) continue
        const lo = Math.max(circleStartH, st.from + 0.08)
        const hi = Math.min(circleEndH, st.to - 0.08)
        if (hi - lo < 0.32) continue
        // Stagger bucket edges per node so the city never has synchronized top-of-bucket lulls!
        const phaseOff = (st.node % 3) * 0.5
        const b0 = Math.floor((lo - phaseOff) / bucketStep)
        const b1 = Math.floor((hi - phaseOff - 0.01) / bucketStep)
        for (let b = b0; b <= b1; b++) {
          const bLo = Math.max(lo, b * bucketStep + phaseOff)
          const bHi = Math.min(hi, (b + 1) * bucketStep + phaseOff)
          if (bHi - bLo < 0.30) continue
          if (sal && !(bHi <= sal.fromHour || bLo >= sal.toHour)) continue
          // Sample ~46% of eligible stop-buckets per day so plazas & neighborhoods visibly host 3–5 person circles
          if (hashUnit(a.seed ^ daySeedSalt, 1901 + b * 23 + st.node * 7) > 0.46) continue
          const key = `${st.node}@${b}`
          let bucket = circleBuckets.get(key)
          if (!bucket) {
            bucket = { node: st.node, place: st.labelShown, activity: st.activity, members: [] }
            circleBuckets.set(key, bucket)
          }
          if (bucket.members.length < 48) {
            bucket.members.push({ idx: a.index, seed: a.seed, body: a.body, from: bLo, to: bHi })
          }
        }
      }
    }

    let nextCircleId = 1
    const sortedBucketKeys = Array.from(circleBuckets.keys()).sort()
    for (const bKey of sortedBucketKeys) {
      const bucket = circleBuckets.get(bKey)!
      if (bucket.members.length < 3) continue
      // Sort by arrival window first (quantized to 0.25 h) + day-salted hash so co-present citizens actually overlap!
      bucket.members.sort((m1, m2) =>
        (Math.round(m1.from * 4) - Math.round(m2.from * 4)) ||
        (hashU32(m1.seed ^ daySeedSalt, 1931) - hashU32(m2.seed ^ daySeedSalt, 1931)) ||
        (m1.idx - m2.idx),
      )
      const usedInBucket = new Set<number>()
      for (let seedIdx = 0; seedIdx < bucket.members.length; seedIdx++) {
        const anchor = bucket.members[seedIdx]
        if (usedInBucket.has(anchor.idx)) continue
        if ((this.socialCirclesByAgent.get(anchor.idx)?.length ?? 0) >= 3) continue
        const ringSeed = hashU32(bucket.node * 97 + seedIdx * 13 + nextCircleId * 53, 1949 ^ daySeedSalt)
        const targetSize = 3 + (ringSeed % 3) // 3..5 citizens

        const slice = [anchor]
        let ovLo = anchor.from
        let ovHi = anchor.to
        for (let j = seedIdx + 1; j < bucket.members.length && slice.length < targetSize; j++) {
          const cand = bucket.members[j]
          if (usedInBucket.has(cand.idx)) continue
          if ((this.socialCirclesByAgent.get(cand.idx)?.length ?? 0) >= 3) continue
          const nextLo = Math.max(ovLo, cand.from)
          const nextHi = Math.min(ovHi, cand.to)
          if (nextHi - nextLo < 0.30) continue
          if (hasOverlapCircle(cand.idx, nextLo, Math.min(nextHi, nextLo + 0.55))) continue
          slice.push(cand)
          ovLo = nextLo
          ovHi = nextHi
        }
        if (slice.length < 3) continue

        const dur = Math.min(ovHi - ovLo, 0.45 + hashUnit(ringSeed, 1953) * 0.35)
        const cFrom = ovLo + hashUnit(ringSeed, 1951) * Math.max(0, (ovHi - ovLo) - dur)
        const cTo = Math.min(ovHi, cFrom + dur)
        if (cTo - cFrom < 0.25) continue
        if (slice.some(m => hasOverlapCircle(m.idx, cFrom, cTo))) continue

        for (const m of slice) usedInBucket.add(m.idx)

        const childCount = slice.filter(m => m.body === 'child').length
        const kind: SocialCircleKind =
          childCount >= 2
            ? 'games'
            : bucket.activity === 'meal' && !isIronAge
              ? 'tavern'
              : (bucket.activity === 'civic' || bucket.activity === 'leisure') && slice.length >= 4 && hashUnit(ringSeed, 1961) < 0.42
                ? 'orator'
                : 'gossip'

        const memberIndices = slice.map(m => m.idx)
        const circleId = nextCircleId++
        for (let slot = 0; slot < memberIndices.length; slot++) {
          const mIdx = memberIndices[slot]
          const rec: SocialCircleCluster = {
            circleId,
            kind,
            anchorNode: bucket.node,
            place: bucket.place,
            fromHour: cFrom,
            toHour: cTo,
            memberIndices,
            slotIndex: slot,
            ringSeed,
          }
          const list = this.socialCirclesByAgent.get(mIdx)
          if (list) list.push(rec)
          else this.socialCirclesByAgent.set(mIdx, [rec])
        }
        this.socialCircleCount++
      }
    }

    for (const ca of this.agents.values()) {
      ca.events.sort((a, b) => a.hour - b.hour)
      ca.encounters.sort((a, b) => a.hour - b.hour)
      ca.carryWindows.sort((a, b) => a.from - b.from)
    }
    for (const sh of this.shops.values()) {
      sh.events.sort((a, b) => a.hour - b.hour)
    }
  }

  // --- O(1) 3D Social Clustering & Carried-Prop Queries for Crowd ---------------------------------

  salutatioPlan(agentIndex: number): SalutatioPlan | null {
    return this.salutatioByClient.get(agentIndex) ?? null
  }

  escortPlan(agentIndex: number): EscortPlan | null {
    return this.escortByRetainer.get(agentIndex) ?? null
  }

  isEscortedPatron(agentIndex: number): boolean {
    return this.escortedPatrons.has(agentIndex)
  }

  activeOutdoorCluster(agentIndex: number, hour: number): OutdoorEncounterCluster | null {
    const list = this.outdoorClustersByAgent.get(agentIndex)
    if (!list) return null
    const h = ((hour % 24) + 24) % 24
    for (let i = 0; i < list.length; i++) {
      const c = list[i]
      if (h >= c.fromHour && h < c.toHour) return c
    }
    return null
  }

  activeSocialCircle(agentIndex: number, hour: number): SocialCircleCluster | null {
    const list = this.socialCirclesByAgent.get(agentIndex)
    if (!list) return null
    const h = ((hour % 24) + 24) % 24
    for (let i = 0; i < list.length; i++) {
      const c = list[i]
      if (h >= c.fromHour && h < c.toHour) return c
    }
    return null
  }

  /**
   * Fast O(1) deterministic 3D carried-prop resolver for visible outdoor agents.
   * At night, lanterns are restrained and historically grounded — never handed to the whole crowd:
   * night watchmen (Triumviri Nocturni / Vigiles) and escort retainers (*servi lanternarii*)
   * commonly carry light, while only a small minority of lone walking citizens (and very few
   * standing plaza-goers, at most one partner in a conversation pair or circle, and zero children
   * or escorted patrons) carry a handheld lantern.
   */
  carriedPropAt(
    agentIndex: number,
    hour: number,
    carryingGood: string | null,
    walking = true,
    behavior?: NpcMicroBehavior,
  ): CarriedPropKind {
    const ca = this.agents.get(agentIndex)
    if (!ca) return 'none'
    const h = ((hour % 24) + 24) % 24
    const isEarlyTwilight =
      (h >= this.calendar.duskHour + 0.55 && h < this.calendar.duskHour + 1.45) ||
      (h >= this.calendar.dawnHour - 0.55 && h < this.calendar.dawnHour - 0.15)
    const isDeepNight = h >= this.calendar.duskHour + 1.45 || h < this.calendar.dawnHour - 0.55
    if (isEarlyTwilight || isDeepNight) {
      const isIronAge = this.year < -625
      const handsBusyOrResting =
        behavior === 'sleeping' ||
        behavior === 'dozing' ||
        behavior === 'sitting_resting' ||
        behavior === 'eating_meal' ||
        behavior === 'drinking_tavern'
      if (ca.input.body !== 'child' && !this.escortedPatrons.has(agentIndex) && !handsBusyOrResting) {
        const roll = hashUnit(ca.input.seed, 991)
        const cluster = this.activeOutdoorCluster(agentIndex, h)
        const circle = !cluster ? this.activeSocialCircle(agentIndex, h) : null
        if (cluster) {
          // At most one person in a conversing pair holds a lantern — never both
          const pairChance = isIronAge ? 0.05 : isDeepNight ? 0.12 : 0.08
          if (cluster.side === -1 && hashUnit(ca.input.seed, 993) < pairChance) {
            return 'lantern'
          }
        } else if (circle) {
          // At most one person in a multi-person circle holds a lantern
          const circChance = isIronAge ? 0.04 : isDeepNight ? 0.09 : 0.05
          if (circle.slotIndex === 0 && hashUnit(ca.input.seed, 995) < circChance) {
            return 'lantern'
          }
        } else if (this.escortByRetainer.has(agentIndex)) {
          // Retainer (*servus lanternarius*) lights the way for their empty-handed patron
          const escortChance = !walking ? 0.10 : isIronAge ? 0.20 : isDeepNight ? 0.55 : 0.42
          if (roll < escortChance) return 'lantern'
        } else if (isMilitaryRole(ca.input.role)) {
          const mil = militaryProfileFor(this.year, ca.input.seed)
          const baseWatch = mil.nightDutyBias >= 0.7
            ? (isDeepNight ? 0.68 : 0.48)
            : (isIronAge ? 0.14 : isDeepNight ? 0.24 : 0.14)
          const watchChance = walking ? baseWatch : baseWatch * 0.28
          if (roll < watchChance) return 'lantern'
        } else if (ca.input.flow >= 0) {
          // Night supply porters set down lanterns while loading/unloading; lead walking carriers hold one
          const carrierChance = !walking
            ? 0.04
            : carryingGood
              ? (isIronAge ? 0.05 : isDeepNight ? 0.12 : 0.07)
              : (isIronAge ? 0.07 : isDeepNight ? 0.18 : 0.10)
          if (roll < carrierChance) return 'lantern'
        } else if (walking) {
          const walkChance = isIronAge ? 0.06 : isDeepNight ? 0.16 : 0.06
          if (roll < walkChance) return 'lantern'
        } else {
          // Standing / gathering in lit squares, shrines, or assemblies rarely hold handheld lanterns
          const standChance = isIronAge ? 0.015 : isDeepNight ? 0.035 : 0.02
          if (roll < standChance) return 'lantern'
        }
      }
    }
    if (behavior === 'sleeping' || behavior === 'dozing') return 'none'
    if (behavior === 'drinking_tavern') return 'cup'
    if (behavior === 'eating_meal' || behavior === 'snacking') return 'bread'
    if (behavior === 'drawing_water' && ca.input.body !== 'child') return 'amphora'
    if (carryingGood) return propForGood(carryingGood)
    for (let i = 0; i < ca.carryWindows.length; i++) {
      const w = ca.carryWindows[i]
      if (h >= w.from && h < w.to) return w.prop
    }
    return ca.defaultDayProp
  }

  // --- Live Economy, Inventory & Social Graph Snapshots -------------------------------------------

  /** Evaluate an agent's live purse, personal inventory, social graph, ledger, and encounters at `hour ∈ [0, 24)`. */
  agentSnapshot(agentIndex: number, hour: number, carryingGood?: string | null): AgentEconomySnapshot | null {
    const ca = this.agents.get(agentIndex)
    if (!ca) return null
    const h = ((hour % 24) + 24) % 24
    let purse = ca.basePurse
    let earned = 0
    let spent = 0
    const completedEvents: EconomicEvent[] = []
    const dynamicItems = new Map<string, InventoryItem>()

    for (const ev of ca.events) {
      if (ev.hour > h) break
      completedEvents.push(ev)
      purse += ev.deltaBase
      if (ev.deltaBase > 0) earned += ev.deltaBase
      else if (ev.deltaBase < 0) spent += -ev.deltaBase

      if ((ev.kind === 'purchase' || ev.kind === 'dole') && !ev.stockout && ev.goodId) {
        const key = `bought:${ev.goodId}`
        const existing = dynamicItems.get(key)
        const qty = ev.qty ?? 1
        if (existing) {
          existing.qty += qty
          existing.acquiredAt = ev.hour
        } else {
          const itemLabel = ev.summary
            .replace(/^(Bought|Bartered for|Collected)\s+/i, '')
            .replace(/\s+(at|from)\s+.+$/i, '')
          dynamicItems.set(key, {
            id: key,
            name: itemLabel,
            category: ev.goodId === 'bread' || ev.goodId === 'produce' || ev.goodId === 'meat' || ev.goodId === 'fish' || ev.goodId === 'wine' ? 'food' : 'good',
            qty,
            goodId: ev.goodId,
            acquiredAt: ev.hour,
          })
        }
      }
    }

    // Evening home cena consumes perishable food acquired earlier in the day
    const cenaCutoff = scaleRomanHora(20.4, this.calendar)
    if (h >= cenaCutoff) {
      for (const [key, item] of dynamicItems) {
        if (item.category === 'food') {
          item.qty = Math.max(0, item.qty - 1)
          if (item.qty === 0) dynamicItems.delete(key)
        }
      }
    }

    const items: InventoryItem[] = [...ca.baseGear, ...dynamicItems.values()]
    if (carryingGood) {
      items.unshift({
        id: `cargo:${carryingGood}`,
        name: `In transit: ${GOODS[carryingGood]?.label ?? carryingGood} load`,
        category: 'cargo',
        qty: 1,
        goodId: carryingGood,
      })
    }

    const encountersToday = ca.encounters.filter(e => e.hour <= h)
    const debtEdge = ca.edges.find(e => e.relation === 'creditor' && e.debtBase)
    const owedEdge = ca.edges.find(e => e.relation === 'debtor' && e.debtBase)
    const debtSummary = debtEdge
      ? `Owes ${formatPeriodMoney(debtEdge.debtBase!, this.coinage)} to ${debtEdge.targetName}`
      : owedEdge
        ? `Owed ${formatPeriodMoney(owedEdge.debtBase!, this.coinage)} by ${owedEdge.targetName}`
        : undefined

    return {
      agentIndex,
      coinage: this.coinage,
      calendar: this.calendar,
      purseBase: purse,
      purseFormatted: formatPeriodMoney(purse, this.coinage),
      earnedTodayBase: earned,
      earnedTodayFormatted: formatPeriodMoney(earned, this.coinage),
      spentTodayBase: spent,
      spentTodayFormatted: formatPeriodMoney(spent, this.coinage),
      wealthTier: wealthTierOf(purse, ca.status, this.year),
      collegium: ca.collegium,
      faction: ca.faction,
      vicus: ca.vicus,
      debtSummary,
      items,
      socialGraph: ca.edges.map(e => ({ ...e })),
      ledgerToday: completedEvents.slice(-10),
      encountersToday: encountersToday.slice(-8),
    }
  }

  /** Evaluate a shop/workshop lot's live stock levels, prices, daily sales, deliveries, and customers at `hour`. */
  shopSnapshot(lotIndex: number, hour: number): ShopEconomySnapshot | null {
    const sh = this.shops.get(lotIndex)
    if (!sh) return null
    const h = ((hour % 24) + 24) % 24
    const stockState = new Map<string, number>()
    for (const [g, info] of sh.initialStock) stockState.set(g, info.qty)

    let treasury = sh.initialTreasury
    let revenueToday = 0
    let salesToday = 0
    let stockoutsToday = 0
    let deliveriesToday = 0
    const recentEvents: EconomicEvent[] = []

    const events = this.shopStockEvents.get(lotIndex) ?? []
    for (const se of events) {
      if (se.hour > h) break
      treasury += se.deltaTreasury
      if (se.kind === 'sale') {
        salesToday++
        revenueToday += se.deltaTreasury
      } else if (se.kind === 'delivery') {
        deliveriesToday++
      } else if (se.kind === 'stockout') {
        stockoutsToday++
      }
      if (se.goodId && stockState.has(se.goodId)) {
        const cap = sh.initialStock.get(se.goodId)!.capacity
        const nextQty = Math.max(0, Math.min(cap, (stockState.get(se.goodId) ?? 0) + se.deltaQty))
        stockState.set(se.goodId, nextQty)
      }
      recentEvents.push(se.event)
    }

    const stock: ShopStockEntry[] = []
    for (const [goodId, info] of sh.initialStock) {
      const g = GOODS[goodId]
      stock.push({
        goodId,
        label: g?.label ?? goodId,
        qty: stockState.get(goodId) ?? 0,
        capacity: info.capacity,
        unitPriceBase: info.unitPrice,
        unitPriceFormatted: formatPeriodMoney(info.unitPrice, this.coinage),
        color: g?.color ?? '#d0b08a',
      })
    }

    const staff = sh.staff
      .map(idx => this.agents.get(idx))
      .filter((c): c is CompiledAgent => Boolean(c))
      .map(c => ({ index: c.input.index, name: c.name, occupation: c.occupation }))
    const regulars = sh.regulars
      .slice(0, 8)
      .map(idx => this.agents.get(idx))
      .filter((c): c is CompiledAgent => Boolean(c))
      .map(c => ({ index: c.input.index, name: c.name, occupation: c.occupation }))

    return {
      lotIndex,
      tradeId: sh.input.tradeId,
      tradeLabel: sh.input.tradeLabel,
      coinage: this.coinage,
      calendar: this.calendar,
      treasuryBase: treasury,
      treasuryFormatted: formatPeriodMoney(treasury, this.coinage),
      revenueTodayBase: revenueToday,
      revenueTodayFormatted: formatPeriodMoney(revenueToday, this.coinage),
      salesToday,
      stockoutsToday,
      deliveriesToday,
      stock,
      staff,
      regulars,
      recentEvents: recentEvents.slice(-8),
    }
  }

  /** City-wide live macro summary for the current historical year, calendar day, and Roman clock hour. */
  citySummary(hour: number): CityEconomySummary {
    const h = ((hour % 24) + 24) % 24
    let transactionsToday = 0
    let deliveriesToday = 0
    let stockoutsToday = 0
    let totalVolBase = 0
    let customsRevenueTodayBase = 0
    let militaryPayrollTodayBase = 0
    let bankingVolumeTodayBase = 0
    let annonaRationsToday = 0
    const salesByGood = new Map<string, number>()

    for (const tx of this.allTxHours) {
      if (tx.hour > h) break
      if (tx.kind === 'dole') {
        annonaRationsToday += tx.rations ?? 2
        continue
      }
      if (tx.stockout) {
        stockoutsToday++
        continue
      }
      transactionsToday++
      totalVolBase += tx.absBase
      if (tx.kind === 'delivery') {
        deliveriesToday++
        customsRevenueTodayBase += tx.customsBase ?? 0
      } else if (tx.kind === 'stipendium') {
        militaryPayrollTodayBase += tx.absBase
      } else if (tx.kind === 'bank_service') {
        bankingVolumeTodayBase += tx.absBase
      }
      if ((tx.kind === 'purchase' || tx.kind === 'meal') && tx.goodId) {
        salesByGood.set(tx.goodId, (salesByGood.get(tx.goodId) ?? 0) + 1)
      }
    }

    let encountersToday = 0
    for (const eh of this.allEncounterHours) {
      if (eh <= h) encountersToday++
    }

    const topGoods = Array.from(salesByGood.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 5)
      .map(([goodId, sales]) => ({
        goodId,
        label: GOODS[goodId]?.label ?? goodId,
        sales,
        unitPriceFormatted: formatPeriodMoney(unitPriceBaseFor(goodId, this.year, this.coinage, this.calendar, 0, this.realityMod), this.coinage),
      }))

    const governance = cityGovernanceAndMilitary(this.year, this.corpsCounts)

    return {
      year: this.year,
      hour: h,
      coinage: this.coinage,
      calendar: this.calendar,
      activeCitizens: this.agents.size,
      activeShops: this.shops.size,
      socialEdgeCount: this.totalEdgeCount,
      transactionsToday,
      deliveriesToday,
      encountersToday,
      stockoutsToday,
      salutatioQueues: this.salutatioByClient.size,
      escortRetainers: this.escortByRetainer.size,
      outdoorClusterPairs: this.outdoorClusterPairCount,
      socialCircles: this.socialCircleCount,
      totalTradeVolumeFormatted: formatPeriodMoney(totalVolBase, this.coinage),
      priceIndexPct: Math.round(this.coinage.crisisMultiplier * 100),
      topGoods,
      treasuryName: governance.treasuryName,
      customsTaxLabel: governance.customsTaxLabel,
      customsRevenueTodayBase,
      customsRevenueTodayFormatted: formatPeriodMoney(customsRevenueTodayBase, this.coinage),
      militaryPayrollTodayBase,
      militaryPayrollTodayFormatted: formatPeriodMoney(militaryPayrollTodayBase, this.coinage),
      bankingVolumeTodayBase,
      bankingVolumeTodayFormatted: formatPeriodMoney(bankingVolumeTodayBase, this.coinage),
      annonaOfficeName: governance.annonaOfficeName,
      annonaRationsToday,
      garrisonCount: governance.garrisonAgents,
      corpsBreakdown: governance.corpsBreakdown,
      governance,
    }
  }
}
