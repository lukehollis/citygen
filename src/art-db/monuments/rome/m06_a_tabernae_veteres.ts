// Central Tiny Glade Art Database — Rome Monument Shard m06
// Republican Forum Romanum Commercial & Judicial Architecture:
//   1. a-tabernae-veteres   — Tabernae Veteres (The Old Shops, c. 500–170 BC)
//   2. a-tabernae-novae     — Tabernae Novae (The New Shops, c. 400–179 BC)
//   3. a-basilica-sempronia — Basilica Sempronia (Ti. Sempronius Gracchus, 170–54 BC)
//   4. a-basilica-opimia    — Basilica Opimia (L. Opimius beside Concordia, 121–7 BC)

import {
  makeFacadeSurf,
  TG_ROMAN_PALETTE,
  TG_SURF,
  TgCityKit,
} from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import {
  FACADE,
  mix,
  shade,
  type Solid,
  type Surface,
} from "@/worlds/cities/engine/solids";

/**
 * Geometry-safe Roman ashlar/brick arcade helper guaranteeing positive arch springings
 * and non-degenerate spandrel margins at any arbitrary `ctx.p` footprint scale.
 */
function safeArcade(
  k: TgCityKit,
  u: number,
  v: number,
  y: number,
  w: number,
  d: number,
  h: number,
  n: number,
  awFrac: number,
  ahFrac: number,
  color: string,
  turn = 0,
  surf: Surface = TG_SURF.travertineAshlar,
  detail = false
): void {
  const count = Math.max(1, Math.round(n));
  if (w < 1.1 || h < 1.25) {
    k.box(u, v, y, Math.max(0.4, w), Math.max(0.25, d), Math.max(0.4, h), color, surf, undefined, turn, detail);
    return;
  }
  const bay = w / count;
  const aw = Math.max(0.36, Math.min(bay * awFrac, bay * 0.76, (h - 0.55) * 1.45));
  const ah = Math.max(0.32, Math.min(h * ahFrac, h - aw * 0.5 - 0.34));
  k.arcade(u, v, y, w, d, h, count, aw, ah, color, turn, surf, detail);
}

/**
 * Builds a wide-front stepped stone crepidoma / Forum stair run facing `+v`
 * (the canonical Mused `WIDE_FRONT` orientation for Roman `market` and `basilica` landmarks).
 */
function buildForumFrontStairs(
  k: TgCityKit,
  u: number,
  vFrontEdge: number,
  y: number,
  stairW: number,
  stairRun: number,
  podH: number,
  stepColor: string,
  cheekColor: string,
  cheekW: number,
  statueColor?: string
): void {
  if (stairRun < 0.35 || podH < 0.22 || stairW < 1.2) return;
  const stepsN = Math.max(3, Math.min(12, Math.round(podH / 0.24)));
  const innerW = Math.max(0.8, stairW - cheekW * 2);

  for (let i = 0; i < stepsN; i++) {
    const sh = (podH * (i + 1)) / stepsN;
    const run = stairRun * (1 - i / stepsN);
    const sv = vFrontEdge - stairRun + run * 0.5;
    k.box(
      u,
      sv,
      y,
      innerW,
      run,
      sh,
      shade(stepColor, 0.96 + (i % 2) * 0.02),
      TG_SURF.travertineAshlar,
      TG_SURF.marblePaving
    );
  }

  if (cheekW >= 0.35) {
    for (const side of [-1, 1]) {
      const cu = u + side * (innerW * 0.5 + cheekW * 0.5);
      const cv = vFrontEdge - stairRun * 0.5;
      k.box(
        cu,
        cv,
        y,
        cheekW,
        stairRun,
        podH * 0.86,
        cheekColor,
        TG_SURF.grandAshlar,
        TG_SURF.travertineAshlar
      );
      k.box(
        cu,
        cv,
        y + podH * 0.86,
        cheekW + 0.14,
        stairRun + 0.14,
        podH * 0.14,
        shade(cheekColor, 1.05),
        TG_SURF.travertineAshlar,
        TG_SURF.marblePaving
      );
      if (statueColor) {
        k.statue(
          cu,
          vFrontEdge - Math.min(0.85, stairRun * 0.38),
          y + podH,
          Math.min(2.15, Math.max(1.25, podH * 1.35)),
          statueColor,
          false,
          false
        );
      }
    }
  }
}

// ---------------------------------------------------------------------------------------------------
// 1. TABERNAE VETERES (The Old Shops — South Side of the Forum Romanum, c. 500–170 BC)
// ---------------------------------------------------------------------------------------------------

