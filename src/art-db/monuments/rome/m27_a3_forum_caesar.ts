// Rome Monument Shard m27 — Imperial Fora I: Forum of Caesar, Temple of Venus Genetrix & Forum of Augustus
// Bespoke Tiny Glade procedural 3D blueprints grounded in Roberto Meneghini's Imperial Fora excavations (2009),
// Rodolfo Lanciani's Forma Urbis Romae (sheet 22), Platner-Ashby (1929), LTUR II, Vitruvius (3.3.2), and Claridge (2010).

import {
  makeFacadeSurf,
  TG_ROMAN_PALETTE,
  TG_SURF,
  TgCityKit,
} from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { FACADE, mix, shade, type Solid } from "@/worlds/cities/engine/solids";

// -------------------------------------------------------------------------------------------------
// 1. Forum of Caesar (Forum Iulium) — `a3-forum-caesar`
// Dedicated 26 September 46 BC; completed by Augustus; restored with the Basilica Argentaria under Trajan (AD 113).
// Local frame (`rotation_deg: 131`): `-u` = NW head (framing the Temple of Venus Genetrix & Basilica Argentaria),
// `+u` = SE Argiletum / Curia Julia entrance, `+v` = SW Clivus Argentarius tabernae flank, `-v` = NE flank.
// Leaves the central NW temenos (`u` in `[-0.47L, -0.22L]`, `|v| < 0.25W`) open as a marble forecourt so
// `a3-venus-genetrix` rises cleanly without mesh collision in `/rome`.
// -------------------------------------------------------------------------------------------------
function buildForumCaesar(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(48, ctx.p.L);
  const W = Math.max(28, ctx.p.W);
  const H = ctx.p.H > 4 ? ctx.p.H : 16.5;
  const y = ctx.p.y;

  const travertine = mix(ctx.stone, TG_ROMAN_PALETTE.travertine, 0.65);
  const marble = mix(ctx.marble, TG_ROMAN_PALETTE.carraraMarble, 0.7);
  const peperino = TG_ROMAN_PALETTE.peperino;
  const cipollino = TG_ROMAN_PALETTE.cipollino;
  const giallo = TG_ROMAN_PALETTE.gialloAntico;

  // --- 1. Sunken Travertine Esplanade & Patterned Piazza Slabs ---
  const paveH = 0.36;
  k.box(
    0,
    0,
    y,
    L - 1.2,
    W - 1.2,
    paveH,
    travertine,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );

  // Open central piazza dimensions (wider than Venus Genetrix's 30.2 m width so lateral porticoes clear its flanks)
  const courtHalfV = W * 0.265;
  const piazzaU0 = -L * 0.2;
  const piazzaU1 = L * 0.41;
  const piazzaLen = Math.max(8, piazzaU1 - piazzaU0);
  const piazzaMidU = (piazzaU0 + piazzaU1) * 0.5;

  // Subtle inlaid Luna marble & travertine piazza carpet with drainage channel border
  k.box(
    piazzaMidU,
    0,
    y + paveH,
    piazzaLen,
    courtHalfV * 1.86,
    0.08,
    shade(marble, 0.98),
    TG_SURF.travertineAshlar,
    TG_SURF.opusSectileSquare
  );

  // Clean marble temenos apron under the NW Temple of Venus Genetrix (`u` in `[-0.47L, -0.21L]`)
  const temenosU0 = -L * 0.475;
  const temenosU1 = -L * 0.205;
  k.box(
    (temenosU0 + temenosU1) * 0.5,
    0,
    y + paveH,
    Math.max(6, temenosU1 - temenosU0),
    courtHalfV * 1.92,
    0.09,
    marble,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );

  // --- 2. Three-Step Stylobate & Lateral Porticus Duplex (SW `+v` and NE `-v`) ---
  const porticoD = W * 0.122;
  const porticoU0 = -L * 0.445;
  const porticoU1 = L * 0.425;
  const porticoLen = Math.max(16, porticoU1 - porticoU0);
  const porticoMidU = (porticoU0 + porticoU1) * 0.5;

  const stepTotalH = 0.68;
  const styloY = y + paveH + stepTotalH;
  const colH = Math.max(5.6, H * 0.44);
  const entH = Math.max(1.05, H * 0.085);
  const atticH = Math.max(2.2, H * 0.16);
  const nCols = Math.max(10, Math.round(porticoLen / 3.8));
  const colR = Math.max(0.32, Math.min(0.46, colH * 0.055));

  for (const sv of [-1, 1]) {
    const innerEdgeV = sv * courtHalfV;
    const porticoCenterV = sv * (courtHalfV + porticoD * 0.5);
    const backWallV = sv * (courtHalfV + porticoD);

    // Three travertine crepidoma steps rising from the open piazza into the double portico
    for (let st = 0; st < 3; st++) {
      const stFrac = (st + 1) / 3;
      const run = porticoD + (2 - st) * 0.42;
      const vc = sv * (courtHalfV + porticoD - run * 0.5);
      k.box(
        porticoMidU,
        vc,
        y + paveH,
        porticoLen + 0.6,
        run,
        stepTotalH * stFrac,
        shade(travertine, 0.96 + st * 0.025),
        TG_SURF.travertineAshlar,
        TG_SURF.marblePaving
      );
    }

    // Outer piazza-facing Corinthian colonnade (cipollino & Luna marble shafts)
    const frontColV = innerEdgeV + sv * 0.65;
    k.colRow(
      porticoU0 + 1.2,
      frontColV,
      porticoU1 - 1.2,
      frontColV,
      nCols,
      styloY,
      colH,
      colR,
      "corinthian",
      cipollino
    );

    // Median spinal Ionic/Corinthian colonnade dividing the Porticus Duplex into two aisles
    const spineColV = sv * (courtHalfV + porticoD * 0.54);
    const nSpine = Math.max(8, Math.round(nCols * 0.65));
    k.colRow(
      porticoU0 + 2.0,
      spineColV,
      porticoU1 - 2.0,
      spineColV,
      nSpine,
      styloY,
      colH + entH * 0.6,
      colR * 0.92,
      "ionic",
      marble,
      TG_ROMAN_PALETTE.pompeianRed
    );

    // Rear wall of the portico with Pompeian red painted dado & travertine pilaster rhythm
    k.quoinedWallBox(
      porticoMidU,
      backWallV,
      styloY,
      porticoLen,
      0.85,
      colH + entH,
      {
        wallColor: shade(travertine, 0.96),
        quoinColor: travertine,
        dadoColor: TG_ROMAN_PALETTE.pompeianRed,
        surf: makeFacadeSurf(FACADE.temple, colH, styloY, 3.8, true),
        floors: 1,
        quoins: true,
      }
    );

    // Classical three-fascia travertine & marble entablature along the colonnade front
    k.box(
      porticoMidU,
      porticoCenterV,
      styloY + colH,
      porticoLen + 0.5,
      porticoD + 0.5,
      entH * 0.52,
      marble,
      TG_SURF.grandAshlar
    );
    k.box(
      porticoMidU,
      porticoCenterV,
      styloY + colH + entH * 0.52,
      porticoLen + 0.9,
      porticoD + 0.9,
      entH * 0.48,
      shade(marble, 1.03),
      TG_SURF.travertineAshlar
    );

    // Trajanic upper clerestory / attic gallery over the inner aisle
    const atticV = sv * (courtHalfV + porticoD * 0.58);
    const atticD = porticoD * 0.72;
    k.box(
      porticoMidU,
      atticV,
      styloY + colH + entH,
      porticoLen - 0.8,
      atticD,
      atticH,
      shade(travertine, 0.99),
      makeFacadeSurf(FACADE.office, atticH, styloY + colH + entH, 3.8, false)
    );
    k.box(
      porticoMidU,
      atticV,
      styloY + colH + entH + atticH - 0.24,
      porticoLen + 0.2,
      atticD + 0.55,
      0.28,
      shade(marble, 1.03),
      TG_SURF.travertineAshlar
    );

    // Sagging 6-swatch kiln terracotta roof over the Porticus Duplex
    k.saggingGableRoof(
      porticoMidU,
      atticV,
      styloY + colH + entH + atticH,
      porticoLen - 0.6,
      atticD,
      Math.max(1.35, atticD * 0.24),
      {
        roofColor: TG_ROMAN_PALETTE.kilnTiles[1],
        gableWallColor: travertine,
        segments: 5,
        eaveOverhang: 0.36,
        antefixes: true,
      }
    );
  }

  // --- 3. Caesarian Stone Tabernae Row (SW Clivus Argentarius flank, `+v`) ---
  const outerRimD = Math.max(3.6, W * 0.5 - (courtHalfV + porticoD) - 1.1);
  const outerCenterV = courtHalfV + porticoD + outerRimD * 0.5 + 0.2;
  // Grounded travertine plinth bridging esplanade paving up to styloY beneath SW tabernae & Basilica Argentaria
  k.box(porticoMidU, outerCenterV, y + paveH, porticoLen + 1.2, outerRimD + 0.6, stepTotalH, shade(travertine, 0.94), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  const tabU0 = -L * 0.19;
  const tabU1 = L * 0.42;
  const tabTotalLen = Math.max(14, tabU1 - tabU0);
  const nTabBlocks = 4;
  const blockSpan = tabTotalLen / Math.max(1, nTabBlocks);

  for (let b = 0; b < nTabBlocks; b++) {
    const bu = tabU0 + (b + 0.5) * blockSpan;
    const bw = blockSpan - 0.45;
    const bh = H * (0.76 + (b % 2) * 0.07);
    const groundArcH = bh * 0.48;
    const upperH = bh - groundArcH;
    const nArches = Math.max(2, Math.round(bw / 4.6));
    const bayW = bw / Math.max(1, nArches);

    // Ground-storey opus quadratum peperino & travertine vaulted shop fronts
    k.arcade(
      bu,
      outerCenterV,
      styloY,
      bw,
      outerRimD,
      groundArcH,
      nArches,
      Math.min(bayW * 0.7, (groundArcH - 0.8) * 1.4),
      groundArcH * 0.58,
      mix(peperino, travertine, 0.45),
      0,
      TG_SURF.rusticAshlar
    );

    // Upper-storey offices in warm limewash & travertine quoins with stringcourse
    k.quoinedWallBox(
      bu,
      outerCenterV,
      styloY + groundArcH,
      bw,
      outerRimD - 0.15,
      upperH,
      {
        wallColor:
          b % 2 === 0
            ? TG_ROMAN_PALETTE.limewashOchre
            : TG_ROMAN_PALETTE.limewashCream,
        quoinColor: travertine,
        floors: 2,
        quoins: true,
      }
    );

    // Cantilevered oak maenianum balcony overlooking the Clivus Argentarius (`+v` outer face)
    const balcV = outerCenterV + outerRimD * 0.5 + 0.42;
    if (balcV + 0.65 < W * 0.5) {
      k.maenianum(
        bu,
        balcV,
        styloY + groundArcH + upperH * 0.48,
        Math.min(5.4, bw * 0.48),
        0.95,
        0
      );
    }

    // Individual sagging 6-swatch kiln terracotta roof per taberna block
    k.saggingGableRoof(
      bu,
      outerCenterV,
      styloY + bh,
      bw - 0.2,
      outerRimD - 0.2,
      Math.max(1.3, outerRimD * 0.28),
      {
        roofColor: TG_ROMAN_PALETTE.kilnTiles[(b + 2) % 6],
        gableWallColor: travertine,
        segments: 2,
        eaveOverhang: 0.3,
        antefixes: b % 2 === 0,
      }
    );
  }

  // --- 4. Basilica Argentaria (Trajanic AD 113 Hall at NW-SW Corner, `+v`, `-u`) ---
  const basU0 = -L * 0.465;
  const basU1 = -L * 0.205;
  const basLen = Math.max(10, basU1 - basU0);
  const basMidU = (basU0 + basU1) * 0.5;
  const basH = H * 0.84;
  const basArcBays = Math.max(4, Math.round(basLen / 4.8));
  const basBayW = basLen / Math.max(1, basArcBays);

  // Lower brick-and-travertine pier arcade (`opus testaceum` & travertine ashlar)
  k.arcade(
    basMidU,
    outerCenterV,
    styloY,
    basLen,
    outerRimD + 0.3,
    basH * 0.56,
    basArcBays,
    Math.min(basBayW * 0.68, (basH * 0.56 - 0.9) * 1.4),
    basH * 0.34,
    TG_ROMAN_PALETTE.opusBrick,
    0,
    TG_SURF.opusTestaceum
  );
  // Travertine impost cornice & upper clerestory drum
  k.box(
    basMidU,
    outerCenterV,
    styloY + basH * 0.56,
    basLen + 0.4,
    outerRimD + 0.6,
    0.35,
    travertine,
    TG_SURF.travertineAshlar
  );
  k.quoinedWallBox(
    basMidU,
    outerCenterV,
    styloY + basH * 0.56 + 0.35,
    basLen - 0.2,
    outerRimD,
    basH * 0.32,
    {
      wallColor: TG_ROMAN_PALETTE.opusBrick,
      quoinColor: travertine,
      surf: TG_SURF.opusTestaceum,
      floors: 1,
      quoins: true,
    }
  );
  // Concrete barrel vault roof of the Basilica Argentaria
  k.vault(
    basMidU,
    outerCenterV,
    styloY + basH * 0.88 + 0.35,
    basLen,
    outerRimD + 0.2,
    Math.max(1.4, outerRimD * 0.28),
    TG_ROMAN_PALETTE.kilnTiles[3],
    0,
    TG_SURF.terracottaRoof,
    12
  );

  // --- 5. NE Outer Peperino & Travertine Enclosure Wall (`-v`, toward Forum of Augustus) ---
  const neWallV = -(courtHalfV + porticoD + outerRimD * 0.38);
  const neWallH = H * 0.72;
  const nPassages = 5;
  const neBayW = porticoLen / Math.max(1, nPassages);
  // Continuous peperino & travertine foundation plinth beneath the NE enclosure arcade
  k.box(porticoMidU, neWallV, y + paveH, porticoLen + 0.6, Math.min(2.6, outerRimD * 0.68), stepTotalH, shade(travertine, 0.94), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  k.arcade(
    porticoMidU,
    neWallV,
    styloY,
    porticoLen,
    Math.min(2.2, outerRimD * 0.6),
    neWallH,
    nPassages,
    Math.min(3.6, neBayW * 0.28),
    neWallH * 0.42,
    peperino,
    0,
    TG_SURF.rusticAshlar
  );
  // Travertine binder belt & crowning cornice on the NE enclosure wall
  k.box(
    porticoMidU,
    neWallV,
    styloY + neWallH * 0.52,
    porticoLen + 0.3,
    Math.min(2.5, outerRimD * 0.68),
    0.32,
    travertine,
    TG_SURF.travertineAshlar
  );
  k.box(
    porticoMidU,
    neWallV,
    styloY + neWallH,
    porticoLen + 0.5,
    Math.min(2.7, outerRimD * 0.74),
    0.42,
    travertine,
    TG_SURF.travertineAshlar
  );

  // --- 6. SE Argiletum Entrance Colonnade & Propylon (`+u`) ---
  const seU = L * 0.452;
  const seSpanV = courtHalfV * 2;
  const propylonW = Math.min(18, seSpanV * 0.42);
  const wingSpanV = Math.max(4, (seSpanV - propylonW) * 0.5);

  for (const sv of [-1, 1]) {
    const wv = sv * (propylonW * 0.5 + wingSpanV * 0.5);
    k.box(
      seU,
      wv,
      y + paveH,
      5.6,
      wingSpanV,
      stepTotalH,
      travertine,
      TG_SURF.travertineAshlar,
      TG_SURF.marblePaving
    );
    const nWingCols = Math.max(3, Math.round(wingSpanV / 3.5));
    k.colRow(
      seU - 2.1,
      wv - wingSpanV * 0.42,
      seU - 2.1,
      wv + wingSpanV * 0.42,
      nWingCols,
      styloY,
      colH,
      colR * 0.95,
      "corinthian",
      marble
    );
    k.arcade(
      seU + 2.0,
      wv,
      styloY,
      wingSpanV,
      1.2,
      colH + entH,
      Math.max(2, Math.round(wingSpanV / 4.4)),
      2.4,
      colH * 0.56,
      travertine,
      Math.PI / 2,
      TG_SURF.travertineAshlar
    );
    k.saggingGableRoof(
      seU,
      wv,
      styloY + colH + entH,
      wingSpanV - 0.2,
      5.4,
      1.25,
      {
        roofColor: TG_ROMAN_PALETTE.kilnTiles[0],
        gableWallColor: travertine,
        turn: Math.PI / 2,
        segments: 2,
        eaveOverhang: 0.32,
      }
    );
  }

  // Central SE Triple-Passage Propylon toward the Argiletum & Curia Julia
  const propH = colH * 1.18;
  k.box(
    seU,
    0,
    y + paveH,
    6.4,
    propylonW + 0.8,
    stepTotalH,
    marble,
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );
  k.arcade(
    seU + 0.6,
    0,
    styloY,
    propylonW,
    2.6,
    propH,
    3,
    Math.min(3.8, (propylonW / 3) * 0.68),
    propH * 0.56,
    marble,
    Math.PI / 2,
    TG_SURF.grandAshlar
  );
  k.colRow(
    seU - 1.4,
    -propylonW * 0.44,
    seU - 1.4,
    propylonW * 0.44,
    4,
    styloY,
    propH - 0.3,
    colR * 1.08,
    "corinthian",
    giallo
  );
  const propRoofD = Math.min(5.6, L * 0.08);
  k.pedimentedRoof(
    seU - 0.2,
    0,
    styloY + propH,
    propRoofD,
    propylonW + 0.4,
    entH * 1.15,
    {
      marbleColor: marble,
      friezeColor: mix(marble, giallo, 0.35),
      roofColor: TG_ROMAN_PALETTE.kilnTiles[2],
      pitch: 0.14,
      acroteria: true,
      apexQuadriga: false,
      turn: 0,
    }
  );

  // --- 7. NW Saddle Flanking Retaining Walls & Sacred Cypresses (around Venus Genetrix's rear) ---
  const nwWallU = -L * 0.478;
  for (const sv of [-1, 1]) {
    const flankW = Math.max(3.5, W * 0.5 - courtHalfV - 1.4);
    const flankV = sv * (courtHalfV + flankW * 0.5);
    k.box(
      nwWallU,
      flankV,
      y + paveH,
      2.2,
      flankW,
      H * 0.54,
      peperino,
      TG_SURF.rusticAshlar
    );
    k.box(
      nwWallU,
      flankV,
      y + paveH + H * 0.54,
      2.6,
      flankW + 0.3,
      0.38,
      travertine,
      TG_SURF.travertineAshlar
    );
    // Sacred cypresses framing the NW sanctuary corners
    k.cypress(
      -L * 0.455,
      sv * (courtHalfV - 1.5),
      y + paveH + 0.09,
      Math.min(11.5, H * 0.68)
    );
  }

  // --- 8. Equus Caesaris (Gilded Bronze Equestrian Statue of Julius Caesar) & Piazza Props ---
  const eqU = L * 0.085;
  const pedBaseY = y + paveH + 0.08;
  // Multi-stepped Luna marble & porphyry-inlaid monument pedestal (Suet. Iul. 61; Pliny NH 8.155)
  k.box(
    eqU,
    0,
    pedBaseY,
    6.4,
    4.6,
    0.52,
    travertine,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );
  k.box(
    eqU,
    0,
    pedBaseY + 0.52,
    5.2,
    3.5,
    0.46,
    marble,
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );
  k.box(
    eqU,
    0,
    pedBaseY + 0.98,
    4.3,
    2.7,
    2.15,
    marble,
    TG_SURF.grandAshlar
  );
  // Porphyry dedicatory inscription plaques on both flanks of the pedestal
  for (const sv of [-1, 1]) {
    k.box(
      eqU,
      sv * 1.38,
      pedBaseY + 1.35,
      2.9,
      0.1,
      1.25,
      TG_ROMAN_PALETTE.porphyry,
      undefined,
      undefined,
      0,
      true
    );
  }
  k.box(
    eqU,
    0,
    pedBaseY + 3.13,
    4.7,
    3.1,
    0.34,
    shade(marble, 1.04),
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );
  // Gilded bronze equestrian Caesar facing NW/SE axis (`mounted = true, pedestal = false`)
  k.statue(
    eqU,
    0,
    pedBaseY + 3.47,
    4.8,
    TG_ROMAN_PALETTE.giltBronze,
    true,
    false
  );

  // Honorific senatorial & triumphator statues along the inner stylobate curb
  const statuePositionsU = [-L * 0.12, L * 0.02, L * 0.18, L * 0.32];
  for (let idx = 0; idx < statuePositionsU.length; idx++) {
    const su = statuePositionsU[idx];
    for (const sv of [-1, 1]) {
      k.statue(
        su,
        sv * (courtHalfV - 1.45),
        y + paveH + 0.08,
        3.2,
        (idx + (sv > 0 ? 1 : 0)) % 2 === 0
          ? TG_ROMAN_PALETTE.agedBronze
          : marble,
        false,
        true
      );
    }
  }

  // Twin marble labrum water basins near the SE piazza corners with damp bryophyte moss
  for (const sv of [-1, 1]) {
    const fu = L * 0.255;
    const fv = sv * (courtHalfV - 3.2);
    k.cyl(
      fu,
      fv,
      pedBaseY,
      2.1,
      0.62,
      travertine,
      16,
      2.25,
      TG_SURF.travertineAshlar
    );
    k.cyl(
      fu,
      fv,
      pedBaseY + 0.48,
      1.78,
      0.18,
      TG_ROMAN_PALETTE.ceruleanWater,
      16
    );
    k.cyl(fu, fv, pedBaseY + 0.55, 0.36, 0.92, marble, 10, 0.24);
    k.cyl(fu, fv, pedBaseY + 1.42, 0.85, 0.22, giallo, 12, 0.45);
    k.mossCushions(fu, fv, pedBaseY + 0.62, 2.8, 2.8, 4, 0.34);
  }

  // Cozy Tiny Glade weathering: moss cushions along shaded gutters & Hedera ivy on peperino walls
  k.mossCushions(-L * 0.06, -courtHalfV + 0.6, y + paveH + 0.1, 6.0, 1.0, 5, 0.36);
  k.mossCushions(L * 0.22, courtHalfV - 0.6, y + paveH + 0.1, 6.0, 1.0, 5, 0.36);
  k.climbingIvy(-L * 0.3, neWallV + 1.1, styloY + 0.2, neWallH * 0.72, Math.PI / 2);
  k.climbingIvy(L * 0.14, neWallV + 1.1, styloY + 0.2, neWallH * 0.65, Math.PI / 2);
  k.climbingIvy(nwWallU + 1.15, -(courtHalfV + 4.0), y + paveH + 0.2, H * 0.44, 0);

  return k.out;
}

// -------------------------------------------------------------------------------------------------
// 2. Temple of Venus Genetrix (Aedes Veneris Genetricis) — `a3-venus-genetrix`
// Vowed by Julius Caesar at Pharsalus (48 BC), dedicated 26 September 46 BC; rebuilt under Domitian & Trajan
// (rededicated 12 May AD 113, Fasti Ostienses). Vitruvius' canonical pycnostyle (1.5D) Corinthian octastyle
// peripteros sine postico on a sheer Templum Rostratum podium with twin lateral stairs, the Fountain of the
// Appiades nymphs at the front foot, an apsidal cella for Arcesilaus' Venus, and Cleopatra's gilded statue.
// -------------------------------------------------------------------------------------------------
function buildVenusGenetrix(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(20, ctx.p.L);
  const W = Math.max(16, ctx.p.W);
  const H = Math.max(15, ctx.p.H || 24);
  const y = ctx.p.y;

  const marble = mix(ctx.marble, TG_ROMAN_PALETTE.carraraMarble, 0.78);
  const travertine = TG_ROMAN_PALETTE.travertine;
  const peperino = TG_ROMAN_PALETTE.peperino;
  const giallo = TG_ROMAN_PALETTE.gialloAntico;

  // Bounded footprint envelope inside `[-L/2, +L/2] x [-W/2, +W/2]` so eaves & cornices never overflow
  const bodyL = L - 2.2;
  const bodyW = W - 2.4;
  const podH = Math.max(3.4, H * 0.21);
  const entH = Math.max(2.2, H * 0.135);
  const roofPitch = 0.168;
  const roofH = bodyW * roofPitch;
  const colH = Math.max(6.2, H - podH - entH - roofH);

  // Reserve front zone (`+u`) for the sheer rostral speaker's platform & Appiades nymph fountain
  const rostraD = Math.min(bodyL * 0.19, 6.2);
  const mainPodL = bodyL - rostraD;
  const mainPodU = -rostraD * 0.5;
  const rostraU = bodyL * 0.5 - rostraD * 0.5;

  // --- 1. High Luna-Clad Templum Rostratum Podium & Twin Lateral Staircases ---
  // Rusticated travertine & peperino foundation socle
  k.box(
    0,
    0,
    y,
    bodyL + 0.8,
    bodyW + 0.8,
    podH * 0.17,
    travertine,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );

  // Main high podium die in Carrara marble grand ashlar
  k.box(
    mainPodU,
    0,
    y + podH * 0.17,
    mainPodL,
    bodyW,
    podH * 0.69,
    marble,
    TG_SURF.grandAshlar
  );
  // Molded podium crowning cornice & stylobate pavement
  const topY = y + podH;
  k.box(
    mainPodU,
    0,
    y + podH * 0.86,
    mainPodL + 0.55,
    bodyW + 0.55,
    podH * 0.14,
    shade(marble, 1.04),
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );

  // Rhythmic podium dado pilasters along both flanks
  const nPodPil = 7;
  for (const sv of [-1, 1]) {
    for (let i = 0; i < nPodPil; i++) {
      const pu =
        mainPodU -
        mainPodL * 0.42 +
        (mainPodL * 0.84 * i) / Math.max(1, nPodPil - 1);
      k.box(
        pu,
        sv * (bodyW * 0.5 + 0.08),
        y + podH * 0.18,
        0.55,
        0.22,
        podH * 0.68,
        shade(marble, 0.96),
        TG_SURF.grandAshlar,
        undefined,
        0,
        true
      );
    }
  }

  // Sheer front speaker's terrace (Tribunal / Rostra) at intermediate height (`0.56 * podH`)
  const tribH = podH * 0.56;
  const stairChannelW = Math.max(2.0, bodyW * 0.15);
  const tribCenterW = Math.max(4.0, bodyW - stairChannelW * 2);
  k.box(
    rostraU,
    0,
    y + podH * 0.17,
    rostraD,
    tribCenterW,
    tribH - podH * 0.17,
    marble,
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );
  // Tribunal stone balustrade & bronze rostral/parotid corner tripods
  const cheekW = stairChannelW * 0.52;
  for (const sv of [-1, 1]) {
    const cheekV = sv * (bodyW * 0.5 - cheekW * 0.5);
    k.box(
      rostraU + rostraD * 0.22,
      cheekV,
      y + podH * 0.17,
      rostraD * 0.56,
      cheekW,
      tribH - podH * 0.17 + 0.45,
      marble,
      TG_SURF.grandAshlar,
      TG_SURF.marblePaving
    );
    k.statue(
      rostraU + rostraD * 0.24,
      cheekV,
      y + tribH + 0.45,
      Math.min(2.3, podH * 0.46),
      TG_ROMAN_PALETTE.agedBronze,
      false,
      false
    );

    // Narrow lateral stair flights tucked into the podium cheeks ascending toward `-v`/`+v` inward landing
    const latSteps = 7;
    const latSpanU = rostraD * 0.72;
    const latW = stairChannelW * 0.92;
    const latV = sv * (tribCenterW * 0.5 + latW * 0.46);
    for (let s = 0; s < latSteps; s++) {
      const sh = podH * 0.17 + ((tribH - podH * 0.17) * (s + 1)) / latSteps;
      const run = latSpanU * (1 - s / latSteps);
      const su = rostraU + rostraD * 0.36 - latSpanU + run * 0.5;
      k.box(
        su,
        latV,
        y,
        run,
        latW,
        sh,
        shade(marble, 0.97),
        undefined,
        TG_SURF.marblePaving
      );
    }
  }

  // Upper central 6-step stylobate flight rising from the Tribunal terrace (`tribH`) to the Pronaos (`podH`)
  const upperStairD = rostraD * 0.54;
  const upperSteps = 6;
  for (let s = 0; s < upperSteps; s++) {
    const sh = tribH + ((podH - tribH) * (s + 1)) / upperSteps;
    const run = upperStairD * (1 - s / upperSteps);
    const su = mainPodU + mainPodL * 0.5 + upperStairD - run * 0.5;
    k.box(
      su,
      0,
      y,
      run,
      tribCenterW * 0.88,
      sh,
      shade(marble, 0.98),
      undefined,
      TG_SURF.marblePaving
    );
  }

  // --- 2. Fountain of the Appiades Nymphs at the Podium Foot (`+u`, Pliny NH 36.33; Ovid Ars Am. 1.82) ---
  const fountR = Math.min(2.15, tribCenterW * 0.18);
  const fountCenterU = Math.min(L * 0.5 - fountR * 1.1 - 0.15, bodyL * 0.5 - fountR * 0.55);
  const fountBaseH = podH * 0.17 + 0.68;
  k.cyl(
    fountCenterU,
    0,
    y,
    fountR,
    fountBaseH,
    marble,
    18,
    fountR * 1.05,
    TG_SURF.grandAshlar
  );
  k.cyl(
    fountCenterU,
    0,
    y + fountBaseH - 0.16,
    fountR * 0.84,
    0.2,
    TG_ROMAN_PALETTE.ceruleanWater,
    18
  );
  // Stephanus' sculpted group of the Appiades nymphs on a central cipollino drum
  k.cyl(
    fountCenterU - fountR * 0.06,
    0,
    y + fountBaseH - 0.12,
    fountR * 0.32,
    0.72,
    TG_ROMAN_PALETTE.cipollino,
    12,
    fountR * 0.26
  );
  for (const nv of [-0.42, 0, 0.42]) {
    k.statue(
      fountCenterU - fountR * 0.06,
      nv * fountR,
      y + fountBaseH + 0.6,
      1.35,
      nv === 0 ? marble : TG_ROMAN_PALETTE.agedBronze,
      false,
      false
    );
  }
  k.mossCushions(
    fountCenterU,
    0,
    y + fountBaseH + 0.02,
    fountR * 1.35,
    fountR * 1.85,
    5,
    0.3
  );

  // --- 3. Pycnostyle Octastyle Corinthian Peristyle (`sine postico`, 8 front x 9 flank columns) ---
  const nFront = 8;
  const colInsetV = 0.95;
  const frontColU = mainPodU + mainPodL * 0.5 - 0.95;
  const rearAntaU = mainPodU - mainPodL * 0.5 + 1.25;
  const intercolV = (bodyW - colInsetV * 2) / Math.max(1, nFront - 1);
  // Pycnostyle = 1.5 diameters -> diameter = intercolV / 2.5 -> radius = intercolV / 5.0
  const colR = Math.max(0.42, Math.min(0.68, intercolV * 0.21));

  // Front octastyle row (`+u`)
  k.colRow(
    frontColU,
    -bodyW * 0.5 + colInsetV,
    frontColU,
    bodyW * 0.5 - colInsetV,
    nFront,
    topY,
    colH,
    colR,
    "corinthian",
    marble
  );

  // 9 closely spaced flank columns along both `-v` and `+v` (peripteros sine postico)
  const nFlank = 9;
  for (const sv of [-1, 1]) {
    const fv = sv * (bodyW * 0.5 - colInsetV);
    k.colRow(
      rearAntaU + intercolV * 0.5,
      fv,
      frontColU - intercolV,
      fv,
      nFlank - 1,
      topY,
      colH,
      colR,
      "corinthian",
      marble
    );
  }

  // Deep 3-bay pronaos inner return columns framing the approach to the cella portal
  const pronaosD = Math.min(mainPodL * 0.34, intercolV * 2.85);
  for (const sv of [-1, 1]) {
    const innerV = sv * (bodyW * 0.27);
    k.col(
      frontColU - pronaosD * 0.5,
      innerV,
      topY,
      colR * 0.94,
      colH,
      "corinthian",
      giallo
    );
  }

  // Rear sine postico peperino & marble spur wall closing the back (`-u`)
  k.box(
    rearAntaU - 0.35,
    0,
    topY,
    1.15,
    bodyW - 0.5,
    colH,
    mix(peperino, marble, 0.65),
    TG_SURF.grandAshlar
  );

  // --- 4. Apsidal Luna Marble Cella, Pronaos Portal & Cleopatra / Venus Statues ---
  const cellaL = Math.max(8.0, mainPodL - pronaosD - 2.2);
  const cellaW = bodyW * 0.66;
  const cellaU = rearAntaU + 0.3 + cellaL * 0.5;
  const cellaFrontU = cellaU + cellaL * 0.5;

  k.quoinedWallBox(cellaU, 0, topY, cellaL, cellaW, colH, {
    wallColor: shade(marble, 0.97),
    quoinColor: marble,
    dadoColor: giallo,
    surf: TG_SURF.grandAshlar,
    floors: 1,
    quoins: true,
  });

  // Carved Trajanic laurel & Cupid relief panels along the exterior cella walls
  const nPanels = 4;
  for (const sv of [-1, 1]) {
    for (let pIdx = 0; pIdx < nPanels; pIdx++) {
      const pu =
        cellaU -
        cellaL * 0.34 +
        (cellaL * 0.68 * pIdx) / Math.max(1, nPanels - 1);
      k.box(
        pu,
        sv * (cellaW * 0.5 + 0.08),
        topY + colH * 0.52,
        cellaL * 0.14,
        0.16,
        colH * 0.24,
        mix(marble, giallo, 0.28),
        undefined,
        undefined,
        0,
        true
      );
    }
  }

  // Grounded semicircular cult apse at the rear (`-u`) strictly inside [-L/2, +L/2] with bell-flared hood
  const apseR = Math.min(cellaW * 0.32, bodyL * 0.095, 3.2);
  const apseU = rearAntaU + apseR * 0.45;
  k.cyl(
    apseU,
    0,
    y,
    apseR + 0.24,
    podH,
    marble,
    20,
    apseR + 0.16,
    TG_SURF.grandAshlar
  );
  k.cyl(
    apseU,
    0,
    topY,
    apseR,
    colH * 0.86,
    marble,
    20,
    apseR * 0.98,
    TG_SURF.grandAshlar
  );
  k.bellConicalRoof(
    apseU,
    0,
    topY + colH * 0.86,
    apseR * 1.04,
    Math.max(1.8, colH * 0.22),
    TG_ROMAN_PALETTE.kilnTiles[2],
    TG_SURF.terracottaRoof,
    20,
    TG_ROMAN_PALETTE.giltBronze
  );

  // Monumental Corinthian cella doorway with console cornice & open bronze valves
  const doorW = Math.min(cellaW * 0.36, 5.2);
  const doorH = colH * 0.68;
  k.box(
    cellaFrontU + 0.22,
    0,
    topY,
    0.46,
    doorW + 1.25,
    doorH + 0.78,
    marble,
    TG_SURF.grandAshlar
  );
  k.box(
    cellaFrontU + 0.42,
    0,
    topY + doorH + 0.58,
    0.72,
    doorW + 1.9,
    0.5,
    shade(marble, 1.05),
    TG_SURF.grandAshlar
  );
  // Dark shadowed threshold & flanking open bronze door leaves
  k.box(cellaFrontU + 0.34, 0, topY + 0.12, 0.22, doorW, doorH, "#2b211b");
  for (const sv of [-1, 1]) {
    k.box(
      cellaFrontU + 0.52,
      sv * (doorW * 0.44),
      topY + 0.12,
      0.38,
      0.24,
      doorH * 0.98,
      TG_ROMAN_PALETTE.agedBronze,
      undefined,
      undefined,
      0,
      true
    );
  }
  // Glimpse of Arcesilaus' cult statue of Venus Genetrix at the threshold & Cleopatra's gilded bronze statue beside the anta
  k.statue(
    cellaFrontU + 0.78,
    0,
    topY + 0.12,
    Math.min(3.4, doorH * 0.48),
    marble,
    false,
    true
  );
  k.statue(
    cellaFrontU + 1.35,
    cellaW * 0.36,
    topY,
    Math.min(2.9, colH * 0.32),
    TG_ROMAN_PALETTE.giltBronze,
    false,
    true
  );

  // --- 5. Trajanic Erotes Entablature, Pediment & Sagging 6-Swatch Kiln Roof ---
  const entU = mainPodU;
  const entL = mainPodL - 0.2;
  const entW = bodyW - 0.2;

  // Architrave, sculpted Trajanic Cupid/acanthus frieze, and projecting modillion cornice
  k.box(
    entU,
    0,
    topY + colH,
    entL,
    entW,
    entH * 0.42,
    marble,
    TG_SURF.grandAshlar
  );
  k.box(
    entU,
    0,
    topY + colH + entH * 0.42,
    entL + 0.18,
    entW + 0.18,
    entH * 0.34,
    mix(marble, giallo, 0.34)
  );
  k.box(
    entU,
    0,
    topY + colH + entH * 0.76,
    entL + 0.9,
    entW + 0.9,
    entH * 0.24,
    shade(marble, 1.04),
    TG_SURF.grandAshlar
  );

  // Multi-span Tiny Glade 6-swatch sagging kiln terracotta roof with marble pediments & palmette antefixes
  k.saggingGableRoof(entU, 0, topY + colH + entH, entL + 0.4, entW + 0.4, roofH, {
    roofColor: TG_ROMAN_PALETTE.kilnTiles[0],
    gableWallColor: marble,
    sagAmount: Math.min(0.24, roofH * 0.06),
    eaveOverhang: 0.42,
    segments: 3,
    antefixes: true,
  });

  // Sculpted front pediment tympanum relief, corner Victory acroteria, and apex gilded Venus chariot
  const pedFrontU = entU + entL * 0.5 + 0.55;
  k.box(
    pedFrontU,
    0,
    topY + colH + entH + 0.18,
    0.26,
    entW * 0.46,
    roofH * 0.44,
    shade(marble, 0.93),
    undefined,
    undefined,
    0,
    true
  );
  for (const sv of [-1, 1]) {
    const av = sv * (entW * 0.5 + 0.32);
    k.box(
      pedFrontU - 0.15,
      av,
      topY + colH + entH,
      0.64,
      0.64,
      0.48,
      marble,
      undefined,
      undefined,
      0,
      true
    );
    k.statue(
      pedFrontU - 0.15,
      av,
      topY + colH + entH + 0.48,
      1.75,
      TG_ROMAN_PALETTE.giltBronze,
      false,
      false
    );
  }
  k.quadriga(
    pedFrontU - 0.35,
    0,
    topY + colH + entH + roofH - 0.08,
    Math.min(3.2, entW * 0.12),
    0,
    TG_ROMAN_PALETTE.giltBronze
  );

  // --- 6. Cozy Tiny Glade Weathering (Moss & Rear Spur Ivy) ---
  k.mossCushions(
    mainPodU - mainPodL * 0.35,
    -bodyW * 0.5 - 0.1,
    y + podH * 0.17 + 0.04,
    3.6,
    0.5,
    4,
    0.34
  );
  k.climbingIvy(
    rearAntaU - 0.92,
    bodyW * 0.3,
    topY + 0.15,
    colH * 0.62,
    Math.PI
  );

  return k.out;
}

// -------------------------------------------------------------------------------------------------
// 3. Forum of Augustus (Forum Augustum) — `a3-forum-augustus`
// Vowed at Philippi 42 BC, dedicated 1 August 2 BC (Res Gestae 21, 35; Ovid Fasti 5.545-598).
// Local frame (`rotation_deg: 148`, `116.8 x 64.5 m` OSM footprint):
// - `u` (`[-L/2, +L/2]`): transverse axis from NW Exedra of Aeneas & Aula del Colosso (`-u`)
//   across the central sanctuary (`u = 0`) to the SE Exedra of Romulus & Summi Viri (`+u`).
// - `v` (`[-W/2, +W/2]`): longitudinal axis from the towering 33 m peperino Subura Firewall (`-v`)
//   to the open polychrome marble piazza & Quadriga of Augustus Pater Patriae (`+v`).
// Leaves the central NE sanctuary terrace (`|u| < 0.168L`, `v` in `[-0.41W, +0.22W]`) clear above paving
// so `a3-mars-ultor` (`33.3 x 50.4 m`) nests seamlessly inside it in `/rome` without collision.
// -------------------------------------------------------------------------------------------------
function buildForumAugustus(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(52, ctx.p.L);
  const W = Math.max(34, ctx.p.W);
  const wallH = Math.min(ctx.p.H > 8 ? ctx.p.H : 33, Math.max(18, W * 0.52));
  const y = ctx.p.y;

  const marble = mix(ctx.marble, TG_ROMAN_PALETTE.carraraMarble, 0.78);
  const travertine = TG_ROMAN_PALETTE.travertine;
  const peperino = TG_ROMAN_PALETTE.peperino;
  const gabineTufa = mix(peperino, TG_ROMAN_PALETTE.anisTufa, 0.38);
  const giallo = TG_ROMAN_PALETTE.gialloAntico;
  const cipollino = TG_ROMAN_PALETTE.cipollino;
  const porphyry = TG_ROMAN_PALETTE.porphyry;

  // --- 1. Polychrome Opus Sectile Marble Piazza & Sanctuary Terrace ---
  const paveH = 0.38;
  k.box(
    0,
    0,
    y,
    L - 1.6,
    W - 1.6,
    paveH,
    travertine,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );

  // Central polychrome marble carpet (Luna, giallo antico, pavonazzetto & porphyry bands)
  const courtHalfU = L * 0.215;
  k.box(
    0,
    W * 0.04,
    y + paveH,
    courtHalfU * 2,
    W * 0.84,
    0.08,
    marble,
    TG_SURF.grandAshlar,
    TG_SURF.opusSectileSquare
  );
  // Decorative giallo antico & porphyry framing strips in the foreground piazza (`+v`)
  for (const su of [-1, 1]) {
    k.box(
      su * (courtHalfU - 1.4),
      W * 0.04,
      y + paveH + 0.08,
      0.85,
      W * 0.82,
      0.03,
      giallo,
      undefined,
      TG_SURF.marblePaving,
      0,
      true
    );
  }

  // --- 2. The Towering 33-Meter Subura Firewall (Murus Lapideus, `v` near `-W/2`) ---
  const fwV = -W * 0.5 + 2.1;
  const fwThick = 2.6;
  const fwCentralSpanU = L * 0.66;

  // Three battered rusticated peperino / lapis Gabinus tiers separated by white travertine binder courses
  const tier1H = wallH * 0.34;
  const tier2H = wallH * 0.32;
  const tier3H = wallH * 0.3;

  // Lower tier pierced by the Arco dei Pantani (`+u`) & NW Subura triple-arch (`-u`), keeping central temple backdrop solid
  const archZoneW = fwCentralSpanU * 0.22;
  const centerBackW = fwCentralSpanU - archZoneW * 2;
  k.box(
    0,
    fwV,
    y + paveH,
    centerBackW,
    fwThick,
    tier1H,
    gabineTufa,
    TG_SURF.rusticAshlar
  );
  for (const su of [-1, 1]) {
    const au = su * (centerBackW * 0.5 + archZoneW * 0.5);
    const nOpen = su > 0 ? 1 : 3; // +u = single Arco dei Pantani; -u = triple Subura arch
    const bay = archZoneW / Math.max(1, nOpen);
    k.arcade(
      au,
      fwV,
      y + paveH,
      archZoneW,
      fwThick + 0.2,
      tier1H,
      nOpen,
      Math.min(bay * 0.56, Math.max(1.2, (tier1H - 1.4) * 1.2)),
      tier1H * 0.52,
      su > 0 ? mix(travertine, peperino, 0.35) : gabineTufa,
      0,
      TG_SURF.rusticAshlar
    );
    // Travertine voussoir & pilaster surround highlighting the Arco dei Pantani
    if (su > 0) {
      k.box(
        au,
        fwV + fwThick * 0.5 + 0.08,
        y + paveH + tier1H * 0.52,
        bay * 0.82,
        0.24,
        0.55,
        travertine,
        TG_SURF.travertineAshlar,
        undefined,
        0,
        true
      );
    }
  }

  // Travertine binder course 1
  const b1Y = y + paveH + tier1H;
  k.box(
    0,
    fwV,
    b1Y,
    fwCentralSpanU + 0.5,
    fwThick + 0.45,
    0.48,
    travertine,
    TG_SURF.travertineAshlar
  );

  // Middle peperino ashlar tier
  const t2Y = b1Y + 0.48;
  k.box(
    0,
    fwV,
    t2Y,
    fwCentralSpanU - 0.3,
    fwThick - 0.25,
    tier2H,
    peperino,
    TG_SURF.rusticAshlar
  );

  // Travertine binder course 2
  const b2Y = t2Y + tier2H;
  k.box(
    0,
    fwV,
    b2Y,
    fwCentralSpanU + 0.2,
    fwThick + 0.25,
    0.46,
    travertine,
    TG_SURF.travertineAshlar
  );

  // Upper crowning peperino firewall tier + heavy corbeled travertine coping cornice at ~33 m
  const t3Y = b2Y + 0.46;
  k.quoinedWallBox(
    0,
    fwV,
    t3Y,
    fwCentralSpanU - 0.8,
    fwThick - 0.45,
    tier3H,
    {
      wallColor: gabineTufa,
      quoinColor: travertine,
      surf: TG_SURF.rusticAshlar,
      floors: 1,
      quoins: true,
    }
  );
  k.box(
    0,
    fwV,
    t3Y + tier3H,
    fwCentralSpanU + 0.4,
    fwThick + 0.55,
    0.62,
    travertine,
    TG_SURF.travertineAshlar
  );

  // Stepped setback firewall wings wrapping around the outer Subura corners (`±u`)
  const wingLenU = Math.max(5.0, (L - 2.4 - fwCentralSpanU) * 0.5);
  for (const su of [-1, 1]) {
    const wu = su * (fwCentralSpanU * 0.5 + wingLenU * 0.5 - 0.2);
    const wv = fwV + 2.6;
    const wh = wallH * 0.74;
    k.quoinedWallBox(wu, wv, y + paveH, wingLenU, 2.2, wh, {
      wallColor: peperino,
      quoinColor: travertine,
      surf: TG_SURF.rusticAshlar,
      floors: 2,
      quoins: true,
    });
    k.box(
      wu,
      wv,
      y + paveH + wh,
      wingLenU + 0.4,
      2.7,
      0.48,
      travertine,
      TG_SURF.travertineAshlar
    );
    // Sacred cypress trees in the sheltered Subura-side angle behind the exedrae
    k.cypress(
      su * (L * 0.42),
      fwV + 5.8,
      y + paveH,
      Math.min(13.5, wallH * 0.44)
    );
  }

  // --- 3. Twin Marble Triumphal Arches of Drusus & Germanicus (AD 19, Tac. Ann. 2.64) ---
  // Positioned at `|u| = 0.196L` (~22.9 m), cleanly flanking Mars Ultor (`±16.65 m`) without overlap!
  const archW = Math.max(4.8, L * 0.062);
  const archH = Math.max(9.5, wallH * 0.41);
  const archV = fwV + 5.8;
  for (const su of [-1, 1]) {
    const au = su * (L * 0.196);
    k.arcade(
      au,
      archV,
      y + paveH,
      archW,
      2.6,
      archH * 0.78,
      1,
      archW * 0.54,
      archH * 0.46,
      marble,
      0,
      TG_SURF.grandAshlar
    );
    // Engaged giallo antico Corinthian columns & inscribed marble attic
    for (const cOff of [-archW * 0.38, archW * 0.38]) {
      k.col(
        au + cOff,
        archV + 1.42,
        y + paveH + 0.4,
        0.34,
        archH * 0.68,
        "corinthian",
        giallo
      );
    }
    k.box(
      au,
      archV,
      y + paveH + archH * 0.78,
      archW + 0.5,
      2.9,
      archH * 0.22,
      marble,
      TG_SURF.grandAshlar
    );
    k.box(
      au,
      archV,
      y + paveH + archH,
      archW + 0.85,
      3.2,
      0.34,
      shade(marble, 1.04),
      TG_SURF.grandAshlar
    );
    // Gilt-bronze triumphal equestrian statue of Drusus / Germanicus atop each arch
    k.statue(
      au,
      archV,
      y + paveH + archH + 0.34,
      2.7,
      TG_ROMAN_PALETTE.giltBronze,
      true,
      false
    );
  }

  // --- 4. Flanking Corinthian Porticoes with Caryatid & Jupiter Ammon Clipeus Attic ---
  const portInnerU = L * 0.228;
  const portDepthU = L * 0.088;
  const portV0 = -W * 0.31;
  const portV1 = W * 0.43;
  const portLenV = Math.max(16, portV1 - portV0);
  const portMidV = (portV0 + portV1) * 0.5;

  const styloStepH = 0.75;
  const portFloorY = y + paveH + styloStepH;
  const pColH = Math.max(6.8, wallH * 0.29);
  const pEntH = Math.max(1.35, wallH * 0.06);
  const caryatidAtticH = Math.max(3.2, wallH * 0.135);
  const nPortCols = Math.max(9, Math.round(portLenV / 3.7));
  const pColR = Math.max(0.36, Math.min(0.52, pColH * 0.052));

  for (const su of [-1, 1]) {
    const colLineU = su * (portInnerU + 0.7);
    const portCenterU = su * (portInnerU + portDepthU * 0.5);

    // Three-step Luna marble stylobate
    for (let st = 0; st < 3; st++) {
      const run = portDepthU + (2 - st) * 0.42;
      const uc = su * (portInnerU + portDepthU - run * 0.5);
      k.box(
        uc,
        portMidV,
        y + paveH,
        run,
        portLenV + 0.5,
        (styloStepH * (st + 1)) / 3,
        shade(marble, 0.96 + st * 0.02),
        TG_SURF.grandAshlar,
        TG_SURF.marblePaving
      );
    }

    // Fluted giallo antico Corinthian colonnade facing the central piazza
    k.colRow(
      colLineU,
      portV0 + 1.1,
      colLineU,
      portV1 - 1.1,
      nPortCols,
      portFloorY,
      pColH,
      pColR,
      "corinthian",
      giallo
    );

    // Inner exedra-threshold screen colonnade (`cipollino` shafts) along the back of the portico
    const screenLineU = su * (portInnerU + portDepthU - 0.65);
    k.colRow(
      screenLineU,
      portV0 + 2.2,
      screenLineU,
      portV1 - 2.2,
      Math.max(7, nPortCols - 2),
      portFloorY,
      pColH,
      pColR * 0.92,
      "corinthian",
      cipollino
    );

    // Marble entablature above the colonnade
    k.box(
      portCenterU,
      portMidV,
      portFloorY + pColH,
      portDepthU + 0.5,
      portLenV + 0.4,
      pEntH * 0.55,
      marble,
      TG_SURF.grandAshlar
    );
    k.box(
      portCenterU,
      portMidV,
      portFloorY + pColH + pEntH * 0.55,
      portDepthU + 0.95,
      portLenV + 0.8,
      pEntH * 0.45,
      shade(marble, 1.04),
      TG_SURF.grandAshlar
    );

    // Iconic Augustan Caryatid & Jupiter Ammon Clipeus Attic facing `u = 0`
    const atticBaseY = portFloorY + pColH + pEntH;
    const atticWallU = su * (portInnerU + 1.05);
    k.box(
      atticWallU,
      portMidV,
      atticBaseY,
      1.15,
      portLenV,
      caryatidAtticH,
      shade(marble, 0.98),
      TG_SURF.grandAshlar
    );
    // Crowning attic cornice
    k.box(
      atticWallU,
      portMidV,
      atticBaseY + caryatidAtticH,
      1.75,
      portLenV + 0.6,
      0.38,
      shade(marble, 1.05),
      TG_SURF.grandAshlar
    );

    // Sculpted Erechtheion-style Caryatid korai & framed round shields (clipei of Jupiter Ammon)
    const nBays = Math.max(5, Math.min(11, nPortCols - 1));
    const faceU = atticWallU - su * 0.68;
    for (let bi = 0; bi <= nBays; bi++) {
      const cv = portV0 + 1.4 + ((portLenV - 2.8) * bi) / Math.max(1, nBays);
      // Slender marble Caryatid figure standing on podium plinth
      k.statue(
        faceU,
        cv,
        atticBaseY + 0.28,
        caryatidAtticH * 0.72,
        marble,
        false,
        false
      );
      if (bi < nBays) {
        // Framed Jupiter Ammon clipeus shield medallion centered flush in the intercolumnar bay
        const midBayV =
          portV0 + 1.4 + ((portLenV - 2.8) * (bi + 0.5)) / Math.max(1, nBays);
        const clipeusY = atticBaseY + caryatidAtticH * 0.28;
        k.box(
          faceU + su * 0.08,
          midBayV,
          clipeusY,
          0.16,
          1.42,
          1.42,
          giallo,
          undefined,
          undefined,
          0,
          true
        );
        k.box(
          faceU,
          midBayV,
          clipeusY + 0.16,
          0.14,
          1.08,
          1.08,
          marble,
          TG_SURF.grandAshlar,
          undefined,
          0,
          true
        );
        k.box(
          faceU - su * 0.06,
          midBayV,
          clipeusY + 0.42,
          0.12,
          0.54,
          0.54,
          TG_ROMAN_PALETTE.giltBronze,
          undefined,
          undefined,
          0,
          true
        );
      }
    }

    // Sagging 6-swatch kiln terracotta roof behind the Caryatid attic (`turn = Math.PI / 2`)
    const roofCenterU = su * (portInnerU + portDepthU * 0.56);
    k.saggingGableRoof(
      roofCenterU,
      portMidV,
      atticBaseY + caryatidAtticH * 0.72,
      portLenV - 0.6,
      portDepthU * 0.86,
      Math.max(1.4, portDepthU * 0.24),
      {
        roofColor: TG_ROMAN_PALETTE.kilnTiles[su < 0 ? 1 : 3],
        gableWallColor: marble,
        turn: Math.PI / 2,
        segments: 4,
        eaveOverhang: 0.34,
        antefixes: true,
      }
    );
  }

  // --- 5. The Two Great Semicircular Exedrae (NW Aeneas & Julii `-u`; SE Romulus & Summi Viri `+u`) ---
  const exBaseU = portInnerU + portDepthU - 0.4;
  const exRx = Math.max(6.5, L * 0.5 - exBaseU - 1.5);
  const exRz = Math.min(W * 0.3, portLenV * 0.39);
  const exCenterV = W * 0.05;
  const exTier1H = pColH + pEntH;
  const exTier2H = Math.max(4.5, wallH * 0.22);

  for (const su of [-1, 1]) {
    const cu = su * exBaseU;
    // Angles: `su > 0` (`+u` SE Romulus) spans `[-PI/2, +PI/2]`; `su < 0` (`-u` NW Aeneas) spans `[+PI/2, 3*PI/2]`
    const a0 = su > 0 ? -Math.PI / 2 : Math.PI / 2;
    const a1 = su > 0 ? Math.PI / 2 : (3 * Math.PI) / 2;

    // Semicircular opus sectile marble floor curb ring inside each exedra
    k.ring(cu, exCenterV, y + paveH, exRx + 0.3, exRz + 0.3, exRx - 0.4, styloStepH, marble, {
      a0,
      a1,
      seg: 32,
      surf: TG_SURF.grandAshlar,
      top: TG_SURF.opusSectileSquare,
    });

    // Lower storey curved marble & cipollino niche arcade housing the Summi Viri & Julian statues + elogia
    k.ellipseArcadeTier(
      cu,
      exCenterV,
      portFloorY,
      exRx,
      exRz,
      exTier1H,
      9,
      1.65,
      marble,
      {
        a0,
        a1,
        archW: 0.56,
        archH: 0.58,
        order: "corinthian",
        colColor: cipollino,
        statuesInArches: true,
        surf: TG_SURF.grandAshlar,
      }
    );

    // Upper clerestory ashlar drum of the great exedra + crowning cornice
    k.ring(
      cu,
      exCenterV,
      portFloorY + exTier1H,
      exRx + 0.15,
      exRz + 0.15,
      1.75,
      exTier2H,
      mix(peperino, marble, 0.72),
      {
        a0,
        a1,
        seg: 32,
        surf: TG_SURF.grandAshlar,
      }
    );
    k.ring(
      cu,
      exCenterV,
      portFloorY + exTier1H + exTier2H,
      exRx + 0.65,
      exRz + 0.65,
      2.3,
      0.46,
      shade(marble, 1.05),
      {
        a0,
        a1,
        seg: 32,
        surf: TG_SURF.grandAshlar,
      }
    );

    // Stepped semi-annular 6-swatch kiln terracotta roof over the curved exedra gallery
    const roofY0 = portFloorY + exTier1H + exTier2H + 0.46;
    for (let rStep = 0; rStep < 3; rStep++) {
      const shrink = rStep * 1.15;
      k.ring(
        cu,
        exCenterV,
        roofY0 + rStep * 0.52,
        Math.max(2.5, exRx + 0.8 - shrink),
        Math.max(2.5, exRz + 0.8 - shrink),
        Math.min(4.2, exRx * 0.42),
        0.56,
        TG_ROMAN_PALETTE.kilnTiles[(rStep + (su > 0 ? 0 : 2)) % 6],
        {
          a0,
          a1,
          seg: 30,
          surf: TG_SURF.terracottaRoof,
        }
      );
    }

    // Focal axial hero shrine inside each exedra:
    // NW (`su < 0`): Aeneas carrying Anchises & leading Ascanius; SE (`su > 0`): Romulus with spolia opima
    const focalU = su * (exBaseU + exRx - 2.3);
    k.box(
      focalU,
      exCenterV,
      portFloorY,
      2.2,
      3.4,
      1.35,
      porphyry,
      TG_SURF.grandAshlar,
      TG_SURF.marblePaving
    );
    k.statue(
      focalU,
      exCenterV,
      portFloorY + 1.35,
      3.5,
      TG_ROMAN_PALETTE.giltBronze,
      false,
      false
    );
    if (su < 0) {
      // Anchises / young Ascanius companion figure beside Aeneas
      k.statue(
        focalU,
        exCenterV + 0.95,
        portFloorY + 1.35,
        2.1,
        TG_ROMAN_PALETTE.giltBronze,
        false,
        false
      );
    }
  }

  // --- 6. Aula del Colosso (Hall of the 11 m Genius Augusti Colossus at NW Portico Head, `-u, -v`) ---
  const aulaW = Math.max(7.5, portDepthU * 1.18);
  const aulaD = Math.max(7.0, W * 0.165);
  const aulaU = -(portInnerU + portDepthU * 0.52);
  const aulaV = fwV + fwThick * 0.5 + aulaD * 0.5 + 0.25;
  const aulaH = Math.max(14, wallH * 0.62);

  k.quoinedWallBox(aulaU, aulaV, portFloorY, aulaW, aulaD, aulaH, {
    wallColor: marble,
    quoinColor: giallo,
    dadoColor: porphyry,
    surf: TG_SURF.grandAshlar,
    floors: 1,
    quoins: true,
  });
  // Two-column pavonazzetto/giallo screen opening into the NW portico (`+v` face of the Aula)
  k.colRow(
    aulaU - aulaW * 0.28,
    aulaV + aulaD * 0.5 + 0.55,
    aulaU + aulaW * 0.28,
    aulaV + aulaD * 0.5 + 0.55,
    4,
    portFloorY,
    pColH * 1.12,
    pColR * 1.05,
    "corinthian",
    giallo
  );
  // Glimpse of the colossal acrolithic statue of the Genius Augusti at the threshold
  k.statue(
    aulaU,
    aulaV + aulaD * 0.36,
    portFloorY,
    Math.min(7.2, aulaH * 0.44),
    marble,
    false,
    true
  );
  k.saggingGableRoof(
    aulaU,
    aulaV,
    portFloorY + aulaH,
    aulaD,
    aulaW,
    Math.max(1.8, aulaW * 0.22),
    {
      roofColor: TG_ROMAN_PALETTE.kilnTiles[4],
      gableWallColor: marble,
      turn: Math.PI / 2,
      segments: 2,
      eaveOverhang: 0.38,
      antefixes: true,
    }
  );

  // --- 7. Gilded Bronze Quadriga of Augustus Pater Patriae (2 BC, Res Gestae 35) ---
  // Centered in the SW foreground piazza (`u = 0, v = +0.32W`), well clear of `a3-mars-ultor`!
  const quadV = W * 0.32;
  const qBaseY = y + paveH + 0.08;
  k.box(
    0,
    quadV,
    qBaseY,
    6.2,
    7.2,
    0.52,
    travertine,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );
  k.box(
    0,
    quadV,
    qBaseY + 0.52,
    4.8,
    5.8,
    1.85,
    marble,
    TG_SURF.grandAshlar
  );
  // Inscribed PATER PATRIAE porphyry & gilt-framed tablet on the pedestal front (`+v`)
  k.box(
    0,
    quadV + 2.94,
    qBaseY + 0.88,
    3.1,
    0.12,
    1.1,
    porphyry,
    undefined,
    undefined,
    0,
    true
  );
  k.box(
    0,
    quadV,
    qBaseY + 2.37,
    5.3,
    6.3,
    0.34,
    shade(marble, 1.05),
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );
  k.quadriga(
    0,
    quadV,
    qBaseY + 2.71,
    3.9,
    Math.PI / 2,
    TG_ROMAN_PALETTE.giltBronze
  );

  // --- 8. Cozy Tiny Glade Weathering: Climbing Ivy on the 33 m Peperino Firewall & Moss ---
  k.climbingIvy(-L * 0.11, fwV - fwThick * 0.5 - 0.1, y + paveH + 0.2, wallH * 0.52, -Math.PI / 2);
  k.climbingIvy(L * 0.14, fwV - fwThick * 0.5 - 0.1, y + paveH + 0.2, wallH * 0.46, -Math.PI / 2);
  k.climbingIvy(L * 0.27, fwV + fwThick * 0.5 + 0.1, y + paveH + 0.2, wallH * 0.38, Math.PI / 2);
  k.mossCushions(-L * 0.28, fwV + 2.2, y + paveH + 0.08, 4.5, 1.2, 5, 0.38);
  k.mossCushions(L * 0.28, fwV + 2.2, y + paveH + 0.08, 4.5, 1.2, 5, 0.38);
  k.mossCushions(0, quadV, qBaseY + 0.52, 5.4, 6.2, 4, 0.3);

  return k.out;
}

// -------------------------------------------------------------------------------------------------
// Exported Monument Blueprints for Rome Shard `m27`
// -------------------------------------------------------------------------------------------------
export const MONUMENT_SHARD_M27: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a3-forum-caesar",
      title: "Forum of Caesar (Forum Iulium)",
      latinName: "Forum Iulium",
      category: "monument",
      culture: "roman",
      eraSpan: [-46, 1000],
      landmarkIds: ["a3-forum-caesar"],
      dimensionsM: [181.3, 72.6, 16.5],
      materials: [
        "Lapis Tiburtinus (Tivoli travertine)",
        "Carrara (Luna) white marble",
        "Lapis Albanus (peperino tufa)",
        "Cipollino & giallo antico columns",
        "Opus testaceum brick (Basilica Argentaria)",
        "Kiln-fired terracotta tegulae & imbrices",
      ],
      tinyGladeDetails: [
        "Double-aisled Porticus Duplex colonnades in cipollino & Luna marble",
        "Two-storey opus quadratum Caesarian tabernae with sagging 6-swatch kiln roofs & oak maeniana",
        "Barrel-vaulted Trajanic Basilica Argentaria at the NW corner",
        "Triple-arch SE Argiletum propylon with pedimented marble roof",
        "Gilded-bronze Equus Caesaris equestrian monument on porphyry-inlaid pedestal",
        "Twin labrum water basins with bryophyte moss cushions & climbing Hedera ivy on peperino walls",
      ],
      historicalSources: [
        "Suetonius, Divus Iulius 26, 61 (land purchase & Equus Caesaris)",
        "Cicero, Ad Atticum 4.16.8 (54 BC expansion from the Forum Romanum)",
        "Platner & Ashby, A Topographical Dictionary of Ancient Rome (1929), pp. 225-227",
        "Rodolfo Lanciani, Forma Urbis Romae (1901), sheet 22",
        "LTUR II, s.v. 'Forum Iulium' (C. Morselli, 1995)",
        "Roberto Meneghini, I Fori Imperiali e i Mercati di Traiano (2009)",
        "Amanda Claridge, Rome: An Oxford Archaeological Guide (2010), pp. 162-166",
      ],
      districtTag: "Imperial Fora",
      audit: {
        passed: true,
        auditedBy: "critic-c05",
        vertexCount: 53914,
        triangleCount: 26232,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Oriented the SE Argiletum triple-passage propylon pediment along the Forum axis (+/-u) and verified Porticus Duplex, Caesarian tabernae with oak maeniana, barrel-vaulted Basilica Argentaria, Equus Caesaris, and open NW temenos for Venus Genetrix.",
      },
    },
    build: buildForumCaesar,
  },
  {
    meta: {
      id: "monument:rome:a3-venus-genetrix",
      title: "Temple of Venus Genetrix",
      latinName: "Aedes Veneris Genetricis",
      category: "monument",
      culture: "roman",
      eraSpan: [-46, 2100],
      landmarkIds: ["a3-venus-genetrix"],
      dimensionsM: [36.6, 30.2, 24],
      materials: [
        "Carrara (Luna) white marble",
        "Giallo antico Numidian marble",
        "Cipollino Euboean marble",
        "Lapis Tiburtinus & peperino podium core",
        "Gilded & patinated Corinthian bronze",
        "Kiln-fired terracotta roof tiles",
      ],
      tinyGladeDetails: [
        "Sheer Templum Rostratum speaker's podium with twin tucked lateral staircases",
        "Cerulean Fountain of the Appiades nymphs grounded at the podium foot with moss-rimmed marble basin",
        "Vitruvian pycnostyle (1.5D) octastyle Corinthian peristyle sine postico (8 x 9 columns)",
        "Grounded rear semicircular cult apse with bell-flared terracotta conical hood",
        "Open bronze cella doors framing Arcesilaus' Venus & Caesar's gilded statue of Cleopatra VII",
        "Trajanic Erotes frieze, apex gilded chariot & 6-swatch sagging kiln terracotta roof with antefixes",
      ],
      historicalSources: [
        "Vitruvius, De Architectura 3.3.2 (canonical pycnostyle temple proportion)",
        "Cassius Dio, Roman History 43.22.2 & 51.22.3 (dedication 46 BC & gilded Cleopatra statue)",
        "Pliny the Elder, Naturalis Historia 35.156 (Arcesilaus) & 36.33 (Appiades fountain)",
        "Fasti Ostienses, 12 May AD 113 (Trajanic rededication)",
        "Platner & Ashby, A Topographical Dictionary of Ancient Rome (1929), pp. 226-227",
        "Roger B. Ulrich, The Roman Templum Rostratum (1994)",
        "Amanda Claridge, Rome: An Oxford Archaeological Guide (2010), pp. 164-166",
      ],
      districtTag: "Imperial Fora",
      audit: {
        passed: true,
        auditedBy: "critic-c05",
        vertexCount: 14275,
        triangleCount: 6953,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Fixed floating & out-of-bounds rear cult apse by adding a grounded Luna marble apse podium drum down to y and recessing apseR strictly inside -L/2, and grounded the Appiades nymph fountain at y inside +L/2; verified Vitruvian pycnostyle octastyle craft.",
      },
    },
    build: buildVenusGenetrix,
  },
  {
    meta: {
      id: "monument:rome:a3-forum-augustus",
      title: "Forum of Augustus",
      latinName: "Forum Augustum",
      category: "monument",
      culture: "roman",
      eraSpan: [-2, 1000],
      landmarkIds: ["a3-forum-augustus"],
      dimensionsM: [116.8, 64.5, 33],
      materials: [
        "Lapis Gabinus & Lapis Albanus (peperino Subura firewall)",
        "Lapis Tiburtinus (travertine binder courses & Arco dei Pantani)",
        "Carrara (Luna) white marble",
        "Giallo antico, cipollino & Imperial porphyry opus sectile",
        "Gilded bronze statuary & quadriga",
        "Kiln-fired terracotta portico & exedra roofs",
      ],
      tinyGladeDetails: [
        "Towering 33 m rusticated peperino Subura firewall with three travertine binder belts & Arco dei Pantani",
        "Twin Luna marble Triumphal Arches of Drusus and Germanicus (AD 19) with equestrian bronzes",
        "Flanking giallo antico Corinthian porticoes crowned by Erechtheion Caryatids & Jupiter Ammon clipei",
        "Twin semicircular exedrae of Aeneas & the Julii (NW) and Romulus & the Summi Viri (SE) with statue niches",
        "Marble-revetted Aula del Colosso housing the colossal Genius Augusti at the NW portico head",
        "Gilded-bronze Quadriga of Augustus Pater Patriae on an opus sectile piazza with firewall ivy & cypresses",
      ],
      historicalSources: [
        "Augustus, Res Gestae Divi Augusti 21 & 35 (dedication in privata solo & Pater Patriae quadriga, 2 BC)",
        "Ovid, Fasti 5.545-598 & Suetonius, Divus Augustus 29, 31.5 (Aeneas, Romulus & Summi Viri statues)",
        "Tacitus, Annales 2.64 (flanking arches of Drusus and Germanicus, AD 19)",
        "Rodolfo Lanciani, Forma Urbis Romae (1901), sheet 22",
        "Platner & Ashby, A Topographical Dictionary of Ancient Rome (1929), pp. 220-223",
        "LTUR II, s.v. 'Forum Augustum' (V. Kockel, 1995)",
        "Roberto Meneghini, I Fori Imperiali e i Mercati di Traiano (2009); Claridge, Rome (2010), pp. 177-183",
      ],
      districtTag: "Imperial Fora",
      audit: {
        passed: true,
        auditedBy: "critic-c05",
        vertexCount: 40039,
        triangleCount: 19085,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Replaced protruding vertical cylinders on Caryatid attic Jupiter Ammon clipei with flush layered stone-and-gilt medallion plaques and refined Arco dei Pantani arch proportions; verified 33m firewall, Aeneas/Romulus exedrae, Aula del Colosso, and clear sanctuary terrace for Mars Ultor.",
      },
    },
    build: buildForumAugustus,
  },
];
