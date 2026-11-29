// Tiny Glade Central Art Database — Prop Shard U04
// Emporium Dressel-20 Olive Oil & Wine Amphora Stacks (`propKindId: 'amphorae'`, `slot: 'quay'`)
// Sculpted two-bay seasoned oak pallet rack (`tabulatum`) holding stacked globular Baetican
// Dressel-20 olive-oil amphorae and slender Campanian Dressel-1B / 2-4 spindle wine amphorae
// with pitched necks, pozzolana-lime opercula, red tituli picti bands, golden straw dunnage,
// hemp cargo lashings, wax tally tablet, Dusk-lit forged-iron harbor lamp, moss, and sherds.

import type { BufferGeometry } from "three";
import { makeRng } from "@/worlds/cities/engine/rng";
import { TG_ROMAN_PALETTE } from "../kit/tgCityKit";
import { TgGeoBuilder } from "../kit/tgGeometryKit";
import type { UrbanPropBlueprint } from "../types";

type Vec3 = [number, number, number];

const DRESSEL20_CLAYS = ["#d8a472", "#cfa06e", "#c98b58", "#dcad7b", "#c68d5e"] as const;
const WINE_CLAYS = ["#c86a43", "#be5e3c", "#d47d50", "#b5563b", "#cc744a"] as const;
const OAK_SWATCHES = [
  TG_ROMAN_PALETTE.agedOak,
  "#6b4d34",
  "#826043",
  TG_ROMAN_PALETTE.darkTimber,
] as const;
const STRAW_SWATCHES = ["#dbb769", "#caa353", "#e3c47a", "#bc9348"] as const;
const HEMP_ROPE = "#b89f72";
const HEMP_DARK = "#9d855b";
const PITCH_SEAL = "#3b2a24";
const LIME_OPERCULUM = "#e3d8c3";
const FORGED_IRON = "#454446";
const BRONZE_LAMP = TG_ROMAN_PALETTE.agedBronze;
const LAMP_FLAME = "#ffbe62";

/**
 * Rotates local `(lx, ly, lz)` by X-pitch, Z-roll, and Y-yaw, then translates to `origin`.
 * Preserves right-handedness (`det = +1`) so outward CCW triangle winding stays exact.
 */
function xformPt(
  origin: Vec3, yaw: number, tiltX: number, tiltZ: number, lx: number, ly: number, lz: number
): Vec3 {
  const cx = Math.cos(tiltX), sx = Math.sin(tiltX);
  const y1 = ly * cx - lz * sx, z1 = ly * sx + lz * cx;
  const cz = Math.cos(tiltZ), sz = Math.sin(tiltZ);
  const x2 = lx * cz - y1 * sz, y2 = lx * sz + y1 * cz;
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  return [origin[0] + x2 * cy + z1 * sy, origin[1] + y2, origin[2] - x2 * sy + z1 * cy];
}

/**
 * Outward-CCW revolved lathe solid in a tilted local frame (`x = cos(a)*r`, `z = -sin(a)*r`).
 */
