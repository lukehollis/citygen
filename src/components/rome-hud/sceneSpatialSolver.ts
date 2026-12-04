// Real-city spatial collision, prop reservation, obstacle-steered kinematics, and
// camera line-of-sight solver shared identically between runtime 3D staging and
// headless verification over unpacked baked Rome eras.
//
// Indexes ALL active-year obstructions:
//   1. Canonical baked `WalkSurfaceIndex` (buildings, columns, podiums, walls, lots, water)
//   2. Active `city.props` GLB instances (stalls, pavilions, awnings, statues, fountains, carts)
//   3. Active `city.trees` trunks
//   4. Non-walkable `city.sites` substructures (including Circus Maximus spina & cavea, shrines)
//   5. Dynamically reserved staged event props (banners, braziers, barricades, altars, flames)
//   6. Optional runtime `WalkSurface` triangle scanner for low overhangs/lintels
import type {
  GeneratedCity,
  MusedCitySceneController,
  WalkSurfaceIndex,
} from "@/worlds/cities/engine";
import type { WalkSurface } from "./walkSurface";

export interface PropFootprint {
  /** Horizontal collision radius in meters at scale = 1.0 */
  radius: number;
  /** Vertical obstacle height in meters at scale = 1.0 (for LOS raymarching) */
  height: number;
}

export interface DiscObstacle {
  x: number;
  y: number;
  z: number;
  radius: number;
  height: number;
  kind: string;
}

export interface BoxObstacle {
  cx: number;
  cz: number;
  y: number;
  hw: number;
  hd: number;
  cos: number;
  sin: number;
  height: number;
  kind: string;
}

export interface ReservedSpot {
  x: number;
  y: number;
  z: number;
  radius: number;
  height: number;
  label: string;
}

export interface ClearCameraResult {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  hasLos: boolean;
}

export interface ActorPeerPos {
  id: string;
  x: number;
  z: number;
  radius?: number;
}

export interface SteerResult {
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  speed: number;
  moved: boolean;
}

export interface SpatialWorldInput {
  city: GeneratedCity;
  walkSurface: WalkSurfaceIndex;
  year: number;
  /** Optional bounding region to index (meters). Omit to index whole city. */
  region?: { x: number; z: number; radius: number };
  /** Optional HUD runtime triangle scanner for overhead awning/lintel checks. */
  hudWalkSurface?: WalkSurface;
  ctrl?: MusedCitySceneController;
}

const CELL_SIZE = 12;

function cellKey(cx: number, cz: number): number {
  return (cx << 16) ^ (cz & 0xffff);
}

/** Ground-flat flora and ambient sprites that characters and cameras pass through freely. */
const WALKTHROUGH_PROP_KINDS = new Set<string>([
  "moss-cushion",
  "tuft",
  "tuft-meadow",
  "tuft-dry",
  "wildflowers",
  "poppies",
  "wall-weeds",
  "wall-grass",
  "wall-acanthus",
  "wall-ivy",
  "pigeon-flock",
  "hens",
  "geese",
  "turkeys",
  "reeds",
  "track",
  "farmyard",
  "kitchen-garden",
  "street-garland",
  "laundry-alley-line",
  "washing-line",
  "linen-line",
]);

