// Rome Hero Monument Shard m12 — Velia & Forum-Palatine Imperial Monuments
// 1. a-basilica-maxentius: Basilica of Maxentius and Constantine (Basilica Nova, 308–313 CE)
// 2. a-temple-venus-roma: Temple of Venus and Roma (Templum Veneris et Romae, Hadrian 135 CE / Maxentius 307+ CE)
// 3. a-domitianic-hall: Domitianic Ramp and Vestibule, later Santa Maria Antiqua (c. 90–550 CE)

import {
  TG_ROMAN_PALETTE,
  TG_SURF,
  TgCityKit,
  makeFacadeSurf,
} from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { FACADE, mix, shade, type Solid } from "@/worlds/cities/engine/solids";

// ---------------------------------------------------------------------------
// 1. Basilica of Maxentius and Constantine (a-basilica-maxentius)
//    100 m × 65 m × 35 m — WIDE_FRONT basilica:
//    u runs E (+u, Velia narthex/chalcidicum) to W (-u, Constantine's colossal statue apse);
//    v runs N (-v, standing 3-bay coffered aisle & Constantinian north apse) to S (+v, Via Sacra porphyry porch).
// ---------------------------------------------------------------------------
function buildBasilicaMaxentius(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(36, ctx.p.L);
  const W = Math.max(26, ctx.p.W);
  const H = Math.max(16, ctx.p.H);
  const { y } = ctx.p;

  const brick = TG_ROMAN_PALETTE.opusBrick;
  const brickDark = TG_ROMAN_PALETTE.opusBrickDark;
  const travertine = TG_ROMAN_PALETTE.travertine;
  const marble = ctx.marble || TG_ROMAN_PALETTE.carraraMarble;
  const porphyry = TG_ROMAN_PALETTE.porphyry;
  const cipollino = TG_ROMAN_PALETTE.cipollino;
  const gilt = TG_ROMAN_PALETTE.giltBronze;

  // 1. Concrete-and-brick Velia substruction platform with travertine socle & opus sectile marble floor
  const podH = Math.max(1.8, Math.min(2.8, H * 0.076));
  const platL = L - 3.8;
  const platW = W - 3.6;
  const hallU = -L * 0.01;
  const hallV = -W * 0.02;

  k.box(
    hallU,
    hallV,
    y,
    platL + 0.8,
    platW + 0.8,
    podH * 0.28,
    shade(travertine, 0.94),
    TG_SURF.travertineAshlar
  );
  k.box(
    hallU,
    hallV,
    y + podH * 0.28,
    platL,
    platW,
    podH * 0.56,
    brickDark,
    TG_SURF.opusTestaceum
  );
  k.box(
    hallU,
    hallV,
    y + podH * 0.84,
    platL + 0.5,
    platW + 0.5,
    podH * 0.16,
    travertine,
    TG_SURF.travertineAshlar,
    TG_SURF.opusSectileSquare
  );

  const topY = y + podH;

  // Core 3-bay basilica dimensions inside the Velia terrace
  const hallL = L * 0.72;
  const hallW = W * 0.76;
  const naveW = hallW * 0.42;
  const aisleD = (hallW - naveW) / 2;
  const bayU = hallL / 3;

  const aisleWallH = H * 0.41;
  const aisleVaultH = H * 0.21;
  const naveWallH = H * 0.72;
  const naveVaultH = Math.max(2.4, H - podH - naveWallH);

  // 2. North (-v) and South (+v) Coffered Barrel-Vaulted Side Aisles (3 monumental transverse bays each)
  for (const sv of [-1, 1]) {
    const aisleCenterV = hallV + sv * (naveW / 2 + aisleD / 2);
    const outerFaceV = hallV + sv * (hallW / 2 - 0.85);

    // Four massive opus testaceum transverse diaphragm pier walls dividing the 3 bays
    for (let pIdx = 0; pIdx <= 3; pIdx++) {
      const pu = hallU - hallL / 2 + pIdx * bayU;
      const pierThick = pIdx === 0 || pIdx === 3 ? Math.min(2.6, bayU * 0.13) : Math.min(2.2, bayU * 0.11);
      k.quoinedWallBox(
        pu,
        aisleCenterV,
        topY,
        pierThick,
        aisleD,
        aisleWallH + aisleVaultH * 0.42,
        {
          wallColor: brick,
          quoinColor: travertine,
          surf: TG_SURF.opusTestaceum,
          floors: 2,
          quoins: pIdx === 0 || pIdx === 3,
        }
      );
      // Internal arched passageway cut visually with recessed dark brick jambs & travertine imposts
      k.arcade(
        pu,
        aisleCenterV,
        topY,
        aisleD * 0.88,
        pierThick + 0.14,
        aisleWallH * 0.78,
        1,
        aisleD * 0.44,
        aisleWallH * 0.5,
        shade(brick, 0.94),
        Math.PI / 2,
        TG_SURF.opusTestaceum
      );
    }

    // Three monumental transverse coffered concrete/brick barrel vaults + two-tier arched curtain walls
    for (let bIdx = 0; bIdx < 3; bIdx++) {
      const bu = hallU + (bIdx - 1) * bayU;
      const clearSpanU = Math.max(2.4, bayU - 1.8);

      // Lower & upper tier of triple arched Roman windows on the outer N/S curtain wall
      const tier1H = aisleWallH * 0.52;
      const tier2H = aisleWallH * 0.48;
      const winArchW = Math.max(0.8, (clearSpanU / 3) * 0.62);

      // Leave central bay lower wall open where N apse or S porch breaks through
      if (bIdx !== 1) {
        k.arcade(
          bu,
          outerFaceV,
          topY,
          clearSpanU,
          1.55,
          tier1H,
          3,
          winArchW,
          tier1H * 0.6,
          brick,
          0,
          TG_SURF.opusTestaceum
        );
      } else {
        // Flanking side piers around the central Constantinian cross-axis opening
        for (const sideU of [-1, 1]) {
          k.box(
            bu + sideU * (clearSpanU * 0.38),
            outerFaceV,
            topY,
            clearSpanU * 0.24,
            1.65,
            tier1H,
            brick,
            TG_SURF.opusTestaceum
          );
        }
      }

      // Travertine stringcourse belt between window tiers
      k.box(
        bu,
        outerFaceV,
        topY + tier1H - 0.16,
        clearSpanU + 0.4,
        1.85,
        0.34,
        travertine,
        TG_SURF.travertineAshlar
      );

      // Upper arched window tier under the barrel-vault lunette
      k.arcade(
        bu,
        outerFaceV,
        topY + tier1H + 0.18,
        clearSpanU,
        1.45,
        tier2H - 0.18,
        3,
        winArchW * 0.94,
        tier2H * 0.56,
        shade(brick, 1.03),
        0,
        TG_SURF.opusTestaceum
      );

      // Inner aisle massing backing up to the central nave piers
      k.box(
        bu,
        aisleCenterV - sv * (aisleD * 0.12),
        topY + aisleWallH * 0.72,
        clearSpanU,
        aisleD * 0.74,
        aisleWallH * 0.28,
        shade(brick, 0.96),
        TG_SURF.opusTestaceum
      );

      // Great transverse coffered barrel vault (turn = Math.PI/2 -> barrel length along v, arch span along u)
      const vaultTileC = mix(brick, k.pickKilnTile(), 0.42);
      k.vault(
        bu,
        aisleCenterV,
        topY + aisleWallH,
        aisleD + 0.5,
        clearSpanU + 0.4,
        aisleVaultH,
        vaultTileC,
        Math.PI / 2,
        TG_SURF.terracottaRoof,
        12
      );

      // Stepped brick & travertine outer archivolt hood molding framing the famous standing vault lunette
      k.vault(
        bu,
        outerFaceV + sv * 0.25,
        topY + aisleWallH + 0.12,
        0.95,
        clearSpanU + 0.95,
        aisleVaultH + 0.35,
        travertine,
        Math.PI / 2,
        TG_SURF.travertineAshlar,
        12,
        true
      );

      // Warm Tiny Glade bryophyte moss cushions nestled in the shaded inter-vault valleys
      if (bIdx < 2) {
        k.mossCushions(
          bu + bayU / 2,
          aisleCenterV,
          topY + aisleWallH + aisleVaultH * 0.44,
          1.4,
          aisleD * 0.55,
          3,
          0.44
        );
      }
    }
  }

  // 3. Soaring 35 m Central Groin-Vaulted Clerestory Nave & 8 Colossal Proconnesian Corinthian Columns
  const naveBaseH = aisleWallH + aisleVaultH * 0.52;
  const clerestoryH = Math.max(2.6, naveWallH - naveBaseH);

  // Lower nave structural core & marble pavement spine
  k.box(
    hallU,
    hallV,
    topY,
    hallL - 0.8,
    naveW,
    naveBaseH,
    shade(brick, 0.98),
    makeFacadeSurf(FACADE.temple, naveBaseH * 0.5, topY, bayU * 0.5, true)
  );

  // Clerestory side walls pierced by 3 pairs of tripartite thermal lunette windows
  for (const sv of [-1, 1]) {
    const clerV = hallV + sv * (naveW / 2 - 0.85);
    for (let bIdx = 0; bIdx < 3; bIdx++) {
      const bu = hallU + (bIdx - 1) * bayU;
      const cSpan = Math.max(2.4, bayU - 2.2);
      k.arcade(
        bu,
        clerV,
        topY + naveBaseH,
        cSpan,
        1.7,
        clerestoryH,
        3,
        (cSpan / 3) * 0.64,
        clerestoryH * 0.58,
        mix(brick, travertine, 0.18),
        0,
        TG_SURF.opusTestaceum
      );
    }

    // Eight colossal Proconnesian marble Corinthian columns on tall pedestals + exterior flying buttress piers
    const buttressSpanV = aisleD * 0.56;
    for (let pIdx = 0; pIdx <= 3; pIdx++) {
      const pu = hallU - hallL / 2 + pIdx * bayU;

      // Exterior battered brick flying/pier buttress rising from aisle diaphragm wall to nave cornice
      k.frustum(
        pu,
        hallV + sv * (naveW / 2 + buttressSpanV * 0.48),
        topY + aisleWallH + aisleVaultH * 0.35,
        Math.min(2.1, bayU * 0.1),
        buttressSpanV,
        naveWallH - (aisleWallH + aisleVaultH * 0.35) - 0.6,
        Math.min(1.6, bayU * 0.08),
        buttressSpanV * 0.45,
        brickDark,
        TG_SURF.opusTestaceum
      );
      // Travertine sloped coping cap on each buttress
      k.box(
        pu,
        hallV + sv * (naveW / 2 + buttressSpanV * 0.34),
        topY + naveWallH - 0.75,
        Math.min(1.9, bayU * 0.095),
        buttressSpanV * 0.55,
        0.38,
        travertine,
        TG_SURF.travertineAshlar,
        undefined,
        0,
        true
      );

      // Colossal fluted Proconnesian Corinthian column (14.5 m shaft) & projecting ressalit entablature along nave wall
      const colV = hallV + sv * (naveW / 2 + 0.55);
      const pedH = naveWallH * 0.14;
      const colShaftH = naveWallH * 0.64;
      k.box(pu, colV, topY, 1.8, 1.8, pedH, marble, TG_SURF.grandAshlar, undefined, 0, true);
      k.col(pu, colV, topY + pedH, 0.68, colShaftH, "corinthian", marble, undefined, true);
      k.box(
        pu,
        colV,
        topY + pedH + colShaftH,
        2.0,
        2.0,
        naveWallH * 0.09,
        shade(marble, 1.03),
        TG_SURF.grandAshlar,
        undefined,
        0,
        true
      );
    }
  }

  // Projecting travertine & marble nave crowning cornice
  k.box(
    hallU,
    hallV,
    topY + naveWallH - 0.55,
    hallL + 0.9,
    naveW + 1.5,
    0.65,
    travertine,
    TG_SURF.travertineAshlar
  );

  // Intersecting groin-vaulted nave roof clad in warm kiln terracotta & gilt-bronze ridge spines
  const naveRoofColor = mix(k.pickKilnTile(), gilt, 0.22);
  k.vault(
    hallU,
    hallV,
    topY + naveWallH,
    hallL + 0.5,
    naveW + 0.6,
    naveVaultH,
    naveRoofColor,
    0,
    TG_SURF.terracottaRoof,
    14
  );
  for (let bIdx = 0; bIdx < 3; bIdx++) {
    const bu = hallU + (bIdx - 1) * bayU;
    k.vault(
      bu,
      hallV,
      topY + naveWallH + 0.06,
      naveW + 1.1,
      bayU * 0.84,
      naveVaultH * 0.94,
      shade(naveRoofColor, 1.04),
      Math.PI / 2,
      TG_SURF.terracottaRoof,
      12
    );
  }
  // Gilt-bronze axial roof cresting spine
  k.box(
    hallU,
    hallV,
    topY + naveWallH + naveVaultH - 0.18,
    hallL + 0.8,
    0.52,
    0.34,
    gilt,
    TG_SURF.metalDome,
    undefined,
    0,
    true
  );

  // 4. West Apse (-u) & Colossal Seated Acrolithic Statue of Constantine
  const westEdgeU = hallU - hallL / 2;
  const westApseRx = Math.min(L * 0.1, (L / 2 + hallU - hallL / 2) * 0.86);
  const westApseRz = naveW * 0.44;
  const westApseH = naveWallH * 0.76;

  k.ring(
    westEdgeU + 0.4,
    hallV,
    topY,
    westApseRx,
    westApseRz,
    Math.min(2.4, westApseRx * 0.34),
    westApseH,
    brick,
    {
      a0: Math.PI / 2,
      a1: Math.PI * 1.5,
      seg: 28,
      surf: TG_SURF.opusTestaceum,
    }
  );
  // Travertine apse cornice & coffered half-dome cap
  k.ring(
    westEdgeU + 0.4,
    hallV,
    topY + westApseH - 0.4,
    westApseRx + 0.35,
    westApseRz + 0.35,
    Math.min(2.6, westApseRx * 0.38),
    0.5,
    travertine,
    {
      a0: Math.PI / 2,
      a1: Math.PI * 1.5,
      seg: 28,
      surf: TG_SURF.travertineAshlar,
    }
  );
  k.steppedDome(
    westEdgeU - westApseRx * 0.26,
    hallV,
    topY + westApseH,
    Math.min(westApseRx * 0.74, westApseRz * 0.68),
    naveVaultH * 0.82,
    {
      stepCount: 3,
      domeColor: TG_ROMAN_PALETTE.leadDome,
      stepColor: travertine,
      seg: 22,
    }
  );
  // Colossal seated acrolithic statue of Constantine on a porphyry-and-marble throne pedestal in the west apse niche
  const colossusU = westEdgeU - westApseRx * 0.38;
  k.box(colossusU, hallV, topY, 2.8, 3.6, 2.4, marble, TG_SURF.grandAshlar, undefined, 0, true);
  k.box(colossusU - 0.35, hallV, topY + 2.4, 2.1, 2.8, 3.4, porphyry, TG_SURF.grandAshlar, undefined, 0, true);
  k.cyl(colossusU + 0.1, hallV, topY + 3.2, 1.05, 3.8, gilt, 10, 0.85, undefined, undefined, true);
  k.dome(colossusU + 0.1, hallV, topY + 7.0, 0.78, 1.25, marble, 10, undefined, true);

  // 5. East Narthex / Chalcidicum (+u) facing the Velia & Colosseum
  const eastEdgeU = hallU + hallL / 2;
  const narthexD = Math.min(L * 0.085, (L / 2 - eastEdgeU) * 0.62);
  const narthexU = eastEdgeU + narthexD / 2;
  const narthexW = hallW * 0.94;
  const narthexH = aisleWallH * 0.78;

  k.quoinedWallBox(narthexU, hallV, topY, narthexD, narthexW, narthexH * 0.92, {
    wallColor: brick,
    quoinColor: travertine,
    dadoColor: porphyry,
    surf: TG_SURF.opusTestaceum,
    floors: 2,
  });
  // Five-bay arched entrance facade along +u
  k.arcade(
    narthexU + narthexD / 2 + 0.12,
    hallV,
    topY,
    narthexW * 0.9,
    1.1,
    narthexH,
    5,
    (narthexW * 0.9 / 5) * 0.62,
    narthexH * 0.62,
    travertine,
    Math.PI / 2,
    TG_SURF.travertineAshlar
  );
  // Sagging 6-swatch kiln terracotta roof over the east narthex gallery
  k.saggingGableRoof(
    narthexU,
    hallV,
    topY + narthexH,
    narthexW - 0.6,
    narthexD,
    Math.max(1.5, narthexD * 0.34),
    {
      gableWallColor: travertine,
      turn: Math.PI / 2,
      eaveOverhang: 0.38,
      segments: 4,
      antefixes: true,
    }
  );
  // Twin spiral-stair corner turrets with bell-flared conical kiln roofs flanking the east narthex
  for (const sv of [-1, 1]) {
    const turV = hallV + sv * (narthexW / 2 + 0.35);
    const turR = Math.min(2.2, narthexD * 0.32);
    k.cyl(narthexU, turV, topY, turR, narthexH * 1.12, brick, 14, undefined, TG_SURF.opusTestaceum);
    k.bellConicalRoof(
      narthexU,
      turV,
      topY + narthexH * 1.12,
      turR * 1.08,
      turR * 1.45,
      k.pickKilnTile(),
      TG_SURF.terracottaRoof,
      16,
      gilt
    );
  }
  // East entrance steps descending to ground level
  const eastStairD = Math.min(3.4, L / 2 - (narthexU + narthexD / 2) - 0.4);
  if (eastStairD > 0.8) {
    const stepsN = 6;
    for (let i = 0; i < stepsN; i++) {
      const sh = (podH * (i + 1)) / stepsN;
      const run = eastStairD * (1 - i / stepsN);
      k.box(
        narthexU + narthexD / 2 + eastStairD - run / 2,
        hallV,
        y,
        run,
        narthexW * 0.56,
        sh,
        shade(marble, 0.97),
        undefined,
        TG_SURF.marblePaving
      );
    }
  }

  // 6. Constantinian North Apse (-v) & South Via Sacra Porphyry Tetrastyle Porch (+v)
  const northEdgeV = hallV - hallW / 2;
  const northApseRz = Math.min(W * 0.09, (W / 2 + northEdgeV) * 0.84);
  const northApseRx = bayU * 0.42;
  const northApseH = aisleWallH * 0.88;

  k.ring(
    hallU,
    northEdgeV + 0.4,
    topY,
    northApseRx,
    northApseRz,
    Math.min(2.1, northApseRz * 0.38),
    northApseH,
    brick,
    {
      a0: Math.PI,
      a1: Math.PI * 2,
      seg: 24,
      surf: TG_SURF.opusTestaceum,
    }
  );
  // Two Cipollino marble screen columns across the mouth of the Constantinian north tribunal apse
  k.colRow(
    hallU - northApseRx * 0.48,
    northEdgeV - 0.2,
    hallU + northApseRx * 0.48,
    northEdgeV - 0.2,
    2,
    topY,
    northApseH * 0.86,
    0.52,
    "corinthian",
    cipollino
  );
  k.steppedDome(
    hallU,
    northEdgeV - northApseRz * 0.28,
    topY + northApseH,
    Math.min(northApseRx * 0.65, northApseRz * 0.72),
    aisleVaultH * 0.72,
    {
      stepCount: 3,
      domeColor: TG_ROMAN_PALETTE.leadDome,
      stepColor: travertine,
      seg: 20,
    }
  );

  // Constantinian South Via Sacra Porch (+v): 4 red-porphyry Corinthian columns, pediment & broad stairs
  const southEdgeV = hallV + hallW / 2;
  const availSouth = W / 2 - southEdgeV - 0.5;
  const southPorchD = Math.max(2.2, availSouth * 0.54);
  const southStairD = Math.max(1.4, availSouth - southPorchD);
  const southPorchW = bayU * 0.82;
  const southPorchV = southEdgeV + southPorchD / 2;

  k.box(
    hallU,
    southPorchV,
    y,
    southPorchW + 0.8,
    southPorchD,
    podH,
    travertine,
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );
  const sColH = aisleWallH * 0.76;
  k.colRow(
    hallU - southPorchW * 0.42,
    southEdgeV + southPorchD - 0.65,
    hallU + southPorchW * 0.42,
    southEdgeV + southPorchD - 0.65,
    4,
    topY,
    sColH,
    0.58,
    "corinthian",
    porphyry
  );
  const sEntH = aisleWallH * 0.15;
  const sApexY = k.pedimentedRoof(
    hallU,
    southPorchV,
    topY + sColH,
    southPorchD,
    southPorchW - 0.8,
    sEntH,
    {
      marbleColor: marble,
      friezeColor: porphyry,
      roofColor: k.pickKilnTile(),
      pitch: 0.17,
      acroteria: true,
      turn: Math.PI / 2,
    }
  );
  // Gilt-bronze Victory acroterion crowning the Via Sacra porch apex
  k.statue(hallU, southEdgeV + southPorchD - 0.3, sApexY - 0.1, 2.4, gilt, false, false);

  // Broad Via Sacra marble stairs + parotid cheek-walls with bronze imperial statues
  const cheekW = southPorchW * 0.13;
  for (const su of [-1, 1]) {
    const cu = hallU + su * (southPorchW / 2 - cheekW / 2);
    k.box(
      cu,
      southEdgeV + southPorchD + southStairD / 2,
      y,
      cheekW,
      southStairD,
      podH,
      travertine,
      TG_SURF.grandAshlar,
      TG_SURF.marblePaving
    );
    k.statue(
      cu,
      southEdgeV + southPorchD + southStairD * 0.65,
      topY,
      2.3,
      TG_ROMAN_PALETTE.agedBronze,
      false,
      false
    );
  }
  const sSteps = 7;
  for (let i = 0; i < sSteps; i++) {
    const sh = (podH * (i + 1)) / sSteps;
    const run = southStairD * (1 - i / sSteps);
    k.box(
      hallU,
      southEdgeV + southPorchD + southStairD - run / 2,
      y,
      southPorchW - cheekW * 2,
      run,
      sh,
      shade(marble, 0.98),
      undefined,
      TG_SURF.marblePaving
    );
  }

  // 7. Cozy Tiny Glade Storytelling: Hedera climbing ivy on brick piers, damp plinth moss & Velia cypresses
  k.climbingIvy(hallU - bayU, northEdgeV - 0.3, y + 0.4, aisleWallH * 0.72, -Math.PI / 2);
  k.climbingIvy(hallU + bayU, northEdgeV - 0.3, y + 0.4, aisleWallH * 0.58, -Math.PI / 2);
  k.climbingIvy(westEdgeU - westApseRx * 0.72, hallV + westApseRz * 0.45, y + 0.4, westApseH * 0.55, Math.PI);
  k.mossCushions(hallU + bayU * 0.65, southEdgeV + 0.8, y + 0.08, 3.2, 1.1, 4, 0.38);
  k.mossCushions(hallU - bayU * 0.65, northEdgeV - 0.6, y + 0.08, 3.4, 1.2, 5, 0.42);

  // Pair of slender sacred cypresses framing the east Velia terrace corners inside [-L/2, +L/2] x [-W/2, +W/2]
  for (const sv of [-1, 1]) {
    k.cypress(
      Math.min(L / 2 - 2.2, narthexU + narthexD * 0.45),
      sv * Math.min(W / 2 - 2.2, hallW * 0.46),
      y,
      Math.min(10.5, H * 0.3)
    );
  }

  return k.out;
}

