// Central Tiny Glade Art Database — Roman Urban Vernacular Shard V10
// Neighborhood Balnea Meritoria Street Bathhouse (Balnea Privata / Meritoria)
// Grounded in Vitruvius De Architectura 5.10, Notitia Urbis Romae Regio XIV,
// Lanciani FUR / Severan Forma Urbis Romae fr. 25a/37/41, Platner-Ashby, LTUR I, & Claridge Rome.

import {
  makeFacadeSurf,
  TG_ROMAN_PALETTE,
  TG_SURF,
  TgCityKit,
} from "@/art-db/kit/tgCityKit";
import type { VernacularBlueprint, VernacularBuildCtx } from "@/art-db/types";
import { FACADE, mix, shade, type Solid } from "@/worlds/cities/engine/solids";

interface BathLayout {
  L: number;
  W: number;
  halfU: number;
  halfV: number;
  fv: 1 | -1;
  side: 1 | -1;
  baseY: number;
  plinthH: number;
  plinthY: number;
  courtD: number;
  porticoD: number;
  porticoH: number;
  rotR: number;
  rotU: number;
  rotV: number;
  rotRearS: number;
  drumH: number;
  domeH: number;
  tepU: number;
  tepV: number;
  tepW: number;
  tepD: number;
  tepFrontS: number;
  tepWallH: number;
  vaultH: number;
  praefD: number;
  wallColor: string;
  brickColor: string;
  travertine: string;
  marble: string;
  tileBase: string;
  dadoColor: string;
  awningColor: string;
}

