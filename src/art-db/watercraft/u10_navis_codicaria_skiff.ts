// Central Tiny Glade Art Database — Shard u10 (`watercraft`):
// Roman Tiber Navis Codicaria Tow-Barge & River Rowboat (`propKindId: 'rowboat'`, `slot: 'river'`).
// Waterline at `y = 0` (`floatOnWater: true`), bow along `+X`, stern along `-X`, beam along `Z`,
// and flat-bottomed oak draft (`y = -0.26 m`) for Tiber quays, shoals, and Emporium moorings.

import type { BufferGeometry } from "three";
import { TgGeoBuilder } from "../kit/tgGeometryKit";
import type { UrbanPropBlueprint } from "../types";

type Vec3 = [number, number, number];
interface SphereSample { nx: number; ny: number; nz: number; phi: number; theta: number }

// Warm sun-baked gouache sRGB swatches tuned for `TgGeoBuilder`'s vertex-color linear pass
const PAL = {
  pitchKeel: "#7d6856", wetOak: "#9b7b5c", oakPlankA: "#bc966c", oakPlankB: "#c8a378",
  oakDeck: "#cfb085", oakRib: "#a6815c", rubricaRed: "#cf684a", rubricaDark: "#b5573e",
  hempLight: "#dfc28a", hempDark: "#bfa068", linenA: "#efe4cc", linenB: "#e3d3b4",
  linenC: "#d7c3a0", tarpMadder: "#c86b52", tarpCream: "#ece0c6", terracottaA: "#d88358",
  terracottaB: "#c87148", ironForged: "#8d9299", bronzeWarm: "#d6ad5e", lanternGlow: "#ffe49e",
  oculusIvory: "#f3ead6", oculusPupil: "#555764", mossVelvet: "#8ea854", mossDeep: "#6c873e",
} as const;

const HALF_L = 3.22; // Hull spans x in [-3.22, +3.22]; scroll finials stay within +-3.36 (<= 3.40)
const MAX_HALF_BEAM = 1.09; // Max sheer half-beam; rub-wales & oars stay within +-1.19 (<= 1.25)

function lerp3(a: Vec3, c: Vec3, t: number): Vec3 {
  return [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, a[2] + (c[2] - a[2]) * t];
}

function cross3(a: Vec3, c: Vec3): Vec3 {
  return [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]];
}

function norm3(v: Vec3): Vec3 {
  const len = Math.max(1e-6, Math.hypot(v[0], v[1], v[2]));
  return [v[0] / len, v[1] / len, v[2] / len];
}

/** Broad-beamed Roman river-lighter half-beam envelope at normalized station `u` in `[-1, +1]`. */
function hullHalfBeam(u: number): number {
  const t = Math.min(1, Math.abs(u));
  return MAX_HALF_BEAM * Math.pow(Math.max(0, 1 - Math.pow(t, u < 0 ? 2.45 : 2.65)), 0.56);
}

/** Flat-bottomed *navis codicaria* keel rocker (`y = 0` waterline, `-0.25 m` midships flat floor). */
function hullKeelY(u: number): number {
  const rocker = Math.max(0, (Math.min(1, Math.abs(u)) - 0.48) / 0.52);
  return -0.25 + 0.31 * rocker * rocker;
}

/** Sweeping Mediterranean river-lighter sheer line, slightly higher at stern for the helmsman. */
function hullSheerY(u: number): number {
  return 0.60 + (u >= 0 ? 0.33 : 0.41) * u * u;
}

/** Outward-CCW vertical frustum / cylinder (circle wound CCW from `+Y` via `(cos a, -sin a)`). */
function addFrustum(
  b: TgGeoBuilder, cx: number, baseY: number, cz: number,
  rBot: number, rTop: number, h: number, hex: string,
  segs = 10, glow = 0, capBot = true, capTop = true
): void {
  const n = Math.max(4, segs);
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = ((i + 1) / n) * Math.PI * 2;
    const b0: Vec3 = [cx + Math.cos(a0) * rBot, baseY, cz - Math.sin(a0) * rBot];
    const b1: Vec3 = [cx + Math.cos(a1) * rBot, baseY, cz - Math.sin(a1) * rBot];
    const t0: Vec3 = [cx + Math.cos(a0) * rTop, baseY + h, cz - Math.sin(a0) * rTop];
    const t1: Vec3 = [cx + Math.cos(a1) * rTop, baseY + h, cz - Math.sin(a1) * rTop];
    const sh = 0.93 + 0.09 * Math.cos(a0 - 0.55);
    if (rTop > 0.002 && rBot > 0.002) {
      b.quad(b0, b1, t1, t0, hex, sh, glow);
    } else if (rBot > 0.002) {
      b.tri(b0[0], b0[1], b0[2], b1[0], b1[1], b1[2], cx, baseY + h, cz, hex, sh, glow);
    } else if (rTop > 0.002) {
      b.tri(cx, baseY, cz, t1[0], t1[1], t1[2], t0[0], t0[1], t0[2], hex, sh, glow);
    }
    if (capTop && rTop > 0.002) {
      b.tri(cx, baseY + h, cz, t0[0], t0[1], t0[2], t1[0], t1[1], t1[2], hex, 1.05, glow);
    }
    if (capBot && rBot > 0.002) {
      b.tri(cx, baseY, cz, b1[0], b1[1], b1[2], b0[0], b0[1], b0[2], hex, 0.78, glow);
    }
  }
}