// ---------------------------------------------------------------------------
// 2. Temple of Venus and Roma (a-temple-venus-roma)
//    110 m × 53 m × 31 m — Hadrian's decastyle Corinthian pseudodipteral temple (10 × 20 columns)
//    on a Greek 7-stepped marble crepidoma, housing twin back-to-back apse cellae:
//    +u East cella (Venus Felix facing the Colosseum) & -u West cella (Roma Aeterna facing the Forum).
// ---------------------------------------------------------------------------
function buildTempleVenusRoma(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(36, ctx.p.L);
  const W = Math.max(20, ctx.p.W);
  const H = Math.max(14, ctx.p.H);
  const { y } = ctx.p;

  const marble = ctx.marble || TG_ROMAN_PALETTE.carraraMarble;
  const travertine = TG_ROMAN_PALETTE.travertine;
  const porphyry = TG_ROMAN_PALETTE.porphyry;
  const giallo = TG_ROMAN_PALETTE.gialloAntico;
  const brick = TG_ROMAN_PALETTE.opusBrick;
  const gilt = TG_ROMAN_PALETTE.giltBronze;
  const forumGranite = "#8e8983";

  // 1. Hadrianic Greek-style stepped marble crepidoma / stylobate all around + twin axial ceremonial stairs
  const styloH = Math.max(2.0, Math.min(3.5, H * 0.11));
  const stepCourses = 5;
  const stepCourseH = styloH / stepCourses;
  const outerL = L - 1.4;
  const outerW = W - 1.4;
  const shrinkU = Math.min(4.8, L * 0.048);
  const shrinkV = Math.min(3.6, W * 0.068);

  for (let i = 0; i < stepCourses; i++) {
    const frac = i / Math.max(1, stepCourses - 1);
    const cw = outerL - frac * shrinkU;
    const cd = outerW - frac * shrinkV;
    k.box(
      0,
      0,
      y + i * stepCourseH,
      cw,
      cd,
      stepCourseH + 0.03,
      shade(i === 0 ? travertine : marble, 0.96 + frac * 0.05),
      i === 0 ? TG_SURF.travertineAshlar : TG_SURF.grandAshlar,
      i === stepCourses - 1 ? TG_SURF.opusSectileSquare : TG_SURF.marblePaving
    );
  }

  const styloL = outerL - shrinkU;
  const styloW = outerW - shrinkV;
  const topY = y + styloH;

  // Parotid bronze tripod/statue pedestals flanking BOTH the East (Venus) and West (Roma) approaches
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      const pu = su * (outerL / 2 - shrinkU * 0.28);
      const pv = sv * (styloW * 0.34);
      k.box(pu, pv, y, shrinkU * 0.52, 2.1, styloH, marble, TG_SURF.grandAshlar, TG_SURF.marblePaving);
      k.statue(pu, pv, topY, Math.min(2.5, styloH * 0.76), gilt, false, false);
    }
  }

  // Lateral grey Egyptian granite (granito del Foro) precinct border markers along N & S stylobate flanks
  const nGraniteMarkers = Math.max(4, Math.min(10, Math.floor(outerL / 13)));
  for (const sv of [-1, 1]) {
    const gv = sv * (outerW / 2 - 0.35);
    for (let i = 0; i < nGraniteMarkers; i++) {
      const gu = -outerL * 0.38 + ((outerL * 0.76) * i) / Math.max(1, nGraniteMarkers - 1);
      k.col(gu, gv, y + stepCourseH, 0.34, styloH * 1.45, "corinthian", forumGranite, undefined, true);
    }
  }

  // 2. Decastyle Corinthian Peristyle (10 × 20 Proconnesian white marble columns)
  const nFront = Math.max(6, Math.min(12, ctx.lm?.columns ?? 10));
  const peristyleL = styloL - 2.2;
  const peristyleW = styloW - 1.8;
  const spV = peristyleW / Math.max(1, nFront - 1);
  const nSide = L >= 96 && W >= 46 && nFront === 10 ? 20 : Math.max(10, Math.round(peristyleL / Math.max(2.4, spV)) + 1);
  const spU = peristyleL / Math.max(1, nSide - 1);
  const colR = Math.min(0.88, Math.min(spV, spU) * 0.175);

  const entH = H * 0.115;
  const roofH = Math.min(H * 0.24, peristyleW * 0.155);
  const colH = Math.max(6.2, H - styloH - entH - roofH);

  // East (+u, Venus) & West (-u, Roma) 10-column fronts
  for (const su of [-1, 1]) {
    k.colRow(
      su * (peristyleL / 2),
      -peristyleW / 2,
      su * (peristyleL / 2),
      peristyleW / 2,
      nFront,
      topY,
      colH,
      colR,
      "corinthian",
      marble
    );
  }
  // North (-v) & South (+v) 20-column flanks (interior nSide - 2 shafts so corner columns are never doubled)
  if (nSide > 2) {
    for (const sv of [-1, 1]) {
      k.colRow(
        -peristyleL / 2 + spU,
        sv * (peristyleW / 2),
        peristyleL / 2 - spU,
        sv * (peristyleW / 2),
        nSide - 2,
        topY,
        colH,
        colR,
        "corinthian",
        marble
      );
    }
  }

  // 3. Twin Back-to-Back Cellae (Venus Felix at +u, Roma Aeterna at -u) & Maxentian Coffered Double Apses
  const cellaW = peristyleW * 0.62;
  const totalSanctuaryL = peristyleL * 0.78;
  const pronaosD = totalSanctuaryL * 0.15;
  const bothCellaeL = totalSanctuaryL - pronaosD * 2;
  const cellaWallH = colH * 0.98;

  // Main marble-faced ashlar cella body housing both back-to-back halls
  k.box(0, 0, topY, bothCellaeL, cellaW, cellaWallH, shade(marble, 0.96), TG_SURF.grandAshlar);

  // Central transverse septum wall separating Venus (+u) and Roma (-u), with tangent Maxentian apse drums opening outward
  k.box(0, 0, topY, 2.2, cellaW + 0.5, cellaWallH, travertine, TG_SURF.travertineAshlar);
  const apseR = Math.min(cellaW * 0.36, bothCellaeL * 0.22);
  for (const su of [-1, 1]) {
    // Semicircular brick-and-porphyry cult apse tangent to the septum, opening toward its respective cella portal
    k.ring(
      su * (apseR + 0.9),
      0,
      topY + cellaWallH * 0.12,
      apseR,
      apseR,
      Math.min(1.6, apseR * 0.26),
      cellaWallH * 0.86,
      brick,
      {
        a0: su > 0 ? Math.PI / 2 : -Math.PI / 2,
        a1: su > 0 ? Math.PI * 1.5 : Math.PI / 2,
        seg: 20,
        surf: TG_SURF.opusTestaceum,
        detail: true,
      }
    );
  }

  // Exterior engaged Corinthian pilasters & porphyry-framed aedicula niches along both lateral cella flanks
  const nCellaPilasters = Math.max(5, Math.round(bothCellaeL / Math.max(2.6, spU)));
  for (const sv of [-1, 1]) {
    const pv = sv * (cellaW / 2 + 0.18);
    k.colRow(
      -bothCellaeL / 2 + 0.8,
      pv,
      bothCellaeL / 2 - 0.8,
      pv,
      nCellaPilasters,
      topY,
      cellaWallH,
      colR * 0.72,
      "corinthian",
      shade(marble, 1.02)
    );
    // Recessed porphyry aedicula wall niches alternating along the exterior cella flanks
    for (const nuFrac of [-0.34, -0.14, 0.14, 0.34]) {
      k.box(
        bothCellaeL * nuFrac,
        sv * (cellaW / 2 + 0.08),
        topY + cellaWallH * 0.22,
        Math.min(2.4, spU * 0.45),
        0.18,
        cellaWallH * 0.46,
        porphyry,
        TG_SURF.grandAshlar,
        undefined,
        0,
        true
      );
    }
  }

  // Symmetrical East (Venus Felix) and West (Roma Aeterna) Pronaoi in antis with bronze portals & cult statues
  for (const su of [-1, 1]) {
    const cellaFrontU = su * (bothCellaeL / 2);
    const antaCenterU = cellaFrontU + su * (pronaosD / 2);
    const antaTipU = cellaFrontU + su * pronaosD;

    // Projecting lateral anta walls of each pronaos
    for (const sv of [-1, 1]) {
      const av = sv * (cellaW / 2 - 0.7);
      k.box(antaCenterU, av, topY, pronaosD, 1.4, cellaWallH, marble, TG_SURF.grandAshlar);
      // Anta pilaster cap
      k.box(antaTipU, av, topY, 1.55, 1.65, cellaWallH, shade(marble, 1.03), TG_SURF.grandAshlar, undefined, 0, true);
    }

    // Two inner Corinthian columns in antis framing the deep porch
    for (const sv of [-1, 1]) {
      k.col(
        antaTipU,
        sv * (cellaW * 0.19),
        topY,
        colR * 0.94,
        colH,
        "corinthian",
        porphyry
      );
    }

    // Monumental Giallo Antico & Carrara marble portal frame + tall gilt-studded bronze doors
    const doorW = Math.min(cellaW * 0.28, 5.8);
    const doorH = cellaWallH * 0.72;
    k.box(cellaFrontU + su * 0.22, 0, topY, 0.45, doorW + 1.4, doorH + 0.85, giallo, TG_SURF.grandAshlar);
    k.box(cellaFrontU + su * 0.36, 0, topY + doorH + 0.6, 0.7, doorW + 2.1, 0.55, marble, undefined, undefined, 0, true);
    k.box(cellaFrontU + su * 0.32, 0, topY + 0.12, 0.26, doorW, doorH, TG_ROMAN_PALETTE.agedBronze);

    // Ceremonial porphyry & gilt-bronze altar/statue on the pronaos threshold
    k.statue(
      cellaFrontU + su * (pronaosD * 0.52),
      0,
      topY,
      Math.min(3.4, colH * 0.24),
      gilt,
      false,
      true
    );
  }

  // 4. Classical Three-Course Corinthian Entablature, Sculpted Twin Pediments, Gilt-Kiln Roof & Twin Quadrigae
  const entY = topY + colH;
  const entL = peristyleL + 1.1;
  const entW = peristyleW + 1.1;

  // Architrave + sculpted porphyry/ivory frieze + projecting dentil cornice
  k.box(0, 0, entY, entL, entW, entH * 0.42, marble, TG_SURF.grandAshlar);
  k.box(0, 0, entY + entH * 0.42, entL + 0.2, entW + 0.2, entH * 0.32, mix(marble, giallo, 0.28));
  k.box(0, 0, entY + entH * 0.74, entL + 1.0, entW + 1.0, entH * 0.26, shade(marble, 1.04));

  // Five-span Tiny Glade sagging gable roof blending warm kiln terracotta & Honorius I's famous gilt-bronze tiles
  const roofBaseY = entY + entH;
  const roofBaseC = mix(k.pickKilnTile(), gilt, 0.36);
  k.saggingGableRoof(0, 0, roofBaseY, entL - 0.2, entW - 0.2, roofH, {
    roofColor: roofBaseC,
    gableWallColor: marble,
    sagAmount: Math.min(0.24, roofH * 0.045),
    eaveOverhang: 0.48,
    segments: 5,
    antefixes: true,
  });

  // Sculpted East (Venus & Aeneas) and West (Roma, Mars & Capitoline Wolf) tympanum reliefs + Twin Apex Quadrigae
  for (const su of [-1, 1]) {
    const pedU = su * (entL / 2 + 0.45);
    // Recessed tympanum shadow panel & sculpted marble relief figures
    k.box(pedU, 0, roofBaseY + 0.18, 0.28, entW * 0.52, roofH * 0.45, shade(marble, 0.93), undefined, undefined, 0, true);
    for (const rv of [-0.16, 0, 0.16]) {
      const figH = rv === 0 ? roofH * 0.38 : roofH * 0.26;
      k.cyl(pedU + su * 0.18, rv * entW, roofBaseY + 0.22, 0.26, figH, marble, 6, 0.16, undefined, undefined, true);
    }

    // Corner Victory acroteria on marble pedestals
    for (const sv of [-1, 1]) {
      const av = sv * (entW / 2 + 0.28);
      k.box(pedU, av, roofBaseY, 0.72, 0.72, 0.55, marble, undefined, undefined, 0, true);
      k.statue(pedU, av, roofBaseY + 0.55, Math.min(2.4, roofH * 0.34), gilt, false, false);
    }

    // Triumphal four-horse gilt-bronze quadriga crowning BOTH the Colosseum (+u) and Forum (-u) apexes
    k.quadriga(
      su * (entL / 2 - 1.6),
      0,
      roofBaseY + roofH - 0.12,
      Math.min(3.6, entW * 0.085),
      su > 0 ? 0 : Math.PI,
      gilt
    );
  }

  // 5. Cozy Tiny Glade Storytelling: sacred precinct cypresses, damp crepidoma moss & Hedera ivy on shaded antae
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      k.cypress(
        su * (outerL / 2 - 1.6),
        sv * (outerW / 2 - 1.5),
        y + stepCourseH,
        Math.min(9.2, H * 0.29)
      );
    }
  }
  k.climbingIvy(bothCellaeL / 2 - 1.2, -cellaW / 2 - 0.2, topY + 0.2, cellaWallH * 0.52, -Math.PI / 2);
  k.climbingIvy(-bothCellaeL / 2 + 1.2, -cellaW / 2 - 0.2, topY + 0.2, cellaWallH * 0.46, -Math.PI / 2);
  k.mossCushions(0, -outerW / 2 + 0.7, y + stepCourseH + 0.05, outerL * 0.24, 0.9, 5, 0.38);
  k.mossCushions(outerL * 0.32, outerW / 2 - 0.7, y + stepCourseH + 0.05, outerL * 0.18, 0.9, 4, 0.36);

  return k.out;
}

