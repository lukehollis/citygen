// Tiny Glade Roman Urban Vernacular Shard v03 — Patrician Atrium-Peristyle Domus
// Vitruvian aristocratic residence (`Domus Atrium-Peristylium`, 2nd c. BCE – 5th c. CE) for wealthy
// low-rise Roman quarters (Palatine, Aventine, Caelian, Carinae & Quirinal): austere limewash street
// wall with Pompeian-red dado, travertine corner quoins & pedimented ostium portal; inward-sloping
// stepped terracotta compluvium roof over a tetrastyle cerulean impluvium basin; axial columned
// tablinum; and rear Tuscan peristyle garden with spindle cypresses & patinated bronze statue.

import { makeFacadeSurf, TG_ROMAN_PALETTE, TG_SURF, TgCityKit } from "@/art-db/kit/tgCityKit";
import type { VernacularBlueprint, VernacularBuildCtx } from "@/art-db/types";
import { FACADE, mix, shade, type Solid } from "@/worlds/cities/engine/solids";

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Alternating long-and-short Tivoli travertine quoins at exterior corner `(uCorner, vCorner)`. */
function addCornerQuoins(
  k: TgCityKit, uCorner: number, vCorner: number, su: number, sv: number, baseY: number, wallH: number, quoinColor: string
): void {
  const courseH = 0.56;
  const nCourses = Math.max(1, Math.min(16, Math.floor((wallH - 0.16) / courseH)));
  for (let i = 0; i < nCourses; i++) {
    const longU = i % 2 === 0;
    const qw = longU ? 0.52 : 0.32;
    const qd = longU ? 0.32 : 0.52;
    const qc = shade(quoinColor, 0.94 + ((i * 5 + (su > 0 ? 1 : 0) + (sv > 0 ? 2 : 0)) % 4) * 0.025);
    k.box(uCorner - su * (qw / 2 - 0.05), vCorner - sv * (qd / 2 - 0.05), baseY + 0.08 + i * courseH, qw, qd, courseH - 0.04, qc, TG_SURF.travertineAshlar, undefined, 0, true);
  }
}

