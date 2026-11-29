// Rome Hero Monument Shard m04 — Western Forum Romanum / Clivus Capitolinus Sanctuary Group
// Bespoke Tiny Glade 3D architectural blueprints for:
//   1. `a-temple-concord-republic` — Temple of Concord (Republican / Opimian Aedes Concordiae, 367–7 BCE)
//   2. `a-temple-concord`          — Temple of Concordia Augusta (Tiberian Transverse-Cella Museum Temple, 10–1450 CE)
//   3. `a-temple-vespasian`        — Temple of Vespasian and Titus (Flavian Hexastyle Prostyle Temple, 87–2100 CE)
//   4. `a-dei-consentes`           — Porticus Deorum Consentium (Obtuse-Angled Colonnade of the Twelve Gods, 85–2100 CE)

import {
  TG_ROMAN_PALETTE,
  TG_SURF,
  TgCityKit,
} from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { mix, shade, type Solid } from "@/worlds/cities/engine/solids";

/**
 * 1. Temple of Concord (Republican) — *Aedes Concordiae* (vowed 367 BCE by M. Furius Camillus;
 * rebuilt 121 BCE by consul L. Opimius; Senate hall of Cicero's Fourth Catilinarian, Dec 5, 63 BCE).
 *
 * Archaeological reconstruction (Gasparri 1979; Ferroni in LTUR I, 316–320; Vitruvius De Arch. 3.3.5, 4.7):
 * - High Grotta Oscura & Monteverde tufa *opus quadratum* podium with rusticated flank pilasters,
 *   axial frontal steps flanked by peperino-capped *parotid* cheek-walls, and a senatorial speaker's
 *   *tribunal* landing carrying the archaic peperino *Ara Concordiae* + Cn. Flavius's bronze votive stele.
 * - Italic *peripteros sine postico* Tuscan plan: rear tufa dorsal retaining wall against the Capitoline
 *   slope (`-u`), wide-spaced Tuscan hexastyle pronaos (`+u`) and lateral colonnades painted with Republican
 *   Pompeian-red lower shaft drums, stuccoed *opus tectorium* cella with First-Style painted dado & peperino quoins.
 * - Heavy aged-oak timber architraves clad in polychrome Etrusco-Italic terracotta revetment plaques,
 *   projecting timber mutules, and a sagging 6-swatch kiln terracotta gable roof with palmette antefixes.
 */
function buildTempleConcordRepublic(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { y } = ctx.p;
  const L = Math.max(16, ctx.p.L);
  const W = Math.max(10, ctx.p.W);
  const H = Math.max(8, ctx.p.H);

  const tufa = mix(ctx.stone, TG_ROMAN_PALETTE.anisTufa, 0.65);
  const peperino = TG_ROMAN_PALETTE.peperino;
  const stucco = TG_ROMAN_PALETTE.limewashCream;
  const roofBase = ctx.roof || k.pickKilnTile();

  // Keep footprint inset so wide Tuscan eaves stay strictly inside [-L/2, +L/2] x [-W/2, +W/2]
  const effL = L * 0.93;
  const effW = W * 0.89;

  // Vertical massing budget summing cleanly to H
  const podH = Math.max(2.4, H * 0.23);
  const entH = Math.max(1.35, H * 0.135);
  const roofH = Math.max(1.9, Math.min(H * 0.235, effW * 0.2));
  const colH = Math.max(3.0, H - podH - entH - roofH);

  // 1. High Republican Grotta Oscura & Monteverde tufa podium with front parotid stairs (+u)
  const { topY, stairDepth } = k.steppedPodium(0, 0, y, effL, effW, podH, {
    stoneColor: tufa,
    marbleColor: peperino,
    frontStairs: true,
    stairWidthFrac: 0.66,
    parotidStatues: true,
  });

  const bodyL = Math.max(6, effL - stairDepth);
  const bodyCenterU = -stairDepth / 2;
  const rearU = -effL / 2;
  const frontPodiumU = effL / 2 - stairDepth;

  // Rusticated Monteverde tufa ashlar buttress-pilasters along podium flanks
  const nPodBays = Math.max(4, Math.round(bodyL / 4.4));
  for (let i = 0; i < nPodBays; i++) {
    const bu =
      rearU + 1.2 + ((bodyL - 2.4) * i) / Math.max(1, nPodBays - 1);
    for (const sv of [-1, 1]) {
      k.box(
        bu,
        sv * (effW / 2 + 0.06),
        y + podH * 0.18,
        0.62,
        0.24,
        podH * 0.67,
        shade(peperino, 0.96),
        TG_SURF.rusticAshlar,
        undefined,
        0,
        true
      );
    }
  }

  // Senatorial speaker's rostra/tribunal landing & archaic peperino Ara Concordiae on lower stair apron
  const altarU = effL / 2 - stairDepth * 0.34;
  const landingH = podH * 0.38;
  const altarW = Math.min(3.4, effW * 0.22);
  k.box(
    altarU,
    0,
    y,
    Math.min(2.6, stairDepth * 0.42),
    altarW + 1.1,
    landingH,
    tufa,
    TG_SURF.travertineAshlar,
    TG_SURF.cobbleCourt
  );
  // Molded hourglass/pulvinus Republican peperino altar (Ara Concordiae) + bronze fire-pan
  k.frustum(
    altarU + 0.15,
    0,
    y + landingH,
    1.15,
    1.65,
    0.42,
    0.88,
    1.32,
    peperino,
    TG_SURF.rusticAshlar,
    0,
    true
  );
  k.frustum(
    altarU + 0.15,
    0,
    y + landingH + 0.42,
    0.88,
    1.32,
    0.44,
    1.18,
    1.68,
    shade(peperino, 1.05),
    TG_SURF.rusticAshlar,
    0,
    true
  );
  k.cyl(
    altarU + 0.15,
    0,
    y + landingH + 0.86,
    0.34,
    0.22,
    TG_ROMAN_PALETTE.agedBronze,
    10,
    0.42,
    undefined,
    undefined,
    true
  );

  // Cn. Flavius's 304 BCE bronze votive stele / miniature aedicula pillar along north parotid pier (clear of front statue)
  const flaviusU = effL / 2 - stairDepth * 0.68;
  const flaviusV = effW / 2 - Math.max(0.65, effW * 0.08);
  k.box(
    flaviusU,
    flaviusV,
    topY,
    0.72,
    0.72,
    1.18,
    TG_ROMAN_PALETTE.agedBronze,
    undefined,
    undefined,
    0,
    true
  );
  k.gable(
    flaviusU,
    flaviusV,
    topY + 1.18,
    0.84,
    0.84,
    0.28,
    TG_ROMAN_PALETTE.giltBronze,
    TG_SURF.metalDome,
    TG_ROMAN_PALETTE.agedBronze,
    0,
    true
  );

  // 2. Italic *sine postico* rear dorsal tufa wall against the Capitoline slope (-u)
  const dorsalTh = Math.min(1.1, bodyL * 0.05);
  k.box(
    rearU + dorsalTh / 2,
    0,
    topY,
    dorsalTh,
    effW,
    colH,
    shade(tufa, 0.94),
    TG_SURF.rusticAshlar
  );
  // Peperino corner pilasters on dorsal wall
  for (const sv of [-1, 1]) {
    k.box(
      rearU + dorsalTh / 2,
      sv * (effW / 2 - 0.34),
      topY,
      dorsalTh + 0.16,
      0.68,
      colH,
      peperino,
      TG_SURF.travertineAshlar,
      undefined,
      0,
      true
    );
  }

  // 3. Stuccoed tufa cella (opus tectorium) with First-Style Pompeian red dado & peperino quoins
  const porchD = bodyL * 0.41;
  const cellaL = Math.max(4.5, bodyL - porchD - dorsalTh);
  const cellaW = effW * 0.72;
  const cellaU = rearU + dorsalTh + cellaL / 2;
  const cellaFrontU = cellaU + cellaL / 2;

  k.quoinedWallBox(cellaU, 0, topY, cellaL, cellaW, colH, {
    wallColor: stucco,
    quoinColor: peperino,
    dadoColor: TG_ROMAN_PALETTE.pompeianRed,
    surf: TG_SURF.grandAshlar,
    floors: 1,
    quoins: true,
  });

  // Projecting Italic antae walls framing cella front + double oak-and-bronze Senate doors
  for (const sv of [-1, 1]) {
    k.box(
      cellaFrontU + 0.42,
      sv * (cellaW / 2 - 0.36),
      topY,
      0.88,
      0.72,
      colH,
      peperino,
      TG_SURF.travertineAshlar
    );
  }
  const doorW = Math.min(cellaW * 0.34, 4.4);
  const doorH = colH * 0.72;
  k.box(
    cellaFrontU + 0.16,
    0,
    topY,
    0.34,
    doorW + 1.05,
    doorH + 0.65,
    peperino,
    TG_SURF.travertineAshlar
  );
  k.box(
    cellaFrontU + 0.28,
    0,
    topY + doorH + 0.48,
    0.56,
    doorW + 1.55,
    0.42,
    shade(peperino, 1.06),
    TG_SURF.travertineAshlar
  );
  k.box(
    cellaFrontU + 0.26,
    0,
    topY + 0.08,
    0.22,
    doorW,
    doorH,
    TG_ROMAN_PALETTE.darkTimber,
    TG_SURF.timberGrain
  );
  // Bronze meeting-stiles & lock-rail bosses on the cella doors
  k.box(
    cellaFrontU + 0.38,
    0,
    topY + doorH * 0.48,
    0.08,
    doorW * 0.92,
    0.22,
    TG_ROMAN_PALETTE.agedBronze,
    undefined,
    undefined,
    0,
    true
  );

  // 4. Deep Tuscan hexastyle pronaos + lateral alae colonnades (sine postico)
  const colInsetV = Math.min(1.05, effW * 0.06);
  const frontColU = frontPodiumU - Math.min(0.95, porchD * 0.12);
  const spanV = Math.max(2, effW - colInsetV * 2);
  const colSpacingV = spanV / 5;
  const colR = Math.max(0.32, Math.min(0.68, colSpacingV * 0.165));
  const shaftColor = shade(stucco, 0.98);
  const footPaint = TG_ROMAN_PALETTE.pompeianRed;

  // Front hexastyle row (6 stout Tuscan columns)
  k.colRow(
    frontColU,
    -spanV / 2,
    frontColU,
    spanV / 2,
    6,
    topY,
    colH,
    colR,
    "tuscan",
    shaftColor,
    footPaint
  );

  // Flanking Tuscan colonnades along both alae from rear dorsal wall to front porch
  const nSideCols = Math.max(4, Math.round((frontColU - (rearU + 1.4)) / Math.max(2.2, colSpacingV)));
  for (const sv of [-1, 1]) {
    const cv = sv * (spanV / 2);
    // Exclude frontmost column index (already placed in front hexastyle row)
    for (let i = 0; i < nSideCols - 1; i++) {
      const cu =
        rearU +
        dorsalTh +
        0.85 +
        ((frontColU - (rearU + dorsalTh + 0.85)) * i) /
          Math.max(1, nSideCols - 1);
      k.col(cu, cv, topY, colR * 0.94, colH, "tuscan", shaftColor, footPaint);
    }
  }

  // Two inner Tuscan columns in the deep pronaos aligned with the cella antae
  const midPorchU = cellaFrontU + (frontColU - cellaFrontU) * 0.52;
  for (const sv of [-1, 1]) {
    k.col(
      midPorchU,
      sv * (cellaW / 2 - 0.36),
      topY,
      colR * 0.95,
      colH,
      "tuscan",
      shaftColor,
      footPaint
    );
  }

  // 5. Etrusco-Italic timber architrave, polychrome terracotta revetment frieze & sagging kiln roof
  const entBaseY = topY + colH;
  // Heavy aged-oak timber architrave beams
  k.box(
    bodyCenterU,
    0,
    entBaseY,
    bodyL + 0.25,
    effW + 0.15,
    entH * 0.42,
    TG_ROMAN_PALETTE.agedOak,
    TG_SURF.timberGrain
  );
  // Molded terracotta revetment frieze (ochre-and-madder plaque band)
  k.box(
    bodyCenterU,
    0,
    entBaseY + entH * 0.42,
    bodyL + 0.42,
    effW + 0.32,
    entH * 0.36,
    TG_ROMAN_PALETTE.pompeianOchre,
    TG_SURF.terracottaRoof
  );
  // Rhythmic figured terracotta metope plaques along front & flanks
  const nFriezeBoss = 7;
  for (let i = 0; i < nFriezeBoss; i++) {
    const fv =
      -effW * 0.42 + (effW * 0.84 * i) / Math.max(1, nFriezeBoss - 1);
    k.box(
      frontPodiumU + 0.24,
      fv,
      entBaseY + entH * 0.47,
      0.14,
      0.52,
      entH * 0.25,
      i % 2 === 0 ? TG_ROMAN_PALETTE.pompeianRed : TG_ROMAN_PALETTE.kilnTiles[0],
      undefined,
      undefined,
      0,
      true
    );
  }
  // Projecting Italic sima & mutule cornice
  k.box(
    bodyCenterU,
    0,
    entBaseY + entH * 0.78,
    bodyL + 0.95,
    effW + 0.95,
    entH * 0.22,
    shade(peperino, 1.06),
    TG_SURF.travertineAshlar
  );

  // Sagging 6-swatch kiln terracotta gable roof with palmette antefixes
  const roofBaseY = entBaseY + entH;
  const eaveOverhang = Math.min(0.55, W * 0.028);
  k.saggingGableRoof(bodyCenterU, 0, roofBaseY, bodyL + 0.5, effW, roofH, {
    roofColor: roofBase,
    gableWallColor: shade(peperino, 0.96),
    sagAmount: Math.min(0.25, roofH * 0.08),
    eaveOverhang,
    segments: 3,
    antefixes: true,
  });

  // Recessed front Etrusco-Italic pediment tympanum with exposed oak columen & mutuli + terracotta acroteria
  const pedFrontU = bodyCenterU + (bodyL + 0.5) / 2 + eaveOverhang * 0.85;
  k.box(
    pedFrontU,
    0,
    roofBaseY + 0.14,
    0.26,
    effW * 0.48,
    roofH * 0.44,
    TG_ROMAN_PALETTE.pompeianRed,
    undefined,
    undefined,
    0,
    true
  );
  // Central oak ridge columen beam end & flanking mutuli bosses in tympanum
  k.box(
    pedFrontU + 0.12,
    0,
    roofBaseY + roofH * 0.52,
    0.34,
    0.58,
    0.52,
    TG_ROMAN_PALETTE.kilnTiles[0],
    undefined,
    undefined,
    0,
    true
  );
  for (const sv of [-1, 1]) {
    const av = sv * (effW / 2 + eaveOverhang * 0.65);
    k.box(
      pedFrontU - 0.15,
      av,
      roofBaseY,
      0.58,
      0.58,
      0.44,
      peperino,
      TG_SURF.travertineAshlar,
      undefined,
      0,
      true
    );
    k.cyl(
      pedFrontU - 0.15,
      av,
      roofBaseY + 0.44,
      0.24,
      0.86,
      TG_ROMAN_PALETTE.kilnTiles[1],
      7,
      0.08,
      TG_SURF.terracottaRoof,
      undefined,
      true
    );
  }
  // Apex terracotta statue of Concordia holding patera & cornucopia
  k.statue(
    pedFrontU - 0.1,
    0,
    roofBaseY + roofH * 0.88,
    Math.min(2.3, roofH * 0.62),
    TG_ROMAN_PALETTE.kilnTiles[0],
    false,
    false
  );

  // 6. Cozy Tiny Glade weathering: damp Capitoline moss cushions on exposed plinth ledge & climbing Hedera ivy on rear tufa wall
  k.mossCushions(rearU - 0.16, -effW * 0.28, y + podH * 0.18, 0.22, 2.8, 5, 0.34);
  k.mossCushions(
    effL / 2 - stairDepth * 0.5,
    effW / 2 - 0.4,
    y + 0.05,
    1.6,
    0.8,
    3,
    0.34
  );
  k.climbingIvy(rearU - 0.05, effW * 0.22, y + podH * 0.25, podH + colH * 0.52, Math.PI);
  k.climbingIvy(
    bodyCenterU - bodyL * 0.18,
    -effW / 2 - 0.04,
    y + podH * 0.2,
    podH * 0.78,
    -Math.PI / 2
  );

  return k.out;
}

