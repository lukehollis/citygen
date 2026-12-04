// Regional Campagna & Hinterland Landscape Engine:
// Single source of truth for macro forested/agricultural zones, era-evolving land cover,
// continuing rivers & Tyrrhenian Sea, continuous consular highways from city gates to distant
// cities, extramural settlements (continentia aedificia, bridges, pilgrimage borghi, villas,
// medieval casali/torri), 3D distant cities on farLand, and far-back cartographic atlas labels.
//
// All Rome places, roads, coordinates (WGS-84), and historical phases are archaeologically
// grounded; non-Rome cities automatically receive a coherent generic regional hinterland.
import type { Frame, V2 } from './geo'
import { dist, distToSegment, pointInPolygon, resample, toLocal } from './geo'
import type { Ground } from './ground'
import type { Obstacles } from './obstacles'
import { cellNoise, hashString, makeRng, type Rng } from './rng'
import { FACADE, MASONRY, MeshBuilder, mix, ROOF, shade, SURF, type MeshData, type Solid } from './solids'
import { ALWAYS, type Life } from './time'
import type { CountrysideKind, Era, LatLng, TreeKind } from './types'
import type { AtlasCategory, AtlasPhase, AtlasZone } from './urbanAtlas'

// ---------------------------------------------------------------------------
// Era Ecology Curves (historically calibrated for Latium / Rome)
// ---------------------------------------------------------------------------

export interface CampagnaEraProfile {
  /** 0..1 regional forest & woodland cover */
  forest: number
  /** 0..1 arable grain & tilled farming cover */
  farming: number
  /** 0..1 hillside vineyards, olives, orchards */
  orchard: number
  /** 0..1 extramural suburban sprawl intensity */
  suburb: number
  /** 0..1 valley wetland & marsh extent */
  marsh: number
  /** 0..1 medieval pastoral / Agro Romano / fortified casali shift */
  medieval: number
}

interface EraKnot {
  year: number
  forest: number
  farming: number
  orchard: number
  suburb: number
  marsh: number
  medieval: number
}

const ROME_ERA_KNOTS: EraKnot[] = [
  { year: -1000, forest: 0.92, farming: 0.06, orchard: 0.04, suburb: 0.06, marsh: 0.90, medieval: 0.0 },
  { year: -750,  forest: 0.84, farming: 0.12, orchard: 0.09, suburb: 0.12, marsh: 0.80, medieval: 0.0 },
  { year: -550,  forest: 0.62, farming: 0.46, orchard: 0.34, suburb: 0.26, marsh: 0.56, medieval: 0.0 },
  { year: -350,  forest: 0.46, farming: 0.68, orchard: 0.52, suburb: 0.44, marsh: 0.40, medieval: 0.0 },
  { year: -150,  forest: 0.30, farming: 0.84, orchard: 0.76, suburb: 0.76, marsh: 0.24, medieval: 0.0 },
  { year: 120,   forest: 0.22, farming: 0.96, orchard: 0.94, suburb: 1.00, marsh: 0.14, medieval: 0.0 },
  { year: 310,   forest: 0.25, farming: 0.88, orchard: 0.86, suburb: 0.94, marsh: 0.20, medieval: 0.0 },
  { year: 450,   forest: 0.38, farming: 0.72, orchard: 0.68, suburb: 0.72, marsh: 0.38, medieval: 0.18 },
  { year: 650,   forest: 0.66, farming: 0.34, orchard: 0.36, suburb: 0.34, marsh: 0.70, medieval: 0.78 },
  { year: 880,   forest: 0.58, farming: 0.42, orchard: 0.44, suburb: 0.44, marsh: 0.60, medieval: 0.92 },
  { year: 1180,  forest: 0.50, farming: 0.52, orchard: 0.56, suburb: 0.52, marsh: 0.48, medieval: 1.00 },
  { year: 1419,  forest: 0.46, farming: 0.58, orchard: 0.62, suburb: 0.54, marsh: 0.42, medieval: 0.95 },
  { year: 1700,  forest: 0.40, farming: 0.66, orchard: 0.68, suburb: 0.64, marsh: 0.35, medieval: 0.40 },
  { year: 1950,  forest: 0.22, farming: 0.45, orchard: 0.35, suburb: 1.00, marsh: 0.08, medieval: 0.0 },
]

export function campagnaEraProfile(year: number): CampagnaEraProfile {
  if (year <= ROME_ERA_KNOTS[0].year) return { ...ROME_ERA_KNOTS[0] }
  const last = ROME_ERA_KNOTS[ROME_ERA_KNOTS.length - 1]
  if (year >= last.year) return { ...last }
  for (let i = 1; i < ROME_ERA_KNOTS.length; i++) {
    const a = ROME_ERA_KNOTS[i - 1], b = ROME_ERA_KNOTS[i]
    if (year <= b.year) {
      const t = (year - a.year) / (b.year - a.year)
      const s = t * t * (3 - 2 * t)
      const lerp = (u: number, v: number) => u + (v - u) * s
      return {
        forest: lerp(a.forest, b.forest),
        farming: lerp(a.farming, b.farming),
        orchard: lerp(a.orchard, b.orchard),
        suburb: lerp(a.suburb, b.suburb),
        marsh: lerp(a.marsh, b.marsh),
        medieval: lerp(a.medieval, b.medieval),
      }
    }
  }
  return { ...last }
}

// ---------------------------------------------------------------------------
// Spatial Primitives
// ---------------------------------------------------------------------------

export interface MacroZoneDef {
  id: string
  name: string
  latinName: string
  kind: 'forest' | 'field' | 'orchard' | 'pasture' | 'marsh'
  center: V2
  rx: number
  rz: number
  rot: number
  /** Strength of this named ecological belt (0.6..1.35) */
  strength: number
  /** Optional era visibility/strength modulation */
  persistInEmpire?: number
}

export interface RegionalRoad {
  id: string
  name: string
  latinName: string
  from: number
  to: number
  /** Year road becomes paved Roman basalt (before this: warm beaten dirt track) */
  pavedFrom: number
  width: number
  /** Full polyline in local meters starting at city street endpoint / gate and extending into farLand */
  pts: V2[]
  /** Whether to also render cypress/pine avenue accents along the near-Campagna stretch */
  linedTrees?: boolean
  summary: string
}

export interface RegionalRiver {
  id: string
  name: string
  kind: 'river' | 'lake'
  width: number
  pts: V2[]
  /** If true, carved into the near Ground mesh in generate.ts */
  inNearGround?: boolean
  /** For lakes: center and radii */
  center?: V2
  rx?: number
  rz?: number
  waterY?: number
}

export interface ExtramuralClusterDef {
  id: string
  name: string
  latinName: string
  kind: 'ribbon' | 'bridgehead' | 'basilica_borgo' | 'villa_estate' | 'hill_hamlet' | 'port_suburb'
  center: V2
  /** Orientation angle in radians (aligned with road or contour) */
  rot: number
  /** Approximate span along & across axis */
  spanL: number
  spanW: number
  /** Approximate building count at peak era */
  count: number
  from: number
  to: number
  /** Year when medieval fortification wall/tower rises around this cluster */
  fortifiedFrom?: number
  /** Optional watchtower position (medieval Campagna torri) */
  towerAt?: V2
  towerFrom?: number
  /** Optional arched stone bridge span [bankA, bankB] */
  bridge?: { a: V2; b: V2; width: number; from: number; stoneFrom: number; arches: number; towerFrom?: number }
  /** Rich multi-phase Atlas description */
  phases: AtlasPhase[]
}

export interface DistantCityDef {
  id: string
  name: string
  latinName: string
  at: LatLng
  center: V2
  /** Architectural tier controls 3D cluster footprint & skyline on farLand */
  size: 'port' | 'city' | 'town' | 'villa'
  from: number
  to: number
  /** Optional harbor hexagon / coastal moles (Portus / Ostia) */
  harbor?: 'portus' | 'ostia'
  /** Hilltop citadel walls & acropolis */
  walledFrom?: number
  phases: AtlasPhase[]
}

export interface RegionalLandscape {
  isRome: boolean
  frame: Frame
  year: number
  profile: CampagnaEraProfile
  macroZones: MacroZoneDef[]
  roads: RegionalRoad[]
  rivers: RegionalRiver[]
  clusters: ExtramuralClusterDef[]
  distantCities: DistantCityDef[]
  /** Tyrrhenian Sea signed distance (< 0 is open sea, > 0 is land) for Rome; null if inland generic */
  seaCoastSignedDist: ((x: number, z: number) => number) | null
}

// ---------------------------------------------------------------------------
// Noise Helpers
// ---------------------------------------------------------------------------

function saturate(v: number): number {
  return Math.max(0, Math.min(1, v))
}

