// Tools: smith, carpenter, mason, surveyor and field tools. See .agents/skills/tiny-glade-wearable-gear/references/item_modelling_guide.md.
//
// A head on a handle is posed as the gear icons pose arms: built with its haft along +Y (butt at the
// origin, head up, working ends along X, flats to Z), then leant 45 degrees in the XY plane so the head is
// up and toward +X, and stood on its lowest point. A set (the anvil on its block, the mallet and its
// chisel, the groma) sits on the table as a still life.
import * as THREE from "three";
import { BoneGeometryBuilder, type PartColorSpec } from "../romanCharacterRig";
import {
  aimY,
  clamp,
  col,
  finishGeometry,
  GearSculptor,
  ITEM_PAL,
  ITEM_REST_Y,
  LAID_X,
  leaf,
  lerp,
  MAT_BRONZE,
  MAT_EARTH,
  MAT_HAIR,
  MAT_LEATHER,
  MAT_METAL,
  MAT_ORGANIC,
  MAT_WOOD_Z,
  mulberry,
  orb,
  PAL,
  ringNoise,
  smoothstep,
  toneHex,
  turned,
  vnoise,
  type BladeSpec,
  type ItemEntry,
  type ItemSet,
  type ItemView,
  type OrbSpec,
  type PatchSpec,
  type TurnedSpec,
  type V3,
} from "./itemKit";

const TAU = Math.PI * 2;
type P2 = readonly [number, number];

// --- colours ------------------------------------------------------------------------------------------

const IRON = col("#575f68");
/** forge scale: the blue-black skin iron keeps wherever it is not ground or rubbed, a little warm where it was fired */
const SCALE = col("#2d3036");
const BRIGHT = col("#aab2ba");
/** iron by how much scale is left on it and how far it is worn bright */
const forged = (scale: number, bright: number): THREE.Color => IRON.clone().lerp(SCALE, clamp(scale, 0, 1)).lerp(BRIGHT, clamp(bright, 0, 1));
const SOIL = col("#6e533b");
const SOIL_DAMP = col("#4c3628");
/** boxwood and holm oak: the pale, dense woods mallets and saw frames are made of */
const BOXWOOD = "#c2a06a";
const HOLM = "#8f6a44";

// --- small numeric helpers ----------------------------------------------------------------------------

/** a value eased through knots [x, value], held flat outside them */
function ramp(x: number, pts: readonly P2[]): number {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (x <= pts[i][0]) return lerp(pts[i - 1][1], pts[i][1], smoothstep(pts[i - 1][0], pts[i][0], x));
  }
  return pts[pts.length - 1][1];
}
/** a triangle wave, 0..1 */
const tri = (x: number): number => 1 - Math.abs((((x % 1) + 1) % 1) * 2 - 1);
/** rings standing at chosen places along a bar instead of evenly */
function stations(xs: readonly number[]): { segs: number; x: (t: number) => number } {
  const segs = xs.length - 1;
  return { segs, x: (t) => xs[clamp(Math.round(t * segs), 0, segs)] };
}
/** a smooth line through points of the tool's XY plane, by arc length: point, tangent, left normal */
function planar(pts: readonly P2[]): (t: number) => { c: V3; tan: V3; nrm: V3 } {
  const curve = new THREE.CatmullRomCurve3(
    pts.map(([x, y]) => new THREE.Vector3(x, y, 0)),
    false,
    "centripetal"
  );
  const p = new THREE.Vector3();
  const d = new THREE.Vector3();
  return (t) => {
    const u = clamp(t, 0, 1);
    curve.getPointAt(u, p);
    curve.getTangentAt(u, d);
    return { c: [p.x, p.y, 0], tan: [d.x, d.y, 0], nrm: [-d.y, d.x, 0] };
  };
}

// --- the frame a tool is built in -----------------------------------------------------------------------

const _v = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();

/**
 * The sculptor seen from a frame of the item's own: every call takes points, directions and rotations in
 * that frame and hands them on in the item's. A tool is modelled upright and square, then leant; a chisel
 * is modelled along its own length, then propped against the mallet.
 */
class Tool {
  private readonly q = new THREE.Quaternion();
  constructor(
    readonly g: GearSculptor,
    readonly m: THREE.Matrix4,
    readonly rnd: () => number
  ) {
    this.q.setFromRotationMatrix(m);
  }
  /** a frame inside this one: a part that leans, a piece laid across another */
  at(pos: V3, rot: V3 = [0, 0, 0]): Tool {
    const local = new THREE.Matrix4().compose(new THREE.Vector3(pos[0], pos[1], pos[2]), new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2], "XYZ")), new THREE.Vector3(1, 1, 1));
    return new Tool(this.g, this.m.clone().multiply(local), this.rnd);
  }
  p(v: V3): V3 {
    _v.set(v[0], v[1], v[2]).applyMatrix4(this.m);
    return [_v.x, _v.y, _v.z];
  }
  d(v: V3): V3 {
    _v.set(v[0], v[1], v[2]).applyQuaternion(this.q);
    return [_v.x, _v.y, _v.z];
  }
  r(rot?: V3): V3 {
    _q.setFromEuler(_e.set(rot?.[0] ?? 0, rot?.[1] ?? 0, rot?.[2] ?? 0, "XYZ")).premultiply(this.q);
    _e.setFromQuaternion(_q, "XYZ");
    return [_e.x, _e.y, _e.z];
  }
  /** a tone of `hex` for the next part (seeded by the item, so both passes of a posed build agree) */
  tone(hex: string, amount = 0.035): string {
    return toneHex(hex, (this.rnd() - 0.5) * 2 * amount, (this.rnd() - 0.5) * 0.012);
  }
  private own<S extends PartColorSpec>(spec: S): S {
    return { ...spec, pos: this.p(spec.pos ?? [0, 0, 0]), rot: this.r(spec.rot) };
  }
  box(w: number, h: number, d: number, bevel: number, spec: Parameters<GearSculptor["box"]>[4]): void {
    this.g.box(w, h, d, bevel, this.own(spec));
  }
  slab(w: number, h: number, d: number, spec: PartColorSpec): void {
    this.g.slab(w, h, d, this.own(spec));
  }
  lathe(pts: readonly [number, number][], segs: number, spec: Parameters<GearSculptor["lathe"]>[2]): void {
    this.g.lathe(pts, segs, this.own(spec));
  }
  rod(a: V3, b: V3, r0: number, r1: number, spec: Parameters<GearSculptor["rod"]>[4]): void {
    this.g.rod(this.p(a), this.p(b), r0, r1, spec);
  }
  cord(pts: readonly V3[], radius: number | ((t: number) => number), spec: Parameters<GearSculptor["cord"]>[2]): void {
    this.g.cord(
      pts.map((q) => this.p(q)),
      radius,
      spec
    );
  }
  rivet(p: V3, n: V3, r: number, spec: Parameters<GearSculptor["rivet"]>[3]): void {
    this.g.rivet(this.p(p), this.d(n), r, spec);
  }
  ring(p: V3, axis: V3, R: number, r: number, spec: Parameters<GearSculptor["ring"]>[4]): void {
    this.g.ring(this.p(p), this.d(axis), R, r, spec);
  }
  blob(p: V3, radii: V3, spec: Parameters<GearSculptor["blob"]>[2]): void {
    this.g.blob(this.p(p), radii, { ...spec, rot: this.r(spec.rot) });
  }
  blade(spec: BladeSpec): void {
    this.g.blade({
      ...spec,
      frame: (t) => {
        const f = spec.frame(t);
        return { c: this.p(f.c), w: this.d(f.w), th: this.d(f.th) };
      },
    });
  }
  /** `fn`, `paint` and `crease` all work in this frame */
  patch(nu: number, nv: number, fn: (u: number, v: number, out: THREE.Vector3) => void, spec: PatchSpec): void {
    const m = this.m;
    const loc = new THREE.Vector3();
    const paint = spec.paint;
    const crease = spec.crease;
    this.g.patch(
      nu,
      nv,
      (u, v, out) => {
        fn(u, v, out);
        out.applyMatrix4(m);
      },
      {
        ...spec,
        paint: paint
          ? (u, v) => {
              fn(u, v, loc);
              return paint(u, v, loc);
            }
          : undefined,
        crease: crease
          ? (u, v) => {
              fn(u, v, loc);
              return crease(u, v, loc);
            }
          : undefined,
      }
    );
  }
  turned(profile: readonly (readonly [number, number])[], spec: TurnedSpec): void {
    turned(this.g, profile, this.own(spec));
  }
  orb(centre: V3, radii: V3, spec: OrbSpec): void {
    orb(this.g, [0, 0, 0], radii, { ...spec, pos: this.p(centre), rot: this.r(spec.rot) });
  }
  leaf(root: V3, dir: V3, face: V3, len: number, width: number, color: string, o: Parameters<typeof leaf>[7] = {}): void {
    leaf(this.g, this.p(root), this.d(dir), this.d(face), len, width, color, o);
  }
}

type Maker = (T: Tool) => void;

/**
 * Build `make` turned by `turn`, standing on its lowest point and centred. A first pass on a scrap builder
 * finds where the turned piece's foot and middle fall; the second builds it there.
 */
function posed(seed: number, make: Maker, turn: THREE.Matrix4): (g: GearSculptor) => void {
  return (g) => {
    const scrapBuilder = new BoneGeometryBuilder(ITEM_REST_Y);
    make(new Tool(new GearSculptor(scrapBuilder, 1), turn, mulberry(seed)));
    const scrap = finishGeometry(scrapBuilder, "scrap");
    const bb = scrap.boundingBox ?? new THREE.Box3();
    const place = new THREE.Matrix4().makeTranslation(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2).multiply(turn);
    scrap.dispose();
    make(new Tool(g, place, mulberry(seed)));
  };
}

const ARM_VIEW: ItemView = { yaw: 0, pitch: 0.05 };
/** A hafted tool: the haft along +Y leant 45 degrees toward +X, turned `twist` about the haft first. */
function arm(seed: number, make: Maker, twist = 0): ItemEntry {
  return { view: ARM_VIEW, build: posed(seed, make, new THREE.Matrix4().makeRotationZ(-Math.PI / 4).multiply(new THREE.Matrix4().makeRotationY(twist))) };
}
/** A set on the table. */
function still(seed: number, view: ItemView, make: Maker): ItemEntry {
  return { view, build: posed(seed, make, new THREE.Matrix4()) };
}

// --- forged bar: hard facets, rubbed arrises, capped ends ------------------------------------------------

interface BarSpec extends PartColorSpec {
  segs: number;
  /** centre line and frame at t in 0..1: point, width axis, thickness axis */
  frame: (t: number) => { c: V3; w: V3; th: V3 };
  hw: (t: number) => number;
  ht: (t: number) => number;
  /** share of the smaller half-dimension cut off each corner (0.28) */
  chamfer?: number | ((t: number) => number);
  /** facet 0 is the +w face, 2 the +th face, 4 the -w face, 6 the -th face, odd ones the chamfers; -1 an end */
  paint?: (t: number, facet: number) => THREE.Color | null;
  /** polish added to a facet: a struck face, a ground point, a hand's rub */
  polish?: (t: number, facet: number) => number;
  /** how bright the arrises are rubbed (0.7) */
  arris?: number | ((t: number) => number);
  /** scale and oxide along the length (negative) */
  oxide?: (t: number) => number;
  caps?: readonly [boolean, boolean];
  /** how far an end cap swells, as a share of the smaller half-dimension (0.12) */
  crown?: number;
}

/**
 * A bar as a smith leaves it: eight-sided (four faces, four hammered chamfers), each facet flat, its
 * arrises rubbed bright, tapering and bending as the frame says, with closed ends.
 */