/**
 * 2. Temple of Concordia Augusta — *Aedes Concordiae Augustae* (rebuilt 7 BCE – 10 CE by Tiberius;
 * stood into the Middle Ages, stripped for lime c. 1450 CE).
 *
 * Archaeological & numismatic reconstruction (Tiberian sestertii RIC I² Tib. 55/61/67; Gasparri 1979;
 * Ferroni in LTUR I, 316–320; Pliny NH 34.73–90, 35.66, 36.50, 36.196; Claridge Rome 2010, 81–83):
 * - Famous **T-shaped transverse plan (*cella oblonga*)** dictated by the Tabularium cliff behind (`-u`)
 *   and Clivus Capitolinus in front (`+u`): a monumental wide transverse cella (`~45m` lateral span across `v`,
 *   roofed laterally with `turn = Math.PI / 2` and lit by marble-framed gallery windows for Tiberius's museum
 *   of Classical Greek sculpture and painting), fronted by a narrower projecting **hexastyle Corinthian pronaos**
 *   (`6` fluted Luna marble columns across + `2` returning flank columns) and broad Forum stairs.
 * - Projecting lateral podium wings flanking the porch carry statues of **Mercury and Hercules** (as on
 *   Tiberius's sestertius), the cella portal preserves the in-situ **Porta Santa marble threshold inlaid
 *   with a gilt-bronze caduceus**, and the front pediment apex bears the sculptural triad of **Concordia
 *   Augusta flanked by Pax and Salus** with corner winged Victories.
 */
