// Rome Monument Shard m23 — Regio XIII Aventinus & Tiber Emporium Megastructures
// Bespoke Tiny Glade 3D blueprints for:
//   1. Baths of Decius (`a2-thermae-decianae`, AD 252, Palladio's Aventine imperial bath plan & 4th-c. prefect statuary)
//   2. Basilica of Santa Sabina (`a2-santa-sabina`, AD 422-432, 24 fluted marble spolia columns, selenite clerestory & cypress doors)
//   3. Emporium (`a2-emporium`, 193/174 BCE, Tiber travertine mooring corbels, diagonal cordonate ramps, Marmorata depot & cranes)
//   4. Porticus Aemilia (`a2-porticus-aemilia`, 193/174 BCE, 50 transverse concrete barrel vaults across 4 stepped tufa tiers)

import {
  makeFacadeSurf,
  TG_ROMAN_PALETTE,
  TG_SURF,
  TgCityKit,
} from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { FACADE, mix, shade, type Solid } from "@/worlds/cities/engine/solids";

// ---------------------------------------------------------------------------
// 1. Baths of Decius (Thermae Decianae) — `a2-thermae-decianae` (70m × 35m × 18m)
// ---------------------------------------------------------------------------

function buildThermaeDecianae(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(20, ctx.p.L);
  const W = Math.max(14, ctx.p.W);
  const H = Math.max(8, ctx.p.H);
  const y = ctx.p.y;

  const brick = TG_ROMAN_PALETTE.opusBrick;
  const brickDark = TG_ROMAN_PALETTE.opusBrickDark;
  const brickWarm = mix(brick, TG_ROMAN_PALETTE.limewashApricot, 0.2);
  const trav = TG_ROMAN_PALETTE.travertine;
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const cipollino = TG_ROMAN_PALETTE.cipollino;
  const porphyry = TG_ROMAN_PALETTE.porphyry;

  // 1. Terraced Aventine podium grounded at y with opus sectile esplanade
  const podH = Math.min(1.15, H * 0.065);
  k.box(
    0,
    0,
    y,
    L - 0.5,
    W - 0.5,
    podH * 0.46,
    shade(trav, 0.94),
    TG_SURF.travertineAshlar,
    TG_SURF.travertineAshlar
  );
  k.box(
    0,
    0,
    y + podH * 0.46,
    L - 1.3,
    W - 1.3,
    podH * 0.54,
    trav,
    TG_SURF.grandAshlar,
    TG_SURF.opusSectileSquare
  );
  const topY = y + podH;

  // Monumental forecourt stairs on +v (Aventine plateau approach) flanked by travertine parotids
  const stairW = Math.min(14, L * 0.22);
  const stairD = Math.min(2.2, W * 0.065);
  const stairSteps = 5;
  for (let i = 0; i < stairSteps; i++) {
    const frac = (i + 1) / stairSteps;
    const run = stairD * (1 - i / stairSteps);
    k.box(
      0,
      W / 2 - 0.35 - run / 2,
      y,
      stairW,
      Math.max(0.32, run),
      podH * frac,
      shade(marble, 0.97),
      TG_SURF.travertineAshlar,
      TG_SURF.marblePaving
    );
  }
  for (const su of [-1, 1]) {
    const cheekU = su * (stairW / 2 + 0.65);
    k.box(
      cheekU,
      W / 2 - 0.35 - stairD / 2,
      y,
      1.1,
      stairD + 0.3,
      podH + 0.38,
      trav,
      TG_SURF.grandAshlar,
      TG_SURF.marblePaving
    );
  }

  // Semicircular brick precinct exedrae on ±u flanks (Palladio's Aventine bath perimeter)
  const exedraRx = Math.min(3.8, L * 0.055);
  const exedraRz = Math.min(5.8, W * 0.17);
  const perimH = Math.max(2.6, H * 0.24);
  for (const su of [-1, 1]) {
    const eu = su * (L / 2 - exedraRx - 0.85);
    const a0 = su > 0 ? -Math.PI / 2 : Math.PI / 2;
    const a1 = su > 0 ? Math.PI / 2 : Math.PI * 1.5;
    k.ring(eu, W * 0.14, topY, exedraRx, exedraRz, 0.95, perimH, brickDark, {
      a0,
      a1,
      seg: 20,
      surf: TG_SURF.opusTestaceum,
      top: TG_SURF.travertineAshlar,
    });
    k.ring(
      eu,
      W * 0.14,
      topY + perimH,
      exedraRx + 0.22,
      exedraRz + 0.22,
      1.25,
      0.32,
      trav,
      { a0, a1, seg: 20, surf: TG_SURF.travertineAshlar, detail: true }
    );
    // 4th-century Urban Prefect bronze honorific statue inside each semicircular exedra
    k.statue(
      eu - su * (exedraRx * 0.35),
      W * 0.14,
      topY,
      Math.min(2.8, perimH * 0.68),
      TG_ROMAN_PALETTE.agedBronze,
      false,
      true
    );
  }

  // 2. Open-Air Natatio Swimming Pool & Twin Palaestra Colonnades (+v terrace)
  const natW = L * 0.28;
  const natD = W * 0.18;
  const natV = W * 0.26;
  // Travertine coping & cerulean cold pool
  k.box(
    0,
    natV,
    topY,
    natW + 1.4,
    natD + 1.4,
    0.46,
    trav,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );
  k.box(
    0,
    natV,
    topY + 0.46,
    natW,
    natD,
    0.16,
    TG_ROMAN_PALETTE.ceruleanWater
  );

  // Sculptural Natatio Nymphaeum Screen along +v edge with Cipollino columns & Prefect marble statues
  const screenV = W / 2 - 2.3;
  const screenW = natW + 3.6;
  const screenH = Math.max(3.6, H * 0.32);
  k.arcade(
    0,
    screenV,
    topY,
    screenW,
    1.25,
    screenH,
    5,
    (screenW / 5) * 0.56,
    screenH * 0.62,
    brickWarm,
    0,
    TG_SURF.opusTestaceum
  );
  k.box(
    0,
    screenV,
    topY + screenH,
    screenW + 0.5,
    1.55,
    0.38,
    trav,
    TG_SURF.travertineAshlar
  );
  k.colRow(
    -screenW * 0.44,
    screenV - 0.78,
    screenW * 0.44,
    screenV - 0.78,
    6,
    topY,
    screenH * 0.92,
    0.28,
    "corinthian",
    cipollino
  );
  for (const du of [-screenW * 0.3, 0, screenW * 0.3]) {
    k.statue(
      du,
      screenV - 0.45,
      topY + 0.12,
      Math.min(2.3, screenH * 0.46),
      du === 0 ? TG_ROMAN_PALETTE.giltBronze : marble,
      false,
      true
    );
  }

  // Twin Palaestra Exercise Courts & Tuscan Porticoes flanking the Natatio
  const palW = L * 0.21;
  const palD = W * 0.22;
  const portColH = Math.max(2.9, H * 0.24);
  for (const su of [-1, 1]) {
    const pu = su * (L * 0.31);
    const pv = W * 0.25;
    k.box(
      pu,
      pv,
      topY,
      palW,
      palD,
      0.14,
      "#dcc89e",
      undefined,
      TG_SURF.brickHerringbone
    );
    const portV = W / 2 - 2.15;
    k.box(
      pu,
      portV + 0.55,
      topY,
      palW + 0.8,
      0.85,
      portColH + 0.4,
      brick,
      TG_SURF.opusTestaceum
    );
    k.colRow(
      pu - palW * 0.44,
      portV - 0.85,
      pu + palW * 0.44,
      portV - 0.85,
      5,
      topY,
      portColH,
      0.24,
      "tuscan",
      trav,
      TG_ROMAN_PALETTE.pompeianRed
    );
    k.saggingGableRoof(
      pu,
      portV - 0.15,
      topY + portColH + 0.25,
      palW + 0.6,
      2.3,
      0.82,
      {
        gableWallColor: brick,
        eaveOverhang: 0.28,
        segments: 2,
        antefixes: true,
      }
    );
  }

  // 3. Soaring Central Frigidarium Hall (3 Cross-Groin Vaulted Bays, ~18m height)
  const frigW = L * 0.42;
  const frigD = W * 0.31;
  const frigV = -W * 0.02;
  const frigLowerH = H * 0.5;
  const frigWallH = H * 0.76 - podH;

  k.quoinedWallBox(0, frigV, topY, frigW, frigD, frigWallH, {
    wallColor: brick,
    quoinColor: trav,
    dadoColor: TG_ROMAN_PALETTE.pompeianRed,
    surf: TG_SURF.opusTestaceum,
    floors: 2,
  });

  // Tripartite Diocletianic clerestory lunette arcades along +v and -v faces of Frigidarium
  const clereY = topY + frigLowerH;
  const clereH = Math.max(1.8, frigWallH - frigLowerH - 0.3);
  const clereAw = Math.min((frigW * 0.9 * 0.62) / 3, Math.max(0.9, (clereH - 0.7) * 1.3));
  const clereAh = Math.max(0.4, Math.min(clereH * 0.55, clereH - clereAw / 2 - 0.35));
  for (const sv of [-1, 1]) {
    const cv = frigV + sv * (frigD / 2 + 0.14);
    k.arcade(
      0,
      cv,
      clereY,
      frigW * 0.9,
      0.58,
      clereH,
      3,
      clereAw,
      clereAh,
      shade(brickWarm, 1.04),
      0,
      TG_SURF.opusTestaceum
    );
    // 4 Giant Corinthian Cipollino & Porphyry columns supporting vault resauts
    k.colRow(
      -frigW * 0.38,
      frigV + sv * (frigD / 2 + 0.42),
      frigW * 0.38,
      frigV + sv * (frigD / 2 + 0.42),
      4,
      topY,
      frigLowerH - 0.2,
      0.42,
      "corinthian",
      sv > 0 ? cipollino : porphyry
    );
  }

  // Projecting travertine entablature cornice around Frigidarium crown
  const frigTopY = topY + frigWallH;
  k.box(
    0,
    frigV,
    frigTopY - 0.38,
    frigW + 0.9,
    frigD + 0.9,
    0.44,
    trav,
    TG_SURF.travertineAshlar
  );

  // Three monumental transverse cross-groin vaults + longitudinal spine vault
  const vaultRise = Math.max(1.6, H - (frigTopY - y));
  const baySpan = frigW / 3;
  for (let i = 0; i < 3; i++) {
    const bu = (i - 1) * baySpan;
    const tileC = mix(k.pickKilnTile(), brick, 0.25);
    k.vault(
      bu,
      frigV,
      frigTopY,
      frigD + 0.5,
      baySpan * 0.94,
      vaultRise,
      tileC,
      Math.PI / 2,
      TG_SURF.terracottaRoof,
      10
    );
  }
  k.vault(
    0,
    frigV,
    frigTopY,
    frigW + 0.3,
    frigD * 0.76,
    vaultRise * 0.94,
    k.pickKilnTile(),
    0,
    TG_SURF.terracottaRoof,
    10
  );

  // Four corner cold-plunge Piscinae apses projecting from the Frigidarium
  const piscW = frigW * 0.2;
  const piscD = W * 0.085;
  const piscH = frigLowerH * 0.72;
  for (const su of [-1, 1]) {
    const pu = su * (frigW * 0.36);
    const pv = frigV + frigD / 2 + piscD / 2;
    k.quoinedWallBox(pu, pv, topY, piscW, piscD, piscH, {
      wallColor: brickWarm,
      quoinColor: trav,
      surf: TG_SURF.opusTestaceum,
      floors: 1,
    });
    k.saggingGableRoof(pu, pv, topY + piscH, piscW, piscD, 0.95, {
      gableWallColor: brickWarm,
      eaveOverhang: 0.24,
      segments: 1,
    });
  }

  // 4. Tepidarium & Sun-Bathed Stepped-Domed Caldarium Rotunda (-v sunny southwest flank)
  const tepW = frigW * 0.46;
  const tepD = W * 0.14;
  const tepV = frigV - frigD / 2 - tepD * 0.42;
  const tepH = frigWallH * 0.74;
  k.quoinedWallBox(0, tepV, topY, tepW, tepD, tepH, {
    wallColor: brickDark,
    quoinColor: trav,
    surf: TG_SURF.opusTestaceum,
    floors: 1,
  });
  k.vault(
    0,
    tepV,
    topY + tepH,
    tepW,
    tepD + 0.3,
    H * 0.12,
    k.pickKilnTile(),
    0,
    TG_SURF.terracottaRoof,
    8
  );

  // Projecting Circular Caldarium Drum with Southwest Solar Thermal Windows & Stepped Lead Dome
  const caldR = Math.min(L * 0.095, W * 0.155);
  const caldV = Math.max(-W / 2 + caldR + 1.05, tepV - tepD * 0.48 - caldR * 0.45);
  const caldDrumH = H * 0.56;
  k.cyl(
    0,
    caldV,
    topY,
    caldR,
    caldDrumH,
    brick,
    24,
    undefined,
    TG_SURF.opusTestaceum
  );
  k.ellipseArcadeTier(
    0,
    caldV,
    topY + caldDrumH * 0.34,
    caldR + 0.12,
    caldR + 0.12,
    caldDrumH * 0.56,
    7,
    0.55,
    brickWarm,
    {
      a0: Math.PI * 1.12,
      a1: Math.PI * 1.88,
      archW: 0.58,
      archH: 0.62,
      order: "corinthian",
      colColor: trav,
      surf: TG_SURF.opusTestaceum,
    }
  );
  k.ring(
    0,
    caldV,
    topY + caldDrumH - 0.25,
    caldR + 0.35,
    caldR + 0.35,
    0.75,
    0.38,
    trav,
    { seg: 24, surf: TG_SURF.travertineAshlar }
  );
  k.steppedDome(0, caldV, topY + caldDrumH + 0.1, caldR * 0.98, H * 0.26, {
    stepCount: 4,
    domeColor: TG_ROMAN_PALETTE.leadDome,
    stepColor: trav,
    oculusRadius: Math.max(0.55, caldR * 0.18),
    seg: 24,
  });

  // Twin Octagonal Sudatoria / Laconicum Sweating Chambers with Bell-Flared Conical Roofs & Praefurnium Flues
  const lacR = Math.min(3.4, caldR * 0.58);
  const lacH = caldDrumH * 0.82;
  for (const su of [-1, 1]) {
    const lu = su * (caldR + lacR + 1.2);
    const lv = caldV + lacR * 0.22;
    k.cyl(lu, lv, topY, lacR, lacH, brickDark, 8, undefined, TG_SURF.opusTestaceum);
    k.ring(lu, lv, topY + lacH - 0.22, lacR + 0.2, lacR + 0.2, 0.5, 0.26, trav, {
      seg: 8,
      surf: TG_SURF.travertineAshlar,
    });
    k.bellConicalRoof(
      lu,
      lv,
      topY + lacH,
      lacR * 1.04,
      H * 0.19,
      k.pickKilnTile(),
      TG_SURF.terracottaRoof,
      12,
      TG_ROMAN_PALETTE.giltBronze
    );
    // Brick hypocaust praefurnium flue chimney stack
    k.box(
      lu + su * (lacR * 0.72),
      lv - lacR * 0.52,
      topY,
      0.85,
      0.85,
      lacH + H * 0.14,
      brickDark,
      TG_SURF.opusTestaceum,
      TG_SURF.travertineAshlar,
      0,
      true
    );
    k.box(
      lu + su * (lacR * 0.72),
      lv - lacR * 0.52,
      topY + lacH + H * 0.14,
      1.05,
      1.05,
      0.24,
      trav,
      TG_SURF.travertineAshlar,
      undefined,
      0,
      true
    );
  }

  // 5. Symmetric Apodyteria & Lecture Hall Wings (±u ends) with Sagging 6-Swatch Kiln Roofs
  const wingW = L * 0.21;
  const wingD = W * 0.36;
  const wingH = H * 0.5;
  for (const su of [-1, 1]) {
    const wu = su * (frigW / 2 + wingW / 2 - 0.3);
    const wv = -W * 0.08;
    k.quoinedWallBox(wu, wv, topY, wingW, wingD, wingH, {
      wallColor: brick,
      quoinColor: trav,
      dadoColor: TG_ROMAN_PALETTE.pompeianOchre,
      surf: makeFacadeSurf(FACADE.temple, wingH * 0.5, topY, 3.8, true),
      floors: 2,
    });
    k.saggingGableRoof(wu, wv, topY + wingH, wingW, wingD, H * 0.16, {
      gableWallColor: brick,
      eaveOverhang: 0.34,
      segments: 2,
      antefixes: true,
    });
    // Outer wing arcade loggia facing -v Aventine garden
    const loggiaV = wv - wingD / 2 - 0.55;
    const loggiaH = wingH * 0.52;
    const loggiaAw = Math.min((wingW * 0.88 * 0.58) / 3, Math.max(0.8, (loggiaH - 0.65) * 1.25));
    const loggiaAh = Math.max(0.4, Math.min(loggiaH * 0.62, loggiaH - loggiaAw / 2 - 0.34));
    k.arcade(
      wu,
      loggiaV,
      topY,
      wingW * 0.88,
      0.9,
      loggiaH,
      3,
      loggiaAw,
      loggiaAh,
      trav,
      0,
      TG_SURF.travertineAshlar
    );
  }

  // 6. Cozy Tiny Glade Aventine Details: Moss Cushions, Climbing Ivy & Precinct Cypresses
  k.mossCushions(0, natV + natD / 2 + 0.35, topY + 0.48, natW * 0.75, 0.5, 5, 0.34);
  k.mossCushions(0, caldV - caldR - 0.28, topY + 0.06, caldR * 0.9, 0.35, 4, 0.34);
  for (const su of [-1, 1]) {
    const wu = su * (frigW / 2 + wingW / 2 - 0.3);
    k.mossCushions(wu, -W * 0.08 + wingD / 2, topY + wingH + 0.08, wingW * 0.6, 0.5, 4, 0.32);
    k.climbingIvy(
      wu + su * (wingW / 2 + 0.06),
      -W * 0.08,
      topY + 0.1,
      wingH * 0.82,
      su > 0 ? 0 : Math.PI
    );
    const cypH = Math.min(9.5, H * 0.56);
    const cypU = su * (L / 2 - 2.4);
    const cypV = -W / 2 + 2.4;
    k.cypress(cypU, cypV, topY, cypH);
  }

  return k.out;
}

