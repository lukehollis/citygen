// Central Tiny Glade Art Database — Rome Monument Shard M22
// Bespoke historical & archaeological 3D blueprints for Regio XI (Circus Maximus) & Regio XIII (Aventine):
//   1. `a2-arch-titus-circus` — Arch of Titus in the Circus Maximus (Arcus Titi in Circo Maximo, 81 CE)
//   2. `a2-ceres`             — Temple of Ceres, Liber and Libera (Aedes Cereris, Liberi Liberaeque, 493 BCE / 17 CE)
//   3. `a2-diana-aventine`    — Temple of Diana on the Aventine (Aedes Dianae Aventinensis, c. 540 BCE / c. 36 BCE)

import {
  TG_ROMAN_PALETTE,
  TG_SURF,
  TgCityKit,
} from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { mix, shade, type Solid } from "@/worlds/cities/engine/solids";

/**
 * Helper: Sculpted classical pediment end-frame (recessed tympanum shadow panel + corner & apex acroteria)
 * paired with `TgCityKit.saggingGableRoof` so Roman temples combine authentic classical pediments with
 * Tiny Glade's 6-swatch sagging kiln-terracotta roofs and lateral antefixes.
 */
function addPedimentTrimAndAcroteria(
  k: TgCityKit,
  uFront: number,
  uBack: number,
  vCenter: number,
  eaveY: number,
  spanW: number,
  roofH: number,
  stoneColor: string,
  reliefColor: string,
  acroteriaColor: string
): void {
  const tympW = Math.max(1.2, spanW * 0.52);
  const tympH = Math.max(0.35, roofH * 0.46);
  for (const [uFace, dir] of [
    [uFront, 1],
    [uBack, -1],
  ] as const) {
    // Recessed tympanum relief block & raking cornice shadow trim
    k.box(
      uFace + dir * 0.14,
      vCenter,
      eaveY + 0.12,
      0.24,
      tympW,
      tympH,
      shade(stoneColor, 0.93),
      TG_SURF.grandAshlar,
      undefined,
      0,
      true
    );
    // Central sculptural relief group inside the tympanum
    const nFig = 3;
    for (let i = 0; i < nFig; i++) {
      const t = (i / Math.max(1, nFig - 1)) * 2 - 1;
      const fv = vCenter + t * tympW * 0.28;
      const fh = tympH * (0.86 - Math.abs(t) * 0.34);
      k.cyl(
        uFace + dir * 0.28,
        fv,
        eaveY + 0.16,
        Math.max(0.14, fh * 0.22),
        Math.max(0.24, fh),
        i === 1 ? acroteriaColor : reliefColor,
        7,
        Math.max(0.08, fh * 0.14),
        undefined,
        undefined,
        true
      );
    }
    // Lateral corner acroteria pedestals + palmette finials
    for (const sv of [-1, 1]) {
      const av = vCenter + sv * (spanW * 0.48);
      k.box(
        uFace,
        av,
        eaveY,
        0.56,
        0.56,
        0.44,
        stoneColor,
        TG_SURF.travertineAshlar,
        undefined,
        0,
        true
      );
      k.cyl(
        uFace,
        av,
        eaveY + 0.44,
        0.24,
        0.88,
        acroteriaColor,
        6,
        0.07,
        undefined,
        undefined,
        true
      );
    }
  }
}

// ---------------------------------------------------------------------------------------------------
// 1. Arch of Titus in the Circus Maximus (`a2-arch-titus-circus`)
//    Set into the apex of the Circus Maximus sphendone; triple-fornix Luna marble triumphal arch
//    dedicated in 81 CE (CIL VI 944, Forma Urbis Romae pl. XXXII, 2015 Capitolina excavations).
//    Orientation: `triumphal_arch` is WIDE_FRONT — broad 3-bay facade along `u` (`L`), passages
//    running along `v` (`W`) facing `+v` (outer triumphal approach) and `-v` (Circus arena).
// ---------------------------------------------------------------------------------------------------

