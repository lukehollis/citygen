// Rome Monument Shard m14 — Capitoline Summit (Capitolium & Arx) and Palatine Germalus Origins
// Bespoke Tiny Glade 3D blueprints for:
//   1. `a2-jupiter`         — Temple of Jupiter Optimus Maximus (Catulus, Vespasian & Domitian rebuild)
//   2. `a2-juno-moneta`     — Temple of Juno Moneta on the Arx & attached Officina Monetae (Roman Mint)
//   3. `a2-insula-aracoeli` — Insula dell'Ara Coeli (5-storey Hadrianic brick apartment block)
//   4. `a2-huts`            — Huts of the Germalus (Casa Romuli, Iron Age Latial wattle-and-daub hut)

import {
  makeFacadeSurf,
  TG_ROMAN_PALETTE,
  TG_SURF,
  TgCityKit,
} from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { FACADE, mix, shade, type Solid } from "@/worlds/cities/engine/solids";

// ---------------------------------------------------------------------------------------------------
// 1. Temple of Jupiter Optimus Maximus (Aedes Iovis Optimi Maximi Capitolini) — `a2-jupiter`
// ---------------------------------------------------------------------------------------------------
// Rebuilt by Q. Lutatius Catulus (69 BCE), Vespasian (75 CE), and Domitian (after 80 CE) atop the
// consecrated 6th-century BCE Tarquinian cappellaccio tufa podium (62 x 53.5 m). Follows Dionysius of
// Halicarnassus (4.61) and Vitruvius (3.3.5): hexastyle peripteros sine postico with a three-row deep
// Pentelic marble Corinthian pronaos, single 6-column lateral pteromata closing against a full-width
// rear ashlar wall, tripartite cella for Jupiter Optimus Maximus, Juno Regina, and Minerva, open
// Terminus sky-aperture, Domitian's gilded bronze roof tiles (Plutarch Publ. 15; Procopius Wars 3.5.4),
// sacrificial Ara Iovis on the axial stair approach, and crowning gilt-bronze triumphal quadriga.
function buildJupiterOptimusMaximus(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(18, ctx.p.L);
  const W = Math.max(15, ctx.p.W);
  const H = Math.max(12, ctx.p.H);
  const y = ctx.p.y;

  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const pentelicWarm = mix(marble, TG_ROMAN_PALETTE.travertine, 0.16);
  const cappellaccio = TG_ROMAN_PALETTE.peperino;
  const gilt = TG_ROMAN_PALETTE.giltBronze;
  const bronze = TG_ROMAN_PALETTE.agedBronze;

  const podL = L - 1.2;
  const podW = W - 1.2;
  const podH = Math.max(2.8, H * 0.168);

  // High Pentelic marble & travertine podium with axial front stairs (+u) and broad parotid cheek-walls
  const { topY, stairDepth } = k.steppedPodium(0, 0, y, podL, podW, podH, {
    stoneColor: pentelicWarm,
    marbleColor: marble,
    frontStairs: true,
    stairWidthFrac: 0.66,
    parotidStatues: false,
  });

  const dieL = Math.max(8, podL - stairDepth);
  const dieU = -stairDepth / 2;

  // Exposed archaic 6th-century BCE Tarquinian cappellaccio/tufa foundation courses along flanks & rear
  // (preserved today inside the Palazzo Caffarelli / Capitoline Museums)
  const archaicH = Math.min(1.45, podH * 0.34);
  k.box(
    dieU - 0.1,
    0,
    y,
    dieL + 0.45,
    podW + 0.48,
    archaicH,
    cappellaccio,
    TG_SURF.rusticAshlar,
    TG_SURF.travertineAshlar
  );
  const nArchaicBlocks = Math.max(4, Math.min(12, Math.floor(dieL / 4.4)));
  for (let i = 0; i < nArchaicBlocks; i++) {
    const bu =
      dieU -
      dieL / 2 +
      1.2 +
      ((dieL - 2.4) * i) / Math.max(1, nArchaicBlocks - 1);
    const blockTone = i % 2 === 0 ? cappellaccio : TG_ROMAN_PALETTE.anisTufa;
    for (const sv of [-1, 1]) {
      k.box(
        bu,
        sv * (podW / 2 + 0.18),
        y + archaicH,
        1.85,
        0.28,
        archaicH * 0.58,
        shade(blockTone, 0.95),
        TG_SURF.rusticAshlar,
        undefined,
        0,
        true
      );
    }
  }

  // Equestrian & trophy bronze statuary on the wide parotid cheek piers + axial Ara Iovis altar platform
  const stairW = podW * 0.66;
  const cheekW = Math.max(0.8, (podW - stairW) / 2);
  for (const sv of [-1, 1]) {
    const cv = sv * (podW / 2 - cheekW / 2);
    k.statue(
      podL / 2 - Math.min(1.6, stairDepth * 0.28),
      cv,
      topY,
      Math.min(3.1, podH * 0.62),
      gilt,
      true,
      false
    );
    if (stairDepth > 5.2) {
      k.statue(
        podL / 2 - stairDepth * 0.72,
        cv,
        topY,
        Math.min(2.4, podH * 0.48),
        bronze,
        false,
        false
      );
    }
  }

  // Molded sacrificial altar (Ara Iovis Optimi Maximi) centered at the lower-middle stair landing
  const altarU = podL / 2 - stairDepth * 0.24;
  const altarBaseY = y + podH * 0.26;
  const altarW = Math.min(3.4, stairW * 0.22);
  const altarD = Math.min(2.2, stairDepth * 0.24);
  k.box(
    altarU,
    0,
    y,
    altarD + 0.8,
    altarW + 0.9,
    podH * 0.28,
    pentelicWarm,
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );
  k.box(
    altarU,
    0,
    altarBaseY,
    altarD,
    altarW,
    Math.min(1.35, podH * 0.26),
    marble,
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving,
    0,
    true
  );
  for (const sv of [-1, 1]) {
    k.cyl(
      altarU,
      sv * (altarW * 0.42),
      altarBaseY + Math.min(1.35, podH * 0.26),
      0.22,
      0.24,
      gilt,
      8,
      0.22,
      undefined,
      undefined,
      true
    );
  }

  // Vertical proportions above podium top (summing cleanly to y + H)
  const remH = Math.max(6.0, H - podH);
  const stylobateH = Math.min(0.46, remH * 0.018);
  const entH = remH * 0.155;
  const roofH = remH * 0.242;
  const colH = Math.max(3.4, remH - stylobateH - entH - roofH);

  const superL = Math.max(7.0, dieL - 0.7);
  const superW = Math.max(9.0, podW - 0.8);

  // Pentelic marble stylobate & polychrome opus sectile pronaos carpet
  k.box(
    dieU,
    0,
    topY,
    superL,
    superW,
    stylobateH,
    marble,
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );
  const colBaseY = topY + stylobateH;

  // Hexastyle Corinthian peripteros sine postico column grid (6 front, 3 rows deep, 6 along flanks)
  const nFront = Math.max(6, ctx.lm?.columns ?? 6);
  const colSpanW = Math.max(6.0, superW - 2.4);
  const spV = colSpanW / Math.max(1, nFront - 1);
  const colR = Math.min(1.06, Math.max(0.32, spV * 0.106));

  const uFront = dieU + superL / 2 - colR * 1.35;
  const rearWallTh = Math.min(1.35, superL * 0.035);
  const uBack = dieU - superL / 2 + rearWallTh / 2 + 0.15;

  const nFlank = 6;
  const flankStartU = uBack + rearWallTh / 2 + colR * 1.4;
  const spU = Math.max(1.2, (uFront - flankStartU) / Math.max(1, nFlank - 1));

  // Row 1: All 6 front Pentelic marble Corinthian columns
  k.colRow(
    uFront,
    -colSpanW / 2,
    uFront,
    colSpanW / 2,
    nFront,
    colBaseY,
    colH,
    colR,
    "corinthian",
    marble
  );

  // Lateral single pteroma colonnades (5 additional columns per side behind the corner columns = 6 total)
  for (const sv of [-1, 1]) {
    const fv = sv * (colSpanW / 2);
    k.colRow(
      flankStartU,
      fv,
      uFront - spU,
      fv,
      nFlank - 1,
      colBaseY,
      colH,
      colR,
      "corinthian",
      marble
    );
  }

  // Rows 2 & 3 of the deep Etrusco-Roman pronaos: inner columns framing the three sacred approaches
  for (const rowIdx of [1, 2]) {
    const ru = uFront - spU * rowIdx;
    if (ru > flankStartU + spU * 0.8) {
      for (let cIdx = 1; cIdx < nFront - 1; cIdx++) {
        const cv = -colSpanW / 2 + spV * cIdx;
        k.col(
          ru,
          cv,
          colBaseY,
          colR * 0.96,
          colH,
          "corinthian",
          shade(marble, 0.98)
        );
      }
    }
  }

  // Opus sectile porphyry & giallo antico floor runner in the central Jupiter pronaos aisle
  const uCellaFront = Math.max(
    uBack + superL * 0.36,
    uFront - spU * 2.55
  );
  const pronaosRunL = Math.max(1.4, uFront - uCellaFront - colR);
  k.box(
    (uFront + uCellaFront) / 2,
    0,
    colBaseY + 0.01,
    pronaosRunL,
    spV * 0.86,
    0.05,
    TG_ROMAN_PALETTE.porphyry,
    undefined,
    TG_SURF.opusSectileSquare,
    0,
    true
  );

  // Sine postico full-width rear Pentelic ashlar wall closing off the lateral colonnades
  k.box(
    uBack,
    0,
    colBaseY,
    rearWallTh,
    superW - 0.5,
    colH,
    shade(marble, 0.96),
    TG_SURF.grandAshlar
  );
  // Engaged Corinthian pilasters across the sine postico rear facade
  for (let i = 0; i < nFront; i++) {
    const pv = -colSpanW / 2 + spV * i;
    k.box(
      uBack - rearWallTh / 2 - 0.14,
      pv,
      colBaseY,
      0.3,
      colR * 1.65,
      colH * 0.96,
      marble,
      TG_SURF.grandAshlar,
      undefined,
      0,
      true
    );
  }

  // Tripartite Cella Block (Center: Jupiter Optimus Maximus; Left: Juno Regina; Right: Minerva)
  const cellaL = Math.max(4.0, uCellaFront - uBack);
  const cellaMidU = (uCellaFront + uBack) / 2;
  const cellaTotalW = Math.min(superW - colR * 5.2, spV * 3 + colR * 2.3);

  k.quoinedWallBox(
    cellaMidU,
    0,
    colBaseY,
    cellaL,
    cellaTotalW,
    colH,
    {
      wallColor: shade(marble, 0.97),
      quoinColor: pentelicWarm,
      dadoColor: TG_ROMAN_PALETTE.porphyry,
      surf: TG_SURF.grandAshlar,
      floors: 1,
      quoins: true,
    }
  );

  // Mid-height carved marble stringcourse belt around the tripartite cella
  k.box(
    cellaMidU,
    0,
    colBaseY + colH * 0.56,
    cellaL + 0.28,
    cellaTotalW + 0.28,
    0.34,
    marble,
    TG_SURF.grandAshlar,
    undefined,
    0,
    true
  );

  // Four projecting anta pilasters dividing the three cella fronts
  const antaPositions = [-1.5, -0.5, 0.5, 1.5];
  for (const af of antaPositions) {
    const av = Math.max(
      -cellaTotalW / 2 + 0.4,
      Math.min(cellaTotalW / 2 - 0.4, af * spV)
    );
    k.box(
      uCellaFront + 0.2,
      av,
      colBaseY,
      0.48,
      colR * 1.55,
      colH * 0.98,
      marble,
      TG_SURF.grandAshlar,
      undefined,
      0,
      true
    );
  }

  // Three monumental gilt-bronze portals for the Capitoline Triad
  const triadDoors: { vOff: number; wFrac: number; hFrac: number; eagle: boolean }[] = [
    { vOff: 0, wFrac: 0.48, hFrac: 0.68, eagle: true }, // Jupiter Optimus Maximus
    { vOff: -spV, wFrac: 0.36, hFrac: 0.56, eagle: false }, // Juno Regina
    { vOff: spV, wFrac: 0.36, hFrac: 0.56, eagle: false }, // Minerva
  ];
  for (const d of triadDoors) {
    if (Math.abs(d.vOff) > cellaTotalW * 0.42) continue;
    const dw = Math.min(4.8, spV * d.wFrac);
    const dh = colH * d.hFrac;
    // Pentelic marble door frame & projecting cornice hood
    k.box(
      uCellaFront + 0.22,
      d.vOff,
      colBaseY,
      0.42,
      dw + 1.05,
      dh + 0.65,
      marble,
      TG_SURF.grandAshlar
    );
    k.box(
      uCellaFront + 0.36,
      d.vOff,
      colBaseY + dh + 0.48,
      0.66,
      dw + 1.55,
      0.42,
      shade(marble, 1.04)
    );
    // Recessed coffered gilt-bronze double valves
    k.box(
      uCellaFront + 0.34,
      d.vOff,
      colBaseY + 0.12,
      0.22,
      dw,
      dh,
      shade(bronze, 0.82)
    );
    k.box(
      uCellaFront + 0.44,
      d.vOff,
      colBaseY + dh * 0.52,
      0.08,
      dw * 0.82,
      0.16,
      gilt,
      undefined,
      undefined,
      0,
      true
    );
    if (d.eagle) {
      k.gable(
        uCellaFront + 0.38,
        d.vOff,
        colBaseY + dh + 0.9,
        0.64,
        dw + 1.5,
        0.75,
        gilt,
        TG_SURF.metalDome,
        marble,
        0,
        true
      );
    }
  }

  // Classical Corinthian Entablature (architrave + gilt-garland frieze + modillion cornice)
  const entY = colBaseY + colH;
  k.box(dieU, 0, entY, superL + 0.15, superW + 0.15, entH * 0.4, marble, TG_SURF.grandAshlar);
  k.box(
    dieU,
    0,
    entY + entH * 0.4,
    superL + 0.28,
    superW + 0.28,
    entH * 0.34,
    shade(pentelicWarm, 0.96)
  );
  // Gilt-bronze wreaths & eagles along the front frieze
  const nWreaths = Math.max(5, nFront * 2 - 1);
  for (let i = 0; i < nWreaths; i++) {
    const wv =
      -superW * 0.44 + ((superW * 0.88) * i) / Math.max(1, nWreaths - 1);
    k.cyl(
      dieU + superL / 2 + 0.18,
      wv,
      entY + entH * 0.5,
      0.24,
      0.18,
      gilt,
      8,
      0.24,
      undefined,
      undefined,
      true
    );
  }
  k.box(
    dieU,
    0,
    entY + entH * 0.74,
    superL + 0.72,
    superW + 0.72,
    entH * 0.26,
    shade(marble, 1.04)
  );

  // Domitian's famous Gilded Bronze Roof (tegulae inauratae) with subtle 3-span Tiny Glade sag
  const roofBaseY = entY + entH;
  const roofTotalL = superL + 0.85;
  const roofTotalW = superW + 0.85;
  const giltRoofOuter = mix(gilt, TG_ROMAN_PALETTE.kilnTiles[0], 0.15);
  const giltRoofMid = mix(gilt, TG_ROMAN_PALETTE.gialloAntico, 0.2);

  // Three contiguous gilded-bronze gable spans: full-height Pentelic marble pediments at +/-u ends
  // and a gently sagging middle span along the ridge
  const spans = 3;
  const spanL = roofTotalL / spans;
  for (let s = 0; s < spans; s++) {
    const midDrop = s === 1 ? Math.min(0.22, roofH * 0.04) : 0;
    const su = dieU + (s - 1) * spanL;
    const spanTone = s === 1 ? giltRoofMid : s === 2 ? gilt : giltRoofOuter;
    k.gable(
      su,
      0,
      roofBaseY,
      spanL + 0.04,
      roofTotalW,
      Math.max(0.6, roofH - midDrop),
      spanTone,
      TG_SURF.metalDome,
      marble
    );
  }

  // Gleaming gilt-bronze ridge cresting & eaves palmette antefixes
  k.box(
    dieU,
    0,
    roofBaseY + roofH - 0.18,
    roofTotalL + 0.1,
    0.52,
    0.34,
    shade(gilt, 1.06),
    TG_SURF.metalDome,
    undefined,
    0,
    true
  );
  const nAnt = Math.max(6, Math.min(16, Math.floor(roofTotalL / 3.2)));
  for (let i = 0; i < nAnt; i++) {
    const au =
      dieU -
      roofTotalL / 2 +
      0.8 +
      ((roofTotalL - 1.6) * i) / Math.max(1, nAnt - 1);
    for (const sv of [-1, 1]) {
      k.box(
        au,
        sv * (roofTotalW / 2 - 0.06),
        roofBaseY + 0.04,
        0.26,
        0.18,
        0.38,
        gilt,
        TG_SURF.metalDome,
        undefined,
        0,
        true
      );
    }
  }

  // Sacred roof sky-aperture above the boundary stone of Terminus in Jupiter's cella (Ovid Fasti 2.671)
  k.ring(
    cellaMidU + cellaL * 0.12,
    0,
    roofBaseY + roofH - 0.42,
    0.88,
    0.88,
    0.26,
    0.56,
    bronze,
    { seg: 12, detail: true }
  );

  // Sculpted front pediment tympanum relief of the Capitoline Triad + corner Victory acroteria
  const frontPedU = dieU + roofTotalL / 2;
  k.box(
    frontPedU - 0.08,
    0,
    roofBaseY + 0.18,
    0.28,
    superW * 0.46,
    roofH * 0.46,
    shade(marble, 0.93),
    undefined,
    undefined,
    0,
    true
  );
  for (const tv of [-superW * 0.11, 0, superW * 0.11]) {
    k.statue(
      frontPedU + 0.05,
      tv,
      roofBaseY + 0.22,
      Math.min(2.2, roofH * (tv === 0 ? 0.42 : 0.32)),
      gilt,
      false,
      false
    );
  }
  for (const su of [-1, 1]) {
    const au = dieU + su * (superL / 2 + 0.1);
    for (const sv of [-1, 1]) {
      const av = sv * (superW / 2 + 0.08);
      k.box(au, av, roofBaseY, 0.72, 0.72, 0.56, marble, undefined, undefined, 0, true);
      k.statue(au, av, roofBaseY + 0.56, Math.min(2.3, roofH * 0.34), gilt, false, false);
    }
  }

  // Crowning four-horse Triumphal Gilt-Bronze Quadriga of Jupiter on the front pediment apex
  const quadScale = Math.min(3.8, Math.max(2.0, superW * 0.074));
  k.quadriga(
    dieU + superL / 2 - quadScale * 0.35,
    0,
    roofBaseY + roofH - 0.08,
    quadScale,
    0,
    gilt
  );

  // Cozy Tiny Glade bryophyte moss cushions & ancient Hedera ivy on the Tarquinian tufa substructure
  k.mossCushions(dieU - dieL * 0.32, podW / 2 - 0.1, y + archaicH, 3.6, 0.5, 5, 0.38);
  k.mossCushions(dieU + dieL * 0.15, -podW / 2 + 0.1, y + archaicH, 3.2, 0.5, 4, 0.36);
  k.climbingIvy(dieU - dieL / 2 + 0.1, -podW * 0.28, y + 0.2, podH * 0.88, Math.PI);
  k.climbingIvy(dieU - dieL * 0.18, podW / 2 + 0.05, y + 0.2, podH * 0.78, Math.PI / 2);

  return k.out;
}

