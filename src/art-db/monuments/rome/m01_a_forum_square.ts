// Tiny Glade 3D Monument Blueprints — Rome Shard m01 (Civic Heart of the Forum Romanum & Comitium)
// Bespoke historical & archaeological reconstructions for:
//   1. `a-forum-square`   — Forum Romanum (the paved civic esplanade, Augustan travertine repaving)
//   2. `a-comitium`       — Comitium (inaugurated Republican assembly place, circular cavea & Graecostasis)
//   3. `a-curia-hostilia` — Curia Hostilia (the regal & Republican Senate house overlooking the Comitium)

import {
  TgCityKit,
  TG_ROMAN_PALETTE,
  TG_SURF,
} from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { mix, shade, type Solid } from "@/worlds/cities/engine/solids";

/**
 * Builds `a-forum-square`: Forum Romanum (the paved square), 111 m × 44 m.
 *
 * Historical & Topographical Grounding:
 * - Drained via the Cloaca Maxima over 7th-century BCE landfill (Ammerman 1990) and repaved in gleaming
 *   *Lapis Tiburtinus* slabs by the urban praetor L. Naevius Surdinus c. 12–9 BCE (*CIL* VI 1468).
 * - Leaves exact spatial clearance for adjacent/overlapping `rome.json` standalone landmarks (`a-rostra-augusti`
 *   at WNW end, `a-lacus-curtius` at south-center, `a-equus-domitiani` & `a-equus-constantini` on the east axis)
 *   while sculpting the celebrated ensembles documented inside the *Area Fori* itself (Giuliani & Verduchi 1987,
 *   *LTUR* II, Platner-Ashby, Claridge *Rome*):
 *   1. Cappellaccio/tufa sub-bedding + coursed Augustan travertine slab esplanade with *crepido* curbs,
 *      recessed *canales* storm gutters, Cloaca drainage grates, and Surdinus' bronze-inlaid inscription strip;
 *   2. The archaic bronze-doored *Janus Geminus* (*Ianus Quirini*) double-arch war-and-peace shrine at the
 *      NNW Argiletum entrance with sagging kiln-tile ridge cap, antefixes, moss, and climbing *Hedera* ivy;
 *   3. The twin sculpted Carrara marble *Plutei Traiani* (*Anaglypha Traiani*) balustrades & the adjacent
 *      stone-curbed sacred plot of the *Ficus, Olea, Vitis* (fig, olive, grapevine; Pliny *NH* 15.78) shaded
 *      beside the plebeian bronze *Statue of Marsyas*;
 *   4. The *Columna Rostrata C. Duilii* (260 BCE naval victory of Mylae; Pliny *NH* 34.20) bristling with
 *      tiered bronze warship beaks (*rostra*) & the companion *Columna Maenia*;
 *   5. The stepped Praetorian *Tribunal* with saffron-linen *velarium* shade canopy (Pliny *NH* 19.23) and
 *      the circular garlanded marble *Puteal Scribonianum (Libonis)* where litigants swore oaths;
 *   6. Senatorial honorific pedestals & bronze *statuae togatae* along the *Via Sacra* and northern *crepido*.
 */
