// Central Tiny Glade Art Database — Rome Monument Shard m07
// Bespoke Forum Romanum hero blueprints for:
//   1. Basilica Aemilia / Basilica Paulli (`a-basilica-aemilia`)
//   2. Basilica Julia (`a-basilica-julia`)
//   3. Temple of Castor and Pollux (`a-temple-castor`)
//   4. Lacus Juturnae / Spring of Juturna (`a-lacus-juturnae`)

import {
  makeFacadeSurf,
  TG_ROMAN_PALETTE,
  TG_SURF,
  TgCityKit,
} from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { FACADE, mix, shade, type Solid } from "@/worlds/cities/engine/solids";

/**
 * Emits a classical arched wall while clamping arch width and springing height so holes
 * always remain strictly inside `[0..h]` with clean spandrel margins at any scale.
 */
function safeArcade(
  k: TgCityKit,
  u: number,
  v: number,
  y: number,
  w: number,
  d: number,
  h: number,
  n: number,
  awFrac: number,
  ahFrac: number,
  color: string,
  turn = 0,
  surf = TG_SURF.grandAshlar,
  detail = false
): void {
  const safeW = Math.max(1.2, w);
  const safeD = Math.max(0.28, d);
  const safeH = Math.max(1.2, h);
  const count = Math.max(1, Math.round(n));
  const bay = safeW / count;
  const maxAwByH = Math.max(0.24, (safeH - 0.48) * 1.35);
  const aw = Math.max(0.22, Math.min(bay * Math.min(0.76, awFrac), maxAwByH));
  const maxAh = Math.max(0.18, safeH - aw * 0.5 - 0.34);
  const ah = Math.max(0.16, Math.min(safeH * ahFrac, maxAh));
  k.arcade(u, v, y, safeW, safeD, safeH, count, aw, ah, color, turn, surf, detail);
}

/**
 * Emits a flight of marble steps rising along `+v` (`dirV = 1`, from `vStart` inward toward `-v` or vice versa)
 * or along `+u`, staying strictly grounded at `y`.
 */
function stepsAlongV(
  k: TgCityKit,
  u: number,
  vOuter: number,
  y: number,
  widthU: number,
  runV: number,
  totalH: number,
  stepCount: number,
  inwardSign: 1 | -1,
  color: string
): void {
  const n = Math.max(2, Math.round(stepCount));
  const safeRun = Math.max(0.3, runV);
  const safeW = Math.max(0.6, widthU);
  for (let i = 0; i < n; i++) {
    const sh = (totalH * (i + 1)) / n;
    const depth = safeRun * (1 - i / n);
    const cv = vOuter + inwardSign * (safeRun - depth * 0.5);
    k.box(
      u,
      cv,
      y,
      safeW,
      depth,
      Math.max(0.08, sh),
      shade(color, 0.96 + (i % 2) * 0.02),
      TG_SURF.travertineAshlar,
      TG_SURF.marblePaving
    );
  }
}

function stepsAlongU(
  k: TgCityKit,
  uOuter: number,
  v: number,
  y: number,
  runU: number,
  widthV: number,
  totalH: number,
  stepCount: number,
  inwardSign: 1 | -1,
  color: string
): void {
  const n = Math.max(2, Math.round(stepCount));
  const safeRun = Math.max(0.3, runU);
  const safeW = Math.max(0.6, widthV);
  for (let i = 0; i < n; i++) {
    const sh = (totalH * (i + 1)) / n;
    const depth = safeRun * (1 - i / n);
    const cu = uOuter + inwardSign * (safeRun - depth * 0.5);
    k.box(
      cu,
      v,
      y,
      depth,
      safeW,
      Math.max(0.08, sh),
      shade(color, 0.96 + (i % 2) * 0.02),
      TG_SURF.travertineAshlar,
      TG_SURF.marblePaving
    );
  }
}

