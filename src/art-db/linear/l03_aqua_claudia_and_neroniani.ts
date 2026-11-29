// Central Tiny Glade Art Database — Linear Shard L03
// Bespoke Roman Aqueduct Blueprints:
//   1. `a5-aqua-claudia` — Aqua Claudia & Anio Novus (Rusticated Anio Tufa Arcade + Double Stacked Specus)
//   2. `a5-arcus-neroniani` — Arcus Neroniani (Neronian Opus Testaceum Double-Tier Urban Arcade + Arch of Dolabella)

import { TgCityKit, TG_ROMAN_PALETTE, TG_SURF } from "@/art-db/kit/tgCityKit";
import type { LinearMonumentBlueprint, LinearSample } from "@/art-db/types";
import type { Palette } from "@/worlds/cities/engine/palette";
import type { Rng } from "@/worlds/cities/engine/rng";
import { mix, shade, SURF, type Solid, type Surface } from "@/worlds/cities/engine/solids";
import type { Landmark } from "@/worlds/cities/engine/types";

interface AqueductProfile {
  crownY: number[];
  isPreview: boolean;
}

interface ArchMetrics {
  count: number;
  bayW: number;
  aw: number;
  ah: number;
  archCrownY: number;
}

const PLAIN_WATER: Surface = { k: SURF.plain };

function appendSolids(dest: Solid[], src: readonly Solid[]): void {
  for (let i = 0; i < src.length; i++) dest.push(src[i]);
}

/**
 * Computes a smooth, hydraulically descending specus crown profile that clears every hill
 * along the route while matching exact nominal `height_m` over valley floors.
 */
function computeAqueductProfile(
  samples: readonly LinearSample[],
  nominalH: number,
  minHillClearFrac: number
): AqueductProfile {
  const n = samples.length;
  const cumDist: number[] = new Array<number>(n).fill(0);
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < n; i++) {
    const sy = Number.isFinite(samples[i].y) ? samples[i].y : 0;
    if (sy < minY) minY = sy;
    if (sy > maxY) maxY = sy;
    if (i > 0) {
      cumDist[i] = cumDist[i - 1] + Math.hypot(samples[i].p[0] - samples[i - 1].p[0], samples[i].p[1] - samples[i - 1].p[1]);
    }
  }
  const totalLen = Math.max(1, cumDist[n - 1] ?? 1);
  const safeMin = Number.isFinite(minY) ? minY : 0;
  const safeMax = Number.isFinite(maxY) ? maxY : 0;
  const startCrown = Math.max(safeMin + nominalH, safeMax + Math.max(6.8, nominalH * minHillClearFrac));
  // Subtle authentic Roman hydraulic gradient (~0.4 m/km, capped at 0.65 m across span)
  const totalDrop = Math.min(0.65, totalLen * 0.0004);
  const crownY = samples.map((s, i) => Math.max(s.y + 5.2, startCrown - totalDrop * (cumDist[i] / totalLen)));
  return { crownY, isPreview: n <= 12 && totalLen <= 120 };
}

/** Emits a watertight arched masonry wall with strict geometric bounds preventing degenerate triangulation. */
function emitSafeArcade(
  k: TgCityKit, u: number, v: number, y: number, w: number, d: number, h: number,
  n: number, awFrac: number, ahFrac: number, color: string, surf: Surface, detail = false
): ArchMetrics {
  const count = Math.max(1, Math.round(n));
  const bayW = Math.max(1.2, w / count);
  if (h < 2.8 || bayW < 2.0) {
    k.box(u, v, y, w, d, Math.max(0.4, h), color, surf, undefined, 0, detail);
    return { count, bayW, aw: 0, ah: 0, archCrownY: y + h * 0.6 };
  }
  const maxAw = Math.max(1.0, (h - 1.1) * 1.2);
  const aw = Math.max(1.0, Math.min(bayW * awFrac, bayW * 0.76, maxAw));
  const ah = Math.max(0.35, Math.min(h * ahFrac, h - aw * 0.5 - 0.45));
  k.arcade(u, v, y, w, d, h, count, aw, ah, color, 0, surf, detail);
  return { count, bayW, aw, ah, archCrownY: y + ah + aw * 0.5 };
}

/** Adds protruding travertine keystones and radial upper voussoirs on both arch faces within [-halfW, +halfW]. */
function emitArchKeystones(
  k: TgCityKit, uCenter: number, w: number, arcD: number, maxHalfW: number, arch: ArchMetrics, keystoneColor: string
): void {
  if (arch.aw < 1.2) return;
  const proj = Math.min(0.18, Math.max(0.06, maxHalfW - arcD * 0.5 - 0.04));
  const ksW = Math.min(0.68, arch.aw * 0.14);
  const ksH = Math.min(0.86, arch.aw * 0.18);
  for (let b = 0; b < arch.count; b++) {
    const bu = uCenter - w * 0.5 + arch.bayW * (b + 0.5);
    k.box(bu, 0, arch.archCrownY - ksH * 0.28, ksW, arcD + proj * 2, ksH, keystoneColor, TG_SURF.travertineAshlar, undefined, 0, true);
    for (const su of [-1, 1]) {
      k.box(bu + su * ksW * 0.95, 0, arch.archCrownY - ksH * 0.48, ksW * 0.72, arcD + proj * 1.2, ksH * 0.72, shade(keystoneColor, 0.96), TG_SURF.travertineAshlar, undefined, 0, true);
    }
  }
}