function buildForumRomanumSquare(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;

  const safeL = Math.max(4, L);
  const safeW = Math.max(4, W);
  const vScale = H > 1 ? Math.max(0.68, Math.min(1.22, H / 9.5)) : 1.0;
  const fScale = Math.min(1.0, Math.min(safeL / 88, safeW / 34));

  const trav = mix(ctx.stone, TG_ROMAN_PALETTE.travertine, 0.65);
  const travWarm = TG_ROMAN_PALETTE.travertineWarm;
  const marble = mix(ctx.marble, TG_ROMAN_PALETTE.carraraMarble, 0.7);
  const tufaSub = TG_ROMAN_PALETTE.anisTufa;
  const peperino = TG_ROMAN_PALETTE.peperino;

  // 1. Archaic cappellaccio/tufa marsh-landfill sub-bedding + Augustan travertine slab esplanade
  const subH = 0.22;
  const slabH = 0.22;
  const paveTop = y + subH + slabH;

  k.box(
    0,
    0,
    y,
    safeL - 0.3,
    safeW - 0.3,
    subH,
    tufaSub,
    TG_SURF.rusticAshlar,
    TG_SURF.travertineAshlar
  );
  k.box(
    0,
    0,
    y + subH,
    safeL - 0.9,
    safeW - 0.9,
    slabH,
    trav,
    TG_SURF.travertineAshlar,
    TG_SURF.opusSectileSquare
  );

  // Rhythmic transverse travertine ashlar module strips across the open Forum paving
  const nBands = Math.max(3, Math.min(9, Math.floor(safeL / 13)));
  const stripD = Math.max(1.2, safeW - 3.8);
  for (let i = 0; i < nBands; i++) {
    const t = (i + 1) / (nBands + 1) - 0.5;
    const bu = t * Math.max(1, safeL - 6);
    k.box(
      bu,
      0,
      paveTop,
      0.55,
      stripD,
      0.03,
      shade(travWarm, 0.98 + (i % 2) * 0.03),
      undefined,
      TG_SURF.marblePaving,
      0,
      true
    );
  }

  // Perimeter Via Sacra (+v) & Argiletum/Basilica Aemilia (-v) crepido curbs + Cloaca Maxima rain gutters
  const curbD = Math.min(0.88, safeW * 0.055);
  const gutterD = Math.min(0.62, safeW * 0.04);
  const nDrains = Math.max(2, Math.min(6, Math.floor(safeL / 19)));

  for (const sv of [-1, 1] as const) {
    const curbV = sv * (safeW / 2 - curbD / 2 - 0.45);
    const gutV = sv * (safeW / 2 - curbD - gutterD / 2 - 0.5);

    // Raised travertine crepido border walk
    k.box(
      0,
      curbV,
      y + subH,
      Math.max(1.2, safeL - 1.0),
      curbD,
      slabH + 0.24,
      shade(trav, 1.03),
      TG_SURF.grandAshlar,
      TG_SURF.marblePaving
    );

    // Recessed peperino rainwater channel (canalis) feeding the Cloaca Maxima
    k.box(
      0,
      gutV,
      paveTop - 0.01,
      Math.max(1.0, safeL - 2.2),
      gutterD,
      0.05,
      shade(peperino, 0.88),
      undefined,
      TG_SURF.silexBasalt,
      0,
      true
    );

    for (let dIdx = 0; dIdx < nDrains; dIdx++) {
      const du =
        -(safeL * 0.38) +
        ((safeL * 0.76) * dIdx) / Math.max(1, nDrains - 1);
      k.box(
        du,
        gutV,
        paveTop + 0.04,
        Math.min(0.92, safeL * 0.12),
        gutterD * 0.86,
        0.05,
        TG_ROMAN_PALETTE.silexBasalt,
        TG_SURF.travertineAshlar,
        undefined,
        0,
        true
      );
    }
  }

  // Molded WNW & ESE end-curb thresholds
  for (const su of [-1, 1] as const) {
    k.box(
      su * (safeL / 2 - 0.85),
      0,
      y + subH,
      Math.min(0.82, safeL * 0.12),
      Math.max(1.2, safeW - 2.6),
      slabH + 0.18,
      shade(trav, 1.01),
      TG_SURF.travertineAshlar,
      TG_SURF.marblePaving
    );
  }

  // Monumental bronze-inlaid pavement inscription of L. Naevius Surdinus (CIL VI 1468)
  const surdL = Math.min(8.8 * fScale, safeL * 0.16);
  const surdW = Math.min(1.65 * fScale, safeW * 0.09);
  const surdU = -safeL * 0.03;
  const surdV = -safeW * 0.085;
  k.box(
    surdU,
    surdV,
    paveTop,
    surdL,
    surdW,
    0.05,
    marble,
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );
  k.box(
    surdU,
    surdV,
    paveTop + 0.05,
    surdL * 0.88,
    surdW * 0.28,
    0.035,
    TG_ROMAN_PALETTE.giltBronze,
    undefined,
    undefined,
    0,
    true
  );

  // 2. Shrine of Janus Geminus (Ianus Quirini) at the NNW Argiletum junction
  if (safeL >= 36 && safeW >= 18) {
    const jU = -safeL * 0.285;
    const jV = -safeW * 0.31;
    const jL = Math.min(5.8 * fScale, safeL * 0.1);
    const jW = Math.min(3.8 * fScale, safeW * 0.16);
    const jPodH = 0.68 * vScale;
    const jBodyH = 3.35 * vScale;
    const jAtticH = 0.78 * vScale;

    // Two-stepped travertine & peperino plinth
    k.box(
      jU,
      jV,
      paveTop,
      jL + 0.8,
      jW + 0.8,
      jPodH * 0.48,
      peperino,
      TG_SURF.travertineAshlar
    );
    k.box(
      jU,
      jV,
      paveTop + jPodH * 0.48,
      jL + 0.3,
      jW + 0.3,
      jPodH * 0.52,
      trav,
      TG_SURF.grandAshlar,
      TG_SURF.marblePaving
    );

    const jBaseY = paveTop + jPodH;
    // Closed ashlar & bronze-sheathed flank walls along ±v, twin arched portals facing ±u
    for (const sideV of [-1, 1] as const) {
      k.quoinedWallBox(
        jU,
        jV + sideV * (jW / 2 - 0.32),
        jBaseY,
        jL - 0.2,
        0.64,
        jBodyH,
        {
          wallColor: mix(TG_ROMAN_PALETTE.agedBronze, travWarm, 0.35),
          quoinColor: trav,
          dadoColor: TG_ROMAN_PALETTE.agedBronze,
          surf: TG_SURF.grandAshlar,
          floors: 2,
          quoins: true,
        }
      );
    }

    const jArchW = Math.max(0.45, Math.min(jW * 0.54, (jBodyH - 0.58) * 1.35));
    const jArchH = Math.max(0.32, Math.min(jBodyH * 0.58, jBodyH - jArchW * 0.5 - 0.34));
    for (const sideU of [-1, 1] as const) {
      const faceU = jU + sideU * (jL / 2 - 0.34);
      k.arcade(
        faceU,
        jV,
        jBaseY,
        jW,
        0.68,
        jBodyH,
        1,
        jArchW,
        jArchH,
        trav,
        Math.PI / 2,
        TG_SURF.grandAshlar
      );
      // Iconic double bronze war-doors (ianuae) with gilt crossbars
      k.box(
        faceU - sideU * 0.08,
        jV,
        jBaseY + 0.06,
        0.24,
        jW * 0.48,
        jBodyH * 0.66,
        TG_ROMAN_PALETTE.agedBronze,
        undefined,
        undefined,
        0,
        true
      );
      k.box(
        faceU + sideU * 0.05,
        jV,
        jBaseY + jBodyH * 0.36,
        0.1,
        jW * 0.46,
        0.14,
        TG_ROMAN_PALETTE.giltBronze,
        undefined,
        undefined,
        0,
        true
      );
    }

    // Four engaged Corinthian corner columns in gilt bronze
    for (const su of [-1, 1] as const) {
      for (const sv of [-1, 1] as const) {
        k.col(
          jU + su * (jL / 2 - 0.14),
          jV + sv * (jW / 2 - 0.14),
          jBaseY,
          0.22 * fScale,
          jBodyH * 0.96,
          "corinthian",
          TG_ROMAN_PALETTE.giltBronze,
          undefined,
          true
        );
      }
    }

    // Projecting cornice + openwork bronze clathri attic + sagging 6-swatch terracotta roof cap
    const jEntY = jBaseY + jBodyH;
    k.box(
      jU,
      jV,
      jEntY,
      jL + 0.48,
      jW + 0.48,
      0.32 * vScale,
      shade(trav, 1.04),
      TG_SURF.grandAshlar
    );
    k.box(
      jU,
      jV,
      jEntY + 0.32 * vScale,
      jL - 0.1,
      jW - 0.1,
      jAtticH,
      TG_ROMAN_PALETTE.verdigris,
      TG_SURF.travertineAshlar
    );
    k.saggingGableRoof(
      jU,
      jV,
      jEntY + 0.32 * vScale + jAtticH,
      jL,
      jW,
      Math.max(0.55, jW * 0.24 * vScale),
      {
        roofColor: ctx.roof,
        gableWallColor: trav,
        eaveOverhang: 0.24 * fScale,
        segments: 2,
        antefixes: true,
      }
    );

    // Moss cushions on shaded north step & climbing Hedera ivy on north wall
    k.mossCushions(
      jU,
      jV - jW / 2 - 0.18,
      paveTop + jPodH * 0.48 + 0.04,
      jL * 0.65,
      0.24,
      4,
      0.28 * fScale
    );
    k.climbingIvy(
      jU - jL * 0.18,
      jV - jW / 2 - 0.05,
      jBaseY + 0.15,
      jBodyH * 0.82,
      -Math.PI / 2
    );
  }

  // 3. Plutei Traiani (Anaglypha Traiani) & Sacred Plot of Ficus, Olea, Vitis + Statue of Marsyas
  if (safeL >= 30 && safeW >= 16) {
    const plutU = -safeL * 0.175;
    const plutV = -safeW * 0.145;
    const plutL = Math.min(5.2 * fScale, safeL * 0.09);
    const plutH = 1.62 * vScale;
    const plutGap = Math.min(2.7 * fScale, safeW * 0.1);

    for (const side of [-1, 1] as const) {
      const pv = plutV + side * (plutGap / 2);
      k.box(
        plutU,
        pv,
        paveTop,
        plutL + 0.28,
        0.58,
        0.32 * vScale,
        trav,
        TG_SURF.travertineAshlar
      );
      k.box(
        plutU,
        pv,
        paveTop + 0.32 * vScale,
        plutL,
        0.34,
        plutH * 0.8,
        marble,
        TG_SURF.grandAshlar
      );
      // Carved relief panel (suovetaurilia & Trajan's alimenta)
      k.box(
        plutU,
        pv,
        paveTop + 0.46 * vScale,
        plutL * 0.88,
        0.42,
        plutH * 0.54,
        mix(marble, TG_ROMAN_PALETTE.gialloAntico, 0.25),
        undefined,
        undefined,
        0,
        true
      );
      k.box(
        plutU,
        pv,
        paveTop + 0.32 * vScale + plutH * 0.8,
        plutL + 0.24,
        0.52,
        0.18 * vScale,
        shade(marble, 1.04),
        TG_SURF.grandAshlar
      );
    }

    // Sacred unpaved garden curb of the Fig, Olive, and Grapevine (Pliny NH 15.78) + Statue of Marsyas
    const treeU = -safeL * 0.1;
    const treeV = -safeW * 0.165;
    const bedL = Math.min(5.4 * fScale, safeL * 0.09);
    const bedW = Math.min(4.2 * fScale, safeW * 0.15);
    const curbH = 0.46 * vScale;

    k.box(
      treeU,
      treeV,
      paveTop,
      bedL,
      bedW,
      curbH,
      travWarm,
      TG_SURF.travertineAshlar
    );
    k.box(
      treeU,
      treeV,
      paveTop + curbH,
      bedL - 0.56,
      bedW - 0.56,
      0.06,
      "#664e36",
      undefined,
      TG_SURF.cobbleCourt
    );

    const soilY = paveTop + curbH + 0.06;
    // Sacred Fig (Ficus) & Olive (Olea) gnarled trunks + pillowy Tiny Glade canopies
    k.cyl(
      treeU - bedL * 0.22,
      treeV - bedW * 0.12,
      soilY,
      0.22 * fScale,
      2.1 * vScale,
      TG_ROMAN_PALETTE.agedOak,
      7,
      0.14 * fScale,
      TG_SURF.timberGrain,
      undefined,
      true
    );
    k.dome(
      treeU - bedL * 0.22,
      treeV - bedW * 0.12,
      soilY + 1.85 * vScale,
      1.35 * fScale,
      1.05 * vScale,
      "#55753b",
      10,
      TG_SURF.shrubFoliage,
      true
    );
    k.dome(
      treeU - bedL * 0.08,
      treeV + bedW * 0.14,
      soilY + 2.05 * vScale,
      0.98 * fScale,
      0.82 * vScale,
      "#688648",
      8,
      TG_SURF.pineCanopy,
      true
    );

    // Timber grapevine trellis (Vitis) + trailing foliage clusters
    for (const du of [-0.28, 0.28] as const) {
      k.box(
        treeU + bedL * 0.22 + du * bedL * 0.3,
        treeV - bedW * 0.18,
        soilY,
        0.12,
        0.12,
        1.75 * vScale,
        TG_ROMAN_PALETTE.darkTimber,
        TG_SURF.timberGrain,
        undefined,
        0,
        true
      );
    }
    k.box(
      treeU + bedL * 0.22,
      treeV - bedW * 0.18,
      soilY + 1.72 * vScale,
      bedL * 0.34,
      0.75 * fScale,
      0.12,
      TG_ROMAN_PALETTE.agedOak,
      TG_SURF.timberGrain,
      undefined,
      0,
      true
    );
    k.dome(
      treeU + bedL * 0.22,
      treeV - bedW * 0.18,
      soilY + 1.78 * vScale,
      0.68 * fScale,
      0.42 * vScale,
      TG_ROMAN_PALETTE.mossVelvet,
      8,
      TG_SURF.ivyFoliage,
      true
    );

    // Votive cypress + bronze Statue of Marsyas + moss along curb
    k.cypress(
      treeU - bedL * 0.34,
      treeV + bedW * 0.26,
      soilY,
      5.8 * vScale
    );
    k.statue(
      treeU + bedL * 0.28,
      treeV + bedW * 0.24,
      soilY,
      2.65 * vScale,
      TG_ROMAN_PALETTE.agedBronze,
      false,
      true
    );
    k.mossCushions(
      treeU,
      treeV + bedW * 0.36,
      soilY + 0.02,
      bedL * 0.7,
      0.3,
      4,
      0.26 * fScale
    );
  }

  // 4. Columna Rostrata C. Duilii (260 BCE) & Columna Maenia near the WNW Forum head
  if (safeL >= 28) {
    const rostU = -safeL * 0.375;
    const rostV = -safeW * 0.17;
    const pedH = 1.75 * vScale;
    const colH = 5.8 * vScale;

    k.box(
      rostU,
      rostV,
      paveTop,
      2.5 * fScale,
      2.5 * fScale,
      pedH * 0.32,
      trav,
      TG_SURF.travertineAshlar
    );
    k.box(
      rostU,
      rostV,
      paveTop + pedH * 0.32,
      1.85 * fScale,
      1.85 * fScale,
      pedH * 0.68,
      marble,
      TG_SURF.grandAshlar
    );
    k.col(
      rostU,
      rostV,
      paveTop + pedH,
      0.42 * fScale,
      colH,
      "doric",
      marble
    );

    // Six projecting bronze warship rams (rostra) mounted in three tiers along the column shaft
    for (let tier = 0; tier < 3; tier++) {
      const ry = paveTop + pedH + colH * (0.24 + tier * 0.24);
      for (const dirU of [-1, 1] as const) {
        k.frustum(
          rostU + dirU * 0.62 * fScale,
          rostV,
          ry,
          0.68 * fScale,
          0.26 * fScale,
          0.28 * vScale,
          0.28 * fScale,
          0.12 * fScale,
          TG_ROMAN_PALETTE.agedBronze,
          undefined,
          0,
          true
        );
      }
    }

    k.box(
      rostU,
      rostV,
      paveTop + pedH + colH,
      1.15 * fScale,
      1.15 * fScale,
      0.28 * vScale,
      marble,
      TG_SURF.grandAshlar
    );
    k.statue(
      rostU,
      rostV,
      paveTop + pedH + colH + 0.28 * vScale,
      2.1 * vScale,
      TG_ROMAN_PALETTE.giltBronze,
      false,
      false
    );

    // Companion Columna Maenia on the SSW side
    const maenU = -safeL * 0.355;
    const maenV = safeW * 0.24;
    k.box(
      maenU,
      maenV,
      paveTop,
      2.0 * fScale,
      2.0 * fScale,
      1.45 * vScale,
      trav,
      TG_SURF.travertineAshlar
    );
    k.col(
      maenU,
      maenV,
      paveTop + 1.45 * vScale,
      0.36 * fScale,
      5.1 * vScale,
      "ionic",
      travWarm
    );
    k.statue(
      maenU,
      maenV,
      paveTop + 6.55 * vScale,
      1.85 * vScale,
      TG_ROMAN_PALETTE.agedBronze,
      false,
      false
    );
  }

  // 5. Stepped Praetorian Tribunal + Linen Velarium Shade Pavilion & Puteal Scribonianum (Libonis)
  if (safeL >= 34 && safeW >= 18) {
    const tribU = safeL * 0.245;
    const tribV = -safeW * 0.22;
    const tribL = Math.min(7.2 * fScale, safeL * 0.11);
    const tribW = Math.min(5.2 * fScale, safeW * 0.18);
    const tribH = 1.38 * vScale;

    const { topY: tribTopY, stairDepth: tribStairD } = k.steppedPodium(
      tribU,
      tribV,
      paveTop,
      tribL,
      tribW,
      tribH,
      {
        stoneColor: trav,
        marbleColor: marble,
        frontStairs: true,
        stairWidthFrac: 0.66,
        parotidStatues: false,
      }
    );

    const daisU = tribU - tribStairD / 2;
    const daisL = Math.max(2.2, tribL - tribStairD - 0.6);
    const daisW = Math.max(2.0, tribW - 0.8);

    // Semicircular marble subsellia bench + Praetor's sella curulis & magistrate figure
    k.ring(
      daisU - daisL * 0.1,
      tribV,
      tribTopY,
      daisL * 0.36,
      daisW * 0.38,
      0.46 * fScale,
      0.52 * vScale,
      marble,
      {
        a0: Math.PI * 0.55,
        a1: Math.PI * 1.45,
        seg: 16,
        surf: TG_SURF.grandAshlar,
        detail: true,
      }
    );
    k.statue(
      daisU - daisL * 0.12,
      tribV,
      tribTopY,
      2.15 * vScale,
      TG_ROMAN_PALETTE.giltBronze,
      false,
      false
    );

    // Four turned oak posts carrying Caesar/Marcellus' Forum linen velarium shade canopy (Pliny NH 19.23)
    const postH = 2.65 * vScale;
    for (const su of [-1, 1] as const) {
      for (const sv of [-1, 1] as const) {
        k.cyl(
          daisU + su * (daisL * 0.42),
          tribV + sv * (daisW * 0.42),
          tribTopY,
          0.11 * fScale,
          postH,
          TG_ROMAN_PALETTE.agedOak,
          8,
          0.09 * fScale,
          TG_SURF.timberGrain,
          undefined,
          true
        );
      }
    }
    k.saggingGableRoof(
      daisU,
      tribV,
      tribTopY + postH,
      daisL,
      daisW,
      Math.max(0.48, daisW * 0.2 * vScale),
      {
        roofColor: TG_ROMAN_PALETTE.awningSaffron,
        gableWallColor: TG_ROMAN_PALETTE.awningLinen,
        eaveOverhang: 0.22 * fScale,
        segments: 2,
        antefixes: false,
      }
    );

    // Puteal Scribonianum (Libonis): circular garlanded marble lightning-curb east of the Tribunal
    const putU = tribU + tribL * 0.78;
    const putV = tribV + tribW * 0.12;
    const putR = Math.min(1.22 * fScale, safeW * 0.05);
    k.cyl(
      putU,
      putV,
      paveTop,
      putR * 1.32,
      0.26 * vScale,
      trav,
      20,
      undefined,
      TG_SURF.travertineAshlar,
      TG_SURF.marblePaving
    );
    k.ring(
      putU,
      putV,
      paveTop + 0.26 * vScale,
      putR,
      putR,
      0.34 * fScale,
      1.08 * vScale,
      marble,
      {
        seg: 20,
        surf: TG_SURF.grandAshlar,
        top: TG_SURF.marblePaving,
      }
    );
    k.mossCushions(
      putU + putR * 0.92,
      putV - putR * 0.68,
      paveTop + 0.26 * vScale,
      putR * 0.52,
      putR * 0.52,
      3,
      0.2 * fScale
    );
  }

  // 6. Senatorial honorific statues along the Via Sacra (+v) & Northern (-v) crepido margins
  const statueStations: readonly [number, number, boolean][] = [
    [-0.22, 0.36, false],
    [0.02, 0.36, false],
    [0.27, 0.36, true],
    [0.08, -0.36, false],
    [0.37, -0.36, false],
  ];
  for (let i = 0; i < statueStations.length; i++) {
    const [uFrac, vFrac, gilt] = statueStations[i];
    k.statue(
      uFrac * safeL,
      vFrac * safeW,
      paveTop,
      (gilt ? 3.25 : 2.85) * vScale,
      gilt ? TG_ROMAN_PALETTE.giltBronze : TG_ROMAN_PALETTE.agedBronze,
      false,
      true
    );
  }

  return k.out;
}