// ---------------------------------------------------------------------------
// 2. Santa Sabina (Titulus Sabinae) — `a2-santa-sabina` (62.5m × 36m × 20m)
// ---------------------------------------------------------------------------

function buildSantaSabina(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(22, ctx.p.L);
  const W = Math.max(14, ctx.p.W);
  const H = Math.max(9, ctx.p.H);
  const y = ctx.p.y;

  // Early 5th-century AD reused Roman golden-rose brick & Proconnesian spolia marble
  const brick = mix(TG_ROMAN_PALETTE.opusBrick, TG_ROMAN_PALETTE.anisTufa, 0.24);
  const brickShade = shade(brick, 0.92);
  const trav = TG_ROMAN_PALETTE.travertine;
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const selenite = "#e3ddd0";
  const cypressWood = "#6d4b2f";

  // 1. Basilican Stepped Stylobate grounded at y (+u = Narthex/Entrance, -u = Semicircular Apse)
  const baseH = Math.min(0.76, H * 0.04);
  k.box(
    0,
    0,
    y,
    L - 0.5,
    W - 0.5,
    baseH * 0.5,
    shade(trav, 0.95),
    TG_SURF.travertineAshlar,
    TG_SURF.travertineAshlar
  );
  k.box(
    0,
    0,
    y + baseH * 0.5,
    L - 1.2,
    W - 1.2,
    baseH * 0.5,
    trav,
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );
  const topY = y + baseH;

  // Plan geometry matching Krautheimer Corpus Basilicarum IV (46.8m nave, 24 columns = 12 per side)
  const naveW = W * 0.42;
  const aisleW = W * 0.21;
  const apseR = Math.min(naveW * 0.45, L * 0.125);
  const narthexD = Math.min(6.8, L * 0.115);

  const naveBackU = -L / 2 + apseR * 1.12 + 0.9;
  const naveFrontU = L / 2 - narthexD - 0.9;
  const naveLen = Math.max(10, naveFrontU - naveBackU);
  const naveMidU = (naveBackU + naveFrontU) / 2;

  const colH = H * 0.34;
  const aisleWallH = H * 0.43;
  const naveWallH = H * 0.75 - baseH;
  const naveTopY = topY + naveWallH;
  const naveRoofH = Math.max(1.8, H - (naveTopY - y));

  // 2. Recessed Dark Interior Nave Core + 24 Fluted Proconnesian Marble Corinthian Spolia Columns (12 × 2)
  k.box(
    naveMidU,
    0,
    topY,
    naveLen - 0.6,
    naveW - 1.4,
    naveWallH - 0.2,
    shade(brickShade, 0.72),
    TG_SURF.opusTestaceum
  );

  // Lower Nave Arcades & the 24 Fluted Corinthian Marble Columns salvaged from an Antonine temple
  const halfLen = naveLen / 2;
  for (const sv of [-1, 1]) {
    const colV = sv * (naveW / 2 - 0.18);
    k.colRow(
      naveBackU + naveLen * 0.055,
      colV,
      naveFrontU - naveLen * 0.055,
      colV,
      12,
      topY,
      colH,
      Math.min(0.38, (naveLen / 13) * 0.11),
      "corinthian",
      marble
    );
    // Opus sectile polychrome marble spandrel frieze above the 13 nave arches (Peter of Illyria's marble inlay!)
    for (const halfIdx of [-0.5, 0.5]) {
      const segU = naveMidU + halfIdx * halfLen;
      const bays = halfIdx < 0 ? 6 : 7;
      k.arcade(
        segU,
        sv * (naveW / 2 - 0.08),
        topY,
        halfLen,
        0.52,
        colH + 1.35,
        bays,
        (halfLen / bays) * 0.68,
        colH * 0.76,
        brick,
        0,
        TG_SURF.opusTestaceum
      );
    }
  }

  // 3. Luminous Upper Clerestory Walls with 13 Tall Round-Headed Selenite Windows per Side
  const clereBaseY = topY + aisleWallH + aisleW * 0.22;
  const clereH = Math.max(2.2, naveTopY - clereBaseY);

  // Alabaster/selenite transennae window backing inside the clerestory arches
  k.box(
    naveMidU,
    0,
    clereBaseY + 0.15,
    naveLen - 0.8,
    naveW - 0.72,
    clereH - 0.35,
    selenite,
    TG_SURF.travertineAshlar
  );

  // Solid brick piers between lower aisle roof and clerestory sill
  k.quoinedWallBox(
    naveMidU,
    0,
    topY + colH + 1.25,
    naveLen,
    naveW,
    Math.max(0.6, clereBaseY - (topY + colH + 1.25)),
    {
      wallColor: brick,
      quoinColor: trav,
      surf: TG_SURF.opusTestaceum,
      floors: 1,
    }
  );

  // 13 arched clerestory windows on each side (split into 6 + 7 bays for crisp fast triangulation)
  for (const sv of [-1, 1]) {
    const faceV = sv * (naveW / 2 - 0.16);
    for (const halfIdx of [-0.5, 0.5]) {
      const segU = naveMidU + halfIdx * halfLen;
      const bays = halfIdx < 0 ? 6 : 7;
      k.arcade(
        segU,
        faceV,
        clereBaseY,
        halfLen,
        0.48,
        clereH,
        bays,
        (halfLen / bays) * 0.56,
        clereH * 0.58,
        brick,
        0,
        TG_SURF.opusTestaceum
      );
    }
  }

  // Brick sawtooth cornice (denti di sega) + Sagging 6-Swatch Kiln Terracotta Nave Gable Roof
  k.box(
    naveMidU,
    0,
    naveTopY - 0.28,
    naveLen + 0.45,
    naveW + 0.55,
    0.32,
    trav,
    TG_SURF.travertineAshlar
  );
  k.saggingGableRoof(naveMidU, 0, naveTopY, naveLen + 0.4, naveW + 0.3, naveRoofH, {
    gableWallColor: brick,
    eaveOverhang: 0.42,
    segments: 4,
    sagAmount: Math.min(0.28, naveRoofH * 0.09),
    antefixes: false,
  });

  // 4. West Counter-Façade 5-Arched Window Loggia above Narthex (lighting Sixtus III's golden mosaic)
  const westWindowY = topY + aisleWallH + 0.85;
  const westWindowH = Math.max(1.8, naveTopY - westWindowY - 0.35);
  k.box(
    naveFrontU - 0.32,
    0,
    westWindowY + 0.12,
    0.42,
    naveW * 0.82,
    westWindowH - 0.28,
    selenite
  );
  k.arcade(
    naveFrontU + 0.06,
    0,
    westWindowY,
    naveW * 0.9,
    0.55,
    westWindowH,
    5,
    (naveW * 0.9 * 0.58) / 5,
    westWindowH * 0.58,
    brick,
    Math.PI / 2,
    TG_SURF.opusTestaceum
  );

  // 5. Flanking Single Side Aisles (±v), Rhythmic Brick Lesene Pilasters & Side Columnar Prothyron Porch
  for (const sv of [-1, 1]) {
    const av = sv * (naveW / 2 + aisleW / 2 - 0.15);
    k.quoinedWallBox(naveMidU, av, topY, naveLen - 0.4, aisleW, aisleWallH, {
      wallColor: brickShade,
      quoinColor: trav,
      surf: makeFacadeSurf(FACADE.temple, aisleWallH, topY, naveLen / 12, true),
      floors: 1,
    });

    // 12 Exterior brick pilaster strips (lesene) articulating the 24-column rhythm
    const nPil = 12;
    for (let i = 0; i < nPil; i++) {
      const pu =
        naveBackU + 1.2 + ((naveLen - 2.4) * i) / Math.max(1, nPil - 1);
      k.box(
        pu,
        av + sv * (aisleW / 2 + 0.12),
        topY,
        0.48,
        0.26,
        aisleWallH - 0.18,
        brick,
        TG_SURF.opusTestaceum,
        undefined,
        0,
        true
      );
    }

    // Sagging terracotta aisle roof tucked cleanly below the clerestory windows
    k.saggingGableRoof(
      naveMidU,
      av - sv * 0.18,
      topY + aisleWallH,
      naveLen - 0.2,
      aisleW + 0.35,
      aisleW * 0.22,
      {
        gableWallColor: brickShade,
        eaveOverhang: 0.3,
        segments: 3,
      }
    );
  }

  // Surviving Columnar Side Entrance Porch (Prothyron) on +v Aventine street side & Servian tufa remnant on -v
  const porchU = naveMidU + naveLen * 0.18;
  const porchD = Math.min(2.6, W / 2 - (naveW / 2 + aisleW) - 0.7);
  if (porchD >= 1.1) {
    const porchV = naveW / 2 + aisleW + porchD / 2 - 0.15;
    const porchW = Math.min(5.6, naveLen * 0.14);
    const porchH = aisleWallH * 0.72;
    k.box(
      porchU,
      porchV,
      topY,
      porchW + 0.5,
      porchD + 0.2,
      0.28,
      marble,
      TG_SURF.travertineAshlar,
      TG_SURF.marblePaving
    );
    k.colRow(
      porchU - porchW * 0.38,
      porchV + porchD * 0.38,
      porchU + porchW * 0.38,
      porchV + porchD * 0.38,
      2,
      topY + 0.28,
      porchH,
      0.28,
      "corinthian",
      TG_ROMAN_PALETTE.cipollino
    );
    k.saggingGableRoof(
      porchU,
      porchV,
      topY + 0.28 + porchH,
      porchD + 0.2,
      porchW,
      1.05,
      {
        gableWallColor: brick,
        turn: Math.PI / 2,
        eaveOverhang: 0.24,
        segments: 1,
      }
    );

    // Ancient Republican Servian / Juno Regina tufa ashlar wall remnant integrated on opposite -v flank
    k.box(
      naveMidU - naveLen * 0.15,
      -(naveW / 2 + aisleW + porchD * 0.35),
      topY,
      naveLen * 0.24,
      Math.max(0.8, porchD * 0.55),
      aisleWallH * 0.42,
      TG_ROMAN_PALETTE.anisTufa,
      TG_SURF.rusticAshlar,
      TG_SURF.travertineAshlar
    );
  }

  // 6. Monumental Semicircular Brick Apse (-u) with 3 Tall Arched Windows & Conical Half-Dome Roof
  const apseU = naveBackU - 0.25;
  const apseH = H * 0.64;
  k.cyl(
    apseU,
    0,
    topY,
    apseR - 0.35,
    apseH - 0.2,
    selenite,
    20,
    undefined,
    TG_SURF.travertineAshlar
  );
  k.ring(apseU, 0, topY, apseR, apseR, 0.72, apseH * 0.36, brick, {
    a0: Math.PI * 0.52,
    a1: Math.PI * 1.48,
    seg: 20,
    surf: TG_SURF.opusTestaceum,
  });
  k.ellipseArcadeTier(
    apseU,
    0,
    topY + apseH * 0.36,
    apseR,
    apseR,
    apseH * 0.64,
    3,
    0.72,
    brick,
    {
      a0: Math.PI * 0.56,
      a1: Math.PI * 1.44,
      archW: 0.54,
      archH: 0.64,
      surf: TG_SURF.opusTestaceum,
    }
  );
  k.bellConicalRoof(
    apseU,
    0,
    topY + apseH,
    apseR * 1.03,
    H * 0.19,
    k.pickKilnTile(),
    TG_SURF.terracottaRoof,
    20,
    TG_ROMAN_PALETTE.giltBronze
  );

  // Twin Pastophoria (Prothesis & Diaconicon sacristy chapels) flanking the Apse
  const sacW = Math.min(5.8, apseR * 0.85);
  const sacD = aisleW * 0.82;
  const sacH = aisleWallH * 0.84;
  for (const sv of [-1, 1]) {
    const suV = sv * (naveW / 2 + sacD / 2 + 0.15);
    k.quoinedWallBox(naveBackU + sacW * 0.28, suV, topY, sacW, sacD, sacH, {
      wallColor: brickShade,
      quoinColor: trav,
      surf: TG_SURF.opusTestaceum,
      floors: 1,
    });
    k.hip(
      naveBackU + sacW * 0.28,
      suV,
      topY + sacH,
      sacW + 0.5,
      sacD + 0.5,
      sacD * 0.24,
      k.pickKilnTile(),
      TG_SURF.terracottaRoof
    );
  }

  // 7. Enclosed Narthex Vestibule (Ardino) & Famous AD 432 Carved Cypress-Wood Doors (+u Front)
  const narW = naveW + aisleW * 1.85;
  const narU = naveFrontU + narthexD / 2;
  const narH = aisleWallH * 0.96;
  const narFrontU = narU + narthexD / 2 - 0.18;
  const narCoreD = Math.max(1.8, narthexD - 1.35);
  const narCoreU = naveFrontU + narCoreD / 2;

  // Recessed narthex inner wall & side return walls framing a sheltered gallery behind the 5-arch portico
  k.quoinedWallBox(narCoreU, 0, topY, narCoreD, narW, narH, {
    wallColor: brick,
    quoinColor: trav,
    surf: TG_SURF.opusTestaceum,
    floors: 1,
  });
  for (const sv of [-1, 1]) {
    k.box(
      narU,
      sv * (narW / 2 - 0.42),
      topY,
      narthexD - 0.35,
      0.84,
      narH,
      brick,
      TG_SURF.opusTestaceum
    );
  }

  // Open 5-Arch Spolia Column Portico along +u front of Narthex
  k.arcade(
    narFrontU,
    0,
    topY,
    narW * 0.92,
    0.75,
    narH * 0.92,
    5,
    (narW * 0.92 * 0.62) / 5,
    narH * 0.58,
    trav,
    Math.PI / 2,
    TG_SURF.travertineAshlar
  );
  k.colRow(
    narFrontU + 0.28,
    -narW * 0.42,
    narFrontU + 0.28,
    narW * 0.42,
    6,
    topY,
    narH * 0.84,
    0.26,
    "corinthian",
    marble
  );
  k.saggingGableRoof(narU, 0, topY + narH, narW, narthexD - 0.2, 1.35, {
    gableWallColor: brick,
    turn: Math.PI / 2,
    eaveOverhang: 0.34,
    segments: 3,
  });

  // Celebrated AD 432 Carved Cypress-Wood Portal (18 biblical relief panels visible through the central narthex arch)
  const doorW = Math.min(2.9, naveW * 0.22);
  const doorH = Math.min(5.0, narH * 0.74);
  const doorU = naveFrontU + narCoreD - 0.08;
  // Proconnesian marble portal architrave & cornice hood
  k.box(
    doorU,
    0,
    topY,
    0.46,
    doorW + 0.95,
    doorH + 0.55,
    marble,
    TG_SURF.grandAshlar
  );
  k.box(
    doorU + 0.12,
    0,
    topY + doorH + 0.45,
    0.64,
    doorW + 1.35,
    0.34,
    shade(marble, 1.04),
    TG_SURF.grandAshlar,
    undefined,
    0,
    true
  );
  // Twin cypress-wood valve leaves
  k.box(
    doorU + 0.16,
    0,
    topY + 0.06,
    0.24,
    doorW,
    doorH,
    cypressWood,
    TG_SURF.timberGrain
  );
  // 18 sculpted cypress relief coffer panels (3 columns × 6 rows, detail: true)
  const pCols = 3;
  const pRows = 6;
  const panelW = (doorW - 0.44) / pCols;
  const panelH = (doorH - 0.56) / pRows;
  for (let rIdx = 0; rIdx < pRows; rIdx++) {
    for (let cIdx = 0; cIdx < pCols; cIdx++) {
      const pv = -doorW / 2 + 0.22 + (cIdx + 0.5) * panelW;
      const py = topY + 0.28 + rIdx * panelH;
      k.box(
        doorU + 0.28,
        pv,
        py,
        0.08,
        Math.max(0.18, panelW - 0.12),
        Math.max(0.18, panelH - 0.12),
        shade(cypressWood, rIdx === 5 && cIdx === 0 ? 1.18 : 1.09),
        TG_SURF.timberGrain,
        undefined,
        0,
        true
      );
    }
  }

  // Early Christian Marble Cantharus Ablution Fountain before Narthex
  if (L - (narFrontU + L / 2) > 1.8) {
    const fountU = Math.min(L / 2 - 1.1, narFrontU + 1.05);
    k.ring(fountU, 0, topY, 0.85, 0.85, 0.22, 0.55, marble, {
      seg: 14,
      surf: TG_SURF.grandAshlar,
      detail: true,
    });
    k.cyl(
      fountU,
      0,
      topY + 0.08,
      0.66,
      0.38,
      TG_ROMAN_PALETTE.ceruleanWater,
      14,
      undefined,
      undefined,
      undefined,
      true
    );
  }

  // 8. Cozy Tiny Glade Aventine Details: Giardino Stone Pine, Cypresses, Moss & Climbing Ivy
  const gardenMargin = W / 2 - (naveW / 2 + aisleW);
  if (gardenMargin >= 2.2) {
    const pineR = Math.min(gardenMargin * 0.88, 3.2);
    const pineH = Math.min(11.5, pineR / 0.39);
    k.stonePine(
      naveBackU + 3.2,
      naveW / 2 + aisleW + gardenMargin * 0.48,
      topY,
      Math.max(5.5, pineH)
    );
    k.cypress(
      naveFrontU - 2.6,
      -(naveW / 2 + aisleW + gardenMargin * 0.5),
      topY,
      Math.min(9.5, H * 0.5)
    );
    k.cypress(
      naveBackU + 2.6,
      -(naveW / 2 + aisleW + gardenMargin * 0.5),
      topY,
      Math.min(8.8, H * 0.46)
    );
  }

  k.mossCushions(apseU - apseR - 0.25, 0, topY + 0.05, 0.32, apseR * 0.9, 5, 0.32);
  k.mossCushions(
    naveMidU,
    naveW / 2 + aisleW * 0.65,
    topY + aisleWallH + 0.12,
    naveLen * 0.65,
    0.5,
    5,
    0.32
  );
  k.climbingIvy(
    naveMidU - naveLen * 0.15,
    -(naveW / 2 + aisleW + 0.08),
    topY + 0.1,
    aisleWallH * 0.86,
    -Math.PI / 2
  );

  return k.out;
}

