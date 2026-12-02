// A city plan: what the city agent writes (scene.city) and the generator turns into a low-poly or
// voxel city. Coordinates are [latitude, longitude]; heights and sizes are meters.
//
// A plan can cover the city's whole history (a timeline): every feature says when it stood, so the
// city can be shown in any year from its founding to projections of its future. Years are integers,
// negative before Christ (-753 is 753 BC).

export type LatLng = [number, number]
export type CityStyle = 'lowpoly' | 'voxel'

/** When a feature stood. Without dates it stands through the whole timeline. */
export interface Dated {
  /** the first year it stood: built, laid out, founded, or first attested */
  from?: number
  /** construction began: it is shown rising between this year and `from` */
  begun?: number
  /** the year it fell into ruin: shown ruined from then until `to` */
  ruin?: number
  /** the year it was gone: destroyed, demolished, buried or built over; absent if it still stands */
  to?: number
  /** how firm the dates are */
  dating?: Dating
  /** the evidence for the dates, e.g. "dedicated AD 80 by Titus (Suetonius, Titus 7)" */
  dating_note?: string
  /** the evidence for where it stands and how it runs, where the layout audit corrected it */
  placement_note?: string
}
export type Dating = 'documented' | 'approximate' | 'conjectural'

export type Biome =
  | 'mediterranean' | 'temperate' | 'continental' | 'desert' | 'steppe' | 'tropical' | 'subtropical' | 'highland'
  | 'boreal'

export type Culture =
  | 'prehistoric' | 'roman' | 'greek' | 'egyptian' | 'mesopotamian' | 'levantine' | 'persian' | 'indian'
  | 'east_asian' | 'mesoamerican' | 'andean' | 'native_american' | 'byzantine' | 'islamic' | 'ottoman' | 'medieval'
  | 'renaissance' | 'early_modern' | 'industrial' | 'modern' | 'future'

export const LANDMARK_TYPES = [
  'temple', 'round_temple', 'amphitheater', 'circus', 'theater', 'odeon', 'stadium', 'hippodrome', 'forum', 'agora',
  'plaza', 'basilica', 'baths', 'gymnasium', 'palace', 'domus', 'insula', 'aqueduct', 'bridge', 'triumphal_arch',
  'gate', 'column', 'obelisk', 'statue', 'fountain', 'nymphaeum', 'shrine', 'altar', 'pyramid', 'step_pyramid',
  'ziggurat', 'church', 'cathedral', 'mosque', 'synagogue', 'pagoda', 'monastery', 'tower', 'castle', 'fortress',
  'lighthouse', 'market', 'stoa', 'portico', 'warehouse', 'harbor', 'dock', 'tomb', 'mausoleum', 'library', 'school',
  'barracks', 'granary', 'mill', 'well', 'town_hall', 'skyscraper', 'station', 'arena', 'monument', 'building',
  'villa', 'house', 'hut', 'ruins', 'colonnade', 'stairs', 'museum', 'hospital', 'university', 'factory', 'mole',
] as const
export type LandmarkType = (typeof LANDMARK_TYPES)[number]

export const ORDERS = ['doric', 'ionic', 'corinthian', 'tuscan', 'composite', 'egyptian', 'none'] as const
export type Order = (typeof ORDERS)[number]

export const MATERIALS = [
  'marble', 'travertine', 'limestone', 'tufa', 'brick', 'concrete', 'mudbrick', 'granite', 'sandstone', 'wood',
  'plaster', 'glass', 'steel',
] as const
export type Material = (typeof MATERIALS)[number]

export interface WaterBody extends Dated {
  id: string
  name?: string
  /** river and canal: a centerline with width_m (or the plan's legacy width); lake, sea and harbor: an outline */
  kind: 'river' | 'canal' | 'lake' | 'sea' | 'harbor'
  points: LatLng[]
  width_m?: number
  width?: number
  /** banks walled in stone (quays, embankments) */
  embanked?: boolean
}

/** Ground that stood above the water in its years and is under it today (a subsided shore, an island the sea took) */
export interface LandArea extends Dated {
  id: string
  name?: string
  points: LatLng[]
  /** how far it stood above the sea (inland, above the lowest ground under it); default 1.5 */
  height_m?: number
}

export interface Street extends Dated {
  id: string
  name?: string
  kind?: 'avenue' | 'street' | 'lane' | 'road' | 'stairs'
  width_m?: number
  points: LatLng[]
  paved?: boolean
  /** what it is paved with */
  surface?: 'basalt' | 'stone' | 'cobble' | 'brick' | 'gravel' | 'dirt' | 'asphalt'
  /** lined with trees */
  trees?: boolean
}

export interface Wall extends Dated {
  id: string
  name?: string
  points: LatLng[]
  closed?: boolean
  height_m?: number
  thickness_m?: number
  towers_every_m?: number
  material?: Material
  gates?: ({ name?: string; at: LatLng } & Dated)[]
}

