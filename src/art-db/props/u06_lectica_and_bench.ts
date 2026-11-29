// Tiny Glade Central Art Database — Urban Prop Shard `u06`
// Senatorial Curtained Lectica Litter (`Lectica Hexaphoros`) & Carved Travertine Exedra Bench (`Schola / Hemicyclium`)
// Grounded on Capitoline Museums Esquiline litter (Inv. MC 1126), Forum Romanum / Imperial Fora semicircular exedrae
// (Schola Xantha, Forum of Augustus `a3-forum-augustus`, Forum of Trajan `a3-forum-trajan`), and Pompeii Via dei Sepolcri
// lion-paw marble scholae, plus Vitruvius (De Arch. 5.11.2), Suetonius (Iul. 43.1), Cicero (Verr. 2.5.27), Martial, and Juvenal.

import type { BufferGeometry } from "three";
import { TG_ROMAN_PALETTE } from "../kit/tgCityKit";
import { TgGeoBuilder } from "../kit/tgGeometryKit";
import type { UrbanPropBlueprint } from "../types";

type Pt3 = [number, number, number];

interface LecticaBenchPalette {
  canopyMain: string;
  canopyDeep: string;
  canopyHighlight: string;
  curtainInner: string;
  trimGold: string;
  tasselGold: string;
  cushionHex: string;
  bolsterHex: string;
  travertine: string;
  travertineWarm: string;
  travertineShadow: string;
  marble: string;
  marbleWarm: string;
  walnut: string;
  ashPole: string;
  leatherGrip: string;
  giltBronze: string;
  agedBronze: string;
  lanternGlow: string;
}

const BASE_PALETTE: LecticaBenchPalette = {
  canopyMain: "#8d2638", // Tyrian crimson (purpura Tyria)
  canopyDeep: "#6c1b2a",
  canopyHighlight: "#a6384b",
  curtainInner: "#7a2030",
  trimGold: "#d9a947",
  tasselGold: "#e4bc62",
  cushionHex: "#a83834",
  bolsterHex: "#d7a34b",
  travertine: TG_ROMAN_PALETTE.travertine,
  travertineWarm: TG_ROMAN_PALETTE.travertineWarm,
  travertineShadow: "#cfc1a4",
  marble: TG_ROMAN_PALETTE.carraraMarble,
  marbleWarm: "#ece4d6",
  walnut: "#5c3b26",
  ashPole: "#8b6643",
  leatherGrip: "#492d1d",
  giltBronze: TG_ROMAN_PALETTE.giltBronze,
  agedBronze: TG_ROMAN_PALETTE.agedBronze,
  lanternGlow: "#ffca6e",
};

const PALETTE_VARIANTS: readonly LecticaBenchPalette[] = [
  BASE_PALETTE,
  { ...BASE_PALETTE, canopyMain: "#9b3430", canopyDeep: "#792522", canopyHighlight: "#b44741", curtainInner: "#e6d8be", bolsterHex: "#dfc082", travertine: "#e5d7bd", travertineWarm: "#d9c6a4", travertineShadow: "#c6b493" },
  { ...BASE_PALETTE, canopyMain: "#6d2944", canopyDeep: "#521c33", canopyHighlight: "#863958", curtainInner: "#d9c8ae", cushionHex: "#8d3145", bolsterHex: "#d6ab56" },
];

/** Outward-CCW tapered vertical cylinder / frustum / cone (FrontSide-solid normals). */
function addFrustum(g: TgGeoBuilder, cx: number, baseY: number, cz: number, rBot: number, rTop: number, h: number, hex: string, segs = 10, glow = 0.0): void {
  const n = Math.max(4, Math.round(segs));
  const safeH = Math.max(0.002, h);
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = ((i + 1) / n) * Math.PI * 2;
    const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
    const b0: Pt3 = [cx + c0 * rBot, baseY, cz - s0 * rBot];
    const b1: Pt3 = [cx + c1 * rBot, baseY, cz - s1 * rBot];
    const t0: Pt3 = [cx + c0 * rTop, baseY + safeH, cz - s0 * rTop];
    const t1: Pt3 = [cx + c1 * rTop, baseY + safeH, cz - s1 * rTop];
    const sh = 0.93 + 0.09 * Math.cos(a0 - 0.55);
    if (rBot > 0.001 && rTop > 0.001) g.quad(b0, b1, t1, t0, hex, sh, glow);
    else if (rBot > 0.001) g.tri(b0[0], b0[1], b0[2], b1[0], b1[1], b1[2], cx, baseY + safeH, cz, hex, sh, glow);
    else if (rTop > 0.001) g.tri(cx, baseY, cz, t1[0], t1[1], t1[2], t0[0], t0[1], t0[2], hex, sh, glow);
    if (rTop > 0.001) g.tri(cx, baseY + safeH, cz, t0[0], t0[1], t0[2], t1[0], t1[1], t1[2], hex, 1.06, glow);
    if (rBot > 0.001) g.tri(cx, baseY, cz, b1[0], b1[1], b1[2], b0[0], b0[1], b0[2], hex, 0.78, glow);
  }
}

