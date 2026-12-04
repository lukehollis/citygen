// Inventory items: the goods half of the catalog's "cargo" category (the strongbox and the curule stool,
// the brazier, market baskets, the garden urn, the altar, the hive, crated amphorae, the handcart, the
// ship model and the equestrian bronze). See ./itemKit for the conventions and ./drink for the exemplar.
import * as THREE from "three";
import type { PartColorSpec } from "../romanCharacterRig";
import {
  clamp,
  claySkin,
  col,
  ITEM_PAL,
  LAID_X,
  LAID_Z,
  lerp,
  MAT_BRONZE,
  MAT_EARTH,
  MAT_HAIR,
  MAT_LEATHER,
  MAT_METAL,
  MAT_ORGANIC,
  MAT_SKIN_CLAY,
  leaf,
  MAT_TEXTILE,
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
  type V3,
} from "./itemKit";

const TAU = Math.PI * 2;

// Colours the two palettes have no word for: dulled, and related to their neighbours.
const SOOT = "#2a2422";
const EMBER = "#8a3d2c"; // a coal's dull red face, never orange
const ASH = "#b4aea3";
const OLIVE_TOP = "#737d5c";
const OLIVE_TOP_DARK = "#5b664b";
const BARK = "#74695b";
const BARK_DARK = "#4b4239";
const MOSS = "#7d8563";
const SOIL = "#4a3b30";
const BRAMBLE = "#6e5136";

// --- helpers ------------------------------------------------------------------------------------------

/** A point of a sub-assembly (built about its own origin) set down at `pos`, turned by `rot` (Euler XYZ). */
function placer(pos: V3, rot: V3 = [0, 0, 0]): (x: number, y: number, z: number) => V3 {
  const e = new THREE.Euler(rot[0], rot[1], rot[2], "XYZ");
  return (x, y, z) => {
    const v = new THREE.Vector3(x, y, z).applyEuler(e);
    return [v.x + pos[0], v.y + pos[1], v.z + pos[2]];
  };
}

type P4 = readonly [number, number, number, number];

interface LimbSpec extends PartColorSpec {
  /** rows a span between two points (default 4) */
  per?: number;
  sides?: number;
  /** scale of the round section: [along `side`, across it] */
  squash?: readonly [number, number];
  /** the direction the section's first axis keeps to (default +Z) */
  side?: V3;
  /** cut the ends square instead of rounding them */
  flat?: boolean;
  /** `up` is how far the surface faces the sky there (-1 underside .. 1 top) */
  paint?: (t: number, phi: number, p: THREE.Vector3, up: number) => THREE.Color | null;
  crease?: (t: number, phi: number, p: THREE.Vector3, up: number) => number;
  bevel?: (t: number, phi: number) => number;
  /** share of the radius added at (t, phi): muscle, bark, locks of hair */
  bump?: (t: number, phi: number) => number;
}

/**
 * A limb: a round member through points that each carry their own radius ([x, y, z, r]), swelling at
 * its joints and painted over its whole surface. Legs, necks, trunks, branches, cast bronze bars.
 */
function limb(g: GearSculptor, pts: readonly P4[], spec: LimbSpec): void {
  const n = pts.length;
  const per = spec.per ?? 4;
  const sides = spec.sides ?? 8;
  const body = (n - 1) * per;
  const last = body + 2;
  const curve = new THREE.CatmullRomCurve3(
    pts.map((q) => new THREE.Vector3(q[0], q[1], q[2])),
    false,
    "centripetal"
  );
  const ref = new THREE.Vector3(...(spec.side ?? [0, 0, 1]));
  const sq = spec.squash ?? [1, 1];
  const C: THREE.Vector3[] = [];
  const N: THREE.Vector3[] = [];
  const B: THREE.Vector3[] = [];
  const R: number[] = [];
  const T: number[] = [];
  for (let j = 0; j <= last; j++) {
    const t = clamp(j - 1, 0, body) / body;
    const c = curve.getPoint(t);
    const tan = curve.getTangent(t).normalize();
    const nn = ref.clone().addScaledVector(tan, -ref.dot(tan));
    if (nn.lengthSq() < 1e-6) nn.set(1, 0, 0).addScaledVector(tan, -tan.x);
    nn.normalize();
    const f = t * (n - 1);
    const i = Math.min(n - 2, Math.floor(f));
    let r = lerp(pts[i][3], pts[i + 1][3], smoothstep(0, 1, f - i));
    if (j === 0 || j === last) {
      if (!spec.flat) c.addScaledVector(tan, (j === 0 ? -0.5 : 0.5) * r);
      r = 0;
    }
    C.push(c);
    N.push(nn);
    B.push(new THREE.Vector3().crossVectors(tan, nn).normalize());
    R.push(r);
    T.push(t);
  }
  const row = (v: number): number => Math.round(v * last);
  const upOf = (j: number, phi: number): number => N[j].y * Math.cos(phi) + B[j].y * Math.sin(phi);
  g.patch(
    sides,
    last,
    (u, v, out) => {
      const j = row(v);
      const phi = u * TAU;
      const r = R[j] * (1 + (spec.bump ? spec.bump(T[j], phi) : 0));
      out.copy(C[j]).addScaledVector(N[j], Math.cos(phi) * r * sq[0]).addScaledVector(B[j], Math.sin(phi) * r * sq[1]);
    },
    {
      plumMask: 0.15,
      ...spec,
      closeU: true,
      paint: spec.paint ? (u, v, p) => spec.paint!(T[row(v)], u * TAU, p, upOf(row(v), u * TAU)) : undefined,
      crease: spec.crease ? (u, v, p) => spec.crease!(T[row(v)], u * TAU, p, upOf(row(v), u * TAU)) : undefined,
      bevel: (u, v) => (spec.bevel ? spec.bevel(T[row(v)], u * TAU) : 0.16),
    }
  );
}

/** A monotone curve through rows [x, a, b, ...] read at x for column k: never overshoots a row. */
function tableAt(rows: readonly (readonly number[])[], x: number, k: number): number {
  let i = 0;
  while (i < rows.length - 2 && x > rows[i + 1][0]) i++;
  const r0 = rows[Math.max(0, i - 1)];
  const r1 = rows[i];
  const r2 = rows[i + 1];
  const r3 = rows[Math.min(rows.length - 1, i + 2)];
  const h = r2[0] - r1[0] || 1e-6;
  const t = clamp((x - r1[0]) / h, 0, 1);
  const minmod = (p: number, q: number): number => (p * q <= 0 ? 0 : Math.abs(p) < Math.abs(q) ? p : q);
  const s12 = (r2[k] - r1[k]) / h;
  const s01 = i > 0 ? (r1[k] - r0[k]) / (r1[0] - r0[0] || 1e-6) : s12;
  const s23 = i < rows.length - 2 ? (r3[k] - r2[k]) / (r3[0] - r2[0] || 1e-6) : s12;
  const m1 = minmod(s01, s12) * h;
  const m2 = minmod(s12, s23) * h;
  const t2 = t * t;
  const t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * r1[k] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * r2[k] + (t3 - t2) * m2;
}

/** A section outline a sculptor would block in: `a` across, `up` and `down` the two half-heights, `e` how square (2 round, 3 boxy). */
function bodySection(phi: number, a: number, up: number, down: number, e = 2.4): [number, number] {
  const c = Math.cos(phi);
  const s = Math.sin(phi);
  const k = 2 / e;
  return [a * Math.sign(c) * Math.pow(Math.abs(c), k), (s >= 0 ? up : down) * Math.sign(s) * Math.pow(Math.abs(s), k)];
}

interface LoftSpec extends PartColorSpec {
  nu?: number;
  nv?: number;
  /** the axis `across` keeps to (default +Z, the side of a figure facing +X) */
  side?: V3;
  /** `up` is how far the surface faces the sky (-1 underside .. 1 top) */
  paint?: (t: number, phi: number, p: THREE.Vector3, up: number) => THREE.Color | null;
  crease?: (t: number, phi: number, p: THREE.Vector3, up: number) => number;
  bevel?: (t: number, phi: number, up: number) => number;
}

/**
 * A body lofted along a spine: a horse's barrel, neck and head, a rider's torso. `shape(t, phi)` is the
 * section's point [across, up] in metres in the spine's frame (`across` along `side`, `up` square to the
 * spine in the plane it bends in), so a section can be any outline: flat-backed, deep-chested, jowled.
 * Close the ends by bringing the shape to nothing at t = 0 and 1.
 */
function loft(g: GearSculptor, spine: readonly V3[], shape: (t: number, phi: number) => readonly [number, number], spec: LoftSpec): void {
  const nu = spec.nu ?? 16;
  const nv = spec.nv ?? 24;
  const curve = new THREE.CatmullRomCurve3(
    spine.map((q) => new THREE.Vector3(q[0], q[1], q[2])),
    false,
    "centripetal"
  );
  const ref = new THREE.Vector3(...(spec.side ?? [0, 0, 1]));
  const C: THREE.Vector3[] = [];
  const S: THREE.Vector3[] = [];
  const U: THREE.Vector3[] = [];
  for (let j = 0; j <= nv; j++) {
    const t = j / nv;
    const T = curve.getTangentAt(t);
    const s = ref.clone().addScaledVector(T, -ref.dot(T)).normalize();
    C.push(curve.getPointAt(t));
    S.push(s);
    U.push(new THREE.Vector3().crossVectors(s, T).normalize());
  }
  const row = (v: number): number => Math.round(v * nv);
  const upOf = (j: number, phi: number): number => {
    const t = j / nv;
    const d = 0.02;
    const [a0, b0] = shape(t, phi - d);
    const [a1, b1] = shape(t, phi + d);
    // the outline runs counter-clockwise in (across, up): its outward normal is (db, -da)
    const nx = b1 - b0;
    const ny = -(a1 - a0);
    const l = Math.hypot(nx, ny) || 1;
    return (S[j].y * nx + U[j].y * ny) / l;
  };
  const { paint, crease, bevel, ...rest } = spec;
  g.patch(
    nu,
    nv,
    (u, v, out) => {
      const j = row(v);
      const [a, b] = shape(j / nv, u * TAU);
      out.copy(C[j]).addScaledVector(S[j], a).addScaledVector(U[j], b);
    },
    {
      plumMask: 0.15,
      ...rest,
      closeU: true,
      flip: true,
      paint: paint ? (u, v, p) => paint(row(v) / nv, u * TAU, p, upOf(row(v), u * TAU)) : undefined,
      crease: crease ? (u, v, p) => crease(row(v) / nv, u * TAU, p, upOf(row(v), u * TAU)) : undefined,
      bevel: (u, v) => (bevel ? bevel(row(v) / nv, u * TAU, upOf(row(v), u * TAU)) : 0.14),
    }
  );
}

/** Capital letters cut into stone, drawn as strokes in a unit box (x right, y up): [stroke points][] */
const GLYPHS: Record<string, readonly (readonly (readonly [number, number])[])[]> = {
  S: [
    [
      [0.86, 0.84],
      [0.62, 1.0],
      [0.3, 0.97],
      [0.12, 0.78],
      [0.26, 0.57],
      [0.72, 0.44],
      [0.9, 0.24],
      [0.74, 0.04],
      [0.38, 0.0],
      [0.1, 0.14],
    ],
  ],
  P: [
    [
      [0.16, 0.0],
      [0.16, 1.0],
    ],
    [
      [0.16, 1.0],
      [0.6, 1.0],
      [0.86, 0.86],
      [0.86, 0.64],
      [0.6, 0.5],
      [0.16, 0.5],
    ],
  ],
  R: [
    [
      [0.14, 0.0],
      [0.14, 1.0],
    ],
    [
      [0.14, 1.0],
      [0.58, 1.0],
      [0.84, 0.86],
      [0.84, 0.64],
      [0.58, 0.52],
      [0.14, 0.52],
    ],
    [
      [0.44, 0.52],
      [0.92, 0.0],
    ],
  ],
  Q: [
    [
      [0.5, 1.0],
      [0.14, 0.82],
      [0.06, 0.5],
      [0.14, 0.18],
      [0.5, 0.0],
      [0.86, 0.18],
      [0.94, 0.5],
      [0.86, 0.82],
      [0.5, 1.0],
    ],
    [
      [0.58, 0.18],
      [1.02, -0.12],
    ],
  ],
};

interface MouldSpec extends PartColorSpec {
  /** radius of the block's upright corners (default 4 mm) */
  corner?: number;
  /** rows a span of the profile (default 2) */
  per?: number;
  /** facets along each side (default 3) */
  sideSegs?: number;
  paint?: (p: THREE.Vector3, v: number, nx: number, nz: number) => THREE.Color | null;
  crease?: (p: THREE.Vector3, v: number, nx: number, nz: number) => number;
}

/**
 * Mouldings run round a rectangular block, the mason's version of a turned piece: `profile` is
 * [offset out from the block's face, height] from foot to top, the block is 2 hw by 2 hd. An offset of
 * minus the half-width closes it to the centre (a flat top). Arrises are rubbed, re-entrant angles hold dirt.
 */
function moulded(g: GearSculptor, profile: readonly (readonly [number, number])[], hw: number, hd: number, spec: MouldSpec): void {
  const rc = spec.corner ?? 0.004;
  const ns = spec.sideSegs ?? 3;
  const per = spec.per ?? 2;
  const m = Math.min(hw, hd);
  const n = profile.length;
  // the perimeter: the +Z face left to right, then round by +X, -Z and -X, the way a turned piece runs
  const ring: { cx: number; cz: number; dx: number; dz: number; edge: number }[] = [];
  const faces: readonly (readonly [number, number, number, number])[] = [
    [0, 1, 1, 0],
    [1, 0, 0, -1],
    [0, -1, -1, 0],
    [-1, 0, 0, 1],
  ];
  for (const [nx, nz, ax, az] of faces) {
    const halfN = (nx !== 0 ? hw : hd) - rc;
    const halfA = (ax !== 0 ? hw : hd) - rc;
    for (let k = 0; k <= ns; k++) {
      const s = lerp(-1, 1, k / ns);
      ring.push({ cx: nx * halfN + ax * halfA * s, cz: nz * halfN + az * halfA * s, dx: nx, dz: nz, edge: k === 0 || k === ns ? 0.35 : 0 });
    }
    ring.push({ cx: nx * halfN + ax * halfA, cz: nz * halfN + az * halfA, dx: (nx + ax) * Math.SQRT1_2, dz: (nz + az) * Math.SQRT1_2, edge: 0.55 });
  }
  const nu = ring.length;
  const nv = (n - 1) * per;
  const at = (j: number): [number, number] => {
    const f = j / per;
    const i = Math.min(n - 2, Math.floor(f));
    return [lerp(profile[i][0], profile[i + 1][0], f - i), lerp(profile[i][1], profile[i + 1][1], f - i)];
  };
  const rowBevel: number[] = [];
  const rowCrease: number[] = [];
  for (let j = 0; j <= nv; j++) {
    let bev = 0.12;
    let cr = 0;
    const i = j / per;
    if (Number.isInteger(i) && i > 0 && i < n - 1) {
      const ao = profile[i][0] - profile[i - 1][0];
      const ay = profile[i][1] - profile[i - 1][1];
      const bo = profile[i + 1][0] - profile[i][0];
      const by = profile[i + 1][1] - profile[i][1];
      const turn = (ao * by - ay * bo) / Math.max(1e-9, Math.hypot(ao, ay) * Math.hypot(bo, by));
      if (turn > 0) bev = 0.2 + 0.7 * turn;
      else cr = 0.6 * turn;
    }
    rowBevel.push(bev);
    rowCrease.push(cr);
  }
  const idx = (u: number): number => Math.round(u * nu) % nu;
  g.patch(
    nu,
    nv,
    (u, v, out) => {
      const e = ring[idx(u)];
      const [o, y] = at(Math.round(v * nv));
      if (o >= -rc) out.set(e.cx + e.dx * (rc + o), y, e.cz + e.dz * (rc + o));
      else {
        const s = Math.max(0, 1 + (o + rc) / Math.max(1e-6, m - rc));
        out.set(e.cx * s, y, e.cz * s);
      }
    },
    {
      plumMask: 0.2,
      ...spec,
      closeU: true,
      paint: spec.paint ? (u, v, p) => spec.paint!(p, v, ring[idx(u)].dx, ring[idx(u)].dz) : undefined,
      crease: (u, v, p) => rowCrease[Math.round(v * nv)] + (spec.crease ? spec.crease(p, v, ring[idx(u)].dx, ring[idx(u)].dz) : 0),
      bevel: (u, v) => Math.min(1, rowBevel[Math.round(v * nv)] + ring[idx(u)].edge),
    }
  );
}

/** Travertine as a mason leaves it and the weather finds it: slow warm clouds, damp at the foot, soot from `sootFrom` up. */
function travertineSkin(seed: number, o: { mossTo?: number; sootFrom?: number; streakFrom?: number } = {}): (p: THREE.Vector3) => THREE.Color {
  const B = col(ITEM_PAL.travertine);
  const D = col(ITEM_PAL.travertineDark);
  const L = col(toneHex(ITEM_PAL.travertine, 0.05));
  const M = col(MOSS);
  const S = col(SOOT);
  return (p) => {
    const a = p.x * 1.0 + p.z * 0.83;
    const c = B.clone().lerp(D, vnoise(a * 7, p.y * 16, seed) * 0.5);
    c.lerp(L, smoothstep(0.5, 0.9, vnoise(a * 3, p.y * 40, seed + 3)) * 0.6);
    if (o.mossTo) c.lerp(M, (1 - smoothstep(0, o.mossTo, p.y)) * (0.35 + 0.5 * vnoise(a * 12, p.y * 30, seed + 5)));
    // rain carries the cornice's dirt down the face in streaks
    if (o.streakFrom) c.lerp(D, smoothstep(o.streakFrom - 0.12, o.streakFrom, p.y) * (1 - smoothstep(o.streakFrom, o.streakFrom + 0.004, p.y)) * smoothstep(0.45, 0.8, vnoise(a * 26, 1, seed + 9)) * 0.7);
    if (o.sootFrom) c.lerp(S, smoothstep(o.sootFrom - 0.012, o.sootFrom + 0.01, p.y) * (0.35 + 0.5 * vnoise(a * 14, p.z * 20, seed + 11)));
    return c;
  };
}

/** The open pores travertine is known by: short level holes, cut in as dark dashes on the faces of a block. */
function travertinePores(g: GearSculptor, count: number, hw: number, hd: number, y0: number, y1: number): void {
  for (let k = 0; k < count; k++) {
    const face = Math.floor(g.rnd() * 4);
    const s = lerp(-0.82, 0.82, g.rnd());
    const y = lerp(y0, y1, g.rnd());
    const len = lerp(0.008, 0.022, g.rnd());
    const front = face % 2 === 0;
    const sign = face < 2 ? 1 : -1;
    g.slab(front ? len : 0.0016, lerp(0.0022, 0.004, g.rnd()), front ? 0.0016 : len, {
      color: toneHex(ITEM_PAL.travertineDark, -0.14),
      materialType: MAT_EARTH,
      pos: front ? [s * hw, y, sign * (hd + 0.0002)] : [sign * (hw + 0.0002), y, s * hd],
      plumMask: 0.1,
      creaseSunMask: -0.5,
    });
  }
}

/** A flat iron band from a to b on a face whose normal is n: the smith's strap, its edges rubbed bright. */
function strap(g: GearSculptor, a: V3, b: V3, n: V3, width: number, hex: string = PAL.ironDark, thick = 0.005): void {
  g.ribbon([a, b], n, width, thick, { color: g.tone(hex, 0.03), materialType: MAT_METAL, polyline: true, plumMask: 0.15, bevelBoost: 1.15, crown: 0.3 });
}

/** A domed nail head. */
function stud(g: GearSculptor, p: V3, n: V3, r: number, brass = false): void {
  g.rivet(p, n, r, {
    color: brass ? PAL.brass : PAL.iron,
    topColor: brass ? PAL.brassBright : PAL.ironBright,
    materialType: brass ? MAT_BRONZE : MAT_METAL,
    plumMask: 0.1,
    height: r * 0.85,
  });
}

/** A rope's twist: the radius of a cord laid up from strands. */
const twist = (r: number, turns: number, depth = 0.2) => (t: number): number => r * (1 + depth * Math.sin(t * TAU * turns));

/** Points round a circle of radius r at height y (a closed loop for a cord: the last point repeats the first). */
function loop(r: number, y: number, n: number, o: { cx?: number; cz?: number; oval?: readonly [number, number]; from?: number; to?: number } = {}): V3[] {
  const pts: V3[] = [];
  const a0 = o.from ?? 0;
  const a1 = o.to ?? TAU;
  for (let i = 0; i <= n; i++) {
    const a = lerp(a0, a1, i / n);
    pts.push([(o.cx ?? 0) + Math.sin(a) * r * (o.oval?.[0] ?? 1), y, (o.cz ?? 0) + Math.cos(a) * r * (o.oval?.[1] ?? 1)]);
  }
  return pts;
}

interface WovenSpec {
  cx: number;
  cz: number;
  oval?: readonly [number, number];
  /** uprights round the piece (an even number, so the weave meets itself) */
  stakes: number;
  rows: number;
  y0: number;
  y1: number;
  /** how far a weaver stands out where it passes in front of a stake */
  depth: number;
  colors: readonly string[];
  stakeColor: string;
  /** the dark seen between the rods */
  lining: string;
  sides?: number;
}

/**
 * A wall woven as a basket-maker weaves it: every row a rod of its own that passes in front of one stake
 * and behind the next, the row above it the other way about, the stakes showing where the rods go behind.
 */