// ---------------------------------------------------------------------------------------------------
// 1. BASILICA AEMILIA (BASILICA PAULLI) — `a-basilica-aemilia` (100m x 33m x 22m)
// ---------------------------------------------------------------------------------------------------
// North side of the Forum Romanum (`WIDE_FRONT`: `u` along 100m length, `+v` facing the Sacra Via):
// - Four-step Luna-marble crepidoma & polychrome *opus sectile* terrace (where 410 CE sack coins fused)
// - 16-bay two-storey marble *Porticus Gai et Luci* on `+v` flanked by projecting corner pavilions,
//   with engaged Doric lower order, *imagines clipeatae* gilt shields (Pliny NH 35.13), upper gallery,
//   inscribed attic, flat *solarium* terrace, and Phrygian-marble Parthian captive statues
// - Row of *Tabernae Novae* (*argentariae* bankers' shops) tucked behind the portico arcade
// - Soaring Basilica *Aula* behind (`v < 0`) with *cipollino*/*africano* interior aisles, Argiletum
//   rear Doric colonnade & timber *maenianum*, tall arched clerestory nave, and 5-span sagging kiln roof.
function buildBasilicaAemilia(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(8, ctx.p.L);
  const W = Math.max(6, ctx.p.W);
  const H = Math.max(4, ctx.p.H);
  const { y } = ctx.p;

  const marble = ctx.marble || TG_ROMAN_PALETTE.carraraMarble;
  const travertine = TG_ROMAN_PALETTE.travertine;
  const tufa = TG_ROMAN_PALETTE.anisTufa;
  const giallo = TG_ROMAN_PALETTE.gialloAntico;
  const porphyry = TG_ROMAN_PALETTE.porphyry;
  const cipollino = TG_ROMAN_PALETTE.cipollino;

  // 1. Stepped travertine & Luna-marble crepidoma grounded at y, strictly inside [-L/2..+L/2] x [-W/2..+W/2]
  const podH = Math.max(0.9, Math.min(1.45, H * 0.065));
  const baseL = L * 0.985;
  const baseW = W * 0.98;
  k.box(
    0,
    0,
    y,
    baseL,
    baseW,
    podH * 0.42,
    shade(travertine, 0.95),
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );
  const stairRunV = Math.min(2.2, W * 0.068);
  k.box(
    0,
    -stairRunV * 0.45,
    y + podH * 0.42,
    baseL * 0.985,
    baseW - stairRunV * 0.9,
    podH * 0.58,
    marble,
    TG_SURF.grandAshlar,
    TG_SURF.opusSectileSquare
  );
  stepsAlongV(
    k,
    0,
    baseW * 0.5,
    y,
    baseL * 0.92,
    stairRunV,
    podH,
    5,
    -1,
    marble
  );
  const topY = y + podH;

  // 2. Porticus Gai et Luci (+v Forum facade) & Tabernae Novae
  const porticoSpanL = L * 0.84;
  const pavW = Math.max(0.8, L * 0.068);
  const bays = Math.max(6, Math.min(16, Math.round(porticoSpanL / 5.3)));
  const tier1H = H * 0.275;
  const tier2H = H * 0.225;
  const atticH = H * 0.082;
  const porticoFrontV = W * 0.405;
  const porticoDepth = W * 0.16;
  const porticoCenterV = porticoFrontV - porticoDepth * 0.5;

  // Lower Doric arcade along Sacra Via
  safeArcade(
    k,
    0,
    porticoFrontV,
    topY,
    porticoSpanL,
    1.25,
    tier1H * 0.86,
    bays,
    0.62,
    0.6,
    marble,
    0,
    TG_SURF.grandAshlar
  );
  // Engaged Doric columns along the ground-floor piers
  const colFrontV = Math.min(W * 0.465, porticoFrontV + 0.72);
  const colR1 = Math.max(0.24, Math.min(0.46, (porticoSpanL / Math.max(1, bays)) * 0.08));
  k.colRow(
    -porticoSpanL * 0.5 + 0.35,
    colFrontV,
    porticoSpanL * 0.5 - 0.35,
    colFrontV,
    bays + 1,
    topY,
    tier1H * 0.86,
    colR1,
    "doric",
    shade(marble, 1.02)
  );

  // Doric entablature with triglyph-metope belt & M. Aemilius Lepidus's gilt-bronze imagines clipeatae
  const ent1Y = topY + tier1H * 0.86;
  const ent1H = tier1H * 0.14;
  k.box(0, porticoFrontV, ent1Y, porticoSpanL + 0.4, 1.65, ent1H * 0.62, shade(marble, 0.95), TG_SURF.grandAshlar);
  k.box(0, porticoFrontV + 0.12, ent1Y + ent1H * 0.62, porticoSpanL + 0.8, 1.95, ent1H * 0.38, shade(marble, 1.04));

  const bayW = porticoSpanL / Math.max(1, bays);
  for (let i = 0; i < bays; i++) {
    const bu = -porticoSpanL * 0.5 + (i + 0.5) * bayW;
    // Gilt-bronze ancestor shield (imago clipeata) over every second bay
    if (i % 2 === 0) {
      k.box(
        bu,
        porticoFrontV + 0.74,
        ent1Y + ent1H * 0.08,
        Math.min(0.68, bayW * 0.16),
        0.16,
        Math.min(0.68, ent1H * 0.56),
        TG_ROMAN_PALETTE.giltBronze,
        undefined,
        undefined,
        0,
        true
      );
    }
  }

  // Row of Tabernae Novae (bankers' argentariae) structurally backing onto the Basilica Hall
  const tabernaeV = porticoFrontV - porticoDepth * 0.78;
  const tabernaeD = Math.max(2.6, porticoDepth * 0.88);
  k.quoinedWallBox(0, tabernaeV, topY, porticoSpanL, tabernaeD, tier1H + tier2H * 0.85, {
    wallColor: mix(tufa, travertine, 0.55),
    quoinColor: marble,
    dadoColor: TG_ROMAN_PALETTE.pompeianRed,
    floors: 2,
    quoins: true,
  });
  // Bankers' shop portals & oak pergula lintels opening into the portico
  const shopCount = Math.max(4, Math.min(12, Math.round(bays * 0.75)));
  const shopStep = (porticoSpanL * 0.88) / Math.max(1, shopCount - 1);
  for (let s = 0; s < shopCount; s++) {
    const su = -porticoSpanL * 0.44 + s * shopStep;
    k.box(
      su,
      tabernaeV + tabernaeD * 0.5 + 0.06,
      topY + 0.08,
      Math.min(1.65, bayW * 0.36),
      0.18,
      tier1H * 0.52,
      TG_ROMAN_PALETTE.darkTimber,
      TG_SURF.timberGrain,
      undefined,
      0,
      true
    );
    k.box(
      su,
      tabernaeV + tabernaeD * 0.5 + 0.12,
      topY + tier1H * 0.52 + 0.08,
      Math.min(2.05, bayW * 0.44),
      0.24,
      0.22,
      TG_ROMAN_PALETTE.agedOak,
      TG_SURF.timberGrain,
      undefined,
      0,
      true
    );
  }

  // Upper storey marble arcade & balustrade of the Porticus Gai et Luci
  const tier2Y = topY + tier1H;
  safeArcade(
    k,
    0,
    porticoFrontV,
    tier2Y,
    porticoSpanL,
    1.18,
    tier2H * 0.86,
    bays,
    0.58,
    0.58,
    marble,
    0,
    TG_SURF.grandAshlar
  );
  k.colRow(
    -porticoSpanL * 0.5 + 0.35,
    colFrontV - 0.06,
    porticoSpanL * 0.5 - 0.35,
    colFrontV - 0.06,
    bays + 1,
    tier2Y,
    tier2H * 0.86,
    colR1 * 0.86,
    "ionic",
    shade(marble, 1.02)
  );
  // Carved marble transenna balustrade along upper arches
  k.box(
    0,
    porticoFrontV + 0.04,
    tier2Y + 0.04,
    porticoSpanL - 0.4,
    0.34,
    tier2H * 0.19,
    shade(marble, 0.94),
    TG_SURF.travertineAshlar,
    undefined,
    0,
    true
  );

  // Upper entablature, inscribed Attic, Solarium roof terrace, & polychrome Parthian statues
  const ent2Y = tier2Y + tier2H * 0.86;
  const ent2H = tier2H * 0.14;
  k.box(0, porticoCenterV, ent2Y, porticoSpanL + 0.5, porticoDepth, ent2H, shade(marble, 1.03), TG_SURF.grandAshlar, TG_SURF.marblePaving);

  const atticY = tier2Y + tier2H;
  k.box(0, porticoFrontV - 0.1, atticY, porticoSpanL, 1.35, atticH, shade(marble, 0.98), TG_SURF.grandAshlar);
  k.box(0, porticoFrontV, atticY + atticH, porticoSpanL + 0.7, 1.75, 0.32, shade(marble, 1.05), undefined, TG_SURF.marblePaving);
  // Flat paved solarium roof deck behind the attic parapet
  k.box(
    0,
    porticoCenterV - 0.3,
    atticY,
    porticoSpanL + pavW * 1.8,
    porticoDepth * 0.92,
    0.38,
    shade(travertine, 1.02),
    TG_SURF.travertineAshlar,
    TG_SURF.opusSectileSquare
  );

  // Polychrome Phrygian-marble (porphyry & giallo antico) Parthian captive statues along the attic
  const statueStep = Math.max(2, Math.round(bays / 7));
  for (let i = 1; i < bays; i += statueStep) {
    const su = -porticoSpanL * 0.5 + i * bayW;
    const captiveColor = Math.floor(i / statueStep) % 2 === 0 ? porphyry : giallo;
    k.statue(
      su,
      porticoFrontV + 0.05,
      atticY + atticH + 0.32,
      Math.min(2.15, H * 0.095),
      captiveColor,
      false,
      false
    );
  }

  // Projecting corner pavilions (Chalcidica) framing both ends of the Porticus Gai et Luci
  const pavH = tier1H + tier2H + atticH + 0.45;
  for (const su of [-1, 1] as const) {
    const pu = su * (porticoSpanL * 0.5 + pavW * 0.48);
    k.quoinedWallBox(pu, porticoCenterV + 0.18, topY, pavW, porticoDepth + 0.55, pavH, {
      wallColor: marble,
      quoinColor: shade(travertine, 0.98),
      floors: 2,
      quoins: true,
    });
    // Dedicatory inscription tablet to Gaius & Lucius Caesar
    k.box(
      pu,
      porticoFrontV + 0.56,
      atticY - 0.15,
      pavW * 0.72,
      0.18,
      atticH * 0.78,
      giallo,
      undefined,
      undefined,
      0,
      true
    );
    k.saggingGableRoof(pu, porticoCenterV + 0.18, topY + pavH, pavW * 0.92, porticoDepth + 0.3, Math.max(1.1, pavW * 0.22), {
      gableWallColor: marble,
      eaveOverhang: 0.28,
      segments: 2,
      antefixes: true,
    });
  }

  // 3. Great Basilica Hall (Aula Paulli) & Soaring Clerestory Nave (-v zone)
  const hallCenterV = -W * 0.095;
  const hallL = L * 0.91;
  const hallW = W * 0.64;
  const aisleH = H * 0.55;

  k.quoinedWallBox(0, hallCenterV, topY, hallL, hallW, aisleH, {
    wallColor: shade(marble, 0.96),
    quoinColor: travertine,
    dadoColor: shade(cipollino, 0.92),
    surf: makeFacadeSurf(FACADE.townhouse, aisleH * 0.5, topY, 4.6, true),
    floors: 2,
    quoins: true,
  });

  // Side-aisle kiln-terracotta lean-to / hipped roof shoulders
  k.hip(
    0,
    hallCenterV,
    topY + aisleH,
    hallL + 0.5,
    hallW + 0.5,
    Math.max(1.4, hallW * 0.12),
    k.pickKilnTile(),
    TG_SURF.terracottaRoof
  );

  // Rear (-v) Argiletum / Forum Transitorium Doric colonnade & entrance portals
  const rearFaceV = hallCenterV - hallW * 0.5;
  const rearColV = Math.max(-W * 0.465, rearFaceV - 0.55);
  const rearCols = Math.max(8, Math.round(hallL / 5.4));
  k.colRow(
    -hallL * 0.46,
    rearColV,
    hallL * 0.46,
    rearColV,
    rearCols,
    topY,
    aisleH * 0.54,
    colR1 * 0.92,
    "doric",
    cipollino
  );
  k.box(
    0,
    (rearFaceV + rearColV) * 0.5,
    topY + aisleH * 0.54,
    hallL * 0.94,
    Math.abs(rearFaceV - rearColV) + 0.75,
    0.48,
    travertine,
    TG_SURF.travertineAshlar
  );
  // Cozy Tiny Glade timber curator's maenianum balcony on the west Argiletum corner
  if (topY + aisleH * 0.62 > y + 3.2) {
    k.maenianum(
      -hallL * 0.34,
      rearFaceV - 0.52,
      topY + aisleH * 0.62,
      Math.min(4.4, hallL * 0.08),
      1.05,
      Math.PI
    );
  }

  // Central Clerestory Nave rising above the aisles
  const naveL = L * 0.85;
  const naveW = W * 0.33;
  const clerestoryBaseY = topY + aisleH * 0.86;
  const naveEaveY = y + H * 0.835;
  const clerestoryH = Math.max(2.6, naveEaveY - clerestoryBaseY);
  const clerestoryBays = Math.max(6, Math.min(14, Math.round(naveL / 6.0)));

  // Solid inner core + clerestory arched window walls
  k.box(0, hallCenterV, clerestoryBaseY, naveL - 0.8, naveW - 0.9, clerestoryH, shade(tufa, 0.92), TG_SURF.grandAshlar);
  for (const sv of [-1, 1] as const) {
    const cv = hallCenterV + sv * (naveW * 0.5 - 0.38);
    safeArcade(
      k,
      0,
      cv,
      clerestoryBaseY + clerestoryH * 0.12,
      naveL,
      0.82,
      clerestoryH * 0.76,
      clerestoryBays,
      0.52,
      0.56,
      marble,
      0,
      TG_SURF.grandAshlar
    );
    k.colRow(
      -naveL * 0.48,
      cv + sv * 0.42,
      naveL * 0.48,
      cv + sv * 0.42,
      clerestoryBays + 1,
      clerestoryBaseY + clerestoryH * 0.12,
      clerestoryH * 0.76,
      0.26,
      "corinthian",
      giallo
    );
  }
  // Short-end clerestory gable walls & cornice
  for (const su of [-1, 1] as const) {
    k.box(
      su * (naveL * 0.5 - 0.4),
      hallCenterV,
      clerestoryBaseY,
      0.85,
      naveW,
      clerestoryH,
      marble,
      TG_SURF.grandAshlar
    );
  }
  k.box(
    0,
    hallCenterV,
    naveEaveY - 0.42,
    naveL + 0.7,
    naveW + 0.7,
    0.44,
    shade(marble, 1.05),
    TG_SURF.grandAshlar
  );

  // 5-segment Tiny Glade sagging 6-swatch kiln terracotta roof over the Aula nave
  const naveRoofH = Math.max(1.8, H * 0.165);
  k.saggingGableRoof(
    0,
    hallCenterV,
    naveEaveY,
    naveL,
    naveW,
    naveRoofH,
    {
      gableWallColor: marble,
      eaveOverhang: 0.38,
      segments: 5,
      sagAmount: Math.min(0.28, naveRoofH * 0.08),
      antefixes: true,
    }
  );

  // 4. Honorific statues on grounded parotid pedestals, moss cushions, & climbing Hedera ivy
  const statH = Math.min(2.8, H * 0.13);
  for (const su of [-1, 1] as const) {
    const statU = su * (porticoSpanL * 0.5 + pavW * 0.45);
    const statV = Math.min(W * 0.455, porticoFrontV + 0.95);
    // Grounded travertine parotid sub-pedestal rising through the front steps to topY
    k.box(
      statU,
      statV,
      y,
      statH * 0.62,
      statH * 0.62,
      podH,
      travertine,
      TG_SURF.travertineAshlar,
      TG_SURF.marblePaving
    );
    k.statue(
      statU,
      statV,
      topY,
      statH,
      TG_ROMAN_PALETTE.giltBronze,
      true,
      true
    );
    k.mossCushions(
      su * (hallL * 0.42),
      rearFaceV - 0.3,
      topY + 0.06,
      2.4,
      0.9,
      5,
      0.38
    );
    k.climbingIvy(
      su * (hallL * 0.46),
      rearFaceV - 0.08,
      topY + 0.1,
      Math.min(7.5, aisleH * 0.68),
      -Math.PI * 0.5
    );
  }
  k.mossCushions(0, porticoCenterV, atticY + 0.44, porticoSpanL * 0.5, 1.6, 6, 0.34);

  return k.out;
}

