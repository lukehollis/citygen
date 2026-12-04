// Inventory items: the half of the catalog's "food" category that comes from the bakery, the butcher,
// the fishmonger and the dairy (the other half, fruit and the pantry, is ./foodProduce).
// Each thing is shown as a cook or a stallholder would set it down: on a board, a block, a dish, a leaf.
// See ./itemKit for the conventions every item follows and ./drink for the exemplar.
import * as THREE from "three";
import type { PartColorSpec } from "../romanCharacterRig";
import {
  clamp,
  claySkin,
  col,
  ITEM_PAL,
  leaf,
  lerp,
  MAT_BRONZE,
  MAT_EARTH,
  MAT_GLASS,
  MAT_HAIR,
  MAT_LEATHER,
  MAT_METAL,
  MAT_ORGANIC,
  MAT_SKIN_CLAY,
  MAT_WOOD_Z,
  orb,
  PAL,
  ringNoise,
  smoothstep,
  toneHex,
  turned,
  vnoise,
  type GearSculptor,
  type ItemSet,
  type TurnedPaint,
  type V3,
} from "./itemKit";

const TAU = Math.PI * 2;

/** Colours of cooked, cured and growing things the shared palettes have no word for: dulled and related. */
const FOOD = {
  crustPale: "#d3b184",
  crustDeep: "#6b4428",
  char: "#3a2c24",
  ash: "#a39b8e",
  smoke: "#7a3d2e",
  smokeDark: "#522820",
  smokeLight: "#9a5a43",
  rind: "#a98152",
  rindDark: "#7a5636",
  hamPink: "#b9685e",
  hamDeep: "#8d4640",
  roast: "#875532",
  roastDark: "#5a3721",
  roastGlaze: "#b48a54",
  golden: "#b58548",
  goldenDark: "#875a30",
  goldenLight: "#cfa96c",
  bay: "#69754c",
  bayLight: "#8b9569",
  rosemary: "#60705a",
  seaweed: "#56623f",
  mackerel: "#56717b",
  mackerelDark: "#2d3b43",
  garum: "#5b3a1f",
  garumLight: "#8a5f30",
  nacreShade: "#a8a3a6",
  poppy: "#3b3a42",
  honeyLight: "#dcbb72",
} as const;

// --- placing ------------------------------------------------------------------------------------------

/** Where a part stands: every tool takes `pos` and `rot`; cords and scattered bits are given points. */
interface Place {
  pos: V3;
  rot: V3;
}
const _e = new THREE.Euler();
const _v = new THREE.Vector3();
/** A point of a placed part, in the item's own space. */
function placed(pl: Place, p: V3): V3 {
  _v.set(p[0], p[1], p[2]).applyEuler(_e.set(pl.rot[0], pl.rot[1], pl.rot[2], "XYZ"));
  return [_v.x + pl.pos[0], _v.y + pl.pos[1], _v.z + pl.pos[2]];
}

// --- curves -------------------------------------------------------------------------------------------

type Pairs = readonly (readonly [number, number])[];

/** A smooth curve through [t, value] points that never passes outside them. */
function table(pts: Pairs): (t: number) => number {
  const n = pts.length;
  const sec: number[] = [];
  for (let i = 0; i < n - 1; i++) sec.push((pts[i + 1][1] - pts[i][1]) / Math.max(1e-6, pts[i + 1][0] - pts[i][0]));
  const m: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = sec[Math.max(0, i - 1)];
    const b = sec[Math.min(n - 2, i)];
    m.push(i === 0 ? b : i === n - 1 ? a : a * b <= 0 ? 0 : (2 * a * b) / (a + b));
  }
  return (t) => {
    if (t <= pts[0][0]) return pts[0][1];
    if (t >= pts[n - 1][0]) return pts[n - 1][1];
    let i = 0;
    while (i < n - 2 && t > pts[i + 1][0]) i++;
    const h = pts[i + 1][0] - pts[i][0];
    const x = (t - pts[i][0]) / h;
    const x2 = x * x;
    const x3 = x2 * x;
    return (2 * x3 - 3 * x2 + 1) * pts[i][1] + (x3 - 2 * x2 + x) * h * m[i] + (-2 * x3 + 3 * x2) * pts[i + 1][1] + (x3 - x2) * h * m[i + 1];
  };
}

/** A profile ([radius, height] from foot to top) as a curve of s in 0..1, a point every equal step. */
function curveOf(profile: Pairs): (s: number) => [number, number] {
  const n = profile.length;
  const R = table(profile.map((p, i) => [i / (n - 1), p[0]] as const));
  const Y = table(profile.map((p, i) => [i / (n - 1), p[1]] as const));
  return (s) => {
    const c = clamp(s, 0, 1);
    return [Math.max(0, R(c)), Y(c)];
  };
}

/** Outline of a rounded rectangle: the radius at angle th of one with half-width ax (along x) and half-depth az. */
function squircle(th: number, ax: number, az: number, n = 4): number {
  return 1 / Math.pow(Math.pow(Math.abs(Math.sin(th)) / ax, n) + Math.pow(Math.abs(Math.cos(th)) / az, n), 1 / n);
}

// --- round pieces and what is cut from them -----------------------------------------------------------

interface CutSpec extends PartColorSpec {
  /** samples from the axis out to the crust */
  steps?: number;
  /** how far a break wanders from a straight cut: radians at radius rho (side 0 is the a0 face) */
  jag?: (rho: number, side: number) => number;
  /** rho and y in metres; edge is 0 at the axis and 1 at the crust */
  paint?: (rho: number, y: number, edge: number, side: number) => THREE.Color | null;
  crease?: (rho: number, y: number, edge: number) => number;
}

interface RoundSpec extends PartColorSpec {
  /** the arc kept, in radians as `turned` measures them (0 faces +Z, a quarter turn faces +X); default the whole round */
  a0?: number;
  a1?: number;
  segs?: number;
  rows?: number;
  /** the radius at angle th as a multiple of the profile's (a squircle, an uneven round) */
  outline?: (th: number) => number;
  /** metres added to [radius, height] at profile fraction s and angle th; r is the radius there */
  relief?: (s: number, th: number, r: number) => readonly [number, number];
  paint?: (s: number, th: number, p: THREE.Vector3) => THREE.Color | null;
  crease?: (s: number, th: number) => number;
  bevel?: (s: number, th: number) => number;
  /** the two faces where a piece was cut or broken from the round */
  cut?: CutSpec;
}

const NO_RELIEF = [0, 0] as const;

/**
 * A solid of revolution that can be a part of the round: a loaf and each wedge of it, a cheese with a
 * piece cut out and the piece, a broken cake, a square biscuit (with an `outline`). The profile runs from
 * the foot up the side and in over the top to the middle; the faces of a cut are filled and painted.
 */
function roundPiece(g: GearSculptor, profile: Pairs, spec: RoundSpec): void {
  const at = curveOf(profile);
  const whole = spec.a0 === undefined || spec.a1 === undefined;
  const a0 = spec.a0 ?? 0;
  const a1 = spec.a1 ?? TAU;
  const segs = spec.segs ?? 24;
  const rows = spec.rows ?? Math.max(8, (profile.length - 1) * 3);
  const jag = whole ? undefined : spec.cut?.jag;
  const ry = (s: number, th: number): [number, number] => {
    const [r0, y0] = at(s);
    const r1 = r0 * (spec.outline ? spec.outline(th) : 1);
    const d = spec.relief && r0 > 1e-6 ? spec.relief(s, th, r1) : NO_RELIEF;
    return [Math.max(0, r1 + d[0]), y0 + d[1]];
  };
  // where the profile swells it is rubbed, where it draws in it holds shade (as a turned piece does)
  const bulge = (s: number): number => {
    const h = 1 / rows;
    const r0 = at(s - h)[0];
    const r1 = at(s)[0];
    const r2 = at(s + h)[0];
    return (r1 - (r0 + r2) / 2) / Math.max(0.004, r1 * 0.12);
  };
  const { cut: _cut, ...surface } = spec;
  void _cut;
  g.patch(
    segs,
    rows,
    (u, v, out) => {
      const [r, y] = ry(v, lerp(a0, a1, u));
      let th = lerp(a0, a1, u);
      if (jag) th += jag(r, 0) * (1 - smoothstep(0, 0.35, u)) + jag(r, 1) * smoothstep(0.65, 1, u);
      out.set(Math.sin(th) * r, y, Math.cos(th) * r);
    },
    {
      plumMask: 0.15,
      ...surface,
      closeU: whole,
      paint: spec.paint ? (u, v, p) => spec.paint!(v, lerp(a0, a1, u), p) : undefined,
      crease: (u, v) => -clamp(Math.max(0, -bulge(v)) * 1.2, 0, 0.6) + (spec.crease ? spec.crease(v, lerp(a0, a1, u)) : 0),
      bevel: (u, v) => (spec.bevel ? spec.bevel(v, lerp(a0, a1, u)) : clamp(0.12 + Math.max(0, bulge(v)) * 1.5, 0.1, 0.9)),
    }
  );
  const cut = spec.cut;
  if (whole || !cut) return;
  const { jag: _jag, steps: _steps, paint: cutPaint, crease: cutCrease, ...face } = cut;
  void _jag;
  void _steps;
  for (const side of [0, 1]) {
    const thE = side ? a1 : a0;
    g.patch(
      rows,
      cut.steps ?? 6,
      (u, v, out) => {
        const [r, y] = ry(u, thE);
        const rho = r * v;
        const th = thE + (jag ? jag(rho, side) : 0);
        out.set(Math.sin(th) * rho, y, Math.cos(th) * rho);
      },
      {
        plumMask: 0.15,
        ...face,
        pos: spec.pos,
        rot: spec.rot,
        scale: spec.scale,
        flip: side === 0,
        paint: cutPaint ? (_u, v, p) => cutPaint(Math.hypot(p.x, p.z), p.y, v, side) : undefined,
        crease: cutCrease ? (_u, v, p) => cutCrease(Math.hypot(p.x, p.z), p.y, v) : undefined,
        bevel: (_u, v) => 0.1 + 0.6 * smoothstep(0.9, 1, v),
      }
    );
  }
}

// --- bodies swept along a spine: fish, hams, sausages, drumsticks ---------------------------------------

interface Section {
  /** middle of the section, its two axes (unit) and its half-sizes along them */
  c: V3;
  w: V3;
  h: V3;
  rw: number;
  rh: number;
}

interface SweepSpec extends PartColorSpec {
  nu?: number;
  nv?: number;
  /** share of the section's radius at angle a round it (0 at +w, a quarter turn at +h) and place t along it */
  shape?: (a: number, t: number) => number;
  paint?: (a: number, t: number, p: THREE.Vector3) => THREE.Color | null;
  crease?: (a: number, t: number) => number;
  bevel?: (a: number, t: number) => number;
}

/** A closed skin over the sections `section(t)` gives from t = 0 to 1; a half-size of 0 closes an end. */
function sweep(g: GearSculptor, section: (t: number) => Section, spec: SweepSpec): void {
  const s0 = section(0.4);
  const s1 = section(0.6);
  const along = new THREE.Vector3(s1.c[0] - s0.c[0], s1.c[1] - s0.c[1], s1.c[2] - s0.c[2]);
  const hand = new THREE.Vector3(s0.w[0], s0.w[1], s0.w[2]).cross(new THREE.Vector3(s0.h[0], s0.h[1], s0.h[2])).dot(along);
  g.patch(
    spec.nu ?? 14,
    spec.nv ?? 16,
    (u, v, out) => {
      const a = u * TAU;
      const k = section(v);
      const m = spec.shape ? spec.shape(a, v) : 1;
      const x = Math.cos(a) * k.rw * m;
      const y = Math.sin(a) * k.rh * m;
      out.set(k.c[0] + k.w[0] * x + k.h[0] * y, k.c[1] + k.w[1] * x + k.h[1] * y, k.c[2] + k.w[2] * x + k.h[2] * y);
    },
    {
      plumMask: 0.15,
      ...spec,
      closeU: true,
      flip: hand < 0,
      paint: spec.paint ? (u, v, p) => spec.paint!(u * TAU, v, p) : undefined,
      crease: spec.crease ? (u, v) => spec.crease!(u * TAU, v) : undefined,
      bevel: spec.bevel ? (u, v) => spec.bevel!(u * TAU, v) : () => 0.14,
    }
  );
}

interface Spine {
  c: V3;
  w: V3;
  h: V3;
  /** the way the spine runs here */
  s: V3;
}

/** Sections along a smooth path through `pts`, evenly spaced; `up` is kept as near each section's h axis as the path allows. */
function path(pts: readonly V3[], up: V3 = [0, 1, 0]): (t: number) => Spine {
  const curve = new THREE.CatmullRomCurve3(
    pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])),
    false,
    "centripetal"
  );
  curve.arcLengthDivisions = Math.max(60, pts.length * 12);
  const U = new THREE.Vector3(up[0], up[1], up[2]);
  const c = new THREE.Vector3();
  const s = new THREE.Vector3();
  const h = new THREE.Vector3();
  const w = new THREE.Vector3();
  return (t) => {
    const tt = clamp(t, 0, 1);
    curve.getPointAt(tt, c);
    curve.getTangentAt(tt, s);
    h.copy(U).addScaledVector(s, -U.dot(s)).normalize();
    w.crossVectors(h, s).normalize();
    return { c: [c.x, c.y, c.z], w: [w.x, w.y, w.z], h: [h.x, h.y, h.z], s: [s.x, s.y, s.z] };
  };
}

interface FaceSpec extends PartColorSpec {
  nu?: number;
  rings?: number;
  shape?: (a: number) => number;
  /** a round the section as in `sweep`; rho 0 at the middle .. 1 at the skin */
  paint?: (a: number, rho: number, p: THREE.Vector3) => THREE.Color | null;
  crease?: (a: number, rho: number) => number;
  /** look back along the spine instead of forward */
  back?: boolean;
}

/** The flat face where a swept body is cut across at section k: it looks along w x h (the way the spine runs). */
function cutAcross(g: GearSculptor, k: Section, spec: FaceSpec): void {
  g.patch(
    spec.nu ?? 20,
    spec.rings ?? 8,
    (u, v, out) => {
      const a = u * TAU;
      const m = (spec.shape ? spec.shape(a) : 1) * v;
      const x = Math.cos(a) * k.rw * m;
      const y = Math.sin(a) * k.rh * m;
      out.set(k.c[0] + k.w[0] * x + k.h[0] * y, k.c[1] + k.w[1] * x + k.h[1] * y, k.c[2] + k.w[2] * x + k.h[2] * y);
    },
    {
      plumMask: 0.15,
      ...spec,
      closeU: true,
      flip: !spec.back,
      paint: spec.paint ? (u, v, p) => spec.paint!(u * TAU, v, p) : undefined,
      crease: spec.crease ? (u, v) => spec.crease!(u * TAU, v) : undefined,
      bevel: (_u, v) => 0.1 + 0.55 * smoothstep(0.9, 1, v),
    }
  );
}

// --- what food is set down on ---------------------------------------------------------------------------

/**
 * A round board of planks running along Z, joined edge to edge, its top at y = h. Each plank is its own
 * piece with its own tone, so the joints are real.
 */
function plankDisc(g: GearSculptor, R: number, h: number, joints: readonly number[], color: string, seed: number): void {
  const xs = [-R, ...joints.map((j) => j * R), R];
  const tones = Array.from({ length: xs.length - 1 }, () => {
    const t = g.tone(color, 0.06);
    return [col(t), col(toneHex(t, -0.1)), col(toneHex(t, 0.07))] as const;
  });
  const plankOf = (x: number): number => {
    let k = 0;
    while (k < xs.length - 2 && x > xs[k + 1]) k++;
    return k;
  };
  // one round board, rounded at the rim; the planks are its paint, the joints are built below
  turned(
    g,
    [
      [R * 0.95, 0],
      [R * 0.995, 0.005],
      [R, h * 0.7],
      [R * 0.985, h],
      [R * 0.6, h + 0.0004],
      [0, h + 0.0004],
    ],
    {
      color,
      materialType: MAT_WOOD_Z,
      segs: 56,
      rows: 14,
      wobble: 0.012,
      plumMask: 0.25,
      paint: (_v, th, _y, r) => {
        const x = r * Math.sin(th);
        const z = r * Math.cos(th);
        const [T, D, L] = tones[plankOf(x)];
        // long streaks of grain, darker where hands and fat have got at it
        return T.clone().lerp(D, smoothstep(0.45, 0.8, vnoise(x * 60 + 7, z * 5, seed)) * 0.7).lerp(L, smoothstep(0.6, 0.9, vnoise(x * 40 + 3, z * 4, seed + 4)) * 0.6);
      },
    }
  );
  // the joints: a dark seam laid a hair proud, with a nail head at each end
  for (const j of joints) {
    const x = j * R;
    const zm = Math.sqrt(Math.max(0, R * R - x * x)) - 0.012;
    g.slab(0.0042, 0.0018, zm * 2, { color: g.tone(toneHex(color, -0.22), 0.03), materialType: MAT_WOOD_Z, pos: [x, h + 0.0006, 0], plumMask: 0.1 });
    for (const sz of [-1, 1]) g.rivet([x, h + 0.0016, sz * (zm - 0.02)], [0, 1, 0], 0.0042, { color: PAL.iron, materialType: MAT_METAL, plumMask: 0.1 });
  }
}