// ---------------------------------------------------------------------------
// 3. Emporium (The River Port of Rome) — `a2-emporium` (500m × 90m × 6m)
// ---------------------------------------------------------------------------

function buildEmporium(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(28, ctx.p.L);
  const W = Math.max(18, ctx.p.W);
  const H = Math.max(4.5, ctx.p.H);
  const y = ctx.p.y;

  // Orientation in Mused/Citygen harbor convention:
  //   u runs along the 500m Tiber bank [-L/2, +L/2]
  //   +v faces the Tiber river (+W/2), -v faces the landward Aventine / Porticus Aemilia (-W/2)
  const trav = TG_ROMAN_PALETTE.travertine;
  const travWarm = TG_ROMAN_PALETTE.travertineWarm;
  const tufa = TG_ROMAN_PALETTE.anisTufa;
  const brick = TG_ROMAN_PALETTE.opusBrick;
  const oak = TG_ROMAN_PALETTE.agedOak;
  const darkOak = TG_ROMAN_PALETTE.darkTimber;

  const innerL = L - 1.2;
  const quayH = Math.min(2.4, H * 0.4);
  const quayY = y + quayH;

  // 1. Lower Tiber Riverfront Splash Apron (+v, grounded cleanly at y) & Cerulean Water-Lap Strip
  const apronD = W * 0.24;
  const apronV = W / 2 - 0.5 - apronD / 2;
  k.box(
    0,
    apronV,
    y,
    innerL,
    apronD,
    0.42,
    shade(trav, 0.9),
    TG_SURF.travertineAshlar,
    TG_SURF.silexBasalt
  );
  // Subtle cerulean river-lap trough along outer +v lip
  k.box(
    0,
    W / 2 - 2.1,
    y + 0.42,
    innerL - 0.8,
    2.6,
    0.1,
    TG_ROMAN_PALETTE.ceruleanWater
  );

  // 2. Battered Opus Reticulatum / Aniene Tufa Quay Embankment & Broad Silex-Basalt Esplanade
  const esplanadeD = W * 0.72;
  const esplanadeV = -W / 2 + 0.5 + esplanadeD / 2;
  const riverWallV = esplanadeV + esplanadeD / 2; // ~ +W * 0.23

  k.frustum(
    0,
    esplanadeV,
    y,
    innerL,
    esplanadeD,
    quayH * 0.86,
    innerL - 0.4,
    esplanadeD - 0.7,
    tufa,
    TG_SURF.opusReticulatum
  );
  // Heavy travertine quay coping & silex basalt haulage deck
  k.box(
    0,
    esplanadeV,
    y + quayH * 0.86,
    innerL + 0.2,
    esplanadeD + 0.15,
    quayH * 0.14,
    trav,
    TG_SURF.grandAshlar,
    TG_SURF.silexBasalt
  );

  // 3. Rhythmic Lungotevere Testaccio Modules: Diagonal Cordonate Ramps, Gradus Stairs, & Pierced Travertine Mooring Corbels
  const nMods = Math.max(2, Math.min(12, Math.round(innerL / 42)));
  const modW = innerL / nMods;
  const marbleSwatches = [
    TG_ROMAN_PALETTE.carraraMarble,
    TG_ROMAN_PALETTE.cipollino,
    TG_ROMAN_PALETTE.gialloAntico,
    TG_ROMAN_PALETTE.porphyry,
  ] as const;
  const awningSwatches = [
    TG_ROMAN_PALETTE.awningLinen,
    TG_ROMAN_PALETTE.awningSaffron,
    TG_ROMAN_PALETTE.awningMadder,
    TG_ROMAN_PALETTE.awningWoad,
  ] as const;

  for (let m = 0; m < nMods; m++) {
    const mu = -innerL / 2 + (m + 0.5) * modW;

    // Stepped travertine river stairs (Livy 41.27.8 gradus) & flanking brick-herringbone cordonate ramps
    const rampSpanU = Math.min(14, modW * 0.36);
    const rampOutD = Math.min(apronD * 0.72, 9.5);
    const nSteps = 6;
    for (let s = 0; s < nSteps; s++) {
      const frac = (s + 1) / nSteps;
      const runD = rampOutD * (1 - s / nSteps);
      k.box(
        mu,
        riverWallV + runD / 2 - 0.15,
        y + 0.4,
        rampSpanU * 0.48,
        Math.max(0.5, runD),
        Math.max(0.18, (quayH - 0.4) * frac),
        shade(trav, 0.96),
        TG_SURF.travertineAshlar,
        TG_SURF.marblePaving
      );
    }
    // Paired inclined cordonate cargo haulage ramps flanking the stairs
    for (const su of [-1, 1]) {
      const ru = mu + su * (rampSpanU * 0.42);
      k.frustum(
        ru,
        riverWallV + rampOutD * 0.42,
        y + 0.4,
        rampSpanU * 0.32,
        rampOutD * 0.92,
        quayH - 0.4,
        rampSpanU * 0.28,
        rampOutD * 0.32,
        travWarm,
        TG_SURF.brickHerringbone
      );
      // Travertine ramp cheek curb
      k.box(
        ru + su * (rampSpanU * 0.17),
        riverWallV + rampOutD * 0.4,
        y + 0.4,
        0.55,
        rampOutD * 0.94,
        (quayH - 0.4) * 0.85,
        trav,
        TG_SURF.grandAshlar
      );
    }

    // Iconic Projecting Pierced Travertine Mooring Blocks (Anelli d'ormeggio excavated 1868 & 1952)
    for (const su of [-1, 1]) {
      const corbelU = mu + su * (modW * 0.34);
      // Ashlar buttress pier in the opus reticulatum wall
      k.box(
        corbelU,
        riverWallV - 0.25,
        y + 0.4,
        1.85,
        1.1,
        quayH - 0.38,
        trav,
        TG_SURF.grandAshlar
      );
      // Projecting carved travertine mooring corbel block with vertical mooring ring
      k.box(
        corbelU,
        riverWallV + 0.85,
        y + quayH * 0.46,
        1.15,
        1.55,
        0.82,
        TG_ROMAN_PALETTE.carraraMarble,
        TG_SURF.grandAshlar
      );
      k.cyl(
        corbelU,
        riverWallV + 1.35,
        y + quayH * 0.56,
        0.34,
        0.52,
        travWarm,
        10,
        undefined,
        TG_SURF.grandAshlar,
        undefined,
        true
      );
      // Heavy upper quay mooring bollard
      k.cyl(
        corbelU,
        riverWallV - 0.95,
        quayY,
        0.34,
        0.78,
        trav,
        10,
        0.28,
        TG_SURF.grandAshlar
      );
    }

    // Area Marmorata: Travertine-curbed marble monolith depot yard & Dressel 20 amphora stacks on the quay
    const yardV = riverWallV - W * 0.16;
    const yardW = Math.min(16, modW * 0.44);
    const yardD = Math.min(11, W * 0.14);
    k.box(
      mu,
      yardV,
      quayY,
      yardW,
      yardD,
      0.16,
      travWarm,
      TG_SURF.travertineAshlar,
      TG_SURF.marblePaving
    );

    if (m % 2 === 0) {
      // Quarried imperial marble monoliths on oak skids (Via Marmorata depot!)
      const mCol1 = marbleSwatches[m % marbleSwatches.length];
      const mCol2 = marbleSwatches[(m + 1) % marbleSwatches.length];
      k.box(mu - yardW * 0.22, yardV, quayY + 0.16, 3.8, 2.1, 0.22, oak, TG_SURF.timberGrain, undefined, 0, true);
      k.box(mu - yardW * 0.22, yardV, quayY + 0.38, 3.4, 1.8, 1.35, mCol1, TG_SURF.grandAshlar);
      k.box(mu + yardW * 0.2, yardV - 0.6, quayY + 0.16, 3.1, 1.7, 1.05, mCol2, TG_SURF.grandAshlar);
      k.col(
        mu + yardW * 0.18,
        yardV + 1.6,
        quayY + 0.16,
        0.46,
        1.1,
        "plain",
        marbleSwatches[(m + 2) % marbleSwatches.length],
        undefined,
        true
      );
    } else {
      // Linen-shaded customs tally canopy with Baetican olive-oil amphorae & grain sacks
      const awW = Math.min(7.5, yardW * 0.62);
      const awD = Math.min(4.6, yardD * 0.62);
      for (const du of [-awW * 0.44, awW * 0.44]) {
        for (const dv of [-awD * 0.42, awD * 0.42]) {
          k.box(mu + du, yardV + dv, quayY + 0.16, 0.18, 0.18, 2.55, darkOak, TG_SURF.timberGrain, undefined, 0, true);
        }
      }
      k.gable(
        mu,
        yardV,
        quayY + 2.65,
        awW + 0.5,
        awD + 0.5,
        0.72,
        awningSwatches[m % awningSwatches.length],
        TG_SURF.linenCloth,
        undefined,
        0,
        true
      );
      for (let aIdx = -1; aIdx <= 1; aIdx++) {
        k.cyl(
          mu + aIdx * 1.35,
          yardV,
          quayY + 0.16,
          0.42,
          0.95,
          brick,
          8,
          0.22,
          undefined,
          undefined,
          true
        );
      }
    }

    // Roman Timber Polyspaston Treadwheel Crane at alternating quay bays
    if (m % 2 === 0) {
      const craneU = mu + modW * 0.24;
      const craneV = riverWallV - 2.6;
      const mastH = Math.max(3.4, H * 0.78);
      // Heavy oak base sill
      k.box(craneU, craneV, quayY, 3.2, 3.8, 0.32, darkOak, TG_SURF.timberGrain);
      // Slatted oak treadwheel drum (calcantes wheel)
      k.cyl(craneU, craneV - 0.65, quayY + 0.32, 1.45, 0.95, oak, 12, undefined, TG_SURF.timberGrain);
      // Inclined sheerleg A-frame jib extending toward river edge
      k.frustum(
        craneU,
        craneV + 0.65,
        quayY + 0.32,
        1.65,
        1.5,
        mastH,
        0.52,
        0.65,
        darkOak,
        TG_SURF.timberGrain
      );
      // Bronze pulley block & suspended travertine ashlar block
      k.box(
        craneU,
        craneV + 1.35,
        quayY + 0.32 + mastH - 0.35,
        0.48,
        1.25,
        0.38,
        TG_ROMAN_PALETTE.agedBronze,
        undefined,
        undefined,
        0,
        true
      );
      k.box(
        craneU,
        craneV + 1.65,
        quayY + 1.15,
        1.1,
        0.95,
        0.85,
        TG_ROMAN_PALETTE.cipollino,
        TG_SURF.grandAshlar,
        undefined,
        0,
        true
      );
    }
  }

  // 4. Landward Vaulted Quay Cryptoporticus & Horrea Ranges (-v side) + Central Statio Annonae Portico
  const horreaD = Math.min(20, W * 0.25);
  const horreaV = -W / 2 + 1.2 + horreaD / 2;
  const horreaWallH = Math.max(2.6, H - quayH + 0.6);
  const nRanges = Math.max(3, Math.min(9, Math.round(innerL / 56)));
  const slotW = innerL / nRanges;
  const centerIdx = Math.floor(nRanges / 2);

  for (let rIdx = 0; rIdx < nRanges; rIdx++) {
    const ru = -innerL / 2 + (rIdx + 0.5) * slotW;
    if (rIdx === centerIdx) {
      // Central Statio Annonae / Portorium Harbourmaster Pavilion with Tetrastyle Travertine Portico
      const pavW = Math.min(26, slotW * 0.76);
      const pavH = horreaWallH * 1.16;
      k.quoinedWallBox(ru, horreaV - 0.8, quayY, pavW, horreaD - 1.6, pavH, {
        wallColor: TG_ROMAN_PALETTE.limewashOchre,
        quoinColor: trav,
        dadoColor: TG_ROMAN_PALETTE.pompeianRed,
        surf: TG_SURF.travertineAshlar,
        floors: 1,
      });
      const portFrontV = horreaV + horreaD / 2 - 0.6;
      k.colRow(
        ru - pavW * 0.38,
        portFrontV,
        ru + pavW * 0.38,
        portFrontV,
        6,
        quayY,
        pavH * 0.88,
        0.34,
        "tuscan",
        trav
      );
      k.pedimentedRoof(
        ru,
        horreaV,
        quayY + pavH * 0.88,
        horreaD + 0.4,
        pavW * 0.92,
        0.78,
        {
          marbleColor: trav,
          roofColor: k.pickKilnTile(),
          pitch: 0.14,
          acroteria: true,
          turn: Math.PI / 2,
        }
      );
      // Harbourmaster bronze statues of Pater Tiberinus & Fortuna Annonae
      for (const su of [-1, 1]) {
        k.statue(
          ru + su * (pavW * 0.48),
          portFrontV + 1.1,
          quayY,
          2.2,
          TG_ROMAN_PALETTE.agedBronze,
          false,
          true
        );
      }
      continue;
    }

    const rangeW = slotW * 0.84;
    k.quoinedWallBox(ru, horreaV, quayY, rangeW, horreaD, horreaWallH, {
      wallColor: mix(tufa, brick, 0.38),
      quoinColor: trav,
      dadoColor: TG_ROMAN_PALETTE.pompeianOchre,
      surf: TG_SURF.opusTestaceum,
      floors: 1,
    });
    // Multi-bay vaulted Roman cargo loggia facing +v onto the quay
    const loggiaSpan = rangeW * 0.94;
    const loggiaBays = Math.max(5, Math.min(11, Math.round(loggiaSpan / 5.2)));
    const loggiaH = horreaWallH * 0.88;
    const loggiaAw = Math.min(
      (loggiaSpan / Math.max(1, loggiaBays)) * 0.62,
      Math.max(0.85, (loggiaH - 0.65) * 1.2)
    );
    const loggiaAh = Math.max(0.45, Math.min(loggiaH * 0.56, loggiaH - loggiaAw / 2 - 0.34));
    k.arcade(
      ru,
      horreaV + horreaD / 2 + 0.22,
      quayY,
      loggiaSpan,
      0.85,
      loggiaH,
      loggiaBays,
      loggiaAw,
      loggiaAh,
      travWarm,
      0,
      TG_SURF.travertineAshlar
    );
    k.saggingGableRoof(
      ru,
      horreaV,
      quayY + horreaWallH,
      rangeW,
      horreaD,
      Math.min(2.1, horreaD * 0.13),
      {
        gableWallColor: tufa,
        eaveOverhang: 0.36,
        segments: 3,
      }
    );
  }

  // Twin travertine harbor beacon brazier piers flanking central river ramp
  for (const su of [-1, 1]) {
    const bu = su * Math.min(18, innerL * 0.08);
    const bv = riverWallV - 1.1;
    k.box(bu, bv, quayY, 2.1, 2.1, 2.4, trav, TG_SURF.grandAshlar);
    k.cyl(
      bu,
      bv,
      quayY + 2.4,
      0.72,
      0.55,
      TG_ROMAN_PALETTE.giltBronze,
      10,
      0.92,
      TG_SURF.metalDome
    );
  }

  // 5. Cozy Tiny Glade Details: River-Wall Bryophyte Moss & Republican Tufa Ivy
  for (let i = 0; i < Math.min(6, nMods); i++) {
    const iu = -innerL * 0.4 + (innerL * 0.8 * i) / Math.max(1, Math.min(6, nMods) - 1);
    k.mossCushions(iu, riverWallV + 0.6, y + 0.46, 4.5, 0.8, 4, 0.38);
    if (i % 2 === 0) {
      k.climbingIvy(
        iu + 2.2,
        riverWallV + 0.1,
        y + 0.45,
        Math.max(1.4, quayH - 0.55),
        Math.PI / 2
      );
    }
  }

  return k.out;
}