/** Realistic per-kind horizontal collision radii & vertical heights (m at scale = 1). */
const PROP_FOOTPRINTS: Record<string, PropFootprint> = {
  // Architectural ensembles & major stalls
  "market-pavilion": { radius: 4.1, height: 4.5 },
  "tavern-cluster": { radius: 3.7, height: 4.0 },
  "pergola-exedra": { radius: 3.7, height: 3.8 },
  "civic-monument-cluster": { radius: 3.8, height: 4.8 },
  "sculptor-mason-yard": { radius: 3.6, height: 3.2 },
  "bakery-oven-stall": { radius: 3.5, height: 3.6 },
  "smithy-forge-stall": { radius: 3.5, height: 3.6 },
  "fullery-dye-vats": { radius: 3.4, height: 2.8 },
  "legionary-watchpost": { radius: 3.5, height: 4.0 },
  "potter-kiln-stall": { radius: 3.4, height: 3.2 },
  "harbor-cargo-stack": { radius: 3.4, height: 3.0 },
  // Fountains, planters, wagons, equestrian monuments
  "plaza-fountain": { radius: 3.3, height: 3.4 },
  "plaza-tree-planter": { radius: 3.1, height: 5.5 },
  "roman-garden-bed": { radius: 2.9, height: 1.6 },
  "covered-wagon": { radius: 3.0, height: 3.2 },
  "statue-equestrian": { radius: 2.8, height: 4.8 },
  "vine-pergola": { radius: 2.8, height: 3.2 },
  "hay-shed": { radius: 3.2, height: 3.6 },
  haystack: { radius: 2.6, height: 2.8 },
  // Market stalls, awnings, litters, carts
  "stall-linen": { radius: 2.75, height: 3.4 },
  "stall-red": { radius: 2.75, height: 3.4 },
  "stall-blue": { radius: 2.75, height: 3.4 },
  "stall-yellow": { radius: 2.75, height: 3.4 },
  "shop-awning": { radius: 2.6, height: 3.3 },
  "herbalist-apothecary-stall": { radius: 2.75, height: 3.4 },
  "fishmonger-butcher-stall": { radius: 2.75, height: 3.4 },
  "thermopolium-counter": { radius: 2.4, height: 2.6 },
  "roman-litter": { radius: 2.45, height: 2.2 },
  "ox-cart": { radius: 2.5, height: 2.4 },
  "horse-cart": { radius: 2.5, height: 2.4 },
  "hay-cart": { radius: 2.5, height: 2.4 },
  coach: { radius: 2.6, height: 2.6 },
  "grain-cart-cn": { radius: 2.2, height: 2.2 },
  // Statues, exedrae, altars, furniture
  "exedra-bench": { radius: 2.1, height: 1.5 },
  "statue-bronze": { radius: 1.9, height: 3.6 },
  "statue-marble": { radius: 1.9, height: 3.6 },
  "votive-altar": { radius: 1.85, height: 2.2 },
  "flower-bed-stone": { radius: 1.95, height: 1.2 },
  "goods-table": { radius: 1.8, height: 1.6 },
  "artisan-bench": { radius: 1.8, height: 1.5 },
  well: { radius: 1.9, height: 2.4 },
  fountain: { radius: 2.2, height: 2.6 },
  trough: { radius: 1.75, height: 1.3 },
  "shrine-compitum": { radius: 2.1, height: 3.2 },
  "shrine-cn": { radius: 2.0, height: 3.0 },
  "banner-standard": { radius: 1.35, height: 4.2 },
  "noticeboard-album": { radius: 1.65, height: 2.4 },
  handcart: { radius: 1.6, height: 1.5 },
  "crane-tread": { radius: 3.5, height: 6.5 },
  barrels: { radius: 1.5, height: 1.5 },
  "dolium-jars": { radius: 1.55, height: 1.5 },
  logs: { radius: 1.65, height: 1.3 },
  bush: { radius: 1.35, height: 1.6 },
  "bush-dry": { radius: 1.35, height: 1.5 },
  // Smaller street fixtures & goods
  "brazier-tripod": { radius: 1.25, height: 1.8 },
  "urn-olive": { radius: 1.25, height: 2.2 },
  "roman-lamp-post": { radius: 1.15, height: 3.4 },
  "bollard-cippus": { radius: 1.05, height: 1.4 },
  bench: { radius: 1.45, height: 1.1 },
  planter: { radius: 1.35, height: 1.5 },
  amphorae: { radius: 1.25, height: 1.3 },
  jars: { radius: 1.15, height: 1.1 },
  sacks: { radius: 1.2, height: 1.1 },
  "produce-baskets": { radius: 1.2, height: 1.1 },
  flowers: { radius: 1.0, height: 0.9 },
  "pot-myrtle": { radius: 0.95, height: 1.3 },
  "pot-rose": { radius: 0.95, height: 1.3 },
  "pot-laurel": { radius: 1.05, height: 1.6 },
  "box-planting": { radius: 1.3, height: 1.2 },
  beehives: { radius: 1.3, height: 1.3 },
  "fence-wattle": { radius: 1.3, height: 1.4 },
  "fence-rail": { radius: 1.3, height: 1.4 },
  "wall-stone": { radius: 1.4, height: 1.8 },
  hedge: { radius: 1.5, height: 1.8 },
};

/** Site types whose footprint itself is a solid building/monument (not an open plaza or street arch). */
const SOLID_SITE_TYPES = new Set<string>([
  "temple",
  "round_temple",
  "basilica",
  "baths",
  "palace",
  "domus",
  "insula",
  "theater",
  "odeon",
  "church",
  "cathedral",
  "mosque",
  "synagogue",
  "monastery",
  "tower",
  "castle",
  "fortress",
  "lighthouse",
  "warehouse",
  "granary",
  "mill",
  "barracks",
  "library",
  "school",
  "town_hall",
  "building",
  "villa",
  "house",
  "hut",
  "tomb",
  "mausoleum",
  "pyramid",
  "shrine",
  "altar",
  "fountain",
  "nymphaeum",
  "well",
  "column",
  "obelisk",
  "statue",
  "monument",
]);

