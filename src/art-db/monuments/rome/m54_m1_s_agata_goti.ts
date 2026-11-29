// Central Tiny Glade Art Database — Rome Monument Shard `m54`
// Early Christian & Late Antique Roman Basilicas:
// 1. Sant'Agata dei Goti (`m1-s-agata-goti`, c. 465 CE, Quirinal Slope / Subura)
// 2. Santa Bibiana (`m1-s-bibiana`, 468 CE / Bernini 1624–26, Esquiline)
// 3. Santa Balbina (`m1-s-balbina`, c. 595 CE in 4th-c. Roman aula, Lesser Aventine)
// 4. San Lorenzo in Damaso — the old basilica (`m1-s-lorenzo-damaso`, 384–1495 CE, Campus Martius)

import { makeFacadeSurf, TG_ROMAN_PALETTE, TG_SURF, TgCityKit } from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { FACADE, mix, shade, type Solid, type Surface } from "@/worlds/cities/engine/solids";

const P = TG_ROMAN_PALETTE;

// --- Shared Early Christian Basilica & Tiny Glade Craft Helpers -------------------------------------

/** Safe round-arched arcade wall that prevents self-intersecting holes or zero divisions at any scale. */
function safeArcade(
  k: TgCityKit, u: number, v: number, y: number, w: number, d: number, h: number,
  n: number, awFrac: number, ahFrac: number, color: string, turn = 0, surf: Surface = TG_SURF.opusTestaceum
): void {
  if (w < 0.7 || h < 0.95) {
    k.box(u, v, y, Math.max(0.2, w), Math.max(0.2, d), Math.max(0.2, h), color, surf, undefined, turn);
    return;
  }
  const nSafe = Math.max(1, Math.round(n));
  const bay = w / nSafe;
  const maxAw = Math.max(0.24, Math.min(bay * 0.78, (h - 0.56) * 1.55));
  const aw = Math.max(0.24, Math.min(bay * awFrac, maxAw));
  const ah = Math.max(0.16, Math.min(h * ahFrac, h - aw * 0.5 - 0.34));
  k.arcade(u, v, y, w, d, h, nSafe, aw, ah, color, turn, surf);
}

/** Molded gilt-bronze Latin cross finial on a stepped stone orb pedestal. */
function addCrossFinial(k: TgCityKit, u: number, v: number, y: number, scale = 1.0): void {
  const s = Math.max(0.45, scale);
  k.cyl(u, v, y, 0.24 * s, 0.28 * s, P.travertine, 8, 0.16 * s, undefined, undefined, true);
  k.cyl(u, v, y + 0.28 * s, 0.075 * s, 1.45 * s, P.giltBronze, 6, 0.06 * s, undefined, undefined, true);
  k.box(u, v, y + 1.16 * s, 0.13 * s, 0.86 * s, 0.13 * s, P.giltBronze, undefined, undefined, 0, true);
}

