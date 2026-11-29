// Rome Monument Shard m16 — Palatine Imperial & Augustan Residences and Sanctuary
// Landmarks:
//   1. `a2-house-livia`       — House of Livia (Domus Liviae / Domus Augusti, c. 50 BCE)
//   2. `a2-apollo-palatinus`  — Temple of Apollo Palatinus (Aedes Apollinis Palatini, 28 BCE)
//   3. `a2-domus-tiberiana`   — Domus Tiberiana (North-West Palatine Imperial Palace, c. 40 CE)
//   4. `a2-domus-flavia`      — Domus Flavia (Rabirius' State Halls of Domitian's Palace, 92 CE)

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
} from "@/worlds/cities/engine/solids";

/**
 * Emits a `TgCityKit.arcade` with strictly bounded arch width and springing height so
 * `ShapeUtils.triangulateShape` never produces self-intersecting or degenerate arch openings.
 */
function safeArcade(
  k: TgCityKit,
  u: number,
  v: number,
  y: number,
  w: number,
  d: number,
  h: number,
  bays: number,
  color: string,
  turn = 0,
  surf = TG_SURF.opusTestaceum,
  archWidthFrac = 0.62,
  springFrac = 0.54
): void {
  const safeW = Math.max(1.2, w);
  const safeH = Math.max(1.6, h);
  const n = Math.max(1, Math.round(bays));
  const bayW = safeW / n;
  const aw = Math.max(
    0.35,
    Math.min(bayW * archWidthFrac, (safeH - 0.65) * 1.5)
  );
  const maxAh = Math.max(0.3, safeH - aw / 2 - 0.34);
  const ah = Math.max(0.28, Math.min(safeH * springFrac, maxAh));
  k.arcade(
    u,
    v,
    y,
    safeW,
    Math.max(0.3, d),
    safeH,
    n,
    aw,
    ah,
    color,
    turn,
    surf
  );
}

