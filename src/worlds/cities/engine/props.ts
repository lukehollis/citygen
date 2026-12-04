// The city's small things: boats on its water, carts, coaches and cars in its streets, lamps along them, stalls in its
// squares, goods at its shop doors, washing in its yards, camels at its gates. Each kind has its years (an oil lantern
// from the 1660s, gas from 1812, a tug from 1880) and the places that had it; a spot for a prop (a mooring, a lamp post,
// a stand at a door) holds through the era whichever kinds its place used in each year, so the river below London Bridge
// has wherries and barges, then steamers, then tugs as the years run. The models are made in Blender
// (art/blender/props.py) or come from the Mused supply kit (simulation-art-reference/client/public/supply).
import type { V2 } from './geo'
import { dist, distToSegment, orientedBox, pointInPolygon, resample, segmentIntersection } from './geo'
import type { Ground } from './ground'
import { isChristianBasilica } from './interiorEvolution'
import { rectSamples, type Obstacle, type Obstacles } from './obstacles'
import { harborPlan } from './landmarks'
import { hashString, makeRng } from './rng'
import type { Region } from './society'
import type { StreetLine } from './streets'
import { ALWAYS, type Life } from './time'
import type { Culture } from './types'
import type { PropPolicy } from './urbanAtlas'
import { PROP_COLLIDERS, type WalkSurfaceIndex } from './walkSurface'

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
  /** leaves and blades: drawn smooth-shaded, two-sided, without contact-shadow halos (the Art DB's planting) */
  foliage?: boolean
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
  corbita: { file: 'corbita.glb', from: -650, to: 550, view: 4000, float: true, shadow: true },
  galley: { file: 'venetian-galley.glb', from: 950, to: 1720, yaw: Q, scale: 1.12, view: 4000, float: true, shadow: true },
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
  // the street's furniture (calibrated ergonomic human-relative scales vs 1.70m Roman)
  bench: { file: 'bench.glb', from: -ALWAYS, to: ALWAYS, scale: 0.92, view: 580, shadow: true },
  pump: { file: 'pump.glb', from: 1600, to: 1930, view: 500 },
  fountain: { file: 'fountain.glb', from: -312, to: 537, scale: 0.92, view: 840, shadow: true },
  well: { file: 'period-well.glb', from: -600, to: 1900, scale: 0.68, view: 660, shadow: true },
  // markets and goods
  'stall-red': { file: 'stall-red.glb', from: 1100, to: ALWAYS, view: 900, shadow: true },
  'stall-blue': { file: 'stall-blue.glb', from: 1100, to: ALWAYS, view: 900, shadow: true },
  'stall-yellow': { file: 'stall-yellow.glb', from: 1100, to: ALWAYS, view: 900, shadow: true },
  'stall-linen': { file: 'market-stall.glb', from: -ALWAYS, to: ALWAYS, scale: 1.02, view: 960, shadow: true },
  'goods-table': { file: 'goods-table.glb', from: -ALWAYS, to: ALWAYS, scale: 0.98, view: 620, shadow: true },
  jars: { file: 'jars.glb', from: -ALWAYS, to: ALWAYS, scale: 1.05, view: 560 },
  sacks: { file: 'sacks.glb', from: -ALWAYS, to: ALWAYS, scale: 1.04, view: 560 },
  barrels: { file: 'barrels.glb', from: 100, to: ALWAYS, scale: 1.04, view: 580, shadow: true },
  crates: { file: 'crates.glb', from: 1700, to: ALWAYS, view: 540 },
  logs: { file: 'log-stack.glb', from: -ALWAYS, to: ALWAYS, scale: 0.95, view: 520 },
  planter: { file: 'planter.glb', from: -ALWAYS, to: ALWAYS, scale: 1.05, view: 560, shadow: true },
  flowers: { file: 'flowers.glb', from: -ALWAYS, to: ALWAYS, scale: 1.00, view: 540 },
  'washing-line': { file: 'washing-line.glb', from: -ALWAYS, to: ALWAYS, view: 450 },
  'linen-line': { file: 'linen-line.glb', from: -ALWAYS, to: ALWAYS, view: 450 },
  haystack: { file: 'haystack.glb', from: -ALWAYS, to: 1960, view: 1200, shadow: true },
  // livestock (anatomically grounded vs 1.70m Roman human — zero megafauna!)
  sheep: { file: 'sheep.glb', from: -ALWAYS, to: ALWAYS, scale: 0.88, view: 700 },
  'sheep-grazing': { file: 'sheep-grazing.glb', from: -ALWAYS, to: ALWAYS, scale: 0.88, view: 700 },
  cow: { file: 'cow.glb', from: -ALWAYS, to: ALWAYS, scale: 0.92, view: 800, shadow: true },
  'cow-pied': { file: 'cow-pied.glb', from: 1800, to: ALWAYS, scale: 0.92, view: 800, shadow: true },
  ox: { file: 'ox.glb', from: -ALWAYS, to: ALWAYS, scale: 0.96, view: 800, shadow: true },
  goat: { file: 'goat.glb', from: -ALWAYS, to: ALWAYS, scale: 0.74, view: 600 },
  'goat-white': { file: 'goat-white.glb', from: -ALWAYS, to: ALWAYS, scale: 0.74, view: 600 },
  pig: { file: 'pig.glb', from: 1750, to: ALWAYS, scale: 0.88, view: 600 },
  'pig-dark': { file: 'pig-dark.glb', from: -ALWAYS, to: ALWAYS, scale: 0.88, view: 600 },
  donkey: { file: 'donkey.glb', from: -ALWAYS, to: ALWAYS, scale: 0.72, view: 700, shadow: true },
  'horse-grazing': { file: 'horse-grazing.glb', from: -2000, to: ALWAYS, scale: 0.82, view: 800, shadow: true },
  buffalo: { file: 'buffalo.glb', from: -ALWAYS, to: ALWAYS, scale: 0.96, view: 800, shadow: true },
  hens: { file: 'hens.glb', from: -1500, to: ALWAYS, scale: 0.72, view: 350 },
  geese: { file: 'geese.glb', from: -ALWAYS, to: ALWAYS, scale: 0.82, view: 450 },
  turkeys: { file: 'turkeys.glb', from: -800, to: ALWAYS, scale: 0.82, view: 450 },
  dog: { file: 'dog.glb', from: -ALWAYS, to: ALWAYS, scale: 0.95, view: 400 },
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
  'farmhouse-stone': { file: 'farmhouse-stone.glb', from: -400, to: ALWAYS, view: 1800, shadow: true },
  'farmhouse-mud': { file: 'farmhouse-mud.glb', from: -ALWAYS, to: ALWAYS, view: 1800, shadow: true },
  'farmhouse-cn': { file: 'farmhouse-cn.glb', from: -200, to: 1950, view: 1800, shadow: true },
  'farmhouse-mx': { file: 'farmhouse-mx.glb', from: -1500, to: 1600, view: 1800, shadow: true },
  'hay-shed': { file: 'hay-shed.glb', from: -500, to: 1960, view: 1200, shadow: true },
  farmyard: { file: 'farmyard.glb', from: -ALWAYS, to: ALWAYS, view: 900 },
  track: { file: 'track.glb', from: -ALWAYS, to: ALWAYS, view: 900 },
  'kitchen-garden': { file: 'kitchen-garden.glb', from: -ALWAYS, to: ALWAYS, view: 700 },
  trough: { file: 'trough.glb', from: -ALWAYS, to: ALWAYS, scale: 0.98, view: 580, shadow: true },
  beehives: { file: 'beehives.glb', from: -1500, to: 1900, scale: 1.00, view: 520 },
  'hay-cart': { file: 'hay-cart.glb', from: -500, to: 1950, view: 800, shadow: true },
  shaduf: { file: 'shaduf.glb', from: -2500, to: 1950, view: 700, shadow: true },
  dovecote: { file: 'dovecote.glb', from: -500, to: 1900, view: 1200, shadow: true },
  amphorae: { file: 'amphorae.glb', from: -800, to: 1000, scale: 1.05, view: 680, shadow: true },
  // Roman civic, plaza, sanctuary & street living props (yaw: Math.PI aligns Blender +Y fronts to glTF +Z / frontTurn!)
  'brazier-tripod': { file: 'brazier-tripod.glb', from: -650, to: 550, scale: 0.82, view: 780, shadow: true },
  'roman-lamp-post': { file: 'roman-lamp-post.glb', from: -400, to: 800, scale: 1.04, view: 740, shadow: true },
  'bollard-cippus': { file: 'bollard-cippus.glb', from: -500, to: 900, scale: 0.84, view: 640, shadow: true },
  'shop-awning': { file: 'shop-awning.glb', from: -500, to: 1500, yaw: Math.PI, scale: 1.05, view: 800, shadow: true },
  'thermopolium-counter': { file: 'thermopolium-counter.glb', from: -300, to: 550, yaw: Math.PI, scale: 0.96, view: 680, shadow: true },
  'produce-baskets': { file: 'produce-baskets.glb', from: -800, to: 1600, scale: 1.04, view: 620 },
  'dolium-jars': { file: 'dolium-jars.glb', from: -500, to: 550, scale: 1.04, view: 660, shadow: true },
  'urn-olive': { file: 'urn-olive.glb', from: -600, to: ALWAYS, scale: 0.94, view: 760, shadow: true },
  'exedra-bench': { file: 'exedra-bench.glb', from: -400, to: 1600, yaw: Math.PI, scale: 0.88, view: 740, shadow: true },
  'banner-standard': { file: 'banner-standard.glb', from: -400, to: 550, yaw: Math.PI, scale: 1.08, view: 920, shadow: true },
  'noticeboard-album': { file: 'noticeboard-album.glb', from: -500, to: 550, scale: 1.02, view: 680, shadow: true },
  'votive-altar': { file: 'votive-altar.glb', from: -700, to: 420, scale: 0.86, view: 720, shadow: true },
  'roman-litter': { file: 'roman-litter.glb', from: -300, to: 550, scale: 1.04, view: 740, shadow: true },
  'artisan-bench': { file: 'artisan-bench.glb', from: -600, to: 1700, scale: 0.98, view: 660, shadow: true },
  'flower-bed-stone': { file: 'flower-bed-stone.glb', from: -500, to: ALWAYS, scale: 0.96, view: 860, shadow: true },
  'pigeon-flock': { file: 'pigeon-flock.glb', from: -ALWAYS, to: ALWAYS, scale: 1.00, view: 580 },
  // Bold Architectural-Scale Roman Living City Ensembles (yaw: Math.PI unifies front axis to +Z!)
  'market-pavilion': { file: 'market-pavilion.glb', from: -500, to: 550, yaw: Math.PI, scale: 1.00, view: 1250, shadow: true },
  'street-garland': { file: 'street-garland.glb', from: -400, to: 550, scale: 1.0, view: 1150, shadow: true },
  'plaza-fountain': { file: 'plaza-fountain.glb', from: -312, to: 537, scale: 1.00, view: 1300, shadow: true },
  'roman-garden-bed': { file: 'roman-garden-bed.glb', from: -500, to: ALWAYS, scale: 1.00, view: 1250, shadow: true },
  'pergola-exedra': { file: 'pergola-exedra.glb', from: -400, to: ALWAYS, yaw: Math.PI, scale: 1.00, view: 1250, shadow: true },
  'tavern-cluster': { file: 'tavern-cluster.glb', from: -300, to: 550, yaw: Math.PI, scale: 1.00, view: 1150, shadow: true },
  'covered-wagon': { file: 'covered-wagon.glb', from: -500, to: 1900, scale: 1.00, view: 1150, shadow: true },
  'civic-monument-cluster': { file: 'civic-monument-cluster.glb', from: -100, to: 400, yaw: Math.PI, scale: 1.00, view: 1350, shadow: true },
  'plaza-tree-planter': { file: 'plaza-tree-planter.glb', from: -600, to: ALWAYS, scale: 1.02, view: 1450, shadow: true },
  // Roman Occupations, Trades, Workshops, Domestic Alleys & Military Ensembles
  'bakery-oven-stall': { file: 'bakery-oven-stall.glb', from: -500, to: 550, scale: 1.02, view: 1180, shadow: true },
  'smithy-forge-stall': { file: 'smithy-forge-stall.glb', from: -600, to: 1650, scale: 1.02, view: 1180, shadow: true },
  'fullery-dye-vats': { file: 'fullery-dye-vats.glb', from: -500, to: 550, scale: 1.02, view: 1150, shadow: true },
  'legionary-watchpost': { file: 'legionary-watchpost.glb', from: -100, to: 410, scale: 1.02, view: 1220, shadow: true },
  'sculptor-mason-yard': { file: 'sculptor-mason-yard.glb', from: -600, to: 1700, scale: 1.02, view: 1220, shadow: true },
  'potter-kiln-stall': { file: 'potter-kiln-stall.glb', from: -650, to: 550, scale: 1.02, view: 1180, shadow: true },
  'laundry-alley-line': { file: 'laundry-alley-line.glb', from: -500, to: 1900, scale: 1.00, view: 1080, shadow: true },
  'harbor-cargo-stack': { file: 'harbor-cargo-stack.glb', from: -500, to: 550, scale: 1.02, view: 1240, shadow: true },
  'herbalist-apothecary-stall': { file: 'herbalist-apothecary-stall.glb', from: -500, to: 550, scale: 1.02, view: 1160, shadow: true },
  'fishmonger-butcher-stall': { file: 'fishmonger-butcher-stall.glb', from: -500, to: 550, scale: 1.02, view: 1160, shadow: true },
  // the planting of the dense quarters (planting.ts): Blender 5.0 sculpted ivy/moss + Art DB foliage drawn near the camera
  'wall-weeds': { file: '', from: -ALWAYS, to: ALWAYS, view: 280, foliage: true },
  'wall-grass': { file: '', from: -ALWAYS, to: ALWAYS, view: 260, foliage: true },
  'wall-acanthus': { file: '', from: -ALWAYS, to: ALWAYS, view: 300, foliage: true },
  'wall-ivy': { file: 'wall-ivy.glb', from: -ALWAYS, to: ALWAYS, view: 420, foliage: true },
  'moss-cushion': { file: 'moss-cushion.glb', from: -ALWAYS, to: ALWAYS, scale: 1.00, view: 240, foliage: true },
  'pot-myrtle': { file: '', from: -ALWAYS, to: ALWAYS, view: 300, foliage: true },
  'pot-rose': { file: '', from: -ALWAYS, to: ALWAYS, view: 300, foliage: true },
  'pot-laurel': { file: '', from: -ALWAYS, to: ALWAYS, view: 340, foliage: true, shadow: true },
  'vine-pergola': { file: '', from: -ALWAYS, to: ALWAYS, view: 420, foliage: true, shadow: true },
  'box-planting': { file: '', from: -ALWAYS, to: ALWAYS, view: 280, foliage: true },
  'wheelbarrow-cn': { file: 'wheelbarrow-cn.glb', from: 100, to: 1960, view: 700 },
  'sedan-chair': { file: 'sedan-chair.glb', from: 600, to: 1920, view: 700 },
  'grain-cart-cn': { file: 'grain-cart-cn.glb', from: -200, to: 1950, view: 900, shadow: true },
  'shrine-cn': { file: 'shrine-cn.glb', from: 0, to: ALWAYS, view: 500 },
  'shrine-compitum': { file: 'shrine-compitum.glb', from: -550, to: 392, view: 700, shadow: true },
  'statue-bronze': { file: 'statue-bronze.glb', from: -600, to: ALWAYS, view: 720, shadow: true },
  'statue-marble': { file: 'statue-marble.glb', from: -600, to: ALWAYS, view: 720, shadow: true },
  'statue-equestrian': { file: 'statue-equestrian.glb', from: -300, to: ALWAYS, view: 950, shadow: true },
  'crane-iron': { file: 'crane-iron.glb', from: 1840, to: 1990, view: 1600, shadow: true },
  // ground cover, Blender 5.0 multi-blade tufts, wildflowers, poppies, bushes & Tiber reeds
  tuft: { file: 'tuft.glb', from: -ALWAYS, to: ALWAYS, view: 210, foliage: true },
  'tuft-meadow': { file: 'tuft-meadow.glb', from: -ALWAYS, to: ALWAYS, view: 210, foliage: true },
  'tuft-dry': { file: 'tuft-dry.glb', from: -ALWAYS, to: ALWAYS, view: 210, foliage: true },
  wildflowers: { file: 'wildflowers.glb', from: -ALWAYS, to: ALWAYS, view: 215, foliage: true },
  poppies: { file: 'poppies.glb', from: -ALWAYS, to: ALWAYS, view: 215, foliage: true },
  bush: { file: 'bush.glb', from: -ALWAYS, to: ALWAYS, view: 580, foliage: true, shadow: true },
  'bush-dry': { file: 'bush-dry.glb', from: -ALWAYS, to: ALWAYS, view: 580, foliage: true },
  reeds: { file: 'reeds.glb', from: -ALWAYS, to: ALWAYS, view: 560, foliage: true },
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

export interface UrbanContextSpot {
  p: V2
  policy: PropPolicy
  axis: number
  trade?: string
  life: Life
  tight?: boolean
  zoneId?: string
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
  waters: { kind: 'river' | 'basin' | 'sea'; pts: V2[]; width: number; y: number; life: Life; marsh?: boolean }[]
  streets: StreetLine[]
  lots: { c: V2; rot: number; w: number; d: number; life: Life; front?: V2; trade?: string; works?: boolean }[]
  /** fast O(1) standing-lot rotated-box blocker so solid urban props never spawn inside houses */
  lotBlocks?: (samples: V2[], life: Life) => boolean
  /** architectural walkable-surface index (pre-prop) so props inside courtyards never clip interior balustrades, pools, or columns */
  walkSurface?: WalkSurfaceIndex
  lotCulture: (i: number) => Culture
  lotUse: (i: number) => string
  /** the squares, forums, monuments and markets standing in the era */
  squares: { id?: string; type: string; name?: string; culture?: Culture; c: V2; L: number; W: number; rot: number; life: Life; jetty?: number
    /** exact meshed top Y of wide horizontal paving slabs so forum/plaza/portico props seat flush with zero sinking */
    slabTop?: number
    /** a harbour whose builder lays out its own quay (Art DB): its river wall, haul road and crane stances */
    quay?: { edge: number; yard: number; cranes: number[]; top: number } }[]
  gates: { p: V2; life: Life }[]
  parks: { id?: string; name?: string; pts: V2[]; life: Life; kind?: string }[]
  /** causeways, moles and bridges: canoes and boats gather along them */
  lines: { type: string; pts: V2[]; width: number; life: Life }[]
  spots: PropSpot[]
  /** paved open monument-precinct cells (from generate.ts) so large aprons & Comitium squares get rich living ensembles */
  monumentSpots?: V2[]
  /** strictly built-fabric-anchored, greenery-free Urban Atlas context spots */
  urbanContexts?: UrbanContextSpot[]
  /** the countryside's parcels (land.ts), and the years a spot of it lies open */
  parcels: { kind: string; c: V2; w: number; d: number; rot: number; life: Life }[]
  lifeAt: (p: V2) => Life | null
  biome: string
  extent: number
  /** plants a tree (an orchard by a farm): kind by fruit, at x/z, scale, years */
  plantTree?: (fruit: boolean, x: number, z: number, s: number, life: Life) => void
}

