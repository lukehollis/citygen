// Tiny Glade Central Art Database — Urban Prop Shard `u01`
// Roman Crossroads Compitum Larum Shrine & Garlanded Street Altar (`shrine-compitum`, slot: `sacred`)
// Modeled after the Augustan Compitum Acilii (Velia, 5 BCE, CIL VI 30974) and Pompeian crossroads lararia.

import type { BufferGeometry } from "three";
import { makeRng } from "@/worlds/cities/engine/rng";
import { mix, shade } from "@/worlds/cities/engine/solids";
import { TG_ROMAN_PALETTE } from "../kit/tgCityKit";
import { TgGeoBuilder } from "../kit/tgGeometryKit";
import type { UrbanPropBlueprint } from "../types";

type Vec3 = [number, number, number];
const KILN = TG_ROMAN_PALETTE.kilnTiles;

/** Outward-CCW vertical frustum / cylinder / cone standing cleanly on `baseY`. */
function addFrustum(
  g: TgGeoBuilder, cx: number, baseY: number, cz: number,
  rBot: number, rTop: number, h: number, hex: string, segs = 12, glow = 0.0
): void {
  const n = Math.max(4, Math.round(segs));
  const topY = baseY + h;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = ((i + 1) / n) * Math.PI * 2;
    const b0: Vec3 = [cx + Math.cos(a0) * rBot, baseY, cz + Math.sin(a0) * rBot];
    const b1: Vec3 = [cx + Math.cos(a1) * rBot, baseY, cz + Math.sin(a1) * rBot];
    const t0: Vec3 = [cx + Math.cos(a0) * rTop, topY, cz + Math.sin(a0) * rTop];
    const t1: Vec3 = [cx + Math.cos(a1) * rTop, topY, cz + Math.sin(a1) * rTop];
    const sh = glow > 0.5 ? 1.0 : 0.92 + 0.09 * Math.cos(a0 - 0.65);
    if (rTop > 0.002) {
      g.quad(b1, b0, t0, t1, hex, sh, glow);
      g.tri(cx, topY, cz, t1[0], t1[1], t1[2], t0[0], t0[1], t0[2], hex, 1.04, glow);
    } else {
      g.tri(b1[0], b1[1], b1[2], b0[0], b0[1], b0[2], cx, topY, cz, hex, sh, glow);
    }
    if (rBot > 0.002) {
      g.tri(cx, baseY, cz, b0[0], b0[1], b0[2], b1[0], b1[1], b1[2], hex, 0.78, glow);
    }
  }
}

/** Outward-CCW horizontal cylinder along local Z for Roman altar volute bolsters (*pulvini*). */
function addPulvinusRollZ(
  g: TgGeoBuilder, cx: number, cy: number, z0: number, z1: number, r: number, hex: string, segs = 10
): void {
  const n = Math.max(6, Math.round(segs));
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = ((i + 1) / n) * Math.PI * 2;
    const p0: Vec3 = [cx + Math.cos(a0) * r, cy + Math.sin(a0) * r, z0];
    const p1: Vec3 = [p0[0], p0[1], z1];
    const p2: Vec3 = [cx + Math.cos(a1) * r, cy + Math.sin(a1) * r, z1];
    const p3: Vec3 = [p2[0], p2[1], z0];
    g.quad(p0, p3, p2, p1, hex, 0.90 + 0.14 * Math.sin(a0));
    g.tri(cx, cy, z1, p1[0], p1[1], p1[2], p2[0], p2[1], p2[2], shade(hex, 0.96), 1.0);
    g.tri(cx, cy, z0, p3[0], p3[1], p3[2], p0[0], p0[1], p0[2], shade(hex, 0.90), 1.0);
  }
}

/** Outward-CCW pillowy 3D bryophyte moss / foliage puff clamped strictly above `floorY`. */
function addMossCushion(
  g: TgGeoBuilder, cx: number, cy: number, cz: number,
  rx: number, ry: number, rz: number, hex: string, seed: number,
  rings = 4, segs = 8, floorY = 0.0
): void {
  const rN = Math.max(3, Math.round(rings));
  const sN = Math.max(5, Math.round(segs));
  const pt = (rIdx: number, sIdx: number): { p: Vec3; ny: number } => {
    const phi = (rIdx / rN) * Math.PI;
    const theta = (sIdx / sN) * Math.PI * 2;
    const sinP = Math.sin(phi);
    const nx = sinP * Math.cos(theta);
    const ny = Math.cos(phi);
    const nz = sinP * Math.sin(theta);
    const wob = 1.0 + 0.12 * Math.sin(theta * 3 + seed) * Math.sin(phi * 2 + seed * 0.7);
    const flat = ny < -0.2 ? 0.62 : 1.0;
    return {
      p: [cx + nx * rx * wob, Math.max(floorY, cy + ny * ry * wob * flat), cz + nz * rz * wob],
      ny,
    };
  };
  for (let r = 0; r < rN; r++) {
    for (let s = 0; s < sN; s++) {
      const sNext = (s + 1) % sN;
      const a = pt(r, s);
      const b = pt(r + 1, s);
      const c = pt(r + 1, sNext);
      const d = pt(r, sNext);
      const lift = 0.88 + 0.20 * ((a.ny + c.ny) * 0.25 + 0.5);
      if (r < rN - 1) g.tri(a.p[0], a.p[1], a.p[2], c.p[0], c.p[1], c.p[2], b.p[0], b.p[1], b.p[2], hex, lift);
      if (r > 0) g.tri(a.p[0], a.p[1], a.p[2], d.p[0], d.p[1], d.p[2], c.p[0], c.p[1], c.p[2], hex, lift);
    }
  }
}

