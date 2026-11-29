// Tiny Glade Roman Urban Vernacular Shard v06 — Fullonica & Tinctoria Cloth Workshop
// Open walled work-court with sunken stone fulling & dyeing vats (woad-blue, madder-red, saffron),
// Ostian/Pompeian treading stalls (saltus fullonici), brick dye-boiler furnace with bronze cauldron,
// timber cloth-drying frames draped with dyed wool, street-front taberna & arched ostium, and
// 2-3 storey artisan loft with cantilevered maenianum drying gallery under a sagging kiln-tile roof.

import {
  makeFacadeSurf,
  TG_ROMAN_PALETTE,
  TG_SURF,
  TgCityKit,
} from "@/art-db/kit/tgCityKit";
import type { VernacularBlueprint, VernacularBuildCtx } from "@/art-db/types";
import { FACADE, mix, shade, type Solid } from "@/worlds/cities/engine/solids";

const FULLONICA_TRADES = new Set([
  "fuller",
  "dyer",
  "weaver",
  "fullonica",
  "tinctoria",
  "lanarius",
]);

const DYE_PALETTE = {
  woadVat: "#325878",
  woadCloth: "#446a8c",
  madderVat: "#912f2a",
  madderCloth: "#ad4236",
  saffronVat: "#c88d2a",
  saffronCloth: "#d9a23f",
  orchilCloth: "#7b445b",
  bleachedCloth: "#f0e6d0",
  fullerLiquor: "#8b8977",
  opusSigninum: "#c5866e",
  hearthDark: "#2d2522",
  terracottaDolium: "#b66443",
  wickerCavea: "#b59668",
} as const;

interface VatSpec {
  u: number;
  v: number;
  w: number;
  d: number;
  baseY: number;
  rimH: number;
  liquidColor: string;
  foamColor: string;
  wallColor: string;
  stepSideU?: number;
}

/**
 * Sculpts a recessed stone dyeing or rinsing vat: travertine outer curb walls, waterproof
 * pinkish *opus signinum* inner liners, and dye bath recessed 0.19m below the coping rim.
 */
