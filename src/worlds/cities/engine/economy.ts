// How the city is supplied: where goods come in (the harbor and its warehouses, the gates from the
// countryside, the fountains fed by the aqueducts, the quays where building stone is landed), which
// trades need them, and the routes they travel through the streets of the year shown. The flows are
// gathered by district (wine from the Emporium to the taverns of the Subura), drawn on the goods map,
// and walked by the porters and carters of the crowd.
import type { GeneratedCity } from './generate'
import { connectedNodeFinder } from './streets'
import { locale, t, tp } from './i18n'
import { GOODS, type Trade } from './society'
import type { Culture } from './types'

export type NodeKind = 'harbor' | 'store' | 'market' | 'gate' | 'water' | 'site' | 'baths' | 'temple' | 'games' | 'mill' | 'station'

export interface SupplyNode {
  id: string
  kind: NodeKind
  name: string
  /** the name in the visitor's language, for the screen (name goes to civs in a persona) */
  nameShown: string
  x: number
  z: number
  node: number
  /** goods it sends out */
  sends: string[]
}

export interface Flow {
  id: string
  good: string
  from: SupplyNode
  /** where it goes: a district's shops (their lots), or a single place */
  to: { name: string; nameShown: string; x: number; z: number; node: number; lots: number[] }
  /** how much: the number of shops or places it supplies */
  volume: number
  /** how it moves */
  mode: 'porter' | 'cart' | 'boat' | 'mule' | 'van'
  /** the hours it moves (carts by night in ancient Rome) */
  hours: [number, number]
  /** the path along the streets (node indices), filled in on demand */
  path?: number[] | null
}

const STORE_TYPES = new Set(['harbor', 'dock', 'warehouse', 'granary'])
const MARKET_TYPES = new Set(['market', 'forum', 'agora'])
const WATER_TYPES = new Set(['fountain', 'nymphaeum', 'well'])

/** what each kind of place sends out, by culture */
function sends(kind: NodeKind, culture: Culture): string[] {
  const ancient = ['roman', 'greek', 'egyptian', 'mesopotamian', 'levantine', 'persian', 'byzantine', 'prehistoric'].includes(culture)
  switch (kind) {
    case 'harbor': return ancient ? ['grain', 'wine', 'oil', 'fish', 'luxuries', 'metal', 'stone', 'timber'] : culture === 'modern' || culture === 'future' ? ['goods'] : ['grain', 'flour', 'wine', 'oil', 'fish', 'luxuries', 'metal', 'timber', 'fuel', 'goods']
    case 'store': return ancient ? ['grain', 'wine', 'oil', 'cloth', 'pottery'] : ['grain', 'flour', 'wine', 'oil', 'goods', 'cloth']
    case 'market': return ['produce', 'meat', 'fish']
    case 'gate': return ancient ? ['produce', 'meat', 'fuel', 'cloth', 'grain'] : ['produce', 'meat', 'fuel', 'cloth', 'grain', 'flour']
    case 'water': return ['water']
    case 'mill': return ['flour']
    case 'station': return ['goods', 'people']
    default: return []
  }
}

