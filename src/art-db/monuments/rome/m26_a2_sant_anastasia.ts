// Central Tiny Glade Art Database — Rome Monument Shard `m26`
// Bespoke historical & archaeological 3D blueprints for:
// 1. `a2-sant-anastasia` — Sant'Anastasia al Palatino (Titulus Sanctae Anastasiae, c. 350 CE)
// 2. `a2-baths-caracalla` — Baths of Caracalla / Thermae Antoninianae (212–216 CE)
// 3. `a2-tomb-scipios` — Tomb of the Scipios / Sepulcrum Scipionum (c. 280–135 BCE)
// 4. `a2-arch-drusus` — 'Arch of Drusus' / Fornix Aquae Antoninianae (212–216 CE)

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
 * Geometry-safe wrapper around `k.arcade(...)` ensuring positive arch widths and springing heights
 * across arbitrary plan footprint scaling (`ctx.p.L`, `ctx.p.W`, `ctx.p.H`).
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
  const bays = Math.max(1, Math.round(n));
  const safeW = Math.max(0.8, w);
  const safeD = Math.max(0.18, d);
  const safeH = Math.max(1.05, h);
  const bayW = safeW / bays;
  const maxAw = Math.max(0.26, (safeH - 0.56) * 1.5);
  const aw = Math.max(0.24, Math.min(bayW * awFrac, maxAw));
  const ah = Math.max(
    0.2,
    Math.min(safeH * ahFrac, safeH - aw * 0.5 - 0.32)
  );
  k.arcade(u, v, y, safeW, safeD, safeH, bays, aw, ah, color, turn, surf, detail);
}

// ---------------------------------------------------------------------------------------------------
// 1. Sant'Anastasia al Palatino (`a2-sant-anastasia`)
// Krautheimer CBCR I (1937), pp. 42–63; LTUR I, s.v. S. Anastasia, titulus; Claridge (2010), pp. 292–294.
// Built c. 350 CE over 1st–3rd c. CE Severan brick tabernae at the SW foot of the Palatine overlooking
// the Circus Maximus; rare Latin-cross Early Christian titulus with projecting transept, spolia colonnaded
// narthex, external brick buttresses over the side aisles, and semicircular western apse.
// ---------------------------------------------------------------------------------------------------