/** Outward-CCW coiled rope torus ring centered at `(cx, cy, cz)` in the XZ plane. */
function addRopeRing(
  b: TgGeoBuilder, cx: number, cy: number, cz: number,
  majorR: number, tubeR: number, majSegs: number, minSegs: number, hexA: string, hexB: string
): void {
  const nu = Math.max(8, majSegs);
  const nv = Math.max(5, minSegs);
  const pt = (ui: number, vi: number): Vec3 => {
    const u = (ui / nu) * Math.PI * 2;
    const v = (vi / nv) * Math.PI * 2;
    const rad = majorR + tubeR * Math.cos(v);
    return [cx + rad * Math.cos(u), cy + tubeR * Math.sin(v), cz - rad * Math.sin(u)];
  };
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const hex = (i + j) % 2 === 0 ? hexA : hexB;
      const sh = 0.88 + 0.16 * Math.sin(((j + 0.5) / nv) * Math.PI * 2);
      b.quad(pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1), hex, sh);
    }
  }
}

/** Outward-CCW deformed organic spheroid for pillowed grain sacks and bryophyte moss tufts. */
function addOrganicEllipsoid(
  b: TgGeoBuilder, cx: number, cy: number, cz: number,
  rx: number, ry: number, rz: number, rotY: number, hex: string,
  rings: number, segs: number, deform: (s: SphereSample) => [number, number]
): void {
  const nr = Math.max(3, rings);
  const ns = Math.max(5, segs);
  const cr = Math.cos(rotY);
  const sr = Math.sin(rotY);
  const pt = (ri: number, si: number): Vec3 => {
    const phi = (ri / nr) * Math.PI;
    const theta = ((si % ns) / ns) * Math.PI * 2;
    const sp = Math.sin(phi);
    const nx = sp * Math.cos(theta);
    const ny = Math.cos(phi);
    const nz = -sp * Math.sin(theta);
    const [radScale, botScale] = deform({ nx, ny, nz, phi, theta });
    const lx = nx * rx * radScale;
    const ly = ny * ry * radScale * botScale;
    const lz = nz * rz * radScale;
    return [cx + lx * cr - lz * sr, cy + ly, cz + lx * sr + lz * cr];
  };
  for (let r = 0; r < nr; r++) {
    const sh = 0.86 + 0.18 * (1 - r / nr);
    for (let s = 0; s < ns; s++) {
      const pA = pt(r, s);
      const pB = pt(r + 1, s);
      const pC = pt(r + 1, s + 1);
      const pD = pt(r, s + 1);
      if (r < nr - 1) b.tri(pA[0], pA[1], pA[2], pB[0], pB[1], pB[2], pC[0], pC[1], pC[2], hex, sh);
      if (r > 0) b.tri(pA[0], pA[1], pA[2], pC[0], pC[1], pC[2], pD[0], pD[1], pD[2], hex, sh);
    }
  }
}

/** Pillowed Roman grain sack (*saccus frumentarius*) with pinched corner ears and tied hemp neck. */
function addGrainSack(
  b: TgGeoBuilder, cx: number, baseY: number, cz: number,
  len: number, wid: number, hgt: number, rotY: number, hex: string, ropeHex: string
): void {
  const rx = len * 0.5;
  const ry = hgt * 0.5;
  const cy = baseY + ry * 0.86;
  const cr = Math.cos(rotY);
  const sr = Math.sin(rotY);
  addOrganicEllipsoid(b, cx, cy, cz, rx, ry, wid * 0.5, rotY, hex, 5, 8, ({ nx, ny, nz, theta }) => [
    1 + 0.13 * Math.pow(Math.abs(nx * nz), 0.7) + 0.04 * Math.sin(theta * 4),
    ny < 0 ? 0.76 : 1.0,
  ]);
  b.limb(
    [cx + rx * 0.90 * cr, cy + ry * 0.10, cz + rx * 0.90 * sr],
    [cx + rx * 1.04 * cr, cy + ry * 0.22, cz + rx * 1.04 * sr],
    0.048, 0.088, hex, 6
  );
  b.limb(
    [cx + rx * 0.84 * cr, cy + ry * 0.08, cz + rx * 0.84 * sr],
    [cx + rx * 0.94 * cr, cy + ry * 0.12, cz + rx * 0.94 * sr],
    0.062, 0.060, ropeHex, 6
  );
}