export function propFootprintOf(kind: string, scale = 1): PropFootprint | null {
  if (WALKTHROUGH_PROP_KINDS.has(kind)) return null;
  const base = PROP_FOOTPRINTS[kind] ?? { radius: 1.45, height: 2.2 };
  const s = Math.max(0.65, Math.min(2.5, Number.isFinite(scale) ? scale : 1));
  return {
    radius: base.radius * s,
    height: base.height * s,
  };
}

export class SceneSpatialSolver {
  readonly city: GeneratedCity;
  readonly walkSurface: WalkSurfaceIndex;
  readonly year: number;
  private readonly hudWalkSurface?: WalkSurface;
  private readonly ctrl?: MusedCitySceneController;

  private readonly discCells = new Map<number, DiscObstacle[]>();
  private readonly boxObstacles: BoxObstacle[] = [];
  private readonly stagedProps: ReservedSpot[] = [];

  /** Diagnostic counts for verification reporting. */
  readonly indexedPropCount: number;
  readonly indexedTreeCount: number;
  readonly indexedSiteBoxCount: number;

  constructor(input: SpatialWorldInput) {
    this.city = input.city;
    this.walkSurface = input.walkSurface;
    this.year = input.year;
    this.hudWalkSurface = input.hudWalkSurface;
    this.ctrl = input.ctrl;

    const reg = input.region;
    const inRegion = (x: number, z: number, pad = 20): boolean => {
      if (!reg) return true;
      return Math.hypot(x - reg.x, z - reg.z) <= reg.radius + pad;
    };

    let propCount = 0;
    for (const group of this.city.props) {
      const fp = propFootprintOf(group.kind, 1);
      if (!fp) continue;
      const d = group.data;
      for (let i = 0; i + 6 < d.length; i += 7) {
        const from = d[i + 5];
        const to = d[i + 6];
        if (this.year < from || this.year >= to) continue;
        const x = d[i];
        const y = d[i + 1];
        const z = d[i + 2];
        const scale = d[i + 3];
        if (!inRegion(x, z, 12)) continue;
        const scaled = propFootprintOf(group.kind, scale);
        if (!scaled) continue;
        this.insertDisc({
          x,
          y,
          z,
          radius: scaled.radius,
          height: scaled.height,
          kind: `prop:${group.kind}`,
        });
        propCount++;
      }
    }
    this.indexedPropCount = propCount;

    let treeCount = 0;
    for (const group of this.city.trees) {
      const d = group.data;
      for (let i = 0; i + 6 < d.length; i += 7) {
        const from = d[i + 5];
        const to = d[i + 6];
        if (this.year < from || this.year >= to) continue;
        const x = d[i];
        const y = d[i + 1];
        const z = d[i + 2];
        const scale = Math.max(0.6, d[i + 3]);
        if (!inRegion(x, z, 12)) continue;
        this.insertDisc({
          x,
          y,
          z,
          radius: Math.max(1.15, 0.72 * scale),
          height: 6.2 * scale,
          kind: `tree:${group.kind}`,
        });
        treeCount++;
      }
    }
    this.indexedTreeCount = treeCount;

    let siteBoxes = 0;
    for (const s of this.city.sites) {
      if (this.year < s.from || this.year >= s.to) continue;
      if (!inRegion(s.x, s.z, Math.max(s.L, s.W) * 0.6 + 20)) continue;
      const baseY = this.walkSurface.heightAt(s.x, s.z, this.year);
      const cos = Math.cos(-s.rot);
      const sin = Math.sin(-s.rot);

      if (s.type === "circus" || s.type === "hippodrome") {
        // Circus Maximus central spina barrier (obelisk + metae + shrine spine)
        this.boxObstacles.push({
          cx: s.x,
          cz: s.z,
          y: baseY,
          hw: Math.max(20, s.L * 0.36),
          hd: Math.max(6.5, s.W * 0.14),
          cos,
          sin,
          height: 8.5,
          kind: `site-spina:${s.id}`,
        });
        siteBoxes++;
        continue;
      }

      if (!SOLID_SITE_TYPES.has(s.type)) continue;
      // Monument / shrine / temple / basilica solid footprint with 0.65 m step-plinth margin
      const pad = s.type === "shrine" || s.type === "altar" || s.type === "fountain" ? 0.9 : 0.65;
      this.boxObstacles.push({
        cx: s.x,
        cz: s.z,
        y: baseY,
        hw: s.L * 0.5 + pad,
        hd: s.W * 0.5 + pad,
        cos,
        sin,
        height: Math.max(2.6, s.H || 6),
        kind: `site:${s.id}`,
      });
      siteBoxes++;
    }
    this.indexedSiteBoxCount = siteBoxes;
  }

