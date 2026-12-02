// The city's buildings in words: what a house is in its time and place, the shop or workshop on its
// ground floor and what it trades, who lives in it floor by floor, and the landmarks' own stories.
import { citizenToPerson, type RomanPopulationRegistry } from './demographics'
import type { GeneratedCity } from './generate'
import { lang, locale, mark, t, tp } from './i18n'
import { evolveLotShopRoom, type RoomEvolutionPhase } from './interiorEvolution'
import { buildLotInterior } from './interiors'
import { GOODS, personFor, phrase, seedOf, tradeIn, type Person, type Region, type Trade } from './society'
import { buildCanonicalLotStory, roomRoleAndStory } from './stories'
import { formatYear } from './time'
import type { Culture } from './types'
import { resolveAtlasAt, type AtlasPhase } from './urbanAtlas'
import { makeRng } from './rng'

export interface LotInfo {
  index: number
  kind: string
  title: string
  /** the title in the visitor's language */
  titleShown: string
  floors: number
  built?: number
  gone?: number
  district?: string
  street?: string
  trade?: Trade
  works: boolean
  /** the people who live there, floor by floor (the floor's name is for the screen) */
  residents: { floor: string; people: Person[] }[]
  /** the shopkeeper or master of the workshop */
  keeper?: Person
  /** Multi-century purpose evolution history of this building's ground-floor shop / workspace */
  roomEvolution?: RoomEvolutionPhase[]
  /** Predictive Urban Atlas quarter & guild designation for this building */
  atlasZone?: {
    id: string
    name: string
    latinName: string
    category: string
    prediction: string
    phases: AtlasPhase[]
  }
  /** Canonical offline-generated historical narrative saved for this building */
  story?: string
  /** Full floor-by-floor labeled room directory with predictive purpose, plain role, story, and active time duration */
  roomsSummary?: {
    floor: number
    rooms: {
      id: string
      nameShown: string
      kind: string
      role: string
      story: string
      purpose: string
      from?: number
      to?: number
    }[]
  }[]
}

export class Places {
  constructor(
    readonly city: GeneratedCity,
    readonly cityName: string,
    readonly region: Region,
    readonly demographics?: RomanPopulationRegistry,
  ) {}

  /** the lot under a point, standing in a year */
  lotAt(x: number, z: number, year: number): number {
    const f = this.city.lots.f
    let best = -1, bd = Infinity
    for (let i = 0; i < f.length / 8; i++) {
      const cx = f[i * 8], cz = f[i * 8 + 1]
      const dx = x - cx, dz = z - cz
      const r = Math.max(f[i * 8 + 3], f[i * 8 + 4]) * 0.75
      if (dx * dx + dz * dz > r * r) continue
      if (year < f[i * 8 + 5] || year >= f[i * 8 + 6]) continue
      // inside its rotated rectangle
      const c = Math.cos(-f[i * 8 + 2]), s = Math.sin(-f[i * 8 + 2])
      const u = dx * c - dz * s, v = dx * s + dz * c
      if (Math.abs(u) > f[i * 8 + 3] / 2 + 0.6 || Math.abs(v) > f[i * 8 + 4] / 2 + 0.6) continue
      const d = dx * dx + dz * dz
      if (d < bd) { bd = d; best = i }
    }
    return best
  }

  /** the landmark under a point, standing in a year */
  siteAt(x: number, z: number, year: number): number {
    let best = -1, bestArea = Infinity
    this.city.sites.forEach((s, i) => {
      if (year < s.from || year >= s.to) return
      const c = Math.cos(-s.rot), sn = Math.sin(-s.rot)
      const dx = x - s.x, dz = z - s.z
      const u = dx * c - dz * sn, v = dx * sn + dz * c
      if (Math.abs(u) > s.L / 2 + 1 || Math.abs(v) > s.W / 2 + 1) return
      // the smallest one there: a temple inside its forum
      if (s.L * s.W < bestArea) { bestArea = s.L * s.W; best = i }
    })
    return best
  }

  /** the culture that built the house (its look) */
  cultureOfLot(i: number, fallback: Culture): Culture {
    return this.city.districts[this.city.lots.district[i]]?.culture ?? fallback
  }

  /** the culture of the people living there in the year shown: the era's, unless the plan gives the quarter its own */
  peopleCulture(i: number): Culture {
    const d = this.city.districts[this.city.lots.district[i]]
    return d?.own ? d.culture : this.city.era.culture
  }

  /** the shop's trade in the year shown: shops change hands and trades over the centuries */
  tradeOfLot(i: number, year: number, _fallback?: Culture): Trade | undefined {
    void _fallback
    return tradeIn(this.city.lots.trade[i], this.city.era.culture, year, seedOf(this.cityName, 'trade', i))
  }

