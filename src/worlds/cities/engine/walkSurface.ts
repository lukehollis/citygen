// Canonical offline-baked walkable surface & obstacle index for Mused historical cities.
//
// Captures every architectural floor slab, forum esplanade, podium step, stair tread, bridge deck,
// harbor quay, and ground-level solid obstacle (walls, columns, arcade piers, statue pedestals,
// shrines, fountains, parapets) into compact typed arrays packed inside `era.bin`.
//
// Because every primitive retains its exact `lifeId` into `city.lifeTable`, runtime queries are:
//   - 100% deterministic & camera-independent (zero chunk-streaming / LOD lockstep drift),
//   - Chunk-boundary-proof (monuments straddling 320 m chunk borders like the Forum Romanum work everywhere),
//   - Year-accurate down to construction rise and ruin transitions (matching the city vertex shader),
//   - Headroom-aware (Recast-style vertical span solver: walks under arches, porticoes & velaria,
//     stands cleanly on raised travertine slabs and bridge decks, and blocks solid buildings/columns).
import type { V2 } from './geo'
import type { GroundReliefQuad } from './groundRelief'
import type { GroundMesh } from './land'
import { registerLife, SURF, type Solid } from './solids'
import { FOREVER, type Life } from './time'

export const WALK_FLAG_WALKABLE_TOP = 1
export const WALK_FLAG_GROUND_SLAB = 2
export const WALK_FLAG_BRIDGE_DECK = 4
export const WALK_FLAG_SOLID = 8

export interface WalkSurfaceData {
  /** Oriented 3D boxes: stride 8 [cx, cz, hw, hd, cos, sin, y0, y1] */
  boxGeom: Float32Array
  boxLife: Uint32Array
  boxFlags: Uint8Array
  /** Vertical cylinders / columns / domes: stride 5 [cx, cz, r, y0, y1] */
  discGeom: Float32Array
  discLife: Uint32Array
  discFlags: Uint8Array
  /** Elliptical rings & arcs: stride 11 [cx, cz, rx, rz, th, cos, sin, a0, a1, y0, y1] */
  ringGeom: Float32Array
  ringLife: Uint32Array
  ringFlags: Uint8Array
  /** Extruded polygons: meta stride 8 [ptStart, ptCount, y0, y1, minX, maxX, minZ, maxZ] */
  polyMeta: Float32Array
  /** Extruded polygon vertices: stride 2 [x, z] */
  polyPts: Float32Array
  polyLife: Uint32Array
  polyFlags: Uint8Array
}

export interface WalkSurfaceSample {
  /** Walkable floor elevation (or safe floor fallback if blocked). */
  y: number
  /** True when a pedestrian can legally stand here (open headroom, dry or on bridge, outside house lots). */
  walkable: boolean
  /** True when standing on an architectural slab/step/deck rather than bare terrain/road. */
  onStructure: boolean
  /** True when standing on a bridge, harbor quay, dock, or mole deck. */
  onBridge: boolean
  /** True when obstructed by a solid obstacle, house lot, or unbridged water. */
  blocked: boolean
}

export function createEmptyWalkSurfaceData(): WalkSurfaceData {
  return {
    boxGeom: new Float32Array(0),
    boxLife: new Uint32Array(0),
    boxFlags: new Uint8Array(0),
    discGeom: new Float32Array(0),
    discLife: new Uint32Array(0),
    discFlags: new Uint8Array(0),
    ringGeom: new Float32Array(0),
    ringLife: new Uint32Array(0),
    ringFlags: new Uint8Array(0),
    polyMeta: new Float32Array(0),
    polyPts: new Float32Array(0),
    polyLife: new Uint32Array(0),
    polyFlags: new Uint8Array(0),
  }
}

const BRIDGE_LIKE_TYPES = new Set(['bridge', 'harbor', 'dock', 'mole'])
const NEVER_WALK_TOP_TYPES = new Set(['wall', 'aqueduct', 'embankment', 'hut'])
const LOW_APRON_ONLY_TYPES = new Set([
  'statue',
  'column',
  'obelisk',
  'monument',
  'fountain',
  'well',
  'altar',
  'shrine',
  'tomb',
  'mausoleum',
  'pyramid',
  'tower',
  'lighthouse',
  'ruins',
])
const NON_WALKABLE_SURFS = new Set<number>([SURF.roof, SURF.foliage, SURF.cloth, SURF.glass])

type PropColliderSpec =
  | { shape: 'box'; w: number; d: number; h: number; yaw?: number }
  | { shape: 'disc'; r: number; h: number }

/**
 * Ground-level physical obstacle colliders for solid urban props (matching measured GLB bounds).
 * Deliberately excludes overhead spans (`street-garland`, `laundry-alley-line`, `shop-awning`),
 * foliage scatter, floating vessels, and small passable fauna (`pigeon-flock`, `hens`).
 */
