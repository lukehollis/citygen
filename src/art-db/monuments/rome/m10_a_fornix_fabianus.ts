// Rome Monument Shard m10 — Republican Honorific Arch & Imperial Forum Equestrian Statuary
// Bespoke Tiny Glade 3D blueprints for:
// 1. `a-fornix-fabianus`   — Fornix Fabianus (Arch of Q. Fabius Maximus Allobrogicus, 121 BCE / rest. 57 BCE)
// 2. `a-equus-domitiani`   — Equestrian Statue of Domitian (Equus Maximus Domitiani Imp., 91–96 CE)
// 3. `a-equus-constantini` — Equestrian Statue of Constantine (Equus / Caballus Constantini, 334–800 CE)

import {
  TgCityKit,
  TG_ROMAN_PALETTE,
  TG_SURF,
} from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { mix, shade, type Solid } from "@/worlds/cities/engine/solids";

/**
 * 1. Fornix Fabianus (121 BCE, restored 57 BCE)
 * The earliest honorific arch (*fornix*) in the Forum Romanum, spanning the Sacra Via beside the Regia.
 * Built in Aniene/Grotta Oscura *opus quadratum* tufa with radial peperino (*lapis Albanus*) arch voussoirs,
 * travertine imposts, engaged Tuscan half-columns, a Vitruvian Doric-Tuscan triglyph-and-metope frieze,
 * and the 57 BCE restored travertine attic carrying bronze statues of Q. Fabius Maximus Allobrogicus,
 * L. Aemilius Paullus, and P. Cornelius Scipio Africanus Aemilianus (CIL VI 1303–1304; Platner-Ashby pp. 211–212;
 * LTUR II pp. 264–266).
 *
 * Note: `triumphal_arch` is in `WIDE_FRONT`, so `u` spans across the arch (`L`) and the Sacra Via passes through `v` (`W`).
 */
