// Central Tiny Glade Art Database — Rome Monument Shard m41
// Area Sacra di Largo di Torre Argentina (Campus Martius):
//   1. a4-temple-a — Largo Argentina Temple A (Templum Iuturnae, 241 BCE)
//   2. a4-temple-b — Largo Argentina Temple B (Aedes Fortunae Huiusce Diei, 101 BCE)
//   3. a4-temple-c — Largo Argentina Temple C (Templum Feroniae, ca. 290 BCE)

import { TG_ROMAN_PALETTE, TG_SURF, TgCityKit } from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { mix, shade, type Solid } from "@/worlds/cities/engine/solids";

function addPedimentTrimAndAcroteria(
  k: TgCityKit, u: number, entY: number, entH: number, roofL: number, roofW: number, roofH: number,
  marble: string, trimColor: string, acroteriaColor: string, eaveOverhang = 0.4
): void {
  const baseY = entY + entH;
  for (const su of [-1, 1]) {
    const faceU = u + su * (roofL * 0.5 + eaveOverhang);
    k.box(faceU, 0, baseY - 0.04, 0.24, roofW * 0.92, 0.2, shade(marble, 1.03), TG_SURF.travertineAshlar, undefined, 0, true);
    k.box(faceU + su * 0.08, 0, baseY + 0.16, 0.18, roofW * 0.52, roofH * 0.42, trimColor, undefined, undefined, 0, true);
    const acroU = u + su * (roofL * 0.5 + eaveOverhang - 0.12);
    for (const sv of [-1, 1]) {
      const av = sv * (roofW * 0.5 + 0.2);
      k.box(acroU, av, baseY, 0.46, 0.46, 0.36, marble, TG_SURF.travertineAshlar, undefined, 0, true);
      k.cyl(acroU, av, baseY + 0.36, 0.2, 0.78, acroteriaColor, 7, 0.05, undefined, undefined, true);
    }
    k.box(acroU, 0, baseY + roofH - 0.08, 0.5, 0.58, 0.34, marble, TG_SURF.travertineAshlar, undefined, 0, true);
    k.cyl(acroU, 0, baseY + roofH + 0.26, 0.24, 0.92, acroteriaColor, 8, 0.06, undefined, undefined, true);
  }
}

function addSanctuaryPortal(
  k: TgCityKit, portalU: number, colY: number, cellaW: number, cellaH: number,
  frameColor: string, doorColor: string, lintelColor: string, mosaicThreshold: boolean
): void {
  const doorW = Math.min(2.6, cellaW * 0.34);
  const doorH = cellaH * 0.67;
  if (mosaicThreshold) {
    k.box(portalU + 0.65, 0, colY, 1.25, doorW + 1.2, 0.08, frameColor, undefined, TG_SURF.opusSectileSquare, 0, true);
  }
  k.box(portalU + 0.14, 0, colY, 0.34, doorW + 0.88, doorH + 0.5, frameColor, TG_SURF.travertineAshlar, undefined, 0, true);
  k.box(portalU + 0.18, 0, colY + 0.08, 0.22, doorW, doorH, doorColor, TG_SURF.timberGrain, undefined, 0, true);
  k.box(portalU + 0.24, 0, colY + doorH + 0.44, 0.58, doorW + 1.38, 0.3, lintelColor, TG_SURF.travertineAshlar, undefined, 0, true);
  k.statue(portalU + 0.68, 0, colY, Math.min(2.45, doorH * 0.54), TG_ROMAN_PALETTE.giltBronze, false, true);
}

// =================================================================================================
// 1. LARGO ARGENTINA TEMPLE A — TEMPLUM IUTURNAE (241 BCE)
// =================================================================================================