/** Street-facing ostium portal: pedimented travertine jambs, studded oak fores, threshold & salutatio benches. */
function buildStreetOstium(
  k: TgCityKit, fv: number, frontV: number, baseY: number, floorY: number, wallW: number, wallH: number, stone: string, marble: string, roofBase: string
): void {
  const doorW = clamp(wallW * 0.13, 1.55, 2.35);
  const doorH = clamp(wallH * 0.58, 2.35, 3.05);
  const jambW = 0.34;

  // Threshold slab (limen) & recessed bronze-studded double oak doors (fores)
  k.box(0, frontV + fv * 0.14, baseY, doorW + 1.25, 0.28, floorY - baseY + 0.08, shade(stone, 0.96), TG_SURF.travertineAshlar, TG_SURF.marblePaving, 0, true);
  k.box(0, frontV + fv * 0.03, floorY + 0.04, doorW, 0.08, doorH, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
  k.box(0, frontV + fv * 0.08, floorY + 0.06, 0.08, 0.06, doorH - 0.08, TG_ROMAN_PALETTE.agedBronze, undefined, undefined, 0, true);

  for (const su of [-1, 1]) {
    const ju = su * (doorW / 2 + jambW / 2);
    k.box(su * (doorW * 0.24), frontV + fv * 0.09, floorY + doorH * 0.52, 0.14, 0.06, 0.14, TG_ROMAN_PALETTE.giltBronze, undefined, undefined, 0, true);
    k.box(ju, frontV + fv * 0.1, floorY, jambW, 0.22, doorH + 0.12, marble, TG_SURF.travertineAshlar, undefined, 0, true);
    k.box(ju, frontV + fv * 0.12, floorY + doorH + 0.1, jambW + 0.12, 0.28, 0.18, shade(marble, 1.04), undefined, undefined, 0, true);
  }
  const lintelY = floorY + doorH + 0.28;
  k.box(0, frontV + fv * 0.14, lintelY, doorW + jambW * 2 + 0.42, 0.3, 0.26, shade(marble, 1.02), TG_SURF.travertineAshlar, undefined, 0, true);
  k.gable(0, frontV + fv * 0.14, lintelY + 0.26, doorW + jambW * 2 + 0.56, 0.34, 0.44, shade(roofBase, 0.94), TG_SURF.terracottaRoof, marble, 0, true);

  // Morning salutatio client waiting benches (sedilia) & flanking terracotta herb planters
  const benchSpan = Math.min(2.05, (wallW - doorW - 2.6) * 0.34);
  if (wallW >= 11.0 && benchSpan >= 0.95) {
    for (const su of [-1, 1]) {
      const bu = su * (doorW / 2 + jambW + 0.65 + benchSpan / 2);
      const pu = su * (doorW / 2 + jambW + 0.32);
      k.box(bu, frontV + fv * 0.15, floorY, benchSpan, 0.28, 0.44, shade(stone, 0.94), TG_SURF.travertineAshlar, undefined, 0, true);
      k.box(bu, frontV + fv * 0.15, floorY + 0.44, benchSpan + 0.08, 0.32, 0.08, marble, undefined, TG_SURF.marblePaving, 0, true);
      k.cyl(pu, frontV + fv * 0.14, floorY, 0.16, 0.42, TG_ROMAN_PALETTE.opusBrick, 8, 0.2, undefined, undefined, true);
      k.dome(pu, frontV + fv * 0.14, floorY + 0.4, 0.22, 0.2, TG_ROMAN_PALETTE.mossVelvet, 7, TG_SURF.shrubFoliage, true);
    }
  }
}

/** 4-tier inward-sloping terracotta compluvium apron with oak architrave collar & corner sima spouts. */
function buildCompluviumApron(
  k: TgCityKit, vOf: (s: number) => number, atriumCourtW: number, frontWingD: number, rearAtriumInnerS: number,
  compW: number, compFrontS: number, compRearS: number, atriumTopY: number, compDrop: number, roofBase: string
): number {
  const nTiers = 4;
  const tierDrop = compDrop / nTiers;
  const outerHalfU = atriumCourtW / 2 + 0.08;
  const innerHalfU = compW / 2;

  for (let i = 0; i < nTiers; i++) {
    const tOut = Math.max(0, i / nTiers - 0.06);
    const tIn = (i + 1) / nTiers;
    const uOut = lerp(outerHalfU, innerHalfU, tOut);
    const uIn = lerp(outerHalfU, innerHalfU, tIn);
    const sfOut = lerp(frontWingD - 0.06, compFrontS, tOut);
    const sfIn = lerp(frontWingD - 0.06, compFrontS, tIn);
    const srOut = lerp(rearAtriumInnerS + 0.06, compRearS, tOut);
    const srIn = lerp(rearAtriumInnerS + 0.06, compRearS, tIn);
    const tierY = atriumTopY - 0.14 - i * tierDrop;
    const sideSpanD = Math.max(0.2, srIn - sfIn);

    k.box(0, vOf((sfOut + sfIn) / 2), tierY, uOut * 2, Math.max(0.18, sfIn - sfOut), 0.16, mix(roofBase, k.pickKilnTile(), 0.42), TG_SURF.terracottaRoof, TG_SURF.terracottaRoof);
    k.box(0, vOf((srIn + srOut) / 2), tierY, uOut * 2, Math.max(0.18, srOut - srIn), 0.16, mix(roofBase, k.pickKilnTile(), 0.42), TG_SURF.terracottaRoof, TG_SURF.terracottaRoof);
    for (const su of [-1, 1]) {
      k.box(su * ((uOut + uIn) / 2), vOf((sfIn + srIn) / 2), tierY, Math.max(0.18, uOut - uIn), sideSpanD, 0.16, mix(roofBase, k.pickKilnTile(), 0.42), TG_SURF.terracottaRoof, TG_SURF.terracottaRoof);
    }
  }

  // Aged-oak compluvium framing ring + 4 corner terracotta lion-head rainwater spouts
  const compEaveY = atriumTopY - 0.14 - (nTiers - 1) * tierDrop;
  const beamH = 0.2;
  const beamW = 0.22;
  const beamY = compEaveY - beamH;
  const compSpanD = Math.max(0.6, compRearS - compFrontS);

  k.box(0, vOf(compFrontS - beamW / 2), beamY, compW + beamW * 2, beamW, beamH, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0, true);
  k.box(0, vOf(compRearS + beamW / 2), beamY, compW + beamW * 2, beamW, beamH, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0, true);
  for (const su of [-1, 1]) {
    k.box(su * (compW / 2 + beamW / 2), vOf((compFrontS + compRearS) / 2), beamY, beamW, compSpanD, beamH, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0, true);
    for (const sCorner of [compFrontS + 0.08, compRearS - 0.08]) {
      k.box(su * (compW / 2 - 0.06), vOf(sCorner), compEaveY - 0.02, 0.2, 0.2, 0.24, TG_ROMAN_PALETTE.kilnTiles[0], undefined, undefined, 0, true);
    }
  }
  return beamY;
}

/** 3-course inward-pitched 6-swatch kiln terracotta portico roof over a peristyle walkway. */
function buildSlopedPorticoStrip(
  k: TgCityKit, uCenter: number, vCenter: number, spanAlong: number, depthAcross: number,
  highY: number, lowY: number, slopeAxis: "u" | "v", inwardSign: number, roofBase: string
): void {
  const steps = 3;
  const stepDepth = depthAcross / steps;
  for (let i = 0; i < steps; i++) {
    const sy = lerp(highY, lowY, i / Math.max(1, steps - 1));
    const off = inwardSign * ((i - (steps - 1) / 2) * stepDepth);
    const tileC = mix(roofBase, k.pickKilnTile(), 0.4);
    if (slopeAxis === "u") {
      k.box(uCenter + off, vCenter, sy, stepDepth + 0.08, spanAlong, 0.16, tileC, TG_SURF.terracottaRoof, TG_SURF.terracottaRoof);
    } else {
      k.box(uCenter, vCenter + off, sy, spanAlong, stepDepth + 0.08, 0.16, tileC, TG_SURF.terracottaRoof, TG_SURF.terracottaRoof);
    }
  }
}

function buildPatricianPeristyleDomus(ctx: VernacularBuildCtx): {
  solids: Solid[];
  chimneys: [number, number, number][];
} {
  const k = new TgCityKit(
    { c: ctx.c, L: ctx.w, W: ctx.d, H: ctx.floors * ctx.floorH, rot: ctx.rot, y: ctx.y },
    ctx.rng
  );
  const fv = -Math.sin(ctx.rot) * ctx.front[0] + Math.cos(ctx.rot) * ctx.front[1] >= 0 ? 1 : -1;

  // Strict 0.34m lot margin so eaves, quoins & threshold steps stay bounded within [-w/2,+w/2] x [-d/2,+d/2]
  const wLot = Math.max(6.0, ctx.w || 20);
  const dLot = Math.max(6.0, ctx.d || 24);
  const margin = Math.min(0.34, Math.min(wLot, dLot) * 0.04);
  const wEnv = Math.max(4.8, wLot - margin * 2);
  const dEnv = Math.max(4.8, dLot - margin * 2);
  const halfU = wEnv / 2;
  const halfV = dEnv / 2;
  const baseY = ctx.y;
  const nFloors = clamp(Math.round(ctx.floors || 1), 1, 2);
  const fh = clamp(ctx.floorH || 3.4, 2.8, 4.2);
  const vOf = (s: number): number => fv * (halfV - s);

  const wallColor = mix(
    ctx.wallColor,
    ctx.rng.pick([TG_ROMAN_PALETTE.limewashCream, TG_ROMAN_PALETTE.limewashOchre, TG_ROMAN_PALETTE.limewashApricot]),
    0.58
  );
  const stone = TG_ROMAN_PALETTE.travertine;
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const dadoRed = shade(TG_ROMAN_PALETTE.pompeianRed, 0.96 + ctx.rng() * 0.08);
  const roofBase = mix(ctx.roofColor, k.pickKilnTile(), 0.52);

  // --- 1. Grounded Travertine Foundation Plinth ----------------------------------------------------
  const plinthH = 0.24;
  const floorY = baseY + plinthH;
  k.box(0, 0, baseY, wEnv + 0.16, dEnv + 0.16, plinthH, shade(stone, 0.93), TG_SURF.travertineAshlar, TG_SURF.marblePaving);

  // --- 2. Front Atrium Complex & Rear Peristyle Zoning ---------------------------------------------
  const atriumD = clamp(dEnv * 0.47, 5.4, Math.min(12.8, dEnv - 5.2));
  const periD = Math.max(5.0, dEnv - atriumD);
  const frontWingD = clamp(atriumD * 0.25, 1.35, 2.6);
  const tablinumD = clamp(atriumD * 0.24, 1.3, 2.5);
  const sideWingW = clamp(wEnv * 0.24, 1.75, 4.6);
  const atriumCourtW = Math.max(3.6, wEnv - sideWingW * 2);
  const atriumCourtD = Math.max(2.4, atriumD - frontWingD - tablinumD);
  const atriumCenterS = frontWingD + atriumCourtD / 2;

  const atriumH = nFloors === 2 ? clamp(fh * 1.82, 5.6, 6.9) : clamp(fh * 1.28, 4.1, 5.1);
  const atriumTopY = floorY + atriumH;
  const domusSurf = makeFacadeSurf(FACADE.domus, atriumH / nFloors, floorY, 3.6, true);

  // --- 3. Austere Limewash Street Front, Flanking Alae Wings & Axial Tablinum ----------------------
  k.quoinedWallBox(0, vOf(frontWingD / 2), floorY, wEnv, frontWingD, atriumH, { wallColor, quoinColor: stone, surf: TG_SURF.limewashRender, floors: nFloors, quoins: false });
  for (const su of [-1, 1]) {
    k.quoinedWallBox(su * (halfU - sideWingW / 2), vOf(atriumCenterS), floorY, sideWingW, atriumCourtD, atriumH, { wallColor: shade(wallColor, 0.985), quoinColor: stone, surf: domusSurf, floors: nFloors, quoins: false });
    addCornerQuoins(k, su * halfU, vOf(0), su, fv, floorY, atriumH, stone);
    // Exterior flank Pompeian-red dado strips (non-overlapping with front street dado)
    k.box(su * (halfU + 0.02), vOf(atriumD / 2), floorY + 0.04, 0.06, atriumD - 0.16, 1.18, dadoRed, undefined, undefined, 0, true);
  }
  // Continuous austere Pompeian-red street dado & monumental pedimented ostium portal
  k.box(0, vOf(-0.02), floorY + 0.04, wEnv + 0.08, 0.06, 1.18, dadoRed, undefined, undefined, 0, true);
  buildStreetOstium(k, fv, vOf(0), baseY, floorY, wEnv, atriumH, stone, marble, roofBase);

  // Rear atrium cross-range with open axial tablinum reception room framed by red-footed Tuscan columns
  const tabOpenW = clamp(atriumCourtW * 0.52, 2.4, 4.6);
  const tabSideW = Math.max(1.8, (wEnv - tabOpenW) / 2);
  const tabCenterS = atriumD - tablinumD / 2;
  const tabArchH = clamp(fh * 1.06, 3.3, Math.min(4.1, atriumH - 0.65));

  for (const su of [-1, 1]) {
    k.quoinedWallBox(su * (halfU - tabSideW / 2), vOf(tabCenterS), floorY, tabSideW, tablinumD, atriumH, { wallColor, quoinColor: stone, surf: domusSurf, floors: nFloors, quoins: false });
    addCornerQuoins(k, su * halfU, vOf(atriumD), su, -fv, floorY, atriumH, stone);
    for (const colS of [atriumD - tablinumD + 0.28, atriumD - 0.28]) {
      k.col(su * (tabOpenW / 2 - 0.22), vOf(colS), floorY, 0.17, tabArchH - 0.14, "tuscan", marble, dadoRed, true);
    }
  }
  k.box(0, vOf(tabCenterS), floorY + tabArchH, tabOpenW + 0.12, tablinumD, Math.max(0.55, atriumH - tabArchH), wallColor, domusSurf);
  k.box(0, vOf(tabCenterS), floorY + tabArchH - 0.14, tabOpenW + 0.24, tablinumD + 0.14, 0.16, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0, true);
  k.box(0, vOf(atriumD - 0.22), floorY + tabArchH - 0.42, tabOpenW - 0.36, 0.12, 0.32, TG_ROMAN_PALETTE.awningMadder, TG_SURF.linenCloth, undefined, 0, true);
  k.box(0, vOf(tabCenterS), floorY, tabOpenW, tablinumD, 0.08, shade(marble, 0.96), undefined, TG_SURF.opusSectileSquare);

  // --- 4. Atrium Opus Sectile Floor, Cerulean Impluvium & Tetrastyle Compluvium --------------------
  k.box(0, vOf(atriumCenterS), floorY, atriumCourtW, atriumCourtD, 0.08, shade(marble, 0.95), undefined, TG_SURF.opusSectileSquare);

  const compW = clamp(atriumCourtW * 0.56, 2.2, 6.2);
  const compD = Math.min(Math.max(1.4, atriumCourtD - 0.9), clamp(atriumCourtD * 0.6, 1.5, 4.2));
  const compFrontS = atriumCenterS - compD / 2;
  const compRearS = atriumCenterS + compD / 2;
  const impW = compW + 0.28;
  const impD = compD + 0.28;
  const curbT = 0.24;
  const curbH = 0.34;
  const curbY = floorY + 0.06;

  // Four-bar Carrara marble impluvium basin curb + sunken cerulean rainwater plane
  k.box(0, vOf(atriumCenterS - impD / 2 + curbT / 2), curbY, impW, curbT, curbH, marble, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  k.box(0, vOf(atriumCenterS + impD / 2 - curbT / 2), curbY, impW, curbT, curbH, marble, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  for (const su of [-1, 1]) {
    k.box(su * (impW / 2 - curbT / 2), vOf(atriumCenterS), curbY, curbT, Math.max(0.4, impD - curbT * 2), curbH, marble, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  }
  k.box(0, vOf(atriumCenterS), curbY + 0.04, Math.max(0.6, impW - curbT * 2), Math.max(0.5, impD - curbT * 2), curbH - 0.12, TG_ROMAN_PALETTE.ceruleanWater);
  k.cyl(impW / 2 + 0.36, vOf(atriumCenterS), floorY + 0.08, 0.26, 0.62, marble, 10, 0.24, TG_SURF.travertineAshlar, undefined, true);
  k.mossCushions(-impW / 2 + 0.16, vOf(atriumCenterS + impD * 0.28), curbY + curbH, 0.45, 0.55, 3, 0.18);

  // Perimeter sagging 6-swatch kiln terracotta roofs & 4-tier inward-sloping compluvium apron
  const outerRoofH = clamp(frontWingD * 0.38, 0.72, 1.28);
  const roofSegs = wEnv > 16 ? 3 : 2;
  k.saggingGableRoof(0, vOf(frontWingD / 2), atriumTopY, wEnv, frontWingD, outerRoofH, { roofColor: roofBase, gableWallColor: wallColor, eaveOverhang: 0.22, segments: roofSegs, antefixes: true });
  k.saggingGableRoof(0, vOf(tabCenterS), atriumTopY, wEnv, tablinumD, clamp(tablinumD * 0.38, 0.7, 1.24), { roofColor: shade(roofBase, 0.98), gableWallColor: wallColor, eaveOverhang: 0.2, segments: roofSegs, antefixes: false });
  for (const su of [-1, 1]) {
    k.saggingGableRoof(su * (halfU - sideWingW / 2), vOf(atriumCenterS), atriumTopY, atriumCourtD + 0.24, sideWingW, Math.max(0.62, outerRoofH - 0.08), { roofColor: mix(roofBase, k.pickKilnTile(), 0.3), gableWallColor: wallColor, turn: Math.PI / 2, eaveOverhang: 0.2, segments: 2, antefixes: false });
  }
  const compBeamY = buildCompluviumApron(k, vOf, atriumCourtW, frontWingD, atriumD - tablinumD, compW, compFrontS, compRearS, atriumTopY, 0.56, roofBase);

  // Four tetrastyle Tuscan columns on the impluvium curb supporting the oak compluvium frame
  const tetColBaseY = curbY + curbH;
  const tetColH = Math.max(1.8, compBeamY - tetColBaseY);
  const tetColR = clamp(tetColH * 0.05, 0.16, 0.24);
  for (const su of [-1, 1]) {
    for (const cs of [compFrontS - 0.06, compRearS + 0.06]) {
      k.col(su * (compW / 2 + 0.06), vOf(cs), tetColBaseY, tetColR, tetColH, "tuscan", marble, dadoRed);
    }
  }

  // --- 5. Rear Tuscan Peristyle Garden (Colonnade, Porticoes, Viridarium, Cypresses & Statue) ------
  const ambD = clamp(Math.min(wEnv, periD) * 0.165, 1.35, 2.2);
  const hasRearPavilion = periD >= 7.6 && wEnv >= 12.5;
  const rearZoneD = hasRearPavilion ? clamp(periD * 0.25, 2.0, 3.1) : ambD;
  const frontPorticoD = periD >= 7.2 ? ambD : 0;

  const periWallT = 0.44;
  const periColH = clamp(fh * 0.94, 2.85, 3.55);
  const ambFloorH = 0.14;
  const ambTopY = floorY + ambFloorH;
  const periArchY = ambTopY + periColH;
  const periWallH = periColH + 0.72;
  const portHighY = floorY + periWallH - 0.12;
  const portLowY = periArchY + 0.2;
  const gardenWallSurf = makeFacadeSurf(FACADE.domus, periWallH, floorY, 4.2, true);

  // 2nd-storey garden maenianum loggia overlooking the peristyle, positioned clear of front portico roof
  if (nFloors === 2 && wEnv >= 12.0) {
    const loggiaW = clamp(tabOpenW + 1.4, 3.2, Math.min(6.4, wEnv * 0.44));
    const maenY = frontPorticoD > 0
      ? Math.min(atriumTopY - 1.55, portHighY + 0.44)
      : Math.min(atriumTopY - 1.65, floorY + tabArchH + 0.25);
    k.maenianum(0, vOf(atriumD + 0.56), maenY, loggiaW, 1.06, fv > 0 ? Math.PI : 0);
  }

  // Peristyle perimeter walls with interior Pompeian-red dado & rear travertine corner quoins
  for (const su of [-1, 1]) {
    k.box(su * (halfU - periWallT / 2), vOf(atriumD + periD / 2), floorY, periWallT, periD, periWallH, wallColor, gardenWallSurf);
    k.box(su * (halfU - periWallT - 0.03), vOf(atriumD + periD / 2), floorY + 0.12, 0.06, periD - 0.4, 1.05, dadoRed, undefined, undefined, 0, true);
    addCornerQuoins(k, su * halfU, vOf(dEnv), su, -fv, floorY, periWallH, stone);
  }
  k.box(0, vOf(dEnv - periWallT / 2), floorY, wEnv, periWallT, periWallH, wallColor, gardenWallSurf);
  k.box(0, vOf(dEnv - periWallT - 0.03), floorY + 0.12, wEnv - 0.9, 0.06, 1.05, dadoRed, undefined, undefined, 0, true);

  // Marble-paved ambulatory walkways surrounding the central viridarium garden
  const gardenW = Math.max(4.4, wEnv - ambD * 2);
  const gardenStartS = atriumD + frontPorticoD;
  const gardenEndS = dEnv - rearZoneD;
  const gardenD = Math.max(2.6, gardenEndS - gardenStartS);
  const gardenCenterS = (gardenStartS + gardenEndS) / 2;

  for (const su of [-1, 1]) {
    k.box(su * (halfU - ambD / 2), vOf(atriumD + periD / 2), floorY, ambD, periD, ambFloorH, shade(stone, 0.98), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  }
  k.box(0, vOf(dEnv - rearZoneD / 2), floorY, gardenW, rearZoneD, ambFloorH, shade(stone, 0.98), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  if (frontPorticoD > 0) {
    k.box(0, vOf(atriumD + frontPorticoD / 2), floorY, gardenW, frontPorticoD, ambFloorH, shade(stone, 0.98), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  }

  // Tuscan peristyle colonnade (marble shafts painted Pompeian red on lower third) & architraves
  const colU = gardenW / 2 + 0.18;
  const colSStart = frontPorticoD > 0 ? gardenStartS - 0.18 : atriumD + 0.55;
  const colSEnd = gardenEndS + 0.18;
  const periColR = clamp(periColH * 0.055, 0.16, 0.22);
  const nSideCols = Math.max(3, Math.min(7, Math.round((colSEnd - colSStart) / 2.25) + 1));
  const pavW = hasRearPavilion ? clamp(gardenW * 0.46, 4.0, 7.2) : 0;

  for (const su of [-1, 1]) {
    k.colRow(su * colU, vOf(colSStart), su * colU, vOf(colSEnd), nSideCols, ambTopY, periColH, periColR, "tuscan", marble, dadoRed);
    k.box(su * colU, vOf((colSStart + colSEnd) / 2), periArchY, 0.34, Math.max(1.2, colSEnd - colSStart + 0.36), 0.24, marble, TG_SURF.travertineAshlar);
  }

  const nInnerAcross = Math.max(1, Math.min(6, Math.round((colU * 2) / 2.3) - 1));
  for (let i = 0; i < nInnerAcross; i++) {
    const cu = lerp(-colU, colU, (i + 1) / (nInnerAcross + 1));
    if (!hasRearPavilion || Math.abs(cu) > pavW / 2 + 0.25) {
      k.col(cu, vOf(colSEnd), ambTopY, periColR, periColH, "tuscan", marble, dadoRed);
    }
    if (frontPorticoD > 0 && Math.abs(cu) > 1.15) {
      k.col(cu, vOf(colSStart), ambTopY, periColR, periColH, "tuscan", marble, dadoRed);
    }
  }
  if (frontPorticoD > 0) {
    k.box(0, vOf(colSStart), periArchY, colU * 2 + 0.34, 0.34, 0.24, marble, TG_SURF.travertineAshlar);
  }

  // Inward-pitched terracotta portico roofs & optional elevated distyle triclinium exedra pavilion
  const sideRoofStartS = frontPorticoD > 0 ? gardenStartS + 0.24 : atriumD;
  const sideRoofEndS = gardenEndS - 0.24;
  for (const su of [-1, 1]) {
    buildSlopedPorticoStrip(k, su * (halfU - (ambD + 0.22) / 2), vOf((sideRoofStartS + sideRoofEndS) / 2), Math.max(1.0, sideRoofEndS - sideRoofStartS), ambD + 0.24, portHighY, portLowY, "u", -su, roofBase);
  }
  if (frontPorticoD > 0) {
    buildSlopedPorticoStrip(k, 0, vOf(atriumD + (frontPorticoD + 0.22) / 2), wEnv + 0.16, frontPorticoD + 0.24, portHighY, portLowY, "v", -fv, roofBase);
  }

  const rearRoofSpanD = rearZoneD + 0.24;
  if (hasRearPavilion) {
    const flankW = Math.max(0.9, (wEnv - pavW) / 2);
    const flankArchW = Math.max(0.5, colU - pavW / 2 + 0.17);
    const pavH = periWallH + 0.62;
    const pavCenterS = dEnv - rearZoneD / 2;
    for (const su of [-1, 1]) {
      k.box(su * (pavW / 2 + flankArchW / 2), vOf(colSEnd), periArchY, flankArchW, 0.34, 0.24, marble, TG_SURF.travertineAshlar);
      buildSlopedPorticoStrip(k, su * (halfU - flankW / 2), vOf(dEnv - rearRoofSpanD / 2), flankW + 0.12, rearRoofSpanD, portHighY, portLowY, "v", fv, roofBase);
      k.box(su * (pavW / 2 - 0.22), vOf(pavCenterS), floorY, 0.44, rearZoneD, pavH, wallColor, gardenWallSurf);
      k.col(su * (pavW * 0.22), vOf(colSEnd), ambTopY, periColR * 1.08, periColH + 0.35, "tuscan", marble, dadoRed);
    }
    k.box(0, vOf(dEnv - 0.24), floorY, pavW, 0.48, pavH, shade(wallColor, 0.97), gardenWallSurf);
    k.box(0, vOf(dEnv - 0.52), floorY + 0.14, pavW - 0.9, 0.08, periColH * 0.78, dadoRed, undefined, undefined, 0, true);
    const pavArchTopY = ambTopY + periColH + 0.35;
    k.box(0, vOf(colSEnd), pavArchTopY, pavW + 0.22, 0.4, 0.34, marble, TG_SURF.travertineAshlar);
    // Classical marble frieze & projecting dentil cornice closing the entablature cleanly up to the pavilion eaves
    const pavFriezeH = Math.max(0.14, floorY + pavH - (pavArchTopY + 0.34));
    k.box(0, vOf(colSEnd), pavArchTopY + 0.34, pavW + 0.14, 0.36, pavFriezeH * 0.65, shade(marble, 0.95), TG_SURF.travertineAshlar, undefined, 0, true);
    k.box(0, vOf(colSEnd), pavArchTopY + 0.34 + pavFriezeH * 0.65, pavW + 0.34, 0.48, pavFriezeH * 0.35, shade(marble, 1.04), TG_SURF.travertineAshlar, undefined, 0, true);
    k.saggingGableRoof(0, vOf(pavCenterS), floorY + pavH, pavW + 0.18, rearZoneD, clamp(rearZoneD * 0.36, 0.68, 1.08), {
      roofColor: mix(roofBase, k.pickKilnTile(), 0.35),
      gableWallColor: marble,
      eaveOverhang: 0.22,
      segments: 2,
      antefixes: true,
    });
  } else {
    k.box(0, vOf(colSEnd), periArchY, colU * 2 + 0.34, 0.34, 0.24, marble, TG_SURF.travertineAshlar);
    buildSlopedPorticoStrip(k, 0, vOf(dEnv - rearRoofSpanD / 2), wEnv + 0.16, rearRoofSpanD, portHighY, portLowY, "v", fv, roofBase);
  }

  // --- 6. Viridarium Parterres, Fountain Labrum, Bronze Statue & Spindle Cypresses -----------------
  const gardenSoilY = floorY + 0.06;
  const pathW = clamp(Math.min(gardenW, gardenD) * 0.18, 0.85, 1.35);
  k.box(0, vOf(gardenCenterS), floorY, gardenW, gardenD, 0.08, "#7b6c50", TG_SURF.beatenEarth, TG_SURF.beatenEarth);
  k.box(0, vOf(gardenCenterS), gardenSoilY, pathW, gardenD - 0.12, 0.05, "#e1d6c0", undefined, TG_SURF.cobbleCourt, 0, true);
  k.box(0, vOf(gardenCenterS), gardenSoilY, gardenW - 0.12, pathW, 0.046, "#e1d6c0", undefined, TG_SURF.cobbleCourt, 0, true);

  const quadW = (gardenW - pathW) / 2 - 0.45;
  const quadD = (gardenD - pathW) / 2 - 0.45;
  if (quadW >= 0.7 && quadD >= 0.65) {
    for (const su of [-1, 1]) {
      for (const sd of [-1, 1]) {
        const qu = su * (pathW / 2 + 0.25 + quadW / 2);
        const qs = gardenCenterS + sd * (pathW / 2 + 0.25 + quadD / 2);
        // Low stone-edged tilled earth parterre topped with organic clipped boxwood/sage shrub mounds
        k.box(qu, vOf(qs), gardenSoilY + 0.02, quadW, quadD, 0.18, "#726348", TG_SURF.beatenEarth, TG_SURF.beatenEarth, 0, true);
        const cols = Math.max(2, Math.min(5, Math.round(quadW / 1.3)));
        const rows = Math.max(1, Math.min(3, Math.round(quadD / 1.2)));
        for (let ci = 0; ci < cols; ci++) {
          for (let ri = 0; ri < rows; ri++) {
            const du = cols === 1 ? 0 : (-0.36 + (0.72 * ci) / (cols - 1)) * quadW;
            const ds = rows === 1 ? 0 : (-0.32 + (0.64 * ri) / (rows - 1)) * quadD;
            const rShrub = Math.min(0.46, Math.min(quadW / (cols * 1.6), quadD / (rows * 1.6)) * 0.95);
            const hShrub = 0.28 + ((ci + ri) % 3) * 0.08;
            k.dome(qu + du, vOf(qs + ds), gardenSoilY + 0.18, Math.max(0.20, rShrub), hShrub, (ci + ri) % 2 === 0 ? "#4f6f33" : "#5e7d41", 7, TG_SURF.shrubFoliage, true);
          }
        }
      }
    }
  }

  // Central marble labrum water basin & patinated bronze Roman statue
  const statueH = clamp(Math.min(gardenW, gardenD) * 0.22, 1.45, 2.15);
  const labrumR = Math.min(Math.min(gardenW, gardenD) * 0.27, Math.max(statueH * 0.68, 0.98));
  const bronzeColor = ctx.rng.chance(0.65)
    ? TG_ROMAN_PALETTE.agedBronze
    : mix(TG_ROMAN_PALETTE.agedBronze, TG_ROMAN_PALETTE.verdigris, 0.42);
  k.ring(0, vOf(gardenCenterS), gardenSoilY, labrumR, labrumR, 0.2, 0.36, marble, { seg: 16, surf: TG_SURF.travertineAshlar, detail: true });
  k.cyl(0, vOf(gardenCenterS), gardenSoilY + 0.02, Math.max(0.45, labrumR - 0.16), 0.26, TG_ROMAN_PALETTE.ceruleanWater, 16, undefined, undefined, undefined, true);
  k.statue(0, vOf(gardenCenterS), gardenSoilY + 0.22, statueH, bronzeColor, false, true);

  // Symmetrical Tuscan spindle cypresses (Cupressus sempervirens)
  const baseCyH = clamp(4.6 + (gardenW + gardenD) * 0.11, 4.6, 6.8);
  const cyInsetU = Math.max(0.95, baseCyH * 0.16);
  const cyInsetS = Math.max(0.92, baseCyH * 0.15);
  const cyU = Math.max(labrumR + 0.85, gardenW / 2 - cyInsetU);
  const cySpots: [number, number][] =
    gardenD >= 4.2 && cyU < gardenW / 2 - 0.52
      ? [[-cyU, gardenStartS + cyInsetS], [cyU, gardenStartS + cyInsetS], [-cyU, gardenEndS - cyInsetS], [cyU, gardenEndS - cyInsetS]]
      : [[-Math.min(cyU, gardenW / 2 - 0.62), gardenEndS - Math.min(cyInsetS, gardenD * 0.28)], [Math.min(cyU, gardenW / 2 - 0.62), gardenEndS - Math.min(cyInsetS, gardenD * 0.28)]];
  for (const [cu, cs] of cySpots) {
    k.cypress(cu, vOf(cs), gardenSoilY + 0.02, baseCyH * (0.9 + ctx.rng() * 0.22));
  }

  // --- 7. Tiny Glade Moss Cushions, Climbing Ivy, Krater Urns & Culina Smoke Vent --------------------
  k.mossCushions(labrumR * 0.72, vOf(gardenCenterS - labrumR * 0.52), gardenSoilY + 0.36, 0.55, 0.55, 3, 0.19);
  k.mossCushions(-colU + 0.28, vOf(gardenCenterS + gardenD * 0.24), ambTopY, 0.32, 1.4, 3, 0.2);
  k.climbingIvy(-(halfU - periWallT - 0.04), vOf(gardenCenterS + gardenD * 0.22), floorY + 0.24, periWallH * 0.78, 0);
  k.climbingIvy(halfU - periWallT - 0.04, vOf(gardenCenterS - gardenD * 0.18), floorY + 0.24, periWallH * 0.72, Math.PI);
  k.climbingIvy(hasRearPavilion ? (pavW / 2 + halfU - periWallT) / 2 : -gardenW * 0.28, vOf(dEnv - periWallT - 0.04), floorY + 0.24, periWallH * 0.7, fv > 0 ? Math.PI / 2 : -Math.PI / 2);

  for (const su of [-1, 1]) {
    k.cyl(su * (pathW / 2 + 0.42), vOf(gardenStartS + 0.28), gardenSoilY, 0.18, 0.44, TG_ROMAN_PALETTE.opusBrick, 8, 0.24, undefined, undefined, true);
    k.dome(su * (pathW / 2 + 0.42), vOf(gardenStartS + 0.28), gardenSoilY + 0.42, 0.24, 0.2, TG_ROMAN_PALETTE.mossCrown, 7, TG_SURF.shrubFoliage, true);
  }

  // Kitchen smoke leaves through a hooded vent tile on the tablinum roof's ridge (a domus had no chimney stack; those
  // are medieval)
  const tabRise = clamp(tablinumD * 0.38, 0.7, 1.24);
  const ventU = clamp(-(halfU - Math.min(1.45, sideWingW * 0.52)), -wEnv / 2 + 1.2, wEnv / 2 - 1.2);
  const vent = k.roofSmokeVent(ventU, vOf(tabCenterS), atriumTopY + tabRise - 0.1, 0, 0.9, mix(roofBase, TG_ROMAN_PALETTE.kilnTiles[3], 0.5));
  return {
    solids: k.out,
    chimneys: [vent],
  };
}

export const VERNACULAR_SHARD_V03: VernacularBlueprint[] = [
  {
    meta: {
      id: "vernacular:rome:v03-patrician-peristyle-domus",
      title: "Patrician Atrium-Peristyle Domus",
      latinName: "Domus Atrium-Peristylium",
      category: "vernacular",
      culture: "roman",
      eraSpan: [-200, 476],
      dimensionsM: [20, 24, 7.2],
      materials: [
        "Limewash intonaco over opus testaceum brick & opus reticulatum tufa",
        "Pompeian-red cinnabar painted street & peristyle dado",
        "Tivoli travertine corner quoins, ostium jambs & stylobate",
        "Carrara marble impluvium curb & red-footed Tuscan columns",
        "6-swatch kiln-fired terracotta tegulae & imbrices",
        "Aged oak compluvium collar & bronze-studded fores doors",
        "Patinated bronze garden statue",
      ],
      tinyGladeDetails: [
        "Austere limewash street wall with Pompeian-red dado, alternating travertine quoins, pedimented ostium & salutatio benches",
        "Inward-sloping stepped terracotta compluvium roof with oak collar & corner sima spouts over a cerulean impluvium pool",
        "Tetrastyle Pompeian-red-footed Tuscan atrium columns, marble puteal cistern head & bryophyte moss cushions",
        "Rear Tuscan peristyle garden with inward-pitched tile porticoes, boxwood parterres, spindle cypresses & central bronze statue",
        "Optional 2nd-storey garden maenianum loggia, rear pedimented triclinium exedra, climbing Hedera ivy & smoking culina brick flue",
      ],
      historicalSources: [
        "Vitruvius, De Architectura 6.3–6.5 (atrium tetrastylum, compluvium, impluvium, tablinum, and peristylium proportions)",
        "Lanciani FUR (Forma Urbis Romae, Severan Marble Plan fragments of aristocratic domus on the Caelian, Aventine & Esquiline)",
        "Claridge Rome (Oxford Archaeological Guide: Palatine House of Augustus & Livia, Caelian and Aventine patrician domus)",
        "LTUR II, s.v. 'Domus' (Lexicon Topographicum Urbis Romae, ed. E.M. Steinby)",
        "Platner-Ashby (A Topographical Dictionary of Ancient Rome, aristocratic residential quarters of the Palatine, Carinae & Aventine)",
      ],
      districtTag: "Palatine / Aventine / Caelian / Carinae",
      audit: {
        passed: true,
        auditedBy: "critic-c12",
        vertexCount: 14069,
        triangleCount: 6859,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Closed 0.37m triclinium pavilion entablature frieze/cornice gap under rear gable; eliminated viridarium gravel cross-path coplanar overlap; centered rear peristyle ivy clear of pavilion flank wall; guarded lot envelope against small synthetic widths.",
      },
    },
    cultures: ["roman"],
    matches: (ctx) => ctx.floors <= 2 && ctx.wealth >= 0.62 && ctx.w >= 12 && ctx.d >= 12,
    weight: 3.0,
    build: buildPatricianPeristyleDomus,
  },
];
