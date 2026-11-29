// Rome Hero Monument Shard m08 — Sacred Precinct of Vesta & the Pontifex Maximus (Forum Romanum)
// Bespoke Tiny Glade 3D architectural blueprints for:
//   1. `a-temple-vesta`  — Temple of Vesta (Aedes Vestae): 20-column Corinthian Luna-marble tholos,
//                          bronze cancelli grilles, open cella with eternal hearth, Syracusan bronze dome & smoke vent
//   2. `a-atrium-vestae` — Atrium Vestae (House of the Vestal Virgins): opus testaceum multi-storey peristyle domus,
//                          triple reflecting pools, Constantinian octagon garden, 12 Vestal Maxima statues, tablinum & pistrinum
//   3. `a-regia`         — Regia: King Numa's archaic tufa foundation & Domitius Calvinus's 36 BCE marble Fasti walls,
//                          tripartite Sacraria of Mars & Ops Consiva, ancilia shields, trapezoidal Sacra Via court & puteal

import {
  makeFacadeSurf,
  TG_ROMAN_PALETTE,
  TG_SURF,
  TgCityKit,
} from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { FACADE, mix, shade, type Solid } from "@/worlds/cities/engine/solids";

// -------------------------------------------------------------------------------------------------
// 1. TEMPLE OF VESTA (Aedes Vestae) — `a-temple-vesta`
// -------------------------------------------------------------------------------------------------