// ---------------------------------------------------------------------------
// 4. Porticus Aemilia (Republican Concrete Megastructure) — `a2-porticus-aemilia` (487m × 60m × 12m)
// ---------------------------------------------------------------------------

function buildPorticusAemilia(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(28, ctx.p.L);
  const W = Math.max(16, ctx.p.W);
  const H = Math.max(6, ctx.p.H);
  const y = ctx.p.y;

  // Severan Forma Urbis (frr. 23-24, Gatti 1934) & surviving Testaccio opus incertum walls (Cozza & Tucci 2006):
  //   50 parallel transverse barrel-vaulted bays along 487m (u-axis), stepping upward across 4 longitudinal
  //   clerestory tiers from +v (Tiber Emporium front) to -v (inland Aventine/Testaccio slope).
  const tufa = TG_ROMAN_PALETTE.anisTufa;
  const tufaWarm = mix(tufa, TG_ROMAN_PALETTE.limewashOchre, 0.25);
  const peperino = TG_ROMAN_PALETTE.peperino;
  const trav = TG_ROMAN_PALETTE.travertine;

  const innerL = L - 1.6;
  const usableW = W - 2.6;

  // Exact 50 transverse bays at 487m (9.74m historical module), gracefully scaling for any L
  const nBays = Math.max(4, Math.min(50, Math.round(L / 9.74)));
  const bayW = innerL / nBays;

  // Group arcades into 5-bay firebreak/buttress modules for crisp visual rhythm & fast polygon triangulation
  const groupSize = Math.min(5, nBays);
  const nGroups = Math.max(1, Math.ceil(nBays / groupSize));

  // Front basalt haulage apron along +v (facing the Emporium) grounded at y
  k.box(
    0,
    usableW / 2 + 0.45,
    y,
    innerL + 0.6,
    1.1,
    0.34,
    trav,
    TG_SURF.travertineAshlar,
    TG_SURF.silexBasalt
  );

  // 4 Stepped Longitudinal Tiers from +v (Tier 0, lowest riverward) to -v (Tier 3, highest landward; crest = exact y + H)
  const nTiers = 4;
  const tierD = usableW / nTiers;
  const vaultRise = H * 0.16;

  for (let t = 0; t < nTiers; t++) {
    const tierV = (1.5 - t) * tierD;
    const springH = H * (0.42 + t * 0.14);
    const springY = y + springH;
    const tierTone = shade(tufa, 0.96 + t * 0.025);

    // Grounded tufa-concrete core block for this stepped longitudinal tier
    k.box(
      0,
      tierV,
      y,
      innerL - 0.3,
      tierD - 0.15,
      springH,
      shade(tierTone, 0.84),
      TG_SURF.opusReticulatum,
      TG_SURF.travertineAshlar
    );

    // Travertine springline impost belt course along each tier
    k.box(
      0,
      tierV,
      springY - 0.26,
      innerL + 0.15,
      tierD + 0.2,
      0.28,
      trav,
      TG_SURF.travertineAshlar
    );

    // Stepped clerestory arched lunette wall facing +v at tiers 1, 2, 3 (safely clamped against negative arch springing!)
    if (t > 0) {
      const prevSpringH = H * (0.42 + (t - 1) * 0.14);
      const stepWallY = y + prevSpringH + 0.1;
      const stepWallH = Math.max(1.15, springY - stepWallY);
      const stepFaceV = tierV + tierD / 2;
      const clereAw = Math.min(bayW * 0.26, Math.max(0.6, (stepWallH - 0.55) * 1.15));
      const clereAh = Math.max(0.28, Math.min(stepWallH * 0.48, stepWallH - clereAw / 2 - 0.32));
      for (let g = 0; g < nGroups; g++) {
        const b0 = g * groupSize;
        const bCount = Math.min(groupSize, nBays - b0);
        if (bCount <= 0) continue;
        const gw = bCount * bayW;
        const gu = -innerL / 2 + b0 * bayW + gw / 2;
        k.arcade(
          gu,
          stepFaceV,
          stepWallY,
          gw,
          0.55,
          stepWallH,
          bCount,
          clereAw,
          clereAh,
          tufaWarm,
          0,
          TG_SURF.opusReticulatum
        );
      }
    }

    // 50 Parallel Transverse Pozzolana-Concrete Barrel Vaults (extrados clad in warm kiln tile & lime mortar)
    for (let b = 0; b < nBays; b++) {
      const bu = -innerL / 2 + (b + 0.5) * bayW;
      const roofSwatch = mix(
        TG_ROMAN_PALETTE.kilnTiles[(b * 3 + t) % TG_ROMAN_PALETTE.kilnTiles.length],
        tufaWarm,
        0.26
      );
      k.vault(
        bu,
        tierV,
        springY,
        tierD + 0.28,
        bayW * 0.94,
        vaultRise,
        roofSwatch,
        Math.PI / 2,
        TG_SURF.terracottaRoof,
        8
      );
    }

    // Interstitial Aniene tufa drainage gutter parapets every 5 bays (structural expansion ribs)
    for (let g = 0; g <= nGroups; g++) {
      const bIdx = Math.min(nBays, g * groupSize);
      const ribU = -innerL / 2 + bIdx * bayW;
      k.box(
        ribU,
        tierV,
        springY,
        0.46,
        tierD + 0.36,
        vaultRise * 0.42,
        peperino,
        TG_SURF.rusticAshlar
      );
    }
  }

  // Monumental Front (+v Emporium/Navalia Arcades) & Rear (-v Testaccio Raised Doorways + Upper Windows)
  const frontV = usableW / 2;
  const frontH = H * 0.42;
  const backV = -usableW / 2;
  const backH = H * 0.84;
  const frontAw = Math.min(bayW * 0.62, Math.max(0.9, (frontH - 0.7) * 1.25));
  const frontAh = Math.max(0.5, Math.min(frontH * 0.58, frontH - frontAw / 2 - 0.35));
  const lowerBackH = backH * 0.56;
  const upperBackH = backH * 0.44;
  const lowerBackAw = Math.min(bayW * 0.44, Math.max(0.85, (lowerBackH - 0.7) * 1.2));
  const lowerBackAh = Math.max(0.5, Math.min(lowerBackH * 0.6, lowerBackH - lowerBackAw / 2 - 0.35));
  const upperBackAw = Math.min(bayW * 0.48, Math.max(0.85, (upperBackH - 0.7) * 1.2));
  const upperBackAh = Math.max(0.45, Math.min(upperBackH * 0.54, upperBackH - upperBackAw / 2 - 0.35));

  for (let g = 0; g < nGroups; g++) {
    const b0 = g * groupSize;
    const bCount = Math.min(groupSize, nBays - b0);
    if (bCount <= 0) continue;
    const gw = bCount * bayW;
    const gu = -innerL / 2 + b0 * bayW + gw / 2;

    // +v Riverfront: Wide opus incertum arched portals framed in travertine/peperino voussoirs
    k.arcade(
      gu,
      frontV,
      y,
      gw,
      0.85,
      frontH,
      bCount,
      frontAw,
      frontAh,
      tufaWarm,
      0,
      TG_SURF.opusReticulatum
    );

    // -v Inland Testaccio Wall: Raised arched doorways + upper arched clerestory ventilation windows
    k.arcade(
      gu,
      backV,
      y,
      gw,
      0.88,
      lowerBackH,
      bCount,
      lowerBackAw,
      lowerBackAh,
      tufa,
      0,
      TG_SURF.opusReticulatum
    );
    k.arcade(
      gu,
      backV,
      y + lowerBackH,
      gw,
      0.82,
      upperBackH,
      bCount,
      upperBackAw,
      upperBackAh,
      tufaWarm,
      0,
      TG_SURF.opusReticulatum
    );

    // Linen loading awnings & stacked grain cargo at selected Emporium bays
    if (g % 2 === 1) {
      const midBayU = gu;
      k.gable(
        midBayU,
        frontV + 0.62,
        y + frontH * 0.68,
        Math.min(bayW * 0.88, gw * 0.6),
        1.05,
        0.52,
        g % 4 === 1
          ? TG_ROMAN_PALETTE.awningLinen
          : TG_ROMAN_PALETTE.awningSaffron,
        TG_SURF.linenCloth,
        undefined,
        0,
        true
      );
      k.box(
        midBayU,
        frontV + 0.52,
        y + 0.34,
        Math.min(2.4, bayW * 0.35),
        0.72,
        0.68,
        "#d8c394",
        TG_SURF.linenCloth,
        undefined,
        0,
        true
      );
    }
  }

  // Bold Rusticated Peperino & Travertine Pier Buttresses dividing the 5-bay modules on +v and -v
  for (let g = 0; g <= nGroups; g++) {
    const bIdx = Math.min(nBays, g * groupSize);
    const pu = -innerL / 2 + bIdx * bayW;
    k.box(
      pu,
      frontV + 0.16,
      y,
      0.78,
      1.15,
      frontH + 0.32,
      peperino,
      TG_SURF.rusticAshlar
    );
    k.box(
      pu,
      backV - 0.16,
      y,
      0.82,
      1.18,
      backH + 0.32,
      peperino,
      TG_SURF.rusticAshlar
    );
  }

  // Central Republican Curule Aedile Dedicatory Tablet (193/174 BCE: M. Aemilius Lepidus & L. Aemilius Paullus)
  k.box(
    0,
    frontV + 0.48,
    y + frontH - 0.15,
    Math.min(12, bayW * 1.4),
    0.42,
    1.15,
    trav,
    TG_SURF.grandAshlar
  );
  k.box(
    0,
    frontV + 0.62,
    y + frontH + 0.05,
    Math.min(10.5, bayW * 1.2),
    0.22,
    0.72,
    TG_ROMAN_PALETTE.carraraMarble,
    TG_SURF.grandAshlar,
    undefined,
    0,
    true
  );

  // Stepped Quoined Opus Incertum End Flanks (±u) pierced by Longitudinal Aisle Portals (294-pier vista!)
  for (const su of [-1, 1]) {
    const endU = su * (innerL / 2 - 0.38);
    for (let t = 0; t < nTiers; t++) {
      const tierV = (1.5 - t) * tierD;
      const springH = H * (0.42 + t * 0.14);
      const endArcH = springH * 0.78;
      const endAw = Math.min(tierD * 0.28, Math.max(0.85, (endArcH - 0.65) * 1.2));
      const endAh = Math.max(0.45, Math.min(endArcH * 0.55, endArcH - endAw / 2 - 0.34));
      k.quoinedWallBox(endU, tierV, y, 0.85, tierD - 0.1, springH, {
        wallColor: tufa,
        quoinColor: trav,
        surf: TG_SURF.opusReticulatum,
        floors: 1,
      });
      k.arcade(
        endU + su * 0.12,
        tierV,
        y,
        tierD * 0.84,
        0.65,
        endArcH,
        2,
        endAw,
        endAh,
        trav,
        Math.PI / 2,
        TG_SURF.travertineAshlar
      );
    }
  }

  // Cozy Tiny Glade Details: Bryophyte Moss in Exposed Inter-Bay Vault Valleys & Climbing Hedera Ivy on Walls
  const detailSpots = Math.min(7, nGroups);
  for (let i = 0; i < detailSpots; i++) {
    const valleyIdx = Math.min(
      nBays - 1,
      Math.max(1, Math.round(((i + 0.5) / Math.max(1, detailSpots)) * nBays))
    );
    const du = -innerL / 2 + valleyIdx * bayW;
    const tierIdx = i % nTiers;
    const tv = (1.5 - tierIdx) * tierD;
    const sy = y + H * (0.42 + tierIdx * 0.14);
    k.mossCushions(du, tv, sy + 0.12, 0.35, tierD * 0.55, 4, 0.34);
    k.climbingIvy(
      du,
      i % 2 === 0 ? backV - 0.42 : frontV + 0.42,
      y + 0.12,
      (i % 2 === 0 ? backH : frontH) * 0.82,
      i % 2 === 0 ? -Math.PI / 2 : Math.PI / 2
    );
  }

  return k.out;
}