function buildSantAnastasia(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;

  const totL = Math.max(20, L * 0.95);
  const totW = Math.max(11, W * 0.94);
  const totH = Math.max(9, H);

  const brick = mix(ctx.brick, TG_ROMAN_PALETTE.opusBrick, 0.65);
  const brickDark = TG_ROMAN_PALETTE.opusBrickDark;
  const trav = TG_ROMAN_PALETTE.travertine;
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const roofBase = TG_ROMAN_PALETTE.kilnTiles[1];

  // 1. Severan Imperial Tabernae Podium (excavated Roman shops beneath the basilica)
  const podH = Math.max(1.8, Math.min(3.5, totH * 0.19));
  const stairD = Math.min(totL * 0.1, Math.max(2.2, podH * 1.35));
  const mainSubL = totL - stairD;
  const subCenterU = -stairD * 0.5;

  // Grounded travertine base plinth
  k.box(0, 0, y, totL, totW * 0.98, 0.38, shade(trav, 0.93), TG_SURF.travertineAshlar);

  // Brick insula/tabernae substruction core + arched shop bays along the Vallis Murcia flanks
  const bodyW = totW * 0.78;
  k.box(
    subCenterU,
    0,
    y + 0.38,
    mainSubL * 0.96,
    bodyW - 0.8,
    podH - 0.58,
    shade(brickDark, 0.92),
    TG_SURF.opusTestaceum
  );

  const tabBays = Math.max(5, Math.round(mainSubL / 4.8));
  for (const sv of [-1, 1]) {
    safeArcade(
      k,
      subCenterU,
      sv * (bodyW * 0.5 - 0.38),
      y + 0.38,
      mainSubL * 0.96,
      0.76,
      podH - 0.56,
      tabBays,
      0.58,
      0.52,
      brickDark,
      0,
      TG_SURF.opusTestaceum
    );
  }

  // Travertine podium cornice & liturgical floor slab
  k.box(
    subCenterU,
    0,
    y + podH - 0.22,
    mainSubL + 0.36,
    bodyW + 0.44,
    0.24,
    trav,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );

  // Broad liturgical entrance steps at +u flanked by travertine parotid cheek-walls
  const stairW = bodyW * 0.68;
  const cheekW = Math.max(0.55, (bodyW - stairW) * 0.5);
  const stairStartU = totL * 0.5 - stairD;
  for (const sv of [-1, 1]) {
    const cv = sv * (bodyW * 0.5 - cheekW * 0.5);
    k.box(
      stairStartU + stairD * 0.5,
      cv,
      y + 0.38,
      stairD,
      cheekW,
      podH - 0.36,
      trav,
      TG_SURF.grandAshlar,
      TG_SURF.marblePaving
    );
    // Late-antique bronze atrium lamp / cross cippus on each cheek wall
    k.cyl(
      stairStartU + stairD * 0.68,
      cv,
      y + podH,
      0.24,
      0.95,
      TG_ROMAN_PALETTE.agedBronze,
      8,
      0.16,
      undefined,
      undefined,
      true
    );
  }
  const nSteps = Math.max(5, Math.min(14, Math.round(podH / 0.26)));
  for (let i = 0; i < nSteps; i++) {
    const sh = ((podH - 0.34) * (i + 1)) / nSteps;
    const run = stairD * (1 - i / nSteps);
    k.box(
      stairStartU + run * 0.5,
      0,
      y + 0.34,
      run,
      stairW,
      sh,
      shade(trav, 0.98 + i * 0.004),
      undefined,
      TG_SURF.marblePaving
    );
  }

  const podTop = y + podH;
  const superH = Math.max(6.5, totH - podH);

  // 2. Plan Zones along `u`: [-totL/2 .. +totL/2 - stairD]
  const naveW = totW * 0.38;
  const aisleW = Math.max(1.6, (bodyW - naveW) * 0.5);
  const apseR = Math.min(naveW * 0.46, mainSubL * 0.11);
  const transeptL = mainSubL * 0.17;
  const transeptW = totW * 0.96;
  const narthexD = mainSubL * 0.11;

  const backEdgeU = -totL * 0.5 + 0.35;
  const apseCenterU = backEdgeU + apseR * 0.85;
  const transeptCenterU = apseCenterU + transeptL * 0.5 + 0.2;
  const narthexFrontU = totL * 0.5 - stairD;
  const narthexCenterU = narthexFrontU - narthexD * 0.5;
  const naveBackU = transeptCenterU + transeptL * 0.5 - 0.2;
  const naveFrontU = narthexFrontU - narthexD + 0.2;
  const naveL = Math.max(6, naveFrontU - naveBackU);
  const naveCenterU = (naveBackU + naveFrontU) * 0.5;

  const naveH = superH * 0.78;
  const aisleH = superH * 0.46;
  const transeptH = superH * 0.72;

  // Transept sub-podium wings extending laterally beyond `bodyW` down to the base plinth
  for (const sv of [-1, 1]) {
    const extW = Math.max(0.6, (transeptW - bodyW) * 0.5);
    const extV = sv * (bodyW * 0.5 + extW * 0.5);
    k.box(
      transeptCenterU,
      extV,
      y + 0.38,
      transeptL + 0.4,
      extW,
      podH - 0.36,
      brickDark,
      TG_SURF.opusTestaceum,
      TG_SURF.marblePaving
    );
  }

  // 3. Lower Side Aisles + Late-Antique Spolia Arcade Windows
  const aisleBays = Math.max(4, Math.round(naveL / 4.4));
  for (const sv of [-1, 1]) {
    const av = sv * (naveW * 0.5 + aisleW * 0.5);
    k.quoinedWallBox(naveCenterU, av, podTop, naveL, aisleW, aisleH, {
      wallColor: shade(brick, 0.96),
      quoinColor: trav,
      surf: TG_SURF.opusTestaceum,
      floors: 1,
    });
    // Shallow outer blind-arcade window bays along the side aisles
    safeArcade(
      k,
      naveCenterU,
      sv * (bodyW * 0.5 - 0.14),
      podTop + aisleH * 0.18,
      naveL * 0.92,
      0.34,
      aisleH * 0.72,
      aisleBays,
      0.52,
      0.52,
      shade(brick, 1.03),
      0,
      TG_SURF.opusTestaceum,
      true
    );
    // Sagging terracotta pent/gable roof over each side aisle
    k.saggingGableRoof(naveCenterU, av, podTop + aisleH, naveL, aisleW + 0.25, aisleW * 0.26, {
      roofColor: mix(roofBase, k.pickKilnTile(), 0.4),
      gableWallColor: brick,
      segments: 3,
      eaveOverhang: 0.32,
    });
  }

  // 4. High Opus Testaceum Clerestory Nave + Krautheimer's Signature Flying Brick Buttresses
  k.quoinedWallBox(naveCenterU, 0, podTop, naveL + 0.3, naveW, naveH, {
    wallColor: brick,
    quoinColor: trav,
    surf: makeFacadeSurf(FACADE.temple, naveH * 0.48, podTop, 3.8, true),
    floors: 2,
  });

  // Recessed shadow backing + arched brick clerestory window zone
  const clereBaseY = podTop + aisleH + aisleW * 0.18;
  const clereH = Math.max(1.1, naveH - (clereBaseY - podTop) - 0.35);
  k.box(
    naveCenterU,
    0,
    clereBaseY + 0.1,
    naveL * 0.9,
    naveW + 0.06,
    clereH * 0.78,
    "#3d3028",
    undefined,
    undefined,
    0,
    true
  );
  for (const sv of [-1, 1]) {
    safeArcade(
      k,
      naveCenterU,
      sv * (naveW * 0.5 + 0.08),
      clereBaseY,
      naveL * 0.92,
      0.32,
      clereH,
      aisleBays,
      0.5,
      0.5,
      brick,
      0,
      TG_SURF.opusTestaceum
    );
  }

  // External late-antique brick buttress flyers spanning over the side-aisle roofs
  const nButtress = Math.max(3, Math.min(6, Math.round(naveL / 7.5)));
  for (let i = 0; i < nButtress; i++) {
    const bu =
      naveBackU + 1.8 + ((naveL - 3.6) * i) / Math.max(1, nButtress - 1);
    for (const sv of [-1, 1]) {
      const bv = sv * (naveW * 0.5 + aisleW * 0.48);
      k.frustum(
        bu,
        bv,
        podTop + aisleH * 0.85,
        0.78,
        aisleW * 0.88,
        (naveH - aisleH) * 0.78,
        0.68,
        aisleW * 0.38,
        brickDark,
        TG_SURF.opusTestaceum
      );
    }
  }

  // East facade Paleochristian triple-lancet window arcade & travertine gable cornice
  k.box(
    naveFrontU,
    0,
    podTop + naveH - 0.36,
    0.55,
    naveW + 0.65,
    0.38,
    trav,
    TG_SURF.travertineAshlar
  );
  const frontWinY = podTop + naveH * 0.56;
  const frontWinH = Math.max(1.4, naveH * 0.32);
  k.box(
    naveFrontU + 0.04,
    0,
    frontWinY + 0.08,
    0.22,
    naveW * 0.62,
    frontWinH * 0.82,
    "#3d3028",
    undefined,
    undefined,
    0,
    true
  );
  safeArcade(
    k,
    naveFrontU + 0.14,
    0,
    frontWinY,
    naveW * 0.68,
    0.34,
    frontWinH,
    3,
    0.56,
    0.52,
    trav,
    Math.PI / 2,
    TG_SURF.travertineAshlar,
    true
  );

  // Sagging 6-swatch kiln-terracotta nave gable roof with antefixes
  const naveRoofH = Math.max(1.8, naveW * 0.25);
  k.saggingGableRoof(naveCenterU, 0, podTop + naveH, naveL + 0.4, naveW, naveRoofH, {
    roofColor: roofBase,
    gableWallColor: brick,
    segments: 4,
    eaveOverhang: 0.46,
    antefixes: true,
  });

  // 5. Continuous Projecting Transept (`style: "early christian basilica"`)
  k.quoinedWallBox(transeptCenterU, 0, podTop, transeptL, transeptW, transeptH, {
    wallColor: shade(brick, 1.02),
    quoinColor: trav,
    surf: TG_SURF.opusTestaceum,
    floors: 2,
  });
  for (const sv of [-1, 1]) {
    safeArcade(
      k,
      transeptCenterU,
      sv * (transeptW * 0.5 + 0.06),
      podTop + transeptH * 0.46,
      transeptL * 0.78,
      0.32,
      transeptH * 0.42,
      2,
      0.48,
      0.5,
      brick,
      0,
      TG_SURF.opusTestaceum,
      true
    );
  }
  k.saggingGableRoof(
    transeptCenterU,
    0,
    podTop + transeptH,
    transeptW,
    transeptL,
    Math.max(1.5, transeptL * 0.24),
    {
      roofColor: mix(roofBase, TG_ROMAN_PALETTE.kilnTiles[3], 0.45),
      gableWallColor: brick,
      turn: Math.PI / 2,
      segments: 3,
      eaveOverhang: 0.42,
      antefixes: true,
    }
  );

  // 6. Semicircular Western Brick Apse + Concha Half-Dome & Flanking Pastophoria
  const apseH = transeptH * 0.82;
  k.cyl(apseCenterU, 0, podTop, apseR, apseH, brickDark, 20, undefined, TG_SURF.opusTestaceum);
  k.ring(apseCenterU, 0, podTop + apseH - 0.34, apseR + 0.32, apseR + 0.32, 0.55, 0.36, trav, {
    a0: Math.PI * 0.5,
    a1: Math.PI * 1.5,
    seg: 18,
    surf: TG_SURF.travertineAshlar,
  });
  k.dome(
    apseCenterU,
    0,
    podTop + apseH,
    apseR + 0.24,
    apseR * 0.48,
    TG_ROMAN_PALETTE.kilnTiles[2],
    18,
    TG_SURF.terracottaRoof
  );

  // Flanking Pastophoria (Prothesis & Diaconicon sacristy chambers)
  const pastL = Math.max(2.2, apseR * 0.95);
  const pastW = Math.max(2.2, aisleW * 0.85);
  const pastH = aisleH * 0.88;
  for (const sv of [-1, 1]) {
    const pv = sv * (naveW * 0.5 + pastW * 0.46);
    const pu = transeptCenterU - transeptL * 0.5 - pastL * 0.42;
    if (pu - pastL * 0.5 > -L * 0.5 + 0.2) {
      k.quoinedWallBox(pu, pv, podTop, pastL, pastW, pastH, {
        wallColor: shade(brick, 0.94),
        quoinColor: trav,
        surf: TG_SURF.opusTestaceum,
        floors: 1,
      });
      k.hip(
        pu,
        pv,
        podTop + pastH,
        pastL + 0.45,
        pastW + 0.45,
        pastW * 0.28,
        k.pickKilnTile(),
        TG_SURF.terracottaRoof
      );
    }
  }

  // 7. Open Spolia Colonnaded Narthex Porch (`+u`) + Bronze Cantharus Fountain
  const narthexH = aisleH * 0.86;
  const colCount = 6;
  const spoliaSwatches = [
    TG_ROMAN_PALETTE.cipollino,
    marble,
    TG_ROMAN_PALETTE.gialloAntico,
    "#a49d95",
    TG_ROMAN_PALETTE.gialloAntico,
    TG_ROMAN_PALETTE.cipollino,
  ];
  // Side screen piers framing the narthex ends
  for (const sv of [-1, 1]) {
    k.box(
      narthexCenterU,
      sv * (bodyW * 0.5 - 0.55),
      podTop,
      narthexD,
      1.1,
      narthexH,
      brick,
      TG_SURF.opusTestaceum
    );
  }
  const colSpanV = bodyW - 3.0;
  for (let i = 0; i < colCount; i++) {
    const cv = -colSpanV * 0.5 + (colSpanV * i) / Math.max(1, colCount - 1);
    const colC = spoliaSwatches[i % spoliaSwatches.length];
    k.col(
      narthexFrontU - 0.65,
      cv,
      podTop,
      Math.max(0.26, narthexH * 0.055),
      narthexH * 0.88,
      i % 2 === 0 ? "ionic" : "corinthian",
      colC
    );
  }
  // Narthex travertine entablature + lean-to terracotta roof
  k.box(
    narthexCenterU,
    0,
    podTop + narthexH * 0.88,
    narthexD + 0.35,
    bodyW + 0.3,
    narthexH * 0.12,
    trav,
    TG_SURF.travertineAshlar
  );
  k.saggingGableRoof(
    narthexCenterU,
    0,
    podTop + narthexH,
    bodyW,
    narthexD,
    Math.max(0.95, narthexD * 0.22),
    {
      roofColor: TG_ROMAN_PALETTE.kilnTiles[0],
      gableWallColor: brick,
      turn: Math.PI / 2,
      segments: 3,
      eaveOverhang: 0.34,
    }
  );

  // Papal Station Liturgical Cantharus (bronze pinecone ablution basin before the central portal)
  const cantU = narthexFrontU - 0.1;
  k.cyl(cantU, 0, podTop, 0.85, 0.55, marble, 14, 0.95, TG_SURF.travertineAshlar);
  k.cyl(cantU, 0, podTop + 0.42, 0.72, 0.18, TG_ROMAN_PALETTE.ceruleanWater, 14);
  k.cyl(
    cantU,
    0,
    podTop + 0.55,
    0.22,
    0.58,
    TG_ROMAN_PALETTE.giltBronze,
    8,
    0.06,
    undefined,
    undefined,
    true
  );

  // 8. Tiny Glade Storytelling Details: Palatine cypresses, damp brick moss, climbing ivy
  for (const sv of [-1, 1]) {
    const cyV = sv * (totW * 0.43);
    const cyU = apseCenterU + 1.2;
    if (Math.abs(cyV) < W * 0.47 && Math.abs(cyU) < L * 0.47) {
      k.cypress(cyU, cyV, y + 0.38, Math.min(10.5, totH * 0.58));
    }
    k.climbingIvy(
      naveCenterU + sv * (naveL * 0.24),
      sv * (bodyW * 0.5),
      y + 0.42,
      podH + aisleH * 0.55,
      sv > 0 ? Math.PI * 0.5 : -Math.PI * 0.5
    );
    k.mossCushions(
      subCenterU + sv * (mainSubL * 0.18),
      sv * (bodyW * 0.5 - 0.15),
      podTop + 0.05,
      3.4,
      0.55,
      4,
      0.34
    );
  }

  return k.out;
}