export function supplyNodes(city: GeneratedCity, year: number, culture: Culture): SupplyNode[] {
  const nearest = connectedNodeFinder(city.nav, year)
  const out: SupplyNode[] = []
  for (const s of city.sites) {
    if (year < s.from || year >= s.to || (s.ruin !== undefined && year >= s.ruin)) continue
    let kind: NodeKind | null = null
    if (STORE_TYPES.has(s.type)) kind = s.type === 'harbor' || s.type === 'dock' ? 'harbor' : 'store'
    else if (MARKET_TYPES.has(s.type)) kind = 'market'
    else if (WATER_TYPES.has(s.type)) kind = 'water'
    else if (s.type === 'mill') kind = 'mill'
    else if (s.type === 'station') kind = 'station'
    if (!kind) continue
    const node = nearest(s.x, s.z, Math.max(s.L, s.W) / 2 + 80)
    if (node < 0) continue
    out.push({ id: s.id, kind, name: s.name, nameShown: s.name, x: s.x, z: s.z, node, sends: sends(kind, culture) })
  }
  // the gates of the outer wall standing this year: the countryside's produce comes in through them (the
  // gates of an older wall inside it are passed on the way, not where goods enter)
  const standing = city.gateList.filter(g => year >= g.from && year < g.to)
  const reach = Math.max(0, ...standing.map(g => Math.hypot(g.x, g.z)))
  standing.forEach((g, i) => {
    if (Math.hypot(g.x, g.z) < reach * 0.7) return
    out.push({ id: `gate-${i}`, kind: 'gate', name: g.name || 'a city gate', nameShown: g.name || t('a city gate'), x: g.x, z: g.z, node: g.node, sends: sends('gate', culture) })
  })
  // without a harbor, goods come in by the roads at the edge of the city
  if (!out.some(n => n.kind === 'harbor' || n.kind === 'store')) {
    const edge = edgeNodes(city, 4)
    edge.forEach((n, i) => out.push({ id: `road-${i}`, kind: 'gate', name: 'the road into the city', nameShown: t('the road into the city'), x: city.nav.nodes[n * 3], z: city.nav.nodes[n * 3 + 2], node: n, sends: [...sends('gate', culture), 'wine', 'oil', 'goods'] }))
  }
  return out
}

/** the walking-graph nodes farthest out in each quarter of the compass */
function edgeNodes(city: GeneratedCity, n: number): number[] {
  const nodes = city.nav.nodes
  const best: number[] = new Array(n).fill(-1)
  const far: number[] = new Array(n).fill(0)
  for (let i = 0; i < nodes.length / 3; i++) {
    const x = nodes[i * 3], z = nodes[i * 3 + 2]
    const q = Math.floor(((Math.atan2(z, x) + Math.PI) / (Math.PI * 2)) * n) % n
    const d = x * x + z * z
    if (d > far[q]) { far[q] = d; best[q] = i }
  }
  return best.filter(i => i >= 0)
}

/**
 * The flows of goods for a year: each district's shops get what their trades need from the nearest
 * place that sends it
 */
export function buildFlows(city: GeneratedCity, year: number, culture: Culture, tradeOf: (lot: number) => Trade | undefined): Flow[] {
  const nodes = supplyNodes(city, year, culture)
  const nearest = connectedNodeFinder(city.nav, year)
  const L = city.lots
  const lotCount = L.trade.length
  // shops standing this year, grouped by district and good
  const want = new Map<string, { good: string; district: number; lots: number[]; x: number; z: number }>()
  for (let i = 0; i < lotCount; i++) {
    if (!L.trade[i]) continue
    const from = L.f[i * 8 + 5], to = L.f[i * 8 + 6]
    if (year < from || year >= to) continue
    const trade = tradeOf(i)
    if (!trade) continue
    const d = L.district[i]
    for (const good of trade.needs) {
      const key = `${d}|${good}`
      let w = want.get(key)
      if (!w) want.set(key, (w = { good, district: d, lots: [], x: 0, z: 0 }))
      w.lots.push(i)
      w.x += L.f[i * 8]; w.z += L.f[i * 8 + 1]
    }
  }
  const flows: Flow[] = []
  // from Caesar's time the lex Iulia municipalis kept most wagons off Rome's streets for the first ten hours of daylight
  const nightCarts = culture === 'roman' && year >= -45 && year < 550
  for (const [key, w] of want) {
    const x = w.x / w.lots.length, z = w.z / w.lots.length
    let best: SupplyNode | null = null, bd = Infinity
    for (const n of nodes) {
      if (!n.sends.includes(w.good)) continue
      // goods from abroad prefer the harbor; the country's produce the gates and markets
      const d = Math.hypot(n.x - x, n.z - z) * (n.kind === 'harbor' || n.kind === 'store' ? 0.8 : 1)
      if (d < bd) { bd = d; best = n }
    }
    if (!best) continue
    const node = nearest(x, z, 400)
    if (node < 0 || node === best.node) continue
    const heavy = ['grain', 'wine', 'oil', 'stone', 'timber', 'fuel'].includes(w.good)
    const mode: Flow['mode'] = culture === 'modern' || culture === 'future' ? 'van' : heavy ? 'cart' : w.good === 'water' ? 'porter' : 'porter'
    const hours: [number, number] = mode === 'cart' && nightCarts ? [20, 5] : w.good === 'produce' || w.good === 'fish' ? [4, 10] : [6, 18]
    const dname = city.districts[w.district]?.name
    flows.push({
      id: `${best.id}>${key}`, good: w.good, from: best,
      to: { name: dname ? `the shops of ${dname}` : 'the shops of the quarter', nameShown: dname ? t('the shops of {district}', { district: dname }) : t('the shops of the quarter'), x, z, node, lots: w.lots },
      volume: w.lots.length, mode, hours,
    })
  }
  // building sites rising this year draw stone and timber from the harbor or the nearest gate
  for (const s of city.sites) {
    if (!(year >= s.from && year < s.built)) continue
    const node = nearest(s.x, s.z, Math.max(s.L, s.W) / 2 + 80)
    if (node < 0) continue
    for (const good of ['stone', 'timber']) {
      let best: SupplyNode | null = null, bd = Infinity
      for (const n of nodes) {
        if (!(n.sends.includes(good) || n.kind === 'gate')) continue
        const d = Math.hypot(n.x - s.x, n.z - s.z)
        if (d < bd) { bd = d; best = n }
      }
      if (!best || best.node === node) continue
      flows.push({
        id: `${best.id}>site:${s.id}|${good}`, good, from: best,
        to: { name: `the building site of ${s.name}`, nameShown: t('the building site of {name}', { name: s.name }), x: s.x, z: s.z, node, lots: [] },
        // wagons hauling for public building works were exempt from the daytime ban
        volume: 8, mode: 'cart', hours: [6, 18],
      })
    }
  }
  return flows.sort((a, b) => b.volume - a.volume).slice(0, 220)
}

