// Belts, aprons, loin-wraps, thigh guards and officers' strips: the "legs" slot.
// The belt is in pelvis-bone space (the waist is the band y 0.076..0.126 round a 0.344 x 0.186 block).
// Everything that hangs in front or behind is built in the tunic skirt's front and back panel spaces,
// so it swings clear of the thighs with the skirt instead of the legs walking through it.
// Thigh guards are in hip-bone space (the thigh hangs from y +0.03 to -0.30, 0.16 x 0.166 in section).
import * as THREE from "three";
import type { LegArmorId } from "@/components/rome-hud/combatCatalog";
import { BoneGeometryBuilder, sampleRoundedRectContour } from "../romanCharacterRig";
import {
  aimY,
  clamp,
  col,
  finishGeometry,
  GearSculptor,
  lerp,
  MAT_BRONZE,
  MAT_LEATHER,
  MAT_METAL,
  MAT_TEXTILE,
  PAL,
  smoothstep,
  toneHex,
  vnoise,
  type V3,
} from "./gearKit";

export interface LegArmorGeos {
  pelvis: THREE.BufferGeometry | null;
  thighL: THREE.BufferGeometry | null;
  thighR: THREE.BufferGeometry | null;
  skirtFront: THREE.BufferGeometry | null;
  skirtBack: THREE.BufferGeometry | null;
}

const WAIST_HW = 0.172;
const WAIST_HD = 0.093;
const WAIST_CORNER = 0.034;
/** a belt must clear the hem of whatever cuirass is worn above it */
const BELT_OFF = 0.0235;

function waistPoint(s: number, y: number, off: number): V3 {
  const [x, z, nx, nz] = sampleRoundedRectContour(s, WAIST_HW, WAIST_HD, WAIST_CORNER);
  return [x + nx * off, y, z + nz * off];
}
function waistNormal(s: number): V3 {
  const [, , nx, nz] = sampleRoundedRectContour(s, WAIST_HW, WAIST_HD, WAIST_CORNER);
  return [nx, 0, nz];
}

/** The tunic skirt panel's outer surface in its own pivot space (see addCurvedSkirtPanel). */
function skirtSurf(front: 1 | -1, u: number, v: number, off: number): { p: V3; n: V3 } {
  const halfWTop = 0.178;
  const flare = 1.09;
  const yTop = 0.012;
  const yBot = yTop - 0.218;
  const at = (uu: number): [number, number, number] => {
    const xDir = front > 0 ? uu : -uu;
    const hw = halfWTop * (flare + (1 - flare) * v);
    const wrapT = smoothstep(0.54, 1.0, Math.abs(uu));
    const wrapDepthV = 0.064 * (1 - v * 0.48);
    return [xDir * hw * (1 - wrapT * wrapT * 0.055), yBot + (yTop - yBot) * v, front * (0.032 - wrapT * wrapT * wrapDepthV)];
  };
  const a = at(u);
  const b = at(Math.min(1, u + 0.04));
  const c = at(Math.max(-1, u - 0.04));
  // outward normal in the horizontal plane, from the tangent across the panel
  const tx = b[0] - c[0];
  const tz = b[2] - c[2];
  const tl = Math.hypot(tx, tz) || 1;
  let nx = tz / tl;
  let nz = -tx / tl;
  if (nz * front < 0) {
    nx = -nx;
    nz = -nz;
  }
  return { p: [a[0] + nx * off, a[1], a[2] + nz * off], n: [nx, 0, nz] };
}

/** v on the skirt panel for a height (pivot space y) */
function skirtV(y: number): number {
  return clamp((y - (0.012 - 0.218)) / 0.218, 0, 1);
}

interface StripSpec {
  u: number;
  yTop: number;
  len: number;
  width: number;
  off: number;
  color: string;
  mat: number;
  /** studs down the strip */
  studs?: number;
  studColor?: string;
  /** what ends it: a lunate pendant, a round stud, a fringe, or a plain bound edge */
  end?: "pendant" | "stud" | "fringe" | "bound";
  endColor?: string;
  edge?: string;
  flare?: number;
}