function addLathe(
  g: TgGeoBuilder,
  origin: Vec3,
  yaw: number,
  tiltX: number,
  tiltZ: number,
  profile: readonly [number, number][],
  segs: number,
  hex: string,
  bandShade?: (bandIdx: number) => number,
  bandHex?: (bandIdx: number) => string,
  capBottom = true,
  capTop = true,
  glow = 0.0
): void {
  const n = Math.max(4, segs);
  const ringPt = (y: number, r: number, idx: number): Vec3 => {
    const a = (idx / n) * Math.PI * 2;
    return xformPt(origin, yaw, tiltX, tiltZ, Math.cos(a) * r, y, -Math.sin(a) * r);
  };

  for (let b = 0; b < profile.length - 1; b++) {
    const [y0, r0] = profile[b];
    const [y1, r1] = profile[b + 1];
    const col = bandHex ? bandHex(b) : hex;
    const baseSh = bandShade ? bandShade(b) : 1.0;

    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2;
      const sh = baseSh * (0.93 + 0.09 * Math.cos(a0 - 0.7));
      if (r0 <= 0.002 && r1 <= 0.002) continue;
      if (r0 <= 0.002) {
        const tip = xformPt(origin, yaw, tiltX, tiltZ, 0, y0, 0);
        const t0 = ringPt(y1, r1, i), t1 = ringPt(y1, r1, i + 1);
        g.tri(tip[0], tip[1], tip[2], t1[0], t1[1], t1[2], t0[0], t0[1], t0[2], col, sh, glow);
      } else if (r1 <= 0.002) {
        const tip = xformPt(origin, yaw, tiltX, tiltZ, 0, y1, 0);
        const b0 = ringPt(y0, r0, i), b1 = ringPt(y0, r0, i + 1);
        g.tri(b0[0], b0[1], b0[2], b1[0], b1[1], b1[2], tip[0], tip[1], tip[2], col, sh, glow);
      } else {
        g.quad(ringPt(y0, r0, i), ringPt(y0, r0, i + 1), ringPt(y1, r1, i + 1), ringPt(y1, r1, i), col, sh, glow);
      }
    }
  }

  if (capBottom && profile.length > 0 && profile[0][1] > 0.002) {
    const [yb, rb] = profile[0];
    const botC = xformPt(origin, yaw, tiltX, tiltZ, 0, yb, 0);
    for (let i = 0; i < n; i++) {
      const b0 = ringPt(yb, rb, i), b1 = ringPt(yb, rb, i + 1);
      g.tri(botC[0], botC[1], botC[2], b1[0], b1[1], b1[2], b0[0], b0[1], b0[2], hex, 0.78, glow);
    }
  }

  if (capTop && profile.length > 0 && profile[profile.length - 1][1] > 0.002) {
    const [yt, rt] = profile[profile.length - 1];
    const topC = xformPt(origin, yaw, tiltX, tiltZ, 0, yt, 0);
    for (let i = 0; i < n; i++) {
      const t0 = ringPt(yt, rt, i), t1 = ringPt(yt, rt, i + 1);
      g.tri(topC[0], topC[1], topC[2], t0[0], t0[1], t0[2], t1[0], t1[1], t1[2], hex, 1.05, glow);
    }
  }
}

/** Polyline tube in a tilted local frame (for arched amphora handles). */
function addLocalTube(
  g: TgGeoBuilder, origin: Vec3, yaw: number, tiltX: number, tiltZ: number,
  pts: readonly Vec3[], radius: number, hex: string, sides = 4
): void {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = xformPt(origin, yaw, tiltX, tiltZ, pts[i][0], pts[i][1], pts[i][2]);
    const b = xformPt(origin, yaw, tiltX, tiltZ, pts[i + 1][0], pts[i + 1][1], pts[i + 1][2]);
    g.limb(a, b, radius, radius, hex, sides);
  }
}

/** Outward-CCW pillowy gouache puff (for moss cushions & straw dunnage bolsters), clamped >= `minY`. */
function addGroundedPuff(
  g: TgGeoBuilder, cx: number, minY: number, cz: number,
  rx: number, ry: number, rz: number, hex: string, seed: number, rings = 4, segs = 7
): void {
  const rCount = Math.max(3, rings), sCount = Math.max(5, segs);
  const cy = minY + ry * 0.68;
  const sample = (ri: number, si: number): Vec3 => {
    const phi = (ri / rCount) * Math.PI;
    const theta = (si / sCount) * Math.PI * 2;
    const sinP = Math.sin(phi), cosP = Math.cos(phi);
    const wobble = 1.0 + 0.13 * Math.sin(theta * 3 + seed) * Math.sin(phi * 2 + seed * 0.7);
    const flatBot = cosP < -0.15 ? 0.68 : 1.0;
    return [
      cx + sinP * Math.cos(theta) * rx * wobble,
      Math.max(minY, cy + cosP * ry * wobble * flatBot),
      cz - sinP * Math.sin(theta) * rz * wobble,
    ];
  };

  for (let r = 0; r < rCount; r++) {
    const lift = 0.86 + 0.22 * (1.0 - r / rCount);
    for (let s = 0; s < sCount; s++) {
      const sn = (s + 1) % sCount;
      const a = sample(r, s), b = sample(r + 1, s), c = sample(r + 1, sn), d = sample(r, sn);
      if (r < rCount - 1) g.tri(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], hex, lift);
      if (r > 0) g.tri(a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2], hex, lift * 0.97);
    }
  }
}