function woven(g: GearSculptor, radiusAt: (y: number) => number, o: WovenSpec): void {
  const ov = o.oval ?? [1, 1];
  const dy = (o.y1 - o.y0) / o.rows;
  const rr = dy * 0.56;
  const n = o.stakes * 2;
  for (let j = 0; j < o.rows; j++) {
    const y = o.y0 + (j + 0.5) * dy;
    const R = radiusAt(y);
    const pts: V3[] = [];
    for (let i = 0; i <= n + 2; i++) {
      const a = (i / n) * TAU;
      const front = i % 2 === 0 ? ((i / 2 + j) % 2 === 0 ? 1 : -1) : 0;
      const r = R + front * o.depth;
      pts.push([o.cx + Math.sin(a) * r * ov[0], y + (g.rnd() - 0.5) * dy * 0.14, o.cz + Math.cos(a) * r * ov[1]]);
    }
    const c = g.tone(o.colors[j % o.colors.length], 0.04);
    g.cord(pts, rr, { color: c, topColor: toneHex(c, 0.05), bottomColor: toneHex(c, -0.07), materialType: MAT_HAIR, segs: n + 6, sides: o.sides ?? 4, plumMask: 0.25 });
  }
  for (let i = 0; i < o.stakes; i++) {
    const a = (i / o.stakes) * TAU;
    const pts: V3[] = [];
    for (let k = 0; k <= 4; k++) {
      const y = lerp(o.y0, o.y1, k / 4);
      const r = radiusAt(y);
      pts.push([o.cx + Math.sin(a) * r * ov[0], y, o.cz + Math.cos(a) * r * ov[1]]);
    }
    g.cord(pts, rr * 0.8, { color: g.tone(o.stakeColor, 0.04), materialType: MAT_HAIR, segs: 8, sides: 4, plumMask: 0.25 });
  }
  // the dark of the inside
  const prof: [number, number][] = [];
  for (let k = 0; k <= 5; k++) {
    const y = lerp(o.y0, o.y1, k / 5);
    prof.push([radiusAt(y) - o.depth * 0.6, y]);
  }
  turned(g, prof, { color: o.lining, materialType: MAT_HAIR, segs: 18, rows: 5, wobble: 0, oval: o.oval ? [o.oval[0], o.oval[1]] : undefined, pos: [o.cx, 0, o.cz], plumMask: 0.3 });
}

/** One round fruit with a cheek of another colour, a dimple at the stalk and (pomegranates) its crown. */
function fruit(g: GearSculptor, c: V3, r: number, hex: string, o: { blush?: string; squash?: number; pear?: boolean; crown?: boolean; stalk?: boolean; seed?: number; tilt?: V3 } = {}): void {
  const A = col(hex);
  const Bc = col(o.blush ?? toneHex(hex, 0.08));
  const seed = o.seed ?? 1;
  const tilt = o.tilt ?? [0, 0, 0];
  orb(g, c, [r, r * (o.squash ?? 0.92), r], {
    color: hex,
    materialType: MAT_EARTH,
    nu: 10,
    nv: 7,
    plumMask: 0.15,
    // a pear draws in to its neck; every fruit dimples where the stalk was
    bump: (_th, ph) => (o.pear ? -0.34 * smoothstep(0.5, 0.95, ph) + 0.1 * Math.sin(ph * Math.PI) : 0) - 0.16 * smoothstep(0.86, 1, ph),
    paint: (th, ph) => A.clone().lerp(Bc, clamp(0.5 + 0.5 * Math.cos(th - seed * 1.9), 0, 1) * 0.75 * (0.5 + 0.5 * vnoise(Math.cos(th) * 3 + seed, ph * 5, seed))).multiplyScalar(0.9 + 0.14 * ph),
    crease: (_th, ph) => -0.5 * smoothstep(0.9, 1, ph),
  });
  const top = r * (o.squash ?? 0.92) * (o.pear ? 0.98 : 0.86);
  if (o.crown) {
    turned(
      g,
      [
        [r * 0.2, top - r * 0.08],
        [r * 0.24, top + r * 0.16],
        [r * 0.38, top + r * 0.34],
      ],
      { color: toneHex(hex, -0.08), materialType: MAT_EARTH, segs: 6, rows: 2, smooth: false, wobble: 0.05, thickness: r * 0.07, innerColor: toneHex(hex, -0.16), pos: [c[0], c[1], c[2]], rot: tilt, plumMask: 0.15 }
    );
  }
  if (o.stalk) g.rod([c[0], c[1] + top - r * 0.12, c[2]], [c[0] + r * 0.14, c[1] + top + r * 0.36, c[2] + r * 0.08], r * 0.05, r * 0.07, { color: PAL.walnut, materialType: MAT_ORGANIC, plumMask: 0.2, sides: 5 });
}

