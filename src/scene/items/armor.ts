// Inventory items: the catalog's "armor" category that no figure wears: five helmets from the early
// Empire's Coolus to the barbuta, and three pieces of the old Republic's and the arena's harness.
// They sit in one bar with the helmets and cuirasses a figure does wear (`../armory/helmets`,
// `../armory/cuirasses`), so they are built the same way: a bowl raised off an unseen head on its lining,
// plate with real thickness at every rim, hinged cheek pieces tied under the chin, a neck guard, rivets,
// each part its own tone. A helmet sits level as if worn, its face toward +Z. See ./itemKit.
//
// The metal is painted by cause (`metalSkin`): bronze is an ochre-umber, browned in slow tarnish patches
// with an edge, green only in the creases where damp sits, bright only where a hand, a strap or a blow
// rubs it (rims, ridges, the high points of relief). Iron is a dark blue-grey, every hammer facet its own
// tone, umber oxide low on the piece and in its seams, its edges and ridges rubbed bright. Hammered
// pieces carry the hammer in their shape too (`hammer`): shallow dishes, one a blow, so the light breaks.
import * as THREE from "three";
import {
  aimY,
  clamp,
  col,
  leaf,
  lerp,
  MAT_BRONZE,
  MAT_HAIR,
  MAT_LEATHER,
  MAT_METAL,
  MAT_TEXTILE,
  mixHex,
  PAL,
  smoothstep,
  toneHex,
  type GearSculptor,
  type ItemSet,
  type V3,
} from "./itemKit";

const TAU = Math.PI * 2;
const HELM_VIEW = { yaw: 0.62, pitch: 0.16 } as const;
const HARNESS_VIEW = { yaw: 0.5, pitch: 0.14 } as const;
/** the unseen head a helmet is raised round, at display scale */
const HR = 0.165;

// --- the metals -----------------------------------------------------------------------------------
// The studio's filmic grade nearly doubles saturation: these hexes look dull, and render as ochre and
// umber bronze and blue-grey iron. Judge them on the sheet, never by the hex.

interface MetalTone {
  body: string;
  light: string;
  rub: string;
  /** tarnish (bronze) or forge-black (iron) */
  dark: string;
  /** verdigris (bronze) or oxide (iron) */
  stain: string;
  /** how much one hammer facet differs from the next */
  facet: number;
}

/** worked bronze: an ochre-umber, never a yellow sheet */
const BRONZE: MetalTone = { body: "#67533e", light: "#7c6448", rub: "#c6a46e", dark: "#433427", stain: "#647e70", facet: 0.07 };
/** the coolus: spun from a brassier alloy, a touch more gold */
const BRASSY: MetalTone = { body: "#6c573d", light: "#836b4a", rub: "#caa86e", dark: "#45362a", stain: "#647e70", facet: 0.07 };
/** the galerus: a coppery bronze, so it is not one more ochre plate beside the pectorale */
const COPPERY: MetalTone = { body: "#6d5240", light: "#85644d", rub: "#c8a07a", dark: "#45342b", stain: "#627c6f", facet: 0.07 };
/** forged iron: dark blue-grey, every facet its own tone */
const IRON: MetalTone = { body: "#465366", light: "#56657a", rub: "#9eabba", dark: "#2d3441", stain: "#5e4b3d", facet: 0.08 };
/** the barbuta's steel: a little bluer and smoother than the soldier's iron */
const STEEL: MetalTone = { body: "#4a596c", light: "#5b6b81", rub: "#a3b0bf", dark: "#2f3743", stain: "#5e4c3f", facet: 0.07 };
/** fittings: hinges, rivets, buckles and the ridge of the late helmet, an old gold */
const FIT = { body: "#8a7048", rub: "#c6a56c", dark: "#5a4730" } as const;
/** the strap and lining leather of armour: a brown worn dark with oil and sweat, never a fresh tan */
const LEATHER = "#5c4130";
const LEATHER_LIGHT = "#6d4e37";
/** felt that has been worn under a helmet: browned by sweat, never a fresh cream */
const WORN_FELT = "#87745a";
/** the dark seen through an eye hole or a grille */
const HOLE = "#17120f";

/** 3D value noise, 0..1: wear is painted in space so it runs on across neighbouring parts */
function h3(ix: number, iy: number, iz: number, seed: number): number {
  let n = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(iz, 1440662683) ^ Math.imul(seed + 1, 2147483647);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
function n3(x: number, y: number, z: number, seed = 0): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);
  const a = lerp(lerp(h3(ix, iy, iz, seed), h3(ix + 1, iy, iz, seed), ux), lerp(h3(ix, iy + 1, iz, seed), h3(ix + 1, iy + 1, iz, seed), ux), uy);
  const b = lerp(lerp(h3(ix, iy, iz + 1, seed), h3(ix + 1, iy, iz + 1, seed), ux), lerp(h3(ix, iy + 1, iz + 1, seed), h3(ix + 1, iy + 1, iz + 1, seed), ux), uy);
  return lerp(a, b, uz);
}
/** The nearest of a jittered grid of points (cell units): one cell is one hammer blow. */
function cellOf(x: number, y: number, z: number, seed: number): { f1: number; id: number } {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  let best = 9;
  let id = 0;
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dz = -1; dz <= 1; dz++) {
        const cx = ix + dx;
        const cy = iy + dy;
        const cz = iz + dz;
        const px = cx + 0.15 + 0.7 * h3(cx, cy, cz, seed);
        const py = cy + 0.15 + 0.7 * h3(cx, cy, cz, seed + 1);
        const pz = cz + 0.15 + 0.7 * h3(cx, cy, cz, seed + 2);
        const d = Math.hypot(x - px, y - py, z - pz);
        if (d < best) {
          best = d;
          id = h3(cx, cy, cz, seed + 3);
        }
      }
    }
  }
  return { f1: best, id };
}

interface Wear {
  /** 0..1: rubbed bright by a hand, a strap or a blow (rims, ridges, high relief) */
  rub?: number;
  /** 0..1: a crease or a seam that holds damp (verdigris on bronze, oxide on iron) */
  recess?: number;
  /** 0..1: low on the piece, where sweat runs and it stood on damp ground */
  low?: number;
  /** 0..1: which hammer blow this point lies in, when the piece's dents are built (so tone and dent agree) */
  facetId?: number;
}
type Skin = (x: number, y: number, z: number, w?: Wear) => THREE.Color;

/** Paint for worked metal, by cause; see the head of the file. */
function metalSkin(t: MetalTone, seed: number, kind: "bronze" | "iron", facetSize = 0.032): Skin {
  const B = col(t.body);
  const L = col(t.light);
  const R = col(t.rub);
  const D = col(t.dark);
  const S = col(t.stain);
  return (x, y, z, w = {}) => {
    const c = B.clone().lerp(L, n3(x * 3.5 + 0.3, y * 3.5, z * 3.5, seed) * (kind === "iron" ? 0.3 : 0.5));
    // each hammer facet its own tone
    const fid = w.facetId ?? cellOf(x / facetSize, y / facetSize, z / facetSize, seed + 7).id;
    c.multiplyScalar(1 + (fid - 0.5) * t.facet);
    const rec = clamp(w.recess ?? 0, 0, 1);
    const low = clamp(w.low ?? 0, 0, 1);
    if (kind === "bronze") {
      // tarnish: slow brown patches with an edge, and a thin haze beyond them; more of it low down
      const tn = n3(x * 3.6 + 1.3, y * 3.6, z * 3.6, seed + 2) * 0.74 + n3(x * 12, y * 12, z * 12, seed + 3) * 0.26 + low * 0.22;
      c.lerp(D, smoothstep(0.48, 0.66, tn) * 0.6 + low * 0.18);
      c.lerp(R, clamp(w.rub ?? 0, 0, 1) * 0.82);
      // verdigris: only in the creases, in crisp-edged patches
      if (rec > 0) c.lerp(S, rec * smoothstep(0.32, 0.42, n3(x * 30, y * 30, z * 30, seed + 5)) * 0.88);
    } else {
      // forge black in slow patches with an edge
      c.lerp(D, smoothstep(0.5, 0.68, n3(x * 4 + 4.1, y * 4, z * 4, seed + 1)) * 0.38 + low * 0.2);
      // oxide: umber, low on the piece and in its seams, in tongues with an edge
      const ox = clamp(low * 0.6 + rec * 1.2, 0, 1);
      if (ox > 0) {
        const on = n3(x * 16, y * 16, z * 16, seed + 2) * 0.65 + n3(x * 46, y * 46, z * 46, seed + 3) * 0.35;
        c.lerp(S, smoothstep(0.64 - 0.3 * ox, 0.7 - 0.3 * ox, on) * clamp(ox * 1.5, 0, 1) * 0.8);
      }
      c.lerp(R, clamp(w.rub ?? 0, 0, 1) * 0.78);
    }
    return c;
  };
}

/** a part's own tone of a metal (a rim, a strip, a plate): the body moved a little, the rub kept */
function partTone(g: GearSculptor, t: MetalTone, toward: "body" | "rub" = "body", amount = 0.35): { color: string; topColor: string; bottomColor: string } {
  const c = g.tone(toward === "rub" ? mixHex(t.body, t.rub, amount) : mixHex(t.body, t.light, amount), 0.035);
  return { color: c, topColor: mixHex(c, t.rub, 0.45), bottomColor: mixHex(c, t.dark, 0.35) };
}

/** a rivet or stud of the fitting brass */
function brassRivet(g: GearSculptor, p: V3, n: V3, r: number, height?: number): void {
  g.rivet(p, n, r, { color: g.tone(FIT.body, 0.04), topColor: FIT.rub, materialType: MAT_BRONZE, plumMask: 0.1, height });
}
/** a rivet of the piece's own metal, its head rubbed */
function plainRivet(g: GearSculptor, t: MetalTone, mat: number, p: V3, n: V3, r: number): void {
  g.rivet(p, n, r, { color: g.tone(mixHex(t.body, t.light, 0.6), 0.04), topColor: mixHex(t.light, t.rub, 0.55), materialType: mat, plumMask: 0.1 });
}

// --- bowls ----------------------------------------------------------------------------------------

interface Dome {
  /** outer radius of the bowl wall */
  R: number;
  /** height where the wall turns into the crown */
  y0: number;
  /** height of the crown above y0 */
  H: number;
  /** superellipse exponent: 2 a round crown, more a flatter top with a quicker shoulder */
  n: number;
}

function domeR(d: Dome, y: number): number {
  if (y <= d.y0) return d.R;
  const k = Math.min(1, (y - d.y0) / d.H);
  return d.R * Math.pow(Math.max(0, 1 - Math.pow(k, d.n)), 1 / d.n);
}

/** point on a ring round the head: theta 0 is the face (+Z), +theta turns toward +X */
function ring(theta: number, r: number, y: number): V3 {
  return [r * Math.sin(theta), y, r * Math.cos(theta)];
}
function radial(theta: number, up = 0): V3 {
  return [Math.sin(theta), up, Math.cos(theta)];
}
function tangent(theta: number): V3 {
  return [Math.cos(theta), 0, -Math.sin(theta)];
}

function wrapPi(a: number): number {
  let x = a % TAU;
  if (x > Math.PI) x -= TAU;
  if (x < -Math.PI) x += TAU;
  return x;
}

interface BowlSpec {
  dome: Dome;
  /** lower edge of the bowl at each angle */
  rimY: (theta: number) => number;
  /** embossing: metres added to the radius */
  emboss?: (theta: number, y: number) => number;
  skin: Skin;
  mat: number;
  thickness?: number;
  lining?: string;
  /** part of the round only (a half bowl): start and end angle */
  span?: readonly [number, number];
  seed?: number;
  /** depth of the hammer dishes (0 for a spun bowl) and the size of one blow */
  hammer?: number;
  facet?: number;
}

function buildBowl(g: GearSculptor, s: BowlSpec, nu = 44, nv = 16): void {
  const d = s.dome;
  const yTop = d.y0 + d.H;
  const th0 = s.span?.[0] ?? 0;
  const th1 = s.span?.[1] ?? TAU;
  const seed = s.seed ?? 17;
  const f = s.facet ?? 0.036;
  const yAt = (th: number, v: number): number => yTop - (yTop - s.rimY(wrapPi(th))) * Math.pow(1 - v, d.n);
  const embossAt = (th: number, y: number, v: number): number => (s.emboss ? s.emboss(wrapPi(th), y) * smoothstep(0.0, 0.06, 1 - v) : 0);
  // the rim was turned and planished smooth; the dishes start a finger above it
  const hamFade = (v: number): number => smoothstep(0.03, 0.14, v);
  const dish = (th: number, y: number, r: number, v: number): { depth: number; ridge: number; id?: number } => {
    if (!s.hammer) return { depth: 0, ridge: 0 };
    const c = cellOf((r * Math.sin(th)) / f, y / f, (r * Math.cos(th)) / f, seed + 11);
    return { depth: s.hammer * (1 - smoothstep(0.05, 0.62, c.f1)) * hamFade(v), ridge: smoothstep(0.42, 0.7, c.f1) * hamFade(v), id: c.id };
  };
  const hollowAt = (th: number, y: number): number => {
    if (!s.emboss) return 0;
    const e0 = s.emboss(wrapPi(th), y);
    return clamp((Math.max(s.emboss(wrapPi(th), y - 0.008), s.emboss(wrapPi(th), y + 0.008)) - e0) * 160, 0, 1);
  };
  g.patch(
    nu,
    nv,
    (u, v, out) => {
      const th = lerp(th0, th1, u);
      const y = yAt(th, v);
      const r0 = domeR(d, y) + embossAt(th, y, v);
      const r = r0 - dish(th, y, r0, v).depth;
      out.set(r * Math.sin(th), y, r * Math.cos(th));
    },
    {
      color: `#${s.skin(0, yTop, 0).getHexString()}`,
      materialType: s.mat,
      closeU: !s.span,
      thickness: s.thickness ?? 0.011,
      innerColor: s.lining ?? PAL.leatherDark,
      plumMask: 0.12,
      brushStrength: 0.5,
      edgeBevel: 0.95,
      edgeWidth: 0.05,
      paint: (u, v) => {
        const th = lerp(th0, th1, u);
        const y = yAt(th, v);
        const e = embossAt(th, y, v);
        const r = domeR(d, y) + e;
        const dd = dish(th, y, r, v);
        return s.skin(r * Math.sin(th), y, r * Math.cos(th), {
          // the crown and the ridges between the blows are rubbed; the emboss's high points most
          rub: smoothstep(0.5, 1, v) * 0.2 + clamp(e * 90, 0, 0.6) + dd.ridge * 0.1,
          facetId: dd.id,
          recess: hollowAt(th, y),
          low: 1 - smoothstep(0.0, 0.32, v),
        });
      },
      crease: (u, v) => {
        const th = lerp(th0, th1, u);
        return -0.7 * hollowAt(th, yAt(th, v));
      },
    }
  );
}

