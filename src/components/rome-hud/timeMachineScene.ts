// The Time Machine's reduced Rome: a whole-city diorama built from the plan alone (never from the generator, which
// takes half a minute an era). Everything that changes with the years carries its own dates as vertex or instance
// attributes, and one `uYear` uniform decides what stands: scrubbing costs nothing.
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  activePhaseAt,
  buildCampagnaAtlasZones,
  cellNoise,
  createRegionalLandscape,
  eraAt,
  hashString,
  makeFrame,
  orientedBox,
  pointInPolygon,
  sampleCampagnaRegion,
  timelineOf,
  toLocal,
  type AtlasZone,
  type CityPlan,
  type Culture,
  type Dated,
  type Landmark,
  type LatLng,
  type V2,
} from "@/worlds/cities/engine";

type V3 = [number, number, number];

interface LifeSpan {
  begun: number;
  from: number;
  ruin: number;
  to: number;
}

const ALWAYS = 1e5;
/** radius of the round table the diorama stands on */
const TABLE_R = 5400;
const GROUND_SIZE = 11000;
const GROUND_N = 401;
/** hills are gentle (30-60 m): exaggerated so they read from 8 km up */
const HILL_EXAG = 2.5;
/** buildings likewise */
const H_EXAG = 1.6;
const WATER_Y = 6;
const MAX_HOUSES = 60000;

const FOREVER: LifeSpan = { begun: -ALWAYS, from: -ALWAYS, ruin: ALWAYS, to: ALWAYS };

function lifeOf(f: Dated): LifeSpan {
  const from = f.from ?? -ALWAYS;
  return {
    begun: Math.min(f.begun ?? from, from),
    from,
    ruin: f.ruin ?? ALWAYS,
    to: f.to ?? ALWAYS,
  };
}

// --- colour -------------------------------------------------------------------------------------------------------

const colorCache = new Map<string, THREE.Color>();
function C(hex: string): THREE.Color {
  let c = colorCache.get(hex);
  if (!c) {
    c = new THREE.Color(hex);
    colorCache.set(hex, c);
  }
  return c;
}
const shade = (c: THREE.Color, k: number) => c.clone().multiplyScalar(k);
const blend = (a: THREE.Color, b: THREE.Color, t: number) => a.clone().lerp(b, t);

const MATERIAL_HEX: Record<string, string> = {
  marble: "#efe8da",
  travertine: "#e4d9c2",
  limestone: "#ddd3bd",
  tufa: "#b9a585",
  brick: "#c48d68",
  concrete: "#b9b1a3",
  mudbrick: "#b39672",
  granite: "#b79a90",
  sandstone: "#cfae7c",
  wood: "#8f6b45",
  plaster: "#e3d2b2",
  glass: "#a9c4cc",
  steel: "#9aa0a6",
};
const ROOF_TILE = "#b8623c";
const ROOF_TEMPLE = "#c27148";
const DOME_HEX = "#b3ab97";
const PAVING = "#d8cdb6";
const SAND = "#d9c39a";

interface Palette {
  walls: string[];
  roofs: string[];
}
const CULTURE_PALETTES: Partial<Record<Culture, Palette>> = {
  prehistoric: { walls: ["#8a6a4a", "#9b7a55", "#a5845f"], roofs: ["#b39a62", "#8f7a4f", "#6f5f40"] },
  roman: { walls: ["#ece3d2", "#e6cf9c", "#e8cdb8", "#d6a46e", "#c98258"], roofs: ["#c8693b", "#bd5f36", "#cf7446"] },
  byzantine: { walls: ["#b9a48a", "#a8927a", "#c4b08f"], roofs: ["#9b5232", "#a85a35"] },
  medieval: { walls: ["#b9a48a", "#a8927a", "#c4b08f", "#9c8670"], roofs: ["#9b5232", "#a85a35", "#8d4b2e"] },
  renaissance: { walls: ["#d9a066", "#e2b97a", "#e8d3a8", "#c7764a"], roofs: ["#b5653d", "#a85a35", "#c27547"] },
};
const DEFAULT_PALETTE: Palette = { walls: ["#d8c8ac", "#c9b594", "#b9a488"], roofs: ["#a85a35", "#96583c"] };

// --- noise --------------------------------------------------------------------------------------------------------

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function smoothNoise(x: number, z: number, seed: number): number {
  const i = Math.floor(x),
    j = Math.floor(z),
    fx = x - i,
    fz = z - j;
  const sx = fx * fx * (3 - 2 * fx),
    sz = fz * fz * (3 - 2 * fz);
  const a = cellNoise(i, j, seed),
    b = cellNoise(i + 1, j, seed);
  const c = cellNoise(i, j + 1, seed),
    d = cellNoise(i + 1, j + 1, seed);
  return (a * (1 - sx) + b * sx) * (1 - sz) + (c * (1 - sx) + d * sx) * sz;
}

// --- segments in a grid, for "how near is the river / a street" ---------------------------------------------------

interface Seg {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  hw: number;
  from: number;
  to: number;
}

class SegIndex {
  private cells = new Map<number, number[]>();
  private segs: Seg[] = [];
  constructor(private cell: number) {}
  private key(i: number, j: number) {
    return (i + 4096) * 8192 + (j + 4096);
  }
  add(a: V2, b: V2, hw: number, from: number, to: number, reach: number) {
    const idx = this.segs.length;
    this.segs.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], hw, from, to });
    const r = hw + reach;
    const i0 = Math.floor((Math.min(a[0], b[0]) - r) / this.cell),
      i1 = Math.floor((Math.max(a[0], b[0]) + r) / this.cell);
    const j0 = Math.floor((Math.min(a[1], b[1]) - r) / this.cell),
      j1 = Math.floor((Math.max(a[1], b[1]) + r) / this.cell);
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        const k = this.key(i, j);
        const list = this.cells.get(k);
        if (list) list.push(idx);
        else this.cells.set(k, [idx]);
      }
    }
  }
  /** each segment near the point, with the gap between the point and its edge (negative inside it) */
  near(x: number, z: number, visit: (gap: number, seg: Seg) => void) {
    const list = this.cells.get(this.key(Math.floor(x / this.cell), Math.floor(z / this.cell)));
    if (!list) return;
    for (const idx of list) {
      const s = this.segs[idx];
      const dx = s.bx - s.ax,
        dz = s.bz - s.az;
      const l2 = dx * dx + dz * dz;
      const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / l2)) : 0;
      const d = Math.hypot(x - (s.ax + dx * t), z - (s.az + dz * t));
      visit(d - s.hw, s);
    }
  }
  /** the smallest gap to any segment within reach (Infinity when none is near) */
  gap(x: number, z: number): number {
    let best = Infinity;
    this.near(x, z, (g) => {
      if (g < best) best = g;
    });
    return best;
  }
}

function densify(pts: V2[], step: number): V2[] {
  if (pts.length < 2) return pts.slice();
  const out: V2[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1],
      b = pts[i];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = 1; k <= n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out;
}

// --- the ground ---------------------------------------------------------------------------------------------------

// The nine hills of the engine's romanTerrain.ts (Palatine, Capitoline, Aventine, Caelian, Esquiline, Viminal,
// Quirinal, Janiculum, Vatican), with the same weighted relief.
const HILLS: { at: LatLng; height: number; rx: number; rz: number; rotation: number }[] = [
  { at: [41.8893, 12.486], height: 31, rx: 390, rz: 540, rotation: -0.08 },
  { at: [41.892, 12.483], height: 29, rx: 300, rz: 390, rotation: 0.12 },
  { at: [41.8827, 12.4842], height: 36, rx: 650, rz: 760, rotation: -0.12 },
  { at: [41.8873, 12.4935], height: 34, rx: 650, rz: 780, rotation: 0.18 },
  { at: [41.8955, 12.4985], height: 38, rx: 940, rz: 720, rotation: -0.22 },
  { at: [41.8995, 12.495], height: 34, rx: 880, rz: 460, rotation: -0.42 },
  { at: [41.9015, 12.4885], height: 36, rx: 980, rz: 520, rotation: -0.3 },
  { at: [41.89, 12.4615], height: 62, rx: 1050, rz: 1750, rotation: -0.1 },
  { at: [41.905, 12.453], height: 42, rx: 940, rz: 1080, rotation: 0.2 },
];

const OUTER_HILLS: { at: LatLng; height: number; rx: number; rz: number; rotation: number }[] = [
  { at: [41.9245, 12.4470], height: 74, rx: 1400, rz: 1600, rotation: -0.32 },
  { at: [41.9265, 12.4875], height: 36, rx: 1100, rz: 750, rotation: 0.18 },
  { at: [41.9345, 12.5015], height: 40, rx: 720, rz: 620, rotation: -0.14 },
  { at: [41.9395, 12.5360], height: 38, rx: 940, rz: 800, rotation: 0.25 },
  { at: [41.8685, 12.4425], height: 44, rx: 1350, rz: 1450, rotation: -0.22 },
  { at: [41.9035, 12.4235], height: 50, rx: 1400, rz: 1300, rotation: 0.10 },
  { at: [41.8520, 12.5330], height: 30, rx: 1400, rz: 1100, rotation: -0.45 },
];

interface HeightField {
  n: number;
  cell: number;
  half: number;
  h: Float32Array;
  at: (x: number, z: number) => number;
}

function buildHeightField(toL: (p: LatLng) => V2, rivers: SegIndex): HeightField {
  const n = GROUND_N;
  const half = GROUND_SIZE / 2;
  const cell = GROUND_SIZE / (n - 1);
  const h = new Float32Array(n * n);
  const prep = (list: typeof HILLS) => list.map((hill) => {
    const [x, z] = toL(hill.at);
    return { ...hill, x, z, cs: Math.cos(hill.rotation), sn: Math.sin(hill.rotation) };
  });
  const hills = prep(HILLS);
  const outerHills = prep(OUTER_HILLS);
  const [coreX, coreZ] = toL([41.8932, 12.4865]);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = -half + i * cell,
        z = -half + j * cell;
      let relief = 0,
        weights = 0;
      for (const hill of hills) {
        const dx = x - hill.x,
          dz = z - hill.z;
        const u = (dx * hill.cs - dz * hill.sn) / hill.rx;
        const v = (dx * hill.sn + dz * hill.cs) / hill.rz;
        const w = Math.exp(-1.9 * (u * u + v * v));
        relief += hill.height * w;
        weights += w;
      }
      relief /= Math.max(1, weights);
      const cx = (x - coreX) / 620,
        cz = (z - coreZ) / 470;
      const civicCalm = 1 - 0.52 * Math.exp(-2.2 * (cx * cx + cz * cz));
      const distCore = Math.hypot(x - coreX, z - coreZ);
      const outside = smoothstep(1300, 5200, distCore);
      let outerRelief = 0;
      const outerMask = smoothstep(2350, 3250, distCore);
      if (outerMask > 0.001) {
        let or = 0, ow = 0;
        for (const hill of outerHills) {
          const dx = x - hill.x, dz = z - hill.z;
          const u = (dx * hill.cs - dz * hill.sn) / hill.rx;
          const v = (dx * hill.sn + dz * hill.cs) / hill.rz;
          const w = Math.exp(-1.8 * (u * u + v * v));
          or += hill.height * w;
          ow += w;
        }
        outerRelief = outerMask * (or / Math.max(1, ow));
      }
      const undulation =
        outside *
        ((smoothNoise(x / 3600, z / 3600, 97) - 0.5) * 15 +
          (smoothNoise(x / 2100, z / 2100, 101) - 0.5) * 10 +
          (smoothNoise(x / 870, z / 870, 103) - 0.5) * 4.5);
      const plain = 6 + (smoothNoise(x / 560, z / 560, 107) - 0.5) * 1.2;
      let y = Math.max(WATER_Y + 4, (plain + relief * civicCalm + outerRelief + undulation) * HILL_EXAG);
      // the river's bed and its banks: the ground crosses the water's level at the bank, so the shore is where the
      // (wider) sheet of water meets it
      const gap = rivers.gap(x, z);
      if (gap < 170) {
        const shore = WATER_Y + 4 * Math.max(-1, Math.min(1, gap / 24));
        y = shore + (y - shore) * smoothstep(20, 170, gap);
      }
      h[j * n + i] = y;
    }
  }
  // sampled as the ground mesh is triangulated (diagonal from i+1,j to i,j+1), so what is draped on it lies on it
  const at = (x: number, z: number) => {
    const gx = Math.max(0, Math.min(n - 1.0001, (x + half) / cell));
    const gz = Math.max(0, Math.min(n - 1.0001, (z + half) / cell));
    const i = Math.floor(gx),
      j = Math.floor(gz);
    const fx = gx - i,
      fz = gz - j;
    const h00 = h[j * n + i],
      h10 = h[j * n + i + 1],
      h01 = h[(j + 1) * n + i],
      h11 = h[(j + 1) * n + i + 1];
    if (fx + fz <= 1) return h00 + (h10 - h00) * fx + (h01 - h00) * fz;
    return h11 + (h01 - h11) * (1 - fx) + (h10 - h11) * (1 - fz);
  };
  return { n, cell, half, h, at };
}

// --- geometry with dates ------------------------------------------------------------------------------------------

/** how a vertex answers its dates: 0 rises from its base, 1 grows about its base point, 2 fades (flat things),
 *  3 fades and shimmers (water) */
type GrowMode = 0 | 1 | 2 | 3;