function buildTempleOfVesta(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;

  const spanL = Math.max(8, L);
  const spanW = Math.max(8, W);
  const totalH = Math.max(6.5, H);
  const outerR = Math.max(3.5, Math.min(spanL, spanW) * 0.455);

  const marble = ctx.marble || TG_ROMAN_PALETTE.carraraMarble;
  const travertine = TG_ROMAN_PALETTE.travertine;
  const tufaCore = TG_ROMAN_PALETTE.anisTufa;
  const syracusanBronze = mix(
    TG_ROMAN_PALETTE.giltBronze,
    TG_ROMAN_PALETTE.agedBronze,
    0.42
  );
  const cancelliBronze = mix(
    TG_ROMAN_PALETTE.agedBronze,
    TG_ROMAN_PALETTE.verdigris,
    0.34
  );

  const podH = Math.max(1.35, totalH * 0.175);
  const stylobateY = y + podH;
  const colH = Math.max(2.6, totalH * 0.415);
  const entY = stylobateY + colH;
  const entH = Math.max(0.75, totalH * 0.115);
  const roofBaseY = entY + entH;
  const domeH = Math.max(1.35, totalH * 0.22);
  const lanternH = Math.max(0.48, totalH - (podH + colH + entH + domeH));

  // 1. Stepped circular podium: archaic tufa/travertine foundation ring + Severan Luna-marble drum
  const baseRingR = outerR * 0.97;
  const podR = outerR * 0.87;
  const stylobateR = outerR * 0.91;
  k.cyl(
    0,
    0,
    y,
    baseRingR,
    podH * 0.2,
    travertine,
    32,
    undefined,
    TG_SURF.travertineAshlar
  );
  k.cyl(
    0,
    0,
    y + podH * 0.2,
    podR + 0.16,
    podH * 0.12,
    tufaCore,
    32,
    undefined,
    TG_SURF.rusticAshlar
  );
  k.cyl(
    0,
    0,
    y + podH * 0.32,
    podR,
    podH * 0.54,
    marble,
    32,
    undefined,
    TG_SURF.grandAshlar
  );
  k.cyl(
    0,
    0,
    y + podH * 0.86,
    stylobateR,
    podH * 0.14,
    shade(marble, 1.03),
    32,
    undefined,
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );

  // 2. Peripteral geometry: 20 Corinthian columns offset by half-bay so +u (east) frames the stair & portal
  const nCols = Math.max(8, Math.round(ctx.lm?.columns ?? 20));
  const colRingR = outerR * 0.79;
  const colR = Math.max(
    0.2,
    Math.min(0.38, (2 * Math.PI * colRingR) / (nCols * 6.1))
  );

  // Projecting Severan radial column-pedestal buttress dies around the circular podium
  for (let i = 0; i < nCols; i++) {
    const a = ((i + 0.5) / nCols) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const dieR = podR - 0.04;
    k.box(
      ca * dieR,
      sa * dieR,
      y + podH * 0.2,
      0.56,
      Math.max(0.48, colR * 2.15),
      podH * 0.8,
      shade(marble, 0.97),
      TG_SURF.grandAshlar,
      TG_SURF.marblePaving,
      a,
      true
    );
  }

  // 3. East ceremonial staircase (+u), parotid cheek-walls, bronze tripods & Juturna purification labrum
  const stairU0 = podR * 0.78;
  const stairU1 = Math.min(spanL * 0.48, outerR * 1.04);
  const stairRun = Math.max(0.95, stairU1 - stairU0);
  const stairW = Math.max(1.5, outerR * 0.34);
  const cheekW = Math.max(0.38, outerR * 0.075);

  for (const sv of [-1, 1]) {
    const cv = sv * (stairW * 0.5 + cheekW * 0.5);
    k.box(
      stairU0 + stairRun * 0.5,
      cv,
      y + podH * 0.16,
      stairRun,
      cheekW,
      podH * 0.84,
      marble,
      TG_SURF.grandAshlar,
      TG_SURF.marblePaving
    );
    // Bronze ritual incense tripod on each stair parotid pier
    k.cyl(
      stairU1 - Math.min(0.42, stairRun * 0.28),
      cv,
      stylobateY,
      0.18,
      0.52,
      TG_ROMAN_PALETTE.agedBronze,
      8,
      0.24,
      undefined,
      undefined,
      true
    );
    k.dome(
      stairU1 - Math.min(0.42, stairRun * 0.28),
      cv,
      stylobateY + 0.52,
      0.16,
      0.12,
      "#e89238",
      8,
      undefined,
      true
    );
  }

  const stepsN = Math.max(5, Math.min(10, Math.round(podH / 0.24)));
  for (let s = 0; s < stepsN; s++) {
    const sh = (podH * (s + 1)) / stepsN;
    const run = stairRun * (1 - s / stepsN);
    const su = stairU1 - run * 0.5;
    k.box(
      su,
      0,
      y,
      run,
      stairW,
      sh,
      shade(marble, 0.96 + (s % 2) * 0.02),
      undefined,
      TG_SURF.marblePaving
    );
  }

  // Sacred purification water basin (labrum fed from Lacus Juturnae) beside the SE steps
  const labrumU = Math.min(spanL * 0.42, stairU1 - 0.45);
  const labrumV = -(stairW * 0.5 + cheekW + 0.62);
  k.cyl(
    labrumU,
    labrumV,
    y,
    0.32,
    0.58,
    marble,
    10,
    0.22,
    TG_SURF.grandAshlar,
    undefined,
    true
  );
  k.cyl(
    labrumU,
    labrumV,
    y + 0.56,
    0.58,
    0.2,
    marble,
    14,
    0.42,
    TG_SURF.grandAshlar,
    undefined,
    true
  );
  k.cyl(
    labrumU,
    labrumV,
    y + 0.68,
    0.46,
    0.1,
    TG_ROMAN_PALETTE.ceruleanWater,
    12,
    undefined,
    undefined,
    undefined,
    true
  );

  // 4. Circular marble cella with open east doorway & glowing Eternal Flame hearth (Focus Publicus)
  const cellaR = colRingR * 0.66;
  const cellaTh = Math.max(0.42, cellaR * 0.16);
  const doorHalfAng = 0.24;

  // Interior opus sectile sanctuary floor
  k.cyl(
    0,
    0,
    stylobateY,
    cellaR - cellaTh * 0.45,
    0.08,
    mix(marble, TG_ROMAN_PALETTE.porphyry, 0.18),
    24,
    undefined,
    undefined,
    TG_SURF.opusSectileSquare
  );

  // Cella ashlar drum with open east doorway (+u)
  k.ring(0, 0, stylobateY, cellaR, cellaR, cellaTh, colH + entH * 0.28, shade(marble, 0.98), {
    a0: doorHalfAng,
    a1: Math.PI * 2 - doorHalfAng,
    seg: 36,
    surf: TG_SURF.grandAshlar,
  });
  // Molded cella dado & upper bucrania-and-festoon frieze belt
  k.ring(0, 0, stylobateY, cellaR + 0.06, cellaR + 0.06, 0.14, colH * 0.14, shade(marble, 0.94), {
    a0: doorHalfAng,
    a1: Math.PI * 2 - doorHalfAng,
    seg: 32,
    detail: true,
  });
  k.ring(
    0,
    0,
    stylobateY + colH * 0.82,
    cellaR + 0.08,
    cellaR + 0.08,
    0.16,
    colH * 0.14,
    mix(marble, TG_ROMAN_PALETTE.travertineWarm, 0.4),
    {
      a0: doorHalfAng,
      a1: Math.PI * 2 - doorHalfAng,
      seg: 32,
      detail: true,
    }
  );

  // Framed eastern bronze cella portal & open valve doors
  const doorJambV = Math.sin(doorHalfAng) * (cellaR - cellaTh * 0.35);
  const doorU = Math.cos(doorHalfAng) * (cellaR - cellaTh * 0.35);
  const doorH = colH * 0.74;
  for (const sv of [-1, 1]) {
    k.box(
      doorU,
      sv * doorJambV,
      stylobateY,
      cellaTh + 0.18,
      0.28,
      doorH,
      marble,
      TG_SURF.grandAshlar,
      undefined,
      0,
      true
    );
    // Swung-open Syracusan bronze door leaf
    k.box(
      doorU - 0.28,
      sv * (doorJambV - 0.18),
      stylobateY + 0.06,
      0.56,
      0.1,
      doorH - 0.14,
      TG_ROMAN_PALETTE.agedBronze,
      undefined,
      undefined,
      sv * 0.45,
      true
    );
  }
  k.box(
    doorU + 0.06,
    0,
    stylobateY + doorH,
    cellaTh + 0.26,
    doorJambV * 2 + 0.56,
    0.34,
    shade(marble, 1.04),
    TG_SURF.grandAshlar,
    undefined,
    0,
    true
  );

  // Eternal Flame of Rome on the central state hearth (Focus Publicus)
  const hearthR = Math.max(0.65, cellaR * 0.28);
  k.cyl(
    0,
    0,
    stylobateY + 0.08,
    hearthR,
    0.34,
    TG_ROMAN_PALETTE.porphyry,
    16,
    hearthR * 0.92,
    TG_SURF.grandAshlar
  );
  k.ring(0, 0, stylobateY + 0.42, hearthR * 0.88, hearthR * 0.88, 0.22, 0.28, travertine, {
    seg: 16,
    surf: TG_SURF.travertineAshlar,
  });
  k.cyl(0, 0, stylobateY + 0.46, hearthR * 0.66, 0.22, "#c84b24", 12);
  k.cyl(0, 0, stylobateY + 0.66, hearthR * 0.42, 0.52, "#ee8f2c", 10, 0.08);
  k.cyl(0, 0, stylobateY + 0.88, hearthR * 0.22, 0.42, "#ffd166", 8, 0.02, undefined, undefined, true);

  // 5. Ring of 20 Corinthian columns + intercolumnar bronze cancelli lattice grilles
  for (let i = 0; i < nCols; i++) {
    const a0 = ((i + 0.5) / nCols) * Math.PI * 2;
    const cu = Math.cos(a0) * colRingR;
    const cv = Math.sin(a0) * colRingR;

    // Molded Attic column plinth + fluted Corinthian shaft
    k.box(
      cu,
      cv,
      stylobateY,
      colR * 2.45,
      colR * 2.45,
      0.14,
      marble,
      TG_SURF.grandAshlar,
      undefined,
      a0,
      true
    );
    k.col(cu, cv, stylobateY + 0.14, colR, colH - 0.14, "corinthian", marble);

    // Engaged pilaster on the exterior cella wall behind each non-doorway column
    if (a0 > doorHalfAng + 0.12 && a0 < Math.PI * 2 - (doorHalfAng + 0.12)) {
      const pu = Math.cos(a0) * (cellaR + 0.04);
      const pv = Math.sin(a0) * (cellaR + 0.04);
      k.box(
        pu,
        pv,
        stylobateY + 0.12,
        0.16,
        colR * 1.45,
        colH * 0.88,
        shade(marble, 1.02),
        TG_SURF.grandAshlar,
        undefined,
        a0,
        true
      );
    }

    // Bronze cancelli screen linking every intercolumniation EXCEPT the east entrance bay (i === nCols - 1)
    if (i < nCols - 1) {
      const a1 = ((i + 1.5) / nCols) * Math.PI * 2;
      const nu = Math.cos(a1) * colRingR;
      const nv = Math.sin(a1) * colRingR;
      const mu = (cu + nu) * 0.5;
      const mv = (cv + nv) * 0.5;
      const chord = Math.max(0.24, Math.hypot(nu - cu, nv - cv) - colR * 1.85);
      const tang = Math.atan2(nv - cv, nu - cu);

      // Low marble barrier socle + patinated bronze lattice grille + spear-tipped transom rail
      k.box(
        mu,
        mv,
        stylobateY,
        chord,
        0.16,
        colH * 0.11,
        shade(marble, 0.96),
        TG_SURF.grandAshlar,
        undefined,
        tang,
        true
      );
      k.box(
        mu,
        mv,
        stylobateY + colH * 0.11,
        chord,
        0.07,
        colH * 0.42,
        cancelliBronze,
        undefined,
        undefined,
        tang,
        true
      );
      k.box(
        mu,
        mv,
        stylobateY + colH * 0.53,
        chord + 0.08,
        0.11,
        0.09,
        TG_ROMAN_PALETTE.giltBronze,
        undefined,
        undefined,
        tang,
        true
      );
    }
  }

  // 6. Circular entablature: architrave, sacrificial-instrument frieze (patera, urceus, vittae), dentil cornice
  const entOuterR = colRingR + colR * 1.3;
  const entTh = Math.max(0.65, colRingR - cellaR + cellaTh * 0.7);
  k.ring(0, 0, entY, entOuterR, entOuterR, entTh, entH * 0.36, marble, {
    seg: 36,
    surf: TG_SURF.grandAshlar,
  });
  k.ring(
    0,
    0,
    entY + entH * 0.36,
    entOuterR + 0.08,
    entOuterR + 0.08,
    entTh * 0.65,
    entH * 0.34,
    mix(marble, TG_ROMAN_PALETTE.travertineWarm, 0.42),
    { seg: 36 }
  );
  const corniceR = entOuterR + 0.38;
  k.ring(
    0,
    0,
    entY + entH * 0.7,
    corniceR,
    corniceR,
    Math.max(0.8, entTh * 0.8),
    entH * 0.3,
    shade(marble, 1.04),
    { seg: 36, surf: TG_SURF.grandAshlar }
  );

  // 20 gilt-bronze cornice palmette antefixes
  for (let i = 0; i < nCols; i++) {
    const a = ((i + 0.5) / nCols) * Math.PI * 2;
    k.box(
      Math.cos(a) * (corniceR - 0.1),
      Math.sin(a) * (corniceR - 0.1),
      roofBaseY - 0.02,
      0.16,
      0.22,
      0.3,
      TG_ROMAN_PALETTE.giltBronze,
      undefined,
      undefined,
      a,
      true
    );
  }

  // 7. Syracusan bronze domed roof with flared eaves skirt & central smoke-vent louver lantern (foramen)
  const flareH = domeH * 0.18;
  k.cyl(
    0,
    0,
    roofBaseY,
    corniceR + 0.14,
    flareH,
    shade(syracusanBronze, 0.94),
    32,
    entOuterR * 0.96,
    TG_SURF.metalDome
  );

  const oculusR = Math.max(0.55, cellaR * 0.27);
  k.steppedDome(
    0,
    0,
    roofBaseY + flareH * 0.85,
    entOuterR * 0.97,
    domeH - flareH * 0.85,
    {
      stepCount: 3,
      domeColor: syracusanBronze,
      stepColor: shade(syracusanBronze, 0.91),
      oculusRadius: oculusR,
      seg: 32,
    }
  );

  // Louvered bronze smoke-vent lantern (foramen) over the oculus for the eternal hearth smoke
  const ventBaseY = roofBaseY + domeH - 0.12;
  const ventPosts = 8;
  for (let i = 0; i < ventPosts; i++) {
    const va = (i / ventPosts) * Math.PI * 2;
    k.cyl(
      Math.cos(va) * (oculusR + 0.24),
      Math.sin(va) * (oculusR + 0.24),
      ventBaseY,
      0.075,
      lanternH * 0.58,
      TG_ROMAN_PALETTE.giltBronze,
      6,
      0.065,
      undefined,
      undefined,
      true
    );
  }
  k.bellConicalRoof(
    0,
    0,
    ventBaseY + lanternH * 0.54,
    oculusR + 0.44,
    lanternH * 0.58,
    TG_ROMAN_PALETTE.giltBronze,
    TG_SURF.metalDome,
    16,
    TG_ROMAN_PALETTE.giltBronze
  );

  // 8. Tiny Glade storytelling: damp bryophyte moss cushions on shaded tufa/marble plinths & climbing ivy
  k.mossCushions(-podR * 0.68, podR * 0.62, y + podH * 0.22, 1.1, 1.1, 5, 0.34);
  k.mossCushions(-podR * 0.72, -podR * 0.58, y + 0.05, 1.2, 1.0, 4, 0.36);
  k.climbingIvy(-podR, 0.65, y + 0.16, podH * 0.82, Math.PI);

  return k.out;
}