/** Miniature Vitruvian Tuscan column (*De Arch.* 4.7) with entasis & Pompeian lower dado. */
function addTuscanColumn(
  g: TgGeoBuilder, cx: number, baseY: number, cz: number, totalH: number, stoneHex: string, dadoHex: string
): void {
  const plinthH = totalH * 0.055;
  const torusH = totalH * 0.036;
  const filletH = totalH * 0.016;
  const astragalH = totalH * 0.018;
  const echinusH = totalH * 0.048;
  const abacusH = totalH * 0.045;
  const shaftH = Math.max(0.2, totalH - plinthH - torusH - filletH - astragalH - echinusH - abacusH);
  const r0 = 0.116;

  g.box(cx, baseY, cz, 0.32, plinthH, 0.32, shade(stoneHex, 0.94));
  let y = baseY + plinthH;
  addFrustum(g, cx, y, cz, 0.144, 0.132, torusH, shade(stoneHex, 1.02), 12);
  y += torusH;
  addFrustum(g, cx, y, cz, 0.126, 0.122, filletH, shade(stoneHex, 0.98), 12);
  y += filletH;

  const radii = [r0, r0 * 1.02, r0 * 0.97, r0 * 0.91, r0 * 0.85, r0 * 0.80];
  const segH = shaftH / 5;
  for (let i = 0; i < 5; i++) {
    addFrustum(g, cx, y + i * segH, cz, radii[i], radii[i + 1], segH + 0.004, i < 2 ? dadoHex : stoneHex, 12);
  }
  y += shaftH;
  addFrustum(g, cx, y, cz, r0 * 0.94, r0 * 0.92, astragalH, shade(stoneHex, 0.95), 12);
  y += astragalH;
  addFrustum(g, cx, y, cz, r0 * 0.86, 0.152, echinusH, shade(stoneHex, 1.03), 12);
  g.box(cx, y + echinusH, cz, 0.32, abacusH, 0.32, shade(stoneHex, 1.05));
}

/** Draped botanical laurel-and-blossom festoon swag (*serta*) in a catenary arc. */
function addGarlandSwag(
  g: TgGeoBuilder, a: Vec3, b: Vec3, sag: number, outDir: Vec3, blossomHex: string, seed: number
): void {
  const steps = 7;
  const greens = ["#3f6830", "#4d7835", "#5f8a3c"];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const cat = 4 * t * (1 - t);
    const px = a[0] + (b[0] - a[0]) * t + outDir[0] * (0.018 + 0.015 * cat);
    const py = a[1] + (b[1] - a[1]) * t - sag * cat;
    const pz = a[2] + (b[2] - a[2]) * t + outDir[2] * (0.018 + 0.015 * cat);
    const r = 0.032 + 0.015 * cat;
    addMossCushion(g, px, py, pz, r, r * 0.88, r, greens[i % greens.length], seed + i * 1.9, 3, 7, 0.05);
    if (i === 2 || i === 4 || i === 5) {
      addMossCushion(g, px + outDir[0] * r * 0.7, py + 0.008, pz + outDir[2] * r * 0.7, 0.023, 0.021, 0.023, blossomHex, seed + i * 3.1, 3, 6, 0.05);
    }
  }
}

/** Sculpted miniature terracotta libation amphora with outward-CCW lathe body & twin handles. */
function addVotiveAmphora(
  g: TgGeoBuilder, cx: number, baseY: number, cz: number, height: number, hex: string
): void {
  const profile: [number, number][] = [
    [0.0, 0.06], [0.14, 0.11], [0.42, 0.23], [0.66, 0.21], [0.78, 0.085], [0.93, 0.078], [1.0, 0.108],
  ];
  for (let i = 0; i < profile.length - 1; i++) {
    const [y0, r0] = profile[i];
    const [y1, r1] = profile[i + 1];
    addFrustum(g, cx, baseY + y0 * height, cz, r0 * height, r1 * height, (y1 - y0) * height, hex, 10);
  }
  for (const sx of [-1, 1]) {
    const sh: Vec3 = [cx + sx * height * 0.165, baseY + height * 0.64, cz];
    const el: Vec3 = [cx + sx * height * 0.185, baseY + height * 0.87, cz];
    const nk: Vec3 = [cx + sx * height * 0.082, baseY + height * 0.88, cz];
    g.limb(sh, el, height * 0.024, height * 0.022, shade(hex, 0.94), 5);
    g.limb(el, nk, height * 0.022, height * 0.020, shade(hex, 0.92), 5);
  }
}

