// Central Tiny Glade Art Database — Prop Shard u08
// Roman Gilt-Bronze Honorary Statue & Glowing Tripod Street Brazier (`statue-bronze`, `forum`)
// Molded Tivoli travertine & Carrara marble honorific pedestal (`basis`) with inscribed tabula,
// patera/corona civica reliefs, 3D bryophyte moss, contrapposto gilt-bronze cuirassed/togatus
// figure, and companion bronze tripod cresset brazier (`tripus foculus`) with `glow = 1.0` embers.

import type { BufferGeometry } from "three";
import { TG_ROMAN_PALETTE } from "../kit/tgCityKit";
import { TgGeoBuilder } from "../kit/tgGeometryKit";
import type { UrbanPropBlueprint } from "../types";

type Vec3 = [number, number, number];
interface LatheRing { y: number; rx: number; rz?: number; ox?: number; oz?: number }

const PAL = {
  travertine: TG_ROMAN_PALETTE.travertine,
  travertineWarm: TG_ROMAN_PALETTE.travertineWarm,
  carrara: TG_ROMAN_PALETTE.carraraMarble,
  carraraWarm: "#ebe3d5",
  carraraShade: "#dcd3c3",
  giltBright: "#e3bc56",
  giltMid: TG_ROMAN_PALETTE.giltBronze,
  giltDeep: "#b58b34",
  bronzeMid: "#977743",
  bronzeDark: TG_ROMAN_PALETTE.agedBronze,
  bronzePatina: "#6d5736",
  verdigris: TG_ROMAN_PALETTE.verdigris,
  terracotta: TG_ROMAN_PALETTE.opusBrick,
  mossCrown: TG_ROMAN_PALETTE.mossCrown,
  mossVelvet: TG_ROMAN_PALETTE.mossVelvet,
  soot: "#3b302a",
  emberDeep: "#f26b1d",
  emberBright: "#ff9b35",
  flameOuter: "#ffaa3b",
  flameCore: "#ffe078",
} as const;

const sub3 = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot3 = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross3 = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const norm3 = (v: Vec3): Vec3 => {
  const l = Math.hypot(v[0], v[1], v[2]);
  return l < 1e-6 ? [0, 1, 0] : [v[0] / l, v[1] / l, v[2] / l];
};

/** Outward-wound rectangular frustum / chamfered architectural molding block (base at `baseY`). */
function addFrustumBox(
  g: TgGeoBuilder, cx: number, baseY: number, cz: number,
  wBot: number, dBot: number, wTop: number, dTop: number, h: number,
  hex: string, rotY = 0, glow = 0.0
): void {
  const [c, s] = [Math.cos(rotY), Math.sin(rotY)];
  const pt = (lx: number, ly: number, lz: number): Vec3 => [cx + lx * c - lz * s, baseY + ly, cz + lx * s + lz * c];
  const [hwb, hdb, hwt, hdt] = [wBot * 0.5, dBot * 0.5, wTop * 0.5, dTop * 0.5];
  const [b0, b1, b2, b3] = [pt(-hwb, 0, -hdb), pt(hwb, 0, -hdb), pt(hwb, 0, hdb), pt(-hwb, 0, hdb)];
  const [t0, t1, t2, t3] = [pt(-hwt, h, -hdt), pt(hwt, h, -hdt), pt(hwt, h, hdt), pt(-hwt, h, hdt)];
  g.quad(b3, b2, t2, t3, hex, 0.98, glow);
  g.quad(b1, b0, t0, t1, hex, 0.91, glow);
  g.quad(b2, b1, t1, t2, hex, 1.02, glow);
  g.quad(b0, b3, t3, t0, hex, 0.93, glow);
  g.quad(t3, t2, t1, t0, hex, 1.06, glow);
  g.quad(b0, b1, b2, b3, hex, 0.78, glow);
}

