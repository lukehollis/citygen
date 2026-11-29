// Central Tiny Glade Art Database — Urban Prop Shard `u02`
// Roman Travertine Street Lacus Fountain (`propKindId: 'fountain'`, `slot: 'street'`)
// Sculpted interlocking Tivoli travertine slab basin, hand-worn dipping rim, carved lion-head
// protome spout pillar (`saliente`) with bronze `pigna` finial, parabolic cerulean water jet,
// resting terracotta hydria, Dusk votive oil lamp, trailing ivy, and plump 3D bryophyte moss.

import type { BufferGeometry } from "three";
import { TG_ROMAN_PALETTE } from "../kit/tgCityKit";
import { TgGeoBuilder } from "../kit/tgGeometryKit";
import type { UrbanPropBlueprint } from "../types";

type Vec3 = [number, number, number];

const PAL = {
  travertine: TG_ROMAN_PALETTE.travertine,
  travertineWarm: TG_ROMAN_PALETTE.travertineWarm,
  travertinePolished: "#efe6d3",
  travertineShadow: "#cfc0a4",
  travertineWet: "#9a907d",
  peperino: TG_ROMAN_PALETTE.peperino,
  silex: TG_ROMAN_PALETTE.silexBasalt,
  silexWarm: "#6b6660",
  ironCramp: "#4f4d4b",
  agedBronze: TG_ROMAN_PALETTE.agedBronze,
  giltBronze: TG_ROMAN_PALETTE.giltBronze,
  verdigris: TG_ROMAN_PALETTE.verdigris,
  waterDeep: "#256673",
  waterMid: TG_ROMAN_PALETTE.ceruleanWater,
  waterBright: "#5aa9b3",
  waterFoam: "#9dd4d6",
  terracotta: "#c96e46",
  terracottaSlip: "#dfb78f",
  kilnTileA: TG_ROMAN_PALETTE.kilnTiles[1],
  kilnTileB: TG_ROMAN_PALETTE.kilnTiles[3],
  mossDeep: "#466824",
  mossCrown: TG_ROMAN_PALETTE.mossCrown,
  mossVelvet: TG_ROMAN_PALETTE.mossVelvet,
  mossHighlight: "#86b042",
  ivyDark: TG_ROMAN_PALETTE.ivyLeaf,
  ivyMid: "#4e783c",
  lampFlame: "#ffbe60",
} as const;

/** Outward-CCW vertical prism / tapered frustum centered at `(cx, baseY, cz)`. */
function addPrism(
  g: TgGeoBuilder, cx: number, baseY: number, cz: number,
  rBot: number, rTop: number, h: number, hex: string,
  segs = 8, rotY = 0, glow = 0.0, capTop = true, capBot = true
): void {
  if (h <= 1e-4) return;
  const n = Math.max(3, Math.round(segs));
  const topY = baseY + h;
  for (let i = 0; i < n; i++) {
    const a0 = rotY + (i / n) * Math.PI * 2;
    const a1 = rotY + ((i + 1) / n) * Math.PI * 2;
    const c0 = Math.cos(a0), s0 = -Math.sin(a0);
    const c1 = Math.cos(a1), s1 = -Math.sin(a1);
    const b0: Vec3 = [cx + c0 * rBot, baseY, cz + s0 * rBot];
    const b1: Vec3 = [cx + c1 * rBot, baseY, cz + s1 * rBot];
    const t0: Vec3 = [cx + c0 * rTop, topY, cz + s0 * rTop];
    const t1: Vec3 = [cx + c1 * rTop, topY, cz + s1 * rTop];
    const sh = 0.91 + 0.11 * Math.cos(a0 - 0.65);

    if (rTop > 1e-4 && rBot > 1e-4) {
      g.quad(b0, b1, t1, t0, hex, sh, glow);
      if (capTop) g.tri(cx, topY, cz, t0[0], t0[1], t0[2], t1[0], t1[1], t1[2], hex, 1.06, glow);
      if (capBot) g.tri(cx, baseY, cz, b1[0], b1[1], b1[2], b0[0], b0[1], b0[2], hex, 0.78, glow);
    } else if (rBot > 1e-4) {
      g.tri(b0[0], b0[1], b0[2], b1[0], b1[1], b1[2], cx, topY, cz, hex, sh, glow);
      if (capBot) g.tri(cx, baseY, cz, b1[0], b1[1], b1[2], b0[0], b0[1], b0[2], hex, 0.78, glow);
    } else if (rTop > 1e-4) {
      g.tri(cx, baseY, cz, t1[0], t1[1], t1[2], t0[0], t0[1], t0[2], hex, sh, glow);
      if (capTop) g.tri(cx, topY, cz, t0[0], t0[1], t0[2], t1[0], t1[1], t1[2], hex, 1.06, glow);
    }
  }
}