export type DistrictUse =
  | 'residential' | 'commercial' | 'civic' | 'religious' | 'industrial' | 'port' | 'military'
  | 'palace' | 'slum' | 'garden' | 'farmland' | 'market'

export interface District extends Dated {
  id: string
  name?: string
  points: LatLng[]
  use?: DistrictUse
  /** whose houses: defaults to the culture of the era */
  culture?: Culture
  /** 0..1: how built up the blocks are */
  density?: number
  /** 0..1: poor to rich, which picks house types */
  wealth?: number
  /** typical number of floors */
  floors?: number
  street_spacing_m?: number
  street_pattern?: 'grid' | 'organic' | 'none'
  /** what its own streets are surfaced with, where the culture's usual paving is wrong (Londinium's were gravel) */
  street_surface?: Street['surface']
  /** 0..1: trees in its courtyards, gardens and streets */
  trees?: number
  /** rebuilt house by house in a later style between two years (Georgian streets in Victorian brick): its houses are
   * replaced each at its own moment, in the culture of the time unless given, with these floors, use or density */
  rebuilt?: { from: number; to: number; culture?: Culture; floors?: number; use?: District['use']; density?: number; roof?: District['roof'] }
  /** the roofs of its houses where the culture's usual ones are wrong: Paris's mansards */
  roof?: 'mansard' | 'pitched' | 'flat' | 'stepped'
  /** from this year today's footprints stand for its houses, where the plan's osm_from is too late for it (a quarter
   * rebuilt by 1870 whose buildings are still there) */
  osm_from?: number
  /** today's footprints go up (and its old houses come down) one by one between osm_from and this year (default: the
   * end of its rebuilding, or osm_from) */
  osm_until?: number
}

export interface Landmark extends Dated {
  id: string
  name: string
  type: LandmarkType
  /** its roof's colour where the era's palette is wrong (the lead of St Paul's, the slate of Paris's churches) */
  roof_color?: string
  /** whose architecture: defaults to the culture of the era it was built in */
  culture?: Culture
  /** the style within it, e.g. "romanesque", "gothic", "baroque", "art deco" */
  style?: string
  at?: LatLng
  footprint?: LatLng[]
  /** line landmarks (aqueduct, bridge, mole, stoa): the path they follow */
  points?: LatLng[]
  length_m?: number
  width_m?: number
  height_m?: number
  /**
   * compass bearing the building faces (0 north, 90 east): its long axis, pointing from the back to the
   * front — a temple whose portico faces north is 0. For a building without a front, its long axis.
   */
  rotation_deg?: number
  /** which face its main door is in, where its type does not say: a short end, its length running back from the door
   * (a Christian basilica, a church), or a long side (a Roman civic basilica, a stoa, a palace) */
  entrance?: 'end' | 'side'
  color?: string
  /** column order of a classical building */
  order?: Order
  /** what its walls are faced with */
  material?: Material
  /** number of columns across the front (temples, porticoes) */
  columns?: number
  roof?: 'gable' | 'hip' | 'flat' | 'dome' | 'vault' | 'none'
  /** stories, or tiers of arcades (an amphitheater's four) */
  levels?: number
  /** towers, minarets or campaniles standing with it */
  towers?: number
  dome_diameter_m?: number
  /** churches: where the tower stands — beside the front (an Italian campanile, the default), on the west front (an
   * English parish church, most of Wren's), or over the crossing (Old St Paul's, Salisbury) */
  tower_at?: 'side' | 'west' | 'crossing'
  /** churches: the tower's own height, and the top of its spire or steeple above the ground */
  tower_height_m?: number
  spire_height_m?: number
  description?: string
  source?: string
  /** dated structure from Wikidata this came from */
  wikidata?: string
  /** ids of the plan's sources for it */
  cite?: string[]
}

export interface Building extends Dated {
  id?: string
  name?: string
  footprint: LatLng[]
  height_m?: number
  levels?: number
  roof?: 'flat' | 'gable' | 'hip' | 'dome' | 'mansard'
  color?: string
  /** its roof's color where the era's mix of tile and slate is wrong (the slate of the places royales) */
  roof_color?: string
  /** where its foot stands above the water or ground under it (houses on a bridge's deck) */
  base_m?: number
}

export interface Green extends Dated {
  id: string
  name?: string
  kind: 'park' | 'garden' | 'grove' | 'field' | 'vineyard' | 'orchard' | 'meadow' | 'forest' | 'pasture' | 'marsh' | 'scrub' | 'cemetery'
  points: LatLng[]
  /** what grows there, from TREE_KINDS */
  trees?: TreeKind[]
}

export const TREE_KINDS = [
  'stone_pine', 'cypress', 'olive', 'holm_oak', 'oak', 'apple', 'plane', 'poplar', 'willow', 'elm', 'beech', 'birch', 'fir',
  'spruce', 'larch', 'cedar', 'date_palm', 'fan_palm', 'tamarisk', 'acacia', 'fig', 'sycamore_fig', 'citrus',
  'cherry', 'maple', 'ginkgo', 'bamboo', 'japanese_pine', 'mulberry', 'chestnut', 'linden', 'ahuehuete', 'ceiba',
  'jacaranda', 'eucalyptus', 'shrub',
] as const
export type TreeKind = (typeof TREE_KINDS)[number]