export const GOODS: ItemSet = {
  // The household strongbox: oak boards under a cage of iron straps, every strap nailed with domed heads,
  // a brass lock plate with its hasp let down from the lid, drop rings at the ends to carry it by.
  iron_strongbox: {
    view: { yaw: 0.6, pitch: 0.4 },
    build: (g) => {
      const W = 0.44;
      const D = 0.27;
      const H = 0.2;
      const Y0 = 0.032;
      const T = 0.02;
      const top = Y0 + H;
      const board = (hex: string, mat: number): PartColorSpec => {
        const c = g.tone(hex, 0.05);
        return { color: c, topColor: toneHex(c, 0.03), bottomColor: toneHex(c, -0.07), materialType: mat, plumMask: 0.2 };
      };
      // the dark of the inside behind every joint
      g.slab(W - 0.014, H - 0.012, D - 0.014, { color: ITEM_PAL.pitch, materialType: MAT_WOOD_Z, pos: [0, Y0 + H / 2, 0], plumMask: 0.1 });
      // three boards a side, the ends housed between front and back
      for (let k = 0; k < 3; k++) {
        const y = Y0 + (k + 0.5) * (H / 3);
        for (const sz of [-1, 1]) g.box(W, H / 3 - 0.0025, T, 0.0045, { ...board(PAL.oak, MAT_WOOD_Z), pos: [0, y, sz * (D / 2 - T / 2)] });
        for (const sx of [-1, 1]) g.box(T, H / 3 - 0.0025, D - 2 * T + 0.004, 0.0045, { ...board(PAL.oak, MAT_WOOD_Z), pos: [sx * (W / 2 - T / 2), y, 0] });
      }
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) g.box(0.062, Y0 + 0.006, 0.062, 0.007, { ...board(PAL.oakDark, MAT_WOOD_Z), pos: [sx * (W / 2 - 0.036), (Y0 + 0.006) / 2, sz * (D / 2 - 0.036)] });
      }
      // the lid: three boards, proud of the carcase all round
      const LW = W + 0.026;
      const LD = D + 0.026;
      const LT = 0.036;
      const lidTop = top + 0.002 + LT;
      for (let k = -1; k <= 1; k++) {
        g.box(LW, LT, LD / 3 - 0.0025, 0.006, { ...board(PAL.oak, MAT_ORGANIC), topColor: toneHex(PAL.ash, -0.06), pos: [0, top + 0.002 + LT / 2, (k * LD) / 3] });
      }

      const F = D / 2;
      const SX = 0.132;
      // upright straps on the front run on over the lid and down the back, where they are the hinges
      for (const sx of [-1, 1]) {
        const x = sx * SX;
        strap(g, [x, Y0 + 0.004, F], [x, top, F], [0, 0, 1], 0.03);
        strap(g, [x, Y0 + 0.004, -F], [x, top, -F], [0, 0, -1], 0.03);
        strap(g, [x, top + 0.004, LD / 2], [x, lidTop, LD / 2], [0, 0, 1], 0.03);
        strap(g, [x, top + 0.004, -LD / 2], [x, lidTop, -LD / 2], [0, 0, -1], 0.03);
        strap(g, [x, lidTop, LD / 2 + 0.005], [x, lidTop, -LD / 2 - 0.005], [0, 1, 0], 0.03);
        for (let k = 0; k < 5; k++) stud(g, [x, lidTop + 0.005, lerp(LD / 2 - 0.022, -LD / 2 + 0.022, k / 4)], [0, 1, 0], 0.0078);
        for (const y of [Y0 + 0.02, Y0 + H / 2, top - 0.02]) {
          stud(g, [x, y, F + 0.005], [0, 0, 1], 0.0074);
          stud(g, [x, y, -F - 0.005], [0, 0, -1], 0.0074);
        }
        stud(g, [x, top + 0.004 + LT / 2, LD / 2 + 0.005], [0, 0, 1], 0.0074);
        // the hinge knuckle at the back
        g.rod([x - 0.02, top + 0.002, -LD / 2 - 0.004], [x + 0.02, top + 0.002, -LD / 2 - 0.004], 0.007, 0.007, { color: PAL.ironDark, topColor: PAL.iron, materialType: MAT_METAL, plumMask: 0.15, sides: 6 });
        // angle irons up each corner, a leaf on the front and a leaf on the end
        const cx = sx * (W / 2 - 0.013);
        for (const sz of [-1, 1]) {
          strap(g, [cx, Y0 + 0.002, sz * F], [cx, top, sz * F], [0, 0, sz], 0.026, PAL.iron);
          strap(g, [sx * (W / 2), Y0 + 0.002, sz * (F - 0.013)], [sx * (W / 2), top, sz * (F - 0.013)], [sx, 0, 0], 0.026, PAL.iron);
        }
      }
      // two bands right round the carcase, laid over the uprights
      const bands = [Y0 + 0.047, top - 0.047];
      for (const y of bands) {
        for (const sz of [-1, 1]) strap(g, [-W / 2 - 0.004, y, sz * (F + 0.0048)], [W / 2 + 0.004, y, sz * (F + 0.0048)], [0, 0, sz], 0.027);
        for (const sx of [-1, 1]) strap(g, [sx * (W / 2 + 0.0048), y, F + 0.004], [sx * (W / 2 + 0.0048), y, -F - 0.004], [sx, 0, 0], 0.027);
        // big brass bosses where band crosses upright, iron heads between
        for (const sz of [-1, 1]) {
          for (const sx of [-1, 1]) {
            stud(g, [sx * SX, y, sz * (F + 0.0098)], [0, 0, sz], 0.0125, true);
            stud(g, [sx * (W / 2 - 0.013), y, sz * (F + 0.0098)], [0, 0, sz], 0.008);
            stud(g, [sx * (SX + (W / 2 - SX) * 0.5 - 0.004), y, sz * (F + 0.0098)], [0, 0, sz], 0.0066);
            stud(g, [sx * 0.066, y, sz * (F + 0.0098)], [0, 0, sz], 0.0066);
          }
          if (sz < 0 || y < Y0 + 0.1) stud(g, [0, y, sz * (F + 0.0098)], [0, 0, sz], 0.0066);
        }
        for (const sx of [-1, 1]) {
          for (const z of [-F + 0.013, -0.05, 0.05, F - 0.013]) stud(g, [sx * (W / 2 + 0.0098), y, z], [sx, 0, 0], Math.abs(z) > 0.06 ? 0.008 : 0.0066);
        }
      }
      // iron binding round the lid's edge
      const le = top + 0.002 + LT / 2;
      for (const sz of [-1, 1]) strap(g, [-LW / 2, le, sz * (LD / 2 + 0.0045)], [LW / 2, le, sz * (LD / 2 + 0.0045)], [0, 0, sz], 0.02, PAL.iron, 0.004);
      for (const sx of [-1, 1]) {
        strap(g, [sx * (LW / 2), le, LD / 2], [sx * (LW / 2), le, -LD / 2], [sx, 0, 0], 0.02, PAL.iron, 0.004);
        for (const z of [-0.1, -0.035, 0.035, 0.1]) stud(g, [sx * (LW / 2 + 0.004), le, z], [sx, 0, 0], 0.0058);
      }
      for (const x of [-0.19, -0.06, 0.06, 0.19]) stud(g, [x, le, LD / 2 + 0.0085], [0, 0, 1], 0.0058);

      // the lock: a brass plate, its keyhole, and the hasp let down from the lid over a staple
      const ly = Y0 + 0.118;
      g.box(0.092, 0.084, 0.007, 0.0025, { color: PAL.brass, topColor: PAL.brassBright, bottomColor: PAL.brassDark, materialType: MAT_BRONZE, pos: [0, ly, F + 0.0035], plumMask: 0.15, bevelBoost: 1.3, bottomCreaseAO: 0.3 });
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) stud(g, [sx * 0.036, ly + sy * 0.032, F + 0.007], [0, 0, 1], 0.0052, true);
      g.slab(0.008, 0.024, 0.002, { color: SOOT, materialType: MAT_METAL, pos: [0.02, ly - 0.012, F + 0.0074], plumMask: 0.1 });
      g.slab(0.017, 0.012, 0.002, { color: SOOT, materialType: MAT_METAL, pos: [0.0245, ly + 0.004, F + 0.0074], plumMask: 0.1 });
      // hasp: hinged on the lid, hanging over the plate, its eye dropped on the staple
      const hz = LD / 2 + 0.006;
      strap(g, [-0.012, lidTop, LD / 2 - 0.05], [-0.012, lidTop, LD / 2 + 0.006], [0, 1, 0], 0.026, PAL.iron);
      stud(g, [-0.012, lidTop + 0.005, LD / 2 - 0.036], [0, 1, 0], 0.007);
      g.rod([-0.03, lidTop + 0.001, hz], [0.006, lidTop + 0.001, hz], 0.0065, 0.0065, { color: PAL.ironDark, topColor: PAL.ironBright, materialType: MAT_METAL, plumMask: 0.15, sides: 6 });
      g.ribbon(
        [
          [-0.012, lidTop - 0.004, hz],
          [-0.012, top + 0.002, hz + 0.001],
          [-0.012, ly + 0.012, F + 0.011],
          [-0.012, ly - 0.02, F + 0.0085],
        ],
        [0, 0, 1],
        0.024,
        0.005,
        { color: PAL.iron, materialType: MAT_METAL, plumMask: 0.15, bevelBoost: 1.2, samples: 10 }
      );
      g.ring([-0.012, ly - 0.004, F + 0.0125], [1, 0, 0], 0.009, 0.0034, { color: PAL.ironDark, topColor: PAL.ironBright, materialType: MAT_METAL, plumMask: 0.15, sides: 5, segs: 10 });

      // drop rings at the ends: a plate, a staple, the ring hanging a little out from the wood
      for (const sx of [-1, 1]) {
        const x = sx * (W / 2 + 0.0048);
        g.box(0.006, 0.05, 0.056, 0.002, { color: PAL.iron, topColor: PAL.ironBright, materialType: MAT_METAL, pos: [x + sx * 0.0052, Y0 + H * 0.5, 0], plumMask: 0.15, bevelBoost: 1.2 });
        g.ring([x + sx * 0.011, Y0 + H * 0.5 + 0.008, 0], [0, 0, 1], 0.011, 0.004, { color: PAL.ironDark, topColor: PAL.ironBright, materialType: MAT_METAL, plumMask: 0.15, sides: 5, segs: 10 });
        g.ring([x + sx * 0.019, Y0 + H * 0.5 - 0.027, 0], [sx, 0.22, 0], 0.037, 0.0062, { color: PAL.iron, topColor: PAL.ironBright, bottomColor: PAL.ironDark, materialType: MAT_METAL, plumMask: 0.15, sides: 6, segs: 18, bevelBoost: 1.3 });
        for (const dz of [-0.02, 0.02]) for (const dy of [-0.017, 0.017]) stud(g, [x + sx * 0.008, Y0 + H * 0.5 + dy, dz], [sx, 0, 0], 0.0048);
      }
    },
  },

  // The magistrate's folding seat: two pairs of crossed S-curved ivory legs pinned at the crossing, bronze
  // collars and feet, a leather sling laced to the rails, and the Tyrian cushion with its gold tassels.
  folding_sella: {
    view: { yaw: 0.42, pitch: 0.3 },
    build: (g) => {
      const ZF = 0.118;
      const IV = col(ITEM_PAL.ivory);
      const IV_D = col("#b9a47e");
      const IV_L = col(PAL.boneBright);
      const bronze = (r = 0): PartColorSpec => ({ color: g.tone(PAL.bronze, 0.03), topColor: PAL.bronzeBright, bottomColor: PAL.bronzeDark, materialType: MAT_BRONZE, plumMask: 0.15, bevelBoost: 1.3 + r });
      const shape: readonly (readonly [number, number])[] = [
        [-0.176, 0.372],
        [-0.197, 0.33],
        [-0.178, 0.272],
        [-0.096, 0.218],
        [0, 0.186],
        [0.096, 0.154],
        [0.178, 0.1],
        [0.199, 0.045],
        [0.186, 0.008],
      ];
      for (const zf of [ZF, -ZF]) {
        for (const sx of [-1, 1]) {
          // the two legs of a pair pass each other at the pin: one lies in front of the other
          const z = zf + sx * Math.sign(zf) * 0.0115;
          const curve = new THREE.CatmullRomCurve3(
            shape.map(([x, y]) => new THREE.Vector3(sx * x, y, z)),
            false,
            "centripetal"
          );
          const frame = (t: number): { c: V3; w: V3; th: V3 } => {
            const c = curve.getPoint(t);
            const tan = curve.getTangent(t).normalize();
            return { c: [c.x, c.y, c.z], w: [0, 0, 1], th: [-tan.y, tan.x, 0] };
          };
          g.blade({
            color: ITEM_PAL.ivory,
            materialType: MAT_ORGANIC,
            segs: 40,
            section: "flat",
            frame,
            halfWidth: () => 0.0108,
            // stout at the pin, drawn fine through each bow, swelling again to the rail and the foot
            halfThick: (t) => 0.0125 + 0.0045 * Math.exp(-Math.pow((t - 0.5) / 0.1, 2)) + 0.004 * smoothstep(0.9, 1, t) + 0.003 * smoothstep(0.1, 0, t),
            plumMask: 0.12,
            edgeBevel: 0.7,
            // old ivory: yellowed along its grain, brown with handling at the pin and near the feet
            paint: (t, w) =>
              IV.clone()
                .lerp(IV_D, 0.5 * Math.exp(-Math.pow((t - 0.5) / 0.07, 2)) + 0.45 * smoothstep(0.86, 1, t) + 0.3 * vnoise(t * 9, w * 2 + sx, 3 + zf))
                .lerp(IV_L, 0.5 * smoothstep(0.55, 0.9, vnoise(t * 22, w + zf, 5))),
          });
          // bronze collars shrunk on either side of the crossing, and a bronze shoe
          for (const t of [0.27, 0.73]) {
            const f = frame(t);
            g.box(0.036, 0.014, 0.027, 0.004, { ...bronze(), pos: f.c, rot: [0, 0, Math.atan2(f.th[1], f.th[0])] });
          }
          const foot = frame(0.985);
          g.box(0.04, 0.018, 0.03, 0.006, { ...bronze(), pos: [foot.c[0], 0.009, z], taper: { topScaleX: 0.86, topScaleZ: 0.86 } });
        }
        // the pin's head: a bronze rosette boss
        const zs = Math.sign(zf);
        g.lathe(
          [
            [0.031, 0],
            [0.029, 0.005],
            [0.02, 0.0075],
            [0.016, 0.0125],
            [0.008, 0.017],
            [0, 0.0185],
          ],
          14,
          { ...bronze(0.2), pos: [0, 0.186, zf + zs * 0.022], rot: [zs * (Math.PI / 2), 0, 0] }
        );
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * TAU;
          g.rivet([Math.cos(a) * 0.024, 0.186 + Math.sin(a) * 0.024, zf + zs * 0.0268], [0, 0, zs], 0.0036, { color: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.1 });
        }
      }
      // the pin itself, and the rails that tie the two pairs: seat rails above, stretchers at the feet
      g.rod([0, 0.186, -ZF - 0.02], [0, 0.186, ZF + 0.02], 0.0065, 0.0065, { color: PAL.bronzeDark, materialType: MAT_BRONZE, plumMask: 0.15, sides: 6 });
      for (const sx of [-1, 1]) {
        turned(
          g,
          [
            [0, -0.158],
            [0.011, -0.156],
            [0.0135, -0.146],
            [0.0125, -0.07],
            [0.0135, 0],
            [0.0125, 0.07],
            [0.0135, 0.146],
            [0.011, 0.156],
            [0, 0.158],
          ],
          {
            color: ITEM_PAL.ivory,
            materialType: MAT_ORGANIC,
            segs: 10,
            rows: 18,
            wobble: 0.01,
            pos: [sx * 0.176, 0.376, 0],
            rot: LAID_Z,
            plumMask: 0.12,
            paint: (_v, th, y) => IV.clone().lerp(IV_D, 0.25 + 0.3 * ringNoise(th, 2, y * 14, 4)),
          }
        );
        g.rod([sx * 0.186, 0.014, -ZF - 0.012], [sx * 0.186, 0.014, ZF + 0.012], 0.0085, 0.0085, { color: toneHex(ITEM_PAL.ivory, -0.1), bottomColor: "#a8946e", materialType: MAT_ORGANIC, plumMask: 0.15, sides: 7 });
        // turned bronze finials on the rail ends
        for (const sz of [-1, 1]) {
          turned(
            g,
            [
              [0.0135, 0],
              [0.019, 0.004],
              [0.019, 0.009],
              [0.011, 0.014],
              [0.0155, 0.022],
              [0.01, 0.03],
              [0, 0.032],
            ],
            { ...bronze(), segs: 10, rows: 12, wobble: 0, pos: [sx * 0.176, 0.376, sz * 0.154], rot: [sz * (Math.PI / 2), 0, 0] }
          );
        }
      }
      // the sling: one hide from rail to rail, laced round each with a thong
      g.patch(
        10,
        6,
        (u, v, out) => {
          const x = lerp(-0.176, 0.176, u);
          const dip = 1 - Math.pow(2 * u - 1, 2);
          out.set(x, 0.392 - 0.006 * dip + 0.004 * Math.pow(Math.abs(2 * u - 1), 6), lerp(-0.125, 0.125, v));
        },
        { color: PAL.leatherDark, materialType: MAT_LEATHER, thickness: 0.006, innerColor: PAL.leather, flip: true, plumMask: 0.2 }
      );
      for (const sx of [-1, 1]) {
        for (let k = 0; k < 6; k++) {
          g.ring([sx * 0.176, 0.378, lerp(-0.108, 0.108, k / 5)], [0, 0.25 * sx, 1], 0.0165, 0.0032, { color: g.tone(PAL.rawhide, 0.04), materialType: MAT_LEATHER, plumMask: 0.2, sides: 4, segs: 10 });
        }
      }
      // the cushion: plump, squared, dimpled by its button, the nap rubbed pale where a man sits
      const PUR = col(ITEM_PAL.tyrianPurple);
      const PUR_D = col(PAL.tyrianDark);
      const PUR_L = col("#8a4a62");
      const sqr = (th: number): number => Math.pow(Math.pow(Math.abs(Math.cos(th)), 4) + Math.pow(Math.abs(Math.sin(th)), 4), -0.25);
      const CY = 0.43;
      orb(g, [0, CY, 0], [0.142, 0.046, 0.106], {
        color: ITEM_PAL.tyrianPurple,
        materialType: MAT_TEXTILE,
        nu: 32,
        nv: 14,
        sit: 0.8,
        plumMask: 0.2,
        bump: (th, ph) => (sqr(th) - 1) * Math.pow(Math.sin(ph * Math.PI), 0.8) - 0.3 * Math.exp(-Math.pow((1 - ph) / 0.13, 2)) + 0.05 * Math.sin(th * 8) * Math.pow(Math.sin(ph * Math.PI), 6),
        paint: (th, ph) => PUR.clone().lerp(PUR_L, smoothstep(0.62, 0.86, ph) * (1 - smoothstep(0.9, 0.99, ph)) * (0.55 + 0.35 * ringNoise(th, 3, ph * 4, 2))).lerp(PUR_D, smoothstep(0.42, 0.2, ph) * 0.6 + 0.5 * Math.exp(-Math.pow((1 - ph) / 0.08, 2))),
        crease: (th, ph) => -0.35 * Math.exp(-Math.pow((1 - ph) / 0.1, 2)) - 0.25 * Math.pow(Math.abs(Math.sin(th * 4)), 8) * Math.exp(-Math.pow((ph - 0.5) / 0.12, 2)),
      });
      // gold piping round the seam, a button, a tassel at each corner
      const seam: V3[] = [];
      for (let i = 0; i <= 40; i++) {
        const a = (i / 40) * TAU;
        const k = sqr(a) * 1.005;
        seam.push([Math.sin(a) * 0.142 * k, CY + 0.001, Math.cos(a) * 0.106 * k]);
      }
      g.cord(seam, twist(0.0042, 40, 0.22), { color: PAL.saffron, topColor: PAL.weld, materialType: MAT_HAIR, segs: 120, sides: 5, plumMask: 0.15 });
      g.rivet([0, CY + 0.031, 0], [0, 1, 0], 0.011, { color: PAL.saffron, topColor: PAL.weld, materialType: MAT_HAIR, plumMask: 0.15, height: 0.006 });
      for (let k = 0; k < 4; k++) {
        const a = Math.PI / 4 + (k * Math.PI) / 2;
        const x = Math.sin(a) * 0.142 * 1.2;
        const z = Math.cos(a) * 0.106 * 1.2;
        orb(g, [x, CY - 0.003, z], [0.0085, 0.0085, 0.0085], { color: PAL.saffron, topColor: PAL.weld, materialType: MAT_HAIR, nu: 7, nv: 5, plumMask: 0.15 });
        turned(
          g,
          [
            [0.0115, -0.05],
            [0.0105, -0.03],
            [0.0062, -0.012],
            [0.0048, -0.004],
          ],
          {
            color: PAL.saffron,
            bottomColor: toneHex(PAL.saffron, -0.08),
            materialType: MAT_HAIR,
            segs: 9,
            rows: 6,
            wobble: 0.05,
            pos: [x + Math.sin(a) * 0.004, CY - 0.004, z + Math.cos(a) * 0.004],
            rot: [Math.cos(a) * 0.3, 0, -Math.sin(a) * 0.3],
            plumMask: 0.15,
            relief: (_v, th) => 0.0012 * Math.sin(th * 9),
          }
        );
      }
    },
  },

  // The brazier of the atrium: a cast bronze basin gadrooned below, on three bowed legs that end in lion
  // paws, a ring to lift it by between each pair of legs, heaped with charcoal that is going grey.
  bronze_brazier: {
    view: { yaw: 0.2, pitch: 0.36 },
    build: (g) => {
      const BRZ = col(PAL.bronze);
      const BRZ_B = col(PAL.bronzeBright);
      const BRZ_D = col(PAL.bronzeDark);
      const BLACK = col(SOOT);
      const cast = (hex: string = PAL.bronze): PartColorSpec => ({ color: g.tone(hex, 0.03), topColor: PAL.bronzeBright, bottomColor: PAL.bronzeDark, materialType: MAT_BRONZE, plumMask: 0.15, bevelBoost: 1.25 });
      const gad = (v: number, th: number): number => (v > 0.08 && v < 0.5 ? 0.0065 * Math.pow(Math.abs(Math.sin(th * 10)), 0.7) * smoothstep(0.08, 0.18, v) * (1 - smoothstep(0.4, 0.5, v)) : 0);
      turned(
        g,
        [
          [0, 0.33],
          [0.05, 0.331],
          [0.11, 0.345],
          [0.155, 0.378],
          [0.172, 0.406],
          [0.186, 0.412],
          [0.191, 0.422],
          [0.186, 0.43],
          [0.176, 0.43],
          [0.171, 0.424],
        ],
        {
          color: PAL.bronze,
          materialType: MAT_BRONZE,
          segs: 40,
          rows: 30,
          wobble: 0.003,
          plumMask: 0.2,
          relief: gad,
          // polished on the crown of each gadroon, heat-blackened toward the rim, dull under the bowl
          paint: (v, th, y) =>
            BRZ.clone()
              .lerp(BRZ_B, clamp(gad(v, th) * 150, 0, 0.8) + 0.25 * ringNoise(th, 3, y * 9, 2))
              .lerp(BRZ_D, smoothstep(0.2, 0, v) * 0.6)
              .lerp(BLACK, smoothstep(0.62, 0.9, v) * (0.35 + 0.4 * ringNoise(th, 5, y * 20, 6))),
          crease: (v, th) => (v > 0.08 && v < 0.5 ? -clamp(0.55 - gad(v, th) * 120, 0, 0.55) * smoothstep(0.08, 0.18, v) : 0) - 0.4 * smoothstep(0.06, 0, v),
        }
      );
      // the inside is burnt black: scale and soot, no bronze showing
      turned(
        g,
        [
          [0, 0.342],
          [0.1, 0.354],
          [0.148, 0.384],
          [0.166, 0.408],
          [0.173, 0.427],
        ],
        { color: SOOT, topColor: "#4a4038", materialType: MAT_EARTH, segs: 28, rows: 8, wobble: 0.003, flip: true, plumMask: 0.1 }
      );
      g.ring([0, 0.409, 0], [0, 1, 0], 0.188, 0.0048, { ...cast(PAL.bronzeBright), sides: 5, segs: 40 });
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * TAU + 0.52;
        const ux = Math.sin(a);
        const uz = Math.cos(a);
        const at = (r: number, y: number, t = 0): V3 => [ux * r + uz * t, y, uz * r - ux * t];
        const leg: P4[] = (
          [
            [0.17, 0.378, 0.012],
            [0.163, 0.33, 0.0128],
            [0.128, 0.24, 0.0112],
            [0.109, 0.145, 0.0115],
            [0.125, 0.07, 0.013],
            [0.15, 0.032, 0.0145],
          ] as const
        ).map(([r, y, w]) => [...at(r, y), w] as const);
        limb(g, leg, {
          color: PAL.bronze,
          materialType: MAT_BRONZE,
          per: 5,
          sides: 8,
          side: [uz, 0, -ux],
          squash: [1.55, 0.82],
          plumMask: 0.15,
          bevelBoost: 1.3,
          // a flat cast bar: its outer face rubbed by hands and cloths, its back green
          paint: (t, phi) => BRZ.clone().lerp(BRZ_B, clamp(Math.sin(phi), 0, 1) * 0.6).lerp(BRZ_D, clamp(-Math.sin(phi), 0, 1) * 0.6 + 0.3 * smoothstep(0.8, 1, t)),
          crease: (_t, phi) => -0.5 * clamp(-Math.sin(phi), 0, 1),
          bevel: (_t, phi) => 0.2 + 0.6 * Math.pow(Math.abs(Math.cos(phi)), 6),
        });
        // a palmette plate rivets the leg to the basin; a knop halfway down
        g.blob(at(0.176, 0.388), [0.024, 0.03, 0.009], { ...cast(), rot: [0, a, 0], segs: 8 });
        g.rivet(at(0.185, 0.392), [ux, 0.1, uz], 0.0062, { color: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.1 });
        g.blob(at(0.127, 0.238), [0.021, 0.011, 0.013], { ...cast(), rot: [0, a, 0], segs: 8 });
        // the paw: a pad and four toes, each with its claw, on a round sole
        g.lathe(
          [
            [0.03, 0],
            [0.031, 0.004],
            [0.026, 0.008],
          ],
          10,
          { ...cast(PAL.bronzeDark), pos: at(0.158, 0) }
        );
        orb(g, [0, 0, 0], [0.024, 0.024, 0.03], { ...cast(), nu: 10, nv: 7, sit: 0.75, pos: at(0.152, 0.026), rot: [0, a, 0] });
        for (let j = 0; j < 4; j++) {
          const t = (j - 1.5) * 0.0125;
          const out = 0.176 - Math.abs(j - 1.5) * 0.0035;
          g.blob(at(out, 0.014, t), [0.0074, 0.011, 0.0125], { ...cast(), rot: [0, a, 0], segs: 6 });
          g.blob(at(out + 0.0105, 0.007, t), [0.0034, 0.004, 0.006], { color: PAL.bronzeDark, materialType: MAT_BRONZE, plumMask: 0.15, rot: [0, a, 0], segs: 5 });
        }
        // the lifting ring between this leg and the next, in its lug
        const b = a + TAU / 6;
        const bx = Math.sin(b);
        const bz = Math.cos(b);
        g.ring([bx * 0.193, 0.404, bz * 0.193], [bz, 0, -bx], 0.0105, 0.004, { ...cast(), sides: 5, segs: 10 });
        g.ring([bx * 0.201, 0.372, bz * 0.201], [bx, 0.26, bz], 0.03, 0.0056, { ...cast(PAL.bronzeBright), sides: 6, segs: 18 });
      }
      // the stretcher ring that braces the legs, and the pan that catches the ash
      g.ring([0, 0.15, 0], [0, 1, 0], 0.107, 0.0065, { ...cast(PAL.bronzeDark), sides: 6, segs: 30 });
      turned(
        g,
        [
          [0, 0.15],
          [0.06, 0.151],
          [0.094, 0.159],
          [0.101, 0.168],
        ],
        { color: PAL.bronzeDark, materialType: MAT_BRONZE, segs: 22, rows: 6, wobble: 0.004, thickness: 0.004, innerColor: "#4a4038", plumMask: 0.2 }
      );
      // the fire: a bed of ash, lumps of charcoal grey on top and dull red only down between them
      const COAL = col(ITEM_PAL.charcoal);
      const GREY = col(ASH);
      const RED = col(EMBER);
      turned(
        g,
        [
          [0, 0.416],
          [0.09, 0.414],
          [0.172, 0.404],
        ],
        { color: "#57504a", materialType: MAT_EARTH, segs: 24, rows: 4, wobble: 0.02, plumMask: 0.1, paint: (_v, th, _y, r) => col("#57504a").lerp(GREY, 0.5 * ringNoise(th, 6, r * 30, 3)).lerp(RED, 0.5 * smoothstep(0.6, 0.85, ringNoise(th, 9, r * 40, 8))) }
      );
      const lumps: [number, number, number, number][] = [];
      for (let k = 0; k < 9; k++) lumps.push([0.112, (k / 9) * TAU + 0.3, 0.424, 0.033]);
      for (let k = 0; k < 5; k++) lumps.push([0.056, (k / 5) * TAU + 0.9, 0.442, 0.034]);
      lumps.push([0.004, 0, 0.462, 0.034]);
      lumps.forEach(([r, a, y, s], k) => {
        const sz = s * (0.85 + 0.3 * g.rnd());
        orb(g, [0, 0, 0], [sz, sz * 0.72, sz * 0.86], {
          color: ITEM_PAL.charcoal,
          materialType: MAT_EARTH,
          nu: 9,
          nv: 6,
          pos: [Math.sin(a) * r, y + 0.006 * g.rnd(), Math.cos(a) * r],
          rot: [g.rnd() * 0.6, g.rnd() * 6, g.rnd() * 0.6],
          plumMask: 0.1,
          // broken charcoal: flat cleft faces, not pebbles
          bump: (th, ph) => 0.22 * (ringNoise(th, 2.2, ph * 3 + k, k) - 0.5),
          paint: (th, ph) => COAL.clone().lerp(GREY, smoothstep(0.5, 0.95, ph) * (0.25 + 0.6 * ringNoise(th, 3, ph * 4, k + 2))).lerp(RED, smoothstep(0.52, 0.2, ph) * smoothstep(0.42, 0.7, ringNoise(th, 2.5, ph * 3, k + 5)) * 0.95),
          crease: (_th, ph) => -0.3 * smoothstep(0.3, 0, ph),
        });
      });
    },
  },

  // Two baskets from the market: a tall round one of pale straw-coloured osier with a hoop to carry it,
  // full of pomegranates and pears, and a low oval tray of dark willow with figs, onions and a bunch of grapes.
  market_basket: {
    view: { yaw: 0.35, pitch: 0.46 },
    build: (g) => {
      // --- the tall basket ---
      const AX = -0.125;
      const AZ = -0.05;
      const tall = (y: number): number => 0.074 + 0.052 * Math.sin(Math.min(1, y / 0.165) * (Math.PI / 2)) - 0.011 * smoothstep(0.165, 0.214, y);
      woven(g, tall, { cx: AX, cz: AZ, stakes: 14, rows: 10, y0: 0.008, y1: 0.21, depth: 0.0048, colors: [ITEM_PAL.wheat, ITEM_PAL.wheatDark, PAL.hemp, toneHex(ITEM_PAL.wheat, 0.04), PAL.hempDark], stakeColor: PAL.hempDark, lining: "#5a4a34" });
      // foot and rim: borders of rods laid down and woven away
      g.cord(loop(0.082, 0.007, 20, { cx: AX, cz: AZ }), twist(0.0085, 16), { color: PAL.hempDark, materialType: MAT_HAIR, segs: 40, sides: 5, plumMask: 0.25 });
      g.cord(loop(0.117, 0.216, 24, { cx: AX, cz: AZ }), twist(0.0098, 22, 0.24), { color: g.tone(PAL.hemp, 0.03), topColor: ITEM_PAL.wheat, materialType: MAT_HAIR, segs: 56, sides: 5, plumMask: 0.25 });
      // the hoop: three withies twisted together, bound to the rim at each end
      const hoop: V3[] = [];
      for (let i = 0; i <= 12; i++) {
        const a = lerp(-Math.PI / 2, Math.PI / 2, i / 12);
        hoop.push([AX + Math.sin(a) * 0.118 * 0.94, 0.212 + Math.cos(a) * 0.16, AZ + Math.sin(a) * 0.118 * 0.34]);
      }
      g.cord(hoop, twist(0.0078, 26, 0.22), { color: PAL.hempDark, topColor: PAL.hemp, materialType: MAT_HAIR, segs: 40, sides: 5, plumMask: 0.25 });
      for (const s of [-1, 1]) {
        for (const dy of [0.012, 0.03]) g.ring([AX + s * 0.111, 0.212 + dy, AZ + s * 0.04], [0, 1, 0], 0.0105, 0.003, { color: PAL.rawhide, materialType: MAT_HAIR, plumMask: 0.2, sides: 4, segs: 9 });
      }
      // a bed of leaves, then the fruit
      orb(g, [AX, 0.196, AZ], [0.112, 0.03, 0.112], { color: ITEM_PAL.leafDark, materialType: MAT_HAIR, nu: 14, nv: 6, plumMask: 0.2 });
      const pom = ITEM_PAL.pomegranate;
      const heap: [number, number, number, number, number][] = [
        [0.068, 0.2, 0.238, 0.041, 0],
        [0.07, 1.5, 0.236, 0.04, 1],
        [0.066, 2.75, 0.24, 0.042, 0],
        [0.07, 3.95, 0.236, 0.039, 1],
        [0.066, 5.2, 0.238, 0.041, 0],
        [0.012, 0.6, 0.274, 0.042, 0],
      ];
      heap.forEach(([r, a, y, s, kind], k) => {
        const c: V3 = [AX + Math.sin(a) * r, y, AZ + Math.cos(a) * r];
        if (kind === 0) fruit(g, c, s, pom, { blush: "#b9824e", crown: true, seed: k, tilt: [Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5] });
        else fruit(g, c, s * 0.9, ITEM_PAL.pear, { blush: "#a98a4a", pear: true, squash: 1.18, stalk: true, seed: k });
      });

      // --- the low tray ---
      const BX = 0.13;
      const BZ = 0.065;
      const OV: [number, number] = [1.18, 0.86];
      const tray = (y: number): number => 0.094 + 0.036 * Math.sin(Math.min(1, y / 0.075) * (Math.PI / 2));
      woven(g, tray, { cx: BX, cz: BZ, oval: OV, stakes: 12, rows: 4, y0: 0.006, y1: 0.076, depth: 0.0062, colors: [PAL.oak, "#8a6a44", PAL.walnut, PAL.hempDark], stakeColor: PAL.walnut, lining: PAL.walnut, sides: 5 });
      g.cord(loop(0.134, 0.08, 26, { cx: BX, cz: BZ, oval: OV }), twist(0.0105, 30, 0.26), { color: g.tone(PAL.oak, 0.03), topColor: "#8a6a44", materialType: MAT_HAIR, segs: 60, sides: 5, plumMask: 0.25 });
      g.cord(loop(0.095, 0.006, 20, { cx: BX, cz: BZ, oval: OV }), 0.008, { color: PAL.walnut, materialType: MAT_HAIR, segs: 50, sides: 5, plumMask: 0.25 });
      // an ear handle at each end
      for (const s of [-1, 1]) {
        g.cord(
          [
            [BX + s * 0.152, 0.082, BZ - 0.032],
            [BX + s * 0.178, 0.1, BZ - 0.02],
            [BX + s * 0.186, 0.106, BZ],
            [BX + s * 0.178, 0.1, BZ + 0.02],
            [BX + s * 0.152, 0.082, BZ + 0.032],
          ],
          twist(0.006, 9, 0.2),
          { color: PAL.walnut, topColor: PAL.oak, materialType: MAT_HAIR, segs: 22, sides: 5, plumMask: 0.25 }
        );
      }
      orb(g, [BX, 0.062, BZ], [0.128 * OV[0], 0.026, 0.128 * OV[1]], { color: ITEM_PAL.leaf, bottomColor: ITEM_PAL.leafDark, materialType: MAT_HAIR, nu: 14, nv: 6, plumMask: 0.2 });
      // figs, split-skinned and dusty
      const FIG = col(ITEM_PAL.fig);
      const FIG_G = col("#6f7052");
      const figs: [number, number, number][] = [
        [-0.085, 0.02, 0.2],
        [-0.05, -0.045, 1.4],
        [-0.03, 0.03, 2.9],
        [0.012, -0.03, 4.1],
      ];
      figs.forEach(([dx, dz, s], k) => {
        orb(g, [0, 0, 0], [0.027, 0.03, 0.027], {
          color: ITEM_PAL.fig,
          materialType: MAT_EARTH,
          nu: 10,
          nv: 8,
          pos: [BX + dx, 0.103, BZ + dz],
          rot: [Math.sin(s) * 0.5, 0, Math.cos(s) * 0.5],
          plumMask: 0.2,
          bump: (_th, ph) => -0.42 * smoothstep(0.55, 1, ph),
          paint: (th, ph) => FIG.clone().lerp(FIG_G, smoothstep(0.6, 1, ph) * 0.8 + 0.25 * ringNoise(th, 3, ph * 3, k)),
        });
      });
      // onions in their papery skins, a tuft of dry top on each
      const ONI = col("#d8c49a");
      const ONI_D = col("#b08a5c");
      const onions: [number, number, number][] = [
        [0.07, -0.04, 0.036],
        [0.1, 0.025, 0.034],
        [0.045, 0.04, 0.032],
      ];
      onions.forEach(([dx, dz, s], k) => {
        orb(g, [BX + dx, 0.108, BZ + dz], [s, s * 0.86, s], {
          color: "#d8c49a",
          materialType: MAT_EARTH,
          nu: 12,
          nv: 8,
          plumMask: 0.15,
          bump: (_th, ph) => 0.5 * Math.pow(smoothstep(0.82, 1, ph), 2),
          paint: (th, ph) => ONI.clone().lerp(ONI_D, 0.6 * Math.pow(Math.abs(Math.sin(th * 4 + k)), 6) + 0.4 * smoothstep(0.8, 1, ph)),
        });
        g.rod([BX + dx, 0.108 + s * 0.9, BZ + dz], [BX + dx + 0.012, 0.108 + s * 1.5, BZ + dz - 0.006], 0.004, 0.0016, { color: ITEM_PAL.wheatDark, materialType: MAT_HAIR, plumMask: 0.15, sides: 4 });
      });
      // a bunch of black grapes hung over the near rim on its stalk
      const GR = col(ITEM_PAL.grape);
      const GR_L = col("#7d6480");
      let gi = 0;
      for (let rowN = 0; rowN < 5; rowN++) {
        const count = [4, 4, 3, 2, 1][rowN];
        for (let k = 0; k < count; k++) {
          const x = BX - 0.028 + (k - (count - 1) / 2) * 0.023 + (g.rnd() - 0.5) * 0.006;
          const down = rowN * 0.019;
          const seed = gi++;
          orb(g, [x, 0.098 - down * 0.86, BZ + 0.118 + Math.min(down, 0.03) * 0.9 + (k % 2) * 0.008], [0.0135, 0.0145, 0.0135], {
            color: ITEM_PAL.grape,
            materialType: MAT_EARTH,
            nu: 7,
            nv: 5,
            plumMask: 0.2,
            // the bloom on the skin, wiped off where the grapes touch
            paint: (th, ph) => GR.clone().lerp(GR_L, smoothstep(0.45, 0.9, ph) * (0.4 + 0.5 * vnoise(Math.cos(th) * 2 + seed, ph * 3, seed))),
          });
        }
      }
      g.cord(
        [
          [BX - 0.03, 0.104, BZ + 0.1],
          [BX - 0.034, 0.116, BZ + 0.08],
          [BX - 0.02, 0.118, BZ + 0.055],
        ],
        0.0036,
        { color: PAL.walnut, materialType: MAT_ORGANIC, plumMask: 0.2, sides: 5 }
      );
    },
  },

  // The garden urn of a peristyle: a moulded terracotta vase on a waisted foot, gadrooned on the belly, with
  // scroll handles and a swagged frieze, planted with an olive that has been clipped to a cloud.
  olive_urn: {
    view: { yaw: 0.5, pitch: 0.3 },
    build: (g) => {
      const CL = ITEM_PAL.terracotta;
      const SLIP = col(ITEM_PAL.terracottaLight);
      const GREEN = col("#6a7552");
      const LIME = col(ITEM_PAL.slip);
      const sk = claySkin(CL, { dark: ITEM_PAL.terracottaDark, light: ITEM_PAL.terracottaLight, seed: 5, bands: [{ y0: 0.208, y1: 0.214, color: ITEM_PAL.terracottaDark }, { y0: 0.246, y1: 0.255, color: ITEM_PAL.terracottaLight }] });
      const prof: [number, number][] = [
        [0.07, 0],
        [0.074, 0.006],
        [0.07, 0.012],
        [0.05, 0.02],
        [0.039, 0.03],
        [0.037, 0.038],
        [0.048, 0.043],
        [0.05, 0.05],
        [0.07, 0.066],
        [0.108, 0.09],
        [0.127, 0.14],
        [0.118, 0.18],
        [0.094, 0.208],
        [0.082, 0.224],
        [0.092, 0.234],
        [0.116, 0.246],
        [0.114, 0.255],
        [0.1, 0.255],
      ];
      const gad = (v: number, th: number): number => 0.0058 * Math.pow(Math.abs(Math.sin(th * 9)), 0.75) * smoothstep(0.47, 0.53, v) * (1 - smoothstep(0.62, 0.68, v));
      turned(g, prof, {
        color: CL,
        materialType: MAT_EARTH,
        segs: 24,
        rows: 38,
        thickness: 0.007,
        innerColor: "#3d2f27",
        wobble: 0.008,
        cuts: [0.208, 0.214, 0.246, 0.255],
        relief: gad,
        paint: (v, th, y, r) => {
          const c = sk(v, th, y, r).clone();
          // crests of the gadroons are rubbed pale, the grooves between hold dirt
          c.lerp(SLIP, clamp(gad(v, th) * 90, 0, 0.5));
          // lime bloom bleeding out of the clay above the soil, ending in a tide line
          const tide = 0.236 + 0.008 * ringNoise(th, 4, 0, 3);
          if (y > tide && y < tide + 0.02) c.lerp(LIME, 0.5 * smoothstep(0.35, 0.7, ringNoise(th, 6, y * 40, 2)));
          // damp and moss crawl up the foot to a ragged line
          const moss = 0.012 + 0.02 * ringNoise(th, 5, 0, 9);
          c.lerp(GREEN, (1 - smoothstep(moss - 0.001, moss, y)) * 0.55);
          return c;
        },
        crease: (v, th) => -0.4 * (1 - smoothstep(0, 0.06, v)) - 0.5 * Math.pow(Math.abs(Math.sin(th * 9)), 4) * smoothstep(0.47, 0.53, v) * (1 - smoothstep(0.62, 0.68, v)),
      });
      // frieze: eight swags of fruit and leaf hung between rosettes
      const rAt = (y: number): number => 0.118 - ((y - 0.18) / 0.028) * 0.024;
      for (let k = 0; k < 8; k++) {
        const a0 = (k / 8) * TAU + 0.2;
        const a1 = ((k + 1) / 8) * TAU + 0.2;
        const pts: V3[] = [];
        for (let i = 0; i <= 8; i++) {
          const t = i / 8;
          const a = lerp(a0, a1, t);
          const y = 0.205 - 0.03 * Math.sin(t * Math.PI);
          const r = rAt(y) + 0.0045;
          pts.push([Math.sin(a) * r, y, Math.cos(a) * r]);
        }
        g.cord(pts, 0.0058, { color: g.tone(ITEM_PAL.terracottaDark, 0.03), topColor: ITEM_PAL.terracottaLight, materialType: MAT_EARTH, segs: 16, sides: 5, plumMask: 0.2 });
        const rr = rAt(0.205) + 0.003;
        g.blob([Math.sin(a0) * rr, 0.205, Math.cos(a0) * rr], [0.0105, 0.0105, 0.004], { color: g.tone(ITEM_PAL.terracottaLight, 0.03), materialType: MAT_EARTH, rot: [0, a0, 0], plumMask: 0.2, segs: 8 });
      }
      // handles: a flat strap rising from the shoulder in a scroll to the neck
      for (const s of [-1, 1]) {
        const h: P4[] = [
          [0.12, 0.158, 0, 0.0085],
          [0.152, 0.186, 0, 0.0085],
          [0.15, 0.226, 0, 0.0085],
          [0.116, 0.246, 0, 0.0085],
          [0.086, 0.232, 0, 0.0085],
        ].map(([x, y, z, r]) => [x * s, y, z, r] as const);
        limb(g, h, { color: CL, materialType: MAT_EARTH, per: 6, sides: 8, side: [0, 0, 1], squash: [1, 1.7], plumMask: 0.2, bevelBoost: 1.2, paint: (t) => col(CL).lerp(SLIP, 0.35 * (1 - t)).lerp(col(ITEM_PAL.terracottaDark), 0.15 * t) });
        g.blob([s * 0.125, 0.16, 0], [0.011, 0.016, 0.011], { color: g.tone(ITEM_PAL.terracottaLight, 0.03), materialType: MAT_EARTH, plumMask: 0.2, segs: 7 });
      }
      // the soil, a crust of pebbles on it
      turned(g, [[0, 0.239], [0.07, 0.241], [0.1, 0.236]], { color: SOIL, topColor: "#5d4a3b", materialType: MAT_EARTH, segs: 22, rows: 3, wobble: 0.03, plumMask: 0.15 });
      for (let k = 0; k < 9; k++) {
        const a = g.rnd() * TAU;
        const r = 0.03 + 0.06 * g.rnd();
        orb(g, [Math.sin(a) * r, 0.243, Math.cos(a) * r], [0.009, 0.006, 0.008], { color: g.tone("#8f867a", 0.06), materialType: MAT_EARTH, nu: 6, nv: 4, plumMask: 0.15 });
      }
      // the olive: a short gnarled trunk, three leaders, its crown clipped to a cloud
      const BK = col(BARK);
      const BKD = col(BARK_DARK);
      const bark = (_t: number, phi: number): THREE.Color => BK.clone().lerp(BKD, 0.35 + 0.5 * Math.pow(Math.abs(Math.sin(phi * 3)), 3));
      limb(
        g,
        [
          [0.002, 0.236, 0, 0.026],
          [0.012, 0.268, 0.004, 0.02],
          [-0.006, 0.306, 0, 0.0155],
          [0.004, 0.345, -0.004, 0.0135],
          [0, 0.375, 0, 0.012],
        ],
        { color: BARK, materialType: MAT_ORGANIC, per: 5, sides: 9, plumMask: 0.2, paint: bark, bump: (_t, phi) => 0.18 * Math.sin(phi * 3 + 1) * Math.pow(Math.abs(Math.sin(phi * 2)), 0.5), crease: (_t, phi) => -0.25 * Math.pow(Math.abs(Math.sin(phi * 3)), 6) }
      );
      const leaders: [number, number, number][] = [
        [0.052, 0.41, 0.012],
        [-0.046, 0.405, -0.026],
        [0.004, 0.41, 0.058],
      ];
      for (const [x, y, z] of leaders) limb(g, [[0, 0.366, 0, 0.011], [x * 0.5, (0.366 + y) / 2 - 0.004, z * 0.5, 0.008], [x, y, z, 0.0052]], { color: BARK, materialType: MAT_ORGANIC, per: 4, sides: 6, plumMask: 0.2, paint: bark });
      // the cloud: three dark lobes, then the leaves laid over them, grey-green above and silver beneath
      const lobes: [number, number, number, number, number][] = [
        [0.0, 0.452, 0.0, 0.05, 0.036],
        [0.062, 0.424, 0.012, 0.042, 0.032],
        [-0.062, 0.42, -0.012, 0.042, 0.032],
        [0.012, 0.416, 0.066, 0.038, 0.03],
        [-0.016, 0.418, -0.066, 0.038, 0.03],
        [0.034, 0.482, -0.03, 0.03, 0.024],
      ];
      for (const [x, y, z, rx, ry] of lobes) orb(g, [x, y, z], [rx, ry, rx * 0.94], { color: "#3d4730", materialType: MAT_HAIR, nu: 12, nv: 7, plumMask: 0.2, bump: (th, ph) => 0.1 * (ringNoise(th, 2, ph * 3, 3) - 0.5) });
      let n = 0;
      for (const [x, y, z, rx, ry] of lobes) {
        const count = rx > 0.045 ? 16 : 11;
        for (let k = 0; k < count; k++) {
          const th = g.rnd() * TAU;
          const ph = Math.acos(lerp(-0.2, 0.97, g.rnd()));
          const nx = Math.sin(ph) * Math.sin(th);
          const ny = Math.cos(ph);
          const nz = Math.sin(ph) * Math.cos(th);
          const root: V3 = [x + nx * rx * 0.98, y + ny * ry * 0.98, z + nz * rx * 0.92];
          // leaves seen from beneath are silver and catch the light: tip them up so their backs show
          const under = n++ % 3 === 0;
          const tx = Math.cos(th) * (g.rnd() - 0.5) * 2;
          const tz = -Math.sin(th) * (g.rnd() - 0.5) * 2;
          leaf(g, root, [nx * 0.5 + tx, ny * 0.5 + (g.rnd() - 0.5) * 0.8 - 0.1, nz * 0.5 + tz], under ? [-nx, -ny, -nz] : [nx, ny, nz], 0.026 + 0.01 * g.rnd(), 0.0095, under ? "#bfc6ae" : g.tone(OLIVE_TOP, 0.05), { tip: under ? "#dfe3d0" : OLIVE_TOP_DARK, curl: 0.16 });
        }
      }
      // a few black olives among the twigs
      for (const [dx, dy, dz] of [[0.03, 0.396, 0.07], [-0.07, 0.44, 0.02], [0.08, 0.43, -0.012], [-0.02, 0.418, 0.075]] as const) {
        orb(g, [dx, dy, dz], [0.0085, 0.0105, 0.0085], { color: "#3a3040", materialType: MAT_EARTH, nu: 7, nv: 5, plumMask: 0.15, paint: (_th, ph) => col("#3a3040").lerp(col("#6e6578"), smoothstep(0.55, 0.9, ph) * 0.5) });
      }
    },
  },

  // The altar of a roadside sanctuary: a travertine ara on a stepped base, the die carrying a boxed
  // inscription, a cornice, and two bolsters (pulvini) with rosette ends that frame the sooted hearth.
  votive_altar_mini: {
    view: { yaw: 0.52, pitch: 0.36 },
    build: (g) => {
      const skin = travertineSkin(4, { mossTo: 0.05, sootFrom: 0.262, streakFrom: 0.236 });
      const HW = 0.068;
      const HD = 0.052;
      const TR = { materialType: MAT_EARTH, plumMask: 0.2 } as const;
      moulded(
        g,
        [[0.022, 0], [0.022, 0.011], [0.012, 0.018], [0.012, 0.026], [0.004, 0.031], [0.004, 0.04]],
        HW,
        HD,
        { color: ITEM_PAL.travertine, ...TR, per: 3, sideSegs: 6, corner: 0.006, paint: (p) => skin(p) }
      );
      moulded(g, [[0, 0.04], [0, 0.236]], HW, HD, { color: ITEM_PAL.travertine, ...TR, per: 8, sideSegs: 8, corner: 0.004, paint: (p) => skin(p) });
      moulded(
        g,
        [[0, 0.236], [0.005, 0.24], [0.005, 0.246], [0.014, 0.251], [0.014, 0.256], [0.02, 0.26], [0.02, 0.27], [-HD, 0.27]],
        HW,
        HD,
        { color: ITEM_PAL.travertine, ...TR, per: 2, sideSegs: 6, corner: 0.006, paint: (p) => skin(p) }
      );
      travertinePores(g, 30, HW, HD, 0.05, 0.23);
      // the inscription: a framed field, its letters cut and filled dark
      const F = HD + 0.0006;
      const frame = (x: number, y: number, w: number, h: number): void => g.slab(w, h, 0.003, { color: g.tone(ITEM_PAL.travertineDark, 0.02), materialType: MAT_EARTH, pos: [x, y, F + 0.0014], plumMask: 0.2 });
      frame(0, 0.206, 0.104, 0.006);
      frame(0, 0.07, 0.104, 0.006);
      frame(-0.0505, 0.138, 0.006, 0.142);
      frame(0.0505, 0.138, 0.006, 0.142);
      const INK = "#5a4e42";
      const glyph = (x: number, y: number, h: number, kind: string): void => {
        const w = h * 0.5;
        const t = h * 0.14;
        const sl = (cx: number, cy: number, sw: number, sh: number, rz = 0): void => g.slab(sw, sh, 0.0022, { color: INK, materialType: MAT_EARTH, pos: [x + cx, y + cy, F + 0.0016], rot: [0, 0, rz], plumMask: 0.1, creaseSunMask: -0.5 });
        const ang = Math.atan2(w * 0.5, h);
        if (kind === "I") sl(0, 0, t, h);
        if (kind === "L") { sl(-w * 0.4, 0, t, h); sl(0, -h / 2 + t / 2, w, t); }
        if (kind === "V") { sl(-w * 0.22, 0, t, h * 1.02, ang); sl(w * 0.22, 0, t, h * 1.02, -ang); }
        if (kind === "M") { sl(-w * 0.5, 0, t, h); sl(w * 0.5, 0, t, h); sl(-w * 0.2, 0, t, h * 0.82, ang * 0.9); sl(w * 0.2, 0, t, h * 0.82, -ang * 0.9); }
        if (kind === "O") g.ring([x, y, F + 0.0016], [0, 0, 1], h * 0.46, t * 0.5, { color: INK, materialType: MAT_EARTH, plumMask: 0.1, sides: 4, segs: 14 });
        if (kind === "T") { sl(0, h / 2 - t / 2, w, t); sl(0, 0, t, h); }
        if (kind === "E") { sl(-w * 0.4, 0, t, h); for (const dy of [-1, 0, 1]) sl(0, dy * (h / 2 - t / 2), w * 0.8, t); }
      };
      // IOM above, V L M below: Iovi optimo maximo, votum libens merito
      glyph(-0.032, 0.17, 0.034, "I");
      glyph(0, 0.17, 0.034, "O");
      glyph(0.034, 0.17, 0.034, "M");
      glyph(-0.032, 0.115, 0.024, "V");
      glyph(0, 0.115, 0.024, "L");
      glyph(0.034, 0.115, 0.024, "M");
      // a garland carved on each flank, hung from two nails, and a patera
      for (const s of [-1, 1]) {
        const pts: V3[] = [];
        for (let i = 0; i <= 8; i++) {
          const t = i / 8;
          pts.push([s * (HW + 0.0016), 0.2 - 0.07 * Math.sin(t * Math.PI), lerp(-0.034, 0.034, t)]);
        }
        g.cord(pts, 0.0058, { color: g.tone(ITEM_PAL.travertineDark, 0.03), topColor: ITEM_PAL.travertine, materialType: MAT_EARTH, segs: 18, sides: 5, plumMask: 0.2 });
        for (const z of [-0.034, 0.034]) g.rivet([s * (HW + 0.0016), 0.2, z], [s, 0, 0], 0.0075, { color: ITEM_PAL.travertineDark, materialType: MAT_EARTH, plumMask: 0.15 });
        g.ring([s * (HW + 0.002), 0.105, 0], [s, 0, 0], 0.017, 0.0034, { color: g.tone(ITEM_PAL.travertineDark, 0.03), materialType: MAT_EARTH, plumMask: 0.15, sides: 5, segs: 16 });
        g.rivet([s * (HW + 0.002), 0.105, 0], [s, 0, 0], 0.0085, { color: ITEM_PAL.travertineDark, materialType: MAT_EARTH, plumMask: 0.15 });
      }
      // the bolsters
      const TOP = 0.27;
      const PY = TOP + 0.017;
      for (const s of [-1, 1]) {
        turned(g, [[0, -0.088], [0.0145, -0.085], [0.0185, -0.076], [0.0195, -0.03], [0.0195, 0.03], [0.0185, 0.076], [0.0145, 0.085], [0, 0.088]], {
          color: ITEM_PAL.travertine,
          materialType: MAT_EARTH,
          segs: 14,
          rows: 14,
          wobble: 0.006,
          pos: [s * 0.062, PY, 0],
          rot: LAID_Z,
          plumMask: 0.2,
          paint: (_v, th, y) => skin(new THREE.Vector3(s * 0.062 + Math.sin(th) * 0.02, PY + Math.cos(th) * 0.02, y)),
        });
        for (const e of [-1, 1]) {
          // a spiral volute carved on each end, wound from the rim in to the eye
          const sp: V3[] = [];
          for (let i = 0; i <= 26; i++) {
            const t = i / 26;
            const a = t * TAU * 1.8 * e * s;
            const r = lerp(0.0148, 0.0028, t);
            sp.push([s * 0.062 + Math.cos(a) * r, PY + Math.sin(a) * r, e * 0.0888]);
          }
          g.cord(sp, 0.0022, { color: g.tone(ITEM_PAL.travertineDark, 0.03), topColor: ITEM_PAL.travertine, materialType: MAT_EARTH, segs: 40, sides: 4, plumMask: 0.15 });
          g.rivet([s * 0.062, PY, e * 0.0888], [0, 0, e], 0.0042, { color: ITEM_PAL.travertineDark, materialType: MAT_EARTH, plumMask: 0.15, height: 0.003 });
        }
        // the band tied round each bolster
        for (const dz of [-0.007, 0.007]) g.ring([s * 0.062, PY, dz], [0, 0, 1], 0.0205, 0.0032, { color: g.tone(ITEM_PAL.travertineDark, 0.03), materialType: MAT_EARTH, plumMask: 0.15, sides: 5, segs: 18 });
        g.blob([s * 0.062, PY + 0.0215, 0], [0.0075, 0.0055, 0.0095], { color: g.tone(ITEM_PAL.travertineDark, 0.03), materialType: MAT_EARTH, plumMask: 0.15, segs: 7 });
      }
      // a stepped pediment between the bolsters on the front, and the focus dish behind it
      for (const [w, h, y] of [[0.074, 0.007, TOP], [0.054, 0.007, TOP + 0.007], [0.034, 0.007, TOP + 0.014], [0.016, 0.006, TOP + 0.021]] as const) {
        g.box(w, h, 0.012, 0.0018, { color: g.tone(ITEM_PAL.travertine, 0.03), materialType: MAT_EARTH, pos: [0, y + h / 2, HD - 0.004], plumMask: 0.2 });
      }
      turned(g, [[0.03, TOP], [0.04, TOP + 0.003], [0.044, TOP + 0.011], [0.04, TOP + 0.011]], { color: ITEM_PAL.travertineDark, materialType: MAT_EARTH, segs: 20, rows: 4, wobble: 0.01, thickness: 0.004, innerColor: "#4a4038", pos: [0, 0, -0.006], plumMask: 0.2 });
      // the back carries a jug and a patera, cut in low relief
      const BZ = -(HD + 0.0014);
      const rel = (hex: string = ITEM_PAL.travertineDark): PartColorSpec => ({ color: g.tone(hex, 0.03), materialType: MAT_EARTH, plumMask: 0.15 });
      turned(g, [[0.013, 0], [0.02, 0.008], [0.027, 0.03], [0.02, 0.052], [0.01, 0.062], [0.012, 0.072], [0.021, 0.08]], { ...rel(), segs: 14, rows: 12, wobble: 0.01, pos: [0.016, 0.1, BZ], scale: [1, 1, 0.3] });
      g.cord([[0.034, 0.168, BZ], [0.054, 0.164, BZ], [0.056, 0.14, BZ], [0.04, 0.122, BZ]], 0.0034, { ...rel(), segs: 14, sides: 5 });
      g.ring([-0.026, 0.128, BZ], [0, 0, 1], 0.019, 0.0036, { ...rel(), sides: 5, segs: 18 });
      g.rivet([-0.026, 0.128, BZ], [0, 0, -1], 0.01, { ...rel(), height: 0.004 });
      for (const [x, y, w, h] of [[0, 0.206, 0.104, 0.006], [0, 0.07, 0.104, 0.006], [-0.0505, 0.138, 0.006, 0.142], [0.0505, 0.138, 0.006, 0.142]] as const) g.slab(w, h, 0.003, { ...rel(), pos: [x, y, BZ] });
      // the hearth: ash, a split log burnt black, a cake half burnt, grains of incense
      turned(g, [[0, TOP], [0.034, TOP + 0.002], [0.044, TOP + 0.001]], { color: "#4d4640", materialType: MAT_EARTH, segs: 18, rows: 3, wobble: 0.04, oval: [0.8, 1], plumMask: 0.1, paint: (_v, th) => col("#4d4640").lerp(col(ASH), 0.5 * ringNoise(th, 4, 1, 8)) });
      for (const [x, z, a] of [[-0.012, 0.006, 0.4], [0.014, -0.012, -0.7], [0.004, 0.026, 1.5]] as const) {
        g.rod([x - Math.cos(a) * 0.026, TOP + 0.009, z - Math.sin(a) * 0.026], [x + Math.cos(a) * 0.026, TOP + 0.01, z + Math.sin(a) * 0.026], 0.0062, 0.0055, { color: SOOT, topColor: "#5a4a40", materialType: MAT_EARTH, sides: 5, plumMask: 0.1 });
      }
      orb(g, [0.002, TOP + 0.011, -0.002], [0.02, 0.006, 0.02], { color: ITEM_PAL.crust, materialType: MAT_EARTH, nu: 12, nv: 5, plumMask: 0.15, paint: (th, ph) => col(ITEM_PAL.crust).lerp(col(SOOT), 0.75 * smoothstep(0.35, 0.8, ringNoise(th, 2.4, ph * 2, 3))) });
      for (let k = 0; k < 5; k++) orb(g, [-0.03 + 0.02 * g.rnd() + 0.02 * k, TOP + 0.004, 0.03 * (g.rnd() - 0.5)], [0.0042, 0.0036, 0.0042], { color: "#c9bf8a", materialType: MAT_EARTH, nu: 6, nv: 4, plumMask: 0.1 });
      // a laurel wreath laid on the paving before the altar
      const WZ = 0.138;
      g.ring([0.012, 0.0045, WZ], [0, 1, 0], 0.036, 0.0042, { color: g.tone(PAL.hempDark, 0.03), materialType: MAT_HAIR, plumMask: 0.2, sides: 4, segs: 28 });
      for (let k = 0; k < 18; k++) {
        const a = (k / 18) * TAU;
        const r = 0.036;
        leaf(g, [0.012 + Math.sin(a) * r, 0.006, WZ + Math.cos(a) * r], [Math.cos(a) * 0.7 + Math.sin(a) * 0.3, 0.12, -Math.sin(a) * 0.7 + Math.cos(a) * 0.3], [0, 1, 0], 0.03, 0.0105, k % 3 === 0 ? ITEM_PAL.leafDark : ITEM_PAL.leaf, { curl: 0.1 });
      }
      for (const k of [2, 8, 13]) g.rivet([0.012 + Math.sin((k / 18) * TAU) * 0.036, 0.0085, WZ + Math.cos((k / 18) * TAU) * 0.036], [0, 1, 0], 0.005, { color: ITEM_PAL.pomegranate, materialType: MAT_EARTH, plumMask: 0.1, height: 0.006 });
    },
  },

  // Two straw skeps on the hive bench of a villa: coiled straw bound with bramble, the big one under a
  // hackle of loose straw, the small one under a roof tile, bees at the flight hole, a cake of wax beside.
  wicker_beehive: {
    view: { yaw: 0.45, pitch: 0.34 },
    build: (g) => {
      const STRAW = col("#bea468");
      const STRAW_D = col("#8c7344");
      const STRAW_G = col("#8d8668");
      const BRAM = col(BRAMBLE);
      const BY = 0.092;
      // --- the bench: a plank on four splayed legs, a stretcher between them
      const wood = (hex: string): PartColorSpec => {
        const c = g.tone(hex, 0.05);
        return { color: c, topColor: toneHex(c, 0.03), bottomColor: toneHex(c, -0.07), materialType: MAT_WOOD_Z, plumMask: 0.2 };
      };
      for (let k = 0; k < 2; k++) g.box(0.46, 0.016, 0.082 - 0.002, 0.004, { ...wood("#8a6a46"), pos: [0, BY + 0.008, (k - 0.5) * 0.082] });
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) g.rod([sx * 0.19, 0.0, sz * 0.056], [sx * 0.17, BY, sz * 0.05], 0.011, 0.0095, { color: g.tone(PAL.walnut, 0.04), materialType: MAT_WOOD_Z, sides: 6, plumMask: 0.2 });
        g.box(0.02, 0.014, 0.12, 0.004, { ...wood(PAL.oak), pos: [sx * 0.18, 0.035, 0] });
      }
      // the straw of the skep: one long spiral coil, bramble-bound, every turn ridged
      const skep = (cx: number, cz: number, R: number, H: number, coils: number, seed: number, soot: boolean): void => {
        const prof: [number, number][] = [
          [R, 0],
          [R * 1.03, H * 0.06],
          [R * 1.0, H * 0.3],
          [R * 0.9, H * 0.56],
          [R * 0.7, H * 0.78],
          [R * 0.4, H * 0.93],
          [R * 0.12, H * 0.99],
          [0, H],
        ];
        const phase = (v: number, th: number): number => coils * v + th / TAU;
        const ridge = (v: number, th: number): number => 0.5 + 0.5 * Math.sin(TAU * phase(v, th));
        turned(g, prof, {
          color: ITEM_PAL.wheat,
          materialType: MAT_HAIR,
          segs: 34,
          rows: coils * 4,
          wobble: 0.012,
          pos: [cx, BY + 0.016, cz],
          plumMask: 0.25,
          relief: (v, th) => 0.0105 * Math.pow(ridge(v, th), 0.8),
          paint: (v, th, y) => {
            const p = phase(v, th);
            const c = STRAW.clone().lerp(STRAW_D, 0.3 + 0.4 * ringNoise(th, 3, y * 20, seed));
            // the groove between two turns, and the bramble that sews them: a dark spiral every third turn
            c.lerp(STRAW_D, (1 - ridge(v, th)) * 0.75);
            if (Math.floor(p + 0.5) % 3 === 0) c.lerp(BRAM, 0.5 * smoothstep(0.1, 0.6, ridge(v, th)));
            // rain-greyed crown, soot above the flight hole, damp at the foot
            c.lerp(STRAW_G, smoothstep(0.55, 0.95, v) * 0.5);
            if (soot) c.lerp(col(SOOT), 0.5 * (1 - smoothstep(0.0, 0.2, y)) * smoothstep(-0.7, 0.2, Math.cos(th)));
            c.lerp(col(MOSS), (1 - smoothstep(0.01, 0.03, y)) * 0.45);
            return c;
          },
          crease: (v, th) => -0.5 * (1 - ridge(v, th)),
        });
        // loose ends of straw where a coil was cut, and the flight hole
        for (let k = 0; k < 7; k++) {
          const a = g.rnd() * TAU;
          const y = BY + 0.016 + H * (0.15 + 0.5 * g.rnd());
          const r = prof.reduce((m, q, i) => (i > 0 && q[1] >= y - BY - 0.016 && prof[i - 1][1] <= y - BY - 0.016 ? lerp(prof[i - 1][0], q[0], (y - BY - 0.016 - prof[i - 1][1]) / (q[1] - prof[i - 1][1])) : m), R * 0.9);
          g.rod([cx + Math.sin(a) * r, y, cz + Math.cos(a) * r], [cx + Math.sin(a) * (r + 0.016), y + (g.rnd() - 0.4) * 0.012, cz + Math.cos(a) * (r + 0.016)], 0.0018, 0.0006, { color: g.tone(ITEM_PAL.wheat, 0.06), materialType: MAT_HAIR, sides: 4, plumMask: 0.2 });
        }
        const hz = cz + R * 1.0;
        g.blob([cx, BY + 0.016 + 0.019, hz], [R * 0.2, R * 0.16, 0.007], { color: "#241d1a", materialType: MAT_EARTH, plumMask: 0.1, segs: 10 });
        g.blob([cx, BY + 0.016 + 0.0075, hz + 0.002], [R * 0.26, 0.005, 0.0045], { color: "#241d1a", materialType: MAT_EARTH, plumMask: 0.1, segs: 8 });
        // the alighting board: a thin plank, its front worn pale by many feet
        g.box(R * 0.8, 0.005, 0.03, 0.0015, { ...wood(PAL.ashBright), pos: [cx, BY + 0.0185, hz + 0.012] });
      };
      skep(-0.085, -0.01, 0.1, 0.17, 14, 3, true);
      skep(0.135, 0.01, 0.068, 0.118, 10, 6, false);
      // the hackle: a cap of loose straw over the big skep, tied under its crown
      const HX = -0.085;
      const HY = BY + 0.016;
      turned(
        g,
        [[0.082, HY + 0.1], [0.088, HY + 0.108], [0.066, HY + 0.15], [0.04, HY + 0.185], [0.012, HY + 0.212], [0, HY + 0.222]],
        {
          color: ITEM_PAL.wheat,
          materialType: MAT_HAIR,
          segs: 30,
          rows: 12,
          wobble: 0.03,
          thickness: 0.006,
          innerColor: "#8d7a4c",
          pos: [HX, 0, -0.01],
          plumMask: 0.25,
          relief: (v, th) => 0.0026 * Math.sin(th * 22) * (0.5 + 0.5 * ringNoise(th, 6, v * 8, 1)) + 0.008 * (1 - smoothstep(0, 0.14, v)) * (ringNoise(th, 7, 0, 4) - 0.4),
          paint: (v, th) => STRAW.clone().lerp(STRAW_D, 0.3 + 0.45 * Math.abs(Math.sin(th * 11 + v * 3))).lerp(STRAW_G, smoothstep(0.5, 1, v) * 0.5).multiplyScalar(0.8 + 0.25 * v),
        }
      );
      // a withy tied round it, and the knot of loose straw at the peak
      g.cord(loop(0.0715, HY + 0.136, 22, { cx: HX, cz: -0.01 }), twist(0.0042, 12, 0.2), { color: BRAMBLE, topColor: "#8a6a44", materialType: MAT_HAIR, segs: 44, sides: 5, plumMask: 0.2 });
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU;
        g.rod([HX, HY + 0.218, -0.01], [HX + Math.sin(a) * 0.016, HY + 0.236, -0.01 + Math.cos(a) * 0.016], 0.0026, 0.0007, { color: g.tone(ITEM_PAL.wheat, 0.07), materialType: MAT_HAIR, sides: 4, plumMask: 0.2 });
      }
      // the small skep wears a roof tile, bedded on a stone against the wind
      const TX = 0.135;
      const TY = BY + 0.016 + 0.118;
      g.box(0.112, 0.012, 0.094, 0.004, { color: g.tone(ITEM_PAL.terracotta, 0.04), topColor: ITEM_PAL.terracottaLight, bottomColor: ITEM_PAL.terracottaDark, materialType: MAT_EARTH, pos: [TX, TY + 0.0, 0.012], rot: [0.06, 0.2, 0.09], plumMask: 0.2 });
      g.box(0.112, 0.006, 0.012, 0.002, { color: ITEM_PAL.terracottaDark, materialType: MAT_EARTH, pos: [TX, TY + 0.008, 0.012 - 0.03], rot: [0.06, 0.2, 0.09], plumMask: 0.2 });
      orb(g, [0.09, TY + 0.016, 0.02], [0.016, 0.01, 0.014], { color: ITEM_PAL.basalt, materialType: MAT_EARTH, nu: 8, nv: 5, plumMask: 0.15, sit: 0.5 });
      // a cake of wax on the bench
      orb(g, [0.012, BY + 0.016 + 0.01, 0.052], [0.034, 0.011, 0.026], {
        color: ITEM_PAL.beeswax,
        materialType: MAT_SKIN_CLAY,
        nu: 14,
        nv: 6,
        sit: 0.4,
        plumMask: 0.15,
        paint: (th, ph) => col(ITEM_PAL.beeswax).lerp(col("#a98a46"), 0.4 * ringNoise(th, 3, ph * 3, 6)).lerp(col("#efe0a8"), 0.35 * smoothstep(0.7, 1, ph)),
      });
      // bees at the flight hole and on the straw
      const bee = (x: number, y: number, z: number, a: number): void => {
        g.blob([x, y, z], [0.0042, 0.0034, 0.0075], { color: "#b08a35", materialType: MAT_HAIR, rot: [0, a, 0], plumMask: 0.1, segs: 6 });
        g.blob([x, y + 0.0004, z + Math.cos(a) * 0.003], [0.0046, 0.0036, 0.002], { color: "#2b2420", materialType: MAT_HAIR, rot: [0, a, 0], plumMask: 0.1, segs: 5 });
        g.slab(0.0072, 0.0004, 0.0052, { color: "#e8eadc", materialType: MAT_HAIR, pos: [x - 0.0026, y + 0.0036, z], rot: [0, a, 0.3], plumMask: 0.1 });
        g.slab(0.0072, 0.0004, 0.0052, { color: "#e8eadc", materialType: MAT_HAIR, pos: [x + 0.0026, y + 0.0036, z], rot: [0, a, -0.3], plumMask: 0.1 });
      };
      bee(-0.095, BY + 0.037, 0.104, 0.4);
      bee(-0.068, BY + 0.056, 0.092, -0.5);
      bee(-0.108, BY + 0.05, 0.088, 1.2);
      bee(-0.03, BY + 0.1, 0.105, 2.2);
      bee(0.14, BY + 0.058, 0.082, 0.2);
    },
  },

  // Cargo of the Emporium wharf: five amphorae, tall pointed wine jars and fat oil jars, stood on a
  // timber dunnage board in a bed of straw and lashed together with rope, the shoulders stamped and
  // lettered, one mouth sealed with pitch and gypsum, the rest plugged with cork.
  amphora_crate: {
    view: { yaw: 0.5, pitch: 0.4 },
    build: (g) => {
      const wineProf: [number, number][] = [
        [0, 0],
        [0.0075, 0.0015],
        [0.0115, 0.022],
        [0.027, 0.07],
        [0.05, 0.125],
        [0.0585, 0.17],
        [0.0565, 0.22],
        [0.044, 0.268],
        [0.026, 0.3],
        [0.0185, 0.325],
        [0.0195, 0.35],
        [0.0285, 0.359],
        [0.0295, 0.367],
        [0.0215, 0.367],
      ];
      const oilProf: [number, number][] = [
        [0, 0],
        [0.014, 0.003],
        [0.036, 0.024],
        [0.074, 0.075],
        [0.092, 0.135],
        [0.09, 0.19],
        [0.07, 0.232],
        [0.038, 0.254],
        [0.034, 0.268],
        [0.04, 0.276],
        [0.047, 0.283],
        [0.0455, 0.289],
        [0.034, 0.289],
      ];
      type Am = { x: number; z: number; oil: boolean; lean: [number, number]; yaw: number; clay: string; seal?: boolean; seed: number };
      const BASE = 0.034;
      const jars: Am[] = [
        { x: -0.14, z: 0.075, oil: false, lean: [-0.02, 0.05], yaw: 0, clay: ITEM_PAL.buff, seed: 1 },
        { x: 0.0, z: 0.085, oil: true, lean: [0.03, 0.0], yaw: 0, clay: ITEM_PAL.terracottaLight, seed: 2 },
        { x: 0.15, z: 0.07, oil: false, lean: [0.02, -0.04], yaw: 0, clay: ITEM_PAL.buffDark, seed: 3, seal: true },
        { x: -0.065, z: -0.07, oil: true, lean: [-0.04, 0.02], yaw: 0, clay: ITEM_PAL.terracotta, seed: 4 },
        { x: 0.085, z: -0.075, oil: false, lean: [-0.03, -0.03], yaw: 0, clay: ITEM_PAL.buff, seed: 5 },
      ];
      // the bearers and the boards on them
      for (const x of [-0.17, 0.17]) g.box(0.044, 0.02, 0.26, 0.004, { color: g.tone(PAL.oakDark, 0.04), topColor: PAL.oak, materialType: MAT_WOOD_Z, pos: [x, 0.01, 0], plumMask: 0.2 });
      for (let k = 0; k < 4; k++) {
        const z = lerp(-0.098, 0.098, k / 3);
        g.box(0.46, 0.014, 0.05, 0.003, { color: g.tone(PAL.ash, 0.05), topColor: PAL.ashBright, bottomColor: PAL.oakDark, materialType: MAT_WOOD_Z, pos: [0, 0.027, z], plumMask: 0.2 });
      }
      // nails and a stencilled owner's mark on the end board
      for (const x of [-0.17, 0.17]) for (const z of [-0.098, 0.098]) g.rivet([x, 0.034, z], [0, 1, 0], 0.006, { color: PAL.iron, materialType: MAT_METAL, plumMask: 0.1 });
      for (const j of jars) {
        // each jar's toe is bedded in a ring of straw
        turned(g, [[0, 0.036], [0.034, 0.04], [0.05, 0.034], [0.062, 0.03]], { color: ITEM_PAL.wheat, materialType: MAT_HAIR, segs: 14, rows: 3, wobble: 0.08, pos: [j.x, 0, j.z], plumMask: 0.25, paint: (_v, th) => col(ITEM_PAL.wheat).lerp(col(ITEM_PAL.wheatDark), 0.6 * ringNoise(th, 3, 1, j.seed)) });
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * TAU + j.seed;
          g.rod([j.x + Math.sin(a) * 0.04, 0.036, j.z + Math.cos(a) * 0.04], [j.x + Math.sin(a) * 0.068, 0.04 + 0.01 * g.rnd(), j.z + Math.cos(a) * 0.068], 0.0016, 0.0006, { color: g.tone(ITEM_PAL.wheat, 0.07), materialType: MAT_HAIR, sides: 4, plumMask: 0.2 });
        }
      }
      for (const j of jars) {
        const prof = j.oil ? oilProf : wineProf;
        const H = j.oil ? 0.289 : 0.367;
        const rot: V3 = [j.lean[0], j.yaw, j.lean[1]];
        const at = placer([j.x, BASE, j.z], rot);
        const body = j.oil ? ITEM_PAL.terracotta : ITEM_PAL.buff;
        const sk = claySkin(j.clay, { dark: toneHex(j.clay, -0.1), light: toneHex(j.clay, 0.07), seed: j.seed, bands: j.oil ? [{ y0: 0.2, y1: 0.205, color: ITEM_PAL.terracottaDark }] : [{ y0: 0.318, y1: 0.324, color: toneHex(j.clay, -0.13) }] });
        const ty = j.oil ? 0.232 : 0.282;
        turned(g, prof, {
          color: body,
          materialType: MAT_EARTH,
          segs: 14,
          rows: 20,
          thickness: 0.005,
          innerColor: "#3d2f27",
          wobble: 0.014,
          pos: [j.x, BASE, j.z],
          rot,
          cuts: j.oil ? [0.2, 0.205] : [0.318, 0.324],
          plumMask: 0.2,
          relief: (v, th) => (j.oil ? 0.0016 : 0.0022) * Math.sin(v * (j.oil ? 40 : 56) + th * 0.0) * (v > 0.1 && v < 0.78 ? 1 : 0) * (0.5 + 0.5 * ringNoise(th, 2, v * 5, j.seed)),
          paint: (v, th, y, r) => {
            const c = sk(v, th, y, r).clone();
            // a painted label on the shoulder: red-brown block with a notched edge, facing the viewer
            const d = Math.abs(Math.atan2(Math.sin(th - 0.1), Math.cos(th - 0.1)));
            const tit = (1 - smoothstep(0.2, 0.24, d)) * smoothstep(ty - 0.014, ty - 0.012, y) * (1 - smoothstep(ty + 0.014, ty + 0.016, y));
            c.lerp(col(j.oil ? "#2f2824" : "#4a3328"), tit * (0.7 + 0.25 * ringNoise(th, 14, y * 140, j.seed)));
            // salt-bloom and rope-wear pale at the belly, pitch dribbled under the mouth, wet-dark toe
            c.lerp(col(ITEM_PAL.slip), 0.28 * smoothstep(0.82, 0.95, ringNoise(th, 7, y * 38, j.seed + 4)) * smoothstep(0.08, 0.2, y));
            c.lerp(col(ITEM_PAL.pitch), (1 - smoothstep(0.02, 0.05, y)) * 0.45);
            if (y > H - 0.062 && y < H - 0.02) c.lerp(col(ITEM_PAL.pitch), 0.5 * smoothstep(0.55, 0.85, ringNoise(th, 6, 0, j.seed + 9)) * (1 - smoothstep(H - 0.04, H - 0.02, y)));
            return c;
          },
        });
        // the handles: two thick bars from neck to shoulder, a thumb ridge on each
        const hs = j.oil
          ? ([[0.034, 0.27], [0.062, 0.275], [0.082, 0.25], [0.078, 0.222]] as const)
          : ([[0.0195, 0.345], [0.04, 0.35], [0.052, 0.326], [0.046, 0.296]] as const);
        for (const s of [-1, 1]) {
          const pts = hs.map(([x, y]) => at(s * x, y, 0));
          g.cord(pts, 0.0072, { color: g.tone(j.clay, 0.04), topColor: toneHex(j.clay, 0.07), bottomColor: toneHex(j.clay, -0.1), materialType: MAT_EARTH, segs: 14, sides: 6, plumMask: 0.2 });
        }
        // the mouth: cork bung in the wine, a pitched lid on the sealed jar, a rag in the oil
        const lipY = j.oil ? 0.289 : 0.367;
        if (j.seal) {
          turned(g, [[0, lipY - 0.002], [0.025, lipY], [0.031, lipY + 0.008], [0.027, lipY + 0.017], [0.012, lipY + 0.021], [0, lipY + 0.022]], { color: ITEM_PAL.pitch, topColor: "#4b4038", materialType: MAT_EARTH, segs: 14, rows: 8, wobble: 0.04, pos: [j.x, BASE, j.z], rot, plumMask: 0.1, paint: (v, th) => col(ITEM_PAL.pitch).lerp(col("#d8d2c0"), 0.55 * smoothstep(0.55, 0.8, v) * (0.4 + 0.5 * ringNoise(th, 3, 1, 4))) });
        } else {
          turned(g, [[0, lipY - 0.008], [0.017, lipY - 0.007], [0.0205, lipY - 0.002], [0.017, lipY + 0.006], [0, lipY + 0.007]], { color: "#a58a5f", materialType: MAT_HAIR, segs: 10, rows: 5, wobble: 0.05, pos: [j.x, BASE, j.z], rot, plumMask: 0.15 });
        }
      }
      // the rope: two turns round the bellies and a tail, hugging the group's outline
      const turn = (y: number, depthBelly: number, jitter: number): void => {
        const pts: V3[] = [];
        const N = 44;
        for (let i = 0; i <= N; i++) {
          const a = (i / N) * TAU;
          const nx = Math.sin(a);
          const nz = Math.cos(a);
          let h = 0;
          for (const j of jars) {
            const r = j.oil ? 0.088 : 0.058;
            h = Math.max(h, j.x * nx + j.z * nz + r);
          }
          h += depthBelly + jitter * Math.sin(a * 5);
          pts.push([nx * h, y, nz * h]);
        }
        g.cord(pts, twist(0.0038, 44, 0.12), { color: g.tone(PAL.hempDark, 0.03), topColor: PAL.hemp, bottomColor: "#6e5a38", materialType: MAT_HAIR, segs: 120, sides: 5, plumMask: 0.25 });
      };
      turn(0.14, 0.0035, 0.0006);
      turn(0.185, 0.0035, 0.0008);
      // a wooden tally tag hung from the rope with a cord, and the knot with its tail
      g.slab(0.034, 0.026, 0.004, { color: g.tone(PAL.ashBright, 0.04), materialType: MAT_ORGANIC, pos: [0.215, 0.115, 0.1], rot: [0, 0.55, 0.12], plumMask: 0.2 });
      g.slab(0.02, 0.002, 0.0044, { color: SOOT, materialType: MAT_ORGANIC, pos: [0.2155, 0.118, 0.1015], rot: [0, 0.55, 0.12], plumMask: 0.1 });
      g.cord([[0.205, 0.17, 0.145], [0.21, 0.145, 0.15], [0.214, 0.128, 0.11]], 0.0022, { color: PAL.hempDark, materialType: MAT_HAIR, segs: 8, sides: 4, plumMask: 0.2 });
      g.cord([[0.15, 0.185, 0.152], [0.17, 0.176, 0.176], [0.19, 0.15, 0.18], [0.2, 0.12, 0.17]], twist(0.0044, 8, 0.2), { color: PAL.hemp, materialType: MAT_HAIR, segs: 20, sides: 5, plumMask: 0.25 });
    },
  },

  // The porter's two-wheeled barrow of the Subura: a slatted bed on two stout bearers over a spoked axle,
  // two long shafts with a cross-bar and a pair of prop legs, two grain sacks roped down under their load.
  cargo_handcart: {
    view: { yaw: -0.5, pitch: 0.42 },
    build: (g) => {
      const wood = (hex: string, mat: number = MAT_WOOD_Z): PartColorSpec => {
        const c = g.tone(hex, 0.05);
        return { color: c, topColor: toneHex(c, 0.03), bottomColor: toneHex(c, -0.07), materialType: mat, plumMask: 0.2 };
      };
      const WR = 0.141;
      const WZ = 0.128;
      const iron = (hex: string = PAL.iron): PartColorSpec => ({ color: g.tone(hex, 0.03), topColor: PAL.ironBright, bottomColor: PAL.ironDark, materialType: MAT_METAL, plumMask: 0.15, bevelBoost: 1.2 });
      // --- the wheels
      for (const sz of [-1, 1]) {
        const z = sz * WZ;
        g.ring([0, WR, z], [0, 0, 1], 0.1235, 0.0125, { ...wood("#86694a"), sides: 6, segs: 30 });
        // the tyre: an iron hoop nailed on, its heads standing along it
        g.ring([0, WR, z], [0, 0, 1], 0.1355, 0.0058, { ...iron(), sides: 5, segs: 36 });
        for (let k = 0; k < 14; k++) {
          const a = (k / 14) * TAU + 0.2;
          g.rivet([Math.sin(a) * 0.1412, WR + Math.cos(a) * 0.1412, z + sz * 0.0035 * (k % 2 ? 1 : -1)], [Math.sin(a), Math.cos(a), 0], 0.0048, { color: PAL.ironDark, topColor: PAL.ironBright, materialType: MAT_METAL, plumMask: 0.1, height: 0.004 });
        }
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * TAU + 0.39;
          g.rod([Math.sin(a) * 0.022, WR + Math.cos(a) * 0.022, z + sz * 0.004], [Math.sin(a) * 0.115, WR + Math.cos(a) * 0.115, z - sz * 0.003], 0.0078, 0.0058, { color: g.tone("#6a4f36", 0.05), materialType: MAT_WOOD_Z, sides: 6, plumMask: 0.2 });
        }
        // the hub: turned oak with two iron bands and a linchpin through the axle end
        turned(g, [[0, -0.034], [0.015, -0.032], [0.022, -0.022], [0.0275, -0.008], [0.0275, 0.012], [0.024, 0.026], [0.015, 0.032], [0, 0.034]], { color: "#4f3a28", materialType: MAT_ORGANIC, segs: 14, rows: 10, wobble: 0.01, pos: [0, WR, z], rot: LAID_Z, plumMask: 0.2, paint: (_v, th, y) => col("#6a4f36").lerp(col("#4f3a28"), 0.4 + 0.4 * ringNoise(th, 2, y * 20, 3)) });
        for (const d of [-0.017, 0.022]) g.ring([0, WR, z + d], [0, 0, 1], 0.0275, 0.003, { ...iron(PAL.ironDark), sides: 5, segs: 16 });
        g.rod([0, WR + 0.002, z + sz * 0.036], [0, WR + 0.002, z + sz * 0.046], 0.007, 0.007, { ...iron(), sides: 6 });
        g.rod([0.0, WR - 0.011, z + sz * 0.04], [0.0, WR + 0.014, z + sz * 0.04], 0.0032, 0.0032, { ...iron(PAL.ironDark), sides: 5 });
      }
      g.rod([0, WR, -0.17], [0, WR, 0.17], 0.0105, 0.0105, { color: "#4f3a28", materialType: MAT_ORGANIC, sides: 8, plumMask: 0.2 });
      // --- the frame: two bearers on the axle, cross-boards, then the floor
      const BY = WR + 0.0105;
      for (const sz of [-1, 1]) g.box(0.4, 0.02, 0.022, 0.0045, { ...wood("#4f3a28"), pos: [-0.01, BY + 0.01, sz * 0.082] });
      for (let k = 0; k < 7; k++) g.box(0.034, 0.014, 0.21, 0.004, { ...wood(k % 2 ? "#86694a" : "#a08460"), pos: [lerp(-0.15, 0.15, k / 6), BY + 0.027, 0] });
      const FY = BY + 0.034;
      // side stakes, two rails each side, and a back board
      for (const sx of [-0.15, -0.05, 0.05, 0.15]) {
        for (const sz of [-1, 1]) g.box(0.016, 0.075, 0.016, 0.004, { ...wood("#6a4f36"), pos: [sx, FY + 0.0375, sz * 0.1] });
      }
      for (const sz of [-1, 1]) {
        for (const y of [0.035, 0.07]) g.box(0.34, 0.017, 0.011, 0.003, { ...wood("#86694a"), pos: [0, FY + y, sz * 0.1] });
      }
      for (const y of [0.035, 0.07]) g.box(0.011, 0.025, 0.2, 0.003, { ...wood("#86694a"), pos: [-0.158, FY + y, 0] });
      for (const sz of [-1, 1]) for (const sx of [-0.15, 0.15]) g.rivet([sx, FY + 0.09, sz * 0.1 + sz * 0.0085], [0, 0, sz], 0.0045, { color: PAL.iron, materialType: MAT_METAL, plumMask: 0.1 });
      // --- the shafts, each a long ash pole worn pale at the grip, bound to the bearer; the cross-bar; prop legs
      for (const sz of [-1, 1]) {
        g.cord([[-0.19, BY + 0.016, sz * 0.082], [0.0, BY + 0.016, sz * 0.082], [0.14, BY + 0.028, sz * 0.084], [0.25, BY + 0.05, sz * 0.086], [0.31, BY + 0.066, sz * 0.088]], 0.0105, { color: g.tone("#86694a", 0.04), topColor: "#a08460", bottomColor: "#6a4f36", materialType: MAT_ORGANIC, segs: 24, sides: 7, plumMask: 0.2 });
        for (const x of [-0.1, 0.1]) g.ring([x, BY + 0.016, sz * 0.082], [1, 0, 0], 0.013, 0.0032, { color: PAL.hempDark, materialType: MAT_HAIR, plumMask: 0.2, sides: 4, segs: 10 });
        g.rod([0.205, BY + 0.04, sz * 0.086], [0.215, 0.0, sz * 0.086 + sz * 0.012], 0.0092, 0.0085, { color: g.tone("#4f3a28", 0.04), materialType: MAT_WOOD_Z, sides: 6, plumMask: 0.2 });
      }
      g.rod([0.292, BY + 0.062, -0.095], [0.292, BY + 0.062, 0.095], 0.0075, 0.0075, { color: "#6a4f36", materialType: MAT_ORGANIC, sides: 6, plumMask: 0.2 });
      g.rod([0.214, 0.028, -0.103], [0.214, 0.028, 0.103], 0.0062, 0.0062, { color: "#4f3a28", materialType: MAT_ORGANIC, sides: 6, plumMask: 0.2 });
      // --- the load: two sacks of grain, necks tied, and a rope across them to the stakes
      const SAC = col(PAL.linen);
      const SAC_D = col(PAL.linenShade);
      const sack = (x: number, z: number, yaw: number, seed: number, s: number): void => {
        orb(g, [x, FY + 0.036 * s + 0.004, z], [0.06 * s, 0.05 * s, 0.043 * s], {
          color: PAL.linen,
          materialType: MAT_TEXTILE,
          nu: 16,
          nv: 10,
          sit: 0.45,
          rot: [0, yaw, 0],
          plumMask: 0.2,
          bump: (th, ph) => 0.06 * Math.sin(th * 5 + seed) * Math.sin(ph * Math.PI) - 0.1 * smoothstep(0.8, 1, ph) + 0.05 * (ringNoise(th, 3, ph * 3, seed) - 0.5),
          paint: (th, ph) => SAC.clone().lerp(SAC_D, 0.35 * smoothstep(0.1, 0.5, ringNoise(th, 2.4, ph * 4, seed)) + 0.35 * (1 - ph)).lerp(col("#a3957a"), 0.2 * Math.pow(Math.abs(Math.sin(th * 4 + seed)), 5)),
          crease: (th, ph) => -0.25 * Math.pow(Math.abs(Math.sin(th * 5 + seed)), 6) * Math.sin(ph * Math.PI),
        });
        // the tied neck with its frayed tuft, and a patch sewn on the side
        g.ring([x - Math.sin(yaw) * 0.0, FY + 0.036 * s + 0.004 + 0.047 * s, z], [0, 1, 0], 0.016 * s, 0.0042, { color: PAL.hempDark, materialType: MAT_HAIR, plumMask: 0.2, sides: 4, segs: 10 });
        for (let k = 0; k < 4; k++) g.rod([x, FY + 0.036 * s + 0.004 + 0.049 * s, z], [x + 0.014 * (k - 1.5) * s, FY + 0.036 * s + 0.004 + 0.064 * s, z + 0.006 * ((k % 2) - 0.5)], 0.0033, 0.0011, { color: g.tone(PAL.linen, 0.04), materialType: MAT_TEXTILE, sides: 4, plumMask: 0.2 });
        g.slab(0.03 * s, 0.025 * s, 0.002, { color: g.tone(PAL.rawhide, 0.04), materialType: MAT_TEXTILE, pos: [x + 0.012 * s, FY + 0.036 * s, z + 0.044 * s], rot: [0, yaw, 0.1], plumMask: 0.2 });
      };
      sack(-0.055, -0.01, 0.35, 1, 1.12);
      sack(0.055, 0.012, -0.5, 2, 1.0);
      g.cord([[-0.152, FY + 0.075, 0.108], [-0.1, FY + 0.115, 0.07], [0.0, FY + 0.12, 0.04], [0.1, FY + 0.1, 0.07], [0.152, FY + 0.075, 0.108]], twist(0.0036, 18, 0.14), { color: g.tone(PAL.hemp, 0.03), materialType: MAT_HAIR, segs: 36, sides: 5, plumMask: 0.25 });
      g.cord([[-0.152, FY + 0.075, -0.108], [-0.1, FY + 0.1, -0.06], [0.0, FY + 0.105, -0.03], [0.1, FY + 0.085, -0.05], [0.152, FY + 0.075, -0.108]], twist(0.0036, 18, 0.14), { color: g.tone(PAL.hemp, 0.03), materialType: MAT_HAIR, segs: 36, sides: 5, plumMask: 0.25 });
    },
  },

  // The Ostian grain freighter in miniature, as a guild keeps one on its wall: a round-bellied carvel hull
  // with a swan-neck stern, one mast and its great square sail, a small topsail and an artemon at the bow, a
  // deckhouse aft, two steering oars. A bill of lading with its wax seal lies before the cradle.
  harbor_corbita_model: {
    view: { yaw: -0.55, pitch: 0.3 },
    build: (g) => {
      const L = 0.46;
      const Y0 = 0.06;
      const beam = (u: number): number => 0.084 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.5)), 0.5) * (u > 0 ? 0.94 : 1);
      const sheer = (u: number): number => Y0 + 0.1 + 0.018 * Math.pow(Math.max(0, u), 2.5) + 0.052 * Math.pow(Math.max(0, -u), 2.3);
      const keel = (u: number): number => Y0 + 0.0 + 0.026 * Math.pow(Math.abs(u), 2.4);
      const X = (u: number): number => (u * L) / 2;
      const zOf = (u: number, v: number): number => beam(u) * Math.pow(Math.sin(clamp(v, 0, 1) * (Math.PI / 2)), 0.78) * (1 - 0.1 * smoothstep(0.72, 1, v));
      const yOf = (u: number, v: number): number => lerp(keel(u), sheer(u), v);
      const HULL = ITEM_PAL.terracottaDark;
      const planks = ["#8a6a48", "#7a5a3c", "#92724e", "#6f5236"];
      const S = 6;
      // --- the hull: six strakes a side, every strake its own board, a dark seam between
      for (const sz of [-1, 1]) {
        g.patch(
          18,
          S * 3,
          (a, b, out) => {
            const u = a * 2 - 1;
            const k = Math.floor(b * S * 3 + 1e-6);
            const strake = Math.floor(k / 3);
            const within = k % 3;
            const v = clamp((strake + (within === 0 ? 0.03 : within === 1 ? 0.5 : 0.97)) / S, 0, 1);
            const bulge = within === 1 ? 0.0028 : 0;
            out.set(X(u), yOf(u, v), sz * (zOf(u, v) + bulge));
          },
          {
            color: HULL,
            materialType: MAT_ORGANIC,
            thickness: 0.006,
            innerColor: "#4a3a2c",
            flip: sz < 0,
            plumMask: 0.2,
            paint: (a, b) => {
              const k = Math.round(b * S * 3);
              const strake = Math.floor(k / 3);
              const c = col(planks[strake % planks.length]);
              c.lerp(col("#40301f"), k % 3 === 0 ? 0.55 : 0);
              // the garboard and waterline are tarred black
              if (strake === 0) c.lerp(col(ITEM_PAL.pitch), 0.7);
              c.multiplyScalar(0.9 + 0.2 * vnoise(a * 30, strake * 3, 2 + strake));
              // salt-pale along the wales
              if (strake === 4) c.lerp(col("#b0a07c"), 0.25);
              return c;
            },
            crease: (_a, b) => (Math.round(b * S * 3) % 3 === 0 ? -0.5 : 0),
          }
        );
      }
      // stem and stern closed with solid posts, the keel laid along
      const keelPts: V3[] = [];
      for (let i = 0; i <= 14; i++) {
        const u = lerp(-1, 1, i / 14);
        keelPts.push([X(u), keel(u) - 0.003, 0]);
      }
      g.cord(keelPts, 0.0075, { color: PAL.oakDark, topColor: PAL.oak, materialType: MAT_ORGANIC, segs: 30, sides: 6, plumMask: 0.2 });
      // wales: two heavy rubbing strakes standing proud along each side, and the gunwale
      for (const sz of [-1, 1]) {
        for (const v of [0.5, 0.8]) {
          const pts: V3[] = [];
          for (let i = 1; i <= 21; i++) {
            const u = lerp(-0.96, 0.96, i / 22);
            pts.push([X(u), yOf(u, v), sz * (zOf(u, v) + 0.0048)]);
          }
          g.cord(pts, 0.0052, { color: g.tone(PAL.oakDark, 0.04), topColor: PAL.oak, materialType: MAT_ORGANIC, segs: 26, sides: 5, plumMask: 0.2 });
        }
        const gun: V3[] = [];
        for (let i = 0; i <= 22; i++) {
          const u = lerp(-1, 1, i / 22);
          gun.push([X(u), sheer(u) + 0.002, sz * Math.max(0.002, zOf(u, 1) - 0.0)]);
        }
        g.cord(gun, 0.0062, { color: g.tone(PAL.ash, 0.04), topColor: PAL.ashBright, materialType: MAT_ORGANIC, segs: 30, sides: 5, plumMask: 0.2 });
        // frames standing up as bulwark stanchions
        for (let i = 2; i < 22; i += 2) {
          const u = lerp(-0.92, 0.92, i / 22);
          if (u < -0.46 && u > -0.7) continue;
          g.rod([X(u), sheer(u) - 0.004, sz * zOf(u, 0.97)], [X(u), sheer(u) + 0.022, sz * zOf(u, 1)], 0.0034, 0.0028, { color: g.tone(PAL.oak, 0.05), materialType: MAT_ORGANIC, sides: 4, plumMask: 0.2 });
        }
      }
      // the bow: stem post with a painted eye each side
      g.cord([[X(1), keel(1) - 0.002, 0], [X(0.99), sheer(0.99) - 0.03, 0], [X(1.02), sheer(1) + 0.012, 0]], 0.0068, { color: PAL.oakDark, materialType: MAT_ORGANIC, segs: 10, sides: 6, plumMask: 0.2 });
      for (const sz of [-1, 1]) {
        g.blob([X(0.8), yOf(0.8, 0.82), sz * (zOf(0.8, 0.82) + 0.0068)], [0.0105, 0.0072, 0.0026], { color: "#e6ddc8", materialType: MAT_EARTH, plumMask: 0.1, segs: 8 });
        g.blob([X(0.805), yOf(0.805, 0.82), sz * (zOf(0.805, 0.82) + 0.0088)], [0.0042, 0.0042, 0.0018], { color: "#2a2422", materialType: MAT_EARTH, plumMask: 0.1, segs: 6 });
      }
      // --- deck, laid in planks that follow the sheer
      g.patch(
        28,
        9,
        (a, b, out) => {
          const u = a * 2 - 1;
          out.set(X(u), sheer(u) - 0.016, lerp(-1, 1, b) * beam(u) * 0.97);
        },
        { color: PAL.ash, materialType: MAT_WOOD_Z, thickness: 0.004, innerColor: PAL.oakDark, flip: true, plumMask: 0.2, paint: (a, b) => col(PAL.ash).lerp(col(PAL.ashBright), 0.4 * (Math.round(b * 9) % 2)).multiplyScalar(0.88 + 0.2 * vnoise(a * 18, b * 9, 3)) }
      );
      // the hatch: a coaming with its cover boards and a pair of sacks beside it
      const HX = -0.04;
      const HY = sheer(HX / (L / 2)) - 0.016;
      for (const sx of [-1, 1]) g.box(0.006, 0.014, 0.08, 0.002, { color: g.tone(PAL.oakDark, 0.04), materialType: MAT_WOOD_Z, pos: [HX + sx * 0.04, HY + 0.007, 0], plumMask: 0.2 });
      for (const sz of [-1, 1]) g.box(0.086, 0.014, 0.006, 0.002, { color: g.tone(PAL.oakDark, 0.04), materialType: MAT_WOOD_Z, pos: [HX, HY + 0.007, sz * 0.04], plumMask: 0.2 });
      for (let k = 0; k < 3; k++) g.box(0.026, 0.005, 0.07, 0.0015, { color: g.tone(PAL.ash, 0.05), materialType: MAT_WOOD_Z, pos: [HX + (k - 1) * 0.027, HY + 0.014, 0], plumMask: 0.2 });
      for (const [sx, sz, s] of [[0.1, 0.035, 1], [0.11, -0.03, 0.9]] as const) orb(g, [sx, HY + 0.012, sz], [0.026 * s, 0.017 * s, 0.018 * s], { color: PAL.linen, materialType: MAT_TEXTILE, nu: 10, nv: 6, sit: 0.5, plumMask: 0.2 });
      // --- the deckhouse aft, boarded, with a door and a pitched roof
      const DX = -0.172;
      const DY = sheer(DX / (L / 2)) - 0.016;
      for (const [w, d, x, z] of [[0.074, 0.006, 0, 0.034], [0.074, 0.006, 0, -0.034], [0.006, 0.07, -0.034, 0], [0.006, 0.07, 0.034, 0]] as const) {
        g.box(w, 0.04, d, 0.002, { color: g.tone(PAL.ashBright, 0.05), materialType: MAT_WOOD_Z, pos: [DX + x, DY + 0.02, z], plumMask: 0.2 });
      }
      g.slab(0.016, 0.028, 0.002, { color: SOOT, materialType: MAT_WOOD_Z, pos: [DX + 0.037, DY + 0.016, 0.0], rot: [0, Math.PI / 2, 0], plumMask: 0.1 });
      for (const sz of [-1, 1]) {
        g.box(0.088, 0.006, 0.05, 0.0015, { color: g.tone(ITEM_PAL.terracotta, 0.04), materialType: MAT_EARTH, pos: [DX, DY + 0.048 + 0.0, sz * 0.021], rot: [-sz * 0.4, 0, 0], plumMask: 0.2 });
      }
      // --- the swan-neck stern: the sternpost curls up and over into a goose's head
      const goose: V3[] = [[X(-1) + 0.004, sheer(-1) - 0.03, 0], [X(-1.02), sheer(-1) + 0.0, 0], [X(-1.03), sheer(-1) + 0.034, 0], [X(-1.0), sheer(-1) + 0.062, 0], [X(-0.97), sheer(-1) + 0.074, 0], [X(-0.935), sheer(-1) + 0.066, 0]];
      g.cord(goose, (t) => lerp(0.0078, 0.0052, t), { color: g.tone(PAL.oak, 0.04), topColor: PAL.ashBright, materialType: MAT_ORGANIC, segs: 22, sides: 6, plumMask: 0.2 });
      const gh: V3 = [X(-0.935) + 0.002, sheer(-1) + 0.064, 0];
      g.blob(gh, [0.0125, 0.0095, 0.009], { color: "#d9cdb0", materialType: MAT_ORGANIC, plumMask: 0.15, segs: 8 });
      g.rod([gh[0] + 0.006, gh[1] - 0.001, 0], [gh[0] + 0.024, gh[1] - 0.008, 0], 0.0048, 0.0028, { color: PAL.saffron, materialType: MAT_ORGANIC, sides: 5, plumMask: 0.15 });
      // --- two steering oars slung over the quarters
      for (const sz of [-1, 1]) {
        const top: V3 = [X(-0.72), sheer(-0.72) + 0.03, sz * (zOf(-0.72, 1) + 0.01)];
        const bot: V3 = [X(-1.06), Y0 - 0.0, sz * (zOf(-0.72, 1) + 0.034)];
        g.rod(top, bot, 0.0048, 0.0042, { color: g.tone(PAL.ash, 0.04), materialType: MAT_ORGANIC, sides: 6, plumMask: 0.2 });
        g.box(0.034, 0.056, 0.0075, 0.0025, { color: g.tone(PAL.ashBright, 0.04), materialType: MAT_ORGANIC, pos: [bot[0] - 0.003, bot[1] + 0.006, bot[2]], rot: [0, 0, 0.12], plumMask: 0.2 });
        g.ring([X(-0.72) - 0.002, sheer(-0.72) - 0.002, sz * (zOf(-0.72, 1) + 0.006)], [0, 0, 1], 0.0095, 0.0028, { color: PAL.hempDark, materialType: MAT_HAIR, plumMask: 0.2, sides: 4, segs: 10 });
      }
      // --- mast, yard, sail
      const MX = 0.026;
      const MB = sheer(MX / (L / 2)) - 0.016;
      const MT = MB + 0.34;
      g.rod([MX, MB - 0.04, 0], [MX, MT, 0], 0.0085, 0.0058, { color: g.tone(PAL.ashBright, 0.03), topColor: PAL.ashBright, materialType: MAT_ORGANIC, sides: 8, plumMask: 0.2 });
      g.box(0.032, 0.02, 0.032, 0.004, { color: PAL.oakDark, materialType: MAT_WOOD_Z, pos: [MX, MB + 0.01, 0], plumMask: 0.2 });
      g.blob([MX, MT + 0.004, 0], [0.01, 0.008, 0.01], { color: PAL.oakDark, materialType: MAT_ORGANIC, plumMask: 0.2, segs: 7 });
      const YY = MB + 0.285;
      const YL = 0.17;
      g.rod([MX + 0.002, YY, -YL], [MX + 0.002, YY, YL], 0.0054, 0.0044, { color: g.tone(PAL.ash, 0.04), materialType: MAT_ORGANIC, sides: 6, plumMask: 0.2 });
      g.ring([MX + 0.0, YY, 0], [0, 1, 0], 0.011, 0.003, { color: PAL.hempDark, materialType: MAT_HAIR, plumMask: 0.2, sides: 4, segs: 10 });
      // the sail: panels of linen sewn side to side, belly forward in the wind, the foot hauled up in the brails
      const SB = YY - 0.19;
      const sail = (w: number): number => 0.035 * Math.sin(Math.PI * (1 - w * w) * 0.5) ;
      g.patch(
        14,
        10,
        (a, b, out) => {
          const w = a * 2 - 1;
          const h = 1 - b;
          const bil = 0.036 * Math.pow(Math.max(0, 1 - w * w), 0.8) * Math.sin(Math.PI * clamp(h * 0.95 + 0.05, 0, 1));
          const foot = 0.018 * Math.pow(Math.abs(w), 3);
          out.set(MX + 0.006 + bil, lerp(YY - 0.002, SB + foot, b), w * lerp(YL * 0.98, YL * 0.84, b));
        },
        {
          color: "#e4d8bc",
          materialType: MAT_TEXTILE,
          thickness: 0.0028,
          innerColor: PAL.linenShade,
          flip: true,
          plumMask: 0.2,
          paint: (a, b) => {
            const panel = Math.floor(a * 7);
            const c = col("#e4d8bc").lerp(col("#c9b998"), 0.2 + 0.3 * vnoise(panel * 3.1, b * 3, 5)).multiplyScalar(0.9 + 0.1 * (panel % 2));
            // a darker band where the reef points hang, a stain along the foot
            c.lerp(col(PAL.linenDark), 0.4 * Math.exp(-Math.pow((b - 0.55) / 0.035, 2)));
            c.lerp(col("#8a7a5e"), 0.45 * smoothstep(0.82, 1, b));
            return c;
          },
          crease: (a, b) => -0.3 * Math.pow(Math.abs(Math.sin(a * 7 * Math.PI)), 12) - 0.2 * smoothstep(0.85, 1, b),
        }
      );
      void sail;
      // brails: lines from the yard down the sail's face to the foot, and the sheets to the quarters
      for (const w of [-0.66, -0.22, 0.22, 0.66]) {
        const pts: V3[] = [];
        for (let i = 0; i <= 8; i++) {
          const b = i / 8;
          const h = 1 - b;
          const bil = 0.036 * Math.pow(Math.max(0, 1 - w * w), 0.8) * Math.sin(Math.PI * clamp(h * 0.95 + 0.05, 0, 1));
          pts.push([MX + 0.0105 + bil, lerp(YY - 0.002, SB + 0.018 * Math.pow(Math.abs(w), 3), b), w * lerp(YL * 0.98, YL * 0.84, b)]);
        }
        g.cord(pts, 0.0017, { color: PAL.hempDark, materialType: MAT_HAIR, segs: 14, sides: 4, plumMask: 0.2 });
      }
      for (const sz of [-1, 1]) {
        g.cord([[MX + 0.008, SB + 0.016, sz * YL * 0.82], [MX - 0.02, SB - 0.02, sz * 0.1], [X(-0.55), sheer(-0.55) + 0.014, sz * (zOf(-0.55, 1) - 0.002)]], 0.002, { color: PAL.hempDark, materialType: MAT_HAIR, segs: 14, sides: 4, plumMask: 0.2 });
        g.cord([[MX, YY + 0.004, sz * YL], [MX + 0.02, YY - 0.02, sz * 0.12], [X(0.35), sheer(0.35) + 0.012, sz * (zOf(0.35, 1) - 0.002)]], 0.0018, { color: PAL.hempDark, materialType: MAT_HAIR, segs: 14, sides: 4, plumMask: 0.2 });
      }
      // topsail: a small triangle set above the yard
      g.patch(
        6,
        4,
        (a, b, out) => {
          const w = (a * 2 - 1) * (1 - b);
          out.set(MX + 0.005 + 0.012 * Math.sin(Math.PI * Math.min(1, b + 0.2)) * (1 - w * w * 3), lerp(YY + 0.003, MT - 0.004, b), w * 0.075);
        },
        { color: PAL.linenShade, materialType: MAT_TEXTILE, thickness: 0.0022, innerColor: PAL.linenDark, flip: true, plumMask: 0.2 }
      );
      // the artemon: a bowsprit raking forward with a little sail under it
      const BS0: V3 = [X(0.84), sheer(0.84) - 0.012, 0];
      const BS1: V3 = [X(1.0) + 0.074, sheer(1) + 0.054, 0];
      g.rod(BS0, BS1, 0.0058, 0.0042, { color: g.tone(PAL.ash, 0.04), materialType: MAT_ORGANIC, sides: 6, plumMask: 0.2 });
      g.patch(
        6,
        5,
        (a, b, out) => {
          const t = a;
          const px = lerp(BS0[0] + 0.012, BS1[0] - 0.006, t);
          const py = lerp(BS0[1] + 0.022, BS1[1] - 0.004, t) - b * 0.056 * (1 - t * 0.45);
          out.set(px, py, 0.004 * Math.sin(Math.PI * b) + 0.0);
        },
        { color: PAL.linen, materialType: MAT_TEXTILE, thickness: 0.0022, innerColor: PAL.linenShade, flip: false, plumMask: 0.2 }
      );
      g.cord([[X(0.99), sheer(1) + 0.004, 0], [MX + 0.06, MB + 0.12, 0], [MX, MT - 0.02, 0]], 0.0018, { color: PAL.hempDark, materialType: MAT_HAIR, segs: 16, sides: 4, plumMask: 0.2 });
      // --- the cradle: a base board, two shaped blocks under the keel
      g.box(0.34, 0.012, 0.14, 0.004, { color: g.tone(PAL.oakDark, 0.04), materialType: MAT_WOOD_Z, pos: [0.0, 0.006, 0], plumMask: 0.2 });
      for (const x of [-0.1, 0.1]) {
        g.box(0.036, Y0 - 0.012 + 0.004, 0.11, 0.004, { color: g.tone(PAL.oak, 0.05), materialType: MAT_WOOD_Z, pos: [x, 0.012 + (Y0 - 0.012) / 2, 0], plumMask: 0.2 });
        for (const sz of [-1, 1]) g.rivet([x, 0.052, sz * 0.056], [0, 0, sz], 0.0045, { color: PAL.iron, materialType: MAT_METAL, plumMask: 0.1 });
      }
      // --- the bill of lading: a papyrus rolled at one end, a sheet of ruled lines, the seal on a cord
      const PZ = 0.19;
      g.patch(
        6,
        4,
        (a, b, out) => {
          out.set(lerp(-0.07, 0.07, a) + 0.14, 0.0018 + 0.006 * Math.pow(1 - b, 2.5) * 0.0 + 0.0, lerp(PZ - 0.05, PZ + 0.05, b));
        },
        { color: ITEM_PAL.papyrus, materialType: MAT_TEXTILE, thickness: 0.0025, innerColor: ITEM_PAL.papyrusDark, flip: true, plumMask: 0.2, paint: (a, b) => col(ITEM_PAL.papyrus).lerp(col(ITEM_PAL.papyrusDark), 0.4 * vnoise(a * 9, b * 6, 5) + 0.3 * (1 - b)) }
      );
      for (let k = 0; k < 5; k++) g.slab(0.1 - (k === 4 ? 0.04 : 0) - (k % 2) * 0.012, 0.0014, 0.0034, { color: ITEM_PAL.ink, materialType: MAT_TEXTILE, pos: [0.14 - 0.004, 0.0034, PZ - 0.032 + k * 0.016], plumMask: 0.1 });
      turned(g, [[0, -0.06], [0.014, -0.058], [0.0185, -0.05], [0.0195, 0.05], [0.0145, 0.058], [0, 0.06]], { color: ITEM_PAL.papyrus, materialType: MAT_TEXTILE, segs: 14, rows: 10, wobble: 0.02, pos: [0.14, 0.0195, PZ - 0.052], rot: LAID_X, plumMask: 0.2, paint: (_v, th) => col(ITEM_PAL.papyrus).lerp(col(ITEM_PAL.papyrusDark), 0.4 + 0.3 * ringNoise(th, 2, 1, 4)) });
      g.cord([[0.2, 0.02, PZ - 0.052], [0.215, 0.006, PZ - 0.03], [0.205, 0.005, PZ - 0.012]], 0.0022, { color: "#7b3a2c", materialType: MAT_HAIR, segs: 10, sides: 4, plumMask: 0.2 });
      g.lathe([[0.0, 0.0], [0.0125, 0.0], [0.0135, 0.0035], [0.0105, 0.0058], [0.0, 0.006]], 12, { color: "#8a2f2a", topColor: "#a04a3a", materialType: MAT_EARTH, pos: [0.205, 0.0018, PZ - 0.01], plumMask: 0.15, bevelBoost: 1.5 });
      g.ring([0.205, 0.0075, PZ - 0.01], [0, 1, 0], 0.0065, 0.0013, { color: "#6e231f", materialType: MAT_EARTH, plumMask: 0.1, sides: 4, segs: 10 });
    },
  },

  // An honorary monument of the Forum in the palm of the hand: an emperor in cuirass and cloak on a
  // walking horse, its near foreleg raised high, his right arm out and up in the gesture of address. The
  // bronze has gone dark with age, green in its hollows, rubbed bright on its crowns where hands touch it;
  // it stands on a stepped marble base cut with S·P·Q·R, its hooves leaded into the top.
  equestrian_bronze_mini: {
    view: { yaw: 0.34, pitch: 0.2 },
    build: (g) => {
      // (the studio's key light lifts bronze toward ochre: these are judged on the sheet, not the hex)
      const DARK = col("#2a2420");
      const MID = col("#3b322b");
      const GILT = col("#9a8253");
      const VERD = col("#57705f");
      const bronze = (high = 1, green = 1) => (_t: number, _phi: number, p: THREE.Vector3, up: number): THREE.Color => {
        const c = MID.clone().lerp(DARK, clamp(0.35 + 0.5 * vnoise(p.x * 40, p.y * 40 + p.z * 30, 3) - 0.25 * up, 0, 1));
        // traces of the gilding left on the crowns of the forms, rubbed through by hands and weather
        const crown = Math.pow(clamp(up, 0, 1), 2.2);
        c.lerp(GILT, high * crown * smoothstep(0.32, 0.55, vnoise(p.x * 44 + p.z * 20, p.y * 44, 5)) * 0.9);
        // green crust where the rain sits and runs: small islands, densest under the forms, darker at the rim
        const n = vnoise(p.x * 46 + p.z * 20, p.y * 52 - p.z * 25, 8) * 0.75 + vnoise(p.x * 110, p.y * 110 + p.z * 70, 1) * 0.25;
        const edge = 0.8 - 0.2 * clamp(-up, 0, 1) * green + 0.06 * crown;
        c.lerp(DARK, 0.55 * smoothstep(edge - 0.05, edge - 0.01, n));
        return c.lerp(VERD, smoothstep(edge - 0.01, edge + 0.012, n) * 0.8 * Math.min(1, green));
      };
      const crowns = (_t: number, _phi: number, up: number): number => 0.08 + 0.55 * Math.pow(clamp(up, 0, 1), 3);
      const cast = (hex = "#3b322b"): PartColorSpec => ({ color: g.tone(hex, 0.03), topColor: "#6a5a44", bottomColor: "#2a2420", materialType: MAT_BRONZE, plumMask: 0.12, bevelBoost: 1.1 });

      // --- the base: a plinth, a step, the die with its moulded foot and cornice
      const HW = 0.14;
      const HD = 0.062;
      const PY = 0.09;
      const marble = (p: THREE.Vector3): THREE.Color => {
        const c = col("#cdc3b2").lerp(col("#a8a091"), 0.5 * smoothstep(0.55, 0.72, vnoise(p.x * 9 + p.y * 7, p.z * 11 + p.y * 9, 6)) + 0.18 * vnoise(p.x * 30, p.y * 30 + p.z * 12, 3));
        // a vein across the die, and the grime of the street in the step
        c.lerp(col("#9d9486"), 0.6 * smoothstep(0.012, 0.0, Math.abs(p.y - 0.05 - 0.25 * p.x + 0.02 * Math.sin(p.x * 40))) * smoothstep(0.042, 0.046, p.y) * (1 - smoothstep(0.074, 0.078, p.y)));
        return c.lerp(col("#7f7466"), (1 - smoothstep(0.0, 0.02, p.y)) * 0.35 * (0.5 + 0.5 * vnoise(p.x * 40, p.z * 40, 8)));
      };
      moulded(
        g,
        [
          [0.032, 0],
          [0.032, 0.015],
          [0.028, 0.018],
          [0.017, 0.018],
          [0.017, 0.029],
          [0.012, 0.032],
          [0.007, 0.034],
          [0.004, 0.038],
          [0.0, 0.041],
          [0.0, 0.074],
          [0.004, 0.077],
          [0.006, 0.081],
          [0.013, 0.084],
          [0.013, PY],
          [-HD, PY],
        ],
        HW,
        HD,
        { color: "#d9d0c0", materialType: MAT_EARTH, plumMask: 0.2, per: 2, sideSegs: 6, corner: 0.004, paint: (p) => marble(p) }
      );
      // S·P·Q·R cut in the die's face and filled dark
      const LH = 0.023;
      const LW = 0.017;
      const FZ = HD + 0.0012;
      const letter = (ch: string, x0: number, y0: number): void => {
        for (const stroke of GLYPHS[ch]) {
          const pts: V3[] = stroke.map(([x, y]) => [x0 + x * LW, y0 + y * LH, FZ]);
          g.cord(pts, 0.0019, { color: "#4f453c", materialType: MAT_EARTH, segs: Math.max(4, pts.length * 2), sides: 3, plumMask: 0.1, creaseSunMask: -0.4 });
        }
      };
      const word = ["S", "P", "Q", "R"];
      const step = LW + 0.013;
      const x0 = -((word.length - 1) * step + LW) / 2;
      const ly = 0.0465;
      word.forEach((ch, i) => {
        letter(ch, x0 + i * step, ly);
        // the stops between: little triangles, as the stonecutters cut them
        if (i < word.length - 1) g.blob([x0 + i * step + LW + 0.0065, ly + LH * 0.48, FZ], [0.0026, 0.0026, 0.0015], { color: "#4f453c", materialType: MAT_EARTH, plumMask: 0.1, segs: 4 });
      });

      // --- the horse: walking toward +X, its near side (+Z) to the viewer
      const H = (x: number, y: number, z: number): V3 => [x, PY + y, z];
      // the barrel from rump to chest: [x, top, bottom, half width]
      const BODY = [
        [-0.148, 0.163, 0.138, 0.016],
        [-0.135, 0.182, 0.118, 0.036],
        [-0.108, 0.196, 0.104, 0.045],
        [-0.076, 0.197, 0.106, 0.045],
        [-0.04, 0.19, 0.101, 0.046],
        [0.0, 0.186, 0.098, 0.047],
        [0.04, 0.19, 0.097, 0.045],
        [0.075, 0.199, 0.1, 0.04],
        [0.105, 0.198, 0.11, 0.036],
        [0.13, 0.188, 0.13, 0.029],
        [0.146, 0.172, 0.15, 0.014],
      ] as const;
      const BX0 = -0.15;
      const BX1 = 0.148;
      const cap = (t: number, a: number, b: number): number => (t < a ? Math.sqrt(Math.max(0, 1 - Math.pow(1 - t / a, 2))) : t > 1 - b ? Math.sqrt(Math.max(0, 1 - Math.pow(1 - (1 - t) / b, 2))) : 1);
      const bodyAt = (x: number): { top: number; bot: number; w: number } => ({ top: tableAt(BODY, x, 1), bot: tableAt(BODY, x, 2), w: tableAt(BODY, x, 3) });
      const spineB: V3[] = [];
      for (let i = 0; i <= 12; i++) {
        const x = lerp(BX0, BX1, i / 12);
        const b = bodyAt(x);
        spineB.push(H(x, (b.top + b.bot) / 2, 0));
      }
      loft(
        g,
        spineB,
        (t, phi) => {
          const x = lerp(BX0, BX1, t);
          const b = bodyAt(x);
          const k = cap(t, 0.07, 0.05);
          const half = (b.top - b.bot) / 2;
          // the modelling a sculptor gives it: round haunches, the shoulder blade standing out from the
          // withers to the point of the shoulder, the croup grooved along the spine, the flank drawn in
          const side = Math.abs(Math.cos(phi));
          const hy = Math.sin(phi);
          const g2 = (q: number, w: number): number => Math.exp(-q * q / (w * w));
          const blade = g2(x - 0.09 + 0.03 * hy, 0.016) * smoothstep(-0.6, 0.2, hy) * side;
          const swell = 1 + 0.13 * g2(x + 0.092, 0.036) * side * (0.6 + 0.4 * hy) + 0.07 * blade + 0.05 * g2(x - 0.1, 0.03) * side;
          const flank = 1 - 0.05 * g2(x + 0.04, 0.025) * side * smoothstep(-0.2, 0.4, -hy);
          const groove = 1 - 0.1 * g2(phi - Math.PI / 2, 0.16) * smoothstep(-0.02, -0.075, x) * (1 - smoothstep(-0.13, -0.15, x));
          const [za, ya] = bodySection(phi, b.w * k * swell * flank, half * k, half * k, hy > 0 ? 2.7 : 2.2);
          return [za, ya * groove];
        },
        { ...cast(), nu: 20, nv: 30, paint: bronze(1, 1), bevel: crowns }
      );
      // the neck, arched, deep at its root, the crest on its upper side
      loft(
        g,
        [H(0.088, 0.168, 0), H(0.116, 0.213, 0), H(0.139, 0.252, 0), H(0.153, 0.28, 0), H(0.162, 0.3, 0)],
        (t, phi) => {
          const a = lerp(0.034, 0.019, smoothstep(0, 1, t));
          const up = lerp(0.042, 0.022, t) + 0.011 * Math.sin(Math.PI * Math.min(1, t * 1.15));
          const down = lerp(0.05, 0.021, Math.pow(t, 0.7));
          return bodySection(phi, a, up, down, 2.3);
        },
        { ...cast(), nu: 16, nv: 14, paint: bronze(1, 1), bevel: crowns }
      );
      // the head, carried low on the arched neck: flat brow, deep jowl, the muzzle drawn in
      loft(
        g,
        [H(0.148, 0.312, 0), H(0.17, 0.304, 0), H(0.195, 0.279, 0), H(0.218, 0.25, 0), H(0.235, 0.229, 0), H(0.242, 0.218, 0)],
        (t, phi) => {
          const k = cap(t, 0.12, 0.1);
          const a = (lerp(0.019, 0.0135, t) + 0.005 * Math.exp(-Math.pow((t - 0.3) / 0.12, 2))) * k;
          const up = lerp(0.019, 0.0135, t) * k;
          const down = (lerp(0.022, 0.016, t) + 0.014 * Math.exp(-Math.pow((t - 0.28) / 0.16, 2))) * k;
          return bodySection(phi, a, up, down, 2.5);
        },
        { ...cast(), nu: 14, nv: 14, paint: bronze(1, 0.6), bevel: crowns }
      );
      for (const s of [-1, 1] as const) {
        // ears pricked forward, eyes under a brow, a nostril
        leaf(g, H(0.16, 0.324, s * 0.012), [0.3, 1, s * 0.3], [1, 0.1, 0], 0.024, 0.011, "#3b322b", { tip: "#6a5a44", curl: -0.12, mat: MAT_BRONZE, thick: 0.003 });
        g.blob(H(0.185, 0.295, s * 0.0228), [0.0052, 0.0045, 0.0035], { color: "#231d19", materialType: MAT_BRONZE, plumMask: 0.1, segs: 6 });
        g.blob(H(0.182, 0.3005, s * 0.021), [0.008, 0.0028, 0.005], { ...cast("#4a3e33"), segs: 6 });
        g.blob(H(0.24, 0.229, s * 0.0095), [0.0038, 0.0045, 0.003], { color: "#231d19", materialType: MAT_BRONZE, plumMask: 0.1, segs: 5 });
      }
      // the mouth, cut in
      g.cord([H(0.239, 0.219, 0.009), H(0.229, 0.217, 0.0125), H(0.218, 0.222, 0.0135)], 0.0014, { color: "#231d19", materialType: MAT_BRONZE, segs: 6, sides: 4, plumMask: 0.1 });
      // the mane: a cut crest with heavy locks falling to the near side, and a forelock between the ears
      for (let k = 0; k < 8; k++) {
        const t = k / 7;
        const x = lerp(0.092, 0.162, t);
        const y = lerp(0.218, 0.322, Math.pow(t, 0.9));
        leaf(g, H(x - 0.004, y, 0.006), [-0.35, -0.75, 0.62], [0.55, 0.3, 0.75], 0.042 - 0.012 * t, 0.017, k % 2 ? "#3b322b" : "#453a30", { tip: "#2a2420", curl: 0.28, mat: MAT_BRONZE, thick: 0.004 });
      }
      g.cord([H(0.088, 0.21, 0), H(0.118, 0.258, 0), H(0.145, 0.296, 0), H(0.162, 0.322, 0)], 0.006, { ...cast("#453a30"), segs: 14, sides: 6 });
      leaf(g, H(0.164, 0.324, 0.0), [0.75, -0.35, 0], [0.5, 1, 0], 0.026, 0.013, "#453a30", { tip: "#2a2420", curl: 0.2, mat: MAT_BRONZE, thick: 0.004 });
      // the tail: set high, arched out from the croup, falling in heavy grooved locks
      limb(
        g,
        [
          [...H(-0.138, 0.18, 0), 0.011],
          [...H(-0.16, 0.172, 0.002), 0.0145],
          [...H(-0.18, 0.14, 0.004), 0.016],
          [...H(-0.187, 0.1, 0.006), 0.0135],
          [...H(-0.181, 0.062, 0.006), 0.009],
          [...H(-0.172, 0.044, 0.004), 0.003],
        ],
        { ...cast(), per: 4, sides: 9, squash: [0.75, 1.1], paint: bronze(1, 1), bump: (t, phi) => 0.16 * Math.cos(phi * 5 + t * 3) * smoothstep(0.05, 0.3, t) }
      );
      // legs: [x, y, z, r] from inside the body to the hoof
      const leg = (pts: readonly (readonly [number, number, number, number])[]): void =>
        limb(g, pts.map(([x, y, z, r]) => [x, PY + y, z, r] as const), { ...cast(), per: 4, sides: 8, paint: bronze(0.8, 1.2), squash: [0.82, 1] });
      // far fore, planted
      leg([[0.088, 0.165, -0.017, 0.022], [0.098, 0.115, -0.026, 0.0175], [0.1, 0.068, -0.027, 0.012], [0.101, 0.035, -0.027, 0.009], [0.103, 0.018, -0.027, 0.0102], [0.108, 0.008, -0.027, 0.0094]]);
      // near fore, raised high at the knee, the hoof tucked back
      leg([[0.088, 0.165, 0.017, 0.022], [0.103, 0.12, 0.027, 0.0175], [0.142, 0.118, 0.03, 0.012], [0.15, 0.084, 0.03, 0.0092], [0.147, 0.066, 0.03, 0.0102], [0.138, 0.054, 0.03, 0.0094]]);
      // far hind, planted under the croup, the hock behind
      leg([[-0.092, 0.165, -0.017, 0.025], [-0.074, 0.112, -0.027, 0.021], [-0.105, 0.064, -0.028, 0.0128], [-0.1, 0.032, -0.028, 0.009], [-0.098, 0.018, -0.028, 0.0102], [-0.095, 0.008, -0.028, 0.0094]]);
      // near hind, stepping forward
      leg([[-0.092, 0.165, 0.017, 0.025], [-0.068, 0.112, 0.027, 0.021], [-0.088, 0.064, 0.028, 0.0128], [-0.074, 0.032, 0.028, 0.009], [-0.07, 0.018, 0.028, 0.0102], [-0.066, 0.008, 0.028, 0.0094]]);
      // hooves, and the lead each standing one is set in
      for (const [x, y, z, tilt] of [
        [0.11, 0, -0.027, 0],
        [-0.093, 0, -0.028, 0],
        [-0.064, 0, 0.028, 0],
        [0.133, 0.044, 0.03, 1],
      ] as const) {
        g.lathe(
          [
            [0.0105, 0],
            [0.0108, 0.003],
            [0.0088, 0.011],
            [0.0072, 0.0125],
            [0, 0.0125],
          ],
          9,
          { color: "#2e2722", topColor: "#3b322b", materialType: MAT_BRONZE, pos: [x, PY + y, z], rot: [0, 0, tilt * 1.9], plumMask: 0.1, bevelBoost: 1.2 }
        );
        if (!tilt) g.lathe([[0.0135, 0], [0.0135, 0.0012], [0.011, 0.0018], [0, 0.0018]], 10, { color: PAL.lead, topColor: toneHex(PAL.lead, 0.06), materialType: MAT_METAL, pos: [x, PY, z], plumMask: 0.1 });
      }
      // harness: a saddle cloth with a fringed edge, a breast strap hung with discs, the bridle and reins
      const SAD = (a: number, v: number, off: number): V3 => {
        const x = lerp(-0.035, 0.045, v);
        const b = bodyAt(x);
        const half = (b.top - b.bot) / 2;
        const phi = Math.PI / 2 + a;
        const [sa, sb] = bodySection(phi, b.w, half, half, Math.sin(phi) > 0 ? 2.7 : 2.2);
        const n = Math.hypot(sa / b.w, sb / half) || 1;
        return [x, PY + (b.top + b.bot) / 2 + sb + (off * sb) / half / n, sa + (off * sa) / b.w / n];
      };
      g.patch(
        14,
        8,
        (u, v, out) => {
          const p = SAD(lerp(-1.45, 1.45, u), v, 0.003 + 0.0015 * Math.sin(v * 9));
          out.set(p[0], p[1], p[2]);
        },
        { color: "#453a30", materialType: MAT_BRONZE, thickness: 0.003, flip: true, innerColor: "#2a2420", plumMask: 0.12, paint: (u, v, p) => bronze(0.9, 0.8)(v, u, p, Math.cos((u - 0.5) * 2.9)).lerp(GILT, 0.35 * smoothstep(0.42, 0.5, Math.abs(u - 0.5))) }
      );
      for (const s of [-1, 1] as const) {
        const edge: V3[] = [];
        for (let i = 0; i <= 8; i++) edge.push(SAD(s * 1.45, i / 8, 0.0045));
        g.cord(edge, 0.0024, { ...cast("#54473a"), segs: 16, sides: 5 });
      }
      const breast: V3[] = [];
      for (let i = 0; i <= 8; i++) {
        const a = lerp(-1.15, 1.15, i / 8);
        breast.push(H(0.118 + 0.022 * Math.cos(a), 0.142 - 0.012 * Math.cos(a), 0.04 * Math.sin(a)));
      }
      g.cord(breast, 0.003, { ...cast("#312a24"), segs: 18, sides: 5 });
      for (const a of [-0.55, 0, 0.55]) g.lathe([[0.0075, 0], [0.007, 0.0016], [0.004, 0.003], [0, 0.0034]], 9, { color: "#8a7350", topColor: "#9a8253", materialType: MAT_BRONZE, pos: H(0.14 + 0.002 * Math.cos(a), 0.13, 0.036 * Math.sin(a)), rot: [Math.PI / 2 - 0.1, 0, -Math.PI / 2 + a * 0.9], plumMask: 0.1, bevelBoost: 1.3 });
      for (const s of [-1, 1] as const) {
        g.cord([H(0.166, 0.318, s * 0.014), H(0.19, 0.272, s * 0.019), H(0.222, 0.238, s * 0.0145)], 0.0018, { ...cast("#312a24"), segs: 8, sides: 4 });
        g.ring(H(0.226, 0.232, s * 0.014), [0, 0, 1], 0.004, 0.0012, { color: "#8a7350", materialType: MAT_BRONZE, plumMask: 0.1, sides: 4, segs: 8 });
      }
      g.cord([H(0.222, 0.242, -0.016), H(0.226, 0.25, 0), H(0.222, 0.242, 0.016)], 0.0018, { ...cast("#312a24"), segs: 8, sides: 4 });
      // the reins, from the bit to the rider's left hand
      g.cord([H(0.226, 0.232, -0.014), H(0.17, 0.214, -0.03), H(0.11, 0.224, -0.03), H(0.06, 0.226, -0.024)], 0.0016, { ...cast("#312a24"), segs: 14, sides: 4 });
      g.cord([H(0.226, 0.232, 0.014), H(0.17, 0.214, 0.03), H(0.11, 0.224, 0.02), H(0.06, 0.226, -0.016)], 0.0016, { ...cast("#312a24"), segs: 14, sides: 4 });

      // --- the rider: seated just behind the withers, in cuirass and cloak
      const rider = bronze(1, 0.5);
      // torso, upright, the chest out
      loft(
        g,
        [H(0.004, 0.2, 0), H(0.002, 0.235, 0), H(-0.002, 0.268, 0), H(-0.003, 0.283, 0)],
        (t, phi) => {
          const k = cap(t, 0.02, 0.12);
          const a = lerp(0.026, 0.034, smoothstep(0.2, 0.85, t)) * k;
          const back = lerp(0.017, 0.016, t) * k;
          const front = (lerp(0.019, 0.022, smoothstep(0.3, 0.8, t)) - 0.003 * Math.exp(-Math.pow((t - 0.25) / 0.1, 2))) * k;
          return bodySection(phi, a, back, front, 2.4);
        },
        { ...cast(), side: [0, 0, 1], nu: 16, nv: 12, paint: rider, bevel: crowns }
      );
      // the skirt of leather straps below the cuirass, spread over the thighs
      for (let k = 0; k < 9; k++) {
        const a = lerp(-1.7, 1.7, k / 8);
        const r0 = 0.024;
        g.blade({
          ...cast("#312a24"),
          segs: 3,
          section: "flat",
          frame: (t) => ({ c: H(0.004 + Math.cos(a) * (r0 + t * 0.012), 0.207 - t * 0.016, Math.sin(a) * (r0 + 0.006 + t * 0.016)), w: [-Math.sin(a), 0, Math.cos(a)], th: [Math.cos(a), 0.3, Math.sin(a)] }),
          halfWidth: () => 0.0055,
          halfThick: () => 0.0012,
          plumMask: 0.12,
          edgeBevel: 0.5,
        });
      }
      g.ring(H(0.003, 0.21, 0), [0, 1, 0], 0.025, 0.0032, { ...cast("#54473a"), sides: 5, segs: 16 });
      // head: hair and beard in curls, a laurel wreath, the face turned a little toward the viewer
      g.blob(H(0.0, 0.289, 0), [0.0075, 0.009, 0.0075], { ...cast(), segs: 7 });
      g.blob(H(0.003, 0.304, 0.002), [0.0155, 0.0175, 0.0145], { ...cast("#453a30"), segs: 10 });
      g.blob(H(-0.002, 0.309, 0.001), [0.0155, 0.0145, 0.0148], { ...cast("#312a24"), segs: 9 });
      g.blob(H(0.012, 0.295, 0.003), [0.0072, 0.0075, 0.0105], { ...cast("#312a24"), segs: 7 });
      g.blob(H(0.018, 0.304, 0.004), [0.0035, 0.0045, 0.0028], { ...cast("#54473a"), segs: 5 });
      for (let k = 0; k < 7; k++) {
        const a = Math.PI * 0.42 + (k / 6) * Math.PI * 1.16;
        leaf(g, H(-0.001 + Math.cos(a) * 0.0146, 0.313, 0.001 + Math.sin(a) * 0.0143), [Math.cos(a + Math.PI / 2), 0.12, Math.sin(a + Math.PI / 2)], [Math.cos(a), 0.5, Math.sin(a)], 0.009, 0.0045, "#6a5940", { tip: "#7f6b4b", curl: 0.1, mat: MAT_BRONZE, thick: 0.0012 });
      }
      // shoulders and arms: the right raised forward and up, the hand open; the left low at the reins
      for (const s of [-1, 1] as const) g.blob(H(-0.001, 0.272, s * 0.029), [0.012, 0.011, 0.011], { ...cast(), segs: 8 });
      limb(g, [[...H(0.0, 0.272, 0.03), 0.0108], [...H(0.028, 0.29, 0.046), 0.0098], [...H(0.054, 0.312, 0.054), 0.0082], [...H(0.072, 0.33, 0.056), 0.007]], { ...cast(), per: 5, sides: 8, paint: rider });
      g.blob(H(0.079, 0.337, 0.057), [0.0095, 0.0105, 0.0042], { ...cast("#54473a"), segs: 7, rot: [0.2, -0.5, 0.6] });
      for (let k = 0; k < 4; k++) g.rod(H(0.081, 0.341 + k * 0.0012, 0.054 + k * 0.0026), H(0.088 + 0.001 * k, 0.352 - k * 0.0008, 0.053 + k * 0.0045), 0.0019, 0.0014, { ...cast("#54473a"), sides: 4 });
      g.rod(H(0.078, 0.335, 0.052), H(0.085, 0.338, 0.046), 0.0022, 0.0016, { ...cast("#54473a"), sides: 4 });
      limb(g, [[...H(-0.002, 0.272, -0.03), 0.0095], [...H(0.014, 0.245, -0.04), 0.0085], [...H(0.04, 0.232, -0.034), 0.0075], [...H(0.056, 0.228, -0.022), 0.0065]], { ...cast(), per: 5, sides: 8, paint: rider });
      g.blob(H(0.06, 0.227, -0.02), [0.008, 0.0075, 0.008], { ...cast("#54473a"), segs: 7 });
      // legs astride the barrel, hanging down its sides, the feet a little forward
      for (const s of [-1, 1] as const) {
        limb(g, [[...H(-0.004, 0.208, s * 0.024), 0.0135], [...H(0.03, 0.19, s * 0.052), 0.0118], [...H(0.044, 0.165, s * 0.056), 0.0105], [...H(0.04, 0.128, s * 0.054), 0.0085], [...H(0.042, 0.112, s * 0.052), 0.0075]], { ...cast(), per: 5, sides: 8, paint: rider });
        g.blob(H(0.05, 0.106, s * 0.052), [0.0135, 0.0075, 0.008], { ...cast("#312a24"), segs: 7, rot: [0, 0, -0.4] });
      }
      // the paludamentum: hung from both shoulders, falling down his back and spread over the croup in
      // heavy folds, laid on the horse's skin wherever it would sink into it
      const onBack = (out: THREE.Vector3): void => {
        if (out.x < BX0 + 0.012 || out.x > 0.03) return;
        const b = bodyAt(out.x);
        const hh = (b.top - b.bot) / 2;
        const dy = out.y - PY - (b.top + b.bot) / 2;
        if (dy < -0.3 * hh) return;
        const e = 2.7;
        const k = Math.pow(Math.abs(out.z) / (b.w * 1.05), e) + Math.pow(Math.max(0, dy) / hh, e);
        if (k >= 1) return;
        const f = Math.pow(Math.max(k, 1e-4), -1 / e);
        out.z *= f;
        out.y = PY + (b.top + b.bot) / 2 + Math.max(0, dy) * f + 0.0025;
      };
      const fold = (a: number): number => Math.sin(a * Math.PI * 1.6 + 0.4);
      g.patch(
        12,
        12,
        (u, v, out) => {
          const a = u * 2 - 1;
          // down his back to the saddle, then laid back along the croup, spreading and slipping down its sides
          const hang = smoothstep(0, 0.42, v);
          const lie = smoothstep(0.38, 1, v);
          // wrapped forward round the shoulders at the top, hanging in deep folds down the back
          const wrap = (1 - hang) * 0.018 * a * a;
          // the free edges fall in a ripple of folds rather than a straight line
          const edge = Math.pow(Math.abs(a), 3) * hang * (1 - lie);
          const x = -0.022 + wrap + 0.004 * a * a - 0.006 * hang - 0.072 * lie - 0.008 * Math.abs(fold(a)) * hang * (1 - lie) + 0.007 * Math.sin(v * 15) * edge;
          const top = bodyAt(x).top + 0.003;
          const z = a * lerp(0.035, 0.06, smoothstep(0, 1, v)) * (1 - 0.12 * (1 - hang) * a * a) * (1 - 0.1 * edge * (0.5 + 0.5 * Math.cos(v * 15)));
          const y = lerp(lerp(0.279 - 0.004 * a * a, top + 0.01, hang), top - 0.06 * a * a, lie) + 0.005 * fold(a) * lie;
          out.set(x, PY + y, z);
          onBack(out);
        },
        {
          ...cast(),
          thickness: 0.003,
          flip: true,
          innerColor: "#2a2420",
          plumMask: 0.12,
          paint: (u, v, p) => rider(v, u, p, 0.7 * smoothstep(0.45, 0.85, v) * (1 - Math.pow(u * 2 - 1, 2)) + 0.25 * fold(u * 2 - 1)),
          crease: (u) => -0.3 * Math.pow(Math.max(0, -fold(u * 2 - 1)), 4),
          bevel: (u) => 0.1 + 0.5 * Math.pow(Math.max(0, fold(u * 2 - 1)), 6),
        }
      );
      g.lathe([[0.0062, 0], [0.0058, 0.0018], [0.003, 0.0032], [0, 0.0036]], 9, { color: "#8a7350", topColor: "#9a8253", materialType: MAT_BRONZE, pos: H(0.006, 0.276, 0.03), rot: [Math.PI / 2, 0, 0], plumMask: 0.1, bevelBoost: 1.3 });
    },
  },
  // --- MORE ITEMS ---
};
