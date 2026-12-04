// Boots, wraps and greaves: the "feet" slot. The shin piece is in knee-bone space (the shin hangs from
// y +0.02 to -0.245, 0.144 x 0.148 in section, front toward +Z); the boot is in ankle-bone space (the
// sole's underside is y = SOLE_BOTTOM_Y, the foot runs from heel z -0.076 to toe z +0.128).
import * as THREE from "three";
import type { FootArmorId } from "@/components/rome-hud/combatCatalog";
import { BoneGeometryBuilder, FOOT_HEEL_Z, FOOT_TOE_Z, sampleRoundedRectContour, SOLE_BOTTOM_Y } from "../romanCharacterRig";
import {
  aimY,
  col,
  finishGeometry,
  GearSculptor,
  lerp,
  MAT_BRONZE,
  MAT_LEATHER,
  MAT_METAL,
  MAT_SKIN_CLAY,
  MAT_TEXTILE,
  PAL,
  smoothstep,
  toneHex,
  vnoise,
  type V3,
} from "./gearKit";

export interface FootArmorGeos {
  shinL: THREE.BufferGeometry;
  shinR: THREE.BufferGeometry;
  bootL: THREE.BufferGeometry;
  bootR: THREE.BufferGeometry;
}

const SHIN_HW = 0.072;
const SHIN_HD = 0.074;
function shinPoint(s: number, y: number, off: number): V3 {
  const [x, z, nx, nz] = sampleRoundedRectContour(s, SHIN_HW, SHIN_HD, 0.02);
  return [x + nx * off, y, z + nz * off];
}
function shinNormal(s: number): V3 {
  const [, , nx, nz] = sampleRoundedRectContour(s, SHIN_HW, SHIN_HD, 0.02);
  return [nx, 0, nz];
}

const FOOT_LEN = FOOT_TOE_Z - FOOT_HEEL_Z;
const FOOT_MID_Z = (FOOT_TOE_Z + FOOT_HEEL_Z) / 2;
const FOOT_HW = 0.078;
/** top of the civilian shoe the armour is laid over */
const SHOE_TOP = SOLE_BOTTOM_Y + 0.088;

/** A point on the shoe's upper: a goes from the outer welt (-1) over the instep (0) to the inner welt (+1). */
function archPoint(a: number, z: number, off: number): { p: V3; n: V3 } {
  const ang = a * 1.32;
  // lower toward the toe
  const toe = smoothstep(0.02, FOOT_TOE_Z, z);
  const top = SHOE_TOP - 0.03 * toe;
  const baseY = SOLE_BOTTOM_Y + 0.024;
  const hw = FOOT_HW * (1 - 0.1 * toe);
  const x = Math.sin(ang) * hw;
  const y = baseY + (top - baseY) * Math.pow(Math.max(0, Math.cos(ang)), 0.55);
  const nx = Math.sin(ang);
  const ny = Math.cos(ang) * 0.9 + 0.15;
  const nl = Math.hypot(nx, ny) || 1;
  return { p: [x + (nx / nl) * off, y + (ny / nl) * off, z], n: [nx / nl, ny / nl, 0] };
}

/** A strap over the foot at z, from welt to welt. */
function footStrap(g: GearSculptor, z: number, width: number, color: string, off = 0.004, lean = 0): void {
  const pts: V3[] = [];
  const n = 10;
  for (let i = 0; i <= n; i++) {
    const a = lerp(-1, 1, i / n);
    const q = archPoint(a, z + lean * (1 - Math.abs(a)), off).p;
    pts.push(q);
  }
  g.ribbon(pts, (t) => archPoint(lerp(-1, 1, t), z, 0).n, width, 0.0045, { color, materialType: MAT_LEATHER, plumMask: 0.6, samples: n, polyline: true, hemMudWear: 0.15 });
}

