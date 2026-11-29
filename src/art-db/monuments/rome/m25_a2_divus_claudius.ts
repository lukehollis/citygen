// Rome Monument Shard m25 — Regio II Caelimontium (Mons Caelius)
// Bespoke Tiny Glade 3D monument blueprints for:
//   1. `a2-divus-claudius`       — Temple of the Deified Claudius (Claudianum)
//   2. `a2-castra-peregrina`     — Castra Peregrina (Barracks of the Provincial Soldiers)
//   3. `a2-arch-dolabella`       — Arch of Dolabella and Silanus (Porta Caelimontana / Arcus Neroniani)
//   4. `a2-santi-giovanni-paolo` — Santi Giovanni e Paolo (Titulus Pammachii) & Roman Houses Beneath

import {
  makeFacadeSurf,
  TG_ROMAN_PALETTE,
  TG_SURF,
  TgCityKit,
} from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { FACADE, mix, shade, type Solid } from "@/worlds/cities/engine/solids";

// ---------------------------------------------------------------------------------------------------
// 1. Temple of the Deified Claudius (Templum Divi Claudii / Claudianum) — `a2-divus-claudius`
// Begun after 54 CE by Agrippina the Younger, converted along its eastern terrace into a monumental
// nymphaeum for Nero's Domus Aurea, and completed & dedicated by Vespasian c. 75 CE (Suet. Vesp. 9;
// Martial, Spect. 2; Forma Urbis Romae frr. 4a-b, 5; Platner-Ashby 120-123; LTUR I, 277-279).
// ---------------------------------------------------------------------------------------------------
function buildDivusClaudius(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(18, ctx.p.L);
  const W = Math.max(14, ctx.p.W);
  const H = Math.max(12, ctx.p.H);
  const y = ctx.p.y;

  const travertine = TG_ROMAN_PALETTE.travertine;
  const travertineWarm = TG_ROMAN_PALETTE.travertineWarm;
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const tileBase = k.pickKilnTile();

  // Keep overhangs, plinth moldings, and statuary strictly bounded within [-L/2, +L/2] x [-W/2, +W/2]
  const useL = Math.max(14, L - 1.8);
  const useW = Math.max(10, W - 1.8);

  // Sacred travertine forecourt apron at +u for the open-air sacrificial altar (ara)
  const apronL = Math.min(3.0, useL * 0.08);
  const podL = Math.max(11, useL - apronL);
  const podW = Math.max(9, useW - 0.6);
  const podU = -apronL / 2;
  const podH = Math.max(2.6, H * 0.22);

  // Paved forecourt apron + horned marble sacrificial ara before the temple stairs
  const apronU = useL / 2 - apronL / 2;
  k.box(
    apronU,
    0,
    y,
    apronL + 0.4,
    podW * 0.88,
    0.22,
    shade(travertine, 0.96),
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );
  const araU = useL / 2 - apronL * 0.46;
  const araW = Math.min(2.4, podW * 0.14);
  const araD = Math.min(1.25, apronL * 0.48);
  k.box(araU, 0, y + 0.22, araD + 0.36, araW + 0.36, 0.26, travertine, TG_SURF.travertineAshlar, undefined, 0, true);
  k.box(araU, 0, y + 0.48, araD, araW, 0.86, marble, TG_SURF.grandAshlar, undefined, 0, true);
  k.box(araU, 0, y + 1.34, araD + 0.24, araW + 0.24, 0.18, shade(marble, 1.03), undefined, undefined, 0, true);
  for (const sv of [-1, 1]) {
    // Sculpted altar bolster horns (pulvini) + flanking bronze lustral tripods
    k.cyl(
      araU,
      sv * (araW / 2 - 0.12),
      y + 1.52,
      0.14,
      0.22,
      TG_ROMAN_PALETTE.gialloAntico,
      8,
      0.12,
      undefined,
      undefined,
      true
    );
    k.cyl(
      araU,
      sv * (podW * 0.34),
      y + 0.22,
      0.32,
      0.95,
      TG_ROMAN_PALETTE.agedBronze,
      8,
      0.42,
      undefined,
      undefined,
      true
    );
  }

  // High Roman podium with front marble stairs & parotid cheek-walls carrying bronze statues
  const { topY, stairDepth } = k.steppedPodium(podU, 0, y, podL, podW, podH, {
    stoneColor: travertine,
    marbleColor: marble,
    frontStairs: true,
    stairWidthFrac: 0.62,
    parotidStatues: true,
  });

  // Signature Claudian rusticated travertine (bugnato) blind-arch nymphaeum bays along podium flanks,
  // recalling Agrippina's rusticated substructures and Nero's Domus Aurea water-court conversion
  const flankLen = Math.max(4.2, podL - stairDepth - 1.6);
  const flankU = podU - stairDepth / 2;
  const nNicheBays = Math.max(3, Math.min(7, Math.round(flankLen / 4.2)));
  const baySpan = flankLen / Math.max(1, nNicheBays);

  for (const sv of [-1, 1]) {
    const faceV = sv * (podW / 2 + 0.08);
    k.arcade(
      flankU,
      faceV,
      y + podH * 0.18,
      flankLen,
      0.48,
      podH * 0.67,
      nNicheBays,
      Math.min(baySpan * 0.6, Math.max(0.5, (podH * 0.67 - 0.55) * 1.35)),
      podH * 0.42,
      travertineWarm,
      0,
      TG_SURF.rusticAshlar,
      true
    );
    // Rusticated Tuscan pilaster piers & projecting Claudian keystone blocks
    for (let b = 0; b <= nNicheBays; b++) {
      const pu = flankU - flankLen / 2 + b * baySpan;
      k.box(
        pu,
        faceV + sv * 0.12,
        y + podH * 0.18,
        0.44,
        0.32,
        podH * 0.67,
        shade(travertine, 0.95),
        TG_SURF.rusticAshlar,
        undefined,
        0,
        true
      );
      if (b < nNicheBays) {
        const midBayU = pu + baySpan * 0.5;
        k.box(
          midBayU,
          faceV + sv * 0.14,
          y + podH * 0.62,
          0.36,
          0.28,
          0.46,
          marble,
          TG_SURF.rusticAshlar,
          undefined,
          0,
          true
        );
      }
    }
    // Shallow cerulean nymphaeum springwater trough tucked along the podium plinth
    const troughV = sv * (podW / 2 + 0.34);
    if (Math.abs(troughV) + 0.36 < W / 2 - 0.15) {
      k.box(
        flankU,
        troughV,
        y + 0.04,
        flankLen * 0.78,
        0.58,
        0.34,
        travertine,
        TG_SURF.rusticAshlar,
        undefined,
        0,
        true
      );
      k.box(
        flankU,
        troughV,
        y + 0.28,
        flankLen * 0.74,
        0.42,
        0.12,
        TG_ROMAN_PALETTE.ceruleanWater,
        undefined,
        undefined,
        0,
        true
      );
    }
  }

  // Rear podium rusticated blind arcade (-u)
  const rearFaceU = podU - podL / 2 - 0.08;
  const rearArcW = Math.max(4.0, podW - 2.2);
  const nRearBays = Math.max(3, Math.round(rearArcW / 4.4));
  k.arcade(
    rearFaceU,
    0,
    y + podH * 0.18,
    rearArcW,
    0.46,
    podH * 0.67,
    nRearBays,
    Math.min((rearArcW / Math.max(1, nRearBays)) * 0.58, Math.max(0.5, (podH * 0.67 - 0.55) * 1.35)),
    podH * 0.42,
    travertineWarm,
    Math.PI / 2,
    TG_SURF.rusticAshlar,
    true
  );

  // Hexastyle prostyle Corinthian superstructure (Forma Urbis Romae fr. 5: 6 front columns, deep 3-bay porch)
  const nFront = Math.max(4, Math.min(10, ctx.lm?.columns ?? 6));
  const roofW = Math.max(8, podW - 1.0);
  const roofPitch = 0.175;
  const entH = Math.max(1.5, H * 0.12);
  const roofH = roofW * roofPitch;
  const colH = Math.max(4.0, H - podH - entH - roofH);

  const colSpanV = Math.max(6, roofW - 1.8);
  const sp = colSpanV / Math.max(1, nFront - 1);
  const colR = Math.min(0.82, Math.max(0.32, sp * 0.145));
  const frontColU = podU + podL / 2 - stairDepth - 0.85;

  // Front hexastyle Corinthian row in fluted Carrara marble
  k.colRow(
    frontColU,
    -colSpanV / 2,
    frontColU,
    colSpanV / 2,
    nFront,
    topY,
    colH,
    colR,
    "corinthian",
    marble
  );

  // Deep prostyle porch return columns (two deep lateral bays + inner pronaos columns)
  const porchStep = Math.min(sp * 0.9, (podL - stairDepth) * 0.14);
  for (const rowIdx of [1, 2]) {
    const ru = frontColU - rowIdx * porchStep;
    for (const sv of [-1, 1]) {
      k.col(ru, sv * (colSpanV / 2), topY, colR, colH, "corinthian", marble);
    }
  }
  if (nFront >= 6) {
    const innerV = colSpanV / 2 - sp;
    for (const sv of [-1, 1]) {
      k.col(
        frontColU - porchStep,
        sv * innerV,
        topY,
        colR * 0.94,
        colH,
        "corinthian",
        TG_ROMAN_PALETTE.gialloAntico
      );
    }
  }

  // Ashlar cella with quoins, engaged Corinthian pseudoperipteral columns, and monumental bronze portal
  const cellaFrontU = frontColU - porchStep * 2.75;
  const cellaBackU = podU - podL / 2 + 1.05;
  const cellaL = Math.max(5.0, cellaFrontU - cellaBackU);
  const cellaU = (cellaBackU + cellaFrontU) / 2;
  const cellaW = Math.max(5.6, colSpanV - 0.5);

  k.quoinedWallBox(cellaU, 0, topY, cellaL, cellaW, colH, {
    wallColor: travertineWarm,
    quoinColor: marble,
    dadoColor: shade(TG_ROMAN_PALETTE.porphyry, 1.08),
    surf: makeFacadeSurf(FACADE.temple, colH, topY, Math.max(2.8, sp), true),
    floors: 1,
    quoins: true,
  });

  // Engaged Corinthian half-columns along the cella flanks & rear wall
  const nCellaSide = Math.max(4, Math.round(cellaL / Math.max(2.2, sp * 0.92)) + 1);
  for (const sv of [-1, 1]) {
    k.colRow(
      cellaBackU + 0.35,
      sv * (cellaW / 2 + 0.14),
      cellaFrontU - 0.35,
      sv * (cellaW / 2 + 0.14),
      nCellaSide,
      topY,
      colH,
      colR * 0.82,
      "corinthian",
      marble
    );
  }
  if (nFront >= 4) {
    k.colRow(
      cellaBackU - 0.14,
      -cellaW / 2 + sp * 0.85,
      cellaBackU - 0.14,
      cellaW / 2 - sp * 0.85,
      Math.max(2, nFront - 2),
      topY,
      colH,
      colR * 0.8,
      "corinthian",
      marble
    );
  }

  // Monumental pronaos cella portal with marble frame, console cornice hood, and bronze valve doors
  const doorW = Math.min(cellaW * 0.32, 4.8);
  const doorH = colH * 0.68;
  k.box(cellaFrontU + 0.18, 0, topY, 0.38, doorW + 1.15, doorH + 0.72, marble, TG_SURF.grandAshlar);
  k.box(cellaFrontU + 0.3, 0, topY + doorH + 0.55, 0.62, doorW + 1.7, 0.46, shade(marble, 1.04));
  k.box(cellaFrontU + 0.28, 0, topY + 0.08, 0.24, doorW, doorH, TG_ROMAN_PALETTE.agedBronze);
  // Central doorstile + gilt-bronze lion-head ring bosses
  k.box(cellaFrontU + 0.36, 0, topY + 0.08, 0.14, 0.18, doorH, TG_ROMAN_PALETTE.giltBronze, undefined, undefined, 0, true);
  for (const sv of [-1, 1]) {
    k.cyl(
      cellaFrontU + 0.38,
      sv * (doorW * 0.24),
      topY + doorH * 0.44,
      0.2,
      0.14,
      TG_ROMAN_PALETTE.giltBronze,
      8,
      undefined,
      undefined,
      undefined,
      true
    );
    // Pronaos flank aedicula niches housing imperial Divus/Agrippina portrait statues
    if (cellaW > doorW + 4.4) {
      const nicheV = sv * (cellaW * 0.34);
      k.box(
        cellaFrontU + 0.14,
        nicheV,
        topY + colH * 0.18,
        0.28,
        1.45,
        colH * 0.42,
        shade(TG_ROMAN_PALETTE.porphyry, 0.92),
        undefined,
        undefined,
        0,
        true
      );
      k.statue(
        cellaFrontU + 0.34,
        nicheV,
        topY + colH * 0.2,
        Math.min(2.4, colH * 0.32),
        marble,
        false,
        false
      );
    }
  }

  // Classical 3-course Corinthian entablature, sculpted pediment, and Tiny Glade sagging 6-swatch kiln roof
  const roofSpanL = Math.max(8, frontColU + 0.85 - (cellaBackU - 0.85));
  const roofCenterU = (frontColU + cellaBackU) / 2;
  const entY = topY + colH;

  k.box(roofCenterU, 0, entY, roofSpanL, roofW, entH * 0.44, marble, TG_SURF.grandAshlar);
  k.box(roofCenterU, 0, entY + entH * 0.44, roofSpanL + 0.16, roofW + 0.16, entH * 0.32, travertineWarm);
  k.box(roofCenterU, 0, entY + entH * 0.76, roofSpanL + 0.92, roofW + 0.92, entH * 0.24, shade(marble, 1.04));

  const roofBaseY = entY + entH;
  const apexY = roofBaseY + roofH;
  k.saggingGableRoof(
    roofCenterU,
    0,
    roofBaseY,
    Math.max(5, roofSpanL + 0.15),
    Math.max(5, roofW + 0.15),
    roofH,
    {
      roofColor: mix(tileBase, TG_ROMAN_PALETTE.kilnTiles[1], 0.3),
      gableWallColor: marble,
      sagAmount: Math.min(0.22, roofH * 0.06),
      eaveOverhang: 0.48,
      segments: 4,
      antefixes: true,
    }
  );
  // Sculpted pediment tympanum relief panels & gilt-bronze corner Victory acroteria
  for (const su of [-1, 1]) {
    const pedU = roofCenterU + su * (roofSpanL / 2 + 0.56);
    k.box(pedU, 0, roofBaseY + 0.14, 0.24, roofW * 0.48, roofH * 0.44, shade(marble, 0.94), undefined, undefined, 0, true);
    for (const sv of [-1, 1]) {
      const av = sv * (roofW / 2 + 0.32);
      k.box(pedU, av, roofBaseY, 0.62, 0.62, 0.48, marble, undefined, undefined, 0, true);
      k.cyl(pedU, av, roofBaseY + 0.48, 0.24, 0.92, TG_ROMAN_PALETTE.giltBronze, 6, 0.08, undefined, undefined, true);
    }
  }

  // Gilt-bronze Apotheosis Quadriga of Divus Claudius crowning the front pediment apex
  const quadScale = Math.min(3.1, roofW * 0.12);
  const quadU = Math.min(L / 2 - quadScale * 0.65, roofCenterU + roofSpanL / 2 - 0.9);
  k.quadriga(quadU, 0, apexY - 0.18, quadScale, 0, TG_ROMAN_PALETTE.giltBronze);

  // Cozy Tiny Glade bryophyte moss cushions on the podium plinth ledge, climbing ivy, and sacred cypresses
  for (const sv of [-1, 1]) {
    k.mossCushions(flankU + flankLen * 0.18, sv * (podW / 2 + 0.14), y + podH * 0.18 + 0.04, 2.6, 0.35, 4, 0.34);
    k.climbingIvy(
      flankU - flankLen * 0.22,
      sv * (podW / 2 + 0.12),
      y + 0.25,
      podH * 0.78,
      sv > 0 ? Math.PI / 2 : -Math.PI / 2
    );
    const cypU = Math.max(-L / 2 + 1.3, podU - podL / 2 + 0.2);
    const cypV = sv * Math.min(W / 2 - 1.3, podW / 2 + 0.15);
    k.cypress(cypU, cypV, y, Math.min(10.5, H * 0.44));
  }
  k.mossCushions(rearFaceU - 0.1, 0, y + 0.12, 0.4, rearArcW * 0.55, 5, 0.38);

  return k.out;
}

