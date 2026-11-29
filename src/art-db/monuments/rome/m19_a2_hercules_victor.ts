// Rome Hero Monument Shard m19 — Forum Boarium & Forum Holitorium Sacred Precinct
// Bespoke Tiny Glade 3D blueprints for:
//   1. a2-hercules-victor  — Temple of Hercules Victor (Hercules Olivarius, the round marble tholos)
//   2. a2-ara-maxima       — Ara Maxima of Hercules Invictus (monumental archaic tufa precinct altar)
//   3. a2-sant-omobono     — Twin Temples of Fortuna and Mater Matuta (Area Sacra di Sant'Omobono)
//   4. a2-janus-holitorium — Temple of Janus in the Forum Holitorium (Duilius's hexastyle Ionic temple)

import {
  TG_ROMAN_PALETTE,
  TG_SURF,
  TgCityKit,
} from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { mix, shade, type Solid } from "@/worlds/cities/engine/solids";

// ---------------------------------------------------------------------------------------------------
// 1. Temple of Hercules Victor (a2-hercules-victor)
//    Round monopteral tholos of 20 fluted Corinthian columns in Pentelic marble (northern arc restored
//    in white Luna marble under Tiberius after the 15 CE flood), 5-step tufa & marble crepidoma,
//    drafted isodomic marble cella with framed east doorway and flanking rectangular windows,
//    circular entablature with lion-head sima spouts, and stepped tholos dome with olive-crown finial.
// ---------------------------------------------------------------------------------------------------
function buildHerculesVictor(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;

  const span = Math.max(8, Math.min(L, W));
  const outerR = span * 0.482;
  const totalH = Math.max(8, H);

  const pentelic = mix(ctx.marble, TG_ROMAN_PALETTE.travertineWarm, 0.22);
  const lunaMarble = TG_ROMAN_PALETTE.carraraMarble;
  const tufaBase = TG_ROMAN_PALETTE.anisTufa;

  // 1. Five-stepped circular crepidoma (Grotta Oscura tufa river foundation + 4 Pentelic marble steps)
  const crepSteps = 5;
  const crepH = totalH * 0.11;
  const stepH = crepH / Math.max(1, crepSteps);
  const stepInset = (outerR * 0.14) / Math.max(1, crepSteps);

  for (let i = 0; i < crepSteps; i++) {
    const r = Math.max(1.2, outerR - i * stepInset);
    const isFoundation = i === 0;
    const stepColor = isFoundation
      ? shade(tufaBase, 0.94)
      : shade(pentelic, 0.96 + i * 0.012);
    k.cyl(
      0,
      0,
      y + i * stepH,
      r,
      stepH + 0.02,
      stepColor,
      32,
      undefined,
      isFoundation ? TG_SURF.rusticAshlar : TG_SURF.travertineAshlar,
      TG_SURF.marblePaving
    );
  }

  const stylobateY = y + crepH;
  const styloR = Math.max(2.2, outerR - (crepSteps - 1) * stepInset);

  // Eastern entrance landing threshold (+u facing the Forum Boarium square) & Hersenni votive cippus
  const threshW = Math.min(1.2, outerR - styloR + 0.45);
  k.box(
    styloR + threshW * 0.28,
    0,
    y,
    threshW,
    Math.min(3.2, styloR * 0.46),
    crepH * 0.62,
    shade(pentelic, 0.98),
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );
  // Molded Pentelic cippus of Marcus Octavius Hersenni (olearii tithe dedication) beside east steps
  const cippusU = styloR * 0.92;
  const cippusV = -styloR * 0.28;
  k.box(
    cippusU,
    cippusV,
    stylobateY,
    0.58,
    0.58,
    0.92,
    pentelic,
    TG_SURF.grandAshlar,
    undefined,
    0,
    true
  );
  k.box(
    cippusU,
    cippusV,
    stylobateY + 0.92,
    0.68,
    0.68,
    0.14,
    lunaMarble,
    undefined,
    undefined,
    0,
    true
  );
  k.cyl(
    cippusU,
    cippusV,
    stylobateY + 1.06,
    0.18,
    0.42,
    TG_ROMAN_PALETTE.giltBronze,
    8,
    0.1,
    undefined,
    undefined,
    true
  );

  // Annular opus sectile pteron ambulatory floor disk
  k.cyl(
    0,
    0,
    stylobateY,
    styloR - 0.06,
    0.07,
    shade(pentelic, 0.99),
    32,
    undefined,
    TG_SURF.travertineAshlar,
    TG_SURF.opusSectileSquare
  );

  // 2. Peristasis of 20 fluted Corinthian columns (half-bay angle offset leaves east portal clear)
  const colCount = Math.max(12, ctx.lm?.columns ?? 20);
  const entH = totalH * 0.105;
  const domeH = totalH * 0.225;
  const colH = Math.max(3.6, totalH - crepH - entH - domeH);
  const colRingR = Math.max(1.8, styloR - Math.max(0.36, outerR * 0.058));
  const bayArc = (2 * Math.PI * colRingR) / Math.max(1, colCount);
  const colR = Math.max(0.22, Math.min(0.45, bayArc * 0.19));
  const plinthH = colH * 0.036;

  for (let i = 0; i < colCount; i++) {
    const a = ((i + 0.5) / Math.max(1, colCount)) * Math.PI * 2;
    const cu = Math.cos(a) * colRingR;
    const cv = Math.sin(a) * colRingR;
    // Northern arc (9 shafts) restored in cooler white Luna marble under Tiberius after 15 CE Tiber flood
    const isTiberianLuna = a >= Math.PI * 0.32 && a <= Math.PI * 1.18;
    const shaftColor = isTiberianLuna ? lunaMarble : pentelic;

    k.box(
      cu,
      cv,
      stylobateY + 0.06,
      colR * 2.45,
      colR * 2.45,
      plinthH,
      shade(shaftColor, 0.97),
      TG_SURF.grandAshlar,
      undefined,
      a,
      true
    );
    k.col(
      cu,
      cv,
      stylobateY + 0.06 + plinthH,
      colR,
      colH - plinthH - 0.06,
      "corinthian",
      shaftColor
    );
  }

  // 3. Circular drafted Pentelic marble cella with orthostate dado, east doorway & flanking windows
  const cellaR = Math.max(1.2, styloR * 0.62);
  // Molded marble orthostate base drum
  k.cyl(
    0,
    0,
    stylobateY + 0.07,
    cellaR + 0.12,
    colH * 0.15,
    shade(pentelic, 0.94),
    28,
    undefined,
    TG_SURF.grandAshlar
  );
  // Drafted isodomic Pentelic ashlar cella body
  k.cyl(
    0,
    0,
    stylobateY + colH * 0.15,
    cellaR,
    colH * 0.85,
    shade(pentelic, 0.98),
    28,
    undefined,
    TG_SURF.grandAshlar
  );
  // Exterior upper cella sculpted frieze & stringcourse molding
  k.ring(
    0,
    0,
    stylobateY + colH * 0.84,
    cellaR + 0.1,
    cellaR + 0.1,
    0.34,
    colH * 0.12,
    shade(pentelic, 1.03),
    { seg: 28, surf: TG_SURF.grandAshlar, detail: true }
  );

  // Monumental east cella portal (+u) with molded jambs, console hyperthyron & bronze valve doors
  const doorW = Math.min(2.1, cellaR * 0.48);
  const doorH = colH * 0.66;
  const portalU = cellaR - 0.06;
  k.box(
    portalU,
    0,
    stylobateY + 0.08,
    0.4,
    doorW + 0.62,
    doorH + 0.36,
    lunaMarble,
    TG_SURF.grandAshlar
  );
  k.box(
    portalU + 0.12,
    0,
    stylobateY + doorH + 0.34,
    0.58,
    doorW + 1.05,
    0.3,
    shade(lunaMarble, 1.04),
    TG_SURF.grandAshlar,
    undefined,
    0,
    true
  );
  k.box(
    portalU + 0.16,
    0,
    stylobateY + 0.12,
    0.22,
    doorW,
    doorH,
    TG_ROMAN_PALETTE.agedBronze
  );
  for (const sv of [-1, 1]) {
    k.cyl(
      portalU + 0.28,
      sv * doorW * 0.22,
      stylobateY + doorH * 0.48,
      0.09,
      0.18,
      TG_ROMAN_PALETTE.giltBronze,
      8,
      undefined,
      undefined,
      undefined,
      true
    );
  }

  // Symmetrical rectangular windows flanking the eastern cella doorway (preserved in situ)
  for (const side of [-1, 1]) {
    const winAng = side * 0.44;
    const wu = Math.cos(winAng) * (cellaR - 0.03);
    const wv = Math.sin(winAng) * (cellaR - 0.03);
    const winW = Math.min(0.95, cellaR * 0.22);
    const winH = colH * 0.27;
    const winY = stylobateY + colH * 0.36;
    k.box(
      wu,
      wv,
      winY,
      0.3,
      winW + 0.28,
      winH + 0.26,
      lunaMarble,
      TG_SURF.grandAshlar,
      undefined,
      winAng,
      true
    );
    k.box(
      wu + Math.cos(winAng) * 0.08,
      wv + Math.sin(winAng) * 0.08,
      winY + 0.13,
      0.2,
      winW,
      winH,
      "#362f29",
      undefined,
      undefined,
      winAng,
      true
    );
  }

  // 4. Circular Pentelic entablature (coffered pteron ceiling, olive-garland frieze, lion-head sima)
  const entBaseY = stylobateY + colH;
  const archR = colRingR + colR * 0.85;
  const cofferTh = Math.max(0.6, archR - cellaR + 0.45);
  k.ring(0, 0, entBaseY, archR, archR, cofferTh, entH * 0.4, pentelic, {
    seg: 32,
    surf: TG_SURF.grandAshlar,
  });
  k.cyl(
    0,
    0,
    entBaseY + entH * 0.4,
    colRingR + colR * 0.7,
    entH * 0.34,
    shade(pentelic, 0.93),
    32,
    undefined,
    TG_SURF.travertineAshlar
  );
  const simaR = Math.min(outerR - 0.12, colRingR + colR * 1.38);
  k.ring(
    0,
    0,
    entBaseY + entH * 0.74,
    simaR,
    simaR,
    Math.min(1.15, simaR * 0.22),
    entH * 0.26,
    shade(lunaMarble, 1.04),
    { seg: 32, surf: TG_SURF.grandAshlar }
  );

  // Radial marble lion-head waterspout bosses around the sima cornice
  for (let i = 0; i < colCount; i++) {
    const a = (i / Math.max(1, colCount)) * Math.PI * 2;
    k.box(
      Math.cos(a) * (simaR + 0.04),
      Math.sin(a) * (simaR + 0.04),
      entBaseY + entH * 0.8,
      0.18,
      0.2,
      0.2,
      lunaMarble,
      undefined,
      undefined,
      a,
      true
    );
  }

  // 5. Low stepped marble & weathered bronze-terracotta tholos dome + gilt-bronze olive-cone finial
  const domeBaseY = entBaseY + entH;
  // Warm kiln-terracotta concave eaves skirt collar bridging sima to stepped tholos dome
  k.cyl(
    0,
    0,
    domeBaseY,
    simaR * 0.98,
    domeH * 0.16,
    k.pickKilnTile(),
    32,
    colRingR * 0.96,
    TG_SURF.terracottaRoof
  );
  k.steppedDome(
    0,
    0,
    domeBaseY + domeH * 0.12,
    colRingR * 0.95,
    domeH * 0.78,
    {
      stepCount: 3,
      domeColor: mix(TG_ROMAN_PALETTE.agedBronze, TG_ROMAN_PALETTE.leadDome, 0.45),
      stepColor: pentelic,
      seg: 28,
    }
  );
  // Molded marble acroterion pedestal & gilt-bronze Hercules Olivarius trophy finial
  const finialY = domeBaseY + domeH * 0.88;
  k.cyl(
    0,
    0,
    finialY,
    0.46,
    domeH * 0.08,
    lunaMarble,
    12,
    0.34,
    TG_SURF.grandAshlar,
    undefined,
    true
  );
  k.cyl(
    0,
    0,
    finialY + domeH * 0.08,
    0.26,
    domeH * 0.16,
    TG_ROMAN_PALETTE.giltBronze,
    10,
    0.05,
    undefined,
    undefined,
    true
  );

  // 6. Cozy Tiny Glade riverside weathering: bryophyte moss on exposed northern step treads & Hedera ivy
  const step0R = outerR - stepInset * 0.55;
  const step1R = outerR - stepInset * 1.55;
  k.mossCushions(-0.9, step0R, y + stepH, 1.3, 0.24, 5, 0.28);
  k.mossCushions(-step1R * 0.94, 1.4, y + stepH * 2, 0.28, 1.1, 4, 0.26);
  k.mossCushions(-cellaR * 0.72, cellaR * 0.78, stylobateY + 0.08, 0.7, 0.7, 3, 0.28);
  const ivyAng = 2.38;
  k.climbingIvy(
    Math.cos(ivyAng) * (cellaR + 0.08),
    Math.sin(ivyAng) * (cellaR + 0.08),
    stylobateY + 0.12,
    colH * 0.56,
    ivyAng
  );

  return k.out;
}