/** Outward-CCW turned Roman terracotta amphora (*Dressel* profile) with twin handles & cork bung. */
function addAmphora(b: TgGeoBuilder, cx: number, baseY: number, cz: number, h: number, hex: string): void {
  const prof: [number, number][] = [
    [0.0, 0.035], [0.14, 0.105], [0.42, 0.24], [0.66, 0.21], [0.77, 0.085], [0.92, 0.08], [1.0, 0.115],
  ];
  for (let i = 0; i < prof.length - 1; i++) {
    const [y0, r0] = prof[i];
    const [y1, r1] = prof[i + 1];
    addFrustum(b, cx, baseY + y0 * h, cz, r0 * h, r1 * h, (y1 - y0) * h, hex, 9, 0, i === 0, i === prof.length - 2);
  }
  addFrustum(b, cx, baseY + h * 0.98, cz, h * 0.072, h * 0.062, h * 0.06, PAL.hempDark, 7);
  for (const sz of [-1, 1] as const) {
    const mid: Vec3 = [cx, baseY + h * 0.84, cz + sz * h * 0.19];
    b.limb([cx, baseY + h * 0.88, cz + sz * h * 0.09], mid, h * 0.026, h * 0.025, hex, 5);
    b.limb(mid, [cx, baseY + h * 0.62, cz + sz * h * 0.18], h * 0.025, h * 0.028, hex, 5);
  }
}

/** Outward-CCW sculpted tapered paddle blade aligned directly along 3D axis `a -> c`. */
function addPaddleBlade(
  b: TgGeoBuilder, a: Vec3, c: Vec3, widthHint: Vec3,
  wStart: number, wEnd: number, thick: number, hex: string
): void {
  const dir = norm3([c[0] - a[0], c[1] - a[1], c[2] - a[2]]);
  const dot = widthHint[0] * dir[0] + widthHint[1] * dir[1] + widthHint[2] * dir[2];
  const wv = norm3([widthHint[0] - dir[0] * dot, widthHint[1] - dir[1] * dot, widthHint[2] - dir[2] * dot]);
  // Right-handed thickness axis `tv = wv x dir` ensures strict outward CCW for any orientation
  const tv = norm3(cross3(wv, dir));
  const ring = (p: Vec3, w: number, th: number): [Vec3, Vec3, Vec3, Vec3] => [
    [p[0] + wv[0] * w, p[1] + wv[1] * w, p[2] + wv[2] * w],
    [p[0] + tv[0] * th, p[1] + tv[1] * th, p[2] + tv[2] * th],
    [p[0] - wv[0] * w, p[1] - wv[1] * w, p[2] - wv[2] * w],
    [p[0] - tv[0] * th, p[1] - tv[1] * th, p[2] - tv[2] * th],
  ];
  const r0 = ring(a, wStart, thick);
  const r1 = ring(c, wEnd, thick * 0.62);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    b.quad(r0[i], r1[i], r1[j], r0[j], hex, 0.94 + (i % 2) * 0.08);
  }
  b.quad(r1[0], r1[3], r1[2], r1[1], hex, 1.04); // Outward tip cap (`+dir`)
  b.quad(r0[0], r0[1], r0[2], r0[3], hex, 0.88); // Outward root cap (`-dir`)
}

