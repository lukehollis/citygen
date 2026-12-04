// The eleven weapons, in right-hand space: the grip lies along Z through the fist at the origin, the
// blade or head points to +Z, a blade's edges are up and down (±Y) and its flats face ±X.
import * as THREE from "three";
import type { WeaponId } from "@/components/rome-hud/combatCatalog";
import { BoneGeometryBuilder } from "../romanCharacterRig";
import {
  clamp,
  col,
  finishGeometry,
  GearSculptor,
  lerp,
  MAT_BRONZE,
  MAT_HAIR,
  MAT_LEATHER,
  MAT_METAL,
  MAT_ORGANIC,
  MAT_TEXTILE,
  MAT_WOOD_Z,
  PAL,
  shaftProfile,
  smoothstep,
  vnoise,
  type V3,
} from "./gearKit";

const HALF_PI = Math.PI * 0.5;
/** a taper that can never go negative at the very tip (floating point puts 1 - x a hair below zero) */
const ppow = (x: number, p: number): number => Math.pow(Math.max(0, x), p);
/** lathe axis (+Y) laid along the weapon (+Z) */
const ALONG_Z: V3 = [HALF_PI, 0, 0];

const STEEL = col(PAL.steel);
const STEEL_BRIGHT = col(PAL.steelBright);
const IRON_DARK = col(PAL.ironDark);

/** Steel that is dark with forge scale by the guard, ground bright toward the edges and the point. */
function steelPaint(t: number, w: number): THREE.Color {
  const edge = Math.abs(w);
  const c = STEEL.clone().lerp(STEEL_BRIGHT, smoothstep(0.35, 1.0, edge) * 0.6 + smoothstep(0.75, 1.0, t) * 0.25);
  return c.lerp(IRON_DARK, (1 - smoothstep(0.0, 0.12, t)) * 0.45);
}

/** The hilt of a legionary sword: turned pommel, ribbed grip, oval guard with its brass plate. */
function swordHilt(
  g: GearSculptor,
  o: {
    pommelR: number;
    pommel: string;
    pommelMat: number;
    grip: string;
    gripShade: string;
    gripMat: number;
    guard: string;
    guardMat: number;
    guardHalfY: number;
    ridges: number;
    plate: string;
  }
): number {
  // peen button and washer behind the pommel
  g.lathe(
    [
      [0, -0.012],
      [0.009, -0.011],
      [0.011, -0.004],
      [0.007, 0.002],
      [0, 0.002],
    ],
    8,
    { color: PAL.brass, topColor: PAL.brassBright, materialType: MAT_BRONZE, pos: [0, 0, -0.108 - o.pommelR * 0.92], rot: ALONG_Z, bevelBoost: 1.4, plumMask: 0.1 }
  );
  // pommel: a turned ball, a little flattened, with a waist line
  const pr = o.pommelR;
  g.lathe(
    [
      [0, -pr * 0.96],
      [pr * 0.55, -pr * 0.84],
      [pr * 0.9, -pr * 0.46],
      [pr, -0.002],
      [pr * 0.97, 0.004],
      [pr * 0.9, pr * 0.46],
      [pr * 0.6, pr * 0.82],
      [pr * 0.34, pr * 0.94],
      [0, pr * 0.96],
    ],
    14,
    { color: o.pommel, topColor: o.pommel, bottomColor: o.pommel, materialType: o.pommelMat, pos: [0, 0, -0.108], rot: ALONG_Z, scale: [0.9, 1, 1.08], bevelBoost: 1.1, plumMask: 0.15, bottomCreaseAO: 0.2 }
  );
  // brass collar between pommel and grip
  g.lathe(
    [
      [0.013, -0.004],
      [0.02, -0.003],
      [0.021, 0.003],
      [0.013, 0.004],
    ],
    10,
    { color: PAL.brass, topColor: PAL.brassBright, materialType: MAT_BRONZE, pos: [0, 0, -0.078], rot: ALONG_Z, bevelBoost: 1.4, plumMask: 0.1 }
  );
  // grip: finger ridges, eight-sided like the bone and box-wood originals
  const gp: [number, number][] = [[0.0135, -0.076]];
  const n = o.ridges;
  for (let i = 0; i < n; i++) {
    const z0 = lerp(-0.074, 0.054, i / n);
    const z1 = lerp(-0.074, 0.054, (i + 1) / n);
    gp.push([0.0148, z0 + 0.002], [0.0192, lerp(z0, z1, 0.5)], [0.0148, z1 - 0.002]);
  }
  gp.push([0.0135, 0.056]);
  g.lathe(gp, 8, { color: o.grip, topColor: o.grip, bottomColor: o.gripShade, materialType: o.gripMat, pos: [0, 0, 0], rot: ALONG_Z, scale: [0.88, 1, 1.12], bevelBoost: 1.25, plumMask: 0.12, brushStrength: 0.7 });
  // guard: a half-oval block, wide across the edges, flat toward the blade
  const gh = o.guardHalfY;
  g.lathe(
    [
      [0, -0.02],
      [gh * 0.62, -0.019],
      [gh * 0.9, -0.011],
      [gh, 0.0],
      [gh, 0.012],
      [gh * 0.96, 0.017],
      [0, 0.017],
    ],
    16,
    { color: o.guard, topColor: o.guard, bottomColor: o.guard, materialType: o.guardMat, pos: [0, 0, 0.078], rot: ALONG_Z, scale: [0.5, 1, 1], bevelBoost: 1.2, plumMask: 0.15, bottomCreaseAO: 0.25 }
  );
  // the brass guard plate the blade's shoulders bear on, with its two rivets
  g.lathe(
    [
      [0, 0],
      [gh * 0.86, 0],
      [gh * 0.88, 0.0045],
      [0, 0.0045],
    ],
    16,
    { color: o.plate, topColor: PAL.brassBright, materialType: MAT_BRONZE, pos: [0, 0, 0.095], rot: ALONG_Z, scale: [0.46, 1, 1], bevelBoost: 1.5, plumMask: 0.1 }
  );
  return 0.098;
}