// ---------------------------------------------------------------------------------------------------
// 2. Castra Peregrina (Barracks of the Provincial Soldiers) — `a2-castra-peregrina`
// Trajanic-Severan brick castra on the Caelian housing detached provincial legionaries (frumentarii &
// speculatores) under the princeps peregrinorum, featuring the fortified brick curtain & gates,
// central Principia, contubernia barracks with timber porticoes, and the excavated Caelian Sanctuary
// of Iuppiter Redux with marble votive ships (navicellae) (Baillie Reynolds 1923; Colini 1944; LTUR I, 249).
// ---------------------------------------------------------------------------------------------------
function buildCastraPeregrina(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(42, ctx.p.L);
  const W = Math.max(30, ctx.p.W);
  const H = Math.max(7.5, ctx.p.H);
  const y = ctx.p.y;

  const brick = TG_ROMAN_PALETTE.opusBrick;
  const brickDark = TG_ROMAN_PALETTE.opusBrickDark;
  const travertine = TG_ROMAN_PALETTE.travertine;
  const marble = TG_ROMAN_PALETTE.carraraMarble;

  const cL = Math.max(36, L - 2.4);
  const cW = Math.max(24, W - 2.4);
  const wallH = Math.max(4.6, H * 0.62);
  const wallT = Math.min(2.4, Math.max(1.3, cW * 0.026));

  // 1. Grounded camp courtyard apron + basalt Via Principalis & Via Praetoria crossroads
  k.box(
    0,
    0,
    y,
    cL - 0.8,
    cW - 0.8,
    0.16,
    shade(travertine, 0.88),
    TG_SURF.travertineAshlar,
    TG_SURF.cobbleCourt
  );

  const viaPrincU = cL * 0.08;
  const roadW = Math.min(6.4, Math.max(3.2, cW * 0.07));
  // Via Principalis running across v between Portae Principales
  k.box(
    viaPrincU,
    0,
    y + 0.16,
    roadW,
    cW - wallT * 1.4,
    0.08,
    TG_ROMAN_PALETTE.silexBasalt,
    TG_SURF.silexBasalt,
    TG_SURF.silexBasalt
  );
  // Via Praetoria running from Principia to Porta Praetoria (+u) & Via Decumana to (-u)
  const praetLen = Math.max(4, cL / 2 - wallT * 0.7 - viaPrincU);
  k.box(
    viaPrincU + praetLen / 2,
    0,
    y + 0.16,
    praetLen,
    roadW * 1.08,
    0.08,
    TG_ROMAN_PALETTE.silexBasalt,
    TG_SURF.silexBasalt,
    TG_SURF.silexBasalt
  );
  const decumStartU = -cL * 0.21;
  const decumLen = Math.max(3, cL / 2 - wallT * 0.7 + decumStartU);
  k.box(
    -cL / 2 + wallT * 0.7 + decumLen / 2,
    0,
    y + 0.16,
    decumLen,
    roadW * 0.9,
    0.08,
    TG_ROMAN_PALETTE.silexBasalt,
    TG_SURF.silexBasalt,
    TG_SURF.silexBasalt
  );

  // Helper: fortified opus testaceum curtain segment with battered plinth, stringcourse & brick merlons
  const addCurtainSpan = (
    u0: number,
    v0: number,
    u1: number,
    v1: number
  ): void => {
    const len = Math.hypot(u1 - u0, v1 - v0);
    if (len < 1.2) return;
    const midU = (u0 + u1) / 2;
    const midV = (v0 + v1) / 2;
    const ang = Math.atan2(v1 - v0, u1 - u0);
    const socleH = wallH * 0.22;
    k.frustum(
      midU,
      midV,
      y,
      len,
      wallT + 0.45,
      socleH,
      len,
      wallT,
      brickDark,
      TG_SURF.opusTestaceum,
      ang
    );
    k.box(
      midU,
      midV,
      y + socleH,
      len,
      wallT,
      wallH - socleH,
      brick,
      TG_SURF.opusTestaceum,
      TG_SURF.brickHerringbone,
      ang
    );
    k.box(
      midU,
      midV,
      y + wallH - 0.26,
      len + 0.12,
      wallT + 0.28,
      0.26,
      travertine,
      TG_SURF.travertineAshlar,
      undefined,
      ang,
      true
    );
    const nMerl = Math.max(1, Math.floor(len / 2.1));
    for (let m = 0; m < nMerl; m++) {
      const f = (m + 0.5) / Math.max(1, nMerl);
      k.box(
        u0 + (u1 - u0) * f,
        v0 + (v1 - v0) * f,
        y + wallH,
        0.98,
        wallT * 0.38,
        0.86,
        brick,
        TG_SURF.opusTestaceum,
        undefined,
        ang,
        true
      );
    }
  };

  // 2. Corner watchtowers & four twin-towered castra gates
  const cornerW = Math.min(5.8, Math.max(3.4, cW * 0.066));
  const cornerH = H * 0.84;
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      const tu = su * (cL / 2 - cornerW / 2);
      const tv = sv * (cW / 2 - cornerW / 2);
      k.quoinedWallBox(tu, tv, y, cornerW, cornerW, cornerH, {
        wallColor: brick,
        quoinColor: travertine,
        surf: TG_SURF.opusTestaceum,
        floors: 2,
        quoins: true,
      });
      k.box(
        tu,
        tv,
        y + cornerH - 0.24,
        cornerW + 0.4,
        cornerW + 0.4,
        0.28,
        travertine,
        TG_SURF.travertineAshlar
      );
      k.pyr(
        tu,
        tv,
        y + cornerH + 0.04,
        cornerW + 0.55,
        cornerW + 0.55,
        H * 0.16,
        k.pickKilnTile(),
        TG_SURF.terracottaRoof
      );
    }
  }

  // Helper: arched camp gate flanked by twin brick gate-towers
  const gatePassageSpan = Math.min(8.6, Math.max(4.8, roadW * 1.32));
  const gateTowerW = Math.min(4.2, Math.max(2.6, wallT * 1.55));
  const gateTotalSpan = gatePassageSpan + gateTowerW * 2;

  const addCampGate = (gu: number, gv: number, turn: number, grand: boolean): void => {
    const gh = grand ? H * 0.82 : H * 0.74;
    const th = grand ? H * 0.9 : H * 0.82;
    const ct = Math.cos(turn);
    const st = Math.sin(turn);
    k.arcade(
      gu,
      gv,
      y,
      gatePassageSpan,
      wallT + 0.55,
      gh,
      grand ? 2 : 1,
      grand ? gatePassageSpan * 0.34 : gatePassageSpan * 0.58,
      gh * 0.56,
      brick,
      turn,
      TG_SURF.opusTestaceum
    );
    k.box(
      gu,
      gv,
      y + gh - 0.28,
      gatePassageSpan + 0.3,
      wallT + 0.85,
      0.34,
      travertine,
      TG_SURF.travertineAshlar,
      undefined,
      turn
    );
    // Travertine dedicatory inscription slab above the arch
    k.box(
      gu,
      gv,
      y + gh * 0.72,
      gatePassageSpan * 0.56,
      wallT + 0.72,
      gh * 0.16,
      marble,
      TG_SURF.grandAshlar,
      undefined,
      turn,
      true
    );
    for (const sSide of [-1, 1]) {
      const lx = sSide * (gatePassageSpan / 2 + gateTowerW / 2);
      const tx = gu + lx * ct;
      const tz = gv + lx * st;
      k.quoinedWallBox(tx, tz, y, gateTowerW, wallT + 1.1, th, {
        wallColor: brickDark,
        quoinColor: travertine,
        surf: TG_SURF.opusTestaceum,
        floors: 2,
        turn,
        quoins: true,
      });
      k.hip(
        tx,
        tz,
        y + th,
        gateTowerW + 0.45,
        wallT + 1.5,
        H * 0.14,
        k.pickKilnTile(),
        TG_SURF.terracottaRoof,
        turn
      );
    }
  };

  // Porta Praetoria (+u), Porta Decumana (-u), Portae Principales (+v, -v at viaPrincU)
  addCampGate(cL / 2 - wallT * 0.65, 0, Math.PI / 2, true);
  addCampGate(-cL / 2 + wallT * 0.65, 0, Math.PI / 2, false);
  addCampGate(viaPrincU, cW / 2 - wallT * 0.65, 0, false);
  addCampGate(viaPrincU, -cW / 2 + wallT * 0.65, 0, false);

  // Connect corners and gates with fortified brick curtain walls
  for (const su of [-1, 1]) {
    const cu = su * (cL / 2 - wallT / 2);
    addCurtainSpan(cu, -cW / 2 + cornerW, cu, -gateTotalSpan / 2);
    addCurtainSpan(cu, gateTotalSpan / 2, cu, cW / 2 - cornerW);
  }
  for (const sv of [-1, 1]) {
    const cv = sv * (cW / 2 - wallT / 2);
    addCurtainSpan(-cL / 2 + cornerW, cv, viaPrincU - gateTotalSpan / 2, cv);
    addCurtainSpan(viaPrincU + gateTotalSpan / 2, cv, cL / 2 - cornerW, cv);
  }

  // 3. Central Principia (Headquarters of the princeps peregrinorum) facing Via Principalis (+u)
  const inW = Math.max(18, cW - wallT * 2 - 4.4);
  const prinL = Math.max(12, cL * 0.23);
  const prinW = Math.max(12, inW * 0.42);
  const prinFrontU = viaPrincU - roadW / 2 - 1.2;
  const prinU = prinFrontU - prinL / 2;

  // Paved Principia peristyle court
  k.box(
    prinU,
    0,
    y + 0.16,
    prinL,
    prinW,
    0.18,
    travertine,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );

  // Rear Basilica Principiorum cross-hall
  const basD = prinL * 0.34;
  const basU = prinU - prinL / 2 + basD / 2 + prinL * 0.12;
  const basH = H * 0.76;
  k.quoinedWallBox(basU, 0, y + 0.34, basD, prinW, basH, {
    wallColor: TG_ROMAN_PALETTE.limewashOchre,
    quoinColor: travertine,
    dadoColor: TG_ROMAN_PALETTE.pompeianRed,
    floors: 2,
    quoins: true,
  });
  k.saggingGableRoof(basU, 0, y + 0.34 + basH, prinW, basD, H * 0.21, {
    roofColor: k.pickKilnTile(),
    gableWallColor: TG_ROMAN_PALETTE.limewashOchre,
    turn: Math.PI / 2,
    eaveOverhang: 0.36,
    segments: 4,
    antefixes: true,
  });

  // Elevated Aedes Signorum (shrine of the detachment's standards & imperial imagines)
  const aedesL = prinL * 0.28;
  const aedesW = prinW * 0.32;
  const aedesU = prinU - prinL / 2 + aedesL / 2;
  const aedesH = H * 0.84;
  const aedesPorchH = Math.max(basH * 0.98, aedesH * 0.88);
  k.quoinedWallBox(aedesU, 0, y + 0.34, aedesL, aedesW, aedesH, {
    wallColor: brick,
    quoinColor: marble,
    surf: TG_SURF.opusTestaceum,
    floors: 1,
    quoins: true,
  });
  const porchColU = basU + basD / 2 + 0.9;
  k.colRow(
    porchColU,
    -aedesW * 0.42,
    porchColU,
    aedesW * 0.42,
    4,
    y + 0.34,
    aedesPorchH,
    0.34,
    "corinthian",
    marble
  );
  k.pedimentedRoof(
    (aedesU + porchColU) / 2,
    0,
    y + 0.34 + aedesPorchH,
    porchColU - (aedesU - aedesL / 2) + 0.5,
    aedesW + 0.4,
    H * 0.08,
    {
      marbleColor: marble,
      roofColor: k.pickKilnTile(),
      pitch: 0.16,
      acroteria: true,
    }
  );

  // Flanking Principia dispatch offices (tabularia of the frumentarii) + internal Tuscan colonnades
  const courtLen = prinFrontU - (basU + basD / 2) - 0.6;
  const courtCenterU = (prinFrontU + basU + basD / 2) / 2;
  const officeW = Math.max(2.6, prinW * 0.18);
  const officeH = H * 0.5;
  for (const sv of [-1, 1]) {
    const ov = sv * (prinW / 2 - officeW / 2);
    k.quoinedWallBox(courtCenterU, ov, y + 0.34, courtLen, officeW, officeH, {
      wallColor: TG_ROMAN_PALETTE.limewashCream,
      quoinColor: travertine,
      dadoColor: TG_ROMAN_PALETTE.pompeianOchre,
      floors: 1,
      quoins: true,
    });
    k.saggingGableRoof(courtCenterU, ov, y + 0.34 + officeH, courtLen, officeW, H * 0.14, {
      roofColor: k.pickKilnTile(),
      gableWallColor: TG_ROMAN_PALETTE.limewashCream,
      eaveOverhang: 0.28,
      segments: 3,
    });
    const colV = sv * (prinW / 2 - officeW - 0.95);
    k.colRow(
      courtCenterU - courtLen * 0.4,
      colV,
      courtCenterU + courtLen * 0.4,
      colV,
      Math.max(4, Math.round(courtLen / 3.2)),
      y + 0.34,
      officeH * 0.88,
      0.24,
      "tuscan",
      travertine,
      TG_ROMAN_PALETTE.pompeianRed
    );
  }
  // Arched brick groma/propylon screen at Principia entrance + imperial equestrian bronze statue
  const screenSpan = Math.max(6, prinW - officeW * 1.8);
  const screenH = officeH * 1.05;
  k.arcade(
    prinFrontU - 0.55,
    0,
    y + 0.34,
    screenSpan,
    1.1,
    screenH,
    3,
    Math.min(screenSpan * 0.22, Math.max(0.8, (screenH - 0.7) * 1.3)),
    screenH * 0.58,
    brick,
    Math.PI / 2,
    TG_SURF.opusTestaceum
  );
  k.statue(
    courtCenterU,
    0,
    y + 0.34,
    Math.min(3.2, H * 0.34),
    TG_ROMAN_PALETTE.giltBronze,
    true,
    true
  );

  // 4. Excavated Caelian Sanctuary of Iuppiter Redux & Marble Votive Navicellae (-v latera praetorii)
  const sacU = prinU;
  const sacV = -(prinW / 2 + (inW / 2 - prinW / 2) * 0.52);
  const sacL = Math.min(24, prinL * 0.76);
  const sacW = Math.max(8, (inW / 2 - prinW / 2) * 0.78);

  // Sacred temenos terrace & low brick peribolos curb
  k.box(
    sacU,
    sacV,
    y + 0.16,
    sacL,
    sacW,
    0.22,
    travertine,
    TG_SURF.travertineAshlar,
    TG_SURF.opusSectileSquare
  );
  const shrineL = sacL * 0.44;
  const shrineW = Math.min(7.6, sacW * 0.58);
  const shrineU = sacU - sacL * 0.22;
  const shrinePodH = Math.max(1.2, H * 0.15);
  const { topY: shrineTopY, stairDepth: shrineStairD } = k.steppedPodium(
    shrineU,
    sacV,
    y + 0.38,
    shrineL,
    shrineW,
    shrinePodH,
    {
      stoneColor: travertine,
      marbleColor: marble,
      frontStairs: true,
      stairWidthFrac: 0.68,
    }
  );
  const shrineColH = H * 0.42;
  const shrineCellaL = Math.max(2.6, (shrineL - shrineStairD) * 0.62);
  k.quoinedWallBox(
    shrineU - shrineL / 2 + shrineCellaL / 2 + 0.3,
    sacV,
    shrineTopY,
    shrineCellaL,
    shrineW - 0.9,
    shrineColH,
    {
      wallColor: marble,
      quoinColor: TG_ROMAN_PALETTE.gialloAntico,
      surf: TG_SURF.grandAshlar,
      floors: 1,
      quoins: false,
    }
  );
  k.colRow(
    shrineU + shrineL / 2 - shrineStairD - 0.45,
    sacV - (shrineW - 1.1) / 2,
    shrineU + shrineL / 2 - shrineStairD - 0.45,
    sacV + (shrineW - 1.1) / 2,
    4,
    shrineTopY,
    shrineColH,
    0.26,
    "corinthian",
    TG_ROMAN_PALETTE.gialloAntico
  );
  k.pedimentedRoof(
    shrineU - shrineStairD * 0.45,
    sacV,
    shrineTopY + shrineColH,
    shrineL - shrineStairD + 0.4,
    shrineW - 0.3,
    H * 0.08,
    {
      marbleColor: marble,
      friezeColor: TG_ROMAN_PALETTE.gialloAntico,
      roofColor: TG_ROMAN_PALETTE.kilnTiles[0],
      pitch: 0.2,
      acroteria: true,
    }
  );

  // Two sculpted Carrara marble votive ships (Navicellae) dedicated by provincial frumentarii
  const navBaseU = sacU + sacL * 0.22;
  for (const sNav of [-1, 1]) {
    const nv = sacV + sNav * Math.min(2.6, sacW * 0.24);
    // Ashlar votive pedestal
    k.box(navBaseU, nv, y + 0.38, 3.2, 1.2, 0.92, travertine, TG_SURF.travertineAshlar);
    k.box(navBaseU, nv, y + 1.3, 3.4, 1.35, 0.16, marble, TG_SURF.grandAshlar);
    // Sculpted marble ship hull + bronze prow rostrum + curved stern aplustre
    k.frustum(navBaseU, nv, y + 1.46, 2.7, 0.85, 0.56, 3.3, 1.08, marble, TG_SURF.grandAshlar);
    k.box(navBaseU + 1.75, nv, y + 1.54, 0.62, 0.24, 0.26, TG_ROMAN_PALETTE.agedBronze, undefined, undefined, 0, true);
    k.frustum(navBaseU + 1.58, nv, y + 1.8, 0.55, 0.38, 0.52, 0.24, 0.18, marble, undefined, 0, true);
    k.frustum(navBaseU - 1.55, nv, y + 1.82, 0.48, 0.42, 0.68, 0.2, 0.16, marble, undefined, 0, true);
  }

  // Opposite (+v latera praetorii): Horreum Frumentariorum (grain & commissariat storehouse) + camp lacus
  const horV = -sacV;
  const horL = sacL * 0.82;
  const horW = Math.min(9.5, sacW * 0.66);
  const horH = H * 0.6;
  k.quoinedWallBox(sacU - sacL * 0.08, horV, y + 0.16, horL, horW, horH, {
    wallColor: brick,
    quoinColor: travertine,
    surf: TG_SURF.opusTestaceum,
    floors: 2,
    quoins: true,
  });
  k.arcade(
    sacU - sacL * 0.08,
    horV - horW / 2 - 0.12,
    y + 0.16,
    horL * 0.92,
    0.45,
    horH * 0.54,
    Math.max(4, Math.round(horL / 3.6)),
    1.8,
    horH * 0.34,
    brickDark,
    0,
    TG_SURF.opusTestaceum,
    true
  );
  k.saggingGableRoof(sacU - sacL * 0.08, horV, y + 0.16 + horH, horL, horW, H * 0.19, {
    roofColor: k.pickKilnTile(),
    gableWallColor: brick,
    eaveOverhang: 0.35,
    segments: 3,
    antefixes: true,
  });
  // Stone camp water basin (lacus)
  const lacusU = sacU + sacL * 0.38;
  k.box(lacusU, horV - horW * 0.2, y + 0.16, 3.6, 2.6, 0.78, travertine, TG_SURF.travertineAshlar);
  k.box(lacusU, horV - horW * 0.2, y + 0.76, 3.0, 2.0, 0.2, TG_ROMAN_PALETTE.ceruleanWater);
  k.mossCushions(lacusU, horV - horW * 0.2, y + 0.22, 3.8, 2.8, 5, 0.34);

  // 5. Centuriae / Contubernia Barrack Ranges in Retentura (-u) and Praetentura (+u)
  const buildCenturiaBlock = (
    bu: number,
    bv: number,
    bLen: number,
    bWid: number,
    verandaDirV: number
  ): void => {
    if (bLen < 8 || bWid < 4.5) return;
    const bh = H * 0.54;
    const papilioLen = Math.min(6.4, bLen * 0.22);
    const bodyLen = bLen - papilioLen;
    const bodyU = bu - papilioLen / 2;
    const papU = bu + bLen / 2 - papilioLen / 2;
    const wallC = verandaDirV > 0 ? TG_ROMAN_PALETTE.limewashApricot : TG_ROMAN_PALETTE.limewashOchre;

    // Two-storey contubernia wing
    k.quoinedWallBox(bodyU, bv, y + 0.16, bodyLen, bWid * 0.76, bh, {
      wallColor: wallC,
      quoinColor: travertine,
      dadoColor: TG_ROMAN_PALETTE.pompeianRed,
      floors: 2,
      quoins: true,
    });
    k.saggingGableRoof(bodyU, bv, y + 0.16 + bh, bodyLen, bWid * 0.78, H * 0.17, {
      roofColor: k.pickKilnTile(),
      gableWallColor: wallC,
      eaveOverhang: 0.34,
      segments: 3,
    });

    // Taller Centurion's end-pavilion (papilio)
    const papH = H * 0.65;
    k.quoinedWallBox(papU, bv, y + 0.16, papilioLen, bWid * 0.92, papH, {
      wallColor: brick,
      quoinColor: travertine,
      surf: TG_SURF.opusTestaceum,
      floors: 2,
      quoins: true,
    });
    k.saggingGableRoof(papU, bv, y + 0.16 + papH, papilioLen, bWid * 0.94, H * 0.18, {
      roofColor: k.pickKilnTile(),
      gableWallColor: brick,
      eaveOverhang: 0.34,
      segments: 2,
      antefixes: true,
    });

    // Ground-floor Tuscan veranda portico & upper oak maenianum gallery
    const verV = bv + verandaDirV * (bWid * 0.46);
    const nCols = Math.max(4, Math.round(bodyLen / 3.4));
    k.colRow(
      bodyU - bodyLen * 0.44,
      verV,
      bodyU + bodyLen * 0.44,
      verV,
      nCols,
      y + 0.16,
      bh * 0.48,
      0.2,
      "tuscan",
      travertine,
      TG_ROMAN_PALETTE.pompeianRed
    );
    k.box(
      bodyU,
      bv + verandaDirV * (bWid * 0.42),
      y + 0.16 + bh * 0.48,
      bodyLen,
      bWid * 0.22,
      0.22,
      TG_ROMAN_PALETTE.agedOak,
      TG_SURF.timberGrain
    );
    k.maenianum(
      bodyU,
      bv + verandaDirV * (bWid * 0.38 + 0.55),
      y + 0.16 + bh * 0.54,
      Math.min(bodyLen * 0.58, 12.0),
      1.1,
      verandaDirV > 0 ? 0 : Math.PI
    );
  };

  const retLen = Math.max(10, prinU - prinL / 2 - (-cL / 2 + cornerW + 3.5));
  const retCenterU = (-cL / 2 + cornerW + 2.0 + (prinU - prinL / 2 - 1.5)) / 2;
  const praetZoneLen = Math.max(10, cL / 2 - cornerW - 3.5 - (viaPrincU + roadW / 2 + 2.0));
  const praetCenterU = (viaPrincU + roadW / 2 + 2.0 + (cL / 2 - cornerW - 2.0)) / 2;

  const halfClearV = inW / 2 - roadW / 2 - 1.8;
  const barrackWid = Math.min(8.6, Math.max(5.0, halfClearV * 0.38));

  for (const sv of [-1, 1]) {
    const innerRowV = sv * (roadW / 2 + 2.2 + barrackWid / 2);
    const outerRowV = sv * (inW / 2 - barrackWid / 2 - 1.2);
    buildCenturiaBlock(retCenterU, innerRowV, retLen * 0.9, barrackWid, -sv);
    buildCenturiaBlock(praetCenterU, innerRowV, praetZoneLen * 0.88, barrackWid, -sv);
    if (Math.abs(outerRowV - innerRowV) > barrackWid + 2.8) {
      buildCenturiaBlock(retCenterU, outerRowV, retLen * 0.9, barrackWid, -sv);
      buildCenturiaBlock(praetCenterU, outerRowV, praetZoneLen * 0.88, barrackWid, -sv);
    }
  }

  // 6. Cozy Tiny Glade Caelian flora & masonry weathering
  k.cypress(sacU - sacL * 0.44, sacV - sacW * 0.36, y + 0.38, Math.min(9.5, H * 0.95));
  k.cypress(sacU - sacL * 0.44, sacV + sacW * 0.36, y + 0.38, Math.min(9.2, H * 0.92));
  k.stonePine(sacU + sacL * 0.4, sacV - sacW * 0.3, y + 0.38, Math.min(11.2, H * 1.12));
  k.cypress(prinFrontU + 0.6, -(prinW / 2 - 1.2), y + 0.16, Math.min(9.0, H * 0.9));
  k.cypress(prinFrontU + 0.6, prinW / 2 - 1.2, y + 0.16, Math.min(9.0, H * 0.9));

  for (const sv of [-1, 1]) {
    k.climbingIvy(
      -cL * 0.14,
      sv * (cW / 2 + 0.05),
      y + 0.2,
      wallH * 0.82,
      sv > 0 ? Math.PI / 2 : -Math.PI / 2
    );
    k.mossCushions(
      cL / 2 - wallT * 0.65,
      sv * (gatePassageSpan / 2 + 0.6),
      y + 0.08,
      0.8,
      0.9,
      3,
      0.34
    );
  }

  return k.out;
}