/** One hanging strip on a skirt panel. */
function skirtStrip(g: GearSculptor, front: 1 | -1, s: StripSpec): void {
  const pts: V3[] = [];
  const n = 3;
  const flare = s.flare ?? 0.006;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push(skirtSurf(front, s.u, skirtV(s.yTop - s.len * t), s.off + flare * t).p);
  }
  const nrm = skirtSurf(front, s.u, 0.5, 0).n;
  g.ribbon(pts, nrm, s.width, 0.0058, { color: s.color, materialType: s.mat, plumMask: 0.3, samples: n, polyline: true, crown: 0.18 });
  const studs = s.studs ?? 0;
  for (let k = 0; k < studs; k++) {
    const t = (k + 0.7) / (studs + 0.6);
    const q = skirtSurf(front, s.u, skirtV(s.yTop - s.len * t), s.off + flare * t + 0.0062).p;
    g.rivet(q, nrm, s.width * 0.26, { color: s.studColor ?? PAL.brass, topColor: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.1 });
  }
  const tip = skirtSurf(front, s.u, skirtV(s.yTop - s.len), s.off + flare + 0.003).p;
  const end = s.end ?? "bound";
  if (end === "pendant") {
    // hinged lunate terminal: a small plate and a crescent hanging from it
    g.box(s.width * 0.95, 0.012, 0.005, 0.0015, { color: s.endColor ?? PAL.brass, topColor: PAL.brassBright, materialType: MAT_BRONZE, pos: [tip[0], tip[1] + 0.004, tip[2] + nrm[2] * 0.002], rot: [0, Math.atan2(nrm[0], nrm[2]), 0], plumMask: 0.1, bevelBoost: 1.4 });
    g.ring([tip[0], tip[1] - 0.012, tip[2] + nrm[2] * 0.002], nrm, s.width * 0.34, 0.0032, { color: s.endColor ?? PAL.brass, materialType: MAT_BRONZE, plumMask: 0.2, sides: 5, segs: 10, arc: Math.PI * 1.25 });
  } else if (end === "stud") {
    g.rivet([tip[0], tip[1] + 0.012, tip[2] + nrm[2] * 0.003], nrm, s.width * 0.3, { color: s.endColor ?? PAL.gilt, topColor: PAL.giltBright, materialType: MAT_BRONZE, plumMask: 0.1 });
  } else if (end === "fringe") {
    for (let k = -1; k <= 1; k++) {
      const off = k * s.width * 0.3;
      const tx = nrm[2];
      const tz = -nrm[0];
      g.cord(
        [
          [tip[0] + tx * off, tip[1] + 0.004, tip[2] + tz * off],
          [tip[0] + tx * off * 1.15, tip[1] - 0.02, tip[2] + tz * off * 1.15 + nrm[2] * 0.003],
        ],
        (q) => lerp(0.0036, 0.0022, q),
        { color: s.endColor ?? PAL.gilt, materialType: MAT_TEXTILE, segs: 2, sides: 4, plumMask: 0.2 }
      );
    }
    g.slab(s.width, 0.008, 0.007, { color: s.edge ?? PAL.gilt, materialType: MAT_BRONZE, pos: [tip[0], tip[1] + 0.006, tip[2]], rot: [0, Math.atan2(nrm[0], nrm[2]), 0], plumMask: 0.2 });
  }
  if (s.edge && end !== "fringe") {
    g.slab(s.width, 0.007, 0.007, { color: s.edge, materialType: s.mat, pos: [tip[0], tip[1] + 0.0035, tip[2]], rot: [0, Math.atan2(nrm[0], nrm[2]), 0], plumMask: 0.3 });
  }
}

/** A hanging strip on the hip (pelvis space), for the gap the skirt panels leave at each side. */
function hipStrip(g: GearSculptor, s: number, o: { yTop: number; len: number; width: number; off: number; color: string; mat: number; end?: string; edge?: string }): void {
  const nrm = waistNormal(s);
  const top = waistPoint(s, o.yTop, o.off);
  const bot = waistPoint(s, o.yTop - o.len, o.off + 0.016);
  g.ribbon([top, [lerp(top[0], bot[0], 0.5), lerp(top[1], bot[1], 0.5), lerp(top[2], bot[2], 0.5)], bot], nrm, o.width, 0.0058, { color: o.color, materialType: o.mat, plumMask: 0.3, samples: 4, crown: 0.18 });
  if (o.end) g.rivet([bot[0] + nrm[0] * 0.006, bot[1] + 0.012, bot[2] + nrm[2] * 0.006], nrm, o.width * 0.3, { color: o.end, topColor: PAL.giltBright, materialType: MAT_BRONZE, plumMask: 0.1 });
  if (o.edge) g.slab(o.width, 0.007, 0.007, { color: o.edge, materialType: o.mat, pos: [bot[0], bot[1] + 0.0035, bot[2]], rot: [0, Math.atan2(nrm[0], nrm[2]), 0], plumMask: 0.3 });
}

