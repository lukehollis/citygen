// Food: fruit, vegetables, pantry bowls, eggs, grain. See .agents/skills/tiny-glade-wearable-gear/references/item_modelling_guide.md.
//
// Every piece here is a small still life: one vessel or bundle, what it holds, and one thing cut or
// broken open in front of it, because a split fig tells more than ten whole ones.
import * as THREE from "three";
import {
  aimY,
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
  MAT_ORGANIC,
  MAT_SKIN_CLAY,
  MAT_TEXTILE,
  MAT_WOOD_Z,
  orb,
  PAL,
  ringNoise,
  smoothstep,
  toneHex,
  turned,
  vnoise,
  wicker,
  type GearSculptor,
  type ItemSet,
  type V3,
} from "./itemKit";

const TAU = Math.PI * 2;
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** Colours the kit's palettes have no word for: flesh, pith, bloom and leaf, all dulled and related. */
const COL = {
  figNeck: "#84805a",
  figFlesh: "#a54a56",
  figDeep: "#7a2e3c",
  figSeed: "#e0c08c",
  figPith: "#ead9c4",
  figLeaf: "#74855c",
  leafVein: "#b3bd8c",
  aril: "#93303d",
  arilLight: "#c46570",
  arilDeep: "#5c1f2b",
  pith: "#e8d6a6",
  rindBlush: "#b98a58",
  rindDeep: "#7c2c2e",
  appleGreen: "#b4b174",
  appleRed: "#a8483f",
  appleDeep: "#8a3434",
  flesh: "#efe2c0",
  pearRusset: "#9c8250",
  grape: "#4c3348",
  grapeRed: "#5e3644",
  bloom: "#8c8798",
  vineLeaf: "#7c8c5c",
  cane: "#7b5c40",
  oliveGreen: "#7d7e4c",
  oliveBlack: "#47303a",
  oliveLeaf: "#7c8a6a",
  oliveLeafPale: "#a9b294",
  comb: "#dcb866",
  honeyDeep: "#96702f",
  cedar: "#8f5d40",
  cedarDark: "#6d4430",
  cedarLight: "#aa7852",
  date: "#5c3524",
  dateLight: "#8e5c36",
  walnut: "#b59468",
  walnutDark: "#84663f",
  kernel: "#cdb080",
  porridge: "#decda2",
  porridgeDark: "#bfa572",
  oilGreen: "#a39a48",
  broth: "#7c4129",
  brothLight: "#a8703f",
  chickpea: "#d2b271",
  pork: "#a97a64",
  bay: "#5d6c4b",
  leekWhite: "#eee9d8",
  leekPale: "#c3cc9c",
  leekGreen: "#63795a",
  leekDark: "#4e644c",
  onion: "#7b3148",
  onionLight: "#a65c6c",
  onionPaper: "#b98b6c",
  onionFlesh: "#ece2dc",
  cabbageHeart: "#ccd4a4",
  cabbageInner: "#a9ba8a",
  cabbageMid: "#8ea47c",
  cabbageOuter: "#778f70",
  cabbageRib: "#dde2c4",
  eggBrown: "#cda883",
  eggBuff: "#e0cba8",
  straw: "#d6c184",
  strawDark: "#b39a5c",
  rush: "#b3a574",
  rushDark: "#958654",
  shadow: "#2f2622",
} as const;

// --- placing things -----------------------------------------------------------------------------------

const VIEW_COS = Math.cos(0.55);
const VIEW_SIN = Math.sin(0.55);
/**
 * A point on the table given as the picture shows it under the default view (the item turned 0.55 rad):
 * metres to the right of centre and toward the viewer. A still life is composed in the picture.
 */
function scr(right: number, near: number, y = 0): V3 {
  return [right * VIEW_COS - near * VIEW_SIN, y, right * VIEW_SIN + near * VIEW_COS];
}
/** The turn about the vertical that points +Z along a direction of the picture. */
function scrYaw(right: number, near: number): number {
  const p = scr(right, near);
  return Math.atan2(p[0], p[2]);
}

interface Frame {
  pos: V3;
  rot: V3;
  /** a point of the frame, in the item */
  at: (p: V3) => V3;
  /** a direction of the frame, in the item */
  dir: (d: V3) => V3;
  /** a rotation inside the frame (Euler XYZ), as a rotation in the item */
  turn: (r: V3) => V3;
}

/** A local frame set down in the item: every spec takes its `pos` and `rot`; loose points go through `at`. */
function nest(pos: V3, rot: V3): Frame {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2], "XYZ"));
  const v = new THREE.Vector3();
  const q2 = new THREE.Quaternion();
  const e = new THREE.Euler();
  return {
    pos,
    rot,
    at: (p) => {
      v.set(p[0], p[1], p[2]).applyQuaternion(q);
      return [v.x + pos[0], v.y + pos[1], v.z + pos[2]];
    },
    dir: (d) => {
      v.set(d[0], d[1], d[2]).applyQuaternion(q);
      return [v.x, v.y, v.z];
    },
    turn: (r) => {
      q2.setFromEuler(e.set(r[0], r[1], r[2], "XYZ")).premultiply(q);
      e.setFromQuaternion(q2, "XYZ");
      return [e.x, e.y, e.z];
    },
  };
}

/** A frame posed in its own axes first (Euler XYZ), then turned about the vertical: how a thing is laid on a table. */
function pose(pos: V3, yaw: number, own: V3 = [0, 0, 0]): Frame {
  return nest(pos, nest([0, 0, 0], [0, yaw, 0]).turn(own));
}

/** Radius of a profile at height y (straight between its points). */
function radiusAt(profile: readonly (readonly [number, number])[], y: number): number {
  for (let i = 0; i < profile.length - 1; i++) {
    const [r0, y0] = profile[i];
    const [r1, y1] = profile[i + 1];
    if (y0 !== y1 && y >= Math.min(y0, y1) && y <= Math.max(y0, y1)) return lerp(r0, r1, (y - y0) / (y1 - y0));
  }
  return profile[profile.length - 1][0];
}

// --- shared parts -------------------------------------------------------------------------------------

interface FillSpec {
  color: string;
  mat: number;
  segs?: number;
  rings?: number;
  /** metres added to the height at a point: lumps, ripples */
  lump?: (x: number, z: number) => number;
  paint?: (x: number, z: number, rho: number) => THREE.Color;
  crease?: (x: number, z: number, rho: number) => number;
}

/** What a vessel holds, seen from above: a disc from the wall (radius R at height y) rising by `rise` to its middle. */
function fill(g: GearSculptor, R: number, y: number, rise: number, o: FillSpec): void {
  g.patch(
    o.segs ?? 20,
    o.rings ?? 5,
    (u, v, out) => {
      const th = u * TAU;
      const rho = R * (1 - v);
      const x = Math.sin(th) * rho;
      const z = Math.cos(th) * rho;
      out.set(x, y + rise * (1 - Math.pow(rho / R, 2)) + (o.lump ? o.lump(x, z) * smoothstep(0, 0.25, v) : 0), z);
    },
    {
      color: o.color,
      materialType: o.mat,
      closeU: true,
      plumMask: 0.15,
      paint: o.paint ? (_u, _v, p) => o.paint!(p.x, p.z, Math.hypot(p.x, p.z)) : undefined,
      crease: o.crease ? (_u, _v, p) => o.crease!(p.x, p.z, Math.hypot(p.x, p.z)) : undefined,
      bevel: () => 0.14,
    }
  );
}

/** A plaited or twisted border round a basket: one cord whose swelling reads as the turns of the plait. */
function hoop(g: GearSculptor, y: number, R: number, r: number, color: string, turns = 18, mat = MAT_ORGANIC, oval: [number, number] = [1, 1]): void {
  const pts: V3[] = [];
  // the join is at the back
  const a0 = scrYaw(0.2, -1);
  for (let i = 0; i <= 24; i++) {
    const a = a0 + (i / 24) * TAU;
    pts.push([Math.sin(a) * R * oval[0], y, Math.cos(a) * R * oval[1]]);
  }
  g.cord(pts, (t) => r * (1 + 0.22 * Math.sin(t * TAU * turns)), { color, topColor: toneHex(color, 0.07), bottomColor: toneHex(color, -0.08), materialType: mat, segs: Math.max(48, turns * 4), sides: 6, plumMask: 0.25, bevelBoost: 1.6 });
}

interface LobedLeaf {
  /** each lobe: its direction (radians from the midrib), its length (share of the leaf's size) and its half-width (radians) */
  lobes: readonly (readonly [number, number, number])[];
  /** radius of the blade between lobes, share of the size */
  web: number;
  /** saw teeth round the edge: how many, and their depth as a share of the radius */
  teeth?: readonly [number, number];
  color: string;
  vein?: string;
  under?: string;
  /** how far the blade cups upward toward its edge, share of the size */
  cup?: number;
  seed?: number;
  /** the tip raised (+) or dropped (-), radians */
  pitch?: number;
  roll?: number;
  /** the height of a point of the blade given where it falls and its own relief: drapes it over what lies under it */
  drape?: (x: number, z: number, relief: number) => number;
  /** a leaf that stands clear of what it lies on shows its underside too */
  thick?: boolean;
}

// lobes sit on multiples of five degrees, where the mesh has a spoke to carry the vein
const FIG_LOBES: LobedLeaf["lobes"] = [
  [0, 1, 0.32],
  [0.96, 0.84, 0.3],
  [-0.96, 0.84, 0.3],
  [1.92, 0.52, 0.3],
  [-1.92, 0.52, 0.3],
];
const VINE_LOBES: LobedLeaf["lobes"] = [
  [0, 1, 0.5],
  [1.1345, 0.88, 0.48],
  [-1.1345, 0.88, 0.48],
  [2.1817, 0.62, 0.45],
  [-2.1817, 0.62, 0.45],
];

/**
 * A broad lobed leaf (fig, vine) lying with its stalk end at `at` and its middle lobe along `yaw`: a
 * blade with a top and an underside, a vein down every lobe, a little cupped and never quite flat.
 */
function lobedLeaf(g: GearSculptor, at: V3, yaw: number, size: number, o: LobedLeaf): void {
  const e = new THREE.Euler(-(o.pitch ?? 0), yaw, o.roll ?? 0, "YXZ");
  const seed = o.seed ?? 1;
  const C = col(o.color);
  const V = col(o.vein ?? COL.leafVein);
  const E = col(toneHex(o.color, -0.06, 0.015));
  const radius = (phi: number): number => {
    // drawn in to the stalk at the back
    let r = o.web * (1 - 0.7 * Math.pow(Math.abs(phi) / Math.PI, 5));
    for (const [a, len, w] of o.lobes) {
      const d = Math.abs(wrap(phi - a)) / w;
      if (d < 1) r = Math.max(r, lerp(o.web * 0.9, len, Math.pow(Math.cos((d * Math.PI) / 2), 0.9)));
    }
    if (o.teeth) r *= 1 - o.teeth[1] * Math.abs((((((phi + Math.PI) / TAU) * o.teeth[0]) % 1) - 0.5) * 2);
    return r * size;
  };
  const vein = (phi: number, v: number): number => {
    let m = 0;
    for (const [a, len] of o.lobes) m = Math.max(m, Math.exp(-Math.pow(wrap(phi - a) / 0.075, 2)) * (0.55 + 0.45 * len));
    return v < 0.95 ? m : 0;
  };
  g.patch(
    72,
    5,
    (u, v, out) => {
      const phi = (u - 0.5) * TAU;
      const rr = radius(phi) * Math.pow(v, 0.85);
      const relief = (o.cup ?? 0.06) * size * v * v * (1 - 0.7 * vein(phi, 0)) + 0.022 * size * v * Math.sin(phi * 3 + seed);
      out.set(Math.sin(phi) * rr, relief, Math.cos(phi) * rr).applyEuler(e);
      out.x += at[0];
      out.z += at[2];
      out.y = o.drape ? o.drape(out.x, out.z, out.y) : out.y + at[1];
    },
    {
      color: o.color,
      materialType: MAT_HAIR,
      closeU: true,
      flip: true,
      thickness: o.thick ? 0.003 : undefined,
      innerColor: o.thick ? o.under ?? toneHex(o.color, 0.09) : undefined,
      plumMask: 0.12,
      paint: (u, v) => {
        const phi = (u - 0.5) * TAU;
        return C.clone()
          .lerp(E, smoothstep(0.65, 1, v) * 0.55 + 0.3 * ringNoise(phi, 3, v * 4, seed))
          .lerp(V, vein(phi, v) * 0.78);
      },
      crease: (u, v) => -0.3 * vein((u - 0.5) * TAU, v) * smoothstep(0.1, 0.5, v),
      bevel: (_u, v) => 0.12 + 0.5 * smoothstep(0.85, 1, v),
    }
  );
}

/** A short woody or green stalk. */
function stalk(g: GearSculptor, pts: readonly V3[], r0: number, r1: number, color: string, mat = MAT_ORGANIC): void {
  g.cord(pts, (t) => lerp(r0, r1, t), { color, topColor: toneHex(color, 0.06), materialType: mat, segs: Math.max(4, pts.length * 3), sides: 5, plumMask: 0.2 });
}

// --- figs ---------------------------------------------------------------------------------------------

/** A fig's outline: its radius at v (0 the eye .. 1 the stalk), for a fruit about a tenth of a metre long at s = 1. */
function figR(v: number): number {
  const body = 0.042 * Math.sin(Math.PI * Math.pow(clamp(v, 0, 1), 0.7)) * (1 - 0.45 * smoothstep(0.55, 1, v));
  return Math.max(0, body + 0.007 * smoothstep(0.78, 0.9, v) * (1 - smoothstep(0.97, 1, v)));
}
const figY = (v: number): number => lerp(-0.045, 0.058, v);

function fig(g: GearSculptor, pos: V3, rot: V3, s: number, seed: number): void {
  const SKIN = col(g.tone(ITEM_PAL.fig, 0.035));
  const NECK = col(COL.figNeck);
  const BLOOM = col("#7d6478");
  const EYE = col("#8a4a4a");
  const profile: [number, number][] = [];
  for (let i = 0; i <= 12; i++) profile.push([figR(i / 12) * s, figY(i / 12) * s]);
  turned(g, profile, {
    color: ITEM_PAL.fig,
    materialType: MAT_SKIN_CLAY,
    segs: 12,
    rows: 12,
    wobble: 0.03,
    pos,
    rot,
    plumMask: 0.3,
    paint: (v, th) =>
      SKIN.clone()
        // the dusty bloom, the green of the neck running down in streaks, the eye
        .lerp(BLOOM, 0.4 * ringNoise(th, 2, v * 4, seed))
        .lerp(NECK, clamp(smoothstep(0.55, 0.92, v) * 0.9 + 0.3 * Math.pow(Math.abs(Math.sin(th * 4 + seed)), 6) * smoothstep(0.15, 0.6, v), 0, 1))
        .lerp(EYE, smoothstep(0.1, 0, v) * 0.7),
    crease: (v) => -0.35 * smoothstep(0.86, 0.96, v),
  });
}