/**
 * Baetican Dressel-20 Globular Olive Oil Amphora (`h ≈ 0.69..0.75 m`, `maxR ≈ 0.22..0.234 m`):
 * stubby basal umbilicus knob, plump ovoid-globular belly, Pompeian-red titulus pictus band,
 * short thick neck with rolled triangular rim, pine-pitch lip seal, pale lime operculum plug,
 * and twin heavy arched circular-section loop handles.
 */
function addDressel20(
  g: TgGeoBuilder, origin: Vec3, height: number, maxR: number, clayHex: string,
  yaw: number, tiltX: number, tiltZ: number, withTitulus = true
): void {
  const profile: [number, number][] = [
    [0.0, maxR * 0.16], [height * 0.06, maxR * 0.26], [height * 0.18, maxR * 0.66],
    [height * 0.36, maxR * 0.96], [height * 0.52, maxR * 1.0], [height * 0.68, maxR * 0.88],
    [height * 0.8, maxR * 0.54], [height * 0.87, maxR * 0.33], [height * 0.94, maxR * 0.35],
    [height * 0.985, maxR * 0.42], [height * 1.0, maxR * 0.34],
  ];
  addLathe(
    g, origin, yaw, tiltX, tiltZ, profile, 9, clayHex,
    (band) => (band <= 1 ? 0.88 : band >= 8 ? 0.82 : 1.0),
    (band) => (band >= 8 ? PITCH_SEAL : clayHex),
    true, false
  );

  // Pozzolana-lime & terracotta operculum stopper disc sealing the pitched mouth
  addLathe(
    g, origin, yaw, tiltX, tiltZ,
    [[height * 0.96, maxR * 0.27], [height * 1.015, maxR * 0.25], [height * 1.03, maxR * 0.11]],
    8, LIME_OPERCULUM, undefined, undefined, false, true
  );

  // Subtle Pompeian-red fiscal `titulus pictus` band painted on upper shoulder
  if (withTitulus) {
    addLathe(
      g, origin, yaw, tiltX, tiltZ,
      [[height * 0.64, maxR * 0.925], [height * 0.72, maxR * 0.79]],
      9, TG_ROMAN_PALETTE.pompeianRed, () => 0.95, undefined, false, false
    );
  }

  const handleR = Math.max(0.014, maxR * 0.088);
  for (const sx of [-1, 1]) {
    addLocalTube(g, origin, yaw, tiltX, tiltZ, [
      [sx * maxR * 0.64, height * 0.72, 0],
      [sx * maxR * 0.82, height * 0.81, 0],
      [sx * maxR * 0.74, height * 0.91, 0],
      [sx * maxR * 0.34, height * 0.92, 0],
    ], handleR, clayHex, 4);
  }
}

/**
 * Campanian/Latian Dressel-1B / Dressel 2-4 Spindle Wine Amphora (`h ≈ 0.98..1.08 m`, `maxR ≈ 0.148 m`):
 * solid pointed basal toe spike, sleek tapering spindle body, carinated shoulder,
 * tall cylindrical pitched neck with upright collar rim, cork/lime bung, and twin tall elbow handles.
 */
function addSpindleWineAmphora(
  g: TgGeoBuilder, origin: Vec3, height: number, maxR: number, clayHex: string,
  yaw: number, tiltX: number, tiltZ: number
): void {
  const profile: [number, number][] = [
    [0.0, 0.0], [height * 0.12, maxR * 0.24], [height * 0.28, maxR * 0.58],
    [height * 0.5, maxR * 0.92], [height * 0.64, maxR * 1.0], [height * 0.71, maxR * 0.44],
    [height * 0.89, maxR * 0.4], [height * 0.95, maxR * 0.52], [height * 1.0, maxR * 0.48],
  ];
  addLathe(
    g, origin, yaw, tiltX, tiltZ, profile, 8, clayHex,
    (band) => (band <= 1 ? 0.86 : band >= 6 ? 0.84 : 1.0),
    (band) => (band >= 6 ? PITCH_SEAL : clayHex),
    false, false
  );
  addLathe(
    g, origin, yaw, tiltX, tiltZ,
    [[height * 0.97, maxR * 0.37], [height * 1.02, maxR * 0.32]],
    7, LIME_OPERCULUM, undefined, undefined, false, true
  );

  const handleR = Math.max(0.011, maxR * 0.095);
  for (const sx of [-1, 1]) {
    addLocalTube(g, origin, yaw, tiltX, tiltZ, [
      [sx * maxR * 0.82, height * 0.64, 0],
      [sx * maxR * 0.94, height * 0.78, 0],
      [sx * maxR * 0.86, height * 0.92, 0],
      [sx * maxR * 0.41, height * 0.93, 0],
    ], handleR, clayHex, 4);
  }
}

