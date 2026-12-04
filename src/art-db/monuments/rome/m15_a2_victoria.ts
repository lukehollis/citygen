// Rome Monument Shard m15 — Southwest Palatine Sacred Precinct & Augustan Residence (Regio X Palatium)
// Bespoke Tiny Glade 3D blueprints for:
//   1. `a2-victoria`       — Temple of Victoria (Aedes Victoriae, 294 BCE, Mid-Republican Tuscan hexastyle in tufa)
//   2. `a2-magna-mater`    — Temple of the Magna Mater / Cybele (Aedes Matris Magnae, 191 BCE / 3 CE Augustan Corinthian)
//   3. `a2-house-augustus` — House of Augustus (Domus Augusti, 36 BCE – 92 CE, 2-level terraced Palatine domus)

import {
  makeFacadeSurf,
  TG_ROMAN_PALETTE,
  TG_SURF,
  TgCityKit,
} from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { FACADE, mix, shade, type Solid } from "@/worlds/cities/engine/solids";

/**
 * Pillowy Tiny Glade evergreen Mediterranean holm oak (*Quercus ilex*) for the SW Palatine sacred grove.
 * Strictly keeps trunk and multi-dome canopy within `maxR` of `(u, v)` and grounded at `y`.
 */
function sculptHolmOak(
  k: TgCityKit,
  u: number,
  v: number,
  y: number,
  h: number,
  maxR: number
): void {
  const safeH = Math.max(3.2, h);
  const safeR = Math.max(0.55, maxR);
  const trunkR = Math.min(safeR * 0.18, safeH * 0.055);
  // Root flare + gnarled dark oak trunk
  k.cyl(
    u,
    v,
    y,
    trunkR * 1.35,
    safeH * 0.14,
    TG_ROMAN_PALETTE.darkTimber,
    7,
    trunkR * 1.05,
    TG_SURF.timberGrain,
    undefined,
    true
  );
  k.cyl(
    u,
    v,
    y + safeH * 0.12,
    trunkR,
    safeH * 0.42,
    TG_ROMAN_PALETTE.agedOak,
    7,
    trunkR * 0.72,
    TG_SURF.timberGrain,
    undefined,
    true
  );
  // Broad dark-evergreen ilex canopy puffs
  const mainR = safeR * 0.74;
  k.dome(
    u,
    v,
    y + safeH * 0.46,
    mainR,
    safeH * 0.46,
    "#3d5a32",
    10,
    TG_SURF.shrubFoliage,
    true
  );
  const subOff = safeR * 0.24;
  const subR = safeR * 0.54;
  k.dome(
    u + subOff,
    v - subOff * 0.7,
    y + safeH * 0.5,
    subR,
    safeH * 0.38,
    "#496a3b",
    9,
    TG_SURF.shrubFoliage,
    true
  );
  k.dome(
    u - subOff * 0.85,
    v + subOff * 0.8,
    y + safeH * 0.52,
    subR * 0.94,
    safeH * 0.36,
    "#537643",
    9,
    TG_SURF.pineCanopy,
    true
  );
}

/**
 * Sacred Augustan Bay Laurel (*Laurus nobilis*) in a molded travertine planter box
 * flanking the portal of the Domus Augusti (Res Gestae 34.2; Ovid, Fasti 4.951-954).
 */
function sculptSacredLaurel(
  k: TgCityKit,
  u: number,
  v: number,
  y: number,
  h: number
): void {
  const safeH = Math.max(2.4, h);
  const tubW = Math.min(1.05, safeH * 0.28);
  const tubH = Math.min(0.68, safeH * 0.19);
  k.box(
    u,
    v,
    y,
    tubW,
    tubW,
    tubH,
    TG_ROMAN_PALETTE.travertine,
    TG_SURF.travertineAshlar,
    undefined,
    0,
    true
  );
  k.box(
    u,
    v,
    y + tubH,
    tubW + 0.14,
    tubW + 0.14,
    0.1,
    TG_ROMAN_PALETTE.carraraMarble,
    undefined,
    undefined,
    0,
    true
  );
  const stemY = y + tubH + 0.1;
  k.cyl(
    u,
    v,
    stemY,
    0.09,
    safeH * 0.28,
    TG_ROMAN_PALETTE.darkTimber,
    6,
    0.06,
    TG_SURF.timberGrain,
    undefined,
    true
  );
  k.cyl(
    u,
    v,
    stemY + safeH * 0.2,
    tubW * 0.44,
    safeH * 0.36,
    "#3f6333",
    8,
    tubW * 0.34,
    TG_SURF.shrubFoliage,
    undefined,
    true
  );
  k.cyl(
    u,
    v,
    stemY + safeH * 0.52,
    tubW * 0.34,
    safeH * 0.3,
    "#4f7740",
    8,
    0.04,
    TG_SURF.shrubFoliage,
    undefined,
    true
  );
}

/**
 * Couchant bronze/stone guardian lion of Cybele for the Magna Mater parotid piers.
 */
function sculptCybeleLion(
  k: TgCityKit,
  u: number,
  v: number,
  y: number,
  lenM: number,
  color: string
): void {
  const s = Math.max(0.9, lenM);
  // Plinth
  k.box(
    u,
    v,
    y,
    s * 1.08,
    s * 0.54,
    s * 0.16,
    TG_ROMAN_PALETTE.peperino,
    TG_SURF.travertineAshlar,
    undefined,
    0,
    true
  );
  const by = y + s * 0.16;
  // Recumbent body + extended forepaws
  k.box(u - s * 0.06, v, by, s * 0.72, s * 0.36, s * 0.3, color, undefined, undefined, 0, true);
  for (const pv of [-s * 0.11, s * 0.11]) {
    k.box(u + s * 0.34, v + pv, by, s * 0.28, s * 0.1, s * 0.12, color, undefined, undefined, 0, true);
  }
  // Sculpted mane + proud head facing +u
  k.dome(u + s * 0.2, v, by + s * 0.18, s * 0.22, s * 0.34, shade(color, 0.92), 8, undefined, true);
  k.box(u + s * 0.34, v, by + s * 0.26, s * 0.2, s * 0.2, s * 0.18, shade(color, 1.04), undefined, undefined, 0, true);
}

/**
 * Classical 3-tier entablature + crisp front/rear sculpted pediments with corner acroteria
 * framing an unoccluded Tiny Glade multi-segment sagging 6-swatch kiln terracotta roof.
 */
function sculptPedimentedSaggingRoof(
  k: TgCityKit,
  u: number,
  v: number,
  y: number,
  spanL: number,
  spanW: number,
  entH: number,
  roofH: number,
  opts: {
    marbleColor: string;
    friezeColor: string;
    roofColor: string;
    eaveOverhang?: number;
  }
): { apexY: number; frontPedimentU: number } {
  const overhang = opts.eaveOverhang ?? 0.38;
  const { marbleColor, friezeColor, roofColor } = opts;

  // 1. Classical 3-fascia architrave, sculpted frieze & projecting corona cornice
  k.box(u, v, y, spanL, spanW, entH * 0.44, marbleColor, TG_SURF.grandAshlar);
  k.box(u, v, y + entH * 0.44, spanL + 0.16, spanW + 0.16, entH * 0.32, friezeColor);
  k.box(
    u,
    v,
    y + entH * 0.76,
    spanL + overhang * 2 + 0.16,
    spanW + overhang * 2 + 0.16,
    entH * 0.24,
    shade(marbleColor, 1.04)
  );

  const roofBaseY = y + entH;
  const totalW = spanW + overhang * 2;
  const pedBandL = Math.min(0.82, spanL * 0.12);

  // 2. Crisp front and rear classical stone pediment end-frames, tympanum reliefs & gilt acroteria
  for (const su of [-1, 1]) {
    const pu = u + su * (spanL / 2 + overhang * 0.55 - pedBandL / 2);
    k.gable(
      pu,
      v,
      roofBaseY,
      pedBandL,
      totalW + 0.18,
      roofH + 0.06,
      roofColor,
      TG_SURF.terracottaRoof,
      marbleColor
    );
    const faceU = pu + su * (pedBandL / 2 + 0.06);
    k.box(
      faceU,
      v,
      roofBaseY + 0.12,
      0.2,
      spanW * 0.46,
      roofH * 0.42,
      shade(marbleColor, 0.93),
      undefined,
      undefined,
      0,
      true
    );
    for (const sv of [-1, 1]) {
      const av = v + sv * (totalW / 2 - 0.12);
      k.box(pu, av, roofBaseY, 0.56, 0.56, 0.44, marbleColor, undefined, undefined, 0, true);
      k.cyl(
        pu,
        av,
        roofBaseY + 0.44,
        0.22,
        0.82,
        TG_ROMAN_PALETTE.giltBronze,
        6,
        0.07,
        undefined,
        undefined,
        true
      );
    }
  }

  // 3. Unoccluded Tiny Glade sagging 6-swatch kiln terracotta roof spanning between the pediments
  const innerSpanL = Math.max(1.6, spanL + overhang * 1.1 - pedBandL * 1.85);
  k.saggingGableRoof(u, v, roofBaseY, innerSpanL, spanW, roofH, {
    roofColor,
    gableWallColor: marbleColor,
    sagAmount: Math.min(0.26, roofH * 0.095),
    eaveOverhang: overhang,
    segments: 4,
    antefixes: true,
  });

  const frontPedimentU = u + spanL / 2 + overhang * 0.55;
  return { apexY: roofBaseY + roofH, frontPedimentU };
}