/** Half a fig, cut down its length. In its frame the cut face looks along +Z and the stalk is +Y. */
function figHalf(g: GearSculptor, f: Frame, s: number, seed: number): void {
  const SKIN = col(ITEM_PAL.fig);
  const NECK = col(COL.figNeck);
  const PITH = col(COL.figPith);
  const FLESH = col(COL.figFlesh);
  const DEEP = col(COL.figDeep);
  const SEED = col(COL.figSeed);
  g.patch(
    8,
    12,
    (u, v, out) => {
      const th = Math.PI / 2 + u * Math.PI;
      out.set(Math.sin(th) * figR(v) * s, figY(v) * s, Math.cos(th) * figR(v) * s);
    },
    { color: ITEM_PAL.fig, materialType: MAT_SKIN_CLAY, pos: f.pos, rot: f.rot, plumMask: 0.3, paint: (_u, v) => SKIN.clone().lerp(NECK, smoothstep(0.55, 0.92, v) * 0.9) }
  );
  g.patch(
    16,
    14,
    (u, v, out) => {
      const r = figR(v) * s;
      out.set(lerp(-r, r, u), figY(v) * s, 0.005 * s * Math.sin(Math.PI * u) * Math.sin(Math.PI * v));
    },
    {
      color: COL.figFlesh,
      materialType: MAT_SKIN_CLAY,
      pos: f.pos,
      rot: f.rot,
      plumMask: 0.15,
      paint: (u, v, p) => {
        // from the edge in: skin, a rind of pale pith, then the red flesh with its seeds and a deep middle
        const d = Math.abs(u * 2 - 1);
        const rim = Math.max(d, 1 - smoothstep(0, 0.16, v), smoothstep(0.46, 0.66, v));
        if (d > 0.93) return SKIN.clone().lerp(NECK, smoothstep(0.55, 0.92, v) * 0.9);
        if (rim > 0.66) return PITH.clone().lerp(FLESH, 0.18 * smoothstep(0.9, 0.66, rim));
        return FLESH.clone()
          .lerp(DEEP, smoothstep(0.4, 0, rim) * 0.75)
          .lerp(SEED, vnoise(p.x * 420, p.y * 420, seed) > 0.6 ? 0.75 : 0);
      },
      crease: (u, v) => (Math.max(Math.abs(u * 2 - 1), 1 - smoothstep(0, 0.16, v), smoothstep(0.46, 0.66, v)) < 0.3 ? -0.3 : 0),
      bevel: () => 0.14,
    }
  );
}

// --- pomegranates -------------------------------------------------------------------------------------

function pomSkin(seed: number): (x: number, y: number, z: number, top: number) => THREE.Color {
  const RED = col(ITEM_PAL.pomegranate);
  const DEEP = col(COL.rindDeep);
  const BLUSH = col(COL.rindBlush);
  const RUSSET = col("#8a5a3c");
  return (x, y, z, top) =>
    RED.clone()
      .lerp(DEEP, vnoise(x * 14 + y * 9, z * 14 - y * 7, seed) * 0.6)
      // sunned to ochre on one cheek, russet where it rubbed the branch
      .lerp(BLUSH, smoothstep(0.52, 0.82, vnoise(x * 9 + 3, z * 9 + y * 6, seed + 5)) * 0.75)
      .lerp(RUSSET, smoothstep(0.74, 0.88, vnoise(x * 60, z * 60 + y * 40, seed + 9)) * 0.55)
      .lerp(DEEP, smoothstep(0.84, 1, top) * 0.55);
}

/** The calyx: a short leathery tube ending in six teeth, dark inside with what is left of the flower. */
function pomCrown(g: GearSculptor, f: Frame, R: number): void {
  const BASE = col("#7a3832");
  const TIP = col("#8c6a4a");
  g.patch(
    12,
    3,
    (u, v, out) => {
      const th = u * TAU;
      const tooth = 0.5 + 0.5 * Math.cos(th * 6);
      const r = lerp(R * 0.2, R * lerp(0.27, 0.4, tooth), v);
      out.set(Math.sin(th) * r, R * 0.93 + v * R * lerp(0.2, 0.5, tooth), Math.cos(th) * r);
    },
    { color: "#7a3832", materialType: MAT_EARTH, closeU: true, thickness: 0.0045, innerColor: "#4a2420", pos: f.pos, rot: f.rot, plumMask: 0.25, paint: (_u, v) => BASE.clone().lerp(TIP, v * 0.8), edgeBevel: 0.7 }
  );
  g.blob(f.at([0, R * 1.02, 0]), [R * 0.15, R * 0.1, R * 0.15], { color: "#3a2420", topColor: "#6a4a30", materialType: MAT_HAIR, segs: 6, plumMask: 0.2 });
}

/** A whole pomegranate: leathery, a little six-sided, crowned. Its crown is its frame's +Y. */
function pomegranate(g: GearSculptor, f: Frame, R: number, seed: number): void {
  const skin = pomSkin(seed);
  orb(g, [0, 0, 0], [R, R * 0.94, R], {
    pos: f.pos,
    rot: f.rot,
    nu: 18,
    nv: 12,
    color: ITEM_PAL.pomegranate,
    materialType: MAT_EARTH,
    plumMask: 0.25,
    bump: (th, ph) => 0.035 * Math.cos(th * 6 + seed) * Math.sin(Math.PI * ph) + 0.03 * (ringNoise(th, 2, ph * 4, seed) - 0.5) + 0.1 * smoothstep(0.86, 1, ph),
    paint: (_th, ph, p) => skin(p.x, p.y, p.z, ph),
    crease: (th, ph) => -0.5 * smoothstep(0.9, 1, ph) + 0.4 * smoothstep(0.8, 0.95, ringNoise(th, 5, ph * 9, seed + 2)),
  });
  pomCrown(g, f, R);
}

/** A pomegranate broken in two: the rind, its pale pith, the membranes, and the seeds packed between them. The break looks along the frame's +Y. */
function pomegranateHalf(g: GearSculptor, f: Frame, R: number, seed: number): void {
  const skin = pomSkin(seed);
  const PITH = col(COL.pith);
  turned(
    g,
    [
      [0, -R * 0.95],
      [R * 0.5, -R * 0.82],
      [R * 0.87, -R * 0.5],
      [R, -R * 0.12],
      [R * 1.0, 0.002],
    ],
    { color: ITEM_PAL.pomegranate, materialType: MAT_EARTH, segs: 20, rows: 12, wobble: 0.03, pos: f.pos, rot: f.rot, plumMask: 0.25, paint: (v, th, y, r) => skin(Math.sin(th) * r, y, Math.cos(th) * r, 0) }
  );
  // the broken edge of the rind: a ring of pith, torn uneven
  turned(
    g,
    [
      [R * 1.0, 0],
      [R * 0.97, 0.006],
      [R * 0.8, 0.006],
      [R * 0.76, -0.004],
    ],
    {
      color: COL.pith,
      materialType: MAT_EARTH,
      segs: 20,
      rows: 6,
      smooth: false,
      wobble: 0.03,
      pos: f.pos,
      rot: f.rot,
      plumMask: 0.15,
      relief: (v, th) => (v > 0.3 ? 0.006 * (ringNoise(th, 5, 0, seed) - 0.5) : 0),
      paint: (v) => PITH.clone().lerp(col(ITEM_PAL.pomegranate), smoothstep(0.2, 0, v) * 0.8),
    }
  );
  fill(g, R * 0.8, 0, 0.012, { color: COL.arilDeep, mat: MAT_GLASS, segs: 14, rings: 3 });
  // the bed is built in the frame: give it the frame's place by hand
  const membranes = 5;
  const m0 = 0.4;
  for (let k = 0; k < membranes; k++) {
    const a = m0 + (k / membranes) * TAU;
    g.patch(
      3,
      1,
      (u, v, out) => {
        const rho = lerp(R * 0.06, R * 0.8, u);
        out.set(Math.sin(a) * rho, 0.002 + v * (0.02 - 0.006 * u), Math.cos(a) * rho);
      },
      { color: g.tone(COL.pith, 0.03), materialType: MAT_EARTH, thickness: 0.0045, pos: f.pos, rot: f.rot, plumMask: 0.15 }
    );
  }
  const sp = R * 0.255;
  for (let j = -4; j <= 4; j++) {
    for (let i = -4; i <= 4; i++) {
      const x = (i + (j & 1) * 0.5) * sp + (g.rnd() - 0.5) * sp * 0.25;
      const z = j * sp * 0.866 + (g.rnd() - 0.5) * sp * 0.25;
      const rho = Math.hypot(x, z);
      if (rho > R * 0.74) continue;
      const sector = ((((Math.atan2(x, z) - m0) / TAU) * membranes) % 1 + 1) % 1;
      if (rho > R * 0.14 && Math.min(sector, 1 - sector) * (TAU / membranes) * rho < sp * 0.3) continue;
      const tone = g.tone(COL.aril, 0.05);
      g.blob(f.at([x, 0.012 + 0.014 * (1 - Math.pow(rho / (R * 0.8), 2)) + g.rnd() * 0.004, z]), [sp * 0.56, sp * 0.52, sp * 0.56], { color: tone, topColor: COL.arilLight, bottomColor: COL.arilDeep, materialType: MAT_GLASS, segs: 7, plumMask: 0.3 });
    }
  }
}

// --- apples and pears ---------------------------------------------------------------------------------

const appleBump = (ph: number): number => -0.3 * Math.exp(-Math.pow((1 - ph) / 0.13, 2)) - 0.2 * Math.exp(-Math.pow(ph / 0.1, 2));

function appleSkin(seed: number, blushAt: number): (th: number, ph: number) => THREE.Color {
  const GREEN = col(g0(COL.appleGreen, seed));
  const RED = col(COL.appleRed);
  const DEEP = col(COL.appleDeep);
  const PALE = col("#d9cf9c");
  return (th, ph) => {
    // blushed on the sunned cheek, the red breaking into streaks toward the green side
    const sun = smoothstep(-0.5, 0.7, Math.cos(th - blushAt)) * (0.55 + 0.45 * smoothstep(0.05, 0.6, ph));
    const streak = 0.45 + 0.55 * Math.pow(Math.abs(Math.sin(th * 7 + seed + ph * 0.8)), 1.5);
    return GREEN.clone()
      .lerp(RED, clamp(sun * streak * 1.25, 0, 0.95))
      .lerp(DEEP, sun * smoothstep(0.6, 1, ringNoise(th, 3, ph * 3, seed)) * 0.6)
      .lerp(PALE, smoothstep(0.82, 0.9, ringNoise(th, 9, ph * 14, seed + 4)) * 0.6);
  };
}
/** a tone of `hex` fixed by a seed, for builders that must not draw on the sculptor's random stream */
function g0(hex: string, seed: number): string {
  return toneHex(hex, (vnoise(seed * 3.1, 1.7, 5) - 0.5) * 0.07, (vnoise(seed * 1.3, 4.1, 9) - 0.5) * 0.02);
}

/** An apple; its stalk is its frame's +Y. */
function apple(g: GearSculptor, f: Frame, R: number, seed: number, leafy = false): void {
  const skin = appleSkin(seed, seed * 2.3);
  orb(g, [0, 0, 0], [R, R * 0.9, R], {
    pos: f.pos,
    rot: f.rot,
    nu: 14,
    nv: 10,
    color: COL.appleGreen,
    materialType: MAT_SKIN_CLAY,
    plumMask: 0.25,
    bump: (th, ph) => appleBump(ph) + 0.03 * Math.sin(th * 5 + seed) * smoothstep(0.5, 0.1, ph),
    paint: (th, ph) => skin(th, ph),
    crease: (_th, ph) => -0.6 * smoothstep(0.88, 1, ph) - 0.4 * smoothstep(0.08, 0, ph),
  });
  const top = R * 0.9 * 0.72;
  stalk(g, [f.at([0, top - 0.004, 0]), f.at([0.004, top + R * 0.3, 0.002]), f.at([0.014, top + R * 0.52, 0.004])], 0.0035, 0.0045, PAL.walnut);
  if (leafy) leaf(g, f.at([0.006, top + R * 0.3, 0.002]), f.dir([0.9, 0.35, 0.3]), f.dir([-0.2, 1, 0]), R * 1.25, R * 0.62, COL.figLeaf, { tip: toneHex(COL.figLeaf, 0.08), curl: 0.2 });
}

/** A pear; its stalk is its frame's +Y. */
function pear(g: GearSculptor, f: Frame, s: number, seed: number): void {
  const BASE = col(g0(ITEM_PAL.pear, seed));
  const RUSSET = col(COL.pearRusset);
  const SUN = col("#c9a868");
  turned(
    g,
    (
      [
        [0, -0.058],
        [0.026, -0.055],
        [0.045, -0.034],
        [0.048, -0.008],
        [0.038, 0.022],
        [0.026, 0.046],
        [0.02, 0.064],
        [0.013, 0.075],
        [0, 0.078],
      ] as const
    ).map(([r, y]) => [r * s, y * s] as const),
    {
      color: ITEM_PAL.pear,
      materialType: MAT_SKIN_CLAY,
      segs: 14,
      rows: 14,
      wobble: 0.035,
      pos: f.pos,
      rot: f.rot,
      plumMask: 0.25,
      paint: (v, th) =>
        BASE.clone()
          .lerp(SUN, smoothstep(-0.2, 0.8, Math.cos(th - seed)) * 0.5)
          // russet round the eye and the stalk, and in freckles
          .lerp(RUSSET, clamp(smoothstep(0.2, 0, v) * 0.8 + smoothstep(0.82, 1, v) * 0.7 + smoothstep(0.7, 0.85, ringNoise(th, 8, v * 12, seed)) * 0.6, 0, 1)),
      crease: (v) => -0.4 * smoothstep(0.06, 0, v),
    }
  );
  stalk(g, [f.at([0, 0.074 * s, 0]), f.at([0.004 * s, 0.095 * s, 0]), f.at([0.014 * s, 0.112 * s, 0.004 * s])], 0.0035, 0.005, PAL.walnut);
}

/** Half an apple, cut through the core. In its frame the cut face looks along +Z and the stalk is +Y. */
function appleHalf(g: GearSculptor, f: Frame, R: number, seed: number): void {
  const skin = appleSkin(seed, Math.PI);
  const FLESH = col(COL.flesh);
  const CORE = col("#c4b683");
  const k = (ph: number): number => 1 + appleBump(ph);
  g.patch(
    8,
    12,
    (u, v, out) => {
      const th = Math.PI / 2 + u * Math.PI;
      const rr = Math.sin(v * Math.PI) * k(v);
      out.set(Math.sin(th) * R * rr, -Math.cos(v * Math.PI) * R * 0.9 * k(v), Math.cos(th) * R * rr);
    },
    { color: COL.appleRed, materialType: MAT_SKIN_CLAY, pos: f.pos, rot: f.rot, plumMask: 0.25, paint: (u, v) => skin(Math.PI / 2 + u * Math.PI, v) }
  );
  g.patch(
    16,
    14,
    (u, v, out) => {
      const half = Math.sin(v * Math.PI) * k(v) * R;
      out.set(lerp(-half, half, u), -Math.cos(v * Math.PI) * R * 0.9 * k(v), 0.004 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v));
    },
    {
      color: COL.flesh,
      materialType: MAT_SKIN_CLAY,
      pos: f.pos,
      rot: f.rot,
      plumMask: 0.12,
      paint: (u, v, p) => {
        const d = Math.abs(u * 2 - 1);
        if (d > 0.93) return col(COL.appleRed);
        // the core: a line round the seed chambers, the flesh greener toward the skin
        const core = Math.hypot(p.x / (R * 0.36), (p.y + R * 0.04) / (R * 0.5));
        return FLESH.clone()
          .lerp(col(COL.appleGreen), smoothstep(0.7, 0.93, d) * 0.35)
          .lerp(CORE, Math.exp(-Math.pow((core - 1) / 0.22, 2)) * 0.8 + (core < 0.8 ? 0.25 : 0));
      },
      bevel: () => 0.14,
    }
  );
  for (const sx of [-1, 1] as const) {
    g.blob(f.at([sx * R * 0.15, -R * 0.06, 0.004]), [R * 0.07, R * 0.13, R * 0.05], { color: PAL.walnut, topColor: PAL.oak, materialType: MAT_ORGANIC, segs: 6, rot: f.turn([0, 0, sx * 0.35]), plumMask: 0.2 });
  }
  stalk(g, [f.at([0, R * 0.62, -0.004]), f.at([0.004, R * 0.98, -0.006]), f.at([0.014, R * 1.14, -0.004])], 0.0035, 0.0045, PAL.walnut);
}