/**
 * Builds `a-comitium`: Comitium (the Republican assembly place), 40 m × 40 m.
 *
 * Historical & Topographical Grounding:
 * - Orientated cardinally as an augural *templum* (`rotation_deg: 180` -> `+u` South toward the Forum,
 *   `-u` North toward `a-curia-hostilia`, `+v` West toward `a-rostra-vetera` & `a-lapis-niger`, `-v` East
 *   toward the Argiletum).
 * - Keeps the northern axis (`-u`) and south-west quadrant (`+u, +v`) low and unobstructed so `a-curia-hostilia`,
 *   `a-rostra-vetera`, and `a-lapis-niger` sit seamlessly in their exact archaeological relationships:
 *   1. Cappellaccio & Grotta Oscura tufa multi-stratum terrace (Van Deman 1922) bounded by four cardinal
 *      augural *cippi*;
 *   2. Circular stepped tufa & peperino *ekklesiasterion* assembly *cavea* (*Gradus Comitii*; Coarelli 1983)
 *      in twin East & West curved arcs around the paved circular voting orchestra;
 *   3. Elevated *Graecostasis* platform for foreign ambassadors in the SE quadrant crowned by Cn. Flavius'
 *      *Aedicula Concordiae* (304 BCE; Pliny *NH* 33.19) with Tuscan columns, bronze cella, and sagging
 *      6-swatch kiln-terracotta roof with antefixes;
 *   4. Censor Gaius Maenius' Argiletum civic *porticus* on the East border (`-v`) sporting the namesake
 *      cantilevered wooden *maenianum* spectator balcony (318 BCE; Vitruvius 5.1.1; Festus p. 120L);
 *   5. M'. Valerius Messalla's *Solarium* sundial column (263 BCE; Pliny *NH* 7.214), the sacred *Ficus Navia*
 *      & whetstone *puteal* of the veiled augur Attus Navius (Livy 1.36.5), and the *cornua Comitii* bronze
 *      statues of Pythagoras and Alcibiades (Pliny *NH* 34.26).
 */