/** Outward-wound rotational lathe around `+Y` (CCW viewed from above: `(cos a, y, -sin a)`). */
function addLathe(
  g: TgGeoBuilder, cx: number, baseY: number, cz: number,
  rings: LatheRing[], segs: number, hex: string,
  opts: { glow?: number; capTop?: boolean; capBottom?: boolean; shadeBias?: number } = {}
): void {
  const n = Math.max(4, Math.round(segs));
  if (rings.length < 2) return;
  const glow = opts.glow ?? 0.0;
  const bias = opts.shadeBias ?? 1.0;

  const ringPts = (r: LatheRing): Vec3[] => {
    const [rx, rz, ox, oz] = [Math.max(0, r.rx), Math.max(0, r.rz ?? r.rx), r.ox ?? 0, r.oz ?? 0];
    return Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      return [cx + ox + Math.cos(a) * rx, baseY + r.y, cz + oz - Math.sin(a) * rz] as Vec3;
    });
  };

  for (let rIdx = 0; rIdx < rings.length - 1; rIdx++) {
    const [rA, rB] = [rings[rIdx], rings[rIdx + 1]];
    const [pA, pB] = [ringPts(rA), ringPts(rB)];
    const [radA, radB] = [Math.max(rA.rx, rA.rz ?? rA.rx), Math.max(rB.rx, rB.rz ?? rB.rx)];
    const cenA: Vec3 = [cx + (rA.ox ?? 0), baseY + rA.y, cz + (rA.oz ?? 0)];
    const cenB: Vec3 = [cx + (rB.ox ?? 0), baseY + rB.y, cz + (rB.oz ?? 0)];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const sh = bias * (0.93 + 0.09 * Math.cos(((i + 0.5) / n) * Math.PI * 2 - 0.55));
      if (radA <= 0.001 && radB > 0.001) {
        g.tri(cenA[0], cenA[1], cenA[2], pB[j][0], pB[j][1], pB[j][2], pB[i][0], pB[i][1], pB[i][2], hex, sh, glow);
      } else if (radB <= 0.001 && radA > 0.001) {
        g.tri(pA[i][0], pA[i][1], pA[i][2], pA[j][0], pA[j][1], pA[j][2], cenB[0], cenB[1], cenB[2], hex, sh, glow);
      } else if (radA > 0.001 && radB > 0.001) {
        g.quad(pA[i], pA[j], pB[j], pB[i], hex, sh, glow);
      }
    }
  }

  const [first, last] = [rings[0], rings[rings.length - 1]];
  if (opts.capBottom !== false && Math.max(first.rx, first.rz ?? first.rx) > 0.001) {
    const p0 = ringPts(first);
    const c0: Vec3 = [cx + (first.ox ?? 0), baseY + first.y, cz + (first.oz ?? 0)];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      g.tri(c0[0], c0[1], c0[2], p0[j][0], p0[j][1], p0[j][2], p0[i][0], p0[i][1], p0[i][2], hex, 0.78 * bias, glow);
    }
  }
  if (opts.capTop !== false && Math.max(last.rx, last.rz ?? last.rx) > 0.001) {
    const p1 = ringPts(last);
    const c1: Vec3 = [cx + (last.ox ?? 0), baseY + last.y, cz + (last.oz ?? 0)];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      g.tri(c1[0], c1[1], c1[2], p1[i][0], p1[i][1], p1[i][2], p1[j][0], p1[j][1], p1[j][2], hex, 1.05 * bias, glow);
    }
  }
}

/** Seamless outward-wound sculptural torus ring in any orthonormal plane `(uA, uB, axN = uA × uB)`. */
function addRingTorus(
  g: TgGeoBuilder, center: Vec3, axA: Vec3, axB: Vec3,
  majorRx: number, majorRy: number, minorR: number,
  majorSegs: number, minorSegs: number, hex: string, glow = 0.0
): void {
  const [nU, nV] = [Math.max(6, Math.round(majorSegs)), Math.max(4, Math.round(minorSegs))];
  const uA = norm3(axA);
  const axN = norm3(cross3(uA, axB));
  const uB = norm3(cross3(axN, uA));
  const pt = (ui: number, vi: number): Vec3 => {
    const [u, v] = [(ui / nU) * Math.PI * 2, (vi / nV) * Math.PI * 2];
    const [rx, ry, cv, sv] = [majorRx * Math.cos(u), majorRy * Math.sin(u), Math.cos(v), Math.sin(v)];
    const radLen = Math.max(1e-5, Math.hypot(rx, ry));
    const [radA, radB] = [rx / radLen, ry / radLen];
    const [dx, dy, dz] = [uA[0] * radA + uB[0] * radB, uA[1] * radA + uB[1] * radB, uA[2] * radA + uB[2] * radB];
    return [
      center[0] + uA[0] * rx + uB[0] * ry + (dx * cv + axN[0] * sv) * minorR,
      center[1] + uA[1] * rx + uB[1] * ry + (dy * cv + axN[1] * sv) * minorR,
      center[2] + uA[2] * rx + uB[2] * ry + (dz * cv + axN[2] * sv) * minorR,
    ];
  };
  for (let u = 0; u < nU; u++) {
    const uNext = (u + 1) % nU;
    for (let v = 0; v < nV; v++) {
      const vNext = (v + 1) % nV;
      const sh = 0.92 + 0.1 * Math.sin(((v + 0.5) / nV) * Math.PI * 2);
      g.quad(pt(u, v), pt(uNext, v), pt(uNext, vNext), pt(u, vNext), hex, sh, glow);
    }
  }
}

