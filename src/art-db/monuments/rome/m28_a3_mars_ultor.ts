// Rome Monument Shard m28 — Imperial Fora II: Augustus, Vespasian, Nerva & Domitian
// Bespoke Tiny Glade 3D monument blueprints for:
//   1. `a3-mars-ultor`    — Temple of Mars Ultor (Aedes Martis Ultoris, Forum Augustum, 2 BCE)
//   2. `a3-templum-pacis` — Temple of Peace (Templum Pacis / Forum Vespasiani, 75 CE)
//   3. `a3-forum-nerva`   — Forum of Nerva / Forum Transitorium (Colonnacce & Ianus Quadrifrons, 97 CE)
//   4. `a3-minerva-nerva` — Temple of Minerva in the Forum of Nerva (Aedes Minervae, 97–1606 CE)

import {
  TG_ROMAN_PALETTE,
  TG_SURF,
  TgCityKit,
} from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { mix, shade, type Solid } from "@/worlds/cities/engine/solids";

// ---------------------------------------------------------------------------------------------------
// 1. Temple of Mars Ultor (`a3-mars-ultor`)
//    Octastyle Corinthian peripteros sine postico backed flush against the rusticated peperino Subura
//    firewall with travertine bonding courses, high Luna-marble podium with 17 front steps & recessed
//    sacrificial altar, lateral fountain basins, apsidal cult cella for the Parthian standards,
//    Villa-Medici sculpted pediment relief, and 6-swatch sagging kiln-terracotta roof.
// ---------------------------------------------------------------------------------------------------