class GeoBuilder {
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];
  private life: number[] = [];
  private base: number[] = [];
  private mode: number[] = [];
  private lf: LifeSpan = FOREVER;
  private md: GrowMode = 0;
  private bs: V3 = [0, 0, 0];

  begin(life: LifeSpan, mode: GrowMode, base: V3 = [0, 0, 0]) {
    this.lf = life;
    this.md = mode;
    this.bs = base;
  }

  private vert(p: V3, n: V3, c: THREE.Color, b: V3) {
    this.pos.push(p[0], p[1], p[2]);
    this.nor.push(n[0], n[1], n[2]);
    this.col.push(c.r, c.g, c.b);
    this.life.push(this.lf.begun, this.lf.from, this.lf.ruin, this.lf.to);
    this.base.push(b[0], b[1], b[2]);
    this.mode.push(this.md);
  }

  tri(a: V3, b: V3, c: V3, color: THREE.Color, ba?: V3, bb?: V3, bc?: V3) {
    const ux = b[0] - a[0],
      uy = b[1] - a[1],
      uz = b[2] - a[2];
    const vx = c[0] - a[0],
      vy = c[1] - a[1],
      vz = c[2] - a[2];
    let nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz);
    if (len < 1e-9) return;
    nx /= len;
    ny /= len;
    nz /= len;
    // flat things face the sky whichever way they were given: wound again, so that the face fronts upward too
    if (this.md >= 2 && ny < 0) {
      const n: V3 = [-nx, -ny, -nz];
      this.vert(a, n, color, ba ?? this.bs);
      this.vert(c, n, color, bc ?? this.bs);
      this.vert(b, n, color, bb ?? this.bs);
      return;
    }
    const n: V3 = [nx, ny, nz];
    this.vert(a, n, color, ba ?? this.bs);
    this.vert(b, n, color, bb ?? this.bs);
    this.vert(c, n, color, bc ?? this.bs);
  }

  quad(a: V3, b: V3, c: V3, d: V3, color: THREE.Color, ba?: V3, bb?: V3, bc?: V3, bd?: V3) {
    this.tri(a, b, c, color, ba, bb, bc);
    this.tri(a, c, d, color, ba, bc, bd);
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute("aColor", new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute("aLife", new THREE.Float32BufferAttribute(this.life, 4));
    g.setAttribute("aBase", new THREE.Float32BufferAttribute(this.base, 3));
    g.setAttribute("aMode", new THREE.Float32BufferAttribute(this.mode, 1));
    return g;
  }
}

/** a building's own axes on the ground: u along its length, v across it */
interface LocalFrame {
  cx: number;
  cz: number;
  y: number;
  ux: number;
  uz: number;
  vx: number;
  vz: number;
}
const lp = (f: LocalFrame, u: number, y: number, v: number): V3 => [
  f.cx + u * f.ux + v * f.vx,
  f.y + y,
  f.cz + u * f.uz + v * f.vz,
];
/** the same ground, with u and v changed places (for a ridge that runs across) */
const swapFrame = (f: LocalFrame): LocalFrame => ({ ...f, ux: f.vx, uz: f.vz, vx: -f.ux, vz: -f.uz });

function box(
  g: GeoBuilder,
  f: LocalFrame,
  u0: number,
  u1: number,
  v0: number,
  v1: number,
  y0: number,
  y1: number,
  side: THREE.Color,
  top: THREE.Color | null
) {
  const a = lp(f, u0, y0, v0),
    b = lp(f, u1, y0, v0),
    c = lp(f, u1, y0, v1),
    d = lp(f, u0, y0, v1);
  const a2 = lp(f, u0, y1, v0),
    b2 = lp(f, u1, y1, v0),
    c2 = lp(f, u1, y1, v1),
    d2 = lp(f, u0, y1, v1);
  g.quad(a, b, b2, a2, side);
  g.quad(b, c, c2, b2, side);
  g.quad(c, d, d2, c2, side);
  g.quad(d, a, a2, d2, side);
  if (top) g.quad(a2, b2, c2, d2, top);
}

/** a pitched roof, its ridge along u */
function gable(
  g: GeoBuilder,
  f: LocalFrame,
  u0: number,
  u1: number,
  v0: number,
  v1: number,
  y0: number,
  h: number,
  roof: THREE.Color,
  wall: THREE.Color,
  over = 0
) {
  const vm = (v0 + v1) / 2;
  const e0 = lp(f, u0 - over, y0, v0 - over),
    e1 = lp(f, u1 + over, y0, v0 - over);
  const e2 = lp(f, u1 + over, y0, v1 + over),
    e3 = lp(f, u0 - over, y0, v1 + over);
  const r0 = lp(f, u0 - over, y0 + h, vm),
    r1 = lp(f, u1 + over, y0 + h, vm);
  g.quad(e0, e1, r1, r0, roof);
  g.quad(e3, r0, r1, e2, roof);
  g.tri(lp(f, u0, y0, v0), lp(f, u0, y0, v1), lp(f, u0, y0 + h, vm), wall);
  g.tri(lp(f, u1, y0, v0), lp(f, u1, y0, v1), lp(f, u1, y0 + h, vm), wall);
}

/** a hipped roof (a pyramid where the plan is square) */
function hip(
  g: GeoBuilder,
  f: LocalFrame,
  u0: number,
  u1: number,
  v0: number,
  v1: number,
  y0: number,
  h: number,
  roof: THREE.Color
) {
  const ins = Math.min((v1 - v0) / 2, (u1 - u0) / 2);
  const vm = (v0 + v1) / 2;
  const a = lp(f, u0, y0, v0),
    b = lp(f, u1, y0, v0),
    c = lp(f, u1, y0, v1),
    d = lp(f, u0, y0, v1);
  const r0 = lp(f, u0 + ins, y0 + h, vm),
    r1 = lp(f, u1 - ins, y0 + h, vm);
  g.quad(a, b, r1, r0, roof);
  g.quad(c, d, r0, r1, roof);
  g.tri(d, a, r0, roof);
  g.tri(b, c, r1, roof);
}

/** a barrel vault along u */
function vault(
  g: GeoBuilder,
  f: LocalFrame,
  u0: number,
  u1: number,
  v0: number,
  v1: number,
  y0: number,
  h: number,
  roof: THREE.Color,
  wall: THREE.Color
) {
  const vm = (v0 + v1) / 2,
    r = (v1 - v0) / 2;
  const N = 7;
  for (let k = 0; k < N; k++) {
    const t0 = (k / N) * Math.PI,
      t1 = ((k + 1) / N) * Math.PI;
    const va = vm - Math.cos(t0) * r,
      ya = y0 + Math.sin(t0) * h;
    const vb = vm - Math.cos(t1) * r,
      yb = y0 + Math.sin(t1) * h;
    g.quad(lp(f, u0, ya, va), lp(f, u1, ya, va), lp(f, u1, yb, vb), lp(f, u0, yb, vb), roof);
    g.tri(lp(f, u0, y0, vm), lp(f, u0, ya, va), lp(f, u0, yb, vb), wall);
    g.tri(lp(f, u1, y0, vm), lp(f, u1, ya, va), lp(f, u1, yb, vb), wall);
  }
}

function drum(
  g: GeoBuilder,
  f: LocalFrame,
  cu: number,
  cv: number,
  ru: number,
  rv: number,
  y0: number,
  y1: number,
  seg: number,
  side: THREE.Color,
  top: THREE.Color | null,
  taper = 1
) {
  const c = lp(f, cu, y1, cv);
  for (let k = 0; k < seg; k++) {
    const t0 = (k / seg) * Math.PI * 2,
      t1 = ((k + 1) / seg) * Math.PI * 2;
    const a0 = lp(f, cu + Math.cos(t0) * ru, y0, cv + Math.sin(t0) * rv);
    const a1 = lp(f, cu + Math.cos(t1) * ru, y0, cv + Math.sin(t1) * rv);
    const b0 = lp(f, cu + Math.cos(t0) * ru * taper, y1, cv + Math.sin(t0) * rv * taper);
    const b1 = lp(f, cu + Math.cos(t1) * ru * taper, y1, cv + Math.sin(t1) * rv * taper);
    g.quad(a0, a1, b1, b0, side);
    if (top && taper > 0) g.tri(b0, b1, c, top);
  }
}

function dome(
  g: GeoBuilder,
  f: LocalFrame,
  cu: number,
  cv: number,
  r: number,
  y0: number,
  h: number,
  col: THREE.Color,
  seg = 14
) {
  const R = 4;
  for (let ring = 0; ring < R; ring++) {
    const p0 = (ring / R) * (Math.PI / 2),
      p1 = ((ring + 1) / R) * (Math.PI / 2);
    const r0 = Math.cos(p0) * r,
      r1 = Math.cos(p1) * r;
    const ya = y0 + Math.sin(p0) * h,
      yb = y0 + Math.sin(p1) * h;
    for (let k = 0; k < seg; k++) {
      const t0 = (k / seg) * Math.PI * 2,
        t1 = ((k + 1) / seg) * Math.PI * 2;
      g.quad(
        lp(f, cu + Math.cos(t0) * r0, ya, cv + Math.sin(t0) * r0),
        lp(f, cu + Math.cos(t1) * r0, ya, cv + Math.sin(t1) * r0),
        lp(f, cu + Math.cos(t1) * r1, yb, cv + Math.sin(t1) * r1),
        lp(f, cu + Math.cos(t0) * r1, yb, cv + Math.sin(t0) * r1),
        col
      );
    }
  }
}

/** tiers of seats round an arena: an outline, and the same drawn in toward its middle */
function stand(
  g: GeoBuilder,
  f: LocalFrame,
  outer: V2[],
  inner: V2[],
  H: number,
  wall: THREE.Color,
  seats: THREE.Color,
  closed: boolean
) {
  const n = outer.length;
  const last = closed ? n : n - 1;
  const hIn = H * 0.22;
  for (let i = 0; i < last; i++) {
    const j = (i + 1) % n;
    const o0 = outer[i],
      o1 = outer[j],
      i0 = inner[i],
      i1 = inner[j];
    g.quad(lp(f, o0[0], 0, o0[1]), lp(f, o1[0], 0, o1[1]), lp(f, o1[0], H, o1[1]), lp(f, o0[0], H, o0[1]), wall);
    g.quad(lp(f, o0[0], H, o0[1]), lp(f, o1[0], H, o1[1]), lp(f, i1[0], hIn, i1[1]), lp(f, i0[0], hIn, i0[1]), seats);
    g.quad(lp(f, i0[0], hIn, i0[1]), lp(f, i1[0], hIn, i1[1]), lp(f, i1[0], 0, i1[1]), lp(f, i0[0], 0, i0[1]), wall);
  }
}

function fan(g: GeoBuilder, f: LocalFrame, pts: V2[], cu: number, cv: number, y: number, col: THREE.Color) {
  const c = lp(f, cu, y, cv);
  for (let i = 0; i + 1 < pts.length; i++) g.tri(c, lp(f, pts[i][0], y, pts[i][1]), lp(f, pts[i + 1][0], y, pts[i + 1][1]), col);
}

/** a flat band along a line (a street, a river) */
function ribbon(g: GeoBuilder, pts: V2[], hw: number, yAt: (x: number, z: number) => number, color: THREE.Color) {
  let prevL: V3 | null = null,
    prevR: V3 | null = null;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)],
      b = pts[Math.min(pts.length - 1, i + 1)];
    let tx = b[0] - a[0],
      tz = b[1] - a[1];
    const len = Math.hypot(tx, tz) || 1;
    tx /= len;
    tz /= len;
    const p = pts[i];
    const y = yAt(p[0], p[1]);
    const L: V3 = [p[0] - tz * hw, y, p[1] + tx * hw];
    const R: V3 = [p[0] + tz * hw, y, p[1] - tx * hw];
    if (prevL && prevR) g.quad(prevL, prevR, R, L, color);
    prevL = L;
    prevR = R;
  }
}

/** a wall along a line (a city wall, an aqueduct, a bridge), each stretch standing on its own ground */
function ribbonWall(
  g: GeoBuilder,
  pts: V2[],
  hw: number,
  baseAt: (x: number, z: number) => number,
  topAt: (x: number, z: number) => number,
  side: THREE.Color,
  top: THREE.Color
) {
  interface Col {
    l0: V3;
    r0: V3;
    l1: V3;
    r1: V3;
    b: V3;
  }
  let prev: Col | null = null;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)],
      b = pts[Math.min(pts.length - 1, i + 1)];
    let tx = b[0] - a[0],
      tz = b[1] - a[1];
    const len = Math.hypot(tx, tz) || 1;
    tx /= len;
    tz /= len;
    const p = pts[i];
    const yb = baseAt(p[0], p[1]),
      yt = topAt(p[0], p[1]);
    const lx = p[0] - tz * hw,
      lz = p[1] + tx * hw,
      rx = p[0] + tz * hw,
      rz = p[1] - tx * hw;
    const cur: Col = { l0: [lx, yb, lz], r0: [rx, yb, rz], l1: [lx, yt, lz], r1: [rx, yt, rz], b: [p[0], yb, p[1]] };
    if (prev) {
      g.quad(prev.l0, cur.l0, cur.l1, prev.l1, side, prev.b, cur.b, cur.b, prev.b);
      g.quad(cur.r0, prev.r0, prev.r1, cur.r1, side, cur.b, prev.b, prev.b, cur.b);
      g.quad(prev.l1, cur.l1, cur.r1, prev.r1, top, prev.b, cur.b, cur.b, prev.b);
    }
    if (i === 0 || i === pts.length - 1) g.quad(cur.l0, cur.r0, cur.r1, cur.l1, side, cur.b, cur.b, cur.b, cur.b);
    prev = cur;
  }
}

/** a polygon laid over the hills: triangulated, then cut until no edge is longer than maxEdge */
function drape(g: GeoBuilder, poly: V2[], maxEdge: number, yAt: (x: number, z: number) => number, color: THREE.Color) {
  let pts = poly;
  if (pts.length > 3) {
    const a = pts[0],
      b = pts[pts.length - 1];
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.01) pts = pts.slice(0, -1);
  }
  if (pts.length < 3) return;
  const tris = THREE.ShapeUtils.triangulateShape(
    pts.map((p) => new THREE.Vector2(p[0], p[1])),
    []
  );
  const stack: [V2, V2, V2][] = tris.map((t) => [pts[t[0]], pts[t[1]], pts[t[2]]]);
  const max2 = maxEdge * maxEdge;
  let guard = 0;
  while (stack.length && guard++ < 400000) {
    const [a, b, c] = stack.pop() as [V2, V2, V2];
    const ab = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
    const bc = (b[0] - c[0]) ** 2 + (b[1] - c[1]) ** 2;
    const ca = (c[0] - a[0]) ** 2 + (c[1] - a[1]) ** 2;
    const longest = Math.max(ab, bc, ca);
    if (longest > max2) {
      if (longest === ab) {
        const m: V2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        stack.push([a, m, c], [m, b, c]);
      } else if (longest === bc) {
        const m: V2 = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2];
        stack.push([a, b, m], [a, m, c]);
      } else {
        const m: V2 = [(c[0] + a[0]) / 2, (c[1] + a[1]) / 2];
        stack.push([a, b, m], [m, b, c]);
      }
      continue;
    }
    g.tri([a[0], yAt(a[0], a[1]), a[1]], [b[0], yAt(b[0], b[1]), b[1]], [c[0], yAt(c[0], c[1]), c[1]], color);
  }
}