/** Outward-wound multi-segment sculptural tube swept along a 3D curve with parallel-transported frames. */
function addSweepTube(
  g: TgGeoBuilder, pts: Vec3[], radii: number[], sides: number, hex: string, glow = 0.0
): void {
  const n = Math.max(4, Math.round(sides));
  if (pts.length < 2 || pts.length !== radii.length) return;

  const tangents: Vec3[] = pts.map((p, i) =>
    i === 0 ? norm3(sub3(pts[1], p)) : i === pts.length - 1 ? norm3(sub3(p, pts[i - 1])) : norm3(sub3(pts[i + 1], pts[i - 1]))
  );
  let curU = norm3(cross3(Math.abs(tangents[0][1]) < 0.88 ? [0, 1, 0] : [1, 0, 0], tangents[0]));
  let curV = norm3(cross3(tangents[0], curU));

  const rings: Vec3[][] = pts.map((p, k) => {
    const tk = tangents[k];
    if (k > 0) {
      const proj = dot3(curU, tk);
      const rawU: Vec3 = [curU[0] - tk[0] * proj, curU[1] - tk[1] * proj, curU[2] - tk[2] * proj];
      curU =
        Math.hypot(rawU[0], rawU[1], rawU[2]) < 1e-4
          ? norm3(cross3(Math.abs(tk[1]) < 0.88 ? [0, 1, 0] : [1, 0, 0], tk))
          : norm3(rawU);
      curV = norm3(cross3(tk, curU));
    }
    const r = Math.max(0.001, radii[k]);
    return Array.from({ length: n }, (_, s) => {
      const a = (s / n) * Math.PI * 2;
      const [ca, sa] = [Math.cos(a) * r, Math.sin(a) * r];
      return [p[0] + curU[0] * ca + curV[0] * sa, p[1] + curU[1] * ca + curV[1] * sa, p[2] + curU[2] * ca + curV[2] * sa] as Vec3;
    });
  });

  for (let k = 0; k < rings.length - 1; k++) {
    const [rA, rB] = [rings[k], rings[k + 1]];
    for (let s = 0; s < n; s++) {
      const sNext = (s + 1) % n;
      const sh = 0.92 + 0.1 * ((s % 2) * 0.6 + 0.4 * Math.cos((s / n) * Math.PI * 2));
      g.quad(rA[s], rA[sNext], rB[sNext], rB[s], hex, sh, glow);
    }
  }
  const [pStart, rStart, pEnd, rEnd] = [pts[0], rings[0], pts[pts.length - 1], rings[rings.length - 1]];
  for (let s = 0; s < n; s++) {
    const sNext = (s + 1) % n;
    g.tri(pStart[0], pStart[1], pStart[2], rStart[sNext][0], rStart[sNext][1], rStart[sNext][2], rStart[s][0], rStart[s][1], rStart[s][2], hex, 0.84, glow);
    g.tri(pEnd[0], pEnd[1], pEnd[2], rEnd[s][0], rEnd[s][1], rEnd[s][2], rEnd[sNext][0], rEnd[sNext][1], rEnd[sNext][2], hex, 1.04, glow);
  }
}

/** Plump outward-wound 3D bryophyte moss cushion nestled on damp stone ledges. */
function addMossTuft(g: TgGeoBuilder, cx: number, baseY: number, cz: number, rx: number, h: number, rz: number, hex: string): void {
  addLathe(
    g, cx, baseY, cz,
    [{ y: 0, rx: rx * 0.88, rz: rz * 0.88 }, { y: h * 0.34, rx: rx * 1.02, rz }, { y: h * 0.72, rx: rx * 0.74, rz: rz * 0.72 }, { y: h, rx: 0, rz: 0 }],
    8, hex, { capBottom: true, capTop: false, shadeBias: 1.02 }
  );
}

/**
 * Molded Tivoli travertine & Carrara marble honorific pedestal (`basis`) with Vitruvian moldings,
 * bronze-inlaid dedicatory tabula, laurel festoon, side patera/wreath reliefs, dentil cornice, and moss.
 */