/** Outward-CCW faceted spheroid / tufted cushion / 3D bryophyte moss dome (zero degenerate pole triangles). */
function addSpheroid(
  g: TgGeoBuilder,
  cx: number,
  cy: number,
  cz: number,
  rx: number,
  ry: number,
  rz: number,
  hex: string,
  rings = 5,
  segs = 8,
  wobbleAmp = 0.0,
  seed = 1.0,
  flatBottom = false
): void {
  const nR = Math.max(3, Math.round(rings));
  const nS = Math.max(5, Math.round(segs));
  const pt = (rIdx: number, sIdx: number): Pt3 => {
    const phi = (rIdx / nR) * Math.PI;
    const theta = (sIdx / nS) * Math.PI * 2;
    const sinP = Math.sin(phi);
    const nx = sinP * Math.cos(theta), ny = Math.cos(phi), nz = -sinP * Math.sin(theta);
    const w = wobbleAmp > 0 ? 1.0 + wobbleAmp * Math.sin(theta * 3.0 + seed) * Math.sin(phi * 2.0 + seed * 0.7) : 1.0;
    const py = cy + ny * ry * w * (flatBottom && ny < 0 ? 0.25 : 1.0);
    return [cx + nx * rx * w, flatBottom ? Math.max(0.0, py) : py, cz + nz * rz * w];
  };
  for (let r = 0; r < nR; r++) {
    const sh = 0.86 + 0.20 * Math.cos(((r + 0.5) / nR) * Math.PI * 0.85);
    for (let s = 0; s < nS; s++) {
      const sNext = (s + 1) % nS;
      const a = pt(r, s), b = pt(r + 1, s), c = pt(r + 1, sNext), d = pt(r, sNext);
      if (r < nR - 1) g.tri(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], hex, sh);
      if (r > 0) g.tri(a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2], hex, sh * 1.02);
    }
  }
}

/** Outward-CCW curved semicircular stone arc (`a` in `[a0, a1]` CCW in XZ, opening toward `+Z`). */
function addArcRing(
  g: TgGeoBuilder,
  cx: number,
  cz: number,
  y0: number,
  y1: number,
  rIn: number,
  rOut: number,
  a0: number,
  a1: number,
  segs: number,
  paletteHexes: readonly string[]
): void {
  const n = Math.max(2, Math.round(segs));
  const palLen = Math.max(1, paletteHexes.length);
  for (let i = 0; i < n; i++) {
    const t0 = a0 + ((a1 - a0) * i) / n;
    const t1 = a0 + ((a1 - a0) * (i + 1)) / n;
    const c0 = Math.cos(t0), s0 = Math.sin(t0), c1 = Math.cos(t1), s1 = Math.sin(t1);
    const inB0: Pt3 = [cx + c0 * rIn, y0, cz - s0 * rIn], inB1: Pt3 = [cx + c1 * rIn, y0, cz - s1 * rIn];
    const inT0: Pt3 = [cx + c0 * rIn, y1, cz - s0 * rIn], inT1: Pt3 = [cx + c1 * rIn, y1, cz - s1 * rIn];
    const outB0: Pt3 = [cx + c0 * rOut, y0, cz - s0 * rOut], outB1: Pt3 = [cx + c1 * rOut, y0, cz - s1 * rOut];
    const outT0: Pt3 = [cx + c0 * rOut, y1, cz - s0 * rOut], outT1: Pt3 = [cx + c1 * rOut, y1, cz - s1 * rOut];
    const hex = paletteHexes[i % palLen];
    const qv = 0.96 + ((i * 5) % 4) * 0.022;
    g.quad(outB0, outB1, outT1, outT0, hex, 0.94 * qv);
    g.quad(inB1, inB0, inT0, inT1, hex, 1.00 * qv);
    g.quad(outT0, outT1, inT1, inT0, hex, 1.06 * qv);
    g.quad(inB0, inB1, outB1, outB0, hex, 0.78);
    if (i === 0) g.quad(inB0, outB0, outT0, inT0, hex, 0.98 * qv);
    if (i === n - 1) g.quad(outB1, inB1, inT1, outT1, hex, 0.96 * qv);
  }
}

/** Double-sided cloth panel with warm shaded underside so canopy & curtains read cleanly at 360°. */
function addClothQuad(g: TgGeoBuilder, p0: Pt3, p1: Pt3, p2: Pt3, p3: Pt3, frontHex: string, backHex: string, frontShade = 1.0, backShade = 0.82): void {
  g.quad(p0, p1, p2, p3, frontHex, frontShade);
  g.quad(p3, p2, p1, p0, backHex, backShade);
}

