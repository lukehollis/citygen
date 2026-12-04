// Inventory items: the raw half of the catalog's "cargo" category, each as it travels or lies stacked on
// a quay (building stone, a carved capital, roof tile, timber, nails, charcoal, grain, wool, hides, rope,
// a key). See ./itemKit for the conventions and
// .agents/skills/tiny-glade-wearable-gear/references/item_modelling_guide.md for the bar.
import * as THREE from "three";
import type { PartColorSpec } from "../romanCharacterRig";
import {
  aimY,
  aimZ,
  clamp,
  col,
  ITEM_PAL,
  LAID_X,
  lerp,
  MAT_BRONZE,
  MAT_EARTH,
  MAT_HAIR,
  MAT_LEATHER,
  MAT_METAL,
  MAT_ORGANIC,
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
const LUNA = "#d9d8d1"; // Luna marble from the quarry: a cool white, never pure
const LUNA_SHADE = "#bcbfbc";
const LUNA_VEIN = "#8c959b";
const LUNA_FRESH = "#ebe9e2"; // a fresh break
const QUARRY_EARTH = "#a8946c";
const RUST = "#8a6244";
const SAPWOOD = "#c5a878";
const WEATHERED = "#8f8371"; // oak gone silver where the sun and rain reach it
const FLEECE = "#e4d9be";
const FLEECE_SHADE = "#c4b592";
const LANOLIN = "#cdb886";
const SUEDE = "#cfae84"; // the flesh side of a tanned hide
const SUEDE_DARK = "#a98860";
const COAL = "#2b2a2b";
const COAL_BLOOM = "#565960";
const COAL_ASH = "#8d8c88";

type XY = readonly [number, number];

// --- helpers ------------------------------------------------------------------------------------------

const even = (n: number): number[] => Array.from({ length: n }, (_, i) => i / n);
const angDiff = (a: number, b: number): number => Math.atan2(Math.sin(a - b), Math.cos(a - b));

/** Value noise that runs unbroken through space, so veins and stains pass from one face of a block to the next. */
function noise3(x: number, y: number, z: number, seed = 0): number {
  return (vnoise(x + z * 0.71, y - z * 0.53, seed) + vnoise(y + x * 0.37 + 11.3, z + x * 0.61 - 4.1, seed + 7) + vnoise(z + y * 0.29 + 3.7, x - y * 0.47 + 8.2, seed + 13)) / 3;
}

/**
 * Flat-faced work (a struck nail head, a wedge, a shard): every face its own plane and its own tone.
 * `faces` index into `verts`, each a convex polygon wound counter-clockwise seen from outside.
 */
function facets(g: GearSculptor, verts: readonly V3[], faces: readonly (readonly number[])[], spec: PartColorSpec & { faceColor?: (face: number, normal: THREE.Vector3) => string | null; bevel?: number; knock?: number }): void {
  const pos: number[] = [];
  const nor: number[] = [];
  const bev: number[] = [];
  const tint: number[] = [];
  const crease: number[] = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const n = new THREE.Vector3();
  const base = col(spec.color);
  faces.forEach((f, fi) => {
    a.fromArray(verts[f[0]]);
    b.fromArray(verts[f[1]]).sub(a);
    c.fromArray(verts[f[2]]).sub(a);
    n.crossVectors(b, c).normalize();
    const hex = spec.faceColor ? spec.faceColor(fi, n) : null;
    const tone = hex ? col(hex) : base;
    for (let k = 1; k < f.length - 1; k++) {
      for (const vi of [f[0], f[k], f[k + 1]]) {
        const p = verts[vi];
        pos.push(p[0], p[1], p[2]);
        nor.push(n.x, n.y, n.z);
        bev.push(spec.bevel ?? 0.4);
        tint.push(tone.r, tone.g, tone.b);
        crease.push(spec.knock ?? 0);
      }
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute("aBevelMask", new THREE.Float32BufferAttribute(bev, 1));
  geo.setAttribute("aTint", new THREE.Float32BufferAttribute(tint, 3));
  geo.setAttribute("aCrease", new THREE.Float32BufferAttribute(crease, 1));
  g.b.addGeometry(geo, spec, true);
}

interface RopeSpec {
  color: string;
  /** strands laid up together: three for a hawser, two for twine and withies */
  strands?: number;
  /** length in which a strand goes once round, in rope diameters (default 3.4) */
  lay?: number;
  /** facets across each strand (default 4; 2 is enough for a thin cord) */
  across?: number;
  /** how deep the grooves between the strands bite, 0..1 (default 0.8) */
  bite?: number;
  rowsPerTurn?: number;
  closed?: boolean;
  mat?: number;
  /** grime along the rope (0..1) at fraction t and point p */
  dirt?: (t: number, p: THREE.Vector3) => number;
  dirtColor?: string;
  /** thinning toward an end (multiplies the radius at fraction t) */
  taper?: (t: number) => number;
  /** close the cut ends with a disc */
  caps?: readonly [boolean, boolean];
  plumMask?: number;
}

/**
 * Laid rope through `pts`: the strands are built, each its own tone, twisting round the rope's heart with
 * shade and dirt in the grooves between them and the crowns rubbed. Returns the rope's two end frames.
 */
function rope(g: GearSculptor, pts: readonly V3[], radius: number, o: RopeSpec): { p: THREE.Vector3; t: THREE.Vector3 }[] {
  const strands = o.strands ?? 3;
  const m = o.across ?? 4;
  const nu = strands * m;
  const closed = Boolean(o.closed);
  const curve = new THREE.CatmullRomCurve3(
    pts.map((q) => new THREE.Vector3(q[0], q[1], q[2])),
    closed,
    "centripetal"
  );
  const length = curve.getLength();
  let turns = length / ((o.lay ?? 3.4) * radius * 2);
  if (closed) turns = Math.max(1, Math.round(turns * strands)) / strands;
  const rows = clamp(Math.round(turns * (o.rowsPerTurn ?? 9)), 6, 1200);
  curve.arcLengthDivisions = Math.max(200, rows * 3);
  curve.updateArcLengths();
  // frames carried along the curve without spin, so the only twist is the lay
  const P: THREE.Vector3[] = [];
  const N: THREE.Vector3[] = [];
  const B: THREE.Vector3[] = [];
  const T: THREE.Vector3[] = [];
  let n = new THREE.Vector3(0, 1, 0);
  for (let j = 0; j <= rows; j++) {
    const u = closed ? (j / rows) % 1 : j / rows;
    const p = curve.getPointAt(u);
    const t = curve.getTangentAt(u).normalize();
    if (j === 0 && Math.abs(t.y) > 0.9) n.set(1, 0, 0);
    n = n.clone().addScaledVector(t, -n.dot(t)).normalize();
    P.push(p);
    T.push(t);
    N.push(n);
    B.push(new THREE.Vector3().crossVectors(t, n).normalize());
  }
  // the outline of touching round strands: full at each crown, drawn in at each groove
  const s = Math.sin(Math.PI / strands);
  const rs = s / (1 + s);
  const d = 1 / (1 + s);
  const bite = o.bite ?? 0.8;
  const groove = (u: number): number => {
    const f = u * strands;
    return Math.abs(f - Math.floor(f) - 0.5) * 2;
  };
  const lobe = (gf: number): number => {
    const a = (gf * Math.PI) / strands;
    const tr = d * Math.cos(a) + Math.sqrt(Math.max(0, rs * rs - d * d * Math.sin(a) * Math.sin(a)));
    return 1 - bite * (1 - tr);
  };
  const tones = Array.from({ length: strands }, () => col(g.tone(o.color, 0.05)));
  const dark = col(toneHex(o.color, -0.2));
  const dirtC = col(o.dirtColor ?? toneHex(o.color, -0.16, 0, -0.08));
  const mat = o.mat ?? MAT_HAIR;
  g.patch(
    nu,
    rows,
    (u, v, out) => {
      const j = Math.round(v * rows);
      const ang = u * TAU + TAU * turns * v;
      const r = radius * lobe(groove(u)) * (o.taper ? o.taper(v) : 1);
      out.copy(P[j]).addScaledVector(N[j], Math.cos(ang) * r).addScaledVector(B[j], Math.sin(ang) * r);
    },
    {
      color: o.color,
      materialType: mat,
      closeU: true,
      plumMask: o.plumMask ?? 0.2,
      paint: (u, v, p) => {
        const gf = groove(u);
        const k = Math.min(strands - 1, Math.floor(u * strands)) % strands;
        const c = tones[k].clone().multiplyScalar(0.94 + 0.12 * vnoise(v * rows * 0.6, k * 3.1, 4));
        c.lerp(dark, smoothstep(0.5, 1, gf) * 0.7);
        if (o.dirt) c.lerp(dirtC, clamp(o.dirt(v, p), 0, 1));
        return c;
      },
      crease: (u) => -0.7 * smoothstep(0.5, 1, groove(u)),
      bevel: (u) => 0.12 + 0.55 * Math.pow(1 - groove(u), 2),
    }
  );
  if (o.caps) {
    for (const end of [0, 1] as const) {
      if (!o.caps[end]) continue;
      const j = end === 0 ? 0 : rows;
      g.patch(
        nu,
        1,
        (u, v, out) => {
          const ang = u * TAU + TAU * turns * end;
          const r = radius * lobe(groove(u)) * (o.taper ? o.taper(end) : 1) * v;
          out.copy(P[j]).addScaledVector(N[j], Math.cos(ang) * r).addScaledVector(B[j], Math.sin(ang) * r);
        },
        { color: toneHex(o.color, -0.1), materialType: mat, closeU: true, flip: end === 1, plumMask: 0.2, bevel: () => 0.3 }
      );
    }
  }
  return [
    { p: P[0], t: T[0] },
    { p: P[rows], t: T[rows] },
  ];
}

/** Points of a path that hugs a convex outline (counter-clockwise) at distance r: two a corner, so a curve fitted through them turns tight. */
function hug(poly: readonly XY[], r: number, cut: number): [number, number][] {
  const out: [number, number][] = [];
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const p = poly[i];
    const a = poly[(i + n - 1) % n];
    const b = poly[(i + 1) % n];
    const l0 = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1;
    const l1 = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1;
    const e0: XY = [(p[0] - a[0]) / l0, (p[1] - a[1]) / l0];
    const e1: XY = [(b[0] - p[0]) / l1, (b[1] - p[1]) / l1];
    out.push([p[0] - e0[0] * Math.min(cut, l0 * 0.4) + e0[1] * r, p[1] - e0[1] * Math.min(cut, l0 * 0.4) - e0[0] * r]);
    out.push([p[0] + e1[0] * Math.min(cut, l1 * 0.4) + e1[1] * r, p[1] + e1[1] * Math.min(cut, l1 * 0.4) - e1[0] * r]);
  }
  return out;
}

interface BilletSpec extends PartColorSpec {
  /** outline of the section at parameter u (0..1 once round, counter-clockwise seen from +Z) */
  outline: (u: number) => XY;
  /** where round the section it has vertices (default 16 even steps); put a close pair either side of a crack */
  us?: readonly number[];
  length: number;
  rows?: number;
  /** scale of the section at (u, z), z from -length/2 to length/2: hollows, swells, wane */
  swell?: (u: number, z: number) => number;
  /** how far an end stands off the square at (x, y): an end sawn askew or snapped */
  endShape?: (x: number, y: number, end: -1 | 1) => number;
  /** chamfer of the two ends, metres, and how far it draws the section in */
  arris?: number;
  arrisScale?: number;
  paint?: (u: number, z: number, p: THREE.Vector3) => THREE.Color | null;
  crease?: (u: number, z: number) => number;
  bevel?: (u: number, z: number) => number;
  /** the end grain: colour at (u, r), r from 0 at the pith to 1 at the rim */
  endPaint?: (u: number, r: number, end: -1 | 1) => THREE.Color | null;
  endCrease?: (u: number, r: number, end: -1 | 1) => number;
  /** metres the end is sunk at (u, r): the open mouth of a check */
  endSink?: (u: number, r: number, end: -1 | 1) => number;
  /** rings of vertices from pith to rim (default 5) */
  endRings?: number;
  pith?: XY;
  ends?: readonly [boolean, boolean];
}

/**
 * A length of anything with a section and two ends (a squared baulk, a pole, a stick of charcoal), built
 * along Z about its own middle: the sides swept through `outline`, each end closed with rings from the
 * pith outward so end grain, checks and saw marks can be painted where they are.
 */
function billet(g: GearSculptor, o: BilletSpec): void {
  const { outline, us: usIn, length: L, rows: rowsIn, swell, endShape, arris, arrisScale, paint, crease, bevel, endPaint, endCrease, endSink, endRings, pith: pithIn, ends, ...part } = o;
  const us = usIn ?? even(16);
  const nu = us.length;
  const rows = rowsIn ?? 6;
  const ar = Math.min(arris ?? 0.004, L * 0.2);
  const ka = arrisScale ?? 0.94;
  const nv = rows + 2;
  const zAt = (j: number): number => (j <= 0 ? -L / 2 : j >= nv ? L / 2 : lerp(-L / 2 + ar, L / 2 - ar, (j - 1) / rows));
  const point = (i: number, j: number, out: THREE.Vector3): void => {
    const u = us[i % nu];
    const z = zAt(j);
    const [x0, y0] = outline(u);
    const k = (j <= 0 || j >= nv ? ka : 1) * (swell ? swell(u, z) : 1);
    const e = j <= 1 ? -1 : j >= nv - 1 ? 1 : 0;
    out.set(x0 * k, y0 * k, z + (e !== 0 && endShape ? endShape(x0 * k, y0 * k, e) : 0));
  };
  g.patch(nu, nv, (u, v, out) => point(Math.round(u * nu), Math.round(v * nv), out), {
    ...part,
    closeU: true,
    paint: paint ? (u, v, p) => paint(us[Math.round(u * nu) % nu], zAt(Math.round(v * nv)), p) : undefined,
    crease: crease ? (u, v) => crease(us[Math.round(u * nu) % nu], zAt(Math.round(v * nv))) : undefined,
    bevel: (u, v) => {
      const j = Math.round(v * nv);
      const edge = j <= 1 || j >= nv - 1 ? 0.7 : 0.12;
      return bevel ? Math.max(edge, bevel(us[Math.round(u * nu) % nu], zAt(j))) : edge;
    },
  });
  const pith = pithIn ?? [0, 0];
  const rings = endRings ?? 5;
  const rim = new THREE.Vector3();
  ([-1, 1] as const).forEach((e, k) => {
    if (ends && !ends[k]) return;
    const j = e < 0 ? 0 : nv;
    g.patch(
      nu,
      rings,
      (u, v, out) => {
        const i = Math.round(u * nu);
        point(i, j, rim);
        const x = lerp(pith[0], rim.x, v);
        const y = lerp(pith[1], rim.y, v);
        out.set(x, y, (e * L) / 2 + (endShape ? endShape(x, y, e) : 0) - e * (endSink ? endSink(us[i % nu], v, e) : 0));
      },
      {
        ...part,
        closeU: true,
        flip: e > 0,
        paint: endPaint ? (u, v) => endPaint(us[Math.round(u * nu) % nu], v, e) : undefined,
        crease: endCrease ? (u, v) => endCrease(us[Math.round(u * nu) % nu], v, e) : undefined,
        bevel: (_u, v) => 0.12 + 0.5 * smoothstep(0.75, 1, v),
      }
    );
  });
}

/** A section squared with the axe: flat faces, corners only just eased. */
function squared(hw: number, hh: number, sharp = 12): (u: number) => XY {
  const e = 2 / sharp;
  return (u) => {
    const t = u * TAU;
    const c = Math.cos(t);
    const s = Math.sin(t);
    return [hw * Math.sign(c) * Math.pow(Math.abs(c), e), hh * Math.sign(s) * Math.pow(Math.abs(s), e)];
  };
}

/** End grain: growth rings out from the pith, each ring of vertices the other tone, the sapwood paler. */
function endGrain(heart: string, sap: string, rings: number, seed: number): (u: number, r: number) => THREE.Color {
  const H = col(heart);
  const S = col(sap);
  const D = col(toneHex(heart, -0.1));
  return (u, r) => {
    const k = Math.round(r * rings);
    const c = H.clone().lerp(S, smoothstep(0.72, 1, r) * 0.8);
    if (k % 2 === 1) c.lerp(D, 0.6);
    return c.multiplyScalar(0.92 + 0.16 * ringNoise(u * TAU, 2, r * 3, seed));
  };
}

interface ChannelSpec extends PartColorSpec {
  /** points across the section, left to right */
  n: number;
  /** stations along the piece, 0..1 (put a close pair where the section steps) */
  vs: readonly number[];
  /** upper and lower outline at point i and station v: [xTop, yTop, xBottom, yBottom, z]; z must grow with v */
  at: (i: number, v: number) => readonly [number, number, number, number, number];
  paint?: (i: number, v: number, top: boolean, p: THREE.Vector3) => THREE.Color | null;
  crease?: (i: number, v: number, top: boolean) => number;
  bevel?: (i: number, v: number, top: boolean) => number;
}

/**
 * A length of anything whose section has an upper and a lower outline (a flanged tile, a half-round cover
 * tile, a trough): the two outlines swept along Z and both ends closed.
 */
function channel(g: GearSculptor, o: ChannelSpec): void {
  const { n, vs, at, paint, crease, bevel, ...part } = o;
  const K = 2 * n;
  const nv = vs.length - 1;
  const pick = (u: number): [number, boolean] => {
    const k = Math.round(u * K) % K;
    return k < n ? [k, false] : [K - 1 - k, true];
  };
  g.patch(
    K,
    nv,
    (u, v, out) => {
      const [i, top] = pick(u);
      const s = at(i, vs[Math.round(v * nv)]);
      if (top) out.set(s[0], s[1], s[4]);
      else out.set(s[2], s[3], s[4]);
    },
    {
      ...part,
      closeU: true,
      paint: paint
        ? (u, v, p) => {
            const [i, top] = pick(u);
            return paint(i, vs[Math.round(v * nv)], top, p);
          }
        : undefined,
      crease: crease
        ? (u, v) => {
            const [i, top] = pick(u);
            return crease(i, vs[Math.round(v * nv)], top);
          }
        : undefined,
      bevel: (u, v) => {
        const [i, top] = pick(u);
        const j = Math.round(v * nv);
        const edge = j === 0 || j === nv || i === 0 || i === n - 1 ? 0.7 : 0.12;
        return bevel ? Math.max(edge, bevel(i, vs[j], top)) : edge;
      },
    }
  );
  for (const end of [0, 1] as const) {
    const vv = vs[end === 0 ? 0 : nv];
    g.patch(
      n - 1,
      1,
      (u, v, out) => {
        const s = at(Math.round(u * (n - 1)), vv);
        out.set(lerp(s[2], s[0], v), lerp(s[3], s[1], v), s[4]);
      },
      { ...part, flip: end === 0, paint: paint ? (u, v, p) => paint(Math.round(u * (n - 1)), vv, v > 0.5, p) : undefined, bevel: () => 0.5 }
    );
  }
}

interface CubedSpec extends PartColorSpec {
  paint?: (q: THREE.Vector3, p: THREE.Vector3, face: number) => THREE.Color | null;
  crease?: (q: THREE.Vector3, p: THREE.Vector3, face: number) => number;
  bevel?: (q: THREE.Vector3, p: THREE.Vector3, face: number) => number;
}

/** The six faces of a cube: normal axis and its sign, then the two axes across the face and the way each runs. */
const CUBE_FACES: readonly { n: number; s: number; a: number; sa: number; b: number; sb: number }[] = [
  { n: 0, s: 1, a: 2, sa: -1, b: 1, sb: 1 },
  { n: 0, s: -1, a: 2, sa: 1, b: 1, sb: 1 },
  { n: 1, s: 1, a: 0, sa: 1, b: 2, sb: -1 },
  { n: 1, s: -1, a: 0, sa: 1, b: 2, sb: 1 },
  { n: 2, s: 1, a: 0, sa: 1, b: 1, sb: 1 },
  { n: 2, s: -1, a: 0, sa: -1, b: 1, sb: 1 },
];

/**
 * A closed lump drawn as the six faces of a cube pushed into shape (a dressed block, a corded bale):
 * `lines` are the grid lines along x, y and z, each from -1 to 1, and `shape` moves a point q of the unit
 * cube's surface to where it belongs. Faces are 0 +X, 1 -X, 2 +Y, 3 -Y, 4 +Z, 5 -Z. The shading runs
 * unbroken over the cube's edges, so a rounded lump shows no seams.
 */
function cubed(g: GearSculptor, lines: readonly [readonly number[], readonly number[], readonly number[]], shape: (q: THREE.Vector3, out: THREE.Vector3) => void, spec: CubedSpec): void {
  const pos: number[] = [];
  const nor: number[] = [];
  const bev: number[] = [];
  const tint: number[] = [];
  const crease: number[] = [];
  const idx: number[] = [];
  const q = new THREE.Vector3();
  const q2 = new THREE.Vector3();
  const p = new THREE.Vector3();
  const pa = new THREE.Vector3();
  const pb = new THREE.Vector3();
  const ta = new THREE.Vector3();
  const tb = new THREE.Vector3();
  const nn = new THREE.Vector3();
  const base = col(spec.color);
  const EPS = 0.02;
  // a step along the cube's surface, folded over the edge onto the next face when it runs off this one
  const walk = (from: THREE.Vector3, axis: number, step: number, nAxis: number): THREE.Vector3 => {
    q2.copy(from);
    const c = q2.getComponent(axis) + step;
    if (Math.abs(c) > 1) {
      q2.setComponent(axis, Math.sign(c));
      q2.setComponent(nAxis, q2.getComponent(nAxis) - Math.sign(q2.getComponent(nAxis)) * (Math.abs(c) - 1));
    } else {
      q2.setComponent(axis, c);
    }
    return q2;
  };
  CUBE_FACES.forEach((F, f) => {
    const A = lines[F.a];
    const B = lines[F.b];
    const nu = A.length - 1;
    const nv = B.length - 1;
    const start = pos.length / 3;
    for (let j = 0; j <= nv; j++) {
      for (let i = 0; i <= nu; i++) {
        q.setComponent(F.n, F.s);
        q.setComponent(F.a, F.sa > 0 ? A[i] : A[nu - i]);
        q.setComponent(F.b, F.sb > 0 ? B[j] : B[nv - j]);
        shape(q, p);
        shape(walk(q, F.a, EPS, F.n), pa);
        shape(walk(q, F.a, -EPS, F.n), pb);
        ta.subVectors(pa, pb).multiplyScalar(F.sa);
        shape(walk(q, F.b, EPS, F.n), pa);
        shape(walk(q, F.b, -EPS, F.n), pb);
        tb.subVectors(pa, pb).multiplyScalar(F.sb);
        nn.crossVectors(ta, tb);
        if (nn.lengthSq() < 1e-20) nn.set(0, 0, 0).setComponent(F.n, F.s);
        else nn.normalize();
        pos.push(p.x, p.y, p.z);
        nor.push(nn.x, nn.y, nn.z);
        bev.push(spec.bevel ? spec.bevel(q, p, f) : 0.14);
        const c = (spec.paint ? spec.paint(q, p, f) : null) ?? base;
        tint.push(c.r, c.g, c.b);
        crease.push(spec.crease ? spec.crease(q, p, f) : 0);
      }
    }
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const a0 = start + j * (nu + 1) + i;
        idx.push(a0, a0 + 1, a0 + nu + 2, a0, a0 + nu + 2, a0 + nu + 1);
      }
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute("aBevelMask", new THREE.Float32BufferAttribute(bev, 1));
  geo.setAttribute("aTint", new THREE.Float32BufferAttribute(tint, 3));
  geo.setAttribute("aCrease", new THREE.Float32BufferAttribute(crease, 1));
  geo.setIndex(idx);
  g.b.addGeometry(geo, spec, true);
}

/** Grid lines for one axis of a dressed block: close lines at each `stop` in from both edges (the arris, the margin), even between. */
function marginLines(half: number, cells: number, stops: readonly number[]): number[] {
  const inner = half - stops[stops.length - 1];
  const out: number[] = [-1];
  for (const s of stops) out.push(-(half - s) / half);
  for (let i = 1; i < cells; i++) out.push(lerp(-inner, inner, i / cells) / half);
  for (let k = stops.length - 1; k >= 0; k--) out.push((half - stops[k]) / half);
  out.push(1);
  return out;
}

const evenLines = (cells: number): number[] => Array.from({ length: cells + 1 }, (_, i) => -1 + (2 * i) / cells);

/**
 * A forged nail: a square shank drawn out to a point and a four-faced head struck on it. `tip` is its
 * point, `dir` runs up the shank; `shank` and `head` are half-widths.
 */
function nail(g: GearSculptor, tip: V3, dir: V3, len: number, shank: number, head: number, roll: number, bend: number): void {
  const d = new THREE.Vector3(dir[0], dir[1], dir[2]).normalize();
  const a = new THREE.Vector3(0, 1, 0);
  if (Math.abs(d.y) > 0.9) a.set(1, 0, 0);
  a.addScaledVector(d, -a.dot(d)).normalize();
  const b = new THREE.Vector3().crossVectors(d, a);
  const w = a.clone().multiplyScalar(Math.cos(roll)).addScaledVector(b, Math.sin(roll));
  const t = new THREE.Vector3().crossVectors(d, w);
  const tone = g.tone(toneHex(PAL.iron, -0.14), 0.04);
  const SCALE = col(PAL.ironDark);
  const BASE = col(tone);
  g.blade({
    color: tone,
    materialType: MAT_METAL,
    segs: 7,
    section: "diamond",
    plumMask: 0.15,
    frame: (s) => {
      const k = bend * Math.sin(Math.PI * s);
      return { c: [tip[0] + d.x * len * s + w.x * k, tip[1] + d.y * len * s + w.y * k, tip[2] + d.z * len * s + w.z * k], w: [w.x, w.y, w.z], th: [t.x, t.y, t.z] };
    },
    halfWidth: (s) => shank * (0.1 + 0.9 * Math.pow(s, 0.75)),
    halfThick: (s) => shank * (0.1 + 0.9 * Math.pow(s, 0.75)),
    edgeBevel: 0.75,
    // forge scale left dark along the flats, rust gathering under the head
    paint: (s, ww) => BASE.clone().lerp(SCALE, (1 - Math.abs(ww)) * 0.5 + 0.25 * vnoise(s * 9, roll * 5, 3)).lerp(col("#4e372c"), 0.6 * smoothstep(0.72, 0.98, s)),
    creaseAlong: (s) => -0.55 * smoothstep(0.86, 1, s),
  });
  // the head: spread under the hammer, then four blows to a low point, never quite on the shank's line
  const hc = new THREE.Vector3(tip[0] + d.x * len, tip[1] + d.y * len, tip[2] + d.z * len);
  const at = (kw: number, kt: number, kd: number): V3 => [hc.x + w.x * kw + t.x * kt + d.x * kd, hc.y + w.y * kw + t.y * kt + d.y * kd, hc.z + w.z * kw + t.z * kt + d.z * kd];
  const off = head * 0.16;
  const verts: V3[] = [];
  for (const [r, kd] of [
    [shank * 0.95, -head * 0.3],
    [head, head * 0.06],
  ] as const) {
    verts.push(at(r, 0, kd), at(0, r, kd), at(-r, 0, kd), at(0, -r, kd));
  }
  verts.push(at(off * Math.cos(roll * 7), off * Math.sin(roll * 5), head * 0.62));
  const faces: number[][] = [];
  for (let k = 0; k < 4; k++) {
    const k1 = (k + 1) % 4;
    faces.push([k, k1, 4 + k1, 4 + k], [4 + k, 4 + k1, 8]);
  }
  facets(g, verts, faces, {
    color: tone,
    materialType: MAT_METAL,
    plumMask: 0.15,
    bevel: 0.6,
    bevelBoost: 1.3,
    faceColor: (fi) => (fi % 2 === 1 ? toneHex("#4e372c", ((fi * 37) % 9) * 0.012 - 0.04) : toneHex(PAL.ironDark, 0.0)),
  });
}

/** A lump of charcoal: a short length of branch burnt black, angular, its ends cracked from the heart. */
function coal(g: GearSculptor, pos: V3, dir: V3, len: number, rad: number, seed: number): void {
  const sides = 7;
  const radii = Array.from({ length: sides }, (_, i) => rad * (0.72 + 0.4 * vnoise(i * 1.7, seed * 2.3, seed)));
  const BLACK = col(COAL);
  const BLOOM = col(COAL_BLOOM);
  const DUST = col(COAL_ASH);
  const skew = (vnoise(seed, 3.3, 2) - 0.5) * 1.2;
  billet(g, {
    outline: (u) => {
      const i = Math.round(u * sides) % sides;
      const t = u * TAU;
      return [Math.cos(t) * radii[i], Math.sin(t) * radii[i]];
    },
    us: even(sides),
    length: len,
    rows: 2,
    arris: len * 0.12,
    arrisScale: 0.8,
    endShape: (x, y, e) => e * (x * skew + y * 0.3 * skew),
    color: COAL,
    materialType: MAT_EARTH,
    pos,
    rot: aimZ(dir),
    plumMask: 0.15,
    brushStrength: 0.5,
    // the grey bloom of a good burn on the faces that caught the air, ash dust on the arrises
    paint: (u, z) => {
      const i = Math.round(u * sides) % sides;
      const c = BLACK.clone().lerp(BLOOM, smoothstep(0.35, 0.8, vnoise(i * 2.9, seed * 1.3 + z * 9, seed + 3)) * 0.85);
      return c.lerp(DUST, smoothstep(0.75, 1, vnoise(i * 5.1 + z * 30, seed, 9)) * 0.35);
    },
    crease: (u) => (Math.round(u * sides) % 2 === 0 ? -0.35 : 0),
    bevel: () => 0.45,
    endRings: 3,
    pith: [rad * 0.12, -rad * 0.1],
    // rings and the cracks that open from the heart as the wood shrinks
    endPaint: (u, r) => {
      const i = Math.round(u * sides) % sides;
      const c = (Math.round(r * 3) % 2 === 1 ? BLOOM : BLACK).clone();
      return i % 2 === 0 ? c.lerp(BLACK, 0.85).multiplyScalar(0.7) : c.lerp(DUST, 0.18 * r);
    },
    endCrease: (u, r) => (Math.round(u * sides) % 2 === 0 ? -0.8 * smoothstep(0.1, 0.5, r) : 0),
    endSink: (u, r) => (Math.round(u * sides) % 2 === 0 ? rad * 0.22 * Math.sin(Math.PI * clamp(r * 0.9 + 0.1, 0, 1)) : 0),
  });
}

/** A thong or cord knotted: a lump and two cut ends. */
function knot(g: GearSculptor, p: V3, r: number, color: string, mat: number, tails: readonly (readonly [V3, V3])[]): void {
  orb(g, p, [r * 1.25, r, r * 1.1], { color: toneHex(color, -0.04), materialType: mat, nu: 8, nv: 6, plumMask: 0.2, bump: (th, ph) => 0.16 * Math.sin(th * 3 + ph * 4) });
  for (const [mid, end] of tails) g.cord([p, mid, end], (t) => r * lerp(0.6, 0.42, t), { color, materialType: mat, segs: 6, sides: 5, plumMask: 0.2 });
}

// --- the items ----------------------------------------------------------------------------------------

export const MATERIALS: ItemSet = {
  // A block of Luna marble as it comes down from the quarry on rollers: each face pick-dressed inside a
  // drafted margin, the three-legged iron lewis and its ring still in the lifting hole, one corner lost
  // on the road.
  marble_block: (g) => {
    const hx = 0.22;
    const hy = 0.125;
    const hz = 0.14;
    const ROLL = 0.033;
    const cy = ROLL * 2 + hy; // it rides on the rollers
    const R = 0.007;
    const M = 0.03;
    const WHITE = col(LUNA);
    const SHADE = col(LUNA_SHADE);
    const VEIN = col(LUNA_VEIN);
    const FRESH = col(LUNA_FRESH);
    const EARTH = col(QUARRY_EARTH);
    const RUSTC = col(RUST);
    const lines = (half: number, cells: number): number[] => marginLines(half, cells, [R, M, M + 0.011]);
    // how far a point of a face lies in from that face's nearest edge, metres
    const inset = (q: THREE.Vector3): number => {
      const ax = Math.abs(q.x);
      const ay = Math.abs(q.y);
      const az = Math.abs(q.z);
      if (ax >= ay && ax >= az) return Math.min((1 - ay) * hy, (1 - az) * hz);
      if (ay >= az) return q.y < 0 ? 0 : Math.min((1 - ax) * hx, (1 - az) * hz);
      return Math.min((1 - ax) * hx, (1 - ay) * hy);
    };
    const panelOf = (q: THREE.Vector3): number => smoothstep(M + 0.001, M + 0.01, inset(q));
    const pick = (x: number, y: number, z: number): number => noise3(x * 30, y * 30, z * 30, 5);
    // grey veins: thin, wandering, running through the block on one slant
    const vein = (p: THREE.Vector3): number => {
      const w = noise3(p.x * 7, p.y * 7, p.z * 7, 3) * 2.4;
      const a = Math.abs(Math.sin((p.x * 0.8 + p.y * 1.9 + p.z * 1.1) * 9 + w * 2.2));
      const b = Math.abs(Math.sin((p.x * 1.7 - p.y * 0.6 + p.z * 2.3) * 6 + w * 3 + 1.3));
      return Math.max(1 - smoothstep(0.02, 0.2, a), 0.6 * (1 - smoothstep(0.02, 0.13, b)));
    };
    // the corner the crane let fall: everything beyond this plane is gone
    const chipN = new THREE.Vector3(-0.9, 1.0, 1.1).normalize();
    const chipAt = new THREE.Vector3(-hx, hy, hz).addScaledVector(chipN, -0.055);
    const beyond = (p: THREE.Vector3): number => (p.x - chipAt.x) * chipN.x + (p.y - chipAt.y) * chipN.y + (p.z - chipAt.z) * chipN.z;
    const o = new THREE.Vector3();
    cubed(
      g,
      [lines(hx, 16), lines(hy, 8), lines(hz, 10)],
      (q, out) => {
        const px = q.x * hx;
        const py = q.y * hy;
        const pz = q.z * hz;
        const ix = clamp(px, -(hx - R), hx - R);
        const iy = clamp(py, -(hy - R), hy - R);
        const iz = clamp(pz, -(hz - R), hz - R);
        o.set(px - ix, py - iy, pz - iz);
        o.multiplyScalar(1 / (o.length() || 1));
        // the face left rough from the pick stands proud of the margin drafted round it
        const rel = panelOf(q) * (0.006 + 0.009 * (pick(px, py, pz) - 0.5) + 0.004 * (noise3(px * 75, py * 75, pz * 75, 9) - 0.5));
        out.set(ix + o.x * (R + rel), iy + o.y * (R + rel), iz + o.z * (R + rel));
        const dd = beyond(out) + 0.012 * (noise3(out.x * 40, out.y * 40, out.z * 40, 2) - 0.5);
        if (dd > 0) out.addScaledVector(chipN, -dd);
      },
      {
        color: LUNA,
        materialType: MAT_EARTH,
        pos: [0, cy, 0],
        plumMask: 0.15,
        paint: (q, p, face) => {
          const panel = panelOf(q);
          const c = WHITE.clone();
          // the tooled face holds grey in its pits; the margin is rubbed smooth and bright
          c.lerp(SHADE, panel * (0.3 + 0.6 * smoothstep(0.55, 0.3, pick(p.x, p.y, p.z))));
          c.lerp(VEIN, vein(p) * 0.8);
          // the quarry's earth, up from the ground it was dragged over
          c.lerp(EARTH, (1 - smoothstep(-hy, -hy + 0.11, p.y)) * 0.55 * (0.35 + 0.65 * noise3(p.x * 12, p.y * 12, p.z * 12, 8)));
          // rust weeping from the lewis iron
          if (face === 2) c.lerp(RUSTC, Math.exp(-(p.x * p.x + p.z * p.z * 2.5) / 0.0035) * 0.5);
          if (beyond(p) > -0.008) c.lerp(FRESH, 0.9);
          return c;
        },
        crease: (q, p) => {
          if (beyond(p) > -0.008) return 0.5;
          const ins = inset(q);
          const step = Math.exp(-Math.pow((ins - M - 0.004) / 0.006, 2));
          return -0.4 * step - 0.45 * panelOf(q) * smoothstep(0.5, 0.25, pick(p.x, p.y, p.z));
        },
        bevel: (q, p) => (beyond(p) > -0.008 ? 0.5 : inset(q) < R * 1.5 ? 0.75 : 0.1 + 0.4 * panelOf(q) * smoothstep(0.55, 0.8, pick(p.x, p.y, p.z))),
      }
    );
    // the shard, where it fell
    facets(
      g,
      [
        [-0.285, 0, 0.2],
        [-0.235, 0, 0.215],
        [-0.262, 0, 0.165],
        [-0.26, 0.03, 0.196],
      ],
      [
        [0, 2, 1],
        [0, 1, 3],
        [1, 2, 3],
        [2, 0, 3],
      ],
      { color: LUNA_FRESH, materialType: MAT_EARTH, plumMask: 0.15, bevel: 0.5, faceColor: (fi) => (fi === 1 ? LUNA : fi === 2 ? LUNA_SHADE : LUNA_FRESH) }
    );
    // the lewis: two dovetailed legs and the parallel one between them, pinned through a shackle
    const top = cy + hy + 0.006;
    g.slab(0.078, 0.012, 0.036, { color: "#454340", materialType: MAT_EARTH, pos: [0, top - 0.004, 0], plumMask: 0.1 });
    for (const k of [-1, 0, 1]) {
      g.box(0.017, k === 0 ? 0.058 : 0.05, 0.027, 0.004, { color: g.tone(PAL.iron, 0.05), topColor: PAL.ironBright, bottomColor: PAL.ironDark, materialType: MAT_METAL, pos: [k * 0.0195, top + (k === 0 ? 0.024 : 0.02), 0], rot: [0, 0, -k * 0.13], plumMask: 0.15, bevelBoost: 1.3, bottomCreaseAO: 0.5 });
    }
    g.rod([-0.04, top + 0.03, 0], [0.04, top + 0.03, 0], 0.0065, 0.0065, { color: PAL.ironDark, materialType: MAT_METAL, plumMask: 0.15, sides: 7 });
    for (const sx of [-1, 1] as const) g.rivet([sx * 0.04, top + 0.03, 0], [sx, 0, 0], 0.011, { color: PAL.iron, topColor: PAL.ironBright, materialType: MAT_METAL, plumMask: 0.1, height: 0.007 });
    g.cord(
      [
        [-0.036, top + 0.03, 0],
        [-0.045, top + 0.066, 0],
        [-0.024, top + 0.097, 0],
        [0.024, top + 0.097, 0],
        [0.045, top + 0.066, 0],
        [0.036, top + 0.03, 0],
      ],
      0.0085,
      { color: g.tone(PAL.iron, 0.04), topColor: PAL.ironBright, materialType: MAT_METAL, segs: 20, sides: 7, plumMask: 0.15, bevelBoost: 1.3 }
    );
    // the crane's ring, fallen forward on the stone
    g.ring([-0.012, top + 0.047, 0.045], [0.18, 0.74, 0.65], 0.052, 0.0115, { color: g.tone(PAL.ironDark, 0.03), topColor: PAL.iron, materialType: MAT_METAL, plumMask: 0.15, sides: 8, segs: 26, bevelBoost: 1.4 });
    // rollers: peeled poles, crushed and dirty along the line the block runs on
    const POLE = col(PAL.ash);
    const POLE_D = col(PAL.oakDark);
    for (const sx of [-1, 1] as const) {
      const grain = endGrain(PAL.ash, SAPWOOD, 4, 3 + sx);
      billet(g, {
        outline: (u) => {
          const t = u * TAU;
          const r = ROLL * (1 + 0.04 * Math.sin(t * 3 + sx));
          return [Math.cos(t) * r, Math.sin(t) * r];
        },
        us: even(12),
        length: sx < 0 ? 0.4 : 0.37,
        rows: 6,
        arris: 0.006,
        color: PAL.ash,
        materialType: MAT_WOOD_Z,
        pos: [sx * 0.125, ROLL, sx < 0 ? 0.012 : -0.01],
        rot: [0, sx * 0.035, 0],
        plumMask: 0.3,
        paint: (u, z) => POLE.clone().lerp(POLE_D, (1 - smoothstep(0.1, 0.19, Math.abs(z))) * 0.35 + 0.4 * ringNoise(u * TAU, 2, z * 12, 6 + sx)),
        crease: (_u, z) => -0.3 * (1 - smoothstep(0.1, 0.17, Math.abs(z))),
        endRings: 4,
        pith: [0.004, -0.003],
        endPaint: (u, r) => grain(u, r),
      });
    }
    // a wedge kicked under the near roller to hold the load
    facets(
      g,
      [
        [-0.163, 0, 0.1],
        [-0.235, 0, 0.1],
        [-0.165, 0.036, 0.1],
        [-0.163, 0, 0.17],
        [-0.235, 0, 0.17],
        [-0.165, 0.036, 0.17],
      ],
      [
        [0, 2, 1],
        [3, 4, 5],
        [1, 2, 5, 4],
        [0, 3, 5, 2],
        [0, 1, 4, 3],
      ],
      { color: PAL.oak, materialType: MAT_WOOD_Z, plumMask: 0.3, bevel: 0.45, faceColor: (fi) => (fi === 2 ? PAL.ash : fi === 1 ? PAL.ashBright : PAL.oak) }
    );
  },

  // A Corinthian capital roughed out at the quarry and finished by the carver: the bell, two rows of
  // acanthus with their tips turned over, the stalks that spring to the corner volutes, and the hollow-sided
  // abacus with its flower.
  travertine_capital: {
    view: { yaw: 0.45, pitch: 0.34 },
    build: (g) => {
      const STONE = ITEM_PAL.travertine;
      const DARK = toneHex(ITEM_PAL.travertineDark, -0.05);
      const BELL: readonly XY[] = [
        [0.128, 0],
        [0.138, 0.008],
        [0.138, 0.02],
        [0.124, 0.03],
        [0.12, 0.07],
        [0.122, 0.17],
        [0.13, 0.24],
        [0.152, 0.305],
        [0.188, 0.346],
        [0.2, 0.356],
        [0.2, 0.366],
      ];
      const bellR = (y: number): number => {
        for (let i = 0; i < BELL.length - 1; i++) {
          if (y <= BELL[i + 1][1]) return lerp(BELL[i][0], BELL[i + 1][0], clamp((y - BELL[i][1]) / (BELL[i + 1][1] - BELL[i][1] || 1), 0, 1));
        }
        return BELL[BELL.length - 1][0];
      };
      const S = col(STONE);
      const D = col(DARK);
      turned(g, BELL, {
        color: STONE,
        materialType: MAT_EARTH,
        segs: 24,
        rows: 14,
        wobble: 0.004,
        plumMask: 0.2,
        // travertine's own pitting, and dust left in the hollows behind the leaves
        paint: (v, th, y) => S.clone().lerp(D, clamp(0.45 + 0.35 * smoothstep(0.45, 0.8, ringNoise(th, 9, y * 40, 2)) + 0.3 * (1 - smoothstep(0.1, 0.3, v)), 0, 0.92)).lerp(col("#4a3d2e"), 0.7 * smoothstep(0.76, 0.86, ringNoise(th, 34, y * 120, 6)) + 0.5 * smoothstep(0.8, 0.9, ringNoise(th, 6, y * 150, 3))),
        crease: (v) => -0.35 * (1 - smoothstep(0.2, 0.75, v)),
      });

      // an acanthus leaf: up the bell, then turned over; cut into lobes, a rib down its middle
      const WIDTH = [0.55, 0.74, 0.88, 0.64, 0.95, 1.0, 0.7, 0.96, 0.9, 0.58, 0.76, 0.5, 0.16];
      const acanthus = (th0: number, y0: number, H: number, halfW: number, off: number, curl: number): void => {
        const tone = g.tone(STONE, 0.03);
        const C = col(tone);
        const L = col(toneHex(tone, 0.05));
        const K = 0.7;
        g.patch(
          6,
          12,
          (u, v, out) => {
            const s = u * 2 - 1;
            let rho: number;
            let y: number;
            if (v <= K) {
              const f = v / K;
              y = y0 + H * f;
              rho = bellR(y) + off + 0.012 * f * f;
            } else {
              const a = ((v - K) / (1 - K)) * 2.7;
              rho = bellR(y0 + H) + off + 0.012 + curl * (1 - Math.cos(a));
              y = y0 + H + curl * Math.sin(a);
            }
            const flute = 0.012 * Math.cos(TAU * s) * (1 - 0.6 * smoothstep(0.78, 1, v)) + 0.006 * Math.exp(-Math.pow(s / 0.18, 2));
            const th = th0 + (s * halfW * WIDTH[Math.round(v * 12)]) / rho;
            out.set(Math.sin(th) * (rho + flute), y, Math.cos(th) * (rho + flute));
          },
          {
            color: tone,
            materialType: MAT_EARTH,
            thickness: 0.016,
            innerColor: DARK,
            plumMask: 0.2,
            paint: (u, v) => {
              const valley = (1 - Math.cos(TAU * (u * 2 - 1))) / 2;
              return C.clone()
                .lerp(D, valley * 0.85 * (1 - 0.4 * smoothstep(0.75, 1, v)))
                .lerp(L, Math.pow(1 - valley, 3) * 0.7 + 0.5 * Math.exp(-Math.pow((u * 2 - 1) / 0.12, 2)))
                .multiplyScalar(0.85 + 0.15 * v);
            },
            crease: (u, v) => -0.6 * ((1 - Math.cos(TAU * (u * 2 - 1))) / 2) * (1 - smoothstep(0.75, 1, v)),
          }
        );
      };
      for (let k = 0; k < 8; k++) {
        acanthus((k / 8) * TAU + Math.PI / 8, 0.034, 0.2, 0.058, 0.004, 0.026);
      }
      for (let k = 0; k < 8; k++) {
        acanthus((k / 8) * TAU, 0.032, 0.108, 0.058, 0.013, 0.022);
      }

      // a scroll: a flat band that climbs out of the leaves and winds in on itself
      const scroll = (o: { origin: (a: number, b: number) => V3; across: V3; path: (t: number) => XY; halfW: (t: number) => number; halfT: (t: number) => number; segs: number }): void => {
        const tone = g.tone(STONE, 0.03);
        const C = col(tone);
        g.blade({
          color: tone,
          materialType: MAT_EARTH,
          segs: o.segs,
          section: "flat",
          plumMask: 0.2,
          frame: (t) => {
            const [a, b] = o.path(t);
            const [a1, b1] = o.path(Math.min(1, t + 0.01));
            const [a0, b0] = o.path(Math.max(0, t - 0.01));
            const l = Math.hypot(a1 - a0, b1 - b0) || 1;
            // the band's thickness lies in the scroll's own plane, square to its run
            const c = o.origin(a, b);
            const n0 = o.origin(0, 0);
            const n1 = o.origin(-(b1 - b0) / l, (a1 - a0) / l);
            return { c, w: o.across, th: [n1[0] - n0[0], n1[1] - n0[1], n1[2] - n0[2]] };
          },
          halfWidth: o.halfW,
          halfThick: o.halfT,
          edgeBevel: 0.7,
          paint: (t, w) => C.clone().lerp(col(toneHex(STONE, 0.14)), Math.pow(Math.abs(w), 2) * 0.8).lerp(D, (1 - Math.abs(w)) * 0.55),
          creaseAlong: (t) => -0.25 * smoothstep(0.4, 0, t),
        });
      };
      const bez = (p: readonly XY[], t: number): XY => {
        const m = 1 - t;
        const k0 = m * m * m;
        const k1 = 3 * m * m * t;
        const k2 = 3 * m * t * t;
        const k3 = t * t * t;
        return [p[0][0] * k0 + p[1][0] * k1 + p[2][0] * k2 + p[3][0] * k3, p[0][1] * k0 + p[1][1] * k1 + p[2][1] * k2 + p[3][1] * k3];
      };
      // corner volutes, each in the upright plane through its corner of the abacus
      for (let k = 0; k < 4; k++) {
        const thc = Math.PI / 4 + (k * Math.PI) / 2;
        const sx = Math.sin(thc);
        const cz = Math.cos(thc);
        const RC = 0.262;
        const YC = 0.316;
        const R0 = 0.04;
        const STALK: readonly XY[] = [
          [0.133, 0.18],
          [0.15, 0.3],
          [0.2, 0.36],
          [RC, YC + R0],
        ];
        scroll({
          origin: (a, b) => [sx * a, b, cz * a],
          across: [cz, 0, -sx],
          path: (t) => {
            if (t < 0.36) return bez(STALK, t / 0.36);
            const tau = (t - 0.36) / 0.64;
            const phi = Math.PI / 2 - tau * 1.55 * TAU;
            const r = lerp(R0, 0.008, Math.pow(tau, 0.85));
            return [RC + r * Math.cos(phi), YC + r * Math.sin(phi)];
          },
          halfW: (t) => lerp(0.012, 0.021, smoothstep(0, 0.4, t)),
          halfT: (t) => lerp(0.0075, 0.0045, t),
          segs: 34,
        });
        for (const side of [-1, 1] as const) {
          orb(g, [sx * RC + cz * side * 0.02, YC, cz * RC - sx * side * 0.02], [0.012, 0.012, 0.012], { color: g.tone(STONE, 0.03), topColor: toneHex(STONE, 0.05), materialType: MAT_EARTH, nu: 8, nv: 5, plumMask: 0.2 });
        }
      }
      // the inner helices: a pair on each face, curling toward each other under the abacus flower
      for (let k = 0; k < 4; k++) {
        const thf = (k * Math.PI) / 2;
        const nx = Math.sin(thf);
        const nz = Math.cos(thf);
        for (const side of [-1, 1] as const) {
          const STALK: readonly XY[] = [
            [side * 0.062, 0.19],
            [side * 0.07, 0.27],
            [side * 0.066, 0.31],
            [side * 0.052, 0.325],
          ];
          scroll({
            // a is along the face, b is height; the scroll leans out with the bell
            origin: (a, b) => {
              const out = bellR(b) + 0.014;
              return [nx * out + nz * a, b, nz * out - nx * a];
            },
            across: [nx, 0, nz],
            path: (t) => {
              if (t < 0.45) return bez(STALK, t / 0.45);
              const tau = (t - 0.45) / 0.55;
              const phi = tau * 1.2 * TAU;
              const r = lerp(0.022, 0.006, tau);
              return [side * (0.03 + r * Math.cos(phi)), 0.325 + r * Math.sin(phi)];
            },
            halfW: () => 0.008,
            halfT: (t) => lerp(0.0055, 0.0035, t),
            segs: 18,
          });
        }
      }

      // the abacus: hollow sides, its corners cut off, a cavetto under a fillet
      const A = 0.226;
      const DC = 0.288;
      const plan = (th: number): number => {
        const phi = angDiff(th, Math.round(th / (Math.PI / 2)) * (Math.PI / 2));
        return Math.min((A / Math.cos(phi)) * (1 - 0.16 * Math.pow(Math.cos(2 * phi), 2)), DC / Math.cos(Math.PI / 4 - Math.abs(phi)));
      };
      const chipAt = (th: number): number => Math.max(smoothstep(0.3, 0.05, Math.abs(angDiff(th, Math.PI / 4))), smoothstep(0.3, 0.05, Math.abs(angDiff(th, (5 * Math.PI) / 4))) * 0.8);
      const sideSteps = [-45, -39.6, -30, -15, 0, 15, 30, 39.6];
      const ths: number[] = [];
      for (let k = 0; k < 4; k++) for (const dgr of sideSteps) ths.push((k * Math.PI) / 2 + (dgr * Math.PI) / 180);
      const PROFILE: readonly XY[] = [
        [0.84, 0.362],
        [0.9, 0.366],
        [0.9, 0.384],
        [0.95, 0.398],
        [1, 0.41],
        [1, 0.432],
        [0.985, 0.438],
      ];
      const AB = col(g.tone(STONE, 0.02));
      g.patch(
        ths.length,
        PROFILE.length - 1,
        (u, v, out) => {
          const th = ths[Math.round(u * ths.length) % ths.length];
          const [k, y] = PROFILE[Math.round(v * (PROFILE.length - 1))];
          // two corners of the abacus are knocked off: the arris broken back and down
          const chip = chipAt(th) * smoothstep(0.38, 0.43, y);
          const r = plan(th) * k * (1 - 0.13 * chip);
          out.set(Math.sin(th) * r, y - 0.014 * chip, Math.cos(th) * r);
        },
        {
          color: STONE,
          materialType: MAT_EARTH,
          thickness: 0.008,
          closeU: true,
          plumMask: 0.2,
          paint: (u, v, p) => AB.clone().lerp(D, (v < 0.55 ? 0.3 : 0) + 0.25 * noise3(p.x * 20, p.y * 20, p.z * 20, 4)),
          crease: (_u, v) => (v > 0.3 && v < 0.6 ? -0.45 : 0),
          bevel: (_u, v) => (v > 0.65 ? 0.6 : 0.15),
        }
      );
      // its top bed, left from the point chisel, with the dowel hole
      g.patch(
        ths.length,
        3,
        (u, v, out) => {
          const th = ths[Math.round(u * ths.length) % ths.length];
          const chip = chipAt(th) * v * v;
          const r = plan(th) * 0.985 * v * (1 - 0.13 * chip);
          out.set(Math.sin(th) * r, 0.438 + 0.002 * (1 - v) - 0.014 * chip, Math.cos(th) * r);
        },
        { color: STONE, materialType: MAT_EARTH, closeU: true, flip: true, plumMask: 0.15, paint: (_u, v, p) => AB.clone().lerp(D, 0.2 + 0.35 * noise3(p.x * 26, 0, p.z * 26, 6) * v), bevel: (_u, v) => 0.12 + 0.4 * smoothstep(0.7, 1, v) }
      );
      g.slab(0.05, 0.004, 0.05, { color: "#4a443c", materialType: MAT_EARTH, pos: [0, 0.4395, 0], plumMask: 0.1 });
      // the flower in the middle of each side
      for (let k = 0; k < 4; k++) {
        const thf = (k * Math.PI) / 2;
        const nx = Math.sin(thf);
        const nz = Math.cos(thf);
        const r = plan(thf) + 0.004;
        const at = (a: number, b: number, out: number): V3 => [nx * (r + out) + nz * a, 0.403 + b, nz * (r + out) - nx * a];
        for (let j = 0; j < 5; j++) {
          const a = (j / 5) * TAU + 0.3;
          orb(g, at(Math.cos(a) * 0.02, Math.sin(a) * 0.02, 0.004), [0.013, 0.013, 0.008], { color: g.tone(STONE, 0.03), materialType: MAT_EARTH, nu: 6, nv: 4, plumMask: 0.2, rot: [0, thf, 0] });
        }
        orb(g, at(0, 0, 0.012), [0.011, 0.011, 0.009], { color: toneHex(STONE, 0.05), materialType: MAT_EARTH, nu: 6, nv: 4, plumMask: 0.2, rot: [0, thf, 0] });
      }
    },
  },

  // Roof tile as it is laid: two flanged pan tiles lapped on a pair of rafters, a half-round cover tile
  // over the flange of each, the upper lapping the lower. The tiler's finger-drawn signature, a dog's paw
  // from the drying yard.
  terracotta_tegula: {
    view: { yaw: 0.62, pitch: 0.5 },
    build: (g) => {
      const SLOPE = 0.2;
      const LEN = 0.31;
      const WID = 0.27;
      const T = 0.018;
      const FH = 0.03; // the flange above the pan
      const FW = 0.027;
      const LAP = 0.07;
      const sn = Math.sin(SLOPE);
      const cs = Math.cos(SLOPE);
      // a point of the roof: `d` up the slope from the eaves, `h` off the rafters' plane
      const roof = (x: number, d: number, h: number): V3 => [x, d * sn + h * cs + 0.03 * cs, 0.24 - d * cs + h * sn];
      const tileAt = (d0: number, h: number): { pos: V3; rot: V3 } => ({ pos: roof(0, d0 + LEN / 2, h), rot: [SLOPE, 0, 0] });
      const XS = [-WID / 2, -WID / 2 + 0.004, -WID / 2 + FW - 0.005, -WID / 2 + FW, -WID / 2 + FW + 0.012, -0.06, -0.02, 0.02, 0.06, WID / 2 - FW - 0.012, WID / 2 - FW, WID / 2 - FW + 0.005, WID / 2 - 0.004, WID / 2];
      const RISE = [0.86, 1, 1, 0.8, 0, 0, 0, 0, 0, 0, 0.8, 1, 1, 0.86];
      const LAP_V = 1 - LAP / LEN;
      const VS = [0, 0.012, 0.07, 0.1, 0.25, 0.4, 0.55, 0.7, LAP_V, LAP_V + 0.03, 0.985, 1];
      const tegula = (d0: number, h: number, hex: string, seed: number): void => {
        const C = col(hex);
        const PALE = col(toneHex(hex, 0.08, 0.01, -0.06));
        const DEEP = col(toneHex(hex, -0.1));
        const place = tileAt(d0, h);
        channel(g, {
          n: XS.length,
          vs: VS,
          at: (i, v) => {
            // v runs from the tile's upper end to its lower: narrower above, the flanges cut away below
            // so it beds between the flanges of the tile it laps
            const taper = 1 - 0.035 * (1 - v);
            const cut = 1 - smoothstep(LAP_V, LAP_V + 0.03, v);
            const notch = 0.55 + 0.45 * smoothstep(0.07, 0.1, v);
            const sag = 0.0025 * (vnoise(i * 0.9 + seed, v * 5, seed) - 0.5);
            const edge = i === 0 || i === XS.length - 1 ? 0.003 : 0;
            const end = v < 0.01 || v > 0.99 ? 0.002 : 0;
            const x = XS[i] * taper;
            // the eaves tile has lost a corner to frost: the near flange breaks away short and low
            const chip = seed === 3 && i <= 3 && v > 0.9 ? (1 - i / 4) * smoothstep(0.9, 1, v) : 0;
            return [x, T + FH * RISE[i] * cut * notch + sag - end - chip * 0.02, x, edge + sag * 0.5, lerp(-LEN / 2, LEN / 2, v) - chip * 0.045];
          },
          color: hex,
          materialType: MAT_EARTH,
          ...place,
          plumMask: 0.2,
          paint: (i, v, top, p) => {
            // a firing cloud across the pan, the flange tops rubbed pale, the lapped end dusty
            const c = C.clone().lerp(DEEP, 0.7 * vnoise(p.x * 9 + seed, p.z * 7, seed + 2));
            c.lerp(PALE, top ? RISE[i] * 0.55 + 0.35 * smoothstep(0.6, 0.9, vnoise(p.x * 30, p.z * 30, seed + 5)) : 0.1);
            // soot and lichen where the eaves tile stays damp, lime mortar dabbed along the flanges
            if (seed === 3) {
              const low = smoothstep(0.72, 0.98, v) * (0.35 + 0.65 * smoothstep(0.35, 0.65, vnoise(p.x * 18, p.z * 6, 41)));
              c.lerp(col("#3f3530"), 0.8 * low);
              if (top) c.lerp(col("#8d9072"), 0.5 * smoothstep(0.55, 0.68, vnoise(p.x * 45 + 3, p.z * 45, 17)) * smoothstep(0.25, 0.8, v));
            }
            if (top && (i === 1 || i === 2 || i === 11 || i === 12)) c.lerp(col("#b9ab93"), 0.65 * smoothstep(0.5, 0.7, vnoise(p.x * 60, p.z * 25, seed + 9)));
            return c.multiplyScalar(1 + 0.05 * Math.sin(p.x * 260 + seed));
          },
          crease: (i, _v, top) => (top && (i === 4 || i === 9) ? -0.45 : 0),
          bevel: (i, _v, top) => (top && RISE[i] > 0.9 ? 0.6 : 0),
        });
      };
      const imbrex = (d0: number, h: number, hex: string, seed: number): void => {
        const C = col(hex);
        const PALE = col(toneHex(hex, 0.09, 0.01, -0.06));
        const DEEP = col(toneHex(hex, -0.09));
        const N = 11;
        channel(g, {
          n: N,
          vs: [0, 0.015, 0.2, 0.4, 0.6, 0.8, 0.985, 1],
          at: (i, v) => {
            const a = Math.PI * (1 - i / (N - 1));
            const ro = lerp(0.04, 0.05, v) * (1 + 0.03 * (vnoise(i * 0.7 + seed, v * 4, seed) - 0.5));
            const ri = ro - 0.012;
            const hump = 1.04;
            return [Math.cos(a) * ro, Math.sin(a) * ro * hump, Math.cos(a) * ri, Math.sin(a) * ri * hump, lerp(-LEN / 2, LEN / 2, v)];
          },
          color: hex,
          materialType: MAT_EARTH,
          pos: roof(WID / 2 - FW / 2, d0 + LEN / 2, h + T),
          rot: [SLOPE, 0, 0],
          plumMask: 0.2,
          paint: (i, _v, top, p) => {
            const crown = Math.sin((Math.PI * i) / (N - 1));
            const c = C.clone().lerp(DEEP, 0.65 * vnoise(p.x * 11 + seed, p.z * 8, seed + 1));
            return top ? c.lerp(PALE, Math.pow(crown, 4) * 0.5) : c.lerp(DEEP, 0.5);
          },
          bevel: (i, _v, top) => (top ? 0.35 * Math.pow(Math.sin((Math.PI * i) / (N - 1)), 6) : 0),
        });
      };
      // three kiln-loads: a deep brick red, a buff, and an in-between ochre-brown
      const CLAY_A = "#85574a";
      const CLAY_B = "#a07c64";
      const CLAY_C = "#6d4c40";
      tegula(0, 0, CLAY_A, 3);
      tegula(LEN - LAP, T + 0.001, CLAY_B, 8);
      imbrex(0.004, 0.001, CLAY_B, 5);
      imbrex(LEN - LAP + 0.004, T + 0.003, CLAY_C, 11);

      // on the lower tile: the maker's signature drawn with two fingers, and where the yard dog crossed it
      const mark = tileAt(0, 0);
      const onTile = (x: number, z: number): V3 => {
        const v = new THREE.Vector3(x, T + 0.001, z).applyEuler(new THREE.Euler(mark.rot[0], mark.rot[1], mark.rot[2], "XYZ"));
        return [v.x + mark.pos[0], v.y + mark.pos[1], v.z + mark.pos[2]];
      };
      for (const r of [0.05, 0.036]) {
        const arc: V3[] = [];
        for (let i = 0; i <= 8; i++) {
          const a = Math.PI * (i / 8);
          arc.push(onTile(-0.012 + Math.cos(a) * r, LEN / 2 - 0.022 - Math.sin(a) * r));
        }
        g.cord(arc, 0.0032, { color: toneHex(CLAY_A, -0.14), materialType: MAT_EARTH, segs: 16, sides: 4, plumMask: 0.1 });
      }
      for (const [x, z, s] of [
        [0.05, -0.02, 1],
        [0.02, -0.085, 0.9],
      ] as const) {
        const pad = onTile(x, z);
        orb(g, pad, [0.011 * s, 0.003, 0.009 * s], { color: toneHex(CLAY_A, -0.16), materialType: MAT_EARTH, nu: 6, nv: 4, plumMask: 0.1, rot: [SLOPE, 0, 0] });
        for (let k = 0; k < 4; k++) {
          const toe = onTile(x + (k - 1.5) * 0.009 * s, z - 0.016 * s + Math.abs(k - 1.5) * 0.004);
          orb(g, toe, [0.0045 * s, 0.0025, 0.0055 * s], { color: toneHex(CLAY_A, -0.16), materialType: MAT_EARTH, nu: 5, nv: 3, plumMask: 0.1, rot: [SLOPE, 0, 0] });
        }
      }

      // two rafters, propped on a billet at their heads, and the batten the upper tile beds on
      const RAFT = 0.6;
      for (const sx of [-1, 1] as const) {
        const mid = roof(sx * 0.085, RAFT / 2 - 0.02, -0.016);
        g.box(0.034, 0.03, RAFT, 0.005, { color: g.tone(PAL.oak, 0.04), topColor: PAL.ash, materialType: MAT_WOOD_Z, pos: mid, rot: [SLOPE, 0, 0], plumMask: 0.3 });
      }
      const battenAt = roof(0, LEN - LAP + LEN - 0.05, T / 2);
      g.box(0.3, T, 0.03, 0.004, { color: g.tone(PAL.ash, 0.04), materialType: MAT_ORGANIC, pos: battenAt, rot: [SLOPE, 0, 0], plumMask: 0.3 });
      const propD = 0.5;
      const propR = (propD * sn - 0.001) / 2;
      const grain = endGrain(PAL.ash, SAPWOOD, 4, 2);
      const BARK = col(PAL.walnut);
      const BARK_L = col(PAL.oak);
      billet(g, {
        outline: (u) => {
          const t = u * TAU;
          const r = propR * (1 + 0.06 * Math.sin(t * 3 + 1));
          return [Math.cos(t) * r, Math.sin(t) * r];
        },
        us: even(12),
        length: 0.3,
        rows: 4,
        arris: 0.006,
        color: PAL.walnut,
        materialType: MAT_WOOD_Z,
        pos: [0, propR, 0.24 - propD * cs - 0.012],
        rot: [0, Math.PI / 2, 0],
        plumMask: 0.3,
        paint: (u, z) => BARK.clone().lerp(BARK_L, 0.7 * ringNoise(u * TAU, 4, z * 20, 5)),
        endRings: 4,
        endPaint: (u, r) => grain(u, r),
      });
    },
  },

  // Three oak baulks squared with the adze, seasoned grey on their upper faces, lashed for the wagon and
  // laid on two bearers: boxed hearts, checks opening from the pith, a little wane left on one arris.
  oak_timber_bundle: {
    view: { yaw: 0.72, pitch: 0.4 },
    build: (g) => {
      const BEAR = 0.03;
      const beams: readonly { x: number; y: number; z: number; hw: number; hh: number; len: number; yaw: number; checks: number[]; pith: XY; wane: number; tone: string }[] = [
        { x: -0.063, y: BEAR + 0.055, z: 0.01, hw: 0.06, hh: 0.055, len: 0.5, yaw: 0.02, checks: [0.02, 0.36, 0.7], pith: [0.008, 0.004], wane: -1, tone: PAL.oak },
        { x: 0.058, y: BEAR + 0.055, z: -0.02, hw: 0.056, hh: 0.055, len: 0.46, yaw: -0.025, checks: [0.2, 0.58], pith: [-0.012, -0.008], wane: -1, tone: toneHex(PAL.oak, 0.04, 0.01) },
        { x: -0.004, y: BEAR + 0.11 + 0.054, z: 0.025, hw: 0.061, hh: 0.053, len: 0.52, yaw: 0.012, checks: [0.27, 0.8, 0.52], pith: [0.004, -0.012], wane: 0.375, tone: toneHex(PAL.oak, -0.03, -0.005) },
      ];
      const GREY = col(WEATHERED);
      const SAP = col(SAPWOOD);
      const CRACK = col(PAL.walnut).multiplyScalar(0.5);
      beams.forEach((b, bi) => {
        const us = even(16);
        for (const c of b.checks) us.push(c - 0.006, c, c + 0.006);
        us.sort((p, q) => p - q);
        const isCheck = (u: number): boolean => b.checks.some((c) => Math.abs(u - c) < 1e-6);
        const WOOD = col(b.tone);
        const LIGHT = col(toneHex(b.tone, 0.1, 0.01));
        const DEEP = col(toneHex(b.tone, -0.08));
        const phase = [0.3, 1.9, 0.9, 2.6].map((p) => p + bi * 1.3);
        const faceOf = (u: number): number => Math.floor(u * 4 + 0.5) % 4;
        // the adze took the face down in scoops a hand long: hollow in the middle, a ridge between
        const scoop = (u: number, z: number): number => Math.abs(Math.sin((z * Math.PI) / 0.074 + phase[faceOf(u)] + 0.5 * Math.sin(u * TAU * 4)));
        const waneAt = (u: number, z: number): number => (b.wane < 0 ? 0 : Math.exp(-Math.pow(angDiff(u * TAU, b.wane * TAU) / 0.3, 2)) * smoothstep(-0.2, 0.05, z));
        const grain = endGrain(toneHex(b.tone, 0.07), SAPWOOD, 7, 4 + bi);
        billet(g, {
          outline: squared(b.hw, b.hh, 12),
          us,
          length: b.len,
          rows: 34,
          arris: 0.005,
          arrisScale: 0.955,
          swell: (u, z) => 1 - 0.045 * scoop(u, z) - 0.13 * waneAt(u, z) - (isCheck(u) ? 0.035 * (1 - smoothstep(0.02, 0.2, b.len / 2 - Math.abs(z))) : 0),
          endShape: (x, y, e) => e * (x * 0.05 * (bi - 1) + y * 0.04),
          color: b.tone,
          materialType: MAT_WOOD_Z,
          pos: [b.x, b.y, b.z],
          rot: [0, b.yaw, 0],
          plumMask: 0.3,
          paint: (u, z) => {
            const sc = scoop(u, z);
            const c = WOOD.clone().lerp(DEEP, sc * 0.45).lerp(LIGHT, Math.pow(1 - sc, 4) * 0.6);
            // weather has silvered what faced the sky; the ends have dried pale
            if (faceOf(u) === 1) c.lerp(GREY, 0.42 + 0.2 * vnoise(z * 14, bi, 5));
            c.lerp(GREY, 0.3 * (1 - smoothstep(0, 0.05, b.len / 2 - Math.abs(z))));
            c.lerp(SAP, clamp(waneAt(u, z) * 1.3, 0, 0.85));
            if (isCheck(u)) c.lerp(CRACK, 0.9 * (1 - smoothstep(0.03, 0.22, b.len / 2 - Math.abs(z))));
            return c;
          },
          crease: (u, z) => -0.3 * scoop(u, z) - (isCheck(u) ? 0.7 * (1 - smoothstep(0.03, 0.22, b.len / 2 - Math.abs(z))) : 0),
          bevel: (u, z) => 0.55 * Math.pow(1 - scoop(u, z), 4),
          endRings: 7,
          pith: b.pith,
          endPaint: (u, r) => {
            const c = grain(u, r);
            return isCheck(u) && r > 0.12 ? c.lerp(CRACK, 0.92) : c;
          },
          endCrease: (u, r) => (isCheck(u) && r > 0.12 ? -0.85 : 0),
          endSink: (u, r) => (isCheck(u) ? 0.012 * Math.sin(Math.PI * clamp(r, 0, 1)) : 0),
        });
      });
      // bearers: two offcuts with the bark still on
      const BARK = col(PAL.walnut);
      const BARK_L = col(PAL.oak);
      for (const z of [-0.185, 0.19]) {
        const grain = endGrain(PAL.ash, SAPWOOD, 3, 9);
        billet(g, {
          outline: (u) => {
            const t = u * TAU;
            const s = Math.sin(t);
            // a half-round slab: bark side down
            return [Math.cos(t) * 0.027, s > 0 ? Math.min(s * 0.03, BEAR / 2) : s * (BEAR / 2)];
          },
          us: even(12),
          length: 0.31,
          rows: 4,
          color: PAL.walnut,
          materialType: MAT_WOOD_Z,
          pos: [0, BEAR / 2, z],
          rot: [0, Math.PI / 2 + (z > 0 ? 0.05 : -0.04), 0],
          plumMask: 0.4,
          paint: (u, zz) => (Math.sin(u * TAU) > 0.3 ? col(PAL.ash) : BARK.clone().lerp(BARK_L, 0.6 * ringNoise(u * TAU, 4, zz * 20, 3))),
          endRings: 3,
          endPaint: (u, r) => grain(u, r),
        });
      }
      // two lashings of hemp, two turns each, hauled tight over the top baulk and knotted
      const RR = 0.0085;
      const outline: XY[] = [
        [-0.123, BEAR],
        [0.114, BEAR],
        [0.114, BEAR + 0.11],
        [0.057, BEAR + 0.217],
        [-0.065, BEAR + 0.217],
        [-0.123, BEAR + 0.11],
      ];
      for (const z0 of [-0.105, 0.11]) {
        for (const dz of [0, 0.019]) {
          const loop = hug(outline, RR * 0.85, 0.02).map(([x, y], i): V3 => [x, y, z0 + dz + 0.004 * Math.sin(i * 1.3 + z0 * 20)]);
          rope(g, loop, RR, { color: toneHex(PAL.hemp, -0.08), strands: 3, across: 2, closed: true, lay: 3, rowsPerTurn: 7, dirt: (_t, p) => 0.5 * (1 - smoothstep(0.03, 0.09, p.y)) });
        }
        knot(g, [-0.03, BEAR + 0.217 + RR * 2.2, z0 + 0.01], 0.014, PAL.hemp, MAT_HAIR, [
          [
            [-0.065, BEAR + 0.24, z0 + 0.035],
            [-0.1, BEAR + 0.2, z0 + 0.05],
          ],
          [
            [0.0, BEAR + 0.245, z0 - 0.02],
            [0.035, BEAR + 0.228, z0 - 0.04],
          ],
        ]);
      }
    },
  },

  // Bridge spikes from the legion's forge: square shanks drawn to a point, heads struck four-faced, a
  // sheaf of them bound twice with rawhide, three loose where the bundle was broken into.
  iron_nails_bundle: {
    view: { yaw: -0.5, pitch: 0.42 },
    build: (g) => {
      const LEN = 0.4;
      const SHANK = 0.02;
      const HEAD = 0.044;
      // the sheaf lies along X, heads to +X and propped on a loose nail
      const TILT = 0.2;
      const base: V3 = [-0.2, 0.012, 0];
      const axis = new THREE.Vector3(Math.cos(TILT), Math.sin(TILT), 0);
      const up = new THREE.Vector3(-Math.sin(TILT), Math.cos(TILT), 0);
      const side = new THREE.Vector3(0, 0, 1);
      const rowsOf = [[-0.5, 0.5], [0]];
      let k = 0;
      rowsOf.forEach((row, ri) => {
        for (const cx of row) {
          const cyy = ri * 0.866 + 0.55;
          // close at the points, spread at the heads, and no two heads quite level
          const tipS = 0.03;
          const headS = 0.062;
          const stagger = ((k * 37) % 5) * 0.012 - 0.02;
          const tip: V3 = [base[0] + axis.x * stagger + up.x * cyy * tipS + side.x * cx * tipS, base[1] + axis.y * stagger + up.y * cyy * tipS, base[2] + cx * tipS];
          const headP = new THREE.Vector3(base[0], base[1], base[2]).addScaledVector(axis, LEN + stagger).addScaledVector(up, cyy * headS).addScaledVector(side, cx * headS);
          const dir: V3 = [headP.x - tip[0], headP.y - tip[1], headP.z - tip[2]];
          nail(g, tip, dir, LEN, SHANK, HEAD, k * 0.9 + 0.4, ((k % 3) - 1) * 0.004);
          k++;
        }
      });
      // rawhide bindings round the sheaf, shrunk on wet
      for (const [s, rad] of [
        [0.3, 0.052],
        [0.62, 0.07],
      ] as const) {
        const c = new THREE.Vector3(base[0], base[1], base[2]).addScaledVector(axis, LEN * s).addScaledVector(up, 1.0 * lerp(0.03, 0.062, s));
        for (const off of [-0.008, 0.008]) {
          const loop: V3[] = [];
          for (let i = 0; i < 10; i++) {
            const a = (i / 10) * TAU;
            const r = rad * (1 + 0.06 * Math.cos(a * 6));
            loop.push([c.x + axis.x * off + up.x * Math.cos(a) * r, c.y + axis.y * off + up.y * Math.cos(a) * r, c.z + Math.sin(a) * r]);
          }
          rope(g, loop, 0.0105, { color: "#6f4a34", strands: 2, across: 3, closed: true, lay: 2.6, mat: MAT_LEATHER, bite: 0.6 });
        }
        knot(g, [c.x + up.x * rad * 1.1, c.y + up.y * rad * 1.1, c.z + 0.012], 0.017, "#6f4a34", MAT_LEATHER, [
          [
            [c.x + 0.02, c.y + rad * 1.25, c.z + 0.04],
            [c.x + 0.03, c.y + rad * 0.7, c.z + 0.068],
          ],
          [
            [c.x - 0.022, c.y + rad * 1.3, c.z + 0.03],
            [c.x - 0.045, c.y + rad * 0.9, c.z + 0.055],
          ],
        ]);
      }
      // loose nails: one under the heads, two fallen in front, each lying on its head's edge and its point
      nail(g, [0.165, 0.004, -0.2], [-0.03, 0.05, 0.4], LEN * 0.98, SHANK, HEAD, 0.3, 0.004);
      nail(g, [-0.19, 0.004, 0.115], [0.4, 0.04, 0.07], LEN * 0.95, SHANK, HEAD, 1.1, -0.005);
      nail(g, [-0.07, 0.004, 0.21], [0.36, 0.035, -0.09], LEN * 0.9, SHANK, HEAD * 0.95, 2.0, 0.003);
    },
  },

  // Oak charcoal for the forges in the burners' coarse jute sack: slumped and open, the mouth rolled down
  // in a cuff and corded, the side seam stitched, coal dust ground into the weave, lumps heaped in the
  // mouth and a few that spilled at its foot.
  charcoal_sack: {
    view: { yaw: 0.5, pitch: 0.36 },
    build: (g) => {
      const JUTE = "#988262";
      const JUTE_D = "#7a6544";
      const JUTE_L = "#bea980";
      const DUST = col(COAL);
      const BODY: readonly XY[] = [
        [0, 0.0],
        [0.1, 0.004],
        [0.165, 0.035],
        [0.2, 0.13],
        [0.19, 0.25],
        [0.165, 0.335],
        [0.15, 0.38],
      ];
      const bodyR = (y: number): number => {
        for (let i = 0; i < BODY.length - 1; i++) if (y <= BODY[i + 1][1]) return lerp(BODY[i][0], BODY[i + 1][0], clamp((y - BODY[i][1]) / (BODY[i + 1][1] - BODY[i][1] || 1), 0, 1));
        return BODY[BODY.length - 1][0];
      };
      const WARP = 24;
      const CUFF_Y = 0.38;
      turned(g, BODY, {
        color: JUTE,
        materialType: MAT_HAIR,
        segs: 72,
        rows: 34,
        wobble: 0.035,
        plumMask: 0.25,
        // coarse sacking: raised warp threads up the bag and weft threads across it
        relief: (v, th) => (v > 0.04 ? 0.0075 * (Math.max(0, Math.sin(th * WARP)) * 0.8 + Math.max(0, Math.sin(v * 110)) * 0.7) + 0.02 * Math.cos(th - 0.8) * Math.sin(Math.PI * v) : 0),
        paint: (v, th, y) => {
          const c = col(JUTE).lerp(col(JUTE_D), 0.7 * (Math.sin(th * WARP) > 0.2 ? 0 : 1) * (0.5 + 0.5 * Math.sin(v * 110)));
          c.lerp(col(JUTE_L), 0.35 * smoothstep(0.45, 0.7, ringNoise(th, 3, y * 6, 5)));
          // coal dust: dense at the foot and under the mouth, in patches between
          const dust = 0.15 + 0.6 * (1 - smoothstep(0.03, 0.14, y)) + 0.5 * smoothstep(0.3, 0.37, y) + 0.6 * smoothstep(0.55, 0.75, ringNoise(th, 2, y * 6, 9));
          return c.lerp(DUST, clamp(dust, 0, 0.8));
        },
        crease: (v) => (v < 0.06 ? -0.4 : 0),
      });
      // the mouth rolled down over the sack's own shoulder
      turned(
        g,
        [
          [0.15, CUFF_Y - 0.01],
          [0.17, CUFF_Y + 0.004],
          [0.188, CUFF_Y + 0.026],
          [0.178, CUFF_Y + 0.052],
          [0.156, CUFF_Y + 0.048],
        ],
        { color: JUTE, materialType: MAT_HAIR, segs: 48, rows: 8, wobble: 0.02, thickness: 0.01, innerColor: JUTE_D, plumMask: 0.25, relief: (_v, th) => 0.003 * Math.max(0, Math.sin(th * 18)), paint: (v, th, y) => col(JUTE_L).lerp(DUST, 0.45 * smoothstep(0.5, 0.9, ringNoise(th, 4, y * 20, 2)) + 0.3 * (1 - v)) }
      );
      // the cord that ties the roll: wound once, knotted at the front, tails hanging
      const loop: V3[] = [];
      for (let i = 0; i <= 20; i++) {
        const a = (i / 20) * TAU;
        loop.push([Math.sin(a) * (bodyR(CUFF_Y - 0.012) + 0.007), CUFF_Y - 0.012, Math.cos(a) * (bodyR(CUFF_Y - 0.012) + 0.007)]);
      }
      rope(g, loop, 0.0085, { color: "#6a5334", strands: 2, across: 3, lay: 2.4, rowsPerTurn: 8, mat: MAT_HAIR, bite: 0.7 });
      knot(g, [0, CUFF_Y - 0.012, bodyR(CUFF_Y - 0.012) + 0.012], 0.014, "#6a5334", MAT_HAIR, [
        [
          [0.012, CUFF_Y - 0.04, bodyR(CUFF_Y - 0.04) + 0.02],
          [0.03, CUFF_Y - 0.085, bodyR(CUFF_Y - 0.085) + 0.025],
        ],
        [
          [-0.014, CUFF_Y - 0.03, bodyR(CUFF_Y - 0.03) + 0.02],
          [-0.026, CUFF_Y - 0.07, bodyR(CUFF_Y - 0.07) + 0.03],
        ],
      ]);
      // the side seam, a dark waxed thread with its stitches
      const SA = 2.2;
      const seam: V3[] = [];
      for (let i = 0; i <= 12; i++) {
        const y = 0.04 + (i / 12) * 0.28;
        seam.push([Math.sin(SA) * (bodyR(y) + 0.004), y, Math.cos(SA) * (bodyR(y) + 0.004)]);
      }
      g.cord(seam, 0.0045, { color: "#3a2f22", materialType: MAT_HAIR, segs: 24, sides: 5, plumMask: 0.2 });
      for (let i = 0; i < 10; i++) {
        const y = 0.05 + i * 0.03;
        g.slab(0.026, 0.004, 0.005, { color: "#3a2f22", materialType: MAT_HAIR, pos: [Math.sin(SA) * (bodyR(y) + 0.006), y, Math.cos(SA) * (bodyR(y) + 0.006)], rot: [0, SA + Math.PI / 2, 0.5], plumMask: 0.2 });
      }
      // the load: a bed of small stuff, then the lumps heaped out of the mouth
      const TOP = CUFF_Y + 0.045;
      turned(
        g,
        [
          [0.15, TOP - 0.03],
          [0.13, TOP + 0.01],
          [0.08, TOP + 0.06],
          [0, TOP + 0.08],
        ],
        { color: COAL, materialType: MAT_EARTH, segs: 22, rows: 6, wobble: 0.05, plumMask: 0.15, relief: (v, th) => 0.012 * (ringNoise(th, 6, v * 5, 3) - 0.5), paint: (v, th) => col(COAL).lerp(col(COAL_BLOOM), 0.7 * smoothstep(0.4, 0.8, ringNoise(th, 8, v * 6, 7))) }
      );
      const N = 22;
      for (let i = 0; i < N; i++) {
        const a = i * 2.4 + 0.4;
        const rho = 0.15 * 0.9 * Math.sqrt((i + 0.4) / N);
        const y = TOP + 0.02 + 0.1 * (1 - Math.pow(rho / 0.16, 2)) + 0.012 * g.rnd();
        const lean = 0.5 * (g.rnd() - 0.3);
        const b = a + 1.2 + g.rnd() * 1.6;
        coal(g, [Math.sin(a) * rho, y, Math.cos(a) * rho], [Math.sin(b), lean, Math.cos(b)], 0.085 + 0.045 * g.rnd(), 0.032 + 0.014 * g.rnd(), i + 1);
      }
      // three that spilled at its foot
      coal(g, [-0.2, 0.04, 0.2], [0.8, 0.05, 0.5], 0.1, 0.034, 31);
      coal(g, [-0.02, 0.036, 0.3], [0.3, 0.0, -0.9], 0.07, 0.03, 32);
      coal(g, [0.17, 0.034, 0.25], [0.9, 0.1, 0.2], 0.085, 0.027, 33);
    },
  },

  // The corn-measure of the annona: oak staves bound in three bronze hoops on three feet, the iron cross
  // that the strickle rides on set in its mouth, struck level and a little over, its strickle leant on it.
  grain_modius: {
    view: { yaw: 0.5, pitch: 0.5 },
    build: (g) => {
      const Y0 = 0.03;
      const Y1 = 0.3;
      const rAt = (y: number): number => lerp(0.162, 0.14, (y - Y0) / (Y1 - Y0));
      const STAVES = 14;
      const WOOD = col(PAL.oak);
      const WOOD_L = col(PAL.ash);
      const WOOD_D = col(PAL.oakDark);
      turned(
        g,
        [
          [rAt(Y0) - 0.004, Y0],
          [rAt(Y0), Y0 + 0.004],
          [rAt(0.17), 0.17],
          [rAt(Y1), Y1],
        ],
        {
          color: PAL.oak,
          materialType: MAT_ORGANIC,
          segs: STAVES * 4,
          rows: 14,
          wobble: 0.003,
          thickness: 0.012,
          innerColor: PAL.oakDark,
          plumMask: 0.3,
          // staves are flat across, so the measure is faceted; each its own board
          relief: (_v, th) => -0.003 * Math.pow(Math.abs(Math.sin((th / TAU) * STAVES * Math.PI)), 0.5),
          paint: (_v, th, y) => {
            const a = ((th / TAU) * STAVES + 100) % STAVES;
            const i = Math.floor(a);
            const f = a - i;
            const c = WOOD.clone().lerp(vnoise(i * 3.1, 5, 5) > 0.5 ? WOOD_L : WOOD_D, 0.25 + 0.5 * vnoise(i * 1.7, 9, 6));
            c.multiplyScalar(1 + 0.05 * Math.sin(y * 80 + i * 2.1));
            // handled dark below the rim hoop, scuffed pale near the foot
            c.lerp(WOOD_D, 0.35 * smoothstep(0.2, 0.27, y)).lerp(WOOD_L, 0.25 * (1 - smoothstep(0.04, 0.1, y)));
            return f < 0.08 || f > 0.92 ? c.multiplyScalar(0.55) : c;
          },
          crease: (_v, th) => -0.5 * Math.pow(Math.abs(Math.cos((th / TAU) * STAVES * Math.PI)), 14),
        }
      );
      // hoops of bronze strap, riveted where they lap; the rim hoop turned over the staves' ends
      for (const [y, h, lip] of [
        [0.058, 0.03, 0],
        [0.168, 0.022, 0],
        [0.289, 0.03, 1],
      ] as const) {
        const r = rAt(y) + 0.002;
        turned(
          g,
          lip
            ? [
                [r, y - h / 2],
                [r + 0.005, y - h / 2 + 0.004],
                [r + 0.005, y + h / 2 - 0.002],
                [r + 0.001, y + h / 2 + 0.003],
                [r - 0.013, y + h / 2 + 0.003],
              ]
            : [
                [r, y - h / 2],
                [r + 0.005, y - h / 2 + 0.004],
                [r + 0.005, y + h / 2 - 0.004],
                [r, y + h / 2],
              ],
          { color: g.tone(PAL.bronze, 0.03), topColor: PAL.bronzeBright, bottomColor: PAL.bronzeDark, materialType: MAT_BRONZE, segs: 40, rows: lip ? 8 : 6, smooth: false, wobble: 0.002, plumMask: 0.2, crease: (v) => (v < 0.12 || v > 0.9 ? -0.5 : 0) }
        );
        for (let k = 0; k < 7; k++) {
          const a = (k / 7) * TAU + y * 9;
          g.rivet([Math.sin(a) * (r + 0.005), y, Math.cos(a) * (r + 0.005)], [Math.sin(a), 0, Math.cos(a)], 0.0065, { color: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.1 });
        }
      }
      // three cast feet
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * TAU + 0.5;
        g.box(0.05, 0.036, 0.04, 0.008, { color: g.tone(PAL.bronze, 0.03), topColor: PAL.bronzeBright, bottomColor: PAL.bronzeDark, materialType: MAT_BRONZE, pos: [Math.sin(a) * 0.138, 0.018, Math.cos(a) * 0.138], rot: [0, a, 0], plumMask: 0.3, taper: { bottomScaleX: 0.75, bottomScaleZ: 0.8 }, bottomCreaseAO: 0.4 });
      }
      // the plate with the prefect's certificate of the measure
      g.box(0.1, 0.05, 0.006, 0.002, { color: PAL.brass, topColor: PAL.brassBright, materialType: MAT_BRONZE, pos: [0, 0.112, rAt(0.112) + 0.001], plumMask: 0.2, bevelBoost: 1.3 });
      for (const sx of [-1, 1] as const) g.rivet([sx * 0.04, 0.112, rAt(0.112) + 0.004], [0, 0, 1], 0.005, { color: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.1 });
      for (const [dy, wd] of [
        [0.012, 0.06],
        [0, 0.066],
        [-0.012, 0.044],
      ] as const) {
        g.slab(wd, 0.0035, 0.002, { color: PAL.bronzeDark, materialType: MAT_BRONZE, pos: [0, 0.112 + dy, rAt(0.112) + 0.0045], plumMask: 0.1 });
      }
      // wheat: struck level with the cross and left a little proud in the middle
      const GOLD = col(ITEM_PAL.wheat);
      const GOLD_D = col(ITEM_PAL.wheatDark);
      const GOLD_L = col(toneHex(ITEM_PAL.wheat, 0.08));
      turned(
        g,
        [
          [0.129, Y1 - 0.016],
          [0.115, Y1 - 0.008],
          [0.07, Y1 + 0.004],
          [0, Y1 + 0.01],
        ],
        {
          color: ITEM_PAL.wheat,
          materialType: MAT_HAIR,
          segs: 30,
          rows: 9,
          wobble: 0.02,
          plumMask: 0.15,
          relief: (v, th) => 0.006 * (ringNoise(th, 7, v * 8, 2) - 0.5),
          paint: (v, th) => GOLD.clone().lerp(ringNoise(th, 17, v * 21, 3) > 0.5 ? GOLD_D : GOLD_L, 0.55 * Math.abs(ringNoise(th, 23, v * 27, 8) - 0.5) * 2),
        }
      );
      const kernel = (p: V3, a: number, tilt: number): void => {
        orb(g, p, [0.0042, 0.0036, 0.0085], { color: g.tone(ITEM_PAL.wheat, 0.06), bottomColor: ITEM_PAL.wheatDark, materialType: MAT_HAIR, nu: 5, nv: 3, plumMask: 0.1, rot: [tilt, a, 0] });
      };
      for (let i = 0; i < 46; i++) {
        const a = i * 2.4;
        const rho = 0.122 * Math.sqrt((i + 0.5) / 46);
        kernel([Math.sin(a) * rho, Y1 - 0.011 + 0.021 * (1 - Math.pow(rho / 0.125, 1.6)) + 0.002, Math.cos(a) * rho], a * 1.7 + g.rnd() * 3, (g.rnd() - 0.5) * 0.8);
      }
      // the iron cross: four arms hooked over the rim, forge-welded to a boss
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * TAU + 0.62;
        const dx = Math.sin(a);
        const dz = Math.cos(a);
        const tone = g.tone(PAL.ironDark, 0.03);
        g.box(0.016, 0.009, 0.142, 0.003, { color: tone, topColor: PAL.iron, materialType: MAT_METAL, pos: [dx * 0.074, Y1 + 0.008, dz * 0.074], rot: [0, a, 0], plumMask: 0.15, bevelBoost: 1.3 });
        g.box(0.016, 0.03, 0.008, 0.003, { color: tone, materialType: MAT_METAL, pos: [dx * 0.148, Y1 - 0.004, dz * 0.148], rot: [0, a, 0], plumMask: 0.15, bevelBoost: 1.2 });
        g.rivet([dx * 0.153, Y1 - 0.008, dz * 0.153], [dx, 0, dz], 0.005, { color: PAL.iron, materialType: MAT_METAL, plumMask: 0.1 });
      }
      g.rivet([0, Y1 + 0.011, 0], [0, 1, 0], 0.018, { color: PAL.iron, topColor: PAL.ironBright, materialType: MAT_METAL, plumMask: 0.1, height: 0.012 });
      // the strickle, worn hollow along its striking edge, leant against the measure
      const lean = new THREE.Euler(0.38, 0.5, 1.02);
      g.blade({
        color: PAL.ash,
        materialType: MAT_ORGANIC,
        segs: 10,
        section: "backed",
        plumMask: 0.2,
        frame: (t) => {
          const v = new THREE.Vector3(lerp(-0.2, 0.2, t), 0, 0).applyEuler(lean);
          const wv = new THREE.Vector3(0, 1, 0).applyEuler(lean);
          const tv = new THREE.Vector3(0, 0, 1).applyEuler(lean);
          return { c: [v.x - 0.165, v.y + 0.19, v.z + 0.14], w: [wv.x, wv.y, wv.z], th: [tv.x, tv.y, tv.z] };
        },
        halfWidth: (t) => 0.024 - 0.005 * Math.sin(Math.PI * clamp((t - 0.1) / 0.8, 0, 1)) - (t > 0.86 ? 0.008 : 0),
        halfThick: () => 0.006,
        edgeBevel: 0.6,
        paint: (t, ww) => col(PAL.ash).lerp(col(PAL.ashBright), clamp(ww, 0, 1) * 0.6).lerp(col(PAL.oak), t > 0.86 ? 0.5 : 0.15 * vnoise(t * 8, 1, 3)),
      });
      // what the strickle swept off
      for (let i = 0; i < 16; i++) {
        const a = 0.2 + g.rnd() * 1.9 - 1.6;
        const r = 0.19 + g.rnd() * 0.07;
        kernel([-Math.cos(a) * r * 0.9 - 0.02, 0.004, Math.sin(a) * r + 0.06], g.rnd() * 6, 0);
      }
    },
  },

  // A bale of raw Sabine fleece, corded three ways and bulging between the cords: cream where it is
  // clean, yellow with grease, grey at the weathered tips, a tuft pulled out to judge the staple.
  wool_fleece_bale: {
    view: { yaw: 0.6, pitch: 0.44 },
    build: (g) => {
      const A = 0.25;
      const B = 0.135;
      const C = 0.165;
      const E = 3.6;
      const XC = 0.105;
      const RR = 0.0085;
      const BITE = 0.032;
      const CREAM = col(FLEECE);
      const SHADE = col(FLEECE_SHADE);
      const GREASE = col(LANOLIN);
      const GREY = col(ITEM_PAL.woolGrey);
      const groove = (x: number, z: number): number => Math.max(Math.exp(-Math.pow((Math.abs(x) - XC) / 0.022, 2)), Math.exp(-Math.pow(z / 0.022, 2)));
      const locks = (x: number, y: number, z: number): number => noise3(x * 30, y * 30, z * 30, 4);
      const o = new THREE.Vector3();
      cubed(
        g,
        [evenLines(30), evenLines(14), evenLines(18)],
        (q, out) => {
          const s = Math.pow(Math.pow(Math.abs(q.x), E) + Math.pow(Math.abs(q.y), E) + Math.pow(Math.abs(q.z), E), -1 / E);
          const x = q.x * A * s;
          const y = q.y * B * s;
          const z = q.z * C * s;
          // outward, near enough: the gradient of the bale's own shape
          o.set((Math.sign(x) * Math.pow(Math.abs(x / A), E - 1)) / A, (Math.sign(y) * Math.pow(Math.abs(y / B), E - 1)) / B, (Math.sign(z) * Math.pow(Math.abs(z / C), E - 1)) / C);
          o.multiplyScalar(1 / (o.length() || 1));
          const gr = groove(x, z);
          const push = -BITE * gr + (1 - gr) * (0.03 * (locks(x, y, z) - 0.35) + 0.01 * (noise3(x * 52, y * 52, z * 52, 9) - 0.5));
          out.set(x + o.x * push, Math.max(y + o.y * push, -B * 0.9), z + o.z * push);
        },
        {
          color: FLEECE,
          materialType: MAT_HAIR,
          pos: [0, B * 0.9, 0],
          plumMask: 0.12,
          brushStrength: 1,
          paint: (_q, p) => {
            const l = locks(p.x, p.y, p.z);
            const gr = groove(p.x, p.z);
            const c = CREAM.clone().lerp(col("#a8966f"), clamp(0.95 - l * 1.7, 0, 0.8));
            // each lock darkens toward its weathered tip
            c.lerp(col("#8c7a58"), 0.65 * smoothstep(0.62, 0.82, l));
            // the underside is yellow with lanolin
            c.lerp(GREASE, 0.85 * (1 - smoothstep(-B * 0.9, -B * 0.1, p.y)));
            // grease yellows the staple in slow patches; the weathered tips are grey; the ground side is soiled
            c.lerp(GREASE, 0.55 * smoothstep(0.42, 0.7, noise3(p.x * 6, p.y * 6, p.z * 6, 2)));
            c.lerp(GREY, 0.45 * smoothstep(0.55, 0.8, noise3(p.x * 34, p.y * 34, p.z * 34, 11)) * smoothstep(0.45, 0.75, l));
            return c.lerp(col("#8c7a58"), gr * 0.6);
          },
          crease: (_q, p) => -0.5 * groove(p.x, p.z) - 0.35 * smoothstep(0.42, 0.2, locks(p.x, p.y, p.z)),
          bevel: (_q, p) => 0.1 + 0.5 * smoothstep(0.55, 0.8, locks(p.x, p.y, p.z)),
        }
      );
      const cy = B * 0.9;
      // two cords round the girth
      for (const sx of [-1, 1] as const) {
        const loop: V3[] = [];
        for (let i = 0; i < 20; i++) {
          const a = (i / 20) * TAU;
          const r = Math.pow((1 - Math.pow(XC / A, E)) / (Math.pow(Math.abs(Math.sin(a)) / B, E) + Math.pow(Math.abs(Math.cos(a)) / C, E)), 1 / E);
          const k = (r - BITE * 0.9 + RR * 0.6) / r;
          loop.push([sx * XC, Math.max(cy + Math.sin(a) * r * k, RR * 0.6), Math.cos(a) * r * k]);
        }
        rope(g, loop, RR, { color: toneHex(PAL.hemp, -0.08), strands: 3, across: 2, closed: true, lay: 3, rowsPerTurn: 7, dirt: (_t, p) => 0.4 * (1 - smoothstep(0.02, 0.08, p.y)) });
      }
      // one the long way, over the other two
      const long: V3[] = [];
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * TAU;
        const r = Math.pow(Math.pow(Math.abs(Math.cos(a)) / A, E) + Math.pow(Math.abs(Math.sin(a)) / B, E), -1 / E);
        const x = Math.cos(a) * r;
        const over = RR * 1.7 * Math.exp(-Math.pow((Math.abs(x) - XC) / 0.02, 2));
        const k = (r - BITE * 0.9 + RR * 0.6 + over) / r;
        long.push([x * k, Math.max(cy + Math.sin(a) * r * k, RR * 0.6), 0.003 * Math.sin(a * 3)]);
      }
      rope(g, long, RR, { color: toneHex(PAL.hemp, -0.03), strands: 3, across: 2, closed: true, lay: 3, rowsPerTurn: 7, dirt: (_t, p) => 0.4 * (1 - smoothstep(0.02, 0.08, p.y)) });
      knot(g, [XC + 0.004, cy + B * 0.9 - BITE + RR * 3, 0.004], 0.014, PAL.hemp, MAT_HAIR, [
        [
          [XC + 0.035, cy + B * 0.9 + 0.012, 0.03],
          [XC + 0.06, cy + B * 0.86, 0.05],
        ],
        [
          [XC - 0.02, cy + B * 0.9 + 0.014, 0.035],
          [XC - 0.03, cy + B * 0.88, 0.062],
        ],
      ]);
      // the sample: a tuft teased out at the end, and one dropped
      const tuft = (p: V3, r: V3, seed: number): void => {
        orb(g, p, r, {
          color: FLEECE,
          materialType: MAT_HAIR,
          nu: 12,
          nv: 8,
          plumMask: 0.12,
          sit: p[1] < 0.04 ? 0.7 : undefined,
          bump: (th, ph) => 0.3 * (ringNoise(th, 3, ph * 4, seed) - 0.4) + 0.12 * Math.sin(th * 5 + ph * 7),
          paint: (th, ph) => CREAM.clone().lerp(SHADE, 0.6 * ringNoise(th, 4, ph * 5, seed + 1)).lerp(GREY, 0.3 * smoothstep(0.7, 1, ph)),
          crease: (th, ph) => -0.35 * smoothstep(0.5, 0.2, ringNoise(th, 3, ph * 4, seed)),
        });
      };
      tuft([-A - 0.012, cy + 0.02, 0.05], [0.04, 0.034, 0.045], 3);
      tuft([-A - 0.055, 0.022, 0.11], [0.045, 0.03, 0.04], 7);
    },
  },

  // Oak-bark leather from the tanneries across the river: one hide spread grain side up, legs, neck and
  // all, and two more rolled flesh side out on top of it and tied with thongs.
  leather_hides: {
    view: { yaw: 0.6, pitch: 0.56 },
    build: (g) => {
      const TH = 0.011;
      const GRAIN = col(toneHex(PAL.leather, 0.02));
      const GRAIN_D = col(PAL.leatherDark);
      const GRAIN_L = col(toneHex(PAL.rawhide, -0.02));
      // the outline of a hide: a barrel of a body, four legs, a neck (+X) and the root of the tail
      const edge = (phi: number): number => {
        const c = Math.cos(phi);
        const s = Math.sin(phi);
        const body = Math.pow(Math.pow(Math.abs(c / 0.235), 2.6) + Math.pow(Math.abs(s / 0.165), 2.6), -1 / 2.6);
        const lobe = (at: number, wd: number): number => Math.exp(-Math.pow(angDiff(phi, at) / wd, 2));
        return body + 0.1 * (lobe(0.66, 0.17) + lobe(-0.66, 0.17) + lobe(Math.PI - 0.6, 0.16) + lobe(Math.PI + 0.6, 0.16)) + 0.04 * lobe(0, 0.3) + 0.022 * lobe(Math.PI, 0.12) + 0.006 * Math.sin(phi * 9 + 1) + 0.016 * (vnoise(phi * 5, 2.2, 4) - 0.5) - 0.025 * lobe(1.5, 0.07) - 0.022 * lobe(-2.2, 0.06);
      };
      const NU = 56;
      g.patch(
        NU,
        6,
        (u, v, out) => {
          const phi = u * TAU;
          const r = edge(phi) * Math.pow(v, 0.8);
          const x = Math.cos(phi) * r;
          const z = -Math.sin(phi) * r;
          // it does not lie dead flat: the edges cockle where the hide dried on the frame
          out.set(x, TH + 0.012 * v * v * (0.5 + 0.5 * Math.sin(phi * 7 + 2)) + 0.004 * vnoise(x * 14, z * 14, 3), z);
        },
        {
          color: PAL.leatherLight,
          materialType: MAT_LEATHER,
          closeU: true,
          flip: true,
          thickness: TH,
          innerColor: SUEDE_DARK,
          plumMask: 0.25,
          paint: (u, v, p) => {
            // darker along the spine, paler toward the belly edges, the rim stained by the liquor
            const c = GRAIN.clone().lerp(GRAIN_D, 0.75 * Math.exp(-Math.pow(p.z / 0.045, 2)) + 0.3 * vnoise(p.x * 9, p.z * 9, 5));
            c.lerp(GRAIN_L, 0.5 * smoothstep(0.5, 0.9, v) * (0.5 + 0.5 * vnoise(p.x * 20, p.z * 20, 8)));
            return c.lerp(GRAIN_D, 0.6 * smoothstep(0.93, 1, v));
          },
          crease: (_u, v) => -0.3 * smoothstep(0.9, 1, v),
        }
      );
      // a hide rolled flesh side out: the spiral of its edge shows the grain side within
      const rollOf = (o: { pos: V3; yaw: number; len: number; rIn: number; rOut: number; turns: number; tone: string; seed: number }): void => {
        const SK = col(o.tone);
        const SK_D = col(toneHex(o.tone, -0.09));
        const SK_L = col(toneHex(o.tone, 0.07));
        const th1 = 1.5 * Math.PI + TAU * Math.ceil(o.turns);
        const th0 = th1 - TAU * o.turns;
        const NUr = Math.round(o.turns * 18);
        g.patch(
          NUr,
          10,
          (u, v, out) => {
            const th = lerp(th0, th1, u);
            const r = lerp(o.rIn, o.rOut, u) * (1 + 0.035 * Math.sin(v * 9 + u * 5 + o.seed));
            // the ends are as ragged as the hide's own edge
            const ragged = 0.035 * (vnoise(u * 7 + o.seed, 1.3, o.seed) - 0.3) + 0.03 * Math.exp(-Math.pow((u - 0.82) / 0.1, 2));
            const x = lerp(-o.len / 2 - ragged, o.len / 2 + ragged * 0.8, v);
            out.set(x, Math.sin(th) * r, Math.cos(th) * r);
          },
          {
            color: o.tone,
            materialType: MAT_LEATHER,
            flip: true,
            thickness: TH,
            innerColor: PAL.leather,
            pos: o.pos,
            rot: [0, o.yaw, 0],
            plumMask: 0.25,
            paint: (u, v, p) => {
              // scraped pale, darker where the fleshing knife left a pass, soiled where hands roll it
              const c = SK.clone().lerp(SK_D, 0.55 * vnoise(p.x * 26 + o.seed, u * 9, o.seed + 2)).lerp(SK_L, 0.45 * smoothstep(0.5, 0.85, vnoise(p.x * 9, u * 30, o.seed + 6)));
              return c.lerp(SK_D, 0.5 * Math.max(smoothstep(0.1, 0, v), smoothstep(0.9, 1, v)));
            },
            crease: (u) => -0.25 * smoothstep(0.94, 1, u),
          }
        );
        // two thongs, each knotted on top
        const e = new THREE.Euler(0, o.yaw, 0);
        for (const sx of [-1, 1] as const) {
          const at = (x: number, y: number, z: number): V3 => {
            const v = new THREE.Vector3(x, y, z).applyEuler(e);
            return [v.x + o.pos[0], v.y + o.pos[1], v.z + o.pos[2]];
          };
          const x0 = sx * o.len * 0.27;
          const ax = new THREE.Vector3(1, 0, 0).applyEuler(e);
          g.ring(at(x0, 0, 0), [ax.x, ax.y, ax.z], o.rOut + 0.003, 0.0095, { color: g.tone(PAL.leatherDark, 0.04), materialType: MAT_LEATHER, plumMask: 0.25, sides: 6, segs: 22 });
          knot(g, at(x0, o.rOut + 0.008, 0.012), 0.015, PAL.leatherDark, MAT_LEATHER, [
            [at(x0 + 0.018, o.rOut + 0.012, 0.035), at(x0 + 0.026, o.rOut - 0.012, 0.06)],
            [at(x0 - 0.016, o.rOut + 0.014, 0.03), at(x0 - 0.03, o.rOut - 0.006, 0.052)],
          ]);
        }
      };
      rollOf({ pos: [-0.01, TH + 0.078, -0.055], yaw: 0.03, len: 0.37, rIn: 0.02, rOut: 0.075, turns: 2.75, tone: toneHex(SUEDE, 0.1, 0, 0.02), seed: 2 });
      rollOf({ pos: [0.02, TH + 0.058, 0.072], yaw: -0.09, len: 0.31, rIn: 0.016, rOut: 0.056, turns: 2.5, tone: toneHex(SUEDE, 0.05, -0.004, 0.02), seed: 7 });
    },
  },

  // A hawser for the Tiber barges coiled down flat: three strands laid up right-handed, each its own
  // yarn, tarred dark where it has lain in the bilge, the working end whipped with twine.
  hemp_rope_coil: {
    view: { yaw: 0.35, pitch: 0.62 },
    build: (g) => {
      const RR = 0.029;
      const R1 = 0.232;
      const STEP = RR * 2.02;
      const Y2 = RR + RR * 1.66;
      const pts: V3[] = [];
      const put = (th: number, r: number, y: number): void => {
        pts.push([Math.sin(th) * r, y, Math.cos(th) * r]);
      };
      const N = 18;
      // the lower flake: two turns worked inward from the back
      for (let i = 0; i <= 2 * N; i++) put(Math.PI + (i / N) * TAU, R1 - (STEP * i) / N, RR);
      // up onto it, and a turn and a half outward riding in the groove of the turns below
      for (let i = 1; i <= 1.5 * N; i++) {
        const f = i / N;
        const lift = smoothstep(0, 0.3, f);
        put(Math.PI + (2 + f) * TAU, lerp(R1 - 2 * STEP, R1 - 1.5 * STEP, lift) + STEP * Math.max(0, f - 0.3) * 0.72, lerp(RR, Y2, lift));
      }
      // the working end, thrown over the coil and down to the quay
      const rEnd = R1 - 1.5 * STEP + STEP * 1.2 * 0.72;
      pts.push([0.075, Y2 + 0.004, rEnd + 0.012], [0.135, Y2 - 0.004, rEnd + 0.05], [0.17, RR * 1.9, rEnd + 0.105], [0.182, RR * 1.05, rEnd + 0.15], [0.18, RR, rEnd + 0.185]);
      for (const p of pts) p[1] += 0.018; // lift the whole coil so the strands' lay never dips under the table
      const TAR = "#5d4a33";
      const ends = rope(g, pts, RR, {
        color: PAL.hemp,
        strands: 3,
        across: 4,
        lay: 3.3,
        rowsPerTurn: 10,
        caps: [true, false],
        dirtColor: TAR,
        // tar and bilge on the part that lay lowest, and in slow patches along it
        dirt: (t, p) => clamp(0.5 * (1 - smoothstep(RR * 0.6, RR * 2, p.y)) + 0.45 * smoothstep(0.5, 0.75, vnoise(t * 23, 2, 6)), 0, 0.75),
      });
      // the whipping: a dozen turns of tarred twine, the strands' cut ends just showing beyond it
      const end = ends[1];
      const WL = 0.06;
      const whip: [number, number][] = [[RR * 0.86, 0]];
      for (let i = 0; i < 11; i++) whip.push([RR * 0.99, (i + 0.5) * (WL / 11)], [RR * 0.9, (i + 1) * (WL / 11)]);
      g.lathe(whip, 12, { color: PAL.walnut, topColor: toneHex(PAL.walnut, 0.06), materialType: MAT_HAIR, pos: [end.p.x - end.t.x * WL * 0.8, end.p.y - end.t.y * WL * 0.8, end.p.z - end.t.z * WL * 0.8], rot: aimY([end.t.x, end.t.y, end.t.z]), plumMask: 0.2 });
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * TAU + 0.4;
        const side = new THREE.Vector3(Math.cos(a), Math.sin(a), 0).applyEuler(new THREE.Euler(...aimZ([end.t.x, end.t.y, end.t.z])));
        const from: V3 = [end.p.x + end.t.x * WL * 0.15 + side.x * RR * 0.4, Math.max(RR * 0.5, end.p.y + side.y * RR * 0.4), end.p.z + end.t.z * WL * 0.15 + side.z * RR * 0.4];
        orb(g, [from[0] + end.t.x * 0.012 + side.x * 0.006, from[1] + side.y * 0.004, from[2] + end.t.z * 0.012 + side.z * 0.006], [RR * 0.5, RR * 0.46, RR * 0.62], { color: g.tone(PAL.hemp, 0.05), bottomColor: PAL.hempDark, materialType: MAT_HAIR, nu: 7, nv: 5, plumMask: 0.2, rot: aimZ([end.t.x, end.t.y, end.t.z]), bump: (th) => 0.12 * Math.sin(th * 5) });
      }
    },
  },

  // A house key of cast bronze: a ring bow to hang it by, a turned neck, the bit cut in wards to pass the
  // lock's plates; on a knotted thong, its bow rubbed bright by the thumb.
  brass_door_key: {
    view: { yaw: 0.32, pitch: 1.02 },
    build: (g) => {
      const Y = 0.021;
      const BX = -0.165;
      const metal = (amount = 0.03): PartColorSpec => ({ color: g.tone(PAL.bronzeDark, amount), topColor: PAL.bronze, bottomColor: "#4a3b28", materialType: MAT_BRONZE, plumMask: 0.2, bevelBoost: 1.8 });
      // the bow: a stout ring, a bead at its crown
      g.ring([BX, Y, 0], [0, 1, 0], 0.062, 0.0165, { ...metal(), sides: 8, segs: 28, bottomCreaseAO: 0.3 });
      orb(g, [BX - 0.08, Y, 0], [0.016, 0.015, 0.016], { ...metal(), nu: 8, nv: 6 });
      // neck and shank, turned in one: two collars, a reel between them, the pin drilled for the lock's post
      const B = col(PAL.bronzeDark);
      const BB = col(PAL.bronze);
      const BD = col("#4a3b28");
      turned(
        g,
        [
          [0.013, 0],
          [0.021, 0.006],
          [0.0215, 0.016],
          [0.0135, 0.023],
          [0.0125, 0.036],
          [0.0205, 0.043],
          [0.0205, 0.051],
          [0.013, 0.058],
          [0.0125, 0.2],
          [0.0125, 0.292],
          [0.0105, 0.298],
        ],
        {
          color: PAL.bronzeDark,
          materialType: MAT_BRONZE,
          segs: 14,
          rows: 30,
          wobble: 0,
          smooth: false,
          thickness: 0.004,
          innerColor: PAL.bronzeDark,
          pos: [BX + 0.075, Y, 0],
          rot: LAID_X,
          plumMask: 0.2,
          paint: (_v, th, y, r) => B.clone().lerp(BB, clamp((r - 0.013) * 90, 0, 0.7) + 0.25 * ringNoise(th, 2, y * 20, 3)).lerp(BD, 0.35 * ringNoise(th, 3, y * 9, 8)),
          crease: (_v, _th, y) => (y > 0.02 && y < 0.04 ? -0.6 : y > 0.056 && y < 0.07 ? -0.4 : 0),
        }
      );
      // the bit: a plate off the shank's end, slotted from its edge for the wards
      const x0 = BX + 0.075 + 0.212;
      const bar = (x: number, z: number, wx: number, wz: number): void => {
        g.box(wx, 0.017, wz, 0.003, { ...metal(0.04), pos: [x, Y, z] });
      };
      bar(x0 + 0.036, 0.03, 0.092, 0.04);
      bar(x0 - 0.001, 0.084, 0.018, 0.072);
      bar(x0 + 0.036, 0.074, 0.017, 0.052);
      bar(x0 + 0.073, 0.084, 0.018, 0.072);
      bar(x0 + 0.014, 0.112, 0.022, 0.016);
      bar(x0 + 0.06, 0.112, 0.018, 0.016);
      // the thong: hitched through the bow, its two parts knotted together and left in a curl
      const HIDE = PAL.leatherLight;
      g.ring([BX - 0.062, Y, 0], [0, 0, 1], 0.021, 0.0058, { color: HIDE, materialType: MAT_LEATHER, plumMask: 0.25, sides: 6, segs: 12 });
      for (const s of [-1, 1] as const) {
        g.cord(
          [
            [BX - 0.08, Y + 0.012, s * 0.006],
            [BX - 0.105, 0.012, s * 0.008 - 0.02],
            [BX - 0.11 - s * 0.012, 0.007, -0.075],
            [BX - 0.07, 0.007, -0.125 - s * 0.01],
          ],
          0.0056,
          { color: g.tone(HIDE, 0.04), bottomColor: PAL.leather, materialType: MAT_LEATHER, segs: 18, sides: 6, plumMask: 0.25 }
        );
      }
      knot(g, [BX - 0.066, 0.011, -0.13], 0.0115, HIDE, MAT_LEATHER, []);
      const curl: V3[] = [];
      for (let i = 0; i <= 12; i++) {
        const a = (i / 12) * TAU * 0.92 + 0.4;
        curl.push([BX - 0.02 + Math.sin(a) * 0.05, 0.007 + (i === 6 ? 0.004 : 0), -0.175 + Math.cos(a) * 0.045]);
      }
      g.cord(curl, 0.0054, { color: g.tone(HIDE, 0.04), bottomColor: PAL.leather, materialType: MAT_LEATHER, segs: 30, sides: 6, plumMask: 0.25 });
    },
  },
};
