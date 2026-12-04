// Inventory items: the catalog's "clothing" category (garments, footwear, a hat, a bag, and the small
// things of dress: brooches, a ring, an amulet, a necklace, earrings, a comb, a mirror, a pilgrim's badge).
// See ./itemKit for the conventions every item follows.
//
// Garments are shown as the armour icons show a cuirass: worn on an unseen body, standing on their hems,
// seen from the front. Each is built from sheets of cloth (lined wherever a neck, a cuff or an opening
// shows the inside), its folds modelled in the surface, its borders woven bands of their own.
// Jewellery is built at display scale from the parts a goldsmith makes: wire, sheet, collets, hinges.
import * as THREE from "three";
import {
  aimY,
  clamp,
  col,
  ITEM_PAL,
  lerp,
  MAT_BRONZE,
  MAT_HAIR,
  MAT_LEATHER,
  MAT_METAL,
  MAT_ORGANIC,
  MAT_TEXTILE,
  orb,
  PAL,
  ringNoise,
  smoothstep,
  toneHex,
  turned,
  vnoise,
  type GearSculptor,
  type ItemSet,
  type PatchSpec,
  type V3,
} from "./itemKit";

import { JEWELS } from "./clothingJewels";

const TAU = Math.PI * 2;

// --- colours the two palettes have no word for (dulled, and kin to their neighbours) ----------------
const C = {
  // undyed and bleached wool
  woolCream: "#cfc0a0",
  woolShade: "#9c8a6c",
  woolDeep: "#7d6c52",
  togaWhite: "#e4dbc6",
  togaShade: "#b9ab90",
  togaDeep: "#93856c",
  linenWhite: "#dcd4c2",
  // dyes
  stola: "#8f3d33",
  stolaDeep: "#5f2620",
  saffron: "#c39a4e",
  saffronPale: "#d6bd84",
  saffronDeep: "#94702f",
  indigo: "#3f5670",
  indigoDeep: "#293a4f",
  indigoLight: "#5d7890",
  sagum: "#7b3a2c",
  sagumDeep: "#532318",
  sagumLight: "#93503d",
  cucullus: "#77604a",
  cucullusDeep: "#4f3d2f",
  cucullusLight: "#917860",
  crimson: "#84292d",
  crimsonDeep: "#571a1f",
  ermine: "#e6dfd0",
  ermineShade: "#bdb39f",
  // the inside of a garment nobody is wearing
  // madder as the stripes of a worn tunic have it: quiet, brown at the edge
  madderQ: "#733f37",
  madderQD: "#52282a",
  madderQB: "#9a5646",
  hollow: "#3a2c28",
  goldShade: "#94783a",
} as const;

// --- sheets of cloth --------------------------------------------------------------------------------

/** A surface an item is built on: `a` runs round or across it, `v` up it. */
type Surf = (a: number, v: number, out: THREE.Vector3) => void;

interface LaySpec extends Omit<PatchSpec, "paint" | "crease"> {
  /** metres the sheet stands off the surface, along its normal */
  off?: number;
  paint?: (a: number, v: number, p: THREE.Vector3) => THREE.Color | null;
  crease?: (a: number, v: number, p: THREE.Vector3) => number;
}

/** The point of a surface at (a, v), pushed `off` metres out along its normal. */
function onSurf(surf: Surf, a: number, v: number, off: number, out: THREE.Vector3): THREE.Vector3 {
  surf(a, v, out);
  if (off !== 0) {
    const e = 2e-3;
    const p = new THREE.Vector3();
    const q = new THREE.Vector3();
    surf(a + e, v, p);
    surf(a - e, v, q);
    const du = p.clone().sub(q);
    surf(a, v + e, p);
    surf(a, v - e, q);
    du.cross(p.sub(q));
    if (du.lengthSq() > 1e-20) out.addScaledVector(du.normalize(), off);
  }
  return out;
}
function surfPoint(surf: Surf, a: number, v: number, off = 0): V3 {
  const p = onSurf(surf, a, v, off, new THREE.Vector3());
  return [p.x, p.y, p.z];
}
function surfNormal(surf: Surf, a: number, v: number): V3 {
  const p = onSurf(surf, a, v, 0, new THREE.Vector3());
  const q = onSurf(surf, a, v, 1, new THREE.Vector3());
  return [q.x - p.x, q.y - p.y, q.z - p.z];
}

/** A sheet laid on part of a surface (the whole garment, a woven border, a facing, a patch). */
function lay(g: GearSculptor, surf: Surf, a0: number, a1: number, v0: number, v1: number, nu: number, nv: number, spec: LaySpec): void {
  const off = spec.off ?? 0;
  const { paint, crease, ...rest } = spec;
  g.patch(nu, nv, (u, v, out) => void onSurf(surf, lerp(a0, a1, u), lerp(v0, v1, v), off, out), {
    plumMask: 0.2,
    materialType: MAT_TEXTILE,
    ...rest,
    paint: paint ? (u, v, p) => paint(lerp(a0, a1, u), lerp(v0, v1, v), p) : undefined,
    crease: crease ? (u, v, p) => crease(lerp(a0, a1, u), lerp(v0, v1, v), p) : undefined,
  });
}

/** The inside of part of a garment: the same sheet a few millimetres in, facing inward. */
function lining(g: GearSculptor, surf: Surf, a0: number, a1: number, v0: number, v1: number, nu: number, nv: number, color: string, closeU = true): void {
  lay(g, surf, a0, a1, v0, v1, nu, nv, { color, bottomColor: toneHex(color, -0.04), off: -0.005, flip: true, closeU, edgeBevel: 0.2, plumMask: 0.3 });
}

/** A value read along a table of rows `[key, ...]`, eased from row to row and never overshooting one. */
function along(table: readonly (readonly number[])[], v: number, k: number): number {
  let i = 0;
  while (i < table.length - 2 && v > table[i + 1][0]) i++;
  const r0 = table[Math.max(0, i - 1)];
  const r1 = table[i];
  const r2 = table[i + 1];
  const r3 = table[Math.min(table.length - 1, i + 2)];
  const h = r2[0] - r1[0] || 1e-6;
  const t = clamp((v - r1[0]) / h, 0, 1);
  const minmod = (p: number, q: number): number => (p * q <= 0 ? 0 : Math.abs(p) < Math.abs(q) ? p : q);
  const s12 = (r2[k] - r1[k]) / h;
  const s01 = i > 0 ? (r1[k] - r0[k]) / (r1[0] - r0[0] || 1e-6) : s12;
  const s23 = i < table.length - 2 ? (r3[k] - r2[k]) / (r3[0] - r2[0] || 1e-6) : s12;
  const m1 = minmod(s01, s12) * h;
  const m2 = minmod(s12, s23) * h;
  const t2 = t * t;
  const t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * r1[k] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * r2[k] + (t3 - t2) * m2;
}

/** Plan of a clothed body: a rounded box. th = 0 is the front (+Z), th = pi/2 the wearer's left (+X). */
function ringPoint(th: number, hw: number, hd: number, sq: number, out: { x: number; z: number; nx: number; nz: number }): void {
  const s = Math.sin(th);
  const c = Math.cos(th);
  const e = 2 / sq;
  out.x = Math.sign(s) * Math.pow(Math.abs(s), e) * hw;
  out.z = Math.sign(c) * Math.pow(Math.abs(c), e) * hd;
  // the ring's outward normal: the gradient of |x/hw|^sq + |z/hd|^sq
  const gx = (Math.sign(s) * Math.pow(Math.abs(s), 2 - e)) / hw;
  const gz = (Math.sign(c) * Math.pow(Math.abs(c), 2 - e)) / hd;
  const l = Math.hypot(gx, gz) || 1;
  out.nx = gx / l;
  out.nz = gz / l;
}
const _ring = { x: 0, z: 0, nx: 0, nz: 0 };
const BODY_SQ = 2.7;

/**
 * A garment hanging on a body: rows `[v, y, halfWidth, halfDepth]` from hem to neck, and the folds as
 * metres out from the body at (th, v). `drop` lets a hem or an edge dip (metres added to y).
 */
function bodySurf(rows: readonly (readonly number[])[], fold: (th: number, v: number) => number, o: { sq?: number; drop?: (th: number, v: number) => number; cz?: (v: number) => number } = {}): Surf {
  const sq = o.sq ?? BODY_SQ;
  return (th, v, out) => {
    const vv = clamp(v, 0, 1);
    ringPoint(th, along(rows, vv, 2), along(rows, vv, 3), sq, _ring);
    const d = fold(th, vv);
    out.set(_ring.x + _ring.nx * d, along(rows, vv, 1) + (o.drop ? o.drop(th, vv) : 0) + (v - vv) * 0.1, (o.cz ? o.cz(vv) : 0) + _ring.z + _ring.nz * d);
  };
}

/** A point `d` metres off a body given by height: rows `[y, halfWidth, halfDepth]` (for whatever is worn over it). */
function wrapPoint(tab: readonly (readonly number[])[], th: number, y: number, d: number, out: THREE.Vector3, sq = BODY_SQ): void {
  ringPoint(th, along(tab, y, 1), along(tab, y, 2), sq, _ring);
  out.set(_ring.x + _ring.nx * d, y, _ring.z + _ring.nz * d);
}

/** A hanging fold in section: 1 on its rounded crown, 0 in the pinched valley between two folds. */
const pipe = (x: number): number => Math.pow(0.5 + 0.5 * Math.cos(x), 0.6);

/** The angle from b to a, the short way round. */
const angTo = (a: number, b: number): number => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const bell = (x: number, w: number): number => Math.exp(-(x * x) / (w * w));

/**
 * Paint for woven cloth, as a painter puts folds in: the cloth's own tone on the crowns, a deeper one of
 * the same dye down in the valleys, the flank turned from the light shaded and the one turned to it
 * lifted, over the slow unevenness of a hand-dyed piece. `ridge` is 1 on a crown, 0 in a valley; `lean`
 * is how far the fold's flank is turned from the light (-1 lit .. 1 shaded).
 */
function cloth(base: string, dark: string, deep: string, seed = 1): (ridge: number, p: THREE.Vector3, lean?: number) => THREE.Color {
  const B = col(base);
  const D = col(dark);
  const DD = col(deep);
  const L = col(toneHex(base, 0.045));
  return (ridge, p, lean = 0) => {
    const r = clamp(ridge, 0, 1);
    const c = B.clone();
    c.lerp(D, clamp(smoothstep(0.8, 0.25, r) * 0.85 + Math.max(0, lean) * 0.6 + (vnoise(p.x * 9 + p.z * 5, p.y * 9 - p.z * 4, seed) - 0.5) * 0.3, 0, 1));
    c.lerp(DD, smoothstep(0.32, 0.02, r) * 0.85);
    c.lerp(L, clamp(smoothstep(0.75, 1, r) * 0.4 + Math.max(0, -lean) * 0.5, 0, 1));
    return c;
  };
}

/** How far a fold's flank at (a, v) is turned from the light, which comes from the side of falling `a`. */
function lean(ridge: (a: number, v: number) => number, a: number, v: number, da = 0.045): number {
  return clamp((ridge(a - da, v) - ridge(a + da, v)) * 2.2, -1, 1);
}

/** A round cord or roll along a path with paint of its own (a girdle, a rolled hem, a fur edge). */
function roll(
  g: GearSculptor,
  pts: readonly V3[],
  radius: (t: number) => number,
  spec: Omit<PatchSpec, "paint" | "crease"> & { segs?: number; sides?: number; closed?: boolean; paint?: (t: number, a: number, p: THREE.Vector3) => THREE.Color | null; crease?: (t: number, a: number) => number; bump?: (t: number, a: number) => number }
): void {
  const closed = Boolean(spec.closed);
  const curve = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(q[0], q[1], q[2])), closed, "centripetal");
  const segs = spec.segs ?? Math.max(8, pts.length * 3);
  const sides = spec.sides ?? 7;
  const frames = curve.computeFrenetFrames(segs, closed);
  const P = new THREE.Vector3();
  const { paint, crease, bump, ...rest } = spec;
  g.patch(
    sides,
    segs,
    (u, v, out) => {
      const i = Math.min(segs, Math.round(v * segs));
      curve.getPoint(closed ? (i / segs) % 1 : i / segs, P);
      const a = u * TAU;
      const r = radius(v) * (1 + (bump ? bump(v, a) : 0));
      const k = closed && i === segs ? 0 : i;
      out.copy(P).addScaledVector(frames.normals[k], Math.cos(a) * r).addScaledVector(frames.binormals[k], Math.sin(a) * r);
    },
    {
      plumMask: 0.2,
      materialType: MAT_TEXTILE,
      bevel: () => 0.22,
      ...rest,
      closeU: true,
      paint: paint ? (u, v, p) => paint(v, u * TAU, p) : undefined,
      crease: crease ? (u, v) => crease(v, u * TAU) : undefined,
    }
  );
}

