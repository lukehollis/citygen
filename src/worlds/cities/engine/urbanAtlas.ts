// Time-evolving Historical Urban Atlas & Spatial Context Engine for Mused Cities (with full
// archaeological & topographical grounding for Rome from Iron Age Septimontium villages through
// Republican synoecism, Imperial guild vici & markets, protected imperial horti/parks, and
// Medieval borgo re-nucleation). Drives building trades, room purposes, outdoor prop policies,
// world labels, and click-anywhere predictive inspection across every street, piazza, clearing,
// park, district, building, and room.
import type { V2 } from './geo'
import { centroid, dist, distToSegment, pointInPolygon, polygonArea } from './geo'
import { buildCampagnaAtlasZones, type RegionalLandscape } from './campagna'
import { hashString, makeRng } from './rng'
import type { Trade } from './society'
import { buildCanonicalStreetStory } from './stories'
import type { StreetLine } from './streets'
import type { CityPlan, Culture, Green } from './types'

export type AtlasCategory =
  | 'village_pagus'
  | 'guild_quarter'
  | 'market_forum'
  | 'ceremonial_forum'
  | 'park_horti'
  | 'mausoleum_grove'
  | 'cemetery'
  | 'port_emporium'
  | 'military_garrison'
  | 'district'
  | 'street'
  | 'piazza_clearing'
  | 'courtyard'
  | 'suburb_village'
  | 'nearby_city'
  | 'forest_region'
  | 'farm_region'
  | 'consular_road'
  | 'river_hill'
  | 'suburb_village'
  | 'nearby_city'
  | 'forest_region'
  | 'farm_region'
  | 'consular_road'
  | 'river_hill'

export type PropPolicy =
  | 'park_serene'
  | 'mausoleum_solemn'
  | 'cemetery_solemn'
  | 'ceremonial_plaza'
  | 'forum_approach'
  | 'civic_archive_scribes'
  | 'market_fish'
  | 'market_meat_oil'
  | 'market_produce'
  | 'market_general'
  | 'guild_leather'
  | 'guild_books_shoes'
  | 'guild_perfume_silk'
  | 'guild_gold_bankers'
  | 'guild_bronze_crafts'
  | 'guild_dyers_textiles'
  | 'guild_potters_mills'
  | 'guild_iron_subura'
  | 'guild_glass'
  | 'guild_shipyard_navalia'
  | 'guild_grain_salt'
  | 'guild_wagons_gates'
  | 'guild_baths_physicians'
  | 'port_marble_cargo'
  | 'military_castra'
  | 'residential_insula'
  | 'residential_elite'
  | 'village_hamlet'

export type AtlasStage =
  | 'village'
  | 'merging'
  | 'urban'
  | 'peak'
  | 'contracted'
  | 'medieval'
  | 'parkland'

export interface AtlasPhase {
  from: number
  to: number
  stage: AtlasStage
  label: string
  latinLabel?: string
  summary: string
  dominantTrades: string[]
  density: number
  propPolicy: PropPolicy
}

export interface AtlasZone {
  id: string
  name: string
  latinName: string
  category: AtlasCategory
  center: V2
  radius: number
  poly?: V2[]
  from: number
  to: number
  mergedFrom?: string[]
  phases: AtlasPhase[]
  /** Higher priority wins on overlap (parks/horti = 100, specific guild vici/markets = 80, pagi/villages = 65, districts = 30) */
  priority: number
}

export interface AtlasStreet {
  id: string
  name: string
  latinName: string
  kind: 'consular_via' | 'guild_vicus' | 'clivus' | 'avenue' | 'alley'
  center: V2
  pts: V2[]
  width: number
  from: number
  to: number
  dominantTrades: string[]
  summary: string
  /** Canonical offline-generated historical street narrative saved in the baked world */
  story?: string
  phases: AtlasPhase[]
}

export interface AtlasClearing {
  id: string
  name: string
  latinName: string
  kind:
    | 'piazza'
    | 'forum_apron'
    | 'market_court'
    | 'park_glade'
    | 'courtyard'
    | 'crossroads_compitum'
    | 'quay_yard'
    | 'parade_ground'
  center: V2
  radius: number
  axis: number
  from: number
  to: number
  propPolicy: PropPolicy
  summary: string
  parentZoneId?: string
  phases: AtlasPhase[]
}

export interface CityUrbanAtlas {
  zones: AtlasZone[]
  streets: AtlasStreet[]
  clearings: AtlasClearing[]
}

export interface AtlasResolution {
  zone?: AtlasZone
  street?: AtlasStreet
  clearing?: AtlasClearing
  phase?: AtlasPhase
  propPolicy: PropPolicy
  dominantTrades: string[]
  prediction: string
  isProtectedGreen: boolean
}

export function activePhaseAt(phases: AtlasPhase[], year: number): AtlasPhase | undefined {
  for (const ph of phases) {
    if (year >= ph.from && year < ph.to) return ph
  }
  if (!phases.length) return undefined
  if (year < phases[0].from) return phases[0]
  return phases[phases.length - 1]
}

export function isGreenPolicy(policy: PropPolicy): boolean {
  return policy === 'park_serene' || policy === 'mausoleum_solemn' || policy === 'cemetery_solemn'
}

function zoneContains(z: AtlasZone, p: V2): boolean {
  if (z.poly && z.poly.length >= 3) {
    if (pointInPolygon(p, z.poly)) return true
    if (z.priority >= 95) {
      // 7m buffer around protected parks/horti/cemeteries so urban workshops never spill across edges
      for (let i = 0; i < z.poly.length; i++) {
        if (distToSegment(p, z.poly[i], z.poly[(i + 1) % z.poly.length]) < 7) return true
      }
    }
    return false
  }
  return Math.hypot(p[0] - z.center[0], p[1] - z.center[1]) <= z.radius
}

interface AtlasSpatialIndex {
  streetCount: number
  streetGrid: Map<number, AtlasStreet[]>
  clearingCount: number
  clearingGrid: Map<number, AtlasClearing[]>
  zoneCount: number
  zoneBoxes: [number, number, number, number][]
}

const ATLAS_STREET_CELL = 48
const ATLAS_CLEARING_CELL = 128
const atlasIndexCache = new WeakMap<CityUrbanAtlas, AtlasSpatialIndex>()
const cellHash = (i: number, j: number) => (i + 32768) * 65536 + (j + 32768)

function getAtlasIndex(atlas: CityUrbanAtlas, needStreets = true): AtlasSpatialIndex {
  let idx = atlasIndexCache.get(atlas)
  if (!idx) {
    idx = {
      streetCount: -1,
      streetGrid: new Map(),
      clearingCount: -1,
      clearingGrid: new Map(),
      zoneCount: -1,
      zoneBoxes: [],
    }
    atlasIndexCache.set(atlas, idx)
  }
  if (idx.zoneCount !== atlas.zones.length) {
    idx.zoneCount = atlas.zones.length
    idx.zoneBoxes = atlas.zones.map(zn => {
      if (zn.poly && zn.poly.length >= 3) {
        const pad = zn.priority >= 95 ? 7 : 0
        let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity
        for (const [px, pz] of zn.poly) {
          if (px < x0) x0 = px
          if (px > x1) x1 = px
          if (pz < z0) z0 = pz
          if (pz > z1) z1 = pz
        }
        return [x0 - pad, z0 - pad, x1 + pad, z1 + pad]
      }
      return [zn.center[0] - zn.radius, zn.center[1] - zn.radius, zn.center[0] + zn.radius, zn.center[1] + zn.radius]
    })
  }
  if (needStreets && idx.streetCount !== atlas.streets.length) {
    // Incremental append when streets were only pushed; full rebuild only if shrunk/reset
    let startIdx = idx.streetCount
    if (startIdx < 0 || startIdx > atlas.streets.length) {
      idx.streetGrid.clear()
      startIdx = 0
    }
    for (let si = startIdx; si < atlas.streets.length; si++) {
      const st = atlas.streets[si]
      if (st.pts.length < 2) continue
      const reach = Math.max(8, st.width * 0.7 + 5)
      const visited = new Set<number>()
      for (let ei = 1; ei < st.pts.length; ei++) {
        const a = st.pts[ei - 1], b = st.pts[ei]
        const segLen = Math.hypot(b[0] - a[0], b[1] - a[1])
        const steps = Math.max(1, Math.ceil(segLen / (ATLAS_STREET_CELL * 0.5)))
        const brush = Math.max(1, Math.ceil(reach / ATLAS_STREET_CELL))
        for (let t = 0; t <= steps; t++) {
          const px = a[0] + ((b[0] - a[0]) * t) / steps
          const pz = a[1] + ((b[1] - a[1]) * t) / steps
          const ci0 = Math.floor(px / ATLAS_STREET_CELL), cj0 = Math.floor(pz / ATLAS_STREET_CELL)
          for (let di = -brush; di <= brush; di++) {
            for (let dj = -brush; dj <= brush; dj++) {
              const k = cellHash(ci0 + di, cj0 + dj)
              if (visited.has(k)) continue
              visited.add(k)
              let bucket = idx.streetGrid.get(k)
              if (!bucket) idx.streetGrid.set(k, (bucket = []))
              bucket.push(st)
            }
          }
        }
      }
    }
    idx.streetCount = atlas.streets.length
  }
  if (idx.clearingCount !== atlas.clearings.length) {
    let startIdx = idx.clearingCount
    if (startIdx < 0 || startIdx > atlas.clearings.length) {
      idx.clearingGrid.clear()
      startIdx = 0
    }
    for (let cli = startIdx; cli < atlas.clearings.length; cli++) {
      const cl = atlas.clearings[cli]
      const i0 = Math.floor((cl.center[0] - cl.radius) / ATLAS_CLEARING_CELL)
      const i1 = Math.floor((cl.center[0] + cl.radius) / ATLAS_CLEARING_CELL)
      const j0 = Math.floor((cl.center[1] - cl.radius) / ATLAS_CLEARING_CELL)
      const j1 = Math.floor((cl.center[1] + cl.radius) / ATLAS_CLEARING_CELL)
      for (let ci = i0; ci <= i1; ci++) {
        for (let cj = j0; cj <= j1; cj++) {
          const k = cellHash(ci, cj)
          let bucket = idx.clearingGrid.get(k)
          if (!bucket) idx.clearingGrid.set(k, (bucket = []))
          bucket.push(cl)
        }
      }
    }
    idx.clearingCount = atlas.clearings.length
  }
  return idx
}

export function resolveAtlasAt(
  atlas: CityUrbanAtlas,
  x: number,
  z: number,
  year: number,
  opts?: { includeStreets?: boolean },
): AtlasResolution {
  const p: V2 = [x, z]
  const needStreets = opts?.includeStreets !== false
  const idx = getAtlasIndex(atlas, needStreets)
  let bestZone: AtlasZone | undefined
  let bestScore = -1e9
  let isProtectedGreen = false

  for (let zi = 0; zi < atlas.zones.length; zi++) {
    const zn = atlas.zones[zi]
    if (year < zn.from || year >= zn.to) continue
    const b = idx.zoneBoxes[zi]
    if (x < b[0] || x > b[2] || z < b[1] || z > b[3]) continue
    if (!zoneContains(zn, p)) continue
    const ph = activePhaseAt(zn.phases, year)
    const isUrbanGreen = zn.priority >= 95 || zn.category === 'park_horti' || zn.category === 'mausoleum_grove' || zn.category === 'cemetery'
    if (isUrbanGreen && ph && isGreenPolicy(ph.propPolicy)) isProtectedGreen = true
    const d = Math.hypot(x - zn.center[0], z - zn.center[1])
    const score = zn.priority * 1000 - d * 0.25 - zn.radius * 0.1
    if (score > bestScore) {
      bestScore = score
      bestZone = zn
    }
  }

  let bestStreet: AtlasStreet | undefined
  let bestStreetD = Infinity
  if (opts?.includeStreets !== false) {
    const bucket = idx.streetGrid.get(cellHash(Math.floor(x / ATLAS_STREET_CELL), Math.floor(z / ATLAS_STREET_CELL)))
    if (bucket) {
      for (const st of bucket) {
        if (year < st.from || year >= st.to) continue
        const reach = Math.max(8, st.width * 0.7 + 5)
        for (let i = 1; i < st.pts.length; i++) {
          const d = distToSegment(p, st.pts[i - 1], st.pts[i])
          if (d < reach && d < bestStreetD) {
            bestStreetD = d
            bestStreet = st
          }
        }
      }
    }
  }

  let bestClearing: AtlasClearing | undefined
  let bestClearingD = Infinity
  const clBucket = idx.clearingGrid.get(cellHash(Math.floor(x / ATLAS_CLEARING_CELL), Math.floor(z / ATLAS_CLEARING_CELL)))
  if (clBucket) {
    for (const cl of clBucket) {
      if (year < cl.from || year >= cl.to) continue
      const d = Math.hypot(x - cl.center[0], z - cl.center[1])
      if (d <= cl.radius && d < bestClearingD) {
        bestClearingD = d
        bestClearing = cl
      }
    }
  }

  const phase = bestZone ? activePhaseAt(bestZone.phases, year) : bestClearing ? activePhaseAt(bestClearing.phases, year) : undefined
  const propPolicy: PropPolicy = isProtectedGreen
    ? (phase && isGreenPolicy(phase.propPolicy) ? phase.propPolicy : 'park_serene')
    : bestClearing && !isGreenPolicy(bestClearing.propPolicy)
      ? bestClearing.propPolicy
      : phase?.propPolicy ?? 'residential_insula'
  const dominantTrades = isProtectedGreen
    ? []
    : phase?.dominantTrades.length
      ? phase.dominantTrades
      : bestStreet?.dominantTrades ?? []

  const parts: string[] = []
  if (bestClearing) parts.push(`${bestClearing.name}: ${bestClearing.summary}`)
  if (bestZone && phase) {
    const zHead = phase.label && phase.label !== bestZone.name ? `${bestZone.name} (${phase.label})` : bestZone.name
    parts.push(`${zHead}: ${phase.summary}`)
  }
  if (bestStreet) parts.push(`Along ${bestStreet.name} — ${bestStreet.story ?? bestStreet.summary}`)
  const prediction = parts.length
    ? parts.join(' ')
    : 'Urban precinct in the evolving city fabric.'

  return {
    zone: bestZone,
    street: bestStreet,
    clearing: bestClearing,
    phase,
    propPolicy,
    dominantTrades,
    prediction,
    isProtectedGreen,
  }
}

/** Pick a trade from the Urban Atlas guild context at (x, z, year), returning null outside specialized zones. */
export function pickAtlasTradeAt(
  atlas: CityUrbanAtlas,
  x: number,
  z: number,
  year: number,
  trades: Trade[],
  rng: () => number,
): Trade | null {
  const res = resolveAtlasAt(atlas, x, z, year)
  if (res.isProtectedGreen || !res.dominantTrades.length) return null
  const matching = res.dominantTrades
    .map(id => trades.find(t => t.id === id))
    .filter((t): t is Trade => Boolean(t))
  if (!matching.length) return null
  // Weight earlier dominant trades higher (primary guild gets ~45%, secondary ~30%, supporting ~25%)
  const weights = matching.map((_, idx) => Math.max(1, matching.length - idx * 0.65))
  const total = weights.reduce((a, b) => a + b, 0)
  let r = rng() * total
  for (let i = 0; i < matching.length; i++) {
    r -= weights[i]
    if (r <= 0) return matching[i]
  }
  return matching[0]
}

/**
 * Curated historical Rome Urban Atlas grounded in Platner & Ashby, L. Richardson Jr.
 * (A New Topographical Dictionary of Ancient Rome), and Claire Holleran (Shopping in Ancient Rome).
 * Coordinates are in Rome's local frame (origin = Forum Romanum, +X East, +Z South).
 */
