// Central Tiny Glade Art Database — Rome Monument Shard m33
// Oppian & Esquiline Imperial Complexes: Sette Sale, Porticus Liviae, Macellum Liviae, Auditorium of Maecenas.

import { makeFacadeSurf, TG_ROMAN_PALETTE as P, TG_SURF as S, TgCityKit } from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { FACADE, mix, shade, type Solid } from "@/worlds/cities/engine/solids";

/** Stepped marble/stone stair flight facing +v (dir = 1) or -v (dir = -1). */
function stairFlightV(
  k: TgCityKit, u: number, edgeV: number, y: number,
  widthU: number, depthV: number, totalH: number, steps: number, color: string, dir: 1 | -1
): void {
  const n = Math.max(3, Math.round(steps));
  for (let i = 0; i < n; i++) {
    const sh = (totalH * (i + 1)) / n;
    const run = depthV * (1 - i / n);
    k.box(u, edgeV - dir * (depthV - run / 2), y, widthU, run, sh, shade(color, 0.96 + (i % 2) * 0.02), undefined, S.marblePaving);
  }
}

// ============================================================================
// 1. SETTE SALE (CISTERN OF THE BATHS OF TRAJAN) — a3-sette-sale
// ============================================================================

function buildSetteSale(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(24, ctx.p.L);
  const W = Math.max(18, ctx.p.W);
  const H = Math.max(6, ctx.p.H);
  const y = ctx.p.y;
  const brick = mix(ctx.brick, P.opusBrick, 0.5);
  const trav = P.travertine;
  const roofC = k.pickKilnTile();

  // Hydraulic retaining plinth & two-storey opus testaceum reservoir mass
  const plinthH = 0.85;
  const bodyL = L - 4.4;
  const bodyW = W - 5.2;
  const lowerH = H * 0.34;
  const upperH = H * 0.42;
  const baseY = y + plinthH;
  const upperY = baseY + lowerH;
  const deckY = upperY + upperH;

  k.box(0, 0, y, L - 0.5, W - 0.5, plinthH, shade(trav, 0.92), S.rusticAshlar, S.cobbleCourt);
  k.quoinedWallBox(0, 0, baseY, bodyL, bodyW, lowerH, { wallColor: P.opusBrickDark, quoinColor: trav, surf: S.opusTestaceum, floors: 1 });
  k.box(0, 0, upperY - 0.14, bodyL + 0.65, bodyW + 0.65, 0.32, trav, S.travertineAshlar);
  k.quoinedWallBox(0, 0, upperY + 0.16, bodyL - 0.3, bodyW - 0.3, upperH - 0.16, { wallColor: brick, quoinColor: trav, surf: S.opusTestaceum, floors: 1 });
  k.box(0, 0, deckY - 0.18, bodyL + 0.5, bodyW + 0.5, 0.36, shade(trav, 0.96), S.travertineAshlar, S.brickHerringbone);

  // Signature Oppian flank buttressing: lower blind arcade + alternating semicircular exedrae & rectangular niches
  const bays = 9;
  const bayU = (bodyL - 2.4) / bays;
  const arcH = lowerH + 0.2;
  const arcAw = Math.max(0.6, Math.min(bayU * 0.62, arcH * 0.72));
  const arcAh = Math.max(0.35, Math.min(lowerH * 0.54, arcH - arcAw * 0.5 - 0.35));
  for (const sv of [-1, 1]) {
    const flankV = sv * (bodyW / 2);
    k.arcade(0, flankV + sv * 0.45, baseY, bodyL - 1.4, 1.0, arcH, bays, arcAw, arcAh, shade(brick, 0.94), 0, S.opusTestaceum);
    for (let i = 0; i <= bays; i++) {
      const pu = -bodyL / 2 + 1.2 + i * bayU;
      k.box(pu, flankV + sv * 0.72, baseY, 1.15, 1.55, lowerH + upperH - 0.2, shade(brick, 0.91), S.opusTestaceum);
      k.box(pu, flankV + sv * 0.78, deckY - 0.25, 1.38, 1.72, 0.32, trav, S.travertineAshlar, undefined, 0, true);
      if (i < bays) {
        const midU = pu + bayU * 0.5;
        if (i % 2 === 0) {
          const nicheR = Math.min(1.55, bayU * 0.31);
          k.cyl(midU, flankV + sv * 0.22, upperY + 0.16, nicheR, upperH - 0.32, shade(brick, 0.96), 12, nicheR * 0.96, S.opusTestaceum);
          k.dome(midU, flankV + sv * 0.22, deckY - 0.18, nicheR * 0.96, 0.72, shade(roofC, 0.92), 12, S.terracottaRoof, true);
        } else {
          k.box(midU, flankV + sv * 0.42, upperY + 0.16, bayU * 0.66, 0.82, upperH - 0.34, shade(P.opusBrickDark, 1.05), S.opusTestaceum, undefined, 0, true);
          k.box(midU, flankV + sv * 0.52, upperY + 0.18, bayU * 0.72, 0.98, 0.24, trav, S.travertineAshlar, undefined, 0, true);
        }
      }
    }
  }

  // Nine parallel barrel-vaulted reservoir chambers (axes along W, arrayed along L)
  const vaultSpanU = (bodyL - 2.6) / 9;
  const vaultH = Math.min(1.85, H * 0.19);
  for (let i = 0; i < 9; i++) {
    const vu = -(bodyL - 2.6) / 2 + (i + 0.5) * vaultSpanU;
    k.vault(vu, 0, deckY + 0.14, bodyW - 2.2, vaultSpanU * 0.92, vaultH, mix(brick, roofC, 0.35 + (i % 3) * 0.12), Math.PI / 2, S.terracottaRoof, 10);
    if (i < 8) k.box(vu + vaultSpanU * 0.5, 0, deckY + 0.12, 0.42, bodyW - 2.0, vaultH * 0.52, shade(trav, 0.9), S.opusTestaceum, undefined, 0, true);
  }

  // Aqueduct specus intake castellum & settling basin at -u end
  const intakeU = -bodyL / 2 - 0.75;
  k.box(intakeU, 0, baseY, 1.8, bodyW * 0.42, lowerH + upperH + 0.85, shade(brick, 0.92), S.opusTestaceum);
  k.box(intakeU, 0, deckY + 0.6, 1.95, bodyW * 0.34, 0.42, trav, S.travertineAshlar, S.marblePaving);
  k.box(intakeU + 0.1, 0, deckY + 0.95, 1.25, bodyW * 0.24, 0.28, P.ceruleanWater, undefined, undefined, 0, true);

  // 4th-century late-antique rooftop Domus ("Domus sopra le Sette Sale")
  const domusBaseY = deckY + vaultH * 0.72;
  const domusL = bodyL * 0.54;
  const domusW = bodyW * 0.48;
  const domusU = bodyL * 0.12;
  const wingW = domusW * 0.44;
  const wingH = Math.max(2.6, H * 0.28);
  const loggiaV = domusW * 0.22;
  k.box(domusU, 0, deckY + 0.16, domusL + 2.4, domusW + 2.4, Math.max(0.2, domusBaseY - (deckY + 0.16)), shade(trav, 0.95), S.travertineAshlar, S.opusSectileSquare);
  k.quoinedWallBox(domusU, -domusW * 0.26, domusBaseY, domusL, wingW, wingH, {
    wallColor: P.limewashCream, quoinColor: trav, dadoColor: P.pompeianOchre, surf: makeFacadeSurf(FACADE.domus, wingH, domusBaseY, 3.2, true), floors: 1,
  });
  k.saggingGableRoof(domusU, -domusW * 0.26, domusBaseY + wingH, domusL - 0.2, wingW - 0.1, 1.65, { roofColor: roofC, gableWallColor: P.limewashCream, segments: 3, antefixes: true });
  k.colRow(domusU - domusL * 0.36, loggiaV, domusU + domusL * 0.36, loggiaV, 7, domusBaseY, wingH * 0.88, 0.24, "corinthian", P.carraraMarble);
  k.box(domusU, loggiaV, domusBaseY + wingH * 0.88, domusL * 0.78, 1.0, 0.42, P.carraraMarble, S.grandAshlar);
  k.saggingGableRoof(domusU, loggiaV, domusBaseY + wingH * 0.88 + 0.4, domusL * 0.76, 1.8, 0.95, { roofColor: k.pickKilnTile(), gableWallColor: P.limewashOchre, segments: 2 });
  const apseR = Math.min(3.4, domusW * 0.24);
  k.cyl(domusU + domusL * 0.42, loggiaV - 0.6, domusBaseY, apseR, wingH * 0.95, P.limewashApricot, 16, apseR, S.opusTestaceum);
  k.bellConicalRoof(domusU + domusL * 0.42, loggiaV - 0.6, domusBaseY + wingH * 0.95, apseR * 1.04, 2.2, k.pickKilnTile(), S.terracottaRoof, 18, P.giltBronze);
  k.box(domusU - 1.5, 0.1, domusBaseY + 0.06, 4.4, 2.6, 0.3, trav, S.travertineAshlar, S.marblePaving, 0, true);
  k.box(domusU - 1.5, 0.1, domusBaseY + 0.28, 3.6, 1.8, 0.12, P.ceruleanWater, undefined, undefined, 0, true);
  k.maenianum(domusU, -domusW * 0.26 - wingW / 2 - 0.55, domusBaseY + 0.6, 4.8, 1.1, Math.PI);

  // Damp moss, climbing Hedera ivy on brick counterforts, rooftop cypresses & umbrella stone pine
  k.mossCushions(intakeU, 0, deckY + 1.05, 1.4, bodyW * 0.28, 5, 0.42);
  for (const sv of [-1, 1]) {
    k.mossCushions(-bodyL * 0.28, sv * (bodyW / 2 + 0.7), baseY + 0.15, 6.0, 0.7, 4, 0.44);
    k.climbingIvy(-bodyL * 0.34, sv * (bodyW / 2 + 1.4), baseY + 0.2, lowerH + upperH * 0.7, sv > 0 ? Math.PI / 2 : -Math.PI / 2);
    k.climbingIvy(bodyL * 0.28, sv * (bodyW / 2 + 1.4), baseY + 0.2, lowerH + upperH * 0.65, sv > 0 ? Math.PI / 2 : -Math.PI / 2);
  }
  k.cypress(domusU - domusL * 0.44, domusW * 0.34, domusBaseY, 6.2);
  k.cypress(domusU - domusL * 0.44, -domusW * 0.04, domusBaseY, 5.6);
  k.stonePine(-bodyL * 0.28, bodyW * 0.22, deckY + vaultH * 0.68, Math.min(7.8, W * 0.2));
  return k.out;
}

