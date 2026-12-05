// Houses: lots along the streets of each district, and the houses on them in the look of the culture
// that built them — modeled on the low-poly Ancient Empire style: pale stucco over a stone base course,
// low tiled roofs with eaves, small windows in groups, loggias and terraces, porticoes of painted columns.
// Each house carries its lifetime: it rises when its district fills in, may fall to ruin, and is cleared
// when a later street or monument is built over its lot.
import { assertRomanVernacularQuality, reportRomanVernacularQuality } from '@/art-db/quality/romanVernacularQuality'
import { tinyGladeArtDB } from '@/art-db/registry'
import type { V2 } from './geo'
import { orientedBox, pointInPolygon, polylineLength, rotate } from './geo'
import type { Ground } from './ground'
import { footprintOf } from './landmarks'
import { clearSpan, Obstacles, rectSamples } from './obstacles'
import type { Palette } from './palette'
import { cellNoise, type Rng } from './rng'
import { ruinify } from './ruins'
import { FACADE, MASONRY, PAVING, PLASTER, ROOF, shade, stamp, SURF, type Solid, type Surface } from './solids'
import { pickTrade, streetTrade, tradesFor, type Trade } from './society'
import type { PropSpot } from './props'
import { houseWallsOf, type HouseWalls } from './planting'
import { pointAlong, type StreetLine } from './streets'
import { ALWAYS, type Life } from './time'
import type { Culture, District } from './types'

export interface DistrictCtx {
  d: District
  poly: V2[]
  angle: number
  life: Life
  culture: Culture
  pal: Palette
  /** smaller districts take precedence where districts overlap */
  area: number
  /** the natural setting: half-timbering belongs to the north */
  biome?: string
  /** only this ground is the district's (an infill quarter takes the city's holes, not the whole of its square) */
  mask?: (p: V2) => boolean
  /** the end of the era being generated: ruins that only come after it are not built */
  until?: number
  /** Urban Atlas guild-aware trade selector so shops & workshops reflect the actual Roman quarter */
  pickAtlasTrade?: (p: V2, streetName: string | undefined, year: number, trades: Trade[], rng: () => number) => Trade | null
}

export interface Lot {
  c: V2; rot: number; w: number; d: number; life: Life
  floors: number
  /** the plan street it fronts, if any */
  street?: string
  /** the trade of its ground floor, if it has a shop or workshop */
  trade?: string
  /** a workshop or warehouse rather than a shop */
  works?: boolean
  /** the building's own name, for a known building */
  name?: string
  /** the way its front faces (to its street) */
  front?: V2
}

export interface HouseInfo {
  /** how many floors (decided by the lot) */
  floors?: number
  /** draw a shopfront on the street side */
  shop?: boolean
  /** one of a terrace along the street: its roof's ridge runs along the street to join its neighbours' */
  terrace?: boolean
  /** the terrace's brick or render, shared by the houses of a run */
  wall?: string
  /** ground-floor trade id (`baker`, `cookshop`, `smith`, etc.) */
  trade?: string
  /** Construction year of this particular building, rather than the era's end */
  year?: number
  /** the last year it stands within the era being generated */
  until?: number
}

/** Street-wall traditions whose adjoining lots share party-wall planes and coordinated runs. */
const TERRACED: Culture[] = ['roman', 'byzantine', 'early_modern', 'industrial', 'renaissance']

/** Dense Roman and Byzantine quarters are built as rows of insulae with shared party walls, not as scattered houses. */
export function isInsulaFabric(ctx: DistrictCtx): boolean {
  const use = ctx.d.use ?? 'residential'
  if ((globalThis as { TG_LEGACY_FABRIC?: boolean }).TG_LEGACY_FABRIC) return false
  return (ctx.culture === 'roman' || ctx.culture === 'byzantine') && (ctx.d.density ?? 0.85) >= 0.5
    && !['palace', 'religious', 'garden', 'farmland', 'military', 'civic'].includes(use)
}

/**
 * The depth of an insula block between two streets. A plan's `street_spacing_m` is one lot's depth (16 m in the Subura,
 * 28 m at the Lateran): a block is two rows of lots back to back with a light court between them.
 */
export function insulaBlockDepth(ctx: DistrictCtx): number {
  const spacing = ctx.d.street_spacing_m
  return spacing ? Math.max(32, Math.min(58, spacing * 2 + 4)) : ctx.pal.streetSpacing
}

/** how tall a house of this district is */
export function floorsFor(ctx: DistrictCtx, rng: Rng): number {
  const { pal, d: district } = ctx
  const fr = district.floors ? [Math.max(1, district.floors - 1), district.floors + 1] : pal.floors
  let floors = rng.int(fr[0], fr[1])
  if (district.use === 'slum') floors = Math.max(1, floors - 1)
  if (district.use === 'palace' || district.use === 'religious') floors = Math.min(floors, 2)
  return floors
}

/** the lifetimes of the houses of a district: they go up between its `begun` and `from` */
function houseLife(ctx: DistrictCtx, rng: Rng): { life: Life; ruin: Life | null } {
  const d = ctx.d
  const from0 = d.from ?? -ALWAYS
  const start = d.begun ?? from0
  const built = from0 <= -ALWAYS ? -ALWAYS : start + (from0 - start) * rng()
  const end = d.to ?? ALWAYS
  let ruinAt: number | null = null
  if (d.ruin !== undefined) {
    // decline: each house is abandoned somewhere between the district's ruin and its end
    ruinAt = d.ruin + (Math.min(end, d.ruin + 400) - d.ruin) * rng() * 0.85
  }
  const life: Life = { begun: built <= -ALWAYS ? -ALWAYS : built - rng.range(1, 3), from: built, to: ruinAt ?? end }
  const ruin = ruinAt !== null ? { begun: ruinAt, from: ruinAt, to: end } : null
  return { life, ruin }
}

export interface HouseOutput {
  solids: Solid[]
  lots: Lot[]
  count: number
  /** the trees of its yards and gardens */
  trees: YardTree[]
  /** places its yards offer for props: a washing line, a woodpile */
  spots: PropSpot[]
  /** chimneys that smoke: x, y, z, from, to each */
  smoke: number[]
  /** Streets with at least one occupied frontage. */
  streetIds: Set<string>
  /** where each house's ground-floor walls actually stand, for the planting at their feet (planting.ts) */
  walls: HouseWalls[]
  /** the plants its blueprint asked for: window boxes, terrace pots and pergolas, court laurels (instanced props) */
  plants: { kind: string; x: number; y: number; z: number; r: number; s: number; life: Life }[]
}

export interface YardTree { x: number; z: number; s: number; from: number; to: number; fruit: boolean }

/** cultures whose houses turn inward round a court and fill their plots (the yard is inside the house) */
const INWARD: Culture[] = ['roman', 'greek', 'egyptian', 'mesopotamian', 'levantine', 'persian', 'indian', 'islamic', 'ottoman',
  'east_asian', 'mesoamerican', 'andean', 'byzantine']

/**
 * Houses for one district: along its streets first (the streets of the plan that cross it while it
 * stands, and its own lanes), then the insides of the blocks that are still open
 */
