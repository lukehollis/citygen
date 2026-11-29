// Tiny Glade Roman Urban Vernacular Shard v05 — Corner Thermopolium & Caupona Wine-Shop
// Authentic Imperial Roman street-corner hot-food bar & wine tavern beneath multi-storey limewash
// rental cenacula: mitered L-shaped polychrome opus sectile marble counter with sunken terracotta
// dolia rims, stepped Ostian gradus display shelf, brick foculus brazier & smoking hearth chimney,
// sun-faded madder-and-linen striped street awning, slotted oak amphora rack, hanging Hedera
// wine-bush sign, cantilevered maenianum balcony, and sagging 6-swatch kiln terracotta roof.

import { makeFacadeSurf, TG_ROMAN_PALETTE, TG_SURF, TgCityKit } from "@/art-db/kit/tgCityKit";
import type { VernacularBlueprint, VernacularBuildCtx } from "@/art-db/types";
import { FACADE, mix, shade } from "@/worlds/cities/engine/solids";

const TAVERN_TRADES = new Set<string>([
  "thermopolium",
  "caupona",
  "vinarius",
  "cookshop",
  "tavern",
  "inn",
]);

const COUNTER_MARBLES = [
  TG_ROMAN_PALETTE.gialloAntico,
  TG_ROMAN_PALETTE.carraraMarble,
  TG_ROMAN_PALETTE.porphyry,
  TG_ROMAN_PALETTE.cipollino,
] as const;

const DOLIA_CONTENTS = [
  "#5a2520", // spiced mulsum / Campanian red wine
  "#9f6c32", // hot chickpea & spelt puls
  "#6d4226", // braised pork & lentil stew
  "#4c4a26", // herb-cured olives & oil
  "#783628", // garum-glazed ragout
] as const;

const UPPER_LIMEWASH = [
  TG_ROMAN_PALETTE.limewashCream,
  TG_ROMAN_PALETTE.limewashOchre,
  TG_ROMAN_PALETTE.limewashApricot,
  TG_ROMAN_PALETTE.limewashRose,
] as const;

const clamp = (v: number, lo: number, hi: number): number =>
  lo <= hi ? Math.max(lo, Math.min(hi, v)) : (lo + hi) * 0.5;

/** Sculpted Campanian Dressel 2-4 terracotta wine amphora (`detail: true`). */
function buildAmphora(k: TgCityKit, u: number, v: number, y: number, clay: string, scale = 1.0): void {
  const s = Math.max(0.55, scale);
  k.cyl(u, v, y, 0.045 * s, 0.24 * s, shade(clay, 0.9), 7, 0.145 * s, undefined, undefined, true);
  k.cyl(u, v, y + 0.23 * s, 0.145 * s, 0.28 * s, clay, 8, 0.135 * s, undefined, undefined, true);
  k.cyl(u, v, y + 0.50 * s, 0.135 * s, 0.14 * s, shade(clay, 1.04), 8, 0.052 * s, undefined, undefined, true);
  k.cyl(u, v, y + 0.63 * s, 0.05 * s, 0.18 * s, shade(clay, 0.96), 7, 0.048 * s, undefined, undefined, true);
  k.cyl(u, v, y + 0.79 * s, 0.068 * s, 0.045 * s, shade(clay, 1.08), 7, 0.064 * s, undefined, undefined, true);
}

/** Sunken terracotta dolium collar lip & broth/wine well flush in the marble counter. */
function buildDoliumRim(
  k: TgCityKit,
  u: number,
  v: number,
  topY: number,
  clay: string,
  fillColor: string,
  hasLid: boolean
): void {
  k.cyl(u, v, topY - 0.01, 0.215, 0.055, clay, 10, 0.195, undefined, undefined, true);
  k.cyl(u, v, topY + 0.032, 0.15, 0.024, fillColor, 10, 0.15, undefined, undefined, true);
  if (hasLid) {
    k.cyl(u + 0.04, v - 0.03, topY + 0.052, 0.16, 0.022, TG_ROMAN_PALETTE.agedOak, 8, 0.155, TG_SURF.timberGrain, undefined, true);
    k.cyl(u + 0.04, v - 0.03, topY + 0.072, 0.03, 0.034, TG_ROMAN_PALETTE.darkTimber, 6, 0.022, undefined, undefined, true);
  }
}