interface BeltSpec {
  y0: number;
  y1: number;
  color: string;
  bright: string;
  mat: number;
  off?: number;
  /** stitched lines along both edges */
  stitched?: boolean;
  paint?: (u: number, v: number) => THREE.Color | null;
  relief?: (u: number, v: number) => number;
  crease?: (u: number, v: number) => number;
}

/** The strap itself: a thick band that fills in to the tunic so no daylight shows behind it. */
function beltBand(g: GearSculptor, b: BeltSpec): void {
  const off = b.off ?? BELT_OFF;
  g.patch(
    56,
    4,
    (u, v, out) => {
      const q = waistPoint(u, lerp(b.y0, b.y1, v), off + (b.relief ? b.relief(u, v) : 0) + 0.0018 * Math.sin(Math.PI * v));
      out.set(q[0], q[1], q[2]);
    },
    {
      color: b.color,
      topColor: b.bright,
      materialType: b.mat,
      closeU: true,
      thickness: off - 0.002,
      innerColor: toneHex(b.color, -0.06),
      plumMask: 0.3,
      edgeBevel: 0.75,
      edgeWidth: 0.2,
      paint: b.paint,
      crease: b.crease ?? ((_u, v) => (b.stitched ? -0.5 * (1 - smoothstep(0, 0.06, Math.abs(Math.min(v, 1 - v) - 0.16))) : 0)),
    }
  );
}

/** A rectangular belt plate with a punched border and a boss, set on the belt at contour position s. */
function beltPlate(g: GearSculptor, s: number, y: number, w: number, h: number, color: string, bright: string, off = BELT_OFF): void {
  const n = waistNormal(s);
  const p = waistPoint(s, y, off + 0.003);
  const yaw = Math.atan2(n[0], n[2]);
  g.box(w, h, 0.0055, 0.0018, { color: g.tone(color, 0.025), topColor: bright, materialType: MAT_BRONZE, pos: p, rot: [0, yaw, 0], plumMask: 0.15, bevelBoost: 1.5 });
  const q = waistPoint(s, y, off + 0.0062);
  g.rivet(q, n, Math.min(w, h) * 0.26, { color: bright, materialType: MAT_BRONZE, plumMask: 0.1 });
  // corner rivets
  const tx = n[2];
  const tz = -n[0];
  for (const [dx, dy] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const) {
    g.rivet([q[0] + tx * dx * w * 0.36, q[1] + dy * h * 0.34, q[2] + tz * dx * w * 0.36], n, 0.0024, { color: bright, materialType: MAT_BRONZE, plumMask: 0.1 });
  }
}

/** The frame buckle that closes a belt at the front, with the strap end run through and hanging. */
function beltBuckle(g: GearSculptor, y: number, color: string, bright: string, strap: string, off = BELT_OFF): void {
  const p = waistPoint(0.012, y, off + 0.0035);
  g.buckle(p, [0, 0, 1], [1, 0, 0], 0.046, { color, topColor: bright });
  g.box(0.02, 0.036, 0.006, 0.002, { color, topColor: bright, materialType: MAT_BRONZE, pos: waistPoint(-0.026, y, off + 0.003), plumMask: 0.1, bevelBoost: 1.4 });
  // strap end, tucked and hanging
  const a = waistPoint(0.04, y, off + 0.006);
  g.ribbon(
    [a, [a[0] + 0.012, a[1] - 0.012, a[2] + 0.003], [a[0] + 0.016, a[1] - 0.05, a[2] + 0.004], [a[0] + 0.014, a[1] - 0.082, a[2] + 0.002]],
    [0, 0, 1],
    0.022,
    0.005,
    { color: strap, materialType: MAT_LEATHER, plumMask: 0.3, samples: 8 }
  );
  g.box(0.022, 0.014, 0.007, 0.002, { color, topColor: bright, materialType: MAT_BRONZE, pos: [a[0] + 0.014, a[1] - 0.084, a[2] + 0.003], plumMask: 0.1 });
}

const THIGH_HW = 0.08;
const THIGH_HD = 0.083;
function thighPoint(s: number, y: number, off: number): V3 {
  const [x, z, nx, nz] = sampleRoundedRectContour(s, THIGH_HW, THIGH_HD, 0.022);
  return [x + nx * off, y, z + nz * off];
}
function thighNormal(s: number): V3 {
  const [, , nx, nz] = sampleRoundedRectContour(s, THIGH_HW, THIGH_HD, 0.022);
  return [nx, 0, nz];
}

