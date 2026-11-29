// Central Tiny Glade Art Database — Prop Shard `u03`
// Velabrum & Subura Linen-Awning Market Stall (`propKindId: 'stall-linen'`, `slot: 'market'`)
// Procedural Tiny Glade gouache `BufferGeometry` via `TgGeoBuilder` with verified outward CCW winding,
// chamfered Italian oak trestle frame, 9-stripe plant-dyed madder-and-ecru catenary awning, ribbed osier
// wicker produce baskets (figs, olives, scored panis quadratus loaves, pomegranates), lathe-turned Dressel
// 2-4 and Dressel 20 terracotta amphorae, hanging bronze steelyard, painted tabula, and Dusk-lit lucerna.

import type { BufferGeometry } from "three";
import { TgGeoBuilder } from "../kit/tgGeometryKit";
import type { UrbanPropBlueprint } from "../types";

type Vec3 = [number, number, number];
type LatheRing = readonly [number, number];

// Calibrated linear-safe Tiny Glade gouache swatches (luminous values tuned for TgGeoBuilder's
// vertex-color encoding and createTinyGladePropMaterial's warm matte gouache lighting).
const SWATCH = {
  oakLight: "#c8b08f",
  oakMid: "#b69874",
  oakDark: "#9b7e5c",
  oakPlanks: ["#ceb796", "#bfa27f", "#c5aa88", "#ceb796", "#bfa27f"] as const,
  ironForged: "#8e8d93",
  bronzeWarm: "#d6ba7d",
  bronzeDark: "#b5965d",
  linenEcru: "#f4ecdc",
  linenShade: "#e3d6be",
  linenTrim: "#fbf5e8",
  madderRed: "#d88a78",
  madderDeep: "#c47564",
  saffronGold: "#e5c37b",
  saffronDeep: "#cfa962",
  woadBlue: "#8da8c2",
  woadDeep: "#7690ab",
  hempRope: "#d9c6a0",
  wickerLight: "#dec69e",
  wickerMid: "#cca97c",
  wickerDark: "#b48f64",
  clayBuff: "#e5be96",
  clayTerra: "#db9d7a",
  clayRusset: "#cf8767",
  claySamian: "#cd6f58",
  corkPitch: "#9a7c62",
  figPurple: "#9b7b9a",
  figGreen: "#b5c282",
  oliveGreen: "#aec07d",
  oliveDark: "#827885",
  breadTop: "#edd09f",
  breadBelly: "#ddba84",
  breadScore: "#c29968",
  pomegranate: "#d6776c",
  leafLush: "#9ec07d",
  leafOlive: "#b4c496",
  mossVelvet: "#96ba6e",
  mossCrown: "#b0cf7e",
  lampFlame: "#ffe39a",
} as const;

interface LatheOpts {
  closeTop?: boolean;
  closeBottom?: boolean;
  phaseRad?: number;
  glow?: number;
}

/** Verified outward-facing CCW surface of revolution around Y centered at `(cx, baseY, cz)`. */
function addLathe(
  b: TgGeoBuilder,
  cx: number,
  baseY: number,
  cz: number,
  profile: readonly LatheRing[],
  segs: number,
  hex: string,
  opts: LatheOpts = {}
): void {
  if (profile.length < 2) return;
  const n = Math.max(4, Math.round(segs));
  const phase = opts.phaseRad ?? 0;
  const glow = opts.glow ?? 0;
  const maxY = Math.max(0.001, profile[profile.length - 1][0]);

  const pt = (i: number, yOff: number, r: number): Vec3 => {
    const a = (i / n) * Math.PI * 2 + phase;
    return [cx + Math.cos(a) * r, baseY + yOff, cz - Math.sin(a) * r];
  };

  for (let k = 0; k < profile.length - 1; k++) {
    const [y0, r0] = profile[k];
    const [y1, r1] = profile[k + 1];
    if (Math.abs(y1 - y0) < 1e-5 && Math.abs(r1 - r0) < 1e-5) continue;
    const hLift = 0.94 + 0.08 * (y1 / maxY);
    for (let i = 0; i < n; i++) {
      const aMid = ((i + 0.5) / n) * Math.PI * 2 + phase;
      const sh = (0.91 + 0.1 * Math.cos(aMid - 0.6)) * hLift;
      const p0 = pt(i, y0, r0);
      const p1 = pt(i + 1, y0, r0);
      const p2 = pt(i + 1, y1, r1);
      const p3 = pt(i, y1, r1);
      if (r0 > 1e-4 && r1 > 1e-4) {
        b.quad(p0, p1, p2, p3, hex, sh, glow);
      } else if (r0 > 1e-4) {
        b.tri(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], cx, baseY + y1, cz, hex, sh, glow);
      } else if (r1 > 1e-4) {
        b.tri(cx, baseY + y0, cz, p2[0], p2[1], p2[2], p3[0], p3[1], p3[2], hex, sh, glow);
      }
    }
  }

  if (opts.closeTop !== false) {
    const [topY, topR] = profile[profile.length - 1];
    if (topR > 1e-4) {
      for (let i = 0; i < n; i++) {
        const t0 = pt(i, topY, topR);
        const t1 = pt(i + 1, topY, topR);
        b.tri(cx, baseY + topY, cz, t0[0], t0[1], t0[2], t1[0], t1[1], t1[2], hex, 1.05, glow);
      }
    }
  }
  if (opts.closeBottom !== false) {
    const [botY, botR] = profile[0];
    if (botR > 1e-4) {
      for (let i = 0; i < n; i++) {
        const b0 = pt(i, botY, botR);
        const b1 = pt(i + 1, botY, botR);
        b.tri(cx, baseY + botY, cz, b1[0], b1[1], b1[2], b0[0], b0[1], b0[2], hex, 0.78, glow);
      }
    }
  }
}