function buildSword(g: GearSculptor, id: "gladius_pompeii" | "gladius_hispaniensis" | "spatha" | "rudis"): void {
  if (id === "rudis") {
    // The wooden training sword: one billet of ash, the blade left thick, the grip bound in cord.
    g.lathe(
      [
        [0, -0.03],
        [0.02, -0.026],
        [0.029, -0.008],
        [0.027, 0.012],
        [0.016, 0.026],
        [0, 0.028],
      ],
      10,
      { color: PAL.oak, topColor: PAL.ash, materialType: MAT_WOOD_Z, pos: [0, 0, -0.104], rot: ALONG_Z, scale: [0.86, 1, 1.05], plumMask: 0.15 }
    );
    // hemp cord whipped round the grip, turn by turn
    const turns = 15;
    const gp: [number, number][] = [[0.014, -0.076]];
    for (let i = 0; i < turns; i++) {
      const z = lerp(-0.074, 0.054, (i + 0.5) / turns);
      gp.push([0.0165, z - 0.0034], [0.0196, z], [0.0165, z + 0.0034]);
    }
    gp.push([0.014, 0.056]);
    g.lathe(gp, 9, { color: PAL.hemp, topColor: PAL.hemp, bottomColor: PAL.hempDark, materialType: MAT_ORGANIC, pos: [0, 0, 0], rot: ALONG_Z, bevelBoost: 1.3, plumMask: 0.12 });
    // the cord's tail tucked under and hanging
    g.cord(
      [
        [0.012, -0.012, -0.07],
        [0.02, -0.03, -0.074],
        [0.016, -0.055, -0.068],
      ],
      0.0036,
      { color: PAL.hempDark, materialType: MAT_ORGANIC, plumMask: 0.1 }
    );
    // guard carved from the same billet
    g.lathe(
      [
        [0, -0.016],
        [0.034, -0.015],
        [0.05, -0.006],
        [0.052, 0.006],
        [0.044, 0.014],
        [0, 0.015],
      ],
      14,
      { color: PAL.oak, topColor: PAL.ash, materialType: MAT_WOOD_Z, pos: [0, 0, 0.076], rot: ALONG_Z, scale: [0.5, 1, 1], plumMask: 0.15 }
    );
    // the blade: a thick lozenge, edges dented where it has met shields
    const ASH = col(PAL.ash);
    const ASH_B = col(PAL.ashBright);
    const OAK = col(PAL.oakDark);
    g.straightBlade(
      0.088,
      0.5,
      (t) => {
        const body = t < 0.8 ? 0.034 : 0.034 * ppow(1 - (t - 0.8) / 0.2, 0.7);
        const dent = smoothstep(0.62, 0.9, vnoise(t * 19, 3.1, 7)) * 0.0045 * (t > 0.2 ? 1 : 0);
        return Math.max(0.002, body - dent);
      },
      (t) => lerp(0.0125, 0.008, t) * (t < 0.92 ? 1 : (1 - t) / 0.08 + 0.2),
      "lozenge",
      {
        color: PAL.ash,
        materialType: MAT_WOOD_Z,
        segs: 22,
        edgeBevel: 0.55,
        plumMask: 0.12,
        paint: (t, w) => ASH.clone().lerp(ASH_B, smoothstep(0.5, 1, Math.abs(w)) * 0.7).lerp(OAK, (1 - smoothstep(0, 0.18, t)) * 0.5),
      }
    );
    return;
  }

  const isSpatha = id === "spatha";
  const isHisp = id === "gladius_hispaniensis";
  const z0 = swordHilt(
    g,
    isSpatha
      ? { pommelR: 0.029, pommel: PAL.bone, pommelMat: MAT_ORGANIC, grip: PAL.bone, gripShade: PAL.boneShade, gripMat: MAT_ORGANIC, guard: PAL.bone, guardMat: MAT_ORGANIC, guardHalfY: 0.05, ridges: 4, plate: PAL.gilt }
      : isHisp
        ? { pommelR: 0.031, pommel: PAL.oak, pommelMat: MAT_WOOD_Z, grip: PAL.ash, gripShade: PAL.oak, gripMat: MAT_WOOD_Z, guard: PAL.oak, guardMat: MAT_WOOD_Z, guardHalfY: 0.056, ridges: 3, plate: PAL.bronze }
        : { pommelR: 0.033, pommel: PAL.walnut, pommelMat: MAT_WOOD_Z, grip: PAL.bone, gripShade: PAL.boneShade, gripMat: MAT_ORGANIC, guard: PAL.walnut, guardMat: MAT_WOOD_Z, guardHalfY: 0.058, ridges: 4, plate: PAL.brass }
  );
  if (isHisp) {
    // bronze bands on the grip of the older Spanish sword
    for (const z of [-0.03, 0.012]) {
      g.lathe(
        [
          [0.017, -0.004],
          [0.0215, -0.003],
          [0.0215, 0.003],
          [0.017, 0.004],
        ],
        8,
        { color: PAL.bronze, topColor: PAL.bronzeBright, materialType: MAT_BRONZE, pos: [0, 0, z], rot: ALONG_Z, scale: [0.88, 1, 1.12], bevelBoost: 1.4, plumMask: 0.1 }
      );
    }
  }
  if (isSpatha) {
    // gilt wire on the grip and a garnet-red stud on the pommel
    g.lathe(
      [
        [0.016, -0.0025],
        [0.0205, 0],
        [0.016, 0.0025],
      ],
      8,
      { color: PAL.gilt, topColor: PAL.giltBright, materialType: MAT_BRONZE, pos: [0, 0, -0.01], rot: ALONG_Z, scale: [0.88, 1, 1.12], plumMask: 0.1 }
    );
    for (const sx of [-1, 1] as const) {
      g.rivet([sx * 0.026, 0, -0.108], [sx, 0, 0], 0.007, { color: PAL.madder, topColor: PAL.madderBright, plumMask: 0.1 });
    }
  }
  const len = isSpatha ? 0.76 : isHisp ? 0.58 : 0.5;
  const halfW = (t: number): number => {
    // hand-ground: the edges are never ruled
    const wob = 1 + (vnoise(t * 7, id.length, 3) - 0.5) * 0.035;
    if (isHisp) {
      const waist = 0.0345 - 0.0055 * Math.sin(Math.PI * clamp(t / 0.52, 0, 1)) + 0.0045 * smoothstep(0.3, 0.6, t);
      const tip = t < 0.62 ? 1 : ppow(1 - (t - 0.62) / 0.38, 0.8);
      return Math.max(0.0012, waist * tip * wob);
    }
    if (isSpatha) {
      const body = lerp(0.0285, 0.025, t);
      const tip = t < 0.86 ? 1 : ppow(1 - (t - 0.86) / 0.14, 0.62);
      return Math.max(0.0012, body * tip * wob);
    }
    const tip = t < 0.74 ? 1 : ppow(1 - (t - 0.74) / 0.26, 0.9);
    return Math.max(0.0012, 0.0365 * tip * wob);
  };
  const halfT = (t: number): number => lerp(isSpatha ? 0.0088 : 0.0105, 0.006, t) * (t < 0.94 ? 1 : (1 - t) / 0.06 * 0.8 + 0.2);
  g.straightBlade(z0, len, halfW, halfT, isSpatha ? "fuller" : isHisp ? "midrib" : "lozenge", {
    color: PAL.steel,
    materialType: MAT_METAL,
    segs: isSpatha ? 26 : 20,
    edgeBevel: 1.0,
    plumMask: 0.1,
    brushStrength: 0.5,
    paint: steelPaint,
    creaseAlong: (t) => -(1 - smoothstep(0, 0.1, t)) * 0.5,
  });
}