/** A rolled edge or binding along part of the rim. */
function rimBinding(g: GearSculptor, s: BowlSpec, th0: number, th1: number, tone: { color: string; topColor?: string; bottomColor?: string }, r = 0.0052, mat = MAT_BRONZE): void {
  const n = Math.max(6, Math.round(Math.abs(th1 - th0) / 0.1));
  const pts: V3[] = [];
  for (let i = 0; i <= n; i++) {
    const th = lerp(th0, th1, i / n);
    const y = s.rimY(wrapPi(th));
    pts.push(ring(th, domeR(s.dome, y) - (s.thickness ?? 0.011) * 0.5, y));
  }
  g.cord(pts, r + (s.thickness ?? 0.011) * 0.5, { ...tone, materialType: mat, segs: n, sides: 6, plumMask: 0.12, bevelBoost: mat === MAT_LEATHER ? 0.8 : 1.4 });
}

/** The felt arming cap that shows as a soft roll under the brow and round the temples. */
function liningRoll(g: GearSculptor, s: BowlSpec, th0: number, th1: number, color: string = WORN_FELT): void {
  const n = 22;
  const pts: V3[] = [];
  for (let i = 0; i <= n; i++) {
    const th = lerp(th0, th1, i / n);
    pts.push(ring(th, HR + 0.006, s.rimY(wrapPi(th)) - 0.006));
  }
  g.cord(pts, 0.0095, { color, bottomColor: toneHex(color, -0.08), materialType: MAT_TEXTILE, segs: n, sides: 5, plumMask: 0.2, topCreaseAO: 0.35 });
}

/**
 * A hinge with its knuckles built: a leaf riveted to the bowl, a leaf riveted to the plate it carries,
 * and the barrel between them in three knuckles (two from one leaf, one from the other) on a pin.
 * `p` is the middle of the barrel, `along` the pin's direction, `n` the face's outward normal; the
 * bowl's leaf rises along `up` and the plate's hangs below.
 */
function hinge(g: GearSculptor, p: V3, along: V3, n: V3, up: V3, len: number, mat: number, tone: { color: string; topColor: string; bottomColor: string }, rivetMetal?: MetalTone): void {
  const at = (a: number, h: number, out: number): V3 => [p[0] + along[0] * a + up[0] * h + n[0] * out, p[1] + along[1] * a + up[1] * h + n[1] * out, p[2] + along[2] * a + up[2] * h + n[2] * out];
  const kr = len * 0.13;
  const rot = (): V3 => {
    // a box's x along the pin, z along the normal
    const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(...along), new THREE.Vector3(...up), new THREE.Vector3(...n));
    const e = new THREE.Euler().setFromRotationMatrix(m, "XYZ");
    return [e.x, e.y, e.z];
  };
  const r3 = rot();
  // the two leaves, a plate's thickness proud of what they are riveted to
  g.box(len * 0.92, len * 0.52, kr * 0.55, kr * 0.22, { ...tone, materialType: mat, pos: at(0, len * 0.34, -kr * 0.55), rot: r3, plumMask: 0.1, bevelBoost: 1.3 });
  g.box(len * 0.4, len * 0.62, kr * 0.55, kr * 0.22, { ...tone, materialType: mat, pos: at(0, -len * 0.4, -kr * 0.55), rot: r3, plumMask: 0.1, bevelBoost: 1.3 });
  // the knuckles, a hair apart
  const gap = len * 0.035;
  for (const [a0, a1, k] of [
    [-0.5, -0.2, 0],
    [-0.2, 0.2, 1],
    [0.2, 0.5, 0],
  ] as const) {
    g.rod(at(len * a0 + gap, 0, 0), at(len * a1 - gap, 0, 0), kr, kr, { color: k ? toneHex(tone.color, -0.04) : tone.color, topColor: tone.topColor, materialType: mat, sides: 7, plumMask: 0.1, bevelBoost: 1.5 });
  }
  // the pin's two heads
  for (const s of [-1, 1] as const) g.blob(at(s * len * 0.52, 0, 0), [kr * 0.55, kr * 0.75, kr * 0.75], { color: tone.topColor, materialType: mat, segs: 6, plumMask: 0.1 });
  const rv = (q: V3): void => {
    if (rivetMetal) plainRivet(g, rivetMetal, mat, q, n, kr * 0.62);
    else brassRivet(g, q, n, kr * 0.62);
  };
  for (const a of [-0.28, 0.28]) rv(at(len * a, len * 0.42, -kr * 0.1));
  rv(at(0, -len * 0.5, -kr * 0.1));
}

interface CheekSpec {
  /** front edge angle at height fraction v (0 jaw .. 1 hinge) */
  front: (v: number) => number;
  rear: (v: number) => number;
  yBot: number;
  yTop: number;
  skin: Skin;
  metal: MetalTone;
  mat: number;
  /** how far the plate is dished out over the cheekbone */
  belly?: number;
  /** raised bosses [u, v, radius] */
  bosses?: readonly (readonly [number, number, number])[];
  /** hung on a hinge whose bowl leaf sits on the bowl at radius `bowlR(theta, y)`, or sewn to the lining */
  hang: "hinge" | "lining";
  bowlR?: (theta: number, y: number) => number;
}

/** The two cheek pieces, dished, their edge rolled, hinged or sewn on, and the thong that ties them under the chin. */
function buildCheeks(g: GearSculptor, c: CheekSpec): void {
  const belly = c.belly ?? 0.012;
  const W = 0.11;
  const Hh = c.yTop - c.yBot;
  const rAt = (u: number, v: number): number => {
    // the plate bellies over the cheekbone and flares off the throat at its rear lower corner
    const dEdge = Math.min(u * W, (1 - u) * W, v * Hh, (1 - v) * Hh * 0.6);
    return (
      HR +
      0.017 +
      belly * Math.pow(Math.sin(Math.PI * u), 0.8) * Math.pow(Math.sin(Math.PI * clamp(v * 0.9 + 0.05, 0, 1)), 0.8) +
      0.013 * smoothstep(0.55, 1, u) * (1 - smoothstep(0.0, 0.45, v)) +
      // a low ridge raised a finger inside the rolled edge
      0.0022 * Math.exp(-Math.pow((dEdge - 0.013) / 0.005, 2))
    );
  };
  const thAt = (side: number, u: number, v: number): number => side * lerp(c.front(v), c.rear(v), u);
  const edgeD = (u: number, v: number): number => Math.min(u * W, (1 - u) * W, v * Hh);
  for (const side of [1, -1] as const) {
    g.patch(
      12,
      16,
      (u, v, out) => {
        const th = thAt(side, u, v);
        const r = rAt(u, v);
        out.set(r * Math.sin(th), lerp(c.yBot, c.yTop, v), r * Math.cos(th));
      },
      {
        color: c.metal.body,
        materialType: c.mat,
        thickness: 0.007,
        innerColor: WORN_FELT,
        flip: side < 0,
        plumMask: 0.15,
        edgeBevel: 1.0,
        edgeWidth: 0.1,
        brushStrength: 0.5,
        paint: (u, v) => {
          const th = thAt(side, u, v);
          const r = rAt(u, v);
          const de = edgeD(u, v);
          return c.skin(r * Math.sin(th), lerp(c.yBot, c.yTop, v), r * Math.cos(th), {
            rub: Math.pow(Math.sin(Math.PI * u) * Math.sin(Math.PI * v), 2) * 0.45 + Math.exp(-Math.pow((de - 0.013) / 0.004, 2)) * 0.35,
            // damp gathers in the groove between the rolled edge and the ridge
            recess: Math.exp(-Math.pow((de - 0.006) / 0.003, 2)) * (v < 0.92 ? 0.9 : 0),
            low: 1 - smoothstep(0, 0.35, v),
          });
        },
        crease: (u, v) => -0.45 * Math.exp(-Math.pow((edgeD(u, v) - 0.006) / 0.003, 2)) * (v < 0.92 ? 1 : 0),
      }
    );
    const at = (u: number, v: number, lift = 0.002): V3 => ring(thAt(side, u, v), rAt(u, v) + lift, lerp(c.yBot, c.yTop, v));
    const nrm = (u: number, v: number): V3 => radial(thAt(side, u, v));
    // the rolled edge: down the front, round the jaw and up the back
    const edge: V3[] = [];
    for (let i = 0; i <= 12; i++) edge.push(at(0, 0.97 - (0.97 * i) / 12, -0.0015));
    for (let i = 1; i <= 8; i++) edge.push(at(i / 8, 0, -0.0015));
    for (let i = 1; i <= 12; i++) edge.push(at(1, (0.97 * i) / 12, -0.0015));
    g.cord(edge, 0.0046, { ...partTone(g, c.metal, "rub", 0.5), materialType: c.mat, segs: 40, sides: 6, plumMask: 0.12, bevelBoost: 1.5 });
    for (const [u, v, r] of c.bosses ?? []) {
      // a boss raised from behind, ringed by a chased line
      g.lathe(
        [
          [r * 1.25, 0],
          [r * 1.1, r * 0.25],
          [r * 0.75, r * 0.62],
          [0, r * 0.78],
        ],
        10,
        { color: g.tone(mixHex(c.metal.body, c.metal.light, 0.6), 0.03), topColor: mixHex(c.metal.light, c.metal.rub, 0.6), materialType: c.mat, pos: at(u, v, -0.001), rot: aimY(nrm(u, v)), plumMask: 0.1, bevelBoost: 1.5 }
      );
      g.ring(at(u, v, 0.0005), nrm(u, v), r * 1.4, 0.0018, { color: c.metal.dark, materialType: c.mat, sides: 3, segs: 12, plumMask: 0.2 });
    }
    if (c.hang === "hinge") {
      const hth = thAt(side, 0.5, 1);
      const yH = c.yTop + 0.006;
      const rB = c.bowlR ? c.bowlR(hth, yH) : rAt(0.5, 1);
      const rH = Math.max(rB, rAt(0.5, 1)) + 0.006;
      hinge(g, ring(hth, rH, yH), tangent(hth), radial(hth), [0, 1, 0], 0.044, MAT_BRONZE, { color: g.tone(FIT.body, 0.03), topColor: FIT.rub, bottomColor: FIT.dark });
    } else {
      // sewn to the lining's leather edge: a row of thong stitches over the plate's top edge
      for (let k = 0; k < 5; k++) {
        const u = lerp(0.14, 0.86, k / 4);
        g.slab(0.0045, 0.016, 0.004, { color: g.tone(PAL.leatherDark, 0.04), materialType: MAT_LEATHER, pos: at(u, 0.97, 0.0015), rot: [0, thAt(side, u, 0.97), 0], plumMask: 0.2 });
      }
    }
    // tie ring at the jaw and the thong running to the knot under the chin
    const tp = at(0.42, 0.07, 0.005);
    g.ring(tp, nrm(0.42, 0.07), 0.009, 0.0027, { color: FIT.body, topColor: FIT.rub, materialType: MAT_BRONZE, plumMask: 0.1, sides: 5, segs: 10 });
    g.cord([tp, ring(side * 0.55, HR + 0.014, c.yBot - 0.014), ring(side * 0.2, HR + 0.01, c.yBot - 0.031), [0, c.yBot - 0.036, HR + 0.008]], 0.0039, { color: LEATHER, materialType: MAT_LEATHER, segs: 10, sides: 5, plumMask: 0.2 });
  }
  // the knot, and the two ends hanging
  g.blob([0, c.yBot - 0.037, HR + 0.01], [0.0098, 0.008, 0.008], { color: LEATHER_LIGHT, materialType: MAT_LEATHER, segs: 6, plumMask: 0.2 });
  for (const sx of [-1, 1] as const) {
    g.cord(
      [
        [0, c.yBot - 0.04, HR + 0.01],
        [sx * 0.014, c.yBot - 0.06, HR + 0.016],
        [sx * 0.019, c.yBot - 0.08, HR + 0.013],
      ],
      (t) => lerp(0.0039, 0.0027, t),
      { color: LEATHER, materialType: MAT_LEATHER, segs: 5, sides: 5, plumMask: 0.2 }
    );
  }
}

interface NeckGuardSpec {
  /** half-width of the guard round the back, radians either side of theta = pi */
  halfSpan: number;
  /** the step: share of the guard spent dropping straight down from the bowl before it turns out, and how far */
  step?: number;
  stepDrop?: number;
  /** how far it stands out from the bowl, and how far it drops over that reach */
  reach: number;
  drop: number;
  /** raised ridges across the guard, as shares of its reach */
  ribs?: readonly number[];
  skin: Skin;
  metal: MetalTone;
  mat: number;
  rivets?: readonly number[];
  hammer?: number;
}