function buildArchOfTitusCircus(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;

  const spanL = Math.max(8.0, L * 0.92);
  const paveW = Math.max(6.0, W * 0.92);
  const totalH = Math.max(10.0, H);

  const marble = ctx.marble || TG_ROMAN_PALETTE.carraraMarble;
  const travertine = TG_ROMAN_PALETTE.travertine;
  const cipollino = TG_ROMAN_PALETTE.cipollino;
  const giallo = TG_ROMAN_PALETTE.gialloAntico;
  const gilt = TG_ROMAN_PALETTE.giltBronze;
  const bronze = TG_ROMAN_PALETTE.agedBronze;

  // Arch pier depth (`archD`) leaves paved pompa circensis aprons on +v and -v inside [-W/2, +W/2]
  const archD = Math.min(paveW * 0.58, Math.max(4.2, spanL * 0.44));
  const plinthH = Math.max(0.55, totalH * 0.045);
  const bodyH = Math.max(5.2, totalH * 0.545);
  const entH = Math.max(1.05, totalH * 0.085);
  const atticH = Math.max(2.1, totalH * 0.215);

  // 1. Via Triumphalis basalt roadway & travertine foundation thresholds grounded at `y`
  k.box(
    0,
    0,
    y,
    spanL * 0.88,
    paveW,
    0.22,
    TG_ROMAN_PALETTE.silexBasalt,
    TG_SURF.silexBasalt,
    TG_SURF.silexBasalt
  );
  // Travertine curb borders along the pompa circensis approach
  for (const su of [-1, 1]) {
    k.box(
      su * (spanL * 0.46),
      0,
      y,
      spanL * 0.06,
      paveW * 0.96,
      0.34,
      travertine,
      TG_SURF.travertineAshlar,
      TG_SURF.marblePaving
    );
  }

  // 2. Flanking Circus Maximus sphendone ashlar wing-stubs anchoring the arch into the curved cavea
  const wingW = Math.max(0.9, (L * 0.96 - spanL * 0.86) * 0.5);
  const wingU = spanL * 0.43 + wingW * 0.45;
  const wingD = Math.max(2.6, archD * 0.76);
  const wingH = plinthH + bodyH * 0.58;
  for (const su of [-1, 1]) {
    k.quoinedWallBox(
      su * wingU,
      0,
      y,
      wingW,
      wingD,
      wingH,
      {
        wallColor: TG_ROMAN_PALETTE.travertineWarm,
        quoinColor: travertine,
        surf: TG_SURF.rusticAshlar,
        floors: 2,
        quoins: true,
      }
    );
    // Cozy weathered kiln-terracotta coping cap over each sphendone gallery junction
    k.saggingGableRoof(
      su * wingU,
      0,
      y + wingH,
      wingW,
      wingD * 0.92,
      Math.max(0.42, wingD * 0.14),
      {
        roofColor: k.pickKilnTile(),
        gableWallColor: travertine,
        eaveOverhang: 0.16,
        segments: 1,
        antefixes: false,
      }
    );
  }

  // 3. Triple-fornix (3-bay) Luna marble main arch body
  const bodyY = y + plinthH;
  const mainSpan = spanL * 0.86;
  const centerBayW = mainSpan * 0.44;
  const sideBayW = (mainSpan - centerBayW) * 0.5;
  const sideCenterU = centerBayW * 0.5 + sideBayW * 0.5;

  // Passage opening dimensions computed first so all 4 piers, plinths & columns align dead-center on solid masonry
  const centerOpenW = Math.min(centerBayW * 0.62, (bodyH - 1.1) * 1.35);
  const centerSpringH = Math.max(
    1.2,
    Math.min(bodyH * 0.54, bodyH - centerOpenW * 0.5 - 0.5)
  );
  const sideArchH = bodyH * 0.65;
  const sideOpenW = Math.min(sideBayW * 0.54, (sideArchH - 0.9) * 1.35);
  const sideSpringH = Math.max(
    0.9,
    Math.min(sideArchH * 0.55, sideArchH - sideOpenW * 0.5 - 0.45)
  );

  // Molded pier base plinths under the 4 solid piers (leaving all 3 basalt roadways 100% clear!)
  const outerPierW = Math.max(0.45, mainSpan * 0.5 - (sideCenterU + sideOpenW * 0.5));
  const outerPierU = sideCenterU + sideOpenW * 0.5 + outerPierW * 0.5;
  const innerPierW = Math.max(0.55, sideCenterU - sideOpenW * 0.5 - centerOpenW * 0.5);
  const innerPierU = centerOpenW * 0.5 + innerPierW * 0.5;
  const pierWidths = [outerPierW, innerPierW, innerPierW, outerPierW];
  const pierUs = [-outerPierU, -innerPierU, innerPierU, outerPierU];
  for (let i = 0; i < 4; i++) {
    k.box(
      pierUs[i],
      0,
      y,
      Math.max(0.4, pierWidths[i] - 0.04),
      archD + 0.44,
      plinthH,
      travertine,
      TG_SURF.grandAshlar,
      TG_SURF.marblePaving
    );
  }

  // Central triumphal passage (fornix medius)
  k.arcade(
    0,
    0,
    bodyY,
    centerBayW,
    archD,
    bodyH,
    1,
    centerOpenW,
    centerSpringH,
    marble,
    0,
    TG_SURF.grandAshlar
  );

  // Sculpted Victory keystone console & Winged Victory spandrel medallions on both facades
  for (const sv of [-1, 1]) {
    const faceV = sv * (archD * 0.5 + 0.08);
    k.box(
      0,
      faceV,
      bodyY + centerSpringH + centerOpenW * 0.44,
      0.58,
      0.28,
      0.86,
      shade(marble, 1.04),
      TG_SURF.grandAshlar,
      undefined,
      0,
      true
    );
    for (const su of [-1, 1]) {
      k.box(
        su * (centerOpenW * 0.38),
        faceV,
        bodyY + centerSpringH + centerOpenW * 0.28,
        0.64,
        0.18,
        0.72,
        giallo,
        undefined,
        undefined,
        0,
        true
      );
    }
  }

  // Flanking lower side passages + Judaean spoils over-arch relief panels
  for (const su of [-1, 1]) {
    const bu = su * sideCenterU;
    k.arcade(
      bu,
      0,
      bodyY,
      sideBayW,
      archD,
      sideArchH,
      1,
      sideOpenW,
      sideSpringH,
      marble,
      0,
      TG_SURF.grandAshlar
    );
    // Upper ashlar spandrel wall above each lateral arch
    const upperY = bodyY + sideArchH;
    const upperH = bodyH - sideArchH;
    k.box(
      bu,
      0,
      upperY,
      sideBayW,
      archD,
      upperH,
      marble,
      TG_SURF.grandAshlar
    );
    // Impost stringcourse & framed triumphal relief panel on both facades
    k.box(
      bu,
      0,
      upperY - 0.14,
      sideBayW + 0.16,
      archD + 0.24,
      0.24,
      shade(marble, 1.03),
      TG_SURF.travertineAshlar,
      undefined,
      0,
      true
    );
    for (const sv of [-1, 1]) {
      const rv = sv * (archD * 0.5 + 0.09);
      k.box(
        bu,
        rv,
        upperY + upperH * 0.18,
        sideBayW * 0.64,
        0.2,
        upperH * 0.62,
        mix(marble, giallo, 0.38),
        TG_SURF.grandAshlar,
        undefined,
        0,
        true
      );
    }
  }

  // 4. Eight free-standing fluted Corinthian columns on sculpted pedestals (4 outer +v, 4 inner -v)
  const colProj = Math.min(0.82, Math.max(0.42, (paveW - archD) * 0.24));
  const pedH = bodyH * 0.25;
  const colH = bodyH * 0.75;
  const colR = Math.min(0.46, Math.max(0.24, mainSpan * 0.024));
  const pedW = colR * 2.75;

  for (const sv of [-1, 1]) {
    const cv = sv * (archD * 0.5 + colProj);
    for (let i = 0; i < 4; i++) {
      const cu = pierUs[i];
      // Pedestal base, sculpted relief die, and cap molding
      k.box(
        cu,
        cv,
        y,
        pedW * 1.12,
        pedW * 1.12,
        plinthH + pedH * 0.18,
        travertine,
        TG_SURF.travertineAshlar
      );
      k.box(
        cu,
        cv,
        y + plinthH + pedH * 0.18,
        pedW * 0.94,
        pedW * 0.94,
        pedH * 0.66,
        marble,
        TG_SURF.grandAshlar
      );
      k.box(
        cu,
        cv,
        y + plinthH + pedH * 0.84,
        pedW * 1.14,
        pedW * 1.14,
        pedH * 0.16,
        shade(marble, 1.04),
        TG_SURF.travertineAshlar
      );
      // Fluted Corinthian column shaft (inner pair cipollino-tinted, outer pair Carrara marble)
      const shaftC = i === 1 || i === 2 ? mix(marble, cipollino, 0.32) : marble;
      k.col(
        cu,
        cv,
        bodyY + pedH,
        colR,
        colH,
        "corinthian",
        shaftC
      );
      // Projecting ressaut entablature block over each free-standing column
      k.box(
        cu,
        cv,
        bodyY + bodyH,
        pedW * 1.12,
        pedW * 1.16,
        entH,
        shade(marble, 1.03),
        TG_SURF.grandAshlar
      );
    }
  }

  // 5. Continuous main entablature (3-fascia architrave, pompa triumphalis frieze, dentil cornice)
  const entY = bodyY + bodyH;
  k.box(
    0,
    0,
    entY,
    mainSpan + 0.36,
    archD + 0.36,
    entH * 0.36,
    marble,
    TG_SURF.grandAshlar
  );
  k.box(
    0,
    0,
    entY + entH * 0.36,
    mainSpan + 0.44,
    archD + 0.44,
    entH * 0.34,
    mix(marble, giallo, 0.45),
    undefined,
    undefined
  );
  k.box(
    0,
    0,
    entY + entH * 0.7,
    mainSpan + 0.96,
    archD + 0.96,
    entH * 0.3,
    shade(marble, 1.05),
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );

  // 6. Monumental Attic Storey bearing the CIL VI 944 Senate dedication inscription
  const atticY = entY + entH;
  const atticW = mainSpan * 0.98;
  const atticD = archD * 0.94;
  k.quoinedWallBox(0, 0, atticY, atticW, atticD, atticH * 0.86, {
    wallColor: shade(marble, 0.99),
    quoinColor: travertine,
    surf: TG_SURF.grandAshlar,
    floors: 1,
    quoins: true,
  });
  // Attic crowning cornice & roof deck
  k.box(
    0,
    0,
    atticY + atticH * 0.86,
    atticW + 0.68,
    atticD + 0.68,
    atticH * 0.14,
    shade(marble, 1.04),
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );

  // Central tabula inscriptionis (CIL VI 944) with gilt-bronze frame & flanking attic pilasters
  for (const sv of [-1, 1]) {
    const av = sv * (atticD * 0.5 + 0.1);
    k.box(
      0,
      av,
      atticY + atticH * 0.14,
      centerBayW * 0.92,
      0.18,
      atticH * 0.6,
      gilt,
      undefined,
      undefined,
      0,
      true
    );
    k.box(
      0,
      av + sv * 0.05,
      atticY + atticH * 0.18,
      centerBayW * 0.86,
      0.14,
      atticH * 0.52,
      "#ebe3d1",
      TG_SURF.grandAshlar,
      undefined,
      0,
      true
    );
    for (const pu of pierUs) {
      k.box(
        pu,
        av,
        atticY + 0.06,
        colR * 2.1,
        0.22,
        atticH * 0.8,
        shade(marble, 1.02),
        TG_SURF.grandAshlar,
        undefined,
        0,
        true
      );
    }
  }

  // 7. Crowning gilt-bronze triumphal Quadriga of Titus (turned +PI/2 to face +v!) & lateral trophies
  const roofTopY = atticY + atticH;
  const quadScale = Math.min(3.5, Math.max(2.1, mainSpan * 0.21));
  k.box(
    0,
    0,
    roofTopY,
    quadScale * 1.55,
    quadScale * 1.05,
    0.48,
    travertine,
    TG_SURF.grandAshlar
  );
  k.quadriga(0, 0, roofTopY + 0.48, quadScale, Math.PI / 2, gilt);

  // Flanking bronze tropaea & equestrian/standing Victories over the outer piers
  const sideStatH = Math.min(2.6, Math.max(1.5, totalH * 0.12));
  for (const su of [-1, 1]) {
    k.statue(
      su * (mainSpan * 0.38),
      0,
      roofTopY,
      sideStatH,
      bronze,
      false,
      true
    );
  }

  // 8. Cozy Tiny Glade weathering: bryophyte moss cushions on exposed wing foot & eaves lip + Hedera ivy
  k.mossCushions(-wingU, -wingD * 0.5 - 0.22, y + 0.05, wingW * 0.7, 0.22, 4, 0.26);
  k.mossCushions(wingU, wingD * 0.48, y + wingH + 0.04, wingW * 0.65, 0.2, 3, 0.24);
  k.climbingIvy(
    -wingU,
    -wingD * 0.5,
    y + 0.25,
    Math.max(2.0, wingH * 0.78),
    -Math.PI / 2
  );

  return k.out;
}

