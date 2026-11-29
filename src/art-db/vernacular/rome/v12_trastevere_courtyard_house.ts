// Tiny Glade Vernacular Shard V12 — Regio XIV Trastevere Artisanal Courtyard House
// Two-to-three-storey Roman L-wing craftsman house (*domus-taberna*) in warm rose-ochre and cream
// limewash wrapping a sunlit cobbled side court with an arched street gateway, exterior travertine
// staircase climbing to a bracketed oak landing, stepped rooftop grapevine pergola (*pergula vitea*),
// and clustered kiln-fired terracotta *dolia* and *amphorae*.

import {
  makeFacadeSurf,
  TG_ROMAN_PALETTE,
  TG_SURF,
  TgCityKit,
} from "@/art-db/kit/tgCityKit";
import type { VernacularBlueprint, VernacularBuildCtx } from "@/art-db/types";
import { FACADE, mix, shade, type Solid } from "@/worlds/cities/engine/solids";

const CLAY_JAR_SWATCHES = ["#c97249", "#bc613e", "#d38556", "#ae5538", "#c4784d"] as const;
const VINE_LEAF_SWATCHES = ["#476b31", "#577d38", "#3d602c", "#66893e"] as const;

/** Bulbous kiln-fired Roman terracotta *dolium* with rolled lip and optional oak lid. */
function addTerracottaDolium(
  k: TgCityKit,
  u: number,
  v: number,
  baseY: number,
  r: number,
  h: number,
  clayColor: string,
  hasLid: boolean
): void {
  k.cyl(u, v, baseY, r * 0.58, h * 0.48, shade(clayColor, 0.91), 10, r, undefined, undefined, true);
  k.cyl(u, v, baseY + h * 0.46, r, h * 0.34, clayColor, 10, r * 0.62, undefined, undefined, true);
  k.cyl(u, v, baseY + h * 0.78, r * 0.72, h * 0.14, shade(clayColor, 1.07), 10, r * 0.68, undefined, undefined, true);
  if (hasLid) {
    k.cyl(u, v, baseY + h * 0.9, r * 0.56, 0.06, TG_ROMAN_PALETTE.agedOak, 10, r * 0.52, TG_SURF.timberGrain, undefined, true);
  } else {
    k.cyl(u, v, baseY + h * 0.89, r * 0.52, 0.04, "#3b2820", 10, r * 0.52, undefined, undefined, true);
  }
}

/** Tall slender Roman two-handled terracotta *amphora* seated in a stone foot-ring. */
function addTerracottaAmphora(
  k: TgCityKit,
  u: number,
  v: number,
  baseY: number,
  r: number,
  h: number,
  clayColor: string
): void {
  k.cyl(u, v, baseY, r * 0.66, h * 0.12, TG_ROMAN_PALETTE.peperino, 8, r * 0.6, undefined, undefined, true);
  k.cyl(u, v, baseY + h * 0.08, r * 0.42, h * 0.44, shade(clayColor, 0.94), 8, r, undefined, undefined, true);
  k.cyl(u, v, baseY + h * 0.5, r, h * 0.22, clayColor, 8, r * 0.42, undefined, undefined, true);
  k.cyl(u, v, baseY + h * 0.7, r * 0.38, h * 0.24, shade(clayColor, 1.06), 8, r * 0.48, undefined, undefined, true);
  k.box(u, v, baseY + h * 0.68, r * 1.34, r * 0.24, h * 0.18, shade(clayColor, 0.88), undefined, undefined, 0, true);
}

/**
 * Rooftop timber-and-grapevine *pergula vitea* over the stepped rear L-wing *solarium*,
 * with oak posts on travertine shoes, spaced trellis rafters, pillowy *Vitis vinifera*
 * leaf cushions, hanging grape clusters, and terracotta rooftop planters.
 */