function buildTempleConcordiaAugusta(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { y } = ctx.p;
  const L = Math.max(20, ctx.p.L);
  const W = Math.max(20, ctx.p.W);
  const H = Math.max(11, ctx.p.H);

  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const travertine = TG_ROMAN_PALETTE.travertine;
  const giallo = TG_ROMAN_PALETTE.gialloAntico;
  const cipollino = TG_ROMAN_PALETTE.cipollino;
  const portaSanta = mix(TG_ROMAN_PALETTE.porphyry, TG_ROMAN_PALETTE.limewashRose, 0.35);
  const roofColor = ctx.roof || TG_ROMAN_PALETTE.kilnTiles[1];

  // Vertical massing summing to H (22m nominal)
  const podH = Math.max(3.1, H * 0.205);
  const entH = Math.max(1.85, H * 0.125);
  const cellaRoofH = Math.max(2.5, Math.min(H * 0.205, L * 0.1));
  const colH = Math.max(5.2, H - podH - entH - cellaRoofH);
  const topY = y + podH;

  // T-plan geometry bounded cleanly within [-L/2, +L/2] x [-W/2, +W/2]
  const cellaD = L * 0.5; // depth along u (~22.5m)
  const cellaW = W * 0.91; // wide transverse span across v (~38.2m)
  const cellaU = -L * 0.46 + cellaD / 2; // centered near -0.21*L
  const cellaFrontU = cellaU + cellaD / 2; // ~ +0.04*L

  const porchD = L * 0.25; // projecting hexastyle pronaos depth (~11.25m)
  const porchW = W * 0.54; // narrower hexastyle porch width (~22.7m)
  const porchU = cellaFrontU + porchD / 2;
  const porchFrontU = cellaFrontU + porchD; // ~ +0.29*L

  const stairD = L * 0.17; // monumental marble steps (~7.65m out to +0.46*L)

  // 1. Transverse Podium + Projecting Pronaos Podium Spur + Lateral Statuary Terraces
  // Base travertine foundation plinth under transverse cella
  k.box(
    cellaU,
    0,
    y,
    cellaD + 0.9,
    cellaW + 0.9,
    podH * 0.18,
    travertine,
    TG_SURF.travertineAshlar
  );
  // Luna-marble-veneered transverse podium die & molded crowning cornice
  k.box(
    cellaU,
    0,
    y + podH * 0.18,
    cellaD + 0.2,
    cellaW + 0.2,
    podH * 0.67,
    shade(marble, 0.97),
    TG_SURF.grandAshlar
  );
  k.box(
    cellaU,
    0,
    y + podH * 0.85,
    cellaD + 0.65,
    cellaW + 0.65,
    podH * 0.15,
    marble,
    TG_SURF.travertineAshlar,
    TG_SURF.opusSectileSquare
  );

  // Projecting central pronaos podium spur
  k.box(
    porchU,
    0,
    y,
    porchD + 0.5,
    porchW + 0.7,
    podH * 0.18,
    travertine,
    TG_SURF.travertineAshlar
  );
  k.box(
    porchU,
    0,
    y + podH * 0.18,
    porchD + 0.1,
    porchW,
    podH * 0.67,
    shade(marble, 0.98),
    TG_SURF.grandAshlar
  );
  k.box(
    porchU,
    0,
    y + podH * 0.85,
    porchD + 0.45,
    porchW + 0.5,
    podH * 0.15,
    marble,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );

  // Lateral projecting wing pedestals flanking the porch with statues of Mercury & Hercules (RIC I² Tib. 61)
  for (const sv of [-1, 1]) {
    const wingV = sv * ((porchW / 2 + cellaW / 2) * 0.5);
    const wingU = cellaFrontU + Math.min(2.2, porchD * 0.22);
    k.box(
      wingU,
      wingV,
      y + podH * 0.18,
      Math.min(4.2, porchD * 0.4),
      Math.min(4.6, (cellaW - porchW) * 0.36),
      podH * 0.82,
      marble,
      TG_SURF.grandAshlar,
      TG_SURF.marblePaving
    );
    k.statue(
      wingU + 0.35,
      wingV,
      topY,
      Math.min(3.4, colH * 0.34),
      sv < 0 ? TG_ROMAN_PALETTE.giltBronze : marble,
      false,
      true
    );
  }

  // Frontal Luna marble staircase & parotid cheek-walls (+u)
  const stairW = porchW * 0.78;
  const cheekW = Math.max(0.75, (porchW - stairW) / 2);
  for (const sv of [-1, 1]) {
    const cv = sv * (porchW / 2 - cheekW / 2);
    k.box(
      porchFrontU + stairD / 2,
      cv,
      y,
      stairD + 0.3,
      cheekW + 0.25,
      podH * 0.18,
      travertine,
      TG_SURF.travertineAshlar
    );
    k.box(
      porchFrontU + stairD / 2,
      cv,
      y + podH * 0.18,
      stairD,
      cheekW,
      podH * 0.82,
      marble,
      TG_SURF.grandAshlar,
      TG_SURF.marblePaving
    );
    // Bronze Victories / tripods on front stair parotid piers
    k.statue(
      porchFrontU + stairD - Math.min(1.15, stairD * 0.22),
      cv,
      topY,
      Math.min(2.7, podH * 0.58),
      TG_ROMAN_PALETTE.giltBronze,
      false,
      false
    );
  }
  const nSteps = Math.max(7, Math.min(20, Math.round(podH / 0.27)));
  for (let i = 0; i < nSteps; i++) {
    const sh = (podH * (i + 1)) / nSteps;
    const run = stairD * (1 - i / nSteps);
    const su = porchFrontU + run / 2;
    k.box(
      su,
      0,
      y,
      run,
      stairW,
      sh,
      shade(marble, 0.98),
      undefined,
      TG_SURF.marblePaving
    );
  }

  // 2. Wide Transverse Cella (*Cella Oblonga*) — Museum of Greek Statues & Paintings
  k.quoinedWallBox(cellaU, 0, topY, cellaD - 0.5, cellaW - 0.6, colH, {
    wallColor: marble,
    quoinColor: shade(marble, 0.94),
    dadoColor: portaSanta,
    surf: TG_SURF.grandAshlar,
    floors: 1,
    quoins: true,
  });

  // Engaged Corinthian marble pilasters articulating the wide transverse cella walls
  const pilR = Math.max(0.28, Math.min(0.52, cellaW * 0.013));
  // Lateral flank pilasters (5 per short end at ±v)
  for (const sv of [-1, 1]) {
    k.colRow(
      cellaU - cellaD * 0.42,
      sv * (cellaW / 2 - 0.25),
      cellaU + cellaD * 0.42,
      sv * (cellaW / 2 - 0.25),
      5,
      topY,
      colH,
      pilR,
      "corinthian",
      marble
    );
  }
  // Front-facing wing pilasters + tall museum gallery windows (attested on Tiberian coins)
  for (const sv of [-1, 1]) {
    const wingInnerV = sv * (porchW / 2 + 1.1);
    const wingOuterV = sv * (cellaW / 2 - 1.2);
    k.colRow(
      cellaFrontU - 0.18,
      wingInnerV,
      cellaFrontU - 0.18,
      wingOuterV,
      3,
      topY,
      colH,
      pilR,
      "corinthian",
      marble
    );
    // Tall marble-pedimented gallery window lighting the Greek artworks inside each cella wing
    const winV = (wingInnerV + wingOuterV) / 2;
    const winW = Math.min(2.6, Math.abs(wingOuterV - wingInnerV) * 0.36);
    const winH = colH * 0.44;
    const winY = topY + colH * 0.3;
    k.box(
      cellaFrontU - 0.08,
      winV,
      winY - 0.18,
      0.34,
      winW + 0.56,
      winH + 0.42,
      giallo,
      TG_SURF.grandAshlar,
      undefined,
      0,
      true
    );
    k.box(
      cellaFrontU + 0.04,
      winV,
      winY,
      0.16,
      winW,
      winH,
      "#363942",
      undefined,
      undefined,
      0,
      true
    );
    k.gable(
      cellaFrontU + 0.08,
      winV,
      winY + winH + 0.24,
      winW + 0.78,
      0.48,
      0.46,
      marble,
      TG_SURF.grandAshlar,
      giallo,
      Math.PI / 2,
      true
    );
  }

  // Famous in-situ Porta Santa marble threshold block inlaid with gilt-bronze caduceus + monumental bronze doors
  const doorW = Math.min(porchW * 0.3, 5.8);
  const doorH = colH * 0.74;
  k.box(
    cellaFrontU + 0.45,
    0,
    topY + 0.01,
    1.35,
    doorW + 1.4,
    0.16,
    portaSanta,
    TG_SURF.opusSectileSquare,
    TG_SURF.marblePaving
  );
  // Gilt-bronze caduceus emblem inlaid on the Porta Santa threshold
  k.box(
    cellaFrontU + 0.58,
    0,
    topY + 0.17,
    0.12,
    doorW * 0.36,
    0.04,
    TG_ROMAN_PALETTE.giltBronze,
    undefined,
    undefined,
    0,
    true
  );
  k.ring(
    cellaFrontU + 0.58,
    doorW * 0.15,
    topY + 0.17,
    0.2,
    0.2,
    0.06,
    0.04,
    TG_ROMAN_PALETTE.giltBronze,
    { seg: 10, detail: true }
  );
  // Molded Luna marble console portal & tall bronze cella valves
  k.box(
    cellaFrontU + 0.02,
    0,
    topY + 0.16,
    0.44,
    doorW + 1.3,
    doorH + 0.72,
    marble,
    TG_SURF.grandAshlar
  );
  k.box(
    cellaFrontU + 0.18,
    0,
    topY + doorH + 0.62,
    0.72,
    doorW + 1.95,
    0.52,
    shade(marble, 1.04),
    TG_SURF.grandAshlar
  );
  k.box(
    cellaFrontU + 0.14,
    0,
    topY + 0.18,
    0.24,
    doorW,
    doorH,
    TG_ROMAN_PALETTE.agedBronze
  );

  // 3. Projecting Hexastyle Corinthian Pronaos (6 front + 2 returning columns per flank)
  const frontColU = porchFrontU - 0.95;
  const colSpanV = Math.max(3, porchW - 1.8);
  const colSp = colSpanV / 5;
  const colR = Math.max(0.42, Math.min(0.88, colSp * 0.17));

  k.colRow(
    frontColU,
    -colSpanV / 2,
    frontColU,
    colSpanV / 2,
    6,
    topY,
    colH,
    colR,
    "corinthian",
    marble
  );
  // Two returning Corinthian columns on each side of the pronaos + Cipollino antae pilasters
  for (const sv of [-1, 1]) {
    const pv = sv * (colSpanV / 2);
    for (let rIdx = 1; rIdx <= 2; rIdx++) {
      const ru =
        frontColU - ((frontColU - cellaFrontU) * rIdx) / 3;
      k.col(ru, pv, topY, colR, colH, "corinthian", marble);
    }
    k.col(
      cellaFrontU + 0.15,
      pv,
      topY,
      colR * 0.88,
      colH,
      "corinthian",
      cipollino
    );
  }

  // 4. Transverse Cella Entablature & Transverse Gable Roof (ridge along v: turn = Math.PI / 2)
  const entY = topY + colH;
  const roofY = entY + entH;

  // Transverse 3-part Luna marble entablature + ornate Tiberian modillion cornice
  k.box(
    cellaU,
    0,
    entY,
    cellaD - 0.1,
    cellaW,
    entH * 0.42,
    marble,
    TG_SURF.grandAshlar
  );
  k.box(
    cellaU,
    0,
    entY + entH * 0.42,
    cellaD + 0.15,
    cellaW + 0.2,
    entH * 0.32,
    shade(marble, 0.94)
  );
  k.box(
    cellaU,
    0,
    entY + entH * 0.74,
    cellaD + 0.95,
    cellaW + 0.95,
    entH * 0.26,
    shade(marble, 1.04)
  );

  // Sagging 6-swatch kiln terracotta transverse roof (ridge spans cellaW across v)
  const cellaOverhang = Math.min(0.48, W * 0.015);
  k.saggingGableRoof(cellaU, 0, roofY, cellaW, cellaD, cellaRoofH, {
    roofColor,
    gableWallColor: marble,
    turn: Math.PI / 2,
    sagAmount: Math.min(0.26, cellaRoofH * 0.065),
    eaveOverhang: cellaOverhang,
    segments: 4,
    antefixes: true,
  });

  // Lateral pediment tympanum reliefs & gilt-bronze corner acroteria at ±v ends of transverse roof
  for (const sv of [-1, 1]) {
    const endV = sv * (cellaW / 2 + cellaOverhang * 0.8);
    k.box(
      cellaU,
      endV,
      roofY + 0.18,
      cellaD * 0.46,
      0.26,
      cellaRoofH * 0.42,
      shade(marble, 0.93),
      undefined,
      undefined,
      0,
      true
    );
    for (const su of [-1, 1]) {
      k.cyl(
        cellaU + su * (cellaD / 2 + 0.25),
        endV,
        roofY + 0.1,
        0.28,
        1.05,
        TG_ROMAN_PALETTE.giltBronze,
        7,
        0.08,
        undefined,
        undefined,
        true
      );
    }
  }

  // 5. Projecting Frontal Porch Entablature, Pediment & Tiberian Coin Sculptural Triad (turn = 0)
  const porchRoofL = porchD + 2.4;
  const porchRoofU = porchFrontU - porchRoofL / 2 + 0.15;
  const porchRoofH = Math.min(cellaRoofH * 0.92, porchW * 0.175);

  k.box(
    porchRoofU,
    0,
    entY,
    porchRoofL,
    porchW,
    entH * 0.42,
    marble,
    TG_SURF.grandAshlar
  );
  // Gilt-bronze dedicatory inscription band of Tiberius & Drusus (Aedes Concordiae Augustae)
  k.box(
    porchFrontU + 0.22,
    0,
    entY + entH * 0.16,
    0.1,
    porchW * 0.72,
    entH * 0.14,
    TG_ROMAN_PALETTE.giltBronze,
    undefined,
    undefined,
    0,
    true
  );
  k.box(
    porchRoofU,
    0,
    entY + entH * 0.42,
    porchRoofL + 0.18,
    porchW + 0.18,
    entH * 0.32,
    shade(marble, 0.94)
  );
  k.box(
    porchRoofU,
    0,
    entY + entH * 0.74,
    porchRoofL + 0.92,
    porchW + 0.92,
    entH * 0.26,
    shade(marble, 1.05)
  );

  // Projecting Tiberian console-modillion blocks under front eaves
  const nMods = 11;
  for (let mIdx = 0; mIdx < nMods; mIdx++) {
    const mv =
      -porchW * 0.46 + (porchW * 0.92 * mIdx) / Math.max(1, nMods - 1);
    k.box(
      porchFrontU + 0.52,
      mv,
      entY + entH * 0.66,
      0.32,
      0.24,
      0.16,
      marble,
      undefined,
      undefined,
      0,
      true
    );
  }

  const porchOverhang = 0.42;
  k.saggingGableRoof(
    porchRoofU,
    0,
    roofY,
    porchRoofL,
    porchW,
    porchRoofH,
    {
      roofColor: mix(roofColor, TG_ROMAN_PALETTE.kilnTiles[0], 0.3),
      gableWallColor: marble,
      turn: 0,
      sagAmount: Math.min(0.2, porchRoofH * 0.065),
      eaveOverhang: porchOverhang,
      segments: 2,
      antefixes: true,
    }
  );

  // Front pediment tympanum corona-triad relief + iconic apex sculptural group (Concordia, Pax & Salus)
  const frontApexU = porchFrontU + porchOverhang * 0.85;
  k.box(
    frontApexU,
    0,
    roofY + 0.18,
    0.28,
    porchW * 0.48,
    porchRoofH * 0.46,
    shade(marble, 0.92),
    undefined,
    undefined,
    0,
    true
  );
  // Central Concordia flanked by embraced Pax & Salus on apex pedestal
  k.box(
    frontApexU - 0.15,
    0,
    roofY + porchRoofH * 0.86,
    1.1,
    3.2,
    0.45,
    marble,
    TG_SURF.grandAshlar,
    undefined,
    0,
    true
  );
  k.statue(
    frontApexU - 0.1,
    0,
    roofY + porchRoofH * 0.86 + 0.45,
    Math.min(3.0, porchRoofH * 0.78),
    TG_ROMAN_PALETTE.giltBronze,
    false,
    false
  );
  for (const sv of [-1, 1]) {
    k.statue(
      frontApexU - 0.1,
      sv * 1.05,
      roofY + porchRoofH * 0.86 + 0.45,
      Math.min(2.5, porchRoofH * 0.65),
      TG_ROMAN_PALETTE.giltBronze,
      false,
      false
    );
    // Corner winged Victories on lateral acroteria
    k.statue(
      frontApexU - 0.15,
      sv * (porchW / 2 + 0.25),
      roofY + 0.15,
      Math.min(2.3, porchRoofH * 0.6),
      TG_ROMAN_PALETTE.giltBronze,
      false,
      true
    );
  }

  // 6. Cozy Tiny Glade weathering along Tabularium rear plinth shelf & grounded stair-cheek corner
  k.mossCushions(
    cellaU - cellaD / 2 - 0.24,
    cellaW * 0.28,
    y + podH * 0.18,
    0.24,
    3.6,
    5,
    0.34
  );
  k.mossCushions(
    porchFrontU + 1.2,
    -porchW / 2 - 0.45,
    y + 0.04,
    1.4,
    0.6,
    3,
    0.34
  );
  k.climbingIvy(
    cellaU - cellaD / 2 - 0.08,
    -cellaW * 0.24,
    y + podH * 0.2,
    podH + colH * 0.45,
    Math.PI
  );

  return k.out;
}