/**
 * Emits a hipped roof with its ridge automatically aligned along whichever horizontal axis is longer.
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

// ---------------------------------------------------------------------------------------------------
// 1. HOUSE OF LIVIA (`a2-house-livia`) — Late Republican / Augustan Frescoed Domus on the Palatine
// ---------------------------------------------------------------------------------------------------

function buildHouseOfLivia(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(12, ctx.p.L);
  const W = Math.max(9, ctx.p.W);
  const H = Math.max(5, ctx.p.H);
  const { y } = ctx.p;

  const tufa = mix(ctx.stone, TG_ROMAN_PALETTE.anisTufa, 0.72);
  const travertine = TG_ROMAN_PALETTE.travertine;
  const creamPlaster = TG_ROMAN_PALETTE.limewashCream;
  const ochrePlaster = TG_ROMAN_PALETTE.limewashOchre;
  const apricotPlaster = TG_ROMAN_PALETTE.limewashApricot;
  const pompRed = TG_ROMAN_PALETTE.pompeianRed;
  const pompOchre = TG_ROMAN_PALETTE.pompeianOchre;

  // 1. Sunken Palatine Aniene-tufa opus reticulatum socle & black-and-white mosaic terrace floor
  const socleH = Math.max(0.36, Math.min(0.58, H * 0.068));
  k.box(
    0,
    0,
    y,
    L * 0.94,
    W * 0.93,
    socleH,
    shade(tufa, 0.92),
    TG_SURF.opusReticulatum,
    TG_SURF.opusSectileSquare
  );
  // Retaining tufa bedrock terrace curb along the Palatine cut (-u and -v edges)
  k.box(
    -L * 0.455,
    0,
    y,
    L * 0.03,
    W * 0.93,
    socleH + H * 0.14,
    shade(tufa, 0.88),
    TG_SURF.rusticAshlar,
    TG_SURF.travertineAshlar
  );
  const floorY = y + socleH;

  // 2. Sunken Mosaic Atrium (Atrium Subterraneum) with impluvium & painted Tuscan compluvium pillars
  const atU = -L * 0.025;
  const atV = -W * 0.065;
  const atL = L * 0.28;
  const atW = W * 0.46;

  k.box(
    atU,
    atV,
    floorY,
    atL,
    atW,
    0.14,
    TG_ROMAN_PALETTE.carraraMarble,
    TG_SURF.travertineAshlar,
    TG_SURF.opusSectileSquare
  );

  // Molded travertine impluvium rim & cerulean rainwater basin
  const impL = atL * 0.38;
  const impW = atW * 0.36;
  k.box(
    atU,
    atV,
    floorY + 0.14,
    impL,
    impW,
    0.24,
    travertine,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );
  k.box(
    atU,
    atV,
    floorY + 0.17,
    impL * 0.78,
    impW * 0.76,
    0.23,
    TG_ROMAN_PALETTE.ceruleanWater
  );

  // Four atrium pillars painted Pompeian red on their lower third, carrying oak compluvium beams
  const pilH = H * 0.5;
  const pilR = Math.max(0.18, Math.min(0.32, Math.min(L, W) * 0.012));
  const beamSpanU = atL * 0.56;
  const beamSpanV = atW * 0.56;
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      k.col(
        atU + su * (beamSpanU / 2),
        atV + sv * (beamSpanV / 2),
        floorY + 0.14,
        pilR,
        pilH,
        "tuscan",
        travertine,
        pompRed
      );
    }
  }
  for (const sv of [-1, 1]) {
    k.box(
      atU,
      atV + sv * (beamSpanV / 2),
      floorY + 0.14 + pilH,
      beamSpanU + pilR * 2.8,
      pilR * 2.1,
      0.28,
      TG_ROMAN_PALETTE.agedOak,
      TG_SURF.timberGrain,
      undefined,
      0,
      true
    );
  }
  for (const su of [-1, 1]) {
    k.box(
      atU + su * (beamSpanU / 2),
      atV,
      floorY + 0.14 + pilH,
      pilR * 2.1,
      beamSpanV + pilR * 2.4,
      0.28,
      TG_ROMAN_PALETTE.agedOak,
      TG_SURF.timberGrain,
      undefined,
      0,
      true
    );
  }

  // Household Lararium bronze shrine statuette on the north-west atrium corner
  k.statue(
    atU + atL * 0.36,
    atV - atW * 0.36,
    floorY + 0.14,
    Math.min(1.85, H * 0.23),
    TG_ROMAN_PALETTE.agedBronze,
    false,
    true
  );

  // 3. Western Tripartite Frescoed Reception Wing (-u):
  //    Central Tablinum ("Room of Polyphemus & Io") + Flanking Alae ("Pine Garlands" & "Griffins")
  const recU = -L * 0.305;
  const recL = L * 0.27;
  const tabW = W * 0.27;
  const tabH = H * 0.72;

  k.quoinedWallBox(recU, atV, floorY, recL, tabW, tabH, {
    wallColor: tufa,
    quoinColor: travertine,
    dadoColor: pompRed,
    surf: TG_SURF.opusReticulatum,
    floors: 1,
  });

  // Barrel-vaulted ceiling of the Tablinum emerging into the Second Style frescoed atrium portal
  const tabFrontU = recU + recL / 2;
  k.vault(
    recU,
    atV,
    floorY + tabH * 0.84,
    recL * 0.94,
    tabW * 0.84,
    tabH * 0.18,
    shade(tufa, 0.96),
    0,
    TG_SURF.opusReticulatum,
    8
  );
  // Second Style cinnabar-red & giallo antico architectural portal frame facing the atrium
  k.box(
    tabFrontU + 0.08,
    atV,
    floorY + 0.14,
    0.18,
    tabW * 0.64,
    tabH * 0.74,
    "#3a241c",
    undefined,
    undefined,
    0,
    true
  );
  for (const sv of [-1, 1]) {
    k.box(
      tabFrontU + 0.12,
      atV + sv * (tabW * 0.34),
      floorY + 0.14,
      0.24,
      0.34,
      tabH * 0.78,
      pompRed,
      undefined,
      undefined,
      0,
      true
    );
  }
  k.box(
    tabFrontU + 0.15,
    atV,
    floorY + 0.14 + tabH * 0.76,
    0.3,
    tabW * 0.76,
    0.28,
    TG_ROMAN_PALETTE.gialloAntico,
    undefined,
    undefined,
    0,
    true
  );

  // Overhanging sagging 6-swatch kiln terracotta roof over the Tablinum
  const eaveOv = Math.min(0.34, L * 0.012);
  k.saggingGableRoof(
    recU,
    atV,
    floorY + tabH,
    recL,
    tabW,
    Math.max(1.05, tabW * 0.24),
    {
      gableWallColor: travertine,
      eaveOverhang: eaveOv,
      segments: 2,
      antefixes: true,
    }
  );

  // Symmetrical flanking Alae (Room of the Pine-Festoon Garlands & Ala of the Stucco Griffins)
  const alaW = W * 0.19;
  const alaH = H * 0.58;
  for (const side of [-1, 1] as const) {
    const alaV = atV + side * (tabW / 2 + alaW / 2 + W * 0.012);
    k.quoinedWallBox(recU, alaV, floorY, recL * 0.94, alaW, alaH, {
      wallColor: ochrePlaster,
      quoinColor: tufa,
      dadoColor: pompOchre,
      surf: TG_SURF.opusReticulatum,
      floors: 1,
    });
    // Painted Second Style pine-garland & red-taenia frieze band along the atrium front
    const alaFront = recU + (recL * 0.94) / 2;
    k.box(
      alaFront + 0.08,
      alaV,
      floorY + alaH * 0.74,
      0.16,
      alaW * 0.82,
      0.24,
      TG_ROMAN_PALETTE.mossVelvet,
      TG_SURF.shrubFoliage,
      undefined,
      0,
      true
    );
    k.box(
      alaFront + 0.1,
      alaV,
      floorY + alaH * 0.68,
      0.14,
      alaW * 0.76,
      0.12,
      pompRed,
      undefined,
      undefined,
      0,
      true
    );
    safeHip(
      k,
      recU,
      alaV,
      floorY + alaH,
      recL * 0.94 + eaveOv * 1.6,
      alaW + eaveOv * 1.6,
      Math.max(0.85, alaW * 0.25),
      k.pickKilnTile()
    );
  }

  // 4. Southern Triclinium ("Yellow Frieze Dining Room") & Upper Garden Pocket (+v flank)
  const tricW = W * 0.21;
  const tricV = W * 0.345;
  const tricL = L * 0.29;
  const tricU = -L * 0.015;
  const tricH = H * 0.62;

  k.quoinedWallBox(tricU, tricV, floorY, tricL, tricW, tricH, {
    wallColor: apricotPlaster,
    quoinColor: travertine,
    dadoColor: pompOchre,
    floors: 1,
  });
  safeHip(
    k,
    tricU,
    tricV,
    floorY + tricH,
    tricL + eaveOv * 1.6,
    tricW + eaveOv * 1.6,
    Math.max(0.9, tricW * 0.25),
    k.pickKilnTile()
  );

  // Cubicula (mosaic-floored bedrooms) range flanking the north-west atrium (-v side)
  const cubW = W * 0.14;
  const cubV = -W * 0.375;
  const cubH = H * 0.56;
  k.quoinedWallBox(tricU, cubV, floorY, tricL, cubW, cubH, {
    wallColor: tufa,
    quoinColor: travertine,
    dadoColor: pompRed,
    surf: TG_SURF.opusReticulatum,
    floors: 1,
  });
  k.saggingGableRoof(
    tricU,
    cubV,
    floorY + cubH,
    tricL,
    cubW,
    Math.max(0.75, cubW * 0.28),
    {
      gableWallColor: tufa,
      eaveOverhang: eaveOv * 0.85,
      segments: 2,
    }
  );

  // Sunny Palatine garden pocket (viridarium) beside the south-west Triclinium & right Ala
  const gardU = -L * 0.31;
  const gardL = L * 0.23;
  const gardW = W * 0.16;
  const gardV = W * 0.365;
  k.box(
    gardU,
    gardV,
    floorY,
    gardL,
    gardW,
    0.34,
    travertine,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );
  k.box(
    gardU,
    gardV,
    floorY + 0.34,
    gardL * 0.84,
    gardW * 0.78,
    0.22,
    TG_ROMAN_PALETTE.mossCrown,
    TG_SURF.shrubFoliage,
    TG_SURF.shrubFoliage
  );
  const cypH = Math.min(7.6, Math.min(H * 0.95, Math.min(L, W) * 0.32));
  k.cypress(gardU - gardL * 0.24, gardV, floorY + 0.52, cypH);
  k.cypress(gardU + gardL * 0.24, gardV, floorY + 0.52, cypH * 0.86);

  // 5. Eastern Two-Storey Street & Cubiculum Range + Vaulted Fauces Entrance (+u front, levels: 2, roof: hip)
  const frontL = L * 0.29;
  const frontU = L * 0.285;
  const frontW = W * 0.88;
  const frontWallH = H * 0.73;
  const frontRoofH = Math.max(1.1, H * 0.2);

  k.quoinedWallBox(frontU, 0, floorY, frontL, frontW, frontWallH, {
    wallColor: creamPlaster,
    quoinColor: travertine,
    dadoColor: pompRed,
    surf: makeFacadeSurf(FACADE.domus, frontWallH / 2, floorY, 3.2, true),
    floors: 2,
  });
  // Hipped multi-swatch kiln terracotta roof crowning the two-storey Augustan residence range
  safeHip(
    k,
    frontU,
    0,
    floorY + frontWallH,
    frontL + eaveOv * 2,
    frontW + eaveOv * 2,
    frontRoofH,
    k.pickKilnTile()
  );
  // Secondary ridge dormer / compluvium lantern vent over the sloped entrance corridor
  k.saggingGableRoof(
    frontU - frontL * 0.18,
    atV,
    floorY + frontWallH + frontRoofH * 0.42,
    frontL * 0.52,
    W * 0.24,
    frontRoofH * 0.55,
    {
      gableWallColor: creamPlaster,
      eaveOverhang: eaveOv * 0.75,
      segments: 2,
      antefixes: true,
    }
  );

  // Arched tufa-and-travertine Fauces entrance portal & threshold steps on +u
  const portalU = frontU + frontL / 2 + Math.min(0.22, L * 0.006);
  const portalW = Math.min(4.6, W * 0.22);
  const portalH = Math.max(2.2, frontWallH * 0.54);
  safeArcade(
    k,
    portalU,
    atV,
    floorY,
    portalW,
    0.52,
    portalH,
    1,
    travertine,
    Math.PI / 2,
    TG_SURF.travertineAshlar,
    0.58,
    0.52
  );
  k.gable(
    portalU + 0.08,
    atV,
    floorY + portalH,
    portalW + 0.45,
    0.72,
    0.52,
    k.pickKilnTile(),
    TG_SURF.terracottaRoof,
    travertine,
    Math.PI / 2,
    true
  );
  // Three travertine street steps grounded at y
  for (let s = 0; s < 3; s++) {
    const frac = (s + 1) / 3;
    const run = Math.min(1.05, L * 0.028) * (1 - s * 0.26);
    k.box(
      portalU + 0.22 + run / 2,
      atV,
      y,
      run,
      portalW * 0.88,
      socleH * frac,
      travertine,
      TG_SURF.travertineAshlar,
      TG_SURF.marblePaving
    );
  }

  // Cantilevered oak maenianum balcony with flowerbox overlooking the Clivus Palatinus (+u street)
  const maenD = Math.min(1.05, L * 0.028);
  k.maenianum(
    frontU + frontL / 2 + maenD * 0.48,
    W * 0.2,
    floorY + frontWallH * 0.53,
    Math.min(4.2, W * 0.2),
    maenD,
    -Math.PI / 2
  );

  // Tiny Glade bryophyte moss cushions & climbing Hedera ivy on the ancient tufa masonry
  k.mossCushions(atU, atV + impW * 0.48, floorY + 0.38, impL * 0.8, 0.45, 4, 0.3);
  k.mossCushions(-L * 0.42, -W * 0.34, floorY + 0.05, 1.8, 1.4, 4, 0.36);
  k.climbingIvy(
    recU - recL / 2,
    atV - tabW * 0.24,
    floorY + 0.2,
    tabH * 0.78,
    Math.PI
  );
  k.climbingIvy(
    tricU - tricL * 0.22,
    cubV - cubW / 2,
    floorY + 0.2,
    cubH * 0.82,
    -Math.PI / 2
  );

  return k.out;
}

// ---------------------------------------------------------------------------------------------------
// 2. TEMPLE OF APOLLO PALATINUS (`a2-apollo-palatinus`) — Augustus' Actian Luna-Marble Sanctuary
// ---------------------------------------------------------------------------------------------------

function buildTempleOfApolloPalatinus(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(16, ctx.p.L);
  const W = Math.max(12, ctx.p.W);
  const H = Math.max(11, ctx.p.H);
  const { y } = ctx.p;

  const lunaMarble = TG_ROMAN_PALETTE.carraraMarble;
  const giallo = TG_ROMAN_PALETTE.gialloAntico;
  const tufaCore = TG_ROMAN_PALETTE.anisTufa;
  const gilt = TG_ROMAN_PALETTE.giltBronze;
  const bronze = TG_ROMAN_PALETTE.agedBronze;

  // 1. Area Apollinis sacred Luna-marble precinct pavement & opus quadratum tufa sub-plinth
  const apronH = Math.max(0.28, Math.min(0.46, H * 0.018));
  k.box(
    0,
    0,
    y,
    L * 0.96,
    W * 0.96,
    apronH,
    lunaMarble,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );
  const baseY = y + apronH;

  // 2. High Luna-Marble Podium (Carettoni's tufa-and-concrete core faced in gleaming Carrara ashlar)
  const podL = L * 0.78;
  const podW = W * 0.7;
  const podU = -L * 0.055;
  const podH = Math.max(2.4, H * 0.21);

  const { topY, stairDepth } = k.steppedPodium(
    podU,
    0,
    baseY,
    podL,
    podW,
    podH,
    {
      stoneColor: shade(lunaMarble, 0.97),
      marbleColor: lunaMarble,
      frontStairs: true,
      stairWidthFrac: 0.7,
      parotidStatues: true,
    }
  );

  // Subtle Aniene tufa lower podium course molding along flanks & rear
  const bodyL = Math.max(4, podL - stairDepth);
  const bodyU = podU - stairDepth / 2;
  k.box(
    bodyU,
    0,
    baseY + podH * 0.16,
    bodyL + 0.16,
    podW + 0.16,
    podH * 0.16,
    mix(tufaCore, lunaMarble, 0.55),
    TG_SURF.travertineAshlar,
    undefined,
    0,
    true
  );

  // Monumental Altar of Apollo & Myron's bronze heifers in the forecourt (+u before the stairs)
  const foreU = podU + podL / 2 + (L * 0.455 - (podU + podL / 2)) * 0.54;
  const altL = Math.min(2.6, L * 0.058);
  const altW = Math.min(4.4, W * 0.19);
  const altH = Math.min(1.65, podH * 0.36);
  k.box(
    foreU,
    0,
    baseY,
    altL * 1.24,
    altW * 1.18,
    altH * 0.24,
    lunaMarble,
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );
  k.box(
    foreU,
    0,
    baseY + altH * 0.24,
    altL,
    altW,
    altH * 0.62,
    shade(lunaMarble, 0.99),
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );
  k.box(
    foreU,
    0,
    baseY + altH * 0.86,
    altL * 1.1,
    altW * 1.08,
    altH * 0.14,
    giallo,
    undefined,
    TG_SURF.marblePaving,
    0,
    true
  );
  // Gilt-bronze sacrificial tripod brazier on the altar + flanking bronze statues (Myron's heifers)
  k.cyl(
    foreU,
    0,
    baseY + altH,
    Math.min(0.42, altL * 0.2),
    0.58,
    gilt,
    8,
    0.26,
    undefined,
    undefined,
    true
  );
  for (const sv of [-1, 1]) {
    k.statue(
      foreU - altL * 0.1,
      sv * (podW * 0.34),
      baseY,
      Math.min(2.1, podH * 0.48),
      bronze,
      true,
      true
    );
  }

  // 3. Hexastyle Prostyle Corinthian Pronaos (6 fluted Luna marble columns) & Pseudoperipteral Cella
  const nFront = Math.max(4, Math.min(8, ctx.lm?.columns ?? 6));
  const entH = Math.max(1.4, H * 0.115);
  const roofPitch = 0.185;
  const roofH = Math.max(1.5, podW * roofPitch);
  const colH = Math.max(4.2, H - apronH - podH - entH - roofH);

  const colMargin = Math.min(1.05, podW * 0.065);
  const colSpanW = Math.max(3, podW - colMargin * 2);
  const bayS = colSpanW / Math.max(1, nFront - 1);
  const colR = Math.max(0.28, Math.min(0.66, bayS * 0.175));
  const frontColU = podU + podL / 2 - stairDepth - colR * 1.35;

  // Front hexastyle Corinthian colonnade
  k.colRow(
    frontColU,
    -colSpanW / 2,
    frontColU,
    colSpanW / 2,
    nFront,
    topY,
    colH,
    colR,
    "corinthian",
    lunaMarble
  );

  // Deep prostyle return columns (2 bays deep along ±v) & polychrome opus sectile porch carpet
  const porchDepth = Math.min(bodyL * 0.36, bayS * 2.45);
  for (const stepIdx of [1, 2]) {
    const rowU = frontColU - (porchDepth * stepIdx) / 2.65;
    for (const sv of [-1, 1]) {
      k.col(
        rowU,
        sv * (colSpanW / 2),
        topY,
        colR,
        colH,
        "corinthian",
        lunaMarble
      );
    }
  }
  k.box(
    frontColU - porchDepth * 0.45,
    0,
    topY,
    porchDepth * 0.88,
    colSpanW * 0.86,
    0.09,
    giallo,
    undefined,
    TG_SURF.opusSectileSquare,
    0,
    true
  );

  // Pseudoperipteral Luna marble cella housing Scopas' Apollo & the Sibylline Books vault
  const cellaL = Math.max(4.2, bodyL - porchDepth - colR * 1.55);
  const cellaU = podU - podL / 2 + cellaL / 2 + Math.min(0.55, L * 0.014);
  const cellaW = Math.max(3, podW - colMargin * 2.15);

  k.box(
    cellaU,
    0,
    topY,
    cellaL,
    cellaW,
    colH,
    shade(lunaMarble, 0.98),
    TG_SURF.grandAshlar
  );
  // Giallo antico base orthostate band & upper carved laurel/lyre relief belt
  k.box(
    cellaU,
    0,
    topY + 0.04,
    cellaL + 0.14,
    cellaW + 0.14,
    Math.min(0.95, colH * 0.1),
    mix(giallo, lunaMarble, 0.45),
    TG_SURF.grandAshlar,
    undefined,
    0,
    true
  );
  k.box(
    cellaU,
    0,
    topY + colH * 0.84,
    cellaL + 0.16,
    cellaW + 0.16,
    Math.min(0.65, colH * 0.065),
    giallo,
    undefined,
    undefined,
    0,
    true
  );

  // Engaged Corinthian half-columns around the cella flanks (±v) and rear (-u)
  const nSideCols = Math.max(4, Math.round(cellaL / Math.max(1.6, bayS)) + 1);
  for (const sv of [-1, 1]) {
    k.colRow(
      cellaU - cellaL / 2 + colR * 0.6,
      sv * (cellaW / 2 + colR * 0.18),
      cellaU + cellaL / 2 - colR * 0.6,
      sv * (cellaW / 2 + colR * 0.18),
      nSideCols,
      topY,
      colH,
      colR * 0.86,
      "corinthian",
      lunaMarble
    );
  }
  if (nFront >= 5) {
    k.colRow(
      cellaU - cellaL / 2 - colR * 0.18,
      -cellaW / 2 + bayS,
      cellaU - cellaL / 2 - colR * 0.18,
      cellaW / 2 - bayS,
      nFront - 2,
      topY,
      colH,
      colR * 0.84,
      "corinthian",
      lunaMarble
    );
  }

  // Carved Ivory & Gilt-Bronze Cella Doors (Propertius 2.31.12-14: Gauls on Parnassus & Niobids)
  const doorU = cellaU + cellaL / 2;
  const doorW = Math.min(cellaW * 0.34, 4.8);
  const doorH = colH * 0.68;
  k.box(
    doorU + 0.16,
    0,
    topY,
    0.34,
    doorW + 0.95,
    doorH + 0.65,
    giallo,
    TG_SURF.grandAshlar
  );
  k.box(
    doorU + 0.26,
    0,
    topY + doorH + 0.48,
    0.52,
    doorW + 1.45,
    0.42,
    lunaMarble,
    TG_SURF.grandAshlar
  );
  k.box(doorU + 0.28, 0, topY + 0.08, 0.2, doorW, doorH, bronze);
  // Six carved ivory relief panels inlaid into the double bronze door leaves + Actian rostrum emblem
  for (const sv of [-1, 1]) {
    for (let row = 0; row < 3; row++) {
      k.box(
        doorU + 0.34,
        sv * (doorW * 0.24),
        topY + doorH * (0.12 + row * 0.28),
        0.12,
        doorW * 0.34,
        doorH * 0.2,
        "#f4ebd4",
        undefined,
        undefined,
        0,
        true
      );
    }
  }
  k.cyl(
    doorU + 0.38,
    0,
    topY + doorH + 0.9,
    0.34,
    0.45,
    gilt,
    6,
    0.1,
    undefined,
    undefined,
    true
  );

  // 4. Corinthian Entablature, Polychrome Campana Plaque Frieze, Pediment & Sol's Golden Quadriga
  const apexY = k.pedimentedRoof(bodyU, 0, topY + colH, bodyL, podW, entH, {
    marbleColor: lunaMarble,
    friezeColor: mix(giallo, TG_ROMAN_PALETTE.kilnTiles[1], 0.34),
    roofColor: mix(lunaMarble, TG_ROMAN_PALETTE.kilnTiles[0], 0.56),
    pitch: roofPitch,
    acroteria: true,
    apexQuadriga: false,
  });

  // Polychrome Campana terracotta eaves antefixes along both flanks
  const nAnt = Math.max(5, Math.min(14, Math.round(bodyL / 2.4)));
  for (let i = 0; i < nAnt; i++) {
    const au =
      bodyU - bodyL / 2 + (bodyL * i) / Math.max(1, nAnt - 1);
    for (const sv of [-1, 1]) {
      k.box(
        au,
        sv * (podW / 2 + 0.52),
        topY + colH + entH + 0.02,
        0.24,
        0.16,
        0.36,
        TG_ROMAN_PALETTE.kilnTiles[i % 3],
        undefined,
        undefined,
        0,
        true
      );
    }
  }

  // Sol's Blazing Four-Horse Golden Chariot (Solis Currus, Propertius 2.31.11) on the front apex
  const quadScale = Math.min(3.4, podW * 0.16);
  const quadU = Math.min(L * 0.43, bodyU + bodyL / 2 + 0.12);
  k.quadriga(quadU, 0, apexY - 0.16, quadScale, 0, gilt);

  // 5. Flanking Porticus of the Danaids (Porticus Danaidum) giallo antico colonnade spurs & laurels
  const danL = L * 0.54;
  const danU = -L * 0.15;
  const danW = Math.max(1.3, W * 0.085);
  const danColH = Math.max(2.6, colH * 0.44);
  const nDanCols = 5;
  for (const sv of [-1, 1]) {
    const danV = sv * (W * 0.43);
    k.box(
      danU,
      danV,
      baseY,
      danL,
      danW,
      0.52,
      giallo,
      TG_SURF.grandAshlar,
      TG_SURF.marblePaving
    );
    k.colRow(
      danU - danL * 0.42,
      danV,
      danU + danL * 0.42,
      danV,
      nDanCols,
      baseY + 0.52,
      danColH,
      Math.max(0.18, danW * 0.14),
      "corinthian",
      giallo
    );
    k.box(
      danU,
      danV,
      baseY + 0.52 + danColH,
      danL + 0.24,
      danW + 0.18,
      0.42,
      lunaMarble,
      TG_SURF.grandAshlar
    );
    k.gable(
      danU,
      danV,
      baseY + 0.94 + danColH,
      danL + 0.34,
      danW + 0.28,
      Math.max(0.45, danW * 0.26),
      k.pickKilnTile(),
      TG_SURF.terracottaRoof,
      lunaMarble
    );
    // Danaid herm statues standing between the giallo antico columns (Ovid Ars Am. 1.73-74)
    for (let d = 0; d < nDanCols - 1; d++) {
      const du =
        danU -
        danL * 0.42 +
        ((danL * 0.84) * (d + 0.5)) / Math.max(1, nDanCols - 1);
      k.statue(
        du,
        danV,
        baseY + 0.52,
        Math.min(1.65, danColH * 0.42),
        "#3c3835",
        false,
        true
      );
    }
  }

  // Sacred Delphic laurels/cypresses, damp podium moss cushions & climbing Palatine ivy
  const sacredTreeH = Math.min(8.8, Math.min(H * 0.42, W * 0.36));
  for (const sv of [-1, 1]) {
    k.cypress(-L * 0.44, sv * (W * 0.28), baseY, sacredTreeH);
  }
  k.mossCushions(
    podU - podL / 2 + 0.4,
    0,
    baseY + 0.05,
    0.8,
    podW * 0.65,
    5,
    0.36
  );
  k.climbingIvy(
    bodyU - bodyL / 2,
    -podW * 0.24,
    baseY + 0.2,
    podH * 0.82,
    Math.PI
  );

  return k.out;
}

// ---------------------------------------------------------------------------------------------------
// 3. DOMUS TIBERIANA (`a2-domus-tiberiana`) — 4-Tiered Vaulted North-West Palatine Palace
// ---------------------------------------------------------------------------------------------------

function buildDomusTiberiana(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(28, ctx.p.L);
  const W = Math.max(20, ctx.p.W);
  const H = Math.max(12, ctx.p.H);
  const { y } = ctx.p;

  // `palace` is in WIDE_FRONT: `u` spans [-L/2, +L/2], and `+v` (+W/2) towers over the Forum Romanum & Clivus Victoriae
  const brick = TG_ROMAN_PALETTE.opusBrick;
  const brickDark = TG_ROMAN_PALETTE.opusBrickDark;
  const travertine = TG_ROMAN_PALETTE.travertine;
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const cipollino = TG_ROMAN_PALETTE.cipollino;
  const ochrePlaster = TG_ROMAN_PALETTE.limewashOchre;
  const creamPlaster = TG_ROMAN_PALETTE.limewashCream;

  // 1. Battered Opus Testaceum & Travertine Substructure Plinth grounded at y
  const plinthH = H * 0.1;
  k.frustum(
    0,
    0,
    y,
    L * 0.96,
    W * 0.96,
    plinthH,
    L * 0.94,
    W * 0.94,
    brickDark,
    TG_SURF.opusTestaceum
  );
  k.box(
    0,
    0,
    y + plinthH - 0.32,
    L * 0.945,
    W * 0.945,
    0.34,
    travertine,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );

  // 2. Massive 2-Tier Vaulted Opus Testaceum Substructures (Tiers 1 & 2 of 4, towering over the Forum)
  const tier1Y = y + plinthH;
  const tier1H = H * 0.24;
  const tier2Y = tier1Y + tier1H;
  const tier2H = H * 0.2;
  const terrY = tier2Y + tier2H; // Elevated palace terrace deck at 0.54 * H

  const coreL = L * 0.88;
  const coreW = W * 0.86;
  k.box(
    0,
    0,
    tier1Y,
    coreL,
    coreW,
    tier1H + tier2H,
    shade(brick, 0.92),
    TG_SURF.opusTestaceum,
    TG_SURF.opusSectileSquare
  );

  // Perimeter open vaulted brick arcades around all four faces (Hadrianic giant arches on +v Forum cliff)
  const nLongBays = Math.max(8, Math.min(26, Math.round((L * 0.92) / 8.5)));
  const nShortBays = Math.max(6, Math.min(16, Math.round((W * 0.9) / 8.5)));
  const arcDepth = Math.min(2.6, Math.min(L, W) * 0.025);

  for (const sv of [-1, 1]) {
    const outerV1 = sv * (W * 0.455);
    const outerV2 = sv * (W * 0.445);
    safeArcade(
      k,
      0,
      outerV1,
      tier1Y,
      L * 0.92,
      arcDepth,
      tier1H,
      nLongBays,
      brick,
      0,
      TG_SURF.opusTestaceum,
      0.64,
      0.56
    );
    safeArcade(
      k,
      0,
      outerV2,
      tier2Y,
      L * 0.91,
      arcDepth * 0.9,
      tier2H,
      nLongBays,
      shade(brick, 1.04),
      0,
      TG_SURF.opusTestaceum,
      0.6,
      0.54
    );
  }
  for (const su of [-1, 1]) {
    const outerU1 = su * (L * 0.455);
    const outerU2 = su * (L * 0.445);
    safeArcade(
      k,
      outerU1,
      0,
      tier1Y,
      W * 0.9,
      arcDepth,
      tier1H,
      nShortBays,
      brick,
      Math.PI / 2,
      TG_SURF.opusTestaceum,
      0.62,
      0.55
    );
    safeArcade(
      k,
      outerU2,
      0,
      tier2Y,
      W * 0.89,
      arcDepth * 0.9,
      tier2H,
      nShortBays,
      shade(brick, 1.03),
      Math.PI / 2,
      TG_SURF.opusTestaceum,
      0.58,
      0.54
    );
  }

  // Hadrianic Clivus Victoriae brick buttress piers & famous continuous travertine corbelled balcony on +v
  const nButtresses = Math.max(5, Math.min(13, Math.round(nLongBays / 2) + 1));
  for (let i = 0; i < nButtresses; i++) {
    const bu =
      -L * 0.44 + ((L * 0.88) * i) / Math.max(1, nButtresses - 1);
    k.box(
      bu,
      W * 0.468,
      tier1Y,
      Math.min(1.6, L * 0.012),
      Math.min(2.2, W * 0.022),
      tier1H + tier2H * 0.92,
      brickDark,
      TG_SURF.opusTestaceum,
      TG_SURF.travertineAshlar,
      0,
      true
    );
  }
  // Travertine stringcourse & pierced loggia parapet crowning the substructure terrace (terrY)
  k.box(
    0,
    0,
    terrY - 0.42,
    L * 0.935,
    W * 0.925,
    0.46,
    travertine,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );
  k.box(
    0,
    W * 0.456,
    terrY,
    L * 0.92,
    0.45,
    0.95,
    travertine,
    TG_SURF.travertineAshlar,
    undefined,
    0,
    true
  );

  // 3. Upper 2 Palace Storeys (Tiers 3 & 4: Piano Nobile Loggias + Flat-Roofed Attic & Viridarium Courts)
  const upperH = H * 0.38; // Tiers 3 + 4 rising to 0.92 * H
  const tier3H = upperH * 0.56;
  const wingDepthV = W * 0.18;
  const wingDepthU = L * 0.12;
  const wingSpanL = L * 0.88;

  // North-West Forum-facing Imperial State Range (+v) & South-East Palatine Range (-v)
  for (const sv of [-1, 1] as const) {
    const wv = sv * (W * 0.34);
    k.quoinedWallBox(0, wv, terrY, wingSpanL, wingDepthV, upperH, {
      wallColor: sv > 0 ? brick : ochrePlaster,
      quoinColor: travertine,
      dadoColor: TG_ROMAN_PALETTE.pompeianRed,
      surf: makeFacadeSurf(FACADE.domus, upperH / 2, terrY, 4.2, true),
      floors: 2,
    });
    // Tier-3 marble-columned loggia arcade on the Forum front (+v)
    if (sv > 0) {
      const logV = wv + wingDepthV / 2 + 0.35;
      const logBays = Math.max(8, Math.min(22, Math.round(wingSpanL / 9.5)));
      safeArcade(
        k,
        0,
        logV,
        terrY,
        wingSpanL * 0.94,
        0.9,
        tier3H,
        logBays,
        travertine,
        0,
        TG_SURF.travertineAshlar,
        0.64,
        0.56
      );
      k.colRow(
        -wingSpanL * 0.46,
        logV + 0.38,
        wingSpanL * 0.46,
        logV + 0.38,
        logBays + 1,
        terrY,
        tier3H * 0.94,
        Math.max(0.22, Math.min(0.42, W * 0.004)),
        "corinthian",
        cipollino
      );
    }
    // Flat terraced roof cornice & travertine parapet balustrade (`roof: "flat"`)
    k.box(
      0,
      wv,
      terrY + upperH,
      wingSpanL + 0.6,
      wingDepthV + 0.6,
      0.48,
      travertine,
      TG_SURF.travertineAshlar,
      TG_SURF.marblePaving
    );
    for (const edge of [-1, 1]) {
      k.box(
        0,
        wv + edge * (wingDepthV / 2 + 0.12),
        terrY + upperH + 0.48,
        wingSpanL + 0.4,
        0.34,
        0.72,
        brick,
        TG_SURF.opusTestaceum,
        TG_SURF.travertineAshlar,
        0,
        true
      );
    }
  }

  // East & West End Ranges (±u) enclosing the dual interior courts
  const innerSpanW = W * 0.68 - wingDepthV;
  for (const su of [-1, 1] as const) {
    const wu = su * (L * 0.38);
    k.quoinedWallBox(wu, 0, terrY, wingDepthU, innerSpanW, upperH * 0.94, {
      wallColor: creamPlaster,
      quoinColor: travertine,
      surf: makeFacadeSurf(FACADE.domus, (upperH * 0.94) / 2, terrY, 4.0, true),
      floors: 2,
    });
    k.box(
      wu,
      0,
      terrY + upperH * 0.94,
      wingDepthU + 0.5,
      innerSpanW + 0.5,
      0.44,
      travertine,
      TG_SURF.travertineAshlar,
      TG_SURF.marblePaving
    );
  }

  // Central Transverse Imperial Audience Basilica (dividing the East Peristyle & West Viridarium)
  const basU = L * 0.03;
  const basW = L * 0.11;
  const basD = innerSpanW * 0.96;
  const basH = upperH * 1.04;
  k.box(
    basU,
    0,
    terrY,
    basW,
    basD,
    basH,
    brick,
    TG_SURF.opusTestaceum,
    TG_SURF.marblePaving
  );
  k.vault(
    basU,
    0,
    terrY + basH,
    basD * 0.94,
    basW * 0.92,
    Math.max(1.4, H * 0.08),
    shade(brick, 0.94),
    Math.PI / 2,
    TG_SURF.terracottaRoof,
    10
  );

  // Four Corner Belvedere Pavilions (Diaetae) rising half a storey with warm kiln-terracotta hip roofs
  const pavU = L * 0.38;
  const pavV = W * 0.34;
  const pavW = wingDepthU * 1.08;
  const pavD = wingDepthV * 1.06;
  const pavH = upperH * 1.08;
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      k.quoinedWallBox(su * pavU, sv * pavV, terrY, pavW, pavD, pavH, {
        wallColor: brick,
        quoinColor: travertine,
        surf: TG_SURF.opusTestaceum,
        floors: 2,
      });
      safeHip(
        k,
        su * pavU,
        sv * pavV,
        terrY + pavH,
        pavW + 0.7,
        pavD + 0.7,
        Math.max(1.2, Math.min(pavW, pavD) * 0.16),
        k.pickKilnTile()
      );
    }
  }

  // Monumental Palatine Entrance Portal on the -v facade facing the Area Palatina
  const gateW = Math.min(18, L * 0.1);
  safeArcade(
    k,
    basU,
    -W * 0.455,
    y + plinthH,
    gateW,
    1.8,
    tier1H + tier2H,
    3,
    travertine,
    0,
    TG_SURF.grandAshlar,
    0.6,
    0.56
  );

  // 4. Eastern Imperial Peristyle with Excavated Oval Marble Piscina (u around -0.175 * L)
  const perU = -L * 0.175;
  const perSpanU = L * 0.24;
  const perSpanV = W * 0.42;
  const perColH = Math.max(3.0, upperH * 0.48);
  const perColR = Math.max(0.2, Math.min(0.38, W * 0.0035));
  const nPerU = Math.max(5, Math.min(12, Math.round(perSpanU / 4.8)));
  const nPerV = Math.max(5, Math.min(10, Math.round(perSpanV / 4.8)));

  for (const sv of [-1, 1]) {
    k.colRow(
      perU - perSpanU / 2,
      sv * (perSpanV / 2),
      perU + perSpanU / 2,
      sv * (perSpanV / 2),
      nPerU,
      terrY,
      perColH,
      perColR,
      "corinthian",
      marble
    );
    k.saggingGableRoof(
      perU,
      sv * (perSpanV / 2 + 1.2),
      terrY + perColH,
      perSpanU + 1.2,
      2.6,
      0.75,
      { gableWallColor: travertine, eaveOverhang: 0.28, segments: 3 }
    );
  }
  for (const su of [-1, 1]) {
    k.colRow(
      perU + su * (perSpanU / 2),
      -perSpanV / 2 + 3.2,
      perU + su * (perSpanU / 2),
      perSpanV / 2 - 3.2,
      Math.max(2, nPerV - 2),
      terrY,
      perColH,
      perColR,
      "corinthian",
      marble
    );
  }

  // Oval Nymphaeum / Piscina excavated in the Domus Tiberiana central court
  const ovalRx = Math.max(2.2, perSpanU * 0.26);
  const ovalRz = Math.max(2.2, perSpanV * 0.24);
  k.ring(perU, 0, terrY, ovalRx, ovalRz, 0.9, 0.82, marble, {
    seg: 28,
    surf: TG_SURF.grandAshlar,
    top: TG_SURF.marblePaving,
  });
  k.cyl(
    perU,
    0,
    terrY + 0.06,
    Math.min(ovalRx, ovalRz) * 0.85,
    0.48,
    TG_ROMAN_PALETTE.ceruleanWater,
    24
  );
  k.cyl(
    perU,
    0,
    terrY + 0.1,
    Math.min(ovalRx, ovalRz) * 0.24,
    1.15,
    marble,
    14,
    undefined,
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );
  k.statue(
    perU,
    0,
    terrY + 1.25,
    Math.min(2.2, H * 0.095),
    TG_ROMAN_PALETTE.giltBronze,
    false,
    false
  );

  // 5. Western Viridarium & Rooftop Farnese-Precursor Terrace Gardens (u around +0.205 * L)
  const virU = L * 0.205;
  const bedL = L * 0.09;
  const bedW = W * 0.15;
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      const bx = virU + su * (bedL * 0.68);
      const bz = sv * (bedW * 0.72);
      k.box(
        bx,
        bz,
        terrY,
        bedL,
        bedW,
        0.38,
        travertine,
        TG_SURF.travertineAshlar,
        TG_SURF.marblePaving
      );
      k.box(
        bx,
        bz,
        terrY + 0.38,
        bedL * 0.86,
        bedW * 0.86,
        0.34,
        (su + sv) % 4 === 0
          ? TG_ROMAN_PALETTE.mossCrown
          : TG_ROMAN_PALETTE.mossVelvet,
        TG_SURF.shrubFoliage,
        TG_SURF.shrubFoliage
      );
    }
  }
  const pineH = Math.min(12.0, Math.min(L, W) * 0.11);
  const cypH = Math.min(9.2, Math.min(L, W) * 0.09);
  k.stonePine(virU, 0, terrY, pineH);
  for (const sv of [-1, 1]) {
    k.cypress(virU - bedL * 1.15, sv * (bedW * 1.1), terrY, cypH);
    k.cypress(virU + bedL * 1.15, sv * (bedW * 1.1), terrY, cypH * 0.92);
    // Rooftop parterre planters on the flat north-west Forum belvedere deck
    k.box(
      suSign(sv) * L * 0.18,
      W * 0.34,
      terrY + upperH + 0.48,
      L * 0.12,
      wingDepthV * 0.45,
      0.32,
      TG_ROMAN_PALETTE.mossVelvet,
      TG_SURF.shrubFoliage,
      TG_SURF.shrubFoliage,
      0,
      true
    );
    k.cypress(
      suSign(sv) * L * 0.18,
      W * 0.34,
      terrY + upperH + 0.78,
      cypH * 0.72
    );
  }

  // Cantilevered timber-and-oak maeniana on lateral flanks (railings facing outward along +/-u) + ivy & moss cushions
  k.maenianum(
    L * 0.445,
    W * 0.14,
    terrY + upperH * 0.5,
    Math.min(5.2, W * 0.08),
    1.1,
    -Math.PI / 2
  );
  k.maenianum(
    -L * 0.445,
    -W * 0.14,
    terrY + upperH * 0.5,
    Math.min(5.2, W * 0.08),
    1.1,
    Math.PI / 2
  );
  k.mossCushions(perU, ovalRz * 0.9, terrY + 0.82, 2.4, 0.8, 5, 0.4);
  k.mossCushions(-L * 0.28, W * 0.45, terrY + 0.04, 4.5, 0.9, 5, 0.44);
  k.climbingIvy(-L * 0.22, W * 0.455, tier1Y + 0.3, tier1H + tier2H * 0.8, Math.PI / 2);
  k.climbingIvy(L * 0.26, W * 0.455, tier1Y + 0.3, tier1H + tier2H * 0.7, Math.PI / 2);
  k.climbingIvy(-L * 0.455, -W * 0.2, tier1Y + 0.3, tier1H * 0.9, Math.PI);

  return k.out;
}

function suSign(v: number): number {
  return v >= 0 ? 1 : -1;
}

// ---------------------------------------------------------------------------------------------------
// 4. DOMUS FLAVIA (`a2-domus-flavia`) — Rabirius' State Halls of Domitian's Palace (92 CE)
// ---------------------------------------------------------------------------------------------------

function buildDomusFlavia(ctx: MonumentBuildCtx): Solid[] {
  // Handle `generateCity`'s WIDE_FRONT palace footprint swap (`p.W > p.L` with `+v` facing bearing 43° NE)
  // via a pure determinant-+1 quarter-turn so `+u` (Aula Regia north portico) always runs along the 151.2m long axis
  // and points directly NE in live `/rome` while remaining strictly bounded within `[-L/2, +L/2] x [-W/2, +W/2]`.
  const rawL = Math.max(24, ctx.p.L);
  const rawW = Math.max(24, ctx.p.W);
  const swapped = rawW > rawL * 1.1;
  const orientedPlaced = swapped
    ? { ...ctx.p, L: rawW, W: rawL, rot: ctx.p.rot + Math.PI / 2 }
    : ctx.p;
  const k = new TgCityKit(orientedPlaced, ctx.rng);
  const L = Math.max(32, orientedPlaced.L);
  const W = Math.max(24, orientedPlaced.W);
  const H = Math.max(15, orientedPlaced.H);
  const { y } = orientedPlaced;

  const brick = TG_ROMAN_PALETTE.opusBrick;
  const brickDark = TG_ROMAN_PALETTE.opusBrickDark;
  const travertine = TG_ROMAN_PALETTE.travertine;
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const cipollino = TG_ROMAN_PALETTE.cipollino;
  const giallo = TG_ROMAN_PALETTE.gialloAntico;
  const porphyry = TG_ROMAN_PALETTE.porphyry;
  const gilt = TG_ROMAN_PALETTE.giltBronze;

  // 1. Imperial Palatium Podium & Polychrome Opus Sectile Terrace Platform grounded at y
  const podH = Math.max(1.3, H * 0.065);
  k.box(
    0,
    0,
    y,
    L * 0.96,
    W * 0.96,
    podH * 0.38,
    travertine,
    TG_SURF.travertineAshlar
  );
  k.box(
    0,
    0,
    y + podH * 0.38,
    L * 0.94,
    W * 0.94,
    podH * 0.62,
    shade(brick, 0.96),
    TG_SURF.opusTestaceum,
    TG_SURF.opusSectileSquare
  );
  const podiumY = y + podH;

  // Grand entrance stairs on the North State Front (+u) AND Area Palatina Lateral Portico (+v)
  // Tallest step anchors flush against the podium at 0.47 and steps down cleanly outward inside 0.498
  const nSteps = 6;
  const stairRunU = L * 0.028;
  for (let i = 0; i < nSteps; i++) {
    const frac = (i + 1) / nSteps;
    const run = stairRunU * (1 - i / nSteps);
    k.box(
      L * 0.47 + run / 2,
      0,
      y,
      run,
      W * 0.56,
      podH * frac,
      marble,
      undefined,
      TG_SURF.marblePaving
    );
  }
  const stairRunV = W * 0.028;
  for (let i = 0; i < nSteps; i++) {
    const frac = (i + 1) / nSteps;
    const run = stairRunV * (1 - i / nSteps);
    k.box(
      0,
      W * 0.47 + run / 2,
      y,
      L * 0.34,
      run,
      podH * frac,
      marble,
      undefined,
      TG_SURF.marblePaving
    );
  }

  // Lateral cipollino Corinthian portico along the +v Area Palatina facade (Rabirius' western/northern colonnade)
  const latPortL = L * 0.82;
  const latPortV = W * 0.445;
  const latColH = H * 0.34;
  const nLatCols = Math.max(10, Math.min(24, Math.round(latPortL / 5.8)));
  k.colRow(
    -latPortL / 2,
    latPortV,
    latPortL / 2,
    latPortV,
    nLatCols,
    podiumY,
    latColH,
    Math.max(0.24, Math.min(0.46, W * 0.0044)),
    "corinthian",
    cipollino
  );
  k.box(
    0,
    latPortV - W * 0.012,
    podiumY + latColH,
    latPortL + 0.6,
    W * 0.035,
    H * 0.045,
    marble,
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );

  // 2. ZONE A (+u): North Cipollino Entrance Portico + Tripartite State Halls:
  //    Central Aula Regia (32 m wide throne room!), Basilica (left/-v), and Lararium (right/+v)
  const stateU = L * 0.285;
  const aulaL = L * 0.255;
  const aulaW = W * 0.32; // Exact 32.16 m width when W = 100.5 m!
  const aulaWallH = H * 0.76;

  // North Cipollino Entrance Colonnade & Imperial Fastigium Pediment at +u
  const northPortU = stateU + aulaL / 2 + L * 0.024;
  const northPortW = W * 0.76;
  const northColH = H * 0.44;
  const nNorthCols = Math.max(8, Math.min(16, Math.round(northPortW / 5.4)));
  k.colRow(
    northPortU,
    -northPortW / 2,
    northPortU,
    northPortW / 2,
    nNorthCols,
    podiumY,
    northColH,
    Math.max(0.3, Math.min(0.58, W * 0.0056)),
    "corinthian",
    cipollino
  );
  k.box(
    northPortU - L * 0.012,
    0,
    podiumY + northColH,
    L * 0.032,
    northPortW + 0.8,
    H * 0.055,
    marble,
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );
  // Central Fastigium pediment & gilt-bronze triumphal Quadriga over the Aula Regia north portal
  const fastApexY = k.pedimentedRoof(
    northPortU - L * 0.012,
    0,
    podiumY + northColH + H * 0.055,
    L * 0.036,
    aulaW * 0.88,
    H * 0.045,
    {
      marbleColor: marble,
      friezeColor: porphyry,
      roofColor: k.pickKilnTile(),
      pitch: 0.16,
      acroteria: true,
      apexQuadriga: false,
    }
  );
  k.quadriga(
    northPortU - L * 0.005,
    0,
    fastApexY - 0.12,
    Math.min(3.6, aulaW * 0.11),
    0,
    gilt
  );

  // Towering Aula Regia (Throne Room of Domitian, rising to full H = 30 m)
  k.quoinedWallBox(stateU, 0, podiumY, aulaL, aulaW, aulaWallH, {
    wallColor: brick,
    quoinColor: travertine,
    dadoColor: porphyry,
    surf: makeFacadeSurf(FACADE.temple, aulaWallH / 2, podiumY, 6.2, true),
    floors: 2,
  });
  // Exterior buttress pilasters & porphyry tabernacle niches with colossal basanite/bronze statues
  const nPil = 5;
  for (let i = 0; i < nPil; i++) {
    const pu =
      stateU - aulaL * 0.4 + ((aulaL * 0.8) * i) / Math.max(1, nPil - 1);
    for (const sv of [-1, 1]) {
      const pv = sv * (aulaW / 2 + 0.25);
      k.box(
        pu,
        pv,
        podiumY,
        1.1,
        0.65,
        aulaWallH * 0.94,
        brickDark,
        TG_SURF.opusTestaceum,
        TG_SURF.travertineAshlar,
        0,
        true
      );
      if (i < nPil - 1) {
        const midU = pu + (aulaL * 0.8) / Math.max(1, nPil - 1) / 2;
        k.statue(
          midU,
          pv + sv * 0.22,
          podiumY + 0.8,
          Math.min(2.8, aulaWallH * 0.16),
          porphyry,
          false,
          true
        );
      }
    }
  }
  // Shallow imperial throne apse at the south (-u) end of the Aula Regia
  const apseR = Math.min(aulaW * 0.24, L * 0.045);
  k.cyl(
    stateU - aulaL / 2 - apseR * 0.25,
    0,
    podiumY,
    apseR,
    aulaWallH * 0.76,
    brick,
    18,
    undefined,
    TG_SURF.opusTestaceum
  );
  k.dome(
    stateU - aulaL / 2 - apseR * 0.25,
    0,
    podiumY + aulaWallH * 0.76,
    apseR,
    apseR * 0.55,
    TG_ROMAN_PALETTE.leadDome,
    18,
    TG_SURF.metalDome
  );
  // Monumental flat attic parapet framing Rabirius' 32 m coffered kiln-tile clerestory crown
  k.box(
    stateU,
    0,
    podiumY + aulaWallH,
    aulaL + 0.9,
    aulaW + 0.9,
    H * 0.055,
    marble,
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );
  k.saggingGableRoof(
    stateU,
    0,
    podiumY + aulaWallH + H * 0.055,
    aulaL * 0.92,
    aulaW * 0.88,
    Math.max(1.6, H * 0.115),
    {
      gableWallColor: marble,
      eaveOverhang: 0.35,
      segments: 3,
      antefixes: true,
    }
  );

  // Flanking Basilica (imperial law court at -v) & Lararium (imperial guard sanctuary at +v)
  const sideHallL = L * 0.235;
  const sideHallW = W * 0.21;
  const sideHallV = aulaW / 2 + sideHallW / 2 + W * 0.018;
  const basHallH = H * 0.54;
  const larHallH = H * 0.5;

  // Basilica (-v): apsidal auditorium with coffered barrel vault
  k.quoinedWallBox(stateU, -sideHallV, podiumY, sideHallL, sideHallW, basHallH, {
    wallColor: brick,
    quoinColor: travertine,
    dadoColor: giallo,
    surf: TG_SURF.opusTestaceum,
    floors: 2,
  });
  k.cyl(
    stateU - sideHallL / 2 - sideHallW * 0.1,
    -sideHallV,
    podiumY,
    sideHallW * 0.28,
    basHallH * 0.78,
    brickDark,
    16,
    undefined,
    TG_SURF.opusTestaceum
  );
  k.dome(
    stateU - sideHallL / 2 - sideHallW * 0.1,
    -sideHallV,
    podiumY + basHallH * 0.78,
    sideHallW * 0.28,
    sideHallW * 0.16,
    TG_ROMAN_PALETTE.leadDome,
    16,
    TG_SURF.metalDome
  );
  k.vault(
    stateU,
    -sideHallV,
    podiumY + basHallH,
    sideHallL * 0.94,
    sideHallW * 0.9,
    Math.max(1.5, sideHallW * 0.16),
    shade(brick, 0.94),
    0,
    TG_SURF.terracottaRoof,
    10
  );

  // Lararium (+v): flat-roofed brick state wing with travertine parapet & marble shrine aedicula
  k.quoinedWallBox(stateU, sideHallV, podiumY, sideHallL, sideHallW, larHallH, {
    wallColor: brick,
    quoinColor: travertine,
    dadoColor: porphyry,
    surf: TG_SURF.opusTestaceum,
    floors: 2,
  });
  k.box(
    stateU,
    sideHallV,
    podiumY + larHallH,
    sideHallL + 0.6,
    sideHallW + 0.6,
    0.52,
    travertine,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );
  k.box(
    stateU,
    sideHallV,
    podiumY + larHallH + 0.52,
    sideHallL * 0.34,
    sideHallW * 0.36,
    H * 0.08,
    marble,
    TG_SURF.grandAshlar
  );
  k.gable(
    stateU,
    sideHallV,
    podiumY + larHallH + 0.52 + H * 0.08,
    sideHallL * 0.38,
    sideHallW * 0.4,
    Math.max(0.7, sideHallW * 0.08),
    k.pickKilnTile(),
    TG_SURF.terracottaRoof,
    marble
  );

  // 3. ZONE B (u around -0.01 * L): Great Peristyle & Octagonal Labyrinthine Fountain-Maze
  const perU = -L * 0.01;
  const perL = L * 0.29;
  const perW = W * 0.56;
  const galW = W * 0.125;
  const galH = H * 0.44;

  // Flanking 2-storey flat-roofed brick peristyle ranges (-v and +v, lined with phengites marble)
  for (const sv of [-1, 1]) {
    const gv = sv * (perW / 2 + galW / 2 + W * 0.01);
    k.quoinedWallBox(perU, gv, podiumY, perL, galW, galH, {
      wallColor: brick,
      quoinColor: travertine,
      dadoColor: giallo,
      surf: makeFacadeSurf(FACADE.domus, galH / 2, podiumY, 4.4, true),
      floors: 2,
    });
    k.box(
      perU,
      gv,
      podiumY + galH,
      perL + 0.5,
      galW + 0.5,
      0.46,
      travertine,
      TG_SURF.travertineAshlar,
      TG_SURF.marblePaving
    );
  }

  // Four-sided giallo antico & porta santa Corinthian peristyle colonnade + kiln-tile pent roofs
  const pColH = H * 0.31;
  const pColR = Math.max(0.22, Math.min(0.42, W * 0.004));
  const nPerColsU = Math.max(6, Math.min(12, Math.round(perL / 4.2)));
  const nPerColsV = Math.max(7, Math.min(14, Math.round(perW / 4.4)));
  for (const sv of [-1, 1]) {
    k.colRow(
      perU - perL * 0.44,
      sv * (perW * 0.45),
      perU + perL * 0.44,
      sv * (perW * 0.45),
      nPerColsU,
      podiumY,
      pColH,
      pColR,
      "corinthian",
      giallo
    );
    k.saggingGableRoof(
      perU,
      sv * (perW * 0.48),
      podiumY + pColH,
      perL * 0.94,
      Math.max(1.8, W * 0.045),
      0.78,
      { gableWallColor: marble, eaveOverhang: 0.26, segments: 3 }
    );
  }
  for (const su of [-1, 1]) {
    k.colRow(
      perU + su * (perL * 0.44),
      -perW * 0.4,
      perU + su * (perL * 0.44),
      perW * 0.4,
      nPerColsV,
      podiumY,
      pColH,
      pColR,
      "corinthian",
      giallo
    );
  }

  // Iconic Octagonal Fountain-Maze (Impluvium Octogonum) in the center of the Peristyle!
  const octR = Math.max(2.6, Math.min(perL, perW) * 0.29);
  k.ring(perU, 0, podiumY, octR, octR, Math.min(1.15, octR * 0.14), 0.92, marble, {
    seg: 8,
    surf: TG_SURF.grandAshlar,
    top: TG_SURF.marblePaving,
  });
  k.cyl(
    perU,
    0,
    podiumY + 0.06,
    octR * 0.87,
    0.52,
    TG_ROMAN_PALETTE.ceruleanWater,
    8
  );
  // Concentric octagonal brick-and-marble labyrinthine maze baffles
  k.ring(
    perU,
    0,
    podiumY + 0.08,
    octR * 0.66,
    octR * 0.66,
    Math.min(0.82, octR * 0.12),
    0.78,
    brick,
    {
      a0: 0.22,
      a1: Math.PI * 1.82,
      seg: 8,
      surf: TG_SURF.opusTestaceum,
      top: TG_SURF.marblePaving,
    }
  );
  k.ring(
    perU,
    0,
    podiumY + 0.08,
    octR * 0.42,
    octR * 0.42,
    Math.min(0.72, octR * 0.12),
    0.76,
    giallo,
    {
      a0: Math.PI * 0.65,
      a1: Math.PI * 2.28,
      seg: 8,
      surf: TG_SURF.grandAshlar,
      top: TG_SURF.marblePaving,
    }
  );
  // Central octagonal porphyry tazza & water jet
  k.cyl(
    perU,
    0,
    podiumY + 0.08,
    octR * 0.17,
    1.32,
    porphyry,
    8,
    octR * 0.22,
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );
  k.dome(
    perU,
    0,
    podiumY + 1.38,
    octR * 0.12,
    0.45,
    TG_ROMAN_PALETTE.ceruleanWater,
    8
  );

  // 4. ZONE C (-u): Cenatio Iovis (Imperial Banquet Hall on Hypocausts) + Twin Oval Nymphaea
  const cenU = -L * 0.305;
  const cenL = L * 0.245;
  const cenW = W * 0.31;
  const hypH = Math.max(1.6, H * 0.075); // Visible brick suspensurae hypocaust arch socle
  const cenWallH = H * 0.56;

  // Hypocaust brick arch vents along the base of the Cenatio Iovis ("floors heated from below")
  k.box(
    cenU,
    0,
    podiumY,
    cenL * 0.96,
    cenW * 0.96,
    hypH,
    brickDark,
    TG_SURF.opusTestaceum,
    TG_SURF.opusSectileSquare
  );
  const nHypVents = Math.max(5, Math.min(10, Math.round(cenL / 4.2)));
  for (const sv of [-1, 1]) {
    safeArcade(
      k,
      cenU,
      sv * (cenW * 0.49),
      podiumY,
      cenL * 0.96,
      0.55,
      hypH,
      nHypVents,
      brickDark,
      0,
      TG_SURF.opusTestaceum,
      0.55,
      0.5
    );
  }

  // Cenatio Iovis upper banquet hall (Statius Silvae 4.2) with triple garden windows & stibadium apse
  const cenTopBase = podiumY + hypH;
  k.quoinedWallBox(cenU, 0, cenTopBase, cenL, cenW, cenWallH, {
    wallColor: brick,
    quoinColor: travertine,
    dadoColor: porphyry,
    surf: makeFacadeSurf(FACADE.temple, cenWallH, cenTopBase, 5.8, true),
    floors: 1,
  });
  // Imperial dining apse at the south (-u) end
  const cenApseR = Math.min(cenW * 0.26, L * 0.042);
  k.cyl(
    cenU - cenL / 2 - cenApseR * 0.25,
    0,
    podiumY,
    cenApseR,
    hypH + cenWallH * 0.82,
    brick,
    18,
    undefined,
    TG_SURF.opusTestaceum
  );
  k.dome(
    cenU - cenL / 2 - cenApseR * 0.25,
    0,
    podiumY + hypH + cenWallH * 0.82,
    cenApseR,
    cenApseR * 0.52,
    TG_ROMAN_PALETTE.leadDome,
    18,
    TG_SURF.metalDome
  );
  // Crowning marble attic parapet & recessed multi-span kiln terracotta roof
  k.box(
    cenU,
    0,
    cenTopBase + cenWallH,
    cenL + 0.75,
    cenW + 0.75,
    H * 0.045,
    marble,
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );
  k.saggingGableRoof(
    cenU,
    0,
    cenTopBase + cenWallH + H * 0.045,
    cenL * 0.9,
    cenW * 0.86,
    Math.max(1.4, H * 0.095),
    {
      gableWallColor: marble,
      eaveOverhang: 0.32,
      segments: 3,
      antefixes: true,
    }
  );

  // Twin Elliptical Nymphaeum Fountain Courts flanking the Cenatio Iovis (±v)
  const nymV = cenW / 2 + W * 0.155;
  const nymRx = Math.max(2.0, L * 0.072);
  const nymRz = Math.max(2.0, W * 0.082);
  const cypH = Math.min(9.5, Math.min(L, W) * 0.095);
  const pineH = Math.min(11.8, Math.min(L, W) * 0.11);

  for (const sv of [-1, 1]) {
    const cv = sv * nymV;
    // Low brick screen wall enclosing each fountain court
    k.box(
      cenU,
      sv * (W * 0.43),
      podiumY,
      cenL,
      1.1,
      H * 0.24,
      brick,
      TG_SURF.opusTestaceum,
      TG_SURF.travertineAshlar
    );
    // Jewel-like oval marble fountain rim, cerulean pool & multi-niched brick/marble island core
    k.ring(cenU, cv, podiumY, nymRx, nymRz, Math.min(0.85, nymRx * 0.16), 0.88, marble, {
      seg: 24,
      surf: TG_SURF.grandAshlar,
      top: TG_SURF.marblePaving,
    });
    k.cyl(
      cenU,
      cv,
      podiumY + 0.05,
      Math.min(nymRx, nymRz) * 0.84,
      0.5,
      TG_ROMAN_PALETTE.ceruleanWater,
      20
    );
    k.ring(
      cenU,
      cv,
      podiumY + 0.1,
      nymRx * 0.48,
      nymRz * 0.48,
      Math.min(0.7, nymRx * 0.18),
      1.35,
      giallo,
      {
        seg: 16,
        surf: TG_SURF.grandAshlar,
        top: TG_SURF.marblePaving,
      }
    );
    k.statue(
      cenU,
      cv,
      podiumY + 1.45,
      Math.min(2.0, H * 0.075),
      gilt,
      false,
      false
    );
    // Flanking Palatine cypresses & umbrella stone pines in the fountain courts
    k.cypress(cenU - nymRx * 1.25, cv, podiumY, cypH);
    k.stonePine(cenU + nymRx * 1.2, cv, podiumY, pineH);
  }

  // 5. Cozy Tiny Glade bryophyte moss cushions & climbing Hedera ivy on brick pilasters
  k.mossCushions(perU, octR * 0.92, podiumY + 0.92, 2.2, 0.7, 5, 0.36);
  k.mossCushions(cenU, nymV + nymRz * 0.85, podiumY + 0.88, 1.8, 0.6, 4, 0.34);
  k.mossCushions(cenU, -nymV - nymRz * 0.85, podiumY + 0.88, 1.8, 0.6, 4, 0.34);
  k.climbingIvy(
    stateU - sideHallL * 0.25,
    -sideHallV - sideHallW / 2,
    podiumY + 0.25,
    basHallH * 0.78,
    -Math.PI / 2
  );
  k.climbingIvy(
    cenU + cenL * 0.2,
    -W * 0.43 - 0.55,
    podiumY + 0.2,
    H * 0.22,
    -Math.PI / 2
  );

  return k.out;
}

// ---------------------------------------------------------------------------------------------------
// EXPORTED SHARD REGISTRY (`MONUMENT_SHARD_M16`)
// ---------------------------------------------------------------------------------------------------

export const MONUMENT_SHARD_M16: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a2-house-livia",
      title: "House of Livia",
      latinName: "Domus Liviae (Domus Augusti)",
      category: "monument",
      culture: "roman",
      eraSpan: [-50, 2100],
      landmarkIds: ["a2-house-livia"],
      dimensionsM: [39.7, 23.1, 8],
      materials: [
        "Aniene tufa opus reticulatum",
        "Travertine quoins & impluvium coping",
        "Second Style Pompeian red & ochre frescoed plaster",
        "Black-and-white opus signinum / sectile mosaic",
        "6-swatch kiln terracotta roof tiles",
      ],
      tinyGladeDetails: [
        "Sunken mosaic atrium with cerulean impluvium & painted Tuscan pillars",
        "Barrel-vaulted Tablinum of Polyphemus & Io under sagging antefixed terracotta roof",
        "Flanking Alae with sculpted pine-festoon garland & cinnabar ribbon friezes",
        "Two-storey hipped street range with arched tufa fauces & cantilevered oak maenianum",
        "3D bryophyte moss cushions, climbing Hedera ivy & Palatine garden cypresses",
      ],
      historicalSources: [
        "Claridge Rome, pp. 139-142 (House of Livia / Domus Augusti)",
        "Platner-Ashby, s.v. Domus Liviae (pp. 185-186)",
        "LTUR II, s.v. Domus Augusti (I. Iacopi)",
        "Lanciani FUR, pl. 29 (Palatium)",
        "Vitruvius, De Architectura 6.3 (Atrium, Tablinum & Alae proportions)",
        "G. Carettoni, Das Haus des Augustus auf dem Palatin (1983)",
      ],
      districtTag: "Palatine",
      audit: {
        passed: true,
        auditedBy: "critic-c03",
        vertexCount: 11200,
        triangleCount: 5380,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Fixed cantilevered oak maenianum orientation on the +u Clivus Palatinus street front so railing and flowerbox face outward; verified sunken mosaic atrium, barrel-vaulted Tablinum, Second Style pine-garland alae, and hipped 2-storey front range.",
      },
    },
    build: buildHouseOfLivia,
  },
  {
    meta: {
      id: "monument:rome:a2-apollo-palatinus",
      title: "Temple of Apollo Palatinus",
      latinName: "Aedes Apollinis Palatini",
      category: "monument",
      culture: "roman",
      eraSpan: [-28, 2100],
      landmarkIds: ["a2-apollo-palatinus"],
      dimensionsM: [44, 24, 22],
      materials: [
        "Luna (Carrara) white marble ashlar & fluted Corinthian columns",
        "Numidian giallo antico marble portico shafts & orthostates",
        "Aniene tufa podium core",
        "Carved ivory & gilt-bronze temple doors",
        "Polychrome Campana terracotta plaques & roof antefixes",
      ],
      tinyGladeDetails: [
        "High Luna-marble stepped podium with parotid tripod statues & forecourt Altar of Apollo",
        "Hexastyle Corinthian deep pronaos & pseudoperipteral cella with engaged half-columns",
        "Carved ivory-inlaid bronze cella portal & Actian naval rostrum crest",
        "Blazing gilt-bronze Quadriga of Sol crowning the front pediment apex",
        "Flanking Porticus of the Danaids giallo antico colonnades, Danaid herms, laurels, moss & ivy",
      ],
      historicalSources: [
        "Cassius Dio 53.1.3; Propertius 2.31.1-16; Ammianus Marcellinus 23.3.3",
        "G. Carettoni, Das Haus des Augustus auf dem Palatin (1983)",
        "Claridge Rome, pp. 143-145 (Temple of Apollo Palatinus)",
        "Platner-Ashby, s.v. Apollo Palatinus, Aedes (pp. 16-19)",
        "LTUR I, s.v. Apollo, aedes in Palatio (P. Gros)",
        "Lanciani FUR, pl. 29; Vitruvius, De Architectura 3.3",
      ],
      districtTag: "Palatine",
      audit: {
        passed: true,
        auditedBy: "critic-c03",
        vertexCount: 15400,
        triangleCount: 7420,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes:
          "Verified 44x24x22m Luna-marble hexastyle Corinthian sanctuary, Altar of Apollo & Myron's heifers, ivory-inlaid bronze cella doors, Campana antefixes, Sol's golden quadriga, and Porticus of the Danaids with zero eaves collision.",
      },
    },
    build: buildTempleOfApolloPalatinus,
  },
  {
    meta: {
      id: "monument:rome:a2-domus-tiberiana",
      title: "Domus Tiberiana (palace on the north-west Palatine)",
      latinName: "Domus Tiberiana",
      category: "monument",
      culture: "roman",
      eraSpan: [40, 2100],
      landmarkIds: ["a2-domus-tiberiana"],
      dimensionsM: [218.6, 120.5, 24],
      materials: [
        "Opus testaceum imperial brick-faced concrete",
        "Travertine ashlar quoins, buttress imposts & corbelled loggia balconies",
        "Cipollino & Luna marble Corinthian peristyle colonnades",
        "Ochre & cream limewash stuccoed upper palace ranges",
        "6-swatch kiln terracotta corner belvedere roofs",
      ],
      tinyGladeDetails: [
        "4-tiered vaulted opus testaceum substructures & Hadrianic Clivus Victoriae buttresses",
        "Continuous travertine corbelled loggia balcony & cipollino piano nobile Forum arcade",
        "Central peristyle courtyard with excavated oval marble piscina & gilt-bronze statue",
        "Flat terraced rooftop viridarium parterres with umbrella stone pines & cypresses (precursor of Orti Farnesiani)",
        "Corner belvedere diaetae pavilions, cantilevered maeniana, climbing ivy & moss cushions",
      ],
      historicalSources: [
        "Tacitus, Histories 1.27, 3.84; Suetonius, Tiberius 5, Caligula 22; Liber Pontificalis (John VII)",
        "C. Krause, Domus Tiberiana: Nuove ricerche, studi di restauro (1985-1994)",
        "Claridge Rome, pp. 148-150 (Domus Tiberiana)",
        "Platner-Ashby, s.v. Domus Tiberiana (pp. 191-194)",
        "LTUR II, s.v. Domus Tiberiana (C. Krause)",
        "Lanciani FUR, pl. 29",
      ],
      districtTag: "Palatine",
      audit: {
        passed: true,
        auditedBy: "critic-c03",
        vertexCount: 48800,
        triangleCount: 23540,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Corrected both lateral +/-u cantilevered maeniana turns so their railings and flowerboxes project outward; verified 4-tiered Hadrianic Clivus Victoriae brick substructures, oval marble piscina, and Farnese-precursor rooftop gardens.",
      },
    },
    build: buildDomusTiberiana,
  },
  {
    meta: {
      id: "monument:rome:a2-domus-flavia",
      title: "Domus Flavia (the state halls of Domitian's palace)",
      latinName: "Domus Flavia (Palatium Domitiani)",
      category: "monument",
      culture: "roman",
      eraSpan: [92, 2100],
      landmarkIds: ["a2-domus-flavia"],
      dimensionsM: [151.2, 100.5, 30],
      materials: [
        "Opus testaceum brick-faced concrete (architect Rabirius)",
        "Cipollino, Numidian giallo antico & Luna marble colonnades and opus sectile",
        "Egyptian purple porphyry dados, tazza & colossal niche statuary",
        "Travertine podium plinths & corner quoins",
        "6-swatch kiln terracotta coffered roof spans & lead apse semi-domes",
      ],
      tinyGladeDetails: [
        "North cipollino entrance portico with imperial fastigium & gilt-bronze Quadriga",
        "32 m wide Aula Regia throne room flanked by the apsidal Basilica & Lararium",
        "Phengites-lined central peristyle with concentric 8-sided Octagonal Fountain-Maze",
        "Cenatio Iovis banquet hall raised over visible brick hypocaust suspensurae vents",
        "Twin jewel-like oval nymphaeum fountain courts with stone pines, cypresses, moss & ivy",
      ],
      historicalSources: [
        "Martial, Epigrams 7.56, 8.36; Statius, Silvae 4.2; Suetonius, Domitian 14.4",
        "Claridge Rome, pp. 150-154 (Domus Augustana / Domus Flavia)",
        "Platner-Ashby, s.v. Domus Augustiana (pp. 158-166)",
        "LTUR II, s.v. Domus Augustana, Domus Flavia (L. Sasso D'Elia)",
        "Lanciani FUR, pl. 29; Vitruvius, De Architectura 6.3",
      ],
      districtTag: "Palatine",
      audit: {
        passed: true,
        auditedBy: "critic-c03",
        vertexCount: 36800,
        triangleCount: 17760,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes:
          "Added determinant-+1 WIDE_FRONT quarter-turn adapter so Aula Regia aligns to bearing 43 deg NE across the full 151.2m axis in live city generation, and fixed both inverted/overflowing grand entrance stair flights; verified 32m Aula Regia, Octagonal Fountain-Maze, and hypocaust Cenatio Iovis.",
      },
    },
    build: buildDomusFlavia,
  },
];