/** Compact Narbonensian Gauloise-4 flat-bottomed wine jar reclining on straw dunnage. */
function addGauloise4Jar(
  g: TgGeoBuilder, origin: Vec3, height: number, maxR: number, clayHex: string,
  yaw: number, tiltX: number, tiltZ: number
): void {
  const profile: [number, number][] = [
    [0.0, maxR * 0.36], [height * 0.16, maxR * 0.62], [height * 0.45, maxR * 1.0],
    [height * 0.68, maxR * 0.82], [height * 0.8, maxR * 0.38], [height * 0.94, maxR * 0.36],
    [height * 1.0, maxR * 0.47],
  ];
  addLathe(
    g, origin, yaw, tiltX, tiltZ, profile, 8, clayHex, undefined,
    (band) => (band === 5 ? PITCH_SEAL : clayHex), true, true
  );
  const hr = Math.max(0.01, maxR * 0.09);
  for (const sx of [-1, 1]) {
    addLocalTube(g, origin, yaw, tiltX, tiltZ, [
      [sx * maxR * 0.74, height * 0.66, 0],
      [sx * maxR * 0.84, height * 0.82, 0],
      [sx * maxR * 0.36, height * 0.88, 0],
    ], hr, clayHex, 4);
  }
}

/**
 * Builds the Emporium Dressel-20 Olive Oil & Wine Amphora Stack geometry.
 * Strictly grounded at `y = 0` and bounded within `[-1.30, +1.30] × [-0.85, +0.85] × [0.00, 1.75]`.
 */