/** The layered, nailed sole of a marching boot, with the heads of its hobnails showing at the welt. */
function nailedSole(g: GearSculptor, color: string, nails: boolean): void {
  const h = 0.027;
  g.box(FOOT_HW * 2 + 0.014, h, FOOT_LEN + 0.02, 0.007, {
    color,
    topColor: toneHex(color, 0.04),
    bottomColor: PAL.leatherDark,
    materialType: MAT_LEATHER,
    pos: [0, SOLE_BOTTOM_Y + h / 2, FOOT_MID_Z],
    plumMask: 1,
    hemMudWear: 0.3,
    bottomHemMud: 0.5,
  });
  // the welt: a second, slightly smaller layer
  g.box(FOOT_HW * 2 + 0.006, 0.01, FOOT_LEN + 0.012, 0.004, { color: toneHex(color, -0.05), materialType: MAT_LEATHER, pos: [0, SOLE_BOTTOM_Y + h + 0.004, FOOT_MID_Z], plumMask: 1, hemMudWear: 0.2 });
  if (!nails) return;
  const hw = FOOT_HW + 0.0075;
  for (let i = 0; i < 7; i++) {
    const z = lerp(FOOT_HEEL_Z + 0.012, FOOT_TOE_Z - 0.012, i / 6);
    for (const sx of [-1, 1] as const) {
      g.rivet([sx * hw, SOLE_BOTTOM_Y + 0.011, z], [sx, 0, 0], 0.0046, { color: PAL.ironDark, topColor: PAL.iron, materialType: MAT_METAL, plumMask: 0.6 });
    }
  }
  for (const x of [-0.045, 0, 0.045]) {
    g.rivet([x, SOLE_BOTTOM_Y + 0.011, FOOT_TOE_Z + 0.0105], [0, 0, 1], 0.0046, { color: PAL.ironDark, topColor: PAL.iron, materialType: MAT_METAL, plumMask: 0.6 });
    g.rivet([x, SOLE_BOTTOM_Y + 0.011, FOOT_HEEL_Z - 0.0105], [0, 0, -1], 0.0046, { color: PAL.ironDark, topColor: PAL.iron, materialType: MAT_METAL, plumMask: 0.6 });
  }
}

/** A band of strap wound round the shin at height y (a full turn), each turn its own tone. */
function shinBand(g: GearSculptor, y: number, tilt: number, width: number, off: number, color: string, mat: number): void {
  const pts: V3[] = [];
  const n = 16;
  for (let i = 0; i <= n + 1; i++) {
    const s = i / n;
    pts.push(shinPoint(s, y + tilt * Math.sin(s * Math.PI * 2), off));
  }
  g.ribbon(pts, (t) => shinNormal((t * (n + 1)) / n), width, 0.0045, { color, materialType: mat, plumMask: 0.7, samples: n + 1, polyline: true, hemMudWear: 0.1 });
}

// --- caligae ----------------------------------------------------------------------------------------

/**
 * The wearer's own foot. Boots replace the civilian shoe (see `setWornGear`), so every boot brings the
 * foot with it: an open caliga shows it between the straps, a closed boot keeps it as a liner so no gap
 * in the hide ever shows daylight.
 */
function bareFoot(g: GearSculptor): void {
  g.patch(
    14,
    7,
    (u, v, out) => {
      const q = archPoint(lerp(-1, 1, u), lerp(FOOT_HEEL_Z + 0.006, FOOT_TOE_Z - 0.02, v), 0.0028);
      out.set(q.p[0], q.p[1], q.p[2]);
    },
    { color: PAL.skin, bottomColor: toneHex(PAL.skin, -0.06), materialType: MAT_SKIN_CLAY, plumMask: 0.5, brushStrength: 0.45, edgeBevel: 0.12 }
  );
  g.blob([0, SOLE_BOTTOM_Y + 0.058, FOOT_HEEL_Z + 0.024], [FOOT_HW * 0.95, 0.044, 0.03], { color: PAL.skin, materialType: MAT_SKIN_CLAY, segs: 10, plumMask: 0.5, brushStrength: 0.45 });
  // five toes, the great toe on the inside
  const toes: readonly [number, number][] = [
    [-0.052, 0.0135],
    [-0.027, 0.0125],
    [-0.004, 0.0125],
    [0.02, 0.013],
    [0.048, 0.017],
  ];
  for (const [x, r] of toes) {
    g.blob([x, SOLE_BOTTOM_Y + 0.043, FOOT_TOE_Z - 0.014 - Math.abs(x + 0.01) * 0.2], [r, r * 0.95, r * 1.5], { color: PAL.skin, topColor: toneHex(PAL.skin, 0.03), materialType: MAT_SKIN_CLAY, segs: 7, plumMask: 0.4, brushStrength: 0.45 });
  }
}

