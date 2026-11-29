// Central Tiny Glade Art Database — Shard u09 (Watercraft)
// Roman Corbita Sea-Going & Tiber Merchant Ship (`navis oneraria` / `corbita`)
// Waterline at `y = 0.0`, longitudinal axis along `+X` (bow) / `-X` (stern), beam along `Z`.
// Built via `TgGeoBuilder` with mathematically outward-verified CCW winding, zero NaN risks,
// and warm sun-baked Tiny Glade matte gouache vertex colors + Dusk cabin/lantern glow.

import type { BufferGeometry } from "three";
import { TG_ROMAN_PALETTE } from "@/art-db/kit/tgCityKit";
import { TgGeoBuilder } from "@/art-db/kit/tgGeometryKit";
import type { UrbanPropBlueprint } from "@/art-db/types";

type P3 = [number, number, number];

const HULL_STRAKES = [
  "#39281d", // 0: pitch-tarred keel & garboard
  "#473223", // 1: wet dark bilge strake
  "#a64532", // 2: cinnabar / Pompeian-red waterline boot-top
  "#845b39", // 3: lower carvel pine strake
  "#956942", // 4: honey-cedar mid strake
  "#8a603c", // 5: warm aged-oak topside strake
  "#9e734a", // 6: sun-warmed upper strake
  "#ebd9bc", // 7: lime-cream painted sheer fascia
] as const;

const AMPHORA_CLAYS = ["#d98752", "#cc6f45", "#bd5d3d", "#e0a168", "#d5b892"] as const;

const SAIL_SCHEMES: ReadonlyArray<{
  linen: string;
  linenAlt: string;
  stripe: string;
  pennant: string;
}> = [
  { linen: "#efe1c6", linenAlt: "#e6d5b6", stripe: "#b54b38", pennant: "#b44634" },
  { linen: "#f1e4cb", linenAlt: "#e7d7b9", stripe: "#c89444", pennant: "#c68d3b" },
  { linen: "#ede0c5", linenAlt: "#e2d3b5", stripe: "#516c84", pennant: "#ab4836" },
];

function emitTri(
  b: TgGeoBuilder,
  p0: P3,
  p1: P3,
  p2: P3,
  outHint: P3,
  hex: string,
  shadeFactor = 1.0,
  glow = 0.0
): void {
  const cbx = p2[0] - p1[0], cby = p2[1] - p1[1], cbz = p2[2] - p1[2];
  const abx = p0[0] - p1[0], aby = p0[1] - p1[1], abz = p0[2] - p1[2];
  const nx = cby * abz - cbz * aby;
  const ny = cbz * abx - cbx * abz;
  const nz = cbx * aby - cby * abx;
  if (nx * nx + ny * ny + nz * nz < 1e-10) return;
  if (nx * outHint[0] + ny * outHint[1] + nz * outHint[2] >= 0) {
    b.tri(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2], hex, shadeFactor, glow);
  } else {
    b.tri(p0[0], p0[1], p0[2], p2[0], p2[1], p2[2], p1[0], p1[1], p1[2], hex, shadeFactor, glow);
  }
}

function emitQuad(
  b: TgGeoBuilder,
  p0: P3,
  p1: P3,
  p2: P3,
  p3: P3,
  outHint: P3,
  hex: string,
  shadeFactor = 1.0,
  glow = 0.0
): void {
  emitTri(b, p0, p1, p2, outHint, hex, shadeFactor, glow);
  emitTri(b, p0, p2, p3, outHint, hex, shadeFactor, glow);
}

/** Outward-wound lathe solid around vertical axis (with optional X/Z tilt & Dusk glow). */
function emitLathe(
  b: TgGeoBuilder,
  cx: number,
  baseY: number,
  cz: number,
  profile: ReadonlyArray<[number, number]>,
  segs: number,
  hex: string,
  opts: { tiltX?: number; tiltZ?: number; glow?: number } = {}
): void {
  const n = Math.max(4, Math.round(segs));
  const tx = opts.tiltX ?? 0;
  const tz = opts.tiltZ ?? 0;
  const glow = opts.glow ?? 0;
  const ptAt = (y: number, r: number, a: number): P3 => [
    cx + y * tx + Math.cos(a) * r,
    baseY + y,
    cz + y * tz + Math.sin(a) * r,
  ];
  for (let p = 0; p < profile.length - 1; p++) {
    const [y0, r0] = profile[p];
    const [y1, r1] = profile[p + 1];
    const dy = y1 - y0, dr = r1 - r0;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2;
      const a1 = ((i + 1) / n) * Math.PI * 2;
      const aMid = (a0 + a1) * 0.5;
      const out: P3 = [dy * Math.cos(aMid), -dr, dy * Math.sin(aMid)];
      const sh = 0.93 + 0.09 * Math.cos(aMid - 0.65);
      const b0 = ptAt(y0, r0, a0), b1 = ptAt(y0, r0, a1);
      const t0 = ptAt(y1, r1, a0), t1 = ptAt(y1, r1, a1);
      if (r0 <= 0.002 && r1 > 0.002) emitTri(b, ptAt(y0, 0, 0), t1, t0, out, hex, sh, glow);
      else if (r1 <= 0.002 && r0 > 0.002) emitTri(b, b0, b1, ptAt(y1, 0, 0), out, hex, sh, glow);
      else if (r0 > 0.002 && r1 > 0.002) emitQuad(b, b0, b1, t1, t0, out, hex, sh, glow);
    }
  }
  if (profile.length > 0 && profile[0][1] > 0.002) {
    const [y0, r0] = profile[0];
    const ctr = ptAt(y0, 0, 0);
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
      emitTri(b, ctr, ptAt(y0, r0, a1), ptAt(y0, r0, a0), [0, -1, 0], hex, 0.78, glow);
    }
  }
  if (profile.length > 0 && profile[profile.length - 1][1] > 0.002) {
    const [yT, rT] = profile[profile.length - 1];
    const ctr = ptAt(yT, 0, 0);
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
      emitTri(b, ctr, ptAt(yT, rT, a0), ptAt(yT, rT, a1), [0, 1, 0], hex, 1.05, glow);
    }
  }
}