/** Sculpted Carrara marble lion-paw bench end support (*trapezophoron*) with 4 claws & volute armrest. */
function buildLionPawSupport(g: TgGeoBuilder, side: -1 | 1, arcCx: number, arcCz: number, endAngle: number, pal: LecticaBenchPalette): void {
  const cx = arcCx + Math.cos(endAngle) * 1.09;
  const cz = arcCz - Math.sin(endAngle) * 1.09;
  const yaw = side * 0.10;
  const cs = Math.cos(yaw), sn = Math.sin(yaw);
  const pt = (lx: number, ly: number, lz: number): Pt3 => [cx + lx * cs - lz * sn, ly, cz + lx * sn + lz * cs];

  // Grounded travertine sub-plinth (`y = 0.00..0.07`) eliminates front cantilever overhang past the arc apron
  g.box(cx, 0.0, cz, 0.56, 0.07, 0.30, pal.travertine, yaw);
  g.box(cx, 0.07, cz, 0.56, 0.07, 0.30, pal.marbleWarm, yaw);
  g.box(cx, 0.14, cz, 0.50, 0.04, 0.25, pal.marble, yaw);

  // Carved feline paw pad projecting forward (`+lz`) with 4 clawed toes & knuckle domes
  for (const tx of [-0.12, -0.04, 0.04, 0.12]) {
    const [px, py, pz] = pt(tx, 0.19, 0.13);
    addSpheroid(g, px, py, pz, 0.036, 0.034, 0.056, pal.marble, 4, 7, 0.0, 1.0, true);
    const [kx, ky, kz] = pt(tx, 0.225, 0.10);
    addSpheroid(g, kx, ky, kz, 0.028, 0.032, 0.040, pal.marbleWarm, 4, 6);
  }

  // Sculpted lion shin, haunch, fluted trapezophoron cheek ribs & sweeping scrolled wing armrest (*fulcrum*)
  const [shinX, shinY, shinZ] = pt(0, 0.18, 0.03);
  const [haunchX, haunchY, haunchZ] = pt(0, 0.30, -0.01);
  g.box(shinX, shinY, shinZ, 0.26, 0.14, 0.20, pal.marble, yaw);
  g.box(haunchX, haunchY, haunchZ, 0.34, 0.18, 0.24, pal.marble, yaw);
  for (const rx of [-0.15, 0.15]) {
    const [fx, fy, fz] = pt(rx, 0.22, 0.0);
    g.box(fx, fy, fz, 0.05, 0.24, 0.18, pal.marbleWarm, yaw);
  }
  const [armX, armY, armZ] = pt(0, 0.48, -0.02);
  const [capX, capY, capZ] = pt(0, 0.76, -0.04);
  g.box(armX, armY, armZ, 0.44, 0.28, 0.19, pal.marble, yaw);
  g.box(capX, capY, capZ, 0.48, 0.07, 0.22, pal.marbleWarm, yaw);
  g.limb(pt(-0.22, 0.74, 0.07), pt(0.22, 0.74, 0.07), 0.068, 0.068, pal.marble, 10);
  for (const sx of [-0.23, 0.23]) {
    const [bx, by, bz] = pt(sx, 0.74, 0.07);
    addSpheroid(g, bx, by, bz, 0.024, 0.044, 0.044, pal.giltBronze, 5, 8);
  }
}

