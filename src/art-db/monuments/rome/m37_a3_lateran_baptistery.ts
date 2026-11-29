// Tiny Glade Central Art Database — Rome Monument Shard `m37`
// Caelian & Sessorian Imperial Christian Complex:
//   1. Lateran Baptistery (Baptisterium Lateranense, 320 CE / Sixtus III c. 435 CE)
//   2. Sessorian Palace (Palatium Sessorianum, Severan c. 210 CE / Empress Helena c. 320 CE)
//   3. Santa Croce in Gerusalemme (Basilica Sessoriana / Hierusalem, 325 CE)
//   4. Amphitheatrum Castrense (Severan court amphitheater c. 220 CE, integrated into Aurelian Wall 271 CE)

import { makeFacadeSurf, TG_ROMAN_PALETTE, TG_SURF, TgCityKit } from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { FACADE, mix, shade, type Solid } from "@/worlds/cities/engine/solids";

const P = TG_ROMAN_PALETTE;
const OCT_TURN = Math.PI / 8;

/** Gilt-bronze Constantinian cross finial (orb + vertical shaft + crossbar). */
function addBronzeCross(k: TgCityKit, u: number, v: number, y: number, h: number): void {
  k.cyl(u, v, y, h * 0.14, h * 0.18, P.giltBronze, 8, h * 0.08, undefined, undefined, true);
  k.box(u, v, y + h * 0.14, h * 0.11, h * 0.11, h * 0.86, P.giltBronze, undefined, undefined, 0, true);
  k.box(u, v, y + h * 0.66, h * 0.1, h * 0.56, h * 0.11, P.giltBronze, undefined, undefined, 0, true);
}