// ---------------------------------------------------------------------------------------------------
// 2. Temple of Juno Moneta on the Arx (Aedes Iunonis Monetae) — `a2-juno-moneta`
// ---------------------------------------------------------------------------------------------------
// Vowed by L. Furius Camillus (345 BCE, dedicated 344 BCE; Livy 7.28) on the northern Arx summit of
// the Capitol atop Grotta Oscura / Aniene tufa & cappellaccio bastion walls. Mid-Republican Etrusco-
// Italic tetrastyle Tuscan temple with wide overhanging terracotta roof & antefixes, flanked along its
// +v citadel terrace by the vaulted Officina Monetae (Roman silver mint founded 269 BCE, Livy 6.20.13)
// with assaying chimney, and guarded by the sacred white Capitoline geese (Livy 5.47) on the steps.
function buildJunoMoneta(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(12, ctx.p.L);
  const W = Math.max(10, ctx.p.W);
  const H = Math.max(7, ctx.p.H);
  const y = ctx.p.y;

  const tufa = TG_ROMAN_PALETTE.anisTufa;
  const peperino = TG_ROMAN_PALETTE.peperino;
  const stuccoCream = TG_ROMAN_PALETTE.limewashCream;
  const stuccoOchre = TG_ROMAN_PALETTE.limewashOchre;

  // Offset temple slightly toward -v so the Officina Monetae (Mint) wing nestles beside it along +v
  const templeL = L - 1.4;
  const templeW = W * 0.72;
  const tV = -W * 0.08;
  const podH = Math.max(2.2, H * 0.22);

  const { topY, stairDepth } = k.steppedPodium(0, tV, y, templeL, templeW, podH, {
    stoneColor: tufa,
    marbleColor: TG_ROMAN_PALETTE.travertineWarm,
    frontStairs: true,
    stairWidthFrac: 0.64,
    parotidStatues: false,
  });

  const dieL = Math.max(5.5, templeL - stairDepth);
  const dieU = -stairDepth / 2;

  // Rusticated Arx citadel peperino buttresses along the outer -v temple podium face
  const nButt = 3;
  for (let i = 0; i < nButt; i++) {
    const bu =
      dieU - dieL * 0.34 + ((dieL * 0.68) * i) / Math.max(1, nButt - 1);
    k.frustum(
      bu,
      tV - templeW / 2 - 0.14,
      y,
      1.35,
      0.42,
      podH * 0.84,
      1.05,
      0.24,
      peperino,
      TG_SURF.rusticAshlar
    );
  }

  // Bronze statue of Juno Moneta & sacred brazier on the parotid cheek piers
  const stairW = templeW * 0.64;
  const cheekW = Math.max(0.6, (templeW - stairW) / 2);
  k.statue(
    templeL / 2 - Math.min(1.1, stairDepth * 0.36),
    tV - (templeW / 2 - cheekW / 2),
    topY,
    Math.min(2.3, podH * 0.66),
    TG_ROMAN_PALETTE.agedBronze,
    false,
    false
  );
  k.cyl(
    templeL / 2 - Math.min(1.1, stairDepth * 0.36),
    tV + (templeW / 2 - cheekW / 2),
    topY,
    0.34,
    0.92,
    TG_ROMAN_PALETTE.agedBronze,
    8,
    0.46,
    undefined,
    undefined,
    true
  );

  // Tetrastyle Tuscan proportions (4 columns across front + 2 inner pronaos columns)
  const remH = Math.max(4.2, H - podH);
  const entH = remH * 0.155;
  const roofH = remH * 0.255;
  const colH = Math.max(2.5, remH - entH - roofH);

  const nFront = Math.max(4, ctx.lm?.columns ?? 4);
  const colSpanW = Math.max(4.2, templeW - 1.8);
  const spV = colSpanW / Math.max(1, nFront - 1);
  const colR = Math.min(0.58, Math.max(0.24, spV * 0.125));
  const uFront = dieU + dieL / 2 - colR * 1.45;

  // Front row of 4 stuccoed Tuscan columns with Pompeian red painted lower shafts
  k.colRow(
    uFront,
    tV - colSpanW / 2,
    uFront,
    tV + colSpanW / 2,
    nFront,
    topY,
    colH,
    colR,
    "tuscan",
    stuccoCream,
    TG_ROMAN_PALETTE.pompeianRed
  );

  // Second inner pair of Tuscan columns in the deep Etrusco-Italic pronaos
  const uInner = uFront - Math.min(dieL * 0.24, spV * 0.92);
  for (const sv of [-0.5, 0.5]) {
    k.col(
      uInner,
      tV + sv * spV,
      topY,
      colR * 0.94,
      colH,
      "tuscan",
      stuccoCream,
      TG_ROMAN_PALETTE.pompeianRed
    );
  }

  // Stuccoed tufa cella with alternating anisTufa corner quoins and Pompeian red dado
  const cellaL = Math.max(3.6, dieL * 0.58);
  const cellaW = Math.max(4.0, templeW - 2.0);
  const cellaU = dieU - dieL / 2 + cellaL / 2 + 0.35;

  k.quoinedWallBox(cellaU, tV, topY, cellaL, cellaW, colH, {
    wallColor: stuccoOchre,
    quoinColor: tufa,
    dadoColor: TG_ROMAN_PALETTE.pompeianRed,
    surf: TG_SURF.travertineAshlar,
    floors: 1,
    quoins: true,
  });

  // Heavy oak-and-bronze Republican temple doors with peperino lintel & terracotta plaque
  const doorFaceU = cellaU + cellaL / 2;
  const doorW = Math.min(3.1, cellaW * 0.3);
  const doorH = colH * 0.64;
  k.box(
    doorFaceU + 0.16,
    tV,
    topY,
    0.32,
    doorW + 0.85,
    doorH + 0.55,
    peperino,
    TG_SURF.travertineAshlar
  );
  k.box(
    doorFaceU + 0.26,
    tV,
    topY + doorH + 0.42,
    0.48,
    doorW + 1.25,
    0.34,
    TG_ROMAN_PALETTE.kilnTiles[2]
  );
  k.box(
    doorFaceU + 0.26,
    tV,
    topY + 0.08,
    0.2,
    doorW,
    doorH,
    TG_ROMAN_PALETTE.darkTimber,
    TG_SURF.timberGrain
  );

  // Etrusco-Italic Tuscan timber architrave + polychrome terracotta revetment frieze
  const entY = topY + colH;
  k.box(
    dieU,
    tV,
    entY,
    dieL + 0.1,
    templeW - 0.4,
    entH * 0.42,
    TG_ROMAN_PALETTE.agedOak,
    TG_SURF.timberGrain
  );
  k.box(
    dieU,
    tV,
    entY + entH * 0.42,
    dieL + 0.24,
    templeW - 0.2,
    entH * 0.36,
    stuccoCream
  );
  k.box(
    dieU,
    tV,
    entY + entH * 0.78,
    dieL + 0.55,
    templeW + 0.15,
    entH * 0.22,
    TG_ROMAN_PALETTE.kilnTiles[1],
    TG_SURF.terracottaRoof
  );

  // Wide overhanging Tiny Glade sagging 6-swatch kiln terracotta roof with Etruscan antefixes
  const roofY = entY + entH;
  k.saggingGableRoof(dieU, tV, roofY, dieL + 0.1, templeW - 0.3, roofH, {
    roofColor: TG_ROMAN_PALETTE.kilnTiles[2],
    gableWallColor: TG_ROMAN_PALETTE.pompeianRed,
    eaveOverhang: 0.45,
    segments: 3,
    sagAmount: Math.min(0.22, roofH * 0.08),
    antefixes: true,
  });

  // Terracotta pediment relief & ridge acroterion proud of the front gable plane
  k.box(
    dieU + dieL / 2 + 0.52,
    tV,
    roofY + 0.15,
    0.22,
    templeW * 0.38,
    roofH * 0.42,
    stuccoOchre,
    undefined,
    undefined,
    0,
    true
  );
  k.cyl(
    dieU + dieL / 2 + 0.48,
    tV,
    roofY + roofH - 0.06,
    0.26,
    0.78,
    TG_ROMAN_PALETTE.kilnTiles[0],
    8,
    0.08,
    undefined,
    undefined,
    true
  );

  // Attached Officina Monetae (Republican Mint strongroom & assaying furnace) along +v
  const mintW = W * 0.21;
  const mintL = L * 0.58;
  const mV = W / 2 - 0.55 - mintW / 2;
  const mU = -L * 0.12;
  const mintBodyH = podH + colH * 0.48;
  const mintBaseH = podH * 0.96;
  const mintArchW = Math.min((mintL / 3) * 0.54, Math.max(0.7, (mintBaseH - 0.7) * 1.3));
  const mintArchH = Math.max(0.45, Math.min(mintBaseH * 0.58, mintBaseH - mintArchW / 2 - 0.34));

  // Vaulted peperino strongroom substructure facing +v with recessed core behind open arches
  k.box(
    mU,
    mV - 0.4,
    y,
    mintL - 0.2,
    Math.max(1.2, mintW - 0.85),
    mintBaseH,
    shade(peperino, 0.86),
    TG_SURF.rusticAshlar
  );
  k.arcade(
    mU,
    mV + mintW / 2 - 0.42,
    y,
    mintL,
    0.85,
    mintBaseH,
    3,
    mintArchW,
    mintArchH,
    peperino,
    0,
    TG_SURF.rusticAshlar
  );
  k.quoinedWallBox(mU, mV, y + mintBaseH, mintL - 0.15, mintW - 0.15, Math.max(1.6, mintBodyH - mintBaseH), {
    wallColor: tufa,
    quoinColor: peperino,
    surf: TG_SURF.travertineAshlar,
    floors: 1,
    quoins: true,
  });
  k.saggingGableRoof(
    mU,
    mV,
    y + mintBodyH,
    mintL - 0.1,
    mintW - 0.1,
    Math.max(1.1, mintW * 0.28),
    {
      roofColor: TG_ROMAN_PALETTE.kilnTiles[4],
      gableWallColor: tufa,
      eaveOverhang: 0.28,
      segments: 2,
      antefixes: false,
    }
  );

  // Brick & tufa bullion-assaying chimney stack rising from the Officina Monetae roof
  const chimU = mU - mintL * 0.28;
  const chimBaseY = y + mintBodyH + mintW * 0.14;
  k.box(
    chimU,
    mV,
    chimBaseY,
    0.78,
    0.78,
    1.85,
    TG_ROMAN_PALETTE.opusBrick,
    TG_SURF.opusTestaceum
  );
  k.box(
    chimU,
    mV,
    chimBaseY + 1.85,
    0.96,
    0.96,
    0.18,
    peperino,
    TG_SURF.travertineAshlar,
    undefined,
    0,
    true
  );

  // Paved forecourt apron before the Mint + three Sacred White Geese of Juno (Livy 5.47)
  const courtU = mU + mintL / 2 + Math.min(2.4, L * 0.08);
  k.box(
    courtU,
    mV,
    y,
    Math.min(4.2, L * 0.14),
    mintW,
    0.16,
    peperino,
    undefined,
    TG_SURF.cobbleCourt
  );

  const geeseCoords: [number, number, number][] = [
    [templeL / 2 - 0.35, tV + stairW * 0.24, y + podH * 0.12],
    [courtU - 0.4, mV - 0.45, y + 0.16],
    [courtU + 0.55, mV + 0.35, y + 0.16],
  ];
  for (const [gu, gv, gy] of geeseCoords) {
    // Plump white Capitoline goose body, upright watchful neck, head, and saffron beak
    k.dome(gu, gv, gy + 0.14, 0.22, 0.2, "#f5f1e8", 7, undefined, true);
    k.cyl(gu + 0.12, gv, gy + 0.24, 0.055, 0.26, "#f5f1e8", 6, 0.045, undefined, undefined, true);
    k.dome(gu + 0.13, gv, gy + 0.48, 0.065, 0.07, "#f5f1e8", 6, undefined, true);
    k.box(gu + 0.21, gv, gy + 0.49, 0.1, 0.05, 0.04, "#df8b2e", undefined, undefined, 0, true);
  }

  // Sentinel Arx cypress, bryophyte moss cushions & climbing Hedera ivy on the ancient tufa bastion
  if (courtU + 1.2 < L / 2 - 0.8) {
    k.cypress(courtU + 0.9, mV + mintW * 0.18, y + 0.12, Math.min(8.5, H * 0.54));
  }
  k.mossCushions(dieU - dieL * 0.2, tV - templeW / 2 + 0.1, y + podH * 0.85, 2.8, 0.45, 4, 0.34);
  k.mossCushions(mU, mV + mintW / 2 - 0.1, y + mintBodyH, 2.6, 0.4, 3, 0.3);
  k.climbingIvy(dieU - dieL * 0.25, tV - templeW / 2 - 0.12, y + 0.2, podH * 0.92, -Math.PI / 2);

  return k.out;
}