function buildFornixFabianus(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(3.6, ctx.p.L);
  const W = Math.max(2.6, ctx.p.W);
  const H = Math.max(5.6, ctx.p.H);
  const y = ctx.p.y;

  const tufa = mix(ctx.stone, TG_ROMAN_PALETTE.anisTufa, 0.68);
  const peperino = TG_ROMAN_PALETTE.peperino;
  const trav = TG_ROMAN_PALETTE.travertine;
  const travWarm = TG_ROMAN_PALETTE.travertineWarm;
  const bronze = TG_ROMAN_PALETTE.agedBronze;
  const gilt = TG_ROMAN_PALETTE.giltBronze;

  const bodyW = L * 0.9;
  const bodyD = W * 0.66;
  const archSpan = Math.min(bodyW * 0.5, Math.max(1.4, H * 0.34));
  const pierW = Math.max(0.55, (bodyW - archSpan) / 2);
  const pierU = archSpan / 2 + pierW / 2;

  const socleH = H * 0.085;
  const bodyH = H * 0.525;
  const entH = H * 0.125;
  const atticH = H * 0.155;

  // Polygonal silex basalt roadbed of the Sacra Via passing cleanly through the central bay
  const roadH = Math.min(0.08, socleH * 0.18);
  k.box(
    0,
    0,
    y,
    archSpan + 0.12,
    W * 0.96,
    roadH,
    TG_ROMAN_PALETTE.silexBasalt,
    TG_SURF.silexBasalt,
    TG_SURF.silexBasalt
  );

  // Flanking Sacra Via travertine wheel-guard curbstones (*crepidines*) & stepped pier socles
  for (const su of [-1, 1]) {
    const curbW = Math.min(0.22, archSpan * 0.08);
    k.box(
      su * (archSpan / 2 - curbW / 2 + 0.02),
      0,
      y,
      curbW,
      W * 0.94,
      Math.min(0.18, socleH * 0.36),
      shade(trav, 0.93),
      TG_SURF.travertineAshlar,
      undefined,
      0,
      true
    );

    // Lower peperino foundation plinth & upper molded travertine pier dado
    k.box(
      su * pierU,
      0,
      y,
      pierW + 0.22,
      bodyD + 0.28,
      socleH * 0.48,
      peperino,
      TG_SURF.rusticAshlar
    );
    k.box(
      su * pierU,
      0,
      y + socleH * 0.48,
      pierW + 0.12,
      bodyD + 0.16,
      socleH * 0.52,
      travWarm,
      TG_SURF.travertineAshlar
    );

    // Damp bryophyte moss cushions nestled on the shaded pier socle ledges
    k.mossCushions(
      su * pierU,
      0,
      y + socleH + 0.02,
      pierW * 0.72,
      bodyD * 0.76,
      3,
      Math.min(0.28, pierW * 0.2)
    );
  }

  // Single-bay Republican *opus quadratum* tufa arch body
  const bodyBaseY = y + socleH;
  const archSpringLocal = Math.max(
    0.35,
    Math.min(bodyH * 0.52, bodyH - archSpan / 2 - 0.36)
  );
  k.arcade(
    0,
    0,
    bodyBaseY,
    bodyW,
    bodyD,
    bodyH,
    1,
    archSpan,
    archSpringLocal,
    tufa,
    0,
    TG_SURF.rusticAshlar
  );

  // Travertine impost moldings at the springing of the peperino vault
  const springWorldY = bodyBaseY + archSpringLocal;
  for (const su of [-1, 1]) {
    k.box(
      su * pierU,
      0,
      springWorldY - 0.1,
      pierW + 0.16,
      bodyD + 0.18,
      0.16,
      trav,
      TG_SURF.travertineAshlar,
      undefined,
      0,
      true
    );
  }

  // Alternating long-and-short peperino & travertine corner quoins up all four pier corners
  const quoinCourses = Math.max(4, Math.min(10, Math.floor((bodyH - 0.16) / 0.48)));
  const quoinH = (bodyH - 0.12) / Math.max(1, quoinCourses);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (let cIdx = 0; cIdx < quoinCourses; cIdx++) {
        const longU = cIdx % 2 === 0;
        const qw = Math.min(pierW * 0.42, longU ? 0.44 : 0.28);
        const qd = Math.min(bodyD * 0.26, longU ? 0.28 : 0.44);
        const qu = sx * (bodyW / 2 - qw / 2 + 0.04);
        const qv = sz * (bodyD / 2 - qd / 2 + 0.04);
        const qCol = cIdx % 3 === 0 ? peperino : shade(travWarm, 0.95 + (cIdx % 3) * 0.025);
        k.box(
          qu,
          qv,
          bodyBaseY + 0.06 + cIdx * quoinH,
          qw,
          qd,
          quoinH - 0.04,
          qCol,
          TG_SURF.travertineAshlar,
          undefined,
          0,
          true
        );
      }
    }
  }

  // Radial peperino arch voussoirs (*cunei*, after the 13 excavated blocks), travertine keystone & Gallic spandrel *clipei*
  const rArch = archSpan / 2;
  const voussoirCount = 9;
  const colR = Math.min(0.2, W * 0.048, pierW * 0.18);
  for (const sv of [-1, 1]) {
    const faceV = sv * (bodyD / 2 + 0.05);
    for (let i = 0; i < voussoirCount; i++) {
      const t = i / Math.max(1, voussoirCount - 1);
      const ang = Math.PI * (0.09 + 0.82 * t);
      const isKeystone = i === Math.floor(voussoirCount / 2);
      const rad = rArch + (isKeystone ? 0.16 : 0.12);
      const vu = Math.cos(ang) * rad;
      const vy = springWorldY + Math.sin(ang) * rad - 0.11;
      const vw = isKeystone ? Math.min(0.34, archSpan * 0.13) : Math.min(0.24, archSpan * 0.095);
      const vh = isKeystone ? Math.min(0.46, bodyH * 0.11) : Math.min(0.26, bodyH * 0.065);
      k.box(
        vu,
        faceV,
        vy,
        vw,
        isKeystone ? 0.18 : 0.11,
        vh,
        isKeystone ? trav : shade(peperino, i % 2 === 0 ? 1.03 : 0.94),
        TG_SURF.travertineAshlar,
        undefined,
        0,
        true
      );
    }

    // Vertical gilt-bronze Allobrogian war-shield boss flush on the central keystone face
    const keyBossSz = Math.min(0.24, archSpan * 0.09);
    k.box(
      0,
      sv * (bodyD / 2 + 0.14),
      springWorldY + rArch - 0.02,
      keyBossSz,
      0.08,
      keyBossSz * 1.15,
      gilt,
      undefined,
      undefined,
      0,
      true
    );

    // Engaged Tuscan half-columns on travertine pedestals + spandrel victory *clipei*
    const colV = sv * (bodyD / 2 + colR * 0.55);
    const pedColH = bodyH * 0.18;
    for (const su of [-1, 1]) {
      k.box(
        su * pierU,
        colV,
        bodyBaseY,
        colR * 2.5,
        colR * 2.3,
        pedColH,
        trav,
        TG_SURF.travertineAshlar,
        undefined,
        0,
        true
      );
      k.col(
        su * pierU,
        colV,
        bodyBaseY + pedColH,
        colR,
        bodyH - pedColH,
        "tuscan",
        travWarm,
        TG_ROMAN_PALETTE.pompeianRed
      );

      // Vertical sculpted bronze Gallic trophy shield medallion (*clipeus*) flush on the arch spandrel
      const spandrelU = su * Math.min(pierU - colR * 1.35, rArch * 0.78);
      const spandrelY = Math.min(
        bodyBaseY + bodyH - 0.48,
        springWorldY + rArch * 0.52
      );
      const clipeusSz = Math.min(0.34, pierW * 0.25);
      k.box(
        spandrelU,
        sv * (bodyD / 2 + 0.05),
        spandrelY,
        clipeusSz,
        0.08,
        clipeusSz,
        gilt,
        undefined,
        undefined,
        0,
        true
      );
      k.box(
        spandrelU,
        sv * (bodyD / 2 + 0.09),
        spandrelY + clipeusSz * 0.26,
        clipeusSz * 0.44,
        0.06,
        clipeusSz * 0.44,
        shade(gilt, 1.08),
        undefined,
        undefined,
        0,
        true
      );
    }
  }

  // Vitruvian Republican Doric-Tuscan entablature: architrave, triglyph-metope frieze & projecting dentil cornice
  const entBaseY = bodyBaseY + bodyH;
  const architraveH = entH * 0.3;
  const friezeH = entH * 0.42;
  const corniceH = entH * 0.28;

  k.box(0, 0, entBaseY, bodyW + 0.1, bodyD + 0.14, architraveH, trav, TG_SURF.grandAshlar);
  k.box(
    0,
    0,
    entBaseY + architraveH,
    bodyW + 0.06,
    bodyD + 0.1,
    friezeH,
    shade(tufa, 0.96),
    TG_SURF.travertineAshlar
  );

  // Sculpted travertine triglyphs & bronze metope paterae across both facades
  const trigCount = Math.max(5, Math.min(11, Math.round(bodyW / 0.68)));
  for (const sv of [-1, 1]) {
    const trigV = sv * (bodyD / 2 + 0.08);
    for (let i = 0; i < trigCount; i++) {
      const tu = -bodyW * 0.45 + (i / Math.max(1, trigCount - 1)) * (bodyW * 0.9);
      k.box(
        tu,
        trigV,
        entBaseY + architraveH + 0.02,
        0.14,
        0.09,
        friezeH - 0.04,
        trav,
        undefined,
        undefined,
        0,
        true
      );
    }
  }

  const corniceW = Math.min(L * 0.97, bodyW + 0.36);
  const corniceD = Math.min(W * 0.9, bodyD + 0.38);
  k.box(
    0,
    0,
    entBaseY + architraveH + friezeH,
    corniceW,
    corniceD,
    corniceH,
    shade(trav, 1.04),
    TG_SURF.travertineAshlar
  );

  // 57 BCE Restored Travertine & Tufa Attic Storey with CIL VI 1303–1304 Inscription Tablets
  const atticBaseY = entBaseY + entH;
  const atticW = bodyW * 0.96;
  const atticD = bodyD * 0.9;
  k.box(
    0,
    0,
    atticBaseY,
    atticW,
    atticD,
    atticH * 0.82,
    travWarm,
    TG_SURF.grandAshlar
  );
  k.box(
    0,
    0,
    atticBaseY + atticH * 0.82,
    Math.min(L * 0.95, atticW + 0.24),
    Math.min(W * 0.86, atticD + 0.24),
    atticH * 0.18,
    shade(trav, 1.03),
    TG_SURF.travertineAshlar
  );

  for (const sv of [-1, 1]) {
    const tabV = sv * (atticD / 2 + 0.05);
    // Central tabula of Q. Fabius Maximus Allobrogicus (CIL VI 1303)
    k.box(
      0,
      tabV,
      atticBaseY + atticH * 0.14,
      atticW * 0.4,
      0.08,
      atticH * 0.54,
      TG_ROMAN_PALETTE.carraraMarble,
      undefined,
      undefined,
      0,
      true
    );
    // Flanking tabulae for Aemilius Paullus & Scipio Aemilianus (CIL VI 1304)
    for (const su of [-1, 1]) {
      k.box(
        su * atticW * 0.33,
        tabV,
        atticBaseY + atticH * 0.18,
        atticW * 0.2,
        0.07,
        atticH * 0.46,
        shade(TG_ROMAN_PALETTE.carraraMarble, 0.96),
        undefined,
        undefined,
        0,
        true
      );
    }
  }

  // Flanking Republican 6-swatch kiln terracotta weathered watershed copings on the attic shoulders
  const atticTopY = atticBaseY + atticH;
  const shoulderW = atticW * 0.26;
  const shoulderD = atticD * 0.84;
  for (const su of [-1, 1]) {
    k.saggingGableRoof(
      su * (atticW * 0.34),
      0,
      atticTopY + 0.14,
      shoulderW,
      shoulderD,
      Math.max(0.36, H * 0.042),
      {
        roofColor: k.pickKilnTile(),
        gableWallColor: travWarm,
        eaveOverhang: Math.min(0.1, W * 0.025),
        segments: 2,
        antefixes: true,
      }
    );
  }

  // Crowning Gens Fabia Triumphal Bronze Statuary: Q. Fabius Maximus Allobrogicus + Scipio Aemilianus & Aemilius Paullus
  const centralPedW = Math.min(atticW * 0.32, 1.65);
  const centralPedD = Math.min(atticD * 0.68, 1.65);
  const centralPedH = H * 0.032;
  k.box(
    0,
    0,
    atticTopY,
    centralPedW,
    centralPedD,
    centralPedH,
    trav,
    TG_SURF.travertineAshlar
  );
  // Heroic bronze imperator statue of Allobrogicus in center + flanking ancestral bronze statues on ridge pedestals
  const heroStatH = Math.max(0.95, H * 0.125);
  k.statue(0, 0, atticTopY + centralPedH, heroStatH, gilt, false, false);
  for (const su of [-1, 1]) {
    const flankU = su * (atticW * 0.34);
    const flankBaseY = atticTopY + 0.14 + Math.max(0.36, H * 0.042);
    k.box(
      flankU,
      0,
      flankBaseY - 0.12,
      0.48,
      0.48,
      0.16,
      trav,
      TG_SURF.travertineAshlar,
      undefined,
      0,
      true
    );
    k.statue(
      flankU,
      0,
      flankBaseY + 0.04,
      heroStatH * 0.78,
      bronze,
      false,
      false
    );
  }

  // Tiny Glade moss cushions on the cornice shelf & climbing Hedera ivy up the shaded rear tufa pier
  k.mossCushions(
    -pierU * 0.9,
    0,
    atticBaseY + 0.02,
    pierW * 0.6,
    corniceD * 0.5,
    3,
    0.22
  );
  k.climbingIvy(
    pierU * 0.82,
    -(bodyD / 2 - 0.08),
    bodyBaseY + 0.12,
    bodyH * 0.74,
    -Math.PI / 2
  );

  return k.out;
}