/** Verified outward-facing CCW ovoid puff for figs, olives, loaves, herbs, moss, and flame beads. */
function addPuff(
  b: TgGeoBuilder,
  cx: number,
  cy: number,
  cz: number,
  rx: number,
  ry: number,
  rz: number,
  hex: string,
  rings = 4,
  segs = 7,
  flatBottom = 0.7,
  glow = 0
): void {
  const rN = Math.max(3, Math.round(rings));
  const sN = Math.max(5, Math.round(segs));
  const pt = (r: number, s: number): Vec3 => {
    const phi = (r / rN) * Math.PI;
    const theta = (s / sN) * Math.PI * 2;
    const nyRaw = Math.cos(phi);
    const ny = nyRaw < 0 ? nyRaw * flatBottom : nyRaw;
    return [cx + Math.sin(phi) * Math.cos(theta) * rx, cy + ny * ry, cz - Math.sin(phi) * Math.sin(theta) * rz];
  };

  for (let r = 0; r < rN; r++) {
    const lift = 0.86 + 0.2 * (0.5 + 0.5 * Math.cos(((r + 0.5) / rN) * Math.PI));
    for (let s = 0; s < sN; s++) {
      const a = pt(r, s);
      const bp = pt(r + 1, s);
      const c = pt(r + 1, s + 1);
      const d = pt(r, s + 1);
      if (r < rN - 1) b.tri(a[0], a[1], a[2], bp[0], bp[1], bp[2], c[0], c[1], c[2], hex, lift, glow);
      if (r > 0) b.tri(a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2], hex, lift, glow);
    }
  }
}

/** Chamfered octagonal oak post with plinth collar and forged iron base strap. */
function addChamferedOakPost(
  b: TgGeoBuilder,
  cx: number,
  baseY: number,
  cz: number,
  r: number,
  h: number
): void {
  addLathe(
    b,
    cx,
    baseY,
    cz,
    [
      [0.0, r * 1.32],
      [0.12, r * 1.24],
      [0.16, r],
      [h - 0.14, r * 0.96],
      [h - 0.06, r * 1.18],
      [h, r * 1.12],
    ],
    8,
    SWATCH.oakMid,
    { phaseRad: Math.PI / 8 }
  );
  addLathe(b, cx, baseY + 0.04, cz, [[0, r * 1.34], [0.045, r * 1.34]], 8, SWATCH.ironForged, {
    phaseRad: Math.PI / 8,
    closeTop: false,
    closeBottom: false,
  });
}