function buildMarsUltor(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(24, ctx.p.L);
  const W = Math.max(18, ctx.p.W);
  const H = Math.max(16, ctx.p.H > 2 ? ctx.p.H : 30);
  const y = ctx.p.y;

  const luna = TG_ROMAN_PALETTE.carraraMarble;
  const peperino = TG_ROMAN_PALETTE.peperino;
  const trav = TG_ROMAN_PALETTE.travertine;
  const giallo = TG_ROMAN_PALETTE.gialloAntico;
  const pavonazzetto = "#ebe3dc";
  const bronze = TG_ROMAN_PALETTE.agedBronze;
  const gilt = TG_ROMAN_PALETTE.giltBronze;
  const roofBase = k.pickKilnTile();

  // 1. Rear Subura Firewall (`Lapis Gabinus` / peperino ashlar with travertine bonding courses)
  //    Makes the temple authentically `peripteros sine postico` along the -u boundary.
  const fwThick = Math.min(2.1, L * 0.044);
  const fwU = -L / 2 + fwThick / 2 + 0.35;
  const fwW = W - 0.6;
  const fwH = H * 0.91;

  k.box(fwU, 0, y, fwThick, fwW, fwH, peperino, TG_SURF.rusticAshlar);
  // Three travertine bonding courses (`Lapis Tiburtinus` stringcourses attested on the Subura wall)
  for (const frac of [0.28, 0.58, 0.88]) {
    k.box(
      fwU,
      0,
      y + fwH * frac,
      fwThick + 0.24,
      fwW + 0.2,
      0.42,
      trav,
      TG_SURF.travertineAshlar
    );
  }
  // Crowning peperino-and-travertine firewall coping
  k.box(
    fwU,
    0,
    y + fwH,
    fwThick + 0.45,
    fwW + 0.35,
    0.55,
    shade(trav, 1.02),
    TG_SURF.travertineAshlar
  );
  // Alternating tufa/travertine quoins on firewall ends
  const fwCourses = Math.max(4, Math.min(18, Math.floor(fwH / 1.45)));
  for (const sv of [-1, 1]) {
    for (let i = 0; i < fwCourses; i++) {
      const longV = i % 2 === 0;
      const qd = longV ? 0.95 : 0.55;
      k.box(
        fwU,
        sv * (fwW / 2 - qd / 2 + 0.06),
        y + 0.3 + i * (fwH / Math.max(1, fwCourses)),
        fwThick + 0.14,
        qd,
        0.72,
        i % 3 === 0 ? trav : TG_ROMAN_PALETTE.anisTufa,
        TG_SURF.travertineAshlar,
        undefined,
        0,
        true
      );
    }
  }

  // 2. High Luna-Marble Podium, Parotid Cheek-Walls, Fountain Basins & Recessed Stair Altar
  const podH = Math.max(2.9, H * 0.125);
  const uRear = fwU + fwThick / 2;
  const uFront = L / 2 - 0.45;
  const totalPodL = Math.max(14, uFront - uRear);
  const podW = W - 1.6;
  const stairD = Math.min(totalPodL * 0.22, Math.max(4.4, podH * 2.35));
  const bodyPodL = Math.max(8, totalPodL - stairD);
  const bodyPodU = uRear + bodyPodL / 2;

  // Base moulded socle & main Luna-marble podium die
  k.box(
    (uRear + uFront) / 2,
    0,
    y,
    totalPodL + 0.3,
    podW + 0.7,
    podH * 0.2,
    shade(luna, 0.95),
    TG_SURF.travertineAshlar
  );
  k.box(
    bodyPodU,
    0,
    y + podH * 0.2,
    bodyPodL,
    podW,
    podH * 0.64,
    luna,
    TG_SURF.grandAshlar
  );
  // Podium crowning cornice + polychrome marble pteroma pavement
  k.box(
    bodyPodU,
    0,
    y + podH * 0.84,
    bodyPodL + 0.55,
    podW + 0.6,
    podH * 0.16,
    shade(luna, 1.03),
    TG_SURF.grandAshlar,
    TG_SURF.opusSectileSquare
  );

  // Parotid cheek-walls + flanking marble fountain basins at stair foot
  const stairW = podW * 0.68;
  const cheekW = Math.max(1.2, (podW - stairW) / 2);
  const stairCenterU = uFront - stairD / 2;
  for (const sv of [-1, 1]) {
    const cv = sv * (podW / 2 - cheekW / 2);
    k.box(
      stairCenterU,
      cv,
      y + podH * 0.2,
      stairD,
      cheekW,
      podH * 0.8,
      luna,
      TG_SURF.grandAshlar,
      TG_SURF.marblePaving
    );
    k.box(
      stairCenterU,
      cv,
      y + podH * 0.86,
      stairD + 0.35,
      cheekW + 0.35,
      podH * 0.14,
      shade(luna, 1.04),
      TG_SURF.grandAshlar,
      TG_SURF.marblePaving
    );
    // Heroic armored bronze statue on parotid pier
    k.statue(
      uFront - Math.min(1.5, stairD * 0.26),
      cv,
      y + podH,
      Math.min(3.1, podH * 0.82),
      bronze,
      false,
      true
    );
    // Low marble fountain basin tucked at outer cheek-wall toe (Ganzert / Meneghini plan)
    const basinW = Math.min(2.8, stairD * 0.38);
    const basinD = Math.min(1.8, cheekW * 0.72);
    const basinU = uFront - basinW / 2 - 0.15;
    k.box(
      basinU,
      cv,
      y + podH * 0.2,
      basinW,
      basinD + 0.28,
      0.62,
      trav,
      TG_SURF.travertineAshlar,
      undefined,
      0,
      true
    );
    k.box(
      basinU,
      cv,
      y + podH * 0.2 + 0.48,
      Math.max(0.4, basinW - 0.34),
      Math.max(0.4, basinD - 0.1),
      0.16,
      TG_ROMAN_PALETTE.ceruleanWater,
      undefined,
      undefined,
      0,
      true
    );
  }

  // 17 front marble steps rising toward -u (onto the pronaos)
  const nSteps = 17;
  for (let i = 0; i < nSteps; i++) {
    const sh = (podH * (i + 1)) / nSteps;
    const run = stairD * (1 - i / nSteps);
    const su = uFront - stairD + run / 2;
    k.box(
      su,
      0,
      y,
      run,
      stairW,
      sh,
      shade(luna, 0.97 + (i % 2) * 0.015),
      undefined,
      TG_SURF.marblePaving
    );
  }

  // Recessed Sacrificial Altar of Mars Ultor (`Ara Martis`) set into the middle flight of steps
  const altarU = uFront - stairD * 0.38;
  const altarW = Math.min(6.4, stairW * 0.34);
  const altarD = Math.min(2.6, stairD * 0.28);
  const altarBaseY = y + podH * 0.34;
  k.box(
    altarU,
    0,
    altarBaseY,
    altarD + 0.5,
    altarW + 0.5,
    podH * 0.36,
    luna,
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );
  k.box(
    altarU,
    0,
    altarBaseY + podH * 0.36,
    altarD,
    altarW,
    0.72,
    pavonazzetto,
    TG_SURF.grandAshlar
  );
  // Altar pulvini bolsters + bronze sacrificial brazier
  for (const sv of [-1, 1]) {
    k.box(
      altarU,
      sv * (altarW / 2 - 0.22),
      altarBaseY + podH * 0.36 + 0.72,
      altarD + 0.08,
      0.38,
      0.28,
      giallo,
      undefined,
      undefined,
      0,
      true
    );
  }
  k.cyl(
    altarU,
    0,
    altarBaseY + podH * 0.36 + 0.72,
    0.42,
    0.36,
    bronze,
    10,
    0.52,
    undefined,
    undefined,
    true
  );

  // 3. Octastyle Corinthian Peripteros Sine Postico Colonnade (8 front, 8 lateral + firewall pier)
  const topY = y + podH;
  const entH = H * 0.115;
  const roofH = (podW - 1.2) * 0.185;
  const colH = Math.max(8.2, H - podH - entH - roofH);

  const colSpanV = Math.max(8, podW - 2.1);
  const spV = colSpanV / 7;
  const colR = Math.min(0.9, Math.max(0.42, spV * 0.195));
  const uColFront = uFront - stairD - 0.95;
  const uColRear = uRear + 2.3;

  // 8 front Corinthian columns
  k.colRow(
    uColFront,
    -colSpanV / 2,
    uColFront,
    colSpanV / 2,
    8,
    topY,
    colH,
    colR,
    "corinthian",
    luna
  );

  // 8 lateral Corinthian columns per flank (`sine postico`: no rear colonnade; ends in a firewall pilaster)
  const nFlankCols = 8;
  for (const sv of [-1, 1]) {
    const cv = sv * (colSpanV / 2);
    k.colRow(
      uColRear,
      cv,
      uColFront - (uColFront - uColRear) / Math.max(1, nFlankCols),
      cv,
      nFlankCols - 1,
      topY,
      colH,
      colR,
      "corinthian",
      luna
    );
    // Terminal responder pilaster pier against the peperino Subura firewall
    k.box(
      uRear + 0.48,
      cv,
      topY,
      0.96,
      colR * 2.05,
      colH,
      luna,
      TG_SURF.grandAshlar
    );
    // Podium vertical die strips beneath lateral columns
    for (let i = 0; i < nFlankCols; i++) {
      const cu =
        uColRear +
        ((uColFront - uColRear) * i) / Math.max(1, nFlankCols - 1);
      k.box(
        cu,
        sv * (podW / 2 + 0.04),
        y + podH * 0.2,
        colR * 1.6,
        0.16,
        podH * 0.64,
        shade(luna, 1.03),
        undefined,
        undefined,
        0,
        true
      );
    }
  }

  // Deep pycnostyle pronaos inner columns framing the central axis
  const bayU = (uColFront - uColRear) / Math.max(1, nFlankCols - 1);
  for (const rowIdx of [1, 2]) {
    const ru = uColFront - bayU * rowIdx;
    for (const sv of [-1, 1]) {
      k.col(
        ru,
        sv * (spV * 1.5),
        topY,
        colR * 0.94,
        colH,
        "corinthian",
        pavonazzetto
      );
    }
  }

  // 4. Marble Cella, Cult Apse (`Adyton` for Mars, Venus & Parthian Signa), & Gilded Bronze Doors
  const uCellaFront = uColFront - bayU * 2.75;
  const apseD = Math.min(3.4, bodyPodL * 0.11);
  const uCellaRear = uRear + apseD * 0.55;
  const cellaL = Math.max(6, uCellaFront - uCellaRear);
  const cellaU = (uCellaFront + uCellaRear) / 2;
  const cellaW = Math.max(6, colSpanV - spV * 1.95);

  k.box(
    cellaU,
    0,
    topY,
    cellaL,
    cellaW,
    colH,
    shade(luna, 0.97),
    TG_SURF.grandAshlar
  );
  // Giallo Antico moulded cella dado + mid-height Greek-key meander belt
  k.box(
    cellaU,
    0,
    topY + 0.05,
    cellaL + 0.14,
    cellaW + 0.14,
    1.15,
    giallo,
    TG_SURF.travertineAshlar,
    undefined,
    0,
    true
  );
  k.box(
    cellaU,
    0,
    topY + colH * 0.54,
    cellaL + 0.2,
    cellaW + 0.2,
    0.36,
    pavonazzetto,
    undefined,
    undefined,
    0,
    true
  );

  // Engaged pilasters along the cella exterior flanks
  const nCellaPil = Math.max(4, Math.round(cellaL / Math.max(2.5, bayU)));
  for (const sv of [-1, 1]) {
    for (let i = 0; i <= nCellaPil; i++) {
      const pu =
        uCellaRear + 0.4 + ((cellaL - 0.8) * i) / Math.max(1, nCellaPil);
      k.box(
        pu,
        sv * (cellaW / 2 + 0.08),
        topY,
        0.62,
        0.24,
        colH * 0.98,
        luna,
        TG_SURF.grandAshlar,
        undefined,
        0,
        true
      );
    }
  }

  // Rear cult apse drum backing into the Subura firewall (housed Mars, Venus & Parthian standards)
  const apseR = Math.min(cellaW * 0.34, 5.2);
  k.ring(uCellaRear + 0.3, 0, topY, apseR, apseR, 1.15, colH * 0.88, luna, {
    a0: Math.PI / 2,
    a1: Math.PI * 1.5,
    seg: 20,
    surf: TG_SURF.grandAshlar,
  });
  k.bellConicalRoof(
    uCellaRear + 0.2,
    0,
    topY + colH * 0.88,
    apseR * 0.96,
    Math.min(3.4, colH * 0.22),
    mix(roofBase, TG_ROMAN_PALETTE.kilnTiles[3], 0.5),
    TG_SURF.terracottaRoof,
    18,
    gilt
  );

  // Monumental Pronaos Doorway & Parthian Military Standards (`Signa Recepta`) in flanking niches
  const doorW = Math.min(cellaW * 0.34, 5.6);
  const doorH = colH * 0.7;
  k.box(
    uCellaFront + 0.2,
    0,
    topY,
    0.42,
    doorW + 1.3,
    doorH + 0.9,
    pavonazzetto,
    TG_SURF.grandAshlar
  );
  k.box(
    uCellaFront + 0.36,
    0,
    topY + doorH + 0.65,
    0.68,
    doorW + 1.9,
    0.52,
    luna,
    TG_SURF.grandAshlar
  );
  // Recessed bronze valve doors with gilt bosses
  k.box(uCellaFront + 0.32, 0, topY + 0.12, 0.22, doorW, doorH, "#4f3a24");
  for (const sv of [-1, 1]) {
    k.box(
      uCellaFront + 0.42,
      sv * (doorW * 0.24),
      topY + 0.25,
      0.08,
      doorW * 0.42,
      doorH - 0.35,
      bronze,
      undefined,
      undefined,
      0,
      true
    );
    // Flanking pronaos niches with gilt Parthian legionary eagle standards (`signa`)
    const nicheV = sv * (cellaW * 0.34);
    k.box(
      uCellaFront + 0.16,
      nicheV,
      topY + 1.5,
      0.28,
      1.55,
      4.2,
      shade(pavonazzetto, 0.9),
      TG_SURF.grandAshlar,
      undefined,
      0,
      true
    );
    k.cyl(
      uCellaFront + 0.34,
      nicheV,
      topY + 1.65,
      0.07,
      3.5,
      gilt,
      6,
      0.06,
      undefined,
      undefined,
      true
    );
    for (const ringH of [2.6, 3.3, 4.0]) {
      k.cyl(
        uCellaFront + 0.34,
        nicheV,
        topY + ringH,
        0.22,
        0.1,
        gilt,
        8,
        undefined,
        undefined,
        undefined,
        true
      );
    }
    k.box(
      uCellaFront + 0.36,
      nicheV,
      topY + 4.95,
      0.16,
      0.52,
      0.34,
      gilt,
      undefined,
      undefined,
      0,
      true
    );
  }

  // 5. Entablature, Villa-Medici Sculpted Pediment & 6-Swatch Sagging Kiln-Terracotta Roof
  const entY = topY + colH;
  const entU0 = uRear + 0.15;
  const entU1 = uColFront + colR + 0.35;
  const entSpanL = Math.max(10, entU1 - entU0);
  const entCenterU = (entU0 + entU1) / 2;
  const entSpanW = colSpanV + colR * 2 + 0.5;

  // Triple-fascia architrave, garland frieze, and projecting modillion cornice
  k.box(
    entCenterU,
    0,
    entY,
    entSpanL,
    entSpanW,
    entH * 0.4,
    luna,
    TG_SURF.grandAshlar
  );
  k.box(
    entCenterU,
    0,
    entY + entH * 0.4,
    entSpanL + 0.16,
    entSpanW + 0.16,
    entH * 0.34,
    shade(pavonazzetto, 0.96)
  );
  k.box(
    entCenterU,
    0,
    entY + entH * 0.74,
    entSpanL + 0.85,
    entSpanW + 0.85,
    entH * 0.26,
    shade(luna, 1.04)
  );

  // Tiny Glade 6-swatch sagging kiln-terracotta roof with marble pediments, oak soffit & antefixes
  const roofBaseY = entY + entH;
  k.saggingGableRoof(
    entCenterU - 0.08,
    0,
    roofBaseY,
    entSpanL + 0.1,
    entSpanW + 0.15,
    roofH + 0.08,
    {
      roofColor: roofBase,
      gableWallColor: luna,
      segments: 4,
      sagAmount: Math.min(0.24, roofH * 0.06),
      eaveOverhang: 0.44,
      antefixes: true,
    }
  );

  // Sculpted tympanum backing & 7 Villa-Medici relief figures proud of the +u front pediment face
  const tympU = entU1 + 0.44;
  k.gable(
    tympU,
    0,
    roofBaseY + 0.12,
    0.18,
    entSpanW * 0.82,
    roofH * 0.78,
    shade(giallo, 0.9),
    TG_SURF.grandAshlar,
    shade(pavonazzetto, 0.88),
    0,
    true
  );
  const figOffsets = [-0.32, -0.21, -0.1, 0, 0.1, 0.21, 0.32];
  for (const fv of figOffsets) {
    const absF = Math.abs(fv);
    const fh = Math.max(0.65, roofH * (0.68 - absF * 1.45));
    const fc = fv === 0 ? gilt : luna;
    k.cyl(
      tympU + 0.1,
      fv * entSpanW,
      roofBaseY + 0.18,
      0.24,
      fh,
      fc,
      7,
      0.16,
      undefined,
      undefined,
      true
    );
  }

  // Corner winged-Victory acroteria + apex gilt-bronze quadriga of Mars
  for (const sv of [-1, 1]) {
    const av = sv * (entSpanW / 2 + 0.28);
    k.box(tympU, av, roofBaseY, 0.68, 0.68, 0.52, luna, undefined, undefined, 0, true);
    k.statue(tympU, av, roofBaseY + 0.52, 2.0, gilt, false, false);
  }
  k.quadriga(
    tympU - 0.6,
    0,
    roofBaseY + roofH * 0.94,
    Math.min(3.5, entSpanW * 0.12),
    0,
    gilt
  );

  // 6. Cozy Tiny Glade Storytelling: Bryophyte Moss Cushions & Climbing Hedera Ivy on the Firewall
  for (const sv of [-1, 1]) {
    k.mossCushions(
      fwU + 0.2,
      sv * (fwW * 0.36),
      y + 0.06,
      1.2,
      2.8,
      5,
      0.44
    );
    k.mossCushions(
      uFront - 1.2,
      sv * (podW / 2 - cheekW / 2),
      y + podH * 0.2 + 0.64,
      1.4,
      1.0,
      3,
      0.32
    );
    k.climbingIvy(
      fwU - fwThick / 2 - 0.05,
      sv * (fwW * 0.28),
      y + 0.25,
      Math.min(11.5, fwH * 0.44),
      Math.PI
    );
  }

  return k.out;
}

// ---------------------------------------------------------------------------------------------------
// 2. Temple of Peace (`a3-templum-pacis`)
//    Vespasian's 145 x 110 m garden-museum square (75 CE, Severan restoration c. 203 CE):
//    - Six excavated marble-curbed euripi water channels with planted Rosa gallica rose beds & statues
//    - Recessed SE hexastyle Aedes Pacis hall with colossal pink Syene granite Corinthian columns & apse
//    - Flanking Bibliotheca Pacis & museum halls (SW hall bearing the incised Forma Urbis Romae map!)
//    - Three-sided granite-columned porticoes with barrel-vaulted exedrae, stone pines & cypresses
// ---------------------------------------------------------------------------------------------------