function buildEmporiumAmphoraStack(variant = 0): BufferGeometry {
  const g = new TgGeoBuilder();
  const vIdx = Math.abs(Math.round(variant));
  const rng = makeRng(20401 + vIdx * 131);
  const pickD20 = (i: number): string => DRESSEL20_CLAYS[(i + vIdx) % DRESSEL20_CLAYS.length];
  const pickWine = (i: number): string => WINE_CLAYS[(i + vIdx) % WINE_CLAYS.length];
  const pickOak = (i: number): string => OAK_SWATCHES[i % OAK_SWATCHES.length];

  // --- 1. Grounded Seasoned Oak Pallet Skids, Cross-Sleepers & Slatted Deck (`y = 0.00..0.17`) ---
  const skidZs = [-0.66, 0.0, 0.66] as const;
  for (let i = 0; i < skidZs.length; i++) {
    const z = skidZs[i];
    g.box(0.0, 0.0, z, 2.42, 0.088, 0.105, pickOak(i));
    for (const sx of [-1, 1]) {
      g.box(sx * 1.19, 0.0, z, 0.055, 0.094, 0.114, FORGED_IRON);
    }
  }

  const sleeperXs = [-1.12, -0.56, 0.0, 0.56, 1.12] as const;
  for (let i = 0; i < sleeperXs.length; i++) {
    g.box(sleeperXs[i], 0.085, 0.0, 0.088, 0.055, 1.52, pickOak(i + 1));
    for (const sz of [-1, 1]) {
      g.box(sleeperXs[i], 0.102, sz * 0.77, 0.032, 0.024, 0.028, TG_ROMAN_PALETTE.darkTimber);
    }
  }

  const slatCount = 8;
  for (let i = 0; i < slatCount; i++) {
    const z = -0.68 + (i / Math.max(1, slatCount - 1)) * 1.36;
    g.box(0.0, 0.138, z, 2.38, 0.032, 0.132, pickOak(i + 2));
  }

  // --- 2. Mortised Two-Bay Oak Cradle Rack (Stepped Tiny Glade Silhouette) ---
  const postSpecs: readonly [number, number, number][] = [
    [-1.12, -0.67, 1.24], [-1.12, 0.67, 1.24],
    [0.02, -0.67, 1.06], [0.02, 0.67, 1.06],
    [1.12, -0.67, 0.74], [1.12, 0.67, 0.74],
  ];
  for (let i = 0; i < postSpecs.length; i++) {
    const [px, pz, ph] = postSpecs[i];
    g.box(px, 0.16, pz, 0.085, ph, 0.085, pickOak(i));
    g.box(px, 0.16 + ph, pz, 0.102, 0.028, 0.102, TG_ROMAN_PALETTE.darkTimber);
    g.box(px, 0.188 + ph, pz, 0.068, 0.018, 0.068, TG_ROMAN_PALETTE.agedOak);
    g.box(px, 0.165, pz, 0.094, 0.042, 0.094, FORGED_IRON);
  }

  // Left-bay rails (`y = 0.56` belly rail, `y = 0.97` upper shelf clearing lower stoppers cleanly)
  for (const sz of [-1, 1]) {
    g.box(-0.55, 0.56, sz * 0.67, 1.18, 0.062, 0.056, pickOak(0));
    g.box(-0.55, 0.97, sz * 0.67, 1.18, 0.062, 0.064, pickOak(1));
    g.limb([-1.12, 1.34, sz * 0.67], [0.02, 1.16, sz * 0.67], 0.027, 0.025, pickOak(2), 4);
  }
  for (const rx of [-1.12, -0.55, 0.02]) {
    g.box(rx, 0.97, 0.0, 0.06, 0.052, 1.32, pickOak(3));
  }
  for (const rz of [-0.34, -0.1, 0.14, 0.38]) {
    g.box(-0.55, 0.98, rz, 1.08, 0.036, 0.052, pickOak(2));
  }
  g.box(-1.12, 0.56, 0.0, 0.056, 0.062, 1.32, pickOak(1));
  g.limb([-1.12, 0.22, -0.64], [-1.12, 0.56, -0.28], 0.025, 0.025, TG_ROMAN_PALETTE.darkTimber, 4);
  g.limb([-1.12, 0.22, 0.64], [-1.12, 0.56, 0.28], 0.025, 0.025, TG_ROMAN_PALETTE.darkTimber, 4);
  g.limb([-1.1, 1.01, -0.66], [-0.82, 1.29, -0.66], 0.023, 0.023, TG_ROMAN_PALETTE.darkTimber, 4);
  g.limb([-1.1, 1.01, 0.66], [-0.82, 1.29, 0.66], 0.023, 0.023, TG_ROMAN_PALETTE.darkTimber, 4);

  // Right-bay wine amphora slotted rack (`x = +0.02..+1.12`, rails at `y = 0.62..0.68`)
  for (const sz of [-1, 1]) {
    g.box(0.57, 0.62, sz * 0.67, 1.14, 0.064, 0.056, pickOak(1));
  }
  g.box(0.57, 0.62, 0.0, 1.08, 0.052, 0.056, pickOak(2));
  g.box(1.12, 0.62, 0.0, 0.056, 0.064, 1.32, pickOak(0));
  for (const bx of [0.43, 0.75]) {
    g.box(bx, 0.625, -0.33, 0.044, 0.044, 0.62, pickOak(3));
  }
  g.box(0.44, 0.625, 0.33, 0.044, 0.044, 0.62, pickOak(3));
  g.limb([1.12, 0.22, -0.64], [1.12, 0.62, -0.26], 0.025, 0.025, TG_ROMAN_PALETTE.darkTimber, 4);
  g.limb([1.12, 0.22, 0.64], [1.12, 0.62, 0.26], 0.025, 0.025, TG_ROMAN_PALETTE.darkTimber, 4);

  // --- 3. Golden Straw Dunnage (`Stramentum`) Beds, Inter-Jar Bolsters & Wisps ---
  const strawPads: readonly [number, number, number, number, number, number][] = [
    [-0.82, 0.17, -0.33, 0.24, 0.06, 0.24], [-0.29, 0.17, -0.33, 0.24, 0.06, 0.24],
    [-0.82, 0.17, 0.33, 0.24, 0.06, 0.24], [-0.29, 0.17, 0.33, 0.24, 0.06, 0.24],
    [-0.55, 0.17, 0.0, 0.31, 0.07, 0.18],
    [-0.8, 0.99, -0.22, 0.21, 0.052, 0.21], [-0.31, 0.99, -0.22, 0.21, 0.052, 0.21],
    [-0.56, 0.99, 0.26, 0.21, 0.052, 0.21],
    [0.26, 0.17, -0.33, 0.19, 0.055, 0.19], [0.59, 0.17, -0.34, 0.19, 0.055, 0.19],
    [0.91, 0.17, -0.32, 0.19, 0.055, 0.19], [0.27, 0.17, 0.32, 0.19, 0.055, 0.19],
    [0.61, 0.17, 0.31, 0.19, 0.055, 0.19], [0.92, 0.17, 0.2, 0.17, 0.085, 0.22],
  ];
  for (let i = 0; i < strawPads.length; i++) {
    const [sx, sy, sz, rx, ry, rz] = strawPads[i];
    addGroundedPuff(g, sx, sy, sz, rx, ry, rz, STRAW_SWATCHES[i % STRAW_SWATCHES.length], 1.7 + i * 2.3);
  }

  for (let i = 0; i < 20; i++) {
    const upper = i >= 13;
    const bx = upper ? rng.range(-0.98, -0.14) : rng.range(-1.05, 1.02);
    const side = i % 2 === 0 ? 1 : -1;
    const bz = upper ? side * 0.5 : side * 0.64;
    const by = upper ? 1.01 : 0.175;
    g.limb(
      [bx, by, bz],
      [
        bx + rng.range(-0.11, 0.11),
        Math.max(0.08, by + rng.range(-0.025, 0.045)),
        Math.max(-0.82, Math.min(0.82, bz + side * rng.range(0.08, 0.15))),
      ],
      0.008, 0.004, STRAW_SWATCHES[i % STRAW_SWATCHES.length], 4
    );
  }

  // --- 4. Lower Tier: Four Sculpted Baetican Dressel-20 Olive Oil Amphorae (`y = 0.18..0.95`) ---
  const lowerD20: readonly [number, number, number, number, number][] = [
    [-0.82, -0.33, 0.74, 0.035, 0.03], [-0.29, -0.33, 0.75, -0.03, -0.035],
    [-0.82, 0.33, 0.73, -0.035, 0.03], [-0.29, 0.33, 0.75, 0.03, -0.03],
  ];
  for (let i = 0; i < lowerD20.length; i++) {
    const [ax, az, ah, tx, tz] = lowerD20[i];
    addDressel20(g, [ax, 0.18, az], ah, 0.234, pickD20(i), rng.range(0, Math.PI * 2), tx, tz, true);
  }

  // --- 5. Upper Tier: Three Pyramid-Stacked Dressel-20 Oil Amphorae (`y = 1.00..1.73`) ---
  const upperD20: readonly [number, number, number, number, number][] = [
    [-0.8, -0.22, 0.7, 0.03, 0.035], [-0.31, -0.22, 0.69, -0.03, -0.03],
    [-0.56, 0.26, 0.71, -0.035, 0.02],
  ];
  for (let i = 0; i < upperD20.length; i++) {
    const [ax, az, ah, tx, tz] = upperD20[i];
    addDressel20(g, [ax, 1.0, az], ah, 0.22, pickD20(i + 2), rng.range(0, Math.PI * 2), tx, tz, i !== 1);
  }

  // --- 6. Right Bay: Five Campanian Dressel-1B / 2-4 Spindle Wine Amphorae + Reclining Gauloise-4 ---
  const wineSpecs: readonly [number, number, number, number, number][] = [
    [0.26, -0.33, 1.07, 0.04, -0.05], [0.59, -0.34, 1.03, -0.05, 0.03],
    [0.91, -0.32, 1.08, 0.03, 0.06], [0.27, 0.32, 1.04, -0.04, -0.04],
    [0.61, 0.31, 0.98, 0.06, 0.04],
  ];
  for (let i = 0; i < wineSpecs.length; i++) {
    const [wx, wz, wh, tx, tz] = wineSpecs[i];
    addSpindleWineAmphora(g, [wx, 0.18, wz], wh, 0.148, pickWine(i), rng.range(0, Math.PI * 2), tx, tz);
  }
  addGauloise4Jar(g, [0.92, 0.26, 0.07], 0.58, 0.142, "#d88e5e", -0.08, 0.94, -0.04);

  // --- 7. Twisted Hemp Cargo Lashing Ropes & Coiled Dock Rope ---
  const lashPaths: readonly Vec3[][] = [
    [[-1.12, 1.24, 0.67], [-0.74, 1.37, 0.46], [-0.56, 1.39, 0.5], [-0.38, 1.35, 0.46], [0.02, 1.12, 0.67]],
    [[-1.12, 1.24, -0.67], [-0.82, 1.38, -0.46], [-0.56, 1.38, -0.44], [-0.3, 1.36, -0.46], [0.02, 1.12, -0.67]],
    [[-1.12, 1.0, 0.02], [-0.98, 1.3, 0.02], [-0.56, 1.44, 0.02], [-0.14, 1.28, 0.02], [0.02, 1.0, 0.02]],
    [[0.02, 0.68, 0.67], [0.57, 0.72, 0.69], [1.12, 0.66, 0.67]],
  ];
  for (const path of lashPaths) {
    for (let i = 0; i < path.length - 1; i++) {
      g.limb(path[i], path[i + 1], 0.013, 0.013, i % 2 === 0 ? HEMP_ROPE : HEMP_DARK, 4);
    }
  }

  const coilSegs = 10;
  for (let turnIdx = 0; turnIdx < 2; turnIdx++) {
    const rCoil = 0.115 - turnIdx * 0.026;
    const yCoil = 0.184 + turnIdx * 0.022;
    for (let i = 0; i < coilSegs; i++) {
      const a0 = (i / coilSegs) * Math.PI * 2;
      const a1 = ((i + 1) / coilSegs) * Math.PI * 2;
      g.limb(
        [0.92 + Math.cos(a0) * rCoil, yCoil, 0.54 + Math.sin(a0) * rCoil],
        [0.92 + Math.cos(a1) * rCoil, yCoil, 0.54 + Math.sin(a1) * rCoil],
        0.013, 0.013, turnIdx === 0 ? HEMP_ROPE : HEMP_DARK, 4
      );
    }
  }

  // --- 8. Quay-Clerk's Wax Tally Tablet (`Tabula Cerata`) & Dusk Harbor Lantern ---
  g.box(0.02, 0.78, 0.725, 0.18, 0.23, 0.02, TG_ROMAN_PALETTE.agedOak);
  g.box(0.02, 0.805, 0.735, 0.142, 0.18, 0.012, "#4a3930");
  for (let row = 0; row < 3; row++) {
    g.box(0.02, 0.84 + row * 0.042, 0.742, 0.095 - row * 0.014, 0.01, 0.004, LIME_OPERCULUM);
  }

  // Scrolled forged-iron bracket & Dusk-glowing bronze harbor lamp off front-left post
  g.limb([-1.12, 1.34, 0.67], [-1.2, 1.38, 0.75], 0.011, 0.01, FORGED_IRON, 4);
  g.limb([-1.12, 1.22, 0.67], [-1.18, 1.35, 0.73], 0.009, 0.009, FORGED_IRON, 4);
  g.limb([-1.2, 1.38, 0.75], [-1.2, 1.32, 0.75], 0.007, 0.007, FORGED_IRON, 4);
  addLathe(g, [-1.2, 1.15, 0.75], 0, 0, 0, [[0.0, 0.044], [0.026, 0.052]], 6, BRONZE_LAMP);
  addLathe(g, [-1.2, 1.275, 0.75], 0, 0, 0, [[0.0, 0.058], [0.045, 0.018], [0.055, 0.0]], 6, BRONZE_LAMP);
  addLathe(
    g, [-1.2, 1.176, 0.75], 0, 0, 0,
    [[0.0, 0.038], [0.05, 0.043], [0.099, 0.036]],
    6, LAMP_FLAME, undefined, undefined, false, false, 0.92
  );
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const lx = -1.2 + Math.cos(a) * 0.046;
    const lz = 0.75 + Math.sin(a) * 0.046;
    g.limb([lx, 1.17, lz], [lx, 1.28, lz], 0.005, 0.005, FORGED_IRON, 4);
  }

  // --- 9. Tiny Glade Storytelling: Shady Quay Moss Cushions & Monte Testaccio Sherds ---
  addGroundedPuff(g, -0.96, 0.0, -0.74, 0.14, 0.068, 0.085, TG_ROMAN_PALETTE.mossCrown, 3.1, 4, 7);
  addGroundedPuff(g, -0.78, 0.0, -0.76, 0.095, 0.052, 0.068, TG_ROMAN_PALETTE.mossVelvet, 5.4, 4, 6);
  addGroundedPuff(g, 0.84, 0.0, -0.75, 0.12, 0.058, 0.075, TG_ROMAN_PALETTE.mossCrown, 7.2, 4, 7);

  g.box(-0.68, 0.0, 0.76, 0.14, 0.022, 0.095, "#c96c45", 0.34);
  g.box(-0.56, 0.0, 0.78, 0.09, 0.018, 0.072, "#d8a472", -0.52);
  g.box(0.42, 0.0, 0.76, 0.115, 0.02, 0.085, "#b5563b", 0.65);

  return g.build();
}