/** Parallel-transport 3D swept elliptical tube for curved posts, yardarms, rudder blades & cables. */
function emitSweepTube(
  b: TgGeoBuilder,
  pts: ReadonlyArray<P3>,
  radii: ReadonlyArray<[number, number]>,
  sides: number,
  hexAt: (segIndex: number) => string
): void {
  if (pts.length < 2) return;
  const nSides = Math.max(4, Math.round(sides));
  const tangents: P3[] = pts.map((_, idx) => {
    const prev = pts[Math.max(0, idx - 1)];
    const next = pts[Math.min(pts.length - 1, idx + 1)];
    const dx = next[0] - prev[0], dy = next[1] - prev[1], dz = next[2] - prev[2];
    const len = Math.max(1e-6, Math.hypot(dx, dy, dz));
    return [dx / len, dy / len, dz / len];
  });
  const rings: P3[][] = [];
  let prevU: P3 = Math.abs(tangents[0][2]) > 0.85 ? [0, 1, 0] : [0, 0, 1];
  for (let i = 0; i < pts.length; i++) {
    const t = tangents[i];
    const d = prevU[0] * t[0] + prevU[1] * t[1] + prevU[2] * t[2];
    let ux = prevU[0] - d * t[0], uy = prevU[1] - d * t[1], uz = prevU[2] - d * t[2];
    const uLen = Math.max(1e-6, Math.hypot(ux, uy, uz));
    ux /= uLen; uy /= uLen; uz /= uLen;
    prevU = [ux, uy, uz];
    const vx = t[1] * uz - t[2] * uy, vy = t[2] * ux - t[0] * uz, vz = t[0] * uy - t[1] * ux;
    const [ru, rv] = radii[Math.min(i, radii.length - 1)];
    const ring: P3[] = [];
    for (let s = 0; s < nSides; s++) {
      const ang = (s / nSides) * Math.PI * 2;
      const ca = Math.cos(ang) * ru, sa = Math.sin(ang) * rv;
      ring.push([pts[i][0] + ux * ca + vx * sa, pts[i][1] + uy * ca + vy * sa, pts[i][2] + uz * ca + vz * sa]);
    }
    rings.push(ring);
  }
  for (let i = 0; i < pts.length - 1; i++) {
    const hex = hexAt(i);
    const midC: P3 = [(pts[i][0] + pts[i + 1][0]) * 0.5, (pts[i][1] + pts[i + 1][1]) * 0.5, (pts[i][2] + pts[i + 1][2]) * 0.5];
    for (let s = 0; s < nSides; s++) {
      const sNext = (s + 1) % nSides;
      const p0 = rings[i][s], p1 = rings[i][sNext], p2 = rings[i + 1][sNext], p3 = rings[i + 1][s];
      const out: P3 = [
        (p0[0] + p1[0] + p2[0] + p3[0]) * 0.25 - midC[0],
        (p0[1] + p1[1] + p2[1] + p3[1]) * 0.25 - midC[1],
        (p0[2] + p1[2] + p2[2] + p3[2]) * 0.25 - midC[2],
      ];
      const sh = 0.91 + 0.12 * (out[1] / Math.max(1e-4, Math.hypot(out[0], out[1], out[2])) * 0.5 + 0.5);
      emitQuad(b, p0, p1, p2, p3, out, hex, sh);
    }
  }
  const first = rings[0], last = rings[rings.length - 1];
  const tS = tangents[0], tE = tangents[tangents.length - 1];
  for (let s = 0; s < nSides; s++) {
    const sNext = (s + 1) % nSides;
    emitTri(b, pts[0], first[sNext], first[s], [-tS[0], -tS[1], -tS[2]], hexAt(0), 0.86);
    emitTri(b, pts[pts.length - 1], last[s], last[sNext], tE, hexAt(pts.length - 2), 1.02);
  }
}

/** Analytical naval lines for a plump Imperial Roman *corbita* (~16.8m LOA, 5.4m beam, waterline y = 0). */
function hullSection(u: number): { x: number; halfBeam: number; yKeel: number; yRail: number; yDeck: number } {
  const uc = Math.max(0, Math.min(1, u));
  const x = -6.55 + uc * 13.3;
  const s = Math.sin(Math.PI * uc);
  const plump = Math.pow(Math.max(0, s), 0.46) * (0.96 + 0.08 * Math.sin(Math.PI * uc * 0.9));
  const halfBeam = 0.04 + 2.64 * plump;
  const sternRise = Math.pow(Math.max(0, 1 - uc / 0.24), 2.1);
  const bowRise = Math.pow(Math.max(0, (uc - 0.78) / 0.22), 2.1);
  const yKeel = -0.64 + sternRise * 0.48 + bowRise * 0.54;
  const aftSheer = Math.pow(Math.max(0, (0.52 - uc) / 0.52), 2.0);
  const fwdSheer = Math.pow(Math.max(0, (uc - 0.52) / 0.48), 2.0);
  const yRail = 1.92 + aftSheer * 0.92 + fwdSheer * 0.72;
  // Level carpenter-built quarterdeck (`u < 6/18`) and foredeck (`u > 14/18`) inside sweeping sheer
  const yDeck = uc < 6 / 18 ? 2.02 : uc > 14 / 18 ? 1.96 : yRail - 0.54;
  return { x, halfBeam, yKeel, yRail, yDeck };
}

function hullRibPoint(u: number, v: number, side: -1 | 1): P3 {
  const sec = hullSection(u);
  const h = sec.yRail - sec.yKeel;
  const vc = Math.max(0, Math.min(1, v));
  const bf =
    vc <= 0.01
      ? 0.06
      : vc < 0.65
        ? 0.06 + 0.96 * Math.pow(vc / 0.65, 0.56)
        : 1.02 - 0.07 * Math.pow((vc - 0.65) / 0.35, 2);
  return [sec.x, sec.yKeel + h * Math.pow(vc, 0.94), side * sec.halfBeam * bf];
}

function deckYAt(x: number, z: number): number {
  const u = Math.max(0, Math.min(1, (x + 6.55) / 13.3));
  const sec = hullSection(u);
  const f = Math.min(1, Math.abs(z) / Math.max(0.25, sec.halfBeam * 0.9));
  return sec.yDeck + (1 - f * f) * 0.06;
}

function addSculptedAmphora(
  b: TgGeoBuilder,
  cx: number,
  baseY: number,
  cz: number,
  height: number,
  hex: string,
  globular: boolean,
  tiltX = 0
): void {
  const profile: ReadonlyArray<[number, number]> = globular
    ? [[0, 0.05 * height], [0.12, 0.16 * height], [0.38, 0.34 * height], [0.64, 0.32 * height], [0.78, 0.13 * height], [0.92, 0.11 * height], [1, 0.145 * height]]
    : [[0, 0.03 * height], [0.14, 0.095 * height], [0.46, 0.22 * height], [0.68, 0.205 * height], [0.79, 0.08 * height], [0.94, 0.075 * height], [1, 0.105 * height]];
  emitLathe(b, cx, baseY, cz, profile, 9, hex, { tiltX });
  const hSpan = (globular ? 0.22 : 0.15) * height;
  for (const sx of [-1, 1]) {
    const yLo = baseY + height * 0.67, yHi = baseY + height * 0.9;
    b.limb([cx + yLo * tiltX + sx * hSpan * 0.85, yLo, cz], [cx + yHi * tiltX + sx * hSpan, yHi, cz], height * 0.024, height * 0.022, hex, 5);
    b.limb([cx + yHi * tiltX + sx * hSpan, yHi, cz], [cx + yHi * tiltX + sx * height * 0.08, yHi, cz], height * 0.021, height * 0.019, hex, 5);
  }
  emitLathe(b, cx + height * tiltX, baseY + height * 0.99, cz, [[0, height * 0.075], [height * 0.04, height * 0.06]], 7, "#e8dcc6");
}