// ---------------------------------------------------------------------------------------------------
// 3. Insula dell'Ara Coeli (Roman Apartment Block) — `a2-insula-aracoeli`
// ---------------------------------------------------------------------------------------------------
// Hadrianic/early Antonine (c. 125 CE) 5-storey opus testaceum brick apartment block at the western
// foot of the Capitoline Hill (Claridge pp. 262-264; Coarelli pp. 42-43; Packer 1968). Sculpted around
// an internal paved cortile lightwell with street-level vaulted tabernae behind a tall 2-storey brick
// pier porticus (+v), the famous surviving travertine-corbelled 3rd-floor balcony cornice, upper
// plebeian cenacula with cantilevered timber maeniana, Capitoline tufa cliff retaining substructure
// (-v), multi-wing sagging 6-swatch kiln terracotta roofs, and a small upper brick belfry gable
// recalling the medieval church (San Biagio de Mercato) that preserved the insula to modern times.
function buildInsulaAraCoeli(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(14, ctx.p.L);
  const W = Math.max(12, ctx.p.W);
  const H = Math.max(10, ctx.p.H);
  const y = ctx.p.y;

  const levels = Math.max(4, Math.min(6, ctx.lm?.levels ?? 5));
  const brickMain = TG_ROMAN_PALETTE.opusBrick;
  const brickDark = TG_ROMAN_PALETTE.opusBrickDark;
  const brickWeathered = mix(brickMain, TG_ROMAN_PALETTE.limewashApricot, 0.28);
  const travertine = TG_ROMAN_PALETTE.travertine;
  const tufaCliff = TG_ROMAN_PALETTE.anisTufa;

  const mainWallH = H * 0.855;
  const fh = mainWallH / Math.max(1, levels);
  const roofH = H - mainWallH;

  // Courtyard paving slab across the whole insula lot (inset cleanly within [-L/2, +L/2] x [-W/2, +W/2])
  const lotL = L - 1.2;
  const lotW = W - 1.2;
  k.box(0, 0, y, lotL, lotW, 0.14, travertine, TG_SURF.travertineAshlar, TG_SURF.brickHerringbone);

  // 1) Main 5-Storey Street-Front Range (+v, facing Via Giulio Romano / Campus Martius edge)
  const frontL = L - 1.4;
  const frontD = W * 0.33;
  // Inset outer wall by 1.45m from +W/2 so porticus arcade & corbelled balcony stay strictly inside +W/2
  const frontOuterV = W / 2 - 1.45;
  const frontV = frontOuterV - frontD / 2;

  k.quoinedWallBox(0, frontV, y, frontL, frontD, mainWallH, {
    wallColor: brickMain,
    quoinColor: travertine,
    surf: makeFacadeSurf(FACADE.insula, fh, y, 3.3, true),
    floors: levels,
    quoins: true,
  });

  // Ground + Mezzanine (Pergulae) Tall Brick Pier Porticus Arcade along +v street frontage
  const portDepth = 1.08;
  const portV = frontOuterV + portDepth / 2;
  const portH = fh * 1.88;
  const nBays = Math.max(5, Math.min(12, Math.round(frontL / 3.7)));
  const bayW = frontL / Math.max(1, nBays);

  k.arcade(
    0,
    portV,
    y,
    frontL,
    portDepth,
    portH,
    nBays,
    bayW * 0.64,
    fh * 1.26,
    brickDark,
    0,
    TG_SURF.opusTestaceum
  );

  // Travertine shop thresholds & colorful Roman linen taberna awnings on alternating street bays
  const awningColors = [
    TG_ROMAN_PALETTE.awningMadder,
    TG_ROMAN_PALETTE.awningSaffron,
    TG_ROMAN_PALETTE.awningLinen,
  ];
  for (let b = 0; b < nBays; b++) {
    const bu = -frontL / 2 + bayW * (b + 0.5);
    k.box(
      bu,
      frontOuterV + 0.12,
      y + 0.02,
      bayW * 0.66,
      0.38,
      0.16,
      travertine,
      TG_SURF.travertineAshlar,
      undefined,
      0,
      true
    );
    if (b % 2 === 1) {
      k.gable(
        bu,
        portV + portDepth * 0.22,
        y + fh * 0.96,
        bayW * 0.76,
        0.72,
        0.34,
        awningColors[b % awningColors.length],
        TG_SURF.linenCloth,
        undefined,
        0,
        true
      );
    }
  }

  // Diagnostic corbelled travertine-and-brick vaulted balcony belt above the mezzanine (Storey 3 foot)
  const balcBeltY = y + portH;
  k.box(
    0,
    portV + 0.04,
    balcBeltY,
    frontL + 0.16,
    portDepth + 0.18,
    0.34,
    travertine,
    TG_SURF.travertineAshlar
  );
  const nCorbels = Math.max(6, nBays * 2);
  for (let cIdx = 0; cIdx < nCorbels; cIdx++) {
    const cu =
      -frontL / 2 + 0.4 + ((frontL - 0.8) * cIdx) / Math.max(1, nCorbels - 1);
    k.box(
      cu,
      portV + 0.08,
      balcBeltY - 0.28,
      0.24,
      portDepth * 0.86,
      0.28,
      travertine,
      TG_SURF.travertineAshlar,
      undefined,
      0,
      true
    );
  }
  // Brick parapet balustrade along the 3rd-floor continuous gallery
  k.box(
    0,
    portV + portDepth / 2 + 0.02,
    balcBeltY + 0.34,
    frontL,
    0.22,
    0.86,
    brickMain,
    TG_SURF.opusTestaceum,
    undefined,
    0,
    true
  );

  // Cantilevered wooden maeniana balconies with flowerboxes on the 4th storey (+v street face)
  const maenY = y + fh * 3.05;
  for (const mf of [-0.28, 0.26]) {
    k.maenianum(
      mf * frontL,
      frontOuterV + 0.52,
      maenY,
      Math.min(5.4, frontL * 0.22),
      1.04,
      0
    );
  }

  // Crowning dentil brick cornice & sagging 6-swatch kiln terracotta roof on the main +v range
  k.box(
    0,
    frontV,
    y + mainWallH - 0.28,
    frontL + 0.32,
    frontD + 0.32,
    0.3,
    shade(brickDark, 0.92),
    TG_SURF.opusTestaceum
  );
  k.saggingGableRoof(0, frontV, y + mainWallH, frontL, frontD - 0.15, roofH, {
    roofColor: TG_ROMAN_PALETTE.kilnTiles[2],
    gableWallColor: brickMain,
    eaveOverhang: 0.38,
    segments: 4,
    sagAmount: Math.min(0.26, roofH * 0.1),
    antefixes: false,
  });

  // 2) Stepped Lateral Tenement Wings (-u and +u) framing the internal lightwell court
  const rearOuterV = -W / 2 + 0.85;
  const rearD = W * 0.23;
  const rearV = rearOuterV + rearD / 2;

  const wingSpanD = Math.max(3.5, frontV - frontD / 2 - (rearV + rearD / 2) + 0.8);
  const wingMidV = (frontV - frontD / 2 + (rearV + rearD / 2)) / 2;
  const wingW = L * 0.24;

  const lateralWings: { su: -1 | 1; hScale: number; wallC: string; tileIdx: number }[] = [
    { su: -1, hScale: 0.91, wallC: brickWeathered, tileIdx: 1 },
    { su: 1, hScale: 0.83, wallC: brickDark, tileIdx: 4 },
  ];
  for (const lw of lateralWings) {
    const wu = lw.su * (L / 2 - 1.15 - wingW / 2);
    const wh = mainWallH * lw.hScale;
    const wFloors = Math.max(3, Math.round(levels * lw.hScale));
    k.quoinedWallBox(wu, wingMidV, y, wingW, wingSpanD, wh, {
      wallColor: lw.wallC,
      quoinColor: travertine,
      surf: makeFacadeSurf(FACADE.insula, wh / wFloors, y, 3.1, true),
      floors: wFloors,
      quoins: true,
    });
    k.saggingGableRoof(
      wu,
      wingMidV,
      y + wh,
      wingSpanD,
      wingW - 0.15,
      roofH * 0.88,
      {
        roofColor: TG_ROMAN_PALETTE.kilnTiles[lw.tileIdx],
        gableWallColor: lw.wallC,
        turn: Math.PI / 2,
        eaveOverhang: 0.34,
        segments: 3,
      }
    );
    // Side-lane cantilevered wooden maenianum balcony
    k.maenianum(
      lw.su * (L / 2 - 1.15 + 0.45),
      wingMidV,
      y + fh * 2.1,
      Math.min(4.2, wingSpanD * 0.38),
      0.9,
      lw.su > 0 ? -Math.PI / 2 : Math.PI / 2
    );
  }

  // 3) Rear Capitoline Cliff-Backed Range (-v) + Tufa Substructure & Upper Brick Stair/Belfry Turret
  const cliffSubH = fh * 1.45;
  k.box(
    0,
    rearV - 0.12,
    y,
    frontL - 0.4,
    rearD + 0.24,
    cliffSubH,
    tufaCliff,
    TG_SURF.rusticAshlar
  );
  const rearWallH = mainWallH * 0.95;
  k.quoinedWallBox(
    0,
    rearV,
    y + cliffSubH,
    frontL - 0.6,
    rearD,
    rearWallH - cliffSubH,
    {
      wallColor: brickMain,
      quoinColor: travertine,
      surf: makeFacadeSurf(FACADE.insula, fh, y + cliffSubH, 3.2, false),
      floors: Math.max(2, levels - 1),
      quoins: true,
    }
  );
  k.saggingGableRoof(
    0,
    rearV,
    y + rearWallH,
    frontL - 0.6,
    rearD - 0.15,
    roofH * 0.85,
    {
      roofColor: TG_ROMAN_PALETTE.kilnTiles[0],
      gableWallColor: brickMain,
      eaveOverhang: 0.34,
      segments: 3,
    }
  );

  // Small arched brick rooftop turret / belfry gable (echoing San Biagio built into the upper storeys)
  const turW = Math.min(3.4, frontL * 0.1);
  const turD = Math.min(2.6, rearD * 0.42);
  const turU = -frontL * 0.18;
  const turBaseY = y + rearWallH + roofH * 0.32;
  k.arcade(
    turU,
    rearV,
    turBaseY,
    turW,
    turD,
    Math.min(2.2, fh * 0.72),
    2,
    turW * 0.32,
    Math.min(1.4, fh * 0.46),
    brickMain,
    0,
    TG_SURF.opusTestaceum,
    true
  );
  k.gable(
    turU,
    rearV,
    turBaseY + Math.min(2.2, fh * 0.72),
    turW + 0.36,
    turD + 0.36,
    0.72,
    TG_ROMAN_PALETTE.kilnTiles[3],
    TG_SURF.terracottaRoof,
    brickMain,
    0,
    true
  );

  // Brick rooftop chimney stacks across the tenement wings
  for (const [cu, cv, cy] of [
    [-frontL * 0.32, frontV - 0.4, y + mainWallH + roofH * 0.45],
    [frontL * 0.28, frontV + 0.3, y + mainWallH + roofH * 0.45],
    [L / 2 - 1.15 - wingW / 2, wingMidV + 1.2, y + mainWallH * 0.83 + roofH * 0.38],
  ] as const) {
    k.box(cu, cv, cy, 0.68, 0.68, 1.35, brickDark, TG_SURF.opusTestaceum, undefined, 0, true);
  }

  // 4) Internal Cortile Lightwell Details: travertine communal fountain wellhead & external stair landing
  const courtW = Math.max(2.4, L - 2.3 - wingW * 2);
  if (courtW > 3.0 && wingSpanD > 3.0) {
    k.ring(0, wingMidV, y + 0.14, 1.15, 1.15, 0.32, 0.78, travertine, {
      seg: 16,
      surf: TG_SURF.travertineAshlar,
      detail: true,
    });
    k.cyl(
      0,
      wingMidV,
      y + 0.14,
      0.86,
      0.58,
      TG_ROMAN_PALETTE.ceruleanWater,
      14,
      undefined,
      undefined,
      undefined,
      true
    );
    // Terracotta dolia storage jars tucked in the courtyard corner
    for (let dIdx = 0; dIdx < 3; dIdx++) {
      k.cyl(
        -courtW * 0.34 + dIdx * 0.68,
        wingMidV - wingSpanD * 0.32,
        y + 0.14,
        0.28,
        0.66,
        TG_ROMAN_PALETTE.kilnTiles[1],
        8,
        0.18,
        undefined,
        undefined,
        true
      );
    }
  }

  // Cozy Tiny Glade bryophyte moss cushions & Hedera ivy on the Capitoline cliff-retaining masonry
  k.mossCushions(0, wingMidV + 1.4, y + 0.16, 2.2, 1.4, 4, 0.32);
  k.mossCushions(frontL * 0.2, balcBeltY > y ? portV : frontV, balcBeltY + 0.34, 3.0, 0.4, 3, 0.28);
  k.climbingIvy(-frontL * 0.28, rearOuterV - 0.04, y + 0.2, cliffSubH * 1.25, -Math.PI / 2);
  k.climbingIvy(frontL * 0.24, rearOuterV - 0.04, y + 0.2, cliffSubH * 1.1, -Math.PI / 2);

  return k.out;
}