/** Outward-CCW hollow polygonal wall ring (outer wall, wet inner wall, top rim, bottom face). */
function addHollowRing(
  g: TgGeoBuilder, cx: number, baseY: number, cz: number,
  rOuterBot: number, rOuterTop: number, rInnerBot: number, rInnerTop: number,
  h: number, outerHex: string, innerHex: string, topHex: string,
  segs = 8, rotY = Math.PI / 8
): void {
  if (h <= 1e-4) return;
  const n = Math.max(4, Math.round(segs));
  const topY = baseY + h;
  for (let i = 0; i < n; i++) {
    const a0 = rotY + (i / n) * Math.PI * 2;
    const a1 = rotY + ((i + 1) / n) * Math.PI * 2;
    const c0 = Math.cos(a0), s0 = -Math.sin(a0);
    const c1 = Math.cos(a1), s1 = -Math.sin(a1);
    const ob0: Vec3 = [cx + c0 * rOuterBot, baseY, cz + s0 * rOuterBot];
    const ob1: Vec3 = [cx + c1 * rOuterBot, baseY, cz + s1 * rOuterBot];
    const ot0: Vec3 = [cx + c0 * rOuterTop, topY, cz + s0 * rOuterTop];
    const ot1: Vec3 = [cx + c1 * rOuterTop, topY, cz + s1 * rOuterTop];
    const ib0: Vec3 = [cx + c0 * rInnerBot, baseY, cz + s0 * rInnerBot];
    const ib1: Vec3 = [cx + c1 * rInnerBot, baseY, cz + s1 * rInnerBot];
    const it0: Vec3 = [cx + c0 * rInnerTop, topY, cz + s0 * rInnerTop];
    const it1: Vec3 = [cx + c1 * rInnerTop, topY, cz + s1 * rInnerTop];

    g.quad(ob0, ob1, ot1, ot0, outerHex, 0.92 + 0.1 * Math.cos(a0 - 0.55));
    g.quad(ib1, ib0, it0, it1, innerHex, 0.84 + 0.08 * Math.cos(a0 + 2.4));
    g.quad(it0, ot0, ot1, it1, topHex, 1.04);
    g.quad(ib0, ib1, ob1, ob0, outerHex, 0.78);
  }
}

/** Outward-CCW tapered 3D tube along `pts` with right-handed `(U, V, T)` cross-section frames. */
function addTube(
  g: TgGeoBuilder, pts: Vec3[], radii: number[], hex: string,
  sides = 7, glow = 0.0, capEnds = true
): void {
  if (pts.length < 2) return;
  const nSides = Math.max(4, Math.round(sides));
  const rings: Vec3[][] = [];

  for (let k = 0; k < pts.length; k++) {
    const prev = pts[Math.max(0, k - 1)];
    const next = pts[Math.min(pts.length - 1, k + 1)];
    let tx = next[0] - prev[0], ty = next[1] - prev[1], tz = next[2] - prev[2];
    const tLen = Math.max(1e-5, Math.hypot(tx, ty, tz));
    tx /= tLen; ty /= tLen; tz /= tLen;

    const rx = Math.abs(ty) < 0.88 ? 0 : 1;
    const ry = Math.abs(ty) < 0.88 ? 1 : 0;
    let ux = ry * tz, uy = -rx * tz, uz = rx * ty - ry * tx;
    const uLen = Math.max(1e-5, Math.hypot(ux, uy, uz));
    ux /= uLen; uy /= uLen; uz /= uLen;
    const vx = ty * uz - tz * uy, vy = tz * ux - tx * uz, vz = tx * uy - ty * ux;

    const r = Math.max(0.002, radii[Math.min(k, radii.length - 1)]);
    const p = pts[k];
    const ring: Vec3[] = [];
    for (let i = 0; i < nSides; i++) {
      const a = (i / nSides) * Math.PI * 2;
      const ca = Math.cos(a) * r, sa = Math.sin(a) * r;
      ring.push([p[0] + ux * ca + vx * sa, p[1] + uy * ca + vy * sa, p[2] + uz * ca + vz * sa]);
    }
    rings.push(ring);
  }

  for (let k = 0; k < rings.length - 1; k++) {
    const rA = rings[k], rB = rings[k + 1];
    for (let i = 0; i < nSides; i++) {
      const j = (i + 1) % nSides;
      g.quad(rA[i], rA[j], rB[j], rB[i], hex, 0.92 + 0.12 * Math.sin((i / nSides) * Math.PI * 2 + 0.6), glow);
    }
  }

  if (capEnds) {
    const first = pts[0], r0 = rings[0];
    const last = pts[pts.length - 1], rN = rings[rings.length - 1];
    for (let i = 0; i < nSides; i++) {
      const j = (i + 1) % nSides;
      g.tri(first[0], first[1], first[2], r0[j][0], r0[j][1], r0[j][2], r0[i][0], r0[i][1], r0[i][2], hex, 0.9, glow);
      g.tri(last[0], last[1], last[2], rN[i][0], rN[i][1], rN[i][2], rN[j][0], rN[j][1], rN[j][2], hex, 1.04, glow);
    }
  }
}