// ============================================================================
// 2. PORTICUS OF LIVIA (PORTICUS LIVIAE) — a3-porticus-liviae
// ============================================================================

function buildPorticusLiviae(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(40, ctx.p.L);
  const W = Math.max(28, ctx.p.W);
  const H = Math.max(6, ctx.p.H);
  const y = ctx.p.y;
  const marble = mix(ctx.marble, P.carraraMarble, 0.65);
  const trav = P.travertine;
  const giallo = P.gialloAntico;
  const roofC = k.pickKilnTile();

  // Elevated Augustan retaining podium (Severan Marble Plan FUR fr. 10g-p, 11a) with front stair recess
  const podH = 1.45;
  const outerL = L - 6.0;
  const outerW = W - 6.0;
  const wingD = Math.min(10.6, Math.min(outerL, outerW) * 0.165);
  const innerL = outerL - wingD * 2;
  const innerW = outerW - wingD * 2;
  const entryGapU = Math.min(14, innerL * 0.18);
  const podFrontRecess = 2.6;
  const mainPodD = W - 0.8 - podFrontRecess;
  k.box(0, -podFrontRecess * 0.5, y, L - 0.8, mainPodD, podH * 0.45, shade(trav, 0.94), S.grandAshlar);
  k.box(0, -podFrontRecess * 0.5, y + podH * 0.45, L - 1.4, mainPodD - 0.3, podH * 0.55, trav, S.travertineAshlar, S.marblePaving);
  const flankApronL = Math.max(4, (L - 1.4 - entryGapU * 0.96) * 0.5);
  for (const su of [-1, 1]) {
    const fu = su * (entryGapU * 0.48 + flankApronL * 0.5);
    k.box(fu, W * 0.5 - 0.7 - podFrontRecess * 0.5, y, flankApronL, podFrontRecess, podH, trav, S.grandAshlar, S.marblePaving);
  }
  const courtY = y + podH;

  // Double-aisled Corinthian quadriporticus inset cleanly for exterior exedrae & overhanging eaves
  const colH = H * 0.64;
  const entH = H * 0.14;
  const roofH = Math.min(2.5, wingD * 0.24);
  const colR = Math.max(0.28, Math.min(0.42, colH * 0.056));
  const nLong = Math.max(8, Math.round(innerL / 3.8));
  const nShort = Math.max(6, Math.round(innerW / 3.8));

  // Rear (-v) continuous wing & Clivus Suburanus (+v) street facade split by the monumental propylon
  for (const sv of [-1, 1]) {
    const outerV = sv * (outerW / 2 - 0.45);
    const midV = sv * (outerW / 2 - wingD * 0.52);
    const innerV = sv * (outerW / 2 - wingD + 0.55);
    const roofV = sv * (outerW / 2 - wingD / 2);

    if (sv === -1) {
      k.box(0, outerV, courtY, outerL, 0.95, colH + entH, shade(marble, 0.94), S.grandAshlar);
      k.box(0, outerV + 0.5, courtY + 0.05, outerL - 1.8, 0.16, 1.35, P.pompeianOchre, undefined, undefined, 0, true);
      k.colRow(-innerL / 2 - wingD * 0.45, midV, innerL / 2 + wingD * 0.45, midV, nLong + 2, courtY, colH, colR, "corinthian", giallo);
      k.colRow(-innerL / 2, innerV, innerL / 2, innerV, nLong, courtY, colH, colR, "corinthian", marble);
      k.box(0, roofV, courtY + colH, outerL + 0.2, wingD + 0.2, entH, marble, S.grandAshlar);
      k.saggingGableRoof(0, roofV, courtY + colH + entH, outerL - 0.2, wingD - 0.2, roofH, { roofColor: roofC, gableWallColor: marble, segments: 4, antefixes: true });
    } else {
      const segL = Math.max(4, (outerL - entryGapU) / 2);
      const colSegL = Math.max(3, (innerL - entryGapU) / 2);
      const nSide = Math.max(4, Math.round(colSegL / 3.8));
      for (const su of [-1, 1]) {
        const segU = su * (entryGapU / 2 + segL / 2);
        k.box(segU, outerV, courtY, segL, 0.95, colH + entH, shade(marble, 0.94), S.grandAshlar);
        k.colRow(su * (entryGapU / 2 + 0.6), midV, su * (innerL / 2 + wingD * 0.42), midV, nSide + 1, courtY, colH, colR, "corinthian", giallo);
        k.colRow(su * (entryGapU / 2 + 0.6), innerV, su * (innerL / 2), innerV, nSide, courtY, colH, colR, "corinthian", marble);
        k.box(segU, roofV, courtY + colH, segL + 0.2, wingD + 0.2, entH, marble, S.grandAshlar);
        k.saggingGableRoof(segU, roofV, courtY + colH + entH, segL - 0.2, wingD - 0.2, roofH, { roofColor: roofC, gableWallColor: marble, segments: 2, antefixes: true });
      }
      stairFlightV(k, 0, W / 2 - 0.5, y, entryGapU * 0.86, 2.5, podH, 6, marble, 1);
      for (const su of [-1, 1]) {
        k.box(su * (entryGapU * 0.47), W / 2 - 1.75, y, 1.1, 2.5, podH + 0.35, trav, S.grandAshlar, S.marblePaving);
        k.statue(su * (entryGapU * 0.47), W / 2 - 1.5, courtY + 0.35, 2.4, P.agedBronze, false, false);
      }
      k.colRow(-entryGapU * 0.4, outerV, entryGapU * 0.4, outerV, 4, courtY, colH * 1.08, colR * 1.12, "corinthian", marble);
      k.colRow(-entryGapU * 0.4, innerV, entryGapU * 0.4, innerV, 4, courtY, colH * 1.08, colR * 1.12, "corinthian", marble);
      k.pedimentedRoof(0, roofV, courtY + colH * 1.08, wingD + 0.6, entryGapU + 0.6, entH * 1.15, {
        marbleColor: marble, friezeColor: giallo, roofColor: k.pickKilnTile(), pitch: 0.19, acroteria: true, turn: Math.PI / 2,
      });
    }
  }

  // East (+u) and West (-u) double-colonnade wings + FUR alternating exterior exedrae
  for (const su of [-1, 1]) {
    const outerU = su * (outerL / 2 - 0.45);
    const midU = su * (outerL / 2 - wingD * 0.52);
    const innerU = su * (outerL / 2 - wingD + 0.55);
    const roofU = su * (outerL / 2 - wingD / 2);
    k.box(outerU, 0, courtY, 0.95, outerW - 0.4, colH + entH, shade(marble, 0.94), S.grandAshlar);
    k.colRow(midU, -innerW / 2 - wingD * 0.2, midU, innerW / 2 + wingD * 0.2, nShort + 1, courtY, colH, colR, "corinthian", giallo);
    k.colRow(innerU, -innerW / 2 + 1.4, innerU, innerW / 2 - 1.4, Math.max(4, nShort - 1), courtY, colH, colR, "corinthian", marble);
    k.box(roofU, 0, courtY + colH, wingD + 0.2, innerW + 0.4, entH, marble, S.grandAshlar);
    k.saggingGableRoof(roofU, 0, courtY + colH + entH, innerW, wingD - 0.2, roofH, { roofColor: k.pickKilnTile(), gableWallColor: marble, turn: Math.PI / 2, segments: 3, antefixes: true });
    k.cyl(su * (outerL / 2 + 0.1), 0, courtY, 2.05, colH + entH, shade(marble, 0.96), 14, 2.05, S.grandAshlar);
    k.dome(su * (outerL / 2 + 0.1), 0, courtY + colH + entH, 2.1, 1.25, roofC, 14, S.terracottaRoof, true);
  }
  for (const sv of [-1, 1]) {
    for (const uFrac of [-0.34, 0, 0.34]) {
      if (sv === 1 && uFrac === 0) continue;
      const eu = outerL * uFrac;
      const ev = sv * (outerW / 2 + 0.08);
      if (uFrac === 0) {
        k.box(eu, ev + sv * 0.85, courtY, 7.6, 1.8, colH + entH, shade(marble, 0.96), S.grandAshlar);
        k.hip(eu, ev + sv * 0.85, courtY + colH + entH, 8.0, 2.2, 1.15, roofC, S.terracottaRoof);
      } else {
        k.cyl(eu, ev + sv * 0.15, courtY, 2.05, colH + entH, shade(marble, 0.96), 14, 2.05, S.grandAshlar);
        k.dome(eu, ev + sv * 0.15, courtY + colH + entH, 2.1, 1.25, roofC, 14, S.terracottaRoof, true);
      }
    }
  }

  // Central Garden Court: generous axial promenade keeping Shrine of Concordia & pool clear of quadrant beds
  const gardenL = innerL - 3.6;
  const gardenW = innerW - 3.6;
  const shrineL = Math.min(13.5, gardenL * 0.2);
  const shrineW = Math.min(9.0, gardenW * 0.22);
  const centralAisleW = Math.max(shrineW + 3.4, gardenW * 0.28);
  const quadL = Math.max(4.5, gardenL * 0.42);
  const quadW = Math.max(3.6, (gardenW - centralAisleW) * 0.44);

  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      const qu = su * (gardenL * 0.27);
      const qv = sv * (centralAisleW / 2 + quadW / 2 + 0.55);
      k.box(qu, qv, courtY, quadL + 0.7, quadW + 0.7, 0.34, trav, S.travertineAshlar, S.marblePaving);
      k.box(qu, qv, courtY + 0.24, quadL, quadW, 0.18, P.mossVelvet, S.shrubFoliage, S.shrubFoliage);
      // Pliny's giant grapevine pergolas (NH 14.11) shading the walkways
      const pergL = Math.min(11.0, quadL * 0.54);
      const pergW = Math.min(3.4, quadW * 0.46);
      for (const pu of [-pergL / 2 + 0.3, 0, pergL / 2 - 0.3]) {
        for (const pv of [-pergW / 2 + 0.25, pergW / 2 - 0.25]) {
          k.box(qu + pu, qv + pv, courtY + 0.34, 0.22, 0.22, 2.9, P.agedOak, S.timberGrain, undefined, 0, true);
        }
      }
      k.box(qu, qv, courtY + 3.2, pergL + 0.3, pergW + 0.3, 0.16, P.agedOak, S.timberGrain, undefined, 0, true);
      for (let gi = -2; gi <= 2; gi++) {
        k.dome(qu + gi * (pergL * 0.19), qv, courtY + 3.32, 1.32, 0.66, shade(P.ivyLeaf, 0.94 + (gi % 2) * 0.12), 8, S.ivyFoliage, true);
      }
      k.stonePine(qu + su * (quadL * 0.28), qv + sv * (quadW * 0.2), courtY + 0.36, Math.min(9.8, innerW * 0.2));
      k.cypress(qu - su * (quadL * 0.32), qv - sv * (quadW * 0.22), courtY + 0.36, 7.4);
    }
  }

  // Shrine of Concordia (Aedes Concordiae, Ovid Fasti 6.637) & balancing axial marble fountain basin (FUR)
  const shrineU = -gardenL * 0.13;
  const shrinePod = k.steppedPodium(shrineU, 0, courtY, shrineL, shrineW, 1.35, { stoneColor: trav, marbleColor: marble, parotidStatues: true });
  const shrineColH = Math.min(5.2, colH * 0.8);
  k.box(shrineU - shrinePod.stairDepth * 0.5 - 0.7, 0, shrinePod.topY, shrineL - shrinePod.stairDepth - 2.2, shrineW * 0.72, shrineColH, shade(marble, 0.96), S.grandAshlar);
  k.colRow(shrineU + shrineL / 2 - shrinePod.stairDepth - 0.5, -shrineW * 0.38, shrineU + shrineL / 2 - shrinePod.stairDepth - 0.5, shrineW * 0.38, 4, shrinePod.topY, shrineColH, 0.26, "corinthian", marble);
  k.pedimentedRoof(shrineU - shrinePod.stairDepth * 0.5, 0, shrinePod.topY + shrineColH, shrineL - shrinePod.stairDepth, shrineW * 0.92, 0.92, {
    marbleColor: marble, friezeColor: P.pompeianRed, roofColor: k.pickKilnTile(), pitch: 0.2, acroteria: true,
  });

  const poolU = gardenL * 0.14;
  const poolL = Math.min(14.5, gardenL * 0.22);
  const poolW = Math.min(8.0, gardenW * 0.19);
  k.box(poolU, 0, courtY, poolL, poolW, 0.72, marble, S.grandAshlar, S.marblePaving);
  k.box(poolU, 0, courtY + 0.56, poolL - 1.2, poolW - 1.2, 0.22, P.ceruleanWater);
  k.cyl(poolU, 0, courtY + 0.58, 1.15, 0.95, marble, 14, 0.85, S.grandAshlar, undefined, true);
  k.cyl(poolU, 0, courtY + 1.5, 0.45, 0.85, P.giltBronze, 10, 0.16, undefined, undefined, true);
  for (const sv of [-1, 1]) k.mossCushions(poolU, sv * (poolW / 2 - 0.3), courtY + 0.74, poolL * 0.65, 0.5, 5, 0.36);
  k.climbingIvy(outerL * 0.34, -outerW * 0.5 - 2.15, courtY + 0.15, colH * 0.82, -Math.PI / 2);
  k.climbingIvy(-outerL * 0.5 - 2.15, 0, courtY + 0.15, colH * 0.78, Math.PI);
  return k.out;
}