/** Curved Tivoli travertine & Carrara marble Exedra Bench (*Schola / Hemicyclium*) with lion-paw ends & moss. */
function buildExedraBench(g: TgGeoBuilder, pal: LecticaBenchPalette): void {
  const cx = 0.0, cz = 0.02, a0 = 0.08, a1 = Math.PI - 0.08;
  const trav = [pal.travertine, pal.travertineWarm, pal.travertine, pal.travertineShadow];
  const marb = [pal.marble, pal.marbleWarm, pal.marble];

  // Grounded semicircular travertine plinth apron (`y = 0.00..0.07`) & court flagstones
  addArcRing(g, cx, cz, 0.0, 0.07, 0.66, 1.54, a0 - 0.05, a1 + 0.05, 16, trav);
  for (const [px, pz, pw, pd, rot] of [[-0.46, -0.26, 0.68, 0.54, 0.14], [0.24, -0.34, 0.66, 0.52, -0.09], [0.02, 0.06, 0.74, 0.36, 0.02]] as const) {
    g.box(px, 0.0, pz, pw, 0.045, pd, pal.travertineWarm, rot);
  }

  // Molded base cyma, paneled travertine seat dado, overhanging Carrara marble seat slab & shadow scotia
  addArcRing(g, cx, cz, 0.07, 0.15, 0.86, 1.47, a0, a1, 14, trav);
  addArcRing(g, cx, cz, 0.15, 0.46, 0.91, 1.43, a0 + 0.02, a1 - 0.02, 14, trav);
  addArcRing(g, cx, cz, 0.43, 0.46, 0.87, 1.42, a0 + 0.01, a1 - 0.01, 14, [pal.travertineShadow]);
  addArcRing(g, cx, cz, 0.46, 0.54, 0.83, 1.44, a0, a1, 16, marb);

  // Curved backrest parapet wall, exterior pilaster ribs & projecting marble crowning cornice (`y = 0.54..1.13`)
  addArcRing(g, cx, cz, 0.54, 0.62, 1.24, 1.44, a0, a1, 14, marb);
  addArcRing(g, cx, cz, 0.62, 1.04, 1.26, 1.43, a0 + 0.01, a1 - 0.01, 14, trav);
  addArcRing(g, cx, cz, 1.04, 1.13, 1.20, 1.48, a0 - 0.02, a1 + 0.02, 16, marb);
  for (let i = 1; i <= 5; i++) {
    const ang = a0 + ((a1 - a0) * i) / 6;
    g.box(cx + Math.cos(ang) * 1.44, 0.07, cz - Math.sin(ang) * 1.44, 0.13, 0.98, 0.09, pal.marbleWarm, -ang + Math.PI / 2);
  }

  // Recessed civic dedication tablet (*tabula ansata*) with bronze dovetail ears & engraved inscription bars
  g.box(0.0, 0.65, cz - 1.24, 0.68, 0.31, 0.05, pal.marble, 0);
  g.box(0.0, 0.68, cz - 1.215, 0.58, 0.25, 0.03, pal.travertineWarm, 0);
  for (const sx of [-0.36, 0.36]) {
    g.box(sx, 0.74, cz - 1.23, 0.08, 0.13, 0.055, pal.agedBronze, 0);
    addSpheroid(g, sx, 0.805, cz - 1.195, 0.022, 0.022, 0.018, pal.giltBronze, 4, 6);
  }
  for (const ly of [0.85, 0.79, 0.73]) g.box(0.0, ly, cz - 1.198, 0.44, 0.018, 0.014, pal.agedBronze, 0);

  // Twin sculpted Carrara marble lion-paw *trapezophora* end supports
  buildLionPawSupport(g, 1, cx, cz, a0, pal);
  buildLionPawSupport(g, -1, cx, cz, a1, pal);

  // Forum scholar storytelling props resting on the marble seat: bronze-banded *capsa* scroll box & wax diptych
  const capX = cx + Math.cos(0.34 * Math.PI) * 1.03;
  const capZ = cz - Math.sin(0.34 * Math.PI) * 1.03;
  addFrustum(g, capX, 0.54, capZ, 0.105, 0.112, 0.24, pal.walnut, 10);
  addFrustum(g, capX, 0.57, capZ, 0.114, 0.114, 0.024, pal.giltBronze, 10);
  addFrustum(g, capX, 0.72, capZ, 0.116, 0.116, 0.024, pal.giltBronze, 10);
  for (const [dx, dz, tilt] of [[-0.03, 0.02, 0.018], [0.032, -0.02, -0.02]] as const) {
    g.limb([capX + dx, 0.72, capZ + dz], [capX + dx + tilt, 0.88, capZ + dz + 0.015], 0.025, 0.024, TG_ROMAN_PALETTE.limewashCream, 7);
    addSpheroid(g, capX + dx + tilt, 0.895, capZ + dz + 0.015, 0.015, 0.016, 0.015, pal.giltBronze, 4, 6);
  }
  const tabX = cx + Math.cos(0.63 * Math.PI) * 1.02;
  const tabZ = cz - Math.sin(0.63 * Math.PI) * 1.02;
  g.box(tabX, 0.54, tabZ, 0.22, 0.022, 0.16, pal.walnut, 0.35);
  g.box(tabX, 0.562, tabZ, 0.17, 0.008, 0.12, "#59483b", 0.35);
  g.limb([tabX - 0.08, 0.575, tabZ + 0.07], [tabX + 0.09, 0.575, tabZ - 0.05], 0.006, 0.004, pal.giltBronze, 5);

  // Cozy Tiny Glade 3D bryophyte moss cushions seated flush at `y = 0.0` against damp travertine plinth seams
  const moss: readonly [number, number, number, number, number, number][] = [
    [-1.44, 0.018, -0.58, 0.14, 0.075, 1.2], [-1.34, 0.016, -0.76, 0.11, 0.06, 2.4],
    [1.46, 0.018, -0.50, 0.13, 0.07, 3.1], [0.52, 0.018, -1.42, 0.15, 0.08, 4.3],
    [-0.38, 0.016, -1.43, 0.12, 0.065, 5.7], [-1.24, 0.014, 0.08, 0.10, 0.055, 6.2],
    [1.22, 0.014, 0.07, 0.095, 0.052, 7.5],
  ];
  for (let i = 0; i < moss.length; i++) {
    const [mx, my, mz, mr, mh, seed] = moss[i];
    addSpheroid(g, mx, my, mz, mr, mh, mr * 0.92, i % 2 === 0 ? TG_ROMAN_PALETTE.mossCrown : TG_ROMAN_PALETTE.mossVelvet, 5, 8, 0.14, seed, true);
  }
}