/** Plump outward-CCW 3D bryophyte moss cushion clamped to `y >= 0.002` with sunlit chartreuse crown. */
function addMossCushion(
  g: TgGeoBuilder, cx: number, cy: number, cz: number,
  rx: number, ry: number, rz: number, seed: number, rings = 4, segs = 8
): void {
  const nR = Math.max(3, rings), nS = Math.max(6, segs);
  const phiMax = Math.PI * 0.64;
  const sample = (rIdx: number, sIdx: number): { p: Vec3; ny: number } => {
    const phi = (rIdx / nR) * phiMax;
    const theta = (sIdx / nS) * Math.PI * 2;
    const sp = Math.sin(phi), cp = Math.cos(phi);
    const nx = sp * Math.cos(theta), ny = cp, nz = -sp * Math.sin(theta);
    const wobble = 1.0 + 0.14 * Math.sin(theta * 3 + seed) * Math.sin(phi * 1.9 + seed * 0.6);
    return {
      p: [cx + nx * rx * wobble, Math.max(0.002, cy + ny * ry * wobble), cz + nz * rz * wobble],
      ny,
    };
  };

  for (let r = 0; r < nR; r++) {
    for (let s = 0; s < nS; s++) {
      const sNext = (s + 1) % nS;
      const a = sample(r, s), b = sample(r + 1, s), c = sample(r + 1, sNext), d = sample(r, sNext);
      const avgY = (a.ny + b.ny + c.ny) / 3;
      const hex = avgY > 0.72 ? PAL.mossHighlight : avgY > 0.36 ? PAL.mossVelvet : avgY > 0.05 ? PAL.mossCrown : PAL.mossDeep;
      const sh = 0.88 + 0.2 * Math.max(0, avgY);
      g.tri(a.p[0], a.p[1], a.p[2], b.p[0], b.p[1], b.p[2], c.p[0], c.p[1], c.p[2], hex, sh);
      if (r > 0) g.tri(a.p[0], a.p[1], a.p[2], c.p[0], c.p[1], c.p[2], d.p[0], d.p[1], d.p[2], hex, sh * 0.97);
    }
  }
}

/** Outward-CCW Campanian terracotta water-carrier's hydria with cream slip collar & twin strap handles. */
function addHydria(g: TgGeoBuilder, cx: number, baseY: number, cz: number, height = 0.54): void {
  const profile: [number, number, string][] = [
    [0.0, 0.11, PAL.terracotta],
    [0.11, 0.14, PAL.terracotta],
    [0.44, 0.27, PAL.terracotta],
    [0.68, 0.24, PAL.terracottaSlip],
    [0.8, 0.11, PAL.terracottaSlip],
    [0.94, 0.1, PAL.terracotta],
    [1.0, 0.145, PAL.terracotta],
  ];
  for (let i = 0; i < profile.length - 1; i++) {
    const [y0, r0, hex] = profile[i];
    const [y1, r1] = profile[i + 1];
    addPrism(g, cx, baseY + y0 * height, cz, r0 * height, r1 * height, (y1 - y0) * height, hex, 10, 0, 0, i === profile.length - 2, i === 0);
  }
  addPrism(g, cx, baseY + height * 0.96, cz, height * 0.085, height * 0.085, 0.015, PAL.waterDeep, 8, 0, 0, true, false);
  for (const sx of [-1, 1]) {
    addTube(
      g,
      [
        [cx + sx * height * 0.1, baseY + height * 0.87, cz],
        [cx + sx * height * 0.25, baseY + height * 0.86, cz],
        [cx + sx * height * 0.27, baseY + height * 0.72, cz],
        [cx + sx * height * 0.2, baseY + height * 0.58, cz],
      ],
      [0.018, 0.02, 0.02, 0.018],
      PAL.terracotta,
      6,
      0,
      false
    );
  }
}

/**
 * Carved travertine lion-head protome (`protome leonina`) with 12 radiating mane tufts,
 * sculpted brow/snout/jowls/jaw, and verdigris bronze spout pipe (`saliente`) facing local `+Z`.
 */