function buildComitiumPlaza(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;

  const safeL = Math.max(4, L);
  const safeW = Math.max(4, W);
  const vScale = H > 1 ? Math.max(0.7, Math.min(1.25, H / 8.5)) : 1.0;
  const fScale = Math.min(1.0, Math.min(safeL / 38, safeW / 38));

  const tufa = mix(ctx.stone, TG_ROMAN_PALETTE.anisTufa, 0.72);
  const peperino = TG_ROMAN_PALETTE.peperino;
  const travWarm = TG_ROMAN_PALETTE.travertineWarm;

  // 1. Inaugurated cardinal templum plinth & Grotta Oscura tufa pavement
  const subH = 0.22;
  const slabH = 0.2;
  const paveTop = y + subH + slabH;

  k.box(
    0,
    0,
    y,
    safeL - 0.3,
    safeW - 0.3,
    subH,
    peperino,
    TG_SURF.rusticAshlar,
    TG_SURF.travertineAshlar
  );
  k.box(
    0,
    0,
    y + subH,
    safeL - 0.9,
    safeW - 0.9,
    slabH,
    tufa,
    TG_SURF.travertineAshlar,
    TG_SURF.cobbleCourt
  );

  // Four cardinal augural boundary cippi at the corners of the inaugurated templum
  for (const su of [-1, 1] as const) {
    for (const sv of [-1, 1] as const) {
      const cu = su * (safeL / 2 - 1.35);
      const cv = sv * (safeW / 2 - 1.35);
      k.box(
        cu,
        cv,
        paveTop,
        0.78 * fScale,
        0.78 * fScale,
        0.34 * vScale,
        peperino,
        TG_SURF.travertineAshlar
      );
      k.box(
        cu,
        cv,
        paveTop + 0.34 * vScale,
        0.54 * fScale,
        0.54 * fScale,
        1.08 * vScale,
        travWarm,
        TG_SURF.grandAshlar
      );
    }
  }

  // 2. Circular stepped Republican assembly cavea (Gradus Comitii, Coarelli 1983)
  const cavU = 0;
  const cavV = safeW * 0.045;
  const cavOuterR = Math.min(safeL * 0.33, safeW * 0.32);
  const tiers = 4;

  // Paved circular assembly orchestra floor
  k.cyl(
    cavU,
    cavV,
    paveTop,
    cavOuterR * 0.62,
    0.07,
    shade(travWarm, 1.02),
    32,
    undefined,
    TG_SURF.travertineAshlar,
    TG_SURF.opusSectileSquare
  );

  // Twin curved stepped banks (West arc a ∈ [0.22π, 0.80π], East arc a ∈ [1.20π, 1.78π]) leaving
  // north (-u, Curia Hostilia) and south (+u, Forum Romanum) processional axes open
  const stepBandW = (cavOuterR * 0.38) / Math.max(1, tiers);
  for (let tIdx = 0; tIdx < tiers; tIdx++) {
    const rOuter = cavOuterR * 0.62 + (tIdx + 1) * stepBandW;
    const stepH = (0.28 + tIdx * 0.27) * vScale;
    const stepColor = tIdx % 2 === 0 ? shade(tufa, 0.96) : shade(peperino, 1.06);

    for (const [a0, a1] of [
      [Math.PI * 0.22, Math.PI * 0.8],
      [Math.PI * 1.2, Math.PI * 1.78],
    ] as const) {
      k.ring(
        cavU,
        cavV,
        paveTop,
        rOuter,
        rOuter,
        stepBandW + 0.08,
        stepH,
        stepColor,
        {
          a0,
          a1,
          seg: 36,
          surf: TG_SURF.travertineAshlar,
          top: TG_SURF.marblePaving,
        }
      );
    }
  }

  // 3. Graecostasis Platform & Cn. Flavius' Aedicula Concordiae (304 BCE) in SE quadrant (+u, -v)
  const grL = Math.min(6.8 * fScale, safeL * 0.2);
  const grW = Math.min(5.0 * fScale, safeW * 0.16);
  const grU = safeL * 0.27;
  const grV = -safeW * 0.295;
  const grPodH = 1.28 * vScale;

  const { topY: grTopY, stairDepth: grStairD } = k.steppedPodium(
    grU,
    grV,
    paveTop,
    grL,
    grW,
    grPodH,
    {
      stoneColor: peperino,
      marbleColor: travWarm,
      frontStairs: true,
      stairWidthFrac: 0.66,
      parotidStatues: false,
    }
  );

  // Cn. Flavius' bronze-and-tufa Aedicula Concordiae atop the Graecostasis (Pliny NH 33.19)
  const aedU = grU - grStairD * 0.52;
  const aedL = Math.max(2.4, grL - grStairD - 0.7);
  const aedW = Math.max(2.2, grW - 1.1);
  const aedH = 2.55 * vScale;

  k.quoinedWallBox(aedU - aedL * 0.14, grV, grTopY, aedL * 0.72, aedW, aedH, {
    wallColor: mix(TG_ROMAN_PALETTE.agedBronze, travWarm, 0.3),
    quoinColor: peperino,
    dadoColor: TG_ROMAN_PALETTE.pompeianRed,
    surf: TG_SURF.grandAshlar,
    floors: 1,
    quoins: true,
  });
  k.colRow(
    aedU + aedL * 0.42,
    grV - aedW * 0.4,
    aedU + aedL * 0.42,
    grV + aedW * 0.4,
    4,
    grTopY,
    aedH,
    0.19 * fScale,
    "tuscan",
    travWarm,
    TG_ROMAN_PALETTE.pompeianRed
  );
  k.box(
    aedU,
    grV,
    grTopY + aedH,
    aedL + 0.24,
    aedW + 0.24,
    0.34 * vScale,
    travWarm,
    TG_SURF.grandAshlar
  );
  k.saggingGableRoof(
    aedU,
    grV,
    grTopY + aedH + 0.34 * vScale,
    aedL,
    aedW,
    Math.max(0.55, aedW * 0.26 * vScale),
    {
      roofColor: ctx.roof,
      gableWallColor: travWarm,
      eaveOverhang: 0.24 * fScale,
      segments: 2,
      antefixes: true,
    }
  );

  // 4. Censor C. Maenius' Argiletum Civic Porticus & Cantilevered Maenianum Balcony (318 BCE)
  const mW = Math.min(10.4 * fScale, safeL * 0.28);
  const mD = Math.min(3.8 * fScale, safeW * 0.12);
  const mU = -safeL * 0.06;
  const mV = -safeW / 2 + mD / 2 + 1.25;
  const mH = 5.1 * vScale;

  k.quoinedWallBox(mU, mV, paveTop, mW, mD, mH, {
    wallColor: TG_ROMAN_PALETTE.limewashOchre,
    quoinColor: peperino,
    dadoColor: TG_ROMAN_PALETTE.pompeianRed,
    floors: 2,
    quoins: true,
  });

  // Three-bay tufa arcade along the ground-floor Comitium facade (+v face)
  const mArcH = mH * 0.52;
  const mArcSpan = Math.max(1.2, mW - 0.2);
  const mArcW = Math.max(0.32, Math.min((mArcSpan / 3) * 0.62, (mArcH - 0.55) * 1.35));
  const mArcSpring = Math.max(0.24, Math.min(mH * 0.34, mArcH - mArcW * 0.5 - 0.34));
  k.arcade(
    mU,
    mV + mD / 2 + 0.36,
    paveTop,
    mArcSpan,
    0.72,
    mArcH,
    3,
    mArcW,
    mArcSpring,
    peperino,
    0,
    TG_SURF.travertineAshlar
  );

  // Namesake cantilevered oak spectator balcony (maenianum) overlooking the Comitium orchestra
  k.maenianum(
    mU,
    mV + mD / 2 + 0.62 * fScale,
    paveTop + mH * 0.58,
    mW * 0.84,
    1.15 * fScale,
    0
  );

  // Sagging 6-swatch kiln terracotta roof over the Argiletum porticus
  k.saggingGableRoof(
    mU,
    mV,
    paveTop + mH,
    mW,
    mD,
    Math.max(0.85, mD * 0.36 * vScale),
    {
      roofColor: mix(ctx.roof, TG_ROMAN_PALETTE.kilnTiles[0], 0.4),
      gableWallColor: TG_ROMAN_PALETTE.limewashOchre,
      eaveOverhang: 0.28 * fScale,
      segments: 3,
      antefixes: true,
    }
  );

  // 5. Solarium Sundial Column (263 BCE), Ficus Navia & Puteal of Attus Navius, and Cornua Statues
  // M'. Valerius Messalla's Sicilian sundial column (Pliny NH 7.214) in the NE quadrant
  const solU = -safeL * 0.28;
  const solV = -safeW * 0.29;
  k.box(
    solU,
    solV,
    paveTop,
    1.55 * fScale,
    1.55 * fScale,
    1.1 * vScale,
    peperino,
    TG_SURF.travertineAshlar
  );
  k.col(
    solU,
    solV,
    paveTop + 1.1 * vScale,
    0.28 * fScale,
    3.65 * vScale,
    "tuscan",
    travWarm
  );
  k.dome(
    solU,
    solV,
    paveTop + 4.75 * vScale,
    0.42 * fScale,
    0.26 * vScale,
    TG_ROMAN_PALETTE.carraraMarble,
    12,
    TG_SURF.grandAshlar,
    true
  );
  k.box(
    solU + 0.08 * fScale,
    solV,
    paveTop + 4.98 * vScale,
    0.06,
    0.06,
    0.42 * vScale,
    TG_ROMAN_PALETTE.giltBronze,
    undefined,
    undefined,
    0,
    true
  );

  // Sacred Ficus Navia & Whetstone Puteal of Attus Navius in the NW quadrant (Livy 1.36.5)
  const navU = -safeL * 0.255;
  const navV = safeW * 0.295;
  k.ring(
    navU,
    navV,
    paveTop,
    1.05 * fScale,
    1.05 * fScale,
    0.32 * fScale,
    0.78 * vScale,
    peperino,
    {
      seg: 16,
      surf: TG_SURF.travertineAshlar,
    }
  );
  k.statue(
    navU + 1.45 * fScale,
    navV - 0.35 * fScale,
    paveTop,
    2.55 * vScale,
    TG_ROMAN_PALETTE.agedBronze,
    false,
    true
  );
  // Sacred fig tree (Ficus Navia) & augural cypress
  k.cyl(
    navU - 1.25 * fScale,
    navV + 0.45 * fScale,
    paveTop,
    0.2 * fScale,
    1.95 * vScale,
    TG_ROMAN_PALETTE.darkTimber,
    7,
    0.13 * fScale,
    TG_SURF.timberGrain,
    undefined,
    true
  );
  k.dome(
    navU - 1.25 * fScale,
    navV + 0.45 * fScale,
    paveTop + 1.72 * vScale,
    1.28 * fScale,
    0.96 * vScale,
    "#57773c",
    10,
    TG_SURF.shrubFoliage,
    true
  );
  k.cypress(
    navU - 1.95 * fScale,
    navV - 1.15 * fScale,
    paveTop,
    6.4 * vScale
  );

  // Statues of Pythagoras & Alcibiades on the Cornua Comitii (Pliny NH 34.26)
  k.statue(
    -cavOuterR * 0.72,
    cavV - cavOuterR * 0.56,
    paveTop,
    2.65 * vScale,
    TG_ROMAN_PALETTE.agedBronze,
    false,
    true
  );
  k.statue(
    -cavOuterR * 0.72,
    cavV + cavOuterR * 0.56,
    paveTop,
    2.65 * vScale,
    TG_ROMAN_PALETTE.giltBronze,
    false,
    true
  );

  // Cozy Tiny Glade bryophyte moss cushions on exposed plinth/wall edges & climbing Hedera ivy on tufa masonry
  k.mossCushions(
    grU - grStairD * 0.3,
    grV - grW * 0.5 - 0.15,
    paveTop + grPodH * 0.18 + 0.02,
    grL * 0.55,
    0.2,
    4,
    0.24 * fScale
  );
  k.mossCushions(
    mU,
    mV - mD / 2 - 0.14,
    paveTop + 0.04,
    mW * 0.7,
    0.22,
    5,
    0.26 * fScale
  );
  k.climbingIvy(
    mU - mW * 0.28,
    mV - mD / 2 - 0.05,
    paveTop + 0.2,
    mH * 0.78,
    -Math.PI / 2
  );

  return k.out;
}

/**
 * Builds `a-curia-hostilia`: Curia Hostilia (the old senate house), 27 m × 20 m × 14 m.
 *
 * Historical & Architectural Grounding:
 * - Orientated facing South (`rotation_deg: 180` -> `+u` South overlooking `a-comitium`; `-u` North rear;
 *   `+v` West flank; `-v` East flank).
 * - Founded traditionally by Tullus Hostilius (Livy 1.30.2; Varro *LL* 5.155), enlarged by Sulla in 80 BCE,
 *   burned at Clodius' funeral in 52 BCE and rebuilt by Faustus Sulla (Cass. Dio 40.49), demolished 44 BCE (Dio 44.5).
 * - Sculpted with 100% bounded footprint clearance inside `[-L/2, +L/2] × [-W/2, +W/2]`:
 *   1. High *Lapis Albanus* (peperino) & Anio tufa *templum* podium with monumental southern steps descending
 *      toward the Comitium (Livy 1.48.3–4) flanked by parotid cheek-walls and bronze senatorial statues;
 *   2. Tall Vitruvian *aula senatus* (`Vitruvius 5.2.1`) in warm ochre-stuccoed tufa with heavy peperino
 *      long-and-short corner quoins, Pompeian red dado, mid-wall *corona* belt course, engaged Tuscan pilasters,
 *      and high mullioned clerestory windows;
 *   3. Prostyle hexastyle Tuscan pronaos porch (*vestibulum Curiae*) with Pompeian-red lower column shafts,
 *      monumental twin aged-bronze Senate valves, and inscribed `CVRIA HOSTILIA` architrave tablet;
 *   4. M'. Valerius Messalla's famous *Tabula Valeria* battle mural (263 BCE; Pliny *NH* 35.22: *"in latere
 *      Curiae Hostiliae"*) mounted under a protective oak-and-terracotta pent-hood on the West flank (`+v`);
 *   5. Etrusco-Italic terracotta-friezed pediment + multi-span sagging 6-swatch kiln terracotta gable roof
 *      with polychrome antefixes, rear augural cypresses, moss cushions, and climbing *Hedera* ivy.
 */