// ============================================================================
// 3. MACELLUM OF LIVIA (MACELLUM LIVIAE) — a3-macellum-liviae
// ============================================================================

function buildMacellumLiviae(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(32, ctx.p.L);
  const W = Math.max(16, ctx.p.W);
  const H = Math.max(5.5, ctx.p.H);
  const y = ctx.p.y;
  const brick = mix(ctx.brick, P.opusBrick, 0.55);
  const trav = P.travertine;
  const marble = P.carraraMarble;
  const roofC = k.pickKilnTile();

  // Raised Esquiline market terrace with front gateway stair recess, warm cobblestone court & marble axial walk
  const platH = 0.55;
  const endD = Math.min(4.8, L * 0.072);
  const innerL = L - endD * 2 - 2.4;
  const gateW = Math.min(13.2, innerL * 0.22);
  const stairRecess = 1.2;
  k.box(0, -stairRecess * 0.5, y, L - 0.6, W - 0.6 - stairRecess, platH, shade(trav, 0.94), S.travertineAshlar, S.cobbleCourt);
  const macApronL = Math.max(4, (L - 0.6 - gateW * 0.82) * 0.5);
  for (const su of [-1, 1]) {
    k.box(su * (gateW * 0.41 + macApronL * 0.5), W * 0.5 - 0.3 - stairRecess * 0.5, y, macApronL, stairRecess, platH, shade(trav, 0.94), S.travertineAshlar, S.cobbleCourt);
  }
  const courtY = y + platH;
  k.box(0, 0, courtY, L - 12.0, 3.0, 0.08, marble, undefined, S.opusSectileSquare);

  // Perimeter vaulted brick tabernae & portico colonnades (strictly inside [-L/2,+L/2] x [-W/2,+W/2])
  const wingH = H * 0.68;
  const entH = 0.62;
  const backD = Math.min(4.6, W * 0.19);
  const frontD = Math.min(3.6, W * 0.15);
  const backV = -W / 2 + 0.8 + backD / 2;
  const frontV = W / 2 - 0.8 - frontD / 2;

  // Rear (-v) long brick tabernae wing, arched shop openings, shaded Tuscan portico & upper timber balconies
  k.quoinedWallBox(0, backV, courtY, L - 2.0, backD, wingH, { wallColor: brick, quoinColor: trav, dadoColor: P.pompeianRed, surf: S.opusTestaceum, floors: 2 });
  const backBays = Math.max(8, Math.round(innerL / 4.2));
  const backArcH = wingH * 0.58;
  const backAw = Math.max(0.55, Math.min((innerL / backBays) * 0.58, backArcH * 0.65));
  const backAh = Math.max(0.35, Math.min(wingH * 0.32, backArcH - backAw * 0.5 - 0.35));
  k.arcade(0, backV + backD / 2 - 0.35, courtY, innerL, 0.9, backArcH, backBays, backAw, backAh, shade(brick, 0.95), 0, S.opusTestaceum);
  k.colRow(-innerL / 2 + 0.8, backV + backD / 2 + 1.45, innerL / 2 - 0.8, backV + backD / 2 + 1.45, backBays + 1, courtY, backArcH, 0.25, "tuscan", trav);
  k.box(0, backV + backD / 2 + 0.72, courtY + backArcH, innerL + 0.6, 1.9, 0.38, trav, S.travertineAshlar);
  k.saggingGableRoof(0, backV + 0.45, courtY + wingH, L - 2.8, backD + 0.9, 1.65, { roofColor: roofC, gableWallColor: P.limewashApricot, segments: 4, antefixes: true });
  for (const mu of [-innerL * 0.28, innerL * 0.28]) k.maenianum(mu, backV + backD / 2 + 0.55, courtY + wingH * 0.68, 5.2, 1.05, 0);

  // East (+u) and West (-u) short brick halls cleanly spanning between rear and front wings
  const endSpanV = Math.max(6, (frontV - frontD / 2) - (backV + backD / 2));
  const endMidV = (backV + backD / 2 + frontV - frontD / 2) / 2;
  const endBays = Math.max(3, Math.round(endSpanV / 3.8));
  for (const su of [-1, 1]) {
    const eu = su * (L / 2 - 1.1 - endD / 2);
    k.quoinedWallBox(eu, endMidV, courtY, endD, endSpanV + 0.4, wingH, { wallColor: brick, quoinColor: trav, surf: S.opusTestaceum, floors: 2 });
    k.colRow(eu - su * (endD / 2 + 1.2), endMidV - endSpanV * 0.42, eu - su * (endD / 2 + 1.2), endMidV + endSpanV * 0.42, endBays + 1, courtY, wingH * 0.58, 0.24, "tuscan", trav);
    k.saggingGableRoof(eu, endMidV, courtY + wingH, endSpanV - 0.2, endD - 0.2, 1.5, { roofColor: k.pickKilnTile(), gableWallColor: P.limewashApricot, turn: Math.PI / 2, segments: 2, antefixes: true });
    k.climbingIvy(eu - su * (endD / 2 + 0.04), endMidV, courtY + 0.2, wingH * 0.78, su > 0 ? Math.PI : 0);
  }

  // Front (+v) street facade: flanking arched tabernae & monumental triple-arched entrance gateway (CIL VI 1178)
  const sideSegL = Math.max(6, (L - 2.2 - gateW) / 2);
  const sideBays = Math.max(4, Math.round(sideSegL / 4.2));
  for (const su of [-1, 1]) {
    const segU = su * (gateW / 2 + sideSegL / 2);
    k.box(segU, frontV, courtY, sideSegL, frontD, wingH * 0.88, shade(brick, 0.97), S.opusTestaceum);
    k.arcade(segU, frontV + frontD / 2 - 0.32, courtY, sideSegL - 0.6, 0.72, wingH * 0.56, sideBays, (sideSegL / sideBays) * 0.58, wingH * 0.3, trav, 0, S.travertineAshlar);
    k.saggingGableRoof(segU, frontV, courtY + wingH * 0.88, sideSegL - 0.4, frontD - 0.2, 1.35, { roofColor: k.pickKilnTile(), gableWallColor: P.limewashCream, segments: 2, antefixes: true });
  }
  const gateH = wingH * 1.1;
  k.arcade(0, frontV, courtY, gateW, frontD * 0.82, gateH, 3, gateW * 0.22, gateH * 0.52, trav, 0, S.grandAshlar);
  k.colRow(-gateW * 0.44, frontV + frontD * 0.46, gateW * 0.44, frontV + frontD * 0.46, 4, courtY, gateH * 0.88, 0.27, "corinthian", marble);
  k.box(0, frontV, courtY + gateH, gateW + 0.6, frontD * 0.92, entH * 1.55, marble, S.grandAshlar);
  k.box(0, frontV + frontD * 0.47, courtY + gateH + 0.2, gateW * 0.58, 0.16, entH * 0.95, P.gialloAntico, undefined, undefined, 0, true);
  k.pedimentedRoof(0, frontV, courtY + gateH + entH * 1.55, frontD * 0.85, gateW * 0.72, 0.52, { marbleColor: marble, roofColor: roofC, pitch: 0.18, acroteria: true, turn: Math.PI / 2 });
  stairFlightV(k, 0, W / 2 - 0.35, y, gateW * 0.78, 1.15, platH, 3, trav, 1);

  // Central Circular Marble Tholos (fish & provision pavilion with bell-flared conical terracotta roof)
  const tholosR = Math.min(4.6, (W - backD - frontD) * 0.28);
  const tholosColH = wingH * 0.84;
  k.cyl(0, 0.2, courtY, tholosR + 0.65, 0.48, trav, 20, tholosR + 0.6, S.travertineAshlar, S.marblePaving);
  k.cyl(0, 0.2, courtY + 0.48, tholosR * 0.54, 0.78, marble, 16, tholosR * 0.52, S.grandAshlar, S.marblePaving, true);
  k.cyl(0, 0.2, courtY + 1.14, tholosR * 0.42, 0.18, P.ceruleanWater, 14, tholosR * 0.42, undefined, undefined, true);
  k.cyl(0, 0.2, courtY + 1.24, 0.32, 0.92, P.agedBronze, 8, 0.14, undefined, undefined, true);
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2;
    k.col(Math.cos(ang) * tholosR * 0.88, 0.2 + Math.sin(ang) * tholosR * 0.88, courtY + 0.48, 0.22, tholosColH, "corinthian", marble);
  }
  k.ring(0, 0.2, courtY + 0.48 + tholosColH, tholosR * 1.02, tholosR * 1.02, 0.75, 0.56, marble, { seg: 20, surf: S.grandAshlar });
  k.bellConicalRoof(0, 0.2, courtY + 0.48 + tholosColH + 0.54, tholosR * 1.08, 2.85, roofC, S.terracottaRoof, 24, P.giltBronze);
  k.mossCushions(0, 0.2 + tholosR + 0.35, courtY + 0.5, 2.2, 0.4, 4, 0.34);

  // Timber market stalls with plant-dyed linen awnings, wares, amphorae, statue & Mensa Ponderaria
  const awnings = [P.awningMadder, P.awningSaffron, P.awningWoad, P.awningLinen];
  const wares = [P.pompeianRed, P.pompeianOchre, P.mossVelvet, P.kilnTiles[0], P.limewashOchre];
  for (const su of [-1, 1]) {
    for (let si = 0; si < 4; si++) {
      const stallU = su * (tholosR + 5.4 + si * 5.6);
      if (Math.abs(stallU) > innerL / 2 - 3.2) continue;
      for (const sv of [-1, 1]) {
        const stallV = sv * 3.1 + 0.2;
        k.box(stallU, stallV, courtY, 2.9, 1.55, 0.92, P.agedOak, S.timberGrain, undefined, 0, true);
        for (const pu of [-1.32, 1.32]) k.box(stallU + pu, stallV - sv * 0.65, courtY, 0.12, 0.12, 2.25, P.darkTimber, S.timberGrain, undefined, 0, true);
        k.gable(stallU, stallV, courtY + 2.22, 3.25, 2.35, 0.48, awnings[(si + (sv > 0 ? 2 : 0)) % awnings.length], S.linenCloth, undefined, 0, true);
        for (let g = -1; g <= 1; g++) k.box(stallU + g * 0.85, stallV, courtY + 0.92, 0.62, 0.92, 0.24, wares[(si + g + 3) % wares.length], undefined, undefined, 0, true);
      }
      if (si % 2 === 0) {
        k.cyl(stallU + su * 1.75, -0.9, courtY, 0.24, 0.85, P.opusBrick, 8, 0.14, undefined, undefined, true);
        k.cyl(stallU + su * 2.15, -0.55, courtY, 0.22, 0.78, P.kilnTiles[2], 8, 0.13, undefined, undefined, true);
      }
    }
    k.cypress(su * (innerL / 2 - 2.6), -3.2, courtY, 6.4);
  }
  k.statue(-tholosR - 2.0, 2.8, courtY, 2.35, P.agedBronze, false, true);
  k.box(tholosR + 1.9, 3.2, courtY, 2.0, 0.95, 0.96, trav, S.travertineAshlar, S.marblePaving, 0, true);
  return k.out;
}