interface PlateSpec {
  R: number;
  H: number;
  foot: number;
  color: string;
  mat?: number;
  oval?: [number, number];
  segs?: number;
  wobble?: number;
  outside?: TurnedPaint;
  inside?: TurnedPaint;
  reliefOut?: (v: number, th: number) => number;
  reliefIn?: (v: number, th: number) => number;
  creaseIn?: (v: number, th: number, y: number) => number;
  pos?: V3;
}

/**
 * A dish, turned: a foot ring, a flaring wall, a rolled lip, and its inside drawn as a surface of its own
 * (a dish is seen from above, so the inside is the face that needs the paint). Returns the height of its floor.
 */
function plate(g: GearSculptor, o: PlateSpec): number {
  const { R, H, foot } = o;
  const wall = Math.max(0.006, R * 0.035);
  const fl = 0.013;
  const mid = lerp(foot, R, 0.6);
  const common = { color: o.color, materialType: o.mat ?? MAT_EARTH, segs: o.segs ?? 36, wobble: o.wobble ?? 0.005, oval: o.oval, plumMask: 0.2, pos: o.pos };
  turned(
    g,
    [
      [foot * 0.88, 0],
      [foot, 0.001],
      [foot * 1.01, 0.008],
      [foot * 0.95, 0.013],
      [mid, H * 0.5],
      [R * 0.975, H * 0.9],
      [R, H * 0.97],
      [R * 0.99, H],
      [R * 0.95, H * 0.98],
    ],
    { ...common, rows: 28, paint: o.outside, relief: o.reliefOut }
  );
  turned(
    g,
    [
      [0, fl],
      [foot * 0.8, fl + 0.0006],
      [mid - wall, H * 0.5 + wall * 0.5],
      [R * 0.957, H * 0.985],
    ],
    { ...common, rows: 18, flip: true, paint: o.inside, relief: o.reliefIn, crease: o.creaseIn }
  );
  return fl;
}

// --- string, leaves, seeds, salt ------------------------------------------------------------------------

/** Twisted hemp twine through points. */
function twine(g: GearSculptor, pts: readonly V3[], r = 0.0036, color: string = PAL.hemp): void {
  const twist = pts.length * 9;
  g.cord(pts, (t) => r * (1 + 0.16 * Math.sin(t * twist)), { color: g.tone(color, 0.04), bottomColor: toneHex(color, -0.1), materialType: MAT_HAIR, plumMask: 0.2, sides: 5, segs: Math.max(8, pts.length * 5) });
}

/** A knot in twine, with its two cut ends. */
function knot(g: GearSculptor, p: V3, r: number, out: V3, color: string = PAL.hemp): void {
  g.blob(p, [r * 1.7, r * 1.35, r * 1.6], { color: g.tone(color, 0.04), bottomColor: toneHex(color, -0.1), materialType: MAT_HAIR, plumMask: 0.2, segs: 6 });
  for (const sgn of [-1, 1]) {
    const side: V3 = [out[2] * sgn, 0, -out[0] * sgn];
    twine(
      g,
      [p, [p[0] + out[0] * r * 3 + side[0] * r * 3, p[1] + out[1] * r * 3 - r, p[2] + out[2] * r * 3 + side[2] * r * 3], [p[0] + out[0] * r * 5 + side[0] * r * 7, p[1] + out[1] * r * 5 - r * 4, p[2] + out[2] * r * 5 + side[2] * r * 7]],
      r * 0.62,
      color
    );
  }
}

/** A bay leaf lying from `root` toward angle `a` round the vertical, rising a little to its tip. */
function bayLeaf(g: GearSculptor, root: V3, a: number, len: number, rise = 0.1, width = 0.34): void {
  const tone = g.tone(FOOD.bay, 0.05);
  leaf(g, root, [Math.sin(a), rise, Math.cos(a)], [0, 1, 0], len, len * width, tone, { tip: FOOD.bayLight, curl: 0.1, thick: len * 0.022 });
  // the midrib, paler than the blade
  g.cord(
    [
      [root[0], root[1] + len * 0.026, root[2]],
      [root[0] + Math.sin(a) * len * 0.5, root[1] + len * (rise * 0.5 + 0.05), root[2] + Math.cos(a) * len * 0.5],
      [root[0] + Math.sin(a) * len * 0.93, root[1] + len * (rise * 0.93 + 0.1), root[2] + Math.cos(a) * len * 0.93],
    ],
    (t) => len * lerp(0.012, 0.004, t),
    { color: FOOD.bayLight, materialType: MAT_HAIR, plumMask: 0.1, sides: 4, segs: 6 }
  );
}

/** A sprig of rosemary lying from `from` to `to`: a woody stem and its needles in pairs. */
function rosemary(g: GearSculptor, from: V3, to: V3, pairs = 8): void {
  const d = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const len = d.length();
  d.normalize();
  const side = new THREE.Vector3(d.z, 0, -d.x).normalize();
  const mid: V3 = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2 + len * 0.05, (from[2] + to[2]) / 2];
  g.cord([from, mid, to], (t) => lerp(0.0042, 0.002, t), { color: PAL.oak, topColor: PAL.ash, materialType: MAT_ORGANIC, plumMask: 0.15, sides: 5, segs: 8 });
  for (let i = 0; i < pairs; i++) {
    const t = (i + 0.6) / pairs;
    const p: V3 = [lerp(from[0], to[0], t), lerp(from[1], to[1], t) + len * 0.05 * Math.sin(Math.PI * t), lerp(from[2], to[2], t)];
    const nl = len * lerp(0.2, 0.11, t);
    for (const sgn of [-1, 1]) {
      const lift = 0.25 + 0.5 * g.rnd();
      leaf(g, p, [d.x * 0.55 + side.x * sgn, lift, d.z * 0.55 + side.z * sgn], [0, 1, 0], nl, nl * 0.24, g.tone(FOOD.rosemary, 0.05), { tip: FOOD.bayLight, curl: 0.25, thick: nl * 0.05 });
    }
  }
}

/** A fig leaf lying flat with its middle lobe toward +Z (turned by `yaw`): five lobes, a notch at the stalk, pale veins. */
function figLeaf(g: GearSculptor, pos: V3, yaw: number, size: number, seed: number): void {
  const nu = 60;
  const step = TAU / nu;
  const lobes = [
    { a: 0, len: 1, w: 0.3 },
    { a: 9 * step, len: 0.86, w: 0.27 },
    { a: -9 * step, len: 0.9, w: 0.27 },
    { a: 18 * step, len: 0.56, w: 0.3 },
    { a: -18 * step, len: 0.52, w: 0.3 },
  ];
  const off = (th: number, a: number): number => Math.atan2(Math.sin(th - a), Math.cos(th - a));
  const outline = (th: number): number => {
    let r = 0.36 * (1 - 0.8 * Math.exp(-Math.pow(off(th, Math.PI) / 0.34, 2)));
    for (const l of lobes) r += 0.64 * l.len * Math.exp(-Math.pow(off(th, l.a) / l.w, 2));
    return size * r * (1 + 0.05 * (ringNoise(th, 9, 0, seed) - 0.5));
  };
  const tone = g.tone(ITEM_PAL.leaf, 0.04);
  const G = col(tone);
  const DK = col(ITEM_PAL.leafDark);
  const VEIN = col(FOOD.bayLight).lerp(col(ITEM_PAL.pear), 0.35);
  g.patch(
    nu,
    7,
    (u, v, out) => {
      const th = (u - 0.5) * TAU;
      const r = outline(th) * v;
      // the blade is not flat: it dips between the veins and its edge waves
      const wave = Math.sin(th * 5 + seed) * 0.5 + 0.5;
      out.set(Math.sin(th) * r, 0.004 + size * (0.035 * v * v * wave + 0.012 * v * (1 - v)), Math.cos(th) * r);
    },
    {
      color: tone,
      materialType: MAT_HAIR,
      closeU: true,
      flip: true,
      thickness: 0.003,
      innerColor: toneHex(tone, -0.08),
      plumMask: 0.12,
      pos,
      rot: [0, yaw, 0],
      paint: (u, v) => {
        const th = (u - 0.5) * TAU;
        const c = G.clone().lerp(DK, 0.55 * (1 - v) + 0.3 * vnoise(Math.sin(th) * 7 * v + 3, Math.cos(th) * 7 * v, seed));
        // a vein down every lobe, and the side veins off them
        let vein = 0;
        for (const l of lobes) vein = Math.max(vein, Math.abs(off(th, l.a)) < step * 0.5 ? 1 : 0);
        c.lerp(VEIN, vein * (0.75 - 0.3 * v));
        return c;
      },
      bevel: (_u, v) => 0.12 + 0.5 * smoothstep(0.86, 1, v),
    }
  );
  // the stalk, from the notch
  const p = (z: number, y: number): V3 => placed({ pos, rot: [0, yaw, 0] }, [0, y, z]);
  g.cord([p(-size * 0.06, 0.006), p(-size * 0.2, 0.007), p(-size * 0.34, 0.005)], (t) => lerp(0.006, 0.004, t), { color: FOOD.bayLight, bottomColor: FOOD.bay, materialType: MAT_HAIR, plumMask: 0.12, sides: 5, segs: 8 });
}

/** Coarse salt: a few crystals at each of the given points. */
function saltAt(g: GearSculptor, pts: readonly V3[], size = 0.006): void {
  for (const p of pts) {
    const s = size * (0.7 + 0.6 * g.rnd());
    g.slab(s, s * 0.8, s, { color: g.tone(ITEM_PAL.salt, 0.03), materialType: MAT_EARTH, pos: [p[0], p[1] + s * 0.4, p[2]], rot: [g.rnd() * 0.6, g.rnd() * 3, g.rnd() * 0.6], plumMask: 0.05, bevelBoost: 2 });
  }
}

// --- fish ----------------------------------------------------------------------------------------------

interface FinSpec {
  t0: number;
  t1: number;
  height: number;
  /** 1 on the back, -1 under the belly */
  side: 1 | -1;
  spines: number;
  /** how far the fin rakes back, as a share of its height */
  rake?: number;
  color: string;
  tip: string;
}

interface FishSpec {
  len: number;
  /** half the depth of the body (back to belly) at t from snout (0) to the root of the tail (1) */
  depth: Pairs;
  /** thickness as a share of depth */
  round: number;
  mat?: number;
  nu?: number;
  nv?: number;
  /** d is 1 along the back, 0 mid flank, -1 along the belly */
  paint: (d: number, t: number) => THREE.Color;
  crease?: (d: number, t: number) => number;
  /** the stretch of the body that shows its scales */
  scales?: readonly [number, number];
  tail: { len: number; spread: number; fork: number; color: string; tip: string };
  fins: readonly FinSpec[];
  eye: { t: number; d: number; r: number; iris: string };
}

interface FishOut {
  /** a point on the flank that faces up: t along, d from the back (1) to the belly (-1), lifted off the skin */
  on: (t: number, d: number, lift?: number) => V3;
}

/**
 * A fish lying on its flank, snout toward -X and back toward -Z, its underside on y = 0 (before `pl`):
 * the body, a forked tail, fins lying in the fish's own plane, an eye.
 */
function fish(g: GearSculptor, k: FishSpec, pl: Place): FishOut {
  const D = table(k.depth);
  const x0 = -k.len / 2;
  const T = (t: number): number => Math.max(0.001, D(t) * k.round);
  // lying on its side the underside stays down as the body thins toward the tail
  const cy = (t: number): number => T(t) + 0.002;
  const nu = k.nu ?? 24;
  const nv = k.nv ?? 48;
  const inScales = (t: number): number => (k.scales ? smoothstep(k.scales[0], k.scales[0] + 0.04, t) * (1 - smoothstep(k.scales[1] - 0.04, k.scales[1], t)) : 0);
  const lattice = (a: number, t: number): boolean => {
    const iu = Math.round((a / TAU) * nu);
    const iv = Math.round(t * nv);
    return (iu + iv) % 3 === 0 || (iu - iv + 3 * nv) % 3 === 0;
  };
  sweep(g, (t) => ({ c: [x0 + k.len * t, cy(t), 0], w: [0, 0, -1], h: [0, 1, 0], rw: Math.max(0.0005, D(t)), rh: T(t) }), {
    color: "#9a9a9a",
    materialType: k.mat ?? MAT_GLASS,
    nu,
    nv,
    plumMask: 0.15,
    ...pl,
    paint: (a, t) => {
      const c = k.paint(Math.cos(a), t);
      // scales: each one a lozenge with a dark edge
      if (inScales(t) > 0.5 && lattice(a, t)) c.multiplyScalar(0.8);
      return c;
    },
    crease: k.crease ? (a, t) => k.crease!(Math.cos(a), t) : undefined,
    bevel: (a, t) => 0.14 + (inScales(t) > 0.5 && !lattice(a, t) ? 0.4 : 0),
  });
  const on = (t: number, d: number, lift = 0): V3 => {
    const a = Math.acos(clamp(d, -1, 1));
    return [x0 + k.len * t, cy(t) + Math.sin(a) * (T(t) + lift), -Math.cos(a) * (D(t) + lift)];
  };

  // the tail: two lobes of rays from the narrow root
  const tl = k.tail;
  const TC = col(tl.color);
  const TT = col(tl.tip);
  const xr = x0 + k.len * 0.955;
  g.patch(
    12,
    5,
    (u, v, out) => {
      const side = u * 2 - 1;
      const reach = tl.len * (1 - tl.fork * (1 - Math.pow(Math.abs(side), 1.3)));
      out.set(xr + reach * v, 0.012 - 0.005 * v + 0.003 * Math.sin(u * 19) * v, side * tl.spread * lerp(0.2, 1, Math.pow(v, 0.8)));
    },
    {
      color: tl.color,
      materialType: k.mat ?? MAT_GLASS,
      thickness: 0.004,
      innerColor: toneHex(tl.color, -0.08),
      plumMask: 0.15,
      ...pl,
      paint: (u, v) => TC.clone().lerp(TT, smoothstep(0.3, 1, v) * 0.8).multiplyScalar(0.82 + 0.18 * Math.abs(Math.cos(u * Math.PI * 9))),
    }
  );

  for (const f of k.fins) {
    const FC = col(f.color);
    const FT = col(f.tip);
    const nuF = Math.max(6, f.spines * 2);
    g.patch(
      nuF,
      3,
      (u, v, out) => {
        const t = lerp(f.t0, f.t1, u);
        // tall at the front and sloping away behind, its edge notched between the spines
        const env = Math.pow(Math.sin(Math.PI * clamp(u * 0.88 + 0.1, 0, 1)), 0.6) * (1 - 0.5 * u);
        const reach = f.height * env * (0.8 + 0.2 * Math.abs(Math.cos(Math.PI * u * f.spines))) * v;
        out.set(x0 + k.len * t + (f.rake ?? 0.4) * reach, lerp(cy(t), 0.006, v), -f.side * (D(t) * 0.88 + reach));
      },
      {
        color: f.color,
        materialType: k.mat ?? MAT_GLASS,
        thickness: 0.003,
        innerColor: toneHex(f.color, -0.08),
        flip: f.side < 0,
        plumMask: 0.15,
        ...pl,
        paint: (u, v) => FC.clone().lerp(FT, smoothstep(0.2, 1, v) * 0.75).multiplyScalar(0.8 + 0.2 * Math.abs(Math.cos(Math.PI * u * f.spines))),
      }
    );
  }

  // the eye: a pale ring and a dark pupil, large as a fish's is
  const e = on(k.eye.t, k.eye.d, 0.0005);
  const r = k.eye.r;
  g.blob(placed(pl, e), [r, r * 0.5, r], { color: k.eye.iris, topColor: toneHex(k.eye.iris, 0.08), materialType: MAT_GLASS, segs: 8, rot: pl.rot, plumMask: 0.05 });
  g.blob(placed(pl, [e[0], e[1] + r * 0.32, e[2]]), [r * 0.55, r * 0.3, r * 0.55], { color: ITEM_PAL.ink, materialType: MAT_GLASS, segs: 7, rot: pl.rot, plumMask: 0.05 });
  return { on };
}