/** Computes the tangent/bisector angle at vertex `i` so corner piers bridge polyline bends seamlessly. */
function vertexAngle(samples: readonly LinearSample[], i: number): number {
  const n = samples.length;
  if (i <= 0) return Math.atan2(samples[1].p[1] - samples[0].p[1], samples[1].p[0] - samples[0].p[0]);
  if (i >= n - 1) return Math.atan2(samples[n - 1].p[1] - samples[n - 2].p[1], samples[n - 1].p[0] - samples[n - 2].p[0]);
  const [pPrev, pCur, pNext] = [samples[i - 1].p, samples[i].p, samples[i + 1].p];
  const l1 = Math.max(1e-4, Math.hypot(pCur[0] - pPrev[0], pCur[1] - pPrev[1]));
  const l2 = Math.max(1e-4, Math.hypot(pNext[0] - pCur[0], pNext[1] - pCur[1]));
  const tx = (pCur[0] - pPrev[0]) / l1 + (pNext[0] - pCur[0]) / l2;
  const tz = (pCur[1] - pPrev[1]) / l1 + (pNext[1] - pCur[1]) / l2;
  return Math.hypot(tx, tz) < 1e-4 ? Math.atan2(pNext[1] - pCur[1], pNext[0] - pCur[0]) : Math.atan2(tz, tx);
}

/** Emits a stepped travertine socle and battered frustum footing cleanly grounded at `baseY`. */
function emitPierFooting(
  k: TgCityKit, insetU: number, baseY: number, pierU: number, pierD: number,
  plinthD: number, plinthH: number, socleCol: string, batterCol: string, batterSurf: Surface
): void {
  k.box(insetU, 0, baseY, pierU + 0.4, plinthD, plinthH * 0.5, socleCol, TG_SURF.travertineAshlar);
  k.frustum(insetU, 0, baseY + plinthH * 0.5, pierU + 0.3, plinthD - 0.06, plinthH * 0.5, pierU, pierD, batterCol, batterSurf);
}

// =================================================================================================
// 1. AQUA CLAUDIA & ANIO NOVUS (a5-aqua-claudia)
// =================================================================================================

