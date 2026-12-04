// Tiny Glade Roman Urban Vernacular Shard `v09`: Argiletum & Via Sacra Arcade Taberna Row
// Post-AD 64 Neronian & High Imperial commercial street row (*porticus cum tabernis et pergulis*):
// rhythmic Tivoli travertine Tuscan pier arcade shading recessed opus testaceum shop chambers,
// oak-linteled doorways with square mezzanine *pergula* windows, trade-specific displays & linen
// awnings, ochre/apricot limewash upper storeys with travertine quoins, cantilevered timber
// *maeniana* balconies, optional open 4th-storey loggia, sagging 6-swatch kiln roof & botanicals.

import {
  makeFacadeSurf,
  TG_ROMAN_PALETTE,
  TG_SURF,
  TgCityKit,
} from "@/art-db/kit/tgCityKit";
import type { VernacularBlueprint, VernacularBuildCtx } from "@/art-db/types";
import { FACADE, mix, shade, type Solid } from "@/worlds/cities/engine/solids";

const UPPER_LIMEWASH = [
  TG_ROMAN_PALETTE.limewashOchre,
  TG_ROMAN_PALETTE.limewashApricot,
  mix(TG_ROMAN_PALETTE.limewashOchre, TG_ROMAN_PALETTE.limewashCream, 0.42),
  mix(TG_ROMAN_PALETTE.limewashApricot, TG_ROMAN_PALETTE.limewashRose, 0.32),
] as const;

const AWNING_COLORS = [
  TG_ROMAN_PALETTE.awningMadder,
  TG_ROMAN_PALETTE.awningSaffron,
  TG_ROMAN_PALETTE.awningLinen,
  TG_ROMAN_PALETTE.awningWoad,
] as const;

const SHUTTER_COLORS = [
  "#5d6f55", // weathered sage green
  TG_ROMAN_PALETTE.agedOak,
  "#8b6844", // warm honey walnut
] as const;

const HEARTH_TRADES = new Set([
  "thermopolium",
  "caupona",
  "pistrinum",
  "faber",
  "figulus",
  "fullonica",
]);

function addTradeVignette(
  k: TgCityKit,
  trade: string | undefined,
  uBay: number,
  vCounter: number,
  yFloor: number,
  openW: number,
  fv: number,
  brickC: string,
  travertine: string
): void {
  const cw = Math.min(openW * 0.72, 1.85);
  if (cw < 0.7) return;

  if (trade === "thermopolium" || trade === "caupona" || trade === "vinarius") {
    // Masonry *mensa* counter with Pompeian-red plaster, marble slab, sunk *dolia* rims & wine amphora
    k.box(uBay - cw * 0.08, vCounter, yFloor, cw * 0.82, 0.52, 0.86, TG_ROMAN_PALETTE.pompeianRed, undefined, TG_SURF.marblePaving, 0, true);
    k.box(uBay - cw * 0.08, vCounter, yFloor + 0.86, cw * 0.86, 0.58, 0.09, TG_ROMAN_PALETTE.carraraMarble, undefined, TG_SURF.marblePaving, 0, true);
    const nDolia = cw >= 1.35 ? 2 : 1;
    for (let j = 0; j < nDolia; j++) {
      const du = nDolia === 1 ? -cw * 0.08 : -cw * 0.26 + j * cw * 0.36;
      k.cyl(uBay + du, vCounter, yFloor + 0.94, 0.15, 0.08, TG_ROMAN_PALETTE.opusBrickDark, 8, 0.13, undefined, undefined, true);
    }
    k.cyl(uBay + cw * 0.42, vCounter - fv * 0.04, yFloor, 0.14, 0.66, TG_ROMAN_PALETTE.kilnTiles[2], 7, 0.07, undefined, undefined, true);
    return;
  }

  if (trade === "librarius") {
    // Argiletum bookseller's cedar *armarium* counter with stacked papyrus scrolls (Martial 1.117)
    k.box(uBay, vCounter - fv * 0.06, yFloor, cw * 0.86, 0.42, 0.84, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0, true);
    k.box(uBay, vCounter - fv * 0.06, yFloor + 0.84, cw * 0.82, 0.34, 0.24, TG_ROMAN_PALETTE.limewashCream, undefined, undefined, 0, true);
    for (let s = -1; s <= 1; s++) {
      k.cyl(uBay + s * Math.min(0.28, cw * 0.22), vCounter - fv * 0.04, yFloor + 1.08, 0.065, 0.26, TG_ROMAN_PALETTE.gialloAntico, 6, 0.065, undefined, undefined, true);
    }
    return;
  }

  if (trade === "unguentarius" || trade === "argentarius") {
    // Via Sacra perfumer's or banker's marble-topped travertine *abacus* with alabaster unguent flasks
    k.box(uBay, vCounter, yFloor, cw * 0.78, 0.46, 0.82, travertine, TG_SURF.travertineAshlar, TG_SURF.marblePaving, 0, true);
    k.box(uBay, vCounter, yFloor + 0.82, cw * 0.84, 0.52, 0.08, TG_ROMAN_PALETTE.carraraMarble, undefined, undefined, 0, true);
    for (let j = -1; j <= 1; j++) {
      const flaskC = j === 0 ? TG_ROMAN_PALETTE.verdigris : TG_ROMAN_PALETTE.gialloAntico;
      k.cyl(uBay + j * Math.min(0.24, cw * 0.2), vCounter, yFloor + 0.9, 0.075, 0.28, flaskC, 7, 0.04, undefined, undefined, true);
    }
    return;
  }

  // General Roman *taberna* oak display trestle with plant-dyed cloth bolts & terracotta amphora
  k.box(uBay - cw * 0.06, vCounter, yFloor, cw * 0.76, 0.46, 0.78, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0, true);
  k.box(uBay - cw * 0.16, vCounter, yFloor + 0.78, cw * 0.34, 0.34, 0.22, TG_ROMAN_PALETTE.pompeianOchre, TG_SURF.linenCloth, undefined, 0, true);
  k.cyl(uBay + cw * 0.26, vCounter, yFloor + 0.78, 0.13, 0.34, brickC, 7, 0.09, undefined, undefined, true);
}