function buildHonoraryPedestal(g: TgGeoBuilder, px: number, pz: number): number {
  // Grounded travertine crepidoma slab + chamfered water-table & Carrara Vitruvian base moldings
  addFrustumBox(g, px, 0.0, pz, 1.44, 1.44, 1.42, 1.42, 0.14, PAL.travertineWarm);
  addFrustumBox(g, px, 0.14, pz, 1.36, 1.36, 1.22, 1.22, 0.1, PAL.travertine);
  addFrustumBox(g, px, 0.24, pz, 1.18, 1.18, 1.16, 1.16, 0.1, PAL.carraraWarm);
  addFrustumBox(g, px, 0.34, pz, 1.14, 1.14, 0.95, 0.95, 0.1, PAL.carrara);
  addFrustumBox(g, px, 0.44, pz, 0.93, 0.93, 0.9, 0.9, 0.05, PAL.carraraShade);

  // Central Carrara marble die (`truncus`) with proud corner pilasters
  const [dieY, dieH] = [0.49, 1.01];
  g.box(px, dieY, pz, 0.86, dieH, 0.86, PAL.carrara);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      g.box(px + sx * 0.39, dieY, pz + sz * 0.39, 0.11, dieH, 0.11, PAL.carraraWarm);
    }
  }

  // Front (+X) dedicatory epigraphic tabula with bronze-inlaid cursus honorum lines & gilt festoon
  const fx = px + 0.43;
  g.box(fx + 0.012, dieY + 0.14, pz, 0.036, 0.72, 0.62, PAL.carraraShade);
  g.box(fx + 0.024, dieY + 0.18, pz, 0.022, 0.64, 0.54, PAL.carraraWarm);
  g.box(fx + 0.028, dieY + 0.84, pz, 0.044, 0.045, 0.66, PAL.carrara);
  g.box(fx + 0.028, dieY + 0.12, pz, 0.044, 0.045, 0.66, PAL.carrara);
  const lineWidths = [0.42, 0.38, 0.44, 0.34, 0.26];
  for (let i = 0; i < lineWidths.length; i++) {
    g.box(fx + 0.036, dieY + 0.71 - i * 0.11, pz, 0.014, 0.026, lineWidths[i], i === 0 ? PAL.giltMid : PAL.bronzeDark);
  }
  addSweepTube(
    g,
    [
      [fx + 0.03, dieY + 0.97, pz - 0.28], [fx + 0.055, dieY + 0.91, pz - 0.14],
      [fx + 0.062, dieY + 0.885, pz], [fx + 0.055, dieY + 0.91, pz + 0.14], [fx + 0.03, dieY + 0.97, pz + 0.28],
    ],
    [0.018, 0.028, 0.034, 0.028, 0.018], 6, PAL.giltMid
  );
  for (const sz of [-0.28, 0.28]) {
    addLathe(g, fx + 0.034, dieY + 0.955, pz + sz, [{ y: 0, rx: 0.026 }, { y: 0.03, rx: 0.026 }], 6, PAL.giltBright);
  }

  // Rear molded panel + carved `corona civica` oak/laurel wreath, and flank ritual `urceus` (-Z) & `patera` (+Z) reliefs
  g.box(px - 0.442, dieY + 0.18, pz, 0.032, 0.64, 0.54, PAL.carraraShade);
  addRingTorus(g, [px - 0.456, dieY + 0.52, pz], [0, 0, -1], [0, 1, 0], 0.16, 0.16, 0.022, 12, 6, PAL.carraraWarm);
  g.box(px - 0.46, dieY + 0.34, pz, 0.026, 0.05, 0.075, PAL.giltMid);
  addLathe(
    g, px, dieY + 0.32, pz - 0.446,
    [
      { y: 0.0, rx: 0.055, rz: 0.018 }, { y: 0.11, rx: 0.115, rz: 0.026 }, { y: 0.24, rx: 0.098, rz: 0.024 },
      { y: 0.34, rx: 0.044, rz: 0.018 }, { y: 0.42, rx: 0.068, rz: 0.02 },
    ],
    8, PAL.carraraWarm
  );
  addSweepTube(
    g,
    [[px + 0.045, dieY + 0.68, pz - 0.448], [px + 0.135, dieY + 0.62, pz - 0.448], [px + 0.095, dieY + 0.48, pz - 0.448]],
    [0.015, 0.017, 0.015], 5, PAL.carraraShade
  );
  addRingTorus(g, [px, dieY + 0.54, pz + 0.442], [1, 0, 0], [0, 1, 0], 0.17, 0.17, 0.022, 12, 6, PAL.carraraWarm);
  g.box(px, dieY + 0.5, pz + 0.446, 0.09, 0.09, 0.036, PAL.carraraShade);

  // Necking astragal, 7-per-side dentil frieze, overhanging cyma recta cornice & crown abacus
  addFrustumBox(g, px, 1.5, pz, 0.9, 0.9, 0.94, 0.94, 0.06, PAL.carraraShade);
  g.box(px, 1.56, pz, 0.92, 0.08, 0.92, PAL.carraraWarm);
  const dentilCount = 7;
  for (let i = 0; i < dentilCount; i++) {
    const off = -0.36 + (0.72 * i) / Math.max(1, dentilCount - 1);
    for (const s of [-1, 1]) {
      g.box(px + s * 0.48, 1.565, pz + off, 0.055, 0.065, 0.055, PAL.carrara);
      g.box(px + off, 1.565, pz + s * 0.48, 0.055, 0.065, 0.055, PAL.carrara);
    }
  }
  addFrustumBox(g, px, 1.64, pz, 0.96, 0.96, 1.22, 1.22, 0.14, PAL.carrara);
  addFrustumBox(g, px, 1.78, pz, 1.2, 1.2, 1.18, 1.18, 0.06, PAL.carraraWarm);
  addFrustumBox(g, px, 1.84, pz, 1.14, 1.14, 1.02, 1.02, 0.04, PAL.travertine);

  // Cozy Tiny Glade details: 3D bryophyte moss cushions + votive terracotta oil lamp (`lucerna`)
  addMossTuft(g, px - 0.62, 0.14, pz - 0.62, 0.12, 0.065, 0.11, PAL.mossCrown);
  addMossTuft(g, px - 0.5, 0.14, pz - 0.66, 0.08, 0.045, 0.08, PAL.mossVelvet);
  addMossTuft(g, px + 0.58, 0.14, pz - 0.58, 0.095, 0.05, 0.09, PAL.mossVelvet);
  addMossTuft(g, px - 0.62, 0.14, pz + 0.58, 0.11, 0.06, 0.1, PAL.mossCrown);
  addMossTuft(g, px - 0.46, 1.88, pz - 0.44, 0.08, 0.038, 0.075, PAL.mossVelvet);
  const [lx, lz] = [px + 0.56, pz - 0.52];
  addLathe(g, lx, 0.14, lz, [{ y: 0, rx: 0.055 }, { y: 0.035, rx: 0.072 }, { y: 0.062, rx: 0.048 }, { y: 0.07, rx: 0 }], 8, PAL.terracotta, { capTop: false });
  g.box(lx + 0.068, 0.155, lz, 0.055, 0.028, 0.032, PAL.terracotta);
  addLathe(g, lx + 0.09, 0.18, lz, [{ y: 0, rx: 0.014 }, { y: 0.024, rx: 0.018 }, { y: 0.065, rx: 0 }], 6, PAL.flameCore, { glow: 1.0, capTop: false });

  return 1.88;
}

