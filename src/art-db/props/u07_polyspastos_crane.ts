// Central Tiny Glade Art Database — Shard u07 (Urban Prop: Quay)
// Roman Vitruvian Polyspastos Timber Treadwheel Crane (`crane-tread`)
// Local frame: +X reaches outward over the Tiber quay edge, -X anchors inland to travertine bollards,
// ±Z runs along the wharf apron, and Y=0 rests cleanly on the Emporium / Portus Tiberinus paving.

import type { BufferGeometry } from "three";
import { TG_ROMAN_PALETTE } from "../kit/tgCityKit";
import { TgGeoBuilder } from "../kit/tgGeometryKit";
import type { UrbanPropBlueprint } from "../types";

type Vec3 = [number, number, number];

const PAL = {
  oakMain: "#9b734e",
  oakWarm: "#ab825a",
  oakLight: "#be986e",
  oakDark: TG_ROMAN_PALETTE.agedOak,
  oakPlanks: ["#b68f66", "#a88058", "#c29c73", "#9c754f"] as const,
  ropeLight: "#e1cfa9",
  ropeMid: "#cdb88d",
  ropeDark: "#b59d72",
  ironForged: "#6c6a70",
  ironBright: "#86848a",
  bronzeSheave: "#bd954c",
  bronzeDark: TG_ROMAN_PALETTE.agedBronze,
  travertine: TG_ROMAN_PALETTE.travertine,
  travertineWarm: TG_ROMAN_PALETTE.travertineWarm,
  travertineBright: "#f1e8d6",
  tufa: TG_ROMAN_PALETTE.anisTufa,
  tufaDark: "#b39d76",
  terracotta: TG_ROMAN_PALETTE.kilnTiles[2],
  terracottaLight: TG_ROMAN_PALETTE.kilnTiles[0],
  rubrica: "#a84635",
  lanternGlow: "#ffbe69",
  mossBright: TG_ROMAN_PALETTE.mossVelvet,
  mossDeep: TG_ROMAN_PALETTE.mossCrown,
  pineSprig: "#4b7438",
  ivy: TG_ROMAN_PALETTE.ivyLeaf,
  pennants: [
    TG_ROMAN_PALETTE.awningMadder,
    TG_ROMAN_PALETTE.awningSaffron,
    TG_ROMAN_PALETTE.awningWoad,
    TG_ROMAN_PALETTE.opusBrick,
  ] as const,
} as const;

function buildBasis(
  a: Vec3,
  b: Vec3,
  upRef: Vec3 = [0, 1, 0]
): { dir: Vec3; u: Vec3; v: Vec3 } | null {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-4) return null;
  const dir: Vec3 = [dx / len, dy / len, dz / len];

  let [rx, ry, rz] = upRef;
  if (Math.abs(dir[0] * rx + dir[1] * ry + dir[2] * rz) > 0.94) {
    rx = Math.abs(dir[0]) < 0.85 ? 1 : 0;
    ry = 0;
    rz = Math.abs(dir[0]) < 0.85 ? 0 : 1;
  }

  // Right-handed orthonormal basis (u, v, dir): u = norm(dir x ref), v = norm(dir x u)
  const ux0 = dir[1] * rz - dir[2] * ry;
  const uy0 = dir[2] * rx - dir[0] * rz;
  const uz0 = dir[0] * ry - dir[1] * rx;
  const uLen = Math.max(1e-6, Math.hypot(ux0, uy0, uz0));
  const u: Vec3 = [ux0 / uLen, uy0 / uLen, uz0 / uLen];

  const vx0 = dir[1] * u[2] - dir[2] * u[1];
  const vy0 = dir[2] * u[0] - dir[0] * u[2];
  const vz0 = dir[0] * u[1] - dir[1] * u[0];
  const vLen = Math.max(1e-6, Math.hypot(vx0, vy0, vz0));
  const v: Vec3 = [vx0 / vLen, vy0 / vLen, vz0 / vLen];
  return { dir, u, v };
}

/** Outward-CCW tapered cylinder between arbitrary 3D endpoints with optional caps. */
function addCappedCyl(
  g: TgGeoBuilder,
  a: Vec3,
  b: Vec3,
  r0: number,
  r1: number,
  hex: string,
  sides = 8,
  capEnds = true,
  glow = 0.0
): void {
  const basis = buildBasis(a, b);
  if (!basis) return;
  const { u, v } = basis;
  const n = Math.max(4, sides);
  const ring = (pt: Vec3, r: number): Vec3[] =>
    Array.from({ length: n }, (_, i) => {
      const ang = (i / n) * Math.PI * 2;
      const cs = Math.cos(ang) * r;
      const sn = Math.sin(ang) * r;
      return [pt[0] + u[0] * cs + v[0] * sn, pt[1] + u[1] * cs + v[1] * sn, pt[2] + u[2] * cs + v[2] * sn];
    });
  const rA = ring(a, r0);
  const rB = ring(b, r1);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const sh = 0.92 + 0.1 * Math.cos((i / n) * Math.PI * 2 - 0.5);
    g.quad(rA[i], rA[j], rB[j], rB[i], hex, sh, glow);
    if (capEnds && r1 > 0.002) g.tri(b[0], b[1], b[2], rB[i][0], rB[i][1], rB[i][2], rB[j][0], rB[j][1], rB[j][2], hex, 1.05, glow);
    if (capEnds && r0 > 0.002) g.tri(a[0], a[1], a[2], rA[j][0], rA[j][1], rA[j][2], rA[i][0], rA[i][1], rA[i][2], hex, 0.8, glow);
  }
}