export const PROP_COLLIDERS: Readonly<Record<string, PropColliderSpec>> = {
  // Large plazas, markets & civic ensembles
  'market-pavilion': { shape: 'box', w: 8.3, d: 3.9, h: 3.2, yaw: Math.PI },
  'pergola-exedra': { shape: 'box', w: 6.6, d: 3.6, h: 3.1, yaw: Math.PI },
  'roman-garden-bed': { shape: 'box', w: 6.6, d: 3.6, h: 1.5 },
  'tavern-cluster': { shape: 'box', w: 6.0, d: 3.0, h: 2.6, yaw: Math.PI },
  'covered-wagon': { shape: 'box', w: 6.1, d: 2.3, h: 2.6 },
  'plaza-fountain': { shape: 'disc', r: 2.95, h: 2.2 },
  'civic-monument-cluster': { shape: 'box', w: 5.1, d: 3.7, h: 2.8, yaw: Math.PI },
  // Stone octagonal tree planter base (narrower than overhanging canopy so walkers can pass under shade!)
  'plaza-tree-planter': { shape: 'disc', r: 1.72, h: 2.4 },
  // Occupation, trade & military booths
  'bakery-oven-stall': { shape: 'box', w: 4.0, d: 2.1, h: 2.4 },
  'smithy-forge-stall': { shape: 'box', w: 3.8, d: 2.7, h: 2.4 },
  'fullery-dye-vats': { shape: 'box', w: 4.0, d: 2.0, h: 1.8 },
  'legionary-watchpost': { shape: 'box', w: 4.1, d: 2.3, h: 2.6 },
  'sculptor-mason-yard': { shape: 'box', w: 3.8, d: 2.5, h: 1.8 },
  'potter-kiln-stall': { shape: 'box', w: 4.0, d: 2.1, h: 2.2 },
  'harbor-cargo-stack': { shape: 'box', w: 4.3, d: 2.2, h: 2.0 },
  'herbalist-apothecary-stall': { shape: 'box', w: 3.4, d: 2.2, h: 2.4 },
  'fishmonger-butcher-stall': { shape: 'box', w: 3.6, d: 2.4, h: 2.4 },
  // Market stalls & counters
  'stall-linen': { shape: 'box', w: 3.6, d: 2.0, h: 2.4 },
  'stall-red': { shape: 'box', w: 3.1, d: 2.1, h: 2.4 },
  'stall-blue': { shape: 'box', w: 3.1, d: 2.1, h: 2.4 },
  'stall-yellow': { shape: 'box', w: 3.1, d: 2.1, h: 2.4 },
  'thermopolium-counter': { shape: 'box', w: 2.9, d: 1.4, h: 1.3, yaw: Math.PI },
  // Civic furniture, noticeboards, benches, beds & statues
  'noticeboard-album': { shape: 'box', w: 2.55, d: 1.05, h: 2.3 },
  'exedra-bench': { shape: 'box', w: 3.15, d: 1.05, h: 1.05, yaw: Math.PI },
  bench: { shape: 'box', w: 1.75, d: 0.72, h: 0.85 },
  'flower-bed-stone': { shape: 'box', w: 3.05, d: 1.65, h: 0.95 },
  'roman-litter': { shape: 'box', w: 3.6, d: 1.35, h: 1.6 },
  fountain: { shape: 'disc', r: 1.48, h: 1.6 },
  well: { shape: 'disc', r: 1.15, h: 1.5 },
  trough: { shape: 'box', w: 2.6, d: 1.05, h: 0.95 },
  'statue-equestrian': { shape: 'box', w: 3.2, d: 1.6, h: 3.2 },
  'statue-bronze': { shape: 'disc', r: 0.85, h: 2.6 },
  'statue-marble': { shape: 'disc', r: 0.85, h: 2.6 },
  'shrine-compitum': { shape: 'disc', r: 1.1, h: 2.4 },
  'shrine-cn': { shape: 'disc', r: 0.95, h: 2.2 },
  'votive-altar': { shape: 'disc', r: 0.65, h: 1.35 },
  'brazier-tripod': { shape: 'disc', r: 0.62, h: 1.8 },
  'urn-olive': { shape: 'disc', r: 0.58, h: 1.35 },
  'banner-standard': { shape: 'disc', r: 0.48, h: 3.2 },
  'bollard-cippus': { shape: 'disc', r: 0.42, h: 1.1 },
  'roman-lamp-post': { shape: 'disc', r: 0.42, h: 3.2 },
  'lamp-oil': { shape: 'disc', r: 0.32, h: 2.8 },
  'lamp-gas': { shape: 'disc', r: 0.32, h: 3.0 },
  'lamp-modern': { shape: 'disc', r: 0.32, h: 3.2 },
  pump: { shape: 'disc', r: 0.55, h: 1.5 },
  planter: { shape: 'disc', r: 0.65, h: 0.95 },
  // Vehicles & goods piles
  'ox-cart': { shape: 'box', w: 4.2, d: 1.9, h: 1.9, yaw: Math.PI },
  'horse-cart': { shape: 'box', w: 4.8, d: 1.9, h: 2.0 },
  'hay-cart': { shape: 'box', w: 4.2, d: 1.9, h: 2.0 },
  'grain-cart-cn': { shape: 'box', w: 3.4, d: 1.6, h: 1.7 },
  'sedan-chair': { shape: 'box', w: 2.6, d: 1.2, h: 1.8 },
  handcart: { shape: 'box', w: 2.1, d: 1.35, h: 1.15 },
  'wheelbarrow-cn': { shape: 'box', w: 1.8, d: 1.0, h: 1.0 },
  coach: { shape: 'box', w: 4.8, d: 2.0, h: 2.4 },
  'car-1920': { shape: 'box', w: 4.2, d: 1.8, h: 1.8 },
  'car-1960': { shape: 'box', w: 4.5, d: 1.9, h: 1.5, yaw: Math.PI / 2 },
  car: { shape: 'box', w: 4.4, d: 1.9, h: 1.5 },
  'bus-double': { shape: 'box', w: 9.0, d: 2.5, h: 4.2 },
  'artisan-bench': { shape: 'box', w: 2.4, d: 1.05, h: 1.0 },
  'goods-table': { shape: 'box', w: 1.75, d: 0.98, h: 1.0 },
  amphorae: { shape: 'disc', r: 0.98, h: 1.15 },
  'dolium-jars': { shape: 'disc', r: 1.0, h: 1.25 },
  'produce-baskets': { shape: 'box', w: 1.85, d: 1.45, h: 0.85 },
  barrels: { shape: 'disc', r: 0.82, h: 1.1 },
  sacks: { shape: 'box', w: 1.55, d: 1.2, h: 0.95 },
  jars: { shape: 'disc', r: 0.72, h: 0.95 },
  crates: { shape: 'box', w: 1.6, d: 1.2, h: 1.1 },
  logs: { shape: 'box', w: 2.1, d: 1.2, h: 0.9 },
}

function isWaterHex(hex: string): boolean {
  const h = hex.trim().toLowerCase()
  if (h.length !== 7 || h[0] !== '#') return false
  const r = parseInt(h.slice(1, 3), 16)
  const g = parseInt(h.slice(3, 5), 16)
  const b = parseInt(h.slice(5, 7), 16)
  if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) return false
  // Turquoise / cerulean / marsh-pond water pigments used in fountain basins, Horti euripi, and Templum Pacis pools
  return b >= 115 && g >= 98 && b >= r + 24 && g >= r + 14 && r <= 125
}

/**
 * Collects architectural solids during `generateCity()` and emits compact `WalkSurfaceData`
 * typed arrays with exact `LifeTable` indices.
 */
export class WalkSurfaceBuilder {
  private boxGeom: number[] = []
  private boxLife: number[] = []
  private boxFlags: number[] = []

  private discGeom: number[] = []
  private discLife: number[] = []
  private discFlags: number[] = []

  private ringGeom: number[] = []
  private ringLife: number[] = []
  private ringFlags: number[] = []

  private polyMeta: number[] = []
  private polyPts: number[] = []
  private polyLife: number[] = []
  private polyFlags: number[] = []

  private pushBox(
    cx: number,
    cz: number,
    hw: number,
    hd: number,
    cos: number,
    sin: number,
    y0: number,
    y1: number,
    lifeId: number,
    flags: number,
  ) {
    if (
      !Number.isFinite(cx) || !Number.isFinite(cz) ||
      !Number.isFinite(hw) || !Number.isFinite(hd) ||
      !Number.isFinite(y0) || !Number.isFinite(y1) ||
      hw <= 0.02 || hd <= 0.02 || y1 <= y0 + 0.005
    ) return
    this.boxGeom.push(cx, cz, hw, hd, cos, sin, y0, y1)
    this.boxLife.push(lifeId)
    this.boxFlags.push(flags)
  }

  private pushDisc(
    cx: number,
    cz: number,
    r: number,
    y0: number,
    y1: number,
    lifeId: number,
    flags: number,
  ) {
    if (
      !Number.isFinite(cx) || !Number.isFinite(cz) ||
      !Number.isFinite(r) || !Number.isFinite(y0) || !Number.isFinite(y1) ||
      r <= 0.04 || y1 <= y0 + 0.005
    ) return
    this.discGeom.push(cx, cz, r, y0, y1)
    this.discLife.push(lifeId)
    this.discFlags.push(flags)
  }

  private pushRing(
    cx: number,
    cz: number,
    rx: number,
    rz: number,
    th: number,
    cos: number,
    sin: number,
    a0: number,
    a1: number,
    y0: number,
    y1: number,
    lifeId: number,
    flags: number,
  ) {
    if (
      !Number.isFinite(cx) || !Number.isFinite(cz) ||
      !Number.isFinite(rx) || !Number.isFinite(rz) || !Number.isFinite(th) ||
      !Number.isFinite(y0) || !Number.isFinite(y1) ||
      rx <= 0.1 || rz <= 0.1 || th <= 0.04 || y1 <= y0 + 0.005
    ) return
    this.ringGeom.push(cx, cz, rx, rz, th, cos, sin, a0, a1, y0, y1)
    this.ringLife.push(lifeId)
    this.ringFlags.push(flags)
  }