// --- cingulum militare ------------------------------------------------------------------------------

function buildCingulum(gP: GearSculptor, gF: GearSculptor): void {
  const y0 = 0.078;
  const y1 = 0.124;
  const ym = (y0 + y1) / 2;
  beltBand(gP, { y0, y1, color: PAL.leatherDark, bright: PAL.leather, mat: MAT_LEATHER, stitched: true });
  // brass plates all round, close set, each a little different
  const plates = 15;
  for (let i = 0; i < plates; i++) {
    const s = 0.065 + (i / plates) * 0.9;
    beltPlate(gP, s, ym, 0.036, 0.036, PAL.brass, PAL.brassBright);
  }
  beltBuckle(gP, ym, PAL.brass, PAL.brassBright, PAL.leatherDark);
  // the dagger on the left hip: a sheath of iron plates with brass studs, hung by two rings
  const hs = 0.2;
  const hn = waistNormal(hs);
  const hp = waistPoint(hs, ym - 0.012, BELT_OFF + 0.016);
  const yaw = Math.atan2(hn[0], hn[2]);
  for (const dy of [0.004, -0.03]) {
    gP.ring([hp[0], hp[1] + dy + 0.004, hp[2]], [hn[2], 0, -hn[0]], 0.008, 0.0024, { color: PAL.brass, materialType: MAT_BRONZE, plumMask: 0.1, sides: 5, segs: 10 });
  }
  // sheath: a tapering tongue ending in a round chape
  gP.blade({
    color: PAL.iron,
    materialType: MAT_METAL,
    segs: 8,
    section: "flat",
    frame: (t) => ({ c: [hp[0] + hn[0] * 0.006, hp[1] - 0.02 - 0.15 * t, hp[2] + hn[2] * 0.006 + 0.02 * t], w: [hn[2], 0, -hn[0]], th: hn }),
    halfWidth: (t) => lerp(0.03, 0.012, Math.pow(t, 1.3)),
    halfThick: (t) => lerp(0.011, 0.008, t),
    plumMask: 0.25,
    edgeBevel: 0.8,
    paint: (t) => col(PAL.iron).lerp(col(PAL.ironBright), 0.25 + 0.3 * vnoise(t * 5, 2, 3)),
  });
  gP.blob([hp[0] + hn[0] * 0.006, hp[1] - 0.176, hp[2] + hn[2] * 0.006 + 0.021], [0.013, 0.013, 0.009], { color: PAL.brass, topColor: PAL.brassBright, materialType: MAT_BRONZE, segs: 8, plumMask: 0.15 });
  for (const t of [0.12, 0.42, 0.7]) {
    const q: V3 = [hp[0] + hn[0] * 0.0175, hp[1] - 0.02 - 0.15 * t, hp[2] + hn[2] * 0.0175 + 0.02 * t];
    gP.rivet(q, hn, 0.0052, { color: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.1 });
    gP.box(lerp(0.058, 0.03, t), 0.006, 0.004, 0.001, { color: PAL.brass, materialType: MAT_BRONZE, pos: [q[0] - hn[0] * 0.003, q[1] + 0.012, q[2] - hn[2] * 0.003], rot: [0, yaw, 0], plumMask: 0.1 });
  }
  // the hilt standing out of the sheath
  const top: V3 = [hp[0] + hn[0] * 0.006, hp[1] - 0.012, hp[2] + hn[2] * 0.006];
  gP.box(0.064, 0.012, 0.016, 0.004, { color: PAL.iron, topColor: PAL.ironBright, materialType: MAT_METAL, pos: top, rot: [0, yaw, 0], plumMask: 0.15, bevelBoost: 1.3 });
  gP.lathe(
    [
      [0.0095, 0.004],
      [0.0105, 0.022],
      [0.015, 0.034],
      [0.0105, 0.046],
      [0.0095, 0.058],
    ],
    8,
    { color: PAL.iron, topColor: PAL.ironBright, materialType: MAT_METAL, pos: top, scale: [1.3, 1, 0.75], rot: [0, yaw, 0], plumMask: 0.15, bevelBoost: 1.3 }
  );
  gP.box(0.05, 0.012, 0.014, 0.004, { color: PAL.iron, topColor: PAL.ironBright, materialType: MAT_METAL, pos: [top[0], top[1] + 0.064, top[2]], rot: [0, yaw, 0], plumMask: 0.15, bevelBoost: 1.3 });
  gP.rivet([top[0] + hn[0] * 0.008, top[1] + 0.034, top[2] + hn[2] * 0.008], hn, 0.0052, { color: PAL.madder, plumMask: 0.1 });

  // the apron: studded straps hanging from the belt's centre, each ending in a hinged crescent
  const straps = 6;
  for (let i = 0; i < straps; i++) {
    const u = lerp(-0.4, 0.4, i / (straps - 1));
    skirtStrip(gF, 1, {
      u,
      yTop: 0.022,
      len: 0.168 + (i % 2) * 0.006,
      width: 0.0225,
      off: 0.01,
      color: gF.tone(PAL.leatherDark, 0.03),
      mat: MAT_LEATHER,
      studs: 6,
      studColor: PAL.brass,
      end: "pendant",
      endColor: PAL.brass,
    });
  }
}