// -------------------------------------------------------------------------------------------------
// 2. ATRIUM VESTAE (House of the Vestal Virgins) — `a-atrium-vestae`
// -------------------------------------------------------------------------------------------------

function buildAtriumVestae(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;

  const spanL = Math.max(32, L);
  const spanW = Math.max(20, W);
  const totalH = Math.max(7, H);

  // Reserve 4m on the west Forum edge (+u) for the exterior Hadrianic Aedicula Vestae inside [-L/2..+L/2]
  const footL = spanL * 0.9;
  const footW = spanW * 0.93;

  const brick = ctx.brick || TG_ROMAN_PALETTE.opusBrick;
  const brickDark = TG_ROMAN_PALETTE.opusBrickDark;
  const travertine = TG_ROMAN_PALETTE.travertine;
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const cipollino = TG_ROMAN_PALETTE.cipollino;
  const breccia = mix(
    TG_ROMAN_PALETTE.limewashRose,
    TG_ROMAN_PALETTE.gialloAntico,
    0.45
  );

  const socleH = Math.max(0.45, totalH * 0.055);
  const courtY = y + socleH;

  // 1. Grounded travertine ashlar perimeter socle & opus sectile courtyard floor
  k.box(
    0,
    0,
    y,
    footL + 0.45,
    footW + 0.45,
    socleH,
    travertine,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );

  const sideWingD = Math.max(4.0, footW * 0.2);
  const eastTablinumD = Math.max(5.8, footL * 0.16);
  const westEntryD = Math.max(4.4, footL * 0.095);

  const courtCenterU = (eastTablinumD - westEntryD) * 0.5;
  const courtZoneL = Math.max(10, footL - eastTablinumD - westEntryD);
  const courtZoneW = Math.max(7, footW - sideWingD * 2);

  k.box(
    courtCenterU,
    0,
    courtY - 0.04,
    courtZoneL,
    courtZoneW,
    0.1,
    shade(marble, 0.98),
    undefined,
    TG_SURF.opusSectileSquare
  );

  const porticoWalk = Math.max(1.8, Math.min(3.6, courtZoneW * 0.12));
  const openL = Math.max(6, courtZoneL - porticoWalk * 2);
  const openW = Math.max(4.5, courtZoneW - porticoWalk * 2);

  // 2. Peristyle Pool Garden: two square end marble basins + long central canal + Constantinian brick octagon
  const endPoolL = Math.max(2.2, openL * 0.15);
  const endPoolW = Math.max(2.0, openW * 0.34);
  for (const su of [-1, 1]) {
    const pu = courtCenterU + su * (openL * 0.34);
    k.box(
      pu,
      0,
      courtY + 0.04,
      endPoolL + 0.56,
      endPoolW + 0.56,
      0.38,
      marble,
      TG_SURF.grandAshlar,
      TG_SURF.marblePaving
    );
    k.box(
      pu,
      0,
      courtY + 0.16,
      endPoolL,
      endPoolW,
      0.3,
      TG_ROMAN_PALETTE.ceruleanWater
    );
  }

  // Central reflecting euripus pool + 4th-century octagonal opus testaceum garden parterre
  const midPoolL = Math.max(3.6, openL * 0.36);
  const midPoolW = Math.max(2.2, openW * 0.36);
  k.box(
    courtCenterU,
    0,
    courtY + 0.04,
    midPoolL + 0.6,
    midPoolW + 0.6,
    0.4,
    marble,
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );
  k.box(
    courtCenterU,
    0,
    courtY + 0.16,
    midPoolL,
    midPoolW,
    0.31,
    TG_ROMAN_PALETTE.ceruleanWater
  );

  const octR = Math.max(1.1, Math.min(midPoolL * 0.24, midPoolW * 0.52));
  k.ring(
    courtCenterU,
    0,
    courtY + 0.18,
    octR,
    octR,
    Math.max(0.32, octR * 0.22),
    0.46,
    brick,
    { seg: 8, surf: TG_SURF.opusTestaceum }
  );
  k.cyl(
    courtCenterU,
    0,
    courtY + 0.2,
    octR * 0.78,
    0.38,
    TG_ROMAN_PALETTE.mossVelvet,
    8,
    undefined,
    TG_SURF.shrubFoliage
  );
  // Geometric brick garden cross-curbs & central marble fountain crater
  for (const ang of [0, Math.PI * 0.5]) {
    k.box(
      courtCenterU,
      0,
      courtY + 0.22,
      octR * 1.72,
      0.22,
      0.38,
      brickDark,
      TG_SURF.opusTestaceum,
      undefined,
      ang,
      true
    );
  }
  k.cyl(
    courtCenterU,
    0,
    courtY + 0.56,
    0.42,
    0.58,
    marble,
    12,
    0.64,
    TG_SURF.grandAshlar,
    undefined,
    true
  );

  // Sacred peristyle spindle cypresses framing the central pool garden
  const cypH = Math.min(8.2, totalH * 0.68);
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      k.cypress(
        courtCenterU + su * (openL * 0.21),
        sv * (openW * 0.29),
        courtY + 0.06,
        cypH
      );
    }
  }

  // 3. Two-storey Peristyle Colonnades (Cipollino Corinthian lower + Breccia Corallina Ionic upper)
  const tabW = Math.max(4.8, Math.min(12.5, courtZoneW * 0.4));
  const p1H = totalH * 0.36;
  const p2H = totalH * 0.29;
  const colU0 = courtCenterU - openL * 0.5;
  const colU1 = courtCenterU + openL * 0.5;
  const colV = openW * 0.5;
  const nLongCols = Math.max(6, Math.min(18, Math.round(openL / 3.9)));
  const nShortCols = Math.max(4, Math.min(9, Math.round(openW / 3.8)));

  for (const sv of [-1, 1]) {
    const vLine = sv * colV;
    const walkMidV = sv * (colV + porticoWalk * 0.5);

    // Lower Cipollino Corinthian colonnade + entablature + upper gallery deck
    k.colRow(colU0, vLine, colU1, vLine, nLongCols, courtY, p1H * 0.86, 0.27, "corinthian", cipollino);
    k.box(
      courtCenterU,
      vLine,
      courtY + p1H * 0.86,
      openL + 0.5,
      0.68,
      p1H * 0.14,
      marble,
      TG_SURF.grandAshlar
    );
    k.box(
      courtCenterU,
      walkMidV,
      courtY + p1H - 0.18,
      courtZoneL,
      porticoWalk,
      0.2,
      travertine,
      TG_SURF.travertineAshlar,
      TG_SURF.marblePaving
    );

    // Upper marble parapet + Breccia Ionic gallery colonnade + pent roof
    k.box(
      courtCenterU,
      vLine,
      courtY + p1H,
      openL + 0.3,
      0.22,
      0.68,
      shade(marble, 0.96),
      TG_SURF.grandAshlar,
      undefined,
      0,
      true
    );
    k.colRow(
      colU0,
      vLine,
      colU1,
      vLine,
      nLongCols,
      courtY + p1H,
      p2H * 0.86,
      0.22,
      "ionic",
      breccia
    );
    k.box(
      courtCenterU,
      vLine,
      courtY + p1H + p2H * 0.86,
      openL + 0.5,
      0.62,
      p2H * 0.14,
      marble,
      TG_SURF.grandAshlar
    );
    k.gable(
      courtCenterU,
      walkMidV,
      courtY + p1H + p2H,
      courtZoneL + 0.2,
      porticoWalk + 0.45,
      0.72,
      k.pickKilnTile(),
      TG_SURF.terracottaRoof,
      brick
    );
  }

  // Short east & west courtyard colonnade returns (east side parts cleanly around the projecting Tablinum frontispiece)
  if (nShortCols > 2) {
    const innerCount = nShortCols - 2;
    const innerSpanV = openW * (1 - 2 / Math.max(2, nShortCols - 1));
    for (const uEnd of [colU0, colU1]) {
      const isEastTablinumEnd = uEnd === colU0;
      for (let i = 0; i < innerCount; i++) {
        const t = innerCount === 1 ? 0.5 : i / Math.max(1, innerCount - 1);
        const cv = -innerSpanV * 0.5 + innerSpanV * t;
        if (isEastTablinumEnd && Math.abs(cv) < tabW * 0.48) continue;
        k.col(uEnd, cv, courtY, 0.27, p1H * 0.86, "corinthian", cipollino);
        k.col(uEnd, cv, courtY + p1H, 0.22, p2H * 0.86, "ionic", breccia);
      }
    }
  }
  for (const uEnd of [colU0, colU1]) {
    const isEastTablinumEnd = uEnd === colU0;
    const walkMidU =
      uEnd < courtCenterU ? uEnd - porticoWalk * 0.5 : uEnd + porticoWalk * 0.5;
    if (isEastTablinumEnd) {
      // Split the east portico walk, entablatures, and pent roof on either side of the central Tablinum porch
      const sideSegW = Math.max(1.2, (openW - tabW) * 0.5 - 0.15);
      for (const sv of [-1, 1]) {
        const segV = sv * (tabW * 0.5 + sideSegW * 0.5 + 0.15);
        k.box(uEnd, segV, courtY + p1H * 0.86, 0.68, sideSegW + 0.35, p1H * 0.14, marble, TG_SURF.grandAshlar);
        k.box(
          walkMidU,
          segV,
          courtY + p1H - 0.18,
          porticoWalk,
          sideSegW,
          0.2,
          travertine,
          TG_SURF.travertineAshlar,
          TG_SURF.marblePaving
        );
        k.box(uEnd, segV, courtY + p1H + p2H * 0.86, 0.62, sideSegW + 0.35, p2H * 0.14, marble, TG_SURF.grandAshlar);
        k.gable(
          walkMidU,
          segV,
          courtY + p1H + p2H,
          sideSegW + 0.3,
          porticoWalk + 0.45,
          0.68,
          k.pickKilnTile(),
          TG_SURF.terracottaRoof,
          brick,
          Math.PI * 0.5
        );
      }
    } else {
      k.box(
        uEnd,
        0,
        courtY + p1H * 0.86,
        0.68,
        openW + 0.5,
        p1H * 0.14,
        marble,
        TG_SURF.grandAshlar
      );
      k.box(
        walkMidU,
        0,
        courtY + p1H - 0.18,
        porticoWalk,
        openW,
        0.2,
        travertine,
        TG_SURF.travertineAshlar,
        TG_SURF.marblePaving
      );
      k.box(
        uEnd,
        0,
        courtY + p1H + p2H * 0.86,
        0.62,
        openW + 0.5,
        p2H * 0.14,
        marble,
        TG_SURF.grandAshlar
      );
      k.gable(
        walkMidU,
        0,
        courtY + p1H + p2H,
        openW + 0.4,
        porticoWalk + 0.45,
        0.68,
        k.pickKilnTile(),
        TG_SURF.terracottaRoof,
        brick,
        Math.PI * 0.5
      );
    }
  }

  // 4. Twelve Honorific Pedestals & Statues of the Virgines Vestales Maximae (6 along each side)
  const nStatuesPerSide = 6;
  const statueMargin = Math.max(2.2, openL * 0.09);
  for (const sv of [-1, 1]) {
    const svLine = sv * Math.max(1.2, colV - 0.9);
    for (let i = 0; i < nStatuesPerSide; i++) {
      const t = i / Math.max(1, nStatuesPerSide - 1);
      const su = colU0 + statueMargin + (openL - statueMargin * 2) * t;
      k.statue(
        su,
        svLine,
        courtY + 0.06,
        Math.min(2.65, p1H * 0.6),
        marble,
        false,
        true
      );
    }
  }

  // 5. South / Palatine 3-Storey Opus Testaceum Residential Wing (-v)
  const sWingV = -footW * 0.5 + sideWingD * 0.5;
  const sBodyH = totalH * 0.77;
  const sRoofH = totalH * 0.175;
  k.quoinedWallBox(0, sWingV, courtY, footL, sideWingD, sBodyH, {
    wallColor: brick,
    quoinColor: travertine,
    dadoColor: TG_ROMAN_PALETTE.pompeianRed,
    surf: makeFacadeSurf(FACADE.domus, sBodyH / 3, courtY, 3.4, true),
    floors: 3,
    quoins: true,
  });
  // Brick relieving arcade along the south residential courtyard front
  const sArcBays = Math.max(6, Math.round(courtZoneL / 4.6));
  k.arcade(
    courtCenterU,
    sWingV + sideWingD * 0.5 + 0.14,
    courtY,
    courtZoneL * 0.94,
    0.48,
    p1H * 0.84,
    sArcBays,
    Math.min(2.4, (courtZoneL * 0.94) / sArcBays * 0.62),
    p1H * 0.54,
    brickDark,
    0,
    TG_SURF.opusTestaceum
  );
  // Cantilevered upper-floor timber maeniana balconies overlooking the garden
  for (const bu of [courtCenterU - openL * 0.22, courtCenterU + openL * 0.22]) {
    k.maenianum(
      bu,
      sWingV + sideWingD * 0.5 + 0.58,
      courtY + sBodyH * 0.68,
      Math.min(4.8, openL * 0.12),
      1.15,
      0
    );
  }
  k.saggingGableRoof(0, sWingV, courtY + sBodyH, footL - 0.5, sideWingD - 0.2, sRoofH, {
    gableWallColor: brick,
    segments: 5,
    eaveOverhang: 0.36,
    antefixes: true,
  });

  // 6. North / Sacra Via 2-Storey Residential & Official Wing (+v, site of the 10th-c. Anglo-Saxon coin hoard)
  const nWingV = footW * 0.5 - sideWingD * 0.5;
  const nBodyH = totalH * 0.64;
  const nRoofH = totalH * 0.155;
  k.quoinedWallBox(0, nWingV, courtY, footL, sideWingD, nBodyH, {
    wallColor: mix(brick, TG_ROMAN_PALETTE.limewashApricot, 0.16),
    quoinColor: travertine,
    dadoColor: TG_ROMAN_PALETTE.pompeianOchre,
    surf: makeFacadeSurf(FACADE.domus, nBodyH / 2, courtY, 3.3, true),
    floors: 2,
    quoins: true,
  });
  // Street-facing Sacra Via brick tabernae arcade along +v
  const nArcBays = Math.max(8, Math.round(footL / 5.2));
  k.arcade(
    0,
    nWingV + sideWingD * 0.5 - 0.1,
    courtY,
    footL * 0.9,
    0.45,
    nBodyH * 0.48,
    nArcBays,
    Math.min(2.5, (footL * 0.9) / nArcBays * 0.6),
    nBodyH * 0.31,
    brickDark,
    0,
    TG_SURF.opusTestaceum
  );
  k.saggingGableRoof(0, nWingV, courtY + nBodyH, footL - 0.5, sideWingD - 0.2, nRoofH, {
    gableWallColor: brick,
    segments: 5,
    eaveOverhang: 0.36,
  });

  // 7. Grand East Tablinum, Six Vestals' Vaulted Sancta & Open Pistrinum Bakery/Mill (-u end)
  const eWingU = -footL * 0.5 + eastTablinumD * 0.5;
  const tabH = totalH * 0.75;

  // Central vaulted Tablinum state hall
  k.quoinedWallBox(eWingU, 0, courtY, eastTablinumD, tabW, tabH, {
    wallColor: brick,
    quoinColor: marble,
    surf: TG_SURF.opusTestaceum,
    floors: 2,
    quoins: true,
  });
  k.vault(
    eWingU,
    0,
    courtY + tabH - 0.2,
    eastTablinumD * 0.94,
    tabW + 0.4,
    totalH * 0.19,
    k.pickKilnTile(),
    0,
    TG_SURF.terracottaRoof,
    12
  );
  // Prostyle tetrastyle Corinthian frontispiece & marble steps facing the courtyard (+u)
  const tabFrontU = eWingU + eastTablinumD * 0.5 + 0.55;
  for (let s = 0; s < 4; s++) {
    const run = 1.6 * (1 - s / 4);
    k.box(
      tabFrontU + 0.85 - run * 0.5,
      0,
      courtY,
      run,
      tabW * 0.78,
      0.68 * ((s + 1) / 4),
      marble,
      undefined,
      TG_SURF.marblePaving
    );
  }
  k.colRow(
    tabFrontU,
    -tabW * 0.38,
    tabFrontU,
    tabW * 0.38,
    4,
    courtY + 0.68,
    tabH * 0.76,
    0.31,
    "corinthian",
    marble
  );
  k.pedimentedRoof(
    tabFrontU - 0.35,
    0,
    courtY + 0.68 + tabH * 0.76,
    1.8,
    tabW * 0.9,
    tabH * 0.14,
    {
      marbleColor: marble,
      roofColor: k.pickKilnTile(),
      pitch: 0.16,
      acroteria: true,
      turn: 0,
    }
  );

  // Six Vestal Virgins' individual sancta flanking the Tablinum (3 vaulted chambers north, 3 south)
  const flankSpanV = Math.max(2.6, (courtZoneW - tabW) * 0.5);
  const northSanctaD = eastTablinumD * 0.92;
  const southSanctaD = eastTablinumD * 0.56; // Stepped back on SE to open the sunny Pistrinum mill & oven court!
  for (const sv of [-1, 1]) {
    const sDepth = sv > 0 ? northSanctaD : southSanctaD;
    const sU = eWingU + (eastTablinumD - sDepth) * 0.5;
    const sV = sv * (tabW * 0.5 + flankSpanV * 0.5);
    const sanctaH = totalH * 0.62;
    k.box(
      sU,
      sV,
      courtY,
      sDepth,
      flankSpanV,
      sanctaH,
      shade(brick, 0.96),
      TG_SURF.opusTestaceum
    );
    for (let ch = 0; ch < 3; ch++) {
      const chW = flankSpanV / 3;
      const chV = sV - flankSpanV * 0.5 + chW * (ch + 0.5);
      k.vault(
        sU,
        chV,
        courtY + sanctaH - 0.1,
        sDepth * 0.94,
        chW * 0.92,
        0.82,
        k.pickKilnTile(),
        0,
        TG_SURF.terracottaRoof,
        8
      );
    }
  }

  // Southeast Pistrinum (sacred mola salsa mill & domed brick bread oven furnus)
  const pistD = Math.max(2.6, eastTablinumD - southSanctaD - 0.4);
  const pistU = -footL * 0.5 + pistD * 0.5 + 0.2;
  const pistV = -(tabW * 0.5 + flankSpanV * 0.5);
  // Herringbone brick baker's court floor
  k.box(
    pistU,
    pistV,
    courtY,
    pistD,
    flankSpanV,
    0.14,
    brick,
    undefined,
    TG_SURF.brickHerringbone
  );
  // Domed brick furnus bread oven + glowing ember mouth + tall brick baker's chimney stack
  const ovenU = pistU - pistD * 0.18;
  const ovenV = pistV - flankSpanV * 0.18;
  k.box(ovenU, ovenV, courtY + 0.14, 2.4, 2.4, 1.25, brickDark, TG_SURF.opusTestaceum);
  k.dome(ovenU, ovenV, courtY + 1.35, 1.12, 1.05, brick, 14, TG_SURF.opusTestaceum);
  k.box(ovenU + 1.22, ovenV, courtY + 0.45, 0.18, 0.68, 0.62, "#e8842c", undefined, undefined, 0, true);
  k.box(
    ovenU - 0.72,
    ovenV - 0.72,
    courtY + 0.14,
    0.82,
    0.82,
    totalH * 0.84,
    brickDark,
    TG_SURF.opusTestaceum
  );
  k.pyr(
    ovenU - 0.72,
    ovenV - 0.72,
    courtY + 0.14 + totalH * 0.84,
    1.08,
    1.08,
    0.55,
    k.pickKilnTile(),
    TG_SURF.terracottaRoof
  );

  // Twin silex basalt hourglass rotary grain mills (molae) for sacred spelt
  for (const dm of [-0.22, 0.24]) {
    const mu = pistU + pistD * 0.22;
    const mv = pistV + flankSpanV * dm;
    k.cyl(mu, mv, courtY + 0.14, 0.52, 0.42, travertine, 10, 0.48, TG_SURF.travertineAshlar, undefined, true);
    k.cyl(mu, mv, courtY + 0.56, 0.42, 0.46, TG_ROMAN_PALETTE.silexBasalt, 10, 0.2, undefined, undefined, true);
    k.cyl(mu, mv, courtY + 0.94, 0.22, 0.44, TG_ROMAN_PALETTE.silexBasalt, 10, 0.44, undefined, undefined, true);
    k.box(mu, mv, courtY + 1.12, 1.35, 0.12, 0.12, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0.4, true);
  }

  // 8. West Forum Entrance Range & Hadrianic Marble Aedicula Vestae (+u end)
  const wWingU = footL * 0.5 - westEntryD * 0.5;
  const wBodyH = totalH * 0.64;
  k.quoinedWallBox(wWingU, 0, courtY, courtZoneW + 0.6, westEntryD, wBodyH, {
    wallColor: brick,
    quoinColor: travertine,
    surf: makeFacadeSurf(FACADE.domus, wBodyH / 2, courtY, 3.4, true),
    floors: 2,
    turn: Math.PI * 0.5,
    quoins: true,
  });
  k.arcade(
    wWingU,
    0,
    courtY,
    5.2,
    westEntryD + 0.28,
    wBodyH * 0.82,
    1,
    3.1,
    wBodyH * 0.52,
    travertine,
    Math.PI * 0.5,
    TG_SURF.grandAshlar
  );
  k.saggingGableRoof(
    wWingU,
    0,
    courtY + wBodyH,
    courtZoneW + 0.2,
    westEntryD - 0.2,
    totalH * 0.15,
    {
      gableWallColor: brick,
      turn: Math.PI * 0.5,
      segments: 3,
      eaveOverhang: 0.34,
    }
  );

  // Prostyle marble Aedicula Vestae shrine standing clearly outside the west Forum entrance facing Temple of Vesta
  const aedD = Math.max(1.2, Math.min(3.0, spanL * 0.5 - footL * 0.5 - 0.9));
  const aedU = footL * 0.5 + aedD * 0.5 + 0.25;
  const aedV = courtZoneW * 0.34;
  const aedPodH = socleH + 0.95;
  const aedTopY = y + aedPodH;
  k.box(aedU, aedV, y, aedD, 2.9, aedPodH, travertine, TG_SURF.grandAshlar, TG_SURF.marblePaving);
  // Front entrance steps facing +u toward the Temple of Vesta
  const aedStepMax = Math.max(0.25, Math.min(0.85, spanL * 0.5 - (aedU + aedD * 0.5)));
  for (let s = 0; s < 3; s++) {
    const run = aedStepMax * (1 - s / 3);
    k.box(
      aedU + aedD * 0.5 + run * 0.5,
      aedV,
      y,
      run,
      2.2,
      aedPodH * ((s + 1) / 3),
      marble,
      undefined,
      TG_SURF.marblePaving
    );
  }
  k.box(aedU - aedD * 0.36, aedV, aedTopY, 0.55, 2.6, 3.1, marble, TG_SURF.grandAshlar);
  k.colRow(aedU + aedD * 0.34, aedV - 0.95, aedU + aedD * 0.34, aedV + 0.95, 2, aedTopY, 3.1, 0.21, "ionic", marble);
  k.statue(aedU - 0.05, aedV, aedTopY + 0.04, 1.85, TG_ROMAN_PALETTE.giltBronze, false, false);
  k.pedimentedRoof(aedU, aedV, aedTopY + 3.1, aedD - 0.2, 2.7, 0.56, {
    marbleColor: marble,
    roofColor: k.pickKilnTile(),
    pitch: 0.2,
    acroteria: true,
    turn: 0,
  });

  // 9. Tiny Glade storytelling: damp pool-coping moss cushions & lush Hedera climbing ivy on brick walls
  k.mossCushions(courtCenterU, midPoolW * 0.5 + 0.25, courtY + 0.44, midPoolL * 0.6, 0.4, 6, 0.3);
  k.mossCushions(courtCenterU - openL * 0.34, -endPoolW * 0.5 - 0.25, courtY + 0.42, endPoolL * 0.6, 0.35, 4, 0.28);
  k.mossCushions(-footL * 0.3, -footW * 0.5, y + socleH, 5.0, 0.5, 5, 0.38);

  k.climbingIvy(-footL * 0.24, -footW * 0.5, courtY + 0.2, sBodyH * 0.78, -Math.PI * 0.5);
  k.climbingIvy(footL * 0.18, -footW * 0.5, courtY + 0.2, sBodyH * 0.72, -Math.PI * 0.5);
  k.climbingIvy(footL * 0.08, footW * 0.5, courtY + 0.2, nBodyH * 0.74, Math.PI * 0.5);
  k.climbingIvy(-footL * 0.5, tabW * 0.28, courtY + 0.2, tabH * 0.76, Math.PI);

  return k.out;
}

