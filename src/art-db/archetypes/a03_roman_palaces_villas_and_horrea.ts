// Central Tiny Glade Art Database — Generic Landmark Archetype Shard A03
// Roman & Byzantine Palaces, Terraced Horti Villas, Atrium-Peristyle Domus,
// Multi-Storey Tabernae Insulae with Wooden Maeniana, Courtyard Horrea Warehouses & Buttressed Granaries.
// Grounded cleanly at `ctx.p.y` and strictly bounded within `[-L/2, +L/2] x [-W/2, +W/2]`.

import { makeFacadeSurf, TG_ROMAN_PALETTE, TG_SURF, TgCityKit } from "@/art-db/kit/tgCityKit";
import type { ArchetypeBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { FACADE, mix, shade, type Solid, type Surface } from "@/worlds/cities/engine/solids";

// --- Shared Tiny Glade Residential & Horrea Composites -------------------------------------------

/** Non-degenerate Roman arcade clamped safely for arbitrary bay spans and tier heights. */
function safeArcade(
  k: TgCityKit, u: number, v: number, y: number, w: number, d: number, h: number,
  bays: number, awFrac: number, ahFrac: number, color: string, turn = 0, surf: Surface = TG_SURF.travertineAshlar
): void {
  const safeW = Math.max(0.8, w);
  const safeH = Math.max(1.2, h);
  const n = Math.max(1, Math.min(28, Math.round(bays), Math.max(1, Math.floor(safeW / 0.8))));
  const aw = Math.max(0.32, Math.min((safeW / n) * awFrac, Math.max(0.42, (safeH - 0.55) * 1.4)));
  const ah = Math.max(0.2, Math.min(safeH * ahFrac, safeH - aw / 2 - 0.35));
  k.arcade(u, v, y, safeW, Math.max(0.35, d), safeH, n, aw, ah, color, turn, surf);
}

/** Climbing 3D *Hedera* ivy guaranteed to stay strictly within `[-halfL, +halfL] x [-halfW, +halfW]`. */
function safeClimbingIvy(
  k: TgCityKit, u: number, v: number, baseY: number, climbH: number, normalAngle: number, halfL: number, halfW: number
): void {
  const nx = Math.cos(normalAngle), nz = Math.sin(normalAngle);
  const tx = -nz, tz = nx;
  const reqU = Math.abs(nx) * 0.72 + Math.abs(tx) * 1.02;
  const reqV = Math.abs(nz) * 0.72 + Math.abs(tz) * 1.02;
  if (Math.abs(u) + reqU <= halfL - 0.06 && Math.abs(v) + reqV <= halfW - 0.06) {
    k.climbingIvy(u, v, baseY, climbH, normalAngle);
    return;
  }
  const maxR = Math.min(0.24, (halfL - Math.abs(u) - 0.05) * 0.42, (halfW - Math.abs(v) - 0.05) * 0.42);
  if (maxR < 0.09) return;
  const puffs = Math.max(3, Math.min(6, Math.round(climbH / 0.65)));
  for (let i = 0; i < puffs; i++) {
    const t = i / Math.max(1, puffs - 1);
    const sway = Math.sin(t * 3.8 + u) * maxR * 0.55;
    const r = maxR * (1 - t * 0.28);
    k.dome(u + nx * (r * 0.3) + tx * sway, v + nz * (r * 0.3) + tz * sway, baseY + t * climbH, r, r * 1.12, shade(TG_ROMAN_PALETTE.ivyLeaf, 0.9 + k.rng() * 0.2), 7, TG_SURF.ivyFoliage, true);
  }
}

/** Cypress or stone pine scaled safely inside `[-halfL, +halfL] x [-halfW, +halfW]`. */
function safeGardenTree(
  k: TgCityKit, kind: "cypress" | "stonePine", u: number, v: number, y: number, targetH: number, halfL: number, halfW: number
): void {
  const minClear = Math.min(halfL - Math.abs(u) - 0.14, halfW - Math.abs(v) - 0.14);
  if (minClear < 0.45) return;
  const safeH = Math.min(targetH, minClear / (kind === "stonePine" ? 0.41 : 0.13));
  if (safeH < (kind === "stonePine" ? 2.8 : 2.2)) return;
  if (kind === "stonePine") k.stonePine(u, v, y, safeH);
  else k.cypress(u, v, y, safeH);
}

/** Peristyle *viridarium* garden bed with boxwood hedges, marble-curbed *euripus* pool & moss. */
function gardenParterrePool(
  k: TgCityKit, u: number, v: number, y: number, courtL: number, courtW: number, marble: string, stone: string
): void {
  const cL = Math.max(2.0, courtL), cW = Math.max(2.0, courtW);
  k.box(u, v, y, cL, cW, 0.18, "#7b6c50", TG_SURF.beatenEarth, TG_SURF.beatenEarth);
  const hedgeT = Math.min(0.55, Math.min(cL, cW) * 0.08);
  const hedgeH = Math.min(0.72, Math.max(0.32, Math.min(cL, cW) * 0.045));
  const nBushes = Math.max(4, Math.min(12, Math.round((cL - hedgeT * 1.4) / 1.5)));
  for (const sv of [-1, 1]) {
    const hv = v + sv * (cW / 2 - hedgeT * 0.7);
    for (let bi = 0; bi < nBushes; bi++) {
      const bu = u - (cL - hedgeT * 2.2) / 2 + ((cL - hedgeT * 2.2) * bi) / Math.max(1, nBushes - 1);
      k.dome(bu, hv, y + 0.18, Math.max(0.34, hedgeT * 0.9), hedgeH * (0.85 + (bi % 3) * 0.12), bi % 2 === 0 ? "#4f6d34" : "#5c7940", 7, TG_SURF.shrubFoliage, true);
    }
  }
  const poolL = Math.max(1.1, cL * 0.46), poolW = Math.max(0.95, cW * 0.34);
  k.box(u, v, y + 0.18, poolL + 0.62, poolW + 0.62, 0.36, stone, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  k.box(u, v, y + 0.48, poolL + 0.76, poolW + 0.76, 0.12, marble, undefined, TG_SURF.marblePaving, 0, true);
  k.box(u, v, y + 0.3, poolL, poolW, 0.24, TG_ROMAN_PALETTE.ceruleanWater);
  k.statue(u, v, y + 0.44, Math.min(3.4, Math.max(1.2, Math.min(poolL, poolW) * 0.32)), TG_ROMAN_PALETTE.agedBronze, false, true);
  const mR = Math.min(0.32, Math.min(cL, cW) * 0.04);
  for (const sv of [-1, 1]) k.mossCushions(u, v + sv * (poolW / 2 + 0.16), y + 0.52, poolL * 0.56, 0.08, 3, mR);
}

/** Heavy stepped travertine & basalt loading ramp with wheel-guard curbs & timber bollards. */
function travertineLoadingRamp(
  k: TgCityKit, u: number, v: number, y: number, runL: number, rampW: number, riseH: number, alongV: boolean, stone: string
): void {
  const safeRun = Math.max(1.1, runL), safeW = Math.max(1.2, rampW), safeH = Math.max(0.45, riseH);
  const steps = Math.max(4, Math.min(10, Math.round(safeRun / 0.65)));
  const curbT = Math.min(0.42, safeW * 0.11);
  for (let i = 0; i < steps; i++) {
    const segLen = safeRun * (1 - i / steps);
    const off = -safeRun / 2 + segLen / 2;
    if (alongV) k.box(u, v + off, y, safeW - curbT * 2, segLen, (safeH * (i + 1)) / steps, TG_ROMAN_PALETTE.silexBasalt, TG_SURF.travertineAshlar, TG_SURF.silexBasalt);
    else k.box(u + off, v, y, segLen, safeW - curbT * 2, (safeH * (i + 1)) / steps, TG_ROMAN_PALETTE.silexBasalt, TG_SURF.travertineAshlar, TG_SURF.silexBasalt);
  }
  for (const side of [-1, 1]) {
    const lat = side * (safeW / 2 - curbT / 2);
    if (alongV) {
      k.box(u + lat, v, y, curbT, safeRun, safeH * 0.58, stone, TG_SURF.travertineAshlar);
      k.cyl(u + lat, v + safeRun / 2 - 0.22, y, 0.16, safeH * 0.72 + 0.45, TG_ROMAN_PALETTE.darkTimber, 6, 0.14, TG_SURF.timberGrain, undefined, true);
    } else {
      k.box(u, v + lat, y, safeRun, curbT, safeH * 0.58, stone, TG_SURF.travertineAshlar);
      k.cyl(u + safeRun / 2 - 0.22, v + lat, y, 0.16, safeH * 0.72 + 0.45, TG_ROMAN_PALETTE.darkTimber, 6, 0.14, TG_SURF.timberGrain, undefined, true);
    }
  }
}

/** Bounded sagging 6-swatch kiln-tile gable roof over a masonry wing. */
function boundedWingRoof(
  k: TgCityKit, u: number, v: number, y: number, w: number, d: number, h: number, turn: number, roofColor: string, gableC: string, antefixes = true
): void {
  const safeW = Math.max(0.8, w), safeD = Math.max(0.8, d), safeH = Math.max(0.45, h);
  k.saggingGableRoof(u, v, y, safeW, safeD, safeH, {
    roofColor,
    gableWallColor: gableC,
    turn,
    sagAmount: Math.min(0.24, safeH * 0.08),
    eaveOverhang: Math.min(0.36, Math.min(safeW, safeD) * 0.055),
    segments: safeW > 22 ? 3 : 2,
    antefixes: antefixes && safeW >= 6,
  });
}

// --- Archetype Builders --------------------------------------------------------------------------

/** 1. Imperial Roman Terraced Palace (*Palatium Imperiale*, WIDE_FRONT facing `+v`). */
function buildImperialPeristylePalace(ctx: MonumentBuildCtx): Solid[] {
  const { p, lm, rng, order, marble, stone, brick, plaster, roof, culture } = ctx;
  const k = new TgCityKit(p, rng);
  const L = Math.max(10, p.L), W = Math.max(10, p.W), H = Math.max(7, p.H), y = p.y;
  const halfL = L / 2, halfW = W / 2;
  const brickC = mix(brick, TG_ROMAN_PALETTE.opusBrick, 0.45);
  const wallC = mix(plaster, TG_ROMAN_PALETTE.limewashOchre, 0.35);

  // Arcaded brick-and-travertine vaulted substructure terrace + axial ceremonial stairs (+v)
  const subH = Math.min(H * 0.28, Math.max(1.8, H * 0.22));
  const deckY = y + subH;
  const frontMargin = Math.min(5.2, Math.max(1.8, W * 0.085));
  const stairW = Math.min(22, L * 0.18);
  const sideRun = Math.max(2.0, (L - 1.2 - stairW) / 2);
  const frontArcV = halfW - frontMargin - 0.55;
  k.box(0, 0, y, L - 0.36, W - 0.36, 0.55, shade(stone, 0.94), TG_SURF.travertineAshlar);
  k.box(0, -frontMargin * 0.5, y + 0.55, L - 0.76, Math.max(4, W - frontMargin - 0.76), subH - 0.55, brickC, TG_SURF.opusTestaceum, TG_SURF.marblePaving);
  for (const su of [-1, 1]) {
    const arcU = su * (stairW / 2 + sideRun / 2);
    safeArcade(k, arcU, frontArcV + 0.45, y + 0.55, sideRun, 1.4, subH - 0.55, Math.max(2, Math.round(sideRun / 5.2)), 0.62, 0.54, brickC, 0, TG_SURF.opusTestaceum);
    k.box(arcU, frontArcV + 0.45, deckY - 0.38, sideRun + 0.24, 1.75, 0.38, stone, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  }
  const stairD = Math.max(1.4, frontMargin - 0.45);
  const stepsN = Math.max(4, Math.min(14, Math.round(subH / 0.32)));
  for (let i = 0; i < stepsN; i++) {
    const run = stairD * (1 - i / stepsN);
    k.box(0, halfW - 0.32 - stairD + run / 2, y, stairW, run, (subH * (i + 1)) / stepsN, shade(marble, 0.98), undefined, TG_SURF.marblePaving);
  }
  for (const su of [-1, 1]) {
    const cheekU = su * (stairW / 2 + 0.68);
    k.box(cheekU, halfW - 0.32 - stairD * 0.5, y + 0.45, 1.2, stairD, subH - 0.45, stone, TG_SURF.grandAshlar, TG_SURF.marblePaving);
    k.statue(cheekU, halfW - 0.95, deckY, Math.min(3.2, subH * 0.72), TG_ROMAN_PALETTE.giltBronze, true, false);
  }

  // Rear Imperial Audience Hall (*Aula Regia*) on `-v` with vault or stepped lead dome & front-facing quadriga
  const wingH = Math.max(4.0, (H - subH) * 0.62);
  const wingW = Math.max(3.2, Math.min(L * 0.22, W * 0.28));
  const rearD = Math.max(3.8, Math.min(W * 0.29, 28));
  const rearV = -halfW + rearD / 2 + 0.95;
  const aulaL = Math.max(4.5, Math.min(L * 0.42, L - wingW * 2 - 2.4));
  const aulaH = Math.max(wingH * 1.24, H - subH - 2.4);
  k.quoinedWallBox(0, rearV, deckY, aulaL, rearD, aulaH, {
    wallColor: mix(brickC, marble, 0.28),
    quoinColor: marble,
    dadoColor: TG_ROMAN_PALETTE.porphyry,
    surf: makeFacadeSurf(FACADE.temple, aulaH * 0.5, deckY, 5.2, true),
    floors: Math.max(2, lm?.levels ?? 2),
  });
  k.box(0, rearV, deckY + aulaH, aulaL + 0.65, rearD + 0.65, 0.52, shade(marble, 1.03), TG_SURF.grandAshlar);
  if (culture === "byzantine" || lm?.roof === "dome" || L >= 210) {
    const dR = Math.min(aulaL * 0.36, rearD * 0.44);
    k.steppedDome(0, rearV - Math.min(0.6, rearD * 0.04), deckY + aulaH + 0.52, dR, Math.min(8.5, dR * 0.65), { stepCount: 4, domeColor: TG_ROMAN_PALETTE.leadDome, stepColor: stone, oculusRadius: dR > 5 ? dR * 0.16 : 0, seg: 24 });
  } else {
    const vaultD = Math.max(2.0, rearD - 2.0);
    k.vault(0, rearV - 0.65, deckY + aulaH + 0.52, aulaL - 0.5, vaultD, Math.min(6.2, vaultD * 0.24), roof, 0, TG_SURF.terracottaRoof, 10);
  }
  k.colRow(-aulaL * 0.42, rearV + rearD / 2 + 1.0, aulaL * 0.42, rearV + rearD / 2 + 1.0, Math.max(4, Math.min(10, Math.round(aulaL / 4.4))), deckY, aulaH * 0.76, Math.min(0.6, aulaH * 0.048), order, marble);
  k.box(0, rearV + rearD / 2 + 0.55, deckY + aulaH * 0.76, aulaL * 0.88, 1.85, 0.52, marble, TG_SURF.grandAshlar);
  if (aulaL >= 8) {
    const qScale = Math.min(3.4, aulaL * 0.085);
    k.box(0, rearV + rearD / 2 - 0.45, deckY + aulaH + 0.52, Math.min(aulaL * 0.4, qScale * 1.8), 1.45, 0.95, shade(marble, 1.02), TG_SURF.grandAshlar);
    k.quadriga(0, rearV + rearD / 2 - 0.35, deckY + aulaH + 1.47, qScale, Math.PI / 2, TG_ROMAN_PALETTE.giltBronze);
  }

  // Flanking terraced wings (`±u`) with sagging kiln roofs + front belvedere colonnade screen
  const wingRunV = Math.max(4.5, W - frontMargin - 2.6);
  const wingCenterV = -frontMargin * 0.5 - 0.2;
  const wingLevels = Math.max(2, Math.min(4, lm?.levels ?? 2));
  for (const su of [-1, 1]) {
    const wu = su * (halfL - wingW / 2 - 0.95);
    k.quoinedWallBox(wu, wingCenterV, deckY, wingW, wingRunV, wingH, {
      wallColor: wallC, quoinColor: stone, dadoColor: TG_ROMAN_PALETTE.pompeianRed,
      surf: makeFacadeSurf(FACADE.domus, wingH / wingLevels, deckY, 4.2, true), floors: wingLevels,
    });
    boundedWingRoof(k, wu, wingCenterV, deckY + wingH, wingRunV - 0.2, wingW - 0.2, Math.min(4.2, wingW * 0.18), Math.PI / 2, roof, wallC);
  }
  const courtL = Math.max(4, L - wingW * 2 - 3.6);
  const belV = frontArcV - 0.85;
  const availBel = Math.max(0, courtL / 2 - stairW * 0.48 - 0.4);
  if (availBel >= 1.8) {
    for (const su of [-1, 1]) {
      const u0 = su * (stairW * 0.48 + 0.2), u1 = su * (stairW * 0.48 + 0.2 + availBel);
      k.colRow(u0, belV, u1, belV, Math.max(2, Math.round(availBel / 3.8)), deckY, wingH * 0.58, 0.34, order, marble);
      k.box((u0 + u1) / 2, belV, deckY + wingH * 0.58, availBel + 0.5, 1.25, 0.42, marble, TG_SURF.grandAshlar);
    }
  }

  // Sunken peristyle *viridarium* garden court with *euripus* pool, cypresses & stone pines
  const courtStartV = rearV + rearD / 2 + 2.2;
  const courtEndV = belV - 1.6;
  const courtW = courtEndV - courtStartV;
  const courtV = (courtStartV + courtEndV) / 2;
  if (courtL >= 5 && courtW >= 4.5) {
    const periColH = Math.min(wingH * 0.56, 6.2);
    for (const su of [-1, 1]) {
      const cu = su * (courtL / 2 - 0.85);
      k.colRow(cu, courtStartV + 0.5, cu, courtEndV - 0.5, Math.max(3, Math.min(12, Math.round(courtW / 4.0))), deckY, periColH, 0.3, order, marble, TG_ROMAN_PALETTE.pompeianRed);
      k.box(cu, courtV, deckY + periColH, 1.5, courtW, 0.36, stone, TG_SURF.travertineAshlar);
    }
    gardenParterrePool(k, 0, courtV, deckY, courtL - 4.0, courtW - 2.0, marble, stone);
    for (const su of [-1, 1]) {
      for (const sv of [-1, 1]) safeGardenTree(k, "cypress", su * (courtL * 0.32), courtV + sv * (courtW * 0.3), deckY + 0.18, Math.min(10.5, wingH * 0.95), halfL, halfW);
      safeGardenTree(k, "stonePine", su * (courtL * 0.24), courtV, deckY + 0.18, Math.min(13.0, wingH * 1.15), halfL, halfW);
    }
  }
  const mossV = Math.min(halfW - 0.72, frontArcV + 0.95);
  for (const su of [-1, 1]) {
    k.mossCushions(su * (stairW / 2 + sideRun / 2), mossV, y + 0.04, Math.max(0.4, sideRun * 0.48 - 1.0), 0.2, 4, 0.38);
    safeClimbingIvy(k, su * (halfL - 0.9), -halfW + Math.min(3.2, W * 0.18), y + 0.55, Math.min(subH + wingH * 0.4, 8.5), su > 0 ? 0 : Math.PI, halfL, halfW);
  }
  return k.out;
}

/** 2. Roman Suburban Terraced Horti Villa (*Villa Suburbana et Horti*, WIDE_FRONT facing `+v`). */
function buildSuburbanHortiVilla(ctx: MonumentBuildCtx): Solid[] {
  const { p, rng, order, marble, stone, plaster, roof } = ctx;
  const k = new TgCityKit(p, rng);
  const L = Math.max(10, p.L), W = Math.max(10, p.W), H = Math.max(6, p.H), y = p.y;
  const halfL = L / 2, halfW = W / 2;
  const wallC = mix(plaster, TG_ROMAN_PALETTE.limewashApricot, 0.32);
  const tufaC = mix(stone, TG_ROMAN_PALETTE.anisTufa, 0.28);

  // Cryptoporticus arched retaining terrace (+v) & twin side garden stairs
  const terraceH = Math.min(H * 0.26, Math.max(1.4, H * 0.19));
  const deckY = y + terraceH;
  const frontPad = Math.min(2.3, Math.max(1.2, W * 0.08));
  const cryptoV = halfW - frontPad;
  const stairW = Math.min(4.8, Math.max(1.6, L * 0.08));
  const cryptoSpan = Math.max(2.6, L - stairW * 2 - 2.6);
  k.box(0, 0, y, L - 0.36, W - 0.36, 0.45, shade(tufaC, 0.94), TG_SURF.travertineAshlar);
  k.box(0, -frontPad * 0.5, y + 0.45, L - 0.85, Math.max(4, W - frontPad - 0.85), terraceH - 0.45, tufaC, TG_SURF.opusReticulatum, TG_SURF.marblePaving);
  safeArcade(k, 0, cryptoV, y + 0.45, cryptoSpan, 1.3, terraceH - 0.45, Math.max(3, Math.round(cryptoSpan / 4.4)), 0.6, 0.52, tufaC, 0, TG_SURF.travertineAshlar);
  k.box(0, cryptoV, deckY - 0.28, L - 0.78, 1.6, 0.3, shade(stone, 1.04), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  const stairRun = Math.max(1.0, frontPad - 0.4);
  for (const su of [-1, 1]) {
    const suPos = su * (cryptoSpan / 2 + stairW * 0.55);
    if (Math.abs(suPos) + stairW / 2 <= halfL - 0.3) {
      for (let i = 0; i < 6; i++) {
        const run = stairRun * (1 - i / 6);
        k.box(suPos, halfW - 0.32 - stairRun + run / 2, y, stairW, run, (terraceH * (i + 1)) / 6, shade(marble, 0.98), undefined, TG_SURF.marblePaving);
      }
    }
  }

  // Main rear *pars urbana* range (`-v`), raised belvedere *tablinum* & U-wings with red-shaft *porticus*
  const mainH = Math.max(3.6, (H - terraceH) * 0.66);
  const rearD = Math.max(3.4, Math.min(W * 0.28, 19));
  const rearV = -halfW + rearD / 2 + 1.0;
  const mainL = Math.max(5, L - 2.4);
  k.quoinedWallBox(0, rearV, deckY, mainL, rearD, mainH, {
    wallColor: wallC, quoinColor: stone, dadoColor: TG_ROMAN_PALETTE.pompeianOchre,
    surf: makeFacadeSurf(FACADE.domus, mainH / 2, deckY, 3.8, true), floors: 2,
  });
  boundedWingRoof(k, 0, rearV, deckY + mainH, mainL - 0.1, rearD - 0.1, Math.min(3.8, rearD * 0.2), 0, roof, wallC);
  const belL = Math.max(3.2, Math.min(mainL * 0.28, 22)), belH = Math.max(2.0, mainH * 0.42);
  k.quoinedWallBox(0, rearV, deckY + mainH * 0.85, belL, rearD * 0.84, belH, {
    wallColor: TG_ROMAN_PALETTE.limewashCream, quoinColor: marble,
    surf: makeFacadeSurf(FACADE.domus, belH, deckY + mainH * 0.85, 3.4, false), floors: 1,
  });
  boundedWingRoof(k, 0, rearV, deckY + mainH * 0.85 + belH, belL - 0.1, rearD * 0.82, Math.min(2.4, rearD * 0.14), 0, k.pickKilnTile(), TG_ROMAN_PALETTE.limewashCream);

  const wingW = Math.max(2.8, Math.min(L * 0.18, 15));
  const maxWingRun = Math.max(2.4, cryptoV - (rearV + rearD / 2) - 1.2);
  const wingRunV = Math.min(W * 0.42, maxWingRun);
  const wingV = rearV + rearD / 2 + wingRunV / 2 - 0.25;
  const wingH = mainH * 0.78;
  for (const su of [-1, 1]) {
    const wu = su * (halfL - wingW / 2 - 1.15);
    k.quoinedWallBox(wu, wingV, deckY, wingW, wingRunV, wingH, {
      wallColor: shade(wallC, 0.98), quoinColor: stone, dadoColor: TG_ROMAN_PALETTE.pompeianRed,
      surf: makeFacadeSurf(FACADE.domus, wingH, deckY, 3.6, true), floors: 1,
    });
    boundedWingRoof(k, wu, wingV, deckY + wingH, wingRunV - 0.2, wingW - 0.2, Math.min(3.0, wingW * 0.2), Math.PI / 2, k.pickKilnTile(), wallC);
    const colU = su * (halfL - wingW - 2.15);
    if (Math.abs(colU) > 1.2) {
      k.colRow(colU, wingV - wingRunV / 2 + 0.6, colU, wingV + wingRunV / 2 - 0.6, Math.max(3, Math.round(wingRunV / 3.4)), deckY, wingH * 0.78, 0.24, order, marble, TG_ROMAN_PALETTE.pompeianRed);
      k.box(colU, wingV, deckY + wingH * 0.78, 1.25, wingRunV, 0.32, stone, TG_SURF.travertineAshlar);
    }
  }

  // Round garden *diaeta* belvedere turret with bell-flared terracotta cone
  const turR = Math.max(1.3, Math.min(4.2, wingW * 0.36));
  const turU = halfL - turR * 1.15 - 0.48;
  const turV = Math.min(cryptoV - turR * 1.15 - 0.4, wingV + wingRunV / 2 + turR * 0.55);
  if (turV > rearV + rearD / 2 + turR) {
    k.cyl(turU, turV, deckY, turR, wingH * 1.15, TG_ROMAN_PALETTE.limewashCream, 16, undefined, TG_SURF.travertineAshlar);
    k.bellConicalRoof(turU, turV, deckY + wingH * 1.15, turR, turR * 0.92, k.pickKilnTile(), TG_SURF.terracottaRoof, 18, TG_ROMAN_PALETTE.giltBronze);
    safeClimbingIvy(k, turU + turR * 0.82, turV, deckY, Math.min(wingH * 0.75, 4.5), 0, halfL, halfW);
  }

  // Sunlit *horti* courtyard: axial *euripus* pool, cypress allées & stone pine groves
  const courtL = Math.max(3.5, L - wingW * 2 - 6.4);
  const courtStartV = rearV + rearD / 2 + 1.6;
  const courtW = cryptoV - 1.5 - courtStartV;
  const courtV = (courtStartV + cryptoV - 1.5) / 2;
  if (courtL >= 4 && courtW >= 3.6) {
    k.colRow(-courtL / 2 + 0.5, courtStartV - 0.65, courtL / 2 - 0.5, courtStartV - 0.65, Math.max(4, Math.round(courtL / 3.6)), deckY, wingH * 0.82, 0.26, order, marble, TG_ROMAN_PALETTE.pompeianRed);
    k.box(0, courtStartV - 0.65, deckY + wingH * 0.82, courtL - 0.4, 1.25, 0.32, stone, TG_SURF.travertineAshlar);
    gardenParterrePool(k, 0, courtV, deckY, courtL, courtW, marble, stone);
    for (const su of [-1, 1]) {
      safeGardenTree(k, "stonePine", su * (courtL * 0.34), courtV + courtW * 0.22, deckY + 0.18, Math.min(12.5, H * 0.92), halfL, halfW);
      for (const frac of [-0.32, 0, 0.32]) safeGardenTree(k, "cypress", su * (courtL * 0.42), courtV + courtW * frac, deckY + 0.18, Math.min(9.5, H * 0.74), halfL, halfW);
    }
  }
  k.mossCushions(0, Math.min(halfW - 0.68, cryptoV + 0.8), y + 0.04, Math.min(16, cryptoSpan * 0.55), 0.2, 5, 0.34);
  safeClimbingIvy(k, -halfL + 1.15, rearV, y + 0.45, Math.min(terraceH + mainH * 0.6, 6.5), Math.PI, halfL, halfW);
  return k.out;
}

/** 3. Roman Atrium-Peristyle Townhouse (*Domus Romana*, deep building facing `+u`). */
function buildAtriumPeristyleDomus(ctx: MonumentBuildCtx): Solid[] {
  const { p, rng, marble, stone, plaster, roof } = ctx;
  const k = new TgCityKit(p, rng);
  const L = Math.max(8, p.L), W = Math.max(7, p.W), H = Math.max(4.4, p.H), y = p.y;
  const halfL = L / 2, halfW = W / 2;
  const wallC = mix(plaster, TG_ROMAN_PALETTE.limewashCream, 0.55);
  const socleH = 0.42, baseY = y + socleH;
  const wallH = Math.max(3.4, Math.min(H * 0.74, 7.6));
  const roofPitchH = Math.min(2.2, W * 0.09);

  // Travertine socle + front atrium block (`+u`): *ostium* portal, *compluvium* eaves & tetrastyle *impluvium*
  k.box(0, 0, y, L - 0.24, W - 0.24, socleH, shade(stone, 0.95), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  const atrL = Math.max(3.8, L * 0.46), atrCenterU = halfL - atrL / 2 - 0.5;
  const sideWingW = Math.max(1.8, W * 0.27), atrInnerW = Math.max(2.6, W - sideWingW * 2 - 0.9);
  for (const sv of [-1, 1]) {
    const wv = sv * (halfW - sideWingW / 2 - 0.45);
    k.quoinedWallBox(atrCenterU, wv, baseY, atrL, sideWingW, wallH, {
      wallColor: wallC, quoinColor: stone, dadoColor: TG_ROMAN_PALETTE.pompeianRed,
      surf: makeFacadeSurf(FACADE.domus, wallH / (H > 8.2 ? 2 : 1), baseY, 3.4, true), floors: H > 8.2 ? 2 : 1,
    });
    boundedWingRoof(k, atrCenterU, wv, baseY + wallH, atrL - 0.15, sideWingW - 0.15, roofPitchH, 0, roof, wallC, false);
  }
  const frontWallU = halfL - 0.95, doorW = Math.min(2.6, atrInnerW * 0.36);
  const sideFaucesW = Math.max(0.5, (atrInnerW - doorW) / 2);
  for (const sv of [-1, 1]) k.box(frontWallU, sv * (doorW / 2 + sideFaucesW / 2), baseY, 0.8, sideFaucesW, wallH, wallC, TG_SURF.travertineAshlar);
  k.box(frontWallU, 0, baseY + wallH * 0.64, 0.85, doorW + 0.5, wallH * 0.36, wallC, TG_SURF.travertineAshlar);
  k.box(frontWallU + 0.25, 0, baseY + 0.04, 0.26, doorW, wallH * 0.62, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain);
  k.box(frontWallU + 0.34, 0, baseY + wallH * 0.63, 0.48, doorW + 0.9, 0.28, marble, undefined, undefined, 0, true);
  // Front & rear *compluvium* terracotta eave aprons framing the open atrium skylight over the *impluvium*
  const impL = Math.max(1.4, atrL * 0.36), impW = Math.max(1.4, atrInnerW * 0.42);
  const apronL = Math.max(0.7, (atrL - impL - 0.9) * 0.46);
  for (const su of [-1, 1]) {
    k.box(atrCenterU + su * (atrL / 2 - apronL / 2), 0, baseY + wallH * 0.88, apronL, atrInnerW + 0.2, 0.3, k.pickKilnTile(), TG_SURF.terracottaRoof);
  }
  k.box(atrCenterU, 0, baseY, impL + 0.52, impW + 0.52, 0.26, marble, undefined, TG_SURF.marblePaving);
  k.box(atrCenterU, 0, baseY + 0.14, impL, impW, 0.18, TG_ROMAN_PALETTE.ceruleanWater);
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) k.col(atrCenterU + su * (impL / 2 + 0.22), sv * (impW / 2 + 0.22), baseY, Math.min(0.24, wallH * 0.045), wallH * 0.86, "tuscan", marble, TG_ROMAN_PALETTE.pompeianRed);
  }

  // Central transverse *tablinum* hall + rear *peristylium* garden (`-u` half)
  const tabL = Math.max(2.2, L * 0.14), tabU = atrCenterU - atrL / 2 - tabL / 2 + 0.1, tabH = wallH * 1.12;
  k.quoinedWallBox(tabU, 0, baseY, tabL, W - 0.95, tabH, {
    wallColor: shade(wallC, 0.97), quoinColor: stone, dadoColor: TG_ROMAN_PALETTE.pompeianOchre,
    surf: makeFacadeSurf(FACADE.domus, tabH, baseY, 3.6, false), floors: 1,
  });
  boundedWingRoof(k, tabU, 0, baseY + tabH, W - 1.15, tabL - 0.15, Math.min(2.2, tabL * 0.34), Math.PI / 2, k.pickKilnTile(), wallC);

  const periFrontU = tabU - tabL / 2, periBackU = -halfL + 0.95;
  const periL = Math.max(2.6, periFrontU - periBackU), periCenterU = (periFrontU + periBackU) / 2;
  const encW = W - 0.9, encWallH = Math.max(2.6, wallH * 0.72);
  const rearRangeL = Math.max(1.5, Math.min(4.2, periL * 0.26));
  const rearRangeU = -halfL + 0.55 + rearRangeL / 2;
  k.quoinedWallBox(rearRangeU, 0, baseY, rearRangeL, encW, wallH * 0.92, {
    wallColor: wallC, quoinColor: stone, dadoColor: TG_ROMAN_PALETTE.pompeianRed,
    surf: makeFacadeSurf(FACADE.domus, wallH * 0.92, baseY, 3.5, false), floors: 1,
  });
  boundedWingRoof(k, rearRangeU, 0, baseY + wallH * 0.92, encW - 0.2, rearRangeL - 0.1, Math.min(1.6, rearRangeL * 0.3), Math.PI / 2, k.pickKilnTile(), wallC, false);
  for (const sv of [-1, 1]) {
    k.box(periCenterU, sv * (encW / 2 - 0.3), baseY, periL, 0.6, encWallH, wallC, TG_SURF.travertineAshlar);
    k.box(periCenterU, sv * (encW / 2 - 0.62), baseY + 0.04, periL - 0.6, 0.08, encWallH * 0.42, TG_ROMAN_PALETTE.pompeianRed, undefined, undefined, 0, true);
    k.box(periCenterU, sv * (encW / 2 - 1.1), baseY + encWallH * 0.86, periL - 0.3, 1.9, 0.26, k.pickKilnTile(), TG_SURF.terracottaRoof);
  }
  const courtStartU = -halfL + 0.65 + rearRangeL + 0.4;
  const courtSpanL = Math.max(1.8, periFrontU - courtStartU - 0.5);
  const courtU = (courtStartU + periFrontU - 0.35) / 2;
  const colV = Math.max(1.1, encW / 2 - 2.0);
  for (const sv of [-1, 1]) {
    k.colRow(courtStartU + 0.25, sv * colV, periFrontU - 0.6, sv * colV, Math.max(3, Math.min(8, Math.round(courtSpanL / 2.7))), baseY, encWallH * 0.84, 0.2, "tuscan", marble, TG_ROMAN_PALETTE.pompeianRed);
  }
  if (courtSpanL >= 2.6 && colV * 2 >= 3.0) {
    gardenParterrePool(k, courtU, 0, baseY, courtSpanL - 1.0, colV * 2 - 1.2, marble, stone);
    for (const sv of [-1, 1]) safeGardenTree(k, "cypress", courtStartU + 1.0, sv * (colV * 0.56), baseY + 0.18, Math.min(7.8, wallH * 1.15), halfL, halfW);
    if (courtSpanL >= 7.5 && colV >= 4.2) safeGardenTree(k, "stonePine", courtU, -colV * 0.44, baseY + 0.18, Math.min(8.6, wallH * 1.25), halfL, halfW);
  }
  k.mossCushions(atrCenterU, 0, baseY + 0.26, impL * 0.45, impW * 0.45, 3, 0.2);
  safeClimbingIvy(k, -halfL + 0.52, encW * 0.22, baseY, Math.min(wallH * 0.78, 4.8), Math.PI, halfL, halfW);
  return k.out;
}

/** 4. Roman Multi-Storey Brick-and-Limewash Apartment Block (*Insula Urbana*, street face `+v`). */
function buildTabernaeMaenianumInsula(ctx: MonumentBuildCtx): Solid[] {
  const { p, lm, rng, stone, brick, plaster, roof } = ctx;
  const k = new TgCityKit(p, rng);
  const L = Math.max(7, p.L), W = Math.max(7, p.W), H = Math.max(8.5, p.H), y = p.y;
  const halfL = L / 2, halfW = W / 2;

  const floors = Math.max(3, Math.min(6, lm?.levels ?? Math.round(H / 3.4)));
  const fh = H / floors;
  const groundH = Math.max(2.9, fh * 1.12);
  const remH = Math.max(4.5, H - groundH);
  const lowerBrickH = remH * 0.46, upperPlasterH = remH - lowerBrickH;

  // Inset street face on `+v` so cantilevered wooden *maenianum* balconies stay strictly within `[-W/2, +W/2]`
  const balcD = Math.min(1.22, Math.max(0.68, W * 0.068));
  const bodyL = Math.max(4.8, L - 1.0);
  const bodyW = Math.max(4.2, W - (balcD + 0.24) - 0.65);
  const bodyV = -halfW + 0.65 + bodyW / 2;
  const frontV = bodyV + bodyW / 2;
  const brickC = mix(brick, TG_ROMAN_PALETTE.opusBrick, 0.45);
  const upperC = rng.pick([
    TG_ROMAN_PALETTE.limewashOchre, TG_ROMAN_PALETTE.limewashApricot,
    TG_ROMAN_PALETTE.limewashCream, mix(plaster, TG_ROMAN_PALETTE.limewashRose, 0.35),
  ]);

  // Travertine plinth + ground-floor *tabernae* brick arcade, counters & linen awnings
  k.box(0, bodyV, y, bodyL + 0.24, bodyW + 0.24, 0.36, shade(stone, 0.94), TG_SURF.travertineAshlar);
  const shopBays = Math.max(2, Math.min(10, Math.round(bodyL / 3.4)));
  const shopDepth = Math.min(2.1, bodyW * 0.22);
  k.box(0, bodyV - shopDepth * 0.42, y + 0.36, bodyL - 0.2, bodyW - shopDepth * 0.84, groundH - 0.36, brickC, TG_SURF.opusTestaceum);
  safeArcade(k, 0, frontV - 0.52, y + 0.36, bodyL, 1.05, groundH - 0.36, shopBays, 0.66, 0.58, brickC, 0, TG_SURF.opusTestaceum);
  const awnings = [TG_ROMAN_PALETTE.awningMadder, TG_ROMAN_PALETTE.awningSaffron, TG_ROMAN_PALETTE.awningLinen, TG_ROMAN_PALETTE.awningWoad];
  const bayW = bodyL / shopBays;
  for (let i = 0; i < shopBays; i++) {
    const bu = -bodyL / 2 + (i + 0.5) * bayW;
    k.box(bu, frontV - 1.08, y + 0.36, bayW * 0.62, 0.32, groundH * 0.66, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
    k.box(bu, frontV - 0.52, y + 0.36, bayW * 0.52, 0.46, 0.94, stone, TG_SURF.travertineAshlar, undefined, 0, true);
    if (i % 2 === 0 || shopBays <= 3) {
      k.box(bu, frontV + Math.min(0.52, balcD * 0.44), y + groundH * 0.78, bayW * 0.72, Math.min(1.0, balcD * 0.85), 0.14, awnings[(i + Math.floor(L)) % awnings.length], TG_SURF.linenCloth, undefined, 0, true);
    }
  }
  k.box(0, bodyV, y + groundH - 0.12, bodyL + 0.28, bodyW + 0.28, 0.26, stone, TG_SURF.travertineAshlar);

  // Upper residential *cenacula*: exposed brick lower storeys + limewash upper storeys around optional *cavaedium*
  const upperBaseY = y + groundH + 0.14;
  const hasLightwell = bodyL >= 18 && bodyW >= 15;
  const wingT = Math.max(4.2, Math.min(bodyL, bodyW) * 0.28);
  const stackRanges: [number, number, number, number, number][] = hasLightwell
    ? [
        [0, frontV - wingT / 2, bodyL, wingT, 0],
        [0, bodyV - bodyW / 2 + wingT / 2, bodyL, wingT, 0],
        [-bodyL / 2 + wingT / 2, bodyV, wingT, bodyW - wingT * 2 + 0.2, Math.PI / 2],
        [bodyL / 2 - wingT / 2, bodyV, wingT, bodyW - wingT * 2 + 0.2, Math.PI / 2],
      ]
    : [[0, bodyV, bodyL, bodyW, 0]];
  for (const [wu, wv, ww, wd, turn] of stackRanges) {
    k.quoinedWallBox(wu, wv, upperBaseY, ww, wd, lowerBrickH, { wallColor: brickC, quoinColor: stone, surf: makeFacadeSurf(FACADE.insula, fh, upperBaseY, 3.0, false), floors: Math.max(1, Math.round(lowerBrickH / fh)) });
    k.quoinedWallBox(wu, wv, upperBaseY + lowerBrickH, ww, wd, upperPlasterH, { wallColor: upperC, quoinColor: stone, surf: makeFacadeSurf(FACADE.insula, fh, upperBaseY + lowerBrickH, 3.0, false), floors: Math.max(1, Math.round(upperPlasterH / fh)) });
    const rSpan = turn === 0 ? ww : wd, rDepth = turn === 0 ? wd : ww;
    boundedWingRoof(k, wu, wv, upperBaseY + remH, rSpan - 0.14, rDepth - 0.14, Math.min(3.0, rDepth * 0.21), turn, hasLightwell ? k.pickKilnTile() : roof, upperC, !hasLightwell);
  }
  if (hasLightwell) {
    k.box(0, bodyV, y + 0.36, bodyL - wingT * 2 - 0.4, bodyW - wingT * 2 - 0.4, 0.18, stone, undefined, TG_SURF.cobbleCourt);
    k.ring(0, bodyV, y + 0.54, 1.1, 1.1, 0.32, 0.85, stone, { seg: 12, surf: TG_SURF.travertineAshlar, detail: true });
  }

  // Cantilevered wooden *maenianum* balconies with knee-braces & flowerboxes on `+v` street face
  const balcV = frontV + balcD / 2;
  if (balcV + balcD / 2 + 0.08 <= halfW) {
    k.maenianum(0, balcV, upperBaseY + 0.06, Math.max(2.4, bodyL * 0.78), balcD, 0);
    if (floors >= 4 && bodyL >= 9) {
      for (const su of [-1, 1]) k.maenianum(su * (bodyL * 0.25), balcV, upperBaseY + lowerBrickH + 0.06, Math.max(2.2, bodyL * 0.32), balcD * 0.88, 0);
    }
  }
  const chimV = hasLightwell ? bodyV - bodyW / 2 + wingT * 0.5 : bodyV - bodyW * 0.2;
  k.box(-bodyL * 0.28, chimV, upperBaseY + remH, 0.85, 0.85, 2.1, brickC, TG_SURF.opusTestaceum, undefined, 0, true);
  k.box(-bodyL * 0.28, chimV, upperBaseY + remH + 2.04, 1.0, 1.0, 0.16, stone, TG_SURF.travertineAshlar, undefined, 0, true);
  k.cyl(-bodyL * 0.28, chimV, upperBaseY + remH + 2.2, 0.24, 0.36, TG_ROMAN_PALETTE.kilnTiles[2], 8, 0.18, TG_SURF.terracottaRoof, undefined, true);
  k.mossCushions(0, bodyV - bodyW / 2 - 0.16, y + 0.04, bodyL * 0.52, 0.1, 4, 0.26);
  safeClimbingIvy(k, -bodyL / 2 - 0.04, bodyV - bodyW * 0.24, y + 0.4, Math.min(H * 0.58, 8.5), Math.PI, halfL, halfW);
  return k.out;
}

/** 5. Roman Buttressed Courtyard *Horrea* Warehouse (*Horrea Publica*, WIDE_FRONT facing `+v`). */
function buildCourtyardHorreaWarehouse(ctx: MonumentBuildCtx): Solid[] {
  const { p, lm, rng, stone, brick, roof } = ctx;
  const k = new TgCityKit(p, rng);
  const L = Math.max(12, p.L), W = Math.max(10, p.W), H = Math.max(5.5, p.H), y = p.y;
  const halfL = L / 2, halfW = W / 2;
  const brickC = lm?.material === "tufa" ? mix(stone, TG_ROMAN_PALETTE.anisTufa, 0.45) : mix(brick, TG_ROMAN_PALETTE.opusBrick, 0.55);
  const wallSurf = lm?.material === "tufa" ? TG_SURF.rusticAshlar : TG_SURF.opusTestaceum;
  const plinthH = Math.min(1.35, Math.max(0.7, H * 0.1));
  const bodyY = y + plinthH, bodyH = Math.max(3.8, H - plinthH - 2.2);

  // Riverfront parallel barrel-vaulted nave variant (*Porticus Aemilia* spans: L > 3 * W & vaulted)
  if (lm?.roof === "vault" && L > W * 3) {
    const rampD = Math.min(3.4, W * 0.08), hallW = W - rampD - 1.6, hallV = -rampD * 0.5;
    const nBays = Math.max(6, Math.min(24, Math.round(L / 18))), bayL = (L - 1.6) / nBays;
    k.box(0, hallV, y, L - 0.6, hallW + 0.4, plinthH, shade(stone, 0.94), TG_SURF.travertineAshlar, TG_SURF.silexBasalt);
    k.box(0, hallV, bodyY, L - 1.2, hallW - 0.6, bodyH, brickC, wallSurf);
    safeArcade(k, 0, hallV + hallW / 2 - 0.55, bodyY, L - 1.4, 1.1, bodyH * 0.88, Math.min(28, nBays * 2), 0.64, 0.58, brickC, 0, wallSurf);
    for (let i = 0; i < nBays; i++) {
      const bu = -(L - 1.6) / 2 + (i + 0.5) * bayL;
      k.vault(bu, hallV, bodyY + bodyH, hallW - 0.5, bayL * 0.92, Math.min(3.4, bayL * 0.24), i % 2 === 0 ? roof : k.pickKilnTile(), Math.PI / 2, TG_SURF.terracottaRoof, 8);
      if (i % 3 === 1) travertineLoadingRamp(k, bu, hallV + hallW / 2 + rampD / 2, y, rampD, Math.min(5.2, bayL * 0.55), plinthH, true, stone);
    }
    k.mossCushions(0, hallV - hallW / 2 - 0.24, y + 0.04, L * 0.58, 0.16, 6, 0.36);
    return k.out;
  }

  // Standard buttressed courtyard *horrea* (*Horrea Galbana* / *Horrea Agrippiana*)
  const buttD = Math.min(1.05, Math.max(0.45, Math.min(L, W) * 0.024));
  const rampD = Math.min(3.6, Math.max(1.4, W * 0.072));
  const outerL = Math.max(6, L - buttD * 2 - 0.8), outerW = Math.max(6, W - rampD - buttD - 0.8);
  const centerV = -halfW + buttD + 0.4 + outerW / 2;
  const frontV = centerV + outerW / 2, backV = centerV - outerW / 2;
  const wingD = Math.max(2.6, Math.min(16, outerW * 0.26, outerL * 0.24));
  const courtL = Math.max(2.6, outerL - wingD * 2), courtW = Math.max(2.6, outerW - wingD * 2);

  k.box(0, centerV, y, outerL + 0.42, outerW + 0.42, plinthH, shade(stone, 0.94), TG_SURF.travertineAshlar, TG_SURF.silexBasalt);
  k.box(0, centerV, bodyY, courtL, courtW, 0.14, TG_ROMAN_PALETTE.silexBasalt, undefined, TG_SURF.silexBasalt);
  const wings: [number, number, number, number, number][] = [
    [0, backV + wingD / 2, outerL, wingD, 0],
    [0, frontV - wingD / 2, outerL, wingD, 0],
    [-outerL / 2 + wingD / 2, centerV, wingD, courtW + 0.25, Math.PI / 2],
    [outerL / 2 - wingD / 2, centerV, wingD, courtW + 0.25, Math.PI / 2],
  ];
  for (const [wu, wv, ww, wd, turn] of wings) {
    k.box(wu, wv, bodyY, ww, wd, bodyH, brickC, wallSurf);
    k.box(wu, wv, bodyY + bodyH * 0.52, ww + 0.2, wd + 0.2, 0.24, stone, TG_SURF.travertineAshlar, undefined, 0, true);
    k.box(wu, wv, bodyY + bodyH - 0.26, ww + 0.3, wd + 0.3, 0.28, shade(stone, 1.03), TG_SURF.travertineAshlar);
    const rLen = turn === 0 ? ww : wd, rDep = turn === 0 ? wd : ww;
    if (lm?.roof === "vault") k.vault(wu, wv, bodyY + bodyH, rLen - 0.2, rDep - 0.2, Math.min(3.2, rDep * 0.22), k.pickKilnTile(), turn, TG_SURF.terracottaRoof, 8);
    else boundedWingRoof(k, wu, wv, bodyY + bodyH, rLen - 0.2, rDep - 0.2, Math.min(3.2, rDep * 0.2), turn, k.pickKilnTile(), brickC);
  }
  for (const sv of [-1, 1]) {
    safeArcade(k, 0, centerV + sv * (courtW / 2 - 0.5), bodyY, courtL - 0.5, 0.95, bodyH * 0.54, Math.max(3, Math.min(18, Math.round(courtL / 4.4))), 0.62, 0.56, stone, 0, TG_SURF.travertineAshlar);
  }
  if (L >= 140 && courtL > wingD * 3.4) {
    k.box(0, centerV, bodyY, wingD * 0.85, courtW - 1.2, bodyH * 0.92, brickC, wallSurf);
    boundedWingRoof(k, 0, centerV, bodyY + bodyH * 0.92, courtW - 1.4, wingD * 0.82, Math.min(2.6, wingD * 0.2), Math.PI / 2, roof, brickC, false);
  } else if (courtL >= 9 && courtW >= 7.5) {
    k.box(0, centerV, bodyY + 0.14, 3.2, 3.2, 0.52, stone, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
    k.statue(0, centerV, bodyY + 0.66, 2.0, TG_ROMAN_PALETTE.agedBronze, false, true);
  }

  // External *opus testaceum* buttress piers + travertine gatehouse & cart loading ramps (`+v`)
  const nButtU = Math.max(4, Math.min(18, Math.round(outerL / 8.5)));
  for (let i = 0; i < nButtU; i++) {
    const bu = -outerL / 2 + 1.1 + ((outerL - 2.2) * i) / Math.max(1, nButtU - 1);
    k.box(bu, backV - buttD / 2, y, 0.92, buttD, plinthH + bodyH * 0.9, shade(brickC, 0.94), wallSurf);
    k.box(bu, backV - buttD / 2, bodyY + bodyH * 0.9, 1.06, buttD + 0.12, 0.26, stone, TG_SURF.travertineAshlar, undefined, 0, true);
    if (Math.abs(bu) > 4.2) k.box(bu, frontV + buttD / 2, y, 0.88, buttD * 0.82, plinthH + bodyH * 0.88, shade(brickC, 0.94), wallSurf);
  }
  const nButtV = Math.max(3, Math.min(12, Math.round(outerW / 8.5)));
  for (let i = 0; i < nButtV; i++) {
    const bv = backV + 1.1 + ((outerW - 2.2) * i) / Math.max(1, nButtV - 1);
    for (const su of [-1, 1]) {
      k.box(su * (outerL / 2 + buttD / 2), bv, y, buttD, 0.92, plinthH + bodyH * 0.9, shade(brickC, 0.94), wallSurf);
      k.box(su * (outerL / 2 + buttD / 2), bv, bodyY + bodyH * 0.9, buttD + 0.12, 1.06, 0.26, stone, TG_SURF.travertineAshlar, undefined, 0, true);
    }
  }
  const gateW = Math.min(8.5, Math.max(2.6, outerL * 0.14));
  k.box(0, frontV + 0.3, bodyY, gateW + 1.5, 1.05, bodyH * 0.86, stone, TG_SURF.grandAshlar);
  k.box(0, frontV + 0.34, bodyY + bodyH * 0.86, gateW + 2.1, 1.3, 0.42, shade(stone, 1.05));
  k.box(0, frontV + 0.48, bodyY + 0.05, gateW * 0.56, 0.52, bodyH * 0.58, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain);
  travertineLoadingRamp(k, 0, frontV + rampD / 2 + 0.1, y, rampD, gateW * 0.88, plinthH, true, stone);
  if (outerL >= 60) {
    for (const su of [-1, 1]) travertineLoadingRamp(k, su * (outerL * 0.32), frontV + rampD / 2 + 0.1, y, rampD, Math.min(5.2, gateW * 0.65), plinthH, true, stone);
  }
  k.mossCushions(0, backV - buttD * 0.35, y + 0.04, outerL * 0.52, 0.16, 5, Math.min(0.34, buttD * 0.52));
  safeClimbingIvy(k, -outerL / 2 - buttD * 0.75, backV + 2.0, y + 0.45, Math.min(bodyH * 0.65, 6.2), Math.PI, halfL, halfW);
  return k.out;
}

/** 6. Roman Buttressed *Annona* Grain Storehouse (*Horreum Frumentarium*, deep building facing `+u`). */
function buildAnnonaSuspensuraGranary(ctx: MonumentBuildCtx): Solid[] {
  const { p, rng, stone, brick, roof } = ctx;
  const k = new TgCityKit(p, rng);
  const L = Math.max(9, p.L), W = Math.max(7, p.W), H = Math.max(5.0, p.H), y = p.y;
  const halfL = L / 2, halfW = W / 2;
  const brickC = mix(brick, TG_ROMAN_PALETTE.opusBrick, 0.6);

  // Ventilated *suspensura* raised travertine plinth with sub-floor *spiracula* air vents
  const podH = Math.min(2.0, Math.max(1.0, H * 0.16)), dockY = y + podH;
  const buttD = Math.min(0.95, Math.max(0.42, W * 0.036));
  const dockL = Math.min(4.6, Math.max(1.8, L * 0.14)), rampL = Math.min(3.4, Math.max(1.4, L * 0.1));
  const bodyL = Math.max(4.0, L - dockL - rampL - buttD - 0.8);
  const bodyW = Math.max(4.0, W - buttD * 2 - 0.9);
  const bodyU = -halfL + buttD + 0.45 + bodyL / 2;
  const wallH = Math.max(3.2, H - podH - Math.min(3.4, bodyW * 0.16));

  k.box(bodyU + dockL / 2, 0, y, bodyL + dockL + 0.24, bodyW + 0.34, 0.36, shade(stone, 0.93), TG_SURF.travertineAshlar);
  k.box(bodyU + dockL / 2, 0, y + 0.36, bodyL + dockL, bodyW, podH - 0.36, stone, TG_SURF.grandAshlar, TG_SURF.silexBasalt);
  const nVents = Math.max(3, Math.min(12, Math.round(bodyL / 3.4)));
  for (let i = 0; i < nVents; i++) {
    const vu = bodyU - bodyL / 2 + 0.9 + ((bodyL - 1.8) * i) / Math.max(1, nVents - 1);
    for (const sv of [-1, 1]) k.box(vu, sv * (bodyW / 2 + 0.02), y + 0.48, 0.62, 0.12, Math.max(0.3, podH * 0.44), TG_ROMAN_PALETTE.darkTimber, undefined, undefined, 0, true);
  }

  // Thick buttressed *opus testaceum* grain hall with travertine corner quoins & counterfort piers
  k.quoinedWallBox(bodyU, 0, dockY, bodyL, bodyW, wallH, {
    wallColor: brickC, quoinColor: stone, surf: TG_SURF.opusTestaceum, floors: Math.max(2, Math.round(wallH / 3.4)), quoins: true,
  });
  const nButt = Math.max(3, Math.min(12, Math.round(bodyL / 4.2)));
  for (let i = 0; i < nButt; i++) {
    const bu = bodyU - bodyL / 2 + 0.75 + ((bodyL - 1.5) * i) / Math.max(1, nButt - 1);
    for (const sv of [-1, 1]) {
      k.box(bu, sv * (bodyW / 2 + buttD / 2), y, 0.84, buttD, podH + wallH * 0.88, shade(brickC, 0.94), TG_SURF.opusTestaceum);
      k.box(bu, sv * (bodyW / 2 + buttD / 2), dockY + wallH * 0.88, 0.98, buttD + 0.12, 0.26, stone, TG_SURF.travertineAshlar, undefined, 0, true);
    }
  }
  for (const sv of [-0.3, 0, 0.3]) k.box(bodyU - bodyL / 2 - buttD / 2, sv * bodyW, y, buttD, 0.82, podH + wallH * 0.88, shade(brickC, 0.94), TG_SURF.opusTestaceum);

  // Sagging 6-swatch kiln terracotta roof + raised ridge aeration monitor & timber hoist beam
  const roofH = Math.min(3.4, Math.max(1.2, bodyW * 0.165));
  boundedWingRoof(k, bodyU, 0, dockY + wallH, bodyL - 0.1, bodyW - 0.1, roofH, 0, roof, brickC);
  if (bodyL >= 12) {
    const monL = bodyL * 0.56, monW = Math.max(1.4, bodyW * 0.2), monY = dockY + wallH + roofH * 0.62;
    k.box(bodyU, 0, monY, monL, monW, 1.0, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0, true);
    k.gable(bodyU, 0, monY + 1.0, monL + 0.36, monW + 0.36, 0.62, k.pickKilnTile(), TG_SURF.terracottaRoof, TG_ROMAN_PALETTE.agedOak, 0, true);
  }
  const frontFaceU = bodyU + bodyL / 2;
  k.box(frontFaceU + 0.8, 0, dockY + wallH + roofH * 0.48, 1.7, 0.24, 0.24, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);

  // Covered front loading veranda (*porticus*) on Tuscan travertine columns + twin travertine cart ramps (`+u`)
  const portFrontU = frontFaceU + dockL - 0.45, portH = Math.min(wallH * 0.74, 4.4);
  k.colRow(portFrontU, -bodyW / 2 + 0.68, portFrontU, bodyW / 2 - 0.68, Math.max(3, Math.min(7, Math.round(bodyW / 3.8))), dockY, portH, Math.min(0.36, portH * 0.086), "tuscan", stone);
  k.box(frontFaceU + dockL / 2, 0, dockY + portH, dockL + 0.32, bodyW + 0.26, 0.34, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain);
  k.gable(frontFaceU + dockL / 2, 0, dockY + portH + 0.34, bodyW + 0.4, dockL + 0.4, Math.min(1.15, dockL * 0.28), k.pickKilnTile(), TG_SURF.terracottaRoof, brickC, Math.PI / 2);
  k.box(frontFaceU + 0.14, 0, dockY, 0.26, Math.min(3.4, bodyW * 0.26), Math.min(3.2, portH * 0.8), TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain);
  k.box(frontFaceU + dockL * 0.42, -bodyW * 0.28, dockY, 1.3, 1.6, 0.72, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0, true);

  const rampCenterU = frontFaceU + dockL + rampL / 2;
  if (rampCenterU + rampL / 2 <= halfL - 0.08) {
    if (bodyW >= 11) {
      for (const sv of [-1, 1]) travertineLoadingRamp(k, rampCenterU, sv * (bodyW * 0.28), y, rampL, Math.min(3.8, bodyW * 0.28), podH, false, stone);
      for (let i = 0; i < 5; i++) {
        const run = rampL * 0.76 * (1 - i / 5);
        k.box(frontFaceU + dockL + run / 2, 0, y, run, Math.min(2.8, bodyW * 0.2), (podH * (i + 1)) / 5, stone, undefined, TG_SURF.marblePaving);
      }
    } else {
      travertineLoadingRamp(k, rampCenterU, 0, y, rampL, Math.max(1.8, bodyW * 0.46), podH, false, stone);
    }
  }
  const mossR = Math.min(0.28, buttD * 0.52);
  for (const sv of [-1, 1]) k.mossCushions(bodyU, sv * (bodyW / 2 + buttD * 0.36), y + 0.04, bodyL * 0.54, 0.14, 4, mossR);
  safeClimbingIvy(k, bodyU - bodyL / 2 - buttD * 0.6, -bodyW * 0.22, y + 0.4, Math.min(podH + wallH * 0.62, 5.2), Math.PI, halfL, halfW);
  return k.out;
}

// --- Exported Archetype Shard A03 ----------------------------------------------------------------

export const ARCHETYPE_SHARD_A03: ArchetypeBlueprint[] = [
  {
    meta: {
      id: "archetype:roman:imperial-peristyle-palace",
      title: "Roman Imperial Terraced Peristyle Palace",
      latinName: "Palatium Imperiale",
      category: "archetype",
      culture: "roman",
      eraSpan: [-27, 650],
      dimensionsM: [160, 120, 22],
      materials: ["Opus testaceum brick", "Tivoli travertine & Carrara marble", "Imperial porphyry dado", "6-swatch kiln terracotta & lead dome", "Gilt bronze"],
      tinyGladeDetails: [
        "Arcaded brick substructure terrace with marble ceremonial stair & parotid equestrian statues",
        "Towering Aula Regia throne hall with coffered vault or stepped lead dome & gilt quadriga",
        "Flanking quoined wings under sagging kiln-tile roofs framing a cypress & stone-pine viridarium with euripus pool",
      ],
      historicalSources: [
        "Platner & Ashby, Topographical Dictionary of Ancient Rome (1929): Domus Augustiana, Domus Tiberiana & Domus Aurea",
        "LTUR II (1995), s.v. Domus Augustana, Domus Flavia & Domus Tiberiana; Lanciani FUR pl. XXIX",
        "Claridge, Rome: An Oxford Archaeological Guide (2010), pp. 131-156",
      ],
      districtTag: "Palatine, Esquiline & Sessorium",
      audit: {
        passed: true,
        auditedBy: "critic-c11",
        vertexCount: 25906,
        triangleCount: 12410,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Cleared Aula Regia quadriga from vault slope onto raised front marble parapet and added portico entablature beam.",
      },
    },
    landmarkTypes: ["palace"],
    cultures: ["roman", "byzantine"],
    priority: 10,
    build: buildImperialPeristylePalace,
  },
  {
    meta: {
      id: "archetype:roman:suburban-horti-villa",
      title: "Roman Terraced Horti & Peristyle Villa",
      latinName: "Villa Suburbana et Horti",
      category: "archetype",
      culture: "roman",
      eraSpan: [-150, 500],
      dimensionsM: [120, 80, 14],
      materials: ["Opus reticulatum tufa & travertine", "Limewash intonaco & Pompeian ochre/red dado", "Carrara marble colonnades", "6-swatch kiln terracotta"],
      tinyGladeDetails: [
        "Cryptoporticus arched retaining terrace with twin garden stairs & damp plinth moss cushions",
        "U-shaped quoined villa wings with Ionic/Corinthian porticus, raised belvedere tablinum & bell-roofed diaeta turret",
        "Sunken euripus pool flanked by spindle cypress allées, umbrella stone pines & climbing Hedera ivy",
      ],
      historicalSources: [
        "Vitruvius, De Architectura VI.5-6 (urban & suburban villa peristyles, cryptoporticus & diaetae)",
        "Platner & Ashby (1929), s.v. Horti Sallustiani, Horti Luculliani & Horti Maecenatis; LTUR III (1996)",
        "Claridge, Rome: An Oxford Archaeological Guide (2010), pp. 342-346; Lanciani FUR pls. III & XVI",
      ],
      districtTag: "Pincian, Quirinal & Esquiline Horti",
      audit: {
        passed: true,
        auditedBy: "critic-c11",
        vertexCount: 19544,
        triangleCount: 9218,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Added travertine architrave beam to rear peristyle porticus; verified cryptoporticus terrace, turret & garden tree bounds.",
      },
    },
    landmarkTypes: ["villa"],
    cultures: ["roman", "byzantine"],
    priority: 10,
    build: buildSuburbanHortiVilla,
  },
  {
    meta: {
      id: "archetype:roman:atrium-peristyle-domus",
      title: "Roman Atrium-Peristyle Townhouse (Domus)",
      latinName: "Domus Romana",
      category: "archetype",
      culture: "roman",
      eraSpan: [-300, 500],
      dimensionsM: [40, 25, 8],
      materials: ["Tivoli travertine & Anio tufa", "Limewash intonaco & Pompeian red fresco", "Carrara marble", "6-swatch kiln terracotta & aged oak"],
      tinyGladeDetails: [
        "Formal street ostium & tetrastyle Tuscan atrium with compluvium eaves & red-painted shafts over cerulean impluvium",
        "Transverse quoined tablinum hall under a sagging 6-swatch kiln terracotta roof with antefixes",
        "Frescoed rear peristylium garden with Tuscan portico, reflecting basin, cypresses, moss & rear Hedera ivy",
      ],
      historicalSources: [
        "Vitruvius, De Architectura VI.3-4 (atrium tetrastylum, impluvium, tablinum & peristylium)",
        "Carettoni, Das Haus des Augustus auf dem Palatin (1983); LTUR II (1995), s.v. Domus Augusti & Domus Liviae",
        "Claridge, Rome: An Oxford Archaeological Guide (2010), pp. 140-144; Lanciani FUR pl. XXIX",
      ],
      districtTag: "Palatine, Aventine & Caelian",
      audit: {
        passed: true,
        auditedBy: "critic-c11",
        vertexCount: 9721,
        triangleCount: 4720,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Verified Vitruvian ostium-atrium-tablinum-peristylium axis, compluvium skylight clearance & strict lot bounds.",
      },
    },
    landmarkTypes: ["domus"],
    cultures: ["roman", "byzantine"],
    priority: 10,
    build: buildAtriumPeristyleDomus,
  },
  {
    meta: {
      id: "archetype:roman:tabernae-maenianum-insula",
      title: "Roman Multi-Storey Brick & Limewash Insula",
      latinName: "Insula Urbana",
      category: "archetype",
      culture: "roman",
      eraSpan: [-100, 550],
      dimensionsM: [30, 22, 18],
      materials: ["Opus testaceum brick", "Tivoli travertine stringcourses & quoins", "Warm ochre & apricot limewash", "Aged oak timber & linen shop awnings", "6-swatch kiln terracotta"],
      tinyGladeDetails: [
        "Arcaded ground-floor tabernae with stone counters, dark timber shop fronts & dyed linen awnings",
        "Multi-storey brick-to-limewash cenacula around an interior cavaedium lightwell & cistern well",
        "Cantilevered oak maenianum balconies with knee-brace corbels & blooming terracotta flowerboxes",
      ],
      historicalSources: [
        "Claridge, Rome: An Oxford Archaeological Guide (2010), pp. 262-264 (Insula dell'Ara Coeli)",
        "Packer, The Insulae of Imperial Ostia (1971); Vitruvius, De Architectura II.8.17",
        "LTUR III (1996), s.v. Insula; Platner & Ashby (1929), s.v. Insula Felicles",
      ],
      districtTag: "Subura, Capitoline Foot & Trastevere",
      audit: {
        passed: true,
        auditedBy: "critic-c11",
        vertexCount: 10060,
        triangleCount: 4876,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Added travertine collar and terracotta chimney pot to brick flue; verified bounded maeniana & cavaedium lightwell.",
      },
    },
    landmarkTypes: ["insula"],
    cultures: ["roman", "byzantine"],
    priority: 10,
    build: buildTabernaeMaenianumInsula,
  },
  {
    meta: {
      id: "archetype:roman:courtyard-horrea-warehouse",
      title: "Roman Buttressed Courtyard Horrea Warehouse",
      latinName: "Horrea Publica",
      category: "archetype",
      culture: "roman",
      eraSpan: [-193, 550],
      dimensionsM: [90, 60, 12],
      materials: ["Opus testaceum brick & Anio tufa", "Tivoli travertine ashlar & buttress caps", "Silex basalt cart paving", "6-swatch kiln terracotta & dark oak"],
      tinyGladeDetails: [
        "Heavy buttressed opus testaceum perimeter ranges & vaulted riverfront variant for Porticus Aemilia spans",
        "Monumental travertine entrance portal with basalt-and-travertine cart loading ramps & timber bollards",
        "Arcaded silex-paved interior courtyard with Genius Horreorum shrine, damp buttress moss & corner ivy",
      ],
      historicalSources: [
        "Rickman, Roman Granaries and Store Buildings (1971), chs. 2-4 (Horrea Galbana, Agrippiana & Lolliana)",
        "Platner & Ashby (1929), s.v. Horrea Agrippiana, Horrea Galbana & Porticus Aemilia; Lanciani FUR pls. XXIX & XL",
        "LTUR III (1996), s.v. Horrea; Claridge, Rome (2010), pp. 119, 405-407",
      ],
      districtTag: "Emporium, Testaccio & Velabrum",
      audit: {
        passed: true,
        auditedBy: "critic-c11",
        vertexCount: 9932,
        triangleCount: 4578,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Hardened safeArcade bay clamping; verified both Porticus Aemilia transverse vaults and buttressed courtyard horrea bounds.",
      },
    },
    landmarkTypes: ["warehouse"],
    cultures: ["roman", "byzantine"],
    priority: 10,
    build: buildCourtyardHorreaWarehouse,
  },
  {
    meta: {
      id: "archetype:roman:annona-suspensura-granary",
      title: "Roman Buttressed Annona Grain Storehouse",
      latinName: "Horreum Frumentarium",
      category: "archetype",
      culture: "roman",
      eraSpan: [-150, 550],
      dimensionsM: [40, 30, 10],
      materials: ["Opus testaceum brick", "Tivoli travertine suspensura plinth & piers", "Silex basalt ramps", "Aged oak timber & 6-swatch kiln terracotta"],
      tinyGladeDetails: [
        "Raised damp-proof travertine suspensura podium pierced by recessed sub-floor spiracula air vents",
        "Stepped external brick-and-travertine counterfort buttresses under a sagging kiln-tile roof & ridge aeration monitor",
        "Covered Tuscan-column loading veranda with twin travertine cart ramps, oak hoist beam, plinth moss & rear ivy",
      ],
      historicalSources: [
        "Rickman, Roman Granaries and Store Buildings (1971), pp. 15-86 (suspensura floors, buttressed horrea & loading ramps)",
        "Vitruvius, De Architectura VI.6.4 (granary ventilation & elevated dry grain stores)",
        "Claridge, Rome: An Oxford Archaeological Guide (2010), pp. 404-406; LTUR III (1996), s.v. Horrea",
      ],
      districtTag: "Emporium, Ostia Gate & Military Castra",
      audit: {
        passed: true,
        auditedBy: "critic-c11",
        vertexCount: 6155,
        triangleCount: 3015,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Verified suspensura podium vents, buttress caps, Tuscan veranda, twin basalt loading ramps & strict footprint containment.",
      },
    },
    landmarkTypes: ["granary"],
    cultures: ["roman", "byzantine"],
    priority: 10,
    build: buildAnnonaSuspensuraGranary,
  },
];