/**
 * 2. Equestrian Statue of Domitian (*Equus Maximus Domitiani Imperatoris*, 91–96 CE)
 * Colossal gilded-bronze horseman erected in the middle of the Forum Romanum after Domitian's double triumph
 * over the Chatti and Dacians, immortalized in Statius *Silvae* 1.1 and excavated by Giacomo Boni (1902),
 * who uncovered the 11.8 × 5.9 m concrete foundation with three travertine hoof-anchoring socket blocks.
 * Features a 3-stepped Luna marble crepidoma, Flavian sacrificial *ara*, giallo-antico pilastered & porphyry-paneled
 * pedestal, raised right forehoof trampling captive River *Rhenus*, and Domitian extending his right hand in command
 * while holding a gilded statuette of Pallas Minerva in his left.
 */
function buildEquusDomitiani(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(4.6, ctx.p.L);
  const W = Math.max(3.2, ctx.p.W);
  const H = Math.max(6.4, ctx.p.H);
  const y = ctx.p.y;

  const luna = TG_ROMAN_PALETTE.carraraMarble;
  const trav = TG_ROMAN_PALETTE.travertine;
  const giallo = TG_ROMAN_PALETTE.gialloAntico;
  const porph = TG_ROMAN_PALETTE.porphyry;
  const gilt = TG_ROMAN_PALETTE.giltBronze;
  const bronze = TG_ROMAN_PALETTE.agedBronze;

  // 1. Forum Romanum opus-sectile precinct slab & 3-stepped Carrara marble crepidoma
  const slabH = H * 0.024;
  k.box(
    0,
    0,
    y,
    L * 0.96,
    W * 0.96,
    slabH,
    trav,
    TG_SURF.travertineAshlar,
    TG_SURF.opusSectileSquare
  );

  const stepCount = 3;
  const crepTotalH = H * 0.086;
  const stepH = crepTotalH / stepCount;
  for (let i = 0; i < stepCount; i++) {
    const fracL = 0.9 - i * 0.055;
    const fracW = 0.88 - i * 0.065;
    k.box(
      -L * 0.02,
      0,
      y + slabH + i * stepH,
      L * fracL,
      W * fracW,
      stepH,
      shade(luna, 0.97 + i * 0.015),
      TG_SURF.grandAshlar,
      TG_SURF.marblePaving
    );
  }
  const crepTopY = y + slabH + crepTotalH;

  // Corner travertine precinct cippi with gilt pinecones & lateral Flavian marble balustrade screens (*plutei*)
  const cippusH = H * 0.095;
  const cippusW = Math.min(0.48, W * 0.085);
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      const cu = su * L * 0.43;
      const cv = sv * W * 0.42;
      k.box(
        cu,
        cv,
        y + slabH,
        cippusW,
        cippusW,
        cippusH,
        trav,
        TG_SURF.travertineAshlar,
        undefined,
        0,
        true
      );
      k.dome(
        cu,
        cv,
        y + slabH + cippusH,
        cippusW * 0.34,
        cippusW * 0.46,
        gilt,
        8,
        undefined,
        true
      );
    }
  }

  // Lateral carved marble balustrades capped with warm 6-swatch kiln terracotta coping tiles
  for (const sv of [-1, 1]) {
    const railV = sv * W * 0.36;
    const railW = L * 0.56;
    const railH = H * 0.055;
    k.box(
      -L * 0.03,
      railV,
      crepTopY,
      railW,
      0.2,
      railH,
      shade(luna, 0.96),
      TG_SURF.travertineAshlar,
      undefined,
      0,
      true
    );
    k.gable(
      -L * 0.03,
      railV,
      crepTopY + railH,
      railW + 0.08,
      0.3,
      0.14,
      k.pickKilnTile(),
      TG_SURF.terracottaRoof,
      luna,
      0,
      true
    );
  }

  // Ceremonial Flavian marble sacrificial altar (*ara*) on the eastern (+u) forecourt facing Temple of Divus Julius
  const araU = L * 0.33;
  const araW = Math.min(1.15, L * 0.11);
  const araD = Math.min(1.45, W * 0.25);
  const araH = H * 0.085;
  k.box(araU, 0, crepTopY, araW * 1.16, araD * 1.14, araH * 0.2, trav, TG_SURF.travertineAshlar, undefined, 0, true);
  k.box(araU, 0, crepTopY + araH * 0.2, araW, araD, araH * 0.64, luna, TG_SURF.grandAshlar, undefined, 0, true);
  k.box(
    araU,
    0,
    crepTopY + araH * 0.84,
    araW * 1.18,
    araD * 1.16,
    araH * 0.16,
    shade(luna, 1.03),
    undefined,
    TG_SURF.terracottaRoof,
    0,
    true
  );
  // Horizontal giallo antico Ionic altar bolster scrolls (*pulvini*) & gilt bronze sacrificial focus patera
  for (const sv of [-1, 1]) {
    k.box(
      araU,
      sv * (araD * 0.48),
      crepTopY + araH,
      araW * 1.06,
      0.18,
      0.16,
      giallo,
      undefined,
      undefined,
      0,
      true
    );
  }
  k.cyl(araU, 0, crepTopY + araH, 0.22, 0.1, k.pickKilnTile(), 10, 0.18, TG_SURF.terracottaRoof, undefined, true);
  k.dome(araU, 0, crepTopY + araH + 0.1, 0.16, 0.09, gilt, 8, undefined, true);

  // 2. Lofty Flavian Marble, Giallo Antico & Porphyry Pedestal
  const pedU = -L * 0.04;
  const pedL = L * 0.48;
  const pedW = W * 0.46;
  const pedH = H * 0.37;

  // Molded Attic base torus & scotia plinth
  k.box(
    pedU,
    0,
    crepTopY,
    pedL + 0.44,
    pedW + 0.44,
    pedH * 0.14,
    trav,
    TG_SURF.travertineAshlar
  );
  k.box(
    pedU,
    0,
    crepTopY + pedH * 0.14,
    pedL + 0.2,
    pedW + 0.2,
    pedH * 0.08,
    shade(luna, 0.96),
    TG_SURF.grandAshlar
  );

  // Main Luna marble pedestal die
  const dieBaseY = crepTopY + pedH * 0.22;
  const dieH = pedH * 0.62;
  k.box(pedU, 0, dieBaseY, pedL, pedW, dieH, luna, TG_SURF.grandAshlar);

  // Engaged giallo antico Corinthian corner columns framing the pedestal
  const pilR = Math.min(0.22, W * 0.04);
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      k.col(
        pedU + su * (pedL / 2 + pilR * 0.35),
        sv * (pedW / 2 + pilR * 0.35),
        dieBaseY,
        pilR,
        dieH,
        "corinthian",
        giallo
      );
    }
  }

  // Imperial porphyry relief panels on north/south flanks with gilded Dacian/Chatti shield *tropaea*
  for (const sv of [-1, 1]) {
    const faceV = sv * (pedW / 2 + 0.05);
    k.box(
      pedU,
      faceV,
      dieBaseY + dieH * 0.16,
      pedL * 0.74,
      0.08,
      dieH * 0.68,
      porph,
      undefined,
      undefined,
      0,
      true
    );
    // Vertical sculpted Dacian/Chatti shield *tropaea* plaques mounted flush on the porphyry relief panels
    const tropSz = Math.min(0.46, dieH * 0.2);
    for (const du of [-0.22, 0, 0.22]) {
      k.box(
        pedU + du * pedL,
        sv * (pedW / 2 + 0.1),
        dieBaseY + dieH * 0.34,
        tropSz,
        0.08,
        du === 0 ? tropSz * 1.2 : tropSz,
        du === 0 ? gilt : bronze,
        undefined,
        undefined,
        0,
        true
      );
    }
  }

  // Eastern (+u) & western (-u) porphyry dedicatory *tabulae ansatae*
  for (const su of [-1, 1]) {
    k.box(
      pedU + su * (pedL / 2 + 0.05),
      0,
      dieBaseY + dieH * 0.2,
      0.08,
      pedW * 0.58,
      dieH * 0.6,
      porph,
      undefined,
      undefined,
      0,
      true
    );
  }

  // Heavy projecting Flavian modillion cornice
  const corniceY = dieBaseY + dieH;
  const corniceH = pedH * 0.16;
  k.box(
    pedU,
    0,
    corniceY,
    pedL + 0.5,
    pedW + 0.5,
    corniceH,
    shade(luna, 1.04),
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );

  // Stepped marble statue plinth + Giacomo Boni's 3 travertine hoof-socket blocks (1902 excavation!)
  const pedTopY = crepTopY + pedH;
  const plinthH = H * 0.026;
  k.box(
    pedU,
    0,
    pedTopY,
    pedL * 0.84,
    pedW * 0.78,
    plinthH,
    trav,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );

  const statBaseY = pedTopY + plinthH;
  const statH = H - (statBaseY - y);
  const horseSpan = Math.min(statH * 0.66, pedL * 0.72);
  const horseHalfV = Math.min(statH * 0.11, pedW * 0.22);

  // Three grounded travertine socket blocks & bronze legs (rear-left, rear-right, front-left)
  const groundedLegs: [number, number][] = [
    [pedU - horseSpan * 0.34, -horseHalfV],
    [pedU - horseSpan * 0.28, horseHalfV],
    [pedU + horseSpan * 0.3, -horseHalfV],
  ];
  const barrelBaseY = statBaseY + statH * 0.33;
  const legR = Math.max(0.08, statH * 0.03);

  for (const [lu, lv] of groundedLegs) {
    // Travertine socket block (Boni 1902)
    k.box(
      lu,
      lv,
      statBaseY,
      legR * 3.1,
      legR * 3.1,
      statH * 0.032,
      trav,
      TG_SURF.travertineAshlar,
      undefined,
      0,
      true
    );
    // Bronze hoof, cannon bone, knee/hock joint & muscular upper leg
    k.cyl(lu, lv, statBaseY + statH * 0.03, legR * 1.18, statH * 0.04, shade(gilt, 0.88), 8, legR * 0.92, undefined, undefined, true);
    k.cyl(lu, lv, statBaseY + statH * 0.07, legR * 0.82, statH * 0.13, gilt, 8, legR * 0.9, undefined, undefined, true);
    k.dome(lu, lv, statBaseY + statH * 0.19, legR * 0.98, statH * 0.04, gilt, 8, undefined, true);
    k.cyl(lu, lv, statBaseY + statH * 0.21, legR * 1.25, statH * 0.14, gilt, 8, legR * 0.95, undefined, undefined, true);
  }

  // Captive River *Rhenus* crouching under the raised right (+v) forehoof (Statius *Silvae* 1.1.50–51)
  const rhenusU = pedU + horseSpan * 0.36;
  const rhenusV = horseHalfV * 1.05;
  k.box(
    rhenusU,
    rhenusV,
    statBaseY,
    statH * 0.16,
    statH * 0.12,
    statH * 0.09,
    bronze,
    undefined,
    undefined,
    0.2,
    true
  );
  k.dome(
    rhenusU + statH * 0.06,
    rhenusV,
    statBaseY + statH * 0.085,
    statH * 0.048,
    statH * 0.065,
    bronze,
    8,
    undefined,
    true
  );
  // Overturned bronze river-urn & cerulean water glint
  k.cyl(
    rhenusU + statH * 0.11,
    rhenusV + statH * 0.05,
    statBaseY,
    statH * 0.032,
    statH * 0.045,
    TG_ROMAN_PALETTE.verdigris,
    8,
    statH * 0.022,
    undefined,
    undefined,
    true
  );

  // Raised right (+v) foreleg poised triumphantly over captive *Rhenus*
  const rfU = pedU + horseSpan * 0.34;
  const rfV = horseHalfV;
  k.cyl(rfU - statH * 0.03, rfV, statBaseY + statH * 0.24, legR * 1.22, statH * 0.12, gilt, 8, legR * 0.95, undefined, undefined, true);
  k.dome(rfU + statH * 0.02, rfV, statBaseY + statH * 0.23, legR * 1.02, statH * 0.045, gilt, 8, undefined, true);
  k.cyl(rfU + statH * 0.03, rfV, statBaseY + statH * 0.13, legR * 0.8, statH * 0.11, gilt, 8, legR * 0.9, undefined, undefined, true);
  k.box(rfU + statH * 0.04, rfV, statBaseY + statH * 0.11, legR * 2.0, legR * 1.8, statH * 0.03, shade(gilt, 0.88), undefined, undefined, 0, true);

  // Colossal gilded equine barrel, muscular chest, rounded dorsal vault & croup
  const barrelH = statH * 0.21;
  const barrelW = horseHalfV * 2.55;
  k.box(pedU, 0, barrelBaseY, horseSpan * 0.72, barrelW, barrelH * 0.74, gilt, undefined, undefined, 0, true);
  k.vault(
    pedU,
    0,
    barrelBaseY + barrelH * 0.7,
    horseSpan * 0.72,
    barrelW,
    barrelH * 0.36,
    gilt,
    0,
    TG_SURF.metalDome,
    10,
    true
  );
  k.dome(
    pedU + horseSpan * 0.34,
    0,
    barrelBaseY + barrelH * 0.06,
    barrelW * 0.54,
    barrelH * 0.88,
    shade(gilt, 1.03),
    12,
    TG_SURF.metalDome,
    true
  );
  k.dome(
    pedU - horseSpan * 0.34,
    0,
    barrelBaseY + barrelH * 0.08,
    barrelW * 0.52,
    barrelH * 0.85,
    gilt,
    12,
    TG_SURF.metalDome,
    true
  );

  // Fringed imperial saddlecloth (*ephippium*) in Pompeian red & antique bronze
  k.box(
    pedU - horseSpan * 0.02,
    0,
    barrelBaseY + barrelH * 0.22,
    horseSpan * 0.36,
    barrelW + 0.08,
    barrelH * 0.84,
    mix(TG_ROMAN_PALETTE.pompeianRed, bronze, 0.42),
    undefined,
    undefined,
    0,
    true
  );

  // Arched equine neck, crested gilt mane, spirited head & flowing bronze tail
  const neckU = pedU + horseSpan * 0.38;
  const neckBaseY = barrelBaseY + barrelH * 0.62;
  const neckH = statH * 0.23;
  k.frustum(
    neckU,
    0,
    neckBaseY,
    horseSpan * 0.22,
    barrelW * 0.56,
    neckH,
    horseSpan * 0.14,
    barrelW * 0.38,
    gilt,
    TG_SURF.metalDome,
    0,
    true
  );
  // Crested mane spine
  k.box(
    neckU - horseSpan * 0.06,
    0,
    neckBaseY + neckH * 0.1,
    horseSpan * 0.12,
    barrelW * 0.18,
    neckH * 0.96,
    shade(gilt, 0.9),
    undefined,
    undefined,
    0,
    true
  );
  // Equine head & muzzle facing East (+u)
  const headY = neckBaseY + neckH * 0.72;
  k.frustum(
    neckU + horseSpan * 0.13,
    0,
    headY,
    horseSpan * 0.2,
    barrelW * 0.36,
    statH * 0.095,
    horseSpan * 0.11,
    barrelW * 0.24,
    shade(gilt, 1.04),
    undefined,
    0,
    true
  );
  // Streaming bronze tail at -u
  k.frustum(
    pedU - horseSpan * 0.46,
    0,
    statBaseY + statH * 0.16,
    statH * 0.07,
    statH * 0.07,
    statH * 0.3,
    statH * 0.045,
    statH * 0.045,
    shade(gilt, 0.88),
    undefined,
    0,
    true
  );

  // Emperor Domitian in gilded *lorica musculata*, sweeping *paludamentum* cloak & laurel crown
  const riderU = pedU - horseSpan * 0.02;
  const riderBaseY = barrelBaseY + barrelH * 0.92;
  const torsoH = statH * 0.24;
  k.frustum(
    riderU,
    0,
    riderBaseY,
    statH * 0.13,
    statH * 0.17,
    torsoH,
    statH * 0.16,
    statH * 0.21,
    shade(gilt, 1.04),
    TG_SURF.metalDome,
    0,
    true
  );
  // Sweeping imperial *paludamentum* cloak draped over left (-v) shoulder
  k.box(
    riderU - statH * 0.06,
    -statH * 0.07,
    riderBaseY + torsoH * 0.1,
    statH * 0.16,
    statH * 0.1,
    torsoH * 0.92,
    mix(bronze, TG_ROMAN_PALETTE.pompeianRed, 0.35),
    undefined,
    undefined,
    -0.18,
    true
  );
  // Rider's armored legs gripping the horse's flanks
  for (const sv of [-1, 1]) {
    k.box(
      riderU + statH * 0.03,
      sv * (barrelW * 0.54),
      barrelBaseY + barrelH * 0.18,
      statH * 0.07,
      statH * 0.055,
      statH * 0.22,
      gilt,
      undefined,
      undefined,
      0,
      true
    );
  }

  // Laurel-wreathed imperial head
  const impHeadY = riderBaseY + torsoH;
  k.cyl(riderU, 0, impHeadY, statH * 0.04, statH * 0.035, gilt, 8, undefined, undefined, undefined, true);
  k.dome(
    riderU,
    0,
    impHeadY + statH * 0.03,
    statH * 0.065,
    statH * 0.095,
    shade(gilt, 1.05),
    10,
    TG_SURF.metalDome,
    true
  );

  // Extended right (+v) arm in peaceful command (*dextra vetat pugnas*, Silvae 1.1.37)
  k.box(
    riderU + statH * 0.12,
    statH * 0.13,
    riderBaseY + torsoH * 0.72,
    statH * 0.2,
    statH * 0.048,
    statH * 0.052,
    gilt,
    undefined,
    undefined,
    -0.15,
    true
  );

  // Left (-v) hand supporting the miniature gilded statuette of Pallas Minerva (*Silvae* 1.1.37–40)
  const minU = riderU + statH * 0.09;
  const minV = -statH * 0.14;
  const minBaseY = riderBaseY + torsoH * 0.68;
  k.box(minU - statH * 0.03, minV, minBaseY, statH * 0.12, statH * 0.048, statH * 0.048, gilt, undefined, undefined, 0.12, true);
  k.cyl(minU + statH * 0.02, minV, minBaseY + statH * 0.045, statH * 0.026, statH * 0.11, shade(gilt, 1.08), 7, statH * 0.02, undefined, undefined, true);
  k.dome(minU + statH * 0.02, minV, minBaseY + statH * 0.155, statH * 0.022, statH * 0.038, shade(gilt, 1.1), 7, undefined, true);

  // Plump Tiny Glade moss cushions along the damp lower Forum crepidoma steps
  k.mossCushions(-L * 0.38, W * 0.34, y + slabH + stepH + 0.02, 0.65, 0.45, 3, 0.24);
  k.mossCushions(L * 0.26, -W * 0.35, y + slabH + stepH + 0.02, 0.55, 0.4, 3, 0.22);

  return k.out;
}