function buildRomeHistoricalZones(): AtlasZone[] {
  return [
    // =========================================================================
    // 1. ARCHAIC HILLTOP VILLAGES & SEPTIMONTIUM SYNOECISM (-1000 -> -27 -> 1419)
    // =========================================================================
    {
      id: 'atlas-village-palatium',
      name: 'Germalus & Palatium Hilltop Village → Imperial Palaces',
      latinName: 'Cermalus & Mons Palatinus',
      category: 'village_pagus',
      center: [120, 320],
      radius: 175,
      from: -1000,
      to: 1420,
      mergedFrom: ['Germalus Iron Age Huts', 'Palatium Ridge Hamlet'],
      priority: 62,
      phases: [
        { from: -1000, to: -625, stage: 'village', label: 'Iron Age Hilltop Village', latinLabel: 'Vicus Cermali', summary: 'Fortified Latial wattle-and-daub hut village perched safely above the malaria-ridden Tiber and Forum marshes.', dominantTrades: ['figulus', 'lanarius'], density: 0.2, propPolicy: 'village_hamlet' },
        { from: -625, to: -390, stage: 'merging', label: 'Septimontium Synoecism Core', latinLabel: 'Septimontium', summary: 'Palatium and Germalus join Velia, Fagutal, Oppius, Cispius, and Caelius in the Septimontium league as the Cloaca Maxima drains the valley below.', dominantTrades: ['figulus', 'pistrinum', 'faber'], density: 0.45, propPolicy: 'residential_elite' },
        { from: -390, to: -27, stage: 'urban', label: 'Republican Senatorial Quarter', latinLabel: 'Palatium', summary: 'Aristocratic atrium domus of Cicero, Clodius, Hortensius, and Octavian overlooking the Forum Romanum.', dominantTrades: ['unguentarius', 'librarius'], density: 0.6, propPolicy: 'residential_elite' },
        { from: -27, to: 476, stage: 'peak', label: 'Imperial Palaces (Domus Augustana & Tiberiana)', latinLabel: 'Palatium Caesarum', summary: 'Monumental imperial residence complexes, garden hippodrome, audience basilicas, and Praetorian guard stations.', dominantTrades: ['argentarius', 'unguentarius'], density: 0.75, propPolicy: 'residential_elite' },
        { from: 476, to: 1420, stage: 'medieval', label: 'Frangipani Fortresses & Monastic Vineyards', latinLabel: 'Palazzo Maggiore', summary: 'Byzantine imperial governors give way to monastic gardens, vine terraces, and noble tower-fortresses among palace ruins.', dominantTrades: ['vinarius', 'holitor'], density: 0.25, propPolicy: 'village_hamlet' },
      ],
    },
    {
      id: 'atlas-village-quirinal',
      name: 'Quirinal Sabine Village → Alta Semita Quarter',
      latinName: 'Collis Quirinalis',
      category: 'village_pagus',
      center: [490, -860],
      radius: 250,
      from: -1000,
      to: 1420,
      mergedFrom: ['Sabine Quirinalis Hamlet', 'Collis Salutaris'],
      priority: 55,
      phases: [
        { from: -1000, to: -625, stage: 'village', label: 'Independent Sabine Hilltop Village', latinLabel: 'Collis Quirinalis', summary: 'Separate Sabine ridge settlement worshipping Quirinus, isolated from the Palatine Latins by the Subura brook and valley necropolis.', dominantTrades: ['lanarius', 'figulus'], density: 0.18, propPolicy: 'village_hamlet' },
        { from: -625, to: -370, stage: 'merging', label: 'Merging into Four-Region City', latinLabel: 'Regio Collina', summary: 'Sabine ridge joins the Latin Septimontium villages within Servius Tullius’s agger and four urban tribes.', dominantTrades: ['lanarius', 'pistrinum', 'sutor'], density: 0.4, propPolicy: 'residential_insula' },
        { from: -370, to: 476, stage: 'peak', label: 'Alta Semita Residential & Temple Ridge', latinLabel: 'Alta Semita', summary: 'Breezy residential quarter of multi-storey insulae, senator domus, wool weavers along Vicus Longus, and the Temple of Quirinus.', dominantTrades: ['lanarius', 'pistrinum', 'medicus', 'thermopolium'], density: 0.75, propPolicy: 'residential_insula' },
        { from: 476, to: 1420, stage: 'contracted', label: 'Disabitato Orchards & Hill Convents', latinLabel: 'Monte Cavallo', summary: 'Aqueduct collapse thins the ridge into monastic estates, olive groves, and marble-burners beside the Horsetamers.', dominantTrades: ['holitor', 'marmorarius'], density: 0.2, propPolicy: 'village_hamlet' },
      ],
    },
    {
      id: 'atlas-village-velia-carinae',
      name: 'Velia & Carinae Village → Sacred Ridge',
      latinName: 'Velia & Carinae',
      category: 'village_pagus',
      center: [380, 50],
      radius: 170,
      from: -1000,
      to: 1420,
      mergedFrom: ['Velia Saddle Village', 'Fagutal Beech-Grove Hamlet'],
      priority: 58,
      phases: [
        { from: -1000, to: -625, stage: 'village', label: 'Septimontium Ridge Village', latinLabel: 'Velia & Fagutal', summary: 'Early Latin ridge village bridging the Palatine and Oppian spurs beside a sacred beech grove (Fagutal).', dominantTrades: ['figulus', 'faber'], density: 0.22, propPolicy: 'village_hamlet' },
        { from: -625, to: 64, stage: 'urban', label: 'Carinae Patrician Slope', latinLabel: 'Carinae', summary: 'Prestigious Republican residential slope housing Pompey the Great and Mark Antony before Nero’s Great Fire of 64 CE.', dominantTrades: ['unguentarius', 'librarius', 'pistrinum'], density: 0.55, propPolicy: 'residential_elite' },
        { from: 64, to: 550, stage: 'peak', label: 'Imperial Monumental Ridge', latinLabel: 'Velia Imperialis', summary: 'Rebuilt after 64 CE with the Temple of Venus and Roma, Basilica of Maxentius, and dense terrace shops along the Sacra Via.', dominantTrades: ['unguentarius', 'argentarius', 'medicus', 'tavern'], density: 0.7, propPolicy: 'forum_approach' },
        { from: 550, to: 1420, stage: 'medieval', label: 'Medieval Monti Slope & Towers', latinLabel: 'Carinae / Monti', summary: 'Fortified medieval noble towers, vegetable plots, and lime kilns rising amidst the vaults of the Basilica of Maxentius.', dominantTrades: ['holitor', 'marmorarius'], density: 0.3, propPolicy: 'residential_insula' },
      ],
    },
    {
      id: 'atlas-pagus-montanus',
      name: 'Pagus Montanus → Esquiline & Macellum Liviae Quarter',
      latinName: 'Pagus Montanus & Oppius/Cispius',
      category: 'village_pagus',
      center: [1090, -340],
      radius: 310,
      from: -1000,
      to: 1420,
      mergedFrom: ['Oppius Village', 'Cispius Village', 'Extramural Pagus Montanus'],
      priority: 58,
      phases: [
        { from: -1000, to: -550, stage: 'village', label: 'Oppius & Cispius Hilltop Villages', latinLabel: 'Oppius & Cispius', summary: 'Twin Iron Age villages crowning the Esquiline spurs, separated from the outer burial fields by woodland.', dominantTrades: ['figulus', 'lignarius'], density: 0.2, propPolicy: 'village_hamlet' },
        { from: -550, to: -27, stage: 'merging', label: 'Pagus Montanus Extramural Village Merging In', latinLabel: 'Pagus Montanus', summary: 'Self-governing suburban village (magistri pagi) growing just outside the Porta Esquilina before merging into Augustus’s Regio V.', dominantTrades: ['pistrinum', 'figulus', 'holitor', 'faber'], density: 0.5, propPolicy: 'village_hamlet' },
        { from: -27, to: 550, stage: 'peak', label: 'Esquiline Residential & Provision Quarter', latinLabel: 'Regio V Esquiliae', summary: 'Merged urban plateau anchored by the Macellum of Livia provision market, Baths of Trajan, bakeries, and marble workshops.', dominantTrades: ['pistrinum', 'holitor', 'lanius', 'fullonica', 'marmorarius'], density: 0.72, propPolicy: 'residential_insula' },
        { from: 550, to: 1420, stage: 'contracted', label: 'Santa Maria Maggiore & Vigna Plots', latinLabel: 'Esquilino', summary: 'Sparse medieval pilgrimage hamlets and walled vineyards clustered around basilica churches.', dominantTrades: ['vinarius', 'holitor'], density: 0.22, propPolicy: 'village_hamlet' },
      ],
    },
    {
      id: 'atlas-pagus-aventinensis',
      name: 'Pagus Aventinensis → Plebeian Hill & Noble Domus',
      latinName: 'Pagus Aventinensis',
      category: 'village_pagus',
      center: [-390, 1010],
      radius: 260,
      from: -550,
      to: 1420,
      mergedFrom: ['Plebeian Aventine Village', 'Temple of Diana Sanctuary'],
      priority: 58,
      phases: [
        { from: -550, to: -350, stage: 'village', label: 'Independent Plebeian Hill Village', latinLabel: 'Pagus Aventinensis', summary: 'Outside the sacred pomerium: settled by plebeian secessions (494 & 456 BCE Lex Icilia) around the federal Temple of Diana and Ceres.', dominantTrades: ['pistrinum', 'figulus', 'lignarius'], density: 0.35, propPolicy: 'village_hamlet' },
        { from: -350, to: -27, stage: 'merging', label: 'Merging into Servian City', latinLabel: 'Aventinus', summary: 'Enclosed by the Servian Wall; dense merchant and artisan houses overlooking the growing Tiber grain docks.', dominantTrades: ['pistrinum', 'lignarius', 'olearius', 'fullonica'], density: 0.62, propPolicy: 'residential_insula' },
        { from: -27, to: 410, stage: 'peak', label: 'Aristocratic Aventine Domus & Baths of Decius', latinLabel: 'Regio XIII Aventinus', summary: 'Transformed into a prestigious hill of wealthy courtyard domus, private mithraea, and the Baths of Decius until the Gothic sack of 410 CE.', dominantTrades: ['medicus', 'unguentarius', 'pistrinum', 'vinarius'], density: 0.68, propPolicy: 'residential_elite' },
        { from: 410, to: 1420, stage: 'contracted', label: 'Fortified Monastic Hill', latinLabel: 'Aventino', summary: 'Devastated in 410 CE; re-settled as quiet monastic complexes (Santa Sabina, Sant’Alessio) amid orchards and ruins.', dominantTrades: ['holitor', 'vinarius'], density: 0.2, propPolicy: 'village_hamlet' },
      ],
    },
    {
      id: 'atlas-pagus-sulpicius',
      name: 'Vicus Vitrarius & Porta Capena Glassmakers',
      latinName: 'Pagus Sulpicius & Vicus Vitrarius',
      category: 'guild_quarter',
      center: [760, 1080],
      radius: 220,
      from: -350,
      to: 600,
      mergedFrom: ['Pagus Sulpicius Suburban Village'],
      priority: 76,
      phases: [
        { from: -350, to: -27, stage: 'village', label: 'Pagus Sulpicius Roadside Village', latinLabel: 'Pagus Sulpicius', summary: 'Suburban settlement springing up outside Porta Capena at the junction of the Via Appia and Via Latina.', dominantTrades: ['caupona', 'faber', 'figulus'], density: 0.38, propPolicy: 'village_hamlet' },
        { from: -27, to: 600, stage: 'peak', label: 'Vicus Vitrarius — Glassmakers & Via Appia Inns', latinLabel: 'Vicus Vitrarius (Regio I)', summary: 'Attested in the Regionary Catalogues: glass-blowing furnaces, unguent phial makers, blacksmiths, and coaching inns serving travelers on the Via Appia.', dominantTrades: ['vitrarius', 'faber', 'caupona', 'thermopolium'], density: 0.65, propPolicy: 'guild_glass' },
      ],
    },

    // =========================================================================
    // 2. SPECIALIZED ROMAN GUILD QUARTERS, MARKETS & COMMERCIAL VICI (priority 78-88)
    // =========================================================================
    {
      id: 'atlas-forum-piscarium',
      name: 'Forum Piscarium & Macellum — The Fish Market',
      latinName: 'Forum Piscarium',
      category: 'market_forum',
      center: [65, -75],
      radius: 95,
      from: -260,
      to: 1420,
      priority: 86,
      phases: [
        { from: -260, to: 75, stage: 'peak', label: 'Republican & Early Imperial Fish Market', latinLabel: 'Forum Piscarium & Macellum', summary: 'Rome’s dedicated fish and delicacy market north of Basilica Aemilia — wet marble slabs stacked with Tiber mullet, Ostian tuna, eels, oysters, and salted garum.', dominantTrades: ['piscarius', 'lanius', 'holitor'], density: 0.92, propPolicy: 'market_fish' },
        { from: 75, to: 550, stage: 'urban', label: 'Forum Transition Fish & Provision Stalls', latinLabel: 'Ad Macellum / Argiletum', summary: 'After Vespasian built the Templum Pacis over the old Macellum, fishmongers and provisioners spilled along the northern Forum approaches and Subura mouth.', dominantTrades: ['piscarius', 'holitor', 'thermopolium', 'librarius'], density: 0.85, propPolicy: 'market_fish' },
        { from: 550, to: 1420, stage: 'medieval', label: 'Medieval Provision Stalls & Forum Ruins', latinLabel: 'Pescheria Antica', summary: 'Small medieval provision tables and fishmongers trading along the Forum’s surviving marble arcades before the great fish market moved to Portico of Octavia.', dominantTrades: ['pescivendolo', 'ortolano', 'osteria'], density: 0.45, propPolicy: 'market_fish' },
      ],
    },
    {
      id: 'atlas-vicus-coriariorum',
      name: 'Coriaria Septimiana — Leatherworkers & Tanners',
      latinName: 'Vicus Coriariorum (Transtiberim)',
      category: 'guild_quarter',
      center: [-1060, 460],
      radius: 245,
      from: -300,
      to: 1420,
      mergedFrom: ['Pagus Janiculensis River Hamlet'],
      priority: 85,
      phases: [
        { from: -300, to: -50, stage: 'village', label: 'Pagus Janiculensis River Hamlet', latinLabel: 'Pagus Janiculensis', summary: 'Early extramural riverside village across the Tiber housing ferrymen, fishermen, and the first odoriferous hide-tanners kept downwind of the hills.', dominantTrades: ['coriarius', 'navicularius', 'piscarius', 'figulus'], density: 0.42, propPolicy: 'village_hamlet' },
        { from: -50, to: 550, stage: 'peak', label: 'Coriaria Septimiana — Tanneries & Leather Guild', latinLabel: 'Coriaria Septimiana (Regio XIV)', summary: 'Rome’s famous leatherworking and tanning district across the Tiber: lime-soaking pits, oak-bark dye vats, hide-stretching frames, military caligae sandal-makers, and harness workshops.', dominantTrades: ['coriarius', 'sutor', 'tinctor', 'fullonica', 'faber'], density: 0.84, propPolicy: 'guild_leather' },
        { from: 550, to: 1420, stage: 'medieval', label: 'Medieval Conciatori (Trastevere Tanneries)', latinLabel: 'Via dei Conciatori', summary: 'Continuously active medieval Trastevere tanners, dyers, cobblers, and Tiber boatmen drawing river water through brick channels.', dominantTrades: ['conciatore', 'tintore', 'calzolaio', 'barcaiolo', 'osteria'], density: 0.6, propPolicy: 'guild_leather' },
      ],
    },
    {
      id: 'atlas-vicus-figlinarum',
      name: 'Janiculum Potters, Lamp-Makers & Water-Mills',
      latinName: 'Inter Figulos & Molinae Janiculi',
      category: 'guild_quarter',
      center: [-1320, 260],
      radius: 230,
      from: -250,
      to: 1420,
      mergedFrom: ['Janiculum Clay-Pit Village'],
      priority: 82,
      phases: [
        { from: -250, to: 109, stage: 'urban', label: 'Vatican & Janiculum Clay Kilns', latinLabel: 'Inter Figulos', summary: 'Beehive updraft pottery kilns exploiting the dense clay veins of the Janiculum and Vatican slopes for amphorae, coarseware, and oil lamps.', dominantTrades: ['figulus', 'pistrinum', 'faber'], density: 0.6, propPolicy: 'guild_potters_mills' },
        { from: 109, to: 537, stage: 'peak', label: 'Aqua Traiana Water-Mills & Ceramic Quarter', latinLabel: 'Molinae Janiculi & Figlinae', summary: 'Powered by the Aqua Traiana (109 CE): cascading water-mills grinding Rome’s state grain dole alongside terracotta potteries, fulleries, and bakeries.', dominantTrades: ['figulus', 'pistrinum', 'fullonica', 'faber'], density: 0.82, propPolicy: 'guild_potters_mills' },
        { from: 537, to: 1420, stage: 'medieval', label: 'Trastevere Millers & Tile-Makers', latinLabel: 'Mulini di Trastevere', summary: 'Floating Tiber grain mills and medieval terracotta workshops replacing the Gothic-cut hilltop aqueduct mills.', dominantTrades: ['vasaio', 'fornaio', 'fabbro'], density: 0.52, propPolicy: 'guild_potters_mills' },
      ],
    },
    {
      id: 'atlas-argiletum-sandalarius',
      name: 'Argiletum & Vicus Sandalarius — Booksellers & Shoemakers',
      latinName: 'Argiletum & Vicus Sandalarius',
      category: 'guild_quarter',
      center: [215, -165],
      radius: 145,
      from: -220,
      to: 600,
      priority: 86,
      phases: [
        { from: -220, to: 20, stage: 'urban', label: 'Cobblers & Clay-Pit Lane', latinLabel: 'Argiletum & Vicus Sandalarius', summary: 'Bustling commercial artery linking the Forum to Subura, famous for shoemakers (sandalarii), leather-cutters, and barbers.', dominantTrades: ['sutor', 'coriarius', 'tonsor', 'librarius'], density: 0.85, propPolicy: 'guild_books_shoes' },
        { from: 20, to: 600, stage: 'peak', label: 'Bookshops, Scriptoria & Shoemakers', latinLabel: 'Tabernae Librariae', summary: 'Celebrated by Martial and Horace: columns plastered with poetry booklists, papyrus scroll copyists, sandal-makers, and hot-food bars serving Subura commuters.', dominantTrades: ['librarius', 'sutor', 'thermopolium', 'tonsor'], density: 0.94, propPolicy: 'guild_books_shoes' },
      ],
    },
    {
      id: 'atlas-vicus-tuscus-unguentarius',
      name: 'Vicus Tuscus, Vicus Turarius & Unguentarius — Silk, Incense & Perfumes',
      latinName: 'Vicus Tuscus & Vicus Turarius',
      category: 'guild_quarter',
      center: [-140, 175],
      radius: 135,
      from: -450,
      to: 650,
      priority: 86,
      phases: [
        { from: -450, to: -100, stage: 'urban', label: 'Etruscan Artisan Street', latinLabel: 'Vicus Tuscus', summary: 'Historically settled by Etruscan craftsmen between the Forum Romanum and the Tiber valley; wool dyers, weavers, and ritual bronze-workers.', dominantTrades: ['tinctor', 'lanarius', 'aerarius', 'sutor'], density: 0.72, propPolicy: 'guild_dyers_textiles' },
        { from: -100, to: 650, stage: 'peak', label: 'Silk, Frankincense, Dyers & Perfume Emporium', latinLabel: 'Vicus Tuscus & Vicus Turarius', summary: 'Horace’s luxury street of silk drapers, purple dyers, Arabian frankincense dealers (turarii), ointment blenders, and Horrea Agrippiana warehouses below the Palatine.', dominantTrades: ['unguentarius', 'lintearius', 'coronarius', 'tinctor', 'medicus'], density: 0.9, propPolicy: 'guild_perfume_silk' },
      ],
    },
    {
      id: 'atlas-velabrum-boarium',
      name: 'Forum Boarium & Velabrum — Cattle, Butchers, Oil & Cheese',
      latinName: 'Forum Boarium & Velabrum',
      category: 'market_forum',
      center: [-335, 345],
      radius: 195,
      from: -620,
      to: 1420,
      priority: 85,
      phases: [
        { from: -620, to: -390, stage: 'merging', label: 'Archaic Salt & Cattle Landing (Portus Tiberinus)', latinLabel: 'Forum Boarium', summary: 'The oldest river-ford market in Rome where salt caravans from Ostia met Latin and Etruscan cattle drovers beneath the Ara Maxima of Hercules.', dominantTrades: ['lanius', 'olearius', 'holitor'], density: 0.5, propPolicy: 'market_meat_oil' },
        { from: -390, to: 600, stage: 'peak', label: 'Great Cattle, Meat, Oil & Provision Quarter', latinLabel: 'Forum Boarium & Velabrum', summary: 'Dense provision hub of butchers (lanii), olive-oil merchants (olearii), wine sellers, smoked-cheese dealers, and moneychangers around the Arcus Argentariorum.', dominantTrades: ['lanius', 'olearius', 'vinarius', 'piscarius', 'argentarius'], density: 0.88, propPolicy: 'market_meat_oil' },
        { from: 600, to: 1420, stage: 'medieval', label: 'Ripa & Bocca della Verità River Market', latinLabel: 'Ripa / Schola Graeca', summary: 'Byzantine Greek quarter and medieval river market unloading oil, fish, and wine beside Santa Maria in Cosmedin.', dominantTrades: ['pescivendolo', 'macellaio', 'osteria'], density: 0.55, propPolicy: 'market_fish' },
      ],
    },
    {
      id: 'atlas-forum-holitorium',
      name: 'Forum Holitorium — Vegetable, Herb & Flower Market',
      latinName: 'Forum Holitorium',
      category: 'market_forum',
      center: [-465, 95],
      radius: 135,
      from: -320,
      to: 1420,
      priority: 85,
      phases: [
        { from: -320, to: 550, stage: 'peak', label: 'Wholesale Vegetable, Herb & Garland Market', latinLabel: 'Forum Holitorium', summary: 'Bustling produce square between the Capitoline and Theatre of Marcellus: country carts unloading cabbages, figs, culinary herbs, medicinal roots, and temple flower garlands.', dominantTrades: ['holitor', 'medicus', 'pistrinum', 'piscarius'], density: 0.84, propPolicy: 'market_produce' },
        { from: 550, to: 1420, stage: 'medieval', label: 'Sant’Angelo Fish & Produce Market', latinLabel: 'Pescheria di Sant’Angelo', summary: 'Rome’s famed medieval fish and vegetable market tucked beneath the surviving marble columns of the Portico of Octavia.', dominantTrades: ['pescivendolo', 'ortolano', 'speziale'], density: 0.65, propPolicy: 'market_fish' },
      ],
    },
    {
      id: 'atlas-subura-falcarii',
      name: 'Subura & Inter Falcarios — Bakeries, Fulleries & Ironmongers',
      latinName: 'Subura & Inter Falcarios',
      category: 'guild_quarter',
      center: [535, -320],
      radius: 260,
      from: -625,
      to: 1420,
      mergedFrom: ['Sucusa Valley Hamlet'],
      priority: 80,
      phases: [
        { from: -625, to: -370, stage: 'merging', label: 'Sucusa Valley Settlement', latinLabel: 'Pagus Sucusanus', summary: 'Valley hamlet growing along the Clivus Suburanus brook, physically stitching together the Quirinal, Viminal, and Esquiline villages.', dominantTrades: ['pistrinum', 'faber', 'caupona'], density: 0.45, propPolicy: 'guild_iron_subura' },
        { from: -370, to: 650, stage: 'peak', label: 'Subura Plebeian Metropolis & Scythe-Makers', latinLabel: 'Subura & Inter Falcarios', summary: 'Rome’s loudest, most crowded tenement district: multi-storey insulae over donkey-mill bakeries, steaming fulleries, iron & scythe smithies (inter falcarios), street laundries, and night taverns.', dominantTrades: ['pistrinum', 'fullonica', 'faber', 'thermopolium', 'caupona', 'sutor'], density: 0.96, propPolicy: 'guild_iron_subura' },
        { from: 650, to: 1420, stage: 'medieval', label: 'Medieval Monti & Suburra Tower Clans', latinLabel: 'Rione Monti', summary: 'Medieval artisans, blacksmiths, and tower-houses rising around Piazza della Suburra amidst quiet kitchen gardens.', dominantTrades: ['fornaio', 'fabbro', 'osteria', 'calzolaio'], density: 0.42, propPolicy: 'residential_insula' },
      ],
    },
    {
      id: 'atlas-emporium-marmorata',
      name: 'Emporium, Marmorata & Vicus Materiarius — River Port & Marble Yards',
      latinName: 'Emporium & Marmorata',
      category: 'port_emporium',
      center: [-815, 1380],
      radius: 360,
      from: -220,
      to: 1420,
      mergedFrom: ['Tiber River Landing Hamlet'],
      priority: 86,
      phases: [
        { from: -220, to: -100, stage: 'merging', label: 'Republican Tiber Wharf & Porticus Aemilia', latinLabel: 'Emporium (-193 BCE)', summary: 'Founded by the aediles Aemilius Lepidus and Aemilius Paulus in 193 BCE as a new freight landing downstream of the Aventine; quickly grows into a busy river town.', dominantTrades: ['lignarius', 'olearius', 'vinarius'], density: 0.55, propPolicy: 'port_marble_cargo' },
        { from: -100, to: 550, stage: 'peak', label: 'Imperial Grain, Oil, Timber & Marble Landing', latinLabel: 'Emporium, Marmorata & Vicus Materiarius', summary: 'Rome’s maritime supply heart: treadwheel cranes unloading Baetican olive-oil amphorae (discarded on Monte Testaccio), Egyptian/Carrara marble blocks (Marmorata), timber yards (Vicus Materiarius), and Horrea Galbana.', dominantTrades: ['marmorarius', 'lignarius', 'olearius', 'vinarius', 'figulus'], density: 0.88, propPolicy: 'port_marble_cargo' },
        { from: 550, to: 1420, stage: 'contracted', label: 'Testaccio Pastures & Marble Salvage Yard', latinLabel: 'Monte Testaccio', summary: 'Imperial warehouses fall silent; stonecutters quarry ancient marble blocks along the river while shepherds graze flocks around Monte Testaccio.', dominantTrades: ['marmorarius', 'osteria'], density: 0.25, propPolicy: 'village_hamlet' },
      ],
    },
    {
      id: 'atlas-forum-suarium',
      name: 'Forum Suarium — Imperial Pork Market & Urban Cohort',
      latinName: 'Forum Suarium (Regio VII)',
      category: 'market_forum',
      center: [-260, -1080],
      radius: 175,
      from: 50,
      to: 600,
      priority: 82,
      phases: [
        { from: 50, to: 600, stage: 'peak', label: 'Imperial Pork Market & Via Lata Depot', latinLabel: 'Forum Suarium', summary: 'State-supervised pork market along Via Lata supplying Rome’s free pork ration (caro porcina), flanked by butchers, salt-curers, and the barracks of the Urban Cohorts.', dominantTrades: ['lanius', 'thermopolium', 'pistrinum', 'vinarius'], density: 0.82, propPolicy: 'market_meat_oil' },
      ],
    },
    {
      id: 'atlas-via-sacra-margaritarii',
      name: 'Via Sacra & Porticus Margaritaria — Goldsmiths, Pearl-Dealers & Bankers',
      latinName: 'Sacra Via & Porticus Margaritaria',
      category: 'guild_quarter',
      center: [120, 75],
      radius: 115,
      from: -450,
      to: 550,
      priority: 84,
      phases: [
        { from: -450, to: -27, stage: 'urban', label: 'Triumphal Processional Street & Moneychangers', latinLabel: 'Sacra Via', summary: 'Sacred processional road from the Velia into the Forum Romanum lined with silversmiths, bankers (argentarii), and floral garland sellers.', dominantTrades: ['argentarius', 'aurifex', 'coronarius', 'unguentarius'], density: 0.78, propPolicy: 'guild_gold_bankers' },
        { from: -27, to: 550, stage: 'peak', label: 'Pearl Dealers, Goldsmiths & Imperial Bankers', latinLabel: 'Sacra Via & Margaritarii', summary: 'Luxury arcade of pearl merchants, goldsmiths (aurifices), gemstone engravers, flower-garland weavers, and perfume blenders flanking the Atrium Vestae.', dominantTrades: ['aurifex', 'argentarius', 'coronarius', 'unguentarius'], density: 0.86, propPolicy: 'guild_gold_bankers' },
      ],
    },
    {
      id: 'atlas-saepta-bazaar',
      name: 'Saepta Julia — Voting Precinct → Luxury Art, Silk & Gold Bazaar',
      latinName: 'Saepta Julia',
      category: 'market_forum',
      center: [-605, -566],
      radius: 155,
      from: -26,
      to: 600,
      priority: 86,
      phases: [
        { from: -26, to: 50, stage: 'urban', label: 'Marble Voting Enclosure of Agrippa', latinLabel: 'Saepta Julia (Ovile)', summary: 'Monumental marble portico begun by Julius Caesar and dedicated by Agrippa for citizen tribal elections and gladiatorial spectacles.', dominantTrades: ['argentarius', 'scriba', 'librarius'], density: 0.65, propPolicy: 'ceremonial_plaza' },
        { from: 50, to: 500, stage: 'peak', label: 'Luxury Art, Silver, Silk & Antiquities Gallery', latinLabel: 'Porticus Saeptorum', summary: 'Described vividly by Martial (Epigrams 9.59): Rome’s premier upscale shopping arcade for Corinthian bronzes, gold, silk drapers, eastern perfumes, and rare manuscripts.', dominantTrades: ['lintearius', 'aurifex', 'unguentarius', 'librarius', 'pictor'], density: 0.85, propPolicy: 'guild_perfume_silk' },
        { from: 500, to: 600, stage: 'contracted', label: 'Late Antique Portico Stalls', latinLabel: 'Saepta', summary: 'Surviving marble colonnade sheltering small neighborhood merchants as Campus Martius consolidates toward the Tiber.', dominantTrades: ['lanarius', 'holitor'], density: 0.45, propPolicy: 'market_general' },
      ],
    },
    {
      id: 'atlas-comitium-curia',
      name: 'Comitium, Curia & Clivus Argentarius — Senate, Notaries & Scribes',
      latinName: 'Comitium & Clivus Argentarius',
      category: 'ceremonial_forum',
      center: [-25, -52],
      radius: 82,
      from: -600,
      to: 1420,
      priority: 88,
      phases: [
        { from: -600, to: -45, stage: 'urban', label: 'Republican Popular Assembly & Rostra', latinLabel: 'Comitium', summary: 'Open political assembly space before the Curia Hostilia where citizens voted, heard orators, and read the Twelve Tables.', dominantTrades: ['scriba', 'argentarius', 'librarius'], density: 0.72, propPolicy: 'civic_archive_scribes' },
        { from: -45, to: 550, stage: 'peak', label: 'Imperial Senate Forecourt, Bankers & Legal Notaries', latinLabel: 'Area Curiae & Clivus Argentarius', summary: 'Paved civic promenade between the Curia Julia, Arch of Septimius Severus, and Forum of Caesar — frequented by legal notaries (scribae), bankers, booksellers, and imperial guards.', dominantTrades: ['scriba', 'argentarius', 'librarius', 'aurifex'], density: 0.84, propPolicy: 'civic_archive_scribes' },
        { from: 550, to: 1420, stage: 'medieval', label: 'Sant’Adriano Church Forecourt & Marble Salvage', latinLabel: 'Sant’Adriano al Foro', summary: 'Curia Julia consecrated as the church of Sant’Adriano (630 CE), surrounded by medieval notaries, vegetable stalls, and marble-cutters.', dominantTrades: ['scalpellino', 'notaio', 'ortolano'], density: 0.42, propPolicy: 'forum_approach' },
      ],
    },

    // =========================================================================
    // 3. MILITARY GARRISONS & GLADIATORIAL SCHOOLS (priority 86)
    // =========================================================================
    {
      id: 'atlas-castra-praetoria',
      name: 'Castra Praetoria — Praetorian Guard Fortress & Armory',
      latinName: 'Castra Praetoria',
      category: 'military_garrison',
      center: [1757, -1581],
      radius: 280,
      from: 23,
      to: 1420,
      priority: 88,
      phases: [
        { from: 23, to: 312, stage: 'peak', label: 'Praetorian Guard Camp & Armories', latinLabel: 'Castra Praetoria', summary: 'Walled military fortress built by Tiberius and Sejanus for 9,000 Praetorian Guards, ringed by weaponsmiths, horse-traders, sutlers, and supply wagons.', dominantTrades: ['faber', 'coriarius', 'caupona', 'pistrinum'], density: 0.85, propPolicy: 'military_castra' },
        { from: 312, to: 550, stage: 'urban', label: 'Urban Garrison & Aurelian Fortress Salient', latinLabel: 'Castra / Murus Aureliani', summary: 'Constantine disbanded the Praetorians after the Milvian Bridge (312 CE) and demolished the inner wall, retaining the outer fortress towers for urban watch cohorts.', dominantTrades: ['faber', 'caupona', 'pistrinum'], density: 0.55, propPolicy: 'military_castra' },
        { from: 550, to: 1420, stage: 'contracted', label: 'Castro Pretorio Walled Bastion & Pastures', latinLabel: 'Castro Pretorio', summary: 'Massive brick walls guarding the northeastern approaches while the interior reverts to grazing land and vine plots.', dominantTrades: ['vinarius'], density: 0.2, propPolicy: 'village_hamlet' },
      ],
    },
    {
      id: 'atlas-castra-peregrina',
      name: 'Castra Peregrina — Provincial Legionaries’ Barracks',
      latinName: 'Castra Peregrina (Mons Caelius)',
      category: 'military_garrison',
      center: [1033, 931],
      radius: 175,
      from: -27,
      to: 550,
      priority: 86,
      phases: [
        { from: -27, to: 550, stage: 'peak', label: 'Provincial Detachment & Frumentarii Camp', latinLabel: 'Castra Peregrina', summary: 'Headquarters on the Caelian Hill for provincial legionary officers, imperial couriers (frumentarii), weaponsmiths, and supply convoys.', dominantTrades: ['faber', 'coriarius', 'caupona'], density: 0.72, propPolicy: 'military_castra' },
      ],
    },
    {
      id: 'atlas-ludus-magnus-colosseum',
      name: 'Colosseum & Ludus Magnus — Amphitheatre Promenade & Armory',
      latinName: 'Amphitheatrum Flavium & Ludus Magnus',
      category: 'military_garrison',
      center: [665, 255],
      radius: 195,
      from: 80,
      to: 1420,
      priority: 84,
      phases: [
        { from: 80, to: 523, stage: 'peak', label: 'Flavian Games Promenade & Gladiator Barracks', latinLabel: 'Amphitheatrum & Ludus Magnus', summary: 'Travertine plaza ringed by bollards, souvenir oil-lamp sellers, snack vendors, imperial watchposts, and the great gladiator training school & armory.', dominantTrades: ['faber', 'thermopolium', 'figulus', 'medicus'], density: 0.85, propPolicy: 'forum_approach' },
        { from: 523, to: 1420, stage: 'medieval', label: 'Frangipani Citadel & Lime-Burners', latinLabel: 'Colosseo', summary: 'After the last beast hunts in 523 CE, the arcades shelter medieval houses, workshops, and fortified noble towers.', dominantTrades: ['marmorarius', 'fabbro', 'fornaio'], density: 0.45, propPolicy: 'residential_insula' },
      ],
    },

    // =========================================================================
    // 4. MEDIEVAL RE-NUCLEATION BORGHI (600 -> 1420 CE)
    // =========================================================================
    {
      id: 'atlas-medieval-abitato',
      name: 'The Abitato — Medieval River-Bend Town',
      latinName: 'Abitato (Campo Marzio)',
      category: 'village_pagus',
      center: [-825, -616],
      radius: 420,
      from: 600,
      to: 1420,
      priority: 65,
      phases: [
        { from: 600, to: 1100, stage: 'contracted', label: 'Early Medieval River-Bend Village Cluster', latinLabel: 'Campus Martius Medievalis', summary: 'After the aqueduct cuts of 537 CE, Rome’s surviving population clusters tightly into the low Tiber bend where river water and wells remain accessible.', dominantTrades: ['fornaio', 'pescivendolo', 'osteria', 'fabbro'], density: 0.55, propPolicy: 'residential_insula' },
        { from: 1100, to: 1420, stage: 'medieval', label: 'Communal Abitato Guild Streets', latinLabel: 'Rioni Ponte, Parione & Sant’Eustachio', summary: 'Re-growing medieval Rome of bankers (Via dei Banchi), tailors, cobblers, bakers, and tower-houses weaving through ancient marble ruins.', dominantTrades: ['cambiavalute', 'fornaio', 'calzolaio', 'tessitore', 'speziale'], density: 0.72, propPolicy: 'market_general' },
      ],
    },
    {
      id: 'atlas-medieval-borgo',
      name: 'Borgo Leonino — Vatican Pilgrim Town',
      latinName: 'Civitas Leonina (Borgo)',
      category: 'village_pagus',
      center: [-2051, -1083],
      radius: 340,
      from: 700,
      to: 1420,
      mergedFrom: ['Scholae of Foreign Pilgrims (Saxon, Frankish, Lombard)'],
      priority: 72,
      phases: [
        { from: 700, to: 852, stage: 'village', label: 'Pilgrim Scholae Hamlets Around St. Peter’s', latinLabel: 'Scholae Peregrinorum', summary: 'Independent national pilgrim settlements (Saxon Burg, Frankish, Frisian, Lombard scholae) growing outside the walls around Old St. Peter’s.', dominantTrades: ['osteria', 'fornaio', 'speziale'], density: 0.45, propPolicy: 'village_hamlet' },
        { from: 852, to: 1420, stage: 'medieval', label: 'Walled Leonine City (Borgo)', latinLabel: 'Civitas Leonina', summary: 'Fortified by Pope Leo IV after the 846 Saracen raid: dense pilgrim inns, relic-sellers, parchment copyists, and bakers lining the approach to St. Peter’s.', dominantTrades: ['osteria', 'fornaio', 'speziale', 'notaio', 'cambiavalute'], density: 0.68, propPolicy: 'market_general' },
      ],
    },

    // =========================================================================
    // 5. FULL 14-REGIONES ARCHAEOLOGICAL COVERAGE (Capitoline Village, Tiber Island,
    //    Navalia, Porticus Minucia, Imperial Fora & Trajan's Markets, Salinae,
    //    Circus Maximus Arcades, Macellum Magnum, Macellum Liviae, Viminal,
    //    Campus Agrippae/Navona, Horologium North, Lateran, Ager Vaticanus,
    //    Caracalla Baths, Porta Tiburtina Aqueducts, Portico of Pompey & Ripa)
    // =========================================================================
    {
      id: 'atlas-village-capitolium',
      name: 'Saturnia & Capitolium Village → Temple of Jupiter, Tabularium & Roman Mint',
      latinName: 'Mons Capitolinus & Arx (Juno Moneta)',
      category: 'village_pagus',
      center: [-240, -49],
      radius: 155,
      from: -1000,
      to: 1420,
      mergedFrom: ['Saturnia Iron Age Citadel', 'Arx Sabine Ridge Settlement'],
      priority: 74,
      phases: [
        { from: -1000, to: -625, stage: 'village', label: 'Saturnia & Arx Hilltop Citadel Village', latinLabel: 'Saturnia & Arx', summary: 'Independent Iron Age stronghold crowning the steep cliffs of the Capitoline above the Tiber ford before its union with the Palatine Latins.', dominantTrades: ['faber', 'figulus'], density: 0.24, propPolicy: 'village_hamlet' },
        { from: -625, to: -27, stage: 'urban', label: 'Republican Sacred Citadel, Asylum & Mint', latinLabel: 'Capitolium & Moneta', summary: 'Crowned by the Temple of Jupiter Optimus Maximus (509 BCE), the state mint of Juno Moneta on the Arx, and Sulla’s Tabularium state archive.', dominantTrades: ['scriba', 'argentarius', 'aurifex', 'coronarius'], density: 0.65, propPolicy: 'civic_archive_scribes' },
        { from: -27, to: 550, stage: 'peak', label: 'Imperial Capitolium, State Archive & Clivus Capitolinus', latinLabel: 'Capitolium & Tabularium', summary: 'Sacred terminus of every Roman triumph: notaries, state clerks, votive garland-sellers, and goldsmiths lining the paved ascent from the Forum.', dominantTrades: ['scriba', 'aurifex', 'coronarius', 'argentarius'], density: 0.72, propPolicy: 'civic_archive_scribes' },
        { from: 550, to: 1420, stage: 'medieval', label: 'Campidoglio Commune & Senatorial Palace', latinLabel: 'Palazzo Senatorio & Mercato', summary: 'Seat of the restored medieval Roman Commune (1143 CE) with communal notaries, market scales, and bell-tower above the Forum ruins.', dominantTrades: ['notaio', 'cambiavalute', 'orefice', 'ortolano'], density: 0.58, propPolicy: 'civic_archive_scribes' },
      ],
    },
    {
      id: 'atlas-tiber-island',
      name: 'Insula Tiberina — Sanctuary of Aesculapius, Physicians & River Ferries',
      latinName: 'Insula Tiberina',
      category: 'guild_quarter',
      center: [-635, 242],
      radius: 115,
      from: -293,
      to: 1420,
      priority: 86,
      phases: [
        { from: -293, to: 550, stage: 'peak', label: 'Sanctuary of Aesculapius & Healing Island', latinLabel: 'Insula Aesculapii', summary: 'Stone-prowed healing island sacred to Aesculapius (293 BCE): physicians, herbal apothecaries, anatomical terracotta-votive potters, and Tiber ferrymen between Pons Fabricius and Pons Cestius.', dominantTrades: ['medicus', 'coronarius', 'figulus', 'navicularius'], density: 0.72, propPolicy: 'guild_baths_physicians' },
        { from: 550, to: 1420, stage: 'medieval', label: 'San Bartolomeo Hospital & Pierleoni Bridge Tower', latinLabel: 'Isola di San Bartolomeo', summary: 'Continuous hospital sanctuary, herbal apothecaries, river millers, and fortified bridgehead towers guarding the crossing to Trastevere.', dominantTrades: ['speziale', 'barcaiolo', 'pescivendolo', 'fornaio'], density: 0.62, propPolicy: 'guild_baths_physicians' },
      ],
    },
    {
      id: 'atlas-navalia-campus-west',
      name: 'Navalia & Trigarium — Tiber Shipyards, Boatbuilders & Rope-Makers',
      latinName: 'Navalia & Campus Martius Occidentalis',
      category: 'port_emporium',
      center: [-1145, -960],
      radius: 265,
      from: -350,
      to: 1420,
      priority: 82,
      phases: [
        { from: -350, to: -27, stage: 'urban', label: 'Republican Naval Ship-Sheds (Navalia)', latinLabel: 'Navalia', summary: 'Roofed riverside ship-sheds housing Roman warships and Tiber barges alongside shipwrights, pitch-boilers, hemp rope-makers (restiones), and timber yards.', dominantTrades: ['navicularius', 'lignarius', 'faber', 'carpentarius'], density: 0.56, propPolicy: 'guild_shipyard_navalia' },
        { from: -27, to: 650, stage: 'peak', label: 'Trigarium Stables, River Yards & West Campus Insulae', latinLabel: 'Trigarium & Navalia', summary: 'Imperial chariot-training grounds and faction stables beside river barge-builders, rope-makers, marble landings, and dense west-Campus tenements.', dominantTrades: ['navicularius', 'carpentarius', 'lignarius', 'marmorarius', 'caupona'], density: 0.76, propPolicy: 'guild_shipyard_navalia' },
        { from: 650, to: 1420, stage: 'medieval', label: 'Ponte & Via dei Coronari Pilgrim Bridgehead', latinLabel: 'Rione Ponte', summary: 'Busy medieval bridgehead leading to Ponte Sant’Angelo filled with papal bankers, goldsmiths, rope-makers, boatmen, and pilgrim inns.', dominantTrades: ['cambiavalute', 'orefice', 'barcaiolo', 'osteria'], density: 0.74, propPolicy: 'guild_gold_bankers' },
      ],
    },
    {
      id: 'atlas-porticus-minucia-balbi',
      name: 'Porticus Minucia, Circus Flaminius & Crypta Balbi — Grain Dole & Bronzesmiths',
      latinName: 'Porticus Minucia Frumentaria & Circus Flaminius',
      category: 'guild_quarter',
      center: [-595, -145],
      radius: 175,
      from: -221,
      to: 1420,
      priority: 85,
      phases: [
        { from: -221, to: -23, stage: 'urban', label: 'Circus Flaminius Plebeian Assembly & Market', latinLabel: 'Circus Flaminius', summary: 'Open triumphal staging ground and plebeian market ring south of the Campus Martius, surrounded by temples and bronze-founders.', dominantTrades: ['aerarius', 'horrearius', 'holitor', 'pistrinum'], density: 0.7, propPolicy: 'guild_bronze_crafts' },
        { from: -23, to: 550, stage: 'peak', label: 'Free Grain Dole Hall & Crypta Balbi Artisans', latinLabel: 'Porticus Minucia & Crypta Balbi', summary: 'State grain-dole hall (45 ticketed ostia manned by mensores measurers), flanked by Portico of Octavia libraries and Crypta Balbi bronzesmiths, glass-workers, and bone-carvers.', dominantTrades: ['horrearius', 'aerarius', 'vitrarius', 'scriba', 'librarius'], density: 0.88, propPolicy: 'guild_bronze_crafts' },
        { from: 550, to: 1420, stage: 'medieval', label: 'Calcarario Lime-Kilns & Portico of Octavia Fish Market', latinLabel: 'Calcarario & Pescheria', summary: 'Archaeologically excavated medieval workshops inside Crypta Balbi: lime-burners (calcararii) firing ancient marble, bronze-founders, and the famous Sant’Angelo fish market.', dominantTrades: ['scalpellino', 'bronzista', 'pescivendolo', 'vetraio'], density: 0.68, propPolicy: 'guild_bronze_crafts' },
      ],
    },
    {
      id: 'atlas-trajan-markets-fora',
      name: 'Imperial Fora & Trajan’s Markets (Via Biberatica) — Spices, Silk & Law Courts',
      latinName: 'Fora Imperialia & Mercatus Traiani',
      category: 'market_forum',
      center: [60, -255],
      radius: 155,
      from: -46,
      to: 1420,
      priority: 87,
      phases: [
        { from: -46, to: 110, stage: 'urban', label: 'Forums of Caesar & Augustus — Courts & Scribes', latinLabel: 'Forum Iulium & Forum Augustum', summary: 'Marble law courts, public notaries, silver-bankers, and state treasury offices framing the northern flank of the Capitoline.', dominantTrades: ['scriba', 'argentarius', 'aurifex', 'librarius'], density: 0.78, propPolicy: 'civic_archive_scribes' },
        { from: 110, to: 550, stage: 'peak', label: 'Trajan’s Markets, Via Biberatica & Basilica Ulpia', latinLabel: 'Mercatus Traiani & Via Biberatica', summary: 'Six-storey brick commercial and administrative complex: spice & pepper vaults (horrea piperataria), silk drapers, wine & oil procurators, imperial archivists, and Greek/Latin libraries.', dominantTrades: ['unguentarius', 'lintearius', 'scriba', 'aurifex', 'vinarius'], density: 0.92, propPolicy: 'guild_perfume_silk' },
        { from: 550, to: 1420, stage: 'medieval', label: 'Torre delle Milizie Fortress & Pantani Gardens', latinLabel: 'Torre delle Milizie & Biberatica', summary: 'Fortified medieval baronial towers overlooking marshy forum gardens, monastic workshops, and marble stonecutters.', dominantTrades: ['scalpellino', 'notaio', 'fabbro'], density: 0.42, propPolicy: 'residential_insula' },
      ],
    },
    {
      id: 'atlas-salinae-porta-trigemina',
      name: 'Salinae, Forum Vinarium & Forum Pistorium — Salt, Garum & Flour Wharves',
      latinName: 'Salinae & Porta Trigemina',
      category: 'port_emporium',
      center: [-535, 675],
      radius: 175,
      from: -500,
      to: 650,
      priority: 84,
      phases: [
        { from: -500, to: -193, stage: 'merging', label: 'Ancient Salt Warehouses (Salinae) & River Gate', latinLabel: 'Salinae ad Portam Trigeminam', summary: 'Rome’s oldest riverfront salt depots storing Ostian sea-salt hauled up the Tiber for the Via Salaria trade.', dominantTrades: ['salinator', 'navicularius', 'piscarius'], density: 0.56, propPolicy: 'guild_grain_salt' },
        { from: -193, to: 650, stage: 'peak', label: 'Salt, Garum, Wine & Wholesale Bakers’ Wharves', latinLabel: 'Salinae, Forum Vinarium & Forum Pistorium', summary: 'Busy riverside transition between Forum Boarium and Emporium: salt warehouses (Salinae), garum fish-sauce amphora depots, wholesale wine landings (Forum Vinarium), and grain-flour yards (Forum Pistorium).', dominantTrades: ['salinator', 'horrearius', 'vinarius', 'pistrinum', 'navicularius'], density: 0.86, propPolicy: 'guild_grain_salt' },
      ],
    },
    {
      id: 'atlas-circus-maximus-arcades',
      name: 'Vallis Murcia & Circus Maximus Arcades — Harness-Makers, Wheelwrights & Cookshops',
      latinName: 'Circus Maximus & Vallis Murcia',
      category: 'guild_quarter',
      center: [123, 821],
      radius: 225,
      from: -329,
      to: 1100,
      priority: 82,
      phases: [
        { from: -329, to: 550, stage: 'peak', label: 'Circus Maximus Vaulted Arcades & Faction Stables', latinLabel: 'Tabernae Circi Maximi', summary: 'Over 150,000 spectators fed and outfitted by ground-floor vaulted arcades packed with wheelwrights, chariot harness-makers (lorarii), hot-food cookshops, wine bars, and moneychangers.', dominantTrades: ['carpentarius', 'thermopolium', 'caupona', 'coriarius', 'argentarius'], density: 0.84, propPolicy: 'guild_wagons_gates' },
        { from: 550, to: 1100, stage: 'contracted', label: 'Vallis Murcia Gardens & Mill Stream', latinLabel: 'Cerchi / Vallis Murcia', summary: 'After Totila’s final games (549 CE), the Marrana stream powers medieval water-mills amidst market gardens inside the track.', dominantTrades: ['ortolano', 'fornaio', 'carpentiere'], density: 0.28, propPolicy: 'village_hamlet' },
      ],
    },
    {
      id: 'atlas-macellum-magnum-caelian',
      name: 'Mons Caelius & Macellum Magnum — Nero’s Provision Market, Domus & Mosaicists',
      latinName: 'Mons Caelius & Macellum Magnum',
      category: 'market_forum',
      center: [1020, 620],
      radius: 245,
      from: -625,
      to: 1420,
      mergedFrom: ['Caelius Querquetulanus Oak-Hill Village'],
      priority: 78,
      phases: [
        { from: -625, to: -27, stage: 'merging', label: 'Querquetulanus Oak-Hill Village → Republican Hill', latinLabel: 'Mons Querquetulanus (Caelius)', summary: 'Early Septimontium hill settlement named for its sacred oak woods before merging into the Servian city.', dominantTrades: ['lignarius', 'figulus', 'pistrinum'], density: 0.42, propPolicy: 'village_hamlet' },
        { from: -27, to: 550, stage: 'peak', label: 'Macellum Magnum Market, Clivus Scauri & Noble Domus', latinLabel: 'Regio II Caelimontium', summary: 'Anchored by Nero’s monumental circular Macellum Magnum (delicacies, fish, butchered meat), aristocratic domus decorated by fresco painters and mosaicists, and Clivus Scauri apothecaries.', dominantTrades: ['lanius', 'piscarius', 'pictor', 'medicus', 'coronarius'], density: 0.78, propPolicy: 'market_meat_oil' },
        { from: 550, to: 1420, stage: 'contracted', label: 'Santo Stefano Rotondo & Caelian Monasteries', latinLabel: 'Celio', summary: 'Quiet monastic hill of pilgrimage basilicas (Santi Giovanni e Paolo, Santo Stefano Rotondo), herb gardens, and icon painters.', dominantTrades: ['speziale', 'pittore', 'ortolano'], density: 0.26, propPolicy: 'village_hamlet' },
      ],
    },
    {
      id: 'atlas-macellum-liviae-esquilina',
      name: 'Macellum Liviae & Porta Esquilina — Provision Market & Gate Wagon Yards',
      latinName: 'Macellum Liviae & Forum Esquilinum',
      category: 'market_forum',
      center: [1419, -593],
      radius: 215,
      from: -200,
      to: 1000,
      priority: 84,
      phases: [
        { from: -200, to: -7, stage: 'urban', label: 'Forum Esquilinum & Gate Staging Yard', latinLabel: 'Forum Esquilinum', summary: 'Suburban produce market and cart-park outside Porta Esquilina where daytime wagons unloaded before entering the narrow inner streets.', dominantTrades: ['carpentarius', 'holitor', 'caupona', 'faber'], density: 0.64, propPolicy: 'guild_wagons_gates' },
        { from: -7, to: 550, stage: 'peak', label: 'Macellum of Livia — Northeastern Provision Court', latinLabel: 'Macellum Liviae', summary: 'Colonaded imperial provision market built by Augustus and Livia (7 BCE): meat, poultry, fish, country vegetables, wheelwrights, and coaching inns serving the Via Tiburtina and Via Praenestina.', dominantTrades: ['lanius', 'holitor', 'carpentarius', 'pistrinum', 'caupona'], density: 0.84, propPolicy: 'market_produce' },
        { from: 550, to: 1000, stage: 'contracted', label: 'San Vito & Santa Maria Maggiore Pilgrim Precinct', latinLabel: 'Macellum / Esquilino', summary: 'Small parish provision tables and pilgrim hospices surviving beside the Arch of Gallienus.', dominantTrades: ['ortolano', 'fornaio', 'osteria'], density: 0.34, propPolicy: 'village_hamlet' },
      ],
    },
    {
      id: 'atlas-viminal-diocletian',
      name: 'Collis Viminalis & Baths of Diocletian — Fullers, Dyers & Bath Perfumers',
      latinName: 'Collis Viminalis & Vicus Patricius',
      category: 'guild_quarter',
      center: [1065, -985],
      radius: 265,
      from: -550,
      to: 1420,
      mergedFrom: ['Viminal Willow-Ridge Hamlet'],
      priority: 76,
      phases: [
        { from: -550, to: -370, stage: 'village', label: 'Viminal Willow-Ridge Settlement', latinLabel: 'Collis Viminalis', summary: 'Early osier-willow ridge settlement bridging the Quirinal and Esquiline before inclusion within the Servian Wall.', dominantTrades: ['lanarius', 'figulus'], density: 0.3, propPolicy: 'village_hamlet' },
        { from: -370, to: 306, stage: 'urban', label: 'Vicus Patricius Fullers & Wool Dyers', latinLabel: 'Vicus Patricius (Regio VI)', summary: 'Busy middle-class valley packed with fulleries (fullonicae), purple & madder dyeworks (tinctores), cloth drapers, and bakeries.', dominantTrades: ['tinctor', 'fullonica', 'lintearius', 'pistrinum'], density: 0.78, propPolicy: 'guild_dyers_textiles' },
        { from: 306, to: 550, stage: 'peak', label: 'Baths of Diocletian Precinct — Perfumers & Plumbers', latinLabel: 'Thermae Diocletiani & Vicus Patricius', summary: 'Massive 3,000-bather imperial thermae surrounded by bath-oil perfumers, physicians, lead-pipe plumbers (plumbarii), cloth dyers, and bustling snack bars.', dominantTrades: ['unguentarius', 'tinctor', 'plumbarius', 'medicus', 'thermopolium'], density: 0.86, propPolicy: 'guild_baths_physicians' },
        { from: 550, to: 1420, stage: 'contracted', label: 'Viminal Orchards & Ruined Bath Vaults', latinLabel: 'Viminale', summary: 'After the aqueduct cuts of 537 CE, the gigantic brick vaults shelter sparse gardens, shepherds, and stone-salvagers.', dominantTrades: ['scalpellino', 'ortolano'], density: 0.22, propPolicy: 'village_hamlet' },
      ],
    },
    {
      id: 'atlas-campus-agrippae-stadium',
      name: 'Baths of Nero & Stadium of Domitian — Athletes, Booksellers & Piazza Navona',
      latinName: 'Stadium Domitiani & Thermae Neronianae',
      category: 'guild_quarter',
      center: [-890, -760],
      radius: 195,
      from: -27,
      to: 1420,
      priority: 82,
      phases: [
        { from: -27, to: 550, stage: 'peak', label: 'Greek Athletics, Bath Perfumers & Arcade Shops', latinLabel: 'Stadium Domitiani & Thermae Alexandrinae', summary: 'Rome’s permanent stone Greek athletic stadium and imperial baths: perfumed athletic-oil dealers, physicians, bronzesmith strigil-makers, booksellers, and vaulted arcade cookshops.', dominantTrades: ['unguentarius', 'medicus', 'aerarius', 'thermopolium', 'librarius'], density: 0.86, propPolicy: 'guild_baths_physicians' },
        { from: 550, to: 1420, stage: 'medieval', label: 'Campus Agonis (Piazza Navona) — Medieval Market & Artisans', latinLabel: 'Campus Agonis (Parione)', summary: 'Houses built directly over the curved stadium seating surround an open jousting and produce piazza lined with tailors, cobblers, scribes, and apothecaries.', dominantTrades: ['drappiere', 'speziale', 'notaio', 'ortolano', 'calzolaio'], density: 0.78, propPolicy: 'market_general' },
      ],
    },
    {
      id: 'atlas-campus-north-horologium',
      name: 'Campus North & Horologium Augusti — Marble Ateliers & Via Flaminia',
      latinName: 'Campus Martius Septentrionalis & Horologium',
      category: 'guild_quarter',
      center: [-510, -1180],
      radius: 215,
      from: -27,
      to: 700,
      priority: 76,
      phases: [
        { from: -27, to: 700, stage: 'peak', label: 'Augustan Monumental Precinct & Sculptors’ Workshops', latinLabel: 'Campus North & Via Flaminia', summary: 'Monumental approach south of the Mausoleum park: marble sculptors & mosaic ateliers finishing Campus Martius temples, garland sellers for the Ara Pacis, and Via Flaminia travelers’ inns.', dominantTrades: ['marmorarius', 'pictor', 'coronarius', 'caupona', 'pistrinum'], density: 0.74, propPolicy: 'forum_approach' },
      ],
    },
    {
      id: 'atlas-lateran-quarter',
      name: 'Lateran Quarter — Imperial Cavalry Barracks → Papal Basilica & Borgo',
      latinName: 'Lateranum & Castra Nova Equitum Singularium',
      category: 'military_garrison',
      center: [1690, 520],
      radius: 280,
      from: 50,
      to: 1420,
      priority: 82,
      phases: [
        { from: 50, to: 312, stage: 'peak', label: 'Castra Nova — Imperial Horse-Guard Barracks', latinLabel: 'Castra Equitum Singularium', summary: 'Barracks and stables of the Emperor’s elite imperial cavalry bodyguard beside the Domus Laterani, surrounded by saddle/harness-makers, farriers, and military smiths.', dominantTrades: ['faber', 'carpentarius', 'coriarius', 'caupona'], density: 0.74, propPolicy: 'military_castra' },
        { from: 312, to: 600, stage: 'urban', label: 'Constantinian Cathedral & Papal Patriarchium', latinLabel: 'Basilica Constantiniana (Lateranum)', summary: 'Constantine razed Maxentius’s horse-guard barracks in 312 CE to raise Rome’s cathedral (St. John Lateran), drawing ecclesiastical scribes, mosaicists, and goldsmiths.', dominantTrades: ['pictor', 'aurifex', 'scriba', 'marmorarius'], density: 0.68, propPolicy: 'ceremonial_plaza' },
        { from: 600, to: 1420, stage: 'medieval', label: 'Papal Lateran Borgo — Scribes, Bell-Founders & Inns', latinLabel: 'Borgo Lateranense', summary: 'Seat of the medieval Papacy until Avignon (1309): chancery notaries, liturgical goldsmiths, bronze bell-founders, painters, and pilgrim hostels.', dominantTrades: ['notaio', 'orefice', 'bronzista', 'pittore', 'osteria'], density: 0.56, propPolicy: 'civic_archive_scribes' },
      ],
    },
    {
      id: 'atlas-ager-vaticanus',
      name: 'Ager Vaticanus & Figlinae Vaticanae — Clay-Pits, Circus of Nero & Old St. Peter’s',
      latinName: 'Ager Vaticanus & Figlinae Vaticanae',
      category: 'guild_quarter',
      center: [-2250, -1040],
      radius: 310,
      from: -250,
      to: 700,
      priority: 74,
      phases: [
        { from: -250, to: 40, stage: 'village', label: 'Vatican Clay-Pits & Brick-Kilns (Figlinae Vaticanae)', latinLabel: 'Figlinae Vaticanae', summary: 'Alluvial clay banks west of the Tiber worked by brickmakers, amphora potters, and market gardeners.', dominantTrades: ['figulus', 'plumbarius', 'holitor'], density: 0.35, propPolicy: 'guild_potters_mills' },
        { from: 40, to: 320, stage: 'urban', label: 'Circus of Gaius & Nero, Necropolis & Imperial Gardens', latinLabel: 'Circus Vaticanus & Via Cornelia', summary: 'Imperial gardens and racetrack bordered by brick tomb-streets (Vatican Necropolis), stonecutters, and potters along the Via Cornelia.', dominantTrades: ['marmorarius', 'figulus', 'coronarius', 'caupona'], density: 0.5, propPolicy: 'guild_potters_mills' },
        { from: 320, to: 700, stage: 'peak', label: 'Old St. Peter’s Basilica & Early Pilgrim Precinct', latinLabel: 'Basilica Sancti Petri in Vaticano', summary: 'Constantine’s monumental pilgrimage basilica draws mosaicists, lamp-makers, scribes, and the earliest pilgrim hostels that soon coalesce into the Borgo.', dominantTrades: ['pictor', 'figulus', 'scriba', 'caupona'], density: 0.58, propPolicy: 'ceremonial_plaza' },
      ],
    },
    {
      id: 'atlas-caracalla-piscina-publica',
      name: 'Lesser Aventine & Baths of Caracalla — Piscina Publica, Perfumers & Mosaicists',
      latinName: 'Regio XII Piscina Publica & Thermae Antoninianae',
      category: 'guild_quarter',
      center: [465, 1380],
      radius: 265,
      from: -312,
      to: 650,
      priority: 76,
      phases: [
        { from: -312, to: 216, stage: 'urban', label: 'Piscina Publica Swimming Basin & Noble Villas', latinLabel: 'Piscina Publica (Regio XII)', summary: 'Southern hillside named for its Republican open-air swimming reservoir, dotted with suburban gardens, weavers, and villa estates.', dominantTrades: ['medicus', 'lanarius', 'holitor', 'pistrinum'], density: 0.56, propPolicy: 'residential_elite' },
        { from: 216, to: 650, stage: 'peak', label: 'Baths of Caracalla Promenade — Perfumers, Plumbers & Mosaicists', latinLabel: 'Thermae Antoninianae', summary: 'Splendid Severan bath complex fed by the Aqua Antoniniana: ringed by bath-oil perfumers, physicians, mosaic ateliers, lead-pipe engineers, and Via Nova colonnade shops.', dominantTrades: ['unguentarius', 'medicus', 'pictor', 'plumbarius', 'thermopolium'], density: 0.82, propPolicy: 'guild_baths_physicians' },
      ],
    },
    {
      id: 'atlas-castra-east-aqueducts',
      name: 'Porta Tiburtina & Aqueduct Junction — Lead-Pipe Makers, Wheelwrights & Muleteers',
      latinName: 'Ad Spem Veterem & Porta Tiburtina',
      category: 'guild_quarter',
      center: [1390, -1160],
      radius: 255,
      from: -144,
      to: 650,
      priority: 76,
      phases: [
        { from: -144, to: 650, stage: 'peak', label: 'Aqueduct Distribution Basin, Plumbers & Gate Wagon Yards', latinLabel: 'Castellum Aquarum & Via Tiburtina', summary: 'Convergence of the Aqua Marcia, Tepula, and Julia near the eastern gates: hydraulic lead-pipe foundries (plumbarii), stone-masons, wheelwrights, blacksmiths, and muleteers’ inns.', dominantTrades: ['plumbarius', 'carpentarius', 'faber', 'marmorarius', 'caupona'], density: 0.72, propPolicy: 'guild_wagons_gates' },
      ],
    },
    {
      id: 'atlas-pompey-theatre-campus-south',
      name: 'Theatre & Portico of Pompey — Curtain-Weavers, Silk Drapers & Garden Colonnade',
      latinName: 'Theatrum & Porticus Pompeii',
      category: 'guild_quarter',
      center: [-905, -317],
      radius: 180,
      from: -55,
      to: 1420,
      priority: 82,
      phases: [
        { from: -55, to: 550, stage: 'peak', label: 'Pompey’s Shaded Garden Colonnade & Theatre Artisans', latinLabel: 'Porticus Pompeii & Hecatostylum', summary: 'Rome’s first permanent stone theatre and plane-tree sculpture garden: vela awning & silk drapers, purple dyers, garland weavers, perfumers, and theatre-crowd taverns.', dominantTrades: ['lintearius', 'tinctor', 'coronarius', 'unguentarius', 'thermopolium'], density: 0.86, propPolicy: 'guild_dyers_textiles' },
        { from: 550, to: 1420, stage: 'medieval', label: 'Campo de’ Fiori & Via dei Giubbonari Tailors', latinLabel: 'Campo de’ Fiori & Giubbonari', summary: 'Medieval horse-and-flower meadow beside the ruined cavea of Pompey’s Theatre, flanked by tailors, doublets-makers (giubbonari), weavers, and inns.', dominantTrades: ['drappiere', 'tessitore', 'tintore', 'osteria'], density: 0.74, propPolicy: 'guild_dyers_textiles' },
      ],
    },
    {
      id: 'atlas-medieval-ripa-trastevere',
      name: 'Ripa & Sant’Angelo — Medieval River Quays, Fish Market & Textile Quarter',
      latinName: 'Ripa & Rione Sant’Angelo',
      category: 'port_emporium',
      center: [-480, 140],
      radius: 175,
      from: 600,
      to: 1420,
      priority: 84,
      phases: [
        { from: 600, to: 1420, stage: 'medieval', label: 'Medieval River Quays, Fishmongers & Silk Weavers', latinLabel: 'Ripa & Pescheria di Sant’Angelo', summary: 'Vibrant medieval riverfront below the Capitoline and Portico of Octavia: Rome’s principal fish market, Tiber boatmen, silk weavers, tailors, and salted-provision shops.', dominantTrades: ['pescivendolo', 'barcaiolo', 'drappiere', 'salumaio', 'osteria'], density: 0.72, propPolicy: 'market_fish' },
      ],
    },
    // =========================================================================
    // 5. IMPERIAL INTRA-MURAL SUBURBAN VILLA & GARDEN BELT (Continentia Aedificia)
    // =========================================================================
    {
      id: 'atlas-suburb-pincian',
      name: 'Pincian & Salarian Villa Belt',
      latinName: 'Collis Hortorum & Via Salaria',
      category: 'district',
      center: [320, -1720],
      radius: 520,
      from: 23,
      to: 550,
      priority: 48,
      phases: [
        { from: 23, to: 550, stage: 'peak', label: 'Pincian Terraced Villas & Cypress Slopes', latinLabel: 'Collis Hortorum Intra Muros', summary: 'Leafy aristocratic suburban belt of terraced peristyle villas, walled garden orchards, and olive groves linking the Quirinal, Horti Luculliani, and Horti Sallustiani to the northern Aurelian Wall.', dominantTrades: ['medicus', 'unguentarius', 'holitor', 'vinarius'], density: 0.38, propPolicy: 'residential_elite' },
      ],
    },
    {
      id: 'atlas-suburb-esquiline',
      name: 'Esquiline & Praenestine Estate Terraces',
      latinName: 'Suburbium Esquilinum & Via Praenestina',
      category: 'district',
      center: [1680, 120],
      radius: 620,
      from: 23,
      to: 550,
      priority: 48,
      phases: [
        { from: 23, to: 550, stage: 'peak', label: 'Eastern Suburban Villa & Orchard Estates', latinLabel: 'Suburbium Esquilinum', summary: 'Spacious aristocratic villae suburbanae, aqueduct-fed garden cisterns, cypress lanes, and market orchards between the Horti Maecenatis, Horti Lamiani, and Porta Praenestina inside the Aurelian Wall.', dominantTrades: ['holitor', 'vinarius', 'marmorarius', 'pistrinum'], density: 0.38, propPolicy: 'residential_elite' },
      ],
    },
    {
      id: 'atlas-suburb-caelian-lateran',
      name: 'Caelian & Lateran Villa Slopes',
      latinName: 'Mons Caelius & Sessorium',
      category: 'district',
      center: [1320, 960],
      radius: 560,
      from: 23,
      to: 550,
      priority: 48,
      phases: [
        { from: 23, to: 550, stage: 'peak', label: 'Sessorian & Lateran Noble Villa Belt', latinLabel: 'Sessorium & Via Asinaria', summary: 'Sunlit noble residential compounds, imperial Sessorian garden estates, vineyards, and aqueduct nymphaea stretching across the southeastern hills up to Porta Asinaria and Porta Metronia.', dominantTrades: ['vinarius', 'holitor', 'pictor', 'medicus'], density: 0.38, propPolicy: 'residential_elite' },
      ],
    },
    {
      id: 'atlas-suburb-aventine-ostia',
      name: 'Aventine & Ostian Suburban Gardens',
      latinName: 'Suburbium Ostiense & Piscina Publica',
      category: 'district',
      center: [180, 1620],
      radius: 580,
      from: 23,
      to: 550,
      priority: 48,
      phases: [
        { from: 23, to: 550, stage: 'peak', label: 'Southern Suburban Villas & Via Appia Gardens', latinLabel: 'Suburbium Ostiense', summary: 'Terraced suburban domus, olive-and-fig orchards, and shaded gravel lanes framing the Baths of Caracalla, Via Appia, and Via Ostiensis up to the southern Aurelian Wall.', dominantTrades: ['holitor', 'vinarius', 'olearius', 'caupona'], density: 0.38, propPolicy: 'residential_elite' },
      ],
    },
    {
      id: 'atlas-suburb-janiculum',
      name: 'Janiculum Hillside Villas & Vineyards',
      latinName: 'Mons Janiculus Intra Muros',
      category: 'district',
      center: [-1540, 560],
      radius: 480,
      from: 23,
      to: 550,
      priority: 48,
      phases: [
        { from: 23, to: 550, stage: 'peak', label: 'Janiculum Terraced Villas & Mill Orchards', latinLabel: 'Janiculum Intra Muros', summary: 'Breezy terraced villas, fig orchards, and hillside vineyards climbing above Trastevere along the Aqua Traiana toward Porta Aurelia inside the Aurelian Wall.', dominantTrades: ['vinarius', 'holitor', 'figulus', 'pistrinum'], density: 0.38, propPolicy: 'residential_elite' },
      ],
    },
  ]
}