function buildPlinthAndForecourt(k: TgCityKit, lay: BathLayout, ctx: VernacularBuildCtx): void {
  const {
    L, W, halfU, halfV, fv, side, baseY, plinthH, plinthY, courtD, porticoD, porticoH,
    travertine, marble, tileBase, dadoColor, awningColor,
  } = lay;

  // Two-stepped travertine site plinth grounding the bathhouse cleanly on sloped Roman terrain
  k.box(0, 0, baseY, L - 0.14, W - 0.14, plinthH * 0.5, shade(travertine, 0.9), TG_SURF.rusticAshlar, TG_SURF.cobbleCourt);
  k.box(0, 0, baseY + plinthH * 0.5, L - 0.28, W - 0.28, plinthH * 0.5, travertine, TG_SURF.travertineAshlar, TG_SURF.opusSectileSquare);

  // Geometric opus sectile Carrara marble carpet across the forecourt atriolum
  const courtCenterV = fv * (halfV - courtD * 0.5);
  k.box(0, courtCenterV, plinthY - 0.02, Math.max(4, L - 1.1), Math.max(1.8, courtD - 0.36), 0.06, marble, undefined, TG_SURF.opusSectileSquare, 0, true);

  // Broad 2-step Carrara marble street entrance steps centered on the portico threshold
  const stepW = Math.min(3.6, Math.max(2.2, L * 0.26));
  k.box(0, fv * (halfV - 0.22), baseY + 0.04, stepW, 0.42, plinthH * 0.48, shade(marble, 0.96), TG_SURF.travertineAshlar, TG_SURF.marblePaving, 0, true);
  k.box(0, fv * (halfV - 0.4), baseY + plinthH * 0.48, stepW - 0.24, 0.34, plinthH * 0.52, marble, TG_SURF.travertineAshlar, TG_SURF.marblePaving, 0, true);

  // Flanking corner antae piers framing the street portico
  const vCol = fv * (halfV - 0.54);
  const antaU = halfU - 0.42;
  for (const su of [-1, 1]) {
    const au = su * antaU;
    k.box(au, vCol, plinthY, 0.62, 0.62, 0.42, shade(travertine, 0.96), TG_SURF.travertineAshlar);
    k.box(au, vCol, plinthY + 0.42, 0.52, 0.52, porticoH - 0.62, lay.wallColor, TG_SURF.travertineAshlar);
    k.box(au, vCol, plinthY + 0.42, 0.56, 0.56, 0.95, dadoColor, undefined, undefined, 0, true);
    k.box(au, vCol, plinthY + porticoH - 0.2, 0.66, 0.66, 0.2, shade(marble, 0.98), TG_SURF.travertineAshlar, undefined, 0, true);
  }

  // Tuscan or Ionic forecourt colonnade with Pompeian painted lower shaft thirds and wider central entry bay
  const colOrder = ctx.rng.chance(0.55) ? "tuscan" : "ionic";
  const colR = Math.min(0.21, Math.max(0.16, L * 0.015));
  const halfInnerSpan = Math.max(1.8, antaU - 0.6);
  const entryHalf = Math.min(1.45, halfInnerSpan * 0.36);
  const colsPerSide = halfInnerSpan - entryHalf >= 2.8 ? 3 : 2;
  for (const su of [-1, 1]) {
    for (let i = 0; i < colsPerSide; i++) {
      const t = i / Math.max(1, colsPerSide - 1);
      const cu = su * (entryHalf + (halfInnerSpan - entryHalf) * t);
      k.col(cu, vCol, plinthY, colR, porticoH, colOrder, marble, dadoColor);
    }
  }

  // Molded portico entablature: architrave, painted terracotta frieze, and dentil cornice
  const portSpanW = Math.max(4, L - 0.64);
  const entY = plinthY + porticoH;
  k.box(0, vCol, entY, portSpanW, 0.66, 0.24, travertine, TG_SURF.travertineAshlar);
  k.box(0, vCol, entY + 0.24, portSpanW + 0.08, 0.72, 0.2, TG_ROMAN_PALETTE.pompeianOchre, undefined, undefined, 0, true);
  k.box(0, vCol, entY + 0.44, portSpanW + 0.22, 0.84, 0.16, shade(marble, 0.98), TG_SURF.travertineAshlar, undefined, 0, true);

  // Sagging 6-swatch kiln terracotta roof sheltering the street portico gallery
  const roofBaseY = entY + 0.6;
  const vPortRoof = fv * (halfV - porticoD * 0.5 - 0.22);
  k.saggingGableRoof(0, vPortRoof, roofBaseY, Math.max(3.6, portSpanW - 0.22), porticoD, 0.92, {
    roofColor: tileBase,
    gableWallColor: travertine,
    eaveOverhang: 0.16,
    sagAmount: 0.08,
    segments: L >= 15 ? 3 : 2,
    antefixes: true,
  });

  // Central street-facing entrance pediment (fastigium) & painted bathhouse titulus signboard
  const pedW = Math.min(3.5, entryHalf * 2.25);
  const pedD = Math.min(porticoD + 0.18, 1.9);
  const vPed = fv * (halfV - pedD * 0.5 - 0.16);
  k.gable(0, vPed, roofBaseY + 0.06, pedD, pedW, 0.98, shade(tileBase, 0.94), TG_SURF.terracottaRoof, marble, Math.PI / 2);
  // Inscribed marble titulus panel ("BALNEA MERITORIA") proud of the frieze + suspended bronze entrance lamps
  k.box(0, fv * (halfV - 0.16), entY + 0.12, Math.min(2.3, pedW * 0.68), 0.1, 0.4, marble, undefined, undefined, 0, true);
  k.box(0, fv * (halfV - 0.13), entY + 0.18, Math.min(2.0, pedW * 0.58), 0.06, 0.26, TG_ROMAN_PALETTE.pompeianRed, undefined, undefined, 0, true);
  for (const su of [-1, 1]) {
    const lu = su * (entryHalf - 0.08);
    const lv = fv * (halfV - 0.34);
    k.cyl(lu, lv, entY - 0.2, 0.018, 0.22, TG_ROMAN_PALETTE.agedBronze, 6, 0.018, undefined, undefined, true);
    k.cyl(lu, lv, entY - 0.44, 0.09, 0.25, TG_ROMAN_PALETTE.giltBronze, 7, 0.05, undefined, undefined, true);
    k.cyl(lu, lv, entY - 0.38, 0.085, 0.11, "#e8a849", 7, 0.075, undefined, undefined, true);
  }

  // Enclosed opus reticulatum side forecourt walls with terracotta tile coping & inward climbing ivy
  const sideWallD = Math.max(1.2, courtD - 0.52);
  const sideWallV = fv * (halfV - 0.52 - sideWallD * 0.5);
  const sideWallH = Math.max(2.3, porticoH * 0.86);
  for (const su of [-1, 1]) {
    const wu = su * (halfU - 0.26);
    k.box(wu, sideWallV, plinthY, 0.42, sideWallD, sideWallH, lay.wallColor, TG_SURF.opusReticulatum);
    k.box(wu, sideWallV, plinthY + sideWallH, 0.54, sideWallD + 0.08, 0.16, tileBase, TG_SURF.terracottaRoof, TG_SURF.terracottaRoof, 0, true);
  }
  k.climbingIvy(side * (halfU - 0.52), fv * (halfV - courtD * 0.62), plinthY + 0.1, sideWallH * 0.88, side > 0 ? Math.PI : 0);

  // Open sky-lit atriolum basin: circular marble labrum fountain with cerulean water & damp moss cushions
  const openCourtD = Math.max(1.25, courtD - porticoD);
  const vOpen = fv * (halfV - porticoD - openCourtD * 0.52);
  const labrumU = -side * Math.min(0.65, L * 0.045);
  const labrumR = Math.min(0.84, Math.max(0.52, openCourtD * 0.34));
  k.cyl(labrumU, vOpen, plinthY, labrumR + 0.14, 0.16, travertine, 14, labrumR + 0.1, TG_SURF.travertineAshlar, undefined, true);
  k.ring(labrumU, vOpen, plinthY + 0.16, labrumR, labrumR, 0.18, 0.54, marble, {
    seg: 14,
    surf: TG_SURF.travertineAshlar,
    top: TG_SURF.marblePaving,
    detail: true,
  });
  k.cyl(labrumU, vOpen, plinthY + 0.18, Math.max(0.28, labrumR - 0.17), 0.44, TG_ROMAN_PALETTE.ceruleanWater, 12, undefined, undefined, undefined, true);
  k.cyl(labrumU, vOpen, plinthY + 0.45, 0.11, 0.52, TG_ROMAN_PALETTE.agedBronze, 8, 0.08, undefined, undefined, true);
  k.cyl(labrumU, vOpen, plinthY + 0.92, labrumR * 0.42, 0.16, marble, 12, labrumR * 0.24, undefined, TG_SURF.marblePaving, true);
  k.mossCushions(labrumU, vOpen, plinthY + 0.04, labrumR * 2.1, labrumR * 2.1, 4, 0.24);

  // Shaded bather's waiting bench (schola), striped linen awning, & olive-oil amphorae on the tepidarium side
  const benchU = -side * (halfU - 1.05);
  const benchD = Math.min(2.1, Math.max(1.2, openCourtD * 0.78));
  k.box(benchU, vOpen, plinthY, 0.52, benchD, 0.46, travertine, TG_SURF.travertineAshlar, TG_SURF.marblePaving, 0, true);
  for (const dv of [-benchD * 0.44, benchD * 0.44]) {
    k.box(benchU + side * 0.42, vOpen + dv, plinthY, 0.1, 0.1, 2.25, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
  }
  k.box(benchU + side * 0.12, vOpen, plinthY + 2.24, 1.15, benchD + 0.24, 0.08, awningColor, TG_SURF.linenCloth, TG_SURF.linenCloth, 0, true);
  for (let a = 0; a < 2; a++) {
    k.cyl(benchU + side * (0.48 + a * 0.24), vOpen - fv * (benchD * 0.22 - a * 0.32), plinthY, 0.14, 0.62 + a * 0.1, TG_ROMAN_PALETTE.kilnTiles[a + 2], 7, 0.08, undefined, undefined, true);
  }

  // Aged-bronze Hygieia / Fortuna Balnearis votive statuette & slender Mediterranean cypress in opposite court corner
  const shrineU = side * Math.min(halfU - 1.55, Math.max(1.4, Math.abs(lay.rotU) * 0.55));
  k.statue(shrineU, vOpen + fv * 0.12, plinthY, 1.48, TG_ROMAN_PALETTE.agedBronze, false, true);

  const cypU = side * (halfU - 0.95);
  const cypV = fv * (halfV - porticoD - Math.min(openCourtD * 0.46, 1.1));
  if (openCourtD >= 1.45 && Math.abs(cypU - shrineU) >= 0.7) {
    k.cypress(cypU, cypV, plinthY, Math.min(6.2, Math.max(4.6, porticoH * 1.65)));
  }
}

function buildTepidariumWing(k: TgCityKit, lay: BathLayout, ctx: VernacularBuildCtx): void {
  const {
    halfU, fv, side, plinthY, courtD, porticoD, tepU, tepV, tepW, tepD, tepFrontS, tepWallH, vaultH,
    rotU, rotV, rotR, wallColor, brickColor, travertine, marble, tileBase, dadoColor,
  } = lay;

  // Main quoined limewash & Pompeian waterproof opus-signinum dado hall body
  k.quoinedWallBox(tepU, tepV, plinthY, tepW, tepD, tepWallH, {
    wallColor,
    quoinColor: travertine,
    dadoColor,
    surf: makeFacadeSurf(FACADE.domus, ctx.floorH, plinthY, 2.8, true),
    floors: 2,
    quoins: true,
  });

  // Lateral masonry buttress piers along the outer flank resisting barrel-vault thrust
  const nButt = Math.max(2, Math.min(4, Math.floor(tepD / 2.6)));
  const outerButtU = -side * (halfU - 0.16);
  for (let i = 0; i < nButt; i++) {
    const t = (i + 0.5) / nButt - 0.5;
    const bv = tepV + t * (tepD - 1.1);
    k.box(outerButtU, bv, plinthY, 0.24, 0.44, tepWallH * 0.86, brickColor, TG_SURF.opusTestaceum, undefined, 0, true);
    k.frustum(outerButtU, bv, plinthY + tepWallH * 0.86, 0.26, 0.48, 0.34, 0.08, 0.44, tileBase, TG_SURF.terracottaRoof, 0, true);
  }

  // Crowning travertine eave cornice belt & front-to-back semicircular barrel vault (turn = Math.PI/2 swaps w <-> d)
  const corniceY = plinthY + tepWallH;
  k.box(tepU, tepV, corniceY - 0.16, tepW + 0.22, tepD + 0.22, 0.2, shade(travertine, 1.03), TG_SURF.travertineAshlar, undefined, 0, true);
  k.vault(tepU, tepV, corniceY + 0.02, tepD + 0.24, tepW + 0.2, vaultH, mix(tileBase, k.pickKilnTile(), 0.35), Math.PI / 2, TG_SURF.terracottaRoof, 12);

  // Transverse travertine vault-ribs & terracotta ridge imbrex spine
  const nRibs = tepD >= 7.5 ? 3 : 2;
  for (let i = 0; i < nRibs; i++) {
    const t = (i + 1) / (nRibs + 1) - 0.5;
    k.vault(tepU, tepV + t * tepD, corniceY + 0.02, 0.32, tepW + 0.28, vaultH + 0.06, travertine, Math.PI / 2, TG_SURF.travertineAshlar, 10, true);
  }
  k.box(tepU, tepV, corniceY + vaultH - 0.06, 0.34, tepD + 0.28, 0.2, shade(tileBase, 0.86), TG_SURF.terracottaRoof, undefined, 0, true);

  // Sculpted 3-light Diocletian thermal lunette window on the forecourt-facing vault tympanum
  const vLunette = fv * (tepFrontS + 0.04);
  const lunW = Math.min(tepW * 0.62, 3.2);
  const lunH = Math.max(0.75, vaultH * 0.52);
  k.box(tepU, vLunette, corniceY + 0.08, lunW + 0.32, 0.22, 0.16, travertine, TG_SURF.travertineAshlar, undefined, 0, true);
  k.box(tepU, vLunette + fv * 0.02, corniceY + 0.24, lunW, 0.12, lunH, "#2b2934", undefined, undefined, 0, true);
  for (const mSide of [-1, 1]) {
    k.box(tepU + mSide * (lunW * 0.19), vLunette + fv * 0.06, corniceY + 0.22, 0.14, 0.14, lunH + 0.06, marble, undefined, undefined, 0, true);
  }
  k.vault(tepU, vLunette + fv * 0.04, corniceY + 0.24 + lunH * 0.55, 0.24, lunW + 0.34, lunH * 0.52, brickColor, Math.PI / 2, TG_SURF.opusTestaceum, 8, true);

  // Grand arched apodyterium entry portal on the forecourt face of the tepidarium
  const vPortal = fv * (tepFrontS + 0.08);
  const portalW = Math.min(2.6, tepW * 0.56);
  const portalH = Math.min(3.15, tepWallH * 0.68);
  k.arcade(tepU, vPortal, plinthY, portalW, 0.34, portalH, 1, portalW * 0.62, portalH * 0.54, brickColor, 0, TG_SURF.opusTestaceum, true);
  k.box(tepU, vPortal - fv * 0.06, plinthY + 0.08, portalW * 0.56, 0.1, portalH * 0.72, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
  k.box(tepU, vPortal + fv * 0.18, plinthY, portalW + 0.28, 0.36, 0.14, marble, undefined, TG_SURF.marblePaving, 0, true);

  // Optional caretaker's timber maenianum balcony on spacious lots overlooking the open forecourt
  if (tepW >= 5.2 && tepWallH >= 4.7 && courtD - porticoD >= 1.65) {
    k.maenianum(tepU, fv * (tepFrontS + 0.42), plinthY + portalH + 0.18, Math.min(2.8, tepW * 0.52), 0.86, fv > 0 ? 0 : Math.PI);
  }

  // Vaulted brick connecting passage (transitus) bridging the separated tepidarium and caldarium rotunda
  const tepInnerEdge = tepU + side * (tepW * 0.5);
  const rotInnerEdge = rotU - side * (rotR * 0.88);
  const linkU = (tepInnerEdge + rotInnerEdge) * 0.5;
  const linkW = Math.min(2.6, Math.max(1.1, Math.abs(rotInnerEdge - tepInnerEdge) + 0.36));
  const linkD = Math.min(2.8, rotR * 0.92);
  const linkH = Math.max(3.2, tepWallH * 0.76);
  k.box(linkU, rotV, plinthY, linkW, linkD, linkH, brickColor, TG_SURF.opusTestaceum);
  k.gable(linkU, rotV, plinthY + linkH, linkW + 0.16, linkD + 0.24, 0.72, shade(tileBase, 0.92), TG_SURF.terracottaRoof, brickColor);
}

function buildCaldariumRotunda(k: TgCityKit, lay: BathLayout): void {
  const {
    halfU, halfV, fv, side, plinthY, courtD, rotR, rotU, rotV, drumH, domeH,
    brickColor, travertine, marble, tileBase,
  } = lay;

  // Stepped travertine circular podium base & main opus testaceum brick caldarium drum
  k.cyl(rotU, rotV, plinthY, rotR + 0.12, 0.52, travertine, 24, rotR + 0.04, TG_SURF.travertineAshlar);
  k.cyl(rotU, rotV, plinthY + 0.5, rotR, drumH - 0.5, brickColor, 24, undefined, TG_SURF.opusTestaceum);

  // Twin bipedales travertine horizontal bonding bands wrapping the brick drum
  for (const frac of [0.44, 0.84]) {
    k.cyl(rotU, rotV, plinthY + drumH * frac, rotR + 0.09, 0.2, shade(travertine, 0.97), 24, rotR + 0.09, TG_SURF.travertineAshlar, undefined, true);
  }

  // 8 radial engaged brick buttress pilasters with travertine corbel caps
  const nPil = 8;
  for (let i = 0; i < nPil; i++) {
    const ang = (i / nPil) * Math.PI * 2 + Math.PI / 8;
    const pu = rotU + Math.cos(ang) * (rotR + 0.02);
    const pv = rotV + Math.sin(ang) * (rotR + 0.02);
    if (Math.abs(pu) + 0.24 > halfU || Math.abs(pv) + 0.24 > halfV) continue;
    k.box(pu, pv, plinthY + 0.45, 0.26, 0.36, drumH - 0.65, shade(brickColor, 0.94), TG_SURF.opusTestaceum, undefined, ang, true);
    k.box(pu, pv, plinthY + drumH - 0.24, 0.32, 0.44, 0.2, travertine, TG_SURF.travertineAshlar, undefined, ang, true);
  }

  // Recessed clerestory thermal windows with marble sills & brick relieving lintels on curved drum bays
  const winY = plinthY + drumH * 0.54;
  const winH = Math.max(0.85, drumH * 0.24);
  for (let i = 0; i < nPil; i++) {
    const ang = (i / nPil) * Math.PI * 2;
    const wu = rotU + Math.cos(ang) * (rotR - 0.01);
    const wv = rotV + Math.sin(ang) * (rotR - 0.01);
    if (side * Math.cos(ang) < -0.65) continue;
    if (Math.abs(wu) + 0.22 > halfU || Math.abs(wv) + 0.22 > halfV) continue;
    k.box(wu, wv, winY - 0.1, 0.2, 0.86, 0.14, marble, undefined, undefined, ang, true);
    k.box(wu, wv, winY + 0.04, 0.16, 0.64, winH, "#292732", undefined, undefined, ang, true);
    k.box(wu, wv, winY + winH + 0.04, 0.22, 0.82, 0.16, shade(brickColor, 1.08), TG_SURF.opusTestaceum, undefined, ang, true);
  }

  // Projecting travertine drum cornice collar & stepped concrete/weathered-lead caldarium dome
  const drumTopY = plinthY + drumH;
  k.cyl(rotU, rotV, drumTopY - 0.18, rotR + 0.18, 0.24, shade(travertine, 1.04), 24, rotR + 0.14, TG_SURF.travertineAshlar, TG_SURF.marblePaving);

  const domeColor = mix(TG_ROMAN_PALETTE.leadDome, TG_ROMAN_PALETTE.verdigris, 0.22);
  const oculusR = Math.max(0.45, Math.min(0.68, rotR * 0.2));
  k.steppedDome(rotU, rotV, drumTopY + 0.04, rotR * 0.96, domeH, {
    stepCount: 4,
    domeColor,
    stepColor: TG_ROMAN_PALETTE.travertineWarm,
    oculusRadius: oculusR,
    seg: 24,
  });

  // Vitruvian bronze clipeus steam-vent hood raised on 4 bronze struts seated cleanly on the oculus collar (Vitr. 5.10.5)
  const lanBaseY = drumTopY + 0.04 + domeH + 0.16;
  const strutR = oculusR + 0.22;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    k.cyl(rotU + Math.cos(a) * strutR, rotV + Math.sin(a) * strutR, lanBaseY, 0.048, 0.46, TG_ROMAN_PALETTE.agedBronze, 6, 0.04, undefined, undefined, true);
  }
  k.cyl(rotU, rotV, lanBaseY + 0.44, oculusR + 0.62, 0.36, TG_ROMAN_PALETTE.giltBronze, 12, 0.08, TG_SURF.metalDome, undefined, true);
  k.dome(rotU, rotV, lanBaseY + 0.78, 0.12, 0.14, TG_ROMAN_PALETTE.giltBronze, 8, TG_SURF.metalDome, true);

  // Diagonal semicircular hot-plunge alveus apse tucked cleanly inside the front-outer pocket (clear of forecourt)
  const apseR = Math.min(0.95, rotR * 0.32);
  const apseU = rotU + side * (rotR * 0.56);
  const apseV = rotV + fv * (rotR * 0.56);
  if (Math.abs(apseU) + apseR + 0.1 <= halfU && fv * apseV + apseR <= halfV - courtD - 0.06) {
    const apseH = Math.max(2.6, drumH * 0.56);
    k.cyl(apseU, apseV, plinthY, apseR, apseH, brickColor, 14, undefined, TG_SURF.opusTestaceum);
    k.dome(apseU, apseV, plinthY + apseH, apseR + 0.08, apseR * 0.72, tileBase, 14, TG_SURF.terracottaRoof);
  }

  // Moss cushions & climbing Hedera ivy softening the damp brick caldarium drum face
  k.mossCushions(rotU - side * (rotR * 0.25), rotV + fv * (rotR * 0.88), plinthY + 0.04, rotR * 0.7, 0.45, 3, 0.28);
  k.climbingIvy(rotU + side * (rotR * 0.15), rotV + fv * (rotR + 0.04), plinthY + 0.2, drumH * 0.55, fv > 0 ? Math.PI / 2 : -Math.PI / 2);
}

function buildPraefurniumAndStack(k: TgCityKit, lay: BathLayout): [number, number, number] {
  const {
    halfU, halfV, fv, side, plinthY, rotR, rotU, rotRearS, drumH, domeH,
    tepWallH, praefD, brickColor, travertine, tileBase,
  } = lay;
  const tepOuterU = -side * (halfU - 0.24);

  // Rear brick praefurnium furnace shed bonded into the back of the caldarium rotunda
  const rearSpanV = Math.max(1.25, rotRearS - (-halfV + 0.22));
  const praefBoxD = Math.min(2.55, rearSpanV + 0.36);
  const praefCenterS = -halfV + 0.26 + praefBoxD * 0.5;
  const praefV = fv * praefCenterS;
  const praefBoxW = Math.min(rotR * 1.4, Math.max(2.3, halfU * 0.68));
  const maxPraefU = Math.max(0, halfU - praefBoxW * 0.5 - 0.22);
  const praefU = Math.max(-maxPraefU, Math.min(maxPraefU, rotU));
  const praefH = Math.min(3.0, Math.max(2.4, tepWallH * 0.56));

  k.box(praefU, praefV, plinthY, praefBoxW, praefBoxD, praefH, shade(brickColor, 0.92), TG_SURF.opusTestaceum);
  k.saggingGableRoof(praefU, praefV, plinthY + praefH, praefBoxW, praefBoxD, 0.78, {
    roofColor: shade(tileBase, 0.9),
    gableWallColor: shade(brickColor, 0.88),
    eaveOverhang: 0.14,
    sagAmount: 0.05,
    segments: 2,
    antefixes: false,
  });

  // Recessed arched furnace stoke-mouth with soot-darkened arch & visible hearth ember glow
  k.box(praefU, fv * (-halfV + 0.24), plinthY, 1.16, 0.18, 1.48, "#3a2722", TG_SURF.opusTestaceum, undefined, 0, true);
  k.box(praefU, fv * (-halfV + 0.19), plinthY + 0.12, 0.74, 0.08, 0.96, "#8c3b1e", undefined, undefined, 0, true);

  // Elevated masonry castellum aquae water-cistern pier tucked behind the tepidarium outer corner
  const cisSize = Math.min(1.55, Math.max(1.2, praefD * 0.72));
  const cisU = tepOuterU + side * (cisSize * 0.58);
  const cisV = fv * (-halfV + 0.24 + cisSize * 0.5);
  const cisH = Math.min(tepWallH + 0.65, 5.4);
  if (Math.abs(cisU) + cisSize * 0.55 <= halfU) {
    k.box(cisU, cisV, plinthY, cisSize, cisSize, cisH, shade(brickColor, 0.96), TG_SURF.opusTestaceum);
    k.box(cisU, cisV, plinthY + cisH, cisSize + 0.18, cisSize + 0.18, 0.18, travertine, TG_SURF.travertineAshlar, undefined, 0, true);
    k.box(cisU, cisV, plinthY + cisH + 0.18, cisSize - 0.12, cisSize - 0.12, 0.68, TG_ROMAN_PALETTE.leadDome, TG_SURF.metalDome, TG_SURF.metalDome, 0, true);
    k.mossCushions(cisU, cisV, plinthY + cisH + 0.18, cisSize * 0.85, cisSize * 0.85, 3, 0.22);
  }

  // Tall tapered Roman brick hypocaust smoke stack (caminus) nestled at the caldarium-praefurnium shoulder
  const rawStackU = rotU - side * (rotR * 0.72);
  const stackU = Math.max(-(halfU - 0.78), Math.min(halfU - 0.78, rawStackU));
  const rawStackS = rotRearS - 0.42;
  const stackS = Math.max(-(halfV - 0.78), Math.min(halfV - 0.78, rawStackS));
  const stackV = fv * stackS;

  const baseStackH = Math.max(3.6, tepWallH * 0.84);
  const shaftH = Math.max(3.2, drumH + domeH * 0.72 - baseStackH);
  const stackTopY = plinthY + baseStackH + shaftH;
  const flueBrick = shade(TG_ROMAN_PALETTE.opusBrickDark, 0.96);

  // Heavy brick flue plinth + tapered shaft + travertine bonding collars
  k.box(stackU, stackV, plinthY, 1.24, 1.24, baseStackH, brickColor, TG_SURF.opusTestaceum);
  k.box(stackU, stackV, plinthY + baseStackH - 0.1, 1.34, 1.34, 0.18, travertine, TG_SURF.travertineAshlar, undefined, 0, true);
  k.frustum(stackU, stackV, plinthY + baseStackH, 1.12, 1.12, shaftH, 0.84, 0.84, flueBrick, TG_SURF.opusTestaceum);
  k.box(stackU, stackV, plinthY + baseStackH + shaftH * 0.55, 1.08, 1.08, 0.15, travertine, TG_SURF.travertineAshlar, undefined, 0, true);

  // Corbeled travertine crown, 4 corner brick smoke-louver piers & miniature pyramidal terracotta cap
  k.box(stackU, stackV, stackTopY - 0.14, 1.04, 1.04, 0.18, travertine, TG_SURF.travertineAshlar, undefined, 0, true);
  for (const sx of [-0.32, 0.32]) {
    for (const sz of [-0.32, 0.32]) {
      k.box(stackU + sx, stackV + sz, stackTopY + 0.04, 0.2, 0.2, 0.48, flueBrick, TG_SURF.opusTestaceum, undefined, 0, true);
    }
  }
  k.pyr(stackU, stackV, stackTopY + 0.52, 1.08, 1.08, 0.44, tileBase, TG_SURF.terracottaRoof, 0, true);

  // Stacked oak cordwood log pile neatly tucked in the open rear service bay beside the furnace
  const outerWoodU = praefU + side * (praefBoxW * 0.5 + 0.48);
  const woodU = Math.abs(outerWoodU) + 0.48 <= halfU ? outerWoodU : (cisU + stackU) * 0.5;
  if (Math.abs(woodU) + 0.48 <= halfU && Math.abs(woodU - stackU) >= 0.95) {
    k.box(woodU, fv * (-halfV + 0.54), plinthY, 0.86, 0.52, 0.66, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, TG_SURF.timberGrain, 0, true);
  }

  const [chimX, chimZ] = k.at(stackU, stackV);
  return [chimX, stackTopY + 0.48, chimZ];
}

function buildBalneaMeritoria(ctx: VernacularBuildCtx): {
  solids: Solid[];
  chimneys: [number, number, number][];
} {
  const fh = Math.max(2.7, ctx.floorH || 3.4);
  const k = new TgCityKit(
    { c: ctx.c, L: ctx.w, W: ctx.d, H: Math.max(1, ctx.floors || 2) * fh, rot: ctx.rot, y: ctx.y },
    ctx.rng
  );
  const fv: 1 | -1 = -Math.sin(ctx.rot) * ctx.front[0] + Math.cos(ctx.rot) * ctx.front[1] >= 0 ? 1 : -1;
  const side: 1 | -1 = ctx.rng.chance(0.5) ? 1 : -1;

  const L = Math.max(8, ctx.w);
  const W = Math.max(8, ctx.d);
  const halfU = L / 2 - 0.14;
  const halfV = W / 2 - 0.14;
  const usableU = halfU * 2;
  const usableV = halfV * 2;

  const baseY = ctx.y;
  const plinthH = 0.44;
  const plinthY = baseY + plinthH;

  const courtD = Math.min(4.6, Math.max(2.7, usableV * 0.28));
  const porticoD = Math.min(2.0, Math.max(1.35, courtD * 0.5));
  const porticoH = Math.min(3.5, Math.max(2.85, fh * 0.94));

  const rearZoneD = Math.max(4.4, usableV - courtD);
  const praefD = Math.min(2.6, Math.max(1.5, rearZoneD * 0.24));

  const maxRotRFromU = Math.max(1.4, usableU * 0.26 - 0.12);
  const maxRotRFromV = Math.max(1.4, (rearZoneD - praefD - 0.36) * 0.5);
  const rotR = Math.min(3.75, maxRotRFromU, maxRotRFromV);
  const rotU = side * (halfU - rotR - 0.28);
  const rotCenterS = halfV - courtD - rotR - 0.22;
  const rotV = fv * rotCenterS;
  const rotRearS = rotCenterS - rotR;

  const tepOuterU = -side * (halfU - 0.24);
  const tepInnerU = rotU - side * (rotR + 0.58);
  const tepW = Math.max(2.6, Math.abs(tepInnerU - tepOuterU));
  const tepU = tepOuterU + side * (tepW * 0.5);
  const tepFrontS = halfV - courtD - 0.1;
  const tepRearS = -(halfV - Math.min(1.5, Math.max(0.65, praefD * 0.45)));
  const tepD = Math.max(3.4, tepFrontS - tepRearS);
  const tepV = fv * ((tepFrontS + tepRearS) * 0.5);

  const tepWallH = Math.min(5.5, Math.max(4.3, fh * 1.44));
  const vaultH = Math.min(2.45, Math.max(1.35, tepW * 0.42));
  const drumH = tepWallH + 1.2;
  const domeH = Math.max(2.15, Math.min(3.25, rotR * 0.78));

  const lay: BathLayout = {
    L,
    W,
    halfU,
    halfV,
    fv,
    side,
    baseY,
    plinthH,
    plinthY,
    courtD,
    porticoD,
    porticoH,
    rotR,
    rotU,
    rotV,
    rotRearS,
    drumH,
    domeH,
    tepU,
    tepV,
    tepW,
    tepD,
    tepFrontS,
    tepWallH,
    vaultH,
    praefD,
    wallColor: mix(ctx.wallColor, TG_ROMAN_PALETTE.limewashApricot, 0.42),
    brickColor: mix(TG_ROMAN_PALETTE.opusBrick, TG_ROMAN_PALETTE.opusBrickDark, ctx.rng.range(0.08, 0.32)),
    travertine: mix(ctx.pal.stone, TG_ROMAN_PALETTE.travertine, 0.55),
    marble: mix(ctx.pal.marble, TG_ROMAN_PALETTE.carraraMarble, 0.6),
    tileBase: mix(ctx.roofColor, k.pickKilnTile(), 0.5),
    dadoColor: ctx.rng.chance(0.72) ? TG_ROMAN_PALETTE.pompeianRed : TG_ROMAN_PALETTE.pompeianOchre,
    awningColor: ctx.rng.pick([
      TG_ROMAN_PALETTE.awningMadder,
      TG_ROMAN_PALETTE.awningSaffron,
      TG_ROMAN_PALETTE.awningWoad,
    ]),
  };

  buildPlinthAndForecourt(k, lay, ctx);
  buildTepidariumWing(k, lay, ctx);
  buildCaldariumRotunda(k, lay);
  const chimneyTop = buildPraefurniumAndStack(k, lay);

  return {
    solids: k.out,
    chimneys: [chimneyTop],
  };
}

export const VERNACULAR_SHARD_V10: VernacularBlueprint[] = [
  {
    meta: {
      id: "vernacular:rome:v10-balnea-meritoria",
      title: "Balnea Meritoria Neighborhood Street Bathhouse",
      latinName: "Balnea Meritoria / Balneum Privatum",
      category: "vernacular",
      culture: "roman",
      eraSpan: [-38, 476],
      dimensionsM: [14, 15, 10.5],
      materials: [
        "Opus testaceum brick-faced Roman concrete",
        "Tivoli travertine plinth, quoins & Tuscan/Ionic colonnade",
        "Warm limewash intonaco with Pompeian red opus signinum dado",
        "6-swatch Campanian kiln terracotta tegulae & imbrices",
        "Weathered standing-seam lead dome & gilt-bronze oculus clipeus",
        "Carrara marble opus sectile forecourt paving & labrum fountain",
      ],
      tinyGladeDetails: [
        "Stepped Roman concrete & lead-clad caldarium dome with Vitruvian bronze clipeus steam lantern",
        "Barrel-vaulted tepidarium with transverse stone ribs & 3-light Diocletian thermal lunette",
        "Colonnaded street portico with Pompeian red-painted shafts, fastigium pediment & sagging kiln-tile roof",
        "Sky-lit atriolum forecourt with cerulean labrum fountain, bronze Hygieia statue, striped awning & cypress",
        "Rear brick praefurnium furnace shed, oak firewood stack, elevated lead cistern & smoking hypocaust stack",
        "3D bryophyte moss cushions on damp stone rims & climbing Hedera ivy on sunlit bath walls",
      ],
      historicalSources: [
        "Vitruvius, De Architectura 5.10.1-5 (caldarium, tepidarium, domed laconicum with bronze clipeus & praefurnium)",
        "Notitia Urbis Romae & Curiosum (4th c. CE): 856 neighborhood urban balnea across the XIV Regiones & Regio XIV vici",
        "Lanciani FUR & Severan Forma Urbis Romae fr. 25a/37/41 (compact urban street bathhouse blocks)",
        "Platner & Ashby (1929), A Topographical Dictionary of Ancient Rome, s.v. Balnea & Taberna Meritoria",
        "LTUR Vol. I (1993), s.v. Balnea (pp. 155-166); Claridge, Rome: An Oxford Archaeological Guide (2010)",
      ],
      districtTag: "Regio XIV Trastevere / Subura / Commercial Vici",
      audit: {
        passed: true,
        auditedBy: "critic-c13",
        vertexCount: 10940,
        triangleCount: 5170,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Verified strict TS/ESLint cleanliness, 11-arg k.cyl usage, grounding at ctx.y, and bounded lot envelope. Seated the Vitruvian bronze clipeus lantern struts cleanly atop the steppedDome oculus collar with a properly proportioned steam hood, suspended the portico entrance lamps on bronze rods with warm glow cores, cleanly separated the vaulted tepidarium from the caldarium rotunda bridged by the brick transitus, and tightened the Notitia Urbis Romae historical citation.",
      },
    },
    cultures: ["roman"],
    matches: (ctx) =>
      (ctx.use === "civic" && ctx.w >= 10 && ctx.d >= 10) ||
      ((ctx.use === "commercial" || ctx.use === "market") &&
        !ctx.terrace &&
        ctx.w >= 11 &&
        ctx.d >= 11),
    weight: 0.15,
    build: buildBalneaMeritoria,
  },
];