// --- the gladiator's balteus and loin-wrap ----------------------------------------------------------

function buildBalteus(gP: GearSculptor, gF: GearSculptor, gB: GearSculptor): void {
  const MAD = col(PAL.madder);
  const MAD_D = col(PAL.madderDark);
  const MAD_B = col(PAL.madderBright);
  // the loin-wrap (subligaculum): folded linen passed round the hips, its point hanging in front
  const clothPaint = (u: number, v: number): THREE.Color => MAD.clone().lerp(MAD_D, vnoise(u * 9, v * 4, 6) * 0.5 + (1 - v) * 0.2).lerp(MAD_B, smoothstep(0.6, 1, vnoise(u * 17, v * 9, 2)) * 0.35);
  gP.patch(
    56,
    5,
    (u, v, out) => {
      const y = lerp(0.03, 0.09, v);
      const q = waistPoint(u, y, 0.012 + 0.006 * (1 - v) + 0.0022 * Math.sin(u * Math.PI * 2 * 15 + v * 3));
      out.set(q[0], q[1], q[2]);
    },
    { color: PAL.madder, materialType: MAT_TEXTILE, closeU: true, thickness: 0.008, innerColor: PAL.madderDark, plumMask: 0.35, edgeBevel: 0.2, paint: clothPaint, crease: (u) => -0.3 * Math.max(0, -Math.sin(u * Math.PI * 2 * 15)) }
  );
  for (const [g, front] of [
    [gF, 1],
    [gB, -1],
  ] as const) {
    // the drape: full across the hips, drawn down to a point in front, squarer behind
    const point = front > 0 ? 0.2 : 0.13;
    g.patch(
      24,
      10,
      (u, v, out) => {
        const uu = lerp(-0.96, 0.96, u);
        const yLow = 0.02 - 0.075 - point * Math.pow(Math.max(0, 1 - Math.abs(uu) / 0.9), front > 0 ? 1.35 : 0.6);
        const y = lerp(yLow, 0.03, v);
        const fold = 0.0038 * Math.sin(uu * 13 + v * 2.5) * (1 - v * 0.5);
        const q = skirtSurf(front, uu, skirtV(y), 0.008 + fold + 0.006 * (1 - v));
        out.set(q.p[0], y, q.p[2]);
      },
      {
        color: PAL.madder,
        materialType: MAT_TEXTILE,
        thickness: 0.006,
        innerColor: PAL.madderDark,
        flip: front < 0,
        plumMask: 0.35,
        edgeBevel: 0.25,
        paint: (u, v) => clothPaint(u * 0.5 + (front > 0 ? 0 : 0.5), v),
        crease: (u) => -0.35 * Math.max(0, -Math.sin(lerp(-0.96, 0.96, u) * 13)),
      }
    );
    // a woven border along the lower edge
    const hem: V3[] = [];
    for (let i = 0; i <= 20; i++) {
      const uu = lerp(-0.94, 0.94, i / 20);
      const yLow = 0.02 - 0.075 - point * Math.pow(Math.max(0, 1 - Math.abs(uu) / 0.9), front > 0 ? 1.35 : 0.6);
      hem.push(skirtSurf(front, uu, skirtV(yLow + 0.006), 0.016).p.map((c, k) => (k === 1 ? yLow + 0.006 : c)) as V3);
    }
    g.cord(hem, 0.0046, { color: PAL.weld, bottomColor: PAL.saffron, materialType: MAT_TEXTILE, segs: 40, sides: 5, plumMask: 0.3 });
  }
  // the broad belt: hide faced with a sheet of hammered bronze, embossed in two rows of bosses
  const y0 = 0.07;
  const y1 = 0.152;
  beltBand(gP, {
    y0,
    y1,
    color: PAL.bronze,
    bright: PAL.bronzeBright,
    mat: MAT_BRONZE,
    off: BELT_OFF + 0.002,
    relief: (u, v) => 0.0028 * Math.exp(-Math.pow((v - 0.5) / 0.09, 2)) + 0.002 * (Math.exp(-Math.pow((v - 0.1) / 0.05, 2)) + Math.exp(-Math.pow((v - 0.9) / 0.05, 2))),
    crease: (_u, v) => -0.55 * (Math.exp(-Math.pow((v - 0.28) / 0.07, 2)) + Math.exp(-Math.pow((v - 0.72) / 0.07, 2))),
    paint: (u, v) => col(PAL.bronze).lerp(col(PAL.bronzeBright), 0.2 + 0.35 * vnoise(u * 12, v * 2, 5)),
  });
  const bosses = 22;
  for (let i = 0; i < bosses; i++) {
    const s = (i + 0.5) / bosses;
    for (const fy of [0.28, 0.72]) {
      gP.rivet(waistPoint(s, lerp(y0, y1, fy), BELT_OFF + 0.0035), waistNormal(s), 0.0062, { color: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.1 });
    }
  }
  // hide edging top and bottom, and the hooks that close it in front
  for (const y of [y0, y1]) {
    const loop: V3[] = [];
    for (let i = 0; i <= 50; i++) loop.push(waistPoint((i / 48) % 1, y, BELT_OFF + 0.0025));
    gP.cord(loop, 0.0052, { color: PAL.leather, topColor: PAL.leatherLight, materialType: MAT_LEATHER, segs: 60, sides: 5, plumMask: 0.3 });
  }
  for (const fy of [0.3, 0.7]) {
    const y = lerp(y0, y1, fy);
    gP.cord([waistPoint(-0.022, y, BELT_OFF + 0.006), waistPoint(0, y + 0.004, BELT_OFF + 0.011), waistPoint(0.022, y, BELT_OFF + 0.006)], 0.0045, { color: PAL.bronzeBright, materialType: MAT_BRONZE, segs: 8, sides: 6, plumMask: 0.1 });
    gP.rivet(waistPoint(-0.03, y, BELT_OFF + 0.004), [0, 0, 1], 0.0075, { color: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.1 });
    gP.rivet(waistPoint(0.03, y, BELT_OFF + 0.004), [0, 0, 1], 0.0075, { color: PAL.bronzeBright, materialType: MAT_BRONZE, plumMask: 0.1 });
  }
}