export function districtHouses(
  ctx: DistrictCtx, streets: StreetLine[], obstacles: Obstacles, ground: Ground, rng: Rng,
  owns: (p: V2) => boolean, budget: number, handover?: number, mapped?: (p: V2) => number | null, later?: DistrictCtx,
  renew?: { from: number; to: number; ctx: DistrictCtx }, frontageBudget = budget, laneIndex?: Obstacles,
  sharedTaken?: Map<number, Lot[]>,
): HouseOutput {
  const out: HouseOutput = { solids: [], lots: [], count: 0, trees: [], spots: [], smoke: [], streetIds: new Set(), walls: [], plants: [] }
  const HEARTH_TRADES = new Set(['bakery', 'pistrinum', 'smithy', 'blacksmith', 'foundry', 'pottery', 'kiln', 'fullery', 'dyeworks', 'glassworks', 'tavern', 'thermopolium', 'forno', 'osteria', 'fabbro', 'bathhouse'])
  const takeSmoke = (life: Life, tradeId?: string) => {
    const rate = tradeId && HEARTH_TRADES.has(tradeId) ? 0.34 : 0.11
    let emitted = 0
    for (let i = 0; i + 2 < chimneyTops.length && emitted < 1; i += 3) {
      const sx = chimneyTops[i], sy = chimneyTops[i + 1], sz = chimneyTops[i + 2]
      if (cellNoise(Math.round(sx * 3), Math.round(sz * 3), 991) < rate) {
        out.smoke.push(sx, sy, sz, life.from, life.to)
        emitted++
      }
    }
    chimneyTops.length = 0
  }
  const { d, pal } = ctx
  if (['garden', 'farmland'].includes(d.use ?? '')) return out
  const density = d.density ?? 0.85
  if (d.use === 'religious' && density <= 0.1) return out
  // lots already taken in this district, so houses standing together don't overlap: whole rectangles, so
  // neighbours along a street can share a party wall (a test by distance between centres kept every other
  // narrow, deep lot empty)
  const taken = new Map<number, Lot[]>()
  const CELL = 40
  const key = (x: number, z: number) => (Math.floor(x / CELL) + 32768) * 65536 + (Math.floor(z / CELL) + 32768)
  const overlapsTaken = (c: V2, w: number, dd: number, rot: number, life?: Life, slack = 0.3) => {
    const reach = Math.ceil(Math.hypot(w, dd) / CELL)
    for (let dx = -reach; dx <= reach; dx++) for (let dz = -reach; dz <= reach; dz++) {
      for (const l of taken.get(key(c[0] + dx * CELL, c[1] + dz * CELL)) ?? []) {
        if (rectsOverlap(l.c, l.w, l.d, l.rot, c, w, dd, rot, life ? 0 : slack)
          && (!life || l.life.begun < life.to && life.begun < l.life.to)) return true
      }
    }
    return false
  }
  const overlapsShared = (c: V2, w: number, dd: number, rot: number, life: Life) => {
    if (!sharedTaken) return false
    const reach = Math.ceil(Math.hypot(w, dd) / CELL)
    for (let dx = -reach; dx <= reach; dx++) for (let dz = -reach; dz <= reach; dz++) {
      for (const l of sharedTaken.get(key(c[0] + dx * CELL, c[1] + dz * CELL)) ?? []) {
        if (rectsOverlap(l.c, l.w, l.d, l.rot, c, w, dd, rot, 0.12)
          && l.life.begun < life.to && life.begun < l.life.to) return true
      }
    }
    return false
  }
  const infillSuccessorStart = (c: V2, w: number, dd: number, rot: number, life: Life): number | null => {
    let at = life.begun
    const reach = Math.ceil(Math.hypot(w, dd) / CELL)
    for (let dx = -reach; dx <= reach; dx++) for (let dz = -reach; dz <= reach; dz++) {
      for (const l of taken.get(key(c[0] + dx * CELL, c[1] + dz * CELL)) ?? []) {
        if (!rectsOverlap(l.c, l.w, l.d, l.rot, c, w, dd, rot) || l.life.to <= at) continue
        if (l.life.to >= life.to) return null
        at = l.life.to
      }
    }
    return at
  }
  const take = (l: Lot) => {
    const k = key(l.c[0], l.c[1])
    const list = taken.get(k)
    if (list) list.push(l)
    else taken.set(k, [l])
  }
  const occupiedNear = (c: V2, radius: number) => {
    let count = 0
    const reach = Math.ceil(radius / CELL)
    for (let dx = -reach; dx <= reach; dx++) for (let dz = -reach; dz <= reach; dz++) {
      for (const l of taken.get(key(c[0] + dx * CELL, c[1] + dz * CELL)) ?? []) {
        if (Math.hypot(l.c[0] - c[0], l.c[1] - c[1]) <= radius + Math.hypot(l.w, l.d) / 2) count++
      }
    }
    return count
  }
  // Generated streets are not in the plan's obstacle index. Index them here so no interior infill or perpendicular
  // frontage can cover a crossing, while a lot may still front its own street.
  // (the city's shared index of every quarter's lanes where the caller has one: a neighbouring quarter's lanes count too)
  const autoStreets = laneIndex ?? new Obstacles()
  if (!laneIndex) for (const s of streets) if (s.auto) autoStreets.add({ life: s.life, line: s.pts, width: s.width + 0.8, kind: 'street', id: s.id })
  // Keep cleared infill in the historical record without letting it consume the quarter's standing-house allowance.
  const maskedInfill = !!ctx.mask && !Number.isFinite(ctx.area)
  let eraEndLots = 0
  const budgetReached = () => maskedInfill ? eraEndLots >= budget : out.count >= budget
  /** the house the last successful `place` built, for a row to trim what its neighbours hide */
  let lastHouse: { c: V2; rot: number; w: number; d: number; solids: Solid[] } | null = null

  // 'ok' once a house stands; 'blocked' when the lot runs into another house, a street or a monument (a shallower lot
  // may fit); 'no' otherwise
  const place = (c: V2, w: number, dd: number, rot: number, front: V2, street?: StreetLine, run?: { floors: number; wall: string }, partySlack = 0.3, shopChance?: number): 'ok' | 'blocked' | 'no' => {
    if (budgetReached()) return 'no'
    if (!pointInPolygon(c, ctx.poly) || !owns(c)) return 'no'
    if (!maskedInfill && overlapsTaken(c, w, dd, rot, undefined, partySlack)) return 'blocked'
    // The district's frontage and interior quotas bound generation without rejecting isolated cells or favouring the core.
    const lives = houseLife(ctx, rng)
    const life = lives.life
    let ruin = lives.ruin
    // from the hand-over year, today's footprints stand here instead; where the map has none, the house is rebuilt in
    // the later style some years after it
    let rebuild: Life | null = null
    let handedOver = false
    const mappedYear = handover !== undefined ? (mapped ? mapped(c) : -1) : null
    if (handover !== undefined) {
      if (mappedYear !== null) {
        // the quarter's houses give way to today's buildings: in the year the one here went up, where the survey says,
        // or one by one over the hand-over's span
        const until = ctx.d.osm_until ?? (ctx.d.rebuilt && ctx.d.rebuilt.to > handover ? ctx.d.rebuilt.to : handover)
        const end = mappedYear > 0 ? mappedYear : handover + rng() * Math.max(0, until - handover)
        if (life.begun >= end) return 'no'
        life.to = Math.min(life.to, end)
        if (ruin) ruin.to = Math.min(ruin.to, end)
        handedOver = true
      } else if (later && life.begun < handover && life.to > handover) {
        const at = handover + rng.range(0, 30)
        if (at < life.to) {
          rebuild = { begun: at, from: at + 2, to: ruin ? ruin.to : life.to }
          life.to = at
          ruin = null
        }
      }
    }
    // the district rebuilt in a later style (Georgian streets in Victorian brick, timber in concrete): each house at its
    // own moment in the span
    let laterCtx = later
    // a mapped house handed over during the renewal is replaced by today's building, not by a generated one; one handed
    // over long after it (today's building of 1920 where the quarter was rebuilt after a fire in 1835) is rebuilt first
    const overDuring = handedOver && renew && life.to <= renew.to + 5
    if (!rebuild && !overDuring && renew && life.begun < renew.to && life.to > renew.from) {
      const at = Math.max(life.from + 8, renew.from + (renew.to - renew.from) * rng())
      if (at < life.to) {
        rebuild = { begun: at, from: at + 2, to: ruin ? ruin.to : life.to }
        life.to = at
        ruin = null
        laterCtx = renew.ctx
      }
    }
    // Cleared infill may succeed its neighbours on the part of their plots left free by a later street or monument.
    if (maskedInfill) {
      const at = infillSuccessorStart(c, w, dd, rot, life)
      if (at === null) return 'blocked'
      if (at > life.begun) {
        life.begun = at
        life.from = at
        if (life.from >= (ctx.until ?? ALWAYS)) return 'no'
      }
    }
    // a lot along a street exists while the street does
    if (street && (street.life.begun > life.from || street.life.to <= life.from)) return 'no'
    // it goes up once whatever stood on the lot has gone, and gives way to whatever is built there later
    // (samples no further apart than an alley is wide, so a lane cannot slip between them,
    // and out to the lot's very corners, which are what reach into a crossing street)
    const samples = rectSamples(c, w, dd, rot, Math.max(3, Math.ceil(Math.max(w, dd) / 2.6) + 1), 1)
    // Reject any lot whose corners or edges project into open river/sea water (prevents houses overhanging the Tiber)
    if (samples.some(p => ground.wet(p[0], p[1]))) return 'blocked'
    const span = { ...life, to: rebuild ? rebuild.to : ruin ? ruin.to : life.to }
    const freeSpan = clearSpan(obstacles, samples, span, o => o.kind === 'street' && o.id === street?.id)
    const laneSpan = clearSpan(autoStreets, samples, span, o => o.id === street?.id)
    if (freeSpan === null || laneSpan === null) return 'blocked'
    const free = { begun: Math.max(freeSpan.begun, laneSpan.begun), to: Math.min(freeSpan.to, laneSpan.to) }
    if (free.begun > life.begun) {
      // Houses replacing an expiring ruined monument or cleared obstacle stand immediately at `free.begun`
      // in lockstep with their cleared street life (`begun === from === free.begun`) so milestone years
      // (e.g. 1100 CE over Saepta Julia / Portico of Pompey) never expose empty barcode street grids or
      // zero-height squashed (`rise === 0`) pancake meshes.
      life.begun = free.begun
      life.from = free.begun
    }
    const end = free.to
    const lifeNow: Life = { ...life, to: Math.min(life.to, end) }
    if (lifeNow.to - lifeNow.from < 1 || maskedInfill && lifeNow.from >= (ctx.until ?? ALWAYS)) return 'no'
    if (maskedInfill && overlapsTaken(c, w, dd, rot, lifeNow)) return 'blocked'
    if (overlapsShared(c, w, dd, rot, lifeNow)) return 'blocked'
    // a shop on the ground floor along a street: busier streets and market quarters have more
    const floors = run?.floors ?? floorsFor(ctx, rng)
    let trade: Trade | null = null, works = false
    if (street) {
      const market = d.use === 'market' || d.use === 'commercial'
      const p = shopChance ?? (market ? 0.8 : d.use === 'port' ? 0.55 : d.use === 'industrial' ? 0.5 : street.major || !street.auto ? 0.6 : 0.22)
      if (rng() < p * (d.wealth && d.wealth > 0.8 ? 0.4 : 1) && !['palace', 'religious', 'military', 'garden', 'farmland'].includes(d.use ?? '')) {
        const trades = tradesFor(ctx.culture, lifeNow.from)
        trade = streetTrade(street.name, trades)
          ?? (rng() < 0.78 ? ctx.pickAtlasTrade?.(c, street.name, lifeNow.from, trades, rng) ?? null : null)
          ?? pickTrade(rng, trades, market ? 'market' : d.use === 'port' ? 'port' : street.major ? 'major' : 'any')
      }
    } else if (d.use === 'industrial' || d.use === 'port') {
      const trades = tradesFor(ctx.culture, lifeNow.from)
      if (rng() < 0.4) {
        trade = ctx.pickAtlasTrade?.(c, undefined, lifeNow.from, trades, rng)
          ?? pickTrade(rng, trades, d.use === 'port' ? 'port' : 'any')
        works = true
      }
    }
    // the house stands at the street and its plot runs back as a yard or garden (in the north and the modern city; an
    // inward-turning house round its own court fills its plot)
    let hd = dd
    // (a dense commercial, port or industrial quarter builds over its plots: stores and counting houses to the back)
    const builtOver = density >= 0.8 && ['commercial', 'market', 'port', 'industrial'].includes(d.use ?? '')
    if (!INWARD.includes(ctx.culture) && d.use !== 'palace' && !builtOver) {
      const want = rng.range(pal.depth[0], pal.depth[1]) * (density >= 0.85 ? 1.1 : 0.9)
      if (dd - want >= 3.5) hd = Math.max(6, want)
    }
    const hc: V2 = [c[0] + front[0] * (dd - hd) / 2, c[1] + front[1] * (dd - hd) / 2]
    const lot: Lot = { c: hc, rot, w, d: hd, life: lifeNow, floors, street: street && !street.auto ? street.id : undefined, trade: trade?.id, works, front }
    take({ ...lot, c, d: dd })
    out.lots.push(lot)
    chimneyTops.length = 0
    const romanRun = !!run && (ctx.culture === 'roman' || ctx.culture === 'byzantine')
    const parts = house(hc, run ? w : w - 0.15, romanRun ? hd : hd - 0.4, rot, front, ctx, ground, rng, { floors, shop: !!trade && !works, terrace: !!run, wall: run?.wall, trade: trade?.id, year: lifeNow.from, until: Math.min(lifeNow.to, ctx.until ?? ALWAYS) })
    takeSmoke(lifeNow, trade?.id)
    for (const p of housePlants) out.plants.push({ ...p, life: lifeNow })
    housePlants.length = 0
    // a tree in a Chinese compound's court (the pagoda tree and the elm of Chang'an's courts)
    if (ctx.culture === 'east_asian' && hd >= 10 && w >= 10 && rng.chance(0.84)) out.trees.push({ x: hc[0], z: hc[1], s: rng.range(0.68, 0.95), from: lifeNow.from, to: lifeNow.to, fruit: false })
    const y = parts.length ? parts[0].g ?? 0 : 0
    const stamped = stamp(parts, lifeNow, y)
    out.solids.push(...stamped)
    const wallsAt = houseWallsOf(stamped, hc, rot, front, run ? w : w - 0.15, romanRun ? hd : hd - 0.4)
    if (wallsAt) {
      out.walls.push({
        c: hc, rot, front, ...wallsAt, edge: hd / 2, y, life: lifeNow, shop: !!trade && !works, culture: ctx.culture,
        wealth: ctx.d.wealth ?? 0.4, density: ctx.d.density ?? 0.85, green: ctx.d.trees ?? 0.3,
      })
    }
    lastHouse = { c: hc, rot, w, d: hd, solids: stamped }
    if (hd < dd - 0.5) {
      const yc: V2 = [c[0] - front[0] * hd / 2, c[1] - front[1] * hd / 2]
      yard(out, yc, w, dd - hd, rot, front, ctx, ground, rng, density, { ...lifeNow, to: rebuild && !(laterCtx === later && later) && laterCtx?.culture !== 'modern' && laterCtx?.culture !== 'industrial' ? Math.max(lifeNow.to, rebuild.to) : lifeNow.to })
    }
    if (ruin && end > ruin.from && ruin.begun < (ctx.until ?? Infinity)) {
      const r: Life = { ...ruin, to: Math.min(ruin.to, end) }
      // Ruinify near geometry strictly at near LOD, and emit one compact ruined box hull for far LOD
      // so collapsed houses never bloat far chunks with hundreds of thousands of dead rubble vertices!
      const nearParts = parts.filter(p => p.lod !== 'far').map(p => ({ ...p }))
      const ruinedNear = ruinify(nearParts, rng, y, 0.4)
      for (const s of ruinedNear) if (!s.detail) s.lod = 'near'
      out.solids.push(...stamp(ruinedNear, r, y))
      out.solids.push(...stamp([{
        t: 'box', x: hc[0], y, z: hc[1], w: w * 0.92, d: hd * 0.92,
        h: Math.max(1.4, floors * ctx.pal.floorHeight * rng.range(0.22, 0.44)),
        rot, c: '#8d8576', surf: { k: SURF.masonry, s: MASONRY.rustic, a: 0.35, b: 0.6 }, lod: 'far',
      }], r, y))
    }
    out.count++
    if (lifeNow.to > (ctx.until ?? ALWAYS)) eraEndLots++
    if (rebuild && laterCtx && rebuild.begun < end) {
      const lifeR: Life = { ...rebuild, to: Math.min(rebuild.to, end) }
      if (lifeR.to - lifeR.from >= 1) {
        const floorsR = floorsFor(laterCtx, rng)
        // the block of flats that replaces a house covers more of its plot (and of its neighbours' yards); a rebuilt
        // terrace keeps its plot
        const grow = laterCtx === later ? 1.5 : 1
        const wR = Math.max(w, Math.min(w * grow, laterCtx.pal.frontage[1])), dR = Math.max(dd, Math.min(dd * grow, laterCtx.pal.depth[1]))
        const lotR: Lot = { ...lot, w: grow > 1 ? wR : w, d: grow > 1 ? dR : dd, life: lifeR, floors: floorsR }
        out.lots.push(lotR)
        const cR: V2 = grow > 1 ? c : hc
        const lotR2: Lot = { ...lotR, c: cR, d: grow > 1 ? lotR.d : hd }
        out.lots[out.lots.length - 1] = lotR2
        const partsR = house(cR, lotR2.w - 0.15, lotR2.d - 0.4, rot, front, laterCtx, ground, rng, { floors: floorsR, shop: !!trade && !works, year: lifeR.from, until: Math.min(lifeR.to, laterCtx.until ?? ALWAYS) })
        takeSmoke(lifeR, trade?.id)
        for (const p of housePlants) out.plants.push({ ...p, life: lifeR })
        housePlants.length = 0
        out.solids.push(...stamp(partsR, lifeR, partsR.length ? partsR[0].g ?? y : y))
        out.count++
        if (lifeR.to > (ctx.until ?? ALWAYS)) eraEndLots++
      }
    }
    if (street) out.streetIds.add(street.id)
    return 'ok'
  }

  if (isInsulaFabric(ctx)) {
    insulaRows()
    return out
  }
  /**
   * Insula rows: every street of the quarter is lined on both sides, wall to wall, with deep lots that meet the lots of
   * the next street back to back across a narrow light court. A row breaks only for the odd yard or passage. Corners are
   * closed with narrower lots rather than left as gaps.
   */
  function insulaRows() {
    const blockDepth = insulaBlockDepth(ctx)
    const court = 3
    const maxDepth = Math.max(9, Math.min(24, (blockDepth - court) / 2 + 1.5))
    const rich = (d.wealth ?? 0.4) > 0.7
    // (the vernacular blueprints are proportioned for lots up to ~22 m wide)
    const frontRange: [number, number] = rich ? [13, 21.5] : [10.5, 20]
    const until = ctx.until ?? ALWAYS
    const hidden = new Set<Solid>()
    const standsHere = (o: { life: Life }) => o.life.begun < until && o.life.to > ctx.life.begun
    // How far a lot may run back from this street: to the far street's kerb, a monument, water, or the quarter's edge
    const reachBack = (from: V2, n: V2, s: StreetLine): { depth: number; street: boolean } => {
      const limit = maxDepth * 2 + court + 8
      for (let r = 5; r <= limit; r += 1.5) {
        const p: V2 = [from[0] + n[0] * r, from[1] + n[1] * r]
        if (!pointInPolygon(p, ctx.poly) || !owns(p)) return { depth: r - 1.5, street: false }
        if (autoStreets.at(p).some(o => o.id !== s.id && standsHere(o))) return { depth: r - 1.5, street: true }
        const hit = obstacles.at(p).find(o => o.id !== s.id && standsHere(o))
        if (hit) return { depth: r - 1.5, street: hit.kind === 'street' }
      }
      return { depth: limit, street: true }
    }
    const within = (s: StreetLine) => {
      const total = polylineLength(s.pts)
      const n = Math.max(1, Math.ceil(total / 30))
      for (let i = 0; i < n; i++) {
        const p = pointAlong(s.pts, ((i + 0.5) * total) / n).p
        if (pointInPolygon(p, ctx.poly) && owns(p)) return true
      }
      return false
    }
    // the plan's named streets first, then the quarter's long streets, then its alleys
    const ordered = streets.filter(within).map(s => ({ s, total: polylineLength(s.pts) }))
      .sort((a, b) => Number(a.s.auto) - Number(b.s.auto) || b.s.width - a.s.width || b.total - a.total)
    for (const { s, total } of ordered) {
      const alley = s.auto && s.width < 4
      for (const side of [1, -1]) {
        let along = rng.range(0, 2.5)
        let run: { floors: number; wall: string } | undefined, runLeft = 0
        // the houses of this side in order, each with whether it stands wall to wall with the one before it
        const row: { house: NonNullable<typeof lastHouse>; joinsPrevious: boolean }[] = []
        let joined = false
        while (along < total - 5 && !budgetReached()) {
          // an unbuilt plot: a yard behind a wall, a garden, a passage into the block
          if (rng() > 0.22 + density * 0.78) { along += rng.range(3.5, 9); runLeft = 0; joined = false; continue }
          const want = Math.min(rng.range(frontRange[0], frontRange[1]), total - along)
          if (want < 5.5) break
          if (runLeft <= 0) { run = { floors: floorsFor(ctx, rng), wall: rng.pick(pal.walls) }; runLeft = rng.int(1, 3) }
          let placed: 'ok' | 'blocked' | 'no' = 'blocked'
          let used = 0
          for (const [fk, dk] of [[1, 1], [1, 0.72], [0.62, 1], [0.62, 0.72], [0.45, 0.72], [0.45, 0.5]]) {
            const f = Math.max(5.5, want * fk)
            if (along + f > total) continue
            const a0 = pointAlong(s.pts, along).p, a1 = pointAlong(s.pts, along + f).p
            const len = Math.hypot(a1[0] - a0[0], a1[1] - a0[1])
            if (len < 3) continue
            const dir: V2 = [(a1[0] - a0[0]) / len, (a1[1] - a0[1]) / len]
            const n: V2 = [-dir[1] * side, dir[0] * side]
            // where the street bows towards this side between the lot's two ends, the lot stands back by that much
            let bow = 0
            for (const t of [0.25, 0.5, 0.75]) {
              const q = pointAlong(s.pts, along + f * t).p
              bow = Math.max(bow, (q[0] - a0[0]) * n[0] + (q[1] - a0[1]) * n[1])
            }
            const setback = s.width / 2 + 0.2 + bow
            const kerb: V2 = [(a0[0] + a1[0]) / 2 + n[0] * setback, (a0[1] + a1[1]) / 2 + n[1] * setback]
            const back = reachBack(kerb, n, s)
            // back to back with the far street's row; a thin block is built through; a block edge is built to its depth
            const room = back.street && back.depth >= 13 + court ? (back.depth - court) / 2 : back.depth - (back.street ? 0.4 : 1)
            const dd = Math.min(maxDepth * rng.range(0.9, 1), room) * dk
            if (dd < 5.5) continue
            const c: V2 = [kerb[0] + n[0] * dd / 2, kerb[1] + n[1] * dd / 2]
            lastHouse = null
            placed = place(c, len, dd, Math.atan2(dir[1], dir[0]), [-n[0], -n[1]], s, run, 1.1, alley ? 0.3 : d.use === 'residential' ? 0.72 : 0.85)
            if (placed === 'ok') { used = f; break }
            if (placed === 'no') break
          }
          if (placed === 'ok') {
            along += used
            runLeft--
            if (lastHouse) row.push({ house: lastHouse, joinsPrevious: joined })
            joined = true
          } else { along += 3; runLeft = 0; joined = false }
        }
        // A party wall is blind: windows, shutters, balconies and planting modelled on a side that stands against the
        // next insula would only cut into it. The front, the rear court and the roof keep everything.
        for (let i = 0; i < row.length; i++) {
          const before = row[i].joinsPrevious, after = i + 1 < row.length && row[i + 1].joinsPrevious
          if (!before && !after) continue
          const { c, rot, w, d: depth, solids } = row[i].house
          const cs = Math.cos(rot), sn = Math.sin(rot)
          for (const part of solids) {
            if (!part.detail) continue
            const px = part.t === 'ext' ? part.pts[0][0] : part.x, pz = part.t === 'ext' ? part.pts[0][1] : part.z
            const u = (px - c[0]) * cs + (pz - c[1]) * sn, v = -(px - c[0]) * sn + (pz - c[1]) * cs
            // (the row runs with the street: the house before stands at -u, the one after at +u)
            const onParty = (before && u < -w / 2 + 0.55) || (after && u > w / 2 - 0.55)
            if (onParty && Math.abs(v) < depth / 2 - 1.4) hidden.add(part)
          }
        }
      }
    }
    if (hidden.size) out.solids = out.solids.filter(part => !hidden.has(part))
  }

  // Give every suitable street a proportional run instead of stopping after a handful of runs in a large quarter.
  // Both sides receive their own allowance, so a run becomes a block edge rather than a one-sided row of houses.
  const meanFront = (pal.frontage[0] + pal.frontage[1]) / 2
  const frontages = streets.map(s => {
    const total = polylineLength(s.pts)
    const samples = Math.max(1, Math.ceil(total / 40))
    const inside: number[] = []
    for (let i = 0; i < samples; i++) {
      const at = (i + 0.5) * total / samples
      const p = pointAlong(s.pts, at).p
      if (pointInPolygon(p, ctx.poly) && owns(p)) inside.push(at)
    }
    const weight = total * inside.length / samples
    const romanWide = (ctx.culture === 'roman' || ctx.culture === 'byzantine') && density >= 0.75 && d.use !== 'palace' ? 1.6 : 1
    return { s, total, inside, weight, capacity: Math.max(1, weight * 2 * Math.max(0.2, density) / (meanFront * romanWide)) }
  }).filter(f => f.total > 0 && f.weight > 0)
  for (let i = frontages.length - 1; i > 0; i--) {
    const j = rng.int(0, i), swap = frontages[i]
    frontages[i] = frontages[j]
    frontages[j] = swap
  }
  const frontageAllowance = Math.min(budget, frontageBudget)
  const totalCapacity = frontages.reduce((sum, f) => sum + f.capacity, 0)
  let frontageLeft = frontageAllowance
  let runsLeft = frontages.length
  for (const { s, total, inside, weight, capacity } of frontages) {
    if (frontageLeft <= 0 || budgetReached() || runsLeft <= 0) break
    const proportional = Math.ceil(capacity * Math.min(1, frontageAllowance / totalCapacity))
    const allowance = Math.min(frontageLeft, runsLeft === 1 ? frontageLeft : proportional)
    frontageLeft -= allowance
    runsLeft--
    const runLength = Math.min(total, Math.max(Math.min(total, meanFront * 2), weight * Math.min(1, allowance / capacity)))
    const anchor = rng.pick(inside)
    const start = runLength >= total ? 0 : Math.max(0, Math.min(total - runLength, anchor - runLength / 2))
    const end = start + runLength
    for (const side of [1, -1]) {
      const sideAllowance = side === 1 ? Math.ceil(allowance / 2) : Math.floor(allowance / 2)
      const streetLimit = (maskedInfill ? eraEndLots : out.count) + sideAllowance
      let along = start + rng.range(0, 4)
      // a terrace is built a run of houses at a time, alike in height and brick
      let run: { floors: number; wall: string } | undefined, runLeft = 0
      while (along < end && (maskedInfill ? !budgetReached() && eraEndLots < streetLimit : out.count < streetLimit)) {
        const front = rng.range(pal.frontage[0], pal.frontage[1]) * (d.wealth && d.wealth > 0.7 ? 1.25 : 1)
          * ((ctx.culture === 'roman' || ctx.culture === 'byzantine') && density >= 0.75 && d.use !== 'palace' ? 1.6 : 1)
        // an urban quarter's houses stand wall to wall along the street (excavated towns, from Olynthus to
        // Pompeii and medieval London, share party walls): its unbuilt ground is passages, yards and the odd
        // garden plot; a thin settlement leaves whole plots empty
        const urban = density >= 0.5 && !['palace', 'religious', 'garden', 'farmland', 'military'].includes(d.use ?? '')
        if (rng() > density) { along += urban && rng() > 0.25 ? rng.range(0.6, 1.8) : front; runLeft = 0; continue }
        const terraced = urban && TERRACED.includes(ctx.culture) && density >= 0.7
        if (terraced && runLeft <= 0) {
          run = { floors: floorsFor(ctx, rng), wall: rng.pick(pal.walls) }
          runLeft = ctx.culture === 'roman' || ctx.culture === 'byzantine' ? rng.int(2, 5) : rng.int(4, 9)
        }
        const at = pointAlong(s.pts, Math.min(total, along + front / 2))
        along += front
        // Dense Roman frontage is a deep insula wing, not a narrow freestanding tower on a shallow plot.
        const romanBlock = (ctx.culture === 'roman' || ctx.culture === 'byzantine') && density >= 0.75
        const blockDepth = (d.street_spacing_m ?? pal.streetSpacing) * (romanBlock ? 0.95 : 0.42)
        const depth = urban ? Math.max(4.5, Math.min(pal.depth[1] * (romanBlock ? 1.9 : 1.6), blockDepth * rng.range(0.85, 1)))
          : Math.min(rng.range(pal.depth[0], pal.depth[1]) * (d.use === 'palace' ? 1.6 : 1), Math.max(6, blockDepth * 1.2))
        const n: V2 = [-at.dir[1] * side, at.dir[0] * side]
        // in a tight block (a medieval City lane, a court) a shallower lot may fit where a deep one meets the next street
        let placed: 'ok' | 'blocked' | 'no' = 'blocked'
        for (const k of urban ? [1, 0.68, 0.45] : [1]) {
          const dd = Math.max(5, depth * k)
          const c: V2 = [at.p[0] + n[0] * (s.width / 2 + 1 + dd / 2), at.p[1] + n[1] * (s.width / 2 + 1 + dd / 2)]
          // (the house's front, its door and shopfront, faces the street: against the normal into the block)
          placed = place(c, front, dd, Math.atan2(at.dir[1], at.dir[0]), [-n[0], -n[1]], s, terraced ? run : undefined)
          if (placed !== 'blocked') break
        }
        runLeft--
        // where no lot fits (a corner, a street crossing), try again a little further on rather than a whole frontage on
        if (placed !== 'ok' && urban) { along -= front * 0.66; runLeft = 0 }
      }
    }
  }
  // The insides of blocks are contiguous infill, not an independent scatter of buildings. Candidates are spread
  // deterministically over the whole quarter (including its outskirts), but only ground adjoining occupied frontages
  // or other infill is taken. The taken rectangles keep their party walls and leave crossings and small courts open.
  // (A civic quarter's blocks hold its public buildings; in a Chinese capital they are walled compounds of offices.)
  if (d.use !== 'civic' || ctx.culture === 'east_asian') {
    const box = orientedBox(ctx.poly)
    const eastWard = ctx.culture === 'east_asian'
    const step = (pal.frontage[0] + pal.frontage[1]) / 2 + (eastWard ? 1.2 : 2)
    const candidates: { c: V2; w: number; d: number }[] = []
    for (let u = -box.L / 2; u < box.L / 2; u += step) {
      for (let v = -box.W / 2; v < box.W / 2; v += step) {
        const j = eastWard ? 0.6 : 1.2
        const q = rotate([u + rng.range(-j, j), v + rng.range(-j, j)], box.rot)
        const c: V2 = [box.c[0] + q[0], box.c[1] + q[1]]
        if (!pointInPolygon(c, ctx.poly) || !owns(c)) continue
        const w = step * rng.range(eastWard ? 0.84 : 0.76, eastWard ? 0.96 : 0.94)
        const dd = step * rng.range(eastWard ? 0.84 : 0.76, eastWard ? 0.96 : 0.94)
        candidates.push({ c, w, d: dd })
      }
    }
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = rng.int(0, i), swap = candidates[i]
      candidates[i] = candidates[j]
      candidates[j] = swap
    }
    for (const pass of [0, 1, 2, 3]) {
      const scale = pass === 0 ? 1 : pass === 1 ? 0.84 : pass === 2 ? 0.68 : 0.54
      for (const { c, w, d: dd } of candidates) {
        if (budgetReached()) break
        if (pass === 0 && rng() > density * (eastWard ? 0.98 : 0.94)) continue
        if (out.count > 0 && occupiedNear(c, step * (1.5 + pass * 0.25)) < (pass === 0 ? 2 : 1)) continue
        place(c, w * scale, dd * scale, ctx.angle, [-Math.sin(ctx.angle), Math.cos(ctx.angle)])
      }
    }
    // Where clearance fragmented a masked infill block, recover its small remnants without loosening the global grid.
    if (maskedInfill && !budgetReached()) {
      const fine = step / 2
      for (let u = -box.L / 2 + fine / 2; u < box.L / 2 && !budgetReached(); u += fine) {
        for (let v = -box.W / 2 + fine / 2; v < box.W / 2 && !budgetReached(); v += fine) {
          const q = rotate([u, v], box.rot)
          const c: V2 = [box.c[0] + q[0], box.c[1] + q[1]]
          if (!pointInPolygon(c, ctx.poly) || !owns(c) || occupiedNear(c, step * 1.5) < 1) continue
          for (const scale of [1, 0.75]) {
            if (place(c, step * 0.52 * scale, step * 0.72 * scale, ctx.angle, [-Math.sin(ctx.angle), Math.cos(ctx.angle)]) !== 'blocked') break
          }
        }
      }
    }
  }
  return out
}