function buildTabernaeVeteres(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(4.5, ctx.p.L);
  const W = Math.max(4.5, ctx.p.W);
  const H = Math.max(3.5, ctx.p.H);
  const { y } = ctx.p;

  const tufa = ctx.p.color ?? TG_ROMAN_PALETTE.anisTufa;
  const peperino = TG_ROMAN_PALETTE.peperino;
  const wallOchre = mix(tufa, TG_ROMAN_PALETTE.limewashOchre, 0.52);
  const roofBase = mix(ctx.roof, TG_ROMAN_PALETTE.kilnTiles[2], 0.5);

  const podH = Math.min(0.54, H * 0.09);
  const totalL = L * 0.97;
  const totalW = W * 0.94;

  // Silex-basalt Forum street curb & stepped cappellaccio/peperino stylobate
  k.box(
    0,
    0,
    y,
    totalL,
    totalW,
    podH * 0.52,
    shade(peperino, 0.9),
    TG_SURF.rusticAshlar,
    TG_SURF.cobbleCourt
  );
  k.box(
    0,
    -totalW * 0.03,
    y + podH * 0.52,
    totalL - 0.3,
    totalW * 0.9,
    podH * 0.48,
    shade(tufa, 0.96),
    TG_SURF.travertineAshlar,
    TG_SURF.travertineAshlar
  );

  const topY = y + podH;
  // Narrow cobbled angiportus cross-passage leading south toward Scipio's atrium & the Velabrum
  const hasAlley = L >= 26;
  const alleyW = hasAlley ? Math.min(3.4, L * 0.042) : 0;
  const alleyCenterU = hasAlley ? -totalL * 0.12 : 0;

  const ranges: { uCenter: number; segL: number }[] = hasAlley
    ? [
        {
          uCenter: (-totalL * 0.5 + (alleyCenterU - alleyW * 0.5)) * 0.5,
          segL: alleyCenterU - alleyW * 0.5 - -totalL * 0.5,
        },
        {
          uCenter: (alleyCenterU + alleyW * 0.5 + totalL * 0.5) * 0.5,
          segL: totalL * 0.5 - (alleyCenterU + alleyW * 0.5),
        },
      ]
    : [{ uCenter: 0, segL: totalL - 0.5 }];

  // Cobbled angiportus lane & overhead timber-and-tufa tie arch
  if (hasAlley && alleyW > 1.4) {
    k.box(
      alleyCenterU,
      0,
      topY - podH * 0.44,
      alleyW,
      totalW * 0.92,
      podH * 0.46,
      TG_ROMAN_PALETTE.silexBasalt,
      undefined,
      TG_SURF.silexBasalt,
      0,
      true
    );
    const bridgeH = Math.max(1.45, H * 0.28);
    const bridgeY = topY + Math.max(2.1, H * 0.38);
    safeArcade(
      k,
      alleyCenterU,
      -totalW * 0.08,
      bridgeY - bridgeH * 0.45,
      alleyW + 0.5,
      totalW * 0.44,
      bridgeH,
      1,
      0.68,
      0.52,
      peperino,
      0,
      TG_SURF.rusticAshlar
    );
    k.saggingGableRoof(
      alleyCenterU,
      -totalW * 0.08,
      bridgeY + bridgeH * 0.55,
      alleyW + 0.4,
      totalW * 0.46,
      Math.max(0.55, totalW * 0.08),
      {
        roofColor: shade(roofBase, 0.95),
        gableWallColor: wallOchre,
        eaveOverhang: 0.22,
        segments: 1,
      }
    );
  }

  const bodyH = (H - podH) * 0.72;
  const roofH = Math.max(0.95, (H - podH) * 0.28);
  const cellDepth = totalW * 0.58;
  const cellCenterV = -totalW * 0.17;
  const porticoColV = totalW * 0.31;
  const shopFaceV = cellCenterV + cellDepth * 0.5;
  const portH = bodyH * 0.62;

  const awningColors = [
    TG_ROMAN_PALETTE.awningMadder,
    TG_ROMAN_PALETTE.awningLinen,
    TG_ROMAN_PALETTE.awningSaffron,
  ];

  for (let rIdx = 0; rIdx < ranges.length; rIdx++) {
    const { uCenter, segL } = ranges[rIdx];
    if (segL < 3.0) continue;

    // Quoined Republican tufa & ochre-limewash shop range (ground taberna + pergula mezzanine)
    const facadeSurf = makeFacadeSurf(FACADE.domus, bodyH * 0.5, topY, 3.8, true);
    k.quoinedWallBox(uCenter, cellCenterV, topY, segL - 0.35, cellDepth, bodyH, {
      wallColor: wallOchre,
      quoinColor: peperino,
      dadoColor: TG_ROMAN_PALETTE.pompeianRed,
      surf: facadeSurf,
      floors: 2,
      quoins: true,
    });

    // Sagging 6-swatch kiln terracotta roof with Etrusco-Italic eaves antefixes
    const segCount = Math.max(2, Math.min(5, Math.round(segL / 13)));
    k.saggingGableRoof(
      uCenter,
      cellCenterV,
      topY + bodyH,
      segL - 0.55,
      cellDepth,
      roofH,
      {
        roofColor: mix(roofBase, k.pickKilnTile(), 0.35),
        gableWallColor: shade(wallOchre, 0.97),
        eaveOverhang: Math.min(0.34, W * 0.032),
        segments: segCount,
        antefixes: true,
      }
    );

    // Classical terracotta ridge smoke-vent tiles (zero medieval tall brick chimneys)
    const nVents = Math.max(1, Math.floor(segL / 16));
    for (let vIdx = 0; vIdx < nVents; vIdx++) {
      const vu =
        uCenter - segL * 0.32 + ((segL * 0.64) * vIdx) / Math.max(1, nVents - 1);
      k.box(
        vu,
        cellCenterV,
        topY + bodyH + roofH - 0.08,
        0.65,
        0.52,
        0.26,
        TG_ROMAN_PALETTE.kilnTiles[4],
        TG_SURF.terracottaRoof,
        undefined,
        0,
        true
      );
    }

    // Archaic Tuscan peperino portico colonnade along the sunny Forum frontage (+v)
    const nBays = Math.max(2, Math.round(segL / 4.5));
    const bayW = (segL - 0.8) / nBays;
    const colR = Math.min(0.32, Math.max(0.18, bayW * 0.068));
    k.colRow(
      uCenter - segL * 0.5 + 0.5,
      porticoColV,
      uCenter + segL * 0.5 - 0.5,
      porticoColV,
      nBays + 1,
      topY,
      portH * 0.88,
      colR,
      "tuscan",
      shade(tufa, 1.02),
      TG_ROMAN_PALETTE.pompeianRed
    );

    // Seasoned oak architrave beam & molded tufa portico fascia
    const portDepth = porticoColV - shopFaceV + colR * 1.4;
    const portCenterV = (porticoColV + shopFaceV) * 0.5;
    k.box(
      uCenter,
      porticoColV,
      topY + portH * 0.88,
      segL - 0.4,
      colR * 2.3,
      portH * 0.12,
      TG_ROMAN_PALETTE.agedOak,
      TG_SURF.timberGrain
    );
    k.box(
      uCenter,
      portCenterV,
      topY + portH,
      segL - 0.35,
      portDepth,
      0.22,
      shade(tufa, 1.03),
      TG_SURF.travertineAshlar
    );

    // Lean-to terracotta pentice roof over the covered portico walk
    k.gable(
      uCenter,
      portCenterV - portDepth * 0.12,
      topY + portH + 0.22,
      segL - 0.3,
      portDepth * 1.05,
      Math.max(0.42, portDepth * 0.22),
      mix(roofBase, TG_ROMAN_PALETTE.kilnTiles[1], 0.4),
      TG_SURF.terracottaRoof,
      wallOchre
    );

    // Individual butcher -> banker (argentariae) booths, Samnite gilt shields (Livy 9.40.16),
    // and C. Maenius' cantilevered 318 BC spectator balconies (maeniana, Festus 120L)
    for (let b = 0; b < nBays; b++) {
      const bu = uCenter - (segL - 0.8) * 0.5 + bayW * (b + 0.5);

      // Tufa pilaster pier between booths
      k.box(
        bu - bayW * 0.48,
        shopFaceV + 0.08,
        topY,
        0.34,
        0.26,
        portH,
        peperino,
        TG_SURF.rusticAshlar,
        undefined,
        0,
        true
      );

      // Dark recessed taberna opening + stone L-counter (mensa argentaria / laniena)
      const openW = Math.max(0.9, bayW * 0.62);
      const openH = Math.max(1.2, portH * 0.76);
      k.box(
        bu,
        shopFaceV + 0.04,
        topY + 0.04,
        openW,
        0.16,
        openH,
        "#2e2119",
        undefined,
        undefined,
        0,
        true
      );
      k.box(
        bu - openW * 0.14,
        shopFaceV + 0.42,
        topY,
        openW * 0.68,
        0.64,
        Math.min(0.92, openH * 0.42),
        TG_ROMAN_PALETTE.travertineWarm,
        TG_SURF.travertineAshlar,
        TG_SURF.marblePaving,
        0,
        true
      );

      // Banker's bronze coin-scale strongbox or terracotta amphora on alternating counters
      if ((b + rIdx) % 2 === 0) {
        k.box(
          bu - openW * 0.18,
          shopFaceV + 0.44,
          topY + Math.min(0.92, openH * 0.42),
          0.42,
          0.34,
          0.24,
          TG_ROMAN_PALETTE.giltBronze,
          undefined,
          undefined,
          0,
          true
        );
      } else {
        k.cyl(
          bu + openW * 0.24,
          shopFaceV + 0.48,
          topY,
          0.22,
          0.68,
          TG_ROMAN_PALETTE.opusBrick,
          8,
          0.12,
          undefined,
          undefined,
          true
        );
      }

      // Captured Samnite gilded/madder shields hung on the portico architrave (310 BC, Livy 9.40.16)
      const shieldColor =
        b % 2 === 0 ? TG_ROMAN_PALETTE.giltBronze : TG_ROMAN_PALETTE.pompeianRed;
      k.box(
        bu,
        porticoColV + colR + 0.08,
        topY + portH * 0.9,
        Math.min(0.62, bayW * 0.18),
        0.1,
        Math.min(0.62, portH * 0.22),
        shieldColor,
        undefined,
        undefined,
        0,
        true
      );

      // Periodic cantilevered oak maeniana spectator balconies & linen sun-awnings
      if (b % 3 === 1 && bayW >= 2.4) {
        const maenDepth = Math.min(1.05, (W * 0.5 - (shopFaceV + 0.5)) * 0.55);
        if (maenDepth >= 0.65) {
          k.maenianum(
            bu,
            porticoColV - maenDepth * 0.12,
            topY + portH + 0.34,
            Math.min(bayW * 0.92, 3.8),
            maenDepth,
            0
          );
        }
      } else if (b % 2 === 0) {
        const awnDepth = Math.min(1.15, W * 0.5 - porticoColV - 0.18);
        if (awnDepth >= 0.45) {
          k.gable(
            bu,
            porticoColV + awnDepth * 0.42,
            topY + portH * 0.76,
            bayW * 0.86,
            awnDepth,
            0.34,
            awningColors[(b + rIdx) % awningColors.length],
            TG_SURF.linenCloth,
            undefined,
            0,
            true
          );
        }
      }
    }

    // Rear (-v) Grotta Oscura tufa buttress pilasters facing Scipio's domus
    const nRearPiers = Math.max(3, Math.round(segL / 7.5));
    const rearWallV = cellCenterV - cellDepth * 0.5 - 0.12;
    for (let pIdx = 0; pIdx < nRearPiers; pIdx++) {
      const pu =
        uCenter -
        (segL - 1.4) * 0.5 +
        ((segL - 1.4) * pIdx) / Math.max(1, nRearPiers - 1);
      k.box(
        pu,
        rearWallV,
        topY,
        0.48,
        0.28,
        bodyH * 0.92,
        peperino,
        TG_SURF.rusticAshlar,
        undefined,
        0,
        true
      );
    }
  }

  // Honorific Republican bronze statue beside the angiportus Forum threshold
  k.statue(
    alleyCenterU + alleyW * 0.5 + 1.1,
    totalW * 0.38,
    topY,
    Math.min(1.9, H * 0.32),
    TG_ROMAN_PALETTE.agedBronze,
    false,
    true
  );

  // Cozy Tiny Glade 3D bryophyte moss cushions on exposed rear stylobate & alley curb + climbing Hedera ivy
  k.mossCushions(-totalL * 0.36, -totalW * 0.475, topY + 0.02, 3.6, 0.22, 5, 0.28);
  k.mossCushions(totalL * 0.32, -totalW * 0.475, topY + 0.02, 3.6, 0.22, 5, 0.28);
  k.mossCushions(alleyCenterU, totalW * 0.38, topY + 0.03, 1.8, 0.5, 3, 0.28);

  k.climbingIvy(-totalL * 0.5 + 0.25, cellCenterV, topY + 0.1, bodyH * 0.78, Math.PI);
  k.climbingIvy(totalL * 0.5 - 0.25, cellCenterV, topY + 0.1, bodyH * 0.74, 0);
  k.climbingIvy(
    totalL * 0.18,
    cellCenterV - cellDepth * 0.5,
    topY + 0.1,
    bodyH * 0.72,
    -Math.PI / 2
  );

  return k.out;
}

