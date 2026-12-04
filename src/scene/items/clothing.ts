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
  MAT_TEXTILE,
  orb,
  PAL,
  smoothstep,
  toneHex,
  vnoise,
  type GearSculptor,
  type ItemSet,
  type PatchSpec,
  type V3,
} from "./itemKit";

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
function wrapV3(tab: readonly (readonly number[])[], th: number, y: number, d: number): V3 {
  const p = new THREE.Vector3();
  wrapPoint(tab, th, y, d, p);
  return [p.x, p.y, p.z];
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
          const tone = col(g.tone(PAL.madder, 0.03));
          lay(g, band, -0.011, 0.011, 0.004, 0.965, 2, 50, {
            color: PAL.madder,
            off: 0.0012,
            thickness: 0.0024,
            edgeBevel: 0.3,
            edgeWidth: 0.02,
            paint: (_a2, v, p) => tone.clone().lerp(col(PAL.madderDark), smoothstep(0.7, 0.1, ridge(clavusTh(sx * 0.054, v, back), v)) * 0.75 + vnoise(p.x * 30, p.y * 30, 9) * 0.2 + smoothstep(0.1, 0, v) * 0.3),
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
};