// --- yards and gardens --------------------------------------------------------------------------------

const NORTH_YARD: Culture[] = ['medieval', 'renaissance', 'early_modern', 'industrial', 'modern', 'future']

/**
 * The back of a plot behind its house: in a crowded quarter a paved or trodden court behind a wall; elsewhere a garden
 * (kitchen beds, grass, an apple or pear tree, a shed), fenced or hedged at the back; in the modern city a green
 * back yard
 */
function yard(out: HouseOutput, c: V2, w: number, d: number, rot: number, front: V2, ctx: DistrictCtx, ground: Ground, rng: Rng, density: number, life: Life) {
  if (d < 2 || w < 2.5) return
  const fp = footprintOf({ c, L: w, W: d, H: 0, rot, y: 0 })
  const y = ground.minUnder(fp) - 0.3
  const g: Solid[] = []
  const grass = ctx.pal.grass
  const court = density >= 0.85 || ['market', 'commercial', 'port', 'industrial', 'slum', 'religious', 'civic', 'palace'].includes(ctx.d.use ?? '')
    || ((ctx.culture === 'modern' || ctx.culture === 'future' || ctx.culture === 'industrial') && density >= 0.6)
  const along: V2 = [Math.cos(rot), Math.sin(rot)]
  const at = (u: number, v: number): V2 => [c[0] + along[0] * u - front[0] * v, c[1] + along[1] * u - front[1] * v]
  if (court) {
    // Beaten earth is the default; setts belong to the busiest courts. The clipped, uneven perimeter
    // lets the district soil and planting feather into the yard instead of leaving a rectangular pad.
    const hw = (w - 0.2) / 2, hd = (d - 0.2) / 2, cut = Math.min(hw, hd) * rng.range(0.12, 0.24)
    const outline: V2[] = [
      at(-hw + cut, -hd), at(hw - cut * 0.8, -hd + rng.range(-0.08, 0.08)),
      at(hw, -hd + cut), at(hw + rng.range(-0.08, 0.08), hd - cut * 0.9),
      at(hw - cut, hd), at(-hw + cut * 0.75, hd + rng.range(-0.08, 0.08)),
      at(-hw, hd - cut), at(-hw + rng.range(-0.08, 0.08), -hd + cut * 0.85),
    ]
    const trafficked = ctx.d.use === 'market' || rng.chance(0.46)
    g.push({ t: 'ext', pts: outline, y, h: 0.36, c: rng.pick(['#b3a081', '#aa9677', '#9f8d70']), top: trafficked ? { k: SURF.paving, s: 2, a: 0.3 } : { k: SURF.ground } })
    if (rng.chance(0.4)) { const p = at(rng.range(-w / 3, w / 3), d / 2 - 0.6); g.push({ t: 'box', x: p[0], y: y + 0.3, z: p[1], w: Math.min(2.2, w * 0.4), d: 0.7, h: 0.9, rot, c: '#7a5a3e', detail: true }) }
    if (rng.chance(0.3)) { const p = at(rng.range(-w / 3, w / 3), rng.range(-d / 4, d / 4)); g.push({ t: 'cyl', x: p[0], y: y + 0.3, z: p[1], r: 0.35, h: 0.9, seg: 8, c: '#6b5a44', detail: true }) }
    if (rng.chance(0.72)) {
      const clusters = rng.int(1, 3)
      for (let k = 0; k < clusters; k++) {
        const u = rng.range(-hw * 0.82, hw * 0.82)
        for (let j = 0; j < rng.int(3, 6); j++) {
          const p = at(u + rng.range(-0.32, 0.32), hd - rng.range(0.28, 0.75))
          const r = rng.range(0.12, 0.28)
          g.push({ t: 'cyl', x: p[0], y: y + 0.35, z: p[1], r, r2: r * 0.45, h: rng.range(0.18, 0.48), seg: 5, c: rng.pick(['#697846', '#7f874c', '#8e8d55', '#5d7042']), surf: { k: SURF.foliage }, detail: true })
        }
      }
    }
  } else {
    // Grass with a loose cluster of rounded kitchen plots and low herbs, rather than alternating brown/green strips.
    const lawn = shade(grass, rng.range(0.93, 1.07))
    g.push({ t: 'box', x: c[0], y, z: c[1], w: w - 0.2, d: d - 0.2, h: 0.36, rot, c: lawn })
    const beds = d > 4 && rng.chance(NORTH_YARD.includes(ctx.culture) && ctx.culture !== 'modern' ? 0.7 : 0.25)
    if (beds) {
      const n = Math.max(2, Math.min(4, Math.floor((w - 1) / 2.1)))
      const bl = Math.min(d * 0.48, 5)
      for (let i = 0; i < n; i++) {
        const u = -w / 2 + 0.7 + (i + 0.5) * ((w - 1.4) / n) + rng.range(-0.18, 0.18)
        const v = -d / 2 + 0.6 + bl / 2 + rng.range(-0.2, 0.2)
        const bw = (w - 1.4) / n * rng.range(0.58, 0.76), bd = bl * rng.range(0.68, 0.94)
        const outline: V2[] = [[-0.5, -0.3], [-0.3, -0.5], [0.22, -0.46], [0.5, -0.2], [0.46, 0.28], [0.18, 0.5], [-0.28, 0.44], [-0.5, 0.18]]
          .map(([du, dv]) => at(u + du * bw, v + dv * bd))
        g.push({ t: 'ext', pts: outline, y: y + 0.3, h: 0.14, c: shade('#80654a', rng.range(0.94, 1.05)), detail: true })
        const tufts = Math.max(2, Math.min(4, Math.round(bd / 1.25)))
        for (let j = 0; j < tufts; j++) {
          const p = at(u + rng.range(-bw * 0.28, bw * 0.28), v + rng.range(-bd * 0.32, bd * 0.32))
          const r = rng.range(0.2, 0.36)
          g.push({ t: 'cyl', x: p[0], y: y + 0.42, z: p[1], r, r2: r * 0.65, h: rng.range(0.22, 0.44), seg: 6, c: rng.pick(['#6f8746', '#82934f', '#8c9b59', '#647d43']), surf: { k: SURF.foliage }, detail: true })
        }
      }
    }
  }
  // the back: a wall of the town's stone or brick round a court, a fence or a hedge round a garden
  const bw: V2 = at(0, d / 2 - 0.15)
  if (court || rng.chance(0.35)) {
    const brick = NORTH_YARD.includes(ctx.culture) && rng.chance(0.6)
    const wallC = brick ? rng.pick(['#9a5a42', '#a8674a', '#8f5240']) : shade(ctx.pal.stone, 0.95)
    g.push({ t: 'box', x: bw[0], y, z: bw[1], w, d: 0.35, h: 2.1 + 0.3, rot, c: wallC, surf: { k: SURF.masonry, s: brick ? MASONRY.brick : 0, a: brick ? 0.3 : 0.6, b: brick ? 0.6 : 1.2 }, detail: true })
  } else if (rng.chance(0.55)) {
    // Organic cluster of irregular low-poly shrub mounds (never a stark bright-green rectangular box hedge!)
    const nShrubs = Math.max(3, Math.min(10, Math.round(w / 1.15)))
    const hedgeTones = ['#547037', '#617d3e', '#4c6732', '#6a8446']
    for (let i = 0; i < nShrubs; i++) {
      const su = -w * 0.46 + (w * 0.92 * i) / Math.max(1, nShrubs - 1) + rng.range(-0.18, 0.18)
      const sv = d / 2 - 0.32 + rng.range(-0.18, 0.16)
      const sp = at(su, sv)
      const r = rng.range(0.46, 0.72)
      const h = rng.range(0.78, 1.24)
      g.push({ t: 'dome', x: sp[0], y: y + 0.25, z: sp[1], r, h, seg: 7, c: shade(rng.pick(hedgeTones), rng.range(0.92, 1.08)), surf: { k: SURF.foliage, s: 0, a: 0 }, detail: true })
    }
  } else {
    g.push({ t: 'box', x: bw[0], y: y + 0.3, z: bw[1], w, d: 0.1, h: 1.05, rot, c: '#8a6d4c', surf: { k: SURF.wood, s: 0, a: 0 }, detail: true })
  }
  // a shed or privy at the back of a deep garden
  if (!court && d > 6 && w > 4 && rng.chance(0.22)) {
    const sp = at(w / 2 - 1.3, d / 2 - 1.4)
    g.push({ t: 'box', x: sp[0], y: y + 0.3, z: sp[1], w: 2, d: 1.8, h: 2.1, rot, c: '#8a6d4c', surf: { k: SURF.wood, s: 0, a: 0 } })
    g.push({ t: 'gable', x: sp[0], y: y + 2.4, z: sp[1], w: 2.4, d: 2.2, h: 0.8, rot, c: rng.pick(ctx.pal.roofs) })
  }
  out.solids.push(...stamp(g, life, y))
  // washing on a line across the yard, a woodpile against the back wall (drawn as props: props.ts)
  if (d >= 3 && w >= 4.5 && rng.chance(ctx.culture === 'modern' || ctx.culture === 'future' ? 0.06 : 0.3)) {
    const p = at(rng.range(-w / 8, w / 8), rng.range(-d / 6, d / 6))
    out.spots.push({ slot: 'yard', x: p[0], z: p[1], r: -rot, life, culture: ctx.culture })
  }
  // grass and flowers on a lawn (props near the camera)
  if (!court) {
    for (let i = 0, n = Math.min(4, Math.round((w * d) / 25)); i < n; i++) {
      const p = at(rng.range(-w / 2 + 0.6, w / 2 - 0.6), rng.range(-d / 2 + 0.6, d / 2 - 0.6))
      out.spots.push({ slot: 'lawn', x: p[0], z: p[1], r: rng() * 6.28, life, culture: ctx.culture })
    }
  }
  // hens scratching in a garden or a back court, in all but the modern city
  if (d >= 3 && w >= 4 && ctx.culture !== 'modern' && ctx.culture !== 'future' && rng.chance(density >= 0.85 ? 0.08 : 0.2)) {
    const p = at(rng.range(-w / 4, w / 4), rng.range(-d / 5, d / 5))
    out.spots.push({ slot: 'hens', x: p[0], z: p[1], r: rng() * 6.28, life, culture: ctx.culture })
  }
  if (d >= 3.2 && w >= 4 && NORTH_YARD.includes(ctx.culture) && ctx.culture !== 'modern' && rng.chance(0.2)) {
    const p = at(-w / 2 + 1.2, d / 2 - 1.3)
    out.spots.push({ slot: 'woodpile', x: p[0], z: p[1], r: -rot, life, culture: ctx.culture })
  }
  // a tree in a garden: an apple or a pear, or a shade tree in a big one
  if (!court && d > 4.5 && w > 4 && rng.chance(d * w > 60 ? 0.6 : 0.35)) {
    const p = at(rng.range(-w / 4, w / 4), rng.range(0, d / 4))
    out.trees.push({ x: p[0], z: p[1], s: rng.range(0.55, 0.85), from: life.from, to: life.to, fruit: d * w < 120 })
  }
}

