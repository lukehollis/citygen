// Guided tours for Mused historical cities: loads `/worlds/cities/tours/<slug>.json` for featured cities,
// or synthesizes a period-accurate resident tour directly from any `CityPlan`.
import { withBasePath } from '../../../lib/appBasePath'
import { lang, t } from './i18n'
import { personFor, regionOf, seedOf } from './society'
import { eraAt, formatYear, hasTimeline, timelineOf } from './time'
import type { CityTour, TourStop } from './tourTypes'
import type { CityPlan, Landmark, LandmarkType } from './types'

export type { CityTour, TourCamera, TourGuide, TourStop, TourTask, TourTaskKind } from './tourTypes'

export const FEATURED_TOUR_SLUGS = [
  'rome',
  'athens',
  'alexandria',
  'babylon',
  'jerusalem',
  'constantinople',
  'changan',
  'tenochtitlan',
  'london',
  'paris',
  'new-york',
] as const

export type FeaturedTourSlug = (typeof FEATURED_TOUR_SLUGS)[number]

/** Load a featured city's curated tour JSON from `/worlds/cities/tours/<slug>.json`, falling back to `genericTour(plan)`. */
export async function loadTour(slug: string | null | undefined, plan: CityPlan): Promise<CityTour | null> {
  if (slug && (FEATURED_TOUR_SLUGS as readonly string[]).includes(slug) && typeof fetch !== 'undefined') {
    const res = await fetch(withBasePath(`/worlds/cities/tours/${slug}.json`))
    if (res.ok) {
      const tour = (await res.json()) as CityTour
      if (tour?.stops?.length) return tour
    }
  }
  return genericTour(plan)
}

export const featuredTours = (): string[] => [...FEATURED_TOUR_SLUGS]

const GREAT: LandmarkType[] = [
  'cathedral', 'temple', 'palace', 'mosque', 'church', 'amphitheater', 'pyramid', 'step_pyramid',
  'ziggurat', 'castle', 'fortress', 'basilica', 'circus', 'hippodrome', 'theater', 'skyscraper', 'monument', 'pagoda',
  'monastery', 'synagogue', 'baths', 'library', 'university', 'museum', 'town_hall',
]
const BUSY: LandmarkType[] = ['market', 'agora', 'forum', 'plaza', 'stoa', 'portico', 'colonnade', 'harbor', 'dock', 'station', 'bridge']
const SUPPLY: LandmarkType[] = ['harbor', 'dock', 'warehouse', 'granary', 'market', 'gate', 'aqueduct', 'mill', 'station', 'mole']
const MAJOR_EVENTS = new Set(['destruction', 'fire', 'flood', 'earthquake', 'eruption', 'siege', 'sack', 'plague', 'renewal', 'construction', 'political', 'war'])

const stands = (l: { from?: number; to?: number }, y: number) => (l.from ?? -1e9) <= y && y < (l.to ?? 1e9)
const size = (l: Landmark) => Math.max(1, (l.length_m ?? 20) * (l.width_m ?? 20)) + (l.height_m ?? 0) * 40
const firstSentence = (s?: string) => (s ? (s.match(/^.*?[.!?](\s|$)/)?.[0] ?? s).trim() : '')
const article = (word: string) => (/^[aeiou]/i.test(word) ? 'an' : 'a')