/** Running stitches along a path: short threads lying end to end with gaps between. */
function stitches(g: GearSculptor, pts: readonly V3[], wide: number, color: string, mat = MAT_HAIR): void {
  for (let i = 0; i < pts.length - 1; i += 2) {
    const p = pts[i];
    const q = pts[i + 1];
    const d: V3 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    g.slab(wide, Math.hypot(d[0], d[1], d[2]), wide, { color, materialType: mat, pos: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], rot: aimY(d), plumMask: 0.1 });
  }
}

interface SleeveSpec {
  /** the top of the shoulder where the sleeve leaves the body: [x, y] */
  shoulder: readonly [number, number];
  len: number;
  /** how far below the horizontal it hangs, radians */
  slope: number;
  rv: number;
  rd: number;
  flare?: number;
}

/** A loose sleeve on the wearer's left (side 1) or right (-1): `a` round the arm from its top, `v` shoulder to cuff. */
function sleeveSurf(side: 1 | -1, o: SleeveSpec): Surf {
  const dx = Math.cos(o.slope);
  const dy = -Math.sin(o.slope);
  const nx = Math.sin(o.slope);
  const ny = Math.cos(o.slope);
  return (a, v, out) => {
    const cx = o.shoulder[0] - nx * o.rv + dx * o.len * v;
    const cy = o.shoulder[1] - ny * o.rv + dy * o.len * v;
    const flare = 1 + (o.flare ?? 0.14) * smoothstep(0.4, 1, v);
    const under = Math.max(0, -Math.cos(a));
    // the cloth hangs in a few soft pipes from the top of the arm and bags underneath
    const hang = 1 + 0.16 * (sleeveRidge(a, v) - 0.5) * smoothstep(0.05, 0.7, v) + 0.16 * under * Math.sin(v * Math.PI);
    const up = Math.cos(a) * o.rv * flare * hang;
    const fw = Math.sin(a) * o.rd * flare * hang;
    // the cuff is the straight edge of the cloth, so it hangs longer under the arm
    const slip = o.len * 0.2 * under * v;
    out.set(side * (cx + nx * up + dx * slip), cy + ny * up + dy * slip, side * fw);
  };
}
const sleeveRidge = (a: number, v: number): number => pipe(a * 4 + 0.8 + v * 2.2);