// ---------------------------------------------------------------------------------------------------
// 2. TABERNAE NOVAE (The New Shops — North Side of the Forum Romanum, c. 400–179 BC)
// ---------------------------------------------------------------------------------------------------

function buildTabernaeNovae(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(4.5, ctx.p.L);
  const W = Math.max(4.5, ctx.p.W);
  const H = Math.max(3.5, ctx.p.H);
  const { y } = ctx.p;

  const tufa = ctx.p.color ?? TG_ROMAN_PALETTE.anisTufa;
  const peperino = TG_ROMAN_PALETTE.peperino;
  const travWarm = TG_ROMAN_PALETTE.travertineWarm;
  const wallApricot = mix(tufa, TG_ROMAN_PALETTE.limewashApricot, 0.56);
  const roofMain = mix(ctx.roof, TG_ROMAN_PALETTE.kilnTiles[1], 0.45);

  const totalL = L * 0.97;
  const totalW = W * 0.94;
  const stepH = Math.min(0.66, H * 0.11);

  // Sunny 3-step south-facing peperino crepidoma along the north margin of the Forum
  for (let s = 0; s < 3; s++) {
    const frac = s / 3;
    const stepD = totalW * (1 - frac * 0.14);
    const stepCenterV = -totalW * 0.5 + stepD * 0.5;
    k.box(
      0,
      stepCenterV,
      y + (stepH * s) / 3,
      totalL - s * 0.28,
      stepD,
      stepH / 3 + 0.02,
      s === 0 ? shade(peperino, 0.92) : shade(tufa, 0.96 + s * 0.03),
      TG_SURF.travertineAshlar,
      TG_SURF.travertineAshlar
    );
  }

  const topY = y + stepH;
  const hasPavilions = L >= 28;
  const pavW = hasPavilions ? Math.min(8.2, totalL * 0.092) : 0;
  const midL = totalL - pavW * 2;

  const rangeH = (H - stepH) * 0.69;
  const mainRoofH = Math.max(0.9, (H - stepH) * 0.27);
  const cellDepth = totalW * 0.54;
  const cellCenterV = -totalW * 0.19;
  const arcadeV = totalW * 0.23;
  const shopWallV = cellCenterV + cellDepth * 0.5;

  // Central fire-resistant post-210 BC tufa-and-stucco argentariae body (Livy 26.27)
  if (midL >= 3.5) {
    const midFacade = makeFacadeSurf(FACADE.insula, rangeH * 0.5, topY, 4.1, true);
    k.quoinedWallBox(0, cellCenterV, topY, midL - 0.2, cellDepth, rangeH, {
      wallColor: wallApricot,
      quoinColor: peperino,
      dadoColor: TG_ROMAN_PALETTE.pompeianOchre,
      surf: midFacade,
      floors: 2,
      quoins: !hasPavilions,
    });

    // Multi-span sagging 6-swatch kiln terracotta roof over the central shop range
    k.saggingGableRoof(
      0,
      cellCenterV,
      topY + rangeH,
      midL - 0.3,
      cellDepth,
      mainRoofH,
      {
        roofColor: roofMain,
        gableWallColor: wallApricot,
        eaveOverhang: Math.min(0.35, W * 0.032),
        segments: Math.max(2, Math.min(5, Math.round(midL / 18))),
        antefixes: true,
      }
    );

    // Fireproof Gabine peperino & Aniene tufa stone-voussoir front arcade
    // (later absorbed into the Porticus/Basilica Fulvia-Aemilia in 179 BC, Livy 40.51)
    const nArches = Math.max(3, Math.round(midL / 4.4));
    const archBayW = midL / nArches;
    const arcH = rangeH * 0.68;

    safeArcade(
      k,
      0,
      arcadeV,
      topY,
      midL,
      0.86,
      arcH,
      nArches,
      0.64,
      0.56,
      shade(tufa, 1.01),
      0,
      TG_SURF.grandAshlar
    );

    // Engaged Doric/Tuscan stone half-columns & continuous peperino stringcourse cornice
    const colR = Math.min(0.3, Math.max(0.17, archBayW * 0.065));
    k.colRow(
      -midL * 0.5 + 0.32,
      arcadeV + 0.44,
      midL * 0.5 - 0.32,
      arcadeV + 0.44,
      nArches + 1,
      topY,
      arcH * 0.94,
      colR,
      "doric",
      travWarm
    );
    k.box(
      0,
      (arcadeV + shopWallV) * 0.5,
      topY + arcH,
      midL + 0.25,
      arcadeV - shopWallV + 1.15,
      0.28,
      shade(travWarm, 1.03),
      TG_SURF.travertineAshlar,
      TG_SURF.marblePaving
    );

    // Upper spectator terrace parapet (pluteum) along the sunny south-facing gallery
    k.box(
      0,
      arcadeV + 0.24,
      topY + arcH + 0.28,
      midL,
      0.32,
      Math.max(0.48, rangeH * 0.16),
      shade(tufa, 0.98),
      TG_SURF.travertineAshlar
    );

    // Bankers' booths (argentariae), iron-bound arcae strongboxes, Cimbrian/votive painted shields
    // (Cicero De Or. 2.266), woad/saffron sun-velaria, and timber maeniana balconies
    const sunVelaria = [
      TG_ROMAN_PALETTE.awningWoad,
      TG_ROMAN_PALETTE.awningSaffron,
      TG_ROMAN_PALETTE.awningLinen,
    ];

    for (let i = 0; i < nArches; i++) {
      const bu = -midL * 0.5 + archBayW * (i + 0.5);
      const boothW = Math.max(0.85, archBayW * 0.58);
      const boothH = Math.max(1.15, arcH * 0.72);

      // Shadowed argentaria doorway + polished travertine counting table (mensa)
      k.box(
        bu,
        shopWallV + 0.05,
        topY + 0.04,
        boothW,
        0.16,
        boothH,
        "#2a1f18",
        undefined,
        undefined,
        0,
        true
      );
      k.box(
        bu,
        shopWallV + 0.52,
        topY,
        boothW * 0.74,
        0.68,
        Math.min(0.94, boothH * 0.42),
        travWarm,
        TG_SURF.travertineAshlar,
        TG_SURF.marblePaving,
        0,
        true
      );

      // Iron-bound arca strongbox + gilt coin abacus tray
      k.box(
        bu + boothW * 0.2,
        shopWallV + 0.52,
        topY + Math.min(0.94, boothH * 0.42),
        0.38,
        0.32,
        0.22,
        TG_ROMAN_PALETTE.giltBronze,
        undefined,
        undefined,
        0,
        true
      );
      if (i % 2 === 1) {
        k.box(
          bu - boothW * 0.36,
          shopWallV + 0.48,
          topY,
          0.52,
          0.48,
          0.46,
          TG_ROMAN_PALETTE.silexBasalt,
          undefined,
          undefined,
          0,
          true
        );
      }

      // Painted votive shop signboard / shield mounted on the arcade spandrel
      k.box(
        bu,
        arcadeV + 0.46,
        topY + arcH * 0.78,
        Math.min(0.76, archBayW * 0.24),
        0.1,
        0.42,
        i % 2 === 0 ? TG_ROMAN_PALETTE.pompeianOchre : TG_ROMAN_PALETTE.pompeianRed,
        undefined,
        undefined,
        0,
        true
      );

      // Alternating cantilevered oak maeniana & taut south-sun cloth velaria
      if (i % 4 === 1 && archBayW >= 2.4) {
        const maenD = Math.min(0.98, W * 0.5 - arcadeV - 0.32);
        if (maenD >= 0.6) {
          k.maenianum(
            bu,
            arcadeV + 0.22 + maenD * 0.35,
            topY + arcH + 0.3,
            Math.min(archBayW * 0.9, 3.6),
            maenD,
            0
          );
        }
      } else if (i % 2 === 0) {
        const velD = Math.min(1.12, W * 0.5 - arcadeV - 0.24);
        if (velD >= 0.45) {
          k.gable(
            bu,
            arcadeV + 0.38 + velD * 0.42,
            topY + arcH * 0.72,
            archBayW * 0.84,
            velD,
            0.32,
            sunVelaria[i % sunVelaria.length],
            TG_SURF.linenCloth,
            undefined,
            0,
            true
          );
        }
      }
    }
  }

  // Two slightly taller flanking corner stair-pavilions (Argiletum west & Macellum/Sacra Via east)
  if (hasPavilions && pavW >= 3.2) {
    const pavH = (H - stepH) * 0.8;
    const pavDepth = totalW * 0.76;
    const pavCenterV = -totalW * 0.07;
    const pavRoofH = Math.max(0.95, (H - stepH) * 0.24);

    for (const side of [-1, 1]) {
      const pu = side * (totalL * 0.5 - pavW * 0.5);
      k.quoinedWallBox(pu, pavCenterV, topY, pavW, pavDepth, pavH, {
        wallColor: shade(tufa, 1.02),
        quoinColor: peperino,
        dadoColor: TG_ROMAN_PALETTE.pompeianRed,
        floors: 2,
        quoins: true,
      });

      // Ground arched portal facing the Forum (+v)
      safeArcade(
        k,
        pu,
        pavCenterV + pavDepth * 0.5 + 0.14,
        topY,
        pavW * 0.78,
        0.36,
        pavH * 0.56,
        1,
        0.58,
        0.54,
        peperino,
        0,
        TG_SURF.grandAshlar
      );

      // Transverse gabled terracotta roof (turn = PI/2 so small pediments face +v onto the Forum)
      k.saggingGableRoof(
        pu,
        pavCenterV,
        topY + pavH,
        pavDepth - 0.25,
        pavW - 0.25,
        pavRoofH,
        {
          roofColor: shade(roofMain, 0.94),
          gableWallColor: travWarm,
          turn: Math.PI / 2,
          eaveOverhang: 0.28,
          segments: 2,
          antefixes: true,
        }
      );

      // Honorific Republican bronze statue on front step pedestal
      k.statue(
        pu - side * (pavW * 0.28),
        totalW * 0.39,
        y + stepH * 0.34,
        Math.min(1.85, H * 0.31),
        TG_ROMAN_PALETTE.agedBronze,
        false,
        true
      );
    }
  }

  // Peperino Forum boundary bollards (cippi) along the sunny south step edge
  const nCippi = Math.max(3, Math.min(12, Math.floor(totalL / 9.5)));
  for (let cIdx = 0; cIdx < nCippi; cIdx++) {
    const cu =
      -totalL * 0.44 + ((totalL * 0.88) * cIdx) / Math.max(1, nCippi - 1);
    k.cyl(
      cu,
      totalW * 0.45,
      y + stepH * 0.33,
      0.19,
      0.62,
      peperino,
      8,
      0.16,
      TG_SURF.rusticAshlar,
      undefined,
      true
    );
  }

  // Cozy Tiny Glade moss cushions on the exposed shaded north (-v) crepidoma ledge & outer-wall climbing Hedera ivy
  k.mossCushions(-totalL * 0.3, -totalW * 0.48, topY + 0.02, 3.6, 0.22, 5, 0.28);
  k.mossCushions(totalL * 0.28, -totalW * 0.48, topY + 0.02, 3.6, 0.22, 5, 0.28);
  k.climbingIvy(-totalL * 0.5 - 0.04, -totalW * 0.08, topY + 0.1, rangeH * 0.82, Math.PI);
  k.climbingIvy(totalL * 0.5 + 0.04, -totalW * 0.08, topY + 0.1, rangeH * 0.78, 0);
  k.climbingIvy(0, cellCenterV - cellDepth * 0.5 - 0.04, topY + 0.1, rangeH * 0.75, -Math.PI / 2);

  return k.out;
}