function buildPugio(g: GearSculptor): void {
  // The soldier's dagger: a broad waisted blade with a strong rib, and a flat riveted iron hilt.
  const IRON = PAL.iron;
  // D-shaped pommel plate
  g.lathe(
    [
      [0, -0.0075],
      [0.029, -0.0075],
      [0.0325, 0],
      [0.029, 0.0075],
      [0, 0.0075],
    ],
    16,
    { color: IRON, topColor: PAL.ironBright, materialType: MAT_METAL, pos: [0, 0, -0.096], rot: [0, 0, HALF_PI], scale: [1, 1, 0.56], bevelBoost: 1.3, plumMask: 0.1 }
  );
  // grip: a flat bar with the round swelling in the middle
  g.lathe(
    [
      [0.012, -0.08],
      [0.013, -0.03],
      [0.0205, -0.014],
      [0.0225, 0],
      [0.0205, 0.014],
      [0.013, 0.03],
      [0.012, 0.058],
    ],
    10,
    { color: IRON, topColor: PAL.ironBright, bottomColor: PAL.ironDark, materialType: MAT_METAL, pos: [0, 0, -0.012], rot: ALONG_Z, scale: [0.6, 1, 1.25], bevelBoost: 1.3, plumMask: 0.1 }
  );
  // cross guard, straight and short
  g.box(0.018, 0.088, 0.016, 0.004, { color: IRON, topColor: PAL.ironBright, materialType: MAT_METAL, pos: [0, 0, 0.062], bevelBoost: 1.35, plumMask: 0.1 });
  // brass rivets through pommel, swelling and guard, on both faces, and a red enamel boss
  for (const sx of [-1, 1] as const) {
    for (const [y, z] of [
      [0.017, -0.096],
      [-0.017, -0.096],
      [0.03, 0.062],
      [-0.03, 0.062],
    ] as const) {
      g.rivet([sx * 0.0088, y, z], [sx, 0, 0], 0.0048, { color: PAL.brass, topColor: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.1 });
    }
    g.rivet([sx * 0.0112, 0, -0.012], [sx, 0, 0], 0.0075, { color: PAL.madder, topColor: PAL.madderBright, plumMask: 0.1, height: 0.004 });
  }
  g.straightBlade(
    0.07,
    0.25,
    (t) => {
      const body = 0.04 - 0.008 * Math.sin(Math.PI * clamp(t / 0.46, 0, 1)) + 0.004 * smoothstep(0.25, 0.52, t);
      const tip = t < 0.5 ? 1 : ppow(1 - (t - 0.5) / 0.5, 0.92);
      return Math.max(0.001, body * tip);
    },
    (t) => lerp(0.0105, 0.0055, t) * (t < 0.93 ? 1 : (1 - t) / 0.07 * 0.8 + 0.2),
    "midrib",
    { color: PAL.steel, materialType: MAT_METAL, segs: 18, plumMask: 0.1, brushStrength: 0.5, paint: steelPaint, creaseAlong: (t) => -(1 - smoothstep(0, 0.12, t)) * 0.5 }
  );
}