  private pushPoly(pts: readonly V2[], y0: number, y1: number, lifeId: number, flags: number) {
    if (pts.length < 3 || !Number.isFinite(y0) || !Number.isFinite(y1) || y1 <= y0 + 0.005) return
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity
    for (const p of pts) {
      if (!Number.isFinite(p[0]) || !Number.isFinite(p[1])) return
      if (p[0] < minX) minX = p[0]
      if (p[0] > maxX) maxX = p[0]
      if (p[1] < minZ) minZ = p[1]
      if (p[1] > maxZ) maxZ = p[1]
    }
    if (maxX - minX < 0.05 || maxZ - minZ < 0.05) return
    const ptStart = this.polyPts.length / 2
    for (const p of pts) this.polyPts.push(p[0], p[1])
    this.polyMeta.push(ptStart, pts.length, y0, y1, minX, maxX, minZ, maxZ)
    this.polyLife.push(lifeId)
    this.polyFlags.push(flags)
  }

  addSolids(parts: readonly Solid[], siteType: string, groundY: number, fallbackLife?: Life) {
    const isBridgeLike = BRIDGE_LIKE_TYPES.has(siteType)
    const isStairs = siteType === 'stairs'
    const neverWalkTop = NEVER_WALK_TOP_TYPES.has(siteType)
    const lowApronOnly = LOW_APRON_ONLY_TYPES.has(siteType)
    const isRuin = siteType === 'ruins'
    const isIslandRevetment = siteType === 'revetment'

    for (let i = 0; i < parts.length; i++) {
      const s = parts[i]
      if (s.lod === 'far') continue
      if (s.h <= 0.005) continue

      const topK = s.top?.k ?? s.surf?.k ?? SURF.plain
      const isPaving = s.top?.k === SURF.paving || s.surf?.k === SURF.paving
      const isWood = s.top?.k === SURF.wood || s.surf?.k === SURF.wood

      const life = s.life ?? fallbackLife ?? FOREVER
      const g = s.g ?? groundY
      const refG = Number.isFinite(g) ? g : groundY

      // Skip high-altitude ornaments, clerestory walls, pediments, and upper storeys that never interact with pedestrians.
      if (!isBridgeLike && !isStairs && s.y > refG + 6.5) continue

      // Skip decorative close-up trims/antefixes/mullions/ivy/moss, while keeping:
      //   1. Walkable paved strips, curbs, stairs, and bridge decks (`keepWalkableDetail`), AND
      //   2. Ground-level substantial solid obstacles such as Saepta voting-lane balustrades,
      //      built-in bazaar counters, low stone courtyard walls, and statue plinths (`keepSolidDetail`),
      //      so neither props nor pedestrians can pass through them.
      let solidOnlyDetail = false
      if (s.detail) {
        const keepWalkableDetail =
          isPaving ||
          (isBridgeLike && isWood) ||
          (isStairs && topK !== SURF.foliage && topK !== SURF.roof)
        if (!keepWalkableDetail) {
          const inPedBand = s.y <= refG + 2.2 && s.y + s.h >= refG + 0.32 && s.h >= 0.40
          const keepSolidDetail =
            inPedBand &&
            !NON_WALKABLE_SURFS.has(topK) &&
            (
              ((s.t === 'box' || s.t === 'bevel') && Math.min(s.w, s.d) >= 0.30 && Math.max(s.w, s.d) >= 0.75) ||
              ((s.t === 'cyl' || s.t === 'dome') && s.r >= 0.25) ||
              (s.t === 'frustum' && Math.max(s.w, s.w2, s.d, s.d2) >= 0.65 && Math.min(Math.max(s.w, s.w2), Math.max(s.d, s.d2)) >= 0.30) ||
              (s.t === 'ring' && s.th >= 0.25)
            )
          if (!keepSolidDetail) continue
          solidOnlyDetail = true
        }
      }

      const lifeId = registerLife(life, g)
      const y0 = s.y
      const y1 = s.y + s.h
      const relTop = y1 - refG
      const water = isWaterHex(s.c)

      switch (s.t) {
        case 'box':
        case 'bevel': {
          const rot = s.rot ?? 0
          const cos = Math.cos(rot)
          const sin = Math.sin(rot)
          const minH = Math.min(s.w, s.d)
          // Skip tiny decorative plinth trims/frames that are neither paving nor wide obstacles
          if (minH < 0.22 && !isPaving && s.h < 0.8) continue

          let walkable = false
          if (!solidOnlyDetail && !water && !neverWalkTop && !NON_WALKABLE_SURFS.has(topK)) {
            if (isBridgeLike) {
              // Bridge roadways, quays, piers, and low sidewalks (exclude narrow parapets & parapet copings)
              walkable =
                minH >= 0.85 &&
                !(minH < 1.0 && s.h > 0.55) &&
                (isPaving || isWood || (s.h <= 1.25 && minH >= 2.4))
            } else if (isIslandRevetment) {
              walkable = minH >= 1.2 && relTop <= 4.5
            } else if (isStairs) {
              walkable = minH >= 0.35 && (isPaving || s.h <= 1.1)
            } else if (lowApronOnly) {
              walkable = isPaving && minH >= 0.65 && relTop <= (isRuin ? 1.25 : 0.85) && s.h <= 0.9
            } else {
              // Forums, plazas, markets, basilicas, temples, baths, porticoes, theaters, arenas, palaces
              const pavedFloorOrStep =
                isPaving &&
                minH >= 0.35 &&
                relTop <= 4.2 &&
                s.h <= 3.8 &&
                // Exclude narrow elevated wall copings that happen to carry paving top
                !(minH < 0.72 && s.y > refG + 0.85 && s.h < 0.35)
              const wideLowPlatform =
                minH >= 3.2 &&
                relTop <= 2.4 &&
                s.h <= 2.4
              walkable = pavedFloorOrStep || wideLowPlatform
            }
          }

          let flags = WALK_FLAG_SOLID
          if (walkable) {
            flags |= WALK_FLAG_WALKABLE_TOP | (isBridgeLike ? WALK_FLAG_BRIDGE_DECK : WALK_FLAG_GROUND_SLAB)
          }
          // Water basins block pedestrians from stepping onto the pool surface even when shallow
          const effY1 = water ? Math.max(y1, y0 + 1.2) : y1
          this.pushBox(s.x, s.z, s.w * 0.5, s.d * 0.5, cos, sin, y0, effY1, lifeId, flags)
          break
        }

        case 'frustum': {
          const rot = s.rot ?? 0
          const cos = Math.cos(rot)
          const sin = Math.sin(rot)
          const wTop = Math.max(0.05, s.w2)
          const dTop = Math.max(0.05, s.d2)
          const wMax = Math.max(s.w, wTop)
          const dMax = Math.max(s.d, dTop)
          if (Math.min(wMax, dMax) < 0.25 && s.h < 0.8) continue
          const walkable =
            !solidOnlyDetail &&
            !water &&
            !neverWalkTop &&
            !lowApronOnly &&
            !NON_WALKABLE_SURFS.has(topK) &&
            isPaving &&
            Math.min(wTop, dTop) >= 1.2 &&
            relTop <= 3.2 &&
            s.h <= 2.5
          let flags = WALK_FLAG_SOLID
          if (walkable) {
            flags |= WALK_FLAG_WALKABLE_TOP | (isBridgeLike ? WALK_FLAG_BRIDGE_DECK : WALK_FLAG_GROUND_SLAB)
          }
          this.pushBox(s.x, s.z, wMax * 0.5, dMax * 0.5, cos, sin, y0, y1, lifeId, flags)
          break
        }

        case 'gable':
        case 'hip':
        case 'pyr':
        case 'vault': {
          // Roofs are NEVER walkable tops; keep only low ones that could obstruct pedestrian headroom.
          if (y0 <= refG + 4.5 && !isBridgeLike) {
            const rot = s.rot ?? 0
            this.pushBox(s.x, s.z, s.w * 0.5, s.d * 0.5, Math.cos(rot), Math.sin(rot), y0, y1, lifeId, WALK_FLAG_SOLID)
          }
          break
        }

        case 'arcade': {
          // Decompose arched walls into solid piers + overhead lintel so pedestrians walk cleanly
          // through triumphal arches, open porticoes, and basilica bays without clipping piers!
          const rot = s.rot ?? 0
          const cos = Math.cos(rot)
          const sin = Math.sin(rot)
          const n = Math.max(1, Math.round(s.n))
          const bay = s.w / n
          const aw = Math.min(s.aw, bay * 0.86)
          const ah = Math.min(s.ah, Math.max(0.15, s.h - aw * 0.5 - 0.25))
          const pierW = Math.max(0.22, bay - aw)
          const hd = s.d * 0.5
          for (let k = 0; k <= n; k++) {
            const wPier = k === 0 || k === n ? pierW * 0.5 : pierW
            const u = k === 0 ? -s.w * 0.5 + wPier * 0.5 : k === n ? s.w * 0.5 - wPier * 0.5 : -s.w * 0.5 + k * bay
            const px = s.x + u * cos
            const pz = s.z + u * sin
            this.pushBox(px, pz, wPier * 0.5, hd, cos, sin, y0, y1, lifeId, WALK_FLAG_SOLID)
          }
          const lintelY0 = y0 + ah + aw * 0.36
          if (lintelY0 < y1 - 0.05) {
            this.pushBox(s.x, s.z, s.w * 0.5, hd, cos, sin, lintelY0, y1, lifeId, WALK_FLAG_SOLID)
          }
          break
        }

        case 'column': {
          // Slight 1.15x shaft pad covers the torus base / plinth footprint
          this.pushDisc(s.x, s.z, Math.max(0.18, s.r * 1.15), y0, y1, lifeId, WALK_FLAG_SOLID)
          break
        }

        case 'dome': {
          if (y0 <= refG + 4.5 && topK !== SURF.foliage) {
            this.pushDisc(s.x, s.z, s.r, y0, y1, lifeId, WALK_FLAG_SOLID)
          }
          break
        }

        case 'cyl': {
          const r2 = s.r2 ?? s.r
          const rMax = Math.max(s.r, r2)
          if (rMax < 0.14 && s.h < 0.9) continue
          const flatTop = r2 >= s.r * 0.78
          const walkable =
            !solidOnlyDetail &&
            flatTop &&
            !water &&
            !neverWalkTop &&
            !NON_WALKABLE_SURFS.has(topK) &&
            (isBridgeLike
              ? r2 >= 1.1 && (isPaving || isWood)
              : lowApronOnly
                ? isPaving && r2 >= 0.8 && relTop <= 0.85 && s.h <= 0.85
                : (isPaving && r2 >= 0.8 && relTop <= 3.4 && s.h <= 2.4) || (r2 >= 3.0 && relTop <= 2.0 && s.h <= 2.0))
          let flags = WALK_FLAG_SOLID
          if (walkable) {
            flags |= WALK_FLAG_WALKABLE_TOP | (isBridgeLike ? WALK_FLAG_BRIDGE_DECK : WALK_FLAG_GROUND_SLAB)
          }
          const effY1 = water ? Math.max(y1, y0 + 1.2) : y1
          this.pushDisc(s.x, s.z, rMax, y0, effY1, lifeId, flags)
          break
        }

        case 'ring': {
          const rot = s.rot ?? 0
          const a0 = s.a0 ?? 0
          const a1 = s.a1 ?? Math.PI * 2
          const walkable =
            !solidOnlyDetail &&
            !water &&
            !neverWalkTop &&
            !lowApronOnly &&
            !NON_WALKABLE_SURFS.has(topK) &&
            isPaving &&
            s.th >= 0.55 &&
            relTop <= 3.2 &&
            s.h <= 1.8
          let flags = WALK_FLAG_SOLID
          if (walkable) {
            flags |= WALK_FLAG_WALKABLE_TOP | (isBridgeLike ? WALK_FLAG_BRIDGE_DECK : WALK_FLAG_GROUND_SLAB)
          }
          this.pushRing(s.x, s.z, s.rx, s.rz, s.th, Math.cos(rot), Math.sin(rot), a0, a1, y0, y1, lifeId, flags)
          break
        }

        case 'ext': {
          if (NON_WALKABLE_SURFS.has(topK)) continue
          const walkable =
            !water &&
            !neverWalkTop &&
            !lowApronOnly &&
            ((isPaving && relTop <= 3.6 && s.h <= 2.6) || (relTop <= 2.2 && s.h <= 2.2))
          let flags = WALK_FLAG_SOLID
          if (walkable) {
            flags |= WALK_FLAG_WALKABLE_TOP | (isBridgeLike ? WALK_FLAG_BRIDGE_DECK : WALK_FLAG_GROUND_SLAB)
          }
          const effY1 = water ? Math.max(y1, y0 + 1.2) : y1
          this.pushPoly(s.pts, y0, effY1, lifeId, flags)
          break
        }
      }
    }
  }