// --- iron cuisses and apron -------------------------------------------------------------------------

function buildCuisses(gP: GearSculptor, gF: GearSculptor, gB: GearSculptor, gL: GearSculptor, gR: GearSculptor): void {
  const y0 = 0.078;
  const y1 = 0.126;
  const ym = (y0 + y1) / 2;
  beltBand(gP, { y0, y1, color: PAL.leather, bright: PAL.leatherLight, mat: MAT_LEATHER, stitched: true });
  // iron plates on the belt, wider apart than a legionary's brass
  for (let i = 0; i < 9; i++) beltPlate(gP, 0.08 + (i / 9) * 0.86, ym, 0.042, 0.038, PAL.iron, PAL.ironBright);
  beltBuckle(gP, ym, PAL.iron, PAL.ironBright, PAL.leather);
  // a short tier of hide tabs front and back, bound at the ends
  for (const [g, front] of [
    [gF, 1],
    [gB, -1],
  ] as const) {
    const count = 9;
    for (let i = 0; i < count; i++) {
      skirtStrip(g, front, { u: lerp(-0.86, 0.86, i / (count - 1)), yTop: 0.02, len: 0.105 + (i % 2) * 0.012, width: 0.034, off: 0.009, color: g.tone(PAL.leather, 0.04), mat: MAT_LEATHER, edge: PAL.leatherDark, studs: 1, studColor: PAL.iron, flare: 0.008 });
    }
  }
  for (const s of [0.2, 0.25, 0.3, 0.7, 0.75, 0.8]) hipStrip(gP, s, { yTop: y0 + 0.004, len: 0.105, width: 0.034, off: 0.012, color: gP.tone(PAL.leather, 0.04), mat: MAT_LEATHER, edge: PAL.leatherDark });

  for (const [g, side] of [
    [gL, 1],
    [gR, -1],
  ] as const) {
    // quilted linen round the thigh
    const LIN = col(PAL.linen);
    const LIN_D = col(PAL.linenDark);
    g.patch(
      32,
      8,
      (u, v, out) => {
        const y = lerp(-0.282, -0.06, v);
        const q = thighPoint(u, y, 0.007 + 0.0042 * Math.pow(Math.abs(Math.sin(u * Math.PI * 12)), 0.6));
        out.set(q[0], q[1], q[2]);
      },
      {
        color: PAL.linen,
        materialType: MAT_TEXTILE,
        closeU: true,
        thickness: 0.006,
        innerColor: PAL.linenShade,
        plumMask: 0.4,
        edgeBevel: 0.3,
        paint: (u, v) => LIN.clone().lerp(LIN_D, (1 - smoothstep(0, 0.35, Math.abs(Math.sin(u * Math.PI * 12)))) * 0.5 + (1 - v) * 0.15),
        crease: (u) => -0.55 * (1 - smoothstep(0, 0.3, Math.abs(Math.sin(u * Math.PI * 12)))),
      }
    );
    // hide binding at the knee edge
    const hem: V3[] = [];
    for (let i = 0; i <= 26; i++) hem.push(thighPoint((i / 24) % 1, -0.282, 0.011));
    g.cord(hem, 0.0052, { color: PAL.leather, topColor: PAL.leatherLight, materialType: MAT_LEATHER, segs: 52, sides: 6, plumMask: 0.35 });
    // four iron lames over the front and outside of the thigh, the upper lapping the lower
    const centre = side > 0 ? 0.1 : -0.1;
    for (let k = 3; k >= 0; k--) {
      const yb = -0.272 + k * 0.044;
      const tone = g.tone(PAL.iron, 0.04);
      const TB = col(tone);
      g.patch(
        14,
        3,
        (u, v, out) => {
          const s = centre + lerp(-0.27, 0.27, u);
          const q = thighPoint(s, lerp(yb, yb + 0.054, v), 0.0155 + 0.006 * (1 - v));
          out.set(q[0], q[1], q[2]);
        },
        {
          color: tone,
          materialType: MAT_METAL,
          thickness: 0.004,
          innerColor: PAL.leatherDark,
          plumMask: 0.3,
          brushStrength: 0.6,
          edgeWidth: 0.2,
          bevel: (u, v) => 0.12 + 0.8 * (1 - smoothstep(0, 0.3, v)) + 0.5 * (1 - smoothstep(0, 0.1, Math.min(u, 1 - u))),
          paint: (u, v) => TB.clone().lerp(col(PAL.ironBright), vnoise(u * 5, k * 1.9, 7) * 0.3 + (1 - v) * 0.1),
          crease: (_u, v) => -0.65 * smoothstep(0.6, 1, v),
        }
      );
      for (const du of [-0.22, 0.22]) {
        g.rivet(thighPoint(centre + du, yb + 0.022, 0.021), thighNormal(centre + du), 0.0045, { color: PAL.brassBright, materialType: MAT_BRONZE, plumMask: 0.1 });
      }
    }
    // two straps buckled behind the thigh
    for (const y of [-0.235, -0.13]) {
      const pts: V3[] = [];
      for (let i = 0; i <= 12; i++) pts.push(thighPoint(centre + lerp(0.27, 0.73, i / 12), y, 0.0135));
      g.ribbon(pts, (t) => thighNormal(centre + lerp(0.27, 0.73, t)), 0.018, 0.004, { color: PAL.leatherDark, materialType: MAT_LEATHER, plumMask: 0.35, samples: 12, polyline: true });
      const bs = centre + 0.5;
      g.buckle(thighPoint(bs, y, 0.0185), thighNormal(bs), [thighNormal(bs)[2], 0, -thighNormal(bs)[0]], 0.022, { color: PAL.brass, topColor: PAL.brassBright });
    }
  }
}