export interface PopulationRole {
  role: string
  share: number
}

export interface Population {
  /** how many people the city had; the simulation shows a sample of them */
  total: number
  roles?: PopulationRole[]
}

export interface Terrain {
  /** side of the square grid centered on the city center, in meters */
  size_m: number
  /** points per side */
  n: number
  /** n*n heights in meters, row 0 at the north edge, column 0 at the west edge */
  heights: number[]
}

export interface BaseMap extends Dated {
  id?: string
  kind: 'terrain' | 'old_map'
  /** an XYZ tile URL template ({z}/{x}/{y}) for a georeferenced old map */
  url?: string
  /** or one image (an uploaded map), stretched between its corners */
  image?: string
  /** the image's corners: [[south, west], [north, east]] */
  bounds?: [LatLng, LatLng]
  title?: string
  /** the year the map shows */
  year?: number
  attribution?: string
  opacity?: number
}

export type SourceKind =
  | 'ancient_text' | 'archive' | 'map' | 'excavation' | 'survey' | 'scholarship' | 'reconstruction' | 'dataset'
  | 'reference' | 'web' | 'upload'

export interface Source {
  /** what features cite it by */
  id?: string
  title: string
  url?: string
  author?: string
  /** published, or the year an old map shows */
  year?: number
  kind?: SourceKind
  note?: string
  /** opened by the agent through its tools */
  consulted?: boolean
  /** known but not consulted, so listed without a link */
  background?: boolean
}

/** A period with its own look: the houses, people and countryside of a culture */
export interface Era {
  id: string
  name: string
  from: number
  to: number
  culture: Culture
  summary?: string
  /** a base map (by id) that shows the city in this era */
  base_map?: string
  /** the land around the city: shares of each kind of land cover (they need not sum to 1) */
  countryside?: Partial<Record<CountrysideKind, number>>
  /** the trees most planted or growing wild in this era */
  trees?: TreeKind[]
  /** the city's own colors in this era, where they differ from its culture's (hex): house walls and roofs */
  palette?: { walls?: string[]; roofs?: string[] }
}
export type CountrysideKind =
  | 'field' | 'pasture' | 'vineyard' | 'orchard' | 'olive' | 'forest' | 'marsh' | 'scrub' | 'desert' | 'paddy' | 'suburb'

export interface PopulationEstimate {
  year: number
  /** the best estimate of the people living in the city itself */
  value: number
  low?: number
  high?: number
  /** a source id, or its title */
  source?: string
  note?: string
  /** a projection of the future, not history */
  projection?: boolean
}

export type EventKind =
  | 'founding' | 'construction' | 'destruction' | 'fire' | 'flood' | 'earthquake' | 'eruption' | 'war' | 'siege'
  | 'sack' | 'plague' | 'famine' | 'migration' | 'political' | 'religious' | 'cultural' | 'renewal' | 'projection'
  | 'other'

export interface CityEvent {
  year: number
  /** the last year of an event that lasted */
  to?: number
  title: string
  kind: EventKind
  summary?: string
  at?: LatLng
  radius_m?: number
  /** ids of the features it made, changed or unmade */
  features?: string[]
  cite?: string[]
}

export interface Timeline {
  /** the first and last years the city can be shown in */
  start: number
  end: number
  /** the year it opens at */
  default: number
  /** years after this are projections, not history */
  present?: number
  eras: Era[]
  population?: PopulationEstimate[]
  events?: CityEvent[]
}

export interface CityPlan {
  version?: number
  name: string
  year?: number
  era?: string
  culture: Culture
  style: CityStyle
  center: LatLng
  radius_m: number
  description?: string
  seed?: number
  terrain?: Terrain
  base_map?: BaseMap
  water?: WaterBody[]
  land?: LandArea[]
  streets?: Street[]
  walls?: Wall[]
  districts?: District[]
  landmarks?: Landmark[]
  buildings?: Building[]
  greenery?: Green[]
  population?: Population
  sources?: Source[]
  /** build houses in the parts of the city no district covers (default true) */
  fill_gaps?: boolean
  /** the city through time; without one the plan shows a single moment */
  timeline?: Timeline
  /** old maps of different years: the one for the era shown is draped on request */
  base_maps?: BaseMap[]
  /** the natural setting: which trees and ground colors fit */
  biome?: Biome
  /** from this year, houses are today's OpenStreetMap footprints, dated by the district they stand in */
  osm_from?: number
  /** today's footprints taller than this are dated from the 1950s by their height (default 40 m; lower where the old
   * city's height limits were lower, as in Paris) */
  tall_from_m?: number
  /** where those footprints are (a static file the client loads when it shows those years) */
  osm_buildings?: { url: string; count: number }
  /** heights of the land around the city out to the horizon (coarse; filled in by the server) */
  far_terrain?: Terrain
}