  /**
   * Register solid ground-level urban props (stalls, noticeboards, fountains, benches, planters,
   * carts, shrines, amphora piles, etc.) into the baked `WalkSurfaceData` obstacle index so navmesh
   * edges, NPC crowds, and first-person walking never clip through props.
   */
  addProps(
    props: readonly { kind: string; x: number; y: number; z: number; s: number; r: number; from: number; to: number }[],
    opts?: { maxRadius?: number },
  ) {
    const maxR2 = opts?.maxRadius !== undefined ? opts.maxRadius * opts.maxRadius : Infinity
    for (let i = 0; i < props.length; i++) {
      const p = props[i]
      const spec = PROP_COLLIDERS[p.kind]
      if (!spec) continue
      if (maxR2 < Infinity && p.x * p.x + p.z * p.z > maxR2) continue
      if (p.to <= p.from) continue
      const scale = Number.isFinite(p.s) && p.s > 0 ? Math.max(0.4, Math.min(2.5, p.s)) : 1
      const lifeId = registerLife({ begun: p.from, from: p.from, to: p.to }, p.y)
      const y0 = p.y
      const y1 = p.y + Math.max(0.85, spec.h * scale)
      if (spec.shape === 'disc') {
        this.pushDisc(p.x, p.z, spec.r * scale, y0, y1, lifeId, WALK_FLAG_SOLID)
      } else {
        const theta = p.r + (spec.yaw ?? 0)
        // Three.js PropLayer rotates by +theta around +Y; WalkSurfaceIndex local (u, v) uses -theta.
        this.pushBox(
          p.x,
          p.z,
          spec.w * scale * 0.5,
          spec.d * scale * 0.5,
          Math.cos(-theta),
          Math.sin(-theta),
          y0,
          y1,
          lifeId,
          WALK_FLAG_SOLID,
        )
      }
    }
  }