// --- the items ------------------------------------------------------------------------------------------

/** One hearth cake (or a broken part of one), its top blistered where the stone was hottest. */
function hearthCake(g: GearSculptor, pl: Place, R: number, seed: number, arc?: readonly [number, number]): void {
  const BASE = col(g.tone(FOOD.crustPale, 0.04));
  const TOAST = col(ITEM_PAL.crust);
  const DEEP = col(FOOD.crustDeep);
  const FLOUR = col(ITEM_PAL.flour);
  const CRUMB = col(ITEM_PAL.crumb);
  const H = 0.038;
  roundPiece(
    g,
    [
      [R * 0.82, 0],
      [R * 0.98, 0.008],
      [R, 0.022],
      [R * 0.93, 0.034],
      [R * 0.6, H],
      [R * 0.25, H + 0.001],
      [0, H],
    ],
    {
      color: FOOD.crustPale,
      materialType: MAT_EARTH,
      a0: arc?.[0],
      a1: arc?.[1],
      segs: arc ? 16 : 26,
      rows: 14,
      plumMask: 0.15,
      ...pl,
      outline: (th) => 1 + 0.09 * (ringNoise(th, 2.2, 0, seed) - 0.5),
      // risen unevenly: low domes where the dough bubbled
      relief: (s, th, r) => [0, 0.006 * smoothstep(0.35, 0.6, s) * (vnoise(Math.sin(th) * r * 30 + seed, Math.cos(th) * r * 30, seed) - 0.3)],
      paint: (s, _th, p) => {
        const c = BASE.clone();
        c.lerp(TOAST, smoothstep(0.4, 0.75, vnoise(p.x * 26 + seed, p.z * 26, seed + 1)) * 0.75);
        c.lerp(FLOUR, smoothstep(0.55, 0.85, vnoise(p.x * 15 + 9, p.z * 15, seed + 2)) * 0.5 * smoothstep(0.3, 0.5, s));
        // scorched where the edge lay on the stone
        return c.lerp(DEEP, (1 - smoothstep(0.05, 0.3, s)) * 0.75);
      },
      crease: (s, th) => 0.4 * smoothstep(0.6, 0.85, ringNoise(th, 3, s * 4, seed + 5)) * smoothstep(0.3, 0.5, s),
      cut: {
        color: ITEM_PAL.crumb,
        materialType: MAT_SKIN_CLAY,
        steps: 7,
        plumMask: 0.1,
        jag: (rho, side) => (0.09 * (vnoise(rho * 55, side * 9 + seed, seed) - 0.5) * 0.02) / Math.max(0.02, rho),
        // a close pale crumb, the crust a brown line round it
        paint: (rho, y, edge) => CRUMB.clone().lerp(FLOUR, vnoise(rho * 90, y * 90, seed) * 0.5).lerp(TOAST, Math.max(smoothstep(0.86, 1, edge), smoothstep(H * 0.8, H, y), 1 - smoothstep(0, H * 0.2, y)) * 0.8),
      },
    }
  );
  if (arc) return;
  // blisters, charred
  for (let i = 0; i < 7; i++) {
    const a = g.rnd() * TAU;
    const d = R * 0.72 * Math.sqrt(g.rnd());
    const s = R * (0.07 + 0.09 * g.rnd());
    g.blob(placed(pl, [Math.sin(a) * d, H + 0.0015, Math.cos(a) * d]), [s, 0.0045, s * (0.7 + 0.3 * g.rnd())], { color: g.tone(FOOD.crustDeep, 0.05), topColor: FOOD.char, materialType: MAT_EARTH, segs: 7, rot: [pl.rot[0], pl.rot[1] + a, pl.rot[2]], plumMask: 0.1 });
  }
}

/** A square army biscuit, baked twice: browned at its edges and corners, pricked through in rows. */
function biscuit(g: GearSculptor, pl: Place, half: number, seed: number): void {
  const tone = g.tone(ITEM_PAL.crumb, 0.03);
  const PALE = col(tone);
  const BROWN = col(g.tone(ITEM_PAL.crust, 0.04));
  const DEEP = col(ITEM_PAL.crustDark);
  const H = 0.03;
  roundPiece(
    g,
    [
      [0.955, 0],
      [1, 0.005],
      [1, H * 0.78],
      [0.965, H],
      [0.6, H + 0.0012],
      [0.25, H + 0.0016],
      [0, H + 0.0016],
    ],
    {
      color: tone,
      materialType: MAT_EARTH,
      segs: 40,
      rows: 16,
      plumMask: 0.15,
      ...pl,
      outline: (th) => squircle(th, half, half, 5.5) * (1 + 0.012 * (ringNoise(th, 5, 0, seed) - 0.5)),
      paint: (s, th, p) => {
        const reach = Math.max(Math.abs(p.x), Math.abs(p.z)) / half;
        const corner = squircle(th, 1, 1, 5.5) - 1;
        const c = PALE.clone().lerp(BROWN, clamp(smoothstep(0.55, 1, reach) * 0.85 + corner * 1.6 + (vnoise(p.x * 30 + seed, p.z * 30, seed) - 0.5) * 0.35, 0, 1));
        return c.lerp(DEEP, clamp(smoothstep(0.9, 1.02, reach) * 0.5 + corner * 2.2, 0, 0.75) * (s < 0.55 ? 1 : 0.8));
      },
    }
  );
  // the docker's holes, three rows of three
  for (let i = -1; i <= 1; i++) {
    for (let j = -1; j <= 1; j++) {
      g.blob(placed(pl, [i * half * 0.5, H + 0.0008, j * half * 0.5]), [0.0072, 0.0024, 0.0072], { color: FOOD.crustDeep, topColor: FOOD.char, materialType: MAT_EARTH, segs: 6, rot: pl.rot, plumMask: 0.05 });
    }
  }
}

/** A roasted dormouse on its skewer (the skewer runs along local X through the middle of it). */
function dormouse(g: GearSculptor, pl: Place, seed: number, k = 1): void {
  const q = (p: V3): V3 => placed(pl, [p[0] * k, p[1] * k, p[2] * k]);
  const R3 = (a: number, b: number, c: number): V3 => [a * k, b * k, c * k];
  const tone = g.tone(FOOD.roast, 0.05);
  const SKIN = col(tone);
  const DARK = col(FOOD.roastDark);
  const GLAZE = col(FOOD.roastGlaze);
  const part = { materialType: MAT_GLASS, plumMask: 0.15, rot: pl.rot } as const;
  // plump body, fattest behind the middle
  sweep(g, (t) => ({ c: [lerp(-0.044, 0.04, t), 0.002, 0], w: [0, 0, -1], h: [0, 1, 0], rw: 0.032 * Math.pow(Math.sin(Math.PI * clamp(t * 0.94 + 0.03, 0, 1)), 0.55) * lerp(1.08, 0.86, t), rh: 0.03 * Math.pow(Math.sin(Math.PI * clamp(t * 0.94 + 0.03, 0, 1)), 0.55) * lerp(1.08, 0.86, t) }), {
    color: tone,
    materialType: MAT_GLASS,
    nu: 12,
    nv: 10,
    plumMask: 0.15,
    ...pl,
    scale: [k, k, k],
    // honey glaze pale along the back, the skin dark where the fire caught the flanks
    paint: (a, t, p) => SKIN.clone().lerp(GLAZE, Math.pow(Math.max(0, Math.sin(a)), 3) * 0.8).lerp(DARK, Math.max(0, -Math.sin(a)) * 0.6 + smoothstep(0.55, 0.9, vnoise(p.x * 60 + seed, p.z * 60, seed)) * 0.45 + (1 - smoothstep(0, 0.2, t)) * 0.3),
  });
  // head, snout, ears
  g.blob(q([0.05, 0.003, 0]), R3(0.021, 0.0175, 0.018), { ...part, color: tone, topColor: FOOD.roastGlaze, bottomColor: FOOD.roastDark, segs: 9 });
  g.blob(q([0.069, -0.001, 0]), R3(0.011, 0.0085, 0.0085), { ...part, color: FOOD.roastDark, topColor: tone, segs: 7 });
  for (const sz of [-1, 1]) g.blob(q([0.047, 0.018, sz * 0.012]), R3(0.0045, 0.008, 0.0065), { ...part, color: FOOD.roastDark, segs: 6 });
  // haunches and forepaws drawn up tight
  for (const [x, r] of [
    [-0.022, 0.0135],
    [0.026, 0.0095],
  ] as const) {
    for (const sz of [-1, 1]) g.blob(q([x, -0.016, sz * 0.021]), R3(r * 1.25, r, r), { ...part, color: FOOD.roastDark, topColor: tone, segs: 7 });
  }
  // the tail, curled round against the flank
  g.cord([q([-0.043, 0.004, 0]), q([-0.06, 0.008, 0.008]), q([-0.056, 0.014, 0.024]), q([-0.036, 0.016, 0.031])], (t) => k * lerp(0.0062, 0.0026, t), { color: FOOD.roastDark, topColor: tone, materialType: MAT_GLASS, plumMask: 0.15, sides: 5, segs: 10 });
  // poppy seed, stuck in the honey along the back
  for (let i = 0; i < 9; i++) {
    const t = 0.16 + 0.68 * g.rnd();
    const a = (g.rnd() - 0.5) * 1.5;
    const rr = 0.031 * Math.pow(Math.sin(Math.PI * (t * 0.94 + 0.03)), 0.55) * lerp(1.08, 0.86, t);
    g.blob(q([lerp(-0.044, 0.04, t), 0.002 + Math.cos(a) * rr, Math.sin(a) * rr]), R3(0.0034, 0.0026, 0.003), { color: FOOD.poppy, materialType: MAT_EARTH, segs: 4, plumMask: 0.05 });
  }
}

/** An oyster on the half shell: the rough cupped valve, its pearly inside, and (unless `empty`) the oyster. */
function oyster(g: GearSculptor, pl: Place, L: number, W: number, seed: number, empty = false): void {
  const nu = 30;
  const depth = empty ? 0.012 : 0.03;
  // a teardrop, narrow at the hinge (-Z), with a frilled edge
  const outline = (th: number): [number, number] => {
    const k = 0.45 + 0.55 * Math.sqrt((1 + Math.cos(th)) / 2);
    const frill = 1 + 0.06 * Math.sin(th * 9 + seed) + 0.07 * (ringNoise(th, 4, 0, seed) - 0.5);
    return [W * Math.sin(th) * k * frill, (L / 2) * Math.cos(th) * frill];
  };
  const cup = (v: number, th: number): number => 0.002 + depth * v * v * (0.8 + 0.2 * Math.cos(th)) + 0.005 * v * v * v * Math.sin(th * 9 + seed);
  const tone = g.tone(mixHexLocal(ITEM_PAL.oyster, "#5d564b", 0.55), 0.05);
  const SHELL = col(tone);
  const BAND = col("#3f372d").lerp(col(ITEM_PAL.olive), 0.18);
  const CHALK = col(mixHexLocal(ITEM_PAL.salt, "#8a8478", 0.35));
  // outside: layer on layer of growth, each a ridge
  g.patch(
    nu,
    8,
    (u, v, out) => {
      const th = (u - 0.5) * TAU;
      const [x, z] = outline(th);
      out.set(x * v, cup(v, th) - 0.0035 * Math.abs(Math.sin(v * 13)), z * v);
    },
    {
      color: tone,
      materialType: MAT_EARTH,
      closeU: true,
      thickness: 0.007,
      innerColor: "#5a5a50",
      plumMask: 0.2,
      ...pl,
      paint: (u, v) => SHELL.clone().lerp(BAND, (0.5 + 0.5 * Math.sin(v * 26 + seed)) * 0.55 + 0.25 * ringNoise((u - 0.5) * TAU, 3, v * 3, seed)).lerp(CHALK, smoothstep(0.84, 1, v) * 0.5 + 0.35 * smoothstep(0.55, 0.8, vnoise(u * 11 + seed, v * 9, seed)) * smoothstep(0.3, 0.7, v)),
      crease: (_u, v) => -0.45 * Math.pow(Math.abs(Math.cos(v * 13)), 6),
      bevel: (_u, v) => 0.15 + 0.7 * smoothstep(0.85, 1, v),
    }
  );
  // inside: mother of pearl, the scar where the muscle held, a grey-green stain toward the lip
  const PEARL = col("#98a09a");
  const SHADE = col("#4f5a56");
  const MINT = col(ITEM_PAL.glassLight);
  const LIP = col("#3f3f33");
  g.patch(
    nu,
    7,
    (u, v, out) => {
      const th = (u - 0.5) * TAU;
      const [x, z] = outline(th);
      const vv = v * 0.9;
      out.set(x * vv, cup(vv, th) + 0.0076, z * vv);
    },
    {
      color: FOOD.nacreShade,
      materialType: MAT_EARTH,
      closeU: true,
      flip: true,
      plumMask: 0.1,
      ...pl,
      paint: (_u, v, p) => {
        const c = PEARL.clone().lerp(MINT, vnoise(p.x * 30 + seed, p.z * 30, seed) * 0.35).lerp(SHADE, (1 - v) * 0.6 + 0.15);
        if (empty) c.lerp(SHADE, Math.exp(-(Math.pow((p.x - W * 0.2) / (W * 0.25), 2) + Math.pow((p.z - L * 0.05) / (L * 0.12), 2))) * 0.7);
        return c.lerp(LIP, smoothstep(0.82, 1, v) * 0.75);
      },
      bevel: (_u, v) => 0.2 + 0.5 * smoothstep(0.9, 1, v),
    }
  );
  if (empty) return;
  // the oyster: plump and pale in the middle, its frilled mantle darker round it
  const MEAT = col("#c3b9a0");
  const MANTLE = col("#625e50");
  orb(g, placed(pl, [0, 0.019, L * 0.06]), [W * 0.6, 0.014, L * 0.29], {
    color: "#c3b9a0",
    materialType: MAT_GLASS,
    nu: 18,
    nv: 9,
    rot: pl.rot,
    plumMask: 0.1,
    bump: (th, ph) => 0.1 * Math.sin(th * 7 + seed) * Math.sin(Math.PI * ph) * (ph < 0.6 ? 1 : 0.3) + 0.08 * (ringNoise(th, 3, ph * 3, seed) - 0.5),
    paint: (th, ph) => MEAT.clone().lerp(MANTLE, (1 - smoothstep(0.45, 0.72, ph)) * (0.7 + 0.3 * Math.sin(th * 14))).lerp(col(ITEM_PAL.egg), smoothstep(0.8, 1, ph) * 0.6),
  });
}