const STREET_DESIGNATIONS: { match: RegExp; latin: string; trades: string[]; summary: string }[] = [
  { match: /sacra/i, latin: 'Sacra Via', trades: ['aurifex', 'argentarius', 'coronarius', 'unguentarius'], summary: 'Triumphal processional artery of goldsmiths, pearl-dealers, bankers, and floral garland sellers.' },
  { match: /argilet/i, latin: 'Argiletum', trades: ['librarius', 'sutor', 'scriba', 'tonsor'], summary: 'Famed commercial lane of Roman booksellers, papyrus copyists, and shoemakers linking Forum and Subura.' },
  { match: /tusc/i, latin: 'Vicus Tuscus (Vicus Turarius)', trades: ['lintearius', 'unguentarius', 'tinctor', 'coronarius'], summary: 'Luxury street of silk drapers, purple dyers, eastern spice dealers, and frankincense blenders.' },
  { match: /iugari|jugari/i, latin: 'Vicus Jugarius', trades: ['coriarius', 'carpentarius', 'sutor', 'holitor'], summary: 'Freight and yoke/harness-makers’ street skirting the south cliff of the Capitoline from Forum Holitorium to the Forum.' },
  { match: /biberatic/i, latin: 'Via Biberatica', trades: ['unguentarius', 'lintearius', 'vinarius', 'scriba'], summary: 'Vaulted brick market thoroughfare through Trajan’s Markets selling spices, pepper, wine, and fine cloth.' },
  { match: /suburan/i, latin: 'Clivus Suburanus', trades: ['pistrinum', 'faber', 'fullonica', 'thermopolium'], summary: 'Main commercial spine climbing out of Subura past bakeries, ironmongers, fulleries, and hot-food bars.' },
  { match: /patrici/i, latin: 'Vicus Patricius', trades: ['tinctor', 'fullonica', 'lintearius', 'pistrinum'], summary: 'Busy Viminal valley street of wool dyers, cloth fullers, textile drapers, and neighborhood bakeries.' },
  { match: /longus/i, latin: 'Vicus Longus', trades: ['lanarius', 'tinctor', 'pistrinum', 'medicus'], summary: 'Long valley street between Quirinal and Viminal lined with textile shops and residential insulae.' },
  { match: /alta semita/i, latin: 'Alta Semita', trades: ['medicus', 'unguentarius', 'pictor', 'thermopolium'], summary: 'Quirinal ridge avenue connecting the temples and patrician villas to Porta Collina and Castra Praetoria.' },
  { match: /lata|flamini/i, latin: 'Via Lata (Via Flaminia)', trades: ['thermopolium', 'lanius', 'marmorarius', 'carpentarius', 'caupona'], summary: 'Grand northern highway cutting across the Campus Martius past the Forum Suarium pork market, Saepta Julia, and Mausoleum park.' },
  { match: /recta/i, latin: 'Via Recta', trades: ['lintearius', 'unguentarius', 'aerarius', 'thermopolium'], summary: 'Wide east-west avenue across the Campus Martius connecting the Tiber bridgehead and Navalia to Via Lata.' },
  { match: /scauri/i, latin: 'Clivus Scauri', trades: ['medicus', 'pictor', 'vinarius', 'pistrinum'], summary: 'Arched hillside lane climbing the Caelian between noble domus, mosaic ateliers, bakeries, and vaulted shops.' },
  { match: /capitolin/i, latin: 'Clivus Capitolinus', trades: ['scriba', 'aurifex', 'argentarius', 'coronarius'], summary: 'Paved basalt ascent winding up the Capitoline Hill past the Temple of Saturn to the Temple of Jupiter Optimus Maximus.' },
  { match: /argentari/i, latin: 'Clivus Argentarius', trades: ['argentarius', 'scriba', 'aurifex', 'librarius'], summary: 'Bankers’ and legal notaries’ ascent linking the Forum Romanum and Carcer to the Campus Martius.' },
  { match: /nova via/i, latin: 'Nova Via', trades: ['aurifex', 'coronarius', 'unguentarius', 'medicus'], summary: 'Ancient terraced lane clinging to the northern Palatine cliff above the House of the Vestals.' },
  { match: /appia|latina/i, latin: 'Via Appia (Regina Viarum)', trades: ['vitrarius', 'carpentarius', 'caupona', 'faber'], summary: 'Queen of Roads leading south past Porta Capena glassmakers, wheelwrights, carriage inns, and marble tombs.' },
  { match: /ostiens/i, latin: 'Via Ostiensis', trades: ['horrearius', 'marmorarius', 'salinator', 'lignarius'], summary: 'Heavy freight highway hauling grain, salt, olive oil, and marble between Ostia, the Emporium docks, and Porta Ostiensis.' },
  { match: /portuens|aureli/i, latin: 'Via Portuensis & Via Aurelia', trades: ['coriarius', 'figulus', 'navicularius', 'caupona'], summary: 'Trans-Tiber supply arteries linking Portus’s imperial harbors to Trastevere’s tanneries, potteries, and river wharves.' },
  { match: /tiburtin|praenest|labican/i, latin: 'Via Tiburtina & Via Praenestina', trades: ['plumbarius', 'carpentarius', 'marmorarius', 'caupona'], summary: 'Eastern supply highways entering beneath the great aqueducts past wheelwrights, travertine masons, and lead-pipe foundries.' },
  { match: /salari|nomentan/i, latin: 'Via Salaria & Via Nomentana', trades: ['salinator', 'carpentarius', 'caupona', 'holitor'], summary: 'Ancient salt road descending from the Sabine hills through Porta Collina and the Horti Sallustiani.' },
  { match: /triumphal|corneli/i, latin: 'Via Triumphalis & Via Cornelia', trades: ['figulus', 'marmorarius', 'navicularius', 'caupona'], summary: 'Western highway crossing the Tiber toward the Vatican clay-pits, Circus of Nero, and St. Peter’s.' },
]