function buildArgiletumTabernaRow(ctx: VernacularBuildCtx): {
  solids: Solid[];
  chimneys?: [number, number, number][];
} {
  const floors = Math.max(2, Math.min(4, Math.round(ctx.floors || 2)));
  const fh = Math.max(2.8, ctx.floorH || 3.4);
  const k = new TgCityKit(
    { c: ctx.c, L: ctx.w, W: ctx.d, H: floors * fh, rot: ctx.rot, y: ctx.y },
    ctx.rng
  );
  const fv =
    -Math.sin(ctx.rot) * ctx.front[0] + Math.cos(ctx.rot) * ctx.front[1] >= 0
      ? 1
      : -1;
  const frontTurn = fv > 0 ? 0 : Math.PI;
  const y = ctx.y;

  // Bounded lot frame: keeps every pier plinth, engaged column, balcony, cornice, roof eave & ivy within [-w/2, +w/2] x [-d/2, +d/2]
  const lotW = Math.max(3.6, ctx.w);
  const lotD = Math.max(3.6, ctx.d);
  const sidePad = Math.min(0.44, lotW * 0.06);
  const rearPad = Math.min(0.44, lotD * 0.06);
  const frontPad = Math.min(0.08, lotD * 0.02);

  const bodyW = Math.max(2.4, lotW - sidePad * 2);
  const frontLimit = lotD / 2 - frontPad;
  const rearLimit = lotD / 2 - rearPad;

  const arcadeDepth = Math.min(2.75, Math.max(1.5, lotD * 0.26));
  const frontArcadeInset = Math.min(0.32, lotD * 0.065);
  const pierThick = Math.min(0.6, Math.max(0.38, arcadeDepth * 0.23));
  const vArcadeCenter = fv * (frontLimit - frontArcadeInset - pierThick / 2);
  const walkClear = Math.max(0.42, arcadeDepth - frontArcadeInset - pierThick);
  const vShopFront = fv * (frontLimit - arcadeDepth);
  const shopBlockDepth = Math.max(1.8, frontLimit - arcadeDepth + rearLimit);
  const vShopCenter = fv * (frontLimit - arcadeDepth - shopBlockDepth / 2);

  // Set back upper storeys cleanly above the Neronian arcade terrace (*solarium*, Tac. Ann. 15.43)
  const upperSetback = Math.min(0.96, Math.max(0.5, arcadeDepth * 0.36));
  const upperFront = frontLimit - upperSetback;
  const upperDepth = Math.max(2.0, upperFront + rearLimit);
  const vUpperCenter = fv * (upperFront - upperDepth / 2);

  // Storey schedule: tall ground *taberna* + mezzanine *pergula*, compact upper residential *cenacula*
  const groundH = fh * 1.24;
  const upperFloors = Math.max(1, floors - 1);
  const upperFloorH = fh * 0.92;
  const upperH = upperFloors * upperFloorH;
  const eavesY = y + groundH + upperH;

  // Warm sun-baked Argiletum & Via Sacra Tiny Glade gouache palette
  const travertine = mix(TG_ROMAN_PALETTE.travertine, ctx.pal.stone, 0.22);
  const travertineLight = shade(travertine, 1.05);
  const travertineWarm = TG_ROMAN_PALETTE.travertineWarm;
  const brickC = mix(TG_ROMAN_PALETTE.opusBrick, TG_ROMAN_PALETTE.opusBrickDark, ctx.rng() * 0.35);
  const upperWallC = mix(ctx.rng.pick(UPPER_LIMEWASH), ctx.wallColor, 0.18);
  const dadoC = ctx.rng.chance(0.58) ? TG_ROMAN_PALETTE.pompeianRed : TG_ROMAN_PALETTE.pompeianOchre;
  const roofC = mix(k.pickKilnTile(), ctx.roofColor, 0.24);
  const awningC = ctx.rng.pick(AWNING_COLORS);
  const shutterC = ctx.rng.pick(SHUTTER_COLORS);

  // --- 1. Grounding Peperino Sub-Socle & Travertine Portico Stylobate ------------------------------
  const fullFootD = Math.max(2.4, frontLimit + rearLimit);
  const vFullCenter = fv * (frontLimit - fullFootD / 2);
  k.box(0, vFullCenter, y, bodyW + Math.min(0.16, sidePad * 0.4), fullFootD, 0.26, TG_ROMAN_PALETTE.peperino, TG_SURF.rusticAshlar, TG_SURF.travertineAshlar);

  const porticoWalkD = Math.max(0.85, arcadeDepth);
  const vPorticoMid = fv * (frontLimit - porticoWalkD / 2);
  k.box(0, vPorticoMid, y + 0.14, bodyW + 0.06, porticoWalkD, 0.16, travertineWarm, TG_SURF.travertineAshlar, TG_SURF.marblePaving);

  // --- 2. Rhythmic Tivoli Travertine Tuscan Pier Arcade (Front & Side Return Arches) ---------------
  const bayCount = Math.max(2, Math.min(8, Math.round(bodyW / 3.2)));
  const bayW = bodyW / Math.max(1, bayCount);
  const arcadeH = Math.max(2.4, groundH - 0.28);
  const archW = Math.max(0.85, Math.min(2.6, arcadeH - 1.3, bayW * 0.68, bayW - 0.78));
  const archSpringH = Math.max(1.15, Math.min(arcadeH - archW / 2 - 0.52, arcadeH * 0.57));
  const archCrownY = y + 0.28 + archSpringH + archW / 2;

  k.arcade(0, vArcadeCenter, y + 0.28, bodyW, pierThick, arcadeH, bayCount, archW, archSpringH, travertine, 0, TG_SURF.travertineAshlar);

  // Open side return arches so pedestrians pass continuously along the covered street portico
  if (walkClear >= 1.15) {
    const vSideArch = fv * (frontLimit - frontArcadeInset - pierThick - walkClear / 2);
    for (const su of [-1, 1]) {
      k.arcade(su * (bodyW / 2 - 0.22), vSideArch, y + 0.28, walkClear, 0.44, arcadeH, 1, walkClear * 0.68, archSpringH * 0.94, travertine, Math.PI / 2, TG_SURF.travertineAshlar);
    }
  }

  // Tuscan engaged half-columns, pier plinths, impost blocks, wheel-guards & Martial 1.117 *tituli*
  const colR = Math.min(0.2, Math.max(0.11, bayW * 0.06));
  const pierFaceOut = vArcadeCenter + fv * (pierThick * 0.42);
  for (let i = 0; i <= bayCount; i++) {
    const isEnd = i === 0 || i === bayCount;
    const endShift = i === 0 ? 0.24 : i === bayCount ? -0.24 : 0;
    const uPier = -bodyW / 2 + i * bayW + endShift;
    const baseW = Math.min(0.74, Math.max(0.42, (bayW - archW) * 0.92));

    k.box(uPier, vArcadeCenter + fv * 0.03, y + 0.26, baseW, pierThick + 0.12, 0.42, shade(travertine, 0.96), TG_SURF.travertineAshlar, undefined, 0, true);
    k.col(uPier, pierFaceOut, y + 0.68, colR, Math.max(1.2, archSpringH - 0.34), "tuscan", travertineLight, undefined, true);
    k.box(uPier, vArcadeCenter, y + 0.28 + archSpringH - 0.12, baseW + 0.08, pierThick + 0.16, 0.18, travertineLight, TG_SURF.travertineAshlar, undefined, 0, true);

    if (isEnd) {
      // Chamfered basalt wheel-guard bollard (*paracarro*) protecting the corner travertine pier
      k.cyl(uPier + (i === 0 ? -0.16 : 0.16), vArcadeCenter + fv * (pierThick * 0.5 + 0.08), y + 0.14, 0.12, 0.48, TG_ROMAN_PALETTE.silexBasalt, 6, 0.085, undefined, undefined, true);
    } else if (ctx.trade === "librarius" || i % 2 === 1) {
      // Plastered Argiletum book-list / shop *titulus* tablet pinned to the pier face
      k.box(uPier, vArcadeCenter + fv * (pierThick * 0.5 + 0.04), y + 1.44, Math.min(0.44, baseW * 0.7), 0.06, 0.66, TG_ROMAN_PALETTE.limewashCream, undefined, undefined, 0, true);
      k.box(uPier, vArcadeCenter + fv * (pierThick * 0.5 + 0.06), y + 1.51, Math.min(0.34, baseW * 0.54), 0.04, 0.5, dadoC, undefined, undefined, 0, true);
    }
  }

  // Tapered travertine keystones & hanging bronze oil-lanterns suspended from alternate arch crowns
  for (let i = 0; i < bayCount; i++) {
    const uBay = -bodyW / 2 + (i + 0.5) * bayW;
    k.frustum(uBay, vArcadeCenter + fv * 0.04, archCrownY - 0.08, 0.24, pierThick + 0.12, 0.38, 0.34, pierThick + 0.16, travertineLight, TG_SURF.travertineAshlar, 0, true);
    if (i % 2 === 0) {
      const vLan = vArcadeCenter - fv * 0.08;
      k.cyl(uBay, vLan, archCrownY - 0.3, 0.018, 0.34, TG_ROMAN_PALETTE.agedBronze, 6, 0.018, undefined, undefined, true);
      k.cyl(uBay, vLan, archCrownY - 0.54, 0.085, 0.24, TG_ROMAN_PALETTE.agedBronze, 6, 0.125, undefined, undefined, true);
      k.cyl(uBay, vLan, archCrownY - 0.49, 0.095, 0.13, "#e8a849", 6, 0.095, undefined, undefined, true);
    }
  }

  // Coffered timber portico soffit, travertine architrave & projecting Neronian terrace cornice
  const corniceD = Math.min(arcadeDepth + 0.2, frontLimit - upperFront + 0.42);
  const corniceLipD = Math.min(corniceD + 0.14, arcadeDepth + 0.16);
  k.box(0, vPorticoMid, y + groundH - 0.26, bodyW - 0.08, porticoWalkD - 0.1, 0.24, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain);
  k.box(0, fv * (frontLimit - 0.08 - corniceD / 2), y + groundH - 0.34, bodyW + 0.12, corniceD, 0.22, travertineWarm, TG_SURF.travertineAshlar);
  k.box(0, fv * (frontLimit - 0.04 - corniceLipD / 2), y + groundH - 0.12, bodyW + Math.min(0.24, sidePad * 0.6), corniceLipD, 0.18, travertineLight, TG_SURF.travertineAshlar, TG_SURF.marblePaving);

  // --- 3. Recessed Opus Testaceum Tabernae, Oak Lintels, Pergula Windows & Linen Awnings -----------
  k.box(0, vShopCenter, y + 0.24, bodyW - 0.06, shopBlockDepth, groundH - 0.24, brickC, TG_SURF.opusTestaceum);
  k.box(0, vShopCenter, y + 0.26, bodyW - 0.01, shopBlockDepth + 0.04, Math.min(1.12, groundH * 0.27), dadoC, undefined, undefined, 0, true);

  const shopOpenW = Math.max(0.8, Math.min(archW * 0.92, bayW * 0.72));
  const shopOpenH = Math.min(2.45, groundH * 0.57);
  const pergulaY = y + 0.36 + shopOpenH + 0.24;
  const pergulaH = Math.max(0.38, Math.min(0.68, groundH - shopOpenH - 0.98));
  const awningParity = ctx.rng.chance(0.5) ? 0 : 1;

  for (let i = 0; i < bayCount; i++) {
    const uBay = -bodyW / 2 + (i + 0.5) * bayW;
    // Grooved travertine shop threshold (*limen*), warm recessed plaster shop interior, stone jambs & oak shutters
    k.box(uBay, vShopFront + fv * 0.14, y + 0.24, shopOpenW + 0.34, 0.34, 0.16, travertineLight, TG_SURF.travertineAshlar, undefined, 0, true);
    k.box(uBay, vShopFront + fv * 0.02, y + 0.36, shopOpenW, 0.14, shopOpenH, "#7d6750", TG_SURF.limewashRender, undefined, 0, true);
    k.box(uBay, vShopFront + fv * 0.09, y + 0.36, shopOpenW * 0.68, 0.14, 0.72, travertineWarm, TG_SURF.travertineAshlar, TG_SURF.marblePaving, 0, true);
    k.box(uBay, vShopFront + fv * 0.09, y + 1.48, shopOpenW * 0.78, 0.12, 0.07, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0, true);
    k.cyl(uBay - shopOpenW * 0.2, vShopFront + fv * 0.10, y + 1.55, 0.10, 0.34, TG_ROMAN_PALETTE.opusBrick, 7, 0.06, TG_SURF.terracottaRoof, undefined, true);
    k.cyl(uBay + shopOpenW * 0.16, vShopFront + fv * 0.10, y + 1.55, 0.11, 0.30, "#c89d6b", 7, 0.07, TG_SURF.terracottaRoof, undefined, true);
    for (const sj of [-1, 1]) {
      k.box(uBay + sj * (shopOpenW / 2 + 0.11), vShopFront + fv * 0.05, y + 0.34, 0.22, 0.18, shopOpenH + 0.06, travertineWarm, TG_SURF.travertineAshlar, undefined, 0, true);
    }
    k.box(uBay - shopOpenW / 2 + 0.14, vShopFront + fv * 0.09, y + 0.38, 0.24, 0.08, shopOpenH - 0.08, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
    k.box(uBay, vShopFront + fv * 0.06, y + 0.36 + shopOpenH, shopOpenW + 0.5, 0.24, 0.22, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0, true);

    // Mezzanine *pergula* window centered over the oak lintel with mullion bar & flat brick relieving arch
    const pWinW = Math.min(shopOpenW * 0.64, 1.24);
    k.box(uBay, vShopFront + fv * 0.05, pergulaY, pWinW + 0.22, 0.14, 0.09, travertineLight, undefined, undefined, 0, true);
    k.box(uBay, vShopFront + fv * 0.04, pergulaY + 0.08, pWinW, 0.1, pergulaH, "#2d2834", undefined, undefined, 0, true);
    k.box(uBay, vShopFront + fv * 0.08, pergulaY + 0.08, 0.07, 0.06, pergulaH, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0, true);
    k.box(uBay, vShopFront + fv * 0.05, pergulaY + 0.08 + pergulaH, pWinW + 0.24, 0.14, 0.13, TG_ROMAN_PALETTE.opusBrickDark, TG_SURF.opusTestaceum, undefined, 0, true);

    // Trade-authentic shop display tucked safely inside the shaded arcade walkway
    const vCounter = vShopFront + fv * Math.min(0.54, walkClear * 0.42);
    addTradeVignette(k, ctx.trade, uBay, vCounter, y + 0.3, shopOpenW, fv, brickC, travertineWarm);

    // Sun-faded striped linen shop awning (*velum*) suspended beneath alternate arches
    if ((i + awningParity) % 2 === 0 && walkClear >= 0.68) {
      const awnD = Math.min(0.74, walkClear * 0.5);
      const vAwn = vArcadeCenter - fv * (pierThick * 0.5 + awnD * 0.48);
      k.box(uBay, vAwn, y + 0.28 + archSpringH - 0.14, archW * 0.94, awnD, 0.09, i % 3 === 0 ? shade(awningC, 0.94) : awningC, TG_SURF.linenCloth, undefined, 0, true);
    }
  }

  // --- 4. Ochre & Apricot Limewash Upper Storeys, Quoins, Shutters, Loggia & Maenianum -------------
  const hasTopLoggia =
    floors === 4 && bodyW >= 8.2 && upperDepth >= 5.0 && ctx.rng.chance(0.45);
  const closedUpperFloors = hasTopLoggia ? upperFloors - 1 : upperFloors;
  const closedUpperH = closedUpperFloors * upperFloorH;
  const upperBaySurfW = Math.max(2.5, Math.min(3.4, bayW));

  k.quoinedWallBox(0, vUpperCenter, y + groundH, bodyW, upperDepth, closedUpperH, {
    wallColor: upperWallC,
    quoinColor: travertine,
    surf: makeFacadeSurf(FACADE.insula, upperFloorH, y + groundH, upperBaySurfW, false),
    floors: closedUpperFloors,
    quoins: true,
  });

  // Low travertine Neronian terrace parapet running along the arcade roof ledge
  if (upperSetback >= 0.48) {
    const vParapet = fv * (frontLimit - 0.22);
    k.box(0, vParapet, y + groundH + 0.04, bodyW - 0.08, 0.22, 0.56, travertineWarm, TG_SURF.travertineAshlar, undefined, 0, true);
    k.box(0, vParapet, y + groundH + 0.6, bodyW + 0.02, 0.28, 0.1, travertineLight, undefined, undefined, 0, true);
    if (floors === 2) {
      // Terracotta herb troughs perched along the 2nd-storey terrace coping
      for (let i = 0; i < bayCount; i += 2) {
        const uBox = -bodyW / 2 + (i + 0.5) * bayW;
        k.box(uBox, vParapet, y + groundH + 0.7, Math.min(1.2, bayW * 0.42), 0.22, 0.2, TG_ROMAN_PALETTE.opusBrick, undefined, undefined, 0, true);
        k.dome(uBox, vParapet, y + groundH + 0.88, 0.24, 0.18, TG_ROMAN_PALETTE.mossVelvet, 7, TG_SURF.shrubFoliage, true);
      }
    }
  }

  // Precompute optional cantilevered Roman oak *maenianum* balcony span so 3rd-floor bays open cleanly onto it
  const hasMaenianum = floors >= 3 && bodyW >= 5.2 && upperSetback >= 0.62;
  const balcDepth = Math.min(0.7, Math.max(0.32, upperSetback - 0.18));
  const balcSpanBays = Math.max(1, Math.min(bayCount - 1, bayCount >= 4 ? 2 : 1));
  const balcW = Math.min(bodyW - 1.3, Math.max(2.3, balcSpanBays * bayW * 0.94));
  const balcShift = bayCount >= 3 ? (ctx.rng.chance(0.5) ? 1 : -1) * (bayW * 0.38) : 0;
  const uBalc = Math.max(
    -(bodyW / 2 - balcW / 2 - 0.55),
    Math.min(bodyW / 2 - balcW / 2 - 0.55, balcShift)
  );

  // Sculpted upper-storey shuttered casements, balcony doors & windowsill flowerboxes aligned over arcade bays
  for (let ufl = 0; ufl < closedUpperFloors; ufl++) {
    const flBaseY = y + groundH + ufl * upperFloorH;
    const isAttic = !hasTopLoggia && ufl === closedUpperFloors - 1;
    const baseWinW = isAttic ? 0.86 : 0.98;
    const baseWinH = isAttic ? Math.min(1.08, upperFloorH * 0.4) : Math.min(1.36, upperFloorH * 0.48);
    const baseSillY = flBaseY + (isAttic ? 1.02 : 0.86);

    for (let i = 0; i < bayCount; i++) {
      const uBay = -bodyW / 2 + (i + 0.5) * bayW;
      const opensToBalcony =
        hasMaenianum && ufl === 1 && Math.abs(uBay - uBalc) <= balcW / 2 - 0.28;
      const winW = baseWinW;
      const sillY = opensToBalcony ? flBaseY + 0.16 : baseSillY;
      const winH = opensToBalcony ? Math.min(2.06, upperFloorH - 0.56) : baseWinH;
      k.box(uBay, fv * (upperFront + 0.06), sillY - 0.1, winW + 0.34, 0.18, 0.12, travertineLight, TG_SURF.travertineAshlar, undefined, 0, true);
      k.box(uBay, fv * (upperFront + 0.04), sillY, winW, 0.1, winH, "#2e2a36", undefined, undefined, 0, true);
      k.box(uBay, fv * (upperFront + 0.05), sillY + winH, winW + 0.28, 0.16, 0.16, brickC, TG_SURF.opusTestaceum, undefined, 0, true);
      for (const ss of [-1, 1]) {
        k.box(uBay + ss * (winW / 2 + 0.22), fv * (upperFront + 0.06), sillY + 0.02, 0.36, 0.07, winH - 0.04, shutterC, TG_SURF.timberGrain, undefined, 0, true);
      }
      if (!opensToBalcony && (i + ufl) % 2 === 1) {
        k.box(uBay, fv * (upperFront + 0.14), sillY + 0.02, Math.min(0.72, winW * 0.76), 0.18, 0.18, TG_ROMAN_PALETTE.opusBrick, undefined, undefined, 0, true);
        k.dome(uBay, fv * (upperFront + 0.14), sillY + 0.18, 0.22, 0.16, TG_ROMAN_PALETTE.mossVelvet, 7, TG_SURF.shrubFoliage, true);
      }
    }
  }

  // Genuine recessed open 4th-storey *cenaculum* loggia on Tuscan columns (replaces enclosed top wall)
  if (hasTopLoggia) {
    const loggiaY = y + groundH + closedUpperH;
    const loggiaD = Math.min(1.55, upperDepth * 0.26);
    const backD = Math.max(1.8, upperDepth - loggiaD);
    const vBack = fv * (upperFront - loggiaD - backD / 2);
    k.box(0, vBack, loggiaY, bodyW, backD, upperFloorH, upperWallC, makeFacadeSurf(FACADE.insula, upperFloorH, loggiaY, upperBaySurfW, false));
    // Flanking corner anchor piers & low parapet wall framing the open gallery
    for (const su of [-1, 1]) {
      k.box(su * (bodyW / 2 - 0.38), fv * (upperFront - loggiaD / 2), loggiaY, 0.76, loggiaD, upperFloorH, travertineWarm, TG_SURF.travertineAshlar);
    }
    k.box(0, fv * (upperFront - 0.12), loggiaY, bodyW - 0.8, 0.22, 0.82, shade(upperWallC, 0.96), undefined, TG_SURF.travertineAshlar, 0, true);
    k.colRow(-bodyW / 2 + 0.9, fv * (upperFront - 0.18), bodyW / 2 - 0.9, fv * (upperFront - 0.18), Math.max(3, bayCount + 1), loggiaY + 0.82, upperFloorH - 1.04, 0.14, "tuscan", travertineLight, TG_ROMAN_PALETTE.pompeianOchre);
  }

  // Cantilevered Roman oak *maenianum* balcony on 3- and 4-storey rows (strictly inside lot front)
  if (hasMaenianum) {
    k.maenianum(uBalc, fv * (upperFront + balcDepth / 2), y + groundH + upperFloorH - 0.04, balcW, balcDepth, frontTurn);
  }

  // Crowning travertine eaves cornice belt beneath the sagging terracotta roof
  k.box(0, vUpperCenter, eavesY - 0.22, bodyW + Math.min(0.24, sidePad * 0.55), upperDepth + Math.min(0.24, rearPad * 0.55), 0.22, travertineLight, TG_SURF.travertineAshlar, undefined, 0, true);

  // --- 5. Sagging 6-Swatch Kiln Terracotta Gable Roof, Rafter Tails & Smoking Brick Flue -----------
  const eaveOverhang = Math.max(0.1, Math.min(0.32, sidePad - 0.09, rearPad - 0.07, upperSetback - 0.12));
  const roofH = Math.min(2.55, Math.max(1.3, upperDepth * 0.22));
  const roofSegs = bodyW > 13.5 ? 4 : bodyW > 8.5 ? 3 : 2;
  k.saggingGableRoof(0, vUpperCenter, eavesY, bodyW, upperDepth, roofH, {
    roofColor: roofC,
    gableWallColor: upperWallC,
    turn: 0,
    sagAmount: Math.min(0.24, roofH * 0.095),
    eaveOverhang,
    segments: roofSegs,
    antefixes: true,
  });

  // Exposed oak rafter tails tucked under the street-facing eaves soffit
  const nRafters = Math.max(4, Math.min(14, Math.round(bodyW / 1.15)));
  const vRafter = fv * (upperFront + eaveOverhang * 0.45);
  for (let i = 0; i < nRafters; i++) {
    const uRaf = -bodyW / 2 + 0.35 + ((bodyW - 0.7) * i) / Math.max(1, nRafters - 1);
    k.box(uRaf, vRafter, eavesY - 0.16, 0.11, eaveOverhang * 0.92, 0.12, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
  }

  // Opus testaceum chimney flue & terracotta smoke-pot emitting world chimney coordinates
  const chimneys: [number, number, number][] = [];
  const hasHearth =
    (ctx.trade !== undefined && HEARTH_TRADES.has(ctx.trade)) ||
    ctx.rng.chance(0.45);
  if (hasHearth) {
    const chimSide = ctx.rng.chance(0.5) ? 1 : -1;
    const uChim = chimSide * Math.min(bodyW * 0.28, Math.max(0.55, bodyW / 2 - 1.4));
    const vChim = vUpperCenter - fv * Math.min(upperDepth * 0.22, 1.35);
    const chimH = roofH * 0.85 + 1.05;
    k.box(uChim, vChim, eavesY + 0.1, 0.66, 0.66, chimH, brickC, TG_SURF.opusTestaceum, undefined, 0, true);
    k.box(uChim, vChim, eavesY + 0.1 + chimH, 0.78, 0.78, 0.12, travertineLight, undefined, undefined, 0, true);
    k.cyl(uChim, vChim, eavesY + 0.22 + chimH, 0.17, 0.34, TG_ROMAN_PALETTE.kilnTiles[3], 8, 0.12, undefined, undefined, true);
    const [wx, wz] = k.at(uChim, vChim);
    chimneys.push([wx, eavesY + 0.62 + chimH, wz]);
  }

  // --- 6. Cozy Tiny Glade Botanicals: Bay-Laurel Urns, 3D Bryophyte Moss & Climbing Hedera Ivy -----
  const ivySide = ctx.rng.chance(0.5) ? 1 : -1;
  const potInset = walkClear >= 1.15 ? 0.72 : 0.54;
  for (const su of [-1, 1]) {
    const uPot = su * Math.max(0.45, bodyW / 2 - potInset);
    const vPot = vArcadeCenter - fv * (pierThick * 0.5 + 0.24);
    k.cyl(uPot, vPot, y + 0.28, 0.17, 0.42, TG_ROMAN_PALETTE.kilnTiles[2], 8, 0.22, undefined, undefined, true);
    k.dome(uPot, vPot, y + 0.68, 0.25, 0.34, TG_ROMAN_PALETTE.ivyLeaf, 8, TG_SURF.shrubFoliage, true);
  }

  // Plump 3D bryophyte moss cushions on shaded travertine arcade plinth & Neronian terrace ledge
  k.mossCushions(-ivySide * Math.max(0.4, bodyW / 2 - 0.9), vArcadeCenter - fv * 0.22, y + 0.31, 0.5, 0.24, 3, 0.22);
  if (upperSetback >= 0.68) {
    k.mossCushions(ivySide * Math.max(0.4, bodyW / 2 - 0.95), fv * (upperFront + 0.24), y + groundH + 0.08, 0.55, 0.22, 3, 0.2);
  }

  // Climbing *Hedera* ivy threading up one sunlit limewash upper-storey corner quoin clear of windows
  if (bodyW >= 4.4 && upperSetback >= 0.8 && closedUpperH >= 2.5) {
    const uIvy = ivySide * Math.max(0.55, bodyW / 2 - 0.56);
    k.climbingIvy(uIvy, fv * (upperFront + 0.02), y + groundH + 0.08, Math.min(closedUpperH - 0.4, 4.4), fv > 0 ? Math.PI / 2 : -Math.PI / 2);
  }

  return chimneys.length > 0 ? { solids: k.out, chimneys } : { solids: k.out };
}

export const VERNACULAR_SHARD_V09: VernacularBlueprint[] = [
  {
    meta: {
      id: "vernacular:rome:v09-argiletum-taberna-row",
      title: "Argiletum & Via Sacra Arcade Taberna Row",
      latinName: "Porticus cum Tabernis et Pergulis",
      category: "vernacular",
      culture: "roman",
      eraSpan: [64, 476],
      dimensionsM: [14, 11, 13],
      materials: [
        "Tivoli travertine ashlar piers",
        "Peperino & Anio tufa socle",
        "Opus testaceum brick taberna backing",
        "Ochre & apricot limewash intonaco",
        "6-swatch kiln terracotta tegulae & imbrices",
        "Aged oak lintels & maenianum timber",
        "Plant-dyed linen awnings",
      ],
      tinyGladeDetails: [
        "Rhythmic travertine Tuscan pier arcade with molded pedestals, engaged columns, imposts & tapered keystones",
        "Side return colonnade arches & basalt wheel-guard bollards",
        "Recessed opus testaceum tabernae with grooved thresholds, folded oak shutters & mezzanine pergula windows",
        "Trade-authentic displays (Argiletum scroll racks, Via Sacra alabaster counters, thermopolium dolia) & pier tituli",
        "Sun-bleached striped linen awnings tucked beneath the arches",
        "Ochre/apricot limewash upper storeys with alternating travertine corner quoins, shutters & windowsill flowerboxes",
        "Cantilevered timber maenianum balcony over Neronian terrace parapet & optional open 4th-storey loggia",
        "Sagging 6-swatch kiln terracotta gable roof with palmette antefixes, exposed rafter tails & smoking brick flue",
        "Potted bay-laurel urns, 3D bryophyte moss cushions & climbing Hedera ivy",
      ],
      historicalSources: [
        "Tacitus, Annales 15.43 (post-AD 64 Neronian street-front porticus & accessible terrace roofs)",
        "Suetonius, Nero 16.1 (arcaded porticoes added before Roman insulae and domus)",
        "Martial, Epigrammata 1.2, 1.3, 1.117 (Argiletum tabernae librariae with title-posted piers)",
        "Vitruvius, De Architectura 2.8.17-20 & 5.1.2 (urban opus testaceum masonry & taberna galleries)",
        "Lanciani, Forma Urbis Romae (1893-1901), plates 22 & 29; Severan Marble Plan frr. 16a-e, 18a-d",
        "Platner & Ashby (1929), A Topographical Dictionary of Ancient Rome, s.v. Argiletum, Sacra Via",
        "Steinby (ed.), LTUR Vol. I (Argiletum) & Vol. IV (Sacra Via, Porticus Margaritaria)",
        "Claridge (2010), Rome: An Oxford Archaeological Guide, pp. 113-122, 174-177",
      ],
      districtTag: "Argiletum & Via Sacra",
      audit: {
        passed: true,
        auditedBy: "critic-c13",
        vertexCount: 8560,
        triangleCount: 4110,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Verified strict TS/ESLint cleanliness, 11-arg k.cyl usage, grounding at ctx.y, and bounded lot envelope. Fixed floating arcade lanterns with bronze suspension rods and glowing amber cores, capped arch spans for wide lots, converted 3rd-floor maenianum-aligned bays into shuttered balcony doors, cleared bay-laurel urns from side return arches, and anchored climbing ivy along the corner quoin clear of windows.",
      },
    },
    cultures: ["roman"],
    matches: (ctx) => ctx.shop === true && ctx.floors >= 2 && ctx.floors <= 4,
    weight: 2.2,
    build: buildArgiletumTabernaRow,
  },
];