// -------------------------------------------------------------------------------------------------
// 3. REGIA (Office of the Pontifex Maximus & Shrine of Mars) — `a-regia`
// -------------------------------------------------------------------------------------------------

function buildRegia(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;

  const spanL = Math.max(14, L);
  const spanW = Math.max(12, W);
  const totalH = Math.max(5.2, H);

  const footL = spanL * 0.9;
  const footW = spanW * 0.9;

  const tufa = TG_ROMAN_PALETTE.anisTufa;
  const peperino = TG_ROMAN_PALETTE.peperino;
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const travertine = TG_ROMAN_PALETTE.travertine;

  const podH = Math.max(0.75, totalH * 0.135);
  const courtY = y + podH;
  const wallH = totalH * 0.575;
  const roofH = totalH * 0.29;

  // 1. Archaic 620 BCE King Numa rusticated tufa crepidoma & peperino stylobate
  k.box(
    0,
    0,
    y,
    footL + 0.4,
    footW + 0.4,
    podH * 0.58,
    shade(tufa, 0.91),
    TG_SURF.rusticAshlar
  );
  k.box(
    0,
    0,
    y + podH * 0.58,
    footL,
    footW,
    podH * 0.42,
    tufa,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );

  // 2. Southern Tripartite Sacred Hall: Sacrarium Martis (west), Vestibulum (center), Sacrarium Opis Consivae (east)
  const hallV = -footW * 0.25;
  const hallL = footL * 0.92;
  const hallD = footW * 0.44;
  const hallWallColor = mix(tufa, marble, 0.34);

  k.quoinedWallBox(0, hallV, courtY, hallL, hallD, wallH, {
    wallColor: hallWallColor,
    quoinColor: peperino,
    dadoColor: TG_ROMAN_PALETTE.pompeianRed,
    surf: TG_SURF.travertineAshlar,
    floors: 1,
    quoins: true,
  });

  // Domitius Calvinus 36 BCE Luna-marble Doric pilasters & inscribed Fasti Consulares / Triumphales wall tablets
  const nSouthBays = Math.max(4, Math.min(8, Math.round(hallL / 3.6)));
  const southFaceV = hallV - hallD * 0.5 - 0.06;
  for (let i = 0; i <= nSouthBays; i++) {
    const pu = -hallL * 0.46 + (hallL * 0.92 * i) / Math.max(1, nSouthBays);
    k.box(
      pu,
      southFaceV,
      courtY + 0.1,
      0.34,
      0.18,
      wallH * 0.86,
      marble,
      TG_SURF.grandAshlar,
      undefined,
      0,
      true
    );
    if (i < nSouthBays) {
      const bayW = (hallL * 0.92) / Math.max(1, nSouthBays);
      const midU = pu + bayW * 0.5;
      // Inscribed Capitoline Fasti Consulares marble epigraphic tablet + molded cornice hood
      k.box(
        midU,
        southFaceV + 0.03,
        courtY + wallH * 0.24,
        bayW * 0.66,
        0.1,
        wallH * 0.52,
        shade(marble, 1.02),
        TG_SURF.grandAshlar,
        undefined,
        0,
        true
      );
      k.box(
        midU,
        southFaceV - 0.02,
        courtY + wallH * 0.76,
        bayW * 0.74,
        0.18,
        0.16,
        marble,
        undefined,
        undefined,
        0,
        true
      );
    }
  }

  // Western Fasti Triumphales parastas arch framing on the -u end wall
  const westFaceU = -hallL * 0.5 - 0.08;
  k.arcade(
    westFaceU,
    hallV,
    courtY + 0.12,
    hallD * 0.62,
    0.26,
    wallH * 0.84,
    1,
    hallD * 0.34,
    wallH * 0.5,
    marble,
    Math.PI * 0.5,
    TG_SURF.grandAshlar,
    true
  );

  // Courtyard-facing (+v) tripartite portals & sacred bronze Ancilia shields + spears of Mars
  const northFaceV = hallV + hallD * 0.5;
  // Central Vestibulum portal with distyle Tuscan marble columns
  k.colRow(
    -1.35,
    northFaceV + 0.42,
    1.35,
    northFaceV + 0.42,
    2,
    courtY,
    wallH * 0.84,
    0.24,
    "tuscan",
    marble,
    TG_ROMAN_PALETTE.pompeianRed
  );
  k.box(
    0,
    northFaceV + 0.38,
    courtY + wallH * 0.84,
    3.5,
    0.9,
    wallH * 0.14,
    marble,
    TG_SURF.grandAshlar
  );
  k.box(
    0,
    northFaceV + 0.06,
    courtY + 0.08,
    1.6,
    0.16,
    wallH * 0.68,
    TG_ROMAN_PALETTE.agedBronze,
    undefined,
    undefined,
    0,
    true
  );

  // Western chamber portal: Sacrarium Martis flanked by gilt-bronze figure-8 Ancilia shields & hastae spears
  const marsU = -hallL * 0.28;
  k.box(
    marsU,
    northFaceV + 0.06,
    courtY + 0.08,
    1.35,
    0.18,
    wallH * 0.62,
    TG_ROMAN_PALETTE.darkTimber,
    TG_SURF.timberGrain,
    undefined,
    0,
    true
  );
  k.box(
    marsU,
    northFaceV + 0.1,
    courtY + wallH * 0.7,
    1.85,
    0.28,
    0.24,
    peperino,
    TG_SURF.travertineAshlar,
    undefined,
    0,
    true
  );
  for (const side of [-1, 1]) {
    const su = marsU + side * 1.45;
    // Crossed bronze spears of Mars + bilobed figure-8 ancile shield
    k.box(
      su,
      northFaceV + 0.1,
      courtY + wallH * 0.26,
      0.08,
      0.08,
      1.65,
      TG_ROMAN_PALETTE.agedBronze,
      undefined,
      undefined,
      0.28 * side,
      true
    );
    k.box(
      su,
      northFaceV + 0.14,
      courtY + wallH * 0.38,
      0.52,
      0.12,
      0.44,
      TG_ROMAN_PALETTE.giltBronze,
      undefined,
      undefined,
      0,
      true
    );
    k.box(
      su,
      northFaceV + 0.14,
      courtY + wallH * 0.49,
      0.52,
      0.12,
      0.44,
      TG_ROMAN_PALETTE.giltBronze,
      undefined,
      undefined,
      0,
      true
    );
  }

  // Eastern chamber portal: Sacrarium Opis Consivae with molded peperino frame & bronze patera relief
  const opsU = hallL * 0.28;
  k.box(
    opsU,
    northFaceV + 0.06,
    courtY + 0.08,
    1.25,
    0.18,
    wallH * 0.6,
    TG_ROMAN_PALETTE.agedBronze,
    undefined,
    undefined,
    0,
    true
  );
  k.box(
    opsU,
    northFaceV + 0.1,
    courtY + wallH * 0.68,
    1.75,
    0.28,
    0.24,
    marble,
    TG_SURF.grandAshlar,
    undefined,
    0,
    true
  );

  // Sagging 6-swatch kiln terracotta gable roof with Etrusco-Italic terracotta antefixes & apex acroteria
  k.saggingGableRoof(0, hallV, courtY + wallH, hallL, hallD, roofH, {
    gableWallColor: marble,
    sagAmount: roofH * 0.1,
    eaveOverhang: 0.38,
    segments: 3,
    antefixes: true,
  });
  for (const su of [-1, 1]) {
    k.cyl(
      su * (hallL * 0.5 + 0.22),
      hallV,
      courtY + wallH + roofH - 0.06,
      0.24,
      0.68,
      TG_ROMAN_PALETTE.giltBronze,
      6,
      0.06,
      undefined,
      undefined,
      true
    );
  }

  // 3. Northern Trapezoidal Open Sacred Forecourt (Atrium Regiae) along the Sacra Via (+v)
  const northTurn = -0.068; // Authentic Sacra Via trapezoidal alignment (Lanciani FUR pl. 29)
  const peribolosH = wallH * 0.66;
  const northWallV = footW * 0.39;
  const northWallL = footL * 0.86;

  // Angled Anio tufa precinct wall split cleanly around the open arched Sacra Via marble gate
  const gateOffsetAlong = 0.8; // local offset of gate center from wall midpoint (0.4, northWallV)
  const gateSpan = 3.6;
  const ctN = Math.cos(northTurn);
  const stN = Math.sin(northTurn);
  const leftSegL = Math.max(1.5, northWallL * 0.5 + gateOffsetAlong - gateSpan * 0.5);
  const rightSegL = Math.max(1.5, northWallL * 0.5 - gateOffsetAlong - gateSpan * 0.5);
  const leftLocalX = -northWallL * 0.5 + leftSegL * 0.5;
  const rightLocalX = northWallL * 0.5 - rightSegL * 0.5;

  for (const [locX, segL] of [
    [leftLocalX, leftSegL],
    [rightLocalX, rightSegL],
  ] as const) {
    const wu = 0.4 + locX * ctN;
    const wv = northWallV + locX * stN;
    k.box(wu, wv, courtY, segL, 0.72, peribolosH, tufa, TG_SURF.travertineAshlar, undefined, northTurn);
    k.box(
      wu,
      wv,
      courtY + peribolosH,
      segL + 0.16,
      0.92,
      0.22,
      peperino,
      TG_SURF.travertineAshlar,
      undefined,
      northTurn
    );
  }
  const gateU = 0.4 + gateOffsetAlong * ctN;
  const gateV = northWallV + gateOffsetAlong * stN;
  k.arcade(
    gateU,
    gateV,
    courtY,
    gateSpan,
    0.92,
    peribolosH + 0.35,
    1,
    2.1,
    peribolosH * 0.62,
    marble,
    northTurn,
    TG_SURF.grandAshlar
  );
  // Sacra Via entrance threshold steps (+v)
  for (let s = 0; s < 3; s++) {
    k.box(
      gateU,
      gateV + 0.65 + s * 0.36,
      y,
      3.4,
      0.42,
      podH * (1 - s * 0.28),
      peperino,
      TG_SURF.travertineAshlar,
      TG_SURF.cobbleCourt,
      northTurn
    );
  }

  // East tufa precinct curtain wall & interior painted Tuscan colonnaded portico walk
  const eastWallU = footL * 0.45;
  const courtSpanV = Math.max(3.5, northWallV - northFaceV);
  const courtMidV = (northWallV + northFaceV) * 0.5;
  k.box(
    eastWallU,
    courtMidV - 0.3,
    courtY,
    0.72,
    courtSpanV,
    peribolosH,
    tufa,
    TG_SURF.travertineAshlar
  );
  k.box(
    eastWallU,
    courtMidV - 0.3,
    courtY + peribolosH,
    0.92,
    courtSpanV + 0.2,
    0.22,
    peperino,
    TG_SURF.travertineAshlar
  );

  // Cozy Tuscan timber-and-tufa courtyard portico starting cleanly east of the Schola Kalatorum
  const portStartU = -northWallL * 0.18;
  const portEndU = eastWallU - 1.75;
  const portSpanL = Math.max(4.0, portEndU - portStartU);
  const portMidU = (portStartU + portEndU) * 0.5;
  const nPortCols = Math.max(3, Math.min(5, Math.round(portSpanL / 4.2)));
  k.colRow(
    portStartU + 0.6,
    northWallV - 1.75,
    portEndU - 0.2,
    northWallV - 2.15,
    nPortCols,
    courtY,
    peribolosH * 0.84,
    0.2,
    "tuscan",
    peperino,
    TG_ROMAN_PALETTE.pompeianRed
  );
  k.box(
    portMidU,
    northWallV - 1.2,
    courtY + peribolosH * 0.84,
    portSpanL,
    2.1,
    0.22,
    TG_ROMAN_PALETTE.agedOak,
    TG_SURF.timberGrain,
    undefined,
    northTurn
  );
  k.gable(
    portMidU,
    northWallV - 1.2,
    courtY + peribolosH * 0.84 + 0.2,
    portSpanL + 0.25,
    2.35,
    0.58,
    k.pickKilnTile(),
    TG_SURF.terracottaRoof,
    tufa,
    northTurn
  );

  // 4. Western Schola Kalatorum Pontificum (heralds' distyle marble-and-tufa annex porch)
  const scholaU = -footL * 0.36;
  const scholaV = courtMidV - 0.15;
  const scholaW = Math.max(3.2, footL * 0.18);
  const scholaD = Math.max(3.4, courtSpanV * 0.78);
  const scholaH = wallH * 0.72;
  k.quoinedWallBox(scholaU, scholaV, courtY, scholaW, scholaD, scholaH, {
    wallColor: mix(tufa, travertine, 0.4),
    quoinColor: marble,
    surf: TG_SURF.travertineAshlar,
    floors: 1,
    quoins: true,
  });
  k.colRow(
    scholaU + scholaW * 0.5 + 0.55,
    scholaV - scholaD * 0.28,
    scholaU + scholaW * 0.5 + 0.55,
    scholaV + scholaD * 0.28,
    2,
    courtY,
    scholaH * 0.86,
    0.21,
    "doric",
    marble
  );
  k.pedimentedRoof(scholaU + 0.25, scholaV, courtY + scholaH, scholaW + 0.9, scholaD * 0.92, 0.52, {
    marbleColor: marble,
    roofColor: k.pickKilnTile(),
    pitch: 0.19,
    acroteria: true,
    turn: 0,
  });

  // 5. Forecourt Ritual Monuments: Circular Archaic Altar, Sacred Cistern Puteal & Twin Bay-Laurels (Lauri Regiae)
  // Archaic circular peperino/tufa sacred altar & hearth in the open court
  const altarU = -footL * 0.08;
  const altarV = courtMidV - 0.55;
  k.cyl(altarU, altarV, courtY, 1.35, 0.24, peperino, 16, undefined, TG_SURF.travertineAshlar);
  k.cyl(altarU, altarV, courtY + 0.24, 0.92, 0.58, tufa, 14, 0.84, TG_SURF.rusticAshlar);
  k.cyl(altarU, altarV, courtY + 0.82, 0.52, 0.22, TG_ROMAN_PALETTE.agedBronze, 10, 0.64);
  k.dome(altarU, altarV, courtY + 1.02, 0.34, 0.24, "#eb8b34", 8, undefined, true);

  // Excavated sacred underground silo / wellhead curb (puteal) with wrought bronze arch
  const putU = footL * 0.2;
  const putV = courtMidV - 0.45;
  k.ring(putU, putV, courtY, 0.95, 0.95, 0.28, 0.72, marble, {
    seg: 16,
    surf: TG_SURF.grandAshlar,
  });
  k.cyl(putU, putV, courtY + 0.06, 0.68, 0.38, TG_ROMAN_PALETTE.ceruleanWater, 12);
  for (const sv of [-1, 1]) {
    k.box(putU, putV + sv * 0.8, courtY + 0.72, 0.1, 0.1, 1.15, TG_ROMAN_PALETTE.agedBronze, undefined, undefined, 0, true);
  }
  k.box(putU, putV, courtY + 1.82, 0.12, 1.72, 0.12, TG_ROMAN_PALETTE.agedBronze, undefined, undefined, 0, true);

  // Twin sacred bay-laurel trees (Lauri Regiae, Pliny NH 15.127) flanking the Pontifex Maximus's doors
  for (const su of [-1, 1]) {
    const lu = su * 2.55;
    const lv = northFaceV + 1.15;
    k.ring(lu, lv, courtY, 0.62, 0.62, 0.18, 0.28, peperino, {
      seg: 10,
      surf: TG_SURF.travertineAshlar,
      detail: true,
    });
    k.cyl(lu, lv, courtY + 0.1, 0.11, 1.45, TG_ROMAN_PALETTE.darkTimber, 6, 0.08, TG_SURF.timberGrain, undefined, true);
    k.dome(lu, lv, courtY + 1.35, 0.88, 1.15, "#426436", 9, TG_SURF.shrubFoliage, true);
    k.dome(lu + su * 0.22, lv + 0.12, courtY + 1.85, 0.66, 0.92, "#517840", 8, TG_SURF.shrubFoliage, true);
  }

  // 6. Tiny Glade storytelling: ancient bryophyte moss cushions on 620 BCE tufa blocks & climbing Hedera ivy
  k.mossCushions(-hallL * 0.35, southFaceV - 0.18, y + podH * 0.58, 2.2, 0.5, 5, 0.36);
  k.mossCushions(putU, putV, courtY + 0.04, 1.9, 1.9, 4, 0.3);
  k.mossCushions(eastWallU + 0.15, courtMidV, y + podH * 0.58, 0.5, 2.4, 4, 0.34);

  k.climbingIvy(-northWallL * 0.22, northWallV + 0.42, courtY + 0.1, peribolosH * 0.85, Math.PI * 0.5);
  k.climbingIvy(eastWallU + 0.38, courtMidV - 0.6, courtY + 0.1, peribolosH * 0.82, 0);
  k.climbingIvy(hallL * 0.32, southFaceV - 0.05, courtY + 0.15, wallH * 0.78, -Math.PI * 0.5);

  return k.out;
}

