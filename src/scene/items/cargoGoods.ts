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
const VERDIGRIS = "#7e9a88";
const OLIVE_TOP = "#737d5c";
const OLIVE_TOP_DARK = "#5b664b";
const OLIVE_UNDER = "#b9bea8";
const BARK = "#74695b";
const BARK_DARK = "#4b4239";
const LICHEN = "#a9a67a";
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

/** Euler XYZ of: roll about the part's own Z, then pitch about its X, then yaw about the vertical. */
function yawPitchRoll(yaw: number, pitch: number, roll: number): V3 {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll, "YXZ"));
  const e = new THREE.Euler().setFromQuaternion(q, "XYZ");
  return [e.x, e.y, e.z];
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
    g.cord(pts, rr, { color: c, topColor: toneHex(c, 0.05), bottomColor: toneHex(c, -0.07), materialType: MAT_HAIR, segs: n * 2, sides: o.sides ?? 4, plumMask: 0.25 });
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
    nu: 12,
    nv: 9,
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
      g.cord(loop(0.082, 0.007, 20, { cx: AX, cz: AZ }), twist(0.0085, 16), { color: PAL.hempDark, materialType: MAT_HAIR, segs: 60, sides: 5, plumMask: 0.25 });
      g.cord(loop(0.117, 0.216, 24, { cx: AX, cz: AZ }), twist(0.0098, 22, 0.24), { color: g.tone(PAL.hemp, 0.03), topColor: ITEM_PAL.wheat, materialType: MAT_HAIR, segs: 88, sides: 6, plumMask: 0.25 });
      // the hoop: three withies twisted together, bound to the rim at each end
      const hoop: V3[] = [];
      for (let i = 0; i <= 12; i++) {
        const a = lerp(-Math.PI / 2, Math.PI / 2, i / 12);
        hoop.push([AX + Math.sin(a) * 0.118 * 0.94, 0.212 + Math.cos(a) * 0.16, AZ + Math.sin(a) * 0.118 * 0.34]);
      }
      g.cord(hoop, twist(0.0078, 26, 0.22), { color: PAL.hempDark, topColor: PAL.hemp, materialType: MAT_HAIR, segs: 70, sides: 6, plumMask: 0.25 });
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
      g.cord(loop(0.134, 0.08, 26, { cx: BX, cz: BZ, oval: OV }), twist(0.0105, 30, 0.26), { color: g.tone(PAL.oak, 0.03), topColor: "#8a6a44", materialType: MAT_HAIR, segs: 96, sides: 6, plumMask: 0.25 });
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

  // --- MORE ITEMS ---
};