/**
 * 3. Equestrian Statue of Constantine (*Equus / Caballus Constantini*, 334–800 CE)
 * Dedicated in 334 CE under urban prefect Anicius Paulinus Iunior (CIL VI 1141) in the Forum Romanum
 * and recorded into the 8th century by the *Notitia Regionum* (Regio VIII) and *Einsiedeln Itinerary*.
 * Sculpted as a vertical Late Antique spolia monument: stepped travertine base, *opus testaceum* brick core
 * clad in reused Carrara marble orthostates, four detached imperial porphyry Corinthian corner columns,
 * cipollino green marble frieze, 6-swatch kiln terracotta weathered drip-course, patinated antique & verdigris
 * bronze pacing charger with lifted left foreleg, diademed Constantine holding the celestial *globus*,
 * moss cushions, and early-medieval pilgrim-era climbing ivy.
 */
function buildEquusConstantini(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(3.2, ctx.p.L);
  const W = Math.max(3.2, ctx.p.W);
  const H = Math.max(6.0, ctx.p.H);
  const y = ctx.p.y;

  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const trav = TG_ROMAN_PALETTE.travertine;
  const brick = TG_ROMAN_PALETTE.opusBrick;
  const porph = TG_ROMAN_PALETTE.porphyry;
  const cipollino = TG_ROMAN_PALETTE.cipollino;
  const bronze = TG_ROMAN_PALETTE.agedBronze;
  const verdigris = TG_ROMAN_PALETTE.verdigris;
  const gilt = TG_ROMAN_PALETTE.giltBronze;

  // 1. Stepped Forum travertine & spolia marble foundation
  const step1H = H * 0.04;
  const step2H = H * 0.06;
  k.box(
    0,
    0,
    y,
    L * 0.94,
    W * 0.94,
    step1H,
    trav,
    TG_SURF.travertineAshlar,
    TG_SURF.silexBasalt
  );
  k.box(
    0,
    0,
    y + step1H,
    L * 0.8,
    W * 0.8,
    step2H,
    shade(marble, 0.96),
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );
  const stepTopY = y + step1H + step2H;

  // Corner Late Antique spolia marble bollards on the lower Forum step
  const bollardR = Math.min(0.14, Math.min(L, W) * 0.036);
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      const bu = su * L * 0.41;
      const bv = sv * W * 0.41;
      k.cyl(
        bu,
        bv,
        y + step1H,
        bollardR,
        H * 0.065,
        trav,
        8,
        bollardR * 0.85,
        TG_SURF.travertineAshlar,
        undefined,
        true
      );
      k.dome(bu, bv, y + step1H + H * 0.065, bollardR * 0.85, bollardR * 0.7, cipollino, 8, undefined, true);
    }
  }

  // 2. Late Antique *opus testaceum* brick-core & marble-spolia pedestal with 4 detached porphyry columns
  const pedL = L * 0.52;
  const pedW = W * 0.5;
  const pedH = H * 0.44;

  // Molded pedestal base socle
  const socleH = pedH * 0.15;
  k.box(
    0,
    0,
    stepTopY,
    pedL + 0.34,
    pedW + 0.34,
    socleH,
    trav,
    TG_SURF.travertineAshlar
  );

  // Exposed Late Antique *opus testaceum* Roman brick core + Carrara marble orthostate cladding panels
  const coreBaseY = stepTopY + socleH;
  const coreH = pedH * 0.67;
  k.box(0, 0, coreBaseY, pedL, pedW, coreH, brick, TG_SURF.opusTestaceum);

  // Reused Carrara marble ashlar veneer slabs on all four faces (leaving brick quoins subtly visible at corners)
  for (const su of [-1, 1]) {
    k.box(
      su * (pedL / 2 + 0.03),
      0,
      coreBaseY + coreH * 0.05,
      0.07,
      pedW * 0.78,
      coreH * 0.82,
      marble,
      TG_SURF.grandAshlar,
      undefined,
      0,
      true
    );
  }
  for (const sv of [-1, 1]) {
    k.box(
      0,
      sv * (pedW / 2 + 0.03),
      coreBaseY + coreH * 0.05,
      pedL * 0.78,
      0.07,
      coreH * 0.82,
      shade(marble, 0.97),
      TG_SURF.grandAshlar,
      undefined,
      0,
      true
    );
  }

  // Cipollino green marble upper frieze belt
  k.box(
    0,
    0,
    coreBaseY + coreH * 0.87,
    pedL + 0.1,
    pedW + 0.1,
    coreH * 0.13,
    cipollino,
    TG_SURF.grandAshlar
  );

  // Four detached Tetrarchic/Constantinian imperial porphyry Corinthian columns on corner ressaut bases
  const colR = Math.min(0.16, Math.min(L, W) * 0.038);
  const colPedH = coreH * 0.18;
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      const cu = su * (pedL / 2 + colR * 0.85);
      const cv = sv * (pedW / 2 + colR * 0.85);
      k.box(
        cu,
        cv,
        coreBaseY - socleH * 0.25,
        colR * 2.4,
        colR * 2.4,
        colPedH + socleH * 0.25,
        marble,
        TG_SURF.travertineAshlar,
        undefined,
        0,
        true
      );
      k.col(
        cu,
        cv,
        coreBaseY + colPedH,
        colR,
        coreH - colPedH,
        "corinthian",
        porph
      );
      // Projecting marble entablature ressaut block above each porphyry column
      k.box(
        cu,
        cv,
        coreBaseY + coreH,
        colR * 2.5,
        colR * 2.5,
        pedH * 0.14,
        shade(marble, 1.03),
        TG_SURF.grandAshlar,
        undefined,
        0,
        true
      );
    }
  }

  // CIL VI 1141 Dedicatory Inscription of Anicius Paulinus Iunior (334 CE) & gilt *corona civica* oak wreath on +u front
  const frontU = pedL / 2 + 0.08;
  k.box(
    frontU,
    0,
    coreBaseY + coreH * 0.18,
    0.06,
    pedW * 0.56,
    coreH * 0.44,
    shade(marble, 1.03),
    undefined,
    undefined,
    0,
    true
  );
  // Vertical sculpted gilt *corona civica* oak-wreath relief medallion above the CIL VI 1141 tablet
  const wreathSz = Math.min(0.4, pedW * 0.21);
  k.box(
    frontU + 0.03,
    0,
    coreBaseY + coreH * 0.62,
    0.06,
    wreathSz,
    wreathSz,
    gilt,
    undefined,
    undefined,
    0,
    true
  );
  k.box(
    frontU + 0.06,
    0,
    coreBaseY + coreH * 0.62 + wreathSz * 0.24,
    0.04,
    wreathSz * 0.48,
    wreathSz * 0.48,
    shade(marble, 0.96),
    undefined,
    undefined,
    0,
    true
  );

  // Projecting marble cornice + weathered 6-swatch kiln terracotta protective tile cap
  const corniceY = coreBaseY + coreH;
  const corniceH = pedH * 0.18;
  const capW = Math.min(L * 0.78, pedL + 0.46);
  const capD = Math.min(W * 0.78, pedW + 0.46);
  k.box(
    0,
    0,
    corniceY,
    capW,
    capD,
    corniceH * 0.68,
    shade(marble, 1.04),
    TG_SURF.grandAshlar
  );
  k.hip(
    0,
    0,
    corniceY + corniceH * 0.68,
    capW + 0.08,
    capD + 0.08,
    corniceH * 0.42,
    k.pickKilnTile(),
    TG_SURF.terracottaRoof,
    0,
    true
  );

  // Stepped cipollino & Carrara marble statue plinth above the terracotta-skirted cornice
  const pedTopY = stepTopY + pedH;
  const statPlinthH = H * 0.035;
  k.box(
    0,
    0,
    pedTopY,
    pedL * 0.76,
    pedW * 0.72,
    statPlinthH,
    cipollino,
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );

  // 3. Patinated Antique & Verdigris Bronze *Caballus Constantini*
  const statBaseY = pedTopY + statPlinthH;
  const statH = H - (statBaseY - y);
  const horseSpan = Math.min(statH * 0.62, L * 0.66);
  const horseHalfV = Math.min(statH * 0.105, W * 0.12);
  const legR = Math.max(0.065, statH * 0.028);
  const patinatedBronze = mix(bronze, verdigris, 0.24);

  // Three grounded bronze legs (rear-left, rear-right, front-right) + gracefully raised LEFT (-v) foreleg
  const groundedLegs: [number, number][] = [
    [-horseSpan * 0.33, -horseHalfV],
    [-horseSpan * 0.27, horseHalfV],
    [horseSpan * 0.31, horseHalfV],
  ];
  const barrelBaseY = statBaseY + statH * 0.32;

  for (const [lu, lv] of groundedLegs) {
    k.cyl(lu, lv, statBaseY, legR * 1.15, statH * 0.04, verdigris, 8, legR * 0.9, undefined, undefined, true);
    k.cyl(lu, lv, statBaseY + statH * 0.04, legR * 0.8, statH * 0.14, patinatedBronze, 8, legR * 0.88, undefined, undefined, true);
    k.dome(lu, lv, statBaseY + statH * 0.17, legR * 0.95, statH * 0.04, bronze, 8, undefined, true);
    k.cyl(lu, lv, statBaseY + statH * 0.19, legR * 1.18, statH * 0.15, bronze, 8, legR * 0.92, undefined, undefined, true);
  }

  // Lifted left (-v) foreleg in ceremonial *Caballus* walk
  const lfU = horseSpan * 0.34;
  const lfV = -horseHalfV;
  k.cyl(lfU - statH * 0.03, lfV, statBaseY + statH * 0.22, legR * 1.16, statH * 0.12, bronze, 8, legR * 0.92, undefined, undefined, true);
  k.dome(lfU + statH * 0.02, lfV, statBaseY + statH * 0.21, legR * 0.98, statH * 0.042, patinatedBronze, 8, undefined, true);
  k.cyl(lfU + statH * 0.02, lfV, statBaseY + statH * 0.11, legR * 0.78, statH * 0.1, patinatedBronze, 8, legR * 0.85, undefined, undefined, true);
  k.box(lfU + statH * 0.03, lfV, statBaseY + statH * 0.09, legR * 1.9, legR * 1.7, statH * 0.028, verdigris, undefined, undefined, 0, true);

  // Rounded bronze equine barrel, chest, dorsal vault, croup & verdigris-patinated *stragulum* saddlecloth
  const barrelH = statH * 0.21;
  const barrelW = horseHalfV * 2.5;
  k.box(0, 0, barrelBaseY, horseSpan * 0.7, barrelW, barrelH * 0.72, bronze, undefined, undefined, 0, true);
  k.vault(
    0,
    0,
    barrelBaseY + barrelH * 0.68,
    horseSpan * 0.7,
    barrelW,
    barrelH * 0.36,
    patinatedBronze,
    0,
    TG_SURF.metalDome,
    10,
    true
  );
  k.dome(
    horseSpan * 0.33,
    0,
    barrelBaseY + barrelH * 0.06,
    barrelW * 0.52,
    barrelH * 0.86,
    bronze,
    10,
    TG_SURF.metalDome,
    true
  );
  k.dome(
    -horseSpan * 0.33,
    0,
    barrelBaseY + barrelH * 0.08,
    barrelW * 0.5,
    barrelH * 0.84,
    patinatedBronze,
    10,
    TG_SURF.metalDome,
    true
  );
  k.box(
    -horseSpan * 0.02,
    0,
    barrelBaseY + barrelH * 0.2,
    horseSpan * 0.36,
    barrelW + 0.06,
    barrelH * 0.82,
    verdigris,
    undefined,
    undefined,
    0,
    true
  );

  // Arched neck, Late Antique braided forelock (*cirrus*), bowed equine head & bronze tail
  const neckU = horseSpan * 0.36;
  const neckBaseY = barrelBaseY + barrelH * 0.6;
  const neckH = statH * 0.22;
  k.frustum(
    neckU,
    0,
    neckBaseY,
    horseSpan * 0.22,
    barrelW * 0.54,
    neckH,
    horseSpan * 0.14,
    barrelW * 0.36,
    bronze,
    TG_SURF.metalDome,
    0,
    true
  );
  k.frustum(
    neckU + horseSpan * 0.12,
    0,
    neckBaseY + neckH * 0.66,
    horseSpan * 0.19,
    barrelW * 0.34,
    statH * 0.09,
    horseSpan * 0.1,
    barrelW * 0.22,
    patinatedBronze,
    undefined,
    0,
    true
  );
  // Topknot *cirrus* tuft between the ears (like the Capitoline Caballus!)
  k.dome(
    neckU + horseSpan * 0.07,
    0,
    neckBaseY + neckH * 0.95,
    statH * 0.026,
    statH * 0.04,
    gilt,
    7,
    undefined,
    true
  );
  // Bronze tail
  k.frustum(
    -horseSpan * 0.45,
    0,
    statBaseY + statH * 0.14,
    statH * 0.065,
    statH * 0.065,
    statH * 0.3,
    statH * 0.04,
    statH * 0.04,
    patinatedBronze,
    undefined,
    0,
    true
  );

  // Emperor Constantine draped in Late Antique *chlamys* with gilt shoulder *fibula*, jeweled *diadema* & *globus*
  const riderBaseY = barrelBaseY + barrelH * 0.9;
  const torsoH = statH * 0.245;
  k.frustum(
    -horseSpan * 0.02,
    0,
    riderBaseY,
    statH * 0.13,
    statH * 0.16,
    torsoH,
    statH * 0.155,
    statH * 0.2,
    patinatedBronze,
    TG_SURF.metalDome,
    0,
    true
  );
  // Gilt-bronze circular imperial *fibula* brooch clasping the chlamys on the right (+v) shoulder
  k.dome(
    horseSpan * 0.02,
    statH * 0.095,
    riderBaseY + torsoH * 0.82,
    statH * 0.026,
    statH * 0.022,
    gilt,
    8,
    undefined,
    true
  );
  for (const sv of [-1, 1]) {
    k.box(
      horseSpan * 0.01,
      sv * (barrelW * 0.53),
      barrelBaseY + barrelH * 0.16,
      statH * 0.065,
      statH * 0.052,
      statH * 0.22,
      bronze,
      undefined,
      undefined,
      0,
      true
    );
  }

  // Upward-gazing Constantinian head & gilded pearl *diadema*
  const headBaseY = riderBaseY + torsoH;
  k.cyl(-horseSpan * 0.02, 0, headBaseY, statH * 0.038, statH * 0.035, bronze, 8, undefined, undefined, undefined, true);
  k.dome(
    -horseSpan * 0.02,
    0,
    headBaseY + statH * 0.03,
    statH * 0.062,
    statH * 0.095,
    bronze,
    10,
    TG_SURF.metalDome,
    true
  );
  // Gilded Constantinian *diadema* crown band
  k.cyl(
    -horseSpan * 0.02,
    0,
    headBaseY + statH * 0.068,
    statH * 0.066,
    statH * 0.024,
    gilt,
    10,
    statH * 0.064,
    undefined,
    undefined,
    true
  );

  // Right (+v) arm extended in Late Antique *adventus* clemency gesture
  k.box(
    horseSpan * 0.11,
    statH * 0.12,
    riderBaseY + torsoH * 0.74,
    statH * 0.19,
    statH * 0.046,
    statH * 0.05,
    bronze,
    undefined,
    undefined,
    -0.18,
    true
  );

  // Left (-v) hand holding the gilded imperial *globus* (celestial orb)
  const orbU = horseSpan * 0.09;
  const orbV = -statH * 0.13;
  const orbY = riderBaseY + torsoH * 0.62;
  k.box(orbU - statH * 0.03, orbV, orbY, statH * 0.11, statH * 0.045, statH * 0.045, patinatedBronze, undefined, undefined, 0.14, true);
  k.dome(orbU + statH * 0.025, orbV, orbY + statH * 0.04, statH * 0.042, statH * 0.055, gilt, 9, TG_SURF.metalDome, true);

  // 8th-century Einsiedeln pilgrim-era bryophyte moss cushions & climbing Hedera ivy on shaded rear brick/spolia face
  k.mossCushions(0, W * 0.34, stepTopY + 0.02, L * 0.45, 0.28, 3, 0.2);
  k.mossCushions(-pedL * 0.3, -pedW * 0.3, pedTopY + 0.02, 0.4, 0.35, 2, 0.18);
  k.climbingIvy(
    -(pedL / 2 - 0.08),
    0,
    stepTopY + 0.08,
    pedH * 0.72,
    Math.PI
  );

  return k.out;
}