// ---------------------------------------------------------------------------------------------------
// 3. BASILICA SEMPRONIA (Censor Ti. Sempronius Gracchus, 170–54 BC)
// ---------------------------------------------------------------------------------------------------

function buildBasilicaSempronia(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(5.0, ctx.p.L);
  const W = Math.max(5.0, ctx.p.W);
  const H = Math.max(4.0, ctx.p.H);
  const { y } = ctx.p;

  const tufa = ctx.p.color ?? TG_ROMAN_PALETTE.anisTufa;
  const peperino = TG_ROMAN_PALETTE.peperino;
  const travWarm = TG_ROMAN_PALETTE.travertineWarm;
  const clerestoryWall = mix(tufa, TG_ROMAN_PALETTE.limewashCream, 0.55);
  const roofMain = mix(ctx.roof, TG_ROMAN_PALETTE.kilnTiles[2], 0.5);

  const podH = Math.min(1.28, H * 0.092);
  const stairRun = Math.min(2.3, W * 0.095);
  const podL = Math.max(4, L - 1.1);
  const podW = Math.max(4, W - stairRun - 0.9);
  const podCenterV = -stairRun * 0.5;

  // Grotta Oscura tufa & peperino podium over the expropriated domus of Scipio Africanus (Livy 44.16.10)
  k.steppedPodium(0, podCenterV, y, podL, podW, podH, {
    stoneColor: tufa,
    marbleColor: travWarm,
    frontStairs: false,
  });

  // Broad Forum-facing (+v) flight of steps flanked by ashlar parotids;
  // western Vicus Tuscus parotid carries the famed archaic bronze Signum Vortumni (Livy 44.16.10)
  const frontEdgeV = W * 0.47;
  buildForumFrontStairs(
    k,
    0,
    frontEdgeV,
    y,
    podL * 0.82,
    stairRun,
    podH,
    travWarm,
    peperino,
    Math.min(1.6, podL * 0.045),
    TG_ROMAN_PALETTE.agedBronze
  );

  // Dedicated high pedestal for the Statue of Vortumnus grounded at Forum level (y) at the Vicus Tuscus corner (-u, +v)
  k.statue(
    -podL * 0.45,
    frontEdgeV - stairRun * 0.48,
    y,
    Math.min(2.35, H * 0.17),
    TG_ROMAN_PALETTE.giltBronze,
    false,
    true
  );

  const topY = y + podH;
  const clearH = H - podH;

  // Vitruvian (5.1.4-5) basilica proportions: two-storey surrounding aisles + soaring clerestory nave
  const aisleL = podL * 0.96;
  const aisleW = podW * 0.92;
  const aisleH = clearH * 0.55;
  const tier1H = aisleH * 0.56;
  const tier2H = aisleH * 0.44;

  // Enclosed rear/inner aisle ambulatory & absorbed front tabernae shell
  k.quoinedWallBox(0, podCenterV, topY, aisleL - 1.5, aisleW - 1.6, aisleH, {
    wallColor: shade(tufa, 0.96),
    quoinColor: peperino,
    dadoColor: TG_ROMAN_PALETTE.pompeianRed,
    floors: 2,
    quoins: true,
  });

  // Two-storey Vitruvian Forum portico (+v) with lower Tuscan & upper Ionic colonnades
  const nBays = Math.max(5, Math.round(aisleL / 5.2));
  const bayW = aisleL / nBays;
  const forumFaceV = podCenterV + aisleW * 0.5;

  // Tier 1: Grotta Oscura tufa opus quadratum ground arcade + engaged Tuscan peperino columns
  safeArcade(
    k,
    0,
    forumFaceV,
    topY,
    aisleL,
    1.15,
    tier1H,
    nBays,
    0.64,
    0.58,
    tufa,
    0,
    TG_SURF.grandAshlar
  );
  const colR1 = Math.min(0.38, Math.max(0.22, bayW * 0.075));
  k.colRow(
    -aisleL * 0.5 + 0.45,
    forumFaceV + 0.58,
    aisleL * 0.5 - 0.45,
    forumFaceV + 0.58,
    nBays + 1,
    topY,
    tier1H * 0.93,
    colR1,
    "tuscan",
    peperino
  );

  // Molded mid-entablature & Vitruvian pluteum parapet belt between storeys
  k.box(
    0,
    forumFaceV + 0.16,
    topY + tier1H - 0.22,
    aisleL + 0.45,
    1.55,
    0.38,
    shade(travWarm, 1.03),
    TG_SURF.travertineAshlar
  );

  // Absorbed argentariae counters inside the ground portico bays + 3 spectator maeniana balconies
  for (let b = 0; b < nBays; b++) {
    const bu = -aisleL * 0.5 + bayW * (b + 0.5);
    k.box(
      bu,
      forumFaceV - 0.85,
      topY,
      bayW * 0.54,
      0.58,
      Math.min(0.92, tier1H * 0.26),
      travWarm,
      TG_SURF.travertineAshlar,
      TG_SURF.marblePaving,
      0,
      true
    );
    if (
      (b === 1 || b === Math.floor(nBays * 0.5) || b === nBays - 2) &&
      bayW >= 2.6
    ) {
      const maenD = Math.min(0.95, W * 0.5 - (forumFaceV + 0.65));
      if (maenD >= 0.55) {
        k.maenianum(
          bu,
          forumFaceV + 0.52,
          topY + tier1H + 0.16,
          Math.min(bayW * 0.86, 3.8),
          maenD,
          0
        );
      }
    } else if (b % 2 === 0) {
      k.gable(
        bu,
        forumFaceV + 0.72,
        topY + tier1H * 0.74,
        bayW * 0.76,
        0.82,
        0.28,
        b % 4 === 0 ? TG_ROMAN_PALETTE.awningMadder : TG_ROMAN_PALETTE.awningSaffron,
        TG_SURF.linenCloth,
        undefined,
        0,
        true
      );
    }
  }

  // Tier 2: Upper gallery (ambulatorium) arcade + Ionic stuccoed columns & crowning aisle cornice
  safeArcade(
    k,
    0,
    forumFaceV - 0.06,
    topY + tier1H + 0.16,
    aisleL - 0.1,
    1.02,
    tier2H - 0.16,
    nBays,
    0.58,
    0.54,
    shade(tufa, 1.03),
    0,
    TG_SURF.travertineAshlar
  );
  k.colRow(
    -aisleL * 0.5 + 0.45,
    forumFaceV + 0.46,
    aisleL * 0.5 - 0.45,
    forumFaceV + 0.46,
    nBays + 1,
    topY + tier1H + 0.16,
    (tier2H - 0.22) * 0.92,
    colR1 * 0.84,
    "ionic",
    travWarm
  );
  k.box(
    0,
    forumFaceV + 0.12,
    topY + aisleH - 0.24,
    aisleL + 0.55,
    1.62,
    0.34,
    shade(travWarm, 1.05),
    TG_SURF.travertineAshlar
  );

  // Vicus Tuscus (-u) & Sacra Via (+u) short-end entrance arcades (turn = PI/2)
  const nSideBays = Math.max(3, Math.round(aisleW / 5.0));
  for (const su of [-1, 1]) {
    const endU = su * (aisleL * 0.5 - 0.38);
    safeArcade(
      k,
      endU,
      podCenterV,
      topY,
      aisleW - 0.6,
      0.92,
      tier1H,
      nSideBays,
      0.58,
      0.55,
      tufa,
      Math.PI / 2,
      TG_SURF.grandAshlar
    );
    k.colRow(
      endU + su * 0.48,
      podCenterV - (aisleW - 1.2) * 0.5,
      endU + su * 0.48,
      podCenterV + (aisleW - 1.2) * 0.5,
      nSideBays + 1,
      topY,
      tier1H * 0.92,
      colR1 * 0.9,
      "tuscan",
      peperino
    );
  }

  // Surrounding hipped/pentice kiln-terracotta aisle roof skirt below the clerestory
  const naveL = aisleL * 0.82;
  const naveW = aisleW * 0.52;
  const aisleStripDepth = (aisleW - naveW) * 0.5;
  for (const sv of [-1, 1]) {
    const stripV = podCenterV + sv * (naveW * 0.5 + aisleStripDepth * 0.5);
    k.saggingGableRoof(
      0,
      stripV,
      topY + aisleH + 0.1,
      aisleL - 0.2,
      aisleStripDepth + 0.35,
      Math.max(0.75, aisleStripDepth * 0.28),
      {
        roofColor: shade(roofMain, 0.96),
        gableWallColor: tufa,
        eaveOverhang: 0.26,
        segments: 3,
        antefixes: sv > 0,
      }
    );
  }

  // Soaring central timber-trussed clerestory nave (Aula Media)
  const naveWallH = clearH * 0.79;
  const naveRoofH = Math.max(1.35, clearH * 0.21);
  const clerestorySurf = makeFacadeSurf(FACADE.temple, naveWallH * 0.45, topY, 4.8, false);
  k.quoinedWallBox(0, podCenterV, topY, naveL, naveW, naveWallH, {
    wallColor: clerestoryWall,
    quoinColor: peperino,
    surf: clerestorySurf,
    floors: 2,
    quoins: true,
  });

  // Upper clerestory arched window arcades along both +v and -v nave flanks
  const clerBandY = topY + aisleH + Math.max(0.45, aisleStripDepth * 0.22);
  const clerBandH = Math.max(1.35, naveWallH - (clerBandY - topY) - 0.28);
  const nCler = Math.max(4, nBays - 2);
  for (const sv of [-1, 1]) {
    const cv = podCenterV + sv * (naveW * 0.5 + 0.12);
    safeArcade(
      k,
      0,
      cv,
      clerBandY,
      naveL - 1.4,
      0.34,
      clerBandH,
      nCler,
      0.52,
      0.5,
      travWarm,
      0,
      TG_SURF.travertineAshlar
    );
    // Dark recessed clerestory glazing shadow plane behind the stone arches
    k.box(
      0,
      podCenterV + sv * (naveW * 0.5 - 0.04),
      clerBandY + 0.12,
      naveL - 2.0,
      0.12,
      clerBandH * 0.76,
      "#302620",
      undefined,
      undefined,
      0,
      true
    );
  }

  // Projecting dentil cornice + grand 5-segment Tiny Glade sagging terracotta clerestory roof
  k.box(
    0,
    podCenterV,
    topY + naveWallH - 0.26,
    naveL + 0.65,
    naveW + 0.65,
    0.32,
    shade(travWarm, 1.05),
    TG_SURF.travertineAshlar
  );
  k.saggingGableRoof(0, podCenterV, topY + naveWallH, naveL, naveW, naveRoofH, {
    roofColor: roofMain,
    gableWallColor: clerestoryWall,
    sagAmount: Math.min(0.26, naveRoofH * 0.11),
    eaveOverhang: 0.42,
    segments: Math.max(3, Math.min(5, Math.round(naveL / 9))),
    antefixes: true,
  });

  // Rear axial magistrates' Tribunal apse (-v) with bell-flared conical terracotta cap
  const apseR = Math.min(3.2, W * 0.135, W * 0.5 + (podCenterV - aisleW * 0.5) + 0.8);
  if (apseR >= 1.2) {
    const apseV = Math.max(-W * 0.5 + apseR * 1.22, podCenterV - aisleW * 0.46);
    const apseH = aisleH * 0.88;
    k.cyl(0, apseV, topY, apseR, apseH, shade(tufa, 0.98), 18, undefined, TG_SURF.grandAshlar);
    k.bellConicalRoof(
      0,
      apseV,
      topY + apseH,
      apseR * 1.02,
      Math.max(1.25, apseR * 0.62),
      mix(roofMain, TG_ROMAN_PALETTE.kilnTiles[3], 0.4),
      TG_SURF.terracottaRoof,
      18,
      TG_ROMAN_PALETTE.giltBronze
    );
  }

  // Cozy Tiny Glade 3D moss cushions on exposed plinth/terrace ledges & outer-wall climbing Hedera ivy
  k.mossCushions(-podL * 0.34, podCenterV - podW * 0.5 - 0.14, y + podH * 0.18, 3.2, 0.22, 5, 0.3);
  k.mossCushions(podL * 0.32, podCenterV + podW * 0.5 - 0.35, topY + 0.04, 2.6, 0.4, 4, 0.3);
  k.mossCushions(0, podCenterV + naveW * 0.54, topY + aisleH + 0.14, 4.0, 0.45, 4, 0.3);

  k.climbingIvy(-aisleL * 0.5 - 0.12, podCenterV - aisleW * 0.22, topY + 0.1, aisleH * 0.82, Math.PI);
  k.climbingIvy(aisleL * 0.5 + 0.12, podCenterV + aisleW * 0.18, topY + 0.1, aisleH * 0.75, 0);
  k.climbingIvy(
    aisleL * 0.26,
    podCenterV - (aisleW - 1.6) * 0.5 - 0.04,
    topY + 0.1,
    aisleH * 0.84,
    -Math.PI / 2
  );

  return k.out;
}