function greeneryPolicy(g: Green): { category: AtlasCategory; propPolicy: PropPolicy; latin: string; summary: string } {
  const id = (g.id ?? '').toLowerCase()
  const name = (g.name ?? '').toLowerCase()
  if (g.kind === 'marsh' || /marsh|palus/.test(name)) {
    return {
      category: 'park_horti',
      propPolicy: 'park_serene',
      latin: 'Palus & Valley Marsh',
      summary: 'Low-lying seasonal marshland between the hills before the Cloaca Maxima drained it into the paved Forum Romanum.',
    }
  }
  if (g.kind === 'cemetery' || /tomb|appia/.test(id)) {
    return {
      category: 'cemetery',
      propPolicy: 'cemetery_solemn',
      latin: 'Sepulcreta & Via Appia',
      summary: 'Protected extramural funerary precinct of marble mausolea, cypresses, votive altars, and stone seating — strictly free of commercial workshops.',
    }
  }
  if (/campus-lawns/.test(id) || /campus martius/.test(name)) {
    return {
      category: 'mausoleum_grove',
      propPolicy: 'park_serene',
      latin: 'Campus Martius & Lucus Augusti',
      summary: 'Protected imperial parkland and sacred cypress-oak grove framing the Mausoleum of Augustus and Horologium — shaded promenades, quiet exedrae, and open lawns, strictly free of urban workshops.',
    }
  }
  if (/horti/.test(id) || /gardens of/.test(name)) {
    return {
      category: 'park_horti',
      propPolicy: 'park_serene',
      latin: 'Horti Imperiales',
      summary: 'Aristocratic Roman pleasure estate (horti) of terraced marble villa pavilions, colonnaded porticoes, round belvedere temples, reflecting euripus pools, gravel promenades, and stone-pine groves — strictly protected from commercial spill-in.',
    }
  }
  return {
    category: 'park_horti',
    propPolicy: 'park_serene',
    latin: 'Lucus & Hortus',
    summary: 'Protected urban parkland, shaded trees, and quiet garden benches — free from commercial workshops and industrial stalls.',
  }
}