function addLionProtome(
  g: TgGeoBuilder, cx: number, cy: number, cz: number, yaw: number, scale = 1.0
): Vec3 {
  const cyaw = Math.cos(yaw), syaw = Math.sin(yaw);
  const toWorld = (lx: number, ly: number, lz: number): Vec3 => [
    cx + (lx * cyaw + lz * syaw) * scale,
    cy + ly * scale,
    cz + (-lx * syaw + lz * cyaw) * scale,
  ];
  const localBox = (lx: number, lyBot: number, lz: number, w: number, h: number, d: number, hex: string) => {
    const p = toWorld(lx, lyBot, lz);
    g.box(p[0], p[1], p[2], w * scale, h * scale, d * scale, hex, -yaw);
  };

  // Stepped circular stone medallion flush against pillar
  addTube(g, [toWorld(0, 0, -0.02), toWorld(0, 0, 0.032)], [0.2 * scale, 0.185 * scale], PAL.travertineWarm, 12, 0, true);

  // 12 sculpted radiating mane locks
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.14;
    const ca = Math.cos(a), sa = Math.sin(a);
    addTube(
      g,
      [toWorld(ca * 0.09, sa * 0.09, 0.03), toWorld(ca * 0.155, sa * 0.155, 0.055), toWorld(ca * 0.2, sa * 0.2, 0.022)],
      [0.044 * scale, 0.036 * scale, 0.015 * scale],
      i % 2 === 0 ? PAL.travertineWarm : PAL.travertineShadow,
      5,
      0,
      true
    );
  }

  // Leonine crown, furrowed brow, ears, deep eye sockets, whisker jowls, snout & open lower jaw
  localBox(0, -0.02, 0.06, 0.18, 0.16, 0.09, PAL.travertine);
  localBox(0, 0.065, 0.095, 0.17, 0.045, 0.06, PAL.travertinePolished);
  for (const sx of [-1, 1]) {
    localBox(sx * 0.085, 0.105, 0.05, 0.042, 0.046, 0.04, PAL.travertineWarm);
    localBox(sx * 0.046, 0.03, 0.105, 0.032, 0.026, 0.025, PAL.travertineWet);
    localBox(sx * 0.055, -0.048, 0.115, 0.072, 0.062, 0.062, PAL.travertinePolished);
  }
  localBox(0, -0.005, 0.125, 0.056, 0.072, 0.058, PAL.travertinePolished);
  localBox(0, -0.108, 0.092, 0.115, 0.042, 0.072, PAL.travertineWarm);

  // Aged bronze rosette collar + verdigris bronze spout pipe (`fistula`)
  addTube(g, [toWorld(0, -0.052, 0.09), toWorld(0, -0.056, 0.145)], [0.046 * scale, 0.038 * scale], PAL.agedBronze, 8, 0, true);
  const spoutEnd = toWorld(0, -0.082, 0.285);
  addTube(
    g,
    [toWorld(0, -0.058, 0.135), toWorld(0, -0.068, 0.215), spoutEnd],
    [0.029 * scale, 0.026 * scale, 0.023 * scale],
    PAL.verdigris,
    8,
    0,
    true
  );
  return spoutEnd;
}

/** Parabolic glistening cerulean water jet with impact froth bulb and concentric ripple rings. */
function addWaterArc(g: TgGeoBuilder, start: Vec3, splashPos: Vec3, rStart = 0.02, rEnd = 0.032): void {
  const steps = 10;
  const pts: Vec3[] = [];
  const radii: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    pts.push([
      start[0] + (splashPos[0] - start[0]) * t,
      start[1] * (1 - t * t) + splashPos[1] * (t * t) + 0.04 * t * (1 - t),
      start[2] + (splashPos[2] - start[2]) * t,
    ]);
    radii.push(rStart + (rEnd - rStart) * t);
  }
  addTube(g, pts, radii, PAL.waterFoam, 7, 0, false);
  addPrism(g, splashPos[0], splashPos[1], splashPos[2], 0.085, 0.03, 0.045, PAL.waterFoam, 8, 0, 0, true, false);
  addHollowRing(g, splashPos[0], splashPos[1] + 0.004, splashPos[2], 0.16, 0.155, 0.12, 0.125, 0.012, PAL.waterFoam, PAL.waterBright, PAL.waterFoam, 12, 0);
  addHollowRing(g, splashPos[0], splashPos[1] + 0.002, splashPos[2], 0.26, 0.255, 0.225, 0.23, 0.008, PAL.waterBright, PAL.waterMid, PAL.waterFoam, 14, 0.2);
}

/** Sculpted Roman bronze-and-travertine `pigna` (pinecone) fountain finial. */
function addPignaFinial(g: TgGeoBuilder, cx: number, baseY: number, cz: number, scale = 1.0): void {
  addPrism(g, cx, baseY, cz, 0.095 * scale, 0.072 * scale, 0.04 * scale, PAL.travertineWarm, 8);
  addPrism(g, cx, baseY + 0.04 * scale, cz, 0.068 * scale, 0.096 * scale, 0.055 * scale, PAL.agedBronze, 8);
  addPrism(g, cx, baseY + 0.095 * scale, cz, 0.096 * scale, 0.082 * scale, 0.065 * scale, PAL.verdigris, 8, Math.PI / 8);
  addPrism(g, cx, baseY + 0.16 * scale, cz, 0.082 * scale, 0.042 * scale, 0.05 * scale, PAL.agedBronze, 8);
  addPrism(g, cx, baseY + 0.21 * scale, cz, 0.042 * scale, 0.0, 0.035 * scale, PAL.giltBronze, 8);
}