// ---------------------------------------------------------------------------------------------------
// 2. Ara Maxima of Hercules (a2-ara-maxima)
//    Monumental archaic & Republican Aniene/Grotta Oscura tufa altar-platform (21 x 31 m) preserved
//    beneath Santa Maria in Cosmedin: stepped peperino socle, quoined opus quadratum tufa podium with
//    broad ceremonial stairs & tripod bastions, lateral Tuscan epulum banquet loggias under sagging
//    6-swatch kiln terracotta roofs, arched votive rear screen, U-horned sacrificial ara with glowing
//    hearth, tithe thesauri, and gilt-bronze statue of Hercules Invictus.
// ---------------------------------------------------------------------------------------------------
function buildAraMaxima(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;

  const bL = Math.max(9, L * 0.93);
  const bW = Math.max(11, W * 0.93);
  const refH = Math.max(3.6, H);

  const anieneTufa = mix(ctx.stone, TG_ROMAN_PALETTE.anisTufa, 0.74);
  const peperino = TG_ROMAN_PALETTE.peperino;
  const travertine = TG_ROMAN_PALETTE.travertine;

  // 1. Monumental archaic Aniene tufa & peperino platform podium
  const podH = refH * 0.46;
  const stairD = Math.min(bL * 0.22, Math.max(2.4, podH * 1.65));
  const bodyL = Math.max(5, bL - stairD);
  const bodyU = -stairD / 2;

  // Cappellaccio / peperino footing course grounded at exact y
  k.box(
    0,
    0,
    y,
    bL + 0.4,
    bW + 0.4,
    podH * 0.2,
    shade(peperino, 0.9),
    TG_SURF.rusticAshlar
  );

  // Opus quadratum Aniene tufa podium die with alternating peperino corner quoins (explicit courses for 4m scale)
  k.quoinedWallBox(
    bodyU,
    0,
    y + podH * 0.2,
    bodyL,
    bW,
    podH * 0.64,
    {
      wallColor: anieneTufa,
      quoinColor: peperino,
      surf: TG_SURF.rusticAshlar,
      floors: 1,
      quoins: false,
    }
  );
  const dieQuoinCourses = 3;
  const dieQuoinH = (podH * 0.64) / dieQuoinCourses;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (let q = 0; q < dieQuoinCourses; q++) {
        const longX = q % 2 === 0;
        const qw = longX ? 0.68 : 0.42;
        const qd = longX ? 0.42 : 0.68;
        k.box(
          bodyU + sx * (bodyL / 2 - qw / 2 + 0.06),
          sz * (bW / 2 - qd / 2 + 0.06),
          y + podH * 0.2 + q * dieQuoinH,
          qw,
          qd,
          dieQuoinH - 0.04,
          shade(peperino, 0.94 + q * 0.03),
          TG_SURF.travertineAshlar,
          undefined,
          0,
          true
        );
      }
    }
  }

  // Archaic Etrusco-Italic torus cushion molding & travertine/peperino paved sacred court
  k.box(
    bodyU,
    0,
    y + podH * 0.84,
    bodyL + 0.34,
    bW + 0.34,
    podH * 0.07,
    peperino,
    TG_SURF.travertineAshlar
  );
  k.box(
    bodyU,
    0,
    y + podH * 0.91,
    bodyL + 0.54,
    bW + 0.54,
    podH * 0.09,
    shade(anieneTufa, 1.05),
    TG_SURF.grandAshlar,
    TG_SURF.opusSectileSquare
  );

  // Broad frontal ceremonial stair (+u) flanked by wide tufa parotid bastions with bronze lebetes tripods
  const stairW = bW * 0.52;
  const cheekW = Math.max(1.2, (bW - stairW) / 2);
  const stepsN = Math.max(5, Math.min(16, Math.round(podH / 0.25)));
  for (let i = 0; i < stepsN; i++) {
    const sh = (podH * (i + 1)) / Math.max(1, stepsN);
    const run = stairD * (1 - i / Math.max(1, stepsN));
    const su = bL / 2 - stairD + run / 2;
    k.box(
      su,
      0,
      y,
      run,
      stairW,
      sh,
      shade(travertine, 0.97),
      undefined,
      TG_SURF.marblePaving
    );
  }

  const terraceY = y + podH;

  for (const sv of [-1, 1]) {
    const cv = sv * (bW / 2 - cheekW / 2);
    const bu = bL / 2 - stairD / 2;
    k.quoinedWallBox(bu, cv, y + podH * 0.2, stairD, cheekW, podH * 0.8, {
      wallColor: anieneTufa,
      quoinColor: peperino,
      surf: TG_SURF.rusticAshlar,
      floors: 1,
      quoins: false,
    });
    const cheekQuoinH = (podH * 0.8) / 3;
    for (const q of [0, 1, 2]) {
      const longX = q % 2 === 0;
      const qw = longX ? 0.56 : 0.36;
      const qd = longX ? 0.36 : 0.56;
      for (const sz of [-1, 1]) {
        k.box(
          bu + (stairD / 2 - qw / 2 + 0.05),
          cv + sz * (cheekW / 2 - qd / 2 + 0.05),
          y + podH * 0.2 + q * cheekQuoinH,
          qw,
          qd,
          cheekQuoinH - 0.04,
          shade(peperino, 0.94 + q * 0.03),
          TG_SURF.travertineAshlar,
          undefined,
          0,
          true
        );
      }
    }
    // Archaic sacrificial bronze tripod cauldron (lebes) on peperino plinth
    const tu = bu + stairD * 0.08;
    k.box(
      tu,
      cv,
      terraceY,
      1.15,
      1.15,
      0.42,
      peperino,
      TG_SURF.travertineAshlar,
      undefined,
      0,
      true
    );
    for (let leg = 0; leg < 3; leg++) {
      const la = (leg / 3) * Math.PI * 2;
      k.box(
        tu + Math.cos(la) * 0.28,
        cv + Math.sin(la) * 0.28,
        terraceY + 0.42,
        0.1,
        0.1,
        0.62,
        TG_ROMAN_PALETTE.agedBronze,
        undefined,
        undefined,
        la,
        true
      );
    }
    k.cyl(
      tu,
      cv,
      terraceY + 0.92,
      0.44,
      0.36,
      TG_ROMAN_PALETTE.giltBronze,
      12,
      0.52,
      undefined,
      undefined,
      true
    );
  }

  // 2. Lateral Tuscan epulum banquet loggias (where Pinarii/Potitii hosted decuma feasts) + sagging kiln roofs
  const wingW = Math.min(3.8, bW * 0.155);
  const wingL = bodyL * 0.88;
  const wingU = bodyU + bodyL * 0.02;
  const colH = Math.max(1.85, refH * 0.46);
  const roofH = Math.max(0.58, refH * 0.17);
  const nWingCols = Math.max(4, Math.min(8, Math.round(wingL / 2.8)));

  for (const sv of [-1, 1]) {
    const wv = sv * (bW / 2 - wingW / 2 - 0.18);
    const outerWallV = sv * (bW / 2 - 0.36);
    const innerColV = sv * (bW / 2 - wingW + 0.24);

    // Outer tufa precinct wall along north/south edge
    k.box(
      wingU,
      outerWallV,
      terraceY,
      wingL,
      0.52,
      colH,
      shade(anieneTufa, 0.98),
      TG_SURF.grandAshlar
    );
    // Inner Tuscan colonnade painted Pompeian red on lower third
    k.colRow(
      wingU - wingL / 2 + 0.65,
      innerColV,
      wingU + wingL / 2 - 0.65,
      innerColV,
      nWingCols,
      terraceY,
      colH,
      0.22,
      "tuscan",
      TG_ROMAN_PALETTE.limewashOchre,
      TG_ROMAN_PALETTE.pompeianRed
    );
    // Timber architrave plate & sagging 6-swatch kiln-terracotta portico roof with antefixes
    k.box(
      wingU,
      wv,
      terraceY + colH - 0.12,
      wingL + 0.16,
      wingW - 0.1,
      0.18,
      TG_ROMAN_PALETTE.agedOak,
      TG_SURF.timberGrain
    );
    k.saggingGableRoof(wingU, wv, terraceY + colH + 0.04, wingL, wingW - 0.18, roofH, {
      gableWallColor: anieneTufa,
      sagAmount: 0.12,
      eaveOverhang: 0.24,
      segments: 3,
      antefixes: true,
    });
  }

  // Rear (-u) monumental tufa & peperino precinct wall with 5 arched votive niches
  const rearSpanV = Math.max(3, bW - wingW * 2 - 0.2);
  const rearU = bodyU - bodyL / 2 + 0.56;
  const rearBays = Math.max(3, Math.min(7, Math.round(rearSpanV / 3.4)));
  const bayW = rearSpanV / Math.max(1, rearBays);
  const rearWallH = colH * 0.96;
  const rearArchW = Math.min(bayW * 0.58, Math.max(0.75, (rearWallH - 0.5) * 1.15));
  const rearArchH = Math.max(0.35, Math.min(rearWallH * 0.52, rearWallH - rearArchW / 2 - 0.34));
  k.box(
    rearU - 0.26,
    0,
    terraceY,
    0.44,
    rearSpanV + 0.4,
    rearWallH,
    shade(peperino, 0.88),
    TG_SURF.rusticAshlar
  );
  k.arcade(
    rearU + 0.06,
    0,
    terraceY,
    rearSpanV,
    0.58,
    rearWallH,
    rearBays,
    rearArchW,
    rearArchH,
    anieneTufa,
    Math.PI / 2,
    TG_SURF.grandAshlar
  );
  // Peperino dentil coping & terracotta ridge cap along rear screen wall
  k.box(
    rearU - 0.08,
    0,
    terraceY + colH * 0.96,
    0.98,
    rearSpanV + 0.6,
    0.22,
    peperino,
    TG_SURF.travertineAshlar
  );
  k.gable(
    rearU - 0.08,
    0,
    terraceY + colH * 0.96 + 0.22,
    rearSpanV + 0.7,
    1.1,
    0.34,
    k.pickKilnTile(),
    TG_SURF.terracottaRoof,
    peperino,
    Math.PI / 2,
    true
  );

  // 3. Central Archaic U-Horned Sacrificial Ara Maxima & Hearth Brazier
  const araU = bodyU + bodyL * 0.1;
  const araW = Math.min(5.2, bL * 0.26);
  const araD = Math.min(7.8, rearSpanV * 0.42);

  // Three-stepped peperino altar crepidoma
  for (let s = 0; s < 3; s++) {
    const sh = 0.2;
    k.box(
      araU,
      0,
      terraceY + s * sh,
      araW - s * 0.55,
      araD - s * 0.55,
      sh,
      shade(peperino, 0.95 + s * 0.03),
      TG_SURF.travertineAshlar,
      TG_SURF.marblePaving
    );
  }
  const mensaY = terraceY + 0.6;
  const mensaW = Math.max(1.8, araW - 1.7);
  const mensaD = Math.max(2.6, araD - 1.7);
  // Sculpted bucrania & club-relief tufa altar block + projecting cornice
  k.box(
    araU,
    0,
    mensaY,
    mensaW,
    mensaD,
    0.96,
    travertine,
    TG_SURF.grandAshlar
  );
  k.box(
    araU,
    0,
    mensaY + 0.96,
    mensaW + 0.36,
    mensaD + 0.36,
    0.2,
    shade(travertine, 1.04),
    TG_SURF.travertineAshlar
  );
  // Etrusco-Italic bolster volute horns (pulvini) flanking north & south ends of the sacrificial table
  for (const sv of [-1, 1]) {
    k.vault(
      araU,
      sv * (mensaD / 2 - 0.16),
      mensaY + 1.16,
      mensaW + 0.32,
      0.56,
      0.34,
      peperino,
      0,
      TG_SURF.grandAshlar,
      8,
      true
    );
  }
  // Sacrificial bronze fire-pan & glowing ember mound
  k.box(
    araU,
    0,
    mensaY + 1.16,
    mensaW * 0.58,
    mensaD * 0.52,
    0.16,
    TG_ROMAN_PALETTE.agedBronze,
    undefined,
    undefined,
    0,
    true
  );
  k.dome(
    araU,
    0,
    mensaY + 1.3,
    Math.min(0.85, mensaW * 0.26),
    0.28,
    TG_ROMAN_PALETTE.pompeianRed,
    10,
    undefined,
    true
  );
  k.dome(
    araU + 0.12,
    -0.15,
    mensaY + 1.34,
    Math.min(0.52, mensaW * 0.16),
    0.24,
    TG_ROMAN_PALETTE.kilnTiles[0],
    8,
    undefined,
    true
  );

  // 4. Heroic gilt-bronze cult statue of Hercules Invictus + stone decuma tithe thesauri chests
  const statueU = rearU + Math.max(1.35, bodyL * 0.11);
  k.statue(
    statueU,
    0,
    terraceY,
    Math.min(2.75, colH * 1.25),
    TG_ROMAN_PALETTE.giltBronze,
    false,
    true
  );

  // Iron-strapped stone tithe chests (thesauri Herculis) where mercatores deposited 10% profits
  for (const sv of [-1, 1]) {
    const tv = sv * Math.min(4.6, rearSpanV * 0.3);
    k.box(
      araU + 0.6,
      tv,
      terraceY,
      0.95,
      1.35,
      0.78,
      peperino,
      TG_SURF.rusticAshlar,
      undefined,
      0,
      true
    );
    k.box(
      araU + 0.6,
      tv,
      terraceY + 0.78,
      1.05,
      1.45,
      0.16,
      TG_ROMAN_PALETTE.agedBronze,
      undefined,
      undefined,
      0,
      true
    );
  }

  // 5. Sacred cypresses in the rear sanctuary corners, bryophyte moss & climbing Hedera ivy
  for (const sv of [-1, 1]) {
    k.cypress(
      rearU + 1.25,
      sv * (rearSpanV * 0.4),
      terraceY,
      Math.min(5.2, refH * 1.22)
    );
  }
  k.mossCushions(bodyU, bW / 2 + 0.14, y + podH * 0.2, bodyL * 0.45, 0.2, 5, 0.3);
  k.mossCushions(araU, araD / 2 + 0.35, terraceY + 0.04, araW * 0.7, 0.35, 4, 0.28);
  k.climbingIvy(bodyU - bodyL * 0.15, bW / 2, y + podH * 0.2, podH * 0.75, Math.PI / 2);
  k.climbingIvy(bodyU + bodyL * 0.18, -bW / 2, y + podH * 0.2, podH * 0.72, -Math.PI / 2);

  return k.out;
}