function buildCaligaBoot(g: GearSculptor, leather: string): void {
  nailedSole(g, PAL.leather, true);
  bareFoot(g);
  // the upper is one piece of hide cut into straps: a strip down the instep and bands across it
  const instep: V3[] = [];
  for (let i = 0; i <= 8; i++) {
    const z = lerp(FOOT_TOE_Z - 0.03, FOOT_HEEL_Z + 0.07, i / 8);
    instep.push(archPoint(0, z, 0.0075).p);
  }
  g.ribbon(instep, [0, 1, 0.1], 0.024, 0.0045, { color: toneHex(leather, 0.03), materialType: MAT_LEATHER, plumMask: 0.6, samples: 8, polyline: true });
  const zs = [FOOT_TOE_Z - 0.036, FOOT_TOE_Z - 0.072, FOOT_TOE_Z - 0.108, FOOT_TOE_Z - 0.144];
  zs.forEach((z, i) => footStrap(g, z, 0.0185, g.tone(leather, 0.035), 0.0055, i % 2 ? 0.006 : -0.004));
  // the toe is left open between the first band and the sole: a loop holds the big toe side
  g.cord([archPoint(-0.75, FOOT_TOE_Z - 0.012, 0.004).p, archPoint(0, FOOT_TOE_Z - 0.006, 0.004).p, archPoint(0.75, FOOT_TOE_Z - 0.012, 0.004).p], 0.0045, { color: leather, materialType: MAT_LEATHER, segs: 8, sides: 5, plumMask: 0.6 });
  // heel counter, cut with a window
  g.patch(
    12,
    3,
    (u, v, out) => {
      const a = lerp(-Math.PI * 0.62, Math.PI * 0.62, u);
      const r = FOOT_HW + 0.0045;
      const y = lerp(SOLE_BOTTOM_Y + 0.03, SHOE_TOP + 0.012, v);
      out.set(Math.sin(a) * r, y, FOOT_HEEL_Z + 0.03 - Math.cos(a) * 0.036);
    },
    { color: leather, topColor: toneHex(leather, 0.04), materialType: MAT_LEATHER, thickness: 0.0045, flip: true, plumMask: 0.6, edgeBevel: 0.7, edgeWidth: 0.2, hemMudWear: 0.15 }
  );
}

function buildCaligaShin(g: GearSculptor, leather: string): void {
  // the straps are drawn up and wound twice round the ankle, then tied in front
  shinBand(g, -0.236, 0.006, 0.02, 0.004, g.tone(leather, 0.03), MAT_LEATHER);
  shinBand(g, -0.208, -0.008, 0.018, 0.0045, g.tone(leather, 0.03), MAT_LEATHER);
  shinBand(g, -0.182, 0.005, 0.016, 0.004, g.tone(leather, 0.03), MAT_LEATHER);
  // lacing crossing up the front between the turns
  for (const [ya, yb] of [
    [-0.236, -0.208],
    [-0.208, -0.182],
  ] as const) {
    for (const sx of [-1, 1] as const) {
      g.rod(shinPoint(sx * 0.07, ya, 0.0075), shinPoint(-sx * 0.07, yb, 0.0075), 0.0026, 0.0026, { color: PAL.leatherDark, materialType: MAT_LEATHER, plumMask: 0.6, sides: 4 });
    }
  }
  const knot = shinPoint(0, -0.176, 0.0095);
  g.blob(knot, [0.0085, 0.007, 0.006], { color: toneHex(leather, 0.05), materialType: MAT_LEATHER, segs: 6, plumMask: 0.5 });
  for (const sx of [-1, 1] as const) {
    g.cord([knot, [knot[0] + sx * 0.018, knot[1] + 0.004, knot[2] + 0.003], [knot[0] + sx * 0.022, knot[1] - 0.022, knot[2] + 0.004]], (t) => lerp(0.0032, 0.0022, t), { color: PAL.leatherDark, materialType: MAT_LEATHER, segs: 6, sides: 4, plumMask: 0.5 });
  }
}

// --- shin wraps over rawhide boots ------------------------------------------------------------------