export function goodColor(id: string): string {
  return GOODS[id]?.color ?? '#cccccc'
}

/** a sentence about a flow, for its label */
export function describeFlow(f: Flow, culture: Culture): string {
  const g = GOODS[f.good]?.label ?? f.good
  const night = f.hours[0] > f.hours[1]
  const site = f.to.lots.length === 0
  const how = f.mode === 'cart'
    ? culture === 'roman' && night ? 'carted by night: a law of Caesar\'s time (the lex Iulia municipalis) kept most wagons off Rome\'s streets for the first ten hours of daylight'
      : culture === 'roman' && site ? 'carted by day: wagons hauling for public building works were exempt from the ban on daytime traffic'
        : 'carted'
    : f.mode === 'van' ? 'delivered by van' : f.mode === 'boat' ? 'brought by boat' : f.mode === 'mule' ? 'carried by mule' : 'carried by porters'
  const to = site ? f.to.name : `${f.to.name} (${f.volume} ${f.volume === 1 ? 'shop' : 'shops'})`
  return `${g[0].toUpperCase()}${g.slice(1)} from ${f.from.name} to ${to}, ${how}`
}

/** describeFlow in the visitor's language, for the screen (describeFlow stays English for the personas) */
export function describeFlowShown(f: Flow, culture: Culture): string {
  const g = t(GOODS[f.good]?.label ?? f.good)
  const night = f.hours[0] > f.hours[1]
  const site = f.to.lots.length === 0
  const how = f.mode === 'cart'
    ? culture === 'roman' && night ? t('carted by night: a law of Caesar\'s time (the lex Iulia municipalis) kept most wagons off Rome\'s streets for the first ten hours of daylight')
      : culture === 'roman' && site ? t('carted by day: wagons hauling for public building works were exempt from the ban on daytime traffic')
        : t('carted')
    : f.mode === 'van' ? t('delivered by van') : f.mode === 'boat' ? t('brought by boat') : f.mode === 'mule' ? t('carried by mule') : t('carried by porters')
  const to = site ? f.to.nameShown : tp(f.volume, '{place} ({count} shop)', '{place} ({count} shops)', { place: f.to.nameShown })
  const goods = g ? `${g[0].toLocaleUpperCase(locale())}${g.slice(1)}` : g
  return t('{goods} from {from} to {to}, {how}', { goods, from: f.from.nameShown, to, how })
}