// --- the houses themselves ----------------------------------------------------------------------------

const ASHLAR = '#b7b1a6'
const BEAM = '#7a5a3e'

/** The tabernae of a Roman street front, bay by bay between dressed travertine jamb piers (Ostia, Trajan's Markets):
 * a worn threshold, a timber lintel, over it the rendered wall of the mezzanine with its small window (the pergula),
 * and in the opening a masonry counter with a marble top, boarded shutters drawn across, or the open shop. `q` is the
 * middle of the front, a little proud of the wall; the dark of the shops behind is the caller's. All chance comes
 * from the bay's place on the map, never the shared stream (later lots must not move). */
function tabernae(gd: (s: Solid) => void, q: V2, along: V2, front: V2, rot: number, y: number, fh: number, span: number, bays: number, wall: string, stone: string) {
  const bayW = span / bays, clear = bayW - 0.4
  const head = fh * 0.6, top = fh * 0.82
  const at = (u: number, f: number): V2 => [q[0] + along[0] * u + front[0] * f, q[1] + along[1] * u + front[1] * f]
  for (let i = 0; i <= bays; i++) {
    const [px, pz] = at(-span / 2 + bayW * i, 0.07)
    gd({ t: 'box', x: px, y, z: pz, w: 0.36, d: 0.52, h: fh * 0.88, rot, c: shade(stone, 0.98), surf: { k: SURF.masonry, s: MASONRY.ashlar, a: 0.44, b: 0.72 } })
    gd({ t: 'box', x: px, y, z: pz, w: 0.46, d: 0.6, h: 0.2, rot, c: shade(stone, 0.9), surf: { k: SURF.masonry, s: MASONRY.ashlar, a: 0.2, b: 0.6 } })
    gd({ t: 'box', x: px, y: y + fh * 0.88, z: pz, w: 0.5, d: 0.62, h: 0.13, rot, c: shade(stone, 1.03) })
  }
  for (let i = 0; i < bays; i++) {
    const u = -span / 2 + bayW * (i + 0.5)
    const [bx, bz] = at(u, 0)
    const kx = Math.round(bx * 2.3), kz = Math.round(bz * 2.3)
    const pick = cellNoise(kx, kz, 733), side = cellNoise(kx, kz, 739) < 0.5 ? -1 : 1
    // the threshold, grooved for the shutter boards, and the lintel beam
    const [tx, tz] = at(u, 0.16)
    gd({ t: 'box', x: tx, y, z: tz, w: clear, d: 0.62, h: 0.09, rot, c: shade(stone, 0.92), top: { k: SURF.paving, s: PAVING.marble, a: 0.6 } })
    const [lx, lz] = at(u, 0.05)
    gd({ t: 'box', x: lx, y: y + head, z: lz, w: clear + 0.1, d: 0.5, h: 0.2, rot, c: shade(BEAM, 0.9), surf: { k: SURF.wood } })
    // the mezzanine's wall over the lintel, and its window
    gd({ t: 'box', x: lx, y: y + head + 0.2, z: lz, w: clear, d: 0.47, h: top - head - 0.2, rot, c: shade(wall, 0.97 + cellNoise(kx, kz, 743) * 0.06), surf: { k: SURF.plaster } })
    if (top - head > 0.75 && clear > 1.3) {
      const [wx, wz] = at(u + side * clear * 0.12, 0.08)
      const wy = y + head + 0.2 + (top - head - 0.2) * 0.26
      gd({ t: 'box', x: wx, y: wy, z: wz, w: 0.52, d: 0.46, h: 0.44, rot, c: '#2a2422' })
      gd({ t: 'box', x: wx, y: wy - 0.07, z: wz, w: 0.66, d: 0.52, h: 0.07, rot, c: shade(stone, 0.96) })
    }
    if (pick < 0.36) {
      // a counter across most of the opening, its marble top proud of the masonry, the way in left at one side
      const cw = clear * 0.6
      const [cx, cz] = at(u + side * (clear - cw) / 2, 0.3)
      gd({ t: 'box', x: cx, y, z: cz, w: cw, d: 0.62, h: 0.86, rot, c: shade(wall, 0.9), surf: { k: SURF.masonry, s: MASONRY.brick, a: 0.07, b: 0.3 } })
      gd({ t: 'box', x: cx, y: y + 0.86, z: cz, w: cw + 0.1, d: 0.72, h: 0.07, rot, c: shade(stone, 1.02) })
    } else if (pick < 0.74) {
      // boarded shutters drawn across: all the way when the shop is shut, part of the way when it trades
      const shut = pick < 0.5 ? 1 : 0.42 + cellNoise(kx, kz, 751) * 0.3
      const sw = clear * shut
      // (the dark of the shop behind comes 0.25 m forward of `q`: the boards hang just in front of it)
      const [sx, sz] = at(u - side * (clear - sw) / 2, 0.29)
      gd({ t: 'box', x: sx, y: y + 0.09, z: sz, w: sw, d: 0.07, h: head - 0.09, rot, c: shade(BEAM, 0.78 + cellNoise(kx, kz, 757) * 0.3), surf: { k: SURF.wood } })
      // the boards' joints: a darker batten every two feet
      for (let b = 1; b * 0.56 < sw - 0.1; b++) {
        const [jx, jz] = at(u - side * (clear - sw) / 2 - sw / 2 + b * 0.56, 0.335)
        gd({ t: 'box', x: jx, y: y + 0.09, z: jz, w: 0.035, d: 0.02, h: head - 0.09, rot, c: shade(BEAM, 0.52) })
      }
    }
  }
}
const IRON = '#2f3134'
const PAINT = ['#a8432f', '#b8672e', '#8f3a2a']
// awnings of undyed linen, madder, ochre, woad and weld: muted, as plant-dyed cloth faded in the sun
const AWNINGS = ['#d8c8a8', '#a8573f', '#c9a46a', '#6f7f8f', '#8a8f5a', '#b98a6a']