// ---------------------------------------------------------------------------------------------------
// 2. Baths of Caracalla — Thermae Antoninianae (`a2-baths-caracalla`)
// DeLaine (1997), JRA Suppl. 25; Platner-Ashby (1929), pp. 520–524; LTUR V, s.v. Thermae Antoninianae;
// Historia Augusta, Caracalla 9.4–5; Procopius, Wars 5.19.
// Dedicated 216 CE on a terraced artificial platform on the Little Aventine: outer peribolos with NE
// tabernae, lateral semicircular lecture exedrae, SW Aqua Antoniniana stadium cisterns & twin Greek/Latin
// libraries, surrounding the 38 m cross-vaulted central bath block (Natatio, Frigidarium, Tepidarium,
// 35 m domed circular Caldarium, and twin colonnaded Palaestrae).
// ---------------------------------------------------------------------------------------------------

function buildBathsOfCaracalla(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;

  const pL = Math.max(60, L * 0.96);
  const pW = Math.max(44, W * 0.96);
  const maxH = Math.max(16, H);

  const brick = TG_ROMAN_PALETTE.opusBrick;
  const brickDark = TG_ROMAN_PALETTE.opusBrickDark;
  const trav = TG_ROMAN_PALETTE.travertine;
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const granite = "#8d8984";
  const giallo = TG_ROMAN_PALETTE.gialloAntico;
  const porphyry = TG_ROMAN_PALETTE.porphyry;
  const water = TG_ROMAN_PALETTE.ceruleanWater;

  // 1. Artificial Little Aventine Substructure Terrace (`podH`)
  const podH = Math.max(1.8, Math.min(4.2, maxH * 0.11));
  k.box(0, 0, y, pL, pW, podH * 0.24, shade(trav, 0.93), TG_SURF.travertineAshlar);
  k.box(
    0,
    0,
    y + podH * 0.24,
    pL - 1.2,
    pW - 1.2,
    podH * 0.62,
    brickDark,
    TG_SURF.opusTestaceum
  );
  // Service cryptoporticus arches along the NE (-v) lower terrace revetment
  safeArcade(
    k,
    0,
    -pW * 0.5 + 0.85,
    y + podH * 0.2,
    pL * 0.82,
    1.2,
    podH * 0.66,
    Math.max(10, Math.round(pL / 18)),
    0.54,
    0.5,
    brickDark,
    0,
    TG_SURF.opusTestaceum
  );
  k.box(
    0,
    0,
    y + podH * 0.86,
    pL - 0.4,
    pW - 0.4,
    podH * 0.14,
    trav,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );

  const terraceY = y + podH;
  const remH = Math.max(12, maxH - podH);

  // Xystus garden terrace surrounding the central bath block (warm gravel earth & layered Mediterranean planting)
  const gardenPad = Math.min(12, pW * 0.06);
  k.gardenBed(0, 0, terraceY, pL - gardenPad * 2, pW - gardenPad * 2, {
    earthHeight: 0.18,
    density: 0.65,
  });
  // Axial marble walkways linking outer propylaea and exedrae to the central corpus
  k.box(0, 0, terraceY + 0.18, pL * 0.24, pW - gardenPad * 1.4, 0.08, trav, undefined, TG_SURF.marblePaving);
  k.box(0, -pW * 0.04, terraceY + 0.18, pL - gardenPad * 1.4, pW * 0.16, 0.08, trav, undefined, TG_SURF.marblePaving);

  // 2. Outer Peribolos Enclosure: NE Tabernae, Lateral Exedrae, SW Cistern Stadium & Twin Libraries
  const peribH = remH * 0.24;
  const frontRangeD = Math.max(3.5, pW * 0.036);
  const frontRangeV = -pW * 0.5 + frontRangeD * 0.5 + 0.6;

  // NE Two-Storey Tabernae & Portico Range with 4 Propylaea Portals
  const segLen = (pL * 0.88) / 3;
  for (let i = 0; i < 3; i++) {
    const su = (i - 1) * (segLen + pL * 0.025);
    safeArcade(
      k,
      su,
      frontRangeV,
      terraceY,
      segLen * 0.9,
      frontRangeD,
      peribH * 0.86,
      Math.max(4, Math.round(segLen / 10)),
      0.58,
      0.52,
      brick,
      0,
      TG_SURF.opusTestaceum
    );
    k.hip(
      su,
      frontRangeV,
      terraceY + peribH * 0.86,
      segLen * 0.92,
      frontRangeD + 0.8,
      frontRangeD * 0.28,
      k.pickKilnTile(),
      TG_SURF.terracottaRoof
    );
  }
  for (const pu of [-pL * 0.31, -pL * 0.1, pL * 0.1, pL * 0.31]) {
    const propW = Math.max(4.5, pL * 0.036);
    k.quoinedWallBox(pu, frontRangeV, terraceY, propW, frontRangeD * 1.25, peribH * 1.08, {
      wallColor: trav,
      quoinColor: marble,
      surf: TG_SURF.grandAshlar,
      floors: 1,
    });
    k.pedimentedRoof(
      pu,
      frontRangeV,
      terraceY + peribH * 1.08,
      frontRangeD * 1.3,
      propW,
      peribH * 0.18,
      {
        marbleColor: marble,
        roofColor: TG_ROMAN_PALETTE.kilnTiles[1],
        pitch: 0.16,
        turn: -Math.PI / 2,
      }
    );
  }

  // Lateral NW & SE Semicircular Exedrae (apsidal lecture halls, octagonal domed nymphaea & colonnades)
  const exedraR = Math.min(pL * 0.068, pW * 0.15);
  const sideWallTh = Math.max(2.4, pL * 0.014);
  for (const su of [-1, 1]) {
    const wallU = su * (pL * 0.5 - exedraR - 1.2);
    // Straight perimeter portico segments north and south of the great exedra
    const segSpanV = Math.max(8, pW * 0.42 - exedraR);
    for (const sv of [-1, 1]) {
      const segV = sv * (exedraR + segSpanV * 0.5);
      k.box(wallU, segV, terraceY, sideWallTh, segSpanV, peribH * 0.78, brick, TG_SURF.opusTestaceum);
      k.hip(
        wallU,
        segV,
        terraceY + peribH * 0.78,
        segSpanV + 0.5,
        sideWallTh + 0.8,
        sideWallTh * 0.28,
        k.pickKilnTile(),
        TG_SURF.terracottaRoof,
        Math.PI / 2
      );
    }

    // Projecting semicircular Peribolos Exedra curving outward toward ±pL/2
    const a0 = su > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
    const a1 = su > 0 ? Math.PI * 0.5 : Math.PI * 1.5;
    k.ring(wallU, 0, terraceY, exedraR, exedraR * 1.15, sideWallTh * 1.1, peribH * 0.96, brick, {
      a0,
      a1,
      seg: 24,
      surf: TG_SURF.opusTestaceum,
      top: TG_SURF.terracottaRoof,
    });
    // Colonnaded screen across the inner chord of the exedra
    k.colRow(
      wallU - su * 1.2,
      -exedraR * 0.88,
      wallU - su * 1.2,
      exedraR * 0.88,
      8,
      terraceY,
      peribH * 0.76,
      Math.max(0.35, peribH * 0.045),
      "corinthian",
      marble
    );
    // Octagonal domed hall ("Planetarium" / lecture rotunda) crowning the exedra apex
    const octU = wallU + su * (exedraR * 0.52);
    const octR = exedraR * 0.36;
    k.cyl(octU, 0, terraceY, octR, peribH * 1.15, brickDark, 8, undefined, TG_SURF.opusTestaceum);
    k.steppedDome(octU, 0, terraceY + peribH * 1.15, octR * 0.96, peribH * 0.48, {
      stepCount: 3,
      domeColor: TG_ROMAN_PALETTE.leadDome,
      oculusRadius: octR * 0.18,
      seg: 16,
    });
  }

  // SW Rear Enclosure: Aqua Antoniniana 64-Chamber Cisterns, Stepped Stadium Cavea & Twin Libraries
  const rearD = Math.max(6, pW * 0.085);
  const rearV = pW * 0.5 - rearD * 0.5 - 0.8;
  const cisternL = pL * 0.38;
  // Two-tier vaulted brick reservoir wall
  k.box(0, rearV + rearD * 0.22, terraceY, cisternL, rearD * 0.52, peribH * 1.12, brickDark, TG_SURF.opusTestaceum);
  k.box(
    0,
    rearV + rearD * 0.22,
    terraceY + peribH * 1.12,
    cisternL + 0.8,
    rearD * 0.56,
    0.55,
    trav,
    TG_SURF.travertineAshlar
  );
  // Stepped marble Stadium seating tiers descending toward the Caldarium gardens
  const caveaSteps = 5;
  for (let s = 0; s < caveaSteps; s++) {
    const frac = s / caveaSteps;
    const stepD = rearD * 0.48 * (1 - frac * 0.72);
    const stepH = peribH * 0.68 * (1 - frac * 0.78);
    k.box(
      0,
      rearV - rearD * 0.04 - frac * rearD * 0.22,
      terraceY,
      cisternL * 0.94,
      stepD,
      stepH,
      shade(marble, 0.98 - frac * 0.03),
      TG_SURF.travertineAshlar,
      TG_SURF.marblePaving
    );
  }

  // Twin Symmetrical Greek & Latin Libraries (`±u` along the SW boundary)
  const libL = pL * 0.14;
  const libD = rearD * 0.92;
  const libH = peribH * 1.18;
  for (const su of [-1, 1]) {
    const lu = su * (pL * 0.3);
    k.quoinedWallBox(lu, rearV, terraceY, libL, libD, libH, {
      wallColor: brick,
      quoinColor: trav,
      surf: TG_SURF.opusTestaceum,
      floors: 2,
    });
    // Tetrastyle Corinthian marble portico facing the garden (-v)
    k.colRow(
      lu - libL * 0.36,
      rearV - libD * 0.5 - 0.8,
      lu + libL * 0.36,
      rearV - libD * 0.5 - 0.8,
      6,
      terraceY,
      libH * 0.82,
      Math.max(0.38, libH * 0.045),
      "corinthian",
      marble
    );
    k.box(
      lu,
      rearV - libD * 0.5 - 0.5,
      terraceY + libH * 0.82,
      libL * 0.82,
      1.4,
      libH * 0.12,
      trav,
      TG_SURF.travertineAshlar
    );
    k.saggingGableRoof(lu, rearV, terraceY + libH, libL, libD, Math.max(1.8, libD * 0.22), {
      roofColor: TG_ROMAN_PALETTE.kilnTiles[2],
      gableWallColor: brick,
      segments: 3,
      eaveOverhang: 0.45,
      antefixes: true,
    });
  }

  // 3. The Colossal Central Bath Block (Corpus Centrale: ~214 m × 114 m × 38 m)
  const bL = pL * 0.53;
  const bW = pW * 0.46;
  const bathV = -pW * 0.03;
  const bathY = terraceY + 0.55;

  // Marble-revetted stylobate of the central bathhouse
  k.box(0, bathV, terraceY, bL + 1.6, bW + 1.6, 0.55, marble, TG_SURF.grandAshlar, TG_SURF.marblePaving);

  const wingH = remH * 0.5;
  const frigWallH = remH * 0.74;
  const frigVaultH = remH * 0.24;

  // Flanking Apodyteria, Unctoria, Sudatoria & Cella Solearis Wings
  const sideWingL = bL * 0.16;
  for (const su of [-1, 1]) {
    const wu = su * (bL * 0.5 - sideWingL * 0.5);
    k.quoinedWallBox(wu, bathV, bathY, sideWingL, bW * 0.92, wingH, {
      wallColor: brick,
      quoinColor: trav,
      surf: makeFacadeSurf(FACADE.temple, wingH * 0.48, bathY, 6.2, true),
      floors: 2,
    });
    k.vault(
      wu,
      bathV,
      bathY + wingH,
      bW * 0.88,
      sideWingL * 0.86,
      sideWingL * 0.18,
      TG_ROMAN_PALETTE.kilnTiles[3],
      Math.PI / 2,
      TG_SURF.terracottaRoof,
      10
    );

    // North & South enclosing ranges around each inner Palaestra courtyard
    const palCenterU = su * (bL * 0.25);
    const palOuterL = bL * 0.2;
    const rangeDepth = bW * 0.16;
    for (const sv of [-1, 1]) {
      const rv = bathV + sv * (bW * 0.46 - rangeDepth * 0.5);
      k.quoinedWallBox(palCenterU, rv, bathY, palOuterL, rangeDepth, wingH * 0.94, {
        wallColor: shade(brick, 0.98),
        quoinColor: trav,
        surf: TG_SURF.opusTestaceum,
        floors: 2,
      });
      k.saggingGableRoof(
        palCenterU,
        rv,
        bathY + wingH * 0.94,
        palOuterL,
        rangeDepth,
        Math.max(1.4, rangeDepth * 0.2),
        {
          roofColor: k.pickKilnTile(),
          gableWallColor: brick,
          segments: 2,
        }
      );
    }

    // Open Inner Palaestra Exercise Court (opus sectile mosaic floor + Giallo Antico colonnades)
    const courtL = palOuterL * 0.82;
    const courtW = bW * 0.54;
    k.box(
      palCenterU,
      bathV,
      bathY + 0.04,
      courtL,
      courtW,
      0.16,
      giallo,
      undefined,
      TG_SURF.opusSectileSquare
    );
    const colH = wingH * 0.52;
    for (const cv of [bathV - courtW * 0.44, bathV + courtW * 0.44]) {
      k.colRow(
        palCenterU - courtL * 0.42,
        cv,
        palCenterU + courtL * 0.42,
        cv,
        6,
        bathY + 0.2,
        colH,
        Math.max(0.34, colH * 0.048),
        "corinthian",
        giallo
      );
    }
    // Semicircular inner Palaestra apse + Farnese-style bronze athletic statue
    k.ring(
      palCenterU,
      bathV,
      bathY + 0.2,
      courtL * 0.34,
      courtW * 0.28,
      1.2,
      wingH * 0.72,
      brickDark,
      {
        a0: su > 0 ? -Math.PI * 0.5 : Math.PI * 0.5,
        a1: su > 0 ? Math.PI * 0.5 : Math.PI * 1.5,
        seg: 16,
        surf: TG_SURF.opusTestaceum,
      }
    );
    k.statue(
      palCenterU,
      bathV,
      bathY + 0.2,
      Math.min(4.4, wingH * 0.32),
      TG_ROMAN_PALETTE.agedBronze,
      false,
      true
    );
  }

  // Open-Air Olympic Natatio Swimming Pool (`-v` side of central axis)
  const natL = bL * 0.3;
  const natW = bW * 0.22;
  const natV = bathV - bW * 0.28;
  // Outer north monumental wall of the Natatio (Scaenae-Frons polychrome statue screen)
  const screenD = Math.max(2.6, bW * 0.06);
  const screenV = bathV - bW * 0.46 + screenD * 0.5;
  k.quoinedWallBox(0, screenV, bathY, natL + 3.2, screenD, wingH * 1.12, {
    wallColor: brick,
    quoinColor: marble,
    surf: TG_SURF.opusTestaceum,
    floors: 2,
  });
  // Giant grey-granite columns & two tiers of marble statues facing the swimming pool
  const screenCols = 4;
  for (let i = 0; i < screenCols; i++) {
    const cu = -natL * 0.42 + (natL * 0.84 * i) / (screenCols - 1);
    k.col(
      cu,
      screenV + screenD * 0.5 + 0.55,
      bathY + 0.4,
      Math.max(0.45, wingH * 0.045),
      wingH * 0.88,
      "corinthian",
      granite
    );
    if (i < screenCols - 1) {
      const midU = cu + (natL * 0.84) / ((screenCols - 1) * 2);
      k.box(
        midU,
        screenV + screenD * 0.5 + 0.14,
        bathY + wingH * 0.14,
        natL * 0.16,
        0.28,
        wingH * 0.68,
        porphyry,
        TG_SURF.grandAshlar,
        undefined,
        0,
        true
      );
      k.statue(
        midU,
        screenV + screenD * 0.5 + 0.48,
        bathY + wingH * 0.16,
        Math.min(3.2, wingH * 0.24),
        marble,
        false,
        false
      );
    }
  }
  // Shimmering Cerulean Natatio Basin + Marble Coping Steps
  k.box(0, natV, bathY, natL + 1.6, natW + 1.6, 0.48, marble, TG_SURF.grandAshlar, TG_SURF.marblePaving);
  k.box(0, natV, bathY + 0.24, natL, natW, 0.34, water);

  // Soaring 38 m Frigidarium Basilica (`u = 0, v = bathV`)
  const frigL = bL * 0.34;
  const frigW = bW * 0.24;
  k.quoinedWallBox(0, bathV, bathY, frigL, frigW, frigWallH, {
    wallColor: brick,
    quoinColor: trav,
    surf: makeFacadeSurf(FACADE.temple, frigWallH * 0.5, bathY, 8.5, true),
    floors: 2,
  });

  // Eight colossal Egyptian grey-granite Corinthian columns + tripartite thermal lunette clerestories
  const baySpan = frigL / 3;
  for (let i = 0; i <= 3; i++) {
    const pierU = -frigL * 0.5 + i * baySpan;
    for (const sv of [-1, 1]) {
      // External brick buttress piers rising over adjacent roofs to counter groin-vault thrust
      k.box(
        pierU,
        bathV + sv * (frigW * 0.5 + 1.1),
        bathY + wingH * 0.8,
        2.2,
        2.6,
        frigWallH - wingH * 0.8,
        brickDark,
        TG_SURF.opusTestaceum
      );
      if (i > 0 && i < 3) {
        k.col(
          pierU,
          bathV + sv * (frigW * 0.5 + 0.35),
          bathY,
          Math.max(0.58, frigWallH * 0.035),
          frigWallH * 0.84,
          "corinthian",
          granite
        );
      }
    }
  }
  // Thermal clerestory lunettes high above the wing roofs
  const lunetteY = bathY + wingH + 0.8;
  const lunetteH = Math.max(1.2, frigWallH - wingH - 1.2);
  for (const sv of [-1, 1]) {
    safeArcade(
      k,
      0,
      bathV + sv * (frigW * 0.5 + 0.14),
      lunetteY,
      frigL * 0.9,
      0.48,
      lunetteH,
      3,
      0.66,
      0.46,
      brick,
      0,
      TG_SURF.opusTestaceum
    );
  }

  // Intersecting Longitudinal + 3 Transverse Barrel Vaults (Authentic 3-Bay Roman Groin Vault!)
  const vaultC = mix(brick, TG_ROMAN_PALETTE.kilnTiles[2], 0.5);
  k.vault(0, bathV, bathY + frigWallH, frigL, frigW, frigVaultH, vaultC, 0, TG_SURF.terracottaRoof, 12);
  for (let b = 0; b < 3; b++) {
    const bu = (b - 1) * baySpan;
    k.vault(
      bu,
      bathV,
      bathY + frigWallH,
      frigW * 1.06,
      baySpan * 0.88,
      frigVaultH * 0.96,
      shade(vaultC, 0.96),
      Math.PI / 2,
      TG_SURF.terracottaRoof,
      12
    );
  }

  // Tepidarium Hall (`+v` of Frigidarium)
  const tepL = frigL * 0.46;
  const tepW = bW * 0.14;
  const tepV = bathV + frigW * 0.5 + tepW * 0.5;
  const tepH = remH * 0.56;
  k.quoinedWallBox(0, tepV, bathY, tepL, tepW, tepH, {
    wallColor: brickDark,
    quoinColor: trav,
    surf: TG_SURF.opusTestaceum,
    floors: 1,
  });
  k.vault(0, tepV, bathY + tepH, tepL, tepW, tepW * 0.24, vaultC, 0, TG_SURF.terracottaRoof, 10);

  // Projecting 35 m Circular Solar Caldarium Rotunda + Stepped Concrete Dome (`+v`)
  const caldR = Math.min(bL * 0.105, bW * 0.18);
  const caldV = tepV + tepW * 0.5 + caldR * 0.72;
  const caldDrumH = remH * 0.58;
  const caldDomeH = remH * 0.28;

  // Seven radial heated plunge-pool niches (alvei) around the base of the Caldarium drum
  for (let nIdx = 0; nIdx < 7; nIdx++) {
    const ang = -Math.PI * 0.15 + (Math.PI * 1.3 * nIdx) / 6;
    const nu = Math.cos(ang) * (caldR * 0.94);
    const nv = caldV + Math.sin(ang) * (caldR * 0.94);
    k.box(
      nu,
      nv,
      bathY,
      caldR * 0.34,
      caldR * 0.28,
      caldDrumH * 0.42,
      brickDark,
      TG_SURF.opusTestaceum,
      TG_SURF.terracottaRoof,
      ang
    );
  }

  // Lower & Upper Solar Window Drum Tiers of the Caldarium
  k.cyl(0, caldV, bathY, caldR, caldDrumH * 0.52, brick, 28, undefined, TG_SURF.opusTestaceum);
  k.ellipseArcadeTier(
    0,
    caldV,
    bathY + caldDrumH * 0.52,
    caldR * 0.99,
    caldR * 0.99,
    caldDrumH * 0.48,
    14,
    Math.max(1.2, caldR * 0.12),
    brick,
    {
      archW: 0.56,
      archH: 0.52,
      surf: TG_SURF.opusTestaceum,
    }
  );
  k.steppedDome(0, caldV, bathY + caldDrumH, caldR * 0.98, caldDomeH, {
    stepCount: 5,
    domeColor: TG_ROMAN_PALETTE.leadDome,
    stepColor: trav,
    oculusRadius: caldR * 0.17,
    seg: 28,
  });

  // 4. Tiny Glade Flora & Micro-Weathering: Stone Pines, Cypresses, Moss & Ivy
  const pineH = Math.min(14.5, maxH * 0.38);
  const cypH = Math.min(11.0, maxH * 0.29);
  for (const su of [-1, 1]) {
    for (let tIdx = 0; tIdx < 3; tIdx++) {
      const tu = su * (bL * 0.5 + (pL * 0.5 - bL * 0.5) * 0.42);
      const tv = -pW * 0.28 + tIdx * (pW * 0.26);
      if (Math.abs(tu) < pL * 0.44 && Math.abs(tv) < pW * 0.42) {
        if (tIdx % 2 === 0) {
          k.stonePine(tu, tv, terraceY + 0.18, pineH);
        } else {
          k.cypress(tu, tv, terraceY + 0.18, cypH);
        }
      }
    }
    // Garden statues & damp Natatio/terrace weathering
    k.statue(
      su * (bL * 0.18),
      caldV + caldR * 0.65,
      terraceY + 0.24,
      Math.min(4.2, remH * 0.14),
      marble,
      true,
      true
    );
    k.climbingIvy(
      su * (pL * 0.26),
      -pW * 0.5 + 0.8,
      y + 0.3,
      podH * 0.92,
      -Math.PI * 0.5
    );
  }
  k.mossCushions(0, natV + natW * 0.48, bathY + 0.52, natL * 0.7, 0.8, 6, 0.45);

  return k.out;
}