export const MONUMENT_SHARD_M10: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a-fornix-fabianus",
      title: "Fornix Fabianus (Arch of Fabius)",
      latinName: "Fornix Fabianus",
      category: "monument",
      culture: "roman",
      eraSpan: [-121, 1546],
      landmarkIds: ["a-fornix-fabianus"],
      dimensionsM: [6, 4, 9],
      materials: [
        "Aniene & Grotta Oscura opus quadratum tufa",
        "Peperino (lapis Albanus) radial voussoirs",
        "Travertine (lapis Tiburtinus) imposts & quoins",
        "Gilded & aged bronze statuary",
        "Kiln terracotta watershed coping",
      ],
      tinyGladeDetails: [
        "Polygonal silex basalt Sacra Via roadway & travertine wheel-guard crepidines",
        "Alternating long-and-short peperino & travertine corner quoins on Aniene tufa piers",
        "9 radial peperino arch voussoirs with projecting travertine keystone & Gallic shield boss",
        "Vitruvian Doric-Tuscan triglyph-metope frieze & engaged Pompeian-red Tuscan half-columns",
        "Sagging 6-swatch kiln terracotta shoulder copings flanking CIL VI 1303–1304 Gens Fabia bronze statues",
        "3D bryophyte moss cushions & climbing Hedera ivy on weathered Republican tufa",
      ],
      historicalSources: [
        "Platner-Ashby 1929 pp. 211–212 (Fornix Fabianus)",
        "Steinby LTUR II pp. 264–266, s.v. Fornix Fabianus (L. Chioffo)",
        "Lanciani FUR pl. 29",
        "Claridge Rome 2010",
        "Vitruvius De Architectura IV.3",
        "CIL VI 1303–1304; Cicero Pro Plancio 17",
      ],
      districtTag: "Forum Romanum",
      audit: {
        passed: true,
        auditedBy: "critic-c02",
        vertexCount: 5781,
        triangleCount: 2805,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Verified Republican opus quadratum tufa arch, 9 radial peperino voussoirs, Doric-Tuscan triglyphs, kiln-tile shoulder copings, CIL VI 1303–1304 statuary, strict TS, grounding, and bounds. Fixed spandrel clipei & keystone shield bosses to stand vertically flush on the arch facades.",
      },
    },
    build: buildFornixFabianus,
  },
  {
    meta: {
      id: "monument:rome:a-equus-domitiani",
      title: "Equestrian Statue of Domitian",
      latinName: "Equus Maximus Domitiani Imperatoris",
      category: "monument",
      culture: "roman",
      eraSpan: [91, 96],
      landmarkIds: ["a-equus-domitiani"],
      dimensionsM: [11.8, 5.9, 12],
      materials: [
        "Carrara (Luna) marble",
        "Giallo antico & imperial porphyry",
        "Travertine hoof-anchoring socket blocks",
        "Colossal gilded bronze",
        "Kiln terracotta balustrade & altar tiles",
      ],
      tinyGladeDetails: [
        "Opus sectile Forum precinct with 3-stepped Luna marble crepidoma & pinecone-topped cippi",
        "Eastern ceremonial Flavian sacrificial marble ara with giallo antico pulvini & kiln-tile hearth",
        "Giallo antico Corinthian corner columns & porphyry Dacian/Chatti tropaea relief panels",
        "Giacomo Boni's 3 travertine hoof-socket blocks & captive River Rhenus under raised right forehoof",
        "Colossal gilded charger & armored Domitian extending right hand and holding Pallas Minerva statuette",
        "3D bryophyte moss cushions along damp Forum crepidoma steps",
      ],
      historicalSources: [
        "Statius Silvae 1.1 (Ecus Maximus Domitiani Imp.)",
        "Platner-Ashby 1929 pp. 201–202 (Equus Domitiani)",
        "Steinby LTUR II pp. 228–229, s.v. Equus: Domitianus (C.F. Giuliani & P. Verduchi)",
        "Lanciani FUR pl. 29",
        "Claridge Rome 2010 pp. 86–87",
        "RIC II.1 Domitian 797 (95–96 CE sestertius)",
      ],
      districtTag: "Forum Romanum",
      audit: {
        passed: true,
        auditedBy: "critic-c02",
        vertexCount: 5734,
        triangleCount: 2706,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes:
          "Verified Statius Silvae 1.1 iconography (Boni's 3 hoof-socket blocks, captive Rhenus under raised right forehoof, Pallas Minerva statuette), strict TS, grounding, and 11.8x5.9x12m bounds. Fixed flank tropaea shields to vertical plaques and altar pulvini to horizontal scroll bolsters.",
      },
    },
    build: buildEquusDomitiani,
  },
  {
    meta: {
      id: "monument:rome:a-equus-constantini",
      title: "Equestrian Statue of Constantine",
      latinName: "Equus Constantini",
      category: "monument",
      culture: "roman",
      eraSpan: [334, 800],
      landmarkIds: ["a-equus-constantini"],
      dimensionsM: [4, 4, 10],
      materials: [
        "Carrara marble spolia orthostates",
        "Opus testaceum Late Antique Roman brick",
        "Imperial porphyry & cipollino green marble",
        "Patinated antique & verdigris bronze with gilt accents",
        "Kiln terracotta protective drip-course",
      ],
      tinyGladeDetails: [
        "Stepped Forum travertine foundation with spolia marble bollards & cipollino finials",
        "Opus testaceum brick core clad in reused marble slabs with 4 detached porphyry Corinthian columns",
        "CIL VI 1141 inscription of Anicius Paulinus Iunior (334 CE) & gilt corona civica oak wreath",
        "Weathered 6-swatch kiln terracotta protective hipped cornice cap over cipollino frieze",
        "Patinated antique & verdigris bronze pacing Caballus with lifted left foreleg & cirrus topknot",
        "Diademed Constantine with gilt chlamys fibula, celestial globus, moss cushions & 8th-century pilgrim ivy",
      ],
      historicalSources: [
        "Platner-Ashby 1929 p. 201 (Equus Constantini)",
        "Steinby LTUR II pp. 226–227, s.v. Equus: Constantinus (P. Verduchi)",
        "Notitia Regionum Urbis Romae Regio VIII (Forum Romanum Magnum)",
        "CIL VI 1141 (Anicius Paulinus Iunior, 334 CE)",
        "Einsiedeln Itinerary (Cavallus Constantini)",
        "Claridge Rome 2010 p. 90",
      ],
      districtTag: "Forum Romanum",
      audit: {
        passed: true,
        auditedBy: "critic-c02",
        vertexCount: 5731,
        triangleCount: 2691,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Verified Late Antique spolia brick-and-porphyry pedestal, Caballus Constantini pacing silhouette, diademed Constantine with globus, strict TS, grounding, and 4x4x10m bounds. Fixed corona civica wreath to sit vertically flush above CIL VI 1141.",
      },
    },
    build: buildEquusConstantini,
  },
];