/**
 * Heroic gilt-bronze honorary Roman statue (`statua inaurata`) in contrapposto on `baseY`.
 * `togatusOnly = false`: Cuirassed consul/imperator (*lorica musculata* + *paludamentum* + *hasta*).
 * `togatusOnly = true`: Senatorial orator (*toga praetexta* with *sinus/umbo* folds + *volumen* scroll).
 */
function buildBronzeStatue(g: TgGeoBuilder, px: number, baseY: number, pz: number, togatusOnly: boolean): void {
  addFrustumBox(g, px, baseY, pz, 0.78, 0.78, 0.72, 0.72, 0.08, PAL.bronzePatina);
  const footY = baseY + 0.08;

  // Contrapposto Roman boots (`calcei`), scroll-case support (`capsa / scrinium`), and anatomical legs
  g.box(px + 0.06, footY, pz + 0.12, 0.24, 0.08, 0.11, PAL.bronzeDark, -0.14);
  g.box(px - 0.08, footY, pz - 0.14, 0.23, 0.08, 0.105, PAL.bronzeDark, 0.24);
  addLathe(
    g, px - 0.05, footY, pz + 0.25,
    [{ y: 0, rx: 0.09 }, { y: 0.04, rx: 0.082 }, { y: 0.28, rx: 0.082 }, { y: 0.32, rx: 0.092 }, { y: 0.35, rx: 0.075 }],
    10, PAL.bronzeMid
  );
  addSweepTube(
    g, [[px + 0.03, footY + 0.06, pz + 0.12], [px + 0.02, footY + 0.32, pz + 0.12], [px + 0.04, footY + 0.56, pz + 0.11], [px + 0.01, footY + 0.92, pz + 0.1]],
    [0.058, 0.076, 0.068, 0.094], 8, PAL.giltDeep
  );
  addSweepTube(
    g, [[px - 0.09, footY + 0.06, pz - 0.14], [px - 0.07, footY + 0.31, pz - 0.13], [px + 0.02, footY + 0.55, pz - 0.11], [px - 0.01, footY + 0.92, pz - 0.1]],
    [0.056, 0.072, 0.066, 0.09], 8, PAL.giltDeep
  );

  if (togatusOnly) {
    addLathe(
      g, px, footY + 0.16, pz,
      [
        { y: 0.0, rx: 0.23, rz: 0.28 }, { y: 0.38, rx: 0.21, rz: 0.27 }, { y: 0.82, rx: 0.22, rz: 0.26, ox: 0.01 },
        { y: 1.18, rx: 0.21, rz: 0.28, ox: 0.02 }, { y: 1.48, rx: 0.18, rz: 0.27 }, { y: 1.62, rx: 0.12, rz: 0.15 },
      ],
      12, PAL.giltMid
    );
    for (let f = 0; f < 5; f++) {
      const drop = f * 0.11;
      addSweepTube(
        g,
        [
          [px - 0.02, footY + 1.54 - drop * 0.2, pz - 0.22], [px + 0.21, footY + 1.12 - drop, pz - 0.04],
          [px + 0.19, footY + 0.88 - drop * 1.1, pz + 0.18], [px - 0.04, footY + 1.24 - drop * 0.4, pz + 0.24],
        ],
        [0.032, 0.046, 0.042, 0.03], 6, f % 2 === 0 ? PAL.giltBright : PAL.giltDeep
      );
    }
  } else {
    // Sub-tunic skirt, 12 overlapping leather *pteruges* lappets, anatomical *lorica musculata* & *cingulum*
    addLathe(g, px, footY + 0.68, pz, [{ y: 0, rx: 0.23, rz: 0.26 }, { y: 0.18, rx: 0.21, rz: 0.24 }, { y: 0.36, rx: 0.17, rz: 0.21 }], 12, PAL.bronzeMid);
    const lappetCount = 12;
    for (let i = 0; i < lappetCount; i++) {
      const a = (i / lappetCount) * Math.PI * 2;
      g.box(px + Math.cos(a) * 0.2, footY + 0.78, pz - Math.sin(a) * 0.23, 0.055, 0.22, 0.045, i % 2 === 0 ? PAL.bronzeDark : PAL.giltDeep, a);
    }
    addLathe(
      g, px, footY + 0.98, pz,
      [
        { y: 0.0, rx: 0.165, rz: 0.205 }, { y: 0.16, rx: 0.155, rz: 0.195 }, { y: 0.36, rx: 0.185, rz: 0.245, ox: 0.015 },
        { y: 0.56, rx: 0.19, rz: 0.275, ox: 0.01 }, { y: 0.68, rx: 0.11, rz: 0.14 },
      ],
      12, PAL.giltBright
    );
    g.box(px + 0.185, footY + 1.37, pz, 0.04, 0.11, 0.14, PAL.giltMid);
    addLathe(g, px, footY + 1.07, pz, [{ y: 0, rx: 0.178, rz: 0.218 }, { y: 0.065, rx: 0.176, rz: 0.216 }], 12, PAL.bronzeDark);
    g.box(px + 0.185, footY + 1.06, pz, 0.055, 0.09, 0.085, PAL.giltMid);
    // Sweeping *paludamentum* cloak folds crossing hip & cascading behind left forearm
    for (let f = 0; f < 4; f++) {
      const k = f * 0.075;
      addSweepTube(
        g,
        [
          [px - 0.03, footY + 1.56 - k * 0.3, pz - 0.24], [px - 0.16, footY + 1.32 - k, pz - 0.18],
          [px - 0.08, footY + 0.96 - k, pz - 0.29], [px + 0.12, footY + 1.02 - k * 0.7, pz - 0.1], [px + 0.19, footY + 0.98 - k * 0.9, pz + 0.14],
        ],
        [0.036, 0.046, 0.05, 0.042, 0.03], 6, f % 2 === 0 ? PAL.giltMid : PAL.giltDeep
      );
    }
    addSweepTube(g, [[px + 0.06, footY + 1.24, pz - 0.28], [px + 0.02, footY + 0.92, pz - 0.31], [px - 0.04, footY + 0.56, pz - 0.29]], [0.062, 0.078, 0.054], 7, PAL.giltMid);
  }

  // Right arm (+Z) in *adlocutio* gesture & left arm (-Z) with *hasta* staff or *volumen* scroll
  addSweepTube(
    g, [[px + 0.01, footY + 1.56, pz + 0.26], [px + 0.15, footY + 1.4, pz + 0.34], [px + 0.38, footY + 1.62, pz + 0.26], [px + 0.48, footY + 1.72, pz + 0.22]],
    [0.075, 0.058, 0.046, 0.036], 8, PAL.giltBright
  );
  g.box(px + 0.52, footY + 1.7, pz + 0.21, 0.095, 0.075, 0.042, PAL.giltBright, 0.25);
  g.box(px + 0.02, footY + 1.54, pz + 0.25, 0.14, 0.08, 0.12, PAL.giltMid);
  addSweepTube(g, [[px - 0.02, footY + 1.56, pz - 0.25], [px - 0.05, footY + 1.26, pz - 0.32], [px + 0.12, footY + 1.24, pz - 0.29]], [0.074, 0.058, 0.044], 8, PAL.giltMid);
  if (togatusOnly) {
    addSweepTube(g, [[px + 0.12, footY + 1.18, pz - 0.36], [px + 0.15, footY + 1.32, pz - 0.21]], [0.026, 0.026], 6, PAL.carrara);
  } else {
    addLathe(g, px + 0.13, footY, pz - 0.29, [{ y: 0, rx: 0.024 }, { y: 1.92, rx: 0.018 }, { y: 1.98, rx: 0.036 }, { y: 2.12, rx: 0 }], 8, PAL.giltBright, { capTop: false });
  }

  // Sculpted neck, classical Roman portrait head, curly hair mass & triumphal laurel crown
  addLathe(g, px + 0.01, footY + 1.64, pz, [{ y: 0, rx: 0.076, rz: 0.072 }, { y: 0.12, rx: 0.064, rz: 0.062 }], 8, PAL.giltMid);
  addLathe(
    g, px + 0.02, footY + 1.74, pz,
    [
      { y: 0.0, rx: 0.074, rz: 0.066 }, { y: 0.09, rx: 0.112, rz: 0.095, ox: 0.012 },
      { y: 0.2, rx: 0.118, rz: 0.102, ox: 0.008 }, { y: 0.3, rx: 0.095, rz: 0.088 }, { y: 0.35, rx: 0, rz: 0 },
    ],
    10, PAL.giltBright, { capTop: false }
  );
  g.box(px + 0.132, footY + 1.87, pz, 0.036, 0.068, 0.028, PAL.giltBright);
  g.box(px + 0.115, footY + 1.93, pz, 0.04, 0.028, 0.12, PAL.giltMid);
  addLathe(
    g, px - 0.005, footY + 1.86, pz,
    [{ y: 0, rx: 0.112, rz: 0.104 }, { y: 0.12, rx: 0.124, rz: 0.112 }, { y: 0.21, rx: 0.092, rz: 0.088 }, { y: 0.25, rx: 0, rz: 0 }],
    10, PAL.bronzeMid, { capTop: false }
  );
  addRingTorus(g, [px + 0.02, footY + 1.98, pz], [0.99, 0.14, 0], [0, 0, -1], 0.124, 0.112, 0.021, 12, 6, PAL.giltBright);
  addMossTuft(g, px - 0.24, footY, pz - 0.22, 0.06, 0.024, 0.055, PAL.verdigris);
}