const LIMIT = { farms: 420, lawns: 55000, cover: 135000, reeds: 6500, herds: 9000, fences: 26000, rocks: 5000, piers: 260, boats: 1800, ships: 420, lamps: 22000, traffic: 14500, goods: 115000, stalls: 5200, furniture: 60000, yards: 28000, camels: 400 }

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
      let py = y
      if (inp.walkSurface && PROP_COLLIDERS[c.id]) {
        const ws = inp.walkSurface.sample(p[0], p[1], (c.from + c.to) * 0.5)
        if (ws.y > y + 0.16) {
          // Never teleport a ground/quay prop up onto a building roof or elevated upper wall slab
          if (ws.onStructure && (!ws.walkable || ws.y > y + 2.6)) continue
          py = ws.y + 0.02
        }
      }
      out.push({ kind: c.id, x: p[0], y: py, z: p[1], s, r, from: c.from, to: c.to })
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
  // Fast O(1) spatial hash for urban prop clearance (replaces O(N^2) scan so 50k+ props place in milliseconds)
  const UCELL = 12
  const uKey = (i: number, j: number) => (i + 32768) * 65536 + (j + 32768)
  const urbanGrid = new Map<number, { p: V2; radius: number; life: Life }[]>()
  const urbanAdd = (p: V2, radius: number, life: Life) => {
    const item = { p: [p[0], p[1]] as V2, radius, life }
    const k = uKey(Math.floor(p[0] / UCELL), Math.floor(p[1] / UCELL))
    const list = urbanGrid.get(k)
    if (list) list.push(item)
    else urbanGrid.set(k, [item])
  }
  const urbanOverlaps = (p: V2, radius: number, life: Life) => {
    const ci = Math.floor(p[0] / UCELL), cj = Math.floor(p[1] / UCELL)
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      const list = urbanGrid.get(uKey(ci + di, cj + dj))
      if (!list) continue
      for (const q of list) {
        if (q.life.to > life.from && q.life.begun < life.to && dist(p, q.p) < radius + q.radius) return true
      }
    }
    return false
  }
  // Per-kind anti-duplication spatial registry so identical large ensembles never repeat mechanically
  // while still permitting natural 2-stall market pockets and shaded garden clusters.
  const KIND_SEP: Record<string, number> = {
    'plaza-fountain': 78,
    fountain: 38,
    'bakery-oven-stall': 24,
    'smithy-forge-stall': 26,
    'potter-kiln-stall': 26,
    'fullery-dye-vats': 24,
    'sculptor-mason-yard': 26,
    'legionary-watchpost': 55,
    'plaza-tree-planter': 15,
    'pergola-exedra': 17,
    'roman-garden-bed': 16,
    'civic-monument-cluster': 22,
    'market-pavilion': 13,
    'fishmonger-butcher-stall': 12,
    'herbalist-apothecary-stall': 12,
    'tavern-cluster': 16,
    'harbor-cargo-stack': 15,
    'laundry-alley-line': 18,
    'covered-wagon': 18,
    well: 24,
  }
  // True scaled GLB plan footprints [widthM, depthM] so wide ensembles never clip houses or neighboring props!
  const PROP_FOOTPRINT: Record<string, V2> = {
    'market-pavilion': [8.5, 4.1],
    'pergola-exedra': [6.9, 3.9],
    'roman-garden-bed': [6.8, 3.8],
    'tavern-cluster': [6.2, 3.1],
    'covered-wagon': [6.3, 2.5],
    'plaza-fountain': [6.0, 6.0],
    'civic-monument-cluster': [5.3, 3.9],
    'plaza-tree-planter': [4.6, 4.6],
    'laundry-alley-line': [5.0, 1.4],
    'bakery-oven-stall': [4.2, 2.2],
    'smithy-forge-stall': [4.0, 2.9],
    'fullery-dye-vats': [4.2, 2.1],
    'legionary-watchpost': [4.3, 2.4],
    'sculptor-mason-yard': [4.0, 2.6],
    'potter-kiln-stall': [4.2, 2.2],
    'harbor-cargo-stack': [4.5, 2.3],
    'herbalist-apothecary-stall': [3.5, 2.3],
    'fishmonger-butcher-stall': [3.7, 2.5],
    'stall-linen': [3.4, 2.2],
    'stall-red': [3.2, 2.2],
    'stall-blue': [3.2, 2.2],
    'stall-yellow': [3.2, 2.2],
    'shop-awning': [3.8, 2.3],
    'thermopolium-counter': [3.0, 1.5],
    'exedra-bench': [3.2, 1.1],
    'flower-bed-stone': [3.1, 1.6],
    'roman-litter': [3.7, 1.4],
    fountain: [3.1, 3.1],
    well: [2.5, 2.5],
    trough: [2.7, 1.1],
    'ox-cart': [4.4, 2.0],
    'horse-cart': [5.2, 2.0],
    handcart: [2.2, 1.5],
    'artisan-bench': [2.5, 1.1],
    amphorae: [2.4, 1.9],
    'dolium-jars': [2.4, 1.7],
    'produce-baskets': [2.0, 1.6],
    barrels: [1.7, 1.6],
    'goods-table': [1.8, 1.0],
    bench: [1.8, 0.7],
    'brazier-tripod': [1.3, 1.3],
    'urn-olive': [1.3, 1.3],
    'votive-altar': [1.4, 1.2],
    'noticeboard-album': [2.6, 1.1],
    'banner-standard': [1.9, 0.8],
    'bollard-cippus': [0.85, 0.75],
    'roman-lamp-post': [1.3, 0.8],
    'pigeon-flock': [1.9, 1.7],
  }
  const footprintOf = (kind: string | null | undefined, scale: number, fallback: V2): V2 => {
    if (!kind) return fallback
    const fp = PROP_FOOTPRINT[kind]
    if (!fp) return fallback
    return [Math.max(fallback[0], fp[0] * scale), Math.max(fallback[1], fp[1] * scale)]
  }
  const radiusOf = (fp: V2) => Math.hypot(fp[0], fp[1]) * 0.46
  const KCELL = 36
  const kindGrid = new Map<string, { p: V2; life: Life }[]>()
  const kindKey = (kind: string, i: number, j: number) => `${kind}|${i},${j}`
  const sameKindNear = (kind: string, p: V2, life: Life, overrideMin?: number) => {
    const minD = overrideMin ?? KIND_SEP[kind]
    if (!minD) return false
    const span = Math.ceil(minD / KCELL)
    const ci = Math.floor(p[0] / KCELL), cj = Math.floor(p[1] / KCELL)
    for (let di = -span; di <= span; di++) for (let dj = -span; dj <= span; dj++) {
      const list = kindGrid.get(kindKey(kind, ci + di, cj + dj))
      if (!list) continue
      for (const q of list) {
        if (q.life.to > life.from && q.life.begun < life.to && dist(p, q.p) < minD) return true
      }
    }
    return false
  }
  const recordKind = (kind: string, p: V2, life: Life) => {
    if (!KIND_SEP[kind]) return
    const k = kindKey(kind, Math.floor(p[0] / KCELL), Math.floor(p[1] / KCELL))
    const list = kindGrid.get(k)
    if (list) list.push({ p: [p[0], p[1]], life })
    else kindGrid.set(k, [{ p: [p[0], p[1]], life }])
  }
  const lamps = { n: 0 }, carts = { n: 0 }, furn = { n: 0 }
  let goods = 0
  const clearUrban = (
    p: V2, footprint: V2, rot: number, life: Life, allow: Obstacle['kind'][], maxSlope: number,
    ignore?: (o: Obstacle) => boolean,
  ) => {
    if (ground.slope(p[0], p[1]) > maxSlope) return false
    if (urbanOverlaps(p, radiusOf(footprint), life)) return false
    const samples = rectSamples(p, footprint[0], footprint[1], -rot)
    let minH = Infinity, maxH = -Infinity
    for (let i = 0; i < samples.length; i++) {
      const q = samples[i]
      if (ground.wet(q[0], q[1])) return false
      const h = ground.height(q[0], q[1])
      if (h < minH) minH = h
      if (h > maxH) maxH = h
    }
    if (maxH - minH > Math.max(0.55, maxSlope * Math.max(footprint[0], footprint[1]) * 1.8)) return false
    if (!allow.includes('building') && inp.lotBlocks?.(samples, life)) return false
    const hits = inp.obstacles.covering(samples, o => allow.includes(o.kind) || !!ignore?.(o))
    if (hits.some(o => o.life.to > life.from && o.life.begun < life.to && o.life.to > w0 && o.life.begun < w1)) return false
    // When architectural WalkSurfaceIndex is available, reject any placement whose footprint hits
    // interior monument walls, voting-lane balustrades, columns, colonnades, or reflecting basins.
    if (inp.walkSurface) {
      const yr0 = Math.max(life.from, w0)
      const yr1 = Math.min(life.to, w1)
      const sampleYr = yr1 > yr0 ? (yr0 + yr1) * 0.5 : yr0
      const cw = ignore ? footprint[0] + 1.05 : footprint[0]
      const cd = ignore ? footprint[1] + 1.05 : footprint[1]
      const gridN = ignore
        ? Math.min(13, Math.max(5, Math.ceil(Math.max(cw, cd) / 0.42) + 1))
        : Math.min(7, Math.max(3, Math.ceil(Math.max(cw, cd) / 0.85) + 1))
      const checkSamples = rectSamples(p, cw, cd, -rot, gridN)
      const maxDelta = Math.max(0.85, maxSlope * Math.max(footprint[0], footprint[1]) * 2.0)
      if (!inp.walkSurface.isFootprintClear(checkSamples, sampleYr, maxDelta)) return false
    }
    return true
  }
  const putGround = (
    opts: Option[], life: Life, p: V2, y: number, r: number, s: number, key: string, footprint: V2,
    allow: Obstacle['kind'][] = [], maxSlope = 0.26, ignore?: (o: Obstacle) => boolean,
  ) => {
    const winFrom = Math.max(life.from, w0 - 1), winTo = Math.min(life.to, w1 + 1)
    if (winTo <= winFrom) return 0
    // First fast check on base requested footprint
    if (!clearUrban(p, footprint, r, life, allow, maxSlope, ignore)) return 0
    // Filter active options to those that satisfy both anti-duplication spacing AND their own true scaled GLB footprint!
    const filtered: Option[] = []
    let effCache: Map<number, boolean> | null = null
    for (const o of opts) {
      if (!o.id) { filtered.push(o); continue }
      const pk = PROP_KINDS[o.id]
      const oFrom = Math.max(o.from ?? -ALWAYS, pk?.from ?? -ALWAYS)
      const oTo = Math.min(o.to ?? ALWAYS, pk?.to ?? ALWAYS)
      if (oTo <= winFrom || oFrom >= winTo) continue
      if (sameKindNear(o.id, p, life)) continue
      const eff = footprintOf(o.id, s, footprint)
      if (eff[0] > footprint[0] + 0.1 || eff[1] > footprint[1] + 0.1) {
        const ck = Math.round(eff[0] * 4) * 1024 + Math.round(eff[1] * 4)
        let ok = effCache?.get(ck)
        if (ok === undefined) {
          ok = clearUrban(p, eff, r, life, allow, maxSlope, ignore)
          if (!effCache) effCache = new Map()
          effCache.set(ck, ok)
        }
        if (!ok) continue
      }
      filtered.push(o)
    }
    if (!filtered.length) return 0
    // If a raised walkable architectural terrace/plaza sits above bare terrain here, seat the prop cleanly on the
    // deck (never buried beneath a slab where WalkSurfaceBuilder.addProps would miss blocking the walkable surface!).
    let placeY = y
    if (inp.walkSurface) {
      const sampleYr = (winFrom + winTo) * 0.5
      const ws = inp.walkSurface.sample(p[0], p[1], sampleYr)
      if (ws.onStructure && ws.y > y + 0.18) {
        if (!ws.walkable) return 0
        placeY = ws.y + 0.02
      }
    }
    const before = out.length
    const n = put(filtered, life, p, placeY, r, s, key)
    if (n) {
      let maxR = radiusOf(footprint)
      for (let i = before; i < out.length; i++) {
        const knd = out[i].kind
        recordKind(knd, p, life)
        const kr = radiusOf(footprintOf(knd, s, footprint))
        if (kr > maxR) maxR = kr
      }
      urbanAdd(p, maxR, life)
    }
    return n
  }
  const romanCargo: Option[] = [
    { id: 'harbor-cargo-stack', from: -400, to: 700, w: 1.5 },
    { id: 'amphorae', from: -193, to: 476, w: 2.2 },
    { id: 'dolium-jars', from: -300, to: 550, w: 1.4 },
    { id: 'barrels', from: 100, to: 700, w: 0.9 },
    { id: 'jars', w: 1.2 },
    { id: 'sacks', w: 1.4 },
    { id: 'produce-baskets', w: 1.0 },
    { id: 'logs', w: 0.35 },
  ]
  const romanShopGoods: Option[] = [
    { id: 'produce-baskets', w: 1.8 },
    { id: 'amphorae', from: -193, to: 476, w: 1.4 },
    { id: 'goods-table', w: 1.4 },
    { id: 'dolium-jars', from: -300, to: 550, w: 1.0 },
    { id: 'jars', w: 1.3 },
    { id: 'sacks', w: 1.1 },
    { id: 'barrels', from: 100, to: 700, w: 0.6 },
  ]
  const romanGoodsForTrade = (trade?: string): Option[] => {
    if (trade === 'pistrinum' || trade === 'fornaio' || trade === 'horrearius') return [{ id: 'produce-baskets', w: 2.0 }, { id: 'sacks', w: 2.2 }, { id: 'goods-table', w: 1.5 }]
    if (trade === 'thermopolium' || trade === 'caupona' || trade === 'osteria') return [{ id: 'thermopolium-counter', w: 2.8 }, { id: 'dolium-jars', w: 1.5 }, { id: 'amphorae', from: -193, to: 476, w: 1.4 }]
    if (trade === 'vinarius' || trade === 'olearius' || trade === 'salinator' || trade === 'salumaio') return [{ id: 'dolium-jars', w: 2.4 }, { id: 'amphorae', from: -193, to: 476, w: 2.4 }, { id: 'barrels', from: 100, to: 700, w: 1.1 }, { id: 'sacks', w: 1.0 }]
    if (trade === 'faber' || trade === 'fabbro' || trade === 'aerarius' || trade === 'bronzista' || trade === 'plumbarius' || trade === 'lignarius' || trade === 'carpentarius' || trade === 'carpentiere' || trade === 'navicularius' || trade === 'barcaiolo' || trade === 'marmorarius' || trade === 'scalpellino') return [{ id: 'artisan-bench', w: 2.6 }, { id: 'logs', w: 1.8 }, { id: 'goods-table', w: 0.8 }]
    if (trade === 'figulus' || trade === 'vasaio' || trade === 'vitrarius' || trade === 'vetraio') return [{ id: 'dolium-jars', w: 2.0 }, { id: 'jars', w: 2.0 }, { id: 'amphorae', from: -193, to: 476, w: 1.4 }]
    if (trade === 'holitor' || trade === 'ortolano' || trade === 'piscarius' || trade === 'pescivendolo' || trade === 'lanius' || trade === 'macellaio') return [{ id: 'produce-baskets', w: 2.6 }, { id: 'goods-table', w: 2.0 }, { id: 'sacks', w: 0.8 }]
    if (trade === 'medicus' || trade === 'unguentarius' || trade === 'coronarius' || trade === 'pictor' || trade === 'pittore' || trade === 'speziale') return [{ id: 'produce-baskets', w: 2.0 }, { id: 'jars', w: 2.0 }, { id: 'flowers', w: 1.4 }, { id: 'goods-table', w: 1.6 }]
    if (trade === 'aurifex' || trade === 'orefice' || trade === 'argentarius' || trade === 'cambiavalute' || trade === 'scriba' || trade === 'notaio' || trade === 'librarius') return [{ id: 'goods-table', w: 2.4 }, { id: 'noticeboard-album', w: 1.2 }, { id: 'urn-olive', w: 1.0 }]
    if (trade === 'fullonica' || trade === 'tinctor' || trade === 'tintore' || trade === 'lintearius' || trade === 'drappiere' || trade === 'coriarius' || trade === 'conciatore' || trade === 'lanarius' || trade === 'tessitore' || trade === 'sutor' || trade === 'calzolaio') return [{ id: 'artisan-bench', w: 1.8 }, { id: 'produce-baskets', w: 1.8 }, { id: 'sacks', w: 1.4 }, { id: 'goods-table', w: 1.4 }]
    return romanShopGoods
  }
  // Compact 3.5-4.5m occupational/trade workshop ensembles placed in front of wider Roman trade frontages
  // (8.5m `market-pavilion` is reserved strictly for open plazas/markets so narrow streets stay clear!)
  const romanEnsembleForTrade = (trade?: string, use?: string): Option[] => {
    if (trade === 'pistrinum' || trade === 'fornaio') return [{ id: 'bakery-oven-stall', w: 3.5 }, { id: 'stall-linen', from: -600, to: 550, w: 1.0 }]
    if (trade === 'thermopolium' || trade === 'caupona' || trade === 'osteria') return [{ id: 'thermopolium-counter', w: 2.8 }, { id: 'bakery-oven-stall', w: 1.0 }]
    if (trade === 'marmorarius' || trade === 'scalpellino' || trade === 'pictor' || trade === 'pittore') return [{ id: 'sculptor-mason-yard', w: 3.6 }, { id: 'harbor-cargo-stack', w: 1.0 }]
    if (trade === 'faber' || trade === 'fabbro' || trade === 'aerarius' || trade === 'bronzista' || trade === 'plumbarius') return [{ id: 'smithy-forge-stall', w: 3.2 }, { id: 'sculptor-mason-yard', w: 1.4 }]
    if (trade === 'carpentarius' || trade === 'carpentiere' || trade === 'lignarius') return [{ id: 'smithy-forge-stall', w: 2.0 }, { id: 'harbor-cargo-stack', w: 1.6 }, { id: 'artisan-bench', w: 1.6 }]
    if (trade === 'navicularius' || trade === 'barcaiolo' || trade === 'horrearius') return [{ id: 'harbor-cargo-stack', w: 3.4 }, { id: 'dolium-jars', w: 1.4 }]
    if (trade === 'figulus' || trade === 'vasaio' || trade === 'vitrarius' || trade === 'vetraio') return [{ id: 'potter-kiln-stall', w: 3.5 }, { id: 'harbor-cargo-stack', w: 0.7 }]
    if (trade === 'medicus' || trade === 'unguentarius' || trade === 'coronarius' || trade === 'speziale' || trade === 'librarius' || trade === 'scriba' || trade === 'notaio') return [{ id: 'herbalist-apothecary-stall', w: 3.2 }, { id: 'stall-linen', from: -600, to: 550, w: 1.4 }]
    if (trade === 'aurifex' || trade === 'orefice' || trade === 'argentarius' || trade === 'cambiavalute') return [{ id: 'stall-linen', from: -600, to: 550, w: 2.4 }, { id: 'herbalist-apothecary-stall', w: 1.8 }]
    if (trade === 'holitor' || trade === 'ortolano' || trade === 'piscarius' || trade === 'pescivendolo' || trade === 'lanius' || trade === 'macellaio' || trade === 'salinator' || trade === 'salumaio') return [{ id: 'fishmonger-butcher-stall', w: 2.8 }, { id: 'herbalist-apothecary-stall', w: 1.6 }]
    if (trade === 'coriarius' || trade === 'conciatore' || trade === 'tinctor' || trade === 'tintore' || trade === 'fullonica' || trade === 'lanarius' || trade === 'tessitore' || trade === 'lintearius' || trade === 'drappiere' || trade === 'sutor' || trade === 'calzolaio') return [{ id: 'fullery-dye-vats', w: 3.0 }, { id: 'stall-linen', from: -600, to: 550, w: 1.2 }]
    if (trade === 'vinarius' || trade === 'olearius') return [{ id: 'thermopolium-counter', w: 2.0 }, { id: 'harbor-cargo-stack', w: 2.0 }]
    if (use === 'port') return [{ id: 'harbor-cargo-stack', w: 2.8 }, { id: 'sculptor-mason-yard', w: 1.4 }, { id: 'fishmonger-butcher-stall', w: 1.2 }]
    if (use === 'industrial') return [{ id: 'smithy-forge-stall', w: 2.0 }, { id: 'potter-kiln-stall', w: 2.0 }, { id: 'sculptor-mason-yard', w: 1.8 }, { id: 'fullery-dye-vats', w: 1.6 }]
    return [
      { id: 'bakery-oven-stall', w: 1.6 },
      { id: 'herbalist-apothecary-stall', w: 1.6 },
      { id: 'fishmonger-butcher-stall', w: 1.5 },
      { id: 'fullery-dye-vats', w: 1.1 },
      { id: 'stall-linen', from: -600, to: 550, w: 1.8 },
    ]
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
        ...(['italy', 'greece', 'anatolia', 'levant', 'egypt', 'iberia', 'france', 'england'].includes(region) ? [{ id: 'corbita', from: culture === 'roman' ? -200 : -650, to: 550 }] : []),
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
      // Never stage shipping piers, barges, or boats on shallow wetland marsh lagoons (Velabrum marsh, Forum marsh pools)!
      if (w.marsh) continue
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
    const hp = harborPlan(sq.L, sq.W, sq.jetty)
    const y = waterYAt(at(0, hp.edge + 10))
    if (y === null) continue
    const lc = at(0, -sq.W / 4), quay = ground.height(lc[0], lc[1])
    // ships berthed along the jetties, their bows to the open water; small boats at the steps. A harbour that lays
    // out its own quay (the Emporium: a river wall with steps and a low landing, no jetties) has its ships moored
    // alongside, beyond the landing in the river
    if (sq.quay) {
      for (let u = -sq.L / 2 + 20; u < sq.L / 2 - 20; u += hr.range(38, 52)) {
        if (!ships.length || !hr.chance(0.6)) continue
        const p = at(u, sq.W / 2 + 7 + hr.range(0, 2))
        if (waterYAt(p) === null || !free(p, 10)) continue
        take(p)
        boats += put(ships, sq.life, p, y, turn(along) + (hr() < 0.5 ? 0 : Math.PI) + hr.range(-0.06, 0.06), 1)
      }
      for (let u = -sq.L / 2 + 6; u < sq.L / 2 - 6; u += hr.range(9, 16)) {
        const p = at(u, sq.W / 2 + 2.6 + hr.range(0, 1.5))
        if (waterYAt(p) === null || !free(p, 6)) continue
        take(p)
        boats += put(small, sq.life, p, y, turn(along) + (hr() < 0.5 ? Math.PI : 0), 1)
      }
    }
    for (const u of sq.quay ? [] : hp.jetties) {
      for (const side of [-1, 1]) {
        if (!ships.length || !hr.chance(0.8)) continue
        const p = at(u + side * 9, hp.jettyMid + hr.range(-3, 3))
        if (!free(p, 10)) continue
        take(p)
        boats += put(ships, sq.life, p, y, turn(out) + (hr() < 0.5 ? 0 : Math.PI), 1)
      }
    }
    for (let u = -sq.L / 2 + 6; u < (sq.quay ? -Infinity : sq.L / 2 - 6); u += hr.range(9, 16)) {
      const p = at(u, hp.edge + 8 + hr.range(0, 3))
      if (!free(p, 6)) continue
      take(p)
      boats += put(small, sq.life, p, y, turn(along) + (hr() < 0.5 ? Math.PI : 0), 1)
    }
    // the cargoes on the quay and the cranes at its edge
    const cargo: Option[] = culture === 'roman' ? romanCargo
      : MEDITERRANEAN.includes(culture) ? [{ id: 'amphorae', w: 3 }, { id: 'jars', w: 1 }, { id: 'sacks' }] : [{ id: 'barrels' }, { id: 'crates' }, { id: 'sacks' }, { id: 'logs', w: 0.4 }]
    if (sq.quay) {
      // a harbour that lays out its own quay (Art DB): cluster cranes, unloading cargo mounds & carts organically
      // around active berths while staying strictly on the open quay deck (never behind the horrea front wall or on roofs)
      const deck = quay + sq.quay.top
      const vMin = sq.quay.yard + 0.8
      const vMax = sq.quay.edge - 3.0
      const sampleYr = Math.min(sq.life.to, w1) > Math.max(sq.life.from, w0)
        ? (Math.max(sq.life.from, w0) + Math.min(sq.life.to, w1)) * 0.5
        : Math.max(sq.life.from, w0)
      const quaySpotOk = (g: V2, pad = 0.72) => {
        if (ground.wet(g[0], g[1])) return false
        if (!inp.walkSurface) return true
        const ws = inp.walkSurface.sample(g[0], g[1], sampleYr)
        if (!ws.walkable || ws.blocked || Math.abs(ws.y - deck) > 1.35) return false
        return inp.walkSurface.isClearPoint(g[0], g[1], sampleYr, pad, 0.95) !== null
      }
      for (const u of sq.quay.cranes) {
        const g = at(u, sq.quay.edge - 2.6)
        take(g)
        put(craneOpts, sq.life, g, deck, turn(out) + hr.range(-0.18, 0.18), 1, `${inp.seed}|quay-crane|${sq.c.join(',')}|${u}`)
      }
      // Irregular working berth & central work-yard cargo clusters along the quay, densest near active cranes
      for (let u = -sq.L / 2 + 5; u < sq.L / 2 - 5; u += hr.range(4.4, 9.8)) {
        const nearCrane = sq.quay.cranes.some(cu => Math.abs(cu - u) < 18)
        const activity = nearCrane ? 0.90 : 0.64
        if (!hr.chance(activity)) continue
        const clusterN = nearCrane ? hr.int(3, 5) : hr.int(2, 4)
        const baseV = Math.max(vMin + 1.8, Math.min(vMax - 1.2, sq.quay.edge - hr.range(3.2, 13.5)))
        for (let k = 0; k < clusterN; k++) {
          const pv = Math.max(vMin, Math.min(vMax, baseV + hr.range(-2.6, 2.6)))
          const g = at(u + hr.range(-3.6, 3.6), pv)
          if (!free(g, 2.3) || !quaySpotOk(g, 0.68)) continue
          take(g)
          goods += put(
            cargo,
            sq.life,
            g,
            deck,
            turn(along) + hr.range(-0.65, 0.65),
            hr.range(0.90, 1.22),
            `${inp.seed}|quay-goods|${sq.c.join(',')}|${u.toFixed(1)}|${k}`,
          )
        }
        // Secondary stacked work-yard cargo pocket in the open work yard strictly in front of the horrea apron
        if (hr.chance(0.55) && vMax > vMin + 2.5) {
          const yardV = Math.max(vMin + 1.4, Math.min(vMax - 2.0, sq.quay.yard + hr.range(1.6, 6.2)))
          for (let k = 0; k < hr.int(2, 3); k++) {
            const pv = Math.max(vMin, Math.min(vMax, yardV + hr.range(-1.4, 2.0)))
            const g = at(u + hr.range(-3.2, 3.2), pv)
            if (!free(g, 2.6) || !quaySpotOk(g, 0.72)) continue
            take(g)
            goods += put(
              cargo,
              sq.life,
              g,
              deck,
              turn(along) + hr.range(-0.7, 0.7),
              hr.range(0.92, 1.20),
              `${inp.seed}|quay-yard-goods|${sq.c.join(',')}|${u.toFixed(1)}|${k}`,
            )
          }
        }
        if (culture === 'roman' && carts.n < LIMIT.traffic && hr.chance(nearCrane ? 0.36 : 0.18)) {
          const cartV = Math.max(vMin + 1.2, Math.min(vMax - 1.5, sq.quay.yard + hr.range(1.8, 5.0)))
          const cart = at(u + hr.range(-2.2, 2.2), cartV)
          if (free(cart, 4.2) && quaySpotOk(cart, 0.95)) {
            take(cart)
            const yardOpts: Option[] = hr.chance(0.36)
              ? [{ id: 'sculptor-mason-yard', w: 1.8 }, { id: 'harbor-cargo-stack', w: 2.6 }, { id: 'legionary-watchpost', w: 0.9 }]
              : [{ id: 'handcart', from: -500, to: 500, w: 2 }, { id: 'ox-cart', from: -600, to: 600, w: 1.4 }, { id: 'covered-wagon', from: -500, to: 1900, w: 0.9 }]
            carts.n += put(
              yardOpts,
              sq.life,
              cart,
              deck,
              turn(along) + hr.range(-0.22, 0.22),
              1,
              `${inp.seed}|quay-cart|${sq.c.join(',')}|${u.toFixed(1)}`,
            )
          }
        }
      }
      continue
    }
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
      { id: 'handcart', from: culture === 'roman' ? -500 : -800, w: culture === 'roman' ? 2.4 : 1, to: culture === 'roman' ? 550 : 1910 },
      ...(culture === 'roman' ? [{ id: 'roman-litter', from: -300, to: 550, w: major ? 1.5 : 0.45 }] : []),
      { id: 'handcart', w: 0.25, from: 1910, to: 1950 },
      { id: 'ox-cart', from: culture === 'roman' ? -600 : -ALWAYS, w: culture === 'roman' ? (major ? 0.65 : 0.3) : (west ? 0.4 : 1.2), to: culture === 'roman' ? 550 : 1900 },
      { id: 'horse-cart', w: west ? 1.2 : 0.4, to: romanTrafficLaw ? -45 : 1910 },
      // the horse gave way to the motor in the 1910s and 20s (New York's last horse-drawn streetcar ran in 1917)
      { id: 'horse-cart', w: 0.3, from: 1910, to: 1935 },
      ...(west ? [{ id: 'coach', from: region === 'england' ? 1625 : region === 'france' ? 1640 : 1700, w: major ? 0.9 : 0.3 }] : []),
    ] : []),
    ...beast,
    // between them, most of the street is empty until the motor car fills it
    { id: null, w: culture === 'roman' ? 4.5 : 16, to: 1910 },
    { id: 'car-1920', from: north ? 1908 : 1920, w: 3 },
    { id: null, w: 3.5, from: 1910, to: 1950 },
    { id: 'car-1960', w: 4 },
    { id: 'car', w: 5 },
    ...(region === 'england' && major ? [{ id: 'bus-double', w: 0.8 }] : []),
    { id: null, w: 3, from: 1950 },
  ]
  // the water: Rome's street fountains (lacus) at the crossings, 591 in Frontinus' account of 97 CE and 1,352 in the
  // fourth-century regionary catalogs; the parish pumps of London, Paris and New York; the wells of the rest
  const water: Option[] = culture === 'roman' ? [{ id: 'well', to: -312 }, { id: 'fountain', from: -312, to: 537 }, { id: 'well', from: 537 }]
    : culture === 'byzantine' ? [{ id: 'fountain' }]
    : culture === 'ottoman' || culture === 'islamic' ? [{ id: 'fountain' }]
      : region === 'france' ? [{ id: 'well', to: 1860 }, { id: 'fountain', from: 1600, w: 0.6 }]
      : north ? [{ id: 'well', to: 1650 }, { id: 'pump' }]
        : chinese ? [{ id: 'well' }, { id: 'shrine-cn', w: 0.6 }]
        : AMERICAN_NATIVE.includes(culture) ? []
          : [{ id: 'well' }]
  const classicalLampOpts: Option[] = [
    { id: 'roman-lamp-post', from: -400, to: 800, w: 3.0 },
    { id: 'brazier-tripod', from: -650, to: 650, w: 1.0 },
  ]
  const romanStreetFurn: Option[] = [
    { id: 'bench', w: 1.8 },
    { id: 'urn-olive', w: 1.6 },
    { id: 'bollard-cippus', w: 1.5 },
    { id: 'planter', w: 1.5 },
    { id: 'noticeboard-album', w: 0.35 },
  ]
  const classicalCity = culture === 'roman' || culture === 'byzantine' || culture === 'greek'
  const ordered = [...inp.streets].sort((a, b) => Math.hypot(...a.pts[0]) - Math.hypot(...b.pts[0]))
  for (const s of ordered) {
    if (s.width < 3.5 || !s.pts.length) continue
    const skey = `${inp.seed}|${s.id}`
    // lamps & street braziers along avenues (gentle organic curb variation, never blocking narrow lanes)
    if (lamps.n < LIMIT.lamps && (w1 > 1660 || classicalCity) && s.width >= 4.2) {
      const step = classicalCity ? (s.major ? 30 : 42) : (s.major ? 32 : 48)
      for (const [i, r] of resample(s.pts, step).entries()) {
        if (!near(r.p) || lamps.n >= LIMIT.lamps) continue
        if (!s.major && !rng.chance(0.76)) continue
        const side = (i + (rng.chance(0.22) ? 1 : 0)) % 2 ? 1 : -1
        const n: V2 = [-r.dir[1] * side, r.dir[0] * side]
        const alongShift = rng.range(-3.2, 3.2)
        const off = s.width / 2 - 0.52
        const p: V2 = [r.p[0] + r.dir[0] * alongShift + n[0] * off, r.p[1] + r.dir[1] * alongShift + n[1] * off]
        if (classicalCity && w1 <= 1660) {
          lamps.n += putGround(classicalLampOpts, s.life, p, ground.height(p[0], p[1]) + 0.14, turn([-n[0], -n[1]]) + rng.range(-0.14, 0.14), 1, `${skey}|rl${i}`, [1.2, 1.2], ['street'], 0.28)
        } else {
          lamps.n += put(lampOpts, s.life, p, ground.height(p[0], p[1]) + 0.18, turn(n), 1, `${skey}|l${i}`)
        }
      }
    }
    // Roman avenue benches, olive urns & kerbside clusters along wider streets (organic irregular pockets, never metronomic alternation)
    if (classicalCity && furn.n < LIMIT.furniture && s.width >= 5.2) {
      const fstep = s.major ? 26 : 34
      for (const [i, r] of resample(s.pts, fstep).entries()) {
        if (!near(r.p) || furn.n >= LIMIT.furniture) continue
        if (!rng.chance(s.major ? 0.58 : 0.40)) continue
        const side = rng.chance(0.5) ? -1 : 1
        const n: V2 = [-r.dir[1] * side, r.dir[0] * side]
        const alongShift = rng.range(-6.2, 6.2)
        const off = s.width / 2 - 0.72
        const p: V2 = [r.p[0] + r.dir[0] * alongShift + n[0] * off, r.p[1] + r.dir[1] * alongShift + n[1] * off]
        const baseRot = turn(r.dir) + (side > 0 ? Math.PI : 0) + rng.range(-0.14, 0.14)
        const placed = putGround(romanStreetFurn, s.life, p, ground.height(p[0], p[1]) + 0.12, baseRot, rng.range(0.90, 1.04), `${skey}|sf${i}`, [1.6, 1.2], ['street'], 0.28)
        furn.n += placed
        // Occasionally pair a small kerbside urn or planter right next to a bench for a lived-in pocket
        if (placed && rng.chance(0.38)) {
          const pairDir = rng.chance(0.5) ? 1 : -1
          const pairOff = rng.range(1.7, 2.5)
          const p2: V2 = [p[0] + r.dir[0] * pairDir * pairOff, p[1] + r.dir[1] * pairDir * pairOff]
          furn.n += putGround([{ id: 'urn-olive', w: 2.0 }, { id: 'planter', w: 1.8 }, { id: 'amphorae', from: -193, to: 476, w: 1.4 }, { id: 'brazier-tripod', w: 1.2 }],
            s.life, p2, ground.height(p2[0], p2[1]) + 0.10, baseRot + rng.range(-0.35, 0.35), rng.range(0.88, 1.02), `${skey}|sfp${i}`, [1.2, 1.1], ['street'], 0.28)
        }
      }
    }
    // Overhead Roman laurel festival garland arches on avenues, and swaying laundry lines across narrow alleys (Roman & Medieval!)
    if ((classicalCity || culture === 'medieval') && lamps.n < LIMIT.lamps && s.width >= 3.8 && s.width <= 12.0) {
      const narrowAlley = !s.major && s.width <= 6.8
      if (culture === 'medieval' && !narrowAlley) {
        // Medieval Rome keeps narrow alley laundry lines without classical laurel festival arches
      } else {
        const gstep = s.major ? 32 : narrowAlley ? 34 : 46
        for (const [i, r] of resample(s.pts, gstep).entries()) {
          if (i === 0 || !near(r.p, 0.98) || lamps.n >= LIMIT.lamps) continue
          if (!rng.chance(s.major ? 0.65 : narrowAlley ? 0.40 : 0.36)) continue
          const useLaundry = culture === 'medieval' || (narrowAlley && rng.chance(0.68))
          const spanScale = useLaundry
            ? Math.max(0.84, Math.min(1.22, (s.width - 0.55) / 4.54))
            : Math.max(0.86, Math.min(1.38, (s.width - 0.45) / 7.10))
          const halfSpan = useLaundry ? 2.18 * spanScale : 3.55 * spanScale
          if (halfSpan * 2 > s.width - 0.30) continue
          // Orient local +X perpendicular to street direction so both poles sit cleanly inside curb edges
          const acrossS: V2 = [-r.dir[1], r.dir[0]]
          const postL: V2 = [r.p[0] - acrossS[0] * halfSpan, r.p[1] - acrossS[1] * halfSpan]
          const postR: V2 = [r.p[0] + acrossS[0] * halfSpan, r.p[1] + acrossS[1] * halfSpan]
          if (ground.wet(r.p[0], r.p[1]) || ground.slope(r.p[0], r.p[1]) > 0.24) continue
          const hL = ground.height(postL[0], postL[1]), hR = ground.height(postR[0], postR[1])
          if (Math.abs(hL - hR) > 0.35) continue
          if (inp.lotBlocks?.([postL, postR, r.p], s.life)) continue
          const hits = inp.obstacles.covering([postL, postR], o => o.kind === 'street' || o.kind === 'green')
          if (hits.some(o => o.life.to > s.life.from && o.life.begun < s.life.to)) continue
          const gKind = useLaundry ? 'laundry-alley-line' : 'street-garland'
          if (urbanOverlaps(r.p, 1.8, s.life) || sameKindNear(gKind, r.p, s.life)) continue
          const nPlaced = put([{ id: gKind }], s.life, r.p, Math.min(hL, hR) + 0.04, turn(acrossS), spanScale, `${skey}|sg${i}`)
          if (nPlaced) {
            lamps.n += nPlaced
            urbanAdd(r.p, 1.8, s.life)
            recordKind(gKind, r.p, s.life)
          }
        }
      }
    }
    // the traffic: standing at the side (grounded & collision-checked in Roman AND Medieval eras!)
    if (carts.n < LIMIT.traffic && s.width >= 4.5) {
      const step = s.major ? 14 : 18
      for (const [i, r] of resample(s.pts, step).entries()) {
        if (!near(r.p, 1.1) || carts.n >= LIMIT.traffic) continue
        for (const side of [1, -1]) {
          const n: V2 = [-r.dir[1] * side, r.dir[0] * side]
          const off = s.width >= 10 ? s.width / 2 - 2.2 : s.width / 2 - 1.35
          const p: V2 = [r.p[0] + n[0] * off + r.dir[0] * rng.range(-2, 2), r.p[1] + n[1] * off + r.dir[1] * rng.range(-2, 2)]
          // on the right-hand side, facing the way it goes (left in England)
          const facing = region === 'england' ? side : -side
          const d: V2 = facing > 0 ? r.dir : [-r.dir[0], -r.dir[1]]
          const yaw = turn(d) + rng.range(-0.04, 0.04)
          carts.n += culture === 'roman' || culture === 'medieval'
            ? putGround(traffic(s.major), s.life, p, ground.height(p[0], p[1]) + 0.14, yaw, 1, `${skey}|t${i}${side}`, [3.2, 1.7], ['street'], 0.22)
            : put(traffic(s.major), s.life, p, ground.height(p[0], p[1]) + 0.18, yaw, 1, `${skey}|t${i}${side}`)
        }
      }
    }
    // the water at every few crossings (+ well-spaced companion watering trough!)
    if (water.length && furn.n < LIMIT.furniture && s.width >= 4.5) {
      const every = culture === 'roman' ? 56 : culture === 'medieval' ? 140 : 230
      for (const [i, r] of resample(s.pts, every).entries()) {
        if (i === 0 || !near(r.p)) continue
        if (!rng.chance(culture === 'roman' ? 0.80 : culture === 'medieval' ? 0.48 : 0.35)) continue
        const side = rng() < 0.5 ? 1 : -1
        const n: V2 = [-r.dir[1] * side, r.dir[0] * side]
        const p: V2 = [r.p[0] + n[0] * (s.width / 2 - 1.35), r.p[1] + n[1] * (s.width / 2 - 1.35)]
        const rot = culture === 'roman' ? frontTurn([-n[0], -n[1]]) : turn(r.dir)
        const placed = culture === 'roman' || culture === 'medieval'
          ? putGround(water, s.life, p, ground.height(p[0], p[1]) + 0.10, rot, 0.96, `${skey}|w${i}`, [2.8, 2.5], ['street'], 0.22)
          : put(water, s.life, p, ground.height(p[0], p[1]) + 0.18, rot, 1, `${skey}|w${i}`)
        furn.n += placed
        if (placed && culture === 'roman' && rng.chance(0.45)) {
          // 3.6m separation clears both 3.1m lacus fountain and 2.7m stone trough with zero overlap!
          const tp: V2 = [p[0] + r.dir[0] * 3.6, p[1] + r.dir[1] * 3.6]
          furn.n += putGround([{ id: 'trough', w: 1.4 }, { id: 'moss-cushion', w: 1.6 }], s.life, tp, ground.height(tp[0], tp[1]) + 0.06, turn(r.dir), 0.92, `${skey}|wt${i}`, [2.6, 1.2], ['street'], 0.24)
        }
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
      if (!sr.chance(0.32)) continue
      const side = sr() < 0.5 ? 1 : -1
      const n: V2 = [-crossing.dir[1] * side, crossing.dir[0] * side]
      // Vigiles/legionary posts only on rare major arterial checkpoints (not every neighborhood corner!)
      const isVigiles = sr.chance(0.06)
      const p: V2 = [crossing.p[0] + n[0] * (crossing.width / 2 + (isVigiles ? 1.5 : 0.45)), crossing.p[1] + n[1] * (crossing.width / 2 + (isVigiles ? 1.5 : 0.45))]
      const placed = isVigiles
        ? putGround([{ id: 'legionary-watchpost', from: -100, to: 410 }], crossing.life, p, ground.height(p[0], p[1]) + 0.08,
            frontTurn([-n[0], -n[1]]), 0.96, `${inp.seed}|vigiles${i}`, [4.2, 2.4], ['street'], 0.24)
        : putGround([{ id: 'shrine-compitum' }], crossing.life, p, ground.height(p[0], p[1]) + 0.08,
            frontTurn([-n[0], -n[1]]), 1, `${inp.seed}|compitum${i}`, [2.4, 2.2], ['street'], 0.24)
      furn.n += placed
      if (placed && sr.chance(0.55)) {
        const bp: V2 = [p[0] + crossing.dir[0] * (isVigiles ? 3.8 : 2.8), p[1] + crossing.dir[1] * (isVigiles ? 3.8 : 2.8)]
        furn.n += putGround([{ id: 'brazier-tripod', w: 1.5 }, { id: 'urn-olive', w: 1.4 }, { id: 'fountain', from: -312, to: 537, w: 0.9 }], crossing.life, bp, ground.height(bp[0], bp[1]) + 0.08,
          frontTurn([-n[0], -n[1]]), 0.92, `${inp.seed}|comp-extra${i}`, [1.6, 1.6], ['street'], 0.26)
      }
    }
  }

  // --- the shops' doors and the quays: dense Roman shop awnings, thermopolia, produce baskets, dolia & residential life --
  const romanSecondaryGoods: Option[] = [
    { id: 'produce-baskets', w: 1.8 },
    { id: 'amphorae', from: -193, to: 476, w: 1.6 },
    { id: 'jars', w: 1.4 },
    { id: 'sacks', w: 1.2 },
    { id: 'planter', w: 1.1 },
    { id: 'bench', w: 0.9 },
  ]
  const romanDomusFront: Option[] = [
    { id: 'planter', w: 2.0 },
    { id: 'urn-olive', w: 1.5 },
    { id: 'flowers', w: 1.6 },
    { id: 'flower-bed-stone', w: 1.1 },
    { id: 'bench', w: 1.4 },
    { id: 'jars', w: 1.4 },
    { id: 'pigeon-flock', w: 0.55 },
  ]
  for (const [i, l] of inp.lots.entries()) {
    if (goods >= LIMIT.goods || !l.front || !near(l.c, 1.15)) continue
    const lc = inp.lotCulture(i), use = inp.lotUse(i)
    const lr = makeRng(hashString(`${inp.seed}|lot${i}`))
    const along: V2 = [Math.cos(l.rot), Math.sin(l.rot)]
    const at = (u: number, v: number): V2 => [l.c[0] + along[0] * u + l.front![0] * v, l.c[1] + along[1] * u + l.front![1] * v]
    const ancient = MEDITERRANEAN.includes(lc) || lc === 'east_asian' || lc === 'indian' || AMERICAN_NATIVE.includes(lc) || lc === 'greek'
    const frontYaw = frontTurn(l.front)
    if (l.trade && !l.works) {
      if (!lr.chance(lc === 'roman' ? (use === 'market' || use === 'commercial' ? 0.98 : 0.92) : use === 'market' || use === 'commercial' ? 0.75 : 0.5)) continue
      const opts: Option[] = lc === 'roman' ? romanGoodsForTrade(l.trade)
        : ancient ? [{ id: 'jars', w: 2 }, { id: 'sacks' }, { id: 'goods-table', w: 1.2 }, { id: 'amphorae', w: ['greek', 'byzantine'].includes(lc) ? 0.8 : 0 }]
        : [{ id: 'barrels' }, { id: 'sacks' }, { id: 'crates' }, { id: 'goods-table', w: 0.6, to: 1900 }]
      const u = lr.range(-Math.max(0, l.w / 2 - 1.4), Math.max(0, l.w / 2 - 1.4))
      // Projecting striped linen shopfront awning (velum) overhanging the Roman shop doorway (facing OUTWARD via yaw: PI!)
      if (lc === 'roman' && l.w >= 4.0 && lr.chance(0.68)) {
        const ap = at(u * 0.35, l.d / 2 + 1.15)
        if (!ground.wet(ap[0], ap[1]) && ground.slope(ap[0], ap[1]) < 0.32 && !inp.lotBlocks?.([ap], l.life)) {
          const hits = inp.obstacles.covering([ap], o => o.kind === 'street' || o.kind === 'building')
          if (!hits.some(o => o.life.to > l.life.from && o.life.begun < l.life.to)) {
            goods += put([{ id: 'shop-awning' }], l.life, ap, ground.height(ap[0], ap[1]) + 0.08, frontYaw, lr.range(0.92, 1.04), `${inp.seed}|awn${i}`)
          }
        }
      }
      const p = at(u, l.d / 2 + 1.35)
      // Orient counters & displays consistently outward from the shopfront (fixes 51.8% backwards thermopolium counters!)
      const r = lc === 'roman' ? frontYaw : turn(along) + (lr() < 0.5 ? 0 : Math.PI)
      // On wider Roman trade frontages with clearance, stage trade-authentic workshops!
      let placedEnsemble = 0
      if (lc === 'roman' && l.w >= 5.4 && lr.chance(0.40)) {
        const ep = at(u * 0.4, l.d / 2 + 2.45)
        placedEnsemble = putGround(romanEnsembleForTrade(l.trade, use), l.life, ep, ground.height(ep[0], ep[1]) + 0.08,
          frontYaw, lr.range(0.88, 1.00), `${inp.seed}|ens${i}`, [3.6, 2.5], ['street'], 0.28)
        goods += placedEnsemble
      }
      if (!placedEnsemble) {
        goods += lc === 'roman' || lc === 'medieval'
          ? putGround(opts, l.life, p, ground.height(p[0], p[1]) + 0.10, r, lr.range(0.90, 1.04), `${inp.seed}|g${i}`, [1.9, 1.35], ['street'], 0.30)
          : put(opts, l.life, p, ground.height(p[0], p[1]) + 0.18, r, 1, `${inp.seed}|g${i}`)
      }
      // Secondary companion vignette at the opposite end of wider Roman shopfronts
      if (lc === 'roman' && l.w >= 4.8 && goods < LIMIT.goods && lr.chance(0.75)) {
        const u2 = u > 0 ? -Math.min(l.w / 2 - 1.1, 2.3) : Math.min(l.w / 2 - 1.1, 2.3)
        const p2 = at(u2, l.d / 2 + 1.25)
        goods += putGround(romanSecondaryGoods, l.life, p2, ground.height(p2[0], p2[1]) + 0.08, frontYaw, lr.range(0.86, 1.02), `${inp.seed}|g2_${i}`, [1.6, 1.2], ['street'], 0.30)
      }
    } else if (l.works || use === 'port' || use === 'industrial') {
      if (!lr.chance(lc === 'roman' ? 0.94 : 0.45)) continue
      const opts: Option[] = lc === 'roman' ? romanGoodsForTrade(l.trade)
        : ancient ? [{ id: 'jars' }, { id: 'sacks' }, { id: 'logs', w: 0.5 }] : [{ id: 'barrels' }, { id: 'crates', w: 1.5 }, { id: 'sacks' }, { id: 'logs', w: 0.5 }]
      const u = lr.range(-Math.max(0, l.w / 2 - 1.4), Math.max(0, l.w / 2 - 1.4))
      let placedWorkEns = 0
      if (lc === 'roman' && l.w >= 5.0 && lr.chance(0.54)) {
        const ep = at(u * 0.4, l.d / 2 + 2.55)
        placedWorkEns = putGround(romanEnsembleForTrade(l.trade, use), l.life, ep, ground.height(ep[0], ep[1]) + 0.08,
          frontYaw, lr.range(0.90, 1.02), `${inp.seed}|wens${i}`, [3.8, 2.6], ['street'], 0.28)
        goods += placedWorkEns
      }
      if (!placedWorkEns) {
        const p = at(u, l.d / 2 + 1.4)
        goods += lc === 'roman' || lc === 'medieval'
          ? putGround(opts, l.life, p, ground.height(p[0], p[1]) + 0.10, turn(along), 1, `${inp.seed}|g${i}`, [1.9, 1.4], ['street'], 0.30)
          : put(opts, l.life, p, ground.height(p[0], p[1]) + 0.18, turn(along), 1, `${inp.seed}|g${i}`)
      }
      if (lc === 'roman' && carts.n < LIMIT.traffic && lr.chance(l.works ? 0.58 : 0.42)) {
        const cart = at(u, l.d / 2 + 3.8)
        carts.n += putGround([{ id: 'handcart', from: -500, to: 500, w: 2.2 }, { id: 'ox-cart', from: -600, to: 600 }], l.life,
          cart, ground.height(cart[0], cart[1]) + 0.10, turn(l.front!), 1, `${inp.seed}|work-cart${i}`, [2.9, 1.65], ['street'], 0.24)
      }
    } else {
      // the household's things by the door (Iron Age huts get jars/logs/sacks — zero classical marble planters/benches!)
      const southern = MEDITERRANEAN.includes(lc) || lc === 'east_asian' || lc === 'indian' || AMERICAN_NATIVE.includes(lc)
      if (lc === 'prehistoric') {
        if (!lr.chance(0.32)) continue
        const p = at(lr.range(-l.w / 2 + 0.8, l.w / 2 - 0.8), l.d / 2 + 1.0)
        goods += putGround([{ id: 'jars', w: 2.0 }, { id: 'logs', w: 1.6 }, { id: 'sacks', w: 1.0 }], l.life, p, ground.height(p[0], p[1]) + 0.08, turn(along), 0.78, `${inp.seed}|preh${i}`, [1.5, 1.2], ['street'], 0.30)
      } else if (lc === 'roman') {
        if (!lr.chance(0.84)) continue
        const u = lr.range(-Math.max(0, l.w / 2 - 1.1), Math.max(0, l.w / 2 - 1.1))
        const p = at(u, l.d / 2 + 1.20)
        const opts = l.w >= 11 && lr.chance(0.20) ? [{ id: 'roman-litter' }] : romanDomusFront
        goods += putGround(opts, l.life, p, ground.height(p[0], p[1]) + 0.08, frontYaw, lr.range(0.88, 1.04), `${inp.seed}|dom${i}`, [1.7, 1.2], ['street'], 0.30)
        if (l.w >= 6 && goods < LIMIT.goods && lr.chance(0.54)) {
          const p2 = at(-u * 0.85, l.d / 2 + 1.15)
          goods += putGround([{ id: 'planter', w: 2 }, { id: 'flowers', w: 1.8 }, { id: 'jars', w: 1.4 }, { id: 'bench', w: 1.2 }], l.life, p2, ground.height(p2[0], p2[1]) + 0.08, frontYaw, lr.range(0.85, 1.02), `${inp.seed}|dom2_${i}`, [1.4, 1.1], ['street'], 0.30)
        }
      } else {
        const r0 = lr()
        const opts: Option[] | null = r0 < (southern ? 0.32 : 0.24) ? (southern ? [{ id: 'jars' }] : [{ id: 'barrels', from: 100 }, { id: 'sacks', w: 0.7 }, { id: 'bench', w: 0.6 }])
          : r0 < (lc === 'modern' ? 0.36 : 0.5) ? [{ id: 'planter' }, { id: 'flowers', w: 0.5 }] : null
        if (!opts) continue
        const p = at(lr.range(-l.w / 2 + 0.8, l.w / 2 - 0.8), l.d / 2 + 1.15)
        goods += lc === 'medieval'
          ? putGround(opts, l.life, p, ground.height(p[0], p[1]) + 0.08, turn(along), 0.90, `${inp.seed}|g${i}`, [1.6, 1.2], ['street'], 0.30)
          : put(opts, l.life, p, ground.height(p[0], p[1]) + 0.18, turn(along), southern && opts[0].id === 'jars' ? 0.75 : 0.9, `${inp.seed}|g${i}`)
      }
    }
  }

  // --- squares: market stalls in the open, a fountain or a well -------------------------------------------------------
  let stalls = 0
  for (const sq of inp.squares) {
    if (stalls >= LIMIT.stalls) break
    if (!['plaza', 'forum', 'agora', 'market'].includes(sq.type)) continue
    // stalls where there was a market: a market hall or commercial square, never carpeting imperial marble fora
    // (Trajan, Augustus, Caesar, Nerva, Peace) or temple sanctuaries
    const name = sq.name ?? ''
    if (/temple|mount|sanctuar|precinct|church|cathedral|mosque|xystus|tomb|altar/i.test(name)) continue
    const imperialForum = /forum of (trajan|augustus|caesar|nerva|peace|transitorium|julius|vespasian)|forum (julium|august|transitorium|pacis|traiani)/i.test(name)
    if (imperialForum) continue
    const marketish = sq.type === 'market' || sq.type === 'forum' || sq.type === 'agora' || /circus flaminius/i.test(name)
      || /market|march[eé]|halle|gr[eè]ve|covent|smithfield|cheap|bazaar|[cç]ar[sş][iı]|fair|stalls|emporium|boarium|holitorium|macellum|rialto|campo/i.test(name)
    if (!marketish) continue
    const qr = makeRng(hashString(`${inp.seed}|sq|${sq.c.join(',')}`))
    const sqCulture = sq.culture ?? culture
    const roman = sqCulture === 'roman'
    // The Forum Romanum was a market only while its tabernae sold food: the Macellum took the provisions trade in
    // 179 BC and Caesar's rebuilding (46 BC) left a ceremonial square of honorary monuments. No stalls on it after.
    const stallLife: Life = sq.id === 'a-forum-square' ? { ...sq.life, to: Math.min(sq.life.to, -46) } : sq.life
    if (stallLife.to <= stallLife.from) continue
    const striped = !MEDITERRANEAN.includes(sqCulture) && !AMERICAN_NATIVE.includes(sqCulture) && sqCulture !== 'east_asian' && sqCulture !== 'indian'
    const hall = sq.type === 'market'
    const namedMarket = /market|emporium|boarium|holitorium|macellum|circus flaminius/i.test(name)
    const opts: Option[] = hall
      ? (roman
          ? [{ id: 'fishmonger-butcher-stall', w: 1.9 }, { id: 'herbalist-apothecary-stall', w: 1.8 }, { id: 'bakery-oven-stall', w: 1.5 }, { id: 'stall-linen', from: -600, to: 700, w: 1.8 }, { id: 'produce-baskets', w: 1.6 }, { id: 'goods-table', w: 1.4 }, { id: 'dolium-jars', w: 1.0 }, { id: 'amphorae', w: 1.1 }]
          : striped ? [{ id: 'barrels' }, { id: 'sacks' }, { id: 'crates' }] : [{ id: 'jars' }, { id: 'sacks' }, { id: 'goods-table', w: 0.5 }])
      : striped ? [{ id: 'stall-red' }, { id: 'stall-blue' }, { id: 'stall-yellow' }, { id: 'stall-linen', w: 0.5 }]
        : roman ? (namedMarket
          ? [{ id: 'stall-linen', from: -600, to: 700, w: 2.2 }, { id: 'fishmonger-butcher-stall', w: 1.8 }, { id: 'herbalist-apothecary-stall', w: 1.6 }, { id: 'bakery-oven-stall', w: 1.3 }, { id: 'thermopolium-counter', w: 1.0 }, { id: 'produce-baskets', w: 1.4 }, { id: 'goods-table', w: 1.2 }, { id: 'amphorae', w: 0.8 }]
          : [{ id: 'goods-table', w: 1.5 }, { id: 'stall-linen', from: -600, to: 700, w: 1.0 }, { id: 'herbalist-apothecary-stall', w: 0.8 }, { id: 'produce-baskets', w: 1.0 }])
        : [{ id: 'stall-linen', w: 2 }, { id: 'goods-table' }, { id: 'jars', w: 0.6 }]
    const along: V2 = [Math.cos(sq.rot), Math.sin(sq.rot)], across: V2 = [-along[1], along[0]]
    const inset = sq.type === 'forum' ? 10 : sq.type === 'market' ? 6 : 6
    if (sq.L < inset * 2 + 6 || sq.W < inset * 2 + 4) continue
    const covent = /covent|halles|smithfield/i.test(name)
    const rowGap = covent ? 6.2 : roman ? (namedMarket ? 8.0 : 9.5) : 7.5
    const colGap = covent ? 4.4 : roman ? (namedMarket ? 6.5 : 8.0) : 5
    const share = hall ? 0.28 : covent ? 0.68 : roman ? (namedMarket ? 0.56 : sq.type === 'forum' ? 0.16 : sq.type === 'agora' ? 0.34 : 0.38)
      : sq.type === 'forum' ? 0.22 : sq.type === 'agora' ? 0.3 : 0.5
    const ownIgnore = (o: Obstacle) => o.kind === 'landmark' && !!sq.id && o.id === sq.id
    const mSlabY = (q: V2) => sq.slabTop !== undefined ? Math.max(ground.height(q[0], q[1]) + 0.10, sq.slabTop + 0.02) : ground.height(q[0], q[1]) + 0.18
    // Organic clustered market pockets instead of a rigid Cartesian row/column grid:
    // pockets of 1-3 complementary stalls angled naturally around open walking lanes!
    const usableL = Math.max(4, sq.L - inset * 2)
    const usableW = Math.max(4, sq.W - inset * 2)
    const targetPockets = Math.max(2, Math.min(24, Math.round((usableL * usableW) / (rowGap * colGap * 2.9) * Math.max(0.35, share * 1.45))))
    const placedCenters: V2[] = []
    for (let pk = 0; pk < targetPockets * 3 && placedCenters.length < targetPockets && stalls < LIMIT.stalls; pk++) {
      const u = qr.range(-usableL * 0.48, usableL * 0.48)
      const v = qr.range(-usableW * 0.48, usableW * 0.48)
      // Keep the central ceremonial square & monument sightlines open
      const openU = sq.type === 'forum' && !namedMarket ? sq.L * 0.30 : sq.L * 0.16
      const openV = sq.type === 'forum' && !namedMarket ? sq.W * 0.30 : sq.W * 0.18
      if (Math.abs(u) < openU && Math.abs(v) < openV) continue
      const cPt: V2 = [sq.c[0] + along[0] * u + across[0] * v, sq.c[1] + along[1] * u + across[1] * v]
      const minPocketSep = namedMarket ? 10.5 : 13.5
      if (placedCenters.some(q => dist(q, cPt) < minPocketSep)) continue
      placedCenters.push(cPt)

      const pocketSize = qr.chance(0.32) ? 1 : qr.chance(0.68) ? 2 : 3
      const baseYaw = turn(along) + (qr() < 0.5 ? 0 : Math.PI) + qr.range(-0.34, 0.34)
      for (let m = 0; m < pocketSize && stalls < LIMIT.stalls; m++) {
        let p: V2 = cPt
        let rot = baseYaw
        if (m > 0) {
          // Tuck 2nd/3rd stalls into an organic L-corner or gentle curve around the pocket focal point
          const ang = baseYaw + (m === 1 ? qr.range(0.55, 1.45) : qr.range(-1.55, -0.65)) * (qr.chance(0.5) ? 1 : -1)
          const rOff = qr.range(4.2, 6.4)
          p = [cPt[0] + Math.cos(ang) * rOff, cPt[1] + Math.sin(ang) * rOff]
          rot = baseYaw + qr.range(-0.55, 0.55)
        }
        const key = `${inp.seed}|st|${sq.id ?? sq.c.join(',')}|${pk}|${m}`
        const n = roman
          ? putGround(opts, stallLife, p, mSlabY(p), rot, qr.range(0.94, 1.06), key, [3.2, 2.2], ['street'], 0.22, ownIgnore)
          : put(opts, stallLife, p, ground.height(p[0], p[1]) + 0.36, rot, 1, key)
        stalls += n
        if (roman && n && goods < LIMIT.goods && qr.chance(0.58)) {
          const gAng = rot + qr.pick([0.75, -0.82, 1.45, -1.52]) + qr.range(-0.3, 0.3)
          const gDist = qr.range(2.2, 3.2)
          const g: V2 = [p[0] + Math.cos(gAng) * gDist, p[1] + Math.sin(gAng) * gDist]
          goods += putGround(romanShopGoods, stallLife, g, mSlabY(g), rot + qr.range(-0.5, 0.5), qr.range(0.86, 1.0),
            `${key}|goods`, [1.6, 1.3], ['street'], 0.22, ownIgnore)
        }
      }
    }
  }

  // --- statues, exedrae, braziers, urns, banners & noticeboards in fora and squares ----------------------------------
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
    const ownIgnore = (o: Obstacle) => o.kind === 'landmark' && !!sq.id && o.id === sq.id
    if (classical) {
      // Exact meshed paving slab top Y (eliminates any sinking when neighboring hills/monuments flatten terrain later!)
      const slabBase = sq.slabTop !== undefined ? sq.slabTop + 0.02 : ground.height(sq.c[0], sq.c[1]) + (sq.id === 'a-forum-square' ? 0.45 : 0.34)
      const slabY = (p: V2) => Math.max(ground.height(p[0], p[1]) + 0.10, slabBase)
      const isForumRomanum = sq.id === 'a-forum-square'
      const isImperial = /forum of (trajan|augustus|caesar|nerva|peace|transitorium|julius|vespasian)|forum (julium|august|transitorium|pacis|traiani)|templum pacis/i.test(sq.name ?? '')
      // Organic clustered civic vignettes tucked loosely along the long edges — variable strides,
      // open stone breathing bays between pockets, and asymmetric companion pieces (never an `idx % 6` ruler line!).
      let idx = 0
      for (const side of [-1, 1]) {
        const inward: V2 = side > 0 ? [-across[0], -across[1]] : across
        const inRot = frontTurn(inward)
        const alongRot = turn(along) + (side > 0 ? Math.PI : 0)
        for (let u = -sq.L / 2 + qr.range(6.5, 13.0); u <= sq.L / 2 - 6.5; u += qr.range(13.5, 27.5)) {
          idx++
          if (!qr.chance(0.70)) continue
          const vEdge = side * (sq.W / 2 - qr.range(3.6, 8.6))
          const p = at(u + qr.range(-2.2, 2.2), vEdge)
          const roll = qr()
          const opts: Option[] = roll < 0.22 ? [{ id: 'exedra-bench', w: 2.2 }, { id: 'bench', w: 0.9 }]
            : roll < 0.40 ? [{ id: 'flower-bed-stone', w: 2.0 }, { id: 'urn-olive', w: 1.8 }]
            : roll < 0.56 ? [{ id: 'statue-bronze', w: 1.8 }, { id: 'statue-marble', w: 1.6 }, { id: 'statue-equestrian', w: sq.type === 'forum' ? 0.32 : 0.12 }]
            : roll < 0.72 ? [{ id: 'brazier-tripod', w: 2.4 }, { id: 'votive-altar', w: 1.4 }]
            : roll < 0.86 ? [{ id: 'banner-standard', w: 1.8 }, { id: 'roman-lamp-post', w: 1.6 }, { id: 'noticeboard-album', w: 1.2 }]
            : [{ id: 'fountain', w: 1.3 }, { id: 'flower-bed-stone', w: 1.8 }, { id: 'roman-litter', w: 1.1 }]
          const useRot = (roll < 0.22 || roll >= 0.72 ? inRot : alongRot) + qr.range(-0.26, 0.26)
          const placed = putGround(opts, sq.life, p, slabY(p), useRot, qr.range(0.95, 1.10),
            `${inp.seed}|sq-edge|${sq.c.join(',')}|${side}|${idx}`, [2.2, 1.9], ['street'], 0.26, ownIgnore)
          // 1-2 asymmetric companion pieces tucked organically beside the primary piece
          if (placed && qr.chance(0.72)) {
            const cCount = qr.chance(0.35) ? 2 : 1
            const compOpts: Option[] = roll < 0.22
              ? [{ id: 'urn-olive', w: 2.0 }, { id: 'brazier-tripod', w: 1.6 }, { id: 'planter', w: 1.3 }, { id: 'pigeon-flock', w: 1.2 }]
              : [{ id: 'urn-olive', w: 1.8 }, { id: 'brazier-tripod', w: 1.6 }, { id: 'bollard-cippus', w: 1.1 }, { id: 'flower-bed-stone', w: 1.3 }, { id: 'bench', w: 1.2 }]
            for (let ci = 0; ci < cCount; ci++) {
              const cAng = useRot + (ci === 0 ? qr.range(0.65, 1.65) : qr.range(-1.75, -0.75)) * (qr.chance(0.5) ? 1 : -1)
              const cDist = qr.range(2.2, 3.6)
              const p2: V2 = [p[0] + Math.cos(cAng) * cDist, p[1] + Math.sin(cAng) * cDist]
              putGround(compOpts, sq.life, p2, slabY(p2), useRot + qr.range(-0.45, 0.45), qr.range(0.88, 1.04),
                `${inp.seed}|sq-comp|${sq.c.join(',')}|${side}|${idx}|${ci}`, [1.6, 1.5], ['street'], 0.26, ownIgnore)
            }
          }
          // Occasional pigeon flock pecking across sunlit flagstones
          if (qr.chance(0.30)) {
            const pp = at(u + qr.range(-5.5, 5.5), side * (sq.W / 2 - qr.range(7.5, 14.5)))
            putGround([{ id: 'pigeon-flock' }], sq.life, pp, slabY(pp), qr() * 6.28, qr.range(0.95, 1.16),
              `${inp.seed}|sq-pigeon|${sq.c.join(',')}|${side}|${idx}`, [1.3, 1.3], ['street'], 0.26, ownIgnore)
          }
        }
      }
      // Short ends: light architectural framing near ceremonial entrances (never an unbroken wall of props)
      for (const end of [-1, 1]) {
        const inward: V2 = end > 0 ? [-along[0], -along[1]] : along
        for (const v of [-sq.W * 0.30, sq.W * 0.30]) {
          if (!qr.chance(0.75)) continue
          const p = at(end * (sq.L / 2 - qr.range(4.4, 6.2)), v + qr.range(-2.2, 2.2))
          putGround([{ id: 'brazier-tripod', w: 2.0 }, { id: 'urn-olive', w: 1.8 }, { id: 'banner-standard', w: 1.5 }, { id: 'exedra-bench', w: 1.2 }],
            sq.life, p, slabY(p), frontTurn(inward) + qr.range(-0.18, 0.18), 1.02,
            `${inp.seed}|sq-end|${sq.c.join(',')}|${end}|${v.toFixed(0)}`, [2.0, 1.9], ['street'], 0.26, ownIgnore)
        }
      }
      // SPARSE ASYMMETRIC INTERIOR ESPLANADE ISLANDS on Forum Romanum & Imperial Fora marble slabs:
      // Wide open travertine sightlines & processional vistas punctuated by organic 2-3 piece garden,
      // fountain, seating, and ceremonial pockets (zero parallel conveyor rows, zero stalls on Imperial Fora,
      // zero food/market stalls on Forum Romanum!).
      if (sq.L >= 55 && sq.W >= 32) {
        const area = sq.L * sq.W
        const maxIslands = isImperial ? Math.max(4, Math.min(8, Math.round(area / 1200))) : Math.max(5, Math.min(11, Math.round(area / 780)))
        const islandPts: V2[] = []
        const uSpan = sq.L * 0.38
        const vSpan = Math.max(6, sq.W * 0.31)
        const minSep = isImperial ? 22 : 16.5
        for (let attempt = 0; attempt < maxIslands * 6 && islandPts.length < maxIslands; attempt++) {
          const u = qr.range(-uSpan, uSpan)
          const v = qr.range(-vSpan, vSpan)
          // Keep central equestrian statue / main axial processional lane open
          if (isImperial && Math.abs(v) < Math.min(9.5, sq.W * 0.14) && Math.abs(u) < sq.L * 0.24) continue
          if (isForumRomanum && Math.abs(v) < 5.0 && Math.abs(u) < 18.0) continue
          const p = at(u, v)
          if (islandPts.some(q => dist(q, p) < minSep)) continue
          const baseRot = (v < 0 ? frontTurn(across) : frontTurn([-across[0], -across[1]])) + qr.range(-0.38, 0.38)
          const ensOpts: Option[] = isImperial
            ? [
                { id: 'plaza-tree-planter', w: 2.3 },
                { id: 'roman-garden-bed', w: 2.1 },
                { id: 'pergola-exedra', w: 1.7 },
                { id: 'plaza-fountain', w: 1.5 },
                { id: 'civic-monument-cluster', w: 1.5 },
                { id: 'exedra-bench', w: 1.4 },
              ]
            : [
                { id: 'plaza-fountain', w: 1.8 },
                { id: 'roman-garden-bed', w: 1.9 },
                { id: 'plaza-tree-planter', w: 2.2 },
                { id: 'pergola-exedra', w: 1.8 },
                { id: 'civic-monument-cluster', w: 1.7 },
                { id: 'exedra-bench', w: 1.5 },
              ]
          const beforeLen = out.length
          const placed = putGround(ensOpts, sq.life, p, slabY(p), baseRot, qr.range(0.92, 1.06),
            `${inp.seed}|sq-ens|${sq.id ?? sq.c.join(',')}|${attempt}`, [4.6, 3.6], ['street'], 0.26, ownIgnore)
          if (!placed) continue
          islandPts.push(p)
          const leadKind = out[beforeLen]?.kind ?? ''
          const leadFp = footprintOf(leadKind, 1.04, [4.2, 3.4])
          const subCount = qr.chance(0.42) ? 2 : 1
          for (let si = 0; si < subCount; si++) {
            const sAng = baseRot + (si === 0 ? qr.range(0.6, 1.55) : qr.range(-1.85, -0.75)) * (qr.chance(0.5) ? 1 : -1)
            const sDist = Math.max(leadFp[0], leadFp[1]) * 0.5 + qr.range(1.2, 2.5)
            const sp: V2 = [p[0] + Math.cos(sAng) * sDist, p[1] + Math.sin(sAng) * sDist]
            putGround([{ id: 'brazier-tripod', w: 2.0 }, { id: 'urn-olive', w: 2.0 }, { id: 'pigeon-flock', w: 1.8 }, { id: 'exedra-bench', w: 1.5 }, { id: 'roman-litter', w: 1.0 }, { id: 'banner-standard', w: 1.1 }],
              sq.life, sp, slabY(sp), baseRot + qr.range(-0.55, 0.55), qr.range(0.90, 1.04), `${inp.seed}|sq-ens-sub|${sq.id ?? sq.c.join(',')}|${attempt}|${si}`, [1.6, 1.5], ['street'], 0.26, ownIgnore)
          }
        }
      }
    } else if (/royal|royale|place des|square|charing|vend[oô]me|victoires|concorde/i.test(sq.name ?? '')) {
      const p = at(0, 0)
      put([{ id: 'statue-equestrian', from: 1600 }], sq.life, p, ground.height(p[0], p[1]) + 0.3, turn(along), 1.2)
    } else {
      const p = at(0, 0)
      put([{ id: 'fountain' }], sq.life, p, ground.height(p[0], p[1]) + 0.3, turn(along), 1.6)
    }
  }

  // --- MONUMENT, TEMPLE, BATH, AMPHITHEATER, BASILICA & PORTICO PERIMETER + COURTYARD LIVING DRESSING -----------------
  // Dresses all ~150 Roman monuments with clustered vignettes (bollards, braziers, urns, exedra benches, flowerbeds,
  // banners, fountains, striped awnings, market pavilions, litters, pigeons & ground-hugging moss/wildflowers)!
  if (classicalCity) {
    // Strictly ground-hugging flora on monument aprons (NEVER upright wall-ivy sticks detached from curved walls!)
    const plinthFlora: Option[] = [
      { id: 'moss-cushion', w: 3.4 },
      { id: 'wildflowers', w: 1.8 },
      { id: 'poppies', w: 0.9 },
      { id: 'bush', w: 0.45 },
    ]
    const civicEdgeKit: Option[] = [
      { id: 'urn-olive', w: 2.2 },
      { id: 'exedra-bench', w: 2.0 },
      { id: 'flower-bed-stone', w: 2.0 },
      { id: 'brazier-tripod', w: 2.0 },
      { id: 'bollard-cippus', w: 1.5 },
      { id: 'roman-lamp-post', w: 1.5 },
      { id: 'statue-marble', w: 1.1 },
      { id: 'statue-bronze', w: 1.0 },
      { id: 'fountain', w: 0.95 },
      { id: 'banner-standard', w: 1.1 },
      { id: 'noticeboard-album', w: 0.8 },
      { id: 'roman-litter', w: 0.85 },
    ]
    const colonnadeCommerce: Option[] = [
      { id: 'stall-linen', from: -600, to: 550, w: 2.2 },
      { id: 'thermopolium-counter', w: 1.5 },
      { id: 'produce-baskets', w: 1.8 },
      { id: 'goods-table', w: 1.5 },
      { id: 'dolium-jars', w: 1.1 },
      { id: 'amphorae', from: -193, to: 476, w: 1.1 },
    ]
    for (const sq of inp.squares) {
      if (sq.life.to <= w0 || sq.life.begun >= w1) continue
      if (sq.L < 10 && sq.W < 10) continue
      const mr = makeRng(hashString(`${inp.seed}|mon-dress|${sq.id ?? sq.c.join(',')}`))
      const along: V2 = [Math.cos(sq.rot), Math.sin(sq.rot)], across: V2 = [-along[1], along[0]]
      const at = (u: number, v: number): V2 => [sq.c[0] + along[0] * u + across[0] * v, sq.c[1] + along[1] * u + across[1] * v]
      const ownIgnore = (o: Obstacle) => o.kind === 'landmark' && !!sq.id && o.id === sq.id
      const placePlinthNature = (p: V2, outDir: V2, key: string) => {
        if (ground.wet(p[0], p[1]) || ground.slope(p[0], p[1]) > 0.34) return
        const hits = inp.obstacles.covering([p], o => o.kind === 'street' || o.kind === 'green' || ownIgnore(o))
        if (hits.some(o => o.life.to > sq.life.from && o.life.begun < sq.life.to)) return
        const yaw = frontTurn(outDir) + mr.range(-0.35, 0.35)
        put(plinthFlora, sq.life, p, ground.height(p[0], p[1]) + 0.02, yaw, mr.range(0.95, 1.45), key)
      }
      // Helper: spawns an organic, asymmetric 1-4 piece lived-in vignette (never a symmetric 3-in-a-row barbell!)
      const placeCluster = (
        p: V2, outDir: V2, kind: 'market' | 'lounge' | 'ceremonial', key: string,
        yFn: (q: V2) => number = q => ground.height(q[0], q[1]) + 0.08,
        ignore?: (o: Obstacle) => boolean,
      ) => {
        const yawJitter = kind === 'ceremonial' ? 0.18 : 0.34
        const faceRot = frontTurn([-outDir[0], -outDir[1]]) + mr.range(-yawJitter, yawJitter)
        const leadOpts: Option[] = kind === 'market'
          ? [
              { id: 'market-pavilion', w: 1.9 },
              { id: 'fishmonger-butcher-stall', w: 1.7 },
              { id: 'herbalist-apothecary-stall', w: 1.7 },
              { id: 'bakery-oven-stall', w: 1.5 },
              { id: 'tavern-cluster', w: 1.7 },
              { id: 'stall-linen', from: -600, to: 700, w: 1.8 },
              { id: 'covered-wagon', w: 1.0 },
              { id: 'thermopolium-counter', w: 1.2 },
            ]
          : kind === 'lounge'
            ? [{ id: 'plaza-tree-planter', w: 2.3 }, { id: 'roman-garden-bed', w: 1.9 }, { id: 'pergola-exedra', w: 1.7 }, { id: 'plaza-fountain', w: 1.5 }, { id: 'exedra-bench', w: 1.5 }, { id: 'flower-bed-stone', w: 1.3 }]
            : [{ id: 'civic-monument-cluster', w: 2.1 }, { id: 'banner-standard', w: 1.5 }, { id: 'brazier-tripod', w: 1.8 }, { id: 'plaza-tree-planter', w: 1.5 }, { id: 'statue-marble', w: 1.3 }]
        const beforeCluster = out.length
        const placed = putGround(leadOpts, sq.life, p, yFn(p), faceRot, mr.range(0.93, 1.06), `${key}|lead`, [3.8, 2.8], ['street'], 0.26, ignore)
        if (!placed) return
        const leadKind = out[beforeCluster]?.kind ?? ''
        const leadFp = footprintOf(leadKind, 1.04, [3.6, 2.8])
        const compDist = Math.max(leadFp[0], leadFp[1]) * 0.5 + 1.05
        // Vary cluster size naturally: ~22% solo accent, ~44% tight L-pair, ~34% 3-4 piece pocket
        const roll = mr()
        const subCount = roll < 0.22 ? 0 : roll < 0.66 ? 1 : roll < 0.90 ? 2 : 3
        if (subCount === 0) return
        const sub1Opts: Option[] = kind === 'market'
          ? [{ id: 'produce-baskets', w: 2.4 }, { id: 'goods-table', w: 1.9 }, { id: 'dolium-jars', w: 1.5 }, { id: 'amphorae', w: 1.8 }]
          : kind === 'lounge'
            ? [{ id: 'urn-olive', w: 2.2 }, { id: 'flower-bed-stone', w: 1.8 }, { id: 'exedra-bench', w: 1.9 }, { id: 'brazier-tripod', w: 1.3 }]
            : [{ id: 'urn-olive', w: 2.0 }, { id: 'brazier-tripod', w: 2.0 }, { id: 'flower-bed-stone', w: 1.6 }]
        const sub2Opts: Option[] = kind === 'market'
          ? [{ id: 'handcart', w: 1.7 }, { id: 'amphorae', w: 1.9 }, { id: 'sacks', w: 1.6 }, { id: 'bench', w: 1.4 }, { id: 'roman-lamp-post', w: 1.1 }]
          : [{ id: 'roman-lamp-post', w: 1.3 }, { id: 'pigeon-flock', w: 2.0 }, { id: 'roman-litter', w: 1.2 }, { id: 'noticeboard-album', w: 0.85 }, { id: 'bench', w: 1.5 }]
        // Pick asymmetric, non-collinear radial angles around the lead so companions form cozy pockets
        const baseSide = mr.chance(0.5) ? 1 : -1
        const angleOffsets = [
          baseSide * mr.range(0.55, 1.45),
          baseSide * mr.range(1.75, 2.55),
          -baseSide * mr.range(0.85, 1.95),
        ]
        for (let si = 0; si < subCount; si++) {
          const ang = faceRot + angleOffsets[si]
          const dOff = compDist + mr.range(0.25, 1.65)
          const sp: V2 = [p[0] + Math.cos(ang) * dOff, p[1] + Math.sin(ang) * dOff]
          const opts = si === 0 ? sub1Opts : sub2Opts
          putGround(opts, sq.life, sp, yFn(sp), faceRot + mr.range(-0.55, 0.55), mr.range(0.90, 1.05), `${key}|s${si + 1}`, [1.7, 1.5], ['street'], 0.26, ignore)
        }
      }

      if (sq.type === 'amphitheater') {
        // 1. Iconic Colosseum / Ludus Magnus elliptical travertine cippus necklace (natural worn gaps & subtle hand-set jitter)
        const rx = sq.L / 2 + 9.2, rz = sq.W / 2 + 9.2
        const perim = Math.PI * (3 * (rx + rz) - Math.sqrt((3 * rx + rz) * (rx + 3 * rz)))
        const nRing = Math.max(24, Math.round(perim / 6.2))
        for (let k = 0; k < nRing; k++) {
          const cardinal = k % Math.max(6, Math.round(nRing / 8)) === 0
          if (!cardinal && mr.chance(0.14)) continue
          const ang = ((k + mr.range(-0.12, 0.12)) / nRing) * Math.PI * 2
          const rJit = mr.range(-0.35, 0.45)
          const p = at(Math.cos(ang) * (rx + rJit), Math.sin(ang) * (rz + rJit))
          const outDir: V2 = [along[0] * Math.cos(ang) + across[0] * Math.sin(ang), along[1] * Math.cos(ang) + across[1] * Math.sin(ang)]
          const opts: Option[] = cardinal
            ? [{ id: 'banner-standard', w: 2.2 }, { id: 'brazier-tripod', w: 1.8 }]
            : mr.chance(0.25) ? [{ id: 'brazier-tripod', w: 2.0 }, { id: 'urn-olive', w: 2.0 }, { id: 'roman-lamp-post', w: 1.4 }]
            : [{ id: 'bollard-cippus', w: 3.6 }, { id: 'urn-olive', w: 0.6 }]
          putGround(opts, sq.life, p, ground.height(p[0], p[1]) + 0.08, frontTurn(outDir) + mr.range(-0.14, 0.14), cardinal ? 1.10 : mr.range(0.94, 1.08),
            `${inp.seed}|amp-ring|${sq.id}|${k}`, [1.6, 1.5], ['street'], 0.26)
          if (k % 3 === 0) {
            placePlinthNature(at(Math.cos(ang) * (sq.L / 2 + 1.4), Math.sin(ang) * (sq.W / 2 + 1.4)), outDir, `${inp.seed}|amp-moss|${sq.id}|${k}`)
          }
        }
        // 2. Organic asymmetric pockets scattered across the expansive Colosseum travertine piazza (never concentric mechanical gears!)
        let ang = mr.range(0, 0.35)
        let ak = 0
        while (ang < Math.PI * 2) {
          ak++
          if (mr.chance(0.68)) {
            const radPad = mr.range(17.5, 40.5)
            const p = at(Math.cos(ang) * (sq.L / 2 + radPad), Math.sin(ang) * (sq.W / 2 + radPad))
            const outDir: V2 = [along[0] * Math.cos(ang) + across[0] * Math.sin(ang), along[1] * Math.cos(ang) + across[1] * Math.sin(ang)]
            const cKind = mr.chance(0.36) ? 'market' : mr.chance(0.62) ? 'lounge' : 'ceremonial'
            placeCluster(p, outDir, cKind, `${inp.seed}|amp-pk|${sq.id}|${ak}`)
          }
          ang += mr.range(0.18, 0.44)
        }
      } else if (sq.type === 'mausoleum') {
        // Solemn imperial mausoleum ring (Mausoleum of Augustus, Mausoleum of Hadrian): dignified altars, braziers,
        // olive urns, marble statues & stone exedrae strictly on the stone apron — zero workshops in the sacred grove!
        const rBase = Math.max(sq.L, sq.W) / 2
        const rRing = rBase + 5.2
        const nRing = Math.max(10, Math.round((Math.PI * 2 * rRing) / 16.0))
        for (let k = 0; k < nRing; k++) {
          if (mr.chance(0.18)) continue
          const ang = ((k + mr.range(-0.15, 0.15)) / nRing) * Math.PI * 2
          const p = at(Math.cos(ang) * (rRing + mr.range(-0.6, 1.4)), Math.sin(ang) * (rRing + mr.range(-0.6, 1.4)))
          const outDir: V2 = [along[0] * Math.cos(ang) + across[0] * Math.sin(ang), along[1] * Math.cos(ang) + across[1] * Math.sin(ang)]
          const roll = mr()
          const opts: Option[] = roll < 0.25 ? [{ id: 'exedra-bench', w: 2.2 }, { id: 'urn-olive', w: 1.5 }]
            : roll < 0.50 ? [{ id: 'brazier-tripod', w: 2.2 }, { id: 'votive-altar', w: 1.8 }]
            : roll < 0.75 ? [{ id: 'statue-marble', w: 2.0 }, { id: 'urn-olive', w: 1.6 }]
            : [{ id: 'bollard-cippus', w: 2.4 }, { id: 'urn-olive', w: 1.2 }]
          putGround(opts, sq.life, p, ground.height(p[0], p[1]) + 0.08, frontTurn(outDir) + mr.range(-0.16, 0.16), 1.02,
            `${inp.seed}|maus-ring|${sq.id}|${k}`, [2.0, 1.8], ['street'], 0.24, o => o.kind === 'green')
          if (k % 2 === 0) {
            placePlinthNature(at(Math.cos(ang) * (rBase + 1.1), Math.sin(ang) * (rBase + 1.1)), outDir, `${inp.seed}|maus-moss|${sq.id}|${k}`)
          }
        }
      } else if (sq.type === 'round_temple' || sq.id === 'a4-pantheon') {
        // Pantheon, Temple of Vesta, Hercules Victor: organic piazza pockets & shaded seating alcoves (never concentric gear rings!)
        const rBase = sq.id === 'a4-pantheon' ? Math.min(sq.L, sq.W) / 2 + 2.5 : Math.max(sq.L, sq.W) / 2
        let angIn = mr.range(0, 0.35)
        let ki = 0
        while (angIn < Math.PI * 2) {
          ki++
          const outDir: V2 = [along[0] * Math.cos(angIn) + across[0] * Math.sin(angIn), along[1] * Math.cos(angIn) + across[1] * Math.sin(angIn)]
          if (mr.chance(0.55)) {
            placePlinthNature(at(Math.cos(angIn) * (rBase + 1.1), Math.sin(angIn) * (rBase + 1.1)), outDir, `${inp.seed}|rt-moss|${sq.id}|${ki}`)
          }
          if (mr.chance(0.62)) {
            const rIn = rBase + mr.range(4.8, 8.6)
            const p = at(Math.cos(angIn) * rIn, Math.sin(angIn) * rIn)
            const roll = mr()
            const opts: Option[] = roll < 0.28 ? [{ id: 'urn-olive', w: 2.2 }, { id: 'flower-bed-stone', w: 2.0 }]
              : roll < 0.54 ? [{ id: 'brazier-tripod', w: 2.2 }, { id: 'votive-altar', w: 1.6 }]
              : roll < 0.80 ? [{ id: 'exedra-bench', w: 2.2 }, { id: 'statue-marble', w: 1.4 }]
              : [{ id: 'bollard-cippus', w: 2.0 }, { id: 'roman-lamp-post', w: 1.6 }, { id: 'fountain', w: 1.2 }]
            putGround(opts, sq.life, p, ground.height(p[0], p[1]) + 0.10, frontTurn(outDir) + mr.range(-0.24, 0.24), mr.range(0.95, 1.08),
              `${inp.seed}|rt-in|${sq.id}|${ki}`, [1.9, 1.8], ['street'], 0.26)
          }
          angIn += mr.range(0.32, 0.68)
        }
        // Asymmetric Pantheon piazza pockets (garden lounges, incense/bookseller clusters, litters, banners, pigeons)
        let angOut = mr.range(0, 0.45)
        let ko = 0
        while (angOut < Math.PI * 2) {
          ko++
          if (mr.chance(0.65)) {
            const rOut = rBase + mr.range(11.5, 27.5)
            const p = at(Math.cos(angOut) * rOut, Math.sin(angOut) * rOut)
            const outDir: V2 = [along[0] * Math.cos(angOut) + across[0] * Math.sin(angOut), along[1] * Math.cos(angOut) + across[1] * Math.sin(angOut)]
            const cKind = mr.chance(0.28) ? 'market' : mr.chance(0.64) ? 'lounge' : 'ceremonial'
            placeCluster(p, outDir, cKind, `${inp.seed}|rt-pk|${sq.id}|${ko}`)
          }
          angOut += mr.range(0.34, 0.72)
        }
      } else if (sq.type === 'temple') {
        // Temples: paired sacrificial braziers/urns flanking front steps (true architectural symmetry) + organic flank pockets!
        for (const end of [1, -1]) {
          for (const side of [-1, 1]) {
            const p = at(end * (sq.L / 2 + 4.6), side * Math.max(3.5, sq.W * 0.34))
            const outDir: V2 = end > 0 ? along : [-along[0], -along[1]]
            const opts: Option[] = end > 0
              ? [{ id: 'brazier-tripod', w: 2.4 }, { id: 'votive-altar', w: 1.8 }, { id: 'urn-olive', w: 1.4 }]
              : [{ id: 'urn-olive', w: 2.0 }, { id: 'flower-bed-stone', w: 1.8 }, { id: 'exedra-bench', w: 1.4 }]
            putGround(opts, sq.life, p, ground.height(p[0], p[1]) + 0.10, frontTurn(outDir), 1.04,
              `${inp.seed}|tmp-front|${sq.id}|${end}|${side}`, [1.9, 1.9], ['street'], 0.28)
            if (end > 0 && sq.L >= 30) {
              const bp = at(sq.L / 2 + 9.2, side * Math.max(4.5, sq.W * 0.42))
              putGround([{ id: 'banner-standard', w: 1.8 }, { id: 'statue-bronze', w: 1.4 }, { id: 'statue-marble', w: 1.4 }],
                sq.life, bp, ground.height(bp[0], bp[1]) + 0.10, frontTurn(outDir), 1.05,
                `${inp.seed}|tmp-ban|${sq.id}|${side}`, [1.9, 1.9], ['street'], 0.28)
            }
          }
        }
        const ap = at(sq.L / 2 + 6.5, 0)
        putGround([{ id: 'votive-altar', w: 2.4 }, { id: 'brazier-tripod', w: 1.4 }], sq.life, ap, ground.height(ap[0], ap[1]) + 0.10, frontTurn(along), 1.06,
          `${inp.seed}|tmp-altar|${sq.id}`, [2.0, 1.8], ['street'], 0.28)
        for (const side of [-1, 1]) {
          const outDir: V2 = side > 0 ? across : [-across[0], -across[1]]
          let u = -sq.L / 2 + mr.range(4, 9)
          let ti = 0
          while (u <= sq.L / 2 - 4) {
            ti++
            if (mr.chance(0.65)) placePlinthNature(at(u + mr.range(-1.8, 1.8), side * (sq.W / 2 + 0.9)), outDir, `${inp.seed}|tmp-moss|${sq.id}|${side}|${ti}`)
            if (mr.chance(0.54)) {
              const fp = at(u + mr.range(-2.2, 2.2), side * (sq.W / 2 + mr.range(4.4, 9.2)))
              putGround([{ id: 'urn-olive', w: 1.8 }, { id: 'exedra-bench', w: 1.8 }, { id: 'flower-bed-stone', w: 1.8 }, { id: 'statue-marble', w: 1.1 }, { id: 'pigeon-flock', w: 1.4 }],
                sq.life, fp, ground.height(fp[0], fp[1]) + 0.10, frontTurn(outDir) + mr.range(-0.26, 0.26), mr.range(0.94, 1.06),
                `${inp.seed}|tmp-flank|${sq.id}|${side}|${ti}`, [2.0, 1.8], ['street'], 0.28)
            }
            u += mr.range(13.0, 26.0)
          }
        }
      } else if (['basilica', 'portico', 'baths', 'palace', 'theater', 'odeon', 'stadium', 'circus', 'market', 'warehouse', 'building'].includes(sq.type)) {
        // Major civic buildings, Christian church basilicas (zero pagan braziers/taverns!), palaces (serene aprons!), baths, markets & warehouses!
        const isChurch = sq.type === 'basilica' && isChristianBasilica({ id: sq.id ?? '', name: sq.name ?? '', type: sq.type })
        const isPalace = sq.type === 'palace'
        // Ceremonial forum basilicas (Julia, Aemilia, Ulpia, Maxentius) stay strictly civic — zero commercial stalls spilling onto the Forum!
        const isForumBasilica = sq.type === 'basilica' && /basilica-(julia|aemilia|ulpia|maxentius)|a-basilica|a3-basilica|a4-basilica/i.test(`${sq.id ?? ''} ${sq.name ?? ''}`)
        const hasCommerce = !isChurch && !isPalace && !isForumBasilica && ['portico', 'market', 'warehouse'].includes(sq.type)
        const isWarehouse = sq.type === 'warehouse'
        const churchEdgeKit: Option[] = [
          { id: 'urn-olive', w: 2.4 },
          { id: 'exedra-bench', w: 2.0 },
          { id: 'bench', w: 1.6 },
          { id: 'flower-bed-stone', w: 1.6 },
          { id: 'roman-lamp-post', w: 1.4 },
          { id: 'pigeon-flock', w: 1.6 },
        ]
        const warehouseEdgeKit: Option[] = [
          { id: 'harbor-cargo-stack', w: 3.0 },
          { id: 'sculptor-mason-yard', w: 1.6 },
          { id: 'covered-wagon', w: 1.6 },
          { id: 'amphorae', from: -193, to: 476, w: 1.8 },
          { id: 'dolium-jars', w: 1.4 },
          { id: 'ox-cart', w: 1.2 },
        ]
        // Organic variable-stride perimeter pockets (leaves wide open travertine stretches so monuments never sit behind soldier lines!)
        for (const side of [-1, 1]) {
          const outDir: V2 = side > 0 ? across : [-across[0], -across[1]]
          const outRot = frontTurn(outDir)
          let u = -sq.L / 2 + mr.range(5, 13)
          let li = 0
          while (u <= sq.L / 2 - 5) {
            li++
            if (mr.chance(0.65)) {
              placePlinthNature(at(u + mr.range(-2.4, 2.4), side * (sq.W / 2 + 0.85)), outDir, `${inp.seed}|civ-mossL|${sq.id}|${side}|${li}`)
            }
            if (mr.chance(0.58)) {
              const apronDist = isPalace ? mr.range(6.4, 12.2) : mr.range(4.2, 10.8)
              const fp = at(u + mr.range(-2.8, 2.8), side * (sq.W / 2 + apronDist))
              const opts = isChurch ? churchEdgeKit : isWarehouse ? warehouseEdgeKit : (hasCommerce && mr.chance(0.46) ? colonnadeCommerce : civicEdgeKit)
              const placed = putGround(opts, sq.life, fp, ground.height(fp[0], fp[1]) + 0.08, outRot + mr.range(-0.28, 0.28), mr.range(0.94, 1.06),
                `${inp.seed}|civ-L|${sq.id}|${side}|${li}`, isWarehouse ? [3.6, 2.8] : [2.2, 1.9], ['street'], 0.26)
              // Tuck 1 small companion piece tightly beside ~45% of apron pieces so they form natural clusters
              if (placed && mr.chance(0.45)) {
                const cAng = outRot + mr.pick([0.85, -0.95, 1.65, -1.65]) + mr.range(-0.3, 0.3)
                const cDist = mr.range(2.3, 3.6)
                const cp: V2 = [fp[0] + Math.cos(cAng) * cDist, fp[1] + Math.sin(cAng) * cDist]
                const cOpts: Option[] = isChurch ? churchEdgeKit : hasCommerce ? [{ id: 'produce-baskets', w: 2.0 }, { id: 'amphorae', from: -193, to: 476, w: 1.8 }, { id: 'urn-olive', w: 1.4 }, { id: 'pigeon-flock', w: 1.5 }] : [{ id: 'urn-olive', w: 2.0 }, { id: 'brazier-tripod', w: 1.5 }, { id: 'pigeon-flock', w: 1.6 }, { id: 'bench', w: 1.4 }]
                putGround(cOpts, sq.life, cp, ground.height(cp[0], cp[1]) + 0.08, outRot + mr.range(-0.5, 0.5), mr.range(0.88, 1.02),
                  `${inp.seed}|civ-Lc|${sq.id}|${side}|${li}`, [1.5, 1.4], ['street'], 0.26)
              }
            }
            // Occasional secondary clustered lounge/market pocket on broad monument aprons (never a parallel conveyor row!)
            if (!isChurch && !isPalace && Math.max(sq.L, sq.W) >= 55 && mr.chance(0.28)) {
              const dp = at(u + mr.range(-6.5, 6.5), side * (sq.W / 2 + mr.range(11.5, 22.5)))
              placeCluster(dp, outDir, hasCommerce && mr.chance(0.45) ? 'market' : 'lounge', `${inp.seed}|civ-D|${sq.id}|${side}|${li}`)
            }
            u += mr.range(14.5, 30.5)
          }
        }
        // Organic Peristyle & Luxury Bazaar Courtyards inside open `portico` enclosures (Saepta Julia, Porticus Octaviae/Pompeii):
        // NEVER ruler-straight parallel lanes! Keep the grand marble court largely open & legible, with
        // sheltered bazaar & lounge pockets tucked irregularly along the colonnade margins plus a few
        // sparse off-axis focal garden/seating moments (every footprint verified against archWalkSurface
        // so ZERO props clip voting balustrades, columns, or the central reflecting pool!).
        if (sq.type === 'portico' && sq.L >= 42 && sq.W >= 24) {
          const courtBase = sq.slabTop !== undefined ? sq.slabTop + 0.02 : ground.height(sq.c[0], sq.c[1]) + 0.30
          const courtY = (p: V2) => Math.max(ground.height(p[0], p[1]) + 0.10, courtBase)
          let cIdx = 0
          // 1. Sheltered colonnade-margin pockets wandering naturally across the wide open promenade aisle
          //    between interior balustrades (~19.2m) and inner colonnade awning counters (~37.9m)
          const marginInner = Math.max(sq.W * 0.19, Math.min(sq.W * 0.21, sq.W * 0.5 - 32))
          const marginOuter = Math.max(marginInner + 5.0, Math.min(sq.W * 0.295, sq.W * 0.5 - 24))
          for (const side of [-1, 1]) {
            const dirIn: V2 = side > 0 ? [-across[0], -across[1]] : across
            let u = -sq.L * 0.41 + mr.range(4, 15)
            while (u <= sq.L * 0.41) {
              cIdx++
              if (mr.chance(0.72)) {
                const vPos = side * mr.range(marginInner, marginOuter)
                const p = at(u + mr.range(-4.5, 4.5), vPos)
                const cKind = mr.chance(0.56) ? 'market' : 'lounge'
                placeCluster(p, dirIn, cKind, `${inp.seed}|port-marg|${sq.id}|${cIdx}`, courtY, ownIgnore)
              }
              u += mr.range(20.0, 42.0)
            }
          }
          // 2. Sparse asymmetric open-court focal moments (shaded tree + exedra alcove, noticeboard corner, resting litter)
          const courtArea = sq.L * sq.W
          const targetFocal = Math.max(2, Math.min(8, Math.round(courtArea / 4600)))
          const focalPts: V2[] = []
          const minFocalSep = Math.max(22, Math.min(34, sq.L * 0.11))
          const vMaxFocal = Math.max(4, marginInner - 4.0)
          for (let attempt = 0; attempt < targetFocal * 8 && focalPts.length < targetFocal; attempt++) {
            const u = mr.range(-sq.L * 0.36, sq.L * 0.36)
            const v = mr.range(-vMaxFocal, vMaxFocal)
            // Keep central basin/statue zone spacious
            if (Math.abs(u) < 20 && Math.abs(v) < 14) continue
            const p = at(u, v)
            if (focalPts.some(q => dist(q, p) < minFocalSep)) continue
            cIdx++
            const randAng = mr() * Math.PI * 2
            const dirRand: V2 = [Math.cos(randAng), Math.sin(randAng)]
            const cKind = mr.chance(0.68) ? 'lounge' : 'ceremonial'
            const beforeF = out.length
            placeCluster(p, dirRand, cKind, `${inp.seed}|port-foc|${sq.id}|${cIdx}`, courtY, ownIgnore)
            if (out.length > beforeF) focalPts.push(p)
          }
        }
        // Short ends (organic pockets flanking front/rear facades without blocking central portico entrances)
        for (const end of [-1, 1]) {
          const outDir: V2 = end > 0 ? along : [-along[0], -along[1]]
          const outRot = frontTurn(outDir)
          let v = -sq.W / 2 + mr.range(4, 10)
          let wi = 0
          while (v <= sq.W / 2 - 4) {
            wi++
            if (Math.abs(v) >= 4.0 || sq.type !== 'building') {
              if (mr.chance(0.60)) {
                placePlinthNature(at(end * (sq.L / 2 + 0.85), v + mr.range(-1.6, 1.6)), outDir, `${inp.seed}|civ-mossW|${sq.id}|${end}|${wi}`)
              }
              if (mr.chance(0.52)) {
                const fp = at(end * (sq.L / 2 + mr.range(4.8, 9.8)), v + mr.range(-2.2, 2.2))
                putGround(civicEdgeKit, sq.life, fp, ground.height(fp[0], fp[1]) + 0.08, outRot + mr.range(-0.25, 0.25), mr.range(0.94, 1.08),
                  `${inp.seed}|civ-W|${sq.id}|${end}|${wi}`, [2.1, 1.9], ['street'], 0.26)
              }
            }
            v += mr.range(12.0, 23.0)
          }
          // Comitium / civic forecourt cluster in front of Curia Julia & major civic halls
          if (sq.type === 'building' && sq.L >= 20) {
            for (const side of [-1, 1]) {
              if (!mr.chance(0.75)) continue
              const cp = at(end * (sq.L / 2 + mr.range(9.5, 13.5)), side * Math.max(5.5, sq.W * mr.range(0.36, 0.50)))
              placeCluster(cp, outDir, side > 0 ? 'lounge' : 'ceremonial', `${inp.seed}|hall-fc|${sq.id}|${end}|${side}`)
            }
          }
        }
      } else if (sq.type === 'barracks' || sq.type === 'gate' || sq.id === 'a3-ludus-magnus') {
        // Castra Praetoria, Castra Peregrina, Ludus Magnus gladiator school & urban military gates:
        // Organic perimeter watchposts, armory smithies, standards & supply wagons (never a ruler-straight parade line!)
        for (const side of [-1, 1]) {
          const outDir: V2 = side > 0 ? across : [-across[0], -across[1]]
          const outRot = frontTurn(outDir)
          let u = -sq.L / 2 + mr.range(6, 14)
          let mi = 0
          while (u <= sq.L / 2 - 6) {
            mi++
            if (mr.chance(0.62)) placePlinthNature(at(u + mr.range(-2, 2), side * (sq.W / 2 + 1.0)), outDir, `${inp.seed}|mil-moss|${sq.id}|${side}|${mi}`)
            if (mr.chance(0.58)) {
              const fp = at(u + mr.range(-3.0, 3.0), side * (sq.W / 2 + mr.range(5.2, 11.2)))
              const milOpts: Option[] = mr.chance(0.45)
                ? [{ id: 'legionary-watchpost', w: 3.0 }, { id: 'smithy-forge-stall', w: 1.5 }]
                : [{ id: 'covered-wagon', w: 1.6 }, { id: 'harbor-cargo-stack', w: 1.4 }, { id: 'banner-standard', w: 1.8 }, { id: 'brazier-tripod', w: 1.8 }, { id: 'trough', w: 1.3 }]
              putGround(milOpts, sq.life, fp, ground.height(fp[0], fp[1]) + 0.08, outRot + mr.range(-0.24, 0.24), mr.range(0.95, 1.08),
                `${inp.seed}|mil-L|${sq.id}|${side}|${mi}`, [3.6, 2.8], ['street'], 0.28)
            }
            u += mr.range(16.0, 32.0)
          }
        }
        for (const end of [-1, 1]) {
          const outDir: V2 = end > 0 ? along : [-along[0], -along[1]]
          const outRot = frontTurn(outDir)
          for (const v of [-Math.min(sq.W * 0.34, 16), Math.min(sq.W * 0.34, 16)]) {
            const gp = at(end * (sq.L / 2 + 6.5), v)
            putGround([{ id: 'legionary-watchpost', w: 3.0 }, { id: 'smithy-forge-stall', w: 1.0 }], sq.life, gp, ground.height(gp[0], gp[1]) + 0.08, outRot, 1.04,
              `${inp.seed}|mil-gate|${sq.id}|${end}|${v.toFixed(0)}`, [3.6, 2.8], ['street'], 0.28)
          }
        }
      } else if (sq.type === 'triumphal_arch') {
        // Paired triumphal braziers, vexillum banners, travertine bollards & mossy pier bases flanking every arch!
        for (const side of [-1, 1]) {
          const outDir: V2 = side > 0 ? across : [-across[0], -across[1]]
          placePlinthNature(at(0, side * (sq.W / 2 + 0.8)), outDir, `${inp.seed}|arch-moss|${sq.id}|${side}`)
          for (const end of [-1, 1]) {
            const p = at(end * (sq.L / 2 + 3.2), side * (sq.W / 2 + 2.4))
            putGround([{ id: 'brazier-tripod', w: 2.0 }, { id: 'banner-standard', w: 1.8 }, { id: 'bollard-cippus', w: 1.4 }],
              sq.life, p, ground.height(p[0], p[1]) + 0.08, frontTurn(end > 0 ? along : [-along[0], -along[1]]), 1.0,
              `${inp.seed}|arch-p|${sq.id}|${side}|${end}`, [1.6, 1.6], ['street'], 0.28)
          }
        }
      }
    }

    // --- ATLAS-DRIVEN, BUILT-FABRIC-ANCHORED, GREENERY-FREE URBAN CONTEXT DRESSER ------------------------------------
    // Replaces blind generic city fill with true historical guild, market, port, military, village & civic curation:
    // strictly respects parks/horti/groves/cemeteries (never passes 'green' in allow!), aligns every ensemble cleanly
    // to its street/building/monument axis, enforces per-kind spacing (zero duplicate clumps), pairs craft-matched
    // companions, and carries multi-century time-phase lifespans!
    if (inp.urbanContexts?.length) {
      const policyEnsembles: Record<PropPolicy, Option[]> = {
        park_serene: [],
        mausoleum_solemn: [],
        cemetery_solemn: [],
        ceremonial_plaza: [
          { id: 'plaza-tree-planter', w: 2.6 },
          { id: 'roman-garden-bed', w: 2.4 },
          { id: 'pergola-exedra', w: 2.2 },
          { id: 'plaza-fountain', w: 1.6 },
          { id: 'civic-monument-cluster', w: 1.8 },
          { id: 'exedra-bench', w: 1.8 },
          { id: 'flower-bed-stone', w: 1.6 },
        ],
        forum_approach: [
          { id: 'pergola-exedra', w: 2.2 },
          { id: 'plaza-tree-planter', w: 2.2 },
          { id: 'plaza-fountain', w: 1.6 },
          { id: 'roman-garden-bed', w: 1.8 },
          { id: 'civic-monument-cluster', w: 2.4 },
          { id: 'exedra-bench', w: 1.8 },
          { id: 'flower-bed-stone', w: 1.5 },
          { id: 'brazier-tripod', w: 1.4 },
        ],
        market_fish: [
          { id: 'fishmonger-butcher-stall', w: 4.2 },
          { id: 'market-pavilion', w: 2.2 },
          { id: 'tavern-cluster', w: 1.4 },
          { id: 'harbor-cargo-stack', w: 1.2 },
          { id: 'plaza-fountain', w: 0.8 },
        ],
        market_meat_oil: [
          { id: 'fishmonger-butcher-stall', w: 3.2 },
          { id: 'market-pavilion', w: 2.4 },
          { id: 'bakery-oven-stall', w: 1.6 },
          { id: 'tavern-cluster', w: 1.8 },
          { id: 'harbor-cargo-stack', w: 1.6 },
          { id: 'covered-wagon', w: 1.2 },
        ],
        market_produce: [
          { id: 'herbalist-apothecary-stall', w: 3.2 },
          { id: 'market-pavilion', w: 2.6 },
          { id: 'bakery-oven-stall', w: 1.6 },
          { id: 'fishmonger-butcher-stall', w: 1.4 },
          { id: 'covered-wagon', w: 1.2 },
          { id: 'plaza-fountain', w: 0.9 },
        ],
        market_general: [
          { id: 'market-pavilion', w: 2.6 },
          { id: 'fishmonger-butcher-stall', w: 2.0 },
          { id: 'herbalist-apothecary-stall', w: 2.0 },
          { id: 'bakery-oven-stall', w: 1.8 },
          { id: 'tavern-cluster', w: 1.6 },
          { id: 'covered-wagon', w: 1.1 },
        ],
        guild_leather: [
          { id: 'fullery-dye-vats', w: 3.6 },
          { id: 'laundry-alley-line', w: 2.2 },
          { id: 'smithy-forge-stall', w: 1.4 },
          { id: 'harbor-cargo-stack', w: 1.4 },
          { id: 'tavern-cluster', w: 1.2 },
          { id: 'bakery-oven-stall', w: 1.0 },
        ],
        guild_books_shoes: [
          { id: 'herbalist-apothecary-stall', w: 2.6 },
          { id: 'market-pavilion', w: 2.6 },
          { id: 'tavern-cluster', w: 1.8 },
          { id: 'pergola-exedra', w: 1.4 },
          { id: 'bakery-oven-stall', w: 1.2 },
          { id: 'fullery-dye-vats', w: 1.0 },
        ],
        guild_perfume_silk: [
          { id: 'herbalist-apothecary-stall', w: 3.6 },
          { id: 'market-pavilion', w: 2.6 },
          { id: 'pergola-exedra', w: 1.8 },
          { id: 'plaza-tree-planter', w: 1.6 },
          { id: 'roman-garden-bed', w: 1.4 },
          { id: 'plaza-fountain', w: 1.1 },
        ],
        guild_gold_bankers: [
          { id: 'civic-monument-cluster', w: 2.4 },
          { id: 'pergola-exedra', w: 2.2 },
          { id: 'exedra-bench', w: 1.8 },
          { id: 'plaza-tree-planter', w: 1.6 },
          { id: 'flower-bed-stone', w: 1.4 },
          { id: 'brazier-tripod', w: 1.2 },
        ],
        guild_bronze_crafts: [
          { id: 'smithy-forge-stall', w: 3.2 },
          { id: 'sculptor-mason-yard', w: 2.2 },
          { id: 'harbor-cargo-stack', w: 1.6 },
          { id: 'market-pavilion', w: 1.6 },
          { id: 'tavern-cluster', w: 1.2 },
        ],
        guild_dyers_textiles: [
          { id: 'fullery-dye-vats', w: 3.6 },
          { id: 'laundry-alley-line', w: 2.6 },
          { id: 'market-pavilion', w: 2.2 },
          { id: 'herbalist-apothecary-stall', w: 1.4 },
          { id: 'tavern-cluster', w: 1.2 },
        ],
        guild_potters_mills: [
          { id: 'potter-kiln-stall', w: 4.0 },
          { id: 'bakery-oven-stall', w: 2.6 },
          { id: 'fullery-dye-vats', w: 1.6 },
          { id: 'harbor-cargo-stack', w: 1.4 },
          { id: 'covered-wagon', w: 1.2 },
        ],
        guild_iron_subura: [
          { id: 'bakery-oven-stall', w: 2.6 },
          { id: 'smithy-forge-stall', w: 2.4 },
          { id: 'fullery-dye-vats', w: 2.2 },
          { id: 'laundry-alley-line', w: 2.4 },
          { id: 'tavern-cluster', w: 2.0 },
          { id: 'fishmonger-butcher-stall', w: 1.2 },
        ],
        guild_glass: [
          { id: 'potter-kiln-stall', w: 3.0 },
          { id: 'smithy-forge-stall', w: 2.2 },
          { id: 'herbalist-apothecary-stall', w: 1.8 },
          { id: 'tavern-cluster', w: 1.8 },
          { id: 'covered-wagon', w: 1.6 },
        ],
        guild_shipyard_navalia: [
          { id: 'harbor-cargo-stack', w: 3.6 },
          { id: 'smithy-forge-stall', w: 2.0 },
          { id: 'sculptor-mason-yard', w: 1.8 },
          { id: 'covered-wagon', w: 1.8 },
          { id: 'tavern-cluster', w: 1.4 },
        ],
        guild_grain_salt: [
          { id: 'harbor-cargo-stack', w: 3.8 },
          { id: 'fishmonger-butcher-stall', w: 2.2 },
          { id: 'bakery-oven-stall', w: 2.0 },
          { id: 'covered-wagon', w: 1.8 },
        ],
        guild_wagons_gates: [
          { id: 'covered-wagon', w: 3.4 },
          { id: 'smithy-forge-stall', w: 2.6 },
          { id: 'tavern-cluster', w: 2.2 },
          { id: 'harbor-cargo-stack', w: 1.8 },
          { id: 'legionary-watchpost', w: 1.4 },
          { id: 'trough', w: 1.4 },
        ],
        guild_baths_physicians: [
          { id: 'herbalist-apothecary-stall', w: 3.2 },
          { id: 'pergola-exedra', w: 2.4 },
          { id: 'plaza-fountain', w: 1.8 },
          { id: 'roman-garden-bed', w: 2.0 },
          { id: 'plaza-tree-planter', w: 1.8 },
          { id: 'tavern-cluster', w: 1.2 },
        ],
        civic_archive_scribes: [
          { id: 'civic-monument-cluster', w: 2.6 },
          { id: 'pergola-exedra', w: 2.4 },
          { id: 'plaza-tree-planter', w: 2.0 },
          { id: 'exedra-bench', w: 1.8 },
          { id: 'plaza-fountain', w: 1.4 },
          { id: 'flower-bed-stone', w: 1.4 },
        ],
        port_marble_cargo: [
          { id: 'harbor-cargo-stack', w: 3.8 },
          { id: 'sculptor-mason-yard', w: 2.8 },
          { id: 'covered-wagon', w: 1.8 },
          { id: 'tavern-cluster', w: 1.2 },
          { id: 'potter-kiln-stall', w: 1.0 },
        ],
        military_castra: [
          { id: 'legionary-watchpost', w: 3.8 },
          { id: 'smithy-forge-stall', w: 2.6 },
          { id: 'covered-wagon', w: 1.8 },
          { id: 'harbor-cargo-stack', w: 1.5 },
          { id: 'banner-standard', w: 1.6 },
          { id: 'brazier-tripod', w: 1.4 },
          { id: 'trough', w: 1.4 },
        ],
        residential_elite: [
          { id: 'roman-garden-bed', w: 2.6 },
          { id: 'pergola-exedra', w: 2.4 },
          { id: 'plaza-tree-planter', w: 2.2 },
          { id: 'plaza-fountain', w: 1.3 },
          { id: 'exedra-bench', w: 1.8 },
          { id: 'flower-bed-stone', w: 1.6 },
          { id: 'herbalist-apothecary-stall', w: 1.0 },
        ],
        residential_insula: [
          { id: 'laundry-alley-line', w: 2.6 },
          { id: 'bakery-oven-stall', w: 2.0 },
          { id: 'tavern-cluster', w: 1.8 },
          { id: 'herbalist-apothecary-stall', w: 1.4 },
          { id: 'fullery-dye-vats', w: 1.2 },
          { id: 'pergola-exedra', w: 1.4 },
          { id: 'plaza-tree-planter', w: 1.4 },
          { id: 'plaza-fountain', w: 0.9 },
        ],
        village_hamlet: [
          { id: 'well', w: 2.2 },
          { id: 'logs', w: 2.0 },
          { id: 'trough', w: 1.8 },
          { id: 'handcart', w: 1.6 },
          { id: 'beehives', w: 1.4 },
          { id: 'hens', w: 1.6 },
          { id: 'linen-line', w: 1.6 },
          { id: 'jars', w: 1.8 },
          { id: 'sacks', w: 1.4 },
        ],
      }
      const companionsFor = (heroKind: string, policy: PropPolicy): Option[] => {
        if (heroKind === 'bakery-oven-stall') return [{ id: 'sacks', w: 2.4 }, { id: 'handcart', w: 2.0 }, { id: 'produce-baskets', w: 1.6 }, { id: 'trough', w: 1.0 }]
        if (heroKind === 'smithy-forge-stall') return [{ id: 'logs', w: 2.2 }, { id: 'artisan-bench', w: 2.2 }, { id: 'trough', w: 1.6 }, { id: 'handcart', w: 1.4 }]
        if (heroKind === 'potter-kiln-stall') return [{ id: 'amphorae', from: -193, to: 476, w: 2.4 }, { id: 'dolium-jars', w: 2.2 }, { id: 'jars', w: 2.0 }, { id: 'logs', w: 1.4 }]
        if (heroKind === 'fullery-dye-vats') return [{ id: 'dolium-jars', w: 2.0 }, { id: 'sacks', w: 1.8 }, { id: 'produce-baskets', w: 1.8 }, { id: 'bench', w: 1.4 }]
        if (heroKind === 'sculptor-mason-yard') return [{ id: 'artisan-bench', w: 2.2 }, { id: 'handcart', w: 1.8 }, { id: 'bollard-cippus', w: 1.6 }, { id: 'logs', w: 1.4 }]
        if (heroKind === 'harbor-cargo-stack') return [{ id: 'amphorae', from: -193, to: 476, w: 2.4 }, { id: 'barrels', from: 100, to: 700, w: 1.8 }, { id: 'sacks', w: 2.0 }, { id: 'handcart', w: 1.6 }]
        if (heroKind === 'legionary-watchpost') return [{ id: 'brazier-tripod', w: 2.4 }, { id: 'banner-standard', w: 2.0 }, { id: 'trough', w: 1.4 }, { id: 'bench', w: 1.2 }]
        if (heroKind === 'laundry-alley-line') return [{ id: 'produce-baskets', w: 2.2 }, { id: 'bench', w: 1.8 }, { id: 'well', w: 1.2 }, { id: 'planter', w: 1.4 }]
        if (heroKind === 'fishmonger-butcher-stall' || heroKind === 'herbalist-apothecary-stall' || heroKind === 'market-pavilion') {
          return [{ id: 'produce-baskets', w: 2.4 }, { id: 'amphorae', from: -193, to: 476, w: 1.8 }, { id: 'goods-table', w: 1.8 }, { id: 'handcart', w: 1.4 }]
        }
        if (policy === 'ceremonial_plaza' || policy === 'forum_approach' || policy === 'residential_elite') {
          return [{ id: 'urn-olive', w: 2.2 }, { id: 'brazier-tripod', w: 2.0 }, { id: 'exedra-bench', w: 1.8 }, { id: 'flower-bed-stone', w: 1.8 }, { id: 'pigeon-flock', w: 1.6 }, { id: 'roman-lamp-post', w: 1.5 }]
        }
        if (policy === 'village_hamlet') {
          return [{ id: 'jars', w: 2.0 }, { id: 'logs', w: 1.8 }, { id: 'hens', w: 1.4 }, { id: 'moss-cushion', w: 1.8 }]
        }
        return [{ id: 'amphorae', from: -193, to: 476, w: 1.8 }, { id: 'produce-baskets', w: 1.8 }, { id: 'bench', w: 1.6 }, { id: 'brazier-tripod', w: 1.4 }, { id: 'urn-olive', w: 1.4 }, { id: 'moss-cushion', w: 1.6 }]
      }
      const orderedCtx = [...inp.urbanContexts].sort((a, b) => Math.hypot(a.p[0], a.p[1]) - Math.hypot(b.p[0], b.p[1]))
      for (const [ci, spot] of orderedCtx.entries()) {
        if (goods >= LIMIT.goods && furn.n >= LIMIT.furniture) break
        const opts = policyEnsembles[spot.policy]
        if (!opts || !opts.length) continue
        const cr = makeRng(hashString(`${inp.seed}|uctx|${Math.round(spot.p[0])},${Math.round(spot.p[1])}`))
        const isSmallPolicy = spot.policy === 'village_hamlet'
        // One cohesive organic vignette per active spot (skip ~30% so urban aprons & corners breathe naturally!)
        if (!cr.chance(isSmallPolicy ? 0.56 : 0.68)) continue
        const ca = Math.cos(spot.axis), sa = Math.sin(spot.axis)
        const ox = spot.tight ? cr.range(-1.2, 1.2) : cr.range(-4.2, 4.2)
        const oz = spot.tight ? cr.range(-1.2, 1.2) : cr.range(-3.6, 3.6)
        const p: V2 = [spot.p[0] + ox * ca - oz * sa, spot.p[1] + ox * sa + oz * ca]
        const yaw = spot.axis + (cr.int(0, 3) * Math.PI) / 2 + cr.range(-0.34, 0.34)
        const beforeLen = out.length
        const placed = putGround(
          opts,
          spot.life,
          p,
          ground.height(p[0], p[1]) + 0.08,
          yaw,
          cr.range(0.92, 1.06),
          `${inp.seed}|uc-ens|${ci}`,
          isSmallPolicy ? [2.2, 1.8] : [4.4, 3.6],
          [],
          0.28,
        )
        if (placed) {
          goods += placed
          const heroKind = out[beforeLen]?.kind ?? ''
          const heroFp = footprintOf(heroKind, 1.04, [3.6, 2.8])
          const comps = companionsFor(heroKind, spot.policy)
          const subCount = cr.chance(0.28) ? 0 : cr.chance(0.68) ? 1 : 2
          const sideSign = cr.chance(0.5) ? 1 : -1
          for (let si = 0; si < subCount; si++) {
            const ang = yaw + sideSign * (si === 0 ? cr.range(0.65, 1.55) : cr.range(-2.1, -0.95))
            const compOff = Math.max(heroFp[0], heroFp[1]) * 0.5 + cr.range(1.1, 2.4)
            const sp: V2 = [p[0] + Math.cos(ang) * compOff, p[1] + Math.sin(ang) * compOff]
            furn.n += putGround(comps, spot.life, sp, ground.height(sp[0], sp[1]) + 0.06, yaw + cr.range(-0.5, 0.5), cr.range(0.88, 1.04),
              `${inp.seed}|uc-sub|${ci}|${si}`, [1.6, 1.5], [], 0.30)
          }
        } else if (cr.chance(0.42)) {
          const comps = companionsFor('', spot.policy)
          furn.n += putGround(comps, spot.life, p, ground.height(p[0], p[1]) + 0.06, yaw, cr.range(0.88, 1.04),
            `${inp.seed}|uc-sm|${ci}`, [1.6, 1.4], [], 0.30)
        }
      }
    }
  } else if (culture === 'medieval') {
    // --- MEDIEVAL ROME LIVING PIAZZA, GUILD, CHURCH & BORGO CURATION (550 - 1419 CE) ---
    // Brings Medieval Rome alive with colorful guild market stalls, wells, stone benches, barrels, blacksmiths,
    // mason yards, covered wagons, washing lines & pigeon flocks — ZERO classical pagan altars or active aqueduct fountains!
    const medMarketKit: Option[] = [
      { id: 'stall-red', from: 1100, w: 2.2 },
      { id: 'stall-blue', from: 1100, w: 2.0 },
      { id: 'stall-yellow', from: 1100, w: 2.0 },
      { id: 'stall-linen', w: 2.4 },
      { id: 'goods-table', w: 1.8 },
      { id: 'produce-baskets', w: 1.8 },
      { id: 'barrels', w: 1.6 },
      { id: 'sacks', w: 1.6 },
    ]
    const medCraftKit: Option[] = [
      { id: 'smithy-forge-stall', w: 2.0 },
      { id: 'sculptor-mason-yard', w: 1.8 },
      { id: 'artisan-bench', w: 2.4 },
      { id: 'covered-wagon', w: 1.4 },
      { id: 'barrels', w: 1.8 },
      { id: 'logs', w: 1.6 },
      { id: 'handcart', w: 1.6 },
    ]
    const medPiazzaKit: Option[] = [
      { id: 'well', w: 2.2 },
      { id: 'bench', w: 2.6 },
      { id: 'exedra-bench', w: 1.4 },
      { id: 'urn-olive', w: 1.6 },
      { id: 'flower-bed-stone', w: 1.4 },
      { id: 'plaza-tree-planter', w: 1.4 },
      { id: 'pigeon-flock', w: 2.0 },
      { id: 'trough', w: 1.4 },
    ]
    const medResidentialKit: Option[] = [
      { id: 'laundry-alley-line', w: 2.2 },
      { id: 'bench', w: 2.2 },
      { id: 'well', w: 1.6 },
      { id: 'barrels', w: 1.8 },
      { id: 'sacks', w: 1.6 },
      { id: 'produce-baskets', w: 1.8 },
      { id: 'handcart', w: 1.5 },
      { id: 'pigeon-flock', w: 1.4 },
    ]
    // 1. Dress medieval piazzas, churches, noble towers & castles
    for (const sq of inp.squares) {
      if (sq.life.to <= w0 || sq.life.begun >= w1) continue
      if (sq.L < 8 && sq.W < 8) continue
      if (!['church', 'basilica', 'plaza', 'market', 'castle', 'tower', 'palace', 'monastery'].includes(sq.type)) continue
      const mr = makeRng(hashString(`${inp.seed}|med-sq|${sq.id ?? sq.c.join(',')}`))
      const along: V2 = [Math.cos(sq.rot), Math.sin(sq.rot)], across: V2 = [-along[1], along[0]]
      const at = (u: number, v: number): V2 => [sq.c[0] + along[0] * u + across[0] * v, sq.c[1] + along[1] * u + across[1] * v]
      const isMarketSq = sq.type === 'market' || sq.type === 'plaza'
      const kit = isMarketSq ? medMarketKit : medPiazzaKit
      for (const side of [-1, 1]) {
        const outDir: V2 = side > 0 ? across : [-across[0], -across[1]]
        let u = -sq.L / 2 + mr.range(4, 10)
        let mi = 0
        while (u <= sq.L / 2 - 4) {
          mi++
          if (mr.chance(0.58)) {
            const fp = at(u + mr.range(-2.4, 2.4), side * (sq.W / 2 + mr.range(4.2, 8.8)))
            furn.n += putGround(kit, sq.life, fp, ground.height(fp[0], fp[1]) + 0.08, frontTurn(outDir) + mr.range(-0.28, 0.28), mr.range(0.92, 1.04),
              `${inp.seed}|med-edge|${sq.id}|${side}|${mi}`, [2.6, 2.0], ['street'], 0.26)
          }
          u += mr.range(12.5, 25.0)
        }
      }
    }
    // 2. Dress built-fabric-anchored Medieval `urbanContexts` (strictly respecting parks/gardens!)
    if (inp.urbanContexts?.length) {
      const orderedCtx = [...inp.urbanContexts].sort((a, b) => Math.hypot(a.p[0], a.p[1]) - Math.hypot(b.p[0], b.p[1]))
      for (const [ci, spot] of orderedCtx.entries()) {
        if (goods >= LIMIT.goods && furn.n >= LIMIT.furniture) break
        if (spot.policy === 'park_serene' || spot.policy === 'mausoleum_solemn' || spot.policy === 'cemetery_solemn') continue
        const cr = makeRng(hashString(`${inp.seed}|med-uctx|${Math.round(spot.p[0])},${Math.round(spot.p[1])}`))
        if (!cr.chance(0.78)) continue
        const kit = spot.policy.startsWith('market_') ? medMarketKit
          : spot.policy.startsWith('guild_') || spot.policy === 'port_marble_cargo' ? medCraftKit
          : spot.policy === 'ceremonial_plaza' || spot.policy === 'forum_approach' ? medPiazzaKit
          : medResidentialKit
        const yaw = spot.axis + (cr.int(0, 3) * Math.PI) / 2 + cr.range(-0.08, 0.08)
        const placed = putGround(kit, spot.life, spot.p, ground.height(spot.p[0], spot.p[1]) + 0.08, yaw, cr.range(0.90, 1.04),
          `${inp.seed}|med-uc|${ci}`, [2.6, 2.0], [], 0.28)
        if (placed) {
          goods += placed
          const ang = yaw + Math.PI * 0.5
          const sp: V2 = [spot.p[0] + Math.cos(ang) * cr.range(3.2, 4.2), spot.p[1] + Math.sin(ang) * cr.range(3.2, 4.2)]
          furn.n += putGround([{ id: 'barrels', w: 2.0 }, { id: 'sacks', w: 1.8 }, { id: 'produce-baskets', w: 1.8 }, { id: 'bench', w: 1.8 }, { id: 'pigeon-flock', w: 1.4 }],
            spot.life, sp, ground.height(sp[0], sp[1]) + 0.06, yaw, cr.range(0.90, 1.04), `${inp.seed}|med-uc-sub|${ci}`, [1.7, 1.5], [], 0.30)
        }
      }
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
      for (const side of [-1, 1]) {
        const bp = at(4.5, side * 7.5)
        putGround([{ id: 'brazier-tripod', w: 1.8 }, { id: 'banner-standard', w: 1.5 }], g.life, bp, ground.height(bp[0], bp[1]) + 0.1, frontTurn(outward), 1.05,
          `${inp.seed}|gate-std|${g.p.join(',')}|${side}`, [1.8, 1.8], ['street'], 0.24)
        // Customs & Legionary gate-guard watchpost flanking every city gate!
        const gp = at(side > 0 ? 9.5 : -6.5, side * 8.2)
        putGround([{ id: 'legionary-watchpost', w: 3.0 }, { id: 'smithy-forge-stall', w: 0.6 }], g.life, gp, ground.height(gp[0], gp[1]) + 0.08, frontTurn(outward), 1.04,
          `${inp.seed}|gate-guard|${g.p.join(',')}|${side}`, [3.6, 2.8], ['street'], 0.26)
      }
      for (let k = 0; k < 4 && carts.n < LIMIT.traffic; k++) {
        const p = at(gr.range(10, 28), (k % 2 ? 1 : -1) * gr.range(3.5, 9.5))
        carts.n += putGround([{ id: 'covered-wagon', from: -500, to: 1900, w: 1.3 }, { id: 'handcart', from: -500, to: 500, w: 1.5 }, { id: 'ox-cart', from: -600, to: 600, w: 1.4 }], g.life,
          p, ground.height(p[0], p[1]) + 0.1, turn(outward) + gr.range(-0.18, 0.18), 1, `${inp.seed}|gate-cart|${g.p.join(',')}|${k}`,
          [3.4, 1.8], ['street'], 0.22)
      }
      for (let k = 0; k < 5 && goods < LIMIT.goods; k++) {
        const p = at(gr.range(8, 25), (k % 2 ? -1 : 1) * gr.range(3, 10.5))
        goods += putGround(romanCargo, g.life, p, ground.height(p[0], p[1]) + 0.1, turn(along), gr.range(0.88, 1.08),
          `${inp.seed}|gate-goods|${g.p.join(',')}|${k}`, [2.4, 1.7], ['street'], 0.24)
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

  // --- curated Roman parks, imperial horti, sacred groves & funerary cemeteries ---------------------------------------
  // Serene, widely spaced classical garden follies & funerary stones strictly avoiding buildings, walls, and mausolea
  // — NEVER bakeries, potter kilns, smithies, laundries, or commercial stalls!
  const romanParkFocal: Option[] = [
    { id: 'exedra-bench', w: 3.0 },
    { id: 'statue-marble', w: 2.2 },
    { id: 'pergola-exedra', w: 1.4 },
    { id: 'urn-olive', w: 2.4 },
    { id: 'flower-bed-stone', w: 1.8 },
    { id: 'plaza-fountain', w: 0.7 },
    { id: 'fountain', w: 0.9 },
  ]
  const romanCemeteryOpts: Option[] = [
    { id: 'votive-altar', w: 2.8 },
    { id: 'bollard-cippus', w: 2.6 },
    { id: 'urn-olive', w: 2.2 },
    { id: 'exedra-bench', w: 1.4 },
    { id: 'brazier-tripod', w: 1.0 },
  ]
  for (const pk of inp.parks) {
    if (furn.n >= LIMIT.furniture) break
    if (pk.kind === 'pasture' || pk.kind === 'meadow' || pk.kind === 'field' || pk.kind === 'vineyard' || pk.kind === 'forest') continue
    const box = orientedBox(pk.pts)
    const pr = makeRng(hashString(`${inp.seed}|park-curate|${pk.id ?? pk.pts[0]?.join(',')}`))
    const isCemetery = pk.kind === 'cemetery'
    const step = isCemetery ? 34 : 44
    const placedHere: V2[] = []
    for (let u = -box.L / 2 + 16; u <= box.L / 2 - 16 && furn.n < LIMIT.furniture; u += step) {
      for (let v = -box.W / 2 + 16; v <= box.W / 2 - 16 && furn.n < LIMIT.furniture; v += step) {
        if (!pr.chance(isCemetery ? 0.52 : 0.46)) continue
        const uu = u + pr.range(-10, 10), vv = v + pr.range(-10, 10)
        const p: V2 = [box.c[0] + uu * Math.cos(box.rot) - vv * Math.sin(box.rot), box.c[1] + uu * Math.sin(box.rot) + vv * Math.cos(box.rot)]
        if (!near(p, 1.35) || !pointInPolygon(p, pk.pts)) continue
        if (placedHere.some(q => dist(q, p) < (isCemetery ? 26 : 36))) continue
        const yaw = box.rot + (pr.int(0, 3) * Math.PI) / 2 + pr.range(-0.18, 0.18)
        const opts = classicalCity ? (isCemetery ? romanCemeteryOpts : romanParkFocal) : [{ id: 'bench' }]
        const beforeLen = out.length
        const n = putGround(opts, pk.life, p, ground.height(p[0], p[1]) + 0.04, yaw, pr.range(0.92, 1.08),
          `${inp.seed}|pk|${pk.id ?? ''}|${Math.round(p[0])},${Math.round(p[1])}`, [3.4, 2.8], [], 0.24, o => o.kind === 'green')
        if (n) {
          furn.n += n
          placedHere.push(p)
          const mainKind = out[beforeLen]?.kind ?? ''
          // Quiet companion olive urn or stone bench paired with a focal pergola/fountain/statue
          if (classicalCity && !isCemetery && (mainKind === 'pergola-exedra' || mainKind === 'plaza-fountain' || mainKind === 'statue-marble')) {
            const ang = yaw + Math.PI * 0.5
            const sp: V2 = [p[0] + Math.cos(ang) * 3.8, p[1] + Math.sin(ang) * 3.8]
            if (pointInPolygon(sp, pk.pts)) {
              furn.n += putGround([{ id: 'urn-olive', w: 2.2 }, { id: 'bench', w: 1.8 }], pk.life, sp, ground.height(sp[0], sp[1]) + 0.04,
                yaw + Math.PI, 0.96, `${inp.seed}|pk-sub|${Math.round(sp[0])},${Math.round(sp[1])}`, [1.6, 1.4], [], 0.26, o => o.kind === 'green')
            }
          }
        }
      }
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
            : [{ id: 'hedge', w: 3.4 }, { id: 'fence-wattle', w: 0.9, to: 1850 }, { id: 'wall-stone', from: -500, w: 0.65 }]
  let herdN = 0, fenceN = 0
  const parcels = [...inp.parcels].sort((a, b) => Math.hypot(...a.c) - Math.hypot(...b.c))
  for (const [pi, pc] of parcels.entries()) {
    const pkey = `${inp.seed}|parcel${pi}`
    const pr = makeRng(hashString(pkey))
    const cs = Math.cos(pc.rot), sn = Math.sin(pc.rot)
    const at = (u: number, v: number): V2 => [pc.c[0] + u * cs - v * sn, pc.c[1] + u * sn + v * cs]
    const corner = (i: number): V2 => at((i === 0 || i === 3 ? -1 : 1) * pc.w / 2, (i < 2 ? -1 : 1) * pc.d / 2)
    // Natural Mediterranean hillside borders: soft organic broken hedgerows & occasional low dry-stone wall runs
    // along 1-2 contour edges — NEVER rigid 4-cornered wireframe rectangles stamped randomly over open hills!
    const fenced = pc.kind === 'pasture' ? 0.30 : pc.kind === 'olive' || pc.kind === 'orchard' || pc.kind === 'vineyard' ? 0.24 : pc.kind === 'field' ? 0.22 : 0
    if (fenceN < LIMIT.fences && pr.chance(fenced)) {
      const startEdge = pr.int(0, 3)
      const edgeCount = pr.chance(0.55) ? 1 : 2
      for (let ei = 0; ei < edgeCount; ei++) {
        const e = (startEdge + ei) % 4
        const a = corner(e), b = corner((e + 1) % 4)
        const len = dist(a, b), d: V2 = [(b[0] - a[0]) / len, (b[1] - a[1]) / len]
        const n = Math.floor(len / 4.4)
        for (let k = 1; k < n - 1; k++) {
          if (!pr.chance(0.72)) continue
          const m: V2 = [a[0] + d[0] * (k * 4.4 + 2.2), a[1] + d[1] * (k * 4.4 + 2.2)]
          const l = inp.lifeAt(m)
          if (!l) continue
          fenceN += put(fenceOpts, { ...pc.life, to: Math.min(pc.life.to, l.to) }, m, ground.height(m[0], m[1]) - 0.06, turn(d), pr.range(0.9, 1.1), `${pkey}|fence`)
        }
      }
    }
    if ((pc.kind === 'pasture' || (pc.kind === 'field' && pr.chance(0.18))) && herdN < LIMIT.herds) {
      // a flock or a herd, grazing on pastures or fallow arable stubble
      const n = Math.max(4, Math.min(22, Math.round((pc.w * pc.d) / 420)))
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
    } else if (pc.kind === 'field' && pr.chance(0.58)) {
      // Clustered hayricks & harvest stacks clearly readable at 300 m
      const rickC: V2 = [pr.range(-pc.w / 3, pc.w / 3), pr.range(-pc.d / 3, pc.d / 3)]
      for (let i = 0, n = pr.int(2, 4); i < n; i++) {
        const p = at(rickC[0] + pr.range(-7, 7), rickC[1] + pr.range(-6, 6))
        const l = inp.lifeAt(p)
        if (l) put([{ id: 'haystack', from: preContact }], { ...pc.life, to: Math.min(pc.life.to, l.to) }, p, ground.height(p[0], p[1]) - 0.1, pr() * 6.28, pr.range(1.25, 1.85))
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
        : culture === 'prehistoric' ? [{ id: 'farmhouse-mud' }]
        : [{ id: 'farmhouse-stone' }]
  const barnOpts: Option[] = nordic ? [{ id: 'barn-timber', from: Math.max(preContact, 700) }] : dry ? [{ id: 'hay-shed', w: 0.3 }, { id: null }] : [{ id: 'hay-shed' }]
  let farms = 0
  for (const [pi, pc] of parcels.entries()) {
    if (farms >= LIMIT.farms) break
    // Enable authentic Roman villae rusticae / farmsteads, barns, tracks & paddocks on arable Italian fields too!
    const arable = pc.kind === 'field' || pc.kind === 'paddy'
    if (pc.kind !== 'pasture' && pc.kind !== 'meadow' && !(arable && (dry || region === 'italy' || region === 'china' || region === 'mexico' || region === 'japan'))) continue
    const core = Math.hypot(...pc.c) / R
    if (core > 1.7 || pc.w < 50 || pc.d < 34) continue
    if (culture === 'prehistoric' && core < 0.22) continue
    const fr = makeRng(hashString(`${inp.seed}|farm${pi}`))
    if (!fr.chance(core < 1.2 ? 0.55 : 0.3)) continue
    const cs = Math.cos(pc.rot), sn = Math.sin(pc.rot)
    // the farm at one end of the parcel, its paddock beside it
    const end = fr() < 0.5 ? -1 : 1
    const at = (u: number, v: number): V2 => { const uu = end * (pc.w / 2 - u), vv = v; return [pc.c[0] + uu * cs - vv * sn, pc.c[1] + uu * sn + vv * cs] }
    // (laid out tight round the yard, as the comparanda's farms are: the house and the barn facing each other across
    // it, the gardens and the orchard behind the house, the hay by the barn)
    const isPrehistoric = culture === 'prehistoric'
    const spots: [string, Option[], number, number, number][] = [
      ['house', houseOpts, 10, -8, 0],
      ['yard', isPrehistoric ? [{ id: 'logs' }] : [{ id: 'farmyard' }], 17, 0, 0],
      ['barn', barnOpts, 22, 9, Math.PI / 2],
      ['garden', [{ id: 'kitchen-garden' }], 5, 9, Math.PI / 2],
      ['garden2', [{ id: 'kitchen-garden' }], 12, 13.5, 0],
      ['trough', [{ id: 'trough' }], 19, 3, 0],
      ['bees', dry ? [{ id: null }] : [{ id: 'beehives' }], 3, -14, 0],
      ['cart', [{ id: 'hay-cart', from: preContact }, { id: 'ox-cart', w: 0.5, from: preContact }], 21, -5, 0.4],
      ['hens', [{ id: 'hens' }, ...(region === 'mexico' ? [{ id: 'turkeys', w: 2 }] : [])], 14, -1, 0],
      ['dog', [{ id: 'dog' }], 17, -3, 1],
      ['logs', dry ? [{ id: null }] : [{ id: 'logs' }], 4, -6, 0],
      ['line', isPrehistoric ? [{ id: 'jars' }] : [{ id: dry || region === 'italy' ? 'linen-line' : 'washing-line' }], 3, 1, Math.PI / 2],
      ['hay1', dry ? [{ id: null }] : [{ id: 'haystack', from: preContact }], 29, 13, 0],
      ['hay2', dry ? [{ id: null }] : [{ id: 'haystack', from: preContact }], 31, 5, 0],
      // (the shaduf on the Nile and the Euphrates; the Levant's farms drew on cisterns and wells)
      ['extra', isPrehistoric ? [{ id: 'haystack' }] : region === 'italy' || region === 'france' ? [{ id: 'dovecote' }] : region === 'levant' ? [{ id: 'well' }] : dry ? [{ id: 'shaduf' }] : [{ id: 'haystack', from: preContact }, { id: 'washing-line', w: 0.6 }], 24, 8, 0],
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
    // Soft organic paddock hedgerow (broken timber/hedge edges — never harsh white stone rectangles!)
    const paddockFenceOpts: Option[] = [{ id: 'hedge', w: 2.4 }, { id: 'fence-wattle', w: 1.8 }]
    const pw = Math.min(30, pc.w * 0.42), pd = Math.min(22, pc.d * 0.5), pu = 34 + pw / 2
    const pk = (u: number, v: number) => at(pu + u, v)
    for (const [a, b] of [[[-pw / 2, -pd / 2], [pw / 2, -pd / 2]], [[pw / 2, -pd / 2], [pw / 2, pd / 2]], [[pw / 2, pd / 2], [-pw / 2, pd / 2]], [[-pw / 2, pd / 2], [-pw / 2, -pd / 2]]] as [V2, V2][]) {
      const len = dist(a, b), n = Math.max(1, Math.floor(len / 4.4))
      for (let k = 0; k < n; k++) {
        if (a[0] === -pw / 2 && b[0] === -pw / 2 && k === Math.floor(n / 2)) continue // the gate toward the yard
        if (!fr.chance(0.76)) continue
        const t = (k + 0.5) / n
        const p = pk(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
        const pa = pk(a[0], a[1]), pb = pk(b[0], b[1])
        const l = inp.lifeAt(p)
        if (l) put(paddockFenceOpts, { ...pc.life, to: Math.min(pc.life.to, l.to) }, p, ground.height(p[0], p[1]) - 0.05, turn([pb[0] - pa[0], pb[1] - pa[1]]), 0.92, `${inp.seed}|farm${pi}|fence`)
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
  // Blend lush flowering Mediterranean `bush` alongside `bush-dry` so parks, meadows & hedgerows aren't 99% dry scrub!
  const bushOpts: Option[] = dryShare >= 0.75 ? [{ id: 'bush-dry' }]
    : dryShare > 0.35 ? [{ id: 'bush', w: 0.45 }, { id: 'bush-dry', w: 0.55 }]
      : [{ id: 'bush', w: 0.85 }, { id: 'bush-dry', w: 0.15 }]
  let cover = 0
  const scatter = (opts: Option[], life: Life, c: V2, w: number, d: number, rot: number, n: number, key: string) => {
    const cr = makeRng(hashString(key))
    for (let i = 0; i < n && cover < LIMIT.cover; i++) {
      const u = cr.range(-w / 2, w / 2), v = cr.range(-d / 2, d / 2)
      const p: V2 = [c[0] + u * Math.cos(rot) - v * Math.sin(rot), c[1] + u * Math.sin(rot) + v * Math.cos(rot)]
      const l = inp.lifeAt(p)
      if (!l) continue
      cover += put(opts, { ...life, to: Math.min(life.to, l.to) }, p, ground.height(p[0], p[1]) - 0.05, cr() * 6.28, cr.range(0.68, 1.18), `${key}|${i}`)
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
      scatter([{ id: 'tuft-dry', w: 2 }, ...bushOpts], pc.life, pc.c, pc.w, pc.d, pc.rot, Math.min(60, Math.round(area / 120)), key)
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
          if (l) cover += put(bushOpts, { ...pc.life, to: Math.min(pc.life.to, l.to) }, p, ground.height(p[0], p[1]) - 0.1, br() * 6.28, br.range(0.75, 1.25))
        }
      }
    }
  }
  // the parks, gardens & wetlands: lush Tiny Glade grass tufts/wildflowers in parks; naturally clumped reeds/sedge/bushes in marshes
  for (const [i, pk] of inp.parks.entries()) {
    const box = orientedBox(pk.pts)
    const isMarsh = pk.kind === 'marsh'
    const n = Math.min(isMarsh ? 220 : 420, Math.round((box.L * box.W) / (isMarsh ? 130 : 54)))
    const cr = makeRng(hashString(`${inp.seed}|park${i}`))
    if (isMarsh) {
      // Natural wetland tufts grow in reed-beds & willow-edge clumps separated by open damp meadow/water clearings
      const clusters = Math.max(4, Math.min(18, Math.round(n / 12)))
      for (let cl = 0; cl < clusters && cover < LIMIT.cover; cl++) {
        const cu = cr.range(-box.L * 0.44, box.L * 0.44), cv = cr.range(-box.W * 0.44, box.W * 0.44)
        const cc: V2 = [box.c[0] + cu * Math.cos(box.rot) - cv * Math.sin(box.rot), box.c[1] + cu * Math.sin(box.rot) + cv * Math.cos(box.rot)]
        if (!pointInPolygon(cc, pk.pts)) continue
        const clumpR = cr.range(3.5, 9.5)
        const members = cr.int(6, 15)
        const marshKind = cr.chance(0.65) ? 'reeds' : cr.chance(0.55) ? 'bush' : 'moss-cushion'
        for (let m = 0; m < members && cover < LIMIT.cover; m++) {
          const ang = cr() * Math.PI * 2, rad = Math.sqrt(cr()) * clumpR
          const p: V2 = [cc[0] + Math.cos(ang) * rad, cc[1] + Math.sin(ang) * rad]
          if (!pointInPolygon(p, pk.pts)) continue
          const opts = cr.chance(0.75) ? [{ id: marshKind }] : [{ id: 'reeds' }]
          cover += put(opts, pk.life, p, ground.height(p[0], p[1]) - 0.12, cr() * 6.28, cr.range(0.68, 1.15))
        }
      }
      continue
    }
    for (let k = 0; k < n && cover < LIMIT.cover; k++) {
      const u = cr.range(-box.L / 2, box.L / 2), v = cr.range(-box.W / 2, box.W / 2)
      const p: V2 = [box.c[0] + u * Math.cos(box.rot) - v * Math.sin(box.rot), box.c[1] + u * Math.sin(box.rot) + v * Math.cos(box.rot)]
      if (!pointInPolygon(p, pk.pts)) continue
      const opts = cr.chance(0.14) ? [{ id: 'bush', w: 0.75 }, { id: 'bush-dry', w: 0.25 }] : cr.chance(0.24) ? flowerOpts : cr.chance(0.18) ? [{ id: 'moss-cushion' }] : tuftOpts
      cover += put(opts, pk.life, p, ground.height(p[0], p[1]) - 0.04, cr() * 6.28, cr.range(0.72, 1.18))
    }
  }
  // reeds & mossy bank cushions along riverbanks and lakes, skipping busy quays & bridge approaches
  let reeds = 0
  for (const w of inp.waters) {
    if (reeds >= LIMIT.reeds) break
    const pts = w.kind === 'river' ? null : w.pts
    if (w.kind === 'river') {
      for (const s of resample(w.pts, 6.5)) {
        if (reeds >= LIMIT.reeds) break
        const core = Math.hypot(...s.p) / R
        if (core < 0.22 || core > 1.65 || !rng.chance(0.45)) continue
        const n: V2 = [-s.dir[1], s.dir[0]]
        for (const side of [1, -1]) {
          if (!rng.chance(0.65)) continue
          const off = w.width / 2 - rng.range(0.4, 2.2)
          const p: V2 = [s.p[0] + n[0] * side * off, s.p[1] + n[1] * side * off]
          if (blocked(p)) continue
          reeds += put([{ id: 'reeds' }], w.life, p, w.y - 0.18, rng() * 6.28, rng.range(0.95, 1.55))
          if (rng.chance(0.45)) {
            const mp: V2 = [s.p[0] + n[0] * side * (w.width / 2 + rng.range(0.6, 2.2)), s.p[1] + n[1] * side * (w.width / 2 + rng.range(0.6, 2.2))]
            if (!ground.wet(mp[0], mp[1]) && !blocked(mp)) {
              cover += put([{ id: 'moss-cushion' }], w.life, mp, ground.height(mp[0], mp[1]) - 0.02, rng() * 6.28, rng.range(0.70, 1.12))
            }
          }
        }
      }
    } else if (pts) {
      for (let e = 0; e < pts.length && reeds < LIMIT.reeds; e++) {
        const a = pts[e], b = pts[(e + 1) % pts.length]
        const len = dist(a, b)
        if (len < 1) continue
        const d: V2 = [(b[0] - a[0]) / len, (b[1] - a[1]) / len]
        const stepM = w.marsh ? 4.2 : 8
        for (let t = rng.range(0, stepM); t < len; t += stepM) {
          const p0: V2 = [a[0] + d[0] * t, a[1] + d[1] * t]
          const core = Math.hypot(...p0) / R
          if (!w.marsh && (core < 0.45 || core > 1.6 || !rng.chance(0.3))) continue
          if (w.marsh && !rng.chance(0.78)) continue
          let inn: V2 = [-d[1], d[0]]
          if (!pointInPolygon([p0[0] + inn[0] * 3, p0[1] + inn[1] * 3], pts)) inn = [d[1], -d[0]]
          const p: V2 = [p0[0] + inn[0] * rng.range(-1.8, 2.6), p0[1] + inn[1] * rng.range(-1.8, 2.6)]
          reeds += put([{ id: 'reeds' }], w.life, p, w.y - 0.16, rng() * 6.28, rng.range(1.05, 1.7))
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
      // Never stamp flat polygonal brown octagon farmyard.glb mats inside Iron Age prehistoric villages
      if (s.culture !== 'prehistoric' && inp.culture !== 'prehistoric') {
        put([{ id: 'farmyard' }], s.life, [s.x, s.z], ground.height(s.x, s.z) - 0.03, s.r, 0.45)
      }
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
      : s.culture === 'prehistoric' ? [
          { id: 'logs', w: 2.6 },
          { id: 'jars', w: 2.2 },
          { id: 'sacks', w: 1.6 },
          { id: 'haystack', w: 1.4 },
          { id: 'fence-wattle', w: 1.8 },
        ]
      : s.culture === 'roman' ? [
          { id: 'laundry-alley-line', w: 2.6 },
          { id: 'pergola-exedra', w: 1.6 },
          { id: 'roman-garden-bed', w: 1.5 },
          { id: 'well', w: 1.3 },
          { id: 'bench', w: 1.4 },
          { id: 'linen-line', w: 1.4 },
          { id: 'planter', w: 1.4 },
        ]
      : MEDITERRANEAN.includes(s.culture) ? [{ id: 'linen-line' }] : [{ id: 'washing-line' }]
    yards += s.culture === 'roman' && s.slot === 'yard'
      ? putGround(opts, s.life, [s.x, s.z], ground.height(s.x, s.z) + 0.08, s.r, 0.96, `${inp.seed}|y${s.x.toFixed(1)},${s.z.toFixed(1)}`, [3.6, 2.8], [], 0.28)
      : put(opts, s.life, [s.x, s.z], ground.height(s.x, s.z) + 0.1, s.r, 1, `${inp.seed}|y${s.x.toFixed(1)},${s.z.toFixed(1)}`)
  }
  void north
  return out
}