// -------------------------------------------------------------------------------------------------
// EXPORTED MONUMENT SHARD M08
// -------------------------------------------------------------------------------------------------

export const MONUMENT_SHARD_M08: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a-temple-vesta",
      title: "Temple of Vesta",
      latinName: "Aedes Vestae",
      category: "monument",
      culture: "roman",
      eraSpan: [-575, 1550],
      landmarkIds: ["a-temple-vesta"],
      dimensionsM: [15, 15, 13],
      materials: [
        "Luna (Carrara) marble",
        "Anio tufa podium core",
        "travertine foundation",
        "Syracusan gilt & patinated bronze",
        "red porphyry hearth",
      ],
      tinyGladeDetails: [
        "Circular Severan Luna-marble podium with 20 radial column-pedestal buttress dies",
        "Peripteral ring of 20 fluted Corinthian columns linked by patinated bronze cancelli grilles",
        "Open eastern bronze-door cella revealing the glowing Focus Publicus eternal flame",
        "Syracusan bronze stepped dome crowned by a louvered bronze smoke-vent foramen",
        "East parotid stairs with bronze incense tripods, Juturna purification labrum, moss cushions & ivy",
      ],
      historicalSources: [
        "Ovid, Fasti 6.257-282 (round form & Syracusan bronze dome)",
        "Pliny the Elder, Naturalis Historia 34.13 (aere Syracusano roof)",
        "Platner-Ashby (1929), s.v. 'Vesta, Aedes', pp. 557-559",
        "R.T. Scott, LTUR V (1999), s.v. 'Vesta, Aedes', pp. 125-128",
        "Claridge Rome (2010), pp. 105-107; Lanciani FUR pl. 29",
      ],
      districtTag: "Forum Romanum",
      audit: {
        passed: true,
        auditedBy: "critic-c02",
        vertexCount: 14773,
        triangleCount: 7083,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Verified 20-column Corinthian tholos geometry, open east cancelli bay aligned to ceremonial stairs, Focus Publicus hearth, Syracusan bronze stepped dome with foramen lantern, strict TS, grounding, and bounds.",
      },
    },
    build: buildTempleOfVesta,
  },
  {
    meta: {
      id: "monument:rome:a-atrium-vestae",
      title: "Atrium Vestae (House of the Vestal Virgins)",
      latinName: "Atrium Vestae",
      category: "monument",
      culture: "roman",
      eraSpan: [-500, 2100],
      landmarkIds: ["a-atrium-vestae"],
      dimensionsM: [104, 54, 12],
      materials: [
        "opus testaceum Roman brick",
        "travertine ashlar & quoins",
        "Cipollino & Breccia Corallina marble columns",
        "Luna marble statuary & pool copings",
        "silex basalt millstones & kiln terracotta tiles",
      ],
      tinyGladeDetails: [
        "Elongated peristyle garden with triple marble reflecting pools & Constantinian brick octagon parterre",
        "Two-storey Cipollino Corinthian and Breccia Ionic porticoes framing 12 statues of senior Vestal Virgins",
        "Three-storey Palatine-side & two-storey Sacra Via opus testaceum ranges with sagging 6-swatch kiln roofs & maeniana",
        "Vaulted east Tablinum state hall flanked by six vaulted Vestal sanctum chambers",
        "Open southeast pistrinum baker's court with domed brick furnus bread oven, chimney & basalt rotary grain mills",
        "Northwest prostyle marble Aedicula Vestae shrine, damp pool-coping moss cushions & climbing Hedera ivy",
      ],
      historicalSources: [
        "Platner-Ashby (1929), s.v. 'Atrium Vestae', pp. 58-60",
        "R.T. Scott, LTUR I (1993), s.v. 'Atrium Vestae', pp. 138-142",
        "Rodolfo Lanciani, L'Atrio di Vesta (1883) & Lanciani FUR pl. 29 (incl. 10th-c. Anglo-Saxon coin hoard)",
        "Claridge Rome (2010), pp. 107-111",
      ],
      districtTag: "Forum Romanum",
      audit: {
        passed: true,
        auditedBy: "critic-c02",
        vertexCount: 37334,
        triangleCount: 17882,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Rescued Hadrianic Aedicula Vestae from west-wing burial to its true exterior Forum threshold inside [-L/2..+L/2] and parted the east peristyle walk/roof cleanly around the tetrastyle Tablinum frontispiece.",
      },
    },
    build: buildAtriumVestae,
  },
  {
    meta: {
      id: "monument:rome:a-regia",
      title: "Regia",
      latinName: "Regia",
      category: "monument",
      culture: "roman",
      eraSpan: [-620, 2100],
      landmarkIds: ["a-regia"],
      dimensionsM: [30, 24, 8],
      materials: [
        "Anio & Grotta Oscura tufa ashlar",
        "peperino quoins & coping",
        "Luna marble (36 BCE Domitius Calvinus Fasti walls)",
        "gilt & aged bronze ancilia shields",
        "6-swatch kiln terracotta tiles & oak rafters",
      ],
      tinyGladeDetails: [
        "Archaic 620 BCE rusticated tufa podium supporting tripartite Sacraria of Mars, Vestibulum & Ops Consiva",
        "36 BCE Luna-marble Doric pilasters framing inscribed Fasti Consulares & western Fasti Triumphales arch",
        "Gilt-bronze figure-8 ancilia shields & crossed spears of Mars flanking the Sacrarium Martis portal",
        "Sagging 6-swatch kiln terracotta gable roof with Etrusco-Italic terracotta antefixes & bronze acroteria",
        "Trapezoidal Sacra Via tufa peribolos court with painted Tuscan portico, Schola Kalatorum porch, circular altar, cistern puteal & twin bay-laurels",
      ],
      historicalSources: [
        "Platner-Ashby (1929), s.v. 'Regia', pp. 440-443",
        "R.T. Scott, LTUR IV (1999), s.v. 'Regia', pp. 189-192",
        "Frank E. Brown, 'New Soundings in the Regia', Les origines de la République romaine (1967)",
        "Vitruvius, De Architectura (Tuscan & Forum sacral proportions); Pliny NH 15.127 (lauri Regiae)",
        "Claridge Rome (2010), pp. 103-105; Lanciani FUR pl. 29",
      ],
      districtTag: "Forum Romanum",
      audit: {
        passed: true,
        auditedBy: "critic-c02",
        vertexCount: 9973,
        triangleCount: 4785,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Split angled Sacra Via tufa precinct wall cleanly around the open arched marble gate and shifted the Tuscan courtyard portico east of the Schola Kalatorum to eliminate roof clipping.",
      },
    },
    build: buildRegia,
  },
];