/** Lathe-turned terracotta Dressel 2-4 wine amphora, Dressel 20 oil amphora, or lidded dolium jar. */
function addRomanAmphora(
  b: TgGeoBuilder,
  cx: number,
  baseY: number,
  cz: number,
  h: number,
  kind: "dressel2_4" | "dressel20" | "dolium",
  clayHex: string,
  rotY: number
): void {
  const cs = Math.cos(rotY);
  const sn = Math.sin(rotY);
  const off = (lx: number, ly: number, lz: number): Vec3 => [
    cx + lx * cs - lz * sn,
    baseY + ly,
    cz + lx * sn + lz * cs,
  ];

  if (kind === "dressel2_4") {
    addLathe(b, cx, baseY, cz, [[0.0, h * 0.165], [0.14, h * 0.14]], 8, SWATCH.oakDark, {
      phaseRad: Math.PI / 8,
    });
    addLathe(
      b,
      cx,
      baseY + 0.02,
      cz,
      [
        [0.0, h * 0.04],
        [h * 0.14, h * 0.08],
        [h * 0.44, h * 0.19],
        [h * 0.64, h * 0.18],
        [h * 0.72, h * 0.078],
        [h * 0.91, h * 0.072],
        [h * 0.96, h * 0.105],
        [h * 0.98, h * 0.082],
      ],
      10,
      clayHex
    );
    addLathe(b, cx, baseY + h * 0.96, cz, [[0, h * 0.055], [h * 0.045, h * 0.048]], 7, SWATCH.corkPitch, {
      closeBottom: false,
    });
    for (const sx of [-1, 1]) {
      const sh = off(sx * h * 0.15, h * 0.65, 0);
      const el = off(sx * h * 0.17, h * 0.91, 0);
      const nk = off(sx * h * 0.075, h * 0.89, 0);
      b.limb(sh, el, h * 0.024, h * 0.022, clayHex, 5);
      b.limb(el, nk, h * 0.022, h * 0.02, clayHex, 5);
    }
  } else if (kind === "dressel20") {
    addLathe(b, cx, baseY, cz, [[0.0, h * 0.2], [0.055, h * 0.22], [0.085, h * 0.18]], 10, SWATCH.hempRope);
    addLathe(
      b,
      cx,
      baseY + 0.03,
      cz,
      [
        [0.0, h * 0.06],
        [h * 0.16, h * 0.21],
        [h * 0.44, h * 0.285],
        [h * 0.68, h * 0.245],
        [h * 0.81, h * 0.115],
        [h * 0.9, h * 0.105],
        [h * 0.97, h * 0.145],
      ],
      10,
      clayHex
    );
    addLathe(b, cx, baseY + h * 0.95, cz, [[0, h * 0.085], [h * 0.04, h * 0.078]], 7, SWATCH.corkPitch, {
      closeBottom: false,
    });
    for (const sx of [-1, 1]) {
      const a = off(sx * h * 0.21, h * 0.72, 0);
      const m = off(sx * h * 0.24, h * 0.85, 0);
      const c = off(sx * h * 0.115, h * 0.88, 0);
      b.limb(a, m, h * 0.032, h * 0.03, clayHex, 5);
      b.limb(m, c, h * 0.03, h * 0.028, clayHex, 5);
    }
  } else {
    addLathe(
      b,
      cx,
      baseY,
      cz,
      [[0.0, h * 0.22], [h * 0.22, h * 0.3], [h * 0.56, h * 0.335], [h * 0.82, h * 0.29], [h * 0.92, h * 0.25], [h, h * 0.305]],
      10,
      clayHex
    );
    addLathe(
      b,
      cx,
      baseY + h * 0.99,
      cz,
      [[0.0, h * 0.245], [0.028, h * 0.235], [0.032, h * 0.055], [0.07, h * 0.042]],
      8,
      SWATCH.oakLight
    );
  }
}

/** Ribbed coiled willow wicker produce basket (*corbis*) with braided rim and twin osier handles. */
function addWickerBasket(
  b: TgGeoBuilder,
  cx: number,
  baseY: number,
  cz: number,
  rBot: number,
  rTop: number,
  h: number,
  hex: string
): void {
  const midR = (rBot + rTop) * 0.5;
  addLathe(
    b,
    cx,
    baseY,
    cz,
    [
      [0.0, rBot],
      [h * 0.22, rBot + (rTop - rBot) * 0.28 + 0.008],
      [h * 0.36, rBot + (rTop - rBot) * 0.38],
      [h * 0.58, midR + (rTop - midR) * 0.24 + 0.008],
      [h * 0.74, rBot + (rTop - rBot) * 0.78],
      [h * 0.91, rTop + 0.015],
      [h, rTop + 0.006],
    ],
    10,
    hex
  );
  addLathe(b, cx, baseY + h * 0.88, cz, [[0.0, rTop + 0.018], [h * 0.14, rTop + 0.018]], 10, SWATCH.wickerDark, {
    closeTop: false,
    closeBottom: false,
  });
  for (const sx of [-1, 1]) {
    const a: Vec3 = [cx + sx * rTop, baseY + h * 0.95, cz - 0.045];
    const m: Vec3 = [cx + sx * (rTop + 0.03), baseY + h + 0.055, cz];
    const c: Vec3 = [cx + sx * rTop, baseY + h * 0.95, cz + 0.045];
    b.limb(a, m, 0.012, 0.012, SWATCH.wickerDark, 5);
    b.limb(m, c, 0.012, 0.012, SWATCH.wickerDark, 5);
  }
}

/** Scored Pompeian *panis quadratus* round hearth bread loaf with crossed baking grooves. */
function addPanisQuadratus(b: TgGeoBuilder, cx: number, baseY: number, cz: number, r: number): void {
  addLathe(
    b,
    cx,
    baseY,
    cz,
    [[0.0, r * 0.88], [r * 0.32, r * 1.02], [r * 0.56, r * 0.94], [r * 0.72, r * 0.62], [r * 0.78, 0.01]],
    8,
    SWATCH.breadBelly
  );
  addPuff(b, cx, baseY + r * 0.56, cz, r * 0.84, r * 0.25, r * 0.84, SWATCH.breadTop, 3, 8, 0.25);
  b.box(cx, baseY + r * 0.72, cz, r * 1.48, 0.014, 0.014, SWATCH.breadScore, 0);
  b.box(cx, baseY + r * 0.72, cz, r * 1.48, 0.014, 0.014, SWATCH.breadScore, Math.PI / 2);
}