/** Sculpted carvel-planked oak hull with flat bottom, bilge strakes, inner ceiling, cap rail & rub-wales. */
function buildHullShell(b: TgGeoBuilder): void {
  const nLen = 14;
  const zFracs = [0.0, 0.58, 0.85, 0.96, 1.0, 1.04];
  const yFracs = [0.0, 0.04, 0.23, 0.49, 0.77, 1.0];
  const outerHex = [PAL.pitchKeel, PAL.wetOak, PAL.oakPlankA, PAL.oakPlankB, PAL.rubricaRed];
  const innerHex = [PAL.wetOak, PAL.oakRib, PAL.oakPlankA, PAL.oakPlankB, PAL.oakDeck];
  const wallThick = 0.085;

  const hullPt = (i: number, s: number, side: 1 | -1, inner: boolean): Vec3 => {
    const u = -1 + (2 * i) / nLen;
    const hb = hullHalfBeam(u);
    const y0 = hullKeelY(u) + (inner ? 0.065 : 0);
    const y1 = hullSheerY(u);
    const zRaw = hb * zFracs[s];
    const zAbs = inner ? Math.max(0, zRaw - (s === 0 ? 0 : wallThick)) : zRaw;
    return [u * HALF_L, y0 + (y1 - y0) * yFracs[s], side * zAbs];
  };

  for (const side of [1, -1] as const) {
    for (let i = 0; i < nLen; i++) {
      const bayShade = 0.95 + ((i * 3) % 4) * 0.028;
      for (let s = 0; s < zFracs.length - 1; s++) {
        const o00 = hullPt(i, s, side, false);
        const o10 = hullPt(i + 1, s, side, false);
        const o11 = hullPt(i + 1, s + 1, side, false);
        const o01 = hullPt(i, s + 1, side, false);
        if (side === 1) b.quad(o00, o10, o11, o01, outerHex[s], bayShade);
        else b.quad(o00, o01, o11, o10, outerHex[s], bayShade);

        const n00 = hullPt(i, s, side, true);
        const n10 = hullPt(i + 1, s, side, true);
        const n11 = hullPt(i + 1, s + 1, side, true);
        const n01 = hullPt(i, s + 1, side, true);
        if (side === 1) b.quad(n00, n01, n11, n10, innerHex[s], 0.92 * bayShade);
        else b.quad(n00, n10, n11, n01, innerHex[s], 0.92 * bayShade);
      }

      // Gunwale cap-rail closing outer sheer to inner sheer with zero degenerate end triangles
      const go0 = hullPt(i, 5, side, false);
      const go1 = hullPt(i + 1, 5, side, false);
      const gn0 = hullPt(i, 5, side, true);
      const gn1 = hullPt(i + 1, 5, side, true);
      if (i === 0) {
        if (side === 1) b.tri(go0[0], go0[1], go0[2], go1[0], go1[1], go1[2], gn1[0], gn1[1], gn1[2], PAL.oakDeck, 1.05);
        else b.tri(go0[0], go0[1], go0[2], gn1[0], gn1[1], gn1[2], go1[0], go1[1], go1[2], PAL.oakDeck, 1.05);
      } else if (i === nLen - 1) {
        if (side === 1) b.tri(go0[0], go0[1], go0[2], go1[0], go1[1], go1[2], gn0[0], gn0[1], gn0[2], PAL.oakDeck, 1.05);
        else b.tri(go0[0], go0[1], go0[2], gn0[0], gn0[1], gn0[2], go1[0], go1[1], go1[2], PAL.oakDeck, 1.05);
      } else if (side === 1) {
        b.quad(go0, go1, gn1, gn0, PAL.oakDeck, 1.05);
      } else {
        b.quad(go0, gn0, gn1, go1, PAL.oakDeck, 1.05);
      }

      // Protruding 3D oak rubbing strake (wale) along the sheer seam
      if (i > 0 && i < nLen - 1) {
        const wA = hullPt(i, 4, side, false);
        const wB = hullPt(i + 1, 4, side, false);
        b.limb(
          [wA[0], wA[1] + 0.03, wA[2] + side * 0.032],
          [wB[0], wB[1] + 0.03, wB[2] + side * 0.032],
          0.038, 0.038, PAL.oakRib, 5
        );
      }
    }
  }

  // External oak keel skeg (y = -0.26 m) + upswept bow stempost (+X) & sternpost *aplustre* (-X)
  b.box(0, -0.26, 0, HALF_L * 1.15, 0.06, 0.14, PAL.pitchKeel);
  b.limb([HALF_L - 0.16, 0.05, 0], [HALF_L + 0.08, 0.98, 0], 0.082, 0.068, PAL.oakRib, 6);
  b.limb([HALF_L + 0.08, 0.98, 0], [HALF_L + 0.14, 1.17, 0], 0.066, 0.048, PAL.rubricaDark, 6);
  b.box(HALF_L + 0.12, 1.14, 0, 0.08, 0.07, 0.11, PAL.bronzeWarm);

  b.limb([-HALF_L + 0.16, 0.05, 0], [-HALF_L - 0.07, 1.06, 0], 0.086, 0.072, PAL.oakRib, 6);
  b.limb([-HALF_L - 0.07, 1.06, 0], [-HALF_L - 0.13, 1.28, 0], 0.068, 0.048, PAL.rubricaRed, 6);
  b.limb([-HALF_L - 0.13, 1.28, 0], [-HALF_L - 0.02, 1.35, 0], 0.046, 0.034, PAL.bronzeWarm, 6);

  // Painted Roman apotropaic bow *oculi* aligned flush on both curved bow cheeks
  const uEye = 0.78;
  const xEye = uEye * HALF_L;
  const zEye = hullHalfBeam(uEye) * 1.02 + 0.022;
  const yEye = hullKeelY(uEye) + (hullSheerY(uEye) - hullKeelY(uEye)) * 0.86;
  for (const side of [1, -1] as const) {
    const yaw = side * -0.46;
    b.box(xEye, yEye - 0.06, side * zEye, 0.24, 0.12, 0.028, PAL.oculusIvory, yaw);
    b.box(xEye + 0.011, yEye - 0.036, side * (zEye + 0.018), 0.09, 0.074, 0.022, PAL.oculusPupil, yaw);
  }
}