// --- the officer's pteryges -------------------------------------------------------------------------

function buildPteryges(gP: GearSculptor, gF: GearSculptor, gB: GearSculptor): void {
  const y0 = 0.076;
  const y1 = 0.13;
  const ym = (y0 + y1) / 2;
  // the belt: Tyrian hide under gilt plates, a medallion at the centre
  beltBand(gP, { y0, y1, color: PAL.tyrianDark, bright: PAL.tyrian, mat: MAT_LEATHER, stitched: true });
  for (let i = 0; i < 12; i++) beltPlate(gP, 0.07 + (i / 12) * 0.89, ym, 0.04, 0.04, PAL.gilt, PAL.giltBright);
  const med = waistPoint(0, ym, BELT_OFF + 0.004);
  gP.lathe(
    [
      [0.034, 0],
      [0.033, 0.005],
      [0.025, 0.007],
      [0.022, 0.013],
      [0.011, 0.018],
      [0, 0.019],
    ],
    14,
    { color: PAL.gilt, topColor: PAL.giltBright, bottomColor: PAL.brassDark, materialType: MAT_BRONZE, pos: med, rot: aimY([0, 0, 1]), plumMask: 0.1, bevelBoost: 1.3, bottomCreaseAO: 0.5 }
  );
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    gP.rivet([med[0] + Math.cos(a) * 0.028, med[1] + Math.sin(a) * 0.028, med[2] + 0.004], [0, 0, 1], 0.0042, { color: PAL.giltBright, materialType: MAT_BRONZE, plumMask: 0.1 });
  }
  gP.rivet([med[0], med[1], med[2] + 0.018], [0, 0, 1], 0.0085, { color: PAL.madder, topColor: PAL.madderBright, plumMask: 0.1 });

  // two tiers of strips: the long under-tier in pale hide, the short over-tier in crimson, every strip
  // edged and ending in gilt fringe or a gilt stud
  for (const [g, front] of [
    [gF, 1],
    [gB, -1],
  ] as const) {
    const lower = 10;
    for (let i = 0; i < lower; i++) {
      skirtStrip(g, front, { u: lerp(-0.9, 0.9, i / (lower - 1)), yTop: 0.024, len: 0.19 + (i % 2) * 0.008, width: 0.036, off: 0.008, color: g.tone(PAL.bone, 0.025), mat: MAT_LEATHER, end: "fringe", endColor: PAL.gilt, edge: PAL.gilt, flare: 0.008 });
    }
    const upper = 9;
    for (let i = 0; i < upper; i++) {
      skirtStrip(g, front, { u: lerp(-0.8, 0.8, i / (upper - 1)), yTop: 0.026, len: 0.112, width: 0.038, off: 0.016, color: g.tone(PAL.madder, 0.03), mat: MAT_LEATHER, end: "stud", endColor: PAL.gilt, edge: PAL.tyrianDark, studs: 0, flare: 0.01 });
    }
  }
  for (const s of [0.19, 0.25, 0.31, 0.69, 0.75, 0.81]) {
    hipStrip(gP, s, { yTop: y0 + 0.006, len: 0.2, width: 0.036, off: 0.01, color: gP.tone(PAL.bone, 0.025), mat: MAT_LEATHER, edge: PAL.gilt });
    hipStrip(gP, s + 0.03, { yTop: y0 + 0.008, len: 0.118, width: 0.038, off: 0.019, color: gP.tone(PAL.madder, 0.03), mat: MAT_LEATHER, end: PAL.gilt, edge: PAL.tyrianDark });
  }
}