/** 9-stripe catenary-draped Roman linen awning (*velum*) with shaded underside & scalloped valances. */
function addStripedLinenCanopy(
  b: TgGeoBuilder,
  stripeA: string,
  stripeB: string,
  shadeA: string,
  shadeB: string
): void {
  const xMin = -1.66;
  const xMax = 1.66;
  const zBack = -0.98;
  const zFront = 1.0;
  const yBack = 2.745;
  const yFront = 2.005;
  const stripes = 9;
  const zSteps = 7;
  const thick = 0.022;
  const rafterXs = [-1.48, -0.74, 0.0, 0.74, 1.48];

  // Rests flush over all 5 oak rafters and drapes cleanly between bays without touching purlins
  const canopyY = (x: number, tZ: number): number => {
    const linearY = yBack + (yFront - yBack) * tZ;
    let sag = 0;
    for (let r = 0; r < rafterXs.length - 1; r++) {
      if (x >= rafterXs[r] && x <= rafterXs[r + 1]) {
        const u = (x - rafterXs[r]) / Math.max(0.001, rafterXs[r + 1] - rafterXs[r]);
        sag = 0.042 * Math.sin(u * Math.PI);
        break;
      }
    }
    const edgeDroop = Math.max(0, Math.abs(x) - 1.48) * 0.16;
    return linearY - sag - 0.022 * Math.sin(tZ * Math.PI) - edgeDroop;
  };

  for (let s = 0; s < stripes; s++) {
    const sx0 = xMin + ((xMax - xMin) * s) / stripes;
    const sx1 = xMin + ((xMax - xMin) * (s + 1)) / stripes;
    const dyed = s % 2 === 0;
    const topHex = dyed ? stripeA : stripeB;
    const underHex = dyed ? shadeA : shadeB;

    for (let sub = 0; sub < 2; sub++) {
      const x0 = sx0 + ((sx1 - sx0) * sub) / 2;
      const x1 = sx0 + ((sx1 - sx0) * (sub + 1)) / 2;
      for (let zi = 0; zi < zSteps; zi++) {
        const t0 = zi / zSteps;
        const t1 = (zi + 1) / zSteps;
        const z0 = zBack + (zFront - zBack) * t0;
        const z1 = zBack + (zFront - zBack) * t1;
        const p00: Vec3 = [x0, canopyY(x0, t0), z0];
        const p10: Vec3 = [x1, canopyY(x1, t0), z0];
        const p11: Vec3 = [x1, canopyY(x1, t1), z1];
        const p01: Vec3 = [x0, canopyY(x0, t1), z1];
        b.quad(p01, p11, p10, p00, topHex, 0.97 + 0.06 * (1 - t0));
        b.quad(
          [x0, p00[1] - thick, z0],
          [x1, p10[1] - thick, z0],
          [x1, p11[1] - thick, z1],
          [x0, p01[1] - thick, z1],
          underHex,
          0.84
        );
      }
    }

    // Scalloped front valance lobe with cream stitched hem along +Z
    const lobeSegs = 4;
    for (let k = 0; k < lobeSegs; k++) {
      const u0 = k / lobeSegs;
      const u1 = (k + 1) / lobeSegs;
      const lx0 = sx0 + (sx1 - sx0) * u0;
      const lx1 = sx0 + (sx1 - sx0) * u1;
      const yt0 = canopyY(lx0, 1);
      const yt1 = canopyY(lx1, 1);
      const d0 = 0.135 + 0.08 * Math.sin(u0 * Math.PI);
      const d1 = 0.135 + 0.08 * Math.sin(u1 * Math.PI);
      const fBotL: Vec3 = [lx0, yt0 - d0, zFront + 0.016];
      const fBotR: Vec3 = [lx1, yt1 - d1, zFront + 0.016];
      b.quad(fBotL, fBotR, [lx1, yt1, zFront], [lx0, yt0, zFront], topHex, 0.99);
      b.quad(
        [lx0, yt0 - 0.01, zFront - 0.015],
        [lx1, yt1 - 0.01, zFront - 0.015],
        [lx1, yt1 - d1, zFront],
        [lx0, yt0 - d0, zFront],
        underHex,
        0.82
      );
      b.limb(fBotL, fBotR, 0.01, 0.01, SWATCH.linenTrim, 4);
    }

    // Shorter rear drip valance along -Z
    const rtL = canopyY(sx0, 0);
    const rtR = canopyY(sx1, 0);
    b.quad([sx1, rtR - 0.125, zBack - 0.012], [sx0, rtL - 0.125, zBack - 0.012], [sx0, rtL, zBack], [sx1, rtR, zBack], topHex, 0.92);
    b.quad(
      [sx0, rtL - 0.125, zBack + 0.006],
      [sx1, rtR - 0.125, zBack + 0.006],
      [sx1, rtR - 0.01, zBack + 0.014],
      [sx0, rtL - 0.01, zBack + 0.014],
      underHex,
      0.82
    );
  }

  for (const sx of [-1, 1]) {
    const ex = sx < 0 ? xMin : xMax;
    b.limb([ex, canopyY(ex, 0) - 0.02, zBack], [ex, canopyY(ex, 1) - 0.02, zFront], 0.018, 0.018, SWATCH.linenTrim, 5);
    b.limb([ex * 0.97, canopyY(ex, 1) - 0.03, zFront - 0.08], [sx * 1.36, 1.92, 0.58], 0.011, 0.011, SWATCH.hempRope, 4);
    b.limb([ex * 0.97, canopyY(ex, 0) - 0.03, zBack + 0.08], [sx * 1.36, 2.48, -0.78], 0.011, 0.011, SWATCH.hempRope, 4);
  }
}