  /** a short label for a shop or workshop, or the house: "a bakery on the Vicus Patricius" */
  lotLabel(i: number, year: number, fallback: Culture): string {
    const trade = this.tradeOfLot(i, year, fallback)
    if (!trade) return this.homeLabel(i, year, fallback)
    return `${article(trade.label)} ${trade.label}${this.where(i)}`
  }

  /** where someone lives: "an insula on the Vicus Patricius, above a bakery" */
  homeLabel(i: number, year: number, fallback: Culture): string {
    if (i < 0) return 'a house in the city'
    const name = this.city.lots.name[i]
    if (name) return `${name}${this.where(i)}`
    const kind = houseKind(this.cultureOfLot(i, fallback), this.lotFloors(i), this.wealthOf(i))
    const trade = this.city.lots.works[i] ? undefined : this.tradeOfLot(i, year, fallback)
    return `${article(kind)} ${kind}${this.where(i)}${trade ? `, above ${article(trade.label)} ${trade.label}` : ''}`
  }

  private where(i: number): string {
    const st = this.streetOf(i), dn = this.districtOf(i)
    return st ? ` on the ${st}` : dn ? ` in ${dn}` : ''
  }

  /** lotLabel in the visitor's language, for the screen (lotLabel stays English: it goes to civs in a persona) */
  lotLabelShown(i: number, year: number, fallback: Culture): string {
    if (lang() === 'en') return this.lotLabel(i, year, fallback)
    const trade = this.tradeOfLot(i, year, fallback)
    if (!trade) return this.homeLabelShown(i, year, fallback)
    return this.whereShown(t(trade.label), i)
  }

  /** homeLabel in the visitor's language, for the screen */
  homeLabelShown(i: number, year: number, fallback: Culture): string {
    if (lang() === 'en') return this.homeLabel(i, year, fallback)
    if (i < 0) return t('a house in the city')
    const name = this.city.lots.name[i]
    if (name) return this.whereShown(name, i)
    const kind = houseKind(this.cultureOfLot(i, fallback), this.lotFloors(i), this.wealthOf(i))
    const trade = this.city.lots.works[i] ? undefined : this.tradeOfLot(i, year, fallback)
    const home = this.whereShown(t(kind), i)
    return trade ? t('{home}, above a {shop}', { home, shop: t(trade.label) }) : home
  }

  private whereShown(what: string, i: number): string {
    const st = this.streetOf(i), dn = this.districtOf(i)
    return st ? t('{place} on the {street}', { place: what, street: st }) : dn ? t('{place} in {district}', { place: what, district: dn }) : what
  }

  lotFloors(i: number) { return this.city.lots.f[i * 8 + 7] }
  wealthOf(i: number) { return this.city.districts[this.city.lots.district[i]]?.wealth ?? 0.4 }
  streetOf(i: number): string | undefined {
    const s = this.city.lots.street[i]
    return s >= 0 ? this.city.streetNames[s]?.name || undefined : undefined
  }
  districtOf(i: number): string | undefined {
    const raw = this.city.districts[this.city.lots.district[i]]?.name
    if (!raw || /^(infill-|suburb-belt-)/.test(raw)) return undefined
    return raw
  }