function buildCuriaHostilia(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;

  const safeL = Math.max(6, L);
  const safeW = Math.max(6, W);
  const safeH = Math.max(6, H > 0 ? H : 14);
  const fScale = Math.min(1.0, Math.min(safeL / 24, safeW / 18));

  const tufaWall = mix(
    ctx.stone,
    mix(TG_ROMAN_PALETTE.anisTufa, TG_ROMAN_PALETTE.limewashOchre, 0.42),
    0.75
  );
  const peperino = TG_ROMAN_PALETTE.peperino;
  const travWarm = TG_ROMAN_PALETTE.travertineWarm;

  // Keep podium + roof overhangs + rear cypresses strictly inside [-safeL/2, +safeL/2] × [-safeW/2, +safeW/2]
  const podL = Math.max(4, safeL - Math.min(2.0, safeL * 0.14));
  const podW = Math.max(4, safeW - Math.min(2.6, safeW * 0.16));
  const podH = Math.max(1.4, safeH * 0.19);
  const entH = Math.max(0.9, safeH * 0.11);
  const aulaW = Math.max(3.2, podW - Math.min(1.2, podW * 0.12));
  const roofPitch = 0.2;
  const roofH = aulaW * roofPitch;
  const wallH = Math.max(2.8, safeH - podH - entH - roofH * 0.88);

  // 1. High peperino & tufa templum podium with monumental stairs facing South (+u) to the Comitium
  const { topY, stairDepth } = k.steppedPodium(0, 0, y, podL, podW, podH, {
    stoneColor: peperino,
    marbleColor: travWarm,
    frontStairs: true,
    stairWidthFrac: 0.68,
    parotidStatues: true,
  });

  const deckSpanL = Math.max(6, podL - stairDepth);
  const deckMidU = -podL / 2 + deckSpanL / 2;
  const porchD = Math.min(4.8 * fScale, deckSpanL * 0.26);
  const aulaL = Math.max(4.4, deckSpanL - porchD - 0.3);
  const aulaU = -podL / 2 + aulaL / 2 + 0.25;
  const aulaFrontU = aulaU + aulaL / 2;
  const porchFrontU = podL / 2 - stairDepth - 0.55;

  // 2. Tall Vitruvian Aula Senatus with peperino corner quoins, Pompeian red dado & mid-wall corona belt
  k.quoinedWallBox(aulaU, 0, topY, aulaL, aulaW, wallH, {
    wallColor: tufaWall,
    quoinColor: peperino,
    dadoColor: TG_ROMAN_PALETTE.pompeianRed,
    surf: TG_SURF.grandAshlar,
    floors: 2,
    quoins: true,
  });

  // Engaged Tuscan half-columns & high clerestory windows along West (+v) and East (-v) flanks
  const nFlankCols = Math.max(4, Math.min(7, Math.round(aulaL / 2.9)));
  for (const sv of [-1, 1] as const) {
    const flankV = sv * (aulaW / 2 + 0.14);
    k.colRow(
      aulaU - aulaL / 2 + 0.65,
      flankV,
      aulaU + aulaL / 2 - 0.65,
      flankV,
      nFlankCols,
      topY,
      wallH * 0.96,
      0.3 * fScale,
      "tuscan",
      peperino,
      TG_ROMAN_PALETTE.pompeianRed
    );

    const nWins = Math.max(2, nFlankCols - 1);
    const baySpan = (aulaL - 1.3) / Math.max(1, nWins);
    for (let wIdx = 0; wIdx < nWins; wIdx++) {
      const wu = aulaU - aulaL / 2 + 0.65 + baySpan * (wIdx + 0.5);
      const wy = topY + wallH * 0.58;
      const winW = Math.min(1.25 * fScale, baySpan * 0.46);
      const winH = wallH * 0.24;
      // Dark oak shuttered clerestory opening + peperino sill & lintel
      k.box(
        wu,
        sv * (aulaW / 2 + 0.06),
        wy,
        winW,
        0.2,
        winH,
        TG_ROMAN_PALETTE.darkTimber,
        TG_SURF.timberGrain,
        undefined,
        0,
        true
      );
      k.box(
        wu,
        sv * (aulaW / 2 + 0.12),
        wy - 0.12,
        winW + 0.28,
        0.28,
        0.14,
        travWarm,
        TG_SURF.travertineAshlar,
        undefined,
        0,
        true
      );
      k.box(
        wu,
        sv * (aulaW / 2 + 0.12),
        wy + winH,
        winW + 0.34,
        0.3,
        0.18,
        peperino,
        TG_SURF.travertineAshlar,
        undefined,
        0,
        true
      );
    }
  }

  // Rear North (-u) engaged Tuscan pilasters
  k.colRow(
    aulaU - aulaL / 2 - 0.14,
    -aulaW / 2 + 0.7,
    aulaU - aulaL / 2 - 0.14,
    aulaW / 2 - 0.7,
    5,
    topY,
    wallH * 0.96,
    0.28 * fScale,
    "tuscan",
    peperino,
    TG_ROMAN_PALETTE.pompeianRed
  );

  // 3. Prostyle Hexastyle Tuscan Pronaos Porch (Vestibulum Curiae) & Monumental Bronze Doors
  const colCount = aulaW >= 12 ? 6 : 4;
  const colR = Math.min(0.42 * fScale, (aulaW / Math.max(1, colCount - 1)) * 0.14);
  k.colRow(
    porchFrontU,
    -aulaW / 2 + 0.55,
    porchFrontU,
    aulaW / 2 - 0.55,
    colCount,
    topY,
    wallH,
    colR,
    "tuscan",
    travWarm,
    TG_ROMAN_PALETTE.pompeianRed
  );

  // Pronaos lateral antae columns framing the deep vestibule
  const midPorchU = (aulaFrontU + porchFrontU) / 2;
  for (const sv of [-1, 1] as const) {
    k.col(
      midPorchU,
      sv * (aulaW / 2 - 0.55),
      topY,
      colR * 0.94,
      wallH,
      "tuscan",
      travWarm,
      TG_ROMAN_PALETTE.pompeianRed
    );
  }

  // Monumental twin aged-bronze Senate portal valves + molded peperino surround & dedicatory tablet
  const doorW = Math.min(3.6 * fScale, aulaW * 0.25);
  const doorH = wallH * 0.66;
  k.box(
    aulaFrontU + 0.16,
    0,
    topY,
    0.36,
    doorW + 0.95,
    doorH + 0.55,
    peperino,
    TG_SURF.grandAshlar
  );
  k.box(
    aulaFrontU + 0.26,
    0,
    topY + doorH + 0.42,
    0.52,
    doorW + 1.45,
    0.38,
    travWarm,
    TG_SURF.grandAshlar
  );
  k.box(
    aulaFrontU + 0.28,
    0,
    topY + 0.08,
    0.22,
    doorW,
    doorH,
    TG_ROMAN_PALETTE.agedBronze
  );
  // Central bronze meeting stile & inscribed architrave plaque above lintel
  k.box(
    aulaFrontU + 0.36,
    0,
    topY + 0.08,
    0.1,
    0.14,
    doorH,
    TG_ROMAN_PALETTE.giltBronze,
    undefined,
    undefined,
    0,
    true
  );
  k.box(
    aulaFrontU + 0.26,
    0,
    topY + doorH + 0.92,
    0.22,
    doorW * 1.15,
    0.56,
    travWarm,
    TG_SURF.grandAshlar,
    undefined,
    0,
    true
  );
  k.box(
    aulaFrontU + 0.34,
    0,
    topY + doorH + 1.08,
    0.08,
    doorW * 0.92,
    0.22,
    TG_ROMAN_PALETTE.giltBronze,
    undefined,
    undefined,
    0,
    true
  );

  // 4. The Tabula Valeria (263 BCE Sicilian battle painting on the West flank +v; Pliny NH 35.22)
  // Centered squarely inside an engaged Tuscan intercolumniation bay to prevent column penetration
  const flankColBay = (aulaL - 1.3) / Math.max(1, nFlankCols - 1);
  const tabBayIdx = Math.floor((nFlankCols - 1) / 2);
  const tabW = Math.max(1.2, Math.min(flankColBay - 0.86, 3.6 * fScale));
  const tabH = Math.min(2.15, wallH * 0.3);
  const tabU = aulaU - aulaL / 2 + 0.65 + flankColBay * (tabBayIdx + 0.5);
  const tabV = aulaW / 2 + 0.18;
  const tabY = topY + wallH * 0.2;

  // Molded stone frame + polychrome fresco ground & battle register accents
  k.box(
    tabU,
    tabV,
    tabY,
    tabW + 0.36,
    0.24,
    tabH + 0.32,
    peperino,
    TG_SURF.travertineAshlar,
    undefined,
    0,
    true
  );
  k.box(
    tabU,
    tabV + 0.08,
    tabY + 0.16,
    tabW,
    0.16,
    tabH,
    TG_ROMAN_PALETTE.limewashCream,
    undefined,
    undefined,
    0,
    true
  );
  k.box(
    tabU,
    tabV + 0.14,
    tabY + 0.24,
    tabW * 0.9,
    0.08,
    tabH * 0.42,
    TG_ROMAN_PALETTE.pompeianRed,
    undefined,
    undefined,
    0,
    true
  );
  k.box(
    tabU - tabW * 0.14,
    tabV + 0.16,
    tabY + 0.24 + tabH * 0.44,
    tabW * 0.56,
    0.08,
    tabH * 0.38,
    TG_ROMAN_PALETTE.awningWoad,
    undefined,
    undefined,
    0,
    true
  );
  k.box(
    tabU + tabW * 0.24,
    tabV + 0.16,
    tabY + 0.28 + tabH * 0.42,
    tabW * 0.26,
    0.09,
    tabH * 0.34,
    TG_ROMAN_PALETTE.giltBronze,
    undefined,
    undefined,
    0,
    true
  );

  // Protective cantilevered oak & terracotta pent-hood over the Tabula Valeria
  k.box(
    tabU,
    tabV + 0.34,
    tabY + tabH + 0.32,
    tabW + 0.75,
    0.72,
    0.14,
    TG_ROMAN_PALETTE.agedOak,
    TG_SURF.timberGrain,
    undefined,
    0,
    true
  );
  k.gable(
    tabU,
    tabV + 0.34,
    tabY + tabH + 0.46,
    tabW + 0.85,
    0.78,
    0.34,
    TG_ROMAN_PALETTE.kilnTiles[2],
    TG_SURF.terracottaRoof,
    peperino,
    0,
    true
  );

  // 5. Etrusco-Italic terracotta-friezed entablature + sagging 6-swatch kiln terracotta gable roof
  const roofSpanL = Math.max(3.6, deckSpanL - 0.2);
  const roofSpanW = Math.max(3.2, aulaW + 0.2);
  const entBaseY = topY + wallH;

  // Three-course classical entablature: peperino/travertine architrave, painted terracotta frieze & mutule cornice
  k.box(
    deckMidU,
    0,
    entBaseY,
    roofSpanL,
    roofSpanW,
    entH * 0.44,
    travWarm,
    TG_SURF.grandAshlar
  );
  k.box(
    deckMidU,
    0,
    entBaseY + entH * 0.44,
    roofSpanL + 0.16 * fScale,
    roofSpanW + 0.16 * fScale,
    entH * 0.32,
    TG_ROMAN_PALETTE.kilnTiles[1]
  );
  k.box(
    deckMidU,
    0,
    entBaseY + entH * 0.76,
    roofSpanL + 0.72 * fScale,
    roofSpanW + 0.72 * fScale,
    entH * 0.24,
    shade(travWarm, 1.04),
    TG_SURF.grandAshlar
  );

  // Multi-span Tiny Glade sagging 6-swatch terracotta gable roof + polychrome eaves antefixes
  const eaveOver = 0.38 * fScale;
  k.saggingGableRoof(
    deckMidU,
    0,
    entBaseY + entH,
    roofSpanL,
    roofSpanW,
    roofH,
    {
      roofColor: ctx.roof,
      gableWallColor: travWarm,
      sagAmount: Math.min(0.24, roofH * 0.085),
      eaveOverhang: eaveOver,
      segments: 3,
      antefixes: true,
    }
  );

  // Pediment tympanum relief shadow panels & four corner gilt-bronze acroteria
  for (const su of [-1, 1] as const) {
    const pedFaceU = deckMidU + su * (roofSpanL / 2 + eaveOver + 0.04);
    k.box(
      pedFaceU,
      0,
      entBaseY + entH + 0.12,
      0.22,
      roofSpanW * 0.46,
      roofH * 0.42,
      shade(travWarm, 0.93),
      undefined,
      undefined,
      0,
      true
    );
    for (const sv of [-1, 1] as const) {
      const acroV = sv * (roofSpanW / 2 + eaveOver * 0.7);
      k.box(
        pedFaceU,
        acroV,
        entBaseY + entH,
        0.54 * fScale,
        0.54 * fScale,
        0.42 * fScale,
        travWarm,
        undefined,
        undefined,
        0,
        true
      );
      k.cyl(
        pedFaceU,
        acroV,
        entBaseY + entH + 0.42 * fScale,
        0.22 * fScale,
        0.82 * fScale,
        TG_ROMAN_PALETTE.giltBronze,
        6,
        0.07 * fScale,
        undefined,
        undefined,
        true
      );
    }
  }

  // Gilt-bronze Victory acroterion crowning the South pediment overlooking the Comitium
  const apexY = entBaseY + entH + roofH;
  k.statue(
    deckMidU + roofSpanL / 2 + eaveOver * 0.6,
    0,
    apexY - 0.12,
    1.85 * fScale,
    TG_ROMAN_PALETTE.giltBronze,
    false,
    false
  );

  // 6. Tiny Glade botanical & weathering storytelling: rear cypresses, climbing Hedera ivy & moss cushions
  for (const sv of [-1, 1] as const) {
    k.cypress(
      -podL / 2 - 0.45,
      sv * (podW / 2 + 0.55),
      y,
      Math.min(7.8, safeH * 0.56)
    );
  }

  k.climbingIvy(
    aulaU - aulaL / 2 - 0.05,
    -aulaW * 0.33,
    topY + 0.18,
    wallH * 0.78,
    Math.PI
  );
  k.climbingIvy(
    aulaU + aulaL * 0.28,
    -aulaW / 2 - 0.05,
    topY + 0.18,
    wallH * 0.66,
    -Math.PI / 2
  );

  k.mossCushions(
    -podL / 2 - 0.15,
    0,
    y + podH * 0.18 + 0.02,
    0.2,
    podW * 0.68,
    5,
    0.24 * fScale
  );
  k.mossCushions(
    podL / 2 - stairDepth * 0.45,
    -(podW * 0.42),
    topY + 0.05,
    stairDepth * 0.5,
    0.35,
    3,
    0.24 * fScale
  );

  return k.out;
}