// ---------------------------------------------------------------------------------------------------
// 4. Huts of the Germalus (Casa Romuli / Tugurium Romuli) — `a2-huts`
// ---------------------------------------------------------------------------------------------------
// 9th-8th century BCE Iron Age Latial wattle-and-daub hut (4.9 x 3.6 x 4.0 m) excavated by Puglisi
// (1948) on the Germalus summit of the Palatine and venerated for a millennium as the Casa Romuli
// (Dionysius Hal. 1.79.11; Vitruvius 2.1.5; Carandini; Platner-Ashby pp. 101-102). Features a
// cappellaccio tufa rock-cut platform with perimeter rainwater drainage channel, debarked oak post-ring,
// rounded-oblong sun-dried clay daub walls, projecting thatched prothyron porch (+u), steep reed-thatch
// hipped-gable capanna roof with smoke-vent abbaini, crossed oak ridge-horn rafters (cantherii), and
// an archaic peperino pontifical boundary cippus.
function buildGermalusHuts(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(3.2, ctx.p.L);
  const W = Math.max(2.6, ctx.p.W);
  const H = Math.max(2.8, ctx.p.H);
  const y = ctx.p.y;

  const peperino = TG_ROMAN_PALETTE.peperino;
  const tufa = TG_ROMAN_PALETTE.anisTufa;
  const daubWarm = "#cfa876";
  const daubDeep = "#be9462";
  const thatchBase = "#b5995b";
  const thatchGold = "#c7ac6c";
  const thatchCrest = "#9d8248";
  const oak = TG_ROMAN_PALETTE.agedOak;
  const darkOak = TG_ROMAN_PALETTE.darkTimber;

  // 1) Levelled cappellaccio tufa rock-cut shelf & perimeter rainwater drip trench (canalis)
  const plinthH = Math.min(0.28, H * 0.07);
  k.box(
    0,
    0,
    y,
    L - 0.16,
    W - 0.16,
    plinthH * 0.62,
    peperino,
    TG_SURF.rusticAshlar,
    TG_SURF.cobbleCourt
  );

  // Raised beaten-earth & tufa hut floor island inside the drainage channel
  const hutL = L * 0.72;
  const hutW = W * 0.74;
  const hutU = -L * 0.04;
  k.box(
    hutU,
    0,
    y,
    hutL + 0.18,
    hutW + 0.18,
    plinthH,
    tufa,
    TG_SURF.rusticAshlar,
    TG_SURF.cobbleCourt
  );

  // 2) Rounded-Oblong Wattle-and-Daub (Opus Craticium) Body & Perimeter Oak Post Ring
  const baseY = y + plinthH;
  const wallH = H * 0.39;
  const cornerR = Math.min(hutL, hutW) * 0.24;

  // Battered central clay-daub core + rounded oblong apsidal corner swells (capanna plan)
  k.frustum(
    hutU,
    0,
    baseY,
    hutL - cornerR * 0.75,
    hutW,
    wallH,
    (hutL - cornerR * 0.75) * 0.94,
    hutW * 0.94,
    daubWarm,
    TG_SURF.travertineAshlar
  );
  k.frustum(
    hutU,
    0,
    baseY,
    hutL,
    hutW - cornerR * 0.75,
    wallH,
    hutL * 0.94,
    (hutW - cornerR * 0.75) * 0.94,
    daubDeep,
    TG_SURF.travertineAshlar
  );
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      k.cyl(
        hutU + su * (hutL / 2 - cornerR * 0.95),
        sv * (hutW / 2 - cornerR * 0.95),
        baseY,
        cornerR,
        wallH,
        daubWarm,
        10,
        cornerR * 0.93,
        TG_SURF.travertineAshlar
      );
    }
  }

  // Horizontal woven-wattle tie band & upper oak wall-plate beam
  k.box(
    hutU,
    0,
    baseY + wallH * 0.48,
    hutL + 0.05,
    hutW + 0.05,
    0.09,
    oak,
    TG_SURF.timberGrain,
    undefined,
    0,
    true
  );
  k.box(
    hutU,
    0,
    baseY + wallH - 0.11,
    hutL + 0.1,
    hutW + 0.1,
    0.12,
    darkOak,
    TG_SURF.timberGrain,
    undefined,
    0,
    true
  );

  // Exterior debarked oak post-ring seated in rock-cut postholes
  const postR = Math.max(0.065, Math.min(0.11, W * 0.026));
  for (const su of [-0.46, 0, 0.46]) {
    for (const sv of [-1, 1]) {
      k.cyl(
        hutU + su * hutL,
        sv * (hutW / 2 + postR * 0.35),
        y + plinthH * 0.5,
        postR,
        wallH + plinthH * 0.5,
        darkOak,
        7,
        postR * 0.88,
        TG_SURF.timberGrain
      );
    }
  }
  // Rear axial ridge-support king post (-u)
  k.cyl(
    hutU - hutL / 2 - postR * 0.35,
    0,
    y + plinthH * 0.5,
    postR * 1.08,
    wallH + plinthH * 0.5,
    darkOak,
    7,
    postR * 0.92,
    TG_SURF.timberGrain
  );

  // 3) Projecting Front Entrance Porch (Prothyron) at +u with Oak Posts & Thatched Hood
  const doorFaceU = hutU + hutL / 2;
  const porchEndU = L / 2 - 0.24;
  const porchDepth = Math.max(0.32, porchEndU - doorFaceU);
  const porchW = Math.min(hutW * 0.52, W * 0.42);
  const doorH = wallH * 0.82;

  // Tufa threshold step & dark interior hearth doorway framed in hewn oak
  k.box(
    doorFaceU + porchDepth / 2,
    0,
    y + plinthH * 0.55,
    porchDepth + 0.14,
    porchW + 0.2,
    plinthH * 0.5,
    tufa,
    TG_SURF.rusticAshlar
  );
  k.box(
    doorFaceU + 0.04,
    0,
    baseY,
    0.14,
    porchW * 0.62,
    doorH,
    "#2d1f15"
  );
  for (const sv of [-1, 1]) {
    // Door jambs
    k.box(
      doorFaceU + 0.06,
      sv * (porchW * 0.34),
      baseY,
      0.16,
      0.11,
      doorH + 0.08,
      darkOak,
      TG_SURF.timberGrain
    );
    // Forward prothyron porch posts
    k.cyl(
      porchEndU - postR,
      sv * (porchW * 0.44),
      y + plinthH * 0.6,
      postR * 0.92,
      doorH + plinthH * 0.4,
      oak,
      7,
      postR * 0.82,
      TG_SURF.timberGrain
    );
  }
  // Oak porch lintel + small thatched prothyron gable hood
  k.box(
    (doorFaceU + porchEndU) / 2,
    0,
    baseY + doorH,
    porchDepth + 0.12,
    porchW + 0.12,
    0.11,
    darkOak,
    TG_SURF.timberGrain
  );
  k.gable(
    (doorFaceU + porchEndU) / 2,
    0,
    baseY + doorH + 0.09,
    porchDepth + 0.18,
    porchW + 0.34,
    Math.min(0.58, wallH * 0.36),
    thatchGold,
    TG_SURF.thatchRoof,
    darkOak
  );

  // 4) Steep Multi-Layer Reed-Thatch Capanna Roof (hipped skirt + gabled smoke-vent crest + horn rafters)
  const eaveY = baseY + wallH - 0.14;
  const roofH = Math.max(1.2, H - (eaveY - y));
  const roofSpanL = L - 0.3;
  const roofSpanW = W - 0.24;

  // Lower sweeping hipped reed-thatch skirt overhanging the wattle walls
  k.hip(
    0,
    0,
    eaveY,
    roofSpanL,
    roofSpanW,
    roofH * 0.58,
    thatchBase,
    TG_SURF.thatchRoof
  );

  // Upper steep thatched gable crest with dark smoke-vent openings (abbaini) at both apex ends
  const crestL = roofSpanL * 0.66;
  const crestW = roofSpanW * 0.64;
  const crestBaseY = eaveY + roofH * 0.36;
  const crestH = roofH * 0.64;
  k.gable(
    0,
    0,
    crestBaseY,
    crestL,
    crestW,
    crestH,
    thatchGold,
    TG_SURF.thatchRoof,
    "#3a291c"
  );

  // Lashed reed ridge bundle along the crest
  const apexY = eaveY + roofH;
  k.box(
    0,
    0,
    apexY - 0.16,
    crestL + 0.24,
    0.26,
    0.18,
    thatchCrest,
    TG_SURF.thatchRoof
  );

  // Iconic Latial crossed oak ridge-pole rafters (cantherii) projecting as V-horns along the crest
  const nRafterPairs = 4;
  for (let i = 0; i < nRafterPairs; i++) {
    const ru =
      -crestL * 0.42 +
      ((crestL * 0.84) * i) / Math.max(1, nRafterPairs - 1);
    // Straddling upper-slope ridge saddle-clamps securing the reed thatch
    for (const sv of [-1, 1]) {
      k.box(
        ru,
        sv * (crestW * 0.14),
        crestBaseY + crestH * 0.72,
        0.09,
        crestW * 0.34,
        0.09,
        darkOak,
        TG_SURF.timberGrain,
        undefined,
        0,
        true
      );
      // Crossed ridge-horn tips rising slightly above the thatch spine (within H + 0.18m)
      k.box(
        ru + sv * 0.03,
        sv * 0.13,
        apexY - 0.05,
        0.08,
        0.24,
        0.22,
        oak,
        TG_SURF.timberGrain,
        undefined,
        0,
        true
      );
    }
  }

  // 5) Archaic peperino pontifical boundary cippus & damp rock-cut channel bryophyte moss cushions
  if (L >= 3.8 && W >= 3.0) {
    const cipU = L / 2 - 0.36;
    const cipV = -W / 2 + 0.36;
    k.frustum(
      cipU,
      cipV,
      y + plinthH * 0.55,
      0.28,
      0.24,
      0.58,
      0.22,
      0.19,
      peperino,
      TG_SURF.rusticAshlar,
      0,
      true
    );
    k.dome(cipU, cipV, y + plinthH * 0.55 + 0.58, 0.12, 0.08, peperino, 8, undefined, true);
  }

  k.mossCushions(hutU - hutL * 0.22, hutW / 2 + 0.08, y + plinthH * 0.62, 1.2, 0.28, 4, 0.18);
  k.mossCushions(hutU + hutL * 0.15, -hutW / 2 - 0.08, y + plinthH * 0.62, 1.1, 0.28, 3, 0.17);
  k.mossCushions(-crestL * 0.2, crestW * 0.36, eaveY + 0.08, 0.9, 0.24, 3, 0.16);

  return k.out;
}