/** 1. Lateran Baptistery — Octagonal brick ambulatory, Sixtus III's porphyry clerestory & biapsidal narthex. */
function buildLateranBaptistery(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;
  const brick = mix(ctx.brick, P.opusBrick, 0.72);
  const trav = P.travertine;
  const marble = P.carraraMarble;
  const roofC = k.pickKilnTile();

  // Flat-aligned octagon (`turn = pi/8`) so the +u biapsidal narthex butts flush against an orthogonal face
  const octR = Math.max(4.5, Math.min(L * 0.39, W * 0.445));
  const ap = octR * Math.cos(OCT_TURN);
  const sideLen = 2 * octR * Math.sin(OCT_TURN);
  const octU = -L * 0.08;
  const plinthH = Math.max(0.85, H * 0.055);
  const topY = y + plinthH;

  // Stepped octagonal travertine plinth over the Severan Domus Faustae bath foundation
  k.ring(octU, 0, y, octR + 0.45, octR + 0.45, octR + 0.35, plinthH * 0.52, shade(trav, 0.94), {
    seg: 8, turn: OCT_TURN, surf: TG_SURF.travertineAshlar, top: TG_SURF.marblePaving,
  });
  k.ring(octU, 0, y + plinthH * 0.52, octR + 0.15, octR + 0.15, octR + 0.05, plinthH * 0.48, trav, {
    seg: 8, turn: OCT_TURN, surf: TG_SURF.travertineAshlar, top: TG_SURF.marblePaving,
  });

  // Lower octagonal brick ambulatory with 3-bay arched windows and corner pilasters
  const ambH = Math.max(4.2, H * 0.42);
  k.ring(octU, 0, topY, octR - 0.35, octR - 0.35, octR * 0.44, ambH, shade(brick, 0.92), {
    seg: 8, turn: OCT_TURN, surf: TG_SURF.opusTestaceum,
  });
  const faceArcW = Math.max(0.65, Math.min(((sideLen * 0.86) / 3) * 0.62, ambH * 0.38));
  for (let i = 0; i < 8; i++) {
    const faceA = (i * Math.PI) / 4;
    const fx = octU + Math.cos(faceA) * (ap - 0.25);
    const fz = Math.sin(faceA) * (ap - 0.25);
    if (i !== 0) {
      k.box(fx, fz, topY, sideLen * 0.94, 0.55, ambH * 0.44, brick, TG_SURF.opusTestaceum, undefined, faceA + Math.PI / 2);
      k.arcade(fx, fz, topY + ambH * 0.44, sideLen * 0.92, 0.52, ambH * 0.54, 3, faceArcW, ambH * 0.24, shade(brick, 1.03), faceA + Math.PI / 2, TG_SURF.opusTestaceum);
    }
    const vertA = faceA + OCT_TURN;
    const vx = octU + Math.cos(vertA) * (octR - 0.06);
    const vz = Math.sin(vertA) * (octR - 0.06);
    k.box(vx, vz, topY, 0.72, 0.72, ambH, shade(P.opusBrickDark, 1.04), TG_SURF.opusTestaceum, undefined, vertA, true);
    k.box(vx, vz, topY + ambH * 0.42, 0.82, 0.82, 0.24, trav, TG_SURF.travertineAshlar, undefined, vertA, true);
  }
  k.ring(octU, 0, topY + ambH - 0.25, octR + 0.32, octR + 0.32, 1.15, 0.42, shade(trav, 1.04), {
    seg: 8, turn: OCT_TURN, surf: TG_SURF.travertineAshlar,
  });

  // Stepped octagonal terracotta ambulatory lean-to roof transitioning to the clerestory drum
  const drumR = octR * 0.57;
  const ambRoofH = Math.max(1.2, H * 0.095);
  for (let s = 0; s < 3; s++) {
    const rr = octR + 0.28 - ((octR + 0.28 - drumR) * s) / 3;
    const stepH = ambRoofH / 3;
    k.ring(octU, 0, topY + ambH + 0.14 + s * stepH * 0.92, rr, rr, rr - drumR + 0.35, stepH + 0.08, mix(roofC, k.pickKilnTile(), 0.38), {
      seg: 8, turn: OCT_TURN, surf: TG_SURF.terracottaRoof, top: TG_SURF.terracottaRoof,
    });
  }

  // Octagonal clerestory drum ringed by Sixtus III's 8 imperial porphyry Corinthian columns
  const drumY = topY + ambH + ambRoofH * 0.82;
  const drumH = Math.max(3.2, H * 0.24);
  const drumAp = drumR * Math.cos(OCT_TURN);
  const drumSide = 2 * drumR * Math.sin(OCT_TURN);
  k.ring(octU, 0, drumY, drumR - 0.32, drumR - 0.32, drumR * 0.42, drumH, shade(brick, 0.95), {
    seg: 8, turn: OCT_TURN, surf: TG_SURF.opusTestaceum,
  });
  const clArcW = Math.max(0.48, Math.min(((drumSide * 0.82) / 2) * 0.62, drumH * 0.42));
  for (let i = 0; i < 8; i++) {
    const faceA = (i * Math.PI) / 4;
    k.arcade(octU + Math.cos(faceA) * (drumAp - 0.15), Math.sin(faceA) * (drumAp - 0.15), drumY + drumH * 0.16, drumSide * 0.92, 0.42, drumH * 0.78, 2, clArcW, drumH * 0.38, mix(brick, P.limewashOchre, 0.22), faceA + Math.PI / 2, TG_SURF.opusTestaceum);
    const vertA = faceA + OCT_TURN;
    k.col(octU + Math.cos(vertA) * (drumR + 0.14), Math.sin(vertA) * (drumR + 0.14), drumY + 0.12, Math.max(0.22, drumR * 0.055), drumH * 0.88, "corinthian", P.porphyry, undefined, true);
  }
  k.ring(octU, 0, drumY + drumH - 0.15, drumR + 0.45, drumR + 0.45, 0.95, 0.42, marble, {
    seg: 8, turn: OCT_TURN, surf: TG_SURF.grandAshlar,
  });

  // Stepped octagonal drum collar, lead cupola, octagonal lantern & gilt cross finial
  const domeY = drumY + drumH + 0.25;
  const domeH = Math.max(2.6, y + H - domeY - 1.5);
  k.ring(octU, 0, domeY, drumR + 0.1, drumR + 0.1, 1.2, domeH * 0.26, shade(P.leadDome, 0.94), {
    seg: 8, turn: OCT_TURN, surf: TG_SURF.metalDome,
  });
  k.steppedDome(octU, 0, domeY + domeH * 0.2, drumR * 0.94, domeH * 0.8, {
    stepCount: 3, domeColor: P.leadDome, stepColor: shade(P.leadDome, 0.92), seg: 24,
  });
  const lantY = domeY + domeH * 0.9;
  const lantR = Math.max(1.05, drumR * 0.24);
  k.ring(octU, 0, lantY, lantR, lantR, 0.35, 1.05, marble, { seg: 8, turn: OCT_TURN, detail: true });
  k.bellConicalRoof(octU, 0, lantY + 1.0, lantR * 1.08, 0.95, P.verdigris, TG_SURF.metalDome, 16, P.giltBronze);
  addBronzeCross(k, octU, 0, lantY + 1.95, 1.15);

  // Biapsidal Narthex of Sixtus III on +u with twin porphyry columns & marble steps strictly inside +L/2
  const frontU = octU + ap;
  const porchD = Math.min(3.8, Math.max(2.6, L / 2 - frontU) * 0.68);
  const porchW = Math.min(W * 0.58, sideLen * 1.48);
  const porchU = frontU + porchD * 0.45;
  const porchH = ambH * 0.72;
  k.box(porchU, 0, y, porchD + 0.35, porchW + 0.4, plinthH, trav, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  k.quoinedWallBox(porchU, 0, topY, porchD, porchW, porchH, { wallColor: brick, quoinColor: trav, surf: TG_SURF.opusTestaceum, floors: 2 });
  const apseR = Math.min(porchD * 0.44, Math.max(0.85, (W / 2 - porchW / 2) * 0.72));
  for (const sv of [-1, 1]) {
    const av = sv * (porchW / 2);
    k.cyl(porchU, av, y, apseR + 0.14, plinthH, trav, 14, undefined, TG_SURF.travertineAshlar);
    k.cyl(porchU, av, topY, apseR, porchH * 0.92, shade(brick, 0.97), 14, undefined, TG_SURF.opusTestaceum);
    k.dome(porchU, av, topY + porchH * 0.9, apseR + 0.12, apseR * 0.7, roofC, 14, TG_SURF.terracottaRoof);
  }
  const doorU = porchU + porchD / 2;
  k.box(doorU + 0.04, 0, topY, 0.22, Math.min(3.2, porchW * 0.32), porchH * 0.74, "#3b2c20", TG_SURF.timberGrain, undefined, 0, true);
  for (const sv of [-1, 1]) {
    k.col(doorU + 0.22, sv * Math.min(2.0, porchW * 0.2), topY, 0.3, porchH * 0.84, "corinthian", P.porphyry);
  }
  k.box(doorU + 0.18, 0, topY + porchH * 0.84, 0.65, Math.min(5.2, porchW * 0.52), 0.55, marble, TG_SURF.grandAshlar);
  const stairD = Math.min(1.5, Math.max(0.7, L / 2 - (doorU + 0.28)));
  for (let i = 0; i < 4; i++) {
    const run = (stairD * (i + 1)) / 4;
    k.box(doorU + run / 2, 0, y, run, Math.min(5.6, porchW * 0.56), (plinthH * (4 - i)) / 4, shade(marble, 0.97), undefined, TG_SURF.marblePaving);
  }
  k.saggingGableRoof(porchU, 0, topY + porchH, porchW - 0.1, porchD - 0.1, porchD * 0.42, {
    roofColor: roofC, gableWallColor: trav, turn: Math.PI / 2, eaveOverhang: 0.28, segments: 2, antefixes: true,
  });

  // Cozy Tiny Glade storytelling: ivy on brick faces, moss on travertine plinth & rear cypresses inside bounds
  k.climbingIvy(octU - ap + 0.1, 1.4, topY, ambH * 0.72, Math.PI);
  k.climbingIvy(octU - 1.2, ap - 0.1, topY, ambH * 0.62, Math.PI / 2);
  k.mossCushions(octU, -ap - 0.05, topY + 0.04, 3.4, 0.25, 4, 0.3);
  k.mossCushions(porchU, porchW * 0.32, topY + porchH + 0.1, 0.9, 1.0, 3, 0.26);
  const cypU = Math.max(-L / 2 + 1.5, octU - ap * 0.88);
  const cypV = Math.min(W / 2 - 1.5, ap * 0.96);
  for (const sv of [-1, 1]) k.cypress(cypU, sv * cypV, y, Math.min(9.5, H * 0.46));
  return k.out;
}

/** 2. Sessorian Palace (Palatium Sessorianum) — Severan & Constantinian imperial estate of Empress Helena. */
function buildSessorianPalace(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;
  const brick = mix(ctx.brick, P.opusBrick, 0.75);
  const plaster = P.limewashApricot;
  const trav = P.travertine;
  const marble = P.carraraMarble;
  const roofC = k.pickKilnTile();
  const baseH = 0.8;
  const topY = y + baseH;

  // Terraced Severan precinct podium bounded strictly inside [-L/2, +L/2] x [-W/2, +W/2]
  k.box(0, 0, y, L - 1.2, W - 1.2, baseH, trav, TG_SURF.travertineAshlar, TG_SURF.opusSectileSquare);

  // West Wing: Monumental apse-ended Aula Palatina ("Tempio di Venere e Cupido" audience hall)
  const aulaU = -L * 0.35;
  const aulaV = W * 0.04;
  const aulaW = L * 0.18;
  const aulaD = W * 0.44;
  const aulaH = H * 0.98;
  k.quoinedWallBox(aulaU, aulaV, topY, aulaW, aulaD, aulaH, {
    wallColor: brick, quoinColor: trav, dadoColor: P.pompeianRed, surf: TG_SURF.opusTestaceum, floors: 3,
  });
  const nAulaBays = Math.max(5, Math.min(9, Math.round(aulaD / 6.8)));
  const aulaBay = aulaD / nAulaBays;
  for (const su of [-1, 1]) {
    k.arcade(aulaU + su * (aulaW / 2 + 0.15), aulaV, topY + aulaH * 0.44, aulaD * 0.92, 0.75, aulaH * 0.48, nAulaBays, aulaBay * 0.56, aulaH * 0.24, shade(brick, 1.04), Math.PI / 2, TG_SURF.opusTestaceum);
    for (let i = 0; i <= nAulaBays; i++) {
      const bv = aulaV - aulaD / 2 + 1.2 + ((aulaD - 2.4) * i) / Math.max(1, nAulaBays);
      k.box(aulaU + su * (aulaW / 2 + 0.55), bv, topY, 0.95, 1.15, aulaH * 0.94, P.opusBrickDark, TG_SURF.opusTestaceum, undefined, 0, true);
    }
  }
  k.saggingGableRoof(aulaU, aulaV, topY + aulaH, aulaD - 0.6, aulaW - 0.4, aulaW * 0.18, {
    roofColor: roofC, gableWallColor: trav, turn: Math.PI / 2, eaveOverhang: 0.5, segments: 3, antefixes: true,
  });
  const apseR = Math.min(aulaW * 0.44, W * 0.12);
  const apseV = aulaV - aulaD / 2;
  k.cyl(aulaU, apseV, topY, apseR, aulaH * 0.88, shade(brick, 0.96), 18, undefined, TG_SURF.opusTestaceum);
  k.steppedDome(aulaU, apseV, topY + aulaH * 0.86, apseR + 0.3, apseR * 0.42, { stepCount: 3, domeColor: roofC, stepColor: shade(roofC, 0.92), seg: 18 });
  k.colRow(aulaU - aulaW * 0.34, aulaV + aulaD / 2 + 1.6, aulaU + aulaW * 0.34, aulaV + aulaD / 2 + 1.6, 6, topY, aulaH * 0.56, 0.52, "corinthian", P.porphyry);
  k.box(aulaU, aulaV + aulaD / 2 + 1.2, topY + aulaH * 0.56, aulaW * 0.8, 2.8, 0.95, marble, TG_SURF.grandAshlar);

  // North Wing: Empress Helena's Residential Range & Domed Thermae Helenae Pavilion (flat solaria roofs)
  const northU = L * 0.12;
  const northV = -W * 0.37;
  const northW = L * 0.68;
  const northD = W * 0.16;
  const wingH = H * 0.72;
  k.quoinedWallBox(northU, northV, topY, northW, northD, wingH, {
    wallColor: plaster, quoinColor: trav, dadoColor: P.pompeianOchre, surf: makeFacadeSurf(FACADE.domus, wingH / 2, topY, 4.4, true), floors: 2,
  });
  k.box(northU, northV, topY + wingH, northW + 0.5, northD + 0.5, 0.55, shade(trav, 1.04), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  k.box(northU, northV + northD / 2 - 0.25, topY + wingH + 0.55, northW, 0.45, 0.95, trav, TG_SURF.travertineAshlar, undefined, 0, true);
  const bathU = L * 0.08;
  const bathR = Math.min(northD * 0.52, 9.5);
  k.cyl(bathU, northV, topY + wingH, bathR, H * 0.24, brick, 20, undefined, TG_SURF.opusTestaceum);
  k.steppedDome(bathU, northV, topY + wingH + H * 0.24, bathR + 0.25, H * 0.22, { stepCount: 3, domeColor: P.leadDome, oculusRadius: 1.5, seg: 20 });
  for (const su of [-1, 1]) {
    k.vault(bathU + su * (bathR + 6.5), northV, topY + wingH + 0.3, 10.5, northD * 0.74, H * 0.18, shade(brick, 0.96), 0, TG_SURF.opusTestaceum);
    k.maenianum(bathU + su * (northW * 0.26), northV + northD / 2 + 0.7, topY + wingH * 0.52, 9.5, 1.35, 0);
  }

  // East Wing: Two-tier arcaded courtier quarters with flat solarium terrace & corner belvederes
  const eastU = L * 0.39;
  const eastV = W * 0.02;
  const eastW = L * 0.14;
  const eastD = W * 0.54;
  const nEastBays = Math.max(6, Math.min(12, Math.round(eastD / 5.4)));
  const eBay = eastD / nEastBays;
  k.quoinedWallBox(eastU + eastW * 0.14, eastV, topY, eastW * 0.72, eastD, wingH, {
    wallColor: mix(brick, plaster, 0.38), quoinColor: trav, surf: makeFacadeSurf(FACADE.domus, wingH / 2, topY, 4.2, true), floors: 2,
  });
  k.arcade(eastU - eastW * 0.34, eastV, topY, eastD, 1.5, wingH * 0.5, nEastBays, eBay * 0.58, wingH * 0.26, trav, Math.PI / 2, TG_SURF.travertineAshlar);
  k.arcade(eastU - eastW * 0.34, eastV, topY + wingH * 0.5, eastD, 1.4, wingH * 0.48, nEastBays, eBay * 0.54, wingH * 0.24, brick, Math.PI / 2, TG_SURF.opusTestaceum);
  k.box(eastU, eastV, topY + wingH, eastW + 0.4, eastD + 0.4, 0.65, shade(trav, 1.03), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  for (const sv of [-1, 1]) {
    const bv = eastV + sv * (eastD / 2 - eastW * 0.45);
    k.box(eastU, bv, topY + wingH + 0.65, eastW * 0.9, eastW * 0.9, H * 0.22, plaster, TG_SURF.travertineAshlar);
    k.hip(eastU, bv, topY + wingH + 0.65 + H * 0.22, eastW * 0.98, eastW * 0.98, 2.4, k.pickKilnTile(), TG_SURF.terracottaRoof);
  }

  // South/Front Wing (+v): Monumental Arcaded Porticus Sessoriana & Corinthian Imperial Propylon
  const southV = W * 0.38;
  const gateU = L * 0.04;
  const gateW = Math.min(24, L * 0.13);
  const southD = W * 0.13;
  const portH = H * 0.64;
  const leftLen = Math.max(12, gateU - gateW / 2 + L * 0.46);
  const leftU = -L * 0.46 + leftLen / 2;
  const rightLen = Math.max(12, L * 0.46 - (gateU + gateW / 2));
  const rightU = gateU + gateW / 2 + rightLen / 2;
  for (const [gu, gl] of [[leftU, leftLen], [rightU, rightLen]] as const) {
    const nb = Math.max(4, Math.min(12, Math.round(gl / 5.5)));
    const bw = gl / nb;
    k.arcade(gu, southV + southD * 0.32, topY, gl, 1.6, portH * 0.54, nb, bw * 0.58, portH * 0.28, brick, 0, TG_SURF.opusTestaceum);
    k.arcade(gu, southV + southD * 0.32, topY + portH * 0.54, gl, 1.4, portH * 0.44, nb, bw * 0.52, portH * 0.2, shade(trav, 0.98), 0, TG_SURF.travertineAshlar);
    k.box(gu, southV - southD * 0.14, topY, gl, southD * 0.66, portH, plaster, makeFacadeSurf(FACADE.domus, portH / 2, topY, 4.5, true));
    k.box(gu, southV, topY + portH, gl + 0.4, southD + 0.5, 0.6, shade(trav, 1.04), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
    k.statue(gu, southV + southD * 0.32, topY + portH + 0.6, 2.6, P.agedBronze, false, true);
  }
  k.box(gateU, southV, topY, gateW, southD * 1.15, portH * 1.18, marble, TG_SURF.grandAshlar);
  k.colRow(gateU - gateW * 0.4, southV + southD * 0.65, gateU + gateW * 0.4, southV + southD * 0.65, 6, topY, portH * 1.02, 0.48, "corinthian", P.porphyry);
  const apexY = k.pedimentedRoof(gateU, southV, topY + portH * 1.18, southD * 1.35, gateW + 0.8, 1.8, {
    marbleColor: marble, roofColor: roofC, turn: Math.PI / 2, acroteria: true,
  });
  k.quadriga(gateU, southV + 0.4, apexY - 0.2, 3.6, Math.PI / 2, P.giltBronze);

  // Central Imperial Peristyle Viridarium, Euripus Reflecting Pool & Island Tholos
  const cU = L * 0.04;
  const cV = W * 0.02;
  const cW = L * 0.48;
  const cD = W * 0.48;
  k.box(cU, cV, topY + 0.04, cW, cD, 0.18, "#6f8d42", undefined, TG_SURF.shrubFoliage);
  for (const sv of [-1, 1]) {
    const pv = cV + sv * (cD / 2 + 2.2);
    k.colRow(cU - cW / 2, pv, cU + cW / 2, pv, Math.max(8, Math.round(cW / 5.4)), topY, 5.4, 0.32, "corinthian", P.cipollino);
    k.box(cU, pv, topY + 5.4, cW + 4.8, 3.2, 0.55, marble, TG_SURF.travertineAshlar);
    k.hip(cU, pv, topY + 5.95, cW + 5.2, 3.8, 1.05, k.pickKilnTile(), TG_SURF.terracottaRoof);
  }
  for (const su of [-1, 1]) {
    const pu = cU + su * (cW / 2 + 2.2);
    k.colRow(pu, cV - cD / 2, pu, cV + cD / 2, Math.max(6, Math.round(cD / 5.4)), topY, 5.4, 0.32, "corinthian", P.cipollino);
    k.box(pu, cV, topY + 5.4, 3.2, cD + 4.8, 0.55, marble, TG_SURF.travertineAshlar);
    k.hip(pu, cV, topY + 5.95, cD + 5.2, 3.8, 1.05, k.pickKilnTile(), TG_SURF.terracottaRoof, Math.PI / 2);
  }
  const poolW = cW * 0.58;
  const poolD = cD * 0.28;
  k.box(cU, cV, topY + 0.2, poolW + 1.4, poolD + 1.4, 0.52, marble, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  k.box(cU, cV, topY + 0.26, poolW, poolD, 0.42, P.ceruleanWater);
  k.cyl(cU, cV, topY + 0.22, Math.min(4.2, poolD * 0.34), 0.72, marble, 16, undefined, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const r = Math.min(3.3, poolD * 0.26);
    k.col(cU + Math.cos(a) * r, cV + Math.sin(a) * r, topY + 0.94, 0.22, 4.2, "corinthian", P.gialloAntico, undefined, true);
  }
  k.bellConicalRoof(cU, cV, topY + 5.14, Math.min(3.9, poolD * 0.31), 2.5, roofC, TG_SURF.terracottaRoof, 16, P.giltBronze);
  k.statue(cU, cV, topY + 0.94, 2.5, P.giltBronze, false, false);

  // Mediterranean stone pines, cypresses, climbing ivy & damp pool coping moss
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      k.stonePine(cU + su * (cW * 0.36), cV + sv * (cD * 0.32), topY + 0.2, 12.2);
      k.cypress(cU + su * (cW * 0.16), cV + sv * (cD * 0.35), topY + 0.2, 9.2);
    }
  }
  k.climbingIvy(aulaU + aulaW / 2 + 0.5, aulaV - aulaD * 0.2, topY, aulaH * 0.65, 0);
  k.climbingIvy(leftU, southV + southD * 0.32 + 0.75, topY, portH * 0.72, Math.PI / 2);
  k.mossCushions(cU - poolW * 0.3, cV + poolD / 2 + 0.35, topY + 0.72, 5.4, 0.25, 6, 0.34);
  k.mossCushions(cU + poolW * 0.3, cV - poolD / 2 - 0.35, topY + 0.72, 5.4, 0.25, 6, 0.34);
  return k.out;
}

/** 3. Santa Croce in Gerusalemme — Constantinian basilica converted from a Severan Sessorian palace hall. */
function buildSantaCroce(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;
  const brick = mix(ctx.brick, P.opusBrick, 0.78);
  const trav = P.travertine;
  const marble = P.carraraMarble;
  const roofC = k.pickKilnTile();
  const baseH = 0.85;
  const topY = y + baseH;

  // Stepped travertine precinct terrace & recessed marble entrance steps within +L/2
  k.box(-L * 0.02, 0, y, L * 0.94, W - 0.8, baseH, trav, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  const stairU0 = L * 0.45;
  const stairD = Math.max(1.2, L * 0.042);
  for (let i = 0; i < 4; i++) {
    const run = (stairD * (i + 1)) / 4;
    k.box(stairU0 + run / 2, 0, y, run, W * 0.52, (baseH * (4 - i)) / 4, shade(marble, 0.97), undefined, TG_SURF.marblePaving);
  }

  // Constantinian Atrium Forecourt (Quadriporticus) with marble cantharus ablution fountain
  const atrL = L * 0.25;
  const atrU = L * 0.315;
  const atrFrontU = atrU + atrL / 2;
  const portD = Math.max(2.6, W * 0.16);
  const portH = Math.max(4.6, H * 0.28);
  k.arcade(atrFrontU - 0.7, 0, topY, W * 0.88, 1.3, portH * 1.12, 3, W * 0.16, portH * 0.58, brick, Math.PI / 2, TG_SURF.opusTestaceum);
  k.saggingGableRoof(atrFrontU - 0.7, 0, topY + portH * 1.12, W * 0.5, 2.6, 1.7, {
    roofColor: roofC, gableWallColor: trav, turn: Math.PI / 2, eaveOverhang: 0.28, segments: 2,
  });
  const nAtrCols = Math.max(4, Math.round(atrL / 3.4));
  for (const sv of [-1, 1]) {
    const colV = sv * (W / 2 - portD);
    k.box(atrU, sv * (W / 2 - 0.95), topY, atrL, 0.85, portH + 0.4, brick, TG_SURF.opusTestaceum);
    k.colRow(atrU - atrL / 2 + 1.1, colV, atrU + atrL / 2 - 1.1, colV, nAtrCols, topY, portH, 0.26, "corinthian", P.cipollino);
    k.box(atrU, sv * (W / 2 - portD * 0.52), topY + portH, atrL + 0.3, portD + 0.3, 0.42, trav, TG_SURF.travertineAshlar);
    k.saggingGableRoof(atrU, sv * (W / 2 - portD * 0.52), topY + portH + 0.42, atrL, portD, portD * 0.26, {
      roofColor: k.pickKilnTile(), gableWallColor: trav, eaveOverhang: 0.22, segments: 2,
    });
  }
  k.cyl(atrU, 0, topY, 2.3, 0.35, marble, 16, undefined, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  k.cyl(atrU, 0, topY + 0.35, 1.75, 0.65, shade(marble, 0.96), 16, undefined, TG_SURF.grandAshlar);
  k.cyl(atrU, 0, topY + 0.58, 1.5, 0.36, P.ceruleanWater, 16);
  k.cyl(atrU, 0, topY + 0.94, 0.28, 0.95, P.agedBronze, 8, 0.16, undefined, undefined, true);
  k.dome(atrU, 0, topY + 1.85, 0.36, 0.48, P.giltBronze, 10, undefined, true);

  // Five-bay porphyry-columned Constantinian entrance narthex
  const narL = L * 0.075;
  const narU = atrU - atrL / 2 - narL / 2;
  const narH = H * 0.38;
  k.box(narU, 0, topY, narL, W * 0.9, narH, shade(brick, 0.95), TG_SURF.opusTestaceum);
  k.arcade(narU + narL / 2 - 0.35, 0, topY, W * 0.88, 0.8, narH, 5, ((W * 0.88) / 5) * 0.58, narH * 0.54, brick, Math.PI / 2, TG_SURF.opusTestaceum);
  k.colRow(narU + narL / 2 + 0.25, -W * 0.4, narU + narL / 2 + 0.25, W * 0.4, 6, topY, narH * 0.94, 0.3, "corinthian", P.porphyry);
  k.saggingGableRoof(narU, 0, topY + narH, W * 0.9, narL + 0.2, narL * 0.38, {
    roofColor: k.pickKilnTile(), gableWallColor: trav, turn: Math.PI / 2, eaveOverhang: 0.25, segments: 2,
  });

  // Converted Severan Sessorian Palace Hall: clerestory nave, side aisles & external diaphragm buttresses
  const hallL = L * 0.45;
  const hallU = narU - narL / 2 - hallL / 2;
  const naveW = W * 0.5;
  const aisleW = (W * 0.92 - naveW) / 2;
  const aisleH = H * 0.44;
  const naveH = H * 0.7;
  k.quoinedWallBox(hallU, 0, topY, hallL, naveW, naveH, { wallColor: brick, quoinColor: trav, surf: TG_SURF.opusTestaceum, floors: 2 });
  const nClere = Math.max(5, Math.min(9, Math.round(hallL / 4.4)));
  const clBay = hallL / nClere;
  for (const sv of [-1, 1]) {
    k.arcade(hallU, sv * (naveW / 2 - 0.1), topY + aisleH + 0.9, hallL * 0.92, 0.72, naveH - aisleH - 1.1, nClere, clBay * 0.54, (naveH - aisleH - 1.1) * 0.48, shade(brick, 1.05), 0, TG_SURF.opusTestaceum);
    const av = sv * (naveW / 2 + aisleW / 2);
    k.box(hallU, av, topY, hallL, aisleW, aisleH, shade(brick, 0.95), TG_SURF.opusTestaceum);
    k.arcade(hallU, sv * (W * 0.46 - 0.3), topY + 1.4, hallL * 0.9, 0.65, aisleH - 1.6, nClere - 1, ((hallL * 0.9) / Math.max(1, nClere - 1)) * 0.52, (aisleH - 1.6) * 0.44, brick, 0, TG_SURF.opusTestaceum);
    k.box(hallU, av, topY + aisleH, hallL + 0.35, aisleW + 0.3, 0.32, trav, TG_SURF.travertineAshlar);
    k.saggingGableRoof(hallU, av, topY + aisleH + 0.32, hallL, aisleW, aisleW * 0.28, {
      roofColor: k.pickKilnTile(), gableWallColor: trav, eaveOverhang: 0.24, segments: 2,
    });
    for (const du of [-hallL * 0.18, hallL * 0.18]) {
      k.box(hallU + du, sv * (W * 0.46 + 0.15), topY, 1.15, 0.85, aisleH + 0.25, P.opusBrickDark, TG_SURF.opusTestaceum, undefined, 0, true);
      k.box(hallU + du, sv * (naveW / 2 + 0.18), topY + aisleH, 1.05, 0.75, naveH - aisleH, P.opusBrickDark, TG_SURF.opusTestaceum, undefined, 0, true);
    }
  }
  const roofRise = Math.max(2.2, Math.min(H - baseH - naveH - 1.2, naveW * 0.28));
  k.saggingGableRoof(hallU, 0, topY + naveH, hallL - 0.2, naveW - 0.1, roofRise, {
    roofColor: roofC, gableWallColor: trav, eaveOverhang: 0.44, segments: 3, antefixes: true,
  });
  const eastFaceU = hallU + hallL / 2;
  k.arcade(eastFaceU + 0.08, 0, topY + narH + 0.7, naveW * 0.76, 0.45, naveH - narH - 1.0, 3, naveW * 0.14, (naveH - narH - 1.0) * 0.44, shade(trav, 0.97), Math.PI / 2, TG_SURF.travertineAshlar);
  addBronzeCross(k, eastFaceU + 0.12, 0, topY + naveH + roofRise - 0.15, 1.85);

  // Constantinian semicircular apse & flanking Chapel of St. Helena (Calvary soil) / Relic Diaconicon
  const apseU = hallU - hallL / 2;
  const apseR = Math.min(naveW * 0.48, L * 0.1);
  const apseH = naveH * 0.76;
  k.cyl(apseU, 0, topY, apseR, apseH, shade(brick, 0.96), 18, undefined, TG_SURF.opusTestaceum);
  k.cyl(apseU, 0, topY + apseH - 0.2, apseR + 0.28, 0.38, trav, 18, undefined, TG_SURF.travertineAshlar);
  k.cyl(apseU, 0, topY + apseH + 0.18, apseR + 0.35, apseR * 0.46, roofC, 18, 0.15, TG_SURF.terracottaRoof);
  addBronzeCross(k, apseU - apseR * 0.45, 0, topY + apseH + apseR * 0.36, 1.35);
  const chapL = Math.max(4.6, L * 0.095);
  const chapW = Math.max(4.2, aisleW * 0.95);
  const chapH = aisleH * 0.84;
  for (const sv of [-1, 1]) {
    const cv = sv * (naveW / 2 + chapW * 0.45);
    k.quoinedWallBox(apseU - chapL * 0.46, cv, topY, chapL, chapW, chapH, { wallColor: shade(brick, 0.94), quoinColor: trav, surf: TG_SURF.opusTestaceum, floors: 1 });
    k.hip(apseU - chapL * 0.46, cv, topY + chapH, chapL + 0.5, chapW + 0.5, chapW * 0.28, k.pickKilnTile(), TG_SURF.terracottaRoof);
  }

  // Cozy Tiny Glade details: fountain-rim moss, buttress ivy & apse garden cypresses
  k.mossCushions(atrU, 1.62, topY + 1.0, 0.55, 0.18, 4, 0.24);
  k.mossCushions(apseU - chapL * 0.46, -(naveW / 2 + chapW * 0.45), topY + chapH + 0.05, 2.0, 1.0, 4, 0.28);
  k.climbingIvy(hallU - hallL * 0.18, W * 0.46 + 0.45, topY, aisleH * 0.85, Math.PI / 2);
  k.climbingIvy(apseU - apseR + 0.1, 1.2, topY, apseH * 0.58, Math.PI);
  for (const sv of [-1, 1]) {
    k.cypress(Math.max(-L / 2 + 1.6, apseU - apseR * 1.1), sv * Math.min(W / 2 - 1.6, W * 0.42), y, Math.min(9.6, H * 0.46));
  }
  return k.out;
}

/** 4. Amphitheatrum Castrense — Severan brick court amphitheater (48 bays) walled into Aurelian's circuit. */
function buildAmphitheatrumCastrense(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;
  const rx = Math.max(14, L / 2 - 2.6);
  const rz = Math.max(12, W / 2 - 2.6);
  const severanBrick = mix(ctx.brick, P.opusBrick, 0.82);
  const brickTrim = mix(P.opusBrick, P.limewashApricot, 0.24);
  const trav = P.travertine;
  const marble = P.carraraMarble;

  // Molded travertine elliptical stylobate ring grounded at y
  const baseH = 0.65;
  const baseY = y + baseH;
  const bays = Math.max(24, Math.min(52, Math.round((Math.PI * (rx + rz)) / 5.1)));
  k.ring(0, 0, y, rx + 0.65, rz + 0.65, 3.6, baseH, shade(trav, 0.95), {
    seg: bays, surf: TG_SURF.travertineAshlar, top: TG_SURF.marblePaving,
  });

  // Three authentic Severan brick tiers (2 arcaded Corinthian brick storeys + pilastered attic)
  const wallH = Math.max(9.0, H - baseH);
  const t1 = wallH * 0.35;
  const t2 = wallH * 0.34;
  const atticH = wallH - t1 - t2;
  k.ellipseArcadeTier(0, 0, baseY, rx, rz, t1, bays, 2.2, severanBrick, {
    archW: 0.56, archH: 0.52, order: "corinthian", colColor: brickTrim, surf: TG_SURF.opusTestaceum,
  });
  k.ellipseArcadeTier(0, 0, baseY + t1, rx, rz, t2, bays, 2.05, shade(severanBrick, 1.03), {
    archW: 0.54, archH: 0.5, order: "corinthian", colColor: brickTrim, surf: TG_SURF.opusTestaceum,
  });

  // Aurelian Wall Integration (271 CE): darker weathered brick curtain walling up the outer eastern half
  const aurA0 = -Math.PI * 0.48;
  const aurA1 = Math.PI * 0.48;
  k.ring(0, 0, baseY, rx - 0.45, rz - 0.45, 1.15, t1 * 0.88, P.opusBrickDark, {
    a0: aurA0, a1: aurA1, seg: bays, surf: TG_SURF.opusTestaceum,
  });
  k.ring(0, 0, baseY + t1, rx - 0.45, rz - 0.45, 1.1, t2 * 0.88, shade(P.opusBrickDark, 1.05), {
    a0: aurA0, a1: aurA1, seg: bays, surf: makeFacadeSurf(FACADE.tower, t2 * 0.88, baseY + t1, 5.1, false),
  });

  // Third tier attic with windows, brick cornice, Aurelian battlements & timber velarium masts
  const atticY = baseY + t1 + t2;
  const baySpan = (Math.PI * (rx + rz)) / Math.max(1, bays);
  k.ring(0, 0, atticY, rx, rz, 2.0, atticH, shade(severanBrick, 0.98), {
    seg: bays, surf: makeFacadeSurf(FACADE.tower, atticH * 0.55, atticY, baySpan, false),
  });
  k.ring(0, 0, y + H - 0.55, rx + 0.48, rz + 0.48, 2.85, 0.58, brickTrim, { seg: bays, surf: TG_SURF.travertineAshlar });
  const merlons = Math.max(12, Math.round(bays * 0.45));
  for (let i = 0; i < merlons; i++) {
    const a = aurA0 + ((aurA1 - aurA0) * (i + 0.5)) / merlons;
    k.box(Math.cos(a) * (rx - 0.25), Math.sin(a) * (rz - 0.25), y + H, 1.35, 0.72, 1.15, P.opusBrickDark, TG_SURF.opusTestaceum, undefined, a + Math.PI / 2, true);
  }
  const masts = Math.max(16, Math.min(28, Math.round(bays / 2)));
  for (let i = 0; i < masts; i++) {
    const a = (i / masts) * Math.PI * 2;
    k.cyl(Math.cos(a) * (rx + 0.22), Math.sin(a) * (rz + 0.22), atticY + atticH * 0.45, 0.13, atticH * 0.55 + 2.6, P.agedOak, 6, 0.1, TG_SURF.timberGrain, undefined, true);
  }

  // Palace-side (-u) imperial entrance porch tucked strictly inside -L/2
  const porchW = Math.min(11.5, rz * 0.34);
  k.box(-rx - 0.55, 0, baseY, 1.5, porchW, t1 * 0.95, trav, TG_SURF.grandAshlar);
  for (const sv of [-1, 1]) k.col(-rx - 1.15, sv * (porchW * 0.34), baseY, 0.34, t1 * 0.88, "corinthian", P.porphyry);
  k.saggingGableRoof(-rx - 0.55, 0, baseY + t1 * 0.95, porchW - 0.2, 1.4, 1.25, {
    roofColor: k.pickKilnTile(), gableWallColor: trav, turn: Math.PI / 2, eaveOverhang: 0.22, segments: 2,
  });

  // Interior elliptical cavea seating, linen velarium awning, imperial pulvinar & ochre sand arena
  const caveaTh = Math.min(rx, rz) * 0.36;
  const podiumH = 3.5;
  const seatTop = wallH - 2.2;
  for (let i = 0; i < 8; i++) {
    const kk = i / 8;
    const h = podiumH + (seatTop - podiumH) * (1 - kk);
    k.ring(0, 0, y, rx - 2.2 - caveaTh * kk, rz - 2.2 - caveaTh * kk, caveaTh / 8 + 0.45, h, shade(marble, i === 4 ? 0.88 : 0.98 - kk * 0.04), {
      seg: Math.round(bays * 0.75), surf: TG_SURF.travertineAshlar,
    });
  }
  k.ring(0, 0, y + H - 1.45, rx - 1.9, rz - 1.9, caveaTh * 0.48, 0.28, P.awningLinen, {
    a0: Math.PI * 0.55, a1: Math.PI * 1.45, seg: 24, surf: TG_SURF.linenCloth,
  });
  const pulU = -(rx - 2.2 - caveaTh * 0.78);
  k.box(pulU, 0, y + podiumH, 4.4, 9.6, 3.8, marble, TG_SURF.grandAshlar);
  k.colRow(pulU + 1.8, -3.8, pulU + 1.8, 3.8, 4, y + podiumH, 3.5, 0.26, "corinthian", P.porphyry);
  k.saggingGableRoof(pulU, 0, y + podiumH + 3.6, 9.8, 4.8, 1.35, {
    roofColor: k.pickKilnTile(), gableWallColor: marble, turn: Math.PI / 2, eaveOverhang: 0.25, segments: 2,
  });
  const arenaRx = Math.max(4.0, rx - 2.4 - caveaTh);
  const arenaRz = Math.max(3.5, rz - 2.4 - caveaTh);
  k.ring(0, 0, y, arenaRx + 1.1, arenaRz + 1.1, 1.1, podiumH, shade(trav, 0.95), {
    seg: 36, surf: TG_SURF.travertineAshlar, top: TG_SURF.marblePaving,
  });
  k.ring(0, 0, y, arenaRx, arenaRz, Math.max(arenaRx, arenaRz), 0.42, "#dfc897", { seg: 32 });
  k.box(0, 0, y + 0.42, arenaRx * 0.55, 2.2, 0.08, P.agedOak, TG_SURF.timberGrain, undefined, 0, true);

  // Cozy Tiny Glade details: ivy draping Aurelian arcades, cornice/podium moss & spandrel cypress/pine groves
  for (const ang of [-0.95, -0.35, 0.25, 0.85, 2.55]) {
    k.climbingIvy(Math.cos(ang) * (rx + 0.15), Math.sin(ang) * (rz + 0.15), baseY, (t1 + t2) * 0.72, ang);
  }
  k.mossCushions(Math.cos(0.78) * (rx - 0.55), Math.sin(0.78) * (rz - 0.55), y + H + 0.04, 1.0, 1.0, 5, 0.34);
  k.mossCushions(Math.cos(2.4) * (arenaRx + 0.55), Math.sin(2.4) * (arenaRz + 0.55), y + podiumH + 0.04, 0.6, 0.6, 4, 0.28);
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      if (su * sv > 0) k.stonePine(su * L * 0.43, sv * W * 0.43, y, 10.2);
      else k.cypress(su * L * 0.43, sv * W * 0.43, y, 8.8);
    }
  }
  return k.out;
}

export const MONUMENT_SHARD_M37: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a3-lateran-baptistery",
      title: "Lateran Baptistery",
      latinName: "Baptisterium Lateranense (San Giovanni in Fonte)",
      category: "monument",
      culture: "roman",
      eraSpan: [320, 2100],
      landmarkIds: ["a3-lateran-baptistery"],
      dimensionsM: [24.2, 21.6, 20],
      materials: ["opus testaceum brick", "imperial Egyptian porphyry", "travertine ashlar", "Carrara marble", "lead cupola", "kiln terracotta tiles"],
      tinyGladeDetails: [
        "flat-aligned octagonal brick ambulatory with 3-bay arched windows and corner pilasters",
        "Sixtus III's octagonal clerestory ringed by 8 imperial porphyry Corinthian columns",
        "biapsidal entrance narthex with twin porphyry columns, marble architrave, and sagging gable roof",
        "stepped octagonal terracotta ambulatory roof, lead dome, bronze lantern cross, ivy, and moss",
      ],
      historicalSources: [
        "Liber Pontificalis 34.13 (Sylvester) & 46.7 (Sixtus III)",
        "Krautheimer, Corpus Basilicarum Christianarum Romae V, pp. 1-92",
        "Lanciani, Forma Urbis Romae tav. 37",
        "LTUR I, s.v. 'Baptisterium Lateranense'",
        "Claridge, Rome: An Oxford Archaeological Guide",
      ],
      districtTag: "Lateran / Caelian",
      audit: {
        passed: true,
        auditedBy: "critic-c07",
        vertexCount: 13575,
        triangleCount: 6211,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Upgraded lead cupola to 3-step Roman steppedDome; verified flat-aligned octagonal plinth grounding, biapsidal narthex bounds, safe arcade ratios, and Lanciani/Krautheimer citations.",
      },
    },
    build: buildLateranBaptistery,
  },
  {
    meta: {
      id: "monument:rome:a3-sessorium",
      title: "Sessorian Palace (Palatium Sessorianum)",
      latinName: "Palatium Sessorianum",
      category: "monument",
      culture: "roman",
      eraSpan: [210, 2100],
      landmarkIds: ["a3-sessorium"],
      dimensionsM: [200, 120, 18],
      materials: ["Severan opus testaceum brick", "apricot limewash plaster", "travertine ashlar", "cipollino and porphyry marble", "kiln terracotta tiles"],
      tinyGladeDetails: [
        "apse-ended imperial Aula Palatina with brick buttresses, clerestory arcades, and sagging terracotta roof",
        "Empress Helena's north residential range with flat balustraded solaria, domed Thermae Helenae pavilion, and wooden maeniana",
        "monumental arcaded Porticus Sessoriana and Corinthian imperial propylon crowned by a gilt quadriga",
        "peristyle viridarium garden with cerulean Euripus pool, island tholos, stone pines, cypresses, ivy, and moss",
      ],
      historicalSources: [
        "Lanciani, Forma Urbis Romae tav. 32, 37-38",
        "Platner-Ashby, Topographical Dictionary of Ancient Rome, s.v. 'Sessorium'",
        "LTUR IV, s.v. 'Sessorium' & 'Palatium Sessorianum'",
        "Claridge, Rome: An Oxford Archaeological Guide",
      ],
      districtTag: "Esquiline / Sessorium",
      audit: {
        passed: true,
        auditedBy: "critic-c07",
        vertexCount: 36865,
        triangleCount: 17231,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Completed East/West peristyle terracotta hip roofs for a cohesive 4-sided viridarium quadriporticus; verified WIDE_FRONT +v propylon orientation, zero wing collisions, and strict footprint bounds.",
      },
    },
    build: buildSessorianPalace,
  },
  {
    meta: {
      id: "monument:rome:a3-santa-croce",
      title: "Santa Croce in Gerusalemme",
      latinName: "Basilica Sessoriana (Hierusalem)",
      category: "monument",
      culture: "roman",
      eraSpan: [325, 2100],
      landmarkIds: ["a3-santa-croce"],
      dimensionsM: [68.2, 26.4, 20],
      materials: ["Severan & Constantinian opus testaceum brick", "travertine ashlar", "reused cipollino and porphyry columns", "Carrara marble", "kiln terracotta tiles"],
      tinyGladeDetails: [
        "colonnaded Constantinian atrium forecourt with cerulean marble cantharus fountain and bronze pinecone",
        "5-bay porphyry-columned entrance narthex and arched east gable crowned by a gilt Constantinian cross",
        "converted Severan palace hall with external brick diaphragm buttresses, clerestory arcades, and sagging 6-swatch gable roof",
        "semicircular brick apse flanked by the vaulted Chapel of St. Helena, relic sacristy, cypresses, ivy, and moss",
      ],
      historicalSources: [
        "Liber Pontificalis 34.22 (Sylvester — Basilica in palatio Sessoriano)",
        "Krautheimer, Corpus Basilicarum Christianarum Romae I, pp. 165-195",
        "Platner-Ashby, Topographical Dictionary of Ancient Rome, s.v. 'Sessorium'",
        "LTUR I, s.v. 'Hierusalem, Basilica'",
      ],
      districtTag: "Esquiline / Sessorium",
      audit: {
        passed: true,
        auditedBy: "critic-c07",
        vertexCount: 15959,
        triangleCount: 7437,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Upgraded atrium portico and side-aisle roofs to 2-segment saggingGableRoof kiln spans; verified grounded terrace steps, safe arcade spans, apse clearance, and Constantinian historical details.",
      },
    },
    build: buildSantaCroce,
  },
  {
    meta: {
      id: "monument:rome:a3-amphitheatrum-castrense",
      title: "Amphitheatrum Castrense",
      latinName: "Amphitheatrum Castrense",
      category: "monument",
      culture: "roman",
      eraSpan: [220, 2100],
      landmarkIds: ["a3-amphitheatrum-castrense"],
      dimensionsM: [88.5, 78, 18],
      materials: ["molded Severan opus testaceum brick", "Aurelian defensive brick infill", "travertine ashlar", "Carrara and porphyry marble", "aged oak velarium masts and linen awning"],
      tinyGladeDetails: [
        "48-bay Severan elliptical brick facade with two tiers of engaged brick Corinthian half-columns and pilastered attic",
        "Aurelian Wall 271 CE integration: recessed dark-brick walled-up outer arcades with defensive battlements",
        "stepped marble cavea, praecinctio walkway, porphyry-columned imperial pulvinar box, linen velarium, and ochre sand arena",
        "climbing Hedera ivy cascading down the walled arcades, moss cushions, and spandrel stone pines & cypresses",
      ],
      historicalSources: [
        "Lanciani, Forma Urbis Romae tav. 38",
        "Platner-Ashby, Topographical Dictionary of Ancient Rome, s.v. 'Amphitheatrum Castrense'",
        "LTUR I, s.v. 'Amphitheatrum Castrense'",
        "Claridge, Rome: An Oxford Archaeological Guide",
      ],
      districtTag: "Esquiline / Sessorium",
      audit: {
        passed: true,
        auditedBy: "critic-c07",
        vertexCount: 45458,
        triangleCount: 20876,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Closed central elliptical slit in the ochre sand arena ring using Math.max(arenaRx, arenaRz); verified 48-bay Severan brick arcades, Aurelian wall infill & battlements, pulvinar box, and strict footprint bounds.",
      },
    },
    build: buildAmphitheatrumCastrense,
  },
];