/** Sculpted Lar Compitalis or veiled Genius Augusti votive statuette inside the lararium niche. */
function addLarStatuette(
  g: TgGeoBuilder, cx: number, baseY: number, cz: number, s: number, tunicHex: string, accentHex: string, isGenius: boolean
): void {
  g.box(cx, baseY, cz, 0.15 * s, 0.055 * s, 0.13 * s, TG_ROMAN_PALETTE.carraraMarble);
  const y0 = baseY + 0.055 * s;
  if (isGenius) {
    addFrustum(g, cx, y0, cz, 0.056 * s, 0.044 * s, 0.30 * s, tunicHex, 8);
    g.box(cx + 0.015 * s, y0 + 0.06 * s, cz + 0.036 * s, 0.022 * s, 0.22 * s, 0.016 * s, accentHex);
    addFrustum(g, cx, y0 + 0.30 * s, cz, 0.038 * s, 0.030 * s, 0.085 * s, "#dfb896", 8);
    addFrustum(g, cx, y0 + 0.34 * s, cz - 0.01 * s, 0.046 * s, 0.032 * s, 0.065 * s, shade(tunicHex, 0.96), 8);
    g.limb([cx + 0.035 * s, y0 + 0.23 * s, cz + 0.01 * s], [cx + 0.08 * s, y0 + 0.20 * s, cz + 0.075 * s], 0.014 * s, 0.012 * s, "#dfb896", 5);
    addFrustum(g, cx + 0.085 * s, y0 + 0.19 * s, cz + 0.085 * s, 0.028 * s, 0.034 * s, 0.014 * s, TG_ROMAN_PALETTE.giltBronze, 8);
    return;
  }
  for (const sx of [-1, 1]) {
    g.limb([cx + sx * 0.022 * s, y0, cz], [cx + sx * 0.018 * s, y0 + 0.11 * s, cz + sx * 0.012 * s], 0.014 * s, 0.015 * s, "#dfb896", 5);
  }
  addFrustum(g, cx, y0 + 0.10 * s, cz, 0.062 * s, 0.042 * s, 0.17 * s, tunicHex, 8);
  addFrustum(g, cx, y0 + 0.18 * s, cz, 0.048 * s, 0.048 * s, 0.024 * s, accentHex, 8);
  addFrustum(g, cx, y0 + 0.27 * s, cz, 0.032 * s, 0.028 * s, 0.072 * s, "#dfb896", 8);
  addFrustum(g, cx, y0 + 0.32 * s, cz, 0.036 * s, 0.024 * s, 0.034 * s, TG_ROMAN_PALETTE.agedOak, 7);
  const side = cx >= 0 ? 1 : -1;
  g.limb([cx + side * 0.038 * s, y0 + 0.24 * s, cz], [cx + side * 0.085 * s, y0 + 0.33 * s, cz + 0.03 * s], 0.013 * s, 0.011 * s, "#dfb896", 5);
  addFrustum(g, cx + side * 0.095 * s, y0 + 0.32 * s, cz + 0.035 * s, 0.010 * s, 0.026 * s, 0.062 * s, TG_ROMAN_PALETTE.giltBronze, 6);
  g.limb([cx - side * 0.038 * s, y0 + 0.23 * s, cz], [cx - side * 0.078 * s, y0 + 0.17 * s, cz + 0.028 * s], 0.012 * s, 0.011 * s, "#dfb896", 5);
  addFrustum(g, cx - side * 0.082 * s, y0 + 0.115 * s, cz + 0.030 * s, 0.020 * s, 0.026 * s, 0.046 * s, TG_ROMAN_PALETTE.agedBronze, 6);
}