/**
 * Companion bronze tripod cresset brazier (`tripus foculus`) on an integral travertine side-apron,
 * with lion-paw legs, cross-stretchers, fluted cauldron, carrying rings, and glowing fire (`glow = 1.0`).
 */
function buildTripodBrazier(g: TgGeoBuilder, bx: number, bz: number): void {
  // Lower stepped travertine side-curb abutting pedestal base cleanly at `z = 0.44` (zero coplanar z-fighting)
  addFrustumBox(g, bx, 0.0, bz + 0.03, 0.78, 0.74, 0.76, 0.72, 0.12, PAL.travertineWarm);
  addLathe(g, bx, 0.12, bz, [{ y: 0, rx: 0.33 }, { y: 0.045, rx: 0.32 }, { y: 0.08, rx: 0.29 }], 12, PAL.carraraWarm);
  addMossTuft(g, bx - 0.31, 0.12, bz + 0.28, 0.075, 0.04, 0.07, PAL.mossCrown);

  const footY = 0.2;
  const legAngles = [Math.PI / 6, (5 * Math.PI) / 6, (3 * Math.PI) / 2];
  for (const ang of legAngles) {
    const [ca, sa] = [Math.cos(ang), Math.sin(ang)];
    addLathe(g, bx + ca * 0.24, footY, bz + sa * 0.24, [{ y: 0, rx: 0.056 }, { y: 0.04, rx: 0.048 }, { y: 0.075, rx: 0.032 }], 8, PAL.bronzeDark);
    addSweepTube(
      g,
      [
        [bx + ca * 0.235, footY + 0.05, bz + sa * 0.235], [bx + ca * 0.215, footY + 0.3, bz + sa * 0.215],
        [bx + ca * 0.165, footY + 0.64, bz + sa * 0.165], [bx + ca * 0.195, footY + 0.88, bz + sa * 0.195],
        [bx + ca * 0.238, footY + 1.04, bz + sa * 0.238],
      ],
      [0.034, 0.028, 0.024, 0.027, 0.034], 7, PAL.bronzeMid
    );
    g.box(bx + ca * 0.252, footY + 0.99, bz + sa * 0.252, 0.072, 0.088, 0.072, PAL.giltMid, -ang);
    addSweepTube(g, [[bx + ca * 0.205, footY + 0.34, bz + sa * 0.205], [bx, footY + 0.38, bz]], [0.018, 0.022], 6, PAL.bronzeDark);
  }
  addLathe(g, bx, footY + 0.31, bz, [{ y: 0, rx: 0 }, { y: 0.07, rx: 0.052 }, { y: 0.15, rx: 0.038 }, { y: 0.2, rx: 0 }], 8, PAL.giltMid, { capBottom: false, capTop: false });
  addRingTorus(g, [bx, footY + 0.72, bz], [1, 0, 0], [0, 0, -1], 0.172, 0.172, 0.016, 14, 6, PAL.bronzePatina);

  // Fluted bronze cresset fire-bowl (`lebes / foculus`), gadrooned rim & three lug-mounted rings
  addLathe(
    g, bx, footY + 0.94, bz,
    [
      { y: 0.0, rx: 0.0 }, { y: 0.05, rx: 0.135 }, { y: 0.14, rx: 0.235 }, { y: 0.22, rx: 0.265 },
      { y: 0.26, rx: 0.295 }, { y: 0.285, rx: 0.28 }, { y: 0.2, rx: 0.22 },
    ],
    14, PAL.bronzeDark, { capBottom: false, capTop: true }
  );
  addRingTorus(g, [bx, footY + 1.21, bz], [1, 0, 0], [0, 0, -1], 0.278, 0.278, 0.022, 16, 6, PAL.giltMid, 0.35);
  for (const ang of legAngles) {
    const ha = ang + Math.PI / 3;
    const [ca, sa] = [Math.cos(ha), Math.sin(ha)];
    g.box(bx + ca * 0.262, footY + 1.125, bz + sa * 0.262, 0.046, 0.038, 0.046, PAL.giltMid, -ha);
    addRingTorus(g, [bx + ca * 0.282, footY + 1.09, bz + sa * 0.282], [-sa, 0, ca], [0, 1, 0], 0.052, 0.052, 0.011, 10, 5, PAL.giltDeep);
  }

  // Heaped glowing charcoal embers & 5 curling flame tongues (`glow = 1.0` for Dusk illumination!)
  const bedY = footY + 1.16;
  addLathe(g, bx, bedY - 0.02, bz, [{ y: 0, rx: 0.23 }, { y: 0.05, rx: 0.21 }, { y: 0.11, rx: 0.13 }, { y: 0.15, rx: 0 }], 10, PAL.emberDeep, { glow: 1.0, capBottom: false, capTop: false });
  const coals: [number, number, number, string, number][] = [
    [0.11, 0.04, 0.06, PAL.emberBright, 1.0], [-0.1, 0.05, 0.08, PAL.emberDeep, 1.0], [0.04, 0.06, -0.11, PAL.emberBright, 1.0],
    [-0.12, 0.03, -0.07, PAL.soot, 0.35], [0.14, 0.025, -0.05, PAL.soot, 0.35], [-0.02, 0.09, 0.02, PAL.flameOuter, 1.0],
  ];
  for (let i = 0; i < coals.length; i++) {
    const [dx, dy, dz, hex, gw] = coals[i];
    g.box(bx + dx, bedY + dy, bz + dz, 0.068, 0.048, 0.062, hex, i * 0.9, gw);
  }
  const flames: [number, number, number, number, number, number, string][] = [
    [0.0, 0.0, 0.03, -0.02, 0.34, 0.085, PAL.flameCore],
    [0.08, 0.05, 0.05, 0.03, 0.25, 0.058, PAL.flameOuter],
    [-0.07, 0.06, -0.04, 0.04, 0.23, 0.055, PAL.emberBright],
    [-0.06, -0.07, -0.03, -0.05, 0.24, 0.056, PAL.flameOuter],
    [0.06, -0.07, 0.04, -0.03, 0.2, 0.048, PAL.emberBright],
  ];
  for (const [ox, oz, tx, tz, h, r, hex] of flames) {
    addLathe(
      g, bx + ox, bedY + 0.06, bz + oz,
      [
        { y: 0, rx: r * 0.72, rz: r * 0.72 },
        { y: h * 0.32, rx: r, rz: r * 0.92, ox: tx * 0.4, oz: tz * 0.4 },
        { y: h * 0.68, rx: r * 0.52, rz: r * 0.48, ox: tx * 0.85, oz: tz * 0.85 },
        { y: h, rx: 0, rz: 0, ox: tx, oz: tz },
      ],
      7, hex, { glow: 1.0, capBottom: false, capTop: false }
    );
  }
}