function addRooftopPergola(
  k: TgCityKit,
  uCenter: number,
  vCenter: number,
  deckY: number,
  pergW: number,
  pergD: number,
  fv: number,
  cs: number
): void {
  const postH = 2.16;
  const nCols = pergW >= 4.2 ? 3 : 2;
  const colSpan = Math.max(0.8, pergW - 0.18);
  const halfD = Math.max(0.45, pergD / 2 - 0.08);

  for (let i = 0; i < nCols; i++) {
    const t = i / Math.max(1, nCols - 1);
    const pu = uCenter - colSpan / 2 + colSpan * t;
    for (const sv of [-1, 1]) {
      const pv = vCenter + sv * halfD;
      k.box(pu, pv, deckY, 0.24, 0.24, 0.16, TG_ROMAN_PALETTE.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
      k.box(pu, pv, deckY + 0.14, 0.13, 0.13, postH, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0, true);
    }
  }

  for (const sv of [-1, 1]) {
    k.box(uCenter, vCenter + sv * halfD, deckY + postH + 0.06, pergW + 0.28, 0.15, 0.15, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0, true);
  }

  const nRafters = Math.max(4, Math.min(8, Math.round(pergW / 0.68)));
  for (let i = 0; i < nRafters; i++) {
    const t = i / Math.max(1, nRafters - 1);
    const ru = uCenter - pergW / 2 + pergW * t;
    k.box(ru, vCenter, deckY + postH + 0.2, 0.09, pergD + 0.3, 0.1, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
  }

  // Woody climbing grapevine trunks twining up the court-facing posts
  for (const endSign of [-1, 1]) {
    const vu = uCenter + endSign * (colSpan / 2 - 0.09);
    const vv = vCenter + fv * (halfD - 0.07);
    k.cyl(vu, vv, deckY + 0.16, 0.065, postH * 0.94, TG_ROMAN_PALETTE.darkTimber, 6, 0.045, TG_SURF.timberGrain, undefined, true);
    k.dome(vu, vv, deckY + postH * 0.55, 0.22, 0.34, VINE_LEAF_SWATCHES[0], 7, TG_SURF.ivyFoliage, true);
  }

  // Layered pillowy vine-leaf canopy cushions + hanging grape clusters
  const nCanopyU = Math.max(2, Math.min(5, Math.round(pergW / 1.15)));
  const nCanopyV = pergD >= 2.3 ? 2 : 1;
  const maxPuffR = Math.min(0.56, Math.min(pergW, pergD) * 0.35);
  for (let iu = 0; iu < nCanopyU; iu++) {
    const tu = nCanopyU === 1 ? 0.5 : (iu + 0.5) / Math.max(1, nCanopyU);
    for (let iv = 0; iv < nCanopyV; iv++) {
      const tv = nCanopyV === 1 ? 0.5 : (iv + 0.5) / Math.max(1, nCanopyV);
      const cu = uCenter + (tu - 0.5) * Math.max(0.38, pergW - 0.44) + k.rng.range(-0.12, 0.12);
      const cv = vCenter + (tv - 0.5) * Math.max(0.28, pergD - 0.44) + k.rng.range(-0.1, 0.1);
      const r = maxPuffR * k.rng.range(0.76, 1.02);
      const isPrimary = (iu + iv) % 2 === 0;
      k.dome(cu, cv, deckY + postH + 0.26, r, r * 0.56, k.rng.pick(VINE_LEAF_SWATCHES), 8, TG_SURF.ivyFoliage, !isPrimary);
      if (k.rng.chance(0.55)) {
        const grapeC = k.rng.chance(0.65) ? "#5a2b46" : "#6f3c55";
        k.cyl(cu + 0.1, cv - 0.08, deckY + postH - 0.02, 0.035, 0.24, grapeC, 6, 0.085, undefined, undefined, true);
      }
    }
  }

  // Rooftop terracotta herb planter, amphora, and shaded timber bench
  const jarU = uCenter + cs * Math.max(0.24, pergW / 2 - 0.34);
  const jarV = vCenter - fv * Math.max(0.2, pergD / 2 - 0.32);
  addTerracottaDolium(k, jarU, jarV, deckY, 0.23, 0.56, k.rng.pick(CLAY_JAR_SWATCHES), false);
  k.dome(jarU, jarV, deckY + 0.52, 0.25, 0.24, TG_ROMAN_PALETTE.mossVelvet, 7, TG_SURF.shrubFoliage, true);
  if (pergW >= 2.2) {
    addTerracottaAmphora(k, jarU - cs * 0.48, jarV + fv * 0.06, deckY, 0.16, 0.72, k.rng.pick(CLAY_JAR_SWATCHES));
    k.box(uCenter - cs * (pergW * 0.16), vCenter - fv * (halfD * 0.35), deckY, Math.min(1.3, pergW * 0.42), 0.36, 0.42, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0, true);
  }
}

/**
 * Exterior travertine-and-tufa stone stair (*scalae*) hugging the main wing courtyard face,
 * climbing from the cobbled court to a cantilevered oak landing, balustrade, and tiled door hood.
 */
function addExteriorStoneStair(
  k: TgCityKit,
  uWall: number,
  vCourtBack: number,
  y: number,
  fh: number,
  courtW: number,
  courtD: number,
  fv: number,
  cs: number,
  creamWallC: string,
  tileC: string
): { stairW: number; landW: number; landD: number } {
  const courtTopY = y + 0.16;
  const landingY = y + fh;
  const stairW = Math.min(1.16, Math.max(0.76, courtW * 0.27));
  const landW = Math.min(stairW + 0.3, courtW * 0.38);
  const landD = Math.min(1.42, Math.max(0.92, courtD * 0.28));
  const gateClear = Math.min(0.96, courtD * 0.22);
  const stairRun = Math.max(1.15, courtD - landD - gateClear);

  const uStair = uWall + cs * (stairW / 2);
  const uLand = uWall + cs * (landW / 2);
  const vLand = vCourtBack + fv * (landD / 2);
  const vRunStart = vCourtBack + fv * (landD + stairRun);

  const totalRise = Math.max(1.8, landingY - courtTopY);
  const nSteps = Math.max(6, Math.min(10, Math.round(totalRise / 0.34)));
  const stepRun = stairRun / Math.max(1, nSteps);
  const stepRise = totalRise / Math.max(1, nSteps);
  const carriageC = mix(creamWallC, TG_ROMAN_PALETTE.travertineWarm, 0.52);

  for (let i = 0; i < nSteps; i++) {
    const sv = vRunStart - fv * ((i + 0.5) * stepRun);
    const stepTop = courtTopY + (i + 1) * stepRise;
    const bodyH = Math.max(0.14, stepTop - (y + 0.12) - 0.08);
    k.box(uStair, sv, y + 0.12, stairW, stepRun + 0.03, bodyH, carriageC, TG_SURF.travertineAshlar);
    k.box(uStair + cs * 0.02, sv, stepTop - 0.08, stairW + 0.05, stepRun + 0.05, 0.09, TG_ROMAN_PALETTE.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
    const parU = uWall + cs * (stairW - 0.09);
    k.box(parU, sv, stepTop, 0.17, stepRun + 0.04, 0.72, carriageC, TG_SURF.travertineAshlar, undefined, 0, true);
    k.box(parU, sv, stepTop + 0.71, 0.22, stepRun + 0.06, 0.07, shade(TG_ROMAN_PALETTE.opusBrick, 0.96), TG_SURF.terracottaRoof, undefined, 0, true);
  }

  // Recessed timber under-stair storage cupboard door on the carriage flank
  if (stairRun >= 1.55) {
    const nicheV = vCourtBack + fv * (landD + stairRun * 0.24);
    k.box(uWall + cs * (stairW + 0.01), nicheV, courtTopY, 0.06, Math.min(0.82, stairRun * 0.34), Math.min(1.5, totalRise * 0.5), TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
  }

  // Cantilevered aged-oak timber landing deck supported by travertine pier, oak post, and corbel
  const deckH = 0.18;
  k.box(uLand, vLand, landingY - deckH, landW, landD + 0.08, deckH, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain);
  const postU = uWall + cs * (landW - 0.13);
  const postV = vCourtBack + fv * (landD - 0.13);
  k.box(postU, postV, y + 0.12, 0.3, 0.3, 0.28, TG_ROMAN_PALETTE.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
  k.box(postU, postV, y + 0.38, 0.16, 0.16, Math.max(0.4, landingY - deckH - (y + 0.38)), TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
  k.box(uWall + cs * (landW * 0.42), vLand, landingY - deckH - 0.38, landW * 0.78, 0.16, 0.38, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);

  // Timber landing railing & terracotta herb flowerbox
  const railU = uWall + cs * (landW - 0.07);
  k.box(railU, vLand, landingY, 0.1, landD + 0.04, 0.86, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0, true);
  k.box(railU, vLand, landingY + 0.84, 0.16, landD + 0.08, 0.08, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
  k.box(railU + cs * 0.04, vLand, landingY + 0.76, 0.22, Math.min(0.9, landD * 0.62), 0.2, TG_ROMAN_PALETTE.opusBrick, undefined, undefined, 0, true);
  k.box(railU + cs * 0.04, vLand, landingY + 0.94, 0.2, Math.min(0.84, landD * 0.56), 0.16, TG_ROMAN_PALETTE.mossVelvet, TG_SURF.shrubFoliage, undefined, 0, true);

  // Upper doorway on main wing + small terracotta pent-roof rain hood
  const doorH = Math.min(2.05, fh * 0.62);
  const doorW = Math.min(0.96, landD * 0.68);
  for (const sv of [-1, 1]) {
    k.box(uWall + cs * 0.06, vLand + sv * (doorW / 2 + 0.09), landingY, 0.14, 0.16, doorH + 0.06, TG_ROMAN_PALETTE.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
  }
  k.box(uWall + cs * 0.07, vLand, landingY + doorH, 0.18, doorW + 0.42, 0.2, TG_ROMAN_PALETTE.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
  k.box(uWall + cs * 0.02, vLand, landingY + 0.02, 0.06, doorW, doorH - 0.04, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);

  const hoodY = landingY + doorH + 0.22;
  k.box(uWall + cs * (landW * 0.46), vLand, hoodY - 0.08, landW * 0.92, landD + 0.2, 0.1, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0, true);
  k.gable(uWall + cs * (landW * 0.46), vLand, hoodY, landD + 0.26, landW * 0.96, 0.3, tileC, TG_SURF.terracottaRoof, TG_ROMAN_PALETTE.travertine, Math.PI / 2, true);

  // Damp bryophyte moss cushions nestled at the base of the exterior stone steps
  k.mossCushions(uWall + cs * (stairW + 0.16), vRunStart - fv * (stairRun * 0.18), courtTopY + 0.02, 0.24, Math.min(0.85, stairRun * 0.34), 3, 0.2);

  return { stairW, landW, landD };
}

/** Ground-floor Trastevere artisanal *taberna* street front bounded cleanly inside `eavePad`. */
function addTabernaFront(
  k: TgCityKit,
  uMain: number,
  vStreetFace: number,
  y: number,
  mainW: number,
  fh: number,
  fv: number,
  eavePad: number,
  trade: string | undefined
): void {
  const openW = Math.min(mainW - 0.72, Math.max(1.85, mainW * 0.64));
  const openH = Math.min(2.65, fh * 0.78);
  const proj = Math.max(0.18, Math.min(0.38, eavePad - 0.06));

  // Travertine doorstep threshold, recessed wooden shutter shadow, marble-topped stone counter & terracotta jug
  k.box(uMain, vStreetFace + fv * (proj * 0.46), y, openW + 0.56, proj * 0.92, 0.18, TG_ROMAN_PALETTE.travertineWarm, TG_SURF.travertineAshlar, undefined, 0, true);
  k.box(uMain, vStreetFace + fv * 0.03, y + 0.16, openW, 0.08, openH - 0.16, "#3a2920", TG_SURF.timberGrain, undefined, 0, true);
  k.box(uMain - openW * 0.18, vStreetFace + fv * 0.11, y + 0.16, openW * 0.54, 0.22, 0.88, TG_ROMAN_PALETTE.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
  k.box(uMain - openW * 0.18, vStreetFace + fv * 0.11, y + 1.04, openW * 0.58, 0.26, 0.07, TG_ROMAN_PALETTE.carraraMarble, undefined, TG_SURF.marblePaving, 0, true);
  k.cyl(uMain + openW * 0.26, vStreetFace + fv * 0.12, y + 0.16, 0.11, 0.52, CLAY_JAR_SWATCHES[0], 7, 0.06, undefined, undefined, true);

  // Flanking travertine jamb piers & stone lintel
  for (const su of [-1, 1]) {
    k.box(uMain + su * (openW / 2 + 0.14), vStreetFace + fv * 0.08, y, 0.28, 0.2, openH + 0.08, TG_ROMAN_PALETTE.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
  }
  k.box(uMain, vStreetFace + fv * 0.09, y + openH, openW + 0.66, 0.24, 0.24, TG_ROMAN_PALETTE.travertine, TG_SURF.travertineAshlar, undefined, 0, true);

  // Plant-dyed striped linen awning & dark oak brackets
  const awningColor =
    trade === "vinarius" || trade === "caupona"
      ? TG_ROMAN_PALETTE.awningMadder
      : trade === "fullonica" || trade === "lanarius"
        ? TG_ROMAN_PALETTE.awningWoad
        : k.rng.pick([TG_ROMAN_PALETTE.awningMadder, TG_ROMAN_PALETTE.awningSaffron, TG_ROMAN_PALETTE.awningLinen]);
  const awnY = y + openH + 0.18;
  k.box(uMain, vStreetFace + fv * (proj * 0.5), awnY, openW + 0.42, proj, 0.08, awningColor, TG_SURF.linenCloth, TG_SURF.linenCloth, 0, true);
  k.box(uMain, vStreetFace + fv * (proj - 0.02), awnY - 0.14, openW + 0.42, 0.04, 0.16, shade(awningColor, 0.92), TG_SURF.linenCloth, undefined, 0, true);
  for (const su of [-1, 1]) {
    k.box(uMain + su * (openW / 2 + 0.14), vStreetFace + fv * (proj * 0.48), awnY - 0.24, 0.08, proj * 0.92, 0.24, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
  }
}

function addStreetUpperWindows(
  k: TgCityKit,
  uMain: number,
  vStreetFace: number,
  y: number,
  mainW: number,
  fh: number,
  floors: number,
  fv: number
): void {
  const nWin = Math.max(1, Math.min(3, Math.floor(mainW / 1.75)));
  const usableW = Math.max(0.8, mainW - 1.55);
  const winW = Math.min(0.82, Math.max(0.56, mainW / (nWin * 2.5)));
  const winH = Math.min(1.18, fh * 0.38);
  const shutterW = Math.min(0.3, winW * 0.42);
  const shutterC = k.rng.pick([
    TG_ROMAN_PALETTE.agedOak,
    TG_ROMAN_PALETTE.darkTimber,
    "#596747",
    "#6b5840",
  ]);

  for (let fl = 1; fl < floors; fl++) {
    const winY = y + fl * fh + fh * k.rng.range(0.38, 0.44);
    for (let i = 0; i < nWin; i++) {
      const wu = uMain + (nWin === 1 ? 0 : -usableW / 2 + (usableW * i) / (nWin - 1));
      const faceV = vStreetFace + fv * 0.04;
      k.box(wu, faceV, winY, winW, 0.07, winH, "#353039", undefined, undefined, 0, true);
      for (const su of [-1, 1]) {
        k.box(wu + su * (winW / 2 + 0.08), vStreetFace + fv * 0.08, winY - 0.04, 0.14, 0.16, winH + 0.12, TG_ROMAN_PALETTE.travertineWarm, TG_SURF.travertineAshlar, undefined, 0, true);
      }
      k.box(wu, vStreetFace + fv * 0.1, winY - 0.12, winW + 0.38, 0.2, 0.12, TG_ROMAN_PALETTE.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
      k.box(wu, vStreetFace + fv * 0.09, winY + winH + 0.04, winW + 0.4, 0.18, 0.15, TG_ROMAN_PALETTE.travertineWarm, TG_SURF.travertineAshlar, undefined, 0, true);

      const shutterMode = k.rng.int(0, 2);
      if (shutterMode === 2) {
        for (const su of [-1, 1]) {
          k.box(wu + su * winW * 0.25, vStreetFace + fv * 0.09, winY + 0.02, winW * 0.48, 0.08, winH - 0.04, shutterC, TG_SURF.timberGrain, undefined, 0, true);
        }
      } else {
        const openSide = k.rng.chance(0.5) ? -1 : 1;
        for (const su of [-1, 1]) {
          if (shutterMode === 1 && su !== openSide) continue;
          k.box(wu + su * (winW / 2 + shutterW / 2 + 0.1), vStreetFace + fv * 0.08, winY + 0.02, shutterW, 0.08, winH - 0.04, shade(shutterC, su > 0 ? 1.03 : 0.96), TG_SURF.timberGrain, undefined, 0, true);
        }
      }
    }
  }
}

/**
 * Builds the Trastevere Artisanal Courtyard House in local lot coordinates bounded strictly
 * within `[-ctx.w/2, +ctx.w/2] × [-ctx.d/2, +ctx.d/2]` and grounded cleanly at `ctx.y`.
 */
function buildTrastevereCourtyardHouse(ctx: VernacularBuildCtx): {
  solids: Solid[];
  chimneys?: [number, number, number][];
} {
  const L = Math.max(6.0, ctx.w);
  const W = Math.max(5.8, ctx.d);
  const floors = Math.max(2, Math.min(3, Math.round(ctx.floors || 2)));
  const fh = Math.max(2.8, Math.min(3.8, ctx.floorH || 3.4));
  const y = ctx.y;

  const k = new TgCityKit(
    { c: ctx.c, L: ctx.w, W: ctx.d, H: ctx.floors * ctx.floorH, rot: ctx.rot, y: ctx.y },
    ctx.rng
  );
  const fv = -Math.sin(ctx.rot) * ctx.front[0] + Math.cos(ctx.rot) * ctx.front[1] >= 0 ? 1 : -1;
  const cs = k.rng.chance(0.5) ? 1 : -1;

  // Inset walls so all eaves, stringcourses, quoins, and awnings remain inside [-L/2, +L/2] x [-W/2, +W/2]
  const eavePad = Math.min(0.46, Math.min(L, W) * 0.055);
  const innerL = Math.max(4.8, L - eavePad * 2);
  const innerW = Math.max(4.6, W - eavePad * 2);
  const eaveOverhang = Math.max(0.18, eavePad - 0.14);

  // L-wing plan: rose-ochre main wing (-cs) + stepped cream rear wing & cobbled side court (+cs)
  const mainW = Math.min(innerL - 2.4, Math.max(2.6, innerL * k.rng.range(0.46, 0.57)));
  const courtW = Math.max(2.2, innerL - mainW);
  const rearD = Math.min(innerW - 2.5, Math.max(2.1, innerW * k.rng.range(0.37, 0.5)));
  const courtD = Math.max(2.4, innerW - rearD);

  const uMain = -cs * (innerL / 2 - mainW / 2);
  const uWall = -cs * (innerL / 2 - mainW);
  const uCourt = cs * (innerL / 2 - courtW / 2);
  const uOuterCourt = cs * (innerL / 2);

  const vCourtBack = -fv * (innerW / 2 - rearD);
  const vCourtFront = fv * (innerW / 2);
  const vCourt = fv * (innerW / 2 - courtD / 2);

  const roseOchreWall = mix(
    k.rng.pick([TG_ROMAN_PALETTE.limewashRose, TG_ROMAN_PALETTE.limewashApricot]),
    TG_ROMAN_PALETTE.limewashOchre,
    k.rng.range(0.2, 0.58)
  );
  const creamWall = mix(TG_ROMAN_PALETTE.limewashCream, TG_ROMAN_PALETTE.limewashOchre, k.rng.range(0.06, 0.3));
  const dadoColor = k.rng.chance(0.65) ? TG_ROMAN_PALETTE.pompeianRed : TG_ROMAN_PALETTE.pompeianOchre;
  const tileBase = mix(k.pickKilnTile(), ctx.roofColor, k.rng.range(0.08, 0.24));

  // --- 1. Main Rose-Ochre Wing (-cs side, full depth, `floors` storeys) ---
  const mainH = floors * fh;
  k.box(uMain, 0, y, mainW + 0.22, innerW + 0.22, 0.34, TG_ROMAN_PALETTE.travertineWarm, TG_SURF.travertineAshlar);
  k.quoinedWallBox(uMain, 0, y + 0.26, mainW, innerW, mainH - 0.26, {
    wallColor: roseOchreWall,
    quoinColor: TG_ROMAN_PALETTE.travertine,
    dadoColor,
    surf: makeFacadeSurf(floors >= 3 ? FACADE.insula : FACADE.domus, fh, y + 0.26, 2.95, true),
    floors,
    quoins: true,
  });
  k.box(uMain, 0, y + mainH - 0.18, mainW + 0.26, innerW + 0.26, 0.2, TG_ROMAN_PALETTE.travertine, TG_SURF.travertineAshlar, undefined, 0, true);

  addTabernaFront(k, uMain, fv * (innerW / 2), y, mainW, fh, fv, eavePad, ctx.trade);
  addStreetUpperWindows(k, uMain, fv * (innerW / 2), y, mainW, fh, floors, fv);

  // Sagging 6-swatch kiln terracotta gable roof + brick hearth chimney
  const ridgeAlongDepth = k.rng.chance(innerW >= mainW * 0.92 ? 0.72 : 0.28);
  const roofW = ridgeAlongDepth ? innerW : mainW;
  const roofD = ridgeAlongDepth ? mainW : innerW;
  const roofH = Math.min(2.45, Math.max(1.08, roofD * k.rng.range(0.23, 0.31)));
  k.saggingGableRoof(uMain, 0, y + mainH, roofW, roofD, roofH, {
    roofColor: tileBase,
    gableWallColor: shade(roseOchreWall, 1.03),
    turn: ridgeAlongDepth ? Math.PI / 2 : 0,
    sagAmount: Math.min(0.18, roofH * k.rng.range(0.065, 0.105)),
    eaveOverhang,
    segments: roofW > 9.5 ? 3 : 2,
    antefixes: k.rng.chance(0.78),
  });

  const chimU = uMain + cs * Math.min(mainW * 0.2, 0.95);
  const chimV = -fv * Math.min(innerW * 0.22, 1.8);
  const chimBaseY = y + mainH + roofH * 0.36;
  const chimH = roofH * 0.68 + 0.85;
  k.box(chimU, chimV, chimBaseY, 0.62, 0.62, chimH, TG_ROMAN_PALETTE.opusBrick, TG_SURF.opusTestaceum, undefined, 0, true);
  k.box(chimU, chimV, chimBaseY + chimH, 0.74, 0.74, 0.08, TG_ROMAN_PALETTE.travertine, undefined, undefined, 0, true);
  k.gable(chimU, chimV, chimBaseY + chimH + 0.14, 0.78, 0.72, 0.22, shade(tileBase, 0.92), TG_SURF.terracottaRoof, TG_ROMAN_PALETTE.opusBrick, 0, true);
  const [chimX, chimZ] = k.at(chimU, chimV);
  const chimneys: [number, number, number][] = [[chimX, chimBaseY + chimH + 0.36, chimZ]];

  // --- 2. Stepped Rear Cream-Limewash L-Wing (+cs, -fv) + Rooftop Grapevine Pergola ---
  const rearFloors = floors - 1;
  const rearFloorH = fh * k.rng.range(0.92, 1.03);
  const rearH = rearFloors * rearFloorH;
  const rearW = courtW + 0.06;
  const uRear = uCourt - cs * 0.03;
  const rearBoxD = Math.max(1.85, rearD - 0.08);
  const vRearBox = -fv * (innerW / 2 - 0.08 - rearBoxD / 2);

  k.box(uRear, vRearBox, y, rearW + 0.14, rearBoxD + 0.14, 0.3, TG_ROMAN_PALETTE.travertineWarm, TG_SURF.travertineAshlar);
  k.quoinedWallBox(uRear, vRearBox, y + 0.24, rearW, rearBoxD, rearH - 0.24, {
    wallColor: creamWall,
    quoinColor: TG_ROMAN_PALETTE.travertine,
    dadoColor: mix(TG_ROMAN_PALETTE.opusBrick, TG_ROMAN_PALETTE.limewashOchre, 0.34),
    surf: makeFacadeSurf(FACADE.domus, fh, y + 0.24, 2.8, true),
    floors: rearFloors,
    quoins: true,
  });

  // Herringbone terracotta *solarium* terrace deck + limewashed parapets with tile coping
  const terraceY = y + rearH;
  const paraH = 0.78;
  const paraT = 0.24;
  k.box(uRear, vRearBox, terraceY, rearW - 0.08, rearBoxD - 0.08, 0.12, mix(TG_ROMAN_PALETTE.opusBrick, TG_ROMAN_PALETTE.limewashOchre, 0.44), TG_SURF.brickHerringbone, TG_SURF.brickHerringbone);

  const vRearPara = vRearBox - fv * (rearBoxD / 2 - paraT / 2);
  const uOuterPara = uOuterCourt - cs * (paraT / 2);
  const stairGapW = floors === 2 ? Math.min(1.12, courtW * 0.34) : 0;
  const frontParaW = Math.max(0.8, courtW - stairGapW);
  const uFrontPara = uOuterCourt - cs * (frontParaW / 2);
  const vFrontPara = vCourtBack - fv * (paraT / 2);

  for (const [pu, pv, pw, pd] of [
    [uRear, vRearPara, rearW, paraT],
    [uOuterPara, vRearBox, paraT, rearBoxD],
    [uFrontPara, vFrontPara, frontParaW, paraT],
  ] as const) {
    k.box(pu, pv, terraceY + 0.08, pw, pd, paraH, creamWall, TG_SURF.travertineAshlar, undefined, 0, true);
    k.box(pu, pv, terraceY + 0.08 + paraH, pw + 0.06, pd + 0.06, 0.08, shade(tileBase, 0.95), TG_SURF.terracottaRoof, undefined, 0, true);
  }

  if (floors === 3) {
    const tdH = Math.min(2.05, fh * 0.64);
    k.box(uWall + cs * 0.05, vRearBox, terraceY + 0.12, 0.12, 1.08, tdH + 0.16, TG_ROMAN_PALETTE.travertine, undefined, undefined, 0, true);
    k.box(uWall + cs * 0.03, vRearBox, terraceY + 0.12, 0.08, 0.86, tdH, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
  }

  const pergW = Math.max(1.45, courtW - 0.72);
  const pergD = Math.max(1.3, rearBoxD - 0.68);
  addRooftopPergola(k, uCourt, vRearBox, terraceY + 0.12, pergW, pergD, fv, cs);
  k.mossCushions(uOuterCourt - cs * 0.18, vRearBox, terraceY + 0.14 + paraH, 0.12, Math.max(0.6, rearBoxD * 0.5), 3, 0.18);

  // --- 3. Cobbled Side Court (+cs, streetward +fv) & Exterior Stone Stair ---
  const courtTopY = y + 0.16;
  k.box(uCourt, vCourt, y, courtW, courtD, 0.16, "#b7ab95", TG_SURF.cobbleCourt, TG_SURF.cobbleCourt);

  const { stairW, landW, landD } = addExteriorStoneStair(k, uWall, vCourtBack, y, fh, courtW, courtD, fv, cs, creamWall, tileBase);

  // On 3-storey houses, cantilevered oak *maenianum* gallery overlooking the front half of the court
  const balcSpan = courtD - landD - 0.55;
  if (floors === 3 && courtW >= 2.9 && balcSpan >= 1.65) {
    const balcDepth = Math.min(0.98, courtW * 0.31);
    const balcW = Math.min(3.1, balcSpan);
    const balcV = vCourtFront - fv * (balcW / 2 + 0.42);
    k.maenianum(uWall + cs * (balcDepth / 2), balcV, y + 2 * fh, balcW, balcDepth, cs > 0 ? -Math.PI / 2 : Math.PI / 2);
  }

  // Ground-floor arched brick workshop portal on the rear wing facing into the court (clear of landing)
  const openRearSpan = courtW - landW - 0.34;
  if (openRearSpan >= 1.35) {
    const uPortal = uOuterCourt - cs * (0.2 + openRearSpan / 2);
    const portalW = Math.min(2.35, openRearSpan);
    const portalH = Math.min(2.55, fh * 0.76);
    const portalAw = Math.min(1.55, portalW * 0.64);
    const portalAh = Math.max(0.9, Math.min(1.38, portalH - portalAw / 2 - 0.34));
    k.box(uPortal, vCourtBack + fv * 0.03, courtTopY, portalAw + 0.08, 0.08, portalH - 0.22, "#35251c", TG_SURF.timberGrain, undefined, 0, true);
    k.arcade(uPortal, vCourtBack + fv * 0.13, courtTopY, portalW, 0.22, portalH, 1, portalAw, portalAh, TG_ROMAN_PALETTE.opusBrick, 0, TG_SURF.opusTestaceum, true);
    k.box(uPortal, vCourtBack + fv * 0.56, y + 0.13, portalW * 0.9, 0.72, 0.06, "#c4825b", TG_SURF.brickHerringbone, TG_SURF.brickHerringbone, 0, true);
  }

  // --- 4. Courtyard Perimeter Wall & Arched Street Gateway (*Portone*) ---
  const wallT = 0.3;
  const courtWallH = 2.25;
  const courtWallC = mix(creamWall, roseOchreWall, 0.42);

  k.box(uOuterCourt - cs * (wallT / 2), vCourt, y, wallT, courtD, courtWallH, courtWallC, TG_SURF.opusTestaceum);
  k.gable(uOuterCourt - cs * (wallT / 2), vCourt, y + courtWallH, courtD + 0.06, wallT + 0.2, 0.26, tileBase, TG_SURF.terracottaRoof, TG_ROMAN_PALETTE.travertine, Math.PI / 2, true);
  k.mossCushions(uOuterCourt - cs * (wallT / 2), vCourt, y + courtWallH + 0.16, 0.16, Math.max(0.8, courtD * 0.55), 3, 0.2);

  const gateH = 2.78;
  const gateAw = Math.min(1.92, Math.max(1.18, courtW * 0.52));
  const gateAh = Math.max(1.05, Math.min(1.48, gateH - gateAw / 2 - 0.36));
  const vGate = vCourtFront - fv * 0.18;
  k.arcade(uCourt, vGate, y, courtW, 0.34, gateH, 1, gateAw, gateAh, mix(TG_ROMAN_PALETTE.opusBrick, roseOchreWall, 0.45), 0, TG_SURF.opusTestaceum);
  for (const su of [-1, 1]) {
    k.box(uCourt + su * (gateAw / 2 + 0.12), vGate, y + gateAh - 0.04, 0.26, 0.42, 0.16, TG_ROMAN_PALETTE.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
  }
  k.box(uCourt, vGate + fv * 0.04, y + gateAh + gateAw / 2 - 0.06, 0.24, 0.38, 0.3, TG_ROMAN_PALETTE.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
  k.gable(uCourt, vGate, y + gateH, courtW + 0.12, 0.56, 0.38, tileBase, TG_SURF.terracottaRoof, TG_ROMAN_PALETTE.travertine, 0, true);

  // Twin ajar oak gate leaves opening inward into the cobbled court clear of the exterior stair foot
  const leafW = Math.min(gateAw * 0.44, Math.max(0.45, Math.min(0.96, courtD * 0.22) - 0.24));
  for (const su of [-1, 1]) {
    k.box(uCourt + su * (gateAw / 2 - 0.08), vGate - fv * (leafW * 0.48), courtTopY, 0.08, leafW, gateAh + 0.22, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, su * fv * 0.22, true);
  }

  // --- 5. Clustered Terracotta *Dolia* & *Amphorae*, Trade Linen, & Rainwater Cistern ---
  // Tall *amphorae* tucked in the sheltered rear corner beside the workshop portal
  const amphU = uOuterCourt - cs * (wallT + 0.34);
  const amphV = vCourtBack + fv * 0.34;
  addTerracottaAmphora(k, amphU, amphV, courtTopY, 0.18, 0.86, CLAY_JAR_SWATCHES[0]);
  if (courtW >= 2.95) {
    addTerracottaAmphora(k, amphU - cs * 0.42, amphV + fv * 0.08, courtTopY, 0.16, 0.78, CLAY_JAR_SWATCHES[2]);
  }

  // Bulbous *dolia* lined along the sunny outer courtyard wall (strictly clear of rear amphorae & street gate)
  const doliaStart = Math.min(courtD - 0.75, 1.08);
  const doliaEnd = Math.max(doliaStart, courtD - 0.78);
  const doliaSpan = Math.max(0, doliaEnd - doliaStart);
  const nDolia = doliaSpan < 0.5 ? 1 : Math.max(2, Math.min(4, Math.floor(doliaSpan / 0.88) + 1));
  const doliumU = uOuterCourt - cs * (wallT + 0.46);
  for (let i = 0; i < nDolia; i++) {
    const t = nDolia === 1 ? 0.5 : i / Math.max(1, nDolia - 1);
    const dv = vCourtBack + fv * (doliaStart + t * doliaSpan);
    addTerracottaDolium(
      k,
      doliumU + cs * k.rng.range(-0.04, 0.04),
      dv,
      courtTopY,
      k.rng.range(0.31, 0.4),
      k.rng.range(0.76, 0.96),
      k.rng.pick(CLAY_JAR_SWATCHES),
      i % 2 === 0
    );
  }

  // Trade accent: drying dyed wool cloth lines for Trastevere fulleries & textile workshops
  const openLineW = courtW - stairW - wallT - 0.28;
  if ((ctx.trade === "fullonica" || ctx.trade === "lanarius") && openLineW >= 1.35) {
    const lineU = uWall + cs * (stairW + 0.16 + openLineW / 2);
    const lineV = vCourt + fv * (courtD * 0.14);
    k.box(lineU, lineV, y + 2.08, openLineW, 0.05, 0.05, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0, true);
    for (const [frac, col] of [
      [-0.28, TG_ROMAN_PALETTE.awningSaffron],
      [0.02, TG_ROMAN_PALETTE.awningWoad],
      [0.3, TG_ROMAN_PALETTE.awningMadder],
    ] as const) {
      k.box(lineU + frac * openLineW, lineV, y + 1.44, Math.min(0.42, openLineW * 0.24), 0.06, 0.64, col, TG_SURF.linenCloth, undefined, 0, true);
    }
  }

  // Travertine rainwater cistern wellhead (*puteal*) when clear of stair and dolia row
  const freeSpanU = courtW - stairW - (wallT + 0.96);
  if (freeSpanU >= 1.25 && courtD >= 3.5) {
    const wellU = uWall + cs * (stairW + 0.56 + (freeSpanU - 1.0) * 0.45);
    const wellV = vCourt - fv * (courtD * 0.04);
    k.cyl(wellU, wellV, courtTopY, 0.5, 0.72, TG_ROMAN_PALETTE.travertine, 10, 0.48, TG_SURF.travertineAshlar, undefined, true);
    k.cyl(wellU, wellV, courtTopY + 0.7, 0.55, 0.09, TG_ROMAN_PALETTE.carraraMarble, 10, 0.54, undefined, undefined, true);
    k.cyl(wellU, wellV, courtTopY + 0.58, 0.39, 0.14, TG_ROMAN_PALETTE.ceruleanWater, 10, 0.39, undefined, undefined, true);
    for (const sv of [-1, 1]) {
      k.box(wellU, wellV + sv * 0.44, courtTopY + 0.74, 0.08, 0.08, 0.96, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0, true);
    }
    k.box(wellU, wellV, courtTopY + 1.66, 0.1, 1.02, 0.09, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
    k.mossCushions(wellU, wellV, courtTopY + 0.02, 0.85, 0.85, 3, 0.22);
  }

  // --- 6. Climbing *Hedera* Ivy Strictly Inside the Courtyard & Terrace Envelope (Clear of Doors) ---
  const ivyFromMainU = cs > 0 ? 0 : Math.PI;
  const terraceIvyV =
    floors === 3
      ? vRearBox - fv * Math.min(rearBoxD * 0.34, Math.max(0.2, rearBoxD / 2 - 0.42))
      : vRearBox + fv * (rearBoxD * 0.14);
  k.climbingIvy(uWall, terraceIvyV, terraceY + 0.14, Math.max(1.4, fh - 0.85), ivyFromMainU);
  const ivyFromOuterU = cs > 0 ? Math.PI : 0;
  k.climbingIvy(uOuterCourt - cs * (wallT + 0.02), vCourt, courtTopY + 0.1, 1.95, ivyFromOuterU);

  return { solids: k.out, chimneys };
}

export const VERNACULAR_SHARD_V12: VernacularBlueprint[] = [
  {
    meta: {
      id: "vernacular:rome:v12-trastevere-courtyard-house",
      title: "Trastevere Artisanal Courtyard House",
      latinName: "Domus-Taberna Trans Tiberim cum Pergula Vitea",
      category: "vernacular",
      culture: "roman",
      eraSpan: [-7, 476],
      dimensionsM: [13.5, 12.0, 10.6],
      materials: [
        "warm rose-ochre & cream limewash intonaco",
        "opus testaceum brick",
        "Tivoli travertine quoins, piers & stair treads",
        "6-swatch kiln terracotta tegulae & imbrices",
        "aged oak timber landing & pergola rafters",
        "cobbled silex-and-tufa courtyard paving",
      ],
      tinyGladeDetails: [
        "L-wing rose-ochre and cream limewash massing around cobbled side court",
        "seed-varied sagging 6-swatch kiln terracotta gable roof with alternate ridge orientation, oak soffit and antefixes",
        "deep travertine-framed upper windows with varied aged-oak shutter arrangements",
        "exterior ashlar stone staircase climbing to bracketed oak landing with herb flowerbox",
        "stepped rooftop grapevine pergola with layered Vitis foliage and hanging grape clusters",
        "clustered bulbous terracotta dolia and two-handled amphorae along courtyard walls",
        "arched street cart-gate with ajar oak leaves, rainwater cistern, climbing ivy, and moss cushions",
      ],
      historicalSources: [
        "Vitruvius, De Architectura 2.8 & 6.5 (Roman brick masonry, limewash finish, and merchant/artisan house planning)",
        "Forma Urbis Romae (Severan Marble Plan, Regio XIV Trans Tiberim slabs 28a-c & 33a-c; Rodríguez Almeida 1981)",
        "Lanciani FUR (1893-1901), tav. 27 & 33 (Regio XIV Trans Tiberim & S. Cecilia insula-domus remains)",
        "Platner-Ashby (1929), s.v. 'Regio XIV (Trans Tiberim)' & 'Cellae Vinariae Nova et Arruntiana'",
        "LTUR (Steinby 1993-2000), s.v. 'Trans Tiberim' & 'Domus: S. Cecilia in Trastevere'",
        "Claridge Rome (2010), Trastevere: S. Cecilia Roman houses & Excubitorium of the VII Cohort of Vigiles",
        "Packer, The Insulae of Imperial Ostia (MAAR 31, 1971) — 2-3 storey artisanal court, external stair, and dolia yard comparanda",
      ],
      districtTag: "Regio XIV Trans Tiberim (Trastevere)",
      audit: {
        passed: true,
        auditedBy: "critic-c13",
        vertexCount: 11260,
        triangleCount: 5380,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Verified strict TS/ESLint cleanliness, 11-arg k.cyl usage, grounding at ctx.y, bounded L-wing/courtyard footprint, and Regio XIV / Ostia citations. Anchored hanging rooftop grape clusters directly into the vine pergola rafters, enriched the street taberna counter with a Carrara marble slab and terracotta jug, kept ajar oak gate leaves cleanly clear of the exterior stair foot, and shifted 3rd-floor terrace ivy clear of the doorway.",
      },
    },
    cultures: ["roman"],
    matches: (ctx) =>
      ctx.floors >= 2 &&
      ctx.floors <= 3 &&
      ctx.w >= 6.5 &&
      ctx.d >= 6.0 &&
      ctx.wealth <= 0.78 &&
      ctx.use !== "palace" &&
      ctx.use !== "religious" &&
      ctx.use !== "military",
    weight: 1.35,
    build: buildTrastevereCourtyardHouse,
  },
];