/**
 * Emits a hipped roof with its ridge automatically aligned along whichever horizontal axis is longer
 * (since `solids.ts` computes ridge half-length as `Math.max(0, (w - d) / 2)`).
 */
function safeHip(
  k: TgCityKit,
  u: number,
  v: number,
  y: number,
  spanU: number,
  spanV: number,
  h: number,
  color: string,
  surf = TG_SURF.terracottaRoof
): void {
  const w = Math.max(0.4, spanU);
  const d = Math.max(0.4, spanV);
  const rh = Math.max(0.3, h);
  if (w >= d) {
    k.hip(u, v, y, w, d, rh, color, surf, 0);
  } else {
    k.hip(u, v, y, d, w, rh, color, surf, Math.PI / 2);
  }
}

// ============================================================================
// 1. TEMPLE OF VICTORIA (`a2-victoria`) — 294 BCE Mid-Republican Tuscan Temple
// ============================================================================

function buildTempleOfVictoria(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(8, ctx.p.L);
  const W = Math.max(6, ctx.p.W);
  const H = Math.max(6, ctx.p.H);
  const { y } = ctx.p;

  const tufaGrotta = TG_ROMAN_PALETTE.anisTufa;
  const tufaDark = mix(TG_ROMAN_PALETTE.anisTufa, TG_ROMAN_PALETTE.peperino, 0.42);
  const peperino = TG_ROMAN_PALETTE.peperino;
  const stuccoCream = TG_ROMAN_PALETTE.limewashCream;
  const stuccoOchre = TG_ROMAN_PALETTE.limewashOchre;
  const roofBase = ctx.roof;

  // 1. Grounded SW Palatine sacred terrace apron (Clivus Victoriae precinct paving)
  const apronH = Math.min(0.22, H * 0.015);
  k.box(
    0,
    0,
    y,
    L * 0.95,
    W * 0.93,
    apronH,
    peperino,
    TG_SURF.rusticAshlar,
    TG_SURF.cobbleCourt
  );

  // 2. High Mid-Republican Opus Quadratum Tufa Podium (Pensabene Palatine excavations)
  const podL = Math.min(L * 0.8, Math.max(5.5, L - 2.6));
  const podW = Math.min(W * 0.78, Math.max(4.4, W - 2.4));
  const uPod = -L * 0.045;
  const podH = Math.max(1.8, H * 0.255);

  const { topY, stairDepth } = k.steppedPodium(
    uPod,
    0,
    y + apronH,
    podL,
    podW,
    podH,
    {
      stoneColor: tufaGrotta,
      marbleColor: mix(peperino, TG_ROMAN_PALETTE.travertine, 0.55),
      frontStairs: true,
      stairWidthFrac: 0.68,
      parotidStatues: false,
    }
  );

  // Archaic rustic Fidenae/Grotta Oscura tufa lower orthostate & flank ashlar buttresses
  const bodyU = uPod - stairDepth / 2;
  const bodyL = Math.max(2.0, podL - stairDepth);
  k.box(
    bodyU,
    0,
    y + apronH + podH * 0.16,
    bodyL + 0.16,
    podW + 0.16,
    podH * 0.24,
    tufaDark,
    TG_SURF.rusticAshlar,
    undefined,
    0,
    true
  );

  const nButt = Math.max(3, Math.min(7, Math.round(bodyL / 3.8)));
  for (let i = 0; i < nButt; i++) {
    const bu =
      bodyU -
      bodyL * 0.42 +
      (bodyL * 0.84 * i) / Math.max(1, nButt - 1);
    for (const sv of [-1, 1]) {
      k.box(
        bu,
        sv * (podW / 2 + 0.09),
        y + apronH + podH * 0.18,
        0.52,
        0.22,
        podH * 0.66,
        shade(tufaGrotta, 0.94),
        TG_SURF.grandAshlar,
        undefined,
        0,
        true
      );
    }
  }

  // Winged gilt-bronze Victoria statues atop the front parotid cheek-walls
  const cheekV = podW * 0.42;
  const parotidU = uPod + podL / 2 - Math.min(1.05, stairDepth * 0.36);
  for (const sv of [-1, 1]) {
    k.statue(
      parotidU,
      sv * cheekV,
      topY,
      Math.min(2.35, podH * 0.62),
      TG_ROMAN_PALETTE.giltBronze,
      false,
      true
    );
  }

  // Forecourt Republican U-shaped tufa altar (ara) with pulvinar bolsters & bronze brazier
  const altarU = Math.min(L * 0.43, uPod + podL / 2 + Math.max(0.85, L * 0.042));
  const altarW = Math.min(1.6, podL * 0.07);
  const altarD = Math.min(2.6, podW * 0.18);
  const altarH = Math.min(1.15, podH * 0.3);
  k.box(
    altarU,
    0,
    y + apronH,
    altarW + 0.32,
    altarD + 0.32,
    altarH * 0.24,
    peperino,
    TG_SURF.travertineAshlar
  );
  k.box(
    altarU,
    0,
    y + apronH + altarH * 0.24,
    altarW,
    altarD,
    altarH * 0.62,
    tufaGrotta,
    TG_SURF.grandAshlar
  );
  k.box(
    altarU,
    0,
    y + apronH + altarH * 0.86,
    altarW + 0.22,
    altarD + 0.22,
    altarH * 0.14,
    TG_ROMAN_PALETTE.travertine,
    TG_SURF.travertineAshlar
  );
  for (const sv of [-1, 1]) {
    k.cyl(
      altarU,
      sv * (altarD * 0.42),
      y + apronH + altarH,
      0.18,
      0.2,
      peperino,
      8,
      0.16,
      undefined,
      undefined,
      true
    );
  }
  k.cyl(
    altarU,
    0,
    y + apronH + altarH,
    0.26,
    0.22,
    TG_ROMAN_PALETTE.agedBronze,
    8,
    0.32,
    undefined,
    undefined,
    true
  );

  // Votive Aedicula Victoriae Virginis of Marcus Porcius Cato (193 BCE, Livy 35.9.6) on NE precinct shoulder
  if (W >= 14 && L >= 22) {
    const aedU = uPod + podL * 0.34;
    const aedV = Math.min(W * 0.41, podW / 2 + 1.05);
    const aedW = Math.min(2.3, L * 0.075);
    const aedD = Math.min(1.75, W * 0.095);
    const aedPodH = Math.min(0.85, podH * 0.22);
    k.box(aedU, aedV, y + apronH, aedW, aedD, aedPodH, tufaDark, TG_SURF.travertineAshlar);
    const aedColH = Math.min(1.85, H * 0.12);
    for (const sv of [-1, 1]) {
      k.col(
        aedU + aedW * 0.34,
        aedV + sv * (aedD * 0.34),
        y + apronH + aedPodH,
        0.13,
        aedColH,
        "tuscan",
        stuccoCream,
        TG_ROMAN_PALETTE.pompeianRed,
        true
      );
    }
    k.box(
      aedU - aedW * 0.12,
      aedV,
      y + apronH + aedPodH,
      aedW * 0.68,
      aedD * 0.84,
      aedColH,
      stuccoOchre,
      TG_SURF.travertineAshlar
    );
    k.gable(
      aedU,
      aedV,
      y + apronH + aedPodH + aedColH,
      aedW + 0.28,
      aedD + 0.28,
      0.56,
      TG_ROMAN_PALETTE.kilnTiles[1],
      TG_SURF.terracottaRoof,
      stuccoCream
    );
  }

  // 3. Tuscan Hexastyle Peripteros Sine Postico Superstructure (Vitruvius 3.3.5 & 4.7)
  const entH = Math.max(1.1, H * 0.12);
  const roofPitch = 0.18;
  const roofH = Math.max(1.4, podW * roofPitch);
  const colH = Math.max(2.6, H - apronH - podH - entH - roofH);

  const nFront = Math.max(4, Math.min(8, ctx.lm?.columns ?? 6));
  const colSpanV = Math.max(2.4, podW - 1.35);
  const bayV = colSpanV / Math.max(1, nFront - 1);
  const colR = Math.max(0.24, Math.min(0.58, bayV * 0.175));
  const uFrontCol = uPod + podL / 2 - stairDepth - Math.max(0.5, colR * 1.3);

  // Hexastyle front Tuscan colonnade (ivory stucco over tufa with Republican red lower band)
  k.colRow(
    uFrontCol,
    -colSpanV / 2,
    uFrontCol,
    colSpanV / 2,
    nFront,
    topY,
    colH,
    colR,
    "tuscan",
    stuccoCream,
    TG_ROMAN_PALETTE.pompeianRed
  );

  // Deep Tuscan pronaos second row (2 inner cella-axis columns; outer flanks are handled by the lateral alae)
  const porchDepth = Math.max(2.2, bodyL * 0.38);
  const uMidCol = uFrontCol - porchDepth * 0.5;
  for (const fracV of [-0.22, 0.22]) {
    k.col(
      uMidCol,
      fracV * colSpanV,
      topY,
      colR * 0.96,
      colH,
      "tuscan",
      stuccoCream,
      TG_ROMAN_PALETTE.pompeianRed
    );
  }

  // Lateral alae Tuscan columns running back to the closed sine-postico rear wall
  const uRearWall = uPod - podL / 2 + 0.45;
  const alaeSpanU = Math.max(1.6, uFrontCol - uRearWall - bayV * 0.9);
  const nFlank = Math.max(3, Math.min(6, Math.round(alaeSpanU / Math.max(1.8, bayV))));
  for (const sv of [-1, 1]) {
    k.colRow(
      uRearWall + bayV * 0.65,
      sv * (colSpanV / 2),
      uFrontCol - bayV * 0.95,
      sv * (colSpanV / 2),
      nFlank,
      topY,
      colH,
      colR * 0.92,
      "tuscan",
      stuccoCream,
      TG_ROMAN_PALETTE.pompeianRed
    );
  }

  // Italic Sine Postico closed rear tufa ashlar wall closing the back of the temple
  k.box(
    uRearWall,
    0,
    topY,
    0.72,
    podW - 0.35,
    colH,
    tufaGrotta,
    TG_SURF.grandAshlar
  );

  // Central Cella with Anio tufa quoins, Pompeian red dado & monumental peperino-framed bronze doors
  const cellaL = Math.max(2.4, bodyL - porchDepth - 0.65);
  const cellaW = Math.max(2.2, podW * 0.56);
  const uCella = uRearWall + 0.36 + cellaL / 2;
  k.quoinedWallBox(uCella, 0, topY, cellaL, cellaW, colH, {
    wallColor: stuccoOchre,
    quoinColor: tufaGrotta,
    dadoColor: TG_ROMAN_PALETTE.pompeianRed,
    surf: makeFacadeSurf(FACADE.temple, colH, topY, 3.4, true),
    floors: 1,
    quoins: true,
  });

  const uCellaFront = uCella + cellaL / 2;
  const doorW = Math.min(cellaW * 0.44, 3.6);
  const doorH = colH * 0.7;
  k.box(
    uCellaFront + 0.14,
    0,
    topY,
    0.34,
    doorW + 0.9,
    doorH + 0.58,
    peperino,
    TG_SURF.travertineAshlar
  );
  k.box(
    uCellaFront + 0.24,
    0,
    topY + doorH + 0.46,
    0.52,
    doorW + 1.35,
    0.36,
    TG_ROMAN_PALETTE.travertine,
    TG_SURF.travertineAshlar
  );
  k.box(
    uCellaFront + 0.24,
    0,
    topY + 0.08,
    0.2,
    doorW,
    doorH,
    TG_ROMAN_PALETTE.agedBronze
  );

  // Sacred Black Baetylus Stone of Pessinus (sheltered inside Victoria's pronaos 204-191 BCE, Livy 29.14.13)
  const baetylusU = uCellaFront + Math.min(1.15, porchDepth * 0.28);
  k.box(
    baetylusU,
    0,
    topY,
    0.76,
    0.92,
    0.68,
    TG_ROMAN_PALETTE.travertine,
    TG_SURF.grandAshlar,
    undefined,
    0,
    true
  );
  k.box(
    baetylusU,
    0,
    topY + 0.68,
    0.88,
    1.04,
    0.1,
    TG_ROMAN_PALETTE.giltBronze,
    undefined,
    undefined,
    0,
    true
  );
  k.dome(
    baetylusU,
    0,
    topY + 0.78,
    0.28,
    0.46,
    TG_ROMAN_PALETTE.silexBasalt,
    8,
    undefined,
    true
  );

  // 4. Tuscan Timber-Mutule Entablature, Polychrome Revetment Frieze & Sagging 6-Swatch Kiln Roof
  const roofSpanL = Math.max(3.0, bodyL + 0.2);
  const roofSpanW = Math.max(2.6, podW - 0.15);
  const entY = topY + colH;

  // Exposed Tuscan dark-oak mutuli rafter beams along eaves before laying the pediment & kiln tiles
  const nMutuli = Math.max(4, Math.min(11, Math.round(roofSpanL / 2.2)));
  for (let i = 0; i < nMutuli; i++) {
    const mu =
      bodyU -
      roofSpanL * 0.44 +
      (roofSpanL * 0.88 * i) / Math.max(1, nMutuli - 1);
    for (const sv of [-1, 1]) {
      k.box(
        mu,
        sv * (roofSpanW / 2 + 0.26),
        entY + entH * 0.62,
        0.26,
        0.64,
        0.22,
        TG_ROMAN_PALETTE.darkTimber,
        TG_SURF.timberGrain,
        undefined,
        0,
        true
      );
    }
  }

  const { apexY } = sculptPedimentedSaggingRoof(
    k,
    bodyU,
    0,
    entY,
    roofSpanL,
    roofSpanW,
    entH,
    roofH,
    {
      marbleColor: stuccoCream,
      friezeColor: TG_ROMAN_PALETTE.pompeianOchre,
      roofColor: roofBase,
      eaveOverhang: 0.42,
    }
  );

  // Triumphal gilt-bronze Victory quadriga crowning the front pediment apex
  const quadScale = Math.min(2.6, roofSpanW * 0.155);
  k.quadriga(
    bodyU + roofSpanL * 0.42,
    0,
    apexY - 0.06,
    quadScale,
    0,
    TG_ROMAN_PALETTE.giltBronze
  );

  // 5. Cozy Tiny Glade Moss Cushions, Climbing Ivy & Palatine Precinct Cypresses
  const plinthLedgeY = y + apronH + podH * 0.18;
  k.mossCushions(
    uRearWall - 0.15,
    0,
    plinthLedgeY + 0.05,
    0.4,
    podW * 0.65,
    5,
    0.36
  );
  k.mossCushions(
    altarU,
    0,
    y + apronH + 0.05,
    altarW * 0.8,
    altarD * 0.9,
    4,
    0.28
  );

  k.climbingIvy(
    uRearWall - 0.38,
    -podW * 0.24,
    y + apronH + 0.15,
    podH * 0.92 + colH * 0.45,
    Math.PI
  );
  k.climbingIvy(
    bodyU - bodyL * 0.18,
    -podW / 2 - 0.06,
    y + apronH + 0.15,
    podH * 0.88,
    -Math.PI / 2
  );

  const cypH = Math.min(9.6, H * 0.58);
  const cypClear = cypH * 0.13 + 0.35;
  if (L > 14 && W > 11) {
    for (const sv of [-1, 1]) {
      k.cypress(
        Math.max(-L / 2 + cypClear, uRearWall - 0.95),
        sv * Math.max(0, W / 2 - cypClear),
        y + apronH,
        cypH
      );
    }
  }

  return k.out;
}

