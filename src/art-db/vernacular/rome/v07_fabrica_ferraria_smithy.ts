// Tiny Glade Roman Urban Vernacular Shard v07 — Fabrica Ferraria & Aeraria (Urban Smithy & Metalwork Officina)
// Imperial Roman iron-and-bronze smithy & kiln-workshop featuring an arched peperino-and-travertine ground
// workshop front, a tall battered opus testaceum forge flue emitting feathered chimney smoke, a timber tool
// lean-to sheltering anvil stump, mossy quenching trough, and bar stock, exposed oak rafters, and a sagging
// 6-swatch kiln-mosaic terracotta gable roof.

import {
  makeFacadeSurf,
  TG_ROMAN_PALETTE,
  TG_SURF,
  TgCityKit,
} from "@/art-db/kit/tgCityKit";
import type { VernacularBlueprint, VernacularBuildCtx } from "@/art-db/types";
import { FACADE, mix, shade, type Solid } from "@/worlds/cities/engine/solids";

function buildFabricaFerrariaSmithy(ctx: VernacularBuildCtx): {
  solids: Solid[];
  chimneys: [number, number, number][];
} {
  const lotW = Math.max(4.0, ctx.w);
  const lotD = Math.max(4.4, ctx.d);
  const effectiveFloors = Math.max(1, Math.min(3, ctx.floors));
  const groundH = Math.max(3.2, Math.min(4.2, ctx.floorH * 1.12));
  const upperFloors = Math.max(0, effectiveFloors - 1);
  const upperFloorH = Math.max(2.7, ctx.floorH * 0.9);
  const upperH = upperFloors * upperFloorH;
  const totalWallH = groundH + upperH;

  const k = new TgCityKit(
    { c: ctx.c, L: lotW, W: lotD, H: totalWallH, rot: ctx.rot, y: ctx.y },
    ctx.rng
  );
  const fv =
    -Math.sin(ctx.rot) * ctx.front[0] + Math.cos(ctx.rot) * ctx.front[1] >= 0
      ? 1
      : -1;
  const vFromFront = (dist: number): number => fv * (lotD / 2 - dist);

  const isKilnTrade = ctx.trade === "figulus" || ctx.trade === "potter";
  const isAeraria = !isKilnTrade && ctx.rng.chance(0.38);
  const leanSide = ctx.rng.chance(0.5) ? 1 : -1;
  const forgeSide = -leanSide;

  // Warm Tiny Glade Roman industrial palette
  const baseY = ctx.y;
  const plinthH = 0.24;
  const floorY = baseY + plinthH;
  const stoneFrontC = mix(TG_ROMAN_PALETTE.travertineWarm, TG_ROMAN_PALETTE.peperino, 0.26);
  const quoinC = TG_ROMAN_PALETTE.travertine;
  const brickC = ctx.rng.chance(0.5)
    ? TG_ROMAN_PALETTE.opusBrick
    : mix(TG_ROMAN_PALETTE.opusBrick, TG_ROMAN_PALETTE.opusBrickDark, 0.42);
  const sootBrickC = shade(TG_ROMAN_PALETTE.opusBrickDark, 0.72);
  const upperWallC = ctx.rng.chance(0.45)
    ? mix(ctx.wallColor, TG_ROMAN_PALETTE.limewashOchre, 0.55)
    : mix(ctx.wallColor, TG_ROMAN_PALETTE.limewashApricot, 0.5);
  const dadoC = ctx.rng.chance(0.55)
    ? TG_ROMAN_PALETTE.pompeianRed
    : TG_ROMAN_PALETTE.pompeianOchre;
  const roofBaseC = mix(ctx.roofColor, k.pickKilnTile(), 0.55);
  const ironC = "#424046";
  const coalDarkC = "#38343a";

  // Footprint allocation strictly bounded within `[-lotW/2, +lotW/2] × [-lotD/2, +lotD/2]`
  const eaveOverhang = Math.min(0.36, lotW * 0.045, lotD * 0.045);
  const sideMargin = eaveOverhang + 0.14;
  const usableW = Math.max(2.6, lotW - sideMargin * 2);
  const hasSideLeanTo = lotW >= 8.4;
  const leanW = hasSideLeanTo ? Math.min(2.65, Math.max(1.85, usableW * 0.25)) : 0;
  const hallW = Math.max(2.6, usableW - leanW);
  const hallCenterU = hasSideLeanTo ? -leanSide * (leanW / 2) : 0;
  const hallLeanEdgeU = hallCenterU + leanSide * (hallW / 2);

  const frontMargin = Math.min(2.0, Math.max(0.75, lotD * 0.17));
  const rearMargin = Math.min(3.0, Math.max(1.05, lotD * 0.22));
  const hallD = Math.max(2.0, lotD - frontMargin - rearMargin);
  const hallFrontDist = frontMargin;
  const hallBackDist = frontMargin + hallD;
  const hallCenterV = vFromFront(frontMargin + hallD / 2);
  const hallTopY = floorY + totalWallH;

  // --- 1. Grounded Basalt Forecourt Apron, Travertine Threshold (*Limen*) & Rear Yard Walls ---
  k.box(
    0, 0, baseY, lotW - 0.16, lotD - 0.16, plinthH,
    mix(TG_ROMAN_PALETTE.silexBasalt, TG_ROMAN_PALETTE.peperino, 0.42),
    TG_SURF.cobbleCourt, TG_SURF.silexBasalt
  );
  const limenD = Math.min(0.68, frontMargin * 0.62);
  k.box(
    hallCenterU, vFromFront(frontMargin - limenD / 2), baseY + 0.02,
    hallW + 0.16, limenD, plinthH + 0.05,
    quoinC, TG_SURF.travertineAshlar, TG_SURF.marblePaving
  );
  for (const su of [-1, 1]) {
    k.cyl(
      hallCenterU + su * (hallW / 2 - 0.16), vFromFront(Math.max(0.28, frontMargin - 0.28)),
      floorY, 0.16, 0.64, TG_ROMAN_PALETTE.peperino, 8, 0.12,
      TG_SURF.rusticAshlar, undefined, true
    );
  }

  if (rearMargin >= 1.45) {
    const yardWallH = 1.9;
    const rearWallV = vFromFront(lotD - 0.28);
    k.box(0, rearWallV, floorY, lotW - 0.44, 0.34, yardWallH, mix(stoneFrontC, brickC, 0.35), TG_SURF.opusTestaceum);
    k.box(0, rearWallV, floorY + yardWallH, lotW - 0.36, 0.44, 0.14, shade(roofBaseC, 0.92), TG_SURF.terracottaRoof, undefined, 0, true);
    const sideRunD = Math.max(0.55, rearMargin - 0.45);
    for (const su of [-1, 1]) {
      k.box(su * (lotW / 2 - 0.28), vFromFront(hallBackDist + sideRunD / 2), floorY, 0.34, sideRunD, yardWallH, stoneFrontC, TG_SURF.rusticAshlar);
    }
    k.mossCushions(hallCenterU + leanSide * (hallW * 0.2), rearWallV, floorY + yardWallH + 0.14, Math.min(2.2, hallW * 0.4), 0.18, 3, 0.24);
  }

  // --- 2. Ground-Floor Arched Stone Workshop Front & Recessed Forge Hall ---
  const arcadeTh = 0.56;
  const arcadeV = vFromFront(hallFrontDist + arcadeTh / 2);
  const archBays = hallW >= 8.4 ? 3 : hallW >= 4.7 ? 2 : 1;
  const bayW = hallW / Math.max(1, archBays);
  const archW = Math.max(0.85, Math.min(bayW * 0.72, 2.35));
  const archH = Math.max(0.45, Math.min(groundH * 0.54, groundH - archW / 2 - 0.54));

  // Main rear & side masonry shell recessed cleanly behind the stone arcade
  const backShellD = Math.max(1.2, hallD - arcadeTh);
  const backShellV = vFromFront(hallFrontDist + arcadeTh + backShellD / 2);
  k.box(hallCenterU, backShellV, floorY, hallW, backShellD, groundH, mix(stoneFrontC, brickC, 0.45), TG_SURF.opusTestaceum);
  // Exterior flank & rear Pompeian dado strictly recessed behind the open front arcade
  k.box(hallCenterU, backShellV - fv * 0.03, floorY + 0.04, hallW + 0.08, Math.max(0.8, backShellD - 0.04), Math.min(1.1, groundH * 0.3), dadoC, undefined, undefined, 0, true);

  // Peperino-and-travertine arched street facade + dark interior workshop shadow plane
  k.arcade(hallCenterU, arcadeV, floorY, hallW, arcadeTh, groundH, archBays, archW, archH, stoneFrontC, 0, TG_SURF.rusticAshlar);
  k.box(
    hallCenterU, vFromFront(hallFrontDist + arcadeTh - 0.04), floorY,
    hallW - 0.42, 0.14, Math.min(groundH - 0.35, archH + archW / 2 + 0.12),
    "#332c2d", undefined, undefined, 0, true
  );

  // Pier socles, impost moldings, keystones, glowing interior forge hearth & shuttered display bay
  const pierUs: number[] = [];
  for (let i = 0; i <= archBays; i++) {
    const rawU = hallCenterU - hallW / 2 + i * bayW;
    const clampedU = i === 0 ? rawU + 0.2 : i === archBays ? rawU - 0.2 : rawU;
    pierUs.push(clampedU);
    k.box(clampedU, vFromFront(hallFrontDist + 0.16), floorY, 0.42, 0.44, 0.56, quoinC, TG_SURF.travertineAshlar, undefined, 0, true);
    k.box(clampedU, vFromFront(hallFrontDist + 0.18), floorY + archH - 0.08, 0.48, 0.48, 0.16, shade(quoinC, 1.04), TG_SURF.travertineAshlar, undefined, 0, true);
  }
  for (let i = 0; i < archBays; i++) {
    const bayCenterU = hallCenterU - hallW / 2 + (i + 0.5) * bayW;
    const crownY = floorY + archH + archW / 2;
    k.box(bayCenterU, vFromFront(hallFrontDist + 0.14), crownY - 0.08, 0.3, 0.38, 0.36, shade(quoinC, 1.05), TG_SURF.travertineAshlar, undefined, 0, true);

    const isForgeBay = (forgeSide < 0 && i === 0) || (forgeSide > 0 && i === archBays - 1);
    if (isForgeBay) {
      // Raised brick forge hearth (*focus*) & bloom-safe glowing charcoal ember bed
      const hearthW = Math.min(archW * 0.72, 1.35);
      const hearthV = vFromFront(hallFrontDist + arcadeTh - 0.08);
      k.box(bayCenterU, hearthV, floorY, hearthW, 0.52, 0.92, brickC, TG_SURF.opusTestaceum, undefined, 0, true);
      k.box(bayCenterU, hearthV, floorY + 0.92, hearthW * 0.78, 0.38, 0.14, "#c85228", undefined, undefined, 0, true);
      k.dome(bayCenterU, hearthV, floorY + 1.02, hearthW * 0.24, 0.16, "#e0863a", 7, undefined, true);
    } else {
      // Half-open oak *taberna* shutter leaf + travertine display counter with bronze/terracotta wares
      const shopV = vFromFront(hallFrontDist + 0.32);
      k.box(bayCenterU + leanSide * (archW * 0.36), shopV, floorY + 0.06, 0.12, 0.46, Math.min(2.15, archH + 0.3), TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0, true);
      k.box(bayCenterU - leanSide * (archW * 0.1), shopV, floorY, Math.min(archW * 0.56, 1.15), 0.42, 0.78, quoinC, TG_SURF.travertineAshlar, undefined, 0, true);
      k.cyl(bayCenterU - leanSide * (archW * 0.14), shopV, floorY + 0.78, 0.16, 0.26, isAeraria ? TG_ROMAN_PALETTE.agedBronze : TG_ROMAN_PALETTE.opusBrick, 8, 0.11, undefined, undefined, true);
    }
  }

  // Travertine cornice stringcourse crowning the arched ground floor
  k.box(hallCenterU, hallCenterV, floorY + groundH - 0.1, hallW + 0.24, hallD + 0.24, 0.22, quoinC, TG_SURF.travertineAshlar, undefined, 0, true);

  // --- 3. Front Street-Side Timber Eave Canopy & Pier-Aligned Oak Corbel Rafters ---
  const frontCanopyD = Math.min(1.02, frontMargin - 0.24);
  const canopyEaveY = floorY + groundH - 0.5;
  const canopyH = 0.34;
  if (frontCanopyD >= 0.48) {
    const canopyW = hallW - 0.16;
    // Concealed-ridge sloped terracotta pent canopy anchored inside the spandrel above the arches
    k.gable(
      hallCenterU, vFromFront(hallFrontDist), canopyEaveY,
      canopyW, frontCanopyD * 2 + 0.12, canopyH,
      mix(roofBaseC, k.pickKilnTile(), 0.4), TG_SURF.terracottaRoof, TG_ROMAN_PALETTE.agedOak, 0
    );
    k.box(hallCenterU, vFromFront(hallFrontDist - frontCanopyD + 0.08), canopyEaveY - 0.12, canopyW, 0.16, 0.14, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0, true);
    // Align supporting oak rafters & knee corbels strictly with the solid masonry arcade piers
    for (const pu of pierUs) {
      k.box(pu, vFromFront(hallFrontDist - frontCanopyD * 0.48), canopyEaveY - 0.22, 0.15, frontCanopyD + 0.08, 0.16, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
      k.box(pu, vFromFront(hallFrontDist - frontCanopyD * 0.22), canopyEaveY - 0.5, 0.14, frontCanopyD * 0.42, 0.34, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
    }
  }

  // Hanging forged-iron smithy guild signboard suspended cleanly below the front canopy on the end pier
  const signU = hallCenterU + leanSide * (hallW / 2 - 0.22);
  const signBarY = floorY + Math.min(2.48, canopyEaveY - floorY - 0.22);
  k.box(signU, vFromFront(Math.max(0.28, frontMargin - 0.24)), signBarY, 0.08, 0.48, 0.08, ironC, undefined, undefined, 0, true);
  k.box(signU, vFromFront(Math.max(0.24, frontMargin - 0.34)), signBarY - 0.44, 0.07, 0.36, 0.4, isAeraria ? TG_ROMAN_PALETTE.verdigris : TG_ROMAN_PALETTE.agedBronze, undefined, undefined, 0, true);

  // --- 4. Upper Pergula Living Loft (Quoined Wall Box + Cantilevered Maenianum Balcony) ---
  if (upperFloors >= 1) {
    const upperBaseY = floorY + groundH;
    k.quoinedWallBox(hallCenterU, hallCenterV, upperBaseY, hallW, hallD, upperH, {
      wallColor: upperWallC,
      quoinColor: quoinC,
      surf: makeFacadeSurf(upperFloors >= 2 ? FACADE.insula : FACADE.domus, upperFloorH, upperBaseY, 2.9, false),
      floors: upperFloors,
      quoins: true,
    });
    if (hallW >= 4.8 && frontMargin >= 1.1) {
      const balcW = Math.min(hallW * 0.5, 4.2);
      const balcD = Math.min(0.96, frontMargin - 0.24);
      const balcU = hallCenterU + leanSide * Math.min(0.65, hallW * 0.14);
      const balcY = upperFloors >= 2 ? upperBaseY + upperFloorH + 0.04 : upperBaseY + 0.36;
      k.maenianum(balcU, vFromFront(hallFrontDist - balcD / 2), balcY, balcW, balcD, fv > 0 ? 0 : Math.PI);
    }
  }

  // --- 5. Kiln-Mosaic Sagging Gable Roof, Exposed Oak Rafters & Ridge Smoke Monitor ---
  const roofH = Math.max(1.15, Math.min(2.65, hallD * 0.28));
  k.saggingGableRoof(hallCenterU, hallCenterV, hallTopY, hallW, hallD, roofH, {
    roofColor: roofBaseC,
    gableWallColor: upperFloors >= 1 ? upperWallC : stoneFrontC,
    turn: 0,
    sagAmount: Math.min(0.24, roofH * 0.1),
    eaveOverhang,
    segments: hallW > 10 ? 3 : 2,
    antefixes: true,
  });

  // Exposed oak rafter tails (*cantherii*) rhythmically projecting under both eaves
  const nMainRafters = Math.max(3, Math.min(18, Math.round(hallW / 0.92)));
  for (let i = 0; i < nMainRafters; i++) {
    const ru = hallCenterU - hallW / 2 + 0.32 + ((hallW - 0.64) * i) / Math.max(1, nMainRafters - 1);
    for (const sv of [-1, 1]) {
      k.box(ru, hallCenterV + sv * (hallD / 2 + eaveOverhang * 0.42), hallTopY - 0.17, 0.13, eaveOverhang + 0.26, 0.15, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
    }
  }
  // Gable-end protruding oak purlin corbels & horizontal gable tie-beams
  for (const su of [-1, 1]) {
    const gableEndU = hallCenterU + su * (hallW / 2 + eaveOverhang * 0.36);
    for (const [dvFrac, dyFrac] of [[0, 0.92], [-0.28, 0.44], [0.28, 0.44]] as const) {
      k.box(gableEndU, hallCenterV + dvFrac * hallD, hallTopY + dyFrac * roofH - 0.12, eaveOverhang + 0.18, 0.16, 0.18, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
    }
    k.box(hallCenterU + su * (hallW / 2 + 0.04), hallCenterV, hallTopY + 0.02, 0.12, hallD * 0.92, 0.18, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0, true);
  }
  // Timber louvered ridge smoke-ventilator (*fumarola*)
  if (hallW >= 5.2) {
    const monW = Math.min(2.6, hallW * 0.3);
    const monD = Math.min(1.15, hallD * 0.22);
    const monBaseY = hallTopY + roofH * 0.72;
    const monU = hallCenterU + forgeSide * (hallW * 0.12);
    k.box(monU, hallCenterV, monBaseY, monW, monD, 0.56, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
    k.gable(monU, hallCenterV, monBaseY + 0.56, monW + 0.28, monD + 0.28, 0.42, k.pickKilnTile(), TG_SURF.terracottaRoof, TG_ROMAN_PALETTE.agedOak, 0, true);
  }

  // --- 6. Timber Tool Lean-To (Side Shed on Wide Lots; Front Apron Anvil Bay on Narrow Lots) ---
  let leanRidgeTopY = floorY + groundH * 0.72;
  if (hasSideLeanTo && leanW >= 1.6) {
    // Anchor lean-to strictly along the solid backShell so its concealed gable half never crosses open arches
    const leanD = Math.max(1.8, backShellD - 0.32);
    const leanCenterV = backShellV;
    const leanCenterU = hallLeanEdgeU + leanSide * (leanW / 2);
    const leanOuterU = hallLeanEdgeU + leanSide * (leanW - 0.14);
    const leanEaveY = floorY + Math.min(2.52, groundH * 0.72);
    const leanRoofH = Math.max(0.42, Math.min(0.92, leanW * 0.34, hallTopY - leanEaveY - 0.16));
    leanRidgeTopY = leanEaveY + leanRoofH;

    // Herringbone brick floor pad, concealed-ridge sloped pent roof & terracotta wall-flashing roll
    k.box(leanCenterU, leanCenterV, baseY + 0.02, leanW - 0.08, leanD, plinthH + 0.03, mix(brickC, TG_ROMAN_PALETTE.travertineWarm, 0.35), TG_SURF.brickHerringbone, TG_SURF.brickHerringbone);
    k.gable(hallLeanEdgeU, leanCenterV, leanEaveY, leanD + 0.24, (leanW + 0.16) * 2, leanRoofH, mix(roofBaseC, k.pickKilnTile(), 0.45), TG_SURF.terracottaRoof, TG_ROMAN_PALETTE.agedOak, Math.PI / 2);
    k.box(hallLeanEdgeU + leanSide * 0.1, leanCenterV, leanRidgeTopY - 0.06, 0.24, leanD + 0.28, 0.16, shade(roofBaseC, 0.85), TG_SURF.terracottaRoof, undefined, 0, true);

    // Outer oak eaves beam, posts on travertine padstones, tie beams & knee-brace corbels
    const postH = leanEaveY - floorY;
    k.box(leanOuterU, leanCenterV, leanEaveY - 0.16, 0.18, leanD + 0.14, 0.18, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain);
    const nPosts = leanD >= 6.4 ? 4 : leanD >= 3.8 ? 3 : 2;
    for (let i = 0; i < nPosts; i++) {
      const pv = leanCenterV - leanD / 2 + 0.24 + ((leanD - 0.48) * i) / Math.max(1, nPosts - 1);
      k.box(leanOuterU, pv, floorY, 0.32, 0.32, 0.22, quoinC, TG_SURF.travertineAshlar, undefined, 0, true);
      k.box(leanOuterU, pv, floorY + 0.22, 0.18, 0.18, Math.max(0.5, postH - 0.38), TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain);
      k.box(leanCenterU, pv, leanEaveY - 0.16, leanW, 0.14, 0.16, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
      k.box(leanOuterU - leanSide * 0.24, pv, leanEaveY - 0.48, 0.34, 0.12, 0.34, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
    }
    // Exposed oak rafter tails beneath the timber lean-to eaves
    const nLeanRafters = Math.max(3, Math.min(12, Math.round(leanD / 0.78)));
    for (let i = 0; i < nLeanRafters; i++) {
      const rv = leanCenterV - leanD / 2 + 0.2 + ((leanD - 0.4) * i) / Math.max(1, nLeanRafters - 1);
      k.box(leanOuterU + leanSide * 0.14, rv, leanEaveY - 0.1, 0.48, 0.11, 0.13, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
    }

    // Cozy smithy tools inside lean-to: oak anvil stump (*truncus*) & iron anvil (*incus*)
    const anvilU = leanCenterU + leanSide * 0.08;
    const anvilV = leanCenterV + fv * (leanD * 0.18);
    k.cyl(anvilU, anvilV, floorY, 0.28, 0.64, TG_ROMAN_PALETTE.darkTimber, 9, 0.26, TG_SURF.timberGrain, undefined, true);
    k.box(anvilU, anvilV, floorY + 0.64, 0.26, 0.58, 0.24, ironC, undefined, undefined, 0, true);
    k.frustum(anvilU, anvilV + fv * 0.34, floorY + 0.7, 0.18, 0.24, 0.14, 0.06, 0.06, shade(ironC, 1.12), undefined, 0, true);

    // Travertine water quenching trough (*lacus*) with cerulean water & damp moss cushions
    const troughU = leanCenterU - leanSide * (leanW * 0.12);
    const troughV = leanCenterV - fv * (leanD * 0.18);
    k.box(troughU, troughV, floorY, 0.78, 1.12, 0.68, quoinC, TG_SURF.travertineAshlar, undefined, 0, true);
    k.box(troughU, troughV, floorY + 0.56, 0.56, 0.9, 0.14, TG_ROMAN_PALETTE.ceruleanWater, undefined, undefined, 0, true);
    k.mossCushions(troughU, troughV, floorY + 0.68, 0.5, 0.85, 3, 0.16);

    // Wall-mounted oak tool rack, charcoal bunker & oil/water amphora
    const rackU = hallLeanEdgeU + leanSide * 0.24;
    k.box(rackU, leanCenterV, floorY + 1.05, 0.16, Math.min(1.9, leanD * 0.42), 0.88, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0, true);
    k.box(rackU + leanSide * 0.08, leanCenterV, floorY, 0.42, Math.min(1.5, leanD * 0.32), 0.52, coalDarkC, undefined, undefined, 0, true);
    k.cyl(leanOuterU - leanSide * 0.34, leanCenterV + fv * (leanD / 2 - 0.46), floorY, 0.19, 0.66, TG_ROMAN_PALETTE.opusBrick, 8, 0.11, undefined, undefined, true);
  } else {
    const benchU = hallCenterU + leanSide * (hallW * 0.28);
    const benchV = vFromFront(Math.max(0.42, frontMargin * 0.5));
    k.cyl(benchU, benchV, floorY, 0.24, 0.58, TG_ROMAN_PALETTE.darkTimber, 8, 0.22, TG_SURF.timberGrain, undefined, true);
    k.box(benchU, benchV, floorY + 0.58, 0.22, 0.46, 0.2, ironC, undefined, undefined, 0, true);
  }

  // --- 7. Tall Battered Opus Testaceum Forge Flue Stack Emitting Chimney Smoke ---
  const flueBaseW = Math.min(1.82, Math.max(1.05, hallW * 0.22));
  const flueBaseD = Math.min(1.54, Math.max(0.85, rearMargin - 0.22));
  const flueU = hallCenterU + forgeSide * Math.max(0, hallW / 2 - flueBaseW * 0.62);
  const flueV = vFromFront(hallBackDist + flueBaseD * 0.34);

  const hearthBaseH = Math.max(2.1, groundH * 0.72);
  const hoodH = Math.max(1.2, groundH * 0.42);
  const shaftW = flueBaseW * 0.66;
  const shaftD = flueBaseD * 0.68;
  const shaftTopW = shaftW * 0.84;
  const shaftTopD = shaftD * 0.84;
  const shaftStartY = floorY + hearthBaseH + hoodH;
  const flueTargetTopY = hallTopY + roofH + 2.45 + ctx.rng() * 0.85;
  const shaftH = Math.max(2.2, flueTargetTopY - shaftStartY - 0.72);

  // Stage A & B: Peperino fire-box plinth, opus testaceum breast, tapered hood & travertine collar
  k.box(flueU, flueV, baseY, flueBaseW + 0.16, flueBaseD + 0.16, plinthH + 0.32, TG_ROMAN_PALETTE.peperino, TG_SURF.rusticAshlar);
  k.box(flueU, flueV, floorY + 0.32, flueBaseW, flueBaseD, hearthBaseH - 0.32, brickC, TG_SURF.opusTestaceum);
  k.frustum(flueU, flueV, floorY + hearthBaseH, flueBaseW, flueBaseD, hoodH, shaftW, shaftD, brickC, TG_SURF.opusTestaceum);
  k.box(flueU, flueV, shaftStartY - 0.08, shaftW + 0.22, shaftD + 0.22, 0.16, quoinC, TG_SURF.travertineAshlar, undefined, 0, true);

  // Stage C: Battered opus testaceum chimney shaft with iron tie band & travertine drip belt
  k.frustum(flueU, flueV, shaftStartY, shaftW, shaftD, shaftH, shaftTopW, shaftTopD, mix(brickC, sootBrickC, 0.18), TG_SURF.opusTestaceum);
  const midBeltY = shaftStartY + shaftH * 0.56;
  const midW = shaftW + (shaftTopW - shaftW) * 0.56;
  const midD = shaftD + (shaftTopD - shaftD) * 0.56;
  k.box(flueU, flueV, midBeltY, midW + 0.16, midD + 0.16, 0.14, quoinC, TG_SURF.travertineAshlar, undefined, 0, true);
  k.box(flueU, flueV, shaftStartY + shaftH * 0.28, shaftW * 0.96 + 0.08, shaftD * 0.96 + 0.08, 0.09, ironC, undefined, undefined, 0, true);

  // Stage D: Corbeled brick crown, 4-corner smoke vent piers & terracotta pyramidal rain cowl
  const crownY = shaftStartY + shaftH;
  const ventH = 0.36;
  const cowlY = crownY + 0.18 + ventH;
  const cowlH = 0.34;
  k.box(flueU, flueV, crownY, shaftTopW + 0.26, shaftTopD + 0.26, 0.18, sootBrickC, TG_SURF.opusTestaceum);
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      k.box(flueU + su * (shaftTopW * 0.36), flueV + sv * (shaftTopD * 0.36), crownY + 0.18, 0.16, 0.16, ventH, sootBrickC, TG_SURF.opusTestaceum, undefined, 0, true);
    }
  }
  k.pyr(flueU, flueV, cowlY, shaftTopW + 0.34, shaftTopD + 0.34, cowlH, shade(roofBaseC, 0.88), TG_SURF.terracottaRoof);

  const [flueWx, flueWz] = k.at(flueU, flueV);
  const chimneys: [number, number, number][] = [[flueWx, cowlY + cowlH + 0.18, flueWz]];

  // --- 8. Rear Yard Domed Annealing Furnace / Potter's Updraft Kiln (*Fornax*) ---
  const hasRearKiln =
    rearMargin >= 2.1 && hallW >= 5.6 && (isKilnTrade || isAeraria || ctx.rng.chance(0.45));
  if (hasRearKiln) {
    const kilnR = Math.min(0.9, (rearMargin - 0.52) * 0.42);
    const kilnU = hallCenterU + leanSide * Math.min(hallW * 0.3, hallW / 2 - kilnR - 0.22);
    const kilnV = vFromFront(hallBackDist + kilnR + 0.24);
    k.cyl(kilnU, kilnV, floorY, kilnR + 0.08, 0.92, brickC, 12, kilnR, TG_SURF.opusTestaceum, undefined, true);
    k.dome(kilnU, kilnV, floorY + 0.92, kilnR, kilnR * 0.88, mix(brickC, TG_ROMAN_PALETTE.kilnTiles[2], 0.4), 12, TG_SURF.opusTestaceum, true);
    k.cyl(kilnU, kilnV, floorY + 0.92 + kilnR * 0.72, kilnR * 0.24, 0.62, sootBrickC, 8, kilnR * 0.2, TG_SURF.opusTestaceum, undefined, true);
    const [kilnWx, kilnWz] = k.at(kilnU, kilnV);
    chimneys.push([kilnWx, floorY + 0.92 + kilnR * 0.72 + 0.76, kilnWz]);
  }

  // --- 9. Cozy Tiny Glade Climbing Hedera Ivy & Shady Plinth Moss ---
  // Bounded rear-wall ivy centered safely between the forge flue and any rear kiln
  const rearIvyU = hasRearKiln ? hallCenterU : hallCenterU + leanSide * (hallW * 0.22);
  k.climbingIvy(
    rearIvyU,
    vFromFront(hallBackDist + 0.08),
    floorY + 0.18,
    Math.min(4.0, totalWallH * 0.6),
    fv > 0 ? -Math.PI / 2 : Math.PI / 2
  );
  // On wide 2+ storey lots, a second Hedera tendril climbs the upper limewash wall above the timber lean-to
  if (hasSideLeanTo && upperFloors >= 1 && hallTopY - leanRidgeTopY >= 1.6) {
    k.climbingIvy(
      hallLeanEdgeU,
      hallCenterV - fv * (hallD * 0.18),
      leanRidgeTopY + 0.12,
      Math.min(2.6, hallTopY - leanRidgeTopY - 0.35),
      leanSide > 0 ? 0 : Math.PI
    );
  }
  k.mossCushions(
    hallCenterU + leanSide * (hallW * 0.08),
    vFromFront(hallBackDist + 0.24),
    floorY + 0.08,
    Math.min(1.6, hallW * 0.28),
    0.24,
    4,
    0.24
  );

  return { solids: k.out, chimneys };
}

export const VERNACULAR_SHARD_V07: VernacularBlueprint[] = [
  {
    meta: {
      id: "vernacular:rome:v07-fabrica-ferraria-smithy",
      title: "Roman Fabrica Ferraria & Aeraria Urban Smithy",
      latinName: "Fabrica Ferraria et Aeraria",
      category: "vernacular",
      culture: "roman",
      eraSpan: [-200, 476],
      dimensionsM: [12, 13, 10.5],
      materials: [
        "Peperino & Tivoli travertine ashlar",
        "Opus testaceum kiln-fired brick",
        "Sun-baked ochre & apricot limewash intonaco",
        "Aged oak rafters, posts & knee braces",
        "6-swatch Campanian kiln terracotta roof tiles",
        "Forged ironwork & aged bronze",
      ],
      tinyGladeDetails: [
        "Arched peperino-and-travertine street workshop arcade with raised keystones & glowing forge hearth",
        "Tall battered opus testaceum brick forge flue with travertine collars, vent cowl & rising chimney smoke",
        "Timber tool lean-to on travertine padstones sheltering anvil stump, mossy quenching trough & bar stock",
        "Exposed oak rafter tails, gable purlin corbels, timber ridge smoke-monitor & cantilevered maenianum balcony",
        "Sagging 6-swatch kiln-mosaic terracotta gable roof with palmette antefixes & climbing Hedera ivy",
      ],
      historicalSources: [
        "Lanciani, Forma Urbis Romae (FUR), pls. 22, 34, 40 (Subura, Argiletum & Transtiberim artisan insulae)",
        "Platner & Ashby, Topographical Dictionary of Ancient Rome, s.v. Subura, Armilustrium, Transtiberim",
        "LTUR (Lexicon Topographicum Urbis Romae) IV, s.v. Subura & Transtiberim industrial tabernae",
        "Vitruvius, De Architectura II.8 (fire-resistant opus testaceum brick) & IV.2 (oak rafters and eaves)",
        "Claridge, Rome: An Oxford Archaeological Guide (urban brick-and-travertine tabernae & craft workshops)",
        "Pompeii I.6.3 (Officina Verani Hypsaei) & IX.1.25 (Fabrica Ferraria) excavated Roman smithies",
      ],
      districtTag: "Subura / Transtiberim (Regio IV & XIV)",
      audit: {
        passed: true,
        auditedBy: "critic-c12",
        vertexCount: 6727,
        triangleCount: 3231,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Anchored side timber lean-to along solid backShell so its concealed gable half never protrudes into the open front workshop arches; recessed ground-floor Pompeian dado strictly behind the arcade and advanced the interior shadow plane so the dado never bleeds across open smithy arches.",
      },
    },
    cultures: ["roman"],
    matches: (ctx) =>
      ctx.trade === "faber" ||
      ctx.trade === "figulus" ||
      ctx.trade === "smith" ||
      ctx.trade === "potter" ||
      ctx.use === "industrial",
    weight: 4.5,
    build: buildFabricaFerrariaSmithy,
  },
];