function addHullAndDecks(b: TgGeoBuilder): void {
  const nU = 18;
  const vStops = [0.0, 0.14, 0.29, 0.43, 0.56, 0.7, 0.85, 0.93, 1.0];

  for (const side of [-1, 1] as const) {
    // Outer carvel-planked hull strakes
    for (let iu = 0; iu < nU; iu++) {
      const u0 = iu / nU, u1 = (iu + 1) / nU;
      for (let iv = 0; iv < vStops.length - 1; iv++) {
        const p0 = hullRibPoint(u0, vStops[iv], side);
        const p1 = hullRibPoint(u1, vStops[iv], side);
        const p2 = hullRibPoint(u1, vStops[iv + 1], side);
        const p3 = hullRibPoint(u0, vStops[iv + 1], side);
        const midX = (p0[0] + p1[0] + p2[0] + p3[0]) * 0.25;
        const midY = (p0[1] + p1[1] + p2[1] + p3[1]) * 0.25;
        const midZ = (p0[2] + p1[2] + p2[2] + p3[2]) * 0.25;
        const outHint: P3 = [(midX / 8.5) * 0.35, iv < 2 ? -0.55 : iv < 4 ? -0.1 : 0.14, side * Math.max(0.4, Math.abs(midZ))];
        const plankShade = 0.94 + ((iu * 5 + iv * 3) % 5) * 0.025 + (midY > 0.3 ? 0.03 : -0.04);
        emitQuad(b, p0, p1, p2, p3, outHint, HULL_STRAKES[iv], plankShade);
      }
      // Inner bulwark lining & chamfered oak cap rail (*pluteum*)
      const s0 = hullSection(u0), s1 = hullSection(u1);
      const g0 = hullRibPoint(u0, 1, side), g1 = hullRibPoint(u1, 1, side);
      const d0: P3 = [s0.x, Math.min(s0.yDeck, g0[1] - 0.12), side * Math.max(0.14, s0.halfBeam * 0.89)];
      const d1: P3 = [s1.x, Math.min(s1.yDeck, g1[1] - 0.12), side * Math.max(0.14, s1.halfBeam * 0.89)];
      const inG0: P3 = [g0[0], g0[1], side * Math.max(0.1, Math.abs(g0[2]) - 0.16)];
      const inG1: P3 = [g1[0], g1[1], side * Math.max(0.1, Math.abs(g1[2]) - 0.16)];
      emitQuad(b, d0, d1, inG1, inG0, [0, 0.1, -side], "#8a613c", 0.93);
      const capO0: P3 = [g0[0], g0[1] + 0.08, g0[2] + side * 0.04];
      const capO1: P3 = [g1[0], g1[1] + 0.08, g1[2] + side * 0.04];
      const capI0: P3 = [inG0[0], inG0[1] + 0.08, inG0[2] - side * 0.02];
      const capI1: P3 = [inG1[0], inG1[1] + 0.08, inG1[2] - side * 0.02];
      emitQuad(b, capI0, capI1, capO1, capO0, [0, 1, 0], TG_ROMAN_PALETTE.darkTimber, 1.04);
      emitQuad(b, g0, g1, capO1, capO0, [0, 0.2, side], TG_ROMAN_PALETTE.darkTimber, 0.94);
    }

    // Twin heavy projecting rubbing wales (*cingula*) + bronze trenail bosses
    for (const vWale of [0.46, 0.74]) {
      const wPts: P3[] = [];
      const wRad: [number, number][] = [];
      for (let iu = 1; iu <= nU - 1; iu++) {
        const pt = hullRibPoint(iu / nU, vWale, side);
        wPts.push([pt[0], pt[1], pt[2] + side * 0.05]);
        wRad.push([0.075, 0.085]);
        if (vWale > 0.6 && iu % 3 === 0) {
          b.box(pt[0], pt[1] - 0.03, pt[2] + side * 0.12, 0.07, 0.07, 0.04, TG_ROMAN_PALETTE.giltBronze);
        }
      }
      emitSweepTube(b, wPts, wRad, 5, () => TG_ROMAN_PALETTE.darkTimber);
    }

    // Interior oak frame-head stanchions & damp waterline algae moss patches
    for (let k = 2; k <= nU - 2; k += 2) {
      const s = hullSection(k / nU);
      const stH = Math.max(0.18, s.yRail - s.yDeck + 0.04);
      b.box(s.x, s.yDeck, side * Math.max(0.2, s.halfBeam * 0.87), 0.13, stH, 0.14, TG_ROMAN_PALETTE.darkTimber);
    }
    for (const [ux, dy] of [[0.14, 0.04], [0.23, -0.02], [0.84, 0.02]]) {
      const mp = hullRibPoint(ux, 0.34, side);
      b.box(mp[0], mp[1] + dy, mp[2] + side * 0.04, 0.56, 0.13, 0.09, TG_ROMAN_PALETTE.mossCrown);
    }
  }

  // Watertight bow (`u = 1`) and stern (`u = 0`) rabbet deadwood caps closing the hull shell
  for (let iv = 0; iv < vStops.length - 1; iv++) {
    const v0 = vStops[iv], v1 = vStops[iv + 1];
    emitQuad(b, hullRibPoint(0, v0, -1), hullRibPoint(0, v0, 1), hullRibPoint(0, v1, 1), hullRibPoint(0, v1, -1), [-1, 0, 0], HULL_STRAKES[iv], 0.88);
    emitQuad(b, hullRibPoint(1, v0, -1), hullRibPoint(1, v0, 1), hullRibPoint(1, v1, 1), hullRibPoint(1, v1, -1), [1, 0, 0], HULL_STRAKES[iv], 0.94);
  }

  // Keel bottom spine + cambered planked decks (waist, raised level quarterdeck & foredeck)
  for (let iu = 0; iu < nU; iu++) {
    const u0 = iu / nU, u1 = (iu + 1) / nU;
    emitQuad(b, hullRibPoint(u0, 0, -1), hullRibPoint(u0, 0, 1), hullRibPoint(u1, 0, 1), hullRibPoint(u1, 0, -1), [0, -1, 0], "#322219", 0.82);
    const s0 = hullSection(u0), s1 = hullSection(u1);
    const y0 = iu < 6 ? 2.02 : iu >= 14 ? 1.96 : s0.yRail - 0.54;
    const y1 = iu < 6 ? 2.02 : iu >= 14 ? 1.96 : s1.yRail - 0.54;
    for (let ds = 0; ds < 4; ds++) {
      const f0 = -1 + (2 * ds) / 4, f1 = -1 + (2 * (ds + 1)) / 4;
      const c0 = (1 - f0 * f0) * 0.06, c1 = (1 - f1 * f1) * 0.06;
      const p0: P3 = [s0.x, y0 + c0, f0 * s0.halfBeam * 0.9];
      const p1: P3 = [s1.x, y1 + c0, f0 * s1.halfBeam * 0.9];
      const p2: P3 = [s1.x, y1 + c1, f1 * s1.halfBeam * 0.9];
      const p3: P3 = [s0.x, y0 + c1, f1 * s0.halfBeam * 0.9];
      emitQuad(b, p0, p1, p2, p3, [0, 1, 0], (ds + iu) % 2 === 0 ? "#b89062" : "#a98154", 0.98 + (ds % 2) * 0.04);
    }
  }

  // Quarterdeck & foredeck oak risers, waist steps, and external keel beam
  const qSec = hullSection(0.333);
  b.box(qSec.x, 1.44, 0, 0.16, 0.62, qSec.halfBeam * 1.76, TG_ROMAN_PALETTE.agedOak);
  b.box(qSec.x + 0.32, 1.44, 0, 0.44, 0.24, 0.88, "#9c7349");
  b.box(qSec.x + 0.16, 1.68, 0, 0.24, 0.2, 0.88, "#a67d52");
  const fSec = hullSection(0.778);
  b.box(fSec.x, 1.52, 0, 0.16, 0.48, fSec.halfBeam * 1.66, TG_ROMAN_PALETTE.agedOak);
  b.box(0.05, -0.72, 0, 11.4, 0.16, 0.24, "#2f2017");
}