/** Outward-CCW solid rectangular beam (`widthU` along `u = dir x upRef`, `depthV` along `v = dir x u`). */
function addRectBeam(
  g: TgGeoBuilder,
  a: Vec3,
  b: Vec3,
  widthU: number,
  depthV: number,
  hex: string,
  upRef: Vec3 = [0, 1, 0],
  taperEnd = 1.0
): void {
  const basis = buildBasis(a, b, upRef);
  if (!basis) return;
  const { u, v } = basis;
  const corners = (pt: Vec3, hu: number, hv: number): [Vec3, Vec3, Vec3, Vec3] => [
    [pt[0] + u[0] * hu + v[0] * hv, pt[1] + u[1] * hu + v[1] * hv, pt[2] + u[2] * hu + v[2] * hv],
    [pt[0] - u[0] * hu + v[0] * hv, pt[1] - u[1] * hu + v[1] * hv, pt[2] - u[2] * hu + v[2] * hv],
    [pt[0] - u[0] * hu - v[0] * hv, pt[1] - u[1] * hu - v[1] * hv, pt[2] - u[2] * hu - v[2] * hv],
    [pt[0] + u[0] * hu - v[0] * hv, pt[1] + u[1] * hu - v[1] * hv, pt[2] + u[2] * hu - v[2] * hv],
  ];
  const pA = corners(a, widthU * 0.5, depthV * 0.5);
  const pB = corners(b, widthU * 0.5 * taperEnd, depthV * 0.5 * taperEnd);
  const shades = [1.04, 0.94, 0.84, 0.98];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    g.quad(pA[i], pA[j], pB[j], pB[i], hex, shades[i]);
  }
  g.quad(pB[0], pB[1], pB[2], pB[3], hex, 1.04);
  g.quad(pA[3], pA[2], pA[1], pA[0], hex, 0.8);
}

/** Outward-CCW hollow timber felloe rim in the XY plane centered at `(cx, cy, cz)`. */
function addWheelRing(
  g: TgGeoBuilder,
  cx: number,
  cy: number,
  cz: number,
  rIn: number,
  rOut: number,
  halfZ: number,
  segs: number,
  hex: string,
  phase = 0
): void {
  const n = Math.max(8, segs);
  for (let i = 0; i < n; i++) {
    const a0 = phase + (i / n) * Math.PI * 2;
    const a1 = phase + ((i + 1) / n) * Math.PI * 2;
    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);
    const o0p: Vec3 = [cx + c0 * rOut, cy + s0 * rOut, cz + halfZ];
    const o1p: Vec3 = [cx + c1 * rOut, cy + s1 * rOut, cz + halfZ];
    const o0m: Vec3 = [cx + c0 * rOut, cy + s0 * rOut, cz - halfZ];
    const o1m: Vec3 = [cx + c1 * rOut, cy + s1 * rOut, cz - halfZ];
    const i0p: Vec3 = [cx + c0 * rIn, cy + s0 * rIn, cz + halfZ];
    const i1p: Vec3 = [cx + c1 * rIn, cy + s1 * rIn, cz + halfZ];
    const i0m: Vec3 = [cx + c0 * rIn, cy + s0 * rIn, cz - halfZ];
    const i1m: Vec3 = [cx + c1 * rIn, cy + s1 * rIn, cz - halfZ];
    g.quad(i0p, o0p, o1p, i1p, hex, 1.0);
    g.quad(o0m, i0m, i1m, o1m, hex, 0.93);
    g.quad(o0p, o0m, o1m, o1p, hex, 0.94 + 0.08 * Math.sin(a0 + 0.7));
    g.quad(i0m, i0p, i1p, i1m, hex, 0.85);
  }
}

/** Braided hemp guy-rope with subtle catenary sag between `a` and `b`. */
function addCatenaryRope(
  g: TgGeoBuilder,
  a: Vec3,
  b: Vec3,
  radius: number,
  sag: number,
  segs: number,
  hex: string
): void {
  const n = Math.max(2, segs);
  let prev = a;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const next: Vec3 = [
      a[0] + (b[0] - a[0]) * t,
      Math.max(0.04, a[1] + (b[1] - a[1]) * t - 4 * t * (1 - t) * sag),
      a[2] + (b[2] - a[2]) * t,
    ];
    addCappedCyl(g, prev, next, radius, radius, hex, 6, false);
    prev = next;
  }
}

/** Outward-CCW grounded Tiny Glade bryophyte moss cushion or closed evergreen bough tuft (`y >= baseY`). */
function addMossCushion(
  g: TgGeoBuilder,
  cx: number,
  baseY: number,
  cz: number,
  rx: number,
  ry: number,
  rz: number,
  hex: string,
  seed: number,
  capBottom = false
): void {
  const rings = 4;
  const segs = 8;
  const pt = (rIdx: number, sIdx: number): Vec3 => {
    const phi = (rIdx / rings) * (Math.PI * 0.56);
    const theta = (sIdx / segs) * Math.PI * 2;
    const sinP = Math.sin(phi);
    const wob = 1.0 + 0.14 * Math.sin(theta * 3 + seed) * Math.sin(phi * 2 + seed * 0.5);
    return [
      cx + sinP * Math.cos(theta) * rx * wob,
      Math.max(baseY, baseY + Math.max(0, Math.cos(phi) + 0.14) * ry * wob),
      cz - sinP * Math.sin(theta) * rz * wob,
    ];
  };
  for (let r = 0; r < rings; r++) {
    const lift = 0.88 + 0.16 * (1 - r / rings);
    for (let s = 0; s < segs; s++) {
      const sNext = (s + 1) % segs;
      const a = pt(r, s);
      const b = pt(r + 1, s);
      const c = pt(r + 1, sNext);
      const d = pt(r, sNext);
      g.tri(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], hex, lift);
      if (r > 0) g.tri(a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2], hex, lift);
    }
  }
  if (capBottom) {
    for (let s = 0; s < segs; s++) {
      const b0 = pt(rings, s);
      const b1 = pt(rings, (s + 1) % segs);
      g.tri(cx, baseY, cz, b1[0], b1[1], b1[2], b0[0], b0[1], b0[2], hex, 0.78);
    }
  }
}