function builderOrNull(b: BoneGeometryBuilder, used: boolean, name: string): THREE.BufferGeometry | null {
  return used ? finishGeometry(b, name) : null;
}

export function buildLegArmorGeometries(id: LegArmorId): LegArmorGeos {
  const bP = new BoneGeometryBuilder(0.64);
  const bF = new BoneGeometryBuilder(0.7);
  const bB = new BoneGeometryBuilder(0.7);
  const bL = new BoneGeometryBuilder(0.62);
  const bR = new BoneGeometryBuilder(0.62);
  const seed = id.length * 11 + id.charCodeAt(3);
  const gP = new GearSculptor(bP, seed);
  const gF = new GearSculptor(bF, seed + 1);
  const gB = new GearSculptor(bB, seed + 2);
  const gL = new GearSculptor(bL, seed + 3);
  const gR = new GearSculptor(bR, seed + 4);
  let front = false;
  let back = false;
  let thighs = false;
  switch (id) {
    case "cingulum_militare":
      buildCingulum(gP, gF);
      front = true;
      break;
    case "balteus_gladiator":
      buildBalteus(gP, gF, gB);
      front = back = true;
      break;
    case "ocreae_cuisses":
      buildCuisses(gP, gF, gB, gL, gR);
      front = back = thighs = true;
      break;
    case "pteryges_imperator":
      buildPteryges(gP, gF, gB);
      front = back = true;
      break;
  }
  return {
    pelvis: finishGeometry(bP, `Belt_${id}`),
    thighL: builderOrNull(bL, thighs, `ThighL_${id}`),
    thighR: builderOrNull(bR, thighs, `ThighR_${id}`),
    skirtFront: builderOrNull(bF, front, `ApronFront_${id}`),
    skirtBack: builderOrNull(bB, back, `ApronBack_${id}`),
  };
}