/**
 * A house's relief: a string course at the first floor (a pale band, as on Nova Roma's insulae and a Georgian
 * terrace's stucco band), and on Roman and Byzantine houses the painted dado of red or yellow ochre at its foot
 * (as in Pompeii and Herculaneum). One thin box each, drawn up close only
 */
function trim(gd: (s: Solid) => Solid, c: V2, w: number, d: number, rot: number, y: number, floors: number, fh: number, wall: string, culture: Culture, terrace = false) {
  const southern = culture === 'roman' || culture === 'byzantine' || culture === 'greek'
  const painted = culture === 'roman' || culture === 'byzantine'
  if (floors >= 2 && culture !== 'prehistoric' && culture !== 'native_american' && culture !== 'mesoamerican' && culture !== 'east_asian') {
    const band = southern || culture === 'renaissance' || culture === 'early_modern' || culture === 'industrial' ? '#f1ebe0' : shade(wall, 0.86)
    gd({ t: 'box', x: c[0], y: y + fh - 0.05, z: c[1], w: w + (terrace ? 0 : 0.28), d: d + 0.28, h: 0.22, rot, c: band })
  }
  if (painted) {
    const dado = PAINT[Math.abs(Math.floor((c[0] * 7 + c[1] * 13))) % PAINT.length]
    gd({ t: 'box', x: c[0], y: y + 0.05, z: c[1], w: w + 0.06, d: d + 0.06, h: 1.15, rot, c: dado })
  }
}

function facade(style: number, floorH: number, base: number, bay = 3.2, stone = true): Surface {
  // a: floor height; b: bay width; style carries the base course: +10 if the wall stands on stone
  return { k: SURF.facade, s: style, a: floorH, b: bay, base, stoneBase: stone }
}

/**
 * One house on a lot (center c, frontage w along rot, depth d), its front facing `front`. Its parts all
 * stand on the ground at the lot's lowest corner.
 */
export function house(c: V2, w: number, d: number, rot: number, front: V2, ctx: DistrictCtx, ground: Ground, rng: Rng, info: HouseInfo = {}): Solid[] {
  const { pal, culture, d: district } = ctx
  const out: Solid[] = []
  const fp = footprintOf({ c, L: w, W: d, H: 0, rot, y: 0 })
  const y = ground.minUnder(fp) - 0.3
  const wealth = district.wealth ?? 0.4
  const floors = info.floors ?? floorsFor(ctx, rng)
  const fh = pal.floorHeight
  const H = floors * fh + rng.range(-0.3, 0.3)
  const wall = info.wall ?? rng.pick(pal.walls)
  const roof = rng.pick(pal.roofs)
  // a quarter of mansards has no flat roofs among them
  const flat = district.roof === 'flat' ? true : district.roof === 'mansard' || district.roof === 'stepped' || district.roof === 'pitched' ? false : rng() < pal.flatRoofs
  const g = (s: Solid) => { s.g = y; out.push(s); return s }
  // small things only drawn up close
  const gd = (s: Solid) => { s.detail = true; return g(s) }

  if (culture === 'prehistoric' || culture === 'native_american') return hut(c, w, d, rot, y, pal, culture, rng, g, out)

  const distFromCore = Math.hypot(c[0], c[1])
  // (a medieval town of the south is built from its own blueprints throughout: a plain generic block among them reads
  // as a house from another country)
  const southernMedieval = culture === 'medieval' && (ctx.biome === undefined || ctx.biome === 'mediterranean')
  const useCustomVernacular = culture === 'roman' || culture === 'byzantine' || southernMedieval ||
    (distFromCore < 1250 && (Boolean(info.trade) || floors >= 3 || rng() < 0.45))
  if (useCustomVernacular) {
    const builtYear = info.year ?? ctx.until ?? ctx.d.from ?? 0
    // A long-lived lot is not rebuilt in the plan, but its house was, over the centuries: draw it as it stood at the
    // end of the era being generated (both medieval lots and classical Roman infill lots whose `from` begins at
    // `-100000` or `-27` BCE and stand into the High Empire).
    const eraEnd = info.until !== undefined && info.until < ALWAYS
      ? info.until - 1
      : (ctx.until !== undefined && ctx.until < ALWAYS ? ctx.until - 1 : builtYear)
    let seenYear = builtYear
    if (southernMedieval) {
      seenYear = Math.max(builtYear, eraEnd)
    } else if (culture === 'roman' || culture === 'byzantine') {
      const target = Math.max(builtYear, eraEnd)
      seenYear = target > 409 ? 409 : target < -550 ? Math.max(-550, Math.min(409, eraEnd)) : target
    }
    const vernacularCtx = {
      c,
      w,
      d,
      rot,
      front,
      y,
      year: seenYear,
      floors,
      floorH: fh,
      wealth,
      density: district.density ?? 0.85,
      use: district.use ?? 'residential',
      trade: info.trade,
      shop: !!info.shop,
      terrace: !!info.terrace,
      wallColor: wall,
      roofColor: roof,
      pal,
      culture,
      districtCtx: ctx,
      ground,
      rng,
      info,
    }
    const gated = culture === 'roman' || culture === 'byzantine'
    const qualityCtx = (blueprintId?: string) => ({ culture, floors, w, d, y, c, districtId: district.id, blueprintId })
    let firstRejected: { solids: Solid[]; blueprintId: string } | null = null
    const customVernacular = tinyGladeArtDB.buildVernacularHouse(vernacularCtx, gated ? (solids, blueprintId) => {
      const report = reportRomanVernacularQuality(solids, qualityCtx(blueprintId))
      const passed = !report.applicable || report.passed
      if (!passed && !firstRejected) firstRejected = { solids, blueprintId }
      return passed
    } : undefined)
    // every matching blueprint failed on this lot: report the first one's defects rather than emit a weaker house
    if (!customVernacular && firstRejected) {
      const rejected = firstRejected as { solids: Solid[]; blueprintId: string }
      assertRomanVernacularQuality(rejected.solids, qualityCtx(rejected.blueprintId))
    }
    if (customVernacular && customVernacular.solids.length > 0) {
      // Keep every solid from a matched blueprint. Detail flags remain intact for the near/far chunk pipeline
      // to simplify distant geometry without degrading the complete near-camera model.
      // The modelled structure is streamed in when its chunk comes close; at distance one hull with shader-drawn windows
      // stands for the whole house, so a city of insulae costs a box and a roof each until it is looked at.
      for (const s of customVernacular.solids) {
        s.g = y
        if (!s.detail) s.lod = 'near'
        out.push(s)
      }
      const hullStyle = facadeStyle(culture, floors, wealth, rng, ctx.biome)
      // a blueprint that is not house-shaped (a tower over a low wing) says what stands for it at distance
      const hull = customVernacular.farHull?.length
        ? customVernacular.farHull
        : distantHull(customVernacular.solids, c, w, d, rot, y, floors * fh, wall, roof, facade(hullStyle, fh, y, 3.2, true), culture)
      for (const s of hull) {
        s.g = y
        s.lod = 'far'
        out.push(s)
      }
      if (customVernacular.chimneys) {
        for (const [cx, cy, cz] of customVernacular.chimneys) {
          chimneyTops.push(cx, cy, cz)
        }
      }
      if (customVernacular.plants) housePlants.push(...customVernacular.plants)
      return out
    }
  }

  const modern = culture === 'modern' || culture === 'future' || culture === 'industrial'
  const style = facadeStyle(culture, floors, wealth, rng, ctx.biome)
  const surf = facade(style, fh, y, modern ? 3.6 : 3.2, !modern || rng.chance(0.3))
  const tiles: Surface = { k: SURF.roof, s: roofStyle(culture), a: 0.5 }

  // a rich ancient or Mediterranean house turns inward around a courtyard (atrium, peristyle, patio); a Roman insula
  // of three to five storeys stands round its light well (Ostia's Casa di Diana, the Ara Coeli block), its roofs a
  // square ring from above
  const insula = (culture === 'roman' || culture === 'byzantine') && floors >= 3 && w >= 13 && d >= 13
  // a Chinese house is a compound of halls round a court (the Tang courtyard house, later the siheyuan)
  const compound = culture === 'east_asian' && floors <= 2 && w >= 10 && d >= 10
  const courtyard = insula || compound || (wealth > 0.65 && floors <= 2 && w > 12 && d > 12 && !modern)
  if (courtyard) {
    const t = Math.min(w, d) * (insula ? 0.34 : 0.3)
    const parts: [number, number, number, number][] = [[0, -d / 2 + t / 2, w, t], [0, d / 2 - t / 2, w, t], [-w / 2 + t / 2, 0, t, d - 2 * t], [w / 2 - t / 2, 0, t, d - 2 * t]]
    for (const [u, v, pw, pd] of parts) {
      const q = rotate([u, v], rot)
      const x = c[0] + q[0], z = c[1] + q[1]
      g({ t: 'box', x, y, z, w: pw, d: pd, h: H, rot, c: wall, surf })
      if (!flat) roofOver(g, x, y + H, z, pw, pd, rot, roof, tiles, culture, rng, true)
      else parapet(g, x, y + H, z, pw, pd, rot, wall)
    }
    doorway(gd, c, w, d, rot, front, y, ground, ctx, rng, false)
    trim(gd, c, w, d, rot, y, floors, fh, wall, culture)
    if (insula) {
      // the tabernae along the street front: warm recessed plaster backing, travertine piers, braced tiled pent roof
      const along: V2 = [Math.cos(rot), Math.sin(rot)]
      const q: V2 = [c[0] + front[0] * (d / 2 + 0.22), c[1] + front[1] * (d / 2 + 0.22)]
      gd({ t: 'box', x: q[0], y, z: q[1], w: w * 0.9, d: 0.45, h: fh * 0.82, rot, c: shade(wall, 0.56), surf: { k: SURF.plaster, s: PLASTER.limewash } })
      tabernae(gd, q, along, front, rot, y, fh, w * 0.9, Math.max(3, Math.round(w / 3.4)), wall, pal.stone)
      const b: V2 = [c[0] + front[0] * (d / 2 + 0.9), c[1] + front[1] * (d / 2 + 0.9)]
      const nBraces = Math.max(2, Math.round(w / 3.2))
      for (let bi = 0; bi < nBraces; bi++) {
        const bu = -w * 0.40 + (nBraces === 1 ? 0 : (bi / (nBraces - 1)) * w * 0.80)
        const bx = c[0] + along[0] * bu + front[0] * (d / 2 + 0.58)
        const bz = c[1] + along[1] * bu + front[1] * (d / 2 + 0.58)
        gd({ t: 'box', x: bx, y: y + fh * 0.84, z: bz, w: 0.14, d: 0.92, h: 0.18, rot, c: shade(BEAM, 0.82), surf: { k: SURF.wood } })
      }
      gd({ t: 'box', x: b[0], y: y + fh * 1.02, z: b[1], w: w * 0.92, d: 1.56, h: 0.2, rot, c: BEAM, surf: { k: SURF.wood } })
      gd({ t: 'gable', x: b[0], y: y + fh * 1.02 + 0.2, z: b[1], w: w * 0.92, d: 1.56, h: 0.42, rot, c: roof, surf: tiles })
      if (rng.chance(0.75)) {
        const by = y + fh * 2
        gd({ t: 'box', x: b[0], y: by, z: b[1], w: w * rng.range(0.45, 0.78), d: 1.25, h: 0.22, rot, c: BEAM })
        gd({ t: 'box', x: b[0] + front[0] * 0.55, y: by + 0.22, z: b[1] + front[1] * 0.55, w: w * 0.45, d: 0.1, h: 0.92, rot, c: BEAM })
      }
      // the lightwell itself: a paved court with a stone fountain/cistern basin at the centre
      const cw = w - 2 * t - 0.6, cd = d - 2 * t - 0.6
      g({ t: 'box', x: c[0], y: y + 0.1, z: c[1], w: cw, d: cd, h: 0.2, rot, c: '#cfc3ad', surf: { k: SURF.paving, s: PAVING.marble, a: 0.8 } })
      if (cw > 3.5 && cd > 3.5) {
        gd({ t: 'cyl', x: c[0], y: y + 0.3, z: c[1], r: 0.85, h: 0.75, seg: 10, c: pal.stone })
        gd({ t: 'cyl', x: c[0], y: y + 0.5, z: c[1], r: 0.65, h: 0.58, seg: 10, c: '#5f9fb5' })
      }
      return out
    }
    // the court: a garden with a marble-rimmed impluvium pool or fountain, and a painted peristyle colonnade round it
    const cw = w - 2 * t - 1, cd = d - 2 * t - 1
    // (a Chinese court is paved in grey brick, with a tree or a pot of flowers; a Mediterranean one a garden with a pool)
    g({ t: 'box', x: c[0], y: y + 0.15, z: c[1], w: cw, d: cd, h: 0.2, rot, c: compound ? '#a9a59c' : pal.grass, top: compound ? { k: SURF.paving, s: PAVING.brick, a: 0.4 } : undefined })
    if (!compound && cw > 4.5 && cd > 4.5) {
      g({ t: 'box', x: c[0], y: y + 0.22, z: c[1], w: cw * 0.46, d: cd * 0.42, h: 0.24, rot, c: pal.marble })
      g({ t: 'box', x: c[0], y: y + 0.26, z: c[1], w: cw * 0.38, d: cd * 0.34, h: 0.22, rot, c: '#5f9fb5' })
    }
    if (wealth > 0.72 && cw > 5.5 && cd > 5.5) {
      const n = Math.max(3, Math.round(cw / 2.8))
      const paint = culture === 'roman' || culture === 'byzantine' ? '#a8432f' : undefined
      for (let i = 0; i < n; i++) for (const sv of [-1, 1]) {
        const q = rotate([-cw / 2 + 0.6 + ((cw - 1.2) * i) / (n - 1), sv * (cd / 2 - 0.6)], rot)
        // red-lacquered timber posts round a Chinese court, stone columns (painted red at the foot in Rome) round a peristyle
        g({ t: 'column', x: c[0] + q[0], y, z: c[1] + q[1], r: 0.22, h: fh * 0.95, order: culture === 'east_asian' ? 'plain' : 'tuscan', c: culture === 'east_asian' ? '#8f2f22' : pal.marble, paint })
      }
    }
    return out
  }

  // the body of the house; the shader draws doors only on modern fronts, the rest get a real doorway
  g({ t: 'box', x: c[0], y, z: c[1], w, d, h: H, rot, c: wall, surf: modern ? { ...surf, front: frontEdge(rot, front) } : surf })
  if (!modern) doorway(gd, c, w, d, rot, front, y, ground, ctx, rng, !!info.shop)
  if (!modern || culture === 'industrial') trim(gd, c, w, d, rot, y, floors, fh, wall, culture, !!info.terrace)

  // shops on the ground floor of busy streets (and under multi-storey Roman insulae): warm recessed plaster & braced pent roof / pitched awning
  if (info.shop || ((culture === 'roman' || culture === 'byzantine') && floors >= 3)) {
    const along: V2 = [Math.cos(rot), Math.sin(rot)]
    const q: V2 = [c[0] + front[0] * (d / 2 + 0.25), c[1] + front[1] * (d / 2 + 0.25)]
    gd({ t: 'box', x: q[0], y, z: q[1], w: w * 0.92, d: 0.5, h: fh * 0.82, rot, c: shade(wall, 0.58), surf: { k: SURF.plaster, s: PLASTER.limewash } })
    const b: V2 = [c[0] + front[0] * (d / 2 + 0.9), c[1] + front[1] * (d / 2 + 0.9)]
    const nBraces = Math.max(2, Math.round(w / 3.2))
    for (let bi = 0; bi < nBraces; bi++) {
      const bu = -w * 0.38 + (nBraces === 1 ? 0 : (bi / (nBraces - 1)) * w * 0.76)
      const bx = c[0] + along[0] * bu + front[0] * (d / 2 + 0.56)
      const bz = c[1] + along[1] * bu + front[1] * (d / 2 + 0.56)
      gd({ t: 'box', x: bx, y: y + fh * 0.82, z: bz, w: 0.13, d: 0.88, h: 0.16, rot, c: shade(BEAM, 0.82), surf: { k: SURF.wood } })
    }
    if (culture === 'roman' || culture === 'byzantine') {
      // stone jamb piers between the tabernae and a terracotta pent roof on wooden brackets
      tabernae(gd, q, along, front, rot, y, fh, w * 0.9, Math.max(2, Math.round(w / 3.6)), wall, pal.stone)
      gd({ t: 'box', x: b[0], y: y + fh * 1.02, z: b[1], w: w * 0.9, d: 1.56, h: 0.2, rot, c: BEAM, surf: { k: SURF.wood } })
      gd({ t: 'gable', x: b[0], y: y + fh * 1.02 + 0.2, z: b[1], w: w * 0.9, d: 1.56, h: 0.38, rot, c: roof, surf: tiles })
    } else {
      const cloth: Surface = { k: SURF.cloth }
      gd({ t: 'box', x: b[0], y: y + fh * 0.94, z: b[1], w: w * 0.8, d: 0.12, h: 0.12, rot, c: shade(BEAM, 0.86), surf: { k: SURF.wood } })
      gd({ t: 'gable', x: b[0], y: y + fh * 0.94, z: b[1], w: w * 0.8, d: 1.4, h: 0.34, rot, c: rng.pick(AWNINGS), surf: cloth })
    }
  }

  if (modern) {
    if (floors > 6 && rng.chance(0.4)) {
      g({ t: 'box', x: c[0], y: y + H, z: c[1], w: w * 0.72, d: d * 0.72, h: fh * rng.int(1, 3), rot, c: shade(wall, 1.04), surf: { ...surf, base: y + H } })
    }
    if (district.roof === 'mansard' && !flat) {
      // a Paris block: the balconies of wrought iron along the second and fifth floors, a mansard of zinc
      if (floors >= 5 && culture === 'industrial') {
        for (const f of [2, 5]) {
          if (f >= floors) continue
          const b: V2 = [c[0] + front[0] * (d / 2 + 0.35), c[1] + front[1] * (d / 2 + 0.35)]
          gd({ t: 'box', x: b[0], y: y + fh * f, z: b[1], w: w * 0.96, d: 0.7, h: 0.18, rot, c: shade(wall, 0.9) })
          gd({ t: 'box', x: b[0] + front[0] * 0.3, y: y + fh * f + 0.18, z: b[1] + front[1] * 0.3, w: w * 0.96, d: 0.06, h: 0.95, rot, c: IRON })
        }
      }
      mansard(g, gd, c, w, d, rot, y + H, fh, roof, wall, front, rng)
    } else if (culture === 'industrial' && !flat) {
      // a mansard or a pitched slate roof with chimneys
      roofOver(g, c[0], y + H, c[1], w, d, rot, roof, { k: SURF.roof, s: ROOF.slate, a: 0.4 }, culture, rng, false)
      chimneys(g, c, w, d, rot, y + H, wall, rng)
    } else {
      // the projecting cornice of a 19th-century store or tenement: brownstone, or iron painted dark
      if (culture === 'industrial') gd({ t: 'box', x: c[0], y: y + H - 0.45, z: c[1], w: w + 0.5, d: d + 0.5, h: 0.45, rot, c: rng.pick(['#d8cfbf', '#5a4a3e', '#8a6a52', '#cfc6b4']) })
      parapet(g, c[0], y + H, c[1], w, d, rot, shade(wall, 0.92))
      if (rng.chance(0.5)) g({ t: 'box', x: c[0] + rng.range(-w / 5, w / 5), y: y + H, z: c[1], w: Math.min(4, w * 0.3), d: Math.min(4, d * 0.3), h: 2.2, rot, c: '#9a9da2' })
    }
    return out
  }

  if (flat) {
    // flat roofs are terraces: a parapet, a stair hut, and often a pergola with a vine
    parapet(g, c[0], y + H, c[1], w, d, rot, shade(wall, 0.95))
    if (rng.chance(0.3)) g({ t: 'box', x: c[0] + rng.range(-w / 4, w / 4), y: y + H, z: c[1], w: Math.min(3.5, w * 0.3), d: Math.min(3.5, d * 0.3), h: 2.4, rot, c: wall, surf: { ...surf, base: y + H } })
    if (rng.chance(0.25)) pergola(g, c, w, d, rot, y + H, rng)
    // the life of a flat roof: storage jars, a mat of drying figs or grain, an awning against the sun (Builders of
    // Greece's and the Near East's roofs)
    const at = (u: number, v: number): V2 => { const q = rotate([u, v], rot); return [c[0] + q[0], c[1] + q[1]] }
    if (rng.chance(0.4)) for (let i = 0, n = rng.int(2, 4); i < n; i++) {
      const p = at(rng.range(-w / 3, w / 3), rng.range(-d / 3, d / 3))
      gd({ t: 'cyl', x: p[0], y: y + H + 0.12, z: p[1], r: 0.26, r2: 0.16, h: 0.7, seg: 6, c: rng.pick(['#b8603a', '#c9825c', '#a8573f']) })
    }
    if (rng.chance(0.3)) {
      const p = at(rng.range(-w / 5, w / 5), rng.range(-d / 5, d / 5))
      gd({ t: 'box', x: p[0], y: y + H + 0.12, z: p[1], w: Math.min(2.4, w * 0.35), d: Math.min(1.6, d * 0.3), h: 0.05, rot: rot + rng.range(-0.3, 0.3), c: rng.pick(['#c9a46a', '#a8573f', '#d8c8a8', '#8a8f5a', '#7a5a3e']) })
    }
    if (rng.chance(0.18) && w > 5 && d > 5) {
      const p = at(rng.range(-w / 6, w / 6), rng.range(-d / 6, d / 6))
      const corners = [[-1.2, -1], [1.2, -1], [1.2, 1], [-1.2, 1]].map(([du, dv]) => { const q = rotate([du, dv], rot); return [p[0] + q[0], p[1] + q[1]] })
      for (const q of corners) gd({ t: 'box', x: q[0], y: y + H + 0.12, z: q[1], w: 0.1, d: 0.1, h: 2.0, rot, c: BEAM })
      gd({ t: 'box', x: p[0], y: y + H + 2.1, z: p[1], w: 2.7, d: 2.3, h: 0.06, rot, c: rng.pick(AWNINGS) })
    }
  } else {
    // (an Italian and Mediterranean form: not in the north's towns)
    const southern = ctx.biome === 'mediterranean' || ctx.biome === 'desert'
    const loggia = southern && floors >= 2 && rng.chance(culture === 'roman' || culture === 'greek' ? 0.28 : 0.12) && w > 7
    if (loggia) {
      // an open top floor under the roof, on columns (painted at the foot, as in the Ancient Empire houses)
      const n = Math.max(2, Math.round(w / 3))
      const paint = rng.pick(PAINT)
      for (let i = 0; i < n; i++) {
        const q = rotate([-w / 2 + 0.4 + ((w - 0.8) * i) / (n - 1), front[0] * 0 + 0], rot)
        const f: V2 = [c[0] + q[0] + front[0] * (d / 2 - 0.4), c[1] + q[1] + front[1] * (d / 2 - 0.4)]
        g({ t: 'column', x: f[0], y: y + H, z: f[1], r: 0.2, h: fh * 0.9, order: 'tuscan', c: pal.marble, top: { k: SURF.plain }, paint })
      }
      g({ t: 'box', x: c[0] - front[0] * 0.8, y: y + H, z: c[1] - front[1] * 0.8, w, d: d - 1.8, h: fh * 0.9, rot, c: wall, surf: { ...surf, base: y + H } })
      roofOver(g, c[0], y + H + fh * 0.9, c[1], w, d, rot, roof, tiles, culture, rng, true)
    } else if (district.roof === 'mansard') {
      mansard(g, gd, c, w, d, rot, y + H, fh, roof, wall, front, rng)
    } else if (district.roof === 'stepped') {
      steppedGable(g, gd, c, w, d, rot, front, y + H, wall, roof, tiles, rng)
    } else {
      roofOver(g, c[0], y + H, c[1], w, d, rot, roof, tiles, culture, rng, !info.terrace && culture !== 'medieval' && culture !== 'renaissance' && culture !== 'early_modern', !!info.terrace, southern)
    }
    if ((culture === 'medieval' || culture === 'early_modern' || culture === 'renaissance') && district.roof !== 'mansard' && district.roof !== 'stepped') chimneys(g, c, w, d, rot, y + H, wall, rng)
  }
  // a wooden balcony on an upper floor (the maeniana of Roman insulae, the gallerie of later houses)
  if (floors >= 3 && rng.chance(culture === 'roman' || culture === 'byzantine' ? 0.65 : 0.3)) {
    const b: V2 = [c[0] + front[0] * (d / 2 + 0.6), c[1] + front[1] * (d / 2 + 0.6)]
    const by = y + fh * rng.int(1, floors - 1)
    gd({ t: 'box', x: b[0], y: by, z: b[1], w: w * rng.range(0.4, 0.8), d: 1.2, h: 0.22, rot, c: BEAM })
    gd({ t: 'box', x: b[0] + front[0] * 0.55, y: by + 0.22, z: b[1] + front[1] * 0.55, w: w * 0.4, d: 0.08, h: 0.9, rot, c: BEAM })
  }
  return out
}