/** Trailing 3D *Hedera* ivy stem and sculpted cordate leaves climbing a damp pillar cheek. */
function addIvyVine(g: TgGeoBuilder, cx: number, baseY: number, cz: number, climbH: number): void {
  const segs = 7;
  const stem: Vec3[] = [];
  const rads: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    stem.push([cx - 0.015 - 0.015 * Math.sin(t * Math.PI), baseY + t * climbH, cz + Math.sin(t * Math.PI * 2.1) * 0.09]);
    rads.push(0.015 * (1 - t * 0.45));
  }
  addTube(g, stem, rads, PAL.mossDeep, 5, 0, false);

  for (let i = 1; i <= segs; i++) {
    const pt = stem[i];
    const side = i % 2 === 0 ? 1 : -1;
    const lx = pt[0] - 0.025, ly = pt[1], lz = pt[2] + side * 0.055;
    const sz = 0.068 - (i / Math.max(1, segs)) * 0.018;
    const hex = i % 2 === 0 ? PAL.ivyDark : PAL.ivyMid;
    const pTop: Vec3 = [lx + 0.01, ly + sz * 0.65, lz];
    const pBot: Vec3 = [lx - 0.018, ly - sz * 0.72, lz];
    const pL: Vec3 = [lx - 0.008, ly + sz * 0.05, lz - sz * 0.65];
    const pR: Vec3 = [lx - 0.008, ly + sz * 0.05, lz + sz * 0.65];
    g.quad(pTop, pR, pBot, pL, hex, 1.02);
    g.quad(pTop, pL, pBot, pR, hex, 0.82);
  }
}

/** Small bracketed bronze votive *lucerna* oil lamp (subtle honey-amber glow strictly at Dusk/Night). */
function addVotiveLamp(g: TgGeoBuilder, cx: number, cy: number, cz: number): void {
  addTube(g, [[cx - 0.02, cy - 0.08, cz], [cx + 0.06, cy - 0.02, cz], [cx + 0.12, cy, cz]], [0.014, 0.013, 0.012], PAL.ironCramp, 5, 0, true);
  addPrism(g, cx + 0.12, cy, cz, 0.036, 0.055, 0.036, PAL.agedBronze, 8);
  addPrism(g, cx + 0.12, cy + 0.036, cz, 0.055, 0.032, 0.018, PAL.giltBronze, 8);
  addPrism(g, cx + 0.145, cy + 0.05, cz, 0.022, 0.008, 0.048, PAL.lampFlame, 6, 0, 0.65);
}

/**
 * Variant 0 (Default): Iconic Roman rectangular interlocking-slab street *lacus* with stepped
 * silex/travertine splash apron, front runoff gutter, forged iron cramps, hand-worn dipping rim,
 * cerulean pool, carved lion-head *saliente* pillar with terracotta cap & *pigna* finial, and moss.
 */