// --- landmarks ----------------------------------------------------------------------------------------------------

const DEFAULT_H: Record<string, number> = {
  temple: 18, round_temple: 14, church: 16, cathedral: 25, basilica: 20, tower: 30, triumphal_arch: 18, gate: 14,
  building: 10, baths: 25, portico: 9, stoa: 9, colonnade: 8, palace: 18, column: 35, obelisk: 24, statue: 9,
  mausoleum: 30, monument: 10, market: 10, shrine: 5, altar: 4, domus: 8, villa: 9, warehouse: 10, granary: 10,
  nymphaeum: 12, pyramid: 30, tomb: 10, amphitheater: 40, arena: 20, theater: 30, odeon: 22, mill: 8, fountain: 3,
  well: 2, stadium: 20, circus: 18, hippodrome: 18, stairs: 4, barracks: 9, castle: 30, fortress: 20, insula: 16,
  hut: 4, house: 7, harbor: 2, dock: 2, town_hall: 18, monastery: 12, library: 14, ruins: 5, bridge: 8, aqueduct: 20,
};
const DEFAULT_SIZE: Record<string, [number, number]> = {
  obelisk: [5, 5], column: [6, 6], statue: [6, 6], tower: [9, 9], triumphal_arch: [22, 10], gate: [16, 10],
  shrine: [9, 7], altar: [10, 8], fountain: [10, 10], well: [5, 5], hut: [8, 6], tomb: [10, 10], monument: [12, 10],
};

const SLAB = new Set(["forum", "plaza", "agora", "harbor", "dock"]);
const RING_ELLIPSE = new Set(["amphitheater", "arena"]);
const RING_TRACK = new Set(["circus", "stadium", "hippodrome"]);
const HALF_RING = new Set(["theater", "odeon"]);
const LINE = new Set(["aqueduct", "bridge", "mole"]);
const LOW = new Set(["colonnade", "portico", "stoa", "stairs"]);
const COURT = new Set(["palace", "domus", "villa", "monastery", "barracks", "market", "warehouse", "granary"]);
const NAVE = new Set(["basilica", "church", "cathedral"]);
const ROUND = new Set(["round_temple", "mausoleum"]);

/** compass bearing (0 north, 90 east) to the angle of that direction on the ground (x east, z south) */
const bearingToAngle = (deg: number) => {
  const t = (deg * Math.PI) / 180;
  return Math.atan2(-Math.cos(t), Math.sin(t));
};

interface Placed {
  cx: number;
  cz: number;
  ang: number;
  L: number;
  W: number;
}

