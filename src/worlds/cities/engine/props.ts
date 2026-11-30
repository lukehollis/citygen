// The city's small things: boats on its water, carts, coaches and cars in its streets, lamps along them, stalls in its
// squares, goods at its shop doors, washing in its yards, camels at its gates. Each kind has its years (an oil lantern
// from the 1660s, gas from 1812, a tug from 1880) and the places that had it; a spot for a prop (a mooring, a lamp post,
// a stand at a door) holds through the era whichever kinds its place used in each year, so the river below London Bridge
// has wherries and barges, then steamers, then tugs as the years run. The models are made in Blender
// (art/blender/props.py) or come from the Mused supply kit (simulation-art-reference/client/public/supply).
import type { V2 } from './geo'
import { dist, distToSegment, orientedBox, pointInPolygon, resample, segmentIntersection } from './geo'
import type { Ground } from './ground'
import { rectSamples, type Obstacle, type Obstacles } from './obstacles'
import { harborPlan } from './landmarks'
import { hashString, makeRng } from './rng'
import type { Region } from './society'
import type { StreetLine } from './streets'
import { ALWAYS, type Life } from './time'
import type { Culture } from './types'

export interface PropKind {
  file: string
  from: number
  to: number
  /** the model's turn about the vertical to bring its length along +x, and its scale */
  yaw?: number
  scale?: number
  /** how far away it is still drawn (m) */
  view: number
  /** rides the water's swell */
  float?: boolean
  shadow?: boolean
}

const Q = Math.PI / 2
/** the kit: file in client/public/props, the years the kind was in use, how it's drawn */
export const PROP_KINDS: Record<string, PropKind> = {
  // boats
  rowboat: { file: 'rowboat.glb', from: -800, to: ALWAYS, view: 1800, float: true },
  canoe: { file: 'canoe.glb', from: -ALWAYS, to: ALWAYS, view: 1500, float: true },
  // (the big round boats Herodotus saw coming down the Euphrates to Babylon with wine and a donkey aboard)
  quffa: { file: 'quffa.glb', from: -ALWAYS, to: 1960, scale: 1.6, view: 1800, float: true },
  sampan: { file: 'sampan.glb', from: -300, to: ALWAYS, view: 1800, float: true },
  'nile-boat': { file: 'nile-boat.glb', from: -ALWAYS, to: ALWAYS, yaw: Q, scale: 1.25, view: 2400, float: true, shadow: true },
  corbita: { file: 'corbita.glb', from: -650, to: 700, view: 4000, float: true, shadow: true },
  galley: { file: 'venetian-galley.glb', from: 600, to: 1720, yaw: Q, scale: 1.6, view: 4000, float: true, shadow: true },
  cog: { file: 'baltic-cog.glb', from: 900, to: 1480, yaw: Q, scale: 1.7, view: 4000, float: true, shadow: true },
  carrack: { file: 'merchant-ship.glb', from: 1450, to: 1900, yaw: Q, scale: 1.7, view: 5000, float: true, shadow: true },
  junk: { file: 'junk.glb', from: 600, to: 1960, yaw: Q, scale: 1.5, view: 4000, float: true, shadow: true },
  'sailing-barge': { file: 'thames-barge.glb', from: 1700, to: 1960, view: 4000, float: true, shadow: true },
  'paddle-steamer': { file: 'paddle-steamer.glb', from: 1815, to: 1935, view: 5000, float: true, shadow: true },
  tug: { file: 'tug.glb', from: 1880, to: ALWAYS, view: 5000, float: true, shadow: true },
  'tour-boat': { file: 'tour-boat.glb', from: 1950, to: ALWAYS, view: 5000, float: true, shadow: true },
  // the street's traffic
  handcart: { file: 'handcart.glb', from: -800, to: 1960, view: 700 },
  'ox-cart': { file: 'cart.glb', from: -ALWAYS, to: 1930, yaw: Math.PI, view: 800, shadow: true },
  'horse-cart': { file: 'horse-cart.glb', from: -800, to: 1935, view: 900, shadow: true },
  coach: { file: 'coach.glb', from: 1625, to: 1930, view: 900, shadow: true },
  'car-1920': { file: 'car-1920.glb', from: 1905, to: 1955, view: 1000, shadow: true },
  'car-1960': { file: 'period-car.glb', from: 1948, to: 2005, yaw: Q, view: 1000, shadow: true },
  car: { file: 'car-modern.glb', from: 1990, to: ALWAYS, view: 1000, shadow: true },
  'bus-double': { file: 'bus-double.glb', from: 1925, to: ALWAYS, view: 1400, shadow: true },
  camel: { file: 'camel.glb', from: -1000, to: ALWAYS, view: 800, shadow: true },
  'bactrian-camel': { file: 'bactrian-camel.glb', from: -1000, to: ALWAYS, view: 800, shadow: true },
  // lamps
  'lamp-oil': { file: 'lamp-oil.glb', from: 1667, to: 1860, view: 650 },
  'lamp-gas': { file: 'lamp-gas.glb', from: 1812, to: 1965, view: 650 },
  'lamp-modern': { file: 'lamp-modern.glb', from: 1925, to: ALWAYS, view: 800 },
  // the street's furniture
  bench: { file: 'bench.glb', from: 1750, to: ALWAYS, view: 450 },
  pump: { file: 'pump.glb', from: 1600, to: 1930, view: 500 },
  fountain: { file: 'fountain.glb', from: -ALWAYS, to: ALWAYS, view: 700, shadow: true },
  well: { file: 'period-well.glb', from: -ALWAYS, to: 1900, scale: 0.7, view: 600, shadow: true },
  // markets and goods
  'stall-red': { file: 'stall-red.glb', from: 1100, to: ALWAYS, view: 900, shadow: true },
  'stall-blue': { file: 'stall-blue.glb', from: 1100, to: ALWAYS, view: 900, shadow: true },
  'stall-yellow': { file: 'stall-yellow.glb', from: 1100, to: ALWAYS, view: 900, shadow: true },
  'stall-linen': { file: 'market-stall.glb', from: -ALWAYS, to: ALWAYS, scale: 0.8, view: 900, shadow: true },
  'goods-table': { file: 'goods-table.glb', from: -ALWAYS, to: ALWAYS, view: 450 },
  jars: { file: 'jars.glb', from: -ALWAYS, to: ALWAYS, view: 400 },
  sacks: { file: 'sacks.glb', from: -ALWAYS, to: ALWAYS, view: 400 },
  barrels: { file: 'barrels.glb', from: 100, to: ALWAYS, view: 450 },
  crates: { file: 'crates.glb', from: 1700, to: ALWAYS, view: 450 },
  logs: { file: 'log-stack.glb', from: -ALWAYS, to: ALWAYS, scale: 0.8, view: 400 },
  planter: { file: 'planter.glb', from: -ALWAYS, to: ALWAYS, view: 350 },
  flowers: { file: 'flowers.glb', from: -ALWAYS, to: ALWAYS, view: 350 },
  'washing-line': { file: 'washing-line.glb', from: -ALWAYS, to: ALWAYS, view: 450 },
  'linen-line': { file: 'linen-line.glb', from: -ALWAYS, to: ALWAYS, view: 450 },
  haystack: { file: 'haystack.glb', from: -ALWAYS, to: 1960, view: 1200, shadow: true },
  // livestock
  sheep: { file: 'sheep.glb', from: -ALWAYS, to: ALWAYS, scale: 1.35, view: 700 },
  'sheep-grazing': { file: 'sheep-grazing.glb', from: -ALWAYS, to: ALWAYS, scale: 1.35, view: 700 },
  cow: { file: 'cow.glb', from: -ALWAYS, to: ALWAYS, scale: 1.35, view: 800, shadow: true },
  'cow-pied': { file: 'cow-pied.glb', from: 1800, to: ALWAYS, scale: 1.35, view: 800, shadow: true },
  ox: { file: 'ox.glb', from: -ALWAYS, to: ALWAYS, scale: 1.35, view: 800, shadow: true },
  goat: { file: 'goat.glb', from: -ALWAYS, to: ALWAYS, scale: 1.35, view: 600 },
  'goat-white': { file: 'goat-white.glb', from: -ALWAYS, to: ALWAYS, scale: 1.35, view: 600 },
  pig: { file: 'pig.glb', from: 1750, to: ALWAYS, scale: 1.35, view: 600 },
  'pig-dark': { file: 'pig-dark.glb', from: -ALWAYS, to: ALWAYS, scale: 1.35, view: 600 },
  donkey: { file: 'donkey.glb', from: -ALWAYS, to: ALWAYS, scale: 1.35, view: 700, shadow: true },
  'horse-grazing': { file: 'horse-grazing.glb', from: -2000, to: ALWAYS, scale: 1.35, view: 800, shadow: true },
  buffalo: { file: 'buffalo.glb', from: -ALWAYS, to: ALWAYS, scale: 1.35, view: 800, shadow: true },
  hens: { file: 'hens.glb', from: -1500, to: ALWAYS, scale: 1.35, view: 350 },
  geese: { file: 'geese.glb', from: -ALWAYS, to: ALWAYS, scale: 1.35, view: 450 },
  turkeys: { file: 'turkeys.glb', from: -800, to: ALWAYS, scale: 1.35, view: 450 },
  dog: { file: 'dog.glb', from: -ALWAYS, to: ALWAYS, scale: 1.35, view: 400 },
  // the fields' bounds, 4 m a run
  'fence-rail': { file: 'fence-rail.glb', from: 1500, to: ALWAYS, view: 700 },
  'fence-wattle': { file: 'fence-wattle.glb', from: -ALWAYS, to: 1850, view: 600 },
  'wall-stone': { file: 'wall-stone.glb', from: -ALWAYS, to: ALWAYS, view: 900 },
  hedge: { file: 'hedge.glb', from: -ALWAYS, to: ALWAYS, view: 1100, shadow: true },
  // rock
  'rock-lime-a': { file: 'rock-lime-a.glb', from: -ALWAYS, to: ALWAYS, view: 2200, shadow: true },
  'rock-lime-b': { file: 'rock-lime-b.glb', from: -ALWAYS, to: ALWAYS, view: 3000, shadow: true },
  'rock-lime-c': { file: 'rock-lime-c.glb', from: -ALWAYS, to: ALWAYS, view: 1600 },
  'rock-grey-a': { file: 'rock-grey-a.glb', from: -ALWAYS, to: ALWAYS, view: 2200, shadow: true },
  'rock-grey-b': { file: 'rock-grey-b.glb', from: -ALWAYS, to: ALWAYS, view: 3000, shadow: true },
  'rock-grey-c': { file: 'rock-grey-c.glb', from: -ALWAYS, to: ALWAYS, view: 1600 },
  // the waterside
  pier: { file: 'pier.glb', from: -ALWAYS, to: ALWAYS, view: 1600, shadow: true },
  'finger-pier': { file: 'finger-pier.glb', from: 1800, to: ALWAYS, view: 2600, shadow: true },
  'finger-pier-open': { file: 'finger-pier-open.glb', from: 1800, to: 1880, view: 2600, shadow: true },
  'net-rack': { file: 'net-rack.glb', from: -ALWAYS, to: ALWAYS, view: 500 },
  'crane-tread': { file: 'crane-tread.glb', from: -500, to: 1900, view: 1600, shadow: true },
  // farmsteads
  'barn-timber': { file: 'barn-timber.glb', from: 700, to: 1950, view: 1800, shadow: true },
  'farmhouse-timber': { file: 'farmhouse-timber.glb', from: 1300, to: 1950, view: 1800, shadow: true },
  'farmhouse-stone': { file: 'farmhouse-stone.glb', from: -800, to: ALWAYS, view: 1800, shadow: true },
  'farmhouse-mud': { file: 'farmhouse-mud.glb', from: -ALWAYS, to: ALWAYS, view: 1800, shadow: true },
  'farmhouse-cn': { file: 'farmhouse-cn.glb', from: -200, to: 1950, view: 1800, shadow: true },
  'farmhouse-mx': { file: 'farmhouse-mx.glb', from: -1500, to: 1600, view: 1800, shadow: true },
  'hay-shed': { file: 'hay-shed.glb', from: -500, to: 1960, view: 1200, shadow: true },
  farmyard: { file: 'farmyard.glb', from: -ALWAYS, to: ALWAYS, view: 900 },
  track: { file: 'track.glb', from: -ALWAYS, to: ALWAYS, view: 900 },
  'kitchen-garden': { file: 'kitchen-garden.glb', from: -ALWAYS, to: ALWAYS, view: 700 },
  trough: { file: 'trough.glb', from: -ALWAYS, to: ALWAYS, view: 450 },
  beehives: { file: 'beehives.glb', from: -1500, to: 1900, view: 450 },
  'hay-cart': { file: 'hay-cart.glb', from: -500, to: 1950, view: 800, shadow: true },
  shaduf: { file: 'shaduf.glb', from: -2500, to: 1950, view: 700, shadow: true },
  dovecote: { file: 'dovecote.glb', from: -500, to: 1900, view: 1200, shadow: true },
  amphorae: { file: 'amphorae.glb', from: -800, to: 1000, view: 600 },
  'wheelbarrow-cn': { file: 'wheelbarrow-cn.glb', from: 100, to: 1960, view: 700 },
  'sedan-chair': { file: 'sedan-chair.glb', from: 600, to: 1920, view: 700 },
  'grain-cart-cn': { file: 'grain-cart-cn.glb', from: -200, to: 1950, view: 900, shadow: true },
  'shrine-cn': { file: 'shrine-cn.glb', from: 0, to: ALWAYS, view: 500 },
  'shrine-compitum': { file: 'shrine-compitum.glb', from: -550, to: 392, view: 480, shadow: true },
  'statue-bronze': { file: 'statue-bronze.glb', from: -600, to: ALWAYS, view: 600, shadow: true },
  'statue-marble': { file: 'statue-marble.glb', from: -600, to: ALWAYS, view: 600, shadow: true },
  'statue-equestrian': { file: 'statue-equestrian.glb', from: -300, to: ALWAYS, view: 900, shadow: true },
  'crane-iron': { file: 'crane-iron.glb', from: 1840, to: 1990, view: 1600, shadow: true },
  // ground cover, near the camera only
  tuft: { file: 'tuft.glb', from: -ALWAYS, to: ALWAYS, view: 240 },
  'tuft-meadow': { file: 'tuft-meadow.glb', from: -ALWAYS, to: ALWAYS, view: 240 },
  'tuft-dry': { file: 'tuft-dry.glb', from: -ALWAYS, to: ALWAYS, view: 240 },
  wildflowers: { file: 'wildflowers.glb', from: -ALWAYS, to: ALWAYS, view: 220 },
  poppies: { file: 'poppies.glb', from: -ALWAYS, to: ALWAYS, view: 220 },
  bush: { file: 'bush.glb', from: -ALWAYS, to: ALWAYS, view: 600 },
  'bush-dry': { file: 'bush-dry.glb', from: -ALWAYS, to: ALWAYS, view: 600 },
  reeds: { file: 'reeds.glb', from: -ALWAYS, to: ALWAYS, view: 450 },
}