/** Outward-CCW sculpted Roman Dressel-20 / Campanian terracotta amphora. */
function addOutwardAmphora(
  g: TgGeoBuilder,
  cx: number,
  baseY: number,
  cz: number,
  height: number,
  hex: string
): void {
  const profile: [number, number][] = [
    [0.0, 0.08], [0.14, 0.14], [0.42, 0.25], [0.68, 0.21], [0.79, 0.09], [0.93, 0.085], [1.0, 0.115],
  ];
  for (let i = 0; i < profile.length - 1; i++) {
    const [y0, r0] = profile[i];
    const [y1, r1] = profile[i + 1];
    addCappedCyl(g, [cx, baseY + y0 * height, cz], [cx, baseY + y1 * height, cz], r0 * height, r1 * height, hex, 8, i === 0 || i === profile.length - 2);
  }
  for (const sx of [-1, 1]) {
    addRectBeam(g, [cx + sx * height * 0.14, baseY + height * 0.66, cz], [cx + sx * height * 0.12, baseY + height * 0.91, cz], height * 0.045, height * 0.04, hex);
  }
}

/** Sculpted Roman multi-sheave timber & iron pulley block (*trochlea*). */
function addPulleyBlock(
  g: TgGeoBuilder,
  cx: number,
  cy: number,
  cz: number,
  sheaveCount: number,
  sheaveRadius: number,
  isUpper: boolean
): void {
  const blockH = sheaveCount * (sheaveRadius * 2.05) + 0.14;
  const blockW = sheaveRadius * 2.35;
  const cheekT = 0.065;
  const gapZ = 0.13;
  const halfZ = gapZ * 0.5 + cheekT * 0.5;

  for (const sz of [-1, 1]) {
    g.box(cx, cy - blockH * 0.5, cz + sz * halfZ, blockW, blockH, cheekT, PAL.oakWarm);
    g.box(cx, cy - blockH * 0.44, cz + sz * (halfZ + cheekT * 0.52), 0.075, blockH * 0.88, 0.025, PAL.ironForged);
  }
  g.box(cx, cy + blockH * 0.5, cz, blockW * 0.72, 0.055, gapZ + cheekT * 2.2, PAL.ironForged);
  g.box(cx, cy - blockH * 0.5 - 0.055, cz, blockW * 0.72, 0.055, gapZ + cheekT * 2.2, PAL.ironForged);

  const stepY = blockH / Math.max(1, sheaveCount + 0.5);
  for (let i = 0; i < sheaveCount; i++) {
    const sy = cy + (i - (sheaveCount - 1) * 0.5) * stepY;
    addCappedCyl(g, [cx, sy, cz - gapZ * 0.46], [cx, sy, cz + gapZ * 0.46], sheaveRadius, sheaveRadius, PAL.bronzeSheave, 10, true);
    addCappedCyl(g, [cx, sy, cz - halfZ - cheekT * 0.8], [cx, sy, cz + halfZ + cheekT * 0.8], 0.032, 0.032, PAL.ironBright, 6, true);
  }

  if (isUpper) {
    addCappedCyl(g, [cx, cy + blockH * 0.54, cz], [cx, cy + blockH * 0.54 + 0.28, cz], 0.046, 0.046, PAL.ironForged, 8, true);
  } else {
    addCappedCyl(g, [cx, cy - blockH * 0.55 - 0.22, cz], [cx, cy - blockH * 0.55, cz], 0.048, 0.042, PAL.ironForged, 8, true);
    g.box(cx, cy - blockH * 0.55 - 0.27, cz, 0.14, 0.08, 0.14, PAL.ironBright);
  }
}

/**
 * Builds the procedural Tiny Glade 3D gouache geometry of the Roman Vitruvian *Polyspastos*
 * timber treadwheel crane (`crane-tread`).
 * Bounded strictly within `x ∈ [-3.8, +3.8]`, `z ∈ [-2.6, +2.6]`, `y ∈ [0.0, 8.8]`.
 */