function placeLandmark(lm: Landmark, toL: (p: LatLng) => V2): Placed | null {
  const def = DEFAULT_SIZE[lm.type] ?? [20, 14];
  const fp = lm.footprint && lm.footprint.length >= 3 ? lm.footprint.map(toL) : null;
  const ob = fp ? orientedBox(fp) : null;
  let c: V2 | null = null;
  if (lm.at) c = toL(lm.at);
  else if (ob) c = ob.c;
  else if (lm.points && lm.points.length) {
    const pts = lm.points.map(toL);
    c = [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
  }
  if (!c) return null;
  const ang = lm.rotation_deg !== undefined ? bearingToAngle(lm.rotation_deg) : ob ? ob.rot : -Math.PI / 2;
  return { cx: c[0], cz: c[1], ang, L: lm.length_m ?? ob?.L ?? def[0], W: lm.width_m ?? ob?.W ?? def[1] };
}

function frameOf(p: Placed, hAt: (x: number, z: number) => number): LocalFrame {
  const ux = Math.cos(p.ang),
    uz = Math.sin(p.ang);
  const vx = -uz,
    vz = ux;
  const hl = p.L / 2,
    hw = p.W / 2;
  let y = hAt(p.cx, p.cz);
  for (const [su, sv] of [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ]) {
    y = Math.min(y, hAt(p.cx + su * hl * ux + sv * hw * vx, p.cz + su * hl * uz + sv * hw * vz));
  }
  return { cx: p.cx, cz: p.cz, y: y - 0.5, ux, uz, vx, vz };
}

function roofOn(
  g: GeoBuilder,
  f: LocalFrame,
  kind: string,
  u0: number,
  u1: number,
  v0: number,
  v1: number,
  y0: number,
  h: number,
  roof: THREE.Color,
  wall: THREE.Color
) {
  const alongU = u1 - u0 >= v1 - v0;
  if (kind === "flat" || kind === "none") return;
  if (kind === "hip") {
    if (alongU) hip(g, f, u0, u1, v0, v1, y0, h, roof);
    else hip(g, swapFrame(f), v0, v1, -u1, -u0, y0, h, roof);
  } else if (kind === "vault") {
    if (alongU) vault(g, f, u0, u1, v0, v1, y0, h, roof, wall);
    else vault(g, swapFrame(f), v0, v1, -u1, -u0, y0, h, roof, wall);
  } else if (alongU) gable(g, f, u0, u1, v0, v1, y0, h, roof, wall, 0.6);
  else gable(g, swapFrame(f), v0, v1, -u1, -u0, y0, h, roof, wall, 0.6);
}

function buildLandmark(
  g: GeoBuilder,
  flat: GeoBuilder,
  lm: Landmark,
  toL: (p: LatLng) => V2,
  hAt: (x: number, z: number) => number
) {
  const type = lm.type as string;
  const life = lifeOf(lm);
  const body = C(lm.color ?? MATERIAL_HEX[lm.material ?? "brick"] ?? MATERIAL_HEX.brick);
  const H = (lm.height_m ?? DEFAULT_H[type] ?? 10) * H_EXAG;

  if (LINE.has(type) && lm.points && lm.points.length >= 2) {
    const pts = densify(lm.points.map(toL), 40);
    const hw = Math.max((lm.width_m ?? 6) * 1.2, type === "bridge" ? 9 : 6);
    g.begin(life, 0);
    if (type === "aqueduct") ribbonWall(g, pts, hw, (x, z) => hAt(x, z) - 1, (x, z) => hAt(x, z) + H, body, shade(body, 1.08));
    else ribbonWall(g, pts, hw, () => WATER_Y - 2, () => WATER_Y + 10, body, shade(body, 1.1));
    return;
  }

  const placed = placeLandmark(lm, toL);
  if (!placed) return;
  const tiny = type === "obelisk" || type === "column" || type === "statue" || type === "tower";
  if (tiny) {
    placed.L = Math.max(placed.L, 8);
    placed.W = Math.max(placed.W, 8);
  }
  const f = frameOf(placed, hAt);
  const hl = placed.L / 2,
    hw = placed.W / 2;
  const roofKind = lm.roof ?? "";
  const tile = C(type === "temple" ? ROOF_TEMPLE : ROOF_TILE);
  g.begin(life, 0, [f.cx, f.y, f.cz]);

  if (SLAB.has(type)) {
    // open paving, laid over the ground as it lies
    flat.begin({ ...life, begun: life.from }, 2);
    const corner = (u: number, v: number): V2 => [f.cx + u * f.ux + v * f.vx, f.cz + u * f.uz + v * f.vz];
    drape(flat, [corner(-hl, -hw), corner(hl, -hw), corner(hl, hw), corner(-hl, hw)], 50, (x, z) => hAt(x, z) + 2.3, C(type === "harbor" || type === "dock" ? "#bdb29c" : PAVING));
    if (type === "forum" && placed.W > 40) {
      const wing = Math.min(9, placed.W * 0.12),
        ph = 9 * H_EXAG;
      box(g, f, -hl, hl, -hw, -hw + wing, 2, ph, body, tile);
      box(g, f, -hl, hl, hw - wing, hw, 2, ph, body, tile);
      box(g, f, -hl, -hl + wing, -hw + wing, hw - wing, 2, ph, body, tile);
    }
    return;
  }

  if (RING_ELLIPSE.has(type) || RING_TRACK.has(type)) {
    const outer: V2[] = [],
      inner: V2[] = [];
    if (RING_ELLIPSE.has(type)) {
      for (let k = 0; k < 44; k++) {
        const t = (k / 44) * Math.PI * 2;
        outer.push([Math.cos(t) * hl, Math.sin(t) * hw]);
        inner.push([Math.cos(t) * hl * 0.5, Math.sin(t) * hw * 0.5]);
      }
    } else {
      // a racetrack: two straights and two rounded ends
      const r = Math.min(hw, hl),
        sx = Math.max(0, hl - r);
      for (let k = 0; k <= 12; k++) {
        const t = -Math.PI / 2 + (k / 12) * Math.PI;
        outer.push([sx + Math.cos(t) * r, Math.sin(t) * r]);
        inner.push([sx + Math.cos(t) * r * 0.5, Math.sin(t) * r * 0.5]);
      }
      for (let k = 0; k <= 12; k++) {
        const t = Math.PI / 2 + (k / 12) * Math.PI;
        outer.push([-sx + Math.cos(t) * r, Math.sin(t) * r]);
        inner.push([-sx + Math.cos(t) * r * 0.5, Math.sin(t) * r * 0.5]);
      }
      box(g, f, -sx * 0.7, sx * 0.7, -1.6, 1.6, 0, 5, body, shade(body, 1.1));
    }
    stand(g, f, outer, inner, H, body, shade(body, 1.1), true);
    fan(g, f, [...inner, inner[0]], 0, 0, 1.2, C(SAND));
    return;
  }

  if (HALF_RING.has(type)) {
    const sd = placed.L * 0.18;
    const cu = hl - sd,
      ru = placed.L - sd;
    const outer: V2[] = [],
      inner: V2[] = [];
    for (let k = 0; k <= 20; k++) {
      const t = Math.PI / 2 + (k / 20) * Math.PI;
      outer.push([cu + Math.cos(t) * ru, Math.sin(t) * hw]);
      inner.push([cu + Math.cos(t) * ru * 0.42, Math.sin(t) * hw * 0.42]);
    }
    stand(g, f, outer, inner, H, body, shade(body, 1.1), false);
    fan(g, f, inner, cu, 0, 1.2, C(PAVING));
    box(g, f, cu, hl, -hw, hw, 0, H, body, shade(body, 0.92));
    return;
  }

  if (type === "obelisk") {
    const s = Math.min(hl, hw);
    drum(g, f, 0, 0, s, s, 0, H * 0.92, 4, body, null, 0.6);
    drum(g, f, 0, 0, s * 0.6, s * 0.6, H * 0.92, H, 4, shade(body, 1.15), null, 0);
    return;
  }
  if (type === "column") {
    const s = Math.min(hl, hw);
    box(g, f, -s, s, -s, s, 0, H * 0.12, shade(body, 0.9), body);
    drum(g, f, 0, 0, s * 0.7, s * 0.7, H * 0.12, H * 0.92, 10, body, body);
    drum(g, f, 0, 0, s * 0.3, s * 0.3, H * 0.92, H, 6, C("#a8935c"), C("#a8935c"));
    return;
  }
  if (type === "statue") {
    const s = Math.min(hl, hw);
    box(g, f, -s, s, -s, s, 0, H * 0.35, body, shade(body, 1.05));
    drum(g, f, 0, 0, s * 0.4, s * 0.4, H * 0.35, H, 6, C("#a8935c"), C("#a8935c"), 0.5);
    return;
  }
  if (type === "tower" || type === "lighthouse") {
    box(g, f, -hl, hl, -hw, hw, 0, H, body, shade(body, 0.85));
    if (roofKind === "gable" || roofKind === "hip") hip(g, f, -hl, hl, -hw, hw, H, Math.min(hl, hw) * 1.1, tile);
    else box(g, f, -hl * 1.12, hl * 1.12, -hw * 1.12, hw * 1.12, H, H + 3, body, shade(body, 0.8));
    return;
  }

  if (type === "pyramid" || type === "step_pyramid" || type === "ziggurat") {
    hip(g, f, -hl, hl, -hw, hw, 0, H, body);
    return;
  }

  const domeR = (lm.dome_diameter_m ?? Math.min(placed.L, placed.W) * 0.8) / 2;
  if (ROUND.has(type) || (type === "tomb" && Math.abs(placed.L - placed.W) < 0.3 * Math.max(placed.L, placed.W))) {
    const r = Math.max(hl, hw);
    if (type === "round_temple") {
      drum(g, f, 0, 0, r, r, 0, H * 0.12, 20, shade(body, 0.9), body);
      drum(g, f, 0, 0, r * 0.82, r * 0.82, H * 0.12, H * 0.7, 20, body, null);
      if (roofKind === "dome") dome(g, f, 0, 0, r * 0.82, H * 0.7, H * 0.3, C(DOME_HEX));
      else drum(g, f, 0, 0, r * 0.95, r * 0.95, H * 0.7, H, 20, tile, null, 0);
    } else {
      drum(g, f, 0, 0, r, r, 0, H * 0.55, 24, body, shade(body, 1.05));
      drum(g, f, 0, 0, r * 0.72, r * 0.72, H * 0.55, H * 0.8, 20, body, null);
      drum(g, f, 0, 0, r * 0.72, r * 0.72, H * 0.8, H, 20, C("#8f9a6a"), null, 0);
    }
    return;
  }

  if (roofKind === "dome") {
    // a rotunda behind a porch (the Pantheon), or a hall under a dome
    if (placed.L > placed.W * 1.25) {
      const r = Math.min(hw, domeR * 1.25);
      const cu = -hl + r;
      drum(g, f, cu, 0, r, r, 0, H * 0.62, 24, body, null);
      dome(g, f, cu, 0, r, H * 0.62, Math.min(r * 0.7, H * 0.38), C(DOME_HEX));
      box(g, f, cu + r * 0.85, hl, -hw * 0.62, hw * 0.62, 0, H * 0.5, body, null);
      gable(g, f, cu + r * 0.85, hl, -hw * 0.62, hw * 0.62, H * 0.5, H * 0.14, tile, body, 0.6);
    } else {
      box(g, f, -hl, hl, -hw, hw, 0, H * 0.62, body, shade(body, 0.9));
      dome(g, f, 0, 0, Math.min(domeR, hl, hw), H * 0.62, H * 0.38, C(DOME_HEX));
    }
    return;
  }

  if (type === "temple") {
    const pod = H * 0.14;
    box(g, f, -hl, hl, -hw, hw, 0, pod, shade(body, 0.88), body);
    box(g, f, -hl * 0.94, hl * 0.5, -hw * 0.8, hw * 0.8, pod, H * 0.78, body, null);
    const n = Math.max(4, Math.min(8, Math.round(placed.W / 6)));
    const cw = placed.W / (n * 2.4);
    for (let k = 0; k < n; k++) {
      const v = -hw * 0.86 + (k / (n - 1)) * hw * 1.72;
      box(g, f, hl * 0.84, hl * 0.84 + cw, v - cw / 2, v + cw / 2, pod, H * 0.78, shade(body, 1.04), null);
    }
    if (roofKind === "flat" || roofKind === "none") box(g, f, -hl, hl, -hw, hw, H * 0.78, H * 0.84, body, shade(body, 0.9));
    else gable(g, f, -hl, hl, -hw, hw, H * 0.78, H * 0.22, tile, body, 0.4);
    return;
  }

  if (NAVE.has(type)) {
    const aisle = H * 0.58;
    box(g, f, -hl, hl, -hw, hw, 0, aisle, body, tile);
    box(g, f, -hl, hl, -hw * 0.5, hw * 0.5, aisle, H * 0.86, body, null);
    if (roofKind === "vault") vault(g, f, -hl, hl, -hw * 0.5, hw * 0.5, H * 0.86, H * 0.2, C(DOME_HEX), body);
    else if (roofKind === "flat") box(g, f, -hl, hl, -hw * 0.5, hw * 0.5, H * 0.86, H * 0.9, body, shade(body, 0.9));
    else gable(g, f, -hl, hl, -hw * 0.5, hw * 0.5, H * 0.86, H * 0.16, tile, body, 0.5);
    if (type !== "basilica" || (lm.from ?? 0) > 300) drum(g, f, -hl, 0, hw * 0.42, hw * 0.42, 0, H * 0.66, 12, body, tile);
    if ((lm.towers ?? 0) > 0) {
      const s = 4.5,
        th = (lm.tower_height_m ?? (lm.height_m ?? 16) * 1.7) * H_EXAG;
      const tu = hl - s * 2,
        tv = hw + s * 0.6;
      box(g, f, tu - s, tu + s, tv - s, tv + s, 0, th, shade(body, 0.95), null);
      hip(g, f, tu - s, tu + s, tv - s, tv + s, th, s * 1.4, tile);
    }
    return;
  }

  if (type === "baths") {
    box(g, f, -hl, hl, -hw, hw, 0, H * 0.5, body, shade(body, 0.9));
    box(g, f, -hl * 0.32, hl * 0.32, -hw * 0.78, hw * 0.78, H * 0.5, H * 0.8, body, null);
    vault(g, swapFrame(f), -hw * 0.78, hw * 0.78, -hl * 0.32, hl * 0.32, H * 0.8, H * 0.18, C(DOME_HEX), body);
    const r = Math.min(hw * 0.3, hl * 0.3);
    drum(g, f, hl - r * 0.4, 0, r, r, 0, H * 0.72, 16, body, null);
    dome(g, f, hl - r * 0.4, 0, r, H * 0.72, r * 0.6, C(DOME_HEX));
    return;
  }

  if (COURT.has(type) && Math.min(placed.L, placed.W) >= 26) {
    const wing = Math.max(7, Math.min(18, Math.min(placed.L, placed.W) * 0.28));
    const rh = wing * 0.32;
    const flat = roofKind === "flat" || roofKind === "none";
    const wings: [number, number, number, number][] = [
      [-hl, hl, -hw, -hw + wing],
      [-hl, hl, hw - wing, hw],
      [-hl, -hl + wing, -hw + wing, hw - wing],
      [hl - wing, hl, -hw + wing, hw - wing],
    ];
    for (const [u0, u1, v0, v1] of wings) {
      box(g, f, u0, u1, v0, v1, 0, H, body, flat ? shade(body, 0.9) : null);
      if (!flat) roofOn(g, f, "gable", u0, u1, v0, v1, H, rh, tile, body);
    }
    box(g, f, -hl + wing, hl - wing, -hw + wing, hw - wing, 0, 1.5, shade(C(PAVING), 0.85), C(type === "villa" || type === "domus" ? "#8fa35f" : PAVING));
    return;
  }

  if (type === "castle" || type === "fortress") {
    box(g, f, -hl, hl, -hw, hw, 0, H * 0.42, body, shade(body, 0.9));
    const r = Math.min(hl, hw) * 0.8;
    drum(g, f, 0, 0, r, r, H * 0.42, H, 22, body, shade(body, 0.85));
    return;
  }

  if (type === "triumphal_arch" || type === "gate") {
    box(g, f, -hl, hl, -hw, hw, 0, H * 0.72, body, null);
    box(g, f, -hl * 1.04, hl * 1.04, -hw * 1.04, hw * 1.04, H * 0.72, H, shade(body, 1.06), shade(body, 0.92));
    return;
  }

  if (LOW.has(type) || LINE.has(type)) {
    const h = type === "stairs" ? H * 0.5 : H;
    box(g, f, -hl, hl, -hw, hw, 0, h, body, type === "stairs" ? shade(body, 1.05) : tile);
    return;
  }

  if (type === "fountain" || type === "well") {
    const r = Math.max(hl, hw, 4.5);
    drum(g, f, 0, 0, r, r, 0, 2.6, 14, C(MATERIAL_HEX.travertine), C("#6fa3b8"));
    return;
  }

  if (type === "shrine" || type === "altar" || type === "monument" || type === "nymphaeum") {
    box(g, f, -hl, hl, -hw, hw, 0, H * 0.3, shade(body, 0.9), body);
    box(g, f, -hl * 0.62, hl * 0.62, -hw * 0.62, hw * 0.62, H * 0.3, H, body, shade(body, 1.05));
    return;
  }

  if (type === "ruins") {
    box(g, f, -hl, -hl * 0.3, -hw, hw * 0.2, 0, H * 0.7, body, shade(body, 0.9));
    box(g, f, hl * 0.1, hl, -hw * 0.4, hw, 0, H * 0.45, body, shade(body, 0.9));
    return;
  }

  // a house, a hall, a palace block: walls and a roof
  const kind = roofKind || (type === "building" || type === "town_hall" || type === "insula" ? "hip" : "gable");
  const wallH = kind === "flat" || kind === "none" ? H : H * 0.8;
  const roofCol = type === "hut" ? C("#a8905a") : tile;
  box(g, f, -hl, hl, -hw, hw, 0, wallH, body, shade(body, 0.9));
  roofOn(g, f, kind, -hl, hl, -hw, hw, wallH, Math.max(H * 0.2, Math.min(hl, hw) * 0.35), roofCol, body);
}

// --- houses and trees, instanced ----------------------------------------------------------------------------------

class InstanceWriter {
  offset: number[] = [];
  rot: number[] = [];
  size: number[] = [];
  span: number[] = [];
  wall: number[] = [];
  roof: number[] = [];
  count = 0;
  add(
    x: number,
    y: number,
    z: number,
    rot: number,
    w: number,
    wallH: number,
    d: number,
    roofH: number,
    from: number,
    to: number,
    wall: THREE.Color,
    roof: THREE.Color
  ) {
    this.offset.push(x, y, z);
    this.rot.push(rot);
    this.size.push(w, wallH, d, roofH);
    this.span.push(from, to);
    this.wall.push(wall.r, wall.g, wall.b);
    this.roof.push(roof.r, roof.g, roof.b);
    this.count++;
  }
  attach(base: THREE.BufferGeometry): THREE.InstancedBufferGeometry {
    const g = new THREE.InstancedBufferGeometry();
    g.index = base.index;
    for (const name of Object.keys(base.attributes)) g.setAttribute(name, base.attributes[name]);
    g.setAttribute("aOffset", new THREE.InstancedBufferAttribute(new Float32Array(this.offset), 3));
    g.setAttribute("aRot", new THREE.InstancedBufferAttribute(new Float32Array(this.rot), 1));
    g.setAttribute("aSize", new THREE.InstancedBufferAttribute(new Float32Array(this.size), 4));
    g.setAttribute("aSpan", new THREE.InstancedBufferAttribute(new Float32Array(this.span), 2));
    g.setAttribute("aWall", new THREE.InstancedBufferAttribute(new Float32Array(this.wall), 3));
    g.setAttribute("aRoof", new THREE.InstancedBufferAttribute(new Float32Array(this.roof), 3));
    g.instanceCount = this.count;
    return g;
  }
}

/** a unit house: walls from 0 to 1, a pitched roof from 1 to 2 with its ridge along x */
function houseGeometry(): THREE.BufferGeometry {
  const pos: number[] = [],
    nor: number[] = [],
    part: number[] = [];
  // wound so that each face fronts the way its normal points (the shader turns the normal of a back face)
  const tri = (a: V3, b: V3, c: V3, n: V3, p: number) => {
    const ux = b[0] - a[0],
      uy = b[1] - a[1],
      uz = b[2] - a[2];
    const vx = c[0] - a[0],
      vy = c[1] - a[1],
      vz = c[2] - a[2];
    const facing = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2];
    for (const v of facing >= 0 ? [a, b, c] : [a, c, b]) {
      pos.push(v[0], v[1], v[2]);
      nor.push(n[0], n[1], n[2]);
      part.push(p);
    }
  };
  const quad = (a: V3, b: V3, c: V3, d: V3, n: V3, p: number) => {
    tri(a, b, c, n, p);
    tri(a, c, d, n, p);
  };
  const h = 0.5;
  quad([h, 0, -h], [h, 0, h], [h, 1, h], [h, 1, -h], [1, 0, 0], 0);
  quad([-h, 0, h], [-h, 0, -h], [-h, 1, -h], [-h, 1, h], [-1, 0, 0], 0);
  quad([h, 0, h], [-h, 0, h], [-h, 1, h], [h, 1, h], [0, 0, 1], 0);
  quad([-h, 0, -h], [h, 0, -h], [h, 1, -h], [-h, 1, -h], [0, 0, -1], 0);
  tri([h, 1, -h], [h, 1, h], [h, 2, 0], [1, 0, 0], 0);
  tri([-h, 1, h], [-h, 1, -h], [-h, 2, 0], [-1, 0, 0], 0);
  const ox = 0.54,
    oz = 0.56;
  const k = 1 / Math.hypot(oz, 1);
  quad([-ox, 1, -oz], [ox, 1, -oz], [ox, 2, 0], [-ox, 2, 0], [0, oz * k, -k], 1);
  quad([ox, 1, oz], [-ox, 1, oz], [-ox, 2, 0], [ox, 2, 0], [0, oz * k, k], 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("aPart", new THREE.Float32BufferAttribute(part, 1));
  return g;
}

/** a unit tree: a soft blob standing on the ground, from 0 to 1 */
function treeGeometry(): THREE.BufferGeometry {
  const ico = new THREE.IcosahedronGeometry(0.5, 0);
  const src = ico.getAttribute("position");
  const pos: number[] = [],
    nor: number[] = [],
    part: number[] = [];
  for (let i = 0; i < src.count; i++) {
    const x = src.getX(i),
      y = src.getY(i),
      z = src.getZ(i);
    const len = Math.hypot(x, y, z) || 1;
    pos.push(x, y + 0.5, z);
    nor.push(x / len, y / len, z / len);
    part.push(0);
  }
  ico.dispose();
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("aPart", new THREE.Float32BufferAttribute(part, 1));
  return g;
}

// --- shaders ------------------------------------------------------------------------------------------------------

const EASE = /* glsl */ `
  float easeOutBack(float t) {
    float u = t - 1.0;
    return 1.0 + 2.70158 * u * u * u + 1.70158 * u * u;
  }
`;

const STATIC_VERT = /* glsl */ `
  uniform float uYear;
  uniform float uSpan;
  attribute vec3 aColor;
  attribute vec4 aLife;
  attribute vec3 aBase;
  attribute float aMode;
  varying vec3 vColor;
  varying vec3 vNormal;
  varying vec3 vWorld;
  varying float vFade;
  varying float vRuin;
  varying float vH;
  varying float vMode;
  varying vec3 vRegion;
  ${EASE}
  void main() {
    float a0 = aLife.x;
    float a1 = max(aLife.y, aLife.x + uSpan);
    float g = clamp((uYear - a0) / (a1 - a0), 0.0, 1.0);
    float gone = clamp((uYear - aLife.w) / uSpan, 0.0, 1.0);
    float ruin = clamp((uYear - aLife.z) / uSpan, 0.0, 1.0);
    float grow = easeOutBack(g) * (1.0 - gone * gone);
    vec3 p = position;
    vFade = 1.0;
    vH = 100.0;
    vRegion = vec3(0.0);
    if (aMode > 3.5) {
      // Ground terrain carrying live macro-ecology weights (forest, farm, orchard) in aBase!
      vRegion = aBase;
      vH = 100.0;
    } else if (aMode < 0.5) {
      p.y = aBase.y + (p.y - aBase.y) * grow * mix(1.0, 0.62, ruin);
      vH = p.y - aBase.y;
    } else if (aMode < 1.5) {
      p = aBase + (p - aBase) * grow;
      vH = p.y - aBase.y;
    } else {
      vFade = g * (1.0 - gone);
    }
    // what is being built is paler, like bare stone and scaffolding
    vColor = mix(aColor, vec3(0.62, 0.55, 0.44), (1.0 - g) * 0.4 * step(aMode, 1.5));
    vNormal = normal;
    vWorld = p;
    vRuin = ruin;
    vMode = aMode;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    if (g <= 0.0 || gone >= 1.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  }
`;

const INSTANCE_VERT = /* glsl */ `
  uniform float uYear;
  uniform float uSpan;
  uniform float uUniformGrow;
  attribute float aPart;
  attribute vec3 aOffset;
  attribute float aRot;
  attribute vec4 aSize;
  attribute vec2 aSpan;
  attribute vec3 aWall;
  attribute vec3 aRoof;
  varying vec3 vColor;
  varying vec3 vNormal;
  varying vec3 vWorld;
  varying float vFade;
  varying float vRuin;
  varying float vH;
  varying float vMode;
  varying vec3 vRegion;
  ${EASE}
  void main() {
    float g = clamp((uYear - aSpan.x) / uSpan, 0.0, 1.0);
    float gone = clamp((uYear - aSpan.y) / uSpan, 0.0, 1.0);
    float grow = easeOutBack(g) * (1.0 - gone);
    float yLow = min(position.y, 1.0);
    float yHigh = max(position.y - 1.0, 0.0);
    vec3 local = vec3(position.x * aSize.x, yLow * aSize.y + yHigh * aSize.w, position.z * aSize.z);
    local *= mix(vec3(1.0, grow, 1.0), vec3(grow), uUniformGrow);
    float c = cos(aRot);
    float s = sin(aRot);
    vec3 world = aOffset + vec3(local.x * c - local.z * s, local.y, local.x * s + local.z * c);
    float ys = aPart > 0.5 ? max(aSize.w, 0.05) : max(aSize.y, 0.05);
    vec3 nl = normalize(normal / vec3(aSize.x, ys, aSize.z));
    vNormal = vec3(nl.x * c - nl.z * s, nl.y, nl.x * s + nl.z * c);
    vColor = aPart > 0.5 ? aRoof : aWall;
    vWorld = world;
    vFade = 1.0;
    vRuin = 0.0;
    vH = local.y + uUniformGrow * 6.0;
    vMode = 0.0;
    vRegion = vec3(0.0);
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
    if (g <= 0.0 || gone >= 1.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  }
`;

const FRAG = /* glsl */ `
  uniform float uYear;
  uniform vec3 uSunDir;
  uniform vec3 uSunCol;
  uniform vec3 uSkyCol;
  uniform vec3 uGroundCol;
  uniform vec3 uFogCol;
  uniform float uFogK;
  uniform float uTableR;
  uniform float uTime;
  varying vec3 vColor;
  varying vec3 vNormal;
  varying vec3 vWorld;
  varying float vFade;
  varying float vRuin;
  varying float vH;
  varying float vMode;
  varying vec3 vRegion;
  float ign(vec2 p) {
    return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
  }
  float th2(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }
  float tn2(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(th2(i), th2(i + vec2(1.0, 0.0)), u.x), mix(th2(i + vec2(0.0, 1.0)), th2(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  void main() {
    if (length(vWorld.xz) > uTableR) discard;
    if (vFade < 0.999 && vFade <= ign(gl_FragCoord.xy)) discard;
    vec3 n = normalize(vNormal);
    if (!gl_FrontFacing) n = -n;
    vec3 base = vColor;
    // Live time-evolving Campagna forests, golden agricultural quilts & medieval Agro Romano pastures!
    if (vMode > 3.5) {
      float farmEra = smoothstep(-780.0, -60.0, uYear) * (1.0 - smoothstep(420.0, 740.0, uYear) * 0.56);
      float forestEra = mix(1.0, 0.28, smoothstep(-850.0, -80.0, uYear)) + smoothstep(450.0, 760.0, uYear) * 0.45;
      float outer = smoothstep(1450.0, 2600.0, length(vWorld.xz));
      vec2 g = vWorld.xz;
      vec2 warp = (vec2(tn2(g / 420.0), tn2(g / 420.0 + 13.7)) - 0.5) * 34.0;
      vec2 fp = mat2(0.92, -0.39, 0.39, 0.92) * ((g + warp) / vec2(210.0, 155.0));
      vec2 fid = floor(fp), ff = fract(fp);
      float d1 = 10.0, d2 = 10.0;
      vec2 cid = fid;
      for (int vy = -1; vy <= 1; vy++) for (int vx = -1; vx <= 1; vx++) {
        vec2 o = vec2(float(vx), float(vy));
        vec2 r = o + vec2(0.14) + vec2(th2(fid + o), th2(fid + o + 7.3)) * 0.72 - ff;
        float dd = dot(r, r);
        if (dd < d1) { d2 = d1; d1 = dd; cid = fid + o; }
        else if (dd < d2) { d2 = dd; }
      }
      float h1 = th2(cid + 5.1);
      // Proper linear-space values so forests are rich dark woodland green & imperial wheat glows golden!
      vec3 wheat = vec3(0.48, 0.36, 0.11);
      vec3 barley = vec3(0.39, 0.31, 0.10);
      vec3 loam = vec3(0.28, 0.16, 0.07);
      vec3 olive = vec3(0.19, 0.28, 0.08);
      vec3 plotCol = h1 < 0.36 ? wheat : h1 < 0.62 ? barley : h1 < 0.84 ? loam : olive;
      float edge = sqrt(d2) - sqrt(d1);
      float hedge = (1.0 - smoothstep(0.02, 0.08, edge)) * smoothstep(0.3, 0.72, tn2(g / 70.0));
      float farmW = clamp(vRegion.y * farmEra * 1.55, 0.0, 1.0) * outer;
      base = mix(base, plotCol, farmW * 0.76);
      base = mix(base, vec3(0.08, 0.17, 0.05), hedge * farmW * 0.48);
      float orchW = clamp(vRegion.z * (0.35 + farmEra * 0.85), 0.0, 1.0) * outer;
      base = mix(base, vec3(0.25, 0.32, 0.10), orchW * 0.48);
      float crown = tn2(g / 75.0) * 0.6 + tn2(g / 30.0 + 7.2) * 0.4;
      vec3 forestCol = mix(vec3(0.055, 0.145, 0.042), vec3(0.115, 0.235, 0.068), smoothstep(0.22, 0.82, crown));
      float woodW = clamp(vRegion.x * (0.62 + forestEra * 0.70) + max(0.0, forestEra - 0.52) * 0.50 * tn2(g / 650.0 + 3.1), 0.0, 1.0) * outer;
      base = mix(base, forestCol, smoothstep(0.18, 0.68, woodW) * 0.86);
    }
    float luma = dot(base, vec3(0.299, 0.587, 0.114));
    base = mix(base, vec3(luma) * 0.86 + vec3(0.03, 0.028, 0.02), vRuin * 0.62);
    if (vMode > 2.5 && vMode < 3.5) {
      float w = sin(vWorld.x * 0.013 + vWorld.z * 0.007 + uTime * 0.6) + sin(vWorld.z * 0.017 - vWorld.x * 0.005 - uTime * 0.45);
      base += vec3(0.012, 0.02, 0.024) * w;
      n = vec3(0.0, 1.0, 0.0);
    }
    float ndl = max(dot(n, uSunDir), 0.0);
    vec3 hemi = mix(uGroundCol, uSkyCol, n.y * 0.5 + 0.5);
    vec3 lit = base * (hemi + uSunCol * ndl);
    lit *= mix(0.68, 1.0, smoothstep(0.0, 12.0, vH));
    float d = length(vWorld - cameraPosition);
    float fog = 1.0 - exp(-(d * uFogK) * (d * uFogK));
    lit = mix(lit, uFogCol, fog * 0.85);
    gl_FragColor = vec4(lit, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// --- the view -----------------------------------------------------------------------------------------------------

export interface TimeMachineViewOptions {
  minYear: number;
  maxYear: number;
  /** the year shown first */
  year: number;
}

export interface TimeMachineLabel {
  id: string;
  kind: "village" | "city" | "forest" | "region" | "road";
  name: string;
  subtitle: string;
  x: number;
  y: number;
}

export interface TimeMachineView {
  /** the year the model shows (fractional years animate) */
  setYear: (year: number) => void;
  /** how many years a building takes to rise or sink: longer when time runs fast, so every change can be seen */
  setSpan: (years: number) => void;
  /** a ring spreading on the model where something happened */
  pulse: (at: LatLng, color: THREE.ColorRepresentation) => void;
  /** project live era-evolving cartographic labels for surrounding villages, forests, farms, roads & nearby cities */
  projectLabels: (year: number) => TimeMachineLabel[];
  resize: (width: number, height: number) => void;
  /** advance the camera, the rings and the water, and draw */
  render: (dt: number) => void;
  dispose: () => void;
  /** what was built, for the curious */
  readonly stats: TimeMachineModel["stats"];
}

interface Pulse {
  group: THREE.Group;
  rings: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>[];
  beam: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshBasicMaterial>;
  age: number;
  live: boolean;
}

/** The reduced city as geometry, with nothing drawn yet (so it can be built and checked without a GPU). */
export interface TimeMachineModel {
  ground: THREE.BufferGeometry;
  flat: THREE.BufferGeometry;
  solid: THREE.BufferGeometry;
  houseBase: THREE.BufferGeometry;
  treeBase: THREE.BufferGeometry;
  houses: THREE.InstancedBufferGeometry;
  trees: THREE.InstancedBufferGeometry;
  atlasZones: AtlasZone[];
  toL: (p: LatLng) => V2;
  hAt: (x: number, z: number) => number;
  stats: { houses: number; trees: number; vertices: number; cellSize: number; buildMs: number };
}

export function buildTimeMachineModel(plan: CityPlan, opts: { minYear: number; maxYear: number }): TimeMachineModel {
  const t0 = performance.now();
  const { minYear, maxYear } = opts;
  const frame = makeFrame(plan.center);
  const toL = (p: LatLng): V2 => toLocal(frame, p);
  const timeline = timelineOf(plan);
  const shown = (l: LifeSpan) => l.begun <= maxYear && l.to > minYear;
  const campagna = createRegionalLandscape(frame, plan.name, eraAt(timeline, 120), 120, TABLE_R);
  const atlasZones = buildCampagnaAtlasZones(campagna);

  // --- rivers first: the ground is cut to them
  const rivers = new SegIndex(400);
  const riverLines: { pts: V2[]; hw: number; life: LifeSpan }[] = [];
  const lakes: { poly: V2[]; life: LifeSpan }[] = [];
  for (const w of plan.water ?? []) {
    const life = lifeOf(w);
    if (!shown(life)) continue;
    const pts = w.points.map(toL);
    if (w.kind === "river" || w.kind === "canal") {
      const hw = (w.width_m ?? w.width ?? 60) / 2;
      // a river that leaves the plan runs on to the table's edge
      const ext = pts.slice();
      const stretch = (end: V2, before: V2): V2 | null => {
        if (Math.hypot(end[0], end[1]) < 2600) return null;
        const dx = end[0] - before[0],
          dz = end[1] - before[1];
        const len = Math.hypot(dx, dz) || 1;
        return [end[0] + (dx / len) * 4200, end[1] + (dz / len) * 4200];
      };
      if (ext.length >= 2) {
        const head = stretch(ext[0], ext[1]);
        if (head) ext.unshift(head);
        const tail = stretch(ext[ext.length - 1], ext[ext.length - 2]);
        if (tail) ext.push(tail);
      }
      const line = densify(ext, 60);
      riverLines.push({ pts: line, hw, life });
      for (let i = 1; i < line.length; i++) rivers.add(line[i - 1], line[i], hw, life.from, life.to, 200);
    } else if (pts.length >= 3) {
      lakes.push({ poly: pts, life });
    }
  }
  // Regional tributaries on the Time Machine table (e.g., Rome's Aniene River)
  for (const rr of campagna.rivers) {
    if (!rr.inNearGround || rr.pts.length < 2) continue;
    const line = densify(rr.pts, 60);
    const hw = rr.width * 0.5;
    riverLines.push({ pts: line, hw, life: FOREVER });
    for (let i = 1; i < line.length; i++) rivers.add(line[i - 1], line[i], hw, -ALWAYS, ALWAYS, 180);
  }

  const field = buildHeightField(toL, rivers);
  const hAt = field.at;

  // --- the ground and the edge of the table (encoding macro forest/farm/orchard weights in aBase for live uYear evolution!)
  const groundGeo = (() => {
    const n = field.n;
    const pos = new Float32Array(n * n * 3),
      col = new Float32Array(n * n * 3),
      regionAttr = new Float32Array(n * n * 3);
    const meadow = C("#8da258"),
      valley = C("#6a8548"),
      crest = C("#b6ae70"),
      bank = C("#818c5a");
    const tmp = new THREE.Color();
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const k = j * n + i;
        const x = -field.half + i * field.cell,
          z = -field.half + j * field.cell;
        const y = field.h[k];
        pos[k * 3] = x;
        pos[k * 3 + 1] = y;
        pos[k * 3 + 2] = z;
        const e = smoothstep(14, 110, y);
        const n1 = smoothNoise(x / 420, z / 420, 211),
          n2 = smoothNoise(x / 130, z / 130, 223);
        tmp.copy(valley).lerp(meadow, smoothstep(0.25, 0.7, n1 * 0.7 + e * 0.6)).lerp(crest, e * 0.45);
        const gap = rivers.gap(x, z);
        if (gap < 150) tmp.lerp(bank, 1 - smoothstep(0, 150, gap));
        tmp.multiplyScalar(0.94 + n2 * 0.12);
        col[k * 3] = tmp.r;
        col[k * 3 + 1] = tmp.g;
        col[k * 3 + 2] = tmp.b;
        const reg = sampleCampagnaRegion(campagna, x, z, Math.max(0, (y - 30) / 420), y / HILL_EXAG, gap);
        regionAttr[k * 3] = reg.forest;
        regionAttr[k * 3 + 1] = reg.field;
        regionAttr[k * 3 + 2] = reg.orchard;
      }
    }
    const idx = new Uint32Array((n - 1) * (n - 1) * 6);
    let o = 0;
    for (let j = 0; j < n - 1; j++) {
      for (let i = 0; i < n - 1; i++) {
        const a = j * n + i,
          b = a + 1,
          c = a + n,
          d = c + 1;
        idx[o++] = a;
        idx[o++] = c;
        idx[o++] = b;
        idx[o++] = b;
        idx[o++] = c;
        idx[o++] = d;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeVertexNormals();
    const count = n * n;
    const life = new Float32Array(count * 4),
      mode = new Float32Array(count).fill(4);
    for (let k = 0; k < count; k++) {
      life[k * 4] = -ALWAYS;
      life[k * 4 + 1] = -ALWAYS;
      life[k * 4 + 2] = ALWAYS;
      life[k * 4 + 3] = ALWAYS;
    }
    g.setAttribute("aLife", new THREE.BufferAttribute(life, 4));
    g.setAttribute("aBase", new THREE.BufferAttribute(regionAttr, 3));
    g.setAttribute("aMode", new THREE.BufferAttribute(mode, 1));
    return g;
  })();

  const flat = new GeoBuilder(); // what lies on the ground and fades in and out
  const solid = new GeoBuilder(); // what stands and rises

  // the table's edge: earth and rock under the turf
  {
    const N = 96;
    const turf = C("#7f8a52"),
      earth = C("#8a6f4e"),
      rock = C("#5d5148");
    solid.begin(FOREVER, 0, [0, -1000, 0]);
    for (let k = 0; k < N; k++) {
      const t0 = (k / N) * Math.PI * 2,
        t1 = ((k + 1) / N) * Math.PI * 2;
      const r = TABLE_R - 1;
      const x0 = Math.cos(t0) * r,
        z0 = Math.sin(t0) * r,
        x1 = Math.cos(t1) * r,
        z1 = Math.sin(t1) * r;
      const y0 = hAt(x0, z0),
        y1 = hAt(x1, z1);
      const w0 = 1 + (cellNoise(k, 3, 241) - 0.5) * 0.06,
        w1 = 1 + (cellNoise((k + 1) % N, 3, 241) - 0.5) * 0.06;
      solid.quad([x0, y0 + 1, z0], [x1, y1 + 1, z1], [x1, y1 - 40, z1], [x0, y0 - 40, z0], turf);
      solid.quad([x0, y0 - 40, z0], [x1, y1 - 40, z1], [x1 * 0.97 * w1, -190, z1 * 0.97 * w1], [x0 * 0.97 * w0, -190, z0 * 0.97 * w0], earth);
      solid.quad(
        [x0 * 0.97 * w0, -190, z0 * 0.97 * w0],
        [x1 * 0.97 * w1, -190, z1 * 0.97 * w1],
        [x1 * 0.78 * w1, -520, z1 * 0.78 * w1],
        [x0 * 0.78 * w0, -520, z0 * 0.78 * w0],
        rock
      );
    }
  }

  // --- water
  const waterCol = C("#5f9bb0");
  for (const r of riverLines) {
    flat.begin({ ...r.life, begun: r.life.from }, 3);
    ribbon(flat, r.pts, r.hw + 55, () => WATER_Y, waterCol);
  }
  for (const lake of lakes) {
    flat.begin({ ...lake.life, begun: lake.life.from }, 3);
    drape(flat, lake.poly, 60, (x, z) => hAt(x, z) + 1.7, C("#6aa3b4"));
  }

  // --- what keeps houses and trees off a spot, and when
  interface Blocker {
    from: number;
    to: number;
  }
  const streetIndex = new SegIndex(120);
  const lineIndex = new SegIndex(160);
  const greens: { poly: V2[]; bb: [number, number, number, number]; from: number; to: number }[] = [];
  const rects: { p: Placed; from: number; to: number; r: number }[] = [];
  const rectCells = new Map<number, number[]>();
  const RC = 250;
  const rectKey = (i: number, j: number) => (i + 4096) * 8192 + (j + 4096);
  const bbOf = (poly: V2[]): [number, number, number, number] => {
    let x0 = Infinity,
      z0 = Infinity,
      x1 = -Infinity,
      z1 = -Infinity;
    for (const p of poly) {
      x0 = Math.min(x0, p[0]);
      z0 = Math.min(z0, p[1]);
      x1 = Math.max(x1, p[0]);
      z1 = Math.max(z1, p[1]);
    }
    return [x0, z0, x1, z1];
  };

  // --- streets
  const SURFACE_HEX: Record<string, string> = {
    basalt: "#8d857c",
    stone: "#b5aa98",
    cobble: "#aca08c",
    brick: "#b08a6c",
    gravel: "#bda885",
    dirt: "#b39a72",
    asphalt: "#6e6c6a",
  };
  for (const s of plan.streets ?? []) {
    const life = lifeOf(s);
    if (!shown(life)) continue;
    const pts = densify(s.points.map(toL), 45);
    const hw = Math.max(6.5, Math.min(18, (s.width_m ?? 8) * 1.1));
    flat.begin({ ...life, begun: life.from }, 2);
    ribbon(flat, pts, hw, (x, z) => hAt(x, z) + 2.6, C(SURFACE_HEX[s.surface ?? "stone"] ?? SURFACE_HEX.stone));
    for (let i = 1; i < pts.length; i++) streetIndex.add(pts[i - 1], pts[i], hw, life.from, life.to, 30);
  }
  // Continuing regional Consular Highways radiating across the Time Machine Campagna table
  for (const rd of campagna.roads) {
    const life: LifeSpan = { begun: rd.from, from: rd.from, ruin: ALWAYS, to: rd.to };
    if (!shown(life)) continue;
    const inside: V2[] = [];
    for (let i = 0; i < rd.pts.length; i++) {
      const p = rd.pts[i];
      if (Math.hypot(p[0], p[1]) <= TABLE_R + 250) inside.push(p);
      else if (inside.length > 0) {
        // One segment past rim so table circle clip cuts it cleanly
        inside.push(p);
        break;
      }
    }
    if (inside.length < 2) continue;
    const pts = densify(inside, 45);
    const hw = Math.max(10, rd.width * 1.35);
    flat.begin({ ...life, begun: life.from }, 2);
    ribbon(flat, pts, hw, (x, z) => hAt(x, z) + 2.9, C("#a29482"));
    for (let i = 1; i < pts.length; i++) streetIndex.add(pts[i - 1], pts[i], hw + 4, life.from, life.to, 30);
  }

  // --- greenery
  const GREEN_HEX: Record<string, string> = {
    park: "#7a9c52",
    garden: "#7fa257",
    grove: "#5d8544",
    forest: "#527a40",
    field: "#bcae6c",
    vineyard: "#8fa352",
    orchard: "#86a055",
    meadow: "#9fb262",
    pasture: "#a3ad63",
    marsh: "#72906c",
    scrub: "#93975d",
    cemetery: "#93a07c",
  };
  const WOODED = new Set(["park", "garden", "grove", "forest", "orchard", "cemetery"]);
  const greenTrees: { x: number; z: number; from: number; to: number; seed: number }[] = [];
  for (const gr of plan.greenery ?? []) {
    const life = lifeOf(gr);
    if (!shown(life)) continue;
    const poly = gr.points.map(toL);
    if (poly.length < 3) continue;
    flat.begin({ ...life, begun: life.from }, 2);
    drape(flat, poly, 60, (x, z) => hAt(x, z) + 1.9, C(GREEN_HEX[gr.kind] ?? GREEN_HEX.park));
    const bb = bbOf(poly);
    greens.push({ poly, bb, from: life.from, to: life.to });
    if (WOODED.has(gr.kind)) {
      const seed = hashString(gr.id);
      const step = 52;
      let n = 0;
      for (let x = bb[0]; x <= bb[2] && n < 140; x += step) {
        for (let z = bb[1]; z <= bb[3] && n < 140; z += step) {
          const i = Math.round(x / step),
            j = Math.round(z / step);
          if (cellNoise(i, j, seed) > 0.62) continue;
          const px = x + (cellNoise(i, j, seed + 1) - 0.5) * step * 0.8,
            pz = z + (cellNoise(i, j, seed + 2) - 0.5) * step * 0.8;
          if (!pointInPolygon([px, pz], poly)) continue;
          greenTrees.push({ x: px, z: pz, from: life.from, to: life.to, seed: seed + i * 31 + j * 17 });
          n++;
        }
      }
    }
  }

  // --- walls and their gates
  for (const w of plan.walls ?? []) {
    const life = lifeOf(w);
    if (!shown(life)) continue;
    let pts = w.points.map(toL);
    if (w.closed && pts.length > 2) pts = [...pts, pts[0]];
    pts = densify(pts, 40);
    const body = C(MATERIAL_HEX[w.material ?? "tufa"] ?? MATERIAL_HEX.tufa);
    const hw = Math.max(6, (w.thickness_m ?? 3.5) * 1.7);
    const H = (w.height_m ?? 8) * 2;
    solid.begin(life, 0);
    ribbonWall(solid, pts, hw, (x, z) => hAt(x, z) - 1, (x, z) => hAt(x, z) + H, body, shade(body, 1.1));
    // towers along it
    let run = 0;
    for (let i = 1; i < pts.length; i++) {
      run += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      if (run < 170) continue;
      run = 0;
      const p = pts[i];
      const y = hAt(p[0], p[1]) - 1;
      const f: LocalFrame = { cx: p[0], cz: p[1], y, ux: 1, uz: 0, vx: 0, vz: 1 };
      solid.begin(life, 0, [p[0], y, p[1]]);
      box(solid, f, -hw * 1.5, hw * 1.5, -hw * 1.5, hw * 1.5, 0, H * 1.3 + 1, body, shade(body, 0.9));
    }
    for (const gate of w.gates ?? []) {
      const gl = lifeOf(gate);
      const glife: LifeSpan = {
        begun: Math.max(life.begun, gl.begun),
        from: Math.max(life.from, gl.from),
        ruin: Math.min(life.ruin, gl.ruin),
        to: Math.min(life.to, gl.to),
      };
      if (!shown(glife) || glife.to <= glife.from) continue;
      const p = toL(gate.at);
      const y = hAt(p[0], p[1]) - 1;
      const f: LocalFrame = { cx: p[0], cz: p[1], y, ux: 1, uz: 0, vx: 0, vz: 1 };
      solid.begin(glife, 0, [p[0], y, p[1]]);
      box(solid, f, -hw * 2.2, hw * 2.2, -hw * 2.2, hw * 2.2, 0, H * 1.55, shade(body, 1.06), shade(body, 0.86));
    }
  }

  // --- landmarks
  (plan.landmarks ?? []).forEach((lm) => {
    const life = lifeOf(lm);
    if (!shown(life)) return;
    buildLandmark(solid, flat, lm, toL, hAt);
    const type = lm.type as string;
    if (LINE.has(type) && lm.points && lm.points.length >= 2) {
      const pts = lm.points.map(toL);
      const hw = Math.max((lm.width_m ?? 6) * 1.2, 6);
      for (let i = 1; i < pts.length; i++) lineIndex.add(pts[i - 1], pts[i], hw, life.begun, life.to, 30);
      return;
    }
    const placed = placeLandmark(lm, toL);
    if (!placed) return;
    const r = Math.hypot(placed.L, placed.W) / 2 + 20;
    const idx = rects.length;
    rects.push({ p: placed, from: life.begun, to: life.to, r });
    for (let i = Math.floor((placed.cx - r) / RC); i <= Math.floor((placed.cx + r) / RC); i++) {
      for (let j = Math.floor((placed.cz - r) / RC); j <= Math.floor((placed.cz + r) / RC); j++) {
        const k = rectKey(i, j);
        const list = rectCells.get(k);
        if (list) list.push(idx);
        else rectCells.set(k, [idx]);
      }
    }
  });

  /** the years a spot is taken by a monument, a street, a garden or a lake */
  const blockersAt = (x: number, z: number, margin: number, withGreens: boolean): Blocker[] => {
    const out: Blocker[] = [];
    const list = rectCells.get(rectKey(Math.floor(x / RC), Math.floor(z / RC)));
    if (list) {
      for (const idx of list) {
        const { p, from, to } = rects[idx];
        const dx = x - p.cx,
          dz = z - p.cz;
        const c = Math.cos(p.ang),
          s = Math.sin(p.ang);
        const u = dx * c + dz * s,
          v = -dx * s + dz * c;
        if (Math.abs(u) <= p.L / 2 + margin && Math.abs(v) <= p.W / 2 + margin) out.push({ from, to });
      }
    }
    streetIndex.near(x, z, (gap, seg) => {
      if (gap < margin) out.push({ from: seg.from, to: seg.to });
    });
    lineIndex.near(x, z, (gap, seg) => {
      if (gap < margin) out.push({ from: seg.from, to: seg.to });
    });
    for (const lake of lakes) {
      if (pointInPolygon([x, z], lake.poly)) out.push({ from: lake.life.from, to: lake.life.to });
    }
    if (withGreens) {
      for (const gr of greens) {
        if (x < gr.bb[0] || x > gr.bb[2] || z < gr.bb[1] || z > gr.bb[3]) continue;
        if (pointInPolygon([x, z], gr.poly)) out.push({ from: gr.from, to: gr.to });
      }
    }
    return out;
  };

  /** what is left of a span of years once the blockers have had theirs */
  const freeSpans = (from: number, to: number, blockers: Blocker[]): [number, number][] => {
    let spans: [number, number][] = [[from, to]];
    for (const b of blockers) {
      const next: [number, number][] = [];
      for (const [a, c] of spans) {
        if (b.to <= a || b.from >= c) next.push([a, c]);
        else {
          if (b.from > a) next.push([a, b.from]);
          if (b.to < c) next.push([b.to, c]);
        }
      }
      spans = next;
    }
    return spans.filter(([a, c]) => c - a >= 8);
  };

  // --- districts: the ground they cover, and their houses
  interface DistrictRec {
    seed: number;
    poly: V2[];
    bb: [number, number, number, number];
    from: number;
    to: number;
    density: number;
    floors: number;
    wealth: number;
    culture?: Culture;
    use: string;
    organic: boolean;
    ang: number;
    cx: number;
    cz: number;
    r: number;
  }
  const districts: DistrictRec[] = [];
  const PAD_HEX: Partial<Record<Culture, string>> = { prehistoric: "#a8946c", medieval: "#b5a78c" };
  let extent = 0;
  (plan.districts ?? []).forEach((d, di) => {
    const life = lifeOf(d);
    // the quarters that follow just after the last year shown are kept too, so that a house which stands on into
    // them is not taken for one being given up
    if (life.to <= minYear || life.from > maxYear + 300) return;
    const poly = d.points.map(toL);
    if (poly.length < 3) return;
    const bb = bbOf(poly);
    const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length,
      cz = poly.reduce((s, p) => s + p[1], 0) / poly.length;
    let r = 1;
    for (const p of poly) r = Math.max(r, Math.hypot(p[0] - cx, p[1] - cz));
    districts.push({
      seed: hashString(d.id),
      poly,
      bb,
      from: life.from,
      to: life.to,
      density: d.density ?? 0.6,
      floors: d.floors ?? 2,
      wealth: d.wealth ?? 0.5,
      culture: d.culture,
      use: d.use ?? "residential",
      organic: d.street_pattern !== "grid",
      ang: orientedBox(poly).rot,
      cx,
      cz,
      r,
    });
    if (!shown(life)) return;
    extent = Math.max(extent, Math.abs(bb[0]), Math.abs(bb[1]), Math.abs(bb[2]), Math.abs(bb[3]));
    // the trodden, paved ground of the quarter, on which its lanes show between the houses
    const culture = d.culture ?? eraAt(timeline, Math.max(life.from, minYear) + 1).culture;
    const pad = blend(C(PAD_HEX[culture] ?? "#cbbfa6"), C("#93a85c"), 0.35 * (1 - (d.density ?? 0.6)));
    flat.begin({ ...life, begun: life.from }, 2);
    drape(flat, poly, 60, (x, z) => hAt(x, z) + 1.1 + (di % 7) * 0.05, pad);
  });
  districts.sort((a, b) => a.from - b.from);

  const eraStarts = timeline.eras.map((e) => e.from).filter((y) => y > minYear && y < maxYear);
  const paletteAt = (year: number, own?: Culture): Palette => {
    const era = eraAt(timeline, Math.max(minYear, Math.min(maxYear, year)));
    const walls = era.palette?.walls,
      roofs = era.palette?.roofs;
    if (!own && walls?.length && roofs?.length) return { walls, roofs };
    return CULTURE_PALETTES[own ?? era.culture] ?? DEFAULT_PALETTE;
  };
  const cultureAt = (year: number, own?: Culture): Culture =>
    own ?? eraAt(timeline, Math.max(minYear, Math.min(maxYear, year))).culture;

  extent = Math.min(extent + 60, TABLE_R - 120);

  const LAT = 0.42;
  const lca = Math.cos(LAT),
    lsa = Math.sin(LAT);

  const buildHouses = (S: number): InstanceWriter => {
    const out = new InstanceWriter();
    const N = Math.ceil((extent * 1.45) / S);
    const tint = new THREE.Color();
    for (let i = -N; i <= N; i++) {
      for (let j = -N; j <= N; j++) {
        const lx = (i + (cellNoise(i, j, 11) - 0.5) * 0.62) * S,
          lz = (j + (cellNoise(i, j, 12) - 0.5) * 0.62) * S;
        const x = lx * lca - lz * lsa,
          z = lx * lsa + lz * lca;
        if (Math.abs(x) > extent || Math.abs(z) > extent) continue;
        let first: DistrictRec | null = null;
        const covering: DistrictRec[] = [];
        for (const d of districts) {
          if (x < d.bb[0] || x > d.bb[2] || z < d.bb[1] || z > d.bb[3]) continue;
          if (!pointInPolygon([x, z], d.poly)) continue;
          covering.push(d);
          if (!first) first = d;
        }
        if (!first) continue;
        if (rivers.gap(x, z) < S * 0.45) continue;

        const uFill = cellNoise(i, j, 13),
          uStag = cellNoise(i, j, 14);
        // the houses that stand on this plot, one after another
        const stretches: { from: number; to: number; d: DistrictRec }[] = [];
        for (const d of covering) {
          const filled = uFill < d.density;
          const lifeLen = Math.min(d.to, maxYear + 200) - d.from;
          const prev = stretches[stretches.length - 1];
          const start = d.from;
          // where a house already stands when the quarter changes hands, it stays until it is rebuilt
          const follows = prev !== undefined && prev.to >= start - 1;
          const radial = Math.min(1, Math.hypot(x - d.cx, z - d.cz) / d.r);
          const stagger = follows
            ? uStag * Math.min(0.2 * lifeLen, 70)
            : (0.65 * uStag + 0.35 * radial) * Math.min(0.25 * lifeLen, 140);
          const begins = start + stagger;
          if (follows && prev) prev.to = Math.min(d.to, begins);
          if (filled && begins < d.to) stretches.push({ from: begins, to: d.to, d });
        }
        // a quarter given up empties house by house, not in a day
        const lastStretch = stretches[stretches.length - 1];
        if (lastStretch && lastStretch.to < maxYear + 100) {
          const len = lastStretch.to - lastStretch.from;
          lastStretch.to -= cellNoise(i, j, 15) * Math.min(0.15 * len, 60);
        }

        const rot0 = first.ang + (cellNoise(i, j, 16) - 0.5) * (first.organic ? 0.9 : 0.14);
        const y = hAt(x, z) - 0.6;
        let blockers: Blocker[] | null = null;
        let pieceIdx = 0;
        for (const st of stretches) {
          // rebuilt in the manner of a later age, some of them, as the eras turn
          const cuts: number[] = [st.from];
          eraStarts.forEach((e, ei) => {
            if (e > st.from + 25 && e < st.to - 25 && cellNoise(i * 7 + ei, j, 17) < 0.3) {
              cuts.push(Math.min(st.to - 1, e + cellNoise(i, j * 7 + ei, 18) * 45));
            }
          });
          cuts.push(st.to);
          for (let c = 0; c + 1 < cuts.length; c++) {
            if (cuts[c + 1] - cuts[c] < 8) continue;
            if (!blockers) blockers = blockersAt(x, z, S * 0.36, true);
            for (const [from, to] of freeSpans(cuts[c], cuts[c + 1], blockers)) {
              if (from > maxYear) continue;
              const d = st.d;
              const k = pieceIdx++;
              const r1 = cellNoise(i, j, 20 + k),
                r2 = cellNoise(i, j, 40 + k),
                r3 = cellNoise(i, j, 60 + k),
                r4 = cellNoise(i, j, 80 + k);
              const culture = cultureAt(from, d.culture);
              const pal = paletteAt(from, d.culture);
              let w: number, dd: number, wallH: number, roofH: number;
              if (culture === "prehistoric") {
                w = 10 + r1 * 4;
                dd = 8 + r2 * 3;
                wallH = 3.4 * H_EXAG;
                roofH = dd * 0.72;
              } else {
                let floors = Math.max(1, Math.round(d.floors + (r3 - 0.5) * 1.6));
                w = S * (0.54 + 0.26 * r1);
                dd = S * (0.44 + 0.22 * r2);
                if (d.wealth > 0.7) {
                  w *= 1.12;
                  dd *= 1.12;
                  floors = Math.min(floors, 2);
                }
                if ((d.use === "port" || d.use === "industrial" || d.use === "commercial") && r4 < 0.3) {
                  w *= 1.3;
                  floors = Math.min(floors, 2);
                }
                wallH = floors * 3.3 * H_EXAG * (0.86 + 0.26 * r4);
                roofH = dd * (culture === "roman" ? 0.2 : 0.32);
                // the baronial towers of medieval Rome
                if ((culture === "medieval" || culture === "byzantine") && from > 900 && r4 > 0.955) {
                  w = dd = 9 + r1 * 3;
                  wallH = (20 + r2 * 16) * H_EXAG;
                  roofH = 0.4;
                }
              }
              const wall = pal.walls[Math.floor(r3 * pal.walls.length) % pal.walls.length];
              const roof = pal.roofs[Math.floor(r1 * pal.roofs.length) % pal.roofs.length];
              tint.copy(C(wall)).multiplyScalar(0.9 + r2 * 0.18);
              const roofC = shade(C(roof), 0.9 + r4 * 0.2);
              out.add(x, y, z, rot0 + (r2 - 0.5) * 0.1, w, wallH, dd, roofH, from, to, tint, roofC);
            }
          }
        }
      }
    }
    return out;
  };

  let cellSize = 20;
  let houses = buildHouses(cellSize);
  for (let tries = 0; houses.count > MAX_HOUSES && tries < 6; tries++) {
    cellSize *= 1.12;
    houses = buildHouses(cellSize);
  }

  // --- extramural settlements outside the walls (bridges, basilica borghi, ribbon suburbs, villas & casali)
  {
    const extWall = C("#dfc8a4");
    const extRoof = C("#c4633c");
    const medWall = C("#bfa686");
    const medRoof = C("#a35736");
    const bridgeStone = C("#d6c5a7");
    for (let ci = 0; ci < campagna.clusters.length; ci++) {
      const cl = campagna.clusters[ci];
      const life: LifeSpan = { begun: cl.from, from: cl.from, ruin: ALWAYS, to: cl.to };
      if (!shown(life)) continue;
      if (Math.hypot(cl.center[0], cl.center[1]) > TABLE_R - 140) continue;
      if (cl.bridge && cl.bridge.from <= maxYear) {
        const blife: LifeSpan = { begun: cl.bridge.from, from: cl.bridge.from, ruin: ALWAYS, to: cl.to };
        const pts = densify([cl.bridge.a, cl.bridge.b], 35);
        solid.begin(blife, 0);
        ribbonWall(solid, pts, cl.bridge.width * 1.1, () => WATER_Y - 2, () => WATER_Y + 24, bridgeStone, shade(bridgeStone, 1.08));
      }
      const cs = Math.cos(cl.rot), sn = Math.sin(cl.rot);
      const nH = Math.min(48, Math.max(12, cl.count));
      for (let k = 0; k < nH; k++) {
        const r1 = cellNoise(ci * 97 + k, 1, 701);
        const r2 = cellNoise(ci * 97 + k, 2, 701);
        const r3 = cellNoise(ci * 97 + k, 3, 701);
        let u: number, v: number;
        if (cl.kind === "ribbon") {
          u = (r1 - 0.5) * cl.spanL;
          v = (k % 2 === 0 ? 1 : -1) * (24 + r2 * (cl.spanW * 0.45));
        } else {
          const ang = r1 * Math.PI * 2;
          const rr = Math.sqrt(r2);
          u = Math.cos(ang) * rr * cl.spanL * 0.5;
          v = Math.sin(ang) * rr * cl.spanW * 0.5;
        }
        const x = cl.center[0] + u * cs - v * sn;
        const z = cl.center[1] + u * sn + v * cs;
        if (Math.hypot(x, z) > TABLE_R - 120) continue;
        if (rivers.gap(x, z) < 20 || streetIndex.gap(x, z) < 12) continue;
        const y = hAt(x, z) - 0.6;
        const stagger = r3 * 65;
        const from = cl.from + stagger;
        const isMedOnly = cl.kind === "basilica_borgo" && k > nH * 0.55;
        const w = 16 + r1 * 12;
        const dd = 12 + r2 * 10;
        const wallH = (8 + r3 * 8) * H_EXAG;
        const roofH = dd * 0.25;
        const wCol = shade(isMedOnly ? medWall : extWall, 0.92 + r2 * 0.16);
        const rCol = shade(isMedOnly ? medRoof : extRoof, 0.9 + r1 * 0.18);
        houses.add(x, y, z, cl.rot + (r2 - 0.5) * 0.25, w, wallH, dd, roofH, isMedOnly ? Math.max(from, 500) : from, cl.to, wCol, rCol);
      }
      // Medieval fortified tower accent on Campagna borghi & bridges
      if (cl.towerAt && cl.towerFrom !== undefined && cl.towerFrom <= maxYear) {
        const [tx, tz] = cl.towerAt;
        if (Math.hypot(tx, tz) <= TABLE_R - 120) {
          houses.add(tx, hAt(tx, tz) - 0.6, tz, cl.rot, 16, 36 * H_EXAG, 16, 1, cl.towerFrom, cl.to, medWall, medRoof);
        }
      }
    }
  }

  // --- trees: distinct Campagna forest regions that clear for Roman farms and regrow in the Middle Ages!
  const trees = new InstanceWriter();
  {
    const TS = 64;
    const N = Math.ceil(TABLE_R / TS);
    const greensHex = ["#4f7a3e", "#5b8646", "#3f6a34", "#6b924c"];
    const addTree = (x: number, z: number, from: number, to: number, seed: number) => {
      const r1 = cellNoise(seed, 1, 301),
        r2 = cellNoise(seed, 2, 301),
        r3 = cellNoise(seed, 3, 301);
      const cypress = r3 > 0.85;
      const w = cypress ? 9 + r1 * 4 : 21 + r1 * 17;
      const h = cypress ? 30 + r2 * 14 : 17 + r2 * 13;
      const col = shade(C(cypress ? "#3d6b38" : greensHex[Math.floor(r3 * 4.6) % 4]), 0.96 + r1 * 0.24);
      trees.add(x, hAt(x, z) - 1, z, r2 * 6.28, w, h, w, 0, from, to, col, col);
    };
    for (let i = -N; i <= N; i++) {
      for (let j = -N; j <= N; j++) {
        const lx = (i + (cellNoise(i, j, 31) - 0.5) * 0.9) * TS,
          lz = (j + (cellNoise(i, j, 32) - 0.5) * 0.9) * TS;
        const x = lx * 0.89 + lz * 0.45,
          z = -lx * 0.45 + lz * 0.89;
        const distR = Math.hypot(x, z);
        if (distR > TABLE_R - 95) continue;
        if (rivers.gap(x, z) < 16) continue;
        const reg = sampleCampagnaRegion(campagna, x, z, Math.max(0, (hAt(x, z) - 30) / 420), hAt(x, z) / HILL_EXAG, rivers.gap(x, z));
        const rPick = cellNoise(i, j, 33);
        const rEra = cellNoise(i, j, 37);
        const inCoreForest = reg.forest > 0.26;
        const inFarmPlain = reg.field > 0.28 && !inCoreForest;
        let to = ALWAYS;
        for (const d of districts) {
          if (d.from >= to) break;
          if (x < d.bb[0] || x > d.bb[2] || z < d.bb[1] || z > d.bb[3]) continue;
          if (pointInPolygon([x, z], d.poly)) to = d.from + cellNoise(i, j, 34) * 50;
        }
        for (const b of blockersAt(x, z, 15, false)) to = Math.min(to, b.from);
        if (to <= minYear) continue;

        if (inCoreForest) {
          // Dense enduring woodlands (Silva Maesia / Monte Mario, Aniene Woods, Lucus Deae Diae, Vatican Ridge!)
          if (rPick < 0.24 + reg.forest * 0.72) {
            addTree(x, z, -ALWAYS, to, i * 131 + j * 17);
          }
        } else if (inFarmPlain) {
          // Primeval Iron Age trees cleared for Roman farming (-650..-150), with scattered medieval regrowth after 560 CE!
          if (rPick < 0.46) {
            const clearedAt = Math.min(to, -620 + rEra * 480);
            if (clearedAt > minYear) addTree(x, z, -ALWAYS, clearedAt, i * 131 + j * 17);
            if (distR > 2600 && rPick < 0.22 && to > 900) {
              addTree(x, z, 540 + rEra * 240, Math.min(to, 1560), i * 137 + j * 29);
            }
          }
        } else if (rPick < 0.16 + reg.orchard * 0.36) {
          addTree(x, z, -ALWAYS, to, i * 131 + j * 17);
        }
      }
    }
    for (const t of greenTrees) {
      let from = t.from,
        to = t.to;
      for (const b of blockersAt(t.x, t.z, 12, false)) {
        if (b.from <= from && b.to > from) from = b.to;
        else if (b.from > from) to = Math.min(to, b.from);
      }
      if (to - from >= 8 && rivers.gap(t.x, t.z) > 10) addTree(t.x, t.z, from, to, t.seed);
    }
  }

  const flatGeo = flat.build();
  const solidGeo = solid.build();
  const houseBase = houseGeometry();
  const treeBase = treeGeometry();
  return {
    ground: groundGeo,
    flat: flatGeo,
    solid: solidGeo,
    houseBase,
    treeBase,
    houses: houses.attach(houseBase),
    trees: trees.attach(treeBase),
    atlasZones,
    toL,
    hAt,
    stats: {
      houses: houses.count,
      trees: trees.count,
      vertices: flatGeo.getAttribute("position").count + solidGeo.getAttribute("position").count,
      cellSize,
      buildMs: Math.round(performance.now() - t0),
    },
  };
}

export function createTimeMachineView(
  canvas: HTMLCanvasElement,
  plan: CityPlan,
  opts: TimeMachineViewOptions
): TimeMachineView {
  const model = buildTimeMachineModel(plan, opts);
  const { toL, hAt } = model;
  const groundGeo = model.ground,
    flatGeo = model.flat,
    solidGeo = model.solid,
    houseBase = model.houseBase,
    treeBase = model.treeBase,
    houseGeo = model.houses,
    treeGeo = model.trees;

  // --- to the GPU
  const shared = {
    uYear: { value: opts.year },
    uSpan: { value: 4 },
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(-0.46, 0.7, 0.54).normalize() },
    uSunCol: { value: new THREE.Color(1.0, 0.91, 0.76).multiplyScalar(1.0) },
    uSkyCol: { value: new THREE.Color(0.55, 0.6, 0.7).multiplyScalar(0.7) },
    uGroundCol: { value: new THREE.Color(0.55, 0.44, 0.33).multiplyScalar(0.5) },
    uFogCol: { value: new THREE.Color("#e6d7bd") },
    uFogK: { value: 1 / 30000 },
    uTableR: { value: TABLE_R },
  };
  const staticMaterial = new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: STATIC_VERT,
    fragmentShader: FRAG,
    side: THREE.DoubleSide,
  });
  const flatMaterial = new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: STATIC_VERT,
    fragmentShader: FRAG,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -6,
  });
  const houseMaterial = new THREE.ShaderMaterial({
    uniforms: { ...shared, uUniformGrow: { value: 0 } },
    vertexShader: INSTANCE_VERT,
    fragmentShader: FRAG,
    side: THREE.DoubleSide,
  });
  const treeMaterial = new THREE.ShaderMaterial({
    uniforms: { ...shared, uUniformGrow: { value: 1 } },
    vertexShader: INSTANCE_VERT,
    fragmentShader: FRAG,
  });

  const scene = new THREE.Scene();
  const meshes = [
    new THREE.Mesh(groundGeo, staticMaterial),
    new THREE.Mesh(flatGeo, flatMaterial),
    new THREE.Mesh(solidGeo, staticMaterial),
    new THREE.Mesh(houseGeo, houseMaterial),
    new THREE.Mesh(treeGeo, treeMaterial),
  ];
  for (const m of meshes) {
    m.frustumCulled = false;
    m.matrixAutoUpdate = false;
    scene.add(m);
  }

  // --- rings where things happened
  const pulses: Pulse[] = [];
  const ringGeo = new THREE.RingGeometry(0.82, 1, 64);
  ringGeo.rotateX(-Math.PI / 2);
  const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 12, 1, true);
  beamGeo.translate(0, 0.5, 0);
  for (let k = 0; k < 8; k++) {
    const group = new THREE.Group();
    const mk = () =>
      new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthTest: false, depthWrite: false, side: THREE.DoubleSide })
      );
    const rings = [mk(), mk()];
    const beam = new THREE.Mesh(
      beamGeo,
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })
    );
    for (const r of rings) {
      r.renderOrder = 10;
      group.add(r);
    }
    beam.renderOrder = 9;
    group.add(beam);
    group.visible = false;
    scene.add(group);
    pulses.push({ group, rings, beam, age: 0, live: false });
  }
  let nextPulse = 0;

  // --- camera
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  const camera = new THREE.PerspectiveCamera(32, 1, 40, 70000);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 500;
  controls.maxDistance = 17000;
  controls.minPolarAngle = 0.1;
  controls.maxPolarAngle = 1.22;
  controls.zoomSpeed = 0.9;
  controls.rotateSpeed = 0.55;
  controls.screenSpacePanning = false;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.14;
  controls.enabled = false;

  const forum = toL([41.8924, 12.4853]);
  const home = new THREE.Vector3(0, 30, 150);
  const INTRO = 1.6;
  let introT = 0;
  const startTarget = new THREE.Vector3(forum[0], hAt(forum[0], forum[1]), forum[1]);
  const sph = new THREE.Spherical();
  let homeDist = 10500;
  const placeCamera = (k: number) => {
    const e = k * k * (3 - 2 * k);
    controls.target.lerpVectors(startTarget, home, e);
    sph.set(900 + (homeDist - 900) * e, 0.98 + (0.86 - 0.98) * e, 0.62 + (0.3 - 0.62) * e);
    camera.position.setFromSpherical(sph).add(controls.target);
    camera.lookAt(controls.target);
  };
  placeCamera(0);

  let resumeAt = 0;
  let clock = 0;
  const onStart = () => {
    controls.autoRotate = false;
    resumeAt = Infinity;
  };
  const onEnd = () => {
    resumeAt = clock + 9;
  };
  const onChange = () => {
    const t = controls.target;
    const r = Math.hypot(t.x, t.z);
    if (r > 4300) {
      t.x *= 4300 / r;
      t.z *= 4300 / r;
    }
    t.y = Math.max(0, Math.min(160, t.y));
  };
  controls.addEventListener("start", onStart);
  controls.addEventListener("end", onEnd);
  controls.addEventListener("change", onChange);

  let viewW = 1,
    viewH = 1;
  const resize = (width: number, height: number) => {
    viewW = Math.max(1, Math.floor(width));
    viewH = Math.max(1, Math.floor(height));
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(viewW, viewH, false);
    // the timeline covers the foot of the picture: the city sits above the middle
    const full = viewH * 1.2;
    camera.aspect = viewW / full;
    camera.setViewOffset(viewW, full, 0, full - viewH, viewW, viewH);
    camera.updateProjectionMatrix();
    // far enough back that the whole plan fits across, however narrow the window
    homeDist = Math.min(16000, 10500 * Math.max(1, 1.48 / camera.aspect));
  };
  resize(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight);


  const tmpV = new THREE.Vector3();
  const projectLabels = (year: number): TimeMachineLabel[] => {
    if (viewW < 200 || viewH < 200) return [];
    const yr = Math.round(year);
    const cands: (TimeMachineLabel & { score: number })[] = [];
    for (const zn of model.atlasZones) {
      if (yr < zn.from || yr >= zn.to) continue;
      const ph = activePhaseAt(zn.phases, yr);
      if (!ph) continue;
      let kind: TimeMachineLabel["kind"] = "region";
      if (zn.category === "suburb_village") kind = "village";
      else if (zn.category === "nearby_city") kind = "city";
      else if (zn.category === "forest_region") kind = "forest";
      else if (zn.category === "consular_road") kind = "road";

      let wx = zn.center[0], wz = zn.center[1];
      const rad = Math.hypot(wx, wz);
      let name = ph.label
        .replace(/\s*\(.*\)$/, "")
        .replace(/\s+in the Vatican$/i, "");
      let subtitle = kind === "village" ? (ph.stage === "medieval" ? "Extramural Borgo" : ph.stage === "village" ? "Outer Hamlet" : "Suburbium")
        : kind === "forest" ? (yr < -500 ? "Primeval Forest" : "Forest")
          : kind === "road" ? "Consular Road"
            : kind === "city" ? `${Math.round(rad / 1000)} km`
              : yr < -350 ? "Pastures" : yr >= 540 ? "Agro Romano" : "Farmlands";
      // Place distant cities beyond the circular table cleanly on the table's outer rim as directional pointers!
      if (rad > TABLE_R - 180) {
        if (kind !== "city") continue;
        const rim = TABLE_R - 140;
        wx = (wx / rad) * rim;
        wz = (wz / rad) * rim;
        name = `→ ${name}`;
        subtitle = `${Math.round(rad / 1000)} km`;
      }
      const wy = hAt(wx, wz) + (kind === "city" ? 90 : kind === "village" ? 55 : 42);
      tmpV.set(wx, wy, wz).project(camera);
      if (tmpV.z < -1 || tmpV.z > 1) continue;
      const sx = (tmpV.x * 0.5 + 0.5) * viewW;
      const sy = (-tmpV.y * 0.5 + 0.5) * viewH;
      // Keep cleanly outside the top-left readout card, top-right chronicle card (including actual pill half-width!), and bottom console!
      const estHalfW = Math.min(176, 24 + Math.max(name.length, subtitle.length * 0.8) * 4.4);
      if (sx - estHalfW < 18 || sx + estHalfW > viewW - 18 || sy < 72 || sy > viewH - 235) continue;
      if (sx - estHalfW < 420 && sy < 410) continue;
      if (sx + estHalfW > viewW - 435 && sy < 410) continue;
      const baseScore = kind === "village" ? 90 : kind === "city" ? 86 : kind === "forest" ? 80 : kind === "road" ? 72 : 68;
      cands.push({ id: zn.id, kind, name, subtitle, x: sx, y: sy, score: baseScore - tmpV.z * 20 });
    }
    cands.sort((a, b) => b.score - a.score);
    const out: TimeMachineLabel[] = [];
    const quotas = { village: 0, city: 0, forest: 0, region: 0, road: 0 };
    for (const c of cands) {
      if (out.length >= 16) break;
      if (c.kind === "village" && quotas.village >= 5) continue;
      if (c.kind === "city" && quotas.city >= 4) continue;
      if (c.kind === "forest" && quotas.forest >= 3) continue;
      if (c.kind === "region" && quotas.region >= 2) continue;
      if (c.kind === "road" && quotas.road >= 3) continue;
      if (out.some((o) => Math.abs(o.x - c.x) < 142 && Math.abs(o.y - c.y) < 36)) continue;
      quotas[c.kind]++;
      out.push({ id: c.id, kind: c.kind, name: c.name, subtitle: c.subtitle, x: c.x, y: c.y });
    }
    return out;
  };

  return {
    stats: model.stats,
    setYear: (year) => {
      shared.uYear.value = year;
    },
    setSpan: (years) => {
      shared.uSpan.value = Math.max(1, years);
    },
    pulse: (at, color) => {
      const [x, z] = toL(at);
      if (Math.hypot(x, z) > TABLE_R - 60) return;
      const p = pulses[nextPulse];
      nextPulse = (nextPulse + 1) % pulses.length;
      p.group.position.set(x, hAt(x, z) + 6, z);
      p.group.visible = true;
      p.age = 0;
      p.live = true;
      for (const r of p.rings) r.material.color.set(color);
      p.beam.material.color.set(color);
    },
    projectLabels,
    resize,
    render: (dt) => {
      clock += dt;
      shared.uTime.value = clock;
      if (introT < INTRO) {
        introT = Math.min(INTRO, introT + dt);
        placeCamera(introT / INTRO);
        if (introT >= INTRO) controls.enabled = true;
      } else {
        if (!controls.autoRotate && clock > resumeAt) controls.autoRotate = true;
        controls.update(dt);
      }
      for (const p of pulses) {
        if (!p.live) continue;
        p.age += dt;
        const LIFE = 2.6;
        if (p.age >= LIFE) {
          p.live = false;
          p.group.visible = false;
          continue;
        }
        p.rings.forEach((ring, k) => {
          const t = Math.max(0, Math.min(1, (p.age - k * 0.45) / (LIFE - 0.5)));
          const s = 40 + (1 - (1 - t) * (1 - t)) * 620;
          ring.scale.set(s, 1, s);
          ring.material.opacity = t <= 0 ? 0 : (1 - t) * 0.85;
        });
        const bt = p.age / LIFE;
        p.beam.scale.set(14 * (1 - bt * 0.5), 900, 14 * (1 - bt * 0.5));
        p.beam.material.opacity = (1 - bt) * 0.5;
      }
      renderer.render(scene, camera);
    },
    dispose: () => {
      controls.removeEventListener("start", onStart);
      controls.removeEventListener("end", onEnd);
      controls.removeEventListener("change", onChange);
      controls.dispose();
      for (const g of [groundGeo, flatGeo, solidGeo, houseGeo, treeGeo, houseBase, treeBase, ringGeo, beamGeo]) g.dispose();
      for (const m of [staticMaterial, flatMaterial, houseMaterial, treeMaterial]) m.dispose();
      for (const p of pulses) {
        for (const r of p.rings) r.material.dispose();
        p.beam.material.dispose();
      }
      scene.clear();
      renderer.dispose();
    },
  };
}