// ---------------------------------------------------------------------------------------------------
// Exported Rome Monument Shard m14
// ---------------------------------------------------------------------------------------------------

export const MONUMENT_SHARD_M14: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a2-jupiter",
      title:
        "Temple of Jupiter Optimus Maximus (rebuilt by Catulus, Vespasian and Domitian)",
      latinName: "Aedes Iovis Optimi Maximi Capitolini",
      category: "monument",
      culture: "roman",
      eraSpan: [-69, 1538],
      landmarkIds: ["a2-jupiter"],
      dimensionsM: [62, 53.5, 34],
      materials: [
        "Pentelic & Carrara marble",
        "Gilded bronze roof tiles (tegulae inauratae)",
        "Archaic cappellaccio & peperino tufa podium substructure",
        "Porphyry & giallo antico opus sectile",
      ],
      tinyGladeDetails: [
        "Exposed 6th-century BCE Tarquinian cappellaccio tufa foundation blocks along flanks & rear",
        "Hexastyle Corinthian peripteros sine postico with three-row deep pronaos and full-width rear wall",
        "Tripartite Capitoline Triad cella portals (Jupiter, Juno Regina, Minerva) with marble quoins",
        "Three-span sagging gilded-bronze tile roof with sacred Terminus sky-ring and apex triumphal quadriga",
        "Axial Ara Iovis sacrificial altar, parotid equestrian bronzes, bryophyte moss cushions, and climbing ivy",
      ],
      historicalSources: [
        "Vitruvius, De Architectura 3.3.5",
        "Dionysius of Halicarnassus, Roman Antiquities 4.61",
        "Procopius, Wars 3.5.4",
        "Mura Sommella, LTUR III s.v. Iuppiter Optimus Maximus Capitolinus, Aedes",
        "Platner-Ashby (1929) pp. 297-302; Lanciani FUR pl. 22 & Destruction of Ancient Rome",
      ],
      districtTag: "Capitolium",
      audit: {
        passed: true,
        auditedBy: "critic-c03",
        vertexCount: 17000,
        triangleCount: 8220,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes:
          "Raised sacred Terminus bronze sky-aperture ring cleanly onto the gilded-bronze ridge; verified Catulus/Vespasian/Domitian hexastyle peripteros sine postico, exposed Tarquinian cappellaccio blocks, tripartite Triad portals, and apex quadriga.",
      },
    },
    build: buildJupiterOptimusMaximus,
  },
  {
    meta: {
      id: "monument:rome:a2-juno-moneta",
      title: "Temple of Juno Moneta on the Arx",
      latinName: "Aedes Iunonis Monetae in Arce",
      category: "monument",
      culture: "roman",
      eraSpan: [-344, 700],
      landmarkIds: ["a2-juno-moneta"],
      dimensionsM: [30, 20, 16],
      materials: [
        "Aniene & Grotta Oscura tufa ashlar",
        "Peperino citadel rustication",
        "Limewash ochre & Pompeian red stucco",
        "Aged oak beams & 6-swatch kiln terracotta roof tiles",
      ],
      tinyGladeDetails: [
        "High Republican tufa podium with rusticated peperino Arx citadel buttresses",
        "Tetrastyle Tuscan deep pronaos with Pompeian-red lower column shafts and quoined tufa cella",
        "Wide overhanging sagging 6-swatch kiln terracotta roof with Etrusco-Italic antefixes",
        "Attached vaulted Officina Monetae (Roman Mint) strongroom wing with brick bullion-assaying chimney",
        "Three sculpted white sacred geese of Juno (Livy 5.47), sentinel Arx cypress, moss cushions, and ivy",
      ],
      historicalSources: [
        "Livy, Ab Urbe Condita 5.47, 6.20.13, 7.28",
        "Giannelli, LTUR III s.v. Iuno Moneta, Aedes",
        "Platner-Ashby (1929) pp. 289-290; Claridge Rome (Aracoeli garden tufa foundations)",
      ],
      districtTag: "Capitolium (Arx)",
      audit: {
        passed: true,
        auditedBy: "critic-c03",
        vertexCount: 9800,
        triangleCount: 4720,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Shifted front terracotta pediment relief proud of the eaves overhang and recessed Officina Monetae ground core behind its 3 peperino arches with safe arch-width clamping; verified sacred geese, assaying chimney, and tetrastyle Tuscan proportions.",
      },
    },
    build: buildJunoMoneta,
  },
  {
    meta: {
      id: "monument:rome:a2-insula-aracoeli",
      title: "Insula dell'Ara Coeli (Roman apartment block)",
      latinName: "Insula Capitolina (Via Giulio Romano)",
      category: "monument",
      culture: "roman",
      eraSpan: [125, 2100],
      landmarkIds: ["a2-insula-aracoeli"],
      dimensionsM: [39.2, 32.3, 18],
      materials: [
        "Hadrianic opus testaceum brick-faced concrete",
        "Travertine corbels, thresholds, stringcourses & quoins",
        "Capitoline tufa rock-cut rear substruction",
        "6-swatch kiln terracotta roof tiles & aged oak maeniana",
      ],
      tinyGladeDetails: [
        "Four-wing courtyard tenement enclosing an internal herringbone-brick cortile with wellhead & dolia",
        "Two-storey brick pier street porticus housing vaulted tabernae with plant-dyed linen shop awnings",
        "Surviving travertine-corbelled 3rd-storey vaulted balcony belt and 4th-storey wooden maeniana with flowerboxes",
        "Multi-wing sagging 6-swatch kiln terracotta roofs, brick chimneys, and upper belfry gable (San Biagio)",
        "Capitoline cliff tufa substructure with climbing Hedera ivy and damp courtyard moss cushions",
      ],
      historicalSources: [
        "Claridge, Rome: An Oxford Archaeological Guide pp. 262-264",
        "Coarelli, Rome and Environs pp. 42-43",
        "Packer (1968-69), La casa di Via Giulio Romano, BCAR 81; Lanciani FUR pl. 22",
      ],
      districtTag: "Capitolium",
      audit: {
        passed: true,
        auditedBy: "critic-c03",
        vertexCount: 14600,
        triangleCount: 7060,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes:
          "Verified 5-storey Hadrianic opus testaceum cortile insula, outward-facing side and front maeniana, corbelled travertine 3rd-storey gallery, tabernae linen awnings, and San Biagio rooftop belfry strictly inside 39.2x32.3m.",
      },
    },
    build: buildInsulaAraCoeli,
  },
  {
    meta: {
      id: "monument:rome:a2-huts",
      title: "Huts of the Germalus (Casa Romuli)",
      latinName: "Casa Romuli (Tugurium Romuli in Germalo)",
      category: "monument",
      culture: "roman",
      eraSpan: [-850, 400],
      landmarkIds: ["a2-huts"],
      dimensionsM: [4.9, 3.6, 4],
      materials: [
        "Debarked oak post-ring & crossed cantherii rafters",
        "Sun-dried ochre clay wattle-and-daub (opus craticium)",
        "Bundled reed & golden straw thatch",
        "Rock-cut cappellaccio & peperino tufa shelf",
      ],
      tinyGladeDetails: [
        "Excavated 4.9 x 3.6 m Puglisi Hut A rock-cut tufa platform with perimeter rainwater drainage channel",
        "Rounded-oblong battered clay-daub walls framed by exterior oak post-ring and woven wattle tie-beam",
        "Projecting front prothyron porch with hewn oak jambs and thatched entrance hood",
        "Multi-layer hipped-gable reed-thatch capanna roof with triangular smoke-vent abbaini and crossed horn-rafters",
        "Archaic peperino pontifical boundary cippus and damp drip-trench bryophyte moss cushions",
      ],
      historicalSources: [
        "Dionysius of Halicarnassus, Roman Antiquities 1.79.11",
        "Vitruvius, De Architectura 2.1.5",
        "Puglisi (1951) Gli abitatori primitivi del Palatino; Carandini, Rome: Day One",
        "Platner-Ashby (1929) pp. 101-102; Regionary Catalogues (Notitia Regio X); LTUR I s.v. Casa Romuli",
      ],
      districtTag: "Palatine (Germalus)",
      audit: {
        passed: true,
        auditedBy: "critic-c03",
        vertexCount: 3120,
        triangleCount: 1480,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Tightened upper-slope oak thatch saddle-clamps to hug the capanna roof pitch; verified Puglisi Hut A 4.9x3.6m rock-cut tufa shelf, post-ring, prothyron porch, smoke-vent abbaini, and pontifical cippus.",
      },
    },
    build: buildGermalusHuts,
  },
];