/** Sagging 6-swatch kiln terracotta pedimented roof (ridge along Z, triangular pediment facing +Z). */
function addSaggingTerracottaPediment(
  g: TgGeoBuilder, baseY: number, zBack: number, zFront: number,
  halfSpanX: number, ridgeH: number, rng: ReturnType<typeof makeRng>, travertine: string
): void {
  const zLen = zFront - zBack;
  const zMid = (zBack + zFront) * 0.5;
  const segsZ = 5;
  const coursesX = 4;
  const sag = 0.056;
  const kickH = 0.038;
  const slabThick = 0.026;

  const ridgeY = (tz: number): number => baseY + ridgeH - sag * (1 - 4 * (tz - 0.5) * (tz - 0.5));
  const roofY = (tz: number, fx: number): number => {
    const rY = ridgeY(tz);
    return rY + (baseY - rY) * fx + kickH * fx * fx * (1 - fx * 0.28);
  };

  // Exposed aged-oak rafter tails peeking under both eaves
  for (let i = 0; i < 6; i++) {
    const rz = zBack + ((i + 0.5) / 6) * zLen;
    for (const sx of [-1, 1]) {
      g.box(sx * (halfSpanX - 0.06), baseY - 0.065, rz, 0.18, 0.06, 0.064, TG_ROMAN_PALETTE.agedOak);
    }
  }

  // Discrete 6-swatch kiln-fired terracotta tile slopes with 2.6 cm thick timber soffit underside
  for (let iz = 0; iz < segsZ; iz++) {
    const tz0 = iz / segsZ;
    const tz1 = (iz + 1) / segsZ;
    const z0 = zBack + tz0 * zLen;
    const z1 = zBack + tz1 * zLen;

    for (let ix = 0; ix < coursesX; ix++) {
      const fx0 = ix / coursesX;
      const fx1 = (ix + 1) / coursesX;
      const tileHex = mix(KILN[Math.floor(rng() * KILN.length)], KILN[(iz * 3 + ix * 5) % KILN.length], 0.35);

      const lIn0: Vec3 = [-halfSpanX * fx0, roofY(tz0, fx0), z0];
      const lIn1: Vec3 = [-halfSpanX * fx0, roofY(tz1, fx0), z1];
      const lOut0: Vec3 = [-halfSpanX * fx1, roofY(tz0, fx1), z0];
      const lOut1: Vec3 = [-halfSpanX * fx1, roofY(tz1, fx1), z1];
      g.quad(lOut0, lOut1, lIn1, lIn0, tileHex, 0.96 + (ix % 2) * 0.04);
      g.quad(
        [lIn0[0], lIn0[1] - slabThick, lIn0[2]], [lIn1[0], lIn1[1] - slabThick, lIn1[2]],
        [lOut1[0], lOut1[1] - slabThick, lOut1[2]], [lOut0[0], lOut0[1] - slabThick, lOut0[2]],
        TG_ROMAN_PALETTE.agedOak, 0.78
      );

      const rIn0: Vec3 = [halfSpanX * fx0, roofY(tz0, fx0), z0];
      const rIn1: Vec3 = [halfSpanX * fx0, roofY(tz1, fx0), z1];
      const rOut0: Vec3 = [halfSpanX * fx1, roofY(tz0, fx1), z0];
      const rOut1: Vec3 = [halfSpanX * fx1, roofY(tz1, fx1), z1];
      g.quad(rOut1, rOut0, rIn0, rIn1, tileHex, 1.03 - (ix % 2) * 0.04);
      g.quad(
        [rIn1[0], rIn1[1] - slabThick, rIn1[2]], [rIn0[0], rIn0[1] - slabThick, rIn0[2]],
        [rOut0[0], rOut0[1] - slabThick, rOut0[2]], [rOut1[0], rOut1[1] - slabThick, rOut1[2]],
        TG_ROMAN_PALETTE.agedOak, 0.78
      );
    }

    // Raised terracotta imbrex rib rolls + sagging ridge imbrex spine
    const ribZ = (z0 + z1) * 0.5;
    const ribTz = (tz0 + tz1) * 0.5;
    const ribHex = shade(KILN[(iz * 2 + 1) % KILN.length], 0.91);
    for (const sx of [-1, 1]) {
      g.limb([sx * 0.04, roofY(ribTz, 0.03) + 0.025, ribZ], [sx * (halfSpanX - 0.02), roofY(ribTz, 0.98) + 0.028, ribZ], 0.028, 0.032, ribHex, 5);
    }
    g.limb([0, ridgeY(tz0) + 0.03, z0], [0, ridgeY(tz1) + 0.03, z1], 0.052, 0.052, shade(KILN[3], 0.90), 6);
  }

  // Front & rear recessed travertine tympana, raking geison fascia & civic oak-wreath medallion
  const tympX = halfSpanX - 0.14;
  const zTympF = zFront - 0.09;
  const zTympB = zBack + 0.09;
  const peakY = baseY + ridgeH - 0.04;
  const tympHex = shade(travertine, 0.95);
  g.tri(-tympX, baseY, zTympF, tympX, baseY, zTympF, 0, peakY, zTympF, tympHex, 1.0);
  g.tri(tympX, baseY, zTympB, -tympX, baseY, zTympB, 0, peakY, zTympB, shade(tympHex, 0.92), 0.96);
  for (const gz of [zFront - 0.04, zBack + 0.04]) {
    for (const sx of [-1, 1]) {
      g.limb([sx * (halfSpanX - 0.02), baseY + 0.02, gz], [0, baseY + ridgeH + 0.01, gz], 0.044, 0.044, shade(travertine, 1.04), 6);
    }
  }

  const wrY = baseY + ridgeH * 0.42;
  const wrZ = zTympF + 0.024;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    addMossCushion(g, Math.cos(a) * 0.125, wrY + Math.sin(a) * 0.125, wrZ, 0.032, 0.032, 0.022, i % 2 === 0 ? TG_ROMAN_PALETTE.giltBronze : "#628238", i * 1.4, 3, 6, baseY);
  }
  for (const sx of [-1, 1]) {
    g.limb([sx * 0.06, wrY - 0.09, wrZ], [sx * 0.24, wrY - 0.17, wrZ], 0.016, 0.012, TG_ROMAN_PALETTE.pompeianRed, 5);
  }

  // Eave terracotta palmette antefixes, corner acroteria & central gilt-bronze apex finial (<= 3.80 m)
  for (let i = 0; i < 5; i++) {
    const az = zBack + 0.14 + (i / 4) * (zLen - 0.28);
    for (const sx of [-1, 1]) {
      g.box(sx * (halfSpanX - 0.03), baseY + 0.01, az, 0.05, 0.11, 0.08, KILN[0]);
    }
  }
  for (const sx of [-1, 1]) {
    const ax = sx * (halfSpanX - 0.08);
    g.box(ax, baseY + 0.02, zFront - 0.07, 0.11, 0.08, 0.11, TG_ROMAN_PALETTE.carraraMarble);
    addFrustum(g, ax, baseY + 0.10, zFront - 0.07, 0.048, 0.012, 0.14, TG_ROMAN_PALETTE.giltBronze, 7);
  }
  g.box(0, baseY + ridgeH - 0.02, zFront - 0.06, 0.15, 0.10, 0.14, TG_ROMAN_PALETTE.carraraMarble);
  addFrustum(g, 0, baseY + ridgeH + 0.08, zFront - 0.06, 0.068, 0.022, 0.14, TG_ROMAN_PALETTE.giltBronze, 8);
  addMossCushion(g, 0, baseY + ridgeH + 0.24, zFront - 0.06, 0.044, 0.046, 0.044, TG_ROMAN_PALETTE.giltBronze, 9.1, 4, 7, baseY);
  // Shady back-left roof moss tuft
  addMossCushion(g, -halfSpanX * 0.72, roofY(0.22, 0.72) + 0.02, zMid - 0.24, 0.11, 0.052, 0.13, TG_ROMAN_PALETTE.mossCrown, 4.3, 4, 7, baseY);
}