/** Internal shipwright framing: curved oak ribs, slatted duckboards, foredeck, quarterdeck & thwarts. */
function buildInteriorCarpentry(b: TgGeoBuilder): void {
  for (const u of [-0.68, -0.51, -0.34, -0.17, 0.0, 0.17, 0.34, 0.51, 0.68]) {
    const x = u * HALF_L;
    const hb = Math.max(0.28, hullHalfBeam(u) - 0.10);
    const yFloor = hullKeelY(u) + 0.075;
    const yMid = yFloor + (hullSheerY(u) - yFloor) * 0.48;
    const yTop = hullSheerY(u) - 0.05;
    b.box(x, yFloor, 0, 0.08, 0.065, hb * 1.12, PAL.oakRib);
    for (const side of [1, -1] as const) {
      b.limb([x, yFloor + 0.03, side * hb * 0.56], [x, yMid, side * hb * 0.90], 0.034, 0.034, PAL.oakRib, 5);
      b.limb([x, yMid, side * hb * 0.90], [x, yTop, side * hb * 0.98], 0.034, 0.032, PAL.oakRib, 5);
    }
  }

  // Longitudinal slatted oak bilge duckboards (*sentina* deck grating)
  const plankZs = [-0.52, -0.31, -0.10, 0.10, 0.31, 0.52];
  for (let i = 0; i < plankZs.length; i++) {
    const pz = plankZs[i];
    b.box(0, -0.145, pz, Math.abs(pz) > 0.42 ? 3.10 : 3.45, 0.042, 0.16, i % 2 === 0 ? PAL.oakDeck : PAL.oakPlankB);
  }

  // Raised planked foredeck (+X) & stern quarterdeck (-X) with bulkhead coamings
  for (let i = 0; i < 6; i++) {
    const fx = 1.78 + i * 0.21;
    const fw = Math.max(0.42, (hullHalfBeam(Math.min(0.94, fx / HALF_L)) - 0.10) * 1.92);
    b.box(fx, 0.54 + (i / 5) * 0.14, 0, 0.185, 0.055, fw, i % 2 === 0 ? PAL.oakDeck : PAL.oakPlankA);

    const ax = -1.82 - i * 0.20;
    const aw = Math.max(0.42, (hullHalfBeam(Math.max(-0.94, ax / HALF_L)) - 0.10) * 1.92);
    b.box(ax, 0.56 + (i / 5) * 0.16, 0, 0.18, 0.055, aw, i % 2 === 0 ? PAL.oakDeck : PAL.oakPlankB);
  }
  b.box(1.66, -0.10, 0, 0.075, 0.68, (hullHalfBeam(0.52) - 0.10) * 1.84, PAL.oakRib);
  b.box(-1.70, -0.10, 0, 0.075, 0.70, (hullHalfBeam(-0.53) - 0.10) * 1.84, PAL.oakRib);
  b.box(-2.32, 0.68, -0.05, 0.54, 0.24, 0.62, PAL.oakPlankA);
  b.box(-2.32, 0.92, -0.05, 0.58, 0.045, 0.66, PAL.rubricaDark);

  // Two transverse rowing thwart benches (*transtra*) with knee supports
  for (const [tx, ty] of [[1.22, 0.36], [-1.42, 0.40]] as const) {
    const w = (hullHalfBeam(tx / HALF_L) - 0.09) * 1.94;
    b.box(tx, ty, 0, 0.30, 0.055, w, PAL.oakDeck);
    for (const side of [1, -1] as const) {
      b.box(tx, ty - 0.18, side * (w * 0.44), 0.09, 0.19, 0.09, PAL.oakRib);
    }
  }
}

/** Stepped forward towing mast/bollard (*malus*), bow mooring bitts, and 4-tier coiled hemp hawser. */
function buildTowingGear(b: TgGeoBuilder): void {
  const mx = 1.92;
  const deckY = 0.60;
  const partnerW = (hullHalfBeam(mx / HALF_L) - 0.02) * 2.02;

  b.box(mx, deckY - 0.02, 0, 0.24, 0.11, partnerW, PAL.oakRib);
  for (const side of [1, -1] as const) {
    b.box(mx, deckY + 0.08, side * (partnerW * 0.45), 0.16, 0.035, 0.14, PAL.ironForged);
  }
  b.box(mx, deckY + 0.08, 0, 0.30, 0.18, 0.30, PAL.oakPlankA);
  b.limb([mx - 0.24, deckY + 0.04, 0], [mx - 0.06, deckY + 0.44, 0], 0.045, 0.038, PAL.oakRib, 5);
  b.limb([mx + 0.24, deckY + 0.06, 0], [mx + 0.06, deckY + 0.44, 0], 0.045, 0.038, PAL.oakRib, 5);

  // Tapered oak towing mast/bitt (top y = 1.94 m, total span 2.20 m) + iron bands & belaying cross-pin
  addFrustum(b, mx, deckY + 0.06, 0, 0.092, 0.064, 1.24, PAL.oakPlankB, 10, 0, false, true);
  addFrustum(b, mx, deckY + 1.28, 0, 0.072, 0.022, 0.06, PAL.bronzeWarm, 9);
  addFrustum(b, mx, deckY + 0.46, 0, 0.089, 0.087, 0.065, PAL.ironForged, 10, 0, false, false);
  addFrustum(b, mx, deckY + 1.06, 0, 0.073, 0.071, 0.065, PAL.ironForged, 10, 0, false, false);
  b.limb([mx, deckY + 0.96, -0.26], [mx, deckY + 0.96, 0.26], 0.028, 0.028, PAL.oakRib, 6);

  for (let k = 0; k < 3; k++) {
    addRopeRing(b, mx, deckY + 0.72 + k * 0.052, 0, 0.092, 0.028, 10, 5, PAL.hempLight, PAL.hempDark);
  }
  for (const sz of [-1, 1] as const) {
    addFrustum(b, 2.64, 0.68, sz * 0.34, 0.056, 0.048, 0.27, PAL.oakRib, 8);
    addFrustum(b, 2.64, 0.93, sz * 0.34, 0.062, 0.052, 0.04, PAL.ironForged, 8);
  }

  // 4-loop coiled hemp towing hawser (*funis / helcium*) seated flush on the foredeck
  const hx = 2.40;
  const hz = -0.04;
  const hy = 0.712;
  addRopeRing(b, hx, hy, hz, 0.26, 0.036, 14, 6, PAL.hempLight, PAL.hempDark);
  addRopeRing(b, hx, hy + 0.01, hz, 0.185, 0.035, 12, 6, PAL.hempDark, PAL.hempLight);
  addRopeRing(b, hx, hy + 0.064, hz, 0.22, 0.034, 13, 6, PAL.hempLight, PAL.hempDark);
  addRopeRing(b, hx, hy + 0.072, hz, 0.14, 0.032, 11, 5, PAL.hempDark, PAL.hempLight);
  b.limb([hx - 0.21, hy + 0.07, hz + 0.06], [mx + 0.05, deckY + 0.74, 0.06], 0.025, 0.024, PAL.hempLight, 5);
  b.limb([hx + 0.17, hy + 0.04, hz - 0.11], [2.64, 0.87, -0.34], 0.023, 0.022, PAL.hempDark, 5);
}

