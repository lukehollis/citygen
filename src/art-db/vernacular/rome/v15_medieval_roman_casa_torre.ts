// Tiny Glade Roman Urban Vernacular Shard v15 — Medieval Roman Casa-Torre
// Fortified baronial brick-and-tufelli tower-house rising from reused imperial marble spolia,
// crowned with stepped travertine machicolations (beccatelli) and an inset sagging terracotta roof,
// approached by an external vaulted stone profferlo stair and warmed by a smoking Roman hearth.

import {
  makeFacadeSurf,
  TG_ROMAN_PALETTE,
  TG_SURF,
  TgCityKit,
} from "@/art-db/kit/tgCityKit";
import type { VernacularBlueprint, VernacularBuildCtx } from "@/art-db/types";
import { cellNoise } from "@/worlds/cities/engine/rng";
import { FACADE, MASONRY, mix, shade, SURF, type Solid, type Surface } from "@/worlds/cities/engine/solids";

interface CasaTorrePalette {
  brickMain: string;
  brickDeep: string;
  tufelli: string;
  travertine: string;
  spoliaMarble: string;
  wingPlaster: string;
  roofTile: string;
  oak: string;
  darkOak: string;
  iron: string;
  recess: string;
  /** opera listata: courses of pale tufelli between the brick (about two towers in five) */
  banded: boolean;
  /** how the tower ends: a battlemented gallery with a roofed watch loggia, bare battlements, or a plain tiled cap */
  crown: "altana" | "merli" | "tetto";
}

function buildCasaTorrePalette(ctx: VernacularBuildCtx, k: TgCityKit): CasaTorrePalette {
  // brick robbed from the ruins and laid again, then centuries of weather: a dusty rose-brown, each house its own,
  // never the orange of a new kiln
  const kiln = mix(
    TG_ROMAN_PALETTE.opusBrick,
    ctx.rng.chance(0.5) ? TG_ROMAN_PALETTE.opusBrickDark : "#c47552",
    0.32
  );
  const brickMain = mix(kiln, ctx.rng.chance(0.5) ? "#9a8068" : "#a88d74", ctx.rng.range(0.36, 0.62));
  const tufelli = mix(TG_ROMAN_PALETTE.anisTufa, ctx.rng.chance(0.5) ? TG_ROMAN_PALETTE.travertineWarm : "#a89c86", ctx.rng.range(0.28, 0.58));
  const crownPick = ctx.rng();
  const baseWall = ctx.wallColor.length > 0 ? ctx.wallColor : TG_ROMAN_PALETTE.limewashOchre;
  const baseRoof = ctx.roofColor.length > 0 ? ctx.roofColor : TG_ROMAN_PALETTE.kilnTiles[2];
  return {
    brickMain,
    brickDeep: shade(brickMain, 0.84),
    tufelli,
    travertine: TG_ROMAN_PALETTE.travertine,
    spoliaMarble: mix(TG_ROMAN_PALETTE.carraraMarble, TG_ROMAN_PALETTE.travertineWarm, 0.26),
    wingPlaster: mix(
      baseWall,
      ctx.rng.pick([TG_ROMAN_PALETTE.limewashCream, TG_ROMAN_PALETTE.limewashOchre, TG_ROMAN_PALETTE.limewashApricot]),
      0.55
    ),
    roofTile: mix(k.pickKilnTile(), baseRoof, 0.3),
    oak: TG_ROMAN_PALETTE.agedOak,
    darkOak: TG_ROMAN_PALETTE.darkTimber,
    iron: "#3a393d",
    recess: "#2f2622",
    banded: ctx.rng.chance(0.42),
    crown: crownPick < 0.3 ? "altana" : crownPick < 0.68 ? "merli" : "tetto",
  };
}

/** Reused imperial marble & travertine spolia plinth (cf. Torre dei Margani & Casa dei Crescenzi). */
function buildSpoliaPlinth(
  k: TgCityKit, u: number, v: number, y: number,
  tw: number, td: number, plinthH: number, uSide: number, fv: number, pal: CasaTorrePalette
): void {
  const lowerH = plinthH * 0.56;
  const upperH = Math.max(0.45, plinthH - lowerH - 0.18);
  const ledgeY = y + plinthH - 0.18;

  // Battered travertine foundation die grounded at y + upper reused marble spolia tier + water-table ledge
  k.frustum(u, v, y, tw + 0.28, td + 0.28, lowerH, tw + 0.14, td + 0.14, shade(pal.travertine, 0.94), TG_SURF.grandAshlar);
  k.box(u, v, y + lowerH, tw + 0.12, td + 0.12, upperH, pal.spoliaMarble, TG_SURF.rusticAshlar);
  k.box(u, v, ledgeY, tw + 0.22, td + 0.22, 0.18, shade(pal.travertine, 1.04), TG_SURF.travertineAshlar, TG_SURF.travertineAshlar);

  // Salvaged imperial marble corner spolia (Carrara, Cipollino, Giallo Antico, Travertine)
  const swatches = [TG_ROMAN_PALETTE.carraraMarble, TG_ROMAN_PALETTE.cipollino, TG_ROMAN_PALETTE.gialloAntico, TG_ROMAN_PALETTE.travertineWarm];
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      k.box(u + su * (tw / 2 - 0.21), v + sv * (td / 2 - 0.12), y + lowerH + 0.04, 0.62, 0.44, Math.min(0.52, upperH * 0.66), k.rng.pick(swatches), TG_SURF.grandAshlar, undefined, 0, true);
    }
  }

  // Embedded carved classical marble entablature fragments on exposed outer & rear spolia faces
  const fragY = y + lowerH + upperH * 0.42;
  k.box(u + uSide * (tw / 2 + 0.08), v, fragY, 0.16, Math.min(1.25, td * 0.36), 0.26, TG_ROMAN_PALETTE.carraraMarble, TG_SURF.travertineAshlar, undefined, 0, true);
  k.box(u, v - fv * (td / 2 + 0.08), fragY, Math.min(1.25, tw * 0.36), 0.16, 0.26, TG_ROMAN_PALETTE.carraraMarble, TG_SURF.travertineAshlar, undefined, 0, true);

  // Bryophyte moss cushions tucked along the damp spolia water-table shelf
  k.mossCushions(u, v + fv * (td / 2 + 0.02), ledgeY + 0.18, Math.max(0.6, tw * 0.55), 0.12, 3, 0.22);
}