export const KITCHEN: ItemSet = {
  // Panis quadratus, the loaf of the Pompeian bakeries: round, scored into eight wedges to break by hand,
  // a string tied round its waist to carry it home by, on the baker's board.
  bread: {
    view: { yaw: 0.5, pitch: 0.62 },
    build: (g) => {
      const TOP = 0.028;
      plankDisc(g, 0.255, TOP, [-0.36, 0.3], mixHexLocal(PAL.ash, "#6b5a45", 0.4), 4);
      const PALE = col(ITEM_PAL.crumb);
      const FLOUR = col(ITEM_PAL.flour);
      const DEEP = col(FOOD.crustDeep);
      const profile: Pairs = [
        [0.15, 0],
        [0.177, 0.01],
        [0.187, 0.03],
        [0.174, 0.047],
        [0.186, 0.064],
        [0.172, 0.087],
        [0.138, 0.105],
        [0.085, 0.115],
        [0.035, 0.114],
        [0, 0.112],
      ];
      for (let k = 0; k < 8; k++) {
        const a0 = (k / 8) * TAU + 0.2;
        const a1 = a0 + TAU / 8;
        const TONE = col(g.tone(mixHexLocal(ITEM_PAL.crust, "#85684c", 0.25), 0.05));
        const DARK = col(g.tone(ITEM_PAL.crustDark, 0.04));
        const across = (th: number): number => (th - a0) / (a1 - a0);
        // 1 in the knife's score between two wedges, 0 on the crown of the wedge
        const score = (th: number): number => 1 - smoothstep(0, 0.17, Math.min(across(th), 1 - across(th)));
        roundPiece(g, profile, {
          color: ITEM_PAL.crust,
          materialType: MAT_EARTH,
          a0,
          a1,
          segs: 12,
          rows: 26,
          plumMask: 0.15,
          pos: [0, TOP, 0],
          relief: (s, th) => {
            const q = score(th);
            const top = smoothstep(0.42, 0.62, s);
            const mid = 1 - smoothstep(0.86, 1, s);
            const crown = Math.sin(Math.PI * across(th));
            return [-0.02 * q * smoothstep(0.2, 0.45, s) * (1 - top), (-0.05 * q + 0.016 * crown) * top * mid - 0.012 * (1 - mid)];
          },
          paint: (s, th, p) => {
            const q = score(th);
            const top = smoothstep(0.42, 0.62, s);
            const crown = Math.sin(Math.PI * across(th));
            const c = TONE.clone();
            // the crowns took the heat; the scores opened in the oven and stayed pale
            c.lerp(DARK, clamp(crown * top * 0.6 + (vnoise(p.x * 24, p.z * 24, 3) - 0.45) * 0.6, 0, 0.85));
            c.lerp(PALE, q * q * 0.8 * smoothstep(0.3, 0.5, s));
            c.lerp(FLOUR, smoothstep(0.55, 0.82, vnoise(p.x * 13 + 5, p.z * 13, 8)) * top * 0.5);
            // the foot baked hard on the oven floor; the string's groove kept its shade
            c.lerp(DEEP, (1 - smoothstep(0.03, 0.2, s)) * 0.7);
            return c.multiplyScalar(1 - 0.22 * Math.exp(-Math.pow((s - 0.33) / 0.05, 2)));
          },
          crease: (s, th) => -0.6 * Math.pow(score(th), 3) * smoothstep(0.3, 0.5, s) + 0.4 * smoothstep(0.6, 0.85, vnoise(Math.sin(th) * 4 + 2, s * 9, 5)) * smoothstep(0.5, 0.7, s) * (1 - score(th)),
        });
      }
      // the string, drawn tight into its groove and knotted
      const sy = TOP + 0.047;
      g.ring([0, sy, 0], [0, 1, 0], 0.1765, 0.0042, { color: g.tone(PAL.hemp, 0.03), bottomColor: PAL.hempDark, materialType: MAT_HAIR, plumMask: 0.2, sides: 5, segs: 44 });
      const ka = -0.42;
      knot(g, [Math.sin(ka) * 0.183, sy, Math.cos(ka) * 0.183], 0.0058, [Math.sin(ka), -0.4, Math.cos(ka)]);
      // crumbs and a dusting of flour on the board
      for (let i = 0; i < 9; i++) {
        const a = -1.3 + g.rnd() * 2.2;
        const d = 0.2 + g.rnd() * 0.04;
        const s = 0.004 + g.rnd() * 0.005;
        g.blob([Math.sin(a) * d, TOP + s * 0.5, Math.cos(a) * d], [s, s * 0.7, s * 0.85], { color: g.tone(ITEM_PAL.crumb, 0.05), materialType: MAT_EARTH, segs: 5, plumMask: 0.05 });
      }
    },
  },

  // Far cakes of the first Romans: unleavened emmer dough slapped on a hot hearth stone, blistered and
  // scorched; one broken to show its close pale crumb.
  spelt_cake: {
    view: { yaw: 0.45, pitch: 0.62 },
    build: (g) => {
      const TOP = 0.05;
      const STONE = col(ITEM_PAL.basalt);
      const STONE_D = col(ITEM_PAL.basaltDark);
      const ASH = col(FOOD.ash);
      const SOOT = col(FOOD.char);
      roundPiece(
        g,
        [
          [0.9, 0],
          [0.985, 0.012],
          [1, 0.03],
          [0.97, 0.044],
          [0.9, TOP],
          [0.5, TOP + 0.002],
          [0, TOP + 0.002],
        ],
        {
          color: ITEM_PAL.basalt,
          materialType: MAT_EARTH,
          segs: 40,
          rows: 20,
          plumMask: 0.3,
          outline: (th) => squircle(th, 0.265, 0.21, 3.2) * (1 + 0.1 * (ringNoise(th, 2.6, 0, 3) - 0.5)),
          // hewn, not sawn: the top is level but pitted
          relief: (s, th, r) => [0.006 * (ringNoise(th, 7, s * 5, 2) - 0.5) * (1 - smoothstep(0.5, 0.7, s)), 0.004 * smoothstep(0.55, 0.7, s) * (vnoise(Math.sin(th) * r * 26, Math.cos(th) * r * 26, 7) - 0.5)],
          paint: (s, th, p) => {
            const c = STONE.clone().lerp(STONE_D, vnoise(p.x * 14, p.z * 14 + p.y * 30, 4) * 0.8);
            // wood ash swept to the edges of the top, soot where the fire licked up the sides
            c.lerp(ASH, smoothstep(0.55, 0.7, s) * smoothstep(0.4, 0.75, vnoise(p.x * 9 + 2, p.z * 9, 9)) * 0.75);
            return c.lerp(SOOT, (1 - smoothstep(0.1, 0.5, s)) * (0.4 + 0.5 * ringNoise(th, 3, 0, 5)));
          },
          crease: (s, th) => 0.35 * smoothstep(0.55, 0.7, s) * smoothstep(0.55, 0.8, ringNoise(th, 4, s * 6, 12)),
        }
      );
      const flat: V3 = [0, 0, 0];
      hearthCake(g, { pos: [-0.085, TOP + 0.002, -0.05], rot: flat }, 0.1, 3);
      // the second leans on the first
      hearthCake(g, { pos: [0.075, TOP + 0.02, -0.035], rot: [0, 0.6, -0.17] }, 0.098, 7);
      // the third broken across: one half on the stack, one on the stone
      hearthCake(g, { pos: [-0.07, TOP + 0.041, -0.015], rot: [0.02, 0.25, 0.02] }, 0.096, 11, [Math.PI * 0.5, Math.PI * 1.5]);
      hearthCake(g, { pos: [0.03, TOP + 0.002, 0.075], rot: [0, -0.35, 0] }, 0.096, 11, [Math.PI * 1.5, Math.PI * 2.5]);
      // crumbs from the break, and two coals raked out with the cakes
      for (let i = 0; i < 6; i++) {
        const s = 0.004 + g.rnd() * 0.004;
        g.blob([-0.03 + g.rnd() * 0.12, TOP + 0.003 + s * 0.5, 0.04 + g.rnd() * 0.06], [s, s * 0.7, s], { color: g.tone(ITEM_PAL.crumb, 0.05), materialType: MAT_EARTH, segs: 5, plumMask: 0.05 });
      }
      for (const [x, z, s] of [
        [0.2, 0.11, 0.016],
        [0.165, 0.14, 0.011],
        [-0.21, 0.1, 0.013],
      ] as const) {
        g.box(s * 1.6, s, s * 1.2, s * 0.25, { color: g.tone(FOOD.char, 0.03), topColor: FOOD.ash, materialType: MAT_EARTH, pos: [x, TOP + s * 0.5, z], rot: [0.2, x * 9, 0.1], plumMask: 0.1 });
      }
    },
  },

  // Buccellatum, the legion's marching bread: square biscuits baked twice until they ring, pricked so they
  // dry right through, a ration of them corded together for the pack.
  hard_tack_buccellatum: {
    view: { yaw: 0.6, pitch: 0.52 },
    build: (g) => {
      const half = 0.112;
      const H = 0.0316;
      const n = 4;
      for (let k = 0; k < n; k++) {
        biscuit(g, { pos: [(g.rnd() - 0.5) * 0.012, 0.004 + k * H, (g.rnd() - 0.5) * 0.012], rot: [0, (g.rnd() - 0.5) * 0.2, 0] }, half, 3 + k * 4);
      }
      const top = 0.004 + n * H;
      // one more, leant against the bundle to show its face
      biscuit(g, { pos: [0.015, 0.105, 0.134], rot: [1.12, 0, 0.04] }, half, 23);
      // hemp cord both ways round the bundle, knotted on top
      const e = half + 0.008;
      const run = (x: number, y: number, along: boolean): V3 => (along ? [x, y, 0.012] : [-0.014, y, x]);
      for (const along of [true, false]) {
        twine(
          g,
          [
            run(-e - 0.001, 0.004, along),
            run(-e - 0.002, top * 0.5, along),
            run(-e + 0.002, top - 0.006, along),
            run(-e + 0.014, top + 0.004, along),
            run(-half * 0.5, top + 0.0055, along),
            run(0, top + 0.006, along),
            run(half * 0.5, top + 0.0055, along),
            run(e - 0.014, top + 0.004, along),
            run(e - 0.002, top - 0.006, along),
            run(e + 0.002, top * 0.5, along),
            run(e + 0.001, 0.004, along),
          ],
          0.0048
        );
      }
      const kp: V3 = [-0.014, top + 0.011, 0.012];
      g.blob(kp, [0.012, 0.008, 0.011], { color: g.tone(PAL.hemp, 0.03), bottomColor: PAL.hempDark, materialType: MAT_HAIR, segs: 7, plumMask: 0.2 });
      // the bow: two loops and two ends
      for (const sgn of [-1, 1]) {
        twine(
          g,
          [kp, [kp[0] + sgn * 0.03, kp[1] + 0.012, kp[2] + 0.02], [kp[0] + sgn * 0.056, kp[1] + 0.004, kp[2] + 0.03], [kp[0] + sgn * 0.036, kp[1] - 0.002, kp[2] + 0.008], kp],
          0.004
        );
        twine(g, [kp, [kp[0] + sgn * 0.025, kp[1] - 0.004, kp[2] - 0.028], [kp[0] + sgn * 0.045, kp[1] - 0.005, kp[2] - 0.06]], 0.004);
      }
      // crumbs knocked off the corners
      for (let i = 0; i < 7; i++) {
        const s = 0.004 + g.rnd() * 0.004;
        g.blob([-0.16 + g.rnd() * 0.3, s * 0.5, 0.17 + g.rnd() * 0.06], [s, s * 0.7, s], { color: g.tone(ITEM_PAL.crumb, 0.05), materialType: MAT_EARTH, segs: 5, plumMask: 0.05 });
      }
    },
  },

  // Libum, the little cake offered to the household gods: cheese and flour, baked on bay leaves, honey
  // poured over it hot and sesame scattered in the honey.
  sesame_bread_roll: {
    view: { yaw: 0.5, pitch: 0.56 },
    build: (g) => {
      const fl = plate(g, {
        R: 0.215,
        H: 0.034,
        foot: 0.1,
        color: ITEM_PAL.buff,
        outside: claySkin(ITEM_PAL.buff, { dark: ITEM_PAL.buffDark, seed: 5 }),
        inside: claySkin(ITEM_PAL.buff, { dark: ITEM_PAL.buffDark, seed: 6, bands: [{ y0: 0.0275, y1: 0.031, color: ITEM_PAL.samian }] }),
      });
      // the bay leaves it was baked on, their tips out past the cake
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * TAU + 0.35 + (g.rnd() - 0.5) * 0.2;
        bayLeaf(g, [Math.sin(a) * 0.045, fl + 0.003, Math.cos(a) * 0.045], a, 0.165 + g.rnd() * 0.02, 0.1);
      }
      const y0 = fl + 0.009;
      const profile: Pairs = [
        [0.088, 0],
        [0.112, 0.012],
        [0.12, 0.04],
        [0.108, 0.072],
        [0.074, 0.097],
        [0.032, 0.108],
        [0, 0.109],
      ];
      const CRUST = col(FOOD.golden);
      const DARK = col(FOOD.goldenDark);
      const PALE = col(FOOD.crustPale);
      roundPiece(g, profile, {
        color: FOOD.golden,
        materialType: MAT_EARTH,
        segs: 30,
        rows: 20,
        plumMask: 0.15,
        pos: [0, y0, 0],
        outline: (th) => 1 + 0.04 * (ringNoise(th, 2.4, 0, 7) - 0.5),
        // it split as it rose: three cracks across the crown
        relief: (s, th) => [0, -0.006 * smoothstep(0.55, 0.8, s) * Math.pow(Math.abs(Math.cos(th * 1.5 + 0.4)), 24)],
        paint: (s, th, p) => CRUST.clone().lerp(DARK, clamp((vnoise(p.x * 20, p.z * 20, 6) - 0.4) * 0.9 + smoothstep(0.75, 1, s) * 0.3, 0, 0.8)).lerp(PALE, (1 - smoothstep(0.05, 0.3, s)) * 0.6 + 0.8 * smoothstep(0.55, 0.8, s) * Math.pow(Math.abs(Math.cos(th * 1.5 + 0.4)), 24)),
      });
      // the honey: a cap over the crown, run down the sides in tongues
      const curve = curveOf(profile);
      const HONEYC = mixHexLocal(ITEM_PAL.honey, "#5a3518", 0.72);
      const HONEY = col(HONEYC);
      const HONEY_L = col(mixHexLocal(FOOD.honeyLight, "#8c5f2e", 0.6));
      const HONEY_D = col(mixHexLocal(HONEYC, FOOD.garumLight, 0.45));
      const tongue = (th: number): number => 0.5 + 0.5 * Math.sin(th * 3 + 0.8 + 0.9 * Math.sin(th * 2));
      g.patch(
        40,
        12,
        (u, v, out) => {
          const th = u * TAU;
          // from the lowest reach of each tongue up to the crown
          const sLow = lerp(0.68, 0.58, tongue(th));
          const [r, y] = curve(lerp(sLow, 1, v));
          const k = 1 + 0.04 * (ringNoise(th, 2.4, 0, 7) - 0.5);
          const lift = 0.004 + 0.003 * Math.sin(Math.PI * Math.min(1, v * 3));
          out.set(Math.sin(th) * (r * k + lift * (1 - v)), y0 + y + lift * v, Math.cos(th) * (r * k + lift * (1 - v)));
        },
        {
          color: HONEYC,
          materialType: MAT_GLASS,
          closeU: true,
          plumMask: 0.15,
          paint: (u, v) => HONEY.clone().lerp(HONEY_D, (1 - smoothstep(0, 0.35, v)) * 0.6).lerp(HONEY_L, smoothstep(0.5, 1, v) * 0.55 + 0.35 * Math.pow(Math.max(0, Math.cos(u * TAU - 0.9)), 6)),
          bevel: (_u, v) => 0.15 + 0.5 * (1 - smoothstep(0, 0.12, v)),
        }
      );
      // sesame, thick on the crown and thinning down the sides
      for (let i = 0; i < 46; i++) {
        const s = 1 - 0.5 * Math.pow(g.rnd(), 0.8);
        const th = g.rnd() * TAU;
        const [r, y] = curve(s);
        g.blob([Math.sin(th) * (r + 0.006), y0 + y + 0.0065, Math.cos(th) * (r + 0.006)], [0.0068, 0.0028, 0.004], { color: g.tone(ITEM_PAL.egg, 0.04), bottomColor: ITEM_PAL.wheat, materialType: MAT_EARTH, segs: 5, rot: [0, g.rnd() * 3, (1 - s) * 1.2 * Math.sin(th)], plumMask: 0.05 });
      }
      // honey pooled on the leaves
      for (const [a, d, s] of [
        [0.9, 0.128, 0.022],
        [2.6, 0.125, 0.017],
        [4.4, 0.13, 0.02],
        [5.6, 0.126, 0.014],
      ] as const) {
        g.blob([Math.sin(a) * d, fl + 0.012, Math.cos(a) * d], [s, 0.004, s * 0.75], { color: ITEM_PAL.honey, topColor: FOOD.honeyLight, materialType: MAT_GLASS, segs: 8, rot: [0, a, 0], plumMask: 0.1 });
      }
    },
  },

  // Lucanicae, the smoked sausages the legions brought home from Lucania: a string of fat links tied off
  // with twine, coiled on the butcher's board.
  lucanian_sausage: {
    view: { yaw: 0.45, pitch: 0.66 },
    build: (g) => {
      const TOP = 0.03;
      // the board: three planks along Z on two cleats
      const widths = [0.15, 0.17, 0.145];
      let x = -(widths[0] + widths[1] + widths[2]) / 2;
      for (let k = 0; k < 3; k++) {
        const tone = g.tone(mixHexLocal(PAL.ash, "#6b6055", 0.45), 0.05);
        g.box(widths[k] - 0.003, 0.018, 0.4 - (k === 1 ? 0 : 0.012 + 0.01 * k), 0.005, { color: tone, topColor: toneHex(tone, 0.06), bottomColor: PAL.oakDark, materialType: MAT_WOOD_Z, pos: [x + widths[k] / 2, TOP - 0.009, k === 1 ? 0 : 0.004 * k], plumMask: 0.25 });
        x += widths[k];
      }
      for (const z of [-0.13, 0.13]) g.box(0.42, 0.012, 0.045, 0.004, { color: g.tone(PAL.oakDark, 0.04), materialType: MAT_ORGANIC, pos: [0, 0.006, z], plumMask: 0.3 });
      // the coil: once round on the board, then up and round again on top of itself
      const R = 0.03;
      const pts: V3[] = [];
      const turns = 1.82;
      for (let i = 0; i <= 72; i++) {
        const q = (i / 72) * turns;
        const up = smoothstep(0.68, 1, q);
        const rad = lerp(0.142, 0.09, up) - 0.014 * Math.max(0, q - 1.1);
        const a = 0.9 + q * TAU;
        pts.push([Math.sin(a) * rad, TOP + R + 0.001 + 0.037 * up, Math.cos(a) * rad]);
      }
      const way = path(pts);
      const n = 10;
      const SMOKE_D = col(FOOD.smokeDark);
      const SMOKE_L = col(FOOD.smokeLight);
      const FAT = col(ITEM_PAL.fat);
      for (let i = 0; i < n; i++) {
        const t0 = i / n + 0.004;
        const t1 = (i + 1) / n - 0.004;
        const tone = g.tone(FOOD.smoke, 0.05);
        const SKIN = col(tone);
        const swell = (t: number): number => 0.2 + 0.8 * Math.pow(Math.sin(Math.PI * clamp(t, 0, 1)), 0.34);
        sweep(
          g,
          (t) => {
            const k = way(lerp(t0, t1, t));
            const r = t <= 0 || t >= 1 ? 0 : R * swell(t) * (1 + 0.05 * Math.sin(t * 9 + i));
            return { c: k.c, w: k.w, h: k.h, rw: r, rh: r };
          },
          {
            color: tone,
            materialType: MAT_LEATHER,
            nu: 12,
            nv: 14,
            plumMask: 0.15,
            // smoked dark, the casing drawn into wrinkles where it is tied; flecks of fat show through it
            paint: (a, t, p) =>
              SKIN.clone()
                .lerp(SMOKE_L, Math.pow(Math.max(0, Math.sin(a)), 2) * 0.55)
                .lerp(SMOKE_D, Math.max(0, -Math.sin(a)) * 0.6 + (1 - smoothstep(0.02, 0.2, Math.min(t, 1 - t))) * 0.7)
                .lerp(FAT, smoothstep(0.72, 0.86, vnoise(p.x * 70 + i * 5, p.z * 70 + p.y * 40, 3)) * 0.4 * smoothstep(0.1, 0.25, Math.min(t, 1 - t))),
            crease: (_a, t) => 0.2 * smoothstep(0.3, 0.5, Math.min(t, 1 - t)),
            bevel: (a, t) => 0.14 + 0.5 * Math.pow(Math.max(0, Math.sin(a)), 4) * smoothstep(0.15, 0.4, Math.min(t, 1 - t)),
          }
        );
      }
      // twine at every pinch, and the loop it hung from in the smoke
      for (let i = 0; i <= n; i++) {
        const k = way(clamp(i / n, 0.002, 0.998));
        g.ring(k.c, k.s, 0.0085, 0.0034, { color: g.tone(PAL.hemp, 0.04), materialType: MAT_HAIR, plumMask: 0.2, sides: 5, segs: 9 });
        if (i > 0 && i < n) g.blob([k.c[0] + k.h[0] * 0.011, k.c[1] + k.h[1] * 0.011, k.c[2] + k.h[2] * 0.011], [0.006, 0.0045, 0.006], { color: PAL.hempDark, materialType: MAT_HAIR, segs: 5, plumMask: 0.2 });
      }
      const end = way(0.002);
      const e: V3 = end.c;
      const back: V3 = [-end.s[0], 0, -end.s[2]];
      twine(
        g,
        [e, [e[0] + back[0] * 0.03, TOP + 0.02, e[2] + back[2] * 0.03], [e[0] + back[0] * 0.075 + back[2] * 0.03, TOP + 0.006, e[2] + back[2] * 0.075 - back[0] * 0.03], [e[0] + back[0] * 0.1, TOP + 0.005, e[2] + back[2] * 0.1], [e[0] + back[0] * 0.075 - back[2] * 0.03, TOP + 0.006, e[2] + back[2] * 0.075 + back[0] * 0.03], [e[0] + back[0] * 0.032, TOP + 0.016, e[2] + back[2] * 0.032], e],
        0.0034
      );
      // bay and pepper, what they are spiced with
      bayLeaf(g, [0.13, TOP + 0.004, 0.14], 2.2, 0.1, 0.04);
      bayLeaf(g, [0.15, TOP + 0.004, 0.125], 1.3, 0.085, 0.06);
      for (let i = 0; i < 6; i++) g.blob([-0.19 + g.rnd() * 0.07, TOP + 0.005, 0.11 + g.rnd() * 0.07], [0.0058, 0.0055, 0.0058], { color: g.tone("#3d322c", 0.04), materialType: MAT_EARTH, segs: 5, plumMask: 0.05 });
    },
  },

  // Perna, a leg of pork salted, smoked over oak and hung from the rafters by its rope: taken down onto
  // the block and cut into, the lean dark and the fat white.
  salted_ham: {
    view: { yaw: 0.55, pitch: 0.5 },
    build: (g) => {
      const TOP = 0.07;
      // the block: a slice of trunk, bark still on it, the top scored by the knife
      const WOOD = col(PAL.ashBright);
      const HEART = col(PAL.ash);
      const RING = col(PAL.oak);
      const BARK = col(PAL.walnut);
      const BARK_L = col(PAL.oak);
      roundPiece(
        g,
        [
          [0.205, 0],
          [0.224, 0.008],
          [0.228, 0.035],
          [0.224, 0.058],
          [0.213, TOP - 0.003],
          [0.2, TOP],
          [0.1, TOP + 0.001],
          [0, TOP + 0.001],
        ],
        {
          color: PAL.ash,
          materialType: MAT_ORGANIC,
          segs: 48,
          rows: 26,
          plumMask: 0.25,
          outline: (th) => 1 + 0.035 * (ringNoise(th, 2, 0, 4) - 0.5),
          relief: (s, th) => [s < 0.6 ? 0.007 * (ringNoise(th, 13, 0, 6) - 0.5) + 0.003 * Math.sin(th * 31) : 0, 0],
          paint: (s, th, p) => {
            if (s < 0.6) return BARK.clone().lerp(BARK_L, smoothstep(0.5, 0.8, ringNoise(th, 13, 0, 6)) * 0.7 + 0.2 * ringNoise(th, 5, p.y * 30, 9));
            // growth rings, the heartwood darker, a check opened from the pith as it dried
            const r = Math.hypot(p.x, p.z);
            const c = WOOD.clone().lerp(HEART, 1 - smoothstep(0.02, 0.11, r));
            c.lerp(RING, smoothstep(0.3, 0.9, Math.sin(r * 150 + 2.2 * ringNoise(th, 2, 0, 3))) * 0.45);
            const chk = Math.atan2(Math.sin(th - 2.2), Math.cos(th - 2.2));
            return c.lerp(BARK, Math.exp(-Math.pow(chk / 0.035, 2)) * smoothstep(0.01, 0.05, r) * 0.8);
          },
          crease: (s, th) => (s < 0.6 ? -0.45 * smoothstep(0.55, 0.3, ringNoise(th, 13, 0, 6)) : 0),
        }
      );
      // the ham, lying with its shank back and to the right and its cut face forward
      const way = path([
        [0.2, TOP + 0.04, -0.105],
        [0.14, TOP + 0.045, -0.075],
        [0.06, TOP + 0.066, -0.035],
        [-0.02, TOP + 0.082, 0.005],
        [-0.095, TOP + 0.085, 0.045],
      ]);
      const girth = table([
        [0, 0],
        [0.015, 0.02],
        [0.06, 0.03],
        [0.2, 0.038],
        [0.4, 0.07],
        [0.62, 0.096],
        [0.82, 0.103],
        [1, 0.098],
      ]);
      const section = (t: number): Section => {
        const k = way(t);
        const r = girth(t);
        return { c: k.c, w: k.w, h: k.h, rw: r * 1.06, rh: r * 0.84 };
      };
      const RIND = col(FOOD.rind);
      const RIND_D = col(FOOD.rindDark);
      const SALT = col(ITEM_PAL.salt);
      const FATC = col(ITEM_PAL.fat);
      sweep(g, section, {
        color: FOOD.rind,
        materialType: MAT_EARTH,
        nu: 26,
        nv: 34,
        plumMask: 0.2,
        // the skin sits a little flat where the ham has lain
        shape: (a) => 1 - 0.14 * Math.pow(Math.max(0, -Math.sin(a)), 2),
        paint: (a, t, p) => {
          const c = RIND.clone().lerp(RIND_D, clamp(vnoise(p.x * 16, p.z * 16 + p.y * 9, 5) * 0.9 + (1 - smoothstep(0.05, 0.3, t)) * 0.5, 0, 0.9));
          // salt crusted in the hollows of the skin, the fat showing where the rind was pared at the cut
          c.lerp(SALT, smoothstep(0.58, 0.8, vnoise(p.x * 34 + 7, p.y * 34 + p.z * 20, 11)) * 0.6 * smoothstep(0.2, 0.4, t));
          return c.lerp(FATC, smoothstep(0.93, 0.985, t) * 0.85 * (0.6 + 0.4 * Math.sin(a * 3 + 1)));
        },
        crease: (a, t) => -0.4 * (1 - smoothstep(0.03, 0.14, t)) * Math.abs(Math.sin(t * 150)) + 0.45 * smoothstep(0.6, 0.82, vnoise(Math.cos(a) * 5, t * 14, 11)) * smoothstep(0.2, 0.4, t),
        bevel: (_a, t) => 0.14 + 0.5 * smoothstep(0.96, 1, t),
      });
      // the cut: lean in dark muscles with seams of fat between, a white rim of fat, the bone
      const LEAN = col(FOOD.hamPink);
      const LEAN_D = col(FOOD.hamDeep);
      const BONE = col(PAL.bone);
      const MARROW = col(FOOD.rindDark);
      const facePaint = (a: number, rho: number): THREE.Color => {
        const bx = rho * Math.cos(a) - 0.12;
        const by = rho * Math.sin(a) - 0.1;
        const bone = Math.hypot(bx, by);
        if (bone < 0.17) return BONE.clone().lerp(MARROW, 1 - smoothstep(0.03, 0.09, bone));
        const c = LEAN.clone().lerp(LEAN_D, smoothstep(0.35, 0.7, vnoise(rho * Math.cos(a) * 3.2 + 4, rho * Math.sin(a) * 3.2, 6)));
        // seams of fat between the muscles
        c.lerp(FATC, Math.pow(Math.abs(Math.sin(a * 1.5 + rho * 2.4 + 0.6)), 22) * 0.75 * smoothstep(0.2, 0.4, rho));
        c.lerp(FATC, smoothstep(0.76, 0.86, rho));
        return c.lerp(RIND_D, smoothstep(0.955, 1, rho) * 0.8);
      };
      const faceShape = (a: number): number => 1 - 0.14 * Math.pow(Math.max(0, -Math.sin(a)), 2);
      cutAcross(g, section(1), { color: FOOD.hamPink, materialType: MAT_SKIN_CLAY, nu: 26, rings: 12, plumMask: 0.1, shape: faceShape, paint: facePaint });
      // the shank bone, sawn off short
      const tip = way(0.01);
      const bone = (d: number): V3 => [tip.c[0] - tip.s[0] * d, tip.c[1] - tip.s[1] * d + 0.002, tip.c[2] - tip.s[2] * d];
      g.cord([bone(-0.02), bone(0.02), bone(0.045)], (t) => lerp(0.013, 0.016, t), { color: PAL.bone, topColor: PAL.boneBright, bottomColor: PAL.boneShade, materialType: MAT_ORGANIC, plumMask: 0.15, sides: 8, segs: 8 });
      // the rope: two turns round the shank and the loop it hung by
      for (const t of [0.085, 0.115]) {
        const k = way(t);
        g.ring(k.c, k.s, girth(t) * 0.97 + 0.004, 0.006, { color: g.tone(PAL.hemp, 0.04), bottomColor: PAL.hempDark, materialType: MAT_HAIR, plumMask: 0.2, sides: 6, segs: 16 });
      }
      const rk = way(0.1);
      const top: V3 = [rk.c[0], rk.c[1] + girth(0.1) * 0.84 + 0.006, rk.c[2]];
      g.blob(top, [0.012, 0.009, 0.012], { color: PAL.hempDark, topColor: PAL.hemp, materialType: MAT_HAIR, segs: 7, plumMask: 0.2 });
      twine(
        g,
        [top, [top[0] + 0.03, top[1] + 0.03, top[2] - 0.02], [top[0] + 0.065, top[1] - 0.005, top[2] + 0.02], [top[0] + 0.05, TOP + 0.012, top[2] + 0.075], [top[0] - 0.005, TOP + 0.008, top[2] + 0.1], [top[0] - 0.04, TOP + 0.012, top[2] + 0.07], [top[0] - 0.025, top[1] - 0.012, top[2] + 0.03], top],
        0.0058
      );
      // one slice off it, fallen on the block
      const SL: Place = { pos: [-0.01, TOP + 0.002, 0.15], rot: [0.06, 0.5, 0.03] };
      roundPiece(
        g,
        [
          [0.95, 0],
          [1, 0.003],
          [0.97, 0.0075],
          [0.5, 0.008],
          [0, 0.008],
        ],
        {
          color: FOOD.hamPink,
          materialType: MAT_SKIN_CLAY,
          segs: 26,
          rows: 14,
          plumMask: 0.1,
          ...SL,
          outline: (th) => squircle(th, 0.085, 0.058, 2.3) * (1 + 0.05 * (ringNoise(th, 3, 0, 9) - 0.5)),
          relief: (s, th) => [0, 0.004 * Math.sin(th * 2 + 1) * smoothstep(0.2, 0, s)],
          paint: (s, th) => {
            const rho = s < 0.5 ? 1 : 1 - (s - 0.5) * 2;
            return facePaint(th + 0.7, rho * 0.98);
          },
        }
      );
      saltAt(g, [
        [-0.13, TOP, 0.13],
        [-0.15, TOP, 0.1],
        [-0.115, TOP, 0.16],
        [0.1, TOP, 0.16],
        [0.12, TOP, 0.14],
        [0.075, TOP, 0.18],
      ]);
    },
  },

  // A haunch of wild boar from the Umbrian woods, roasted with honey and rosemary, its skin scored and
  // lacquered, carried in on a red Samian dish.
  roasted_boar_haunch: {
    view: { yaw: 0.5, pitch: 0.56 },
    build: (g) => {
      // the dish is dulled to a sooty brick: samian straight from the kiln shouts orange beside the meat
      const PLATE = "#4f4640";
      const GLOSS = col(PLATE);
      const DEEP = col("#2e2723");
      const WORN = col("#6e635a");
      const oval: [number, number] = [1.2, 0.82];
      const fl = plate(g, {
        R: 0.235,
        H: 0.04,
        foot: 0.11,
        color: PLATE,
        oval,
        segs: 44,
        wobble: 0.003,
        outside: (_v, th, y) => GLOSS.clone().lerp(DEEP, ringNoise(th, 2, y * 12, 4) * 0.5).lerp(WORN, smoothstep(0.036, 0.04, y) * 0.35),
        // a rouletted ring round the floor, the gloss dulled where knives have worked
        inside: (v, th, y) => GLOSS.clone().lerp(DEEP, ringNoise(th, 2, y * 20, 6) * 0.45 + 0.5 * Math.exp(-Math.pow((v - 0.42) / 0.035, 2))).lerp(WORN, smoothstep(0.9, 1, v) * 0.4),
        creaseIn: (v) => 0.3 * smoothstep(0.93, 1, v),
      });
      // the haunch: the fat end to the left, the shank and its bone to the right
      const girth = table([
        [0, 0],
        [0.02, 0.022],
        [0.1, 0.034],
        [0.28, 0.05],
        [0.5, 0.088],
        [0.72, 0.1],
        [0.88, 0.084],
        [0.97, 0.05],
        [1, 0],
      ]);
      const way = path([
        [0.19, fl + 0.05, -0.012],
        [0.1, fl + 0.052, 0],
        [0, fl + 0.074, 0.008],
        [-0.1, fl + 0.084, 0.004],
        [-0.195, fl + 0.07, -0.008],
      ]);
      const SKIN = col(FOOD.roast);
      const DARK = col(FOOD.roastDark);
      const FATC = col(FOOD.goldenLight);
      const BLISTER = col("#c99a5e");
      const CRACK = col("#2a1810");
      const nu = 30;
      const nv = 48;
      // the skin scored in lozenges before it went to the fire: the cuts opened and the fat ran gold in them
      const scoreOf = (a: number, t: number): number => {
        const iu = Math.round((a / TAU) * nu);
        const iv = Math.round(t * nv);
        const on = (iu + iv) % 5 === 0 || (iu - iv + 5 * nv) % 5 === 0;
        return on && t > 0.3 && t < 0.93 && Math.sin(a) > -0.3 ? 1 : 0;
      };
      sweep(
        g,
        (t) => {
          const k = way(t);
          const r = girth(t);
          return { c: k.c, w: k.w, h: k.h, rw: r * 1.04, rh: r * 0.86 };
        },
        {
          color: FOOD.roast,
          materialType: MAT_GLASS,
          nu,
          nv,
          plumMask: 0.15,
          shape: (a, t) => (1 - 0.16 * Math.pow(Math.max(0, -Math.sin(a)), 2)) * (1 - 0.035 * scoreOf(a, t)),
          paint: (a, t, p) => {
            // crackling: pale toasted blister tops, dark cracks between them, scorch on the underside
            const n = vnoise(p.x * 24 + 3, p.z * 24 + p.y * 14, 4);
            const blister = smoothstep(0.5, 0.64, n);
            const crack = 1 - smoothstep(0.0, 0.05, Math.abs(n - 0.46));
            const c = DARK.clone().lerp(SKIN, 0.5 + 0.5 * blister);
            c.lerp(BLISTER, blister * 0.75 * (0.4 + 0.6 * Math.max(0, Math.sin(a - 0.25))));
            c.lerp(CRACK, crack * 0.85 + Math.max(0, -Math.sin(a)) * 0.45 + (1 - smoothstep(0.05, 0.3, t)) * 0.5);
            return scoreOf(a, t) ? c.lerp(FATC, 0.22).multiplyScalar(0.92) : c;
          },
          bevel: (a, t) => 0.14 + 0.45 * Math.pow(Math.max(0, Math.sin(a - 0.25)), 6) * smoothstep(0.3, 0.5, t),
        }
      );
      // the bone, cleaned by the fire, its knuckle out past the meat
      const tip = way(0.02);
      const bone = (d: number, lift = 0): V3 => [tip.c[0] - tip.s[0] * d, tip.c[1] - tip.s[1] * d + lift, tip.c[2] - tip.s[2] * d];
      g.cord([bone(-0.03), bone(0.02), bone(0.058)], (t) => lerp(0.012, 0.0135, t), { color: PAL.bone, topColor: PAL.boneBright, bottomColor: PAL.boneShade, materialType: MAT_ORGANIC, plumMask: 0.15, sides: 8, segs: 8 });
      for (const sz of [-1, 1]) g.blob([bone(0.066)[0], bone(0.066)[1] + 0.002, bone(0.066)[2] + sz * 0.011], [0.0155, 0.0165, 0.0135], { color: PAL.bone, topColor: PAL.boneBright, bottomColor: PAL.boneShade, materialType: MAT_ORGANIC, segs: 8, plumMask: 0.15 });
      // a collar of crackled skin where the meat has drawn back from the bone
      g.ring(bone(-0.012), tip.s, 0.02, 0.0085, { color: FOOD.roastDark, topColor: FOOD.roast, materialType: MAT_GLASS, plumMask: 0.15, sides: 6, segs: 12 });
      // the juices run out of it, and the rosemary it was roasted with
      for (const [x, z, s] of [
        [-0.06, 0.1, 0.05],
        [0.03, 0.105, 0.032],
        [-0.15, 0.07, 0.026],
        [0.1, -0.09, 0.03],
      ] as const) {
        g.blob([x, fl + 0.003, z], [s, 0.0035, s * 0.55], { color: mixHexLocal(FOOD.roastDark, ITEM_PAL.samianDark, 0.4), topColor: FOOD.garumLight, materialType: MAT_GLASS, segs: 9, plumMask: 0.1 });
      }
      rosemary(g, [0.2, fl + 0.02, 0.07], [0.04, fl + 0.012, 0.125], 8);
      rosemary(g, [-0.02, fl + 0.085, 0.07], [-0.15, fl + 0.07, 0.085], 7);
      rosemary(g, [-0.23, fl + 0.02, 0.06], [-0.13, fl + 0.012, 0.125], 6);
    },
  },

  // Glires: fattened dormice, stuffed, roasted on the spit, rolled in honey and poppy seed. A dish for
  // showing off, served on bronze.
  grilled_dormice: {
    view: { yaw: 0.42, pitch: 0.7 },
    build: (g) => {
      const BRZ = col("#7a5e3e");
      const BRZ_B = col("#a58559");
      const BRZ_D = col("#3e2c1c");
      const oval: [number, number] = [1.22, 0.84];
      const H = 0.032;
      const bead = (v: number, th: number): number => (v > 0.86 ? 0.004 * Math.pow(Math.abs(Math.sin(th * 24)), 2) * Math.sin(Math.PI * clamp((v - 0.86) / 0.12, 0, 1)) : 0);
      const fl = plate(g, {
        R: 0.215,
        H,
        foot: 0.105,
        color: "#7a5e3e",
        mat: MAT_BRONZE,
        oval,
        segs: 48,
        wobble: 0,
        outside: (v, th, y) => BRZ.clone().lerp(BRZ_B, clamp(bead(v, th) * 220, 0, 0.8) + ringNoise(th, 3, y * 9, 2) * 0.3).lerp(BRZ_D, smoothstep(0.012, 0, y) * 0.5),
        reliefOut: bead,
        // hammered up from sheet: polished on the rim, dull and brown in the well, a ring chased round the floor
        inside: (v, th, y) => BRZ.clone().lerp(BRZ_B, smoothstep(0.8, 1, v) * 0.7 + ringNoise(th, 4, y * 20, 5) * 0.25).lerp(BRZ_D, (1 - smoothstep(0.2, 0.75, v)) * 0.5 + 0.5 * Math.exp(-Math.pow((v - 0.4) / 0.03, 2))),
        creaseIn: (v) => -0.35 * Math.exp(-Math.pow((v - 0.4) / 0.03, 2)) - 0.25 * (1 - smoothstep(0.1, 0.5, v)),
      });
      void fl;
      // two iron spits laid across the dish, their ends on its rim
      let n = 0;
      for (const [z, yaw, dir] of [
        [-0.075, 0.08, 1],
        [0.075, -0.06, -1],
      ] as const) {
        const SP: Place = { pos: [0, H + 0.026, z], rot: [0, yaw, 0] };
        const a = placed(SP, [-0.29 * dir, 0, 0]);
        const b = placed(SP, [0.262 * dir, 0, 0]);
        g.rod(a, b, 0.0036, 0.0052, { color: g.tone(PAL.iron, 0.03), topColor: PAL.ironBright, materialType: MAT_METAL, plumMask: 0.15, sides: 6 });
        // the spit's ring to turn it by, and its point
        g.ring(placed(SP, [0.281 * dir, 0, 0]), [0, 1, 0.25], 0.019, 0.0048, { color: PAL.iron, topColor: PAL.ironBright, materialType: MAT_METAL, plumMask: 0.15, sides: 6, segs: 14 });
        g.rod(placed(SP, [-0.29 * dir, 0, 0]), placed(SP, [-0.318 * dir, -0.001, 0]), 0.0036, 0.0006, { color: PAL.ironDark, materialType: MAT_METAL, plumMask: 0.15, sides: 6 });
        for (const i of [-0.5, 0.5]) {
          dormouse(g, { pos: placed(SP, [i * 0.2 + 0.006, 0.0, 0]), rot: [(g.rnd() - 0.5) * 0.4, yaw + (dir < 0 ? Math.PI : 0), 0] }, 3 + n * 5, 1.6);
          n++;
        }
      }
      // honey dripped from them onto the bronze
      for (const [x, z, s] of [
        [-0.1, 0.0, 0.02],
        [0.05, -0.005, 0.026],
        [0.15, 0.03, 0.015],
        [-0.02, 0.1, 0.014],
      ] as const) {
        g.blob([x, fl + 0.003, z], [s, 0.003, s * 0.7], { color: ITEM_PAL.honey, topColor: FOOD.honeyLight, materialType: MAT_GLASS, segs: 8, plumMask: 0.1 });
      }
    },
  },

  // A red mullet out of the river mouth, the fish Romans paid silver for: coral along the back with its
  // yellow stripes, silver under, the two barbels at its chin, laid on fig leaves to keep it cool.
  tiber_mullet: {
    view: { yaw: 0.3, pitch: 0.86 },
    build: (g) => {
      // a dark slate-glazed dish, so the coral shows, and one broad fig leaf under the fish
      const SLATE = mixHexLocal(ITEM_PAL.basalt, "#3f4a4a", 0.35);
      const fl = plate(g, {
        R: 0.27,
        H: 0.032,
        foot: 0.14,
        color: SLATE,
        oval: [1.15, 0.78],
        segs: 44,
        wobble: 0.008,
        outside: claySkin(SLATE, { dark: ITEM_PAL.basaltDark, light: ITEM_PAL.basalt, seed: 21 }),
        inside: claySkin(SLATE, { dark: ITEM_PAL.basaltDark, seed: 22 }),
        creaseIn: (v, th) => 0.3 * smoothstep(0.5, 0.8, ringNoise(th, 4, v * 5, 5)),
      });
      figLeaf(g, [0.01, fl, -0.01], 2.2, 0.27, 3);
      const RED = col(ITEM_PAL.fishRed);
      const DEEP = col("#9b5046");
      const ROSE = col("#dba592");
      const SILVER = col(ITEM_PAL.pearl);
      const GOLD = col("#cdae6c");
      const PL: Place = { pos: [0, fl + 0.022, 0.005], rot: [0, 0.12, 0] };
      const gill = (d: number): number => 0.215 + 0.045 * (1 - d * d);
      const f = fish(
        g,
        {
          len: 0.4,
          depth: [
            [0, 0],
            [0.012, 0.02],
            [0.05, 0.04],
            [0.13, 0.057],
            [0.28, 0.066],
            [0.5, 0.06],
            [0.72, 0.043],
            [0.9, 0.024],
            [0.97, 0.019],
            [1, 0.012],
          ],
          round: 0.44,
          nu: 24,
          nv: 54,
          scales: [0.27, 0.95],
          paint: (d, t) => {
            const c = RED.clone().lerp(DEEP, smoothstep(0.5, 1, d) * 0.65);
            c.lerp(ROSE, smoothstep(0.3, -0.25, d) * 0.75);
            c.lerp(SILVER, smoothstep(-0.3, -0.75, d) * 0.9);
            // the yellow stripes along the flank that fade within the hour of its dying
            const body = smoothstep(0.24, 0.32, t) * (1 - smoothstep(0.86, 0.96, t));
            for (const [dc, w] of [
              [0.2, 0.1],
              [-0.14, 0.09],
            ] as const) {
              c.lerp(GOLD, Math.exp(-Math.pow((d - dc) / w, 2)) * 0.75 * body);
            }
            // the gill cover's edge, and the mouth
            if (Math.abs(t - gill(d)) < 0.011 && d > -0.8) c.multiplyScalar(0.66);
            if (t < 0.05 && Math.abs(d + 0.35) < 0.14) c.multiplyScalar(0.55);
            return c;
          },
          crease: (d, t) => (Math.abs(t - gill(d)) < 0.011 && d > -0.8 ? -0.45 : 0),
          tail: { len: 0.1, spread: 0.075, fork: 0.5, color: ITEM_PAL.fishRed, tip: "#d9b48c" },
          fins: [
            { t0: 0.3, t1: 0.47, height: 0.05, side: 1, spines: 7, rake: 0.5, color: ITEM_PAL.fishRed, tip: "#d9b48c" },
            { t0: 0.56, t1: 0.74, height: 0.036, side: 1, spines: 8, rake: 0.5, color: ITEM_PAL.fishRed, tip: "#d9b48c" },
            { t0: 0.6, t1: 0.74, height: 0.032, side: -1, spines: 6, rake: 0.5, color: "#dba592", tip: ITEM_PAL.pearl },
            { t0: 0.3, t1: 0.4, height: 0.04, side: -1, spines: 5, rake: 0.9, color: "#dba592", tip: ITEM_PAL.pearl },
          ],
          eye: { t: 0.085, d: 0.42, r: 0.0125, iris: "#d9c48e" },
        },
        PL
      );
      // the pectoral fin, laid back along the flank
      const pf = placed(PL, f.on(0.27, -0.1, 0.002));
      leaf(g, pf, [0.95, 0.05, 0.3], [0, 1, 0], 0.07, 0.03, "#dba592", { tip: ITEM_PAL.pearl, curl: 0.04, mat: MAT_GLASS, thick: 0.002 });
      // the barbels
      for (const dz of [0.006, 0.02]) {
        const c0 = placed(PL, f.on(0.035, -0.9, 0.001));
        g.cord([c0, [c0[0] + 0.02, c0[1] - 0.004, c0[2] + 0.02 + dz], [c0[0] + 0.05, c0[1] - 0.012, c0[2] + 0.026 + dz * 1.6]], (t) => lerp(0.0032, 0.0014, t), { color: "#dba592", materialType: MAT_GLASS, plumMask: 0.1, sides: 5, segs: 8 });
      }
    },
  },

  // Salsamenta: mackerel from the salting vats at Ostia, split from the brine and dried hard, a pair strung
  // through the gills on twine, the salt still on them.
  salted_mackerel: {
    view: { yaw: 0.35, pitch: 0.84 },
    build: (g) => {
      const oval: [number, number] = [1.16, 0.8];
      const fl = plate(g, {
        R: 0.25,
        H: 0.03,
        foot: 0.14,
        color: ITEM_PAL.buff,
        oval,
        segs: 44,
        wobble: 0.01,
        outside: claySkin(ITEM_PAL.buffDark, { light: ITEM_PAL.buff, seed: 8 }),
        inside: claySkin(ITEM_PAL.buff, { dark: ITEM_PAL.buffDark, seed: 13 }),
        creaseIn: (v, th) => 0.35 * smoothstep(0.5, 0.8, ringNoise(th, 4, v * 5, 3)),
      });
      const BACK = col(FOOD.mackerel);
      const BAR = col(FOOD.mackerelDark);
      const SIDE = col(ITEM_PAL.fishSilver);
      const BELLY = col(ITEM_PAL.pearl);
      const SALT = col(ITEM_PAL.salt);
      const heads: V3[] = [];
      for (const [z, yaw, seed] of [
        [-0.052, 0.1, 3],
        [0.058, -0.09, 9],
      ] as const) {
        const PL: Place = { pos: [0.02, fl + 0.002, z], rot: [0, yaw, 0] };
        const f = fish(
          g,
          {
            len: 0.42,
            depth: [
              [0, 0],
              [0.012, 0.01],
              [0.07, 0.024],
              [0.2, 0.039],
              [0.4, 0.045],
              [0.65, 0.036],
              [0.85, 0.017],
              [0.95, 0.008],
              [1, 0.006],
            ],
            round: 0.6,
            nu: 22,
            nv: 56,
            paint: (d, t) => {
              const c = BACK.clone();
              // the mackerel's bars, wandering down from the back
              const bar = Math.sin(t * 64 + 2.6 * Math.sin(d * 6 + t * 11 + seed));
              c.lerp(BAR, smoothstep(-0.15, 0.45, bar) * 0.85 * smoothstep(0.16, 0.24, t));
              c.lerp(SIDE, smoothstep(0.16, -0.1, d));
              c.lerp(BELLY, smoothstep(-0.3, -0.75, d) * 0.8);
              if (Math.abs(t - (0.19 + 0.03 * (1 - d * d))) < 0.01 && d > -0.8) c.multiplyScalar(0.62);
              // salt dried white on the skin
              return c.lerp(SALT, smoothstep(0.6, 0.82, vnoise(t * 22 + seed, d * 4.5, seed)) * 0.7);
            },
            crease: (d, t) => 0.55 * smoothstep(0.6, 0.82, vnoise(t * 22 + seed, d * 4.5, seed)),
            tail: { len: 0.085, spread: 0.062, fork: 0.72, color: FOOD.mackerelDark, tip: FOOD.mackerel },
            fins: [
              { t0: 0.3, t1: 0.42, height: 0.03, side: 1, spines: 6, rake: 0.6, color: FOOD.mackerelDark, tip: FOOD.mackerel },
              { t0: 0.62, t1: 0.72, height: 0.022, side: 1, spines: 4, rake: 0.8, color: FOOD.mackerelDark, tip: FOOD.mackerel },
              { t0: 0.62, t1: 0.72, height: 0.02, side: -1, spines: 4, rake: 0.8, color: ITEM_PAL.fishSilver, tip: ITEM_PAL.pearl },
            ],
            eye: { t: 0.085, d: 0.25, r: 0.0105, iris: "#cfc9ae" },
          },
          PL
        );
        // finlets, the row of little fins before the tail
        for (let i = 0; i < 4; i++) {
          for (const d of [1, -1] as const) {
            const p = placed(PL, f.on(0.76 + i * 0.045, d * 0.98, 0.001));
            leaf(g, [p[0], fl + 0.012, p[2]], [0.6, 0, -d], [0, 1, 0], 0.014, 0.008, d > 0 ? FOOD.mackerelDark : ITEM_PAL.fishSilver, { curl: 0, mat: MAT_GLASS, thick: 0.002 });
          }
        }
        leaf(g, placed(PL, f.on(0.25, -0.15, 0.002)), [0.95, 0.04, 0.3], [0, 1, 0], 0.05, 0.02, FOOD.mackerelDark, { tip: FOOD.mackerel, curl: 0.03, mat: MAT_GLASS, thick: 0.002 });
        heads.push(placed(PL, f.on(0.2, -0.2, 0.004)), placed(PL, f.on(0.02, -0.5, 0.003)));
      }
      // the twine: in at the gill and out at the mouth of each, the two ends knotted in a loop
      const [g0, m0, g1, m1] = heads;
      twine(g, [g0, [m0[0] + 0.02, m0[1] + 0.012, m0[2]], m0, [m0[0] - 0.05, fl + 0.02, m0[2] + 0.015], [-0.3, 0.036, 0.0]], 0.0038);
      twine(g, [g1, [m1[0] + 0.02, m1[1] + 0.012, m1[2]], m1, [m1[0] - 0.05, fl + 0.02, m1[2] - 0.01], [-0.3, 0.036, 0.0]], 0.0038);
      g.blob([-0.3, 0.037, 0], [0.011, 0.008, 0.011], { color: PAL.hempDark, topColor: PAL.hemp, materialType: MAT_HAIR, segs: 7, plumMask: 0.2 });
      twine(g, [[-0.3, 0.037, 0], [-0.325, 0.03, 0.03], [-0.34, 0.006, 0.07], [-0.31, 0.004, 0.11], [-0.275, 0.006, 0.085], [-0.29, 0.03, 0.03], [-0.3, 0.037, 0]], 0.0038);
      // coarse salt shaken over them
      const grains: V3[] = [];
      for (let i = 0; i < 22; i++) {
        const a = g.rnd() * TAU;
        const d = Math.sqrt(g.rnd());
        grains.push([Math.sin(a) * d * 0.2 + 0.02, fl + 0.001, Math.cos(a) * d * 0.13]);
      }
      saltAt(
        g,
        grains.filter((p) => Math.abs(Math.abs(p[2]) - 0.055) > 0.045),
        0.0075
      );
    },
  },

  // Oysters from the beds of the Lucrine lake, opened and sent up on silver with weed from the shore
  // under them.
  oysters_lucrine: {
    view: { yaw: 0.5, pitch: 0.82 },
    build: (g) => {
      const SIL = col(mixHexLocal(PAL.iron, PAL.ironDark, 0.5));
      const SIL_B = col(mixHexLocal(PAL.tin, PAL.iron, 0.5));
      const SIL_D = col(PAL.ironDark);
      const H = 0.036;
      const gadroon = (v: number, th: number): number => (v > 0.62 ? 0.006 * Math.pow(Math.abs(Math.sin(th * 15)), 0.8) * Math.sin(Math.PI * clamp((v - 0.62) / 0.36, 0, 1)) : 0);
      const fl = plate(g, {
        R: 0.25,
        H,
        foot: 0.12,
        color: mixHexLocal(PAL.iron, PAL.ironDark, 0.5),
        mat: MAT_METAL,
        segs: 60,
        wobble: 0,
        outside: (v, th) => SIL.clone().lerp(SIL_B, clamp(gadroon(v, th) * 150, 0, 0.8)).lerp(SIL_D, clamp(0.5 - gadroon(v, th) * 120, 0, 0.5) * smoothstep(0.55, 0.7, v)),
        reliefOut: gadroon,
        // tarnished grey in the well where the salt water stands, bright on the rim the cloth can reach
        inside: (v, th, y) => SIL.clone().lerp(SIL_B, smoothstep(0.75, 1, v) * 0.7).lerp(SIL_D, (1 - smoothstep(0.15, 0.7, v)) * 0.45 + ringNoise(th, 3, y * 20, 4) * 0.2 + 0.4 * Math.exp(-Math.pow((v - 0.48) / 0.03, 2))),
        creaseIn: (v) => -0.3 * Math.exp(-Math.pow((v - 0.48) / 0.03, 2)),
      });
      // bladder weed under the shells
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * TAU + g.rnd() * 0.4;
        const tone = g.tone(FOOD.seaweed, 0.05);
        leaf(g, [Math.sin(a) * 0.03, fl + 0.004, Math.cos(a) * 0.03], [Math.sin(a + 0.3), 0.1, Math.cos(a + 0.3)], [0, 1, 0], 0.19 + g.rnd() * 0.05, 0.05, tone, { tip: ITEM_PAL.olive, curl: 0.06, thick: 0.004 });
      }
      // three on the half shell, hinges to the middle, and the lid of one beside them
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * TAU + 0.5;
        oyster(g, { pos: [Math.sin(a) * 0.112, fl + 0.012, Math.cos(a) * 0.112], rot: [0.1, a, 0] }, 0.19 + (k === 1 ? 0.012 : 0), 0.066 + (k === 2 ? 0.006 : 0), 3 + k * 7);
      }
      oyster(g, { pos: [-0.012, fl + 0.034, -0.01], rot: [0.12, 2.4, -0.1] }, 0.15, 0.056, 31, true);
    },
  },

  // Garum, the sauce of salted fish that went into everything: a small sealed jar of the best, the
  // maker's label painted on it, and a saucer poured out to show its colour.
  garum_bottle: {
    view: { yaw: 0.3, pitch: 0.38 },
    build: (g) => {
      const clay = claySkin(ITEM_PAL.buff, { dark: ITEM_PAL.buffDark, light: toneHex(ITEM_PAL.buff, 0.05), seed: 14 });
      const SAUCE = col(FOOD.garum);
      const bx = -0.07;
      turned(
        g,
        [
          [0.036, 0],
          [0.046, 0.003],
          [0.044, 0.013],
          [0.034, 0.022],
          [0.058, 0.05],
          [0.097, 0.115],
          [0.11, 0.19],
          [0.097, 0.262],
          [0.062, 0.31],
          [0.037, 0.332],
          [0.031, 0.365],
          [0.033, 0.39],
          [0.047, 0.4],
          [0.047, 0.412],
          [0.034, 0.416],
        ],
        {
          color: ITEM_PAL.buff,
          materialType: MAT_EARTH,
          segs: 60,
          rows: 48,
          plumMask: 0.2,
          pos: [bx, 0, 0],
          cuts: [0.142, 0.248],
          paint: Object.assign(
            (v: number, th: number, y: number, r: number): THREE.Color => {
              const c = clay(v, th, y, r) ?? col(ITEM_PAL.buff);
              // the sauce has run from the mouth and soaked brown down one side
              const run = Math.exp(-Math.pow(Math.atan2(Math.sin(th + 1.1), Math.cos(th + 1.1)) / (0.14 + (0.42 - y) * 0.35), 2));
              return c.lerp(SAUCE, clamp(run * smoothstep(0.1, 0.4, y) * (0.8 + 0.3 * ringNoise(th, 9, y * 30, 3)), 0, 0.85));
            },
            { cuts: clay.cuts }
          ),
        }
      );
      for (const sx of [-1, 1]) {
        g.cord(
          [
            [bx + sx * 0.03, 0.385, 0],
            [bx + sx * 0.066, 0.392, 0],
            [bx + sx * 0.09, 0.352, 0],
            [bx + sx * 0.092, 0.305, 0],
            [bx + sx * 0.084, 0.278, 0],
          ],
          (t) => 0.011 * (1 + 0.3 * Math.pow(Math.abs(t - 0.5) * 2, 2)),
          { color: g.tone(ITEM_PAL.buff, 0.03), bottomColor: ITEM_PAL.buffDark, materialType: MAT_EARTH, segs: 20, sides: 7, plumMask: 0.15, bottomCreaseAO: 0.35 }
        );
      }
      // the titulus, built: a panel of white slip stood off the wall, a black fish on it and the maker's name under
      {
        const R = table([
          [0.115, 0.097],
          [0.19, 0.11],
          [0.262, 0.097],
        ]);
        const TH = 0.25;
        const y0 = 0.146;
        const y1 = 0.246;
        const half = 0.62;
        const slipTone = g.tone(ITEM_PAL.slip, 0.03);
        const SL = col(slipTone);
        const SL_D = col(toneHex(slipTone, -0.16));
        g.patch(
          14,
          8,
          (u, v, out) => {
            const th = TH + (u - 0.5) * 2 * half;
            const y = lerp(y0, y1, v);
            const r = R(y) + 0.0036;
            out.set(bx + Math.sin(th) * r, y, Math.cos(th) * r);
          },
          {
            color: slipTone,
            materialType: MAT_EARTH,
            thickness: 0.003,
            innerColor: ITEM_PAL.buffDark,
            plumMask: 0.15,
            flip: true,
            // the slip is thin at the edges and flaked at the corners
            paint: (u, v) => SL.clone().lerp(SL_D, 0.35 * smoothstep(0.7, 1, Math.max(Math.abs(u - 0.5), Math.abs(v - 0.5)) * 2) + 0.25 * vnoise(u * 9, v * 9, 3)),
            bevel: () => 0.5,
          }
        );
        const at = (a: number, y: number, lift: number): V3 => {
          const th = TH + a;
          const r = R(y) + 0.0036 + lift;
          return [bx + Math.sin(th) * r, y, Math.cos(th) * r];
        };
        const INKC = { color: ITEM_PAL.ink, materialType: MAT_EARTH, plumMask: 0.05 } as const;
        // a mullet in brush strokes: body, forked tail, fin, and the eye left in the slip
        g.blob(at(-0.045, 0.206, 0.001), [0.027, 0.0105, 0.0035], { ...INKC, segs: 8, rot: [0, TH - 0.045, 0] });
        for (const sg of [-1, 1]) g.slab(0.019, 0.0048, 0.0036, { ...INKC, pos: at(0.125, 0.206 + sg * 0.0065, 0.002), rot: [0, TH + 0.125, sg * 0.65] });
        g.slab(0.012, 0.005, 0.0036, { ...INKC, pos: at(-0.03, 0.2185, 0.002), rot: [0, TH - 0.03, 0.35] });
        g.blob(at(-0.115, 0.209, 0.0035), [0.0035, 0.0035, 0.0022], { color: ITEM_PAL.slip, materialType: MAT_EARTH, segs: 5, plumMask: 0.05, rot: [0, TH - 0.115, 0] });
        // the name, two rows of capitals: strokes of different height, some leant
        for (const [yy, n, w] of [
          [0.17, 9, 0.1],
          [0.157, 6, 0.074],
        ] as const) {
          for (let i = 0; i < n; i++) {
            const aa = (i / (n - 1) - 0.5) * 2 * w * 1.5 + 0.02 * Math.sin(i * 2.3);
            const hh = 0.0085 + 0.0035 * ((i * 7) % 3);
            g.slab(0.0034, hh, 0.0036, { ...INKC, pos: at(aa, yy, 0.002), rot: [0, TH + aa, (((i * 5) % 3) - 1) * 0.28] });
            if (i % 3 === 1) g.slab(0.011, 0.0028, 0.0036, { ...INKC, pos: at(aa + 0.03, yy + hh * 0.3, 0.002), rot: [0, TH + aa, 0] });
          }
        }
      }
      const WAX = mixHexLocal(ITEM_PAL.waxRed, "#4a3228", 0.4);
      // cork, sealed over with red wax that ran down the lip, a cord tied across to keep it in
      turned(
        g,
        [
          [0.042, 0.404],
          [0.045, 0.416],
          [0.036, 0.432],
          [0.018, 0.443],
          [0, 0.445],
        ],
        { color: WAX, topColor: toneHex(WAX, 0.08), bottomColor: toneHex(WAX, -0.06), materialType: MAT_SKIN_CLAY, segs: 16, rows: 10, wobble: 0.05, plumMask: 0.15, pos: [bx, 0, 0], relief: (v, th) => (v < 0.35 ? 0.006 * Math.max(0, Math.sin(th * 4 + 1)) : 0) }
      );
      g.ring([bx, 0.376, 0], [0, 1, 0], 0.034, 0.0036, { color: PAL.hempDark, materialType: MAT_HAIR, plumMask: 0.2, sides: 5, segs: 16 });
      twine(g, [[bx - 0.034, 0.378, 0.006], [bx - 0.047, 0.41, 0.008], [bx - 0.025, 0.442, 0.006], [bx, 0.449, 0.004], [bx + 0.025, 0.442, 0.002], [bx + 0.047, 0.41, 0], [bx + 0.034, 0.378, -0.002]], 0.003, PAL.hempDark);
      knot(g, [bx + 0.012, 0.378, 0.033], 0.0042, [0.3, -0.5, 0.8], PAL.hempDark);
      // the saucer, and the sauce in it: dark as old wine, with the oil standing on it
      const sx = 0.135;
      const sz = 0.09;
      const DISH = mixHexLocal(ITEM_PAL.samian, "#5a463c", 0.35);
      plate(g, {
        R: 0.092,
        H: 0.034,
        foot: 0.042,
        color: DISH,
        segs: 30,
        pos: [sx, 0, sz],
        outside: claySkin(DISH, { dark: ITEM_PAL.samianDark, light: ITEM_PAL.terracottaLight, seed: 4 }),
        inside: claySkin(DISH, { dark: ITEM_PAL.samianDark, seed: 7 }),
      });
      const SAUCE_L = col(FOOD.garumLight);
      turned(
        g,
        [
          [0.07, 0.0255],
          [0.04, 0.0262],
          [0, 0.0262],
        ],
        { color: FOOD.garum, materialType: MAT_GLASS, segs: 26, rows: 5, wobble: 0, smooth: false, plumMask: 0.05, pos: [sx, 0, sz], paint: (_v, th, _y, r) => SAUCE.clone().lerp(SAUCE_L, smoothstep(0.045, 0.07, r) * 0.6 + 0.5 * Math.pow(Math.max(0, Math.cos(th - 2.2)), 8) * smoothstep(0.02, 0.05, r)) }
      );
    },
  },

  // Sheep's cheese from the Sabine hills, pressed in a rush basket whose weave is still on its rind,
  // aged hard; a wedge cut from it shows the pale paste.
  pecorino_cheese: {
    view: { yaw: 0.5, pitch: 0.5 },
    build: (g) => {
      // the rush mat it drained and travelled on: one long plait coiled and stitched
      const TOP = 0.014;
      const STRAW = [col("#857a58"), col("#62593f"), col("#74694b"), col("#8b7f5c")];
      const STITCH = col(PAL.hempDark);
      const coilW = 0.0205;
      roundPiece(
        g,
        [
          [0.25, 0],
          [0.262, 0.005],
          [0.258, TOP - 0.002],
          [0.246, TOP],
          [0.164, TOP],
          [0.082, TOP],
          [0, TOP],
        ],
        {
          color: "#7a6f50",
          materialType: MAT_HAIR,
          segs: 64,
          rows: 42,
          plumMask: 0.2,
          relief: (s, _th, r) => [0, s > 0.4 ? 0.0045 * Math.abs(Math.sin((r / coilW) * Math.PI)) : 0],
          paint: (_s, th, p) => {
            const r = Math.hypot(p.x, p.z);
            const k = Math.floor(r / coilW);
            const c = STRAW[(k * 3 + 1) % 4].clone().multiplyScalar(0.84 + 0.16 * Math.abs(Math.sin((r / coilW) * Math.PI)));
            // the stitches that bind each turn to the last, staggered from turn to turn
            const st = ((th / TAU) * (10 + k * 5) + k * 0.37 + 100) % 1;
            return st < 0.18 ? c.lerp(STITCH, 0.55) : c;
          },
        }
      );
      const R = 0.168;
      const H = 0.112;
      const profile: Pairs = [
        [R * 0.9, 0],
        [R * 0.985, 0.008],
        [R * 1.01, 0.03],
        [R * 1.025, 0.056],
        [R * 1.01, 0.084],
        [R * 0.975, 0.103],
        [R * 0.9, H - 0.001],
        [R * 0.5, H + 0.002],
        [0, H + 0.001],
      ];
      const RIND = col(mixHexLocal(ITEM_PAL.cheeseRind, "#8a5c36", 0.45));
      const RIND_D = col(mixHexLocal(FOOD.rindDark, "#43301f", 0.35));
      const BLOOM = col(mixHexLocal(ITEM_PAL.travertine, "#9a8f7a", 0.4));
      const PASTE = col(mixHexLocal(ITEM_PAL.cheese, ITEM_PAL.crumb, 0.5));
      const PASTE_L = col(toneHex(ITEM_PAL.cheese, 0.07));
      const PASTE_D = col(toneHex(ITEM_PAL.cheeseRind, 0.06));
      // the basket's ribs round the side and its coiled base printed on the top
      const weave = (s: number, th: number, r: number): readonly [number, number] => {
        const side = smoothstep(0.08, 0.2, s) * (1 - smoothstep(0.62, 0.7, s));
        const top = smoothstep(0.74, 0.8, s);
        return [0.0034 * side * Math.sin(s * 118) * (0.7 + 0.3 * Math.abs(Math.sin(th * 20))), 0.0022 * top * Math.sin(r * 300)];
      };
      const rind = (s: number, th: number, p: THREE.Vector3): THREE.Color => {
        const r = Math.hypot(p.x, p.z);
        const c = RIND.clone().lerp(RIND_D, clamp(vnoise(p.x * 14 + p.y * 20, p.z * 14, 4) * 0.9 - 0.1 + 0.35 * (s < 0.7 ? 0.5 - 0.5 * Math.sin(s * 118) : 0.5 - 0.5 * Math.sin(r * 300)), 0, 0.85));
        // a grey-white bloom of mould dried in the hollows
        return c.lerp(BLOOM, smoothstep(0.7, 0.9, vnoise(p.x * 22 + 6, p.z * 22 + p.y * 30, 9)) * 0.32).lerp(RIND_D, (1 - smoothstep(0, 0.12, s)) * 0.5 + 0.0 * th);
      };
      const paste = (rho: number, y: number, edge: number): THREE.Color => {
        const c = PASTE.clone().lerp(PASTE_L, vnoise(rho * 40, y * 40, 3) * 0.7);
        // a few small eyes; the paste yellower and drier toward the rind
        c.lerp(PASTE_D, smoothstep(0.8, 0.9, vnoise(rho * 85 + 3, y * 85, 12)) * 0.6);
        const skin = Math.max(smoothstep(0.82, 0.97, edge), smoothstep(H - 0.014, H - 0.002, y), 1 - smoothstep(0.002, 0.014, y));
        return c.lerp(PASTE_D, skin * 0.75).lerp(RIND_D, smoothstep(0.7, 1, skin) * 0.7);
      };
      const g0 = -0.98;
      const g1 = 0.22;
      const cutSpec: CutSpec = { color: ITEM_PAL.cheese, materialType: MAT_SKIN_CLAY, steps: 10, plumMask: 0.1, paint: paste, jag: (rho) => 0.0016 * Math.sin(rho * 120) / Math.max(0.03, rho) };
      roundPiece(g, profile, { color: ITEM_PAL.cheeseRind, materialType: MAT_EARTH, a0: g1, a1: TAU + g0, segs: 50, rows: 34, plumMask: 0.2, pos: [0.012, TOP, -0.03], relief: weave, paint: rind, crease: (s, th) => 0.3 * smoothstep(0.6, 0.85, ringNoise(th, 5, s * 6, 9)), cut: cutSpec });
      // the wedge, drawn out and turned to show its face
      const mid = (g0 + g1) / 2;
      roundPiece(g, profile, { color: ITEM_PAL.cheeseRind, materialType: MAT_EARTH, a0: g0 + 0.2, a1: g1 - 0.14, segs: 10, rows: 34, plumMask: 0.2, pos: [0.012 + Math.sin(mid) * 0.105, TOP, -0.03 + Math.cos(mid) * 0.105], rot: [0, 0.5, 0], relief: weave, paint: rind, cut: cutSpec });
      // crumbs of it on the mat, and the maker's mark pressed in the top
      for (let i = 0; i < 8; i++) {
        const a = -1.5 + g.rnd() * 1.6;
        const d = 0.14 + g.rnd() * 0.09;
        const s = 0.004 + g.rnd() * 0.005;
        g.blob([Math.sin(a) * d, TOP + s * 0.5, Math.cos(a) * d], [s, s * 0.7, s * 0.9], { color: g.tone(ITEM_PAL.cheese, 0.05), materialType: MAT_SKIN_CLAY, segs: 5, plumMask: 0.05 });
      }
      g.ring([0.03, TOP + H + 0.0015, -0.07], [0, 1, 0], 0.03, 0.0035, { color: toneHex(FOOD.rindDark, -0.04), materialType: MAT_EARTH, plumMask: 0.1, sides: 4, segs: 18 });
      for (const a of [0, Math.PI / 2]) g.slab(0.04, 0.003, 0.0055, { color: toneHex(FOOD.rindDark, -0.04), materialType: MAT_EARTH, pos: [0.03, TOP + H + 0.0015, -0.07], rot: [0, a + 0.4, 0], plumMask: 0.1 });
    },
  },

  // A capon roasted whole, trussed, brushed with must and pepper until the skin is the colour of a
  // chestnut, set on an oak trencher with the lovage it was stuffed with.
  roast_fowl: {
    view: { yaw: 1.0, pitch: 0.46 },
    build: (g) => {
      // the trencher: one thick oak board, a gutter cut round it for the juices
      const TOP = 0.03;
      const OAK = col(PAL.oak);
      const OAK_L = col(PAL.ash);
      const OAK_D = col(PAL.oakDark);
      const ax = 0.17;
      const az = 0.26;
      roundPiece(
        g,
        [
          [0.96, 0],
          [1, 0.006],
          [1, TOP * 0.75],
          [0.975, TOP],
          [0.9, TOP + 0.0005],
          [0.82, TOP + 0.0005],
          [0.74, TOP + 0.0005],
          [0.4, TOP + 0.0005],
          [0, TOP + 0.0005],
        ],
        {
          color: PAL.oak,
          materialType: MAT_WOOD_Z,
          segs: 48,
          rows: 30,
          plumMask: 0.25,
          outline: (th) => squircle(th, ax, az, 4.5),
          relief: (s) => [0, -0.007 * Math.exp(-Math.pow((s - 0.62) / 0.055, 2))],
          paint: (s, _th, p) => {
            const c = OAK.clone().lerp(OAK_L, smoothstep(0.4, 0.8, vnoise(p.x * 50, p.z * 4, 3)) * 0.6).lerp(OAK_D, smoothstep(0.5, 0.85, vnoise(p.x * 36 + 9, p.z * 3, 8)) * 0.6);
            // the gutter dark with old fat
            return c.lerp(OAK_D, Math.exp(-Math.pow((s - 0.62) / 0.05, 2)) * 0.7);
          },
          crease: (s) => -0.4 * Math.exp(-Math.pow((s - 0.62) / 0.045, 2)),
        }
      );
      // the handle it hangs by
      g.box(0.07, TOP - 0.004, 0.085, 0.008, { color: g.tone(PAL.oak, 0.04), topColor: PAL.ash, bottomColor: PAL.oakDark, materialType: MAT_WOOD_Z, pos: [0, (TOP - 0.004) / 2, -az - 0.03], plumMask: 0.25 });
      g.ring([0, TOP - 0.003, -az - 0.045], [0, 1, 0], 0.012, 0.005, { color: PAL.oakDark, materialType: MAT_WOOD_Z, plumMask: 0.3, sides: 5, segs: 12 });

      const y0 = TOP - 0.004;
      // the body, breast up, the neck end toward +Z
      const girth = table([
        [0, 0],
        [0.02, 0.03],
        [0.1, 0.062],
        [0.3, 0.09],
        [0.55, 0.1],
        [0.78, 0.088],
        [0.92, 0.058],
        [0.985, 0.03],
        [1, 0],
      ]);
      const TAN = col("#a98350");
      const GLOSS = col("#dcc592");
      const CHEST = col("#6c3f25");
      const CHAR = col("#40261a");
      // breast and back: golden-tan with a pale glossy sheen on top, scorched at the ends and the keel
      const skin = (a: number, t: number, p: THREE.Vector3): THREE.Color => {
        const up = Math.max(0, Math.sin(a));
        const c = TAN.clone().lerp(CHEST, smoothstep(0.55, 0.75, vnoise(p.x * 13 + 2, p.z * 13 + p.y * 9, 5)) * 0.5 + (1 - up) * 0.35);
        c.lerp(GLOSS, Math.pow(up, 3) * 0.75 * smoothstep(0.2, 0.45, vnoise(p.x * 9 + 4, p.z * 8, 7) + 0.25) * (1 - Math.exp(-Math.pow((a - Math.PI / 2) / 0.12, 2))));
        return c.lerp(CHAR, Math.exp(-Math.pow((a - Math.PI / 2) / 0.07, 2)) * 0.5 * smoothstep(0.25, 0.4, t) * (1 - smoothstep(0.8, 0.95, t)) + (1 - smoothstep(0, 0.1, Math.min(t, 1 - t))) * 0.8);
      };
      // drumsticks and wing tips: deep chestnut, a little glossier where fat ran down
      const limb = (t: number, p: THREE.Vector3): THREE.Color => CHEST.clone().lerp(TAN, 0.25 * (1 - t) * smoothstep(0.4, 0.7, vnoise(p.x * 20, p.z * 20 + p.y * 12, 3))).lerp(GLOSS, 0.18 * smoothstep(0.6, 0.85, vnoise(p.x * 26 + 3, p.y * 26, 8))).lerp(CHAR, smoothstep(0.75, 1, t) * 0.7);
      sweep(g, (t) => ({ c: [0, y0 + girth(t) * 0.78 + 0.004, lerp(-0.14, 0.15, t)], w: [1, 0, 0], h: [0, 1, 0], rw: girth(t) * 1.02, rh: girth(t) * 0.84 }), {
        color: FOOD.golden,
        materialType: MAT_LEATHER,
        nu: 28,
        nv: 30,
        plumMask: 0.15,
        // flat where it sits, a keel along the breastbone with the breast full either side of it
        shape: (a) => 1 - 0.3 * Math.pow(Math.max(0, -Math.sin(a)), 2) + 0.05 * Math.exp(-Math.pow((a - Math.PI / 2) / 0.09, 2)) + 0.045 * Math.pow(Math.max(0, Math.sin(a)), 2) * Math.pow(Math.abs(Math.cos(a)), 0.6),
        paint: skin,
        bevel: (a) => 0.14 + 0.4 * Math.pow(Math.max(0, Math.sin(a)), 5),
      });
      // the legs: fat thighs against the body, drumsticks drawn up and crossed over the vent, bones out
      const ankles: V3[] = [];
      for (const sx of [-1, 1]) {
        const leg = path([
          [sx * 0.07, y0 + 0.052, -0.035],
          [sx * 0.098, y0 + 0.075, -0.085],
          [sx * 0.078, y0 + 0.115, -0.14],
          [sx * 0.03, y0 + 0.142, -0.176],
          [sx * -0.004, y0 + 0.154, -0.196],
        ]);
        const fat = table([
          [0, 0],
          [0.04, 0.03],
          [0.25, 0.044],
          [0.5, 0.04],
          [0.75, 0.024],
          [0.93, 0.014],
          [1, 0.012],
        ]);
        sweep(g, (t) => ({ ...leg(t), rw: fat(t), rh: fat(t) * 0.92 }), {
          color: FOOD.golden,
          materialType: MAT_LEATHER,
          nu: 14,
          nv: 20,
          plumMask: 0.15,
          paint: (_a, t, p) => limb(t, p),
          bevel: (a) => 0.14 + 0.4 * Math.pow(Math.max(0, Math.sin(a)), 5),
        });
        const k = leg(1);
        const bone = (d: number): V3 => [k.c[0] + k.s[0] * d, k.c[1] + k.s[1] * d, k.c[2] + k.s[2] * d];
        g.cord([bone(-0.012), bone(0.012), bone(0.03)], (t) => lerp(0.0075, 0.009, t), { color: PAL.bone, topColor: PAL.boneBright, bottomColor: PAL.boneShade, materialType: MAT_ORGANIC, plumMask: 0.15, sides: 7, segs: 6 });
        g.blob(bone(0.035), [0.0125, 0.011, 0.0125], { color: PAL.bone, topColor: PAL.boneBright, bottomColor: PAL.boneShade, materialType: MAT_ORGANIC, segs: 7, plumMask: 0.15 });
        ankles.push(leg(0.95).c);
        // the wing: upper arm to a rounded elbow, the forearm folded back and its tip tucked under the body
        const upper = path([
          [sx * 0.078, y0 + 0.088, 0.108],
          [sx * 0.104, y0 + 0.078, 0.08],
          [sx * 0.116, y0 + 0.064, 0.045],
        ]);
        const ufat = table([
          [0, 0],
          [0.1, 0.021],
          [0.5, 0.027],
          [1, 0.025],
        ]);
        sweep(g, (t) => ({ ...upper(t), rw: ufat(t) * 0.8, rh: ufat(t) * 1.1 }), {
          color: FOOD.golden,
          materialType: MAT_LEATHER,
          nu: 12,
          nv: 10,
          plumMask: 0.15,
          paint: (a, t, p) => skin(a, 0.5, p).lerp(CHEST, smoothstep(0.5, 1, t) * 0.6),
        });
        const elbow: V3 = [sx * 0.118, y0 + 0.062, 0.042];
        g.blob(elbow, [0.0245, 0.026, 0.025], { color: "#7a4a2b", topColor: "#8a5a34", materialType: MAT_LEATHER, segs: 8, plumMask: 0.15 });
        const fore = path([
          elbow,
          [sx * 0.118, y0 + 0.042, 0.008],
          [sx * 0.104, y0 + 0.026, -0.02],
          [sx * 0.07, y0 + 0.02, -0.03],
        ]);
        const ffat = table([
          [0, 0.022],
          [0.3, 0.02],
          [0.75, 0.012],
          [0.97, 0.005],
          [1, 0],
        ]);
        sweep(g, (t) => ({ ...fore(t), rw: ffat(t) * 0.85, rh: ffat(t) * 1.05 }), {
          color: "#6c3f25",
          materialType: MAT_LEATHER,
          nu: 12,
          nv: 14,
          plumMask: 0.15,
          paint: (_a, t, p) => limb(t * 0.8, p),
        });
      }
      // trussed: twine round the two ankles and down round the tail
      const [la, ra] = ankles;
      const mid: V3 = [(la[0] + ra[0]) / 2, (la[1] + ra[1]) / 2, (la[2] + ra[2]) / 2];
      g.ring(mid, [0.1, 0.55, -0.8], 0.021, 0.0036, { color: g.tone(PAL.hemp, 0.03), materialType: MAT_HAIR, plumMask: 0.2, sides: 5, segs: 14 });
      g.ring([mid[0], mid[1] - 0.003, mid[2] + 0.004], [0.0, 0.5, -0.85], 0.022, 0.0036, { color: g.tone(PAL.hemp, 0.03), materialType: MAT_HAIR, plumMask: 0.2, sides: 5, segs: 14 });
      knot(g, [mid[0], mid[1] + 0.02, mid[2] + 0.01], 0.0045, [0, 0.2, 1]);
      // the parson's nose
      g.blob([0, y0 + 0.05, -0.145], [0.022, 0.02, 0.02], { color: FOOD.goldenDark, topColor: FOOD.golden, materialType: MAT_LEATHER, segs: 8, plumMask: 0.15 });
      // lovage, and the juices in the gutter
      for (const [x, z, a, len] of [
        [0.12, 0.17, 0.5, 0.075],
        [0.135, 0.15, 1.3, 0.07],
        [0.11, 0.185, -0.3, 0.06],
        [-0.125, -0.15, 3.6, 0.07],
        [-0.135, -0.13, 4.5, 0.06],
      ] as const) {
        leaf(g, [x, TOP + 0.003, z], [Math.sin(a), 0.25, Math.cos(a)], [0, 1, 0], len, len * 0.62, g.tone(ITEM_PAL.leaf, 0.05), { tip: FOOD.bayLight, curl: 0.2, thick: 0.002 });
      }
      for (const [x, z, s] of [
        [-0.12, 0.08, 0.02],
        [0.125, -0.06, 0.024],
        [0.02, 0.215, 0.018],
      ] as const) {
        g.blob([x, TOP - 0.003, z], [s * 0.6, 0.003, s], { color: FOOD.garumLight, topColor: FOOD.goldenLight, materialType: MAT_GLASS, segs: 8, plumMask: 0.1 });
      }
    },
  },
};

/** Two hex colours mixed (the kit's `mixHex`, kept local so this file's imports stay the kit's public tools). */
function mixHexLocal(a: string, b: string, t: number): string {
  return `#${col(a).lerp(col(b), t).getHexString()}`;
}