/** Laden midships grain sacks (*sacci frumentarii*), folded striped tarp & terracotta amphorae. */
function buildCargoHold(b: TgGeoBuilder, variant: number): void {
  const safeVar = Number.isFinite(variant) ? Math.round(variant) : 0;
  const v = ((safeVar % 3) + 3) % 3;
  const floorY = -0.105;

  const baseSacks: [number, number, number, number, number, number, string][] = [
    [0.52, -0.36, 0.88, 0.56, 0.44, 0.08, PAL.linenA],
    [0.56, 0.28, 0.86, 0.54, 0.44, -0.12, PAL.linenB],
    [-0.18, -0.40, 0.90, 0.56, 0.46, -0.06, PAL.linenC],
    [-0.14, 0.26, 0.88, 0.56, 0.46, 0.11, PAL.linenA],
    [-0.86, -0.32, 0.82, 0.54, 0.42, 0.16, PAL.linenB],
  ];
  for (const [sx, sz, sl, sw, sh, sr, col] of baseSacks) {
    addGrainSack(b, sx, floorY, sz, sl, sw, sh, sr, col, PAL.hempDark);
  }

  if (v === 0) {
    addGrainSack(b, 0.34, floorY + 0.36, -0.06, 0.84, 0.54, 0.44, 0.18, PAL.linenB, PAL.hempDark);
    addGrainSack(b, -0.34, floorY + 0.38, -0.10, 0.86, 0.54, 0.44, -0.14, PAL.linenA, PAL.hempDark);
    addGrainSack(b, 0.02, floorY + 0.68, -0.05, 0.78, 0.50, 0.40, 0.06, PAL.linenC, PAL.hempDark);
    // Folded madder-and-cream striped Roman linen weather cloth draped cleanly over the aft grain sacks
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      const archY = floorY + 0.74 - 0.18 * Math.pow(t - 0.45, 2);
      b.box(-0.62 + t * 0.52, archY, -0.30, 0.115, 0.042, 0.54, i % 2 === 0 ? PAL.tarpMadder : PAL.tarpCream, -0.08);
    }
  } else if (v === 1) {
    addGrainSack(b, 0.38, floorY + 0.36, -0.04, 0.82, 0.52, 0.42, -0.10, PAL.linenA, PAL.hempDark);
    // Low oak cargo chock cradling twin upright terracotta wine amphorae cleanly clear of the tarp
    b.box(-0.46, floorY + 0.34, 0.0, 0.58, 0.12, 0.64, PAL.oakRib);
    addAmphora(b, -0.34, floorY + 0.36, 0.18, 0.72, PAL.terracottaA);
    addAmphora(b, -0.58, floorY + 0.36, -0.18, 0.70, PAL.terracottaB);
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      const archY = floorY + 0.76 - 0.14 * Math.pow(t - 0.5, 2);
      b.box(0.14 + t * 0.48, archY, -0.04, 0.11, 0.04, 0.48, i % 2 === 0 ? PAL.tarpMadder : PAL.tarpCream, -0.10);
    }
  } else {
    addGrainSack(b, 0.28, floorY + 0.36, -0.04, 0.82, 0.52, 0.42, 0.14, PAL.linenC, PAL.hempDark);
    b.box(-0.42, floorY + 0.38, -0.08, 0.66, 0.36, 0.48, PAL.oakPlankA, 0.08);
    b.box(-0.42, floorY + 0.74, -0.08, 0.68, 0.05, 0.50, PAL.rubricaDark, 0.08);
    b.box(-0.42, floorY + 0.55, 0.16, 0.12, 0.12, 0.04, PAL.bronzeWarm, 0.08);
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      b.box(-0.64 + t * 0.44, floorY + 0.79, -0.08, 0.095, 0.036, 0.44, i % 2 === 0 ? PAL.tarpMadder : PAL.tarpCream, 0.08);
    }
  }

  // Timber dunnage rack cradling twin Roman terracotta amphorae on starboard-aft deck
  b.box(-0.96, floorY, 0.38, 0.68, 0.24, 0.54, PAL.oakRib);
  b.box(-0.96, floorY + 0.24, 0.14, 0.68, 0.05, 0.06, PAL.oakDeck);
  b.box(-0.96, floorY + 0.24, 0.62, 0.68, 0.05, 0.06, PAL.oakDeck);
  addAmphora(b, -0.82, floorY + 0.03, 0.36, 0.78, PAL.terracottaA);
  addAmphora(b, -1.12, floorY + 0.03, 0.42, 0.74, PAL.terracottaB);
}