/** A hand-turned ash shaft along Z with its grain, from z0 to z1. */
function shaft(g: GearSculptor, z0: number, z1: number, r: number, seed: number, color: string = PAL.ash): void {
  g.lathe(shaftProfile(z0, z1, r, seed, 14, 0.05), 9, {
    color,
    topColor: color,
    bottomColor: PAL.oak,
    materialType: MAT_WOOD_Z,
    pos: [0, 0, 0],
    rot: ALONG_Z,
    plumMask: 0.12,
    bevelBoost: 0.6,
  });
}

/** A hide grip whipped round a shaft where the hand takes it, with its thong ends. */
function gripWrap(g: GearSculptor, z0: number, z1: number, r: number, color: string = PAL.leather): void {
  const turns = Math.max(4, Math.round((z1 - z0) / 0.014));
  const gp: [number, number][] = [[r, z0]];
  for (let i = 0; i < turns; i++) {
    const z = lerp(z0, z1, (i + 0.5) / turns);
    const h = (z1 - z0) / turns / 2;
    gp.push([r + 0.0012, z - h * 0.85], [r + 0.0042, z], [r + 0.0012, z + h * 0.85]);
  }
  gp.push([r, z1]);
  g.lathe(gp, 9, { color, topColor: PAL.leatherLight, bottomColor: PAL.leatherDark, materialType: MAT_LEATHER, pos: [0, 0, 0], rot: ALONG_Z, bevelBoost: 1.2, plumMask: 0.12 });
  g.cord(
    [
      [r * 0.7, -r * 0.7, z0 + 0.004],
      [r * 1.3, -r * 2.0, z0 - 0.004],
      [r * 0.9, -r * 3.6, z0 + 0.002],
    ],
    0.0032,
    { color: PAL.leatherDark, materialType: MAT_LEATHER, plumMask: 0.1 }
  );
}

/** A forged socket: a cone of iron drawn down onto the shaft, pinned through. */
function socket(g: GearSculptor, z0: number, z1: number, r0: number, r1: number, color: string = PAL.iron): void {
  g.lathe(
    [
      [r0 * 0.98, z0],
      [r0 * 1.16, z0 + 0.004],
      [r0 * 1.12, z0 + 0.012],
      [lerp(r0, r1, 0.55), lerp(z0, z1, 0.6)],
      [r1, z1],
    ],
    9,
    { color, topColor: PAL.ironBright, bottomColor: PAL.ironDark, materialType: MAT_METAL, pos: [0, 0, 0], rot: ALONG_Z, bevelBoost: 1.3, plumMask: 0.1, bottomCreaseAO: 0.5 }
  );
  for (const sx of [-1, 1] as const) {
    g.rivet([sx * r0 * 1.08, 0, z0 + 0.02], [sx, 0, 0], 0.0042, { color: PAL.ironBright, materialType: MAT_METAL, plumMask: 0.1 });
  }
}

function buildHasta(g: GearSculptor): void {
  shaft(g, -0.8, 0.72, 0.019, 5);
  gripWrap(g, -0.075, 0.06, 0.0196);
  // bronze butt spike, for planting the spear and for a second end
  g.lathe(
    [
      [0, -0.11],
      [0.006, -0.085],
      [0.0125, -0.04],
      [0.019, -0.012],
      [0.0205, 0],
      [0.0175, 0.004],
    ],
    8,
    { color: PAL.bronze, topColor: PAL.bronzeBright, bottomColor: PAL.bronzeDark, materialType: MAT_BRONZE, pos: [0, 0, -0.8], rot: ALONG_Z, bevelBoost: 1.3, plumMask: 0.3, bottomHemMud: 0.5 }
  );
  socket(g, 0.69, 0.8, 0.0195, 0.014);
  // rawhide binding under the socket and a tuft of madder wool
  g.lathe(
    [
      [0.0195, 0.655],
      [0.0228, 0.662],
      [0.0228, 0.684],
      [0.0195, 0.69],
    ],
    9,
    { color: PAL.rawhide, topColor: PAL.rawhide, bottomColor: PAL.leather, materialType: MAT_LEATHER, pos: [0, 0, 0], rot: ALONG_Z, plumMask: 0.1 }
  );
  // a tassel of madder wool bound under the socket: a skirt of strands, each its own red
  const strands = 11;
  for (let i = 0; i < strands; i++) {
    const a = (i / strands) * Math.PI * 2 + 0.2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const len = 0.05 + g.rnd() * 0.022;
    g.cord(
      [
        [ca * 0.02, sa * 0.02, 0.662],
        [ca * 0.034, sa * 0.034, 0.652 - len * 0.35],
        [ca * 0.038, sa * 0.038 - 0.006, 0.655 - len],
      ],
      (t) => lerp(0.0072, 0.0038, t),
      { color: g.tone(PAL.madder, 0.06), materialType: MAT_HAIR, plumMask: 0.15, segs: 6, sides: 5 }
    );
  }
  // leaf-shaped head with a strong rib
  g.straightBlade(
    0.79,
    0.31,
    (t) => {
      const leaf = Math.sin(Math.PI * Math.pow(clamp(t * 0.93 + 0.07, 0, 1), 0.72));
      return Math.max(0.001, 0.01 + 0.046 * leaf * (t < 0.97 ? 1 : (1 - t) / 0.03));
    },
    (t) => lerp(0.015, 0.006, t),
    "midrib",
    { color: PAL.steel, materialType: MAT_METAL, segs: 20, plumMask: 0.1, brushStrength: 0.5, paint: steelPaint, creaseAlong: (t) => -(1 - smoothstep(0, 0.14, t)) * 0.55 }
  );
}