/** Framed Early Christian basilica portal with travertine jambs, lintel cornice, and studded oak doors. */
function addBasilicaPortal(k: TgCityKit, u: number, v: number, y: number, doorW: number, doorH: number): void {
  k.box(u, v, y, 0.42, doorW + 0.9, doorH + 0.55, P.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
  k.box(u + 0.1, v, y + doorH + 0.45, 0.62, doorW + 1.35, 0.34, shade(P.travertine, 1.05), TG_SURF.travertineAshlar, undefined, 0, true);
  k.box(u + 0.16, v, y + 0.04, 0.22, doorW, doorH, P.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
  k.box(u + 0.28, v, y + 0.08, 0.08, 0.14, doorH - 0.12, P.agedBronze, undefined, undefined, 0, true);
}

/** Travertine front approach stairs stepping up from ground `y` to `y + baseH` toward `-u`. */
function addFrontStairs(k: TgCityKit, frontU: number, y: number, stairD: number, stairW: number, baseH: number, steps = 4): void {
  const n = Math.max(2, steps);
  for (let i = 0; i < n; i++) {
    const run = stairD * (1 - i / n);
    k.box(frontU + run * 0.5, 0, y, run, stairW, (baseH * (i + 1)) / n, shade(P.travertine, 0.98), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  }
}

/** Octagonal marble atrium *cantharus* fountain with cerulean water disc, bronze jet, and rim moss. */
function addCantharusFountain(k: TgCityKit, u: number, v: number, y: number, radius: number): void {
  const r = Math.max(0.85, radius);
  k.cyl(u, v, y, r * 1.18, 0.26, P.travertineWarm, 8, r * 1.14, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  k.ring(u, v, y + 0.26, r, r, Math.max(0.24, r * 0.22), 0.72, P.carraraMarble, { seg: 8, surf: TG_SURF.travertineAshlar, top: TG_SURF.marblePaving });
  k.cyl(u, v, y + 0.26, r * 0.8, 0.56, P.ceruleanWater, 8);
  k.cyl(u, v, y + 0.26, r * 0.16, 1.25, P.carraraMarble, 8, r * 0.11, undefined, undefined, true);
  k.cyl(u, v, y + 1.46, r * 0.34, 0.24, P.agedBronze, 8, r * 0.22, undefined, undefined, true);
  k.dome(u, v, y + 1.68, r * 0.16, 0.28, P.giltBronze, 8, undefined, true);
  k.mossCushions(u, v, y + 0.28, r * 1.5, r * 1.5, 4, 0.26);
}

/** Twin-arched Roman brick bell-gable (*campanile a vela*) perched on a basilica shoulder. */
function addBellGable(k: TgCityKit, u: number, v: number, y: number, h: number, brickC: string, roofC: string): void {
  safeArcade(k, u, v, y, 2.75, 0.68, h, 2, 0.54, 0.5, brickC, 0, TG_SURF.opusTestaceum);
  k.gable(u, v, y + h, 3.0, 0.92, 0.74, roofC, TG_SURF.terracottaRoof, brickC, 0);
  addCrossFinial(k, u, v, y + h + 0.72, 0.52);
}

/** Medieval Romanesque brick *campanile* with travertine quoins, twin arcaded *bifora* belfry tiers, and tiled cap. */
function addRomanCampanile(k: TgCityKit, u: number, v: number, y: number, tw: number, totalH: number, brickC: string, roofC: string): void {
  const shaftH = totalH * 0.54;
  const stageH = (totalH * 0.34) / 2;
  const roofH = Math.max(1.3, totalH * 0.12);
  k.box(u, v, y, tw + 0.26, tw + 0.26, 1.2, shade(P.travertine, 0.94), TG_SURF.travertineAshlar);
  k.quoinedWallBox(u, v, y + 1.2, tw, tw, Math.max(1.5, shaftH - 1.2), { wallColor: brickC, quoinColor: P.travertine, surf: TG_SURF.opusTestaceum, floors: 3, quoins: true });
  for (let s = 0; s < 2; s++) {
    const sy = y + shaftH + s * stageH;
    const off = tw * 0.5 - 0.2;
    k.box(u, v, sy - 0.1, tw + 0.32, tw + 0.32, 0.22, P.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
    k.box(u, v, sy + 0.1, tw - 0.72, tw - 0.72, stageH - 0.2, "#3a2e26");
    for (const sgn of [-1, 1]) {
      safeArcade(k, u, v + sgn * off, sy + 0.1, tw, 0.38, stageH - 0.12, 2, 0.58, 0.5, brickC, 0);
      k.col(u, v + sgn * (off + 0.04), sy + 0.15, 0.09, stageH * 0.62, "plain", P.carraraMarble, undefined, true);
      safeArcade(k, u + sgn * off, v, sy + 0.1, tw, 0.38, stageH - 0.12, 2, 0.58, 0.5, brickC, Math.PI / 2);
      k.col(u + sgn * (off + 0.04), v, sy + 0.15, 0.09, stageH * 0.62, "plain", P.carraraMarble, undefined, true);
    }
  }
  const topY = y + shaftH + stageH * 2;
  k.box(u, v, topY, tw + 0.4, tw + 0.4, 0.26, P.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
  k.pyr(u, v, topY + 0.26, tw + 0.52, tw + 0.52, roofH, roofC, TG_SURF.terracottaRoof);
  addCrossFinial(k, u, v, topY + 0.26 + roofH - 0.08, 0.78);
}

/** Triple-arched street entrance gatehouse / propylaeum closing the front (+u) side of an atrium. */
function addAtriumGatehouse(
  k: TgCityKit, courtEnd: number, yBase: number, usableW: number, gateD: number, gateH: number,
  wallC: string, roofC: string, pedFrac: number, pedH: number
): void {
  const gateU = courtEnd - gateD * 0.5 - 0.25;
  safeArcade(k, gateU, 0, yBase, usableW - 0.4, gateD, gateH, 3, 0.49, 0.57, wallC, Math.PI / 2, TG_SURF.travertineAshlar);
  k.box(gateU, 0, yBase + gateH, gateD + 0.3, usableW - 0.1, 0.3, shade(P.travertine, 1.03), TG_SURF.grandAshlar);
  k.saggingGableRoof(gateU, 0, yBase + gateH + 0.3, usableW - 0.3, gateD + 0.1, pedH * 0.58, {
    roofColor: shade(roofC, 0.96), gableWallColor: wallC, turn: Math.PI / 2, sagAmount: 0.08, eaveOverhang: 0.2, segments: 2,
  });
  k.gable(gateU, 0, yBase + gateH + 0.3, gateD + 0.4, usableW * pedFrac, pedH, roofC, TG_SURF.terracottaRoof, wallC, 0);
  addCrossFinial(k, gateU + gateD * 0.3, 0, yBase + gateH + 0.3 + pedH, 0.75);
}

/** Colonnaded atrium flank walk with outer brick wall, spolia marble colonnade, entablature, and sagging roof. */
function addAtriumPorticoWalk(
  k: TgCityKit, courtU: number, courtStart: number, courtEnd: number, courtL: number, yBase: number,
  usableW: number, walkW: number, portH: number, side: -1 | 1, colStartPad: number,
  order: "ionic" | "corinthian", brickC: string, roofC: string
): void {
  const innerV = side * (usableW * 0.5 - walkW);
  const colSpan = Math.max(3, courtEnd - 2.4 - (courtStart + colStartPad));
  k.box(courtU, side * (usableW * 0.5 - 0.35), yBase, courtL - 0.4, 0.56, portH, shade(brickC, 0.96), TG_SURF.opusTestaceum);
  k.colRow(courtStart + colStartPad, innerV, courtEnd - 2.4, innerV, Math.max(4, Math.round(colSpan / 3.1)), yBase, portH - 0.4, 0.21, order, P.carraraMarble);
  k.box(courtU, innerV, yBase + portH - 0.4, courtL - 0.8, 0.46, 0.4, P.travertine, TG_SURF.travertineAshlar);
  k.saggingGableRoof(courtU, side * (usableW * 0.5 - walkW * 0.5), yBase + portH, courtL - 0.6, walkW - 0.1, 0.98, {
    roofColor: shade(roofC, 1.02), gableWallColor: P.limewashCream, sagAmount: 0.08, eaveOverhang: 0.19, segments: 2,
  });
}

/** Shared three-aisled Early Christian brick basilica shell (plinth, apse, clerestory nave, quoined aisles, sagging roofs). */
function addThreeAisledBasilica(
  k: TgCityKit,
  o: {
    y: number; apseU: number; apseR: number; apseSeg: number; apseBellCap: boolean;
    bodyU: number; bodyL: number; usableW: number; naveW: number; aisleW: number;
    baseH: number; naveH: number; aisleH: number; roofH: number;
    brick: string; plaster: string; roofC: string; roofSegs: number; eaveOverhang: number;
  }
): void {
  const apseH = o.naveH * 0.78;
  k.box(o.bodyU, 0, o.y, o.bodyL + 0.4, o.usableW - 0.14, o.baseH, shade(P.travertine, 0.93), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  k.cyl(o.apseU, 0, o.y, o.apseR + 0.16, o.baseH, shade(P.travertine, 0.93), o.apseSeg, o.apseR + 0.12, TG_SURF.travertineAshlar);
  k.cyl(o.apseU, 0, o.y + o.baseH, o.apseR, apseH, o.brick, o.apseSeg, undefined, TG_SURF.opusTestaceum);
  k.cyl(o.apseU, 0, o.y + o.baseH + apseH - 0.24, o.apseR + 0.22, 0.26, P.travertine, o.apseSeg, undefined, TG_SURF.travertineAshlar, undefined, true);
  for (const ang of [Math.PI * 0.74, Math.PI, Math.PI * 1.26]) {
    k.box(o.apseU + Math.cos(ang) * (o.apseR - 0.08), Math.sin(ang) * (o.apseR - 0.08), o.y + o.baseH + apseH * 0.45, 0.34, 1.25, apseH * 0.35, "#3b3029", undefined, undefined, ang, true);
  }
  if (o.apseBellCap) {
    k.bellConicalRoof(o.apseU, 0, o.y + o.baseH + apseH, o.apseR * 0.98, Math.max(1.8, o.apseR * 0.48), shade(o.roofC, 0.95), TG_SURF.terracottaRoof, o.apseSeg, P.giltBronze);
  } else {
    k.dome(o.apseU, 0, o.y + o.baseH + apseH, o.apseR + 0.1, Math.max(1.5, o.apseR * 0.45), shade(o.roofC, 0.94), o.apseSeg, TG_SURF.terracottaRoof);
  }
  const clereY = o.y + o.baseH + o.aisleH + 0.4;
  const clereH = Math.max(1.9, o.naveH - o.aisleH - 0.4);
  const clereBays = Math.max(3, Math.min(10, Math.round(o.bodyL / 3.4)));
  k.box(o.bodyU, 0, o.y + o.baseH, o.bodyL, o.naveW, o.aisleH + 0.45, o.brick, TG_SURF.opusTestaceum);
  k.box(o.bodyU, 0, clereY, o.bodyL - 0.4, o.naveW - 0.72, clereH - 0.2, "#42342b");
  for (const sv of [-1, 1]) {
    safeArcade(k, o.bodyU, sv * (o.naveW * 0.5 - 0.22), clereY, o.bodyL, 0.44, clereH, clereBays, 0.48, 0.48, shade(o.brick, 1.06), 0);
    k.box(o.bodyU, sv * (o.naveW * 0.5 + 0.04), clereY - 0.14, o.bodyL + 0.16, 0.24, 0.2, P.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
  }
  k.box(o.bodyU, 0, o.y + o.baseH + o.naveH - 0.22, o.bodyL + 0.3, o.naveW + 0.36, 0.24, P.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
  k.saggingGableRoof(o.bodyU, 0, o.y + o.baseH + o.naveH, o.bodyL, o.naveW, o.roofH, {
    roofColor: o.roofC, gableWallColor: o.plaster, sagAmount: Math.min(0.26, o.roofH * 0.09), eaveOverhang: o.eaveOverhang, segments: o.roofSegs, antefixes: true,
  });
  for (const sv of [-1, 1]) {
    const av = sv * (o.naveW * 0.5 + o.aisleW * 0.5);
    k.quoinedWallBox(o.bodyU, av, o.y + o.baseH, o.bodyL - 0.3, o.aisleW, o.aisleH, { wallColor: shade(o.brick, 0.97), quoinColor: P.travertine, surf: TG_SURF.opusTestaceum, floors: 2, quoins: true });
    k.saggingGableRoof(o.bodyU, av, o.y + o.baseH + o.aisleH, o.bodyL - 0.25, o.aisleW - 0.12, Math.max(0.95, o.aisleW * 0.23), {
      roofColor: shade(o.roofC, 0.96), gableWallColor: o.brick, sagAmount: 0.1, eaveOverhang: Math.min(0.22, o.eaveOverhang * 0.78), segments: Math.min(3, o.roofSegs),
    });
  }
}

// --- 1. Sant'Agata dei Goti (`m1-s-agata-goti`) -----------------------------------------------------

const sAgataDeiGoti: MonumentBlueprint = {
  meta: {
    id: "monument:rome:m1-s-agata-goti",
    title: "Sant'Agata dei Goti",
    latinName: "Ecclesia Sanctae Agathae Gothorum (in Subura)",
    category: "monument",
    culture: "roman",
    eraSpan: [465, 2100],
    landmarkIds: ["m1-s-agata-goti"],
    dimensionsM: [49.6, 21.7, 16],
    materials: ["opus testaceum brick", "travertine quoins", "limewash plaster", "granite spolia columns", "kiln terracotta tiles"],
    tinyGladeDetails: [
      "Quadriporticus entrance atrium with central octagonal marble cantharus fountain and cypresses",
      "5th-century octagonal-exterior Ravenna-style brick apse built by Flavius Ricimer",
      "Three-aisled brick nave with recessed clerestory arcades and 6-swatch sagging kiln-tile roofs",
      "12th-century Romanesque brick campanile with bifora marble mullions, ivy runs, and moss cushions",
    ],
    historicalSources: [
      "R. Krautheimer, Corpus Basilicarum Christianarum Romae I (1937), pp. 2–13",
      "M. Armellini, Le chiese di Roma dal secolo IV al XIX (1891)",
      "R. Lanciani, Forma Urbis Romae, tav. 22 (Quirinal / Subura)",
      "A. Claridge, Rome: An Oxford Archaeological Guide (2010); Gregory I, Dialogi 3.30",
    ],
    districtTag: "Quirinal Slope / Subura",
    audit: {
      passed: true,
      auditedBy: "critic-c09",
      vertexCount: 15888,
      triangleCount: 7326,
      zeroNaN: true,
      grounded: true,
      footprintBounded: true,
      tinyGladeScore: 9,
      notes: "Added full-width terracotta roof over atrium gatehouse wings and relocated aisle moss cushions and climbing ivy from buried interior coordinates onto the exposed exterior south aisle plinth and wall; verified 49.6×21.7×16m bounds, octagonal Ricimer apse, and CBCR I / Lanciani FUR tav. 22 citations.",
    },
  },
  build(ctx: MonumentBuildCtx): Solid[] {
    const k = new TgCityKit(ctx.p, ctx.rng);
    const { L, W, H, y } = ctx.p;
    const padU = Math.min(0.6, L * 0.025);
    const usableW = Math.max(6, W - Math.min(0.6, W * 0.03) * 2);
    const brick = mix(ctx.brick, P.opusBrick, 0.55);
    const roofC = k.pickKilnTile();
    const naveW = usableW * 0.46;
    const aisleW = Math.max(2.2, (usableW - naveW) * 0.5 - 0.15);
    const apseR = Math.min(naveW * 0.44, L * 0.105);
    const apseU = -L / 2 + padU + apseR * 1.1;
    const facadeU = L * 0.14;
    const bodyL = Math.max(8, facadeU - apseU);
    const bodyU = (apseU + facadeU) * 0.5;
    const baseH = 0.85, naveH = H * 0.69, aisleH = naveH * 0.53, roofH = Math.max(2.1, H * 0.23);

    // 1. Ricimer's 3-aisled basilica with 8-sided polygonal Ravenna-style exterior apse
    addThreeAisledBasilica(k, {
      y, apseU, apseR, apseSeg: 8, apseBellCap: true, bodyU, bodyL, usableW, naveW, aisleW,
      baseH, naveH, aisleH, roofH, brick, plaster: P.limewashCream, roofC, roofSegs: 3, eaveOverhang: 0.28,
    });

    // 2. Cream limewash & travertine courtyard façade screen with Ionic columns, oculus & cross
    k.box(facadeU - 0.35, 0, y + baseH, 0.9, usableW - 0.3, aisleH + 0.4, P.limewashCream, makeFacadeSurf(FACADE.temple, aisleH, y + baseH, 3.6, true));
    k.box(facadeU - 0.35, 0, y + baseH + aisleH + 0.3, 0.95, naveW + 0.4, naveH - aisleH - 0.3, P.limewashCream, TG_SURF.travertineAshlar);
    k.gable(facadeU - 0.35, 0, y + baseH + naveH, 1.15, naveW + 0.7, roofH * 0.92, roofC, TG_SURF.terracottaRoof, P.limewashCream, 0);
    for (const sv of [-1, 1]) {
      k.col(facadeU + 0.25, sv * (naveW * 0.44), y + baseH, 0.26, naveH * 0.94, "ionic", P.travertine, undefined, true);
      k.col(facadeU + 0.25, sv * (naveW * 0.22), y + baseH, 0.24, aisleH * 0.92, "ionic", P.travertine, undefined, true);
    }
    addBasilicaPortal(k, facadeU + 0.18, 0, y + baseH, Math.min(2.6, naveW * 0.28), aisleH * 0.66);
    k.box(facadeU + 0.18, 0, y + baseH + aisleH + 1.55, 0.22, 1.85, 1.85, P.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
    k.box(facadeU + 0.26, 0, y + baseH + aisleH + 1.75, 0.18, 1.35, 1.35, "#3f3630", undefined, undefined, 0, true);
    addCrossFinial(k, facadeU - 0.2, 0, y + baseH + naveH + roofH * 0.92, 0.95);

    // 3. 12th-century Romanesque brick campanile & surviving Quadriporticus Atrium (+u)
    const tw = Math.min(4.1, Math.max(2.9, aisleW * 0.76));
    const campU = apseU + tw * 0.72;
    const campV = usableW * 0.5 - tw * 0.5 - 0.22;
    addRomanCampanile(k, campU, campV, y, tw, Math.max(H * 1.32, naveH + 8.2), shade(brick, 1.07), roofC);

    const courtStart = facadeU + 0.6, courtEnd = L / 2 - padU;
    const courtL = Math.max(6, courtEnd - courtStart), courtU = (courtStart + courtEnd) * 0.5;
    const walkW = Math.min(3.1, usableW * 0.16), portH = Math.min(4.8, aisleH * 0.76);
    k.box(courtU, 0, y, courtL, usableW - 0.2, 0.28, P.travertineWarm, TG_SURF.travertineAshlar, TG_SURF.cobbleCourt);
    addAtriumPorticoWalk(k, courtU, courtStart, courtEnd, courtL, y + 0.28, usableW, walkW, portH, -1, 1.2, "ionic", brick, roofC);
    addAtriumPorticoWalk(k, courtU, courtStart, courtEnd, courtL, y + 0.28, usableW, walkW, portH, 1, 1.2, "ionic", brick, roofC);
    addAtriumGatehouse(k, courtEnd, y + 0.28, usableW, Math.min(2.8, courtL * 0.2), portH + 1.3, P.limewashCream, roofC, 0.48, 1.45);
    addCantharusFountain(k, courtU - 0.4, 0, y + 0.28, Math.min(1.65, usableW * 0.085));
    for (const sv of [-1, 1]) k.cypress(courtU + courtL * 0.16, sv * (usableW * 0.5 - walkW - 1.35), y + 0.28, 6.2);
    k.climbingIvy(bodyU - bodyL * 0.18, -(naveW * 0.5 + aisleW + 0.06), y + baseH + 0.1, aisleH * 0.85, -Math.PI / 2);
    k.climbingIvy(campU + tw * 0.5, campV - tw * 0.22, y + 1.2, Math.max(2.4, Math.min(6.5, H * 0.45)), 0);
    k.mossCushions(bodyU, -(naveW * 0.5 + aisleW + 0.16), y + baseH + 0.05, bodyL * 0.55, 0.45, 5, 0.34);
    return k.out;
  },
};

// --- 2. Santa Bibiana (`m1-s-bibiana`) --------------------------------------------------------------

const sBibiana: MonumentBlueprint = {
  meta: {
    id: "monument:rome:m1-s-bibiana",
    title: "Santa Bibiana",
    latinName: "Ecclesia Sanctae Bibianae (in Exquiliis)",
    category: "monument",
    culture: "roman",
    eraSpan: [468, 2100],
    landmarkIds: ["m1-s-bibiana"],
    dimensionsM: [22.8, 18.4, 14],
    materials: ["opus testaceum brick", "travertine ashlar", "warm limewash plaster", "Carrara marble", "kiln terracotta tiles"],
    tinyGladeDetails: [
      "Bernini's first architectural facade (1624–26): 3-bay travertine portico arcade with paired Ionic pilasters",
      "Elevated piano-nobile upper pavilion with crowned Barberini pediment, balustrades, and urn finials",
      "Carrara marble statue homage to Bernini's St. Bibiana framed in the central travertine aedicule",
      "Compact 5th-century 3-aisled Esquiline brick basilica with bell-gable, sagging tile roofs, cypresses, and ivy",
    ],
    historicalSources: [
      "R. Krautheimer, Corpus Basilicarum Christianarum Romae I (1937), pp. 94–96",
      "M. Armellini, Le chiese di Roma (1891); Liber Pontificalis I, 249 (Pope Simplicius, 468 CE)",
      "R. Wittkower, Gian Lorenzo Bernini: The Sculptor of the Roman Baroque (1955)",
      "A. Claridge, Rome: An Oxford Archaeological Guide (2010); Lanciani FUR tav. 24",
    ],
    districtTag: "Esquiline (Horti Liciniani)",
    audit: {
      passed: true,
      auditedBy: "critic-c09",
      vertexCount: 8430,
      triangleCount: 3928,
      zeroNaN: true,
      grounded: true,
      footprintBounded: true,
      tinyGladeScore: 9,
      notes: "Relocated aisle moss cushions and climbing ivy from interior coordinates onto the exposed exterior aisle plinth and flank wall; verified Bernini's 1624-26 two-storey travertine facade, St. Bibiana aedicule statue, Barberini cartouche, 22.8×18.4×14m bounds, and CBCR I / Wittkower / Lanciani FUR tav. 24 citations.",
    },
  },
  build(ctx: MonumentBuildCtx): Solid[] {
    const k = new TgCityKit(ctx.p, ctx.rng);
    const { L, W, H, y } = ctx.p;
    const padU = Math.min(0.55, L * 0.03);
    const usableW = Math.max(6, W - Math.min(0.55, W * 0.032) * 2);
    const brick = mix(ctx.brick, P.opusBrick, 0.55);
    const roofC = k.pickKilnTile();
    const naveW = usableW * 0.47;
    const aisleW = Math.max(2.0, (usableW - naveW) * 0.5 - 0.14);
    const baseH = 0.8, porticoD = Math.min(3.4, L * 0.16), stairD = Math.min(1.6, L * 0.08);
    const porticoFrontU = L / 2 - padU - stairD, porticoU = porticoFrontU - porticoD * 0.5, porticoBackU = porticoFrontU - porticoD;
    const apseR = Math.min(naveW * 0.42, L * 0.13), apseU = -L / 2 + padU + apseR * 1.08;
    const bodyL = Math.max(6, porticoBackU - apseU), bodyU = (apseU + porticoBackU) * 0.5;
    const naveH = H * 0.68, aisleH = naveH * 0.54, roofH = Math.max(1.8, H * 0.22);

    // 1. Compact 5th-century 3-aisled Esquiline brick basilica core + front travertine steps & cypresses
    addThreeAisledBasilica(k, {
      y, apseU, apseR, apseSeg: 16, apseBellCap: false, bodyU, bodyL, usableW, naveW, aisleW,
      baseH, naveH, aisleH, roofH, brick, plaster: P.limewashCream, roofC, roofSegs: 2, eaveOverhang: 0.25,
    });
    k.box(porticoU, 0, y, porticoD + 0.35, usableW - 0.14, baseH, shade(P.travertine, 0.94), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
    const stairW = usableW * 0.72;
    addFrontStairs(k, porticoFrontU, y, stairD, stairW, baseH, 4);
    const cheekW = Math.max(0.7, (usableW - stairW) * 0.5 - 0.2);
    for (const sv of [-1, 1]) {
      const cv = sv * (usableW * 0.5 - cheekW * 0.5 - 0.15);
      k.box(porticoFrontU + stairD * 0.45, cv, y, stairD * 0.9, cheekW, baseH * 1.15, P.travertine, TG_SURF.travertineAshlar);
      k.cypress(porticoFrontU + stairD * 0.45, cv, y + baseH * 1.15, Math.min(5.2, H * 0.38));
    }

    // 2. Bernini's 1624–26 Two-Storey Early Baroque Travertine & Limewash Façade (+u)
    const lowerH = Math.max(4.6, aisleH * 1.06), upperH = Math.max(3.6, naveH - lowerH + 0.9);
    const facW = usableW - 0.2, upperW = Math.min(facW * 0.62, naveW + 2.4);
    k.box(porticoU - porticoD * 0.22, 0, y + baseH, porticoD * 0.52, facW - 0.8, lowerH - 0.3, "#433830");
    addBasilicaPortal(k, porticoBackU + 0.15, 0, y + baseH, Math.min(2.2, naveW * 0.28), lowerH * 0.64);
    safeArcade(k, porticoFrontU - 0.45, 0, y + baseH, facW, 0.9, lowerH, 3, 0.56, 0.56, P.travertine, Math.PI / 2, TG_SURF.grandAshlar);
    for (const sv of [-1, 1]) k.box(porticoU, sv * (facW * 0.5 - 0.38), y + baseH, porticoD, 0.76, lowerH, P.limewashCream, TG_SURF.travertineAshlar);
    for (const frac of [-0.46, -0.18, 0.18, 0.46]) k.col(porticoFrontU + 0.02, facW * frac, y + baseH, 0.26, lowerH * 0.96, "ionic", shade(P.travertine, 1.03), undefined, true);
    k.box(porticoU, 0, y + baseH + lowerH, porticoD + 0.42, facW + 0.32, 0.55, shade(P.travertine, 1.05), TG_SURF.grandAshlar);

    // Upper piano-nobile pavilion with paired Corinthian pilasters, St. Bibiana aedicule & Barberini pediment
    const upperY = y + baseH + lowerH + 0.55;
    k.box(porticoU, 0, upperY, porticoD * 0.88, upperW, upperH, P.limewashCream, makeFacadeSurf(FACADE.temple, upperH, upperY, upperW / 3, false));
    for (const frac of [-0.46, -0.2, 0.2, 0.46]) k.col(porticoFrontU - 0.12, upperW * frac, upperY, 0.22, upperH * 0.94, "corinthian", P.travertine, undefined, true);
    k.box(porticoFrontU - 0.14, 0, upperY + 0.42, 0.34, Math.min(2.1, upperW * 0.24), upperH * 0.68, "#3e352e", undefined, undefined, 0, true);
    k.statue(porticoFrontU - 0.02, 0, upperY + 0.52, Math.min(2.25, upperH * 0.56), P.carraraMarble, false, false);
    const pedY = upperY + upperH, pedH = Math.max(1.4, upperW * 0.16);
    k.box(porticoU, 0, pedY, porticoD + 0.2, upperW + 0.4, 0.38, shade(P.travertine, 1.04), TG_SURF.grandAshlar);
    k.gable(porticoU, 0, pedY + 0.38, porticoD * 0.95, upperW + 0.3, pedH, roofC, TG_SURF.terracottaRoof, P.travertine, 0);
    // Vertical gilded Barberini heraldic cartouche centered on the pediment tympanum
    k.box(porticoFrontU - 0.04, 0, pedY + 0.58, 0.18, 0.9, 0.72, P.giltBronze, undefined, undefined, 0, true);
    addCrossFinial(k, porticoFrontU - 0.15, 0, pedY + 0.38 + pedH, 0.82);

    const wingW = Math.max(1.2, (facW - upperW) * 0.5 - 0.15);
    for (const sv of [-1, 1]) {
      const wv = sv * (upperW * 0.5 + wingW * 0.5 + 0.08);
      k.box(porticoFrontU - 0.32, wv, upperY, 0.42, wingW, 1.15, P.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
      k.box(porticoFrontU - 0.32, wv, upperY + 1.15, 0.52, wingW + 0.1, 0.18, shade(P.travertine, 1.05), undefined, undefined, 0, true);
      k.cyl(porticoFrontU - 0.32, sv * (facW * 0.5 - 0.35), upperY + 1.33, 0.24, 0.85, P.travertine, 8, 0.14, undefined, undefined, true);
    }

    // 3. Brick bell-gable (*campaniletto*), Esquiline ivy & travertine plinth moss
    addBellGable(k, apseU + 1.75, -(naveW * 0.5 + aisleW * 0.45), y + baseH + aisleH + 0.55, Math.max(3.0, H * 0.26), brick, roofC);
    k.climbingIvy(bodyU - bodyL * 0.15, naveW * 0.5 + aisleW + 0.06, y + baseH + 0.1, aisleH * 0.85, Math.PI / 2);
    k.mossCushions(bodyU, -(naveW * 0.5 + aisleW + 0.16), y + baseH + 0.05, bodyL * 0.6, 0.4, 4, 0.3);
    k.mossCushions(porticoFrontU + 0.2, 0, y + baseH + 0.05, 0.6, stairW * 0.55, 3, 0.24);
    return k.out;
  },
};

// --- 3. Santa Balbina (`m1-s-balbina`) --------------------------------------------------------------

const sBalbina: MonumentBlueprint = {
  meta: {
    id: "monument:rome:m1-s-balbina",
    title: "Santa Balbina",
    latinName: "Titulus Sanctae Balbinae (in Aventino Minore)",
    category: "monument",
    culture: "roman",
    eraSpan: [595, 2100],
    landmarkIds: ["m1-s-balbina"],
    dimensionsM: [41.4, 15.9, 16],
    materials: ["opus testaceum brick", "travertine stringcourses", "warm ochre limewash", "kiln terracotta roof tiles"],
    tinyGladeDetails: [
      "Authentic single-nave 4th-century Roman reception hall (aula) plan without colonnaded side aisles",
      "Alternating rectangular buttress piers and semicircular apsidal side-niche housings along both flanks",
      "Monumental upper thermal clerestory arcade under a deep 6-swatch sagging kiln terracotta gable roof",
      "Three-arched narthex entrance loggia, brick bell-gable, Aventine cypresses, climbing ivy, and plinth moss",
    ],
    historicalSources: [
      "R. Krautheimer, Corpus Basilicarum Christianarum Romae I (1937), pp. 83–93",
      "M. Armellini, Le chiese di Roma (1891); Roman Synod of 595 CE (Pope Gregory I)",
      "E. M. Steinby (ed.), LTUR II (1995), s.v. Domus: L. Fabius Cilo",
      "A. Claridge, Rome: An Oxford Archaeological Guide (2010); Lanciani FUR tav. 41",
    ],
    districtTag: "Lesser Aventine (Piccolo Aventino)",
    audit: {
      passed: true,
      auditedBy: "critic-c09",
      vertexCount: 10131,
      triangleCount: 4587,
      zeroNaN: true,
      grounded: true,
      footprintBounded: true,
      tinyGladeScore: 9,
      notes: "Corrected narthex loggia roof orientation to transverse ridge parallel to facade (turn=PI/2) and offset flank climbing ivy outside the niche/buttress plane; verified authentic aisleless 4th-c. Roman aula plan, thermal clerestory, 41.4×15.9×16m bounds, and CBCR I / LTUR II / Lanciani FUR tav. 41 citations.",
    },
  },
  build(ctx: MonumentBuildCtx): Solid[] {
    const k = new TgCityKit(ctx.p, ctx.rng);
    const { L, W, H, y } = ctx.p;
    const padU = Math.min(0.6, L * 0.025);
    const usableW = Math.max(6, W - Math.min(0.55, W * 0.035) * 2);
    const brick = mix(ctx.brick, P.opusBrick, 0.65);
    const roofC = k.pickKilnTile();
    const nicheOut = Math.min(1.05, usableW * 0.075);
    const hallW = Math.max(5.5, usableW - nicheOut * 2);
    const baseH = 1.05, lowerH = H * 0.37, upperH = H * 0.31, wallTopY = y + baseH + lowerH + upperH, roofH = Math.max(2.1, H * 0.23);
    const stairD = Math.min(1.8, L * 0.055), porticoD = Math.min(3.5, L * 0.1);
    const porticoFrontU = L / 2 - padU - stairD, porticoBackU = porticoFrontU - porticoD, porticoU = porticoFrontU - porticoD * 0.5;
    const apseR = Math.min(hallW * 0.45, L * 0.13), apseU = -L / 2 + padU + apseR * 1.06;
    const hallL = Math.max(10, porticoBackU - apseU), hallU = (apseU + porticoBackU) * 0.5;

    // 1. Heavy Lesser Aventine foundation podium + semicircular 3-window brick apse (-u)
    k.box(hallU + porticoD * 0.45, 0, y, hallL + porticoD + 0.2, usableW - 0.2, baseH, shade(P.travertine, 0.92), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
    const apseH = lowerH + upperH * 0.82;
    k.cyl(apseU, 0, y, apseR + 0.16, baseH, shade(P.travertine, 0.92), 20, undefined, TG_SURF.travertineAshlar);
    k.cyl(apseU, 0, y + baseH, apseR, apseH, brick, 20, undefined, TG_SURF.opusTestaceum);
    k.cyl(apseU, 0, y + baseH + apseH - 0.24, apseR + 0.22, 0.26, P.travertine, 20, undefined, TG_SURF.travertineAshlar, undefined, true);
    for (const ang of [Math.PI * 0.72, Math.PI, Math.PI * 1.28]) {
      k.box(apseU + Math.cos(ang) * (apseR - 0.08), Math.sin(ang) * (apseR - 0.08), y + baseH + lowerH + 0.35, 0.34, 1.35, upperH * 0.55, "#382d26", undefined, undefined, ang, true);
    }
    k.dome(apseU, 0, y + baseH + apseH, apseR + 0.1, Math.max(1.7, apseR * 0.42), shade(roofC, 0.94), 20, TG_SURF.terracottaRoof);

    // 2. Single-nave 4th-century Roman aula with alternating semicircular niches & battered buttress piers
    k.quoinedWallBox(hallU, 0, y + baseH, hallL, hallW, lowerH, { wallColor: brick, quoinColor: P.travertine, surf: TG_SURF.opusTestaceum, floors: 2, quoins: true });
    const nicheBays = Math.max(4, Math.min(6, Math.round(hallL / 4.2)));
    const bayStep = hallL / nicheBays;
    for (const sv of [-1, 1]) {
      for (let i = 0; i < nicheBays; i++) {
        const nu = apseU + bayStep * (i + 0.5), edgeV = sv * (hallW * 0.5);
        if (i % 2 === 0) {
          const nr = Math.min(nicheOut * 0.92, bayStep * 0.34);
          k.cyl(nu, edgeV, y + baseH, nr, lowerH * 0.92, shade(brick, 0.96), 12, undefined, TG_SURF.opusTestaceum);
          k.dome(nu, edgeV, y + baseH + lowerH * 0.92, nr + 0.06, nr * 0.52, shade(roofC, 0.96), 12, TG_SURF.terracottaRoof);
        } else {
          k.frustum(nu, edgeV + sv * (nicheOut * 0.42), y + baseH, bayStep * 0.56, nicheOut * 0.92, lowerH * 0.94, bayStep * 0.5, nicheOut * 0.72, P.opusBrickDark, TG_SURF.opusTestaceum);
          k.box(nu, edgeV + sv * (nicheOut * 0.4), y + baseH + lowerH * 0.94, bayStep * 0.58, nicheOut * 0.85, 0.22, P.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
        }
      }
    }
    k.box(hallU, 0, y + baseH + lowerH - 0.1, hallL + 0.3, hallW + 0.42, 0.28, P.travertine, TG_SURF.travertineAshlar);

    // 3. Monumental upper Roman thermal clerestory arcade + sagging 6-swatch terracotta gable roof
    const clereY = y + baseH + lowerH + 0.18;
    const clereBays = Math.max(5, Math.min(8, Math.round(hallL / 3.4)));
    k.box(hallU, 0, clereY, hallL - 0.4, hallW - 0.76, upperH - 0.24, "#40332b");
    for (const sv of [-1, 1]) safeArcade(k, hallU, sv * (hallW * 0.5 - 0.24), clereY, hallL, 0.48, upperH - 0.18, clereBays, 0.54, 0.5, shade(brick, 1.06), 0);
    k.box(hallU, 0, wallTopY - 0.22, hallL + 0.32, hallW + 0.42, 0.24, P.travertine, TG_SURF.travertineAshlar);
    k.saggingGableRoof(hallU, 0, wallTopY, hallL, hallW, roofH, { roofColor: roofC, gableWallColor: P.limewashOchre, sagAmount: 0.24, eaveOverhang: 0.34, segments: 4, antefixes: true });
    k.box(porticoBackU - 0.3, 0, clereY, 0.72, hallW, upperH, P.limewashOchre, TG_SURF.travertineAshlar);
    for (const dv of [-hallW * 0.24, 0, hallW * 0.24]) k.box(porticoBackU + 0.04, dv, clereY + upperH * 0.28, 0.24, 1.25, upperH * 0.52, "#3a2f28", undefined, undefined, 0, true);
    addCrossFinial(k, porticoBackU - 0.15, 0, wallTopY + roofH * 0.94, 0.9);

    // 4. Three-arched narthex loggia, broad travertine front steps, bell-gable & Aventine greenery
    const loggiaH = Math.max(4.4, lowerH * 0.96);
    k.box(porticoU - porticoD * 0.2, 0, y + baseH, porticoD * 0.55, hallW - 0.5, loggiaH - 0.2, "#40342c");
    addBasilicaPortal(k, porticoBackU + 0.14, 0, y + baseH, Math.min(2.4, hallW * 0.22), loggiaH * 0.66);
    safeArcade(k, porticoFrontU - 0.42, 0, y + baseH, hallW + 0.3, 0.84, loggiaH, 3, 0.56, 0.54, P.travertine, Math.PI / 2, TG_SURF.travertineAshlar);
    for (const sv of [-1, 1]) k.box(porticoU, sv * (hallW * 0.5 - 0.2), y + baseH, porticoD, 0.7, loggiaH, brick, TG_SURF.opusTestaceum);
    k.saggingGableRoof(porticoU, 0, y + baseH + loggiaH, hallW + 0.4, porticoD, 1.05, { roofColor: shade(roofC, 0.97), gableWallColor: P.travertine, turn: Math.PI / 2, sagAmount: 0.08, eaveOverhang: 0.22, segments: 2 });
    addFrontStairs(k, porticoFrontU, y, stairD, hallW * 0.76, baseH, 4);
    addBellGable(k, porticoBackU - 2.4, -(hallW * 0.5 - 0.55), wallTopY - 0.1, 3.1, brick, roofC);
    for (const sv of [-1, 1]) k.cypress(porticoFrontU + stairD * 0.42, sv * (usableW * 0.5 - 0.85), y, 6.0);
    k.climbingIvy(hallU - hallL * 0.16, -(hallW * 0.5 + nicheOut * 0.52), y + baseH + 0.2, lowerH + upperH * 0.55, -Math.PI / 2);
    k.climbingIvy(hallU + hallL * 0.22, hallW * 0.5 + nicheOut * 0.52, y + baseH + 0.2, lowerH * 0.95, Math.PI / 2);
    k.mossCushions(hallU, -(hallW * 0.5 + 0.2), y + baseH + 0.05, hallL * 0.65, 0.45, 6, 0.32);
    return k.out;
  },
};

// --- 4. San Lorenzo in Damaso — the old basilica (`m1-s-lorenzo-damaso`) ----------------------------

const sLorenzoInDamaso: MonumentBlueprint = {
  meta: {
    id: "monument:rome:m1-s-lorenzo-damaso",
    title: "San Lorenzo in Damaso (the old basilica)",
    latinName: "Basilica Sancti Laurentii in Damaso (Archivum Ecclesiae Romanae)",
    category: "monument",
    culture: "roman",
    eraSpan: [384, 1495],
    landmarkIds: ["m1-s-lorenzo-damaso"],
    dimensionsM: [55, 30, 18],
    materials: ["opus testaceum brick", "Cipollino & Carrara spolia marble", "travertine ashlar", "gilt mosaic stucco", "kiln terracotta tiles"],
    tinyGladeDetails: [
      "Monumental 384 CE Damasian 3-aisled basilica with flanking pastophoria and triple-window semicircular apse",
      "5-bay spolia Cipollino & Carrara Corinthian narthex echoing Damasus's 'dextra laevaque columnas' inscription",
      "Two-storey Papal Archive wing (Archivum Ecclesiae Romanae) and Fons Damasi cantharus fountain in the atrium",
      "Medieval Romanesque brick campanile, umbrella stone pine, cypresses, climbing ivy, and bryophyte moss",
    ],
    historicalSources: [
      "R. Krautheimer, Corpus Basilicarum Christianarum Romae II (1959), pp. 147–153",
      "C. L. Frommel & M. Pentiricci (eds.), L'antica basilica di San Lorenzo in Damaso (2009)",
      "M. Armellini, Le chiese di Roma (1891); Damasus I, Epigrammata 57 (Archivis fateor...)",
      "R. Lanciani, Forma Urbis Romae, tav. 21 (Campus Martius / Theatrum Pompei); LTUR III",
    ],
    districtTag: "Campus Martius (ad Theatrum Pompei)",
    audit: {
      passed: true,
      auditedBy: "critic-c09",
      vertexCount: 20887,
      triangleCount: 9779,
      zeroNaN: true,
      grounded: true,
      footprintBounded: true,
      tinyGladeScore: 9,
      notes: "Fixed 5-bay Corinthian narthex roof orientation (turn=PI/2, clearing upper facade), added full-width terracotta roof over gatehouse wings, and moved aisle moss cushions and climbing ivy to exposed exterior surfaces; verified 55×30×18m bounds (384-1495 CE), Archivum Damasi, Fons Damasi, and CBCR II / Frommel / Lanciani FUR tav. 21 citations.",
    },
  },
  build(ctx: MonumentBuildCtx): Solid[] {
    const k = new TgCityKit(ctx.p, ctx.rng);
    const { L, W, H, y } = ctx.p;
    const padU = Math.min(0.65, L * 0.025);
    const usableW = Math.max(10, W - Math.min(0.65, W * 0.025) * 2);
    const brick = mix(ctx.brick, P.opusBrick, 0.6);
    const roofC = k.pickKilnTile();
    const naveW = usableW * 0.42;
    const aisleW = Math.max(3.2, (usableW - naveW) * 0.5 - 0.16);
    const baseH = 0.95, naveH = H * 0.7, aisleH = naveH * 0.54, roofH = Math.max(2.6, H * 0.23);
    const apseR = Math.min(naveW * 0.44, L * 0.1), apseU = -L / 2 + padU + apseR * 1.08, facadeU = L * 0.13;
    const bodyL = Math.max(12, facadeU - apseU), bodyU = (apseU + facadeU) * 0.5;

    // 1. Grand Damasian 3-aisled basilica + flanking rear *pastophoria* sacristy chapels (-u)
    addThreeAisledBasilica(k, {
      y, apseU, apseR, apseSeg: 24, apseBellCap: false, bodyU, bodyL, usableW, naveW, aisleW,
      baseH, naveH, aisleH, roofH, brick, plaster: P.limewashCream, roofC, roofSegs: 4, eaveOverhang: 0.34,
    });
    const pastoL = Math.max(3.2, apseR * 0.85), pastoU = apseU - pastoL * 0.35;
    for (const sv of [-1, 1]) {
      const pv = sv * (naveW * 0.5 + aisleW * 0.46);
      k.quoinedWallBox(pastoU, pv, y + baseH, pastoL, aisleW * 0.88, aisleH * 0.92, { wallColor: shade(brick, 0.95), quoinColor: P.travertine, surf: TG_SURF.opusTestaceum, floors: 2, quoins: true });
      k.hip(pastoU, pv, y + baseH + aisleH * 0.92, pastoL + 0.4, aisleW * 0.94, Math.max(1.2, aisleW * 0.22), shade(roofC, 0.95), TG_SURF.terracottaRoof);
    }

    // 2. 5-bay spolia Corinthian narthex (Carrara & Cipollino from Pompey's portico) + gilt mosaic gable
    const narthexD = Math.min(3.8, L * 0.075), narthexH = Math.max(5.2, aisleH * 0.86), narthexU = facadeU + narthexD * 0.5;
    k.box(narthexU, 0, y, narthexD + 0.3, usableW - 0.2, baseH, shade(P.travertine, 0.96), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
    addBasilicaPortal(k, facadeU + 0.14, 0, y + baseH, Math.min(2.8, naveW * 0.26), narthexH * 0.7);
    for (const sv of [-1, 1]) addBasilicaPortal(k, facadeU + 0.14, sv * (naveW * 0.5 + aisleW * 0.42), y + baseH, Math.min(1.8, aisleW * 0.26), narthexH * 0.56);
    const nCols = 6;
    for (let i = 0; i < nCols; i++) {
      k.col(facadeU + narthexD - 0.4, (i / Math.max(1, nCols - 1) - 0.5) * (usableW - 2.0), y + baseH, 0.32, narthexH - 0.52, "corinthian", i % 2 === 0 ? P.carraraMarble : P.cipollino);
    }
    k.box(narthexU, 0, y + baseH + narthexH - 0.52, narthexD + 0.3, usableW - 0.3, 0.52, P.travertine, TG_SURF.grandAshlar);
    k.saggingGableRoof(narthexU, 0, y + baseH + narthexH, usableW - 0.4, narthexD, 1.05, { roofColor: shade(roofC, 1.02), gableWallColor: P.travertine, turn: Math.PI / 2, sagAmount: 0.1, eaveOverhang: 0.22, segments: 3 });
    const upperFacY = y + baseH + narthexH + 1.1, upperFacH = Math.max(2.6, y + baseH + naveH - upperFacY);
    k.box(facadeU - 0.2, 0, upperFacY, 0.7, naveW + 0.3, upperFacH, P.limewashCream, TG_SURF.travertineAshlar);
    k.box(facadeU + 0.14, 0, upperFacY + upperFacH * 0.56, 0.16, naveW * 0.72, upperFacH * 0.32, P.pompeianOchre, undefined, undefined, 0, true);
    for (const dv of [-naveW * 0.25, 0, naveW * 0.25]) k.box(facadeU + 0.18, dv, upperFacY + 0.32, 0.18, 1.15, upperFacH * 0.45, "#3a2f28", undefined, undefined, 0, true);
    addCrossFinial(k, facadeU - 0.15, 0, y + baseH + naveH + roofH * 0.94, 1.05);

    // 3. Atrium + Two-Storey Papal Archive Wing (*Archivum Damasi*) + Campanile + Street Propylaeum (+u)
    const courtStart = facadeU + narthexD + 0.25, courtEnd = L / 2 - padU;
    const courtL = Math.max(8, courtEnd - courtStart), courtU = (courtStart + courtEnd) * 0.5, courtH = Math.min(5.2, narthexH * 0.85);
    k.box(courtU, 0, y, courtL, usableW - 0.2, 0.3, P.travertineWarm, TG_SURF.travertineAshlar, TG_SURF.cobbleCourt);
    k.box(courtU, -0.8, y + 0.3, courtL * 0.62, usableW * 0.44, 0.08, P.travertine, undefined, TG_SURF.opusSectileSquare);

    const archW = Math.min(5.2, usableW * 0.2), archV = usableW * 0.5 - archW * 0.5 - 0.15, archH = Math.max(6.8, aisleH * 1.05);
    k.quoinedWallBox(courtU, archV, y + 0.3, courtL - 0.6, archW, archH, {
      wallColor: P.limewashCream, quoinColor: P.travertine, dadoColor: shade(brick, 0.94),
      surf: makeFacadeSurf(FACADE.domus, archH * 0.5, y + 0.3, 3.2, true), floors: 2, quoins: true,
    });
    k.colRow(courtStart + 1.4, archV - archW * 0.5 - 0.12, courtEnd - 2.6, archV - archW * 0.5 - 0.12, Math.max(4, Math.round(courtL / 3.2)), y + 0.3, archH * 0.46, 0.2, "ionic", P.cipollino);
    k.saggingGableRoof(courtU, archV, y + 0.3 + archH, courtL - 0.5, archW, 1.55, { roofColor: shade(roofC, 0.95), gableWallColor: P.limewashCream, sagAmount: 0.14, eaveOverhang: 0.24, segments: 3 });

    const walkW = Math.min(3.5, usableW * 0.13);
    addAtriumPorticoWalk(k, courtU, courtStart, courtEnd, courtL, y + 0.3, usableW, walkW, courtH, -1, 4.4, "corinthian", brick, roofC);
    const tw = Math.min(4.8, Math.max(3.4, walkW * 1.25));
    addRomanCampanile(k, courtStart + tw * 0.52, -(usableW * 0.5 - tw * 0.5 - 0.22), y, tw, Math.max(H * 1.38, naveH + 10.5), shade(brick, 1.06), roofC);
    addAtriumGatehouse(k, courtEnd, y + 0.3, usableW, Math.min(3.0, courtL * 0.18), courtH + 1.5, P.travertine, roofC, 0.44, 1.65);

    // 4. *Fons Damasi* cantharus fountain + Campus Martius umbrella stone pine, cypresses, ivy & moss
    addCantharusFountain(k, courtU - 0.8, -2.2, y + 0.3, Math.min(1.85, usableW * 0.07));
    k.stonePine(courtU - 0.2, 2.2, y + 0.3, Math.min(8.0, H * 0.44));
    k.cypress(courtU - courtL * 0.22, 4.2, y + 0.3, 6.4);
    k.cypress(courtU + courtL * 0.16, -4.4, y + 0.3, 6.0);
    k.climbingIvy(courtU - courtL * 0.15, archV - archW * 0.5 - 0.06, y + 0.4, archH * 0.72, -Math.PI / 2);
    k.climbingIvy(bodyU - bodyL * 0.2, naveW * 0.5 + aisleW + 0.06, y + baseH + 0.1, aisleH * 0.85, Math.PI / 2);
    k.mossCushions(bodyU, -(naveW * 0.5 + aisleW + 0.16), y + baseH + 0.05, bodyL * 0.5, 0.45, 5, 0.36);
    return k.out;
  },
};

export const MONUMENT_SHARD_M54: MonumentBlueprint[] = [
  sAgataDeiGoti,
  sBibiana,
  sBalbina,
  sLorenzoInDamaso,
];