function smoothstep(a: number, b: number, x: number): number {
  const t = saturate((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

function sNoise(x: number, z: number, seed: number): number {
  const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz)
  const a = cellNoise(i, j, seed), b = cellNoise(i + 1, j, seed)
  const c = cellNoise(i, j + 1, seed), d = cellNoise(i + 1, j + 1, seed)
  return (a * (1 - sx) + b * sx) * (1 - sz) + (c * (1 - sx) + d * sx) * sz
}

function fbm2(x: number, z: number, seed: number): number {
  return sNoise(x, z, seed) * 0.56
    + sNoise(x * 2.07 + 7.1, z * 2.07 - 4.3, seed + 17) * 0.29
    + sNoise(x * 4.19 - 3.7, z * 4.19 + 9.2, seed + 31) * 0.15
}

function ellipseWeight(x: number, z: number, cx: number, cz: number, rx: number, rz: number, rot: number): number {
  const dx = x - cx, dz = z - cz
  const cs = Math.cos(rot), sn = Math.sin(rot)
  const u = (dx * cs - dz * sn) / rx
  const v = (dx * sn + dz * cs) / rz
  const d2 = u * u + v * v
  if (d2 > 3.2) return 0
  return Math.exp(-1.55 * d2)
}

export function polylineDist(p: V2, pts: V2[]): number {
  let best = Infinity
  for (let i = 1; i < pts.length; i++) {
    const d = distToSegment(p, pts[i - 1], pts[i])
    if (d < best) best = d
  }
  return best
}

// ---------------------------------------------------------------------------
// Rome Verified Geography (WGS-84 & Local Coordinates)
// ---------------------------------------------------------------------------

// Tyrrhenian coastline in Latium runs roughly NW-SE from Santa Severa through Fregene,
// Portus/Ostia mouth (~[-19800, 13800]), Castel Fusano, Torvaianica (~[-5200, 26500]), Anzio.
function romeTyrrhenianCoastDist(x: number, z: number): number {
  // Normal pointing INLAND (NE): unit vector ~(0.64, -0.768)
  // Coastline line passing through (-18200, 14800) with gentle coastal curvature + Tiber delta bulge
  const raw = (x + 18200) * 0.64 - (z - 14800) * 0.768
  const bulge = Math.exp(-Math.pow((x + 18500) / 5500, 2) - Math.pow((z - 14200) / 5500, 2)) * 2200
  const curve = (sNoise(x / 7500, z / 7500, 611) - 0.5) * 1800
  return raw + bulge + curve
}

function buildRomeMacroZones(L: (p: LatLng) => V2): MacroZoneDef[] {
  return [
    // --- Distinct Named Forested Regions (clear dark-green woodland blocks even in High Empire) ---
    {
      id: 'forest-silva-maesia',
      name: 'Silva Maesia (Monte Mario Woods)',
      latinName: 'Silva Maesia · Mons Vaticanus',
      kind: 'forest',
      center: L([41.9260, 12.4440]), // Monte Mario & NW ridge [-3420, -3700]
      rx: 2550, rz: 1950, rot: -0.35, strength: 1.32, persistInEmpire: 0.92,
    },
    {
      id: 'forest-veii-baccano',
      name: 'Ciminian & Veientine Woods',
      latinName: 'Silva Ciminia · Ager Veientanus',
      kind: 'forest',
      center: L([41.995, 12.355]),
      rx: 7800, rz: 6200, rot: -0.22, strength: 1.25, persistInEmpire: 0.84,
    },
    {
      id: 'forest-marcigliana',
      name: 'Marcigliana & Sabine Woods',
      latinName: 'Silva Sabina · Crustumerium',
      kind: 'forest',
      center: L([41.985, 12.565]),
      rx: 6800, rz: 4800, rot: 0.28, strength: 1.18, persistInEmpire: 0.78,
    },
    {
      id: 'forest-monte-sacro-aniene',
      name: 'Aniene Valley & Mons Sacer Grove',
      latinName: 'Lucus Anienis · Mons Sacer',
      kind: 'forest',
      center: L([41.944, 12.536]),
      rx: 2250, rz: 1550, rot: 0.25, strength: 1.05, persistInEmpire: 0.74,
    },
    {
      id: 'forest-silva-laurentina',
      name: 'Silva Laurentina (Coastal Pinewoods)',
      latinName: 'Silva Laurentina',
      kind: 'forest',
      center: L([41.765, 12.415]), // Castelporziano / Laurentine coast
      rx: 7200, rz: 5400, rot: -0.45, strength: 1.35, persistInEmpire: 0.95,
    },
    {
      id: 'forest-lucus-deae-diae',
      name: 'Grove of Dea Dia & Magliana Woods',
      latinName: 'Lucus Deae Diae · Silva Portuensis',
      kind: 'forest',
      center: L([41.842, 12.426]), // SW near Magliana [-4900, 5580]
      rx: 2400, rz: 1850, rot: -0.30, strength: 1.12, persistInEmpire: 0.85,
    },
    {
      id: 'forest-alban-nemus',
      name: 'Alban Hills & Nemus Aricinum',
      latinName: 'Montes Albani · Nemus Aricinum',
      kind: 'forest',
      center: L([41.755, 12.715]),
      rx: 9200, rz: 7600, rot: -0.32, strength: 1.28, persistInEmpire: 0.92,
    },
    {
      id: 'forest-tiburtine-slopes',
      name: 'Tiburtine & Lucretili Mountain Woods',
      latinName: 'Montes Tiburtini',
      kind: 'forest',
      center: L([41.965, 12.845]),
      rx: 9500, rz: 7400, rot: 0.22, strength: 1.24, persistInEmpire: 0.88,
    },
    {
      id: 'forest-caffarella-egeria',
      name: 'Sacred Grove of Egeria & Almone',
      latinName: 'Lucus Camenarum · Vallis Egeriae',
      kind: 'forest',
      center: L([41.862, 12.528]), // Caffarella valley [3540, 3370]
      rx: 1300, rz: 920, rot: 0.35, strength: 0.92, persistInEmpire: 0.78,
    },
    {
      id: 'forest-pineta-sacchetti',
      name: 'Vatican Ridge & Cornelian Woods',
      latinName: 'Ager Vaticanus · Silva Cornelia',
      kind: 'forest',
      center: L([41.906, 12.420]), // West of Vatican [-5400, -1490]
      rx: 2200, rz: 1750, rot: 0.15, strength: 1.15, persistInEmpire: 0.82,
    },

    // --- Distinct Named Farming Plains (Golden Emmer/Wheat/Barley & Tilled Fields) ---
    {
      id: 'farm-eastern-campagna',
      name: 'Eastern Campagna Grain Plains',
      latinName: 'Ager Praenestinus & Gabinus',
      kind: 'field',
      center: L([41.894, 12.595]), // Stretching East along Praenestina/Labicana
      rx: 7600, rz: 4500, rot: 0.08, strength: 1.28,
    },
    {
      id: 'farm-near-east-plain',
      name: 'Ager Labicanus & Centocelle Farms',
      latinName: 'Ager Labicanus',
      kind: 'field',
      center: L([41.882, 12.548]), // Inside near Ground E/SE [5200, 1160]
      rx: 2450, rz: 2050, rot: 0.14, strength: 1.22,
    },
    {
      id: 'farm-southern-appia',
      name: 'Ager Appius & Latium Wheatlands',
      latinName: 'Ager Appius · Campus Romanus',
      kind: 'field',
      center: L([41.825, 12.545]), // Along Via Appia / Latina SE
      rx: 6400, rz: 4800, rot: -0.42, strength: 1.24,
    },
    {
      id: 'farm-tiburtina-plain',
      name: 'Aniene Terraces & Tiburtine Estates',
      latinName: 'Ager Tiburtinus',
      kind: 'field',
      center: L([41.926, 12.635]),
      rx: 6800, rz: 3600, rot: 0.18, strength: 1.16,
    },
    {
      id: 'farm-ostiensis-south',
      name: 'Southern Tiber Farmlands',
      latinName: 'Ager Ostiensis',
      kind: 'field',
      center: L([41.832, 12.482]), // South of San Paolo
      rx: 3200, rz: 2600, rot: -0.25, strength: 1.12,
    },
    {
      id: 'farm-north-flaminia',
      name: 'Saxa Rubra & Upper Tiber Fields',
      latinName: 'Ager Fidenas · Saxa Rubra',
      kind: 'field',
      center: L([41.968, 12.490]),
      rx: 4200, rz: 3100, rot: 0.12, strength: 1.14,
    },

    // --- Distinct Hillside Olive Groves & Vineyard Belts ---
    {
      id: 'orchard-parioli-nomentana',
      name: 'Parioli & Nomentana Vineyards',
      latinName: 'Colles Parioli · Vinea Nomentana',
      kind: 'orchard',
      center: L([41.922, 12.502]), // [1380, -3260]
      rx: 2150, rz: 1450, rot: 0.25, strength: 1.18,
    },
    {
      id: 'orchard-aurelia-monteverde',
      name: 'Janiculum & Aurelian Olive Slopes',
      latinName: 'Ager Aurelius · Oliveta Janiculi',
      kind: 'orchard',
      center: L([41.874, 12.442]), // [-3580, 2040]
      rx: 2350, rz: 1850, rot: -0.22, strength: 1.15,
    },
    {
      id: 'orchard-castelli-foothills',
      name: 'Tusculan & Alban Vineyard Foothills',
      latinName: 'Vineta Albana & Tusculana',
      kind: 'orchard',
      center: L([41.805, 12.668]),
      rx: 6400, rz: 4200, rot: -0.38, strength: 1.25,
    },
    {
      id: 'orchard-tibur-olives',
      name: 'Tiburtine Olive Terraces',
      latinName: 'Oliveta Tiburtina',
      kind: 'orchard',
      center: L([41.950, 12.755]),
      rx: 4500, rz: 3200, rot: 0.15, strength: 1.22,
    },

    // --- Floodplain Pastures & Coastal/River Marshes ---
    {
      id: 'marsh-ostia-maccarese',
      name: 'Ostian Salt Marshes & Tiber Delta',
      latinName: 'Stagna Ostiensia · Campus Salinarum',
      kind: 'marsh',
      center: L([41.785, 12.310]),
      rx: 5600, rz: 4400, rot: -0.45, strength: 1.28,
    },
    {
      id: 'pasture-agro-romano-west',
      name: 'Western Agro Romano Pastures',
      latinName: 'Ager Caeretanus · Pasqua Romana',
      kind: 'pasture',
      center: L([41.878, 12.355]),
      rx: 6200, rz: 4600, rot: 0.10, strength: 1.05,
    },
  ]
}

function buildRomeRegionalRivers(L: (p: LatLng) => V2): RegionalRiver[] {
  return [
    // Aniene River (Anio): flows from Tibur (Tivoli) west-southwest into the Tiber at Antemnae!
    // The near-ground stretch [6120, -3960] -> [945, -5488] gets genuinely carved & watered in Ground!
    {
      id: 'river-aniene-near',
      name: 'Aniene River (Anio)',
      kind: 'river',
      width: 38,
      inNearGround: true,
      pts: [
        [6350, -3840],
        [5620, -4080],
        [4840, -4310],
        [4180, -4480],
        [3910, -4575], // Ponte Nomentano
        [3420, -4740],
        [2850, -4920],
        [2320, -5090],
        [1906, -5220], // Ponte Salario
        [1480, -5370],
        [1140, -5470],
        [945, -5488],  // Joins Tiber at Antemnae
      ],
    },
    // Aniene far continuation from Tibur to the near ground NE edge
    {
      id: 'river-aniene-far',
      name: 'Aniene River (Upper Valley)',
      kind: 'river',
      width: 46,
      pts: [
        L([41.964, 12.825]),
        L([41.958, 12.785]),
        L([41.950, 12.715]),
        L([41.943, 12.645]),
        L([41.934, 12.585]),
        [6150, -3910],
        [5620, -4080],
      ],
    },
    // Tiber continuation NORTH from exact near-ground a5-tiber crossing ([1425,-5986]..[957,-6415]) past Fidenae into Sabine hills
    {
      id: 'river-tiber-north',
      name: 'Upper Tiber (Tiberis)',
      kind: 'river',
      width: 115,
      pts: [
        [1425, -5986],
        [1370, -6070],
        [1256, -6195],
        [1110, -6313],
        [957, -6415],
        [1040, -6850],
        [1420, -7850],
        [1880, -9450], // Fidenae
        [1650, -11800],
        [2400, -14900],
        [3600, -19200],
        [4800, -25500],
        [6400, -34000],
      ],
    },
    // Tiber continuation SOUTH-WEST from exact near-ground a5-tiber-downstream crossing ([-2100,5672]..[-2252,5898]) to Ostia & Tyrrhenian Sea
    {
      id: 'river-tiber-south',
      name: 'Lower Tiber to Ostia',
      kind: 'river',
      width: 125,
      pts: [
        [-2100, 5672],
        [-2252, 5898],
        [-2410, 6160],
        [-3850, 7450],
        [-5800, 8800],
        [-8400, 10200],
        [-11200, 12400],
        [-13800, 14500],
        [-15400, 15650], // Ostia Antica bend
        [-17400, 15300],
        [-19800, 16200], // River mouth into Tyrrhenian Sea
      ],
    },
    // Fossa Traiana (Portus canal branching from Tiber delta north-west to Portus harbor, from 46 CE)
    {
      id: 'canal-fossa-traiana',
      name: 'Fossa Traiana (Portus Canal)',
      kind: 'river',
      width: 60,
      pts: [
        [-15200, 14800],
        [-17200, 13600],
        [-18750, 12650], // Portus hexagonal basin
        [-20800, 12100],
      ],
    },
    // Volcanic Crater Lakes of Latium
    {
      id: 'lake-albano',
      name: 'Lake Albano (Lacus Albanus)',
      kind: 'lake',
      width: 0,
      pts: [],
      center: L([41.747, 12.668]), // right beside Alba Longa / Castel Gandolfo
      rx: 1350,
      rz: 1750,
      waterY: 165,
    },
    {
      id: 'lake-nemi',
      name: 'Lake Nemi (Lacus Nemorensis)',
      kind: 'lake',
      width: 0,
      pts: [],
      center: L([41.712, 12.703]),
      rx: 820,
      rz: 980,
      waterY: 175,
    },
    {
      id: 'lake-bracciano',
      name: 'Lake Bracciano (Lacus Sabatinus)',
      kind: 'lake',
      width: 0,
      pts: [],
      center: L([42.121, 12.230]),
      rx: 4200,
      rz: 4000,
      waterY: 90,
    },
  ]
}

function buildRomeRegionalRoads(L: (p: LatLng) => V2): RegionalRoad[] {
  return [
    {
      id: 'road-via-flaminia',
      name: 'Via Flaminia',
      latinName: 'Via Flaminia (220 BCE)',
      from: -220, to: ALWAYS, pavedFrom: -220, width: 10.5, linedTrees: true,
      summary: 'Great northern consular highway laid by Gaius Flaminius (220 BCE) from Porta Flaminia across Pons Milvius toward Umbria and the Adriatic.',
      pts: [
        [-754, -2067], // exact end of a5-via-lata
        [-920, -2640],
        [-1110, -3320],
        [-1310, -4020],
        [-1480, -4640], // Pons Milvius south approach
        [-1590, -4880], // Pons Milvius north approach
        [-1520, -5650],
        [-1280, -6450],
        [-650, -9600],
        [450, -14800],
        [1650, -22500],
        [2900, -34000],
      ],
    },
    {
      id: 'road-via-cassia',
      name: 'Via Cassia',
      latinName: 'Via Cassia (171 BCE)',
      from: -171, to: ALWAYS, pavedFrom: -171, width: 9.0, linedTrees: true,
      summary: 'Etrurian trunk road branching northwest from Pons Milvius past the ruined plateau of Veii toward Lake Bracciano and Tuscany.',
      pts: [
        [-1590, -4880],
        [-2280, -5520],
        [-3150, -6380],
        [-4550, -9200],
        L([42.0237, 12.4009]), // Veii / Isola Farnese
        [-9400, -19800],
        [-12800, -28500],
      ],
    },
    {
      id: 'road-via-salaria',
      name: 'Via Salaria',
      latinName: 'Via Salaria (Ancient Salt Road)',
      from: -950, to: ALWAYS, pavedFrom: -300, width: 9.0, linedTrees: true,
      summary: 'One of Italy\'s oldest tracks — the Sabine salt route crossing the Aniene at Ponte Salario past Antemnae and Fidenae into the Apennines.',
      pts: [
        [1342, -3371], // exact end of a5-via-salaria
        [1560, -4120],
        [1760, -4820],
        [1870, -5140], // Ponte Salario south
        [1955, -5330], // Ponte Salario north
        [2050, -6180],
        L([41.9786, 12.5111]), // Fidenae
        [3300, -14800],
        [5600, -23000],
        [8800, -33000],
      ],
    },
    {
      id: 'road-via-nomentana',
      name: 'Via Nomentana',
      latinName: 'Via Nomentana (c. 300 BCE)',
      from: -450, to: ALWAYS, pavedFrom: -300, width: 8.5, linedTrees: true,
      summary: 'Northeast highway passing Sant\'Agnese and Santa Costanza, crossing the Aniene at Ponte Nomentano beneath Mons Sacer to Nomentum.',
      pts: [
        [2913, -3426], // exact end of a5-via-nomentana
        [3380, -3960],
        [3835, -4485], // Ponte Nomentano south
        [3995, -4675], // Ponte Nomentano north
        [4920, -5780],
        [5950, -6950],
        [8600, -10100],
        L([42.0289, 12.6394]), // Nomentum
        [16800, -21000],
        [21800, -28500],
      ],
    },
    {
      id: 'road-via-tiburtina',
      name: 'Via Tiburtina',
      latinName: 'Via Tiburtina (286 BCE)',
      from: -600, to: ALWAYS, pavedFrom: -286, width: 9.2, linedTrees: true,
      summary: 'Consular highway running east from Porta Tiburtina past San Lorenzo fuori le Mura across the travertine plains to Tibur (Tivoli).',
      pts: [
        [3290, -1050], // exact end of a5-via-tiburtina
        [4080, -1420],
        [5050, -1840],
        [6180, -2280],
        [10800, -3850],
        [16800, -5450],
        [22400, -6650],
        L([41.9595, 12.8016]), // Tibur / Tivoli
        [32500, -8600],
      ],
    },
    {
      id: 'road-via-praenestina',
      name: 'Via Praenestina',
      latinName: 'Via Praenestina · Via Gabina',
      from: -550, to: ALWAYS, pavedFrom: -300, width: 9.0, linedTrees: true,
      summary: 'Ancient road from Porta Maggiore past Villa dei Gordiani across the eastern grain plains to Gabii and mountain-perched Praeneste.',
      pts: [
        [3704, -221], // exact end of a5-via-praenestina
        [4580, -205],
        [5520, -160],
        [6350, -90],
        [11800, 220],
        L([41.8870, 12.7159]), // Gabii
        [25800, 2950],
        L([41.8391, 12.8921]), // Praeneste
      ],
    },
    {
      id: 'road-via-labicana',
      name: 'Via Labicana',
      latinName: 'Via Labicana (c. 300 BCE)',
      from: -350, to: ALWAYS, pavedFrom: -300, width: 8.5, linedTrees: false,
      summary: 'Southeast agricultural and imperial estate road running past Ad Duas Lauros (Mausoleum of Helena) toward Labici and the Sacco valley.',
      pts: [
        [3704, 442], // exact end of a5-via-labicana
        [4520, 920],
        [5480, 1480],
        [6350, 1980],
        [11600, 4400],
        [18400, 6800],
        [26800, 8800],
      ],
    },
    {
      id: 'road-via-latina',
      name: 'Via Latina',
      latinName: 'Via Latina (Ancient Latin Way)',
      from: -750, to: ALWAYS, pavedFrom: -320, width: 9.0, linedTrees: true,
      summary: 'Pre-Roman highway climbing through the Caffarella and aqueduct arches toward Tusculum and the Alban pass into Campania.',
      pts: [
        [2627, 3040], // exact end of a5-via-latina
        [3650, 3920],
        [4850, 4880],
        [6250, 5920],
        [11200, 8350],
        L([41.7982, 12.7107]), // Tusculum / Frascati
        [25200, 14200],
      ],
    },
    {
      id: 'road-via-appia',
      name: 'Via Appia',
      latinName: 'Via Appia · Regina Viarum (312 BCE)',
      from: -312, to: ALWAYS, pavedFrom: -312, width: 10.5, linedTrees: true,
      summary: 'Queen of Roads — built by Appius Claudius Caecus in 312 BCE, lined with tombs, pines, and suburban villas from Porta Appia straight to Bovillae and the Alban Hills.',
      pts: [
        [1698, 3007], // exact end of a5-via-appia
        [2320, 3700],
        [3050, 4520],
        [3980, 5540],
        [4850, 6500],
        L([41.8314, 12.5525]), // Villa dei Quintili
        [8150, 10350],
        L([41.7637, 12.6180]), // Bovillae
        L([41.7469, 12.6519]), // Alba Longa / Albano
        [18400, 21500],
        [24200, 28600],
      ],
    },
    {
      id: 'road-via-laurentina',
      name: 'Via Laurentina / Ardeatina',
      latinName: 'Via Laurentina',
      from: -750, to: ALWAYS, pavedFrom: -250, width: 7.5, linedTrees: false,
      summary: 'Ancient Latian coastal road linking Rome south across rolling fields and the Silva Laurentina to sacred Lavinium.',
      pts: [
        [620, 2450],
        [510, 3850],
        [320, 5200],
        [120, 6400],
        [-220, 13800],
        L([41.6616, 12.4784]), // Lavinium
        [-900, 31000],
      ],
    },
    {
      id: 'road-via-ostiensis',
      name: 'Via Ostiensis',
      latinName: 'Via Ostiensis (c. 350 BCE)',
      from: -600, to: ALWAYS, pavedFrom: -300, width: 9.0, linedTrees: true,
      summary: 'Grain-supply artery running south from Porta Ostiensis past San Paolo fuori le Mura (Giovannipoli) down the Tiber valley to the port of Ostia.',
      pts: [
        [-616, 3800], // exact end of a5-via-ostiensis
        [-760, 4280],
        [-1280, 5020],
        [-2280, 6120],
        [-6400, 9350],
        [-10800, 12650],
        L([41.7500, 12.3000]), // Ostia Antica
      ],
    },
    {
      id: 'road-via-portuensis',
      name: 'Via Portuensis (Via Campana)',
      latinName: 'Via Portuensis · Via Campana',
      from: -800, to: ALWAYS, pavedFrom: 46, width: 9.0, linedTrees: false,
      summary: 'Prehistoric salt track (Via Campana) past the Sacred Grove of Dea Dia, upgraded by Emperor Claudius into the paved freight highway to Portus.',
      pts: [
        [-1516, 2487], // exact end of a5-via-portuensis
        [-2140, 3360],
        [-2960, 4280],
        [-4120, 5260],
        [-5600, 6280],
        [-11400, 9200],
        L([41.7800, 12.2600]), // Portus
      ],
    },
    {
      id: 'road-via-aurelia',
      name: 'Via Aurelia',
      latinName: 'Via Aurelia (241 BCE)',
      from: -241, to: ALWAYS, pavedFrom: -241, width: 9.0, linedTrees: true,
      summary: 'Western coastal consular highway climbing past San Pancrazio and the Janiculum olive estates toward Caere and coastal Etruria.',
      pts: [
        [-3091, 719], // exact end of a5-via-aurelia
        [-4120, 940],
        [-5250, 1140],
        [-6380, 1220],
        [-12600, 1180],
        [-21500, 150],
        [-31500, -2800],
      ],
    },
    {
      id: 'road-via-triumphalis',
      name: 'Via Triumphalis',
      latinName: 'Via Triumphalis (Monte Mario Ridge)',
      from: -350, to: ALWAYS, pavedFrom: -200, width: 7.5, linedTrees: false,
      summary: 'Northwest ridgeway climbing from the Ager Vaticanus over wooded Monte Mario (Mons Vaticanus) to join the Via Cassia toward Veii.',
      pts: [
        [-2480, -1480],
        [-2880, -2380],
        [-3450, -3520],
        [-4150, -4820],
        [-4980, -6220],
        [-6650, -9800],
        L([42.0237, 12.4009]), // joins Veii
      ],
    },
  ]
}

function buildRomeExtramuralClusters(): ExtramuralClusterDef[] {
  return [
    {
      id: 'ext-pons-milvius',
      name: 'Pons Milvius & Vicus Milvius',
      latinName: 'Pons Mulvius · Vicus Mulvius',
      kind: 'bridgehead',
      center: [-1535, -4760],
      rot: -1.18,
      spanL: 520, spanW: 240, count: 44,
      from: -350, to: ALWAYS,
      fortifiedFrom: 850,
      towerAt: [-1630, -4920],
      towerFrom: 1120,
      bridge: { a: [-1470, -4625], b: [-1600, -4895], width: 11, from: -260, stoneFrom: -109, arches: 5, towerFrom: 1120 },
      phases: [
        { from: -350, to: -109, stage: 'village', label: 'Timber Tiber Ferry & Milvian Crossing', latinLabel: 'Traiectus Mulvius', summary: 'Northern river crossing where travelers from Etruria and Umbria ford the Tiber above Rome.', dominantTrades: ['ferryman', 'innkeeper'], density: 0.4, propPolicy: 'village_hamlet' },
        { from: -109, to: 476, stage: 'urban', label: 'Pons Milvius & Bridgehead Suburb', latinLabel: 'Pons Mulvius', summary: 'Scaurus\'s stone arched bridge on Via Flaminia, flanked by taverns, stables, and suburban villas; scene of Constantine\'s victory in 312 CE.', dominantTrades: ['innkeeper', 'cartwright', 'vintner'], density: 0.72, propPolicy: 'guild_wagons_gates' },
        { from: 476, to: 1600, stage: 'medieval', label: 'Ponte Molle (Fortified Bridgehead)', latinLabel: 'Pons Molle', summary: 'Fortified tower-bridge guarding the northern pilgrim road into medieval Rome.', dominantTrades: ['guard', 'miller', 'innkeeper'], density: 0.52, propPolicy: 'village_hamlet' },
      ],
    },
    {
      id: 'ext-parioli-flaminia',
      name: 'Suburbium Flaminium (Parioli)',
      latinName: 'Suburbium Flaminium · Colles Parioli',
      kind: 'ribbon',
      center: [-1120, -3350],
      rot: -1.29,
      spanL: 1350, spanW: 190, count: 52,
      from: -220, to: ALWAYS,
      phases: [
        { from: -220, to: 476, stage: 'urban', label: 'Suburbium Flaminium', latinLabel: 'Continentia Flaminia', summary: 'Ribbon of inns, wagon yards, funerary gardens, and hillside vineyards lining Via Flaminia between Porta Flaminia and Pons Milvius.', dominantTrades: ['vintner', 'gardener', 'innkeeper'], density: 0.65, propPolicy: 'residential_insula' },
        { from: 476, to: 1600, stage: 'medieval', label: 'Borgo Flaminio & Parioli Vineyards', latinLabel: 'Vinea Parioli', summary: 'Scattered pilgrim hostels and walled hillside vineyards outside Porta del Popolo.', dominantTrades: ['vintner', 'shepherd'], density: 0.34, propPolicy: 'village_hamlet' },
      ],
    },
    {
      id: 'ext-antemnae-salario',
      name: 'Antemnae & Ponte Salario',
      latinName: 'Antemnae · Pons Salarius',
      kind: 'bridgehead',
      center: [1740, -4960],
      rot: -1.28,
      spanL: 620, spanW: 260, count: 38,
      from: -1000, to: ALWAYS,
      fortifiedFrom: 565,
      towerAt: [1940, -5360],
      towerFrom: 750,
      bridge: { a: [1865, -5120], b: [1960, -5340], width: 10, from: -500, stoneFrom: -150, arches: 3, towerFrom: 750 },
      phases: [
        { from: -1000, to: -500, stage: 'village', label: 'Antemnae (Hilltop Latin Town)', latinLabel: 'Antemnae', summary: 'Fortified hilltop settlement overlooking the confluence of the Aniene and Tiber — one of Rome\'s earliest rivals.', dominantTrades: ['herder', 'potter'], density: 0.6, propPolicy: 'village_hamlet' },
        { from: -500, to: 476, stage: 'urban', label: 'Ponte Salario & Suburban Villas', latinLabel: 'Pons Salarius · Antemnae', summary: 'Strategic stone bridge carrying Via Salaria over the Aniene beside wealthy hilltop villas.', dominantTrades: ['salt merchant', 'farmer'], density: 0.55, propPolicy: 'residential_elite' },
        { from: 476, to: 1600, stage: 'medieval', label: 'Torre di Ponte Salario', latinLabel: 'Pons Salarius', summary: 'Rebuilt by Narses in 565 CE after the Gothic Wars and guarded by a medieval brick watchtower.', dominantTrades: ['guard', 'drover'], density: 0.38, propPolicy: 'village_hamlet' },
      ],
    },
    {
      id: 'ext-sant-agnese-nomentana',
      name: 'Sant\'Agnese & Mons Sacer',
      latinName: 'Suburbium Nomentanum · Mons Sacer',
      kind: 'basilica_borgo',
      center: [3220, -3820],
      rot: -0.78,
      spanL: 1180, spanW: 240, count: 46,
      from: -450, to: ALWAYS,
      fortifiedFrom: 780,
      towerAt: [3980, -4690],
      towerFrom: 1050,
      bridge: { a: [3820, -4475], b: [4005, -4690], width: 9.5, from: -300, stoneFrom: -120, arches: 3, towerFrom: 1050 },
      phases: [
        { from: -450, to: 320, stage: 'urban', label: 'Suburbium Nomentanum & Mons Sacer', latinLabel: 'Mons Sacer', summary: 'Suburban villas, vineyards, and the sacred ridge across the Aniene where the Roman plebeians seceded in 494 BCE.', dominantTrades: ['vintner', 'farmer'], density: 0.56, propPolicy: 'residential_elite' },
        { from: 320, to: 1600, stage: 'medieval', label: 'Borgo di Sant\'Agnese & Ponte Nomentano', latinLabel: 'Ad Sanctam Agnetem', summary: 'Pilgrimage village clustered around the basilica of St. Agnes and Mausoleum of Constantina, linked to fortified Ponte Nomentano.', dominantTrades: ['pilgrim host', 'vintner', 'monk'], density: 0.62, propPolicy: 'village_hamlet' },
      ],
    },
    {
      id: 'ext-san-lorenzo-verano',
      name: 'San Lorenzo (Agro Verano)',
      latinName: 'Ager Veranus · Laurentiopolis',
      kind: 'basilica_borgo',
      center: [3150, -1160],
      rot: -0.40,
      spanL: 780, spanW: 250, count: 48,
      from: -286, to: ALWAYS,
      fortifiedFrom: 850,
      phases: [
        { from: -286, to: 330, stage: 'urban', label: 'Suburbium Tiburtinum & Agro Verano', latinLabel: 'Ager Veranus', summary: 'Busy quarry, lime-kiln, and funerary suburb outside Porta Tiburtina along the highway to Tivoli.', dominantTrades: ['quarryman', 'stonemason', 'teamster'], density: 0.66, propPolicy: 'guild_wagons_gates' },
        { from: 330, to: 850, stage: 'urban', label: 'San Lorenzo fuori le Mura', latinLabel: 'Ad Sanctum Laurentium', summary: 'Early Christian pilgrimage shrine and cemetery village built by Constantine and Pelagius II over St. Lawrence\'s tomb.', dominantTrades: ['pilgrim host', 'mason'], density: 0.68, propPolicy: 'village_hamlet' },
        { from: 850, to: 1600, stage: 'medieval', label: 'Laurentiopolis (Walled Borgo)', latinLabel: 'Laurentiopolis', summary: 'Fortified medieval monastery-town guarding the Basilica of San Lorenzo outside the Aurelian Walls.', dominantTrades: ['monk', 'vintner', 'pilgrim host'], density: 0.64, propPolicy: 'village_hamlet' },
      ],
    },
    {
      id: 'ext-villa-gordiani',
      name: 'Villa dei Gordiani & Tor de\' Schiavi',
      latinName: 'Villa Gordianorum · Via Praenestina',
      kind: 'villa_estate',
      center: [4950, -195],
      rot: 0.04,
      spanL: 640, spanW: 320, count: 34,
      from: -250, to: ALWAYS,
      towerAt: [5120, -90],
      towerFrom: 1180,
      phases: [
        { from: -250, to: 230, stage: 'village', label: 'Praenestine Farms & Granaries', latinLabel: 'Fundus Praenestinus', summary: 'Fertile grain estates and farmsteads flanking Via Praenestina on the open eastern plain.', dominantTrades: ['farmer', 'miller'], density: 0.45, propPolicy: 'village_hamlet' },
        { from: 230, to: 540, stage: 'peak', label: 'Villa dei Gordiani', latinLabel: 'Villa Gordianorum', summary: 'Monumental 3rd-century imperial suburban estate with colonnaded halls, octagonal mausoleum, cisterns, and parkland.', dominantTrades: ['steward', 'gardener', 'farmer'], density: 0.72, propPolicy: 'residential_elite' },
        { from: 540, to: 1600, stage: 'medieval', label: 'Tor de\' Schiavi (Fortified Casale)', latinLabel: 'Turris Sclavorum', summary: 'Medieval watchtower and fortified baronial farmstead erected atop the ruins of the Gordian estate.', dominantTrades: ['shepherd', 'guard', 'farmer'], density: 0.36, propPolicy: 'village_hamlet' },
      ],
    },
    {
      id: 'ext-ad-duas-lauros',
      name: 'Ad Duas Lauros (Via Labicana)',
      latinName: 'Ad Duas Lauros · Suburbium Labicanum',
      kind: 'villa_estate',
      center: [4350, 820],
      rot: 0.50,
      spanL: 720, spanW: 260, count: 36,
      from: -200, to: ALWAYS,
      towerAt: [4520, 720],
      towerFrom: 1100,
      phases: [
        { from: -200, to: 312, stage: 'urban', label: 'Suburbium Labicanum', latinLabel: 'Fundus ad Duas Lauros', summary: 'Imperial horse-guard barracks cemetery, villas, and grain estates lining Via Labicana beside the Aqua Alexandrina.', dominantTrades: ['farmer', 'groom'], density: 0.56, propPolicy: 'residential_elite' },
        { from: 312, to: 1600, stage: 'medieval', label: 'Tor Pignattara & Ad Duas Lauros', latinLabel: 'Mausoleum Helenae', summary: 'Domed Mausoleum of Empress Helena and surrounding rural parish hamlet along the eastern road.', dominantTrades: ['farmer', 'shepherd'], density: 0.44, propPolicy: 'village_hamlet' },
      ],
    },
    {
      id: 'ext-suburbium-appium',
      name: 'Suburbium Appium & Capo di Bove',
      latinName: 'Via Appia · Triopion · Circus Maxentii',
      kind: 'ribbon',
      center: [2880, 4340],
      rot: 0.84,
      spanL: 1650, spanW: 280, count: 58,
      from: -312, to: ALWAYS,
      fortifiedFrom: 1150,
      towerAt: [3020, 4520],
      towerFrom: 1150,
      phases: [
        { from: -312, to: 300, stage: 'peak', label: 'Via Appia Tombs, Villas & Caffarella', latinLabel: 'Suburbium Appium', summary: 'Monumental funerary avenue of noble mausolea, Herodes Atticus\'s Triopion estate, cypresses, taverns, and brickyards outside Porta Appia.', dominantTrades: ['stonemason', 'innkeeper', 'vintner'], density: 0.72, propPolicy: 'residential_elite' },
        { from: 300, to: 540, stage: 'peak', label: 'Palace & Circus of Maxentius', latinLabel: 'Villa et Circus Maxentii', summary: 'Emperor Maxentius\'s suburban palace, circus, and rotunda mausoleum beside Cecilia Metella\'s drum tomb.', dominantTrades: ['charioteer', 'gardener', 'mason'], density: 0.78, propPolicy: 'residential_elite' },
        { from: 540, to: 1600, stage: 'medieval', label: 'Capo di Bove (Caetani Fortress)', latinLabel: 'Castrum Capitis Bovis', summary: 'Fortified medieval baronial toll-castle wrapping Cecilia Metella\'s tomb across the cobbled Appian Way.', dominantTrades: ['guard', 'shepherd', 'drover'], density: 0.44, propPolicy: 'village_hamlet' },
      ],
    },
    {
      id: 'ext-san-paolo-giovannipoli',
      name: 'San Paolo & Giovannipoli',
      latinName: 'Vicus Alexandri · Iohannipolis',
      kind: 'basilica_borgo',
      center: [-740, 3860],
      rot: -1.16,
      spanL: 780, spanW: 320, count: 56,
      from: -300, to: ALWAYS,
      fortifiedFrom: 880,
      phases: [
        { from: -300, to: 386, stage: 'urban', label: 'Vicus Alexandri (Via Ostiensis Suburb)', latinLabel: 'Vicus Alexandri', summary: 'River-dock suburb, warehouses, inns, and burial road outside Porta Ostiensis linking Rome to its port at Ostia.', dominantTrades: ['boatman', 'porter', 'innkeeper'], density: 0.70, propPolicy: 'port_marble_cargo' },
        { from: 386, to: 880, stage: 'urban', label: 'San Paolo fuori le Mura', latinLabel: 'Basilica Sancti Pauli', summary: 'Great five-aisled imperial basilica over St. Paul\'s tomb, connected to the city gate by a mile-long covered colonnade.', dominantTrades: ['pilgrim host', 'monk', 'boatman'], density: 0.72, propPolicy: 'village_hamlet' },
        { from: 880, to: 1600, stage: 'medieval', label: 'Giovannipoli (Walled Borgo)', latinLabel: 'Iohannipolis', summary: 'Fortified medieval town walled by Pope John VIII in 880 CE after Saracen raids to protect St. Paul\'s Basilica and its river landing.', dominantTrades: ['monk', 'guard', 'pilgrim host'], density: 0.76, propPolicy: 'village_hamlet' },
      ],
    },
    {
      id: 'ext-magliana-portuensis',
      name: 'Ager Portuensis & Magliana',
      latinName: 'Ager Portuensis · Lucus Deae Diae',
      kind: 'port_suburb',
      center: [-2520, 3820],
      rot: -0.78,
      spanL: 920, spanW: 240, count: 34,
      from: -450, to: ALWAYS,
      towerAt: [-2820, 4120],
      towerFrom: 1160,
      phases: [
        { from: -450, to: 46, stage: 'village', label: 'Sacred Grove of Dea Dia & Via Campana', latinLabel: 'Lucus Deae Diae', summary: 'Ancient Arval Brethren sanctuary woods and salt-barge towpath along the right bank of the Tiber.', dominantTrades: ['priest', 'barge hauler', 'farmer'], density: 0.42, propPolicy: 'village_hamlet' },
        { from: 46, to: 540, stage: 'urban', label: 'Via Portuensis Towpath & River Wharves', latinLabel: 'Vicus Portuensis', summary: 'Ox-team haulage stations, river warehouses, and farm villas carrying grain barges upstream from Portus.', dominantTrades: ['barge hauler', 'warehouseman', 'farmer'], density: 0.64, propPolicy: 'port_marble_cargo' },
        { from: 540, to: 1600, stage: 'medieval', label: 'Magliana Farms & Hunting Lodge', latinLabel: 'Malliana', summary: 'Fortified farmstead and riverside meadows along the lower Tiber bend.', dominantTrades: ['farmer', 'fisherman'], density: 0.36, propPolicy: 'village_hamlet' },
      ],
    },
    {
      id: 'ext-suburbium-aurelium',
      name: 'San Pancrazio & Aurelian Ridge',
      latinName: 'Suburbium Aurelium · Colles Janiculi',
      kind: 'ribbon',
      center: [-3180, 780],
      rot: -0.22,
      spanL: 980, spanW: 240, count: 40,
      from: -241, to: ALWAYS,
      phases: [
        { from: -241, to: 540, stage: 'urban', label: 'Suburbium Aurelium & Olive Estates', latinLabel: 'Suburbium Aurelium', summary: 'Hilltop villas, olive presses, and funerary gardens west of Porta Aurelia overlooking the Tiber valley.', dominantTrades: ['oil presser', 'vintner', 'gardener'], density: 0.60, propPolicy: 'residential_elite' },
        { from: 540, to: 1600, stage: 'medieval', label: 'Borgo di San Pancrazio', latinLabel: 'Ad Sanctum Pancratium', summary: 'Pilgrimage church hamlet and walled vineyards atop the Janiculum ridge.', dominantTrades: ['vintner', 'monk'], density: 0.42, propPolicy: 'village_hamlet' },
      ],
    },
    {
      id: 'ext-ager-vaticanus',
      name: 'Ager Vaticanus & Figlinae',
      latinName: 'Ager Vaticanus · Figlinae',
      kind: 'ribbon',
      center: [-2680, -1720],
      rot: -1.10,
      spanL: 860, spanW: 250, count: 38,
      from: -250, to: ALWAYS,
      phases: [
        { from: -250, to: 333, stage: 'urban', label: 'Ager Vaticanus & Imperial Brickworks', latinLabel: 'Figlinae Vaticanae', summary: 'Clay pits, brick kilns, suburban gardens, and hillside vineyards climbing north from the Vatican valley toward Monte Mario.', dominantTrades: ['brickmaker', 'potter', 'gardener'], density: 0.62, propPolicy: 'guild_potters_mills' },
        { from: 333, to: 1600, stage: 'medieval', label: 'Prati & Outer Vatican Gardens', latinLabel: 'Prata Sancti Petri', summary: 'Meadows, orchards, and pilgrim cottages spread north of the Leonine Borgo beneath wooded Monte Mario.', dominantTrades: ['gardener', 'pilgrim host'], density: 0.44, propPolicy: 'village_hamlet' },
      ],
    },
    // Gate-outside ribbon hamlets right outside Porta Maggiore / Tiburtina / Salaria
    {
      id: 'ext-porta-maggiore',
      name: 'Suburbium Praenestinum (Porta Maggiore)',
      latinName: 'Ad Spem Veterem · Porta Praenestina',
      kind: 'ribbon',
      center: [3150, 140],
      rot: 0.08,
      spanL: 860, spanW: 260, count: 44,
      from: -300, to: ALWAYS,
      phases: [
        { from: -300, to: 540, stage: 'peak', label: 'Suburbium Praenestinum & Aqueduct Fork', latinLabel: 'Ad Spem Veterem', summary: 'Bustling wagon yards, bakeries, fuller shops, and roadside inns where Via Praenestina and Via Labicana fork outside the monumental double gate.', dominantTrades: ['baker', 'teamster', 'fuller'], density: 0.74, propPolicy: 'guild_wagons_gates' },
        { from: 540, to: 1600, stage: 'medieval', label: 'Porta Maggiore Vineyards & Mills', latinLabel: 'Porta Maior', summary: 'Watermills fed by surviving aqueduct channels and scattered walled vineyards outside the eastern gate.', dominantTrades: ['miller', 'vintner'], density: 0.36, propPolicy: 'village_hamlet' },
      ],
    },
  ]
}

function buildRomeDistantCities(L: (p: LatLng) => V2): DistantCityDef[] {
  const mk = (
    id: string, name: string, latinName: string, at: LatLng,
    size: DistantCityDef['size'], from: number, to: number,
    phases: AtlasPhase[], extra?: Partial<DistantCityDef>,
  ): DistantCityDef => ({
    id, name, latinName, at, center: L(at), size, from, to, phases, ...extra,
  })
  return [
    mk('city-ostia', 'Ostia Antica', 'Ostia · Gregoriopolis', [41.7500, 12.3000], 'port', -620, ALWAYS, [
      { from: -620, to: -350, stage: 'village', label: 'Ostia (Salt-Pan Colony)', latinLabel: 'Ostia', summary: 'Rome\'s earliest maritime colony at the Tiber mouth, guarding coastal salt pans and river approaches.', dominantTrades: ['salt maker', 'sailor'], density: 0.45, propPolicy: 'port_marble_cargo' },
      { from: -350, to: 500, stage: 'peak', label: 'Ostia Antica (Port of Rome)', latinLabel: 'Colonia Ostiensis', summary: 'Thriving brick-built port city of 50,000+ with grand grain horrea, Guild Square, theater, and bustling river docks.', dominantTrades: ['merchant', 'shipwright', 'dockworker'], density: 0.92, propPolicy: 'port_marble_cargo' },
      { from: 500, to: 830, stage: 'contracted', label: 'Declining Ostia', latinLabel: 'Ostia', summary: 'Silted river port diminished by raids and malaria, with shrunken settlements around early Christian basilicas.', dominantTrades: ['fisherman', 'salt maker'], density: 0.32, propPolicy: 'village_hamlet' },
      { from: 830, to: 1600, stage: 'medieval', label: 'Gregoriopolis (Walled Ostia)', latinLabel: 'Gregoriopolis', summary: 'Compact medieval fortress-borgo built by Pope Gregory IV in 830 CE to shelter the salt workers from Saracen raiders.', dominantTrades: ['guard', 'salt maker'], density: 0.50, propPolicy: 'village_hamlet' },
    ], { harbor: 'ostia', walledFrom: -380 }),

    mk('city-portus', 'Portus', 'Portus Augusti et Traiani', [41.7800, 12.2600], 'port', 46, 1100, [
      { from: 46, to: 540, stage: 'peak', label: 'Portus (Imperial Deep-Water Harbor)', latinLabel: 'Portus Traiani', summary: 'Claudius\'s sweeping sea moles and Trajan\'s famous hexagonal basin receiving Egyptian grain fleets for imperial Rome.', dominantTrades: ['grain merchant', 'shipmaster', 'lighthouse keeper'], density: 0.90, propPolicy: 'port_marble_cargo' },
      { from: 540, to: 1100, stage: 'contracted', label: 'Porto (Episcopal Fortress)', latinLabel: 'Portus', summary: 'Fortified late-antique harbor settlement slowly silting into lagoons.', dominantTrades: ['fisherman', 'guard'], density: 0.35, propPolicy: 'village_hamlet' },
    ], { harbor: 'portus', walledFrom: 400 }),

    mk('city-veii', 'Veii', 'Veii · Isola Farnese', [42.0237, 12.4009], 'city', -1000, ALWAYS, [
      { from: -1000, to: -396, stage: 'peak', label: 'Veii (Etruscan Metropolis)', latinLabel: 'Veii', summary: 'Powerful walled Etruscan rival perched on a dramatic tufa plateau 16 km NNW of Rome, famed for its terracotta Apollo sanctuary until Camillus captured it in 396 BCE.', dominantTrades: ['bronzesmith', 'terracotta sculptor', 'merchant'], density: 0.85, propPolicy: 'ceremonial_plaza' },
      { from: -396, to: 450, stage: 'contracted', label: 'Municipium Augustum Veiens', latinLabel: 'Veii', summary: 'Small Roman municipium and scattered villas standing amid the vast ruined Etruscan plateau.', dominantTrades: ['farmer', 'vintner'], density: 0.30, propPolicy: 'village_hamlet' },
      { from: 450, to: 1600, stage: 'medieval', label: 'Isola Farnese (Hilltop Hamlet)', latinLabel: 'Insula', summary: 'Tiny medieval fortress-village perched on an isolated tufa crag beside the ancient ruins of Veii.', dominantTrades: ['shepherd', 'farmer'], density: 0.32, propPolicy: 'village_hamlet' },
    ], { walledFrom: -700 }),

    mk('city-fidenae', 'Fidenae', 'Fidenae · Castel Giubileo', [41.9786, 12.5111], 'town', -1000, ALWAYS, [
      { from: -1000, to: -426, stage: 'urban', label: 'Fidenae (Tiber Bluff Citadel)', latinLabel: 'Fidenae', summary: 'Strategic river-bluff town controlling the Via Salaria crossing 9.5 km north of Rome.', dominantTrades: ['ferryman', 'farmer'], density: 0.65, propPolicy: 'village_hamlet' },
      { from: -426, to: 476, stage: 'urban', label: 'Fidenae (Roman River Town)', latinLabel: 'Fidenae', summary: 'Quiet Roman municipium and tufa-quarrying town along Via Salaria, infamous for its 27 CE amphitheater collapse.', dominantTrades: ['quarryman', 'farmer'], density: 0.50, propPolicy: 'village_hamlet' },
      { from: 476, to: 1600, stage: 'medieval', label: 'Castel Giubileo', latinLabel: 'Castrum Iubilaei', summary: 'Fortified hilltop farm-castle overlooking the Tiber valley north of Rome.', dominantTrades: ['shepherd', 'guard'], density: 0.36, propPolicy: 'village_hamlet' },
    ], { walledFrom: -800 }),

    mk('city-gabii', 'Gabii', 'Gabii · Castiglione', [41.8870, 12.7159], 'town', -1000, 1200, [
      { from: -1000, to: -300, stage: 'urban', label: 'Gabii (Ancient Latin City)', latinLabel: 'Gabii', summary: 'Major Latin city on a volcanic crater rim east of Rome where Romulus and Remus were said to be educated.', dominantTrades: ['quarryman', 'farmer'], density: 0.72, propPolicy: 'ceremonial_plaza' },
      { from: -300, to: 500, stage: 'contracted', label: 'Gabii & Lapis Gabinus Quarries', latinLabel: 'Gabii', summary: 'Famous for fireproof volcanic stone quarries supplying Rome\'s walls and Sanctuary of Juno Gabina.', dominantTrades: ['quarryman', 'farmer'], density: 0.42, propPolicy: 'village_hamlet' },
      { from: 500, to: 1200, stage: 'medieval', label: 'Castiglione (Ruined Gabii)', latinLabel: 'Castellio', summary: 'Medieval watchtower and monastery standing beside the abandoned Roman forum.', dominantTrades: ['shepherd'], density: 0.24, propPolicy: 'village_hamlet' },
    ], { walledFrom: -700 }),

    mk('city-tibur', 'Tibur (Tivoli)', 'Tibur · Civitas Tiburtina', [41.9595, 12.8016], 'city', -1000, ALWAYS, [
      { from: -1000, to: -338, stage: 'urban', label: 'Tibur (Hilltop Latin Acropolis)', latinLabel: 'Tibur', summary: 'Fortified acropolis commanding the dramatic Aniene waterfalls and Apennine pass east of Rome.', dominantTrades: ['quarryman', 'olive grower'], density: 0.72, propPolicy: 'ceremonial_plaza' },
      { from: -338, to: 540, stage: 'peak', label: 'Tibur & Hadrian\'s Villa', latinLabel: 'Tibur Superbum', summary: 'Sunlit hilltop resort of emperors and poets, source of Rome\'s travertine stone, surrounded by olive terraces and Hadrian\'s vast villa.', dominantTrades: ['quarryman', 'olive grower', 'architect'], density: 0.88, propPolicy: 'residential_elite' },
      { from: 540, to: 1600, stage: 'medieval', label: 'Tivoli (Fortified Hill Commune)', latinLabel: 'Tivoli', summary: 'Rival walled medieval commune perched above the Aniene cascades.', dominantTrades: ['miller', 'olive grower', 'stonecutter'], density: 0.72, propPolicy: 'village_hamlet' },
    ], { walledFrom: -600 }),

    mk('city-tusculum', 'Tusculum (Frascati)', 'Tusculum · Frascati', [41.7982, 12.7107], 'city', -1000, ALWAYS, [
      { from: -1000, to: 1191, stage: 'peak', label: 'Tusculum (Alban Ridge Citadel)', latinLabel: 'Tusculum', summary: 'Lofty Latin hilltop city and favored summer villa retreat of Cicero and Roman senators overlooking the entire Campagna.', dominantTrades: ['vintner', 'senator', 'gardener'], density: 0.80, propPolicy: 'residential_elite' },
      { from: 1191, to: 1600, stage: 'medieval', label: 'Frascati (Alban Wine Town)', latinLabel: 'Frascata', summary: 'Hillside vineyard town founded on the lower slope after Rome razed rival Tusculum in 1191 CE.', dominantTrades: ['vintner', 'farmer'], density: 0.62, propPolicy: 'village_hamlet' },
    ], { walledFrom: -700 }),

    mk('city-alba-longa', 'Alba Longa (Albano)', 'Alba Longa · Castra Albana', [41.7469, 12.6519], 'city', -1000, ALWAYS, [
      { from: -1000, to: -650, stage: 'peak', label: 'Alba Longa (Mother-City of Latium)', latinLabel: 'Alba Longa', summary: 'Legendary head of the Latin League stretched along the wooded rim of crater Lake Albano, mother-city of Rome.', dominantTrades: ['priest', 'vintner', 'herder'], density: 0.82, propPolicy: 'ceremonial_plaza' },
      { from: -650, to: 190, stage: 'urban', label: 'Bovillae & Alban Villas', latinLabel: 'Ager Albanus', summary: 'Imperial lakeside villas of Pompey and Domitian terraced above Lake Albano along Via Appia.', dominantTrades: ['vintner', 'gardener'], density: 0.62, propPolicy: 'residential_elite' },
      { from: 190, to: 540, stage: 'urban', label: 'Castra Albana (Legio II Parthica)', latinLabel: 'Castra Albana', summary: 'Walled legionary fortress established by Septimius Severus overlooking Via Appia and Lake Albano.', dominantTrades: ['soldier', 'vintner', 'smith'], density: 0.78, propPolicy: 'military_castra' },
      { from: 540, to: 1600, stage: 'medieval', label: 'Albano & Castel Gandolfo', latinLabel: 'Civitas Albana', summary: 'Episcopal hill-town and papal lake fortress crowning the forested Alban crater rim.', dominantTrades: ['vintner', 'monk', 'farmer'], density: 0.66, propPolicy: 'village_hamlet' },
    ], { walledFrom: -900 }),

    mk('city-bovillae', 'Bovillae', 'Bovillae (Via Appia)', [41.7637, 12.6180], 'town', -650, 900, [
      { from: -650, to: 500, stage: 'urban', label: 'Bovillae (Appian Way Station)', latinLabel: 'Bovillae', summary: 'First major posting-station town along Via Appia below the Alban Hills, housing the ancestral shrine of the Julii and a small circus.', dominantTrades: ['innkeeper', 'vintner', 'groom'], density: 0.58, propPolicy: 'guild_wagons_gates' },
      { from: 500, to: 900, stage: 'contracted', label: 'Frattocchie Ruins', latinLabel: 'Bovillae', summary: 'Small rural hamlet beside the ruined Appian posting-station.', dominantTrades: ['farmer', 'shepherd'], density: 0.25, propPolicy: 'village_hamlet' },
    ]),

    mk('city-nomentum', 'Nomentum (Mentana)', 'Nomentum', [42.0289, 12.6394], 'town', -800, ALWAYS, [
      { from: -800, to: 500, stage: 'urban', label: 'Nomentum (Sabine Wine Town)', latinLabel: 'Nomentum', summary: 'Latin-Sabine town at the end of Via Nomentana, celebrated by Seneca and Martial for its hillside vineyards.', dominantTrades: ['vintner', 'farmer'], density: 0.60, propPolicy: 'village_hamlet' },
      { from: 500, to: 1600, stage: 'medieval', label: 'Mentana (Castrum Nomentanum)', latinLabel: 'Nomentum', summary: 'Fortified medieval hill village where Pope Leo III met Charlemagne in 800 CE.', dominantTrades: ['vintner', 'shepherd'], density: 0.50, propPolicy: 'village_hamlet' },
    ], { walledFrom: -400 }),

    mk('city-lavinium', 'Lavinium', 'Lavinium · Pratica di Mare', [41.6616, 12.4784], 'town', -1000, ALWAYS, [
      { from: -1000, to: 450, stage: 'urban', label: 'Lavinium (Sacred Coastal City)', latinLabel: 'Lavinium', summary: 'Ancient Latin sanctuary city of the Thirteen Altars and Penates near the Silva Laurentina coast.', dominantTrades: ['priest', 'farmer'], density: 0.62, propPolicy: 'ceremonial_plaza' },
      { from: 450, to: 1600, stage: 'medieval', label: 'Pratica di Mare (Coastal Borgo)', latinLabel: 'Patrica', summary: 'Walled medieval hilltop hamlet overlooking the Laurentine pinewoods and Tyrrhenian Sea.', dominantTrades: ['shepherd', 'woodcutter'], density: 0.36, propPolicy: 'village_hamlet' },
    ], { walledFrom: -700 }),

    mk('city-praeneste', 'Praeneste (Palestrina)', 'Praeneste', [41.8391, 12.8921], 'city', -900, ALWAYS, [
      { from: -900, to: 540, stage: 'peak', label: 'Praeneste (Sanctuary of Fortuna)', latinLabel: 'Praeneste', summary: 'Terraced mountain citadel crowned by the colossal Sanctuary of Fortuna Primigenia overlooking the eastern Latian plain.', dominantTrades: ['bronzesmith', 'priest', 'farmer'], density: 0.80, propPolicy: 'ceremonial_plaza' },
      { from: 540, to: 1600, stage: 'medieval', label: 'Palestrina (Colonna Stronghold)', latinLabel: 'Penestrina', summary: 'Fortified mountain stronghold of the Colonna barons overlooking the eastern Campagna.', dominantTrades: ['guard', 'olive grower'], density: 0.62, propPolicy: 'village_hamlet' },
    ], { walledFrom: -700 }),

    mk('city-quintili', 'Villa dei Quintili', 'Villa Quintiliorum · Via Appia', [41.8314, 12.5525], 'villa', 140, 1450, [
      { from: 140, to: 540, stage: 'peak', label: 'Villa dei Quintili (Imperial Estate)', latinLabel: 'Villa Quintiliorum', summary: 'Palatial 24-hectare suburban villa with marble baths, aqueduct, and hippodrome garden commanding the fifth mile of Via Appia.', dominantTrades: ['steward', 'gardener'], density: 0.72, propPolicy: 'residential_elite' },
      { from: 540, to: 1450, stage: 'medieval', label: 'Santa Maria Nova (Fortified Farm)', latinLabel: 'Statuario', summary: 'Fortified medieval tower-farm built from the soaring brick ruins of the Quintili baths.', dominantTrades: ['shepherd', 'farmer'], density: 0.34, propPolicy: 'village_hamlet' },
    ]),
  ]
}

// ---------------------------------------------------------------------------
// Generic Regional Hinterland (for any future non-Rome city)
// ---------------------------------------------------------------------------

function buildGenericHinterland(
  frame: Frame,
  planName: string,
  era: Era,
  year: number,
  extent: number,
): RegionalLandscape {
  const rng = makeRng(hashString(`hinterland|${planName}`))
  const baseProfile = campagnaEraProfile(year)
  // Respect era.countryside weights if present so non-Rome timelines also evolve cleanly
  const cs = era.countryside ?? {}
  const forestShare = cs.forest ?? 0.25
  const farmShare = (cs.field ?? 0.35) + (cs.paddy ?? 0)
  const orchardShare = (cs.vineyard ?? 0) + (cs.olive ?? 0) + (cs.orchard ?? 0)
  const profile: CampagnaEraProfile = {
    forest: saturate(forestShare * 1.45),
    farming: saturate(farmShare * 1.35),
    orchard: saturate(orchardShare * 1.6),
    suburb: era.culture === 'prehistoric' ? 0.12 : era.culture === 'medieval' ? 0.48 : 0.78,
    marsh: saturate((cs.marsh ?? 0.08) * 2.4),
    medieval: era.culture === 'medieval' ? 0.9 : 0.0,
  }
  const macroZones: MacroZoneDef[] = []
  // 4 broad forested regions + 4 broad farming plains + 2 orchard belts arranged organically around the city
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2 + rng.range(-0.22, 0.22)
    const rad = rng.range(extent * 0.58, extent * 2.4)
    const kind: MacroZoneDef['kind'] = i % 3 === 0 ? 'forest' : i % 3 === 1 ? 'field' : 'orchard'
    macroZones.push({
      id: `gen-zone-${i}`,
      name: kind === 'forest' ? 'Regional Woodlands' : kind === 'field' ? 'Outer Farmlands' : 'Hillside Groves',
      latinName: kind === 'forest' ? 'Woodland Belt' : kind === 'field' ? 'Arable Plain' : 'Orchards',
      kind,
      center: [Math.cos(ang) * rad, Math.sin(ang) * rad],
      rx: rng.range(2400, 6200),
      rz: rng.range(1800, 4800),
      rot: ang + rng.range(-0.4, 0.4),
      strength: rng.range(0.95, 1.28),
      persistInEmpire: 0.85,
    })
  }
  // 4 cardinal regional roads & 4 distant villages
  const roads: RegionalRoad[] = []
  const distantCities: DistantCityDef[] = []
  const clusters: ExtramuralClusterDef[] = []
  const dirs = ['North', 'East', 'South', 'West']
  for (let i = 0; i < 4; i++) {
    const ang = i * (Math.PI / 2) + rng.range(-0.25, 0.25)
    const dx = Math.cos(ang), dz = Math.sin(ang)
    const pts: V2[] = []
    for (const r of [extent * 0.35, extent * 0.6, extent * 0.95, extent * 1.5, extent * 2.6, extent * 4.5]) {
      const bend = (sNoise(dx * r / 3500, dz * r / 3500, 700 + i) - 0.5) * r * 0.14
      pts.push([dx * r - dz * bend, dz * r + dx * bend])
    }
    roads.push({
      id: `gen-road-${i}`,
      name: `${dirs[i]} Regional Road`,
      latinName: `${dirs[i]} Highway`,
      from: -ALWAYS, to: ALWAYS, pavedFrom: era.culture === 'prehistoric' ? 9999 : -ALWAYS,
      width: 8.5, linedTrees: i % 2 === 0,
      summary: `Primary regional highway linking ${planName} with outer villages and agricultural estates.`,
      pts,
    })
    const cPos = pts[1]
    clusters.push({
      id: `gen-ext-${i}`,
      name: `${dirs[i]} Gate Suburb`,
      latinName: `${dirs[i]} Extramural Hamlet`,
      kind: 'ribbon',
      center: cPos,
      rot: ang,
      spanL: 520, spanW: 180, count: 24,
      from: -ALWAYS, to: ALWAYS,
      phases: [{
        from: -ALWAYS, to: ALWAYS, stage: 'village',
        label: `${dirs[i]} Extramural Suburb`, summary: `Roadside houses, inns, and farmsteads outside the ${dirs[i].toLowerCase()} gate.`,
        dominantTrades: ['farmer', 'innkeeper'], density: 0.55, propPolicy: 'village_hamlet',
      }],
    })
    const dPos = pts[4]
    distantCities.push({
      id: `gen-city-${i}`,
      name: `${dirs[i]} Market Town`,
      latinName: `${dirs[i]} Regional Settlement`,
      at: [frame.lat0, frame.lng0],
      center: dPos,
      size: 'town',
      from: -ALWAYS, to: ALWAYS,
      walledFrom: -ALWAYS,
      phases: [{
        from: -ALWAYS, to: ALWAYS, stage: 'urban',
        label: `${dirs[i]} Market Town`, summary: `Nearby regional town connected to ${planName} along the ${dirs[i].toLowerCase()} road.`,
        dominantTrades: ['merchant', 'farmer'], density: 0.65, propPolicy: 'village_hamlet',
      }],
    })
  }
  void baseProfile
  return {
    isRome: false, frame, year, profile,
    macroZones, roads, rivers: [], clusters, distantCities,
    seaCoastSignedDist: null,
  }
}

export function createRegionalLandscape(
  frame: Frame,
  planName: string,
  era: Era,
  year: number,
  extent: number,
): RegionalLandscape {
  if (planName !== 'Rome') return buildGenericHinterland(frame, planName, era, year, extent)
  const L = (p: LatLng) => toLocal(frame, p)
  return {
    isRome: true,
    frame,
    year,
    profile: campagnaEraProfile(year),
    macroZones: buildRomeMacroZones(L),
    roads: buildRomeRegionalRoads(L),
    rivers: buildRomeRegionalRivers(L),
    clusters: buildRomeExtramuralClusters(),
    distantCities: buildRomeDistantCities(L),
    seaCoastSignedDist: romeTyrrhenianCoastDist,
  }
}

// ---------------------------------------------------------------------------
// Continuous Ecological Region Evaluator (shared by Ground, farLand, Time Machine)
// ---------------------------------------------------------------------------

export interface CampagnaRegionSample {
  /** 0..1 woodland/forest cover weight */
  forest: number
  /** 0..1 arable golden grain/tilled farmland weight */
  field: number
  /** 0..1 olive/vineyard/orchard hillside weight */
  orchard: number
  /** 0..1 open pasture/meadow weight */
  pasture: number
  /** 0..1 marsh/wetland weight */
  marsh: number
  /** Best CountrysideKind for parcel generation */
  kind: CountrysideKind
}

export function sampleCampagnaRegion(
  ctx: RegionalLandscape,
  x: number,
  z: number,
  slope: number,
  elevationY: number,
  riverDist: number,
): CampagnaRegionSample {
  const p = ctx.profile
  // Organic domain warp so regional borders curve like real watersheds & ridges (zero ellipses!)
  const wx = x + (fbm2(x / 2600, z / 2600, 401) - 0.5) * 1050
  const wz = z + (fbm2(x / 2600, z / 2600, 409) - 0.5) * 1050

  let zForest = 0, zField = 0, zOrchard = 0, zPasture = 0, zMarsh = 0
  for (const mz of ctx.macroZones) {
    const w = ellipseWeight(wx, wz, mz.center[0], mz.center[1], mz.rx, mz.rz, mz.rot) * mz.strength
    if (w < 0.01) continue
    if (mz.kind === 'forest') {
      const keep = mz.persistInEmpire ?? 0.72
      // Named woods shrink slightly at imperial peak, then expand again in early medieval times
      const scale = keep + (1 - keep) * p.forest
      zForest = Math.max(zForest, w * scale)
    } else if (mz.kind === 'field') {
      zField = Math.max(zField, w)
    } else if (mz.kind === 'orchard') {
      zOrchard = Math.max(zOrchard, w)
    } else if (mz.kind === 'pasture') {
      zPasture = Math.max(zPasture, w)
    } else if (mz.kind === 'marsh') {
      zMarsh = Math.max(zMarsh, w)
    }
  }

  // Natural topographic & climatic drivers
  const macroWood = fbm2(wx / 2400, wz / 2400, 503)
  const macroFarm = fbm2(wx / 2900, wz / 2900, 521)
  const highWood = smoothstep(105, 290, elevationY) * 0.85
  const steepWood = smoothstep(0.08, 0.24, slope) * 0.72
  const riparian = saturate(1 - riverDist / 160)
  const flatPlain = 1 - smoothstep(0.07, 0.22, slope)
  const gentleSlope = smoothstep(0.03, 0.11, slope) * (1 - smoothstep(0.22, 0.38, slope))

  // Combine named ecological belts + era-driven clearing/regrowth
  let forest = saturate(
    zForest * (0.72 + p.forest * 0.45)
    + highWood * (0.68 + p.forest * 0.35)
    + steepWood * (0.45 + p.forest * 0.45)
    + Math.max(0, macroWood - (0.66 - p.forest * 0.36)) * (0.85 + p.forest * 1.15)
    + riparian * 0.22 * p.forest,
  )

  let marsh = saturate(
    (zMarsh * 0.85 + riparian * flatPlain * 0.55) * (0.35 + p.marsh * 0.95),
  )

  let field = saturate(
    (zField * 0.92 + flatPlain * macroFarm * 0.58) * p.farming * (1 - forest * 0.72) * (1 - marsh * 0.75),
  )

  let orchard = saturate(
    (zOrchard * 0.92 + gentleSlope * 0.55) * (0.35 + p.orchard * 0.85) * (1 - forest * 0.62) * (1 - marsh * 0.8),
  )

  // Open meadows/pastures expand in the medieval Agro Romano as arable grain recedes
  let pasture = saturate(
    (0.28 + zPasture * 0.65 + p.medieval * 0.52) * (1 - forest * 0.65) * (1 - field * 0.58) * (1 - marsh * 0.7),
  )

  // Ensure crisp regional separation (distinct forest vs golden farm vs olive/vineyard vs pasture!)
  const sum = forest + field + orchard + pasture + marsh + 1e-4
  forest /= sum
  field /= sum
  orchard /= sum
  pasture /= sum
  marsh /= sum

  // Winner picks the parcel kind with organic micro-variation
  const jitter = (sNoise(x / 520, z / 520, 541) - 0.5) * 0.14
  let kind: CountrysideKind = 'pasture'
  if (marsh > 0.34 && slope < 0.08) kind = 'marsh'
  else if (forest + jitter > 0.34 && forest >= field * 0.88) kind = 'forest'
  else if (field - jitter > 0.29 && field >= orchard * 0.92) kind = 'field'
  else if (orchard > 0.26) kind = sNoise(x / 460, z / 460, 547) > 0.46 ? 'vineyard' : 'olive'
  else if (slope > 0.20) kind = 'scrub'
  else kind = 'pasture'

  return { forest, field, orchard, pasture, marsh, kind }
}

// ---------------------------------------------------------------------------
// Far-land Rivers / Coast / Roads Distance Queries
// ---------------------------------------------------------------------------

export function sampleFarWaterMask(ctx: RegionalLandscape, x: number, z: number): {
  water: number
  shore: number
  isSea: boolean
  isLake: boolean
  lakeY: number | null
} {
  let water = 0
  let shore = 0
  let isSea = false
  let isLake = false
  let lakeY: number | null = null

  if (ctx.seaCoastSignedDist) {
    const dCoast = ctx.seaCoastSignedDist(x, z)
    if (dCoast < 900) {
      const seaW = 1 - smoothstep(-350, 350, dCoast)
      if (seaW > water) { water = seaW; isSea = seaW > 0.35 }
      shore = Math.max(shore, 1 - smoothstep(0, 850, Math.abs(dCoast)))
    }
  }
  for (const r of ctx.rivers) {
    if (r.kind === 'lake' && r.center && r.rx && r.rz) {
      const dx = (x - r.center[0]) / r.rx, dz = (z - r.center[1]) / r.rz
      const d = Math.hypot(dx, dz)
      if (d < 1.35) {
        const lw = 1 - smoothstep(0.82, 1.05, d)
        if (lw > water) { water = lw; isLake = lw > 0.35; lakeY = r.waterY ?? null }
        shore = Math.max(shore, 1 - smoothstep(0.85, 1.25, d))
      }
    } else if (r.pts.length >= 2) {
      // Skip Fossa Traiana before Claudius (46 CE)
      if (r.id === 'canal-fossa-traiana' && ctx.year < 46) continue
      const d = polylineDist([x, z], r.pts)
      const hw = Math.max(r.width * 0.72, 115) // wide enough to read cleanly on farLand grid
      if (d < hw * 3.5) {
        const rw = 1 - smoothstep(hw * 0.55, hw * 1.35, d)
        water = Math.max(water, rw)
        shore = Math.max(shore, 1 - smoothstep(hw * 0.8, hw * 2.8, d))
      }
    }
  }
  return { water, shore, isSea, isLake, lakeY }
}

export function sampleFarRoadMask(ctx: RegionalLandscape, x: number, z: number): number {
  let mask = 0
  for (const rd of ctx.roads) {
    if (ctx.year < rd.from || ctx.year >= rd.to) continue
    const d = polylineDist([x, z], rd.pts)
    // Scale road visual width gently with distance from center so consular highways trace smoothly across farLand
    const distR = Math.hypot(x, z)
    const hw = Math.max(48, Math.min(185, 42 + (distR - 5500) * 0.0055))
    if (d < hw * 1.9) {
      const m = 1 - smoothstep(hw * 0.45, hw * 1.45, d)
      if (m > mask) mask = m
    }
  }
  return mask
}

// ---------------------------------------------------------------------------
// Near-Ground Extramural Settlements, Bridges & Villas Builder
// ---------------------------------------------------------------------------

export interface ExtramuralTree {
  kind: TreeKind
  x: number
  y: number
  z: number
  s: number
  r: number
  from: number
  to: number
}

export interface ExtramuralRoadQuad {
  pts: V2[]
  c: string
  life: Life
  paving: number
}

export interface ExtramuralBuildInput {
  ctx: RegionalLandscape
  ground: Ground
  obstacles: Obstacles
  /** Returns true if point lies inside any built urban district or monument ground */
  isUrban: (p: V2) => boolean
  /** Returns true if point is on water */
  wetAt: (p: V2) => boolean
  /** Paint ground cover yard/road cleanly */
  paintYard: (poly: V2[], hex: string, life: Life, priority: number, surface: number) => void
  /** Paint soft organic feathered earth/gravel yard disc under extramural village buildings */
  paintDisc?: (x: number, z: number, r: number, hex: string, life: Life, priority: number, surface: number, strength?: number) => void
  extent: number
  window: [number, number]
  era: Era
  seed: number
  /** Surface enum values passed in to avoid circular runtime imports */
  surfaces: { earth: number; gravel: number; basalt: number; cobbles: number; garden: number; field: number }
  pavings: { basalt: number; cobbles: number; earth: number }
}

export interface ExtramuralBuildOutput {
  solids: Solid[]
  trees: ExtramuralTree[]
  roadQuads: ExtramuralRoadQuad[]
}

/** Build an arched stone or timber regional bridge spanning [a -> b] over Tiber / Aniene */
function buildRegionalBridge(
  solids: Solid[],
  ground: Ground,
  a: V2,
  b: V2,
  width: number,
  arches: number,
  isStone: boolean,
  hasTower: boolean,
  life: Life,
): void {
  const dx = b[0] - a[0], dz = b[1] - a[1]
  const len = Math.hypot(dx, dz)
  if (len < 12) return
  const rot = Math.atan2(dz, dx)
  const ux = dx / len, uz = dz / len
  const nx = -uz, nz = ux
  const yA = ground.height(a[0], a[1]), yB = ground.height(b[0], b[1])
  const midY = ground.height((a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5)
  const deckY = Math.max(yA, yB, midY + 7.5) + 1.4
  const pierFoot = Math.min(midY - 3.5, yA - 4, yB - 4)
  const stoneC = '#d3c2a4'
  const trimC = '#bfa989'
  const roadC = isStone ? '#766b62' : '#9c7c57'

  // Deck roadway + side parapets
  const mx = (a[0] + b[0]) * 0.5, mz = (a[1] + b[1]) * 0.5
  solids.push({
    t: 'box', x: mx, y: deckY - 1.3, z: mz, w: len + 6, d: width, h: 1.5, rot,
    c: isStone ? stoneC : '#8b6844',
    surf: isStone ? { k: SURF.masonry, s: MASONRY.ashlar, a: 0.7, b: 1.5 } : { k: SURF.wood },
    top: { k: SURF.paving, s: isStone ? 0 : 4, a: 1.0 },
    life, g: pierFoot,
  })
  // Roadway surface crown
  solids.push({
    t: 'box', x: mx, y: deckY + 0.15, z: mz, w: len + 5, d: width - 1.4, h: 0.25, rot,
    c: roadC, top: { k: SURF.paving, s: isStone ? 0 : 4, a: 1.0 }, life, g: pierFoot,
  })
  // Side stone/timber parapets
  for (const side of [-1, 1]) {
    solids.push({
      t: 'box',
      x: mx + nx * side * (width * 0.5 - 0.45),
      y: deckY + 0.15,
      z: mz + nz * side * (width * 0.5 - 0.45),
      w: len + 4, d: 0.75, h: isStone ? 1.25 : 1.05, rot,
      c: isStone ? trimC : '#765738',
      surf: isStone ? { k: SURF.masonry, s: MASONRY.ashlar, a: 0.5, b: 1.1 } : { k: SURF.wood },
      life, g: pierFoot,
    })
  }
  // Arched spandrel arcade + sturdy river piers with cutwaters
  const spanCount = Math.max(2, arches)
  const pierStep = len / spanCount
  if (isStone) {
    solids.push({
      t: 'arcade', x: mx, y: pierFoot, z: mz,
      w: len, d: width - 0.6, h: deckY - 1.1 - pierFoot, rot,
      n: spanCount, aw: pierStep * 0.64, ah: Math.max(2.5, (deckY - pierFoot) * 0.42),
      c: stoneC, surf: { k: SURF.masonry, s: MASONRY.ashlar, a: 0.75, b: 1.6 },
      life, g: pierFoot,
    })
  }
  for (let i = 0; i <= spanCount; i++) {
    const t = i / spanCount
    const px = a[0] + dx * t, pz = a[1] + dz * t
    const pierH = deckY - 0.9 - pierFoot
    solids.push({
      t: 'box', x: px, y: pierFoot, z: pz,
      w: isStone ? 3.4 : 1.8, d: width + (isStone ? 2.6 : 0.8), h: pierH, rot,
      c: isStone ? trimC : '#6d5034',
      surf: isStone ? { k: SURF.masonry, s: MASONRY.ashlar, a: 0.7, b: 1.4 } : { k: SURF.wood },
      life, g: pierFoot,
    })
    // Pointed upstream & downstream stone cutwater starlings (rostra) on river piers
    if (isStone && i > 0 && i < spanCount) {
      const cutH = Math.max(2.6, pierH * 0.62)
      for (const side of [-1, 1]) {
        const cx = px + nx * side * (width * 0.5 + 1.55)
        const cz = pz + nz * side * (width * 0.5 + 1.55)
        solids.push({
          t: 'box', x: cx, y: pierFoot, z: cz,
          w: 2.3, d: 2.3, h: cutH, rot: rot + Math.PI * 0.25,
          c: '#c8b698', surf: { k: SURF.masonry, s: MASONRY.ashlar, a: 0.55, b: 1.2 },
          life, g: pierFoot,
        })
        solids.push({
          t: 'pyr', x: cx, y: pierFoot + cutH - 0.05, z: cz,
          w: 2.45, d: 2.45, h: 1.25, rot: rot + Math.PI * 0.25,
          c: '#dcd0ba', surf: { k: SURF.masonry, s: MASONRY.ashlar, a: 0.5, b: 1.0 },
          life, g: pierFoot,
        })
      }
    }
  }
  // Grounded stone approach abutments & travertine parapet coping
  if (isStone) {
    for (const endSign of [-1, 1]) {
      const ex = (endSign < 0 ? a[0] : b[0]) + ux * endSign * 4.5
      const ez = (endSign < 0 ? a[1] : b[1]) + uz * endSign * 4.5
      const ey = ground.height(ex, ez) - 1.2
      solids.push({
        t: 'box', x: ex, y: ey, z: ez,
        w: 8.5, d: width + 1.8, h: Math.max(1.8, deckY - 0.2 - ey), rot,
        c: stoneC, surf: { k: SURF.masonry, s: MASONRY.ashlar, a: 0.7, b: 1.4 },
        top: { k: SURF.paving, s: 0, a: 1.0 },
        life, g: ey,
      })
    }
  }
  // Medieval fortified bridge gatehouse tower (Ponte Milvio, Ponte Salario, Ponte Nomentano!)
  if (hasTower) {
    const tx = b[0] - ux * 6, tz = b[1] - uz * 6
    solids.push({
      t: 'box', x: tx, y: deckY + 0.1, z: tz,
      w: 8.5, d: width + 2.4, h: 13.5, rot,
      c: '#b99d7c', surf: { k: SURF.masonry, s: MASONRY.brick, a: 0.5, b: 1.1 },
      life, g: deckY,
    })
    solids.push({
      t: 'box', x: tx, y: deckY + 13.5, z: tz,
      w: 9.2, d: width + 3.0, h: 1.6, rot,
      c: '#9d8265', surf: { k: SURF.masonry, s: MASONRY.brick, a: 0.4, b: 0.9 },
      life, g: deckY,
    })
  }
}

/** Emit one charming, grounded extramural house, villa, tavern, barn, hut, or medieval tower */
function addExtramuralBuilding(
  solids: Solid[],
  ground: Ground,
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  rot: number,
  style: 'hut' | 'roman_house' | 'roman_villa' | 'roman_tomb' | 'medieval_house' | 'medieval_tower' | 'barn',
  life: Life,
  rng: Rng,
  canPlaceWing?: (wx: number, wz: number, wrad: number) => boolean,
): void {
  const hw = w * 0.5, hd = d * 0.5
  const cs = Math.cos(rot), sn = Math.sin(rot)
  const localPt = (u: number, v: number): V2 => [x + u * cs - v * sn, z + u * sn + v * cs]
  const gy = Math.min(
    ground.height(x, z),
    ground.height(x + hw * cs - hd * sn, z + hw * sn + hd * cs),
    ground.height(x - hw * cs - hd * sn, z - hw * sn + hd * cs),
    ground.height(x + hw * cs + hd * sn, z + hw * sn - hd * cs),
    ground.height(x - hw * cs + hd * sn, z - hw * sn - hd * cs),
  ) - 0.55

  if (style === 'hut') {
    const r = Math.max(w, d) * 0.48
    // Low drystone footing + timber post rim + thatched conical roof + doorway lintel
    solids.push({
      t: 'cyl', x, y: gy, z, r: r * 1.04, h: 0.72, seg: 10,
      c: '#998972', surf: { k: SURF.masonry, s: MASONRY.ashlar, a: 0.45, b: 0.9 }, life, g: gy,
    })
    solids.push({
      t: 'cyl', x, y: gy + 0.65, z, r, h: h * 0.60, seg: 10,
      c: rng.pick(['#b59874', '#a88b68', '#be9f78']),
      surf: { k: SURF.plaster, s: 1 }, life, g: gy,
    })
    solids.push({
      t: 'cyl', x, y: gy + h * 0.64, z, r: r * 1.22, r2: 0.28, h: h * 0.66, seg: 10,
      c: rng.pick(['#a88c52', '#9b7f48', '#b4985a']),
      surf: { k: SURF.roof, s: ROOF.thatch, a: 0.7 }, life, g: gy,
    })
    const [dx, dz] = localPt(0, r * 0.96)
    solids.push({
      t: 'box', x: dx, y: gy + 0.55, z: dz, w: 1.35, d: 0.45, h: 1.9, rot,
      c: '#423022', surf: { k: SURF.wood }, life, g: gy, detail: true,
    })
    return
  }

  if (style === 'roman_tomb') {
    // Classic Appian Way drum mausoleum or square funerary monument
    if (rng.chance(0.45)) {
      const r = Math.min(w, d) * 0.48
      solids.push({ t: 'box', x, y: gy, z, w: r * 2.24, d: r * 2.24, h: 2.6, rot, c: '#d8cbb4', surf: { k: SURF.masonry, s: MASONRY.ashlar, a: 0.6, b: 1.3 }, life, g: gy })
      solids.push({ t: 'cyl', x, y: gy + 2.5, z, r, h: h * 0.85, seg: 14, c: '#dfd3be', surf: { k: SURF.masonry, s: MASONRY.ashlar, a: 0.6, b: 1.2 }, life, g: gy })
      solids.push({ t: 'cyl', x, y: gy + 2.5 + h * 0.84, z, r: r * 1.05, h: 0.48, seg: 14, c: '#cab89b', surf: { k: SURF.masonry, s: MASONRY.ashlar, a: 0.5, b: 1.1 }, life, g: gy })
      solids.push({ t: 'cyl', x, y: gy + 2.9 + h * 0.84, z, r: r * 0.90, r2: 0.35, h: 2.3, seg: 12, c: '#5c7c3e', surf: { k: SURF.foliage }, life, g: gy })
    } else {
      solids.push({ t: 'box', x, y: gy, z, w: w + 0.6, d: d + 0.6, h: 1.4, rot, c: '#cfc0a6', surf: { k: SURF.masonry, s: MASONRY.ashlar, a: 0.6, b: 1.2 }, life, g: gy })
      solids.push({ t: 'box', x, y: gy + 1.35, z, w, d, h: h - 1.3, rot, c: rng.pick(['#d6c4a8', '#c9a684', '#dfd2bc']), surf: { k: SURF.masonry, s: MASONRY.brick, a: 0.45, b: 1.1 }, life, g: gy })
      solids.push({ t: 'pyr', x, y: gy + h - 0.1, z, w: w * 1.08, d: d * 1.08, h: h * 0.38, rot, c: '#c8b498', surf: { k: SURF.masonry, s: MASONRY.ashlar, a: 0.5, b: 1.1 }, life, g: gy })
    }
    return
  }

  if (style === 'medieval_tower') {
    const tw = Math.min(w, 8.5), td = Math.min(d, 8.5)
    solids.push({
      t: 'box', x, y: gy, z, w: tw + 0.5, d: td + 0.5, h: 2.2, rot,
      c: '#a69378', surf: { k: SURF.masonry, s: MASONRY.ashlar, a: 0.6, b: 1.3 },
      life, g: gy,
    })
    solids.push({
      t: 'box', x, y: gy + 2.1, z, w: tw, d: td, h: h - 2.1, rot,
      c: rng.pick(['#b59674', '#a88968', '#bfa382']),
      surf: { k: SURF.facade, s: FACADE.tower, a: 3.4, b: 2.8, base: gy, stoneBase: true },
      life, g: gy,
    })
    solids.push({
      t: 'box', x, y: gy + h, z, w: tw + 0.75, d: td + 0.75, h: 1.5, rot,
      c: '#997c5e', surf: { k: SURF.masonry, s: MASONRY.brick, a: 0.45, b: 1.0 },
      life, g: gy,
    })
    return
  }

  const wallCol = style === 'roman_villa'
    ? rng.pick(['#eadbc1', '#e3d0ae', '#ece0ca', '#dfc39b'])
    : style === 'medieval_house'
      ? rng.pick(['#cfb796', '#c4a884', '#d6c1a2', '#bc9e7c'])
      : style === 'barn'
        ? rng.pick(['#c6a883', '#bb9c76', '#d1b590'])
        : rng.pick(['#e2cda9', '#d8bd96', '#e7d6ba', '#d2ac87'])
  const roofCol = style === 'barn'
    ? rng.pick(['#a85d3d', '#9b5537', '#b56a46'])
    : rng.pick(['#be613c', '#c96c44', '#b45836', '#d1784e', '#a95132'])
  const plinthCol = style === 'medieval_house' ? '#a6947c' : '#c6b69a'
  const trimWood = '#684c35'
  const shutterCol = style === 'medieval_house' ? '#5f4631' : rng.pick(['#695039', '#5a6344', '#7b4933'])

  const facadeStyle = style === 'roman_villa' ? FACADE.domus
    : style === 'medieval_house' ? FACADE.townhouse
      : style === 'barn' ? FACADE.timber : FACADE.insula

  // 1. Grounded travertine/tufa ashlar plinth locking the building cleanly into Campagna terrain
  const plinthH = Math.min(1.5, Math.max(0.95, h * 0.16))
  solids.push({
    t: 'box', x, y: gy, z, w: w + 0.36, d: d + 0.36, h: plinthH, rot,
    c: plinthCol,
    surf: { k: SURF.masonry, s: MASONRY.ashlar, a: 0.55, b: 1.2 },
    life, g: gy,
  })
  // 2. Main plastered/brick body
  solids.push({
    t: 'box', x, y: gy + plinthH - 0.05, z, w, d, h: h - plinthH + 0.05, rot,
    c: wallCol,
    surf: { k: SURF.facade, s: facadeStyle, a: 3.0, b: 2.6, base: gy, stoneBase: true },
    life, g: gy,
  })
  // 3. Dark aged cedar eave cornice band beneath terracotta eaves (adds sharp silhouette contrast at all zoom levels!)
  solids.push({
    t: 'box', x, y: gy + h - 0.42, z, w: w + 0.48, d: d + 0.48, h: 0.36, rot,
    c: trimWood, surf: { k: SURF.wood }, life, g: gy,
  })
  // 4. Crisp terracotta hip or gable roof with generous overhang
  const roofH = Math.max(1.9, Math.min(4.8, Math.min(w, d) * 0.29))
  solids.push({
    t: style === 'roman_villa' || rng.chance(0.55) ? 'hip' : 'gable',
    x, y: gy + h - 0.14, z, w: w + 1.05, d: d + 1.05, h: roofH, rot,
    c: roofCol,
    surf: { k: SURF.roof, s: ROOF.terracotta, a: 0.55 },
    life, g: gy,
  })

  // 5. Real architectural details (`detail: true` so far-mesh stays ultra-lean while close/mid views look handcrafted!):
  //    framed doorway, timber/linen awning, recessed shuttered upper windows, and terracotta chimney flue
  const floors = Math.max(1, Math.min(3, Math.round(h / 3.2)))
  const winCount = Math.max(2, Math.min(5, Math.floor((w - 2.2) / 3.0)))
  for (const side of [1, -1]) {
    const faceV = side * (hd + 0.05)
    // Ground-floor framed door + timber lintel/awning on front face
    if (side === 1) {
      const [dx, dz] = localPt(0, faceV)
      solids.push({
        t: 'box', x: dx, y: gy + plinthH * 0.65, z: dz, w: 1.85, d: 0.16, h: 2.45, rot,
        c: '#3c2b20', surf: { k: SURF.wood }, life, g: gy, detail: true,
      })
      const [ax, az] = localPt(0, faceV + 0.55)
      solids.push({
        t: 'box', x: ax, y: gy + plinthH * 0.65 + 2.38, z: az, w: 2.6, d: 1.25, h: 0.18, rot,
        c: style === 'roman_house' ? rng.pick(['#b85838', '#c67d46', '#7b5a3c']) : '#7a593a',
        surf: { k: style === 'roman_house' ? SURF.cloth : SURF.wood }, life, g: gy, detail: true,
      })
    }
    // Shuttered window bays across all storeys
    for (let fl = 0; fl < floors; fl++) {
      const wy = gy + plinthH + 0.85 + fl * 2.9
      if (wy + 1.35 > gy + h - 0.45) continue
      for (let wi = 0; wi < winCount; wi++) {
        const u = ((wi + 0.5) / winCount - 0.5) * (w - 2.4)
        if (side === 1 && fl === 0 && Math.abs(u) < 1.55) continue
        const [wx, wz] = localPt(u, faceV)
        solids.push({
          t: 'box', x: wx, y: wy, z: wz, w: 0.96, d: 0.14, h: 1.22, rot,
          c: '#30251e', surf: { k: SURF.wood }, life, g: gy, detail: true,
        })
        const [sx, sz] = localPt(u, faceV + side * 0.06)
        solids.push({
          t: 'box', x: sx, y: wy - 0.08, z: sz, w: 1.22, d: 0.18, h: 0.14, rot,
          c: '#d8cbb4', surf: { k: SURF.masonry, s: MASONRY.ashlar, a: 0.4, b: 0.8 }, life, g: gy, detail: true,
        })
        if (style !== 'barn') {
          for (const shSide of [-1, 1]) {
            const [shx, shz] = localPt(u + shSide * 0.64, faceV + side * 0.04)
            solids.push({
              t: 'box', x: shx, y: wy + 0.04, z: shz, w: 0.34, d: 0.10, h: 1.14, rot,
              c: shutterCol, surf: { k: SURF.wood }, life, g: gy, detail: true,
            })
          }
        }
      }
    }
  }
  // Rustic stone/brick hearth chimney on houses & villas
  if (style !== 'barn' && rng.chance(0.68)) {
    const [cx, cz] = localPt(w * 0.28, -d * 0.18)
    solids.push({
      t: 'box', x: cx, y: gy + h + roofH * 0.35, z: cz, w: 0.95, d: 0.95, h: roofH * 0.72 + 0.8, rot,
      c: '#b58d70', surf: { k: SURF.masonry, s: MASONRY.brick, a: 0.35, b: 0.75 }, life, g: gy, detail: true,
    })
  }

  // 6. Roman villae rusticae: arched travertine loggia porch + verified-clear courtyard wing & garden wall!
  if (style === 'roman_villa') {
    const loggiaD = 2.6
    const [lx, lz] = localPt(0, hd + loggiaD * 0.5)
    if (!canPlaceWing || canPlaceWing(lx, lz, Math.max(w * 0.45, 5))) {
      const loggiaH = Math.min(3.5, h * 0.56)
      solids.push({
        t: 'arcade', x: lx, y: gy + 0.35, z: lz, w: w * 0.82, d: loggiaD, h: loggiaH, rot,
        n: Math.max(3, Math.min(6, Math.round(w / 3.4))), aw: 2.1, ah: loggiaH * 0.68,
        c: '#e6d8be', surf: { k: SURF.masonry, s: MASONRY.ashlar, a: 0.55, b: 1.2 },
        life, g: gy,
      })
      solids.push({
        t: 'box', x: lx, y: gy + 0.35 + loggiaH - 0.1, z: lz, w: w * 0.86, d: loggiaD + 0.45, h: 0.42, rot,
        c: roofCol, surf: { k: SURF.roof, s: ROOF.terracotta, a: 0.5 },
        life, g: gy,
      })
    }
    if (w >= 15) {
      const wingW = w * 0.42, wingD = d * 0.68, wingH = h * 0.78
      const ox = (w * 0.5 - wingW * 0.5) * cs - (d * 0.5 + wingD * 0.44) * sn
      const oz = (w * 0.5 - wingW * 0.5) * sn + (d * 0.5 + wingD * 0.44) * cs
      const wx = x + ox, wz = z + oz
      const wingRad = Math.hypot(wingW, wingD) * 0.52
      if (!canPlaceWing || canPlaceWing(wx, wz, wingRad)) {
        solids.push({
          t: 'box', x: wx, y: gy, z: wz, w: wingW + 0.3, d: wingD + 0.3, h: plinthH, rot,
          c: plinthCol, surf: { k: SURF.masonry, s: MASONRY.ashlar, a: 0.55, b: 1.2 },
          life, g: gy,
        })
        solids.push({
          t: 'box', x: wx, y: gy + plinthH - 0.05, z: wz, w: wingW, d: wingD, h: wingH - plinthH + 0.05, rot,
          c: shade(wallCol, 0.96),
          surf: { k: SURF.facade, s: FACADE.domus, a: 2.9, b: 2.5, base: gy, stoneBase: true },
          life, g: gy,
        })
        solids.push({
          t: 'hip', x: wx, y: gy + wingH - 0.15, z: wz, w: wingW + 0.8, d: wingD + 0.8, h: roofH * 0.78, rot,
          c: shade(roofCol, 0.95), surf: { k: SURF.roof, s: ROOF.terracotta, a: 0.55 },
          life, g: gy,
        })
        // Low tufa courtyard garden wall enclosing the villa yard opposite the wing
        const [gx, gz] = localPt(-w * 0.24, d * 0.5 + wingD * 0.78)
        solids.push({
          t: 'box', x: gx, y: gy, z: gz, w: w * 0.52, d: 0.65, h: 1.85, rot,
          c: '#cbb99d', surf: { k: SURF.masonry, s: MASONRY.ashlar, a: 0.5, b: 1.1 },
          life, g: gy, detail: true,
        })
      }
    }
  }
}

export function buildExtramuralFeatures(inp: ExtramuralBuildInput): ExtramuralBuildOutput {
  const { ctx, ground, obstacles, isUrban, wetAt, paintYard, paintDisc, extent, window: [w0, w1], era, seed, surfaces, pavings } = inp
  const solids: Solid[] = []
  const trees: ExtramuralTree[] = []
  const roadQuads: ExtramuralRoadQuad[] = []
  const half = extent - 120
  const midYear = Math.round((w0 + w1) * 0.5)

  // Keep track of placed extramural footprints so buildings never overlap each other
  const placed: { x: number; z: number; r: number }[] = []
  const registerPlacedBuilding = (x: number, z: number, rad: number, life: Life, id: string) => {
    placed.push({ x, z, r: rad })
    const r = Math.max(3, rad + 1.2)
    obstacles.add({
      life,
      poly: [[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]],
      kind: 'building',
      id,
    })
  }
  const canPlace = (x: number, z: number, rad: number, life: Life): boolean => {
    if (Math.abs(x) > half - 90 || Math.abs(z) > half - 90) return false
    if (wetAt([x, z])) return false
    if (ground.slope(x, z) > 0.27) return false
    if (isUrban([x, z])) return false
    // Clear of water banks (full 8-point perimeter + 7.5 m riverbank setback) & existing obstacles
    const ring: V2[] = [[x, z]]
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2
      const pt: V2 = [x + Math.cos(a) * (rad + 4.5), z + Math.sin(a) * (rad + 4.5)]
      if (wetAt(pt) || wetAt([x + Math.cos(a) * (rad + 8.5), z + Math.sin(a) * (rad + 8.5)])) return false
      ring.push(pt)
    }
    const obsEnd = obstacles.until(ring, life)
    if (obsEnd === null || obsEnd < life.to) return false
    // Extra clearance from walls specifically so nothing crowds the outside face of Aurelian/Servian walls
    for (const o of obstacles.at([x, z])) {
      if (o.kind === 'wall' && o.life.begun < life.to && o.life.to > life.from) return false
    }
    for (const q of placed) {
      if (Math.hypot(x - q.x, z - q.z) < rad + q.r + 3.5) return false
    }
    return true
  }

  // 1. Continuing Consular Highways across the near Ground (seamless from city street endpoints to ±extent!)
  const activeRoads: RegionalRoad[] = []
  for (const rd of ctx.roads) {
    if (rd.from >= w1 || rd.to <= w0) continue
    activeRoads.push(rd)
    const life: Life = { begun: Math.max(w0 - 1, rd.from), from: Math.max(w0 - 1, rd.from), to: Math.min(w1 + 1, rd.to) }
    const isPaved = midYear >= rd.pavedFrom
    const isMedieval = midYear >= 600
    const roadColor = !isPaved ? '#c8ad84' : isMedieval ? '#a7957d' : '#7b6f65'
    const roadPaving = !isPaved ? pavings.earth : isMedieval ? pavings.cobbles : pavings.basalt
    const roadSurf = !isPaved ? surfaces.earth : isMedieval ? surfaces.cobbles : surfaces.basalt
    // Clip polyline cleanly to near Ground extent
    const nearPts: V2[] = []
    for (let i = 0; i < rd.pts.length; i++) {
      const p = rd.pts[i]
      if (i > 0) {
        const prev = rd.pts[i - 1]
        const inA = Math.abs(prev[0]) <= extent + 60 && Math.abs(prev[1]) <= extent + 60
        const inB = Math.abs(p[0]) <= extent + 60 && Math.abs(p[1]) <= extent + 60
        if (!inA && !inB) continue
        if (inA && !inB) {
          // Proper ray-AABB exit against the edge toward which the segment is actually traveling!
          const dx = p[0] - prev[0], dz = p[1] - prev[1]
          const tx = Math.abs(dx) > 1e-3 ? ((dx > 0 ? extent : -extent) - prev[0]) / dx : Infinity
          const tz = Math.abs(dz) > 1e-3 ? ((dz > 0 ? extent : -extent) - prev[1]) / dz : Infinity
          const tc = Math.max(0, Math.min(1, tx, tz))
          nearPts.push([prev[0] + dx * tc, prev[1] + dz * tc])
          break
        }
      }
      if (Math.abs(p[0]) <= extent + 60 && Math.abs(p[1]) <= extent + 60) nearPts.push(p)
    }
    if (nearPts.length < 2) continue

    // Resample every 14m with continuous mitered normals so ZERO gaps or self-intersections
    const samples = resample(nearPts, 14)
    const normals: V2[] = samples.map((s, i) => {
      const d0 = i > 0 ? samples[i - 1].dir : s.dir
      const d1 = i < samples.length - 1 ? samples[i + 1].dir : s.dir
      const tx = d0[0] + d1[0], tz = d0[1] + d1[1]
      const l = Math.hypot(tx, tz) || 1
      return [-tz / l, tx / l]
    })
    const halfW = rd.width * 0.5
    for (let i = 1; i < samples.length; i++) {
      const a = samples[i - 1], b = samples[i]
      const mid: V2 = [(a.p[0] + b.p[0]) * 0.5, (a.p[1] + b.p[1]) * 0.5]
      // Skip water crossings (covered cleanly by real arched bridges!)
      if (wetAt(mid)) continue
      const na = normals[i - 1], nb = normals[i]
      const q: V2[] = [
        [a.p[0] + na[0] * halfW, a.p[1] + na[1] * halfW],
        [b.p[0] + nb[0] * halfW, b.p[1] + nb[1] * halfW],
        [b.p[0] - nb[0] * halfW, b.p[1] - nb[1] * halfW],
        [a.p[0] - na[0] * halfW, a.p[1] - na[1] * halfW],
      ]
      roadQuads.push({ pts: q, c: roadColor, life, paving: roadPaving })
      // Paint a generous verge under the road onto GroundCover so aerial & ground views both read crisp
      const vergeW = halfW + 10
      const vq: V2[] = [
        [a.p[0] + na[0] * vergeW, a.p[1] + na[1] * vergeW],
        [b.p[0] + nb[0] * vergeW, b.p[1] + nb[1] * vergeW],
        [b.p[0] - nb[0] * vergeW, b.p[1] - nb[1] * vergeW],
        [a.p[0] - na[0] * vergeW, a.p[1] - na[1] * vergeW],
      ]
      paintYard(vq, mix(roadColor, '#b9a382', 0.35), life, 4, roadSurf)
    }

    // Register regional road as an obstacle so extramural buildings & roadside trees never block the highway
    obstacles.add({ life, line: nearPts, width: rd.width + 6, kind: 'street', id: rd.id })

    // Iconic Roman cypresses & stone pines lining major consular highways (Via Appia, Flaminia, Ostiensis, etc.)
    if (rd.linedTrees && midYear >= -320) {
      const trng = makeRng(hashString(`rdtrees|${rd.id}|${era.id}`))
      for (const s of resample(nearPts, 28)) {
        if (Math.hypot(s.p[0], s.p[1]) < 2150) continue
        if (Math.abs(s.p[0]) > half || Math.abs(s.p[1]) > half) continue
        const nx = -s.dir[1], nz = s.dir[0]
        for (const side of [-1, 1]) {
          if (!trng.chance(rd.id === 'road-via-appia' ? 0.62 : 0.38)) continue
          const off = halfW + trng.range(4.5, 9.5)
          const tx = s.p[0] + nx * side * off, tz = s.p[1] + nz * side * off
          if (wetAt([tx, tz]) || isUrban([tx, tz])) continue
          const kind: TreeKind = rd.id === 'road-via-appia'
            ? (trng.chance(0.55) ? 'cypress' : 'stone_pine')
            : trng.pick(['cypress', 'stone_pine', 'holm_oak'])
          trees.push({
            kind, x: tx, y: ground.height(tx, tz), z: tz,
            s: trng.range(0.88, 1.24), r: trng() * Math.PI * 2,
            from: life.from, to: life.to,
          })
        }
      }
    }
  }

  // 2. Named Extramural Settlements, Bridges, Basilica Borghi & Ribbon Suburbs inside Ground!
  const nearRoad = (x: number, z: number, minD: number): boolean => {
    for (const rd of activeRoads) {
      if (polylineDist([x, z], rd.pts) < rd.width * 0.5 + minD) return true
    }
    return false
  }

  for (const cl of ctx.clusters) {
    if (cl.from >= w1 || cl.to <= w0) continue
    const life: Life = { begun: Math.max(w0 - 1, cl.from), from: Math.max(w0 - 1, cl.from), to: Math.min(w1 + 1, cl.to) }
    const crng = makeRng(hashString(`cluster|${cl.id}|${era.id}`))

    // Real arched bridge across Tiber or Aniene if defined
    if (cl.bridge && cl.bridge.from < w1) {
      const blife: Life = { begun: Math.max(w0 - 1, cl.bridge.from), from: Math.max(w0 - 1, cl.bridge.from), to: life.to }
      buildRegionalBridge(
        solids, ground, cl.bridge.a, cl.bridge.b, cl.bridge.width, cl.bridge.arches,
        midYear >= cl.bridge.stoneFrom,
        cl.bridge.towerFrom !== undefined && midYear >= cl.bridge.towerFrom,
        blife,
      )
    }

    // Medieval Campagna watchtower (Tor de' Schiavi, Capo di Bove, Ponte Salario, etc.)
    if (cl.towerAt && cl.towerFrom !== undefined && midYear >= cl.towerFrom) {
      const [tx, tz] = cl.towerAt
      if (canPlace(tx, tz, 7, life)) {
        addExtramuralBuilding(solids, ground, tx, tz, 7.6, 7.6, 17.5, cl.rot, 'medieval_tower', life, crng)
        registerPlacedBuilding(tx, tz, 7.5, life, `${cl.id}-tower`)
      }
    }

    // Scale active house count cleanly by era suburb factor — dense enough to read as real cozy terracotta villages!
    let eraScale = ctx.profile.suburb
    if (cl.kind === 'basilica_borgo' && midYear >= 340) eraScale = Math.max(eraScale, 0.85)
    if (cl.id === 'ext-antemnae-salario' && midYear < -500) eraScale = 0.78
    if (cl.kind === 'bridgehead') eraScale = Math.max(eraScale, 0.68)
    const targetCount = Math.max(12, Math.round(cl.count * (0.65 + eraScale * 1.15)))
    const effL = cl.spanL * 0.78
    const effW = cl.spanW * 0.68
    const cs = Math.cos(cl.rot), sn = Math.sin(cl.rot)

    // Place fortified medieval borgo curtain wall around Giovannipoli (San Paolo) / Laurentiopolis (San Lorenzo)
    if (cl.fortifiedFrom !== undefined && midYear >= cl.fortifiedFrom && cl.kind === 'basilica_borgo') {
      const wallR = Math.min(effL, effW) * 0.56
      const segs = 12
      for (let k = 0; k < segs; k++) {
        // Leave road gate gaps on opposite sides
        if (k === 0 || k === 6) continue
        const a0 = (k / segs) * Math.PI * 2, a1 = ((k + 1) / segs) * Math.PI * 2
        const p0: V2 = [cl.center[0] + Math.cos(a0) * wallR, cl.center[1] + Math.sin(a0) * wallR]
        const p1: V2 = [cl.center[0] + Math.cos(a1) * wallR, cl.center[1] + Math.sin(a1) * wallR]
        const mx = (p0[0] + p1[0]) * 0.5, mz = (p0[1] + p1[1]) * 0.5
        if (wetAt([mx, mz]) || nearRoad(mx, mz, 2)) continue
        const gy = Math.min(ground.height(p0[0], p0[1]), ground.height(p1[0], p1[1])) - 0.8
        const len = dist(p0, p1)
        const rot = Math.atan2(p1[1] - p0[1], p1[0] - p0[0])
        solids.push({
          t: 'box', x: mx, y: gy, z: mz, w: len + 0.8, d: 2.2, h: 7.4, rot,
          c: '#baa284', surf: { k: SURF.masonry, s: MASONRY.brick, a: 0.5, b: 1.2 },
          life, g: gy,
        })
        if (k % 3 === 0) {
          solids.push({
            t: 'box', x: p0[0], y: gy, z: p0[1], w: 4.8, d: 4.8, h: 10.6, rot,
            c: '#ae9476', surf: { k: SURF.masonry, s: MASONRY.brick, a: 0.5, b: 1.1 },
            life, g: gy,
          })
        }
      }
    }

    // Place individual buildings tightly & organically along the road/cluster axis (no bald pale ovals!)
    let built = 0
    for (let attempt = 0; attempt < targetCount * 6 && built < targetCount; attempt++) {
      let u: number, v: number
      if (cl.kind === 'ribbon') {
        u = crng.range(-effL * 0.5, effL * 0.5)
        const side = crng.chance(0.5) ? 1 : -1
        v = side * crng.range(13, effW * 0.52)
      } else {
        const ang = crng() * Math.PI * 2
        const r = Math.pow(crng(), 0.65)
        u = Math.cos(ang) * r * effL * 0.5
        v = Math.sin(ang) * r * effW * 0.5
      }
      const x = cl.center[0] + u * cs - v * sn
      const z = cl.center[1] + u * sn + v * cs
      const isPrehistoric = era.culture === 'prehistoric' || midYear < -550
      const isMedieval = midYear >= 600
      const isAppianTomb = cl.id === 'ext-suburbium-appium' && !isMedieval && Math.abs(v) < 30 && crng.chance(0.32)
      const isVilla = !isPrehistoric && !isMedieval && (cl.kind === 'villa_estate' || crng.chance(0.26))

      const bw = isPrehistoric ? crng.range(6.0, 9.0)
        : isAppianTomb ? crng.range(7.0, 11.5)
          : isVilla ? crng.range(16, 25)
            : crng.range(10.5, 17.5)
      const bd = isPrehistoric ? bw
        : isAppianTomb ? bw
          : isVilla ? crng.range(12, 18)
            : crng.range(8.5, 13.5)
      const bh = isPrehistoric ? crng.range(4.0, 5.6)
        : isAppianTomb ? crng.range(7.0, 12.0)
          : isVilla ? crng.range(6.0, 8.6)
            : isMedieval ? crng.range(6.6, 11.2)
              : crng.range(6.2, 10.4)
      const rad = Math.hypot(bw, bd) * 0.48
      if (nearRoad(x, z, rad + 2.0)) continue
      if (!canPlace(x, z, rad, life)) continue

      const style = isPrehistoric ? 'hut'
        : isAppianTomb ? 'roman_tomb'
          : isVilla ? 'roman_villa'
            : isMedieval ? (crng.chance(0.14) ? 'medieval_tower' : 'medieval_house')
              : (crng.chance(0.18) ? 'barn' : 'roman_house')

      const canPlaceWing = (wx: number, wz: number, wrad: number) =>
        !nearRoad(wx, wz, wrad + 3.0) && canPlace(wx, wz, wrad, life)
      addExtramuralBuilding(solids, ground, x, z, bw, bd, bh, cl.rot + crng.range(-0.16, 0.16), style, life, crng, canPlaceWing)
      if (paintDisc) {
        const yardHex = isPrehistoric ? '#b38f60' : isVilla ? '#d1c09c' : isMedieval ? '#b8a282' : '#c4aa82'
        paintDisc(x, z, rad + 9.5, yardHex, life, 3, isVilla ? surfaces.gravel : surfaces.earth, isVilla ? 0.62 : 0.56)
      }
      registerPlacedBuilding(x, z, rad, life, `${cl.id}-b${built}`)
      built++

      // Lush garden, cypress, olive & pine trees framing each extramural house so villages blend naturally!
      const nT = crng.chance(0.55) ? 2 : 1
      for (let ti = 0; ti < nT; ti++) {
        const ta = crng() * Math.PI * 2
        const tx = x + Math.cos(ta) * (rad + crng.range(3.5, 10.5))
        const tz = z + Math.sin(ta) * (rad + crng.range(3.5, 10.5))
        if (!wetAt([tx, tz]) && !nearRoad(tx, tz, 3)) {
          trees.push({
            kind: crng.pick(isPrehistoric ? ['holm_oak', 'oak'] : ['stone_pine', 'cypress', 'olive', 'fig']),
            x: tx, y: ground.height(tx, tz), z: tz,
            s: crng.range(0.78, 1.22), r: crng() * Math.PI * 2,
            from: life.from, to: life.to,
          })
        }
      }
    }
  }

  // 3. Scattered Campagna Villae Rusticae / Iron Age Farmsteads / Medieval Fortified Casali
  //    Dotted across sunlit farming slopes & orchard hills outside the city (r = 2.4..5.6 km)
  const farmsteadsTarget = era.culture === 'prehistoric' ? 28
    : midYear >= 600 ? 34
      : Math.round(52 + ctx.profile.farming * 36)
  const frng = makeRng(hashString(`farmsteads|${seed}|${era.id}`))
  let placedFarms = 0
  const lifeEra: Life = { begun: w0 - 1, from: w0 - 1, to: w1 + 1 }
  for (let tries = 0; tries < farmsteadsTarget * 9 && placedFarms < farmsteadsTarget; tries++) {
    const ang = frng() * Math.PI * 2
    const radDist = frng.range(2450, Math.min(half - 240, 5650))
    const x = Math.cos(ang) * radDist, z = Math.sin(ang) * radDist
    if (wetAt([x, z]) || isUrban([x, z])) continue
    const slope = ground.slope(x, z)
    if (slope > 0.22) continue
    // Prefer open agricultural plains and vineyard/olive hillsides (NOT deep primeval forest)
    const reg = sampleCampagnaRegion(ctx, x, z, slope, ground.height(x, z), 300)
    if (reg.forest > 0.44 || reg.marsh > 0.35) continue
    if (nearRoad(x, z, 20)) continue
    if (!canPlace(x, z, 22, lifeEra)) continue

    const rot = frng() * Math.PI
    const isPre = era.culture === 'prehistoric' || midYear < -550
    const isMed = midYear >= 600

    const canPlaceFarmWing = (wx: number, wz: number, wrad: number) =>
      !nearRoad(wx, wz, wrad + 4.0) && canPlace(wx, wz, wrad, lifeEra)
    if (isPre) {
      // Small cluster of 3–4 Iron Age round timber/thatch huts
      const nH = frng.int(3, 5)
      for (let h = 0; h < nH; h++) {
        const ha = (h / nH) * Math.PI * 2 + frng.range(-0.3, 0.3)
        const hx = x + Math.cos(ha) * frng.range(6, 13), hz = z + Math.sin(ha) * frng.range(6, 13)
        addExtramuralBuilding(solids, ground, hx, hz, frng.range(5.5, 7.5), frng.range(5.5, 7.5), frng.range(4, 5.2), rot, 'hut', lifeEra, frng)
      }
      if (paintDisc) paintDisc(x, z, 22, '#b08b5c', lifeEra, 3, surfaces.earth, 0.52)
    } else if (isMed) {
      // Medieval fortified casale: square brick watchtower + main farmhouse + barn
      addExtramuralBuilding(solids, ground, x, z, 15, 11, 7.5, rot, 'medieval_house', lifeEra, frng)
      addExtramuralBuilding(solids, ground, x + Math.cos(rot) * 12, z + Math.sin(rot) * 12, 6.4, 6.4, 14.5, rot, 'medieval_tower', lifeEra, frng)
      addExtramuralBuilding(solids, ground, x - Math.sin(rot) * 13, z + Math.cos(rot) * 13, 12, 8.5, 5.2, rot, 'barn', lifeEra, frng)
      if (paintDisc) paintDisc(x, z, 25, '#b8a282', lifeEra, 3, surfaces.earth, 0.55)
    } else {
      // Roman Villa Rustica: courtyard villa + granary barn + stone pines/cypresses!
      addExtramuralBuilding(solids, ground, x, z, frng.range(16, 23), frng.range(12, 16), frng.range(6.0, 8.2), rot, 'roman_villa', lifeEra, frng, canPlaceFarmWing)
      addExtramuralBuilding(solids, ground, x + Math.cos(rot) * 18, z + Math.sin(rot) * 18, 12.5, 8.5, 5.4, rot + 0.1, 'barn', lifeEra, frng)
      if (paintDisc) paintDisc(x, z, 28, '#cfc09e', lifeEra, 3, surfaces.gravel, 0.58)
    }
    registerPlacedBuilding(x, z, 24, lifeEra, `ext-farm-${placedFarms}`)
    placedFarms++

    // Iconic 3–6 umbrella stone pines & cypresses marking each villa/casale silhouette from aerial view!
    const nTrees = frng.int(3, 7)
    for (let t = 0; t < nTrees; t++) {
      const ta = frng() * Math.PI * 2
      const td = frng.range(18, 34)
      const tx = x + Math.cos(ta) * td, tz = z + Math.sin(ta) * td
      if (wetAt([tx, tz])) continue
      trees.push({
        kind: isPre ? frng.pick(['holm_oak', 'oak']) : frng.pick(['stone_pine', 'cypress', 'olive']),
        x: tx, y: ground.height(tx, tz), z: tz,
        s: frng.range(0.95, 1.35), r: frng() * Math.PI * 2,
        from: lifeEra.from, to: lifeEra.to,
      })
    }
  }

  return { solids, trees, roadQuads }
}

// ---------------------------------------------------------------------------
// 3D Distant Nearby Cities Mesh (merged cleanly into farLand)
// ---------------------------------------------------------------------------

/**
 * Generates crisp low-poly 3D terracotta/travertine town skylines, hilltop walls, towers,
 * and Portus/Ostia harbor basins perched atop `farLand` so nearby cities are REAL 3D
 * architecture visible on the far-back view and horizon (zero flat blobs!).
 * Marks every emitted vertex with `base = 1.0` so `createTinyGladeFarMaterial` shades
 * architecture cleanly without terrain grass/farm noise.
 */
export function buildDistantCitiesMesh(
  ctx: RegionalLandscape,
  sampleHeight: (x: number, z: number) => number,
): MeshData {
  const m = new MeshBuilder()
  const addBox = (x: number, y: number, z: number, w: number, d: number, h: number, rot: number, hex: string) => {
    const col = hexToRgb3(hex)
    const hw = w * 0.5, hd = d * 0.5
    const c = Math.cos(rot), s = Math.sin(rot)
    const pt = (u: number, v: number, yy: number): [number, number, number] => [x + u * c - v * s, yy, z + u * s + v * c]
    const b0 = pt(-hw, -hd, y), b1 = pt(hw, -hd, y), b2 = pt(hw, hd, y), b3 = pt(-hw, hd, y)
    const t0 = pt(-hw, -hd, y + h), t1 = pt(hw, -hd, y + h), t2 = pt(hw, hd, y + h), t3 = pt(-hw, hd, y + h)
    m.surface = { k: 0, base: 1.0 } // signals "distant architecture" (`base = 1.0`) to far shader!
    m.quad(t0, t3, t2, t1, col) // top (+Y)
    const sideC: [number, number, number] = [Math.round(col[0] * 0.9), Math.round(col[1] * 0.9), Math.round(col[2] * 0.9)]
    m.quad(b0, t0, t1, b1, sideC) // -Z outward
    m.quad(b1, t1, t2, b2, sideC) // +X outward
    m.quad(b2, t2, t3, b3, sideC) // +Z outward
    m.quad(b3, t3, t0, b0, sideC) // -X outward
  }

  for (const city of ctx.distantCities) {
    if (ctx.year < city.from || ctx.year >= city.to) continue
    const crng = makeRng(hashString(`far-city|${city.id}|${Math.floor(ctx.year / 100)}`))
    const [cx, cz] = city.center
    const cy = sampleHeight(cx, cz)
    const isMedieval = ctx.year >= 600
    const isContracted = (city.id === 'city-ostia' && ctx.year >= 500)
      || (city.id === 'city-veii' && ctx.year >= -396)
      || (city.id === 'city-gabii' && ctx.year >= -300)
      || (city.id === 'city-portus' && ctx.year >= 540)

    const scale = (city.size === 'city' ? 1.25 : city.size === 'port' ? 1.35 : city.size === 'town' ? 0.92 : 0.65)
      * (isContracted ? 0.52 : 1.0)
    const radius = 380 * scale
    const blocks = Math.round((city.size === 'city' || city.size === 'port' ? 32 : city.size === 'town' ? 20 : 12) * (isContracted ? 0.55 : 1.0))

    // Travertine/tufa hilltop podium / fortress base terrace
    const baseY = cy - 18
    addBox(cx, baseY, cz, radius * 1.45, radius * 1.25, 24, crng() * Math.PI, '#ccb898')

    // Circuit wall ring for walled towns/cities
    if (city.walledFrom !== undefined && ctx.year >= city.walledFrom) {
      const segs = 10
      const wr = radius * 0.85
      for (let k = 0; k < segs; k++) {
        const a0 = (k / segs) * Math.PI * 2, a1 = ((k + 1) / segs) * Math.PI * 2
        const x0 = cx + Math.cos(a0) * wr, z0 = cz + Math.sin(a0) * wr
        const x1 = cx + Math.cos(a1) * wr, z1 = cz + Math.sin(a1) * wr
        const wy = sampleHeight((x0 + x1) * 0.5, (z0 + z1) * 0.5) - 10
        addBox((x0 + x1) * 0.5, wy, (z0 + z1) * 0.5, Math.hypot(x1 - x0, z1 - z0) + 18, 22, 34, Math.atan2(z1 - z0, x1 - x0), '#bfa888')
      }
    }

    // Terracotta-roofed building blocks + central temple/citadel/cathedral tower
    for (let i = 0; i < blocks; i++) {
      const a = crng() * Math.PI * 2
      const r = Math.sqrt(crng()) * radius * 0.78
      const bx = cx + Math.cos(a) * r, bz = cz + Math.sin(a) * r
      const by = sampleHeight(bx, bz) - 12
      const bw = crng.range(55, 130) * Math.sqrt(scale)
      const bd = crng.range(48, 110) * Math.sqrt(scale)
      const bh = crng.range(24, 52) * Math.sqrt(scale)
      const rot = crng() * Math.PI
      const wallHex = crng.pick(['#e2d0b4', '#d8c3a3', '#ccb593', '#e7d8be'])
      const roofHex = crng.pick(['#c25f3a', '#cc6b42', '#b35534', '#d5784d'])
      addBox(bx, by, bz, bw, bd, bh, rot, wallHex)
      addBox(bx, by + bh, bz, bw * 1.04, bd * 1.04, 14, rot, roofHex)
    }

    // Landmark centerpiece (acropolis temple, imperial lighthouse, or medieval cathedral/rocca)
    const centerY = sampleHeight(cx, cz) - 10
    if (city.harbor === 'portus' && ctx.year >= 46) {
      // Trajan's famous hexagonal harbor quays + Claudius's curved sea moles & Pharos lighthouse!
      const hR = 460
      for (let k = 0; k < 6; k++) {
        if (k === 3) continue // harbor entrance channel
        const a0 = (k / 6) * Math.PI * 2, a1 = ((k + 1) / 6) * Math.PI * 2
        const x0 = cx + Math.cos(a0) * hR, z0 = cz + Math.sin(a0) * hR
        const x1 = cx + Math.cos(a1) * hR, z1 = cz + Math.sin(a1) * hR
        addBox((x0 + x1) * 0.5, centerY, (z0 + z1) * 0.5, Math.hypot(x1 - x0, z1 - z0) + 30, 58, 34, Math.atan2(z1 - z0, x1 - x0), '#dfd2bc')
        addBox((x0 + x1) * 0.5, centerY + 34, (z0 + z1) * 0.5, Math.hypot(x1 - x0, z1 - z0), 46, 12, Math.atan2(z1 - z0, x1 - x0), '#c56640')
      }
      // Pharos lighthouse on the outer breakwater
      addBox(cx - 820, centerY, cz + 260, 72, 72, 135, 0.4, '#efe4cf')
    } else if (isMedieval) {
      addBox(cx, centerY, cz, 75, 75, 108, 0.3, '#cbb28e')
      addBox(cx, centerY + 108, cz, 82, 82, 18, 0.3, '#b55b38')
    } else {
      // Classical citadel sanctuary / basilica
      addBox(cx, centerY, cz, 150 * scale, 105 * scale, 64 * scale, 0.25, '#ece0cb')
      addBox(cx, centerY + 64 * scale, cz, 156 * scale, 112 * scale, 22 * scale, 0.25, '#c96840')
    }
  }
  return m.build()
}

function hexToRgb3(hex: string): [number, number, number] {
  const h = hex.replace('#', '')
  const n = parseInt(h, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/**
 * Generates smooth, unbroken 3D ribbon meshes on `farLand` for:
 *   - Continuing Consular Highways (`base = 2.0`, starting seamlessly at `±innerHalf` out to distant cities)
 *   - Continuing Regional Rivers & Crater Lakes (`base = 3.0`, Tiber N/S, Aniene Far, Fossa Traiana, Lake Albano/Nemi)
 * Completely eliminates coarse-vertex dotted road beads and sawtooth river edges on `farLand`!
 */
export function buildFarRoadsAndRiversMesh(
  ctx: RegionalLandscape,
  sampleHeight: (x: number, z: number) => number,
  innerHalf: number,
): MeshData {
  const m = new MeshBuilder()

  const emitRibbon = (
    pts: V2[],
    halfWAt: (p: V2) => number,
    yLiftAt: (p: V2) => number,
    col: [number, number, number],
    baseTag: number,
    skipInsideNear: boolean,
    stepM = 260,
    innerInset = 90,
  ) => {
    const samples = resample(pts, stepM)
    if (samples.length < 2) return
    const normals: V2[] = samples.map((s, i) => {
      const d0 = i > 0 ? samples[i - 1].dir : s.dir
      const d1 = i < samples.length - 1 ? samples[i + 1].dir : s.dir
      const tx = d0[0] + d1[0], tz = d0[1] + d1[1]
      const l = Math.hypot(tx, tz) || 1
      return [-tz / l, tx / l]
    })
    m.surface = { k: 0, base: baseTag }
    for (let i = 1; i < samples.length; i++) {
      const a = samples[i - 1].p, b = samples[i].p
      const midX = (a[0] + b[0]) * 0.5, midZ = (a[1] + b[1]) * 0.5
      if (skipInsideNear && Math.abs(midX) < innerHalf - innerInset && Math.abs(midZ) < innerHalf - innerInset) continue
      const na = normals[i - 1], nb = normals[i]
      const hwa = halfWAt(a), hwb = halfWAt(b)
      const la: V2 = [a[0] + na[0] * hwa, a[1] + na[1] * hwa]
      const lb: V2 = [b[0] + nb[0] * hwb, b[1] + nb[1] * hwb]
      const rb: V2 = [b[0] - nb[0] * hwb, b[1] - nb[1] * hwb]
      const ra: V2 = [a[0] - na[0] * hwa, a[1] - na[1] * hwa]
      const ya = Math.max(sampleHeight(a[0], a[1]), sampleHeight(la[0], la[1]), sampleHeight(ra[0], ra[1])) + yLiftAt(a)
      const yb = Math.max(sampleHeight(b[0], b[1]), sampleHeight(lb[0], lb[1]), sampleHeight(rb[0], rb[1])) + yLiftAt(b)
      // +Y upward winding: (lb - la) x (rb - la) = +Y
      m.quad([la[0], ya, la[1]], [lb[0], yb, lb[1]], [rb[0], yb, rb[1]], [ra[0], ya, ra[1]], col)
    }
  }

  // 1. Continuing Consular Highways (base = 2.0; subtle narrow dirt tracks in prehistoric Iron Age)
  const isPrehistoricEra = ctx.year < -450
  const rdHex = isPrehistoricEra ? '#8f845e' : ctx.year < -250 ? '#c4aa82' : ctx.year >= 600 ? '#a89982' : '#968779'
  const rdCol = hexToRgb3(rdHex)
  for (const rd of ctx.roads) {
    if (ctx.year < rd.from || ctx.year >= rd.to) continue
    emitRibbon(
      rd.pts,
      p => {
        const d = Math.hypot(p[0], p[1])
        const baseW = isPrehistoricEra ? 6 : 10
        const maxW = isPrehistoricEra ? 22 : 42
        // Match near road width right at the 6 km edge, tapering gently out at 30 km so highways stay readable!
        return Math.max(baseW, Math.min(maxW, baseW + Math.max(0, d - innerHalf) * (isPrehistoricEra ? 0.0007 : 0.0014)))
      },
      p => 2.8 + Math.min(8, Math.max(0, Math.hypot(p[0], p[1]) - innerHalf) * 0.0004),
      rdCol,
      2.0,
      true,
    )
  }

  // 2. Continuing Regional Rivers & Volcanic Crater Lakes (base = 3.0)
  const waterCol = hexToRgb3('#4e909b')
  for (const rv of ctx.rivers) {
    if (rv.inNearGround) continue
    if (rv.id === 'canal-fossa-traiana' && ctx.year < 46) continue
    if (rv.kind === 'river' && rv.pts.length >= 2) {
      emitRibbon(
        rv.pts,
        p => {
          const d = Math.hypot(p[0], p[1])
          return Math.max(rv.width * 0.52, Math.min(rv.width * 1.12, rv.width * 0.52 + Math.max(0, d - innerHalf) * 0.002))
        },
        p => {
          // Seat seamlessly into near Ground's river surface across the ±6075 m border (zero gap, zero jump!)
          const edgeExcess = Math.max(Math.abs(p[0]), Math.abs(p[1])) - innerHalf
          const t = Math.max(0, Math.min(1, (edgeExcess + 160) / 360))
          return 0.45 + t * 3.05
        },
        waterCol,
        3.0,
        true,
        150,
        240,
      )
    } else if (rv.kind === 'lake' && rv.center && rv.rx && rv.rz) {
      // Smooth 24-segment crater lake disc (Lake Albano, Lake Nemi, Lake Bracciano)
      const [cx, cz] = rv.center
      const ly = (rv.waterY ?? sampleHeight(cx, cz)) + 4.0
      const segs = 24
      m.surface = { k: 0, base: 3.0 }
      for (let k = 0; k < segs; k++) {
        const a0 = (k / segs) * Math.PI * 2, a1 = ((k + 1) / segs) * Math.PI * 2
        const p0: [number, number, number] = [cx + Math.cos(a0) * rv.rx, ly, cz + Math.sin(a0) * rv.rz]
        const p1: [number, number, number] = [cx + Math.cos(a1) * rv.rx, ly, cz + Math.sin(a1) * rv.rz]
        m.tri([cx, ly, cz], p1, p0, waterCol)
      }
    }
  }

  return m.build()
}

// ---------------------------------------------------------------------------
// Far-Back Cartographic Atlas Zones (shared by urbanAtlas.ts & TimeMachine.tsx)
// ---------------------------------------------------------------------------

export function buildCampagnaAtlasZones(ctx: RegionalLandscape): AtlasZone[] {
  const zones: AtlasZone[] = []

  // 1. Extramural Settlements & Villages (outside the walls, r = 2.5..5.8 km)
  for (const cl of ctx.clusters) {
    zones.push({
      id: cl.id,
      name: cl.name,
      latinName: cl.latinName,
      category: 'suburb_village' as AtlasCategory,
      center: cl.center,
      radius: Math.max(cl.spanL, cl.spanW) * 0.55,
      from: cl.from,
      to: cl.to,
      priority: 62,
      phases: cl.phases,
    })
  }

  // 2. Distant Nearby Cities on the Horizon (r = 7.5..34 km)
  for (const city of ctx.distantCities) {
    zones.push({
      id: city.id,
      name: city.name,
      latinName: city.latinName,
      category: 'nearby_city' as AtlasCategory,
      center: city.center,
      radius: city.size === 'city' || city.size === 'port' ? 950 : 620,
      from: city.from,
      to: city.to,
      priority: 72,
      phases: city.phases,
    })
  }

  // 3. Named Forested Regions & Farming Plains
  const featuredRegions = ctx.isRome
    ? [
        'forest-silva-maesia',
        'forest-monte-sacro-aniene',
        'forest-silva-laurentina',
        'forest-marcigliana',
        'forest-alban-nemus',
        'forest-tiburtine-slopes',
        'forest-lucus-deae-diae',
        'forest-caffarella-egeria',
        'farm-eastern-campagna',
        'farm-near-east-plain',
        'farm-southern-appia',
        'farm-north-flaminia',
        'orchard-parioli-nomentana',
        'orchard-castelli-foothills',
        'marsh-ostia-maccarese',
      ]
    : ctx.macroZones.slice(0, 6).map(z => z.id)

  for (const mz of ctx.macroZones) {
    if (!featuredRegions.includes(mz.id)) continue
    const isForest = mz.kind === 'forest'
    const isFarm = mz.kind === 'field' || mz.kind === 'orchard'
    const cat: AtlasCategory = isForest ? 'forest_region' : isFarm ? 'farm_region' : 'river_hill'
    const preLabel = isForest
      ? mz.name
      : mz.id === 'orchard-parioli-nomentana'
        ? 'Parioli Wooded Hills'
        : mz.id === 'farm-north-flaminia'
          ? 'Saxa Rubra & Upper Tiber Valley'
          : mz.name.replace(/\b(Grain Plains|Wheatlands|Vineyards|Farms|Fields)\b/gi, 'Clearings & Pastures')
    const medLabel = isForest
      ? mz.name
      : mz.id === 'farm-eastern-campagna'
        ? 'Eastern Agro Romano Pastures'
        : mz.id === 'farm-southern-appia'
          ? 'Campagna Appia Pastures'
          : mz.name
    const summaryPre = isForest
      ? 'Dense primeval oak, holm oak, and stone-pine woodland carpeting the volcanic ridges of early Latium.'
      : isFarm
        ? 'Early Latian woodland clearings, grazing glades, and small plots of emmer wheat and millet.'
        : 'Broad marshy floodplains and seasonal coastal lagoons.'
    const summaryImp = isForest
      ? 'Enduring sacred groves and managed timber woods supplying charcoal, ship timber, and hunting parkland outside imperial Rome.'
      : mz.kind === 'orchard'
        ? 'Sun-warmed terraced hillside vineyards and olive groves producing table wine and lamp oil for Rome.'
        : 'Expansive grain estates, villae rusticae, and golden wheat plains feeding the imperial suburbium.'
    const summaryMed = isForest
      ? 'Regrown oak scrub, pinewoods, and boar-haunted hunting forests of the medieval Agro Romano.'
      : isFarm
        ? 'Rolling sheep pastures, surviving abbey estates, and fortified baronial casali of the Agro Romano.'
        : 'Expanded coastal marshes and seasonal grazing flats along the lower Tiber.'
    zones.push({
      id: mz.id,
      name: mz.name,
      latinName: mz.latinName,
      category: cat,
      center: mz.center,
      radius: Math.max(mz.rx, mz.rz) * 0.65,
      from: -1000,
      to: ALWAYS,
      priority: isForest ? 66 : isFarm ? 58 : 42,
      phases: [
        { from: -1000, to: -350, stage: 'village', label: preLabel, latinLabel: mz.latinName, summary: summaryPre, dominantTrades: isForest ? ['woodcutter', 'hunter'] : ['herder', 'farmer'], density: 0.15, propPolicy: 'park_serene' },
        { from: -350, to: 540, stage: 'peak', label: mz.name, latinLabel: mz.latinName, summary: summaryImp, dominantTrades: isForest ? ['forester', 'charcoal burner'] : ['farmer', 'vintner'], density: 0.35, propPolicy: 'park_serene' },
        { from: 540, to: ALWAYS, stage: 'medieval', label: medLabel, latinLabel: mz.latinName, summary: summaryMed, dominantTrades: isForest ? ['woodcutter', 'herder'] : ['shepherd', 'farmer'], density: 0.22, propPolicy: 'park_serene' },
      ],
    })
  }

  // 4. Major Consular Roads (placed along their unmistakable outer Campagna stretches at r = 4.2..7.5 km)
  const featuredRoads = new Set([
    'road-via-appia',
    'road-via-flaminia',
    'road-via-ostiensis',
    'road-via-tiburtina',
    'road-via-salaria',
    'road-via-praenestina',
    'road-via-aurelia',
    'road-via-cassia',
  ])
  for (const rd of ctx.roads) {
    if (ctx.isRome && !featuredRoads.has(rd.id)) continue
    // Pick a label anchor point along the road at ~4.8 km from center (clearly outside the walls!)
    let anchor: V2 = rd.pts[Math.min(rd.pts.length - 1, 2)]
    for (const pt of rd.pts) {
      const r = Math.hypot(pt[0], pt[1])
      if (r >= 4200 && r <= 7200) { anchor = pt; break }
    }
    zones.push({
      id: rd.id,
      name: rd.name,
      latinName: rd.latinName,
      category: 'consular_road' as AtlasCategory,
      center: anchor,
      radius: 450,
      from: rd.from,
      to: rd.to,
      priority: 52,
      phases: [{
        from: rd.from, to: rd.to, stage: 'urban',
        label: rd.name, latinLabel: rd.latinName, summary: rd.summary,
        dominantTrades: ['teamster', 'merchant', 'courier'], density: 0.4, propPolicy: 'guild_wagons_gates',
      }],
    })
  }

  // 5. Key Rivers, Mountains & Sea landmarks for far-back geographic orientation (Rome)
  if (ctx.isRome) {
    const L = (p: LatLng) => toLocal(ctx.frame, p)
    const landmarks: { id: string; name: string; latin: string; at: LatLng; summary: string }[] = [
      { id: 'geo-tyrrhenian-sea', name: 'Tyrrhenian Sea', latin: 'Mare Tyrrhenum', at: [41.735, 12.235], summary: 'Open Mediterranean sea lane carrying grain fleets from Sicily, Africa, and Alexandria to Ostia and Portus.' },
      { id: 'geo-aniene-river', name: 'Aniene River', latin: 'Flumen Anio', at: [41.936, 12.565], summary: 'Mountain river descending from Tibur through travertine plains to join the Tiber north of Rome; source of Rome\'s longest aqueducts.' },
      { id: 'geo-sabine-mountains', name: 'Sabine Mountains', latin: 'Montes Sabini', at: [42.060, 12.760], summary: 'Limestone Apennine foothills northeast of Rome, homelands of the ancient Sabines and olive-growing valleys.' },
      { id: 'geo-lake-albano', name: 'Lake Albano', latin: 'Lacus Albanus', at: [41.747, 12.668], summary: 'Deep volcanic crater lake beneath Alba Longa and Monte Cavo, drained by an extraordinary 4th-century BCE Roman rock tunnel.' },
    ]
    for (const lm of landmarks) {
      zones.push({
        id: lm.id,
        name: lm.name,
        latinName: lm.latin,
        category: 'river_hill' as AtlasCategory,
        center: L(lm.at),
        radius: 1800,
        from: -1000,
        to: ALWAYS,
        priority: 30,
        phases: [{
          from: -1000, to: ALWAYS, stage: 'parkland',
          label: lm.name, latinLabel: lm.latin, summary: lm.summary,
          dominantTrades: [], density: 0.0, propPolicy: 'park_serene',
        }],
      })
    }
  }

  return zones
}

// Re-export pointInPolygon for callers checking urban bounds
export { pointInPolygon }