function buildPeroBoot(g: GearSculptor): void {
  nailedSole(g, PAL.rawhide, false);
  bareFoot(g);
  // a soft boot of one piece of rawhide, gathered by a thong along the instep
  g.patch(
    18,
    8,
    (u, v, out) => {
      const a = lerp(-1, 1, u);
      const z = lerp(FOOT_HEEL_Z + 0.004, FOOT_TOE_Z + 0.004, v);
      const q = archPoint(a, z, 0.006 + 0.0025 * Math.sin(v * 21 + a * 5) * (1 - Math.abs(a)));
      out.set(q.p[0], q.p[1] + 0.006 * smoothstep(0.35, 0, v), q.p[2]);
    },
    { color: PAL.rawhide, topColor: toneHex(PAL.rawhide, 0.05), bottomColor: PAL.leather, materialType: MAT_LEATHER, thickness: 0.005, innerColor: PAL.leatherDark, plumMask: 0.9, edgeBevel: 0.4, hemMudWear: 0.25, bottomHemMud: 0.4, crease: (u, v) => -0.4 * (1 - smoothstep(0, 0.08, Math.abs(u - 0.5))) * smoothstep(0.15, 0.4, v) }
  );
  // toe and heel closed
  g.blob([0, SOLE_BOTTOM_Y + 0.05, FOOT_TOE_Z - 0.012], [FOOT_HW * 0.94, 0.034, 0.03], { color: PAL.rawhide, materialType: MAT_LEATHER, segs: 10, plumMask: 0.9, hemMudWear: 0.3 });
  g.blob([0, SOLE_BOTTOM_Y + 0.062, FOOT_HEEL_Z + 0.022], [FOOT_HW * 0.97, 0.05, 0.034], { color: PAL.rawhide, materialType: MAT_LEATHER, segs: 10, plumMask: 0.9, hemMudWear: 0.25 });
  // the gathering thong, stitch by stitch
  for (let i = 0; i < 6; i++) {
    const z = lerp(FOOT_TOE_Z - 0.04, FOOT_HEEL_Z + 0.075, i / 5);
    const a = archPoint(-0.2, z, 0.0095).p;
    const b = archPoint(0.2, z + 0.012, 0.0095).p;
    g.rod(a, b, 0.0028, 0.0028, { color: PAL.leatherDark, materialType: MAT_LEATHER, plumMask: 0.6, sides: 4 });
  }
}

function buildWrapShin(g: GearSculptor): void {
  // a strip of undyed wool wound up the leg from the ankle, each turn lapping the last, tied below the knee
  const turns = 8;
  for (let k = 0; k < turns; k++) {
    const y = lerp(-0.232, -0.012, k / (turns - 1));
    shinBand(g, y, 0.009, 0.036, 0.005 + (k % 2) * 0.0012, g.tone(k % 3 === 0 ? PAL.wool : PAL.linen, 0.035), MAT_TEXTILE);
  }
  // cross-gartering in thin hide over the wraps
  for (let k = 0; k < 4; k++) {
    const ya = lerp(-0.225, -0.03, k / 4);
    const yb = lerp(-0.225, -0.03, (k + 1) / 4);
    for (const sx of [-1, 1] as const) {
      const pts: V3[] = [];
      for (let i = 0; i <= 8; i++) pts.push(shinPoint(sx * lerp(-0.16, 0.16, i / 8), lerp(ya, yb, i / 8), 0.0115));
      g.cord(pts, 0.003, { color: PAL.leather, materialType: MAT_LEATHER, segs: 10, sides: 4, plumMask: 0.6 });
    }
  }
  const knot = shinPoint(0.06, -0.012, 0.013);
  g.blob(knot, [0.009, 0.0075, 0.0065], { color: PAL.leatherLight, materialType: MAT_LEATHER, segs: 6, plumMask: 0.4 });
  for (const d of [-1, 1] as const) {
    g.cord([knot, [knot[0] + d * 0.016, knot[1] - 0.012, knot[2] + 0.004], [knot[0] + d * 0.02, knot[1] - 0.04, knot[2] + 0.003]], (t) => lerp(0.0032, 0.0022, t), { color: PAL.leather, materialType: MAT_LEATHER, segs: 6, sides: 4, plumMask: 0.4 });
  }
  // the boot's cuff folded down over the ankle
  for (const [y, off] of [
    [-0.238, 0.009],
    [-0.226, 0.0115],
  ] as const) {
    shinBand(g, y, 0.003, 0.022, off, g.tone(PAL.rawhide, 0.03), MAT_LEATHER);
  }
}