// ---------------------------------------------------------------------------------------------------
// 4. BASILICA OPIMIA (Consul L. Opimius beside the Temple of Concord, 121–7 BC)
// ---------------------------------------------------------------------------------------------------

function buildBasilicaOpimia(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(5.0, ctx.p.L);
  const W = Math.max(5.0, ctx.p.W);
  const H = Math.max(4.0, ctx.p.H);
  const { y } = ctx.p;

  // 121 BC Opimian building program: Aniene tufa + Rome's earliest dated opus caementicium
  // paired with white-stuccoed travertine Hellenistic Corinthian/Ionic trim (Varro LL 5.156; Cic. Sest. 140)
  const tufa = ctx.p.color ?? TG_ROMAN_PALETTE.anisTufa;
  const travertine = TG_ROMAN_PALETTE.travertine;
  const stuccoWhite = mix(TG_ROMAN_PALETTE.carraraMarble, TG_ROMAN_PALETTE.limewashCream, 0.42);
  const roofTerracotta = mix(ctx.roof, TG_ROMAN_PALETTE.kilnTiles[0], 0.45);

  const podH = Math.min(1.62, H * 0.135);
  const stairRun = Math.min(2.2, W * 0.155);
  const podL = Math.max(4, L - 1.1);
  const podW = Math.max(4, W - stairRun - 0.85);
  const podCenterV = -stairRun * 0.5;

  // High Capitoline-slope concrete-and-tufa podium ('supra Graecostasin', Varro LL 5.156)
  k.steppedPodium(0, podCenterV, y, podL, podW, podH, {
    stoneColor: tufa,
    marbleColor: travertine,
    frontStairs: false,
  });

  // Comitium-facing (+v) ceremonial stone staircase flanked by senatorial bronze statues
  const frontEdgeV = W * 0.47;
  const stairW = podL * 0.52;
  buildForumFrontStairs(
    k,
    0,
    frontEdgeV,
    y,
    stairW,
    stairRun,
    podH,
    travertine,
    tufa,
    Math.min(1.25, podL * 0.045),
    TG_ROMAN_PALETTE.agedBronze
  );

  const topY = y + podH;
  const clearH = H - podH;

  // Flanking carved travertine terrace balustrades on either side of the central Comitium stairs
  const wingBalW = (podL - stairW) * 0.44;
  if (wingBalW >= 1.4) {
    for (const side of [-1, 1]) {
      const bu = side * (podL * 0.5 - wingBalW * 0.5 - 0.15);
      k.box(
        bu,
        podCenterV + podW * 0.5 - 0.22,
        topY,
        wingBalW,
        0.34,
        0.72,
        travertine,
        TG_SURF.travertineAshlar
      );
    }
  }

  // Main quoined Aniene-tufa & stuccoed senatorial basilica hall
  const hallL = podL * 0.82;
  const hallW = podW * 0.68;
  const hallCenterV = podCenterV - podW * 0.07;
  const aisleH = clearH * 0.56;
  const naveH = clearH * 0.78;
  const naveRoofH = Math.max(1.15, clearH * 0.22);

  // Lower side-aisle wings framing the central hall
  const wingW = podL * 0.94;
  const wingD = podW * 0.76;
  k.quoinedWallBox(0, hallCenterV, topY, wingW, wingD, aisleH, {
    wallColor: shade(stuccoWhite, 0.97),
    quoinColor: travertine,
    dadoColor: TG_ROMAN_PALETTE.pompeianRed,
    floors: 1,
    quoins: true,
  });

  // Twin flanking 2-bay travertine arcades on the Comitium (+v) front on either side of the porch
  const porchW = Math.min(wingW * 0.5, Math.max(3.6, L * 0.44));
  const sideWingSpan = (wingW - porchW) * 0.5;
  const frontWallV = hallCenterV + wingD * 0.5;
  if (sideWingSpan >= 2.2) {
    for (const side of [-1, 1]) {
      const wu = side * (porchW * 0.5 + sideWingSpan * 0.5);
      safeArcade(
        k,
        wu,
        frontWallV + 0.16,
        topY,
        sideWingSpan - 0.2,
        0.52,
        aisleH * 0.92,
        Math.max(1, Math.round(sideWingSpan / 3.4)),
        0.58,
        0.54,
        travertine,
        0,
        TG_SURF.grandAshlar
      );
      k.saggingGableRoof(
        wu,
        hallCenterV,
        topY + aisleH,
        sideWingSpan - 0.25,
        wingD - 0.2,
        Math.max(0.68, wingD * 0.14),
        {
          roofColor: shade(roofTerracotta, 0.95),
          gableWallColor: stuccoWhite,
          eaveOverhang: 0.24,
          segments: 1,
          antefixes: true,
        }
      );
    }
  }

  // Hexastyle white-stuccoed Corinthian/Ionic prostyle Chalcidicum porch facing the Comitium (+v)
  // ('monumentum illud Opimi', Cicero Pro Sestio 140)
  const porchDepth = Math.max(1.6, Math.min(2.8, frontEdgeV - stairRun - frontWallV + 0.8));
  const porchColV = Math.min(podCenterV + podW * 0.46, frontWallV + porchDepth * 0.78);
  const colH = aisleH * 0.95;
  const nPorchCols = porchW >= 11 ? 6 : 4;
  const colR = Math.min(0.34, Math.max(0.19, (porchW / Math.max(1, nPorchCols - 1)) * 0.12));

  k.colRow(
    -porchW * 0.5 + 0.35,
    porchColV,
    porchW * 0.5 - 0.35,
    porchColV,
    nPorchCols,
    topY,
    colH,
    colR,
    "corinthian",
    stuccoWhite
  );
  // Inner anta columns framing the monumental bronze basilica portal
  for (const side of [-1, 1]) {
    k.col(
      side * (porchW * 0.5 - 0.35),
      (porchColV + frontWallV) * 0.5,
      topY,
      colR * 0.92,
      colH,
      "ionic",
      travertine
    );
  }
  // Monumental bronze double doors & molded travertine lintel inside the chalcidicum
  const doorW = Math.min(2.8, porchW * 0.26);
  const doorH = colH * 0.72;
  k.box(
    0,
    frontWallV + 0.12,
    topY,
    doorW + 0.7,
    0.28,
    doorH + 0.45,
    travertine,
    TG_SURF.grandAshlar
  );
  k.box(
    0,
    frontWallV + 0.22,
    topY + 0.06,
    doorW,
    0.18,
    doorH,
    TG_ROMAN_PALETTE.agedBronze,
    undefined,
    undefined,
    0,
    true
  );

  // Pedimented fronton over the Comitium porch (turn = PI/2 so tympanum faces +v;
  // front-only gilt acroteria avoid buried interior geometry inside the clerestory wall)
  const pedSpanAlongV = Math.max(1.4, porchColV - frontWallV + 0.6);
  const pedWidthAlongU = Math.max(2.0, porchW - 1.2);
  const pedCenterV = (porchColV + frontWallV) * 0.5;
  const pedEntH = Math.max(0.64, aisleH * 0.15);
  const pedApexY = k.pedimentedRoof(
    0,
    pedCenterV,
    topY + colH,
    pedSpanAlongV,
    pedWidthAlongU,
    pedEntH,
    {
      marbleColor: stuccoWhite,
      friezeColor: travertine,
      roofColor: roofTerracotta,
      pitch: 0.18,
      acroteria: false,
      apexQuadriga: false,
      turn: Math.PI / 2,
    }
  );
  const frontAcroV = Math.min(W * 0.46, pedCenterV + pedSpanAlongV * 0.5 + 0.48);
  for (const su of [-1, 1]) {
    const acroU = su * (pedWidthAlongU * 0.5 + 0.28);
    k.box(acroU, frontAcroV, topY + colH + pedEntH, 0.56, 0.56, 0.44, stuccoWhite, undefined, undefined, 0, true);
    k.cyl(acroU, frontAcroV, topY + colH + pedEntH + 0.44, 0.24, 0.85, TG_ROMAN_PALETTE.giltBronze, 6, 0.08, undefined, undefined, true);
  }
  k.cyl(0, frontAcroV, pedApexY - 0.08, 0.28, 0.98, TG_ROMAN_PALETTE.giltBronze, 8, 0.06, undefined, undefined, true);

  // Rising central clerestory lantern hall + 5 arched clerestory lights
  const clerSurf = makeFacadeSurf(FACADE.temple, naveH * 0.48, topY, 4.2, false);
  k.quoinedWallBox(0, hallCenterV, topY, hallL, hallW, naveH, {
    wallColor: stuccoWhite,
    quoinColor: travertine,
    surf: clerSurf,
    floors: 2,
    quoins: true,
  });

  const clerY = topY + aisleH + 0.35;
  const clerH = Math.max(1.15, naveH - aisleH - 0.62);
  const nClerWindows = Math.max(3, Math.round(hallL / 4.2));
  for (const sv of [-1, 1]) {
    safeArcade(
      k,
      0,
      hallCenterV + sv * (hallW * 0.5 + 0.1),
      clerY,
      hallL - 1.2,
      0.3,
      clerH,
      nClerWindows,
      0.5,
      0.48,
      travertine,
      0,
      TG_SURF.travertineAshlar
    );
    k.box(
      0,
      hallCenterV + sv * (hallW * 0.5 - 0.04),
      clerY + 0.1,
      hallL - 1.8,
      0.1,
      clerH * 0.74,
      "#2d241e",
      undefined,
      undefined,
      0,
      true
    );
  }

  // Crowning cornice & 3-segment Tiny Glade sagging kiln-terracotta roof
  k.box(
    0,
    hallCenterV,
    topY + naveH - 0.22,
    hallL + 0.55,
    hallW + 0.55,
    0.28,
    shade(stuccoWhite, 1.03),
    TG_SURF.travertineAshlar
  );
  k.saggingGableRoof(0, hallCenterV, topY + naveH, hallL, hallW, naveRoofH, {
    roofColor: roofTerracotta,
    gableWallColor: stuccoWhite,
    sagAmount: Math.min(0.2, naveRoofH * 0.1),
    eaveOverhang: 0.36,
    segments: 3,
    antefixes: true,
  });

  // Western/Capitoline archival Tribunal apse ('ex Basilica Opimia', CIL VI.2338-2339)
  const apseR = Math.min(2.6, hallW * 0.34, L * 0.5 - wingW * 0.5 + 1.1);
  if (apseR >= 1.1) {
    const apseU = Math.max(-L * 0.5 + apseR * 1.14, -wingW * 0.5 - apseR * 0.22);
    const apseH = aisleH * 0.9;
    k.cyl(
      apseU,
      hallCenterV,
      topY,
      apseR,
      apseH,
      shade(tufa, 1.01),
      18,
      undefined,
      TG_SURF.grandAshlar
    );
    k.bellConicalRoof(
      apseU,
      hallCenterV,
      topY + apseH,
      apseR * 1.02,
      Math.max(1.15, apseR * 0.66),
      mix(roofTerracotta, TG_ROMAN_PALETTE.kilnTiles[2], 0.45),
      TG_SURF.terracottaRoof,
      18,
      TG_ROMAN_PALETTE.giltBronze
    );
  }

  // Trim Mediterranean spindle cypress on the sunny Comitium corner terrace (recalling the Vulcanal/Arx grove)
  if (L >= 18 && W >= 10) {
    k.cypress(
      podL * 0.43,
      podCenterV + podW * 0.36,
      topY,
      Math.min(7.2, clearH * 0.72)
    );
  }

  // Cozy Tiny Glade 3D moss cushions on exposed plinth/terrace ledges & outer-wall climbing Hedera ivy
  k.mossCushions(-podL * 0.3, podCenterV - podW * 0.5 - 0.14, y + podH * 0.18, 3.0, 0.22, 4, 0.3);
  k.mossCushions(podL * 0.26, podCenterV + podW * 0.5 - 0.42, topY + 0.04, 2.2, 0.32, 3, 0.28);
  k.climbingIvy(
    0,
    hallCenterV - wingD * 0.5 - 0.04,
    topY + 0.08,
    aisleH * 0.82,
    -Math.PI / 2
  );
  k.climbingIvy(
    wingW * 0.5 + 0.04,
    hallCenterV,
    topY + 0.08,
    aisleH * 0.76,
    0
  );

  return k.out;
}