export function genericTour(plan: CityPlan): CityTour | null {
  const tl = timelineOf(plan)
  const year = hasTimeline(plan) ? tl.default : plan.year ?? tl.default
  const era = eraAt(tl, year)
  const culture = era.culture ?? plan.culture
  const standing = (plan.landmarks ?? []).filter(l => stands(l, year) && l.name)
  const by = (types: LandmarkType[], not: Set<string>) =>
    standing.filter(l => types.includes(l.type) && !not.has(l.id)).sort((a, b) => size(b) - size(a))[0]
  const used = new Set<string>()
  const take = (l?: Landmark) => {
    if (l) used.add(l.id)
    return l
  }

  const seed = seedOf(plan.name, 'guide')
  const female = seed % 2 === 0
  const region = regionOf(plan.center)
  const person = personFor({
    culture,
    region,
    year,
    role: female ? 'woman' : culture === 'modern' ? 'resident' : 'plebeian',
    body: female ? 'female' : 'male',
    seed,
    home: `a house in ${plan.name}`,
  })
  const given = person.given || person.name.split(' ')[0]
  const when = formatYear(year)
  const city = plan.name

  const stops: TourStop[] = []
  const its = (name: string) => name.replace(/^the /i, '')
  const occupation = lang() === 'en' ? `${article(person.occupation)} ${person.occupation}` : t(person.occupation)
  const summary = firstSentence(era.summary) || firstSentence(plan.description)
  stops.push({
    id: 'overview',
    title: t('{city} in {year}', { city, year: when }),
    x: 0,
    z: 0,
    camera: { distance: Math.min(460, Math.max(300, plan.radius_m * 0.22)), pitch: -52 },
    say: [
      `${t("I'm {name}, {occupation}, and this is {city} the way it looked in {year}.", { name: given, occupation, city, year: when })}${summary ? ` ${summary}` : ' '}`,
      t('Have a look round from up here first. You can go anywhere you like.'),
    ],
    task: { kind: 'look', done: t('You can always pull back up here if you lose your way.') },
  })
  const great = take(by(GREAT, used) ?? standing.filter(l => !used.has(l.id)).sort((a, b) => size(b) - size(a))[0])
  if (great) {
    stops.push({
      id: 'landmark',
      title: great.name,
      landmark: great.id,
      say: [
        `${t("There's the {landmark}.", { landmark: its(great.name) })} ${firstSentence(great.description) || t('Everybody here knows it.')}`,
        t('The people who rebuilt this place worked from maps, digs and old books. Open it up and you can read its story and how they know it.'),
      ],
      task: { kind: 'open_landmark', landmark: great.id, done: t('Every building here has a story like that one.') },
    })
  }
  const busy = take(by(BUSY, used))
  stops.push({
    id: 'people',
    title: busy ? busy.name : t('In the streets'),
    ...(busy ? { landmark: busy.id } : { x: 0, z: 0 }),
    camera: { distance: 80, pitch: -38 },
    say: [
      busy
        ? t('Down by the {place} every one of those people has a name and a home and somewhere to be.', { place: its(busy.name) })
        : t('Down in the streets every one of those people has a name and a home and somewhere to be.'),
      t("They'll stop and talk if you ask them. Try asking somebody what they had for breakfast."),
    ],
    task: { kind: 'talk', done: t("They'll remember you if you come back, too.") },
  })
  stops.push({
    id: 'walk',
    title: t('Walk with me'),
    ...(great ? { landmark: great.id } : { x: 0, z: 0 }),
    camera: { distance: 65, pitch: -36 },
    say: [t('Come down to the street with me. From up there it looks like a plan. Down here you get the doorways and the shops and whoever is passing.')],
    task: { kind: 'walk', done: t('That is how it felt to live here.') },
  })
  const supply = take(by(SUPPLY, used))
  stops.push({
    id: 'goods',
    title: supply ? supply.name : t('How the city is fed'),
    ...(supply ? { landmark: supply.id } : { x: 0, z: 0 }),
    camera: { distance: Math.min(380, Math.max(240, plan.radius_m * 0.2)), pitch: -48 },
    say: [
      supply
        ? t('A city has to eat. Bread and cloth and firewood all come in from somewhere, and a good deal of it passes the {place}.', { place: its(supply.name) })
        : t('A city has to eat. Bread and cloth and firewood all come in from somewhere.'),
      t('Every shop in town gets its stock from somewhere, and you can see the routes it takes.'),
    ],
    task: { kind: 'goods', done: t('All those lines are people carrying things.') },
  })
  const next = hasTimeline(plan)
    ? (tl.events ?? []).filter(e => e.year >= year + 25 && MAJOR_EVENTS.has(e.kind)).sort((a, b) => a.year - b.year)[0] ??
      (tl.events ?? []).filter(e => e.year > year).sort((a, b) => a.year - b.year)[0]
    : undefined
  if (next) {
    stops.push({
      id: 'time',
      title: t('What comes next'),
      x: 0,
      z: 0,
      camera: { distance: Math.min(440, Math.max(300, plan.radius_m * 0.22)), pitch: -50 },
      say: [
        t("{city} won't stay like this forever. I can't see what's coming, but you can.", { city }),
        t('Go and look at the city in {year}, and then keep going if you like. Its whole story is here, right up to {end}.', {
          year: formatYear(next.year),
          end: formatYear(tl.end),
        }),
      ],
      task: { kind: 'time', to: next.year, done: t('So that is what becomes of it.') },
    })
  }
  if (plan.sources?.length) {
    stops.push({
      id: 'sources',
      title: t('How we know'),
      x: 0,
      z: 0,
      say: [
        t("I'm made up, but the streets and buildings around me aren't. They come from maps, excavations and histories, and where those run out the builders made their best guess and said so."),
      ],
      task: { kind: 'sources', done: t('Look there whenever you wonder how they know something.') },
    })
  }
  return {
    city: 'generic',
    year,
    guide: {
      name: person.name,
      age: person.age,
      sex: person.sex === 'f' ? 'female' : 'male',
      occupation: person.occupation,
      character: '',
      home: person.home,
      family: person.family,
      greeting: t("Hello there. I'm {name}, and I live here in {city}. Come on, I'll show you round.", { name: given, city }),
    },
    stops,
    farewell: [
      t("That's my city. Wander wherever you like, and talk to whoever you meet. Any house, any street, any year."),
      t("If you want me, I won't be far. Goodbye for now."),
    ],
  }
}