function buildLargoArgentinaTempleA(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(4, ctx.p.L);
  const W = Math.max(4, ctx.p.W);
  const H = Math.max(4, ctx.p.H);
  const y = ctx.p.y;

  const tufa = TG_ROMAN_PALETTE.anisTufa;
  const tufaWarm = mix(tufa, TG_ROMAN_PALETTE.travertineWarm, 0.36);
  const travertine = TG_ROMAN_PALETTE.travertine;
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const colPaint = mix(TG_ROMAN_PALETTE.pompeianRed, tufa, 0.35);
  const roofTile = TG_ROMAN_PALETTE.kilnTiles[1];

  // 1. Domitianic travertine precinct slab grounded cleanly at y
  k.box(0, 0, y, L - 0.12, W - 0.12, 0.14, shade(travertine, 0.95), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  const paveY = y + 0.14;

  // 2. High molded Republican tufa podium with frontal stairs & parotid bronze statues
  const apronD = L * 0.14;
  const podL = Math.max(L * 0.5, L - apronD - Math.min(1.6, L * 0.08));
  const podW = Math.max(W * 0.6, W - Math.min(1.8, W * 0.12));
  const podU = -apronD * 0.5 + Math.min(0.35, L * 0.015);
  const podH = Math.min(3.35, H * 0.21);
  const { topY, stairDepth } = k.steppedPodium(podU, 0, paveY, podL, podW, podH, {
    stoneColor: tufaWarm,
    marbleColor: travertine,
    frontStairs: true,
    stairWidthFrac: 0.72,
    parotidStatues: true,
  });

  const platL = Math.max(2.5, podL - stairDepth);
  const platU = podU - stairDepth * 0.5;
  k.box(platU, 0, paveY + podH * 0.48, platL + 0.24, podW + 0.24, 0.22, travertine, TG_SURF.travertineAshlar, undefined, 0, true);

  // 3. Eastern sacred forecourt: Republican sacrificial altar (ara) + twin Juturna spring basins
  const altarU = podU + podL * 0.5 + apronD * 0.48;
  const altarD = Math.min(1.75, apronD * 0.42);
  const altarW = Math.min(2.7, W * 0.16);
  k.box(altarU, 0, paveY, altarD, altarW, 0.28, shade(tufa, 0.92), TG_SURF.travertineAshlar, undefined, 0, true);
  k.box(altarU, 0, paveY + 0.28, altarD * 0.76, altarW * 0.78, 0.88, travertine, TG_SURF.grandAshlar, undefined, 0, true);
  k.box(altarU, 0, paveY + 1.16, altarD * 0.9, altarW * 0.92, 0.2, marble, undefined, TG_SURF.marblePaving, 0, true);
  k.cyl(altarU, 0, paveY + 1.36, 0.34, 0.24, TG_ROMAN_PALETTE.agedBronze, 10, 0.44, undefined, undefined, true);
  for (const sv of [-1, 1]) {
    k.cyl(altarU, sv * (altarW * 0.36), paveY + 1.36, 0.16, 0.24, marble, 8, 0.14, undefined, undefined, true);
    const basinV = sv * Math.min(W * 0.25, W * 0.5 - 2.3);
    const basinL = Math.min(1.55, apronD * 0.38);
    const basinW = Math.min(2.0, W * 0.12);
    if (Math.abs(basinV) > altarW * 0.5 + basinW * 0.55) {
      k.box(altarU, basinV, paveY, basinL, basinW, 0.46, travertine, TG_SURF.travertineAshlar, undefined, 0, true);
      k.box(altarU, basinV, paveY + 0.36, basinL - 0.32, basinW - 0.32, 0.14, TG_ROMAN_PALETTE.ceruleanWater, undefined, undefined, 0, true);
      k.mossCushions(altarU, basinV, paveY + 0.48, basinL * 0.65, basinW * 0.65, 3, 0.22);
    }
  }

  // 4. Two-step stylobate & 6x9 hexastyle peripteral Tuscan colonnade
  const stylaL = Math.max(2.2, platL - 0.3);
  const stylaW = Math.max(2.6, podW - 0.3);
  k.box(platU, 0, topY, stylaL, stylaW, 0.34, travertine, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  const colY = topY + 0.34;
  const colH = Math.max(2.4, H * 0.46);
  const colR = Math.min(0.46, W * 0.027);
  const colColor = mix(travertine, tufa, 0.28);

  const uColF = platU + stylaL * 0.5 - colR * 1.45;
  const uColB = platU - stylaL * 0.5 + colR * 1.45;
  const vColSide = stylaW * 0.5 - colR * 1.45;

  k.colRow(uColF, -vColSide, uColF, vColSide, 6, colY, colH, colR, "tuscan", colColor, colPaint);
  k.colRow(uColB, -vColSide, uColB, vColSide, 6, colY, colH, colR, "tuscan", colColor, colPaint);
  const nFlank = 9;
  for (let i = 1; i < nFlank - 1; i++) {
    const uPos = uColB + ((uColF - uColB) * i) / Math.max(1, nFlank - 1);
    k.col(uPos, -vColSide, colY, colR, colH, "tuscan", colColor, colPaint);
    k.col(uPos, vColSide, colY, colR, colH, "tuscan", colColor, colPaint);
  }
  const pronaosU = uColF - (uColF - uColB) * 0.21;
  k.col(pronaosU, -vColSide * 0.44, colY, colR * 0.94, colH, "tuscan", colColor, colPaint);
  k.col(pronaosU, vColSide * 0.44, colY, colR * 0.94, colH, "tuscan", colColor, colPaint);

  // 5. Quoined tufa cella + rear cult apse (echoing San Nicola dei Cesarini inside the colonnade)
  const cellaL = Math.max(1.8, (uColF - uColB) * 0.55);
  const cellaW = Math.max(1.8, stylaW * 0.54);
  const cellaU = uColB + (uColF - uColB) * 0.42;
  const cellaH = colH * 0.95;

  k.quoinedWallBox(cellaU, 0, colY, cellaL, cellaW, cellaH, {
    wallColor: tufaWarm, quoinColor: travertine, dadoColor: TG_ROMAN_PALETTE.pompeianRed,
    surf: TG_SURF.grandAshlar, floors: 2, quoins: true,
  });
  const apseR = Math.min(cellaW * 0.29, (cellaU - cellaL * 0.5 - uColB) * 0.72);
  if (apseR > 0.65) {
    const apseU = cellaU - cellaL * 0.5;
    k.cyl(apseU, 0, colY, apseR, cellaH * 0.78, tufa, 16, apseR, TG_SURF.opusTestaceum);
    k.dome(apseU, 0, colY + cellaH * 0.78, apseR + 0.08, apseR * 0.55, roofTile, 16, TG_SURF.terracottaRoof);
  }
  addSanctuaryPortal(k, cellaU + cellaL * 0.5, colY, cellaW, cellaH, travertine, TG_ROMAN_PALETTE.darkTimber, marble, false);

  // 6. Classical Tuscan entablature & sagging 6-swatch terracotta roof with naval acroteria
  const entY = colY + colH;
  const entH = Math.min(1.6, H * 0.105);
  const roofL = Math.max(2.0, stylaL - 0.12);
  const roofW = Math.max(2.4, stylaW - 0.12);

  k.box(platU, 0, entY, roofL, roofW, entH * 0.42, travertine, TG_SURF.grandAshlar);
  k.box(platU, 0, entY + entH * 0.42, roofL + 0.14, roofW + 0.14, entH * 0.34, mix(tufaWarm, TG_ROMAN_PALETTE.pompeianOchre, 0.28));
  k.box(platU, 0, entY + entH * 0.76, roofL + 0.62, roofW + 0.62, entH * 0.24, shade(travertine, 1.05), TG_SURF.travertineAshlar);

  const roofH = Math.max(1.2, Math.min(3.4, H - (entY - y) - entH));
  k.saggingGableRoof(platU, 0, entY + entH, roofL, roofW, roofH, {
    roofColor: roofTile, gableWallColor: travertine, sagAmount: 0.22, eaveOverhang: 0.4, segments: 3, antefixes: true,
  });
  addPedimentTrimAndAcroteria(k, platU, entY, entH, roofL, roofW, roofH, travertine, mix(tufa, TG_ROMAN_PALETTE.pompeianRed, 0.32), TG_ROMAN_PALETTE.giltBronze);

  // 7. Tiny Glade cozy storytelling: exterior plinth moss, climbing ivy & flanking cypresses
  k.mossCushions(platU - platL * 0.3, -(podW * 0.5 + 0.14), paveY + podH * 0.18 + 0.04, 2.4, 0.18, 4, 0.26);
  k.mossCushions(platU + platL * 0.18, podW * 0.5 + 0.14, paveY + podH * 0.18 + 0.04, 2.0, 0.18, 4, 0.25);
  k.climbingIvy(platU - platL * 0.32, -podW * 0.5 - 0.04, paveY + 0.25, podH * 0.92, -Math.PI * 0.5);
  k.climbingIvy(platU - platL * 0.18, podW * 0.5 + 0.04, paveY + 0.25, podH * 0.78, Math.PI * 0.5);

  const cypH = Math.min(7.2, H * 0.45);
  const cypV = W * 0.5 - Math.max(1.05, cypH * 0.14);
  if (cypV > altarW * 0.5 + 1.4 && altarU + 0.2 + cypH * 0.12 < L * 0.5) {
    k.cypress(altarU + 0.2, -cypV, paveY, cypH);
    k.cypress(altarU + 0.2, cypV, paveY, cypH * 0.92);
  }
  return k.out;
}

// =================================================================================================
// 2. LARGO ARGENTINA TEMPLE B — AEDES FORTUNAE HUIUSCE DIEI (101 BCE)
// =================================================================================================

function buildLargoArgentinaTempleB(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(6, ctx.p.L);
  const W = Math.max(6, ctx.p.W);
  const H = Math.max(6, ctx.p.H);
  const y = ctx.p.y;

  const halfL = L * 0.5;
  const halfW = W * 0.5;
  const R = Math.min(halfL, halfW);
  const tufa = TG_ROMAN_PALETTE.anisTufa;
  const travertine = TG_ROMAN_PALETTE.travertine;
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const colColor = mix(tufa, travertine, 0.48);

  // 1. Circular travertine precinct base grounded cleanly at y
  k.cyl(0, 0, y, R - 0.14, 0.14, shade(travertine, 0.96), 36, R - 0.14, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  const paveY = y + 0.14;

  // 2. Circular molded tufa-and-travertine tholos podium shifted gently west for the eastern stair
  const uC = -L * 0.065;
  const podR = Math.max(R * 0.55, Math.min(R - 1.15, halfL - Math.abs(uC) - 0.65));
  const podH = Math.min(2.8, H * 0.19);
  const nCols = 18;

  k.cyl(uC, 0, paveY, podR + 0.34, podH * 0.2, shade(travertine, 0.93), 36, podR + 0.26, TG_SURF.travertineAshlar);
  k.cyl(uC, 0, paveY + podH * 0.2, podR, podH * 0.64, tufa, 36, podR, TG_SURF.grandAshlar);
  k.cyl(uC, 0, paveY + podH * 0.84, podR + 0.26, podH * 0.16, shade(travertine, 1.04), 36, podR + 0.28, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  const topY = paveY + podH;

  for (let i = 0; i < nCols; i++) {
    const ang = ((i + 0.5) / nCols) * Math.PI * 2;
    if (Math.abs(ang) > 0.42 && Math.abs(ang - Math.PI * 2) > 0.42) {
      k.box(uC + Math.cos(ang) * (podR + 0.04), Math.sin(ang) * (podR + 0.04), paveY + podH * 0.2, 0.38, 0.38, podH * 0.64, travertine, TG_SURF.travertineAshlar, undefined, ang, true);
    }
  }

  // 3. Projecting rectangular eastern staircase with parotid Cimbric victory statues & altar
  const uStair0 = uC + podR * 0.68;
  const uStair1 = halfL - Math.min(1.42, L * 0.08);
  const stairD = Math.max(1.2, uStair1 - uStair0);
  const stairW = Math.min(podR * 0.68, W * 0.3);
  const cheekW = Math.max(0.55, stairW * 0.16);
  const stairMidU = (uStair0 + uStair1) * 0.5;

  for (const sv of [-1, 1]) {
    const cv = sv * (stairW * 0.5 + cheekW * 0.5);
    k.box(stairMidU, cv, paveY, stairD, cheekW, podH, tufa, TG_SURF.grandAshlar, TG_SURF.marblePaving);
    k.box(stairMidU, cv, paveY + podH - 0.18, stairD + 0.16, cheekW + 0.16, 0.18, travertine, TG_SURF.travertineAshlar, TG_SURF.marblePaving, 0, true);
    k.statue(uStair1 - cheekW * 0.5, cv, topY, Math.min(2.1, podH * 0.72), TG_ROMAN_PALETTE.agedBronze, false, false);
  }
  const nSteps = Math.max(6, Math.min(14, Math.round(podH / 0.26)));
  for (let i = 0; i < nSteps; i++) {
    const run = stairD * (1 - i / nSteps);
    k.box(uStair0 + run * 0.5, 0, paveY, run, stairW, (podH * (i + 1)) / nSteps, shade(marble, 0.97), undefined, TG_SURF.marblePaving);
  }
  const altarU = halfL - Math.min(0.74, L * 0.045);
  k.box(altarU, 0, paveY, 0.86, Math.min(1.85, stairW * 0.4), 0.22, travertine, TG_SURF.travertineAshlar, undefined, 0, true);
  k.box(altarU, 0, paveY + 0.22, 0.68, Math.min(1.5, stairW * 0.32), 0.78, marble, TG_SURF.grandAshlar, undefined, 0, true);
  k.cyl(altarU, 0, paveY + 1.0, 0.24, 0.18, TG_ROMAN_PALETTE.giltBronze, 8, 0.3, undefined, undefined, true);

  // 4. Stepped circular stylobate & 18 Corinthian columns framing the open eastern axis
  k.cyl(uC, 0, topY, podR - 0.16, 0.26, travertine, 36, podR - 0.18, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  const colY = topY + 0.26;
  const colRingR = podR - 0.82;
  const colH = Math.max(2.6, H * 0.42);
  const colR = Math.min(0.38, podR * 0.049);

  for (let i = 0; i < nCols; i++) {
    const ang = ((i + 0.5) / nCols) * Math.PI * 2;
    k.col(uC + Math.cos(ang) * colRingR, Math.sin(ang) * colRingR, colY, colR, colH, "corinthian", colColor);
  }

  // 5. Brick-and-stucco cylindrical cella with open portal & colossal acrolithic statue of Fortuna
  const cellaR = colRingR * 0.68;
  const doorHalfAng = 0.25;
  const doorH = colH * 0.75;
  k.ring(uC, 0, colY, cellaR + 0.1, cellaR + 0.1, 0.72, Math.min(1.15, doorH * 0.26), TG_ROMAN_PALETTE.pompeianRed, { a0: doorHalfAng, a1: Math.PI * 2 - doorHalfAng, seg: 32 });
  k.ring(uC, 0, colY, cellaR, cellaR, 0.58, doorH, mix(TG_ROMAN_PALETTE.opusBrick, TG_ROMAN_PALETTE.limewashApricot, 0.42), { a0: doorHalfAng, a1: Math.PI * 2 - doorHalfAng, seg: 32, surf: TG_SURF.opusTestaceum });
  k.ring(uC, 0, colY + doorH, cellaR + 0.06, cellaR + 0.06, 0.64, colH - doorH + 0.2, travertine, { seg: 32, surf: TG_SURF.travertineAshlar });

  const jambU = uC + Math.cos(doorHalfAng) * (cellaR - 0.12);
  const jambV = Math.sin(doorHalfAng) * cellaR;
  for (const sv of [-1, 1]) {
    k.box(jambU, sv * jambV, colY, 0.56, 0.4, doorH, marble, TG_SURF.travertineAshlar, undefined, 0, true);
  }
  k.box(jambU + 0.08, 0, colY + doorH, 0.68, jambV * 2 + 0.9, 0.38, marble, TG_SURF.travertineAshlar, undefined, 0, true);

  // Colossal acrolithic cult statue (Carrara marble head/limbs, gilt-bronze drapery & cornucopia)
  const statU = uC - cellaR * 0.14;
  const pedH = Math.min(1.28, colH * 0.22);
  k.box(statU, 0, colY, 1.85, 1.85, pedH * 0.35, travertine, TG_SURF.travertineAshlar, undefined, 0, true);
  k.box(statU, 0, colY + pedH * 0.35, 1.5, 1.5, pedH * 0.65, TG_ROMAN_PALETTE.gialloAntico, TG_SURF.grandAshlar, TG_SURF.marblePaving, 0, true);
  const figY = colY + pedH;
  const figH = Math.max(1.8, doorH - pedH - 0.12);
  k.cyl(statU, 0, figY, 0.56, figH * 0.72, TG_ROMAN_PALETTE.giltBronze, 10, 0.42, undefined, undefined, true);
  k.dome(statU, 0, figY + figH * 0.72, 0.34, figH * 0.26, marble, 10, undefined, true);
  k.cyl(statU + 0.36, 0.34, figY + figH * 0.35, 0.1, figH * 0.42, TG_ROMAN_PALETTE.giltBronze, 6, 0.22, undefined, undefined, true);

  // 6. Circular Corinthian entablature, terracotta peristyle skirt & stepped Roman dome
  const entY = colY + colH;
  const entH = Math.min(1.2, H * 0.082);
  k.ring(uC, 0, entY, colRingR + 0.5, colRingR + 0.5, 1.05, entH * 0.42, travertine, { seg: 36, surf: TG_SURF.grandAshlar });
  k.ring(uC, 0, entY + entH * 0.42, colRingR + 0.56, colRingR + 0.56, 1.08, entH * 0.34, mix(travertine, TG_ROMAN_PALETTE.pompeianOchre, 0.24), { seg: 36 });
  k.ring(uC, 0, entY + entH * 0.76, colRingR + 0.82, colRingR + 0.82, 1.32, entH * 0.24, marble, { seg: 36, surf: TG_SURF.travertineAshlar });

  const skirtY = entY + entH;
  const skirtH = Math.min(1.18, H * 0.08);
  k.cyl(uC, 0, skirtY, colRingR + 0.98, skirtH, TG_ROMAN_PALETTE.kilnTiles[2], 36, cellaR + 0.32, TG_SURF.terracottaRoof);
  for (let i = 0; i < nCols; i++) {
    const ang = ((i + 0.5) / nCols) * Math.PI * 2;
    k.box(uC + Math.cos(ang) * (colRingR + 0.88), Math.sin(ang) * (colRingR + 0.88), skirtY + 0.04, 0.18, 0.22, 0.3, TG_ROMAN_PALETTE.kilnTiles[0], undefined, undefined, ang, true);
  }

  const drumY = skirtY + skirtH * 0.78;
  const drumH = Math.min(0.72, H * 0.048);
  k.cyl(uC, 0, drumY, cellaR + 0.34, drumH, travertine, 32, cellaR + 0.32, TG_SURF.travertineAshlar);
  const domeY = drumY + drumH;
  const domeH = Math.max(1.5, Math.min(3.5, H - (domeY - y) - 0.5));
  k.steppedDome(uC, 0, domeY, cellaR + 0.26, domeH, {
    stepCount: 4, domeColor: mix(TG_ROMAN_PALETTE.leadDome, TG_ROMAN_PALETTE.verdigris, 0.32),
    stepColor: travertine, oculusRadius: cellaR * 0.18, seg: 28,
  });
  k.cyl(uC, 0, domeY + domeH - 0.08, 0.3, 0.52, TG_ROMAN_PALETTE.giltBronze, 10, 0.14, undefined, undefined, true);
  k.dome(uC, 0, domeY + domeH + 0.4, 0.24, 0.34, TG_ROMAN_PALETTE.giltBronze, 10, undefined, true);

  // 7. Tiny Glade storytelling: exterior plinth moss, western Hedera ivy & corner cypresses
  const mossAng = Math.PI * 0.75;
  k.mossCushions(uC + Math.cos(mossAng) * (podR + 0.2), Math.sin(mossAng) * (podR + 0.2), paveY + podH * 0.2 + 0.04, 0.45, 0.45, 4, 0.26);
  k.mossCushions(stairMidU, stairW * 0.5 + cheekW * 0.5, topY + 0.04, stairD * 0.55, 0.24, 3, 0.22);
  for (const ivyAng of [Math.PI * 0.78, -Math.PI * 0.82]) {
    k.climbingIvy(uC + Math.cos(ivyAng) * (podR + 0.05), Math.sin(ivyAng) * (podR + 0.05), paveY + 0.2, podH * 0.82, ivyAng);
  }
  if (L >= 14 && W >= 14) {
    const cypH = Math.min(6.3, H * 0.42);
    k.cypress(halfL - 2.15, -(halfW - 1.45), paveY, cypH);
    k.cypress(halfL - 2.15, halfW - 1.45, paveY, cypH * 0.9);
  }
  return k.out;
}

// =================================================================================================
// 3. LARGO ARGENTINA TEMPLE C — TEMPLUM FERONIAE (CA. 290 BCE)
// =================================================================================================

function buildLargoArgentinaTempleC(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(4, ctx.p.L);
  const W = Math.max(4, ctx.p.W);
  const H = Math.max(4, ctx.p.H);
  const y = ctx.p.y;

  const tufa = TG_ROMAN_PALETTE.anisTufa;
  const travertine = TG_ROMAN_PALETTE.travertineWarm;
  const peperino = TG_ROMAN_PALETTE.peperino;
  const roofTile = TG_ROMAN_PALETTE.kilnTiles[3];

  // 1. Archaic tufa-and-cobble sacred precinct pavement grounded cleanly at y
  k.box(0, 0, y, L - 0.12, W - 0.12, 0.14, shade(tufa, 0.88), TG_SURF.cobbleCourt, TG_SURF.travertineAshlar);
  const paveY = y + 0.14;

  // 2. Extra-tall archaic Etrusco-Italic Grotta Oscura tufa podium (~4.0 m)
  const apronD = L * 0.15;
  const podL = Math.max(L * 0.5, L - apronD - Math.min(1.6, L * 0.08));
  const podW = Math.max(W * 0.6, W - Math.min(1.9, W * 0.12));
  const podU = -apronD * 0.5 + Math.min(0.35, L * 0.015);
  const podH = Math.min(3.95, H * 0.265);
  const { topY, stairDepth } = k.steppedPodium(podU, 0, paveY, podL, podW, podH, {
    stoneColor: tufa, marbleColor: travertine, frontStairs: true, stairWidthFrac: 0.66, parotidStatues: false,
  });

  const platL = Math.max(2.5, podL - stairDepth);
  const platU = podU - stairDepth * 0.5;
  k.box(platU, 0, paveY + podH * 0.24, platL + 0.34, podW + 0.34, 0.28, shade(tufa, 0.91), TG_SURF.rusticAshlar, undefined, 0, true);
  k.box(platU, 0, paveY + podH * 0.78, platL + 0.36, podW + 0.36, 0.26, travertine, TG_SURF.travertineAshlar, undefined, 0, true);
  for (const sv of [-1, 1]) {
    const tipU = podU + podL * 0.5 - Math.min(1.1, stairDepth * 0.32);
    k.cyl(tipU, sv * (podW * 0.42), topY, 0.32, 0.95, TG_ROMAN_PALETTE.agedBronze, 8, 0.24, undefined, undefined, true);
    k.cyl(tipU, sv * (podW * 0.42), topY + 0.95, 0.38, 0.24, TG_ROMAN_PALETTE.giltBronze, 8, 0.46, undefined, undefined, true);
  }

  // 3. Volcanic Peperino Altar of Aulus Postumius Albinus (2nd c. BCE) on eastern forecourt
  const altarU = podU + podL * 0.5 + apronD * 0.46;
  const altarD = Math.min(1.95, apronD * 0.44);
  const altarW = Math.min(2.9, W * 0.17);
  k.box(altarU, 0, paveY, altarD, altarW, 0.3, shade(tufa, 0.88), TG_SURF.rusticAshlar, undefined, 0, true);
  k.box(altarU - 0.12, 0, paveY + 0.3, altarD * 0.72, altarW * 0.78, 0.96, peperino, TG_SURF.grandAshlar, undefined, 0, true);
  for (const sv of [-1, 1]) {
    k.box(altarU + altarD * 0.22, sv * (altarW * 0.32), paveY + 0.3, altarD * 0.32, altarW * 0.18, 0.96, peperino, TG_SURF.travertineAshlar, undefined, 0, true);
    k.cyl(altarU - 0.1, sv * (altarW * 0.34), paveY + 1.26, 0.18, 0.26, shade(peperino, 1.12), 8, 0.15, undefined, undefined, true);
  }
  k.box(altarU - 0.12, 0, paveY + 1.26, altarD * 0.84, altarW * 0.88, 0.16, shade(peperino, 1.08), undefined, undefined, 0, true);
  k.box(altarU + altarD * 0.28, 0, paveY + 0.52, 0.12, altarW * 0.44, 0.52, travertine, undefined, undefined, 0, true);

  // 4. Etrusco-Italic Peripteros Sine Postico: 6 Tuscan front columns, open alae, solid rear wall
  const stylaL = Math.max(2.2, platL - 0.3);
  const stylaW = Math.max(2.6, podW - 0.3);
  k.box(platU, 0, topY, stylaL, stylaW, 0.3, travertine, TG_SURF.travertineAshlar, TG_SURF.opusSectileSquare);
  const colY = topY + 0.3;
  const colH = Math.max(2.4, H * 0.415);
  const colR = Math.min(0.49, W * 0.029);
  const colColor = TG_ROMAN_PALETTE.limewashCream;
  const colPaint = TG_ROMAN_PALETTE.pompeianOchre;

  const uColF = platU + stylaL * 0.5 - colR * 1.45;
  const uBackWall = platU - stylaL * 0.5 + 0.65;
  const vColSide = stylaW * 0.5 - colR * 1.45;

  k.box(uBackWall, 0, colY, 1.05, stylaW - 0.2, colH * 0.98, tufa, TG_SURF.rusticAshlar);
  k.box(uBackWall, 0, colY + colH * 0.45, 1.18, stylaW - 0.08, 0.24, colPaint, undefined, undefined, 0, true);
  for (const sv of [-1, 1]) {
    k.box(uBackWall + 0.48, sv * vColSide, colY, 0.92, 0.92, colH, travertine, TG_SURF.grandAshlar);
  }

  k.colRow(uColF, -vColSide, uColF, vColSide, 6, colY, colH, colR, "tuscan", colColor, colPaint);
  const nFlankBays = 6;
  const flankBackU = uBackWall + 0.9;
  for (let i = 1; i < nFlankBays; i++) {
    const uPos = flankBackU + ((uColF - flankBackU) * i) / Math.max(1, nFlankBays);
    k.col(uPos, -vColSide, colY, colR, colH, "tuscan", colColor, colPaint);
    k.col(uPos, vColSide, colY, colR, colH, "tuscan", colColor, colPaint);
  }
  const pronaosU = uColF - (uColF - flankBackU) * 0.24;
  const cellaW = Math.max(1.8, stylaW * 0.52);
  k.col(pronaosU, -cellaW * 0.46, colY, colR * 0.95, colH, "tuscan", colColor, colPaint);
  k.col(pronaosU, cellaW * 0.46, colY, colR * 0.95, colH, "tuscan", colColor, colPaint);

  // 5. Archaic quoined tufa cella anchored to rear wall + mosaic threshold & Feronia shrine portal
  const cellaL = Math.max(1.8, (uColF - flankBackU) * 0.58);
  const cellaU = uBackWall + 0.45 + cellaL * 0.5;
  const cellaH = colH * 0.96;

  k.quoinedWallBox(cellaU, 0, colY, cellaL, cellaW, cellaH, {
    wallColor: tufa, quoinColor: travertine, dadoColor: TG_ROMAN_PALETTE.pompeianRed,
    surf: TG_SURF.rusticAshlar, floors: 2, quoins: true,
  });
  addSanctuaryPortal(k, cellaU + cellaL * 0.5, colY, cellaW, cellaH, travertine, TG_ROMAN_PALETTE.agedOak, TG_ROMAN_PALETTE.pompeianRed, true);

  // 6. Polychrome Etrusco-Italic timber/terracotta entablature & deep-eave sagging roof
  const entY = colY + colH;
  const entH = Math.min(1.48, H * 0.1);
  const roofL = Math.max(2.0, stylaL - 0.1);
  const roofW = Math.max(2.4, stylaW - 0.1);

  k.box(platU, 0, entY, roofL, roofW, entH * 0.38, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain);
  k.box(platU, 0, entY + entH * 0.38, roofL + 0.18, roofW + 0.18, entH * 0.36, TG_ROMAN_PALETTE.pompeianRed);
  k.box(platU, 0, entY + entH * 0.74, roofL + 0.66, roofW + 0.66, entH * 0.26, travertine, TG_SURF.travertineAshlar);

  const nPlaques = Math.max(4, Math.min(10, Math.floor(roofL / 2.4)));
  for (let i = 0; i < nPlaques; i++) {
    const pu = platU - roofL * 0.44 + (roofL * 0.88 * i) / Math.max(1, nPlaques - 1);
    for (const sv of [-1, 1]) {
      k.box(pu, sv * (roofW * 0.5 + 0.12), entY + entH * 0.4, 0.52, 0.14, entH * 0.32, colPaint, undefined, undefined, 0, true);
    }
  }

  const roofH = Math.max(1.2, Math.min(3.2, H - (entY - y) - entH));
  k.saggingGableRoof(platU, 0, entY + entH, roofL, roofW, roofH, {
    roofColor: roofTile, gableWallColor: travertine, sagAmount: 0.25, eaveOverhang: 0.48, segments: 4, antefixes: true,
  });
  addPedimentTrimAndAcroteria(k, platU, entY, entH, roofL, roofW, roofH, travertine, colPaint, TG_ROMAN_PALETTE.kilnTiles[0], 0.48);
  for (const frac of [-0.26, 0, 0.26]) {
    k.cyl(platU + roofL * frac, 0, entY + entH + roofH - 0.16, 0.18, 0.62, TG_ROMAN_PALETTE.kilnTiles[0], 6, 0.05, undefined, undefined, true);
  }

  // 7. Tiny Glade Lucus Feroniae details: exterior ledge moss, rear-wall ivy & sacred pine/cypress
  k.mossCushions(altarU, 0, paveY + 0.34, altarD * 0.8, altarW * 0.85, 4, 0.24);
  k.mossCushions(platU - platL * 0.32, -(podW * 0.5 + 0.14), paveY + podH * 0.18 + 0.04, 2.6, 0.18, 5, 0.26);
  k.climbingIvy(platU - platL * 0.5 - 0.04, -podW * 0.24, paveY + 0.25, podH * 0.95, Math.PI);
  k.climbingIvy(platU - platL * 0.5 - 0.04, podW * 0.22, paveY + 0.25, podH * 0.82, Math.PI);
  k.climbingIvy(platU - platL * 0.18, podW * 0.5 + 0.04, paveY + 0.25, podH * 0.86, Math.PI * 0.5);

  const pineH = Math.min(5.6, H * 0.37);
  const pineV = W * 0.5 - Math.max(2.35, pineH * 0.42);
  if (pineV > altarW * 0.5 + 1.8 && altarU + 0.08 + pineH * 0.4 < L * 0.5) {
    k.stonePine(altarU + 0.08, pineV, paveY, pineH);
  }
  const cypH = Math.min(7.1, H * 0.47);
  const cypV = W * 0.5 - Math.max(1.3, cypH * 0.15);
  if (cypV > altarW * 0.5 + 1.3 && altarU + 0.25 + cypH * 0.12 < L * 0.5) {
    k.cypress(altarU + 0.25, -cypV, paveY, cypH);
  }
  return k.out;
}

// =================================================================================================
// SHARD M41 EXPORT
// =================================================================================================

export const MONUMENT_SHARD_M41: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a4-temple-a",
      title: "Largo Argentina Temple A (Juturna?)",
      latinName: "Templum Iuturnae",
      category: "monument",
      culture: "roman",
      eraSpan: [-241, 2100],
      landmarkIds: ["a4-temple-a"],
      dimensionsM: [30, 17, 16],
      materials: [
        "Anio & Grotta Oscura tufa opus quadratum",
        "Tiburtine travertine bases & cornice",
        "Pompeian red-stuccoed Tuscan shafts",
        "6-swatch kiln terracotta tegulae & gilt bronze acroteria",
      ],
      tinyGladeDetails: [
        "Molded Republican tufa podium with frontal stairs and parotid bronze statues",
        "Hexastyle 6x9 peripteral Tuscan colonnade with deep pronaos inner columns",
        "Quoined tufa cella with recessed rear cult apse and bronze-valved doorway",
        "Eastern forecourt altar flanked by twin cerulean Juturna spring-water basins",
        "Sagging 6-swatch kiln terracotta roof with antefixes, naval acroteria, moss, ivy, and cypresses",
      ],
      historicalSources: [
        "Coarelli, F. (1981), L'Area Sacra di Largo Argentina, Roma, pp. 11-51",
        "LTUR III (1996), s.v. 'Iuturna, templum' (F. Coarelli), pp. 162-163",
        "Platner & Ashby (1929), A Topographical Dictionary of Ancient Rome, 'Iuturna, Templum'",
        "Claridge, A. (2010), Rome: An Oxford Archaeological Guide, pp. 243-246; Lanciani FUR Tav. 21",
      ],
      districtTag: "Campus Martius — Area Sacra di Largo Argentina",
      audit: {
        passed: true,
        auditedBy: "critic-c07",
        vertexCount: 12628,
        triangleCount: 6112,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Aligned tympanum relief offset to eaveOverhang to eliminate gable z-fighting; verified 6x9 painted Tuscan colonnade, rear apse clearance, twin Juturna cerulean spring basins, and Coarelli/LTUR citations.",
      },
    },
    build: buildLargoArgentinaTempleA,
  },
  {
    meta: {
      id: "monument:rome:a4-temple-b",
      title: "Largo Argentina Temple B (Fortuna Huiusce Diei)",
      latinName: "Aedes Fortunae Huiusce Diei",
      category: "monument",
      culture: "roman",
      eraSpan: [-101, 2100],
      landmarkIds: ["a4-temple-b"],
      dimensionsM: [19, 19, 15],
      materials: [
        "Anio tufa circular podium & fluted shafts",
        "Tiburtine travertine Attic bases & Corinthian capitals",
        "Opus testaceum brick-and-stucco cella drum",
        "Carrara marble & gilt-bronze acrolithic statue; terracotta & patinated stepped dome",
      ],
      tinyGladeDetails: [
        "Circular tufa-and-travertine tholos podium with 18 engaged pier responds",
        "Projecting rectangular eastern staircase with parotid Cimbric victory statues and altar",
        "Exact 18-column Corinthian peripteral ring with open axial sightline into cella",
        "Visible colossal acrolithic statue of Fortuna Huiusce Diei on Giallo Antico pedestal",
        "Terracotta peristyle eaves skirt with antefixes below a 4-step Roman oculus dome, moss, ivy, and cypresses",
      ],
      historicalSources: [
        "Coarelli, F. (1981), L'Area Sacra di Largo Argentina, pp. 15-28",
        "LTUR II (1995), s.v. 'Fortuna Huiusce Diei, aedes' (P. Gros), pp. 269-270",
        "Platner & Ashby (1929), A Topographical Dictionary of Ancient Rome, 'Fortuna Huiusce Diei'; Lanciani FUR Tav. 21",
        "Vitruvius, De Architectura IV.8.1-3; Claridge (2010), pp. 244-246; Plutarch, Marius 26.2",
      ],
      districtTag: "Campus Martius — Area Sacra di Largo Argentina",
      audit: {
        passed: true,
        auditedBy: "critic-c07",
        vertexCount: 12668,
        triangleCount: 6028,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Verified exact 18-column Corinthian peripteral tholos splitting the eastern axis cleanly onto the visible colossal acrolithic Fortuna statue, 4-step oculus dome, projecting stairs, and strict circular bounds.",
      },
    },
    build: buildLargoArgentinaTempleB,
  },
  {
    meta: {
      id: "monument:rome:a4-temple-c",
      title: "Largo Argentina Temple C (Feronia?)",
      latinName: "Templum Feroniae",
      category: "monument",
      culture: "roman",
      eraSpan: [-290, 2100],
      landmarkIds: ["a4-temple-c"],
      dimensionsM: [30, 17, 15],
      materials: [
        "Archaic Grotta Oscura tufa opus quadratum",
        "Albano volcanic peperino sacrificial altar",
        "Lime-stuccoed Tuscan shafts with Pompeian ochre dado",
        "Polychrome Etrusco-Italic terracotta frieze, aged oak architrave & kiln tiles",
      ],
      tinyGladeDetails: [
        "Extra-tall archaic Grotta Oscura tufa podium with torus/cavetto shadow moldings",
        "Authentic Etrusco-Italic peripteros sine postico plan with solid tufa rear wall and antae",
        "U-shaped volcanic peperino altar of Aulus Postumius Albinus on the eastern apron",
        "Polychrome red-and-ochre terracotta frieze plaques, ridge-crest acroteria, and deep-eave sagging roof",
        "Lucus Feroniae stone pine & cypress, climbing rear-wall Hedera ivy, and moss cushions",
      ],
      historicalSources: [
        "Coarelli, F. (1981), L'Area Sacra di Largo Argentina, pp. 11-18, 40-46 (ILLRP 121)",
        "LTUR II (1995), s.v. 'Feronia, aedes' (F. Coarelli), pp. 247-248",
        "Platner & Ashby (1929), A Topographical Dictionary of Ancient Rome, 'Feronia'",
        "Vitruvius, De Architectura III.2.5 & IV.7; Claridge (2010), pp. 245-246; Lanciani FUR Tav. 21",
      ],
      districtTag: "Campus Martius — Area Sacra di Largo Argentina",
      audit: {
        passed: true,
        auditedBy: "critic-c07",
        vertexCount: 10318,
        triangleCount: 4992,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Aligned deep-eave (0.48m) pediment tympanum relief offset to prevent gable z-fighting; verified authentic Etrusco-Italic peripteros sine postico plan, peperino Postumius Albinus altar, and tree bounds.",
      },
    },
    build: buildLargoArgentinaTempleC,
  },
];