/**
 * Builds the procedural Tiny Glade Crossroads Compitum Larum Shrine & Garlanded Street Altar.
 * Grounded cleanly at `y = 0.0` within footprint `[-1.40, +1.40]` × `[-1.20, +1.20]` × `[0.0, 3.85]`.
 */
function buildCompitumShrineGeometry(variant = 0): BufferGeometry {
  const g = new TgGeoBuilder();
  const vIdx = Math.abs(Math.round(variant)) % 4;
  const rng = makeRng(104729 + vIdx * 7919);

  const trav = TG_ROMAN_PALETTE.travertine;
  const travWarm = TG_ROMAN_PALETTE.travertineWarm;
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const limewash = vIdx % 2 === 0 ? TG_ROMAN_PALETTE.limewashCream : TG_ROMAN_PALETTE.limewashOchre;
  const dadoPalette = [TG_ROMAN_PALETTE.pompeianRed, TG_ROMAN_PALETTE.pompeianOchre, TG_ROMAN_PALETTE.opusBrick, travWarm];
  const colDadoHex = dadoPalette[vIdx];
  const blossomHex = ["#d95843", "#e6b446", "#d97a96", "#e0873c"][vIdx];

  // 1. Stepped Travertine Plinth, Ashlar Curb, Cheek-Walled Steps & Tufa Corner Quoins
  g.box(0, 0.0, 0.0, 2.74, 0.14, 2.32, shade(travWarm, 0.92));
  for (let i = 0; i < 6; i++) {
    const bx = -1.10 + i * 0.44;
    const tone = shade(trav, 0.93 + (i % 3) * 0.03);
    g.box(bx, 0.002, -1.145, 0.41, 0.134, 0.06, tone);
    if (Math.abs(bx) > 0.56) g.box(bx, 0.002, 1.145, 0.41, 0.134, 0.06, tone);
  }
  g.box(0, 0.14, -0.06, 2.46, 0.15, 2.02, trav);
  g.box(0, 0.29, -0.06, 2.52, 0.03, 2.08, shade(marble, 0.96));
  // Front sacrificial stair (`z = +0.92..+1.16`) + parotid cheek-walls
  g.box(0, 0.14, 1.04, 1.04, 0.09, 0.22, shade(marble, 0.95));
  g.box(0, 0.23, 0.97, 1.04, 0.09, 0.12, shade(marble, 0.98));
  for (const sx of [-1, 1]) {
    g.box(sx * 0.63, 0.14, 1.01, 0.22, 0.22, 0.28, travWarm);
    g.box(sx * 0.63, 0.36, 1.01, 0.25, 0.04, 0.31, marble);
  }
  // Raised rear shrine podium (`y = 0.32..0.56`) & central riser step
  g.box(0, 0.32, -0.44, 2.06, 0.20, 1.12, trav);
  g.box(0, 0.52, -0.44, 2.14, 0.04, 1.18, marble);
  g.box(0, 0.32, 0.18, 0.96, 0.12, 0.16, shade(marble, 0.96));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      g.box(sx * 1.21, 0.14, -0.06 + sz * 0.99, 0.14, 0.148, 0.14, sz < 0 ? TG_ROMAN_PALETTE.anisTufa : shade(trav, 0.92));
    }
    g.box(sx * 1.01, 0.325, -0.98, 0.14, 0.19, 0.14, TG_ROMAN_PALETTE.anisTufa);
    g.box(sx * 1.01, 0.325, 0.10, 0.14, 0.19, 0.14, shade(travWarm, 0.94));
  }

  // 2. Aedicula Cell Wall, Painted Lararium Niche, Agathodaimon Serpent, Statuettes & Lamp
  const podY = 0.56;
  g.box(0, podY, -0.60, 1.78, 0.34, 0.68, limewash);
  g.box(0, podY + 0.03, -0.255, 1.44, 0.28, 0.02, TG_ROMAN_PALETTE.pompeianOchre);
  g.box(0, podY + 0.06, -0.242, 1.32, 0.22, 0.014, TG_ROMAN_PALETTE.pompeianRed);
  const serpPts: Vec3[] = [
    [-0.46, podY + 0.12, -0.228], [-0.28, podY + 0.20, -0.226], [-0.10, podY + 0.13, -0.226],
    [0.08, podY + 0.21, -0.226], [0.26, podY + 0.14, -0.226], [0.44, podY + 0.19, -0.228],
  ];
  for (let i = 0; i < serpPts.length - 1; i++) {
    g.limb(serpPts[i], serpPts[i + 1], 0.017, 0.015, "#8da342", 5);
  }
  g.box(0, podY + 0.34, -0.58, 1.86, 0.06, 0.76, marble);

  const shelfY = podY + 0.40; // 0.96 m
  g.box(0, shelfY, -0.84, 1.82, 1.46, 0.20, limewash);
  // Alternating rear-corner stone quoins (slightly proud for crisp shadow relief)
  for (const sx of [-1, 1]) {
    for (let c = 0; c < 6; c++) {
      const longX = c % 2 === 0;
      const qw = longX ? 0.20 : 0.12;
      const qd = longX ? 0.12 : 0.20;
      const qHex = c % 3 === 0 ? TG_ROMAN_PALETTE.anisTufa : shade(trav, 0.93 + (c % 2) * 0.05);
      g.box(sx * (0.922 - qw * 0.5), shelfY + 0.04 + c * 0.23, -0.952 + qd * 0.5, qw, 0.19, qd, qHex);
    }
    g.box(sx * 0.78, shelfY, -0.54, 0.24, 1.46, 0.40, limewash);
    g.box(sx * 0.895, shelfY, -0.82, 0.08, 0.12, 0.26, trav);
    g.box(sx * 0.895, shelfY + 1.34, -0.82, 0.09, 0.12, 0.28, shade(trav, 1.04));
    g.box(sx * 0.652, shelfY + 0.02, -0.54, 0.018, 1.32, 0.36, shade(TG_ROMAN_PALETTE.pompeianOchre, 0.94));
  }
  // Recessed Pompeian cinnabar-red lararium wall, stucco arch hood & hanging festoon
  g.box(0, shelfY + 0.02, -0.728, 1.30, 1.32, 0.026, TG_ROMAN_PALETTE.pompeianRed);
  for (let i = 0; i < 8; i++) {
    const a0 = (i / 8) * Math.PI;
    const a1 = ((i + 1) / 8) * Math.PI;
    g.limb(
      [Math.cos(a0) * 0.56, shelfY + 0.80 + Math.sin(a0) * 0.34, -0.704],
      [Math.cos(a1) * 0.56, shelfY + 0.80 + Math.sin(a1) * 0.34, -0.704],
      0.032, 0.032, i % 2 === 0 ? TG_ROMAN_PALETTE.pompeianOchre : marble, 5
    );
  }
  addGarlandSwag(g, [-0.54, shelfY + 1.18, -0.68], [0.54, shelfY + 1.18, -0.68], 0.16, [0, 0, 1], blossomHex, 11.2);

  // Genius Augusti (center) + twin Lares Compitales + fruit bowl + dusk-glowing lucerna oil lamp
  addLarStatuette(g, 0.0, shelfY, -0.55, 1.15, marble, TG_ROMAN_PALETTE.porphyry, true);
  addLarStatuette(g, -0.34, shelfY, -0.52, 0.96, "#d9a94c", TG_ROMAN_PALETTE.pompeianRed, false);
  addLarStatuette(g, 0.34, shelfY, -0.52, 0.96, "#c95b3c", "#e4c265", false);
  addFrustum(g, -0.52, shelfY, -0.42, 0.055, 0.088, 0.062, TG_ROMAN_PALETTE.opusBrick, 8);
  addMossCushion(g, -0.52, shelfY + 0.072, -0.42, 0.052, 0.034, 0.052, "#c87838", 3.2, 3, 6, shelfY);
  addFrustum(g, 0.51, shelfY, -0.41, 0.052, 0.064, 0.048, TG_ROMAN_PALETTE.opusBrickDark, 8);
  g.box(0.51, shelfY + 0.015, -0.35, 0.034, 0.026, 0.07, TG_ROMAN_PALETTE.opusBrickDark);
  addFrustum(g, 0.51, shelfY + 0.042, -0.33, 0.022, 0.0, 0.078, "#ffdd88", 6, 1.0);

  // 3. Twin Miniature Tuscan Columns & Layered Classical Entablature
  const colH = 1.86;
  for (const sx of [-1, 1]) {
    addTuscanColumn(g, sx * 0.76, podY, -0.06, colH, trav, colDadoHex);
  }
  const entY = podY + colH; // 2.42 m
  g.box(0, entY, -0.45, 1.92, 0.11, 1.12, trav);
  g.box(0, entY + 0.11, -0.45, 1.96, 0.04, 1.16, shade(trav, 1.04));
  g.box(0, entY + 0.15, -0.45, 1.84, 0.18, 1.06, shade(travWarm, 0.96));
  // Inscribed marble *tabula ansata* ("LARIBVS AVGVSTIS")
  g.box(0, entY + 0.165, 0.092, 1.12, 0.145, 0.026, marble);
  g.box(0, entY + 0.252, 0.108, 0.88, 0.022, 0.01, TG_ROMAN_PALETTE.pompeianRed);
  g.box(0, entY + 0.205, 0.108, 0.72, 0.018, 0.01, TG_ROMAN_PALETTE.pompeianRed);
  for (let i = 0; i < 11; i++) {
    g.box(-0.86 + (i / 10) * 1.72, entY + 0.33, 0.11, 0.075, 0.05, 0.06, shade(trav, 1.02));
  }
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      g.box(sx * 0.94, entY + 0.33, -0.90 + (i / 5) * 0.90, 0.06, 0.05, 0.075, shade(trav, 1.0));
    }
  }
  g.box(0, entY + 0.38, -0.45, 2.12, 0.08, 1.24, shade(marble, 0.98));

  // 4. Sagging 6-Swatch Kiln Terracotta Pediment & Roof
  addSaggingTerracottaPediment(g, entY + 0.46, -1.12, 0.22, 1.16, 0.62, rng, trav);

  // 5. Garlanded Street Altar (*Ara Vici*) & Layered Offering Flame (`glow = 1.0`)
  const altarZ = 0.58;
  const altarY = 0.32;
  g.box(0, altarY, altarZ, 0.68, 0.10, 0.56, shade(trav, 0.94));
  g.box(0, altarY + 0.10, altarZ, 0.58, 0.06, 0.46, marble);
  const shaftY = altarY + 0.16;
  g.box(0, shaftY, altarZ, 0.50, 0.50, 0.40, shade(marble, 0.98));
  g.box(0.255, shaftY + 0.22, altarZ, 0.016, 0.13, 0.13, shade(trav, 0.94));
  g.box(-0.255, shaftY + 0.18, altarZ, 0.016, 0.19, 0.09, shade(trav, 0.94));

  const garY = shaftY + 0.42;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      g.box(sx * 0.255, garY - 0.02, altarZ + sz * 0.205, 0.05, 0.075, 0.05, shade(marble, 0.93));
      g.limb([sx * 0.255, garY - 0.04, altarZ + sz * 0.205], [sx * 0.262, shaftY + 0.08, altarZ + sz * 0.212], 0.012, 0.009, TG_ROMAN_PALETTE.pompeianRed, 4);
    }
  }
  addGarlandSwag(g, [-0.24, garY, altarZ + 0.205], [0.24, garY, altarZ + 0.205], 0.18, [0, 0, 1], blossomHex, 1.3);
  addGarlandSwag(g, [0.24, garY, altarZ - 0.205], [-0.24, garY, altarZ - 0.205], 0.16, [0, 0, -1], blossomHex, 3.7);
  addGarlandSwag(g, [0.255, garY, altarZ - 0.19], [0.255, garY, altarZ + 0.19], 0.14, [1, 0, 0], blossomHex, 5.9);
  addGarlandSwag(g, [-0.255, garY, altarZ + 0.19], [-0.255, garY, altarZ - 0.19], 0.14, [-1, 0, 0], blossomHex, 7.1);

  const altarTopY = shaftY + 0.50; // 0.98 m
  g.box(0, altarTopY, altarZ, 0.62, 0.08, 0.52, marble);
  for (const sx of [-1, 1]) {
    addPulvinusRollZ(g, sx * 0.23, altarTopY + 0.125, altarZ - 0.24, altarZ + 0.24, 0.058, shade(marble, 0.95), 10);
  }

  // Bronze *foculus* brazier dish, ember mound (`glow = 0.75`) & 4-layer sacrificial flame (`glow = 1.0`)
  const focY = altarTopY + 0.08;
  addFrustum(g, 0, focY, altarZ, 0.155, 0.185, 0.055, TG_ROMAN_PALETTE.agedBronze, 10);
  addFrustum(g, 0, focY + 0.048, altarZ, 0.135, 0.085, 0.042, "#b53c1e", 8, 0.75);
  addFrustum(g, -0.042, focY + 0.075, altarZ + 0.015, 0.052, 0.0, 0.22, "#f07428", 7, 1.0);
  addFrustum(g, 0.044, focY + 0.075, altarZ - 0.018, 0.048, 0.0, 0.20, "#f27c2b", 7, 1.0);
  addFrustum(g, 0.0, focY + 0.08, altarZ, 0.078, 0.0, 0.34, "#ffb842", 8, 1.0);
  addFrustum(g, 0.005, focY + 0.085, altarZ + 0.008, 0.042, 0.0, 0.23, "#fff0b2", 6, 1.0);

  // 6. Forecourt Votive Amphora, Incense Casket, Climbing Hedera Ivy & 3D Bryophyte Moss
  addVotiveAmphora(g, 0.88, 0.32, 0.56, 0.60, TG_ROMAN_PALETTE.opusBrick);
  g.box(-0.84, 0.32, 0.56, 0.24, 0.14, 0.18, TG_ROMAN_PALETTE.agedOak);
  g.box(-0.84, 0.46, 0.56, 0.26, 0.032, 0.20, TG_ROMAN_PALETTE.darkTimber);
  g.box(-0.84, 0.38, 0.654, 0.045, 0.045, 0.012, TG_ROMAN_PALETTE.giltBronze);

  const ivyPts: Vec3[] = [
    [-0.96, 0.36, -0.94], [-0.98, 0.82, -0.88], [-0.95, 1.32, -0.93], [-0.97, 1.84, -0.86], [-0.95, 2.34, -0.80],
  ];
  for (let i = 0; i < ivyPts.length - 1; i++) {
    g.limb(ivyPts[i], ivyPts[i + 1], 0.022 - i * 0.002, 0.018 - i * 0.002, TG_ROMAN_PALETTE.darkTimber, 5);
    const mx = (ivyPts[i][0] + ivyPts[i + 1][0]) * 0.5 - 0.02;
    const my = (ivyPts[i][1] + ivyPts[i + 1][1]) * 0.5;
    const mz = (ivyPts[i][2] + ivyPts[i + 1][2]) * 0.5;
    addMossCushion(g, mx, my, mz, 0.092, 0.102, 0.086, TG_ROMAN_PALETTE.ivyLeaf, 2.5 + i * 1.7, 4, 7, 0.15);
    addMossCushion(g, mx - 0.02, my + 0.09, mz + 0.07, 0.066, 0.074, 0.066, "#4c783b", 5.1 + i * 2.1, 3, 6, 0.15);
  }

  // Plump 3D moss cushions bounded strictly within [-1.36, +1.36] × [-1.16, +1.16] × [0.0, 3.85]
  const mossSpots: [number, number, number, number, number, number, string][] = [
    [-1.18, 0.13, 0.84, 0.125, 0.072, 0.115, TG_ROMAN_PALETTE.mossCrown],
    [-1.12, 0.15, 0.70, 0.095, 0.060, 0.095, TG_ROMAN_PALETTE.mossVelvet],
    [1.18, 0.13, -0.96, 0.130, 0.078, 0.115, TG_ROMAN_PALETTE.mossCrown],
    [1.04, 0.14, -1.00, 0.105, 0.062, 0.095, TG_ROMAN_PALETTE.mossVelvet],
    [-1.16, 0.14, -0.94, 0.130, 0.082, 0.115, TG_ROMAN_PALETTE.mossVelvet],
    [0.78, 0.14, 1.00, 0.105, 0.060, 0.090, TG_ROMAN_PALETTE.mossCrown],
    [-0.36, 0.34, 0.84, 0.082, 0.048, 0.072, TG_ROMAN_PALETTE.mossVelvet],
    [0.98, 0.55, -0.88, 0.088, 0.052, 0.088, TG_ROMAN_PALETTE.mossCrown],
  ];
  for (let i = 0; i < mossSpots.length; i++) {
    const [mx, my, mz, rx, ry, rz, mHex] = mossSpots[i];
    const cx = Math.max(-1.20, Math.min(1.20, mx + (rng() - 0.5) * 0.04));
    const cz = Math.max(-1.02, Math.min(1.02, mz + (rng() - 0.5) * 0.04));
    addMossCushion(g, cx, my, cz, rx, ry, rz, mHex, 1.7 + i * 2.3 + vIdx * 0.9, 4, 8, 0.0);
  }

  return g.build();
}