function buildRectangularLacus(): BufferGeometry {
  const g = new TgGeoBuilder();

  // 1. Stepped Silex & Travertine Splash Apron (`y = 0.00 .. 0.12`, bounded inside `2.64 x 2.28 m`)
  g.box(0, 0, 0, 2.58, 0.09, 2.22, PAL.silex);
  const apronTiles: [number, number, number, number, string][] = [
    [-0.95, 0.84, 0.68, 0.48, PAL.travertineWarm],
    [0.95, 0.84, 0.68, 0.48, PAL.travertine],
    [-0.95, -0.84, 0.68, 0.48, PAL.silexWarm],
    [0.95, -0.84, 0.68, 0.48, PAL.travertineWarm],
    [-1.08, 0.0, 0.42, 1.12, PAL.travertineShadow],
    [1.08, 0.0, 0.42, 1.12, PAL.travertineWarm],
    [0.0, -0.96, 1.16, 0.3, PAL.peperino],
  ];
  for (const [tx, tz, tw, td, col] of apronTiles) g.box(tx, 0.04, tz, tw, 0.08, td, col);

  // Recessed front runoff splash-gutter (`canalis`) + front-left kneeling stone block
  g.box(-0.56, 0.04, 0.96, 0.14, 0.08, 0.3, PAL.travertineShadow);
  g.box(0.56, 0.04, 0.96, 0.14, 0.08, 0.3, PAL.travertineShadow);
  g.box(0.0, 0.04, 1.07, 1.04, 0.075, 0.09, PAL.travertineWarm);
  g.box(0.0, 0.055, 0.94, 0.98, 0.032, 0.19, PAL.waterDeep);
  g.box(-0.78, 0.12, 0.93, 0.46, 0.11, 0.24, PAL.travertinePolished);

  // 2. Stepped Molded Travertine Podium (`y = 0.12 .. 0.24`)
  g.box(0, 0.12, 0, 2.1, 0.07, 1.74, PAL.travertineWarm);
  g.box(0, 0.19, 0, 1.98, 0.05, 1.62, PAL.travertineShadow);

  // 3. Four Interlocking Monolithic Travertine Basin Slabs (`y = 0.24 .. 0.94`)
  g.box(0, 0.24, 0.67, 1.88, 0.7, 0.18, PAL.travertine);
  g.box(0, 0.24, -0.67, 1.88, 0.7, 0.18, PAL.travertineWarm);
  g.box(-0.85, 0.24, 0, 0.18, 0.7, 1.16, PAL.travertineWarm);
  g.box(0.85, 0.24, 0, 0.18, 0.7, 1.16, PAL.travertine);

  // Corner pilasters, forged iron double-dovetail cramps (`ferreae ansae`), and molded slab rails
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      g.box(sx * 0.92, 0.24, sz * 0.74, 0.14, 0.7, 0.14, PAL.travertinePolished);
      g.box(sx * 0.95, 0.84, sz * 0.64, 0.05, 0.045, 0.16, PAL.ironCramp);
      g.box(sx * 0.82, 0.84, sz * 0.77, 0.16, 0.045, 0.05, PAL.ironCramp);
    }
    g.box(sx * 0.945, 0.24, 0, 0.04, 0.12, 1.18, PAL.travertineWet);
    g.box(sx * 0.945, 0.78, 0, 0.035, 0.08, 1.18, PAL.travertinePolished);
  }
  g.box(0, 0.24, 0.765, 1.54, 0.12, 0.04, PAL.travertineWet);
  g.box(0, 0.78, 0.765, 1.54, 0.08, 0.035, PAL.travertinePolished);

  // 4. Overhanging Bullnose Coping Rim with Hand-Worn Concave Dips & Front Overflow Weir
  g.box(-0.74, 0.93, 0.71, 0.52, 0.12, 0.24, PAL.travertine);
  g.box(-0.29, 0.93, 0.71, 0.36, 0.095, 0.24, PAL.travertinePolished);
  g.box(0.0, 0.93, 0.71, 0.22, 0.032, 0.25, PAL.travertineWet);
  g.box(0.29, 0.93, 0.71, 0.36, 0.095, 0.24, PAL.travertinePolished);
  g.box(0.74, 0.93, 0.71, 0.52, 0.12, 0.24, PAL.travertine);
  g.box(-0.68, 0.93, -0.71, 0.64, 0.12, 0.24, PAL.travertineWarm);
  g.box(0.68, 0.93, -0.71, 0.64, 0.12, 0.24, PAL.travertineWarm);
  for (const sx of [-1, 1]) {
    g.box(sx * 0.89, 0.93, -0.42, 0.24, 0.12, 0.42, PAL.travertine);
    g.box(sx * 0.89, 0.93, 0.0, 0.24, 0.098, 0.42, PAL.travertinePolished);
    g.box(sx * 0.89, 0.93, 0.42, 0.24, 0.12, 0.42, PAL.travertine);
  }

  // 5. Hollowed Wet Interior, Layered Cerulean Water Surface (`y = 0.962`), & Weir Overflow Trickle
  g.box(0, 0.26, 0, 1.52, 0.1, 1.16, PAL.travertineWet);
  g.box(0, 0.9, 0, 1.52, 0.045, 1.16, PAL.waterDeep);
  g.box(0, 0.942, 0.02, 1.32, 0.014, 0.96, PAL.waterMid);
  g.box(0, 0.954, 0.04, 0.84, 0.008, 0.58, PAL.waterBright);
  addTube(
    g,
    [[0, 0.96, 0.58], [0, 0.958, 0.82], [0, 0.91, 0.855], [0, 0.55, 0.865], [0, 0.09, 0.93]],
    [0.022, 0.022, 0.02, 0.018, 0.028],
    PAL.waterFoam,
    5,
    0,
    false
  );

  // 6. Carved Travertine Water Pillar (`Pila / Saliente`) on Rear Wall (`y = 0.12 .. 2.20`)
  g.box(0, 0.12, -0.82, 0.72, 0.24, 0.48, PAL.travertineShadow);
  g.box(0, 0.36, -0.82, 0.64, 1.42, 0.42, PAL.travertine);
  g.box(0, 1.04, -1.035, 0.44, 0.56, 0.03, PAL.travertineWarm);
  for (const sx of [-1, 1]) {
    g.box(sx * 0.31, 0.36, -0.62, 0.09, 1.42, 0.09, PAL.travertinePolished);
    g.box(sx * 0.31, 0.36, -1.01, 0.09, 1.42, 0.09, PAL.travertineWarm);
    g.box(sx * 0.31, 0.36, -0.62, 0.125, 0.08, 0.125, PAL.travertineShadow);
    g.box(sx * 0.31, 1.7, -0.62, 0.13, 0.08, 0.13, PAL.travertinePolished);
  }
  g.box(0, 1.78, -0.82, 0.76, 0.06, 0.52, PAL.travertinePolished);
  g.box(0, 1.84, -0.82, 0.82, 0.045, 0.56, PAL.travertine);
  g.gableRoof(0, 1.885, -0.82, 0.78, 0.54, 0.13, PAL.kilnTileA, PAL.travertinePolished);
  g.box(0, 1.99, -0.82, 0.8, 0.035, 0.065, PAL.kilnTileB);
  addPignaFinial(g, 0, 2.005, -0.82, 0.78);

  // 7. Carved Lion-Head Protome (`Protome Leonina`) & Parabolic Cerulean Water Arc
  const spoutTip = addLionProtome(g, 0, 1.46, -0.61, 0, 1.0);
  addWaterArc(g, spoutTip, [0, 0.962, 0.05], 0.021, 0.033);

  // 8. Storytelling Details: Dusk Oil Lamp, Trailing Ivy, Resting Hydria & 3D Bryophyte Moss
  addVotiveLamp(g, 0.32, 1.54, -0.78);
  addIvyVine(g, -0.34, 0.28, -0.82, 1.42);
  addHydria(g, 1.01, 0.12, 0.72, 0.54);

  const mossSpots: [number, number, number, number, number, number, number][] = [
    [-0.24, 0.24, 0.81, 0.14, 0.075, 0.1, 1.2],
    [0.22, 0.24, 0.82, 0.12, 0.068, 0.09, 2.7],
    [-0.98, 0.19, 0.58, 0.16, 0.085, 0.13, 3.9],
    [-1.02, 0.14, -0.44, 0.17, 0.09, 0.14, 5.1],
    [1.01, 0.14, -0.52, 0.15, 0.08, 0.12, 6.4],
    [-0.44, 0.25, -0.88, 0.14, 0.085, 0.13, 7.8],
    [0.44, 0.25, -0.86, 0.13, 0.078, 0.12, 9.2],
    [-0.88, 1.05, -0.7, 0.13, 0.065, 0.11, 10.6],
    [-0.76, 1.05, -0.74, 0.095, 0.05, 0.085, 11.4],
    [0.42, 1.05, -0.7, 0.105, 0.052, 0.085, 12.9],
  ];
  for (const [mx, my, mz, rx, ry, rz, seed] of mossSpots) {
    addMossCushion(g, mx, my, mz, rx, ry, rz, seed, 4, 8);
  }

  return g.build();
}