// ---------------------------------------------------------------------------------------------------
// 3. Tomb of the Scipios — Sepulcrum Scipionum (`a2-tomb-scipios`)
// Coarelli (1988), Il Sepolcro degli Scipioni a Roma; LTUR IV, s.v. Sepulcrum (Corneliorum) Scipionum;
// Platner-Ashby (1929), pp. 484–486; Livy 38.56.4; Claridge (2010), pp. 363–366.
// Founded c. 280 BCE by L. Cornelius Scipio Barbatus and monumentalized c. 150–135 BCE by Scipio
// Aemilianus: rock-cut volcanic tufa hillside hypogeum fronted by a tripartite arched peperino podium
// with Republican historical triumphal frescoes, an upper order of 6 engaged Corinthian half-columns
// framing marble statues of Scipio Africanus, Scipio Asiagenus, and Q. Ennius, and Barbatus's Doric
// peperino sarcophagus.
// ---------------------------------------------------------------------------------------------------

function buildTombOfTheScipios(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;

  const tL = Math.max(12, L * 0.94);
  const tW = Math.max(7, W * 0.92);
  const tH = Math.max(5.5, H);

  const tufa = TG_ROMAN_PALETTE.anisTufa;
  const peperino = TG_ROMAN_PALETTE.peperino;
  const trav = TG_ROMAN_PALETTE.travertine;
  const stucco = TG_ROMAN_PALETTE.limewashCream;
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const pompRed = TG_ROMAN_PALETTE.pompeianRed;
  const pompOchre = TG_ROMAN_PALETTE.pompeianOchre;

  // 1. Silex-Paved Via Appia / Via Latina Crossroad Apron (`+v` front)
  const roadD = tW * 0.28;
  const roadV = tW * 0.5 - roadD * 0.5;
  k.box(
    0,
    roadV,
    y,
    tL,
    roadD,
    0.26,
    TG_ROMAN_PALETTE.silexBasalt,
    TG_SURF.travertineAshlar,
    TG_SURF.silexBasalt
  );
  // Peperino road curb (crepido) + inscribed Cornelian boundary cippi
  k.box(0, roadV - roadD * 0.46, y + 0.26, tL, 0.42, 0.22, peperino, TG_SURF.rusticAshlar);
  for (const cu of [-tL * 0.42, tL * 0.42]) {
    k.box(cu, roadV - roadD * 0.35, y + 0.26, 0.56, 0.44, 1.18, peperino, TG_SURF.travertineAshlar);
    k.dome(cu, roadV - roadD * 0.35, y + 1.44, 0.26, 0.18, peperino, 10, TG_SURF.travertineAshlar, true);
  }

  // 2. Rock-Cut Volcanic Tufa Hillside Mound (`-v` side behind the architectural facade)
  const hillD = tW - roadD;
  const hillV = -tW * 0.5 + hillD * 0.5;
  const facD = Math.max(1.25, hillD * 0.17);
  const facV = roadV - roadD * 0.5 - facD * 0.56;

  // Layered battered Aniene tufa rock massing & terraced earth tumulus
  k.frustum(
    0,
    hillV,
    y,
    tL * 0.98,
    hillD,
    tH * 0.52,
    tL * 0.9,
    hillD * 0.88,
    shade(tufa, 0.92),
    TG_SURF.rusticAshlar
  );
  k.frustum(
    0,
    hillV - hillD * 0.06,
    y + tH * 0.5,
    tL * 0.86,
    hillD * 0.78,
    tH * 0.34,
    tL * 0.72,
    hillD * 0.56,
    tufa,
    TG_SURF.rusticAshlar
  );
  // Verdant Campagna turf cap atop the rock-cut tufa hill
  k.frustum(
    0,
    hillV - hillD * 0.08,
    y + tH * 0.82,
    tL * 0.72,
    hillD * 0.56,
    tH * 0.14,
    tL * 0.54,
    hillD * 0.36,
    "#6b8640",
    TG_SURF.shrubFoliage
  );

  // Flanking rusticated tufa & peperino wing retaining walls (`±u`)
  const wingW = tL * 0.11;
  for (const su of [-1, 1]) {
    const wu = su * (tL * 0.5 - wingW * 0.5);
    k.quoinedWallBox(wu, hillV + hillD * 0.12, y, wingW, hillD * 0.72, tH * 0.58, {
      wallColor: shade(tufa, 0.95),
      quoinColor: peperino,
      surf: TG_SURF.rusticAshlar,
      floors: 1,
    });
  }

  // 3. Monumental Hellenistic Facade of Scipio Aemilianus (c. 150–135 BCE)
  const facW = tL * 0.78;
  const podH = tH * 0.44;
  const upperH = tH * 0.42;
  const entH = tH * 0.12;

  // Dark rock-cut hypogeum shadow recess behind the three portals
  k.box(0, facV - 0.15, y + 0.28, facW * 0.88, facD * 0.65, podH * 0.85, "#2b231d");

  // Lower Peperino Ashlar Podium pierced by 3 asymmetric/tripartite arched tomb portals
  // (Central main hypogeum gallery, lateral 150 BCE annex gallery, and blind West arch)
  safeArcade(
    k,
    0,
    facV,
    y + 0.26,
    facW,
    facD,
    podH,
    3,
    0.46,
    0.5,
    peperino,
    0,
    TG_SURF.grandAshlar
  );

  // Polychrome Republican Triumphal Fresco Bands across all four peperino podium piers
  for (const pierFrac of [-0.44, -0.167, 0.167, 0.44]) {
    const pierU = facW * pierFrac;
    const panelW = Math.abs(pierFrac) > 0.3 ? facW * 0.08 : facW * 0.11;
    k.box(
      pierU,
      facV + facD * 0.5 + 0.04,
      y + 0.34,
      panelW,
      0.1,
      podH * 0.45,
      pompRed,
      undefined,
      undefined,
      0,
      true
    );
    k.box(
      pierU,
      facV + facD * 0.5 + 0.05,
      y + 0.34 + podH * 0.45,
      panelW,
      0.1,
      podH * 0.32,
      pompOchre,
      undefined,
      undefined,
      0,
      true
    );
  }

  // Molded Peperino Podium Cornice
  const podTop = y + 0.26 + podH;
  k.box(
    0,
    facV + 0.08,
    podTop - 0.22,
    facW + 0.55,
    facD + 0.42,
    0.26,
    shade(peperino, 1.06),
    TG_SURF.travertineAshlar
  );

  // Upper Story: White-Stuccoed Wall with 6 Engaged Corinthian Half-Columns & 3 Livian Portrait Statues
  k.quoinedWallBox(0, facV - 0.06, podTop, facW * 0.98, facD * 0.92, upperH, {
    wallColor: stucco,
    quoinColor: peperino,
    dadoColor: pompRed,
    surf: TG_SURF.travertineAshlar,
    floors: 1,
  });

  const nCols = 6;
  const colSpan = facW * 0.9;
  const colFrontV = facV + facD * 0.44;
  for (let i = 0; i < nCols; i++) {
    const cu = -colSpan * 0.5 + (colSpan * i) / (nCols - 1);
    k.col(
      cu,
      colFrontV,
      podTop + 0.04,
      Math.max(0.24, upperH * 0.075),
      upperH * 0.94,
      "corinthian",
      stucco,
      pompRed
    );
  }

  // Three Marble Statues in the Central Intercolumniations (Livy 38.56.4: Scipio Africanus, Scipio Asiagenus, Q. Ennius)
  const bayW = colSpan / (nCols - 1);
  for (const bayIdx of [1, 2, 3]) {
    const su = -colSpan * 0.5 + (bayIdx + 0.5) * bayW;
    // Recessed red-painted statue niche
    k.box(
      su,
      colFrontV - 0.08,
      podTop + upperH * 0.14,
      bayW * 0.54,
      0.18,
      upperH * 0.72,
      pompRed,
      undefined,
      undefined,
      0,
      true
    );
    k.statue(
      su,
      colFrontV + 0.14,
      podTop + upperH * 0.14,
      Math.min(2.3, upperH * 0.64),
      bayIdx === 2 ? shade(marble, 1.02) : marble,
      false,
      false
    );
  }

  // Crowning Hellenistic Peperino Dentil Entablature, Saturnian Elogium Frieze & Protective Terracotta Coping
  const entY = podTop + upperH;
  k.box(0, facV, entY, facW + 0.35, facD + 0.25, entH * 0.42, peperino, TG_SURF.grandAshlar);
  k.box(
    0,
    facV + facD * 0.5 + 0.08,
    entY + entH * 0.12,
    facW * 0.48,
    0.14,
    entH * 0.54,
    trav,
    TG_SURF.travertineAshlar,
    undefined,
    0,
    true
  );
  k.box(
    0,
    facV + 0.1,
    entY + entH * 0.42,
    facW + 0.78,
    facD + 0.65,
    entH * 0.38,
    shade(peperino, 1.06),
    TG_SURF.travertineAshlar
  );
  // Protective kiln-terracotta eave cap over the facade cornice
  k.saggingGableRoof(0, facV, entY + entH * 0.8, facW + 0.4, facD + 0.3, Math.max(0.55, facD * 0.24), {
    roofColor: TG_ROMAN_PALETTE.kilnTiles[2],
    gableWallColor: peperino,
    segments: 3,
    eaveOverhang: 0.28,
    antefixes: true,
  });

  // 4. Forecourt Memorial: Doric-Frieze Peperino Sarcophagus of L. Cornelius Scipio Barbatus (Consul 298 BCE)
  const sarcU = -facW * 0.28;
  const sarcV = roadV - roadD * 0.14;
  k.box(sarcU, sarcV, y + 0.26, 2.95, 1.48, 0.28, trav, TG_SURF.travertineAshlar);
  k.box(sarcU, sarcV, y + 0.54, 2.65, 1.22, 0.96, peperino, TG_SURF.grandAshlar);
  // Projecting Doric triglyph-and-rosette lid + twin Ionic bolster volutes (pulvini)
  k.box(sarcU, sarcV, y + 1.5, 2.82, 1.34, 0.24, shade(peperino, 1.06), TG_SURF.travertineAshlar);
  for (const du of [-1.15, 1.15]) {
    k.cyl(sarcU + du, sarcV, y + 1.74, 0.2, 0.28, peperino, 10, 0.2, TG_SURF.travertineAshlar, undefined, true);
  }

  // 5. Tiny Glade Flora & Weathering: Funeral Cypresses, Umbrella Stone Pine, Tufa Moss & Hedera Ivy
  const hillTopY = y + tH * 0.84;
  k.stonePine(tL * 0.14, hillV - hillD * 0.08, hillTopY, Math.min(9.6, tH * 1.15));
  k.cypress(-tL * 0.24, hillV - hillD * 0.04, hillTopY - 0.2, Math.min(8.2, tH * 1.02));
  k.cypress(tL * 0.32, hillV + hillD * 0.04, y + tH * 0.52, Math.min(7.4, tH * 0.92));

  for (const su of [-1, 1]) {
    k.climbingIvy(
      su * (facW * 0.48),
      facV + facD * 0.45,
      y + 0.3,
      podH + upperH * 0.65,
      Math.PI * 0.5
    );
    k.mossCushions(
      su * (facW * 0.26),
      facV + facD * 0.3,
      podTop + 0.06,
      2.6,
      0.5,
      4,
      0.34
    );
  }

  return k.out;
}