// ---------------------------------------------------------------------------------------------------
// 3. Twin Temples of Fortuna and Mater Matuta — Sant'Omobono (a2-sant-omobono)
//    Rome's oldest excavated temple sanctuary inside Porta Carmentalis: single unified monumental
//    Monteverde/Aniene tufa platform carrying twin tetrastyle (4-column) Etrusco-Italic Tuscan temples
//    side-by-side, preceded in the forecourt by two U-shaped archaic tufa altars and M. Fulvius Flaccus's
//    circular peperino Volsinian donarium (264 BCE), with polychrome terracotta friezes, sagging 6-swatch
//    kiln terracotta roofs with antefixes, and Hercules & Athena/Minerva terracotta acroteria.
// ---------------------------------------------------------------------------------------------------
function buildSantOmobono(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;

  const bL = Math.max(16, L * 0.93);
  const bW = Math.max(14, W * 0.93);
  const totalH = Math.max(10, H);

  const monteverdeTufa = mix(ctx.stone, TG_ROMAN_PALETTE.anisTufa, 0.76);
  const peperino = TG_ROMAN_PALETTE.peperino;
  const stuccoCream = TG_ROMAN_PALETTE.limewashCream;
  const stuccoOchre = TG_ROMAN_PALETTE.limewashOchre;
  const stuccoDawn = TG_ROMAN_PALETTE.limewashApricot;
  const terracottaRed = TG_ROMAN_PALETTE.pompeianRed;

  // 1. Unified monumental Monteverde & Aniene tufa platform (shared by both twin temples)
  const podH = totalH * 0.2;
  const stairD = Math.min(bL * 0.14, Math.max(2.6, podH * 1.42));
  const platL = Math.max(10, bL - stairD);
  const platU = -stairD / 2;

  // Cappellaccio foundation plinth grounded at exact y
  k.box(
    0,
    0,
    y,
    bL + 0.5,
    bW + 0.5,
    podH * 0.18,
    shade(peperino, 0.9),
    TG_SURF.rusticAshlar
  );
  // Quoined tufa podium die with explicit 4-course alternating peperino corner quoins
  k.quoinedWallBox(platU, 0, y + podH * 0.18, platL, bW, podH * 0.68, {
    wallColor: monteverdeTufa,
    quoinColor: peperino,
    surf: TG_SURF.grandAshlar,
    floors: 1,
    quoins: false,
  });
  const platQuoinCourses = 4;
  const platQuoinH = (podH * 0.68) / platQuoinCourses;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (let q = 0; q < platQuoinCourses; q++) {
        const longX = q % 2 === 0;
        const qw = longX ? 0.72 : 0.44;
        const qd = longX ? 0.44 : 0.72;
        k.box(
          platU + sx * (platL / 2 - qw / 2 + 0.06),
          sz * (bW / 2 - qd / 2 + 0.06),
          y + podH * 0.18 + q * platQuoinH,
          qw,
          qd,
          platQuoinH - 0.04,
          shade(peperino, 0.94 + q * 0.025),
          TG_SURF.travertineAshlar,
          undefined,
          0,
          true
        );
      }
    }
  }
  // Archaic cushion molding & Monteverde tufa-paved forecourt deck
  k.box(
    platU,
    0,
    y + podH * 0.86,
    platL + 0.48,
    bW + 0.48,
    podH * 0.14,
    shade(monteverdeTufa, 1.05),
    TG_SURF.travertineAshlar,
    TG_SURF.cobbleCourt
  );

  const podTop = y + podH;
  const twinV = bW * 0.265;
  const flightW = bW * 0.3;

  // Twin axial frontal stairways (+u) aligned with Fortuna (-v) and Mater Matuta (+v)
  const stepsN = Math.max(6, Math.min(18, Math.round(podH / 0.26)));
  for (const sv of [-1, 1]) {
    for (let i = 0; i < stepsN; i++) {
      const sh = (podH * (i + 1)) / Math.max(1, stepsN);
      const run = stairD * (1 - i / Math.max(1, stepsN));
      const su = bL / 2 - stairD + run / 2;
      k.box(
        su,
        sv * twinV,
        y,
        run,
        flightW,
        sh,
        shade(monteverdeTufa, 1.02),
        undefined,
        TG_SURF.marblePaving
      );
    }
  }

  // Three tufa parotid piers (left flank, central spine pier, right flank) framing the twin stairs
  const outerPierW = Math.max(0.8, bW / 2 - (twinV + flightW / 2));
  const midPierW = Math.max(0.9, (twinV - flightW / 2) * 2);
  const pierU = bL / 2 - stairD / 2;
  for (const sv of [-1, 1]) {
    k.box(
      pierU,
      sv * (bW / 2 - outerPierW / 2),
      y + podH * 0.18,
      stairD,
      outerPierW,
      podH * 0.82,
      monteverdeTufa,
      TG_SURF.grandAshlar,
      TG_SURF.cobbleCourt
    );
  }
  k.box(
    pierU,
    0,
    y + podH * 0.18,
    stairD,
    midPierW,
    podH * 0.82,
    monteverdeTufa,
    TG_SURF.grandAshlar,
    TG_SURF.cobbleCourt
  );
  k.statue(
    bL / 2 - Math.min(1.1, stairD * 0.32),
    0,
    podTop,
    Math.min(2.4, podH * 0.72),
    TG_ROMAN_PALETTE.agedBronze,
    false,
    false
  );

  // 2. Sacred Forecourt Ensemble: Twin U-shaped tufa altars + Circular Volsinian Peperino Donarium (264 BCE)
  const foreL = platL * 0.29;
  const foreU = platU + platL / 2 - foreL / 2;

  for (const sv of [-1, 1]) {
    const av = sv * twinV;
    const au = foreU - 0.15;
    k.box(
      au,
      av,
      podTop,
      2.3,
      3.1,
      0.32,
      peperino,
      TG_SURF.travertineAshlar,
      TG_SURF.marblePaving
    );
    k.box(
      au,
      av,
      podTop + 0.32,
      1.45,
      2.2,
      0.78,
      shade(monteverdeTufa, 1.04),
      TG_SURF.grandAshlar
    );
    // Bolster horns on each archaic altar + sacrificial ember glow
    for (const hv of [-1, 1]) {
      k.box(
        au,
        av + hv * 0.95,
        podTop + 1.1,
        1.52,
        0.34,
        0.24,
        peperino,
        TG_SURF.travertineAshlar,
        undefined,
        0,
        true
      );
    }
    k.dome(au, av, podTop + 1.1, 0.38, 0.2, terracottaRed, 8, undefined, true);
  }

  // Circular peperino donarium of M. Fulvius Flaccus (captured bronze statues from Volsinii, 264 BCE)
  const donR = Math.min(1.85, foreL * 0.22);
  k.cyl(
    foreU + 0.35,
    0,
    podTop,
    donR,
    0.36,
    peperino,
    20,
    undefined,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );
  k.cyl(
    foreU + 0.35,
    0,
    podTop + 0.36,
    donR * 0.76,
    0.44,
    shade(peperino, 1.05),
    20,
    undefined,
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );
  for (const dv of [-donR * 0.38, 0, donR * 0.38]) {
    k.statue(
      foreU + 0.35 + (dv === 0 ? 0.15 : -0.12),
      dv,
      podTop + 0.8,
      dv === 0 ? 1.85 : 1.5,
      dv === 0 ? TG_ROMAN_PALETTE.giltBronze : TG_ROMAN_PALETTE.agedBronze,
      false,
      false
    );
  }

  // 3. Twin Tetrastyle Etrusco-Italic Tuscan Temples (Fortuna at -v, Mater Matuta at +v)
  const tempL = platL * 0.65;
  const tempU = platU - platL / 2 + tempL / 2 + 0.65;
  const tempW = bW * 0.405;
  const styloH = 0.42;
  const entH = totalH * 0.105;
  const roofH = totalH * 0.195;
  const colH = Math.max(3.6, totalH - podH - styloH - entH - roofH);
  const nCols = Math.max(4, ctx.lm?.columns ?? 4);

  for (const side of [-1, 1]) {
    const cv = side * twinV;
    const cellaWallC = side < 0 ? stuccoOchre : stuccoDawn;
    const roofSwatch =
      side < 0 ? TG_ROMAN_PALETTE.kilnTiles[1] : TG_ROMAN_PALETTE.kilnTiles[0];

    // Individual low tufa temple stylobate + 2 porch steps
    k.box(
      tempU,
      cv,
      podTop,
      tempL,
      tempW,
      styloH,
      shade(peperino, 0.96),
      TG_SURF.travertineAshlar,
      TG_SURF.marblePaving
    );
    k.box(
      tempU + tempL / 2 + 0.38,
      cv,
      podTop,
      0.76,
      tempW * 0.66,
      styloH * 0.55,
      peperino,
      undefined,
      TG_SURF.marblePaving
    );

    const tempBaseY = podTop + styloH;
    const porchD = tempL * 0.42;
    const cellaL = Math.max(3.5, tempL - porchD);
    const cellaU = tempU - porchD / 2;
    const frontColU = tempU + tempL / 2 - 0.65;
    const colSpanV = Math.max(2, tempW - 1.5);
    const colR = Math.max(0.24, Math.min(0.42, (colSpanV / Math.max(1, nCols - 1)) * 0.16));

    // Front tetrastyle (4-column) Tuscan colonnade with Pompeian red lower shaft bands
    k.colRow(
      frontColU,
      cv - colSpanV / 2,
      frontColU,
      cv + colSpanV / 2,
      nCols,
      tempBaseY,
      colH,
      colR,
      "tuscan",
      stuccoCream,
      terracottaRed
    );

    // Second inner Vitruvian Tuscan porch pair aligned with central cella walls
    const innerColU = frontColU - porchD * 0.52;
    for (const iv of [-colSpanV * 0.22, colSpanV * 0.22]) {
      k.col(
        innerColU,
        cv + iv,
        tempBaseY,
        colR * 0.95,
        colH,
        "tuscan",
        stuccoCream,
        terracottaRed
      );
    }

    // Quoined stucco-over-tufa tripartite/alare cella with painted red dado & lateral anta wings
    k.quoinedWallBox(cellaU, cv, tempBaseY, cellaL, tempW - 0.55, colH, {
      wallColor: cellaWallC,
      quoinColor: monteverdeTufa,
      dadoColor: shade(terracottaRed, 0.9),
      surf: TG_SURF.travertineAshlar,
      floors: 1,
      quoins: true,
    });

    // Projecting lateral anta walls framing the outer flanks of the Tuscan porch
    for (const av of [-1, 1]) {
      k.box(
        tempU + tempL / 2 - porchD * 0.62,
        cv + av * ((tempW - 0.65) / 2),
        tempBaseY,
        porchD * 0.48,
        0.46,
        colH,
        cellaWallC,
        TG_SURF.travertineAshlar
      );
    }

    // Battered Etrusco-Italic terracotta-framed cella portal & heavy oak-bronze doors
    const cellaFrontU = cellaU + cellaL / 2;
    const doorW = Math.min(2.6, tempW * 0.24);
    const doorH = colH * 0.66;
    k.box(
      cellaFrontU + 0.14,
      cv,
      tempBaseY,
      0.34,
      doorW + 0.85,
      doorH + 0.52,
      TG_ROMAN_PALETTE.kilnTiles[2],
      undefined,
      undefined,
      0,
      true
    );
    k.box(
      cellaFrontU + 0.24,
      cv,
      tempBaseY + doorH + 0.42,
      0.48,
      doorW + 1.35,
      0.34,
      stuccoCream,
      undefined,
      undefined,
      0,
      true
    );
    k.box(
      cellaFrontU + 0.26,
      cv,
      tempBaseY + 0.08,
      0.2,
      doorW,
      doorH,
      TG_ROMAN_PALETTE.darkTimber,
      TG_SURF.timberGrain
    );

    // Timber architrave, polychrome archaic terracotta chariot/feline frieze & overhanging mutuli cornice
    const entY = tempBaseY + colH;
    k.box(
      tempU,
      cv,
      entY,
      tempL + 0.1,
      tempW - 0.1,
      entH * 0.36,
      TG_ROMAN_PALETTE.agedOak,
      TG_SURF.timberGrain
    );
    k.box(
      tempU,
      cv,
      entY + entH * 0.36,
      tempL + 0.28,
      tempW + 0.08,
      entH * 0.38,
      terracottaRed
    );
    k.box(
      tempU,
      cv,
      entY + entH * 0.74,
      tempL + 0.75,
      tempW + 0.55,
      entH * 0.26,
      stuccoCream
    );

    // Wide-eaved sagging 6-swatch kiln terracotta gable roof with archaic antefixes
    k.saggingGableRoof(
      tempU,
      cv,
      entY + entH,
      tempL - 0.15,
      tempW - 0.2,
      roofH,
      {
        roofColor: roofSwatch,
        gableWallColor: stuccoOchre,
        sagAmount: 0.22,
        eaveOverhang: 0.48,
        segments: 3,
        antefixes: true,
      }
    );

    // Coroplastic terracotta acroterial statues (evoking Sant'Omobono's 6th-c. BCE Hercules & Athena/Minerva)
    const frontApexU = tempU + tempL / 2 + 0.2;
    k.statue(
      frontApexU,
      cv,
      entY + entH + roofH * 0.9,
      Math.min(2.3, tempW * 0.18),
      side < 0 ? TG_ROMAN_PALETTE.kilnTiles[2] : TG_ROMAN_PALETTE.giltBronze,
      false,
      false
    );
    for (const ev of [-1, 1]) {
      k.cyl(
        frontApexU,
        cv + ev * (tempW / 2 + 0.22),
        entY + entH,
        0.24,
        0.88,
        TG_ROMAN_PALETTE.kilnTiles[0],
        6,
        0.08,
        undefined,
        undefined,
        true
      );
    }
  }

  // 4. Cozy Tiny Glade bryophyte moss in the damp twin-temple alley (ambitus) & climbing Hedera ivy
  k.mossCushions(tempU, 0, podTop + 0.05, tempL * 0.75, 1.8, 7, 0.38);
  k.mossCushions(bL / 2 - stairD * 0.5, 0, podTop + 0.04, 1.5, midPierW * 0.7, 3, 0.3);
  k.climbingIvy(platU - platL * 0.15, bW / 2, y + podH * 0.2, podH * 0.78, Math.PI / 2);
  k.climbingIvy(platU + platL * 0.12, -bW / 2, y + podH * 0.2, podH * 0.76, -Math.PI / 2);

  return k.out;
}