function addProwCheniscusAndArtemon(b: TgGeoBuilder): void {
  // Sweeping curved stempost (*prora*) hugging bow rabbet (`x = +6.75`) seamlessly up to prow scroll finial
  const stemPts: P3[] = [[6.05, -0.45, 0], [6.72, 0.25, 0], [6.80, 1.35, 0], [6.86, 2.55, 0], [7.06, 3.35, 0], [6.96, 3.72, 0]];
  const stemRad: [number, number][] = [[0.15, 0.21], [0.15, 0.2], [0.14, 0.19], [0.12, 0.16], [0.1, 0.13], [0.06, 0.08]];
  emitSweepTube(b, stemPts, stemRad, 7, (i) => (i >= 4 ? TG_ROMAN_PALETTE.giltBronze : TG_ROMAN_PALETTE.darkTimber));

  // Painted apotropaic *oculi* aligned tangentially along both cheeks of the bow
  for (const side of [-1, 1] as const) {
    const pPrev = hullRibPoint(0.84, 0.78, side);
    const pMid = hullRibPoint(0.89, 0.78, side);
    const pNext = hullRibPoint(0.94, 0.78, side);
    const yaw = Math.atan2(pNext[2] - pPrev[2], pNext[0] - pPrev[0]);
    const nx = -Math.sin(yaw) * side;
    const nz = Math.cos(yaw) * side;
    b.box(pMid[0] + nx * 0.04, pMid[1] - 0.16, pMid[2] + nz * 0.04, 0.7, 0.32, 0.06, "#efe5d2", yaw);
    b.box(pMid[0] + nx * 0.07, pMid[1] - 0.11, pMid[2] + nz * 0.07, 0.44, 0.21, 0.05, "#c5893a", yaw);
    b.box(pMid[0] + nx * 0.095, pMid[1] - 0.07, pMid[2] + nz * 0.095, 0.2, 0.14, 0.04, "#27303f", yaw);
  }

  // Forward-canted *artemon* bowspar (`max x = +8.32 < 8.6`) with furled foresail roll
  b.limb([4.95, 1.98, 0], [8.32, 4.44, 0], 0.11, 0.055, "#875f3b", 7);
  b.limb([7.18, 3.44, -1.04], [7.18, 3.44, 1.04], 0.05, 0.05, "#744f31", 6);
  emitSweepTube(
    b,
    [[7.22, 3.35, -0.94], [7.24, 3.33, -0.32], [7.24, 3.33, 0.32], [7.22, 3.35, 0.94]],
    [[0.08, 0.08], [0.14, 0.13], [0.14, 0.13], [0.08, 0.08]],
    7,
    (i) => (i === 1 ? "#b54b38" : "#efe2c8")
  );

  // Carved swan-neck sternpost (*cheniscus*) hugging stern rabbet (`x = -6.55`) then sweeping gracefully over deckhouse
  const swanPts: P3[] = [
    [-6.10, -0.38, 0], [-6.54, 0.55, 0], [-6.62, 1.75, 0], [-6.78, 2.82, 0], [-7.48, 3.85, 0],
    [-7.95, 4.65, 0], [-7.78, 5.26, 0], [-7.30, 5.54, 0], [-6.82, 5.38, 0], [-6.48, 5.02, 0],
  ];
  const swanRad: [number, number][] = [
    [0.16, 0.23], [0.15, 0.22], [0.14, 0.19], [0.13, 0.18], [0.12, 0.15],
    [0.11, 0.13], [0.1, 0.11], [0.12, 0.13], [0.09, 0.09], [0.045, 0.05],
  ];
  emitSweepTube(b, swanPts, swanRad, 8, (i) =>
    i >= 8 ? "#b84530" : i >= 5 ? TG_ROMAN_PALETTE.giltBronze : i >= 3 ? "#c78e46" : TG_ROMAN_PALETTE.darkTimber
  );

  // Sculpted 5-plume *aplustre* fan radiating off the aligned aft sternpost shoulder
  for (let f = 0; f < 5; f++) {
    const t = f / 4;
    const ang = -0.34 + t * 0.7;
    const root: P3 = [-6.95 - t * 0.42, 3.10 + t * 0.82, 0];
    b.limb(root, [root[0] - Math.cos(ang) * 0.56, root[1] + Math.sin(ang) * 0.44 + 0.16, 0], 0.058, 0.028, f % 2 === 0 ? "#ebd8ba" : TG_ROMAN_PALETTE.pompeianRed, 5);
  }
}