/** A neck guard drawn out of the bowl's back rim. Returns the point of its upper face at (u across, v out). */
function buildNeckGuard(g: GearSculptor, s: BowlSpec, n: NeckGuardSpec): (u: number, v: number) => V3 {
  const d = s.dome;
  const th0 = Math.PI - n.halfSpan;
  const th1 = Math.PI + n.halfSpan;
  const st = n.step ?? 0;
  const sd = n.stepDrop ?? 0;
  const point = (u: number, v: number, out: THREE.Vector3): THREE.Vector3 => {
    const th = lerp(th0, th1, u);
    const y0 = s.rimY(wrapPi(th));
    // the guard is widest at the nape and runs into the bowl at its ends without collapsing to a line
    const taper = 0.1 + 0.9 * Math.pow(Math.sin(Math.PI * clamp(u, 0, 1)), 0.55);
    const r0 = domeR(d, y0) - 0.002;
    let r: number;
    let y: number;
    if (st > 0 && v < st) {
      // the step: straight down, swelling a little at its middle (the carination), then turning out
      const k = v / st;
      r = r0 + 0.0035 * Math.sin(Math.PI * k) * taper;
      y = y0 + 0.004 - sd * taper * k;
    } else {
      const k = st > 0 ? (v - st) / (1 - st) : v;
      r = r0 + n.reach * taper * Math.pow(k, 0.85);
      y = y0 + 0.004 - sd * taper - n.drop * taper * Math.pow(k, 1.25);
    }
    if (n.hammer) {
      const c = cellOf((r * Math.sin(th)) / 0.034, y / 0.034, (r * Math.cos(th)) / 0.034, 29);
      y -= n.hammer * (1 - smoothstep(0.05, 0.62, c.f1)) * smoothstep(0.1, 0.3, v) * (1 - smoothstep(0.85, 1, v));
    }
    return out.set(r * Math.sin(th), y, r * Math.cos(th));
  };
  const P = new THREE.Vector3();
  g.patch(24, st > 0 ? 12 : 10, point, {
    color: n.metal.body,
    materialType: n.mat,
    thickness: 0.0075,
    innerColor: n.metal.body,
    flip: true,
    plumMask: 0.15,
    edgeBevel: 1.0,
    edgeWidth: 0.1,
    brushStrength: 0.5,
    paint: (u, v) => {
      point(u, v, P);
      const k = st > 0 ? clamp((v - st) / (1 - st), 0, 1) : v;
      return n.skin(P.x, P.y, P.z, { rub: smoothstep(0.75, 1, k) * 0.35 + (st > 0 ? Math.exp(-Math.pow((v - st * 0.5) / (st * 0.3), 2)) * 0.35 : 0), recess: st > 0 ? Math.exp(-Math.pow((v - st) / 0.05, 2)) * 0.9 : 0.2 * (1 - smoothstep(0, 0.14, v)), low: 0.35 });
    },
    crease: (_u, v) => (st > 0 ? -0.5 * Math.exp(-Math.pow((v - st) / 0.05, 2)) : -0.35 * (1 - smoothstep(0, 0.14, v))),
  });
  const pt = (u: number, v: number): V3 => {
    point(u, v, P);
    return [P.x, P.y, P.z];
  };
  // the rolled edge
  const edge: V3[] = [];
  for (let i = 0; i <= 24; i++) {
    const q = pt(i / 24, 1);
    edge.push([q[0], q[1] - 0.0035, q[2]]);
  }
  g.cord(edge, 0.0058, { ...partTone(g, n.metal, "rub", 0.55), materialType: n.mat, segs: 36, sides: 6, plumMask: 0.12, bevelBoost: 1.5 });
  // ridges raised across it
  for (const k of n.ribs ?? []) {
    const v = st + (1 - st) * k;
    const rib: V3[] = [];
    for (let i = 0; i <= 20; i++) {
      const u = lerp(0.1, 0.9, i / 20);
      const q = pt(u, v);
      rib.push([q[0], q[1] + 0.0012, q[2]]);
    }
    g.cord(rib, (t) => 0.0032 * Math.pow(Math.sin(Math.PI * t), 0.3), { ...partTone(g, n.metal, "rub", 0.2), materialType: n.mat, segs: 20, sides: 4, plumMask: 0.12, bevelBoost: 1.3 });
  }
  for (const u of n.rivets ?? []) {
    const q = pt(u, st > 0 ? st * 0.55 : 0.2);
    const th = lerp(th0, th1, u);
    brassRivet(g, [q[0] + Math.sin(th) * 0.004, q[1], q[2] + Math.cos(th) * 0.004], radial(th), 0.0062);
  }
  return pt;
}

/** A point on the crown along the arc from brow (s = -1) over the top to the nape (s = +1). */
function crownArc(d: Dome, s: number, lift: number): { p: V3; n: V3 } {
  const yTop = d.y0 + d.H;
  if (Math.abs(s) < 1e-6) return { p: [0, yTop + lift, 0], n: [0, 1, 0] };
  const a = (s * Math.PI) / 2;
  const y = yTop - d.H * Math.pow(Math.abs(Math.sin(a)), d.n);
  const r = domeR(d, y) * Math.sign(s);
  // surface normal of the superellipse, from its gradient
  const k = clamp((y - d.y0) / d.H, 0, 1);
  const gy = Math.pow(k, d.n - 1) / d.H;
  const gr = Math.pow(Math.abs(r) / d.R, d.n - 1) / d.R;
  const gl = Math.hypot(gy, gr) || 1;
  const ny = gy / gl;
  const nr = (gr / gl) * Math.sign(s);
  return { p: [0, y + ny * lift, -r - nr * lift], n: [0, ny, -nr] };
}

/**
 * An eye hole punched through plate and seen into: a short wall going in, the dark beyond it, and a
 * rolled lip round it. The plate round it must already be sunk out of the way (a countersink in its
 * relief), so the opening reads as a hole and not a ring stuck on.
 */
function eyeSocket(g: GearSculptor, p: V3, n: V3, r: number, depth: number, lip: { color: string; topColor: string }, mat: number, wall: string): void {
  const N = new THREE.Vector3(...n).normalize();
  const B = new THREE.Vector3(0, 1, 0).addScaledVector(N, -N.y).normalize();
  const A = new THREE.Vector3().crossVectors(B, N).normalize();
  const W = col(wall);
  const K = col(HOLE);
  g.patch(
    16,
    3,
    (u, v, out) => {
      const a = u * TAU;
      const rr = r * (1 - 0.08 * v);
      out.set(p[0] + N.x * (0.0015 - depth * v) + (A.x * Math.cos(a) + B.x * Math.sin(a)) * rr, p[1] + N.y * (0.0015 - depth * v) + (A.y * Math.cos(a) + B.y * Math.sin(a)) * rr, p[2] + N.z * (0.0015 - depth * v) + (A.z * Math.cos(a) + B.z * Math.sin(a)) * rr);
    },
    { color: wall, materialType: mat, closeU: true, plumMask: 0.05, brushStrength: 0.3, paint: (_u, v) => W.clone().lerp(K, smoothstep(0.1, 1, v)), crease: () => -0.6, bevel: (_u, v) => (v < 0.2 ? 0.6 : 0.05) }
  );
  g.lathe(
    [
      [r * 0.95, 0],
      [0, 0],
    ],
    14,
    { color: HOLE, materialType: MAT_LEATHER, pos: [p[0] - N.x * depth * 0.92, p[1] - N.y * depth * 0.92, p[2] - N.z * depth * 0.92], rot: aimY(n), plumMask: 0.05, brushStrength: 0.2 }
  );
  g.ring([p[0] + N.x * 0.0015, p[1] + N.y * 0.0015, p[2] + N.z * 0.0015], n, r + 0.0022, 0.0042, { ...lip, materialType: mat, plumMask: 0.1, sides: 6, segs: 18, bevelBoost: 1.5 });
}

// --- an unseen limb -------------------------------------------------------------------------------------

/** A frame along a limb: centre, direction, and the two axes of its section (out toward +Z, and across). */
interface LimbFrame {
  c: THREE.Vector3;
  t: THREE.Vector3;
  out: THREE.Vector3;
  side: THREE.Vector3;
}

function limbFrame(curve: THREE.CatmullRomCurve3, s: number): LimbFrame {
  const c = curve.getPointAt(clamp(s, 0, 1));
  const t = curve.getTangentAt(clamp(s, 0, 1)).normalize();
  const out = new THREE.Vector3(0, 0, 1);
  out.addScaledVector(t, -out.dot(t)).normalize();
  const side = new THREE.Vector3().crossVectors(out, t).normalize();
  return { c, t, out, side };
}

function limbPt(f: LimbFrame, phi: number, r: number, along = 0): V3 {
  return [
    f.c.x + (f.out.x * Math.cos(phi) + f.side.x * Math.sin(phi)) * r + f.t.x * along,
    f.c.y + (f.out.y * Math.cos(phi) + f.side.y * Math.sin(phi)) * r + f.t.y * along,
    f.c.z + (f.out.z * Math.cos(phi) + f.side.z * Math.sin(phi)) * r + f.t.z * along,
  ];
}
function limbNormal(f: LimbFrame, phi: number): V3 {
  return [f.out.x * Math.cos(phi) + f.side.x * Math.sin(phi), f.out.y * Math.cos(phi) + f.side.y * Math.sin(phi), f.out.z * Math.cos(phi) + f.side.z * Math.sin(phi)];
}

/** A smooth radius through [height, radius] knots that never overshoots them (for a raised profile). */
function profileAt(knots: readonly (readonly [number, number])[], y: number): number {
  if (y <= knots[0][0]) return knots[0][1];
  const n = knots.length;
  if (y >= knots[n - 1][0]) return knots[n - 1][1];
  let i = 0;
  while (i < n - 2 && y > knots[i + 1][0]) i++;
  const [y1, r1] = knots[i];
  const [y2, r2] = knots[i + 1];
  const slope = (a: number, b: number): number => {
    const ya = knots[Math.max(0, a)];
    const yb = knots[Math.min(n - 1, b)];
    return (yb[1] - ya[1]) / Math.max(1e-6, yb[0] - ya[0]);
  };
  const minmod = (a: number, b: number): number => (a * b <= 0 ? 0 : Math.abs(a) < Math.abs(b) ? a : b);
  const h = y2 - y1;
  const m1 = minmod(slope(i - 1, i), slope(i, i + 1)) * h;
  const m2 = minmod(slope(i, i + 1), slope(i + 1, i + 2)) * h;
  const t = (y - y1) / h;
  const t2 = t * t;
  const t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * r1 + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * r2 + (t3 - t2) * m2;
}