  build(): WalkSurfaceData {
    return {
      boxGeom: Float32Array.from(this.boxGeom),
      boxLife: Uint32Array.from(this.boxLife),
      boxFlags: Uint8Array.from(this.boxFlags),
      discGeom: Float32Array.from(this.discGeom),
      discLife: Uint32Array.from(this.discLife),
      discFlags: Uint8Array.from(this.discFlags),
      ringGeom: Float32Array.from(this.ringGeom),
      ringLife: Uint32Array.from(this.ringLife),
      ringFlags: Uint8Array.from(this.ringFlags),
      polyMeta: Float32Array.from(this.polyMeta),
      polyPts: Float32Array.from(this.polyPts),
      polyLife: Uint32Array.from(this.polyLife),
      polyFlags: Uint8Array.from(this.polyFlags),
    }
  }
}

// -------------------------------------------------------------------------------------------------
// Fast O(1) Runtime & Bake-Time Spatial Query Index
// -------------------------------------------------------------------------------------------------

const GRID_CELL = 16
const LOT_CELL = 24
const ROAD_CELL = 24
const BIG_CELL_THRESHOLD = 400
const MAX_HITS = 64

// Encode primitive type in top 2 bits of index (0 = box, 1 = disc, 2 = ring, 3 = poly)
const PRIM_BOX = 0
const PRIM_DISC = 1
const PRIM_RING = 2
const PRIM_POLY = 3

function gridKey(gx: number, gz: number): number {
  return ((gx + 32768) * 65536) + (gz + 32768)
}

function pointInPolySlice(x: number, z: number, pts: Float32Array, start: number, count: number): boolean {
  let inside = false
  for (let i = 0, j = count - 1; i < count; j = i++) {
    const xi = pts[(start + i) * 2], zi = pts[(start + i) * 2 + 1]
    const xj = pts[(start + j) * 2], zj = pts[(start + j) * 2 + 1]
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) {
      inside = !inside
    }
  }
  return inside
}

function triangleYCoords(
  x: number,
  z: number,
  ax: number, az: number,
  bx: number, bz: number,
  cx: number, cz: number,
  ay: number,
  by: number,
  cy: number,
): number | null {
  const den = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz)
  if (Math.abs(den) < 1e-9) return null
  const wa = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / den
  const wb = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / den
  const wc = 1 - wa - wb
  if (wa < -1e-7 || wb < -1e-7 || wc < -1e-7) return null
  return wa * ay + wb * by + wc * cy
}

export interface WalkSurfaceIndexInputs {
  data: WalkSurfaceData
  lifeTable: Float32Array
  ground: GroundMesh
  groundRelief: Record<string, GroundReliefQuad[]>
  chunkSize: number
  wetAt: (p: V2) => boolean
  lots?: { f: Float32Array }
}

export class WalkSurfaceIndex {
  private readonly data: WalkSurfaceData
  private readonly lifeTable: Float32Array
  private readonly ground: GroundMesh
  private readonly groundN: number
  private readonly groundHalf: number
  private readonly groundCell: number
  private readonly wetAt: (p: V2) => boolean
  private readonly lotsF: Float32Array | null

  private readonly cells = new Map<number, number[]>()
  private readonly bigPrims: number[] = []
  private readonly bigBounds: number[] = []
  private readonly lotCells = new Map<number, number[]>()
  // Pre-indexed flat road quads: stride 16 [ax,az,bx,bz,cx,cz,dx,dz, minX,maxX,minZ,maxZ, ta,tb,tc,td]
  private rqGeom: Float32Array = new Float32Array(0)
  // Stride 5 [lift, ground, begun, from, to]
  private rqMeta: Float32Array = new Float32Array(0)
  private readonly roadQuadCells = new Map<number, number[]>()

  // Reusable zero-allocation scratch buffers for active solid hits at a query point
  private readonly hitY0 = new Float64Array(MAX_HITS)
  private readonly hitY1 = new Float64Array(MAX_HITS)
  private readonly hitFlags = new Uint8Array(MAX_HITS)

  constructor(inputs: WalkSurfaceIndexInputs) {
    this.data = inputs.data
    this.lifeTable = inputs.lifeTable
    this.ground = inputs.ground
    this.groundN = Math.round(Math.sqrt(inputs.ground.positions.length / 3))
    this.groundHalf = this.groundN >= 2 ? -inputs.ground.positions[0] : 0
    this.groundCell = this.groundN >= 2 ? inputs.ground.positions[3] - inputs.ground.positions[0] : 1
    this.wetAt = inputs.wetAt
    this.lotsF = inputs.lots?.f ?? null

    this.buildGrid()
    this.buildRoadQuadGrid(inputs.groundRelief)
    if (this.lotsF && this.lotsF.length > 0) this.buildLotGrid()
  }

  private insertAabb(encoded: number, minX: number, maxX: number, minZ: number, maxZ: number) {
    const x0 = Math.floor(minX / GRID_CELL)
    const x1 = Math.floor(maxX / GRID_CELL)
    const z0 = Math.floor(minZ / GRID_CELL)
    const z1 = Math.floor(maxZ / GRID_CELL)
    if ((x1 - x0 + 1) * (z1 - z0 + 1) > BIG_CELL_THRESHOLD) {
      this.bigPrims.push(encoded)
      this.bigBounds.push(minX, maxX, minZ, maxZ)
      return
    }
    for (let gx = x0; gx <= x1; gx++) {
      for (let gz = z0; gz <= z1; gz++) {
        const k = gridKey(gx, gz)
        let list = this.cells.get(k)
        if (!list) {
          list = []
          this.cells.set(k, list)
        }
        list.push(encoded)
      }
    }
  }

  private buildGrid() {
    const { boxGeom, discGeom, ringGeom, polyMeta } = this.data
    const nBox = boxGeom.length / 8
    for (let i = 0; i < nBox; i++) {
      const o = i * 8
      const cx = boxGeom[o], cz = boxGeom[o + 1]
      const hw = boxGeom[o + 2], hd = boxGeom[o + 3]
      const ac = Math.abs(boxGeom[o + 4]), as = Math.abs(boxGeom[o + 5])
      const ex = hw * ac + hd * as
      const ez = hw * as + hd * ac
      this.insertAabb((i << 2) | PRIM_BOX, cx - ex, cx + ex, cz - ez, cz + ez)
    }

    const nDisc = discGeom.length / 5
    for (let i = 0; i < nDisc; i++) {
      const o = i * 5
      const cx = discGeom[o], cz = discGeom[o + 1], r = discGeom[o + 2]
      this.insertAabb((i << 2) | PRIM_DISC, cx - r, cx + r, cz - r, cz + r)
    }

    const nRing = ringGeom.length / 11
    for (let i = 0; i < nRing; i++) {
      const o = i * 11
      const cx = ringGeom[o], cz = ringGeom[o + 1]
      const rx = ringGeom[o + 2], rz = ringGeom[o + 3]
      const rMax = Math.max(rx, rz)
      this.insertAabb((i << 2) | PRIM_RING, cx - rMax, cx + rMax, cz - rMax, cz + rMax)
    }

    const nPoly = polyMeta.length / 8
    for (let i = 0; i < nPoly; i++) {
      const o = i * 8
      this.insertAabb((i << 2) | PRIM_POLY, polyMeta[o + 4], polyMeta[o + 5], polyMeta[o + 6], polyMeta[o + 7])
    }
  }