/** Sun-faded madder-and-linen striped shop awning (*velum*) with ledger, posts & valence. */
function buildStripedAwning(
  k: TgCityKit,
  centerU: number,
  anchorV: number,
  highY: number,
  spanLen: number,
  projD: number,
  outDir: number,
  turn: number,
  stripeA: string,
  stripeB: string,
  floorY: number
): void {
  const ct = Math.cos(turn);
  const st = Math.sin(turn);
  const toLocal = (lx: number, lz: number): [number, number] => [
    centerU + lx * ct - lz * st,
    anchorV + lx * st + lz * ct,
  ];

  const [lbU, lbV] = toLocal(0, outDir * 0.06);
  k.box(lbU, lbV, highY - 0.08, spanLen + 0.12, 0.13, 0.13, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, turn, true);

  const bands = 3;
  const dropTotal = Math.min(0.44, projD * 0.36);
  const nStripes = Math.max(3, Math.min(11, Math.round(spanLen / 0.62)));
  const stripeW = spanLen / Math.max(1, nStripes);
  const bandD = projD / bands;

  for (let b = 0; b < bands; b++) {
    const t = (b + 0.5) / bands;
    const bandY = highY - t * dropTotal;
    const lz = outDir * (t * projD);
    for (let i = 0; i < nStripes; i++) {
      const [su, sv] = toLocal(-spanLen / 2 + (i + 0.5) * stripeW, lz);
      k.box(su, sv, bandY, stripeW + 0.015, bandD + 0.035, 0.052, i % 2 === 0 ? stripeA : stripeB, TG_SURF.linenCloth, TG_SURF.linenCloth, turn, b > 0);
    }
  }

  const frontY = highY - dropTotal;
  const [fpU, fpV] = toLocal(0, outDir * (projD - 0.04));
  k.box(fpU, fpV, frontY - 0.06, spanLen + 0.1, 0.085, 0.085, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, turn, true);
  for (let i = 0; i < nStripes; i++) {
    const [vu, vv] = toLocal(-spanLen / 2 + (i + 0.5) * stripeW, outDir * (projD + 0.01));
    const col = i % 2 === 0 ? shade(stripeA, 0.94) : shade(stripeB, 0.95);
    k.box(vu, vv, frontY - 0.23, stripeW * 0.92, 0.042, 0.21, col, TG_SURF.linenCloth, undefined, turn, true);
  }

  const postH = Math.max(1.2, frontY - 0.06 - floorY);
  const nPosts = spanLen >= 4.4 ? 3 : 2;
  for (let i = 0; i < nPosts; i++) {
    const lx = -spanLen / 2 + 0.18 + ((spanLen - 0.36) * i) / Math.max(1, nPosts - 1);
    const [pu, pv] = toLocal(lx, outDir * (projD - 0.08));
    k.box(pu, pv, floorY, 0.21, 0.21, 0.19, TG_ROMAN_PALETTE.travertine, TG_SURF.travertineAshlar, undefined, turn, true);
    k.box(pu, pv, floorY + 0.19, 0.105, 0.105, Math.max(0.4, postH - 0.19), TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, turn, true);
  }
}

/**
 * Mitered L-shaped polychrome opus sectile marble street counter (*mensa*) with sunken dolia rims,
 * non-overlapping 3-tier Ostian marble *gradus* cup display shelf, and inner brick *foculus* brazier.
 */
function buildThermopoliumCounter(
  k: TgCityKit,
  cornerOuterU: number,
  frontArmV: number,
  frontArmLen: number,
  cornerArmLen: number,
  counterD: number,
  floorY: number,
  fv: number,
  cs: number
): { hearthU: number; hearthV: number; innerEndU: number } {
  const cH = 0.92;
  const cD = Math.max(0.50, Math.min(0.72, counterD));
  const slabH = 0.075;
  const topY = floorY + cH + slabH;
  const frontArmU = cornerOuterU - cs * (frontArmLen / 2);
  const cornerArmU = cornerOuterU - cs * (cD / 2);
  const cornerArmV = frontArmV - fv * (cD / 2 + cornerArmLen / 2);

  // Front arm masonry, Carrara countertop slab, polychrome marble slabs & peperino base plinth
  k.box(frontArmU, frontArmV, floorY, frontArmLen, cD, cH, TG_ROMAN_PALETTE.travertineWarm, TG_SURF.travertineAshlar);
  k.box(frontArmU, frontArmV, floorY + cH, frontArmLen + 0.08, cD + 0.08, slabH, TG_ROMAN_PALETTE.carraraMarble, undefined, TG_SURF.marblePaving);
  const nFrontPanels = Math.max(3, Math.min(8, Math.round(frontArmLen / 0.62)));
  const panelW = (frontArmLen - 0.12) / Math.max(1, nFrontPanels);
  for (let i = 0; i < nFrontPanels; i++) {
    const pu = frontArmU - (frontArmLen - 0.12) / 2 + (i + 0.5) * panelW;
    k.box(pu, frontArmV + fv * (cD / 2 + 0.022), floorY + 0.1, panelW * 0.88, 0.042, cH - 0.16, COUNTER_MARBLES[i % COUNTER_MARBLES.length], undefined, undefined, 0, true);
  }
  k.box(frontArmU, frontArmV + fv * (cD / 2 + 0.028), floorY, frontArmLen + 0.04, 0.075, 0.1, TG_ROMAN_PALETTE.peperino, undefined, undefined, 0, true);

  // Corner return arm flush against inner face of front arm
  k.box(cornerArmU, cornerArmV, floorY, cD, cornerArmLen, cH, TG_ROMAN_PALETTE.travertineWarm, TG_SURF.travertineAshlar);
  k.box(cornerArmU, cornerArmV, floorY + cH, cD + 0.08, cornerArmLen + 0.04, slabH, TG_ROMAN_PALETTE.carraraMarble, undefined, TG_SURF.marblePaving);
  const nSidePanels = Math.max(2, Math.min(6, Math.round(cornerArmLen / 0.62)));
  const sidePanelD = (cornerArmLen - 0.12) / Math.max(1, nSidePanels);
  for (let i = 0; i < nSidePanels; i++) {
    const pv = cornerArmV - (cornerArmLen - 0.12) / 2 + (i + 0.5) * sidePanelD;
    k.box(cornerArmU + cs * (cD / 2 + 0.022), pv, floorY + 0.1, 0.042, sidePanelD * 0.88, cH - 0.16, COUNTER_MARBLES[(i + 2) % COUNTER_MARBLES.length], undefined, undefined, 0, true);
  }
  k.box(cornerArmU + cs * (cD / 2 + 0.028), cornerArmV, floorY, 0.075, cornerArmLen + 0.04, 0.1, TG_ROMAN_PALETTE.peperino, undefined, undefined, 0, true);

  // Stepped 3-tier Ostian marble display shelf (*gradus*) reserved cleanly on non-corner end
  const gradW = Math.min(0.70, frontArmLen * 0.25);
  const gradU = frontArmU - cs * (frontArmLen / 2 - gradW / 2 - 0.08);
  for (let step = 0; step < 3; step++) {
    const col = step === 1 ? TG_ROMAN_PALETTE.gialloAntico : TG_ROMAN_PALETTE.carraraMarble;
    k.box(gradU, frontArmV - fv * (step * 0.07), topY + step * 0.145, gradW, 0.54 - step * 0.14, 0.145, col, undefined, TG_SURF.marblePaving, 0, true);
  }
  for (const cuOff of [-0.18, 0.0, 0.18]) {
    k.cyl(gradU + cuOff, frontArmV + fv * 0.20, topY + 0.145, 0.046, 0.095, TG_ROMAN_PALETTE.opusBrick, 6, 0.058, undefined, undefined, true);
  }
  k.cyl(gradU + cs * 0.12, frontArmV - fv * 0.14, topY + 0.435, 0.062, 0.21, TG_ROMAN_PALETTE.agedBronze, 7, 0.038, undefined, undefined, true);

  // Sunken terracotta dolia rims spaced clear of both the gradus shelf & corner elbow
  const doliaStartU = gradU + cs * (gradW / 2 + 0.42);
  const doliaEndU = cornerOuterU - cs * (cD * 0.65);
  const nFrontDolia = Math.max(2, Math.min(4, Math.floor(Math.abs(doliaEndU - doliaStartU) / 0.72) + 1));
  for (let i = 0; i < nFrontDolia; i++) {
    const t = nFrontDolia === 1 ? 0.5 : i / Math.max(1, nFrontDolia - 1);
    const du = doliaStartU + (doliaEndU - doliaStartU) * t;
    buildDoliumRim(k, du, frontArmV, topY, TG_ROMAN_PALETTE.kilnTiles[(i + 1) % TG_ROMAN_PALETTE.kilnTiles.length], DOLIA_CONTENTS[i % DOLIA_CONTENTS.length], i === 1);
  }
  const nSideDolia = cornerArmLen >= 1.9 ? 2 : 1;
  for (let i = 0; i < nSideDolia; i++) {
    const dv = nSideDolia === 1 ? cornerArmV : cornerArmV - cornerArmLen * 0.26 + (cornerArmLen * 0.52 * i) / Math.max(1, nSideDolia - 1);
    buildDoliumRim(k, cornerArmU, dv, topY, TG_ROMAN_PALETTE.kilnTiles[(i + 3) % TG_ROMAN_PALETTE.kilnTiles.length], DOLIA_CONTENTS[(i + 3) % DOLIA_CONTENTS.length], i === 0);
  }

  // Built-in brick charcoal brazier (*foculus*) & bronze hot-water cauldron at inner end of return arm
  const hearthU = cornerArmU;
  const hearthV = cornerArmV - fv * (cornerArmLen / 2 + 0.34);
  k.box(hearthU, hearthV, floorY, cD, 0.64, cH + 0.06, TG_ROMAN_PALETTE.opusBrickDark, TG_SURF.opusTestaceum, undefined, 0, true);
  k.box(hearthU, hearthV, floorY + cH + 0.06, cD * 0.64, 0.42, 0.048, "#c95b2a", undefined, undefined, 0, true);
  k.cyl(hearthU, hearthV, floorY + cH + 0.09, 0.195, 0.27, TG_ROMAN_PALETTE.agedBronze, 10, 0.155, undefined, undefined, true);

  return { hearthU, hearthV, innerEndU: cornerOuterU - cs * frontArmLen };
}