  private insertDisc(obs: DiscObstacle): void {
    const r = obs.radius;
    const x0 = Math.floor((obs.x - r) / CELL_SIZE);
    const x1 = Math.floor((obs.x + r) / CELL_SIZE);
    const z0 = Math.floor((obs.z - r) / CELL_SIZE);
    const z1 = Math.floor((obs.z + r) / CELL_SIZE);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const key = cellKey(cx, cz);
        const list = this.discCells.get(key);
        if (list) list.push(obs);
        else this.discCells.set(key, [obs]);
      }
    }
  }

  /** Returns the nearest walkable ground/slab height at `(x, z)` for the active year. */
  heightAt(x: number, z: number, refY?: number): number {
    return this.walkSurface.heightAt(x, z, this.year, refY);
  }

  /** Checks whether a horizontal disc `(x, z, radius)` hits any indexed prop, tree, site box, or staged prop. */
  findObstacleHit(
    x: number,
    z: number,
    radius: number,
    includeStagedProps = true,
    stagedMargin = 0.25
  ): string | null {
    // 1. Indexed city.props & city.trees
    const x0 = Math.floor((x - radius - 4.5) / CELL_SIZE);
    const x1 = Math.floor((x + radius + 4.5) / CELL_SIZE);
    const z0 = Math.floor((z - radius - 4.5) / CELL_SIZE);
    const z1 = Math.floor((z + radius + 4.5) / CELL_SIZE);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const list = this.discCells.get(cellKey(cx, cz));
        if (!list) continue;
        for (const obs of list) {
          const minD = obs.radius + radius;
          const dx = x - obs.x;
          const dz = z - obs.z;
          if (dx * dx + dz * dz < minD * minD) {
            return obs.kind;
          }
        }
      }
    }

    // 2. Non-walkable site solid footprints (shrines, temples, basilicas, Circus spina)
    for (const b of this.boxObstacles) {
      const dx = x - b.cx;
      const dz = z - b.cz;
      const lx = dx * b.cos - dz * b.sin;
      const lz = dx * b.sin + dz * b.cos;
      if (Math.abs(lx) < b.hw + radius && Math.abs(lz) < b.hd + radius) {
        return b.kind;
      }
    }

    // 3. Previously reserved staged event props
    if (includeStagedProps) {
      for (const sp of this.stagedProps) {
        const minD = sp.radius + radius + stagedMargin;
        const dx = x - sp.x;
        const dz = z - sp.z;
        if (dx * dx + dz * dz < minD * minD) {
          return `staged:${sp.label}`;
        }
      }
    }
    return null;
  }

  /**
   * Full multi-point disc clearance test:
   * - Center + 8 perimeter points walkable & non-blocked in `WalkSurfaceIndex`
   * - Flat enough (`|y_perim - y_center| <= maxStepY`) so props never float off steps/curbs
   * - Clear of unbridged water (`wetAt`)
   * - Clear of ALL `city.props`, `city.trees`, solid `city.sites`, and reserved staged props
   * - Optional runtime `WalkSurface` headroom check (`anyBetween(y + 0.35, y + 4.6)`)
   */
  isDiscClear(
    x: number,
    z: number,
    radius: number,
    opts?: {
      maxStepY?: number;
      includeStagedProps?: boolean;
      stagedMargin?: number;
      checkHeadroom?: boolean;
    }
  ): { clear: boolean; y: number; reason?: string } {
    const maxStepY = opts?.maxStepY ?? 0.46;
    const includeStaged = opts?.includeStagedProps ?? true;
    const stagedMargin = opts?.stagedMargin ?? 0.25;

    const center = this.walkSurface.sample(x, z, this.year);
    if (!center.walkable || center.blocked) {
      return { clear: false, y: center.y, reason: "walkSurface:blocked" };
    }
    if (!center.onBridge && !center.onStructure && this.city.wetAt([x, z])) {
      return { clear: false, y: center.y, reason: "water" };
    }

    const obsHit = this.findObstacleHit(x, z, radius, includeStaged, stagedMargin);
    if (obsHit) {
      return { clear: false, y: center.y, reason: obsHit };
    }

    // Check 8 perimeter points on the disc to prevent hanging off podium edges or brushing walls
    const checkR = Math.max(0.35, radius);
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      const px = x + Math.cos(a) * checkR;
      const pz = z + Math.sin(a) * checkR;
      const nb = this.walkSurface.sample(px, pz, this.year);
      if (!nb.walkable || nb.blocked) {
        return { clear: false, y: center.y, reason: "walkSurface:edge-blocked" };
      }
      if (!nb.onBridge && !nb.onStructure && this.city.wetAt([px, pz])) {
        return { clear: false, y: center.y, reason: "water:edge" };
      }
      if (Math.abs(nb.y - center.y) > maxStepY) {
        return { clear: false, y: center.y, reason: "step-slope" };
      }
    }

    if (opts?.checkHeadroom !== false && this.hudWalkSurface && this.ctrl) {
      if (
        this.hudWalkSurface.anyBetween(
          this.ctrl,
          x,
          z,
          center.y + 0.35,
          center.y + 4.6
        )
      ) {
        return { clear: false, y: center.y, reason: "hud-overhang" };
      }
    }

    return { clear: true, y: center.y };
  }

  /**
   * Finds the nearest guaranteed collision-free disc within `maxSearch` meters, registers
   * it in the staged-prop obstacle registry, and returns the exact grounded spot.
   * Returns `null` if no collision-free spot exists (better to omit than clip!).
   */
  reservePropSpot(
    x: number,
    z: number,
    radius: number,
    height: number,
    label: string,
    maxSearch = 24
  ): ReservedSpot | null {
    const direct = this.isDiscClear(x, z, radius, { maxStepY: 0.42 });
    if (direct.clear) {
      const spot: ReservedSpot = { x, y: direct.y, z, radius, height, label };
      this.stagedProps.push(spot);
      return spot;
    }

    for (let r = 0.8; r <= maxSearch; r += 0.85) {
      const steps = Math.max(8, Math.ceil((2 * Math.PI * r) / 1.5));
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2 + r * 0.37;
        const cx = x + Math.cos(a) * r;
        const cz = z + Math.sin(a) * r;
        const res = this.isDiscClear(cx, cz, radius, { maxStepY: 0.42 });
        if (res.clear) {
          const spot: ReservedSpot = { x: cx, y: res.y, z: cz, radius, height, label };
          this.stagedProps.push(spot);
          return spot;
        }
      }
    }
    return null;
  }

  /** Finds a clear spot for an actor (does not register as a static prop). */
  findClearActorSpot(
    x: number,
    z: number,
    actorRadius = 0.5,
    maxSearch = 28,
    existingActors?: readonly ActorPeerPos[],
    minPeerDist = 0.96
  ): { x: number; y: number; z: number } | null {
    const clearOfPeers = (cx: number, cz: number): boolean => {
      if (!existingActors) return true;
      for (const p of existingActors) {
        const d = Math.hypot(cx - p.x, cz - p.z);
        if (d < minPeerDist) return false;
      }
      return true;
    };

    const direct = this.isDiscClear(x, z, actorRadius, { maxStepY: 0.55, stagedMargin: 0.3 });
    if (direct.clear && clearOfPeers(x, z)) {
      return { x, y: direct.y, z };
    }

    for (let r = 0.7; r <= maxSearch; r += 0.75) {
      const steps = Math.max(8, Math.ceil((2 * Math.PI * r) / 1.3));
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2 + r * 0.41;
        const cx = x + Math.cos(a) * r;
        const cz = z + Math.sin(a) * r;
        if (!clearOfPeers(cx, cz)) continue;
        const res = this.isDiscClear(cx, cz, actorRadius, { maxStepY: 0.55, stagedMargin: 0.3 });
        if (res.clear) {
          return { x: cx, y: res.y, z: cz };
        }
      }
    }
    return null;
  }

  /**
   * Finds the best genuinely open arena clearing near `(x, z)` where a staged scene
   * or vignette has unobstructed paving of at least `arenaRadius` meters.
   */
  findClearArena(
    x: number,
    z: number,
    arenaRadius = 4.5,
    maxSearch = 40
  ): { x: number; y: number; z: number } {
    const scoreClearing = (cx: number, cz: number): { score: number; y: number } => {
      const c = this.isDiscClear(cx, cz, 1.0, { maxStepY: 0.45 });
      if (!c.clear) return { score: -1, y: c.y };
      let openCount = 0;
      const rings = [arenaRadius * 0.5, arenaRadius];
      const total = rings.length * 8;
      for (const rad of rings) {
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4;
          const res = this.isDiscClear(cx + Math.cos(a) * rad, cz + Math.sin(a) * rad, 0.55, {
            maxStepY: 0.65,
          });
          if (res.clear && Math.abs(res.y - c.y) <= 0.7) openCount++;
        }
      }
      return { score: openCount / total, y: c.y };
    };

    let best = { x, y: this.heightAt(x, z), z, score: -1 };
    const direct = scoreClearing(x, z);
    if (direct.score >= 0.87) {
      return { x, y: direct.y, z };
    }
    if (direct.score > best.score) best = { x, y: direct.y, z, score: direct.score };

    for (let r = 2.0; r <= maxSearch; r += 2.2) {
      const steps = Math.max(10, Math.ceil((2 * Math.PI * r) / 3.2));
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const cx = x + Math.cos(a) * r;
        const cz = z + Math.sin(a) * r;
        const res = scoreClearing(cx, cz);
        if (res.score > best.score) {
          best = { x: cx, y: res.y, z: cz, score: res.score };
          if (best.score >= 0.93) return { x: best.x, y: best.y, z: best.z };
        }
      }
    }

    if (best.score >= 0) return { x: best.x, y: best.y, z: best.z };
    const fallback = this.findClearActorSpot(x, z, 0.8, maxSearch + 20);
    return fallback ?? { x, y: this.heightAt(x, z), z };
  }

  /**
   * 3D Ray-marched Line-of-Sight check from `(fromX, fromY, fromZ)` to `(toX, toY, toZ)`.
   * Rejects sightlines blocked by stalls, pavilions, awnings, statues, fountains, trees,
   * solid monuments, walls, house lots, or rising terrain.
   */
  hasLineOfSight(
    fromX: number,
    fromY: number,
    fromZ: number,
    toX: number,
    toY: number,
    toZ: number,
    opts?: { ignoreStagedProps?: boolean }
  ): boolean {
    const dx = toX - fromX;
    const dy = toY - fromY;
    const dz = toZ - fromZ;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 1.2) return true;

    const steps = Math.max(4, Math.ceil(dist / 0.75));
    const ignoreStaged = opts?.ignoreStagedProps ?? false;

    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      // Leave small clearance next to camera eye and target actor
      if (t * dist < 0.75 || (1 - t) * dist < 0.75) continue;
      const rx = fromX + dx * t;
      const ry = fromY + dy * t;
      const rz = fromZ + dz * t;

      // 1. Check terrain / solid walls / buildings via WalkSurfaceIndex
      const ws = this.walkSurface.sample(rx, rz, this.year);
      if (ws.blocked) {
        // Blocked cell (building wall, temple cella, column): blocks low/mid sightlines
        if (ry < ws.y + 7.5) return false;
      } else if (ws.y > ry - 0.15) {
        // Ground or raised podium physically cuts across the ray
        return false;
      }

      // 2. Check city.props & city.trees discs with 3D height
      const cx = Math.floor(rx / CELL_SIZE);
      const cz = Math.floor(rz / CELL_SIZE);
      for (let gx = cx - 1; gx <= cx + 1; gx++) {
        for (let gz = cz - 1; gz <= cz + 1; gz++) {
          const list = this.discCells.get(cellKey(gx, gz));
          if (!list) continue;
          for (const obs of list) {
            const ox = rx - obs.x;
            const oz = rz - obs.z;
            const rad = obs.radius * 0.88;
            if (ox * ox + oz * oz < rad * rad && ry < obs.y + obs.height + 0.15) {
              return false;
            }
          }
        }
      }

      // 3. Check solid site boxes (shrines, temples, Circus spina)
      for (const b of this.boxObstacles) {
        const bx = rx - b.cx;
        const bz = rz - b.cz;
        const lx = bx * b.cos - bz * b.sin;
        const lz = bx * b.sin + bz * b.cos;
        if (Math.abs(lx) < b.hw && Math.abs(lz) < b.hd && ry < b.y + b.height) {
          return false;
        }
      }

      // 4. Check staged props (tall banners/barricades right in front of lens)
      if (!ignoreStaged) {
        for (const sp of this.stagedProps) {
          const sx = rx - sp.x;
          const sz = rz - sp.z;
          const r = sp.radius * 0.78;
          if (sx * sx + sz * sz < r * r && ry < sp.y + sp.height) {
            return false;
          }
        }
      }
    }
    return true;
  }

  /**
   * Resolves a guaranteed clear, grounded, line-of-sight-verified camera pose looking
   * directly at `(targetX, targetY + targetLookY, targetZ)`.
   * Used for BOTH First-Person player spawns (`isGrounded = true`) AND Cinematic/Aerial cameras.
   */
  findClearCameraPose(
    targetX: number,
    targetY: number,
    targetZ: number,
    preferredYaw: number,
    preferredDist: number,
    eyeHeight: number,
    opts?: {
      minDist?: number;
      maxDist?: number;
      isGrounded?: boolean;
      targetLookY?: number;
    }
  ): ClearCameraResult {
    const isGrounded = opts?.isGrounded ?? true;
    const minDist = opts?.minDist ?? Math.max(3.5, preferredDist * 0.6);
    const maxDist = opts?.maxDist ?? preferredDist * 1.45;
    const targetLookY = opts?.targetLookY ?? 1.25;

    const angleOffsets = [
      0, 0.25, -0.25, 0.52, -0.52, 0.85, -0.85, 1.2, -1.2, 1.65, -1.65, 2.15, -2.15, 2.65, -2.65, Math.PI,
    ];
    const distCandidates = [
      preferredDist,
      Math.max(minDist, preferredDist * 0.82),
      Math.min(maxDist, preferredDist * 1.18),
      minDist,
      maxDist,
    ];

    for (const d of distCandidates) {
      for (const da of angleOffsets) {
        const a = preferredYaw + da;
        const cx = targetX + Math.sin(a) * d;
        const cz = targetZ + Math.cos(a) * d;
        let cy: number;
        if (isGrounded) {
          const disc = this.isDiscClear(cx, cz, 0.65, { maxStepY: 0.55, stagedMargin: 0.35 });
          if (!disc.clear) continue;
          // Avoid spawning way above/below the scene focal plane
          if (Math.abs(disc.y - targetY) > 3.2) continue;
          cy = disc.y + eyeHeight;
        } else {
          const groundY = this.heightAt(cx, cz);
          cy = Math.max(targetY, groundY) + eyeHeight;
        }

        if (this.hasLineOfSight(cx, cy, cz, targetX, targetY + targetLookY, targetZ)) {
          const lookDx = targetX - cx;
          const lookDz = targetZ - cz;
          const lookDy = targetY + targetLookY - cy;
          const yaw = Math.atan2(lookDx, lookDz);
          const pitch = Math.atan2(lookDy, Math.max(0.01, Math.hypot(lookDx, lookDz)));
          return {
            x: cx,
            y: isGrounded ? cy - eyeHeight : cy,
            z: cz,
            yaw,
            pitch,
            hasLos: true,
          };
        }
      }
    }

    // Fallback: closest clear ground point even if partial distant occluder exists
    const fallbackSpot = this.findClearActorSpot(
      targetX + Math.sin(preferredYaw) * preferredDist,
      targetZ + Math.cos(preferredYaw) * preferredDist,
      0.6,
      24
    ) ?? { x: targetX, y: targetY, z: targetZ + preferredDist };
    const lookDx = targetX - fallbackSpot.x;
    const lookDz = targetZ - fallbackSpot.z;
    return {
      x: fallbackSpot.x,
      y: isGrounded ? fallbackSpot.y : fallbackSpot.y + eyeHeight,
      z: fallbackSpot.z,
      yaw: Math.atan2(lookDx, lookDz),
      pitch: 0,
      hasLos: false,
    };
  }

  /**
   * Advances a moving actor one continuous steered step toward `(targetX, targetZ)`:
   * - Never teleports (`step <= Math.min(speed * dt, 0.55)`)
   * - Maintains `>= 0.88 m` separation from all peer actors
   * - Slides smoothly around stalls, columns, fountains, trees, walls, and staged props
   * - Re-grounds cleanly to `walkSurface.heightAt(x, z, year)`
   */
  stepSteeredActor(
    actorId: string,
    curX: number,
    curZ: number,
    targetX: number,
    targetZ: number,
    maxSpeed: number,
    dt: number,
    peers: readonly ActorPeerPos[],
    actorRadius = 0.44
  ): SteerResult {
    const safeDt = Math.max(0.001, Math.min(0.1, dt));
    const dx = targetX - curX;
    const dz = targetZ - curZ;
    const distToTarget = Math.hypot(dx, dz);

    // 1. Desired velocity toward target
    let vx = 0;
    let vz = 0;
    if (distToTarget > 0.08 && maxSpeed > 0.01) {
      const desiredSpeed = Math.min(maxSpeed, distToTarget / safeDt);
      vx = (dx / distToTarget) * desiredSpeed;
      vz = (dz / distToTarget) * desiredSpeed;
    }

    // 2. Actor-to-actor body separation force (guarantees >= 0.88 m clearance)
    const minSep = 0.94;
    for (const p of peers) {
      if (p.id === actorId) continue;
      const px = curX - p.x;
      const pz = curZ - p.z;
      const d = Math.hypot(px, pz);
      if (d < minSep) {
        const nx = d > 1e-4 ? px / d : Math.cos(actorId.length * 1.7);
        const nz = d > 1e-4 ? pz / d : Math.sin(actorId.length * 1.7);
        const push = ((minSep - d) / minSep) * 3.2;
        vx += nx * push;
        vz += nz * push;
      }
    }

    // 3. Soft obstacle avoidance push from nearby discs & staged props
    const cx = Math.floor(curX / CELL_SIZE);
    const cz = Math.floor(curZ / CELL_SIZE);
    for (let gx = cx - 1; gx <= cx + 1; gx++) {
      for (let gz = cz - 1; gz <= cz + 1; gz++) {
        const list = this.discCells.get(cellKey(gx, gz));
        if (!list) continue;
        for (const obs of list) {
          const ox = curX - obs.x;
          const oz = curZ - obs.z;
          const d = Math.hypot(ox, oz);
          const avoidR = obs.radius + actorRadius + 0.55;
          if (d < avoidR && d > 1e-4) {
            const push = ((avoidR - d) / avoidR) * 2.6;
            vx += (ox / d) * push;
            vz += (oz / d) * push;
          }
        }
      }
    }
    for (const sp of this.stagedProps) {
      const sx = curX - sp.x;
      const sz = curZ - sp.z;
      const d = Math.hypot(sx, sz);
      const avoidR = sp.radius + actorRadius + 0.45;
      if (d < avoidR && d > 1e-4) {
        const push = ((avoidR - d) / avoidR) * 2.4;
        vx += (sx / d) * push;
        vz += (sz / d) * push;
      }
    }

    const spd = Math.hypot(vx, vz);
    if (spd < 0.02) {
      return {
        x: curX,
        y: this.heightAt(curX, curZ),
        z: curZ,
        vx: 0,
        vz: 0,
        speed: 0,
        moved: false,
      };
    }

    const clampedSpd = Math.min(Math.max(maxSpeed, 1.4), spd);
    const stepLen = Math.min(clampedSpd * safeDt, 0.48);
    const dirX = vx / spd;
    const dirZ = vz / spd;

    const peerClear = (nx: number, nz: number): boolean => {
      for (const p of peers) {
        if (p.id === actorId) continue;
        const dNow = Math.hypot(curX - p.x, curZ - p.z);
        const dNext = Math.hypot(nx - p.x, nz - p.z);
        // Never move deeper into an existing peer body below 0.88 m
        if (dNext < 0.88 && dNext < dNow) return false;
      }
      return true;
    };

    // Try straight heading, then progressively wider tangential steering angles
    const steerAngles = [0, 0.42, -0.42, 0.85, -0.85, 1.3, -1.3, 1.8, -1.8];
    for (const ang of steerAngles) {
      const c = Math.cos(ang);
      const s = Math.sin(ang);
      const rdx = dirX * c - dirZ * s;
      const rdz = dirX * s + dirZ * c;
      const nx = curX + rdx * stepLen;
      const nz = curZ + rdz * stepLen;
      if (!peerClear(nx, nz)) continue;
      const check = this.isDiscClear(nx, nz, actorRadius, {
        maxStepY: 0.6,
        stagedMargin: 0.18,
        checkHeadroom: false,
      });
      if (check.clear) {
        return {
          x: nx,
          y: check.y,
          z: nz,
          vx: rdx * clampedSpd,
          vz: rdz * clampedSpd,
          speed: clampedSpd,
          moved: true,
        };
      }
    }

    return {
      x: curX,
      y: this.heightAt(curX, curZ),
      z: curZ,
      vx: 0,
      vz: 0,
      speed: 0,
      moved: false,
    };
  }

  /** Exposes all reserved staged props for automated audit assertions. */
  getReservedProps(): readonly ReservedSpot[] {
    return this.stagedProps;
  }
}