// ---------------------------------------------------------------------------------------------------
// EXPORTED SHARD m06
// ---------------------------------------------------------------------------------------------------

export const MONUMENT_SHARD_M06: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a-tabernae-veteres",
      title: "Tabernae Veteres (the Old Shops)",
      latinName: "Tabernae Veteres / Septem Tabernae",
      category: "monument",
      culture: "roman",
      eraSpan: [-500, -170],
      landmarkIds: ["a-tabernae-veteres"],
      dimensionsM: [90, 12, 6],
      materials: [
        "Cappellaccio & Grotta Oscura tufa ashlar",
        "Gabine peperino corner quoins & Tuscan portico",
        "Ochre limewash plaster with Pompeian red dado",
        "Seasoned oak maeniana spectator balconies",
        "6-swatch kiln terracotta pan-and-cover roof tiles",
      ],
      tinyGladeDetails: [
        "Two archaic-to-Republican shop ranges split by a cobbled Velabrum angiportus alley with overhead tie-arch",
        "Tuscan peperino portico hung with captured Samnite gilt-bronze & madder shields (Livy 9.40.16)",
        "Cantilevered oak maeniana balconies (318 BC, Festus 120L) alternating with linen & madder sun-awnings",
        "Recessed butcher-to-banker (argentariae) L-counters with bronze coin chests & terracotta amphorae",
        "Multi-span sagging 6-swatch kiln terracotta roofs with Etrusco-Italic antefixes, moss cushions & climbing Hedera ivy",
      ],
      historicalSources: [
        "Livy, Ab Urbe Condita 1.35.10, 3.48.5, 9.40.16, 26.27.2",
        "Varro, De Vita Populi Romani fr. 72 Riposati (apud Nonius 532M)",
        "Festus 120L s.v. Maeniana; Pliny, Naturalis Historia 35.113",
        "Platner & Ashby, A Topographical Dictionary of Ancient Rome (1929), pp. 504-505 ('Tabernae Circa Forum')",
        "E. Papi, in E. M. Steinby (ed.), LTUR V (1999), s.v. 'Tabernae Veteres'",
        "R. Lanciani, Forma Urbis Romae (1901), Sheet 29; A. Claridge, Rome (2010)",
      ],
      districtTag: "Forum Romanum",
      audit: {
        passed: true,
        auditedBy: "critic-c01",
        vertexCount: 13681,
        triangleCount: 6685,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Verified WIDE_FRONT south-Forum layout, cobbled Velabrum angiportus tie-arch, Samnite shields, and maeniana balconies; unburied rear stylobate and alley moss cushions onto exposed top paving surfaces.",
      },
    },
    build: buildTabernaeVeteres,
  },
  {
    meta: {
      id: "monument:rome:a-tabernae-novae",
      title: "Tabernae Novae (the New Shops)",
      latinName: "Tabernae Novae / Argentariae Novae",
      category: "monument",
      culture: "roman",
      eraSpan: [-400, -179],
      landmarkIds: ["a-tabernae-novae"],
      dimensionsM: [95, 12, 6],
      materials: [
        "Aniene & Monteverde tufa opus quadratum",
        "Fireproof Gabine peperino radial arch piers (post-210 BC)",
        "Apricot-cream limewash stucco & travertine counters",
        "6-swatch kiln terracotta roof tiles with antefixes",
        "Woad, saffron & undyed linen sun-velaria",
      ],
      tinyGladeDetails: [
        "Sunny 3-step south-facing peperino crepidoma with stone boundary cippi along the north Forum margin",
        "Post-210 BC fireproof tufa-voussoir arcade with engaged Doric half-columns & painted Cimbrian/votive shields (Cic. De Or. 2.266)",
        "Flanking Argiletum & Macellum two-storey quoined corner stair-pavilions with transverse pedimented roofs",
        "Recessed argentariae banking booths with travertine counting tables, iron-bound arcae & gilt coin trays",
        "Cantilevered oak maeniana balconies, woad/saffron sun-awnings, bryophyte moss cushions & climbing Hedera ivy",
      ],
      historicalSources: [
        "Livy, Ab Urbe Condita 26.27.1-5 (210 BC arson fire & reconstruction), 40.51.5",
        "Plautus, Curculio 480; Cicero, De Oratore 2.266",
        "Platner & Ashby, A Topographical Dictionary of Ancient Rome (1929), pp. 504-505 ('Tabernae Novae')",
        "E. Papi, in E. M. Steinby (ed.), LTUR V (1999), s.v. 'Tabernae Novae'",
        "R. Lanciani, Forma Urbis Romae (1901), Sheet 29; A. Claridge, Rome (2010)",
      ],
      districtTag: "Forum Romanum",
      audit: {
        passed: true,
        auditedBy: "critic-c01",
        vertexCount: 12245,
        triangleCount: 5763,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Verified fireproof post-210 BC stone arcade, flanking corner stair-pavilions, and safeArcade geometry; unburied shaded north crepidoma moss cushions and moved end-wall ivy onto outer pavilion masonry faces.",
      },
    },
    build: buildTabernaeNovae,
  },
  {
    meta: {
      id: "monument:rome:a-basilica-sempronia",
      title: "Basilica Sempronia",
      latinName: "Basilica Sempronia",
      category: "monument",
      culture: "roman",
      eraSpan: [-170, -54],
      landmarkIds: ["a-basilica-sempronia"],
      dimensionsM: [50, 24, 14],
      materials: [
        "Grotta Oscura & Aniene tufa opus quadratum",
        "Gabine peperino Tuscan & stuccoed Ionic colonnades",
        "Cream-ochre limewash clerestory plaster",
        "Seasoned oak tie-beam trusses & maeniana balconies",
        "6-swatch kiln terracotta pan-and-cover roofs",
      ],
      tinyGladeDetails: [
        "Molded Grotta Oscura tufa podium & broad Forum stairs flanked by the gilt-bronze Signum Vortumni at the Vicus Tuscus corner (Livy 44.16.10)",
        "Vitruvian two-storey Forum portico (Tuscan ground arcade + pluteum parapet + Ionic upper gallery) with absorbed argentariae counters",
        "Cantilevered oak spectator maeniana balconies & madder/saffron cloth sun-shades overlooking the Forum",
        "Soaring timber-trussed clerestory nave pierced by arched window bays under a 5-segment sagging kiln-terracotta roof",
        "Rear magistrates' tribunal apse with bell-flared conical terracotta cap, moss cushions & climbing Hedera ivy",
      ],
      historicalSources: [
        "Livy, Ab Urbe Condita 44.16.10-11 (built 170/169 BC by Ti. Sempronius Gracchus on Scipio Africanus' house)",
        "Vitruvius, De Architectura 5.1.1-5 (canonical Republican basilica & Forum maeniana proportions)",
        "Platner & Ashby, A Topographical Dictionary of Ancient Rome (1929), p. 82 ('Basilica Sempronia')",
        "I. Iacopi, in E. M. Steinby (ed.), LTUR I (1993), s.v. 'Basilica Sempronia' (Grotta Oscura tufa foundations under Basilica Julia)",
        "R. Lanciani, Forma Urbis Romae (1901), Sheet 29; A. Claridge, Rome (2010), p. 92",
      ],
      districtTag: "Forum Romanum",
      audit: {
        passed: true,
        auditedBy: "critic-c01",
        vertexCount: 18347,
        triangleCount: 8897,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Grounded the floating Vicus Tuscus Signum Vortumni statue cleanly at y, unburied rear plinth moss cushions, and anchored side and rear climbing ivy snugly onto the outer basilica walls.",
      },
    },
    build: buildBasilicaSempronia,
  },
  {
    meta: {
      id: "monument:rome:a-basilica-opimia",
      title: "Basilica Opimia",
      latinName: "Basilica Opimia",
      category: "monument",
      culture: "roman",
      eraSpan: [-121, -7],
      landmarkIds: ["a-basilica-opimia"],
      dimensionsM: [30, 14, 12],
      materials: [
        "Aniene tufa ashlar & early Roman opus caementicium (121 BC)",
        "Travertine & white lime-stuccoed Corinthian/Ionic orders",
        "Pompeian red portico dado & bronze double doors",
        "6-swatch kiln terracotta roof tiles with gilt acroteria",
        "Aged bronze senatorial statuary",
      ],
      tinyGladeDetails: [
        "High Capitoline-slope concrete-and-tufa terrace podium ('supra Graecostasin') with Comitium stairs, parotid bronze statues & travertine balustrades",
        "Hellenistic hexastyle white-stuccoed Corinthian chalcidicum porch with pedimented fronton & bronze double doors",
        "Flanking travertine arcaded side wings & rising arched-window clerestory hall under a sagging kiln-tile roof",
        "Western archival tribunal apse ('ex Basilica Opimia', CIL VI.2338-2339) with bell-flared conical terracotta roof",
        "Trim Mediterranean spindle cypress, bryophyte moss cushions & climbing Hedera ivy on the shaded Capitoline retaining wall",
      ],
      historicalSources: [
        "Varro, De Lingua Latina 5.156 ('supra Graecostasin, ubi Aedis Concordiae et Basilica Opimia')",
        "Cicero, Pro Sestio 140 ('monumentum illud Opimi'); CIL VI.2338-2339 ('ex Basilica Opimia')",
        "Vitruvius, De Architectura 5.1.4-5",
        "Platner & Ashby, A Topographical Dictionary of Ancient Rome (1929), pp. 81-82 ('Basilica Opimia')",
        "F. Coarelli, in E. M. Steinby (ed.), LTUR I (1993), p. 183, s.v. 'Basilica Opimia'",
        "R. Lanciani, Forma Urbis Romae (1901), Sheets 22 & 29; A. Claridge, Rome (2010), pp. 79-80",
      ],
      districtTag: "Forum Romanum",
      audit: {
        passed: true,
        auditedBy: "critic-c01",
        vertexCount: 9496,
        triangleCount: 4420,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Verified Opimian chalcidicum porch, front-only acroteria, and archival tribunal apse; unburied rear plinth moss, retracted floating front moss squarely onto the podium terrace, and placed east climbing ivy on the outer wall face.",
      },
    },
    build: buildBasilicaOpimia,
  },
];