// ---------------------------------------------------------------------------
// 3. Domitianic Ramp and Vestibule, later Santa Maria Antiqua (a-domitianic-hall)
//    45 m × 33 m × 20 m — Flavian opus testaceum imperial gateway at the NW foot of the Palatine:
//    +u faces the Forum / Temple of Castor & Vicus Tuscus; -u backs into the steep Palatine slope;
//    -v sector: Tall Domitianic Brick Vestibule (Aula) + Quadriporticus Atrium & Tablinum (Santa Maria Antiqua);
//    +v sector: Covered multi-switchback Imperial Ramp (Rampa Imperiale) climbing to the Palatine palace.
// ---------------------------------------------------------------------------
function buildDomitianicHall(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(22, ctx.p.L);
  const W = Math.max(18, ctx.p.W);
  const H = Math.max(10, ctx.p.H);
  const { y } = ctx.p;

  const brick = TG_ROMAN_PALETTE.opusBrick;
  const brickDark = TG_ROMAN_PALETTE.opusBrickDark;
  const travertine = TG_ROMAN_PALETTE.travertine;
  const peperino = TG_ROMAN_PALETTE.peperino;
  const marble = ctx.marble || TG_ROMAN_PALETTE.carraraMarble;
  const pompeianRed = TG_ROMAN_PALETTE.pompeianRed;
  const pompeianOchre = TG_ROMAN_PALETTE.pompeianOchre;
  const granite = "#8f8b85";

  // 1. Grounded travertine & herringbone-brick Forum-foot plinth + rear Palatine hillside substruction wall
  const baseH = Math.max(0.85, Math.min(1.4, H * 0.065));
  k.box(
    0,
    0,
    y,
    L - 1.2,
    W - 1.2,
    baseH * 0.72,
    travertine,
    TG_SURF.travertineAshlar
  );
  k.box(
    0,
    0,
    y + baseH * 0.72,
    L - 1.6,
    W - 1.6,
    baseH * 0.28,
    shade(travertine, 1.03),
    TG_SURF.travertineAshlar,
    TG_SURF.brickHerringbone
  );
  const topY = y + baseH;

  // Rear rusticated peperino & brick Palatine cliff retaining wall along -u
  const cliffWallD = Math.min(2.6, L * 0.06);
  const cliffWallU = -L / 2 + 1.6 + cliffWallD / 2;
  const cliffWallH = H * 0.62;
  k.quoinedWallBox(cliffWallU, 0, topY, cliffWallD, W - 2.6, cliffWallH, {
    wallColor: brickDark,
    quoinColor: peperino,
    surf: TG_SURF.rusticAshlar,
    floors: 3,
  });

  // 2. Sector A (+u, -v): The Tall Domitianic Brick Vestibule (Aula Domitiana, ~20 m high)
  const aulaL = L * 0.36;
  const aulaW = W * 0.45;
  const aulaU = L * 0.19;
  const aulaV = -W * 0.22;
  const aulaWallH = H * 0.74;
  const aulaVaultH = Math.max(1.8, H - baseH - aulaWallH);

  k.quoinedWallBox(aulaU, aulaV, topY, aulaL, aulaW, aulaWallH, {
    wallColor: brick,
    quoinColor: travertine,
    dadoColor: pompeianRed,
    surf: makeFacadeSurf(FACADE.temple, aulaWallH / 2, topY, 4.4, true),
    floors: 2,
  });

  // Engaged giant brick relieving arches & imperial statue niche on the outer -v Vicus Tuscus / Juturna flank
  k.arcade(
    aulaU,
    aulaV - aulaW / 2 - 0.14,
    topY + 1.1,
    aulaL * 0.88,
    0.55,
    aulaWallH * 0.76,
    3,
    (aulaL * 0.88 / 3) * 0.64,
    aulaWallH * 0.48,
    brickDark,
    0,
    TG_SURF.opusTestaceum
  );
  k.statue(
    aulaU,
    aulaV - aulaW / 2 - 0.42,
    topY + 1.1,
    Math.min(2.6, aulaWallH * 0.2),
    TG_ROMAN_PALETTE.agedBronze,
    false,
    false
  );

  // Monumental Forum entrance portal (+u face of the Aula) with grey-granite columns & sagging kiln-tile porch
  const porchD = Math.min(3.4, L / 2 - (aulaU + aulaL / 2) - 1.6);
  const porchW = aulaW * 0.62;
  const porchU = aulaU + aulaL / 2 + porchD / 2;
  const porchColH = aulaWallH * 0.56;

  k.box(porchU, aulaV, y, porchD, porchW + 0.6, baseH, travertine, TG_SURF.grandAshlar, TG_SURF.marblePaving);
  for (const sv of [-1, 1]) {
    k.col(
      aulaU + aulaL / 2 + porchD - 0.5,
      aulaV + sv * (porchW * 0.38),
      topY,
      0.44,
      porchColH,
      "corinthian",
      granite
    );
  }
  // Travertine portal architrave, recessed bronze doors & Tiny Glade sagging terracotta porch roof
  k.box(
    porchU,
    aulaV,
    topY + porchColH,
    porchD + 0.3,
    porchW,
    aulaWallH * 0.09,
    travertine,
    TG_SURF.grandAshlar
  );
  k.box(
    aulaU + aulaL / 2 + 0.15,
    aulaV,
    topY + 0.08,
    0.26,
    porchW * 0.44,
    porchColH * 0.84,
    TG_ROMAN_PALETTE.darkTimber,
    TG_SURF.timberGrain
  );
  k.saggingGableRoof(
    porchU,
    aulaV,
    topY + porchColH + aulaWallH * 0.09,
    porchD,
    porchW,
    Math.max(1.2, porchW * 0.18),
    {
      gableWallColor: travertine,
      eaveOverhang: 0.34,
      segments: 2,
      antefixes: true,
    }
  );
  // Forum entrance steps rising to the Aula porch
  const fStairD = Math.max(1.0, L / 2 - (aulaU + aulaL / 2 + porchD) - 0.5);
  for (let i = 0; i < 5; i++) {
    const sh = (baseH * (i + 1)) / 5;
    const run = fStairD * (1 - i / 5);
    k.box(
      aulaU + aulaL / 2 + porchD + fStairD - run / 2,
      aulaV,
      y,
      run,
      porchW * 0.82,
      sh,
      shade(marble, 0.97),
      undefined,
      TG_SURF.marblePaving
    );
  }

  // Barrel-vaulted clerestory crown & kiln-tile saddle roof over the Tall Domitianic Vestibule
  k.box(
    aulaU,
    aulaV,
    topY + aulaWallH - 0.4,
    aulaL + 0.6,
    aulaW + 0.6,
    0.45,
    travertine,
    TG_SURF.travertineAshlar
  );
  k.vault(
    aulaU,
    aulaV,
    topY + aulaWallH,
    aulaL - 0.4,
    aulaW - 0.6,
    aulaVaultH,
    mix(brick, k.pickKilnTile(), 0.52),
    0,
    TG_SURF.terracottaRoof,
    12
  );

  // 3. Sector B (-u, -v): Quadriporticus Atrium & Tablinum Presbytery (6th-c. Santa Maria Antiqua)
  const courtL = L * 0.24;
  const courtU = aulaU - aulaL / 2 - courtL / 2 + 0.2;
  const courtWingD = Math.max(2.2, aulaW * 0.22);
  const courtH = H * 0.42;

  // Open central quadriporticus atrium pavement & sunken cerulean impluvium basin (echoing Lacus Juturnae)
  const openU = Math.max(2.4, courtL - courtWingD * 1.4);
  const openV = Math.max(2.4, aulaW - courtWingD * 2);
  k.box(courtU, aulaV, topY, openU, openV, 0.18, marble, undefined, TG_SURF.opusSectileSquare);
  k.box(courtU, aulaV, topY + 0.18, openU * 0.56, openV * 0.54, 0.34, travertine, TG_SURF.travertineAshlar);
  k.box(courtU, aulaV, topY + 0.24, openU * 0.46, openV * 0.44, 0.32, TG_ROMAN_PALETTE.ceruleanWater);

  // Four grey-granite corner columns round the impluvium + brick arcade ranges with sagging kiln roofs
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      k.col(
        courtU + su * (openU * 0.38),
        aulaV + sv * (openV * 0.38),
        topY + 0.18,
        0.32,
        courtH * 0.84,
        "corinthian",
        granite,
        pompeianRed
      );
    }
  }
  for (const sv of [-1, 1]) {
    const wv = aulaV + sv * (aulaW / 2 - courtWingD / 2);
    k.arcade(
      courtU,
      wv,
      topY,
      courtL,
      courtWingD,
      courtH,
      3,
      (courtL / 3) * 0.58,
      courtH * 0.58,
      brick,
      0,
      TG_SURF.opusTestaceum
    );
    k.saggingGableRoof(courtU, wv, topY + courtH, courtL - 0.2, courtWingD, courtWingD * 0.38, {
      gableWallColor: brick,
      eaveOverhang: 0.28,
      segments: 2,
    });
  }

  // Rear Tablinum / Nave & Presbytery of Santa Maria Antiqua backing into the Palatine substruction
  const smaBackEdge = cliffWallU + cliffWallD / 2;
  const smaFrontEdge = courtU - courtL / 2 + 0.3;
  const smaL = Math.max(4.0, smaFrontEdge - smaBackEdge);
  const smaU = (smaBackEdge + smaFrontEdge) / 2;
  const smaH = H * 0.58;

  k.quoinedWallBox(smaU, aulaV, topY, smaL, aulaW * 0.94, smaH, {
    wallColor: mix(brick, TG_ROMAN_PALETTE.limewashOchre, 0.22),
    quoinColor: travertine,
    dadoColor: pompeianOchre,
    surf: makeFacadeSurf(FACADE.domus, smaH / 2, topY, 3.6, true),
    floors: 2,
  });
  k.saggingGableRoof(smaU, aulaV, topY + smaH, smaL, aulaW * 0.92, Math.max(1.8, aulaW * 0.17), {
    gableWallColor: brick,
    eaveOverhang: 0.36,
    segments: 2,
    antefixes: true,
  });

  // Semicircular 6th-century brick presbytery apse & bell-roofed sanctuary lantern at Santa Maria Antiqua's rear
  const smaApseR = Math.min(2.8, aulaW * 0.22);
  k.cyl(smaBackEdge - 0.2, aulaV, topY, smaApseR, smaH * 0.78, brickDark, 16, undefined, TG_SURF.opusTestaceum);
  k.bellConicalRoof(
    smaBackEdge - 0.2,
    aulaV,
    topY + smaH * 0.78,
    smaApseR * 1.06,
    smaApseR * 0.85,
    k.pickKilnTile(),
    TG_SURF.terracottaRoof,
    16,
    TG_ROMAN_PALETTE.agedBronze
  );
  // Small 6th-century Christian sanctuary lantern turret on the Santa Maria Antiqua ridge
  const lanternR = Math.min(1.5, smaL * 0.16);
  const lanternBaseY = topY + smaH + Math.max(1.8, aulaW * 0.17) - 0.35;
  k.cyl(smaU, aulaV, lanternBaseY, lanternR, 2.2, brick, 12, undefined, TG_SURF.opusTestaceum);
  k.bellConicalRoof(
    smaU,
    aulaV,
    lanternBaseY + 2.2,
    lanternR * 1.12,
    1.75,
    k.pickKilnTile(),
    TG_SURF.terracottaRoof,
    12,
    TG_ROMAN_PALETTE.giltBronze
  );

  // 4. Sector C (+v half): The Covered Zig-Zag Imperial Ramp (Rampa Imperiale) climbing to the Palatine
  const rampTotalW = W * 0.42;
  const rampCenterV = W * 0.23;
  const rampSpanL = L * 0.78;
  const rampCenterU = -L * 0.02;
  const laneW = (rampTotalW - 1.0) / 2;
  const innerLaneV = rampCenterV - laneW / 2 - 0.25;
  const outerLaneV = rampCenterV + laneW / 2 + 0.25;

  // Heavy central brick spine wall dividing the ascending & returning switchback corridors
  k.box(
    rampCenterU,
    rampCenterV,
    topY,
    rampSpanL * 0.82,
    1.1,
    H * 0.76,
    brickDark,
    TG_SURF.opusTestaceum
  );

  // Four ascending switchback ramp flights (2 on outer +v lane, 2 higher flights on inner Palatine lane)
  const flightL = rampSpanL * 0.72;
  const subSteps = 3;
  const subL = flightL / subSteps;

  const flights: { laneV: number; dirU: number; h0: number; h1: number; outerWindows: boolean }[] = [
    // Flight 1 (outer lane): climbs from +u Forum gate up toward -u landing 1
    { laneV: outerLaneV, dirU: -1, h0: H * 0.32, h1: H * 0.48, outerWindows: true },
    // Flight 2 (inner lane): climbs back from -u landing 1 toward +u landing 2
    { laneV: innerLaneV, dirU: 1, h0: H * 0.48, h1: H * 0.64, outerWindows: false },
    // Flight 3 (outer lane upper gallery): climbs from +u landing 2 toward -u landing 3
    { laneV: outerLaneV, dirU: -1, h0: H * 0.60, h1: H * 0.76, outerWindows: true },
    // Flight 4 (inner lane summit gallery): climbs to Clivus Victoriae / Domus Tiberiana exit at H * 0.88
    { laneV: innerLaneV, dirU: 1, h0: H * 0.74, h1: H * 0.88, outerWindows: false },
  ];

  for (let fIdx = 0; fIdx < flights.length; fIdx++) {
    const fl = flights[fIdx];
    for (let sIdx = 0; sIdx < subSteps; sIdx++) {
      const t = (sIdx + 0.5) / subSteps;
      const su = rampCenterU + fl.dirU * ((t - 0.5) * flightL);
      const wallTop = fl.h0 + (fl.h1 - fl.h0) * t;
      // Ground the lower two flights (outer lane Flight 1 & inner lane Flight 2) solidly down to topY
      const segBase = fIdx < 2 ? 0 : Math.max(0, fl.h0 - H * 0.26);
      const segH = Math.max(2.2, wallTop - segBase);

      if (fl.outerWindows) {
        k.arcade(
          su,
          fl.laneV,
          topY + segBase,
          subL + 0.15,
          laneW,
          segH,
          2,
          (subL / 2) * 0.56,
          segH * 0.52,
          shade(brick, 0.97 + sIdx * 0.02),
          0,
          TG_SURF.opusTestaceum
        );
      } else {
        k.box(
          su,
          fl.laneV,
          topY + segBase,
          subL + 0.15,
          laneW,
          segH,
          shade(brick, 0.95 + sIdx * 0.02),
          TG_SURF.opusTestaceum
        );
      }

      // Inclined stepped barrel-vault extrados capped with kiln terracotta tiles over each ramp segment
      k.vault(
        su,
        fl.laneV,
        topY + wallTop,
        subL + 0.25,
        laneW + 0.25,
        Math.max(0.95, laneW * 0.22),
        mix(brick, k.pickKilnTile(), 0.58),
        0,
        TG_SURF.terracottaRoof,
        8
      );
    }
  }

  // East (+u, lower) and West (-u, upper Palatine) Hairpin Turning Landing Towers of the Rampa Imperiale
  const landingD = rampSpanL * 0.16;
  for (const endSign of [-1, 1]) {
    const lu = rampCenterU + endSign * (flightL / 2 + landingD / 2 - 0.2);
    const towerH = endSign < 0 ? H * 0.84 : H * 0.68;

    k.quoinedWallBox(lu, rampCenterV, topY, landingD, rampTotalW, towerH, {
      wallColor: brick,
      quoinColor: travertine,
      dadoColor: endSign > 0 ? pompeianRed : undefined,
      surf: makeFacadeSurf(FACADE.townhouse, towerH / 3, topY, 3.2, true),
      floors: 3,
    });

    // Arched loggia lighting the hairpin litter-turning platform
    k.arcade(
      lu,
      rampCenterV + rampTotalW / 2 + 0.1,
      topY + towerH * 0.58,
      landingD * 0.84,
      0.55,
      towerH * 0.34,
      2,
      (landingD * 0.84 / 2) * 0.58,
      towerH * 0.18,
      travertine,
      0,
      TG_SURF.travertineAshlar
    );

    // Sagging 6-swatch kiln terracotta roof over each hairpin turning pavilion
    k.saggingGableRoof(
      lu,
      rampCenterV,
      topY + towerH,
      rampTotalW - 0.3,
      landingD,
      Math.max(1.4, landingD * 0.34),
      {
        gableWallColor: brick,
        turn: Math.PI / 2,
        eaveOverhang: 0.32,
        segments: 2,
        antefixes: true,
      }
    );
  }

  // Cantilevered Praetorian watch-gallery maenianum on the +v ramp face (strictly inside W/2)
  const balDepth = Math.min(1.2, Math.max(0.75, (W / 2 - (rampCenterV + rampTotalW / 2) - 0.35)));
  if (balDepth >= 0.75) {
    k.maenianum(
      rampCenterU + flightL * 0.18,
      rampCenterV + rampTotalW / 2 + balDepth / 2,
      topY + H * 0.44,
      Math.min(5.2, subL * 0.75),
      balDepth,
      0
    );
  }

  // 5. Cozy Tiny Glade Storytelling: Palatine umbrella stone pine in travertine planter, cypress, Hedera ivy & moss
  const pineU = Math.min(L / 2 - 3.6, aulaU + aulaL / 2 + 1.5);
  const pineV = -W * 0.01;
  const pineH = Math.min(8.2, Math.min(L, W) * 0.22);
  k.box(pineU, pineV, topY, 2.2, 2.2, 0.42, travertine, TG_SURF.travertineAshlar, TG_SURF.mossVelvet, 0, true);
  k.stonePine(pineU, pineV, topY + 0.4, pineH);

  k.cypress(
    Math.min(L / 2 - 2.2, aulaU + aulaL / 2 + 1.8),
    Math.min(W / 2 - 2.2, rampCenterV + rampTotalW * 0.34),
    topY,
    Math.min(8.6, H * 0.43)
  );

  k.climbingIvy(aulaU - aulaL * 0.22, aulaV - aulaW / 2 - 0.2, y + 0.35, aulaWallH * 0.65, -Math.PI / 2);
  k.climbingIvy(rampCenterU - flightL * 0.2, outerLaneV + laneW / 2 + 0.18, y + 0.35, H * 0.54, Math.PI / 2);
  k.climbingIvy(cliffWallU - cliffWallD / 2 - 0.1, aulaV, y + 0.35, cliffWallH * 0.75, Math.PI);

  k.mossCushions(courtU, aulaV + openV * 0.28, topY + 0.24, openU * 0.42, 0.75, 4, 0.34);
  k.mossCushions(aulaU, aulaV - aulaW / 2 - 0.4, y + 0.08, aulaL * 0.45, 0.7, 5, 0.36);

  return k.out;
}