  private buildLotGrid() {
    const f = this.lotsF!
    const n = f.length / 8
    for (let i = 0; i < n; i++) {
      const o = i * 8
      const cx = f[o], cz = f[o + 1], rot = f[o + 2], hw = f[o + 3] * 0.5 + 0.5, hd = f[o + 4] * 0.5 + 0.5
      const ac = Math.abs(Math.cos(rot)), as = Math.abs(Math.sin(rot))
      const ex = hw * ac + hd * as
      const ez = hw * as + hd * ac
      const x0 = Math.floor((cx - ex) / LOT_CELL)
      const x1 = Math.floor((cx + ex) / LOT_CELL)
      const z0 = Math.floor((cz - ez) / LOT_CELL)
      const z1 = Math.floor((cz + ez) / LOT_CELL)
      for (let gx = x0; gx <= x1; gx++) {
        for (let gz = z0; gz <= z1; gz++) {
          const k = gridKey(gx, gz)
          let list = this.lotCells.get(k)
          if (!list) {
            list = []
            this.lotCells.set(k, list)
          }
          list.push(i)
        }
      }
    }
  }

  terrainY(x: number, z: number): number {
    const n = this.groundN
    if (n < 2) return 0
    const pos = this.ground.positions
    const fi = Math.max(0, Math.min(n - 1.001, (x + this.groundHalf) / this.groundCell))
    const fj = Math.max(0, Math.min(n - 1.001, (z + this.groundHalf) / this.groundCell))
    const i = Math.floor(fi), j = Math.floor(fj), tx = fi - i, tz = fj - j
    const y = (a: number, b: number) => pos[((j + b) * n + i + a) * 3 + 1]
    const ya = y(0, 0), yb = y(1, 0), yc = y(1, 1), yd = y(0, 1)
    if ((i + j) % 2) {
      return tz >= tx
        ? ya + (yd - ya) * (tz - tx) + (yc - ya) * tx
        : ya + (yb - ya) * (tx - tz) + (yc - ya) * tz
    }
    return tx + tz <= 1
      ? ya + (yb - ya) * tx + (yd - ya) * tz
      : yc + (yb - yc) * (1 - tz) + (yd - yc) * (1 - tx)
  }

  /** Bilinear ground height matching `Ground.height(x, z)` used when meshing road `flatQuads`. */
  private bilinearTerrainY(x: number, z: number): number {
    const n = this.groundN
    if (n < 2) return 0
    const pos = this.ground.positions
    const fi = Math.max(0, Math.min(n - 1.001, (x + this.groundHalf) / this.groundCell))
    const fj = Math.max(0, Math.min(n - 1.001, (z + this.groundHalf) / this.groundCell))
    const i = Math.floor(fi), j = Math.floor(fj), tx = fi - i, tz = fj - j
    const y = (a: number, b: number) => pos[((j + b) * n + i + a) * 3 + 1]
    return (y(0, 0) * (1 - tx) + y(1, 0) * tx) * (1 - tz) + (y(0, 1) * (1 - tx) + y(1, 1) * tx) * tz
  }

  private buildRoadQuadGrid(groundRelief: Record<string, GroundReliefQuad[]>) {
    let total = 0
    for (const key in groundRelief) {
      const quads = groundRelief[key]
      for (let i = 0; i < quads.length; i++) {
        if (quads[i].pts.length === 4) total++
      }
    }
    if (total === 0) return
    const rqGeom = new Float32Array(total * 16)
    const rqMeta = new Float32Array(total * 5)
    let idx = 0
    for (const key in groundRelief) {
      const quads = groundRelief[key]
      for (let qi = 0; qi < quads.length; qi++) {
        const quad = quads[qi]
        if (quad.pts.length !== 4) continue
        const [a, b, c, d] = quad.pts
        const minX = Math.min(a[0], b[0], c[0], d[0])
        const maxX = Math.max(a[0], b[0], c[0], d[0])
        const minZ = Math.min(a[1], b[1], c[1], d[1])
        const maxZ = Math.max(a[1], b[1], c[1], d[1])
        const ta = this.bilinearTerrainY(a[0], a[1])
        const tb = this.bilinearTerrainY(b[0], b[1])
        const tc = this.bilinearTerrainY(c[0], c[1])
        const td = this.bilinearTerrainY(d[0], d[1])
        const cx = (a[0] + b[0] + c[0] + d[0]) * 0.25
        const cz = (a[1] + b[1] + c[1] + d[1]) * 0.25
        const lift = cx * cx + cz * cz > 1350 * 1350 ? 0.34 : 0.18
        const ground = Math.min(ta, tb, tc, td) + lift

        const go = idx * 16
        rqGeom[go] = a[0]; rqGeom[go + 1] = a[1]
        rqGeom[go + 2] = b[0]; rqGeom[go + 3] = b[1]
        rqGeom[go + 4] = c[0]; rqGeom[go + 5] = c[1]
        rqGeom[go + 6] = d[0]; rqGeom[go + 7] = d[1]
        rqGeom[go + 8] = minX - 0.01; rqGeom[go + 9] = maxX + 0.01
        rqGeom[go + 10] = minZ - 0.01; rqGeom[go + 11] = maxZ + 0.01
        rqGeom[go + 12] = ta; rqGeom[go + 13] = tb
        rqGeom[go + 14] = tc; rqGeom[go + 15] = td

        const mo = idx * 5
        rqMeta[mo] = lift
        rqMeta[mo + 1] = ground
        rqMeta[mo + 2] = quad.life.begun
        rqMeta[mo + 3] = quad.life.from
        rqMeta[mo + 4] = quad.life.to

        const x0 = Math.floor(minX / ROAD_CELL)
        const x1 = Math.floor(maxX / ROAD_CELL)
        const z0 = Math.floor(minZ / ROAD_CELL)
        const z1 = Math.floor(maxZ / ROAD_CELL)
        for (let gx = x0; gx <= x1; gx++) {
          for (let gz = z0; gz <= z1; gz++) {
            const k = gridKey(gx, gz)
            let list = this.roadQuadCells.get(k)
            if (!list) {
              list = []
              this.roadQuadCells.set(k, list)
            }
            list.push(idx)
          }
        }
        idx++
      }
    }
    this.rqGeom = rqGeom
    this.rqMeta = rqMeta
  }

  private roadQuadY(x: number, z: number, year: number, terrainY: number): number {
    let surfaceY = terrainY
    const list = this.roadQuadCells.get(gridKey(Math.floor(x / ROAD_CELL), Math.floor(z / ROAD_CELL)))
    if (!list) return surfaceY
    const rqGeom = this.rqGeom
    const rqMeta = this.rqMeta
    for (let li = 0; li < list.length; li++) {
      const idx = list[li]
      const go = idx * 16
      if (x < rqGeom[go + 8] || x > rqGeom[go + 9] || z < rqGeom[go + 10] || z > rqGeom[go + 11]) continue
      const mo = idx * 5
      const begun = rqMeta[mo + 2]
      const to = rqMeta[mo + 4]
      if (year < begun || year >= to) continue
      const lift = rqMeta[mo]
      const ground = rqMeta[mo + 1]
      const from = rqMeta[mo + 3]
      const rise = from > begun ? Math.max(0, Math.min(1, (year - begun) / (from - begun))) : 1
      const ay = ground + (rqGeom[go + 12] + lift - ground) * rise
      const by = ground + (rqGeom[go + 13] + lift - ground) * rise
      const cy = ground + (rqGeom[go + 14] + lift - ground) * rise
      const dy = ground + (rqGeom[go + 15] + lift - ground) * rise
      const ax = rqGeom[go], az = rqGeom[go + 1]
      const bx = rqGeom[go + 2], bz = rqGeom[go + 3]
      const cx = rqGeom[go + 4], cz = rqGeom[go + 5]
      const dx = rqGeom[go + 6], dz = rqGeom[go + 7]
      const roadY =
        triangleYCoords(x, z, ax, az, bx, bz, cx, cz, ay, by, cy)
        ?? triangleYCoords(x, z, ax, az, cx, cz, dx, dz, ay, cy, dy)
      if (roadY !== null && roadY > surfaceY) surfaceY = roadY
    }
    return surfaceY
  }