/**
 * 3. Temple of Vespasian and Titus — *Aedes Divi Vespasiani et Divi Titi* (begun 79–80 CE by Titus,
 * completed c. 87 CE by Domitian; restored 200–205 CE by Septimius Severus & Caracalla, CIL VI 938;
 * 3 surviving SE Corinthian columns & entablature re-erected by Giuseppe Valadier in 1811).
 *
 * Archaeological reconstruction (De Angeli 1992; De Angeli in LTUR V, 124–125; Claridge Rome 2010, 83–85):
 * - Squeezed tightly between the Tabularium (`-u`, where its rear wall sealed an earlier Tabularium portal)
 *   and the steep Clivus Capitolinus (`+u`): **hexastyle prostyle Corinthian** plan (`6` tall fluted Luna
 *   marble columns across front + `1` returning column on each flank before the cella *antae*).
 * - Signature spatial solution to the cramped Clivus frontage: **6 individual projecting marble column
 *   pedestals** at the front edge of the high podium with **recessed marble flights of steps continuing up
 *   between the intercolumniations** above a steep lower frontal stair between *parotid* cheek-walls.
 * - Celebrated Flavian ***instrumenta sacrificii* frieze** of sculpted *bucrania* (ox-skulls) alternating
 *   with priestly implements (*apex*, *aspergillum*, *urceus*, *patera*, *securis*), Severan `[RESTITVER]VNT`
 *   architrave, sagging 6-swatch kiln terracotta gable roof, and imperial apotheosis quadriga on the apex.
 */