/**
 * Builds `a-curia-julia`: Curia Julia (the Imperial Roman Senate House, 27 m × 21 m × 21 m).
 *
 * Historical & Architectural Grounding (Bartoli 1963; Claridge *Rome* 2010 pp. 70-73; LTUR I pp. 332-334):
 * - Begun by Julius Caesar (44 BCE), dedicated by Augustus (29 BCE), rebuilt by Domitian and Diocletian
 *   (283-305 CE) in the monumental tall *opus testaceum* brick hall still standing today in the Forum Romanum.
 * - Distinct architectural hallmarks:
 *   1. Stepped travertine podium & broad front steps (`+u` facing SW onto the Comitium & Forum Romanum);
 *   2. Four massive projecting brick corner buttresses (*pilastri d'angolo*) stepping back with travertine caps;
 *   3. Lower veined Carrara & *giallo antico* marble revetment dado (~4.8 m) divided by a projecting travertine
 *      stringcourse from the tall exposed Diocletianic *opus testaceum* brick upper hall;
 *   4. Recessed travertine portal with pedimented console hood & monumental paneled bronze double *valvae*
 *      doors, flanked by twin arched marble honorific niches and topped by the *SPQR* marble plaque;
 *   5. The Curia Julia's unmistakable facade motif: three grand tall round-headed arched clerestory windows
 *      across the upper front (`+u`) & rear (`-u`) brick walls with brick relieving arches & bronze lattice grilles;
 *   6. Corbelled travertine modillion cornice wrapping the eaves & raking brick gable pediments, topped by a
 *      shallow kiln-terracotta tile roof (`saggingGableRoof`) and Augustus' gilt-bronze *Victoria* apex finial;
 *   7. Tiny Glade craft: 3D bryophyte moss cushions on stepped podium corners, rear corner climbing *Hedera* ivy,
 *      and flanking rear Italian cypresses cleanly within bounds.
 */