  /** Returns true when `(x, z)` lies inside an active procedural house lot footprint (expanded by `pad`). */
  insideHouseLot(x: number, z: number, year: number, pad = 0.2): boolean {
    const f = this.lotsF
    if (!f) return false
    const list = this.lotCells.get(gridKey(Math.floor(x / LOT_CELL), Math.floor(z / LOT_CELL)))
    if (!list) return false
    for (let k = 0; k < list.length; k++) {
      const o = list[k] * 8
      if (year < f[o + 5] || year >= f[o + 6]) continue
      const dx = x - f[o], dz = z - f[o + 1]
      const rot = f[o + 2]
      const cs = Math.cos(rot), sn = Math.sin(rot)
      const u = dx * cs + dz * sn
      const v = -dx * sn + dz * cs
      if (Math.abs(u) <= f[o + 3] * 0.5 + pad && Math.abs(v) <= f[o + 4] * 0.5 + pad) return true
    }
    return false
  }

  private collectHitsFromList(list: readonly number[], x: number, z: number, year: number, count: number, bounds?: readonly number[]): number {
    const life = this.lifeTable
    const {
      boxGeom, boxLife, boxFlags,
      discGeom, discLife, discFlags,
      ringGeom, ringLife, ringFlags,
      polyMeta, polyPts, polyLife, polyFlags,
    } = this.data
    let n = count

    for (let k = 0; k < list.length && n < MAX_HITS; k++) {
      if (bounds) {
        const bo = k * 4
        if (x < bounds[bo] || x > bounds[bo + 1] || z < bounds[bo + 2] || z > bounds[bo + 3]) continue
      }
      const enc = list[k]
      const kind = enc & 3
      const idx = enc >>> 2

      let lifeId = 0
      let rawY0 = 0
      let rawY1 = 0
      let flags = 0

      if (kind === PRIM_BOX) {
        const o = idx * 8
        const dx = x - boxGeom[o], dz = z - boxGeom[o + 1]
        const cos = boxGeom[o + 4], sin = boxGeom[o + 5]
        const u = dx * cos + dz * sin
        if (Math.abs(u) > boxGeom[o + 2]) continue
        const v = -dx * sin + dz * cos
        if (Math.abs(v) > boxGeom[o + 3]) continue
        rawY0 = boxGeom[o + 6]
        rawY1 = boxGeom[o + 7]
        lifeId = boxLife[idx]
        flags = boxFlags[idx]
      } else if (kind === PRIM_DISC) {
        const o = idx * 5
        const dx = x - discGeom[o], dz = z - discGeom[o + 1], r = discGeom[o + 2]
        if (dx * dx + dz * dz > r * r) continue
        rawY0 = discGeom[o + 3]
        rawY1 = discGeom[o + 4]
        lifeId = discLife[idx]
        flags = discFlags[idx]
      } else if (kind === PRIM_RING) {
        const o = idx * 11
        const dx = x - ringGeom[o], dz = z - ringGeom[o + 1]
        const rx = ringGeom[o + 2], rz = ringGeom[o + 3], th = ringGeom[o + 4]
        const cos = ringGeom[o + 5], sin = ringGeom[o + 6]
        const u = dx * cos + dz * sin
        const v = -dx * sin + dz * cos
        const ro2 = (u / rx) ** 2 + (v / rz) ** 2
        if (ro2 > 1.0001) continue
        const irx = Math.max(0.1, rx - th)
        const irz = Math.max(0.1, rz - th)
        const ri2 = (u / irx) ** 2 + (v / irz) ** 2
        if (ri2 < 0.9999) continue
        const a0 = ringGeom[o + 7], a1 = ringGeom[o + 8]
        if (a1 - a0 < Math.PI * 2 - 1e-4) {
          let ang = Math.atan2(v, u)
          while (ang < a0) ang += Math.PI * 2
          while (ang > a0 + Math.PI * 2) ang -= Math.PI * 2
          if (ang > a1) continue
        }
        rawY0 = ringGeom[o + 9]
        rawY1 = ringGeom[o + 10]
        lifeId = ringLife[idx]
        flags = ringFlags[idx]
      } else {
        const o = idx * 8
        if (x < polyMeta[o + 4] || x > polyMeta[o + 5] || z < polyMeta[o + 6] || z > polyMeta[o + 7]) continue
        if (!pointInPolySlice(x, z, polyPts, polyMeta[o], polyMeta[o + 1])) continue
        rawY0 = polyMeta[o + 2]
        rawY1 = polyMeta[o + 3]
        lifeId = polyLife[idx]
        flags = polyFlags[idx]
      }

      const li = lifeId * 4
      let y0 = rawY0
      let y1 = rawY1
      if (li + 3 < life.length) {
        const begun = life[li]
        const from = life[li + 1]
        const to = life[li + 2]
        if (year < begun || year >= to) continue
        if (from > begun && year < from) {
          const ground = life[li + 3]
          const rise = Math.max(0, Math.min(1, (year - begun) / Math.max(0.001, from - begun)))
          y0 = ground + (rawY0 - ground) * rise
          y1 = ground + (rawY1 - ground) * rise
        }
      }
      this.hitY0[n] = y0
      this.hitY1[n] = y1
      this.hitFlags[n] = flags
      n++
    }
    return n
  }