/** a prop as it stands: kind, position, scale, turn, years */
export interface PropInstance { kind: string; x: number; y: number; z: number; s: number; r: number; from: number; to: number }

/** a place a house offers for a prop: its yard (a line for washing, a woodpile) */
export interface PropSpot { slot: 'yard' | 'woodpile' | 'hens' | 'lawn' | 'goods' | 'parked' | 'boat' | 'earth'; x: number; z: number; r: number; life: Life; culture: Culture }

/** one of the kinds a spot may hold, with its years there (narrower than the kind's own) and its weight; null: nothing */
interface Option { id: string | null; from?: number; to?: number; w?: number }

const MEDITERRANEAN: Culture[] = ['roman', 'greek', 'byzantine', 'levantine', 'egyptian', 'islamic', 'ottoman', 'persian', 'mesopotamian']
const AMERICAN_NATIVE: Culture[] = ['mesoamerican', 'andean', 'native_american']
const DESERT: Culture[] = ['levantine', 'egyptian', 'islamic', 'ottoman', 'persian', 'mesopotamian']
/** the regions whose ports and streets this kit's European boats, coaches and lamps belong to */
const WEST: Region[] = ['england', 'france', 'italy', 'iberia', 'northamerica', 'greece', 'anatolia', 'levant', 'egypt', 'mexico']

/**
 * The kinds a spot holds through the years [from, to): at each year the options in use then, one chosen by the spot's
 * own number so it keeps its kind while the choice doesn't change (a mooring keeps its barge until steamers come)
 */
function chain(opts: Option[], from: number, to: number, u: number): { id: string; from: number; to: number }[] {
  const span = (o: Option): [number, number] => {
    const k = o.id ? PROP_KINDS[o.id] : null
    return [Math.max(o.from ?? -ALWAYS, k?.from ?? -ALWAYS), Math.min(o.to ?? ALWAYS, k?.to ?? ALWAYS)]
  }
  const cuts = new Set<number>([from, to])
  for (const o of opts) for (const y of span(o)) if (y > from && y < to) cuts.add(y)
  const ys = [...cuts].sort((a, b) => a - b)
  const out: { id: string; from: number; to: number }[] = []
  for (let i = 0; i + 1 < ys.length; i++) {
    const a = ys[i], b = ys[i + 1]
    const live = opts.filter(o => { const [f, t] = span(o); return f <= a && t >= b })
    const total = live.reduce((s, o) => s + (o.w ?? 1), 0)
    if (!total) continue
    let acc = 0, pick: Option | undefined
    for (const o of live) { acc += (o.w ?? 1) / total; if (u < acc) { pick = o; break } }
    pick ??= live[live.length - 1]
    if (!pick.id) continue
    const last = out[out.length - 1]
    if (last && last.id === pick.id && last.to === a) last.to = b
    else out.push({ id: pick.id, from: a, to: b })
  }
  return out
}

export interface PropInput {
  culture: Culture
  region: Region
  /** the era's years */
  w0: number
  w1: number
  radius: number
  seed: number
  ground: Ground
  obstacles: Obstacles
  seaLevel: number | null
  /** the water of the era: rivers and canals (a centreline and width), lakes, harbours and the sea (outlines) */
  waters: { kind: 'river' | 'basin' | 'sea'; pts: V2[]; width: number; y: number; life: Life }[]
  streets: StreetLine[]
  lots: { c: V2; rot: number; w: number; d: number; life: Life; front?: V2; trade?: string; works?: boolean }[]
  lotCulture: (i: number) => Culture
  lotUse: (i: number) => string
  /** the squares, forums and markets standing in the era */
  squares: { type: string; name?: string; culture?: Culture; c: V2; L: number; W: number; rot: number; life: Life }[]
  gates: { p: V2; life: Life }[]
  parks: { pts: V2[]; life: Life; kind?: string }[]
  /** causeways, moles and bridges: canoes and boats gather along them */
  lines: { type: string; pts: V2[]; width: number; life: Life }[]
  spots: PropSpot[]
  /** the countryside's parcels (land.ts), and the years a spot of it lies open */
  parcels: { kind: string; c: V2; w: number; d: number; rot: number; life: Life }[]
  lifeAt: (p: V2) => Life | null
  biome: string
  extent: number
  /** plants a tree (an orchard by a farm): kind by fruit, at x/z, scale, years */
  plantTree?: (fruit: boolean, x: number, z: number, s: number, life: Life) => void
}

const LIMIT = { farms: 420, lawns: 40000, cover: 90000, reeds: 6000, herds: 9000, fences: 26000, rocks: 5000, piers: 260, boats: 1800, ships: 420, lamps: 9000, traffic: 6500, goods: 26000, stalls: 900, furniture: 3000, yards: 6000, camels: 400 }