// ============================================================================
// 2. TEMPLE OF THE MAGNA MATER (`a2-magna-mater`) — 191 BCE / 3 CE Corinthian
// ============================================================================

function buildTempleOfMagnaMater(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(8, ctx.p.L);
  const W = Math.max(6, ctx.p.W);
  const H = Math.max(8, ctx.p.H);
  const { y } = ctx.p;

  const tufaCore = TG_ROMAN_PALETTE.anisTufa;
  const opusConcrete = "#c4baa6";
  const peperino = TG_ROMAN_PALETTE.peperino;
  // Augustus rebuilt Magna Mater in white-stuccoed peperino/tufa (Res Gestae 19; Pensabene)
  const augustanStucco = mix(
    TG_ROMAN_PALETTE.carraraMarble,
    TG_ROMAN_PALETTE.limewashCream,
    0.32
  );
  const roofBase = ctx.roof;

  // 1. Grounded Palatine Sacred Precinct Terrace Slab
  const baseH = Math.min(0.22, H * 0.012);
  k.box(
    0,
    0,
    y,
    L * 0.95,
    W * 0.92,
    baseH,
    peperino,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );

  // 2. Stage 1 — Broad Theatrical Cavea Steps for the April Ludi Megalenses (Cicero, Har. Resp. 24)
  const podW = Math.min(W * 0.76, Math.max(4.2, W - 2.3));
  const caveaW = Math.min(W * 0.86, Math.max(4.6, W - 1.5));
  const caveaH = H * 0.145; // ~2.9m lower theatrical tier
  const uCaveaFront = L * 0.43;
  const uCaveaBack = L * 0.17;
  const caveaRun = Math.max(1.8, uCaveaFront - uCaveaBack);

  // Flanking Megalesia tribunalia cheek-piers + Cybele's guardian bronze lions
  const cheekW = Math.max(0.65, (caveaW - podW * 0.86) / 2);
  const stairClearW = Math.max(2.0, caveaW - cheekW * 2);
  for (const sv of [-1, 1]) {
    const cv = sv * (caveaW / 2 - cheekW / 2);
    k.box(
      (uCaveaFront + uCaveaBack) / 2,
      cv,
      y + baseH,
      caveaRun,
      cheekW,
      caveaH,
      tufaCore,
      TG_SURF.grandAshlar,
      TG_SURF.travertineAshlar
    );
    sculptCybeleLion(
      k,
      uCaveaFront - Math.min(0.95, caveaRun * 0.28),
      cv,
      y + baseH + caveaH,
      Math.min(1.45, caveaRun * 0.32),
      TG_ROMAN_PALETTE.agedBronze
    );
  }

  // Wide spectator cavea steps where Plautus' Pseudolus (191 BCE) & Terence were watched
  const nCaveaSteps = Math.max(6, Math.min(12, Math.round(caveaH / 0.28)));
  for (let i = 0; i < nCaveaSteps; i++) {
    const sh = (caveaH * (i + 1)) / nCaveaSteps;
    const stepLen = (caveaRun * (nCaveaSteps - i)) / nCaveaSteps;
    const su = uCaveaFront - caveaRun + stepLen / 2;
    k.box(
      su,
      0,
      y + baseH,
      stepLen,
      stairClearW,
      sh,
      shade(peperino, 1.04 + (i % 2) * 0.02),
      TG_SURF.travertineAshlar,
      TG_SURF.marblePaving
    );
  }

  // Sacred Lavatio Lustral Basin & Taurobolium Altar on the Megalesia forecourt apron
  const uBasin = Math.min(L * 0.455, uCaveaFront + Math.max(0.55, L * 0.02));
  if (L - uBasin * 2 > 1.4 && W > 10) {
    const basinV = -caveaW * 0.28;
    k.cyl(
      uBasin - 0.15,
      basinV,
      y + baseH,
      0.72,
      0.46,
      peperino,
      12,
      0.76,
      TG_SURF.travertineAshlar
    );
    k.cyl(
      uBasin - 0.15,
      basinV,
      y + baseH + 0.44,
      0.56,
      0.06,
      TG_ROMAN_PALETTE.ceruleanWater,
      12
    );
  }

  // 3. Stage 2 — Towering Opus Caementicium & Anio Tufa High Podium (surviving Palatine core)
  const stage2H = H * 0.205; // ~4.1m upper stage -> ~7.0m total monumental podium!
  const podTotalH = caveaH + stage2H;
  const topY = y + baseH + podTotalH;

  const uPodRear = -L * 0.425;
  const uPodFront = L * 0.1;
  const fullPodL = Math.max(4.0, uPodFront - uPodRear);

  // Lower podium mass extending cleanly from uPodRear to uCaveaBack to form a solid Megalesia terrace landing
  const lowerDeckL = Math.max(fullPodL, uCaveaBack - uPodRear);
  k.box(
    (uPodRear + uCaveaBack) / 2,
    0,
    y + baseH,
    lowerDeckL,
    podW + 0.36,
    caveaH,
    tufaCore,
    TG_SURF.rusticAshlar,
    TG_SURF.travertineAshlar
  );

  // Upper Stage 2 podium with upper temple stair cut-in at front
  const upperStairRun = Math.min(fullPodL * 0.22, Math.max(2.2, stage2H * 1.15));
  const coreL = Math.max(3.0, fullPodL - upperStairRun);
  const uCore = uPodRear + coreL / 2;

  // Concrete-and-tufa ashlar podium die + heavy dentillated peperino podium cornice
  k.box(
    uCore,
    0,
    y + baseH + caveaH,
    coreL,
    podW,
    stage2H * 0.82,
    mix(tufaCore, opusConcrete, 0.38),
    TG_SURF.grandAshlar
  );
  k.box(
    uCore,
    0,
    y + baseH + caveaH + stage2H * 0.82,
    coreL + 0.56,
    podW + 0.56,
    stage2H * 0.18,
    augustanStucco,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );

  // Exposed Roman concrete & peperino quoin bands along the towering podium flanks
  const nCourses = 3;
  for (let c = 0; c < nCourses; c++) {
    const cy = y + baseH + caveaH * 0.25 + c * ((podTotalH * 0.68) / nCourses);
    k.box(
      uCore,
      0,
      cy,
      coreL + 0.14,
      podW + 0.14,
      0.26,
      peperino,
      TG_SURF.travertineAshlar,
      undefined,
      0,
      true
    );
  }

  // Upper axial stair flight rising from the Megalesia terrace to the Corinthian pronaos
  const upCheekW = Math.max(0.55, podW * 0.14);
  const upStairW = Math.max(1.8, podW - upCheekW * 2);
  const uUpStairCenter = uPodFront - upperStairRun / 2;
  for (const sv of [-1, 1]) {
    const cv = sv * (podW / 2 - upCheekW / 2);
    k.box(
      uUpStairCenter,
      cv,
      y + baseH + caveaH,
      upperStairRun,
      upCheekW,
      stage2H,
      tufaCore,
      TG_SURF.grandAshlar,
      TG_SURF.marblePaving
    );
  }
  const nUpSteps = Math.max(6, Math.min(14, Math.round(stage2H / 0.29)));
  for (let i = 0; i < nUpSteps; i++) {
    const sh = (stage2H * (i + 1)) / nUpSteps;
    const run = (upperStairRun * (nUpSteps - i)) / nUpSteps;
    const su = uPodFront - upperStairRun + run / 2;
    k.box(
      su,
      0,
      y + baseH + caveaH,
      run,
      upStairW,
      sh,
      shade(augustanStucco, 0.96),
      undefined,
      TG_SURF.marblePaving
    );
  }

  // Megalesia ceremonial altar centered squarely on the flat intermediate terrace landing between stair flights
  k.box(
    (uPodFront + uCaveaBack) / 2,
    0,
    y + baseH + caveaH,
    Math.min(1.1, (uCaveaBack - uPodFront) * 0.56),
    1.85,
    0.92,
    augustanStucco,
    TG_SURF.grandAshlar,
    undefined,
    0,
    true
  );

  // 4. Hexastyle Prostyle Corinthian Superstructure (Augustan Stuccoed Peperino, 6 columns)
  const entH = Math.max(1.2, H * 0.115);
  const roofPitch = 0.2;
  const roofH = Math.max(1.5, podW * roofPitch);
  const colH = Math.max(3.2, H - baseH - podTotalH - entH - roofH);

  const nFront = Math.max(4, Math.min(8, ctx.lm?.columns ?? 6));
  const colSpanV = Math.max(2.2, podW - 1.25);
  const bayV = colSpanV / Math.max(1, nFront - 1);
  const colR = Math.max(0.24, Math.min(0.54, bayV * 0.165));
  const uFrontCol = uCore + coreL / 2 - Math.max(0.55, colR * 1.35);

  // Front row of 6 Corinthian columns in crisp white-stuccoed peperino
  k.colRow(
    uFrontCol,
    -colSpanV / 2,
    uFrontCol,
    colSpanV / 2,
    nFront,
    topY,
    colH,
    colR,
    "corinthian",
    augustanStucco
  );

  // Deep prostyle return columns (2 bays deep on flanks before cella antae)
  const porchDepth = Math.max(2.4, coreL * 0.36);
  for (const stepBack of [0.46, 0.88]) {
    const ru = uFrontCol - porchDepth * stepBack;
    for (const sv of [-1, 1]) {
      k.col(
        ru,
        sv * (colSpanV / 2),
        topY,
        colR * 0.97,
        colH,
        "corinthian",
        augustanStucco
      );
    }
  }

  // Pseudo-peripteral stuccoed peperino & tufa cella with engaged Corinthian half-columns
  const cellaL = Math.max(2.6, coreL - porchDepth - 0.5);
  const cellaW = Math.max(2.2, podW - 1.1);
  const uCella = uCore - coreL / 2 + 0.45 + cellaL / 2;

  k.quoinedWallBox(uCella, 0, topY, cellaL, cellaW, colH, {
    wallColor: shade(augustanStucco, 0.98),
    quoinColor: peperino,
    surf: makeFacadeSurf(FACADE.temple, colH, topY, 3.0, true),
    floors: 1,
    quoins: true,
  });

  const nEngaged = Math.max(3, Math.min(6, Math.round(cellaL / Math.max(1.8, bayV))));
  for (const sv of [-1, 1]) {
    k.colRow(
      uCella - cellaL * 0.42,
      sv * (cellaW / 2 + 0.04),
      uCella + cellaL * 0.42,
      sv * (cellaW / 2 + 0.04),
      nEngaged,
      topY,
      colH,
      colR * 0.78,
      "corinthian",
      augustanStucco
    );
  }

  // Monumental cella portal with molded Augustan hyperthyron cornice & gilt-studded bronze doors
  const uCellaDoor = uCella + cellaL / 2;
  const doorW = Math.min(cellaW * 0.38, 3.4);
  const doorH = colH * 0.72;
  k.box(
    uCellaDoor + 0.15,
    0,
    topY,
    0.34,
    doorW + 0.95,
    doorH + 0.65,
    augustanStucco,
    TG_SURF.grandAshlar
  );
  k.box(
    uCellaDoor + 0.28,
    0,
    topY + doorH + 0.52,
    0.56,
    doorW + 1.45,
    0.4,
    TG_ROMAN_PALETTE.carraraMarble
  );
  k.box(
    uCellaDoor + 0.25,
    0,
    topY + 0.08,
    0.2,
    doorW,
    doorH,
    TG_ROMAN_PALETTE.agedBronze
  );

  // 5. Corinthian Entablature, Villa Medici Tympanum Throne &Corona Muralis, Sagging Kiln Roof
  const entY = topY + colH;
  const roofSpanL = Math.max(3.0, coreL + 0.15);
  const roofSpanW = Math.max(2.4, podW - 0.15);

  const { apexY, frontPedimentU } = sculptPedimentedSaggingRoof(
    k,
    uCore,
    0,
    entY,
    roofSpanL,
    roofSpanW,
    entH,
    roofH,
    {
      marbleColor: augustanStucco,
      friezeColor: mix(peperino, augustanStucco, 0.65),
      roofColor: roofBase,
      eaveOverhang: 0.38,
    }
  );

  // Villa Medici Relief detail in the front pediment tympanum: Cybele's draped throne & turreted Corona Muralis
  const tympU = frontPedimentU + 0.14;
  k.box(
    tympU,
    0,
    entY + entH + 0.18,
    0.28,
    Math.min(1.5, roofSpanW * 0.14),
    Math.min(0.85, roofH * 0.32),
    augustanStucco,
    undefined,
    undefined,
    0,
    true
  );
  k.ring(
    tympU + 0.05,
    0,
    entY + entH + Math.min(0.95, roofH * 0.36),
    0.36,
    0.36,
    0.14,
    0.34,
    TG_ROMAN_PALETTE.giltBronze,
    { seg: 10, detail: true }
  );

  // Apex gilt-bronze Cybele & lion-biga group
  k.statue(
    frontPedimentU - 0.25,
    0,
    apexY + 0.04,
    Math.min(2.7, roofSpanW * 0.2),
    TG_ROMAN_PALETTE.giltBronze,
    true,
    false
  );

  // 6. Palatine Holm Oaks (Quercus ilex), Climbing Ivy on Concrete Podium & Damp Moss Cushions
  const oakMaxR = Math.min(1.15, Math.max(0.55, (W - podW) * 0.42));
  if (W - podW >= 2.2 && L >= 18) {
    const oakV = W / 2 - oakMaxR - 0.22;
    const oakH = Math.min(6.8, podTotalH * 0.96);
    sculptHolmOak(k, uCore - coreL * 0.26, oakV, y + baseH, oakH, oakMaxR);
    sculptHolmOak(k, uCore + coreL * 0.12, -oakV, y + baseH, oakH * 0.92, oakMaxR);
    sculptHolmOak(
      k,
      Math.max(-L / 2 + oakMaxR + 0.25, uPodRear + 0.45),
      -oakV * 0.85,
      y + baseH,
      oakH * 0.86,
      oakMaxR * 0.92
    );
  }

  // Lush Hedera ivy scaling the towering Palatine concrete-and-tufa podium faces
  k.climbingIvy(
    uCore - coreL * 0.08,
    podW / 2 + 0.12,
    y + baseH + 0.2,
    podTotalH * 0.88,
    Math.PI / 2
  );
  k.climbingIvy(
    uCore + coreL * 0.22,
    -podW / 2 - 0.12,
    y + baseH + 0.2,
    podTotalH * 0.82,
    -Math.PI / 2
  );
  k.climbingIvy(
    uPodRear - 0.08,
    podW * 0.22,
    y + baseH + 0.2,
    podTotalH * 0.9,
    Math.PI
  );

  // Plump moss cushions along the weathered concrete-tufa podium step & cornice ledges
  k.mossCushions(
    uCore,
    podW / 2 + 0.08,
    y + baseH + caveaH + 0.05,
    coreL * 0.65,
    0.35,
    5,
    0.36
  );
  k.mossCushions(
    uPodRear + 0.15,
    0,
    y + baseH + caveaH + 0.05,
    0.4,
    podW * 0.6,
    4,
    0.34
  );

  return k.out;
}