/** Senatorial Curtained Lectica Litter (`Lectica Hexaphoros`) grounded in the Forum forecourt (`z = 0.84`). */
function buildSenatorialLectica(g: TgGeoBuilder, pal: LecticaBenchPalette): void {
  const lx = 0.0, lz = 0.84, bedL = 1.90, bedW = 0.84, bedY = 0.30;
  const halfL = bedL / 2, halfW = bedW / 2;

  // 1. Carved travertine mounting step (*scabellum*) & mossy edge beside the open front curtain
  g.box(lx, 0.0, lz + 0.60, 0.58, 0.11, 0.26, pal.travertine, 0);
  g.box(lx, 0.11, lz + 0.60, 0.54, 0.04, 0.22, pal.marble, 0);
  addSpheroid(g, lx - 0.31, 0.012, lz + 0.62, 0.08, 0.048, 0.07, TG_ROMAN_PALETTE.mossVelvet, 4, 7, 0.12, 2.2, true);

  // 2. Four turned walnut & bronze-shod resting feet (*pedes*) cleanly grounded at `y = 0.00`
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const fx = lx + sx * (halfL - 0.14), fz = lz + sz * (halfW - 0.08);
      addFrustum(g, fx, 0.0, fz, 0.062, 0.048, 0.06, pal.agedBronze, 8);
      addFrustum(g, fx, 0.06, fz, 0.046, 0.034, 0.10, pal.walnut, 8);
      addFrustum(g, fx, 0.16, fz, 0.052, 0.038, 0.07, pal.giltBronze, 8);
      addFrustum(g, fx, 0.23, fz, 0.040, 0.052, 0.08, pal.walnut, 8);
    }
  }

  // 3. Molded walnut bed frame (*sponda*) with inlaid Pompeian-crimson panels & gilded bronze bosses
  g.box(lx, bedY, lz, bedL, 0.055, bedW, pal.walnut, 0);
  g.box(lx, bedY + 0.055, lz, bedL - 0.04, 0.095, bedW - 0.03, pal.walnut, 0);
  g.box(lx, bedY + 0.15, lz, bedL + 0.04, 0.032, bedW + 0.04, pal.ashPole, 0);
  for (const sz of [-1, 1]) {
    const pz = lz + sz * (halfW - 0.005);
    g.box(lx, bedY + 0.072, pz, bedL - 0.26, 0.062, 0.022, pal.canopyMain, 0);
    for (const bx of [-0.66, -0.22, 0.22, 0.66]) addSpheroid(g, lx + bx, bedY + 0.103, pz + sz * 0.012, 0.024, 0.024, 0.012, pal.giltBronze, 4, 6);
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) g.box(lx + sx * (halfL - 0.02), bedY + 0.02, lz + sz * (halfW - 0.02), 0.09, 0.15, 0.09, pal.giltBronze, 0);
  }

  // 4. Iconic Roman S-curved *fulcrum* headrest at `-X` with cast gilded-bronze swan-head terminals
  for (const sz of [-1, 1]) {
    const fz = lz + sz * (halfW - 0.06);
    g.limb([lx - halfL + 0.10, bedY + 0.18, fz], [lx - halfL - 0.02, bedY + 0.42, fz], 0.036, 0.032, pal.walnut, 7);
    g.limb([lx - halfL - 0.02, bedY + 0.42, fz], [lx - halfL + 0.04, bedY + 0.56, fz], 0.030, 0.024, pal.giltBronze, 7);
    addSpheroid(g, lx - halfL + 0.055, bedY + 0.57, fz, 0.036, 0.032, 0.028, pal.giltBronze, 5, 7);
  }
  g.box(lx - halfL + 0.04, bedY + 0.18, lz, 0.09, 0.34, bedW - 0.12, pal.walnut, 0);
  g.box(lx - halfL + 0.085, bedY + 0.23, lz, 0.04, 0.24, bedW - 0.22, pal.canopyMain, 0);

  // 5. Plush tufted crimson feather mattress (*culcita*) & rolled saffron-gold silk bolster (*cervical*)
  g.box(lx + 0.04, bedY + 0.18, lz, bedL - 0.18, 0.09, bedW - 0.10, pal.cushionHex, 0);
  for (let i = 0; i < 4; i++) addSpheroid(g, lx - 0.50 + i * 0.38, bedY + 0.285, lz, 0.22, 0.068, halfW - 0.08, pal.cushionHex, 5, 8, 0.04, i + 1, true);
  g.limb([lx - 0.68, bedY + 0.40, lz - halfW + 0.12], [lx - 0.68, bedY + 0.40, lz + halfW - 0.12], 0.115, 0.115, pal.bolsterHex, 10);
  for (const sz of [-1, 1]) addSpheroid(g, lx - 0.68, bedY + 0.40, lz + sz * (halfW - 0.11), 0.105, 0.105, 0.032, pal.trimGold, 5, 8);

  // 6. Long ash carrying poles (*asseres*, 4.08 m span), leather grips, transverse yokes & 4 gilded-bronze finials
  const poleY = bedY + 0.09, poleHalfSpan = 2.04;
  for (const sz of [-1, 1]) {
    const pz = lz + sz * (halfW + 0.05);
    g.limb([lx - poleHalfSpan, poleY, pz], [lx - halfL, poleY, pz], 0.032, 0.038, pal.ashPole, 8);
    g.limb([lx - halfL, poleY, pz], [lx + halfL, poleY, pz], 0.038, 0.038, pal.ashPole, 8);
    g.limb([lx + halfL, poleY, pz], [lx + poleHalfSpan, poleY, pz], 0.038, 0.032, pal.ashPole, 8);
    for (const bx of [-0.74, 0.0, 0.74]) g.box(lx + bx, poleY - 0.045, lz + sz * (halfW + 0.015), 0.08, 0.09, 0.12, pal.agedBronze, 0);
    for (const gx of [-1.76, -1.42, 1.42, 1.76]) {
      g.limb([lx + gx - 0.10, poleY, pz], [lx + gx + 0.10, poleY, pz], 0.038, 0.038, pal.leatherGrip, 8);
      g.limb([lx + gx - 0.12, poleY, pz], [lx + gx - 0.10, poleY, pz], 0.041, 0.041, pal.giltBronze, 8);
      g.limb([lx + gx + 0.10, poleY, pz], [lx + gx + 0.12, poleY, pz], 0.041, 0.041, pal.giltBronze, 8);
    }
    for (const sx of [-1, 1]) {
      const tipX = lx + sx * poleHalfSpan;
      g.limb([tipX - sx * 0.02, poleY, pz], [tipX + sx * 0.04, poleY, pz], 0.042, 0.048, pal.giltBronze, 8);
      addSpheroid(g, tipX + sx * 0.085, poleY + 0.004, pz, 0.056, 0.050, 0.048, pal.giltBronze, 6, 8);
      g.limb([tipX + sx * 0.12, poleY + 0.004, pz], [tipX + sx * 0.18, poleY + 0.006, pz], 0.030, 0.005, pal.tasselGold, 7);
    }
  }
  for (const sx of [-1, 1]) {
    const yx = lx + sx * 1.18;
    g.limb([yx, poleY - 0.01, lz - halfW - 0.06], [yx, poleY - 0.01, lz + halfW + 0.06], 0.024, 0.024, pal.walnut, 6);
    for (const sz of [-1, 1]) addSpheroid(g, yx, poleY - 0.01, lz + sz * (halfW + 0.075), 0.026, 0.026, 0.024, pal.giltBronze, 4, 6);
  }

  // 7. Four turned canopy corner columns (`y = 0.46..1.44`) & perimeter eaves rails
  const postBaseY = bedY + 0.16, eaveY = 1.44, postX = halfL - 0.07, postZ = halfW - 0.05;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const px = lx + sx * postX, pz = lz + sz * postZ;
      addFrustum(g, px, postBaseY, pz, 0.036, 0.028, 0.08, pal.giltBronze, 8);
      addFrustum(g, px, postBaseY + 0.08, pz, 0.024, 0.022, eaveY - postBaseY - 0.16, pal.walnut, 8);
      addFrustum(g, px, 0.94, pz, 0.031, 0.031, 0.035, pal.giltBronze, 8);
      addFrustum(g, px, eaveY - 0.08, pz, 0.024, 0.042, 0.08, pal.giltBronze, 8);
    }
  }
  for (const sz of [-1, 1]) g.box(lx, eaveY - 0.02, lz + sz * postZ, bedL - 0.04, 0.05, 0.045, pal.walnut, 0);
  for (const sx of [-1, 1]) g.box(lx + sx * postX, eaveY - 0.02, lz, 0.045, 0.05, bedW - 0.04, pal.walnut, 0);

  // 8. Arched wooden barrel ribs (*arcus*), ridge finials & softly sagging Tyrian-crimson vaulted canopy (*velum*)
  const archSpanZ = postZ + 0.04, archCrownH = 0.42, nRibs = 5, nArch = 10;
  const archPt = (x: number, u: number, sag: number): Pt3 => {
    const ang = Math.PI * (1 - u);
    return [x, eaveY + 0.02 + Math.sin(ang) * (archCrownH - sag), lz - Math.cos(ang) * archSpanZ];
  };
  for (let r = 0; r < nRibs; r++) {
    const rx = lx - postX + ((2 * postX) * r) / Math.max(1, nRibs - 1);
    const ribHex = r === 0 || r === nRibs - 1 ? pal.giltBronze : pal.walnut;
    for (let k = 0; k < nArch; k++) g.limb(archPt(rx, k / nArch, 0.01), archPt(rx, (k + 1) / nArch, 0.01), 0.016, 0.016, ribHex, 6);
  }
  const ridgeY = eaveY + archCrownH + 0.025;
  g.limb([lx - postX - 0.08, ridgeY, lz], [lx + postX + 0.08, ridgeY, lz], 0.020, 0.020, pal.giltBronze, 8);
  for (const sx of [-1, 1]) {
    const fx = lx + sx * (postX + 0.08);
    addFrustum(g, fx, ridgeY - 0.01, lz, 0.032, 0.016, 0.06, pal.giltBronze, 8);
    addSpheroid(g, fx, ridgeY + 0.065, lz, 0.034, 0.048, 0.034, pal.tasselGold, 5, 8);
  }

  // Vaulted Tyrian-crimson cloth (outward-upward winding `(+X) x (-Z) = +Y` with gentle inter-rib sag!)
  const nLenSegs = 8, canopyHalfX = postX + 0.05;
  for (let i = 0; i < nLenSegs; i++) {
    const x0 = lx - canopyHalfX + ((2 * canopyHalfX) * i) / nLenSegs;
    const x1 = lx - canopyHalfX + ((2 * canopyHalfX) * (i + 1)) / nLenSegs;
    const sag0 = 0.022 * Math.abs(Math.sin(((i / nLenSegs) * (nRibs - 1)) * Math.PI));
    const sag1 = 0.022 * Math.abs(Math.sin((((i + 1) / nLenSegs) * (nRibs - 1)) * Math.PI));
    const stripeHex = i % 2 === 0 ? pal.canopyMain : pal.canopyHighlight;
    for (let k = 0; k < nArch; k++) {
      const u0 = k / nArch, u1 = (k + 1) / nArch;
      const crownShade = 0.90 + 0.14 * Math.sin(((u0 + u1) * 0.5) * Math.PI);
      addClothQuad(g, archPt(x0, u0, sag0), archPt(x1, u0, sag1), archPt(x1, u1, sag1), archPt(x0, u1, sag0), stripeHex, pal.curtainInner, crownShade, 0.80);
    }
  }

  // 9. Scalloped saffron-gold embroidered valance (*fimbriae*), golden bullion tassels & end-gable lunettes
  const valDrop = 0.16, nScallopsX = 8;
  for (const sz of [-1, 1]) {
    const vz = lz + sz * (archSpanZ + 0.01);
    for (let i = 0; i < nScallopsX; i++) {
      const sx0 = lx - canopyHalfX + ((2 * canopyHalfX) * i) / nScallopsX;
      const sx1 = lx - canopyHalfX + ((2 * canopyHalfX) * (i + 1)) / nScallopsX;
      const sxM = (sx0 + sx1) * 0.5;
      const pTop0: Pt3 = [sx0, eaveY + 0.02, vz], pTop1: Pt3 = [sx1, eaveY + 0.02, vz];
      const pBot0: Pt3 = [sx0, eaveY - valDrop * 0.72, vz + sz * 0.012], pBot1: Pt3 = [sx1, eaveY - valDrop * 0.72, vz + sz * 0.012];
      const pTip: Pt3 = [sxM, eaveY - valDrop, vz + sz * 0.018];
      if (sz > 0) {
        addClothQuad(g, pBot0, pBot1, pTop1, pTop0, pal.canopyDeep, pal.curtainInner, 0.98, 0.80);
        g.tri(pBot0[0], pBot0[1], pBot0[2], pTip[0], pTip[1], pTip[2], pBot1[0], pBot1[1], pBot1[2], pal.trimGold, 1.05);
        g.tri(pBot1[0], pBot1[1], pBot1[2], pTip[0], pTip[1], pTip[2], pBot0[0], pBot0[1], pBot0[2], pal.trimGold, 0.85);
      } else {
        addClothQuad(g, pTop0, pTop1, pBot1, pBot0, pal.canopyDeep, pal.curtainInner, 0.94, 0.80);
        g.tri(pBot1[0], pBot1[1], pBot1[2], pTip[0], pTip[1], pTip[2], pBot0[0], pBot0[1], pBot0[2], pal.trimGold, 1.02);
        g.tri(pBot0[0], pBot0[1], pBot0[2], pTip[0], pTip[1], pTip[2], pBot1[0], pBot1[1], pBot1[2], pal.trimGold, 0.84);
      }
      addFrustum(g, sxM, eaveY - valDrop - 0.045, vz + sz * 0.018, 0.016, 0.008, 0.048, pal.tasselGold, 6);
    }
  }
  for (const sx of [-1, 1]) {
    const ex = lx + sx * canopyHalfX;
    for (let k = 0; k < nArch; k++) {
      const pA = archPt(ex, k / nArch, 0.0), pB = archPt(ex, (k + 1) / nArch, 0.0);
      const bA: Pt3 = [ex, eaveY - 0.04, pA[2]], bB: Pt3 = [ex, eaveY - 0.04, pB[2]];
      if (sx > 0) addClothQuad(g, bA, bB, pB, pA, pal.canopyDeep, pal.curtainInner, 0.96, 0.80);
      else addClothQuad(g, pA, pB, bB, bA, pal.canopyDeep, pal.curtainInner, 0.95, 0.80);
    }
    g.box(ex, eaveY - 0.08, lz, 0.024, 0.05, bedW + 0.06, pal.trimGold, 0);
  }

  // 10. Pleated Tyrian-crimson side curtains (*vela*): full rear/head drapes & tied-back front hourglass curtains
  const curtTop = eaveY - 0.05, curtBot = bedY + 0.18, nPleatsRear = 9, nPleatsHead = 5;
  for (let i = 0; i < nPleatsRear; i++) {
    const x0 = lx - postX + 0.03 + ((2 * postX - 0.06) * i) / nPleatsRear;
    const x1 = lx - postX + 0.03 + ((2 * postX - 0.06) * (i + 1)) / nPleatsRear;
    const zW0 = lz - postZ - 0.01 - 0.028 * Math.sin(i * 1.9);
    const zW1 = lz - postZ - 0.01 - 0.028 * Math.sin((i + 1) * 1.9);
    addClothQuad(g, [x0, curtTop, zW0], [x1, curtTop, zW1], [x1, curtBot, zW1 - 0.015], [x0, curtBot, zW0 - 0.015], i % 2 === 0 ? pal.canopyMain : pal.canopyDeep, pal.curtainInner, 0.95, 0.82);
  }
  for (let i = 0; i < nPleatsHead; i++) {
    const z0 = lz - postZ + 0.04 + ((2 * postZ - 0.08) * i) / nPleatsHead;
    const z1 = lz - postZ + 0.04 + ((2 * postZ - 0.08) * (i + 1)) / nPleatsHead;
    const xW0 = lx - postX - 0.01 - 0.02 * Math.sin(i * 2.1);
    const xW1 = lx - postX - 0.01 - 0.02 * Math.sin((i + 1) * 2.1);
    addClothQuad(g, [xW0, bedY + 0.42, z0], [xW1, bedY + 0.42, z1], [xW1, curtTop, z1], [xW0, curtTop, z0], i % 2 === 0 ? pal.canopyMain : pal.canopyDeep, pal.curtainInner, 0.94, 0.80);
  }
  const tieY = 0.94;
  const tiers: readonly [number, number, number][] = [[curtTop, 0.56, 0.01], [1.22, 0.40, 0.028], [tieY, 0.14, 0.016], [0.72, 0.24, 0.030], [curtBot, 0.30, 0.022]];
  for (const sx of [-1, 1]) {
    const outerX = lx + sx * (postX - 0.01), fz = lz + postZ + 0.01;
    for (let t = 0; t < tiers.length - 1; t++) {
      const [yA, wA, zOffA] = tiers[t], [yB, wB, zOffB] = tiers[t + 1];
      const inXA = outerX - sx * wA, inXB = outerX - sx * wB;
      const p0: Pt3 = sx < 0 ? [outerX, yB, fz + zOffB] : [inXB, yB, fz + zOffB + 0.015];
      const p1: Pt3 = sx < 0 ? [inXB, yB, fz + zOffB + 0.015] : [outerX, yB, fz + zOffB];
      const p2: Pt3 = sx < 0 ? [inXA, yA, fz + zOffA + 0.015] : [outerX, yA, fz + zOffA];
      const p3: Pt3 = sx < 0 ? [outerX, yA, fz + zOffA] : [inXA, yA, fz + zOffA + 0.015];
      addClothQuad(g, p0, p1, p2, p3, t % 2 === 0 ? pal.canopyHighlight : pal.canopyMain, pal.curtainInner, 1.02, 0.84);
    }
    g.box(outerX - sx * 0.08, tieY - 0.022, fz + 0.015, 0.17, 0.044, 0.068, pal.trimGold, 0);
    addFrustum(g, outerX - sx * 0.16, tieY - 0.095, fz + 0.03, 0.020, 0.010, 0.075, pal.tasselGold, 6);
  }

  // 11. Hanging gilded-bronze traveling oil lantern (*lucerna pensilis*) with Dusk glow (`aGlow = 1.0`)
  const lanX = lx + postX + 0.12, lanZ = lz + postZ + 0.06;
  g.limb([lx + postX, eaveY - 0.03, lz + postZ], [lanX, eaveY + 0.03, lanZ], 0.012, 0.010, pal.agedBronze, 6);
  g.limb([lanX, eaveY + 0.03, lanZ], [lanX, eaveY - 0.08, lanZ], 0.008, 0.008, pal.giltBronze, 5);
  addFrustum(g, lanX, eaveY - 0.14, lanZ, 0.068, 0.014, 0.065, pal.giltBronze, 8);
  addFrustum(g, lanX, eaveY - 0.27, lanZ, 0.048, 0.052, 0.13, pal.lanternGlow, 8, 1.0);
  addFrustum(g, lanX, eaveY - 0.30, lanZ, 0.056, 0.064, 0.032, pal.agedBronze, 8);
  addFrustum(g, lanX, eaveY - 0.34, lanZ, 0.008, 0.026, 0.04, pal.giltBronze, 6);
  for (let s = 0; s < 4; s++) {
    const a = (s / 4) * Math.PI * 2 + Math.PI / 4;
    const sx = lanX + Math.cos(a) * 0.056, sz = lanZ - Math.sin(a) * 0.056;
    g.limb([sx, eaveY - 0.27, sz], [sx, eaveY - 0.14, sz], 0.006, 0.006, pal.agedBronze, 4);
  }
}