function defaultPolicyForDistrict(id: string, use: string, midYear = 100): { policy: PropPolicy; trades: string[]; summary: string } {
  const low = id.toLowerCase()
  const isMedieval = midYear >= 600 || /medieval|abitato|borgo|ripa|monti|lateran/i.test(low)
  if (/villages/.test(low) || midYear < -550) {
    return { policy: 'village_hamlet', trades: ['figulus', 'lanarius'], summary: 'Early Iron Age hilltop village of thatched huts, hearth enclosures, and communal pasture before Rome unified.' }
  }
  if (isMedieval) {
    if (/borgo/.test(low)) {
      return { policy: 'market_general', trades: ['osteria', 'fornaio', 'speziale', 'cambiavalute'], summary: 'Walled medieval pilgrim town of hostels, bakeries, relic-sellers, and narrow stone alleys leading toward St. Peter’s.' }
    }
    if (/ripa|trastevere/.test(low)) {
      return { policy: 'market_fish', trades: ['pescivendolo', 'barcaiolo', 'conciatore', 'osteria'], summary: 'Medieval riverside quarter of fishmongers, boatmen, tanners, vaulted botteghe, and fortified bridgehead towers.' }
    }
    if (/monti|lateran/.test(low)) {
      return { policy: 'village_hamlet', trades: ['ortolano', 'fabbro', 'fornaio', 'osteria'], summary: 'Quiet medieval Disabitato hill quarter of noble towers, monastic basilicas, walled vineyards, and kitchen gardens.' }
    }
    return { policy: 'residential_insula', trades: ['fornaio', 'osteria', 'fabbro', 'calzolaio', 'tessitore'], summary: 'Medieval Roman rione of stone houses, noble brick tower-fortresses, vaulted street botteghe, and tucked neighborhood piazzas.' }
  }
  if (/emporium/.test(low) || use === 'port') {
    return { policy: 'port_marble_cargo', trades: ['marmorarius', 'lignarius', 'olearius', 'vinarius'], summary: 'Riverfront warehouse and cargo district unloading grain, amphorae, timber, and marble.' }
  }
  if (/castra/.test(low) || use === 'military') {
    return { policy: 'military_castra', trades: ['faber', 'coriarius', 'caupona'], summary: 'Garrison quarter supporting military barracks, armory smithies, and supply trains.' }
  }
  if (/velabrum/.test(low) || use === 'commercial' || use === 'market') {
    return { policy: 'market_meat_oil', trades: ['lanius', 'olearius', 'piscarius', 'holitor', 'vinarius'], summary: 'Commercial market valley lined with provision shops, oil and wine dealers, and streetfront awnings.' }
  }
  if (/subura/.test(low)) {
    return { policy: 'guild_iron_subura', trades: ['pistrinum', 'fullonica', 'faber', 'thermopolium', 'caupona'], summary: 'Dense plebeian tenement quarter packed with bakeries, fulleries, ironmongers, and street laundries.' }
  }
  if (/trastevere/.test(low) || use === 'industrial') {
    return { policy: 'guild_leather', trades: ['coriarius', 'figulus', 'fullonica', 'pistrinum'], summary: 'Working-class artisan and riverfront quarter of tanners, leatherworkers, potters, and grain millers.' }
  }
  if (/palatine|aventine|caelian|velia/.test(low) || use === 'palace' || use === 'civic') {
    return { policy: 'residential_elite', trades: ['medicus', 'unguentarius', 'pistrinum', 'vinarius'], summary: 'Hilltop residential quarter of courtyard domus, temple precincts, apothecaries, and shaded gardens.' }
  }
  return { policy: 'residential_insula', trades: ['pistrinum', 'thermopolium', 'fullonica', 'sutor', 'medicus'], summary: 'Urban neighborhood of multi-storey insulae, streetfront tabernae, bakeries, and domestic courtyards.' }
}