// ---------------------------------------------------------------------------------------------------
// 3. Arch of Dolabella and Silanus (Arcus Dolabellae et Silani) — `a2-arch-dolabella`
// Built in 10 CE by Consuls P. Cornelius Dolabella & C. Iunius Silanus (CIL VI 1384), rebuilding the
// Republican Servian Porta Caelimontana in crisp Augustan travertine ashlar across the Clivus Scauri,
// later crowned by Nero with the brick specus of his Arcus Neroniani (Aqua Claudia) aqueduct branch
// (Platner-Ashby 38; LTUR I, 91-92; Lanciani FUR pl. 36; Claridge Rome 314-315).
// Note: `gate` is WIDE_FRONT — `L` (6m) spans across the street (`u`), `W` (4m) is passage depth (`v`).
// ---------------------------------------------------------------------------------------------------
function buildArchDolabella(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(4.5, ctx.p.L);
  const W = Math.max(3.0, ctx.p.W);
  const H = Math.max(6.0, ctx.p.H);
  const y = ctx.p.y;

  const travertine = TG_ROMAN_PALETTE.travertine;
  const travertineWarm = TG_ROMAN_PALETTE.travertineWarm;
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const tufa = TG_ROMAN_PALETTE.anisTufa;
  const brick = TG_ROMAN_PALETTE.opusBrick;

  // Tightly inset envelope so 6m x 4m street gate never clips neighboring Caelian walls
  const aL = Math.max(3.8, L - 0.36);
  const aW = Math.max(2.4, W - 0.36);
  const archSpan = aL * 0.46;
  const pierW = (aL - archSpan) / 2;

  const plinthH = H * 0.13;
  const bodyH = H * 0.54;
  const corniceH = H * 0.045;
  const atticH = H * 0.155;
  const specusH = H - plinthH - bodyH - corniceH - atticH;

  // 1. Clivus Scauri crowned basalt street paving through the vaulted carriageway
  k.box(
    0,
    0,
    y,
    archSpan + 0.36,
    aW + 0.18,
    0.14,
    TG_ROMAN_PALETTE.silexBasalt,
    TG_SURF.silexBasalt,
    TG_SURF.silexBasalt
  );

  // Flank pier socles + surviving Republican Servian Wall Anio tufa blocks (Porta Caelimontana)
  for (const su of [-1, 1]) {
    const pierU = su * (aL / 2 - pierW / 2);
    k.frustum(
      pierU,
      0,
      y,
      pierW + 0.14,
      aW,
      plinthH * 0.42,
      pierW + 0.04,
      aW - 0.1,
      shade(travertine, 0.94),
      TG_SURF.travertineAshlar
    );
    k.box(
      pierU,
      0,
      y + plinthH * 0.42,
      pierW + 0.04,
      aW - 0.1,
      plinthH * 0.58,
      travertine,
      TG_SURF.grandAshlar
    );
    // Chamfered basalt wheel-guard spur stone protecting inner carriageway jamb
    k.frustum(
      su * (archSpan / 2 - 0.1),
      0,
      y + 0.12,
      0.24,
      aW * 0.55,
      plinthH * 0.48,
      0.1,
      aW * 0.42,
      TG_ROMAN_PALETTE.peperino,
      TG_SURF.rusticAshlar,
      0,
      true
    );
    // Weathered Republican Anio tufa opus quadratum courses embedded in the outer pier flank
    const tufaCourses = 3;
    const tufaCourseH = (plinthH + bodyH * 0.48) / tufaCourses;
    for (let tc = 0; tc < tufaCourses; tc++) {
      const tw = tc % 2 === 0 ? 0.34 : 0.24;
      const td = aW * (0.72 - tc * 0.08);
      k.box(
        su * (aL / 2 - tw / 2 + 0.04),
        0,
        y + 0.08 + tc * tufaCourseH,
        tw,
        td,
        tufaCourseH - 0.04,
        shade(tufa, 0.94 + tc * 0.03),
        TG_SURF.rusticAshlar,
        undefined,
        0,
        true
      );
    }
  }

  // 2. Crisp Augustan travertine opus quadratum single-passage arch
  const bodyY = y + plinthH;
  const coreW = aL - 0.22;
  const coreD = aW - 0.24;
  const springH = bodyH * 0.52;

  k.arcade(
    0,
    0,
    bodyY,
    coreW,
    coreD,
    bodyH,
    1,
    archSpan,
    springH,
    travertine,
    0,
    TG_SURF.grandAshlar
  );

  // Molded travertine impost cornices at arch springing + flat Augustan corner pilasters
  for (const su of [-1, 1]) {
    const pierU = su * (coreW / 2 - (coreW - archSpan) / 4);
    const pierSpan = (coreW - archSpan) / 2;
    k.box(
      pierU,
      0,
      bodyY + springH - 0.12,
      pierSpan + 0.16,
      coreD + 0.2,
      0.22,
      shade(travertine, 1.04),
      TG_SURF.travertineAshlar,
      undefined,
      0,
      true
    );
    for (const sv of [-1, 1]) {
      k.box(
        su * (coreW / 2 - 0.22),
        sv * (coreD / 2 + 0.05),
        bodyY,
        0.42,
        0.14,
        bodyH,
        shade(travertine, 1.02),
        TG_SURF.travertineAshlar,
        undefined,
        0,
        true
      );
    }
  }

  // Projecting radial archivolt voussoir hood & sculpted console keystone on both +v and -v faces
  const archR = archSpan / 2;
  const nVoussoirs = 7;
  for (const sv of [-1, 1]) {
    const faceV = sv * (coreD / 2 + 0.06);
    for (let vi = 0; vi < nVoussoirs; vi++) {
      const a = Math.PI * ((vi + 0.5) / nVoussoirs);
      const vu = Math.cos(a) * (archR + 0.16);
      const vy = bodyY + springH + Math.sin(a) * (archR + 0.14);
      const isKeystone = vi === Math.floor(nVoussoirs / 2);
      k.box(
        vu,
        faceV,
        vy - (isKeystone ? 0.16 : 0.12),
        isKeystone ? 0.36 : 0.28,
        isKeystone ? 0.22 : 0.14,
        isKeystone ? 0.52 : 0.3,
        isKeystone ? marble : travertineWarm,
        TG_SURF.travertineAshlar,
        undefined,
        0,
        true
      );
    }
  }

  // 3. Projecting Augustan cornice & inscribed consular attic (CIL VI 1384: Dolabella & Silanus, AD 10)
  const corniceY = bodyY + bodyH;
  k.box(
    0,
    0,
    corniceY,
    coreW + 0.32,
    coreD + 0.32,
    corniceH,
    shade(travertine, 1.05),
    TG_SURF.travertineAshlar
  );

  const atticY = corniceY + corniceH;
  k.box(
    0,
    0,
    atticY,
    coreW - 0.06,
    coreD - 0.08,
    atticH,
    travertineWarm,
    TG_SURF.grandAshlar
  );
  k.box(
    0,
    0,
    atticY + atticH - 0.16,
    coreW + 0.22,
    coreD + 0.22,
    0.18,
    shade(travertine, 1.04),
    TG_SURF.travertineAshlar
  );

  // Recessed travertine epigraphic tabula + subtle bronze consular inscription lines on both faces
  const tabW = coreW * 0.68;
  const tabH = atticH * 0.66;
  for (const sv of [-1, 1]) {
    const tabV = sv * ((coreD - 0.08) / 2 + 0.05);
    k.box(0, tabV, atticY + atticH * 0.15, tabW + 0.18, 0.1, tabH + 0.14, marble, undefined, undefined, 0, true);
    k.box(0, tabV + sv * 0.03, atticY + atticH * 0.2, tabW, 0.08, tabH, shade(travertine, 0.97), undefined, undefined, 0, true);
    for (let line = 0; line < 3; line++) {
      k.box(
        0,
        tabV + sv * 0.06,
        atticY + atticH * (0.3 + line * 0.16),
        tabW * (line === 2 ? 0.56 : 0.84),
        0.05,
        0.05,
        TG_ROMAN_PALETTE.agedBronze,
        undefined,
        undefined,
        0,
        true
      );
    }
  }

  // 4. Neronian Arcus Neroniani (Aqua Claudia branch) brick aqueduct specus crowning the attic
  const specusY = atticY + atticH;
  const specD = coreD * 0.64;
  const cheekT = Math.max(0.26, specD * 0.24);
  // Brick floor bed of the aqueduct channel
  k.box(0, 0, specusY, aL, specD + 0.14, specusH * 0.24, brick, TG_SURF.opusTestaceum);
  // Twin opus testaceum channel walls flanking the water specus
  for (const sv of [-1, 1]) {
    k.box(
      0,
      sv * (specD / 2 - cheekT / 2),
      specusY + specusH * 0.24,
      aL,
      cheekT,
      specusH * 0.6,
      brick,
      TG_SURF.opusTestaceum
    );
  }
  // Flowing Aqua Claudia water trace + travertine capstones sealing the specus
  k.box(
    0,
    0,
    specusY + specusH * 0.24,
    aL - 0.08,
    Math.max(0.24, specD - cheekT * 2),
    specusH * 0.36,
    TG_ROMAN_PALETTE.ceruleanWater,
    undefined,
    undefined,
    0,
    true
  );
  const nCaps = Math.max(3, Math.round(aL / 1.1));
  const capW = aL / Math.max(1, nCaps);
  for (let ci = 0; ci < nCaps; ci++) {
    // Leave one slight central inspection gap so a glint of cerulean water reads from above
    if (ci === Math.floor(nCaps / 2) && nCaps >= 5) continue;
    const cu = -aL / 2 + capW * (ci + 0.5);
    k.box(
      cu,
      0,
      specusY + specusH * 0.84,
      capW - 0.06,
      specD + 0.18,
      specusH * 0.16,
      travertine,
      TG_SURF.travertineAshlar
    );
    // Warm kiln-terracotta cappuccina coping tiles on the outer specus end capstones
    if (ci === 0 || ci === nCaps - 1) {
      k.gable(
        cu,
        0,
        specusY + specusH,
        capW - 0.08,
        specD + 0.24,
        Math.max(0.24, specD * 0.14),
        k.pickKilnTile(),
        TG_SURF.terracottaRoof,
        travertine,
        0,
        true
      );
    }
  }

  // 5. Damp bryophyte moss cushions fed by the Neronian specus & climbing Hedera ivy up the tufa pier
  k.mossCushions(0, (coreD - 0.08) / 2 - 0.18, specusY + 0.04, aL * 0.6, 0.28, 4, 0.26);
  k.mossCushions(-aL / 2 + pierW * 0.5, 0, y + 0.06, pierW * 0.5, aW * 0.5, 3, 0.28);
  k.climbingIvy(
    -coreW / 2 + 0.22,
    coreD / 2 + 0.02,
    y + 0.22,
    plinthH + bodyH * 0.78,
    Math.PI / 2
  );

  return k.out;
}