// ============================================================================
// 3. HOUSE OF AUGUSTUS (`a2-house-augustus`) — 36 BCE – 92 CE Palatine Domus
// ============================================================================

function buildHouseOfAugustus(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(10, ctx.p.L);
  const W = Math.max(8, ctx.p.W);
  const H = Math.max(5, ctx.p.H);
  const { y } = ctx.p;

  const tufaAshlar = TG_ROMAN_PALETTE.anisTufa;
  const albanPeperino = TG_ROMAN_PALETTE.peperino;
  const wallCream = TG_ROMAN_PALETTE.limewashCream;
  const wallOchre = TG_ROMAN_PALETTE.limewashOchre;
  const wallApricot = TG_ROMAN_PALETTE.limewashApricot;
  const frescoRed = TG_ROMAN_PALETTE.pompeianRed;
  const frescoOchre = TG_ROMAN_PALETTE.pompeianOchre;

  // 1. Grounded SW Palatine Tufa & Opus Reticulatum Terraced Platform (Carettoni 1983)
  const socleH = Math.min(0.42, H * 0.048);
  const domL = L * 0.93;
  const domW = W * 0.93;
  k.box(
    0,
    0,
    y,
    domL,
    domW,
    socleH,
    tufaAshlar,
    TG_SURF.travertineAshlar,
    TG_SURF.brickHerringbone
  );

  const lowerCourtY = y + socleH;
  const terraceStepH = Math.min(1.15, H * 0.13);
  const upperTerraceY = lowerCourtY + terraceStepH;

  // Upper northern/rear Palatine terrace retained by diamond-patterned opus reticulatum & tufa quoins
  const upperL = domL * 0.44;
  const uUpper = -domL / 2 + upperL / 2;
  k.box(
    uUpper,
    0,
    lowerCourtY,
    upperL,
    domW - 0.2,
    terraceStepH,
    tufaAshlar,
    TG_SURF.opusReticulatum,
    TG_SURF.opusSectileSquare
  );

  // Central travertine garden steps linking the lower Alban-column peristyle to the upper reception terrace
  const gStairRun = Math.min(1.5, domL * 0.05);
  const gStairW = Math.min(4.2, domW * 0.18);
  const uRetainFace = uUpper + upperL / 2;
  for (let i = 0; i < 4; i++) {
    const sh = (terraceStepH * (i + 1)) / 4;
    const run = (gStairRun * (4 - i)) / 4;
    k.box(
      uRetainFace + run / 2,
      0,
      lowerCourtY,
      run,
      gStairW,
      sh,
      TG_ROMAN_PALETTE.travertine,
      TG_SURF.travertineAshlar,
      TG_SURF.marblePaving
    );
  }

  // 2. Front Entrance Range (+u), Vestibulum Portal, Corona Civica & Twin Sacred Bay Laurels
  const frontWingL = domL * 0.17;
  const uFrontWing = domL / 2 - frontWingL / 2 - 0.35;
  const frontWallH = H * 0.52;
  const frontRoofH = Math.min(1.35, frontWingL * 0.22);
  const portalGapW = Math.min(5.2, domW * 0.2);
  const sideFrontW = Math.max(1.6, (domW - portalGapW) / 2);

  for (const sv of [-1, 1]) {
    const fv = sv * (portalGapW / 2 + sideFrontW / 2);
    k.quoinedWallBox(
      uFrontWing,
      fv,
      lowerCourtY,
      frontWingL,
      sideFrontW,
      frontWallH,
      {
        wallColor: wallCream,
        quoinColor: tufaAshlar,
        dadoColor: frescoRed,
        surf: makeFacadeSurf(FACADE.domus, frontWallH * 0.52, lowerCourtY, 3.0, true),
        floors: 2,
        quoins: true,
      }
    );
    safeHip(
      k,
      uFrontWing,
      fv,
      lowerCourtY + frontWallH,
      frontWingL + 0.56,
      sideFrontW + 0.56,
      frontRoofH,
      k.pickKilnTile()
    );
  }

  // Recessed Vestibulum gateway with peperino Tuscan antae, oak doors & Senate's Corona Civica (27 BCE)
  k.box(
    uFrontWing,
    0,
    lowerCourtY,
    frontWingL * 0.86,
    portalGapW + 0.2,
    frontWallH * 0.94,
    wallOchre,
    TG_SURF.opusReticulatum
  );
  const uPortalFace = uFrontWing + frontWingL * 0.43;
  const doorW = Math.min(2.6, portalGapW * 0.54);
  const doorH = frontWallH * 0.64;
  k.box(
    uPortalFace + 0.08,
    0,
    lowerCourtY,
    0.34,
    doorW + 0.78,
    doorH + 0.44,
    albanPeperino,
    TG_SURF.travertineAshlar
  );
  k.box(
    uPortalFace + 0.14,
    0,
    lowerCourtY + 0.06,
    0.18,
    doorW,
    doorH,
    TG_ROMAN_PALETTE.darkTimber,
    TG_SURF.timberGrain
  );
  for (const sv of [-1, 1]) {
    k.col(
      uPortalFace + 0.22,
      sv * (doorW * 0.5 + 0.48),
      lowerCourtY,
      0.22,
      frontWallH * 0.86,
      "tuscan",
      albanPeperino
    );
  }
  k.box(
    uPortalFace + 0.22,
    0,
    lowerCourtY + doorH + 0.4,
    0.44,
    doorW + 1.45,
    0.28,
    TG_ROMAN_PALETTE.travertine,
    TG_SURF.travertineAshlar
  );

  // Sculpted Oak-Leaf Civic Crown (Corona Civica: OB CIVES SERVATOS) above Augustus's lintel
  const crownY = lowerCourtY + doorH + 0.78;
  k.box(
    uPortalFace + 0.2,
    0,
    crownY,
    0.18,
    Math.min(1.55, doorW * 0.68),
    Math.min(0.82, frontWallH * 0.18),
    TG_ROMAN_PALETTE.carraraMarble,
    undefined,
    undefined,
    0,
    true
  );
  k.box(
    uPortalFace + 0.3,
    0,
    crownY + 0.14,
    0.14,
    0.54,
    0.54,
    "#4f7539",
    TG_SURF.shrubFoliage,
    undefined,
    Math.PI / 4,
    true
  );
  k.box(
    uPortalFace + 0.34,
    0,
    crownY + 0.25,
    0.12,
    0.28,
    0.28,
    TG_ROMAN_PALETTE.giltBronze,
    undefined,
    undefined,
    0,
    true
  );

  // Hipped gatehouse roof spanning the vestibulum
  safeHip(
    k,
    uFrontWing,
    0,
    lowerCourtY + frontWallH * 0.94,
    frontWingL * 0.92 + 0.5,
    portalGapW + 0.6,
    frontRoofH * 0.92,
    k.pickKilnTile()
  );

  // Twin Sacred Laurel Trees flanking the front doorway (Ovid, Tristia 3.1.39-46)
  const uLaurel = Math.min(domL / 2 - 0.68, uPortalFace + 0.68);
  for (const sv of [-1, 1]) {
    sculptSacredLaurel(
      k,
      uLaurel,
      sv * Math.min(domW * 0.16, portalGapW * 0.44 + 0.55),
      lowerCourtY,
      Math.min(3.4, frontWallH * 0.78)
    );
  }

  // 3. Modest Alban-Peperino Peristyle Court ("porticus breves Albanarum columnarum", Suetonius Aug. 72.1)
  const courtU0 = uRetainFace + gStairRun + 0.4;
  const courtU1 = uFrontWing - frontWingL / 2 - 0.35;
  const courtCenterU = (courtU0 + courtU1) / 2;
  const courtSpanU = Math.max(3.2, courtU1 - courtU0);

  const sideWingW = domW * 0.22;
  const courtClearW = Math.max(4.0, domW - sideWingW * 2);
  const pColH = Math.max(2.4, H * 0.36);
  const pColR = 0.21;

  const colInsetU = Math.max(1.2, courtSpanU * 0.38);
  const colInsetV = Math.max(1.6, courtClearW * 0.36);
  const nColsU = Math.max(3, Math.min(7, Math.round((colInsetU * 2) / 2.6) + 1));
  const nColsV = Math.max(4, Math.min(8, Math.round((colInsetV * 2) / 2.6) + 1));

  // Four-sided short Alban peperino Tuscan colonnade with Pompeian red painted lower drums
  for (const sv of [-1, 1]) {
    k.colRow(
      courtCenterU - colInsetU,
      sv * colInsetV,
      courtCenterU + colInsetU,
      sv * colInsetV,
      nColsU,
      lowerCourtY,
      pColH,
      pColR,
      "tuscan",
      albanPeperino,
      frescoRed
    );
  }
  for (const su of [-1, 1]) {
    k.colRow(
      courtCenterU + su * colInsetU,
      -colInsetV + (colInsetV * 2) / Math.max(1, nColsV - 1),
      courtCenterU + su * colInsetU,
      colInsetV - (colInsetV * 2) / Math.max(1, nColsV - 1),
      Math.max(2, nColsV - 2),
      lowerCourtY,
      pColH,
      pColR,
      "tuscan",
      albanPeperino,
      frescoRed
    );
  }

  // Timber peristyle architraves & inward-sloping kiln terracotta compluvium portico roofs
  const walkD = Math.max(1.1, courtClearW / 2 - colInsetV + 0.35);
  for (const sv of [-1, 1]) {
    const pv = sv * (colInsetV + walkD / 2 - 0.15);
    k.box(
      courtCenterU,
      pv,
      lowerCourtY + pColH,
      courtSpanU + 0.4,
      walkD,
      0.22,
      TG_ROMAN_PALETTE.agedOak,
      TG_SURF.timberGrain
    );
    safeHip(
      k,
      courtCenterU,
      pv,
      lowerCourtY + pColH + 0.22,
      courtSpanU + 0.6,
      walkD + 0.35,
      0.58,
      k.pickKilnTile()
    );
  }

  // Tranquil central Euripus / Impluvium water basin, bronze fountain jet & Viridarium boxwood hedges
  const poolL = Math.max(1.6, colInsetU * 0.95);
  const poolW = Math.max(1.8, colInsetV * 0.72);
  k.box(
    courtCenterU,
    0,
    lowerCourtY,
    poolL + 0.48,
    poolW + 0.48,
    0.34,
    TG_ROMAN_PALETTE.travertine,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );
  k.box(
    courtCenterU,
    0,
    lowerCourtY + 0.28,
    poolL,
    poolW,
    0.08,
    TG_ROMAN_PALETTE.ceruleanWater
  );
  k.cyl(
    courtCenterU,
    0,
    lowerCourtY + 0.32,
    0.28,
    0.58,
    TG_ROMAN_PALETTE.agedBronze,
    8,
    0.42,
    undefined,
    undefined,
    true
  );

  for (const sv of [-1, 1]) {
    const hv = sv * (poolW / 2 + Math.max(0.55, (colInsetV - poolW / 2) * 0.52));
    const nShrubs = Math.max(4, Math.min(10, Math.round((poolL * 0.86) / 1.4)));
    for (let si = 0; si < nShrubs; si++) {
      const su = courtCenterU - poolL * 0.40 + (poolL * 0.80 * si) / Math.max(1, nShrubs - 1);
      k.dome(su, hv, lowerCourtY, 0.38 + (si % 3) * 0.07, 0.42 + (si % 2) * 0.12, si % 2 === 0 ? "#4d7238" : "#5c7d44", 7, TG_SURF.shrubFoliage, true);
    }
  }

  // 4. Lateral Painted Residential Wings along Lower Court (Room of the Masks & Room of the Pine Garlands)
  const wingU0 = uRetainFace + 0.15;
  const wingU1 = uFrontWing - frontWingL / 2 - 0.18;
  const wingSpanL = Math.max(3.2, wingU1 - wingU0);
  const uSideWing = (wingU0 + wingU1) / 2;
  const wingWallH = H * 0.58;
  const wingRoofH = Math.min(1.5, sideWingW * 0.24);

  for (const sv of [-1, 1]) {
    const wv = sv * (domW / 2 - sideWingW / 2);
    k.quoinedWallBox(
      uSideWing,
      wv,
      lowerCourtY,
      wingSpanL,
      sideWingW,
      wingWallH,
      {
        wallColor: sv < 0 ? wallCream : wallApricot,
        quoinColor: tufaAshlar,
        dadoColor: sv < 0 ? frescoRed : frescoOchre,
        surf: makeFacadeSurf(FACADE.domus, wingWallH * 0.5, lowerCourtY, 3.1, true),
        floors: 2,
        quoins: true,
      }
    );
    // Second-Style painted fresco panel strip facing the inner peristyle walk
    k.box(
      courtCenterU,
      wv - sv * (sideWingW / 2 + 0.06),
      lowerCourtY + 0.15,
      courtSpanU * 0.82,
      0.12,
      Math.min(2.3, pColH * 0.78),
      sv < 0 ? frescoRed : frescoOchre,
      undefined,
      undefined,
      0,
      true
    );
    safeHip(
      k,
      uSideWing,
      wv,
      lowerCourtY + wingWallH,
      wingSpanL + 0.52,
      sideWingW + 0.52,
      wingRoofH,
      k.pickKilnTile()
    );
  }

  // 5. Rear Upper Terrace East-Center Wing: Tablinum / Tetrastyle Oecus
  const tabL = Math.max(2.6, upperL * 0.66);
  const tabV0 = -domW * 0.08;
  const tabV1 = domW / 2 - 0.6;
  const tabW = Math.max(3.2, tabV1 - tabV0);
  const vTab = (tabV0 + tabV1) / 2;
  const uTab = -domL / 2 + 0.5 + tabL / 2;
  const tabWallH = Math.max(3.0, H * 0.54);
  const tabRoofH = Math.min(1.55, tabL * 0.22);

  k.quoinedWallBox(uTab, vTab, upperTerraceY, tabL, tabW, tabWallH, {
    wallColor: wallOchre,
    quoinColor: tufaAshlar,
    dadoColor: frescoRed,
    surf: makeFacadeSurf(FACADE.domus, tabWallH * 0.52, upperTerraceY, 3.2, true),
    floors: 2,
    quoins: true,
  });

  // Safe 3-bay peperino loggia arcade opening the Tablinum onto the upper peristyle terrace
  const arcW = Math.max(2.4, tabW * 0.68);
  const arcH = Math.max(2.4, tabWallH * 0.68);
  const arcBay = arcW / 3;
  const aw = Math.max(0.45, Math.min(arcBay * 0.6, arcH * 0.42));
  const ah = Math.max(0.65, arcH * 0.52);
  k.arcade(
    uTab + tabL / 2 + 0.26,
    vTab,
    upperTerraceY,
    arcW,
    0.48,
    arcH,
    3,
    aw,
    ah,
    albanPeperino,
    Math.PI / 2,
    TG_SURF.travertineAshlar
  );

  safeHip(
    k,
    uTab,
    vTab,
    upperTerraceY + tabWallH,
    tabL + 0.58,
    tabW + 0.58,
    tabRoofH,
    k.pickKilnTile()
  );

  // 6. Augustus's Upper-Storey Private Cubiculum & "Syracusae" Study Belvedere (Suetonius Aug. 72.2)
  // Occupies the quiet NW upper-terrace quadrant (zero overlap with Tablinum) and rises to full `y + H`
  const syrL = Math.max(2.8, upperL * 0.64);
  const syrV0 = -domW / 2 + 0.6;
  const syrV1 = tabV0 - 0.55;
  const syrW = Math.max(2.6, syrV1 - syrV0);
  const uSyr = -domL / 2 + 0.5 + syrL / 2;
  const vSyr = (syrV0 + syrV1) / 2;
  const syrRoofH = Math.max(1.25, H * 0.175);
  const syrWallH = Math.max(3.6, H - socleH - terraceStepH - syrRoofH);

  k.quoinedWallBox(uSyr, vSyr, upperTerraceY, syrL, syrW, syrWallH, {
    wallColor: wallCream,
    quoinColor: tufaAshlar,
    dadoColor: frescoOchre,
    surf: makeFacadeSurf(FACADE.domus, syrWallH / 2, upperTerraceY, 2.8, true),
    floors: 2,
    quoins: true,
  });

  // Exposed oak eaves fascia + crowning multi-swatch hipped terracotta roof reaching `y + H`
  k.box(
    uSyr,
    vSyr,
    upperTerraceY + syrWallH - 0.14,
    syrL + 0.52,
    syrW + 0.52,
    0.16,
    TG_ROMAN_PALETTE.agedOak,
    TG_SURF.timberGrain,
    undefined,
    0,
    true
  );
  safeHip(
    k,
    uSyr,
    vSyr,
    upperTerraceY + syrWallH,
    syrL + 0.64,
    syrW + 0.64,
    syrRoofH,
    TG_ROMAN_PALETTE.kilnTiles[2]
  );

  // Warm opus testaceum brick chimney stack for Augustus's winter-and-summer bedroom hearth
  k.box(
    uSyr - syrL * 0.26,
    vSyr - syrW * 0.24,
    upperTerraceY + syrWallH + syrRoofH * 0.42,
    0.58,
    0.58,
    syrRoofH * 0.72,
    TG_ROMAN_PALETTE.opusBrick,
    TG_SURF.opusTestaceum,
    undefined,
    0,
    true
  );
  k.box(
    uSyr - syrL * 0.26,
    vSyr - syrW * 0.24,
    upperTerraceY + syrWallH + syrRoofH * 1.14,
    0.72,
    0.72,
    0.12,
    TG_ROMAN_PALETTE.travertine,
    undefined,
    undefined,
    0,
    true
  );

  // Cantilevered oak maenianum loggia outside the Syracusae study overlooking the open upper terrace & pool
  if (syrW >= 2.8) {
    k.maenianum(
      uSyr + syrL / 2 + 0.56,
      vSyr,
      upperTerraceY + syrWallH * 0.54,
      Math.min(3.8, syrW * 0.66),
      1.05,
      -Math.PI / 2
    );
  }

  // 7. Cozy Tiny Glade Terracotta Dolia, Garden Cypresses, Moss Cushions & Climbing Ivy
  for (const sv of [-1, 1]) {
    k.cyl(
      uRetainFace + 0.45,
      sv * (gStairW / 2 + 0.65),
      lowerCourtY,
      0.34,
      0.68,
      TG_ROMAN_PALETTE.opusBrick,
      9,
      0.26,
      undefined,
      undefined,
      true
    );
  }

  const cypH = Math.min(7.6, H * 0.84);
  const cypClear = cypH * 0.12 + 0.35;
  k.cypress(
    Math.max(uTab + tabL / 2 + cypClear + 0.4, uRetainFace - cypClear - 0.1),
    Math.min(domW / 2 - cypClear, domW * 0.36),
    upperTerraceY,
    cypH
  );

  k.mossCushions(
    courtCenterU,
    poolW / 2 + 0.2,
    lowerCourtY + 0.34,
    poolL * 0.75,
    0.28,
    4,
    0.26
  );
  k.mossCushions(
    uRetainFace + 0.25,
    -gStairW * 0.7,
    lowerCourtY + 0.05,
    0.45,
    1.4,
    4,
    0.32
  );

  k.climbingIvy(
    uRetainFace + 0.06,
    gStairW / 2 + 1.2,
    lowerCourtY + 0.08,
    terraceStepH * 0.92 + tabWallH * 0.42,
    0
  );
  k.climbingIvy(
    uSideWing - wingSpanL * 0.2,
    domW / 2 + 0.04,
    lowerCourtY + 0.1,
    wingWallH * 0.78,
    Math.PI / 2
  );

  return k.out;
}