/** Paired wooden oars (*remi*), tholepins, quarter steering oar (*gubernaculum*), lantern & river moss. */
function buildOarsRudderAndStorytelling(b: TgGeoBuilder): void {
  for (const side of [1, -1] as const) {
    for (const px of [0.84, -0.78]) {
      const u = px / HALF_L;
      const pz = side * hullHalfBeam(u);
      const py = hullSheerY(u);
      addFrustum(b, px, py, pz, 0.022, 0.018, 0.14, PAL.oakRib, 6);
      addFrustum(b, px + 0.10, py, pz, 0.022, 0.018, 0.14, PAL.oakRib, 6);
    }

    // Paired ash rowing oars resting flush on forward thwart & aft tholepins (within +-1.19 m beam)
    const handle: Vec3 = [1.34, 0.45, side * 0.82];
    const bladeRoot: Vec3 = [-1.45, 0.72, side * 1.13];
    const bladeTip: Vec3 = [-2.22, 0.81, side * 1.04];
    b.limb(handle, bladeRoot, 0.026, 0.032, PAL.oakDeck, 6);
    b.limb(lerp3(handle, bladeRoot, 0.72), lerp3(handle, bladeRoot, 0.80), 0.039, 0.039, PAL.rubricaDark, 6);
    b.limb(bladeRoot, bladeTip, 0.030, 0.020, PAL.oakPlankB, 6);
    addPaddleBlade(b, bladeRoot, bladeTip, [0, 1, 0], 0.032, 0.088, 0.022, PAL.oakDeck);
  }

  // Starboard quarter steering oar (*gubernaculum*) mounted in an iron-capped stern crutch
  const crX = -2.28;
  const crZ = hullHalfBeam(crX / HALF_L) * 1.04 + 0.04;
  const crY = hullSheerY(crX / HALF_L) - 0.06;
  b.box(crX, crY, crZ, 0.24, 0.18, 0.16, PAL.oakRib);
  b.box(crX, crY + 0.16, crZ, 0.26, 0.035, 0.18, PAL.ironForged);

  const rudderTop: Vec3 = [-1.86, 1.08, 0.62];
  const rudderMid: Vec3 = [-2.34, 0.66, crZ + 0.03];
  const rudderBot: Vec3 = [-3.10, -0.12, 0.96];
  b.limb(rudderTop, rudderMid, 0.034, 0.044, PAL.oakPlankA, 6);
  b.limb(rudderMid, rudderBot, 0.044, 0.034, PAL.wetOak, 6);
  b.limb(rudderTop, [-1.72, 1.12, 0.14], 0.028, 0.022, PAL.oakDeck, 6);
  addPaddleBlade(b, lerp3(rudderMid, rudderBot, 0.38), rudderBot, [-0.58, 0.78, 0], 0.055, 0.175, 0.030, PAL.oakPlankB);

  // Bronze & forged-iron stern oil lantern on curved gooseneck stanchion (`aGlow` Dusk lighting)
  const lx = -2.82;
  const lz = -0.24;
  b.limb([-2.78, 0.72, lz], [-2.92, 1.24, lz], 0.020, 0.017, PAL.ironForged, 5);
  b.limb([-2.92, 1.24, lz], [lx + 0.08, 1.38, lz], 0.017, 0.015, PAL.ironForged, 5);
  addFrustum(b, lx + 0.08, 1.27, lz, 0.105, 0.028, 0.075, PAL.bronzeWarm, 8);
  addFrustum(b, lx + 0.08, 1.07, lz, 0.072, 0.082, 0.20, PAL.lanternGlow, 8, 0.92);
  addFrustum(b, lx + 0.08, 1.01, lz, 0.052, 0.084, 0.065, PAL.bronzeWarm, 8);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    b.limb(
      [lx + 0.08 + Math.cos(a) * 0.085, 1.06, lz - Math.sin(a) * 0.085],
      [lx + 0.08 + Math.cos(a) * 0.092, 1.28, lz - Math.sin(a) * 0.092],
      0.010, 0.010, PAL.ironForged, 4
    );
  }

  // Damp bryophyte moss velvet tufts hugging exact sheer & rubbing-strake hull seams
  const mossSpots: [number, 1 | -1, number, string, number][] = [
    [-0.86, 1, 0.11, PAL.mossVelvet, 1.3],
    [-0.82, -1, 0.10, PAL.mossDeep, 2.7],
    [0.82, 1, 0.10, PAL.mossVelvet, 4.1],
    [-0.50, -1, 0.12, PAL.mossDeep, 5.4],
    [0.48, 1, 0.11, PAL.mossVelvet, 6.8],
  ];
  for (const [u, side, rx, col, seed] of mossSpots) {
    addOrganicEllipsoid(
      b, u * HALF_L, hullSheerY(u) - 0.12, side * (hullHalfBeam(u) * 1.02),
      rx, 0.048, 0.062, 0, col, 4, 7,
      ({ ny, phi, theta }) => [1 + 0.14 * Math.sin(theta * 3 + seed) * Math.sin(phi * 2 + seed * 0.6), ny < -0.2 ? 0.68 : 1.0]
    );
  }
}