// ---------------------------------------------------------------------------------------------------
// 2. BASILICA JULIA — `a-basilica-julia` (101m x 49m x 20m)
// ---------------------------------------------------------------------------------------------------
// South side of the Forum Romanum (`WIDE_FRONT`: `u` along 101m length, `+v` facing Sacra Via):
// - Seven-stepped asymmetric Luna-marble podium with incised *tabulae lusoriae* game boards on the steps
// - Open concentric 2-storey marble courthouse arcades on ALL FOUR SIDES (18 x 8 bays), engaged Doric
//   lower order and Ionic upper *maenianum* spectators' gallery (Pliny Ep. 6.33)
// - Stepped Diocletianic *opus testaceum* brick-and-travertine inner ambulatory ring with pier buttresses
// - Central *centumviral* clerestory hall (housing four tribunals) under a 5-span sagging kiln roof
// - Honorific bronze statues of Polyclitus & Timarchus along the Sacra Via steps, moss & ivy accents.
function buildBasilicaJulia(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(8, ctx.p.L);
  const W = Math.max(6, ctx.p.W);
  const H = Math.max(4, ctx.p.H);
  const { y } = ctx.p;

  const marble = ctx.marble || TG_ROMAN_PALETTE.carraraMarble;
  const travertine = TG_ROMAN_PALETTE.travertine;
  const brick = TG_ROMAN_PALETTE.opusBrick;
  const brickDark = TG_ROMAN_PALETTE.opusBrickDark;
  const giallo = TG_ROMAN_PALETTE.gialloAntico;
  const peperino = TG_ROMAN_PALETTE.peperino;

  // 1. Stepped marble courthouse podium with Sacra Via (+v) & Vicus Tuscus (+u) step aprons
  const podH = Math.max(1.0, Math.min(1.85, H * 0.09));
  const baseL = L * 0.985;
  const baseW = W * 0.985;
  const frontStepV = Math.min(3.2, W * 0.068);
  const eastStepU = Math.min(2.6, L * 0.03);

  // Grounded travertine foundation plinth
  k.box(
    0,
    0,
    y,
    baseL,
    baseW,
    podH * 0.3,
    shade(travertine, 0.95),
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );
  // Main podium platform paved in polychrome opus sectile (visible through open arches)
  const platL = baseL - eastStepU;
  const platW = baseW - frontStepV;
  const platU = -eastStepU * 0.5;
  const platV = -frontStepV * 0.5;
  k.box(
    platU,
    platV,
    y + podH * 0.3,
    platL,
    platW,
    podH * 0.7,
    marble,
    TG_SURF.grandAshlar,
    TG_SURF.opusSectileSquare
  );

  // Seven marble steps along Sacra Via (+v) and east Vicus Tuscus (+u)
  stepsAlongV(k, platU, baseW * 0.5, y, platL * 0.96, frontStepV, podH, 7, -1, marble);
  stepsAlongU(k, baseL * 0.5, platV, y, eastStepU, platW * 0.92, podH, 7, -1, marble);

  // Scratched tabulae lusoriae (ludus latrunculorum & rota game boards) on the flat Sacra Via top landing apron
  const boardCount = 8;
  const boardV = platV + platW * 0.5 - 0.55;
  for (let b = 0; b < boardCount; b++) {
    const bu = platU - platL * 0.38 + (b * (platL * 0.76)) / Math.max(1, boardCount - 1);
    const isRoundRota = b % 2 === 1;
    if (isRoundRota) {
      k.cyl(
        bu,
        boardV,
        y + podH + 0.01,
        0.34,
        0.04,
        peperino,
        12,
        undefined,
        TG_SURF.opusSectileSquare,
        TG_SURF.opusSectileSquare,
        true
      );
    } else {
      k.box(
        bu,
        boardV,
        y + podH + 0.01,
        0.66,
        0.54,
        0.04,
        giallo,
        undefined,
        TG_SURF.opusSectileSquare,
        0.08 * ((b % 3) - 1),
        true
      );
    }
  }

  const topY = y + podH;

  // 2. Outer Concentric Two-Storey Luna-Marble Arcades (18 bays long x 8 bays wide, all 4 sides!)
  const outerL = platL * 0.91;
  const outerW = platW * 0.89;
  const nLong = Math.max(8, Math.min(18, Math.round(outerL / 5.05)));
  const nShort = Math.max(4, Math.min(8, Math.round(outerW / 5.3)));

  const tier1H = H * 0.295;
  const tier2H = H * 0.245;
  const colR1 = Math.max(0.24, Math.min(0.44, (outerL / nLong) * 0.082));

  // Long sides (+v Sacra Via and -v Piazza/Velabrum)
  for (const sv of [-1, 1] as const) {
    const fv = platV + sv * (outerW * 0.5 - 0.62);
    const cv = platV + sv * (outerW * 0.5 + 0.08);
    // Ground floor Doric arcade
    safeArcade(k, platU, fv, topY, outerL, 1.24, tier1H * 0.86, nLong, 0.62, 0.58, marble, 0, TG_SURF.grandAshlar);
    k.colRow(
      platU - outerL * 0.5 + 0.4,
      cv,
      platU + outerL * 0.5 - 0.4,
      cv,
      nLong + 1,
      topY,
      tier1H * 0.86,
      colR1,
      "doric",
      shade(marble, 1.02)
    );
    // Upper floor Ionic spectators' gallery arcade
    const y2 = topY + tier1H;
    safeArcade(k, platU, fv, y2, outerL, 1.15, tier2H * 0.86, nLong, 0.58, 0.56, marble, 0, TG_SURF.grandAshlar);
    k.colRow(
      platU - outerL * 0.5 + 0.4,
      cv - sv * 0.05,
      platU + outerL * 0.5 - 0.4,
      cv - sv * 0.05,
      nLong + 1,
      y2,
      tier2H * 0.86,
      colR1 * 0.85,
      "ionic",
      shade(marble, 1.02)
    );
    // Gallery marble parapet railing
    k.box(
      platU,
      fv + sv * 0.05,
      y2 + 0.04,
      outerL - 0.6,
      0.32,
      tier2H * 0.2,
      shade(marble, 0.94),
      TG_SURF.travertineAshlar,
      undefined,
      0,
      true
    );
  }

  // Short sides (-u Vicus Iugarius and +u Vicus Tuscus)
  for (const su of [-1, 1] as const) {
    const fu = platU + su * (outerL * 0.5 - 0.62);
    const cu = platU + su * (outerL * 0.5 + 0.08);
    safeArcade(
      k,
      fu,
      platV,
      topY,
      outerW - 2.2,
      1.24,
      tier1H * 0.86,
      nShort,
      0.62,
      0.58,
      marble,
      Math.PI * 0.5,
      TG_SURF.grandAshlar
    );
    k.colRow(
      cu,
      platV - outerW * 0.5 + 1.4,
      cu,
      platV + outerW * 0.5 - 1.4,
      nShort + 1,
      topY,
      tier1H * 0.86,
      colR1,
      "doric",
      shade(marble, 1.02)
    );
    const y2 = topY + tier1H;
    safeArcade(
      k,
      fu,
      platV,
      y2,
      outerW - 2.2,
      1.15,
      tier2H * 0.86,
      nShort,
      0.58,
      0.56,
      marble,
      Math.PI * 0.5,
      TG_SURF.grandAshlar
    );
    k.colRow(
      cu - su * 0.05,
      platV - outerW * 0.5 + 1.4,
      cu - su * 0.05,
      platV + outerW * 0.5 - 1.4,
      nShort + 1,
      y2,
      tier2H * 0.86,
      colR1 * 0.85,
      "ionic",
      shade(marble, 1.02)
    );
    // Matching upper gallery marble transenna parapet along the short Vicus facades
    k.box(
      fu + su * 0.05,
      platV,
      y2 + 0.04,
      0.32,
      outerW - 2.6,
      tier2H * 0.2,
      shade(marble, 0.94),
      TG_SURF.travertineAshlar,
      undefined,
      0,
      true
    );
  }

  // Continuous Doric 1st-storey entablature & Ionic 2nd-storey cornice + flat ambulatory promenade ring
  const ambBand = Math.max(2.6, Math.min(outerL, outerW) * 0.14);
  for (const [ey, eh] of [
    [topY + tier1H * 0.86, tier1H * 0.14],
    [topY + tier1H + tier2H * 0.86, tier2H * 0.14],
  ] as const) {
    for (const sv of [-1, 1] as const) {
      k.box(
        platU,
        platV + sv * (outerW * 0.5 - ambBand * 0.5 + 0.18),
        ey,
        outerL + 0.6,
        ambBand,
        eh,
        shade(marble, 1.03),
        TG_SURF.grandAshlar,
        TG_SURF.marblePaving
      );
    }
    for (const su of [-1, 1] as const) {
      k.box(
        platU + su * (outerL * 0.5 - ambBand * 0.5 + 0.18),
        platV,
        ey,
        ambBand,
        outerW - ambBand * 1.6,
        eh,
        shade(marble, 1.03),
        TG_SURF.grandAshlar,
        TG_SURF.marblePaving
      );
    }
  }

  // Attic balustrade & corner acroterion piers around the outer roof terrace
  const terraceY = topY + tier1H + tier2H;
  for (const su of [-1, 1] as const) {
    for (const sv of [-1, 1] as const) {
      const pu = platU + su * (outerL * 0.5 - 0.7);
      const pv = platV + sv * (outerW * 0.5 - 0.7);
      k.box(pu, pv, terraceY, 1.6, 1.6, 1.15, travertine, TG_SURF.travertineAshlar);
      k.statue(pu, pv, terraceY + 1.15, Math.min(2.1, H * 0.1), TG_ROMAN_PALETTE.agedBronze, false, false);
    }
  }

  // 3. Inner Concentric Aisle & Diocletianic Opus Testaceum Brick Pier Buttressing
  const midL = outerL * 0.76;
  const midW = outerW * 0.66;
  const midH = H * 0.64;

  k.quoinedWallBox(platU, platV, topY, midL, midW, midH, {
    wallColor: mix(brick, travertine, 0.32),
    quoinColor: travertine,
    dadoColor: shade(giallo, 0.92),
    surf: TG_SURF.opusTestaceum,
    floors: 2,
    quoins: true,
  });

  // Radial Diocletianic brick-and-travertine buttress piers support continuous inner-aisle eave beams
  const aisleRoofY = topY + midH;
  const eaveEntablatureH = Math.min(0.48, (aisleRoofY - terraceY) * 0.24);
  const buttressH = aisleRoofY - terraceY - eaveEntablatureH;
  const buttressN = 6;
  for (let i = 0; i < buttressN; i++) {
    const bu = platU - midL * 0.4 + (i * (midL * 0.8)) / Math.max(1, buttressN - 1);
    for (const sv of [-1, 1] as const) {
      const spanV = (outerW - midW) * 0.44;
      const bv = platV + sv * (midW * 0.5 + spanV * 0.5);
      k.box(bu, bv, terraceY, 0.95, spanV, buttressH, brickDark, TG_SURF.opusTestaceum, undefined, 0, true);
    }
  }
  for (const sv of [-1, 1] as const) {
    const spanV = (outerW - midW) * 0.44;
    const bv = platV + sv * (midW * 0.5 + spanV * 0.5);
    k.box(
      platU,
      bv,
      aisleRoofY - eaveEntablatureH,
      midL * 0.8 + 0.95,
      spanV,
      eaveEntablatureH,
      shade(marble, 1.03),
      TG_SURF.grandAshlar,
      TG_SURF.marblePaving
    );
  }

  // Inner aisle hipped terracotta roof skirt
  k.hip(
    platU,
    platV,
    aisleRoofY,
    midL + 0.7,
    midW + 0.7,
    Math.max(1.3, midW * 0.1),
    k.pickKilnTile(),
    TG_SURF.terracottaRoof
  );

  // Judicial herald's cantilevered oak maenianum on the west Vicus Iugarius facade
  if (topY + tier1H + 0.2 > y + 3.0) {
    k.maenianum(
      platU - outerL * 0.5 - 0.38,
      platV,
      topY + tier1H + 0.2,
      Math.min(4.8, outerW * 0.14),
      0.95,
      -Math.PI * 0.5
    );
  }

  // 4. Central Centumviral Clerestory Hall (Four Tribunals under Sagging Kiln Roof)
  const naveL = outerL * 0.58;
  const naveW = outerW * 0.38;
  const clerestoryBaseY = topY + midH * 0.9;
  const naveEaveY = y + H * 0.825;
  const clerestoryH = Math.max(2.4, naveEaveY - clerestoryBaseY);
  const cBaysLong = Math.max(5, Math.min(11, Math.round(naveL / 5.4)));
  const cBaysShort = Math.max(3, Math.min(5, Math.round(naveW / 4.8)));

  // Solid upper hall core + 4-tribunal cross-ridge transverse tie bands
  k.box(platU, platV, clerestoryBaseY, naveL - 0.8, naveW - 0.8, clerestoryH, shade(brick, 1.04), TG_SURF.opusTestaceum);
  for (const sv of [-1, 1] as const) {
    const cv = platV + sv * (naveW * 0.5 - 0.36);
    safeArcade(
      k,
      platU,
      cv,
      clerestoryBaseY + clerestoryH * 0.12,
      naveL,
      0.78,
      clerestoryH * 0.74,
      cBaysLong,
      0.54,
      0.56,
      marble,
      0,
      TG_SURF.grandAshlar
    );
  }
  for (const su of [-1, 1] as const) {
    const cu = platU + su * (naveL * 0.5 - 0.36);
    safeArcade(
      k,
      cu,
      platV,
      clerestoryBaseY + clerestoryH * 0.12,
      naveW - 1.2,
      0.78,
      clerestoryH * 0.74,
      cBaysShort,
      0.52,
      0.55,
      marble,
      Math.PI * 0.5,
      TG_SURF.grandAshlar
    );
  }
  k.box(platU, platV, naveEaveY - 0.4, naveL + 0.65, naveW + 0.65, 0.42, shade(marble, 1.04), TG_SURF.grandAshlar);

  // 5-span Tiny Glade sagging kiln-terracotta courthouse roof
  const naveRoofH = Math.max(1.7, H * 0.17);
  k.saggingGableRoof(platU, platV, naveEaveY, naveL, naveW, naveRoofH, {
    gableWallColor: marble,
    eaveOverhang: 0.38,
    segments: 5,
    sagAmount: Math.min(0.26, naveRoofH * 0.08),
    antefixes: true,
  });

  // 5. Polyclitus & Timarchus statues along Sacra Via steps + Tiny Glade moss & ivy
  for (const frac of [-0.36, -0.12, 0.12, 0.36] as const) {
    k.statue(
      platU + outerL * frac,
      Math.min(W * 0.46, platV + outerW * 0.5 + 0.95),
      topY,
      Math.min(2.6, H * 0.125),
      frac < 0 ? TG_ROMAN_PALETTE.agedBronze : TG_ROMAN_PALETTE.giltBronze,
      false,
      true
    );
  }
  k.mossCushions(platU, platV - outerW * 0.5 - 0.25, topY + 0.06, outerL * 0.55, 0.8, 7, 0.38);
  k.mossCushions(platU, platV + midW * 0.5 + 0.8, terraceY + 0.24, midL * 0.5, 1.1, 5, 0.34);
  k.climbingIvy(platU - midL * 0.46, platV - midW * 0.5 - 0.06, terraceY + 0.1, Math.min(5.2, midH * 0.42), -Math.PI * 0.5);
  k.climbingIvy(platU + outerL * 0.48, platV - outerW * 0.42, topY + 0.1, Math.min(6.4, tier1H * 0.92), 0);

  return k.out;
}