/**
 * A house as it is drawn far away: its walls as one block in its main wall colour, windows drawn by the facade shader,
 * under one roof in its main roof colour (a flat cap where it has no pitched roof).
 */
function distantHull(parts: Solid[], c: V2, w: number, d: number, rot: number, y: number, wallH: number, wall: string, roof: string, surf: Surface, culture: Culture): Solid[] {
  let top = y + wallH, wallArea = 0, roofArea = 0, wallColor = wall, roofColor = roof
  // the main roof's form and the way its ridge runs, so a far quarter keeps its mix of gables and hips
  let mainRoof: Solid | null = null
  for (const p of parts) {
    if (p.detail || p.t === 'ext') continue
    top = Math.max(top, p.y + p.h)
    if (p.t === 'gable' || p.t === 'hip') {
      if (p.w * p.d > roofArea) { roofArea = p.w * p.d; roofColor = p.c; mainRoof = p }
    } else if ((p.t === 'box' || p.t === 'bevel') && p.h > wallH * 0.2) {
      const area = Math.max(p.w, p.d) * p.h
      if (area > wallArea) { wallArea = area; wallColor = p.c }
    }
  }
  const hull: Solid[] = [{ t: 'box', x: c[0], y, z: c[1], w, d, h: wallH, rot, c: wallColor, surf, lod: 'far' }]
  const tiles: Surface = { k: SURF.roof, s: roofStyle(culture), a: 0.5 }
  if (roofArea > 0 && mainRoof && (mainRoof.t === 'gable' || mainRoof.t === 'hip')) {
    const rise = Math.max(0.7, Math.min(3.2, top - y - wallH))
    // a gable's ridge runs along its local x: along the lot's width, or across it
    const along = Math.abs(Math.cos((mainRoof.rot ?? 0) - rot)) > 0.7
    const rw = along ? w + 0.5 : d + 0.5, rd = along ? d + 0.5 : w + 0.5
    const rr = along ? rot : rot + Math.PI / 2
    if (mainRoof.t === 'gable') hull.push({ t: 'gable', x: c[0], y: y + wallH, z: c[1], w: rw, d: rd, h: rise, rot: rr, c: roofColor, c2: wallColor, surf: tiles, lod: 'far' })
    else hull.push({ t: 'hip', x: c[0], y: y + wallH, z: c[1], w: rw, d: rd, h: rise, rot: rr, c: roofColor, surf: tiles, lod: 'far' })
  } else if (culture === 'roman' || culture === 'byzantine' || culture === 'medieval' || culture === 'renaissance') {
    // Never leave Roman or Medieval far-LOD houses as bare flat-topped beige boxes; crown them with a low pitched tile hip roof.
    const along = w >= d
    const rw = along ? w + 0.45 : d + 0.45, rd = along ? d + 0.45 : w + 0.45
    const rr = along ? rot : rot + Math.PI / 2
    const rise = Math.max(0.85, Math.min(2.6, Math.min(w, d) * 0.22))
    hull.push({ t: 'hip', x: c[0], y: y + wallH, z: c[1], w: rw, d: rd, h: rise, rot: rr, c: roofColor, surf: tiles, lod: 'far' })
  } else {
    hull.push({ t: 'box', x: c[0], y: y + wallH, z: c[1], w: w + 0.2, d: d + 0.2, h: 0.35, rot, c: shade(wallColor, 0.92), lod: 'far' })
  }
  return hull
}