function buildTempleVespasianAndTitus(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { y } = ctx.p;
  const L = Math.max(16, ctx.p.L);
  const W = Math.max(12, ctx.p.W);
  const H = Math.max(11, ctx.p.H);

  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const travertine = TG_ROMAN_PALETTE.travertine;
  const peperino = TG_ROMAN_PALETTE.peperino;
  const giallo = TG_ROMAN_PALETTE.gialloAntico;
  const roofColor = ctx.roof || TG_ROMAN_PALETTE.kilnTiles[2];

  const effL = L * 0.92;
  const effW = W * 0.89;

  // Vertical Flavian proportions summing cleanly to H (22m nominal)
  const podH = Math.max(2.9, H * 0.2);
  const entH = Math.max(1.85, H * 0.135);
  const roofH = Math.max(2.1, Math.min(H * 0.18, effW * 0.185));
  const colH = Math.max(5.0, H - podH - entH - roofH);
  const topY = y + podH;

  // Tight Clivus Capitolinus lower stair run + inter-columnar upper steps
  const lowerStairD = Math.min(effL * 0.15, Math.max(2.4, podH * 0.95));
  const pedBandD = Math.min(2.1, effL * 0.075); // zone where steps rise between the 6 column pedestals
  const mainPodFrontU = effL / 2 - lowerStairD - pedBandD;
  const rearU = -effL / 2;
  const mainPodL = Math.max(6, mainPodFrontU - rearU);
  const mainPodCenterU = (rearU + mainPodFrontU) / 2;

  // 1. High Luna-Marble-Veneered Podium + Inter-Columnar Front Pedestals & Stairs
  k.box(
    -lowerStairD / 2,
    0,
    y,
    effL - lowerStairD + 0.5,
    effW + 0.6,
    podH * 0.17,
    travertine,
    TG_SURF.travertineAshlar
  );
  k.box(
    mainPodCenterU,
    0,
    y + podH * 0.17,
    mainPodL,
    effW,
    podH * 0.68,
    shade(marble, 0.97),
    TG_SURF.grandAshlar
  );
  k.box(
    mainPodCenterU,
    0,
    y + podH * 0.85,
    mainPodL + 0.35,
    effW + 0.45,
    podH * 0.15,
    marble,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );

  // Lower frontal steps rising from Clivus Capitolinus (+u) to ~68% podium height
  const splitYFrac = 0.66;
  const lowerStairW = effW * 0.74;
  const cheekW = Math.max(0.65, (effW - lowerStairW) / 2);
  for (const sv of [-1, 1]) {
    const cv = sv * (effW / 2 - cheekW / 2);
    k.box(
      effL / 2 - lowerStairD / 2,
      cv,
      y,
      lowerStairD,
      cheekW,
      podH * (splitYFrac + 0.08),
      marble,
      TG_SURF.grandAshlar,
      TG_SURF.marblePaving
    );
    // Flavian imperial eagles / bronze tripods on lower parotid piers
    k.statue(
      effL / 2 - Math.min(0.85, lowerStairD * 0.28),
      cv,
      y + podH * (splitYFrac + 0.08),
      Math.min(2.1, podH * 0.48),
      TG_ROMAN_PALETTE.giltBronze,
      false,
      false
    );
  }
  const nLowSteps = Math.max(5, Math.round((podH * splitYFrac) / 0.26));
  for (let i = 0; i < nLowSteps; i++) {
    const sh = (podH * splitYFrac * (i + 1)) / nLowSteps;
    const run = lowerStairD * (1 - i / nLowSteps);
    k.box(
      effL / 2 - lowerStairD + run / 2,
      0,
      y,
      run,
      lowerStairW,
      sh,
      shade(marble, 0.98),
      undefined,
      TG_SURF.marblePaving
    );
  }

  // 6 Individual projecting marble column pedestals + upper steps tucked BETWEEN the columns!
  const colSpanV = Math.max(3, effW - 1.7);
  const colSp = colSpanV / 5;
  const colR = Math.max(0.4, Math.min(0.76, colSp * 0.175));
  const frontColU = mainPodFrontU + pedBandD * 0.52;
  const pedW = Math.min(colSp * 0.5, colR * 2.55);

  for (let cIdx = 0; cIdx < 6; cIdx++) {
    const cv = -colSpanV / 2 + colSp * cIdx;
    // Projecting marble podium pier beneath each of the 6 front columns
    k.box(
      mainPodFrontU + pedBandD / 2,
      cv,
      y + podH * 0.17,
      pedBandD,
      pedW,
      podH * 0.68,
      marble,
      TG_SURF.grandAshlar
    );
    k.box(
      mainPodFrontU + pedBandD / 2,
      cv,
      y + podH * 0.85,
      pedBandD + 0.22,
      pedW + 0.22,
      podH * 0.15,
      shade(marble, 1.03),
      TG_SURF.travertineAshlar,
      TG_SURF.marblePaving
    );
    // Upper steps running between adjacent column pedestals (5 intercolumnar stair flights)
    if (cIdx < 5) {
      const gapV = cv + colSp / 2;
      const gapW = Math.max(0.4, colSp - pedW);
      const nUpSteps = 5;
      for (let sIdx = 0; sIdx < nUpSteps; sIdx++) {
        const sh =
          podH * splitYFrac +
          (podH * (1 - splitYFrac) * (sIdx + 1)) / nUpSteps;
        const run = pedBandD * (1 - sIdx / nUpSteps);
        k.box(
          mainPodFrontU + run / 2,
          gapV,
          y + podH * 0.17,
          run,
          gapW,
          sh - podH * 0.17,
          shade(marble, 0.96),
          undefined,
          TG_SURF.marblePaving
        );
      }
    }
  }

  // 2. Hexastyle Prostyle Corinthian Porch (6 front columns + 1 returning column per flank)
  k.colRow(
    frontColU,
    -colSpanV / 2,
    frontColU,
    colSpanV / 2,
    6,
    topY,
    colH,
    colR,
    "corinthian",
    marble
  );

  const bodySpanU = frontColU - rearU;
  const porchDepth = bodySpanU * 0.34;
  const cellaFrontU = frontColU - porchDepth;
  const midFlankColU = cellaFrontU + porchDepth * 0.52;

  for (const sv of [-1, 1]) {
    k.col(
      midFlankColU,
      sv * (colSpanV / 2),
      topY,
      colR,
      colH,
      "corinthian",
      marble
    );
  }

  // 3. Tabularium-Backed Cella with Engaged Corinthian Pilasters & Dual Cult Pedestal
  const backAbutTh = 0.65; // Gabine/peperino ashlar abutment sealing the blocked Tabularium doorway
  k.box(
    rearU + backAbutTh / 2,
    0,
    topY,
    backAbutTh,
    effW * 0.96,
    colH,
    peperino,
    TG_SURF.rusticAshlar
  );

  const cellaL = Math.max(5, cellaFrontU - (rearU + backAbutTh));
  const cellaW = effW * 0.85;
  const cellaU = rearU + backAbutTh + cellaL / 2;

  k.quoinedWallBox(cellaU, 0, topY, cellaL, cellaW, colH, {
    wallColor: marble,
    quoinColor: shade(marble, 0.95),
    dadoColor: giallo,
    surf: TG_SURF.grandAshlar,
    floors: 1,
    quoins: true,
  });

  // Engaged Corinthian pilasters along cella flanks (surviving SE pilaster visible behind Valadier's 3 columns)
  const nPilasters = Math.max(4, Math.round(cellaL / 4.2));
  for (const sv of [-1, 1]) {
    k.colRow(
      rearU + backAbutTh + 0.55,
      sv * (cellaW / 2 + 0.04),
      cellaFrontU - 0.35,
      sv * (cellaW / 2 + 0.04),
      nPilasters,
      topY,
      colH,
      colR * 0.78,
      "corinthian",
      marble
    );
  }

  // Monumental Flavian cella doorway + inner glimpse of dual cult pedestal of Divus Vespasianus & Divus Titus
  const doorW = Math.min(cellaW * 0.34, 4.9);
  const doorH = colH * 0.72;
  k.box(
    cellaFrontU + 0.18,
    0,
    topY,
    0.4,
    doorW + 1.25,
    doorH + 0.68,
    marble,
    TG_SURF.grandAshlar
  );
  k.box(
    cellaFrontU + 0.32,
    0,
    topY + doorH + 0.52,
    0.66,
    doorW + 1.8,
    0.46,
    shade(marble, 1.04),
    TG_SURF.grandAshlar
  );
  // Half-open double bronze doors revealing gilt cult statues at threshold
  for (const sv of [-1, 1]) {
    k.box(
      cellaFrontU + 0.24,
      sv * (doorW * 0.32),
      topY + 0.08,
      0.22,
      doorW * 0.36,
      doorH,
      TG_ROMAN_PALETTE.agedBronze
    );
  }
  k.box(
    cellaFrontU + 0.08,
    0,
    topY + 0.08,
    0.16,
    doorW * 0.28,
    doorH,
    "#2d2926"
  );

  // 4. Ornate Flavian Entablature (*Instrumenta Sacrificii* Bucrania Frieze + Severan RESTITVERVNT Architrave)
  const roofSpanL = frontColU + 0.85 - rearU;
  const roofCenterU = (rearU + frontColU + 0.85) / 2;
  const entY = topY + colH;
  const roofY = entY + entH;

  // Three-fascia architrave + Severan gilt inscription fillet (CIL VI 938: RESTITVERVNT)
  k.box(
    roofCenterU,
    0,
    entY,
    roofSpanL,
    effW,
    entH * 0.4,
    marble,
    TG_SURF.grandAshlar
  );
  k.box(
    frontColU + 0.9,
    0,
    entY + entH * 0.16,
    0.1,
    effW * 0.78,
    entH * 0.15,
    TG_ROMAN_PALETTE.giltBronze,
    undefined,
    undefined,
    0,
    true
  );

  // Sculpted Flavian frieze of bucrania & priestly implements (apex, aspergillum, urceus, patera, culter)
  k.box(
    roofCenterU,
    0,
    entY + entH * 0.4,
    roofSpanL + 0.16,
    effW + 0.16,
    entH * 0.34,
    shade(marble, 0.94)
  );
  const nBucrania = 9;
  for (let bIdx = 0; bIdx < nBucrania; bIdx++) {
    const bv =
      -effW * 0.44 + (effW * 0.88 * bIdx) / Math.max(1, nBucrania - 1);
    const isSkull = bIdx % 2 === 0;
    // Alternating carved white bucranium skull & giallo sacrificial vessel relief along front frieze
    k.box(
      frontColU + 0.98,
      bv,
      entY + entH * 0.45,
      0.14,
      isSkull ? 0.44 : 0.62,
      entH * 0.24,
      isSkull ? shade(marble, 1.04) : giallo,
      undefined,
      undefined,
      0,
      true
    );
  }
  // Flank bucrania reliefs (celebrated on the surviving SE entablature return!)
  const nSideBuc = Math.max(6, Math.round(roofSpanL / 3.4));
  for (let sIdx = 0; sIdx < nSideBuc; sIdx++) {
    const su =
      rearU + 1.4 + ((roofSpanL - 2.8) * sIdx) / Math.max(1, nSideBuc - 1);
    for (const sv of [-1, 1]) {
      k.box(
        su,
        sv * (effW / 2 + 0.14),
        entY + entH * 0.45,
        0.48,
        0.14,
        entH * 0.24,
        sIdx % 2 === 0 ? shade(marble, 1.04) : giallo,
        undefined,
        undefined,
        0,
        true
      );
    }
  }

  // Deeply projecting Flavian dentil-and-modillion cornice
  k.box(
    roofCenterU,
    0,
    entY + entH * 0.74,
    roofSpanL + 0.95,
    effW + 0.95,
    entH * 0.26,
    shade(marble, 1.05)
  );

  // 5. Sagging 6-Swatch Kiln Terracotta Gable Roof + Imperial Apotheosis Quadriga
  const eaveOverhang = Math.min(0.5, W * 0.024);
  k.saggingGableRoof(roofCenterU, 0, roofY, roofSpanL, effW, roofH, {
    roofColor,
    gableWallColor: marble,
    sagAmount: Math.min(0.24, roofH * 0.075),
    eaveOverhang,
    segments: 3,
    antefixes: true,
  });

  // Recessed front pediment tympanum corona relief + corner gilt-bronze Victories + Flavian apex quadriga
  const frontPedU = roofCenterU + roofSpanL / 2 + eaveOverhang * 0.85;
  k.box(
    frontPedU,
    0,
    roofY + 0.16,
    0.26,
    effW * 0.48,
    roofH * 0.44,
    shade(marble, 0.92),
    undefined,
    undefined,
    0,
    true
  );
  for (const sv of [-1, 1]) {
    const av = sv * (effW / 2 + 0.28);
    k.box(
      frontPedU - 0.18,
      av,
      roofY,
      0.62,
      0.62,
      0.46,
      marble,
      undefined,
      undefined,
      0,
      true
    );
    k.cyl(
      frontPedU - 0.18,
      av,
      roofY + 0.46,
      0.26,
      0.95,
      TG_ROMAN_PALETTE.giltBronze,
      7,
      0.08,
      undefined,
      undefined,
      true
    );
  }
  k.quadriga(
    frontPedU - 0.55,
    0,
    roofY + roofH * 0.86,
    Math.min(3.1, effW * 0.155),
    0,
    TG_ROMAN_PALETTE.giltBronze
  );

  // 6. Cozy Tiny Glade details: shaded Capitoline moss cushions on exposed rear plinth & climbing ivy at Tabularium seam
  k.mossCushions(
    rearU - 0.14,
    -effW * 0.25,
    y + podH * 0.17,
    0.2,
    2.6,
    4,
    0.32
  );
  k.mossCushions(
    effL / 2 - lowerStairD * 0.4,
    -effW / 2 + 0.35,
    y + 0.04,
    1.2,
    0.8,
    3,
    0.32
  );
  k.climbingIvy(
    rearU + 0.2,
    effW / 2 + 0.04,
    y + podH * 0.22,
    podH + colH * 0.38,
    Math.PI / 2
  );

  return k.out;
}