function buildTemplumPacis(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(60, ctx.p.L);
  const W = Math.max(48, ctx.p.W);
  const H =
    ctx.p.H > 6
      ? ctx.p.H
      : Math.max(18, Math.min(26, Math.min(L, W) * 0.22));
  const y = ctx.p.y;

  const luna = TG_ROMAN_PALETTE.carraraMarble;
  const trav = TG_ROMAN_PALETTE.travertine;
  const travWarm = TG_ROMAN_PALETTE.travertineWarm;
  const pinkGranite = "#c88775";
  const africano = "#685c58";
  const giallo = TG_ROMAN_PALETTE.gialloAntico;
  const brick = TG_ROMAN_PALETTE.opusBrick;
  const brickDark = TG_ROMAN_PALETTE.opusBrickDark;
  const bronze = TG_ROMAN_PALETTE.agedBronze;
  const gilt = TG_ROMAN_PALETTE.giltBronze;
  const water = TG_ROMAN_PALETTE.ceruleanWater;
  const roofMain = k.pickKilnTile();

  // 1. Precinct Esplanade Base & Axial Marble Promenade
  const padH = 0.34;
  k.box(0, 0, y, L - 0.6, W - 0.6, padH, travWarm, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  const baseY = y + padH;

  const seDepth = Math.min(30, L * 0.21);
  const nwDepth = Math.min(7.2, L * 0.052);
  const exedraProj = Math.min(3.8, W * 0.036);
  const latPortD = Math.min(8.8, W * 0.082);

  const uCourtMin = -L / 2 + nwDepth + 0.6;
  const uCourtMax = L / 2 - seDepth - 0.6;
  const courtL = Math.max(20, uCourtMax - uCourtMin);
  const courtCenterU = (uCourtMin + uCourtMax) / 2;
  const courtHalfV = Math.max(14, W / 2 - exedraProj - latPortD - 1.0);

  // Central axial opus sectile ceremonial walkway from NW Argiletum gates to SE Aedes Pacis
  k.box(
    courtCenterU,
    0,
    baseY,
    courtL,
    Math.min(11, courtHalfV * 0.32),
    0.08,
    luna,
    undefined,
    TG_SURF.opusSectileSquare
  );

  // 2. Southeast Monumental Range (+u): Recessed Hexastyle Aedes Pacis + Twin Bibliotheca/Museum Wings
  const seCenterU = L / 2 - seDepth / 2 - 0.5;
  const seFrontU = L / 2 - seDepth - 0.5;
  const seSpanW = W - 2.2;
  const sePodH = 1.55;

  // Continuous raised podium & 5 marble steps across the entire SE museum/temple range
  k.box(
    seCenterU,
    0,
    baseY,
    seDepth,
    seSpanW,
    sePodH,
    trav,
    TG_SURF.grandAshlar,
    TG_SURF.opusSectileSquare
  );
  const seStairD = 2.6;
  for (let s = 0; s < 5; s++) {
    const sh = (sePodH * (s + 1)) / 5;
    const run = seStairD * (1 - s / 5);
    k.box(
      seFrontU - seStairD + run / 2,
      0,
      baseY,
      run,
      seSpanW * 0.92,
      sh,
      shade(luna, 0.98),
      undefined,
      TG_SURF.marblePaving
    );
  }

  const seFloorY = baseY + sePodH;
  const aedesW = Math.min(28, seSpanW * 0.26);
  const aedesColH = H * 0.54;
  const aedesEntH = H * 0.11;
  const aedesRoofH = aedesW * 0.19;
  const apseProj = Math.min(4.8, seDepth * 0.18);
  const aedesBodyL = Math.max(8, seDepth - apseProj - 3.6);
  const aedesBodyU = seFrontU + 3.4 + aedesBodyL / 2;

  // Central Aedes Pacis cella body + hexastyle monolithic pink Syene granite pronaos facing -u
  k.quoinedWallBox(
    aedesBodyU,
    0,
    seFloorY,
    aedesBodyL,
    aedesW - 1.4,
    aedesColH,
    {
      wallColor: luna,
      quoinColor: trav,
      dadoColor: giallo,
      surf: TG_SURF.grandAshlar,
      floors: 2,
    }
  );
  // 6 giant pink Aswan granite Corinthian columns on the garden front (seFrontU + 1.1)
  const aedesColSpan = aedesW - 2.0;
  const aedesColR = Math.min(0.84, Math.max(0.42, (aedesColSpan / 5) * 0.18));
  k.colRow(
    seFrontU + 1.1,
    -aedesColSpan / 2,
    seFrontU + 1.1,
    aedesColSpan / 2,
    6,
    seFloorY,
    aedesColH,
    aedesColR,
    "corinthian",
    pinkGranite
  );
  // Inner pronaos columns + monumental bronze cult doors facing -u
  for (const sv of [-1, 1]) {
    k.col(
      seFrontU + 2.5,
      sv * (aedesColSpan * 0.3),
      seFloorY,
      aedesColR * 0.9,
      aedesColH,
      "corinthian",
      pinkGranite
    );
  }
  const paxDoorW = Math.min(5.0, aedesW * 0.22);
  const paxDoorH = aedesColH * 0.68;
  const cellaFrontFaceU = seFrontU + 3.35;
  k.box(
    cellaFrontFaceU - 0.18,
    0,
    seFloorY,
    0.36,
    paxDoorW + 1.2,
    paxDoorH + 0.75,
    luna,
    TG_SURF.grandAshlar
  );
  k.box(
    cellaFrontFaceU - 0.26,
    0,
    seFloorY + 0.12,
    0.2,
    paxDoorW,
    paxDoorH,
    bronze
  );

  // Projecting SE cult apse (`+u` end, strictly resting on SE podium inside +L/2) housing the statue of Pax
  const paxApseR = Math.min(aedesW * 0.28, apseProj + 0.2);
  const paxApseU = aedesBodyU + aedesBodyL / 2 - 0.55;
  k.ring(
    paxApseU,
    0,
    seFloorY,
    paxApseR,
    paxApseR,
    1.1,
    aedesColH * 0.86,
    brick,
    {
      a0: -Math.PI / 2,
      a1: Math.PI / 2,
      seg: 20,
      surf: TG_SURF.opusTestaceum,
    }
  );
  k.bellConicalRoof(
    paxApseU + 0.1,
    0,
    seFloorY + aedesColH * 0.86,
    paxApseR * 0.92,
    Math.min(3.2, aedesColH * 0.22),
    TG_ROMAN_PALETTE.kilnTiles[1],
    TG_SURF.terracottaRoof,
    18,
    gilt
  );

  // Aedes Pacis entablature, garden-facing pediment (`-u`), sagging 6-swatch kiln roof & gilt Pax acroteria
  const aedesEntL = aedesBodyL + 2.8;
  const aedesEntU = seFrontU + 0.8 + aedesEntL / 2;
  const aedesEntY = seFloorY + aedesColH;
  k.box(aedesEntU, 0, aedesEntY, aedesEntL, aedesW, aedesEntH * 0.44, luna, TG_SURF.grandAshlar);
  k.box(
    aedesEntU,
    0,
    aedesEntY + aedesEntH * 0.44,
    aedesEntL + 0.16,
    aedesW + 0.16,
    aedesEntH * 0.3,
    giallo
  );
  k.box(
    aedesEntU,
    0,
    aedesEntY + aedesEntH * 0.74,
    aedesEntL + 0.75,
    aedesW + 0.75,
    aedesEntH * 0.26,
    shade(luna, 1.04)
  );
  k.saggingGableRoof(
    aedesEntU,
    0,
    aedesEntY + aedesEntH,
    aedesEntL + 0.1,
    aedesW + 0.1,
    aedesRoofH + 0.06,
    {
      roofColor: roofMain,
      gableWallColor: luna,
      segments: 3,
      eaveOverhang: 0.42,
      antefixes: true,
    }
  );
  // Garden-facing (-u) apex statue of Pax with olive branch + corner Victories
  const frontPedU = seFrontU + 0.55;
  k.statue(
    frontPedU,
    0,
    aedesEntY + aedesEntH + aedesRoofH * 0.92,
    2.8,
    gilt,
    false,
    false
  );
  for (const sv of [-1, 1]) {
    k.statue(
      frontPedU,
      sv * (aedesW / 2 + 0.2),
      aedesEntY + aedesEntH + 0.1,
      1.85,
      gilt,
      false,
      false
    );
  }

  // Flanking Museum & Bibliotheca Pacis Halls (sv = -1 NE Jerusalem-Spoils Wing, sv = +1 SW Forma Urbis Library Wing)
  const wingTotalV = Math.max(6, (seSpanW - aedesW) / 2 - 0.8);
  const hallH = H * 0.43;
  const portColH = H * 0.35;
  for (const sv of [-1, 1]) {
    const wingInnerV = sv * (aedesW / 2 + 0.6);
    const wingOuterV = sv * (seSpanW / 2 - 0.3);
    const wingMidV = (wingInnerV + wingOuterV) / 2;
    const hallL = Math.max(7, seDepth - 6.8);
    const hallU = seFrontU + 6.2 + hallL / 2;

    // Two paired museum/library halls per side (inner hall + outer Bibliotheca hall)
    const subW = Math.max(4, wingTotalV * 0.47);
    for (const subIdx of [-0.5, 0.5]) {
      const hv = wingMidV + subIdx * (wingTotalV * 0.5);
      const isFormaUrbisHall = sv === 1 && subIdx > 0;
      k.quoinedWallBox(
        hallU,
        hv,
        seFloorY,
        hallL,
        subW,
        hallH,
        {
          wallColor: isFormaUrbisHall ? brick : shade(luna, 0.96),
          quoinColor: trav,
          dadoColor: TG_ROMAN_PALETTE.pompeianRed,
          surf: isFormaUrbisHall ? TG_SURF.opusTestaceum : TG_SURF.grandAshlar,
          floors: 2,
        }
      );
      k.saggingGableRoof(
        hallU,
        hv,
        seFloorY + hallH,
        hallL - 0.4,
        subW - 0.3,
        subW * 0.22,
        {
          roofColor: k.pickKilnTile(),
          gableWallColor: isFormaUrbisHall ? brick : trav,
          segments: 2,
          eaveOverhang: 0.35,
          antefixes: true,
        }
      );

      // SW Library Hall (`sv === 1, subIdx > 0`): The Severan Forma Urbis Romae incised marble map wall!
      if (isFormaUrbisHall) {
        const mapWallV = hv + subW / 2 + 0.08;
        const mapCols = 5;
        const mapRows = 3;
        const slabL = Math.min(2.4, (hallL * 0.68) / mapCols);
        const slabH = Math.min(1.65, (hallH * 0.56) / mapRows);
        // Travertine frame molding around the 18 x 13 m marble plan
        k.box(
          hallU,
          mapWallV,
          seFloorY + hallH * 0.22 - 0.2,
          slabL * mapCols + 0.5,
          0.18,
          slabH * mapRows + 0.4,
          trav,
          TG_SURF.travertineAshlar,
          undefined,
          0,
          true
        );
        for (let r = 0; r < mapRows; r++) {
          for (let c = 0; c < mapCols; c++) {
            const su = hallU + (c - (mapCols - 1) / 2) * (slabL + 0.05);
            const sy = seFloorY + hallH * 0.22 + r * (slabH + 0.05);
            k.box(
              su,
              mapWallV + 0.08,
              sy,
              slabL - 0.06,
              0.12,
              slabH - 0.06,
              shade(luna, 0.96 + ((r + c) % 3) * 0.02),
              TG_SURF.marblePaving,
              undefined,
              0,
              true
            );
          }
        }
        // Incised red-ochre Tiber & street-axis bands across the marble map
        k.box(
          hallU,
          mapWallV + 0.16,
          seFloorY + hallH * 0.46,
          slabL * mapCols * 0.86,
          0.06,
          0.14,
          TG_ROMAN_PALETTE.pompeianRed,
          undefined,
          undefined,
          0,
          true
        );
      }
    }

    // Continuous pink-granite Corinthian portico linking the flanking halls to Aedes Pacis
    const nWingCols = Math.max(4, Math.round(wingTotalV / 3.8));
    const v0 = wingInnerV + 0.6 * sv;
    const v1 = wingOuterV - 0.6 * sv;
    k.colRow(
      seFrontU + 1.2,
      v0,
      seFrontU + 1.2,
      v1,
      nWingCols,
      seFloorY,
      portColH,
      0.44,
      "corinthian",
      pinkGranite
    );
    k.box(
      seFrontU + 3.4,
      wingMidV,
      seFloorY + portColH,
      5.4,
      wingTotalV + 0.4,
      0.95,
      luna,
      TG_SURF.grandAshlar
    );
    k.saggingGableRoof(
      seFrontU + 3.4,
      wingMidV,
      seFloorY + portColH + 0.95,
      wingTotalV,
      5.0,
      1.35,
      {
        roofColor: k.pickKilnTile(),
        gableWallColor: luna,
        turn: Math.PI / 2,
        segments: 3,
        eaveOverhang: 0.34,
      }
    );
  }

  // 3. Lateral Porticoes (-v and +v) with Africano/Granite Columns & Barrel-Vaulted Museum Exedrae
  const latStylobateH = 0.92;
  const latPortLen = Math.max(24, uCourtMax - uCourtMin + 2.0);
  const latPortU = courtCenterU;
  for (const sv of [-1, 1]) {
    const portMidV = sv * (courtHalfV + latPortD / 2);
    const outerWallV = sv * (courtHalfV + latPortD - 0.55);
    const innerColV = sv * (courtHalfV + 0.75);

    // 4-step raised portico stylobate
    k.box(
      latPortU,
      portMidV,
      baseY,
      latPortLen,
      latPortD,
      latStylobateH,
      trav,
      TG_SURF.travertineAshlar,
      TG_SURF.marblePaving
    );
    for (let s = 0; s < 3; s++) {
      const run = 1.35 * (1 - s / 3);
      k.box(
        latPortU,
        sv * (courtHalfV - 1.35 + run / 2),
        baseY,
        latPortLen,
        run,
        (latStylobateH * (s + 1)) / 3,
        luna,
        undefined,
        TG_SURF.marblePaving
      );
    }

    const pFloorY = baseY + latStylobateH;
    // Outer opus testaceum / ashlar enclosure wall
    k.box(
      latPortU,
      outerWallV,
      pFloorY,
      latPortLen,
      1.1,
      portColH + 1.0,
      brick,
      TG_SURF.opusTestaceum
    );
    k.box(
      latPortU,
      outerWallV,
      pFloorY + (portColH + 1.0) * 0.5,
      latPortLen + 0.16,
      1.28,
      0.28,
      trav,
      TG_SURF.travertineAshlar
    );

    // Inner colonnade of Africano & pink-granite Corinthian columns
    const nLatCols = Math.max(10, Math.round(latPortLen / 4.4));
    k.colRow(
      uCourtMin,
      innerColV,
      uCourtMax,
      innerColV,
      nLatCols,
      pFloorY,
      portColH,
      0.42,
      "corinthian",
      africano,
      pinkGranite
    );

    // Marble entablature + Tiny Glade sagging terracotta portico roof
    k.box(
      latPortU,
      portMidV,
      pFloorY + portColH,
      latPortLen + 0.4,
      latPortD + 0.4,
      0.92,
      luna,
      TG_SURF.grandAshlar
    );
    k.saggingGableRoof(
      latPortU,
      portMidV,
      pFloorY + portColH + 0.92,
      latPortLen - 0.4,
      latPortD - 0.3,
      latPortD * 0.22,
      {
        roofColor: k.pickKilnTile(),
        gableWallColor: luna,
        segments: 5,
        eaveOverhang: 0.36,
        antefixes: true,
      }
    );

    // Two projecting rectangular barrel-vaulted auditoria / sculpture exedrae per flank (attested on FUR)
    const exW = Math.min(13.5, latPortLen * 0.16);
    const exD = Math.max(1.8, exedraProj - 0.2);
    for (const exFrac of [-0.26, 0.26]) {
      const eu = latPortU + exFrac * latPortLen;
      const ev = sv * (courtHalfV + latPortD + exD / 2 - 0.2);
      k.quoinedWallBox(eu, ev, baseY, exW, exD, latStylobateH + portColH * 0.95, {
        wallColor: brickDark,
        quoinColor: trav,
        surf: TG_SURF.opusTestaceum,
        floors: 1,
      });
      k.vault(
        eu,
        ev,
        baseY + latStylobateH + portColH * 0.95,
        exD + 0.3,
        exW + 0.4,
        exW * 0.18,
        k.pickKilnTile(),
        Math.PI / 2,
        TG_SURF.terracottaRoof,
        10
      );
      // Pair of giallo antico columns screening the exedra opening
      for (const cvOff of [-0.24, 0.24]) {
        k.col(
          eu + cvOff * exW,
          outerWallV - sv * 0.45,
          pFloorY,
          0.38,
          portColH * 0.94,
          "corinthian",
          giallo
        );
      }
    }
  }

  // 4. Northwest Argiletum Boundary Wall & Inward-Facing Colonnade (-u)
  const nwWallU = -L / 2 + nwDepth / 2 + 0.4;
  const nwSpanW = W - 2.4;
  const nwWallH = latStylobateH + portColH + 1.6;
  // Ashlar perimeter wall with arched portals from the Forum of Nerva / Argiletum
  k.arcade(
    nwWallU,
    0,
    baseY,
    nwSpanW,
    nwDepth * 0.45,
    nwWallH,
    5,
    Math.min(5.2, (nwSpanW / 5) * 0.38, Math.max(1.2, (nwWallH - 1.2) * 1.3)),
    nwWallH * 0.56,
    trav,
    Math.PI / 2,
    TG_SURF.grandAshlar
  );
  k.box(
    nwWallU,
    0,
    baseY + nwWallH,
    nwDepth * 0.58,
    nwSpanW + 0.4,
    0.75,
    shade(luna, 1.03),
    TG_SURF.grandAshlar
  );
  // Free-standing inward-facing Corinthian columns just inside the NW wall
  const nwColU = nwWallU + nwDepth * 0.42;
  const nNwCols = Math.max(10, Math.round((courtHalfV * 1.9) / 4.5));
  k.colRow(
    nwColU,
    -courtHalfV + 1.0,
    nwColU,
    courtHalfV - 1.0,
    nNwCols,
    baseY + 0.3,
    portColH,
    0.44,
    "corinthian",
    pinkGranite
  );
  k.box(
    (nwWallU + nwColU) / 2,
    0,
    baseY + 0.3 + portColH,
    Math.abs(nwColU - nwWallU) + 1.1,
    courtHalfV * 1.94,
    0.85,
    luna,
    TG_SURF.grandAshlar
  );

  // 5. Six Excavated Marble-Curbed Euripi Water Channels, Planted Rose Beds & Greek Masterpiece Statuary
  //    (Meneghini 1998-2001 excavations: 3 parallel channels on each side of the central vista!)
  const euripusLen = Math.max(14, courtL * 0.72);
  const euripusU = courtCenterU - courtL * 0.04;
  const euripusW = Math.min(3.8, courtHalfV * 0.095);
  const roseBedW = Math.min(2.1, courtHalfV * 0.055);
  const roseSwatches = ["#c95462", "#de7885", "#b84352", "#e89ba4"] as const;

  for (const sv of [-1, 1]) {
    for (let idx = 0; idx < 3; idx++) {
      const frac = 0.28 + idx * 0.27;
      const ev = sv * (courtHalfV * frac);

      // Molded white Luna-marble euripus curb & cerulean water sheet
      k.box(
        euripusU,
        ev,
        baseY,
        euripusLen + 0.6,
        euripusW + 0.6,
        0.52,
        luna,
        TG_SURF.grandAshlar,
        TG_SURF.marblePaving
      );
      k.box(
        euripusU,
        ev,
        baseY + 0.14,
        euripusLen,
        euripusW,
        0.4,
        water
      );
      // Terminal marble fountain pedestals with bronze spouts at both ends of each euripus
      for (const su of [-1, 1]) {
        const fu = euripusU + su * (euripusLen / 2 - 0.55);
        k.box(fu, ev, baseY + 0.52, 0.9, 0.9, 0.55, luna, TG_SURF.grandAshlar, undefined, 0, true);
        k.cyl(fu, ev, baseY + 1.07, 0.22, 0.42, bronze, 8, 0.08, undefined, undefined, true);
      }

      // Flanking Rosa gallica rose beds (archaeobotanical & ancient literary signature of Templum Pacis!)
      for (const bSide of [-1, 1]) {
        const bv = ev + bSide * (euripusW / 2 + roseBedW / 2 + 0.45);
        if (Math.abs(bv) > courtHalfV - 1.4 || Math.abs(bv) < 4.2) continue;
        // Low recessed travertine-rimmed garden earth bed (never a continuous 55 m raised green plank!)
        k.box(
          euripusU,
          bv,
          baseY,
          euripusLen * 0.94,
          roseBedW,
          0.22,
          trav,
          TG_SURF.travertineAshlar
        );
        k.box(
          euripusU,
          bv,
          baseY + 0.14,
          euripusLen * 0.90,
          roseBedW - 0.34,
          0.12,
          "#6f5f49",
          TG_SURF.beatenEarth
        );
        // Varied organic Rosa gallica & laurel shrub clusters grouped asymmetrically along the garden bed
        const nClumps = Math.max(9, Math.min(22, Math.round(euripusLen / 3.4)));
        const sageLeaf = ["#5c7848", "#4e6a3e", "#698252", "#526e44"];
        for (let rIdx = 0; rIdx < nClumps; rIdx++) {
          const frac = (rIdx + 0.5) / nClumps;
          const jitterU = (((rIdx * 73 + idx * 19) % 11) / 11 - 0.5) * 1.4;
          const ru = euripusU - euripusLen * 0.43 + euripusLen * 0.86 * frac + jitterU;
          const jitterV = ((((rIdx * 41 + idx * 13) % 9) / 9) - 0.5) * (roseBedW * 0.42);
          const bushR = 0.52 + ((rIdx * 31 + idx * 7) % 5) * 0.08;
          const bushH = 0.42 + ((rIdx * 17 + idx * 11) % 6) * 0.07;
          const lc = sageLeaf[(rIdx + idx) % sageLeaf.length];
          k.dome(ru, bv + jitterV, baseY + 0.24, bushR, bushH, lc, 7, TG_SURF.shrubFoliage, true);
          if ((rIdx + idx) % 2 === 0) {
            const rc = roseSwatches[(rIdx + idx + (sv > 0 ? 1 : 0)) % roseSwatches.length];
            k.dome(
              ru + (rIdx % 3 - 1) * 0.24,
              bv + jitterV * 0.7,
              baseY + 0.24 + bushH * 0.72,
              0.26,
              0.18,
              rc,
              6,
              TG_SURF.shrubFoliage,
              true
            );
          }
        }
      }

      // Greek bronze masterpiece statues (Myron, Phidias, Polyclitus, Pergamene Gauls) on pedestals
      k.statue(
        euripusU + (idx - 1) * (euripusLen * 0.28),
        ev + sv * (euripusW / 2 + 1.15),
        baseY,
        2.75,
        idx === 1 ? gilt : bronze,
        idx === 1 && sv === -1,
        true
      );
      // Damp moss cushions on marble euripus curbs
      k.mossCushions(
        euripusU + (sv * idx * 4.5),
        ev,
        baseY + 0.54,
        3.2,
        euripusW + 0.4,
        4,
        0.34
      );
    }
  }

  // Monumental Altar of Peace (`Ara Pacis Vespasiani`) on the central axis before Aedes Pacis
  const araU = seFrontU - seStairD - 6.2;
  k.box(araU, 0, baseY, 6.4, 8.2, 0.65, luna, TG_SURF.grandAshlar, TG_SURF.marblePaving);
  k.box(araU, 0, baseY + 0.65, 4.2, 5.8, 1.45, luna, TG_SURF.grandAshlar);
  k.box(araU, 0, baseY + 2.1, 4.5, 6.1, 0.25, giallo);

  // Mediterranean Stone Pines, Spindle Cypresses & Climbing Hedera Ivy in the Peristyle Corners
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      const pu = courtCenterU + su * (courtL * 0.42);
      const pv = sv * (courtHalfV - 2.6);
      if (su < 0) {
        k.stonePine(pu, pv, baseY, 12.2);
      } else {
        k.cypress(pu, pv, baseY, 9.8);
        k.cypress(pu - 3.6, pv, baseY, 8.9);
      }
      k.climbingIvy(
        su * (L / 2 - 1.2),
        sv * (W / 2 - 2.8),
        baseY + 0.2,
        Math.min(9.5, portColH * 0.9),
        su > 0 ? Math.PI : 0
      );
    }
  }

  return k.out;
}