function buildPilum(g: GearSculptor): void {
  shaft(g, -0.6, 0.27, 0.0185, 9);
  gripWrap(g, -0.075, 0.06, 0.0192);
  // iron butt shoe
  g.lathe(
    [
      [0, -0.075],
      [0.007, -0.06],
      [0.0165, -0.02],
      [0.021, 0],
      [0.0185, 0.004],
    ],
    8,
    { color: PAL.iron, topColor: PAL.ironBright, bottomColor: PAL.ironDark, materialType: MAT_METAL, pos: [0, 0, -0.6], rot: ALONG_Z, bevelBoost: 1.3, plumMask: 0.3, bottomHemMud: 0.5 }
  );
  // the pyramidal block where the shank's flat tang is riveted into the wood
  g.lathe(
    [
      [0.0185, 0.26],
      [0.034, 0.285],
      [0.034, 0.3],
      [0.022, 0.43],
      [0.016, 0.44],
    ],
    4,
    { color: PAL.ash, topColor: PAL.ashBright, bottomColor: PAL.oak, materialType: MAT_WOOD_Z, pos: [0, 0, 0], rot: [HALF_PI, Math.PI / 4, 0], plumMask: 0.12, bevelBoost: 1.3 }
  );
  // the tang shows as an iron strap on each face, with two clenched rivets
  for (const sx of [-1, 1] as const) {
    g.box(0.005, 0.02, 0.13, 0.0015, { color: PAL.iron, topColor: PAL.ironBright, materialType: MAT_METAL, pos: [sx * 0.0205, 0, 0.365], rot: [0, sx * 0.07, 0], plumMask: 0.1, bevelBoost: 1.3 });
    for (const z of [0.325, 0.4]) {
      g.rivet([sx * (0.0255 - (z - 0.325) * 0.07), 0, z], [sx, 0, 0], 0.006, { color: PAL.ironBright, materialType: MAT_METAL, plumMask: 0.1 });
    }
  }
  // iron collet capping the block
  g.lathe(
    [
      [0.022, 0.428],
      [0.0235, 0.434],
      [0.0225, 0.452],
      [0.012, 0.462],
    ],
    4,
    { color: PAL.iron, topColor: PAL.ironBright, bottomColor: PAL.ironDark, materialType: MAT_METAL, pos: [0, 0, 0], rot: [HALF_PI, Math.PI / 4, 0], bevelBoost: 1.4, plumMask: 0.1 }
  );
  // the long soft-iron shank: forged, so never quite straight or even
  g.cord(
    [
      [0, 0, 0.455],
      [0.0012, 0.0008, 0.6],
      [-0.001, 0.0014, 0.78],
      [0.0006, -0.0006, 0.94],
      [0, 0, 1.0],
    ],
    (t) => lerp(0.0098, 0.0068, t),
    { color: PAL.iron, topColor: PAL.ironBright, bottomColor: PAL.ironDark, materialType: MAT_METAL, segs: 18, sides: 6, plumMask: 0.1, bottomCreaseAO: 0.4 }
  );
  // the small four-sided point that punches a shield
  g.lathe(
    [
      [0.007, 0.985],
      [0.0165, 1.0],
      [0.012, 1.03],
      [0, 1.075],
    ],
    4,
    { color: PAL.steel, topColor: PAL.steelBright, bottomColor: PAL.iron, materialType: MAT_METAL, pos: [0, 0, 0], rot: [HALF_PI, Math.PI / 4, 0], bevelBoost: 1.6, plumMask: 0.1 }
  );
}