function addDeckCabinAndLantern(b: TgGeoBuilder): void {
  // Aft deckhouse (*diaeta*) seated flush on level quarterdeck (`y = 2.02`, `x ∈ [-5.08, -2.42]`, `z ∈ [-1.18, +1.18]`)
  const cabX = -3.75, cabY = 2.02, cabL = 2.66, cabW = 2.36, wallH = 1.44;
  b.box(cabX, cabY, 0, cabL + 0.04, 0.46, cabW + 0.04, TG_ROMAN_PALETTE.pompeianRed);
  b.box(cabX, cabY + 0.46, 0, cabL, wallH - 0.46, cabW, TG_ROMAN_PALETTE.limewashCream);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      b.box(cabX + sx * (cabL * 0.5 - 0.05), cabY, sz * (cabW * 0.5 - 0.05), 0.16, wallH + 0.04, 0.16, TG_ROMAN_PALETTE.darkTimber);
    }
  }
  b.box(cabX, cabY + wallH - 0.06, 0, cabL + 0.16, 0.12, cabW + 0.16, TG_ROMAN_PALETTE.agedOak);

  // Port & starboard shuttered casement windows with Dusk honey-amber glow (`glow = 0.68`) + gallery rails
  for (const side of [-1, 1] as const) {
    const wz = side * (cabW * 0.5 + 0.02);
    for (const wx of [-4.28, -3.22]) {
      b.box(wx, cabY + 0.66, wz, 0.56, 0.54, 0.06, TG_ROMAN_PALETTE.darkTimber);
      b.box(wx, cabY + 0.7, wz + side * 0.02, 0.44, 0.44, 0.05, "#f2b862", 0, 0.68);
      b.box(wx - 0.35, cabY + 0.68, wz + side * 0.04, 0.15, 0.5, 0.04, "#678058");
      b.box(wx + 0.35, cabY + 0.68, wz + side * 0.04, 0.15, 0.5, 0.04, "#678058");
    }
    const railZ = side * (cabW * 0.5 + 0.3);
    b.box(cabX + 0.04, cabY + 0.7, railZ, cabL + 0.12, 0.08, 0.08, TG_ROMAN_PALETTE.darkTimber);
    for (let bp = 0; bp < 5; bp++) {
      b.box(cabX - 1.15 + bp * 0.6, cabY + 0.02, railZ, 0.07, 0.7, 0.07, TG_ROMAN_PALETTE.agedOak);
    }
  }

  // Forward double cabin doors (`x = -2.42`) with bronze ring pulls
  const doorX = cabX + cabL * 0.5;
  b.box(doorX + 0.02, cabY + 0.04, 0, 0.08, 1.24, 0.94, TG_ROMAN_PALETTE.darkTimber);
  b.box(doorX + 0.05, cabY + 0.08, -0.21, 0.06, 1.14, 0.37, TG_ROMAN_PALETTE.agedOak);
  b.box(doorX + 0.05, cabY + 0.08, 0.21, 0.06, 1.14, 0.37, TG_ROMAN_PALETTE.agedOak);
  b.box(doorX + 0.08, cabY + 0.64, -0.07, 0.04, 0.08, 0.05, TG_ROMAN_PALETTE.giltBronze);
  b.box(doorX + 0.08, cabY + 0.64, 0.07, 0.04, 0.08, 0.05, TG_ROMAN_PALETTE.giltBronze);

  // Curved barrel-vaulted *diaeta* canopy roof in 6-swatch kiln terracotta staves + gilt ridge roll
  const roofL = cabL + 0.52, roofHalfW = cabW * 0.5 + 0.26, archH = 0.66, roofY = cabY + wallH;
  const xA = cabX - roofL * 0.5, xB = cabX + roofL * 0.5;
  const kiln = TG_ROMAN_PALETTE.kilnTiles;
  for (let i = 0; i < 8; i++) {
    const a0 = -Math.PI * 0.5 + (i / 8) * Math.PI;
    const a1 = -Math.PI * 0.5 + ((i + 1) / 8) * Math.PI;
    const z0 = Math.sin(a0) * roofHalfW, y0 = roofY + Math.cos(a0) * archH;
    const z1 = Math.sin(a1) * roofHalfW, y1 = roofY + Math.cos(a1) * archH;
    const outN: P3 = [0, Math.cos((a0 + a1) * 0.5), Math.sin((a0 + a1) * 0.5)];
    for (let px = 0; px < 3; px++) {
      const xa = xA + (roofL * px) / 3, xb = xA + (roofL * (px + 1)) / 3;
      emitQuad(b, [xa, y0, z0], [xb, y0, z0], [xb, y1, z1], [xa, y1, z1], outN, kiln[(i + px * 2) % kiln.length], 0.96 + outN[1] * 0.1);
    }
    emitTri(b, [xA, roofY, 0], [xA, y0, z0], [xA, y1, z1], [-1, 0, 0], TG_ROMAN_PALETTE.limewashOchre, 0.92);
    emitTri(b, [xB, roofY, 0], [xB, y1, z1], [xB, y0, z0], [1, 0, 0], TG_ROMAN_PALETTE.limewashOchre, 0.96);
    emitQuad(b, [xA, y0 - 0.06, z0 * 0.98], [xB, y0 - 0.06, z0 * 0.98], [xB, y1 - 0.06, z1 * 0.98], [xA, y1 - 0.06, z1 * 0.98], [-outN[0], -outN[1], -outN[2]], TG_ROMAN_PALETTE.darkTimber, 0.84);
    b.limb([xA - 0.04, y0 + 0.02, z0], [xB + 0.04, y0 + 0.02, z0], 0.03, 0.03, kiln[i % kiln.length], 4);
  }
  b.box(cabX, roofY + archH - 0.02, 0, roofL + 0.14, 0.12, 0.14, TG_ROMAN_PALETTE.giltBronze);

  // Hanging forged-iron & bronze stern oil lantern (`aGlow = 1.0` for warm Dusk harbor glow)
  const lx = xA - 0.42;
  b.limb([xA + 0.06, roofY + 0.34, 0], [lx, roofY + 0.42, 0], 0.028, 0.024, "#3f3b3a", 5);
  b.limb([lx, roofY + 0.42, 0], [lx, roofY + 0.18, 0], 0.018, 0.018, "#3f3b3a", 4);
  emitLathe(b, lx, roofY - 0.22, 0, [[0, 0.05], [0.06, 0.14], [0.11, 0.12]], 6, TG_ROMAN_PALETTE.agedBronze);
  emitLathe(b, lx, roofY - 0.11, 0, [[0, 0.11], [0.22, 0.13]], 6, "#ffcb72", { glow: 1.0 });
  emitLathe(b, lx, roofY + 0.11, 0, [[0, 0.16], [0.11, 0.02]], 6, TG_ROMAN_PALETTE.agedBronze);
}