// ============================================================================
// 4. AUDITORIUM OF MAECENAS (HORTI MAECENATIS) — a3-auditorium-maecenas
// ============================================================================

function buildAuditoriumMaecenas(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(16, ctx.p.L);
  const W = Math.max(12, ctx.p.W);
  const H = Math.max(6, ctx.p.H);
  const y = ctx.p.y;
  const tufa = P.anisTufa;
  const brick = mix(ctx.brick, P.opusBrick, 0.5);
  const marble = P.carraraMarble;
  const trav = P.travertine;
  const roofC = k.pickKilnTile();

  // Sunken terraced Horti Maecenatis garden enclosure & opus reticulatum perimeter dwarf walls
  const terraceH = 0.65;
  k.box(0, 0, y, L - 0.6, W - 0.6, terraceH, shade(trav, 0.94), S.rusticAshlar, S.opusSectileSquare);
  const baseY = y + terraceH;
  for (const sv of [-1, 1]) {
    k.box(0, sv * (W / 2 - 0.72), baseY, L - 1.2, 0.52, 1.05, tufa, S.opusReticulatum);
    k.box(0, sv * (W / 2 - 0.72), baseY + 1.05, L - 1.0, 0.66, 0.16, trav, S.travertineAshlar, undefined, 0, true);
  }
  k.box(-L / 2 + 0.72, 0, baseY, 0.52, W - 1.2, 1.15, tufa, S.opusReticulatum);

  // Main Augustan opus reticulatum & brick hall with 6 painted garden-view niches per flank & barrel vault
  const hallL = L * 0.5;
  const hallW = W * 0.52;
  const hallU = L * 0.04;
  const wallH = H * 0.6;
  const vaultH = Math.min(3.1, H * 0.31);
  k.quoinedWallBox(hallU, 0, baseY, hallL, hallW, wallH, {
    wallColor: mix(tufa, brick, 0.42), quoinColor: trav, dadoColor: P.pompeianRed, surf: S.opusReticulatum, floors: 1,
  });
  const nicheSpan = hallL - 1.4;
  for (const sv of [-1, 1]) {
    const flankV = sv * (hallW / 2);
    k.box(hallU, flankV + sv * 0.06, baseY + 1.1, nicheSpan - 0.4, 0.18, wallH * 0.62, "#58784e", S.shrubFoliage, undefined, 0, true);
    k.arcade(hallU, flankV + sv * 0.36, baseY, nicheSpan, 0.62, wallH - 0.25, 6, (nicheSpan / 6) * 0.6, wallH * 0.48, brick, 0, S.opusTestaceum);
    k.box(hallU, flankV + sv * 0.38, baseY + wallH - 0.28, hallL + 0.4, 0.92, 0.42, trav, S.travertineAshlar);
    k.box(hallU, flankV - sv * 0.45, baseY + wallH + 0.1, hallL - 0.2, 1.05, vaultH * 0.36, shade(brick, 0.93), S.opusTestaceum);
  }
  k.vault(hallU, 0, baseY + wallH + 0.1, hallL + 0.25, hallW - 0.2, vaultH, roofC, 0, S.terracottaRoof, 14);
  k.box(hallU, 0, baseY + wallH + vaultH - 0.06, hallL + 0.35, 0.42, 0.26, shade(roofC, 0.85), S.terracottaRoof, undefined, 0, true);

  // Western semicircular apse drum (-u end), terracotta conch dome & stepped marble nymphaeum water-cascade rings
  const apseU = hallU - hallL / 2;
  const apseR = hallW * 0.48;
  k.ring(apseU, 0, baseY, apseR + 0.35, apseR + 0.35, 0.85, wallH, mix(tufa, brick, 0.48), { a0: Math.PI * 0.5, a1: Math.PI * 1.5, seg: 24, surf: S.opusReticulatum });
  k.ring(apseU, 0, baseY + wallH - 0.22, apseR + 0.55, apseR + 0.55, 1.05, 0.34, trav, { a0: Math.PI * 0.5, a1: Math.PI * 1.5, seg: 24, surf: S.travertineAshlar });
  k.dome(apseU, 0, baseY + wallH + 0.08, apseR + 0.2, vaultH * 0.88, shade(roofC, 0.94), 20, S.terracottaRoof);
  for (let tier = 0; tier < 3; tier++) {
    const tr = apseR + 0.55 + (2 - tier) * 0.34;
    k.ring(apseU, 0, baseY + tier * 0.26, tr, tr, 0.36, 0.26, marble, { a0: Math.PI * 0.65, a1: Math.PI * 1.35, seg: 16, surf: S.marblePaving, detail: true });
  }
  k.ring(apseU, 0, baseY + 0.06, apseR + 1.55, apseR + 1.55, 0.62, 0.2, P.ceruleanWater, { a0: Math.PI * 0.68, a1: Math.PI * 1.32, seg: 16, detail: true });

  // Eastern Augustan Ionic marble prothyron porch (+u end) flanked by Virgil & Horace poet statues
  const porchU = hallU + hallL / 2 + 1.45;
  const porchL = Math.min(3.4, L * 0.13);
  const porchW = hallW * 0.72;
  const porchPod = k.steppedPodium(porchU + 0.35, 0, baseY, porchL + 1.1, porchW, 0.85, { stoneColor: trav, marbleColor: marble, stairWidthFrac: 0.78 });
  const porchColH = wallH - 0.85;
  k.colRow(porchU + porchL * 0.35, -porchW * 0.42, porchU + porchL * 0.35, porchW * 0.42, 4, porchPod.topY, porchColH, 0.24, "ionic", marble);
  k.pedimentedRoof(porchU - 0.25, 0, porchPod.topY + porchColH, porchL, porchW * 0.94, 0.72, {
    marbleColor: marble, friezeColor: P.pompeianOchre, roofColor: k.pickKilnTile(), pitch: 0.2, acroteria: true,
  });
  for (const sv of [-1, 1]) k.statue(porchU + porchL * 0.65, sv * (porchW * 0.56), baseY, 2.3, marble, false, true);

  // Horti Maecenatis terraced garden strips: curbed earth beds with organic sage/laurel shrub mounds (no green planks)
  for (const sv of [-1, 1]) {
    const stripV = sv * (hallW / 2 + (W / 2 - hallW / 2 - 0.9) * 0.52);
    k.box(hallU, stripV, baseY, hallL * 0.82, 1.5, 0.24, "#74644b", S.beatenEarth, S.beatenEarth, 0, true);
    const nBushes = Math.max(4, Math.min(8, Math.round((hallL * 0.72) / 1.9)));
    for (let bi = 0; bi < nBushes; bi++) {
      const bu = hallU - hallL * 0.34 + (hallL * 0.68 * bi) / Math.max(1, nBushes - 1);
      k.dome(bu, stripV + ((bi % 3) - 1) * 0.16, baseY + 0.22, 0.44 + (bi % 3) * 0.08, 0.38 + (bi % 2) * 0.14, bi % 2 === 0 ? "#5a7545" : "#4d673b", 7, S.shrubFoliage, true);
    }
    k.climbingIvy(hallU - hallL * 0.28, sv * (hallW / 2 + 0.68), baseY + 0.2, wallH * 0.82, sv > 0 ? Math.PI / 2 : -Math.PI / 2);
    k.climbingIvy(hallU + hallL * 0.26, sv * (hallW / 2 + 0.68), baseY + 0.2, wallH * 0.72, sv > 0 ? Math.PI / 2 : -Math.PI / 2);
    k.mossCushions(hallU, sv * (hallW / 2 + 0.72), baseY + 0.15, hallL * 0.6, 0.4, 4, 0.34);
    k.cypress(L * 0.36, sv * (W * 0.36), baseY, 6.0);
  }
  k.stonePine(-L * 0.38, -W * 0.32, baseY, Math.min(6.4, W * 0.32));
  k.mossCushions(apseU - apseR - 0.95, 0, baseY + 0.18, 0.6, 2.4, 4, 0.35);
  return k.out;
}