/**
 * 4. Porticus Deorum Consentium — Sanctuary of the Twelve Consenting Gods (Flavian c. 80–85 CE;
 * restored in 367 CE by urban prefect Vettius Agorius Praetextatus, CIL VI 102 = ILS 4003, the last
 * documented pagan restoration in the Forum Romanum; colonnade re-erected in 1858).
 *
 * Orientation note: `type: "portico"` is in `WIDE_FRONT`, so `u ∈ [-L/2, +L/2]` (35m) is the long
 * axis along the Clivus Capitolinus, `+v` (`+W/2`) opens outward onto the Clivus, and `-v` (`-W/2`)
 * backs against the Capitoline/Tabularium cliff!
 *
 * Archaeological reconstruction (Nieddu 1986; Nieddu in LTUR II, 9–10; Claridge Rome 2010, 85–86; Lanciani FUR pl. 22):
 * - Lower *opus testaceum* brick substructure platform housing vaulted *tabernae* (scribes' offices)
 *   along the downward slope of the Clivus (`+v`), supporting a marble-paved trapezoidal upper terrace.
 * - Iconic **obtuse-angled ("bent") two-wing portico** hugging the turn of the Clivus Capitolinus:
 *   - Main wing (`5` brick *cellae* + `7` fluted *cipollino* marble Corinthian columns with trophy capitals)
 *   - Angled return wing (`3` brick *cellae* + `5` additional fluted *cipollino* Corinthian columns = `12` columns total)
 * - Paired **gilt-bronze *simulacra* of the Twelve Gods** (Varro Rust. 1.1.4; CIL VI 102) in the shrine bays,
 *   Praetextatus's 367 CE inscribed Luna marble entablature, and intersecting sagging 6-swatch kiln roofs.
 */