function bar(T: Tool, o: BarSpec): void {
  const rings = o.segs + 1;
  const P: THREE.Vector3[][] = [];
  const C: THREE.Vector3[] = [];
  const W = new THREE.Vector3();
  const H = new THREE.Vector3();
  for (let r = 0; r < rings; r++) {
    const t = r / o.segs;
    const f = o.frame(t);
    const hw = Math.max(2e-4, o.hw(t));
    const ht = Math.max(2e-4, o.ht(t));
    const ch = clamp(typeof o.chamfer === "function" ? o.chamfer(t) : o.chamfer ?? 0.28, 0.02, 0.95) * Math.min(hw, ht);
    const c = new THREE.Vector3(...T.p(f.c));
    W.set(...T.d(f.w)).normalize();
    H.set(...T.d(f.th)).normalize();
    const at = (a: number, b: number): THREE.Vector3 => c.clone().addScaledVector(W, a).addScaledVector(H, b);
    P.push([at(hw, -(ht - ch)), at(hw, ht - ch), at(hw - ch, ht), at(-(hw - ch), ht), at(-hw, ht - ch), at(-hw, -(ht - ch)), at(-(hw - ch), -ht), at(hw - ch, -ht)]);
    C.push(c);
  }
  // the section is wound for a frame whose w x th points along the bar; the other hand turns the faces over
  const mid = Math.floor(o.segs / 2);
  const fm = o.frame(mid / o.segs);
  W.set(...T.d(fm.w));
  H.set(...T.d(fm.th));
  const hand = new THREE.Vector3().crossVectors(W, H).dot(new THREE.Vector3().subVectors(C[Math.min(rings - 1, mid + 1)], C[Math.max(0, mid - 1)])) >= 0 ? 1 : -1;

  const pos: number[] = [];
  const nor: number[] = [];
  const bev: number[] = [];
  const crease: number[] = [];
  const tint: number[] = [];
  const idx: number[] = [];
  const base = col(o.color);
  const e = new THREE.Vector3();
  const along = new THREE.Vector3();
  const n = new THREE.Vector3();
  const arrisAt = (t: number): number => (typeof o.arris === "function" ? o.arris(t) : o.arris ?? 0.7);
  for (let r = 0; r < rings; r++) {
    const t = r / o.segs;
    const r0 = Math.max(0, r - 1);
    const r1 = Math.min(rings - 1, r + 1);
    const ox = o.oxide ? o.oxide(t) : 0;
    for (let k = 0; k < 8; k++) {
      const k1 = (k + 1) % 8;
      e.subVectors(P[r][k1], P[r][k]);
      along.copy(P[r1][k]).add(P[r1][k1]).sub(P[r0][k]).sub(P[r0][k1]);
      n.crossVectors(e, along).multiplyScalar(hand);
      if (n.lengthSq() < 1e-22) n.subVectors(P[r][k], C[r]);
      if (n.lengthSq() < 1e-22) n.set(0, 1, 0);
      n.normalize();
      const c = (o.paint ? o.paint(t, k) : null) ?? base;
      const b = (k % 2 === 1 ? arrisAt(t) : 0.12) + (o.polish ? o.polish(t, k) : 0);
      for (const q of [P[r][k], P[r][k1]]) {
        pos.push(q.x, q.y, q.z);
        nor.push(n.x, n.y, n.z);
        bev.push(b);
        crease.push(ox);
        tint.push(c.r, c.g, c.b);
      }
    }
  }
  for (let r = 0; r < rings - 1; r++) {
    for (let k = 0; k < 8; k++) {
      const a0 = (r * 8 + k) * 2;
      const b0 = a0 + 1;
      const d0 = ((r + 1) * 8 + k) * 2;
      const c0 = d0 + 1;
      if (hand > 0) idx.push(a0, b0, c0, a0, c0, d0);
      else idx.push(a0, c0, b0, a0, d0, c0);
    }
  }
  const caps = o.caps ?? [true, true];
  for (const end of [0, 1] as const) {
    if (!caps[end]) continue;
    const r = end === 0 ? 0 : rings - 1;
    const out = end === 0 ? -1 : 1;
    along
      .subVectors(C[end === 0 ? 1 : rings - 1], C[end === 0 ? 0 : rings - 2])
      .normalize()
      .multiplyScalar(out);
    const swell = (o.crown ?? 0.12) * Math.min(o.hw(end), o.ht(end));
    const c = (o.paint ? o.paint(end, -1) : null) ?? base;
    const polish = o.polish ? o.polish(end, -1) : 0;
    const ox = o.oxide ? o.oxide(end) : 0;
    const start = pos.length / 3;
    pos.push(C[r].x + along.x * swell, C[r].y + along.y * swell, C[r].z + along.z * swell);
    nor.push(along.x, along.y, along.z);
    bev.push(0.2 + polish);
    crease.push(ox);
    tint.push(c.r, c.g, c.b);
    for (let k = 0; k < 8; k++) {
      const q = P[r][k];
      n.subVectors(q, C[r]).normalize().multiplyScalar(0.55).addScaledVector(along, 0.85).normalize();
      pos.push(q.x, q.y, q.z);
      nor.push(n.x, n.y, n.z);
      bev.push(0.6 + polish);
      crease.push(ox);
      tint.push(c.r, c.g, c.b);
    }
    const forward = (end === 1) === hand > 0;
    for (let k = 0; k < 8; k++) {
      const a0 = start + 1 + k;
      const b0 = start + 1 + ((k + 1) % 8);
      if (forward) idx.push(start, a0, b0);
      else idx.push(start, b0, a0);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute("aBevelMask", new THREE.Float32BufferAttribute(bev, 1));
  geo.setAttribute("aCrease", new THREE.Float32BufferAttribute(crease, 1));
  geo.setAttribute("aTint", new THREE.Float32BufferAttribute(tint, 3));
  geo.setIndex(idx);
  T.g.b.addGeometry(geo, { materialType: MAT_METAL, plumMask: 0.1, brushStrength: 0.6, ...o, pos: undefined, rot: undefined, scale: undefined }, true);
}

// --- forged plate: a blade or a board with its own outline and section -----------------------------------

interface PlateSpec extends PartColorSpec {
  /** rows along the plate */
  nv: number;
  /** where the columns stand across each face, 0 (the lo edge) to 1 (the hi edge): crowd them where a bevel is ground */
  cols: readonly number[];
  frame: (t: number) => { c: V3; w: V3; th: V3 };
  /** the two edges at t, as distances along w from the centre line */
  lo: (t: number) => number;
  hi: (t: number) => number;
  /** half the thickness at t and s */
  thick: (t: number, s: number) => number;
  /** side is +1 on the +th face, -1 on the other */
  paint?: (t: number, s: number, side: number) => THREE.Color | null;
  crease?: (t: number, s: number, side: number) => number;
  bevel?: (t: number, s: number, side: number) => number;
  caps?: readonly [boolean, boolean];
}

/** A closed plate swept along a line: both faces, both edges and (unless told not to) both ends. */
function plate(T: Tool, o: PlateSpec): void {
  const n = o.cols.length;
  const N = n * 2;
  const caps = o.caps ?? [true, true];
  const rows = o.nv + (caps[0] ? 1 : 0) + (caps[1] ? 1 : 0);
  const cell = (u: number, v: number): { t: number; s: number; side: number; k: number } => {
    const i = Math.round(u * N) % N;
    const j = Math.round(v * rows);
    const shut = (caps[0] && j === 0) || (caps[1] && j === rows);
    return { t: clamp((j - (caps[0] ? 1 : 0)) / o.nv, 0, 1), s: i < n ? o.cols[i] : o.cols[N - 1 - i], side: i < n ? 1 : -1, k: shut ? 0.03 : 1 };
  };
  const fa = o.frame(0.5);
  const fb = o.frame(0.52);
  const flip = new THREE.Vector3(...fa.w).cross(new THREE.Vector3(...fa.th)).dot(new THREE.Vector3(fb.c[0] - fa.c[0], fb.c[1] - fa.c[1], fb.c[2] - fa.c[2])) > 0;
  const paint = o.paint;
  const crease = o.crease;
  const bevel = o.bevel;
  T.patch(
    N,
    rows,
    (u, v, out) => {
      const q = cell(u, v);
      const f = o.frame(q.t);
      const lo = o.lo(q.t);
      const hi = o.hi(q.t);
      const mid = (lo + hi) / 2;
      const x = mid + (lerp(lo, hi, q.s) - mid) * q.k;
      const z = q.side * Math.max(1e-4, o.thick(q.t, q.s)) * q.k;
      out.set(f.c[0] + f.w[0] * x + f.th[0] * z, f.c[1] + f.w[1] * x + f.th[1] * z, f.c[2] + f.w[2] * x + f.th[2] * z);
    },
    {
      materialType: MAT_METAL,
      plumMask: 0.1,
      brushStrength: 0.6,
      ...o,
      closeU: true,
      flip,
      paint: paint
        ? (u, v) => {
            const q = cell(u, v);
            return paint(q.t, q.s, q.side);
          }
        : undefined,
      crease: crease
        ? (u, v) => {
            const q = cell(u, v);
            return crease(q.t, q.s, q.side);
          }
        : undefined,
      bevel: (u, v) => {
        const q = cell(u, v);
        return bevel ? bevel(q.t, q.s, q.side) : 0.14;
      },
    }
  );
}

// --- hafts ----------------------------------------------------------------------------------------------

interface HaftSpec extends PartColorSpec {
  /** centre line through these points of the tool's XY plane, butt first */
  pts: readonly P2[];
  rows: number;
  sides?: number;
  /** radii at t: across (in the plane) and deep (along Z); bring them to nothing at an end to close it */
  r: (t: number) => readonly [number, number];
  /** a is the angle round the haft */
  paint: (t: number, a: number) => THREE.Color;
  crease?: (t: number, a: number) => number;
  bevel?: (t: number, a: number) => number;
  seed?: number;
}

/** A helve shaved by hand: never a ruled cylinder, oval in the hand, its grain painted along it. */
function haft(T: Tool, o: HaftSpec): void {
  const path = planar(o.pts);
  const sides = o.sides ?? 12;
  const seed = o.seed ?? 1;
  const paint = o.paint;
  const crease = o.crease;
  const bevel = o.bevel;
  T.patch(
    sides,
    o.rows,
    (u, v, out) => {
      const f = path(v);
      const a = u * TAU;
      const [rx, rz] = o.r(v);
      const wob = 1 + 0.035 * (ringNoise(a, 2, v * 9, seed) - 0.5);
      const x = Math.cos(a) * Math.max(1e-4, rx) * wob;
      out.set(f.c[0] + f.nrm[0] * x, f.c[1] + f.nrm[1] * x, Math.sin(a) * Math.max(1e-4, rz) * wob);
    },
    {
      materialType: MAT_WOOD_Z,
      plumMask: 0.15,
      ...o,
      closeU: true,
      paint: (u, v) => paint(v, u * TAU),
      crease: crease ? (u, v) => crease(v, u * TAU) : undefined,
      bevel: (u, v) => (bevel ? bevel(v, u * TAU) : 0.14),
    }
  );
}

/**
 * Paint for a helve: long streaks of grain, the wood darkened and polished where the hand takes it, and
 * stained black where it stands in iron.
 */
function grain(base: string, o: { seed?: number; grip?: readonly [number, number]; stain?: readonly number[]; dirt?: number } = {}): (t: number, a: number) => THREE.Color {
  const B = col(base);
  const D = col(toneHex(base, -0.09, -0.008));
  const L = col(toneHex(base, 0.075, 0.004));
  const HAND = col(toneHex(base, -0.17, -0.014, 0.05));
  const STAIN = col("#392f2b");
  const seed = o.seed ?? 1;
  return (t, a) => {
    const c = B.clone()
      .lerp(D, ringNoise(a, 2.6, t * 2.4, seed) * 0.8)
      .lerp(L, smoothstep(0.5, 0.9, ringNoise(a, 4.4, t * 3.1, seed + 5)) * 0.6)
      // fine pores and a long figure that wanders down the helve
      .lerp(D, smoothstep(0.62, 0.9, ringNoise(a, 15, t * 1.3, seed + 17)) * 0.55);
    if (o.grip) c.lerp(HAND, smoothstep(o.grip[0] - 0.04, o.grip[0] + 0.04, t) * (1 - smoothstep(o.grip[1] - 0.07, o.grip[1] + 0.07, t)) * (0.5 + 0.35 * ringNoise(a, 3, t * 7, seed + 9)));
    for (const s of o.stain ?? []) c.lerp(STAIN, Math.exp(-Math.pow((t - s) / 0.03, 2)) * 0.6);
    if (o.dirt) c.lerp(SOIL_DAMP, o.dirt * smoothstep(0.45, 0.85, ringNoise(a, 3, t * 11, seed + 13)));
    return c;
  };
}

/** Paint for a squared timber (a saw's cheek, a scale): each face its own tone, streaked along its length. */
function timber(base: string, seed: number): (t: number, facet: number) => THREE.Color {
  const B = col(base);
  const D = col(toneHex(base, -0.1, -0.008));
  const L = col(toneHex(base, 0.07, 0.004));
  return (t, k) => B.clone().lerp(D, vnoise(t * 5 + k * 3.7, k * 1.9, seed) * 0.7).lerp(L, smoothstep(0.55, 0.9, vnoise(t * 9 + k * 5.3, k * 2.3 + 4, seed + 3)) * 0.55);
}

/** The end of a helve standing proud of its eye, spread by an iron wedge driven across it. */
function wedgedEnd(T: Tool, y: number, rx: number, rz: number, wood: string): void {
  T.lathe(
    [
      [rx * 0.96, 0],
      [rx * 1.06, 0.004],
      [rx * 1.02, 0.014],
      [rx * 0.7, 0.019],
      [0, 0.02],
    ],
    10,
    { color: toneHex(wood, 0.05), topColor: toneHex(wood, 0.1), materialType: MAT_WOOD_Z, pos: [0, y, 0], scale: [1, 1, rz / rx], plumMask: 0.12, bevelBoost: 1.2 }
  );
  T.box(rx * 0.5, 0.008, rz * 1.9, 0.0018, { color: PAL.ironDark, topColor: PAL.iron, materialType: MAT_METAL, pos: [0, y + 0.0185, 0], plumMask: 0.1, bevelBoost: 1.4 });
}

/** A hide thong whipped round a haft from y0 to y1, turn by turn. */
function whipping(T: Tool, y0: number, y1: number, r: number, color: string, deep = 1): void {
  const turns = Math.max(3, Math.round((y1 - y0) / 0.013));
  const gp: [number, number][] = [[r, y0]];
  for (let i = 0; i < turns; i++) {
    const y = lerp(y0, y1, (i + 0.5) / turns);
    const h = (y1 - y0) / turns / 2;
    gp.push([r + 0.0012, y - h * 0.85], [r + 0.0046, y], [r + 0.0012, y + h * 0.85]);
  }
  gp.push([r, y1]);
  T.lathe(gp, 10, { color, topColor: toneHex(color, 0.06), bottomColor: toneHex(color, -0.07), materialType: MAT_LEATHER, scale: [1, 1, deep], bevelBoost: 1.2, plumMask: 0.15 });
}

export const FORGE: ItemSet = {
  // The smith's cross-peen hammer: a forged head with a square struck face and a wedge peen, on a short
  // ash helve wedged in the eye, a thong through the butt to hang it by the hearth.
  smithing_hammer: arm(11, (T) => {
    const L = 0.6;
    const HY = 0.535;
    haft(T, {
      color: PAL.ash,
      pts: [
        [0, 0],
        [0, L],
      ],
      rows: 36,
      sides: 12,
      seed: 3,
      r: (t) => {
        const r = ramp(t * L, [
          [0, 0.004],
          [0.008, 0.021],
          [0.035, 0.0305],
          [0.08, 0.0285],
          [0.17, 0.0245],
          [0.32, 0.0235],
          [0.45, 0.0215],
          [0.5, 0.0225],
          [0.594, 0.0235],
          [0.6, 0.004],
        ]);
        return [r, r * 0.8];
      },
      paint: grain(PAL.ash, { seed: 3, grip: [0.08, 0.6], stain: [0.8, 0.985] }),
      bevel: (t) => 0.14 + 0.5 * (1 - smoothstep(0.02, 0.07, t)),
    });
    const X0 = -0.158;
    const X1 = 0.168;
    const st = stations([X0, -0.152, -0.138, -0.11, -0.07, -0.035, 0, 0.035, 0.065, 0.095, 0.125, 0.15, 0.163, X1]);
    const eye = (x: number): number => Math.exp(-Math.pow(x / 0.065, 2));
    const face = (x: number): number => 1 - smoothstep(-0.152, -0.118, x);
    const peen = (x: number): number => smoothstep(0.11, 0.165, x);
    bar(T, {
      color: PAL.iron,
      segs: st.segs,
      frame: (t) => ({ c: [st.x(t), HY, 0], w: [0, 1, 0], th: [0, 0, 1] }),
      // the struck face has mushroomed a little; the cheeks swell round the eye; the peen is drawn to a blunt wedge
      hw: (t) =>
        ramp(st.x(t), [
          [X0, 0.047],
          [-0.152, 0.051],
          [-0.138, 0.048],
          [-0.1, 0.042],
          [-0.03, 0.047],
          [0.03, 0.046],
          [0.07, 0.036],
          [0.15, 0.011],
          [X1, 0.0065],
        ]),
      ht: (t) =>
        ramp(st.x(t), [
          [X0, 0.044],
          [-0.152, 0.048],
          [-0.138, 0.045],
          [-0.1, 0.04],
          [0, 0.045],
          [0.07, 0.039],
          [X1, 0.035],
        ]),
      chamfer: (t) => lerp(0.22, 0.34, eye(st.x(t))),
      paint: (t, k) => {
        const x = st.x(t);
        return forged(0.5 + 0.45 * eye(x) - 0.4 * face(x) + (k === 4 ? 0.15 : 0), 0.85 * face(x) + 0.6 * peen(x) + (k === 0 ? 0.06 : 0));
      },
      polish: (t) => 0.5 * face(st.x(t)) + 0.4 * peen(st.x(t)),
      arris: (t) => lerp(0.75, 0.45, eye(st.x(t))),
      oxide: (t) => -0.5 * eye(st.x(t)),
      crown: 0.16,
    });
    wedgedEnd(T, HY + 0.044, 0.0235, 0.019, PAL.ash);
    // the smith's mark punched in the cheek
    for (const sz of [-1, 1] as const) {
      T.slab(0.02, 0.011, 0.0016, { color: "#2c2f34", materialType: MAT_METAL, pos: [0.042, HY + 0.008, sz * 0.0436], plumMask: 0.1 });
    }
    // a rawhide thong whipped round the butt and tied off, its tail left short
    whipping(T, 0.03, 0.075, 0.0285, PAL.rawhide, 0.82);
    T.cord(
      [
        [0.026, 0.074, 0.016],
        [0.034, 0.062, 0.02],
        [0.036, 0.046, 0.016],
        [0.034, 0.036, 0.012],
      ],
      0.0036,
      { color: PAL.rawhide, bottomColor: PAL.leather, materialType: MAT_LEATHER, segs: 10, sides: 5, plumMask: 0.2 }
    );
  }),

  // Tongs with a bar of hot iron in the bits: two forged levers halved over one another at the rivet,
  // long reins knobbed at the ends, and the link that is slid down them to lock the grip.
  forging_tongs: arm(12, (T) => {
    const PY = 0.43;
    for (const s of [-1, 1] as const) {
      const path = planar([
        [-s * 0.085, 0.012],
        [-s * 0.071, 0.12],
        [-s * 0.046, 0.27],
        [-s * 0.016, 0.385],
        [s * 0.012, 0.458],
        [s * 0.047, 0.5],
        [s * 0.053, 0.545],
        [s * 0.036, 0.585],
        [s * 0.0275, 0.615],
        [s * 0.0275, 0.66],
      ]);
      const yAt = (t: number): number => path(t).c[1];
      const boss = (y: number): number => Math.exp(-Math.pow((y - PY) / 0.042, 2));
      bar(T, {
        color: PAL.iron,
        segs: 40,
        frame: (t) => {
          const f = path(t);
          return { c: [f.c[0], f.c[1], s * 0.0074 * boss(f.c[1])], w: f.nrm, th: [0, 0, 1] };
        },
        hw: (t) =>
          ramp(yAt(t), [
            [0.012, 0.0085],
            [0.1, 0.0098],
            [0.34, 0.0125],
            [0.4, 0.02],
            [PY, 0.0245],
            [0.47, 0.02],
            [0.52, 0.0145],
            [0.6, 0.0125],
            [0.66, 0.0115],
          ]),
        ht: (t) =>
          ramp(yAt(t), [
            [0.012, 0.0085],
            [0.3, 0.0115],
            [0.39, 0.008],
            [PY, 0.0072],
            [0.475, 0.0085],
            [0.55, 0.0135],
            [0.66, 0.0165],
          ]),
        chamfer: (t) => lerp(0.36, 0.2, boss(yAt(t))),
        // scale black from the fire toward the bits, the reins rubbed grey by the hands
        paint: (t) => {
          const y = yAt(t);
          return forged(0.25 + 0.6 * smoothstep(0.3, 0.56, y), 0.3 * (1 - smoothstep(0.05, 0.3, y)) + 0.25 * smoothstep(0.62, 0.66, y));
        },
        polish: (t) => 0.25 * (1 - smoothstep(0.05, 0.3, yAt(t))),
        arris: (t) => lerp(0.75, 0.5, smoothstep(0.3, 0.56, yAt(t))),
        oxide: (t) => -0.4 * boss(yAt(t)) - 0.25 * smoothstep(0.5, 0.6, yAt(t)),
      });
      // the rein drawn out and knobbed so the link cannot slip off
      T.blob([-s * 0.0862, 0.006, 0], [0.0135, 0.0155, 0.0135], { color: T.tone(PAL.iron, 0.03), topColor: PAL.ironBright, materialType: MAT_METAL, segs: 8, plumMask: 0.1, bevelBoost: 1.6 });
    }
    T.rivet([0, PY, 0.0142], [0, 0, 1], 0.0175, { color: PAL.iron, topColor: PAL.ironBright, materialType: MAT_METAL, height: 0.0095, plumMask: 0.1, bevelBoost: 1.7 });
    T.rivet([0, PY, -0.0142], [0, 0, -1], 0.014, { color: PAL.ironDark, materialType: MAT_METAL, height: 0.006, plumMask: 0.1 });
    // the link, slid down the reins till it bites
    const link: V3[] = [];
    for (let i = 0; i <= 18; i++) {
      const a = (i / 18) * TAU + 0.3;
      link.push([Math.cos(a) * 0.094, 0.088 + Math.cos(a) * 0.014 + Math.sin(a) * 0.004, Math.sin(a) * 0.024]);
    }
    T.cord(link, 0.0058, { color: T.tone(PAL.ironDark, 0.03), topColor: PAL.iron, materialType: MAT_METAL, segs: 40, sides: 6, plumMask: 0.1, bevelBoost: 1.8 });
    // the work: a bar at welding heat where it left the fire, already greying where the bits chill it
    const HEAT = [col("#4a4648"), col("#7c3a30"), col("#b8562e"), col("#d99a4c"), col("#ecd08c")];
    bar(T, {
      color: "#b8562e",
      segs: 12,
      frame: (t) => ({ c: [0, lerp(0.598, 0.712, t), 0], w: [1, 0, 0], th: [0, 0, 1] }),
      hw: () => 0.0152,
      ht: () => 0.0152,
      chamfer: 0.14,
      paint: (t) => {
        const f = clamp(t * 1.15, 0, 0.999) * (HEAT.length - 1);
        const i = Math.floor(f);
        return HEAT[i].clone().lerp(HEAT[i + 1], f - i);
      },
      arris: 0.2,
      polish: (t) => 0.2 * t,
      brushStrength: 0.3,
      crown: 0.1,
    });
  }),

  // A small horned anvil on its oak block: a steeled face worn bright with a hammer mark or two, a round
  // horn, a square heel with its hardy hole, the foot spiked down, the block hooped so it cannot split.
  anvil_portable: still(13, { yaw: -0.5, pitch: 0.3 }, (T) => {
    const BH = 0.2; // the block's height
    const OAK = col(PAL.oak);
    const OAK_D = col(PAL.oakDark);
    const OAK_L = col(PAL.ash);
    const splitAt = 0.55;
    const near = (th: number, a: number): number => Math.abs(Math.atan2(Math.sin(th - a), Math.cos(th - a)));
    T.turned(
      [
        [0.132, 0],
        [0.15, 0.01],
        [0.151, 0.06],
        [0.146, 0.14],
        [0.142, BH - 0.008],
        [0.134, BH],
      ],
      {
        color: PAL.oak,
        materialType: MAT_ORGANIC,
        segs: 54,
        rows: 16,
        wobble: 0.02,
        plumMask: 0.3,
        // hewn round with an axe: long flats, and a shake opened down from the top
        relief: (v, th) => -0.0045 * Math.pow(Math.abs(Math.sin(th * 5.5 + 0.4)), 0.6) - 0.009 * Math.exp(-Math.pow(near(th, splitAt) / 0.035, 2)) * smoothstep(0.3, 0.75, v),
        paint: (v, th, y) => {
          const c = OAK.clone()
            .lerp(OAK_D, ringNoise(th, 6, y * 3, 3) * 0.7 + 0.3 * (1 - smoothstep(0, 0.06, y)))
            .lerp(OAK_L, smoothstep(0.55, 0.9, ringNoise(th, 11, y * 4, 8)) * 0.35)
            // long checks and dark growth streaks down the hewn flats, bruised pale where the hoop rubs
            .lerp(OAK_D, smoothstep(0.62, 0.9, ringNoise(th, 17, y * 0.9, 12)) * 0.7)
            .lerp(col("#3a2c20"), smoothstep(0.8, 0.95, ringNoise(th, 23, y * 1.5, 14)) * 0.5);
          return c.lerp(col("#2a211b"), Math.exp(-Math.pow(near(th, splitAt) / 0.022, 2)) * smoothstep(0.3, 0.7, v) * 0.85);
        },
        crease: (v, th) => -0.6 * Math.exp(-Math.pow(near(th, splitAt) / 0.03, 2)) * smoothstep(0.3, 0.7, v),
      }
    );
    // the sawn top: growth rings, checks running out from the heart
    T.turned(
      [
        [0, BH + 0.002],
        [0.05, BH + 0.002],
        [0.1, BH + 0.0015],
        [0.134, BH],
      ],
      {
        color: PAL.ash,
        materialType: MAT_EARTH,
        segs: 54,
        rows: 14,
        smooth: false,
        wobble: 0.02,
        plumMask: 0.2,
        paint: (_v, th, _y, r) => {
          const rings = 0.5 + 0.5 * Math.sin(r * 300 + ringNoise(th, 2, 0, 5) * 5);
          const c = OAK_L.clone().lerp(OAK, 0.25 + 0.5 * rings);
          const check = Math.max(Math.exp(-Math.pow(near(th, splitAt) / 0.03, 2)), 0.7 * Math.exp(-Math.pow(near(th, 2.6) / 0.025, 2)) * smoothstep(0.05, 0.1, r), 0.6 * Math.exp(-Math.pow(near(th, 4.4) / 0.022, 2)) * smoothstep(0.07, 0.12, r));
          return c.lerp(col("#2a211b"), check * 0.85).lerp(OAK_D, smoothstep(0.1, 0.134, r) * 0.35);
        },
      }
    );
    // an iron hoop shrunk on, its lap riveted
    const hoopR = 0.1455;
    T.turned(
      [
        [hoopR, 0.148],
        [hoopR + 0.0058, 0.151],
        [hoopR + 0.0052, 0.176],
        [hoopR - 0.0008, 0.179],
      ],
      {
        color: PAL.ironDark,
        materialType: MAT_METAL,
        segs: 54,
        rows: 4,
        smooth: false,
        wobble: 0.02,
        plumMask: 0.15,
        paint: (_v, th, y) => forged(0.45 + 0.4 * ringNoise(th, 5, y * 20, 2), 0.12 * ringNoise(th, 9, 0, 6)),
        crease: (v) => (v < 0.2 ? -0.5 : 0),
      }
    );
    for (const a of [1.5, 1.72]) T.rivet([Math.sin(a) * (hoopR + 0.005), 0.1635, Math.cos(a) * (hoopR + 0.005)], [Math.sin(a), 0, Math.cos(a)], 0.0075, { color: PAL.iron, topColor: PAL.ironBright, materialType: MAT_METAL, plumMask: 0.1 });
    T.box(0.012, 0.03, 0.05, 0.003, { color: PAL.ironDark, topColor: PAL.iron, materialType: MAT_METAL, pos: [Math.sin(1.61) * (hoopR + 0.006), 0.1635, Math.cos(1.61) * (hoopR + 0.006)], rot: [0, 1.61 - Math.PI / 2, 0], plumMask: 0.1, bevelBoost: 1.3 });

    // foot and waist, forged in one
    const fy = stations([0, 0.005, 0.024, 0.044, 0.062, 0.084, 0.1, 0.11]);
    bar(T, {
      color: PAL.iron,
      segs: fy.segs,
      frame: (t) => ({ c: [0, BH + fy.x(t), 0], w: [1, 0, 0], th: [0, 0, 1] }),
      hw: (t) =>
        ramp(fy.x(t), [
          [0, 0.09],
          [0.005, 0.094],
          [0.024, 0.091],
          [0.044, 0.06],
          [0.07, 0.05],
          [0.1, 0.062],
          [0.11, 0.08],
        ]),
      ht: (t) =>
        ramp(fy.x(t), [
          [0, 0.059],
          [0.005, 0.063],
          [0.024, 0.06],
          [0.044, 0.043],
          [0.07, 0.038],
          [0.11, 0.047],
        ]),
      chamfer: 0.2,
      paint: (t, k) => forged(0.55 + 0.25 * vnoise(t * 6, k * 2.1, 4), 0.04),
      arris: 0.5,
      oxide: (t) => -0.45 * Math.exp(-Math.pow((fy.x(t) - 0.055) / 0.03, 2)),
      caps: [true, false],
    });
    // table, heel and horn
    const TOP = BH + 0.19;
    const tx = stations([-0.192, -0.187, -0.103, -0.09, -0.02, 0.05, 0.086, 0.095, 0.125, 0.16, 0.195, 0.222, 0.238]);
    const horn = (x: number): number => smoothstep(0.086, 0.095, x);
    const half = (x: number): number =>
      ramp(x, [
        [-0.103, 0.0225],
        [-0.09, 0.043],
        [0.086, 0.043],
        [0.095, 0.036],
        [0.16, 0.024],
        [0.222, 0.009],
        [0.238, 0.0035],
      ]);
    bar(T, {
      color: PAL.iron,
      segs: tx.segs,
      frame: (t) => {
        const x = tx.x(t);
        // the horn's top is a step below the face and lifts a little toward its point
        return { c: [x, TOP - half(x) - horn(x) * (0.008 - 0.01 * smoothstep(0.1, 0.238, x)), 0], w: [0, 1, 0], th: [0, 0, 1] };
      },
      hw: (t) => half(tx.x(t)),
      ht: (t) =>
        ramp(tx.x(t), [
          [-0.192, 0.044],
          [-0.103, 0.046],
          [-0.09, 0.051],
          [0.086, 0.051],
          [0.095, 0.037],
          [0.16, 0.024],
          [0.222, 0.009],
          [0.238, 0.0035],
        ]),
      chamfer: (t) => lerp(0.1, 0.42, horn(tx.x(t))),
      // the steeled face and the top of the horn are worn bright; the flanks keep their scale
      paint: (t, k) => {
        const x = tx.x(t);
        const top = k === 0 ? 1 : k === 1 || k === 7 ? 0.6 : 0;
        return forged(0.55 + 0.25 * vnoise(x * 30, k * 1.7, 9) - 0.6 * top, top * lerp(0.75, 0.5, horn(x)) + 0.15 * horn(x));
      },
      polish: (t, k) => (k === 0 ? 0.45 : k === 1 || k === 7 ? 0.25 : k === -1 ? 0.1 : 0),
      arris: 0.6,
      oxide: (t) => -0.2 * (1 - horn(tx.x(t))),
      crown: 0.05,
    });
    // hardy hole in the heel
    T.slab(0.024, 0.003, 0.024, { color: "#211f20", materialType: MAT_METAL, pos: [-0.145, TOP + 0.0006, 0.004], plumMask: 0.1 });
    // hammer marks on the face: where the blows fall, the steel is brightest
    for (const [x, z, r, a] of [
      [0.012, 0.012, 0.016, 0.4],
      [-0.038, -0.014, 0.012, -0.3],
      [0.05, -0.02, 0.009, 0.9],
    ] as const) {
      T.lathe(
        [
          [0, 0],
          [r, 0],
          [r * 0.8, 0.0012],
          [0, 0.0014],
        ],
        9,
        { color: PAL.steelBright, topColor: "#d6dce0", materialType: MAT_METAL, pos: [x, TOP - 0.0002, z], rot: [0, a, 0], scale: [1.35, 1, 0.8], plumMask: 0.05, bevelBoost: 2.2, brushStrength: 0.3 }
      );
    }
    // spikes through the foot into the block
    for (const sx of [-1, 1] as const) {
      for (const sz of [-1, 1] as const) {
        T.rivet([sx * 0.076, BH + 0.0345, sz * 0.036], [sx * 0.55, 0.83, 0], 0.011, { color: PAL.ironDark, topColor: PAL.ironBright, materialType: MAT_METAL, height: 0.009, plumMask: 0.1, bevelBoost: 1.6 });
      }
    }
    // scale shed from the work, lying on the block
    for (const [x, z, a] of [
      [-0.1, 0.07, 0.3],
      [0.03, 0.1, 1.1],
      [0.09, 0.075, 2.0],
      [-0.05, 0.105, 0.7],
    ] as const) {
      T.slab(0.016, 0.0025, 0.011, { color: T.tone("#33363b", 0.03), materialType: MAT_METAL, pos: [x, BH + 0.0032, z], rot: [0, a, 0], plumMask: 0.1 });
    }
  }),

  // The carpenter's ascia: a broad blade set across the helve and curved back toward the hand, a hammer
  // poll behind it, on a short helve shaved to a fawn's foot.
  carpenter_adze: arm(
    14,
    (T) => {
      const L = 0.53;
      const EY = 0.478;
      haft(T, {
        color: PAL.oak,
        pts: [
          [0.04, 0],
          [0.022, 0.13],
          [0.005, 0.3],
          [0, 0.44],
          [0, L],
        ],
        rows: 34,
        sides: 12,
        seed: 6,
        r: (t) => {
          const r = ramp(t, [
            [0, 0.004],
            [0.015, 0.022],
            [0.07, 0.029],
            [0.16, 0.025],
            [0.5, 0.0225],
            [0.8, 0.021],
            [0.9, 0.0225],
            [0.99, 0.0225],
            [1, 0.004],
          ]);
          return [r, r * 0.82];
        },
        paint: grain(HOLM, { seed: 6, grip: [0.06, 0.62], stain: [0.83, 0.98] }),
        bevel: (t) => 0.14 + 0.5 * (1 - smoothstep(0.02, 0.08, t)),
      });
      // the eye: a forged collar round the helve
      const ey = stations([EY - 0.04, EY - 0.036, EY - 0.02, EY + 0.02, EY + 0.034, EY + 0.038]);
      bar(T, {
        color: PAL.iron,
        segs: ey.segs,
        frame: (t) => ({ c: [0, ey.x(t), 0], w: [1, 0, 0], th: [0, 0, 1] }),
        hw: (t) => 0.035 - 0.004 * Math.abs(ey.x(t) - EY) / 0.04,
        ht: (t) => 0.033 - 0.004 * Math.abs(ey.x(t) - EY) / 0.04,
        chamfer: 0.34,
        paint: (t, k) => forged(0.6 + 0.2 * vnoise(t * 3, k * 2.3, 2), 0.02),
        arris: 0.5,
        oxide: () => -0.35,
      });
      wedgedEnd(T, EY + 0.036, 0.022, 0.018, HOLM);
      // the poll: a short square hammer behind the eye
      const px = stations([0.026, 0.06, 0.082, 0.09, 0.094]);
      bar(T, {
        color: PAL.iron,
        segs: px.segs,
        frame: (t) => ({ c: [px.x(t), EY, 0], w: [0, 1, 0], th: [0, 0, 1] }),
        hw: (t) => ramp(px.x(t), [[0.026, 0.026], [0.06, 0.024], [0.085, 0.027], [0.094, 0.0255]]),
        ht: (t) => ramp(px.x(t), [[0.026, 0.026], [0.06, 0.024], [0.085, 0.027], [0.094, 0.0255]]),
        chamfer: 0.24,
        paint: (t) => forged(0.5 - 0.5 * smoothstep(0.07, 0.094, px.x(t)), 0.75 * smoothstep(0.07, 0.094, px.x(t))),
        polish: (t) => 0.5 * smoothstep(0.07, 0.094, px.x(t)),
        arris: 0.65,
        caps: [false, true],
        crown: 0.16,
      });
      // the blade: out from the eye, flaring, curving back toward the hand, ground on its inner side
      const R = 0.2;
      const A0 = -0.2;
      const SWEEP = 1.32;
      const OX = -0.024 + R * Math.sin(A0);
      const OY = EY + 0.004 - R * Math.cos(A0);
      plate(T, {
        color: PAL.iron,
        nv: 22,
        cols: [0, 0.07, 0.25, 0.5, 0.75, 0.93, 1],
        frame: (t) => {
          const a = A0 + t * SWEEP;
          return { c: [OX - R * Math.sin(a), OY + R * Math.cos(a), 0], w: [0, 0, 1], th: [-Math.sin(a), Math.cos(a), 0] };
        },
        lo: (t) => -ramp(t, [[0, 0.025], [0.2, 0.027], [0.75, 0.056], [0.95, 0.063], [1, 0.058]]),
        hi: (t) => ramp(t, [[0, 0.025], [0.2, 0.027], [0.75, 0.056], [0.95, 0.063], [1, 0.058]]),
        thick: (t, s) => lerp(0.0125, 0.0011, Math.pow(t, 1.15)) * (1 - 0.3 * Math.pow(Math.abs(s * 2 - 1), 2)),
        // scale near the eye, the outer face rubbed grey by the chips, the last inch ground bright
        paint: (t, s, side) => forged(0.6 - 0.5 * smoothstep(0.15, 0.7, t) + 0.25 * vnoise(t * 9, s * 5, 3) + (side < 0 ? 0.15 : 0), 0.2 * smoothstep(0.3, 0.8, t) + 0.6 * smoothstep(side < 0 ? 0.68 : 0.88, 1, t)),
        bevel: (t, s) => 0.14 + 0.75 * smoothstep(0.86, 1, t) + 0.5 * smoothstep(0.86, 1, Math.abs(s * 2 - 1)),
        crease: (t) => -0.45 * (1 - smoothstep(0, 0.18, t)),
        caps: [false, true],
      });
    },
    0.62
  ),

  // A frame saw: two cheeks and a stretcher pegged between them, the blade pinned across one end, a
  // doubled cord twisted tight across the other with a toggle that locks against the stretcher.
  roman_bow_saw: arm(
    15,
    (T) => {
      const Y0 = 0.035;
      const Y1 = 0.505;
      const BX = 0.1; // the blade's back
      const CX = -0.108; // the cord
      for (const [y, seed] of [
        [Y0, 2],
        [Y1, 5],
      ] as const) {
        const cx = stations([-0.14, -0.136, -0.122, -0.094, -0.045, 0, 0.045, 0.085, 0.118, 0.142, 0.158, 0.162]);
        bar(T, {
          color: BOXWOOD,
          materialType: MAT_WOOD_Z,
          segs: cx.segs,
          frame: (t) => ({ c: [cx.x(t), y, 0], w: [0, 1, 0], th: [0, 0, 1] }),
          // waisted where the cord bites, stout round the mortise, drawn to a grip past the blade
          hw: (t) =>
            ramp(cx.x(t), [
              [-0.14, 0.0125],
              [-0.122, 0.0155],
              [-0.108, 0.011],
              [-0.094, 0.0155],
              [0, 0.0205],
              [0.085, 0.0165],
              [0.118, 0.0145],
              [0.15, 0.0155],
              [0.162, 0.011],
            ]),
          ht: (t) => ramp(cx.x(t), [[-0.14, 0.0115], [0, 0.0145], [0.118, 0.013], [0.162, 0.0105]]),
          chamfer: 0.4,
          paint: timber(BOXWOOD, seed),
          polish: (t) => 0.2 * smoothstep(0.1, 0.16, cx.x(t)),
          arris: 0.55,
          crown: 0.3,
          plumMask: 0.15,
        });
        // the stretcher's tenon comes through and is pegged
        T.rivet([0, y, 0.0142], [0, 0, 1], 0.0055, { color: PAL.oakDark, materialType: MAT_ORGANIC, height: 0.003, plumMask: 0.1 });
        T.rivet([0, y, -0.0142], [0, 0, -1], 0.0055, { color: PAL.oakDark, materialType: MAT_ORGANIC, height: 0.003, plumMask: 0.1 });
        // the cord's turns round the cheek
        for (const dx of [-0.0085, 0, 0.0085]) {
          T.ring([CX + dx, y, 0], [1, 0, 0], 0.0152, 0.0052, { color: T.tone(PAL.hemp, 0.05), materialType: MAT_HAIR, plumMask: 0.2, sides: 5, segs: 12 });
        }
        // the iron pin that holds the blade in its slot
        T.rivet([BX + 0.017, y, 0.0128], [0, 0, 1], 0.006, { color: PAL.iron, topColor: PAL.ironBright, materialType: MAT_METAL, plumMask: 0.1 });
        T.rivet([BX + 0.017, y, -0.0128], [0, 0, -1], 0.006, { color: PAL.ironDark, materialType: MAT_METAL, plumMask: 0.1 });
      }
      // the stretcher, shouldered at each cheek
      const sy = stations([Y0 + 0.018, Y0 + 0.022, Y0 + 0.05, 0.2, 0.27, 0.34, Y1 - 0.05, Y1 - 0.022, Y1 - 0.018]);
      bar(T, {
        color: HOLM,
        materialType: MAT_WOOD_Z,
        segs: sy.segs,
        frame: (t) => ({ c: [0, sy.x(t), 0], w: [1, 0, 0], th: [0, 0, 1] }),
        hw: (t) => ramp(sy.x(t), [[Y0 + 0.02, 0.0165], [Y0 + 0.055, 0.0125], [0.27, 0.0115], [Y1 - 0.055, 0.0125], [Y1 - 0.02, 0.0165]]),
        ht: () => 0.0105,
        chamfer: 0.4,
        paint: timber(HOLM, 9),
        arris: 0.5,
        caps: [false, false],
        plumMask: 0.15,
      });
      // the blade: thin steel, its teeth filed to lean away from the grip
      const TEETH = 21;
      plate(T, {
        color: PAL.steel,
        nv: TEETH * 4,
        cols: [0, 0.3, 0.72, 1],
        frame: (t) => ({ c: [0, lerp(Y0 - 0.022, Y1 + 0.022, t), 0], w: [1, 0, 0], th: [0, 0, 1] }),
        lo: () => BX,
        hi: (t) => BX + 0.026 + 0.0125 * (t > 0.075 && t < 0.925 ? tri((t - 0.075) / 0.85 * TEETH + 0.5) : 0),
        thick: (_t, s) => lerp(0.0024, 0.0012, s),
        paint: (t, s) => forged(0.35 * vnoise(t * 14, s * 2, 5) + 0.3 * (1 - smoothstep(0, 0.1, Math.min(t, 1 - t))), 0.35 + 0.5 * smoothstep(0.6, 1, s)),
        bevel: (_t, s) => 0.2 + 0.7 * smoothstep(0.6, 1, s),
        crease: (t) => -0.4 * (1 - smoothstep(0, 0.08, Math.min(t, 1 - t))),
      });
      // the cord: two strands twisted on one another
      for (let k = 0; k < 2; k++) {
        const pts: V3[] = [];
        for (let i = 0; i <= 46; i++) {
          const y = lerp(Y0, Y1, i / 46);
          const a = y * 64 + k * Math.PI;
          pts.push([CX + Math.cos(a) * 0.0056, y, Math.sin(a) * 0.0056]);
        }
        T.cord(pts, 0.006, { color: T.tone(PAL.hemp, 0.05), bottomColor: PAL.hempDark, materialType: MAT_HAIR, segs: 92, sides: 5, plumMask: 0.2 });
      }
      // the toggle: thrust through the twist, its long end sprung behind the stretcher's edge
      T.cord(
        [
          [CX - 0.03, 0.288, -0.004],
          [CX, 0.279, 0.002],
          [-0.05, 0.264, 0.012],
          [0.004, 0.249, 0.0185],
          [0.03, 0.242, 0.02],
        ],
        (t) => 0.0078 * (0.7 + 0.5 * Math.sin(Math.PI * clamp(t * 0.9 + 0.08, 0, 1))),
        { color: PAL.ash, topColor: PAL.ashBright, bottomColor: PAL.oak, materialType: MAT_WOOD_Z, segs: 16, sides: 6, plumMask: 0.15 }
      );
    },
    0.3
  ),

  // The stonecutter's pair: a round mallet turned from one billet, its flank bruised where it meets the
  // iron, and a point chisel burred over at the struck end, with a spall of travertine they have cut.
  mason_chisel_mallet: still(16, { yaw: 0.3, pitch: 0.36 }, (T) => {
    const W = col(HOLM);
    const W_D = col(toneHex(HOLM, -0.1));
    const W_L = col(toneHex(HOLM, 0.1));
    const BRUISE = col("#c9b38c");
    const dents = (v: number, th: number): number => smoothstep(0.2, 0.36, v) * (1 - smoothstep(0.62, 0.8, v)) * smoothstep(0.52, 0.8, ringNoise(th, 9, v * 30, 4));
    // the head, standing on its end as a carver sets it down
    T.turned(
      [
        [0, 0.003],
        [0.068, 0.003],
        [0.094, 0.012],
        [0.102, 0.04],
        [0.1, 0.09],
        [0.09, 0.14],
        [0.074, 0.168],
        [0.05, 0.181],
        [0.026, 0.185],
      ],
      {
        color: HOLM,
        materialType: MAT_ORGANIC,
        segs: 44,
        rows: 34,
        wobble: 0.012,
        plumMask: 0.25,
        relief: (v, th) => -0.0025 * dents(v, th),
        paint: (v, th, y) => {
          const c = W.clone()
            .lerp(W_D, ringNoise(th, 5, y * 1.2, 2) * 0.45)
            .lerp(W_L, smoothstep(0.55, 0.9, ringNoise(th, 8, y * 1.5, 7)) * 0.35)
            .lerp(W_D, smoothstep(0.6, 0.9, ringNoise(th, 16, y * 0.7, 21)) * 0.6);
          // the lathe's fine rings, and the belt of bruised, furred grain where every blow lands
          c.multiplyScalar(1 + 0.05 * Math.sin(y * 420));
          const belt = smoothstep(0.03, 0.055, y) * (1 - smoothstep(0.11, 0.135, y));
          return c.lerp(BRUISE, belt * (0.1 + 0.08 * ringNoise(th, 12, y * 14, 9))).lerp(W_D, dents(v, th) * 0.2);
        },
        crease: (v, th) => -0.5 * dents(v, th),
      }
    );
    // two iron hoops shrunk on against splitting, the lower one rubbed bright by the bench
    for (const [hy, hr] of [[0.03, 0.1], [0.152, 0.0865]] as const) {
      T.ring([0, hy, 0], [0, 1, 0], hr + 0.003, 0.0042, { color: PAL.ironDark, topColor: PAL.iron, materialType: MAT_METAL, plumMask: 0.1, sides: 6, segs: 40, bevelBoost: 1.4 });
    }
    // the handle, one piece with the head: a swelling for the palm, two scored lines, a knob
    T.turned(
      [
        [0.03, 0.18],
        [0.0225, 0.192],
        [0.02, 0.23],
        [0.0235, 0.275],
        [0.0205, 0.318],
        [0.0195, 0.335],
        [0.0265, 0.35],
        [0.0275, 0.364],
        [0.019, 0.378],
        [0, 0.381],
      ],
      {
        color: HOLM,
        materialType: MAT_ORGANIC,
        segs: 18,
        rows: 34,
        wobble: 0.012,
        plumMask: 0.2,
        paint: (_v, th, y) => {
          const c = W.clone()
            .lerp(W_D, ringNoise(th, 3, y * 4, 5) * 0.5 + 0.35 * smoothstep(0.2, 0.25, y) * (1 - smoothstep(0.31, 0.34, y)))
            .lerp(W_L, smoothstep(0.34, 0.37, y) * 0.3);
          return Math.abs(y - 0.204) < 0.003 || Math.abs(y - 0.212) < 0.003 ? c.multiplyScalar(0.5) : c;
        },
      }
    );
    // the chisel, propped against the mallet: eight-sided stock, drawn to a four-sided point
    const tip: V3 = [0.2, 0.004, 0.165];
    const lean: V3 = [-0.153, 0.168, -0.079];
    const C = T.at(tip, aimY(lean));
    const CL = 0.36;
    const cy = stations([0, 0.006, 0.03, 0.07, 0.1, 0.18, 0.26, 0.325, 0.342, 0.35, 0.356, CL]);
    bar(C, {
      color: PAL.iron,
      segs: cy.segs,
      frame: (t) => ({ c: [0, cy.x(t), 0], w: [1, 0, 0], th: [0, 0, 1] }),
      hw: (t) => ramp(cy.x(t), [[0, 0.002], [0.07, 0.0115], [0.1, 0.0135], [0.325, 0.0135], [0.342, 0.0125], [0.352, 0.0175], [CL, 0.0155]]),
      ht: (t) => ramp(cy.x(t), [[0, 0.002], [0.07, 0.0115], [0.1, 0.0135], [0.325, 0.0135], [0.342, 0.0125], [0.352, 0.0175], [CL, 0.0155]]),
      chamfer: (t) => ramp(cy.x(t), [[0, 0.06], [0.07, 0.1], [0.11, 0.41], [CL, 0.41]]),
      // ground bright at the point, scale along the shank, the head burred and shining from the mallet
      paint: (t) => {
        const y = cy.x(t);
        return forged(0.65 * smoothstep(0.05, 0.11, y) * (1 - smoothstep(0.3, 0.34, y)), 0.75 * (1 - smoothstep(0.02, 0.085, y)) + 0.7 * smoothstep(0.335, 0.35, y));
      },
      polish: (t) => 0.5 * (1 - smoothstep(0.02, 0.085, cy.x(t))) + 0.5 * smoothstep(0.335, 0.35, cy.x(t)),
      arris: (t) => lerp(0.75, 0.5, smoothstep(0.08, 0.12, cy.x(t)) * (1 - smoothstep(0.3, 0.34, cy.x(t)))),
      oxide: (t) => -0.3 * smoothstep(0.08, 0.12, cy.x(t)) * (1 - smoothstep(0.3, 0.34, cy.x(t))),
      crown: 0.3,
    });
    // a spall of travertine, one face still showing the point's furrows, and the chips
    const TRAV = col(ITEM_PAL.travertine);
    const TRAV_D = col(ITEM_PAL.travertineDark);
    const block = (th: number, ph: number): number => {
      // squared off: a superellipse round the vertical, flattened on top
      const k = Math.pow(Math.pow(Math.abs(Math.cos(th)), 5) + Math.pow(Math.abs(Math.sin(th)), 5), -1 / 5) - 1;
      return k * Math.sin(ph * Math.PI) * 0.9 + (vnoise(th * 3 + 2, ph * 5, 3) - 0.5) * 0.14;
    };
    T.orb([-0.135, 0.03, 0.15], [0.07, 0.038, 0.048], {
      color: ITEM_PAL.travertine,
      materialType: MAT_EARTH,
      nu: 26,
      nv: 14,
      sit: 0.72,
      rot: [0, 0.45, 0],
      plumMask: 0.2,
      bump: block,
      paint: (th, ph, p) => {
        const c = TRAV.clone().lerp(TRAV_D, vnoise(p.x * 40, p.y * 90, 5) * 0.5 + 0.3 * (0.5 + 0.5 * Math.sin(p.y * 260)));
        // the point's furrows across the top; the stone's own voids in the flanks
        if (ph > 0.62) c.lerp(TRAV_D, 0.55 * smoothstep(0.55, 0.8, 0.5 + 0.5 * Math.sin((p.x + p.z * 0.5) * 210)));
        return c.lerp(col("#7d735f"), smoothstep(0.78, 0.9, vnoise(p.x * 95 + 3, p.y * 120 + p.z * 60, 8)) * 0.8);
      },
      crease: (_th, ph) => (ph > 0.62 ? -0.15 : 0),
    });
    for (const [x, z, r, a] of [
      [0.13, 0.19, 0.017, 0.4],
      [0.215, 0.125, 0.012, 1.3],
      [0.04, 0.2, 0.0135, 2.2],
      [0.255, 0.185, 0.009, 0.9],
    ] as const) {
      T.orb([x, r * 0.5, z], [r * 1.4, r * 0.62, r], { color: T.tone(ITEM_PAL.travertine, 0.04), bottomColor: ITEM_PAL.travertineDark, materialType: MAT_EARTH, nu: 7, nv: 5, sit: 0.75, rot: [0, a, 0], plumMask: 0.2, bump: (th, ph) => (vnoise(th * 2, ph * 3, x * 100) - 0.5) * 0.5 });
    }
  }),

  // The surveyor's groma, seen at its head: the iron cross turning on a bracket that stands it off the
  // staff, a bronze plummet on a line from each arm, the iron-shod staff planted in the turf.
  plumb_bob_groma: still(17, { yaw: 0.5, pitch: 0.34 }, (T) => {
    const SX = -0.105;
    const CY = 0.47;
    const BRASS = col(PAL.bronze);
    const BRASS_B = col(PAL.bronzeBright);
    const BRASS_D = col(PAL.bronzeDark);
    // turf the staff is planted in
    const EARTH = col("#6a5440");
    T.orb([SX + 0.01, 0.004, 0], [0.105, 0.036, 0.085], {
      color: "#6a5440",
      materialType: MAT_EARTH,
      nu: 22,
      nv: 10,
      sit: 0.12,
      plumMask: 0.3,
      bump: (th, ph) => (vnoise(th * 2.2, ph * 4, 6) - 0.5) * 0.3,
      paint: (th, ph, p) => EARTH.clone().lerp(SOIL_DAMP, vnoise(p.x * 30, p.z * 30, 3) * 0.7).lerp(col(ITEM_PAL.leafDark), smoothstep(0.5, 0.8, vnoise(p.x * 22 + 5, p.z * 22, 9)) * smoothstep(0.5, 0.75, ph) * 0.7),
    });
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + 0.4;
      const d = 0.045 + T.rnd() * 0.04;
      T.leaf([SX + 0.01 + Math.cos(a) * d * 1.15, 0.026, Math.sin(a) * d], [Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5], [Math.cos(a), 0.2, Math.sin(a)], 0.04 + T.rnd() * 0.025, 0.011, T.tone(ITEM_PAL.leaf, 0.04), { tip: ITEM_PAL.herb, curl: 0.3 });
    }
    // the staff: an iron shoe, turned ash, a bronze collar at the head
    T.turned(
      [
        [0.006, 0.012],
        [0.0125, 0.04],
        [0.018, 0.085],
        [0.0205, 0.09],
        [0.02, 0.125],
        [0.0165, 0.129],
      ],
      { color: PAL.iron, materialType: MAT_METAL, segs: 10, rows: 12, wobble: 0.01, pos: [SX, 0, 0], scale: [1.3, 1, 1.3], plumMask: 0.2, paint: (_v, th, y) => forged(0.5 + 0.3 * ringNoise(th, 3, y * 20, 2), 0.1).lerp(SOIL, (1 - smoothstep(0.03, 0.075, y)) * 0.6) }
    );
    const ASH = col(PAL.ash);
    const ASH_D = col(PAL.oak);
    T.turned(
      [
        [0.0165, 0.126],
        [0.017, 0.16],
        [0.0195, 0.168],
        [0.0165, 0.176],
        [0.0158, 0.28],
        [0.016, 0.352],
        [0.0195, 0.36],
        [0.016, 0.368],
        [0.016, 0.39],
      ],
      {
        color: PAL.ash,
        materialType: MAT_ORGANIC,
        segs: 12,
        rows: 36,
        wobble: 0.012,
        pos: [SX, 0, 0],
        scale: [1.3, 1, 1.3],
        plumMask: 0.2,
        paint: (_v, th, y) => ASH.clone().lerp(ASH_D, ringNoise(th, 3, y * 4, 4) * 0.55 + 0.3 * smoothstep(0.2, 0.25, y) * (1 - smoothstep(0.3, 0.34, y))),
      }
    );
    T.turned(
      [
        [0.0165, 0.384],
        [0.0215, 0.388],
        [0.022, 0.41],
        [0.0175, 0.416],
        [0.011, 0.419],
        [0, 0.42],
      ],
      { color: PAL.brass, materialType: MAT_BRONZE, segs: 12, rows: 10, wobble: 0, pos: [SX, 0, 0], plumMask: 0.2, paint: (v) => BRASS.clone().lerp(BRASS_B, smoothstep(0.2, 0.5, v) * 0.5).lerp(BRASS_D, (1 - smoothstep(0, 0.15, v)) * 0.5) }
    );
    // the bracket: a forged swan-neck pivoting on the staff's head, carrying the cross clear of the staff
    const neck = planar([
      [SX, 0.414],
      [SX + 0.003, 0.438],
      [SX + 0.03, 0.4585],
      [-0.04, 0.451],
      [0, 0.447],
    ]);
    bar(T, {
      color: PAL.iron,
      segs: 16,
      frame: (t) => {
        const f = neck(t);
        return { c: f.c, w: f.nrm, th: [0, 0, 1] };
      },
      hw: (t) => lerp(0.0085, 0.0065, t),
      ht: (t) => lerp(0.0105, 0.0085, t),
      chamfer: 0.3,
      paint: (t, k) => forged(0.55 + 0.2 * vnoise(t * 7, k, 3), 0.05),
      arris: 0.6,
      oxide: () => -0.2,
    });
    T.rivet([SX, 0.42, 0], [0, 1, 0], 0.008, { color: PAL.ironBright, materialType: MAT_METAL, plumMask: 0.1 });
    // the pivot the cross turns on
    T.lathe(
      [
        [0.011, 0.44],
        [0.0225, 0.446],
        [0.025, 0.456],
        [0.025, 0.484],
        [0.019, 0.49],
        [0.009, 0.494],
        [0.011, 0.503],
        [0.006, 0.51],
        [0, 0.511],
      ],
      12,
      { color: PAL.brass, topColor: PAL.brassBright, bottomColor: PAL.brassDark, materialType: MAT_BRONZE, plumMask: 0.15, bevelBoost: 1.4, bottomCreaseAO: 0.3 }
    );
    // the cross: four iron-sheathed arms, a bronze shoe on each end with an eye for its line
    const ARM = 0.212;
    for (let k = 0; k < 4; k++) {
      const a = Math.PI / 4 + (k * Math.PI) / 2;
      const dx = Math.cos(a);
      const dz = Math.sin(a);
      bar(T, {
        color: PAL.iron,
        segs: 6,
        frame: (t) => ({ c: [dx * lerp(0.018, ARM, t), CY, dz * lerp(0.018, ARM, t)], w: [0, 1, 0], th: [-dz, 0, dx] }),
        hw: (t) => lerp(0.0088, 0.0072, t),
        ht: (t) => lerp(0.0118, 0.0098, t),
        chamfer: 0.26,
        paint: (t, f) => forged(0.5 + 0.25 * vnoise(t * 6 + k * 3, f, 5) - (f === 0 ? 0.3 : 0), f === 0 ? 0.32 : 0.04),
        polish: (_t, f) => (f === 0 ? 0.2 : 0),
        arris: 0.7,
        caps: [false, true],
      });
      T.box(0.036, 0.0215, 0.0265, 0.004, { color: T.tone(PAL.brass, 0.03), topColor: PAL.brassBright, bottomColor: PAL.brassDark, materialType: MAT_BRONZE, pos: [dx * (ARM - 0.012), CY, dz * (ARM - 0.012)], rot: [0, -a, 0], plumMask: 0.15, bevelBoost: 1.4 });
      const ex = dx * (ARM - 0.01);
      const ez = dz * (ARM - 0.01);
      T.ring([ex, CY - 0.0165, ez], [-dz, 0, dx], 0.0075, 0.0028, { color: PAL.brassDark, materialType: MAT_BRONZE, plumMask: 0.15, sides: 5, segs: 10 });
      // the line and its plummet
      const top = CY - 0.022;
      const bobTop = 0.3;
      T.cord(
        [
          [ex, top, ez],
          [ex, (top + bobTop) / 2, ez],
          [ex, bobTop - 0.004, ez],
        ],
        0.0036,
        { color: PAL.linen, bottomColor: PAL.linenShade, materialType: MAT_HAIR, segs: 6, sides: 5, plumMask: 0.1 }
      );
      T.turned(
        [
          [0, 0],
          [0.0055, 0.006],
          [0.017, 0.034],
          [0.0275, 0.062],
          [0.0305, 0.078],
          [0.0265, 0.09],
          [0.012, 0.097],
          [0.0085, 0.102],
          [0.0125, 0.108],
          [0.0085, 0.115],
          [0, 0.116],
        ],
        {
          color: PAL.brass,
          materialType: MAT_BRONZE,
          segs: 14,
          rows: 30,
          wobble: 0,
          pos: [ex, bobTop - 0.1, ez],
          scale: [0.9, 0.86, 0.9],
          plumMask: 0.15,
          // turned bright on the shoulder, two scored lines, tarnish toward the point
          paint: (_v, th, y) => {
            const c = BRASS.clone()
              .lerp(BRASS_B, smoothstep(0.055, 0.08, y) * (1 - smoothstep(0.088, 0.1, y)) * 0.7 + 0.25 * Math.max(0, Math.cos(th - 2.2)))
              .lerp(BRASS_D, (1 - smoothstep(0.0, 0.05, y)) * 0.45);
            return Math.abs(y - 0.05) < 0.0035 || Math.abs(y - 0.041) < 0.003 ? c.lerp(BRASS_D, 0.8) : c;
          },
          crease: (_v, _th, y) => (Math.abs(y - 0.05) < 0.004 || Math.abs(y - 0.041) < 0.0035 ? -0.5 : 0),
        }
      );
    }
  }),

  // The legion's entrenching spade: a blade and shaft cut from one oak plank, the blade shod with a
  // U of iron nailed round its edge, a crutch grip pegged across the top.
  iron_spade: arm(18, (T) => {
    const SH = 0.365; // the shoulders
    const TIPY = 0.65;
    const EY = 0.565; // where the blade's sides turn in to the round foot
    const HWID = 0.092;
    const OAK = col(PAL.oak);
    const OAK_D = col(PAL.oakDark);
    const OAK_L = col(toneHex(PAL.oak, 0.09));
    // the crutch
    T.turned(
      [
        [0, -0.082],
        [0.012, -0.079],
        [0.0165, -0.06],
        [0.0155, -0.03],
        [0.0205, 0],
        [0.0155, 0.03],
        [0.0165, 0.06],
        [0.012, 0.079],
        [0, 0.082],
      ],
      { color: PAL.ash, materialType: MAT_WOOD_Z, segs: 12, rows: 24, wobble: 0.02, pos: [0, 0.021, 0], rot: LAID_X, plumMask: 0.15, paint: (_v, th, y) => col(PAL.ash).lerp(col(toneHex(PAL.ash, -0.14, -0.01, 0.04)), 0.35 + 0.4 * ringNoise(th, 3, y * 9, 3)) }
    );
    T.rivet([0, 0.021, 0.0195], [0, 0, 1], 0.006, { color: PAL.oakDark, materialType: MAT_ORGANIC, height: 0.0035, plumMask: 0.1 });
    T.rivet([0, 0.021, -0.0195], [0, 0, -1], 0.006, { color: PAL.oakDark, materialType: MAT_ORGANIC, height: 0.0035, plumMask: 0.1 });
    // the shaft
    haft(T, {
      color: PAL.oak,
      pts: [
        [0, 0.03],
        [0, SH + 0.03],
      ],
      rows: 26,
      sides: 12,
      seed: 4,
      r: (t) => {
        const r = ramp(t, [
          [0, 0.0165],
          [0.06, 0.0195],
          [0.5, 0.0205],
          [0.85, 0.0215],
          [1, 0.02],
        ]);
        return [r, r * 0.86];
      },
      paint: grain(PAL.oak, { seed: 4, grip: [0.0, 0.5], dirt: 0.35 }),
    });
    // the blade: shoulders to tread on, a rib where the shaft runs out into it, a round foot
    const wid = (y: number): number => (y < EY ? ramp(y, [[SH, 0.03], [SH + 0.012, 0.075], [SH + 0.035, HWID - 0.004], [EY, HWID - 0.004]]) : (HWID - 0.004) * Math.sqrt(Math.max(0.02, 1 - Math.pow((y - EY) / (TIPY - EY), 2))));
    plate(T, {
      color: PAL.oak,
      materialType: MAT_WOOD_Z,
      nv: 24,
      cols: Array.from({ length: 33 }, (_, i) => i / 32),
      frame: (t) => ({ c: [0, lerp(SH, TIPY - 0.012, t), 0], w: [1, 0, 0], th: [0, 0, 1] }),
      lo: (t) => -wid(lerp(SH, TIPY - 0.012, t)),
      hi: (t) => wid(lerp(SH, TIPY - 0.012, t)),
      thick: (t, s) => lerp(0.0085, 0.006, t) * (1 - 0.25 * Math.pow(Math.abs(s * 2 - 1), 3)) + 0.0115 * Math.exp(-Math.pow((s - 0.5) / 0.13, 2)) * (1 - smoothstep(0.05, 0.5, t)),
      paint: (t, s, side) => {
        // long grain: sawn streaks that drift across the plank, a few dark growth lines, a pale heart
        const warp = 0.05 * Math.sin(t * 5 + side) + 0.04 * (vnoise(t * 3, s * 2, 2) - 0.5);
        const streak = 0.5 + 0.5 * Math.sin((s + warp) * 74 + 3 * vnoise(s * 11, t * 0.8, 5));
        const c = OAK.clone()
          .lerp(OAK_D, vnoise(s * 9 + side, t * 1.6, 3) * 0.5 + 0.45 * smoothstep(0.72, 0.95, streak))
          .lerp(OAK_L, smoothstep(0.55, 0.9, vnoise(s * 16 + 4, t * 2.2, 6)) * 0.4);
        // dug earth dried on the lower blade
        return c.lerp(SOIL, smoothstep(0.35, 0.8, t) * smoothstep(0.35, 0.7, vnoise(s * 7, t * 9, 8)) * 0.75);
      },
      bevel: (t, s) => 0.14 + 0.5 * smoothstep(0.85, 1, Math.abs(s * 2 - 1)) * (1 - smoothstep(0.1, 0.3, t)),
      crease: (t, s) => -0.3 * Math.exp(-Math.pow((Math.abs(s - 0.5) - 0.17) / 0.05, 2)) * (1 - smoothstep(0.1, 0.45, t)),
      plumMask: 0.15,
    });
    // the shoe
    const shoePts: P2[] = [
      [-HWID - 0.001, SH + 0.085],
      [-HWID - 0.0005, SH + 0.14],
    ];
    for (let i = 0; i <= 14; i++) {
      const a = Math.PI - (i / 14) * Math.PI;
      shoePts.push([Math.cos(a) * HWID, EY + Math.sin(a) * (TIPY - EY)]);
    }
    shoePts.push([HWID + 0.0005, SH + 0.14], [HWID + 0.001, SH + 0.085]);
    const shoe = planar(shoePts);
    const foot = (t: number): number => 1 - Math.abs(t * 2 - 1);
    plate(T, {
      color: PAL.iron,
      nv: 48,
      cols: [0, 0.14, 0.45, 0.78, 1],
      frame: (t) => {
        const f = shoe(t);
        return { c: f.c, w: f.nrm, th: [0, 0, 1] };
      },
      lo: (t) => -(0.015 + 0.012 * smoothstep(0, 0.45, foot(t)) + 0.04 * smoothstep(0.5, 1, foot(t))),
      hi: (t) => 0.0045 + 0.013 * smoothstep(0.45, 1, foot(t)),
      thick: (t, s) => lerp(0.0112, lerp(0.007, 0.0011, smoothstep(0.35, 0.85, foot(t))), Math.pow(s, 1.4)),
      // rust-brown scale on the straps, the cutting edge scoured bright by the ground, earth caked above it
      paint: (t, s, side) => {
        const u = foot(t);
        return forged(0.6 - 0.4 * smoothstep(0.5, 1, u) * s + 0.25 * vnoise(t * 22, s * 3 + side, 2), 0.55 * smoothstep(0.84, 1, s) * smoothstep(0.45, 0.9, u)).lerp(SOIL, smoothstep(0.4, 0.75, vnoise(t * 16 + 3, s * 4 + side * 2, 7)) * (1 - smoothstep(0.5, 0.85, s)) * (0.25 + 0.45 * smoothstep(0.3, 0.8, u)));
      },
      bevel: (t, s) => 0.14 + 0.8 * smoothstep(0.6, 1, s) * smoothstep(0.4, 0.9, foot(t)) + 0.3 * (1 - smoothstep(0, 0.14, s)),
      crease: (t, s) => -0.4 * (1 - smoothstep(0, 0.2, s)),
    });
    // nails, clenched over on the back
    for (const sx of [-1, 1] as const) {
      for (const [x, y] of [
        [0.083, SH + 0.1],
        [0.081, SH + 0.165],
        [0.062, EY + 0.03],
        [0.026, EY + 0.052],
      ] as const) {
        T.rivet([sx * x, y, 0.0108], [0, 0, 1], 0.0068, { color: PAL.ironDark, topColor: PAL.iron, materialType: MAT_METAL, plumMask: 0.1, bevelBoost: 1.6 });
        T.rivet([sx * x, y, -0.0108], [0, 0, -1], 0.0055, { color: PAL.ironDark, materialType: MAT_METAL, plumMask: 0.1 });
      }
    }
  }),

  // The quarryman's pick: a long head swelling round its eye, one arm drawn to a four-sided point and the
  // other to a narrow chisel edge, on an ash helve that thickens into the eye and is bound against overstrikes.
  iron_pickaxe: arm(19, (T) => {
    const L = 0.635;
    const HY = 0.585;
    haft(T, {
      color: PAL.ash,
      pts: [
        [0, 0],
        [0, L],
      ],
      rows: 38,
      sides: 12,
      seed: 8,
      r: (t) => {
        const r = ramp(t * L, [
          [0, 0.004],
          [0.008, 0.02],
          [0.03, 0.0275],
          [0.075, 0.0255],
          [0.16, 0.0225],
          [0.36, 0.0225],
          [0.5, 0.025],
          [0.585, 0.0285],
          [0.628, 0.029],
          [L, 0.004],
        ]);
        return [r, r * 0.82];
      },
      paint: grain(PAL.ash, { seed: 8, grip: [0.06, 0.55], stain: [0.86, 0.99] }),
      bevel: (t) => 0.14 + 0.5 * (1 - smoothstep(0.02, 0.07, t)),
    });
    whipping(T, 0.435, 0.512, 0.0252, PAL.rawhide, 0.82);
    const path = planar([
      [-0.222, 0.508],
      [-0.16, 0.547],
      [-0.08, 0.576],
      [0, HY],
      [0.08, 0.576],
      [0.16, 0.547],
      [0.222, 0.508],
    ]);
    const xAt = (t: number): number => path(t).c[0];
    const eye = (x: number): number => Math.exp(-Math.pow(x / 0.06, 2));
    bar(T, {
      color: PAL.iron,
      segs: 36,
      frame: (t) => {
        const f = path(t);
        return { c: f.c, w: f.nrm, th: [0, 0, 1] };
      },
      hw: (t) => {
        const x = xAt(t);
        return ramp(Math.abs(x), [
          [0, 0.038],
          [0.036, 0.037],
          [0.062, 0.027],
          [0.12, 0.02],
          [0.19, x > 0 ? 0.0105 : 0.009],
          [0.222, x > 0 ? 0.0028 : 0.0022],
        ]);
      },
      ht: (t) => {
        const x = xAt(t);
        return x > 0
          ? ramp(x, [
              [0, 0.036],
              [0.04, 0.035],
              [0.066, 0.024],
              [0.12, 0.018],
              [0.19, 0.0095],
              [0.222, 0.0028],
            ])
          : ramp(-x, [
              [0, 0.036],
              [0.04, 0.035],
              [0.066, 0.024],
              [0.14, 0.02],
              [0.222, 0.0235],
            ]);
      },
      chamfer: (t) => lerp(0.12, 0.32, eye(xAt(t))),
      // black round the eye, drawn grey along the arms, both ends bright from the rock
      paint: (t, k) => {
        const x = xAt(t);
        return forged(0.5 + 0.45 * eye(x) + (k === 4 ? 0.12 : 0), 0.75 * smoothstep(0.15, 0.215, Math.abs(x)) + (k === 0 ? 0.05 : 0));
      },
      polish: (t) => 0.55 * smoothstep(0.15, 0.215, Math.abs(xAt(t))),
      arris: (t) => lerp(0.75, 0.45, eye(xAt(t))),
      oxide: (t) => -0.5 * eye(xAt(t)),
      crown: 0.1,
    });
    wedgedEnd(T, HY + 0.034, 0.029, 0.0238, PAL.ash);
  }),

  // The reaper's sickle: a thin crescent with a thick back and a fine-toothed edge, its tang run through
  // a turned grip and clenched over a washer at the butt.
  iron_sickle: arm(20, (T) => {
    const CX = 0.125;
    const CY = 0.362;
    const pts: P2[] = [
      [0, 0.17],
      [0, 0.215],
      [0.0015, 0.262],
    ];
    for (let i = 0; i <= 16; i++) {
      const f = i / 16;
      const a = ((198 - 216 * f) * Math.PI) / 180;
      const r = lerp(0.12, 0.166, Math.pow(f, 1.2));
      pts.push([CX + Math.cos(a) * r, CY + Math.sin(a) * r]);
    }
    const path = planar(pts);
    const wide = (t: number): number =>
      ramp(t, [
        [0, 0.0085],
        [0.1, 0.0098],
        [0.2, 0.0185],
        [0.4, 0.0275],
        [0.7, 0.0255],
        [0.92, 0.0125],
        [1, 0.0012],
      ]);
    const tang = (t: number): number => 1 - smoothstep(0.1, 0.2, t);
    plate(T, {
      color: PAL.steel,
      nv: 96,
      cols: [0, 0.1, 0.24, 0.5, 0.8, 0.94, 1],
      frame: (t) => {
        const f = path(t);
        return { c: f.c, w: f.nrm, th: [0, 0, 1] };
      },
      // the inner edge is cut in fine teeth that lean toward the hand
      lo: (t) => -wide(t) + (t > 0.24 && t < 0.97 ? 0.003 * tri(t * 62) : 0),
      hi: (t) => wide(t),
      thick: (t, s) => lerp(lerp(0.0009, 0.0062, Math.pow(s, 0.55)) + 0.0016 * smoothstep(0.86, 0.96, s), 0.0072, tang(t)) * (1 - 0.5 * smoothstep(0.85, 1, t)),
      // the back keeps its scale, the flat is grey, the edge is whetted bright
      paint: (t, s) => forged(0.45 + 0.4 * smoothstep(0.55, 0.95, s) + 0.5 * tang(t) + 0.2 * vnoise(t * 30, s * 3, 4), (0.75 * (1 - smoothstep(0.08, 0.3, s)) + 0.2 * smoothstep(0.85, 1, t)) * (1 - tang(t))),
      bevel: (t, s) => 0.14 + 0.8 * (1 - smoothstep(0.08, 0.28, s)) * (1 - tang(t)) + 0.3 * smoothstep(0.9, 1, s),
      crease: (t) => -0.5 * tang(t),
      caps: [false, true],
    });
    // the grip: turned walnut, a swell for the palm and a knob so it cannot slip
    const WAL = col(PAL.walnut);
    const WAL_L = col(PAL.oak);
    T.turned(
      [
        [0, 0],
        [0.013, 0.002],
        [0.0245, 0.016],
        [0.0265, 0.034],
        [0.019, 0.058],
        [0.0225, 0.105],
        [0.0215, 0.15],
        [0.018, 0.183],
      ],
      {
        color: PAL.walnut,
        materialType: MAT_WOOD_Z,
        segs: 14,
        rows: 30,
        wobble: 0.015,
        oval: [1, 0.84],
        plumMask: 0.15,
        paint: (_v, th, y) => {
          const c = WAL.clone().lerp(WAL_L, 0.25 + 0.5 * ringNoise(th, 3, y * 6, 5) + 0.25 * smoothstep(0.07, 0.11, y) * (1 - smoothstep(0.13, 0.16, y)));
          return Math.abs(y - 0.064) < 0.003 || Math.abs(y - 0.158) < 0.003 ? c.multiplyScalar(0.55) : c;
        },
      }
    );
    T.lathe(
      [
        [0.0175, 0.176],
        [0.0225, 0.179],
        [0.0225, 0.203],
        [0.019, 0.207],
        [0.012, 0.21],
      ],
      12,
      { color: PAL.brass, topColor: PAL.brassBright, bottomColor: PAL.brassDark, materialType: MAT_BRONZE, scale: [1, 1, 0.84], plumMask: 0.15, bevelBoost: 1.4 }
    );
    T.lathe(
      [
        [0, -0.007],
        [0.006, -0.0065],
        [0.0075, -0.002],
        [0.014, -0.001],
        [0.014, 0.002],
        [0, 0.002],
      ],
      8,
      { color: PAL.iron, topColor: PAL.ironBright, materialType: MAT_METAL, plumMask: 0.1, bevelBoost: 1.5 }
    );
  }),

  // The vine-dresser's knife as Columella lists its parts: the straight edge by the grip, the hollow, the
  // beak, the little hatchet on its back and the spike above, on a grip whipped with hide.
  pruning_knife: arm(21, (T) => {
    const CX = 0.078;
    const CY = 0.432;
    const R = 0.078;
    const pts: P2[] = [
      [0, 0.2],
      [0, 0.27],
      [0, 0.35],
    ];
    for (let i = 0; i <= 12; i++) {
      const a = ((180 - 218 * (i / 12)) * Math.PI) / 180;
      pts.push([CX + Math.cos(a) * R, CY + Math.sin(a) * R]);
    }
    const path = planar(pts);
    const wide = (t: number): number =>
      ramp(t, [
        [0, 0.0125],
        [0.05, 0.0155],
        [0.13, 0.037],
        [0.45, 0.0405],
        [0.62, 0.037],
        [0.82, 0.026],
        [0.95, 0.0105],
        [1, 0.001],
      ]);
    const tang = (t: number): number => 1 - smoothstep(0.04, 0.13, t);
    plate(T, {
      color: PAL.steel,
      nv: 54,
      cols: [0, 0.1, 0.28, 0.55, 0.82, 0.95, 1],
      frame: (t) => {
        const f = path(t);
        return { c: f.c, w: f.nrm, th: [0, 0, 1] };
      },
      lo: (t) => -wide(t),
      hi: (t) => wide(t),
      thick: (t, s) => lerp(lerp(0.001, 0.0068, Math.pow(s, 0.6)), 0.0075, tang(t)) * (1 - 0.45 * smoothstep(0.85, 1, t)),
      paint: (t, s) => forged(0.5 + 0.35 * smoothstep(0.5, 0.95, s) + 0.5 * tang(t) + 0.22 * vnoise(t * 16, s * 4, 6), (0.75 * (1 - smoothstep(0.1, 0.32, s)) + 0.25 * smoothstep(0.86, 1, t)) * (1 - tang(t))),
      bevel: (t, s) => 0.14 + 0.8 * (1 - smoothstep(0.1, 0.3, s)) * (1 - tang(t)) + 0.3 * smoothstep(0.9, 1, s),
      crease: (t) => -0.5 * tang(t),
      caps: [false, true],
    });
    // the hatchet on the back: a half-moon with its own edge
    plate(T, {
      color: PAL.steel,
      nv: 16,
      cols: [0, 0.12, 0.5, 0.88, 1],
      frame: (t) => ({ c: [-0.032 - 0.078 * t, 0.372, 0], w: [0, 1, 0], th: [0, 0, 1] }),
      lo: (t) => -ramp(t, [[0, 0.03], [0.3, 0.027], [0.72, 0.046], [1, 0.05]]) * Math.sqrt(Math.max(0.03, 1 - Math.pow(smoothstep(0.62, 1, t), 2))),
      hi: (t) => ramp(t, [[0, 0.03], [0.3, 0.027], [0.72, 0.046], [1, 0.05]]) * Math.sqrt(Math.max(0.03, 1 - Math.pow(smoothstep(0.62, 1, t), 2))),
      thick: (t) => lerp(0.0066, 0.001, Math.pow(t, 1.1)),
      paint: (t, s) => forged(0.6 - 0.5 * smoothstep(0.3, 0.75, t) + 0.2 * vnoise(t * 8, s * 4, 9), 0.75 * smoothstep(0.66, 0.92, t)),
      bevel: (t) => 0.14 + 0.8 * smoothstep(0.66, 0.95, t),
      caps: [false, true],
    });
    // the spike
    bar(T, {
      color: PAL.steel,
      segs: 6,
      frame: (t) => ({ c: [lerp(0.046, 0.03, t), lerp(0.5, 0.588, t), 0], w: [1, 0, 0], th: [0, 0, 1] }),
      hw: (t) => lerp(0.0135, 0.0018, Math.pow(t, 0.8)),
      ht: (t) => lerp(0.006, 0.0015, t),
      chamfer: 0.2,
      paint: (t) => forged(0.5 - 0.5 * t, 0.6 * smoothstep(0.4, 1, t)),
      polish: (t) => 0.4 * t,
      caps: [false, true],
    });
    // the grip: ash, whipped with a thong; a ferrule; the tang's end turned into a ring to hang it by
    haft(T, {
      color: PAL.ash,
      pts: [
        [0, 0],
        [0, 0.21],
      ],
      rows: 20,
      sides: 12,
      seed: 5,
      r: (t) => {
        const r = ramp(t, [
          [0, 0.005],
          [0.04, 0.022],
          [0.14, 0.0275],
          [0.3, 0.0235],
          [0.85, 0.0225],
          [1, 0.0205],
        ]);
        return [r, r * 0.82];
      },
      paint: grain(PAL.ash, { seed: 5, grip: [0.0, 0.3] }),
    });
    whipping(T, 0.066, 0.178, 0.0228, PAL.leather, 0.82);
    T.lathe(
      [
        [0.021, 0.176],
        [0.0262, 0.18],
        [0.0262, 0.212],
        [0.022, 0.217],
        [0.014, 0.22],
      ],
      12,
      { color: PAL.iron, topColor: PAL.ironBright, bottomColor: PAL.ironDark, materialType: MAT_METAL, scale: [1, 1, 0.82], plumMask: 0.1, bevelBoost: 1.5, bottomCreaseAO: 0.3 }
    );
    T.ring([0, -0.02, 0], [0, 0, 1], 0.0175, 0.0052, { color: PAL.iron, topColor: PAL.ironBright, materialType: MAT_METAL, plumMask: 0.1, sides: 6, segs: 14, bevelBoost: 1.6 });
  }),

  // The butcher's cleaver: a broad heavy blade left black from the forge above its grind, the edge
  // whetted bright and nicked on bone, oak scales riveted to the tang, a ring at the butt for the hook.
  butcher_cleaver: arm(22, (T) => {
    const B0 = 0.212;
    const B1 = 0.625;
    const SPINE = -0.034;
    // the tang, seen as an iron line between the scales
    const ty = stations([0.004, 0.012, 0.06, 0.13, 0.2, 0.226, 0.232]);
    bar(T, {
      color: PAL.iron,
      segs: ty.segs,
      frame: (t) => ({ c: [0, ty.x(t), 0], w: [1, 0, 0], th: [0, 0, 1] }),
      hw: (t) => ramp(ty.x(t), [[0.004, 0.019], [0.03, 0.0245], [0.11, 0.0215], [0.2, 0.0235], [0.214, 0.0275], [0.232, 0.0275]]),
      ht: (t) => ramp(ty.x(t), [[0.19, 0.0052], [0.2, 0.0135], [0.232, 0.013]]),
      chamfer: 0.25,
      paint: (t, k) => forged(0.45 + 0.2 * vnoise(t * 5, k, 2), 0.1 + 0.2 * smoothstep(0.19, 0.21, ty.x(t))),
      arris: 0.7,
      oxide: (t) => -0.3 * smoothstep(0.19, 0.205, ty.x(t)),
    });
    // oak scales, three bronze rivets through both
    for (const sz of [-1, 1] as const) {
      const sy = stations([0.01, 0.016, 0.04, 0.075, 0.11, 0.15, 0.185, 0.198, 0.202]);
      bar(T, {
        color: PAL.oak,
        materialType: MAT_WOOD_Z,
        segs: sy.segs,
        frame: (t) => ({ c: [0, sy.x(t), sz * 0.0128], w: [1, 0, 0], th: [0, 0, 1] }),
        hw: (t) => ramp(sy.x(t), [[0.01, 0.017], [0.03, 0.0235], [0.11, 0.0205], [0.19, 0.0225], [0.202, 0.021]]),
        ht: (t) => ramp(sy.x(t), [[0.01, 0.0065], [0.04, 0.0095], [0.11, 0.0085], [0.19, 0.0092], [0.202, 0.007]]),
        chamfer: 0.55,
        paint: (t, k) => timber(PAL.oak, sz + 4)(t, k).lerp(col(PAL.oakDark), 0.35 * smoothstep(0.2, 0.5, t) * (1 - smoothstep(0.7, 0.95, t))),
        polish: () => 0.1,
        arris: 0.5,
        crown: 0.4,
        plumMask: 0.15,
      });
      for (const y of [0.045, 0.108, 0.172]) T.rivet([0, y, sz * 0.022], [0, 0, sz], 0.0068, { color: PAL.bronze, topColor: PAL.bronzeBright, materialType: MAT_BRONZE, height: 0.0032, plumMask: 0.1, bevelBoost: 1.5 });
    }
    T.ring([0, -0.014, 0], [0, 0, 1], 0.021, 0.0056, { color: PAL.iron, topColor: PAL.ironBright, materialType: MAT_METAL, plumMask: 0.1, sides: 6, segs: 16, bevelBoost: 1.6 });
    // the blade
    const nick = (t: number): number => 0.0045 * smoothstep(0.7, 0.95, vnoise(t * 26, 2.2, 7)) * smoothstep(0.2, 0.3, t);
    plate(T, {
      color: PAL.steel,
      nv: 34,
      cols: [0, 0.05, 0.2, 0.4, 0.58, 0.7, 0.84, 0.95, 1],
      frame: (t) => ({ c: [0, lerp(B0, B1, t), 0], w: [1, 0, 0], th: [0, 0, 1] }),
      lo: (t) => SPINE + 0.012 * (1 - smoothstep(0, 0.05, t)) + 0.012 * smoothstep(0.93, 1, t) * smoothstep(0.93, 1, t),
      // a square heel dropping from the bolster, a belly, the far corner eased
      hi: (t) => ramp(t, [[0, 0.03], [0.035, 0.05], [0.075, 0.142], [0.5, 0.152], [0.9, 0.148], [0.975, 0.138], [1, 0.118]]) - nick(t),
      thick: (_t, s) => (s < 0.7 ? lerp(0.0078, 0.0062, s / 0.7) : lerp(0.0062, 0.0008, Math.pow((s - 0.7) / 0.3, 0.8))),
      paint: (t, s, side) => {
        // hammer-black above the grind line, with the flats rubbed grey toward the middle; bright below it
        const flat = forged(0.9 - 0.2 * smoothstep(0.35, 0.7, s) + 0.34 * (vnoise(t * 9 + side * 3, s * 6, 3) - 0.5), 0.0);
        const ground = forged(0.05, 0.4 + 0.4 * smoothstep(0.8, 1, s));
        return flat.lerp(ground, smoothstep(0.665, 0.685, s + 0.035 * (vnoise(t * 4, 1.3, 11) - 0.5)));
      },
      bevel: (_t, s) => 0.14 + 0.8 * smoothstep(0.72, 1, s) + 0.35 * (1 - smoothstep(0, 0.06, s)),
      crease: (t, s) => -0.35 * (1 - smoothstep(0.0, 0.08, t)) - 0.2 * smoothstep(0.1, 0.5, s) * (1 - smoothstep(0.55, 0.68, s)),
    });
    // the hole it hangs by when the stall is shut
    for (const sz of [-1, 1] as const) {
      T.lathe(
        [
          [0, 0],
          [0.0105, 0],
          [0.0125, 0.0012],
          [0, 0.0012],
        ],
        10,
        { color: "#1f1d1e", materialType: MAT_METAL, pos: [-0.004, 0.585, sz * 0.0072], rot: [(sz * Math.PI) / 2, 0, 0], plumMask: 0.05, brushStrength: 0.2 }
      );
    }
  }),
};