export function placeProps(inp: PropInput): PropInstance[] {
  const out: PropInstance[] = []
  const { culture, region, w0, w1, ground } = inp
  const west = WEST.includes(region)
  const north = region === 'england' || region === 'france' || region === 'northamerica'
  const rng = makeRng(hashString(`${inp.seed}|props`))
  const put = (opts: Option[], life: Life, p: V2, y: number, r: number, s = 1, key = '') => {
    const from = Math.max(life.from, w0 - 1), to = Math.min(life.to, w1 + 1)
    if (to <= from) return 0
    const u = key ? makeRng(hashString(key))() : rng()
    let n = 0
    for (const c of chain(opts, from, to, u)) {
      out.push({ kind: c.id, x: p[0], y, z: p[1], s, r, from: c.from, to: c.to })
      n++
    }
    return n
  }
  /** the turn that points a model's +x along a direction in the x/z plane */
  const turn = (d: V2) => Math.atan2(-d[1], d[0])
  const frontTurn = (d: V2) => Math.atan2(d[0], d[1])
  const R = inp.radius
  const near = (p: V2, k = 1.25) => Math.hypot(p[0], p[1]) < R * k
  const romanTrafficLaw = culture === 'roman' && region === 'italy'
  const urbanTaken: { p: V2; radius: number; life: Life }[] = []
  const lamps = { n: 0 }, carts = { n: 0 }, furn = { n: 0 }
  let goods = 0
  const clearUrban = (p: V2, footprint: V2, rot: number, life: Life, allow: Obstacle['kind'][], maxSlope: number) => {
    const samples = rectSamples(p, footprint[0], footprint[1], -rot)
    if (samples.some(q => ground.wet(q[0], q[1])) || ground.slope(p[0], p[1]) > maxSlope) return false
    const heights = samples.map(q => ground.height(q[0], q[1]))
    if (Math.max(...heights) - Math.min(...heights) > Math.max(0.35, maxSlope * Math.max(...footprint) * 1.5)) return false
    const hits = inp.obstacles.covering(samples, o => allow.includes(o.kind))
    if (hits.some(o => o.life.to > w0 && o.life.begun < w1)) return false
    const radius = Math.max(...footprint) / 2
    return !urbanTaken.some(q => q.life.to > life.from && q.life.begun < life.to && dist(p, q.p) < radius + q.radius)
  }
  const putGround = (opts: Option[], life: Life, p: V2, y: number, r: number, s: number, key: string, footprint: V2,
    allow: Obstacle['kind'][] = [], maxSlope = 0.22) => {
    if (!clearUrban(p, footprint, r, life, allow, maxSlope)) return 0
    const n = put(opts, life, p, y, r, s, key)
    if (n) urbanTaken.push({ p: [...p], radius: Math.max(...footprint) / 2, life })
    return n
  }
  const romanCargo: Option[] = [{ id: 'amphorae', from: -193, to: 476, w: 2.6 }, { id: 'jars', w: 1.2 }, { id: 'sacks', w: 1.4 }, { id: 'logs', w: 0.25 }]
  const romanShopGoods: Option[] = [{ id: 'amphorae', from: -193, to: 476, w: 1.4 }, { id: 'jars', w: 1.6 }, { id: 'sacks', w: 1.2 }, { id: 'goods-table', w: 1.4 }]
  const romanGoodsForTrade = (trade?: string): Option[] => {
    if (trade === 'pistrinum') return [{ id: 'sacks', w: 2.2 }, { id: 'goods-table', w: 1.5 }]
    if (trade === 'thermopolium' || trade === 'caupona' || trade === 'vinarius' || trade === 'olearius') return [{ id: 'amphorae', from: -193, to: 476, w: 2.4 }, { id: 'jars', w: 1.4 }]
    if (trade === 'faber' || trade === 'lignarius') return [{ id: 'logs', w: 2 }, { id: 'goods-table', w: 0.7 }]
    if (trade === 'figulus') return [{ id: 'jars', w: 2 }, { id: 'amphorae', from: -193, to: 476, w: 0.8 }]
    if (trade === 'holitor' || trade === 'piscarius' || trade === 'lanius') return [{ id: 'goods-table', w: 2.2 }, { id: 'sacks', w: 0.7 }]
    if (trade === 'fullonica' || trade === 'lanarius' || trade === 'sutor') return [{ id: 'sacks', w: 1.6 }, { id: 'goods-table', w: 1.2 }]
    return romanShopGoods
  }

  // --- boats -------------------------------------------------------------------------------------------------------
  // the small boats of the place: a Mexica acalli on the lake, a sampan on the Wei's canals, a quffa on the Euphrates
  const small: Option[] = AMERICAN_NATIVE.includes(culture) || region === 'mexico' && w1 < 1700 ? [{ id: 'canoe' }]
    : culture === 'east_asian' || region === 'china' || region === 'japan' ? [{ id: 'sampan' }]
      : region === 'mesopotamia' ? [{ id: 'quffa', w: 3 }, { id: 'rowboat' }]
        : region === 'egypt' ? [{ id: 'nile-boat', w: 2 }, { id: 'rowboat' }]
          : region === 'northamerica' ? [{ id: 'canoe', to: 1680 }, { id: 'rowboat', from: 1610 }]
            : [{ id: 'rowboat' }]
  // the ships: the Roman merchantman and its Greek forerunners, the galleys of the medieval Mediterranean, the northern
  // cog, the full-rigged ship, then sailing barges, steamers, tugs and tour boats
  const ships: Option[] = culture === 'east_asian' || region === 'china' || region === 'japan' ? [{ id: 'junk' }, { id: 'tug' }, { id: 'tour-boat', w: 0.6 }]
    : AMERICAN_NATIVE.includes(culture) ? small
      : [
        ...(region === 'mesopotamia' ? [{ id: 'quffa', w: 2.5 }, { id: 'nile-boat', w: 1 }] : []),
        ...(['italy', 'greece', 'anatolia', 'levant', 'egypt', 'iberia', 'france', 'england'].includes(region) ? [{ id: 'corbita', from: culture === 'roman' ? -200 : -650, to: culture === 'roman' ? 476 : 700 }] : []),
        ...(['italy', 'greece', 'anatolia', 'levant', 'egypt', 'iberia'].includes(region) ? [{ id: 'galley' }] : []),
        ...(north ? [{ id: 'cog' }] : []),
        ...(west ? [{ id: 'carrack', from: region === 'northamerica' ? 1610 : 1450 }] : []),
        ...(north ? [{ id: 'sailing-barge', w: 1.5 }] : []),
        { id: 'paddle-steamer', from: north ? 1815 : 1840 },
        { id: 'tug' },
        ...(west ? [{ id: 'tour-boat', w: 0.7 }] : []),
      ]
  // the moorings taken, with their years: a harbour redrawn period by period (New York's, as its made land grew) keeps
  // its boats in each period, rather than the first outline's boats blocking every later one
  const taken: { p: V2; from: number; to: number }[] = []
  let curLife: Life = { begun: -ALWAYS, from: -ALWAYS, to: ALWAYS }
  const free = (p: V2, r: number) => !taken.some(q => q.from < curLife.to && q.to > curLife.from && dist(p, q.p) < r)
  const take = (p: V2) => { taken.push({ p, from: curLife.from, to: curLife.to }) }
  const blocked = (p: V2) => inp.obstacles.at(p).some(o => o.kind === 'landmark' && o.life.to > w0 && o.life.begun < w1)
  // the budget counts each boat by the share of the era it stands in (a harbour redrawn every few years, as New York's
  // made land grows, would otherwise spend it all on its first outline)
  let boats = 0, shipsN = 0, piers = 0
  // finger piers from the 1810s in New York, the 1800s on the Thames and the Seine's ports
  const fingerPiers = (region === 'northamerica' || region === 'england') && w1 > 1810 && !['roman', 'greek', 'medieval'].includes(culture)
  const fingerFrom = region === 'northamerica' ? 1800 : 1820
  const share = (l: Life) => Math.max(0.02, Math.min(1, (Math.min(l.to, w1) - Math.max(l.from, w0)) / Math.max(1, Math.min(w1 - w0, 400))))
  const inWaterOutline = (q: V2, life: Life) => inp.waters.some(o => o.life.from < life.to && o.life.to > life.from && (o.kind === 'river'
    ? o.pts.some((a, i) => i > 0 && distToSegment(q, o.pts[i - 1], a) < o.width / 2)
    : pointInPolygon(q, o.pts)))
  // (nearest the centre first: the periods of a harbour redrawn over the era share the budget place by place)
  const watersNear = [...inp.waters].map(w => {
    let d = Infinity
    for (let i = 0; i < w.pts.length; i += Math.max(1, Math.floor(w.pts.length / 40))) d = Math.min(d, Math.hypot(w.pts[i][0], w.pts[i][1]))
    return { w, d }
  }).sort((a, b) => a.d - b.d).map(x => x.w)
  for (const w of watersNear) {
    if (boats >= LIMIT.boats) break
    curLife = w.life
    if (w.kind === 'river') {
      if (w.width < 6) continue
      const wide = w.width >= 45
      const rs = resample(w.pts, wide ? (region === 'mesopotamia' ? 22 : 30) : 22)
      for (const s of rs) {
        if (boats >= LIMIT.boats) break
        if (!near(s.p, 1.1)) continue
        // boats moored along both banks, the ships in the stream where it's wide
        const n: V2 = [-s.dir[1], s.dir[0]]
        for (const side of [1, -1]) {
          if (!rng.chance((wide ? 0.36 : 0.28) * (Math.hypot(...s.p) < R * 0.5 ? 1.6 : 1))) continue
          const off = w.width / 2 - (wide ? 5 : 2)
          const p: V2 = [s.p[0] + n[0] * side * off, s.p[1] + n[1] * side * off]
          if (!free(p, 9) || blocked(p)) continue
          take(p)
          boats += put(small, w.life, p, w.y, turn(s.dir) + (rng() < 0.5 ? Math.PI : 0) + rng.range(-0.15, 0.15), rng.range(0.9, 1.1)) * share(w.life)
          // Cargo waits on the actual dry bank, not in the river or on a bridge.
          const bank: V2 = [s.p[0] + n[0] * side * (w.width / 2 + 4), s.p[1] + n[1] * side * (w.width / 2 + 4)]
          if (culture === 'roman' && goods < LIMIT.goods && ground.height(bank[0], bank[1]) > w.y + 0.25 && rng.chance(0.32)) {
            goods += putGround(romanCargo, w.life, bank, ground.height(bank[0], bank[1]) + 0.12, turn(s.dir), 0.9,
              `${inp.seed}|river-cargo|${s.p.join(',')}|${side}`, [2.8, 1.9], ['street'], 0.18)
          }
        }
        if (wide && w.width >= 55 && rng.chance(region === 'mesopotamia' ? 0.38 : 0.22)) {
          const p: V2 = [s.p[0] + n[0] * rng.range(-0.24, 0.24) * w.width, s.p[1] + n[1] * rng.range(-0.24, 0.24) * w.width]
          if (!free(p, region === 'mesopotamia' ? 16 : 30) || blocked(p)) continue
          take(p)
          boats += put(ships, w.life, p, w.y, turn(s.dir) + (rng() < 0.5 ? Math.PI : 0), 1) * share(w.life)
        }
      }
    } else {
      // a harbour, a lake or the sea (a river drawn as its outline too): boats moored along its banks, ships riding
      // further out where it's wide, busiest near the city's heart (the Pool of London below the bridge held hundreds)
      const n = w.pts.length
      let carry = 0
      for (let e = 0; e < n && boats < LIMIT.boats; e++) {
        const a = w.pts[e], b = w.pts[(e + 1) % n]
        const len = dist(a, b)
        if (len < 1e-3) continue
        const dir: V2 = [(b[0] - a[0]) / len, (b[1] - a[1]) / len]
        let t = carry
        for (; t < len && boats < LIMIT.boats; t += 22) {
          const p: V2 = [a[0] + dir[0] * t, a[1] + dir[1] * t]
          if (!near(p, 1.1)) continue
          const core = Math.hypot(p[0], p[1]) / R
          // inward: the side of the bank the water is on
          let inn: V2 = [-dir[1], dir[0]]
          if (!pointInPolygon([p[0] + inn[0] * 6, p[1] + inn[1] * 6], w.pts)) inn = [dir[1], -dir[0]]
          const wet = (q: V2) => pointInPolygon(q, w.pts) && ground.height(q[0], q[1]) <= w.y + 0.2
          // (only on a real bank: a harbour cut into pieces has edges out in the open water, where nothing moors)
          const behind: V2 = [p[0] - inn[0] * 8, p[1] - inn[1] * 8]
          // (land behind is ground standing above this water, outside any other water of the years: an edge where a
          // harbour is cut into pieces, out in the stream, has carved river bed or open sea behind it)
          if (inWaterOutline(behind, w.life) || ground.height(behind[0], behind[1]) < w.y + 0.35) continue
          // the finger piers of a 19th-century port (New York's South Street, the London docks' jetties), one every 60 m
          // or so along the waterfront near the city, running some 80 m out, ships berthed along them
          if (fingerPiers && core < 0.75 && piers < LIMIT.piers * 40 && t % 60 < 22) {
            const run = 6
            const tip: V2 = [p[0] + inn[0] * run * 13.5, p[1] + inn[1] * run * 13.5]
            if (wet(tip) && !blocked(tip)) {
              const pl = { ...w.life, from: Math.max(w.life.from, fingerFrom), begun: Math.max(w.life.begun, fingerFrom) }
              const b: V2 = [p[0] - inn[0] * 1, p[1] - inn[1] * 1]
              piers += put([{ id: 'finger-pier-open', to: 1875 }, { id: 'finger-pier', from: 1870 }], pl, b, w.y, turn(inn), 1) * share(pl) * run
              for (const side of [1, -1]) {
                if (!rng.chance(0.75)) continue
                const sq: V2 = [p[0] + inn[0] * rng.range(30, 60) + dir[0] * side * 9, p[1] + inn[1] * rng.range(30, 60) + dir[1] * side * 9]
                if (!free(sq, 8)) continue
                take(sq)
                const n = put(ships, pl, sq, w.y, turn(inn) + (rng() < 0.5 ? 0 : Math.PI), 1) * share(w.life)
                boats += n; shipsN += n
              }
              continue
            }
          }
          if (!rng.chance(core < 0.35 ? 0.8 : core < 0.6 ? 0.5 : 0.22)) continue
          // ships lie in tiers out in the stream, two deep where it's wide (as in the Pool of London)
          const ship = ships.length > 0 && shipsN < LIMIT.ships && rng.chance(core < 0.35 ? 0.4 : 0.2)
          const out = ship ? rng.range(28, 40) + (rng.chance(0.5) ? 30 : 0) : rng.range(5, 9)
          const q: V2 = [p[0] + inn[0] * out, p[1] + inn[1] * out]
          // a ship needs room to swing: water a good way beyond her
          const room: V2 = [p[0] + inn[0] * (out + 22), p[1] + inn[1] * (out + 22)]
          if (!wet(q) || (ship && !wet(room))) continue
          // (a ship clear of the bridges and quays at her bow and stern as well as amidships)
          const ends = ship ? [q, [q[0] + dir[0] * 15, q[1] + dir[1] * 15] as V2, [q[0] - dir[0] * 15, q[1] - dir[1] * 15] as V2] : [q]
          if (!free(q, ship ? 26 : 8) || ends.some(blocked)) continue
          take(q)
          // a landing stage running out from the bank near the heart of the city, the boat lying alongside it
          if (!ship && core < 0.7 && piers < LIMIT.piers && rng.chance(0.3)) {
            const base: V2 = [p[0] - inn[0] * 1.5, p[1] - inn[1] * 1.5]
            const tip: V2 = [p[0] + inn[0] * 12, p[1] + inn[1] * 12]
            if (wet(tip) && !blocked(tip)) {
              piers += put([{ id: 'pier' }], w.life, base, w.y, turn(inn), 1)
              const b: V2 = [p[0] + inn[0] * rng.range(6, 10) + dir[0] * 2.8, p[1] + inn[1] * rng.range(6, 10) + dir[1] * 2.8]
              boats += put(small, w.life, b, w.y, turn(inn) + (rng() < 0.5 ? Math.PI : 0), 1) * share(w.life)
            }
          } else if (!ship && core >= 0.5 && rng.chance(0.12)) {
            // a fisherman's nets drying on the shore
            const n: V2 = [p[0] - inn[0] * 4, p[1] - inn[1] * 4]
            const l = inp.lifeAt(n)
            if (l && ground.height(n[0], n[1]) > w.y + 0.3) put([{ id: 'net-rack' }], { ...w.life, to: Math.min(w.life.to, l.to) }, n, ground.height(n[0], n[1]), turn(dir), 1)
          }
          const n = put(ship ? ships : small, w.life, q, w.y, turn(dir) + (rng() < 0.5 ? Math.PI : 0) + rng.range(-0.12, 0.12), rng.range(0.9, 1.1)) * share(w.life)
          boats += n
          if (ship) shipsN += n
        }
        carry = t - len
      }
    }
  }

  // the harbours the plan draws as landmarks (Alexandria's, the Emporium, Queenhithe): ships berthed between their
  // piers, small boats at the quay
  const waterYAt = (p: V2): number | null => {
    for (const w of inp.waters) {
      if (w.kind === 'river') {
        for (let i = 1; i < w.pts.length; i++) {
          const a = w.pts[i - 1], b = w.pts[i], ab: V2 = [b[0] - a[0], b[1] - a[1]]
          const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1]) / Math.max(1e-6, ab[0] * ab[0] + ab[1] * ab[1])))
          if (Math.hypot(a[0] + ab[0] * t - p[0], a[1] + ab[1] * t - p[1]) < w.width / 2 + 40) return w.y
        }
      } else if (pointInPolygon(p, w.pts)) return w.y
    }
    return inp.seaLevel !== null ? inp.seaLevel - 0.3 : null
  }
  // their cranes, from the Roman treadwheel crane to the iron dock crane of the 1840s
  const craneOpts: Option[] = culture === 'roman' ? [{ id: 'crane-tread', from: -200, to: 476 }]
    : [{ id: 'crane-tread', to: region === 'england' || region === 'france' || region === 'northamerica' ? 1860 : 1900 }, { id: 'crane-iron', from: north ? 1840 : 1870 }]
  for (const sq of inp.squares) {
    if ((sq.type !== 'harbor' && sq.type !== 'dock') || boats >= LIMIT.boats) continue
    curLife = sq.life
    const hr = makeRng(hashString(`${inp.seed}|harbor${sq.c.join(',')}`))
    const along: V2 = [Math.cos(sq.rot), Math.sin(sq.rot)], out: V2 = [-along[1], along[0]]
    const at = (u: number, v: number): V2 => [sq.c[0] + along[0] * u + out[0] * v, sq.c[1] + along[1] * u + out[1] * v]
    const hp = harborPlan(sq.L, sq.W)
    const y = waterYAt(at(0, hp.edge + 10))
    if (y === null) continue
    const lc = at(0, -sq.W / 4), quay = ground.height(lc[0], lc[1])
    // ships berthed along the jetties, their bows to the open water; small boats at the steps
    for (const u of hp.jetties) {
      for (const side of [-1, 1]) {
        if (!ships.length || !hr.chance(0.8)) continue
        const p = at(u + side * 9, hp.jettyMid + hr.range(-3, 3))
        if (!free(p, 10)) continue
        take(p)
        boats += put(ships, sq.life, p, y, turn(out) + (hr() < 0.5 ? 0 : Math.PI), 1)
      }
    }
    for (let u = -sq.L / 2 + 6; u < sq.L / 2 - 6; u += hr.range(9, 16)) {
      const p = at(u, hp.edge + 8 + hr.range(0, 3))
      if (!free(p, 6)) continue
      take(p)
      boats += put(small, sq.life, p, y, turn(along) + (hr() < 0.5 ? Math.PI : 0), 1)
    }
    // the cargoes on the quay and the cranes at its edge
    const cargo: Option[] = culture === 'roman' ? romanCargo
      : MEDITERRANEAN.includes(culture) ? [{ id: 'amphorae', w: 3 }, { id: 'jars', w: 1 }, { id: 'sacks' }] : [{ id: 'barrels' }, { id: 'crates' }, { id: 'sacks' }, { id: 'logs', w: 0.4 }]
    for (let u = -sq.L / 2 + 4; u < sq.L / 2 - 4; u += 6) {
      for (const v of [hp.edge - 5, hp.edge - 9]) {
        if (!hr.chance(0.55)) continue
        const g = at(u + hr.range(-1.5, 1.5), v + hr.range(-1, 1))
        const r = turn(along) + hr.range(-0.3, 0.3)
        goods += culture === 'roman'
          ? putGround(cargo, sq.life, g, quay + hp.top, r, hr.range(0.9, 1.1), `${inp.seed}|quay-goods|${sq.c.join(',')}|${u}|${v}`, [2.8, 1.9], ['landmark'], 0.12)
          : put(cargo, sq.life, g, quay + hp.top, r, hr.range(0.9, 1.3))
        if (culture === 'roman' && carts.n < LIMIT.traffic && hr.chance(0.1)) {
          const cart = at(u + hr.range(-1, 1), hp.edge - 14)
          carts.n += putGround([{ id: 'handcart', from: -500, to: 500, w: 2 }, { id: 'ox-cart', from: -600, to: 600 }], sq.life,
            cart, quay + hp.top, turn(along), 1, `${inp.seed}|quay-cart|${sq.c.join(',')}|${u}|${v}`, [3.7, 1.9], ['landmark'], 0.12)
        }
      }
    }
    for (let u = -sq.L / 2 + 15; u < sq.L / 2 - 10; u += 55) {
      const g = at(u, hp.edge - 2)
      if (culture === 'roman') putGround(craneOpts, sq.life, g, quay + hp.top, turn(out), 1, `${inp.seed}|quay-crane|${sq.c.join(',')}|${u}`, [7.6, 5.2], ['landmark'], 0.1)
      else put(craneOpts, sq.life, g, quay + hp.top, turn(out), 1)
    }
  }

  // canoes and boats along the causeways and moles (the Mexica's acalli by the causeways, as Cortés saw them in thousands)
  const denseCanoes = AMERICAN_NATIVE.includes(culture)
  for (const ln of inp.lines) {
    if (ln.type !== 'mole' || boats >= LIMIT.boats) continue
    curLife = ln.life
    for (const [i, s] of resample(ln.pts, denseCanoes ? 18 : 38).entries()) {
      if (Math.hypot(...s.p) > R * 1.5) continue
      for (const side of [1, -1]) {
        const lanes = denseCanoes ? [rng.range(4, 14), rng.range(18, 38)] : [rng.range(5, 18)]
        for (const [li, off] of lanes.entries()) {
          if (!rng.chance(denseCanoes ? (li === 0 ? 0.78 : 0.52) : 0.4)) continue
          const n: V2 = [-s.dir[1] * side, s.dir[0] * side]
          const p: V2 = [s.p[0] + n[0] * (ln.width / 2 + off), s.p[1] + n[1] * (ln.width / 2 + off)]
          const y = waterYAt(p)
          if (y === null || !(ground.wet(p[0], p[1]) || inp.waters.some(w => w.kind !== 'river' && pointInPolygon(p, w.pts))) || !free(p, 7)) continue
          take(p)
          boats += put(small, ln.life, p, y, turn(s.dir) + (rng() < 0.5 ? 0 : Math.PI) + rng.range(-0.35, 0.35), 1, `${inp.seed}|mole${i}${side}${li}`)
        }
      }
    }
  }

  // the open sea and its arms that the plan doesn't outline (the Golden Horn, the Bosporus, Alexandria's harbours): the
  // ground below the sea's level, its boats along the shore and its ships a little way out
  if (inp.seaLevel !== null) {
    curLife = { begun: -ALWAYS, from: -ALWAYS, to: ALWAYS }
    const sea = inp.seaLevel
    const y = sea - 0.3
    const lakes = inp.waters.filter(w => w.kind === 'basin')
    const step = 26
    const dry = (x: number, z: number) => !ground.wet(x, z)
    for (let x = -R * 1.1; x < R * 1.1 && boats < LIMIT.boats; x += step) {
      for (let z = -R * 1.1; z < R * 1.1 && boats < LIMIT.boats; z += step) {
        const p: V2 = [x + rng.range(-8, 8), z + rng.range(-8, 8)]
        const core = Math.hypot(p[0], p[1]) / R
        if (core > 1.1 || !ground.wet(p[0], p[1])) continue
        // how far the shore is (the first ring with dry ground), and which way
        let shore = 0, toward: V2 = [1, 0]
        for (const r of [22, 48, 85]) {
          for (let k = 0; k < 8 && !shore; k++) {
            const a = (k / 8) * Math.PI * 2
            if (dry(p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r)) { shore = r; toward = [Math.cos(a), Math.sin(a)] }
          }
          if (shore) break
        }
        if (!shore) continue
        // the finger piers of a 19th-century port along the open shore (the visible shore is the sea's, not a drawn
        // harbour's: New York's waterfront), one every 60 m or so, with ships along them
        if (fingerPiers && shore === 22 && core < 0.75 && rng.chance(0.55)) {
          // the bulkhead: the first dry ground toward the land
          let k = 4
          while (k < 22 && ground.wet(p[0] + toward[0] * k, p[1] + toward[1] * k)) k += 2
          const base: V2 = [p[0] + toward[0] * (k - 1), p[1] + toward[1] * (k - 1)]
          const out: V2 = [-toward[0], -toward[1]]
          const tip: V2 = [base[0] + out[0] * 82, base[1] + out[1] * 82]
          const mid: V2 = [base[0] + out[0] * 40, base[1] + out[1] * 40]
          if (ground.wet(tip[0], tip[1]) && ground.wet(mid[0], mid[1]) && free(mid, 34) && !blocked(tip)) {
            take(mid)
            const pl: Life = { begun: fingerFrom, from: fingerFrom, to: ALWAYS }
            put([{ id: 'finger-pier-open', to: 1875 }, { id: 'finger-pier', from: 1870 }], pl, base, y, turn(out), 1)
            for (const side of [1, -1]) {
              if (!rng.chance(0.7) || shipsN >= LIMIT.ships * 2) continue
              const along: V2 = [-out[1], out[0]]
              const sq: V2 = [base[0] + out[0] * rng.range(25, 65) + along[0] * side * 10, base[1] + out[1] * rng.range(25, 65) + along[1] * side * 10]
              const n = put(ships, pl, sq, y, turn(out) + (rng() < 0.5 ? 0 : Math.PI), 1)
              boats += n * 0.3; shipsN += n * 0.3
            }
            continue
          }
        }
        // the wooden landing stages (the Golden Horn's iskele, the scale of the Mediterranean ports) near the heart of a
        // port without finger piers, a boat or two alongside and quay cargo on shore
        if (!fingerPiers && shore === 22 && core < 0.72 && piers < LIMIT.piers && rng.chance(0.48)) {
          let k = 4
          while (k < 22 && ground.wet(p[0] + toward[0] * k, p[1] + toward[1] * k)) k += 2
          const base: V2 = [p[0] + toward[0] * (k - 1), p[1] + toward[1] * (k - 1)]
          const out: V2 = [-toward[0], -toward[1]]
          const tip: V2 = [base[0] + out[0] * 14, base[1] + out[1] * 14]
          if (ground.wet(tip[0], tip[1]) && free(tip, 15) && !blocked(tip)) {
            take(tip)
            const all: Life = { begun: -ALWAYS, from: -ALWAYS, to: ALWAYS }
            piers += put([{ id: 'pier' }], all, base, y, turn(out), 1)
            const along: V2 = [-out[1], out[0]]
            const b: V2 = [base[0] + out[0] * 8 + along[0] * 2.8, base[1] + out[1] * 8 + along[1] * 2.8]
            boats += put(small, all, b, y, turn(out) + (rng() < 0.5 ? 0 : Math.PI), 1)
            if (shipsN < LIMIT.ships && rng.chance(0.45)) {
              const sp: V2 = [base[0] + out[0] * 16 - along[0] * 4.5, base[1] + out[1] * 16 - along[1] * 4.5]
              if (ground.wet(sp[0], sp[1])) {
                const n = put(ships, all, sp, y, turn(along) + (rng() < 0.5 ? 0 : Math.PI), 1)
                boats += n; shipsN += n
              }
            }
            const shoreCargo: V2 = [base[0] + toward[0] * 3.5 + along[0] * 2.5, base[1] + toward[1] * 3.5 + along[1] * 2.5]
            if (!ground.wet(shoreCargo[0], shoreCargo[1])) {
              const r = rng() * Math.PI * 2
              if (culture === 'roman') goods += putGround(romanCargo, all, shoreCargo, ground.height(shoreCargo[0], shoreCargo[1]) + 0.1, r, 1,
                `${inp.seed}|shore-cargo|${shoreCargo.join(',')}`, [2.8, 1.9], ['street'], 0.18)
              else put([{ id: 'amphorae', to: 700, w: 2 }, { id: 'barrels', from: 200 }, { id: 'sacks' }, { id: 'crates', from: 1500 }], all, shoreCargo, ground.height(shoreCargo[0], shoreCargo[1]), r, 1)
            }
            continue
          }
        }
        // boats drawn up on the beach by the fishermen's nets, outside the harbours
        if (shore === 22 && core > 0.3 && core < 1.2 && small.length && rng.chance(0.12)) {
          const b: V2 = [p[0] + toward[0] * 25, p[1] + toward[1] * 25]
          const l = !ground.wet(b[0], b[1]) && ground.height(b[0], b[1]) < sea + 3 ? inp.lifeAt(b) : null
          if (l && free(b, 10)) {
            take(b)
            const along: V2 = [-toward[1], toward[0]]
            put(small.filter(o => o.id !== 'nile-boat'), l, b, ground.height(b[0], b[1]) + 0.25, turn(toward) + rng.range(-0.4, 0.4), 1)
            const nr: V2 = [b[0] + along[0] * 5 + toward[0] * 4, b[1] + along[1] * 5 + toward[1] * 4]
            if (!ground.wet(nr[0], nr[1])) put([{ id: 'net-rack' }], l, nr, ground.height(nr[0], nr[1]), turn(along), 1)
          }
        }
        if (!rng.chance((core < 0.35 ? 0.7 : core < 0.6 ? 0.45 : 0.2) * (shore === 22 ? 1 : 0.6))) continue
        if (lakes.some(l => pointInPolygon(p, l.pts))) continue
        const ship = shore > 22 && ships.length > 0 && shipsN < LIMIT.ships && rng.chance(core < 0.35 ? 0.6 : 0.35)
        if (!free(p, ship ? 26 : 8) || blocked(p)) continue
        take(p)
        const along: V2 = [-toward[1], toward[0]]
        const n = put(ship ? ships : small, { begun: -ALWAYS, from: -ALWAYS, to: ALWAYS }, p, y, turn(along) + (rng() < 0.5 ? Math.PI : 0) + rng.range(-0.25, 0.25), rng.range(0.9, 1.1))
        boats += n
        if (ship) shipsN += n
      }
    }
  }

  // --- the streets: lamps, traffic, pumps and fountains --------------------------------------------------------------
  // street lighting came to each city in its year: Paris's lanterns of 1667, London's oil lamps after the Lighting Act
  // of 1736 and gas from 1812 (Pall Mall), New York's oil lamps of the 1760s and gas from 1825, Paris's gas from the
  // 1820s, Constantinople's (Pera's) from 1856, Cairo's and Alexandria's from the 1860s
  const oilFrom = region === 'france' ? 1667 : region === 'england' ? 1690 : region === 'northamerica' ? 1762 : region === 'italy' || region === 'iberia' ? 1760 : null
  const gasFrom = region === 'england' ? 1812 : region === 'france' ? 1825 : region === 'northamerica' ? 1825 : region === 'italy' || region === 'iberia' ? 1840
    : region === 'anatolia' ? 1856 : region === 'egypt' ? 1865 : region === 'mexico' ? 1870 : region === 'levant' || region === 'greece' ? 1885 : 1910
  const elecFrom = north ? 1925 : 1945
  const lampOpts: Option[] = [
    ...(oilFrom !== null ? [{ id: 'lamp-oil', from: oilFrom, to: gasFrom + 30 }] : []),
    { id: 'lamp-gas', from: gasFrom, to: Math.max(gasFrom + 20, elecFrom + 15) },
    { id: 'lamp-modern', from: elecFrom },
  ]
  // the traffic: carts wherever there were wheels (not in the Americas before the Spanish, whose people carried their
  // loads), the hackney coach from the 1620s, the motor car from the 1900s
  const wheels = !AMERICAN_NATIVE.includes(culture)
  const beast: Option[] = DESERT.includes(culture) || region === 'levant' || region === 'egypt' || region === 'mesopotamia' ? [{ id: 'camel', w: 0.5, to: 1930 }]
    : region === 'china' ? [{ id: 'bactrian-camel', w: 0.35, to: 1950 }] : []
  // (Rome's heavy wagons came in by night: Caesar's Lex Iulia Municipalis of 45 BCE kept them off its streets for
  // the first ten hours of the day. This static daytime scene keeps handcarts but stages plaustra at gates and yards.)
  const chinese = region === 'china' || region === 'japan'
  const traffic = (major: boolean): Option[] => chinese ? [
    // the Chinese street: wheelbarrows (from the Han), ox carts under mat covers, sedan chairs for officials
    { id: 'wheelbarrow-cn', w: 1.4, to: 1950 }, { id: 'grain-cart-cn', w: 1, to: 1940 }, { id: 'sedan-chair', w: major ? 0.6 : 0.2, to: 1920 },
    ...beast, { id: null, w: 11, to: 1910 }, { id: 'car-1960', w: 3, from: 1960 }, { id: 'car', w: 5 }, { id: null, w: 3, from: 1950 },
  ] : [
    ...(wheels ? [
      { id: 'handcart', from: culture === 'roman' ? -500 : -800, w: culture === 'roman' ? 1.6 : 1, to: culture === 'roman' ? 500 : 1910 },
      { id: 'handcart', w: 0.25, from: 1910, to: 1950 },
      { id: 'ox-cart', from: culture === 'roman' ? -600 : -ALWAYS, w: west ? 0.4 : 1.2, to: romanTrafficLaw ? -45 : 1900 },
      { id: 'horse-cart', w: west ? 1.2 : 0.4, to: romanTrafficLaw ? -45 : 1910 },
      // the horse gave way to the motor in the 1910s and 20s (New York's last horse-drawn streetcar ran in 1917)
      { id: 'horse-cart', w: 0.3, from: 1910, to: 1935 },
      ...(west ? [{ id: 'coach', from: region === 'england' ? 1625 : region === 'france' ? 1640 : 1700, w: major ? 0.9 : 0.3 }] : []),
    ] : []),
    ...beast,
    // between them, most of the street is empty until the motor car fills it
    { id: null, w: culture === 'roman' ? 22 : 16, to: 1910 },
    { id: 'car-1920', from: north ? 1908 : 1920, w: 3 },
    { id: null, w: 3.5, from: 1910, to: 1950 },
    { id: 'car-1960', w: 4 },
    { id: 'car', w: 5 },
    ...(region === 'england' && major ? [{ id: 'bus-double', w: 0.8 }] : []),
    { id: null, w: 3, from: 1950 },
  ]
  // the water: Rome's street fountains (lacus) at the crossings, 591 in Frontinus' account of 97 CE and 1,352 in the
  // fourth-century regionary catalogs; the parish pumps of London, Paris and New York; the wells of the rest
  // (Paris drew its water from wells in its courts and from its public fountains, and bought it from water carriers;
  // London's and New York's streets had their pumps)
  const water: Option[] = culture === 'roman' ? [{ id: 'well', to: -312 }, { id: 'fountain', from: -312, to: 537 }, { id: 'well', from: 537 }]
    : culture === 'byzantine' ? [{ id: 'fountain' }]
    : culture === 'ottoman' || culture === 'islamic' ? [{ id: 'fountain' }]
      : region === 'france' ? [{ id: 'well', to: 1860 }, { id: 'fountain', from: 1600, w: 0.6 }]
      : north ? [{ id: 'well', to: 1650 }, { id: 'pump' }]
        : chinese ? [{ id: 'well' }, { id: 'shrine-cn', w: 0.6 }]
        : AMERICAN_NATIVE.includes(culture) ? []
          : [{ id: 'well' }]
  const ordered = [...inp.streets].sort((a, b) => Math.hypot(...a.pts[0]) - Math.hypot(...b.pts[0]))
  for (const s of ordered) {
    if (s.width < 3.5 || !s.pts.length) continue
    const skey = `${inp.seed}|${s.id}`
    // lamps along both sides of a main street, one side of a lane
    if (lamps.n < LIMIT.lamps && w1 > 1660) {
      const step = s.major ? 30 : 46
      for (const [i, r] of resample(s.pts, step).entries()) {
        if (!near(r.p)) continue
        const side = s.major ? (i % 2 ? 1 : -1) : 1
        const n: V2 = [-r.dir[1] * side, r.dir[0] * side]
        const off = s.width / 2 - 0.45
        const p: V2 = [r.p[0] + n[0] * off, r.p[1] + n[1] * off]
        lamps.n += put(lampOpts, s.life, p, ground.height(p[0], p[1]) + 0.18, turn(n), 1, `${skey}|l${i}`)
      }
    }
    // the traffic: standing at the side or in the way
    if (carts.n < LIMIT.traffic && s.width >= 5) {
      const step = s.major ? 11 : 15
      for (const [i, r] of resample(s.pts, step).entries()) {
        if (!near(r.p, 1.1) || carts.n >= LIMIT.traffic) continue
        for (const side of [1, -1]) {
          const n: V2 = [-r.dir[1] * side, r.dir[0] * side]
          const off = s.width >= 10 ? s.width / 2 - 2.2 : s.width / 2 - 1.3
          const p: V2 = [r.p[0] + n[0] * off + r.dir[0] * rng.range(-2, 2), r.p[1] + n[1] * off + r.dir[1] * rng.range(-2, 2)]
          // on the right-hand side, facing the way it goes (left in England)
          const facing = region === 'england' ? side : -side
          const d: V2 = facing > 0 ? r.dir : [-r.dir[0], -r.dir[1]]
          const yaw = turn(d) + rng.range(-0.04, 0.04)
          carts.n += culture === 'roman'
            ? putGround(traffic(s.major), s.life, p, ground.height(p[0], p[1]) + 0.18, yaw, 1, `${skey}|t${i}${side}`, [3.7, 1.9], ['street'], 0.16)
            : put(traffic(s.major), s.life, p, ground.height(p[0], p[1]) + 0.18, yaw, 1, `${skey}|t${i}${side}`)
        }
      }
    }
    // the water at every few crossings
    if (water.length && furn.n < LIMIT.furniture && s.width >= 5) {
      const every = culture === 'roman' ? 65 : 230
      for (const [i, r] of resample(s.pts, every).entries()) {
        if (i === 0 || !near(r.p)) continue
        if (!rng.chance(culture === 'roman' ? 0.82 : 0.35)) continue
        const side = rng() < 0.5 ? 1 : -1
        const n: V2 = [-r.dir[1] * side, r.dir[0] * side]
        const p: V2 = [r.p[0] + n[0] * (s.width / 2 - 1.5), r.p[1] + n[1] * (s.width / 2 - 1.5)]
        const rot = culture === 'roman' ? frontTurn([-n[0], -n[1]]) : turn(r.dir)
        furn.n += culture === 'roman'
          ? putGround(water, s.life, p, ground.height(p[0], p[1]) + 0.12, rot, 0.9, `${skey}|w${i}`, [2.6, 2.3], ['street'], 0.12)
          : put(water, s.life, p, ground.height(p[0], p[1]) + 0.18, rot, 1, `${skey}|w${i}`)
      }
    }
  }

  // Neighborhood compita belong at actual street intersections. Sparse selection is guided by Pliny's 265 in Rome,
  // rather than filling every crossing and exhausting the furniture budget.
  if (culture === 'roman' && furn.n < LIMIT.furniture) {
    const crossings: { p: V2; dir: V2; width: number; life: Life; key: string }[] = []
    const CELL = 64
    const key = (x: number, z: number) => (x + 32768) * 65536 + (z + 32768)
    const segmentCells = new Map<number, { street: number; segment: number }[]>()
    const eachCell = (a: V2, b: V2, visit: (k: number) => void) => {
      const minX = Math.min(a[0], b[0]), maxX = Math.max(a[0], b[0]), minZ = Math.min(a[1], b[1]), maxZ = Math.max(a[1], b[1])
      for (let x = Math.floor(minX / CELL); x <= Math.floor(maxX / CELL); x++) {
        for (let z = Math.floor(minZ / CELL); z <= Math.floor(maxZ / CELL); z++) visit(key(x, z))
      }
    }
    for (const [oi, o] of ordered.entries()) {
      if (o.width < 4) continue
      for (let j = 1; j < o.pts.length; j++) {
        const segment = { street: oi, segment: j }
        eachCell(o.pts[j - 1], o.pts[j], k => {
          const segments = segmentCells.get(k)
          if (segments) segments.push(segment)
          else segmentCells.set(k, [segment])
        })
      }
    }
    for (const [si, s] of ordered.entries()) {
      if (s.width < 4) continue
      const candidates = new Map<number, Map<number, Set<number>>>()
      for (let i = 1; i < s.pts.length; i++) {
        eachCell(s.pts[i - 1], s.pts[i], k => {
          for (const candidate of segmentCells.get(k) ?? []) {
            if (candidate.street <= si) continue
            let segments = candidates.get(candidate.street)
            if (!segments) candidates.set(candidate.street, (segments = new Map()))
            let matches = segments.get(i)
            if (!matches) segments.set(i, (matches = new Set()))
            matches.add(candidate.segment)
          }
        })
      }
      const pairs = [...candidates].sort(([a], [b]) => a - b)
      for (const [oi, segments] of pairs) {
        const o = ordered[oi]
        if (o.life.to <= s.life.from || s.life.to <= o.life.from) continue
        for (const [i, matches] of [...segments].sort(([a], [b]) => a - b)) {
          const a = s.pts[i - 1], b = s.pts[i]
          const minX = Math.min(a[0], b[0]), maxX = Math.max(a[0], b[0]), minZ = Math.min(a[1], b[1]), maxZ = Math.max(a[1], b[1])
          for (const j of [...matches].sort((a, b) => a - b)) {
            const c = o.pts[j - 1], d = o.pts[j]
            if (Math.max(c[0], d[0]) < minX || Math.min(c[0], d[0]) > maxX || Math.max(c[1], d[1]) < minZ || Math.min(c[1], d[1]) > maxZ) continue
            const hit = segmentIntersection(a, b, c, d)
            if (!hit || !near(hit.p)) continue
            const length = dist(a, b)
            const life = { begun: Math.max(s.life.begun, o.life.begun), from: Math.max(s.life.from, o.life.from), to: Math.min(s.life.to, o.life.to) }
            crossings.push({ p: hit.p, dir: [(b[0] - a[0]) / length, (b[1] - a[1]) / length], width: s.width, life, key: `${s.id}|${o.id}|${hit.p.join(',')}` })
          }
        }
      }
    }
    crossings.sort((a, b) => a.p[0] - b.p[0] || a.p[1] - b.p[1] || a.key.localeCompare(b.key))
    for (const [i, crossing] of crossings.entries()) {
      if (furn.n >= LIMIT.furniture) break
      const sr = makeRng(hashString(`${inp.seed}|compitum|${crossing.key}`))
      if (!sr.chance(0.05)) continue
      const side = sr() < 0.5 ? 1 : -1
      const n: V2 = [-crossing.dir[1] * side, crossing.dir[0] * side]
      const p: V2 = [crossing.p[0] + n[0] * (crossing.width / 2 + 0.4), crossing.p[1] + n[1] * (crossing.width / 2 + 0.4)]
      furn.n += putGround([{ id: 'shrine-compitum' }], crossing.life, p, ground.height(p[0], p[1]) + 0.1,
        frontTurn([-n[0], -n[1]]), 1, `${inp.seed}|compitum${i}`, [2.9, 2.5], ['street'], 0.12)
    }
  }

  // --- the shops' doors and the quays ------------------------------------------------------------------------------
  for (const [i, l] of inp.lots.entries()) {
    if (goods >= LIMIT.goods || !l.front || !near(l.c, 1.1)) continue
    const lc = inp.lotCulture(i), use = inp.lotUse(i)
    const lr = makeRng(hashString(`${inp.seed}|lot${i}`))
    const along: V2 = [Math.cos(l.rot), Math.sin(l.rot)]
    const at = (u: number, v: number): V2 => [l.c[0] + along[0] * u + l.front![0] * v, l.c[1] + along[1] * u + l.front![1] * v]
    // (no barrels or crates in the ancient, Asian and American city: jars, baskets and sacks)
    const ancient = MEDITERRANEAN.includes(lc) || lc === 'east_asian' || lc === 'indian' || AMERICAN_NATIVE.includes(lc) || lc === 'greek'
    if (l.trade && !l.works) {
      // a shop's wares outside its door: jars and sacks in the ancient and Islamic city, barrels and crates in the later
      if (!lr.chance(lc === 'roman' ? (use === 'market' || use === 'commercial' ? 0.9 : 0.68) : use === 'market' || use === 'commercial' ? 0.75 : 0.5)) continue
      const opts: Option[] = lc === 'roman' ? romanGoodsForTrade(l.trade)
        : ancient ? [{ id: 'jars', w: 2 }, { id: 'sacks' }, { id: 'goods-table', w: 1.2 }, { id: 'amphorae', w: ['greek', 'byzantine'].includes(lc) ? 0.8 : 0 }]
        : [{ id: 'barrels' }, { id: 'sacks' }, { id: 'crates' }, { id: 'goods-table', w: 0.6, to: 1900 }]
      const u = lr.range(-Math.max(0, l.w / 2 - 1.2), Math.max(0, l.w / 2 - 1.2))
      const p = at(u, l.d / 2 + 0.8)
      const r = turn(along) + (lr() < 0.5 ? 0 : Math.PI)
      goods += lc === 'roman'
        ? putGround(opts, l.life, p, ground.height(p[0], p[1]) + 0.12, r, 1, `${inp.seed}|g${i}`, [2.7, 1.9], ['street'], 0.2)
        : put(opts, l.life, p, ground.height(p[0], p[1]) + 0.18, r, 1, `${inp.seed}|g${i}`)
    } else if (l.works || use === 'port' || use === 'industrial') {
      if (!lr.chance(lc === 'roman' ? 0.72 : 0.45)) continue
      const opts: Option[] = lc === 'roman' ? romanGoodsForTrade(l.trade)
        : ancient ? [{ id: 'jars' }, { id: 'sacks' }, { id: 'logs', w: 0.5 }] : [{ id: 'barrels' }, { id: 'crates', w: 1.5 }, { id: 'sacks' }, { id: 'logs', w: 0.5 }]
      const u = lr.range(-Math.max(0, l.w / 2 - 1.2), Math.max(0, l.w / 2 - 1.2))
      const p = at(u, l.d / 2 + 0.9)
      goods += lc === 'roman'
        ? putGround(opts, l.life, p, ground.height(p[0], p[1]) + 0.12, turn(along), 1, `${inp.seed}|g${i}`, [2.8, 1.9], ['street'], 0.2)
        : put(opts, l.life, p, ground.height(p[0], p[1]) + 0.18, turn(along), 1, `${inp.seed}|g${i}`)
      // A delivery vehicle stands beyond the cargo, leaving the shop door and forecourt usable.
      if (lc === 'roman' && carts.n < LIMIT.traffic && lr.chance(l.works ? 0.48 : 0.32)) {
        const cart = at(u, l.d / 2 + 4.1)
        carts.n += putGround([{ id: 'handcart', from: -500, to: 500, w: 2.2 }, { id: 'ox-cart', from: -600, to: 600 }], l.life,
          cart, ground.height(cart[0], cart[1]) + 0.12, turn(l.front!), 1, `${inp.seed}|work-cart${i}`, [3.7, 1.9], ['street'], 0.16)
      }
    } else {
      // the household's things by the door: storage jars in the south and the East, a barrel or two in the north, pots of
      // herbs and flowers (as in Pompeii's and Athens' lanes and Paris's balconies)
      const southern = MEDITERRANEAN.includes(lc) || lc === 'east_asian' || lc === 'indian' || AMERICAN_NATIVE.includes(lc)
      const r0 = lr()
      const opts: Option[] | null = r0 < (southern ? 0.32 : 0.2) ? (southern ? [{ id: 'jars' }] : [{ id: 'barrels', from: 100 }])
        : r0 < (lc === 'modern' ? 0.36 : 0.5) ? [{ id: 'planter' }, { id: 'flowers', w: 0.5 }] : null
      if (!opts) continue
      const p = at(lr.range(-l.w / 2 + 0.8, l.w / 2 - 0.8), l.d / 2 + 0.5)
      goods += put(opts, l.life, p, ground.height(p[0], p[1]) + 0.18, turn(along), southern && opts[0].id === 'jars' ? 0.75 : 0.9, `${inp.seed}|g${i}`)
    }
  }

  // --- squares: market stalls in the open, a fountain or a well -------------------------------------------------------
  let stalls = 0
  for (const sq of inp.squares) {
    if (stalls >= LIMIT.stalls) break
    if (!['plaza', 'forum', 'agora', 'market'].includes(sq.type)) continue
    // stalls where there was a market: a market hall or place, a forum on market days, an agora's booths, a square
    // named for its trade; never on a temple's platform or a sanctuary's court
    const name = sq.name ?? ''
    if (/temple|mount|sanctuar|precinct|church|cathedral|mosque|xystus|tomb|altar/i.test(name)) continue
    const marketish = sq.type === 'market' || sq.type === 'forum' || sq.type === 'agora'
      || /market|march[eé]|halle|gr[eè]ve|covent|smithfield|cheap|bazaar|[cç]ar[sş][iı]|fair|stalls|emporium|boarium|holitorium|macellum|rialto|campo/i.test(name)
    if (!marketish) continue
    const qr = makeRng(hashString(`${inp.seed}|sq|${sq.c.join(',')}`))
    const sqCulture = sq.culture ?? culture
    const roman = sqCulture === 'roman'
    const striped = !MEDITERRANEAN.includes(sqCulture) && !AMERICAN_NATIVE.includes(sqCulture) && sqCulture !== 'east_asian' && sqCulture !== 'indian'
    // (a market hall or a market place the landmark draws already has its rows of stalls: goods in its aisles)
    const hall = sq.type === 'market'
    const opts: Option[] = hall ? (roman ? romanShopGoods : striped ? [{ id: 'barrels' }, { id: 'sacks' }, { id: 'crates' }] : [{ id: 'jars' }, { id: 'sacks' }, { id: 'goods-table', w: 0.5 }])
      : striped ? [{ id: 'stall-red' }, { id: 'stall-blue' }, { id: 'stall-yellow' }, { id: 'stall-linen', w: 0.5 }]
        : roman ? [{ id: 'stall-linen', from: -600, to: 700, w: 4 }, { id: 'goods-table', w: 0.65 }, { id: 'jars', w: 0.2 }]
        : [{ id: 'stall-linen', w: 2 }, { id: 'goods-table' }, { id: 'jars', w: 0.6 }]
    const along: V2 = [Math.cos(sq.rot), Math.sin(sq.rot)], across: V2 = [-along[1], along[0]]
    // a market hall's rows are in its building; a forum's stalls stand under its porticoes' edge, a square's in rows
    const inset = sq.type === 'forum' ? (roman ? 9 : 11) : sq.type === 'market' ? 6 : 5
    if (sq.L < inset * 2 + 6 || sq.W < inset * 2 + 4) continue
    const covent = /covent|halles|smithfield/i.test(name)
    const rowGap = covent || roman ? 6.2 : 7.5, colGap = covent || roman ? 4.4 : 5
    const namedMarket = /market|emporium|boarium|holitorium|macellum/i.test(name)
    const share = hall ? 0.12 : covent ? 0.68 : roman ? (namedMarket ? 0.74 : sq.type === 'forum' ? 0.4 : sq.type === 'agora' ? 0.44 : 0.58)
      : sq.type === 'forum' ? 0.22 : sq.type === 'agora' ? 0.3 : 0.5
    for (let v = -sq.W / 2 + inset; v <= sq.W / 2 - inset && stalls < LIMIT.stalls; v += rowGap) {
      for (let u = -sq.L / 2 + inset; u <= sq.L / 2 - inset; u += colGap) {
        // the middle of a square stays open (its statue or fountain, the crowd)
        if (Math.abs(u) < sq.L * 0.12 && Math.abs(v) < sq.W * 0.15) continue
        if (!qr.chance(share)) continue
        const vv = hall ? v + rowGap / 2 : v
        if (hall && vv > sq.W / 2 - inset) continue
        const p: V2 = [sq.c[0] + along[0] * u + across[0] * vv, sq.c[1] + along[1] * u + across[1] * vv]
        const rot = turn(along) + (qr() < 0.5 ? 0 : Math.PI)
        const key = `${inp.seed}|st${p.join(',')}`
        const n = roman
          ? putGround(opts, sq.life, p, ground.height(p[0], p[1]) + 0.24, rot, 1, key, [3.7, 2.4], ['landmark', 'street'], 0.16)
          : put(opts, sq.life, p, ground.height(p[0], p[1]) + 0.36, rot, 1, key)
        stalls += n
        if (roman && n && !hall && goods < LIMIT.goods && qr.chance(0.44)) {
          const inward = vv > 0 ? -1 : 1
          const g: V2 = [p[0] + across[0] * inward * 3.05, p[1] + across[1] * inward * 3.05]
          goods += putGround(romanShopGoods, sq.life, g, ground.height(g[0], g[1]) + 0.16, rot, 0.85,
            `${key}|goods`, [1.8, 1.5], ['landmark', 'street'], 0.16)
        }
      }
    }
  }

  // --- statues: the honorific statues that crowded the fora and agoras, an equestrian king in a later square --------------
  // (none where images were not set up: the Jewish city, Islam, China, the Americas)
  for (const sq of inp.squares) {
    const c = sq.culture ?? culture
    const classical = c === 'roman' || c === 'greek' || c === 'byzantine'
    const later = c === 'renaissance' || c === 'early_modern' || c === 'industrial' || c === 'modern'
    const fountains = c === 'ottoman' || c === 'islamic'
    if (!(classical && ['forum', 'agora', 'plaza'].includes(sq.type)) && !((later || fountains) && sq.type === 'plaza' && sq.L > 50)) continue
    if (/temple|mount|church|mosque|xystus/i.test(sq.name ?? '')) continue
    const qr = makeRng(hashString(`${inp.seed}|statues|${sq.c.join(',')}`))
    const along: V2 = [Math.cos(sq.rot), Math.sin(sq.rot)], across: V2 = [-along[1], along[0]]
    const at = (u: number, v: number): V2 => [sq.c[0] + along[0] * u + across[0] * v, sq.c[1] + along[1] * u + across[1] * v]
    if (classical) {
      // along the edges, facing in
      const n = sq.type === 'forum' ? qr.int(8, 16) : qr.int(3, 7)
      const benches = sq.type === 'forum' ? qr.int(1, 3) : qr.int(0, 1)
      for (let i = 0; i < benches; i++) {
        const side = i % 2 ? -1 : 1
        const p = at(qr.range(-sq.L / 2 + 10, sq.L / 2 - 10), side * (sq.W / 2 - 5.5))
        putGround([{ id: 'bench', from: -150, to: 476 }], sq.life, p, ground.height(p[0], p[1]) + 0.18,
          turn(side > 0 ? [-across[0], -across[1]] : across), 0.82, `${inp.seed}|forum-bench|${sq.c.join(',')}|${i}`,
          [4.8, 3.4], ['landmark', 'street'], 0.14)
      }
      for (let i = 0; i < n; i++) {
        const side = qr() < 0.5 ? -1 : 1
        const p = at(qr.range(-sq.L / 2 + 8, sq.L / 2 - 8), side * (sq.W / 2 - qr.range(6, 10)))
        putGround([{ id: 'statue-bronze', w: 2 }, { id: 'statue-marble' }, { id: 'statue-equestrian', w: sq.type === 'forum' ? 0.4 : 0.1 }], sq.life,
          p, ground.height(p[0], p[1]) + 0.3, turn(side > 0 ? [-across[0], -across[1]] : across), 1,
          `${inp.seed}|forum-statue|${sq.c.join(',')}|${i}|${side}`, [2.6, 2.6], ['landmark', 'street'], 0.16)
      }
    } else if (/royal|royale|place des|square|charing|vend[oô]me|victoires|concorde/i.test(sq.name ?? '')) {
      // a king on horseback in the middle of a royal square (the Place Royale's Louis XIII of 1639, Charles I at Charing Cross)
      const p = at(0, 0)
      put([{ id: 'statue-equestrian', from: 1600 }], sq.life, p, ground.height(p[0], p[1]) + 0.3, turn(along), 1.2)
    } else {
      // a fountain in the middle of a later square
      const p = at(0, 0)
      put([{ id: 'fountain' }], sq.life, p, ground.height(p[0], p[1]) + 0.3, turn(along), 1.6)
    }
  }

  // --- the gates: Roman night-freight staging by day, and caravans where they belonged -------------------------------
  if (culture === 'roman') {
    const gates = [...inp.gates].sort((a, b) => a.p[0] - b.p[0] || a.p[1] - b.p[1])
    for (const g of gates) {
      const length = Math.hypot(...g.p)
      if (length < 1) continue
      const outward: V2 = [g.p[0] / length, g.p[1] / length], along: V2 = [-outward[1], outward[0]]
      const gr = makeRng(hashString(`${inp.seed}|roman-gate|${g.p.join(',')}`))
      const at = (out: number, side: number): V2 => [g.p[0] + outward[0] * out + along[0] * side, g.p[1] + outward[1] * out + along[1] * side]
      for (let k = 0; k < 3 && carts.n < LIMIT.traffic; k++) {
        const p = at(gr.range(11, 26), (k % 2 ? 1 : -1) * gr.range(3.5, 9))
        carts.n += putGround([{ id: 'handcart', from: -500, to: 500, w: 1.5 }, { id: 'ox-cart', from: -600, to: 600, w: 1.2 }], g.life,
          p, ground.height(p[0], p[1]) + 0.1, turn(outward) + gr.range(-0.18, 0.18), 1, `${inp.seed}|gate-cart|${g.p.join(',')}|${k}`,
          [3.7, 1.9], ['street'], 0.18)
      }
      for (let k = 0; k < 4 && goods < LIMIT.goods; k++) {
        const p = at(gr.range(8, 24), (k % 2 ? -1 : 1) * gr.range(3, 10))
        goods += putGround(romanCargo, g.life, p, ground.height(p[0], p[1]) + 0.1, turn(along), gr.range(0.85, 1.05),
          `${inp.seed}|gate-goods|${g.p.join(',')}|${k}`, [2.8, 1.9], ['street'], 0.2)
      }
    }
  }
  let camels = 0
  const caravan = beast.filter(b => b.id !== null)
  if (caravan.length) {
    for (const g of inp.gates) {
      for (let k = 0; k < 5 && camels < LIMIT.camels; k++) {
        const a = rng() * Math.PI * 2, r = rng.range(14, 34)
        const p: V2 = [g.p[0] + Math.cos(a) * r, g.p[1] + Math.sin(a) * r]
        if (inp.obstacles.at(p).some(o => o.life.to > w0 && o.life.begun < w1 && o.kind !== 'green')) continue
        camels += put(caravan.map(c => ({ ...c, w: 1 })), g.life, p, ground.height(p[0], p[1]), rng() * Math.PI * 2, 1)
      }
    }
  }

  // --- parks: benches by the paths -----------------------------------------------------------------------------------
  for (const pk of inp.parks) {
    if (furn.n >= LIMIT.furniture) break
    if (pk.kind === 'pasture' || pk.kind === 'meadow') continue
    const box = orientedBox(pk.pts)
    const n = Math.min(40, Math.round((box.L * box.W) / 2500))
    for (let i = 0; i < n; i++) {
      const u = rng.range(-box.L / 2, box.L / 2), v = rng.range(-box.W / 2, box.W / 2)
      const p: V2 = [box.c[0] + u * Math.cos(box.rot) - v * Math.sin(box.rot), box.c[1] + u * Math.sin(box.rot) + v * Math.cos(box.rot)]
      if (!near(p) || !pointInPolygon(p, pk.pts)) continue
      furn.n += put([{ id: 'bench' }], pk.life, p, ground.height(p[0], p[1]), rng() * Math.PI * 2)
    }
  }

  // --- the countryside: herds in the pastures, fences and walls round them, haystacks in the fields, rock -------------
  // the beasts of the place and time: sheep, cattle and pigs in the north (the black-and-white dairy cow from the 1800s);
  // sheep, goats, grey oxen and donkeys round the Mediterranean; goats, sheep, donkeys and camels in the Near East (the
  // water buffalo in Egypt from the early Islamic centuries); the buffalo, pigs and geese of China; and in Mexico before
  // the Spanish only turkeys and dogs, after them cattle, sheep and horses. The Lenape kept no livestock.
  const preContact = region === 'mexico' ? 1521 : region === 'northamerica' ? 1610 : -ALWAYS
  const herdOpts: Option[] = region === 'england' || region === 'france' || region === 'northamerica'
    ? [{ id: 'sheep', w: 2, from: preContact }, { id: 'sheep-grazing', w: 2, from: preContact }, { id: 'cow', w: 2, from: preContact, to: 1870 },
      { id: 'cow-pied', w: 2.2 }, { id: 'horse-grazing', w: 0.7, from: preContact }, { id: 'pig-dark', w: 0.5, from: preContact, to: 1850 },
      { id: 'pig', w: 0.5 }, { id: 'goat', w: 0.3, from: preContact }, { id: 'geese', w: 0.4, from: preContact }]
    : region === 'china' || region === 'japan' ? [{ id: 'buffalo', w: 2 }, { id: 'pig-dark', w: 1 }, { id: 'goat', w: 0.8 }, { id: 'geese', w: 0.8 }, { id: 'sheep', w: 0.5 }, { id: 'donkey', w: 0.4 }]
      : region === 'mexico' ? [{ id: 'turkeys', w: 2 }, { id: 'dog', w: 0.4, to: 1600 }, { id: 'sheep', w: 2, from: 1521 }, { id: 'cow', w: 2, from: 1521 },
        { id: 'horse-grazing', w: 0.8, from: 1521 }, { id: 'goat', w: 0.8, from: 1521 }, { id: 'donkey', w: 0.8, from: 1521 }, { id: 'pig-dark', w: 0.5, from: 1521 }]
        : region === 'egypt' || region === 'mesopotamia' || region === 'levant' ? [{ id: 'sheep', w: 2 }, { id: 'goat', w: 2 }, { id: 'goat-white', w: 0.8 },
          { id: 'ox', w: region === 'egypt' ? 1.4 : 0.6 }, { id: 'donkey', w: 1 }, { id: 'camel', w: 0.5, from: -1000 }, ...(region === 'egypt' ? [{ id: 'buffalo', w: 1, from: 700 }] : [])]
          : [{ id: 'sheep', w: 2.5 }, { id: 'sheep-grazing', w: 1.5 }, { id: 'goat', w: 1.6 }, { id: 'goat-white', w: 0.8 }, { id: 'ox', w: 1 },
            { id: 'donkey', w: 0.5 }, { id: 'pig-dark', w: 0.4 }, { id: 'horse-grazing', w: 0.3 }, { id: 'cow', w: 0.4, from: 1500 }]
  // the fields' bounds: dry-stone walls round the Mediterranean and in New England; wattle hurdles in the medieval
  // north, hedgerows with the enclosures (England's from the 1600s, most by Parliament's acts of 1750-1830) and
  // post-and-rail; none on the Lenape's planting grounds or the chinampas, which the canals bound
  const fenceOpts: Option[] = region === 'england' ? [{ id: 'fence-wattle', to: 1650 }, { id: 'hedge', from: 1600, w: 2.5 }, { id: 'fence-rail', from: 1700, w: 0.8 }, { id: 'wall-stone', w: 0.4 }]
    : region === 'france' ? [{ id: 'fence-wattle', to: 1750 }, { id: 'hedge', w: 1 }, { id: 'fence-rail', from: 1700 }, { id: 'wall-stone', w: 0.5 }]
      : region === 'northamerica' ? [{ id: 'fence-rail', from: 1625, w: 3 }, { id: 'wall-stone', from: 1650, w: 1 }]
        : region === 'mexico' ? [{ id: 'wall-stone', from: 1530 }, { id: 'fence-rail', from: 1600, w: 0.5 }]
          : region === 'china' || region === 'japan' ? [{ id: 'fence-wattle', w: 1 }, { id: 'hedge', w: 0.5 }]
            : [{ id: 'wall-stone', w: 3 }, { id: 'fence-wattle', w: 0.5, to: 1850 }, { id: 'hedge', w: 0.4 }]
  let herdN = 0, fenceN = 0
  const parcels = [...inp.parcels].sort((a, b) => Math.hypot(...a.c) - Math.hypot(...b.c))
  for (const [pi, pc] of parcels.entries()) {
    const pkey = `${inp.seed}|parcel${pi}`
    const pr = makeRng(hashString(pkey))
    const cs = Math.cos(pc.rot), sn = Math.sin(pc.rot)
    const at = (u: number, v: number): V2 => [pc.c[0] + u * cs - v * sn, pc.c[1] + u * sn + v * cs]
    const corner = (i: number): V2 => at((i === 0 || i === 3 ? -1 : 1) * pc.w / 2, (i < 2 ? -1 : 1) * pc.d / 2)
    const fenced = pc.kind === 'pasture' ? 0.9 : pc.kind === 'field' ? 0.45 : pc.kind === 'vineyard' || pc.kind === 'olive' || pc.kind === 'orchard' ? 0.5 : 0
    if (fenceN < LIMIT.fences && pr.chance(fenced)) {
      const gate = pr.int(0, 3)
      for (let e = 0; e < 4; e++) {
        const a = corner(e), b = corner((e + 1) % 4)
        const len = dist(a, b), d: V2 = [(b[0] - a[0]) / len, (b[1] - a[1]) / len]
        const n = Math.floor(len / 4)
        for (let k = 0; k < n; k++) {
          // a gap for the gate
          if (e === gate && k === Math.floor(n / 2)) continue
          const m: V2 = [a[0] + d[0] * (k * 4 + 2), a[1] + d[1] * (k * 4 + 2)]
          const l = inp.lifeAt(m)
          if (!l) continue
          fenceN += put(fenceOpts, { ...pc.life, to: Math.min(pc.life.to, l.to) }, m, ground.height(m[0], m[1]) - 0.05, turn(d), 1, pkey)
        }
      }
    }
    if (pc.kind === 'pasture' && herdN < LIMIT.herds) {
      // a flock or a herd, grazing in a loose group or two
      const n = Math.max(3, Math.min(22, Math.round((pc.w * pc.d) / 420)))
      const groups = pr.chance(0.4) ? 2 : 1
      for (let g = 0; g < groups; g++) {
        const gc = [pr.range(-pc.w / 3, pc.w / 3), pr.range(-pc.d / 3, pc.d / 3)]
        const ukey = `${pkey}|herd${g}`
        for (let i = 0; i < n / groups; i++) {
          const p = at(gc[0] + pr.range(-14, 14), gc[1] + pr.range(-10, 10))
          const l = inp.lifeAt(p)
          if (!l) continue
          herdN += put(herdOpts, { ...pc.life, to: Math.min(pc.life.to, l.to) }, p, ground.height(p[0], p[1]), pr() * Math.PI * 2, pr.range(0.9, 1.08), ukey)
        }
      }
    } else if (pc.kind === 'field' && pr.chance(0.35)) {
      for (let i = 0, n = pr.int(1, 3); i < n; i++) {
        const p = at(pr.range(-pc.w / 3, pc.w / 3), pr.range(-pc.d / 3, pc.d / 3))
        const l = inp.lifeAt(p)
        if (l) put([{ id: 'haystack', from: preContact }], { ...pc.life, to: Math.min(pc.life.to, l.to) }, p, ground.height(p[0], p[1]) - 0.1, pr() * 6.28, pr.range(0.8, 1.15))
      }
    }
  }
  // --- farmsteads on the pastures round the city: the farmhouse and its barn or hay shed, a kitchen garden, a trough,
  // bees, a hay cart, hens, a dog, and a paddock crowded with the place's beasts (the comparanda's farms)
  const nordic = region === 'england' || region === 'france' || region === 'northamerica'
  const dry = region === 'egypt' || region === 'mesopotamia' || region === 'levant'
  const houseOpts: Option[] = nordic ? [{ id: 'farmhouse-timber', from: preContact }, { id: 'farmhouse-stone', from: Math.max(preContact, 1800), w: 0.4 }]
    // (the Levant's hill farms were of stone, Egypt's and Mesopotamia's of mudbrick)
    : region === 'levant' ? [{ id: 'farmhouse-stone' }]
      : dry ? [{ id: 'farmhouse-mud' }]
      : region === 'mexico' ? [{ id: 'farmhouse-mx', to: 1560 }, { id: 'farmhouse-stone', from: 1550 }]
        : region === 'china' || region === 'japan' ? [{ id: 'farmhouse-cn' }]
        : [{ id: 'farmhouse-stone' }]
  const barnOpts: Option[] = nordic ? [{ id: 'barn-timber', from: Math.max(preContact, 700) }] : dry ? [{ id: 'hay-shed', w: 0.3 }, { id: null }] : [{ id: 'hay-shed' }]
  let farms = 0
  for (const [pi, pc] of parcels.entries()) {
    if (farms >= LIMIT.farms) break
    // (on the pastures, and among the fields in the irrigated lands and China, where little land was left to grazing)
    const arable = pc.kind === 'field' || pc.kind === 'paddy'
    if (pc.kind !== 'pasture' && pc.kind !== 'meadow' && !(arable && (dry || region === 'china' || region === 'mexico' || region === 'japan'))) continue
    const core = Math.hypot(...pc.c) / R
    if (core > 1.7 || pc.w < 50 || pc.d < 34) continue
    const fr = makeRng(hashString(`${inp.seed}|farm${pi}`))
    if (!fr.chance(core < 1.2 ? 0.55 : 0.3)) continue
    const cs = Math.cos(pc.rot), sn = Math.sin(pc.rot)
    // the farm at one end of the parcel, its paddock beside it
    const end = fr() < 0.5 ? -1 : 1
    const at = (u: number, v: number): V2 => { const uu = end * (pc.w / 2 - u), vv = v; return [pc.c[0] + uu * cs - vv * sn, pc.c[1] + uu * sn + vv * cs] }
    // (laid out tight round the yard, as the comparanda's farms are: the house and the barn facing each other across
    // it, the gardens and the orchard behind the house, the hay by the barn)
    const spots: [string, Option[], number, number, number][] = [
      ['house', houseOpts, 10, -8, 0],
      ['yard', [{ id: 'farmyard' }], 17, 0, 0],
      ['barn', barnOpts, 22, 9, Math.PI / 2],
      ['garden', [{ id: 'kitchen-garden' }], 5, 9, Math.PI / 2],
      ['garden2', [{ id: 'kitchen-garden' }], 12, 13.5, 0],
      ['trough', [{ id: 'trough' }], 19, 3, 0],
      ['bees', dry ? [{ id: null }] : [{ id: 'beehives' }], 3, -14, 0],
      ['cart', [{ id: 'hay-cart', from: preContact }, { id: 'ox-cart', w: 0.5, from: preContact }], 21, -5, 0.4],
      ['hens', [{ id: 'hens' }, ...(region === 'mexico' ? [{ id: 'turkeys', w: 2 }] : [])], 14, -1, 0],
      ['dog', [{ id: 'dog' }], 17, -3, 1],
      ['logs', dry ? [{ id: null }] : [{ id: 'logs' }], 4, -6, 0],
      ['line', [{ id: dry ? 'linen-line' : 'washing-line' }], 3, 1, Math.PI / 2],
      ['hay1', dry ? [{ id: null }] : [{ id: 'haystack', from: preContact }], 29, 13, 0],
      ['hay2', dry ? [{ id: null }] : [{ id: 'haystack', from: preContact }], 31, 5, 0],
      // (the shaduf on the Nile and the Euphrates; the Levant's farms drew on cisterns and wells)
      ['extra', region === 'italy' || region === 'france' ? [{ id: 'dovecote' }] : region === 'levant' ? [{ id: 'well' }] : dry ? [{ id: 'shaduf' }] : [{ id: 'haystack', from: preContact }, { id: 'washing-line', w: 0.6 }], 24, 8, 0],
    ]
    // (a farm on level ground only: a yard on a slope floats)
    if ([[10, -8], [17, 0], [22, 9], [5, 9], [30, 8]].some(([u, v]) => { const q = at(u, v); return ground.slope(q[0], q[1]) > 0.1 })) continue
    let placedHouse = false
    for (const [what, opts, u, v, r] of spots) {
      const p = at(u, v)
      const l = inp.lifeAt(p)
      if (!l || ground.wet(p[0], p[1]) || ground.slope(p[0], p[1]) > 0.3) { if (what === 'house') break; continue }
      if (what === 'house') placedHouse = true
      put(opts, { ...pc.life, to: Math.min(pc.life.to, l.to) }, p, ground.height(p[0], p[1]) - 0.05, pc.rot + (end < 0 ? Math.PI : 0) + r, 1, `${inp.seed}|farm${pi}|${what}`)
    }
    if (!placedHouse) continue
    farms++
    const flife = { ...pc.life }
    // the orchard behind the house
    if (inp.plantTree && !dry) for (let i = 0; i < 6; i++) {
      const p = at(fr.range(1, 18), fr.range(-pc.d / 2 + 2, -13))
      const l = inp.lifeAt(p)
      if (l) inp.plantTree(true, p[0], p[1], fr.range(0.6, 0.85), { ...flife, to: Math.min(flife.to, l.to) })
    }
    // a shade tree in the yard
    if (inp.plantTree) { const p = at(24, -11); const l = inp.lifeAt(p); if (l) inp.plantTree(false, p[0], p[1], fr.range(0.8, 1.0), { ...flife, to: Math.min(flife.to, l.to) }) }
    // the track from the yard to the parcel's edge nearer the city
    const towardCity = Math.hypot(...at(17, -pc.d / 2)) < Math.hypot(...at(17, pc.d / 2)) ? -1 : 1
    for (let k = 1; k * 8 < pc.d / 2 + 4; k++) {
      const p = at(17, towardCity * (6 + k * 8))
      const l = inp.lifeAt(p)
      const a = at(17, 0), b = at(17, towardCity)
      if (l) put([{ id: 'track' }], { ...flife, to: Math.min(flife.to, l.to) }, p, ground.height(p[0], p[1]) - 0.02, turn([b[0] - a[0], b[1] - a[1]]), 1)
    }
    // the paddock: fenced, crowded
    const pw = Math.min(34, pc.w * 0.45), pd = Math.min(24, pc.d * 0.55), pu = 34 + pw / 2
    const pk = (u: number, v: number) => at(pu + u, v)
    for (const [a, b] of [[[-pw / 2, -pd / 2], [pw / 2, -pd / 2]], [[pw / 2, -pd / 2], [pw / 2, pd / 2]], [[pw / 2, pd / 2], [-pw / 2, pd / 2]], [[-pw / 2, pd / 2], [-pw / 2, -pd / 2]]] as [V2, V2][]) {
      const len = dist(a, b), n = Math.max(1, Math.floor(len / 4))
      for (let k = 0; k < n; k++) {
        if (a[0] === -pw / 2 && b[0] === -pw / 2 && k === Math.floor(n / 2)) continue // the gate toward the yard
        const t = (k + 0.5) / n
        const p = pk(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
        const pa = pk(a[0], a[1]), pb = pk(b[0], b[1])
        const l = inp.lifeAt(p)
        if (l) put(fenceOpts, { ...pc.life, to: Math.min(pc.life.to, l.to) }, p, ground.height(p[0], p[1]) - 0.05, turn([pb[0] - pa[0], pb[1] - pa[1]]), 1, `${inp.seed}|farm${pi}|fence`)
      }
    }
    const beasts = Math.round((pw * pd) / 45)
    for (let i = 0; i < beasts; i++) {
      const p = pk(fr.range(-pw / 2 + 2, pw / 2 - 2), fr.range(-pd / 2 + 2, pd / 2 - 2))
      const l = inp.lifeAt(p)
      if (l) herdN += put(herdOpts, { ...pc.life, to: Math.min(pc.life.to, l.to) }, p, ground.height(p[0], p[1]), fr() * 6.28, fr.range(0.9, 1.08), `${inp.seed}|farm${pi}|beast${i % 3}`)
    }
  }

  // the city's own meadows and commons (Moorfields, the Common in New York, the Pré-aux-Clercs) have their beasts
  for (const pk of inp.parks) {
    if (pk.kind !== 'pasture' && pk.kind !== 'meadow') continue
    const box = orientedBox(pk.pts)
    const n = Math.min(30, Math.round((box.L * box.W) / 900))
    for (let i = 0; i < n && herdN < LIMIT.herds; i++) {
      const u = rng.range(-box.L / 2, box.L / 2), v = rng.range(-box.W / 2, box.W / 2)
      const p: V2 = [box.c[0] + u * Math.cos(box.rot) - v * Math.sin(box.rot), box.c[1] + u * Math.sin(box.rot) + v * Math.cos(box.rot)]
      if (!pointInPolygon(p, pk.pts)) continue
      herdN += put(herdOpts, pk.life, p, ground.height(p[0], p[1]), rng() * 6.28, 1)
    }
  }
  // rock where the ground is steep, and scattered over scrub and desert: pale limestone round the Mediterranean and in
  // the dry lands, grey stone in the north
  const lime = ['mediterranean', 'desert', 'highland'].includes(inp.biome)
  const rockId = (v: string) => `rock-${lime ? 'lime' : 'grey'}-${v}`
  let rocks = 0
  const E = Math.min(inp.extent * 0.98, R * 2.2)
  for (let x = -E; x < E && rocks < LIMIT.rocks; x += 28) {
    for (let z = -E; z < E && rocks < LIMIT.rocks; z += 28) {
      const p: V2 = [x + rng.range(-10, 10), z + rng.range(-10, 10)]
      const slope = ground.slope(p[0], p[1])
      const t0 = lime ? 0.32 : 0.5
      if (slope < t0 || ground.wet(p[0], p[1])) continue
      if (!rng.chance(Math.min(0.75, (slope - t0 + 0.04) * 1.6))) continue
      const l = inp.lifeAt(p)
      if (!l) continue
      const v = slope > 0.6 ? (rng.chance(0.6) ? 'b' : 'a') : rng.pick(['a', 'c', 'a'])
      rocks += put([{ id: rockId(v) }], l, p, ground.height(p[0], p[1]) - 0.3, rng() * 6.28, v === 'b' ? rng.range(1.2, 2.6) : rng.range(0.7, 1.8))
    }
  }
  for (const pc of parcels) {
    if (rocks >= LIMIT.rocks) break
    if (pc.kind !== 'scrub' && pc.kind !== 'desert' && pc.kind !== 'pasture') continue
    const pr = makeRng(hashString(`${inp.seed}|rocks${pc.c.join(',')}`))
    const n = pc.kind === 'pasture' ? (lime && pr.chance(0.25) ? 1 : 0) : pr.int(lime ? 1 : 0, lime ? 4 : 1)
    for (let i = 0; i < n; i++) {
      const u = pr.range(-pc.w / 2, pc.w / 2), v = pr.range(-pc.d / 2, pc.d / 2)
      const p: V2 = [pc.c[0] + u * Math.cos(pc.rot) - v * Math.sin(pc.rot), pc.c[1] + u * Math.sin(pc.rot) + v * Math.cos(pc.rot)]
      const l = inp.lifeAt(p)
      if (!l) continue
      rocks += put([{ id: rockId(pr.pick(['a', 'c'])) }], l, p, ground.height(p[0], p[1]) - 0.25, pr() * 6.28, pr.range(0.6, 1.4))
    }
  }

  // --- ground cover: grass in tufts, flowers, bushes along the bounds, reeds on the wild banks ----------------------------
  // (green in the north; in the Mediterranean and the dry lands the grass is straw by summer)
  const dryShare = inp.biome === 'desert' ? 0.85 : inp.biome === 'mediterranean' || inp.biome === 'highland' ? 0.45 : 0.08
  const tuftOpts: Option[] = [{ id: 'tuft', w: 1 - dryShare }, { id: 'tuft-meadow', w: (1 - dryShare) * 0.6 }, { id: 'tuft-dry', w: dryShare * 1.6 }]
  const flowerOpts: Option[] = north ? [{ id: 'poppies', w: 0.8 }, { id: 'wildflowers' }] : [{ id: 'wildflowers' }, { id: 'poppies', w: 0.6 }]
  const bushId = dryShare > 0.4 ? 'bush-dry' : 'bush'
  let cover = 0
  const scatter = (opts: Option[], life: Life, c: V2, w: number, d: number, rot: number, n: number, key: string) => {
    const cr = makeRng(hashString(key))
    for (let i = 0; i < n && cover < LIMIT.cover; i++) {
      const u = cr.range(-w / 2, w / 2), v = cr.range(-d / 2, d / 2)
      const p: V2 = [c[0] + u * Math.cos(rot) - v * Math.sin(rot), c[1] + u * Math.sin(rot) + v * Math.cos(rot)]
      const l = inp.lifeAt(p)
      if (!l) continue
      cover += put(opts, { ...life, to: Math.min(life.to, l.to) }, p, ground.height(p[0], p[1]) - 0.05, cr() * 6.28, cr.range(1.0, 1.9), `${key}|${i}`)
    }
  }
  for (const [pi, pc] of parcels.entries()) {
    if (cover >= LIMIT.cover) break
    if (Math.hypot(...pc.c) > R * 1.7) continue
    const key = `${inp.seed}|cover${pi}`
    const area = pc.w * pc.d
    if (pc.kind === 'pasture' || pc.kind === 'meadow' || pc.kind === 'orchard' || pc.kind === 'olive') {
      scatter(tuftOpts, pc.life, pc.c, pc.w, pc.d, pc.rot, Math.min(170, Math.round(area / 38)), key)
      scatter(flowerOpts, pc.life, pc.c, pc.w, pc.d, pc.rot, Math.round(area / 1100), `${key}f`)
    } else if (pc.kind === 'scrub' || pc.kind === 'desert') {
      scatter([{ id: 'tuft-dry', w: 2 }, { id: bushId }], pc.life, pc.c, pc.w, pc.d, pc.rot, Math.min(60, Math.round(area / 120)), key)
    } else if (pc.kind === 'field') {
      // the headlands round a field: grass, poppies and a bush or two
      for (const side of [-1, 1]) {
        const v = side * (pc.d / 2 - 1.5)
        const c: V2 = [pc.c[0] - v * Math.sin(pc.rot), pc.c[1] + v * Math.cos(pc.rot)]
        scatter([...tuftOpts, ...flowerOpts.map(o => ({ ...o, w: (o.w ?? 1) * 0.5 }))], pc.life, c, pc.w, 2.5, pc.rot, Math.round(pc.w / 5), `${key}h${side}`)
      }
    }
    // bushes along the bounds
    if (pc.kind !== 'forest' && pc.kind !== 'marsh') {
      const br = makeRng(hashString(`${key}b`))
      for (let e = 0; e < 4; e++) {
        if (!br.chance(0.6)) continue
        const along = e % 2 === 0
        const len = along ? pc.w : pc.d
        for (let t = -len / 2 + 4; t < len / 2 - 4; t += br.range(9, 20)) {
          if (!br.chance(0.45)) continue
          const u = along ? t : (e === 1 ? 1 : -1) * (pc.w / 2 - 1.2), v = along ? (e === 0 ? -1 : 1) * (pc.d / 2 - 1.2) : t
          const p: V2 = [pc.c[0] + u * Math.cos(pc.rot) - v * Math.sin(pc.rot), pc.c[1] + u * Math.sin(pc.rot) + v * Math.cos(pc.rot)]
          const l = inp.lifeAt(p)
          if (l) cover += put([{ id: bushId }], { ...pc.life, to: Math.min(pc.life.to, l.to) }, p, ground.height(p[0], p[1]) - 0.1, br() * 6.28, br.range(0.8, 1.4))
        }
      }
    }
  }
  // the parks and gardens: grass, flowers and bushes
  for (const [i, pk] of inp.parks.entries()) {
    const box = orientedBox(pk.pts)
    const n = Math.min(300, Math.round((box.L * box.W) / 80))
    const cr = makeRng(hashString(`${inp.seed}|park${i}`))
    for (let k = 0; k < n && cover < LIMIT.cover; k++) {
      const u = cr.range(-box.L / 2, box.L / 2), v = cr.range(-box.W / 2, box.W / 2)
      const p: V2 = [box.c[0] + u * Math.cos(box.rot) - v * Math.sin(box.rot), box.c[1] + u * Math.sin(box.rot) + v * Math.cos(box.rot)]
      if (!pointInPolygon(p, pk.pts)) continue
      const opts = cr.chance(0.12) ? [{ id: bushId }] : cr.chance(0.15) ? flowerOpts : tuftOpts
      cover += put(opts, pk.life, p, ground.height(p[0], p[1]) - 0.05, cr() * 6.28, cr.range(0.8, 1.3))
    }
  }
  // reeds along the wild banks of the rivers and lakes, away from the quays of the city's heart
  let reeds = 0
  for (const w of inp.waters) {
    if (reeds >= LIMIT.reeds) break
    const pts = w.kind === 'river' ? null : w.pts
    if (w.kind === 'river') {
      for (const s of resample(w.pts, 7)) {
        if (reeds >= LIMIT.reeds) break
        const core = Math.hypot(...s.p) / R
        if (core < 0.45 || core > 1.6 || !rng.chance(0.35)) continue
        const n: V2 = [-s.dir[1], s.dir[0]]
        for (const side of [1, -1]) {
          if (!rng.chance(0.6)) continue
          const off = w.width / 2 - rng.range(0.5, 2.5)
          const p: V2 = [s.p[0] + n[0] * side * off, s.p[1] + n[1] * side * off]
          reeds += put([{ id: 'reeds' }], w.life, p, w.y - 0.2, rng() * 6.28, rng.range(0.9, 1.5))
        }
      }
    } else if (pts) {
      for (let e = 0; e < pts.length && reeds < LIMIT.reeds; e++) {
        const a = pts[e], b = pts[(e + 1) % pts.length]
        const len = dist(a, b)
        if (len < 1) continue
        const d: V2 = [(b[0] - a[0]) / len, (b[1] - a[1]) / len]
        for (let t = rng.range(0, 8); t < len; t += 8) {
          const p0: V2 = [a[0] + d[0] * t, a[1] + d[1] * t]
          const core = Math.hypot(...p0) / R
          if (core < 0.45 || core > 1.6 || !rng.chance(0.3)) continue
          let inn: V2 = [-d[1], d[0]]
          if (!pointInPolygon([p0[0] + inn[0] * 3, p0[1] + inn[1] * 3], pts)) inn = [d[1], -d[0]]
          const p: V2 = [p0[0] + inn[0] * rng.range(0.5, 2.5), p0[1] + inn[1] * rng.range(0.5, 2.5)]
          reeds += put([{ id: 'reeds' }], w.life, p, w.y - 0.2, rng() * 6.28, rng.range(0.9, 1.5))
        }
      }
    }
  }

  // --- the yards: washing on the line, the woodpile ------------------------------------------------------------------
  let yards = 0, lawns = 0
  for (const s of inp.spots) {
    if (yards >= LIMIT.yards) break
    if (!near([s.x, s.z])) continue
    // the woodpile while wood was the fuel: London burned sea coal from the 1600s, New York coal from the mid-1800s;
    // Paris burned wood floated down from the Morvan until the railways brought coal
    const woodTo = region === 'england' ? 1620 : region === 'northamerica' ? 1860 : region === 'france' ? 1860 : 1920
    if (s.slot === 'lawn') {
      if (lawns < LIMIT.lawns) lawns += put(rng.chance(0.2) ? flowerOpts : tuftOpts, s.life, [s.x, s.z], ground.height(s.x, s.z) + 0.02, s.r, rng.range(0.8, 1.2))
      continue
    }
    if (s.slot === 'earth') {
      put([{ id: 'farmyard' }], s.life, [s.x, s.z], ground.height(s.x, s.z) - 0.03, s.r, 0.45)
      continue
    }
    if (s.slot === 'boat') {
      boats += put(small, s.life, [s.x, s.z], ground.height(s.x, s.z) - 0.1, s.r, 0.8, `${inp.seed}|b${s.x.toFixed(1)},${s.z.toFixed(1)}`)
      continue
    }
    if (s.slot === 'goods' || s.slot === 'parked') {
      const opts: Option[] = s.slot === 'parked' ? [{ id: 'car-1920' }, { id: 'car-1960' }, { id: 'car' }]
        : s.culture === 'roman' ? romanShopGoods
        : MEDITERRANEAN.includes(s.culture) || AMERICAN_NATIVE.includes(s.culture) || s.culture === 'east_asian' ? [{ id: 'jars' }, { id: 'sacks' }, { id: 'goods-table', w: 0.4 }]
          : [{ id: 'barrels' }, { id: 'crates' }, { id: 'sacks' }, { id: 'logs', w: 0.4, to: woodTo }]
      const p: V2 = [s.x, s.z]
      yards += s.slot === 'goods' && s.culture === 'roman'
        ? putGround(opts, s.life, p, ground.height(s.x, s.z) + 0.1, s.r, 1, `${inp.seed}|y${s.x.toFixed(1)},${s.z.toFixed(1)}`, [2.7, 1.9], ['street'], 0.2)
        : put(opts, s.life, p, ground.height(s.x, s.z) + 0.1, s.r, 1, `${inp.seed}|y${s.x.toFixed(1)},${s.z.toFixed(1)}`)
      continue
    }
    const opts: Option[] = s.slot === 'hens' ? [{ id: 'hens' }, ...(region === 'mexico' ? [{ id: 'turkeys', w: 1.5 }] : []), { id: 'geese', w: 0.3 }]
      : s.slot === 'woodpile' ? [{ id: 'logs', to: woodTo }]
      : MEDITERRANEAN.includes(s.culture) ? [{ id: 'linen-line' }] : [{ id: 'washing-line' }]
    yards += put(opts, s.life, [s.x, s.z], ground.height(s.x, s.z) + 0.1, s.r, 1, `${inp.seed}|y${s.x.toFixed(1)},${s.z.toFixed(1)}`)
  }
  void north
  return out
}