function buildPorticusDeorumConsentium(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { y } = ctx.p;
  const L = Math.max(16, ctx.p.L);
  const W = Math.max(7, ctx.p.W);
  const H = Math.max(5.5, ctx.p.H);

  const brick = TG_ROMAN_PALETTE.opusBrick;
  const brickDark = TG_ROMAN_PALETTE.opusBrickDark;
  const travertine = TG_ROMAN_PALETTE.travertine;
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const cipollino = TG_ROMAN_PALETTE.cipollino;
  const roofColor = ctx.roof || TG_ROMAN_PALETTE.kilnTiles[0];

  // Vertical massing summing to H (8m nominal)
  const podH = Math.max(1.25, H * 0.22);
  const colH = Math.max(2.6, H * 0.51);
  const entH = Math.max(0.62, H * 0.11);
  const roofH = Math.max(0.85, H - podH - colH - entH);
  const topY = y + podH;

  const effL = L * 0.94;
  const effW = W * 0.9;

  // 1. Lower Opus Testaceum Brick Substructure (*Tabernae*) & Marble-Paved Trapezoidal Forecourt
  const terraceCenterV = -effW * 0.05;
  const terraceDepthV = effW * 0.86;
  const vTerraceFront = terraceCenterV + terraceDepthV / 2; // +0.38 * effW

  k.box(
    0,
    terraceCenterV,
    y,
    effL,
    terraceDepthV,
    podH * 0.86,
    brick,
    TG_SURF.opusTestaceum
  );
  // Travertine crowning terrace cornice & open marble-paved forecourt deck
  k.box(
    0,
    terraceCenterV,
    y + podH * 0.86,
    effL + 0.3,
    terraceDepthV + 0.22,
    podH * 0.14,
    travertine,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );

  // Lower vaulted brick tabernae (scribes' scholae) opening onto the lower Clivus slope (+v, right half)
  const tabLen = effL * 0.52;
  const tabU = effL * 0.19;
  const nTab = 5;
  const tabArcH = podH * 0.88;
  const tabAw = Math.max(0.38, Math.min((tabLen / nTab) * 0.58, (tabArcH - 0.52) * 1.35));
  const tabAh = Math.max(0.24, Math.min(podH * 0.54, tabArcH - tabAw * 0.5 - 0.32));
  k.arcade(
    tabU,
    vTerraceFront + 0.08,
    y,
    tabLen,
    0.58,
    tabArcH,
    nTab,
    tabAw,
    tabAh,
    brickDark,
    0,
    TG_SURF.opusTestaceum
  );
  // Dark shadowed interiors behind lower tabernae arches
  k.box(
    tabU,
    vTerraceFront - 0.14,
    y + 0.04,
    tabLen - 0.6,
    0.42,
    podH * 0.78,
    "#2b231f"
  );

  // Forecourt access steps climbing from Clivus Capitolinus (+v) inward (-v) onto vTerraceFront
  const stepU = -effL * 0.14;
  const stepW = effL * 0.22;
  const stepRun = Math.min(1.5, effW * 0.14);
  const nForeSteps = Math.max(4, Math.round(podH / 0.28));
  for (let s = 0; s < nForeSteps; s++) {
    const sh = (podH * (s + 1)) / nForeSteps;
    const run = stepRun * (1 - s / nForeSteps);
    k.box(
      stepU,
      vTerraceFront + run / 2,
      y,
      stepW,
      run,
      sh,
      marble,
      undefined,
      TG_SURF.marblePaving
    );
  }
  // Low travertine parapet along right forecourt terrace edge above tabernae
  k.box(
    tabU,
    vTerraceFront - 0.06,
    topY,
    tabLen - 0.4,
    0.34,
    0.62,
    travertine,
    TG_SURF.travertineAshlar,
    undefined,
    0,
    true
  );

  // Praetextatus's 367 CE marble altar & bronze incense tripod on the trapezoidal forecourt
  const araU = effL * 0.04;
  const araV = vTerraceFront - Math.min(1.2, effW * 0.13);
  k.box(
    araU,
    araV,
    topY,
    1.35,
    1.05,
    0.22,
    travertine,
    TG_SURF.travertineAshlar
  );
  k.box(
    araU,
    araV,
    topY + 0.22,
    0.95,
    0.72,
    0.84,
    marble,
    TG_SURF.grandAshlar
  );
  k.box(
    araU,
    araV,
    topY + 1.06,
    1.08,
    0.84,
    0.16,
    shade(marble, 1.04),
    undefined,
    undefined,
    0,
    true
  );

  // Rear Capitoline tufa cliff-ledge backing the sanctuary along -v
  k.box(
    0,
    -effW * 0.46,
    topY,
    effL * 0.98,
    Math.min(0.9, effW * 0.08),
    colH * 0.42,
    TG_ROMAN_PALETTE.peperino,
    TG_SURF.rusticAshlar
  );

  // 2. Obtuse-Angled Two-Wing Upper Portico Geometry
  // Wing A (main eastern/right wing, turn = 0): 5 brick cellae + 7 cipollino Corinthian columns
  const uElbow = -effL * 0.09;
  const uRight = effL * 0.46;
  const lenA = Math.max(4, uRight - uElbow);
  const uMidA = (uElbow + uRight) / 2;
  const cellD = effW * 0.34;
  const vCellA = -effW * 0.24;
  const colWalk = effW * 0.31; // covered portico depth from cellae center to column line
  const vColA = vCellA + colWalk; // ~ +0.07 * effW

  // Wing B (obtuse-angled western/left wing, hinging forward toward +v around the Clivus bend):
  // Using atan2(dv, du) guarantees scale-safe geometry inside [-L/2, +L/2] x [-W/2, +W/2] at any aspect ratio
  const duB = effL * 0.34;
  const dvB = effW * 0.19;
  const lenB = Math.max(3, Math.hypot(duB, dvB));
  const turnB = -Math.atan2(dvB, duB); // negative turn sends -lx toward (-u, +v)
  const ctB = Math.cos(turnB);
  const stB = Math.sin(turnB);
  // Outward forecourt unit normal of Wing B (+lz direction) = [-stB, ctB]
  const uMidB = uElbow - duB / 2;
  const vMidB = vCellA + dvB / 2;

  // Helper mapping Wing B local offsets (lx along wing from midpoint, lz outward toward forecourt) to (u, v)
  const atWingB = (lx: number, lz: number): [number, number] => [
    uMidB + lx * ctB - lz * stB,
    vMidB + lx * stB + lz * ctB,
  ];

  // --- Wing A: 5 Brick Opus Testaceum Cellae + 7 Cipollino Corinthian Columns + 8 Gilt-Bronze Gods ---
  k.quoinedWallBox(uMidA, vCellA, topY, lenA, cellD, colH, {
    wallColor: brick,
    quoinColor: travertine,
    surf: TG_SURF.opusTestaceum,
    floors: 1,
    quoins: true,
  });

  // 5 Open shrine portals along Wing A with travertine jambs & paired gilt-bronze statues
  const nRoomsA = 5;
  for (let r = 0; r < nRoomsA; r++) {
    const ru =
      uElbow + (lenA * (r + 0.5)) / nRoomsA;
    const bayW = lenA / nRoomsA;
    const openW = bayW * 0.54;
    const openH = colH * 0.74;
    // Travertine threshold & lintel + shadowed shrine recess
    k.box(
      ru,
      vCellA + cellD / 2 + 0.04,
      topY,
      openW + 0.42,
      0.24,
      openH + 0.32,
      travertine,
      TG_SURF.travertineAshlar
    );
    k.box(
      ru,
      vCellA + cellD / 2 + 0.1,
      topY + 0.08,
      openW,
      0.18,
      openH,
      "#271f1c"
    );
    // Paired gilt-bronze statues of the Consenting Gods in the 4 primary Wing A shrines (8 statues)
    if (r < 4) {
      for (const sd of [-0.24, 0.24]) {
        k.statue(
          ru + sd * bayW,
          vCellA + cellD / 2 + (colWalk - cellD / 2) * 0.42,
          topY,
          Math.min(2.15, colH * 0.52),
          TG_ROMAN_PALETTE.giltBronze,
          false,
          true
        );
      }
    }
  }

  const colR = Math.max(0.22, Math.min(0.38, (lenA / 6) * 0.13));
  // 7 Fluted Cipollino marble Corinthian columns along Wing A (from shared elbow column to right end)
  k.colRow(
    uElbow,
    vColA,
    uRight - 0.35,
    vColA,
    7,
    topY,
    colH,
    colR,
    "corinthian",
    cipollino,
    marble
  );

  // --- Seamless Mitered Brick Pier at the Obtuse Elbow ---
  k.cyl(
    uElbow,
    vCellA,
    topY,
    cellD * 0.54,
    colH,
    brick,
    14,
    undefined,
    TG_SURF.opusTestaceum
  );

  // --- Wing B: 3 Brick Opus Testaceum Cellae + 5 Cipollino Corinthian Columns + 4 Gilt-Bronze Gods ---
  k.quoinedWallBox(uMidB, vMidB, topY, lenB, cellD, colH, {
    wallColor: brick,
    quoinColor: travertine,
    surf: TG_SURF.opusTestaceum,
    floors: 1,
    turn: turnB,
    quoins: true,
  });

  const nRoomsB = 3;
  for (let r = 0; r < nRoomsB; r++) {
    const lx = -lenB / 2 + (lenB * (r + 0.5)) / nRoomsB;
    const bayW = lenB / nRoomsB;
    const openW = bayW * 0.52;
    const openH = colH * 0.74;
    const [du1, dv1] = atWingB(lx, cellD / 2 + 0.04);
    const [du2, dv2] = atWingB(lx, cellD / 2 + 0.1);
    k.box(
      du1,
      dv1,
      topY,
      openW + 0.4,
      0.24,
      openH + 0.32,
      travertine,
      TG_SURF.travertineAshlar,
      undefined,
      turnB
    );
    k.box(du2, dv2, topY + 0.08, openW, 0.18, openH, "#271f1c", undefined, undefined, turnB);

    // Remaining 2 pairs (= 4 statues; 8 + 4 = 12 Dei Consentes!) in Wing B's shrines
    if (r < 2) {
      for (const sd of [-0.23, 0.23]) {
        const [su, sv] = atWingB(
          lx + sd * bayW,
          cellD / 2 + (colWalk - cellD / 2) * 0.42
        );
        k.statue(
          su,
          sv,
          topY,
          Math.min(2.15, colH * 0.52),
          TG_ROMAN_PALETTE.giltBronze,
          false,
          true
        );
      }
    }
  }

  // 5 Additional Fluted Cipollino Corinthian Columns along Wing B (total 7 + 5 = 12 columns!)
  for (let cIdx = 1; cIdx <= 5; cIdx++) {
    const tFrac = cIdx / 5;
    const lx = lenB / 2 - (lenB - 0.35) * tFrac;
    const [cu, cv] = atWingB(lx, colWalk);
    k.col(cu, cv, topY, colR, colH, "corinthian", cipollino, marble);
  }

  // 3. Praetextatus's 367 CE Inscribed Luna Marble Entablature & Sagging 6-Swatch Kiln Terracotta Roofs
  const entY = topY + colH;
  const roofY = entY + entH;
  const wingCoverD = cellD / 2 + colWalk + 0.45;
  const wingCoverOffsetZ = (colWalk + 0.25 - cellD / 2) / 2;

  // Wing A Entablature + CIL VI 102 Praetextatus Dedicatory Fillet + Sagging Roof
  const coverVA = vCellA + wingCoverOffsetZ;
  k.box(
    uMidA,
    coverVA,
    entY,
    lenA + 0.2,
    wingCoverD,
    entH * 0.46,
    marble,
    TG_SURF.grandAshlar
  );
  // Gilt-bronze epigraphic band on Praetextatus's restored architrave/frieze (367 CE)
  k.box(
    uMidA,
    vColA + 0.24,
    entY + entH * 0.24,
    lenA * 0.88,
    0.08,
    entH * 0.18,
    TG_ROMAN_PALETTE.giltBronze,
    undefined,
    undefined,
    0,
    true
  );
  k.box(
    uMidA,
    coverVA,
    entY + entH * 0.46,
    lenA + 0.34,
    wingCoverD + 0.16,
    entH * 0.3,
    shade(marble, 0.95)
  );
  k.box(
    uMidA,
    coverVA,
    entY + entH * 0.76,
    lenA + 0.75,
    wingCoverD + 0.65,
    entH * 0.24,
    shade(marble, 1.04)
  );

  k.saggingGableRoof(uMidA, coverVA, roofY, lenA + 0.3, wingCoverD, roofH, {
    roofColor,
    gableWallColor: travertine,
    sagAmount: Math.min(0.18, roofH * 0.12),
    eaveOverhang: 0.32,
    segments: 3,
    antefixes: true,
  });

  // Wing B Angled Entablature + Praetextatus Dedicatory Fillet + Sagging Roof
  const [coverUB, coverVB] = atWingB(0, wingCoverOffsetZ);
  const [friezeUB, friezeVB] = atWingB(0, colWalk + 0.24);
  k.box(
    coverUB,
    coverVB,
    entY,
    lenB + 0.2,
    wingCoverD,
    entH * 0.46,
    marble,
    TG_SURF.grandAshlar,
    undefined,
    turnB
  );
  k.box(
    friezeUB,
    friezeVB,
    entY + entH * 0.24,
    lenB * 0.86,
    0.08,
    entH * 0.18,
    TG_ROMAN_PALETTE.giltBronze,
    undefined,
    undefined,
    turnB,
    true
  );
  k.box(
    coverUB,
    coverVB,
    entY + entH * 0.46,
    lenB + 0.34,
    wingCoverD + 0.16,
    entH * 0.3,
    shade(marble, 0.95),
    undefined,
    undefined,
    turnB
  );
  k.box(
    coverUB,
    coverVB,
    entY + entH * 0.76,
    lenB + 0.75,
    wingCoverD + 0.65,
    entH * 0.24,
    shade(marble, 1.04),
    undefined,
    undefined,
    turnB
  );

  k.saggingGableRoof(coverUB, coverVB, roofY, lenB + 0.3, wingCoverD, roofH, {
    roofColor: mix(roofColor, TG_ROMAN_PALETTE.kilnTiles[2], 0.35),
    gableWallColor: travertine,
    turn: turnB,
    sagAmount: Math.min(0.16, roofH * 0.11),
    eaveOverhang: 0.32,
    segments: 2,
    antefixes: true,
  });

  // Mitered elbow cornice drum & conical terracotta valley cap uniting the two angled wings
  const elbowCoverU = uElbow - wingCoverOffsetZ * stB * 0.5;
  const elbowCoverV = vCellA + wingCoverOffsetZ;
  k.cyl(
    elbowCoverU,
    elbowCoverV,
    entY,
    wingCoverD * 0.54,
    entH,
    marble,
    14,
    undefined,
    TG_SURF.grandAshlar
  );
  k.bellConicalRoof(
    elbowCoverU,
    elbowCoverV,
    roofY,
    wingCoverD * 0.52,
    roofH * 1.04,
    shade(roofColor, 0.96),
    TG_SURF.terracottaRoof,
    14,
    TG_ROMAN_PALETTE.giltBronze
  );

  // 4. Cozy Tiny Glade details: Capitoline spindle cypress, damp moss cushions & trailing Hedera ivy
  k.cypress(
    -effL * 0.44,
    -effW * 0.36,
    topY,
    Math.min(6.4, H * 0.78)
  );
  k.mossCushions(
    uMidA * 0.6,
    -effW * 0.43,
    topY + colH * 0.42,
    3.6,
    0.7,
    5,
    0.34
  );
  k.mossCushions(
    tabU - tabLen * 0.3,
    effW * 0.44,
    y + 0.04,
    2.2,
    0.6,
    3,
    0.3
  );
  k.climbingIvy(
    uRight - 0.15,
    vCellA,
    topY + 0.15,
    colH * 0.78,
    0
  );
  k.climbingIvy(
    -effL * 0.22,
    -effW * 0.42,
    topY + 0.1,
    colH * 0.38,
    Math.PI / 2
  );

  return k.out;
}