function buildPolyspastosCraneGeometry(variant = 0): BufferGeometry {
  const g = new TgGeoBuilder();
  const v = (Number.isFinite(variant) ? Math.abs(Math.floor(variant)) : 0) % 4;
  const loadLift = [0.0, 0.42, -0.32, 0.22][v];
  const wheelPhase = v * 0.44;
  const loadYaw = (v - 1.5) * 0.045;
  const pennantHex = PAL.pennants[v];

  // --- 1. Travertine Sleeper Stones, Inland Mooring Bollards & Heavy Oak Sill Sled ---
  for (const sx of [-2.05, -0.25, 1.22]) {
    for (const sz of [-1.48, 1.48]) {
      g.box(sx, 0.0, sz, 0.64, 0.14, 0.54, PAL.travertineWarm);
      g.box(sx, 0.14, sz, 0.54, 0.04, 0.44, PAL.travertine);
    }
  }

  const bollardAnchors: Vec3[] = [
    [-3.15, 0.52, -1.65],
    [-3.15, 0.52, 1.65],
  ];
  for (let bi = 0; bi < bollardAnchors.length; bi++) {
    const [bx, , bz] = bollardAnchors[bi];
    g.box(bx, 0.0, bz, 0.72, 0.16, 0.72, PAL.tufaDark);
    addCappedCyl(g, [bx, 0.16, bz], [bx, 0.68, bz], 0.24, 0.2, PAL.travertine, 10, true);
    addCappedCyl(g, [bx, 0.68, bz], [bx, 0.78, bz], 0.23, 0.17, PAL.travertineBright, 10, true);
    for (let w = 0; w < 3; w++) {
      addCappedCyl(g, [bx, 0.42 + w * 0.065, bz], [bx, 0.48 + w * 0.065, bz], 0.245, 0.245, w % 2 === 0 ? PAL.ropeLight : PAL.ropeMid, 10, false);
    }
    addCappedCyl(g, [bx, 0.34, bz], [bx, 0.4, bz], 0.235, 0.235, PAL.ironForged, 10, false);
    addMossCushion(g, bx - 0.24, 0.0, bz + (bi === 0 ? -0.22 : 0.22), 0.26, 0.15, 0.24, PAL.mossBright, 1.7 + bi * 2.1);
    addMossCushion(g, bx + 0.26, 0.0, bz + (bi === 0 ? 0.18 : -0.18), 0.2, 0.11, 0.22, PAL.mossDeep, 4.3 + bi);
  }

  // Twin longitudinal oak sled sills & notched transverse cross-beams (*solea & transtra*)
  for (const sz of [-1.48, 1.48]) {
    g.box(-0.38, 0.16, sz, 3.84, 0.26, 0.28, PAL.oakDark);
    addRectBeam(g, [1.52, 0.28, sz], [1.74, 0.36, sz], 0.26, 0.2, PAL.oakMain);
    addRectBeam(g, [-2.28, 0.28, sz], [-2.46, 0.35, sz], 0.26, 0.2, PAL.oakMain);
    for (const ix of [-1.95, -0.25, 1.15]) {
      g.box(ix, 0.15, sz, 0.12, 0.29, 0.31, PAL.ironForged);
    }
  }
  for (const tx of [-1.96, -0.25, 1.12]) {
    g.box(tx, 0.2, 0.0, 0.26, 0.22, 3.44, PAL.oakMain);
    for (const sz of [-1.74, 1.74]) {
      g.box(tx, 0.24, sz, 0.12, 0.13, 0.12, PAL.oakLight);
    }
  }

  // Planked timber operator deck (*tabulatum*), rear step & stone counterbalance crib (*saburra*)
  for (let i = 0; i < 9; i++) {
    g.box(-1.78 + i * 0.315, 0.4, 0.0, 0.285, 0.065, 2.74, PAL.oakPlanks[(i + v) % PAL.oakPlanks.length]);
  }
  g.box(-2.24, 0.0, 0.0, 0.38, 0.22, 1.32, PAL.oakDark);
  g.box(-2.22, 0.22, 0.0, 0.34, 0.05, 1.28, PAL.oakWarm);

  // Stepped stone ballast crib set well behind the treadwheel (`x ∈ [-2.21, -1.43]`)
  const cribX = -1.82;
  g.box(cribX, 0.46, 0.0, 0.78, 0.1, 2.12, PAL.oakDark);
  for (let col = 0; col < 3; col++) {
    const bz = (col - 1) * 0.65;
    const tiers = col === 1 ? 1 : 2; // Lower center course leaves generous treadwheel sweep clearance
    for (let row = 0; row < tiers; row++) {
      const stoneHex = (row + col) % 2 === 0 ? PAL.tufa : PAL.travertineWarm;
      g.box(cribX + (row === 0 ? -0.02 : 0.02), 0.56 + row * 0.28, bz, 0.66, 0.26, 0.58, stoneHex);
    }
  }
  for (const sx of [-0.36, 0.36]) {
    for (const sz of [-1.02, 1.02]) g.box(cribX + sx, 0.46, sz, 0.09, 0.74, 0.09, PAL.oakMain);
  }
  for (const sz of [-1.02, 1.02]) g.box(cribX, 0.84, sz, 0.82, 0.08, 0.08, PAL.oakWarm);

  // --- 2. Inclined A-Frame Oak Shear-Legs (*Tigna*), Braces, Transoms & X-Head Crown ---
  const apexX = 2.85;
  const apexY = 7.72;
  const legBaseX = 1.08;
  const legBaseY = 0.36;
  const legPoint = (side: number, t: number): Vec3 => [
    legBaseX + (apexX - legBaseX) * t,
    legBaseY + (apexY - legBaseY) * t,
    side * (1.48 + (0.16 - 1.48) * t),
  ];

  for (const side of [-1, 1]) {
    const sz = side * 1.48;
    g.box(legBaseX, 0.36, sz, 0.48, 0.22, 0.4, PAL.oakDark);
    g.box(legBaseX, 0.42, sz, 0.52, 0.12, 0.43, PAL.ironForged);
    addRectBeam(g, [legBaseX, legBaseY, sz], [apexX + 0.1, apexY + 0.42, -side * 0.09], 0.26, 0.24, PAL.oakMain, [0, 0, 1], 0.78);
    for (const tCol of [0.22, 0.52, 0.8]) {
      addRectBeam(g, legPoint(side, tCol - 0.015), legPoint(side, tCol + 0.015), 0.29, 0.27, PAL.ironForged, [0, 0, 1], 0.98);
    }
    // Rear diagonal timber brace (*capreolus*) & short front knee-brace into trestle foot
    addRectBeam(g, [-1.62, 0.42, side * 1.44], legPoint(side, 0.43), 0.2, 0.18, PAL.oakWarm, [0, 1, 0], 0.92);
    addRectBeam(g, [0.6, 0.42, side * 1.46], legPoint(side, 0.22), 0.15, 0.15, PAL.oakDark, [0, 1, 0], 0.95);
  }

  const transomTs = [0.29, 0.57, 0.82];
  for (const t of transomTs) {
    const pL = legPoint(-1, t);
    const pR = legPoint(1, t);
    addRectBeam(g, [pL[0], pL[1], pL[2] - 0.2], [pR[0], pR[1], pR[2] + 0.2], 0.19, 0.18, PAL.oakWarm, [1, 0, 0]);
    for (const side of [-1, 1]) {
      const jp = legPoint(side, t);
      g.box(jp[0], jp[1] - 0.11, jp[2], 0.3, 0.22, 0.12, PAL.ironForged);
    }
  }
  for (let b = 0; b < 2; b++) {
    const t0 = transomTs[b];
    const t1 = transomTs[b + 1];
    addRectBeam(g, legPoint(-1, t0), legPoint(1, t1), 0.12, 0.11, PAL.oakLight, [1, 0, 0]);
    addRectBeam(g, legPoint(1, t0), legPoint(-1, t1), 0.12, 0.11, PAL.oakLight, [1, 0, 0]);
  }

  // Apex yoke (*iugum*), iron suspension bolt, hemp crown lashing, Haterii pine sprig & guild pennant
  addRectBeam(g, [apexX, apexY, -0.46], [apexX, apexY, 0.46], 0.22, 0.22, PAL.oakDark, [1, 0, 0]);
  addCappedCyl(g, [apexX, apexY - 0.18, -0.34], [apexX, apexY - 0.18, 0.34], 0.095, 0.095, PAL.ironForged, 8, true);
  for (let c = 0; c < 4; c++) {
    const ly = apexY - 0.12 + c * 0.085;
    addCappedCyl(g, [apexX - 0.02, ly, 0.0], [apexX + 0.02, ly + 0.055, 0.0], 0.28, 0.28, c % 2 === 0 ? PAL.ropeLight : PAL.ropeMid, 10, false);
  }
  addCappedCyl(g, [apexX, apexY + 0.1, 0.0], [apexX, 8.72, 0.0], 0.032, 0.02, PAL.oakWarm, 6, true);
  addMossCushion(g, apexX, apexY + 0.22, 0.0, 0.26, 0.24, 0.24, PAL.pineSprig, 3.1, true);
  addMossCushion(g, apexX - 0.05, apexY + 0.36, 0.04, 0.18, 0.18, 0.17, PAL.ivy, 5.4, true);

  const penY0 = 8.34;
  const penY1 = 8.68;
  const pA0: Vec3 = [apexX - 0.03, penY0, 0.0];
  const pA1: Vec3 = [apexX - 0.03, penY1, 0.0];
  const pM0: Vec3 = [apexX - 0.46, penY0 + 0.03, 0.06];
  const pM1: Vec3 = [apexX - 0.46, penY1 - 0.03, 0.06];
  const pTailU: Vec3 = [apexX - 0.88, penY1 - 0.06, -0.04];
  const pTailM: Vec3 = [apexX - 0.68, (penY0 + penY1) * 0.5, 0.02];
  const pTailL: Vec3 = [apexX - 0.88, penY0 + 0.06, -0.04];
  g.quad(pA0, pM0, pM1, pA1, pennantHex, 1.03);
  g.quad(pA1, pM1, pM0, pA0, pennantHex, 0.94);
  g.tri(pM1[0], pM1[1], pM1[2], pM0[0], pM0[1], pM0[2], pTailM[0], pTailM[1], pTailM[2], pennantHex, 1.02);
  g.tri(pM0[0], pM0[1], pM0[2], pM1[0], pM1[1], pM1[2], pTailM[0], pTailM[1], pTailM[2], pennantHex, 0.92);
  g.tri(pM1[0], pM1[1], pM1[2], pTailM[0], pTailM[1], pTailM[2], pTailU[0], pTailU[1], pTailU[2], pennantHex, 1.05);
  g.tri(pTailM[0], pTailM[1], pTailM[2], pM1[0], pM1[1], pM1[2], pTailU[0], pTailU[1], pTailU[2], pennantHex, 0.93);
  g.tri(pM0[0], pM0[1], pM0[2], pTailL[0], pTailL[1], pTailL[2], pTailM[0], pTailM[1], pTailM[2], pennantHex, 1.01);
  g.tri(pTailL[0], pTailL[1], pTailL[2], pM0[0], pM0[1], pM0[2], pTailM[0], pTailM[1], pTailM[2], pennantHex, 0.91);

  // --- 3. Twin-Spoked Human Treadwheel Drum (*Magna Rota / Tympanum*) & Windlass (*Sucula*) ---
  const wheelX = -0.22;
  const axleY = 2.32;
  const wheelR = 1.56;
  const wheelInnerR = 1.36;
  const wheelHalfZ = 0.62;

  for (const side of [-1, 1]) {
    const tz = side * 1.46;
    addRectBeam(g, [wheelX - 0.82, 0.4, tz], [wheelX, axleY + 0.08, tz], 0.18, 0.18, PAL.oakDark);
    addRectBeam(g, [wheelX + 0.82, 0.4, tz], [wheelX, axleY + 0.08, tz], 0.18, 0.18, PAL.oakDark);
    g.box(wheelX, 1.24, tz, 1.08, 0.16, 0.16, PAL.oakMain);
    g.box(wheelX, axleY - 0.18, tz, 0.42, 0.34, 0.26, PAL.oakWarm);
    g.box(wheelX, axleY + 0.12, tz, 0.46, 0.08, 0.28, PAL.ironForged);
  }

  addCappedCyl(g, [wheelX, axleY, -1.78], [wheelX, axleY, 1.78], 0.155, 0.155, PAL.oakDark, 12, true);
  for (const side of [-1, 1]) {
    addCappedCyl(g, [wheelX, axleY, side * 1.68], [wheelX, axleY, side * 1.88], 0.095, 0.085, PAL.ironBright, 10, true);
    const zStart = side * 0.78;
    const zEnd = side * 1.24;
    addCappedCyl(g, [wheelX, axleY, zStart], [wheelX, axleY, zEnd], 0.22, 0.22, PAL.oakWarm, 12, true);
    for (let t = 0; t < 6; t++) {
      const z0 = zStart + ((zEnd - zStart) * t) / 6;
      const z1 = zStart + ((zEnd - zStart) * (t + 0.88)) / 6;
      addCappedCyl(g, [wheelX, axleY, z0], [wheelX, axleY, z1], 0.265, 0.265, t % 2 === 0 ? PAL.ropeLight : PAL.ropeMid, 12, false);
    }
    addCappedCyl(g, [wheelX, axleY, zStart], [wheelX, axleY, zStart + side * 0.04], 0.34, 0.34, PAL.ironForged, 12, true);
    addCappedCyl(g, [wheelX, axleY, zEnd - side * 0.04], [wheelX, axleY, zEnd], 0.34, 0.34, PAL.ironForged, 12, true);
  }

  // Safety ratchet wheel & trestle-mounted iron pawl on +Z windlass flank
  const ratchetZ = 1.32;
  addCappedCyl(g, [wheelX, axleY, ratchetZ - 0.04], [wheelX, axleY, ratchetZ + 0.04], 0.4, 0.4, PAL.oakMain, 12, true);
  for (let i = 0; i < 12; i++) {
    const ang = wheelPhase + (i / 12) * Math.PI * 2;
    addRectBeam(
      g,
      [wheelX + Math.cos(ang) * 0.36, axleY + Math.sin(ang) * 0.36, ratchetZ],
      [wheelX + Math.cos(ang + 0.12) * 0.48, axleY + Math.sin(ang + 0.12) * 0.48, ratchetZ],
      0.075,
      0.055,
      PAL.ironForged,
      [0, 0, 1]
    );
  }
  // Pawl pivot post bolted squarely onto the +Z front trestle leg (`y = 1.32`) & pivoted pawl finger engaging ratchet teeth
  addRectBeam(g, [wheelX + 0.44, 1.32, 1.46], [wheelX + 0.56, axleY + 0.18, ratchetZ], 0.07, 0.07, PAL.oakDark);
  addRectBeam(g, [wheelX + 0.56, axleY + 0.18, ratchetZ], [wheelX + 0.34, axleY + 0.3, ratchetZ], 0.055, 0.06, PAL.ironBright, [0, 0, 1]);

  // Twin parallel spoked felloe rims, compass-arm hub framing & forged rim splice plates
  for (const side of [-1, 1]) {
    const rz = side * wheelHalfZ;
    addWheelRing(g, wheelX, axleY, rz, wheelInnerR, wheelR, 0.068, 20, PAL.oakWarm, wheelPhase);
    for (let j = 0; j < 4; j++) {
      const ang = wheelPhase + (j / 4) * Math.PI * 2;
      const rMid = (wheelInnerR + wheelR) * 0.5;
      addRectBeam(
        g,
        [wheelX + Math.cos(ang - 0.08) * rMid, axleY + Math.sin(ang - 0.08) * rMid, rz + side * 0.074],
        [wheelX + Math.cos(ang + 0.08) * rMid, axleY + Math.sin(ang + 0.08) * rMid, rz + side * 0.074],
        0.08,
        0.03,
        PAL.ironForged,
        [0, 0, 1]
      );
    }
    for (let s = 0; s < 8; s++) {
      const ang = wheelPhase + (s / 8) * Math.PI * 2;
      addRectBeam(
        g,
        [wheelX + Math.cos(ang) * 0.18, axleY + Math.sin(ang) * 0.18, rz],
        [wheelX + Math.cos(ang) * (wheelInnerR + 0.04), axleY + Math.sin(ang) * (wheelInnerR + 0.04), rz],
        0.092,
        0.078,
        PAL.oakMain,
        [0, 0, 1]
      );
    }
    for (let c = 0; c < 4; c++) {
      const a0 = wheelPhase + (c / 4) * Math.PI * 2 + Math.PI * 0.25;
      const a1 = a0 + Math.PI * 0.5;
      addRectBeam(
        g,
        [wheelX + Math.cos(a0) * 0.7, axleY + Math.sin(a0) * 0.7, rz],
        [wheelX + Math.cos(a1) * 0.7, axleY + Math.sin(a1) * 0.7, rz],
        0.085,
        0.072,
        PAL.oakDark,
        [0, 0, 1]
      );
    }
    addCappedCyl(g, [wheelX, axleY, rz - 0.09], [wheelX, axleY, rz + 0.09], 0.3, 0.3, PAL.oakDark, 10, true);
    addCappedCyl(g, [wheelX, axleY, rz + side * 0.07], [wheelX, axleY, rz + side * 0.11], 0.32, 0.32, PAL.ironForged, 10, false);
  }

  // 24 coopered oak walk-board staves (widthU=0.41 tangential, depthV=0.06 radial) + 16 interior cleats
  const staveR = wheelR - 0.055;
  for (let i = 0; i < 24; i++) {
    const midA = wheelPhase + ((i + 0.5) / 24) * Math.PI * 2;
    const rad: Vec3 = [Math.cos(midA), Math.sin(midA), 0];
    const sx = wheelX + rad[0] * staveR;
    const sy = axleY + rad[1] * staveR;
    addRectBeam(g, [sx, sy, -wheelHalfZ + 0.04], [sx, sy, wheelHalfZ - 0.04], 0.41, 0.06, PAL.oakPlanks[(i + v) % PAL.oakPlanks.length], rad);
  }
  const cleatR = staveR - 0.055;
  for (let i = 0; i < 16; i++) {
    const ang = wheelPhase + (i / 16) * Math.PI * 2;
    const rad: Vec3 = [Math.cos(ang), Math.sin(ang), 0];
    const cx = wheelX + rad[0] * cleatR;
    const cy = axleY + rad[1] * cleatR;
    addRectBeam(g, [cx, cy, -wheelHalfZ + 0.08], [cx, cy, wheelHalfZ - 0.08], 0.065, 0.055, PAL.oakDark, rad);
  }

  // --- 4. Multi-Sheave Pulley Blocks (*Trochlea*), 5-Fall Tackle & Guy Ropes (*Retinacula*) ---
  const upperBlockY = 6.82;
  const lowerBlockY = 4.02 + loadLift;
  addPulleyBlock(g, apexX, upperBlockY, 0.0, 3, 0.165, true);
  addPulleyBlock(g, apexX, lowerBlockY, 0.0, 2, 0.155, false);

  // Twin fairlead rollers on lower transom routing haul hawsers cleanly outside the treadwheel drum
  const fairlead = legPoint(1, 0.29);
  for (const side of [-1, 1]) {
    const fz = side * 0.88;
    addCappedCyl(g, [fairlead[0] - 0.04, fairlead[1] + 0.18, fz - 0.14], [fairlead[0] - 0.04, fairlead[1] + 0.18, fz + 0.14], 0.085, 0.085, PAL.bronzeSheave, 8, true);
    const drumExit: Vec3 = [wheelX + 0.08, axleY + 0.26, side * 1.04];
    const guidePt: Vec3 = [fairlead[0] - 0.04, fairlead[1] + 0.24, fz];
    const headEntry: Vec3 = [apexX - 0.12, upperBlockY + 0.34, side * 0.08];
    addCappedCyl(g, drumExit, guidePt, 0.036, 0.036, PAL.ropeLight, 6, false);
    addCappedCyl(g, guidePt, headEntry, 0.034, 0.034, PAL.ropeLight, 6, false);
  }

  // 5-fall Vitruvian *pentaspastos* vertical tackle ropes between upper & lower pulley blocks
  const fallOffsets: [number, number][] = [[-0.14, -0.05], [-0.07, 0.05], [0.0, -0.05], [0.07, 0.05], [0.14, -0.04]];
  for (let i = 0; i < fallOffsets.length; i++) {
    const [fx, fz] = fallOffsets[i];
    addCappedCyl(g, [apexX + fx, lowerBlockY + 0.34, fz], [apexX + fx, upperBlockY - 0.44, fz], 0.025, 0.025, i % 2 === 0 ? PAL.ropeLight : PAL.ropeMid, 6, false);
  }

  // Primary catenary back-stay guy ropes (*retinacula*) with wooden deadeyes & secondary lateral stays
  for (let bi = 0; bi < bollardAnchors.length; bi++) {
    const side = bi === 0 ? -1 : 1;
    const topAnchor: Vec3 = [apexX - 0.06, apexY + 0.04, side * 0.26];
    const botAnchor = bollardAnchors[bi];
    addCatenaryRope(g, topAnchor, botAnchor, 0.04, 0.18, 7, PAL.ropeMid);
    const deadeye: Vec3 = [
      topAnchor[0] + (botAnchor[0] - topAnchor[0]) * 0.78,
      topAnchor[1] + (botAnchor[1] - topAnchor[1]) * 0.78 - 0.12,
      topAnchor[2] + (botAnchor[2] - topAnchor[2]) * 0.78,
    ];
    addCappedCyl(g, [deadeye[0] - 0.08, deadeye[1] - 0.07, deadeye[2]], [deadeye[0] + 0.08, deadeye[1] + 0.07, deadeye[2]], 0.095, 0.095, PAL.oakDark, 8, true);
    addCatenaryRope(g, legPoint(side, 0.82), [-2.05, 0.42, side * 1.54], 0.028, 0.12, 5, PAL.ropeDark);
  }

  // --- 5. Forged Iron *Ferrei Forfices* Scissor Tongs & Suspended Travertine Ashlar Block ---
  const hookY = lowerBlockY - 0.62;
  const blockH = 0.88;
  const blockL = 1.12;
  const blockW = 0.84;
  const blockBaseY = 1.62 + loadLift;
  const blockTopY = blockBaseY + blockH;
  const gripY = blockBaseY + blockH * 0.55;
  const pivotY = blockTopY + 0.44;
  const cosL = Math.cos(loadYaw);
  const sinL = Math.sin(loadYaw);
  const rotLoad = (lx: number, ly: number, lz: number): Vec3 => [
    apexX + lx * cosL - lz * sinL,
    ly,
    lx * sinL + lz * cosL,
  ];

  // Central pivot pin & articulated scissor-tong arms crossing cleanly through pivot around stone corners
  const pivotPt = rotLoad(0, pivotY, 0);
  addCappedCyl(g, rotLoad(0, pivotY, -0.14), rotLoad(0, pivotY, 0.14), 0.052, 0.052, PAL.ironBright, 8, true);
  for (const sx of [-1, 1]) {
    const topEar = rotLoad(sx * 0.24, pivotY + 0.22, 0.0);
    const shoulder = rotLoad(-sx * (blockL * 0.5 + 0.1), blockTopY + 0.06, 0.0);
    const elbow = rotLoad(-sx * (blockL * 0.5 + 0.09), gripY, 0.0);
    const jawTip = rotLoad(-sx * (blockL * 0.46), gripY, 0.0);
    addRectBeam(g, [apexX, hookY, 0.0], topEar, 0.044, 0.044, PAL.ironForged);
    addRectBeam(g, topEar, pivotPt, 0.056, 0.048, PAL.ironForged);
    addRectBeam(g, pivotPt, shoulder, 0.058, 0.05, PAL.ironForged);
    addRectBeam(g, shoulder, elbow, 0.062, 0.052, PAL.ironBright);
    addRectBeam(g, elbow, jawTip, 0.058, 0.052, PAL.ironBright);
  }

  // Drafted Tivoli travertine ashlar block with bossed quarry faces, *ancones* & red *rubrica* mark
  g.box(apexX, blockBaseY, 0.0, blockL, blockH, blockW, PAL.travertine, loadYaw);
  g.box(apexX, blockBaseY + 0.08, 0.0, blockL + 0.04, blockH - 0.16, blockW - 0.14, PAL.travertineWarm, loadYaw);
  g.box(apexX, blockBaseY + 0.08, 0.0, blockL - 0.14, blockH - 0.16, blockW + 0.04, PAL.travertineBright, loadYaw);
  g.box(apexX, blockTopY, 0.0, blockL - 0.1, 0.04, blockW - 0.1, PAL.travertineBright, loadYaw);
  for (const sz of [-1, 1]) {
    const bp = rotLoad(0.0, blockBaseY + blockH * 0.36, sz * (blockW * 0.5 + 0.03));
    g.box(bp[0], bp[1], bp[2], 0.22, 0.14, 0.06, PAL.travertine, loadYaw);
  }
  const mp = rotLoad(0.28, blockBaseY + blockH * 0.64, blockW * 0.5 + 0.025);
  g.box(mp[0], mp[1], mp[2], 0.24, 0.08, 0.02, PAL.rubrica, loadYaw);

  // --- 6. Cozy Tiny Glade Quayside Storytelling (Dusk Lantern, Skids, Coil, Amphorae, Moss) ---
  const lAttach = legPoint(1, 0.32);
  const lLower = legPoint(1, 0.27);
  const lOut: Vec3 = [lAttach[0] + 0.34, lAttach[1] + 0.12, lAttach[2] + 0.22];
  addRectBeam(g, lAttach, lOut, 0.045, 0.045, PAL.ironForged);
  addRectBeam(g, lLower, lOut, 0.035, 0.035, PAL.ironForged);
  addCappedCyl(g, [lOut[0], lOut[1] - 0.18, lOut[2]], lOut, 0.018, 0.018, PAL.ironBright, 6, false);
  addCappedCyl(g, [lOut[0], lOut[1] - 0.28, lOut[2]], [lOut[0], lOut[1] - 0.16, lOut[2]], 0.14, 0.03, PAL.bronzeDark, 8, true);
  g.box(lOut[0], lOut[1] - 0.5, lOut[2], 0.18, 0.22, 0.18, PAL.lanternGlow, 0.35, 1.0);
  g.box(lOut[0], lOut[1] - 0.54, lOut[2], 0.23, 0.04, 0.23, PAL.ironForged, 0.35);
  for (let ci = 0; ci < 4; ci++) {
    const ca = 0.35 + (ci / 4) * Math.PI * 2 + Math.PI * 0.25;
    const cxL = lOut[0] + Math.cos(ca) * 0.132;
    const czL = lOut[2] + Math.sin(ca) * 0.132;
    addCappedCyl(g, [cxL, lOut[1] - 0.51, czL], [cxL, lOut[1] - 0.27, czL], 0.012, 0.012, PAL.ironForged, 4, false);
  }

  // Already-landed travertine ashlar resting on oak rollers (*phalangae*) beside front shear-leg
  const skidX = 1.92;
  const skidZ = 1.92;
  addCappedCyl(g, [skidX - 0.32, 0.06, skidZ - 0.34], [skidX - 0.32, 0.06, skidZ + 0.34], 0.06, 0.06, PAL.oakDark, 8, true);
  addCappedCyl(g, [skidX + 0.32, 0.06, skidZ - 0.34], [skidX + 0.32, 0.06, skidZ + 0.34], 0.06, 0.06, PAL.oakDark, 8, true);
  g.box(skidX, 0.12, skidZ, 0.86, 0.52, 0.62, PAL.travertineWarm, 0.12);
  g.box(skidX, 0.17, skidZ, 0.9, 0.42, 0.52, PAL.travertine, 0.12);

  // Coiled spare hawser, oak tool-and-wedge chest & pair of Roman terracotta amphorae
  for (let tier = 0; tier < 3; tier++) {
    const rCoil = 0.34 - tier * 0.045;
    addCappedCyl(g, [-2.42, tier * 0.065, -1.78], [-2.42, (tier + 1) * 0.065, -1.78], rCoil, rCoil * 0.96, tier % 2 === 0 ? PAL.ropeLight : PAL.ropeMid, 10, true);
  }
  g.box(-2.45, 0.0, 0.95, 0.52, 0.34, 0.36, PAL.oakMain, -0.18);
  g.box(-2.45, 0.34, 0.95, 0.56, 0.06, 0.4, PAL.oakWarm, -0.18);
  g.box(-2.45, 0.14, 0.95, 0.54, 0.05, 0.38, PAL.ironForged, -0.18);
  addOutwardAmphora(g, -2.52, 0.0, 1.88, 0.82, PAL.terracotta);
  addOutwardAmphora(g, -2.18, 0.0, 2.08, 0.68, PAL.terracottaLight);

  // Damp quay moss & creeping ivy sprigs at the sleeper-stone feet
  addMossCushion(g, 1.46, 0.0, -1.78, 0.28, 0.14, 0.24, PAL.mossBright, 6.2);
  addMossCushion(g, 1.02, 0.0, 1.82, 0.24, 0.12, 0.22, PAL.mossDeep, 8.4);
  addMossCushion(g, -2.12, 0.0, -1.82, 0.22, 0.11, 0.2, PAL.ivy, 10.1);

  return g.build();
}