function addMastSailAndRigging(b: TgGeoBuilder, variant: number): void {
  const safeVar = Number.isFinite(variant) ? Math.abs(Math.round(variant)) : 0;
  const scheme = SAIL_SCHEMES[safeVar % Math.max(1, SAIL_SCHEMES.length)];
  const mastBaseX = 0.58, mastBaseY = deckYAt(0.58, 0), mastH = 10.05;
  const mastTopX = mastBaseX - 0.22, mastTopY = mastBaseY + mastH;

  // Oak mast-partners tabernacle box & tapered pine mainmast (*malus*) with 5 woolding bands
  b.box(mastBaseX, mastBaseY - 0.04, 0, 0.96, 0.4, 0.96, TG_ROMAN_PALETTE.darkTimber);
  b.box(mastBaseX, mastBaseY + 0.34, 0, 0.68, 0.14, 0.68, TG_ROMAN_PALETTE.agedOak);
  emitLathe(b, mastBaseX, mastBaseY, 0, [[0, 0.24], [mastH * 0.55, 0.19], [mastH * 0.9, 0.14], [mastH, 0.11]], 10, "#8e6540", {
    tiltX: (mastTopX - mastBaseX) / Math.max(1, mastH),
  });
  for (let w = 1; w <= 5; w++) {
    const t = w / 6;
    const wy = mastBaseY + t * mastH * 0.84;
    const wx = mastBaseX + (mastTopX - mastBaseX) * (t * 0.84);
    const wr = 0.245 - t * 0.08;
    emitLathe(b, wx, wy, 0, [[0, wr + 0.025], [0.14, wr + 0.025]], 8, "#473528");
  }

  // Wicker crow's nest basket (*corbis* — namesake of the *corbita*), pulley block & swallowtail pennant
  const corbY = mastTopY - 1.15, corbX = mastTopX + 0.03;
  emitLathe(b, corbX, corbY, 0, [[0, 0.22], [0.14, 0.32], [0.58, 0.44], [0.68, 0.46]], 10, "#be9559");
  for (let r = 0; r < 6; r++) {
    const a = (r / 6) * Math.PI * 2;
    b.limb([corbX + Math.cos(a) * 0.28, corbY + 0.06, Math.sin(a) * 0.28], [corbX + Math.cos(a) * 0.47, corbY + 0.68, Math.sin(a) * 0.47], 0.024, 0.024, "#6f5032", 4);
  }
  b.box(mastTopX, mastTopY - 0.25, 0, 0.34, 0.28, 0.44, TG_ROMAN_PALETTE.darkTimber);
  emitLathe(b, mastTopX, mastTopY, 0, [[0, 0.14], [0.22, 0.03]], 8, TG_ROMAN_PALETTE.giltBronze);
  for (let i = 0; i < 6; i++) {
    const t0 = i / 6, t1 = (i + 1) / 6;
    const x0 = mastTopX - t0 * 2.1, x1 = mastTopX - t1 * 2.1;
    const z0 = Math.sin(t0 * Math.PI * 2.1) * 0.14, z1 = Math.sin(t1 * Math.PI * 2.1) * 0.14;
    const h0 = 0.36 * (1 - t0 * 0.68), h1 = 0.36 * (1 - t1 * 0.68);
    const y0 = mastTopY + 0.02 + t0 * 0.24, y1 = mastTopY + 0.02 + t1 * 0.24;
    const p0: P3 = [x0, y0 - h0 * 0.5, z0], p1: P3 = [x1, y1 - h1 * 0.5, z1], p2: P3 = [x1, y1 + h1 * 0.5, z1], p3: P3 = [x0, y0 + h0 * 0.5, z0];
    emitQuad(b, p0, p1, p2, p3, [0, 0, 1], scheme.pennant, 1.02);
    emitQuad(b, p0, p3, p2, p1, [0, 0, -1], scheme.pennant, 0.94);
  }

  // Braced curved composite yardarm (*antemna*, yaw 22°, max |z| = 3.54m <= 3.80m)
  const yardYaw = 0.384, cy = Math.cos(yardYaw), sy = Math.sin(yardYaw);
  const yardX = mastTopX + 0.26, yardY = mastTopY - 1.75, yardHalf = 3.82;
  const yardPts: P3[] = [], yardRad: [number, number][] = [];
  for (let i = 0; i <= 10; i++) {
    const s = -1 + (2 * i) / 10, span = s * yardHalf;
    yardPts.push([yardX + span * sy, yardY + 0.16 * (1 - s * s), span * cy]);
    const r = 0.125 - 0.06 * Math.abs(s);
    yardRad.push([r, r]);
  }
  emitSweepTube(b, yardPts, yardRad, 7, (i) => (i >= 4 && i <= 5 ? "#573d29" : "#8a623c"));

  // Billowing double-sided sun-bleached madder-striped square mainsail (*velum*) + scalloped brails
  const sailCols = 14, sailRows = 9, sailHalf = yardHalf * 0.9, sailDrop = 5.45;
  const nSailX = cy, nSailZ = -sy;
  const grid: P3[][] = [];
  for (let r = 0; r <= sailRows; r++) {
    const tv = r / sailRows;
    const rowPts: P3[] = [];
    for (let c = 0; c <= sailCols; c++) {
      const tu = c / sailCols, su = -1 + 2 * tu, span = su * sailHalf;
      const arch = 0.16 * (1 - su * su) * (1 - tv * 0.75);
      const brailLift = 0.34 * Math.abs(Math.sin(tu * Math.PI * 5)) * tv * tv;
      const belly =
        0.92 *
        Math.pow(Math.max(0, Math.sin(tv * Math.PI)), 0.82) *
        (0.24 + 0.76 * Math.pow(Math.max(0, Math.sin(tu * Math.PI)), 0.68));
      rowPts.push([
        yardX + span * sy + nSailX * (0.08 + belly),
        yardY + arch - tv * sailDrop + brailLift + 0.32 * su * su * tv,
        span * cy + nSailZ * (0.08 + belly),
      ]);
    }
    grid.push(rowPts);
  }
  for (let r = 0; r < sailRows; r++) {
    const isBand = r === 1 || r === 4 || r === 7;
    for (let c = 0; c < sailCols; c++) {
      const hex = c === 2 || c === 6 || c === 7 || c === 11 || (isBand && (c === 0 || c === sailCols - 1))
        ? scheme.stripe : (c + r) % 2 === 0 ? scheme.linen : scheme.linenAlt;
      const p0 = grid[r][c], p1 = grid[r][c + 1], p2 = grid[r + 1][c + 1], p3 = grid[r + 1][c];
      const sunLift = 0.94 + 0.12 * (1 - r / sailRows);
      emitQuad(b, p0, p1, p2, p3, [nSailX, 0.18, nSailZ], hex, sunLift);
      const bk = (p: P3): P3 => [p[0] - nSailX * 0.028, p[1], p[2] - nSailZ * 0.028];
      emitQuad(b, bk(p0), bk(p3), bk(p2), bk(p1), [-nSailX, -0.1, -nSailZ], hex, sunLift * 0.88);
    }
  }
  for (const colIdx of [0, 3, 5, 9, 11, 14]) {
    for (let r = 0; r < sailRows; r++) {
      const a = grid[r][colIdx], bPt = grid[r + 1][colIdx];
      b.limb([a[0] + nSailX * 0.02, a[1], a[2] + nSailZ * 0.02], [bPt[0] + nSailX * 0.02, bPt[1], bPt[2] + nSailZ * 0.02], 0.02, 0.02, "#bfa478", 4);
    }
  }

  // Triangular Roman *supparum* topsails + standing/running rigging (twin quarter backstays clear cabin!)
  const ropeHex = "#bfa478", stayHex = "#8c7250";
  b.limb([mastTopX, corbY + 0.1, 0], [6.96, 3.02, 0], 0.036, 0.032, stayHex, 5);
  b.limb([mastTopX, corbY + 0.05, 0], [8.16, 4.3, 0], 0.026, 0.024, ropeHex, 4);
  for (const side of [-1, 1] as const) {
    const innerY: P3 = [yardX + side * 0.25 * sy, yardY + 0.22, side * 0.25 * cy];
    const outerY: P3 = [yardX + side * 2.55 * sy, yardY + 0.16, side * 2.55 * cy];
    const apex: P3 = [mastTopX + 0.14, corbY - 0.05, side * 0.14];
    emitTri(b, innerY, outerY, apex, [nSailX, 0.2, nSailZ], scheme.linen, 1.03);
    emitTri(b, innerY, apex, outerY, [-nSailX, -0.1, -nSailZ], scheme.linenAlt, 0.9);

    // Quarter backstays routed cleanly outboard of the cabin barrel roof to aft bulwarks
    const aftStay = hullRibPoint(0.11, 1.0, side);
    b.limb([mastTopX, corbY + 0.08, side * 0.16], [aftStay[0], aftStay[1] + 0.05, aftStay[2]], 0.028, 0.026, stayHex, 4);
    for (let sh = 0; sh < 4; sh++) {
      const gPt = hullRibPoint(0.44 + sh * 0.045, 1.0, side);
      b.limb([mastTopX, corbY - 0.12, side * 0.16], [gPt[0], gPt[1] + 0.05, gPt[2]], 0.024, 0.024, stayHex, 4);
      b.box(gPt[0], gPt[1] - 0.08, gPt[2] + side * 0.06, 0.14, 0.16, 0.12, TG_ROMAN_PALETTE.darkTimber);
    }
    const tip = yardPts[side === -1 ? 0 : yardPts.length - 1];
    b.limb([mastTopX, mastTopY - 0.22, side * 0.14], tip, 0.02, 0.02, ropeHex, 4);
    b.limb(tip, [-2.25, 2.38, side * 2.02], 0.02, 0.02, ropeHex, 4);
    b.limb(grid[sailRows][side === -1 ? 0 : sailCols], [-1.95, 2.12, side * 2.18], 0.022, 0.022, ropeHex, 4);
  }
}