const SYNTHETIC_MEDIEVAL_LANE_PREFIX: Partial<Record<PropPolicy, { latin: string; english: string }[]>> = {
  market_fish: [{ latin: 'Via della Pescheria', english: 'Fishmongers’ Way' }, { latin: 'Vicolo della Ripa', english: 'Riverbank Lane' }],
  market_meat_oil: [{ latin: 'Via dei Macellai', english: 'Butchers’ Lane' }, { latin: 'Via del Mercato', english: 'Market Street' }],
  market_produce: [{ latin: 'Via degli Orti', english: 'Gardeners’ Lane' }, { latin: 'Via del Campo', english: 'Produce Way' }],
  market_general: [{ latin: 'Via dei Mercanti', english: 'Merchants’ Street' }, { latin: 'Via del Borgo', english: 'Borgo Street' }],
  guild_leather: [{ latin: 'Via dei Conciatori', english: 'Tanners’ Lane' }, { latin: 'Vicolo dei Calzolai', english: 'Cobblers’ Alley' }],
  guild_gold_bankers: [{ latin: 'Via dei Banchi', english: 'Bankers’ Street' }, { latin: 'Via degli Orefici', english: 'Goldsmiths’ Lane' }],
  guild_bronze_crafts: [{ latin: 'Via dei Calcarari', english: 'Lime-Burners’ Way' }, { latin: 'Vicolo dei Fonditori', english: 'Foundry Alley' }],
  guild_dyers_textiles: [{ latin: 'Via dei Giubbonari', english: 'Tailors’ Street' }, { latin: 'Vicolo dei Tintori', english: 'Dyers’ Alley' }],
  guild_potters_mills: [{ latin: 'Via dei Mulini', english: 'Millers’ Lane' }, { latin: 'Vicolo dei Vasai', english: 'Potters’ Alley' }],
  guild_iron_subura: [{ latin: 'Via dei Fabbri', english: 'Blacksmiths’ Lane' }, { latin: 'Via della Suburra', english: 'Suburra Lane' }],
  civic_archive_scribes: [{ latin: 'Via dei Notai', english: 'Notaries’ Lane' }, { latin: 'Via del Campidoglio', english: 'Communal Way' }],
  forum_approach: [{ latin: 'Via del Foro', english: 'Forum Ruins Way' }, { latin: 'Vicolo delle Colonne', english: 'Columns Alley' }],
  residential_elite: [{ latin: 'Via delle Torri', english: 'Noble Towers Way' }, { latin: 'Via del Monastero', english: 'Monastery Lane' }],
  residential_insula: [{ latin: 'Vicolo delle Botteghe', english: 'Artisans’ Alley' }, { latin: 'Via del Rione', english: 'Rione Lane' }],
  village_hamlet: [{ latin: 'Via delle Vigne', english: 'Vineyard Track' }, { latin: 'Vicolo degli Orti', english: 'Orchard Lane' }],
}