// ---------------------------------------------------------------------------------------------------
// 4. 'Arch of Drusus' — Fornix Aquae Antoninianae (`a2-arch-drusus`)
// Platner-Ashby (1929), s.v. Arcus Drusi / Aqua Antoniniana; LTUR I, s.v. Aqua Antoniniana;
// Claridge (2010), pp. 366–367; Lanciani FUR, pl. 46.
// Built 212–216 CE by Caracalla to carry the Aqua Antoniniana branch aqueduct across the Via Appia
// just inside Porta Appia: travertine opus quadratum single archway framed on both faces by free-standing
// pairs of Giallo Antico (Numidian yellow marble) Composite/Corinthian columns on tall white Carrara
// marble pedestals, crowned by triangular marble pediments and the brick-faced aqueduct specus above.
// ---------------------------------------------------------------------------------------------------

function buildArchOfDrusus(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;

  const aL = Math.max(6.0, L * 0.92);
  const aW = Math.max(3.0, W * 0.88);
  const aH = Math.max(6.5, H);

  const trav = TG_ROMAN_PALETTE.travertine;
  const travWarm = TG_ROMAN_PALETTE.travertineWarm;
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const giallo = TG_ROMAN_PALETTE.gialloAntico;
  const brick = TG_ROMAN_PALETTE.opusBrick;
  const brickDark = TG_ROMAN_PALETTE.opusBrickDark;

  // Bounded depth allocation so free-standing column pedestals stay strictly inside `[-W/2, +W/2]`
  const pierD = aW * 0.62;
  const colProjV = aW * 0.16;

  // 1. Silex-Basalt Via Appia Roadway & Wheel-Guard Curbstones (`crepidines`) through the Archway
  const archSpanU = aL * 0.38;
  k.box(
    0,
    0,
    y,
    archSpanU + 1.2,
    W * 0.96,
    0.18,
    TG_ROMAN_PALETTE.silexBasalt,
    undefined,
    TG_SURF.silexBasalt
  );
  for (const su of [-1, 1]) {
    k.box(
      su * (archSpanU * 0.5 + 0.18),
      0,
      y + 0.18,
      0.36,
      pierD + 0.4,
      0.22,
      trav,
      TG_SURF.travertineAshlar
    );
  }

  // 2. Main Travertine Opus Quadratum Fornix Body (`y` to `bodyTop`)
  const mainSpanL = aL * 0.82;
  const bodyH = aH * 0.66;
  const entH = aH * 0.09;
  const atticH = aH * 0.25;

  // Base travertine plinth blocks under the two massive piers
  const pierW = (mainSpanL - archSpanU) * 0.5;
  for (const su of [-1, 1]) {
    const pu = su * (archSpanU * 0.5 + pierW * 0.5);
    k.box(pu, 0, y, pierW + 0.28, pierD + 0.28, 0.42, shade(trav, 0.94), TG_SURF.grandAshlar);
  }

  // Central vaulted travertine archway over the Via Appia
  safeArcade(
    k,
    0,
    0,
    y + 0.18,
    mainSpanL,
    pierD,
    bodyH - 0.18,
    1,
    archSpanU / mainSpanL,
    0.52,
    trav,
    0,
    TG_SURF.grandAshlar
  );

  // Flanking Opus Testaceum Aqueduct Shoulder Stubs (`±u`) showing the severed side arches of the Aqua Antoniniana
  const stubW = Math.max(0.45, (aL - mainSpanL) * 0.5);
  for (const su of [-1, 1]) {
    const stu = su * (mainSpanL * 0.5 + stubW * 0.5 - 0.04);
    k.quoinedWallBox(stu, 0, y, stubW, pierD * 0.84, bodyH * 0.94, {
      wallColor: brickDark,
      quoinColor: travWarm,
      surf: TG_SURF.opusTestaceum,
      floors: 2,
      quoins: false,
    });
  }

  // Impost moldings & sculpted travertine scroll keystones on both Via Appia faces (`±v`)
  const impostY = y + bodyH * 0.52;
  for (const sv of [-1, 1]) {
    for (const su of [-1, 1]) {
      const pu = su * (archSpanU * 0.5 + pierW * 0.5);
      k.box(
        pu,
        sv * (pierD * 0.5 + 0.05),
        impostY,
        pierW + 0.18,
        0.16,
        0.24,
        marble,
        TG_SURF.travertineAshlar,
        undefined,
        0,
        true
      );
      // Recessed marble decorative niche on each pier face between the columns
      k.box(
        pu,
        sv * (pierD * 0.5 + 0.04),
        y + bodyH * 0.28,
        pierW * 0.42,
        0.12,
        bodyH * 0.34,
        shade(trav, 0.88),
        undefined,
        undefined,
        0,
        true
      );
    }
    // Projecting marble keystone at the crown of the radial voussoir arch
    k.frustum(
      0,
      sv * (pierD * 0.5 + 0.08),
      y + bodyH - 0.72,
      0.42,
      0.24,
      0.68,
      0.58,
      0.28,
      marble,
      TG_SURF.grandAshlar,
      0,
      true
    );
  }

  // 3. Free-Standing Giallo Antico Columns on Tall White Carrara Marble Pedestals (North & South Faces)
  const pedH = bodyH * 0.25;
  const colH = bodyH * 0.68;
  const colR = Math.max(0.22, bodyH * 0.048);
  const pedW = Math.max(0.68, colR * 2.75);
  const pedD = Math.min(pedW, colProjV * 1.6);

  const colOffsetsU = [
    -(archSpanU * 0.5 + pierW * 0.24),
    -(archSpanU * 0.5 + pierW * 0.78),
    archSpanU * 0.5 + pierW * 0.24,
    archSpanU * 0.5 + pierW * 0.78,
  ];

  for (const sv of [-1, 1]) {
    const cv = sv * (pierD * 0.5 + colProjV * 0.68);
    for (const cu of colOffsetsU) {
      // Molded white Carrara marble pedestal
      k.box(cu, cv, y, pedW * 1.1, pedD * 1.08, pedH * 0.2, trav, TG_SURF.travertineAshlar);
      k.box(cu, cv, y + pedH * 0.2, pedW * 0.94, pedD * 0.94, pedH * 0.66, marble, TG_SURF.grandAshlar);
      k.box(cu, cv, y + pedH * 0.86, pedW * 1.08, pedD * 1.06, pedH * 0.14, marble, TG_SURF.travertineAshlar);

      // Giallo Antico (Numidian yellow marble) shaft with Composite/Corinthian capital
      k.col(cu, cv, y + pedH, colR, colH, "corinthian", giallo);

      // Projecting resaut entablature block over each column
      k.box(
        cu,
        cv - sv * 0.08,
        y + pedH + colH,
        pedW * 1.08,
        pedD * 1.18,
        entH,
        marble,
        TG_SURF.grandAshlar
      );
    }
  }

  // 4. Main Marble Entablature + Projecting Triangular Pediment on Each Face
  const entBaseY = y + bodyH;
  k.box(0, 0, entBaseY, mainSpanL + 0.36, pierD + 0.36, entH * 0.62, marble, TG_SURF.grandAshlar);
  k.box(
    0,
    0,
    entBaseY + entH * 0.62,
    mainSpanL + 0.68,
    pierD + 0.68,
    entH * 0.38,
    shade(marble, 1.04),
    TG_SURF.travertineAshlar
  );

  // Classicizing Severan triangular marble pediment spanning the central archway on both ±v faces
  const pedSpanW = archSpanU + pierW * 0.95;
  const pedTriH = Math.max(0.68, pedSpanW * 0.14);
  for (const sv of [-1, 1]) {
    k.gable(
      0,
      sv * (pierD * 0.5 + colProjV * 0.42),
      entBaseY + entH,
      0.56,
      pedSpanW,
      pedTriH,
      TG_ROMAN_PALETTE.kilnTiles[1],
      TG_SURF.terracottaRoof,
      marble,
      Math.PI / 2
    );
  }

  // 5. Crowning Aqua Antoniniana Opus Testaceum Aqueduct Specus (Water Conduit Attic)
  const atticBaseY = entBaseY + entH;
  const specusOuterD = pierD * 0.92;
  const specusWallTh = Math.max(0.42, specusOuterD * 0.26);
  const channelInnerD = Math.max(0.5, specusOuterD - specusWallTh * 2);

  // Travertine-and-brick aqueduct floor bed across full `aL`
  k.box(
    0,
    0,
    atticBaseY,
    aL,
    specusOuterD,
    atticH * 0.36,
    travWarm,
    TG_SURF.travertineAshlar
  );

  // Opus testaceum side walls of the Aqua Antoniniana specus + Dedicatory marble panel
  for (const sv of [-1, 1]) {
    const swV = sv * (specusOuterD * 0.5 - specusWallTh * 0.5);
    k.quoinedWallBox(0, swV, atticBaseY + atticH * 0.36, aL, specusWallTh, atticH * 0.52, {
      wallColor: brick,
      quoinColor: trav,
      surf: TG_SURF.opusTestaceum,
      floors: 1,
    });
    // Framed Severan marble inscription tablet on the attic face
    k.box(
      0,
      sv * (specusOuterD * 0.5 + 0.05),
      atticBaseY + atticH * 0.42,
      mainSpanL * 0.46,
      0.12,
      atticH * 0.38,
      marble,
      TG_SURF.grandAshlar,
      undefined,
      0,
      true
    );
  }

  // Hydraulic opus signinum waterproof channel bed + Cerulean water flow inside the specus
  k.box(
    0,
    0,
    atticBaseY + atticH * 0.36,
    aL * 0.98,
    channelInnerD,
    atticH * 0.24,
    TG_ROMAN_PALETTE.ceruleanWater
  );

  // Travertine inspection capstones covering the central portion of the specus + terracotta ridge coping
  k.box(
    0,
    0,
    atticBaseY + atticH * 0.88,
    mainSpanL * 0.76,
    specusOuterD + 0.24,
    atticH * 0.12,
    trav,
    TG_SURF.travertineAshlar
  );
  k.gable(
    0,
    0,
    atticBaseY + atticH,
    mainSpanL * 0.74,
    specusOuterD + 0.32,
    Math.max(0.36, specusOuterD * 0.14),
    TG_ROMAN_PALETTE.kilnTiles[2],
    TG_SURF.terracottaRoof,
    trav
  );

  // 6. Tiny Glade Piranesian Storytelling: Damp Specus Moss Cushions & Climbing Via Appia Ivy
  k.mossCushions(
    0,
    0,
    atticBaseY + atticH * 0.98,
    mainSpanL * 0.65,
    specusOuterD * 0.7,
    5,
    0.32
  );
  k.mossCushions(
    -archSpanU * 0.5 - pierW * 0.5,
    0,
    y + 0.45,
    pierW * 0.6,
    pierD * 0.6,
    3,
    0.28
  );
  k.climbingIvy(
    archSpanU * 0.5 + pierW * 0.85,
    pierD * 0.46,
    y + 0.42,
    bodyH * 0.88,
    Math.PI * 0.5
  );
  k.climbingIvy(
    -mainSpanL * 0.48,
    -pierD * 0.44,
    atticBaseY,
    atticH * 0.85,
    -Math.PI * 0.5
  );

  return k.out;
}