// --- greaves ----------------------------------------------------------------------------------------

interface GreaveSpec {
  color: string;
  bright: string;
  dark: string;
  mat: number;
  lining: string;
  strap: string;
  edge: string;
  edgeBright: string;
  /** embossed knee boss and calf lines (the champion's pair) */
  embossed: boolean;
}

function buildGreave(g: GearSculptor, o: GreaveSpec): void {
  const yBot = -0.236;
  const yTop = 0.058;
  const half = 0.3; // how far round the leg the plate reaches from the front, in contour units
  const BASE = col(o.color);
  const BRIGHT = col(o.bright);
  const DARK = col(o.dark);
  const shell = (u: number, v: number): number => {
    const a = (u - 0.5) * 2; // -1..1 across the plate
    const y = lerp(yBot, yTop, v);
    // a sharp medial ridge, the swell of the calf, the dome of the knee, and flared lips top and bottom
    let e = 0.0115 + 0.009 * Math.exp(-Math.pow(a / 0.13, 2)) * (1 - smoothstep(0.78, 0.9, v));
    e += 0.008 * Math.exp(-Math.pow((y + 0.08) / 0.07, 2)) * (1 - 0.6 * Math.exp(-Math.pow(a / 0.5, 2)));
    e += 0.02 * Math.exp(-Math.pow((y - 0.014) / 0.03, 2)) * Math.exp(-Math.pow(a / 0.5, 2));
    // drawn in above the ankle
    e -= 0.004 * Math.exp(-Math.pow((y + 0.2) / 0.03, 2));
    e += 0.006 * smoothstep(0.1, 0, v) + 0.004 * smoothstep(0.93, 1, v);
    if (o.embossed) {
      // muscle lines either side of the shin bone
      e += 0.0028 * Math.exp(-Math.pow((Math.abs(a) - 0.5) / 0.09, 2)) * smoothstep(0.1, 0.25, v) * (1 - smoothstep(0.6, 0.72, v));
    }
    return e;
  };
  // the plate narrows toward the ankle and its top is cut round over the knee
  const span = (v: number): number => half * lerp(0.82, 1, smoothstep(0, 0.4, v));
  const top = (u: number): number => yTop - 0.03 * Math.pow(Math.abs(u - 0.5) * 2, 2.2);
  g.patch(
    16,
    16,
    (u, v, out) => {
      const s = (u - 0.5) * 2 * span(v);
      const y = lerp(yBot, top(u), v);
      const q = shinPoint(s, y, shell(u, v));
      out.set(q[0], q[1], q[2]);
    },
    {
      color: o.color,
      materialType: o.mat,
      thickness: 0.005,
      innerColor: o.lining,
      plumMask: 0.2,
      brushStrength: 0.6,
      edgeBevel: 0.95,
      edgeWidth: 0.07,
      hemMudWear: 0.05,
      paint: (u, v) => {
        const a = Math.abs(u - 0.5) * 2;
        return BASE.clone()
          .lerp(BRIGHT, Math.exp(-Math.pow(a / 0.2, 2)) * 0.45 + vnoise(u * 6, v * 9, 4) * 0.18)
          .lerp(DARK, smoothstep(0.55, 1, a) * 0.3 + smoothstep(0.2, 0, v) * 0.25);
      },
      crease: (u, v) => {
        const e = shell(u, v);
        const around = Math.max(shell(u + 0.06, v), shell(u - 0.06, v), shell(u, v + 0.05), shell(u, v - 0.05));
        return -Math.min(0.7, Math.max(0, (around - e) * 130));
      },
    }
  );
  // the padded lining rolls out at the knee and the ankle so the edge cannot bite
  for (const [v, r] of [
    [0.985, 0.0068],
    [0.012, 0.0062],
  ] as const) {
    const pts: V3[] = [];
    for (let i = 0; i <= 16; i++) {
      const u = i / 16;
      const s = (u - 0.5) * 2 * span(v);
      pts.push(shinPoint(s, lerp(yBot, top(u), v) + (v > 0.5 ? 0.003 : -0.003), shell(u, v) - 0.0055));
    }
    g.cord(pts, r, { color: o.lining, bottomColor: toneHex(o.lining, -0.08), materialType: MAT_TEXTILE, segs: 32, sides: 6, plumMask: 0.6 });
  }
  // a rolled edge all round the plate
  const rim: V3[] = [];
  const rimAt = (u: number, v: number): V3 => {
    const s = (u - 0.5) * 2 * span(v);
    return shinPoint(s, lerp(yBot, top(u), v), shell(u, v) + 0.0005);
  };
  for (let i = 0; i <= 10; i++) rim.push(rimAt(0, i / 10));
  for (let i = 1; i <= 12; i++) rim.push(rimAt(i / 12, 1));
  for (let i = 9; i >= 0; i--) rim.push(rimAt(1, i / 10));
  for (let i = 11; i >= 0; i--) rim.push(rimAt(i / 12, 0));
  g.cord(rim, 0.0042, { color: o.edge, topColor: o.edgeBright, materialType: MAT_BRONZE, segs: 56, sides: 4, plumMask: 0.2, bevelBoost: 1.3 });
  // a row of small rivets up each edge holds the lining
  for (const side of [0.04, 0.96]) {
    for (let k = 0; k < 6; k++) {
      const v = lerp(0.1, 0.86, k / 5);
      const s = (side - 0.5) * 2 * span(v);
      g.rivet(shinPoint(s, lerp(yBot, top(side), v), shell(side, v) + 0.001), shinNormal(s), 0.0034, { color: o.edgeBright, materialType: MAT_BRONZE, plumMask: 0.3 });
    }
  }
  if (o.embossed) {
    // the knee boss: a rosette in a ring of petals
    const kp = shinPoint(0, 0.016, shell(0.5, 0.86) + 0.002);
    g.lathe(
      [
        [0.03, 0],
        [0.029, 0.004],
        [0.02, 0.006],
        [0.017, 0.011],
        [0.008, 0.015],
        [0, 0.016],
      ],
      12,
      { color: o.edge, topColor: o.edgeBright, bottomColor: o.dark, materialType: MAT_BRONZE, pos: kp, rot: aimY([0, 0.15, 1]), plumMask: 0.2, bevelBoost: 1.3, bottomCreaseAO: 0.5 }
    );
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      g.rivet([kp[0] + Math.cos(a) * 0.024, kp[1] + Math.sin(a) * 0.024, kp[2] + 0.003], [0, 0.15, 1], 0.004, { color: o.edgeBright, materialType: MAT_BRONZE, plumMask: 0.2 });
    }
  }
  // three straps round the calf, each with its buckle on the outside
  for (const y of [-0.2, -0.105, -0.02]) {
    const v = (y - yBot) / (yTop - yBot);
    const sp = span(v);
    const pts: V3[] = [];
    for (let i = 0; i <= 14; i++) pts.push(shinPoint(lerp(sp - 0.02, 1 - sp + 0.02, i / 14), y, 0.006));
    g.ribbon(pts, (t) => shinNormal(lerp(sp - 0.02, 1 - sp + 0.02, t)), 0.018, 0.0045, { color: o.strap, materialType: MAT_LEATHER, plumMask: 0.6, samples: 14, polyline: true });
    const bs = sp + 0.05;
    const bn = shinNormal(bs);
    g.buckle(shinPoint(bs, y, 0.0115), bn, [bn[2], 0, -bn[0]], 0.022, { color: o.edge, topColor: o.edgeBright });
    // the strap is riveted to the plate's edge
    g.rivet(shinPoint(sp - 0.04, y, shell(0.5 + (sp - 0.04) / (2 * sp), v) + 0.001), shinNormal(sp - 0.04), 0.0048, { color: o.edgeBright, materialType: MAT_BRONZE, plumMask: 0.3 });
    g.rivet(shinPoint(-(sp - 0.04), y, shell(0.5 - (sp - 0.04) / (2 * sp), v) + 0.001), shinNormal(-(sp - 0.04)), 0.0048, { color: o.edgeBright, materialType: MAT_BRONZE, plumMask: 0.3 });
  }
}