function buildTrident(g: GearSculptor): void {
  shaft(g, -0.72, 0.6, 0.0175, 13, PAL.oak);
  gripWrap(g, -0.075, 0.06, 0.0182, PAL.leatherDark);
  // a second wrap for the leading hand
  gripWrap(g, 0.3, 0.38, 0.0182, PAL.leatherDark);
  g.lathe(
    [
      [0, -0.05],
      [0.012, -0.03],
      [0.021, -0.004],
      [0.021, 0.004],
      [0.0175, 0.008],
    ],
    8,
    { color: PAL.iron, topColor: PAL.ironBright, materialType: MAT_METAL, pos: [0, 0, -0.72], rot: ALONG_Z, plumMask: 0.3, bottomHemMud: 0.5 }
  );
  socket(g, 0.57, 0.67, 0.018, 0.016);
  // the fork: a forged bar swept out to carry the outer tines (spread across X)
  const tineSpec = { color: PAL.iron, topColor: PAL.ironBright, bottomColor: PAL.ironDark, materialType: MAT_METAL, plumMask: 0.1, sides: 6 };
  g.cord(
    [
      [-0.118, 0, 0.8],
      [-0.112, 0, 0.725],
      [-0.062, 0, 0.678],
      [0, 0, 0.665],
      [0.062, 0, 0.678],
      [0.112, 0, 0.725],
      [0.118, 0, 0.8],
    ],
    (t) => 0.0145 - Math.abs(t - 0.5) * 0.004,
    { ...tineSpec, segs: 22, bottomCreaseAO: 0.3 }
  );
  // collar where the fork is welded to the stem
  g.lathe(
    [
      [0.016, 0.655],
      [0.0225, 0.662],
      [0.0225, 0.676],
      [0.014, 0.684],
    ],
    8,
    { color: PAL.ironDark, topColor: PAL.iron, materialType: MAT_METAL, pos: [0, 0, 0], rot: ALONG_Z, bevelBoost: 1.4, plumMask: 0.1 }
  );
  // three tines, each a square-forged spike with a barbed point
  const tines: readonly [number, number, number][] = [
    [-0.118, 0.795, 1.04],
    [0, 0.665, 1.1],
    [0.118, 0.795, 1.04],
  ];
  for (const [x, zA, zB] of tines) {
    g.blade({
      color: PAL.iron,
      materialType: MAT_METAL,
      segs: 10,
      section: "diamond",
      frame: (t) => ({ c: [x, 0, lerp(zA, zB - 0.06, t)], w: [1, 0, 0], th: [0, 1, 0] }),
      halfWidth: (t) => lerp(0.0128, 0.01, t),
      halfThick: (t) => lerp(0.0128, 0.01, t),
      plumMask: 0.1,
      edgeBevel: 0.5,
      paint: (t) => IRON_DARK.clone().lerp(STEEL, 0.35 + t * 0.4),
    });
    // barbed head
    g.blade({
      color: PAL.steel,
      materialType: MAT_METAL,
      segs: 8,
      section: "diamond",
      frame: (t) => ({ c: [x, 0, lerp(zB - 0.1, zB, t)], w: [1, 0, 0], th: [0, 1, 0] }),
      halfWidth: (t) => (t < 0.18 ? lerp(0.01, 0.03, t / 0.18) : 0.03 * ppow(1 - (t - 0.18) / 0.82, 0.85) + 0.0008),
      halfThick: (t) => lerp(0.01, 0.0025, t),
      plumMask: 0.1,
      paint: (t, w) => STEEL.clone().lerp(STEEL_BRIGHT, Math.abs(w) * 0.6 + t * 0.3),
    });
  }
}

function buildSica(g: GearSculptor): void {
  // The Thracian's hooked blade: one edge, on the inside of the bend, made to reach round a shield.
  g.lathe(
    [
      [0, -0.03],
      [0.018, -0.026],
      [0.027, -0.01],
      [0.026, 0.008],
      [0.015, 0.02],
      [0, 0.022],
    ],
    10,
    { color: PAL.bronze, topColor: PAL.bronzeBright, bottomColor: PAL.bronzeDark, materialType: MAT_BRONZE, pos: [0, 0, -0.1], rot: ALONG_Z, scale: [0.8, 1, 1.15], plumMask: 0.12, bottomCreaseAO: 0.3 }
  );
  // horn grip scales pinned through the tang
  g.lathe(
    [
      [0.0145, -0.078],
      [0.0185, -0.05],
      [0.0165, -0.01],
      [0.019, 0.03],
      [0.016, 0.058],
    ],
    8,
    { color: PAL.walnut, topColor: PAL.oak, bottomColor: PAL.blackened, materialType: MAT_ORGANIC, pos: [0, 0, 0], rot: ALONG_Z, scale: [0.82, 1, 1.18], plumMask: 0.12, bevelBoost: 1.2 }
  );
  for (const sx of [-1, 1] as const) {
    for (const z of [-0.045, -0.005, 0.035]) {
      g.rivet([sx * 0.0142, 0, z], [sx, 0, 0], 0.0042, { color: PAL.bronze, topColor: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.1 });
    }
  }
  // bronze bolster instead of a guard
  g.lathe(
    [
      [0.016, -0.01],
      [0.026, -0.008],
      [0.028, 0.004],
      [0.02, 0.012],
    ],
    10,
    { color: PAL.bronze, topColor: PAL.bronzeBright, bottomColor: PAL.bronzeDark, materialType: MAT_BRONZE, pos: [0, 0, 0.068], rot: ALONG_Z, scale: [0.6, 1, 1.25], bevelBoost: 1.4, plumMask: 0.1 }
  );
  // centre line: straight, then turning up through 44 degrees
  const N = 24;
  const cy: number[] = [0];
  const cz: number[] = [0.074];
  const ang: number[] = [0];
  const total = 0.5;
  for (let i = 1; i <= N; i++) {
    const t = i / N;
    const a = smoothstep(0.36, 0.86, t) * 0.78;
    ang.push(a);
    cy.push(cy[i - 1] + Math.sin(a) * (total / N));
    cz.push(cz[i - 1] + Math.cos(a) * (total / N));
  }
  const sample = (arr: number[], t: number) => {
    const f = clamp(t, 0, 1) * N;
    const i = Math.min(N - 1, Math.floor(f));
    return lerp(arr[i], arr[i + 1], f - i);
  };
  g.blade({
    color: PAL.steel,
    materialType: MAT_METAL,
    segs: N,
    section: "backed",
    frame: (t) => {
      const a = sample(ang, t);
      // +w is the honed inside of the bend
      return { c: [0, sample(cy, t), sample(cz, t)], w: [0, Math.cos(a), -Math.sin(a)], th: [1, 0, 0] };
    },
    halfWidth: (t) => {
      const body = lerp(0.03, 0.034, smoothstep(0.2, 0.6, t));
      const tip = t < 0.8 ? 1 : ppow(1 - (t - 0.8) / 0.2, 0.75);
      return Math.max(0.0012, body * tip);
    },
    halfThick: (t) => lerp(0.0085, 0.0045, t),
    plumMask: 0.1,
    brushStrength: 0.5,
    paint: (t, w) => STEEL.clone().lerp(STEEL_BRIGHT, smoothstep(0.2, 1, w) * 0.65 + smoothstep(0.8, 1, t) * 0.2).lerp(IRON_DARK, (1 - smoothstep(0, 0.1, t)) * 0.45 + smoothstep(0.2, -1, w) * 0.25),
    creaseAlong: (t) => -(1 - smoothstep(0, 0.1, t)) * 0.5,
  });
}