// ---------------------------------------------------------------------------------------------------
// 2. Temple of Ceres, Liber and Libera (`a2-ceres`)
//    Dedicated 493 BCE, restored by Augustus & Tiberius (17 CE) at the foot of the Aventine by the
//    Circus Maximus carceres. Vitruvius' canonical `araeostylos` Etrusco-Italic Tuscan temple
//    (De Arch. 3.3.5 & 4.7): high tufa podium, 4 wide-spaced Tuscan columns, heavy oak architraves,
//    tripartite cella for the Aventine Triad, polychrome terracotta plaques by Damophilos & Gorgasos,
//    and gilt/terracotta fastigium sculptures. Faces `+u`.
// ---------------------------------------------------------------------------------------------------

function buildTempleOfCeres(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;

  // Keep sacred precinct terrace, podium, rear cypresses & wide Tuscan eaves inside [-L/2, +L/2] x [-W/2, +W/2]
  const effL = Math.max(12.0, L * 0.84);
  const effW = Math.max(10.0, W * 0.86);
  const effH = Math.max(9.0, H);

  const tufa = TG_ROMAN_PALETTE.anisTufa;
  const peperino = TG_ROMAN_PALETTE.peperino;
  const stucco = TG_ROMAN_PALETTE.limewashOchre;
  const cream = TG_ROMAN_PALETTE.limewashCream;
  const pompRed = TG_ROMAN_PALETTE.pompeianRed;
  const pompOchre = TG_ROMAN_PALETTE.pompeianOchre;
  const oak = TG_ROMAN_PALETTE.agedOak;
  const gilt = TG_ROMAN_PALETTE.giltBronze;
  const bronze = TG_ROMAN_PALETTE.agedBronze;

  // Grounded Aventine plebeian sanctuary precinct paving apron
  k.box(
    0,
    0,
    y,
    L * 0.96,
    W * 0.96,
    0.16,
    shade(peperino, 1.04),
    TG_SURF.travertineAshlar,
    TG_SURF.cobbleCourt
  );

  // 1. High archaic Anio/Grotta Oscura tufa podium with frontal stairs & aedilician bronze statues
  const podH = Math.max(2.5, effH * 0.21);
  const { topY, stairDepth } = k.steppedPodium(0, 0, y, effL, effW, podH, {
    stoneColor: tufa,
    marbleColor: mix(peperino, TG_ROMAN_PALETTE.travertine, 0.55),
    frontStairs: true,
    stairWidthFrac: 0.66,
    parotidStatues: true,
  });

  // Peperino torus base molding along podium flanks
  k.box(
    -stairDepth * 0.5,
    0,
    y + podH * 0.16,
    effL - stairDepth + 0.32,
    effW + 0.28,
    0.26,
    peperino,
    TG_SURF.rusticAshlar,
    undefined,
    0,
    true
  );

  // 2. Vitruvian Tuscan layout (De Arch. 4.7.1-2): deep pronaos + tripartite cella (3:4:3 width ratio)
  const superH = Math.max(5.5, effH - podH);
  const colH = superH * 0.55;
  const entH = superH * 0.15;
  const roofH = superH * 0.30;

  const uBack = -effL * 0.5 + 0.35;
  const uFront = effL * 0.5 - stairDepth - 0.25;
  const platL = Math.max(6.5, uFront - uBack);
  const cellaL = platL * 0.56;
  const pronaosL = platL - cellaL;
  const cellaCenterU = uBack + cellaL * 0.5;
  const cellaFrontU = uBack + cellaL;
  const cellaW = effW * 0.92;

  // Main tripartite cella block with tufa corner quoins & Pompeian red painted mural dado (Damophilos & Gorgasos)
  k.quoinedWallBox(cellaCenterU, 0, topY, cellaL, cellaW, colH, {
    wallColor: stucco,
    quoinColor: shade(tufa, 0.94),
    dadoColor: pompRed,
    surf: TG_SURF.grandAshlar,
    floors: 1,
    quoins: true,
  });

  // Four projecting tufa antae / partition wall piers dividing the 3 sanctuaries (Liber, Ceres, Libera)
  const wallVs = [
    -cellaW * 0.48,
    -cellaW * 0.18,
    cellaW * 0.18,
    cellaW * 0.48,
  ];
  for (const wv of wallVs) {
    k.box(
      cellaFrontU + 0.22,
      wv,
      topY,
      0.56,
      Math.max(0.42, cellaW * 0.045),
      colH,
      tufa,
      TG_SURF.travertineAshlar
    );
  }

  // Three bronze-mounted sanctuary portals (central grand doorway of Ceres + flanking Liber & Libera portals)
  const portals: { v: number; w: number; h: number; labelTone: string }[] = [
    { v: 0, w: cellaW * 0.19, h: colH * 0.72, labelTone: gilt },
    { v: -cellaW * 0.33, w: cellaW * 0.13, h: colH * 0.60, labelTone: pompOchre },
    { v: cellaW * 0.33, w: cellaW * 0.13, h: colH * 0.60, labelTone: pompOchre },
  ];
  for (const pt of portals) {
    // Peperino molded door frame & lintel hood
    k.box(
      cellaFrontU + 0.14,
      pt.v,
      topY,
      0.32,
      pt.w + 0.68,
      pt.h + 0.46,
      peperino,
      TG_SURF.travertineAshlar
    );
    k.box(
      cellaFrontU + 0.24,
      pt.v,
      topY + pt.h + 0.34,
      0.48,
      pt.w + 1.05,
      0.32,
      shade(tufa, 1.05),
      TG_SURF.travertineAshlar
    );
    // Studded aged-oak & bronze double sanctuary doors
    k.box(
      cellaFrontU + 0.24,
      pt.v,
      topY + 0.08,
      0.2,
      pt.w,
      pt.h,
      TG_ROMAN_PALETTE.darkTimber,
      TG_SURF.timberGrain
    );
    // Framed Greek polychrome terracotta plaque (Pliny NH 35.154) above each cella portal
    if (colH - pt.h > 1.05) {
      k.box(
        cellaFrontU + 0.18,
        pt.v,
        topY + pt.h + 0.78,
        0.22,
        pt.w * 0.92,
        Math.min(0.95, (colH - pt.h) * 0.48),
        pt.labelTone,
        undefined,
        undefined,
        0,
        true
      );
    }
  }

  // 3. Vitruvian Areostyle Tuscan Colonnade (`columns: 4` across front aligned with the 4 cella walls + 2 inner columns)
  const colR = Math.min(0.62, Math.max(0.32, cellaW * 0.028));
  const frontColU = uFront - colR * 1.3;
  for (const cv of wallVs) {
    k.col(frontColU, cv, topY, colR, colH, "tuscan", cream, pompRed);
  }
  // Inner pair of Tuscan columns mid-pronaos aligned with inner cella partition walls (Vitruvius 4.7.3)
  const midPronaosU = cellaFrontU + pronaosL * 0.52;
  for (const cv of [wallVs[1], wallVs[2]]) {
    k.col(midPronaosU, cv, topY, colR * 0.95, colH, "tuscan", cream, pompRed);
  }
  // Outer lateral flank Tuscan columns mid-pronaos for balanced deep-porch support
  for (const cv of [wallVs[0], wallVs[3]]) {
    k.col(midPronaosU, cv, topY, colR * 0.95, colH, "tuscan", cream, pompRed);
  }

  // 4. Heavy Oak Timber Architraves (`trabes compactiles`, Vitruvius 3.3.5) & Polychrome Terracotta Revetment Frieze
  const entY = topY + colH;
  const roofSpanU = platL + 0.4;
  const roofCenterU = (uBack + uFront) * 0.5;
  const roofSpanV = cellaW + 0.35;

  // Massive coupled oak architrave beams spanning the wide areostyle bays
  k.box(
    roofCenterU,
    0,
    entY,
    roofSpanU,
    roofSpanV,
    entH * 0.42,
    oak,
    TG_SURF.timberGrain
  );
  // Terracotta revetment frieze (ochre ground with alternating madder-red & kiln-terracotta relief plaques)
  k.box(
    roofCenterU,
    0,
    entY + entH * 0.42,
    roofSpanU + 0.24,
    roofSpanV + 0.24,
    entH * 0.34,
    pompOchre
  );
  const nPlaques = Math.max(5, Math.min(12, Math.round(roofSpanV / 2.1)));
  for (let i = 0; i < nPlaques; i++) {
    const pv =
      -roofSpanV * 0.44 +
      (roofSpanV * 0.88 * i) / Math.max(1, nPlaques - 1);
    k.box(
      roofCenterU + roofSpanU * 0.5 + 0.14,
      pv,
      entY + entH * 0.46,
      0.16,
      0.72,
      entH * 0.26,
      i % 2 === 0 ? pompRed : TG_ROMAN_PALETTE.kilnTiles[0],
      undefined,
      undefined,
      0,
      true
    );
  }
  // Wide projecting Tuscan mutule & terracotta sima cornice
  k.box(
    roofCenterU,
    0,
    entY + entH * 0.76,
    roofSpanU + 0.86,
    roofSpanV + 0.86,
    entH * 0.24,
    TG_ROMAN_PALETTE.kilnTiles[1],
    TG_SURF.terracottaRoof
  );

  // 5. Barycephalous Sagging 6-Swatch Kiln Terracotta Gable Roof + Fastigium Sculptures (Vitruvius 3.3.5)
  const eaveY = entY + entH;
  const overhang = Math.min(0.55, W * 0.024);
  k.saggingGableRoof(roofCenterU, 0, eaveY, roofSpanU, roofSpanV, roofH, {
    roofColor: ctx.roof || TG_ROMAN_PALETTE.kilnTiles[2],
    gableWallColor: stucco,
    sagAmount: Math.min(0.25, roofH * 0.085),
    eaveOverhang: overhang,
    segments: 3,
    antefixes: true,
  });

  addPedimentTrimAndAcroteria(
    k,
    roofCenterU + roofSpanU * 0.5 + overhang * 0.7,
    roofCenterU - roofSpanU * 0.5 - overhang * 0.7,
    0,
    eaveY,
    roofSpanV + overhang * 1.4,
    roofH,
    tufa,
    pompRed,
    gilt
  );

  // Gilt-bronze / terracotta central fastigium statue of Ceres with grain torch at the +u apex
  k.statue(
    roofCenterU + roofSpanU * 0.5 + 0.15,
    0,
    eaveY + roofH * 0.9,
    Math.min(2.8, effW * 0.12),
    gilt,
    false,
    false
  );

  // 6. Plebeian archive stelae on pronaos edge, moss cushions & climbing ivy on archaic tufa rear wall
  for (const sv of [-1, 1]) {
    k.box(
      frontColU - 1.1,
      sv * (cellaW * 0.31),
      topY,
      0.46,
      0.64,
      1.35,
      bronze,
      undefined,
      undefined,
      0,
      true
    );
  }
  k.mossCushions(-effL * 0.5 - 0.45, -effW * 0.36, y + 0.18, 0.5, 1.8, 4, 0.32);
  k.mossCushions(1.2, effW * 0.44, y + podH + 0.04, 2.2, 0.4, 4, 0.28);
  k.climbingIvy(
    -effL * 0.5 - 0.02,
    effW * 0.22,
    y + 0.25,
    Math.max(2.2, podH * 0.85),
    Math.PI
  );

  // Sacred Aventine cypresses in the clear rear precinct apron behind the tufa podium
  const cypU = -L * 0.455;
  const cypV = W * 0.42;
  for (const sv of [-1, 1]) {
    k.cypress(cypU, sv * cypV, y + 0.16, Math.min(8.4, effH * 0.48));
  }

  return k.out;
}