// ---------------------------------------------------------------------------
// Exported Rome Monument Shard m12
// ---------------------------------------------------------------------------
export const MONUMENT_SHARD_M12: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a-basilica-maxentius",
      title: "Basilica of Maxentius and Constantine",
      latinName: "Basilica Maxentii et Constantini (Basilica Nova)",
      category: "monument",
      culture: "roman",
      eraSpan: [313, 2100],
      landmarkIds: ["a-basilica-maxentius"],
      dimensionsM: [100, 65, 35],
      materials: [
        "Opus testaceum brick-faced Roman concrete",
        "Travertine ashlar quoins and stringcourses",
        "Proconnesian fluted white marble Corinthian columns",
        "Imperial red porphyry & green Cipollino columns",
        "Gilt-bronze and kiln-fired terracotta vault tiles",
      ],
      tinyGladeDetails: [
        "Three monumental transverse coffered barrel-vault bays per side aisle with travertine archivolts",
        "35 m groin-vaulted central clerestory nave braced by eight battered brick flying buttresses",
        "West apse housing the colossal acrolithic seated statue of Constantine",
        "Constantinian south Via Sacra tetrastyle porphyry porch and north tribunal apse",
        "East Velia chalcidicum narthex with sagging 6-swatch kiln roof, bell-roofed stair turrets, moss & Hedera ivy",
      ],
      historicalSources: [
        "LTUR I.170-173 (F. Coarelli, Basilica Constantiniana / Basilica Nova)",
        "Platner-Ashby (1929), Topographical Dictionary of Ancient Rome, pp. 76-78",
        "Claridge Rome (2nd ed., 2010), pp. 115-119",
        "Lanciani FUR pl. 29; Aurelius Victor, De Caesaribus 40.26",
      ],
      districtTag: "Velia / Forum Romanum",
      audit: {
        passed: true,
        auditedBy: "critic-c02",
        vertexCount: 30182,
        triangleCount: 13606,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes:
          "Verified 3-bay coffered transverse side-aisle vaults, 35m groin-vaulted nave with battered flying buttresses, Constantine's west apse colossus, Via Sacra porphyry porch, and east narthex turrets. Tightened Velia platform length strictly within [-L/2..+L/2].",
      },
    },
    build: buildBasilicaMaxentius,
  },
  {
    meta: {
      id: "monument:rome:a-temple-venus-roma",
      title: "Temple of Venus and Roma",
      latinName: "Templum Veneris et Romae",
      category: "monument",
      culture: "roman",
      eraSpan: [135, 2100],
      landmarkIds: ["a-temple-venus-roma"],
      dimensionsM: [110, 53, 31],
      materials: [
        "Proconnesian white marble decastyle Corinthian peristyle and ashlar cellae",
        "Grey Egyptian granite (granito del Foro) lateral precinct markers",
        "Imperial red porphyry in-antis columns and Maxentian coffered brick apses",
        "Giallo Antico portal frames and gilt-bronze / kiln terracotta roof tiles",
      ],
      tinyGladeDetails: [
        "Greek-style stepped marble crepidoma with twin East (Colosseum) and West (Forum) ceremonial approaches",
        "10 x 20 Corinthian pseudodipteral peristyle with zero corner-column duplication",
        "Twin back-to-back cellae (Venus Felix & Roma Aeterna) with Maxentian tangent coffered apses and porphyry columns",
        "5-span sagging gilt-kissed kiln terracotta roof with antefixes, sculpted marble pediments & twin apex quadrigae",
        "Sacred cypresses at the four stylobate corners, bronze parotid tripods, moss cushions & climbing ivy",
      ],
      historicalSources: [
        "Cassius Dio 69.4.1-5 (Hadrian's design & Apollodorus of Damascus)",
        "LTUR V.121-123 (A. Cassatella, Venus et Roma, Aedes, Templum)",
        "Platner-Ashby (1929), pp. 552-554; Claridge Rome (2010), pp. 119-122",
        "Lanciani FUR pl. 29; Ammianus Marcellinus 16.10.14",
      ],
      districtTag: "Velia",
      audit: {
        passed: true,
        auditedBy: "critic-c02",
        vertexCount: 28258,
        triangleCount: 13882,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes:
          "Verified 10x20 Hadrianic decastyle peristyle (zero corner duplication), twin East/West apex quadrigae, strict TS, grounding, and 110x53x31m bounds. Oriented tangent Maxentian apses cleanly toward their respective portals and added flank porphyry aedicula niches.",
      },
    },
    build: buildTempleVenusRoma,
  },
  {
    meta: {
      id: "monument:rome:a-domitianic-hall",
      title: "Domitianic Ramp and Vestibule (later Santa Maria Antiqua)",
      latinName: "Aula Domitiana et Rampa Imperiale (Sancta Maria Antiqua)",
      category: "monument",
      culture: "roman",
      eraSpan: [90, 550],
      landmarkIds: ["a-domitianic-hall"],
      dimensionsM: [45, 33, 20],
      materials: [
        "Flavian opus testaceum brick masonry",
        "Travertine corner quoins, portals, and relieving-arch imposts",
        "Rusticated peperino Palatine cliff substruction",
        "Grey granite quadriporticus columns and Pompeian red/ochre frescoed dados",
        "6-swatch kiln terracotta sagging roofs and stepped ramp barrel vaults",
      ],
      tinyGladeDetails: [
        "20 m Flavian brick vestibule (Aula Domitiana) with granite-columned Forum porch and barrel-vaulted clerestory",
        "Quadriporticus atrium with sunken cerulean impluvium basin leading to the Santa Maria Antiqua tablinum, apse & belfry lantern",
        "Four-stage ascending zig-zag covered Imperial Ramp (Rampa Imperiale) with raking arched windows, stepped vaults & hairpin towers",
        "Cantilevered oak Praetorian watch-balcony (maenianum), Palatine umbrella stone pine, Hedera ivy & Juturna-side moss cushions",
      ],
      historicalSources: [
        "Platner-Ashby (1929), pp. 191-194, 329 (Domus Augustiana / S. Maria Antiqua)",
        "LTUR I.144-146 & III.214-217 (H. Hurst / F. Guidobaldi, Domus Tiberiana & S. Maria Antiqua)",
        "Claridge Rome (2010), pp. 112-115; Lanciani FUR pl. 29",
        "Vitruvius, De Architectura 2.8 (latericium / imperial brick masonry proportions)",
      ],
      districtTag: "Forum Romanum / Palatine",
      audit: {
        passed: true,
        auditedBy: "critic-c02",
        vertexCount: 20625,
        triangleCount: 9923,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Verified Aula Domitiana, Santa Maria Antiqua quadriporticus/impluvium/apse, Rampa Imperiale hairpin towers, strict TS, and 45x33x20m bounds. Grounded lower Flights 1 & 2 of the Imperial Ramp solidly down to topY to eliminate floating ramp corridors.",
      },
    },
    build: buildDomitianicHall,
  },
];