function addTwinSteeringOars(b: TgGeoBuilder): void {
  // Twin Roman quarter *gubernacula* with timber outrigger brackets, dipped teardrop blades, & inboard tillers
  for (const side of [-1, 1] as const) {
    const qPt = hullRibPoint(0.14, 0.88, side);
    b.box(qPt[0], qPt[1] - 0.16, qPt[2] + side * 0.22, 0.92, 0.26, 0.56, TG_ROMAN_PALETTE.darkTimber);
    b.box(qPt[0] - 0.34, qPt[1] - 0.24, qPt[2] + side * 0.42, 0.14, 0.42, 0.14, TG_ROMAN_PALETTE.agedOak);
    b.box(qPt[0] + 0.34, qPt[1] - 0.24, qPt[2] + side * 0.42, 0.14, 0.42, 0.14, TG_ROMAN_PALETTE.agedOak);
    const head: P3 = [-4.68, 2.58, side * 1.92];
    const foot: P3 = [-7.28, -0.46, side * 2.72];
    const ray = (t: number): P3 => [
      head[0] + (foot[0] - head[0]) * t,
      head[1] + (foot[1] - head[1]) * t,
      head[2] + (foot[2] - head[2]) * t,
    ];
    b.limb(head, ray(0.92), 0.095, 0.08, "#7e5838", 7);
    emitSweepTube(
      b,
      [ray(0.46), ray(0.64), ray(0.80), ray(0.95), ray(1.04)],
      [[0.05, 0.14], [0.06, 0.34], [0.06, 0.44], [0.055, 0.38], [0.03, 0.14]],
      6,
      (i) => (i === 1 ? "#5a402c" : "#8b633f")
    );
    b.box(qPt[0] - 0.15, qPt[1] - 0.1, qPt[2] + side * 0.44, 0.18, 0.16, 0.18, "#454242");
    b.limb(head, [-4.38, 2.72, side * 1.18], 0.055, 0.042, "#9a7046", 6);
  }
}

function addDeckCargoAndStorytelling(b: TgGeoBuilder): void {
  // Amidships sunken cargo hatch coaming (`x ∈ [-1.85, +2.75], z ∈ [-1.38, +1.38]`) embedded into sheer deck
  const hY = 1.36, hX = 0.45, hL = 4.6, hW = 2.76, coamH = 0.48;
  b.box(hX, hY, -hW * 0.5, hL, coamH, 0.18, TG_ROMAN_PALETTE.darkTimber);
  b.box(hX, hY, hW * 0.5, hL, coamH, 0.18, TG_ROMAN_PALETTE.darkTimber);
  b.box(hX - hL * 0.5, hY, 0, 0.18, coamH, hW + 0.18, TG_ROMAN_PALETTE.darkTimber);
  b.box(hX + hL * 0.5, hY, 0, 0.18, coamH, hW + 0.18, TG_ROMAN_PALETTE.darkTimber);
  b.box(hX, hY + 0.06, 0, hL - 0.24, 0.06, hW - 0.24, "#4e3725");
  for (let sl = 0; sl < 5; sl++) {
    b.box(1.52 + sl * 0.27, hY + coamH - 0.02, -0.68, 0.21, 0.06, 1.22, "#a67d52");
  }

  // 12 sculpted Dressel 2-4 wine amphorae packed in open hold (all clear of mast tabernacle)
  const holdAmphorae: ReadonlyArray<[number, number, number, number]> = [
    [-1.42, -0.84, 0.94, 0], [-1.42, -0.2, 0.9, 1], [-1.42, 0.46, 0.96, 2], [-1.42, 1.0, 0.88, 3],
    [-0.74, -0.8, 0.92, 4], [-0.74, -0.14, 0.98, 0], [-0.74, 0.52, 0.91, 1], [-0.74, 1.02, 0.95, 2],
    [-0.08, -0.88, 0.92, 4], [-0.08, 0.88, 0.93, 3], [1.66, 0.78, 0.94, 0], [2.22, 0.46, 0.9, 1],
  ];
  for (const [ax, az, ah, ci] of holdAmphorae) {
    addSculptedAmphora(b, ax, hY + 0.12, az, ah, AMPHORA_CLAYS[ci % AMPHORA_CLAYS.length], false, ((ci % 3) - 1) * 0.035);
  }

  // 4 globular Dressel 20 Baetican olive-oil amphorae lashed in a starboard oak deck cradle
  const crY = deckYAt(0.55, 1.96);
  b.box(0.55, crY - 0.04, 1.96, 2.85, 0.24, 0.68, TG_ROMAN_PALETTE.agedOak);
  for (let i = 0; i < 4; i++) {
    const ax = -0.45 + i * 0.68;
    addSculptedAmphora(b, ax, deckYAt(ax, 1.96) + 0.08, 1.96, 0.86 + (i % 2) * 0.06, AMPHORA_CLAYS[(i + 2) % AMPHORA_CLAYS.length], true);
  }
  b.limb([-0.85, crY + 0.64, 1.76], [1.95, crY + 0.64, 1.76], 0.026, 0.026, "#bfa478", 4);

  // Stacked plump linen *annona* grain sacks along port waist deck
  const sacks: ReadonlyArray<[number, number, number, number, string]> = [
    [-1.42, 0, -1.92, 0.12, "#e5d5b6"], [-0.76, 0, -1.96, -0.08, "#d9c6a3"], [-0.1, 0, -1.9, 0.18, "#e3d3b4"],
    [-1.1, 0.32, -1.92, -0.14, "#dfd0b0"], [-0.42, 0.32, -1.94, 0.09, "#d6c29d"],
  ];
  for (const [sx, liftY, sz, rot, hex] of sacks) {
    const sy = deckYAt(sx, sz) + liftY;
    b.box(sx, sy, sz, 0.64, 0.32, 0.44, hex, rot);
    b.box(sx, sy + 0.3, sz, 0.52, 0.08, 0.32, hex, rot);
    b.box(sx, sy + 0.14, sz, 0.66, 0.05, 0.46, "#8c6e4b", rot);
  }

  // Galley clay hearth brazier (warm Dusk ember glow) + terracotta fresh-water *dolium*
  const galY = deckYAt(3.05, 0.88);
  b.box(3.05, galY, 0.88, 0.62, 0.36, 0.56, "#8a6d56");
  b.box(3.05, galY + 0.36, 0.88, 0.46, 0.1, 0.42, "#ea7d36", 0, 0.58);
  emitLathe(b, 3.05, deckYAt(3.05, -0.88), -0.88, [[0, 0.18], [0.32, 0.36], [0.64, 0.34], [0.78, 0.22], [0.86, 0.26]], 9, "#c97248");

  // Level foredeck (`y = 1.96`) capstan windlass, coiled hemp hawser, & lead-stocked Roman anchor
  const fdY = 1.96;
  emitLathe(b, 4.52, fdY, 0, [[0, 0.28], [0.14, 0.24], [0.62, 0.18], [0.78, 0.26], [0.86, 0.26]], 8, TG_ROMAN_PALETTE.agedOak);
  b.box(4.52, fdY + 0.68, 0, 0.98, 0.09, 0.09, TG_ROMAN_PALETTE.darkTimber);
  b.box(4.52, fdY + 0.68, 0, 0.09, 0.09, 0.98, TG_ROMAN_PALETTE.darkTimber);

  const coilPts: P3[] = [], coilRad: [number, number][] = [];
  for (let c = 0; c <= 14; c++) {
    const a = (c / 14) * Math.PI * 3.5, rad = 0.2 + (c / 14) * 0.22;
    coilPts.push([5.25 + Math.cos(a) * rad, fdY + 0.08 + (c > 8 ? 0.06 : 0), 0.72 + Math.sin(a) * rad]);
    coilRad.push([0.044, 0.044]);
  }
  emitSweepTube(b, coilPts, coilRad, 5, () => "#bfa478");

  b.limb([4.52, fdY + 0.14, -0.9], [5.78, fdY + 0.38, -0.56], 0.05, 0.045, TG_ROMAN_PALETTE.darkTimber, 5);
  b.box(5.62, fdY + 0.31, -0.6, 0.18, 0.14, 0.84, TG_ROMAN_PALETTE.leadDome, 0.26);
  b.limb([4.58, fdY + 0.14, -0.88], [4.35, fdY + 0.24, -1.24], 0.044, 0.025, TG_ROMAN_PALETTE.darkTimber, 5);
  b.limb([4.58, fdY + 0.14, -0.88], [4.48, fdY + 0.24, -0.45], 0.044, 0.025, TG_ROMAN_PALETTE.darkTimber, 5);
}