/** Builds the complete Tiny Glade Velabrum & Subura Roman Market Stall (`3.6 × 2.2 × 2.85 m`). */
function buildRomanMarketStallGeometry(variant = 0): BufferGeometry {
  const b = new TgGeoBuilder();
  const v = ((Math.round(variant) % 3) + 3) % 3;

  // 1. Grounded oak sill skids, chamfered octagonal posts, mortised braces & plank counter
  for (const sx of [-1, 1]) {
    const px = sx * 1.36;
    b.box(px, 0.0, -0.1, 0.14, 0.08, 1.62, SWATCH.oakDark);
    b.box(px, 0.0, 0.74, 0.14, 0.055, 0.09, SWATCH.oakDark);
    b.box(px, 0.0, -0.94, 0.14, 0.055, 0.09, SWATCH.oakDark);

    addChamferedOakPost(b, px, 0.06, 0.58, 0.056, 1.94);
    addChamferedOakPost(b, px, 0.06, -0.78, 0.058, 2.48);

    b.box(px, 0.24, -0.1, 0.075, 0.075, 1.36, SWATCH.oakMid);
    b.box(px, 0.78, -0.1, 0.085, 0.08, 1.38, SWATCH.oakMid);

    b.limb([px, 0.28, -0.74], [px, 0.78, -0.26], 0.028, 0.028, SWATCH.oakDark, 5);
    b.limb([px, 0.28, 0.54], [px, 0.78, 0.08], 0.028, 0.028, SWATCH.oakDark, 5);
    b.limb([px, 1.66, 0.58], [px - sx * 0.36, 2.0, 0.58], 0.026, 0.026, SWATCH.oakDark, 5);
    b.limb([px, 2.18, -0.78], [px - sx * 0.38, 2.52, -0.78], 0.028, 0.028, SWATCH.oakDark, 5);
    b.limb([px, 1.76, 0.58], [px, 2.12, 0.18], 0.024, 0.024, SWATCH.oakDark, 5);
  }

  b.box(0, 0.24, 0.0, 2.74, 0.065, 0.96, SWATCH.oakMid);
  b.box(0, 0.72, 0.56, 2.76, 0.14, 0.055, SWATCH.oakMid);
  b.box(0, 0.74, -0.58, 2.74, 0.1, 0.055, SWATCH.oakDark);
  b.box(0, 0.28, 0.56, 0.08, 0.52, 0.065, SWATCH.oakDark);

  for (let i = 0; i < SWATCH.oakPlanks.length; i++) {
    b.box(0, 0.85, -0.49 + i * 0.248, 3.04, 0.068, 0.236, SWATCH.oakPlanks[i]);
  }
  b.box(0, 0.84, 0.64, 3.08, 0.055, 0.045, SWATCH.oakDark);
  b.box(0, 0.918, -0.34, 2.52, 0.135, 0.42, SWATCH.oakLight);
  b.box(0, 0.918, -0.125, 2.54, 0.135, 0.032, SWATCH.oakDark);

  // Roof purlins, pendant turned acorn finials (clear of linen canopy), & 5 sloping oak rafters
  b.box(0, 1.98, 0.58, 3.12, 0.08, 0.085, SWATCH.oakMid);
  b.box(0, 2.5, -0.78, 3.12, 0.08, 0.085, SWATCH.oakMid);
  for (const sx of [-1, 1]) {
    for (const [py, pz] of [[1.98, 0.58], [2.5, -0.78]] as const) {
      addLathe(
        b,
        sx * 1.5,
        py - 0.135,
        pz,
        [[0.0, 0.005], [0.025, 0.02], [0.065, 0.046], [0.105, 0.052], [0.135, 0.032]],
        8,
        SWATCH.oakDark,
        { closeTop: false }
      );
    }
  }
  for (const rx of [-1.48, -0.74, 0.0, 0.74, 1.48]) {
    b.limb([rx, 2.679, -0.96], [rx, 1.945, 0.96], 0.026, 0.024, SWATCH.oakDark, 5);
  }

  // 2. Plant-dyed striped linen canopy (madder-ecru default, saffron or woad alternates)
  const stripeMain = v === 1 ? SWATCH.saffronGold : v === 2 ? SWATCH.woadBlue : SWATCH.madderRed;
  const stripeDeep = v === 1 ? SWATCH.saffronDeep : v === 2 ? SWATCH.woadDeep : SWATCH.madderDeep;
  addStripedLinenCanopy(b, stripeMain, SWATCH.linenEcru, stripeDeep, SWATCH.linenShade);

  // 3. Four ribbed osier wicker baskets brimming with figs, olives, scored bread & pomegranates
  const b1x = -0.86;
  const b1z = 0.24;
  addWickerBasket(b, b1x, 0.918, b1z, 0.22, 0.28, 0.2, SWATCH.wickerLight);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.25;
    addPuff(b, b1x + Math.cos(a) * 0.2, 1.11, b1z + Math.sin(a) * 0.2, 0.085, 0.018, 0.065, SWATCH.leafLush, 3, 6, 0.4);
  }
  const figs: readonly [number, number, number, boolean][] = [
    [0.0, 1.175, 0.0, true], [-0.085, 1.15, 0.05, true], [0.085, 1.155, 0.04, false],
    [-0.04, 1.15, -0.085, false], [0.075, 1.145, -0.07, true], [-0.145, 1.13, -0.02, true],
    [0.14, 1.13, -0.01, true], [0.01, 1.135, 0.135, false], [-0.095, 1.125, 0.12, true],
  ];
  for (const [fx, fy, fz, purple] of figs) {
    addPuff(b, b1x + fx, fy, b1z + fz, 0.046, 0.052, 0.046, purple ? SWATCH.figPurple : SWATCH.figGreen, 4, 6, 0.65);
  }

  const b2x = -0.58;
  const b2z = -0.34;
  addWickerBasket(b, b2x, 1.053, b2z, 0.18, 0.23, 0.17, SWATCH.wickerMid);
  const olives: readonly [number, number, number, boolean][] = [
    [0.0, 1.255, 0.0, true], [-0.07, 1.24, 0.055, false], [0.07, 1.24, 0.045, true],
    [-0.065, 1.24, -0.06, true], [0.065, 1.235, -0.065, false], [0.0, 1.23, 0.11, true],
    [-0.12, 1.225, -0.005, false], [0.12, 1.225, 0.005, true], [0.01, 1.23, -0.115, true],
  ];
  for (const [ox, oy, oz, green] of olives) {
    addPuff(b, b2x + ox, oy, b2z + oz, 0.036, 0.032, 0.042, green ? SWATCH.oliveGreen : SWATCH.oliveDark, 3, 6, 0.75);
  }
  b.limb([b2x + 0.08, 1.24, b2z + 0.06], [b2x + 0.25, 1.33, b2z + 0.15], 0.011, 0.013, SWATCH.oakLight, 5);
  addPuff(b, b2x - 0.16, 1.245, b2z + 0.1, 0.075, 0.02, 0.04, SWATCH.leafOlive, 3, 6, 0.5);

  const b3x = 0.06;
  const b3z = 0.24;
  addWickerBasket(b, b3x, 0.918, b3z, 0.26, 0.33, 0.18, SWATCH.wickerLight);
  b.box(b3x, 1.09, b3z + 0.26, 0.28, 0.022, 0.14, SWATCH.linenTrim);
  b.box(b3x, 0.98, b3z + 0.34, 0.28, 0.12, 0.022, SWATCH.linenEcru);
  addPanisQuadratus(b, b3x - 0.12, 1.07, b3z - 0.03, 0.115);
  addPanisQuadratus(b, b3x + 0.12, 1.07, b3z - 0.02, 0.115);
  addPanisQuadratus(b, b3x - 0.03, 1.08, b3z + 0.11, 0.11);
  addPanisQuadratus(b, b3x + 0.02, 1.16, b3z - 0.01, 0.112);

  const b4x = 0.58;
  const b4z = -0.34;
  addWickerBasket(b, b4x, 1.053, b4z, 0.19, 0.24, 0.17, SWATCH.wickerMid);
  const poms: readonly Vec3[] = [
    [0.0, 1.265, 0.0], [-0.09, 1.24, 0.055], [0.09, 1.24, 0.045],
    [-0.075, 1.24, -0.07], [0.08, 1.235, -0.065], [0.0, 1.23, 0.115],
  ];
  for (const [px, py, pz] of poms) {
    addPuff(b, b4x + px, py, b4z + pz, 0.052, 0.048, 0.052, SWATCH.pomegranate, 4, 6, 0.78);
  }

  // Front-right breadboard + Samian (*terra sigillata*) salt bowl & front-left terracotta herb pot
  b.box(0.88, 0.918, 0.26, 0.44, 0.028, 0.32, SWATCH.oakLight, 0.08);
  addPanisQuadratus(b, 0.8, 0.946, 0.24, 0.105);
  addLathe(b, 1.03, 0.946, 0.31, [[0.0, 0.05], [0.025, 0.075], [0.068, 0.088], [0.076, 0.082]], 8, SWATCH.claySamian);
  addPuff(b, 1.03, 1.022, 0.31, 0.065, 0.028, 0.065, SWATCH.linenTrim, 3, 6, 0.5);

  addLathe(b, -1.26, 0.918, 0.42, [[0.0, 0.058], [0.11, 0.085], [0.135, 0.095]], 8, SWATCH.clayTerra);
  addPuff(b, -1.26, 1.11, 0.42, 0.09, 0.08, 0.085, SWATCH.leafLush, 4, 7, 0.65);
  addPuff(b, -1.22, 1.16, 0.44, 0.055, 0.05, 0.055, SWATCH.mossCrown, 3, 6, 0.7);

  // 4. Sculpted Roman terracotta amphorae, dolium & under-counter grain sack + bronze-hooped modius
  addRomanAmphora(b, 1.6, 0.0, 0.48, 0.92, "dressel2_4", SWATCH.clayBuff, 0.32);
  addRomanAmphora(b, 1.595, 0.0, -0.06, 0.68, "dressel20", SWATCH.clayTerra, -0.45);
  addRomanAmphora(b, 1.06, 0.0, 0.78, 0.66, "dressel2_4", SWATCH.clayRusset, 0.88);
  addRomanAmphora(b, -1.6, 0.0, 0.48, 0.86, "dressel2_4", SWATCH.clayTerra, -0.25);
  addRomanAmphora(b, -1.6, 0.0, -0.06, 0.56, "dolium", SWATCH.clayRusset, 0.2);

  addLathe(b, -0.54, 0.305, 0.04, [[0.0, 0.16], [0.14, 0.21], [0.32, 0.17], [0.39, 0.065], [0.45, 0.095]], 9, SWATCH.linenShade);
  addLathe(b, -0.54, 0.68, 0.04, [[0, 0.072], [0.022, 0.072]], 8, SWATCH.hempRope, { closeTop: false, closeBottom: false });
  addLathe(b, 0.36, 0.305, 0.1, [[0.0, 0.155], [0.3, 0.165]], 10, SWATCH.oakLight);
  for (const hy of [0.35, 0.54]) {
    addLathe(b, 0.36, hy, 0.1, [[0, 0.168], [0.024, 0.168]], 10, SWATCH.bronzeWarm, { closeTop: false, closeBottom: false });
  }
  addRomanAmphora(b, 0.88, 0.305, -0.06, 0.44, "dressel20", SWATCH.clayBuff, 0.4);

  // 5. Storytelling details: hanging bronze steelyard, painted market tabula, Dusk oil lamp, stool & moss
  b.limb([0.92, 1.98, 0.58], [0.92, 1.68, 0.58], 0.008, 0.008, SWATCH.ironForged, 4);
  b.limb([0.66, 1.68, 0.58], [1.14, 1.68, 0.58], 0.011, 0.009, SWATCH.bronzeWarm, 5);
  const panY = 1.4;
  addLathe(b, 0.72, panY, 0.58, [[0.0, 0.04], [0.024, 0.105], [0.036, 0.11]], 8, SWATCH.bronzeWarm);
  for (let c = 0; c < 3; c++) {
    const a = (c / 3) * Math.PI * 2;
    b.limb([0.72, 1.67, 0.58], [0.72 + Math.cos(a) * 0.095, panY + 0.03, 0.58 + Math.sin(a) * 0.095], 0.005, 0.005, SWATCH.bronzeDark, 4);
  }
  b.limb([1.07, 1.68, 0.58], [1.07, 1.57, 0.58], 0.006, 0.006, SWATCH.bronzeDark, 4);
  addPuff(b, 1.07, 1.545, 0.58, 0.028, 0.036, 0.028, SWATCH.bronzeDark, 3, 6, 0.8);

  // Painted gessoed wooden market *tabula* hanging cleanly from front eave beam
  b.box(-0.34, 1.76, 0.62, 0.72, 0.16, 0.028, SWATCH.linenTrim);
  b.box(-0.34, 1.775, 0.635, 0.64, 0.12, 0.012, stripeMain);
  b.box(-0.34, 1.792, 0.642, 0.56, 0.084, 0.01, SWATCH.linenEcru);
  b.limb([-0.6, 1.98, 0.59], [-0.6, 1.92, 0.62], 0.007, 0.007, SWATCH.ironForged, 4);
  b.limb([-0.08, 1.98, 0.59], [-0.08, 1.92, 0.62], 0.007, 0.007, SWATCH.ironForged, 4);

  // Hanging terracotta oil lamp (*lucerna*) with Dusk-only amber flame glow (`aGlow = 0.92`)
  b.limb([-1.32, 1.9, 0.58], [-1.18, 1.9, 0.68], 0.01, 0.009, SWATCH.ironForged, 4);
  b.limb([-1.18, 1.9, 0.68], [-1.18, 1.72, 0.68], 0.007, 0.007, SWATCH.ironForged, 4);
  addLathe(b, -1.18, 1.66, 0.68, [[0.0, 0.038], [0.032, 0.065], [0.056, 0.055]], 8, SWATCH.clayTerra);
  b.box(-1.18, 1.685, 0.735, 0.034, 0.022, 0.048, SWATCH.clayRusset);
  addPuff(b, -1.18, 1.732, 0.752, 0.022, 0.034, 0.022, SWATCH.lampFlame, 3, 6, 0.7, 0.92);

  // Three-legged oak vendor stool (*scabellum*) behind counter (`minY >= 0`)
  const stX = -0.68;
  const stZ = -0.82;
  addLathe(b, stX, 0.42, stZ, [[0.0, 0.175], [0.045, 0.18]], 9, SWATCH.oakLight);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    b.limb(
      [stX + Math.cos(a) * 0.145, 0.0, stZ + Math.sin(a) * 0.145],
      [stX + Math.cos(a) * 0.105, 0.42, stZ + Math.sin(a) * 0.105],
      0.022,
      0.02,
      SWATCH.oakDark,
      5
    );
  }

  // Velvet bryophyte moss tufts tucked beside damp oak sill runners (`minY > 0`)
  addPuff(b, -1.44, 0.022, 0.69, 0.07, 0.034, 0.06, SWATCH.mossVelvet, 3, 6, 0.55);
  addPuff(b, -1.39, 0.02, -0.84, 0.06, 0.03, 0.055, SWATCH.mossCrown, 3, 6, 0.55);
  addPuff(b, 1.44, 0.022, -0.83, 0.065, 0.032, 0.055, SWATCH.mossVelvet, 3, 6, 0.55);

  return b.build();
}