// ---------------------------------------------------------------------------------------------------
// 3. Temple of Diana on the Aventine (`a2-diana-aventine`)
//    Founded c. 540 BCE by King Servius Tullius as the federal Latin League sanctuary modeled on the
//    Ionic Artemision of Ephesus (Livy 1.45; Dion. Hal. 4.26); rebuilt under Augustus by L. Cornificius
//    (Suetonius Aug. 29.5) as an octastyle (`columns: 8`) dipteral (double-colonnaded) Ionic temple,
//    attested on the Severan Marble Plan (Forma Urbis Romae pl. XXXI, fr. 21-22). Faces `+u`.
// ---------------------------------------------------------------------------------------------------

function buildTempleOfDianaAventine(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;

  const effL = Math.max(16.0, L * 0.84);
  const effW = Math.max(11.0, W * 0.86);
  const effH = Math.max(10.0, H);

  const tufa = TG_ROMAN_PALETTE.anisTufa;
  const travertine = TG_ROMAN_PALETTE.travertine;
  const travWarm = TG_ROMAN_PALETTE.travertineWarm;
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const giallo = TG_ROMAN_PALETTE.gialloAntico;
  const gilt = TG_ROMAN_PALETTE.giltBronze;
  const bronze = TG_ROMAN_PALETTE.agedBronze;

  // Sacred lucus Dianae travertine-bordered sanctuary esplanade grounded at `y`
  k.box(
    0,
    0,
    y,
    L * 0.96,
    W * 0.96,
    0.16,
    travWarm,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );

  // 1. Stepped Servian tufa-core & Augustan travertine-faced podium with monumental frontal stairs
  const podH = Math.max(2.5, effH * 0.19);
  const { topY, stairDepth } = k.steppedPodium(0, 0, y, effL, effW, podH, {
    stoneColor: mix(tufa, travertine, 0.48),
    marbleColor: marble,
    frontStairs: true,
    stairWidthFrac: 0.72,
    parotidStatues: true,
  });

  // Visible archaic Servian Grotta Oscura tufa rusticated foundation band around lower podium die
  k.box(
    -stairDepth * 0.5,
    0,
    y + podH * 0.18,
    effL - stairDepth + 0.16,
    effW + 0.14,
    podH * 0.34,
    shade(tufa, 0.93),
    TG_SURF.rusticAshlar
  );

  // 2. Octastyle (`8` columns) Double-Colonnaded (`dipteros`) Ionic Peristyle (FUR pl. XXXI, fr. 21)
  const superH = Math.max(6.0, effH - podH);
  const colH = superH * 0.58;
  const entH = superH * 0.14;
  const roofH = superH * 0.28;

  const uBack = -effL * 0.5 + 0.45;
  const uFront = effL * 0.5 - stairDepth - 0.3;

  const nFront = Math.max(6, Math.min(10, ctx.lm?.columns ?? 8));
  const vOuter = effW * 0.45;
  const spV = (vOuter * 2) / Math.max(1, nFront - 1);
  const colR = Math.min(0.52, Math.max(0.24, spV * 0.165));

  const uOuter0 = uBack + colR * 1.25;
  const uOuter1 = uFront - colR * 1.25;
  const outerSpanU = Math.max(4.0, uOuter1 - uOuter0);
  const nFlank = Math.max(
    8,
    Math.min(15, Math.round(outerSpanU / Math.max(1.8, spV)) + 1)
  );
  const stepU = outerSpanU / Math.max(1, nFlank - 1);

  // Outer Ionic colonnade ring (8 front, 8 rear, and lateral flank rows without corner duplication)
  k.colRow(uOuter1, -vOuter, uOuter1, vOuter, nFront, topY, colH, colR, "ionic", marble);
  k.colRow(uOuter0, -vOuter, uOuter0, vOuter, nFront, topY, colH, colR, "ionic", marble);
  if (nFlank > 2) {
    for (const sv of [-1, 1]) {
      k.colRow(
        uOuter0 + stepU,
        sv * vOuter,
        uOuter1 - stepU,
        sv * vOuter,
        nFlank - 2,
        topY,
        colH,
        colR,
        "ionic",
        marble
      );
    }
  }

  // Inner second Ionic colonnade ring (Augustan dipteral gallery surrounding the cella)
  const nInnerFront = Math.max(4, nFront - 2);
  const vInner = Math.max(colR * 3.5, vOuter - spV);
  const uInner0 = uOuter0 + stepU;
  const uInner1 = uOuter1 - stepU;
  if (uInner1 - uInner0 > stepU * 1.6) {
    const colInnerC = mix(marble, travWarm, 0.25);
    k.colRow(
      uInner1,
      -vInner,
      uInner1,
      vInner,
      nInnerFront,
      topY,
      colH,
      colR * 0.94,
      "ionic",
      colInnerC
    );
    k.colRow(
      uInner0,
      -vInner,
      uInner0,
      vInner,
      nInnerFront,
      topY,
      colH,
      colR * 0.94,
      "ionic",
      colInnerC
    );
    const nInnerFlank = Math.max(2, nFlank - 4);
    if (nInnerFlank > 2) {
      for (const sv of [-1, 1]) {
        k.colRow(
          uInner0 + stepU,
          sv * vInner,
          uInner1 - stepU,
          sv * vInner,
          nInnerFlank - 2,
          topY,
          colH,
          colR * 0.92,
          "ionic",
          colInnerC
        );
      }
    }
  }

  // 3. Quoined Tufa & Travertine Cella inside the double colonnade + Sabine Bucranium Trophy Portal
  const cellaCenterU = (uOuter0 + uOuter1) * 0.5;
  const cellaL = Math.max(4.5, outerSpanU - stepU * 4.2);
  const cellaW = Math.max(3.6, (vInner - colR * 2.3) * 2);

  k.quoinedWallBox(cellaCenterU, 0, topY, cellaL, cellaW, colH, {
    wallColor: mix(tufa, travWarm, 0.55),
    quoinColor: travertine,
    dadoColor: shade(giallo, 0.92),
    surf: TG_SURF.grandAshlar,
    floors: 1,
    quoins: true,
  });

  // Monumental marble-framed bronze sanctuary portal + gilded Sabine heifer horns above lintel (Livy 1.45)
  const cellaFrontU = cellaCenterU + cellaL * 0.5;
  const doorW = Math.min(3.8, cellaW * 0.36);
  const doorH = colH * 0.68;
  k.box(
    cellaFrontU + 0.16,
    0,
    topY,
    0.34,
    doorW + 0.85,
    doorH + 0.55,
    marble,
    TG_SURF.grandAshlar
  );
  k.box(
    cellaFrontU + 0.28,
    0,
    topY + doorH + 0.42,
    0.52,
    doorW + 1.3,
    0.36,
    shade(marble, 1.04),
    TG_SURF.travertineAshlar
  );
  k.box(
    cellaFrontU + 0.26,
    0,
    topY + 0.08,
    0.2,
    doorW,
    doorH,
    bronze,
    TG_SURF.metalDome
  );
  // Gilded Sabine bucranium / stag-horn emblem mounted over the vestibule portal
  k.box(
    cellaFrontU + 0.32,
    0,
    topY + doorH + 0.92,
    0.22,
    0.52,
    0.58,
    gilt,
    undefined,
    undefined,
    0,
    true
  );
  for (const sv of [-1, 1]) {
    k.box(
      cellaFrontU + 0.34,
      sv * 0.68,
      topY + doorH + 1.12,
      0.18,
      0.92,
      0.22,
      gilt,
      undefined,
      undefined,
      sv * 0.28,
      true
    );
  }

  // Bronze stele of the Foedus Latinum / Lex Icilia on a marble cippus in the outer pronaos (Dion. Hal. 4.26)
  k.box(
    uOuter1 - stepU * 0.5,
    vInner * 0.42,
    topY,
    0.68,
    0.68,
    0.55,
    marble,
    TG_SURF.grandAshlar,
    undefined,
    0,
    true
  );
  k.box(
    uOuter1 - stepU * 0.5,
    vInner * 0.42,
    topY + 0.55,
    0.24,
    0.52,
    1.45,
    bronze,
    TG_SURF.metalDome,
    undefined,
    0,
    true
  );

  // 4. Three-Fascia Ionic Entablature, Zoophorus Stag Frieze & 6-Swatch Sagging Terracotta Roof
  const entY = topY + colH;
  const entSpanU = outerSpanU + colR * 2.5;
  const entSpanV = vOuter * 2 + colR * 2.5;

  k.box(
    cellaCenterU,
    0,
    entY,
    entSpanU,
    entSpanV,
    entH * 0.42,
    marble,
    TG_SURF.grandAshlar
  );
  k.box(
    cellaCenterU,
    0,
    entY + entH * 0.42,
    entSpanU + 0.18,
    entSpanV + 0.18,
    entH * 0.32,
    mix(marble, giallo, 0.42)
  );
  k.box(
    cellaCenterU,
    0,
    entY + entH * 0.74,
    entSpanU + 0.88,
    entSpanV + 0.88,
    entH * 0.26,
    shade(marble, 1.04),
    TG_SURF.travertineAshlar
  );

  const eaveY = entY + entH;
  const overhang = Math.min(0.45, W * 0.02);
  k.saggingGableRoof(cellaCenterU, 0, eaveY, entSpanU, entSpanV, roofH, {
    roofColor: ctx.roof || TG_ROMAN_PALETTE.kilnTiles[1],
    gableWallColor: marble,
    sagAmount: Math.min(0.28, roofH * 0.085),
    eaveOverhang: overhang,
    segments: 4,
    antefixes: true,
  });

  addPedimentTrimAndAcroteria(
    k,
    cellaCenterU + entSpanU * 0.5 + overhang * 0.7,
    cellaCenterU - entSpanU * 0.5 - overhang * 0.7,
    0,
    eaveY,
    entSpanV + overhang * 1.4,
    roofH,
    marble,
    giallo,
    gilt
  );

  // Crowning gilt-bronze Diana stag-chariot / huntress group at the +u pediment apex
  k.quadriga(
    cellaCenterU + entSpanU * 0.5 - 0.35,
    0,
    eaveY + roofH * 0.88,
    Math.min(2.6, effW * 0.115),
    0,
    gilt
  );

  // 5. Woodland lucus Dianae flora in the clear rear precinct apron & Tiny Glade micro-weathering
  for (const sv of [-1, 1]) {
    k.cypress(-L * 0.46, sv * (W * 0.42), y + 0.16, Math.min(8.8, effH * 0.5));
  }
  k.cypress(-L * 0.465, 0, y + 0.16, Math.min(9.6, effH * 0.54));
  k.mossCushions(-effL * 0.5 - 0.45, effW * 0.36, y + 0.18, 0.5, 1.4, 4, 0.32);
  k.mossCushions(
    cellaCenterU,
    -effW * 0.44,
    y + podH + 0.04,
    3.0,
    0.6,
    5,
    0.32
  );
  k.climbingIvy(
    -effL * 0.5,
    -effW * 0.22,
    y + 0.28,
    Math.max(2.2, podH * 0.88),
    Math.PI
  );

  return k.out;
}

