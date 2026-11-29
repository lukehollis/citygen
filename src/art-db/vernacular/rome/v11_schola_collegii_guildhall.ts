// Tiny Glade Roman Urban Vernacular Shard v11 — Schola Collegii (Roman Guild Hall)
// Archaeological comparanda: Schola Xanthi (Forum Romanum, CIL VI 103), Schola Praeconum (Palatine),
// Schola Kalatorum Pontificum (Regio VIII), and Ostian collegial scholae (Templum Fabrum Tignuariorum,
// Caseggiato dei Triclini, Schola del Traiano). Prostyle tetrastyle travertine porch with sculpted
// pediment, quoined apricot-limewash aula with Pompeian dado & rear apse, paved forecourt with axial
// sacrificial altar, banquet hearth fumarium, and climbing Hedera ivy.

import { makeFacadeSurf, TG_ROMAN_PALETTE, TG_SURF, TgCityKit } from "@/art-db/kit/tgCityKit";
import type { VernacularBlueprint, VernacularBuildCtx } from "@/art-db/types";
import { FACADE, mix, shade } from "@/worlds/cities/engine/solids";

function buildScholaCollegii(ctx: VernacularBuildCtx) {
  const k = new TgCityKit(
    { c: ctx.c, L: ctx.w, W: ctx.d, H: ctx.floors * ctx.floorH, rot: ctx.rot, y: ctx.y },
    ctx.rng
  );

  // Orient +fv toward the fronting street along local v (perpendicular to rot)
  const fv = -Math.sin(ctx.rot) * ctx.front[0] + Math.cos(ctx.rot) * ctx.front[1] >= 0 ? 1 : -1;
  const frontTurn = fv * (Math.PI / 2);

  const w = Math.max(6, ctx.w);
  const d = Math.max(4.5, ctx.d);
  const floors = Math.max(1, Math.min(3, Math.round(ctx.floors || 1)));
  const fh = Math.max(2.9, Math.min(3.8, ctx.floorH || 3.4));
  const baseY = ctx.y;

  // --- Palette (travertine, apricot limewash, Pompeian dado, 6-swatch kiln terracotta) ---
  const trav = TG_ROMAN_PALETTE.travertine;
  const travWarm = TG_ROMAN_PALETTE.travertineWarm;
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const giallo = TG_ROMAN_PALETTE.gialloAntico;
  const apricotWall = mix(
    TG_ROMAN_PALETTE.limewashApricot,
    ctx.wallColor || TG_ROMAN_PALETTE.limewashCream,
    0.22
  );
  const dadoColor = ctx.rng() < 0.72 ? TG_ROMAN_PALETTE.pompeianRed : TG_ROMAN_PALETTE.pompeianOchre;
  const hallRoofColor = k.pickKilnTile();
  const porchRoofColor = mix(hallRoofColor, k.pickKilnTile(), 0.45);
  const apseRoofColor = mix(hallRoofColor, TG_ROMAN_PALETTE.kilnTiles[1], 0.4);
  const bronze = TG_ROMAN_PALETTE.agedBronze;
  const gilt = TG_ROMAN_PALETTE.giltBronze;

  // --- Strict Footprint Budget inside [-w/2, +w/2] x [-d/2, +d/2] ---
  const usableD = Math.max(4.1, d - 0.38);
  const courtW = Math.max(5.4, w - 0.44);
  const wallH = 1.12;
  const wallTh = 0.34;

  const forecourtD = Math.max(1.3, Math.min(usableD * 0.255, 5.2));
  const stairD = Math.max(0.65, Math.min(usableD * 0.09, 1.65));
  const porchD = Math.max(1.15, Math.min(usableD * 0.165, 3.25));
  const apseD = usableD >= 11.2 ? Math.min(1.9, usableD * 0.105) : 0;
  const hallD = Math.max(1.5, usableD - forecourtD - stairD - porchD - apseD);

  // Axial v coordinates from street (+fv) to rear (-fv)
  const vStreet = fv * (usableD / 2);
  const vStepFront = fv * (usableD / 2 - forecourtD);
  const vCourtMid = fv * (usableD / 2 - forecourtD * 0.5);
  const vPorchFront = fv * (usableD / 2 - forecourtD - stairD);
  const vHallFront = fv * (usableD / 2 - forecourtD - stairD - porchD);
  const vPorchMid = fv * (usableD / 2 - forecourtD - stairD - porchD * 0.5);
  const vHallBack = fv * (usableD / 2 - forecourtD - stairD - porchD - hallD);
  const vHallMid = fv * (usableD / 2 - forecourtD - stairD - porchD - hallD * 0.5);

  // Lateral u dimensions: preserve flank margin for quoins, eaves & 3D climbing ivy
  const shallowLot = d < 7;
  const hallWRatio = shallowLot ? 0.86 : 0.74;
  const hallW = Math.min(w - 1.64, Math.max(4.4, Math.min(w * hallWRatio, shallowLot ? 15.8 : 12.2)));
  const porchW = Math.max(3.8, Math.min(hallW * 0.9, 9.6));
  const sideSpace = (courtW - hallW) / 2;

  // --- 1. Grounded Travertine Precinct Terrace, Enclosure Walls & Entry Gate Piers ---
  const plinthH = 0.28;
  const courtY = baseY + plinthH;
  k.box(0, 0, baseY, courtW, usableD, plinthH, shade(trav, 0.94), TG_SURF.travertineAshlar, TG_SURF.marblePaving);

  const runnerW = Math.min(porchW * 0.56, Math.max(2.2, courtW * 0.34));
  k.box(0, vCourtMid, courtY, runnerW, Math.max(0.7, forecourtD - 0.36), 0.04, shade(marble, 0.97), undefined, TG_SURF.opusSectileSquare, 0, true);

  for (const su of [-1, 1]) {
    const wu = su * (courtW / 2 - wallTh / 2);
    k.box(wu, 0, courtY, wallTh, usableD - 0.16, wallH, trav, TG_SURF.travertineAshlar);
    k.box(wu, 0, courtY + wallH, wallTh + 0.12, usableD - 0.08, 0.11, shade(trav, 1.05), TG_SURF.travertineAshlar, undefined, 0, true);
  }
  k.box(0, -vStreet + fv * (wallTh / 2), courtY, courtW - wallTh * 2, wallTh, wallH, shade(trav, 0.96), TG_SURF.travertineAshlar);
  k.box(0, -vStreet + fv * (wallTh / 2), courtY + wallH, courtW - wallTh * 2 + 0.08, wallTh + 0.1, 0.11, shade(trav, 1.05), TG_SURF.travertineAshlar, undefined, 0, true);

  const gateW = Math.min(porchW * 0.64, Math.max(2.4, courtW * 0.38));
  const frontReturnW = Math.max(0.4, (courtW - gateW) / 2 - 0.56);
  const vGateLine = vStreet - fv * 0.28;
  for (const su of [-1, 1]) {
    if (frontReturnW > 0.45) {
      const ru = su * (courtW / 2 - frontReturnW / 2);
      k.box(ru, vGateLine, courtY, frontReturnW, wallTh, wallH, trav, TG_SURF.travertineAshlar);
      k.box(ru, vGateLine, courtY + wallH, frontReturnW + 0.08, wallTh + 0.1, 0.11, shade(trav, 1.05), TG_SURF.travertineAshlar, undefined, 0, true);
    }
    const pu = su * (gateW / 2 + 0.28);
    k.box(pu, vGateLine, courtY, 0.64, 0.64, 0.24, shade(trav, 0.92), TG_SURF.travertineAshlar);
    k.box(pu, vGateLine, courtY + 0.24, 0.52, 0.52, 1.36, trav, TG_SURF.grandAshlar);
    k.box(pu, vGateLine, courtY + 1.6, 0.64, 0.64, 0.14, marble, TG_SURF.travertineAshlar, undefined, 0, true);
    // Bronze tabula patronatus plaque & gilt pinecone finial
    k.box(pu, vGateLine + fv * 0.27, courtY + 0.86, 0.34, 0.06, 0.42, bronze, undefined, undefined, 0, true);
    k.cyl(pu, vGateLine, courtY + 1.74, 0.13, 0.12, travWarm, 8, 0.1, undefined, undefined, true);
    k.dome(pu, vGateLine, courtY + 1.84, 0.14, 0.24, gilt, 8, undefined, true);
  }

  // --- 2. Axial Forecourt Altar (Ara Collegii) & Forecourt Furnishings ---
  const vGateInner = vGateLine - fv * 0.32;
  const clearCourtD = Math.max(0.65, Math.abs(vGateInner - vStepFront));
  const vAltar = (vGateInner + vStepFront) / 2;
  const altarS = Math.min(1.14, Math.max(0.46, clearCourtD * 0.36));

  // Two-stepped travertine crepidoma base, marble die, giallo tablet, pulvini & bronze foculus
  k.box(0, vAltar, courtY, altarS * 1.46, altarS * 1.38, 0.16, shade(trav, 0.93), TG_SURF.travertineAshlar);
  k.box(0, vAltar, courtY + 0.16, altarS * 1.2, altarS * 1.12, 0.14, trav, TG_SURF.travertineAshlar);
  const altarDieY = courtY + 0.3;
  const altarDieH = 0.78;
  k.box(0, vAltar, altarDieY, altarS * 0.9, altarS * 0.82, altarDieH, marble, TG_SURF.travertineAshlar);
  k.box(0, vAltar + fv * (altarS * 0.42), altarDieY + 0.16, altarS * 0.62, 0.06, altarDieH * 0.56, giallo, undefined, undefined, 0, true);
  k.box(0, vAltar, altarDieY + altarDieH - 0.18, altarS * 0.95, altarS * 0.87, 0.12, shade(travWarm, 0.94), undefined, undefined, 0, true);
  const altarTopY = altarDieY + altarDieH;
  k.box(0, vAltar, altarTopY, altarS * 1.12, altarS * 1.04, 0.14, shade(marble, 1.03), TG_SURF.travertineAshlar);
  for (const su of [-1, 1]) {
    k.box(su * (altarS * 0.42), vAltar, altarTopY + 0.14, altarS * 0.18, altarS * 0.98, 0.16, marble, undefined, undefined, 0, true);
  }
  k.cyl(0, vAltar, altarTopY + 0.14, altarS * 0.27, 0.13, bronze, 10, altarS * 0.32, undefined, undefined, true);
  k.dome(0, vAltar, altarTopY + 0.24, altarS * 0.22, 0.11, TG_ROMAN_PALETTE.kilnTiles[0], 8, undefined, true);

  // Flanking marble lustral labrum basin (left) & travertine guild waiting bench + laurel urn (right)
  if (courtW >= 9.3 && clearCourtD >= 1.55) {
    const propU = Math.min(courtW / 2 - 1.45, Math.max(altarS + 1.2, porchW * 0.34));
    k.cyl(-propU, vAltar, courtY, 0.3, 0.16, trav, 8, 0.26, TG_SURF.travertineAshlar, undefined, true);
    k.cyl(-propU, vAltar, courtY + 0.16, 0.16, 0.62, marble, 8, 0.14, undefined, undefined, true);
    k.cyl(-propU, vAltar, courtY + 0.76, 0.32, 0.22, marble, 12, 0.5, undefined, undefined, true);
    k.cyl(-propU, vAltar, courtY + 0.88, 0.42, 0.11, TG_ROMAN_PALETTE.ceruleanWater, 10, 0.42, undefined, undefined, true);

    k.box(propU, vAltar, courtY + 0.44, 1.32, 0.48, 0.12, marble, TG_SURF.travertineAshlar, undefined, 0, true);
    for (const du of [-0.46, 0.46]) {
      k.box(propU + du, vAltar, courtY, 0.18, 0.44, 0.44, trav, TG_SURF.travertineAshlar, undefined, 0, true);
    }
    if (clearCourtD >= 2.15) {
      const urnV = vAltar - fv * 0.66;
      k.cyl(propU + 0.54, urnV, courtY, 0.2, 0.44, TG_ROMAN_PALETTE.opusBrick, 8, 0.26, undefined, undefined, true);
      k.dome(propU + 0.54, urnV, courtY + 0.4, 0.34, 0.46, TG_ROMAN_PALETTE.ivyLeaf, 8, TG_SURF.shrubFoliage, true);
    }
  }

  // --- 3. Raised Travertine Guild Podium, Axial Steps & Parotid Cheek-Walls ---
  const podH = Math.min(1.32, Math.max(0.74, stairD * 0.78));
  const deckY = courtY + podH;
  const podiumD = porchD + hallD;
  const vPodiumMid = (vPorchFront + vHallBack) / 2;

  k.box(0, vPodiumMid, courtY, hallW + 0.5, podiumD + 0.32, podH * 0.18, shade(trav, 0.92), TG_SURF.travertineAshlar);
  k.box(0, vPodiumMid, courtY + podH * 0.18, hallW + 0.12, podiumD, podH * 0.66, trav, TG_SURF.grandAshlar);
  k.box(0, vPodiumMid, courtY + podH * 0.84, hallW + 0.48, podiumD + 0.3, podH * 0.16, shade(trav, 1.04), TG_SURF.travertineAshlar, TG_SURF.marblePaving);

  const stairW = Math.max(2.4, porchW * 0.68);
  const cheekW = Math.max(0.46, (porchW - stairW) / 2);
  const stepsN = Math.max(4, Math.min(7, Math.round(podH / 0.21)));
  const stepH = podH / Math.max(1, stepsN);
  for (let i = 0; i < stepsN; i++) {
    const run = stairD * (1 - i / Math.max(1, stepsN));
    const sv = vPorchFront + fv * (run / 2);
    k.box(0, sv, courtY + i * stepH, stairW, run, stepH, shade(marble, 0.96 + (i % 2) * 0.02), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  }

  const vStairMid = (vStepFront + vPorchFront) / 2;
  for (const su of [-1, 1]) {
    const cu = su * (stairW / 2 + cheekW / 2);
    k.box(cu, vStairMid, courtY, cheekW, stairD, podH * 0.84, trav, TG_SURF.grandAshlar);
    k.box(cu, vStairMid, courtY + podH * 0.84, cheekW + 0.12, stairD + 0.12, podH * 0.16, shade(marble, 0.99), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
    // Ceremonial bronze incense tripod brazier with glowing embers atop each parotid
    const tripV = vStepFront - fv * Math.min(0.44, stairD * 0.34);
    k.cyl(cu, tripV, deckY, 0.17, 0.12, travWarm, 8, 0.15, undefined, undefined, true);
    k.cyl(cu, tripV, deckY + 0.12, 0.08, 0.54, bronze, 6, 0.11, undefined, undefined, true);
    k.cyl(cu, tripV, deckY + 0.64, 0.14, 0.14, gilt, 8, 0.22, undefined, undefined, true);
    k.dome(cu, tripV, deckY + 0.76, 0.14, 0.08, TG_ROMAN_PALETTE.kilnTiles[0], 6, undefined, true);
  }

  // --- 4. Quoined Apricot-Limewash Guild Hall (Aula Collegii) & Sagging Kiln Roof ---
  const hallH =
    floors === 1 ? Math.max(4.5, fh * 1.38) : floors === 2 ? Math.max(6.4, fh * 1.94) : Math.max(8.8, fh * 2.65);

  k.quoinedWallBox(0, vHallMid, deckY, hallW, hallD, hallH, {
    wallColor: apricotWall,
    quoinColor: trav,
    dadoColor,
    floors,
    surf: makeFacadeSurf(FACADE.domus, hallH / Math.max(1, floors), deckY, 3.0, false),
    quoins: true,
  });

  // Engaged travertine pilasters articulating both apricot flank walls
  const flankBays = Math.max(2, Math.min(5, Math.round(hallD / 2.6)));
  for (const su of [-1, 1]) {
    const pu = su * (hallW / 2 + 0.03);
    for (let i = 1; i < flankBays; i++) {
      const pv = vHallBack + ((vHallFront - vHallBack) * i) / Math.max(1, flankBays);
      k.box(pu, pv, deckY + 0.18, 0.14, 0.28, hallH - 0.34, trav, TG_SURF.travertineAshlar, undefined, 0, true);
      k.box(pu, pv, deckY + hallH - 0.24, 0.22, 0.38, 0.16, marble, undefined, undefined, 0, true);
    }
  }

  k.box(0, vHallMid, deckY + hallH - 0.18, hallW + 0.32, hallD + 0.3, 0.26, shade(trav, 1.04), TG_SURF.travertineAshlar);

  const hallRoofBaseY = deckY + hallH + 0.08;
  const hallRoofH = Math.max(1.45, Math.min(3.05, hallW * 0.235));
  k.saggingGableRoof(0, vHallMid, hallRoofBaseY, hallD, hallW, hallRoofH, {
    roofColor: hallRoofColor,
    gableWallColor: mix(apricotWall, trav, 0.38),
    turn: frontTurn,
    eaveOverhang: apseD > 0 ? 0.34 : 0.16,
    segments: hallD > 7.5 ? 3 : 2,
    antefixes: true,
  });

  // --- 5. Tetrastyle Travertine Porch (Pronaos) & Sculpted Classical Pediment ---
  const colH = floors === 1 ? Math.max(3.4, hallH - 0.85) : Math.min(hallH * 0.62, Math.max(3.7, fh * 1.28));
  const colR = Math.max(0.19, Math.min(0.31, colH / 16.2));
  const colOrder = ctx.wealth >= 0.72 ? "corinthian" : "ionic";
  const colPaint = ctx.rng() < 0.32 ? TG_ROMAN_PALETTE.pompeianRed : undefined;

  const vColFront = vPorchFront - fv * (colR * 1.45 + 0.14);
  const colSpanHalf = Math.max(1.6, porchW / 2 - colR * 1.45 - 0.12);

  // Tetrastyle front colonnade (4 travertine columns across facade)
  k.colRow(-colSpanHalf, vColFront, colSpanHalf, vColFront, 4, deckY, colH, colR, colOrder, trav, colPaint);

  // Prostyle flank return columns & hall-front antae pilasters
  if (porchD >= 2.15) {
    const vMidReturn = (vColFront + vHallFront) / 2;
    for (const su of [-1, 1]) {
      k.col(su * colSpanHalf, vMidReturn, deckY, colR * 0.96, colH, colOrder, trav, colPaint);
    }
  }
  for (const su of [-1, 1]) {
    k.box(su * (porchW / 2 - 0.2), vHallFront + fv * 0.14, deckY, 0.42, 0.3, colH, trav, TG_SURF.grandAshlar, undefined, 0, true);
  }

  // Monumental oak-and-bronze guild double portal inside the shaded pronaos
  const doorW = Math.min(2.65, Math.max(1.6, porchW * 0.3));
  const doorH = Math.min(colH * 0.78, 3.25);
  for (const su of [-1, 1]) {
    k.box(su * (doorW / 2 + 0.16), vHallFront + fv * 0.12, deckY, 0.32, 0.26, doorH + 0.16, marble, TG_SURF.travertineAshlar, undefined, 0, true);
  }
  k.box(0, vHallFront + fv * 0.18, deckY + doorH + 0.16, doorW + 0.92, 0.38, 0.28, shade(marble, 1.03), TG_SURF.travertineAshlar, undefined, 0, true);
  k.box(0, vHallFront + fv * 0.05, deckY + 0.06, doorW, 0.1, doorH - 0.06, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
  for (const su of [-1, 1]) {
    k.box(su * (doorW * 0.22), vHallFront + fv * 0.11, deckY + doorH * 0.46, 0.16, 0.06, 0.16, gilt, undefined, undefined, 0, true);
  }

  // Classical entablature (architrave + inscribed giallo titulus frieze + dentil cornice)
  const entY = deckY + colH;
  const entH = Math.max(0.62, colH * 0.175);
  k.box(0, vPorchMid, entY, porchW, porchD, entH * 0.42, trav, TG_SURF.grandAshlar);
  k.box(0, vPorchMid, entY + entH * 0.42, porchW + 0.14, porchD + 0.12, entH * 0.32, shade(travWarm, 0.96), TG_SURF.travertineAshlar);
  k.box(0, vPorchFront + fv * 0.09, entY + entH * 0.45, porchW * 0.56, 0.07, entH * 0.25, giallo, undefined, undefined, 0, true);

  const nDentils = Math.max(6, Math.min(16, Math.floor(porchW / 0.58)));
  for (let i = 0; i < nDentils; i++) {
    const du = -porchW / 2 + 0.34 + ((porchW - 0.68) * i) / Math.max(1, nDentils - 1);
    k.box(du, vPorchFront + fv * 0.12, entY + entH * 0.68, 0.16, 0.16, 0.11, marble, undefined, undefined, 0, true);
  }
  k.box(0, vPorchMid + fv * 0.06, entY + entH * 0.74, porchW + 0.54, porchD + 0.4, entH * 0.26, shade(marble, 0.99), TG_SURF.travertineAshlar);

  // Classical travertine pediment, recessed tympanum with gilt guild clipeus & acroteria
  const pedBaseY = entY + entH;
  const pedH = Math.max(0.96, Math.min(1.92, porchW * 0.162));
  const pedSpanW = porchW + 0.62;
  const pedDepthV = porchD + 0.52;
  const vPedMid = vPorchMid + fv * 0.08;
  k.gable(0, vPedMid, pedBaseY, pedDepthV, pedSpanW, pedH, porchRoofColor, TG_SURF.terracottaRoof, trav, frontTurn);
  k.box(0, vPedMid, pedBaseY + pedH - 0.1, 0.32, pedDepthV + 0.08, 0.2, shade(porchRoofColor, 0.86), TG_SURF.terracottaRoof, undefined, 0, true);

  const vPedFace = vPedMid + fv * (pedDepthV / 2);
  k.box(0, vPedFace + fv * 0.02, pedBaseY + 0.14, pedSpanW * 0.35, 0.09, pedH * 0.4, shade(travWarm, 0.92), undefined, undefined, 0, true);
  const clipeusS = Math.min(0.62, pedH * 0.38);
  k.box(0, vPedFace + fv * 0.07, pedBaseY + pedH * 0.24, clipeusS, 0.08, clipeusS, gilt, undefined, undefined, 0, true);
  k.box(0, vPedFace + fv * 0.1, pedBaseY + pedH * 0.24 + clipeusS * 0.24, clipeusS * 0.52, 0.06, clipeusS * 0.52, shade(gilt, 1.1), undefined, undefined, 0, true);

  const vAcro = vPedFace - fv * 0.08;
  for (const su of [-1, 1]) {
    const au = su * (porchW / 2 + 0.2);
    k.box(au, vAcro, pedBaseY, 0.4, 0.4, 0.3, marble, undefined, undefined, 0, true);
    k.cyl(au, vAcro, pedBaseY + 0.3, 0.14, 0.56, gilt, 6, 0.04, undefined, undefined, true);
  }
  k.box(0, vAcro, pedBaseY + pedH - 0.02, 0.48, 0.48, 0.26, marble, undefined, undefined, 0, true);
  k.statue(0, vAcro, pedBaseY + pedH + 0.24, 1.05, gilt, false, false);

  // Upper-storey triple-arched clerestory gallery above porch pediment on tall 3-storey scholae
  const porchApexLocal = colH + entH + pedH;
  if (hallH - porchApexLocal >= 1.85) {
    const upperY = deckY + porchApexLocal + 0.36;
    const upperH = Math.min(1.65, hallH - porchApexLocal - 0.62);
    const arcW = Math.min(porchW * 0.62, hallW * 0.64);
    const archBayW = Math.min((arcW / 3) * 0.64, Math.max(0.45, (upperH - 0.46) * 1.4));
    const archSpringH = Math.max(0.24, Math.min(upperH * 0.5, upperH - archBayW / 2 - 0.32));
    k.box(0, vHallFront + fv * 0.1, upperY - 0.14, arcW + 0.4, 0.26, 0.14, marble, TG_SURF.travertineAshlar, undefined, 0, true);
    k.box(0, vHallFront + fv * 0.02, upperY, arcW - 0.12, 0.06, upperH - 0.06, "#3a2d24", undefined, undefined, 0, true);
    k.arcade(0, vHallFront + fv * 0.09, upperY, arcW, 0.22, upperH, 3, archBayW, archSpringH, trav, 0, TG_SURF.travertineAshlar, true);
  }

  // --- 6. Wide-Lot Flanking Forecourt Colonnade Wings (Ostian Triclinium Style) ---
  if (sideSpace >= 2.25 && forecourtD >= 2.6) {
    const wingW = Math.min(2.3, sideSpace - 0.48);
    const wingFrontV = vStreet - fv * 0.72;
    const wingD = Math.max(1.8, Math.abs(wingFrontV - vHallFront));
    const wingMidV = (wingFrontV + vHallFront) / 2;
    const wingH = Math.max(wallH + 1.35, Math.min(3.15, colH * 0.78));
    const wingCols = Math.max(2, Math.min(4, Math.round(wingD / 2.2)));

    for (const su of [-1, 1]) {
      const wu = su * (courtW / 2 - wingW / 2 - 0.04);
      const outerWallU = su * (courtW / 2 - 0.22);
      const colU = su * (courtW / 2 - wingW + 0.18);
      k.box(outerWallU, wingMidV, courtY + wallH, 0.3, wingD, wingH - wallH, apricotWall, makeFacadeSurf(FACADE.domus, wingH, courtY, 2.8, false));
      k.colRow(colU, vHallFront + fv * 0.4, colU, wingFrontV - fv * 0.28, wingCols, courtY, wingH - 0.26, 0.16, "tuscan", trav);
      k.box(wu, wingMidV, courtY + wingH - 0.26, wingW, wingD, 0.26, trav, TG_SURF.travertineAshlar);
      k.gable(wu, wingMidV, courtY + wingH, wingD + 0.22, wingW + 0.24, wingW * 0.24, k.pickKilnTile(), TG_SURF.terracottaRoof, travWarm, frontTurn);
    }
  }

  // --- 7. Rear Apsidal Shrine (Exedra Genii Collegii) & Banquet Fumarium Chimney ---
  if (apseD >= 1.15) {
    const apseR = Math.max(0.55, Math.min((apseD - wallTh - 0.16) / 1.08, hallW * 0.24));
    const apseH = Math.min(hallH * 0.78, Math.max(3.5, hallH - 0.85));
    k.cyl(0, vHallBack, courtY, apseR + 0.1, podH, trav, 16, apseR + 0.1, TG_SURF.grandAshlar);
    k.cyl(0, vHallBack, deckY, apseR, apseH, apricotWall, 16, apseR, TG_SURF.travertineAshlar);
    k.cyl(0, vHallBack, deckY + apseH - 0.18, apseR + 0.08, 0.2, shade(trav, 1.04), 16, apseR + 0.08, TG_SURF.travertineAshlar, undefined, true);
    k.bellConicalRoof(0, vHallBack, deckY + apseH, apseR * 1.0, Math.max(1.15, apseR * 0.86), apseRoofColor, TG_SURF.terracottaRoof, 18, gilt);
  }

  // Brick banquet hearth fumarium chimney with terracotta louver hood emitting smoke
  const chU = hallW * 0.29;
  const chV = vHallBack + fv * Math.min(1.45, hallD * 0.28);
  const chBaseY = deckY + hallH * 0.64;
  const chTopY = hallRoofBaseY + hallRoofH * 0.7 + 0.95;
  k.box(chU, chV, chBaseY, 0.66, 0.66, Math.max(1.4, chTopY - chBaseY), TG_ROMAN_PALETTE.opusBrick, TG_SURF.opusTestaceum);
  k.box(chU, chV, chTopY - 0.12, 0.8, 0.8, 0.12, trav, TG_SURF.travertineAshlar, undefined, 0, true);
  for (const su of [-1, 1]) {
    k.box(chU + su * 0.24, chV, chTopY, 0.12, 0.56, 0.28, TG_ROMAN_PALETTE.opusBrickDark, undefined, undefined, 0, true);
  }
  k.gable(chU, chV, chTopY + 0.28, 0.78, 0.84, 0.26, hallRoofColor, TG_SURF.terracottaRoof, trav, 0, true);
  const [smokeX, smokeZ] = k.at(chU, chV);
  const chimneys: [number, number, number][] = [[smokeX, chTopY + 0.62, smokeZ]];

  // --- 8. Tiny Glade Botanical Craft: Climbing Hedera Ivy, Moss Cushions & Cypresses ---
  k.climbingIvy(-hallW / 2, vHallMid + fv * (hallD * 0.16), deckY + 0.12, Math.min(hallH * 0.72, 4.8), Math.PI);
  k.climbingIvy(hallW / 2, vHallMid - fv * (hallD * 0.18), deckY + 0.18, Math.min(hallH * 0.64, 4.2), 0);
  k.climbingIvy(-(courtW / 2 - wallTh), vCourtMid, courtY + 0.08, Math.min(wallH + 0.38, 1.5), 0);

  k.mossCushions(0, vAltar, courtY, altarS * 1.55, altarS * 1.45, 4, 0.24);
  for (const su of [-1, 1]) {
    k.mossCushions(su * (stairW / 2 + cheekW * 0.48), vStepFront, courtY, 0.52, 0.46, 2, 0.22);
    k.mossCushions(su * (hallW * 0.36), vHallBack - fv * 0.16, courtY, 0.65, 0.34, 2, 0.26);
  }

  if (sideSpace < 2.25 && courtW >= 10.8 && forecourtD >= 2.55) {
    const cyU = Math.min(courtW / 2 - 0.85, Math.max(porchW / 2 + 0.55, hallW / 2 + 0.22));
    if (cyU < courtW / 2 - 0.62) {
      const cyH = Math.min(5.8, hallH * 0.82);
      for (const su of [-1, 1]) {
        k.cypress(su * cyU, vStepFront + fv * 0.52, courtY, cyH);
      }
    }
  }

  return { solids: k.out, chimneys };
}

export const VERNACULAR_SHARD_V11: VernacularBlueprint[] = [
  {
    meta: {
      id: "vernacular:rome:v11-schola-collegii-guildhall",
      title: "Schola Collegii (Roman Guild Hall)",
      latinName: "Schola Collegii",
      category: "vernacular",
      culture: "roman",
      eraSpan: [-27, 410],
      dimensionsM: [14, 16, 11.5],
      materials: [
        "Tivoli travertine ashlar",
        "Carrara marble",
        "Giallo antico dedication panels",
        "Apricot limewash intonaco",
        "Pompeian red and ochre dado plaster",
        "Opus testaceum brick",
        "Campanian 6-swatch kiln terracotta tegulae and imbrices",
        "Aged oak timber",
        "Patinated and gilt bronze",
      ],
      tinyGladeDetails: [
        "Prostyle tetrastyle travertine porch with Corinthian or Ionic columns and dentil pediment",
        "Recessed pediment tympanum with gilt-bronze guild clipeus shield and corner/apex acroteria",
        "Quoined apricot-limewash hall with Pompeian dado, engaged travertine pilasters, and sagging 6-swatch kiln roof with antefixes",
        "Paved opus sectile forecourt with low ashlar precinct walls, bronze-plaqued entry piers, and axial sacrificial altar with bronze foculus",
        "Fluted marble lustral labrum basin, travertine guild bench, and parotid bronze incense tripods",
        "Rear apsidal Genius Collegii exedra with bell-flared conical terracotta roof and smoking brick banquet fumarium chimney",
        "3D climbing Hedera ivy on quoined flanks, damp-plinth bryophyte moss cushions, and courtyard spindle cypresses",
      ],
      historicalSources: [
        "Vitruvius, De Architectura III.2.2, IV.1-4, VII.3 (prostyle tetrastyle proportions, column orders, and limewash intonaco)",
        "Platner-Ashby, Topographical Dictionary of Ancient Rome (1929), pp. 467-468 (Schola Xanthi, Schola Kalatorum Pontificum)",
        "LTUR IV (1999), pp. 244-258 (Scholae: Schola Praeconum, Schola Xanthi, Schola Medicorum)",
        "Lanciani FUR (1893-1901), Sheets 22 & 29 (Forum Romanum and Palatine/Circus collegial precincts)",
        "Claridge, Rome: An Oxford Archaeological Guide (2010), Palatine South Slope (Schola Praeconum)",
        "CIL VI 103 (Schola Xanthi dedication) & CIL XIV 2112 (Lex Collegii Dianae et Antinoi); Ostia comparanda: Templum Fabrum Tignuariorum V.xi.1 & Caseggiato dei Triclini I.xii.1",
      ],
      districtTag: "Forum Boarium, Campus Martius & Regiones IV-XIV",
      audit: {
        passed: true,
        auditedBy: "critic-c13",
        vertexCount: 9870,
        triangleCount: 4690,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Verified strict TS/ESLint cleanliness, 11-arg k.cyl usage, grounding at ctx.y, bounded precinct/apse/wing footprint, and real CIL/Ostia/LTUR citations. Guarded ctx.floors against NaN, clamped 3-storey clerestory arcade springing height cleanly below crown clearance, and enriched both parotid bronze incense tripods with glowing ember domes.",
      },
    },
    cultures: ["roman"],
    matches: (ctx) => ctx.wealth >= 0.55 && ctx.floors <= 3 && ctx.w >= 10,
    weight: 0.18,
    build: buildScholaCollegii,
  },
];