/** Slotted oak amphora rack (*pluteus*), shaded tavern nook bench/table, lantern & Hedera sign. */
function buildTavernStreetStories(
  k: TgCityKit,
  rackU: number,
  rackV: number,
  rackLen: number,
  nookU: number,
  nookV: number,
  hasNook: boolean,
  hasTable: boolean,
  signU: number,
  signV: number,
  signY: number,
  floorY: number,
  fv: number,
  cs: number
): void {
  const rackTurn = Math.PI / 2;
  for (const endV of [-rackLen / 2 + 0.08, rackLen / 2 - 0.08]) {
    k.box(rackU, rackV + endV, floorY, 0.11, 0.44, 0.72, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, rackTurn, true);
  }
  for (const railU of [-0.15, 0.15]) {
    k.box(rackU + railU, rackV, floorY + 0.42, rackLen, 0.07, 0.09, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, rackTurn, true);
    k.box(rackU + railU, rackV, floorY + 0.14, rackLen, 0.06, 0.07, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, rackTurn, true);
  }
  const nAmph = Math.max(3, Math.min(5, Math.floor(rackLen / 0.40)));
  for (let i = 0; i < nAmph; i++) {
    const av = rackV - rackLen / 2 + 0.24 + ((rackLen - 0.48) * i) / Math.max(1, nAmph - 1);
    buildAmphora(k, rackU, av, floorY + 0.06, TG_ROMAN_PALETTE.kilnTiles[(i * 2) % TG_ROMAN_PALETTE.kilnTiles.length], 0.92 + (i % 2) * 0.08);
  }

  // Customer plank bench & round oak wine-table nestled in the shaded nook beside the counter
  if (hasNook) {
    k.box(nookU, nookV, floorY + 0.36, 1.28, 0.34, 0.075, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0, true);
    for (const leg of [-0.46, 0.46]) {
      k.box(nookU + leg, nookV, floorY, 0.15, 0.30, 0.36, TG_ROMAN_PALETTE.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
    }
    if (hasTable) {
      const tblU = nookU + cs * 0.98;
      k.cyl(tblU, nookV, floorY, 0.085, 0.62, TG_ROMAN_PALETTE.darkTimber, 7, 0.068, TG_SURF.timberGrain, undefined, true);
      k.cyl(tblU, nookV, floorY + 0.62, 0.29, 0.055, TG_ROMAN_PALETTE.agedOak, 10, 0.29, TG_SURF.timberGrain, undefined, true);
      k.cyl(tblU - cs * 0.05, nookV + fv * 0.04, floorY + 0.675, 0.065, 0.20, TG_ROMAN_PALETTE.kilnTiles[2], 7, 0.036, undefined, undefined, true);
    }
  }

  // Forged-iron corner bracket, hanging oil lantern & iconic Hedera ivy wine-bush sign
  k.box(signU, signV, signY, 0.54, 0.055, 0.055, "#3a393d", undefined, undefined, 0, true);
  k.cyl(signU + cs * 0.15, signV + fv * 0.08, signY - 0.33, 0.09, 0.25, TG_ROMAN_PALETTE.giltBronze, 6, 0.078, undefined, undefined, true);
  k.cyl(signU + cs * 0.15, signV + fv * 0.08, signY - 0.08, 0.115, 0.075, "#3a393d", 6, 0.028, undefined, undefined, true);
  k.dome(signU - cs * 0.13, signV + fv * 0.04, signY - 0.25, 0.23, 0.27, TG_ROMAN_PALETTE.ivyLeaf, 8, TG_SURF.ivyFoliage, true);
}

const ROMAN_THERMOPOLIUM_CAUPONA_BP: VernacularBlueprint = {
  meta: {
    id: "vernacular:rome:v05-thermopolium-caupona",
    title: "Roman Corner Thermopolium & Caupona Wine-Shop",
    latinName: "Thermopolium et Caupona cum Cenaculis",
    category: "vernacular",
    culture: "roman",
    eraSpan: [-150, 476],
    dimensionsM: [11.5, 10.5, 11.2],
    materials: [
      "Polychrome Opus Sectile Marble Counter (Giallo Antico, Carrara, Porphyry, Cipollino)",
      "Opus Testaceum Brick & Tivoli Travertine Corner Piers",
      "Sun-Faded Madder & Undyed Linen Velum Awning",
      "Warm Limewash Intonaco Cenacula & Pompeian Red Dado",
      "Aged Oak Maenianum Balcony & Slotted Amphora Rack",
      "6-Swatch Campanian Kiln Terracotta Imbrices & Tegulae",
    ],
    tinyGladeDetails: [
      "Open corner taberna loggia framing a mitered L-shaped polychrome marble street counter",
      "Sunken terracotta dolia rims brimming with spiced wine, chickpea puls, and stews",
      "3-tier Ostian stepped marble gradus shelf with redware cups and bronze oenochoe",
      "Built-in brick foculus brazier with bronze boiler pot and smoking roof hearth chimney",
      "Pitched madder-and-linen striped street awning with scalloped valence and oak posts",
      "Slotted oak pluteus amphora rack cradling Dressel 2-4 Campanian wine jars",
      "Hanging Hedera ivy wine-bush sign, forged lantern, shaded seating nook, and wall lararium",
      "Cantilevered limewash cenacula with travertine quoins, oak maenianum, climbing ivy, and moss",
    ],
    historicalSources: [
      "Ostia Antica, Thermopolium della Via di Diana (Reg. I, Ins. II, 5, ca. 120-250 CE; Claridge Rome; Meiggs Roman Ostia)",
      "Pompeii, Thermopolium of Vetutius Placidus (Reg. I, VIII, 8) & Regio V Corner Thermopolium (Reg. V, III, 4)",
      "Steven J. R. Ellis, The Roman Retail Revolution: The Socio-Economic World of the Taberna (Oxford, 2018)",
      "LTUR (Steinby, s.v. Tabernae, Subura, Vicus Tuscus); Lanciani FUR (sheets 22 & 29); Platner-Ashby",
      "Vitruvius, De Architectura 2.8.17-20 (multi-storey urban cenacula); Martial, Epigrams 7.61",
    ],
    districtTag: "Subura · Argiletum · Via Lata · Emporium",
    audit: {
      passed: true,
      auditedBy: "critic-c12",
      vertexCount: 10097,
      triangleCount: 4809,
      zeroNaN: true,
      grounded: true,
      footprintBounded: true,
      tinyGladeScore: 10,
      notes: "Resolved travertine corner-pier and side-pier penetration through L-shaped polychrome marble counter and foculus brazier; centered Step-0 redware cups cleanly on exposed gradus ledge; relocated climbing ivy onto upper jettied corner wall and front stair pier to eliminate overhang burial and amphora-rack overlap.",
    },
  },
  cultures: ["roman"],
  weight: 2.6,
  matches: (ctx: VernacularBuildCtx): boolean => {
    if (ctx.w < 5.5 || ctx.d < 5.0) return false;
    if (ctx.trade && TAVERN_TRADES.has(ctx.trade)) return true;
    const busyStreet =
      ctx.use === "commercial" ||
      ctx.use === "market" ||
      ctx.use === "port" ||
      (ctx.use === "residential" && ctx.density >= 0.72);
    return ctx.shop && busyStreet && ctx.floors >= 2 && ctx.floors <= 5 && ctx.wealth <= 0.78;
  },
  build: (ctx: VernacularBuildCtx) => {
    const L = Math.max(5.5, ctx.w);
    const W = Math.max(5.0, ctx.d);
    const halfL = L / 2;
    const halfW = W / 2;
    const floors = Math.max(1, Math.min(5, Math.round(ctx.floors || 3)));
    const fh = Math.max(2.9, Math.min(3.8, ctx.floorH || 3.4));
    const baseY = ctx.y;

    const k = new TgCityKit({ c: ctx.c, L, W, H: floors * fh, rot: ctx.rot, y: baseY }, ctx.rng);
    const fv = -Math.sin(ctx.rot) * ctx.front[0] + Math.cos(ctx.rot) * ctx.front[1] >= 0 ? 1 : -1;
    const frontTurn = fv > 0 ? 0 : Math.PI;
    // Opens toward +u on [0,0] turntable preview and alternates organically across city blocks
    const cs = (Math.floor(ctx.c[0] * 0.13 + ctx.c[1] * 0.17) & 1) === 0 ? 1 : -1;

    const upperWallColor = mix(ctx.wallColor || TG_ROMAN_PALETTE.limewashCream, k.rng.pick(UPPER_LIMEWASH), 0.58);
    const roofColor = mix(ctx.roofColor || k.pickKilnTile(), k.pickKilnTile(), 0.55);
    const awningPrimary = k.rng.chance(0.74) ? TG_ROMAN_PALETTE.awningMadder : TG_ROMAN_PALETTE.awningSaffron;
    const awningSecondary = TG_ROMAN_PALETTE.awningLinen;

    // 1. Grounded Crepido Plinth & Opus Spicatum Tavern Floor (strictly within [-L/2,+L/2] x [-W/2,+W/2])
    const floorY = baseY + 0.16;
    k.box(0, 0, baseY, L, W, 0.16, shade(TG_ROMAN_PALETTE.peperino, 1.04), TG_SURF.travertineAshlar, TG_SURF.cobbleCourt);

    const sidePad = Math.min(0.42, Math.max(0.24, L * 0.045));
    const rearPad = Math.min(0.40, Math.max(0.24, W * 0.045));
    const apronD = Math.min(1.62, Math.max(1.02, W * 0.155));
    const cornerPad = Math.min(1.26, Math.max(0.76, L * 0.115));

    const gfW = Math.max(3.4, L - sidePad - cornerPad);
    const gfD = Math.max(3.2, W - rearPad - apronD);
    const gfCenterU = (-cs * (cornerPad - sidePad)) / 2;
    const gfCenterV = (-fv * (apronD - rearPad)) / 2;
    const frontWallV = gfCenterV + fv * (gfD / 2);
    const rearWallV = gfCenterV - fv * (gfD / 2);
    const cornerWallU = gfCenterU + cs * (gfW / 2);
    const partyWallU = gfCenterU - cs * (gfW / 2);

    k.box(gfCenterU, gfCenterV, floorY, gfW - 0.12, gfD - 0.12, 0.055, shade(TG_ROMAN_PALETTE.opusBrick, 0.96), undefined, TG_SURF.brickHerringbone);
    k.box(gfCenterU, fv * (halfW - apronD / 2 - 0.04), floorY, Math.max(2.6, L - sidePad - 0.24), Math.max(0.5, apronD - 0.08), 0.04, TG_ROMAN_PALETTE.travertine, undefined, TG_SURF.marblePaving, 0, true);

    // 2. Open Ground-Floor Taberna Shell (Opus Testaceum Walls, Pompeian Dado, Travertine Piers)
    const gfH = fh * 1.06;
    const gfTopY = floorY + gfH;
    const wallT = 0.44;
    const brickC = TG_ROMAN_PALETTE.opusBrick;
    const sideSolidD = Math.max(1.2, gfD * 0.45);
    const sideSolidV = rearWallV + fv * (sideSolidD / 2);

    k.box(gfCenterU, rearWallV + fv * (wallT / 2), floorY, gfW, wallT, gfH, brickC, TG_SURF.opusTestaceum);
    k.box(partyWallU + cs * (wallT / 2), gfCenterV, floorY, wallT, gfD, gfH, brickC, TG_SURF.opusTestaceum);
    k.box(cornerWallU - cs * (wallT / 2), sideSolidV, floorY, wallT, sideSolidD, gfH, brickC, TG_SURF.opusTestaceum);
    k.box(partyWallU - cs * 0.02, gfCenterV, floorY + 0.04, 0.075, gfD + 0.04, 1.12, TG_ROMAN_PALETTE.pompeianRed, undefined, undefined, 0, true);
    k.box(cornerWallU + cs * 0.02, sideSolidV, floorY + 0.04, 0.075, sideSolidD + 0.04, 1.12, TG_ROMAN_PALETTE.pompeianRed, undefined, undefined, 0, true);

    // Dim interior back-room tavern wall with painted Pompeian menu panel & Lararium niche
    const innerD = Math.max(0.95, Math.min(gfD * 0.42, gfD - 1.85));
    k.box(gfCenterU - cs * 0.14, rearWallV + fv * (wallT + innerD / 2 - 0.08), floorY + 0.06, Math.max(1.5, gfW - wallT * 2 - 0.3), innerD, gfH - 0.28, shade(TG_ROMAN_PALETTE.limewashOchre, 0.56), undefined, undefined, 0, true);
    const menuU = gfCenterU + cs * (gfW * 0.08);
    const menuV = rearWallV + fv * (wallT + innerD + 0.02);
    k.box(menuU, menuV, floorY + 1.05, Math.min(2.05, gfW * 0.35), 0.08, 1.16, TG_ROMAN_PALETTE.pompeianOchre, undefined, undefined, 0, true);
    k.box(menuU, menuV + fv * 0.04, floorY + 1.15, Math.min(1.8, gfW * 0.29), 0.06, 0.92, TG_ROMAN_PALETTE.pompeianRed, undefined, undefined, 0, true);
    const larU = gfCenterU - cs * (gfW * 0.18);
    k.box(larU, menuV + fv * 0.06, floorY + 1.38, 0.60, 0.18, 0.08, TG_ROMAN_PALETTE.travertine, undefined, undefined, 0, true);
    k.box(larU, menuV + fv * 0.04, floorY + 1.46, 0.50, 0.14, 0.50, TG_ROMAN_PALETTE.limewashCream, undefined, undefined, 0, true);
    k.gable(larU, menuV + fv * 0.06, floorY + 1.96, 0.62, 0.24, 0.24, TG_ROMAN_PALETTE.kilnTiles[1], TG_SURF.terracottaRoof, TG_ROMAN_PALETTE.travertine, 0, true);

    // Street-front scalae stair doorway to upper cenacula (separate from open tavern counter)
    const stairBayW = Math.min(1.95, Math.max(1.32, gfW * 0.23));
    const stairBayU = partyWallU + cs * (stairBayW / 2);
    k.box(stairBayU, frontWallV - fv * (wallT / 2), floorY, stairBayW, wallT, gfH, brickC, TG_SURF.opusTestaceum);
    const doorW = Math.min(1.04, stairBayW * 0.56);
    const doorH = Math.min(2.2, gfH * 0.64);
    for (const s of [-1, 1]) {
      k.box(stairBayU + s * (doorW / 2 + 0.1), frontWallV + fv * 0.04, floorY, 0.19, 0.18, doorH + 0.12, TG_ROMAN_PALETTE.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
    }
    k.box(stairBayU, frontWallV + fv * 0.05, floorY + doorH, doorW + 0.50, 0.21, 0.21, TG_ROMAN_PALETTE.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
    k.box(stairBayU, frontWallV - fv * 0.02, floorY + 0.06, doorW, 0.08, doorH - 0.06, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
    k.box(stairBayU, frontWallV + fv * 0.26, floorY, doorW + 0.44, 0.42, 0.10, TG_ROMAN_PALETTE.travertine, undefined, TG_SURF.marblePaving, 0, true);
    k.box(stairBayU, frontWallV + fv * 0.02, floorY + doorH + 0.34, doorW * 0.76, 0.08, 0.42, "#2d2834", undefined, undefined, 0, true);

    // Molded Tivoli travertine piers & heavy oak lintel beams (*trabes*) framing the open corner
    const pierPts: [number, number][] = [
      [cornerWallU - cs * 0.26, frontWallV - fv * 0.26],
      [partyWallU + cs * (stairBayW + 0.16), frontWallV - fv * 0.26],
      [cornerWallU - cs * 0.26, sideSolidV + fv * (sideSolidD / 2 + 0.16)],
    ];
    for (const [pu, pv] of pierPts) {
      k.box(pu, pv, floorY, 0.50, 0.50, 0.24, TG_ROMAN_PALETTE.travertine, TG_SURF.travertineAshlar);
      k.box(pu, pv, floorY + 0.24, 0.42, 0.42, gfH - 0.48, TG_ROMAN_PALETTE.travertineWarm, TG_SURF.travertineAshlar);
      k.box(pu, pv, gfTopY - 0.24, 0.52, 0.52, 0.24, TG_ROMAN_PALETTE.travertine, TG_SURF.travertineAshlar);
    }

    const openFrontW = Math.max(2.0, gfW - stairBayW - 0.16);
    const openFrontU = partyWallU + cs * (stairBayW + openFrontW / 2 + 0.08);
    k.box(openFrontU, frontWallV - fv * 0.22, gfTopY - 0.36, openFrontW + 0.2, 0.40, 0.32, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain);
    const openSideD = Math.max(1.4, gfD - sideSolidD);
    const openSideV = frontWallV - fv * (openSideD / 2);
    k.box(cornerWallU - cs * 0.22, openSideV, gfTopY - 0.36, 0.40, openSideD + 0.2, 0.32, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain);

    // 3. Mitered L-Shaped Polychrome Marble Thermopolium Counter, Sunken Dolia & Foculus Brazier
    // Positioned cleanly outside the travertine corner piers (zero pier penetration or rack collision)
    const counterD = Math.min(0.68, Math.max(0.50, cornerPad - 0.24));
    const frontCounterLen = Math.max(2.2, Math.min(openFrontW - 0.48, L * 0.46));
    const cornerOuterU = clamp(cornerWallU + cs * (0.02 + counterD), -halfL + 0.22, halfL - 0.22);
    const frontCounterV = frontWallV + fv * (0.02 + counterD / 2);
    const cornerCounterLen = Math.max(1.05, Math.min(openSideD - 0.78, W * 0.28));
    const { hearthU, hearthV, innerEndU } = buildThermopoliumCounter(k, cornerOuterU, frontCounterV, frontCounterLen, cornerCounterLen, counterD, floorY + 0.04, fv, cs);

    // 4. Sun-Faded Madder & Linen Striped Street Awnings (*Vela*) over Front & Corner Apron
    const frontAwningProj = Math.max(0.66, Math.min(1.24, apronD - 0.18));
    const frontAwningSpan = Math.min(openFrontW + 0.32, L - sidePad - cornerPad * 0.52);
    const frontAwningU = clamp(openFrontU + cs * 0.14, -halfL + frontAwningSpan / 2 + 0.18, halfL - frontAwningSpan / 2 - 0.18);
    buildStripedAwning(k, frontAwningU, frontWallV, gfTopY - 0.38, frontAwningSpan, frontAwningProj, fv, 0, awningPrimary, awningSecondary, floorY + 0.04);

    const sideAwningProj = Math.max(0.52, Math.min(0.92, cornerPad - 0.18));
    const sideAwningSpan = Math.min(openSideD + 0.28, gfD - 0.65);
    buildStripedAwning(k, cornerWallU, openSideV, gfTopY - 0.42, sideAwningSpan, sideAwningProj, -cs, Math.PI / 2, awningPrimary, awningSecondary, floorY + 0.04);

    // 5. Slotted Oak Amphora Rack, Shaded Nook Bench/Table & Hanging Hedera Wine-Bush Sign
    const rackLen = Math.min(2.1, Math.max(1.25, sideSolidD * 0.72));
    const rackU = clamp(cornerWallU + cs * Math.min(0.42, cornerPad * 0.48), -halfL + 0.34, halfL - 0.34);
    const rackV = clamp(sideSolidV, -halfW + rackLen / 2 + 0.24, halfW - rackLen / 2 - 0.24);
    const stairEdgeU = partyWallU + cs * (stairBayW + 0.42);
    const nookSpan = Math.abs(innerEndU - stairEdgeU);
    const hasNook = nookSpan >= 1.65;
    const hasTable = nookSpan >= 2.55;
    const nookU = clamp(stairEdgeU + cs * 0.72, -halfL + 0.76, halfL - 0.76);
    const nookV = clamp(frontWallV + fv * Math.min(0.56, apronD * 0.42), -halfW + 0.36, halfW - 0.36);
    const signU = clamp(cornerWallU + cs * 0.24, -halfL + 0.42, halfL - 0.42);
    const signV = clamp(frontWallV + fv * 0.16, -halfW + 0.38, halfW - 0.38);
    buildTavernStreetStories(k, rackU, rackV, rackLen, nookU, nookV, hasNook, hasTable, signU, signV, gfTopY - 0.12, floorY + 0.04, fv, cs);

    // 6. Cantilevered Upper Limewash Cenacula, Travertine Quoins, Oak Maenianum & Top Loggia
    const upperFloors = Math.max(0, floors - 1);
    const jettyF = Math.min(0.32, apronD * 0.26);
    const jettyC = Math.min(0.28, cornerPad * 0.30);
    const upperW = Math.min(L - 0.48, gfW + jettyC);
    const upperD = Math.min(W - 0.48, gfD + jettyF);
    const upperU = gfCenterU + cs * (jettyC / 2);
    const upperV = gfCenterV + fv * (jettyF / 2);

    k.box(upperU, upperV, gfTopY - 0.14, upperW + 0.22, upperD + 0.22, 0.22, TG_ROMAN_PALETTE.travertine, TG_SURF.travertineAshlar);
    const nCorb = Math.max(3, Math.min(9, Math.round(upperW / 1.45)));
    for (let i = 0; i < nCorb; i++) {
      const cu = upperU - upperW / 2 + 0.42 + ((upperW - 0.84) * i) / Math.max(1, nCorb - 1);
      k.box(cu, frontWallV + fv * (jettyF * 0.45), gfTopY - 0.44, 0.16, Math.max(0.26, jettyF + 0.12), 0.30, TG_ROMAN_PALETTE.travertineWarm, TG_SURF.travertineAshlar, undefined, 0, true);
    }

    let roofBaseY = gfTopY + 0.08;
    if (upperFloors > 0) {
      const upperFh = fh * 0.94;
      const hasTopLoggia = upperFloors >= 2 && upperW >= 7.2 && upperD >= 6.4;
      const closedUpperFloors = hasTopLoggia ? upperFloors - 1 : upperFloors;
      const closedH = closedUpperFloors * upperFh;

      k.quoinedWallBox(upperU, upperV, roofBaseY, upperW, upperD, closedH, {
        wallColor: upperWallColor,
        quoinColor: TG_ROMAN_PALETTE.travertine,
        surf: makeFacadeSurf(floors >= 3 ? FACADE.insula : FACADE.domus, upperFh, roofBaseY, 2.85, false),
        floors: closedUpperFloors,
        quoins: true,
      });

      // Street-facing cantilevered oak maenianum balcony with flowerbox on 2nd storey
      const upperFrontV = upperV + fv * (upperD / 2);
      const balcD = Math.min(0.92, Math.max(0.50, halfW - Math.abs(upperFrontV) - 0.16));
      const balcW = Math.min(upperW * 0.62, 5.4);
      if (balcD >= 0.48 && balcW >= 2.2) {
        k.maenianum(upperU + cs * Math.min(0.42, upperW * 0.06), upperFrontV + fv * (balcD / 2 - 0.04), roofBaseY + 0.08, balcW, balcD, frontTurn);
      }

      // Terracotta herb window boxes on corner-side cenacula sills
      const sideFaceU = clamp(upperU + cs * (upperW / 2 + 0.12), -halfL + 0.20, halfL - 0.20);
      const nBoxes = Math.max(1, Math.min(3, Math.floor(upperD / 3.1)));
      for (let i = 0; i < nBoxes; i++) {
        const bv = nBoxes === 1 ? upperV : upperV - upperD * 0.28 + (upperD * 0.56 * i) / Math.max(1, nBoxes - 1);
        k.box(sideFaceU, bv, roofBaseY + 0.88, 0.24, 0.90, 0.22, TG_ROMAN_PALETTE.opusBrick, undefined, undefined, 0, true);
        k.box(sideFaceU, bv, roofBaseY + 1.08, 0.22, 0.82, 0.18, TG_ROMAN_PALETTE.mossVelvet, TG_SURF.shrubFoliage, undefined, 0, true);
      }

      roofBaseY += closedH;

      // Open rooftop Tuscan loggia with Pompeian-red column lower shafts on 3+ storey lots
      if (hasTopLoggia) {
        const logH = upperFh * 0.92;
        const recessD = Math.min(1.65, upperD * 0.24);
        k.quoinedWallBox(upperU, upperV - fv * (recessD / 2), roofBaseY, upperW, upperD - recessD, logH, {
          wallColor: shade(upperWallColor, 1.03),
          quoinColor: TG_ROMAN_PALETTE.travertine,
          surf: makeFacadeSurf(FACADE.domus, logH, roofBaseY, 2.9, false),
          floors: 1,
          quoins: true,
        });
        const colV = upperV + fv * (upperD / 2 - 0.28);
        k.box(upperU, colV, roofBaseY, upperW - 0.16, 0.26, 0.72, TG_ROMAN_PALETTE.limewashCream, TG_SURF.travertineAshlar, undefined, 0, true);
        const nLogCols = Math.max(3, Math.min(6, Math.round(upperW / 2.2)));
        k.colRow(upperU - upperW / 2 + 0.45, colV, upperU + upperW / 2 - 0.45, colV, nLogCols, roofBaseY + 0.72, Math.max(1.2, logH - 0.78), 0.16, "tuscan", TG_ROMAN_PALETTE.travertine, TG_ROMAN_PALETTE.pompeianRed);
        k.box(upperU, colV, roofBaseY + logH - 0.16, upperW, 0.34, 0.18, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0, true);
        roofBaseY += logH;
      }
    }

    // 7. Sagging 6-Swatch Kiln Terracotta Roof (bounded strictly within lot) + Brick Hearth Chimney
    const eaveOvh = Math.min(0.34, sidePad * 0.72, rearPad * 0.72);
    const maxRoofW = Math.max(2.4, 2 * (halfL - Math.abs(upperU) - 0.06));
    const maxRoofD = Math.max(2.4, 2 * (halfW - Math.abs(upperV) - 0.06));
    const roofW = Math.max(2.0, Math.min(upperW, maxRoofW - eaveOvh * 2 - 0.14));
    const roofD = Math.max(2.0, Math.min(upperD, maxRoofD - eaveOvh * 2 - 0.14));
    const ridgeAlongU = roofW >= roofD;
    const roofH = Math.max(1.35, Math.min(2.85, Math.min(roofW, roofD) * 0.26 + 0.38));

    k.saggingGableRoof(upperU, upperV, roofBaseY, ridgeAlongU ? roofW : roofD, ridgeAlongU ? roofD : roofW, roofH, {
      roofColor,
      gableWallColor: upperWallColor,
      turn: ridgeAlongU ? 0 : Math.PI / 2,
      sagAmount: Math.min(0.24, roofH * 0.095),
      eaveOverhang: eaveOvh,
      segments: Math.max(roofW, roofD) > 9.5 ? 3 : 2,
      antefixes: true,
    });

    const chimU = clamp(hearthU - cs * 0.55, -halfL + 0.56, halfL - 0.56);
    const chimV = clamp(hearthV - fv * 0.45, -halfW + 0.56, halfW - 0.56);
    const chimH = roofH * 0.85 + 1.12;
    const chimTopY = roofBaseY + chimH;
    k.box(chimU, chimV, roofBaseY - 0.2, 0.74, 0.74, chimH + 0.2, TG_ROMAN_PALETTE.opusBrickDark, TG_SURF.opusTestaceum, undefined, 0, true);
    k.box(chimU, chimV, chimTopY - 0.14, 0.90, 0.90, 0.14, TG_ROMAN_PALETTE.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
    k.cyl(chimU - 0.16, chimV, chimTopY, 0.12, 0.36, TG_ROMAN_PALETTE.kilnTiles[2], 7, 0.095, undefined, undefined, true);
    k.cyl(chimU + 0.16, chimV, chimTopY, 0.11, 0.30, TG_ROMAN_PALETTE.kilnTiles[4], 7, 0.09, undefined, undefined, true);

    // 8. Climbing Hedera Ivy (on solid masonry clear of jetty & amphora rack) & Damp-Plinth Moss
    if (upperFloors > 0) {
      k.climbingIvy(
        clamp(upperU + cs * (upperW / 2), -halfL + 0.56, halfL - 0.56),
        clamp(sideSolidV, -halfW + 1.05, halfW - 1.05),
        gfTopY + 0.14,
        Math.max(1.6, roofBaseY - gfTopY - 0.55),
        cs > 0 ? 0 : Math.PI
      );
    }
    k.climbingIvy(
      clamp(partyWallU + cs * 0.45, -halfL + 0.65, halfL - 0.65),
      clamp(frontWallV, -halfW + 0.72, halfW - 0.72),
      floorY + 0.12,
      Math.max(1.5, gfH - 0.55),
      fv > 0 ? Math.PI / 2 : -Math.PI / 2
    );
    k.mossCushions(clamp(partyWallU + cs * 0.65, -halfL + 0.85, halfL - 0.85), clamp(frontWallV + fv * Math.min(0.42, apronD * 0.32), -halfW + 0.52, halfW - 0.52), floorY + 0.05, 0.9, 0.28, 3, 0.22);
    k.mossCushions(clamp(rackU, -halfL + 0.55, halfL - 0.55), clamp(sideSolidV, -halfW + 0.88, halfW - 0.88), floorY + 0.05, 0.34, 0.82, 3, 0.20);

    const [chimWorldX, chimWorldZ] = k.at(chimU, chimV);
    return {
      solids: k.out,
      chimneys: [[chimWorldX, chimTopY + 0.38, chimWorldZ]],
    };
  },
};

export const VERNACULAR_SHARD_V05: VernacularBlueprint[] = [
  ROMAN_THERMOPOLIUM_CAUPONA_BP,
];