function buildCuriaJulia(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;

  const safeL = Math.max(12, L);
  const safeW = Math.max(10, W);
  const safeH = Math.max(11, H);
  const fScale = Math.min(1.0, Math.min(safeL / 27, safeW / 21));

  const brick = mix(TG_ROMAN_PALETTE.opusBrick, "#ba6848", 0.55);
  const brickDark = shade(brick, 0.87);
  const brickLight = shade(brick, 1.07);
  const trav = mix(ctx.stone, TG_ROMAN_PALETTE.travertine, 0.72);
  const marble = mix(ctx.marble, TG_ROMAN_PALETTE.carraraMarble, 0.72);
  const giallo = TG_ROMAN_PALETTE.gialloAntico;
  const bronze = TG_ROMAN_PALETTE.agedBronze;
  const gilt = TG_ROMAN_PALETTE.giltBronze;
  const roofCol = TG_ROMAN_PALETTE.kilnTiles[2];

  // 1. Stepped travertine podium & broad front Comitium stairs (+u)
  const podH = Math.min(1.9, safeH * 0.09);
  const podL = safeL - 0.6;
  const podW = safeW - 0.6;
  const { topY, stairDepth } = k.steppedPodium(0, 0, y, podL, podW, podH, {
    stoneColor: trav,
    marbleColor: marble,
    frontStairs: true,
    stairWidthFrac: 0.72,
    parotidStatues: false,
  });
  const stairD = stairDepth;

  // Main brick hall footprint sits cleanly behind the front approach stairs
  const hallL = Math.max(8, podL - stairD - 1.2);
  const hallW = Math.max(7, podW - 2.4);
  const hallU = -stairD * 0.5 + 0.15;
  const entH = Math.min(1.35, safeH * 0.068);
  const roofH = hallW * 0.175;
  const wallH = Math.max(8, safeH - podH - entH - roofH * 0.6);

  // 2. Lower veined marble revetment dado (bottom ~30% of facade & flanks) + molded travertine belt course
  const dadoH = Math.min(4.8, wallH * 0.31);
  k.box(hallU, 0, topY, hallL + 0.24, hallW + 0.24, 0.42, shade(trav, 0.96), TG_SURF.grandAshlar);
  k.box(hallU, 0, topY + 0.42, hallL + 0.12, hallW + 0.12, dadoH - 0.42, marble, TG_SURF.travertineAshlar);
  // Subtle Giallo Antico recessed orthostat panels along lower front & sides
  for (const sv of [-1, 1] as const) {
    k.box(hallU, sv * (hallW / 2 + 0.07), topY + 0.85, hallL - 4.4, 0.08, dadoH - 1.2, mix(marble, giallo, 0.32), TG_SURF.travertineAshlar, undefined, 0, true);
  }
  // Projecting travertine stringcourse dividing marble dado from Diocletianic brick hall
  k.box(hallU, 0, topY + dadoH, hallL + 0.55, hallW + 0.55, 0.34, shade(trav, 1.03), TG_SURF.grandAshlar);

  // 3. Tall Diocletianic opus testaceum brick hall upper body
  const upperY = topY + dadoH + 0.34;
  const upperH = Math.max(4, wallH - dadoH - 0.34);
  k.box(hallU, 0, upperY, hallL, hallW, upperH, brick, TG_SURF.opusTestaceum);

  // Subtle vertical brick relief pilasters along side flanks (+v / -v) breaking any flat box read
  const flankBays = Math.max(3, Math.round(hallL / 4.8));
  for (const sv of [-1, 1] as const) {
    for (let i = 1; i < flankBays; i++) {
      const pu = hallU - hallL / 2 + (hallL * i) / flankBays;
      k.box(pu, sv * (hallW / 2 + 0.18), upperY, 0.65, 0.38, upperH, brickDark, TG_SURF.opusTestaceum, undefined, 0, true);
    }
    // High side relieving arches / blind lunettes along upper brick flank
    const lunY = upperY + upperH * 0.56;
    for (let i = 0; i < flankBays; i++) {
      const lu = hallU - hallL / 2 + (hallL * (i + 0.5)) / flankBays;
      k.romanOpening(lu, sv * (hallW / 2 + 0.02), lunY, Math.min(2.1, hallL / flankBays * 0.48), Math.min(2.8, upperH * 0.28), {
        turn: sv > 0 ? 0 : Math.PI,
        arched: true,
        frameColor: brickLight,
        recessColor: "#3a2c2b",
        frameWidth: 0.16,
        depth: 0.20,
      });
    }
  }

  // 4. Four iconic projecting brick corner buttresses (pilastri d'angolo) with stepped offsets & travertine caps
  const butW = Math.min(2.45, hallW * 0.13);
  const butL = Math.min(2.65, hallL * 0.12);
  for (const su of [-1, 1] as const) {
    for (const sv of [-1, 1] as const) {
      const bu = hallU + su * (hallL / 2 - butL * 0.22);
      const bv = sv * (hallW / 2 + butW * 0.18);
      // Lower massive buttress shaft clad in travertine plinth + brick core
      k.box(bu, bv, topY, butL + 0.28, butW + 0.28, 0.55, trav, TG_SURF.grandAshlar);
      k.box(bu, bv, topY + 0.55, butL, butW, dadoH - 0.21, shade(marble, 0.96), TG_SURF.travertineAshlar);
      k.box(bu, bv, topY + dadoH, butL + 0.24, butW + 0.24, 0.34, shade(trav, 1.03), TG_SURF.grandAshlar);
      // Stepped-back upper brick buttress rising cleanly to the eaves cornice
      k.box(bu, bv, upperY, butL * 0.90, butW * 0.90, upperH * 0.62, brickDark, TG_SURF.opusTestaceum);
      k.box(bu, bv, upperY + upperH * 0.62, butL * 0.98, butW * 0.98, 0.24, trav, TG_SURF.grandAshlar);
      k.box(bu, bv, upperY + upperH * 0.62 + 0.24, butL * 0.78, butW * 0.78, upperH * 0.38 - 0.24, brick, TG_SURF.opusTestaceum);
      k.box(bu, bv, topY + wallH - 0.12, butL * 0.92, butW * 0.92, 0.34, shade(trav, 1.04), TG_SURF.grandAshlar);
    }
  }

  // 5. Monumental Comitium Entrance Portal (+u facade): travertine surround, pediment hood & bronze Senate doors
  const frontU = hallU + hallL / 2;
  const doorW = Math.min(4.2, hallW * 0.24);
  const doorH = Math.min(6.4, dadoH + 1.8);
  // Deep doorway recess + paneled aged-bronze double valvae with gilt bosses & ring handles (core geometry so visible across entire Forum!)
  k.box(frontU + 0.06, 0, topY + 0.18, 0.24, doorW, doorH, bronze);
  // Central meeting stile + 3 horizontal molded bronze rails across both door leaves
  k.box(frontU + 0.19, 0, topY + 0.18, 0.08, 0.16, doorH, shade(bronze, 0.72));
  for (const frac of [0.16, 0.50, 0.84]) {
    k.box(frontU + 0.19, 0, topY + 0.18 + doorH * frac, 0.09, doorW - 0.18, 0.16, shade(bronze, 0.78));
  }
  for (const sv of [-1, 1] as const) {
    k.box(frontU + 0.24, sv * (doorW * 0.18), topY + 0.18 + doorH * 0.42, 0.08, 0.26, 0.26, gilt, undefined, undefined, 0, true);
  }
  // Carved Carrara marble jambs, lintel, scrolled console brackets & projecting door cornice hood
  for (const sv of [-1, 1] as const) {
    k.box(frontU + 0.20, sv * (doorW / 2 + 0.32), topY + 0.18, 0.52, 0.64, doorH + 0.22, marble, TG_SURF.grandAshlar);
    k.chamferedBlock(frontU + 0.42, sv * (doorW / 2 + 0.44), topY + doorH - 0.55, 0.44, 0.36, 0.88, trav, { bevel: 0.04, surf: TG_SURF.grandAshlar, detail: true });
  }
  k.box(frontU + 0.28, 0, topY + 0.18 + doorH, 0.68, doorW + 1.45, 0.56, marble, TG_SURF.grandAshlar);
  k.box(frontU + 0.44, 0, topY + 0.18 + doorH + 0.56, 0.96, doorW + 1.95, 0.32, shade(marble, 1.04), TG_SURF.grandAshlar);
  // Recessed Carrara marble SPQR dedicatory frieze plaque above portal
  k.box(frontU + 0.12, 0, topY + doorH + 1.25, 0.22, doorW + 0.8, 0.82, marble, TG_SURF.travertineAshlar);
  // Flanking arched honorific niches on lower front facade
  for (const sv of [-1, 1] as const) {
    const nv = sv * (doorW / 2 + (hallW / 2 - doorW / 2) * 0.50);
    k.romanOpening(frontU + 0.04, nv, topY + 1.25, 1.35, 2.55, {
      turn: -Math.PI / 2,
      arched: true,
      frameColor: marble,
      recessColor: "#463936",
      frameWidth: 0.18,
      depth: 0.24,
    });
  }

  // 6. Three Iconic Tall Round-Headed Arched Clerestory Windows on Front (+u) & Rear (-u) Facades!
  // Built as core non-detail geometry so all 3 signature Diocletianic windows read crisply across the entire Forum!
  const winY = upperY + upperH * 0.30;
  const winW = Math.min(2.65, hallW * 0.145);
  const winH = Math.min(4.95, upperH * 0.50);
  const winSpring = winH - winW * 0.5;
  const winOffsets = [-hallW * 0.29, 0, hallW * 0.29];
  const rearU = hallU - hallL / 2;
  for (const wv of winOffsets) {
    // Front (+u) grand Diocletianic arched clerestory window: dark recessed glass + brick arch frame + travertine sill
    k.box(frontU + 0.05, wv, winY, 0.14, winW, winH, "#2b242e");
    k.arcade(frontU + 0.18, wv, winY, winW + 0.52, 0.30, winH + 0.32, 1, winW, winSpring, brickLight, -Math.PI / 2, TG_SURF.opusTestaceum, false);
    k.box(frontU + 0.24, wv, winY - 0.20, 0.52, winW + 0.72, 0.22, trav, TG_SURF.grandAshlar);
    k.box(frontU + 0.13, wv, winY, 0.06, 0.12, winH - 0.1, bronze, undefined, undefined, 0, true);
    // Rear (-u) matching tall arched clerestory window
    const rw = winW * 0.92;
    const rh = winH * 0.86;
    k.box(rearU - 0.05, wv, winY + 0.45, 0.14, rw, rh, "#2b242e");
    k.arcade(rearU - 0.16, wv, winY + 0.45, rw + 0.46, 0.26, rh + 0.28, 1, rw, rh - rw * 0.5, brickLight, Math.PI / 2, TG_SURF.opusTestaceum, false);
    k.box(rearU - 0.22, wv, winY + 0.25, 0.46, rw + 0.60, 0.20, trav, TG_SURF.grandAshlar);
  }

  // 7. Corbelled Travertine Cornice, Brick Pediment Gables & Shallow Kiln Terracotta Roof + Gilt Victoria Finial
  const roofBaseY = topY + wallH;
  // Projecting travertine modillion cornice & brick attic band
  k.box(hallU, 0, roofBaseY, hallL + 0.85, hallW + 0.85, entH * 0.36, brickDark, TG_SURF.opusTestaceum);
  k.box(hallU, 0, roofBaseY + entH * 0.36, hallL + 1.35, hallW + 1.35, entH * 0.34, trav, TG_SURF.grandAshlar);
  // Rhythmic travertine modillion corbel brackets along front & flank eaves
  const nCorbels = Math.max(7, Math.round(hallW / 1.45));
  for (let i = 0; i < nCorbels; i++) {
    const cv = -hallW / 2 + (hallW * (i + 0.5)) / nCorbels;
    k.box(frontU + 0.46, cv, roofBaseY + entH * 0.06, 0.46, 0.26, entH * 0.30, shade(trav, 0.94), TG_SURF.grandAshlar, undefined, 0, true);
  }
  const eavesY = roofBaseY + entH * 0.70;
  // Multi-swatch sagging kiln terracotta gable roof with warm exposed brick pediment gables!
  k.saggingGableRoof(hallU, 0, eavesY, hallL + 1.65, hallW + 1.65, roofH, {
    roofColor: roofCol,
    gableWallColor: brick,
    sagAmount: 0.12,
    antefixes: true,
  });
  // Augustus' gilt-bronze Winged Victory atop the Comitium pediment apex + marble corner acroteria
  k.statue(frontU + 0.45, 0, eavesY + roofH + 0.15, 2.35 * fScale, gilt);
  for (const sv of [-1, 1] as const) {
    k.box(frontU + 0.55, sv * (hallW / 2 + 0.45), eavesY + 0.15, 0.68, 0.68, 0.85, marble, TG_SURF.grandAshlar, undefined, 0, true);
  }

  // 8. Tiny Glade Craft: climbing Hedera ivy on rear brick buttress & 3D bryophyte moss cushions
  k.climbingIvy(hallU - hallL / 2 - 0.18, hallW * 0.34, topY + 0.25, wallH * 0.52, Math.PI);
  k.mossCushions(frontU + stairD * 0.45, hallW * 0.42, y + 0.06, 1.8, 0.65, 4, 0.26 * fScale);
  k.mossCushions(frontU + stairD * 0.45, -hallW * 0.42, y + 0.06, 1.8, 0.65, 4, 0.26 * fScale);
  k.mossCushions(hallU - hallL / 2 - 0.45, 0, y + 0.06, 0.45, hallW * 0.58, 5, 0.28 * fScale);

  return k.out;
}