// ---------------------------------------------------------------------------------------------------
// Exported Monument Blueprint Shard `m26`
// ---------------------------------------------------------------------------------------------------

export const MONUMENT_SHARD_M26: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a2-sant-anastasia",
      title: "Sant'Anastasia al Palatino",
      latinName: "Titulus Sanctae Anastasiae sub Palatio",
      category: "monument",
      culture: "roman",
      eraSpan: [350, 2100],
      landmarkIds: ["a2-sant-anastasia"],
      dimensionsM: [61.4, 31.6, 18],
      materials: [
        "opus testaceum brick",
        "travertine ashlar",
        "spolia cipollino & giallo antico marble",
        "kiln terracotta tile",
      ],
      tinyGladeDetails: [
        "1st–3rd c. CE Severan brick tabernae arcade substruction along the Circus Maximus street",
        "Latin-cross 4th-century titulus basilica with high clerestory nave, lower aisles, and continuous projecting transept",
        "External late-antique brick buttressing flyers spanning over the side-aisle roofs",
        "Semicircular western brick apse with terracotta half-dome concha and flanking pastophoria sacristies",
        "Open spolia-colonnaded narthex porch with gilt-bronze pinecone cantharus ablution basin",
        "6-swatch sagging kiln-terracotta gable roofs, travertine quoins, Palatine cypresses, moss cushions, and climbing ivy",
      ],
      historicalSources: [
        "Krautheimer, Corpus Basilicarum Christianarum Romae I (1937), pp. 42–63",
        "LTUR I, s.v. S. Anastasia, titulus (P. Testini / F. Guidobaldi)",
        "Platner-Ashby (1929), Topographical Dictionary of Ancient Rome",
        "Lanciani FUR, pl. 29; Claridge, Rome (2010), pp. 292–294",
      ],
      districtTag: "Palatine",
      audit: {
        passed: true,
        auditedBy: "critic-c05",
        vertexCount: 22194,
        triangleCount: 10186,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Fixed swapped-axis transept end-wall window arcades (turn=0) and replaced horizontal oculus ring with an authentic Paleochristian triple-lancet arched facade clerestory; verified Severan tabernae substruction grounding and bounds.",
      },
    },
    build: buildSantAnastasia,
  },
  {
    meta: {
      id: "monument:rome:a2-baths-caracalla",
      title: "Baths of Caracalla (Thermae Antoninianae)",
      latinName: "Thermae Antoninianae",
      category: "monument",
      culture: "roman",
      eraSpan: [216, 2100],
      landmarkIds: ["a2-baths-caracalla"],
      dimensionsM: [424.3, 279.8, 38],
      materials: [
        "opus testaceum brick",
        "pozzolana concrete",
        "travertine",
        "carrara & cipollino marble",
        "Egyptian grey granite",
        "giallo antico & porphyry",
      ],
      tinyGladeDetails: [
        "38 m three-bay groin-vaulted Frigidarium basilica with thermal lunettes and colossal granite Corinthian columns",
        "35 m circular solar Caldarium rotunda with seven heated alvei niches, arched window drum, and stepped concrete dome",
        "Open-air cerulean Natatio swimming pool backed by a polychrome marble & porphyry statue screen",
        "Symmetrical twin Palaestra exercise courts paved in opus sectile with giallo antico colonnades",
        "Terraced Peribolos garden enclosure with NE tabernae, lateral domed lecture exedrae, SW stadium cisterns, and twin Greek & Latin libraries",
        "Xystus avenues of umbrella stone pines and cypresses, Farnese-inspired bronze & marble statuary, moss cushions, and climbing ivy",
      ],
      historicalSources: [
        "DeLaine (1997), The Baths of Caracalla, JRA Suppl. 25",
        "Platner-Ashby (1929), Topographical Dictionary of Ancient Rome, pp. 520–524",
        "LTUR V, s.v. Thermae Antoninianae (M. Piranomonte)",
        "Historia Augusta, Antoninus Caracalla 9.4–5 (cella solearis)",
        "Procopius, De Bello Gothico 5.19 (cutting of the aqueducts in 537 CE)",
        "Lanciani FUR, pls. 42–43; Claridge, Rome (2010), pp. 357–365",
      ],
      districtTag: "Via Appia",
      audit: {
        passed: true,
        auditedBy: "critic-c05",
        vertexCount: 55786,
        triangleCount: 26252,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Oriented the four NE Via Nova propylaea pediments outward (-v) and verified 3-bay Frigidarium groin vaults, stepped Caldarium dome, Natatio, twin Palaestrae, lateral domed exedrae, and strict peribolos bounds.",
      },
    },
    build: buildBathsOfCaracalla,
  },
  {
    meta: {
      id: "monument:rome:a2-tomb-scipios",
      title: "Tomb of the Scipios",
      latinName: "Sepulcrum Corneliorum Scipionum",
      category: "monument",
      culture: "roman",
      eraSpan: [-280, 2100],
      landmarkIds: ["a2-tomb-scipios"],
      dimensionsM: [30, 15, 8],
      materials: [
        "Aniene & Grotta Oscura volcanic tufa",
        "peperino ashlar",
        "white limewash stucco",
        "Pompeian red & ochre triumphal fresco",
        "silex basalt paving",
      ],
      tinyGladeDetails: [
        "Rock-cut Republican volcanic tufa hillside tumulus crowned with an umbrella stone pine and funeral cypresses",
        "Hellenistic peperino ashlar podium with three arched hypogeum portals and polychrome Republican triumphal fresco bands",
        "Upper stuccoed facade of six engaged Corinthian half-columns framing marble statues of Scipio Africanus, Scipio Asiagenus, and Q. Ennius",
        "Silex-paved Via Appia crossroad forecourt displaying the Doric-frieze peperino sarcophagus of Scipio Barbatus with bolster volutes",
        "Cool bryophyte moss cushions on tufa ledges and climbing Hedera ivy along the cut rock flanks",
      ],
      historicalSources: [
        "Coarelli (1988), Il Sepolcro degli Scipioni a Roma",
        "LTUR IV, s.v. Sepulcrum (Corneliorum) Scipionum (F. Zevi)",
        "Platner-Ashby (1929), Topographical Dictionary of Ancient Rome, pp. 484–486",
        "Livy, Ab Urbe Condita 38.56.4 (statues of Africanus, Asiagenus, and Ennius)",
        "Lanciani FUR, pl. 46; Claridge, Rome (2010), pp. 363–366",
      ],
      districtTag: "Via Appia",
      audit: {
        passed: true,
        auditedBy: "critic-c05",
        vertexCount: 8849,
        triangleCount: 4211,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Extended Republican Pompeian red & ochre triumphal fresco bands cleanly across all four peperino piers; verified rock-cut tufa hillside grounding, Barbatus Doric sarcophagus, and Livy 38.56.4 statue triad.",
      },
    },
    build: buildTombOfTheScipios,
  },
  {
    meta: {
      id: "monument:rome:a2-arch-drusus",
      title: "'Arch of Drusus' (arch of the Aqua Antoniniana)",
      latinName: "Fornix Aquae Antoninianae (Arcus Drusi)",
      category: "monument",
      culture: "roman",
      eraSpan: [212, 2100],
      landmarkIds: ["a2-arch-drusus"],
      dimensionsM: [11, 5, 10],
      materials: [
        "travertine opus quadratum",
        "carrara marble revetment",
        "giallo antico Numidian marble",
        "opus testaceum brick",
        "silex basalt paving",
      ],
      tinyGladeDetails: [
        "Single travertine opus quadratum archway spanning the basalt-paved Via Appia with wheel-guard curbstones",
        "Free-standing pairs of giallo antico Composite/Corinthian columns on tall white Carrara marble pedestals on both faces",
        "Projecting resaut entablatures and Severan triangular marble pediments crowning both elevations",
        "Opus testaceum brick Aqua Antoniniana aqueduct specus (water conduit channel) atop the attic with cerulean water flow and capstones",
        "Piranesian Via Appia weathering with damp specus bryophyte moss cushions and climbing Hedera ivy",
      ],
      historicalSources: [
        "Platner-Ashby (1929), Topographical Dictionary of Ancient Rome, s.v. Arcus Drusi / Aqua Antoniniana",
        "LTUR I, s.v. Aqua Antoniniana / Arcus Drusi (G. Pisani Sartorio)",
        "Claridge, Rome: An Oxford Archaeological Guide (2010), pp. 366–367",
        "Lanciani FUR, pl. 46",
      ],
      districtTag: "Via Appia",
      audit: {
        passed: true,
        auditedBy: "critic-c05",
        vertexCount: 5210,
        triangleCount: 2524,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Verified WIDE_FRONT Via Appia orientation, free-standing Giallo Antico columns & Severan pediments bounded inside 11x5m, Aqua Antoniniana brick specus with cerulean water flow, and Piranesian moss/ivy craft.",
      },
    },
    build: buildArchOfDrusus,
  },
];