export const ITEMS: ItemSet = {
  // The soldier's helmet of Augustus' day: a round bowl spun from one disc of copper alloy, the back drawn
  // down and stepped out into a neck guard with a rolled edge, a peak across the brow, a turned knob on a
  // riveted base for the crest, and dished cheek pieces on real hinges, tied under the chin.
  galea_coolus: {
    view: { yaw: 1.15, pitch: 0.17 },
    build: (g) => {
      const c = 0.232;
      const M = BRASSY;
      const skin = metalSkin(M, 5, "bronze", 0.05);
      const dome: Dome = { R: 0.188, y0: c + 0.004, H: 0.172, n: 2.1 };
      // the brow sits at the eyebrows; the back is drawn down to where the neck guard steps out
      const rimY = (theta: number): number => c + lerp(0.036, -0.014, smoothstep(0.75, 2.3, Math.abs(theta)));
      // raised under the hammer and planished: the blows left only a faint ripple that catches the light
      const bowl: BowlSpec = { dome, rimY, skin, mat: MAT_BRONZE, seed: 5, hammer: 0.0016, facet: 0.056 };
      buildBowl(g, bowl, 46, 16);
      liningRoll(g, bowl, -1.3, 1.3);
      // the rim is turned out and hammered back on itself, round the front and sides
      rimBinding(g, bowl, -2.05, 2.05, partTone(g, M, "rub", 0.7), 0.0042);
      // spinning marks: two fine rings left by the lathe low on the bowl
      for (const dy of [0.016, 0.028]) {
        const pts: V3[] = [];
        for (let i = 0; i <= 40; i++) {
          const th = lerp(-2.0, 2.0, i / 40);
          const y = rimY(th) + dy;
          pts.push(ring(th, domeR(dome, y) + 0.0008, y));
        }
        g.cord(pts, 0.0022, { color: M.dark, materialType: MAT_BRONZE, segs: 30, sides: 3, plumMask: 0.3 });
      }
      // the brow peak: a narrow strip standing off the forehead, its edge rolled, riveted at the temples
      const browY = c + 0.052;
      const browPts: V3[] = [];
      for (let i = 0; i <= 16; i++) {
        const th = lerp(-1.1, 1.1, i / 16);
        const out = 0.002 + 0.0105 * Math.pow(Math.cos((th / 1.1) * (Math.PI / 2)), 0.7);
        browPts.push(ring(th, domeR(dome, browY) + out, browY - 0.004 * Math.cos(th)));
      }
      g.ribbon(browPts, [0, 1, 0], 0.019, 0.006, { ...partTone(g, M, "body", 0.4), materialType: MAT_BRONZE, plumMask: 0.12, samples: 32, crown: 0.25 });
      const lip: V3[] = browPts.map((q, i) => {
        const th = lerp(-1.1, 1.1, i / 16);
        return [q[0] + Math.sin(th) * 0.0085, q[1] + 0.0025, q[2] + Math.cos(th) * 0.0085];
      });
      g.cord(lip, 0.0036, { ...partTone(g, M, "rub", 0.5), materialType: MAT_BRONZE, segs: 32, sides: 5, plumMask: 0.12, bevelBoost: 1.5 });
      for (const side of [-1, 1] as const) {
        // a rosette washer under each rivet head
        const p = ring(side * 1.1, domeR(dome, browY) + 0.002, browY + 0.002);
        g.lathe(
          [
            [0.013, 0],
            [0.012, 0.002],
            [0, 0.0028],
          ],
          10,
          { color: M.dark, topColor: M.light, materialType: MAT_BRONZE, pos: p, rot: aimY(radial(side * 1.1)), plumMask: 0.1 }
        );
        brassRivet(g, ring(side * 1.1, domeR(dome, browY) + 0.004, browY + 0.002), radial(side * 1.1), 0.0085, 0.007);
      }
      // the neck guard: the back drawn straight down a step, then out, two ridges raised across it
      const guard = buildNeckGuard(g, bowl, { halfSpan: 1.18, step: 0.26, stepDrop: 0.022, reach: 0.08, drop: 0.032, ribs: [0.42, 0.68], skin, metal: M, mat: MAT_BRONZE });
      // the carrying handle under it: a bent loop of bronze rod, riveted through the guard
      const h0 = guard(0.4, 0.72);
      const h1 = guard(0.6, 0.72);
      const hm = guard(0.5, 0.8);
      g.cord([h0, [lerp(h0[0], hm[0], 0.5), h0[1] - 0.018, lerp(h0[2], hm[2], 0.5)], [hm[0], hm[1] - 0.026, hm[2]], [lerp(h1[0], hm[0], 0.5), h1[1] - 0.018, lerp(h1[2], hm[2], 0.5)], h1], 0.0036, { ...partTone(g, M, "rub", 0.2), materialType: MAT_BRONZE, segs: 16, sides: 5, plumMask: 0.1 });
      for (const q of [h0, h1]) brassRivet(g, [q[0], q[1] + 0.002, q[2]], [0, 1, 0], 0.0058);
      // the crest knob on its base: a riveted washer, then a turned stem, collar and bulb
      const yTop = dome.y0 + dome.H;
      g.lathe(
        [
          [0.034, -0.004],
          [0.034, 0.0],
          [0.031, 0.0035],
          [0.012, 0.0055],
          [0, 0.006],
        ],
        16,
        { ...partTone(g, M, "body", 0.5), materialType: MAT_BRONZE, pos: [0, yTop - 0.002, 0], plumMask: 0.1, bevelBoost: 1.4, bottomCreaseAO: 0.4 }
      );
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * TAU + 0.4;
        brassRivet(g, [Math.sin(a) * 0.025, yTop + 0.003, Math.cos(a) * 0.025], [0, 1, 0], 0.0048, 0.0035);
      }
      g.lathe(
        [
          [0.012, 0.0],
          [0.0105, 0.008],
          [0.0085, 0.016],
          [0.013, 0.02],
          [0.013, 0.024],
          [0.009, 0.026],
          [0.016, 0.034],
          [0.017, 0.041],
          [0.012, 0.049],
          [0.005, 0.053],
          [0, 0.053],
        ],
        14,
        { ...partTone(g, M, "rub", 0.25), materialType: MAT_BRONZE, pos: [0, yTop + 0.004, 0], plumMask: 0.1, bevelBoost: 1.4, bottomCreaseAO: 0.3 }
      );
      buildCheeks(g, {
        front: (v) => 0.6 + 0.17 * (1 - smoothstep(0, 0.4, v)) + 0.07 * Math.sin(v * Math.PI * 3) * (1 - v),
        rear: (v) => 1.3 - 0.22 * (1 - smoothstep(0, 0.5, v)),
        yBot: c - 0.132,
        yTop: c + 0.026,
        skin,
        metal: M,
        mat: MAT_BRONZE,
        belly: 0.014,
        bosses: [
          [0.5, 0.6, 0.0105],
          [0.32, 0.36, 0.008],
          [0.68, 0.36, 0.008],
        ],
        hang: "hinge",
        bowlR: (_th, y) => domeR(dome, y),
      });
    },
  },

  // The pursuer's helmet: smooth as an egg so the net slides off it, a low fin for a crest with its edge
  // rolled, the face shut behind a visor with two small round eye holes sunk into it, a flange rolled
  // over a wire to turn a blow off the shoulders, the visor hinged at the temples and pinned at the chin.
  cassis_secutor: {
    view: HELM_VIEW,
    build: (g) => {
      const M = BRONZE;
      const skin = metalSkin(M, 9, "bronze", 0.05);
      const c = 0.2;
      const yBrow = c + 0.07;
      const H = 0.142;
      const OX = 0.95;
      const OZ = 1.05;
      const knots: [number, number][] = [
        [0, 0.232],
        [0.009, 0.237],
        [0.022, 0.222],
        [0.046, 0.19],
        [0.085, 0.177],
        [0.14, 0.184],
        [0.18, 0.19],
        [yBrow, 0.19],
      ];
      const wallR = (y: number): number => (y >= yBrow ? 0.19 * Math.pow(Math.max(0, 1 - Math.pow(clamp((y - yBrow) / H, 0, 1), 2.2)), 1 / 2.2) : profileAt(knots, y));
      // columns crowd round the face, rows round the eyes, so the holes are cut clean
      const thetaOf = (u: number): number => {
        const x = 2 * u - 1;
        return Math.PI * x * (0.32 + 0.68 * x * x);
      };
      const yOf = (v: number): number => (v < 0.12 ? lerp(0, 0.06, v / 0.12) : v < 0.66 ? lerp(0.06, yBrow, (v - 0.12) / 0.54) : yBrow + H * (1 - Math.pow(1 - (v - 0.66) / 0.34, 1.6)));
      const eyeY = c + 0.024;
      const eyeTh = 0.3;
      const eR = 0.0165;
      const visor = (th: number, y: number): number => smoothstep(1.17, 1.11, Math.abs(th)) * smoothstep(0.033, 0.043, y) * smoothstep(yBrow + 0.003, yBrow - 0.005, y);
      const eyeD = (th: number, y: number): number => Math.min(Math.hypot((th - eyeTh) * 0.19, y - eyeY), Math.hypot((th + eyeTh) * 0.19, y - eyeY));
      // the plate round each hole is sunk in a countersink, so the hole is seen into
      const pit = (th: number, y: number): number => -0.022 * smoothstep(eR + 0.0085, eR - 0.002, eyeD(th, y));
      const surfR = (th: number, y: number): number => wallR(y) + 0.0062 * visor(th, y) + pit(th, y) - 0.03 * smoothstep(0.046, 0.0, y) * Math.pow(Math.max(0, Math.cos(th)), 2);
      const P = (th: number, y: number, lift = 0): V3 => {
        const r = surfR(th, y) + lift;
        return [Math.sin(th) * r * OX, y, Math.cos(th) * r * OZ];
      };
      g.patch(
        68,
        40,
        (u, v, out) => {
          const q = P(thetaOf(u), yOf(v));
          out.set(q[0], q[1], q[2]);
        },
        {
          color: M.body,
          materialType: MAT_BRONZE,
          closeU: true,
          plumMask: 0.12,
          brushStrength: 0.45,
          paint: (u, v) => {
            const th = thetaOf(u);
            const y = yOf(v);
            const q = P(th, y);
            const vm = visor(th, y);
            const ed = eyeD(th, y);
            // the visor is its own plate, beaten from another sheet: a shade darker and browner than the bowl
            return skin(q[0], y, q[2], {
              // the crown and the swell of the visor polished by blows; the countersinks rubbed at their lip
              rub: smoothstep(c + 0.05, yBrow + H, y) * 0.34 + vm * Math.pow(Math.max(0, Math.cos(th)), 6) * 0.25 + Math.exp(-Math.pow((ed - eR - 0.009) / 0.003, 2)) * 0.4,
              recess: (vm > 0.04 && vm < 0.96 ? 0.85 : 0) + smoothstep(eR + 0.007, eR + 0.002, ed) * 0.6,
              low: 1 - smoothstep(0.02, 0.12, y),
            }).multiplyScalar(lerp(1, 0.88, vm));
          },
          crease: (u, v) => {
            const th = thetaOf(u);
            const y = yOf(v);
            const vm = visor(th, y);
            // dirt in the step where the visor meets the bowl and down into the countersinks
            return -0.55 * (vm > 0.04 && vm < 0.96 ? 1 : 0) - 0.5 * smoothstep(eR + 0.007, eR + 0.001, eyeD(th, y));
          },
          bevel: (_u, v) => 0.12 + 0.6 * (1 - smoothstep(0, 0.04, v)),
        }
      );
      // the two eye holes, sunk in their countersinks, each with its rolled lip
      const lip = partTone(g, M, "rub", 0.45);
      for (const side of [-1, 1] as const) {
        const th = side * eyeTh;
        const r0 = wallR(eyeY) + 0.0062;
        const p: V3 = [Math.sin(th) * r0 * OX - Math.sin(th) * 0.0072, eyeY, Math.cos(th) * r0 * OZ - Math.cos(th) * 0.0072];
        eyeSocket(g, p, [Math.sin(th) / OX, 0, Math.cos(th) / OZ], eR, 0.012, lip, MAT_BRONZE, M.dark);
      }
      // the visor's edge, rolled: down the left side, across the brow, down the right side
      const vEdge: V3[] = [];
      const ve = 1.135;
      for (let i = 0; i <= 8; i++) vEdge.push(P(-ve, lerp(0.05, yBrow - 0.003, i / 8), 0.0035));
      for (let i = 1; i <= 20; i++) vEdge.push(P(lerp(-ve, ve, i / 20), yBrow - 0.003, 0.0035));
      for (let i = 1; i <= 8; i++) vEdge.push(P(ve, lerp(yBrow - 0.003, 0.05, i / 8), 0.0035));
      g.cord(vEdge, 0.0042, { ...partTone(g, M, "rub", 0.35), materialType: MAT_BRONZE, segs: 72, sides: 6, plumMask: 0.12, bevelBoost: 1.5 });
      // the flange rolled over a wire all round
      const flange: V3[] = [];
      for (let i = 0; i <= 48; i++) flange.push(P((i / 48) * TAU - Math.PI, 0.004, 0.0005));
      g.cord(flange, 0.0062, { ...partTone(g, M, "rub", 0.3), materialType: MAT_BRONZE, segs: 64, sides: 6, plumMask: 0.12, bevelBoost: 1.5 });
      // the visor's hinge at each temple and a row of rivets down each edge
      for (const side of [-1, 1] as const) {
        const hth = side * 1.165;
        const q = P(hth, c + 0.045, 0.006);
        hinge(g, q, [0, 1, 0], radial(hth), [-Math.cos(hth) * side, 0, Math.sin(hth) * side], 0.05, MAT_BRONZE, { color: g.tone(FIT.body, 0.03), topColor: FIT.rub, bottomColor: FIT.dark });
        for (const y of [c - 0.11, c - 0.075, c - 0.04, c - 0.005]) plainRivet(g, M, MAT_BRONZE, P(side * 1.08, y, 0.003), radial(side * 1.08), 0.0058);
      }
      // the catch that shuts the visor: a pin through two loops under the chin
      for (const y of [c - 0.095, c - 0.068]) g.ring(P(0, y, 0.008), [0, 1, 0], 0.0085, 0.0032, { color: FIT.body, topColor: FIT.rub, materialType: MAT_BRONZE, plumMask: 0.1, sides: 5, segs: 10 });
      g.rod(P(0, c - 0.11, 0.015), P(0, c - 0.052, 0.015), 0.0034, 0.0034, { color: g.tone(FIT.body, 0.03), topColor: FIT.rub, bottomColor: FIT.dark, materialType: MAT_BRONZE, plumMask: 0.1, sides: 5 });
      // the fin: a low blade of bronze from brow to nape, its top rolled, its foot riveted through two flanges
      const mer: { p: V3; n: V3 }[] = [];
      {
        const raw: V3[] = [];
        for (let i = 0; i <= 40; i++) {
          const y = lerp(yBrow - 0.012, yBrow + H, i / 40);
          raw.push([0, y, wallR(y) * OZ]);
        }
        for (let i = 39; i >= 0; i--) {
          const y = lerp(c + 0.0, yBrow + H, i / 40);
          raw.push([0, y, -wallR(y) * OZ]);
        }
        const len: number[] = [0];
        for (let i = 1; i < raw.length; i++) len.push(len[i - 1] + Math.hypot(raw[i][1] - raw[i - 1][1], raw[i][2] - raw[i - 1][2]));
        const L = len[len.length - 1];
        const N = 30;
        for (let k = 0; k <= N; k++) {
          const target = (k / N) * L;
          let i = 1;
          while (i < raw.length - 1 && len[i] < target) i++;
          const t = (target - len[i - 1]) / Math.max(1e-6, len[i] - len[i - 1]);
          const y = lerp(raw[i - 1][1], raw[i][1], t);
          const z = lerp(raw[i - 1][2], raw[i][2], t);
          const ty = raw[i][1] - raw[i - 1][1];
          const tz = raw[i][2] - raw[i - 1][2];
          const tl = Math.hypot(ty, tz) || 1;
          // outward: the tangent turned a quarter (front to back, so up and out is (tz, -ty))
          mer.push({ p: [0, y, z], n: [0, -tz / tl, ty / tl] });
        }
      }
      const finN = mer.length - 1;
      const fin = (t: number): { p: V3; n: V3 } => mer[clamp(Math.round(t * finN), 0, finN)];
      const finH = (t: number): number => 0.01 + 0.042 * Math.pow(Math.sin(Math.PI * clamp(t * 0.94 + 0.03, 0, 1)), 0.65);
      const finT = partTone(g, M, "body", 0.5);
      const FB = col(finT.color);
      const FR = col(M.rub);
      const FD = col(M.dark);
      g.blade({
        color: finT.color,
        materialType: MAT_BRONZE,
        segs: finN,
        section: "flat",
        frame: (t) => {
          const q = fin(t);
          const h = finH(t);
          return { c: [0, q.p[1] + q.n[1] * (h * 0.5 - 0.003), q.p[2] + q.n[2] * (h * 0.5 - 0.003)], w: q.n, th: [1, 0, 0] };
        },
        halfWidth: (t) => finH(t) * 0.5 + 0.003,
        halfThick: () => 0.0062,
        plumMask: 0.12,
        edgeBevel: 0.7,
        brushStrength: 0.5,
        paint: (t, w) => FB.clone().lerp(FR, smoothstep(0.3, 1, w) * 0.5).lerp(FD, smoothstep(0.2, -1, w) * 0.4 + (1 - smoothstep(0, 0.08, Math.min(t, 1 - t))) * 0.2),
      });
      const top: V3[] = [];
      for (let k = 1; k < finN; k++) {
        const q = mer[k];
        const h = finH(k / finN);
        top.push([0, q.p[1] + q.n[1] * (h - 0.002), q.p[2] + q.n[2] * (h - 0.002)]);
      }
      g.cord(top, 0.0072, { ...partTone(g, M, "rub", 0.6), materialType: MAT_BRONZE, segs: 48, sides: 6, plumMask: 0.12, bevelBoost: 1.6 });
      for (const sx of [-1, 1] as const) {
        const foot: V3[] = [];
        for (let k = 2; k <= finN - 2; k++) {
          const q = mer[k];
          foot.push([sx * 0.009, q.p[1] + q.n[1] * 0.0005, q.p[2] + q.n[2] * 0.0005]);
        }
        g.ribbon(foot, (t) => mer[clamp(Math.round(lerp(2, finN - 2, t)), 0, finN)].n, 0.012, 0.0032, { ...partTone(g, M, "body", 0.3), materialType: MAT_BRONZE, plumMask: 0.12, samples: 40, crown: 0.3 });
        for (let k = 4; k <= finN - 4; k += 5) {
          const q = mer[k];
          plainRivet(g, M, MAT_BRONZE, [sx * 0.012, q.p[1] + q.n[1] * 0.0035, q.p[2] + q.n[2] * 0.0035], [sx * 0.35, q.n[1], q.n[2]], 0.0046);
        }
      }
      // the padded lining shows at the neck
      const pad: V3[] = [];
      for (let i = 0; i <= 26; i++) {
        const th = (i / 24) * TAU;
        pad.push([Math.sin(th) * 0.168 * OX, 0.04, Math.cos(th) * 0.168 * OZ]);
      }
      g.cord(pad, 0.011, { color: PAL.linenShade, bottomColor: PAL.linenDark, materialType: MAT_TEXTILE, segs: 30, sides: 5, plumMask: 0.2 });
    },
  },

  // The challenger's helmet: a hammered iron bowl with no brim, a broad ribbed neck guard, a brass brow
  // band, and the face shut behind a visor of two dished plates, a domed grille pierced over each eye;
  // a feather at each temple.
  cassis_provocator: {
    view: HELM_VIEW,
    build: (g) => {
      const M = IRON;
      const skin = metalSkin(M, 8, "iron");
      const c = 0.156;
      const dome: Dome = { R: 0.188, y0: c + 0.05, H: 0.142, n: 2.4 };
      const rimY = (theta: number): number => c + lerp(0.078, -0.03, smoothstep(1.25, 2.5, Math.abs(theta)));
      const bowl: BowlSpec = { dome, rimY, skin, mat: MAT_METAL, seed: 8, hammer: 0.0034, facet: 0.034 };
      buildBowl(g, bowl, 46, 16);
      rimBinding(g, bowl, 1.2, TAU - 1.2, partTone(g, M, "rub", 0.3), 0.0042, MAT_METAL);
      // the brow band: a broad strip of brass riveted round the front, a line chased along it
      const browY = c + 0.094;
      const band: V3[] = [];
      for (let i = 0; i <= 20; i++) {
        const th = lerp(-1.3, 1.3, i / 20);
        band.push(ring(th, domeR(dome, browY) + 0.0005, browY));
      }
      g.ribbon(band, (t) => radial(lerp(-1.3, 1.3, t)), 0.03, 0.006, { color: g.tone(FIT.body, 0.03), topColor: FIT.rub, bottomColor: FIT.dark, materialType: MAT_BRONZE, plumMask: 0.12, samples: 30, crown: 0.2 });
      for (const dy of [-0.0115, 0.0115]) {
        const line: V3[] = [];
        for (let i = 0; i <= 20; i++) {
          const th = lerp(-1.28, 1.28, i / 20);
          line.push(ring(th, domeR(dome, browY + dy) + 0.0068, browY + dy));
        }
        g.cord(line, 0.0018, { color: FIT.dark, materialType: MAT_BRONZE, segs: 30, sides: 4, plumMask: 0.2 });
      }
      for (let k = 0; k < 7; k++) {
        const th = lerp(-1.2, 1.2, k / 6);
        brassRivet(g, ring(th, domeR(dome, browY) + 0.0075, browY), radial(th), 0.0062);
      }
      buildNeckGuard(g, bowl, { halfSpan: 1.36, reach: 0.118, drop: 0.058, ribs: [0.4, 0.66], skin, metal: M, mat: MAT_METAL, rivets: [0.3, 0.5, 0.7], hammer: 0.0018 });
      // the visor: two dished plates from the temples, meeting on a bar down the nose, flaring off the throat
      const vr = HR + 0.024;
      const span = 1.22;
      const yTop = c + 0.076;
      const yBot = 0.006;
      const visorR = (y: number): number => vr + 0.03 * Math.pow(clamp((c - 0.06 - y) / 0.09, 0, 1), 2);
      const eTh = 0.34;
      const eY = c + 0.02;
      const eR = 0.046;
      const plateR = (side: number, u: number, w: number): number => {
        const th = lerp(0.012, span, u);
        const y = lerp(yBot, yTop, w);
        const ed = Math.hypot((th - eTh) * vr, y - eY);
        // the plate bellies over the cheek; round the grille it is drawn up into a seat
        return visorR(y) + 0.011 * Math.pow(Math.sin(Math.PI * u), 0.8) * Math.pow(Math.sin(Math.PI * w), 0.7) * smoothstep(eR, eR + 0.03, ed) + 0.004 * smoothstep(eR + 0.02, eR + 0.004, ed);
      };
      for (const side of [1, -1] as const) {
        const PV = new THREE.Vector3();
        const vp = (u: number, w: number, out: THREE.Vector3): THREE.Vector3 => {
          const th = side * lerp(0.012, span, u);
          const rr = plateR(side, u, w);
          return out.set(rr * Math.sin(th), lerp(yBot, yTop, w), rr * Math.cos(th));
        };
        g.patch(14, 14, vp, {
          color: M.body,
          materialType: MAT_METAL,
          thickness: 0.009,
          innerColor: PAL.leatherDark,
          flip: side < 0,
          plumMask: 0.15,
          edgeBevel: 0.9,
          edgeWidth: 0.08,
          brushStrength: 0.5,
          paint: (u, w) => {
            vp(u, w, PV);
            return skin(PV.x, PV.y, PV.z, { rub: Math.pow(Math.sin(Math.PI * u) * Math.sin(Math.PI * w), 2) * 0.4, low: 1 - smoothstep(0, 0.3, w), recess: 0.6 * (1 - smoothstep(0, 0.08, Math.min(u, 1 - u, w, 1 - w))) });
          },
        });
        const at = (th: number, y: number, lift = 0.003): V3 => ring(side * th, visorR(y) + lift, y);
        // the plate's own rolled edge round its outer side, chin and brow
        const edge: V3[] = [];
        for (let i = 0; i <= 8; i++) edge.push(vp(lerp(0.02, 1, i / 8), 1, PV).toArray() as V3);
        for (let i = 1; i <= 12; i++) edge.push(vp(1, 1 - i / 12, PV).toArray() as V3);
        for (let i = 1; i <= 8; i++) edge.push(vp(1 - i / 8, 0, PV).toArray() as V3);
        g.cord(edge, 0.0045, { ...partTone(g, M, "rub", 0.3), materialType: MAT_METAL, segs: 40, sides: 6, plumMask: 0.12, bevelBoost: 1.5 });
        // the grille: a domed disc of brass pierced in rings of holes, in a rolled frame
        const ec = at(eTh, eY, 0.0055);
        const en = radial(side * eTh);
        const dome2 = (r: number): number => 0.009 * Math.pow(Math.max(0, 1 - Math.pow(r / eR, 2)), 0.7);
        g.lathe(
          [
            [eR, 0],
            [eR * 0.88, dome2(eR * 0.88)],
            [eR * 0.65, dome2(eR * 0.65)],
            [eR * 0.35, dome2(eR * 0.35)],
            [0, dome2(0)],
          ],
          18,
          { color: mixHex(FIT.body, FIT.dark, 0.35), topColor: FIT.body, materialType: MAT_BRONZE, pos: ec, rot: aimY(en), plumMask: 0.15 }
        );
        g.ring([ec[0] + en[0] * 0.001, ec[1], ec[2] + en[2] * 0.001], en, eR + 0.002, 0.0062, { color: g.tone(FIT.body, 0.03), topColor: FIT.rub, materialType: MAT_BRONZE, plumMask: 0.1, sides: 6, segs: 22, bevelBoost: 1.5 });
        const tx: V3 = [Math.cos(side * eTh), 0, -Math.sin(side * eTh)];
        const hole = (dx: number, dy: number, r: number): void => {
          const h = dome2(Math.hypot(dx, dy)) + 0.0004;
          g.lathe(
            [
              [r * 1.08, 0],
              [r, 0.0006],
              [0, 0.0006],
            ],
            7,
            { color: HOLE, materialType: MAT_LEATHER, pos: [ec[0] + tx[0] * dx + en[0] * h, ec[1] + dy, ec[2] + tx[2] * dx + en[2] * h], rot: aimY(en), plumMask: 0.05 }
          );
        };
        hole(0, 0, 0.0066);
        for (let k = 0; k < 6; k++) hole(Math.cos((k / 6) * TAU) * eR * 0.38, Math.sin((k / 6) * TAU) * eR * 0.38, 0.0062);
        for (let k = 0; k < 11; k++) hole(Math.cos((k / 11) * TAU + 0.3) * eR * 0.7, Math.sin((k / 11) * TAU + 0.3) * eR * 0.7, 0.0054);
        // hinge at the temple, rivets down the outer edge
        hinge(g, at(span - 0.005, c + 0.05, 0.007), [0, 1, 0], radial(side * (span - 0.005)), [-Math.cos(side * span) * side, 0, Math.sin(side * span) * side], 0.046, MAT_BRONZE, { color: g.tone(FIT.body, 0.03), topColor: FIT.rub, bottomColor: FIT.dark });
        for (const y of [c - 0.1, c - 0.062, c - 0.024]) brassRivet(g, at(span - 0.08, y, 0.009), radial(side * (span - 0.08)), 0.0062);
        // the feather: a quill pushed into a brass socket at the temple
        const sth = side * 1.42;
        const root = ring(sth, domeR(dome, c + 0.12) + 0.004, c + 0.118);
        g.lathe(
          [
            [0.012, -0.012],
            [0.0135, 0.0],
            [0.012, 0.03],
            [0.0145, 0.034],
            [0.009, 0.036],
          ],
          8,
          { color: FIT.body, topColor: FIT.rub, bottomColor: FIT.dark, materialType: MAT_BRONZE, pos: root, rot: [-0.32, 0, -side * 0.2], plumMask: 0.1, bevelBoost: 1.3 }
        );
        leaf(g, [root[0] + side * 0.006, root[1] + 0.03, root[2] - 0.01], [side * 0.22, 1, -0.36], [side, 0.1, 0.25], 0.215, 0.056, PAL.bone, { tip: PAL.madder, curl: -0.16, thick: 0.006 });
      }
      // the closing bar down the nose and the catch at the chin
      g.cord(
        [
          [0, yTop - 0.004, vr + 0.008],
          [0, lerp(yTop, yBot, 0.55), vr + 0.0095],
          [0, yBot + 0.008, visorR(yBot) + 0.008],
        ],
        0.0075,
        { color: g.tone(FIT.body, 0.03), topColor: FIT.rub, bottomColor: FIT.dark, materialType: MAT_BRONZE, segs: 10, sides: 6, plumMask: 0.1, bevelBoost: 1.4 }
      );
      brassRivet(g, [0, yBot + 0.04, visorR(yBot + 0.04) + 0.014], [0, 0, 1], 0.0095);
      // the lining at the throat
      const pad: V3[] = [];
      for (let i = 0; i <= 14; i++) {
        const th = lerp(-1.2, 1.2, i / 14);
        pad.push(ring(th, HR + 0.012 + 0.03, yBot + 0.004));
      }
      g.cord(pad, 0.008, { color: PAL.linenShade, bottomColor: PAL.linenDark, materialType: MAT_TEXTILE, segs: 20, sides: 5, plumMask: 0.2 });
    },
  },

  // The ridge helmet of the late field army: two half bowls of iron riveted under a raised gilt ridge, a
  // nasal, a neck guard hung on buckled straps, and cheek pieces sewn to the leather lining whose edge
  // shows all round under the rim.
  spangenhelm_late: {
    view: HELM_VIEW,
    build: (g) => {
      const M = IRON;
      const c = 0.232;
      const dome: Dome = { R: 0.186, y0: c + 0.04, H: 0.15, n: 2.15 };
      // the rim arches over each eye and runs level round the back
      const rimY = (theta: number): number => {
        const a = Math.abs(theta);
        return c + lerp(0.036, 0.008, smoothstep(1.3, 2.6, a)) + 0.024 * Math.exp(-Math.pow((a - 0.42) / 0.2, 2));
      };
      const half = (th0: number, th1: number, seed: number): BowlSpec => ({ dome, rimY, skin: metalSkin(M, seed, "iron"), mat: MAT_METAL, span: [th0, th1], seed, hammer: 0.0032, facet: 0.034 });
      const left = half(0.012, Math.PI - 0.012, 3);
      const right = half(Math.PI + 0.012, TAU - 0.012, 12);
      buildBowl(g, left, 24, 16);
      buildBowl(g, right, 24, 16);
      // the lining's leather edge, showing a finger deep under the rim all round, laced to the bowl
      const lin: V3[] = [];
      for (let i = 0; i <= 44; i++) {
        const th = (i / 44) * TAU;
        const y = rimY(wrapPi(th));
        lin.push(ring(th, domeR(dome, y) - 0.0085, y - 0.011));
      }
      g.ribbon(lin, (t) => radial(t * TAU), 0.018, 0.0042, { color: g.tone(LEATHER, 0.03), topColor: LEATHER_LIGHT, bottomColor: PAL.leatherDark, materialType: MAT_LEATHER, plumMask: 0.25, samples: 60, closed: true, crown: 0.3 });
      rimBinding(g, left, 0.03, Math.PI - 0.03, partTone(g, M, "rub", 0.3), 0.0032, MAT_METAL);
      rimBinding(g, right, Math.PI + 0.03, TAU - 0.03, partTone(g, M, "rub", 0.3), 0.0032, MAT_METAL);
      for (let k = 0; k < 22; k++) {
        const th = 0.2 + (k / 21) * (TAU - 0.4);
        const y = rimY(wrapPi(th)) + 0.004;
        g.slab(0.0052, 0.016, 0.0042, { color: g.tone(PAL.leatherDark, 0.05), materialType: MAT_LEATHER, pos: ring(th, domeR(dome, y) + 0.0012, y), rot: [0, th, 0], plumMask: 0.15 });
      }
      // the ridge: a gilt strip with a standing spine, riveted through both halves
      const s0 = -0.8;
      const s1 = 0.9;
      const GILT = col(FIT.body);
      const GILT_B = col(FIT.rub);
      const GILT_D = col(FIT.dark);
      const flange: V3[] = [];
      for (let i = 0; i <= 18; i++) flange.push(crownArc(dome, lerp(s0, s1, i / 18), 0.0005).p);
      g.ribbon(flange, (t) => crownArc(dome, lerp(s0, s1, t), 0).n, 0.05, 0.005, { color: g.tone(FIT.body, 0.03), topColor: FIT.rub, bottomColor: FIT.dark, materialType: MAT_BRONZE, plumMask: 0.12, samples: 36, crown: 0.1 });
      const spineH = (t: number): number => 0.01 + 0.016 * Math.pow(Math.sin(Math.PI * clamp(t, 0, 1)), 0.5);
      g.blade({
        color: FIT.body,
        materialType: MAT_BRONZE,
        segs: 20,
        section: "flat",
        frame: (t) => {
          const q = crownArc(dome, lerp(s0, s1, t), 0.004);
          const h = spineH(t);
          return { c: [0, q.p[1] + q.n[1] * h * 0.5, q.p[2] + q.n[2] * h * 0.5], w: q.n, th: [1, 0, 0] };
        },
        halfWidth: (t) => spineH(t) * 0.5 + 0.002,
        halfThick: () => 0.0085,
        plumMask: 0.12,
        edgeBevel: 0.9,
        brushStrength: 0.5,
        paint: (_t, w) => GILT.clone().lerp(GILT_B, smoothstep(0.2, 1, w) * 0.6).lerp(GILT_D, smoothstep(0, -1, w) * 0.5),
      });
      for (let k = 0; k < 7; k++) {
        const q = crownArc(dome, lerp(s0 + 0.08, s1 - 0.08, k / 6), 0.005);
        for (const sx of [-1, 1] as const) brassRivet(g, [sx * 0.018, q.p[1], q.p[2]], [sx * 0.2, q.n[1], q.n[2]], 0.0052);
      }
      // the nasal: a gilt T riveted to the brow, its bar down over the nose
      const yN0 = rimY(0) + 0.024;
      const yN1 = c - 0.05;
      const zN0 = domeR(dome, yN0) + 0.004;
      const zN1 = HR + 0.034;
      const tilt = Math.atan2(zN0 - zN1, yN0 - yN1);
      g.blade({
        color: FIT.body,
        materialType: MAT_BRONZE,
        segs: 10,
        section: "flat",
        frame: (t) => ({ c: [0, lerp(yN0, yN1, t), lerp(zN0, zN1, Math.pow(t, 0.8)) + 0.004 * Math.sin(Math.PI * t)], w: [1, 0, 0], th: [0, Math.sin(tilt), Math.cos(tilt)] }),
        halfWidth: (t) => lerp(0.013, 0.0105, t) + 0.032 * Math.exp(-Math.pow(t / 0.09, 2)),
        halfThick: () => 0.0048,
        plumMask: 0.12,
        edgeBevel: 0.9,
        paint: (t, w) => GILT.clone().lerp(GILT_B, (1 - Math.abs(w)) * 0.5).lerp(GILT_D, smoothstep(0.75, 1, t) * 0.3),
      });
      for (const sx of [-1, 1] as const) brassRivet(g, [sx * 0.03, yN0 - 0.002, zN0 + 0.005], [0, 0, 1], 0.0056);
      brassRivet(g, [0, lerp(yN0, yN1, 0.4), lerp(zN0, zN1, 0.48) + 0.009], [0, Math.sin(tilt), Math.cos(tilt)], 0.0052);
      // the neck guard: its own plate, hung a finger below the bowl on two buckled straps
      const ng = (u: number, v: number, out: THREE.Vector3): THREE.Vector3 => {
        const th = lerp(Math.PI - 1.0, Math.PI + 1.0, u);
        const taper = Math.pow(Math.sin(Math.PI * clamp(u * 0.86 + 0.07, 0, 1)), 0.7);
        const y = c - 0.012 - 0.078 * v * taper;
        const r = HR + 0.024 + 0.032 * Math.pow(v, 1.8) * taper;
        return out.set(r * Math.sin(th), y, r * Math.cos(th));
      };
      const ngSkin = metalSkin(M, 21, "iron");
      const NP = new THREE.Vector3();
      g.patch(20, 10, ng, {
        color: M.body,
        materialType: MAT_METAL,
        thickness: 0.008,
        innerColor: M.body,
        flip: true,
        plumMask: 0.15,
        edgeBevel: 1.0,
        edgeWidth: 0.12,
        brushStrength: 0.5,
        paint: (u, v) => {
          ng(u, v, NP);
          return ngSkin(NP.x, NP.y, NP.z, { rub: smoothstep(0.7, 1, v) * 0.35, low: 0.5 * v, recess: 0.6 * Math.exp(-Math.pow((v - 0.5) / 0.08, 2)) });
        },
        crease: (_u, v) => -0.4 * Math.exp(-Math.pow((v - 0.5) / 0.08, 2)),
      });
      const ngEdge: V3[] = [];
      for (let i = 0; i <= 20; i++) {
        ng(i / 20, 1, NP);
        ngEdge.push([NP.x, NP.y - 0.003, NP.z]);
      }
      g.cord(ngEdge, 0.005, { ...partTone(g, M, "rub", 0.3), materialType: MAT_METAL, segs: 40, sides: 6, plumMask: 0.12, bevelBoost: 1.5 });
      for (const u of [0.3, 0.7]) {
        ng(u, 0.3, NP);
        const th = lerp(Math.PI - 1.0, Math.PI + 1.0, u);
        const top = ring(th, domeR(dome, c + 0.03) + 0.002, c + 0.03);
        g.ribbon([[NP.x, NP.y, NP.z], ring(th, HR + 0.028, c - 0.004), top], () => radial(th), 0.022, 0.0045, { color: g.tone(LEATHER, 0.04), materialType: MAT_LEATHER, plumMask: 0.25, samples: 8 });
        brassRivet(g, [top[0], top[1] - 0.006, top[2]], radial(th), 0.0058);
        g.buckle([NP.x * 1.03, NP.y + 0.006, NP.z * 1.03], radial(th), [0, -1, 0], 0.024, { color: FIT.body, topColor: FIT.rub });
      }
      buildCheeks(g, {
        front: (v) => 0.56 + 0.2 * (1 - smoothstep(0, 0.45, v)),
        rear: (v) => 1.5 - 0.3 * (1 - smoothstep(0, 0.55, v)) - 0.12 * Math.exp(-Math.pow((v - 0.8) / 0.14, 2)),
        yBot: c - 0.142,
        yTop: c + 0.004,
        skin: metalSkin(M, 31, "iron"),
        metal: M,
        mat: MAT_METAL,
        belly: 0.013,
        bosses: [[0.5, 0.5, 0.008]],
        hang: "lining",
      });
    },
  },

  // The Italian barbuta: one piece of steel raised from crown to shoulder under the hammer, the face open
  // in a T, a keel over the skull, the opening stiffened with a riveted border, brass-capped rivets for
  // the lining, the lining's leather showing at the hem, a buckled chin strap.
  medieval_barbuta: {
    view: HELM_VIEW,
    build: (g) => {
      const M = STEEL;
      const skin = metalSkin(M, 6, "iron", 0.03);
      const c = 0.208;
      // radius of the shell at a height above the head's middle
      const wallR = (dy: number): number => (dy > 0.05 ? 0.19 * Math.pow(Math.max(0, 1 - Math.pow(clamp((dy - 0.05) / 0.152, 0, 1), 2.05)), 1 / 2.05) : lerp(0.19, 0.181, smoothstep(0.04, -0.12, dy)) + 0.026 * Math.pow(clamp((-0.12 - dy) / 0.088, 0, 1), 1.8));
      // half-angle of the face opening: the eye slot, then the slit down over nose and mouth
      const open = (dy: number): number => {
        const eye = 0.64 * Math.pow(Math.max(0, 1 - Math.pow((dy - 0.02) / 0.03, 2)), 0.42);
        const slit = dy < 0.01 ? 0.2 + 0.07 * smoothstep(-0.08, -0.208, dy) : 0;
        return Math.max(eye, slit);
      };
      // rows crowd round the eye slot so its corners are cut clean
      const rowY = (v: number): number => (v < 0.3 ? lerp(-0.208, -0.012, v / 0.3) : v < 0.56 ? lerp(-0.012, 0.052, (v - 0.3) / 0.26) : 0.052 + 0.15 * (1 - Math.pow(1 - (v - 0.56) / 0.44, 1.9)));
      const keel = (th: number): number => Math.exp(-Math.pow(Math.sin(th) / 0.085, 2));
      const baseR = (th: number, dy: number): number => wallR(dy) * (1 + 0.035 * Math.abs(Math.cos(th)) * smoothstep(0.2, 0, dy - 0.05)) + 0.005 * keel(th) * smoothstep(0.03, 0.09, dy);
      // the hem is turned smooth, the brow band round the face planished flat for the border, the crown dished
      const hamFade = (dy: number): number => smoothstep(-0.2, -0.17, dy) * (1 - smoothstep(0.12, 0.17, dy) * 0.6) * (1 - 0.75 * smoothstep(-0.034, -0.014, dy) * (1 - smoothstep(0.05, 0.072, dy)));
      const dish = (th: number, dy: number): { d: number; ridge: number; id: number } => {
        const r = baseR(th, dy);
        const k = cellOf((r * Math.sin(th)) / 0.034, (c + dy) / 0.034, (r * Math.cos(th) * 1.04) / 0.034, 41);
        return { d: 0.0032 * (1 - smoothstep(0.05, 0.62, k.f1)) * hamFade(dy) * (1 - 0.8 * keel(th)), ridge: smoothstep(0.42, 0.7, k.f1) * hamFade(dy), id: k.id };
      };
      g.patch(
        56,
        42,
        (u, v, out) => {
          const dy = rowY(v);
          const o = open(dy);
          const th = lerp(o, TAU - o, u);
          const r = baseR(th, dy) - dish(th, dy).d;
          out.set(r * Math.sin(th), c + dy, r * Math.cos(th) * 1.04);
        },
        {
          color: M.body,
          materialType: MAT_METAL,
          thickness: 0.012,
          innerColor: PAL.leatherDark,
          plumMask: 0.12,
          brushStrength: 0.5,
          paint: (u, v) => {
            const dy = rowY(v);
            const o = open(dy);
            const th = lerp(o, TAU - o, u);
            const r = baseR(th, dy);
            // the keel and the swell of the skull rubbed bright, the ridges between the blows a little
            const dd = dish(th, dy);
            return skin(r * Math.sin(th), c + dy, r * Math.cos(th) * 1.04, {
              facetId: dd.id,
              rub: keel(th) * smoothstep(0.03, 0.1, dy) * 0.55 + smoothstep(0.1, 0.2, dy) * 0.14 + dd.ridge * 0.1,
              low: 1 - smoothstep(-0.208, -0.11, dy),
              recess: 0,
            });
          },
          bevel: (u, v) => {
            const dy = rowY(v);
            const atOpening = open(dy) > 0.01 ? 1 - smoothstep(0, 0.03, Math.min(u, 1 - u)) : 0;
            return 0.12 + 0.75 * Math.max(atOpening, 1 - smoothstep(0, 0.03, v));
          },
        }
      );
      const edgeAt = (side: 1 | -1, dy: number, lift: number): V3 => {
        const th = side * open(dy);
        const r = baseR(th, dy) + lift;
        return [r * Math.sin(th), c + dy, r * Math.cos(th) * 1.04];
      };
      // the border riveted round the opening, and its rivets
      const border = partTone(g, M, "rub", 0.25);
      for (const side of [1, -1] as const) {
        const pts: V3[] = [];
        for (const dy of [-0.204, -0.16, -0.11, -0.06, -0.022, -0.009, -0.004, 0.006, 0.02, 0.034, 0.044, 0.049, 0.0505]) pts.push(edgeAt(side, dy, 0.002));
        g.cord(pts, 0.0072, { ...border, materialType: MAT_METAL, segs: 44, sides: 6, plumMask: 0.12, bevelBoost: 1.5 });
        for (const dy of [-0.18, -0.13, -0.08, -0.035]) {
          const q = edgeAt(side, dy, 0.003);
          const th = side * (open(dy) + 0.085);
          plainRivet(g, M, MAT_METAL, [Math.sin(th) * Math.hypot(q[0], q[2] / 1.04) * 1.004, q[1], Math.cos(th) * Math.hypot(q[0], q[2] / 1.04) * 1.044], radial(th), 0.0058);
        }
      }
      // the lining rivets: a row of brass caps round the brow
      for (let k = 0; k < 14; k++) {
        const th = 0.34 + (k / 13) * (TAU - 0.68);
        brassRivet(g, [Math.sin(th) * (wallR(0.078) + 0.001), c + 0.078, Math.cos(th) * (wallR(0.078) + 0.001) * 1.04], radial(th, 0.2), 0.0068);
      }
      // the hem: the lining's leather turned over the lower edge
      const hem: V3[] = [];
      for (let i = 0; i <= 30; i++) {
        const th = lerp(0.3, TAU - 0.3, i / 30);
        const r = wallR(-0.208) * (1 + 0.035 * Math.abs(Math.cos(th))) - 0.01;
        hem.push([r * Math.sin(th), 0.008, r * Math.cos(th) * 1.04]);
      }
      g.cord(hem, 0.008, { color: LEATHER, topColor: LEATHER_LIGHT, materialType: MAT_LEATHER, segs: 40, sides: 5, plumMask: 0.25 });
      // the chin strap, hanging in the opening, buckled
      g.ribbon(
        [
          [-0.15, c - 0.12, 0.06],
          [-0.09, c - 0.185, 0.115],
          [0, c - 0.2, 0.135],
          [0.09, c - 0.185, 0.115],
          [0.15, c - 0.12, 0.06],
        ],
        (t) => [Math.sin((t - 0.5) * 1.6), -0.3, 1],
        0.02,
        0.0045,
        { color: PAL.leatherDark, materialType: MAT_LEATHER, plumMask: 0.25, samples: 18 }
      );
      g.buckle([0.045, c - 0.196, 0.134], [0.2, -0.2, 1], [1, 0, 0], 0.026, { color: M.body, topColor: M.rub, materialType: MAT_METAL });
    },
  },

  // The heart guard of the Republic's poorer soldiers: a hand's-breadth square of bronze beaten up into a
  // deep boss ringed by a ridge, corner bosses and a border, on a hide pad, hung on two belts that cross
  // behind and buckle at the ribs.
  pectorale_bronze: {
    view: HARNESS_VIEW,
    build: (g) => {
      const M = BRONZE;
      const skin = metalSkin(M, 4, "bronze", 0.04);
      const yc = 0.118;
      const half = 0.108;
      const zf = 0.11;
      const R = 0.42;
      const plate = (xm: number, ym: number, lift: number, out: THREE.Vector3): THREE.Vector3 => {
        const a = xm / R;
        return out.set((R + lift) * Math.sin(a), yc + ym, (R + lift) * Math.cos(a) - R + zf);
      };
      // the relief, beaten up from behind: a deep boss, a ridge round it, a corner boss in each corner, a border
      const emboss = (xm: number, ym: number): number => {
        const dE = Math.min(half - Math.abs(xm), half - Math.abs(ym));
        const r = Math.hypot(xm, ym);
        const cx = Math.abs(xm) - 0.07;
        const cy = Math.abs(ym) - 0.07;
        const rc = Math.hypot(cx, cy);
        return (
          0.0045 * Math.exp(-Math.pow((dE - 0.014) / 0.0055, 2)) +
          0.026 * Math.pow(Math.max(0, 1 - Math.pow(r / 0.042, 2)), 0.62) +
          0.0055 * Math.exp(-Math.pow((r - 0.054) / 0.0055, 2)) +
          0.0032 * Math.exp(-Math.pow((r - 0.07) / 0.004, 2)) * smoothstep(0.075, 0.07, Math.max(Math.abs(xm), Math.abs(ym))) +
          0.009 * Math.pow(Math.max(0, 1 - Math.pow(rc / 0.0145, 2)), 0.6)
        );
      };
      const hollow = (xm: number, ym: number): number => {
        const e0 = emboss(xm, ym);
        const d = 0.005;
        const m = Math.max(emboss(xm + d, ym), emboss(xm - d, ym), emboss(xm, ym + d), emboss(xm, ym - d));
        return clamp((m - e0) * 150, 0, 1);
      };
      const PP = new THREE.Vector3();
      g.patch(
        46,
        46,
        (u, v, out) => {
          const [mx, my] = [lerp(-half, half, u), lerp(-half, half, v)];
          plate(mx, my, emboss(mx, my), out);
        },
        {
          color: M.body,
          materialType: MAT_BRONZE,
          thickness: 0.0065,
          innerColor: M.dark,
          plumMask: 0.12,
          brushStrength: 0.45,
          edgeBevel: 1.0,
          edgeWidth: 0.04,
          // bright on the high relief where a sleeve rubs it, tarnished in the field, green in the angles
          paint: (u, v) => {
            const [mx, my] = [lerp(-half, half, u), lerp(-half, half, v)];
            const e = emboss(mx, my);
            plate(mx, my, e, PP);
            return skin(PP.x, PP.y, PP.z, { rub: clamp((e - 0.004) * 60, 0, 0.85), recess: hollow(mx, my) * 0.75, low: smoothstep(0, -half, my) * 0.6 });
          },
          crease: (u, v) => {
            const [mx, my] = [lerp(-half, half, u), lerp(-half, half, v)];
            return -0.45 * hollow(mx, my);
          },
        }
      );
      const on = (xm: number, ym: number, lift: number): V3 => {
        plate(xm, ym, lift, PP);
        return [PP.x, PP.y, PP.z];
      };
      // the pad: thick hide a finger wider than the plate all round, the plate sewn to it through holes
      const pad = half + 0.014;
      const HIDE = col(LEATHER);
      const HIDE_D = col(PAL.leatherDark);
      g.patch(
        10,
        10,
        (u, v, out) => {
          plate(lerp(-pad, pad, u), lerp(-pad, pad, v), -0.007, out);
        },
        {
          color: LEATHER,
          materialType: MAT_LEATHER,
          thickness: 0.008,
          innerColor: PAL.leatherDark,
          plumMask: 0.25,
          edgeBevel: 0.8,
          edgeWidth: 0.12,
          paint: (u, v) => HIDE.clone().lerp(HIDE_D, n3(u * 4, v * 4, 0.5, 3) * 0.6),
        }
      );
      for (let k = 0; k < 9; k++) {
        const f = lerp(-half + 0.012, half - 0.012, k / 8);
        for (const [xm, ym, rz] of [
          [f, half - 0.005, Math.PI / 2],
          [f, -half + 0.005, Math.PI / 2],
          [half - 0.005, f, 0],
          [-half + 0.005, f, 0],
        ] as const) {
          g.slab(0.012, 0.0038, 0.0038, { color: g.tone(PAL.linenShade, 0.05), materialType: MAT_HAIR, pos: on(xm, ym, 0.0055), rot: [0, xm / R, rz], plumMask: 0.1 });
        }
      }
      // a rivet through each corner boss
      for (const sx of [-1, 1] as const) {
        for (const sy of [-1, 1] as const) plainRivet(g, M, MAT_BRONZE, on(sx * 0.07, sy * 0.07, 0.0085), [sx * 0.16, 0, 1], 0.0055);
      }
      // the unseen chest the harness lies on
      const A = 0.158;
      const B = 0.108;
      const up = (_t: number, p: THREE.Vector3): V3 => [p.x / (A * A), Math.max(0, p.y - 0.3) * 60, p.z / (B * B)];
      for (const sx of [-1, 1] as const) {
        const tone = g.tone(sx > 0 ? LEATHER : LEATHER_LIGHT, 0.03);
        // a belt: up from the plate's upper corner, over the shoulder, across the back, round the far ribs
        const pts: V3[] = [on(sx * 0.082, half + 0.012, -0.004), [sx * 0.1, 0.305, 0.082], [sx * 0.108, 0.362, 0.006], [sx * 0.094, 0.322, -0.078], [0, 0.198, -B - 0.002], [-sx * 0.104, 0.108, -0.082], [-sx * (A + 0.002), 0.062, 0.0], [-sx * 0.136, 0.048, 0.074]];
        g.ribbon(pts, up, 0.032, 0.0055, { color: tone, materialType: MAT_LEATHER, plumMask: 0.25, samples: 44, crown: 0.15 });
        // its tongue passes a buckle on a short strap riveted to the plate's lower corner
        const bk = on(-sx * 0.118, -half + 0.02, 0.0);
        g.ribbon([on(-sx * 0.07, -half + 0.022, 0.006), on(-sx * 0.1, -half + 0.021, 0.004), bk], () => [-sx * 0.3, 0, 1], 0.03, 0.005, { color: g.tone(PAL.leatherDark, 0.03), materialType: MAT_LEATHER, plumMask: 0.25, samples: 8 });
        brassRivet(g, on(-sx * 0.078, -half + 0.022, 0.011), [0, 0, 1], 0.0062);
        g.buckle([-sx * 0.128, 0.05, 0.088], [-sx * 0.55, 0, 0.83], [-sx * 0.83, 0, -0.55], 0.036, { color: FIT.body, topColor: FIT.rub });
        g.ribbon(
          [
            [-sx * 0.124, 0.05, 0.094],
            [-sx * 0.098, 0.046, 0.112],
            [-sx * 0.07, 0.03, 0.118],
          ],
          () => [-sx * 0.3, 0, 1],
          0.026,
          0.005,
          { color: tone, materialType: MAT_LEATHER, plumMask: 0.25, samples: 8 }
        );
        // the upper ring and the belt's end sewn back through it
        g.ring(on(sx * 0.082, half + 0.008, 0.002), [1, 0, 0], 0.013, 0.0036, { color: M.light, topColor: M.rub, materialType: MAT_BRONZE, plumMask: 0.1, sides: 5, segs: 12 });
        g.box(0.03, 0.02, 0.007, 0.002, { ...partTone(g, M, "body", 0.4), materialType: MAT_BRONZE, pos: on(sx * 0.082, half - 0.012, 0.006), rot: [0, (sx * 0.082) / R, 0], plumMask: 0.1, bevelBoost: 1.3 });
        for (const dy of [0.03, 0.045]) g.slab(0.02, 0.0034, 0.0034, { color: PAL.linenShade, materialType: MAT_HAIR, pos: [sx * 0.086, yc + half + dy, 0.106 - dy * 0.12], rot: [0.1, 0, 0], plumMask: 0.1 });
      }
    },
  },

  // The sword arm's sleeve of iron: a run of lames from shoulder to knuckles, each lapping the one below
  // like a roof tile, riveted to leathers that run its length and show along its open edges, tied round
  // the arm with thongs. Shown as worn, the elbow eased.
  manica_armguard: {
    view: { yaw: 0.62, pitch: 0.14 },
    build: (g) => {
      const M = IRON;
      const skin = metalSkin(M, 14, "iron", 0.028);
      const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.07, 0.6, 0), new THREE.Vector3(-0.056, 0.475, 0), new THREE.Vector3(-0.022, 0.325, 0), new THREE.Vector3(0.05, 0.185, 0), new THREE.Vector3(0.112, 0.077, 0), new THREE.Vector3(0.138, 0.03, 0)], false, "centripetal");
      const armR = (s: number): number => lerp(0.082, 0.05, smoothstep(0.05, 0.95, s)) + 0.008 * Math.exp(-Math.pow((s - 0.5) / 0.08, 2));
      const lames = 14;
      const s0 = 0.085;
      const s1 = 0.9;
      const step = (s1 - s0) / lames;
      const phiMax = 1.85;
      // the padded sleeve the lames are worn over
      g.patch(
        14,
        26,
        (u, v, out) => {
          const s = lerp(0.03, 0.93, v);
          const f = limbFrame(curve, s);
          const q = limbPt(f, lerp(-Math.PI, Math.PI, u), armR(s) - 0.008 + 0.003 * Math.abs(Math.sin(v * 26 * Math.PI)));
          out.set(q[0], q[1], q[2]);
        },
        {
          color: "#a39170",
          bottomColor: "#83724f",
          materialType: MAT_TEXTILE,
          closeU: true,
          flip: true,
          thickness: 0.006,
          innerColor: PAL.linenDark,
          plumMask: 0.15,
          edgeBevel: 0.3,
          crease: (_u, v) => -0.35 * (1 - Math.abs(Math.sin(v * 26 * Math.PI))),
        }
      );
      // a lame: its top tucked under the lame above, its lower edge standing proud over the lame below
      const Q = new THREE.Vector3();
      const lame = (sa: number, sb: number, extra: number, seed: number, phi = phiMax, flare = 0.0085): void => {
        const pt = (u: number, v: number, out: THREE.Vector3): THREE.Vector3 => {
          const s = lerp(sa, sb, v);
          const f = limbFrame(curve, s);
          const ph = lerp(-phi, phi, u);
          const q = limbPt(f, ph, armR(s) + 0.004 + extra + flare * Math.pow(v, 1.4) - 0.004 * Math.pow(Math.abs(u * 2 - 1), 3));
          return out.set(q[0], q[1], q[2]);
        };
        g.patch(16, 5, pt, {
          color: M.body,
          materialType: MAT_METAL,
          thickness: 0.0055,
          innerColor: PAL.leatherDark,
          flip: true,
          plumMask: 0.14,
          brushStrength: 0.5,
          edgeBevel: 1.0,
          edgeWidth: 0.16,
          paint: (u, v) => {
            pt(u, v, Q);
            // the top of each lame lies in the shadow of the one above it and holds the damp
            // each lame was beaten and has worn on its own: one a shade darker, one rubbed brighter at its rim
            const own = 0.9 + 0.2 * h3(seed, 3, 7, 14);
            const rim = smoothstep(0.82, 1, v) * (0.1 + 0.18 * h3(seed, 5, 1, 14));
            return skin(Q.x, Q.y + seed * 0.013, Q.z, { rub: Math.exp(-Math.pow((u - 0.45) / 0.16, 2)) * 0.16 * smoothstep(0.5, 1, v) + rim, recess: (1 - smoothstep(0.0, 0.42, v)) * 0.8, low: 0.15 }).multiplyScalar(own * lerp(0.6, 1, smoothstep(0.0, 0.45, v)));
          },
          crease: (_u, v) => -0.55 * (1 - smoothstep(0.0, 0.4, v)),
          bevel: (u, v) => 0.1 + 0.55 * smoothstep(0.8, 1, v) + 0.5 * (1 - smoothstep(0, 0.05, Math.min(u, 1 - u))),
        });
      };
      // the shoulder plate: broader than the rest
      lame(0.012, s0 + step * 0.5, 0.012, 40, 2.15, 0.006);
      for (let i = 0; i < lames; i++) {
        const sa = s0 + i * step;
        lame(sa, sa + step * 1.4, 0.0012 * (h3(i, 9, 2, 14) - 0.5), i, phiMax - 0.05 * h3(i, 4, 4, 14), 0.008 + 0.0022 * h3(i, 1, 8, 14));
        // the lame's ends riveted to the leathers along the open edges, and the middle leather under it
        const f = limbFrame(curve, sa + step * 0.95);
        for (const ph of [-(phiMax - 0.16), 0, phiMax - 0.16]) {
          const q = limbPt(f, ph, armR(sa + step * 0.95) + 0.004 + 0.009 * Math.pow(0.68, 1.4) + 0.003);
          if (ph === 0) plainRivet(g, M, MAT_METAL, q, limbNormal(f, ph), 0.0048);
          else brassRivet(g, q, limbNormal(f, ph), 0.0055);
        }
      }
      // the hand plate: one broad lame over the knuckles
      lame(s1 + step * 0.3, 0.995, -0.002, 60, 1.5, 0.006);
      // the two leathers the lames hang on, showing along the open edges, their own rivets in a row
      for (const sg of [-1, 1] as const) {
        const pts: V3[] = [];
        const ups: V3[] = [];
        for (let k = 0; k <= 24; k++) {
          const s = lerp(0.02, 0.97, k / 24);
          const f = limbFrame(curve, s);
          pts.push(limbPt(f, sg * (phiMax + 0.02), armR(s) + 0.0005));
          ups.push(limbNormal(f, sg * (phiMax + 0.02)));
        }
        g.ribbon(pts, (t) => ups[clamp(Math.round(t * 24), 0, 24)], 0.03, 0.004, { color: g.tone(sg > 0 ? LEATHER : LEATHER_LIGHT, 0.03), bottomColor: PAL.leatherDark, materialType: MAT_LEATHER, plumMask: 0.25, samples: 48, crown: 0.25 });
      }
      // the brass edging of the shoulder plate
      const roll: V3[] = [];
      for (let i = 0; i <= 16; i++) {
        const f = limbFrame(curve, 0.012);
        roll.push(limbPt(f, lerp(-2.15, 2.15, i / 16), armR(0.012) + 0.019));
      }
      g.cord(roll, 0.0058, { color: FIT.body, topColor: FIT.rub, bottomColor: FIT.dark, materialType: MAT_BRONZE, segs: 32, sides: 6, plumMask: 0.12, bevelBoost: 1.4 });
      // thongs tie it shut round the inside of the arm, each knotted with its ends hanging
      for (const s of [0.14, 0.34, 0.56, 0.78]) {
        const f = limbFrame(curve, s);
        const r = armR(s) + 0.006;
        const tie: V3[] = [];
        for (let i = 0; i <= 8; i++) tie.push(limbPt(f, lerp(phiMax + 0.06, TAU - phiMax - 0.06, i / 8), r - 0.004));
        g.cord(tie, 0.0038, { color: g.tone(LEATHER, 0.05), materialType: MAT_LEATHER, segs: 12, sides: 5, plumMask: 0.2 });
        const k = limbPt(f, Math.PI, r - 0.002);
        g.blob(k, [0.008, 0.007, 0.007], { color: LEATHER_LIGHT, materialType: MAT_LEATHER, segs: 6, plumMask: 0.2 });
        for (const d of [-1, 1] as const) {
          g.cord([k, [k[0] + d * 0.012, k[1] - 0.022, k[2] - 0.008], [k[0] + d * 0.016, k[1] - 0.046, k[2] - 0.004]], (t) => lerp(0.0036, 0.0025, t), { color: LEATHER, materialType: MAT_LEATHER, segs: 5, sides: 4, plumMask: 0.2 });
        }
        for (const ph of [phiMax + 0.02, -(phiMax + 0.02)]) g.ring(limbPt(f, ph, r + 0.002), limbNormal(f, ph + Math.PI / 2), 0.0078, 0.0026, { color: FIT.body, topColor: FIT.rub, materialType: MAT_BRONZE, plumMask: 0.1, sides: 5, segs: 10 });
      }
    },
  },

  // The net-man's only armour: a tall plate of bronze on the left shoulder, curved round the upper arm
  // below and flaring out above into a wing that guards neck and face, higher on the neck side. A trident
  // and a dolphin are beaten up on it; its edge is rolled over a wire; it is strapped round the arm with
  // two leathers that buckle on its face.
  galerus_shoulder: {
    view: { yaw: 0.42, pitch: 0.14 },
    build: (g) => {
      const M = COPPERY;
      const skin = metalSkin(M, 23, "bronze", 0.04);
      const y0 = 0.006;
      // the plate's section: an arc round the arm at the foot, opening out and leaning toward the viewer above
      const Rv = (v: number): number => 0.1 + 0.11 * Math.pow(smoothstep(0.3, 1, v), 1.5);
      const phiV = (v: number): number => lerp(1.0, 0.72, smoothstep(0.25, 1, v));
      const lean = (v: number): number => 0.095 * Math.pow(smoothstep(0.45, 1, v), 2.0);
      // the top is cut higher on the neck side (-X)
      const topY = (u: number): number => 0.44 + 0.055 * Math.pow(1 - u, 1.4);
      const base = (u: number, v: number): { x: number; y: number; z: number; nx: number; nz: number; th: number } => {
        const R = Rv(v);
        const th = lerp(-phiV(v), phiV(v), u);
        const y = lerp(y0, topY(u), v);
        return { x: R * Math.sin(th), y, z: R * Math.cos(th) - R + 0.1 + lean(v), nx: Math.sin(th), nz: Math.cos(th), th };
      };
      // the raised border a finger in from the rolled edge
      const edgeD = (u: number, v: number): number => {
        const R = Rv(v);
        const w = 2 * phiV(v) * R;
        const h = topY(u) - y0;
        return Math.min(u * w, (1 - u) * w, v * h, (1 - v) * h);
      };
      const reliefAt = (u: number, v: number): number => 0.0028 * Math.exp(-Math.pow((edgeD(u, v) - 0.016) / 0.005, 2));
      const GP = new THREE.Vector3();
      const plate = (u: number, v: number, lift: number, out: THREE.Vector3): THREE.Vector3 => {
        const b = base(u, v);
        const e = reliefAt(u, v) + lift;
        return out.set(b.x + b.nx * e, b.y, b.z + b.nz * e);
      };
      g.patch(30, 36, (u, v, out) => plate(u, v, 0, out), {
        color: M.body,
        materialType: MAT_BRONZE,
        thickness: 0.0075,
        innerColor: M.dark,
        plumMask: 0.12,
        brushStrength: 0.45,
        edgeBevel: 1.0,
        edgeWidth: 0.04,
        paint: (u, v) => {
          plate(u, v, 0, GP);
          const de = edgeD(u, v);
          // the flare rubbed bright where it has turned blows; the foot dull with handling and sweat
          return skin(GP.x, GP.y, GP.z, {
            rub: Math.exp(-Math.pow((de - 0.016) / 0.004, 2)) * 0.55 + smoothstep(0.5, 1, v) * 0.32 * smoothstep(0.35, 0.6, n3(GP.x * 9, GP.y * 9, GP.z * 9, 61)),
            recess: Math.exp(-Math.pow((de - 0.008) / 0.003, 2)) * 0.9 + Math.exp(-Math.pow((de - 0.024) / 0.004, 2)) * 0.5,
            low: 1 - smoothstep(0, 0.3, v),
          });
        },
        crease: (u, v) => -0.5 * Math.exp(-Math.pow((edgeD(u, v) - 0.008) / 0.003, 2)) - 0.3 * Math.exp(-Math.pow((edgeD(u, v) - 0.024) / 0.004, 2)),
      });
      const on = (u: number, v: number, lift: number): V3 => plate(u, v, lift, GP).toArray() as V3;
      const nrm = (u: number, v: number): V3 => {
        const b = base(u, v);
        return [b.nx, 0, b.nz];
      };
      // the rolled edge, all round
      const rim: V3[] = [];
      for (let i = 0; i <= 26; i++) rim.push(on(1, i / 26, -0.003));
      for (let i = 1; i <= 18; i++) rim.push(on(1 - i / 18, 1, -0.003));
      for (let i = 1; i <= 26; i++) rim.push(on(0, 1 - i / 26, -0.003));
      for (let i = 1; i <= 18; i++) rim.push(on(i / 18, 0, -0.003));
      g.cord(rim, 0.0072, { ...partTone(g, M, "rub", 0.35), materialType: MAT_BRONZE, segs: 120, sides: 6, plumMask: 0.12, bevelBoost: 1.5 });
      // the relief, raised from behind and chased: half-round, sunk to its middle in the plate
      const relief = { ...partTone(g, M, "rub", 0.3), materialType: MAT_BRONZE, plumMask: 0.1, bevelBoost: 1.6 };
      // a trident standing up the plate: its butt, the shaft, the bar and three barbed tines
      const tu = 0.47;
      const shaft0 = 0.36;
      const barV = 0.72;
      const tw = 0.115;
      g.blob(on(tu, shaft0, 0.002), [0.0085, 0.0085, 0.0085], { ...relief, segs: 7 });
      g.cord([on(tu, shaft0, 0.002), on(tu, 0.55, 0.0025), on(tu, barV, 0.0025)], 0.0062, { ...relief, segs: 10, sides: 6 });
      g.cord([on(tu - tw, barV + 0.07, 0.002), on(tu - tw * 0.92, barV + 0.008, 0.0025), on(tu, barV - 0.006, 0.0025), on(tu + tw * 0.92, barV + 0.008, 0.0025), on(tu + tw, barV + 0.07, 0.002)], 0.0058, { ...relief, segs: 16, sides: 6 });
      for (const du of [-tw, 0, tw]) {
        const v0 = du === 0 ? barV : barV + 0.07;
        const v1 = barV + (du === 0 ? 0.22 : 0.18);
        g.cord([on(tu + du, v0, 0.0025), on(tu + du, v1, 0.0025)], (t) => lerp(0.0058, 0.0022, t), { ...relief, segs: 6, sides: 6 });
        for (const d of [-1, 1] as const) g.cord([on(tu + du, v1 - 0.014, 0.0025), on(tu + du + d * 0.026, v1 - 0.052, 0.0015)], (t) => lerp(0.0038, 0.0018, t), { ...relief, segs: 3, sides: 4 });
      }
      // a dolphin diving across the foot of the plate, as on the coins: a round head and a beak, the back
      // arched high under a big fin, the body tapering to a tail that turns up into two flukes
      const dolC = new THREE.CatmullRomCurve3(
        [
          [0.2, 0.13],
          [0.25, 0.212],
          [0.35, 0.262],
          [0.46, 0.255],
          [0.55, 0.2],
          [0.62, 0.15],
          [0.69, 0.15],
          [0.73, 0.195],
          [0.745, 0.24],
        ].map(([u, v]) => new THREE.Vector3(u, v, 0))
      );
      const dolAt = (t: number, lift: number): V3 => {
        const q = dolC.getPoint(clamp(t, 0, 1));
        return on(q.x, q.y, lift);
      };
      const dolR = (t: number): number => 0.003 + 0.011 * Math.pow(Math.sin(Math.PI * clamp(0.2 + t * 0.85, 0, 1)), 0.6) * (1 - 0.55 * t);
      const body: V3[] = [];
      for (let i = 0; i <= 18; i++) body.push(dolAt(i / 18, 0.0045));
      g.cord(body, dolR, { ...relief, segs: 34, sides: 8 });
      g.blob(dolAt(0.02, 0.006), [0.0115, 0.0115, 0.0115], { ...relief, segs: 8 });
      // the beak, the eye
      g.cord([dolAt(0, 0.005), on(0.18, 0.09, 0.003), on(0.178, 0.068, 0.002)], (t) => lerp(0.006, 0.0032, t), { ...relief, segs: 4, sides: 6 });
      g.blob(on(0.218, 0.15, 0.015), [0.0026, 0.0026, 0.0026], { color: M.dark, materialType: MAT_BRONZE, segs: 5, plumMask: 0.2 });
      // the fin on the arch of the back, the flipper below, and the flukes
      g.cord([dolAt(0.34, 0.008), on(0.39, 0.33, 0.005), on(0.45, 0.345, 0.003), on(0.45, 0.295, 0.004)], (t) => lerp(0.0068, 0.0022, t), { ...relief, segs: 8, sides: 5 });
      g.cord([dolAt(0.2, 0.006), on(0.31, 0.2, 0.004), on(0.35, 0.17, 0.002)], (t) => lerp(0.0058, 0.0022, t), { ...relief, segs: 4, sides: 5 });
      for (const [du, dv] of [
        [-0.05, 0.055],
        [0.06, 0.05],
      ]) {
        g.cord([dolAt(1, 0.004), on(0.745 + du * 0.55, 0.24 + dv * 0.55, 0.003), on(0.745 + du, 0.24 + dv, 0.0018)], (t) => lerp(0.0055, 0.0024, t), { ...relief, segs: 5, sides: 5 });
      }
      // rivets that hold the lining, down both edges
      for (let k = 0; k < 7; k++) {
        const v = lerp(0.1, 0.9, k / 6);
        for (const u of [0.035, 0.965]) plainRivet(g, M, MAT_BRONZE, on(u, v, 0.0015), nrm(u, v), 0.0052);
      }
      // the lining: linen quilted in long channels, showing behind
      const lin = (u: number, v: number, e: number, out: THREE.Vector3): THREE.Vector3 => {
        const b = base(lerp(0.04, 0.96, u), lerp(0.03, 0.97, v));
        return out.set(b.x + b.nx * e, b.y, b.z + b.nz * e);
      };
      g.patch(14, 12, (u, v, out) => lin(u, v, -0.0095 - 0.013 * smoothstep(0.45, 0.95, v), out), { color: PAL.linenShade, bottomColor: PAL.linenDark, materialType: MAT_TEXTILE, flip: true, thickness: 0.004, innerColor: PAL.linenDark, plumMask: 0.15, edgeBevel: 0.3 });
      for (const u of [0.2, 0.4, 0.6, 0.8]) {
        const pts: V3[] = [];
        for (let i = 0; i <= 8; i++) {
          const v = lerp(0.04, 0.96, i / 8);
          pts.push(lin(u, v, -0.0107 - 0.013 * smoothstep(0.45, 0.95, v), GP).toArray() as V3);
        }
        g.cord(pts, 0.0016, { color: PAL.linenDark, materialType: MAT_TEXTILE, segs: 12, sides: 3, plumMask: 0.2 });
      }
      // two straps round the unseen arm: riveted to the neck-side edge, round behind, buckled on the face
      const armC = (y: number): V3 => [0, y, -0.005];
      for (const v of [0.13, 0.32]) {
        const y = lerp(y0, topY(0.5), v);
        const R = Rv(v) - 0.004;
        const ph = phiV(v);
        const pts: V3[] = [on(0.12, v, 0.004), on(0.03, v, 0.006)];
        for (let i = 0; i <= 12; i++) {
          const th = lerp(-ph - 0.08, -(TAU - ph - 0.08), i / 12);
          const a = armC(y);
          pts.push([a[0] + Math.sin(th) * R * 0.92, y, a[2] + Math.cos(th) * R * 0.92 - R + 0.1]);
        }
        pts.push(on(0.97, v, 0.006));
        pts.push(on(0.86, v, 0.0055));
        g.ribbon(pts, (t, p) => {
          const r = Math.hypot(p.x, p.z + 0.005);
          return r > 1e-4 && t > 0.1 && t < 0.9 ? [p.x / r, 0, (p.z + 0.005) / r] : nrm(0.5, v);
        }, 0.026, 0.0048, { color: g.tone(LEATHER, 0.04), bottomColor: PAL.leatherDark, materialType: MAT_LEATHER, plumMask: 0.25, samples: 40, crown: 0.2 });
        for (const u of [0.07, 0.12]) brassRivet(g, on(u, v, 0.01), nrm(u, v), 0.0058);
        // the buckle on its plate, the strap's end through it with its tongue in a hole, the tail hanging
        g.box(0.03, 0.026, 0.004, 0.0015, { color: g.tone(PAL.leatherDark, 0.03), materialType: MAT_LEATHER, pos: on(0.79, v, 0.0035), rot: [0, Math.atan2(nrm(0.79, v)[0], nrm(0.79, v)[2]), 0], plumMask: 0.2 });
        brassRivet(g, on(0.83, v, 0.006), nrm(0.83, v), 0.0048);
        g.buckle(on(0.74, v, 0.0075), nrm(0.74, v), [-Math.cos(Math.atan2(nrm(0.74, v)[0], nrm(0.74, v)[2])), 0, Math.sin(Math.atan2(nrm(0.74, v)[0], nrm(0.74, v)[2]))], 0.034, { color: FIT.body, topColor: FIT.rub });
        g.ribbon([on(0.86, v, 0.0085), on(0.74, v, 0.0105), on(0.66, v - 0.01, 0.009), on(0.6, v - 0.03, 0.007)], () => nrm(0.7, v), 0.022, 0.0042, { color: g.tone(LEATHER, 0.05), materialType: MAT_LEATHER, plumMask: 0.25, samples: 12, crown: 0.2 });
      }
    },
  },
};