// ---------------------------------------------------------------------------------------------------
// Exported Rome Monument Shard M22
// ---------------------------------------------------------------------------------------------------

export const MONUMENT_SHARD_M22: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a2-arch-titus-circus",
      title: "Arch of Titus in the Circus Maximus",
      latinName: "Arcus Titi in Circo Maximo",
      category: "monument",
      culture: "roman",
      eraSpan: [81, 1100],
      landmarkIds: ["a2-arch-titus-circus"],
      dimensionsM: [17, 15, 20],
      materials: [
        "Luna (Carrara) marble",
        "Tiburtine travertine",
        "Cipollino & Giallo Antico marble",
        "Silex basalt paving",
        "Gilt & aged bronze",
      ],
      tinyGladeDetails: [
        "Triple-fornix vaulted marble triumphal arch with Victory keystones & spandrel medallions",
        "Eight free-standing fluted Corinthian columns on sculpted pedestals with ressaut entablatures",
        "Flanking Circus Maximus sphendone ashlar wing-stubs with sagging kiln-terracotta coping",
        "Attic tabula inscriptionis (CIL VI 944) crowned by a gilt-bronze triumphal quadriga & tropaea",
        "3D bryophyte moss cushions and climbing Hedera ivy on shaded travertine plinths",
      ],
      historicalSources: [
        "Platner & Ashby (1929), A Topographical Dictionary of Ancient Rome, s.v. 'Arcus Titi (in Circo Maximo)', p. 47",
        "Humphrey, J. H. (1986), Roman Circuses: Arenas for Chariot Racing, pp. 97-101, 269",
        "CIL VI 944 = ILS 264 (Einsiedeln Itinerary inscription of 81 CE)",
        "Lanciani, R. (1893-1901), Forma Urbis Romae (FUR), pl. XXXII",
        "LTUR I (1993), s.v. 'Arcus Titi (Circus Maximus)', pp. 108-109; Claridge (2010), Rome, pp. 300-303",
      ],
      districtTag: "Circus Maximus (Regio XI)",
      audit: {
        passed: true,
        auditedBy: "critic-c04",
        vertexCount: 8451,
        triangleCount: 4111,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "CRITICAL FIX: realigned all 4 pier plinths, 8 free-standing Corinthian columns & attic pilasters dead-center on solid masonry piers so all 3 basalt roadways remain 100% unobstructed; relocated buried wing moss onto exposed wall foot & eaves lip.",
      },
    },
    build: buildArchOfTitusCircus,
  },
  {
    meta: {
      id: "monument:rome:a2-ceres",
      title: "Temple of Ceres, Liber and Libera",
      latinName: "Aedes Cereris, Liberi Liberaeque",
      category: "monument",
      culture: "roman",
      eraSpan: [-493, 500],
      landmarkIds: ["a2-ceres"],
      dimensionsM: [30, 24, 18],
      materials: [
        "Anio & Grotta Oscura volcanic tufa",
        "Lapis Albanus (peperino) moldings",
        "Ochre & Pompeian-red stuccoed limewash",
        "Aged oak timber architraves (trabes compactiles)",
        "Polychrome kiln terracotta & gilt bronze",
      ],
      tinyGladeDetails: [
        "Vitruvian areostyle Tuscan pronaos with 4 red-footed Tuscan columns aligned to tripartite cella walls",
        "Tripartite sanctuary (Ceres, Liber, Libera) with studded oak portals and Pompeian-red painted mural dado",
        "Heavy oak timber architrave and polychrome terracotta revetment plaques (Damophilos & Gorgasos)",
        "Sagging 6-swatch kiln terracotta gable roof with lateral antefixes and gilt fastigium acroteria",
        "Plebeian aedile bronze stelae, Aventine cypresses, 3D moss cushions, and climbing Hedera ivy",
      ],
      historicalSources: [
        "Vitruvius, De Architectura 3.3.5 & 4.7.1-5 (canonical areostyle Tuscan temple ad Circum Maximum Cereris)",
        "Dionysius of Halicarnassus, Antiquitates Romanae 6.17.2-4, 6.94.3",
        "Tacitus, Annales 2.49 (Augustan/Tiberian rededication of 17 CE)",
        "Pliny the Elder, Naturalis Historia 35.154 (terracotta sculptures & paintings of Damophilos and Gorgasos)",
        "Platner & Ashby (1929), s.v. 'Ceres, Liber Liberaque, Aedes', pp. 109-110; LTUR I (1993), pp. 260-261",
      ],
      districtTag: "Aventine / Circus Maximus (Regio XI)",
      audit: {
        passed: true,
        auditedBy: "critic-c04",
        vertexCount: 7273,
        triangleCount: 3515,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Relocated buried rear podium & cella-corner moss cushions onto clear precinct paving & open pronaos deck; aligned climbing ivy flush to rear podium face; verified Vitruvian 4-col areostyle Tuscan plan & exact rome.json dims [30,24,18].",
      },
    },
    build: buildTempleOfCeres,
  },
  {
    meta: {
      id: "monument:rome:a2-diana-aventine",
      title: "Temple of Diana on the Aventine",
      latinName: "Aedes Dianae Aventinensis",
      category: "monument",
      culture: "roman",
      eraSpan: [-540, 2100],
      landmarkIds: ["a2-diana-aventine"],
      dimensionsM: [40, 24, 18],
      materials: [
        "Servian Grotta Oscura & Anio tufa",
        "Augustan Tiburtine travertine & Luna marble",
        "Giallo Antico frieze & dado trim",
        "6-swatch kiln terracotta roof tiles",
        "Gilt & aged bronze",
      ],
      tinyGladeDetails: [
        "Octastyle dipteral (double-colonnaded) Ionic peristyle matching the Severan Forma Urbis Romae plan",
        "Rusticated archaic Servian tufa podium band beneath Augustan travertine moldings and parotid statues",
        "Quoined cella with bronze sanctuary doors, gilded Sabine heifer horns (bucranium), and bronze Foedus Latinum stele",
        "4-segment sagging 6-swatch kiln terracotta roof with antefixes, sculpted tympanum, and apex gilt chariot",
        "Sacred Aventine lucus Dianae spindle cypresses, bryophyte moss cushions, and climbing Hedera ivy",
      ],
      historicalSources: [
        "Livy, Ab Urbe Condita 1.45 (Servian Latin League foundation & Sabine heifer bucranium)",
        "Dionysius of Halicarnassus, Antiquitates Romanae 4.26 (Ephesian Artemision model & bronze treaty stele)",
        "Suetonius, Divus Augustus 29.5 (Augustan rebuilding by Lucius Cornificius)",
        "Lanciani, R. (1893-1901), Forma Urbis Romae (FUR), pl. XXXI, fr. 21-22 (octastyle double-colonnaded plan)",
        "Platner & Ashby (1929), s.v. 'Diana, Aedes', pp. 149-150; LTUR II (1995), pp. 11-13; Claridge (2010), Rome, pp. 342-344",
      ],
      districtTag: "Aventine (Regio XIII)",
      audit: {
        passed: true,
        auditedBy: "critic-c04",
        vertexCount: 16473,
        triangleCount: 8095,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Relocated buried rear podium moss onto exposed marble sanctuary esplanade; verified octastyle dipteral Ionic peristyle (56 columns), Sabine bucranium, Foedus Latinum stele & exact rome.json dims [40,24,18].",
      },
    },
    build: buildTempleOfDianaAventine,
  },
];