export const MONUMENT_SHARD_M04: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a-temple-concord-republic",
      title: "Temple of Concord (Republican)",
      latinName: "Aedes Concordiae (Opimiana)",
      category: "monument",
      culture: "roman",
      eraSpan: [-367, -7],
      landmarkIds: ["a-temple-concord-republic"],
      dimensionsM: [36, 20, 16],
      materials: [
        "Grotta Oscura & Monteverde tufa",
        "Lapis Albanus (peperino)",
        "Opus tectorium white lime stucco",
        "Aged oak timber & polychrome terracotta revetments",
      ],
      tinyGladeDetails: [
        "Stepped Grotta Oscura tufa podium with rusticated flank pilasters & senatorial speaker's tribunal landing",
        "Archaic hourglass peperino Ara Concordiae with bronze fire-pan & Cn. Flavius's 304 BCE bronze votive stele",
        "Italic peripteros sine postico Tuscan hexastyle colonnade with Pompeian-red lower shaft drums",
        "Sagging 6-swatch kiln terracotta gable roof with palmette antefixes, oak mutules, and terracotta acroteria",
        "Damp Capitoline bryophyte moss cushions & climbing Hedera ivy on weathered tufa ashlar",
      ],
      historicalSources: [
        "Platner-Ashby (1929) pp. 138-140, s.v. Concordia, Aedes",
        "LTUR I (1993) pp. 316-320, A.M. Ferroni, Concordia, aedes",
        "Lanciani FUR pl. 22",
        "Claridge Rome (2010) pp. 81-82",
        "Vitruvius De Architectura 3.3.5, 4.7",
        "C. Gasparri, Aedes Concordiae Augustae (1979)",
      ],
      districtTag: "Forum Romanum",
      audit: {
        passed: true,
        auditedBy: "critic-c01",
        vertexCount: 9433,
        triangleCount: 4611,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Relocated Cn. Flavius's 304 BCE bronze votive stele cleanly along the north parotid pier away from the front parotid statue and seated rear moss cushions on the exposed travertine/tufa base plinth ledge.",
      },
    },
    build: buildTempleConcordRepublic,
  },
  {
    meta: {
      id: "monument:rome:a-temple-concord",
      title: "Temple of Concordia Augusta",
      latinName: "Aedes Concordiae Augustae",
      category: "monument",
      culture: "roman",
      eraSpan: [10, 1450],
      landmarkIds: ["a-temple-concord"],
      dimensionsM: [45, 42, 22],
      materials: [
        "Luna (Carrara) marble",
        "Porta Santa & Giallo Antico polychrome marbles",
        "Cipollino marble",
        "Lapis Tiburtinus (travertine) & opus caementicium",
        "Gilt bronze & kiln terracotta roof tiles",
      ],
      tinyGladeDetails: [
        "Bespoke Tiberian T-shaped transverse cella (cella oblonga) with lateral gable roof & gallery windows",
        "Projecting hexastyle Corinthian Luna marble pronaos flanked by podium wing statues of Mercury & Hercules",
        "In-situ Porta Santa marble threshold inlaid with a gilt-bronze caduceus",
        "Tiberian coin sculptural triad (Concordia Augusta flanked by Pax & Salus) on the front pediment apex",
        "Intersecting 6-swatch sagging kiln terracotta roofs with Tiberian console-modillions, moss cushions & ivy",
      ],
      historicalSources: [
        "Platner-Ashby (1929) pp. 138-140, s.v. Concordia, Aedes",
        "LTUR I (1993) pp. 316-320, A.M. Ferroni, Concordia, aedes",
        "Lanciani FUR pl. 22",
        "Claridge Rome (2010) pp. 81-83",
        "Vitruvius De Architectura 4.8.4 (aedes oblongae)",
        "Cassius Dio 55.8.2, 56.25.1; Pliny NH 34.73-90, 36.196; RIC I² Tiberius 55/61/67",
      ],
      districtTag: "Forum Romanum",
      audit: {
        passed: true,
        auditedBy: "critic-c01",
        vertexCount: 13028,
        triangleCount: 6418,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Verified Tiberian transverse cella oblonga T-plan, Porta Santa caduceus threshold, and coin-attested triad; unburied rear moss cushions onto the rear plinth shelf and grounded front stair-cheek moss at y.",
      },
    },
    build: buildTempleConcordiaAugusta,
  },
  {
    meta: {
      id: "monument:rome:a-temple-vespasian",
      title: "Temple of Vespasian and Titus",
      latinName: "Aedes Divi Vespasiani et Divi Titi",
      category: "monument",
      culture: "roman",
      eraSpan: [87, 2100],
      landmarkIds: ["a-temple-vespasian"],
      dimensionsM: [33, 22, 22],
      materials: [
        "Luna (Carrara) marble",
        "Lapis Tiburtinus (travertine)",
        "Lapis Gabinus / peperino rear Tabularium abutment",
        "Giallo Antico marble & gilt bronze",
        "Kiln terracotta roof tiles",
      ],
      tinyGladeDetails: [
        "Hexastyle prostyle Corinthian porch with 6 projecting column pedestals & steps rising between the columns",
        "Peperino rear cella abutment wall sealing the Tabularium gallery & engaged Corinthian flank pilasters",
        "Sculpted Flavian instrumenta sacrificii frieze of alternating bucrania skulls & priestly vessels",
        "Severan gilt-bronze dedicatory architrave band (CIL VI 938: RESTITVERVNT) & apex imperial quadriga",
        "Sagging 6-swatch kiln terracotta gable roof with antefixes, shaded Capitoline moss cushions & ivy",
      ],
      historicalSources: [
        "Platner-Ashby (1929) p. 556, s.v. Vespasianus, Divus, Templum",
        "LTUR V (1999) pp. 124-125, S. De Angeli, Vespasianus, Divus, Templum",
        "Lanciani FUR pl. 22",
        "Claridge Rome (2010) pp. 83-85",
        "S. De Angeli, Templum Divi Vespasiani (1992); CIL VI 938 = ILS 255",
      ],
      districtTag: "Forum Romanum",
      audit: {
        passed: true,
        auditedBy: "critic-c01",
        vertexCount: 9777,
        triangleCount: 4801,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Verified iconic inter-columnar Clivus Capitolinus stairs, Flavian bucrania frieze, and Severan CIL VI 938 band; moved rear Capitoline moss cushions out onto the exposed base-plinth shelf.",
      },
    },
    build: buildTempleVespasianAndTitus,
  },
  {
    meta: {
      id: "monument:rome:a-dei-consentes",
      title: "Porticus Deorum Consentium",
      latinName: "Porticus Deorum Consentium",
      category: "monument",
      culture: "roman",
      eraSpan: [85, 2100],
      landmarkIds: ["a-dei-consentes"],
      dimensionsM: [35, 12, 8],
      materials: [
        "Carystian cipollino green-veined marble",
        "Opus testaceum Roman brick",
        "Luna (Carrara) marble & Lapis Tiburtinus (travertine)",
        "Gilt bronze statuary & kiln terracotta roof tiles",
      ],
      tinyGladeDetails: [
        "Lower vaulted opus testaceum brick tabernae substructure & marble-paved trapezoidal Clivus forecourt",
        "Obtuse-angled two-wing colonnade (7 + 5 = 12 fluted cipollino Corinthian columns) with mitered brick elbow",
        "Eight brick shrine cellae housing 6 pairs (12 gilded simulacra) of the Olympian Dei Consentes",
        "Vettius Agorius Praetextatus's 367 CE inscribed marble entablature (CIL VI 102) & votive forecourt altar",
        "Intersecting 6-swatch sagging kiln terracotta roofs, bell-conical valley cap, Capitoline cypress, moss & ivy",
      ],
      historicalSources: [
        "Platner-Ashby (1929) pp. 421-422, s.v. Porticus Deorum Consentium",
        "LTUR II (1995) pp. 9-10, G. Nieddu, Dei Consentes, Aedes, Porticus",
        "Lanciani FUR pl. 22",
        "Claridge Rome (2010) pp. 85-86",
        "G. Nieddu, Il portico degli Dei Consenti (1986); Varro Rust. 1.1.4; CIL VI 102 = ILS 4003",
      ],
      districtTag: "Forum Romanum",
      audit: {
        passed: true,
        auditedBy: "critic-c01",
        vertexCount: 11394,
        triangleCount: 5466,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Verified obtuse-angled two-wing cipollino portico (12 columns, 12 gilded gods) and WIDE_FRONT orientation; clamped lower brick tabernae arcade springings against inversion and capped rear cliff ivy to cliff height.",
      },
    },
    build: buildPorticusDeorumConsentium,
  },
];