// ============================================================================
// EXPORTED SHARD M33 BLUEPRINTS
// ============================================================================

export const MONUMENT_SHARD_M33: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a3-sette-sale",
      title: "Sette Sale (Cistern of the Baths of Trajan)",
      latinName: "Cisterna Thermarum Traiani (Sette Sale)",
      category: "monument",
      culture: "roman",
      eraSpan: [109, 2100],
      landmarkIds: ["a3-sette-sale"],
      dimensionsM: [60.3, 40.8, 10],
      materials: ["Opus testaceum brick masonry", "Travertine quoins & hydraulic stringcourses", "Opus signinum vaulted concrete", "Limewash plaster & kiln terracotta tiles"],
      tinyGladeDetails: [
        "Nine parallel barrel-vaulted reservoir chambers arrayed across the Oppian slope",
        "Alternating semicircular exedra drums, rectangular counterfort niches & lower relieving arcades",
        "Aqueduct specus castellum settling basin with cerulean water and bryophyte moss",
        "4th-century rooftop Domus sopra le Sette Sale with sagging kiln-tile roof, Corinthian loggia, apsidal triclinium & timber maenianum",
      ],
      historicalSources: ["LTUR V, 'Thermae Traiani: cisterna (Sette Sale)' (L. Cozza)", "Platner-Ashby (1929), pp. 534-536", "Claridge Rome (2010), pp. 322-324", "Lanciani FUR pl. 23"],
      districtTag: "Oppian Hill (Regio III)",
      audit: {
        passed: true,
        auditedBy: "critic-c06",
        vertexCount: 16861,
        triangleCount: 7811,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Clamped lower 9-bay flank relieving arcade arch-spans safely across height scales; verified 9 parallel barrel vaults, aqueduct castellum, rooftop Domus & exterior ivy/moss.",
      },
    },
    build: buildSetteSale,
  },
  {
    meta: {
      id: "monument:rome:a3-porticus-liviae",
      title: "Porticus of Livia",
      latinName: "Porticus Liviae",
      category: "monument",
      culture: "roman",
      eraSpan: [-7, 1000],
      landmarkIds: ["a3-porticus-liviae"],
      dimensionsM: [115, 75, 10],
      materials: ["Carrara marble Corinthian colonnades", "Giallo antico inner ambulatory shafts", "Travertine retaining podium", "Kiln-fired terracotta tegulae & imbrices"],
      tinyGladeDetails: [
        "Double-aisled Corinthian quadriporticus (porticus duplex) reconstructed from the Severan Marble Plan",
        "Alternating semicircular and rectangular exterior exedrae & monumental Clivus Suburanus Corinthian propylon",
        "Central prostyle marble Shrine of Concordia (Aedes Concordiae) balanced by an axial marble fountain basin",
        "Four aged-oak grapevine pergola arbors honoring Pliny's celebrated Porticus Liviae vine, flanked by stone pines & cypresses",
      ],
      historicalSources: ["Lanciani FUR pl. 23 & Severan Marble Plan fr. 10g-p, 11a", "Ovid, Fasti 6.637-648; Pliny, NH 14.11; Dio Cassius 54.23, 55.8", "LTUR IV, 'Porticus Liviae' (C. Panella)", "Platner-Ashby (1929), p. 423"],
      districtTag: "Oppian Hill (Regio III)",
      audit: {
        passed: true,
        auditedBy: "critic-c06",
        vertexCount: 39218,
        triangleCount: 19182,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Recessed front retaining podium around propylon stair so all 6 marble steps rise unburied from ground y; added climbing ivy on exterior exedrae & verified Shrine of Concordia & grapevine pergolas.",
      },
    },
    build: buildPorticusLiviae,
  },
  {
    meta: {
      id: "monument:rome:a3-macellum-liviae",
      title: "Macellum of Livia",
      latinName: "Macellum Liviae",
      category: "monument",
      culture: "roman",
      eraSpan: [-7, 1000],
      landmarkIds: ["a3-macellum-liviae"],
      dimensionsM: [80, 25, 8],
      materials: ["Opus testaceum brick tabernae", "Travertine Tuscan colonnades & triple entrance arch", "Cobblestone & opus sectile courtyard paving", "Plant-dyed linen awnings & kiln terracotta tiles"],
      tinyGladeDetails: [
        "Central circular marble tholos fish-and-meat pavilion with bell-flared conical terracotta roof & bronze fountain",
        "Two-storey quoined brick tabernae wings with arched shop openings, shaded Tuscan porticoes & oak maeniana",
        "Monumental triple-arched Esquiline entrance gateway with giallo antico dedicatory inscription panel",
        "Timber provision stalls under madder, saffron & woad awnings, terracotta amphorae, bronze statue & stone mensa ponderaria",
      ],
      historicalSources: ["Lanciani FUR pl. 24; CIL VI 1178 (364-378 CE restoration)", "LTUR III, 'Macellum Liviae' (G. Pisani Sartorio)", "Platner-Ashby (1929), p. 322; Claridge Rome (2010), p. 339", "C. De Ruyt, Macellum (1983), pp. 163-172"],
      districtTag: "Esquiline Hill (Regio V)",
      audit: {
        passed: true,
        auditedBy: "critic-c06",
        vertexCount: 20798,
        triangleCount: 9840,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Recessed front terrace to unbury all 3 entrance gateway steps, raised courtyard maeniana knee-braces clear of the Tuscan portico entablature, and clamped rear tabernae arch proportions.",
      },
    },
    build: buildMacellumLiviae,
  },
  {
    meta: {
      id: "monument:rome:a3-auditorium-maecenas",
      title: "Auditorium of Maecenas",
      latinName: "Auditorium Maecenatis (Horti Maecenatis)",
      category: "monument",
      culture: "roman",
      eraSpan: [-30, 2100],
      landmarkIds: ["a3-auditorium-maecenas"],
      dimensionsM: [26.9, 19.7, 10],
      materials: ["Augustan opus reticulatum tufa masonry", "Opus testaceum brick blind arcades", "Carrara marble cascade rings & Ionic prothyron", "Pompeian red stucco dado & Third Style fresco alcoves"],
      tinyGladeDetails: [
        "Broad semicircular Augustan concrete barrel vault over the sunken opus reticulatum banquet & recitation hall",
        "Six arched Third Style garden-view fresco niches (hortus conclusus) articulating both long flanks",
        "Western semicircular apse drum with terracotta half-dome conch & stepped marble nymphaeum water-cascade rings",
        "Eastern Ionic marble prothyron flanked by Augustan poet statues, climbing Hedera ivy, cypresses & umbrella stone pine",
      ],
      historicalSources: ["Lanciani FUR pl. 23-24; BullCom (1874), pp. 137-170", "LTUR III, 'Horti Maecenatis: Auditorium' (C. Häuber)", "Platner-Ashby (1929), pp. 269, 323; Claridge Rome (2010), pp. 331-333", "M. de Vos, L'Auditorium di Mecenate (1983)"],
      districtTag: "Esquiline Hill (Regio V)",
      audit: {
        passed: true,
        auditedBy: "critic-c06",
        vertexCount: 10081,
        triangleCount: 4743,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Verified sunken opus reticulatum hall, 6 garden-fresco flank niches, barrel vault, western stepped water-cascade apse, eastern Ionic prothyron & Horti Maecenatis garden bounds.",
      },
    },
    build: buildAuditoriumMaecenas,
  },
];