// ---------------------------------------------------------------------------------------------------
// 3. TEMPLE OF CASTOR AND POLLUX — `a-temple-castor` (50m x 32m x 26m)
// ---------------------------------------------------------------------------------------------------
// Southeast corner of the Forum Romanum (`temple` frame: `u` along 50m length, `+u` facing Forum):
// - Towering ~6.6m concrete-and-tufa podium clad in Luna marble, pierced along both flanks (`-v`/`+v`)
//   by vaulted strongroom *loculi* (Office of Weights & Measures / *pondera* and treasury booths)
// - Projecting front speaker's *rostra* / *tribunal* (`+u`) reached by twin lateral stairs from the
//   Forum, plus monumental central upper stairs flanked by equestrian Dioscuri *parotid* pedestals
// - Full peripteral octastyle Corinthian colonnade (`8 x 11` fluted columns, including the iconic
//   Three Sisters on the east flank!) around a recessed ashlar *cella* with colossal bronze doors
// - Deep Tiberian entablature, sculpted pediment, 4-span sagging kiln-tile roof, & gilt Dioscuri acroteria.
function buildTempleCastor(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(8, ctx.p.L);
  const W = Math.max(6, ctx.p.W);
  const H = Math.max(4, ctx.p.H);
  const { y } = ctx.p;

  const marble = ctx.marble || TG_ROMAN_PALETTE.carraraMarble;
  const travertine = TG_ROMAN_PALETTE.travertine;
  const tufa = TG_ROMAN_PALETTE.anisTufa;
  const giallo = TG_ROMAN_PALETTE.gialloAntico;
  const bronze = TG_ROMAN_PALETTE.agedBronze;
  const gilt = TG_ROMAN_PALETTE.giltBronze;

  // 1. High ~6.6m Podium with Lateral Pondera Loculi & Projecting Front Speaker's Rostra
  const podH = H * 0.255;
  const rostraH = podH * 0.52;
  const rostraTopY = y + rostraH;
  const podW = W * 0.88;
  const mainPodL = L * 0.74;
  const mainPodU = -L * 0.485 + mainPodL * 0.5; // [-0.485 L .. +0.255 L]

  // Grounded travertine/tufa base plinth spanning full temple + rostra footprint
  k.box(
    0,
    0,
    y,
    L * 0.97,
    W * 0.94,
    podH * 0.14,
    shade(travertine, 0.94),
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );

  // Main high podium die & crowning cornice
  k.box(
    mainPodU,
    0,
    y + podH * 0.14,
    mainPodL,
    podW,
    podH * 0.73,
    marble,
    TG_SURF.grandAshlar
  );
  k.box(
    mainPodU,
    0,
    y + podH * 0.87,
    mainPodL + 0.65,
    podW + 0.65,
    podH * 0.13,
    shade(marble, 1.04),
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );

  // Lateral vaulted strongroom loculi (Office of Weights & Measures / treasury booths) on -v and +v flanks
  const loculiCount = Math.max(5, Math.min(11, Math.round(mainPodL / 3.8)));
  const locStep = (mainPodL * 0.86) / Math.max(1, loculiCount - 1);
  for (const sv of [-1, 1] as const) {
    const flankV = sv * (podW * 0.5 + 0.08);
    for (let i = 0; i < loculiCount; i++) {
      const lu = mainPodU - mainPodL * 0.43 + i * locStep;
      // Pilaster framing between loculi
      k.box(
        lu - locStep * 0.46,
        flankV,
        y + podH * 0.14,
        0.46,
        0.28,
        podH * 0.73,
        shade(travertine, 1.01),
        TG_SURF.travertineAshlar,
        undefined,
        0,
        true
      );
      // Bronze-grilled treasury / pondera chamber door
      k.box(
        lu,
        flankV - sv * 0.03,
        y + podH * 0.16,
        Math.min(1.45, locStep * 0.52),
        0.18,
        podH * 0.46,
        bronze,
        TG_SURF.timberGrain,
        undefined,
        0,
        true
      );
      // Travertine lintel over chamber door
      k.box(
        lu,
        flankV + sv * 0.03,
        y + podH * 0.62,
        Math.min(1.75, locStep * 0.62),
        0.24,
        0.24,
        travertine,
        TG_SURF.travertineAshlar,
        undefined,
        0,
        true
      );
      if (i === loculiCount - 1) {
        // Closing end pilaster on the +u side of the final loculus bay
        k.box(
          lu + locStep * 0.46,
          flankV,
          y + podH * 0.14,
          0.46,
          0.28,
          podH * 0.73,
          shade(travertine, 1.01),
          TG_SURF.travertineAshlar,
          undefined,
          0,
          true
        );
      }
    }
  }

  // Front Speaker's Tribunal / Rostra (+u from +0.255 L to +0.475 L) & Twin Lateral Stairs
  const frontZoneL = L * 0.22;
  const frontZoneU = mainPodU + mainPodL * 0.5 + frontZoneL * 0.5;
  const upperStairRun = frontZoneL * 0.54;
  const rostraDeckL = frontZoneL * 0.46;
  const rostraU = mainPodU + mainPodL * 0.5 + upperStairRun + rostraDeckL * 0.5;
  const latStairW = podW * 0.16;
  const rostraCoreW = podW - latStairW * 2;

  // Projecting Speaker's Tribunal deck at rostraH
  k.box(
    frontZoneU,
    0,
    y + podH * 0.14,
    frontZoneL,
    rostraCoreW,
    rostraH - podH * 0.14,
    marble,
    TG_SURF.grandAshlar,
    TG_SURF.opusSectileSquare
  );
  // Speaker's front marble balustrade (plutei) along +u edge of the tribunal
  for (const sv of [-1, 1] as const) {
    k.box(
      rostraU + rostraDeckL * 0.5 - 0.2,
      sv * (rostraCoreW * 0.3),
      rostraTopY,
      0.34,
      rostraCoreW * 0.34,
      Math.min(0.92, podH * 0.16),
      shade(marble, 0.98),
      TG_SURF.grandAshlar,
      undefined,
      0,
      true
    );
  }

  // Twin lateral staircases ascending from Forum ground (y) onto the speaker's tribunal (rostraTopY)
  for (const sv of [-1, 1] as const) {
    const latV = sv * (rostraCoreW * 0.5 + latStairW * 0.5);
    stepsAlongV(
      k,
      rostraU,
      sv * (podW * 0.5),
      y,
      rostraDeckL * 0.92,
      latStairW,
      rostraH,
      7,
      (-sv) as 1 | -1,
      marble
    );
    // Parotid cheek-walls flanking the upper central staircase
    k.box(
      mainPodU + mainPodL * 0.5 + upperStairRun * 0.5,
      latV,
      y + podH * 0.14,
      upperStairRun,
      latStairW,
      podH * 0.86,
      marble,
      TG_SURF.grandAshlar,
      TG_SURF.marblePaving
    );
    // Equestrian bronze statues of Castor & Pollux on the front cheek-wall piers
    k.statue(
      mainPodU + mainPodL * 0.5 + upperStairRun * 0.72,
      latV,
      y + podH,
      Math.min(3.1, podH * 0.52),
      gilt,
      true,
      false
    );
  }

  // Monumental central upper flight ascending from speaker's tribunal (rostraTopY) to pronaos (podTopY)
  stepsAlongU(
    k,
    mainPodU + mainPodL * 0.5 + upperStairRun,
    0,
    rostraTopY,
    upperStairRun,
    rostraCoreW * 0.96,
    podH - rostraH,
    9,
    -1,
    marble
  );

  const podTopY = y + podH;

  // 2. Peripteral Octastyle Corinthian Colonnade (8 x 11 Free-Standing Fluted Columns)
  const nFront = Math.max(6, Math.min(10, ctx.lm?.columns ?? 8));
  const nSide = Math.max(9, Math.round(nFront * 1.375)); // 11 columns for octastyle
  const periL = mainPodL * 0.92;
  const periW = podW * 0.9;
  const colH = H * 0.455;
  const spW = periW / Math.max(1, nFront - 1);
  const spL = periL / Math.max(1, nSide - 1);
  const colR = Math.max(0.32, Math.min(0.74, spW * 0.185));
  const plinthH = Math.min(0.55, colH * 0.048);

  const placePeristyleCol = (cu: number, cv: number, tint = marble) => {
    k.box(cu, cv, podTopY, colR * 2.45, colR * 2.45, plinthH, shade(marble, 0.97), TG_SURF.grandAshlar, undefined, 0, false);
    k.col(cu, cv, podTopY + plinthH, colR, colH - plinthH, "corinthian", tint);
  };

  const uRear = mainPodU - periL * 0.5;
  const uFront = mainPodU + periL * 0.5;
  const vLeft = -periW * 0.5;
  const vRight = periW * 0.5;

  // Front (+u) and rear (-u) octastyle rows (8 columns each)
  for (let i = 0; i < nFront; i++) {
    const cv = vLeft + i * spW;
    placePeristyleCol(uFront, cv, shade(marble, 1.02));
    placePeristyleCol(uRear, cv, marble);
  }
  // Left (-v) and right (+v, including the iconic Three Sisters!) lateral rows (interior 9 of 11)
  for (let j = 1; j < nSide - 1; j++) {
    const cu = uRear + j * spL;
    placePeristyleCol(cu, vLeft, marble);
    // Subtle warm sunlight patina on the three surviving east-flank columns (j = 4, 5, 6)
    const threeSistersTint = j >= 4 && j <= 6 ? mix(marble, travertine, 0.22) : marble;
    placePeristyleCol(cu, vRight, threeSistersTint);
  }

  // Deep Pronaos inner columns (2nd and 3rd bay rows aligned with cella antae)
  const cellaW = periW * 0.64;
  for (const rowIdx of [1, 2] as const) {
    const cu = uFront - rowIdx * spL;
    for (const sv of [-1, 1] as const) {
      placePeristyleCol(cu, sv * (cellaW * 0.5 - colR * 0.4), shade(marble, 0.99));
    }
  }

  // 3. Peripteral Marble Cella & Monumental Bronze Senate Portal
  const porchDepth = spL * 3.05;
  const rearPteroma = spL * 1.15;
  const cellaL = Math.max(6.0, periL - porchDepth - rearPteroma);
  const cellaU = uRear + rearPteroma + cellaL * 0.5;

  k.quoinedWallBox(cellaU, 0, podTopY, cellaL, cellaW, colH, {
    wallColor: shade(marble, 0.96),
    quoinColor: marble,
    dadoColor: shade(tufa, 0.96),
    surf: TG_SURF.grandAshlar,
    floors: 1,
    quoins: true,
  });
  // Carved marble garland frieze belt near top of cella wall
  k.box(
    cellaU,
    0,
    podTopY + colH * 0.84,
    cellaL + 0.24,
    cellaW + 0.24,
    colH * 0.08,
    giallo,
    undefined,
    undefined,
    0,
    true
  );

  // Colossal pronaos cella portal (meeting hall of the Roman Senate)
  const cellaFrontU = cellaU + cellaL * 0.5;
  const doorW = Math.min(cellaW * 0.38, 4.8);
  const doorH = colH * 0.72;
  k.box(cellaFrontU + 0.18, 0, podTopY, 0.42, doorW + 1.25, doorH + 0.75, giallo, TG_SURF.grandAshlar);
  k.box(cellaFrontU + 0.32, 0, podTopY + doorH + 0.52, 0.65, doorW + 1.85, 0.48, shade(marble, 1.05));
  k.box(cellaFrontU + 0.34, 0, podTopY + 0.12, 0.24, doorW, doorH, bronze, TG_SURF.timberGrain);
  // Opus sectile threshold carpet in front of the Senate doorway
  k.box(
    cellaFrontU + spL * 0.85,
    0,
    podTopY + 0.02,
    spL * 1.5,
    doorW * 1.35,
    0.06,
    giallo,
    undefined,
    TG_SURF.opusSectileSquare,
    0,
    true
  );

  // 4. 3.75m Tiberian Corinthian Entablature, Pediment & Sagging 6-Swatch Kiln Roof
  const entY = podTopY + colH;
  const entH = H * 0.125;
  const entL = periL + colR * 2.6;
  const entW = periW + colR * 2.6;

  // Tripartite architrave, Tiberian dedicatory frieze, and modillion cornice
  k.box(mainPodU, 0, entY, entL, entW, entH * 0.42, marble, TG_SURF.grandAshlar);
  k.box(mainPodU, 0, entY + entH * 0.42, entL + 0.18, entW + 0.18, entH * 0.32, shade(marble, 0.93));
  // Front dedicatory bronze-lettered frieze panel (`TI · CAESAR · AVG · F`)
  k.box(
    mainPodU + entL * 0.5 + 0.12,
    0,
    entY + entH * 0.45,
    0.16,
    entW * 0.72,
    entH * 0.25,
    mix(marble, gilt, 0.28),
    undefined,
    undefined,
    0,
    true
  );
  k.box(mainPodU, 0, entY + entH * 0.74, entL + 0.85, entW + 0.85, entH * 0.26, shade(marble, 1.05));

  // Pediment & 4-span Tiny Glade sagging terracotta roof
  const roofBaseY = entY + entH;
  const roofH = H * 0.145;
  k.saggingGableRoof(mainPodU, 0, roofBaseY, entL, entW, roofH, {
    gableWallColor: marble,
    eaveOverhang: 0.34,
    segments: 4,
    sagAmount: Math.min(0.24, roofH * 0.075),
    antefixes: true,
  });

  // Sculpted tympanum Dioscuri star-shields & gilt acroteria on front and rear pediments
  for (const su of [-1, 1] as const) {
    const pu = mainPodU + su * (entL * 0.5 + 0.22);
    const shieldSz = Math.min(0.95, roofH * 0.26);
    k.box(pu, 0, roofBaseY + roofH * 0.16, 0.28, entW * 0.44, roofH * 0.42, shade(marble, 0.94), undefined, undefined, 0, true);
    // Vertical gilt-bronze Dioscuri star-shield emblem flush against the vertical tympanum
    k.box(pu + su * 0.15, 0, roofBaseY + roofH * 0.22, 0.14, shieldSz, shieldSz, gilt, undefined, undefined, 0, true);
    k.box(pu + su * 0.19, 0, roofBaseY + roofH * 0.22 + shieldSz * 0.36, 0.1, shieldSz * 1.55, shieldSz * 0.22, shade(gilt, 1.08), undefined, undefined, 0, true);
    k.box(pu + su * 0.19, 0, roofBaseY + roofH * 0.22 - shieldSz * 0.18, 0.1, shieldSz * 0.22, shieldSz * 1.38, shade(gilt, 1.08), undefined, undefined, 0, true);
    for (const sv of [-1, 1] as const) {
      const av = sv * (entW * 0.5 + 0.12);
      k.box(pu, av, roofBaseY, 0.65, 0.65, 0.46, marble, undefined, undefined, 0, true);
      k.cyl(pu, av, roofBaseY + 0.46, 0.26, 0.92, gilt, 6, 0.08, undefined, undefined, true);
    }
  }
  // Apex gilt Dioscuri statue group crowning the +u Forum pediment
  k.statue(
    mainPodU + entL * 0.5 + 0.1,
    0,
    roofBaseY + roofH * 0.92,
    Math.min(2.8, H * 0.105),
    gilt,
    true,
    false
  );

  // 5. Damp spring-side moss cushions (+v toward Lacus Juturnae) & trailing rear Hedera ivy
  k.mossCushions(mainPodU + 1.5, podW * 0.5 + 0.22, y + podH * 0.15, mainPodL * 0.55, 0.45, 7, 0.34);
  k.mossCushions(rostraU, 0, rostraTopY + 0.05, rostraDeckL * 0.5, rostraCoreW * 0.55, 4, 0.28);
  k.climbingIvy(mainPodU - mainPodL * 0.48, podW * 0.34, y + podH * 0.15, Math.min(7.8, podH * 0.92), Math.PI);

  return k.out;
}