function buildNavisCodicariaGeometry(variant = 0): BufferGeometry {
  const b = new TgGeoBuilder();
  buildHullShell(b);
  buildInteriorCarpentry(b);
  buildTowingGear(b);
  buildCargoHold(b, variant);
  buildOarsRudderAndStorytelling(b);
  return b.build();
}

export const PROP_SHARD_U10: UrbanPropBlueprint[] = [
  {
    meta: {
      id: "watercraft:rome:u10-navis-codicaria-skiff",
      title: "Navis Codicaria Tiber Tow-Barge & River Skiff",
      latinName: "Navis Codicaria / Lenunculus Tiberinus",
      category: "watercraft",
      culture: "roman",
      eraSpan: [-300, 600],
      dimensionsM: [6.8, 2.5, 2.2],
      materials: [
        "Seasoned Apennine oak carvel planking",
        "Pine-pitch caulked waterline bilge strakes",
        "Pompeian red-ochre sheer trim",
        "Coarse spun hemp towing hawser",
        "Unbleached linen grain sacks (sacci frumentarii)",
        "Campanian terracotta amphorae & bronze oil lantern",
      ],
      tinyGladeDetails: [
        "Flat-bottomed curved carvel oak hull with protruding rubbing wales and painted bow oculi",
        "Internal curved shipwright ribs, slatted bilge duckboards, and raised fore/stern decks",
        "Stepped forward towing bollard (malus) with iron bands, cross-pin, and 4-tier coiled hemp hawser",
        "Heaped pillowed linen grain sacks under a folded striped tarp beside twin terracotta amphorae",
        "Paired stowed ash oars in tholepins, sweeping starboard quarter steering oar, and Dusk oil lantern",
      ],
      historicalSources: [
        "Museo delle Navi Romane, Fiumicino — Fiumicino 1, 2 & 3 naves caudicariae and Fiumicino 5 skiff (G. Boetto, Archaeonautica)",
        "L. Casson, Ships and Seamanship in the Ancient World (Princeton, 1971), pp. 332-335, figs. 142-145",
        "Piazzale delle Corporazioni mosaics (Statio 25 & 46) and Isis Giminiana fresco, Ostia Antica (2nd-3rd c. CE)",
        "Seneca, De Brevitate Vitae 13.4; Procopius, De Bello Gothico 5.26.9-12 (oxen-hauled Tiber barges)",
        "Platner-Ashby, Topographical Dictionary of Ancient Rome, s.v. Emporium & Portus; LTUR II s.v. Emporium; Lanciani FUR pl. 40; Claridge Rome (2010)",
      ],
      districtTag: "Tiberis · Emporium & Portus Tiberinus",
      audit: {
        passed: true,
        auditedBy: "critic-c15",
        vertexCount: 14718,
        triangleCount: 4906,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Extended fore/aft deck bulkheads down to the bilge duckboard floor, eliminated striped tarp intersections with amphorae and chest across cargo variants 1 and 2, added oak amphora chock cradle, guarded finite variant input, and verified outward CCW hull/oar winding and exact [-3.4,3.4]x[-1.25,1.25]x[-0.26,1.94] envelope.",
      },
    },
    propKindId: "rowboat",
    slot: "river",
    floatOnWater: true,
    castShadow: true,
    viewDistanceM: 1800,
    buildGeometry: buildNavisCodicariaGeometry,
  },
];