function buildCorbitaGeometry(variant = 0): BufferGeometry {
  const b = new TgGeoBuilder();
  addHullAndDecks(b);
  addProwCheniscusAndArtemon(b);
  addDeckCabinAndLantern(b);
  addMastSailAndRigging(b, variant);
  addTwinSteeringOars(b);
  addDeckCargoAndStorytelling(b);
  return b.build();
}

export const PROP_SHARD_U09: UrbanPropBlueprint[] = [
  {
    meta: {
      id: "watercraft:rome:u09-corbita-merchantman",
      title: "Roman Corbita Merchant Ship",
      latinName: "Navis Oneraria (Corbita)",
      category: "watercraft",
      culture: "roman",
      eraSpan: [-200, 476],
      dimensionsM: [17.2, 7.6, 12.6],
      materials: [
        "Mortise-and-tenon carvel pine & oak planking",
        "Pine-pitch tarred lower strakes with cinnabar boot-top",
        "Sun-bleached madder-striped linen sailcloth",
        "Gilt-bronze & vermilion carved cedar sternpost",
        "Campanian kiln-fired terracotta amphorae",
        "Forged bronze & lead maritime fittings",
      ],
      tinyGladeDetails: [
        "Plump carvel-planked rounded hull with twin oak rubbing wales, bronze trenail bosses, and waterline algae patina",
        "Sweeping S-curved gilded swan-neck sternpost (cheniscus) with fanned aplustre plumes, artemon bowspar, and bow apotropaic oculi",
        "Aft barrel-vaulted deckhouse (diaeta) with 6-swatch kiln terracotta roof staves, sage-green shutters, and glowing Dusk stern oil lantern",
        "Stepped mainmast with woven wicker crow's nest (corbis), billowing madder-striped square mainsail with scalloped brail ropes, and triangular supparum topsails",
        "Twin quarter steering oars (gubernacula) in timber outrigger housings with dipped teardrop blades and inboard tillers",
        "Open amidships cargo hold packed with sculpted Dressel 2-4 wine & Dressel 20 olive-oil amphorae, annona grain sacks, capstan, and lead-stocked Roman anchor",
      ],
      historicalSources: [
        "Lionel Casson, Ships and Seamanship in the Ancient World (Princeton, 1995), pp. 169–177, figs. 137–156",
        "Torlonia Harbor Relief (Portus, c. 200 CE), Museo Torlonia, Rome",
        "Fiumicino 1 Roman Wreck (L = 16.5 m, W = 5.4 m, Portus, 4th–5th c. CE), Giulia Boetto, Museo delle Navi di Fiumicino",
        "Ostia Piazzale delle Corporazioni Mosaics (c. 190–200 CE); Russell Meiggs, Roman Ostia (Oxford, 1973), ch. 13",
        "Livy 35.10.12; LTUR II (Emporium, Portus Tiberinus); Platner-Ashby (Emporium, Navalia); Claridge Rome, pp. 402–406",
        "Festus, De Verborum Significatu 37L; Isidore of Seville, Etymologiae 19.1.15 (corbis masthead basket)",
      ],
      districtTag: "Tiber & Emporium (Regio XIII)",
      audit: {
        passed: true,
        auditedBy: "critic-c15",
        vertexCount: 27636,
        triangleCount: 9212,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Sealed bow/stern hull openings by tapering half-beam to 0.04m with watertight deadwood caps, aligned stempost and swan-neck cheniscus flush to hull rabbets, aligned gubernacula blades collinearly with oar looms, trimmed mast height within 12.6m envelope, and guarded finite variants.",
      },
    },
    propKindId: "corbita",
    slot: "river",
    floatOnWater: true,
    castShadow: true,
    viewDistanceM: 4000,
    buildGeometry: buildCorbitaGeometry,
  },
];