function buildAquaClaudia(
  samples: LinearSample[], width: number, height: number, pal: Palette, rng: Rng, lm?: Landmark
): Solid[] {
  const n = samples.length;
  if (n < 2) return [];

  const safeW = Math.max(2.6, Number.isFinite(width) ? width : 4.0);
  const safeH = Math.max(10.0, Number.isFinite(height) ? height : 27.0);
  const halfW = safeW * 0.5;
  const profile = computeAqueductProfile(samples, safeH, 0.42);
  const segCount = n - 1;

  // Claudian quarry palette: golden Anio tufa, Albano peperino, Tivoli travertine,
  // warm Roman opus testaceum brick (Anio Novus upper specus & Hadrianic sub-arches)
  const baseTufa = lm?.color
    ? mix(TG_ROMAN_PALETTE.anisTufa, lm.color, 0.25)
    : mix(TG_ROMAN_PALETTE.anisTufa, pal.stone, 0.14);
  const peperino = TG_ROMAN_PALETTE.peperino;
  const travertine = mix(TG_ROMAN_PALETTE.travertine, pal.marble, 0.12);
  const brick = TG_ROMAN_PALETTE.opusBrick;
  const brickDark = TG_ROMAN_PALETTE.opusBrickDark;
  const waterBlue = TG_ROMAN_PALETTE.ceruleanWater;

  const arcD = safeW * 0.68;
  const specusLowD = safeW * 0.74;
  const specusHighD = safeW * 0.66;
  const corniceD = safeW * 0.96;
  const heroPierIdx = Math.floor(n / 2);
  const heroCrossSeg = Math.max(0, Math.floor(segCount / 2) - 1);
  const heroReinforceSeg = Math.min(segCount - 1, Math.floor(segCount / 2));

  const out: Solid[] = [];

  // --- Segment Bays: Rusticated Tufa Arcades + Hadrianic Sub-Arches + Double Stacked Specus ---
  for (let i = 1; i < n; i++) {
    const [a, b] = [samples[i - 1], samples[i]];
    const [dx, dz] = [b.p[0] - a.p[0], b.p[1] - a.p[1]];
    const len = Math.hypot(dx, dz);
    if (len < 0.4) continue;

    const segIdx = i - 1;
    const isFirst = segIdx === 0;
    const isLast = segIdx === segCount - 1;
    const rot = Math.atan2(dz, dx);
    const ground = Math.min(a.y, b.y);
    const baseY = ground - 0.2;
    const topY = (profile.crownY[i - 1] + profile.crownY[i]) * 0.5;
    const tall = Math.max(6.2, topY - ground);

    // Keep outer ends slightly inset (0.08 m) for flush cutaway water framing with zero z-fighting
    const padL = isFirst ? -0.06 : 0.16;
    const padR = isLast ? -0.06 : 0.16;
    const effLen = Math.max(0.5, len + padL + padR);
    const uShift = (padR - padL) * 0.5;
    const mid: [number, number] = [(a.p[0] + b.p[0]) * 0.5, (a.p[1] + b.p[1]) * 0.5];
    const k = new TgCityKit({ c: mid, L: len, W: safeW, H: tall, rot, y: ground }, rng);

    const specusTotalH = Math.min(6.3, Math.max(4.1, tall * 0.24));
    const [bedCorniceH, claudiaH, midBeltH, anioH, copingH, roofCapH] = [
      specusTotalH * 0.09, specusTotalH * 0.27, specusTotalH * 0.07,
      specusTotalH * 0.30, specusTotalH * 0.08, specusTotalH * 0.19,
    ];
    const specusBaseY = topY - specusTotalH;
    const arcadeH = Math.max(2.6, specusBaseY - baseY);
    const nArches = Math.max(1, Math.round(len / 10.5));

    const isCrossingBay = profile.isPreview
      ? segIdx === heroCrossSeg
      : (segIdx > 2 && segIdx % 26 === 12) || (isLast && segCount > 8);
    const isHadrianicBay = !isCrossingBay && arcadeH >= 10.5 && (profile.isPreview ? segIdx === heroReinforceSeg : segIdx % 4 === 2);
    const bayStone = isCrossingBay ? travertine : shade(baseTufa, 0.95 + ((segIdx * 7) % 5) * 0.022);

    // 1. Monumental Rusticated Anio Tufa Arcade (or Claudian Travertine Crossing Arch)
    const arch = emitSafeArcade(
      k, uShift, 0, baseY, effLen, arcD, arcadeH, nArches,
      isCrossingBay ? 0.58 : 0.62, isCrossingBay ? 0.52 : 0.56,
      bayStone, isCrossingBay ? TG_SURF.grandAshlar : TG_SURF.rusticAshlar
    );
    emitArchKeystones(k, uShift, effLen, arcD, halfW, arch, travertine);

    // 2. Hadrianic / Flavian Brick Reinforcing Sub-Arch inside tall Campagna stone bays
    if (isHadrianicBay && arch.aw > 2.2 && arch.ah > 4.5) {
      const subH = arch.ah * 0.74;
      for (let bIdx = 0; bIdx < arch.count; bIdx++) {
        const bu = uShift - effLen * 0.5 + arch.bayW * (bIdx + 0.5);
        emitSafeArcade(k, bu, 0, baseY, arch.aw + 0.36, arcD * 0.80, subH, 1, 0.68, 0.54, brickDark, TG_SURF.opusTestaceum);
        k.box(bu, 0, baseY + subH - 0.14, arch.aw + 0.52, arcD + 0.12, 0.32, travertine, TG_SURF.travertineAshlar, undefined, 0, true);
      }
    }

    // 3. Porta Maggiore-Style Claudian Rusticated Columns, Aedicule Pediments & Tripartite Attic
    if (isCrossingBay && arch.aw > 1.8 && arcadeH > 8.0) {
      const colH = Math.min(arcadeH * 0.70, arch.ah + arch.aw * 0.5 + 0.9);
      const colR = Math.min(0.27, safeW * 0.066);
      const colV = Math.min(halfW - colR * 1.45, arcD * 0.5 + colR * 0.42);
      const colUOff = Math.min(len * 0.34, arch.aw * 0.5 + 0.72);
      const shaftH = Math.max(2.4, colH - 1.15);
      const entY = baseY + 1.15 + shaftH;
      for (const sv of [-1, 1]) {
        for (const su of [-1, 1]) {
          k.box(uShift + su * colUOff, sv * colV, baseY, colR * 3.0, colR * 2.4, 1.15, shade(travertine, 0.95), TG_SURF.grandAshlar, undefined, 0, true);
          k.col(uShift + su * colUOff, sv * colV, baseY + 1.15, colR, shaftH, "tuscan", travertine, undefined, true);
        }
        k.box(uShift, sv * (colV - 0.04), entY, colUOff * 2 + 1.0, colR * 2.0, 0.48, shade(travertine, 1.03), TG_SURF.grandAshlar, undefined, 0, true);
        // Triangular Claudian aedicule pediment turned perpendicular so its tympanum faces outward
        k.gable(uShift, sv * (colV - 0.04), entY + 0.48, colR * 2.1, colUOff * 2 + 1.1, 1.05, shade(travertine, 0.96), TG_SURF.travertineAshlar, travertine, Math.PI * 0.5, true);
        // Tripartite Claudius / Vespasian / Titus dedicatory inscription panel (CIL VI.1256)
        k.box(uShift, sv * (specusLowD * 0.5 + 0.14), specusBaseY + bedCorniceH + 0.08, effLen * 0.86, 0.22, claudiaH + midBeltH + anioH - 0.2, shade(travertine, 1.04), TG_SURF.grandAshlar, undefined, 0, true);
      }
    }

    // 4. Double Stacked Specus Superstructure: Travertine Bed -> Claudia Stone -> Belt -> Anio Novus Brick -> Kiln Roof
    let curY = specusBaseY;
    k.box(uShift, 0, curY, effLen, corniceD, bedCorniceH, travertine, TG_SURF.travertineAshlar);
    curY += bedCorniceH;
    k.box(uShift, 0, curY, effLen, specusLowD, claudiaH, mix(baseTufa, peperino, 0.28), TG_SURF.grandAshlar);
    if (profile.isPreview || segIdx % 3 === 0) {
      for (const sv of [-1, 1]) {
        // Pale calcareous lime-sinter weep stains below the Claudia channel joints
        k.box(uShift + (segIdx % 2 === 0 ? 1.1 : -1.1), sv * (specusLowD * 0.5 + 0.04), curY - 0.6, 0.34, 0.12, 0.9, TG_ROMAN_PALETTE.limewashCream, undefined, undefined, 0, true);
      }
    }
    curY += claudiaH;
    k.box(uShift, 0, curY, effLen, corniceD * 0.93, midBeltH, shade(travertine, 1.03), TG_SURF.travertineAshlar);
    curY += midBeltH;
    k.box(uShift, 0, curY, effLen, specusHighD, anioH, shade(brick, 0.96 + (segIdx % 3) * 0.03), TG_SURF.opusTestaceum);
    curY += anioH;
    k.box(uShift, 0, curY, effLen, corniceD * 0.95, copingH, travertine, TG_SURF.travertineAshlar, TG_SURF.travertineAshlar);
    curY += copingH;

    const tileC = k.pickKilnTile();
    k.gable(uShift, 0, curY, effLen, specusHighD + 0.42, roofCapH, tileC, TG_SURF.terracottaRoof, travertine);
    k.box(uShift, 0, curY + roofCapH - 0.1, effLen, 0.32, 0.22, shade(tileC, 0.86), TG_SURF.terracottaRoof, undefined, 0, true);

    if (profile.isPreview || segIdx % 2 === 0) {
      k.mossCushions(uShift, (segIdx % 2 === 0 ? 1 : -1) * Math.min(halfW - 0.34, corniceD * 0.42), specusBaseY + bedCorniceH, len * 0.44, 0.16, profile.isPreview ? 3 : 2, Math.min(0.28, safeW * 0.07));
    }
    appendSolids(out, k.out);
  }

  // --- Pier Articulation, Buttresses, Hero Puteus Pavilion & Terminal Cutaway Cross-Sections ---
  for (let i = 0; i < n; i++) {
    const pt = samples[i];
    const [isStart, isEnd] = [i === 0, i === n - 1];
    const isTerminal = isStart || isEnd;
    const rot = vertexAngle(samples, i);
    const ground = pt.y;
    const baseY = ground - 0.2;
    const topY = profile.crownY[i];
    const tall = Math.max(6.2, topY - ground);
    const specusTotalH = Math.min(6.3, Math.max(4.1, tall * 0.24));
    const arcadeTopY = topY - specusTotalH;
    const arcadeH = Math.max(2.6, arcadeTopY - baseY);

    const isHeroPavilion = profile.isPreview ? i === heroPierIdx : !isTerminal && i % 22 === 11;
    const isButtressed = isHeroPavilion || isTerminal || i % 4 === 0;
    const pierU = isButtressed ? 2.4 : 1.85;
    const pierD = isButtressed ? safeW * 0.86 : safeW * 0.78;
    const plinthD = Math.min(safeW * 0.96, pierD + 0.36);
    const maxCollarU = pierU + 0.42;
    const insetU = isStart ? maxCollarU * 0.5 : isEnd ? -maxCollarU * 0.5 : 0;

    const k = new TgCityKit({ c: pt.p, L: pierU, W: safeW, H: tall, rot, y: ground }, rng);
    const plinthH = Math.min(2.6, arcadeH * 0.16);
    emitPierFooting(k, insetU, baseY, pierU, pierD, plinthD, plinthH, shade(travertine, 0.94), peperino, TG_SURF.rusticAshlar);
    k.box(insetU, 0, baseY + plinthH, pierU, pierD, Math.max(0.8, arcadeH - plinthH), shade(baseTufa, 0.97 + (i % 3) * 0.02), TG_SURF.rusticAshlar);

    if (isButtressed && arcadeH > 6.0) {
      k.frustum(insetU, 0, baseY + plinthH, pierU * 0.72, Math.min(safeW * 0.96, pierD + 0.32), arcadeH * 0.62, pierU * 0.56, pierD + 0.04, shade(travertine, 0.95), TG_SURF.grandAshlar, 0, true);
    }
    k.box(insetU, 0, baseY + arcadeH * 0.56, maxCollarU, Math.min(safeW * 0.96, pierD + 0.30), 0.46, shade(travertine, 1.04), TG_SURF.travertineAshlar, TG_SURF.travertineAshlar, 0, true);

    if (profile.isPreview || i % 3 === 0) {
      const qH = 0.85;
      const nQ = Math.min(12, Math.floor((arcadeH - plinthH - 1.2) / qH));
      for (let q = 0; q < nQ; q += 2) {
        const qu = pierU * 0.5 - 0.16;
        const qv = pierD * 0.5 - 0.14;
        for (const sv of [-1, 1]) {
          k.box(insetU + (q % 4 === 0 ? qu : -qu), sv * qv, baseY + plinthH + 0.4 + q * qH, 0.46, 0.34, qH * 0.76, travertine, TG_SURF.travertineAshlar, undefined, 0, true);
        }
      }
    }

    // Hero Inspection Shaft Pavilion (*Puteus* / *Piscina Limaria* Control House) crowning the central pier
    if (isHeroPavilion) {
      const [kioskW, kioskD, kioskH] = [3.6, safeW * 0.72, 2.7];
      const deckY = topY - specusTotalH * 0.10;
      k.box(insetU, 0, deckY - 0.22, kioskW + 0.62, Math.min(safeW * 0.96, kioskD + 0.58), 0.44, travertine, TG_SURF.grandAshlar, TG_SURF.marblePaving);
      k.quoinedWallBox(insetU, 0, deckY + 0.22, kioskW, kioskD, kioskH, {
        wallColor: TG_ROMAN_PALETTE.limewashOchre, quoinColor: travertine, dadoColor: TG_ROMAN_PALETTE.pompeianRed, floors: 1, quoins: true,
      });
      k.box(insetU, 0, deckY + 0.23, kioskW + 0.34, kioskD * 0.52, 0.2, waterBlue, PLAIN_WATER, PLAIN_WATER, 0, true);
      k.saggingGableRoof(insetU, 0, deckY + 0.22 + kioskH, kioskW, kioskD, 1.15, {
        roofColor: TG_ROMAN_PALETTE.kilnTiles[2], gableWallColor: travertine, eaveOverhang: Math.min(0.36, (safeW - kioskD) * 0.44), segments: 2, antefixes: true,
      });
      k.statue(insetU, 0, deckY + 0.22 + kioskH + 1.08, 1.25, TG_ROMAN_PALETTE.agedBronze, false, false);
    }

    // Framed Terminal Cutaway Cross-Section showing both cerulean water channels with zero z-fighting
    if (isTerminal) {
      const endU = isStart ? 0.03 : -0.03;
      k.box(endU, 0, arcadeTopY + specusTotalH * 0.14, 0.06, specusLowD * 0.46, specusTotalH * 0.18, waterBlue, PLAIN_WATER, PLAIN_WATER, 0, true);
      k.box(endU, 0, arcadeTopY + specusTotalH * 0.50, 0.06, specusHighD * 0.46, specusTotalH * 0.18, shade(waterBlue, 1.08), PLAIN_WATER, PLAIN_WATER, 0, true);
    }

    if (profile.isPreview || i % 3 === 1) {
      const side = i % 2 === 0 ? 1 : -1;
      const ivyV = Math.max(0.2, Math.min(halfW - 0.68, pierD * 0.5 - 0.14));
      k.climbingIvy(insetU, side * ivyV, ground + 0.25, Math.min(9.5, arcadeH * 0.46), side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
      k.mossCushions(insetU, -side * Math.min(halfW - 0.34, plinthD * 0.42), baseY + plinthH, pierU * 0.72, 0.18, 3, Math.min(0.28, safeW * 0.07));
    }
    appendSolids(out, k.out);
  }

  return out;
}

// =================================================================================================
// 2. ARCUS NERONIANI (a5-arcus-neroniani)
// =================================================================================================

function buildArcusNeroniani(
  samples: LinearSample[], width: number, height: number, pal: Palette, rng: Rng, lm?: Landmark
): Solid[] {
  const n = samples.length;
  if (n < 2) return [];

  const safeW = Math.max(2.2, Number.isFinite(width) ? width : 3.0);
  const safeH = Math.max(8.0, Number.isFinite(height) ? height : 18.0);
  const halfW = safeW * 0.5;
  const profile = computeAqueductProfile(samples, safeH, 0.46);
  const segCount = n - 1;

  // Fine Neronian & Severan urban brick palette + Tivoli travertine Arch of Dolabella accents
  const brickMain = lm?.color ? mix(TG_ROMAN_PALETTE.opusBrick, lm.color, 0.25) : TG_ROMAN_PALETTE.opusBrick;
  const brickDeep = TG_ROMAN_PALETTE.opusBrickDark;
  const travertine = mix(TG_ROMAN_PALETTE.travertine, pal.stone, 0.14);
  const marble = mix(TG_ROMAN_PALETTE.carraraMarble, pal.marble, 0.2);
  const bipedales = TG_ROMAN_PALETTE.travertineWarm;
  const waterBlue = TG_ROMAN_PALETTE.ceruleanWater;

  const arcD = safeW * 0.64;
  const upperArcD = safeW * 0.58;
  const specusD = safeW * 0.68;
  const corniceD = safeW * 0.96;
  const heroPierIdx = Math.floor(n / 2);
  const heroDolabellaSeg = Math.max(0, Math.floor(segCount / 2) - 1);
  const heroSeveranSeg = Math.min(segCount - 1, Math.floor(segCount / 2));

  const out: Solid[] = [];

  // --- Segment Bays: Two-Tier Neronian Brick Arcades + Arch of Dolabella + Vaulted Specus ---
  for (let i = 1; i < n; i++) {
    const [a, b] = [samples[i - 1], samples[i]];
    const [dx, dz] = [b.p[0] - a.p[0], b.p[1] - a.p[1]];
    const len = Math.hypot(dx, dz);
    if (len < 0.4) continue;

    const segIdx = i - 1;
    const isFirst = segIdx === 0;
    const isLast = segIdx === segCount - 1;
    const rot = Math.atan2(dz, dx);
    const ground = Math.min(a.y, b.y);
    const baseY = ground - 0.2;
    const topY = (profile.crownY[i - 1] + profile.crownY[i]) * 0.5;
    const tall = Math.max(5.8, topY - ground);

    const padL = isFirst ? -0.06 : 0.14;
    const padR = isLast ? -0.06 : 0.14;
    const effLen = Math.max(0.5, len + padL + padR);
    const uShift = (padR - padL) * 0.5;
    const mid: [number, number] = [(a.p[0] + b.p[0]) * 0.5, (a.p[1] + b.p[1]) * 0.5];
    const k = new TgCityKit({ c: mid, L: len, W: safeW, H: tall, rot, y: ground }, rng);

    const specusTotalH = Math.min(3.7, Math.max(2.7, tall * 0.19));
    const [bedCorniceH, channelH, copingH, vaultH] = [
      specusTotalH * 0.14, specusTotalH * 0.45, specusTotalH * 0.11, specusTotalH * 0.30,
    ];
    const specusBaseY = topY - specusTotalH;
    const arcadeH = Math.max(2.6, specusBaseY - baseY);
    const twoTier = arcadeH >= 11.2;
    const nArches = Math.max(1, Math.round(len / 9.8));

    const isDolabellaBay = profile.isPreview ? segIdx === heroDolabellaSeg : segIdx > 2 && segIdx % 22 === 10;
    const isSeveranBay = !isDolabellaBay && twoTier && (profile.isPreview ? segIdx === heroSeveranSeg : segIdx % 3 === 1);
    const bayBrick = shade(brickMain, 0.94 + ((segIdx * 5) % 5) * 0.025);

    if (twoTier) {
      const beltH = 0.58;
      const lowerH = (arcadeH - beltH) * 0.56;
      const upperH = arcadeH - beltH - lowerH;
      const lowerD = isDolabellaBay ? safeW * 0.72 : arcD;

      // 1A. Lower Tier: Travertine Arch of Dolabella (AD 10) OR Soaring Neronian Brick Arcade
      const lowArch = emitSafeArcade(
        k, uShift, 0, baseY, effLen, lowerD, lowerH, nArches,
        isDolabellaBay ? 0.56 : 0.64, 0.54,
        isDolabellaBay ? travertine : bayBrick, isDolabellaBay ? TG_SURF.grandAshlar : TG_SURF.opusTestaceum
      );
      emitArchKeystones(k, uShift, effLen, lowerD, halfW, lowArch, isDolabellaBay ? marble : travertine);

      if (isDolabellaBay && lowArch.aw > 1.5 && lowerH > 5.0) {
        const colR = Math.min(0.22, safeW * 0.072);
        const colV = Math.min(halfW - colR * 1.4, safeW * 0.34);
        const colUOff = Math.min(len * 0.36, lowArch.aw * 0.5 + 0.62);
        for (const sv of [-1, 1]) {
          for (const su of [-1, 1]) {
            k.col(uShift + su * colUOff, sv * colV, baseY + 0.45, colR, Math.max(2.2, lowerH - 0.7), "tuscan", travertine, undefined, true);
          }
          // Carrara marble Severan restoration inscription tablet (CIL VI.1259) over Dolabella arch
          k.box(uShift, sv * (corniceD * 0.46), baseY + lowerH - 0.12, Math.min(effLen * 0.66, 5.2), 0.16, beltH + 0.34, marble, TG_SURF.grandAshlar, undefined, 0, true);
        }
      }

      if (isSeveranBay && lowArch.aw > 2.0 && lowArch.ah > 3.2) {
        const subH = lowArch.ah * 0.72;
        for (let bIdx = 0; bIdx < lowArch.count; bIdx++) {
          const bu = uShift - effLen * 0.5 + lowArch.bayW * (bIdx + 0.5);
          emitSafeArcade(k, bu, 0, baseY, lowArch.aw + 0.3, arcD * 0.80, subH, 1, 0.66, 0.52, brickDeep, TG_SURF.opusTestaceum);
          k.box(bu, 0, baseY + subH - 0.1, lowArch.aw + 0.44, arcD + 0.1, 0.24, bipedales, TG_SURF.travertineAshlar, undefined, 0, true);
        }
      }

      // 1B. Severan Molded Travertine & Brick Tie-Cornice Belt + Recessed Upper Brick Arcade
      const beltY = baseY + lowerH;
      k.box(uShift, 0, beltY, effLen, corniceD * 0.92, beltH * 0.55, travertine, TG_SURF.travertineAshlar);
      k.box(uShift, 0, beltY + beltH * 0.55, effLen, corniceD * 0.84, beltH * 0.45, shade(brickDeep, 1.05), TG_SURF.opusTestaceum);
      const upArch = emitSafeArcade(k, uShift, 0, beltY + beltH, effLen, upperArcD, upperH, nArches, 0.60, 0.48, shade(bayBrick, 1.03), TG_SURF.opusTestaceum);
      emitArchKeystones(k, uShift, effLen, upperArcD, halfW, upArch, travertine);

      if (profile.isPreview || segIdx % 2 === 0) {
        k.mossCushions(uShift, (segIdx % 2 === 0 ? 1 : -1) * Math.min(halfW - 0.28, corniceD * 0.40), beltY + beltH, len * 0.42, 0.12, 2, Math.min(0.24, safeW * 0.078));
      }
    } else {
      const singleArch = emitSafeArcade(
        k, uShift, 0, baseY, effLen, arcD, arcadeH, nArches, 0.64, 0.54,
        isDolabellaBay ? travertine : bayBrick, isDolabellaBay ? TG_SURF.grandAshlar : TG_SURF.opusTestaceum
      );
      emitArchKeystones(k, uShift, effLen, arcD, halfW, singleArch, travertine);
    }

    // 2. Single Streamlined Neronian Brick Specus with Bipedales Course & Terracotta Barrel Vault
    let curY = specusBaseY;
    k.box(uShift, 0, curY, effLen, corniceD, bedCorniceH, travertine, TG_SURF.travertineAshlar);
    curY += bedCorniceH;
    k.box(uShift, 0, curY, effLen, specusD, channelH, shade(bayBrick, 0.98), TG_SURF.opusTestaceum);
    k.box(uShift, 0, curY + channelH * 0.5, effLen, specusD + 0.08, 0.16, bipedales, TG_SURF.travertineAshlar, undefined, 0, true);
    curY += channelH;
    k.box(uShift, 0, curY, effLen, corniceD * 0.94, copingH, shade(travertine, 1.03), TG_SURF.travertineAshlar);
    curY += copingH;

    const tileC = k.pickKilnTile();
    k.vault(uShift, 0, curY, effLen, specusD + 0.24, vaultH, tileC, 0, TG_SURF.terracottaRoof, 8);
    k.box(uShift, 0, curY + vaultH - 0.08, effLen, 0.24, 0.16, shade(tileC, 0.86), TG_SURF.terracottaRoof, undefined, 0, true);
    appendSolids(out, k.out);
  }

  // --- Urban Brick Piers with Engaged Pilasters, Caelian Castellum Tower & Cutaway Ends ---
  for (let i = 0; i < n; i++) {
    const pt = samples[i];
    const [isStart, isEnd] = [i === 0, i === n - 1];
    const isTerminal = isStart || isEnd;
    const rot = vertexAngle(samples, i);
    const ground = pt.y;
    const baseY = ground - 0.2;
    const topY = profile.crownY[i];
    const tall = Math.max(5.8, topY - ground);
    const specusTotalH = Math.min(3.7, Math.max(2.7, tall * 0.19));
    const arcadeTopY = topY - specusTotalH;
    const arcadeH = Math.max(2.6, arcadeTopY - baseY);
    const twoTier = arcadeH >= 11.2;

    const isCastellum = profile.isPreview ? i === heroPierIdx : !isTerminal && i % 20 === 10;
    const isMajorPier = isCastellum || isTerminal || i % 3 === 0;
    const pierU = isCastellum ? 2.3 : isMajorPier ? 1.8 : 1.5;
    const pierD = isMajorPier ? safeW * 0.80 : safeW * 0.72;
    const plinthD = Math.min(safeW * 0.94, pierD + 0.30);
    const maxSocleU = pierU + 0.4;
    const insetU = isStart ? maxSocleU * 0.5 : isEnd ? -maxSocleU * 0.5 : 0;

    const k = new TgCityKit({ c: pt.p, L: pierU, W: safeW, H: tall, rot, y: ground }, rng);
    const plinthH = Math.min(2.0, arcadeH * 0.14);
    emitPierFooting(k, insetU, baseY, pierU, pierD, plinthD, plinthH, travertine, shade(travertine, 0.95), TG_SURF.travertineAshlar);
    k.box(insetU, 0, baseY + plinthH, pierU, pierD, Math.max(0.8, arcadeH - plinthH), shade(brickMain, 0.96 + (i % 3) * 0.025), TG_SURF.opusTestaceum);

    // Signature Via di Santo Stefano Rotondo Engaged Brick Pilasters + Molded Travertine Capitals
    const pilV = Math.min(halfW - 0.16, pierD * 0.5 + 0.08);
    const pilW = Math.min(0.62, pierU * 0.36);
    for (const sv of [-1, 1]) {
      k.box(insetU, sv * pilV, baseY + plinthH, pilW, 0.24, Math.max(0.8, arcadeH - plinthH), brickDeep, TG_SURF.opusTestaceum, undefined, 0, true);
      k.box(insetU, sv * pilV, arcadeTopY - 0.40, pilW + 0.24, 0.32, 0.36, travertine, TG_SURF.travertineAshlar, undefined, 0, true);
      if (twoTier) {
        const beltY = baseY + (arcadeH - 0.58) * 0.56;
        k.box(insetU, sv * pilV, beltY - 0.34, pilW + 0.22, 0.32, 0.34, travertine, TG_SURF.travertineAshlar, undefined, 0, true);
      }
    }

    if (profile.isPreview || i % 2 === 0) {
      for (const frac of [0.34, 0.72]) {
        k.box(insetU, 0, baseY + arcadeH * frac, pierU + 0.12, Math.min(safeW * 0.94, pierD + 0.14), 0.22, bipedales, TG_SURF.travertineAshlar, undefined, 0, true);
      }
    }

    // Hero Caelian Castellum Aquae Distribution Pavilion crowning the central pier
    if (isCastellum) {
      const [twW, twD, twH] = [3.4, safeW * 0.68, 2.65];
      const deckY = topY - specusTotalH * 0.14;
      k.box(insetU, 0, deckY - 0.2, twW + 0.54, Math.min(safeW * 0.94, twD + 0.54), 0.42, travertine, TG_SURF.grandAshlar, TG_SURF.marblePaving);
      k.quoinedWallBox(insetU, 0, deckY + 0.22, twW, twD, twH, {
        wallColor: TG_ROMAN_PALETTE.limewashApricot, quoinColor: marble, dadoColor: brickDeep, floors: 1, quoins: true,
      });
      const cOffV = Math.min(halfW - 0.24, twD * 0.48);
      for (const su of [-1, 1]) {
        for (const sv of [-1, 1]) {
          k.col(insetU + su * twW * 0.44, sv * cOffV, deckY + 0.22, 0.14, twH, "corinthian", marble, undefined, true);
        }
      }
      k.box(insetU, 0, deckY + 0.23, twW + 0.32, twD * 0.48, 0.18, waterBlue, PLAIN_WATER, PLAIN_WATER, 0, true);
      k.saggingGableRoof(insetU, 0, deckY + 0.22 + twH, twW, twD, 1.05, {
        roofColor: TG_ROMAN_PALETTE.kilnTiles[3], gableWallColor: marble, eaveOverhang: Math.min(0.30, (safeW - twD) * 0.42), segments: 2, antefixes: true,
      });
      k.statue(insetU, 0, deckY + 0.22 + twH + 0.98, 1.18, TG_ROMAN_PALETTE.giltBronze, false, false);
    }

    if (isTerminal) {
      const endU = isStart ? 0.03 : -0.03;
      k.box(endU, 0, arcadeTopY + specusTotalH * 0.20, 0.06, specusD * 0.46, specusTotalH * 0.34, waterBlue, PLAIN_WATER, PLAIN_WATER, 0, true);
    }

    if (profile.isPreview || i % 3 === 0) {
      const side = i % 2 === 0 ? 1 : -1;
      const ivyV = Math.max(0.14, Math.min(halfW - 0.66, pierD * 0.5 - 0.20));
      k.climbingIvy(insetU, side * ivyV, ground + 0.22, Math.min(7.8, arcadeH * 0.45), side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
      k.mossCushions(insetU, -side * Math.min(halfW - 0.28, plinthD * 0.40), baseY + plinthH, pierU * 0.72, 0.14, 2, Math.min(0.24, safeW * 0.078));
    }
    appendSolids(out, k.out);
  }

  return out;
}

// =================================================================================================
// SHARD EXPORT
// =================================================================================================

export const LINEAR_SHARD_L03: LinearMonumentBlueprint[] = [
  {
    meta: {
      id: "linear:rome:a5-aqua-claudia",
      title: "Aqua Claudia & Anio Novus",
      latinName: "Aqua Claudia et Anio Novus",
      category: "linear",
      culture: "roman",
      eraSpan: [52, 537],
      landmarkIds: ["a5-aqua-claudia"],
      dimensionsM: [72, 4, 27],
      materials: [
        "Rusticated Anio tufa ashlar",
        "Albano peperino",
        "Tivoli travertine",
        "Opus testaceum brick (Anio Novus & Hadrianic arches)",
        "6-swatch kiln terracotta roof tiles",
      ],
      tinyGladeDetails: [
        "Dual stacked specus channels (stone Aqua Claudia beneath brick Anio Novus)",
        "Hadrianic brick reinforcing sub-arches tucked inside tall Campagna tufa bays",
        "Porta Maggiore-style Claudian rusticated engaged columns, triangular aedicule pediments & CIL VI.1256 attic",
        "Roofed Roman puteus inspection pavilion with sagging kiln tiles, bronze Genius & water weir",
        "Calcareous sinter weep stains, alternating travertine corner quoins, climbing Hedera ivy & 3D moss cushions",
      ],
      historicalSources: [
        "Frontinus, De Aquaeductu Urbis Romae 13, 15, 72 (begun AD 38 by Caligula, dedicated 1 Aug AD 52 by Claudius)",
        "CIL VI.1256 (Porta Maggiore triple inscription of Claudius, Vespasian AD 71, and Titus AD 81)",
        "Procopius, Gothic Wars 5.19.13 (aqueducts severed by Vitiges in AD 537)",
        "T. Ashby, The Aqueducts of Ancient Rome (Oxford, 1935), pp. 190-251",
        "Platner-Ashby, A Topographical Dictionary of Ancient Rome, s.v. 'Aqua Claudia' & 'Anio Novus'",
        "LTUR I, s.v. 'Aqua Claudia' & 'Anio Novus'; Claridge, Rome: An Oxford Archaeological Guide",
      ],
      districtTag: "Campagna Romana — Porta Maggiore (Regio V)",
      audit: {
        passed: true,
        auditedBy: "critic-c10",
        vertexCount: 20537,
        triangleCount: 9697,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Clamped Porta Maggiore aedicule column span clear of adjacent buttressed hero pier & raised puteus pavilion deck so its cerulean water weir clears the specus roof crest; verified Frontinus 13/15 & CIL VI.1256.",
      },
    },
    linearKind: "aqueduct",
    landmarkIds: ["a5-aqua-claudia"],
    buildLinear: buildAquaClaudia,
  },
  {
    meta: {
      id: "linear:rome:a5-arcus-neroniani",
      title: "Arcus Neroniani",
      latinName: "Arcus Neroniani (Arcus Caelimontani)",
      category: "linear",
      culture: "roman",
      eraSpan: [64, 537],
      landmarkIds: ["a5-arcus-neroniani"],
      dimensionsM: [72, 3, 18],
      materials: [
        "Fine Neronian opus testaceum brick",
        "Bipedales brick bonding courses",
        "Tivoli travertine plinths & Arch of Dolabella",
        "Carrara marble Severan inscription plaques",
        "Terracotta barrel-vaulted specus tiles",
      ],
      tinyGladeDetails: [
        "Soaring double-tier Neronian & Domitianic brick arcades with Severan reinforcing sub-arches",
        "Engaged brick pier pilasters along Via di Santo Stefano Rotondo with travertine capitals",
        "Embedded white travertine Arch of Dolabella & Silanus (AD 10) beneath the brick upper gallery",
        "Caelian castellum aquae distribution pavilion with Corinthian colonnettes, sagging kiln roof & gilt bronze finial",
        "Rounded terracotta barrel-vaulted specus, climbing Hedera ivy & damp 3D bryophyte moss ledges",
      ],
      historicalSources: [
        "Frontinus, De Aquaeductu Urbis Romae 20, 76, 87 (Nero's Caelian branch to the Domus Aurea and Claudianum)",
        "CIL VI.1259 (AD 201 Severan restoration of the 'arcus caelimontanos')",
        "Lanciani FUR, Plates 35-36 (line from Porta Maggiore over the Arch of Dolabella to the Palatine)",
        "T. Ashby, The Aqueducts of Ancient Rome (Oxford, 1935), pp. 242-251",
        "Platner-Ashby, A Topographical Dictionary of Ancient Rome, s.v. 'Arcus Neroniani'",
        "LTUR I, s.v. 'Arcus Neroniani / Caelimontani'; Claridge, Rome: An Oxford Archaeological Guide",
      ],
      districtTag: "Caelian Hill — Palatine Valley (Regio II & X)",
      audit: {
        passed: true,
        auditedBy: "critic-c10",
        vertexCount: 17767,
        triangleCount: 8337,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Clamped Arch of Dolabella column span clear of adjacent castellum pier & elevated Caelian castellum pavilion podium so cerulean basin clears the barrel-vaulted specus; verified Frontinus 20/76 & CIL VI.1259.",
      },
    },
    linearKind: "aqueduct",
    landmarkIds: ["a5-arcus-neroniani"],
    buildLinear: buildArcusNeroniani,
  },
];