/**
 * Variant 1: Molded octagonal Roman plaza *lacus* on a two-step octagonal travertine plinth,
 * central carved column with four cardinal lion-head spouts pouring four glistening cerulean arcs,
 * bronze *pigna* finial, resting hydria, and plump 3D moss cushions.
 */
function buildOctagonalLacus(): BufferGeometry {
  const g = new TgGeoBuilder();
  const rot8 = Math.PI / 8;

  // 1. Two-step octagonal travertine podium (`r <= 1.15`, bounded inside `2.8 x 2.4 m`)
  addPrism(g, 0, 0.0, 0, 1.15, 1.12, 0.11, PAL.silexWarm, 8, rot8);
  addPrism(g, 0, 0.11, 0, 1.02, 0.99, 0.11, PAL.travertineWarm, 8, rot8);

  // 2. Molded octagonal interlocking travertine basin wall & cantilevered coping rim
  addHollowRing(g, 0, 0.22, 0, 0.92, 0.89, 0.72, 0.72, 0.09, PAL.travertineShadow, PAL.travertineWet, PAL.travertineWarm, 8, rot8);
  addHollowRing(g, 0, 0.31, 0, 0.88, 0.88, 0.72, 0.72, 0.56, PAL.travertine, PAL.travertineWet, PAL.travertineWarm, 8, rot8);
  addHollowRing(g, 0, 0.87, 0, 0.95, 0.94, 0.7, 0.71, 0.11, PAL.travertinePolished, PAL.travertine, PAL.travertinePolished, 8, rot8);

  for (let i = 0; i < 8; i++) {
    const a = rot8 + (i / 8) * Math.PI * 2;
    g.box(Math.cos(a) * 0.89, 0.8, -Math.sin(a) * 0.89, 0.08, 0.045, 0.08, PAL.ironCramp, -a);
  }

  // 3. Cerulean octagonal water pool (`y = 0.84`)
  addPrism(g, 0, 0.24, 0, 0.73, 0.73, 0.08, PAL.travertineWet, 8, rot8);
  addPrism(g, 0, 0.79, 0, 0.73, 0.73, 0.045, PAL.waterDeep, 8, rot8);
  addPrism(g, 0, 0.835, 0, 0.64, 0.64, 0.014, PAL.waterMid, 8, rot8);
  addPrism(g, 0, 0.848, 0, 0.44, 0.44, 0.008, PAL.waterBright, 8, rot8);

  // 4. Central octagonal `saliente` column + molded cornice + `pigna` finial (`y = 0.22 .. 2.17`)
  addPrism(g, 0, 0.22, 0, 0.32, 0.28, 0.72, PAL.travertineWet, 8, rot8);
  addPrism(g, 0, 0.94, 0, 0.27, 0.25, 0.82, PAL.travertine, 8, rot8);
  addPrism(g, 0, 1.76, 0, 0.32, 0.35, 0.08, PAL.travertinePolished, 8, rot8);
  addPrism(g, 0, 1.84, 0, 0.34, 0.16, 0.1, PAL.kilnTileA, 8, rot8);
  addPignaFinial(g, 0, 1.94, 0, 0.92);

  // 5. Four cardinal lion-head protomes & glistening cerulean water arcs
  const cardinals: [number, number, number][] = [
    [0, 1, 0],
    [1, 0, Math.PI / 2],
    [0, -1, Math.PI],
    [-1, 0, -Math.PI / 2],
  ];
  for (const [dx, dz, yaw] of cardinals) {
    const spout = addLionProtome(g, dx * 0.22, 1.44, dz * 0.22, yaw, 0.74);
    addWaterArc(g, spout, [dx * 0.54, 0.855, dz * 0.54], 0.016, 0.025);
  }

  // 6. Resting terracotta hydria, Dusk oil lamp, and plump 3D moss cushions
  addHydria(g, 1.13, 0.0, 0.58, 0.5);
  addVotiveLamp(g, 0.19, 1.66, 0.18);

  const octMoss: [number, number, number, number, number, number, number][] = [
    [-0.94, 0.12, 0.38, 0.15, 0.08, 0.13, 1.5],
    [-0.64, 0.23, -0.68, 0.14, 0.075, 0.12, 3.1],
    [0.66, 0.23, -0.64, 0.13, 0.072, 0.11, 4.8],
    [0.28, 0.12, 0.94, 0.14, 0.075, 0.11, 6.2],
    [-0.58, 0.98, -0.58, 0.11, 0.055, 0.1, 7.9],
    [-0.78, 0.98, 0.24, 0.1, 0.05, 0.09, 9.3],
  ];
  for (const [mx, my, mz, rx, ry, rz, seed] of octMoss) {
    addMossCushion(g, mx, my, mz, rx, ry, rz, seed, 4, 8);
  }

  return g.build();
}