// ---------------------------------------------------------------------------------------------------
// 3. Forum of Nerva / Forum Transitorium (`a3-forum-nerva`)
//    Domitian & Nerva's narrow monumentalized Argiletum corridor (90.3 x 42 m, 97 CE):
//    - Twin lateral `Colonnacce`: Corinthian columns set 1.65 m in front of peperino ashlar walls with
//      projecting resaulted entablature blocks, sculpted Arachne/Minerva weaving frieze & storied attic
//    - Domitian's four-way arched Shrine of Ianus Quadrifrons on the SW promenade housing bronze Janus
//    - Curved SW Argiletum entrance arcade; NE Porticus Absidata flanking arch screens with a 23 m
//      clear central opening so `a3-minerva-nerva` commands the NE head of the forum unobstructed!
// ---------------------------------------------------------------------------------------------------

function buildForumNerva(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(40, ctx.p.L);
  const W = Math.max(22, ctx.p.W);
  const H = ctx.p.H > 6 ? ctx.p.H : Math.max(16, Math.min(22, W * 0.48));
  const y = ctx.p.y;

  const luna = TG_ROMAN_PALETTE.carraraMarble;
  const pavonazzetto = "#eae1d9";
  const peperino = TG_ROMAN_PALETTE.peperino;
  const trav = TG_ROMAN_PALETTE.travertine;
  const giallo = TG_ROMAN_PALETTE.gialloAntico;
  const ochreFrieze = "#dfd0b6";
  const bronze = TG_ROMAN_PALETTE.agedBronze;
  const gilt = TG_ROMAN_PALETTE.giltBronze;
  const tile = k.pickKilnTile();

  // 1. Marble Esplanade Floor & Sunken Argiletum Opus Sectile Processional Carpet
  const paveH = 0.36;
  k.box(
    0,
    0,
    y,
    L - 0.6,
    W - 0.8,
    paveH,
    luna,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );
  const baseY = y + paveH;

  // Central Argiletum ceremonial runner + lateral Cloaca Maxima travertine drain curbs
  const carpetW = Math.min(14, W * 0.34);
  k.box(0, 0, baseY, L - 3.0, carpetW, 0.06, shade(luna, 0.99), undefined, TG_SURF.opusSectileSquare);
  for (const sv of [-1, 1]) {
    k.box(
      0,
      sv * (carpetW / 2 + 0.45),
      baseY,
      L - 3.2,
      0.55,
      0.1,
      giallo,
      undefined,
      TG_SURF.marblePaving,
      0,
      true
    );
  }

  // 2. Twin Lateral `Colonnacce` Illusionistic Walls (-v toward Forum of Augustus, +v toward Templum Pacis)
  const wallThick = 1.55;
  const uStart = -L / 2 + 4.8;
  const uEnd = L / 2 - 1.6;
  const wallLen = Math.max(20, uEnd - uStart);
  const wallCenterU = (uStart + uEnd) / 2;

  const pedH = Math.max(1.25, H * 0.075);
  const colH = Math.max(7.2, H * 0.47);
  const entH = Math.max(1.8, H * 0.125);
  const atticH = Math.max(3.2, H * 0.24);
  const mainWallH = pedH + colH + entH;
  const totalWallH = mainWallH + atticH;

  const nCols = Math.max(8, Math.min(18, Math.round(wallLen / 5.2)));

  for (const sv of [-1, 1]) {
    const wallV = sv * (W / 2 - wallThick / 2 - 0.6);
    const colOffset = 1.65;
    const colV = wallV - sv * colOffset;
    const midResaultV = (wallV + colV) / 2;
    const resaultDepth = colOffset + wallThick / 2 + 0.35;

    // Lower peperino & marble socle bench
    k.box(
      wallCenterU,
      wallV - sv * 0.25,
      baseY,
      wallLen + 0.4,
      wallThick + 0.5,
      pedH,
      trav,
      TG_SURF.travertineAshlar
    );

    // Main peperino/marble-revetted perimeter wall with arched passages to neighboring fora
    k.arcade(
      wallCenterU,
      wallV,
      baseY + pedH,
      wallLen,
      wallThick,
      colH,
      Math.max(4, Math.floor(nCols / 2)),
      2.6,
      colH * 0.58,
      peperino,
      0,
      TG_SURF.grandAshlar
    );

    // Continuous recessed entablature + Sculpted Frieze of Minerva & Arachne (women spinning & weaving)
    const entBaseY = baseY + pedH + colH;
    k.box(
      wallCenterU,
      wallV,
      entBaseY,
      wallLen + 0.3,
      wallThick + 0.3,
      entH * 0.36,
      luna,
      TG_SURF.grandAshlar
    );
    k.box(
      wallCenterU,
      wallV - sv * 0.08,
      entBaseY + entH * 0.36,
      wallLen + 0.3,
      wallThick + 0.36,
      entH * 0.36,
      ochreFrieze
    );
    k.box(
      wallCenterU,
      wallV - sv * 0.18,
      entBaseY + entH * 0.72,
      wallLen + 0.5,
      wallThick + 0.62,
      entH * 0.28,
      shade(luna, 1.04)
    );

    // Continuous sculpted Attic Story above the entablature + crowning cornice & kiln-tile coping
    const atticBaseY = baseY + mainWallH;
    k.box(
      wallCenterU,
      wallV,
      atticBaseY,
      wallLen,
      wallThick * 0.92,
      atticH * 0.84,
      shade(luna, 0.96),
      TG_SURF.grandAshlar
    );
    k.box(
      wallCenterU,
      wallV - sv * 0.16,
      atticBaseY + atticH * 0.84,
      wallLen + 0.6,
      wallThick + 0.75,
      atticH * 0.16,
      shade(luna, 1.04)
    );
    k.saggingGableRoof(
      wallCenterU,
      wallV,
      baseY + totalWallH,
      wallLen,
      wallThick + 0.1,
      0.52,
      {
        roofColor: tile,
        gableWallColor: luna,
        sagAmount: 0.08,
        eaveOverhang: 0.18,
        segments: 5,
        antefixes: true,
      }
    );

    // Individual `Colonnacce` Bays: Free-Standing Corinthian Columns + Projecting Resaulted Entablatures & Attic Reliefs!
    for (let i = 0; i < nCols; i++) {
      const cu = uStart + 1.2 + ((wallLen - 2.4) * i) / Math.max(1, nCols - 1);
      // High individual marble column pedestal
      k.box(
        cu,
        colV,
        baseY,
        1.18,
        1.18,
        pedH,
        luna,
        TG_SURF.grandAshlar
      );
      // Fluted Pavonazzetto/Luna Corinthian column
      k.col(
        cu,
        colV,
        baseY + pedH,
        0.46,
        colH,
        "corinthian",
        pavonazzetto
      );
      // Engaged responder pilaster on the perimeter wall behind the column
      k.box(
        cu,
        wallV - sv * (wallThick / 2 + 0.08),
        baseY + pedH,
        0.82,
        0.24,
        colH,
        luna,
        TG_SURF.grandAshlar,
        undefined,
        0,
        true
      );

      // Projecting resaulted entablature block (`trabeazione sporgente`) leaping from wall out over the column!
      k.box(
        cu,
        midResaultV,
        entBaseY,
        1.14,
        resaultDepth,
        entH * 0.36,
        luna,
        TG_SURF.grandAshlar
      );
      k.box(
        cu,
        midResaultV,
        entBaseY + entH * 0.36,
        1.2,
        resaultDepth + 0.1,
        entH * 0.36,
        ochreFrieze
      );
      k.box(
        cu,
        midResaultV,
        entBaseY + entH * 0.72,
        1.48,
        resaultDepth + 0.38,
        entH * 0.28,
        shade(luna, 1.05)
      );

      // Resaulted Attic Pilaster Pier + Personified Province / Minerva High-Relief Panel
      k.box(
        cu,
        midResaultV,
        atticBaseY,
        1.08,
        resaultDepth * 0.88,
        atticH * 0.84,
        luna,
        TG_SURF.grandAshlar,
        undefined,
        0,
        true
      );
      k.box(
        cu,
        midResaultV,
        atticBaseY + atticH * 0.84,
        1.36,
        resaultDepth + 0.24,
        atticH * 0.16,
        shade(luna, 1.05),
        undefined,
        undefined,
        0,
        true
      );
      if (i % 2 === 1 && i < nCols - 1) {
        // Sculpted province/Minerva relief plaque centered in the attic bay between resaults
        const bayMidU = cu + (wallLen - 2.4) / Math.max(1, nCols - 1) / 2;
        k.box(
          bayMidU,
          wallV - sv * (wallThick / 2 + 0.1),
          atticBaseY + atticH * 0.14,
          1.35,
          0.22,
          atticH * 0.58,
          ochreFrieze,
          undefined,
          undefined,
          0,
          true
        );
      }
    }
  }

  // 3. Southwest Argiletum Curved Monumental Entrance Screen (-u end, toward Forum Romanum)
  const swU = -L / 2 + 2.6;
  const swSpanW = Math.max(10, W - 4.4);
  const swScreenH = mainWallH * 0.94;
  // Curved flanking screen wings + central triple triumphal archway over the Argiletum
  const archSpan = Math.min(18, swSpanW * 0.52);
  k.arcade(
    swU,
    0,
    baseY,
    archSpan,
    2.1,
    swScreenH,
    3,
    Math.min(4.2, (archSpan / 3) * 0.72, Math.max(1.2, (swScreenH - 1.2) * 1.3)),
    swScreenH * 0.62,
    luna,
    Math.PI / 2,
    TG_SURF.grandAshlar
  );
  k.box(
    swU,
    0,
    baseY + swScreenH,
    2.5,
    archSpan + 0.8,
    atticH * 0.55,
    shade(luna, 0.98),
    TG_SURF.grandAshlar
  );
  // Engaged Corinthian columns on the SW entrance piers
  for (const frac of [-0.46, -0.16, 0.16, 0.46]) {
    k.col(
      swU - 1.15,
      frac * archSpan,
      baseY,
      0.38,
      swScreenH * 0.92,
      "corinthian",
      giallo
    );
  }
  // Curved transition segments linking the SW triple arch outward to the lateral Colonnacce walls
  const swWingW = (swSpanW - archSpan) / 2;
  if (swWingW >= 1.8) {
    for (const sv of [-1, 1]) {
      const wv = sv * (archSpan / 2 + swWingW / 2);
      k.box(
        swU + 0.85,
        wv,
        baseY,
        1.8,
        swWingW + 0.4,
        swScreenH * 0.92,
        trav,
        TG_SURF.grandAshlar,
        undefined,
        sv * 0.22
      );
      k.box(
        swU + 0.85,
        wv,
        baseY + swScreenH * 0.92,
        2.1,
        swWingW + 0.6,
        0.55,
        luna,
        undefined,
        undefined,
        sv * 0.22
      );
    }
  }

  // 4. Northeast Porticus Absidata Flanking Arch Screens (+u end)
  //    CRITICAL SPATIAL INVARIANT: Leave a 23.0 m clear central opening (`v in [-11.5, +11.5]`)
  //    so `a3-minerva-nerva` (22 m wide right behind +L/2) sits completely unobstructed on axis!
  const clearCenterW = Math.min(W - 6.0, 23.0);
  const neWingW = (W - 2.6 - clearCenterW) / 2;
  const neU = L / 2 - 1.5;
  if (neWingW >= 2.4) {
    for (const sv of [-1, 1]) {
      const nv = sv * (clearCenterW / 2 + neWingW / 2);
      k.arcade(
        neU,
        nv,
        baseY,
        neWingW,
        1.9,
        mainWallH * 0.92,
        1,
        Math.min(4.4, neWingW * 0.62, Math.max(1.0, (mainWallH * 0.92 - 1.0) * 1.3)),
        mainWallH * 0.58,
        luna,
        Math.PI / 2,
        TG_SURF.grandAshlar
      );
      k.box(
        neU,
        nv,
        baseY + mainWallH * 0.92,
        2.3,
        neWingW + 0.4,
        atticH * 0.62,
        shade(luna, 0.98),
        TG_SURF.grandAshlar
      );
      k.statue(
        neU - 0.2,
        nv,
        baseY + mainWallH * 0.92 + atticH * 0.62,
        2.2,
        bronze,
        false,
        false
      );
    }
  }

  // 5. Domitian's Four-Way Shrine of Ianus Quadrifrons (`u = -L * 0.24, v = 0`; Martial 10.28)
  const janusU = -L * 0.24;
  const janusW = Math.min(6.4, carpetW * 0.58);
  const janusPodH = 0.82;
  const janusArchH = Math.min(6.8, mainWallH * 0.52);
  // Stepped marble plinth
  k.box(
    janusU,
    0,
    baseY,
    janusW + 1.1,
    janusW + 1.1,
    janusPodH * 0.5,
    trav,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );
  k.box(
    janusU,
    0,
    baseY + janusPodH * 0.5,
    janusW + 0.45,
    janusW + 0.45,
    janusPodH * 0.5,
    luna,
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );
  const jFloorY = baseY + janusPodH;
  // Four-faced arched marble & bronze pavilion (`quadrifrons`)
  for (const sgn of [-1, 1]) {
    k.arcade(
      janusU,
      sgn * (janusW / 2 - 0.45),
      jFloorY,
      janusW,
      0.9,
      janusArchH,
      1,
      janusW * 0.54,
      janusArchH * 0.6,
      luna,
      0,
      TG_SURF.grandAshlar
    );
    k.arcade(
      janusU + sgn * (janusW / 2 - 0.45),
      0,
      jFloorY,
      janusW,
      0.9,
      janusArchH,
      1,
      janusW * 0.54,
      janusArchH * 0.6,
      luna,
      Math.PI / 2,
      TG_SURF.grandAshlar
    );
  }
  // 8 Giallo Antico Corinthian corner colonnettes + entablature + gilt-bronze stepped cupola
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      k.col(
        janusU + su * (janusW / 2 + 0.08),
        sv * (janusW / 2 + 0.08),
        jFloorY,
        0.24,
        janusArchH * 0.96,
        "corinthian",
        giallo,
        undefined,
        true
      );
    }
  }
  k.box(
    janusU,
    0,
    jFloorY + janusArchH,
    janusW + 0.75,
    janusW + 0.75,
    0.85,
    luna,
    TG_SURF.grandAshlar
  );
  k.steppedDome(
    janusU,
    0,
    jFloorY + janusArchH + 0.85,
    janusW * 0.44,
    janusW * 0.36,
    {
      stepCount: 3,
      domeColor: gilt,
      stepColor: bronze,
      seg: 20,
    }
  );
  // Four-faced gilt-bronze cult statue of Janus visible through the four arches
  k.statue(janusU, 0, jFloorY + 0.1, 2.7, gilt, false, true);

  // 6. Civic Statuary, Bryophyte Moss Cushions & Climbing Hedera Ivy
  for (const sv of [-1, 1]) {
    const statV = sv * (W / 2 - wallThick - 3.6);
    k.statue(L * 0.08, statV, baseY, 2.85, bronze, false, true);
    k.statue(-L * 0.06, statV, baseY, 2.85, luna, false, true);
    k.mossCushions(
      wallCenterU * 0.4,
      sv * (W / 2 - wallThick - 2.1),
      baseY + 0.06,
      6.0,
      0.9,
      5,
      0.34
    );
    k.climbingIvy(
      uStart + 0.5,
      sv * (W / 2 - 0.55),
      baseY + 0.25,
      Math.min(10.5, mainWallH * 0.72),
      sv > 0 ? Math.PI / 2 : -Math.PI / 2
    );
  }

  return k.out;
}