function addRecessedVat(k: TgCityKit, spec: VatSpec): void {
  const { u, v, w, d, baseY, rimH, liquidColor, foamColor, wallColor } = spec;
  const curbTh = Math.max(0.12, Math.min(0.24, Math.min(w, d) * 0.16));
  const innerW = Math.max(0.28, w - curbTh * 2);
  const innerD = Math.max(0.28, d - curbTh * 2);
  const liquidH = Math.max(0.22, rimH - 0.19);
  const halfU = w / 2 - curbTh / 2;
  const halfV = d / 2 - curbTh / 2;

  k.box(u, v, baseY, w + 0.08, d + 0.08, 0.12, shade(wallColor, 0.92), TG_SURF.travertineAshlar, undefined, 0, true);
  k.box(u, v - halfV, baseY, w, curbTh, rimH, wallColor, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  k.box(u, v + halfV, baseY, w, curbTh, rimH, wallColor, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  k.box(u - halfU, v, baseY, curbTh, innerD, rimH, wallColor, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  k.box(u + halfU, v, baseY, curbTh, innerD, rimH, wallColor, TG_SURF.travertineAshlar, TG_SURF.marblePaving);

  // Waterproof crushed-terracotta opus signinum inner chamfer collar
  const linerTh = Math.min(0.06, curbTh * 0.42);
  k.box(u, v - innerD / 2 + linerTh / 2, baseY + 0.06, innerW, linerTh, rimH - 0.1, DYE_PALETTE.opusSigninum, undefined, undefined, 0, true);
  k.box(u, v + innerD / 2 - linerTh / 2, baseY + 0.06, innerW, linerTh, rimH - 0.1, DYE_PALETTE.opusSigninum, undefined, undefined, 0, true);

  // Recessed liquid dye bath + floating cloth-corner dipping highlight
  k.box(u, v, baseY + 0.04, innerW, innerD, liquidH, liquidColor);
  k.box(
    u - innerW * 0.16,
    v + innerD * 0.14,
    baseY + 0.04 + liquidH,
    innerW * 0.34,
    innerD * 0.22,
    0.03,
    foamColor,
    TG_SURF.linenCloth,
    undefined,
    0.15,
    true
  );

  if (spec.stepSideU !== undefined) {
    k.box(
      u + spec.stepSideU * (w / 2 + 0.2),
      v,
      baseY,
      0.3,
      Math.min(0.7, d * 0.52),
      0.22,
      TG_ROMAN_PALETTE.travertineWarm,
      TG_SURF.travertineAshlar,
      undefined,
      0,
      true
    );
  }
}

/**
 * Sculpts Ostian/Pompeian fulling treading stalls (*saltus fullonici*): hydraulic *opus signinum*
 * apron with recessed terracotta *dolia* tubs divided by travertine elbow-rest dwarf walls,
 * plus a slatted wicker sulfur-bleaching *cavea* dome draped in white wool (Pliny NH 35.198).
 */
function addFullingStalls(
  k: TgCityKit,
  wallInnerU: number,
  vStart: number,
  vEnd: number,
  baseY: number,
  stallDepth: number,
  fv: number
): void {
  const totalV = Math.abs(vEnd - vStart);
  if (totalV < 1.3 || stallDepth < 0.6) return;
  const hasCavea = totalV >= 2.6;
  const benchLen = hasCavea ? totalV - 0.78 : totalV;
  const vBenchStart = vStart;
  const vBenchEnd = vStart + fv * benchLen;
  const vMin = Math.min(vBenchStart, vBenchEnd);
  const vMid = (vBenchStart + vBenchEnd) / 2;
  const count = Math.max(2, Math.min(4, Math.floor(benchLen / 1.05)));
  const cellLen = benchLen / Math.max(1, count);
  const tubU = wallInnerU + stallDepth * 0.5;
  const tubR = Math.max(0.22, Math.min(0.35, Math.min(stallDepth * 0.38, cellLen * 0.34)));

  k.box(tubU, vMid, baseY, stallDepth, benchLen, 0.16, DYE_PALETTE.opusSigninum, TG_SURF.travertineAshlar, undefined, 0, true);

  for (let i = 0; i < count; i++) {
    const cv = vMin + (i + 0.5) * cellLen;
    k.ring(tubU, cv, baseY + 0.14, tubR, tubR, 0.08, 0.52, DYE_PALETTE.terracottaDolium, {
      seg: 14,
      surf: TG_SURF.opusTestaceum,
      detail: true,
    });
    k.cyl(tubU, cv, baseY + 0.14, Math.max(0.12, tubR - 0.07), 0.36, DYE_PALETTE.fullerLiquor, 12, undefined, undefined, undefined, true);
    k.box(tubU, vMin + i * cellLen, baseY + 0.14, stallDepth * 0.9, 0.15, 0.9, TG_ROMAN_PALETTE.travertineWarm, TG_SURF.travertineAshlar, undefined, 0, true);
  }
  k.box(tubU, vMin + benchLen, baseY + 0.14, stallDepth * 0.9, 0.15, 0.9, TG_ROMAN_PALETTE.travertineWarm, TG_SURF.travertineAshlar, undefined, 0, true);

  if (hasCavea) {
    const caveaV = vBenchEnd + fv * 0.42;
    k.cyl(tubU, caveaV, baseY, 0.27, 0.42, DYE_PALETTE.wickerCavea, 10, 0.23, TG_SURF.timberGrain, undefined, true);
    k.dome(tubU, caveaV, baseY + 0.36, 0.28, 0.26, DYE_PALETTE.bleachedCloth, 10, TG_SURF.linenCloth, true);
  }
}

/**
 * Sculpts a mortised aged-oak Roman cloth-drying frame (*pertica / craticula*) with stone post
 * shoes, double rails, and staggered dyed textile bolts draped over both faces of the top beam.
 */
function addDryingRack(
  k: TgCityKit,
  u: number,
  v: number,
  baseY: number,
  length: number,
  height: number,
  turn: number,
  swatches: readonly string[]
): void {
  const ct = Math.cos(turn);
  const st = Math.sin(turn);
  const place = (lu: number, lv: number): [number, number] => [u + lu * ct - lv * st, v + lu * st + lv * ct];
  const halfL = Math.max(0.55, length / 2);

  for (const side of [-1, 1]) {
    const [px, pz] = place(side * (halfL - 0.1), 0);
    k.box(px, pz, baseY, 0.2, 0.52, 0.12, TG_ROMAN_PALETTE.travertine, TG_SURF.travertineAshlar, undefined, turn, true);
    k.box(px, pz, baseY + 0.1, 0.11, 0.11, height, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, turn, true);
  }

  k.box(u, v, baseY + height - 0.08, length + 0.2, 0.1, 0.1, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, turn, true);
  k.box(u, v, baseY + height * 0.54, length - 0.12, 0.08, 0.08, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, turn, true);

  const boltCount = Math.max(2, Math.min(5, Math.floor((length - 0.3) / 0.58)));
  const usable = Math.max(0.45, length - 0.36);
  const slotW = usable / Math.max(1, boltCount);
  const clothW = Math.max(0.28, slotW * 0.8);
  const topBarY = baseY + height + 0.01;

  for (let i = 0; i < boltCount; i++) {
    const lu = -usable / 2 + (i + 0.5) * slotW;
    const swatch = swatches[i % Math.max(1, swatches.length)];
    const dropA = Math.max(0.55, Math.min(height - 0.52, 1.02 + ((i * 37) % 5) * 0.11));
    const dropB = Math.max(0.5, dropA - 0.16 + (i % 2) * 0.22);

    const [cx, cz] = place(lu, 0);
    k.box(cx, cz, topBarY - 0.05, clothW, 0.22, 0.09, shade(swatch, 1.05), TG_SURF.linenCloth, undefined, turn, true);
    const [fx, fz] = place(lu, 0.095);
    k.box(fx, fz, topBarY - dropA, clothW, 0.055, dropA, swatch, TG_SURF.linenCloth, undefined, turn, true);
    const [bx, bz] = place(lu, -0.095);
    k.box(bx, bz, topBarY - dropB, clothW, 0.055, dropB, shade(swatch, 0.92), TG_SURF.linenCloth, undefined, turn, true);
  }
}

/**
 * Sculpts the brick dye-boiler furnace (*fornax tinctoria*), verdigris-rimmed bronze dye cauldron,
 * firewood billets, and tapered brick chimney flue. Returns world `[wx, wy, wz]` chimney crown.
 */
function addDyeBoilerFurnace(
  k: TgCityKit,
  u: number,
  v: number,
  furnaceW: number,
  furnaceD: number,
  baseY: number,
  stackTopY: number,
  fv: number,
  dyeHex: string
): [number, number, number] {
  const fireboxH = 1.14;
  k.box(u, v, baseY, furnaceW + 0.12, furnaceD + 0.12, 0.16, TG_ROMAN_PALETTE.peperino, TG_SURF.travertineAshlar, undefined, 0, true);
  k.box(u, v, baseY + 0.14, furnaceW, furnaceD, fireboxH, TG_ROMAN_PALETTE.opusBrick, TG_SURF.opusTestaceum, TG_SURF.travertineAshlar);

  // Dark firebox stoke-hole & travertine lintel facing into the work-court
  const stokeU = u - furnaceW * 0.12;
  k.box(stokeU, v + fv * (furnaceD / 2 + 0.02), baseY + 0.14, furnaceW * 0.34, 0.09, 0.64, DYE_PALETTE.hearthDark, undefined, undefined, 0, true);
  k.box(stokeU, v + fv * (furnaceD / 2 + 0.04), baseY + 0.78, furnaceW * 0.44, 0.14, 0.13, TG_ROMAN_PALETTE.travertine, TG_SURF.travertineAshlar, undefined, 0, true);

  // Bronze dye-boiling cauldron (*cortina / ahenum*) + verdigris lip + steaming dye bath
  const potR = Math.min(0.48, Math.min(furnaceW, furnaceD) * 0.33);
  const potU = u - furnaceW * 0.14;
  const potV = v + fv * (furnaceD * 0.05);
  const potY = baseY + 0.14 + fireboxH;
  k.cyl(potU, potV, potY - 0.04, potR, 0.34, TG_ROMAN_PALETTE.agedBronze, 14, potR * 1.08, undefined, undefined, true);
  k.ring(potU, potV, potY + 0.26, potR * 1.1, potR * 1.1, 0.07, 0.08, TG_ROMAN_PALETTE.verdigris, { seg: 14, detail: true });
  k.cyl(potU, potV, potY + 0.06, Math.max(0.18, potR - 0.05), 0.23, dyeHex, 12, undefined, undefined, undefined, true);

  // Tapered brick chimney flue rising past loft eaves with travertine collar & terracotta pot
  const flueU = u + furnaceW * 0.26;
  const flueV = v - fv * (furnaceD * 0.2);
  const flueBaseY = potY - 0.08;
  const flueH = Math.max(2.6, stackTopY - flueBaseY);
  const flueBaseW = Math.min(0.74, furnaceW * 0.45);
  k.frustum(flueU, flueV, flueBaseY, flueBaseW, flueBaseW, flueH, flueBaseW * 0.7, flueBaseW * 0.7, TG_ROMAN_PALETTE.opusBrickDark, TG_SURF.opusTestaceum);
  k.box(flueU, flueV, flueBaseY + flueH - 0.05, flueBaseW * 0.92, flueBaseW * 0.92, 0.15, TG_ROMAN_PALETTE.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
  k.cyl(flueU, flueV, flueBaseY + flueH + 0.08, 0.2, 0.3, TG_ROMAN_PALETTE.kilnTiles[2], 8, 0.16, TG_SURF.terracottaRoof, undefined, true);

  // Split firewood stack beside hearth
  k.box(stokeU, v + fv * (furnaceD / 2 + 0.26), baseY, Math.min(0.72, furnaceW * 0.45), 0.3, 0.38, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0, true);

  const [wx, wz] = k.at(flueU, flueV);
  return [wx, flueBaseY + flueH + 0.42, wz];
}

function buildFullonicaDyeworks(ctx: VernacularBuildCtx): {
  solids: Solid[];
  chimneys: [number, number, number][];
} {
  const w = ctx.w > 0 ? ctx.w : 15;
  const d = ctx.d > 0 ? ctx.d : 16;
  const floorH = Math.max(2.7, Math.min(3.8, ctx.floorH || 3.4));
  const y = ctx.y;
  const k = new TgCityKit(
    { c: ctx.c, L: w, W: d, H: ctx.floors * floorH, rot: ctx.rot, y },
    ctx.rng
  );
  const fv = -Math.sin(ctx.rot) * ctx.front[0] + Math.cos(ctx.rot) * ctx.front[1] >= 0 ? 1 : -1;

  // Keep every wall, quoin, roof eave, and ornament strictly bounded inside [-w/2, +w/2] × [-d/2, +d/2]
  const margin = Math.min(0.44, Math.min(w, d) * 0.068);
  const innerW = Math.max(3.6, w - margin * 2);
  const innerD = Math.max(4.0, d - margin * 2);
  const hw = innerW / 2;
  const hd = innerD / 2;
  const overhang = Math.min(0.26, margin * 0.58);

  // Depth partition: Rear Artisan Loft -> Central Open Work-Court -> Street Taberna & Arched Ostium
  const frontD = Math.min(3.1, innerD * 0.21);
  const loftD = Math.min(5.45, innerD * 0.35);
  const courtD = Math.max(1.8, innerD - loftD - frontD);

  const vRear = -fv * hd;
  const vLoftEdge = vRear + fv * loftD;
  const vLoft = vRear + fv * (loftD / 2);
  const vStreet = fv * hd;
  const vFrontEdge = vStreet - fv * frontD;
  const vFront = vStreet - fv * (frontD / 2);
  const vCourt = vLoftEdge + fv * (courtD / 2);

  const wallBase = mix(ctx.wallColor || TG_ROMAN_PALETTE.limewashCream, TG_ROMAN_PALETTE.limewashOchre, 0.38);
  const dadoColor = ctx.rng.chance(0.55) ? TG_ROMAN_PALETTE.pompeianOchre : TG_ROMAN_PALETTE.pompeianRed;
  const roofColor = mix(ctx.roofColor || TG_ROMAN_PALETTE.kilnTiles[2], k.pickKilnTile(), 0.55);
  const stoneColor = TG_ROMAN_PALETTE.travertine;
  const brickColor = TG_ROMAN_PALETTE.opusBrick;

  const courtH = 0.24;
  const courtY = y + courtH;
  const wallTh = Math.min(0.4, innerW * 0.06);
  const clearW = Math.max(2.6, innerW - wallTh * 2);
  const leftInnerU = -hw + wallTh;
  const rightInnerU = hw - wallTh;

  // --- 1. Whole-Lot Plinth, Opus Spicatum Work-Court Paving & Drainage Runnel --------------------
  k.box(0, 0, y, innerW + 0.14, innerD + 0.14, courtH, TG_ROMAN_PALETTE.peperino, TG_SURF.travertineAshlar, TG_SURF.cobbleCourt);
  k.box(0, vCourt, y + 0.02, clearW + 0.12, courtD + 0.14, courtH, "#c59876", TG_SURF.travertineAshlar, TG_SURF.brickHerringbone);
  k.box(-clearW * 0.06, vCourt + fv * (courtD * 0.26), courtY, 0.32, courtD * 0.44, 0.04, TG_ROMAN_PALETTE.travertineWarm, undefined, TG_SURF.travertineAshlar, 0, true);

  // --- 2. Rear 2-3 Storey Quoined Artisan Loft, Brick Court Arcade & Drying Maenianum ------------
  const loftFloors = Math.max(2, Math.min(3, ctx.floors || 2));
  const loftH = Math.min(9.4, Math.max(5.8, loftFloors * floorH * 0.92));
  const loftW = innerW - 0.12;
  const loftBodyY = y + 0.32;
  const loftBodyH = loftH - 0.32;

  k.box(0, vLoft, y, loftW + 0.1, loftD + 0.1, 0.36, shade(stoneColor, 0.95), TG_SURF.travertineAshlar);
  k.quoinedWallBox(0, vLoft, loftBodyY, loftW, loftD, loftBodyH, {
    wallColor: wallBase,
    quoinColor: stoneColor,
    dadoColor,
    surf: makeFacadeSurf(FACADE.insula, loftBodyH / Math.max(1, loftFloors), loftBodyY, 2.9, true),
    floors: loftFloors,
    quoins: true,
  });

  // Ground-floor opus testaceum brick arcade opening the carding/pressing shed onto the work-court
  const furnaceW = Math.min(1.64, Math.max(1.05, clearW * 0.16));
  const furnaceD = Math.min(1.42, Math.max(0.95, courtD * 0.24));
  const arcadeW = Math.min(loftW * 0.66, Math.max(1.8, clearW - furnaceW - 0.95));
  const arcadeU = leftInnerU + arcadeW / 2 + 0.25;
  const arcadeH = Math.min(floorH * 0.95, loftBodyH * 0.48);
  const arcadeBays = arcadeW >= 6.4 ? 3 : arcadeW >= 3.2 ? 2 : 1;
  const bayW = arcadeW / Math.max(1, arcadeBays);
  const archW = Math.min(bayW * 0.72, Math.max(0.65, (arcadeH - 0.72) * 1.18));
  const archH = Math.max(0.5, Math.min(arcadeH * 0.48, arcadeH - archW / 2 - 0.42));
  const arcadeV = vLoftEdge + fv * 0.14;
  k.box(arcadeU, vLoftEdge + fv * 0.04, courtY, Math.max(0.6, arcadeW - 0.18), 0.14, arcadeH - 0.12, DYE_PALETTE.hearthDark, undefined, undefined, 0, true);
  k.arcade(arcadeU, arcadeV, courtY, arcadeW, 0.28, arcadeH, arcadeBays, archW, archH, brickColor, 0, TG_SURF.opusTestaceum, true);
  k.box(arcadeU, arcadeV + fv * 0.04, courtY + arcadeH, arcadeW + 0.18, 0.34, 0.15, stoneColor, TG_SURF.travertineAshlar, undefined, 0, true);

  // Cantilevered timber drying balcony (*maenianum*) facing into the sunlit court with hanging cloth
  const balconyW = Math.min(arcadeW * 0.92, loftW * 0.62);
  const balconyD = Math.min(1.02, courtD * 0.21);
  const balconyV = vLoftEdge + fv * (balconyD / 2 + 0.04);
  const balconyY = loftBodyY + loftBodyH / Math.max(1, loftFloors) + 0.04;
  if (balconyD >= 0.5 && balconyW >= 2.0) {
    k.maenianum(arcadeU, balconyV, balconyY, balconyW, balconyD, fv > 0 ? 0 : Math.PI);
    const railV = balconyV + fv * (balconyD / 2 - 0.02);
    const railSwatches = [DYE_PALETTE.woadCloth, DYE_PALETTE.bleachedCloth, DYE_PALETTE.madderCloth, DYE_PALETTE.saffronCloth];
    const flowerHalfW = balconyW >= 2.2 ? Math.min(1.6, balconyW * 0.45) * 0.5 + 0.32 : 0;
    const flankUs: number[] = [];
    if (balconyW >= 3.4) {
      const outerOff = balconyW * 0.4;
      const innerOff = Math.max(flowerHalfW, balconyW * 0.26);
      if (outerOff - innerOff >= 0.58) {
        flankUs.push(arcadeU - outerOff, arcadeU - innerOff, arcadeU + innerOff, arcadeU + outerOff);
      } else {
        flankUs.push(arcadeU - outerOff, arcadeU + outerOff);
      }
    } else {
      flankUs.push(arcadeU - balconyW * 0.34, arcadeU + balconyW * 0.34);
    }
    for (let i = 0; i < flankUs.length; i++) {
      const drop = 0.82 + (i % 2) * 0.24;
      k.box(flankUs[i], railV + fv * 0.07, balconyY + 1.05 - drop, 0.52, 0.06, drop, railSwatches[i % railSwatches.length], TG_SURF.linenCloth, undefined, 0, true);
    }
  }

  // Sagging 6-swatch kiln terracotta gable roof over the artisan loft
  const loftRoofH = Math.max(1.2, Math.min(2.35, loftD * 0.34));
  k.saggingGableRoof(0, vLoft, y + loftH, loftW, loftD, loftRoofH, {
    roofColor,
    gableWallColor: wallBase,
    eaveOverhang: overhang,
    sagAmount: Math.min(0.22, loftRoofH * 0.1),
    segments: loftW > 10 ? 3 : 2,
    antefixes: true,
  });

  // --- 3. Flanking Work-Court Enclosure Walls, Terracotta Coping, Climbing Ivy & Fulling Portico --
  const courtWallH = Math.min(2.85, floorH * 0.82);
  for (const side of [-1, 1]) {
    const wu = side * (hw - wallTh / 2);
    k.box(wu, vCourt, courtY, wallTh, courtD + 0.08, courtWallH * 0.45, brickColor, TG_SURF.opusTestaceum);
    k.box(wu, vCourt, courtY + courtWallH * 0.45, wallTh, courtD + 0.08, courtWallH * 0.55, wallBase, TG_SURF.travertineAshlar);
    k.gable(wu, vCourt, courtY + courtWallH, courtD + 0.12, wallTh + 0.16, 0.25, k.pickKilnTile(), TG_SURF.terracottaRoof, stoneColor, Math.PI / 2, true);

    const pilN = Math.max(2, Math.min(4, Math.round(courtD / 2.6)));
    for (let p = 0; p < pilN; p++) {
      const pv = vLoftEdge + fv * (0.5 + ((courtD - 1.0) * p) / Math.max(1, pilN - 1));
      k.box(wu - side * (wallTh / 2 + 0.07), pv, courtY, 0.16, 0.26, courtWallH - 0.12, stoneColor, TG_SURF.travertineAshlar, undefined, 0, true);
    }
    // 3D Hedera ivy on inner courtyard masonry face (strictly inside lot boundary)
    k.climbingIvy(wu - side * (wallTh / 2 + 0.04), vCourt - fv * (courtD * 0.12 * side), courtY + 0.1, courtWallH * 0.85, side < 0 ? 0 : Math.PI);
  }

  // Left-side shaded fulling portico & Ostian treading stalls (*saltus fullonici*)
  const hasPortico = clearW >= 8.2 && courtD >= 3.2;
  const stallDepth = hasPortico ? Math.min(1.28, clearW * 0.115) : Math.min(0.78, clearW * 0.16);
  const porticoW = hasPortico ? Math.min(2.05, clearW * 0.175) : 0;

  addFullingStalls(
    k,
    leftInnerU + 0.04,
    vLoftEdge + fv * Math.min(1.15, courtD * 0.2),
    vFrontEdge - fv * Math.min(0.55, courtD * 0.12),
    courtY,
    stallDepth,
    fv
  );

  if (hasPortico) {
    const portU = leftInnerU + porticoW / 2;
    const portLen = Math.max(2.2, courtD - 0.6);
    const portH = Math.min(courtWallH + 0.34, floorH * 0.92);
    const colU = leftInnerU + porticoW - 0.18;
    const nCols = Math.max(2, Math.min(4, Math.round(portLen / 2.2)));
    k.colRow(colU, vCourt - fv * (portLen / 2 - 0.35), colU, vCourt + fv * (portLen / 2 - 0.35), nCols, courtY, portH - 0.22, 0.15, "tuscan", stoneColor, TG_ROMAN_PALETTE.pompeianRed);
    k.box(colU, vCourt, courtY + portH - 0.22, 0.2, portLen, 0.18, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0, true);
    k.gable(portU, vCourt, courtY + portH - 0.05, portLen + 0.2, porticoW + 0.2, 0.65, k.pickKilnTile(), TG_SURF.terracottaRoof, wallBase, Math.PI / 2);
  }

  // --- 4. Hero Sunken Stone Dyeing & Rinsing Vats (Woad-Blue, Madder-Red, Saffron-Gold) -----------
  const vatZoneLeft = leftInnerU + (hasPortico ? porticoW + 0.48 : stallDepth + 0.34);
  const dryingZoneW = Math.min(3.45, Math.max(0.95, clearW * 0.29));
  const vatZoneRight = rightInnerU - dryingZoneW - 0.28;
  const availVatW = Math.max(1.2, vatZoneRight - vatZoneLeft);
  const vatBankCenterU = (vatZoneLeft + vatZoneRight) / 2;
  const vatBankV = vCourt + fv * Math.min(0.4, courtD * 0.06);
  const vatD = Math.max(0.95, Math.min(2.0, courtD * 0.33));
  const vatGap = Math.min(0.14, availVatW * 0.035);
  const singleVatW = Math.max(0.36, (availVatW - vatGap * 2) / 3);
  const vatRimH = 0.84;

  const dyeVats: readonly { liquid: string; foam: string }[] = [
    { liquid: DYE_PALETTE.woadVat, foam: DYE_PALETTE.woadCloth },
    { liquid: DYE_PALETTE.madderVat, foam: DYE_PALETTE.madderCloth },
    { liquid: DYE_PALETTE.saffronVat, foam: DYE_PALETTE.saffronCloth },
  ];

  for (let i = 0; i < 3; i++) {
    const vu = vatBankCenterU + (i - 1) * (singleVatW + vatGap);
    addRecessedVat(k, {
      u: vu,
      v: vatBankV,
      w: singleVatW,
      d: vatD,
      baseY: courtY,
      rimH: vatRimH,
      liquidColor: dyeVats[i].liquid,
      foamColor: dyeVats[i].foam,
      wallColor: i % 2 === 0 ? stoneColor : TG_ROMAN_PALETTE.travertineWarm,
      stepSideU: availVatW >= 3.2 && i !== 1 ? (i === 0 ? -1 : 1) : undefined,
    });
  }

  // Elevated aqueduct clear-water rinse tank (*lacus aqueus*) feeding the dye vats on spacious courts
  if (courtD >= 4.4 && availVatW >= 3.0) {
    const rinseW = Math.min(2.15, availVatW * 0.56);
    const rinseD = Math.min(1.14, courtD * 0.19);
    const rinseV = vatBankV - fv * (vatD / 2 + rinseD / 2 + 0.12);
    addRecessedVat(k, {
      u: vatBankCenterU,
      v: rinseV,
      w: rinseW,
      d: rinseD,
      baseY: courtY,
      rimH: vatRimH + 0.22,
      liquidColor: TG_ROMAN_PALETTE.ceruleanWater,
      foamColor: "#78bcc4",
      wallColor: TG_ROMAN_PALETTE.carraraMarble,
    });
    k.box(vatBankCenterU, rinseV + fv * (rinseD / 2 + 0.07), courtY + vatRimH + 0.06, 0.22, 0.26, 0.15, stoneColor, TG_SURF.travertineAshlar, undefined, 0, true);
  }

  // Damp 3D bryophyte moss cushions nestled along the wet stone vat plinths (strictly >= courtY > y)
  k.mossCushions(vatBankCenterU, vatBankV + fv * (vatD / 2 + 0.2), courtY + 0.06, availVatW * 0.72, 0.24, 4, 0.26);
  k.mossCushions(vatBankCenterU - singleVatW, vatBankV, courtY + vatRimH + 0.02, singleVatW * 0.35, vatD * 0.45, 2, 0.15);

  // --- 5. Brick Dye-Boiler Furnace (*Fornax Tinctoria*) & Smoking Chimney Flue --------------------
  const furnaceU = rightInnerU - furnaceW / 2 - 0.14;
  const furnaceV = vLoftEdge + fv * (furnaceD / 2 + 0.24);
  const cauldronDye = ctx.trade === "dyer" || ctx.trade === "tinctoria" ? DYE_PALETTE.madderVat : DYE_PALETTE.woadVat;
  const chimneyTop = addDyeBoilerFurnace(k, furnaceU, furnaceV, furnaceW, furnaceD, courtY, y + loftH + loftRoofH * 0.72, fv, cauldronDye);

  // --- 6. Sunlit Timber Cloth-Drying Frames (*Perticae*) with Vivid Dyed Textiles -----------------
  const furnaceClearLen = furnaceD + 0.66;
  const availRackV = courtD - furnaceClearLen - 0.34;
  const rackH = Math.min(2.6, courtWallH * 0.9);
  const rackPrimaryU = rightInnerU - Math.min(1.02, dryingZoneW * 0.38);

  if (availRackV >= 1.35) {
    const rackSpanV = Math.min(3.35, availRackV);
    const rackCenterV = vFrontEdge - fv * (rackSpanV / 2 + 0.34);
    addDryingRack(k, rackPrimaryU, rackCenterV, courtY, rackSpanV, rackH, Math.PI / 2, [
      DYE_PALETTE.madderCloth,
      DYE_PALETTE.saffronCloth,
      DYE_PALETTE.woadCloth,
      DYE_PALETTE.bleachedCloth,
    ]);
    if (dryingZoneW >= 2.65) {
      addDryingRack(k, rackPrimaryU - 1.24, rackCenterV, courtY, Math.max(1.3, rackSpanV * 0.88), rackH - 0.18, Math.PI / 2, [
        DYE_PALETTE.woadCloth,
        DYE_PALETTE.bleachedCloth,
        DYE_PALETTE.orchilCloth,
        DYE_PALETTE.saffronCloth,
      ]);
    }
  } else {
    // Compact transverse drying frame on shallow lots
    const compactLen = Math.max(1.2, Math.min(2.2, dryingZoneW * 0.9));
    addDryingRack(k, rightInnerU - compactLen / 2 - 0.25, vFrontEdge - fv * 0.42, courtY, compactLen, rackH * 0.86, 0, [
      DYE_PALETTE.madderCloth,
      DYE_PALETTE.woadCloth,
      DYE_PALETTE.saffronCloth,
    ]);
  }

  // Weaver trade accent: stacked dyed wool bales beside the rear carding arcade
  if (ctx.trade === "weaver" || ctx.trade === "lanarius") {
    const baleU = arcadeU - arcadeW * 0.25;
    const baleV = vLoftEdge + fv * 0.58;
    const baleColors = [DYE_PALETTE.bleachedCloth, DYE_PALETTE.madderCloth, DYE_PALETTE.woadCloth];
    for (let b = 0; b < 3; b++) {
      k.cyl(baleU + b * 0.42, baleV, courtY, 0.19, 0.5 + (b % 2) * 0.14, baleColors[b], 10, 0.18, TG_SURF.linenCloth, undefined, true);
    }
  }

  // Cozy courtyard cypress in a carved travertine planter on spacious lots
  if (clearW >= 10.5 && courtD >= 5.0) {
    const treeU = leftInnerU + porticoW + 0.5;
    const treeV = vFrontEdge - fv * 0.65;
    k.box(treeU, treeV, courtY, 0.84, 0.84, 0.54, stoneColor, TG_SURF.travertineAshlar, undefined, 0, true);
    k.cypress(treeU, treeV, courtY + 0.5, Math.min(5.6, loftH * 0.7));
  }

  // --- 7. Street-Front Receiving Taberna, Arched Courtyard Ostium & Guild Details -----------------
  const frontSpanW = innerW - 0.12;
  const shopW = frontSpanW * 0.58;
  const gateW = frontSpanW - shopW;
  const shopU = -hw + 0.06 + shopW / 2;
  const gateU = hw - 0.06 - gateW / 2;
  const frontShopD = Math.max(1.15, frontD - 0.24);
  const shopBodyV = vFront - fv * 0.12;
  const shopH = Math.min(3.7, floorH * 1.03);

  k.quoinedWallBox(shopU, shopBodyV, courtY, shopW, frontShopD, shopH - courtH, {
    wallColor: wallBase,
    quoinColor: stoneColor,
    dadoColor,
    surf: makeFacadeSurf(FACADE.domus, shopH, courtY, 2.8, true),
    floors: 1,
    quoins: true,
  });

  // Street-facing taberna receiving counter with travertine jambs & stacked folded togas
  const streetFaceV = shopBodyV + fv * (frontShopD / 2 + 0.04);
  k.box(shopU, streetFaceV, courtY, shopW * 0.72, 0.14, shopH * 0.72, DYE_PALETTE.hearthDark, undefined, undefined, 0, true);
  for (const sPier of [-1, 1]) {
    k.box(shopU + sPier * (shopW * 0.38), streetFaceV + fv * 0.04, courtY, 0.32, 0.32, shopH * 0.78, stoneColor, TG_SURF.travertineAshlar, undefined, 0, true);
  }
  k.box(shopU, streetFaceV + fv * 0.06, courtY, shopW * 0.66, 0.38, 0.92, stoneColor, TG_SURF.travertineAshlar, TG_SURF.marblePaving, 0, true);
  k.box(shopU - shopW * 0.15, streetFaceV + fv * 0.06, courtY + 0.92, 0.52, 0.3, 0.19, DYE_PALETTE.bleachedCloth, TG_SURF.linenCloth, undefined, 0, true);
  k.box(shopU + shopW * 0.12, streetFaceV + fv * 0.06, courtY + 0.92, 0.44, 0.28, 0.17, DYE_PALETTE.madderCloth, TG_SURF.linenCloth, undefined, 0.08, true);

  // Striped plant-dyed linen awning inset safely inside lot envelope
  const awningColor = ctx.rng.pick([TG_ROMAN_PALETTE.awningMadder, TG_ROMAN_PALETTE.awningSaffron, TG_ROMAN_PALETTE.awningWoad]);
  const awningD = Math.min(0.54, margin * 1.1);
  k.box(shopU, streetFaceV + fv * (awningD * 0.36), y + shopH * 0.86, shopW * 0.86, awningD, 0.1, awningColor, TG_SURF.linenCloth, TG_SURF.linenCloth, 0, true);

  const shopRoofH = Math.max(0.68, Math.min(1.22, frontShopD * 0.38));
  k.saggingGableRoof(shopU, shopBodyV, y + shopH, shopW, frontShopD, shopRoofH, {
    roofColor: k.pickKilnTile(),
    gableWallColor: wallBase,
    eaveOverhang: Math.min(0.22, overhang),
    sagAmount: 0.1,
    segments: 2,
    antefixes: false,
  });

  // Arched brick-and-travertine courtyard entryway (*ostium*) framing sightline to dye vats
  const gateH = Math.min(shopH * 0.95, 3.5);
  const gateBodyH = Math.max(1.85, gateH - courtH);
  const gateArchW = Math.min(gateW * 0.68, Math.max(0.85, (gateBodyH - 0.75) * 1.1));
  const gateArchH = Math.max(0.55, Math.min(gateBodyH * 0.5, gateBodyH - gateArchW / 2 - 0.42));
  const gateV = vStreet - fv * 0.48;
  k.arcade(gateU, gateV, courtY, gateW, 0.44, gateBodyH, 1, gateArchW, gateArchH, brickColor, 0, TG_SURF.opusTestaceum);
  k.box(gateU, gateV, courtY + gateBodyH, gateW + 0.14, 0.58, 0.17, stoneColor, TG_SURF.travertineAshlar, undefined, 0, true);
  k.gable(gateU, gateV, courtY + gateBodyH + 0.17, gateW + 0.2, 0.68, 0.34, roofColor, TG_SURF.terracottaRoof, stoneColor, 0, true);

  // Hanging dyed-cloth guild sign & fuller's terracotta collection *dolia* beside gate jambs
  const jambU = gateU - gateW / 2 + 0.24;
  k.box(jambU, gateV + fv * 0.24, y + gateH * 0.76, 0.1, 0.36, 0.08, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
  k.box(jambU, gateV + fv * 0.34, y + gateH * 0.56, 0.07, 0.34, 0.36, DYE_PALETTE.woadCloth, TG_SURF.linenCloth, undefined, 0, true);
  k.cyl(jambU + 0.16, gateV + fv * 0.3, courtY, 0.2, 0.54, DYE_PALETTE.terracottaDolium, 10, 0.15, TG_SURF.opusTestaceum, undefined, true);
  k.cyl(gateU + gateW / 2 - 0.3, gateV + fv * 0.3, courtY, 0.19, 0.48, shade(DYE_PALETTE.terracottaDolium, 0.92), 10, 0.14, TG_SURF.opusTestaceum, undefined, true);

  return { solids: k.out, chimneys: [chimneyTop] };
}

export const VERNACULAR_SHARD_V06: VernacularBlueprint[] = [
  {
    meta: {
      id: "vernacular:rome:v06-fullonica-dyeworks",
      title: "Roman Fullonica & Tinctoria Cloth Workshop",
      latinName: "Fullonica et Officina Tinctoria",
      category: "vernacular",
      culture: "roman",
      eraSpan: [-150, 476],
      dimensionsM: [15, 16, 10.5],
      materials: [
        "Opus testaceum brick",
        "Tivoli travertine ashlar",
        "Limewash intonaco over Pompeian ochre/red dado",
        "Waterproof opus signinum hydraulic mortar",
        "6-swatch Campanian kiln terracotta tiles",
        "Aged oak timber & plant-dyed wool/linen (woad, madder, saffron)",
      ],
      tinyGladeDetails: [
        "Triple sunken stone dyeing vats (woad-blue, madder-red, saffron-gold) with recessed liquid depth & opus signinum liners",
        "Elevated aqueduct clear-water rinse tank with carved stone spout & 3D bryophyte moss cushions",
        "Ostian/Pompeian fulling treading stalls (saltus fullonici) with terracotta dolia tubs, elbow-rest dwarf walls & sulfur-bleaching cavea",
        "Brick dye-boiler furnace (fornax tinctoria) with verdigris-rimmed bronze cauldron, firewood stack & smoking flue chimney",
        "Double-tier mortised oak cloth-drying frames (perticae) draped with staggered dyed wool & linen bolts",
        "Rear 2-3 storey quoined artisan loft with brick court arcade, cantilevered maenianum drying gallery & sagging kiln-tile gable roof",
        "Street-front receiving taberna counter with stacked togas, striped sun-awning, arched courtyard ostium & terracotta collection dolia",
      ],
      historicalSources: [
        "LTUR II (Fullonicae, Fontani, Locus Fontis) — collegium fullonum urban water installations",
        "CIL VI 266 (Lis Fullonum, 226-244 CE) — Roman fullers' guild aqueduct dispute on the Esquiline",
        "Platner-Ashby (1929) — Transtiberim, Subura & Circus Flaminius craft quarters",
        "Lanciani FUR (1893-1901) — courtyard tabernae and industrial workshops in Regiones IV & XIV",
        "Claridge Rome (2010) — imperial opus testaceum brickwork & opus spicatum industrial pavements",
        "Vitruvius, De Architectura VII.14 (woad, madder, yellow ochre & purple dyes) and VIII.6 (hydraulic conduits)",
        "Pliny the Elder, Naturalis Historia XXXV.196-198 (creta fullonia fuller's earth & sulfur bleaching cavea)",
        "M. Flohr, The World of the Fullo (Oxford, 2013) — Pompeii I.6.7 (Stephanus), Ostia II.XI.1 & Rome Casal Bertone",
      ],
      districtTag: "Transtiberim / Subura / Esquiliae",
      audit: {
        passed: true,
        auditedBy: "critic-c12",
        vertexCount: 9504,
        triangleCount: 4574,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Spaced drying-balcony dyed wool drapes to flank the central maenianum flowerbox without clipping; shifted brick dye-boiler furnace 0.10m forward so its tapered chimney flue clears the rear loft roof eaves cleanly; verified all 11-arg cyl signatures, recessed opus signinum vats, and lot bounds.",
      },
    },
    cultures: ["roman", "byzantine"],
    matches: (ctx) => ctx.trade !== undefined && FULLONICA_TRADES.has(ctx.trade),
    weight: 4.5,
    build: buildFullonicaDyeworks,
  },
];