/** The officer's closed boot: soft dyed hide, laced up the front, with a gilt crescent at the ankle. */
function buildOfficerBoot(g: GearSculptor): void {
  nailedSole(g, PAL.leatherDark, false);
  bareFoot(g);
  const hide = PAL.madderDark;
  g.patch(
    18,
    8,
    (u, v, out) => {
      const a = lerp(-1, 1, u);
      const z = lerp(FOOT_HEEL_Z + 0.004, FOOT_TOE_Z + 0.004, v);
      const q = archPoint(a, z, 0.0065);
      out.set(q.p[0], q.p[1] + 0.008 * smoothstep(0.35, 0, v), q.p[2]);
    },
    { color: hide, topColor: PAL.madder, bottomColor: PAL.tyrianDark, materialType: MAT_LEATHER, thickness: 0.005, innerColor: PAL.leatherDark, plumMask: 0.9, edgeBevel: 0.5, hemMudWear: 0.15, bottomHemMud: 0.3 }
  );
  g.blob([0, SOLE_BOTTOM_Y + 0.05, FOOT_TOE_Z - 0.012], [FOOT_HW * 0.95, 0.034, 0.03], { color: hide, topColor: PAL.madder, materialType: MAT_LEATHER, segs: 10, plumMask: 0.9, hemMudWear: 0.2 });
  g.blob([0, SOLE_BOTTOM_Y + 0.064, FOOT_HEEL_Z + 0.022], [FOOT_HW * 0.98, 0.052, 0.034], { color: hide, materialType: MAT_LEATHER, segs: 10, plumMask: 0.9, hemMudWear: 0.2 });
  // lacing over a tongue
  for (let i = 0; i < 5; i++) {
    const z = lerp(FOOT_TOE_Z - 0.05, FOOT_HEEL_Z + 0.08, i / 4);
    for (const sx of [-1, 1] as const) {
      g.rod(archPoint(sx * 0.24, z, 0.0098).p, archPoint(-sx * 0.24, z + 0.016, 0.0098).p, 0.0026, 0.0026, { color: PAL.blackened, materialType: MAT_LEATHER, plumMask: 0.6, sides: 4 });
      g.rivet(archPoint(sx * 0.27, z, 0.0085).p, archPoint(sx * 0.27, z, 0).n, 0.0032, { color: PAL.giltBright, materialType: MAT_BRONZE, plumMask: 0.3 });
    }
  }
}