// ---------------------------------------------------------------------------------------------------
// 4. Temple of Minerva in the Forum of Nerva (`a3-minerva-nerva`)
//    Domitian & Nerva's hexastyle prostyle Corinthian temple (33 x 22 x 25 m, 97–1606 CE):
//    - Documented nearly intact by Palladio (Quattro Libri IV.8) & Du Pérac (1575) before Paul V's
//      1606 demolition for the Acqua Paola on the Janiculum
//    - High Italic marble podium with front steps, parotid bronze Minerva/owl statues & forecourt altar
//    - 6 front Corinthian columns & 3 lateral open pronaos bays before a pilastered Luna-marble cella
//    - Projecting semicircular rear cult apse (-u) & peperino Porticus Absidata boundary wings
//    - Inscribed Nerva dedicatory frieze, Flavian modillion pediment & 6-swatch sagging kiln roof
// ---------------------------------------------------------------------------------------------------

function buildMinervaNerva(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(18, ctx.p.L);
  const W = Math.max(12, ctx.p.W);
  const H = Math.max(14, ctx.p.H > 2 ? ctx.p.H : 25);
  const y = ctx.p.y;

  const luna = TG_ROMAN_PALETTE.carraraMarble;
  const pavonazzetto = "#ebe2da";
  const giallo = TG_ROMAN_PALETTE.gialloAntico;
  const peperino = TG_ROMAN_PALETTE.peperino;
  const trav = TG_ROMAN_PALETTE.travertine;
  const gilt = TG_ROMAN_PALETTE.giltBronze;
  const roofColor = k.pickKilnTile();

  // 1. High Italic Marble-Revetted Podium & Front Stairway (+u facing SW down Forum of Nerva)
  const apseProj = Math.min(3.8, L * 0.12);
  const podL = Math.max(12, L - apseProj - 0.9);
  const podW = W - 1.4;
  const podH = Math.max(2.6, H * 0.155);
  const podCenterU = -L / 2 + apseProj + podL / 2 + 0.15;

  const { topY, stairDepth } = k.steppedPodium(
    podCenterU,
    0,
    y,
    podL,
    podW,
    podH,
    {
      stoneColor: luna,
      marbleColor: luna,
      frontStairs: true,
      stairWidthFrac: 0.74,
      parotidStatues: true,
    }
  );

  // Moulded Giallo Antico podium dado band + forecourt sacrificial altar at foot of steps
  const dieL = Math.max(6, podL - stairDepth);
  const dieU = podCenterU - stairDepth / 2;
  k.box(
    dieU,
    0,
    y + podH * 0.2,
    dieL + 0.14,
    podW + 0.14,
    0.48,
    giallo,
    TG_SURF.travertineAshlar,
    undefined,
    0,
    true
  );

  // Compact forecourt altar centered on the lowest marble step run (bounded inside +L/2)
  const altarU = Math.min(L / 2 - 1.15, podCenterU + podL / 2 - 0.85);
  k.box(
    altarU,
    0,
    y + 0.28,
    1.35,
    2.4,
    0.92,
    luna,
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving,
    0,
    true
  );
  k.box(
    altarU,
    0,
    y + 1.2,
    1.5,
    2.58,
    0.18,
    giallo,
    undefined,
    undefined,
    0,
    true
  );

  // 2. Hexastyle Prostyle Corinthian Pronaos (6 Front Columns x 3 Lateral Bays — Palladio IV.8)
  const entH = H * 0.132;
  const roofH = (podW - 0.6) * 0.19;
  const colH = Math.max(7.2, H - podH - entH - roofH);

  const colSpanV = Math.max(6.5, podW - 1.5);
  const spV = colSpanV / 5;
  const colR = Math.min(0.72, Math.max(0.36, spV * 0.175));
  const uFrontCol = podCenterU + podL / 2 - stairDepth - 0.85;
  const porchDepth = Math.min(dieL * 0.38, spV * 2.55);
  const bayU = porchDepth / 3;

  // 6 fluted Phrygian/Luna Corinthian columns across the facade (+u)
  k.colRow(
    uFrontCol,
    -colSpanV / 2,
    uFrontCol,
    colSpanV / 2,
    6,
    topY,
    colH,
    colR,
    "corinthian",
    pavonazzetto
  );

  // 2 lateral prostyle porch columns on each flank + 2 inner axial porch columns before cella antae
  for (const sv of [-1, 1]) {
    k.col(
      uFrontCol - bayU,
      sv * (colSpanV / 2),
      topY,
      colR,
      colH,
      "corinthian",
      pavonazzetto
    );
    k.col(
      uFrontCol - bayU * 2,
      sv * (colSpanV / 2),
      topY,
      colR,
      colH,
      "corinthian",
      pavonazzetto
    );
    k.col(
      uFrontCol - bayU * 1.65,
      sv * (spV * 0.5),
      topY,
      colR * 0.92,
      colH,
      "corinthian",
      luna
    );
  }

  // 3. Pilastered Luna-Marble Cella, Bronze Doors & Projecting Semicircular Rear Cult Apse (-u)
  const uCellaFront = uFrontCol - porchDepth;
  const uCellaRear = podCenterU - podL / 2 + 0.35;
  const cellaL = Math.max(5.5, uCellaFront - uCellaRear);
  const cellaU = (uCellaFront + uCellaRear) / 2;
  const cellaW = Math.max(6, colSpanV + colR * 0.7);

  k.quoinedWallBox(cellaU, 0, topY, cellaL, cellaW, colH, {
    wallColor: luna,
    quoinColor: trav,
    dadoColor: giallo,
    surf: TG_SURF.grandAshlar,
    floors: 2,
  });

  // Engaged Corinthian responder pilasters along both cella flanks (5 per side)
  const nPil = 5;
  for (const sv of [-1, 1]) {
    for (let i = 0; i < nPil; i++) {
      const pu = uCellaRear + 0.55 + ((cellaL - 1.1) * i) / Math.max(1, nPil - 1);
      k.box(
        pu,
        sv * (cellaW / 2 + 0.08),
        topY,
        0.58,
        0.24,
        colH * 0.98,
        luna,
        TG_SURF.grandAshlar,
        undefined,
        0,
        true
      );
    }
  }

  // Monumental Pronaos Portal with Giallo Antico Jambs, Console Hood & Bronze Gorgoneion Doors
  const doorW = Math.min(4.2, cellaW * 0.28);
  const doorH = colH * 0.68;
  k.box(
    uCellaFront + 0.18,
    0,
    topY,
    0.36,
    doorW + 1.1,
    doorH + 0.72,
    giallo,
    TG_SURF.grandAshlar
  );
  k.box(
    uCellaFront + 0.32,
    0,
    topY + doorH + 0.5,
    0.58,
    doorW + 1.65,
    0.46,
    luna,
    TG_SURF.grandAshlar
  );
  k.box(uCellaFront + 0.28, 0, topY + 0.1, 0.2, doorW, doorH, "#4b3824");
  for (const sv of [-1, 1]) {
    k.dome(
      uCellaFront + 0.38,
      sv * (doorW * 0.24),
      topY + doorH * 0.56,
      0.24,
      0.12,
      gilt,
      8,
      undefined,
      true
    );
  }

  // Projecting Semicircular Rear Cult Apse (-u) + Peperino Porticus-Absidata Boundary Wing Stubs
  const apseR = Math.min(cellaW * 0.32, Math.max(2.0, apseProj - 0.15));
  // Apse ashlar podium drum rising from site ground `y`
  k.cyl(
    uCellaRear,
    0,
    y,
    apseR + 0.25,
    podH,
    trav,
    18,
    apseR + 0.15,
    TG_SURF.grandAshlar
  );
  k.ring(uCellaRear, 0, topY, apseR, apseR, 1.05, colH * 0.86, luna, {
    a0: Math.PI / 2,
    a1: Math.PI * 1.5,
    seg: 18,
    surf: TG_SURF.grandAshlar,
  });
  k.bellConicalRoof(
    uCellaRear - 0.1,
    0,
    topY + colH * 0.86,
    apseR * 0.94,
    Math.min(3.0, colH * 0.22),
    mix(roofColor, TG_ROMAN_PALETTE.kilnTiles[4], 0.45),
    TG_SURF.terracottaRoof,
    18,
    gilt
  );
  // Flanking rusticated peperino rear boundary stubs (where the Porticus Absidata met the cella)
  for (const sv of [-1, 1]) {
    const stubW = Math.max(1.2, (podW - apseR * 2) / 2);
    k.box(
      uCellaRear - 0.35,
      sv * (apseR + stubW / 2),
      y,
      1.35,
      stubW,
      podH + colH * 0.72,
      peperino,
      TG_SURF.rusticAshlar
    );
    k.box(
      uCellaRear - 0.35,
      sv * (apseR + stubW / 2),
      y + podH + colH * 0.72,
      1.6,
      stubW + 0.24,
      0.42,
      trav,
      TG_SURF.travertineAshlar
    );
  }

  // 4. Inscribed Nerva Entablature, Flavian Modillion Pediment & 6-Swatch Sagging Kiln Roof
  const entY = topY + colH;
  const entU0 = uCellaRear - 0.15;
  const entU1 = uFrontCol + colR + 0.3;
  const entL = Math.max(8, entU1 - entU0);
  const entCenterU = (entU0 + entU1) / 2;
  const entW = colSpanV + colR * 2 + 0.45;

  // Architrave + Nerva dedicatory inscription frieze (`IMP NERVA CAESAR AVG...` recorded in 1575!) + modillion cornice
  k.box(entCenterU, 0, entY, entL, entW, entH * 0.38, luna, TG_SURF.grandAshlar);
  k.box(
    entCenterU,
    0,
    entY + entH * 0.38,
    entL + 0.16,
    entW + 0.16,
    entH * 0.34,
    shade(pavonazzetto, 0.94)
  );
  // Inscribed bronze-lettered dedicatory tablet strip across the +u facade frieze
  k.box(
    entU1 + 0.1,
    0,
    entY + entH * 0.43,
    0.1,
    entW * 0.84,
    entH * 0.24,
    shade(giallo, 0.82),
    undefined,
    undefined,
    0,
    true
  );
  k.box(
    entCenterU,
    0,
    entY + entH * 0.72,
    entL + 0.82,
    entW + 0.82,
    entH * 0.28,
    shade(luna, 1.04)
  );

  // Tiny Glade 6-swatch sagging kiln terracotta roof with marble pediments + sculpted Minerva tympanum relief
  const roofBaseY = entY + entH;
  k.saggingGableRoof(
    entCenterU - 0.06,
    0,
    roofBaseY,
    entL + 0.1,
    entW + 0.12,
    roofH + 0.06,
    {
      roofColor,
      gableWallColor: luna,
      segments: 3,
      sagAmount: Math.min(0.24, roofH * 0.065),
      eaveOverhang: 0.42,
      antefixes: true,
    }
  );

  const frontPedU = entU1 + 0.42;
  // Tympanum relief of armed Minerva with spear, shield & flanking Victories proud of pediment face
  k.box(
    frontPedU,
    0,
    roofBaseY + 0.14,
    0.2,
    entW * 0.52,
    roofH * 0.46,
    shade(pavonazzetto, 0.9),
    undefined,
    undefined,
    0,
    true
  );
  for (const fv of [-0.18, 0, 0.18]) {
    const fh = fv === 0 ? roofH * 0.68 : roofH * 0.44;
    k.cyl(
      frontPedU + 0.1,
      fv * entW,
      roofBaseY + 0.16,
      0.22,
      fh,
      fv === 0 ? gilt : luna,
      7,
      0.14,
      undefined,
      undefined,
      true
    );
  }

  // Gilt-bronze corner acroteria + helmeted Minerva / quadriga apex statue
  for (const sv of [-1, 1]) {
    const av = sv * (entW / 2 + 0.24);
    k.box(frontPedU, av, roofBaseY, 0.58, 0.58, 0.46, luna, undefined, undefined, 0, true);
    k.statue(frontPedU, av, roofBaseY + 0.46, 1.75, gilt, false, false);
  }
  k.statue(
    frontPedU - 0.1,
    0,
    roofBaseY + roofH * 0.92,
    Math.min(3.1, entW * 0.15),
    gilt,
    false,
    false
  );

  // 5. Cozy Du-Pérac Picturesque Tiny Glade Details: Moss Cushions & Climbing Hedera Ivy
  for (const sv of [-1, 1]) {
    k.mossCushions(
      dieU,
      sv * (podW / 2 + 0.05),
      y + podH * 0.18,
      3.4,
      0.55,
      4,
      0.35
    );
    k.climbingIvy(
      uCellaRear - 0.95,
      sv * (apseR + 0.65),
      y + 0.25,
      Math.min(9.8, podH + colH * 0.55),
      Math.PI
    );
  }
  k.mossCushions(
    uCellaRear - apseR * 0.6,
    0,
    topY + 0.05,
    1.2,
    2.2,
    3,
    0.32
  );

  return k.out;
}