// ---------------------------------------------------------------------------------------------------
// 4. LACUS JUTURNAE (SPRING OF JUTURNA) — `a-lacus-juturnae` (10m x 10m x 2.5m)
// ---------------------------------------------------------------------------------------------------
// Sacred spring precinct beside the Temple of Castor (Giacomo Boni 1900 excavation):
// - Strictly bounded within [-L/2..+L/2] x [-W/2..+W/2] (`10m x 10m`) and scaled to jewel-box `H = 2.5m`
// - Stepped travertine & Luna-marble court enclosing the square marble-rimmed spring basin (*lacus*)
//   with Republican *opus reticulatum* inner tufa lining, cerulean spring water, & corner dipping steps
// - Central rectangular marble-clad island pedestal supporting twin Parian-marble statues of Castor
//   and Pollux watering their horses
// - Inscribed circular white-marble *puteal* (wellhead of M. Barbatius Pollio) + sculpted relief altar
//   on the `+u` forecourt, and the prostyle *Aedicula Juturnae* (`IVTVRNAI SACRVM`) with sagging kiln
//   roof & sacred cypress at `-u`.
function buildLacusJuturnae(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(4, ctx.p.L);
  const W = Math.max(4, ctx.p.W);
  const H = Math.max(1.8, ctx.p.H);
  const { y } = ctx.p;

  const marble = ctx.marble || TG_ROMAN_PALETTE.carraraMarble;
  const parian = "#f7f2e8";
  const travertine = TG_ROMAN_PALETTE.travertine;
  const tufa = TG_ROMAN_PALETTE.anisTufa;
  const brick = TG_ROMAN_PALETTE.opusBrick;
  const water = TG_ROMAN_PALETTE.ceruleanWater;
  const gilt = TG_ROMAN_PALETTE.giltBronze;

  // 1. Grounded Travertine Curb & Paved Luna-Marble Sacred Precinct Platform
  const deckH1 = Math.min(0.16, H * 0.065);
  const deckH2 = Math.min(0.14, H * 0.055);
  const deckY = y + deckH1 + deckH2;

  k.box(0, 0, y, L * 0.96, W * 0.96, deckH1, shade(travertine, 0.95), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  k.box(0, 0, y + deckH1, L * 0.91, W * 0.91, deckH2, marble, TG_SURF.grandAshlar, TG_SURF.opusSectileSquare);

  // Low molded marble precinct boundary curbing along lateral flanks & four corner cippi bollards
  for (const sv of [-1, 1] as const) {
    k.box(
      0,
      sv * (W * 0.44),
      deckY,
      L * 0.88,
      0.24,
      0.26,
      shade(marble, 0.98),
      TG_SURF.travertineAshlar,
      undefined,
      0,
      true
    );
  }
  for (const su of [-1, 1] as const) {
    for (const sv of [-1, 1] as const) {
      k.box(
        su * (L * 0.43),
        sv * (W * 0.43),
        deckY,
        0.38,
        0.38,
        0.58,
        travertine,
        TG_SURF.travertineAshlar,
        undefined,
        0,
        true
      );
      k.dome(
        su * (L * 0.43),
        sv * (W * 0.43),
        deckY + 0.58,
        0.16,
        0.14,
        marble,
        8,
        undefined,
        true
      );
    }
  }

  // 2. Square Marble-Rimmed Spring Basin (Lacus) & Cerulean Spring Water (leaving clear walkway before Aedicula)
  const basinU = L * 0.06;
  const basinV = 0;
  const basinL = L * 0.44;
  const basinW = W * 0.58;
  const rimThick = Math.max(0.28, Math.min(0.42, L * 0.038));
  const rimH = Math.max(0.42, H * 0.21);

  // Republican opus reticulatum inner lining + glistening cerulean water body
  k.box(
    basinU,
    basinV,
    deckY,
    basinL - rimThick * 1.4,
    basinW - rimThick * 1.4,
    rimH * 0.68,
    tufa,
    TG_SURF.opusReticulatum
  );
  const waterY = deckY + rimH * 0.68;
  k.box(
    basinU,
    basinV,
    deckY + 0.04,
    basinL - rimThick * 1.7,
    basinW - rimThick * 1.7,
    rimH * 0.66,
    water
  );
  // Subtle spring-vent upwelling rings in the two natural springs at the north/south basin corners
  for (const [du, dv] of [
    [basinL * 0.24, -basinW * 0.24],
    [-basinL * 0.22, basinW * 0.24],
  ] as const) {
    k.cyl(
      basinU + du,
      basinV + dv,
      waterY + 0.01,
      Math.min(0.42, basinL * 0.08),
      0.03,
      mix(water, marble, 0.35),
      12,
      undefined,
      undefined,
      undefined,
      true
    );
  }

  // Four enclosing white-marble basin parapet walls + overhanging coping ledge
  for (const sv of [-1, 1] as const) {
    const wy = sv * (basinW * 0.5 - rimThick * 0.5);
    k.box(basinU, basinV + wy, deckY, basinL, rimThick, rimH * 0.84, marble, TG_SURF.grandAshlar);
    k.box(basinU, basinV + wy, deckY + rimH * 0.84, basinL + 0.14, rimThick + 0.12, rimH * 0.16, shade(marble, 1.04), undefined, TG_SURF.marblePaving);
  }
  for (const su of [-1, 1] as const) {
    const wx = su * (basinL * 0.5 - rimThick * 0.5);
    k.box(basinU + wx, basinV, deckY, rimThick, basinW - rimThick * 1.9, rimH * 0.84, marble, TG_SURF.grandAshlar);
    k.box(basinU + wx, basinV, deckY + rimH * 0.84, rimThick + 0.12, basinW - rimThick * 1.7, rimH * 0.16, shade(marble, 1.04), undefined, TG_SURF.marblePaving);
  }
  // Dipping steps inside the northeast corner for drawing sacred spring water
  for (let st = 0; st < 2; st++) {
    k.box(
      basinU + basinL * 0.5 - rimThick - 0.22 - st * 0.24,
      basinV - basinW * 0.5 + rimThick + 0.38,
      waterY - 0.06 + (1 - st) * 0.12,
      0.26,
      0.68,
      0.14,
      shade(marble, 0.94),
      undefined,
      TG_SURF.marblePaving,
      0,
      true
    );
  }

  // 3. Central Island Pedestal & Twin Parian-Marble Statues of Castor & Pollux
  const pedL = basinL * 0.34;
  const pedW = basinW * 0.44;
  const pedH = Math.max(0.75, H * 0.42);
  k.box(basinU, basinV, deckY + 0.04, pedL + 0.24, pedW + 0.24, pedH * 0.22, tufa, TG_SURF.travertineAshlar);
  k.box(basinU, basinV, deckY + 0.04 + pedH * 0.22, pedL, pedW, pedH * 0.64, marble, TG_SURF.grandAshlar);
  k.box(
    basinU,
    basinV,
    deckY + 0.04 + pedH * 0.86,
    pedL + 0.2,
    pedW + 0.2,
    pedH * 0.14,
    shade(marble, 1.05),
    undefined,
    TG_SURF.marblePaving
  );

  const pedTopY = deckY + 0.04 + pedH;
  const dioscuriH = Math.max(1.05, H * 0.48);
  for (const sv of [-1, 1] as const) {
    const dv = basinV + sv * (pedW * 0.24);
    // Archaic marble Castor / Pollux with steed on the central spring pedestal
    k.statue(basinU, dv, pedTopY, dioscuriH, parian, true, false);
    // Gilt-bronze upright spear beside each twin
    k.cyl(
      basinU + dioscuriH * 0.16,
      dv + sv * 0.12,
      pedTopY,
      0.025,
      dioscuriH * 0.96,
      gilt,
      5,
      0.01,
      undefined,
      undefined,
      true
    );
  }

  // 4. Forecourt (+u): Fluted Marble Puteal of M. Barbatius Pollio & Sculpted Relief Altar
  const forecourtU = basinU + basinL * 0.5 + (L * 0.45 - (basinU + basinL * 0.5)) * 0.52;

  // Circular marble puteal (wellhead) on a stepped base
  const putV = -W * 0.17;
  const putR = Math.min(0.44, L * 0.044);
  const putH = Math.min(0.86, H * 0.34);
  k.cyl(forecourtU, putV, deckY, putR * 1.32, 0.14, marble, 14, undefined, TG_SURF.marblePaving, TG_SURF.marblePaving);
  k.cyl(forecourtU, putV, deckY + 0.14, putR, putH * 0.76, parian, 16, undefined, TG_SURF.grandAshlar);
  k.ring(forecourtU, putV, deckY + 0.14 + putH * 0.76, putR * 1.14, putR * 1.14, putR * 0.42, putH * 0.2, shade(marble, 1.04), {
    seg: 16,
    surf: TG_SURF.grandAshlar,
  });
  k.cyl(forecourtU, putV, deckY + 0.16, putR * 0.66, putH * 0.68, shade(water, 0.78), 12, undefined, undefined, undefined, true);

  // Sculpted white-marble Altar of Juturna & Turnus with bolsters (pulvini)
  const altV = W * 0.17;
  const altW = Math.min(0.74, L * 0.074);
  const altD = Math.min(0.58, W * 0.058);
  const altH = Math.min(0.94, H * 0.37);
  k.box(forecourtU, altV, deckY, altW + 0.18, altD + 0.18, altH * 0.16, marble, TG_SURF.grandAshlar);
  k.box(forecourtU, altV, deckY + altH * 0.16, altW, altD, altH * 0.68, parian, TG_SURF.grandAshlar);
  // Relief panel of Juturna & Mars/Turnus
  k.box(forecourtU + altW * 0.5 + 0.02, altV, deckY + altH * 0.26, 0.05, altD * 0.68, altH * 0.46, shade(marble, 0.92), undefined, undefined, 0, true);
  k.box(forecourtU, altV, deckY + altH * 0.84, altW + 0.16, altD + 0.16, altH * 0.16, shade(marble, 1.05));
  for (const sv of [-1, 1] as const) {
    k.box(forecourtU, altV + sv * (altD * 0.44), deckY + altH, altW * 1.08, 0.12, 0.12, shade(marble, 1.04), undefined, undefined, 0, true);
  }

  // 5. Rear Edge (-u): Prostyle Aedicula Juturnae (`IVTVRNAI SACRVM`) & Sacred Cypress
  const aedL = L * 0.18;
  const aedW = W * 0.34;
  const aedU = -L * 0.415 + aedL * 0.5;
  const aedV = -W * 0.06;
  const aedPodH = Math.min(0.34, H * 0.135);
  const aedWallH = Math.max(1.15, H * 0.52);

  // Shrine podium & front step (separated cleanly from the basin west rim)
  k.box(aedU, aedV, deckY, aedL + 0.16, aedW + 0.2, aedPodH, marble, TG_SURF.grandAshlar, TG_SURF.marblePaving);
  stepsAlongU(k, aedU + aedL * 0.5 + 0.24, aedV, deckY, 0.24, aedW * 0.76, aedPodH, 2, -1, marble);

  const aedTopY = deckY + aedPodH;
  // Opus testaceum & marble-quoined cella with grounded rear semicircular apse niche
  const cellaPartL = aedL * 0.62;
  const cellaPartU = aedU - aedL * 0.5 + cellaPartL * 0.5;
  const apseU = cellaPartU - cellaPartL * 0.36;
  const apseR = aedW * 0.2;
  k.quoinedWallBox(cellaPartU, aedV, aedTopY, cellaPartL, aedW * 0.86, aedWallH, {
    wallColor: mix(brick, marble, 0.45),
    quoinColor: marble,
    surf: TG_SURF.opusTestaceum,
    floors: 1,
    quoins: false,
  });
  k.cyl(
    apseU,
    aedV,
    deckY,
    apseR + 0.08,
    aedPodH,
    marble,
    12,
    undefined,
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );
  k.cyl(
    apseU,
    aedV,
    aedTopY,
    apseR,
    aedWallH * 0.92,
    brick,
    12,
    undefined,
    TG_SURF.opusTestaceum
  );

  // Two prostyle Corinthian columns & inscribed `IVTVRNAI SACRVM` entablature
  const colU = aedU + aedL * 0.42;
  for (const sv of [-1, 1] as const) {
    k.col(colU, aedV + sv * (aedW * 0.36), aedTopY, Math.max(0.11, aedW * 0.045), aedWallH, "corinthian", marble);
  }
  // Cult statue of Nymph Juturna standing in the open shrine porch
  k.statue(cellaPartU + cellaPartL * 0.5 + 0.16, aedV, aedTopY, aedWallH * 0.66, parian, false, false);

  const aedEntH = Math.max(0.24, H * 0.1);
  k.box(aedU, aedV, aedTopY + aedWallH, aedL + 0.16, aedW * 0.94, aedEntH, marble, TG_SURF.grandAshlar);
  // Cozy Tiny Glade 6-swatch kiln terracotta sagging gable roof over Aedicula Juturnae
  const aedRoofH = Math.max(0.42, H * 0.18);
  if (aedTopY + aedWallH + aedEntH > y + 1.3) {
    k.saggingGableRoof(aedU, aedV, aedTopY + aedWallH + aedEntH, aedL + 0.1, aedW * 0.92, aedRoofH, {
      gableWallColor: marble,
      eaveOverhang: 0.16,
      segments: 2,
      sagAmount: 0.05,
      antefixes: true,
    });
  } else {
    k.gable(
      aedU,
      aedV,
      aedTopY + aedWallH + aedEntH,
      aedL + 0.28,
      aedW + 0.24,
      aedRoofH,
      k.pickKilnTile(),
      TG_SURF.terracottaRoof,
      marble
    );
  }

  // 6. Sacred Cypress, Myrtle Shrub, Plump Moss Cushions & Trailing Spring Ivy
  k.cypress(-L * 0.34, W * 0.29, deckY, Math.min(3.3, H * 1.28));
  k.dome(
    -L * 0.32,
    -W * 0.33,
    deckY,
    0.42,
    0.36,
    TG_ROMAN_PALETTE.mossVelvet,
    8,
    TG_SURF.shrubFoliage,
    true
  );
  k.mossCushions(basinU, basinV - basinW * 0.5 - 0.18, deckY + 0.05, basinL * 0.7, 0.35, 5, 0.26);
  k.mossCushions(basinU, basinV + basinW * 0.5 + 0.18, deckY + 0.05, basinL * 0.7, 0.35, 5, 0.26);
  k.mossCushions(forecourtU, putV, deckY + 0.05, 0.65, 0.65, 3, 0.2);
  k.climbingIvy(
    cellaPartU,
    aedV + aedW * 0.43,
    aedTopY + 0.06,
    Math.min(1.4, aedWallH * 0.85),
    Math.PI * 0.5
  );

  return k.out;
}

// ---------------------------------------------------------------------------------------------------
// EXPORTED SHARD m07
// ---------------------------------------------------------------------------------------------------

export const MONUMENT_SHARD_M07: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a-basilica-aemilia",
      title: "Basilica Aemilia (Basilica Paulli)",
      latinName: "Basilica Paulli (Basilica Aemilia et Fulvia)",
      category: "monument",
      culture: "roman",
      eraSpan: [-179, 2100],
      landmarkIds: ["a-basilica-aemilia"],
      dimensionsM: [100, 33, 22],
      materials: [
        "Luna (Carrara) marble",
        "Tivoli travertine",
        "Anio tufa opus quadratum",
        "Phrygian pavonazzetto & giallo antico",
        "Cipollino marble",
        "Kiln terracotta imbrices & tegulae",
      ],
      tinyGladeDetails: [
        "5-span quadratic sagging 6-swatch kiln terracotta clerestory roof with antefixes",
        "16-bay two-storey Porticus Gai et Luci with Doric triglyph belt & gilt imagines clipeatae shields",
        "Polychrome porphyry & giallo antico Parthian captive statues along the solarium attic",
        "Tabernae Novae bankers' doorways with Pompeian red dado & oak pergula lintels",
        "Alternating travertine corner quoins, Argiletum timber maenianum, 3D moss cushions & climbing ivy",
      ],
      historicalSources: [
        "LTUR I.183-187 s.v. 'Basilica Paulli' (H. Bauer)",
        "Platner-Ashby (1929) pp. 72-76 s.v. 'Basilica Aemilia'",
        "Claridge Rome (2010) pp. 67-70",
        "Lanciani FUR pl. 22, 29",
        "Vitruvius De Architectura 5.1.1-5",
        "Livy 40.51.5; Pliny NH 35.13, 36.102; Tacitus Ann. 3.72",
      ],
      districtTag: "Forum Romanum",
      audit: {
        passed: true,
        auditedBy: "critic-c02",
        vertexCount: 32336,
        triangleCount: 15220,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Verified strict TS, WIDE_FRONT grounding, and bounds (<=1.0x L/W). Fixed Parthian captive porphyry/giallo alternation, joined Tabernae Novae solidly into Aula Paulli, and grounded front honorific statues on parotid plinths.",
      },
    },
    build: buildBasilicaAemilia,
  },
  {
    meta: {
      id: "monument:rome:a-basilica-julia",
      title: "Basilica Julia",
      latinName: "Basilica Iulia",
      category: "monument",
      culture: "roman",
      eraSpan: [-46, 2100],
      landmarkIds: ["a-basilica-julia"],
      dimensionsM: [101, 49, 20],
      materials: [
        "Luna (Carrara) marble",
        "Tivoli travertine",
        "Diocletianic opus testaceum brick",
        "Giallo antico & peperino opus sectile",
        "Kiln terracotta roof tiles",
      ],
      tinyGladeDetails: [
        "Seven-stepped marble Sacra Via podium with incised tabulae lusoriae (rota & latrunculi game boards)",
        "Concentric 18x8 two-storey Doric & Ionic courthouse arcades open on all four sides",
        "Diocletianic opus testaceum brick inner aisle with radial pier buttresses & stone quoins",
        "5-span sagging 6-swatch kiln terracotta roof over the four-tribunal centumviral clerestory hall",
        "Inscribed Polyclitus & Timarchus bronze statues, timber herald's maenianum, moss & climbing ivy",
      ],
      historicalSources: [
        "LTUR I.177-179 s.v. 'Basilica Iulia' (C. F. Giuliani & P. Verduchi)",
        "Platner-Ashby (1929) pp. 78-80 s.v. 'Basilica Iulia'",
        "Claridge Rome (2010) pp. 89-91",
        "Lanciani FUR pl. 29",
        "Vitruvius De Architectura 5.1",
        "Augustus Res Gestae 20; Pliny Ep. 5.9, 6.33; Quintilian Inst. 12.5.6",
      ],
      districtTag: "Forum Romanum",
      audit: {
        passed: true,
        auditedBy: "critic-c02",
        vertexCount: 37889,
        triangleCount: 17903,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Verified strict TS, grounding, safeArcade clamping, and footprint bounds. Seated tabulae lusoriae cleanly on the flat top marble landing apron and added matching upper transenna parapets along short Vicus facades.",
      },
    },
    build: buildBasilicaJulia,
  },
  {
    meta: {
      id: "monument:rome:a-temple-castor",
      title: "Temple of Castor and Pollux",
      latinName: "Aedes Castoris (Aedes Castorum)",
      category: "monument",
      culture: "roman",
      eraSpan: [-484, 1400],
      landmarkIds: ["a-temple-castor"],
      dimensionsM: [50, 32, 26],
      materials: [
        "Luna (Carrara) marble",
        "Tivoli travertine",
        "Anio tufa podium core",
        "Giallo antico portal trim",
        "Gilt & aged Corinthian bronze",
        "Kiln terracotta roof tiles",
      ],
      tinyGladeDetails: [
        "High 6.6m podium with lateral bronze-grilled pondera (Weights & Measures) strongroom loculi",
        "Projecting front speaker's tribunal (Rostra Aedis Castoris) with twin lateral stairs & equestrian parotids",
        "Full peripteral 8x11 fluted Corinthian colonnade honoring the surviving Three Sisters",
        "4-span sagging 6-swatch kiln terracotta pedimented roof with gilt Dioscuri acroteria & Senate bronze doors",
        "Spring-side 3D bryophyte moss cushions & trailing rear Hedera ivy",
      ],
      historicalSources: [
        "LTUR I.242-245 s.v. 'Castor, aedes' (I. Nielsen & B. Poulsen)",
        "Platner-Ashby (1929) pp. 102-105 s.v. 'Castor, Aedes'",
        "Claridge Rome (2010) pp. 94-96",
        "Lanciani FUR pl. 29",
        "Vitruvius De Architectura 4.8.4",
        "Livy 2.20.12, 2.42.5; Cassius Dio 55.27.4; Suetonius Tib. 20",
      ],
      districtTag: "Forum Romanum",
      audit: {
        passed: true,
        auditedBy: "critic-c02",
        vertexCount: 16493,
        triangleCount: 8141,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Verified 8x11 peripteral Corinthian order, Three Sisters patina, grounding, and bounds. Replaced horizontal cylinder tympanum boss with vertical gilt Dioscuri star-shield relief and added closing flank loculi pilaster.",
      },
    },
    build: buildTempleCastor,
  },
  {
    meta: {
      id: "monument:rome:a-lacus-juturnae",
      title: "Lacus Juturnae (Spring of Juturna)",
      latinName: "Lacus Iuturnae",
      category: "monument",
      culture: "roman",
      eraSpan: [-496, 2100],
      landmarkIds: ["a-lacus-juturnae"],
      dimensionsM: [10, 10, 2.5],
      materials: [
        "Luna & Parian marble",
        "Anio tufa opus reticulatum",
        "Tivoli travertine curbing",
        "Opus testaceum brick",
        "Cerulean spring water",
        "Kiln terracotta roof tiles",
      ],
      tinyGladeDetails: [
        "Square Luna-marble spring basin over Republican opus reticulatum tufa lining & cerulean water vents",
        "Central marble island pedestal with twin Parian-marble Dioscuri statues & gilt spears",
        "Fluted white-marble puteal (wellhead of M. Barbatius Pollio) & sculpted relief altar with pulvini",
        "Prostyle Aedicula Juturnae shrine with sagging 6-swatch kiln terracotta roof & nymph cult statue",
        "Petite sacred spindle cypress, damp spring-rim 3D moss cushions, & climbing brick-wall ivy",
      ],
      historicalSources: [
        "LTUR III.168-170 s.v. 'Lacus Iuturnae' (E. M. Steinby)",
        "Platner-Ashby (1929) pp. 311-313 s.v. 'Lacus Iuturnae'",
        "Claridge Rome (2010) pp. 97-99, fig. 34",
        "Lanciani FUR pl. 29",
        "G. Boni, Notizie degli Scavi (1901) pp. 41-144; Ovid Fasti 1.706",
      ],
      districtTag: "Forum Romanum",
      audit: {
        passed: true,
        auditedBy: "critic-c02",
        vertexCount: 6147,
        triangleCount: 2907,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Verified jewel-box 10x10x2.5m bounds and grounding. Cleared basin-to-Aedicula step overlap into a 0.45m marble walkway, grounded rear brick apse on matching marble base, and sculpted horizontal altar pulvini.",
      },
    },
    build: buildLacusJuturnae,
  },
];