// ---------------------------------------------------------------------------------------------------
// 4. Santi Giovanni e Paolo & Roman Houses Beneath (Titulus Pammachii / Case Romane) — `a2-santi-giovanni-paolo`
// Senator Pammachius's c. 410 CE Paleochristian brick basilica built directly over 2nd-4th century
// painted Roman domus & insula tabernae along the Clivus Scauri (spanned by brick flying-buttress arches),
// with ancient spolia portico, Lombard apse gallery, monastic cloister with paleochristian cantharus,
// and the multi-tier Romanesque brick Campanile standing on rusticated arches of the Temple of Claudius
// (Krautheimer CBCR I, 265-300; Brenk 1995; Colini 1944; Claridge Rome 315-319).
// ---------------------------------------------------------------------------------------------------
function buildSantiGiovanniEPaolo(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(28, ctx.p.L);
  const W = Math.max(24, ctx.p.W);
  const H = Math.max(14, ctx.p.H);
  const y = ctx.p.y;

  const brick = TG_ROMAN_PALETTE.opusBrick;
  const brickDark = TG_ROMAN_PALETTE.opusBrickDark;
  const travertine = TG_ROMAN_PALETTE.travertine;
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const naveTile = k.pickKilnTile();

  // Strictly bounded envelope within [-L/2, +L/2] x [-W/2, +W/2]
  const bL = Math.max(22, L - 2.0);
  const bW = Math.max(20, W - 2.0);

  // Partition width across `v`:
  //   [-bW/2 .. basilicaMinV] : Clivus Scauri street & brick flying-buttress arches
  //   [basilicaMinV .. basilicaMaxV] : Case Romane substructure + 3-aisled Paleochristian Basilica
  //   [basilicaMaxV .. +bW/2] : Claudianum arches + Romanesque Campanile + Titular Cloister & Cantharus
  const clivusWallT = 0.85;
  const clivusLaneW = Math.max(2.4, bW * 0.075);
  const basilicaMinV = -bW / 2 + clivusWallT + clivusLaneW;
  const basilicaW = bW * 0.47;
  const basilicaMaxV = basilicaMinV + basilicaW;
  const basilicaV = (basilicaMinV + basilicaMaxV) / 2;

  const naveW = basilicaW * 0.46;
  const aisleW = (basilicaW - naveW) / 2;
  const apseR = naveW * 0.45;

  // Longitudinal layout along `u` (+u = Piazza front portico, -u = apse)
  const stairRun = Math.min(2.4, bL * 0.048);
  const porticoD = Math.max(3.4, bL * 0.098);
  const porticoFrontU = bL / 2 - stairRun - 0.35;
  const basilicaFrontU = porticoFrontU - porticoD;
  const basilicaBackU = -bL / 2 + apseR + 0.75;
  const basilicaL = Math.max(11, basilicaFrontU - basilicaBackU);
  const basilicaU = (basilicaBackU + basilicaFrontU) / 2;

  // 1. Clivus Scauri basalt lane & iconic brick flying-buttress arches (-v flank)
  const clivusCenterV = -bW / 2 + clivusWallT + clivusLaneW / 2;
  k.box(
    basilicaU,
    clivusCenterV,
    y,
    basilicaL + porticoD,
    clivusLaneW + 0.3,
    0.16,
    TG_ROMAN_PALETTE.silexBasalt,
    TG_SURF.silexBasalt,
    TG_SURF.silexBasalt
  );

  // Low Roman brick retaining wall on the opposite side of Clivus Scauri
  const subH = Math.max(3.2, H * 0.23);
  const retainV = -bW / 2 + clivusWallT / 2;
  k.quoinedWallBox(basilicaU, retainV, y, basilicaL * 0.94, clivusWallT, subH * 0.96, {
    wallColor: brickDark,
    quoinColor: travertine,
    surf: TG_SURF.opusTestaceum,
    floors: 1,
    quoins: true,
  });

  // Five brick flying-buttress arches spanning across Clivus Scauri into the Roman house wall
  const nButtress = Math.max(4, Math.min(7, Math.round(basilicaL / 7.5)));
  for (let bi = 0; bi < nButtress; bi++) {
    const bu =
      basilicaBackU +
      basilicaL * 0.1 +
      ((basilicaL * 0.8) * bi) / Math.max(1, nButtress - 1);
    k.arcade(
      bu,
      clivusCenterV,
      y + 0.14,
      clivusLaneW + 0.16,
      0.88,
      subH * 1.18,
      1,
      clivusLaneW * 0.78,
      subH * 0.62,
      brick,
      Math.PI / 2,
      TG_SURF.opusTestaceum
    );
    k.box(
      bu,
      clivusCenterV,
      y + 0.14 + subH * 1.18,
      1.02,
      clivusLaneW + 0.24,
      0.22,
      travertine,
      TG_SURF.travertineAshlar
    );
  }

  // 2. The Roman Houses Beneath (Case Romane del Celio: 2nd-3rd c. insula tabernae & painted domus)
  k.quoinedWallBox(basilicaU, basilicaV, y, basilicaL, basilicaW, subH, {
    wallColor: TG_ROMAN_PALETTE.limewashApricot,
    quoinColor: travertine,
    dadoColor: TG_ROMAN_PALETTE.pompeianRed,
    surf: makeFacadeSurf(FACADE.insula, subH * 0.5, y, 3.2, true),
    floors: 2,
    quoins: true,
  });

  // Arched brick tabernae openings along Clivus Scauri + Pompeian ochre/rose frescoed confessio hints
  const nTabernae = Math.max(6, Math.round(basilicaL / 4.4));
  const tabFaceV = basilicaMinV - 0.12;
  k.arcade(
    basilicaU,
    tabFaceV,
    y + 0.14,
    basilicaL * 0.94,
    0.48,
    subH * 0.68,
    nTabernae,
    (basilicaL * 0.94) / Math.max(1, nTabernae) * 0.58,
    subH * 0.42,
    brick,
    0,
    TG_SURF.opusTestaceum
  );
  // Frescoed interior wall glimpses (Domus of the Orant & Marine Venus Nymphaeum) behind tabernae arches
  k.box(
    basilicaU,
    basilicaMinV + 0.1,
    y + 0.2,
    basilicaL * 0.88,
    0.16,
    subH * 0.56,
    TG_ROMAN_PALETTE.pompeianOchre,
    undefined,
    undefined,
    0,
    true
  );
  // Two surviving 3rd-century timber maeniana balconies centered cleanly between the Clivus Scauri flying buttresses
  for (const frac of [-0.3, 0.3]) {
    k.maenianum(
      basilicaU + basilicaL * frac,
      basilicaMinV - 0.52,
      y + subH * 0.72,
      Math.min(4.2, basilicaL * 0.11),
      0.95,
      Math.PI
    );
  }

  // 3. Senator Pammachius's Early Christian Basilica (aisles, tall clerestory nave, quinquefora & apse)
  const aisleH = Math.max(3.6, H * 0.34);
  const naveH = Math.max(7.2, H * 0.61);
  const naveRoofH = Math.max(2.0, H - subH - naveH);

  // North & South Side Aisles rising above the Case Romane substructure
  for (const sv of [-1, 1]) {
    const av = basilicaV + sv * (naveW / 2 + aisleW / 2);
    k.quoinedWallBox(basilicaU, av, y + subH, basilicaL * 0.99, aisleW, aisleH, {
      wallColor: brick,
      quoinColor: travertine,
      surf: TG_SURF.opusTestaceum,
      floors: 1,
      quoins: true,
    });
    k.saggingGableRoof(
      basilicaU,
      av,
      y + subH + aisleH,
      basilicaL,
      aisleW,
      Math.max(0.9, aisleW * 0.24),
      {
        roofColor: mix(naveTile, TG_ROMAN_PALETTE.kilnTiles[3], 0.35),
        gableWallColor: brick,
        eaveOverhang: 0.3,
        segments: 4,
      }
    );
  }

  // Tall Paleochristian Clerestory Nave
  k.quoinedWallBox(basilicaU, basilicaV, y + subH, basilicaL, naveW, naveH, {
    wallColor: brick,
    quoinColor: travertine,
    surf: TG_SURF.opusTestaceum,
    floors: 1,
    quoins: true,
  });

  // Clerestory arched window arcades along both upper nave walls
  const clerestoryY = y + subH + aisleH + naveW * 0.12;
  const clerestoryH = Math.max(1.8, naveH - (aisleH + naveW * 0.12) - 0.35);
  const nClerestory = Math.max(6, Math.round(basilicaL / 4.2));
  for (const sv of [-1, 1]) {
    const cv = basilicaV + sv * (naveW / 2 + 0.08);
    k.arcade(
      basilicaU,
      cv,
      clerestoryY,
      basilicaL * 0.92,
      0.34,
      clerestoryH,
      nClerestory,
      ((basilicaL * 0.92) / Math.max(1, nClerestory)) * 0.54,
      clerestoryH * 0.56,
      shade(brick, 1.05),
      0,
      TG_SURF.opusTestaceum,
      true
    );
  }

  // Pammachius's famous 5-light Paleochristian arched facade (quinquefora) on the upper +u front
  const quinqY = y + subH + naveH * 0.52;
  const quinqH = naveH * 0.44;
  k.arcade(
    basilicaFrontU + 0.14,
    basilicaV,
    quinqY,
    naveW * 0.88,
    0.42,
    quinqH,
    5,
    (naveW * 0.88) / 5 * 0.62,
    quinqH * 0.58,
    shade(brick, 1.06),
    Math.PI / 2,
    TG_SURF.opusTestaceum
  );
  // Slender Carrara marble spolia mullions dividing the five façade arches
  k.colRow(
    basilicaFrontU + 0.2,
    basilicaV - naveW * 0.35,
    basilicaFrontU + 0.2,
    basilicaV + naveW * 0.35,
    4,
    quinqY + 0.08,
    quinqH * 0.68,
    0.16,
    "corinthian",
    marble
  );

  // Sagging 6-swatch kiln terracotta gable roof crowning the nave + gilt apex cross
  k.saggingGableRoof(
    basilicaU,
    basilicaV,
    y + subH + naveH,
    basilicaL + 0.2,
    naveW,
    naveRoofH,
    {
      roofColor: naveTile,
      gableWallColor: brick,
      sagAmount: Math.min(0.24, naveRoofH * 0.08),
      eaveOverhang: 0.38,
      segments: 4,
      antefixes: true,
    }
  );
  k.box(
    basilicaFrontU + 0.25,
    basilicaV,
    y + subH + naveH + naveRoofH,
    0.18,
    0.18,
    1.15,
    TG_ROMAN_PALETTE.giltBronze,
    undefined,
    undefined,
    0,
    true
  );
  k.box(
    basilicaFrontU + 0.25,
    basilicaV,
    y + subH + naveH + naveRoofH + 0.72,
    0.16,
    0.72,
    0.16,
    TG_ROMAN_PALETTE.giltBronze,
    undefined,
    undefined,
    0,
    true
  );

  // Semicircular brick Apse (-u) with 12th-century Lombard-Romanesque marble dwarf-gallery (loggetta)
  const apseTotalH = subH + naveH * 0.82;
  const loggettaH = Math.max(1.3, naveH * 0.14);
  k.cyl(
    basilicaBackU,
    basilicaV,
    y,
    apseR,
    apseTotalH - loggettaH,
    brick,
    18,
    undefined,
    TG_SURF.opusTestaceum
  );
  // Recessed dark shadow band behind the Lombard dwarf colonnade
  k.cyl(
    basilicaBackU,
    basilicaV,
    y + apseTotalH - loggettaH,
    apseR - 0.28,
    loggettaH,
    shade(brickDark, 0.76),
    18,
    undefined,
    TG_SURF.opusTestaceum
  );
  // Semicircular row of white marble loggetta colonnettes around the apse exterior (Math.PI/2 .. 1.5*Math.PI)
  const nLoggettaCols = 11;
  for (let li = 0; li < nLoggettaCols; li++) {
    const ang = Math.PI * 0.56 + (Math.PI * 0.88 * li) / Math.max(1, nLoggettaCols - 1);
    k.col(
      basilicaBackU + Math.cos(ang) * (apseR - 0.08),
      basilicaV + Math.sin(ang) * (apseR - 0.08),
      y + apseTotalH - loggettaH + 0.08,
      0.14,
      loggettaH - 0.24,
      "ionic",
      marble,
      undefined,
      true
    );
  }
  k.ring(
    basilicaBackU,
    basilicaV,
    y + apseTotalH - 0.2,
    apseR + 0.18,
    apseR + 0.18,
    0.48,
    0.26,
    marble,
    { a0: Math.PI * 0.5, a1: Math.PI * 1.5, seg: 20, surf: TG_SURF.travertineAshlar }
  );
  k.dome(
    basilicaBackU,
    basilicaV,
    y + apseTotalH,
    apseR + 0.12,
    apseR * 0.44,
    mix(naveTile, TG_ROMAN_PALETTE.kilnTiles[2], 0.4),
    18,
    TG_SURF.terracottaRoof
  );

  // 4. Colonnaded Spolia Narthex Portico & Upper Loggia Gallery (+u Piazza front)
  const porticoU = basilicaFrontU + porticoD / 2;
  const porticoW = basilicaW * 0.94;
  const porticoPodH = Math.max(1.3, subH * 0.34);

  // Broad travertine steps rising from Piazza dei SS. Giovanni e Paolo to the portico
  const nSteps = 6;
  for (let si = 0; si < nSteps; si++) {
    const sh = (porticoPodH * (si + 1)) / nSteps;
    const run = stairRun * (1 - si / nSteps);
    k.box(
      porticoFrontU + run / 2,
      basilicaV,
      y,
      run,
      porticoW * 0.82,
      sh,
      shade(travertine, 0.98),
      TG_SURF.travertineAshlar,
      TG_SURF.marblePaving
    );
  }
  k.box(
    porticoU,
    basilicaV,
    y,
    porticoD,
    porticoW,
    porticoPodH,
    travertine,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );

  // Eight ancient Roman spolia granite & cipollino columns carrying marble architrave + upper gallery
  const spoliaColH = Math.max(4.2, subH + aisleH * 0.42 - porticoPodH);
  const colFrontU = porticoFrontU - 0.55;
  const spoliaSpan = porticoW - 2.0;
  for (let ci = 0; ci < 8; ci++) {
    const cv = basilicaV - spoliaSpan / 2 + (spoliaSpan * ci) / 7;
    const shaftC = ci % 2 === 0 ? "#a89f96" : TG_ROMAN_PALETTE.cipollino;
    k.col(colFrontU, cv, y + porticoPodH, 0.34, spoliaColH, "ionic", shaftC);
  }
  // Portico back wall with bronze basilica portals
  k.box(
    basilicaFrontU + 0.3,
    basilicaV,
    y + porticoPodH,
    0.6,
    porticoW - 0.8,
    spoliaColH,
    TG_ROMAN_PALETTE.limewashCream,
    TG_SURF.opusTestaceum
  );
  for (const dOff of [-naveW * 0.34, 0, naveW * 0.34]) {
    const isMain = dOff === 0;
    const dw = isMain ? 2.4 : 1.5;
    const dh = spoliaColH * (isMain ? 0.74 : 0.58);
    k.box(basilicaFrontU + 0.62, basilicaV + dOff, y + porticoPodH, 0.24, dw + 0.5, dh + 0.35, marble);
    k.box(
      basilicaFrontU + 0.72,
      basilicaV + dOff,
      y + porticoPodH + 0.05,
      0.16,
      dw,
      dh,
      TG_ROMAN_PALETTE.agedBronze
    );
  }
  // Marble ionic entablature + 12th-century upper colonnaded portico gallery + pent tile roof
  const galleryY = y + porticoPodH + spoliaColH;
  k.box(
    porticoU,
    basilicaV,
    galleryY,
    porticoD + 0.3,
    porticoW + 0.3,
    0.58,
    marble,
    TG_SURF.grandAshlar
  );
  const galleryH = Math.max(1.8, H * 0.11);
  k.arcade(
    colFrontU,
    basilicaV,
    galleryY + 0.58,
    porticoW - 1.2,
    0.55,
    galleryH,
    9,
    ((porticoW - 1.2) / 9) * 0.62,
    galleryH * 0.58,
    brick,
    Math.PI / 2,
    TG_SURF.opusTestaceum
  );
  k.box(
    porticoU - 0.2,
    basilicaV,
    galleryY + 0.58,
    porticoD - 0.5,
    porticoW - 0.6,
    galleryH,
    shade(brick, 0.94),
    TG_SURF.opusTestaceum
  );
  k.hip(
    porticoU,
    basilicaV,
    galleryY + 0.58 + galleryH,
    porticoD + 0.65,
    porticoW + 0.5,
    Math.max(1.1, porticoD * 0.24),
    k.pickKilnTile(),
    TG_SURF.terracottaRoof
  );

  // 5. Romanesque Brick Campanile Standing on Rusticated Arches of the Temple of Claudius (+u, +v)
  const sideZoneW = Math.max(8.0, bW / 2 - basilicaMaxV - 0.6);
  const campBaseW = Math.min(9.6, Math.max(5.6, sideZoneW * 0.5));
  const campU = porticoFrontU - campBaseW / 2;
  const campV = basilicaMaxV + campBaseW / 2 + 1.1;
  const claudianH = Math.max(3.8, H * 0.24);

  // Massive Claudian rusticated travertine arch piers beneath the Campanile!
  k.arcade(
    campU,
    campV,
    y,
    campBaseW,
    campBaseW,
    claudianH * 0.88,
    2,
    campBaseW * 0.32,
    claudianH * 0.52,
    travertine,
    0,
    TG_SURF.rusticAshlar
  );
  k.arcade(
    campU,
    campV,
    y,
    campBaseW - 0.08,
    campBaseW - 0.08,
    claudianH * 0.88,
    2,
    campBaseW * 0.32,
    claudianH * 0.52,
    TG_ROMAN_PALETTE.travertineWarm,
    Math.PI / 2,
    TG_SURF.rusticAshlar
  );
  // Heavy Claudian rusticated cornice platform capping the ancient temple substructures
  k.box(
    campU,
    campV,
    y + claudianH * 0.88,
    campBaseW + 0.45,
    campBaseW + 0.45,
    claudianH * 0.12,
    shade(travertine, 1.04),
    TG_SURF.rusticAshlar,
    TG_SURF.marblePaving
  );

  // Five-tier Romanesque brick Campanile rising above the Claudianum arches with porphyry/verdigris bacini
  const campTotalTop = y + H * 1.06;
  const campRoofH = Math.max(2.0, campBaseW * 0.34);
  const campShaftH = Math.max(8.5, campTotalTop - campRoofH - (y + claudianH));
  const tiers = 5;
  const tierH = campShaftH / tiers;
  const towerBaseW = campBaseW * 0.78;

  for (let ti = 0; ti < tiers; ti++) {
    const ty = y + claudianH + ti * tierH;
    const tw = towerBaseW * (1 - ti * 0.032);
    const openBelfry = ti >= 1;

    if (!openBelfry) {
      k.quoinedWallBox(campU, campV, ty, tw, tw, tierH, {
        wallColor: brick,
        quoinColor: travertine,
        surf: TG_SURF.opusTestaceum,
        floors: 1,
        quoins: true,
      });
    } else {
      // Recessed dark belfry core + 4-sided brick bifore/trifore arcades with white marble mullions
      k.box(campU, campV, ty, tw * 0.74, tw * 0.74, tierH, shade(brickDark, 0.68), TG_SURF.opusTestaceum);
      const nOpen = ti >= 3 ? 3 : 2;
      for (const [du, dv, turn] of [
        [0, tw / 2 - 0.24, 0],
        [0, -tw / 2 + 0.24, 0],
        [tw / 2 - 0.24, 0, Math.PI / 2],
        [-tw / 2 + 0.24, 0, Math.PI / 2],
      ] as const) {
        const belfryH = tierH * 0.88;
        k.arcade(
          campU + du,
          campV + dv,
          ty,
          tw,
          0.48,
          belfryH,
          nOpen,
          Math.min((tw / nOpen) * 0.56, Math.max(0.32, (belfryH - 0.55) * 1.4)),
          tierH * 0.54,
          brick,
          turn,
          TG_SURF.opusTestaceum
        );
      }
      // Flush vertical polychrome porphyry & verdigris glazed Romanesque bacini plaques on all 4 faces
      const bacinoC = ti % 2 === 0 ? TG_ROMAN_PALETTE.porphyry : TG_ROMAN_PALETTE.verdigris;
      for (const sgn of [-1, 1]) {
        k.box(
          campU,
          campV + sgn * (tw / 2 + 0.04),
          ty + tierH * 0.72,
          0.36,
          0.08,
          0.36,
          bacinoC,
          undefined,
          undefined,
          0,
          true
        );
        k.box(
          campU + sgn * (tw / 2 + 0.04),
          campV,
          ty + tierH * 0.72,
          0.08,
          0.36,
          0.36,
          bacinoC,
          undefined,
          undefined,
          0,
          true
        );
      }
    }
    // White marble Romanesque corbel/sawtooth cornice belt crowning each stage
    k.box(
      campU,
      campV,
      ty + tierH - 0.2,
      tw + 0.38,
      tw + 0.38,
      0.22,
      marble,
      TG_SURF.travertineAshlar
    );
  }

  const topTw = towerBaseW * (1 - (tiers - 1) * 0.032);
  k.pyr(
    campU,
    campV,
    y + claudianH + campShaftH,
    topTw + 0.65,
    topTw + 0.65,
    campRoofH,
    k.pickKilnTile(),
    TG_SURF.terracottaRoof
  );
  k.cyl(
    campU,
    campV,
    y + claudianH + campShaftH + campRoofH - 0.06,
    0.16,
    0.95,
    TG_ROMAN_PALETTE.giltBronze,
    6,
    0.04,
    undefined,
    undefined,
    true
  );

  // 6. Monastic / Titular Cloister Wing & Paleochristian Cantharus Fountain (+v court)
  const wingD = Math.min(5.6, Math.max(3.4, sideZoneW * 0.28));
  const wingH = Math.max(4.6, H * 0.32);
  const outerWingV = bW / 2 - wingD / 2 - 0.35;
  const outerWingStartU = basilicaBackU + 1.0;
  const outerWingEndU = campU - campBaseW / 2 - 1.2;
  const outerWingLen = Math.max(8, outerWingEndU - outerWingStartU);
  const outerWingU = (outerWingStartU + outerWingEndU) / 2;

  k.quoinedWallBox(outerWingU, outerWingV, y, outerWingLen, wingD, wingH, {
    wallColor: TG_ROMAN_PALETTE.limewashOchre,
    quoinColor: travertine,
    dadoColor: brick,
    floors: 2,
    quoins: true,
  });
  k.saggingGableRoof(outerWingU, outerWingV, y + wingH, outerWingLen, wingD, wingD * 0.28, {
    roofColor: k.pickKilnTile(),
    gableWallColor: TG_ROMAN_PALETTE.limewashOchre,
    eaveOverhang: 0.32,
    segments: 3,
  });

  // Rear transverse convent range closing the cloister at -u
  const rearSpanV = Math.max(4.5, outerWingV - wingD / 2 - (basilicaMaxV + 0.5));
  const rearWingV = (basilicaMaxV + 0.5 + outerWingV - wingD / 2) / 2;
  const rearWingU = outerWingStartU + wingD / 2;
  k.quoinedWallBox(rearWingU, rearWingV, y, wingD, rearSpanV, wingH * 0.92, {
    wallColor: TG_ROMAN_PALETTE.limewashCream,
    quoinColor: travertine,
    floors: 2,
    quoins: true,
  });
  k.saggingGableRoof(rearWingU, rearWingV, y + wingH * 0.92, rearSpanV, wingD, wingD * 0.26, {
    roofColor: k.pickKilnTile(),
    gableWallColor: TG_ROMAN_PALETTE.limewashCream,
    turn: Math.PI / 2,
    eaveOverhang: 0.3,
    segments: 2,
  });

  // Cloister garth paving, internal Tuscan arcade, and carved marble paleochristian cantharus fountain
  const garthU = (rearWingU + wingD / 2 + outerWingEndU) / 2;
  const garthV = rearWingV;
  const garthL = Math.max(6, outerWingEndU - (rearWingU + wingD / 2) - 1.2);
  const garthW = Math.max(4.5, rearSpanV - 1.4);

  k.box(
    garthU,
    garthV,
    y,
    garthL,
    garthW,
    0.18,
    travertine,
    TG_SURF.travertineAshlar,
    TG_SURF.cobbleCourt
  );
  k.colRow(
    garthU - garthL * 0.38,
    outerWingV - wingD / 2 - 0.85,
    garthU + garthL * 0.38,
    outerWingV - wingD / 2 - 0.85,
    Math.max(4, Math.round(garthL / 3.2)),
    y + 0.18,
    wingH * 0.46,
    0.2,
    "tuscan",
    marble
  );

  // Circular marble fountain curb + cerulean water + sculpted marble cantharus vase
  const fountR = Math.min(2.1, Math.min(garthL, garthW) * 0.22);
  k.ring(garthU, garthV, y + 0.18, fountR, fountR, 0.38, 0.68, marble, {
    seg: 16,
    surf: TG_SURF.grandAshlar,
  });
  k.cyl(garthU, garthV, y + 0.18, Math.max(0.4, fountR - 0.32), 0.52, TG_ROMAN_PALETTE.ceruleanWater, 16);
  k.cyl(garthU, garthV, y + 0.55, 0.32, 0.72, marble, 10, 0.56, TG_SURF.grandAshlar, undefined, true);
  k.cyl(garthU, garthV, y + 1.27, 0.52, 0.34, TG_ROMAN_PALETTE.gialloAntico, 10, 0.26, undefined, undefined, true);

  // 7. Tiny Glade Caelian cypresses, stone pine, bryophyte moss cushions & climbing Hedera ivy
  k.cypress(garthU - garthL * 0.34, garthV - garthW * 0.32, y + 0.18, Math.min(9.6, H * 0.46));
  k.cypress(garthU + garthL * 0.34, garthV - garthW * 0.32, y + 0.18, Math.min(9.2, H * 0.44));
  if (garthW > 8.5) {
    k.stonePine(garthU - garthL * 0.28, garthV + garthW * 0.26, y + 0.18, Math.min(11.8, H * 0.54));
  }
  k.mossCushions(garthU, garthV, y + 0.22, fountR * 2.2, fountR * 2.2, 5, 0.32);
  k.mossCushions(campU, campV + campBaseW / 2 - 0.2, y + 0.12, campBaseW * 0.6, 0.4, 4, 0.36);
  k.climbingIvy(
    campU + campBaseW / 2 + 0.04,
    campV,
    y + 0.25,
    claudianH * 0.92,
    0
  );
  k.climbingIvy(
    basilicaU - basilicaL * 0.2,
    retainV - clivusWallT / 2 + 0.08,
    y + 0.2,
    subH * 0.8,
    -Math.PI / 2
  );

  return k.out;
}