/** Banded Roman laterizi brick & Anio tufelli (opera listata) tower shaft with quoins, bifora & shrine. */
function buildBandedTowerShaft(
  k: TgCityKit, u: number, v: number, shaftY: number, shaftH: number,
  tw: number, td: number, fh: number, uSide: number, fv: number, pal: CasaTorrePalette
): void {
  const solariumH = Math.min(3.1, Math.max(2.35, shaftH * 0.22));
  const lowerShaftH = Math.max(3.8, shaftH - solariumH);
  const nBands = Math.max(3, Math.min(6, Math.round(lowerShaftH / 2.2)));
  const bandH = lowerShaftH / Math.max(1, nBands);

  for (let i = 0; i < nBands; i++) {
    const by = shaftY + i * bandH;
    const upperStep = i >= Math.floor(nBands / 2) ? 0.08 : 0;
    const bw = tw - upperStep * 2;
    const bd = td - upperStep * 2;

    if (i % 2 === 1 && pal.banded) {
      k.box(u, v, by, bw, bd, bandH * 0.34, pal.tufelli, TG_SURF.travertineAshlar);
      k.box(u, v, by + bandH * 0.34, bw, bd, bandH * 0.66 + 0.03, shade(pal.brickMain, 0.96 + (i % 3) * 0.03), TG_SURF.opusTestaceum);
    } else {
      k.box(u, v, by, bw, bd, bandH + 0.03, i === 0 ? pal.brickDeep : pal.brickMain, TG_SURF.opusTestaceum);
    }

    if (i === Math.floor(nBands / 2)) {
      k.box(u, v, by - 0.08, tw + 0.14, td + 0.14, 0.16, pal.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
    }
    // Medieval scaffold putlog holes (buche pontaie) above the profferlo canopy zone
    if (i >= 1 && bw >= 2.8) {
      const nHoles = Math.max(2, Math.min(4, Math.floor(bw / 1.15)));
      for (let h = 0; h < nHoles; h++) {
        const hu = u - bw * 0.34 + (bw * 0.68 * h) / Math.max(1, nHoles - 1);
        k.box(hu, v + fv * (bd / 2 + 0.01), by + bandH * 0.58, 0.14, 0.08, 0.14, pal.recess, undefined, undefined, 0, true);
      }
    }
  }

  // Upper habitable watch chamber (FACADE.tower renders slim dusk-glowing lancet slits)
  const upperW = tw - 0.16;
  const upperD = td - 0.16;
  const solY = shaftY + lowerShaftH;
  k.box(u, v, solY, upperW, upperD, solariumH + 0.04, mix(pal.brickMain, pal.tufelli, 0.24), makeFacadeSurf(FACADE.tower, Math.max(2.6, solariumH), solY, 2.25, false));

  // Alternating long-and-short travertine & tufa corner quoins ascending all 4 corners
  const quoinH = 0.62;
  const nQuoins = Math.min(22, Math.max(4, Math.floor((shaftH - 0.25) / quoinH)));
  for (let c = 0; c < nQuoins; c++) {
    const qy = shaftY + 0.08 + c * quoinH;
    const upperStep = qy >= shaftY + lowerShaftH * 0.5 ? 0.08 : 0;
    const bw = tw - upperStep * 2;
    const bd = td - upperStep * 2;
    const qw = c % 2 === 0 ? 0.52 : 0.32;
    const qd = c % 2 === 0 ? 0.32 : 0.52;
    const qc = shade(c % 3 === 0 ? pal.travertine : pal.tufelli, 0.93 + ((c * 5) % 4) * 0.03);
    for (const su of [-1, 1]) {
      for (const sv of [-1, 1]) {
        k.box(u + su * (bw / 2 - qw / 2 + 0.045), v + sv * (bd / 2 - qd / 2 + 0.045), qy, qw, qd, quoinH - 0.06, qc, TG_SURF.travertineAshlar, undefined, 0, true);
      }
    }
  }

  // Defensive vertical arrow slits (feritoie) & forged iron seismic tie bars above the canopy
  const slitY = shaftY + Math.min(lowerShaftH - 2.35, Math.max(3.15, lowerShaftH * 0.42));
  const slitD = slitY >= shaftY + lowerShaftH * 0.5 ? upperD : td;
  for (const su of [-1, 1]) {
    const slitU = u + su * (upperW * 0.24);
    k.box(slitU, v + fv * (slitD / 2 + 0.02), slitY, 0.34, 0.1, 0.88, pal.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
    k.box(slitU, v + fv * (slitD / 2 + 0.04), slitY + 0.08, 0.12, 0.08, 0.7, pal.recess, undefined, undefined, 0, true);
    k.box(u + su * (upperW * 0.33), v + fv * (upperD / 2 + 0.04), solY - 0.36, 0.09, 0.06, 0.62, pal.iron, undefined, undefined, 0, true);
  }

  // Paired Romanesque marble-colonnette bifora window on upper street facade
  const bifY = Math.min(solY - 1.55, Math.max(slitY + 1.1, shaftY + lowerShaftH * 0.66));
  const bifW = Math.min(1.36, upperW * 0.42);
  const bifH = Math.max(0.95, Math.min(1.42, Math.min(fh * 0.46, solY - bifY - 0.28)));
  const bifV = v + fv * (upperD / 2 + 0.03);
  k.box(u, bifV, bifY - 0.1, bifW + 0.34, 0.2, 0.12, pal.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
  k.box(u, bifV - fv * 0.01, bifY, bifW + 0.16, 0.12, bifH + 0.14, pal.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
  k.box(u, bifV + fv * 0.01, bifY + 0.02, bifW - 0.08, 0.12, bifH - 0.06, pal.recess, undefined, undefined, 0, true);
  k.col(u, bifV + fv * 0.02, bifY + 0.02, 0.075, bifH - 0.08, "tuscan", TG_ROMAN_PALETTE.carraraMarble, undefined, true);
  k.box(u, bifV + fv * 0.02, bifY + bifH + 0.1, bifW + 0.26, 0.16, 0.14, pal.brickDeep, TG_SURF.opusTestaceum, undefined, 0, true);
  k.vault(u, bifV + fv * 0.01, bifY + bifH + 0.22, 0.14, bifW + 0.18, 0.22, pal.brickDeep, Math.PI / 2, TG_SURF.opusTestaceum, 8, true);

  // Corner Roman Marian wall shrine (edicola) on the exposed lateral street flank (clear of profferlo)
  const shrineU = u + uSide * (tw / 2 + 0.06);
  const shrineV = v + fv * (td * 0.24);
  const shrineY = shaftY + 1.85;
  k.box(shrineU, shrineV, shrineY, 0.16, 0.48, 0.62, pal.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
  k.box(shrineU + uSide * 0.02, shrineV, shrineY + 0.08, 0.1, 0.28, 0.44, TG_ROMAN_PALETTE.pompeianOchre, undefined, undefined, 0, true);
  k.gable(shrineU + uSide * 0.02, shrineV, shrineY + 0.62, 0.26, 0.58, 0.2, pal.roofTile, TG_SURF.terracottaRoof, pal.travertine, 0, true);
}

/** Stepped travertine machicolations (beccatelli), brick merlons, oak altana & sagging tile roof. */
function buildMachicolationCrown(
  k: TgCityKit, u: number, v: number, corbelY: number,
  tw: number, td: number, machProj: number, pal: CasaTorrePalette
): number {
  const topW = tw - 0.16;
  const topD = td - 0.16;
  const galleryW = topW + machProj * 2;
  const galleryD = topD + machProj * 2;

  if (pal.crown === "tetto") {
    // most towers were never battlemented: a brick cornice and a low tiled cap
    k.box(u, v, corbelY, topW + 0.2, topD + 0.2, 0.18, shade(pal.brickDeep, 1.06), TG_SURF.opusTestaceum);
    const capH = Math.max(0.85, Math.min(1.5, Math.min(topW, topD) * 0.28));
    k.hip(u, v, corbelY + 0.18, topW + 0.4, topD + 0.4, capH, pal.roofTile, TG_SURF.terracottaRoof);
    return corbelY + 0.18 + capH;
  }

  // Recessed murder-hole throat shadow & three-stepped travertine corbel brackets (beccatelli)
  k.box(u, v, corbelY, topW + 0.08, topD + 0.08, 0.66, pal.recess, undefined, undefined, 0, true);
  const nCorbU = Math.max(3, Math.min(7, Math.round(topW / 0.78)));
  const nCorbV = Math.max(3, Math.min(7, Math.round(topD / 0.78)));
  for (let tier = 0; tier < 3; tier++) {
    const ty = corbelY + tier * 0.22;
    const out = machProj * ((tier + 1) / 3);
    const cc = shade(pal.travertine, 0.94 + tier * 0.03);
    for (const sv of [-1, 1]) {
      for (let i = 0; i < nCorbU; i++) {
        const cu = u - topW / 2 + 0.26 + ((topW - 0.52) * i) / Math.max(1, nCorbU - 1);
        k.box(cu, v + sv * (topD / 2 + out * 0.5), ty, 0.2, out + 0.08, 0.22, cc, TG_SURF.travertineAshlar, undefined, 0, true);
      }
    }
    for (const su of [-1, 1]) {
      for (let i = 0; i < nCorbV; i++) {
        const cv = v - topD / 2 + 0.26 + ((topD - 0.52) * i) / Math.max(1, nCorbV - 1);
        k.box(u + su * (topW / 2 + out * 0.5), cv, ty, out + 0.08, 0.2, 0.22, cc, TG_SURF.travertineAshlar, undefined, 0, true);
      }
    }
  }

  // Travertine machicolation belt, oversailing brick ballatoio parapet & herringbone watch deck
  const beltY = corbelY + 0.66;
  const parapetY = beltY + 0.16;
  const parapetH = 0.92;
  const wallT = 0.32;
  k.box(u, v, beltY, galleryW + 0.06, galleryD + 0.06, 0.16, shade(pal.travertine, 1.03), TG_SURF.travertineAshlar);
  k.box(u, v + (galleryD / 2 - wallT / 2), parapetY, galleryW, wallT, parapetH, pal.brickMain, TG_SURF.opusTestaceum);
  k.box(u, v - (galleryD / 2 - wallT / 2), parapetY, galleryW, wallT, parapetH, pal.brickMain, TG_SURF.opusTestaceum);
  k.box(u + (galleryW / 2 - wallT / 2), v, parapetY, wallT, galleryD - wallT * 2, parapetH, pal.brickMain, TG_SURF.opusTestaceum);
  k.box(u - (galleryW / 2 - wallT / 2), v, parapetY, wallT, galleryD - wallT * 2, parapetH, pal.brickMain, TG_SURF.opusTestaceum);
  k.box(u, v, parapetY, galleryW - wallT * 2, galleryD - wallT * 2, 0.24, pal.tufelli, TG_SURF.brickHerringbone);

  // Brick merlons (merli) capped with pale travertine slabs around all 4 sides
  const merlonY = parapetY + parapetH;
  const nMerU = Math.max(3, Math.min(5, Math.round(galleryW / 1.12)));
  const nMerV = Math.max(3, Math.min(5, Math.round(galleryD / 1.12)));
  for (const sv of [-1, 1]) {
    for (let i = 0; i < nMerU; i++) {
      const mu = u - galleryW / 2 + 0.3 + ((galleryW - 0.6) * i) / Math.max(1, nMerU - 1);
      const mv = v + sv * (galleryD / 2 - wallT / 2);
      k.box(mu, mv, merlonY, 0.56, wallT, 0.56, pal.brickDeep, TG_SURF.opusTestaceum, undefined, 0, true);
      k.box(mu, mv, merlonY + 0.56, 0.62, wallT + 0.06, 0.1, pal.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
    }
  }
  for (const su of [-1, 1]) {
    for (let i = 1; i < nMerV - 1; i++) {
      const mv = v - galleryD / 2 + 0.3 + ((galleryD - 0.6) * i) / Math.max(1, nMerV - 1);
      const mu = u + su * (galleryW / 2 - wallT / 2);
      k.box(mu, mv, merlonY, wallT, 0.56, 0.56, pal.brickDeep, TG_SURF.opusTestaceum, undefined, 0, true);
      k.box(mu, mv, merlonY + 0.56, wallT + 0.06, 0.62, 0.1, pal.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
    }
  }

  if (pal.crown === "merli") {
    k.mossCushions(u, v + (galleryD / 2 - wallT / 2), merlonY + 0.02, Math.max(0.5, galleryW * 0.55), 0.08, 2, 0.16);
    return merlonY + 0.66;
  }

  // Recessed timber altana watch-loggia crowned with sagging 6-swatch kiln terracotta roof
  const altW = Math.max(2.0, topW - 0.36);
  const altD = Math.max(2.0, topD - 0.36);
  const altH = 1.48;
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      k.box(u + su * (altW / 2 - 0.12), v + sv * (altD / 2 - 0.12), parapetY + 0.24, 0.22, 0.22, altH, pal.oak, TG_SURF.timberGrain, undefined, 0, true);
    }
  }
  k.box(u, v, parapetY + 0.24, altW - 0.42, altD - 0.42, altH, shade(pal.wingPlaster, 0.9), TG_SURF.opusTestaceum);

  const roofY = parapetY + 0.24 + altH;
  const roofH = Math.max(1.05, Math.min(1.95, Math.min(altW, altD) * 0.42));
  k.saggingGableRoof(u, v, roofY, altW, altD, roofH, {
    roofColor: pal.roofTile,
    gableWallColor: pal.tufelli,
    eaveOverhang: Math.min(0.24, Math.max(0.14, (galleryW - altW) * 0.38)),
    sagAmount: Math.min(0.16, roofH * 0.09),
    segments: 2,
    antefixes: false,
  });

  // Wrought-iron ridge weathervane finial & weathered parapet moss tufts
  const ridgeY = roofY + roofH;
  k.cyl(u, v, ridgeY - 0.05, 0.04, 1.15, pal.iron, 6, 0.025, undefined, undefined, true);
  k.box(u + 0.2, v, ridgeY + 0.72, 0.42, 0.04, 0.22, pal.iron, undefined, undefined, 0, true);
  k.mossCushions(u, v + (galleryD / 2 - wallT / 2), merlonY + 0.02, Math.max(0.5, galleryW * 0.55), 0.08, 2, 0.16);
  k.mossCushions(u - (galleryW / 2 - wallT / 2), v, merlonY + 0.02, 0.08, Math.max(0.5, galleryD * 0.45), 1, 0.15);
  return ridgeY;
}

/** External stone profferlo stair with vaulted sottoscala undercroft, spolia portal & tettoia hood. */
function buildProfferloStair(
  k: TgCityKit, anchorU: number, wallFrontV: number, y: number, landingY: number,
  spanU: number, proffD: number, dirU: number, fv: number, pal: CasaTorrePalette, hood = true
): void {
  const stairV = wallFrontV + fv * (proffD / 2);
  const outerV = wallFrontV + fv * (proffD - 0.09);
  const landU = Math.min(1.42, Math.max(1.02, spanU * 0.39));
  const flightU = Math.max(0.95, spanU - landU);
  const landCenterU = anchorU + dirU * (spanU / 2 - landU / 2);
  const footU = anchorU - dirU * (spanU / 2);
  const landH = Math.max(1.45, landingY - y);

  // Vaulted stone undercroft (arco del profferlo) + dark sottoscala cellar door
  if (landU >= 1.1 && landH >= 1.75) {
    const archW = Math.min(0.76, landU * 0.6);
    const archH = Math.max(0.55, Math.min(landH - archW / 2 - 0.36, landH * 0.56));
    k.arcade(landCenterU, stairV, y, landU, proffD, landH, 1, archW, archH, pal.travertine, 0, TG_SURF.travertineAshlar);
    k.box(landCenterU, wallFrontV + fv * 0.12, y + 0.14, archW * 0.88, 0.1, Math.max(0.95, archH + archW * 0.35), pal.darkOak, TG_SURF.timberGrain, undefined, 0, true);
  } else {
    k.box(landCenterU, stairV, y, landU, proffD, landH, pal.travertine, TG_SURF.travertineAshlar);
  }

  // Landing marble slab & travertine balustrade parapets
  k.box(landCenterU, stairV, landingY - 0.1, landU + 0.08, proffD + 0.06, 0.12, shade(pal.spoliaMarble, 0.96), TG_SURF.travertineAshlar, TG_SURF.marblePaving, 0, true);
  k.box(landCenterU, outerV, landingY, landU, 0.16, 0.82, pal.tufelli, TG_SURF.travertineAshlar, undefined, 0, true);
  k.box(landCenterU, outerV, landingY + 0.82, landU + 0.06, 0.22, 0.09, pal.travertine, undefined, undefined, 0, true);
  k.box(landCenterU + dirU * (landU / 2 - 0.09), stairV, landingY, 0.16, proffD, 0.82, pal.tufelli, TG_SURF.travertineAshlar, undefined, 0, true);

  // Stepped travertine masonry flight grounded at y + stepped outer balustrade
  const nSteps = Math.max(6, Math.min(9, Math.round(landH / 0.27)));
  const stepW = flightU / Math.max(1, nSteps);
  for (let i = 0; i < nSteps; i++) {
    const t = (i + 1) / Math.max(1, nSteps);
    const su = footU + dirU * ((i + 0.5) * stepW);
    const sh = Math.max(0.24, 0.16 + (landH - 0.16) * t);
    k.box(su, stairV, y, stepW + 0.03, proffD, sh, shade(pal.travertine, 0.94 + (i % 2) * 0.04), TG_SURF.travertineAshlar, TG_SURF.travertineAshlar);
    k.box(su, outerV, y + sh, stepW + 0.03, 0.16, 0.74, pal.tufelli, TG_SURF.travertineAshlar, undefined, 0, true);
    k.box(su, outerV, y + sh + 0.74, stepW + 0.04, 0.2, 0.08, shade(pal.travertine, 1.04), undefined, undefined, 0, true);
  }

  // Spolia-framed piano nobile doorway + timber-and-tile tettoia canopy + amphora jar
  const doorW = Math.min(0.92, landU * 0.68);
  const doorH = 1.92;
  const doorV = wallFrontV + fv * 0.05;
  for (const s of [-1, 1]) {
    k.box(landCenterU + s * (doorW / 2 + 0.09), doorV, landingY, 0.18, 0.14, doorH + 0.06, pal.spoliaMarble, TG_SURF.travertineAshlar, undefined, 0, true);
  }
  k.box(landCenterU, doorV + fv * 0.02, landingY + doorH, doorW + 0.44, 0.18, 0.22, pal.spoliaMarble, TG_SURF.grandAshlar, undefined, 0, true);
  k.box(landCenterU, doorV - fv * 0.02, landingY + 0.04, doorW, 0.08, doorH - 0.04, pal.darkOak, TG_SURF.timberGrain, undefined, 0, true);
  k.box(landCenterU, doorV + fv * 0.01, landingY + doorH + 0.22, doorW + 0.36, 0.14, 0.16, pal.brickDeep, TG_SURF.opusTestaceum, undefined, 0, true);

  if (hood) {
    const canopyY = landingY + doorH + 0.32;
    for (const s of [-1, 1]) {
      k.box(landCenterU + s * (landU / 2 - 0.12), outerV, landingY + 0.82, 0.12, 0.12, Math.max(0.45, canopyY - (landingY + 0.82)), pal.oak, TG_SURF.timberGrain, undefined, 0, true);
    }
    k.box(landCenterU, stairV, canopyY, landU + 0.12, proffD + 0.06, 0.1, pal.oak, TG_SURF.timberGrain, undefined, 0, true);
    k.gable(landCenterU, stairV, canopyY + 0.1, landU + 0.16, proffD + 0.08, 0.36, pal.roofTile, TG_SURF.terracottaRoof, pal.oak, 0, true);
  }
  k.cyl(landCenterU - dirU * (landU * 0.34), wallFrontV + fv * 0.28, landingY + 0.02, 0.14, 0.42, TG_ROMAN_PALETTE.opusBrick, 8, 0.09, undefined, undefined, true);
  k.mossCushions(footU + dirU * (flightU * 0.35), outerV, y + landH * 0.42 + 0.82, 0.45, 0.1, 2, 0.15);
}

/** Adjoining medieval Roman palazzetto living wing with spolia arcade, maenianum & sagging tile roof. */
function buildResidentialWing(
  k: TgCityKit, wu: number, wv: number, y: number, ww: number, wd: number,
  wingH: number, wingFloors: number, fh: number, fv: number,
  frontClearance: number, isShop: boolean, pal: CasaTorrePalette
): number {
  const groundH = Math.min(wingH * 0.48, Math.max(2.9, fh * 0.96));
  const upperH = Math.max(2.6, wingH - groundH);
  const frontV = wv + fv * (wd / 2);

  // Ground-floor vaulted tufa body + street-front travertine arcade + reused Corinthian spolia column
  k.box(wu, wv - fv * 0.24, y, ww, Math.max(1.8, wd - 0.48), groundH, shade(pal.tufelli, 0.95), TG_SURF.rusticAshlar);
  const nBays = ww >= 5.2 ? 2 : 1;
  const baySpan = ww / Math.max(1, nBays);
  const archW = Math.max(0.85, Math.min(baySpan * 0.64, (groundH - 0.6) * 1.4));
  const archH = Math.max(0.65, Math.min(groundH - archW / 2 - 0.36, groundH * 0.56));
  k.arcade(wu, frontV - fv * 0.24, y, ww, 0.48, groundH, nBays, archW, archH, pal.travertine, 0, TG_SURF.travertineAshlar);
  k.box(wu, frontV - fv * 0.48, y + 0.14, ww - 0.52, 0.16, groundH - 0.38, pal.recess, undefined, undefined, 0, true);
  if (nBays === 2) {
    k.col(wu, frontV - fv * 0.22, y + 0.16, 0.19, groundH - 0.26, "corinthian", TG_ROMAN_PALETTE.carraraMarble, undefined, true);
  }

  if (isShop && frontClearance >= 0.72) {
    const awnD = Math.min(0.76, frontClearance - 0.14);
    const awnC = k.rng.pick([TG_ROMAN_PALETTE.awningMadder, TG_ROMAN_PALETTE.awningSaffron, TG_ROMAN_PALETTE.awningLinen, TG_ROMAN_PALETTE.awningWoad]);
    k.box(wu, frontV + fv * (awnD / 2), y + groundH - 0.52, ww * 0.78, awnD, 0.1, awnC, TG_SURF.linenCloth, undefined, 0, true);
  }

  // Limewashed quoined upper storeys + cantilevered aged-oak maenianum (clear of ground awning)
  const upperY = y + groundH;
  const upperFloors = Math.max(1, wingFloors - 1);
  k.quoinedWallBox(wu, wv, upperY, ww, wd, upperH, {
    wallColor: pal.wingPlaster,
    quoinColor: pal.travertine,
    surf: makeFacadeSurf(FACADE.townhouse, upperH / upperFloors, upperY, 2.85, false),
    floors: upperFloors,
    quoins: true,
  });
  if (ww >= 2.8 && frontClearance >= 0.76) {
    const balcD = Math.min(0.8, frontClearance - 0.14);
    const balcY = wingFloors >= 3 ? upperY + upperH / upperFloors + 0.06 : upperY + 0.22;
    k.maenianum(wu, frontV + fv * (balcD / 2), balcY, Math.min(ww * 0.64, 3.2), balcD, fv > 0 ? 0 : Math.PI);
  }

  // Sagging 6-swatch kiln terracotta gable roof over the residential wing
  const roofY = upperY + upperH;
  const roofH = Math.max(1.2, Math.min(2.35, wd * 0.3));
  k.saggingGableRoof(wu, wv, roofY, ww, wd, roofH, {
    roofColor: pal.roofTile,
    gableWallColor: pal.wingPlaster,
    eaveOverhang: Math.max(0.14, Math.min(0.24, frontClearance - 0.1)),
    sagAmount: Math.min(0.18, roofH * 0.09),
    segments: ww >= 6.5 ? 3 : 2,
    antefixes: false,
  });
  return roofY + roofH;
}

/** Hooded medieval Roman brick hearth chimney (comignolo a cappuccina) emitting smoke coordinates. */
function buildSmokingHearthChimney(
  k: TgCityKit, chimU: number, chimV: number, roofBaseY: number, stackH: number, pal: CasaTorrePalette
): [number, number, number] {
  const shaftW = 0.64;
  const collarY = roofBaseY + stackH;
  const ventY = collarY + 0.12;
  const ventH = 0.34;
  k.box(chimU, chimV, roofBaseY, shaftW, shaftW, stackH, pal.brickDeep, TG_SURF.opusTestaceum, undefined, 0, true);
  k.box(chimU, chimV, collarY, shaftW + 0.14, shaftW + 0.14, 0.12, pal.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      k.box(chimU + su * 0.22, chimV + sv * 0.22, ventY, 0.13, 0.13, ventH, pal.brickMain, TG_SURF.opusTestaceum, undefined, 0, true);
    }
  }
  k.gable(chimU, chimV, ventY + ventH, shaftW + 0.22, shaftW + 0.22, 0.28, pal.roofTile, TG_SURF.terracottaRoof, pal.travertine, 0, true);
  const [wx, wz] = k.at(chimU, chimV);
  return [wx, ventY + ventH + 0.34, wz];
}

/** Enclosed rear medieval cortile (curtis) on deep lots: tufa wall, cistern wellhead & cypress. */
function buildRearCortile(
  k: TgCityKit, u: number, v: number, y: number, cw: number, cd: number, fv: number, pal: CasaTorrePalette
): void {
  const rearEdgeV = v - fv * (cd / 2 - 0.18);
  k.box(u, rearEdgeV, y, cw, 0.32, 2.05, pal.tufelli, TG_SURF.rusticAshlar, undefined, 0, true);
  k.box(u, rearEdgeV, y + 2.05, cw + 0.04, 0.38, 0.14, pal.roofTile, TG_SURF.terracottaRoof, undefined, 0, true);

  const wellU = u - cw * 0.2;
  k.cyl(wellU, v, y + 0.14, 0.56, 0.84, pal.travertine, 10, 0.52, TG_SURF.travertineAshlar, undefined, true);
  k.ring(wellU, v, y + 0.94, 0.62, 0.62, 0.18, 0.12, shade(pal.spoliaMarble, 0.96), { seg: 12, detail: true });
  k.cyl(wellU, v, y + 0.86, 0.44, 0.14, TG_ROMAN_PALETTE.ceruleanWater, 10, 0.44, undefined, undefined, true);
  for (const s of [-1, 1]) {
    k.box(wellU + s * 0.48, v, y + 0.98, 0.1, 0.1, 1.15, pal.oak, TG_SURF.timberGrain, undefined, 0, true);
  }
  k.box(wellU, v, y + 2.08, 1.14, 0.12, 0.12, pal.oak, TG_SURF.timberGrain, undefined, 0, true);
  if (cw >= 3.2 && cd >= 2.6) {
    k.cypress(u + cw * 0.24, v - fv * 0.15, y + 0.14, Math.min(5.6, cd * 1.75));
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// Which lots carry a tower, and the ordinary house of the abitato that stands on all the others.
// ---------------------------------------------------------------------------------------------------------------------

/** A lot's own number in [0, 1): the same on the same lot whatever was built before it (never the shared stream). */
function lotUnit(ctx: VernacularBuildCtx, salt: number): number {
  return cellNoise(Math.round(ctx.c[0] * 8) + salt * 7919, Math.round(ctx.c[1] * 8) - salt * 104729, salt);
}

/** Smooth noise over the city (cells of `cell` metres), for things that gather in neighbourhoods. */
function quarterNoise(x: number, z: number, cell: number, salt: number): number {
  const gx = x / cell, gz = z / cell;
  const ix = Math.floor(gx), iz = Math.floor(gz);
  const fx = gx - ix, fz = gz - iz;
  const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  const a = cellNoise(ix, iz, salt), b = cellNoise(ix + 1, iz, salt), c = cellNoise(ix, iz + 1, salt), e = cellNoise(ix + 1, iz + 1, salt);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + e) * ux * uz;
}

function fitsMedievalRome(ctx: VernacularBuildCtx): boolean {
  const biome = ctx.districtCtx.biome;
  return ctx.culture === "medieval" && (biome === undefined || biome === "mediterranean") &&
    ctx.use !== "garden" && ctx.use !== "farmland";
}

/**
 * A tower house stands on about one lot in twelve, gathered into the barons' enclaves (the Pierleoni by the Theatre of
 * Marcellus, the Frangipane on the Palatine slope, the Crescenzi at the river): a quarter of towers among rows of
 * ordinary houses, never a tower on every lot.
 */
export function isCasaTorreLot(ctx: VernacularBuildCtx): boolean {
  if (!fitsMedievalRome(ctx) || ctx.year < 1084 || ctx.year >= 1420) return false;
  if (ctx.w < 4.2 || ctx.d < 4.2 || ctx.floors < 2 || ctx.wealth < 0.25 || ctx.use === "slum") return false;
  const enclave = quarterNoise(ctx.c[0], ctx.c[1], 150, 41);
  const share = enclave > 0.68 ? 0.15 : enclave > 0.52 ? 0.02 : 0.004;
  return lotUnit(ctx, 3) < share;
}

const SPOLIA_SHAFTS = [
  TG_ROMAN_PALETTE.carraraMarble, TG_ROMAN_PALETTE.cipollino, "#9d9a95", TG_ROMAN_PALETTE.gialloAntico,
  TG_ROMAN_PALETTE.travertineWarm, "#b9aaa0",
] as const;
const SPOLIA_ORDERS = ["ionic", "corinthian", "tuscan", "corinthian", "ionic"] as const;
const TUFELLI_SURF: Surface = { k: SURF.masonry, s: MASONRY.tufelli, a: 0.22, b: 0.36 };

/**
 * The common house of medieval Rome (domus terrinea, domus solarata): one to three low floors between party walls, of
 * reused brick, tufelli or worn render, with a portico on spolia columns, an outside stair to the upper floor
 * (profferlo) or a shop arch at the street, and a low tiled roof (Krautheimer, Rome: Profile of a City, 312-1308;
 * Hubert, Espace urbain et habitat a Rome du Xe siecle a la fin du XIIIe siecle).
 */
function buildMedievalRowHouse(ctx: VernacularBuildCtx): { solids: Solid[]; chimneys: [number, number, number][]; farHull: Solid[] } {
  const w = Math.max(3.2, ctx.w);
  const d = Math.max(3.4, ctx.d);
  const y = ctx.y;
  const u1 = lotUnit(ctx, 5), u2 = lotUnit(ctx, 6), u3 = lotUnit(ctx, 7), u4 = lotUnit(ctx, 8), u5 = lotUnit(ctx, 9);
  const want = Math.round(ctx.floors || 2);
  const floors = want >= 4 ? 3 : want === 3 ? (u1 < 0.55 ? 2 : 3) : want <= 1 ? 1 : u1 < 0.18 ? 1 : 2;
  const fh = Math.max(2.6, Math.min(3.1, (ctx.floorH || 3.2) * (0.84 + u5 * 0.1)));

  const k = new TgCityKit({ c: ctx.c, L: w, W: d, H: floors * fh, rot: ctx.rot, y }, ctx.rng);
  const fv = -Math.sin(ctx.rot) * ctx.front[0] + Math.cos(ctx.rot) * ctx.front[1] >= 0 ? 1 : -1;
  const faceTurn = fv > 0 ? 0 : Math.PI;
  const pal = buildCasaTorrePalette(ctx, k);

  // the wall: bare tufelli, reused brick, or aged lime render (weighted toward warm lime/tufelli so the Abitato isn't flat orange brick)
  const wallKind: "tufelli" | "brick" | "render" = u2 < 0.38 ? "tufelli" : u2 < 0.54 ? "brick" : "render";
  const tufa = mix(pal.tufelli, u4 < 0.5 ? "#9c9079" : "#b5a68e", 0.25 + u5 * 0.4);
  const baseWall = ctx.wallColor.length > 0 ? ctx.wallColor : "#b9a48a";
  const render = mix(baseWall, k.rng.pick(["#d6c4a4", "#ccb38c", "#dcd0b6", "#c4ab88", "#cfc0a4"]), 0.48 + u4 * 0.34);
  const wall = wallKind === "tufelli" ? tufa : wallKind === "brick" ? pal.brickMain : render;
  const footWall = wallKind === "brick" || (wallKind === "render" && u5 < 0.45) ? pal.brickDeep : shade(tufa, 0.94);
  const footSurf = footWall === pal.brickDeep ? TG_SURF.opusTestaceum : TUFELLI_SURF;
  const trim = u4 < 0.6 ? pal.travertine : shade(pal.tufelli, 1.04);

  // the lot: party walls nearly meet; a wide lot keeps a walled yard beside the house; the street apron takes the stair
  const pad = 0.16;
  const yardW = w > 9.6 ? Math.min(3.6, w - 6.8) : 0;
  const yardSide = u4 < 0.5 ? -1 : 1;
  const bw = w - pad * 2 - yardW;
  const bu = -yardSide * (yardW / 2);
  // (a shallow lot between two lanes is all house: no room for a stair in front of it)
  const shallow = d < 6.4;
  const apron = shallow ? 0.34 : Math.min(1.25, Math.max(0.86, d * 0.11));
  const backPad = shallow ? 0.16 : 0.3;
  const bd = Math.min(d - apron - backPad, Math.max(5.6, Math.min(11.5, d * (0.62 + u2 * 0.3))));
  const vFront = fv * (d / 2 - apron);
  const bv = vFront - fv * (bd / 2);
  const gh = Math.max(2.7, Math.min(3.15, fh * 1.04));
  const upperFloors = floors - 1;
  const upperFh = fh * 0.94;
  const uh = upperFloors * upperFh;
  const upY = y + gh;
  const wallTop = upY + uh;

  const front: "portico" | "profferlo" | "bottega" =
    bw >= 5.3 && bd >= 5.2 && u3 < 0.38 && upperFloors >= 1 ? "portico"
      : upperFloors >= 1 && bw >= 4.5 && apron >= 0.9 && u3 < (ctx.shop ? 0.56 : 0.8) ? "profferlo"
        : "bottega";

  // --- ground floor ---------------------------------------------------------------------------------------------
  let stairSide = 0;
  if (front === "portico") {
    // the upper floors ride over the footway on reused columns or brick arches; the house door is in the shade behind
    const pd = Math.min(1.9, Math.max(1.35, bd * 0.2));
    k.box(bu, bv - fv * (pd / 2), y, bw, bd - pd, gh, shade(footWall, 0.9), footSurf);
    k.box(bu, vFront - fv * (pd / 2), y, bw, pd, 0.12, shade(TG_ROMAN_PALETTE.peperino, 1.05), TG_SURF.travertineAshlar, TG_SURF.cobbleCourt);
    const nBays = bw >= 7.4 ? 3 : 2;
    const baySpan = bw / nBays;
    if (u5 < 0.5) {
      const archW = Math.max(0.9, Math.min(baySpan * 0.68, (gh - 0.6) * 1.4));
      const archH = Math.max(0.65, Math.min(gh - archW / 2 - 0.34, gh * 0.6));
      k.arcade(bu, vFront - fv * 0.27, y, bw, 0.54, gh, nBays, archW, archH, footWall, 0, footSurf);
      for (let i = 1; i < nBays; i++) {
        const cu = bu - bw / 2 + baySpan * i;
        k.col(cu, vFront + fv * 0.06, y + 0.1, 0.16, Math.max(1.2, archH + 0.05), k.rng.pick(SPOLIA_ORDERS), k.rng.pick(SPOLIA_SHAFTS), undefined, true);
      }
    } else {
      // trabeated: mismatched shafts from the ruins, shorter ones made up on a block, under a marble architrave
      const beamH = 0.4;
      for (const s of [-1, 1]) k.box(bu + s * (bw / 2 - 0.27), vFront - fv * 0.27, y, 0.54, 0.54, gh - beamH, footWall, footSurf);
      for (let i = 1; i < nBays; i++) {
        const cu = bu - bw / 2 + baySpan * i;
        const blockH = k.rng.chance(0.5) ? k.rng.range(0.18, 0.46) : 0.1;
        k.box(cu, vFront - fv * 0.27, y, 0.5, 0.5, blockH, shade(pal.spoliaMarble, 0.95), TG_SURF.grandAshlar);
        k.col(cu, vFront - fv * 0.27, y + blockH, 0.2, gh - beamH - blockH, k.rng.pick(SPOLIA_ORDERS), k.rng.pick(SPOLIA_SHAFTS));
      }
      k.box(bu, vFront - fv * 0.27, y + gh - beamH, bw, 0.56, beamH, pal.spoliaMarble, TG_SURF.grandAshlar);
    }
    const doorU = bu + (u1 < 0.5 ? -1 : 1) * bw * 0.22;
    k.romanOpening(doorU, vFront - fv * pd, y + 0.12, 0.96, Math.min(2.0, gh - 0.72), { turn: faceTurn, door: true, arched: u4 < 0.5, frameColor: trim, frameWidth: 0.12 });
    if (ctx.shop) {
      k.box(bu - (doorU - bu), vFront - fv * (pd - 0.32), y + 0.12, Math.min(1.7, bw * 0.3), 0.5, 0.86, shade(footWall, 1.04), footSurf, TG_SURF.marblePaving, 0, true);
    }
  } else {
    k.box(bu, bv, y, bw, bd, gh, footWall, footSurf);
    if (front === "profferlo") {
      // the stair climbs along the front to the door of the upper floor; the cellar door is in the arch under its landing
      stairSide = yardW > 0 ? -yardSide : u1 < 0.5 ? -1 : 1;
      const proffD = Math.min(0.84, apron - 0.08);
      const span = Math.min(bw - 0.5, Math.max(2.6, Math.min(4.4, bw * 0.66)));
      const anchorU = bu + stairSide * (bw / 2 - span / 2 - 0.12);
      buildProfferloStair(k, anchorU, vFront, y, upY + 0.04, span, proffD, stairSide, fv, pal, upperFh * upperFloors >= 3.05);
    } else {
      // a door and, where there is a trade, the wide arch of the bottega with its counter and awning
      const doorSide = u1 < 0.5 ? -1 : 1;
      const doorU = bu + doorSide * (bw / 2 - Math.min(1.25, bw * 0.24));
      k.romanOpening(doorU, vFront, y + 0.1, 0.92, Math.min(2.0, gh - 0.74), { turn: faceTurn, door: true, arched: u4 < 0.6, frameColor: trim, frameWidth: 0.12, relievingColor: pal.brickDeep });
      const shopW = Math.min(2.3, bw - 2.5);
      if (shopW >= 1.3) {
        const shopU = bu - doorSide * (bw / 2 - shopW / 2 - 0.55);
        if (ctx.shop) {
          k.romanOpening(shopU, vFront, y + 0.1, shopW, Math.min(gh - 0.5, shopW / 2 + 1.25), { turn: faceTurn, arched: true, frameColor: trim, frameWidth: 0.16, recessColor: pal.recess });
          k.box(shopU - doorSide * shopW * 0.16, vFront + fv * 0.1, y + 0.1, shopW * 0.62, 0.34, 0.82, shade(footWall, 1.05), footSurf, TG_SURF.marblePaving, 0, true);
          if (apron >= 0.86) {
            const awn = k.rng.pick([TG_ROMAN_PALETTE.awningMadder, TG_ROMAN_PALETTE.awningSaffron, TG_ROMAN_PALETTE.awningLinen, TG_ROMAN_PALETTE.awningWoad]);
            for (const aSide of [-1, 1]) {
              k.box(shopU + aSide * ((shopW + 0.3) * 0.44), vFront + fv * 0.38, y + gh - 0.58, 0.07, 0.72, 0.08, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
            }
            k.gable(shopU, vFront + fv * 0.42, y + gh - 0.54, shopW + 0.5, 0.80, 0.26, awn, TG_SURF.linenCloth, shade(awn, 0.88), 0, true);
          }
        } else {
          k.romanOpening(shopU, vFront, y + 1.25, 0.56, 0.7, { turn: faceTurn, frameColor: trim, frameWidth: 0.1, shutters: u5 < 0.5 ? "closed" : "half" });
        }
      }
    }
  }

  // --- upper floors ---------------------------------------------------------------------------------------------
  if (upperFloors > 0) {
    const upperSurf = wallKind === "render"
      ? makeFacadeSurf(FACADE.townhouse, upperFh, upY, Math.max(2.3, bw / Math.max(2, Math.round(bw / 2.7))), false)
      : wallKind === "brick" ? TG_SURF.opusTestaceum : TUFELLI_SURF;
    k.box(bu, bv, upY, bw, bd, uh, wall, upperSurf);
    if (u4 > 0.45) k.box(bu, bv, upY - 0.08, bw + 0.06, bd + 0.06, 0.14, shade(trim, 0.97), TG_SURF.travertineAshlar, undefined, 0, true);
    if (wallKind !== "render") {
      // bare masonry: few, small openings, a paired one on the first upper floor of a better house
      const nWin = bw >= 6.6 ? 3 : bw >= 4.9 ? 2 : 1;
      for (let f = 0; f < upperFloors; f++) {
        const wy = upY + f * upperFh + 0.92;
        for (let i = 0; i < nWin; i++) {
          const wu = bu - bw / 2 + (bw * (i + 0.5)) / nWin;
          // the stair's landing has the upper door: no window over it on that floor
          if (f === 0 && stairSide !== 0 && (wu - bu) * stairSide > bw * 0.12) continue;
          const paired = f === 0 && i === Math.floor(nWin / 2) && ctx.wealth >= 0.3 && lotUnit(ctx, 11) < 0.45;
          if (paired) {
            for (const s of [-1, 1]) {
              k.romanOpening(wu + s * 0.32, vFront, wy, 0.4, 1.12, { turn: faceTurn, arched: true, frameColor: trim, frameWidth: 0.09, depth: 0.16 });
            }
            k.col(wu, vFront + fv * 0.1, wy, 0.06, 0.86, "tuscan", TG_ROMAN_PALETTE.carraraMarble, undefined, true);
          } else {
            const tall = lotUnit(ctx, 13 + f * 3 + i) < 0.5;
            k.romanOpening(wu, vFront, wy + (tall ? 0 : 0.18), 0.58, tall ? 1.08 : 0.78, {
              turn: faceTurn, arched: tall && u4 < 0.5, frameColor: trim, frameWidth: 0.1, depth: 0.16,
              relievingColor: wallKind === "tufelli" ? pal.brickDeep : undefined,
              shutters: lotUnit(ctx, 17 + f * 5 + i) < 0.4 ? "closed" : lotUnit(ctx, 19 + f * 5 + i) < 0.5 ? "half" : "none",
            });
          }
        }
      }
      // putlog holes left from the scaffold
      const nHoles = Math.max(2, Math.min(4, Math.floor(bw / 1.6)));
      for (let h = 0; h < nHoles; h++) {
        k.box(bu - bw * 0.36 + (bw * 0.72 * h) / Math.max(1, nHoles - 1), vFront + fv * 0.01, upY + uh - 0.62, 0.13, 0.08, 0.13, pal.recess, undefined, undefined, 0, true);
      }
    }
    // Articulate side flanks & rear of medieval row houses with small shuttered windows and timber floor-beam ends
    // so oblique district views (Abitato / Campus Martius) never show blank flat brick boxes.
    const sideWinCount = bd >= 6.8 ? 2 : 1;
    for (const flank of [-1, 1]) {
      const flankU = bu + flank * (bw / 2);
      const flankTurn = flank > 0 ? -Math.PI / 2 : Math.PI / 2;
      for (let f = 0; f < upperFloors; f++) {
        const wy = upY + f * upperFh + 0.96;
        for (let si = 0; si < sideWinCount; si++) {
          const wv = bv - bd * 0.28 + (sideWinCount === 1 ? bd * 0.28 : (si / (sideWinCount - 1)) * bd * 0.56);
          const shut = lotUnit(ctx, 41 + f * 7 + si * 3 + (flank > 0 ? 1 : 0)) < 0.5 ? "closed" : "half";
          k.romanOpening(flankU, wv, wy, 0.50, 0.74, {
            turn: flankTurn,
            frameColor: trim,
            frameWidth: 0.08,
            depth: 0.12,
            shutters: shut,
          });
        }
      }
      // Corner stone quoins on exposed flanks
      for (let q = 0; q < Math.min(4, Math.floor((gh + uh) / 1.4)); q++) {
        k.box(flankU - flank * 0.12, vFront - fv * 0.16, y + 0.4 + q * 1.45, 0.32, 0.36, 0.42, shade(trim, 0.95), TG_SURF.travertineAshlar, undefined, 0, true);
      }
    }
    if (front !== "profferlo" && bw >= 3.4 && apron >= 0.9 && u5 > 0.72) {
      k.maenianum(bu, vFront + fv * 0.36, upY + (upperFloors >= 2 ? upperFh + 0.05 : 0.2), Math.min(bw * 0.6, 3.0), 0.72, faceTurn);
    }
  }

  // --- roof: low, of mixed tile, the ridge along the street (a narrow house may turn its gable to it) -----------------
  const gableToStreet = bw < 5.6 && u2 > 0.6;
  const span = gableToStreet ? bw : bd;
  const roofH = Math.max(0.85, Math.min(1.9, span * 0.2));
  const roofColor = mix(pal.roofTile, "#8f6a52", 0.18 + u5 * 0.3);
  k.saggingGableRoof(bu, bv, wallTop, gableToStreet ? bd : bw, gableToStreet ? bw : bd, roofH, {
    roofColor,
    gableWallColor: wall,
    eaveOverhang: 0.15,
    sagAmount: Math.min(0.16, roofH * 0.1),
    segments: 2,
    antefixes: false,
    turn: gableToStreet ? Math.PI / 2 : 0,
  });

  const chimneys: [number, number, number][] = [];
  if (u1 > 0.42) {
    const stackBaseY = wallTop + 0.1;
    chimneys.push(buildSmokingHearthChimney(k, bu + (u3 < 0.5 ? -1 : 1) * bw * 0.22, bv - fv * bd * 0.16, stackBaseY, roofH + 0.78, pal));
  }

  // --- the yard gate of a wide lot, the court behind a deep one, and what grows on the wall ------------------------
  if (yardW > 0) {
    const yu = yardSide * (w / 2 - pad - yardW / 2);
    k.box(yu, vFront - fv * 0.2, y, yardW, 0.4, 2.3, shade(tufa, 0.96), TUFELLI_SURF);
    k.box(yu, vFront - fv * 0.2, y + 2.3, yardW + 0.04, 0.5, 0.12, pal.roofTile, TG_SURF.terracottaRoof, undefined, 0, true);
    k.romanOpening(yu, vFront, y + 0.1, Math.min(1.5, yardW - 1.0), 1.85, { turn: faceTurn, door: true, arched: true, frameColor: trim, frameWidth: 0.14 });
  }
  const rearD = d - apron - backPad - bd;
  if (rearD >= 2.75 && u3 > 0.55) {
    buildRearCortile(k, bu, vFront - fv * (bd + rearD / 2), y, bw, rearD, fv, pal);
  }
  if (u4 > 0.7 && bw >= 3.6) {
    const ivyU = bu + (stairSide !== 0 ? -stairSide : u1 < 0.5 ? 1 : -1) * (bw / 2 - 0.5);
    k.climbingIvy(ivyU, vFront, y + 0.5, Math.min(4.6, gh + uh * 0.55), fv > 0 ? Math.PI / 2 : -Math.PI / 2);
  }
  if (u5 < 0.5) k.mossCushions(bu, vFront + fv * 0.06, y + 0.3, bw * 0.7, 0.1, 2, 0.15);

  // --- at distance: the same block under the same roof ----------------------------------------------------------
  const [hx, hz] = k.at(bu, bv);
  const farWallSurf = wallKind === "render"
    ? makeFacadeSurf(FACADE.townhouse, upperFloors > 0 ? (gh + uh) / floors : gh, y, 2.9, true)
    : wallKind === "brick" ? TG_SURF.opusTestaceum : TUFELLI_SURF;
  const farHull: Solid[] = [
    { t: "box", x: hx, y, z: hz, w: bw, d: bd, h: gh + uh, rot: ctx.rot, c: wall, surf: farWallSurf, lod: "far" },
    {
      t: "gable", x: hx, y: wallTop, z: hz, w: (gableToStreet ? bd : bw) + 0.3, d: span + 0.3, h: roofH,
      rot: ctx.rot + (gableToStreet ? Math.PI / 2 : 0), c: roofColor, c2: wall, surf: TG_SURF.terracottaRoof, lod: "far",
    },
  ];
  return { solids: k.out, chimneys, farHull };
}

export const VERNACULAR_SHARD_V15: VernacularBlueprint[] = [
  {
    meta: {
      id: "vernacular:rome:v15-medieval-casa-torre",
      title: "Medieval Roman Casa-Torre",
      latinName: "Domus Turrita (Casa-Torre)",
      category: "vernacular",
      culture: "medieval",
      eraSpan: [1084, 1420],
      dimensionsM: [10.2, 10.6, 20.5],
      materials: [
        "Reused imperial Carrara marble & travertine spolia plinth",
        "Banded medieval Roman laterizi brick & squared Anio tufelli (opera listata)",
        "Warm limewashed intonaco plaster (residential palazzetto wing)",
        "6-swatch kiln-fired terracotta coppi roof tiles",
        "Aged oak beams, shutters & wrought-iron seismic tie anchors",
      ],
      tinyGladeDetails: [
        "Battered ancient marble spolia socle with heterogeneous salvaged blocks & carved cornice fragments",
        "Banded brick-and-tufelli tower shaft with travertine quoins, putlog holes, bifora & lateral edicola shrine",
        "Three-stepped travertine corbelled machicolations (beccatelli), brick merlons & inset oak altana sagging tile roof",
        "External stone profferlo stair with vaulted sottoscala undercroft, stepped travertine parapet & tiled tettoia canopy",
        "Adjoining palazzetto wing with spolia-column bottega arcade, cantilevered oak maenianum & hooded smoking comignolo hearth",
        "Bryophyte moss cushions on damp spolia ledges & climbing Hedera ivy up the brick flank",
      ],
      historicalSources: [
        "Richard Krautheimer, Rome: Profile of a City, 312-1308 (Princeton, 1980), ch. 11 ('Towers and Fortresses')",
        "Étienne Hubert, Espace urbain et habitat à Rome du Xe siècle à la fin du XIIIe siècle (CEFR 135, 1990)",
        "Chris Wickham, Medieval Rome: Stability and Crisis of a City, 900-1150 (Oxford, 2015)",
        "Ministero per i Beni Culturali, Torri e case-torri medievali di Roma (1998); comparanda: Torre dei Margani, Torre degli Anguillara, Torre della Scimmia, Casa dei Crescenzi",
        "Rodolfo Lanciani, Forma Urbis Romae (1893-1901) & The Destruction of Ancient Rome (1899)",
        "Amanda Claridge, Rome: An Oxford Archaeological Guide (2nd ed., 2010); E. M. Steinby (ed.), LTUR",
      ],
      districtTag: "Abitato (Parione, Ponte, Regola, Campitelli & Trastevere)",
      audit: {
        passed: true,
        auditedBy: "critic-c14",
        vertexCount: 9200,
        triangleCount: 4540,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Added Romanesque brick discharging arch over bifora, oriented lateral edicola gable outward, relocated buried altana moss onto exposed parapet wall, replaced solid wellhead rim with hollow ring revealing cerulean water, and guarded floor/floorH inputs.",
      },
    },
    cultures: ["medieval"],
    matches: (ctx) => isCasaTorreLot(ctx),
    weight: 1.35,
    build(ctx: VernacularBuildCtx) {
      const w = Math.max(4.2, ctx.w);
      const d = Math.max(4.2, ctx.d);
      const floors = Math.max(2, Math.round(ctx.floors || 3));
      const fh = Math.max(2.6, ctx.floorH || 3.2);
      const baseH = floors * fh;
      const y = ctx.y;

      const k = new TgCityKit({ c: ctx.c, L: w, W: d, H: baseH, rot: ctx.rot, y }, ctx.rng);
      const fv = -Math.sin(ctx.rot) * ctx.front[0] + Math.cos(ctx.rot) * ctx.front[1] >= 0 ? 1 : -1;
      const pal = buildCasaTorrePalette(ctx, k);

      // Street-level cobbled travertine threshold platea grounded cleanly at y
      k.box(0, 0, y, w - 0.1, d - 0.1, 0.16, shade(TG_ROMAN_PALETTE.peperino, 1.08), TG_SURF.travertineAshlar, TG_SURF.cobbleCourt);

      // Strictly bounded lot layout keeping eaves, machicolations, profferlo & ivy inside [-w/2,+w/2] x [-d/2,+d/2]
      const padU = 0.38;
      const padBack = 0.38;
      const frontApron = Math.min(1.48, Math.max(0.88, d * 0.16));
      const machProj = Math.max(0.16, Math.min(0.28, padU - 0.08, padBack - 0.08, frontApron - 0.1));
      const usableW = Math.max(3.2, w - padU * 2);
      const bodyD = Math.max(2.6, d - frontApron - padBack);
      const vFront = fv * (d / 2 - frontApron);
      const hasWing = w >= 6.8;
      const uSide = ctx.rng.chance(0.5) ? -1 : 1;

      const tw = hasWing ? Math.min(5.4, Math.max(3.3, usableW * ctx.rng.range(0.42, 0.5))) : usableW;
      const td = Math.min(bodyD, Math.max(2.8, Math.min(tw * 1.15, 5.8)));
      const tu = hasWing ? uSide * (usableW / 2 - tw / 2) : 0;
      const tv = vFront - fv * (td / 2);

      const plinthH = Math.min(2.5, Math.max(1.78, fh * 0.62));
      // no two the same height: a low family tower beside a tall one
      const towerH = Math.max(baseH + fh * 0.6, Math.min(25.5, Math.max(11.8, baseH * (1.12 + lotUnit(ctx, 21) * 0.75) + ctx.rng.range(0.6, 2.0))));
      const shaftH = Math.max(6.2, towerH - plinthH);

      // 1. Reused imperial marble spolia plinth & banded brick-and-tufelli tower shaft
      buildSpoliaPlinth(k, tu, tv, y, tw, td, plinthH, uSide, fv, pal);
      buildBandedTowerShaft(k, tu, tv, y + plinthH, shaftH, tw, td, fh, uSide, fv, pal);

      // 2. Corbelled travertine machicolations, brick merlons & inset sagging tile roof
      const towerRidgeY = buildMachicolationCrown(k, tu, tv, y + towerH, tw, td, machProj, pal);

      // 3. External stone profferlo stair rising inside frontApron to the tower's piano nobile
      const proffD = Math.min(0.84, frontApron - 0.1);
      const stairSpan = Math.min(tw - 0.14, Math.max(2.35, tw * 0.88));
      const landingY = y + Math.min(2.6, Math.max(1.88, plinthH + 0.12));
      const stairDir = hasWing ? uSide : ctx.rng.chance(0.5) ? 1 : -1;
      buildProfferloStair(k, tu, vFront, y, landingY, stairSpan, proffD, stairDir, fv, pal);

      // 4. Adjoining residential palazzetto wing + smoking Roman hearth chimney + climbing Hedera ivy
      const chimneys: [number, number, number][] = [];
      let builtDepthMax = td;
      let wingFar: { u: number; v: number; w: number; d: number; h: number } | null = null;
      if (hasWing) {
        const ww = Math.max(2.5, usableW - tw + 0.18);
        const wingRecess = 0.18;
        const wd = Math.min(Math.max(2.4, bodyD - wingRecess), Math.max(td, 6.8));
        const wu = -uSide * (usableW / 2 - ww / 2);
        const wv = vFront - fv * (wingRecess + wd / 2);
        const wingFloors = Math.max(2, Math.min(3, floors));
        const wingH = Math.max(5.8, Math.min(towerH - 3.6, wingFloors * (fh * 0.92)));
        builtDepthMax = Math.max(td, wd + wingRecess);

        const wingRidgeY = buildResidentialWing(k, wu, wv, y, ww, wd, wingH, wingFloors, fh, fv, frontApron + wingRecess, ctx.shop, pal);
        wingFar = { u: wu, v: wv, w: ww, d: wd, h: wingH };
        const stackBaseY = y + wingH + 0.1;
        chimneys.push(
          buildSmokingHearthChimney(k, wu - uSide * Math.min(0.65, ww * 0.18), wv - fv * Math.min(0.45, wd * 0.16), stackBaseY, Math.max(1.5, wingRidgeY - stackBaseY + 0.82), pal)
        );
        const ivyU = Math.max(-(w / 2 - 1.05), Math.min(w / 2 - 1.05, tu - uSide * (tw / 2 - 0.18)));
        k.climbingIvy(ivyU, vFront, y + plinthH * 0.62, Math.min(5.2, shaftH * 0.45), fv > 0 ? Math.PI / 2 : -Math.PI / 2);
      } else {
        if (pal.crown === "altana") {
          const stackBaseY = y + towerH + 1.05;
          chimneys.push(
            buildSmokingHearthChimney(k, tu - stairDir * Math.min(0.6, tw * 0.18), tv - fv * Math.min(0.48, td * 0.18), stackBaseY, Math.max(1.4, towerRidgeY - stackBaseY + 0.62), pal)
          );
        }
        const ivyU = Math.max(-(w / 2 - 1.05), Math.min(w / 2 - 1.05, tu - stairDir * Math.min(0.55, tw * 0.22)));
        k.climbingIvy(ivyU, vFront, y + plinthH * 0.68, Math.min(4.6, shaftH * 0.42), fv > 0 ? Math.PI / 2 : -Math.PI / 2);
      }

      // 5. Enclosed rear medieval cortile with travertine cistern wellhead & cypress on deep plots
      const rearD = bodyD - builtDepthMax;
      if (rearD >= 2.75) {
        buildRearCortile(k, 0, vFront - fv * (builtDepthMax + rearD / 2), y, usableW, rearD, fv, pal);
      }

      // at distance the shaft still stands over the roofs: a house-sized hull would erase the city's skyline
      const [tx, tz] = k.at(tu, tv);
      const farHull: Solid[] = [
        { t: "box", x: tx, y, z: tz, w: tw, d: td, h: towerH, rot: ctx.rot, c: pal.brickMain, surf: TG_SURF.opusTestaceum, lod: "far" },
      ];
      if (pal.crown !== "tetto") {
        farHull.push({ t: "box", x: tx, y: y + towerH, z: tz, w: tw + machProj * 2, d: td + machProj * 2, h: 1.9, rot: ctx.rot, c: pal.brickDeep, surf: TG_SURF.opusTestaceum, lod: "far" });
      }
      if (pal.crown !== "merli") {
        farHull.push({ t: "hip", x: tx, y: y + towerH + (pal.crown === "altana" ? 2.4 : 0.18), z: tz, w: tw + 0.3, d: td + 0.3, h: 1.2, rot: ctx.rot, c: pal.roofTile, surf: TG_SURF.terracottaRoof, lod: "far" });
      }
      if (wingFar) {
        const [wx, wz] = k.at(wingFar.u, wingFar.v);
        farHull.push(
          { t: "box", x: wx, y, z: wz, w: wingFar.w, d: wingFar.d, h: wingFar.h, rot: ctx.rot, c: pal.wingPlaster, surf: makeFacadeSurf(FACADE.townhouse, fh * 0.92, y, 2.85, true), lod: "far" },
          { t: "gable", x: wx, y: y + wingFar.h, z: wz, w: wingFar.w + 0.3, d: wingFar.d + 0.3, h: Math.max(1.2, Math.min(2.35, wingFar.d * 0.3)), rot: ctx.rot, c: pal.roofTile, c2: pal.wingPlaster, surf: TG_SURF.terracottaRoof, lod: "far" },
        );
      }

      return { solids: k.out, chimneys, farHull };
    },
  },
  {
    meta: {
      id: "vernacular:rome:v15-medieval-casa-a-schiera",
      title: "Medieval Roman Row House",
      latinName: "Domus Solarata cum Porticu",
      category: "vernacular",
      culture: "medieval",
      eraSpan: [476, 1420],
      dimensionsM: [6.8, 11.5, 8.6],
      materials: [
        "Reused Roman brick laid again, weathered to a dusty rose-brown",
        "Squared Anio tufelli in small courses",
        "Worn lime render over brick or tufa",
        "Mismatched spolia column shafts and a marble architrave from the ruins",
        "Low roofs of mixed terracotta tile",
      ],
      tinyGladeDetails: [
        "A portico of two or three bays on reused columns of different marbles and orders, shorter shafts made up on a block",
        "An outside stair (profferlo) along the front to the door of the upper floor, the cellar door in the arch under its landing",
        "A shop arch with its counter and awning where the lot has a trade",
        "Few small windows in bare masonry, a paired one on the first upper floor of a better house, putlog holes under the eaves",
        "A hooded hearth chimney, a yard gate on a wide lot, a walled court with a well behind a deep one",
      ],
      historicalSources: [
        "Richard Krautheimer, Rome: Profile of a City, 312-1308 (Princeton, 1980), ch. 12",
        "Etienne Hubert, Espace urbain et habitat a Rome du Xe siecle a la fin du XIIIe siecle (CEFR 135, 1990)",
        "Chris Wickham, Medieval Rome: Stability and Crisis of a City, 900-1150 (Oxford, 2015)",
        "Riccardo Santangeli Valenzani, Edilizia residenziale in Italia nell'altomedioevo (2011): the Carolingian houses of the Forum of Nerva",
      ],
      districtTag: "Abitato (Parione, Ponte, Regola, Campitelli & Trastevere)",
    },
    cultures: ["medieval"],
    matches: (ctx) => fitsMedievalRome(ctx) && ctx.w >= 3.2 && ctx.d >= 3.4 && !isCasaTorreLot(ctx),
    weight: 1,
    build: buildMedievalRowHouse,
  },
];