const EMPORIUM_AMPHORA_STACKS: UrbanPropBlueprint = {
  meta: {
    id: "prop:rome:u04-emporium-amphora-stacks",
    title: "Emporium Dressel-20 Olive Oil & Wine Amphora Stacks",
    latinName: "Amphorae Oleariae (Dressel 20) et Vinariae in Tabulato",
    category: "prop",
    culture: "roman",
    eraSpan: [-193, 476],
    dimensionsM: [2.6, 1.7, 1.75],
    materials: [
      "Seasoned oak timber (robur) pallet & cradle frame",
      "Baetican calcareous buff terracotta (Dressel 20)",
      "Campanian kiln terracotta (Dressel 1B / 2-4)",
      "Bruttian pine pitch (pix) & pozzolana-lime opercula",
      "Golden wheat-straw dunnage (stramentum)",
      "Twisted hemp cargo lashings & coiled dock rope",
      "Forged iron corner straps & bronze harbor lamp",
      "Bryophyte quay moss cushions",
    ],
    tinyGladeDetails: [
      "Stepped two-bay oak tabulatum rack with projecting mortise pegs & forged-iron skid shoes",
      "Seven plump Baetican Dressel-20 olive-oil amphorae stacked in two tiers with Pompeian-red tituli picti fiscal bands",
      "Five tall Campanian Dressel-1B / 2-4 spindle wine amphorae & reclining Gauloise-4 jar with pitched necks and arched handles",
      "Tucked golden straw dunnage bolsters, protruding reed wisps & taut diagonal hemp cargo lashings",
      "Port-clerk wax tally tablet (tabula cerata), Dusk-glowing iron harbor lamp, damp quay moss & Monte Testaccio potsherds",
    ],
    historicalSources: [
      "Lanciani FUR tavv. 40, 44 (Emporium Tiber Quay, Porticus Aemilia & Mons Testaceus)",
      "Platner-Ashby s.v. Emporium, Porticus Aemilia & Mons Testaceus",
      "LTUR II s.v. Emporium & V s.v. Testaceus Mons (E. Rodriguez Almeida)",
      "Claridge Rome pp. 402-406 (Emporium and Monte Testaccio)",
      "Dressel CIL XV.2 Table II (Dressel 20 Baetican oil & Dressel 1B/2-4 wine typology)",
      "Vitruvius De Architectura 2.9 (seasoned robur oak for damp waterfronts) & 5.12 (harbors)",
    ],
    districtTag: "Emporium & Regio XIII Aventinus",
    audit: {
      passed: true,
      auditedBy: "critic-c14",
      vertexCount: 16392,
      triangleCount: 5464,
      zeroNaN: true,
      grounded: true,
      footprintBounded: true,
      tinyGladeScore: 9,
      notes: "Rerouted hemp cargo lashings around upper Dressel-20 bellies and center valley to eliminate jar penetrations; verified outward CCW winding on all lathe/puff/limb meshes, y=0 grounding, and [-1.30,+1.30]x[-0.85,+0.85] bounds.",
    },
  },
  propKindId: "amphorae",
  slot: "quay",
  floatOnWater: false,
  castShadow: true,
  viewDistanceM: 600,
  buildGeometry: buildEmporiumAmphoraStack,
};

export const PROP_SHARD_U04: UrbanPropBlueprint[] = [EMPORIUM_AMPHORA_STACKS];