export const PROP_SHARD_U03: UrbanPropBlueprint[] = [
  {
    meta: {
      id: "prop:rome:u03-stall-linen",
      title: "Velabrum & Subura Linen-Awning Market Stall",
      latinName: "Mensa Venalis sub Velo Lineo",
      category: "prop",
      culture: "roman",
      eraSpan: [-600, 700],
      dimensionsM: [3.6, 2.2, 2.85],
      materials: [
        "Chamfered Italian oak (Quercus robur) trestle frame & sawn counter planks",
        "Plant-dyed Rubia tinctorum madder-and-ecru striped linen velum",
        "Coiled osier willow (Salix) wicker produce baskets (corbes)",
        "Kiln-fired Campanian & Baetican terracotta (Dressel 2–4 & Dressel 20 amphorae)",
        "Forged iron corner straps, cast bronze steelyard (statera) & terracotta lucerna",
      ],
      tinyGladeDetails: [
        "Chamfered octagonal oak posts with iron collars, mortised diagonal knee braces, grounded sill skids, and turned pendant acorn finials",
        "9-stripe catenary-draped madder-and-ecru linen awning with shaded underside, cream-hemmed scalloped valances, and hemp corner lashings",
        "Four ribbed osier wicker baskets brimming with purple-green figs on fig leaves, brined olives, scored panis quadratus loaves on draped linen, and pomegranates",
        "Five lathe-turned Dressel 2–4 wine, Dressel 20 olive-oil, and dolium vessels in timber cradles and straw collars, plus under-counter grain sack and bronze-hooped modius",
        "Suspended bronze steelyard scale (statera), painted wooden market tabula, three-legged oak stool, herb pot, sill moss cushions, and Dusk-glowing hanging lucerna oil lamp",
      ],
      historicalSources: [
        "Lanciani FUR tav. 28–29 (Velabrum, Forum Boarium & Forum Holitorium commercial squares)",
        "Platner-Ashby, Topographical Dictionary of Ancient Rome (s.v. Velabrum, Subura, Forum Holitorium, Macellum Liviae)",
        "LTUR II & V (D. Palombi, 'Velabrum'; E. Papi, 'Subura'; C. De Ruyt, 'Macellum')",
        "Claridge Rome, pp. 282–290, 333–337 (Forum Boarium, Arcus Argentariorum & Subura market quarters)",
        "Pompeii Praedia of Julia Felix Forum frieze (MANN inv. 9066–9068) & Ostia Isola Sacra vegetable-vendor terracotta relief",
        "Pliny NH 19.47 (Rubia tinctorum madder linen dyeing); Peacock & Williams, Amphorae and the Roman Economy (Dressel 2–4 & Dressel 20)",
      ],
      districtTag: "Velabrum, Forum Holitorium & Subura (Regiones XI & IV)",
      audit: {
        passed: true,
        auditedBy: "critic-c14",
        vertexCount: 20739,
        triangleCount: 6913,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Trimmed rear oak posts to seat cleanly into the rear purlin without piercing the striped linen canopy, added 4 turned pendant acorn finials under purlin ends, grounded vendor stool legs at y=0, and verified outward CCW winding and bounds.",
      },
    },
    propKindId: "stall-linen",
    slot: "market",
    floatOnWater: false,
    castShadow: true,
    viewDistanceM: 900,
    buildGeometry: (variant = 0): BufferGeometry => buildRomanMarketStallGeometry(variant),
  },
];