const SYNTHETIC_VICUS_PREFIX: Record<PropPolicy, { latin: string; english: string }[]> = {
  market_fish: [{ latin: 'Vicus Piscarius', english: 'Fishmongers’ Lane' }, { latin: 'Via Macelli', english: 'Market Way' }],
  market_meat_oil: [{ latin: 'Vicus Olearius', english: 'Oil-Dealers’ Lane' }, { latin: 'Vicus Lanarius', english: 'Butchers’ & Provision Lane' }],
  market_produce: [{ latin: 'Vicus Holitorius', english: 'Herb & Produce Lane' }, { latin: 'Vicus Coronarius', english: 'Garland-Makers’ Lane' }],
  market_general: [{ latin: 'Vicus Mercatorius', english: 'Merchants’ Lane' }, { latin: 'Vicus Tabernarum', english: 'Shopkeepers’ Alley' }],
  guild_leather: [{ latin: 'Vicus Coriariorum', english: 'Tanners’ Lane' }, { latin: 'Vicus Lorarius', english: 'Harness-Makers’ Alley' }],
  guild_books_shoes: [{ latin: 'Vicus Sandalarius', english: 'Shoemakers’ Street' }, { latin: 'Vicus Librarius', english: 'Copyists’ Alley' }],
  guild_perfume_silk: [{ latin: 'Vicus Unguentarius', english: 'Perfumers’ Lane' }, { latin: 'Vicus Turarius', english: 'Incense & Silk Way' }],
  guild_gold_bankers: [{ latin: 'Porticus Margaritaria', english: 'Goldsmiths’ & Pearl Walk' }, { latin: 'Clivus Argentarius', english: 'Bankers’ Lane' }],
  guild_bronze_crafts: [{ latin: 'Vicus Aerarius', english: 'Bronzesmiths’ Lane' }, { latin: 'Vicus Balbi', english: 'Foundry Alley' }],
  guild_dyers_textiles: [{ latin: 'Vicus Tinctorius', english: 'Purple-Dyers’ Lane' }, { latin: 'Vicus Vestiarius', english: 'Cloth-Drapers’ Street' }],
  guild_potters_mills: [{ latin: 'Vicus Figlinarum', english: 'Potters’ Kiln Lane' }, { latin: 'Vicus Molinarum', english: 'Millers’ Lane' }],
  guild_iron_subura: [{ latin: 'Vicus Falcarius', english: 'Ironmongers’ Alley' }, { latin: 'Vicus Pistorum', english: 'Bakers’ Alley' }],
  guild_glass: [{ latin: 'Vicus Vitrarius', english: 'Glassmakers’ Street' }, { latin: 'Vicus Camenarum', english: 'Porta Capena Way' }],
  guild_shipyard_navalia: [{ latin: 'Via Navalium', english: 'Shipwrights’ Quay' }, { latin: 'Vicus Restionum', english: 'Rope-Makers’ Lane' }],
  guild_grain_salt: [{ latin: 'Via Salinarum', english: 'Salt & Garum Quay' }, { latin: 'Vicus Frumentarius', english: 'Grain-Measurers’ Lane' }],
  guild_wagons_gates: [{ latin: 'Vicus Carpentarius', english: 'Wheelwrights’ Yard' }, { latin: 'Vicus Plumbarius', english: 'Muleteers’ & Gate Way' }],
  guild_baths_physicians: [{ latin: 'Vicus Medicorum', english: 'Physicians’ & Bath Walk' }, { latin: 'Vicus Thermae', english: 'Bathhouse Approach' }],
  port_marble_cargo: [{ latin: 'Vicus Marmorarius', english: 'Marble-Cutters’ Quay' }, { latin: 'Vicus Materiarius', english: 'Timber-Yards’ Lane' }],
  military_castra: [{ latin: 'Via Praetoria', english: 'Garrison Patrol Way' }, { latin: 'Vicus Armamentarius', english: 'Armory Lane' }],
  ceremonial_plaza: [{ latin: 'Via Porticus', english: 'Colonnade Walk' }, { latin: 'Clivus Sacri', english: 'Sanctuary Approach' }],
  forum_approach: [{ latin: 'Clivus Argentarius', english: 'Bankers’ Approach' }, { latin: 'Vicus Tabularii', english: 'Notaries’ Walk' }],
  civic_archive_scribes: [{ latin: 'Vicus Scribarum', english: 'Notaries’ & Scribes’ Lane' }, { latin: 'Via Tabularii', english: 'Archive Walk' }],
  residential_elite: [{ latin: 'Vicus Domuum', english: 'Patrician Terrace Lane' }, { latin: 'Clivus Hortorum', english: 'Garden Slope Way' }],
  residential_insula: [{ latin: 'Vicus Insularum', english: 'Tenement Lane' }, { latin: 'Vicus Compiti', english: 'Crossroads Alley' }],
  village_hamlet: [{ latin: 'Semita Pagi', english: 'Village Track' }, { latin: 'Via Collis', english: 'Hilltop Path' }],
  park_serene: [{ latin: 'Ambulatio Horti', english: 'Garden Promenade' }],
  mausoleum_solemn: [{ latin: 'Via Sepulcri', english: 'Mausoleum Walk' }],
  cemetery_solemn: [{ latin: 'Via Sepulcralis', english: 'Tombs’ Path' }],
}

export interface BuildAtlasInput {
  plan: CityPlan
  isRome: boolean
  culture: Culture
  w0: number
  w1: number
  districts: { d: { id: string; name?: string; use?: string; density?: number; from?: number; to?: number }; poly: V2[]; life: { from: number; to: number } }[]
  greenery: { g: Green; pts: V2[]; life: { from: number; to: number } }[]
  sites: { id: string; name: string; type: string; x: number; z: number; rot: number; L: number; W: number; from: number; to: number }[]
  streets: StreetLine[]
  campagna?: RegionalLandscape
}

/**
 * Construct the base CityUrbanAtlas (all protected parks/horti/cemeteries, curated historical
 * villages/guild quarters/markets, plan districts, and initial named streets) before district lot
 * generation so houses.ts can assign exact guild-aware trades to every building!
 */
export function buildInitialUrbanAtlas(inp: BuildAtlasInput): CityUrbanAtlas {
  const zones: AtlasZone[] = []

  // 1. Highest-priority protected greenery zones (parks, imperial horti, sacred groves, cemeteries)
  for (const { g, pts, life } of inp.greenery) {
    if (pts.length < 3) continue
    const meta = greeneryPolicy(g)
    const c = centroid(pts)
    const area = Math.abs(polygonArea(pts))
    const radius = Math.max(30, Math.sqrt(area / Math.PI))
    const greenMidYr = Math.round((Math.max(inp.w0, life.from) + Math.min(inp.w1, life.to)) * 0.5)
    const greenStageLabel = g.kind === 'marsh'
      ? 'Valley Marshland'
      : g.kind === 'cemetery'
        ? 'Funerary Precinct'
        : greenMidYr < -150
          ? 'Open Floodplain & Pastures'
          : greenMidYr >= 550
            ? 'Monastic Gardens & Vineyards'
            : 'Protected Park & Imperial Horti'
    zones.push({
      id: `green:${g.id}`,
      name: g.name || meta.latin,
      latinName: meta.latin,
      category: meta.category,
      center: c,
      radius,
      poly: pts,
      from: Math.max(-1000, life.from),
      to: Math.min(2050, life.to),
      priority: 100,
      phases: [
        {
          from: Math.max(-1000, life.from),
          to: Math.min(2050, life.to),
          stage: 'parkland',
          label: greenStageLabel,
          latinLabel: meta.latin,
          summary: meta.summary,
          dominantTrades: [],
          density: 0.1,
          propPolicy: meta.propPolicy,
        },
      ],
    })
  }

  // 2. Curated historical Rome zones (villages merging, guild vici, markets, port, garrisons, medieval borghi)
  if (inp.isRome) {
    zones.push(...buildRomeHistoricalZones())
  }

  // 3. Plan districts as lower-priority urban fabric backdrop (so every point in every district has a labeled zone)
  const eraMidYear = Math.round((inp.w0 + inp.w1) / 2)
  for (const ctx of inp.districts) {
    if (ctx.d.id.startsWith('infill-') || ctx.d.id.startsWith('suburb-belt-') || ctx.poly.length < 3) continue
    if (['garden', 'farmland'].includes(ctx.d.use ?? '')) continue
    const c = centroid(ctx.poly)
    const area = Math.abs(polygonArea(ctx.poly))
    const radius = Math.max(40, Math.sqrt(area / Math.PI))
    const from = Math.max(-1000, ctx.life.from)
    const to = Math.min(2050, ctx.life.to)
    const def = defaultPolicyForDistrict(ctx.d.id, ctx.d.use ?? 'residential', Math.max(from, Math.min(to, eraMidYear)))
    const rawName = ctx.d.name || ctx.d.id
    const shortDistrictName = /medieval abitato/i.test(rawName) ? 'Abitato (Campo Marzio)' : rawName.replace(/\s*\(.*\)$/, '')
    zones.push({
      id: `dist:${ctx.d.id}`,
      name: shortDistrictName,
      latinName: shortDistrictName,
      category: /village/i.test(ctx.d.id) ? 'village_pagus' : 'district',
      center: c,
      radius,
      poly: ctx.poly,
      from,
      to,
      priority: 32,
      phases: [
        {
          from,
          to,
          stage: /village/i.test(ctx.d.id) ? 'village' : /medieval|borgo|abitato/i.test(ctx.d.id) ? 'medieval' : 'urban',
          label: shortDistrictName,
          summary: def.summary,
          dominantTrades: def.trades,
          density: ctx.d.density ?? 0.6,
          propPolicy: def.policy,
        },
      ],
    })
  }

  // 4. Regional Campagna / Hinterland Atlas (extramural villages, nearby cities, forests, farming plains, consular roads, rivers/mountains)
  if (inp.campagna) {
    zones.push(...buildCampagnaAtlasZones(inp.campagna))
  }

  const atlas: CityUrbanAtlas = { zones, streets: [], clearings: [] }
  enrichAtlasStreetsAndClearings(atlas, inp.streets, inp.sites, inp.w0, inp.w1)
  return atlas
}