function frontEdge(rot: number, front: V2): number {
  // box edges (see solids.corners): 0 faces local -z, 1 +x, 2 +z, 3 -x
  const local = rotate(front, -rot)
  if (Math.abs(local[0]) > Math.abs(local[1])) return local[0] > 0 ? 1 : 3
  return local[1] > 0 ? 2 : 0
}

function facadeStyle(culture: Culture, floors: number, wealth: number, rng: Rng, biome?: string): number {
  const north = biome === 'temperate' || biome === 'continental' || biome === 'boreal'
  switch (culture) {
    case 'roman': case 'byzantine': return floors >= 3 ? FACADE.insula : FACADE.domus
    case 'greek': case 'levantine': return FACADE.greek
    case 'egyptian': case 'mesopotamian': case 'persian': case 'islamic': case 'ottoman': case 'indian': return FACADE.mudbrick
    case 'east_asian': return FACADE.lattice
    case 'medieval': return north && rng.chance(0.45) ? FACADE.timber : FACADE.townhouse
    case 'renaissance': return north && rng.chance(0.25) ? FACADE.timber : FACADE.townhouse
    case 'early_modern': return FACADE.townhouse
    case 'industrial': return FACADE.townhouse
    case 'modern': return floors > 8 || wealth > 0.8 ? FACADE.office : FACADE.townhouse
    case 'future': return FACADE.office
    default: return FACADE.domus
  }
}

function roofStyle(culture: Culture): number {
  switch (culture) {
    case 'medieval': return ROOF.terracotta
    case 'east_asian': return ROOF.slate
    case 'prehistoric': case 'native_american': return ROOF.thatch
    default: return ROOF.terracotta
  }
}

type Emit = (s: Solid) => Solid

/** a low tiled roof with eaves: hipped for the ancient and Mediterranean houses, gabled further north */
function roofOver(g: Emit, x: number, y: number, z: number, w: number, d: number, rot: number, color: string, tiles: Surface, culture: Culture, rng: Rng, hip: boolean, terrace = false, southern = false) {
  // a terrace house's roof runs along the street from party wall to party wall, so a row reads as one long roof
  const eave = 0.45
  const along = terrace || w >= d
  const span = Math.min(w, d)
  // (the steep roof is the north's, for rain and snow: a medieval town of the south keeps the low Roman pitch)
  const pitch = culture === 'industrial' || (culture === 'medieval' && !southern) ? 0.55 : culture === 'east_asian' ? 0.3 : culture === 'medieval' ? 0.3 : 0.24
  // the eave board: a thin course under the tiles, like the Ancient Empire roofs' trim
  const side = terrace ? 0.01 : eave
  g({ t: 'box', x, y: y - 0.05, z, w: w + side * 2, d: d + eave * 2, h: 0.18, rot, c: shade(color, 0.7), surf: { k: SURF.plain }, detail: true })
  g({
    t: hip ? 'hip' : 'gable', x, y: y + 0.13, z, w: (along ? w + side * 2 : d + eave * 2), d: (along ? d + eave * 2 : w + side * 2),
    h: span * pitch + 0.3, rot: along ? rot : rot + Math.PI / 2, c: color, surf: tiles, top: { k: SURF.facade, s: 0, a: 3, b: 3, base: y },
  })
  void rng
}

function parapet(g: Emit, x: number, y: number, z: number, w: number, d: number, rot: number, color: string) {
  const t = 0.3, h = 0.8
  const cs = Math.cos(rot), sn = Math.sin(rot)
  const at = (u: number, v: number): [number, number] => [x + u * cs - v * sn, z + u * sn + v * cs]
  for (const [u, v, pw, pd] of [[0, -d / 2 + t / 2, w, t], [0, d / 2 - t / 2, w, t], [-w / 2 + t / 2, 0, t, d], [w / 2 - t / 2, 0, t, d]] as const) {
    const [px, pz] = at(u, v)
    g({ t: 'box', x: px, y, z: pz, w: pw, d: pd, h, rot, c: color, detail: true })
  }
  // the terrace floor
  g({ t: 'box', x, y, z, w: w - 0.2, d: d - 0.2, h: 0.12, rot, c: '#cfc6b6', surf: { k: SURF.paving, s: 1, a: 0.8 } })
}

function pergola(g: Emit, c: V2, w: number, d: number, rot: number, y: number, rng: Rng) {
  const pw = Math.min(5, w * 0.5), pd = Math.min(4, d * 0.5)
  const cs = Math.cos(rot), sn = Math.sin(rot)
  const ox = rng.range(-w / 6, w / 6)
  for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const uu = ox + (u * pw) / 2, vv = (v * pd) / 2
    g({ t: 'box', x: c[0] + uu * cs - vv * sn, y, z: c[1] + uu * sn + vv * cs, w: 0.18, d: 0.18, h: 2.3, rot, c: BEAM, detail: true })
  }
  const cx = c[0] + ox * cs, cz = c[1] + ox * sn
  g({ t: 'box', x: cx, y: y + 2.3, z: cz, w: pw + 0.4, d: pd + 0.4, h: 0.12, rot, c: BEAM, detail: true })
  // the vine over it
  g({ t: 'box', x: cx, y: y + 2.42, z: cz, w: pw * 0.9, d: pd * 0.85, h: 0.35, rot, c: '#6f8a3e', surf: { k: SURF.foliage } })
}

/**
 * A mansard (Paris from Mansart to Haussmann): a steep lower slope of slate or zinc a storey high, its dormers in a row
 * over the windows, a low slope on top, and the tall stacks of the party walls at the ends
 */
function mansard(g: Emit, gd: Emit, c: V2, w: number, d: number, rot: number, y: number, fh: number, roof: string, wall: string, front: V2, rng: Rng) {
  const inset = Math.min(1.5, Math.min(w, d) * 0.16)
  const h1 = fh * 0.95
  const tiles: Surface = { k: SURF.roof, s: ROOF.slate, a: 0.35 }
  // the cornice the roof stands on
  g({ t: 'box', x: c[0], y: y - 0.1, z: c[1], w: w + 0.5, d: d + 0.5, h: 0.32, rot, c: shade(wall, 0.92), surf: { k: SURF.plain }, detail: true })
  g({ t: 'frustum', x: c[0], y: y + 0.2, z: c[1], w: w + 0.1, d: d + 0.1, w2: w - inset * 2, d2: d - inset * 2, h: h1, rot, c: roof, surf: tiles })
  const top = y + 0.2 + h1
  const tw = w - inset * 2, td = d - inset * 2
  const along = tw >= td
  g({ t: 'hip', x: c[0], y: top, z: c[1], w: along ? tw : td, d: along ? td : tw, h: Math.min(tw, td) * 0.18 + 0.2, rot: along ? rot : rot + Math.PI / 2, c: shade(roof, 1.08), surf: tiles })
  // dormers on the street slope, one over each bay
  const n = Math.max(1, Math.floor(w / 3.4))
  const out = inset * 0.55
  for (let i = 0; i < n; i++) {
    const u = -w / 2 + (w / n) * (i + 0.5)
    const q = rotate([u, 0], rot)
    const p: V2 = [c[0] + q[0] + front[0] * (d / 2 - out), c[1] + q[1] + front[1] * (d / 2 - out)]
    gd({ t: 'box', x: p[0], y: y + 0.35, z: p[1], w: 1.05, d: 1.1, h: h1 * 0.62, rot, c: shade(wall, 1.04) })
    gd({ t: 'box', x: p[0] + front[0] * 0.56, y: y + 0.55, z: p[1] + front[1] * 0.56, w: 0.62, d: 0.04, h: h1 * 0.4, rot, c: '#3b4048' })
    gd({ t: 'gable', x: p[0], y: y + 0.35 + h1 * 0.62, z: p[1], w: 1.0, d: 1.25, h: 0.45, rot: rot + Math.PI / 2, c: roof })
  }
  // the party-wall stacks, at the two ends of the block, with their clay pots
  for (const sv of [-1, 1]) {
    if (!rng.chance(0.85)) continue
    const q = rotate([sv * (w / 2 - 0.45), rng.range(-d / 6, d / 6)], rot)
    const sh = h1 + Math.min(tw, td) * 0.18 + rng.range(0.9, 1.6)
    g({ t: 'box', x: c[0] + q[0], y: y + 0.2, z: c[1] + q[1], w: 0.75, d: Math.min(d * 0.45, 4.2), h: sh, rot, c: shade(wall, 0.9), surf: { k: SURF.masonry, s: MASONRY.brick, a: 0.2, b: 0.5 }, detail: true })
    gd({ t: 'box', x: c[0] + q[0], y: y + 0.2 + sh, z: c[1] + q[1], w: 0.5, d: Math.min(d * 0.4, 3.6), h: 0.35, rot, c: '#b0623f' })
  }
}

/**
 * A Dutch house's roof (New Amsterdam, after the Castello plan): steep, its ridge running back from the street so the
 * gable faces it, and the gable's brick front stepped up to the ridge (a trapgevel), with an anchor-iron date and a
 * chimney on the ridge
 */
function steppedGable(g: Emit, gd: Emit, c: V2, w: number, d: number, rot: number, front: V2, y: number, wall: string, roof: string, tiles: Surface, rng: Rng) {
  const roofH = Math.min(w * 0.95, 7.5)
  g({ t: 'gable', x: c[0], y, z: c[1], w: d + 0.2, d: w + 0.3, h: roofH, rot: rot + Math.PI / 2, c: roof, surf: tiles })
  const n = Math.max(3, Math.round(roofH / 1.4))
  for (const side of [1, -1]) {
    const f: V2 = [c[0] + front[0] * side * (d / 2 + 0.12), c[1] + front[1] * side * (d / 2 + 0.12)]
    for (let k = 0; k < n; k++) {
      const ww = w * (1 - k / n) + 0.15
      const hh = roofH / n
      g({ t: 'box', x: f[0], y: y + k * hh - 0.05, z: f[1], w: ww, d: 0.55, h: hh + 0.35, rot, c: wall })
    }
    // the top step's little pediment
    gd({ t: 'box', x: f[0], y: y + roofH, z: f[1], w: Math.max(0.6, w / n), d: 0.55, h: 0.6, rot, c: shade(wall, 0.92) })
  }
  if (rng.chance(0.7)) {
    const q = rotate([0, rng.range(-d / 4, d / 4)], rot)
    gd({ t: 'box', x: c[0] + q[0], y: y + roofH * 0.7, z: c[1] + q[1], w: 0.8, d: 0.8, h: roofH * 0.55, rot, c: shade(wall, 0.85) })
  }
}

/** the tops of the chimneys that smoke, x, y, z each, gathered while a house is built (place() takes them) */
const chimneyTops: number[] = []
/** the plants the last house's blueprint asked for, taken with its lifetime by districtHouses */
const housePlants: { kind: string; x: number; y: number; z: number; r: number; s: number }[] = []

function chimneys(g: Emit, c: V2, w: number, d: number, rot: number, y: number, wall: string, rng: Rng) {
  const n = rng.int(0, 2)
  for (let i = 0; i < n; i++) {
    const q = rotate([rng.range(-w / 3, w / 3), rng.range(-d / 4, d / 4)], rot)
    const h = Math.min(w, d) * 0.45 + 1.6
    g({ t: 'box', x: c[0] + q[0], y, z: c[1] + q[1], w: 0.7, d: 0.7, h, rot, c: shade(wall, 0.85), surf: { k: SURF.masonry, s: MASONRY.brick, a: 0.25, b: 0.5 }, detail: true })
    // restrained domestic hearth smoke (~1 in 10 chimneys lit so roofs never drown in haze)
    if (rng.chance(0.10)) chimneyTops.push(c[0] + q[0], y + h + 0.3, c[1] + q[1])
  }
}

/** Round and oval Italic capanne of fieldstone plinth, warm lime-daub plaster, exposed timber posts,
 * projecting porch eaves, recessed hearth doorway, and 2-tier overhanging bundled-reed thatch. */