export function buildFootArmorGeometries(id: FootArmorId): FootArmorGeos {
  const make = (side: 1 | -1): { shin: THREE.BufferGeometry; boot: THREE.BufferGeometry } => {
    const bS = new BoneGeometryBuilder(0.32);
    const bB = new BoneGeometryBuilder(0.065);
    const seed = id.length * 7 + id.charCodeAt(2) + (side > 0 ? 0 : 50);
    const gS = new GearSculptor(bS, seed);
    const gB = new GearSculptor(bB, seed + 1);
    switch (id) {
      case "caligae":
        buildCaligaBoot(gB, PAL.leather);
        buildCaligaShin(gS, PAL.leather);
        break;
      case "fasciae_perones":
        buildPeroBoot(gB);
        buildWrapShin(gS);
        break;
      case "ocreae_ferreae":
        buildCaligaBoot(gB, PAL.leatherDark);
        buildGreave(gS, { color: PAL.iron, bright: PAL.ironBright, dark: PAL.ironDark, mat: MAT_METAL, lining: PAL.felt, strap: PAL.leatherDark, edge: PAL.brass, edgeBright: PAL.brassBright, embossed: false });
        break;
      case "ocreae_aureae":
        buildOfficerBoot(gB);
        // gilt over a whole plate came out a yellow sheet under the game's grade: old gold on the plate, bright gilt kept for its rim
        buildGreave(gS, { color: "#b0955e", bright: "#cdb98c", dark: PAL.bronzeDark, mat: MAT_BRONZE, lining: PAL.madder, strap: PAL.tyrianDark, edge: PAL.gilt, edgeBright: PAL.giltBright, embossed: true });
        break;
    }
    return { shin: finishGeometry(bS, `Shin_${id}`), boot: finishGeometry(bB, `Boot_${id}`) };
  };
  const l = make(1);
  const r = make(-1);
  return { shinL: l.shin, shinR: r.shin, bootL: l.boot, bootR: r.boot };
}