function buildDolabra(g: GearSculptor): void {
  // The legion's pick-axe: an axe blade one way, a pick the other, on an ash helve.
  g.lathe(shaftProfile(-0.17, 0.6, 0.019, 21, 12, 0.05), 9, {
    color: PAL.ash,
    topColor: PAL.ashBright,
    bottomColor: PAL.oak,
    materialType: MAT_WOOD_Z,
    pos: [0, 0, 0],
    rot: ALONG_Z,
    scale: [0.84, 1, 1.12],
    plumMask: 0.12,
  });
  gripWrap(g, -0.08, 0.06, 0.0205);
  // swollen knob so the helve cannot slip the hand
  g.lathe(
    [
      [0, -0.03],
      [0.02, -0.024],
      [0.026, -0.008],
      [0.021, 0.008],
    ],
    9,
    { color: PAL.oak, topColor: PAL.ash, materialType: MAT_WOOD_Z, pos: [0, 0, -0.17], rot: ALONG_Z, scale: [0.84, 1, 1.12], plumMask: 0.15 }
  );
  const hz = 0.545;
  // the eye: a forged block round the helve
  g.box(0.058, 0.066, 0.07, 0.012, { color: PAL.iron, topColor: PAL.ironBright, bottomColor: PAL.ironDark, materialType: MAT_METAL, pos: [0, 0, hz], bevelBoost: 1.3, plumMask: 0.1, bottomCreaseAO: 0.3 });
  // helve end and its iron wedge
  g.box(0.03, 0.036, 0.016, 0.005, { color: PAL.ashBright, materialType: MAT_WOOD_Z, pos: [0, 0, hz + 0.04], plumMask: 0.1 });
  g.box(0.006, 0.03, 0.008, 0.002, { color: PAL.ironDark, materialType: MAT_METAL, pos: [0, 0, hz + 0.047], plumMask: 0.1 });
  // axe blade (down, -Y): flares to a curved, honed edge
  g.blade({
    color: PAL.iron,
    materialType: MAT_METAL,
    segs: 12,
    section: "flat",
    frame: (t) => ({ c: [0, -0.028 - 0.15 * t, hz - 0.012 * t * t], w: [0, 0, 1], th: [1, 0, 0] }),
    halfWidth: (t) => lerp(0.03, 0.082, Math.pow(t, 0.75)),
    halfThick: (t) => lerp(0.02, 0.0012, Math.pow(t, 0.8)),
    plumMask: 0.1,
    edgeBevel: 0.35,
    bevelAlong: (t) => smoothstep(0.7, 1, t) * 0.9,
    brushStrength: 0.5,
    paint: (t) => IRON_DARK.clone().lerp(STEEL, 0.3 + smoothstep(0.55, 0.9, t) * 0.5).lerp(STEEL_BRIGHT, smoothstep(0.86, 1, t) * 0.7),
  });
  // pick (up, +Y): a square spike, drooping a little
  g.blade({
    color: PAL.iron,
    materialType: MAT_METAL,
    segs: 12,
    section: "diamond",
    frame: (t) => ({ c: [0, 0.03 + 0.19 * t, hz - 0.03 * t * t], w: [0, 0, 1], th: [1, 0, 0] }),
    halfWidth: (t) => lerp(0.024, 0.0016, Math.pow(t, 0.85)),
    halfThick: (t) => lerp(0.02, 0.0016, Math.pow(t, 0.85)),
    plumMask: 0.1,
    edgeBevel: 0.5,
    bevelAlong: (t) => smoothstep(0.75, 1, t) * 0.6,
    paint: (t) => IRON_DARK.clone().lerp(STEEL, 0.3 + t * 0.5),
  });
}