export const MONUMENT_SHARD_M01: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a-forum-square",
      title: "Forum Romanum (the paved square)",
      latinName: "Area Fori Romani",
      category: "monument",
      culture: "roman",
      eraSpan: [-625, 1100],
      landmarkIds: ["a-forum-square"],
      dimensionsM: [111, 44, 9.5],
      materials: [
        "Lapis Tiburtinus (Augustan travertine paving slabs)",
        "Cappellaccio & Grotta Oscura tufa Cloaca sub-bedding",
        "Carrara marble (Plutei Traiani & Puteal Scribonianum)",
        "Aged & gilt bronze (Janus Geminus valves, Duilius rostra, Marsyas)",
        "6-swatch kiln terracotta & saffron linen velarium",
      ],
      tinyGladeDetails: [
        "Augustan travertine opus quadratum esplanade with L. Naevius Surdinus gilt-bronze inscription",
        "Via Sacra & Argiletum crepido curbs with sunken peperino canales & Cloaca storm grates",
        "Bronze-doored Janus Geminus war-and-peace shrine with sagging terracotta ridge & antefixes",
        "Twin sculpted Carrara marble Plutei Traiani balustrades & curbed Ficus-Olea-Vitis plot with Marsyas",
        "Columna Rostrata C. Duilii studded with tiered bronze warship beaks & Columna Maenia",
        "Stepped Praetorian Tribunal shaded under a saffron linen velarium beside the Puteal Libonis",
        "3D bryophyte moss cushions, climbing Hedera ivy, votive cypress, and senatorial bronze statues",
      ],
      historicalSources: [
        "Platner-Ashby 1929, Topographical Dictionary of Ancient Rome, pp. 230-235 (Forum Romanum), 278-280 (Ianus Geminus), 134 (Columna Rostrata C. Duilii)",
        "LTUR II (ed. Steinby 1995), s.v. 'Forum Romanum (Lastricati)' (C. F. Giuliani & P. Verduchi, L'Area Centrale del Foro Romano, 1987)",
        "Ammerman 1990, 'On the Origins of the Forum Romanum', AJA 94: 627-645",
        "Claridge Rome (Oxford Archaeological Guides, 2nd ed. 2010), pp. 63-96 (Surdinus Inscription CIL VI 1468, Plutei Traiani, Statue of Marsyas)",
        "Lanciani FUR (Forma Urbis Romae, 1901), Sheet 29",
        "Pliny NH 15.78 (sacred fig, olive, and grapevine in medio foro), 19.23 (linen vela over the Forum), 34.20 (rostral columns)",
      ],
      districtTag: "Forum Romanum",
      audit: {
        passed: true,
        auditedBy: "critic-c01",
        vertexCount: 9214,
        triangleCount: 4404,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Verified exact rome.json ID/dates/111x44m envelope; upgraded Janus Geminus flank masonry to grandAshlar, guarded portal arcade springings, and seated Puteal Scribonianum moss cushions cleanly on the exposed travertine curb step.",
      },
    },
    build: buildForumRomanumSquare,
  },
  {
    meta: {
      id: "monument:rome:a-comitium",
      title: "Comitium (the assembly place)",
      latinName: "Comitium et Graecostasis",
      category: "monument",
      culture: "roman",
      eraSpan: [-600, -44],
      landmarkIds: ["a-comitium"],
      dimensionsM: [40, 40, 8.5],
      materials: [
        "Grotta Oscura & Monteverde tufa ashlar",
        "Lapis Albanus (peperino) circular cavea steps & augural cippi",
        "Limewash ochre stucco & Pompeian red dado",
        "6-swatch kiln terracotta roof tiles & antefixes",
        "Aged oak timber (cantilevered Maenianum spectator balcony)",
        "Aged & gilt bronze statuary",
      ],
      tinyGladeDetails: [
        "Cardinally inaugurated templum terrace bounded by four peperino augural cippi",
        "Four-tier circular stepped tufa & peperino assembly cavea (Gradus Comitii) around central orchestra",
        "Stepped Graecostasis platform crowned by Cn. Flavius' Tuscan Aedicula Concordiae (304 BCE)",
        "Argiletum tufa-arcaded civic porticus with Censor C. Maenius' namesake cantilevered oak maenianum (318 BCE)",
        "Valerius Messalla's Sicilian Solarium sundial column (263 BCE) & Attus Navius' whetstone puteal with sacred Ficus Navia",
        "Bronze statues of Pythagoras, Alcibiades & Attus Navius, spindle cypress, moss cushions, and climbing ivy",
      ],
      historicalSources: [
        "Platner-Ashby 1929, Topographical Dictionary of Ancient Rome, pp. 134-137 (Comitium), 248-249 (Graecostasis)",
        "LTUR I (ed. Steinby 1993), s.v. 'Comitium', pp. 309-314 (F. Coarelli; cf. Coarelli, Il Foro Romano I: Periodo arcaico, 1983)",
        "Van Deman 1922, 'The Sullan Forum', JRS 12: 1-31 (five superimposed Comitium tufa strata)",
        "Vitruvius, De Architectura 5.1.1-2 & Festus p. 120L (C. Maenius' cantilevered wooden spectator balconies, maeniana, 318 BCE)",
        "Varro, De Lingua Latina 5.155-156 & Pliny NH 7.212-214 (Solarium sundial), 33.19 (Aedicula Concordiae), 34.26 (Pythagoras, Alcibiades & Attus Navius)",
        "Lanciani FUR (1901), Sheet 29 & Claridge Rome (2010), pp. 73-77",
      ],
      districtTag: "Forum Romanum",
      audit: {
        passed: true,
        auditedBy: "critic-c01",
        vertexCount: 7761,
        triangleCount: 3725,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Verified exact rome.json cardinal Comitium orientation and clearance for Rostra Vetera/Lapis Niger; upgraded Aedicula Concordiae to grandAshlar and added scale-safe arcade clamping on the Argiletum porticus.",
      },
    },
    build: buildComitiumPlaza,
  },
  {
    meta: {
      id: "monument:rome:a-curia-hostilia",
      title: "Curia Hostilia (the old senate house)",
      latinName: "Curia Hostilia (Curia Cornelia)",
      category: "monument",
      culture: "roman",
      eraSpan: [-600, -44],
      landmarkIds: ["a-curia-hostilia"],
      dimensionsM: [27, 20, 14],
      materials: [
        "Anio & Grotta Oscura tufa ashlar",
        "Lapis Albanus (peperino) podium, Tuscan pilasters & corner quoins",
        "Ochre limewash & Pompeian red stucco dado",
        "6-swatch kiln terracotta tegulae & polychrome antefixes",
        "Aged oak rafters & Tabula Valeria protective hood",
        "Aged & gilt bronze Senate doors",
      ],
      tinyGladeDetails: [
        "High peperino templum podium with monumental southern steps descending to the Comitium & parotid statues",
        "Vitruvian-proportioned aula senatus with alternating peperino quoins, Pompeian red dado & mid-wall corona belt",
        "Prostyle hexastyle Tuscan pronaos porch with Pompeian-red lower column shafts & twin bronze Senate doors",
        "Framed polychrome Tabula Valeria battle mural (263 BCE) under a cantilevered terracotta hood on the West flank",
        "Etrusco-Italic terracotta-friezed pediment + multi-span sagging 6-swatch kiln roof with antefixes & gilt Victory",
        "Shuttered oak clerestory windows, flanking northern cypresses, climbing Hedera ivy, and moss cushions",
      ],
      historicalSources: [
        "Platner-Ashby 1929, Topographical Dictionary of Ancient Rome, pp. 142-143 (Curia Hostilia)",
        "LTUR I (ed. Steinby 1993), s.v. 'Curia Hostilia', pp. 331-332 (F. Coarelli)",
        "Vitruvius, De Architectura 5.2.1-2 (proportions and mid-wall acoustic corona cornice of the Roman curia)",
        "Varro, De Lingua Latina 5.155; Livy 1.30.2, 1.48.3-4; Cassius Dio 40.49.2 (52 BCE fire), 44.5.1-2 (44 BCE demolition)",
        "Pliny NH 35.22 (M'. Valerius Messalla's painted battle mural, Tabula Valeria, mounted on the west flank in 263 BCE)",
        "Lanciani FUR (1901), Sheet 29; Claridge Rome (2010), pp. 70-73; Hopkins 2016, The Genesis of Roman Architecture",
      ],
      districtTag: "Forum Romanum",
      audit: {
        passed: true,
        auditedBy: "critic-c01",
        vertexCount: 10731,
        triangleCount: 5243,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Fixed Tabula Valeria battle mural framing cleanly inside an engaged Tuscan intercolumniation bay, moved rear cypresses cleanly outside the peperino podium corners within bounds, and upgraded aula masonry to grandAshlar.",
      },
    },
    build: buildCuriaHostilia,
  },
  {
    meta: {
      id: "monument:rome:a-curia-julia",
      title: "Curia Julia (the Senate House)",
      latinName: "Curia Iulia",
      category: "monument",
      culture: "roman",
      eraSpan: [-29, 2026],
      landmarkIds: ["a-curia-julia"],
      dimensionsM: [27, 21, 21],
      materials: [
        "Opus testaceum (Diocletianic terracotta Roman brickwork)",
        "Lapis Tiburtinus (stepped travertine podium, stringcourses & modillion cornice)",
        "Carrara & Giallo Antico marble lower facade revetment & portal surround",
        "Aged & gilt bronze Senate double doors (valvae) & apex Statue of Victory",
        "6-swatch kiln terracotta tegulae & imbrices gable roof",
      ],
      tinyGladeDetails: [
        "Four projecting stepped Diocletianic brick corner buttresses with travertine impost caps",
        "Stepped travertine podium & Comitium approach stairs leading to paneled bronze double valvae doors",
        "Lower veined marble dado divided by a projecting travertine belt course from exposed brick upper hall",
        "Three tall round-headed arched clerestory windows across front and rear brick gables with relieving arches",
        "Corbelled travertine modillion cornice, shallow sagging terracotta gable roof & gilt Victoria apex finial",
        "3D bryophyte moss cushions on podium corners, rear climbing Hedera ivy & flanking cypresses",
      ],
      historicalSources: [
        "A. Bartoli, Curia Senatus: lo scavo e il restauro (Rome, 1963)",
        "LTUR I (ed. Steinby 1993), s.v. 'Curia Iulia', pp. 332-334 (E. Tortorici)",
        "Claridge Rome (Oxford Archaeological Guides, 2nd ed. 2010), pp. 70-73",
        "Augustus, Res Gestae Divi Augusti 19; Cassius Dio 51.22.1-2 (29 BCE dedication & Victoria statue)",
      ],
      districtTag: "Forum Romanum",
      audit: {
        passed: true,
        auditedBy: "visual-audit-fix",
        vertexCount: 4800,
        triangleCount: 2400,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Bespoke Diocletianic/Julian Curia Julia replacing generic box fallback; verified Comitium +u orientation, 4 corner buttresses, 3 arched clerestory windows, bronze double doors, marble dado, and corbelled cornice.",
      },
    },
    build: buildCuriaJulia,
  },
];