// ---------------------------------------------------------------------------------------------------
// 4. Temple of Janus in the Forum Holitorium (a2-janus-holitorium)
//    Vowed by C. Duilius after the naval victory at Mylae (260 BCE) and rededicated by Tiberius (17 CE);
//    northernmost of the three Forum Holitorium temples preserved in San Nicola in Carcere:
//    high peperino & Aniene tufa podium with Duilius's bronze warship rostra on the stair parotids,
//    hexastyle (6-column) Ionic peripteros sine postico (free-standing side colonnades closed by solid
//    rear ashlar spur walls), white opus tectorium stuccoed entablature, and sagging kiln-tile roof.
// ---------------------------------------------------------------------------------------------------
function buildJanusHolitorium(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;

  const bL = Math.max(12, L * 0.91);
  const bW = Math.max(8, W * 0.89);
  const totalH = Math.max(9, H);

  const anieneTufa = mix(ctx.stone, TG_ROMAN_PALETTE.anisTufa, 0.72);
  const peperino = TG_ROMAN_PALETTE.peperino;
  const travertine = TG_ROMAN_PALETTE.travertine;
  const stuccoMarble = mix(
    TG_ROMAN_PALETTE.limewashCream,
    TG_ROMAN_PALETTE.carraraMarble,
    0.58
  );

  // 1. High Republican podium faced in Aniene tufa & peperino with travertine Tiberian steps
  const podH = totalH * 0.22;
  const podium = k.steppedPodium(0, 0, y, bL, bW, podH, {
    stoneColor: anieneTufa,
    marbleColor: travertine,
    frontStairs: true,
    stairWidthFrac: 0.68,
    parotidStatues: false,
  });

  const podTop = podium.topY;
  const stairD = podium.stairDepth;
  const deckL = Math.max(6, bL - stairD);
  const deckCenterU = -stairD / 2;
  const rearU = -bL / 2;
  const frontDeckU = bL / 2 - stairD;

  // Molded peperino cyma belt along podium flanks + Gaius Duilius's Mylae bronze warship rostra beaks
  k.box(
    deckCenterU,
    0,
    y + podH * 0.2,
    deckL + 0.24,
    bW + 0.28,
    podH * 0.1,
    peperino,
    TG_SURF.travertineAshlar,
    undefined,
    0,
    true
  );

  const cheekW = Math.max(0.6, (bW * (1 - 0.68)) / 2);
  for (const sv of [-1, 1]) {
    const cv = sv * (bW / 2 - cheekW / 2);
    const prowU = bL / 2 - 0.1;
    // Projecting bronze naval ram (rostrum) commemorating Mylae (260 BCE)
    k.frustum(
      prowU,
      cv,
      y + podH * 0.48,
      0.42,
      0.56,
      0.38,
      0.86,
      0.2,
      TG_ROMAN_PALETTE.agedBronze,
      undefined,
      0,
      true
    );
    // Naval victory trophy statue on each parotid cheek-wall
    k.statue(
      bL / 2 - Math.min(1.15, stairD * 0.35),
      cv,
      podTop,
      Math.min(2.25, podH * 0.66),
      TG_ROMAN_PALETTE.agedBronze,
      false,
      false
    );
  }

  // 2. Hexastyle (6-column) Ionic peripteros sine postico superstructure
  const entH = totalH * 0.115;
  const roofH = totalH * 0.175;
  const colH = Math.max(3.8, totalH - podH - entH - roofH);

  const nFront = Math.max(4, ctx.lm?.columns ?? 6);
  const colInsetV = 0.54;
  const frontColU = frontDeckU - 0.55;
  const spanV = Math.max(3, bW - colInsetV * 2);
  const spV = spanV / Math.max(1, nFront - 1);
  const colR = Math.max(0.22, Math.min(0.42, spV * 0.165));

  // Front hexastyle Ionic colonnade facing east (+u) onto the Forum Holitorium
  k.colRow(
    frontColU,
    -bW / 2 + colInsetV,
    frontColU,
    bW / 2 - colInsetV,
    nFront,
    podTop,
    colH,
    colR,
    "ionic",
    stuccoMarble
  );

  // Second pronaos row: two inner Ionic columns framing the central approach to the cella portal
  const secondRowU = frontColU - Math.min(spV * 1.05, deckL * 0.16);
  for (const sv of [-1, 1]) {
    k.col(
      secondRowU,
      sv * (-bW / 2 + colInsetV + spV),
      podTop,
      colR * 0.96,
      colH,
      "ionic",
      stuccoMarble
    );
  }

  // North & south free-standing lateral Ionic colonnades (8 bays from front corner to rear spur wall,
  // matching the 7 surviving peperino Ionic shafts embedded in the north wall of San Nicola in Carcere)
  const rearWallTh = 0.86;
  const flankStartU = frontColU - spV;
  const flankEndU = rearU + rearWallTh + 0.55;
  const flankSpanU = Math.max(1.5, flankStartU - flankEndU);
  const nFlankExtra = Math.max(4, Math.min(8, Math.round(flankSpanU / Math.max(1.2, spV)) + 1));

  for (const sv of [-1, 1]) {
    const fv = sv * (bW / 2 - colInsetV);
    for (let i = 0; i < nFlankExtra; i++) {
      const t = nFlankExtra === 1 ? 0.5 : i / Math.max(1, nFlankExtra - 1);
      const fu = flankStartU - flankSpanU * t;
      // Subtle weathered peperino-tinted stucco on central north shafts evoking San Nicola survival
      const weatheredPeperino =
        sv > 0 && i >= 1 && i <= 3
          ? mix(stuccoMarble, peperino, 0.24)
          : stuccoMarble;
      k.col(fu, fv, podTop, colR, colH, "ionic", weatheredPeperino);
    }
  }

  // Solid rear sine postico ashlar tufa & peperino wall closing off both lateral ambulatories at -u
  const rearWallU = rearU + rearWallTh / 2 + 0.08;
  k.quoinedWallBox(rearWallU, 0, podTop, rearWallTh, bW - 0.2, colH, {
    wallColor: anieneTufa,
    quoinColor: peperino,
    dadoColor: shade(peperino, 0.9),
    surf: TG_SURF.grandAshlar,
    floors: 1,
    quoins: true,
  });

  // Inner coursed Aniene tufa & peperino cella with molded travertine doorway & double bronze doors
  const porchD = Math.min(deckL * 0.35, spV * 2.35);
  const cellaL = Math.max(4, deckL - porchD - rearWallTh * 0.5);
  const cellaW = Math.max(3.2, bW - spV * 1.85);
  const cellaU = rearU + rearWallTh * 0.5 + cellaL / 2;

  k.quoinedWallBox(cellaU, 0, podTop, cellaL, cellaW, colH, {
    wallColor: shade(anieneTufa, 1.04),
    quoinColor: peperino,
    dadoColor: shade(peperino, 0.92),
    surf: TG_SURF.grandAshlar,
    floors: 1,
    quoins: true,
  });

  const cellaFrontU = cellaU + cellaL / 2;
  const doorW = Math.min(2.4, cellaW * 0.34);
  const doorH = colH * 0.68;
  k.box(
    cellaFrontU + 0.16,
    0,
    podTop,
    0.34,
    doorW + 0.8,
    doorH + 0.54,
    travertine,
    TG_SURF.grandAshlar
  );
  k.box(
    cellaFrontU + 0.26,
    0,
    podTop + doorH + 0.44,
    0.52,
    doorW + 1.3,
    0.36,
    shade(travertine, 1.04),
    TG_SURF.grandAshlar,
    undefined,
    0,
    true
  );
  k.box(
    cellaFrontU + 0.28,
    0,
    podTop + 0.08,
    0.2,
    doorW,
    doorH,
    TG_ROMAN_PALETTE.agedBronze
  );

  // 3. Stuccoed Ionic entablature (3-fascia architrave, continuous floral frieze, dentil cornice) & roof
  const entBaseY = podTop + colH;
  k.box(
    deckCenterU,
    0,
    entBaseY,
    deckL + 0.25,
    bW - 0.08,
    entH * 0.38,
    stuccoMarble,
    TG_SURF.grandAshlar
  );
  k.box(
    deckCenterU,
    0,
    entBaseY + entH * 0.38,
    deckL + 0.38,
    bW + 0.04,
    entH * 0.34,
    shade(stuccoMarble, 0.93),
    TG_SURF.travertineAshlar
  );
  k.box(
    deckCenterU,
    0,
    entBaseY + entH * 0.72,
    deckL + 0.78,
    bW + 0.56,
    entH * 0.28,
    shade(stuccoMarble, 1.04),
    TG_SURF.grandAshlar
  );

  // Sagging 6-swatch kiln terracotta gable roof with antefixes, sculpted tympanum & Ianus Bifrons finial
  k.saggingGableRoof(
    deckCenterU,
    0,
    entBaseY + entH,
    deckL + 0.4,
    bW,
    roofH,
    {
      gableWallColor: stuccoMarble,
      sagAmount: 0.18,
      eaveOverhang: 0.36,
      segments: 3,
      antefixes: true,
    }
  );

  // Sculpted front pediment tympanum relief block + gilt-bronze Ianus Bifrons & corner palmette acroteria
  const frontPedU = deckCenterU + (deckL + 0.72) / 2;
  k.box(
    frontPedU,
    0,
    entBaseY + entH + 0.14,
    0.24,
    bW * 0.46,
    roofH * 0.44,
    shade(stuccoMarble, 0.94),
    undefined,
    undefined,
    0,
    true
  );
  k.statue(
    frontPedU - 0.1,
    0,
    entBaseY + entH + roofH * 0.9,
    Math.min(2.3, bW * 0.18),
    TG_ROMAN_PALETTE.giltBronze,
    false,
    false
  );
  for (const sv of [-1, 1]) {
    const av = sv * (bW / 2 + 0.18);
    k.box(
      frontPedU - 0.12,
      av,
      entBaseY + entH,
      0.52,
      0.52,
      0.42,
      travertine,
      undefined,
      undefined,
      0,
      true
    );
    k.cyl(
      frontPedU - 0.12,
      av,
      entBaseY + entH + 0.42,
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

  // 4. Cozy Tiny Glade details: bryophyte moss along exposed north/rear plinth ledges & Hedera ivy on rear spur wall
  k.mossCushions(deckCenterU, bW / 2 + 0.2, y + podH * 0.18, deckL * 0.5, 0.22, 5, 0.3);
  k.mossCushions(rearU - 0.18, -1.8, y + podH * 0.18, 0.22, 2.4, 3, 0.28);
  k.climbingIvy(rearWallU - rearWallTh / 2, bW * 0.22, podTop + 0.08, colH * 0.62, Math.PI);

  return k.out;
}

// ---------------------------------------------------------------------------------------------------
// Exported Rome Monument Shard m19
// ---------------------------------------------------------------------------------------------------
export const MONUMENT_SHARD_M19: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a2-hercules-victor",
      title: "Temple of Hercules Victor (Round Temple)",
      latinName: "Aedes Herculis Victoris ad Portam Trigeminam",
      category: "monument",
      culture: "roman",
      eraSpan: [-120, 2100],
      landmarkIds: ["a2-hercules-victor"],
      dimensionsM: [16, 16, 14],
      materials: [
        "Pentelic marble",
        "Luna (Carrara) marble",
        "Grotta Oscura tufa",
        "Weathered gilt & patinated bronze",
        "Kiln terracotta eaves collar",
      ],
      tinyGladeDetails: [
        "Five-step concentric Grotta Oscura tufa & Pentelic marble crepidoma with eastern threshold & Hersenni cippus",
        "Twenty fluted Corinthian columns (northern 9 shafts in Tiberian white Luna marble, southern 11 in warm Pentelic)",
        "Drafted isodomic circular marble cella with console-hooded bronze portal & symmetrical rectangular east windows",
        "Circular Pentelic entablature with 20 radial lion-head sima spouts, terracotta eaves skirt & stepped tholos dome",
        "Damp riverside bryophyte moss cushions on shaded northern crepidoma steps and climbing Hedera ivy on cella ashlar",
      ],
      historicalSources: [
        "Claridge Rome (2nd ed. 2010), pp. 286-288 (Round Temple by the Tiber / Hercules Olivarius)",
        "LTUR III.19-20, s.v. Hercules Olivarius / Hercules Victor, Aedes ad Portam Trigeminam (F. Coarelli)",
        "Platner-Ashby (1929), pp. 256-258; Rakob & Heilmeyer (1973), Der Rundtempel am Tiber in Rom",
        "Lanciani FUR, pl. 28; Vitruvius, De Architectura 4.8.1-3 (monopteral & peripteral tholos proportions)",
      ],
      districtTag: "Forum Boarium (Regio XI)",
      audit: {
        passed: true,
        auditedBy: "critic-c04",
        vertexCount: 11126,
        triangleCount: 5266,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Verified exact rome.json dims [16,16,14] & 20-col Pentelic/Tiberian Luna tholos; relocated buried crepidoma moss onto exposed step treads & offset cella ivy past orthostate drum.",
      },
    },
    build: buildHerculesVictor,
  },
  {
    meta: {
      id: "monument:rome:a2-ara-maxima",
      title: "Ara Maxima of Hercules",
      latinName: "Ara Maxima Herculis Invicti",
      category: "monument",
      culture: "roman",
      eraSpan: [-600, 780],
      landmarkIds: ["a2-ara-maxima"],
      dimensionsM: [21, 31, 4],
      materials: [
        "Aniene & Grotta Oscura tufa",
        "Lapis Albanus peperino",
        "Travertine paving & altar moldings",
        "Kiln terracotta roof tiles",
        "Gilt & aged sacrificial bronze",
      ],
      tinyGladeDetails: [
        "Monumental quoined opus quadratum Aniene tufa podium (preserved beneath Santa Maria in Cosmedin) with broad stairs",
        "Flanking tufa parotid bastions crowned with archaic three-legged bronze sacrificial lebetes cauldrons",
        "Lateral Tuscan epulum Herculis banquet loggias with Pompeian-red lower column shafts & sagging 6-swatch kiln roofs",
        "Central stepped sacrificial ara with Etrusco-Italic bolster horns (pulvini), glowing hearth embers & decuma thesauri",
        "Heroic gilt-bronze cult statue of Hercules Invictus before a 5-bay arched votive rear wall, sacred cypresses, moss & ivy",
      ],
      historicalSources: [
        "Livy, Ab Urbe Condita 1.7.10-15; Tacitus, Annales 12.24 (Romulean pomerium corner at the Ara Maxima)",
        "LTUR III.15-17, s.v. Hercules Invictus, Ara Maxima (F. Coarelli); Claridge Rome (2010), pp. 290-292",
        "Platner-Ashby (1929), pp. 253-254; Coarelli (1988), Il Foro Boario, pp. 61-84",
        "Lanciani FUR, pl. 28 & 35",
      ],
      districtTag: "Forum Boarium (Regio XI)",
      audit: {
        passed: true,
        auditedBy: "critic-c04",
        vertexCount: 7936,
        triangleCount: 3764,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Added explicit 3-course peperino corner quoins on the 4m-scale tufa podium & bastions, clamped rear votive arcade proportions safely, and moved moss cushions out of solid altar/die onto exposed ledges.",
      },
    },
    build: buildAraMaxima,
  },
  {
    meta: {
      id: "monument:rome:a2-sant-omobono",
      title: "Temples of Fortuna and Mater Matuta (Sant'Omobono)",
      latinName: "Aedes Fortunae et Matris Matutae",
      category: "monument",
      culture: "roman",
      eraSpan: [-580, 1100],
      landmarkIds: ["a2-sant-omobono"],
      dimensionsM: [40, 32, 16],
      materials: [
        "Monteverde & Aniene tufa",
        "Lapis Albanus peperino",
        "Limewash ochre & dawn-apricot stucco",
        "Polychrome terracotta revetments & kiln tiles",
        "Aged oak mutuli & sacrificial bronze",
      ],
      tinyGladeDetails: [
        "Unified monumental Monteverde tufa platform with peperino corner quoins and twin axial frontal stairways",
        "Forecourt twin U-shaped archaic tufa altars flanking M. Fulvius Flaccus's circular peperino Volsinian donarium (264 BCE)",
        "Side-by-side tetrastyle Vitruvian Tuscan temples (Fortuna & Mater Matuta) separated by a moss-lined open ambitus alley",
        "Polychrome terracotta chariot-frieze revetments, overhanging mutuli eaves & sagging 6-swatch kiln roofs with antefixes",
        "Coroplastic terracotta apex & corner acroteria evoking the 6th-century BCE Sant'Omobono Hercules & Athena statues",
      ],
      historicalSources: [
        "Livy, Ab Urbe Condita 5.19.6, 24.47.15, 25.7.6, 33.27.4; Vitruvius, De Architectura 4.7 (Tuscan temple proportions)",
        "LTUR II.281-285, s.v. Fortuna et Mater Matuta, Aedes (G. Pisani Sartorio); Claridge Rome (2010), pp. 279-283",
        "Platner-Ashby (1929), pp. 212-214, 330-331; Terrenato et al. (2012), Sant'Omobono Project reports",
        "Lanciani FUR, pl. 28",
      ],
      districtTag: "Forum Boarium / Porta Carmentalis (Regio VIII / XI)",
      audit: {
        passed: true,
        auditedBy: "critic-c04",
        vertexCount: 11126,
        triangleCount: 5414,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Added explicit 4-course alternating peperino corner quoins to the unified Monteverde tufa platform; verified twin tetrastyle Tuscan temples, clear ambitus alley, Volsinian donarium & rome.json dims [40,32,16].",
      },
    },
    build: buildSantOmobono,
  },
  {
    meta: {
      id: "monument:rome:a2-janus-holitorium",
      title: "Temple of Janus in the Forum Holitorium",
      latinName: "Aedes Iani apud Forum Holitorium",
      category: "monument",
      culture: "roman",
      eraSpan: [-260, 1100],
      landmarkIds: ["a2-janus-holitorium"],
      dimensionsM: [26, 14, 15],
      materials: [
        "Aniene tufa",
        "Lapis Albanus peperino",
        "Opus tectorium white marble stucco",
        "Travertine steps & portal moldings",
        "Kiln terracotta roof tiles & aged bronze",
      ],
      tinyGladeDetails: [
        "High Republican Aniene tufa & peperino podium with Gaius Duilius's bronze Mylae warship rostra on the stair parotids",
        "Hexastyle Ionic peripteros sine postico with 8-bay lateral colonnades (preserved in San Nicola in Carcere)",
        "Solid rear sine postico coursed tufa & peperino spur wall closing the lateral ambulatories, dressed with Hedera ivy",
        "Opus tectorium stuccoed Ionic entablature and sagging 6-swatch kiln terracotta gable roof with eaves antefixes",
        "Sculpted front pediment tympanum with gilt-bronze Ianus Bifrons apex acroterion and damp northern podium moss cushions",
      ],
      historicalSources: [
        "Tacitus, Annales 2.49 (vowed by C. Duilius after Mylae in 260 BCE, rededicated by Tiberius in 17 CE)",
        "LTUR III.90-91, s.v. Ianus, Aedes apud Forum Holitorium (F. Coarelli); Claridge Rome (2010), pp. 276-279",
        "Platner-Ashby (1929), pp. 277-278; Crozzoli Aite (1981), I tre templi del Foro Olitorio; Vitruvius 3.2.5",
        "Lanciani FUR, pl. 28",
      ],
      districtTag: "Forum Holitorium (Regio IX)",
      audit: {
        passed: true,
        auditedBy: "critic-c04",
        vertexCount: 9508,
        triangleCount: 4678,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Relocated buried north/rear moss cushions onto exposed projecting plinth ledges; verified sine postico plan, Mylae bronze rostra, hexastyle Ionic proportions & rome.json dims [26,14,15].",
      },
    },
    build: buildJanusHolitorium,
  },
];