// --- grain --------------------------------------------------------------------------------------------

/** An ear of bearded emmer from `base` along `dir`: two ranks of grains and their long awns. */
function wheatEar(g: GearSculptor, base: V3, dir: V3, len: number, awns: number): void {
  const d = new THREE.Vector3(dir[0], dir[1], dir[2]).normalize();
  // the ear is flat: its broad face shows its two ranks
  const a = new THREE.Vector3(d.z, 0, -d.x);
  if (a.lengthSq() < 1e-6) a.set(1, 0, 0);
  a.normalize();
  const b = new THREE.Vector3().crossVectors(d, a).normalize();
  const GOLD = col(g.tone(ITEM_PAL.wheat, 0.05));
  const DARK = col(ITEM_PAL.wheatDark);
  const grains = 6;
  const r0 = len * 0.1;
  g.patch(
    6,
    grains * 2,
    (u, v, out) => {
      const th = u * TAU;
      const swell = 0.6 + 0.4 * Math.abs(Math.sin(v * Math.PI * grains));
      const r = r0 * Math.pow(Math.sin(Math.PI * clamp(v * 0.9 + 0.07, 0, 1)), 0.6) * swell;
      const ca = Math.cos(th) * 1.3 * r;
      const sb = Math.sin(th) * 0.75 * r;
      out.set(base[0] + d.x * len * v + a.x * ca + b.x * sb, base[1] + d.y * len * v + a.y * ca + b.y * sb, base[2] + d.z * len * v + a.z * ca + b.z * sb);
    },
    {
      color: ITEM_PAL.wheat,
      materialType: MAT_HAIR,
      closeU: true,
      plumMask: 0.12,
      paint: (_u, v) => GOLD.clone().lerp(DARK, 0.6 * (1 - Math.abs(Math.sin(v * Math.PI * grains)))),
      crease: (_u, v) => -0.4 * (1 - Math.abs(Math.sin(v * Math.PI * grains))),
      bevel: (_u, v) => 0.15 + 0.5 * Math.abs(Math.sin(v * Math.PI * grains)),
    }
  );
  for (let k = 0; k < awns; k++) {
    const t = 0.25 + (k / Math.max(1, awns - 1)) * 0.6;
    const sgn = k % 2 ? 1 : -1;
    const spread = sgn * (0.16 + 0.1 * g.rnd());
    const reach = len * (0.75 + 0.5 * g.rnd());
    const s: V3 = [base[0] + d.x * len * t + a.x * r0 * sgn, base[1] + d.y * len * t + a.y * r0 * sgn, base[2] + d.z * len * t + a.z * r0 * sgn];
    const e: V3 = [s[0] + (d.x + a.x * spread) * reach, s[1] + (d.y + a.y * spread) * reach, s[2] + (d.z + a.z * spread) * reach];
    g.rod(s, e, 0.0022, 0.0008, { color: g.tone(COL.straw, 0.05), materialType: MAT_HAIR, plumMask: 0.1, sides: 3 });
  }
}

// --- comb ---------------------------------------------------------------------------------------------

/** A honeycomb's cells: 0 on the wax wall between two of them .. 1 in a cell's middle; `id` tells the cells apart. */
function hexCell(x: number, z: number, s: number): { edge: number; id: number } {
  let d1 = 1e9;
  let d2 = 1e9;
  let id = 0;
  const j0 = Math.round(z / (s * 0.866));
  for (let j = j0 - 1; j <= j0 + 1; j++) {
    const off = (j & 1) * 0.5;
    const i0 = Math.round(x / s - off);
    for (let i = i0 - 1; i <= i0 + 1; i++) {
      const d = Math.hypot(x - (i + off) * s, z - j * s * 0.866);
      if (d < d1) {
        d2 = d1;
        d1 = d;
        id = i * 31 + j * 17;
      } else if (d < d2) d2 = d;
    }
  }
  return { edge: clamp((d2 - d1) / (s * 0.5), 0, 1), id };
}

// --- roots and greens ---------------------------------------------------------------------------------

/** A red onion: papery, streaked from root to neck, its dry top twisted. Its neck is its frame's +Y. */
function onion(g: GearSculptor, f: Frame, R: number, seed: number): void {
  const SKIN = col(g.tone(COL.onion, 0.03));
  const LIGHT = col(COL.onionLight);
  const PAPER = col(COL.onionPaper);
  orb(g, [0, 0, 0], [R, R * 0.86, R], {
    pos: f.pos,
    rot: f.rot,
    nu: 18,
    nv: 12,
    color: COL.onion,
    materialType: MAT_SKIN_CLAY,
    plumMask: 0.3,
    bump: (th, ph) => 0.42 * Math.pow(smoothstep(0.72, 1, ph), 1.6) + 0.02 * Math.sin(th * 9 + seed) * Math.sin(Math.PI * ph) - 0.06 * smoothstep(0.12, 0, ph),
    paint: (th, ph) =>
      SKIN.clone()
        // the skin's veins run pole to pole; it dries to paper toward the neck
        .lerp(LIGHT, Math.pow(Math.abs(Math.sin(th * 9 + seed + 0.6 * Math.sin(ph * 6))), 5) * 0.55 * Math.sin(Math.PI * ph) + 0.3 * smoothstep(0.55, 0.9, ringNoise(th, 2, ph * 3, seed)))
        .lerp(PAPER, smoothstep(0.74, 0.95, ph) * 0.9 + smoothstep(0.06, 0, ph) * 0.8),
    crease: (_th, ph) => -0.4 * smoothstep(0.8, 0.9, ph) * (1 - smoothstep(0.92, 1, ph)),
  });
  // the dry top, and the beard of roots
  const top = R * 0.86 * 1.38;
  for (let k = 0; k < 3; k++) {
    const a = seed + k * 2.1;
    leaf(g, f.at([0, top - 0.012, 0]), f.dir([Math.sin(a) * 0.45, 1, Math.cos(a) * 0.45]), f.dir([Math.cos(a), 0.2, -Math.sin(a)]), R * (0.75 + 0.2 * k), R * 0.2, g.tone(COL.onionPaper, 0.05), { tip: "#d9c29a", curl: 0.35 });
  }
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * TAU + seed;
    g.rod(f.at([Math.sin(a) * R * 0.08, -R * 0.82, Math.cos(a) * R * 0.08]), f.at([Math.sin(a) * R * 0.3, -R * 1.02, Math.cos(a) * R * 0.3]), 0.0028, 0.0012, { color: g.tone("#cdb892", 0.05), materialType: MAT_HAIR, plumMask: 0.1, sides: 3 });
  }
}

/** Half an onion, cut across: its rings. The cut looks along the frame's +Y. */
function onionHalf(g: GearSculptor, f: Frame, R: number): void {
  const SKIN = col(COL.onion);
  const LIGHT = col(COL.onionLight);
  const WHITE = col(COL.onionFlesh);
  const LINE = col("#9a5873");
  turned(
    g,
    [
      [0, -R * 0.84],
      [R * 0.5, -R * 0.74],
      [R * 0.88, -R * 0.42],
      [R, -R * 0.1],
      [R, 0.002],
    ],
    { color: COL.onion, materialType: MAT_SKIN_CLAY, segs: 18, rows: 10, wobble: 0.02, pos: f.pos, rot: f.rot, plumMask: 0.3, paint: (v, th) => SKIN.clone().lerp(LIGHT, Math.pow(Math.abs(Math.sin(th * 9)), 5) * 0.55 * v) }
  );
  const rings = 6;
  turned(
    g,
    [
      [R, 0],
      [R * 0.5, 0.005],
      [0, 0.007],
    ],
    {
      color: COL.onionFlesh,
      materialType: MAT_SKIN_CLAY,
      segs: 18,
      rows: rings * 3,
      smooth: false,
      wobble: 0.02,
      pos: f.pos,
      rot: f.rot,
      plumMask: 0.12,
      // each ring swells a little proud of the skin between it and the next
      paint: (v) => {
        if (v < 0.05) return SKIN.clone();
        const fr = (v * rings) % 1;
        return WHITE.clone()
          .lerp(LINE, fr < 0.34 ? 0.78 : 0)
          .lerp(col("#c9c68c"), smoothstep(0.86, 1, v) * 0.7);
      },
      crease: (v) => ((v * rings) % 1 < 0.34 ? -0.3 : 0),
    }
  );
}

/** A leek: white shank and its beard of roots, the flat leaves fanning in one plane. It lies along `d` from `root`. */
function leek(g: GearSculptor, root: V3, d: THREE.Vector3, lift: number, seed: number): void {
  const side = new THREE.Vector3(d.z, 0, -d.x).normalize();
  const WHITE = col(COL.leekWhite);
  const PALE = col(COL.leekPale);
  const GREEN = col(COL.leekGreen);
  const DARK = col(COL.leekDark);
  const shank = 0.25;
  turned(
    g,
    [
      [0, -0.006],
      [0.018, 0],
      [0.0225, 0.02],
      [0.02, 0.08],
      [0.0205, 0.17],
      [0.024, 0.225],
      [0.027, shank],
      [0.02, shank + 0.012],
    ],
    {
      color: COL.leekWhite,
      materialType: MAT_SKIN_CLAY,
      segs: 12,
      rows: 20,
      wobble: 0.03,
      pos: root,
      rot: aimY([d.x, d.y, d.z]),
      plumMask: 0.2,
      paint: (v, th, y) =>
        WHITE.clone()
          .lerp(PALE, smoothstep(0.1, 0.19, y))
          .lerp(GREEN, smoothstep(0.17, 0.25, y))
          // the sheaths lap one over another: fine lines down the shank
          .multiplyScalar(1 - 0.1 * Math.pow(Math.abs(Math.sin(th * 5 + seed)), 6)),
      crease: (v) => -0.3 * smoothstep(0.1, 0, v),
    }
  );
  // roots
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * TAU + seed;
    const o = 0.012;
    const s: V3 = [root[0] + side.x * Math.sin(a) * o, root[1] + Math.cos(a) * o, root[2] + side.z * Math.sin(a) * o];
    const reach = 0.03 + 0.02 * g.rnd();
    g.rod(s, [s[0] - d.x * reach + side.x * Math.sin(a) * 0.016, Math.max(0.003, s[1] - d.y * reach + Math.cos(a) * 0.012), s[2] - d.z * reach + side.z * Math.sin(a) * 0.016], 0.0026, 0.001, { color: g.tone("#cdb892", 0.05), materialType: MAT_HAIR, plumMask: 0.1, sides: 3 });
  }
  // leaves: a flat fan, the outer ones shorter and bent, the market's knife through the tops of the long ones
  const top: V3 = [root[0] + d.x * (shank - 0.02), root[1] + d.y * (shank - 0.02), root[2] + d.z * (shank - 0.02)];
  for (let k = -2; k <= 2; k++) {
    const beta = k * 0.2 + (g.rnd() - 0.5) * 0.06;
    const len = (0.26 - Math.abs(k) * 0.035) * (0.9 + 0.2 * g.rnd());
    const dir = new THREE.Vector3().copy(d).multiplyScalar(Math.cos(beta)).addScaledVector(side, Math.sin(beta));
    const across = new THREE.Vector3(dir.z, 0, -dir.x).normalize();
    const arch = lift + 0.02 + 0.03 * g.rnd() + Math.abs(k) * 0.012;
    const cut = Math.abs(k) < 2;
    const tone = col(g.tone(k === 0 ? COL.leekGreen : COL.leekDark, 0.03));
    g.blade({
      color: COL.leekGreen,
      materialType: MAT_HAIR,
      segs: 9,
      section: "diamond",
      frame: (t) => ({
        c: [top[0] + dir.x * len * t + across.x * k * 0.006, Math.max(0.006, top[1] + d.y * len * t + arch * Math.sin(Math.PI * Math.min(1, t * 1.15)) * (1 - 0.5 * t)), top[2] + dir.z * len * t + across.z * k * 0.006],
        w: [across.x, 0.25 * Math.sign(k || 1) * t, across.z],
        th: [0, 1, 0],
      }),
      halfWidth: (t) => (cut ? lerp(0.014, 0.019, smoothstep(0, 0.4, t)) * (1 - 0.15 * t) : 0.016 * Math.pow(Math.max(0, 1 - t * t), 0.6) + 0.001),
      halfThick: (t) => lerp(0.006, 0.002, t),
      plumMask: 0.15,
      edgeBevel: 0.25,
      paint: (t, w) =>
        PALE.clone()
          .lerp(tone, smoothstep(0, 0.22, t))
          .lerp(DARK, 0.3 * Math.abs(w))
          .lerp(col("#a9a771"), smoothstep(0.86, 1, t) * 0.6),
    });
  }
}

interface CabbageLeaf {
  /** where round the head the leaf grows */
  a: number;
  /** from where to where up the head it reaches, radians from the stalk */
  psi0: number;
  psi1: number;
  /** half its width, metres */
  width: number;
  /** the radius it hugs */
  R: number;
  /** how far its top stands off the head, metres */
  flare: number;
  ruffle: number;
  color: string;
  seed: number;
  /** leaves that stand off the head show their inner face too */
  thick: boolean;
}

/** One cabbage leaf, cupped round a head at `centre`: a broad ruffled blade with a thick pale rib and side veins. */
function cabbageLeaf(g: GearSculptor, centre: V3, tilt: THREE.Euler, o: CabbageLeaf): void {
  const C = col(o.color);
  const RIB = col(COL.cabbageRib);
  const EDGE = col(toneHex(o.color, 0.07, -0.01));
  const DEEP = col(toneHex(o.color, -0.08, 0.01));
  const tmp = new THREE.Vector3();
  const at = (s: number, t: number, off: number, out: THREE.Vector3): THREE.Vector3 => {
    const psi = lerp(o.psi0, o.psi1, t);
    const wp = Math.pow(Math.sin(Math.PI * clamp(t * 0.86 + 0.1, 0, 1)), 0.55);
    const rr = o.R + o.flare * t * t * (1 + 0.5 * s * s) + o.ruffle * Math.sin(s * 8 + o.seed + t * 5) * Math.abs(s) * smoothstep(0.25, 1, t) + off;
    const az = o.a + (s * o.width * wp) / (o.R * Math.max(0.34, Math.sin(psi)));
    out.set(Math.sin(psi) * Math.sin(az) * rr, -Math.cos(psi) * rr * 0.92, Math.sin(psi) * Math.cos(az) * rr).applyEuler(tilt);
    out.set(out.x + centre[0], Math.max(0.005 + off, out.y + centre[1]), out.z + centre[2]);
    return out;
  };
  g.patch(12, 12, (u, v, out) => void at(u * 2 - 1, v, 0, out), {
    color: o.color,
    materialType: MAT_HAIR,
    thickness: o.thick ? 0.004 : undefined,
    innerColor: o.thick ? toneHex(o.color, 0.06) : undefined,
    plumMask: 0.15,
    paint: (u, v) => {
      const s = Math.abs(u * 2 - 1);
      // side veins leave the rib and climb toward the edge
      const f = v * 5 - s * 2.2;
      const side = Math.pow(Math.abs(Math.cos(Math.PI * f)), 10) * smoothstep(0.08, 0.3, s) * (1 - smoothstep(0.75, 1, s));
      return C.clone()
        .lerp(DEEP, 0.5 * vnoise(u * 5 + o.seed, v * 5, 3) + 0.35 * smoothstep(0.3, 0, v))
        .lerp(RIB, clamp(smoothstep(0.2, 0.04, s) * (1 - 0.5 * v) + side * 0.55, 0, 0.9))
        .lerp(EDGE, smoothstep(0.8, 1, Math.max(s, v)) * 0.7);
    },
    crease: (u, v) => -0.45 * smoothstep(0.25, 0, v) + 0.35 * smoothstep(0.88, 1, Math.max(Math.abs(u * 2 - 1), v)),
    edgeBevel: 0.6,
    edgeWidth: 0.1,
  });
  const rib: V3[] = [];
  for (const t of [0.02, 0.2, 0.4, 0.6, 0.8, 0.94]) {
    at(0, t, 0.004, tmp);
    rib.push([tmp.x, tmp.y, tmp.z]);
  }
  g.cord(rib, (t) => lerp(0.011, 0.003, t), { color: g.tone(COL.cabbageRib, 0.03), materialType: MAT_HAIR, segs: 10, sides: 5, plumMask: 0.12 });
}