// ---------------------------------------------------------------------------
// Exported Rome Monument Shard M23
// ---------------------------------------------------------------------------

export const MONUMENT_SHARD_M23: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a2-thermae-decianae",
      title: "Baths of Decius (Thermae Decianae)",
      latinName: "Thermae Decianae",
      category: "monument",
      culture: "roman",
      eraSpan: [252, 2100],
      landmarkIds: ["a2-thermae-decianae"],
      dimensionsM: [70, 35, 18],
      materials: [
        "Opus testaceum Roman brick",
        "Travertine ashlar quoins & cornices",
        "Cipollino & Egyptian porphyry Corinthian columns",
        "Lead-sheathed stepped caldarium dome",
        "6-swatch kiln terracotta roof tiles",
      ],
      tinyGladeDetails: [
        "3-bay cross-vaulted frigidarium with Diocletianic thermal clerestory windows",
        "Stepped lead caldarium dome with bronze oculus & twin octagonal bell-roofed sudatoria",
        "Open-air cerulean natatio framed by Cipollino colonnade & 4th-century urban prefect statues",
        "Semicircular brick exedrae, bryophyte moss cushions, climbing Hedera ivy & Aventine cypresses",
      ],
      historicalSources: [
        "Platner & Ashby (1929), A Topographical Dictionary of Ancient Rome, s.v. 'Thermae Decianae', pp. 526-527",
        "LTUR V (1999), s.v. 'Thermae Decianae' (M. Piranomonte), pp. 51-53",
        "Lanciani, Forma Urbis Romae (1901), Sheet 41 (Piazza del Tempio di Diana / Casale Torlonia)",
        "Andrea Palladio, measured Aventine bath plan (RIBA Burlington-Devonshire collection, XVI.7)",
        "Claridge (2010), Rome: An Oxford Archaeological Guide, Regio XIII Aventine, pp. 342-344",
        "CIL VI 1159-1160, 1165, 1651, 1672 (4th- & early 5th-century urban prefect statue bases)",
      ],
      districtTag: "Aventinus (Regio XIII)",
      audit: {
        passed: true,
        auditedBy: "critic-c04",
        vertexCount: 26560,
        triangleCount: 12624,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Clamped Frigidarium clerestory and wing loggia arcade arch widths/springings safely against wall heights; moved buried Caldarium moss outside drum rim; verified Palladio plan, stepped lead caldarium dome & exact rome.json dims [70,35,18].",
      },
    },
    build: buildThermaeDecianae,
  },
  {
    meta: {
      id: "monument:rome:a2-santa-sabina",
      title: "Santa Sabina",
      latinName: "Basilica Sanctae Sabinae in Monte Aventino (Titulus Sabinae)",
      category: "monument",
      culture: "roman",
      eraSpan: [432, 2100],
      landmarkIds: ["a2-santa-sabina"],
      dimensionsM: [62.5, 36, 20],
      materials: [
        "Reused 5th-century opus testaceum golden-rose brick",
        "24 fluted Proconnesian marble Corinthian spolia columns",
        "Selenite (lapis specularis) clerestory window transennae",
        "AD 432 carved cypress-wood portal doors",
        "6-swatch kiln terracotta gable & apse roofs",
      ],
      tinyGladeDetails: [
        "24 fluted Corinthian marble spolia columns (12 per side) framing the basilican nave",
        "26 tall arched clerestory windows & 3 apse windows backed by pale selenite transennae",
        "Enclosed 5-arch narthex (ardino) with 18-panel carved cypress-wood portal doors",
        "Sagging 6-swatch kiln terracotta open-truss roof, umbrella stone pine, cypresses, moss & ivy",
      ],
      historicalSources: [
        "Krautheimer, Corbett & Frankl, Corpus Basilicarum Christianarum Romae IV (1970), 'S. Sabina', pp. 72-98",
        "Richard Krautheimer (1980), Rome: Profile of a City, 312-1308, pp. 45-50",
        "Claridge (2010), Rome: An Oxford Archaeological Guide, 'Santa Sabina', pp. 344-347",
        "Lanciani, Forma Urbis Romae (1901), Sheet 34 (Aventine & Temple of Juno Regina)",
        "Liber Pontificalis XLVI (Sixtus III, AD 432-440) & hexameter mosaic dedication of Peter of Illyria",
      ],
      districtTag: "Aventinus (Regio XIII)",
      audit: {
        passed: true,
        auditedBy: "critic-c04",
        vertexCount: 23180,
        triangleCount: 10628,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Recessed narthex inner wall & added side returns so the AD 432 18-panel cypress doors gleam visibly inside the open central arch of the 5-arch portico; relocated buried apse moss outside apse drum; verified 24 spolia columns & exact rome.json dims [62.5,36,20].",
      },
    },
    build: buildSantaSabina,
  },
  {
    meta: {
      id: "monument:rome:a2-emporium",
      title: "Emporium (the river port of Rome)",
      latinName: "Emporium Tiberinum (extra Portam Trigeminam)",
      category: "monument",
      culture: "roman",
      eraSpan: [-193, 2100],
      landmarkIds: ["a2-emporium"],
      dimensionsM: [500, 90, 6],
      materials: [
        "Pierced travertine mooring corbels & grand ashlar coping",
        "Aniene tufa opus reticulatum embankment masonry",
        "Silex basalt & brick-herringbone cordonate haulage ramps",
        "Cipollino, porphyry, giallo antico & Luna marble depot blocks",
        "Aged oak polyspaston treadwheel cranes & kiln-tile horrea roofs",
      ],
      tinyGladeDetails: [
        "12 monumental Lungotevere Testaccio embankment bays with gradus stairs & diagonal cordonate ramps",
        "24 projecting pierced travertine mooring corbel blocks (anelli d'ormeggio) & stone bollards",
        "Area Marmorata imported marble monolith depot, Dressel 20 amphora awnings & oak treadwheel cranes",
        "Landward vaulted horrea arcades, pedimented Statio Annonae customs pavilion, moss & tufa ivy",
      ],
      historicalSources: [
        "Livy, Ab Urbe Condita 35.10.12 (193 BCE founding by curule aediles M. Aemilius Lepidus & L. Aemilius Paullus) & 41.27.8 (174 BCE paving & Tiber steps)",
        "Platner & Ashby (1929), A Topographical Dictionary of Ancient Rome, s.v. 'Emporium', pp. 199-200",
        "LTUR II (1995), s.v. 'Emporium' (C. Mocchegiani Carpano & R. Meneghini), pp. 221-223",
        "Lanciani, Forma Urbis Romae (1901), Sheets 33, 34 & 40 (1868-1870 Marmorata quay excavations)",
        "Claridge (2010), Rome: An Oxford Archaeological Guide, 'Emporium and Porticus Aemilia', pp. 366-368",
      ],
      districtTag: "Emporium / Testaccio (Regio XIII)",
      audit: {
        passed: true,
        auditedBy: "critic-c04",
        vertexCount: 31583,
        triangleCount: 14369,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Upgraded landward horrea cargo loggias from 5 oversized bays to proportional 9-bay Roman arcades with safe arch-height clamping; verified +v Tiber orientation, mooring corbels, Marmorata monoliths, treadwheel cranes & exact rome.json dims [500,90,6].",
      },
    },
    build: buildEmporium,
  },
  {
    meta: {
      id: "monument:rome:a2-porticus-aemilia",
      title: "Porticus Aemilia",
      latinName: "Porticus Aemilia (Horrea / Navalia Aemiliana)",
      category: "monument",
      culture: "roman",
      eraSpan: [-193, 2100],
      landmarkIds: ["a2-porticus-aemilia"],
      dimensionsM: [487, 60, 12],
      materials: [
        "Aniene & Grotta Oscura tufa opus incertum walls",
        "Pozzolana concrete (opus caementicium) barrel vaults",
        "Rusticated peperino & travertine buttress piers & imposts",
        "6-swatch kiln terracotta & mortar vault extrados cladding",
        "Silex basalt haulage apron & linen bay awnings",
      ],
      tinyGladeDetails: [
        "50 parallel transverse barrel-vaulted bays stepping up across 4 longitudinal tiers",
        "Three 487m-long stepped clerestory arched lunette walls flooding the 60m depth with daylight",
        "Wide Emporium arched portals on +v & raised Testaccio arched doorways + upper windows on -v",
        "Rusticated peperino 5-bay firebreak buttresses, Republican aedile inscription, vault-valley moss & ivy",
      ],
      historicalSources: [
        "Livy, Ab Urbe Condita 35.10.12 (193 BCE construction) & 41.27.8 (174 BCE concrete vaulting)",
        "Guglielmo Gatti (1934), 'Saepta Julia e Porticus Aemilia nella Forma Severiana', BullCom 62, pp. 123-149",
        "Platner & Ashby (1929), A Topographical Dictionary of Ancient Rome, s.v. 'Porticus Aemilia', p. 420",
        "LTUR IV (1999), s.v. 'Porticus Aemilia' (F. Coarelli) & Cozza & Tucci (2006), 'Navalia', ArchCl 57",
        "Vitruvius, De Architectura 2.6.1 & 5.12 (pozzolana concrete vaulting & navalia comparanda)",
        "Claridge (2010), Rome: An Oxford Archaeological Guide, 'Porticus Aemilia', pp. 366-368",
      ],
      districtTag: "Emporium / Testaccio (Regio XIII)",
      audit: {
        passed: true,
        auditedBy: "critic-c04",
        vertexCount: 69820,
        triangleCount: 29092,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "CRITICAL FIX: eliminated negative arch springing (-2.17m!) across all 150 stepped clerestory lunettes by calibrating 4-tier step heights to reach exact H=12m & clamping every arcade opening safely; aligned moss cushions to exposed inter-bay gutter valleys.",
      },
    },
    build: buildPorticusAemilia,
  },
];