function buildLecticaAndBenchGeometry(variant = 0): BufferGeometry {
  const safeVar = Number.isFinite(variant) ? Math.abs(Math.floor(variant)) : 0;
  const pal = PALETTE_VARIANTS[safeVar % Math.max(1, PALETTE_VARIANTS.length)];
  const g = new TgGeoBuilder();
  buildExedraBench(g, pal);
  buildSenatorialLectica(g, pal);
  return g.build();
}

export const PROP_SHARD_U06: UrbanPropBlueprint[] = [
  {
    meta: {
      id: "prop:rome:u06-lectica-and-bench",
      title: "Senatorial Curtained Lectica Litter & Carved Travertine Exedra Bench",
      latinName: "Lectica Hexaphoros et Schola Hemicyclia",
      category: "prop",
      culture: "roman",
      eraSpan: [-150, 476],
      dimensionsM: [4.6, 3.2, 2.05],
      materials: [
        "Tivoli travertine ashlar",
        "Carrara marble",
        "Tyrian-crimson dyed wool canopy",
        "saffron-gold silk trim",
        "carved walnut & ash timber",
        "gilded & aged bronze",
      ],
      tinyGladeDetails: [
        "4.08 m tapered ash carrying poles with leather bearer grips & gilded-bronze finials",
        "softly sagging pleated Tyrian-crimson vaulted canopy with saffron-gold scalloped valance & tassels",
        "parted hourglass side curtains tied back to reveal tufted crimson mattress, bolster & curved fulcrum headrest",
        "semicircular travertine & Carrara marble exedra bench with sculpted lion-paw trapezophora & volute armrests",
        "recessed marble tabula ansata dedication frieze, scroll capsa, waxed writing diptych, Dusk-glowing bronze oil lantern & 3D bryophyte moss cushions",
      ],
      historicalSources: [
        "Capitoline Museums (Palazzo dei Conservatori, Inv. MC 1126): Esquiline Roman lectica reconstruction",
        "Suetonius, Divus Iulius 43.1 & Claudius 25.2 (senatorial lectica privileges)",
        "Cicero, In Verrem 2.5.27; Martial, Epigrams 2.81 & 6.77; Juvenal, Satires 1.64 & 3.239-242",
        "Vitruvius, De Architectura 5.11.2 (public portico exedrae with permanent stone seating)",
        "Platner-Ashby (1929), s.v. Schola Xantha & Forum Augusti; LTUR IV; Lanciani FUR sheets 22 & 29; Claridge, Rome",
        "Pompeii Via dei Sepolcri & Triangular Forum semicircular marble scholae with winged lion-paw supports",
      ],
      districtTag: "Forum Romanum & Imperial Fora",
      audit: {
        passed: true,
        auditedBy: "critic-c15",
        vertexCount: 25242,
        triangleCount: 8414,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Fixed inverted exterior/interior cloth swatch winding on vaulted Tyrian canopy and both end-gable lunettes; grounded lion-paw trapezophora with travertine sub-plinths, closed armrest-to-haunch seam, and seated plinth-edge moss cushions flush at y = 0.",
      },
    },
    propKindId: "bench",
    slot: "forum",
    floatOnWater: false,
    castShadow: true,
    viewDistanceM: 480,
    buildGeometry: buildLecticaAndBenchGeometry,
  },
];