// ---------------------------------------------------------------------------------------------------
// Exported Monument Shard M25
// ---------------------------------------------------------------------------------------------------
export const MONUMENT_SHARD_M25: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a2-divus-claudius",
      title: "Temple of the Deified Claudius (Claudianum)",
      latinName: "Templum Divi Claudii",
      category: "monument",
      culture: "roman",
      eraSpan: [75, 2100],
      landmarkIds: ["a2-divus-claudius"],
      dimensionsM: [40, 28, 24],
      materials: [
        "Tivoli travertine",
        "Carrara marble",
        "Giallo antico marble",
        "Kiln-fired terracotta",
        "Gilt bronze",
      ],
      tinyGladeDetails: [
        "Claudian rusticated travertine (bugnato) podium with blind-arch Neronian nymphaeum niches & springwater troughs",
        "Sacred travertine forecourt apron with horned marble sacrificial ara & bronze lustral tripods",
        "Hexastyle prostyle Corinthian pronaos (6 front fluted marble columns + deep 3-bay porch) & pseudoperipteral cella",
        "Sculpted Corinthian pediment, sagging 6-swatch kiln terracotta roof with antefixes & gilt Apotheosis Quadriga",
        "Bryophyte moss cushions, climbing Hedera ivy on rusticated travertine, and sacred Caelian cypresses",
      ],
      historicalSources: [
        "Platner-Ashby 1929, s.v. Claudius, Divus, Templum (pp. 120-123)",
        "LTUR I, pp. 277-279, s.v. Claudius, Divus, Templum (Reg. II) (C. Buzzetti)",
        "Suetonius, Divus Vespasianus 9.1; Martial, Liber Spectaculorum 2.9-10",
        "Lanciani FUR pls. 29, 35; Forma Urbis Romae frr. 4a-b, 5; Claridge Rome (2010), pp. 312-315",
      ],
      districtTag: "Caelius (Regio II Caelimontium)",
      audit: {
        passed: true,
        auditedBy: "critic-c05",
        vertexCount: 15262,
        triangleCount: 7240,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Eliminated z-fighting roof overlap by replacing nested pedimentedRoof with a 3-course Corinthian entablature under the 6-swatch sagging kiln roof, elevated flank moss cushions onto the visible podium plinth ledge, and clamped blind-arcade arch widths.",
      },
    },
    build: buildDivusClaudius,
  },
  {
    meta: {
      id: "monument:rome:a2-castra-peregrina",
      title: "Castra Peregrina (Barracks of the Provincial Soldiers)",
      latinName: "Castra Peregrina",
      category: "monument",
      culture: "roman",
      eraSpan: [100, 2100],
      landmarkIds: ["a2-castra-peregrina"],
      dimensionsM: [150, 90, 10],
      materials: [
        "Opus testaceum Roman brick",
        "Tivoli travertine",
        "Carrara marble",
        "Limewash ochre plaster",
        "Kiln-fired terracotta",
        "Aged oak timber",
      ],
      tinyGladeDetails: [
        "Fortified opus testaceum brick castra enclosure with battered plinth, merlons, corner watchtowers & 4 twin-towered gates",
        "Central Principia of the princeps peregrinorum with peristyle tabularia offices, cross-hall basilica & Aedes Signorum",
        "Excavated Caelian Sanctuary of Iuppiter Redux with two sculpted Carrara marble votive ships (Navicellae)",
        "Two-storey contubernia barrack blocks with Pompeian-red Tuscan verandas, oak maeniana & sagging 6-swatch kiln roofs",
        "Horreum Frumentariorum, stone camp lacus water basin, moss cushions, climbing ivy & Caelian stone pine and cypresses",
      ],
      historicalSources: [
        "Platner-Ashby 1929, s.v. Castra Peregrina (pp. 105-106)",
        "LTUR I, pp. 249-250, s.v. Castra Peregrina (E. Lissi Caronna)",
        "P. K. Baillie Reynolds, JRS 13 (1923), pp. 168-189 ('The Castra Peregrina')",
        "A. M. Colini, Storia e topografia del Celio nell'antichità (1944); Claridge Rome (2010), Caelian Hill",
      ],
      districtTag: "Caelius (Regio II Caelimontium)",
      audit: {
        passed: true,
        auditedBy: "critic-c05",
        vertexCount: 65157,
        triangleCount: 32159,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Aligned Aedes Signorum porch columns and pediment cleanly above the Basilica Principiorum cornice, clamped Principia entrance arcade arch widths, and verified four twin-towered gates, Iuppiter Redux navicellae, and 150x90m camp bounds.",
      },
    },
    build: buildCastraPeregrina,
  },
  {
    meta: {
      id: "monument:rome:a2-arch-dolabella",
      title: "Arch of Dolabella and Silanus",
      latinName: "Arcus Dolabellae et Silani",
      category: "monument",
      culture: "roman",
      eraSpan: [10, 2100],
      landmarkIds: ["a2-arch-dolabella"],
      dimensionsM: [6, 4, 8],
      materials: [
        "Tivoli travertine",
        "Anio volcanic tufa",
        "Opus testaceum Roman brick",
        "Silex basalt paving",
        "Aged bronze",
      ],
      tinyGladeDetails: [
        "Crisp Augustan travertine opus quadratum single-bay arch (10 CE) spanning the Clivus Scauri silex roadbed",
        "Surviving Republican Servian Wall Anio tufa courses of the old Porta Caelimontana embedded at the outer piers",
        "Molded travertine impost cornices, radial arch voussoir hood & projecting marble console keystones",
        "Framed consular attic inscription tabula (CIL VI 1384: Dolabella & Silanus, COS EX S.C.) on both faces",
        "Neronian Arcus Neroniani (Aqua Claudia) brick aqueduct specus with cappuccina terracotta coping, cerulean water glint, moss & ivy",
      ],
      historicalSources: [
        "Platner-Ashby 1929, s.v. Arcus Dolabellae et Silani (p. 38)",
        "LTUR I, pp. 91-92, s.v. Arcus Dolabellae et Silani (A. Ziolkowski); CIL VI 1384",
        "Lanciani FUR pl. 36; Claridge Rome (2010), pp. 314-315",
      ],
      districtTag: "Caelius (Regio II Caelimontium)",
      audit: {
        passed: true,
        auditedBy: "critic-c05",
        vertexCount: 2969,
        triangleCount: 1423,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Added kiln-terracotta cappuccina coping tiles on outer Neronian specus capstones while preserving the central cerulean Aqua Claudia glint; verified WIDE_FRONT 6x4m street bounds, Anio tufa courses, radial voussoirs, and CIL VI 1384 tablet.",
      },
    },
    build: buildArchDolabella,
  },
  {
    meta: {
      id: "monument:rome:a2-santi-giovanni-paolo",
      title: "Santi Giovanni e Paolo and the Roman Houses Beneath",
      latinName: "Basilica Sanctorum Ioannis et Pauli (Titulus Pammachii)",
      category: "monument",
      culture: "roman",
      eraSpan: [410, 2100],
      landmarkIds: ["a2-santi-giovanni-paolo"],
      dimensionsM: [57.4, 50.3, 22],
      materials: [
        "Opus testaceum Roman brick",
        "Tivoli travertine",
        "Carrara marble",
        "Cipollino marble",
        "Imperial porphyry",
        "Pompeian red fresco plaster",
        "Kiln-fired terracotta",
      ],
      tinyGladeDetails: [
        "2nd-3rd century Case Romane del Celio substructure with arched brick tabernae, Pompeian dadoes, maeniana & 5 Clivus Scauri flying buttresses",
        "Senator Pammachius's c. 410 CE Paleochristian brick basilica with 5-light quinquefora west facade & clerestory nave",
        "Semicircular brick apse crowned by a 12th-century Lombard-Romanesque white marble dwarf colonnade (loggetta)",
        "Eight-column granite & cipollino spolia narthex portico with upper colonnaded loggia and travertine Piazza steps",
        "Five-tier Romanesque brick Campanile inlaid with porphyry/verdigris bacini standing atop rusticated Claudianum travertine arches",
        "Monastic cloister garth with Tuscan arcade, paleochristian marble cantharus vase fountain, cypresses, moss & climbing ivy",
      ],
      historicalSources: [
        "R. Krautheimer, Corpus Basilicarum Christianarum Romae I (1937), pp. 265-300",
        "Platner-Ashby 1929, s.v. Domus Ioannis et Pauli; LTUR II, pp. 116-117 & III, pp. 95-96",
        "B. Brenk, Die Christianisierung der spätrömischen Welt: Das Beispiel des Hauses unter SS. Giovanni e Paolo in Rom (1995)",
        "A. M. Colini, Storia e topografia del Celio nell'antichità (1944); Claridge Rome (2010), pp. 315-319",
      ],
      districtTag: "Caelius (Regio II Caelimontium)",
      audit: {
        passed: true,
        auditedBy: "critic-c05",
        vertexCount: 30316,
        triangleCount: 14014,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Centered Clivus Scauri timber maeniana cleanly between flying buttresses, replaced protruding horizontal Campanile bacini discs with flush 4-sided polychrome ceramic plaques, clamped belfry arcades, and verified Case Romane + Claudianum arch grounding.",
      },
    },
    build: buildSantiGiovanniEPaolo,
  },
];