function buildStatueAndBrazierGeometry(variant = 0): BufferGeometry {
  const g = new TgGeoBuilder();
  const safeVar = Number.isFinite(variant) ? Math.abs(Math.round(variant)) : 0;
  const [px, pz] = [-0.06, -0.28];
  const pedTopY = buildHonoraryPedestal(g, px, pz);
  buildBronzeStatue(g, px, pedTopY, pz, safeVar % 2 === 1);
  buildTripodBrazier(g, 0.18, 0.78);
  return g.build();
}

export const PROP_SHARD_U08: UrbanPropBlueprint[] = [
  {
    meta: {
      id: "prop:rome:u08-statue-bronze-brazier",
      title: "Roman Gilt-Bronze Honorary Statue & Tripod Brazier",
      latinName: "Statua Inaurata Honoraria et Tripus Foculus",
      category: "prop",
      culture: "roman",
      eraSpan: [-493, 476],
      dimensionsM: [2.4, 2.4, 4.2],
      materials: [
        "Tivoli Travertine",
        "Luni Carrara Marble",
        "Gilt & Patinated Corinthian Bronze",
        "Glowing Charcoal Embers",
        "Bryophyte Moss",
      ],
      tinyGladeDetails: [
        "Vitruvian stepped travertine crepidoma & Carrara marble cyma-molded pedestal with dentil cornice",
        "Front bronze-inlaid dedicatory tabula with laurel festoon, rear corona civica wreath, and flank patera / urceus ritual reliefs",
        "Contrapposto gilt-bronze lorica musculata & paludamentum figure (plus senatorial togatus variant) and laurel crown",
        "Companion 3-legged lion-paw bronze tripod cresset brazier with glowing coal bed and curling flames (`glow = 1.0`)",
        "Plump 3D bryophyte moss cushions and citizen votive terracotta oil lamp (`lucerna`) on the lower step",
      ],
      historicalSources: [
        "Pliny the Elder, Naturalis Historia 34.15-34 (bronze and gilded honorary statues in the Forum Romanum)",
        "Lanciani, Forma Urbis Romae (FUR), Tav. 22 & 29 (honorary statue bases along the Via Sacra and Forum Romanum)",
        "Platner & Ashby, A Topographical Dictionary of Ancient Rome (1929), s.v. Statuae & Forum Romanum",
        "Steinby (ed.), LTUR Vol. IV, s.v. Statuae (inscribed travertine-and-marble honorific bases with patera/urceus reliefs)",
        "Claridge, Rome: An Oxford Archaeological Guide (2010), pp. 84-99, 177-184 (Forum Romanum & Forum of Augustus summi viri)",
        "Vitruvius, De Architectura 3.5 (spira, torus, cyma, and corona pedestal molding proportions)",
        "Pernice, Die hellenistische Kunst in Pompeji IV (1925) & MANN Bronze Tripods (Roman lion-paw tripod braziers)",
      ],
      districtTag: "Forum Romanum & Imperial Fora",
      audit: {
        passed: true,
        auditedBy: "critic-c15",
        vertexCount: 14409,
        triangleCount: 4803,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Eliminated coplanar z-fighting between pedestal crepidoma and brazier step apron, added canonical flank urceus pitcher paired with patera plus rear corona civica wreath, guarded finite variant input, and verified outward CCW winding on all lathes, tori, and sweep tubes.",
      },
    },
    propKindId: "statue-bronze",
    slot: "forum",
    floatOnWater: false,
    castShadow: true,
    viewDistanceM: 600,
    buildGeometry: buildStatueAndBrazierGeometry,
  },
];