export const PRODUCE: ItemSet = {
  // Brined olives, green and black, heaped in a red-gloss bowl with a sprig of the tree laid across them.
  pressed_olives: {
    view: { pitch: 0.5 },
    build: (g) => {
      const GLOSS = col(ITEM_PAL.samian);
      const DEEP = col(ITEM_PAL.samianDark);
      const BODY = col(ITEM_PAL.terracottaLight);
      turned(
        g,
        [
          [0.066, 0],
          [0.078, 0],
          [0.078, 0.016],
          [0.066, 0.022],
          [0.104, 0.036],
          [0.162, 0.08],
          [0.192, 0.126],
          [0.198, 0.15],
          [0.208, 0.156],
          [0.206, 0.166],
        ],
        {
          color: ITEM_PAL.samian,
          materialType: MAT_EARTH,
          segs: 48,
          rows: 28,
          wobble: 0.005,
          thickness: 0.009,
          innerColor: ITEM_PAL.samianDark,
          plumMask: 0.2,
          // two turned grooves on the wall and a band of rouletting between them
          relief: (v) => -0.0025 * (Math.exp(-Math.pow((v - 0.6) / 0.012, 2)) + Math.exp(-Math.pow((v - 0.8) / 0.012, 2))),
          paint: (v, th, y) => {
            const c = GLOSS.clone().lerp(DEEP, ringNoise(th, 2, y * 14, 4) * 0.45);
            if (v > 0.63 && v < 0.77 && ((th / TAU) * 24 + 100) % 1 < 0.5) c.lerp(DEEP, 0.7);
            // the gloss is rubbed through to the body on the foot ring and the lip
            return c.lerp(BODY, v < 0.09 || v > 0.96 ? 0.45 : 0);
          },
          crease: (v) => (v < 0.09 || v > 0.95 ? 0.5 : 0) - 0.5 * (Math.exp(-Math.pow((v - 0.6) / 0.015, 2)) + Math.exp(-Math.pow((v - 0.8) / 0.015, 2))),
        }
      );
      // the brine they stand in
      fill(g, 0.186, 0.132, 0.03, { color: "#332d22", mat: MAT_GLASS });
      const olive = (p: V3, green: boolean): void => {
        const base = green ? g.tone(COL.oliveGreen, 0.05) : g.tone(COL.oliveBlack, 0.04);
        g.blob(p, [0.03 + g.rnd() * 0.004, 0.0215, 0.0215], {
          color: base,
          topColor: toneHex(base, green ? 0.15 : 0.2),
          bottomColor: toneHex(base, -0.08),
          materialType: MAT_GLASS,
          segs: 10,
          rot: [g.rnd() * 0.6 - 0.3, g.rnd() * TAU, g.rnd() * 0.8 - 0.4],
          plumMask: 0.3,
        });
      };
      const rings: [number, number, number][] = [
        [0, 1, 0.212],
        [0.05, 6, 0.203],
        [0.102, 11, 0.184],
        [0.152, 16, 0.158],
      ];
      for (const [rho, n, y] of rings) {
        for (let k = 0; k < n; k++) {
          const a = (k / n) * TAU + rho * 20 + (g.rnd() - 0.5) * 0.2;
          olive([Math.sin(a) * rho, y + (g.rnd() - 0.5) * 0.008, Math.cos(a) * rho], g.rnd() < 0.56);
        }
      }
      // the sprig: narrow leaves, grey beneath, and two olives still on it, reaching out over the rim
      const twig: V3[] = [scr(0.02, 0.06, 0.222), scr(0.12, 0.03, 0.236), scr(0.22, -0.01, 0.226), scr(0.3, -0.03, 0.2)];
      stalk(g, twig, 0.0055, 0.003, "#7a6a4c");
      const tw = new THREE.CatmullRomCurve3(twig.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
      const P = new THREE.Vector3();
      const Tn = new THREE.Vector3();
      for (let k = 0; k < 8; k++) {
        const t = 0.12 + (k / 7) * 0.86;
        tw.getPoint(t, P);
        tw.getTangent(t, Tn);
        const sgn = k % 2 ? 1 : -1;
        const out = new THREE.Vector3(Tn.z, 0, -Tn.x).multiplyScalar(sgn);
        leaf(g, [P.x, P.y, P.z], [Tn.x * 0.75 + out.x, 0.28 + 0.2 * g.rnd(), Tn.z * 0.75 + out.z], [0, 1, 0.1 * sgn], 0.085 - k * 0.003, 0.021, g.tone(COL.oliveLeaf, 0.04), { tip: COL.oliveLeafPale, curl: -0.12 });
      }
      tw.getPoint(0.55, P);
      olive([P.x + 0.012, P.y - 0.022, P.z + 0.02], true);
      olive([P.x - 0.02, P.y - 0.02, P.z - 0.018], false);
      // two that rolled off, and a leaf
      const a = scr(-0.2, 0.2, 0.0215);
      const b = scr(-0.13, 0.25, 0.0215);
      olive(a, false);
      olive(b, true);
      leaf(g, scr(-0.26, 0.17, 0.006), [Math.sin(scrYaw(1, 0.5)), 0.05, Math.cos(scrYaw(1, 0.5))], [0, 1, 0], 0.09, 0.022, COL.oliveLeaf, { tip: COL.oliveLeafPale, curl: 0.08 });
    },
  },

  // A wicker punnet lined with the tree's own leaves and heaped with purple figs; one split open in front.
  fresh_figs: (g) => {
    const RIM_Y = 0.1;
    const RIM_R = 0.186;
    const w = wicker(26, 8, 0.0055, [COL.straw, ITEM_PAL.wheatDark, PAL.hemp, PAL.hempDark]);
    turned(
      g,
      [
        [0.14, 0.004],
        [0.158, 0.012],
        [0.174, 0.05],
        [0.183, 0.09],
        [0.185, RIM_Y - 0.002],
      ],
      { color: PAL.hemp, materialType: MAT_ORGANIC, segs: 52, rows: 16, wobble: 0.012, plumMask: 0.25, relief: w.relief, paint: w.paint }
    );
    hoop(g, RIM_Y, RIM_R, 0.0095, g.tone(PAL.hemp, 0.03), 20);
    hoop(g, 0.009, 0.148, 0.008, PAL.hempDark, 12);
    fill(g, 0.178, 0.086, 0.03, { color: "#3a2a30", mat: MAT_SKIN_CLAY });
    // leaves laid over the rim, their tips hanging down the wicker
    const drape = (x: number, z: number, relief: number): number => {
      const over = Math.hypot(x, z) - (RIM_R + 0.014);
      return over < 0 ? RIM_Y + 0.011 + relief * 0.5 : Math.max(0.005 + relief * 0.3, RIM_Y + 0.011 - over * 1.7 + relief * 0.4);
    };
    for (const [yaw, size, seed] of [
      [scrYaw(-0.75, 0.7), 0.15, 2],
      [scrYaw(1, 0.25), 0.14, 5],
      [scrYaw(0.1, -1), 0.13, 8],
    ] as const) {
      lobedLeaf(g, [Math.sin(yaw) * 0.12, 0, Math.cos(yaw) * 0.12], yaw, size, { lobes: FIG_LOBES, web: 0.36, color: g.tone(COL.figLeaf, 0.03), cup: 0.02, seed, drape });
    }
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + 0.4;
      const rho = 0.1;
      fig(g, [Math.sin(a) * rho, 0.13, Math.cos(a) * rho], aimY([Math.sin(a + 0.5), 0.3 + g.rnd() * 0.4, Math.cos(a + 0.5)]), 1.12, k + 1);
    }
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU + 1.3;
      fig(g, [Math.sin(a) * 0.04, 0.186, Math.cos(a) * 0.04], aimY([Math.sin(a) * 0.6, 1, Math.cos(a) * 0.6]), 1.12, k + 11);
    }
    // in front, on a leaf: one fig split, its halves fallen open
    lobedLeaf(g, scr(0.01, 0.2, 0.004), scrYaw(0.1, 1), 0.13, { lobes: FIG_LOBES, web: 0.36, color: COL.figLeaf, cup: 0.05, seed: 11 });
    figHalf(g, pose(scr(-0.065, 0.285, 0.05), -0.55, [-Math.PI / 2 + 0.45, 0, 1.2]), 1.2, 3);
    figHalf(g, pose(scr(0.075, 0.275, 0.05), -0.35, [-Math.PI / 2 + 0.3, 0, -1.9]), 1.2, 7);
  },

  // Three pomegranates on a linen cloth: one standing on its crown's shadow, one rolled on its side, one
  // broken open to the seeds.
  pomegranates: (g) => {
    // the cloth: rumpled, two woad stripes woven near its ends
    const LINEN = col(PAL.linen);
    const SHADE = col(PAL.linenShade);
    const WOAD = col("#5b7186");
    const STAIN = col("#b98792");
    const spill = scr(0.02, 0.2);
    g.patch(
      22,
      16,
      (u, v, out) => {
        const x = lerp(-0.26, 0.26, u) + 0.012 * Math.sin(v * 7);
        const z = lerp(-0.2, 0.2, v) + 0.01 * Math.sin(u * 9 + 1);
        const fold = 0.012 * Math.exp(-Math.pow((x * 0.8 - z - 0.05) / 0.03, 2)) + 0.01 * Math.exp(-Math.pow((x * 0.5 + z + 0.12) / 0.025, 2));
        const corner = 0.045 * smoothstep(0.78, 1, u) * smoothstep(0.72, 1, v);
        out.set(x, 0.007 + 0.007 * vnoise(x * 16, z * 16, 3) + fold + corner, z);
      },
      {
        color: PAL.linen,
        materialType: MAT_TEXTILE,
        flip: true,
        thickness: 0.004,
        innerColor: PAL.linenShade,
        rot: [0, 0.3, 0],
        plumMask: 0.15,
        paint: (u, v, p) => {
          const c = LINEN.clone().lerp(SHADE, vnoise(p.x * 12, p.z * 12, 5) * 0.5);
          const e = Math.min(u, 1 - u);
          if ((e > 0.07 && e < 0.11) || (e > 0.125 && e < 0.14)) c.lerp(WOAD, 0.8);
          return c;
        },
        edgeBevel: 0.5,
      }
    );
    const A = pose(scr(-0.1, -0.08, 0.094), 0.4, [0.1, 0, -0.08]);
    pomegranate(g, A, 0.088, 2);
    const bDir = scr(1, 0.3, 0.42);
    const B = nest(scr(0.115, -0.03, 0.092), aimY(bDir));
    pomegranate(g, B, 0.082, 6);
    // the twig it was cut with, two leaves on it
    const tb = B.at([0, -0.08, 0]);
    const t1: V3 = [tb[0] - bDir[0] * 0.05, tb[1] - 0.012, tb[2] - bDir[2] * 0.05];
    const t2: V3 = [tb[0] - bDir[0] * 0.1 - 0.02, 0.03, tb[2] - bDir[2] * 0.1];
    stalk(g, [B.at([0, -0.07, 0]), t1, t2], 0.006, 0.004, COL.cane);
    leaf(g, t1, [-bDir[0] - 0.4, 0.3, -bDir[2] + 0.5], [0, 1, 0], 0.085, 0.026, "#6f8058", { tip: "#8c9a6c", curl: -0.1 });
    leaf(g, t2, [-bDir[0] + 0.5, 0.25, -bDir[2] - 0.6], [0, 1, 0], 0.075, 0.024, "#788a5e", { tip: "#8c9a6c", curl: -0.15 });
    const C = pose(scr(0.0, 0.11, 0.094), -0.4, [1.0, 0.7, 0]);
    pomegranateHalf(g, C, 0.086, 9);
    pomCrown(g, nest(C.pos, C.turn(aimY([1, 0, 0]))), 0.086);
    // seeds shaken out on the cloth, and where they bled
    for (let k = 0; k < 7; k++) {
      const p: V3 = [spill[0] + (g.rnd() - 0.5) * 0.16, 0.021, spill[2] + (g.rnd() - 0.2) * 0.07];
      g.blob(p, [0.0125, 0.011, 0.0125], { color: g.tone(COL.aril, 0.05), topColor: COL.arilLight, bottomColor: COL.arilDeep, materialType: MAT_GLASS, segs: 7, plumMask: 0.3 });
    }
    void STAIN;
  },

  // A rush basket with a hooped handle, heaped with blushed apples and yellow pears; an apple cut in half
  // before it.
  orchard_apples: (g) => {
    const RIM_Y = 0.17;
    const w = wicker(26, 12, 0.005, [COL.rush, COL.rushDark, "#c4b78a", "#a3966a"]);
    const wall: [number, number][] = [
      [0.102, 0.004],
      [0.116, 0.014],
      [0.15, 0.1],
      [0.176, 0.162],
      [0.179, RIM_Y - 0.002],
    ];
    turned(g, wall, { color: COL.rush, materialType: MAT_ORGANIC, segs: 52, rows: 24, wobble: 0.014, plumMask: 0.25, relief: w.relief, paint: w.paint });
    hoop(g, RIM_Y, 0.181, 0.011, g.tone(COL.rush, 0.03), 22);
    hoop(g, 0.01, 0.11, 0.009, COL.rushDark, 12);
    fill(g, 0.17, 0.15, 0.04, { color: "#3b3226", mat: MAT_SKIN_CLAY });
    // the handle: two rods twisted, their ends pushed down into the weave and lashed at the rim
    const hx = VIEW_COS;
    const hz = VIEW_SIN;
    const handle: V3[] = [
      [-hx * 0.158, 0.09, -hz * 0.158],
      [-hx * 0.176, 0.14, -hz * 0.176],
    ];
    for (let i = 0; i <= 12; i++) {
      const a = Math.PI - (i / 12) * Math.PI;
      handle.push([hx * Math.cos(a) * 0.19, RIM_Y + 0.004 + Math.sin(a) * 0.245, hz * Math.cos(a) * 0.19]);
    }
    handle.push([hx * 0.176, 0.14, hz * 0.176], [hx * 0.158, 0.09, hz * 0.158]);
    g.cord(handle, (t) => 0.0105 * (1 + 0.2 * Math.sin(t * 80)), { color: g.tone(COL.rushDark, 0.03), topColor: COL.rush, materialType: MAT_ORGANIC, segs: 64, sides: 6, plumMask: 0.25, bevelBoost: 1.5 });
    for (const sx of [-1, 1] as const) {
      for (const [y, r] of [
        [0.165, 0.187],
        [0.147, 0.18],
      ] as const) {
        g.ring([sx * hx * r, y, sx * hz * r], [0, 1, 0.1], 0.016, 0.005, { color: g.tone(PAL.hemp, 0.04), materialType: MAT_HAIR, plumMask: 0.2, sides: 5, segs: 10 });
      }
    }
    // the fruit
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + 0.25;
      const p: V3 = [Math.sin(a) * 0.1, 0.2, Math.cos(a) * 0.1];
      if (k % 3 === 1) pear(g, nest([p[0], 0.205, p[2]], aimY([Math.sin(a + 0.4), 0.55, Math.cos(a + 0.4)])), 1.0, k + 3);
      else apple(g, nest(p, aimY([Math.sin(a) * 0.5, 1, Math.cos(a) * 0.5])), 0.054, k + 2, k === 5);
    }
    apple(g, nest(scr(-0.04, 0.03, 0.265), [0.2, 0, 0.25]), 0.055, 9, true);
    apple(g, nest(scr(0.055, -0.03, 0.262), [-0.3, 0, -0.3]), 0.052, 12);
    pear(g, nest(scr(0.01, 0.065, 0.262), aimY(scr(0.6, 0.5, 0.75))), 1.0, 14);
    // before the basket: half an apple, face up, and a pear on its side
    appleHalf(g, pose(scr(-0.1, 0.255, 0.058), -0.55, [-Math.PI / 2 + 0.5, 0, 0.9]), 0.056, 5);
    pear(g, nest(scr(0.12, 0.25, 0.053), aimY(scr(0.85, 0.5, 0.12))), 1.02, 21);
    leaf(g, scr(-0.01, 0.3, 0.006), [Math.sin(scrYaw(1, 0.3)), 0.06, Math.cos(scrYaw(1, 0.3))], [0, 1, 0], 0.075, 0.036, COL.figLeaf, { tip: toneHex(COL.figLeaf, 0.08), curl: 0.12 });
  },

  // A heavy bunch of dark wine grapes lying on vine leaves, a piece of the cane and a tendril still on it.
  grapes_cluster: (g) => {
    const S = scr(-0.13, -0.05);
    const T = scr(0.19, 0.08);
    const ax = new THREE.Vector3(T[0] - S[0], 0, T[2] - S[2]);
    const L = ax.length();
    ax.normalize();
    const side = new THREE.Vector3(ax.z, 0, -ax.x);
    lobedLeaf(g, scr(0.02, -0.03, 0.004), scrYaw(-0.25, 1), 0.21, { lobes: VINE_LOBES, web: 0.62, teeth: [36, 0.1], color: COL.vineLeaf, cup: 0.035, seed: 2 });
    lobedLeaf(g, scr(-0.2, -0.1, 0.02), scrYaw(-0.5, -0.75), 0.15, { lobes: VINE_LOBES, web: 0.62, teeth: [36, 0.1], color: toneHex(COL.vineLeaf, 0.04, -0.01), cup: 0.12, pitch: 0.25, seed: 6 });
    const BLOOM = col(COL.bloom);
    const grape = (p: V3, r: number, k: number): void => {
      const BASE = col(g.tone(k % 6 === 0 ? COL.grapeRed : COL.grape, 0.04));
      orb(g, p, [r, r * 1.07, r], {
        nu: 8,
        nv: 6,
        color: COL.grape,
        materialType: MAT_GLASS,
        plumMask: 0.35,
        // the bloom lies on the upper side, rubbed off where the grapes touch
        paint: (_th, ph, q) => BASE.clone().lerp(BLOOM, smoothstep(0.4, 0.95, ph) * (0.3 + 0.4 * vnoise(q.x * 60 + k, q.z * 60, 2))),
      });
    };
    // the heart of the bunch: what shows between the grapes is dark
    for (const t of [0.08, 0.3, 0.52, 0.72]) {
      const rho = 0.09 * Math.pow(1 - t, 0.8);
      g.blob([S[0] + ax.x * L * t, rho * 0.72 + 0.016, S[2] + ax.z * L * t], [rho * 0.9, rho * 0.66, rho * 0.9], { color: "#2c1e2a", materialType: MAT_SKIN_CLAY, segs: 8, plumMask: 0.4 });
    }
    const N = 78;
    for (let i = 0; i < N; i++) {
      const t = Math.pow((i + 0.5) / N, 1.35);
      const rho = 0.092 * Math.pow(1 - t, 0.8) + 0.004;
      const al = i * 2.39996 + 0.5;
      const sa = Math.sin(al);
      if (sa < -0.5) continue;
      const r = 0.0165 + g.rnd() * 0.004;
      const y = Math.max(r * 1.0, rho * 0.72 + 0.018 + sa * rho * 0.74);
      grape([S[0] + ax.x * L * t + side.x * Math.cos(al) * rho, y, S[2] + ax.z * L * t + side.z * Math.cos(al) * rho], r, i);
    }
    // the shoulder, round the stalk
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU;
      const rho = k === 0 ? 0 : 0.05;
      const y = Math.max(0.018, 0.085 + Math.sin(a) * rho * 0.8);
      grape([S[0] - ax.x * (k === 0 ? 0.03 : 0.018) + side.x * Math.cos(a) * rho, y, S[2] - ax.z * (k === 0 ? 0.03 : 0.018) + side.z * Math.cos(a) * rho], 0.018, 100 + k);
    }
    // two that came off
    grape(scr(0.26, 0.02, 0.018), 0.018, 200);
    grape(scr(0.2, 0.17, 0.0175), 0.0175, 204);
    // the stalk up to a length of the cane, cut both ends
    const c0 = scr(-0.3, -0.03, 0.018);
    const c1 = scr(-0.19, -0.15, 0.03);
    const mid: V3 = [(c0[0] + c1[0]) / 2, 0.026, (c0[2] + c1[2]) / 2];
    g.cord([c0, mid, c1], (t) => 0.0095 * (1 + 0.25 * Math.exp(-Math.pow((t - 0.5) / 0.08, 2))), { color: COL.cane, topColor: toneHex(COL.cane, 0.07), bottomColor: PAL.oakDark, materialType: MAT_ORGANIC, segs: 12, sides: 6, plumMask: 0.25 });
    for (const c of [c0, c1]) g.blob(c, [0.008, 0.008, 0.008], { color: "#c9b48a", materialType: MAT_ORGANIC, segs: 6, plumMask: 0.15 });
    stalk(g, [mid, [lerp(mid[0], S[0], 0.5), 0.085, lerp(mid[2], S[2], 0.5)], [S[0] - ax.x * 0.02, 0.1, S[2] - ax.z * 0.02]], 0.007, 0.0055, "#7d7a4c");
    // the tendril
    const coil: V3[] = [];
    for (let i = 0; i <= 22; i++) {
      const a = i * 0.62;
      const rr = 0.006 + i * 0.0011;
      coil.push([c0[0] - side.x * (0.01 + i * 0.0032) + ax.x * Math.cos(a) * rr - 0.01, 0.03 + Math.sin(a) * rr + i * 0.0012, c0[2] - side.z * (0.01 + i * 0.0032) + ax.z * Math.cos(a) * rr]);
    }
    g.cord(coil, (t) => lerp(0.0036, 0.0018, t), { color: "#8a8a58", materialType: MAT_HAIR, segs: 60, sides: 4, plumMask: 0.15 });
  },

  // A ribbed honey pot, the honey over its lip and down its side, a wooden spoon in it, and a piece of
  // the comb on a leaf.
  honey_comb_jar: (g) => {
    const HONEY = col(ITEM_PAL.honey);
    const profile: [number, number][] = [
      [0, 0.004],
      [0.072, 0.004],
      [0.084, 0.012],
      [0.128, 0.07],
      [0.146, 0.145],
      [0.132, 0.215],
      [0.1, 0.25],
      [0.09, 0.264],
      [0.106, 0.278],
      [0.108, 0.288],
    ];
    const clay = claySkin(ITEM_PAL.buff, { dark: ITEM_PAL.terracottaLight, light: toneHex(ITEM_PAL.buff, 0.05), seed: 4 });
    const drips = [scrYaw(-0.35, 1), scrYaw(0.5, 0.9), scrYaw(-1, 0.25)];
    const ribs = (v: number): number => (v > 0.26 && v < 0.74 ? Math.pow(Math.abs(Math.sin(((v - 0.26) / 0.48) * Math.PI * 6)), 0.7) : 0);
    turned(g, profile, {
      color: ITEM_PAL.buff,
      materialType: MAT_EARTH,
      segs: 32,
      rows: 42,
      wobble: 0.014,
      thickness: 0.008,
      innerColor: ITEM_PAL.honey,
      plumMask: 0.2,
      relief: (v) => 0.0045 * ribs(v),
      paint: (v, th, y, r) => {
        const c = clay(v, th, y, r).multiplyScalar(0.86 + 0.14 * ribs(v));
        // sticky dark where honey has run and been wiped
        let run = 0;
        for (const a of drips) run = Math.max(run, Math.exp(-Math.pow(wrap(th - a) / 0.28, 2)));
        return c.lerp(col("#a98450"), run * smoothstep(0.02, 0.2, y) * 0.55);
      },
      crease: (v) => -0.35 * (1 - ribs(v)) * (v > 0.26 && v < 0.74 ? 1 : 0),
    });
    fill(g, 0.098, 0.27, 0.006, { color: ITEM_PAL.honey, mat: MAT_GLASS, segs: 16, rings: 3 });
    // the honey over the lip: a thick run down the front, two shorter
    drips.forEach((a, k) => {
      const reach = [0.19, 0.1, 0.07][k];
      const pts: V3[] = [];
      for (let i = 0; i <= 7; i++) {
        const y = 0.288 - (i / 7) * reach;
        const r = (i === 0 ? 0.1 : radiusAt(profile, y) + 0.004 + 0.0045 * ribs((y - 0.07) / 0.3)) + 0.003;
        const wob = a + 0.05 * Math.sin(i * 1.3 + k);
        pts.push([Math.sin(wob) * r, y + (i === 0 ? 0.006 : 0), Math.cos(wob) * r]);
      }
      g.cord(pts, (t) => (0.012 - k * 0.002) * (0.75 + 0.5 * Math.pow(t, 3)), { color: ITEM_PAL.honey, topColor: "#dcae58", bottomColor: COL.honeyDeep, materialType: MAT_GLASS, segs: 16, sides: 6, plumMask: 0.25 });
    });
    g.ring([0, 0.287, 0], [0, 1, 0], 0.103, 0.007, { color: ITEM_PAL.honey, materialType: MAT_GLASS, plumMask: 0.25, sides: 5, segs: 14, arc: 2.2, rot: [Math.PI / 2, 0, scrYaw(-0.35, 1) - 0.3] });
    // an olive-wood spoon standing in it
    const s0: V3 = scr(0.0, 0.01, 0.262);
    const s1: V3 = scr(0.2, -0.1, 0.43);
    g.blade({
      color: PAL.ash,
      materialType: MAT_ORGANIC,
      segs: 8,
      section: "flat",
      frame: (t) => ({ c: [lerp(s0[0], s1[0], t), lerp(s0[1], s1[1], t), lerp(s0[2], s1[2], t)], w: [VIEW_SIN, 0, -VIEW_COS], th: [VIEW_COS * 0.6, -0.5, VIEW_SIN * 0.6] }),
      halfWidth: (t) => lerp(0.011, 0.008, t) + 0.006 * Math.exp(-Math.pow((t - 0.93) / 0.06, 2)),
      halfThick: () => 0.0055,
      plumMask: 0.2,
      edgeBevel: 0.7,
      paint: (t) => col(PAL.ash).lerp(HONEY, smoothstep(0.3, 0.1, t) * 0.85).lerp(col(PAL.oak), 0.3 * vnoise(t * 9, 1, 4)),
    });
    // the comb: a slab cut from the hive, some cells still capped, lying in its own honey on a vine leaf
    const front = scr(0.02, 0.27);
    lobedLeaf(g, scr(0.03, 0.17, 0.004), scrYaw(0, 1), 0.16, { lobes: VINE_LOBES, web: 0.62, teeth: [36, 0.1], color: COL.vineLeaf, cup: 0.03, seed: 4 });
    orb(g, [front[0], 0.008, front[2]], [0.09, 0.008, 0.066], { color: ITEM_PAL.honey, topColor: "#dcae58", materialType: MAT_GLASS, nu: 14, nv: 6, sit: 0.4, plumMask: 0.25, rot: [0, 0, 0] });
    const comb = pose([front[0], 0.012, front[2]], scrYaw(1, 0.25), [0, 0, 0.06]);
    const WAX = col(COL.comb);
    const CAP = col("#e6cf94");
    const DEEP = col(COL.honeyDeep);
    const W = 0.13;
    const D = 0.086;
    const H = 0.04;
    g.box(W, H, D, 0.006, { color: COL.comb, topColor: COL.comb, bottomColor: ITEM_PAL.honey, materialType: MAT_SKIN_CLAY, pos: comb.at([0, H / 2, 0]), rot: comb.rot, plumMask: 0.2 });
    g.patch(
      32,
      22,
      (u, v, out) => {
        const x = lerp(-W / 2 + 0.003, W / 2 - 0.003, u);
        const z = lerp(-D / 2 + 0.003, D / 2 - 0.003, v);
        const c = hexCell(x, z, 0.0155);
        const capped = vnoise(c.id * 0.37, 2.2, 6) > 0.62;
        const border = Math.min(u, 1 - u, v, 1 - v) < 0.04 ? 0 : 1;
        out.set(x, H + 0.001 + border * (capped ? 0.002 : -0.0045 * smoothstep(0.25, 0.6, c.edge)), z);
      },
      {
        color: COL.comb,
        materialType: MAT_SKIN_CLAY,
        flip: true,
        pos: comb.pos,
        rot: comb.rot,
        plumMask: 0.2,
        paint: (_u, _v, p) => {
          const c = hexCell(p.x, p.z, 0.0155);
          if (vnoise(c.id * 0.37, 2.2, 6) > 0.62) return CAP.clone().lerp(WAX, 0.5 * (1 - c.edge));
          return WAX.clone().lerp(DEEP, smoothstep(0.25, 0.6, c.edge) * 0.9);
        },
        crease: (_u, _v, p) => {
          const c = hexCell(p.x, p.z, 0.0155);
          return vnoise(c.id * 0.37, 2.2, 6) > 0.62 ? 0.2 : -0.5 * smoothstep(0.25, 0.6, c.edge);
        },
        bevel: () => 0.3,
      }
    );
    // cell mouths down the cut face
    for (let k = 0; k < 7; k++) {
      g.slab(0.011, H * 0.62, 0.003, { color: COL.honeyDeep, materialType: MAT_GLASS, pos: comb.at([-W / 2 + 0.018 + k * 0.0158, H * 0.5, D / 2 + 0.0005]), rot: comb.rot, plumMask: 0.2 });
    }
  },

  // A turned cedar dish of dates and walnuts, one nut cracked beside it with its kernel in the shell.
  dates_walnuts: {
    view: { pitch: 0.5 },
    build: (g) => {
      const CEDAR = col(COL.cedar);
      const DARK = col(COL.cedarDark);
      const LIGHT = col(COL.cedarLight);
      turned(
        g,
        [
          [0, 0.004],
          [0.082, 0.004],
          [0.09, 0.012],
          [0.084, 0.02],
          [0.13, 0.032],
          [0.19, 0.05],
          [0.222, 0.064],
          [0.236, 0.062],
          [0.24, 0.07],
        ],
        {
          color: COL.cedar,
          materialType: MAT_WOOD_Z,
          segs: 44,
          rows: 30,
          wobble: 0.004,
          thickness: 0.012,
          plumMask: 0.25,
          // two beads turned on the rim
          relief: (v) => 0.003 * (Math.exp(-Math.pow((v - 0.8) / 0.02, 2)) + Math.exp(-Math.pow((v - 0.93) / 0.02, 2))),
          paint: (v, th, y, r) => {
            // the plank's growth rings run straight across the dish; the lathe left fine rings round it
            const x = Math.sin(th) * r;
            const z = Math.cos(th) * r;
            const grain = Math.sin(x * 95 + 2.5 * vnoise(x * 9, z * 5, 3) + z * 6);
            return CEDAR.clone()
              .lerp(DARK, smoothstep(0.1, 0.9, grain) * 0.6)
              .lerp(LIGHT, smoothstep(-0.2, -0.9, grain) * 0.5)
              .multiplyScalar(1 + 0.05 * Math.sin(r * 420));
          },
          crease: (v) => (v > 0.94 ? 0.4 : 0),
        }
      );
      const date = (pos: V3, dir: V3, s: number, seed: number): void => {
        const SKIN = col(g.tone(COL.date, 0.03));
        const RIDGE = col(COL.dateLight);
        orb(g, [0, 0, 0], [0.0175 * s, 0.039 * s, 0.0175 * s], {
          pos,
          rot: aimY(dir),
          nu: 10,
          nv: 8,
          color: COL.date,
          materialType: MAT_LEATHER,
          plumMask: 0.3,
          // dried: the skin drawn into long wrinkles, glossy on their backs
          bump: (th, ph) => 0.1 * Math.sin(th * 4 + seed + 2 * Math.sin(ph * 5)) * Math.sin(Math.PI * ph),
          paint: (th, ph) =>
            SKIN.clone()
              .lerp(RIDGE, smoothstep(0, 1, Math.sin(th * 4 + seed + 2 * Math.sin(ph * 5))) * 0.75)
              .lerp(col("#c9a878"), smoothstep(0.93, 1, ph) * 0.9),
          crease: (th, ph) => -0.4 * smoothstep(0, -1, Math.sin(th * 4 + seed + 2 * Math.sin(ph * 5))) * Math.sin(Math.PI * ph),
        });
      };
      const walnutSkin = (seed: number): { bump: (th: number, ph: number) => number; paint: (th: number, ph: number) => THREE.Color; crease: (th: number, ph: number) => number } => {
        const SHELL = col(g.tone(COL.walnut, 0.03));
        const GROOVE = col(COL.walnutDark);
        const fur = (th: number, ph: number): number => ringNoise(th, 3.5, ph * 7, seed);
        const seam = (th: number): number => Math.exp(-Math.pow(Math.sin(th) / 0.16, 2));
        return {
          bump: (th, ph) => 0.07 * seam(th) + 0.09 * (fur(th, ph) - 0.5) * Math.sin(Math.PI * ph) + 0.06 * smoothstep(0.85, 1, ph),
          paint: (th, ph) => SHELL.clone().lerp(GROOVE, smoothstep(0.5, 0.2, fur(th, ph)) * 0.8 * (1 - seam(th))).lerp(col("#c9ad80"), seam(th) * 0.5),
          crease: (th, ph) => -0.5 * smoothstep(0.5, 0.2, fur(th, ph)) * (1 - seam(th)),
        };
      };
      const walnut = (pos: V3, rot: V3, s: number, seed: number): void => {
        orb(g, [0, 0, 0], [0.027 * s, 0.031 * s, 0.027 * s], { pos, rot, nu: 14, nv: 10, color: COL.walnut, materialType: MAT_EARTH, plumMask: 0.2, ...walnutSkin(seed) });
      };
      // dates heaped to one side of the dish, walnuts to the other
      const floor = 0.05;
      const heap: [number, number, number, number, number][] = [
        // right, near, height, heading, tilt
        [-0.1, 0.04, 0.02, 0.4, 0.0],
        [-0.06, -0.05, 0.02, 1.9, 0.0],
        [-0.13, -0.04, 0.02, 2.8, 0.05],
        [-0.03, 0.06, 0.02, 1.2, 0.0],
        [-0.16, 0.03, 0.024, 0.9, 0.1],
        [-0.02, -0.01, 0.022, 2.4, 0.0],
        [-0.09, 0.0, 0.052, 1.5, 0.12],
        [-0.06, 0.035, 0.05, 2.9, -0.1],
        [-0.12, -0.01, 0.05, 0.3, 0.1],
        [-0.085, 0.01, 0.078, 2.1, 0.15],
      ];
      heap.forEach(([r, n, h, yaw, tilt], k) => {
        date(scr(r, n, floor + h), [Math.sin(yaw), tilt, Math.cos(yaw)], 1.05 + 0.1 * g.rnd(), k * 1.7);
      });
      walnut(scr(0.09, 0.03, floor + 0.034), [0.3, 0.4, 1.2], 1.1, 2);
      walnut(scr(0.13, -0.05, floor + 0.036), [1.3, 0.2, 0.5], 1.12, 5);
      walnut(scr(0.05, -0.07, floor + 0.034), [0.9, 1.4, 0.1], 1.05, 8);
      walnut(scr(0.09, -0.03, floor + 0.085), [0.2, 2.2, 1.4], 1.08, 11);
      // the cracked one, on the table: half the shell with the kernel in it, the other half empty, crumbs
      const shellHalf = (f: Frame, seed: number, kernel: boolean): void => {
        const skin = walnutSkin(seed);
        const R = 0.031;
        g.patch(
          14,
          6,
          (u, v, out) => {
            const th = u * TAU;
            const ph = v * 0.5;
            const k = 1 + skin.bump(th, ph);
            out.set(Math.sin(th) * R * Math.sin(ph * Math.PI) * k, -Math.cos(ph * Math.PI) * R * 1.05 * k, Math.cos(th) * R * Math.sin(ph * Math.PI) * k);
          },
          { color: COL.walnut, materialType: MAT_EARTH, closeU: true, thickness: 0.004, innerColor: "#6f4e34", pos: f.pos, rot: f.rot, plumMask: 0.2, paint: (u, v) => skin.paint(u * TAU, v * 0.5), edgeBevel: 0.8 }
        );
        if (kernel) {
          const KERN = col(COL.kernel);
          orb(g, [0, 0, 0], [0.024, 0.014, 0.024], {
            pos: f.at([0, -0.004, 0]),
            rot: f.rot,
            nu: 14,
            nv: 8,
            color: COL.kernel,
            materialType: MAT_SKIN_CLAY,
            plumMask: 0.2,
            // the kernel's two lobes and their folds
            bump: (th, ph) => (-0.3 * Math.exp(-Math.pow(Math.sin(th) / 0.2, 2)) + 0.14 * Math.sin(th * 6 + 1) * Math.sin(ph * Math.PI * 2)) * smoothstep(0.4, 0.7, ph),
            paint: (th, ph) => KERN.clone().lerp(col("#9c7a4c"), clamp(Math.exp(-Math.pow(Math.sin(th) / 0.2, 2)) * 0.8 + 0.5 * smoothstep(0, -0.8, Math.sin(th * 6 + 1) * Math.sin(ph * Math.PI * 2)), 0, 0.9)),
          });
        } else {
          // the woody partition left in the empty half
          g.patch(2, 1, (u, v, out) => void out.set(lerp(-0.024, 0.024, u), -0.022 + v * 0.02 + 0.006 * Math.abs(u - 0.5), 0), { color: "#8c6a44", materialType: MAT_EARTH, thickness: 0.003, pos: f.pos, rot: f.rot, plumMask: 0.2 });
        }
      };
      shellHalf(pose(scr(0.11, 0.285, 0.034), 0.3, [0.25, 0, 0.1]), 3, true);
      shellHalf(pose(scr(0.19, 0.235, 0.03), 1.3, [1.15, 0, 0.2]), 7, false);
      for (const [r, n, yaw] of [
        [0.05, 0.3, 0.4],
        [0.155, 0.31, 1.7],
        [0.2, 0.3, 2.5],
      ] as const) {
        g.slab(0.016, 0.004, 0.011, { color: g.tone(COL.walnut, 0.05), materialType: MAT_EARTH, pos: scr(r, n, 0.004), rot: [0.2, yaw, 0.1], plumMask: 0.2 });
      }
      // a date that fell from the dish
      date(scr(-0.14, 0.29, 0.02), [Math.sin(scrYaw(1, 0.2)), 0, Math.cos(scrYaw(1, 0.2))], 1.15, 4.2);
    },
  },

  // Emmer porridge in a plain red bowl, a thread of green oil poured round it, a wooden spoon in it and
  // two ears of the grain beside it.
  puls_porridge_bowl: {
    view: { pitch: 0.5 },
    build: (g) => {
      const profile: [number, number][] = [
        [0.062, 0],
        [0.072, 0],
        [0.072, 0.014],
        [0.06, 0.02],
        [0.122, 0.058],
        [0.17, 0.118],
        [0.18, 0.166],
        [0.19, 0.172],
        [0.188, 0.184],
      ];
      turned(g, profile, {
        color: ITEM_PAL.terracotta,
        materialType: MAT_EARTH,
        segs: 40,
        rows: 36,
        wobble: 0.016,
        thickness: 0.01,
        innerColor: ITEM_PAL.terracottaDark,
        plumMask: 0.2,
        // a wavy line combed round under the rim
        relief: (v, th) => (v > 0.64 && v < 0.74 ? -0.002 * Math.exp(-Math.pow((v - 0.69 - 0.022 * Math.sin(th * 9)) / 0.012, 2)) : 0),
        paint: claySkin(ITEM_PAL.terracotta, { dark: ITEM_PAL.terracottaDark, light: ITEM_PAL.terracottaLight, seed: 7, bands: [{ y0: 0.166, y1: 0.186, color: ITEM_PAL.slip }] }),
        crease: (v, th) => (v > 0.64 && v < 0.74 ? -0.6 * Math.exp(-Math.pow((v - 0.69 - 0.022 * Math.sin(th * 9)) / 0.014, 2)) : 0) + (v > 0.96 ? 0.4 : 0),
      });
      const PULS = col(COL.porridge);
      const GRAIN = col(COL.porridgeDark);
      const OIL = col(COL.oilGreen);
      const surface = (rho: number): number => 0.158 + 0.026 * (1 - Math.pow(rho / 0.172, 2));
      // where the oil lies: a pool pressed into the middle and a thread poured round it
      const spiral = (x: number, z: number): number => {
        const rho = Math.hypot(x, z);
        const a = Math.atan2(x, z);
        let best = 1e9;
        for (let turn = -1; turn <= 2; turn++) best = Math.min(best, Math.abs(rho - (0.045 + ((a + Math.PI + turn * TAU) / TAU) * 0.05)));
        return rho < 0.14 ? best : 1e9;
      };
      fill(g, 0.174, 0.158, 0.026, {
        color: COL.porridge,
        mat: MAT_SKIN_CLAY,
        segs: 40,
        rings: 14,
        lump: (x, z) => 0.008 * (vnoise(x * 34, z * 34, 2) - 0.5) + 0.004 * (vnoise(x * 80, z * 80, 4) - 0.5) - 0.007 * Math.exp(-Math.pow(Math.hypot(x, z) / 0.04, 2)),
        paint: (x, z, rho) =>
          PULS.clone()
            .lerp(GRAIN, smoothstep(0.55, 0.8, vnoise(x * 90, z * 90, 6)) * 0.7)
            .lerp(col("#f0e6c8"), smoothstep(0.6, 0.9, vnoise(x * 30, z * 30, 2)) * 0.5)
            .lerp(OIL, clamp(smoothstep(0.045, 0.03, rho) * 0.9 + smoothstep(0.016, 0.006, spiral(x, z)) * 0.8, 0, 0.92)),
        crease: (x, z, rho) => -0.3 * smoothstep(0.045, 0.03, rho),
      });
      const thread: V3[] = [];
      for (let i = 0; i <= 26; i++) {
        const a = -Math.PI + (i / 26) * TAU * 1.75;
        const rho = 0.045 + ((a + Math.PI) / TAU) * 0.05;
        thread.push([Math.sin(a) * rho, surface(rho) + 0.001, Math.cos(a) * rho]);
      }
      g.cord(thread, (t) => 0.0055 * (0.7 + 0.5 * Math.sin(t * 9) * Math.sin(t * 9)), { color: COL.oilGreen, topColor: "#c9c06c", materialType: MAT_GLASS, segs: 70, sides: 5, plumMask: 0.2 });
      orb(g, [0, surface(0) - 0.005, 0], [0.036, 0.004, 0.036], { color: COL.oilGreen, topColor: "#c9c06c", materialType: MAT_GLASS, nu: 12, nv: 6, plumMask: 0.2 });
      // the spoon: its bowl sunk in the porridge, its handle on the rim
      const s0 = scr(0.075, 0.01, surface(0.075) + 0.004);
      const s1 = scr(0.31, -0.085, 0.226);
      const sd = new THREE.Vector3(s1[0] - s0[0], s1[1] - s0[1], s1[2] - s0[2]).normalize();
      const sw = new THREE.Vector3(sd.z, 0, -sd.x).normalize();
      g.blade({
        color: PAL.ash,
        materialType: MAT_ORGANIC,
        segs: 10,
        section: "flat",
        frame: (t) => ({ c: [lerp(s0[0], s1[0], t), lerp(s0[1], s1[1], t) + 0.004 * Math.sin(Math.PI * t), lerp(s0[2], s1[2], t)], w: [sw.x, 0, sw.z], th: [0, 1, 0] }),
        halfWidth: (t) => lerp(0.009, 0.0075, t) + 0.007 * Math.exp(-Math.pow((t - 0.95) / 0.05, 2)),
        halfThick: () => 0.005,
        plumMask: 0.2,
        edgeBevel: 0.7,
        paint: (t) => col(PAL.ash).lerp(col(PAL.oak), 0.35 * vnoise(t * 8, 2, 4)).lerp(PULS, smoothstep(0.14, 0.02, t) * 0.8),
      });
      const bowlAt = scr(0.05, 0.02, surface(0.05) + 0.001);
      orb(g, [0, 0, 0], [0.036, 0.011, 0.026], { pos: bowlAt, rot: [0, scrYaw(1, -0.35) - Math.PI / 2, 0], color: PAL.ash, topColor: PAL.ashBright, materialType: MAT_ORGANIC, nu: 12, nv: 6, plumMask: 0.2, paint: (_th, ph, p) => col(PAL.ash).lerp(PULS, smoothstep(0.004, -0.012, p.x) * 0.9 * smoothstep(0.4, 0.8, ph)) });
      // two ears of emmer on the table
      const e0 = scr(-0.27, 0.2, 0.012);
      const ed: V3 = [Math.sin(scrYaw(1, 0.35)), 0, Math.cos(scrYaw(1, 0.35))];
      stalk(g, [e0, [e0[0] + ed[0] * 0.07, 0.01, e0[2] + ed[2] * 0.07]], 0.0035, 0.0035, COL.straw, MAT_HAIR);
      wheatEar(g, [e0[0] + ed[0] * 0.07, 0.012, e0[2] + ed[2] * 0.07], ed, 0.11, 4);
      const f0 = scr(-0.2, 0.27, 0.012);
      const fd: V3 = [Math.sin(scrYaw(1, -0.1)), 0, Math.cos(scrYaw(1, -0.1))];
      stalk(g, [f0, [f0[0] + fd[0] * 0.05, 0.01, f0[2] + fd[2] * 0.05]], 0.0035, 0.0035, COL.strawDark, MAT_HAIR);
      wheatEar(g, [f0[0] + fd[0] * 0.05, 0.012, f0[2] + fd[2] * 0.05], fd, 0.105, 4);
    },
  },

  // The hot counter's stew in a sooted two-eared pot: chickpeas, lentils and pork in a red broth, a bay
  // leaf on it, the bronze ladle left in.
  chickpea_stew: {
    view: { pitch: 0.5 },
    build: (g) => {
      turned(
        g,
        [
          [0, 0.004],
          [0.07, 0.004],
          [0.086, 0.012],
          [0.15, 0.058],
          [0.186, 0.118],
          [0.19, 0.158],
          [0.176, 0.184],
          [0.172, 0.194],
          [0.192, 0.208],
          [0.194, 0.218],
        ],
        {
          color: ITEM_PAL.terracottaDark,
          materialType: MAT_EARTH,
          segs: 36,
          rows: 30,
          wobble: 0.02,
          thickness: 0.01,
          innerColor: ITEM_PAL.impasto,
          plumMask: 0.2,
          relief: (v) => (v > 0.45 && v < 0.6 ? 0.0018 * Math.sin(v * 380) : 0),
          paint: claySkin(ITEM_PAL.terracottaDark, { dark: ITEM_PAL.impasto, light: ITEM_PAL.terracotta, seed: 13, sootTo: 0.15 }),
          crease: (v) => (v > 0.96 ? 0.4 : 0),
        }
      );
      for (const sx of [-1, 1] as const) {
        const a = scrYaw(sx, 0.0);
        const at = (da: number, r: number, y: number): V3 => [Math.sin(a + da) * r, y, Math.cos(a + da) * r];
        g.cord([at(-0.2, 0.184, 0.15), at(-0.1, 0.218, 0.168), at(0.1, 0.218, 0.168), at(0.2, 0.184, 0.15)], 0.013, { color: ITEM_PAL.terracottaDark, bottomColor: ITEM_PAL.impasto, materialType: MAT_EARTH, segs: 12, sides: 6, plumMask: 0.2 });
      }
      const BROTH = col(COL.broth);
      const SHEEN = col(COL.brothLight);
      const LENTIL = col("#5a4a34");
      fill(g, 0.166, 0.184, 0.006, {
        color: COL.broth,
        mat: MAT_GLASS,
        segs: 32,
        rings: 10,
        paint: (x, z) =>
          BROTH.clone()
            // rings of fat on the broth, lentils dark through it
            .lerp(SHEEN, smoothstep(0.55, 0.75, vnoise(x * 26, z * 26, 3)) * 0.7)
            .lerp(LENTIL, smoothstep(0.7, 0.8, vnoise(x * 85, z * 85, 8)) * 0.8),
      });
      const top = 0.188;
      for (let k = 0; k < 30; k++) {
        const a = k * 2.39996;
        const rho = 0.026 + 0.132 * Math.sqrt((k + 0.5) / 30);
        const p: V3 = [Math.sin(a) * rho + (g.rnd() - 0.5) * 0.014, top + g.rnd() * 0.006, Math.cos(a) * rho + (g.rnd() - 0.5) * 0.014];
        const tone = g.tone(COL.chickpea, 0.05);
        g.blob(p, [0.0135, 0.012, 0.0135], { color: tone, topColor: toneHex(tone, 0.08), bottomColor: COL.brothLight, materialType: MAT_SKIN_CLAY, segs: 7, rot: [g.rnd(), g.rnd() * 6, 0], plumMask: 0.2 });
      }
      for (const [r, n, yaw] of [
        [-0.08, -0.04, 0.4],
        [0.04, -0.09, 1.3],
        [0.09, 0.05, 2.2],
        [-0.03, 0.1, 0.9],
        [-0.11, 0.05, 1.8],
      ] as const) {
        g.box(0.036, 0.024, 0.03, 0.007, { color: g.tone(COL.pork, 0.04), topColor: "#c09a84", bottomColor: COL.broth, materialType: MAT_SKIN_CLAY, pos: scr(r, n, top + 0.004), rot: [0.2, yaw, 0.15], plumMask: 0.2 });
      }
      leaf(g, scr(0.0, 0.03, top + 0.008), [Math.sin(scrYaw(1, 0.4)), 0.08, Math.cos(scrYaw(1, 0.4))], [0, 1, 0], 0.085, 0.03, COL.bay, { tip: toneHex(COL.bay, 0.06), curl: 0.1 });
      leaf(g, scr(-0.06, -0.09, top + 0.006), [Math.sin(scrYaw(-0.3, 1)), 0.05, Math.cos(scrYaw(-0.3, 1))], [0, 1, 0], 0.07, 0.026, toneHex(COL.bay, 0.03), { curl: 0.1 });
      // the ladle: a small deep bowl on a long flat handle, its end turned over into a hook
      const lb = pose(scr(0.06, -0.02, top + 0.012), scrYaw(1, -0.45), [-0.5, 0, 0]);
      turned(
        g,
        [
          [0, -0.034],
          [0.026, -0.03],
          [0.042, -0.012],
          [0.046, 0.006],
          [0.045, 0.012],
        ],
        { color: PAL.bronze, materialType: MAT_BRONZE, segs: 18, rows: 10, wobble: 0.004, thickness: 0.004, innerColor: PAL.bronzeDark, pos: lb.pos, rot: lb.rot, plumMask: 0.2, paint: (v, th) => col(PAL.bronze).lerp(col(PAL.bronzeBright), 0.4 * ringNoise(th, 3, v * 3, 2) + 0.4 * smoothstep(0.85, 1, v)) }
      );
      const h0 = lb.at([0, 0.01, 0.045]);
      const hpts: V3[] = [h0, scr(0.17, -0.075, 0.26), scr(0.245, -0.11, 0.38), scr(0.262, -0.118, 0.412), scr(0.285, -0.128, 0.402), scr(0.29, -0.13, 0.376)];
      g.ribbon(hpts, [-VIEW_COS * 0.7, 0.6, -VIEW_SIN * 0.7], 0.017, 0.0055, { color: PAL.bronze, materialType: MAT_BRONZE, samples: 30, plumMask: 0.2, bevelBoost: 1.3, paint: (t) => col(PAL.bronze).lerp(col(PAL.bronzeBright), 0.5 * Math.pow(Math.sin(t * Math.PI), 2)).lerp(col(PAL.bronzeDark), smoothstep(0.12, 0, t) * 0.6) });
      g.rivet(lb.at([0, 0.006, 0.047]), lb.dir([0, 0.4, 1]), 0.006, { color: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.1 });
    },
  },

  // Three leeks tied in a bundle, their roots and their fans of leaf, with red onions: one cut across.
  leeks_onions: {
    view: { pitch: 0.5 },
    build: (g) => {
      const d = new THREE.Vector3(...scr(1, -0.3)).normalize();
      const side = new THREE.Vector3(d.z, 0, -d.x);
      const start = scr(-0.27, 0.03);
      const lay = (off: number, y: number, back: number): V3 => [start[0] + side.x * off - d.x * back, y, start[2] + side.z * off - d.z * back];
      leek(g, lay(-0.023, 0.0225, 0), d, 0.0, 1);
      leek(g, lay(0.023, 0.0225, 0.02), d, 0.01, 3);
      leek(g, lay(0.0, 0.061, -0.012), d, 0.03, 5);
      // tied twice with rush, the knot uppermost
      for (const along of [0.075, 0.185]) {
        const c: V3 = [start[0] + d.x * along, 0.036, start[2] + d.z * along];
        for (const [shift, tone] of [
          [0, PAL.hemp],
          [0.009, PAL.hempDark],
        ] as const) {
          // over the top leek and down either side to the table
          const loop: V3[] = [];
          for (const [off, y] of [
            [-0.05, 0.006],
            [-0.049, 0.03],
            [-0.03, 0.066],
            [0, 0.086],
            [0.03, 0.066],
            [0.049, 0.03],
            [0.05, 0.006],
          ] as const) {
            loop.push([c[0] + d.x * shift + side.x * off, y, c[2] + d.z * shift + side.z * off]);
          }
          g.cord(loop, 0.0048, { color: g.tone(tone, 0.04), materialType: MAT_HAIR, segs: 18, sides: 5, plumMask: 0.2 });
        }
        g.blob([c[0] + d.x * 0.004, 0.082, c[2] + d.z * 0.004], [0.01, 0.007, 0.01], { color: PAL.hemp, materialType: MAT_HAIR, segs: 6, plumMask: 0.2 });
        for (const sg of [-1, 1] as const) {
          stalk(g, [[c[0] + d.x * 0.004, 0.082, c[2] + d.z * 0.004], [c[0] + side.x * sg * 0.03 + d.x * 0.02 * sg, 0.07, c[2] + side.z * sg * 0.03 + d.z * 0.02 * sg], [c[0] + side.x * sg * 0.055 + d.x * 0.03 * sg, 0.045, c[2] + side.z * sg * 0.055 + d.z * 0.03 * sg]], 0.004, 0.003, PAL.hemp, MAT_HAIR);
        }
      }
      onion(g, pose(scr(-0.085, 0.165, 0.066), 0.3, [0.12, 0, 0.1]), 0.062, 2);
      onion(g, nest(scr(0.19, 0.15, 0.06), aimY(scr(0.8, 0.5, 0.25))), 0.056, 5);
      onionHalf(g, pose(scr(0.055, 0.225, 0.06), -0.55, [0.85, 0, 0]), 0.06);
    },
  },

  // A head of cabbage in its wrapper leaves, ribbed and veined, one leaf fallen before it.
  cabbage_greens: (g) => {
    const centre: V3 = [0, 0.132, 0];
    const tilt = new THREE.Euler(0.3, -0.55, 0, "YXZ");
    const R = 0.108;
    const HEART = col(COL.cabbageHeart);
    const INNER = col(COL.cabbageInner);
    // the heart: pale, close-wrapped, the edges of its leaves showing as lines over the crown
    const f = nest(centre, [tilt.x * Math.cos(0.55), -0.55, tilt.x * Math.sin(0.55) * 0]);
    orb(g, [0, 0, 0], [R, R * 0.9, R], {
      pos: f.pos,
      rot: f.rot,
      nu: 20,
      nv: 12,
      color: COL.cabbageHeart,
      materialType: MAT_HAIR,
      plumMask: 0.15,
      bump: (th, ph) => 0.03 * Math.sin(th * 3 + ph * 5) * Math.sin(Math.PI * ph),
      paint: (th, ph) => HEART.clone().lerp(INNER, clamp(0.5 * ringNoise(th, 2, ph * 3, 4) + 0.6 * Math.pow(Math.abs(Math.sin(th * 1.5 + ph * 4)), 12), 0, 0.9)),
      crease: (th, ph) => -0.4 * Math.pow(Math.abs(Math.sin(th * 1.5 + ph * 4)), 12),
    });
    const layers: { n: number; a0: number; psi0: number; psi1: number; width: number; off: number; flare: number; ruffle: number; color: string; thick: boolean }[] = [
      { n: 4, a0: 0.3, psi0: 0.5, psi1: 2.72, width: 0.1, off: 0.004, flare: 0.0, ruffle: 0.002, color: COL.cabbageInner, thick: false },
      { n: 5, a0: 0.9, psi0: 0.36, psi1: 2.25, width: 0.115, off: 0.012, flare: 0.028, ruffle: 0.006, color: COL.cabbageMid, thick: true },
      { n: 5, a0: 0.2, psi0: 0.3, psi1: 1.78, width: 0.128, off: 0.022, flare: 0.075, ruffle: 0.01, color: COL.cabbageOuter, thick: true },
    ];
    layers.forEach((l, li) => {
      for (let k = 0; k < l.n; k++) {
        cabbageLeaf(g, centre, tilt, {
          a: l.a0 + (k / l.n) * TAU + (g.rnd() - 0.5) * 0.2,
          psi0: l.psi0,
          psi1: l.psi1 + (g.rnd() - 0.5) * 0.2,
          width: l.width * (0.92 + 0.16 * g.rnd()),
          R: R + l.off,
          flare: l.flare * (0.7 + 0.6 * g.rnd()),
          ruffle: l.ruffle,
          color: g.tone(l.color, 0.03),
          seed: li * 10 + k,
          thick: l.thick,
        });
      }
    });
    // the fallen leaf
    const C = col(COL.cabbageOuter);
    const RIB = col(COL.cabbageRib);
    const lf = pose(scr(0.0, 0.2, 0.006), scrYaw(0.5, 1), [0, 0, 0]);
    g.patch(
      12,
      12,
      (u, v, out) => {
        const s = u * 2 - 1;
        const wp = Math.pow(Math.sin(Math.PI * clamp(v * 0.86 + 0.1, 0, 1)), 0.55);
        out.set(s * 0.085 * wp, 0.004 + 0.02 * s * s * v + 0.01 * Math.sin(s * 8 + v * 5) * Math.abs(s) + 0.012 * v * v, v * 0.17);
      },
      {
        color: COL.cabbageOuter,
        materialType: MAT_HAIR,
        flip: true,
        thickness: 0.004,
        innerColor: toneHex(COL.cabbageOuter, 0.06),
        pos: lf.pos,
        rot: lf.rot,
        plumMask: 0.15,
        paint: (u, v) => {
          const s = Math.abs(u * 2 - 1);
          const side = Math.pow(Math.abs(Math.cos(Math.PI * (v * 5 - s * 2.2))), 10) * smoothstep(0.08, 0.3, s) * (1 - smoothstep(0.75, 1, s));
          return C.clone().lerp(RIB, clamp(smoothstep(0.2, 0.04, s) * (1 - 0.5 * v) + side * 0.55, 0, 0.9));
        },
        edgeBevel: 0.6,
      }
    );
    g.cord([lf.at([0, 0.009, 0.004]), lf.at([0, 0.012, 0.08]), lf.at([0, 0.018, 0.155])], (t) => lerp(0.011, 0.003, t), { color: COL.cabbageRib, materialType: MAT_HAIR, segs: 8, sides: 5, plumMask: 0.12 });
  },

  // Hen's eggs, white, buff and brown, in a coiled-straw basket on a bed of straw; a feather among them.
  egg_basket: {
    view: { pitch: 0.5 },
    build: (g) => {
      const STRAW = col(COL.straw);
      const DARK = col(COL.strawDark);
      const BIND = col("#8f6f3e");
      const coils = 6;
      turned(
        g,
        [
          [0.1, 0.004],
          [0.13, 0.012],
          [0.172, 0.045],
          [0.2, 0.09],
          [0.208, 0.118],
        ],
        {
          color: COL.straw,
          materialType: MAT_ORGANIC,
          segs: 72,
          rows: coils * 4,
          wobble: 0.015,
          plumMask: 0.25,
          // coils of straw, each sewn to the one below with a split bramble: the stitches lean
          relief: (v) => 0.007 * Math.sin(Math.PI * ((v * coils) % 1)),
          paint: (v, th) => {
            const j = Math.floor(v * coils);
            const fv = (v * coils) % 1;
            const stitch = (((th / TAU) * 36 + fv * 0.5 + j * 0.5) % 1) < 0.24;
            return (j % 2 ? STRAW : STRAW.clone().lerp(DARK, 0.35)).clone().lerp(BIND, stitch ? 0.85 : 0).multiplyScalar(0.72 + 0.28 * Math.sin(Math.PI * fv));
          },
          crease: (v) => -0.5 * Math.pow(1 - Math.sin(Math.PI * ((v * coils) % 1)), 3),
        }
      );
      hoop(g, 0.122, 0.206, 0.011, g.tone(COL.straw, 0.03), 26);
      fill(g, 0.196, 0.098, 0.022, {
        color: COL.strawDark,
        mat: MAT_HAIR,
        segs: 28,
        rings: 6,
        lump: (x, z) => 0.008 * (vnoise(x * 40, z * 40, 3) - 0.5),
        paint: (x, z) => DARK.clone().lerp(STRAW, vnoise(x * 70 + z * 30, z * 20, 2) * 0.8).multiplyScalar(0.8),
      });
      // the bed: loose straws, some out over the rim
      for (let k = 0; k < 52; k++) {
        const a = g.rnd() * TAU;
        const turn = a + (g.rnd() - 0.5) * 2.2;
        const r0 = 0.05 + g.rnd() * 0.11;
        const over = g.rnd() < 0.45;
        const r1 = over ? 0.215 + g.rnd() * 0.05 : 0.1 + g.rnd() * 0.09;
        g.rod([Math.sin(a) * r0, 0.112 + g.rnd() * 0.012, Math.cos(a) * r0], [Math.sin(turn) * r1, over ? 0.13 + g.rnd() * 0.03 : 0.118 + g.rnd() * 0.01, Math.cos(turn) * r1], 0.0028, 0.002, { color: g.tone(k % 3 ? COL.straw : COL.strawDark, 0.06), materialType: MAT_HAIR, plumMask: 0.1, sides: 3 });
      }
      const egg = (pos: V3, rot: V3, s: number, shell: string, seed: number, speck: number): void => {
        const SHELL = col(shell);
        const WARM = col(toneHex(shell, -0.05, 0.01));
        const SPECK = col("#9a7654");
        orb(g, [0, 0, 0], [0.036 * s, 0.047 * s, 0.036 * s], {
          pos,
          rot,
          nu: 14,
          nv: 10,
          color: shell,
          materialType: MAT_EARTH,
          plumMask: 0.15,
          bump: (_th, ph) => -0.2 * (ph - 0.5),
          paint: (th, ph, p) => SHELL.clone().lerp(WARM, vnoise(p.x * 40, p.y * 40 + p.z * 30, seed) * 0.6).lerp(SPECK, smoothstep(0.66, 0.74, ringNoise(th, 7, ph * 11, seed + 3)) * speck),
        });
      };
      const shells = [ITEM_PAL.egg, COL.eggBuff, COL.eggBrown, ITEM_PAL.egg, COL.eggBuff];
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * TAU + 0.7;
        egg([Math.sin(a) * 0.092, 0.145, Math.cos(a) * 0.092], aimY([Math.sin(a + 1.2 + k), 0.25, Math.cos(a + 1.2 + k)]), 1.0 + 0.06 * g.rnd(), shells[k], k + 1, k % 2 ? 0.7 : 0.15);
      }
      egg([0.012, 0.19, -0.016], aimY([0.8, 0.3, 0.4]), 1.04, COL.eggBrown, 9, 0.75);
      egg([-0.03, 0.184, 0.045], aimY([-0.5, 0.45, 0.8]), 1.0, ITEM_PAL.egg, 12, 0.1);
      // feathers from the hen
      const fa = scrYaw(0.9, 0.35);
      leaf(g, [Math.sin(fa) * 0.17, 0.135, Math.cos(fa) * 0.17], [Math.sin(fa) * 0.7, 0.8, Math.cos(fa) * 0.7], [-Math.sin(fa), 0.6, -Math.cos(fa)], 0.12, 0.034, "#e6dccb", { tip: "#b08a66", curl: -0.25 });
      g.rod([Math.sin(fa) * 0.165, 0.128, Math.cos(fa) * 0.165], [Math.sin(fa) * 0.2, 0.17, Math.cos(fa) * 0.2], 0.0022, 0.0018, { color: "#f1e8d4", materialType: MAT_HAIR, plumMask: 0.1, sides: 3 });
      leaf(g, scr(-0.19, 0.26, 0.006), [Math.sin(scrYaw(1, 0.2)), 0.12, Math.cos(scrYaw(1, 0.2))], [0, 1, 0], 0.085, 0.03, "#d9c9b0", { tip: "#a98a6c", curl: 0.3 });
      // one egg on the table
      egg(scr(-0.07, 0.275, 0.036), aimY([Math.sin(scrYaw(1, 0.1)), 0.02, Math.cos(scrYaw(1, 0.1))]), 1.02, COL.eggBuff, 15, 0.6);
    },
  },

  // A sheaf of bearded emmer standing on its butt, bound at the waist with a band twisted from its own
  // straw.
  wheat_sheaf: {
    view: { pitch: 0.3 },
    build: (g) => {
      const STRAW = [col(COL.straw), col(COL.strawDark), col("#e2d29e"), col("#c4ab6c")];
      const bundle: [number, number][] = [
        [0.116, 0],
        [0.12, 0.012],
        [0.09, 0.09],
        [0.058, 0.19],
        [0.054, 0.225],
        [0.07, 0.29],
        [0.1, 0.345],
        [0, 0.37],
      ];
      // the packed straw of the sheaf: what shows between the outer stalks
      turned(g, bundle, {
        color: COL.strawDark,
        materialType: MAT_HAIR,
        segs: 32,
        rows: 16,
        wobble: 0.02,
        plumMask: 0.15,
        relief: (v, th) => 0.004 * Math.abs(Math.sin(th * 8 + v * 2)),
        paint: (v, th, y) => {
          const s = ((th + y * 1.4) / TAU) * 16 + 100;
          const fr = s % 1;
          const c = STRAW[(Math.floor(s) * 7) % 4].clone().multiplyScalar(0.8);
          return fr < 0.14 || fr > 0.86 ? c.multiplyScalar(0.6) : c;
        },
        crease: (v, th) => -0.4 * Math.pow(Math.abs(Math.cos(th * 8 + v * 2)), 8),
      });
      const ear = (a: number, rTop: number, yTop: number, lean: number, len: number, stem: boolean): void => {
        const tw = 0.34;
        const p2: V3 = [Math.sin(a + tw) * rTop, yTop, Math.cos(a + tw) * rTop];
        if (stem) {
          // a stalk from the butt through the band to its ear
          const b = 0.118 + g.rnd() * 0.012;
          g.cord(
            [
              [Math.sin(a) * b, 0.004, Math.cos(a) * b],
              [Math.sin(a + tw * 0.5) * 0.063, 0.205, Math.cos(a + tw * 0.5) * 0.063],
              p2,
            ],
            0.0048,
            { color: g.tone(COL.straw, 0.06), bottomColor: COL.strawDark, materialType: MAT_HAIR, segs: 7, sides: 4, plumMask: 0.15 }
          );
        }
        wheatEar(g, p2, [Math.sin(a + tw) * lean, 1, Math.cos(a + tw) * lean], len, 3);
      };
      for (let k = 0; k < 20; k++) ear((k / 20) * TAU + (g.rnd() - 0.5) * 0.12, 0.125 + g.rnd() * 0.03, 0.355 + g.rnd() * 0.04, 0.5 + g.rnd() * 0.25, 0.09 + g.rnd() * 0.015, true);
      for (let k = 0; k < 11; k++) ear((k / 11) * TAU + 0.2, 0.07 + g.rnd() * 0.02, 0.39 + g.rnd() * 0.03, 0.22 + g.rnd() * 0.15, 0.092, false);
      for (let k = 0; k < 4; k++) ear((k / 4) * TAU + 0.6, 0.025, 0.42 + g.rnd() * 0.02, 0.06, 0.095, false);
      // the band: two turns of twisted straw, knotted in front, its ends tucked down
      for (const y of [0.204, 0.221]) hoop(g, y, 0.069, 0.0085, g.tone(COL.straw, 0.04), 22, MAT_HAIR);
      const ka = scrYaw(-0.25, 1);
      const kp: V3 = [Math.sin(ka) * 0.078, 0.213, Math.cos(ka) * 0.078];
      g.blob(kp, [0.017, 0.016, 0.014], { color: COL.straw, topColor: "#e2d29e", materialType: MAT_HAIR, segs: 7, rot: [0, ka, 0], plumMask: 0.15 });
      for (const sg of [-1, 1] as const) {
        const out: V3 = [Math.sin(ka + sg * 0.5) * 0.105, 0.15, Math.cos(ka + sg * 0.5) * 0.105];
        stalk(g, [kp, [Math.sin(ka + sg * 0.3) * 0.092, 0.19, Math.cos(ka + sg * 0.3) * 0.092], out], 0.006, 0.0035, COL.straw, MAT_HAIR);
      }
      // dry leaf blades hanging from the stalks
      for (let k = 0; k < 6; k++) {
        const a = k * 1.1 + 0.4;
        const y = 0.24 + g.rnd() * 0.07;
        const r = radiusAt(bundle, y) + 0.012;
        leaf(g, [Math.sin(a) * r, y, Math.cos(a) * r], [Math.sin(a) * 0.8, -0.5 - g.rnd() * 0.5, Math.cos(a) * 0.8], [Math.sin(a), 0.5, Math.cos(a)], 0.12 + g.rnd() * 0.05, 0.016, g.tone("#c9b47a", 0.05), { tip: "#a98f58", curl: -0.3 });
      }
      // an ear shed at its foot
      const e0 = scr(-0.12, 0.2, 0.011);
      const ed: V3 = [Math.sin(scrYaw(1, 0.15)), 0, Math.cos(scrYaw(1, 0.15))];
      stalk(g, [e0, [e0[0] + ed[0] * 0.06, 0.01, e0[2] + ed[2] * 0.06]], 0.0035, 0.0035, COL.straw, MAT_HAIR);
      wheatEar(g, [e0[0] + ed[0] * 0.06, 0.011, e0[2] + ed[2] * 0.06], ed, 0.1, 3);
    },
  },

  // A linen sack of fine flour, tied at the neck and slumped; a wooden scoop of it on what has spilled.
  flour_sack: (g) => {
    const LINEN = col(PAL.linen);
    const SHADE = col(PAL.linenShade);
    const FLOUR = col(ITEM_PAL.flour);
    const WOAD = col("#5b7186");
    const front = scrYaw(0.15, 1);
    const profile: [number, number][] = [
      [0, 0.004],
      [0.11, 0.004],
      [0.16, 0.03],
      [0.178, 0.1],
      [0.165, 0.2],
      [0.12, 0.285],
      [0.062, 0.335],
      [0.045, 0.355],
      [0.05, 0.375],
      [0.085, 0.41],
      [0.092, 0.425],
    ];
    const pleat = (v: number, th: number): number => Math.pow(Math.abs(Math.sin(th * 5.5 + 0.9 * Math.sin(th * 2))), 1.3) * smoothstep(0.3, 0.66, v);
    turned(g, profile, {
      color: PAL.linen,
      materialType: MAT_TEXTILE,
      segs: 56,
      rows: 44,
      wobble: 0.03,
      oval: [1, 0.88],
      thickness: 0.005,
      innerColor: PAL.linenShade,
      plumMask: 0.15,
      // gathered into pleats under the cord, flaring into a frill above it; the weight sags to one side
      relief: (v, th) => -0.016 * pleat(v, th) * (1 - 0.5 * smoothstep(0.72, 0.9, v)) + 0.012 * Math.sin(th * 11) * smoothstep(0.76, 1, v) + 0.016 * Math.cos(th - front - 0.8) * Math.sin(Math.PI * clamp(v / 0.6, 0, 1)) + 0.01 * (ringNoise(th, 3, v * 5, 7) - 0.5) * (1 - smoothstep(0.5, 0.7, v)),
      paint: (v, th, y) => {
        const c = LINEN.clone().lerp(SHADE, 0.5 * ringNoise(th, 2.5, y * 9, 3) + 0.45 * pleat(v, th));
        // two woad stripes woven down the cloth
        const a = Math.abs(wrap(th - front - 0.45));
        if ((a > 0.09 && a < 0.2) || (a > 0.27 && a < 0.31)) c.lerp(WOAD, 0.72);
        // floury where it stood in the mill and where hands lifted it
        return c.lerp(FLOUR, clamp(smoothstep(0.12, 0, y) * 0.8 + smoothstep(0.58, 0.85, ringNoise(th, 3, y * 12, 9)) * 0.55 * (1 - smoothstep(0.2, 0.34, y)), 0, 0.9));
      },
      crease: (v, th) => -0.5 * pleat(v, th) - 0.4 * Math.exp(-Math.pow((v - 0.7) / 0.03, 2)),
    });
    // the cord: two turns and a bow
    for (const y of [0.35, 0.362]) g.ring([0, y, 0], [0, 1, 0], 0.047, 0.006, { color: g.tone(PAL.hemp, 0.04), materialType: MAT_HAIR, plumMask: 0.2, sides: 6, segs: 18, scale: [1, 0.9, 1] });
    const kp: V3 = [Math.sin(front) * 0.05, 0.356, Math.cos(front) * 0.046];
    g.blob(kp, [0.012, 0.011, 0.01], { color: PAL.hemp, materialType: MAT_HAIR, segs: 6, plumMask: 0.2 });
    for (const sg of [-1, 1] as const) {
      const a = front + sg * 0.55;
      stalk(g, [kp, [Math.sin(front + sg * 0.3) * 0.085, 0.37, Math.cos(front + sg * 0.3) * 0.08], [Math.sin(a) * 0.09, 0.33, Math.cos(a) * 0.085]], 0.005, 0.004, PAL.hemp, MAT_HAIR);
      stalk(g, [kp, [Math.sin(a) * 0.075, 0.31, Math.cos(a) * 0.07], [Math.sin(a + sg * 0.1) * 0.1, 0.265, Math.cos(a + sg * 0.1) * 0.094]], 0.005, 0.0035, PAL.hempDark, MAT_HAIR);
    }
    // the side seam: over-sewn in coarse thread
    const sa = front + 1.35;
    for (let k = 0; k < 9; k++) {
      const y = 0.03 + k * 0.028;
      const r = radiusAt(profile, y) + 0.003;
      g.slab(0.005, 0.016, 0.005, { color: PAL.linenDark, materialType: MAT_HAIR, pos: [Math.sin(sa) * r, y, Math.cos(sa) * r * 0.88], rot: [0, sa, 0.5], plumMask: 0.1 });
    }
    // spilled flour, and the scoop on it
    const sp = scr(0.03, 0.235);
    orb(g, [sp[0], 0.002, sp[2]], [0.14, 0.03, 0.095], {
      color: ITEM_PAL.flour,
      topColor: "#f7f1e2",
      materialType: MAT_EARTH,
      nu: 22,
      nv: 8,
      sit: 0,
      rot: [0, 0, 0],
      plumMask: 0.12,
      bump: (th, ph) => 0.22 * (ringNoise(th, 2, 0, 4) - 0.5) + 0.1 * (ringNoise(th, 5, ph * 4, 8) - 0.5),
    });
    const sc = pose([sp[0], 0.03, sp[2]], scrYaw(-1, 0.55), [0.2, 0, 0.12]);
    const SR = 0.04;
    const SL = 0.125;
    g.patch(
      10,
      6,
      (u, v, out) => {
        const al = lerp(-1.75, 1.75, u);
        // the mouth is cut back at a slant
        const z = v * SL * (1 - 0.3 * Math.abs(al) / 1.75);
        out.set(Math.sin(al) * SR * (1 - 0.12 * v), SR * (1 - Math.cos(al)) * (1 - 0.1 * v), z);
      },
      { color: PAL.ash, materialType: MAT_WOOD_Z, thickness: 0.007, innerColor: PAL.ashBright, pos: sc.pos, rot: sc.rot, plumMask: 0.2, paint: (u, v) => col(PAL.ash).lerp(col(PAL.oak), 0.4 * vnoise(u * 9, v * 2, 5)).lerp(FLOUR, smoothstep(0.5, 1, v) * 0.5), edgeBevel: 0.8 }
    );
    g.blob(sc.at([0, SR, 0]), [SR * 1.0, SR * 1.0, 0.008], { color: PAL.oak, topColor: PAL.ash, materialType: MAT_ORGANIC, segs: 10, rot: sc.rot, plumMask: 0.2 });
    g.rod(sc.at([0, SR * 0.9, -0.004]), sc.at([0, SR * 1.05, -0.105]), 0.0125, 0.0105, { color: PAL.ash, materialType: MAT_ORGANIC, plumMask: 0.2, sides: 7 });
    g.blob(sc.at([0, SR * 1.06, -0.11]), [0.016, 0.016, 0.014], { color: PAL.oak, topColor: PAL.ash, materialType: MAT_ORGANIC, segs: 7, plumMask: 0.2 });
    orb(g, [0, 0, 0], [SR * 0.82, 0.024, SL * 0.46], { pos: sc.at([0, SR * 0.62, SL * 0.5]), rot: sc.rot, color: ITEM_PAL.flour, topColor: "#f7f1e2", materialType: MAT_EARTH, nu: 12, nv: 8, plumMask: 0.12, bump: (th, ph) => 0.12 * (ringNoise(th, 3, ph * 3, 2) - 0.5) });
  },
};