/** Populate atlas.streets (named + contextual synthetic alley labels) and atlas.clearings (piazzas, forecourts, park glades, quay yards). */
export function enrichAtlasStreetsAndClearings(
  atlas: CityUrbanAtlas,
  streets: StreetLine[],
  sites: BuildAtlasInput['sites'],
  w0: number,
  w1: number,
): void {
  const midYear = Math.round((w0 + w1) / 2)
  const seenStreetKeys = new Set<string>(atlas.streets.map(s => s.id))

  // 1. Map every street (both historical named arteries and contextual generated lanes)
  for (let i = 0; i < streets.length; i++) {
    const s = streets[i]
    if (s.pts.length < 2) continue
    const sid = s.id || `auto-st-${i}`
    if (seenStreetKeys.has(sid)) continue
    seenStreetKeys.add(sid)
    const mid = s.pts[Math.floor(s.pts.length / 2)]
    const res = resolveAtlasAt(atlas, mid[0], mid[1], midYear, { includeStreets: false })
    const matched = s.name ? STREET_DESIGNATIONS.find(d => d.match.test(s.name!)) : undefined
    const rng = makeRng(hashString(`atlas-st|${sid}|${Math.round(mid[0])},${Math.round(mid[1])}`))
    const isMedievalEra = midYear >= 600
    const isPrehistoricEra = midYear < -550 || res.phase?.stage === 'village'
    let synthList = isMedievalEra
      ? (SYNTHETIC_MEDIEVAL_LANE_PREFIX[res.propPolicy] ?? SYNTHETIC_MEDIEVAL_LANE_PREFIX.residential_insula!)
      : (SYNTHETIC_VICUS_PREFIX[res.propPolicy] ?? SYNTHETIC_VICUS_PREFIX.residential_insula)
    // Porticus Margaritaria was an Imperial construction (~27 BCE+); use Republican Vicus Argentarius earlier!
    if (!isMedievalEra && res.propPolicy === 'guild_gold_bankers' && midYear < -27) {
      synthList = [{ latin: 'Vicus Argentarius', english: 'Bankers’ Street' }, { latin: 'Sacra Via', english: 'Sacred Way Approach' }]
    }
    const synth = synthList[Math.floor(rng() * synthList.length)]
    const from = Math.max(-1000, s.life.from)
    const to = Math.min(2050, s.life.to)
    const shortZone = res.zone
      ? (res.phase?.latinLabel ?? res.zone.latinName).replace(/\s*\(.*\)$/, '').trim()
      : ''
    const name = s.name || `${synth.english}${shortZone ? ` (${shortZone})` : ''}`
    const latinName = matched?.latin ?? (s.name ? s.name.replace(/\s*\(.*\)$/, '') : synth.latin)
    const dominantTrades = matched?.trades ?? res.dominantTrades
    // Keep street summary distinct from res.phase.summary so zone + street never duplicate verbatim text!
    const summary = matched?.summary ?? (shortZone
      ? isPrehistoricEra
        ? `Hilltop footpath crossing ${shortZone}.`
        : isMedievalEra
          ? `${s.major ? 'Medieval thoroughfare' : 'Winding medieval lane'} threading through ${shortZone}.`
          : `${s.major ? 'Primary avenue' : 'Neighborhood lane'} threading through ${shortZone}.`
      : isPrehistoricEra
        ? 'Packed-earth hilltop footpath connecting early village compounds.'
        : isMedievalEra
          ? 'Cobbled medieval lane threading between stone houses and parish courts.'
          : `${s.major ? 'Paved urban street' : 'Residential alley'} threading through the built quarters.`)
    const kind: AtlasStreet['kind'] = /via /i.test(latinName) && s.major
      ? 'consular_via'
      : /clivus/i.test(latinName)
        ? 'clivus'
        : matched || (!isPrehistoricEra && dominantTrades.length >= 2)
          ? 'guild_vicus'
          : s.major
            ? 'avenue'
            : 'alley'
    const story = buildCanonicalStreetStory({
      name,
      latinName,
      kind,
      major: s.major,
      zoneName: shortZone || res.zone?.name,
      dominantTrades,
      from,
      to,
      baseSummary: summary,
      eraYear: midYear,
      stage: res.phase?.stage,
    })
    atlas.streets.push({
      id: sid,
      name,
      latinName,
      kind,
      center: mid,
      pts: s.pts,
      width: s.width,
      from,
      to,
      dominantTrades,
      summary,
      story,
      phases: [
        {
          from,
          to,
          stage: from < -300 ? 'merging' : from >= 600 ? 'medieval' : 'peak',
          label: name,
          latinLabel: latinName,
          summary,
          dominantTrades,
          density: s.major ? 0.85 : 0.65,
          propPolicy: res.propPolicy,
        },
      ],
    })
  }

  // 2. Map every major piazza, forum apron, market court, quay yard, parade ground & park glade
  const seenClearing = new Set<string>(atlas.clearings.map(c => c.id))
  for (const st of sites) {
    const cid = `clr:site:${st.id}`
    if (seenClearing.has(cid)) continue
    let kind: AtlasClearing['kind'] | null = null
    let propPolicy: PropPolicy = 'ceremonial_plaza'
    let label = st.name
    let latin = st.name
    let summary = ''
    let radius = Math.max(22, Math.min(85, Math.max(st.L, st.W) * 0.52))
    if (st.type === 'forum' || st.type === 'plaza' || st.type === 'portico') {
      kind = 'piazza'
      const isSaepta = /saepta/i.test(st.id)
      propPolicy = isSaepta ? 'guild_perfume_silk' : st.id === 'a-forum-square' ? 'forum_approach' : 'ceremonial_plaza'
      label = isSaepta ? 'Saepta Julia Gallery Court' : `${st.name} Piazza`
      latin = st.name.replace(/\s*\(.*\)$/, '')
      summary = isSaepta
        ? 'Grand marble portico enclosure evolved from electoral voting precinct into Rome’s premier luxury art, silk, silver, and bookseller bazaar.'
        : st.id === 'a-forum-square'
          ? 'Civic heart of Rome framed by basilicas, rostra, honorary columns, moneychangers, and public fountains.'
          : 'Intentional open ceremonial marble piazza framed by colonnades, trees in stone planters, fountains, and imperial statuary.'
    } else if (st.type === 'market') {
      kind = 'market_court'
      propPolicy = 'market_general'
      label = `${st.name} Market Court`
      summary = 'Dedicated commercial market precinct of fishmongers, butchers, herbalists, bakers, and wholesale provision stalls.'
    } else if (st.type === 'harbor' || st.type === 'dock' || st.type === 'warehouse') {
      kind = 'quay_yard'
      propPolicy = 'port_marble_cargo'
      label = `${st.name} Freight & Marble Yard`
      summary = 'Working river quay and warehouse apron for grain sacks, olive-oil amphorae, timber, marble blocks, and customs guards.'
    } else if (st.type === 'barracks' || st.id === 'a3-ludus-magnus') {
      kind = 'parade_ground'
      propPolicy = 'military_castra'
      label = `${st.name} Parade & Armory Yard`
      summary = 'Military garrison and training yard ringed by legionary watchposts, weapon smithies, standards, and supply trains.'
    } else if (st.type === 'mausoleum') {
      kind = 'park_glade'
      propPolicy = 'mausoleum_solemn'
      label = `${st.name} Sacred Grove Clearing`
      summary = 'Solemn landscaped cypress and oak grove surrounding the imperial mausoleum — paved ceremonial ring, altars, and quiet seating, free of commercial stalls.'
      radius = Math.max(45, Math.max(st.L, st.W) * 0.65)
    } else if (['amphitheater', 'baths', 'temple', 'round_temple', 'basilica'].includes(st.type) && Math.max(st.L, st.W) >= 48) {
      kind = 'forum_apron'
      propPolicy = ['amphitheater', 'basilica'].includes(st.type) ? 'forum_approach' : 'ceremonial_plaza'
      label = `${st.name} Forecourt & Apron`
      summary = `Paved monumental approach around ${st.name} hosting visitors, shaded exedrae, braziers, fountains, and ceremonial banners.`
    }
    if (!kind) continue
    seenClearing.add(cid)
    const from = Math.max(-1000, st.from)
    const to = Math.min(2050, st.to)
    atlas.clearings.push({
      id: cid,
      name: label,
      latinName: latin,
      kind,
      center: [st.x, st.z],
      radius,
      axis: st.rot,
      from,
      to,
      propPolicy,
      summary,
      phases: [
        {
          from,
          to,
          stage: kind === 'park_glade' ? 'parkland' : 'peak',
          label,
          latinLabel: latin,
          summary,
          dominantTrades: [],
          density: 0.7,
          propPolicy,
        },
      ],
    })
  }

  // 3. Register serene Park Glades inside every active park/horti/cemetery zone so they are labeled & inspectable!
  for (const zn of atlas.zones) {
    if (zn.priority < 95) continue
    const cid = `clr:park:${zn.id}`
    if (seenClearing.has(cid)) continue
    seenClearing.add(cid)
    const ph = activePhaseAt(zn.phases, midYear)
    atlas.clearings.push({
      id: cid,
      name: `${zn.name} — Park Clearing`,
      latinName: zn.latinName,
      kind: 'park_glade',
      center: zn.center,
      radius: Math.min(110, zn.radius * 0.7),
      axis: 0,
      from: zn.from,
      to: zn.to,
      propPolicy: ph?.propPolicy ?? 'park_serene',
      summary: ph?.summary ?? 'Protected green park glade and landscaped Roman garden clearing.',
      parentZoneId: zn.id,
      phases: zn.phases,
    })
  }
}

/** Register detected built-fabric neighborhood courtyards and crossroads clearings into atlas.clearings. */
export function registerUrbanClearings(
  atlas: CityUrbanAtlas,
  spots: { p: V2; axis: number; propPolicy: PropPolicy; zone?: AtlasZone; isCrossroads?: boolean }[],
  w0: number,
  w1: number,
): void {
  const placedGrid = new Map<number, V2[]>()
  const PCELL = 58
  const pAdd = (pt: V2) => {
    const k = cellHash(Math.floor(pt[0] / PCELL), Math.floor(pt[1] / PCELL))
    let arr = placedGrid.get(k)
    if (!arr) placedGrid.set(k, (arr = []))
    arr.push(pt)
  }
  const pNear = (pt: V2) => {
    const ci = Math.floor(pt[0] / PCELL), cj = Math.floor(pt[1] / PCELL)
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      const arr = placedGrid.get(cellHash(ci + di, cj + dj))
      if (!arr) continue
      for (let i = 0; i < arr.length; i++) if (dist(arr[i], pt) < PCELL) return true
    }
    return false
  }
  for (const c of atlas.clearings) pAdd(c.center)
  const midYear = Math.round((w0 + w1) / 2)
  let seq = 0
  for (const s of spots) {
    if (isGreenPolicy(s.propPolicy)) continue
    if (pNear(s.p)) continue
    pAdd(s.p)
    seq++
    const ph = s.zone ? activePhaseAt(s.zone.phases, midYear) : undefined
    const labelMap: Partial<Record<PropPolicy, { en: string; la: string; desc: string }>> = {
      market_fish: { en: 'Fish Market Court', la: 'Area Piscaria', desc: 'Open stall court of fishmongers, wet marble slabs, and garum amphorae.' },
      market_meat_oil: { en: 'Provision & Oil Yard', la: 'Area Olearia', desc: 'Bustling provision square for butchers, olive-oil jars, and market carts.' },
      market_produce: { en: 'Herb & Produce Court', la: 'Area Holitoria', desc: 'Sunlit produce court with fruit baskets, herb awnings, and farm handcarts.' },
      guild_leather: { en: 'Tanners’ & Leather Yard', la: 'Cortile Coriariorum', desc: 'Working courtyard of hide-vats, drying frames, and shoemaker benches.' },
      guild_books_shoes: { en: 'Booksellers’ & Cobblers’ Court', la: 'Area Sandalaria', desc: 'Neighborhood court of bookstalls, scribes, cobblers, and shade pergolas.' },
      guild_perfume_silk: { en: 'Perfumers’ & Silk Court', la: 'Area Unguentaria', desc: 'Refined shopping court of herbalists, spice scales, frankincense dealers, and silk awnings.' },
      guild_gold_bankers: { en: 'Goldsmiths’ & Bankers’ Exchange', la: 'Area Margaritaria', desc: 'Guarded luxury courtyard of pearl merchants, goldsmiths, garland-sellers, and money-changers.' },
      guild_bronze_crafts: { en: 'Bronzesmiths’ & Grain Dole Court', la: 'Area Aeraria', desc: 'Working artisan court of bronze-founders, grain measurers, and metalware stalls.' },
      guild_dyers_textiles: { en: 'Dyers’ & Cloth-Drapers’ Yard', la: 'Area Tinctoria', desc: 'Colorful courtyard of madder and purple dye vats, hanging wool skeins, and silk awnings.' },
      guild_potters_mills: { en: 'Potters’ Kiln & Mill Yard', la: 'Area Figlinarum', desc: 'Open kiln yard for firing terracotta vessels, drying clay, and grinding grain.' },
      guild_iron_subura: { en: 'Subura Artisan & Bakery Court', la: 'Compitum Suburanum', desc: 'Lively plebeian insula courtyard with bread ovens, smithy hearth, fulling vats, and laundry lines.' },
      guild_glass: { en: 'Glassmakers’ Furnace Yard', la: 'Area Vitraria', desc: 'Artisan yard of glass furnaces, fuel stacks, and coaching stalls near Porta Capena.' },
      guild_shipyard_navalia: { en: 'Shipwrights’ & Rope-Walk Yard', la: 'Area Navalium', desc: 'Riverside timber and barge-repair yard stacked with oak planks, pitch amphorae, and tow-ropes.' },
      guild_grain_salt: { en: 'Salt, Garum & Grain Yard', la: 'Area Salinarum', desc: 'Riverfront distribution court of sea-salt sacks, garum fish-sauce amphorae, and official grain measures.' },
      guild_wagons_gates: { en: 'Wheelwrights’ & Freight Staging Yard', la: 'Area Carpentaria', desc: 'Gate-side staging yard where daytime plaustra wagons parked alongside wheelwrights, smiths, and muleteer inns.' },
      guild_baths_physicians: { en: 'Bathhouse & Physicians’ Promenade', la: 'Area Thermarum', desc: 'Shaded promenade serving bathers with herbalists, perfumed oil stalls, marble fountains, and stone seating.' },
      civic_archive_scribes: { en: 'Notaries’ & Public Archive Forecourt', la: 'Area Tabularii', desc: 'Civic forecourt of legal scribes, public noticeboards, marble exedrae, and senatorial attendants.' },
      port_marble_cargo: { en: 'Tiber Freight & Marble Yard', la: 'Area Marmorata', desc: 'Port stacking yard for marble blocks, A-frame hoists, amphorae, and wine casks.' },
      military_castra: { en: 'Garrison Watch & Supply Yard', la: 'Area Castrensis', desc: 'Military staging yard with legionary shield racks, armory forge, and ration wagons.' },
      forum_approach: { en: 'Civic Forecourt & Promenade', la: 'Area Forensis', desc: 'Paved civic clearing with marble fountains, pergolas, braziers, and public notices.' },
      residential_elite: { en: 'Domus Garden Square', la: 'Area Domuum', desc: 'Quiet hilltop terrace clearing with olive urns, marble exedrae, and shaded pergolas.' },
      residential_insula: { en: 'Neighborhood Courtyard', la: 'Compitum Vicinale', desc: 'Shared residential insula square with neighborhood fountain, bakery, laundry lines, and compitum shrine.' },
      village_hamlet: { en: 'Hilltop Village Green', la: 'Area Pagi', desc: 'Proto-urban village clearing with communal well, grain carts, wattle pens, and timber stacks.' },
    }
    const isMedClearing = midYear >= 600
    const medOverride: Partial<Record<PropPolicy, { en: string; la: string; desc: string }>> = {
      residential_insula: { en: 'Medieval Rione Piazza', la: 'Piazza del Rione', desc: 'Cobbled medieval parish square with stone wellhead, arched botteghe, and overhanging tower balconies.' },
      forum_approach: { en: 'Medieval Ruins Square', la: 'Largo delle Colonne', desc: 'Open medieval clearing framed by surviving ancient marble shafts, stonecutter yards, and parish lanes.' },
      market_general: { en: 'Medieval Market Piazza', la: 'Piazza del Mercato', desc: 'Bustling medieval market clearing lined with timber trestle stalls, fish baskets, and bakeries.' },
      market_fish: { en: 'Medieval Fish Market Piazza', la: 'Piazza della Pescheria', desc: 'Lively riverfront fish and produce square shaded by reused antique marble arcades.' },
      guild_leather: { en: 'Medieval Tanners’ Court', la: 'Cortile dei Conciatori', desc: 'Working Trastevere courtyard with water channels, drying leather frames, and cobbler benches.' },
      village_hamlet: { en: 'Disabitato Garden Court', la: 'Largo degli Orti', desc: 'Quiet medieval clearing bordered by walled vineyards, stone wells, and monastic orchards.' },
    }
    const meta = (isMedClearing ? medOverride[s.propPolicy] : undefined) ?? labelMap[s.propPolicy] ?? {
      en: isMedClearing ? 'Medieval Courtyard' : 'Neighborhood Clearing',
      la: isMedClearing ? 'Cortile Medievale' : 'Area Vicinalis',
      desc: isMedClearing ? 'Cobbled medieval court woven into the winding rione lanes.' : 'Open urban clearing woven into the surrounding street fabric.',
    }
    const from = Math.max(-1000, ph?.from ?? w0)
    const to = Math.min(2050, ph?.to ?? w1)
    const parentName = s.zone ? ` in ${s.zone.name.split('—')[0].trim()}` : ''
    atlas.clearings.push({
      id: `clr:u:${seq}:${Math.round(s.p[0])},${Math.round(s.p[1])}`,
      name: `${meta.en}${parentName}`,
      latinName: meta.la,
      kind: s.isCrossroads ? 'crossroads_compitum' : 'courtyard',
      center: s.p,
      radius: 26,
      axis: s.axis,
      from,
      to,
      propPolicy: s.propPolicy,
      summary: meta.desc,
      parentZoneId: s.zone?.id,
      phases: s.zone?.phases ?? [
        {
          from,
          to,
          stage: 'urban',
          label: meta.en,
          latinLabel: meta.la,
          summary: meta.desc,
          dominantTrades: [],
          density: 0.7,
          propPolicy: s.propPolicy,
        },
      ],
    })
  }
}