  /**
   * Sample the canonical walkable surface height and obstacle status at `(x, z, year)`.
   * Completely stateless and camera-independent when `refY` is omitted.
   */
  sample(x: number, z: number, year: number, refY?: number, checkLots = true, needWalkable = true): WalkSurfaceSample {
    const ty = this.terrainY(x, z)
    const baseY = this.roadQuadY(x, z, year, ty)

    let hitCount = 0
    const cellList = this.cells.get(gridKey(Math.floor(x / GRID_CELL), Math.floor(z / GRID_CELL)))
    if (cellList) hitCount = this.collectHitsFromList(cellList, x, z, year, hitCount)
    if (this.bigPrims.length) hitCount = this.collectHitsFromList(this.bigPrims, x, z, year, hitCount, this.bigBounds)

    // Fast path: open ground / street with no overlapping architectural solids
    if (hitCount === 0) {
      if (!needWalkable) {
        return { y: baseY, walkable: true, onStructure: false, onBridge: false, blocked: false }
      }
      const wet = this.wetAt([x, z])
      const inLot = !wet && checkLots && this.insideHouseLot(x, z, year, 0.2)
      const walkable = !wet && !inLot
      return { y: baseY, walkable, onStructure: false, onBridge: false, blocked: !walkable }
    }

    let wetCached: boolean | undefined
    const isWet = () => (wetCached ??= this.wetAt([x, z]))

    const hasHeadroom = (candY: number, isBridge: boolean, isSlab: boolean): boolean => {
      const bodyLo = candY + 0.28
      const bodyHi = candY + 1.72
      for (let i = 0; i < hitCount; i++) {
        const fl = this.hitFlags[i]
        const y0 = this.hitY0[i]
        const y1 = this.hitY1[i]
        // Solid body overlap check
        if ((fl & WALK_FLAG_SOLID) !== 0 && y0 < bodyHi && y1 > bodyLo) {
          return false
        }
        // Reject bare terrain underneath a floor/plaza slab or bridge deck (prevents walking under floating slab edges!)
        if (!isSlab && !isBridge && (fl & (WALK_FLAG_GROUND_SLAB | WALK_FLAG_BRIDGE_DECK)) !== 0) {
          if (y1 > candY + 0.14 && y1 <= candY + 6.5) return false
        }
        // Reject lower stacked sub-bedding slabs underneath an upper paving slab
        if (isSlab && !isBridge && (fl & WALK_FLAG_GROUND_SLAB) !== 0) {
          if (y1 > candY + 0.14 && y1 <= candY + 2.6) return false
        }
      }
      return true
    }

    let bestY = -Infinity
    let bestBridge = false
    let bestStructure = false
    let foundWalkable = false

    let bestRefDelta = Infinity
    let fallbackSlabY = -Infinity
    let fallbackBridgeY = -Infinity

    const consider = (candY: number, isBridge: boolean, isSlab: boolean) => {
      if (!hasHeadroom(candY, isBridge, isSlab)) return
      if (refY !== undefined) {
        // When tracking a reference elevation (e.g., player climbing multi-level structures),
        // prefer the closest valid floor no higher than refY + 2.2 (or any bridge deck over water).
        if (!isBridge && candY > refY + 2.2 && foundWalkable) return
        const d = Math.abs(candY - refY)
        if (!foundWalkable || (isBridge && !bestBridge && isWet()) || d < bestRefDelta) {
          foundWalkable = true
          bestRefDelta = d
          bestY = candY
          bestBridge = isBridge
          bestStructure = isBridge || isSlab
        }
        return
      }
      // Stateless deterministic selection: bridge decks take priority over riverbed; otherwise highest clear floor.
      if (!foundWalkable) {
        foundWalkable = true
        bestY = candY
        bestBridge = isBridge
        bestStructure = isBridge || isSlab
        return
      }
      if (isBridge && !bestBridge) {
        bestY = candY
        bestBridge = true
        bestStructure = true
        return
      }
      if (bestBridge && !isBridge) return
      if (candY > bestY) {
        bestY = candY
        bestBridge = isBridge
        bestStructure = isBridge || isSlab
      }
    }

    for (let i = 0; i < hitCount; i++) {
      const fl = this.hitFlags[i]
      if ((fl & WALK_FLAG_WALKABLE_TOP) === 0) continue
      const y1 = this.hitY1[i]
      const isBridge = (fl & WALK_FLAG_BRIDGE_DECK) !== 0
      const isSlab = (fl & WALK_FLAG_GROUND_SLAB) !== 0
      if (isBridge && y1 > fallbackBridgeY) fallbackBridgeY = y1
      if (isSlab && y1 > fallbackSlabY) fallbackSlabY = y1
      consider(y1, isBridge, isSlab)
    }

    if (refY !== undefined || !foundWalkable || (!bestBridge && baseY > bestY)) {
      if (!isWet()) {
        consider(baseY, false, false)
      }
    }

    if (foundWalkable) {
      const inLot = needWalkable && !bestBridge && checkLots && this.insideHouseLot(x, z, year, 0.2)
      return {
        y: bestY,
        walkable: !inLot,
        onStructure: bestStructure,
        onBridge: bestBridge,
        blocked: inLot,
      }
    }

    // Blocked (e.g. inside a temple wall, column, statue pedestal, parapet, or unbridged water):
    // still return the nearest sensible architectural floor height so transient overlap never sinks underground.
    const safeY =
      fallbackBridgeY > -Infinity
        ? fallbackBridgeY
        : fallbackSlabY > -Infinity
          ? Math.max(baseY, fallbackSlabY)
          : baseY
    return {
      y: safeY,
      walkable: false,
      onStructure: fallbackBridgeY > -Infinity || fallbackSlabY > -Infinity,
      onBridge: fallbackBridgeY > -Infinity,
      blocked: true,
    }
  }

  /** Convenience helper returning only the walkable elevation at `(x, z, year)`. */
  heightAt(x: number, z: number, year: number, refY?: number): number {
    return this.sample(x, z, year, refY, false, false).y
  }

  /**
   * True when `(x, z)` and a small clearance radius around it are walkable at `year`
   * without abrupt vertical drops exceeding `maxStepY`.
   */
  isClearPoint(x: number, z: number, year: number, pad = 0.55, maxStepY = 0.75, centerSample?: WalkSurfaceSample): WalkSurfaceSample | null {
    const center = centerSample ?? this.sample(x, z, year)
    if (!center.walkable) return null
    if (pad <= 0) return center
    for (let k = 0; k < 4; k++) {
      const ox = k === 0 ? pad : k === 1 ? -pad : 0
      const oz = k === 2 ? pad : k === 3 ? -pad : 0
      const nb = this.sample(x + ox, z + oz, year)
      if (!nb.walkable || Math.abs(nb.y - center.y) > maxStepY) return null
    }
    return center
  }

  /**
   * True when every sampled point along the segment `(x0, z0) -> (x1, z1)` at spacing `<= stepM`
   * has walkable clearance of radius `pad` and smooth vertical continuity (`<= maxStepY` per step).
   * Prevents navmesh edges and piazza stroll legs from piercing thin walls (`0.55 m` balustrades)
   * or narrow solid props (`noticeboard-album`, stalls, benches, lamp posts).
   */
  isSegmentClear(
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    year: number,
    stepM = 0.65,
    pad = 0.34,
    maxStepY = 0.80,
  ): boolean {
    const start = this.isClearPoint(x0, z0, year, pad, maxStepY)
    if (!start) return false
    const d = Math.hypot(x1 - x0, z1 - z0)
    if (d < 0.05) return true
    const steps = Math.max(2, Math.ceil(d / Math.max(0.25, stepM)))
    let prevY = start.y
    for (let k = 1; k <= steps; k++) {
      const u = k / steps
      const mx = x0 + (x1 - x0) * u
      const mz = z0 + (z1 - z0) * u
      const pt = this.isClearPoint(mx, mz, year, pad, maxStepY)
      if (!pt || Math.abs(pt.y - prevY) > maxStepY) return false
      prevY = pt.y
    }
    return true
  }

  /**
   * True when every sample point of a candidate prop footprint lies on an unobstructed,
   * level walkable surface (no interior balustrade walls, columns, colonnades, or basins).
   */
  isFootprintClear(samples: readonly V2[], year: number, maxDeltaY = 0.85): boolean {
    if (!samples.length) return true
    let minY = Infinity
    let maxY = -Infinity
    for (let i = 0; i < samples.length; i++) {
      const p = samples[i]
      const sm = this.sample(p[0], p[1], year, undefined, false, true)
      if (!sm.walkable) return false
      if (sm.y < minY) minY = sm.y
      if (sm.y > maxY) maxY = sm.y
      if (maxY - minY > maxDeltaY) return false
    }
    return true
  }
}

export function createWalkSurfaceIndex(inputs: WalkSurfaceIndexInputs): WalkSurfaceIndex {
  return new WalkSurfaceIndex(inputs)
}