function buildArcus(g: GearSculptor): void {
  // The composite bow, strung: wooden core, horn belly, sinew back, stiff bone ears.
  // Limbs run along Y in the hand; the belly and the string are toward the archer (-Z).
  const pathZ = (y: number): number => {
    const a = Math.abs(y);
    // grip, forward swell, deep reflex, then the ears turning forward again
    return 0.012 * smoothstep(0.0, 0.14, a) - 0.165 * smoothstep(0.1, 0.5, a) + 0.03 * smoothstep(0.46, 0.6, a);
  };
  const tipY = 0.6;
  const BONE = col(PAL.bone);
  const HORN = col(PAL.walnut);
  const SINEW = col(PAL.rawhide);
  const WRAP = col(PAL.leatherDark);
  g.blade({
    color: PAL.rawhide,
    materialType: MAT_ORGANIC,
    segs: 44,
    section: "flat",
    frame: (t) => {
      const y = lerp(-tipY, tipY, t);
      const dz = (pathZ(y + 0.004) - pathZ(y - 0.004)) / 0.008;
      const l = Math.hypot(1, dz);
      return { c: [0, y, pathZ(y)], w: [1, 0, 0], th: [0, -dz / l, 1 / l] };
    },
    halfWidth: (t) => {
      const a = Math.abs(t * 2 - 1);
      return a < 0.14 ? 0.015 : a > 0.8 ? lerp(0.014, 0.01, (a - 0.8) / 0.2) : lerp(0.0215, 0.014, (a - 0.14) / 0.66);
    },
    halfThick: (t) => {
      const a = Math.abs(t * 2 - 1);
      return a < 0.14 ? 0.0175 : a > 0.8 ? lerp(0.0125, 0.0105, (a - 0.8) / 0.2) : lerp(0.014, 0.0105, (a - 0.14) / 0.66);
    },
    plumMask: 0.1,
    edgeBevel: 0.4,
    paint: (t) => {
      const a = Math.abs(t * 2 - 1);
      if (a > 0.8) return BONE;
      // sinew lashings where ear meets limb and limb meets grip
      if (Math.abs(a - 0.78) < 0.022 || Math.abs(a - 0.17) < 0.022 || Math.abs(a - 0.48) < 0.012) return WRAP;
      return SINEW.clone().lerp(HORN, 0.25 + 0.3 * vnoise(t * 30, 2, 5));
    },
  });
  // grip: hide wrap with a raised arrow pass
  const gripTurns = 9;
  const gp: [number, number][] = [[0.0165, -0.07]];
  for (let i = 0; i < gripTurns; i++) {
    const y = lerp(-0.068, 0.068, (i + 0.5) / gripTurns);
    gp.push([0.018, y - 0.006], [0.0212, y], [0.018, y + 0.006]);
  }
  gp.push([0.0165, 0.07]);
  g.lathe(gp, 9, { color: PAL.leather, topColor: PAL.leatherLight, bottomColor: PAL.leatherDark, materialType: MAT_LEATHER, pos: [0, 0, 0.002], scale: [0.92, 1, 1.08], plumMask: 0.12 });
  g.box(0.012, 0.03, 0.02, 0.004, { color: PAL.bone, materialType: MAT_ORGANIC, pos: [-0.02, 0.082, 0.004], plumMask: 0.1 });
  // string nocks cut in the ears
  for (const sy of [-1, 1] as const) {
    g.box(0.022, 0.012, 0.014, 0.004, { color: PAL.boneShade, materialType: MAT_ORGANIC, pos: [0, sy * (tipY - 0.012), pathZ(tipY) + 0.004], plumMask: 0.1 });
  }
  // the string, with its served centre
  const sz = pathZ(tipY - 0.02) - 0.008;
  g.cord(
    [
      [0, -(tipY - 0.02), sz],
      [0, 0, sz - 0.004],
      [0, tipY - 0.02, sz],
    ],
    0.0032,
    { color: PAL.linen, bottomColor: PAL.linenShade, materialType: MAT_ORGANIC, segs: 10, sides: 5, plumMask: 0.05 }
  );
  g.cord(
    [
      [0, -0.06, sz - 0.004],
      [0, 0.06, sz - 0.004],
    ],
    0.0052,
    { color: PAL.madder, materialType: MAT_TEXTILE, segs: 4, sides: 6, plumMask: 0.05 }
  );
  for (const sy of [-1, 1] as const) {
    g.blob([0, sy * (tipY - 0.02), sz], [0.0065, 0.009, 0.0065], { color: PAL.linenShade, materialType: MAT_ORGANIC, segs: 6, plumMask: 0.05 });
  }
}

export function buildWeaponGeometry(id: WeaponId): THREE.BufferGeometry {
  const b = new BoneGeometryBuilder(0.75);
  const g = new GearSculptor(b, id.length * 31 + id.charCodeAt(0));
  switch (id) {
    case "gladius_pompeii":
    case "gladius_hispaniensis":
    case "spatha":
    case "rudis":
      buildSword(g, id);
      break;
    case "pugio":
      buildPugio(g);
      break;
    case "hasta":
      buildHasta(g);
      break;
    case "pilum":
      buildPilum(g);
      break;
    case "trident":
      buildTrident(g);
      break;
    case "sica":
      buildSica(g);
      break;
    case "dolabra":
      buildDolabra(g);
      break;
    case "arcus":
      buildArcus(g);
      break;
  }
  const geo = finishGeometry(b, `Weapon_${id}`);
  if (id === "arcus") {
    // Stand the composite bow cleanly outside the outer face of the right hand/forearm (-X)
    // and angled slightly forward (+Z) so the upper recurve limb and bowstring never slice through the right arm.
    const m = new THREE.Matrix4()
      .makeTranslation(-0.076, -0.015, 0.045)
      .multiply(new THREE.Matrix4().makeRotationX(0.24))
      .multiply(new THREE.Matrix4().makeRotationZ(0.14));
    geo.applyMatrix4(m);
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
  }
  return geo;
}