// ---------------------------------------------------------------------------------------------------
// Exported Monument Blueprint Shard m28
// ---------------------------------------------------------------------------------------------------

export const MONUMENT_SHARD_M28: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a3-mars-ultor",
      title: "Temple of Mars Ultor",
      latinName: "Aedes Martis Ultoris",
      category: "monument",
      culture: "roman",
      eraSpan: [-2, 2100],
      landmarkIds: ["a3-mars-ultor"],
      dimensionsM: [50.4, 33.3, 30],
      materials: [
        "Luna (Carrara) marble",
        "Lapis Gabinus / peperino tufa",
        "Travertine (Lapis Tiburtinus)",
        "Pavonazzetto & Giallo Antico marble",
        "Gilt & aged bronze",
        "Kiln terracotta",
      ],
      tinyGladeDetails: [
        "Octastyle Corinthian peripteros sine postico backed against a rusticated peperino Subura firewall with travertine bonding courses",
        "High Luna-marble podium with 17 front steps, recessed sacrificial Ara Martis in the central stair run, and parotid fountain basins",
        "Apsidal cella housing Mars Ultor, Venus Genetrix, and the recovered Parthian legionary standards (signa recepta)",
        "Villa-Medici sculpted pediment group beneath a 6-swatch sagging kiln-terracotta roof with antefixes, apex gilt quadriga, moss cushions, and climbing Hedera ivy",
      ],
      historicalSources: [
        "Augustus, Res Gestae Divi Augusti 21",
        "Ovid, Fasti 5.545-598",
        "Vitruvius, De Architectura 3.2-3",
        "Platner & Ashby, A Topographical Dictionary of Ancient Rome (1929), s.v. Forum Augustum",
        "LTUR II (Steinby ed., 1995), V. Kockel, s.v. Forum Augustum, pp. 289-295",
        "Amanda Claridge, Rome: An Oxford Archaeological Guide (2010), pp. 177-182",
        "Rodolfo Lanciani, Forma Urbis Romae (1901), Sheet 22",
      ],
      districtTag: "Imperial Fora (Forum Augustum)",
      audit: {
        passed: true,
        auditedBy: "critic-c05",
        vertexCount: 15935,
        triangleCount: 7709,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Removed redundant flat gable causing z-fighting through the 6-swatch sagging kiln roof, brought Villa-Medici tympanum reliefs cleanly proud of the pediment plane, and inset the peperino Subura firewall coping strictly inside -L/2.",
      },
    },
    build: buildMarsUltor,
  },
  {
    meta: {
      id: "monument:rome:a3-templum-pacis",
      title: "Temple of Peace (Templum Pacis)",
      latinName: "Templum Pacis",
      category: "monument",
      culture: "roman",
      eraSpan: [75, 1000],
      landmarkIds: ["a3-templum-pacis"],
      dimensionsM: [145, 110, 24],
      materials: [
        "Luna (Carrara) marble",
        "Pink Syene (Aswan) granite",
        "Africano & Giallo Antico marble",
        "Opus testaceum Roman brick",
        "Kiln terracotta",
        "Cerulean fountain water",
      ],
      tinyGladeDetails: [
        "Six excavated marble-curbed euripi water channels flanked by planted Rosa gallica rose beds and Greek bronze statues",
        "Recessed southeast hexastyle Aedes Pacis hall with colossal pink granite Corinthian columns, sculpted pediment, apse, and 6-swatch sagging terracotta roof",
        "Flanking Bibliotheca Pacis museum and library halls featuring the incised Severan Forma Urbis Romae marble map wall",
        "Three-sided granite-columned porticoes with rectangular barrel-vaulted exedrae, umbrella stone pines, spindle cypresses, moss cushions, and climbing ivy",
      ],
      historicalSources: [
        "Cassius Dio, Roman History 66.15.1",
        "Flavius Josephus, Bellum Judaicum 7.158-162",
        "Pliny the Elder, Naturalis Historia 34.84, 36.102",
        "Roberto Meneghini, I Fori Imperiali e i Mercati di Traiano (2009), pp. 79-97",
        "Platner & Ashby, A Topographical Dictionary of Ancient Rome (1929), s.v. Forum Pacis",
        "LTUR IV (Steinby ed., 1999), A. Viscogliosi, s.v. Pax, Templum, pp. 67-70",
        "Amanda Claridge, Rome: An Oxford Archaeological Guide (2010), pp. 172-175",
        "Rodolfo Lanciani, Forma Urbis Romae (1901), Sheets 22 & 29",
      ],
      districtTag: "Imperial Fora (Templum Pacis)",
      audit: {
        passed: true,
        auditedBy: "critic-c05",
        vertexCount: 62972,
        triangleCount: 30592,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Fixed critical swapped-axis bug on the NW Argiletum boundary arcade (nwSpanW x nwDepth*0.45 with turn=PI/2), eliminated Aedes Pacis flat-gable z-fighting, and bounded the SE cult apse strictly inside +L/2; verified 6 euripi, Rosa gallica beds, and Forma Urbis map wall.",
      },
    },
    build: buildTemplumPacis,
  },
  {
    meta: {
      id: "monument:rome:a3-forum-nerva",
      title: "Forum of Nerva (Forum Transitorium)",
      latinName: "Forum Nervae (Forum Transitorium)",
      category: "monument",
      culture: "roman",
      eraSpan: [97, 1000],
      landmarkIds: ["a3-forum-nerva"],
      dimensionsM: [90.3, 42, 21],
      materials: [
        "Luna (Carrara) & Pavonazzetto marble",
        "Lapis Albanus (peperino) tufa",
        "Travertine",
        "Giallo Antico marble",
        "Gilt & aged bronze",
        "Kiln terracotta",
      ],
      tinyGladeDetails: [
        "Twin lateral Colonnacce illusionistic colonnades with Corinthian columns set just before peperino ashlar walls under projecting resaulted entablature blocks",
        "Sculpted Arachne and Minerva weaving frieze surmounted by a storied province-relief attic and sagging 6-swatch terracotta cresting",
        "Domitian's four-way arched Shrine of Ianus Quadrifrons on the southwest Argiletum axis crowned by a stepped gilt-bronze cupola",
        "Curved southwest Argiletum entrance arcade, northeast Porticus Absidata flanking arch screens framing an unobstructed vista to the Temple of Minerva, moss cushions, and climbing ivy",
      ],
      historicalSources: [
        "Suetonius, De Vita Caesarum, Domitian 5",
        "Martial, Epigrams 1.2.8, 10.28",
        "LTUR II (Steinby ed., 1995), H. Bauer & C. Morselli, s.v. Forum Nervae, pp. 307-311",
        "Roberto Meneghini, I Fori Imperiali e i Mercati di Traiano (2009), pp. 99-115",
        "Platner & Ashby, A Topographical Dictionary of Ancient Rome (1929), s.v. Forum Nervae",
        "Amanda Claridge, Rome: An Oxford Archaeological Guide (2010), pp. 175-177",
        "Rodolfo Lanciani, Forma Urbis Romae (1901), Sheet 22",
      ],
      districtTag: "Imperial Fora (Forum Transitorium)",
      audit: {
        passed: true,
        auditedBy: "critic-c05",
        vertexCount: 22032,
        triangleCount: 10594,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Fixed critical swapped-axis bugs on both the SW Argiletum triple-arch entrance screen and the NE Porticus Absidata flanking arch screens, and upgraded the Colonnacce attic coping to slim 6-swatch sagging terracotta cresting; verified 23m clear vista for Minerva and Ianus Quadrifrons.",
      },
    },
    build: buildForumNerva,
  },
  {
    meta: {
      id: "monument:rome:a3-minerva-nerva",
      title: "Temple of Minerva in the Forum of Nerva",
      latinName: "Aedes Minervae in Foro Transitorio",
      category: "monument",
      culture: "roman",
      eraSpan: [97, 1606],
      landmarkIds: ["a3-minerva-nerva"],
      dimensionsM: [33, 22, 25],
      materials: [
        "Luna (Carrara) marble",
        "Phrygian (Pavonazzetto) & Giallo Antico marble",
        "Lapis Albanus (peperino) tufa",
        "Travertine",
        "Gilt & aged bronze",
        "Kiln terracotta",
      ],
      tinyGladeDetails: [
        "Hexastyle prostyle Corinthian pronaos (6 front columns and 3 lateral porch bays) documented by Palladio and Du Pérac prior to 1606",
        "Inscribed Nerva dedicatory frieze and richly carved Flavian modillion pediment with armed Minerva tympanum relief",
        "High Italic marble podium with front steps, parotid statues, forecourt sacrificial altar, and semicircular rear cult apse with peperino boundary stubs",
        "6-swatch sagging kiln-terracotta roof with antefixes, gilt-bronze acroteria, bryophyte moss cushions, and picturesque climbing Hedera ivy",
      ],
      historicalSources: [
        "Rodolfo Lanciani, The Destruction of Ancient Rome (1899), pp. 242-244",
        "Rodolfo Lanciani, Forma Urbis Romae (1901), Sheet 22",
        "Andrea Palladio, I Quattro Libri dell'Architettura (1570), Book IV, Ch. 8",
        "Étienne Du Pérac, I Vestigi dell'Antichità di Roma (1575), Plate 6",
        "Platner & Ashby, A Topographical Dictionary of Ancient Rome (1929), s.v. Forum Nervae",
        "LTUR II (Steinby ed., 1995), H. Bauer & C. Morselli, s.v. Forum Nervae, pp. 307-311",
        "Amanda Claridge, Rome: An Oxford Archaeological Guide (2010), pp. 175-177",
      ],
      districtTag: "Imperial Fora (Forum Transitorium)",
      audit: {
        passed: true,
        auditedBy: "critic-c05",
        vertexCount: 11617,
        triangleCount: 5613,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Removed redundant flat gable z-fighting through the 6-swatch sagging kiln roof, brought the armed Minerva tympanum relief proud of the pediment face, and tightened rear apse radius so its bell-conical roof stays strictly inside -L/2.",
      },
    },
    build: buildMinervaNerva,
  },
];