export const ITEMS: ItemSet = {
  // brooches, ring, amulet, hairpins, necklace, earrings, mirror, badge: modelled in ./clothingJewels
  ...JEWELS,
  // The everyday tunic: two widths of undyed wool sewn at the shoulders and down the sides, so wide that
  // it falls off the shoulders as sleeves; two madder stripes woven in from shoulder to hem; hitched up
  // through a belt so the cloth blouses over it.
  wool_tunic: {
    view: { yaw: 0.35, pitch: 0.14 },
    build: (g) => {
      const rows = [
        [0.0, 0.014, 0.146, 0.1],
        [0.2, 0.1, 0.13, 0.09],
        [0.38, 0.178, 0.104, 0.072],
        [0.43, 0.202, 0.09, 0.063],
        [0.465, 0.198, 0.112, 0.08],
        [0.52, 0.226, 0.122, 0.085],
        [0.72, 0.325, 0.122, 0.08],
        [0.87, 0.392, 0.13, 0.07],
        [0.95, 0.426, 0.094, 0.05],
        [1.0, 0.44, 0.066, 0.036],
      ];
      // the skirt hangs in pipes from the belt; above it the blouse sags in a few soft swags
      const skirtRidge = (th: number): number => pipe(th * 7 + 1.2 * Math.sin(th * 2 + 0.6) + 0.5 * Math.sin(th * 3 + 2));
      const blouseRidge = (th: number): number => pipe(th * 6 + 2.2 + 1.1 * Math.sin(th * 2));
      const skirtAmt = (v: number): number => (1 - smoothstep(0.36, 0.43, v)) * lerp(0.3, 1, smoothstep(0.4, 0.02, v));
      const blouseAmt = (v: number): number => smoothstep(0.44, 0.5, v) * (1 - smoothstep(0.56, 0.84, v));
      const fold = (th: number, v: number): number => skirtAmt(v) * 0.03 * (skirtRidge(th) - 0.5) + blouseAmt(v) * 0.012 * (blouseRidge(th) - 0.5);
      const ridge = (th: number, v: number): number => (v < 0.44 ? lerp(0.8, skirtRidge(th), Math.min(1, skirtAmt(v) * 1.4)) : lerp(0.85, blouseRidge(th), blouseAmt(v) * 0.75));
      const body = bodySurf(rows, fold, { drop: (th, v) => -0.01 * Math.cos(th * 2 + 0.4) * smoothstep(0.25, 0, v) - 0.014 * Math.max(0, Math.cos(th)) * smoothstep(0.9, 1, v) });
      const wool = cloth(C.woolCream, C.woolShade, C.woolDeep, 3);
      const STREET = col("#857a68");
      lay(g, body, 0, TAU, 0, 1, 64, 34, {
        color: C.woolCream,
        closeU: true,
        edgeWidth: 0.02,
        paint: (th, v, p) => {
          const c = wool(ridge(th, v), p);
          // the hem is grey with the street; under the blouse and the arms the cloth is in shade
          c.lerp(STREET, smoothstep(0.12, 0, v) * 0.5 * (0.5 + 0.5 * vnoise(p.x * 30, p.z * 30, 5)));
          c.lerp(col(C.woolDeep), bell(v - 0.435, 0.022) * 0.7 + bell(angTo(th, Math.PI / 2), 0.5) * bell(v - 0.8, 0.1) * 0.4 + bell(angTo(th, -Math.PI / 2), 0.5) * bell(v - 0.8, 0.1) * 0.4);
          return c;
        },
        crease: (th, v) => -0.22 * (1 - ridge(th, v)) - 0.45 * bell(v - 0.435, 0.018),
      });
      lining(g, body, 0, TAU, 0.84, 1, 32, 4, C.hollow);
      lining(g, body, 0, TAU, 0, 0.1, 64, 2, C.woolDeep);
      // the clavi: woven in, so they follow every fold
      const clavusTh = (x: number, v: number, back: boolean): number => {
        const t = Math.asin(clamp(Math.pow(Math.abs(x) / along(rows, v, 2), BODY_SQ / 2), 0, 1)) * Math.sign(x);
        return back ? Math.PI - t : t;
      };
      for (const back of [false, true]) {
        for (const sx of [-1, 1] as const) {
          const band: Surf = (a, v, out) => body(clavusTh(sx * 0.054 + (back ? -a : a), v, back), v, out);
          const tone = col(g.tone(C.madderQ, 0.03));
          lay(g, band, -0.011, 0.011, 0.004, 0.965, 2, 50, {
            color: C.madderQ,
            off: 0.0012,
            thickness: 0.0024,
            edgeBevel: 0.3,
            edgeWidth: 0.02,
            paint: (_a2, v, p) => tone.clone().lerp(col(C.madderQD), smoothstep(0.7, 0.1, ridge(clavusTh(sx * 0.054, v, back), v)) * 0.75 + vnoise(p.x * 30, p.y * 30, 9) * 0.2 + smoothstep(0.1, 0, v) * 0.3),
          });
        }
      }
      // sleeves: the tunic's own width, fallen from the shoulder
      for (const sx of [-1, 1] as const) {
        const sl = sleeveSurf(sx, { shoulder: [0.118, 0.398], len: 0.13, slope: 0.62, rv: 0.05, rd: 0.062 });
        lay(g, sl, 0, TAU, 0, 1, 22, 9, {
          color: C.woolCream,
          closeU: true,
          edgeWidth: 0.1,
          paint: (a, v, p) => wool(lerp(0.85, sleeveRidge(a, v), smoothstep(0.05, 0.6, v)), p).lerp(col(C.woolDeep), Math.max(0, -Math.cos(a)) * 0.55),
          crease: (a, v) => -0.2 * (1 - sleeveRidge(a, v)) * smoothstep(0.05, 0.6, v),
        });
        lining(g, sl, 0, TAU, 0.45, 1, 22, 3, C.hollow);
        // the cuff's selvedge
        lay(g, sl, 0, TAU, 0.9, 1, 22, 1, { color: C.woolShade, closeU: true, off: 0.0012, thickness: 0.0024, edgeBevel: 0.3 });
        // the shoulder seam, whipped with thread, from neck to cuff
        const seam: V3[] = [];
        for (let i = 0; i <= 13; i++) seam.push(surfPoint(sl, 0.04 * (i % 2 ? 1 : -1), 0.08 + (i / 13) * 0.8, 0.002));
        stitches(g, seam, 0.003, C.woolDeep);
      }
      // neck slit, bound with a narrow rolled hem
      const neck: V3[] = [];
      for (let i = 0; i < 18; i++) neck.push(surfPoint(body, (i / 18) * TAU, 1, 0.0005));
      roll(g, neck, () => 0.0052, { color: toneHex(C.woolCream, 0.02), closed: true, segs: 36, sides: 5 });
      // a selvedge band at the hem
      lay(g, body, 0, TAU, 0.0, 0.028, 64, 1, { color: C.woolShade, closeU: true, off: 0.0012, thickness: 0.0025, edgeBevel: 0.3 });
      // side seams: a line of whipping down each flank
      for (const sx of [-1, 1] as const) {
        const seam: V3[] = [];
        for (let i = 0; i <= 15; i++) seam.push(surfPoint(body, sx * (Math.PI / 2) + 0.03 * (i % 2 ? 1 : -1), 0.03 + (i / 15) * 0.36, 0.002));
        stitches(g, seam, 0.003, C.woolDeep);
      }
      // the belt: a strap of hide round the waist, buckled in front, its tail hanging
      const beltV = 0.432;
      const belt: V3[] = [];
      for (let i = 0; i <= 30; i++) belt.push(surfPoint(body, (i / 30) * TAU + 0.25, beltV + 0.004 * Math.sin((i / 30) * TAU), 0.0035));
      g.ribbon(belt, (t) => surfNormal(body, t * TAU + 0.25, beltV), 0.022, 0.005, { color: PAL.leatherDark, materialType: MAT_LEATHER, plumMask: 0.3, samples: 30, polyline: true });
      const bp = surfPoint(body, 0.08, beltV, 0.009);
      g.buckle(bp, [0, 0, 1], [1, 0, 0], 0.032, { color: PAL.brass, topColor: PAL.brassBright, plumMask: 0.1 });
      g.ribbon(
        [
          [bp[0] - 0.014, bp[1], bp[2] + 0.002],
          [bp[0] - 0.034, bp[1] - 0.014, bp[2] + 0.01],
          [bp[0] - 0.04, bp[1] - 0.055, bp[2] + 0.02],
          [bp[0] - 0.034, bp[1] - 0.095, bp[2] + 0.026],
        ],
        [0, 0, 1],
        0.018,
        0.0045,
        { color: g.tone(PAL.leather, 0.03), materialType: MAT_LEATHER, plumMask: 0.3, samples: 10 }
      );
      // a darn on the skirt: a square of newer cloth, whipped on
      const px = 0.95;
      lay(g, body, px - 0.17, px + 0.17, 0.1, 0.21, 4, 3, { color: "#b29a70", off: 0.0015, thickness: 0.003, edgeBevel: 0.5, edgeWidth: 0.2 });
      const darn: V3[] = [];
      const ring = (i: number, n: number): [number, number] => {
        const t = (i / n) * 4;
        if (t < 1) return [px - 0.17 + t * 0.34, 0.21];
        if (t < 2) return [px + 0.17, 0.21 - (t - 1) * 0.11];
        if (t < 3) return [px + 0.17 - (t - 2) * 0.34, 0.1];
        return [px - 0.17, 0.1 + (t - 3) * 0.11];
      };
      for (let i = 0; i <= 28; i++) {
        const [a, v] = ring(i, 28);
        darn.push(surfPoint(body, a, v, 0.0045));
      }
      stitches(g, darn, 0.003, PAL.oakDark);
    },
  },

  // A senator's toga: a great half-round of off-white wool with a broad band of Tyrian purple woven
  // along its edge, wound once round the body. The sinus hangs in a deep curve across the front; the
  // roll of the balteus climbs to the left shoulder; one end falls down the front, the other down the back.
  toga_praetexta: {
    view: { yaw: 0.35, pitch: 0.14 },
    build: (g) => {
      const rows = [
        [0.0, 0.014, 0.132, 0.094],
        [0.25, 0.14, 0.118, 0.084],
        [0.5, 0.27, 0.113, 0.079],
        [0.7, 0.37, 0.119, 0.079],
        [0.86, 0.445, 0.126, 0.07],
        [0.94, 0.482, 0.088, 0.05],
        [1.0, 0.5, 0.058, 0.04],
      ];
      const tab = rows.map((r) => [r[1], r[2], r[3]]);
      const toga = cloth(C.togaWhite, C.togaShade, C.togaDeep, 2);
      const linen = cloth(C.linenWhite, "#b7ad98", "#948a76", 6);
      const PURPLE = col(ITEM_PAL.tyrianPurple);
      const PURPLE_D = col(PAL.tyrianDark);
      const purple = (ridge: number, p: THREE.Vector3): THREE.Color => PURPLE.clone().lerp(PURPLE_D, smoothstep(0.7, 0.1, ridge) * 0.8 + vnoise(p.x * 24, p.y * 24, 4) * 0.25);
      // the line where the toga crosses the body: up the front to the left shoulder, down the back to the right hip
      const TH0 = -2.25;
      const TH1 = 1.02;
      const yU = (a: number): number => 0.292 + 0.188 * Math.pow(clamp(a, 0, 1), 1.35);
      const girth = (th: number): number => {
        const f = (((th - TH0) % TAU) + TAU) % TAU;
        const front = TH1 - TH0;
        return f <= front ? yU(f / front) : lerp(0.48, 0.292, Math.pow((f - front) / (TAU - front), 0.8));
      };
      // the lower wrap, hanging to the feet, and the tunic that shows above it on the right
      const hangRidge = (th: number, v: number): number => pipe(th * 7 + 2.6 * v + 1.1 * Math.sin(th * 2 + 1));
      const hangAmt = (v: number): number => (1 - smoothstep(0.42, 0.62, v)) * lerp(0.35, 1, smoothstep(0.5, 0, v));
      const fold = (th: number, v: number): number => hangAmt(v) * 0.024 * (hangRidge(th, v) - 0.5) + 0.03 * bell(angTo(th, 1.5), 0.5) * bell(v - 0.6, 0.15);
      const column = bodySurf(rows, fold, { drop: (th, v) => -0.008 * Math.cos(th * 2 + 0.9) * smoothstep(0.2, 0, v) - 0.012 * Math.max(0, Math.cos(th)) * smoothstep(0.92, 1, v) });
      const yAt = (v: number): number => along(rows, v, 1);
      lay(g, column, 0, TAU, 0, 1, 56, 30, {
        color: C.togaWhite,
        closeU: true,
        edgeWidth: 0.02,
        paint: (th, v, p) => (yAt(v) > girth(th) + 0.01 ? linen(0.8 - 0.5 * bell(v - 0.86, 0.05) * Math.abs(Math.sin(th)), p) : toga(lerp(0.85, hangRidge(th, v), Math.min(1, hangAmt(v) * 1.5)), p).lerp(col("#8d8372"), smoothstep(0.08, 0, v) * 0.4)),
        crease: (th, v) => -0.2 * (1 - hangRidge(th, v)) * hangAmt(v),
      });
      lining(g, column, 0, TAU, 0.84, 1, 28, 4, C.hollow);
      lining(g, column, 0, TAU, 0, 0.08, 56, 2, C.togaDeep);
      const neck: V3[] = [];
      for (let i = 0; i < 16; i++) neck.push(surfPoint(column, (i / 16) * TAU, 1, 0.0005));
      roll(g, neck, () => 0.005, { color: C.linenWhite, closed: true, segs: 32, sides: 5 });
      // the tunic's broad stripe, on the breast and the shoulder blade that the toga leaves bare
      const clavusTh = (x: number, v: number, back: boolean): number => {
        const t = Math.asin(clamp(Math.pow(Math.abs(x) / along(rows, v, 2), BODY_SQ / 2), 0, 1)) * Math.sign(x);
        return back ? Math.PI - t : t;
      };
      for (const back of [false, true]) {
        const band: Surf = (a, v, out) => column(clavusTh(-0.05 + (back ? -a : a), v, back), v, out);
        lay(g, band, -0.013, 0.013, back ? 0.64 : 0.7, 0.955, 2, 12, { color: ITEM_PAL.tyrianPurple, off: 0.0012, thickness: 0.0024, edgeBevel: 0.3, edgeWidth: 0.03, paint: (_a2, _v2, p) => purple(0.8, p) });
      }
      // the tunic's right sleeve
      const sl = sleeveSurf(-1, { shoulder: [0.114, 0.45], len: 0.11, slope: 0.72, rv: 0.046, rd: 0.058 });
      lay(g, sl, 0, TAU, 0, 1, 20, 8, {
        color: C.linenWhite,
        closeU: true,
        edgeWidth: 0.1,
        paint: (a, v, p) => linen(lerp(0.85, sleeveRidge(a, v), smoothstep(0.05, 0.6, v)), p).lerp(col("#948a76"), Math.max(0, -Math.cos(a)) * 0.5),
      });
      lining(g, sl, 0, TAU, 0.45, 1, 20, 3, C.hollow);

      // the sinus: the overfold, hanging in a curve from under the right arm to the left shoulder
      const sinTh = (a: number): number => lerp(TH0, TH1, a);
      const sinW = (a: number): number => 0.05 + 0.2 * Math.pow(Math.sin(Math.PI * Math.pow(clamp(a, 0, 1), 0.85)), 1.15);
      const sinRidge = (a: number, v: number): number => pipe(v * 15.5 + a * 2.2 + 0.4);
      const sinus: Surf = (a, v, out) => {
        const belly = Math.sin(Math.PI * clamp(a, 0, 1));
        const d = 0.014 + 0.032 * belly * Math.pow(1 - clamp(v, 0, 1), 1.5) + 0.013 * (sinRidge(a, v) - 0.5) * (0.35 + 0.65 * belly);
        wrapPoint(tab, sinTh(a), yU(a) - sinW(a) * (1 - v), d, out);
      };
      lay(g, sinus, 0, 1, 0, 1, 44, 12, {
        color: C.togaWhite,
        thickness: 0.006,
        innerColor: C.togaDeep,
        edgeWidth: 0.04,
        edgeBevel: 0.5,
        paint: (a, v, p) => toga(lerp(0.9, sinRidge(a, v), 0.35 + 0.65 * Math.sin(Math.PI * a)), p),
        crease: (a, v) => -0.22 * (1 - sinRidge(a, v)) * Math.sin(Math.PI * a),
      });
      // the praetexta: the purple band along the sinus's hanging edge
      const BAND = 0.03;
      const sinBand: Surf = (a, t, out) => sinus(a, (t * BAND) / sinW(a), out);
      lay(g, sinBand, 0.02, 0.985, 0.06, 1, 44, 2, { color: ITEM_PAL.tyrianPurple, off: 0.0014, thickness: 0.0026, edgeBevel: 0.35, edgeWidth: 0.04, paint: (a, t, p) => purple(sinRidge(a, (t * BAND) / sinW(a)) * 0.6 + 0.4, p) });

      // the balteus: the toga's upper edge twisted into a roll that girds the body, the purple showing in its turns
      const loop: V3[] = [];
      for (let i = 0; i < 26; i++) {
        const th = TH0 + (i / 26) * TAU;
        const p = new THREE.Vector3();
        wrapPoint(tab, th, girth(th) + 0.004, 0.024, p);
        loop.push([p.x, p.y, p.z]);
      }
      roll(g, loop, (t) => 0.02 * (1 + 0.12 * Math.sin(t * 40)), {
        color: C.togaWhite,
        closed: true,
        segs: 78,
        sides: 8,
        paint: (t, a, p) => (Math.sin(a + t * 70) > 0.45 ? purple(0.7, p) : toga(0.5 + 0.5 * Math.sin(a * 2 + t * 70), p)),
        crease: (t, a) => -0.25 * Math.max(0, Math.sin(a * 2 + t * 70 + 2)),
      });
      // the umbo: a pouch of cloth pulled out over the roll at the breast
      orb(g, [0.036, 0.4, 0.094], [0.04, 0.032, 0.022], { color: C.togaWhite, materialType: MAT_TEXTILE, nu: 12, nv: 8, plumMask: 0.2, bump: (th, ph) => 0.1 * Math.sin(th * 4) * Math.sin(ph * Math.PI), paint: (th, ph, p) => toga(0.5 + 0.5 * Math.sin(th * 4), p) });

      // the end that falls down the front from the left shoulder, cut to a point, purple down its edge
      const lacY0 = (a: number): number => 0.034 + 0.06 * a;
      const lacRidge = (a: number, v: number): number => pipe(a * 12.5 + 0.9 + v * 1.4);
      const lac: Surf = (a, v, out) => {
        const d = 0.011 + 0.014 * (lacRidge(a, v) - 0.5) * (1 - 0.6 * clamp(v, 0, 1));
        wrapPoint(tab, lerp(0.3, 1.24, a), lerp(lacY0(a), 0.44, v), d, out);
      };
      lay(g, lac, 0, 1, 0, 1, 16, 14, { color: C.togaWhite, thickness: 0.005, innerColor: C.togaDeep, edgeWidth: 0.05, edgeBevel: 0.5, paint: (a, v, p) => toga(lacRidge(a, v), p), crease: (a, v) => -0.22 * (1 - lacRidge(a, v)) });
      lay(g, lac, 0.0, 0.15, 0.0, 1, 2, 14, { color: ITEM_PAL.tyrianPurple, off: 0.0014, thickness: 0.0026, edgeBevel: 0.35, edgeWidth: 0.05, paint: (a, v, p) => purple(lacRidge(a, v) * 0.6 + 0.4, p) });
      const lacHem: Surf = (a, t, out) => lac(a, (t * BAND) / (0.44 - lacY0(a)), out);
      lay(g, lacHem, 0.15, 1, 0, 1, 14, 2, { color: ITEM_PAL.tyrianPurple, off: 0.0014, thickness: 0.0026, edgeBevel: 0.35, edgeWidth: 0.05, paint: (a, t, p) => purple(lacRidge(a, t * 0.07) * 0.6 + 0.4, p) });
      // a little lead weight sewn in the point so it hangs true
      const tip = surfPoint(lac, 0.02, 0.0, 0.003);
      g.blob([tip[0], tip[1] - 0.004, tip[2]], [0.008, 0.01, 0.007], { color: ITEM_PAL.tyrianPurple, bottomColor: PAL.tyrianDark, materialType: MAT_TEXTILE, segs: 6, plumMask: 0.2 });

      // the other end, thrown over the left shoulder, hanging down the back to the calves
      const backRidge = (a: number, v: number): number => pipe(a * 11 + 1 + v);
      const fall: Surf = (a, v, out) => {
        const d = 0.012 + 0.014 * (backRidge(a, v) - 0.5) * (1 - 0.5 * clamp(v, 0, 1));
        wrapPoint(tab, lerp(1.26, 3.0, a), lerp(0.07 + 0.035 * Math.sin(a * 2.6), lerp(0.482, 0.4, a * a), v), d, out);
      };
      lay(g, fall, 0, 1, 0, 1, 22, 14, { color: C.togaWhite, thickness: 0.005, innerColor: C.togaDeep, edgeWidth: 0.05, edgeBevel: 0.5, paint: (a, v, p) => toga(backRidge(a, v), p), crease: (a, v) => -0.22 * (1 - backRidge(a, v)) });
      lay(g, fall, 0.86, 1, 0, 1, 2, 14, { color: ITEM_PAL.tyrianPurple, off: 0.0014, thickness: 0.0026, edgeBevel: 0.35, edgeWidth: 0.05, paint: (a, v, p) => purple(backRidge(a, v) * 0.6 + 0.4, p) });
      lay(g, fall, 0, 0.86, 0, 0.075, 18, 1, { color: ITEM_PAL.tyrianPurple, off: 0.0014, thickness: 0.0026, edgeBevel: 0.35, edgeWidth: 0.1, paint: (a, v, p) => purple(backRidge(a, v) * 0.6 + 0.4, p) });
    },
  },
  // A matron's stola: a long gown of saffron wool pleated from the breast to the foot, girdled high, with
  // the madder instita sewn round the hem and a short linen tunic showing at the shoulders; over it the
  // indigo palla, a mantle thrown across the back and brought forward in a swag from the left shoulder.
  matron_stola: {
    view: { yaw: 0.3, pitch: 0.14 },
    build: (g) => {
      const rows = [
        [0.0, 0.014, 0.15, 0.105],
        [0.18, 0.09, 0.138, 0.096],
        [0.42, 0.22, 0.122, 0.084],
        [0.62, 0.33, 0.117, 0.078],
        [0.74, 0.385, 0.126, 0.074],
        [0.9, 0.44, 0.124, 0.066],
        [0.96, 0.462, 0.09, 0.048],
        [1.0, 0.472, 0.064, 0.038],
      ];
      const tab = rows.map((r) => [r[1], r[2], r[3]]);
      const STOLA_TOP = 0.865;
      const stola = cloth("#867849", "#5f5032", "#41361d", 11);
      const linen = cloth(C.linenWhite, "#b7ad98", "#948a76", 6);
      const indigo = cloth(C.indigo, C.indigoDeep, "#1e2b3b", 21);
      const pleat = (th: number, v: number): number => pipe(th * 19 + 0.7 * Math.sin(th * 3 + v * 2) + v * 0.8);
      const pleatAmt = (v: number): number => (1 - smoothstep(0.7, 0.9, v) * 0.7) * (0.55 + 0.45 * (1 - v));
      const body = bodySurf(rows, (th, v) => pleatAmt(v) * 0.013 * (pleat(th, v) - 0.5), { drop: (th, v) => -0.008 * Math.cos(th * 3 + 0.4) * smoothstep(0.2, 0, v) });
      lay(g, body, 0, TAU, 0, 1, 60, 28, {
        color: "#867849",
        closeU: true,
        edgeWidth: 0.02,
        paint: (th, v, p) => (v > STOLA_TOP ? linen(0.8 - 0.3 * Math.abs(Math.sin(th)), p) : stola(lerp(0.85, pleat(th, v), pleatAmt(v)), p, lean((a, vv) => pleat(a, vv), th, v)).lerp(col("#8d8372"), smoothstep(0.06, 0, v) * 0.35)),
        crease: (th, v) => -0.22 * (1 - pleat(th, v)) * pleatAmt(v),
      });
      lining(g, body, 0, TAU, 0.86, 1, 28, 4, C.hollow);
      lining(g, body, 0, TAU, 0, 0.1, 60, 2, C.togaDeep);
      // the neck, bound with a roll of linen
      const neck: V3[] = [];
      for (let i = 0; i < 16; i++) neck.push(surfPoint(body, (i / 16) * TAU, 1, 0.0005));
      roll(g, neck, () => 0.005, { color: C.linenWhite, closed: true, segs: 32, sides: 5 });
      // the top edge of the stola: a madder binding, with its stitches
      const edge: V3[] = [];
      for (let i = 0; i < 24; i++) edge.push(surfPoint(body, (i / 24) * TAU, STOLA_TOP, 0.0042));
      roll(g, edge, () => 0.0058, { color: C.madderQ, closed: true, segs: 32, sides: 5, paint: (t, a, p) => col(C.madderQ).lerp(col(C.madderQD), 0.3 * Math.sin(t * 90) * 0.5 + 0.25 * vnoise(p.x * 40, p.z * 40, 3)) });
      // the instita: a madder flounce round the hem, between two saffron cords of its own
      lay(g, body, 0, TAU, 0.0, 0.12, 60, 4, {
        color: C.madderQ,
        closeU: true,
        off: 0.0014,
        thickness: 0.0026,
        edgeBevel: 0.3,
        edgeWidth: 0.03,
        paint: (th, v, p) => col(C.madderQ).lerp(col(C.madderQD), smoothstep(0.7, 0.1, pleat(th, v * 0.5)) * 0.7 + vnoise(p.x * 24, p.z * 24, 4) * 0.2 + smoothstep(0.05, 0, v) * 0.25),
        crease: (th, v) => -0.18 * (1 - pleat(th, v * 0.5)),
      });
      for (const [v0, v1] of [
        [0.04, 0.052],
        [0.092, 0.104],
      ]) lay(g, body, 0, TAU, v0, v1, 60, 1, { color: C.saffronPale, closeU: true, off: 0.0029, thickness: 0.002, edgeBevel: 0.3 });
      // the high girdle under the breast: a madder cord, knotted at the front with two ends hanging
      const gv = 0.69;
      const gp: V3[] = [];
      for (let i = 0; i < 28; i++) gp.push(surfPoint(body, (i / 28) * TAU + 0.15, gv, 0.007));
      roll(g, gp, () => 0.0075, { color: C.madderQ, closed: true, segs: 40, sides: 5, paint: (t, a, p) => col(C.madderQ).lerp(col(C.madderQD), 0.5 * Math.max(0, Math.sin(a * 2 + t * 160)) + 0.25 * vnoise(p.x * 30, p.z * 30, 2)) });
      const kp = surfPoint(body, 0.15, gv, 0.013);
      g.blob(kp, [0.011, 0.01, 0.009], { color: C.madderQB, materialType: MAT_TEXTILE, plumMask: 0.2, segs: 8 });
      for (const k of [-1, 1]) {
        g.cord([[kp[0], kp[1] - 0.004, kp[2]], [kp[0] + k * 0.014, kp[1] - 0.04, kp[2] + 0.01], [kp[0] + k * 0.02, kp[1] - 0.09, kp[2] + 0.014]], 0.0035, { color: C.madderQ, materialType: MAT_HAIR, plumMask: 0.2, sides: 5 });
        g.blob([kp[0] + k * 0.02, kp[1] - 0.098, kp[2] + 0.014], [0.0055, 0.011, 0.0055], { color: C.saffronPale, materialType: MAT_HAIR, plumMask: 0.2, segs: 6 });
      }
      // the tunic's short linen sleeves
      for (const sx of [-1, 1] as const) {
        const sl = sleeveSurf(sx, { shoulder: [0.114, 0.452], len: 0.1, slope: 0.85, rv: 0.04, rd: 0.05 });
        lay(g, sl, 0, TAU, 0, 1, 20, 8, {
          color: C.linenWhite,
          closeU: true,
          edgeWidth: 0.1,
          paint: (a, v, p) => linen(lerp(0.85, sleeveRidge(a, v), smoothstep(0.05, 0.6, v)), p).lerp(col("#948a76"), Math.max(0, -Math.cos(a)) * 0.5),
        });
        lining(g, sl, 0, TAU, 0.45, 1, 20, 3, C.hollow);
        lay(g, sl, 0, TAU, 0.9, 1, 20, 1, { color: C.madderQ, closeU: true, off: 0.0014, thickness: 0.0026, edgeBevel: 0.3 });
      }
      // --- the palla: indigo wool, three sheets of it ---
      const pRidge = (a: number, v: number): number => pipe(a * 9 + v * 2.5 + 0.3);
      const mantle: Surf = (a, v, out) => {
        const th = lerp(0.9, TAU - 0.9, a);
        const hem = 0.14 + 0.2 * Math.pow(Math.abs(2 * a - 1), 1.6);
        wrapPoint(tab, th, lerp(0.462, hem, v), 0.012 + 0.024 * smoothstep(0.1, 0.7, v) * (0.4 + 0.6 * Math.sin(Math.PI * a)) + 0.008 * (pRidge(a, v) - 0.5) * v, out);
      };
      const pallaLay = (s: Surf, nu: number, nv: number, rid: (a: number, v: number) => number, amt = 1): void =>
        lay(g, s, 0, 1, 0, 1, nu, nv, { color: C.indigo, thickness: 0.006, innerColor: C.indigoDeep, edgeWidth: 0.04, edgeBevel: 0.5, paint: (a, v, p) => indigo(lerp(0.85, rid(a, v), amt), p, lean(rid, a, v)), crease: (a, v) => -0.22 * (1 - rid(a, v)) * amt });
      pallaLay(mantle, 34, 8, pRidge, 0.8);
      const swagRidge = (a: number, v: number): number => pipe(v * 13 + a * 2 + 0.4);
      const swag: Surf = (a, v, out) => {
        const w = 0.11 + 0.045 * Math.sin(Math.PI * a);
        const y = lerp(0.452, 0.3, a) - w * v - 0.035 * Math.sin(Math.PI * a);
        wrapPoint(tab, lerp(0.85, -1.15, a), y, 0.017 + 0.022 * Math.sin(Math.PI * a) * (1 - v * 0.5) + 0.011 * (swagRidge(a, v) - 0.5), out);
      };
      pallaLay(swag, 30, 8, swagRidge);
      const tailRidge = (a: number, v: number): number => pipe(a * 12 + v * 1.3 + 0.8);
      const tail: Surf = (a, v, out) => wrapPoint(tab, lerp(0.74, 1.36, a), lerp(0.455, 0.1, v), 0.019 + 0.012 * (tailRidge(a, v) - 0.5) + 0.01 * v, out);
      pallaLay(tail, 14, 10, tailRidge);
      // woven end-stripes and a fringe on the hanging end
      for (const [v0, v1, c] of [
        [0.88, 0.915, C.saffronPale],
        [0.935, 0.955, C.madderQ],
      ] as const) lay(g, tail, 0, 1, v0, v1, 18, 1, { color: c, off: 0.0014, thickness: 0.0022, edgeBevel: 0.3 });
      for (let i = 0; i <= 11; i++) {
        const q = surfPoint(tail, i / 11, 1, 0.001);
        g.slab(0.004, 0.017, 0.004, { color: g.tone(C.indigoLight, 0.04), materialType: MAT_HAIR, pos: [q[0], q[1] - 0.007, q[2]], rot: [0.05 * Math.sin(i * 2), 0, 0.12 * Math.sin(i * 3.1)], plumMask: 0.15 });
      }
      // the brooch that holds the palla at the shoulder
      const bp = surfPoint(swag, 0.02, 0.12, 0.006);
      g.ring(bp, [0, 0, 1], 0.012, 0.0028, { color: PAL.gilt, materialType: MAT_BRONZE, plumMask: 0.1 });
      g.blob([bp[0], bp[1], bp[2] + 0.002], [0.006, 0.006, 0.003], { color: PAL.giltBright, materialType: MAT_BRONZE, plumMask: 0.1, segs: 7 });
    },
  },

  // The sagum: a thick oblong of coarse brick-red wool worn by the soldier and the traveller, the front
  // edges brought together and pinned at the right shoulder, the right arm left free; fringed at the
  // hem, rain-dark at the shoulders, and mud-grey at the foot.
  sagum_cloak: {
    view: { yaw: 0.4, pitch: 0.14 },
    build: (g) => {
      const rows = [
        [0.0, 0.034, 0.205, 0.165],
        [0.3, 0.125, 0.172, 0.135],
        [0.6, 0.27, 0.15, 0.108],
        [0.85, 0.4, 0.142, 0.092],
        [0.95, 0.452, 0.106, 0.064],
        [1.0, 0.468, 0.074, 0.048],
      ];
      // (lifted so the dark red-brown still reads at slot size: the crowns lit, the valleys deep)
      const wool = cloth("#8d6253", "#704c40", "#4f342b", 31);
      const ridge = (th: number, v: number): number => pipe(th * 2.7 + 1.2 * Math.sin(th * 1.3 + 0.5) + 0.3 * Math.sin(th * 2 + 2.0 * v));
      const amt = (v: number): number => lerp(0.55, 1, smoothstep(0.9, 0.05, v));
      const lo = (v: number): number => lerp(-0.85, -1.5, smoothstep(0.55, 0.93, v));
      const hi = (v: number): number => TAU - lerp(2.3, 1.62, smoothstep(0.55, 0.93, v));
      const bodyAll = bodySurf(rows, (th, v) => amt(v) * 0.075 * (ridge(th, v) - 0.5) + 0.012 * bell(angTo(th, -1.2), 0.45) * smoothstep(0.1, 0.6, v), {
        drop: (th, v) => -0.012 * Math.cos(th * 2 + 0.9) * smoothstep(0.2, 0, v) - 0.03 * bell(angTo(th, -1.35), 0.35) * smoothstep(0.7, 0, v),
      });
      const cape: Surf = (a, v, out) => bodyAll(lerp(lo(v), hi(v), a), v, out);
      const thOf = (a: number, v: number): number => lerp(lo(v), hi(v), a);
      lay(g, cape, 0, 1, 0, 1, 54, 26, {
        color: "#8d6253",
        thickness: 0.008,
        innerColor: "#6a4236",
        edgeWidth: 0.02,
        edgeBevel: 0.5,
        paint: (a, v, p) => {
          const th = thOf(a, v);
          const c = wool(lerp(0.85, ridge(th, v), amt(v)), p, lean((x, y) => ridge(thOf(x, y) , y), a, v, 0.01));
          // the nap: coarse fibres, lighter on the crowns
          c.lerp(col("#a27a66"), 0.22 * smoothstep(0.55, 0.9, vnoise(p.x * 80 + p.z * 40, p.y * 80, 8)));
          // rain-dark across the shoulders with a tide-line, mud at the foot
          c.lerp(col("#4e2a20"), smoothstep(0.84, 0.92, v) * smoothstep(0.5, 0.8, vnoise(p.x * 12, p.z * 12, 3)) * 0.45);
          c.lerp(col("#7a6d5a"), smoothstep(0.1, 0.0, v) * (0.35 + 0.35 * vnoise(p.x * 40, p.z * 40, 7)));
          return c;
        },
        crease: (a, v) => -0.16 * (1 - ridge(thOf(a, v), v)) * amt(v),
      });
      // the left front edge, thrown over the chest and held at the shoulder: a second thickness of cloth
      const ovRidge = (a: number, w: number): number => pipe(a * 7 + w * 2.2 + 0.4);
      const over: Surf = (a, w, out) => {
        const th = lerp(-0.5, 1.35, a);
        const v = lerp(0.975, 0.3 + 0.38 * a, w);
        bodyAll(th, v, out);
        const k = 1.1 + 0.07 * Math.sin(Math.PI * w) + 0.025 * (ovRidge(a, w) - 0.5);
        out.x *= k;
        out.z *= k;
        out.y -= 0.02 * Math.sin(Math.PI * a) * w;
      };
      lay(g, over, 0, 1, 0, 1, 30, 14, {
        color: "#8d6253",
        thickness: 0.008,
        innerColor: "#6a4236",
        edgeWidth: 0.04,
        edgeBevel: 0.5,
        paint: (a, w, p) => wool(lerp(0.85, ovRidge(a, w), 0.9), p, lean(ovRidge, a, w, 0.02)).lerp(col("#a27a66"), 0.2 * smoothstep(0.55, 0.9, vnoise(p.x * 80 + p.z * 40, p.y * 80, 8))),
        crease: (a, w) => -0.26 * (1 - ovRidge(a, w)),
      });
      lay(g, over, 0, 1, 0.94, 1, 30, 1, { color: "#35231f", off: 0.0014, thickness: 0.003, edgeBevel: 0.3 });
      // the weighted hem: a rolled hem with lead weights sewn into it
      const hemPts: V3[] = [];
      for (let i = 0; i <= 16; i++) hemPts.push(surfPoint(cape, i / 16, 0.012, 0.003));
      roll(g, hemPts, () => 0.0085, { color: "#40291f", sides: 6, segs: 32 });
      for (let i = 0; i < 6; i++) {
        const q = surfPoint(cape, 0.1 + i * 0.16, 0.012, 0.012);
        g.blob(q, [0.007, 0.006, 0.006], { color: PAL.lead, materialType: MAT_METAL, plumMask: 0.1, segs: 6 });
      }
      // the hem: a darker woven selvedge, with the fringe of the cut warp ends
      lay(g, cape, 0, 1, 0, 0.03, 70, 1, { color: "#472e29", off: 0.0012, thickness: 0.003, edgeBevel: 0.3 });
      for (let i = 0; i <= 44; i++) {
        const a = i / 44;
        const q = surfPoint(cape, a, 0, 0.001);
        const sway = 0.1 * Math.sin(i * 2.3 + 1);
        g.slab(0.0045, 0.018, 0.0045, { color: g.tone("#5e382c", 0.05), materialType: MAT_HAIR, pos: [q[0], q[1] - 0.005, q[2]], rot: [0.08 * Math.sin(i * 1.7), 0, sway], plumMask: 0.15 });
      }
      // the woven border: a dark band and a pale line above the hem
      lay(g, cape, 0, 1, 0.075, 0.1, 70, 1, { color: "#35231f", off: 0.0014, thickness: 0.0025, edgeBevel: 0.3 });
      lay(g, cape, 0, 1, 0.115, 0.126, 70, 1, { color: "#9b8566", off: 0.0014, thickness: 0.0025, edgeBevel: 0.3 });
      // the free front edge on the right: a woven selvedge band down it
      for (const [a0, a1] of [
        [0, 0.014],
        [0.986, 1],
      ]) lay(g, cape, a0, a1, 0.03, 1, 1, 30, { color: "#472e29", off: 0.0012, thickness: 0.003, edgeBevel: 0.3, edgeWidth: 0.2 });
      // the fibula at the right shoulder: a bronze disc brooch with its pin, pinning the two edges
      const fp = surfPoint(cape, 0.0, 0.93, 0.012);
      const fq = surfPoint(cape, 1.0, 0.93, 0.012);
      const m: V3 = [(fp[0] + fq[0]) / 2, (fp[1] + fq[1]) / 2, (fp[2] + fq[2]) / 2 + 0.012];
      g.ring(m, [0.3, 0, 1], 0.032, 0.0062, { color: PAL.bronze, topColor: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.1, segs: 18 });
      g.ring(m, [0.3, 0, 1], 0.014, 0.0045, { color: PAL.bronzeDark, materialType: MAT_BRONZE, plumMask: 0.1, segs: 12 });
      g.blob([m[0], m[1], m[2] + 0.004], [0.011, 0.011, 0.006], { color: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.1, segs: 8 });
      g.rod([m[0] - 0.04, m[1] + 0.003, m[2] + 0.002], [m[0] + 0.048, m[1] - 0.003, m[2] + 0.006], 0.004, 0.002, { color: PAL.bronzeDark, materialType: MAT_BRONZE, plumMask: 0.1, sides: 5 });
      // a patch sewn over a tear, the stitches round it
      lay(g, cape, 0.66, 0.78, 0.2, 0.31, 3, 3, { color: "#8a5a40", off: 0.0016, thickness: 0.003, edgeBevel: 0.5, edgeWidth: 0.2 });
      const pr: V3[] = [];
      for (let i = 0; i <= 24; i++) {
        const t = (i / 24) * 4;
        const a = t < 1 ? 0.66 + 0.12 * t : t < 2 ? 0.78 : t < 3 ? 0.78 - 0.12 * (t - 2) : 0.66;
        const v = t < 1 ? 0.31 : t < 2 ? 0.31 - 0.11 * (t - 1) : t < 3 ? 0.2 : 0.2 + 0.11 * (t - 3);
        pr.push(surfPoint(cape, a, v, 0.0045));
      }
      stitches(g, pr, 0.003, "#2e1a14");
    },
  },

  // The cucullus: a short cape of thick fulled wool, greyer than a soldier's sagum, closed all round and
  // pulled on over the head, its pointed hood up over an unseen head. A madder cord binds the hem and the
  // slit at the throat and has worn through at the hem, where the wool frays; the face is a rolled edge;
  // the hood is seamed up the back, a horn toggle crosses the slit, the hem is dark with road mud and the
  // shoulders and the point are faded by the sun.
  cucullus_hood: {
    view: { yaw: 0.5, pitch: 0.14 },
    build: (g) => {
      // (the studio's light warms and lifts wool: these are judged on the sheet, not the hex)
      const BASE = "#5b4f45";
      const wool = cloth(BASE, "#473c34", "#322923", 41);
      const LIGHT = col("#76695b");
      const DEEP = col("#342b25");
      const MUD = col("#352c25");
      const DUST = col("#716659");
      // the weave: a coarse yarn, thick and thin, so the cloth is faintly banded across and pilled
      const woven = (c: THREE.Color, p: THREE.Vector3): THREE.Color => {
        const slub = vnoise(p.y * 55 + 2.5 * vnoise(p.x * 14, p.z * 14, 2), (p.x + p.z) * 6, 11);
        c.lerp(LIGHT, 0.24 * smoothstep(0.58, 0.85, slub)).lerp(DEEP, 0.18 * smoothstep(0.42, 0.15, slub));
        return c.lerp(LIGHT, 0.14 * smoothstep(0.7, 0.9, vnoise(p.x * 80 + p.z * 30, p.y * 80, 8)));
      };

      // --- the cape: over the shoulders and down to the elbows, standing on its hem
      const rows = [
        [0.0, 0.007, 0.222, 0.17],
        [0.35, 0.07, 0.2, 0.152],
        [0.62, 0.128, 0.172, 0.13],
        [0.84, 0.17, 0.125, 0.1],
        [1.0, 0.196, 0.082, 0.074],
      ];
      // soft pipes hanging from the shoulders, growing toward the hem (whole turns, so the cloth meets itself)
      const ridge = (th: number, v: number): number => pipe(th * 7 + 1.1 * Math.sin(th * 2 + 0.5) + v * 1.1);
      const amt = (v: number): number => smoothstep(0.85, 0.1, v);
      // where the hem's cord has worn through and the wool is fraying (radians round from the front)
      const FRAY = [1.95, 4.2];
      const fray = (th: number): number => Math.max(...FRAY.map((f) => bell(angTo(th, f), 0.17)));
      const body = bodySurf(rows, (th, v) => 0.018 * amt(v) * (ridge(th, v) - 0.5) + 0.004 * smoothstep(0.75, 0.95, v), {
        drop: (th, v) => (0.008 * (1 - ridge(th, v)) - 0.004 * Math.cos(2 * th) + 0.004 * fray(th)) * smoothstep(0.25, 0, v),
      });
      // the slit at the throat, so it goes on over the head
      const gap = (v: number): number => 0.2 * smoothstep(0.6, 1, clamp(v, 0, 1));
      const thOf = (a: number, v: number): number => lerp(gap(v), TAU - gap(v), a);
      const cape: Surf = (a, v, out) => body(thOf(a, v), v, out);
      const capePaint = (a: number, v: number, p: THREE.Vector3): THREE.Color => {
        const th = thOf(a, v);
        const k = amt(v);
        const c = woven(wool(lerp(0.8, ridge(th, v), k), p, lean(ridge, th, v, 0.05) * k), p);
        // faded where the sun falls on the shoulders; dark with mud and wet along the hem, more where it frays
        c.lerp(DUST, 0.32 * smoothstep(0.6, 0.9, v) * smoothstep(0.25, 0.8, Math.abs(Math.sin(th))));
        return c.lerp(MUD, (1 - smoothstep(0, 0.16 + 0.08 * fray(th), v)) * (0.35 + 0.35 * vnoise(p.x * 20, p.z * 20, 3)));
      };
      lay(g, cape, 0, 1, 0, 1, 56, 22, {
        color: BASE,
        thickness: 0.006,
        innerColor: "#40352d",
        edgeWidth: 0.02,
        edgeBevel: 0.4,
        paint: capePaint,
        crease: (a, v) => -0.34 * Math.pow(1 - ridge(thOf(a, v), v), 1.5) * amt(v),
      });

      // --- the hood: up over the head, open at the face, drawn up to a point that leans back
      const HOOD = [
        [0.0, 0.07, 0.066],
        [0.13, 0.084, 0.088],
        [0.32, 0.092, 0.1],
        [0.48, 0.084, 0.092],
        [0.64, 0.056, 0.064],
        [0.82, 0.026, 0.03],
        [1.0, 0.0, 0.0],
      ];
      const F0 = 0.1;
      const F1 = 0.54;
      const face = (v: number): number => {
        const s = clamp((v - F0) / (F1 - F0), 0, 1);
        // an egg: drawn in to the chin, broad across the brow
        return 0.92 * Math.pow(Math.sin(Math.PI * s), 0.5) * (0.66 + 0.34 * smoothstep(0, 0.65, s));
      };
      const hRidge = (th: number, v: number): number => pipe(th * 3 + 1.1 + v * 2.4);
      const hk = (v: number): number => 1 - smoothstep(0.3, 0.8, v);
      const hTh = (a: number, v: number): number => lerp(face(clamp(v, 0, 1)), TAU - face(clamp(v, 0, 1)), a);
      const hood: Surf = (a, v, out) => {
        const t = clamp(v, 0, 1);
        const th = hTh(a, v);
        const d = 1 + 0.06 * (hRidge(th, t) - 0.5) * hk(t);
        // the point falls back a little under its own weight
        const y = 0.172 + 0.31 * t + (v - t) * 0.1 - 0.045 * smoothstep(0.7, 1, t);
        const cz = -0.012 - 0.1 * Math.pow(t, 2.6);
        out.set(Math.sin(th) * along(HOOD, t, 1) * d, y, cz + Math.cos(th) * along(HOOD, t, 2) * d);
      };
      lay(g, hood, 0, 1, 0, 1, 40, 26, {
        color: BASE,
        thickness: 0.006,
        innerColor: "#3d332b",
        edgeWidth: 0.03,
        edgeBevel: 0.35,
        paint: (a, v, p) => {
          const th = hTh(a, v);
          const c = woven(wool(lerp(0.85, hRidge(th, v), hk(v)), p, lean(hRidge, th, v, 0.05) * hk(v)), p);
          return c.lerp(DUST, 0.38 * smoothstep(0.5, 1, v));
        },
        crease: (a, v) => -0.22 * (1 - hRidge(hTh(a, v), v)) * hk(v),
      });
      // the face: the wool turned back on itself in a soft roll, rubbed pale
      const rim: V3[] = [];
      for (let i = 0; i <= 13; i++) rim.push(surfPoint(hood, 0, lerp(F0 + 0.004, F1 - 0.004, i / 13), 0.002));
      for (let i = 13; i >= 0; i--) rim.push(surfPoint(hood, 1, lerp(F0 + 0.004, F1 - 0.004, i / 13), 0.002));
      roll(g, rim, (t) => 0.0052 + 0.0012 * Math.sin(t * Math.PI * 2 - 1.6), {
        color: "#6b5e50",
        closed: true,
        sides: 6,
        segs: 48,
        edgeBevel: 0.3,
        paint: (t, _a, p) => woven(col("#6b5e50").lerp(DUST, 0.3 * vnoise(t * 30, 1, 4)), p),
        bump: (t) => 0.12 * Math.sin(t * 70),
      });

      // --- the madder cord along the hem, broken where it has worn through, and the wool frayed there
      const MADDER = "#5d352e";
      const hemAt = (th: number): V3 => surfPoint(cape, th / TAU, 0.006, 0.0032);
      const cut = 0.24;
      const runs: [number, number][] = [
        [FRAY[1] + cut - TAU, FRAY[0] - cut],
        [FRAY[0] + cut, FRAY[1] - cut],
      ];
      for (const [t0, t1] of runs) {
        const pts: V3[] = [];
        const n = Math.max(6, Math.round((t1 - t0) * 9));
        for (let i = 0; i <= n; i++) pts.push(hemAt((lerp(t0, t1, i / n) + TAU) % TAU));
        roll(g, pts, () => 0.0032, { color: MADDER, sides: 5, segs: n * 3, paint: (_t, _a, p) => col(MADDER).lerp(col("#4d2a25"), 0.4 * vnoise(p.x * 70, p.z * 70, 5)), bump: (t, a) => 0.25 * Math.sin(t * n * 9 + a) });
      }
      for (const f of FRAY) {
        // the cord's frayed ends, and loose threads of the wool hanging out of the worn hem
        for (const e of [f - cut, f + cut]) {
          const p = hemAt(e);
          g.blob(p, [0.0045, 0.0042, 0.0045], { color: "#5a332c", materialType: MAT_HAIR, plumMask: 0.2, segs: 6 });
        }
        for (let k = 0; k < 8; k++) {
          const th = f + (k - 3.5) * 0.045 + 0.012 * Math.sin(k * 7.1);
          const a = th / TAU;
          const root = surfPoint(cape, a, 0.03, 0.001);
          const n = surfNormal(cape, a, 0.03);
          const l = Math.hypot(n[0], n[1], n[2]) || 1;
          const len = 0.012 + 0.012 * (0.5 + 0.5 * Math.sin(k * 3.7 + f));
          const tip: V3 = [root[0] + (n[0] / l) * len * 0.7, Math.max(0.003, root[1] - len * 0.75), root[2] + (n[2] / l) * len * 0.7];
          g.rod(root, tip, 0.0022, 0.0009, { color: k % 3 ? "#54483e" : "#40362f", materialType: MAT_TEXTILE, plumMask: 0.2, sides: 4 });
        }
      }
      // the throat slit, bound in the same cord
      const slit: V3[] = [];
      for (let i = 8; i >= 0; i--) slit.push(surfPoint(cape, 0, lerp(0.62, 0.99, i / 8), 0.0025));
      for (let i = 1; i <= 8; i++) slit.push(surfPoint(cape, 1, lerp(0.62, 0.99, i / 8), 0.0025));
      roll(g, slit, () => 0.0028, { color: MADDER, sides: 5, segs: 40 });

      // seams: whipped up the back of the hood, and round the neck where the hood is sewn to the cape
      const back: V3[] = [];
      for (let i = 0; i <= 24; i++) back.push(surfPoint(hood, 0.5 + 0.01 * (i % 2 ? 1 : -1), lerp(0.05, 0.9, i / 24), 0.0035));
      stitches(g, back, 0.0026, "#3e322a");
      const neck: V3[] = [];
      for (let i = 0; i <= 30; i++) neck.push(surfPoint(cape, lerp(0.06, 0.94, i / 30), 0.955, 0.0035));
      stitches(g, neck, 0.0026, "#3e322a");

      // a horn toggle across the slit, held by a loop of the cord
      const L = surfPoint(cape, 0, 0.84, 0.006);
      const Rr = surfPoint(cape, 1, 0.84, 0.006);
      const mid: V3 = [(L[0] + Rr[0]) / 2, (L[1] + Rr[1]) / 2 + 0.002, (L[2] + Rr[2]) / 2 + 0.006];
      g.rod([L[0] + 0.004, L[1] + 0.004, L[2] + 0.002], [Rr[0] - 0.004, Rr[1] - 0.002, Rr[2] + 0.002], 0.0045, 0.0055, { color: "#a08c6c", topColor: "#b7a483", materialType: MAT_ORGANIC, plumMask: 0.15, sides: 7 });
      g.blob([mid[0], mid[1] + 0.0005, mid[2] - 0.0015], [0.0062, 0.0062, 0.0062], { color: "#8c7a5e", materialType: MAT_ORGANIC, plumMask: 0.15, segs: 7 });
      g.ring([Rr[0] - 0.006, Rr[1] - 0.001, Rr[2] + 0.001], [0, 0, 1], 0.009, 0.0026, { color: MADDER, materialType: MAT_HAIR, plumMask: 0.2, segs: 10 });
    },
  },

  // Calcei patricii: a pair of high shoes of crimson hide, the ankle cuff laced round with black thongs,
  // an ivory crescent (the lunula) at each ankle, the soles welted and stitched.
  leather_calcei: {
    view: { yaw: 0.5, pitch: 0.55 },
    build: (g) => {
      // (lifted so the crimson reads at slot size; the inside of the quarters is shade, not black)
      const RED = "#9a5049";
      const REDD = "#763f39";
      const BLACK = "#2a211e";
      const L = 0.245;
      const X0 = -0.115;
      const SOLE = 0.013;
      const sOf = (th: number): number => 0.5 + 0.5 * Math.cos(th);
      const halfW = (s: number): number => 0.056 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(clamp(s, 0, 1), 0.82))), 0.52) * (1 - 0.18 * s);
      const topH = (s: number): number => 0.034 + 0.034 * Math.pow(Math.max(0, 1 - s), 1.0) + 0.02 * bell(s - 0.58, 0.2);
      const shoe = (ox: number, oz: number, yaw: number, seed: number, tilt = 0, nails = false): void => {
        const cy = Math.cos(yaw);
        const sy = Math.sin(yaw);
        const cr = Math.cos(tilt);
        const sr = Math.sin(tilt);
        const WZ = 0.062;
        const T = (x: number, y: number, z: number, out: THREE.Vector3): void => {
          const zz = z + WZ;
          const yy = y * cr + zz * sr;
          const zr = zz * cr - y * sr - WZ;
          out.set(ox + x * cy + zr * sy, yy, oz - x * sy + zr * cy);
        };
        const TV = (x: number, y: number, z: number): V3 => {
          const o = new THREE.Vector3();
          T(x, y, z, o);
          return [o.x, o.y, o.z];
        };
        // the sole and its welt: a plate of darker hide, a little proud of the upper
        g.patch(
          40,
          2,
          (u, v, out) => {
            const th = u * TAU;
            const s = sOf(th);
            T(X0 + L * s, lerp(0.0, SOLE, v), Math.sign(Math.sin(th)) * halfW(s) * 1.07, out);
          },
          { color: "#5c4535", closeU: true, flip: true, materialType: MAT_LEATHER, plumMask: 0.25, edgeBevel: 0.4, paint: (u, v) => col("#5c4535").lerp(col("#8a765e"), smoothstep(0.5, 1, v) * 0.6) }
        );
        // the upper: one loft from heel to toe. Over the toe it arches closed; toward the heel the top folds
        // inward and down to the insole, so the quarters stand up round the ankle as an open trough.
        const rimH = (s: number): number => 0.03 + 0.046 * smoothstep(0.62, 0.08, s);
        const TR: readonly (readonly [number, number])[] = [
          [1, 0],
          [1.03, 0.55],
          [0.98, 1],
          [0.7, 0.66],
          [0.24, 0.1],
          [-0.24, 0.1],
          [-0.7, 0.66],
          [-0.98, 1],
          [-1.03, 0.55],
          [-1, 0],
        ];
        const wrinkle = (s: number): number => Math.max(0, Math.sin(s * 40 + seed)) * smoothstep(0.5, 0.62, s) * smoothstep(0.85, 0.7, s);
        const anchor = (k: number, s: number, o: number, out: [number, number]): void => {
          const ph = (k * Math.PI) / 9;
          const w = halfW(s);
          const h = topH(s);
          out[0] = lerp(Math.cos(ph), TR[k][0], o) * w;
          out[1] = lerp(h * Math.pow(Math.max(0, Math.sin(ph)), 0.7), TR[k][1] * rimH(s), o);
        };
        const A: [number, number] = [0, 0];
        const B: [number, number] = [0, 0];
        const C0: [number, number] = [0, 0];
        const D: [number, number] = [0, 0];
        g.patch(
          36,
          22,
          (u, v, out) => {
            const s = clamp(v, 0, 1);
            const o = smoothstep(0.5, 0.3, s);
            const f = clamp(u, 0, 1) * 9;
            const i = Math.min(8, Math.floor(f));
            const t = f - i;
            anchor(Math.max(0, i - 1), s, o, A);
            anchor(i, s, o, B);
            anchor(i + 1, s, o, C0);
            anchor(Math.min(9, i + 2), s, o, D);
            const cr = (a: number, b: number, c: number, d: number): number => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
            const wr = 1 + 0.04 * wrinkle(s);
            T(X0 + L * s, SOLE + Math.max(0.002, cr(A[1], B[1], C0[1], D[1])) * wr, cr(A[0], B[0], C0[0], D[0]) * (1 - 0.05 * wrinkle(s)), out);
          },
          {
            color: RED,
            thickness: 0.0042,
            innerColor: REDD,
            materialType: MAT_LEATHER,
            plumMask: 0.25,
            edgeBevel: 0.4,
            paint: (u, v, p) => {
              const c = col(RED).lerp(col(REDD), 0.25 * vnoise(p.x * 30, p.z * 30, seed + 3) + 0.3 * wrinkle(v));
              c.lerp(col("#b07a62"), smoothstep(0.8, 0.98, v) * smoothstep(0.15, 0.6, vnoise(p.x * 60 + p.z * 40, p.y * 60, seed)) * 0.8);
              // the hide is rubbed paler over the toe and along the top of the vamp
              c.lerp(col("#a65a4c"), 0.35 * smoothstep(0.55, 0.95, v) * smoothstep(0.6, 0.95, (p.y - SOLE) / 0.07));
              c.lerp(col(REDD), smoothstep(0.05, 0.0, p.y - SOLE) * 0.4);
              return c;
            },
            crease: (u, v) => -0.5 * wrinkle(v) - 0.25 * smoothstep(0.55, 0.62, v) * smoothstep(0.7, 0.62, v),
          }
        );
        // the seam up the vamp: a row of stitches along the top of the toe
        const vs: V3[] = [];
        for (let i = 0; i <= 26; i++) {
          const sv = 0.52 + (i / 26) * 0.4;
          vs.push(TV(X0 + L * sv, SOLE + topH(sv) + 0.0025, 0));
        }
        stitches(g, vs, 0.003, "#d8c9a6");
        // a thong that wraps the back of the ankle and ties to the first eyelets
        const wrapPts: V3[] = [];
        for (let i = 0; i <= 14; i++) {
          const t = i / 14;
          const sw = t < 0.5 ? 0.1 * (1 - 2 * t) : 0.1 * (2 * t - 1);
          const side = t < 0.5 ? 1 : -1;
          wrapPts.push(TV(X0 + L * sw, SOLE + rimH(sw) * 0.55, side * halfW(sw) * 1.07));
        }
        g.cord(wrapPts, 0.0026, { color: BLACK, materialType: MAT_LEATHER, plumMask: 0.2, sides: 5 });
        // the padded rim of the quarters, round the heel and down both sides to the instep
        const rim: V3[] = [];
        for (let i = 0; i <= 16; i++) {
          const t = i / 16;
          const s = t < 0.5 ? 0.43 * (1 - 2 * t) : 0.43 * (2 * t - 1);
          const side = t < 0.5 ? 1 : -1;
          rim.push(TV(X0 + L * s, SOLE + rimH(s) + 0.002, side * halfW(s) * 0.97));
        }
        roll(g, rim, () => 0.0052, { color: toneHex(RED, 0.04), sides: 6, segs: 34, materialType: MAT_LEATHER });
        // the black thongs: from an eyelet on one quarter to the next one across, crossing over the tongue
        const eye = (k: 1 | -1, s: number): V3 => TV(X0 + L * s, SOLE + rimH(s) + 0.004, k * halfW(s) * 0.97);
        const ss = [0.1, 0.19, 0.28, 0.37];
        for (let i = 0; i < ss.length - 1; i++) {
          for (const k of [1, -1] as const) {
            const a = eye(k, ss[i]);
            const b = eye(-k as 1 | -1, ss[i + 1]);
            const m: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.004, (a[2] + b[2]) / 2];
            g.cord([a, m, b], 0.0026, { color: BLACK, materialType: MAT_LEATHER, plumMask: 0.2, sides: 5 });
          }
        }
        for (const s of ss) for (const k of [1, -1] as const) g.blob(eye(k, s), [0.0045, 0.0035, 0.0045], { color: BLACK, materialType: MAT_LEATHER, plumMask: 0.2, segs: 6 });
        // the thong's ends, knotted at the first eyelets and hanging out over the quarter
        for (const k of [-1, 1] as const) {
          const e = eye(k, ss[0]);
          g.cord([e, [e[0] - 0.01 * cy, e[1] + 0.004, e[2] + k * 0.014 * cy], [e[0] - 0.014 * cy, e[1] - 0.02, e[2] + k * 0.026 * cy]], 0.0024, { color: BLACK, materialType: MAT_LEATHER, plumMask: 0.2, sides: 5 });
        }
        // the lunula: an ivory crescent riveted on each ankle, opening upward
        for (const side of [1, -1]) {
          const lp = TV(X0 + L * 0.14, SOLE + rimH(0.14) * 0.5, side * (halfW(0.14) * 1.05 + 0.004));
          g.ring(lp, [0, 0, side], 0.0135, 0.0034, { color: PAL.boneBright, materialType: MAT_ORGANIC, plumMask: 0.1, arc: Math.PI * 1.1, segs: 14, sides: 5 });
        }
        if (nails) {
          // the sole seen from below: a plate of hide studded with hobnails, a heel of stacked lifts
          g.patch(
            40,
            4,
            (u, v, out) => {
              const th = u * TAU;
              const sv = sOf(th);
              const k = 1 - v;
              T(X0 + L * lerp(sv, 0.5, v), 0, Math.sign(Math.sin(th)) * halfW(sv) * 1.07 * k, out);
            },
            { color: "#654c38", closeU: true, thickness: 0.004, innerColor: "#2a1d17", materialType: MAT_LEATHER, plumMask: 0.25, edgeBevel: 0.4, paint: (u, v, p) => col("#654c38").lerp(col("#957f63"), 0.55 * vnoise(p.x * 60 + p.z * 40, p.y * 60, 4)) }
          );
          const down: V3 = (() => {
            const a0 = TV(0, 0, 0);
            const a1 = TV(0, -1, 0);
            return [a1[0] - a0[0], a1[1] - a0[1], a1[2] - a0[2]];
          })();
          for (let i = 0; i < 22; i++) {
            const th = ((i + 0.5) / 22) * TAU;
            const sv = sOf(th);
            for (const k of [0.84, 0.58]) {
              if (k < 0.7 && i % 2) continue;
              g.rivet(TV(X0 + L * lerp(sv, 0.5, 1 - k), -0.0005, Math.sign(Math.sin(th)) * halfW(sv) * 1.07 * k), down, 0.0042, { color: PAL.ironDark, materialType: MAT_METAL, plumMask: 0.1 });
            }
          }
          for (let i = 0; i < 6; i++) g.rivet(TV(X0 + L * (0.33 + 0.07 * (i % 3)), -0.0005, (Math.floor(i / 3) - 0.5) * 0.03), down, 0.0042, { color: PAL.ironDark, materialType: MAT_METAL, plumMask: 0.1 });
        }
        // the welt, stitched
        const st: V3[] = [];
        for (let i = 0; i < 32; i++) {
          const th = (i / 32) * TAU;
          const s = sOf(th);
          st.push(TV(X0 + L * s, SOLE + 0.0015, Math.sign(Math.sin(th)) * halfW(s) * 0.98));
        }
        stitches(g, st, 0.0028, "#d8c9a6");
      };
      shoe(0.0, 0.075, -0.08, 1);
      shoe(0.03, -0.09, 0.25, 5, 1.2, true);
    },
  },

  // The petasus: a broad plaited-straw hat with a low crown, the plait coiled from the crown out to the
  // brim, the rim bound with a darker braid, a madder band round the crown and a cord to go under the chin.
  straw_petasus: {
    view: { yaw: 0.4, pitch: 0.4 },
    build: (g) => {
      // straw is a dulled ochre-tan, banded by the plait and greyed by the sun, never one yellow sheet
      const STRAW = "#857857";
      const profile: [number, number][] = [
        [0.27, 0.012],
        [0.22, 0.014],
        [0.16, 0.022],
        [0.115, 0.032],
        [0.103, 0.05],
        [0.098, 0.1],
        [0.092, 0.15],
        [0.07, 0.175],
        [0.03, 0.186],
        [0.0, 0.188],
      ];
      const coil = (r: number, th: number): number => {
        // the plait coils outward: a ridge every 7 mm of radius, each plait a slanting chevron
        const k = r * 72 + th / TAU;
        return Math.abs(((k % 1) + 1) % 1 - 0.5) * 2;
      };
      turned(g, profile, {
        color: STRAW,
        thickness: 0.004,
        innerColor: "#7f6f4f",
        materialType: MAT_ORGANIC,
        plumMask: 0.1,
        segs: 48,
        rows: 40,
        wobble: 0.012,
        relief: (v, th) => 0.0012 * Math.sin(v * 130 + th),
        paint: (v, th, y, r) => {
          const c = col(STRAW);
          const ch = (((th / TAU) * 90 + r * 72 * 2) % 1 + 1) % 1;
          c.multiplyScalar(0.72 + 0.36 * coil(r, th) + 0.1 * (ch > 0.5 ? 1 : 0));
          c.lerp(col("#c4b48c"), smoothstep(0.6, 0.92, ringNoise(th, 3, y * 20, 5)) * 0.3);
          c.lerp(col("#6e5a34"), smoothstep(0.58, 0.88, ringNoise(th, 6, r * 40, 11)) * 0.4);
          // sun-greyed where it has been worn longest: the crown and the brim's outer ring
          c.lerp(col("#8a8574"), 0.35 * smoothstep(0.5, 0.85, ringNoise(th, 2, y * 9 + r * 6, 17)) * (smoothstep(0.12, 0.18, y) + smoothstep(0.2, 0.26, r)));
          return c;
        },
        crease: (v) => -0.15 * smoothstep(0.55, 0.62, v) * (1 - smoothstep(0.62, 0.7, v)),
      });
      // the bound rim: a darker braid round the edge
      g.ring([0, 0.013, 0], [0, 1, 0], 0.268, 0.0055, { color: "#6a5a3b", materialType: MAT_ORGANIC, plumMask: 0.1, segs: 72, sides: 6 });
      // coils of straw ends poking out of the binding
      for (let i = 0; i < 22; i++) {
        const th = (i / 22) * TAU + 0.07;
        g.slab(0.003, 0.017, 0.003, { color: g.tone("#a7976d", 0.05), materialType: MAT_HAIR, pos: [Math.sin(th) * 0.272, 0.014, Math.cos(th) * 0.272], rot: [0, th, 1.3 + 0.2 * Math.sin(i)], plumMask: 0.15 });
      }
      // the band round the crown: dyed madder wool, lapped and sewn
      const band: V3[] = [];
      for (let i = 0; i < 24; i++) band.push([Math.sin((i / 24) * TAU) * 0.1, 0.075, Math.cos((i / 24) * TAU) * 0.1]);
      g.ribbon(band, (t, p) => [p.x, 0, p.z], 0.034, 0.005, { color: C.madderQ, materialType: MAT_TEXTILE, closed: true, plumMask: 0.2, samples: 48, polyline: false });
      g.rivet([0, 0.075, 0.104], [0, 0, 1], 0.005, { color: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.1 });
      // the chin cord: two lengths from the brim, knotted with a toggle
      for (const k of [-1, 1]) {
        g.cord([[k * 0.1, 0.02, 0.19], [k * 0.14, 0.03, 0.235], [k * 0.15, 0.012, 0.275], [k * 0.12, 0.006, 0.31]], 0.0032, { color: PAL.leather, materialType: MAT_HAIR, plumMask: 0.2, sides: 5 });
        g.blob([k * 0.1, 0.021, 0.19], [0.006, 0.005, 0.006], { color: PAL.leatherDark, materialType: MAT_LEATHER, plumMask: 0.2, segs: 6 });
      }
      g.blob([0.12, 0.007, 0.314], [0.006, 0.006, 0.006], { color: PAL.leatherDark, materialType: MAT_LEATHER, plumMask: 0.2, segs: 6 });
    },
  },

  // The pera: a bag of ox-hide with a long buckled flap, stitched at the seams, a broad shoulder strap
  // riveted at either side and carried up in a loop.
  leather_satchel: {
    view: { yaw: 0.35, pitch: 0.3 },
    build: (g) => {
      const rows = [
        [0.0, 0.01, 0.168, 0.052],
        [0.2, 0.06, 0.17, 0.062],
        [0.6, 0.16, 0.168, 0.065],
        [1.0, 0.27, 0.162, 0.056],
      ];
      const HIDE = "#7e5738";
      const hide = (p: THREE.Vector3, v: number, seed: number): THREE.Color => {
        const c = col(HIDE).lerp(col("#6b4527"), 0.35 * vnoise(p.x * 18 + p.z * 9, p.y * 18, seed));
        c.lerp(col("#a77a52"), smoothstep(0.6, 0.9, vnoise(p.x * 40, p.y * 40 + p.z * 25, seed + 5)) * 0.3);
        c.lerp(col("#4e3320"), smoothstep(0.3, 0, v) * 0.4);
        return c;
      };
      const body = bodySurf(rows, (th, v) => 0.003 * (vnoise(th * 3, v * 5, 4) - 0.5), { sq: 5 });
      lay(g, body, 0, TAU, 0, 1, 56, 14, { color: HIDE, closeU: true, thickness: 0.006, innerColor: "#3d2a1e", materialType: MAT_LEATHER, plumMask: 0.25, edgeBevel: 0.5, paint: (th, v, p) => hide(p, v, 3) });
      // the base: a darker, thicker piece of hide stitched round the bottom
      lay(g, body, 0, TAU, 0, 0.1, 56, 1, { color: "#5d3c24", closeU: true, off: 0.0016, thickness: 0.003, materialType: MAT_LEATHER, plumMask: 0.25, edgeBevel: 0.4 });
      // side seams, whipped
      for (const sx of [-1, 1] as const) {
        const sp: V3[] = [];
        for (let i = 0; i <= 18; i++) sp.push(surfPoint(body, sx * (Math.PI / 2) + 0.025 * (i % 2 ? 1 : -1), 0.08 + (i / 18) * 0.88, 0.003));
        stitches(g, sp, 0.0032, "#d6c39a");
      }
      // the flap: over the top and down the front, its tip rounded, rolled at the edge
      const dropOf = (a: number): number => 0.105 + 0.045 * (1 - Math.pow(2 * a - 1, 2));
      const flap: Surf = (a, v, out) => {
        const top = 0.112;
        const total = top + dropOf(a);
        const q = v * total;
        const x = lerp(-0.168, 0.168, a) * (1 - 0.1 * smoothstep(top, total, q));
        if (q < top) out.set(x, 0.278 + 0.008 * Math.sin((q / top) * Math.PI), -0.054 + q);
        else out.set(x, 0.278 - (q - top), 0.062 + 0.008 * Math.sin(((q - top) / (total - top)) * 1.4) * 0.0 + 0.004 * ((q - top) / (total - top)));
      };
      lay(g, flap, 0, 1, 0, 1, 30, 18, { flip: true, color: HIDE, thickness: 0.006, innerColor: "#3d2a1e", materialType: MAT_LEATHER, plumMask: 0.25, edgeWidth: 0.03, edgeBevel: 0.55, paint: (a, v, p) => hide(p, 1, 9).lerp(col("#6b4527"), smoothstep(0.85, 1, v) * 0.35).lerp(col("#b08560"), 0.25 * smoothstep(0.55, 0.9, vnoise(p.x * 30, p.y * 30, 14))) });
      const fs: V3[] = [];
      for (let i = 0; i <= 30; i++) fs.push(surfPoint(flap, 0.03 + (i / 30) * 0.94, 0.935 - 0.12 * Math.pow(Math.abs(2 * (0.03 + (i / 30) * 0.94) - 1), 2) * 0.35, 0.0045));
      stitches(g, fs, 0.0032, "#d6c39a");
      // the buckle strap: sewn to the tip of the flap, passing through a buckle on a tab riveted to the front
      const tipY = 0.278 - 0.112 - dropOf(0.5) + 0.0;
      void tipY;
      const tp = surfPoint(flap, 0.5, 0.96, 0.004);
      g.ribbon([[0, tp[1] + 0.012, tp[2]], [0, tp[1] - 0.02, tp[2] + 0.004], [0, tp[1] - 0.045, tp[2] + 0.006]], [0, 0, 1], 0.03, 0.005, { color: g.tone(PAL.leatherDark, 0.03), materialType: MAT_LEATHER, plumMask: 0.3, samples: 8, polyline: true });
      g.ribbon([[0, tp[1] - 0.04, 0.058], [0, tp[1] - 0.075, 0.058]], [0, 0, 1], 0.036, 0.005, { color: "#5d3c24", materialType: MAT_LEATHER, plumMask: 0.3, samples: 4, polyline: true });
      g.buckle([0, tp[1] - 0.05, 0.066], [0, 0, 1], [0, 1, 0], 0.034, { color: PAL.brass, topColor: PAL.brassBright, plumMask: 0.1 });
      for (const sx of [-1, 1]) g.rivet([sx * 0.011, tp[1] - 0.07, 0.0645], [0, 0, 1], 0.0045, { color: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.1 });
      // the strap: a wide band riveted to a tab at each side, carried up in a loop
      const loop: V3[] = [];
      for (let i = 0; i <= 14; i++) {
        const t = i / 14;
        const x = -0.172 * Math.cos(Math.PI * t);
        const y = 0.215 + 0.255 * Math.pow(Math.sin(Math.PI * t), 0.85);
        loop.push([x * (1 - 0.18 * Math.sin(Math.PI * t)), y, 0.012 * Math.sin(Math.PI * t) ]);
      }
      g.ribbon(loop, [0, 0, 1], 0.028, 0.006, { color: g.tone("#6a4528", 0.03), materialType: MAT_LEATHER, plumMask: 0.3, samples: 40 });
      for (const sx of [-1, 1]) {
        g.ribbon([[sx * 0.168, 0.255, 0.0], [sx * 0.172, 0.215, 0.0], [sx * 0.172, 0.18, 0.0]], [0, 0, 1], 0.034, 0.006, { color: "#5d3c24", materialType: MAT_LEATHER, plumMask: 0.3, samples: 6, polyline: true });
        g.rivets([[sx * 0.172, 0.23, 0.0095], [sx * 0.172, 0.2, 0.0095]], [0, 0, 1], 0.0048, { color: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.1 });
      }
      // a keeper and an adjusting buckle part-way up the strap
      const kp = loop[3];
      g.buckle([kp[0], kp[1], kp[2] + 0.007], [0, 0, 1], [0, 1, 0], 0.03, { color: PAL.brass, topColor: PAL.brassBright, plumMask: 0.1 });
    },
  },

  // A medieval Roman baron's surcoat: crimson wool to the knee with wide hanging sleeves, a collar, hem and
  // sleeve edges of white ermine spotted with black tails, a gilt band above the hem and a gilt roundel on
  // the breast, a cream cotte showing at the opening and a gilt cord at the waist.
  medieval_surcoat: {
    view: { yaw: 0.3, pitch: 0.14 },
    build: (g) => {
      const rows = [
        [0.0, 0.014, 0.172, 0.118],
        [0.3, 0.14, 0.15, 0.1],
        [0.55, 0.26, 0.128, 0.085],
        [0.75, 0.355, 0.126, 0.08],
        [0.9, 0.42, 0.13, 0.07],
        [0.96, 0.445, 0.1, 0.05],
        [1.0, 0.456, 0.068, 0.04],
      ];
      const crim = cloth("#76302f", "#561f24", "#3d161b", 51);
      const ridge = (th: number, v: number): number => pipe(th * 6 + 1.3 * Math.sin(th * 2 + 0.4) + v * 1.2);
      const amt = (v: number): number => lerp(0.3, 1, smoothstep(0.7, 0.05, v));
      const body = bodySurf(rows, (th, v) => amt(v) * 0.026 * (ridge(th, v) - 0.5), { drop: (th, v) => -0.012 * Math.cos(th * 2 + 0.8) * smoothstep(0.25, 0, v) });
      lay(g, body, 0, TAU, 0, 1, 64, 26, {
        color: "#76302f",
        closeU: true,
        edgeWidth: 0.02,
        paint: (th, v, p) => crim(lerp(0.85, ridge(th, v), amt(v)), p, lean(ridge, th, v)).lerp(col("#6a5a52"), smoothstep(0.05, 0, v) * 0.3),
        crease: (th, v) => -0.22 * (1 - ridge(th, v)) * amt(v),
      });
      lining(g, body, 0, TAU, 0.86, 1, 28, 4, C.hollow);
      // the opening down the front: the cream cotte shows between two ermine bands
      lay(g, body, -0.065, 0.065, 0.075, 1, 3, 20, { color: C.woolCream, off: 0.0016, thickness: 0.003, edgeBevel: 0.4, paint: (a, v, p) => col(C.woolCream).lerp(col(C.woolShade), 0.4 * smoothstep(0.55, 0.9, vnoise(p.x * 30, p.y * 30, 4)) + 0.3 * smoothstep(0.6, 0.9, v)) });
      const ermine = (p: THREE.Vector3, k = 3): THREE.Color => col(C.ermine).lerp(col(C.ermineShade), 0.35 * vnoise(p.x * 40, p.y * 40 + p.z * 20, k));
      for (const s of [-1, 1]) lay(g, body, s * 0.085 - 0.02, s * 0.085 + 0.02, 0.06, 1, 2, 20, { color: C.ermine, off: 0.003, thickness: 0.005, edgeBevel: 0.7, edgeWidth: 0.3, materialType: MAT_HAIR, plumMask: 0.2, paint: (a, v, p) => ermine(p) });
      // hem: a thick roll of ermine with black tails
      const spots = (pts: V3[], dy: number): void => {
        pts.forEach((q, i) => g.blob([q[0], q[1] + dy, q[2]], [0.0034, 0.0075, 0.0032], { color: "#2a2422", materialType: MAT_HAIR, plumMask: 0.15, segs: 6, rot: [0.2 * Math.sin(i * 3), 0, 0.15 * Math.sin(i * 5)] }));
      };
      const hem: V3[] = [];
      for (let i = 0; i < 24; i++) hem.push(surfPoint(body, (i / 24) * TAU, 0.022, 0.009));
      roll(g, hem, () => 0.0145, { color: C.ermine, closed: true, segs: 48, sides: 6, materialType: MAT_HAIR, paint: (t, a, p) => ermine(p, 5).lerp(col(C.ermineShade), 0.3 * Math.max(0, -Math.sin(a))) });
      const hemSp: V3[] = [];
      for (let i = 0; i < 22; i++) hemSp.push(surfPoint(body, ((i + 0.5) / 22) * TAU, 0.022, 0.0226));
      spots(hemSp, 0.0);
      // the gilt band above the hem, with gilt studs
      lay(g, body, 0, TAU, 0.085, 0.125, 64, 2, { color: PAL.gilt, closeU: true, off: 0.0015, thickness: 0.003, edgeBevel: 0.5, materialType: MAT_BRONZE, plumMask: 0.1, paint: (th, v, p) => col("#a98d4f").lerp(col("#7a6330"), 0.3 * smoothstep(0.5, 0.9, vnoise(p.x * 60, p.z * 60, 3))) });
      for (let i = 0; i < 20; i++) {
        const q = surfPoint(body, ((i + 0.5) / 20) * TAU, 0.105, 0.003);
        g.rivet(q, surfNormal(body, ((i + 0.5) / 20) * TAU, 0.105), 0.0042, { color: PAL.giltBright, materialType: MAT_BRONZE, plumMask: 0.1 });
      }
      // collar: a roll of ermine round the neck, spotted
      const collar: V3[] = [];
      for (let i = 0; i < 18; i++) collar.push(surfPoint(body, (i / 18) * TAU, 0.995, 0.004));
      roll(g, collar, () => 0.0125, { color: C.ermine, closed: true, segs: 36, sides: 6, materialType: MAT_HAIR, paint: (t, a, p) => ermine(p, 8) });
      const colSp: V3[] = [];
      for (let i = 0; i < 12; i++) colSp.push(surfPoint(body, ((i + 0.5) / 12) * TAU, 0.995, 0.0155));
      spots(colSp, 0.0);
      // the breast roundel: gilt, with a cross patty
      const rp = surfPoint(body, -0.3, 0.72, 0.004);
      g.lathe([[0.0, 0], [0.024, 0], [0.026, 0.002], [0.024, 0.0045], [0.0, 0.0045]], 18, { color: PAL.gilt, materialType: MAT_BRONZE, plumMask: 0.1, bevelBoost: 1.5, pos: rp, rot: aimY(surfNormal(body, -0.3, 0.72)) });
      g.ring(rp, surfNormal(body, -0.3, 0.72), 0.02, 0.0016, { color: PAL.giltBright, materialType: MAT_BRONZE, plumMask: 0.1, segs: 18 });
      for (const [w, h] of [
        [0.007, 0.028],
        [0.028, 0.007],
      ] as const) g.slab(w, h, 0.003, { color: PAL.giltBright, materialType: MAT_BRONZE, plumMask: 0.1, pos: [rp[0], rp[1], rp[2] + 0.006], rot: [0, -0.3 * 0.9, 0] });
      // the wide hanging sleeves, lined and edged in ermine
      for (const sx of [-1, 1] as const) {
        const sl = sleeveSurf(sx, { shoulder: [0.118, 0.405], len: 0.15, slope: 0.7, rv: 0.052, rd: 0.066, flare: 0.5 });
        lay(g, sl, 0, TAU, 0, 1, 24, 10, { color: "#76302f", closeU: true, edgeWidth: 0.1, paint: (a, v, p) => crim(lerp(0.85, sleeveRidge(a, v), smoothstep(0.05, 0.6, v)), p).lerp(col("#591f26"), Math.max(0, -Math.cos(a)) * 0.5), crease: (a, v) => -0.2 * (1 - sleeveRidge(a, v)) * smoothstep(0.05, 0.6, v) });
        lining(g, sl, 0, TAU, 0.3, 1, 24, 4, C.ermine);
        const cuff: V3[] = [];
        for (let i = 0; i < 12; i++) cuff.push(surfPoint(sl, (i / 12) * TAU, 1, 0.003));
        roll(g, cuff, () => 0.0105, { color: C.ermine, closed: true, segs: 24, sides: 6, materialType: MAT_HAIR, paint: (t, a, p) => ermine(p, 11) });
        const csp: V3[] = [];
        for (let i = 0; i < 9; i++) csp.push(surfPoint(sl, ((i + 0.5) / 9) * TAU, 1, 0.0125));
        spots(csp, 0.0);
      }
      // the gilt cord at the waist, knotted with two tasselled ends
      const gv = 0.52;
      const gp: V3[] = [];
      for (let i = 0; i < 24; i++) gp.push(surfPoint(body, (i / 24) * TAU + 0.2, gv, 0.007));
      roll(g, gp, () => 0.0062, { color: PAL.gilt, closed: true, segs: 36, sides: 5, materialType: MAT_BRONZE, paint: (t, a) => col("#a98d4f").lerp(col("#7a6330"), 0.5 * Math.max(0, Math.sin(a * 2 + t * 180))) });
      const kp = surfPoint(body, 0.2, gv, 0.012);
      g.blob(kp, [0.01, 0.009, 0.008], { color: PAL.gilt, materialType: MAT_BRONZE, plumMask: 0.1, segs: 8 });
      for (const k of [-1, 1]) {
        g.cord([[kp[0], kp[1] - 0.003, kp[2]], [kp[0] + k * 0.012, kp[1] - 0.04, kp[2] + 0.01], [kp[0] + k * 0.018, kp[1] - 0.08, kp[2] + 0.014]], 0.003, { color: PAL.gilt, materialType: MAT_BRONZE, plumMask: 0.1, sides: 5 });
        g.blob([kp[0] + k * 0.018, kp[1] - 0.09, kp[2] + 0.014], [0.0065, 0.012, 0.0065], { color: PAL.giltBright, materialType: MAT_BRONZE, plumMask: 0.1, segs: 7 });
      }
    },
  },
};