export const PROP_SHARD_U01: UrbanPropBlueprint[] = [
  {
    meta: {
      id: "prop:rome:u01-shrine-compitum",
      title: "Crossroads Compitum Larum Shrine & Garlanded Street Altar",
      latinName: "Compitum Larum Augustorum et Ara Vici",
      category: "prop",
      culture: "roman",
      eraSpan: [-550, 392],
      dimensionsM: [2.8, 2.4, 3.85],
      materials: [
        "Tivoli travertine ashlar & stepped plinth",
        "Carrara marble altar & dedicatory tabula",
        "Anio tufa corner quoins",
        "Pompeian cinnabar & ochre limewash fresco",
        "6-swatch kiln-fired terracotta tegulae & imbrices",
        "Aged bronze foculus & gilt-bronze acroteria",
      ],
      tinyGladeDetails: [
        "Three-tier stepped travertine plinth with cheek-walled stairs & alternating tufa quoins",
        "Twin Vitruvian miniature Tuscan columns with entasis & Pompeian-painted lower dado",
        "Recessed Pompeian-red painted lararium niche with coiled Agathodaimon serpent, twin Lares & Genius Augusti",
        "Sagging 6-swatch kiln terracotta pediment with civic oak-wreath tympanum, oak rafter tails & palmette antefixes",
        "Garlanded street altar with volute pulvini, seasonal laurel-and-blossom festoons & dusk-glowing offering flame (glow = 1.0)",
        "Plump 3D bryophyte moss cushions, climbing Hedera ivy & votive terracotta libation amphora",
      ],
      historicalSources: [
        "LTUR Vol. I, s.v. 'Compitum Acilii' (pp. 314-315) & 'Compita' (pp. 314-316); CIL VI 30974 (5 BCE Velia dedication)",
        "Platner-Ashby, A Topographical Dictionary of Ancient Rome (1929), s.v. 'Compitum Acilii' & 'Lares Compitales'",
        "Claridge, Rome: An Oxford Archaeological Guide (2nd ed., 2010), Velia & Regio IV neighborhood compita",
        "Lanciani, Forma Urbis Romae (FUR), Tav. 22 & 29 (Regio IV Velia / Subura crossroads)",
        "Vitruvius, De Architectura 4.7.1-5 (Tuscan column & eaves proportions); Suetonius, Aug. 31.4 (seasonal flower garlands); Pliny, NH 3.66 (265 compita Larum)",
      ],
      districtTag: "Vici & Crossroads (Regio IV Velia / Subura / All XIV Regiones)",
      audit: {
        passed: true,
        auditedBy: "critic-c14",
        vertexCount: 20262,
        triangleCount: 6754,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Widened architrave/taenia/frieze depth to cap Tuscan column abaci cleanly, upgraded votive amphora to curved limb elbow handles, and verified outward CCW winding, y=0 grounding, Dusk flame glow, and [-1.40,+1.40]x[-1.20,+1.20] bounds.",
      },
    },
    propKindId: "shrine-compitum",
    slot: "sacred",
    floatOnWater: false,
    castShadow: true,
    viewDistanceM: 480,
    buildGeometry: buildCompitumShrineGeometry,
  },
];