// ============================================================================
// EXPORTED MONUMENT SHARD M15 (3 Bespoke SW Palatine Monuments)
// ============================================================================

export const MONUMENT_SHARD_M15: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a2-victoria",
      title: "Temple of Victoria",
      latinName: "Aedes Victoriae in Palatio",
      category: "monument",
      culture: "roman",
      eraSpan: [-294, 2100],
      landmarkIds: ["a2-victoria"],
      dimensionsM: [33, 19, 16],
      materials: [
        "Grotta Oscura & Anio tufa opus quadratum",
        "Alban peperino moldings",
        "Ivory-stuccoed Tuscan shafts with Pompeian red lower drums",
        "Polychrome Republican terracotta revetments & 6-swatch kiln roof tiles",
        "Gilt-bronze Victory quadriga & parotid statues",
      ],
      tinyGladeDetails: [
        "High Mid-Republican opus quadratum tufa podium with rustic orthostates & flank ashlar buttresses",
        "Tuscan hexastyle peripteros sine postico porch sheltering the black Pessinuntine baetylus stone (204-191 BCE)",
        "Adjacent miniature Aedicula Victoriae Virginis of Cato the Elder (193 BCE) & U-shaped pulvinar altar",
        "Exposed dark-oak Tuscan mutuli rafters beneath a 3-span sagging 6-swatch kiln roof with antefixes",
        "Plump 3D bryophyte moss cushions, climbing Hedera ivy on rear tufa ashlar, and Palatine cypresses",
      ],
      historicalSources: [
        "Livy Ab Urbe Condita 10.33.9 (294 BCE dedication by L. Postumius Megellus) & 29.14.13-14 (black stone of Cybele)",
        "Livy Ab Urbe Condita 35.9.6 (Aedicula Victoriae Virginis of M. Porcius Cato, 193 BCE)",
        "Platner-Ashby 1929 s.v. Victoria, Aedes",
        "LTUR V s.v. Victoria, Aedes (P. Pensabene)",
        "Pensabene 1998 Scavi del Palatino I: L'area sud-occidentale del Palatino",
        "Vitruvius De Architectura 3.3.5 & 4.7 (Tuscan temple proportions & overhanging mutuli)",
        "Claridge Rome (SW Palatine)",
        "Lanciani FUR pl. 29",
      ],
      districtTag: "Palatine",
      audit: {
        passed: true,
        auditedBy: "critic-c03",
        vertexCount: 12600,
        triangleCount: 6080,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Aligned inner pronaos Tuscan columns with the cella antae to eliminate lateral alae crowding; verified 294 BCE Pensabene tufa podium, Pessinuntine baetylus, Cato aedicula, exposed mutuli, sagging kiln roof, and apex quadriga.",
      },
    },
    build: buildTempleOfVictoria,
  },
  {
    meta: {
      id: "monument:rome:a2-magna-mater",
      title: "Temple of the Magna Mater (Cybele)",
      latinName: "Aedes Matris Magnae Idaeae in Palatio",
      category: "monument",
      culture: "roman",
      eraSpan: [-191, 2100],
      landmarkIds: ["a2-magna-mater"],
      dimensionsM: [33.2, 17.1, 20],
      materials: [
        "Opus caementicium & Anio tufa monumental podium",
        "Augustan white-stuccoed Alban peperino Corinthian columns & entablature",
        "6-swatch kiln terracotta roof tiles",
        "Aged & gilt bronze guardian lions and turreted Corona Muralis",
      ],
      tinyGladeDetails: [
        "Two-stage 7m Palatine podium fronted by wide Ludi Megalenses theatrical cavea steps",
        "Couchant bronze guardian lions of Cybele on stepped parotid piers & sacred lavatio lustral basin",
        "Augustan hexastyle prostyle Corinthian porch & pseudo-peripteral stuccoed peperino cella",
        "Villa Medici relief tympanum motif with Cybele's draped throne and gilt turreted Corona Muralis",
        "Pillowy evergreen Palatine holm oaks (Quercus ilex), cascading podium ivy, and damp moss cushions",
      ],
      historicalSources: [
        "Livy Ab Urbe Condita 29.10-14, 29.37.2 & 36.36.3-5 (191 BCE dedication & Ludi Megalenses)",
        "Augustus Res Gestae 19 (3 CE reconstruction in Palatio)",
        "Ovid Fasti 4.247-348 & Cicero De Haruspicum Responsis 24 (Megalesia cavea steps)",
        "Platner-Ashby 1929 s.v. Mater Magna, Aedes",
        "LTUR III s.v. Mater Deum Magna Idaea, Aedes (P. Pensabene)",
        "Claridge Rome (SW Palatine & Villa Medici relief comparanda)",
        "Lanciani FUR pl. 29",
      ],
      districtTag: "Palatine",
      audit: {
        passed: true,
        auditedBy: "critic-c03",
        vertexCount: 13100,
        triangleCount: 6280,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes:
          "Built a solid flat Megalesia intermediate terrace landing between the lower cavea steps and upper temple flight and centered the ceremonial altar cleanly on it; verified Cybele lions, Villa Medici tympanum throne & Corona Muralis, and Palatine holm oaks.",
      },
    },
    build: buildTempleOfMagnaMater,
  },
  {
    meta: {
      id: "monument:rome:a2-house-augustus",
      title: "House of Augustus",
      latinName: "Domus Augusti in Palatio",
      category: "monument",
      culture: "roman",
      eraSpan: [-36, 92],
      landmarkIds: ["a2-house-augustus"],
      dimensionsM: [38.4, 31.1, 9],
      materials: [
        "Anio tufa opus quadratum & opus reticulatum",
        "Alban peperino short Tuscan peristyle columns",
        "Second-Style Pompeian red & ochre frescoed limewash plaster",
        "6-swatch hipped kiln terracotta roofs & aged oak timberwork",
      ],
      tinyGladeDetails: [
        "Two-level terraced SW Palatine domus retained by diamond-patterned opus reticulatum & travertine steps",
        "Vestibulum portal crowned by the Senate's oak-leaf Corona Civica (27 BCE) and flanked by twin sacred bay laurels",
        "Short Alban-peperino Tuscan peristyle court around a cerulean euripus fountain pool & boxwood viridarium",
        "Second-Style Pompeian red & ochre frescoed lateral wings (Room of the Masks & Room of the Pine Garlands)",
        "Upper-storey private 'Syracusae' study & cubiculum belvedere with cantilevered oak maenianum and brick hearth chimney",
      ],
      historicalSources: [
        "Suetonius Divus Augustus 72.1-3 (Alban-column peristyles, forty-year bedroom & upstairs Syracusae study)",
        "Augustus Res Gestae 34.2 & Ovid Tristia 3.1.35-48 (doorpost bay laurels & oak Corona Civica)",
        "Carettoni 1983 Das Haus des Augustus auf dem Palatin (1960s excavations of painted rooms & terraces)",
        "Platner-Ashby 1929 s.v. Domus Augusti",
        "LTUR II s.v. Domus: Augustus (Palatium) (I. Iacopi)",
        "Claridge Rome (House of Augustus)",
        "Lanciani FUR pl. 29",
      ],
      districtTag: "Palatine",
      audit: {
        passed: true,
        auditedBy: "critic-c03",
        vertexCount: 17100,
        triangleCount: 8260,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Upgraded all 6 hipped wing roofs with safeHip long-axis ridge alignment so the front range, Tablinum, and Syracusae study form true Roman hipped roofs rather than pyramids; verified Corona Civica, sacred laurels, Alban peperino peristyle, and Carettoni terrace levels.",
      },
    },
    build: buildHouseOfAugustus,
  },
];