export const PROP_SHARD_U02: UrbanPropBlueprint[] = [
  {
    meta: {
      id: "prop:rome:u02-lacus-fountain",
      title: "Roman Travertine Street Lacus Fountain",
      latinName: "Lacus publicus cum saliente",
      category: "prop",
      culture: "roman",
      eraSpan: [-312, 537],
      dimensionsM: [2.8, 2.4, 2.2],
      materials: [
        "Tivoli Travertine (Lapis Tiburtinus)",
        "Silex Leucitite Basalt",
        "Lead-Set Forged Iron Cramps",
        "Verdigris Cast Bronze",
        "Cerulean Aqueduct Water",
        "Campanian Terracotta",
        "3D Bryophyte Moss",
      ],
      tinyGladeDetails: [
        "Stepped travertine & silex splash apron with recessed front runoff gutter and kneeling block",
        "Four interlocking molded travertine basin slabs clasped by forged iron corner cramps",
        "Hand-worn concave dipping grooves along the bullnose drinking rim and central overflow notch",
        "Carved lion-head protome (protome leonina) with 12 radiating mane tufts and verdigris bronze spout",
        "Parabolic cerulean water jet, splash froth crown, concentric ripples, and bronze pigna pinecone finial",
        "Plump 3D bryophyte moss cushions, trailing Hedera ivy, resting terracotta hydria, and Dusk oil lamp",
      ],
      historicalSources: [
        "Frontinus, De aquaeductu urbis Romae II.78–87 (591 aqueduct-fed public lacus in Rome, AD 97)",
        "Pliny the Elder, Naturalis Historia 36.121 (Agrippa's 33 BCE program of 700 lacus and 500 salientes)",
        "Curiosum & Notitia Regionum Urbis Romae (1,352 lacus across the 14 Augustan regiones, 4th c. CE)",
        "Platner & Ashby, A Topographical Dictionary of Ancient Rome (1929), s.v. 'Lacus'",
        "LTUR (Steinby, Lexicon Topographicum Urbis Romae) III, s.v. 'Lacus' & 'Nymphaea'",
        "Claridge, Rome: An Oxford Archaeological Guide (2nd ed., 2010), aqueduct distribution & Campus Martius bronze Pigna",
        "Lanciani, Forma Urbis Romae (1893–1901) & surviving Pompeian street lacus stone-slab comparanda",
      ],
      districtTag: "All 14 Regiones (Compita & Street Crossings)",
      audit: {
        passed: true,
        auditedBy: "critic-c14",
        vertexCount: 8994,
        triangleCount: 2998,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Fixed addMossCushion north-pole guard that left open holes and degenerate zero-area triangles on every moss crown; aligned rectangular lacus pool height (y=0.962) with carved overflow weir and trickle; verified outward CCW winding and bounds across both variants.",
      },
    },
    propKindId: "fountain",
    slot: "street",
    floatOnWater: false,
    castShadow: true,
    viewDistanceM: 700,
    buildGeometry(variant = 0): BufferGeometry {
      return Math.abs(Math.round(variant)) % 2 === 1
        ? buildOctagonalLacus()
        : buildRectangularLacus();
    },
  },
];