  /** everything about a house, for its info panel */
  lot(i: number, year: number, fallback: Culture): LotInfo {
    const f = this.city.lots.f
    const culture = this.cultureOfLot(i, fallback)
    const people = this.peopleCulture(i)
    const floors = Math.round(f[i * 8 + 7])
    const wealth = this.wealthOf(i)
    const trade = this.tradeOfLot(i, year, fallback)
    const works = this.city.lots.works[i] === 1
    const kind = houseKind(culture, floors, wealth)
    const built = f[i * 8 + 5] > -50000 ? f[i * 8 + 5] : undefined
    const gone = f[i * 8 + 6] < 50000 ? f[i * 8 + 6] : undefined
    const rng = makeRng(seedOf(this.cityName, 'lot', i))
    const area = f[i * 8 + 3] * f[i * 8 + 4]
    const residents: LotInfo['residents'] = []
    const home = this.homeLabel(i, year, fallback)
    const homeShown = this.homeLabelShown(i, year, fallback)
    const district = this.districtOf(i)
    const person = (role: string, body: 'male' | 'female' | 'child', k: number, work?: { occupation: string; place: string; placeShown?: string }) => {
      if (this.demographics && this.region === 'italy') {
        const slotSeed = seedOf(this.cityName, 'lot-dynasty', i, k)
        const cit = this.demographics.citizenForSlot({
          slotSeed,
          year,
          eraId: this.city.era.id,
          role,
          body,
          district,
          occupation: work?.occupation,
        })
        return citizenToPerson(cit, home, homeShown, work?.place, work?.placeShown)
      }
      return personFor({ culture: people, region: this.region, year, role, body, seed: seedOf(this.cityName, 'lot', i, k), home, homeShown, work })
    }
    let keeper: Person | undefined
    if (trade) {
      // in Rome many shops were run by freedmen, or by slaves for their owners
      const place = phrase(mark('the {shop} here'), { shop: trade.label }, { shop: t(trade.label) })
      keeper = person(people === 'roman' && rng.chance(0.4) ? 'slave' : 'plebeian', rng.chance(0.75) ? 'male' : 'female', 0, { occupation: trade.worker, place: place.en, placeShown: place.shown })
      if (people === 'roman' && keeper.status !== 'enslaved') keeper = { ...keeper, status: 'freed' }
    }
    if (MULTI.has(kind)) {
      // flats by floor: in Rome the best flats were low and the poorest high up under the roof; later the reverse
      const perFloor = Math.max(1, Math.round(area / 110))
      for (let fl = trade ? 1 : 0; fl < floors && residents.length < 8; fl++) {
        const households: Person[] = []
        const low = fl <= 1
        for (let h = 0; h < perFloor && households.length < 6; h++) {
          const k = fl * 10 + h + 1
          // the head of each household; a widow or a woman on her own about a third of the time
          const female = rng.chance(0.35)
          const role = low && wealth > 0.5 ? 'citizen' : female ? 'woman' : 'plebeian'
          households.push(person(role, female ? 'female' : 'male', k))
        }
        residents.push({ floor: t(floorName(fl, culture)), people: households })
      }
    } else if (!(works && floors <= 1)) {
      // one household: the family, and in a rich house its servants (in Rome, its slaves)
      const rich = wealth > 0.65
      const headFemale = rng.chance(0.3)
      const household: Person[] = [person(rich ? (people === 'roman' || people === 'greek' ? 'citizen' : 'noble') : headFemale ? 'woman' : 'plebeian', headFemale ? 'female' : 'male', 1)]
      // each to their own duty: the door, the kitchen, the children, the accounts
      const duties = [...SERVANTS[people === 'roman' || people === 'greek' ? 'ancient' : 'later']]
      const staff = rich ? rng.int(1, 4) : 0
      for (let k = 0; k < staff && duties.length; k++) {
        const duty = duties.splice(Math.floor(rng() * duties.length), 1)[0]
        const female = duty === 'nurse' || duty === 'maid' ? true : duty.startsWith('door') || duty.startsWith('litter') || duty === 'groom' || duty === 'porter' ? false : rng.chance(0.4)
        household.push(person(people === 'roman' || people === 'greek' ? 'slave' : 'plebeian', female ? 'female' : 'male', 2 + k, { occupation: duty, place: 'the household', placeShown: t('the household') }))
      }
      residents.push({ floor: rich ? t('The household and its servants') : t('The household'), people: household })
    }
    const title = this.city.lots.name[i] || (trade ? `${cap(kind)} with ${article(trade.label)} ${trade.label}` : cap(kind))
    const districtUse = this.city.districts[this.city.lots.district[i]]?.use ?? 'residential'
    const roomEvolution = trade
      ? evolveLotShopRoom(this.city.lots.trade[i] || trade.id, districtUse, culture, i, f[i * 8 + 5], f[i * 8 + 6], year).history
      : undefined
    const atlasRes = this.city.atlas ? resolveAtlasAt(this.city.atlas, f[i * 8], f[i * 8 + 1], year) : undefined
    const atlasZone = atlasRes?.zone
      ? {
          id: atlasRes.zone.id,
          name: atlasRes.zone.name,
          latinName: atlasRes.zone.latinName,
          category: atlasRes.zone.category,
          prediction: atlasRes.prediction,
          phases: atlasRes.zone.phases,
        }
      : undefined
    const blueprint = buildLotInterior(this.city, i, () => 0, false, year)
    const roomsSummary = blueprint.floors.map(fl => ({
      floor: fl.index,
      rooms: fl.rooms.map(rm => {
        const curPhase = rm.purposeHistory.find(ph => year >= ph.from && year < ph.to) ?? rm.purposeHistory[0]
        const rs = roomRoleAndStory(rm.kind, rm.nameShown, rm.purpose, fl.index, `lot:${i}|${rm.id}|${Math.round(year)}`, { culture, year: Math.round(year) })
        return {
          id: rm.id,
          nameShown: rm.nameShown,
          kind: rm.kind,
          role: rs.role,
          story: rs.story,
          purpose: rm.purpose,
          from: curPhase?.from,
          to: curPhase?.to,
        }
      }),
    }))
    const savedStory = this.city.lots.story?.[i]
    const story =
      savedStory ||
      buildCanonicalLotStory({
        index: i,
        culture,
        kind,
        floors,
        wealth,
        districtName: district ?? '',
        districtId: this.city.districts[this.city.lots.district[i]]?.id ?? '',
        streetName: this.streetOf(i) ?? atlasRes?.street?.name,
        zoneName: atlasRes?.zone?.name,
        tradeLabel: trade?.label,
        tradeWorker: trade?.worker,
        from: f[i * 8 + 5],
        to: f[i * 8 + 6],
        eraMidYear: Math.round(year),
      })
    return {
      index: i, kind, title,
      titleShown: lang() === 'en' || this.city.lots.name[i] ? title : trade ? t('{house} with a {shop}', { house: capShown(t(kind)), shop: t(trade.label) }) : capShown(t(kind)),
      floors, built, gone, district, street: this.streetOf(i) ?? atlasRes?.street?.name, trade, works, residents, keeper, roomEvolution,
      atlasZone, story, roomsSummary,
    }
  }
}