function hut(c: V2, w: number, d: number, rot: number, y: number, pal: Palette, culture: Culture, rng: Rng, g: Emit, out: Solid[]): Solid[] {
  const thatch: Surface = { k: SURF.roof, s: ROOF.thatch, a: 0.42 }
  const daub: Surface = { k: SURF.plaster, s: PLASTER.tufaRender }
  const plinthSurf: Surface = { k: SURF.masonry, s: MASONRY.rustic, a: 0.22, b: 0.42 }
  const woodSurf: Surface = { k: SURF.wood }
  const wall = rng.pick(pal.walls), roof = rng.pick(pal.roofs)
  const timber = rng.pick(['#694e34', '#5c432c', '#76593d'])
  const stone = rng.pick(['#9d927c', '#8e8470', '#a69a84'])
  if (culture === 'native_american' && w > 9) {
    // a longhouse: a long barrel of bark over a low wall
    const L = Math.min(w, 22), W = Math.min(d, 6.5)
    g({ t: 'box', x: c[0], y, z: c[1], w: L, d: W, h: 1.4, rot, c: wall, surf: woodSurf })
    g({ t: 'vault', x: c[0], y: y + 1.4, z: c[1], w: L, d: W, h: 2.6, rot, seg: 8, c: roof, surf: thatch })
    return out
  }
  const along: V2 = [Math.cos(rot), Math.sin(rot)]
  const front: V2 = [-Math.sin(rot), Math.cos(rot)]
  const at = (u: number, v: number): V2 => [c[0] + along[0] * u + front[0] * v, c[1] + along[1] * u + front[1] * v]
  const ovalCapanna = rng.chance(0.55)
  const wallH = rng.range(1.65, 2.05)

  if (ovalCapanna) {
    // Authentic Iron Age Palatine / Italic oval-rectangular capanna (like the Romulean hut-urns):
    // fieldstone & beaten-clay footing, lime-daubed wattle walls, external oak wall-posts,
    // front porch canopy on two posts, recessed doorway, and steep hipped reed-thatch roof with ridge pole & smoke vent
    const L = Math.max(3.8, Math.min(w * 0.84, 6.4))
    const W = Math.max(3.2, Math.min(d * 0.72, 4.9))
    const roofH = W * 0.56 + rng.range(0.65, 0.95)
    // Fieldstone & packed-earth footing plinth
    g({ t: 'box', x: c[0], y, z: c[1], w: L + 0.34, d: W + 0.34, h: 0.42, rot, c: stone, surf: plinthSurf })
    // Main warm wattle-and-daub plaster body
    g({ t: 'box', x: c[0], y: y + 0.36, z: c[1], w: L, d: W, h: wallH, rot, c: wall, surf: daub })
    // Corner and mid-wall timber uprights + eaves wall-plate beam
    const postUs = [-L * 0.48, 0, L * 0.48]
    for (const pu of postUs) {
      for (const sv of [-1, 1]) {
        const [px, pz] = at(pu, sv * (W * 0.5 + 0.04))
        g({ t: 'cyl', x: px, y: y + 0.3, z: pz, r: 0.11, h: wallH + 0.06, seg: 6, c: timber, surf: woodSurf })
      }
    }
    // Deep overhanging lower thatch skirt + steep hipped reed-thatch crown
    const eavesY = y + 0.36 + wallH - 0.18
    g({ t: 'hip', x: c[0], y: eavesY, z: c[1], w: L + 1.25, d: W + 1.35, h: roofH * 0.42, rot, c: shade(roof, 0.94), surf: thatch })
    g({ t: 'hip', x: c[0], y: eavesY + roofH * 0.30, z: c[1], w: L + 0.48, d: W + 0.58, h: roofH * 0.72, rot, c: roof, surf: thatch })
    // Timber ridge pole and crossed Latin hut-urn gable rafters at ridge ends
    const ridgeL = Math.max(0.9, L - W * 0.55)
    g({ t: 'box', x: c[0], y: eavesY + roofH + 0.02, z: c[1], w: ridgeL + 0.5, d: 0.16, h: 0.16, rot, c: shade(timber, 0.88), surf: woodSurf, detail: true })
    for (const endS of [-1, 1]) {
      const [rx, rz] = at(endS * (ridgeL * 0.5 + 0.08), 0)
      g({ t: 'box', x: rx, y: eavesY + roofH - 0.06, z: rz, w: 0.12, d: 0.52, h: 0.36, rot, c: shade(timber, 0.92), surf: woodSurf, detail: true })
    }
    // Recessed +Z doorway with threshold slab, jamb posts, heavy oak lintel, and projecting porch canopy
    const doorY = y + 0.36
    const [dx, dz] = at(0, W * 0.5 + 0.06)
    g({ t: 'box', x: dx, y, z: dz, w: 1.24, d: 0.46, h: 0.38, rot, c: shade(stone, 1.04), surf: plinthSurf })
    g({ t: 'box', x: dx, y: doorY, z: dz, w: 0.86, d: 0.18, h: 1.34, rot, c: '#3a2a1e', surf: woodSurf })
    for (const js of [-1, 1]) {
      const [jx, jz] = at(js * 0.50, W * 0.5 + 0.11)
      g({ t: 'box', x: jx, y: doorY, z: jz, w: 0.14, d: 0.22, h: 1.44, rot, c: timber, surf: woodSurf })
      // Porch overhang posts
      const [px, pz] = at(js * 0.95, W * 0.5 + 0.92)
      g({ t: 'cyl', x: px, y: y + 0.05, z: pz, r: 0.10, h: wallH + 0.08, seg: 6, c: timber, surf: woodSurf })
    }
    g({ t: 'box', x: dx, y: doorY + 1.38, z: dz, w: 1.22, d: 0.26, h: 0.16, rot, c: shade(timber, 0.9), surf: woodSurf })
    const [pcx, pcz] = at(0, W * 0.5 + 0.54)
    g({ t: 'gable', x: pcx, y: eavesY - 0.04, z: pcz, w: 2.35, d: 1.28, h: 0.52, rot, c: shade(roof, 0.97), surf: thatch })
    // Side detail: firewood stack or terracotta storage dolium outside wall
    const [sx, sz] = at(L * 0.42, W * 0.5 + 0.42)
    g({ t: 'cyl', x: sx, y: y + 0.02, z: sz, r: 0.30, r2: 0.22, h: 0.68, seg: 8, c: '#a96b47', surf: { k: SURF.masonry, s: MASONRY.brick, a: 0.15, b: 0.25 }, detail: true })
    if (rng.chance(0.08)) chimneyTops.push(c[0], eavesY + roofH + 0.35, c[1])
    return out
  }

  // Circular Iron Age wattle-and-daub roundhouse with stone plinth, timber posts, porch & 2-tier bell-flared reed thatch
  const r = Math.max(1.9, Math.min(w, d) * 0.41)
  const coneH = r * 1.22 + 0.78
  // Fieldstone base ring
  g({ t: 'cyl', x: c[0], y, z: c[1], r: r + 0.20, r2: r + 0.12, h: 0.42, seg: 12, c: stone, surf: plinthSurf })
  // Warm clay-daub cylinder wall
  g({ t: 'cyl', x: c[0], y: y + 0.36, z: c[1], r, r2: r * 0.98, h: wallH, seg: 12, c: wall, surf: daub })
  // Ring of exposed external timber support posts (6 posts around perimeter, clearing front door)
  for (let pi = 0; pi < 6; pi++) {
    const a = rot + ((pi + 0.5) / 6) * Math.PI * 2
    const px = c[0] + Math.cos(a) * (r + 0.05)
    const pz = c[1] + Math.sin(a) * (r + 0.05)
    g({ t: 'cyl', x: px, y: y + 0.28, z: pz, r: 0.095, h: wallH + 0.08, seg: 6, c: timber, surf: woodSurf })
  }
  // 2-tier bell-flared overhanging reed thatch roof (lower flared skirt + steeper upper cone + woven cap finial)
  const eavesY = y + 0.36 + wallH - 0.22
  g({ t: 'cyl', x: c[0], y: eavesY, z: c[1], r: r * 1.30, r2: r * 0.78, h: coneH * 0.40, seg: 12, c: shade(roof, 0.92), surf: thatch })
  g({ t: 'cyl', x: c[0], y: eavesY + coneH * 0.36, z: c[1], r: r * 0.84, r2: 0.18, h: coneH * 0.66, seg: 12, c: roof, surf: thatch })
  g({ t: 'cyl', x: c[0], y: eavesY + coneH * 0.96, z: c[1], r: 0.28, r2: 0.04, h: 0.36, seg: 8, c: shade(roof, 0.82), surf: thatch, detail: true })
  // Front +Z porch doorway aligned with nightGlow doorway hearth
  const doorY = y + 0.36
  const [dx, dz] = at(0, r + 0.06)
  g({ t: 'box', x: dx, y, z: dz, w: 1.18, d: 0.48, h: 0.38, rot, c: shade(stone, 1.04), surf: plinthSurf })
  g({ t: 'box', x: dx, y: doorY, z: dz, w: 0.82, d: 0.22, h: 1.32, rot, c: '#3a2a1e', surf: woodSurf })
  g({ t: 'box', x: dx, y: doorY + 1.34, z: dz, w: 1.14, d: 0.28, h: 0.15, rot, c: timber, surf: woodSurf })
  for (const js of [-1, 1]) {
    const [px, pz] = at(js * 0.78, r + 0.72)
    g({ t: 'cyl', x: px, y: y + 0.05, z: pz, r: 0.095, h: wallH + 0.02, seg: 6, c: timber, surf: woodSurf })
  }
  const [pcx, pcz] = at(0, r + 0.42)
  g({ t: 'gable', x: pcx, y: eavesY - 0.02, z: pcz, w: 1.92, d: 1.08, h: 0.48, rot, c: shade(roof, 0.96), surf: thatch })
  if (rng.chance(0.08)) chimneyTops.push(c[0], eavesY + coneH + 0.35, c[1])
  void ASHLAR
  return out
}

/** whether two rectangles (centre, width along rot, depth across) overlap by more than `slack` meters */
export function rectsOverlap(ac: V2, aw: number, ad: number, arot: number, bc: V2, bw: number, bd: number, brot: number, slack = 0): boolean {
  const dx = bc[0] - ac[0], dz = bc[1] - ac[1]
  const ca = Math.cos(arot), sa = Math.sin(arot), cb = Math.cos(brot), sb = Math.sin(brot)
  const ahw = Math.max(0, aw / 2 - slack), ahd = Math.max(0, ad / 2 - slack), bhw = Math.max(0, bw / 2 - slack), bhd = Math.max(0, bd / 2 - slack)
  // separating axes: the two sides of each rectangle
  for (const [ux, uz] of [[ca, sa], [-sa, ca], [cb, sb], [-sb, cb]]) {
    const ra = Math.abs(ux * ca + uz * sa) * ahw + Math.abs(-ux * sa + uz * ca) * ahd
    const rb = Math.abs(ux * cb + uz * sb) * bhw + Math.abs(-ux * sb + uz * cb) * bhd
    if (Math.abs(dx * ux + dz * uz) >= ra + rb) return false
  }
  return true
}

// --- doorways and doorsteps ---------------------------------------------------------------------------

const WOOD_DOOR = ['#5a3d28', '#6b4a30', '#4f3624', '#734f33']
const MEDITERRANEAN: Culture[] = ['roman', 'greek', 'byzantine', 'levantine', 'egyptian', 'mesopotamian', 'persian', 'islamic', 'ottoman', 'indian', 'mesoamerican', 'andean']
const NORTHERN: Culture[] = ['medieval', 'renaissance', 'early_modern', 'industrial']

/**
 * The street door: a frame and lintel standing proud of the wall, the leaf inside it, a step down to the
 * street, and now and then the things a household keeps by its door — jars and a bench in the south,
 * barrels and a stack of firewood in the north, pots of plants. A shop's opening is its door.
 */
function doorway(g: Emit, c: V2, w: number, d: number, rot: number, front: V2, y: number, ground: Ground, ctx: DistrictCtx, rng: Rng, shop: boolean) {
  const { pal, culture } = ctx
  if (w < 3.2) return
  const along: V2 = [Math.cos(rot), Math.sin(rot)]
  // the door's place along the front: off-centre in narrow houses, often central in wide ones
  const u = w > 9 && rng.chance(0.5) ? rng.range(-0.6, 0.6) : rng.range(-w / 2 + 1.4, w / 2 - 1.4) * (shop ? 0 : 1)
  const at = (du: number, out: number): V2 => [c[0] + along[0] * (u + du) + front[0] * (d / 2 + out), c[1] + along[1] * (u + du) + front[1] * (d / 2 + out)]
  const north = NORTHERN.includes(culture)
  const asian = culture === 'east_asian'
  const frameC = asian ? rng.pick(['#7a2e22', '#4a3a2e']) : north && rng.chance(0.5) ? '#6b4a30' : shade(pal.stone, 1.02)
  const doorW = shop ? 0 : asian ? 1.6 : 1.05, doorH = asian ? 2.3 : 2.15
  // things in front of the house stand on the street, which may be higher than the house's lowest corner
  const on = (p: V2) => Math.max(y + 0.3, ground.height(p[0], p[1]))
  const fy = on(at(0, 0.35))
  if (!shop) {
    // jambs and lintel, then the leaf a hand's breadth behind their face
    for (const s of [-1, 1]) {
      const p = at(s * (doorW / 2 + 0.11), 0.07)
      g({ t: 'box', x: p[0], y, z: p[1], w: 0.22, d: 0.16, h: fy - y + doorH + 0.05, rot, c: frameC, surf: { k: SURF.plain } })
    }
    const l = at(0, 0.08)
    g({ t: 'box', x: l[0], y: fy + doorH, z: l[1], w: doorW + 0.6, d: 0.2, h: 0.24, rot, c: frameC, surf: { k: SURF.plain } })
    const leaf = at(0, 0.02)
    g({ t: 'box', x: leaf[0], y: fy + 0.1, z: leaf[1], w: doorW, d: 0.06, h: doorH - 0.1, rot, c: rng.pick(WOOD_DOOR), surf: { k: SURF.wood } })
  }
  // the step: a threshold slab, the house's floor a little above the street
  const st = at(0, 0.35)
  g({ t: 'box', x: st[0], y: fy - 0.08, z: st[1], w: shop ? w * 0.6 : doorW + 0.7, d: 0.62, h: 0.2, rot, c: shade(pal.stone, 0.95), surf: { k: SURF.paving, s: 1, a: 0.6 } })
  if (shop || !rng.chance(0.42)) return
  // the household's things by the door, on one side or the other, in a loose cluster
  const side = rng.chance(0.5) ? 1 : -1
  const room = w / 2 - Math.abs(u) - doorW / 2 - 0.4
  if (room < 0.9 && !rng.chance(0.3)) return
  const by = (k: number, out: number) => at(side * (doorW / 2 + 0.55 + k), out)
  // (the jars, barrels and pots by the door are props, drawn instanced near the camera: props.ts)
  if (MEDITERRANEAN.includes(culture) || culture === 'east_asian') {
    if (rng.chance(0.45)) {
      // a bench against the wall, of stone or plank
      const b = at(-side * (doorW / 2 + 1.2), 0.25)
      g({ t: 'box', x: b[0], y: on(b), z: b[1], w: 1.4, d: 0.38, h: 0.45, rot, c: rng.chance(0.5) ? shade(pal.stone, 0.92) : '#8b6744', surf: { k: SURF.plain } })
    }
  } else if (north) {
    if (rng.chance(0.45)) {
      // firewood stacked against the wall
      const p = by(0.4, 0.3)
      g({ t: 'box', x: p[0], y: on(p), z: p[1], w: 1.3, d: 0.5, h: 0.75, rot, c: '#9a7650', surf: { k: SURF.wood } })
    }
  } else {
    const p = by(0.3, 0.35)
    g({ t: 'box', x: p[0], y: on(p), z: p[1], w: 0.6, d: 0.5, h: 0.45, rot, c: '#8b6744', surf: { k: SURF.wood } })
  }
}