export const PROP_SHARD_U07: UrbanPropBlueprint[] = [
  {
    meta: {
      id: "prop:rome:u07-polyspastos-crane",
      title: "Roman Vitruvian Polyspastos Treadwheel Crane",
      latinName: "Machina Tractoria Polyspastos cum Magna Rota",
      category: "prop",
      culture: "roman",
      eraSpan: [-200, 476],
      dimensionsM: [7.6, 5.2, 8.8],
      materials: [
        "Seasoned Apennine oak shear-legs & coopered treadwheel staves",
        "Forged iron binding straps, axle gudgeons & ferrei forfices stone tongs",
        "Bronze-bushed hardwood trochlea pulley sheaves",
        "Braided Mediterranean hemp hoisting hawsers & retinacula guy ropes",
        "Tivoli travertine ashlar block, quay mooring bollards & Anio tufa ballast",
        "Kiln-fired terracotta amphorae & bronze quay lantern",
      ],
      tinyGladeDetails: [
        "Inclined X-crowned oak A-frame shear-legs with mortised transoms, X-bracing & wrapped hemp apex lashing",
        "Twin-spoked human treadwheel drum (magna rota) with compass-arm hub framing, 24 coopered planks, interior foot cleats & safety ratchet pawl",
        "Upper 3-sheave & lower 2-sheave pentaspastos pulley blocks threaded with 5-fall hoisting tackle",
        "Catenary back-stay retinacula ropes with wooden deadeyes anchored to moss-footed travertine quay bollards",
        "Forged iron ferrei forfices scissor tongs gripping a drafted Tivoli travertine ashlar block with quarry bosses & rubrica mark",
        "Haterii-style pine bough garland & guild swallowtail pennant at the crown plus a Dusk-lit iron quay lantern",
      ],
      historicalSources: [
        "Vitruvius, De Architectura X.2.1–10 (machina tractoria, trispastos, pentaspastos, polyspastos, tympanum & ferrei forfices)",
        "Relief of the Haterii (Sepulcrum Hateriorum, Via Labicana, late 1st c. CE; Museo Gregoriano Profano, Vatican Museums, inv. 9998)",
        "Lanciani, Forma Urbis Romae (FUR), sheets 34 & 40 (Emporium & Marmorata Tiber quays)",
        "Platner & Ashby (1929), A Topographical Dictionary of Ancient Rome, s.v. Emporium & Portus Tiberinus",
        "LTUR II s.v. Emporium (C. Mocchegiani Carpano) & Claridge (2010), Rome: An Oxford Archaeological Guide",
        "J.-P. Adam (1994), Roman Building: Materials and Techniques, ch. 2, figs. 91–102",
      ],
      districtTag: "Emporium & Tiber Quays (Regio XIII)",
      audit: {
        passed: true,
        auditedBy: "critic-c15",
        vertexCount: 19074,
        triangleCount: 6358,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Verified Vitruvian polyspastos pulley clearances, outward CCW beams/cylinders, and bounds within [-3.8,3.8]x[-2.6,2.6]x[0,8.8]; bolted floating ratchet pawl post squarely onto front trestle leg, aligned lantern lower bracket onto shear leg, closed underside of elevated Haterii pine garland, and added forged lantern cage bars.",
      },
    },
    propKindId: "crane-tread",
    slot: "quay",
    floatOnWater: false,
    castShadow: true,
    viewDistanceM: 1600,
    buildGeometry: buildPolyspastosCraneGeometry,
  },
];