const MULTI = new Set(['insula', 'apartment block', 'palazzina'])
const SERVANTS = {
  ancient: [mark('door-keeper (ostiarius)'), mark('cook'), mark('nurse'), mark('steward (dispensator)'), mark('secretary'), mark('litter-bearer'), mark('maid')],
  later: [mark('cook'), mark('maid'), mark('steward'), mark('groom'), mark('nurse'), mark('porter')],
}

export function houseKind(culture: Culture, floors: number, wealth: number): string {
  switch (culture) {
    case 'roman': case 'byzantine': return floors >= 3 ? mark('insula') : wealth > 0.65 ? mark('domus') : mark('house')
    case 'greek': return wealth > 0.65 ? mark('courtyard house') : mark('house')
    case 'egyptian': case 'mesopotamian': case 'levantine': case 'persian': return mark('mud-brick house')
    case 'islamic': case 'ottoman': return wealth > 0.65 ? mark('courtyard house') : mark('house')
    case 'medieval': return floors >= 4 ? mark('tower house') : mark('house')
    case 'renaissance': case 'early_modern': return wealth > 0.7 ? mark('palazzo') : floors >= 4 ? mark('apartment block') : mark('house')
    case 'industrial': return floors >= 4 ? mark('apartment block') : mark('house')
    case 'modern': case 'future': return floors >= 5 ? mark('apartment block') : floors >= 3 ? mark('palazzina') : mark('house')
    case 'prehistoric': return mark('hut')
    case 'native_american': return floors > 1 ? mark('longhouse') : mark('wigwam')
    case 'east_asian': return mark('courtyard house')
    case 'mesoamerican': case 'andean': return mark('house')
    default: return mark('house')
  }
}

const FLOORS = ['', mark('first floor'), mark('second floor'), mark('third floor'), mark('fourth floor'), mark('fifth floor'),
  mark('sixth floor'), mark('seventh floor'), mark('eighth floor')]
function floorName(f: number, culture: Culture): string {
  if (f === 0) return mark('ground floor')
  if (culture === 'roman' && f === 1) return mark('first floor (the best flats)')
  return FLOORS[f] || `floor ${f}`
}

const article = (s: string) => (/^[aeiou]/i.test(s) ? 'an' : 'a')
const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
const capShown = (s: string) => s[0].toLocaleUpperCase(locale()) + s.slice(1)

/** a landmark's years, in words (for the screen) */
export function siteYears(s: GeneratedCity['sites'][number], year: number): string {
  const parts: string[] = []
  if (s.built > -50000) parts.push(s.from < s.built ? t('built {from}–{to}', { from: formatYear(s.from), to: formatYear(s.built) }) : t('built {year}', { year: formatYear(s.built) }))
  if (s.ruin !== undefined) parts.push(year >= s.ruin ? t('a ruin since {year}', { year: formatYear(s.ruin) }) : t('falls to ruin {year}', { year: formatYear(s.ruin) }))
  if (s.to < 50000) parts.push(year >= s.to ? t('gone since {year}', { year: formatYear(s.to) }) : t('gone in {year}', { year: formatYear(s.to) }))
  return parts.join(' · ')
}

/** a good's name, in English (for personas and the backend) */
export function goodLabel(id: string): string {
  return GOODS[id]?.label ?? id
}

/** a good's name in the visitor's language, for the screen */
export function goodShown(id: string): string {
  return t(goodLabel(id))
}

/** a house's floors, for the screen */
export const floorsShown = (n: number) => tp(n, '{count} floor', '{count} floors')
