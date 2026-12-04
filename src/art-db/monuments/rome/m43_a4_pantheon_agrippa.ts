// Central Tiny Glade Art Database — Rome Monument Shard M43 (Campus Martius: Agrippan Precinct)
// Bespoke Tiny Glade 3D monument blueprints for:
//   1. `a4-pantheon-agrippa` — Pantheon of Agrippa (27–25 BCE – 110 CE)
//   2. `a4-pantheon`         — Hadrian's Pantheon (125 CE – present)
//   3. `a4-saepta`           — Saepta Julia (26 BCE – 1100 CE)
//   4. `a4-baths-agrippa`    — Baths of Agrippa / Arco della Ciambella & Stagnum (19 BCE – present)

import { makeFacadeSurf, TG_ROMAN_PALETTE as P, TG_SURF as S, TgCityKit } from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { FACADE, mix, shade, type Solid } from "@/worlds/cities/engine/solids";

function addEntablature(
  k: TgCityKit, u: number, v: number, y: number, len: number, wid: number, entH: number,
  friezeColor: string, inscriptionFrontU?: number
): void {
  k.box(u, v, y, len, wid, entH * 0.42, P.carraraMarble, S.grandAshlar);
  k.box(u, v, y + entH * 0.42, len + 0.16, wid + 0.16, entH * 0.34, friezeColor);
  if (inscriptionFrontU !== undefined) {
    k.box(inscriptionFrontU, v, y + entH * 0.48, 0.24, wid * 0.78, entH * 0.22, P.giltBronze, undefined, undefined, 0, true);
  }
  k.box(u, v, y + entH * 0.76, len + 0.75, wid + 0.75, entH * 0.24, shade(P.carraraMarble, 1.04));
}

function addPronaosPortal(
  k: TgCityKit, u: number, y: number, doorW: number, doorH: number, nicheV: number, nicheH: number, statueH: number, doorColor: string
): void {
  k.box(u + 0.22, 0, y, 0.46, doorW + 1.4, doorH + 0.9, P.carraraMarble, S.grandAshlar);
  k.box(u + 0.34, 0, y + doorH + 0.65, 0.76, doorW + 2.0, 0.58, shade(P.carraraMarble, 1.04));
  k.box(u + 0.36, 0, y + 0.08, 0.24, doorW, doorH, doorColor, undefined, undefined, 0, true);
  k.box(u + 0.43, 0, y + doorH * 0.68, 0.14, doorW * 0.88, 0.28, P.giltBronze, undefined, undefined, 0, true);
  const statueOff = Math.min(0.95, statueH * 0.26);
  const hoodD = 0.54 + Math.min(0.75, statueH * 0.22);
  for (const sv of [-1, 1]) {
    const nv = sv * nicheV;
    k.box(u + 0.11, nv, y + 0.5, 0.22, Math.max(2.1, statueH * 0.85), nicheH, P.porphyry, undefined, undefined, 0, true);
    k.box(u + hoodD * 0.5, nv, y + 0.5 + nicheH, hoodD, Math.max(2.45, statueH * 0.96), 0.34, P.carraraMarble, undefined, undefined, 0, true);
    k.statue(u + 0.24 + statueOff, nv, y + 0.55, statueH, P.giltBronze, false, true);
  }
}

// -------------------------------------------------------------------------------------------------
// 1. Pantheon of Agrippa (a4-pantheon-agrippa)
// Decastyle Corinthian marble temple on a high travertine podium with parotid cheek-walls,
// Syracusan gilt-bronze capital collars (Pliny NH 34.13), pronaos niches for Augustus & Agrippa
// (Dio 53.27.3), and Caryatid-enriched pediment (Pliny NH 36.38; La Rocca 2015).
// -------------------------------------------------------------------------------------------------

function buildPantheonAgrippa(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(16, ctx.p.L);
  const W = Math.max(12, ctx.p.W);
  const H = Math.max(12, ctx.p.H);
  const y = ctx.p.y;
  const tile = k.pickKilnTile();

  const podL = L - 1.2;
  const podW = W - 1.2;
  const podH = Math.max(2.2, H * 0.17);
  const { topY, stairDepth } = k.steppedPodium(0, 0, y, podL, podW, podH, {
    stoneColor: P.travertine, marbleColor: P.carraraMarble, frontStairs: true, stairWidthFrac: 0.7, parotidStatues: true,
  });

  const deckL = Math.max(8, podL - stairDepth);
  const deckU = -stairDepth / 2;
  const entH = Math.max(1.5, H * 0.11);
  const roofH = Math.min(H * 0.24, (podW - 1.2) * 0.185);
  const colH = Math.max(4.8, H - podH - entH - roofH);

  // Decastyle Corinthian front row + deep pronaos return files + Syracusan bronze capital accents
  const nFront = Math.max(6, Math.min(12, ctx.lm?.columns ?? 10));
  const spanV = Math.max(4, podW - 2.0);
  const sp = spanV / Math.max(1, nFront - 1);
  const colR = Math.min(0.62, Math.max(0.24, sp * 0.175));
  const frontColU = podL / 2 - stairDepth - 0.9;
  const halfV = spanV / 2;

  k.colRow(frontColU, -halfV, frontColU, halfV, nFront, topY, colH, colR, "corinthian", P.carraraMarble);
  for (let i = 0; i < nFront; i++) {
    const cv = -halfV + (spanV * i) / Math.max(1, nFront - 1);
    k.cyl(frontColU, cv, topY + colH - colR * 2.1, colR * 1.16, colR * 0.65, P.giltBronze, 8, colR * 1.28, undefined, undefined, true);
  }
  const returnStep = Math.min(deckL * 0.11, sp * 1.55);
  for (let rIdx = 1; rIdx <= 2; rIdx++) {
    const ru = frontColU - returnStep * rIdx;
    for (const sv of [-1, 1]) {
      k.col(ru, sv * halfV, topY, colR, colH, "corinthian", P.carraraMarble);
      k.col(ru, sv * Math.max(colR * 3, halfV - sp * 2.1), topY, colR * 0.94, colH, "corinthian", P.carraraMarble);
    }
  }

  // Carrara marble cella with alternating travertine quoins, porphyry dado & engaged colonnade
  const cellaBack = -podL / 2 + 1.0;
  const cellaFront = frontColU - Math.min(deckL * 0.34, returnStep * 2.85);
  const cellaL = Math.max(4.5, cellaFront - cellaBack);
  const cellaW = Math.max(5.5, podW - 2.2);
  const cellaU = (cellaBack + cellaFront) / 2;

  k.quoinedWallBox(cellaU, 0, topY, cellaL, cellaW, colH, {
    wallColor: shade(P.carraraMarble, 0.97), quoinColor: P.travertine, dadoColor: P.porphyry, surf: S.grandAshlar, floors: 2, quoins: true,
  });
  const nSide = Math.max(4, Math.min(10, Math.round(cellaL / Math.max(1, sp * 1.5))));
  for (const sv of [-1, 1]) {
    k.colRow(cellaBack + 0.8, sv * (cellaW / 2 + 0.12), cellaFront - 0.6, sv * (cellaW / 2 + 0.12), nSide, topY, colH, colR * 0.84, "corinthian", P.carraraMarble);
  }
  k.colRow(cellaBack - 0.12, -cellaW * 0.36, cellaBack - 0.12, cellaW * 0.36, 4, topY, colH, colR * 0.84, "corinthian", P.carraraMarble);
  addPronaosPortal(k, cellaFront, topY, Math.min(cellaW * 0.28, 4.4), colH * 0.68, cellaW * 0.34, colH * 0.48, Math.min(2.7, colH * 0.26), P.darkTimber);

  // Entablature, sagging 6-swatch kiln roof, tympanum reliefs, corner acroteria & apex quadriga
  const entY = topY + colH;
  addEntablature(k, deckU, 0, entY, deckL - 0.4, podW - 0.8, entH, shade(P.travertine, 0.95));
  const roofL = Math.max(6, deckL - 1.2);
  const roofW = Math.max(6, podW - 1.8);
  k.saggingGableRoof(deckU, 0, entY + entH, roofL, roofW, roofH, {
    roofColor: tile, gableWallColor: P.carraraMarble, sagAmount: Math.min(0.24, roofH * 0.075), eaveOverhang: 0.42, segments: 4, antefixes: true,
  });
  for (const su of [-1, 1]) {
    const pu = deckU + su * (roofL / 2 + 0.42);
    k.box(pu, 0, entY + entH + 0.16, 0.24, roofW * 0.48, roofH * 0.44, shade(P.carraraMarble, 0.94), undefined, undefined, 0, true);
    for (const sv of [-1, 1]) {
      const pv = sv * (roofW / 2 + 0.28);
      k.box(pu, pv, entY + entH, 0.58, 0.58, 0.46, P.carraraMarble, undefined, undefined, 0, true);
      k.cyl(pu, pv, entY + entH + 0.46, 0.22, 0.9, P.giltBronze, 6, 0.06, undefined, undefined, true);
    }
  }
  k.quadriga(deckU + roofL / 2 - 1.1, 0, entY + entH + roofH - 0.18, Math.min(3.1, W * 0.145), 0, P.giltBronze);

  // Damp plinth moss cushions & rear-corner climbing Hedera ivy
  k.mossCushions(-podL / 2 + 1.2, -podW / 2 + 1.0, y + 0.05, 2.0, 1.8, 4, 0.38);
  k.mossCushions(-podL / 2 + 1.2, podW / 2 - 1.0, y + 0.05, 2.0, 1.8, 4, 0.36);
  k.mossCushions(podL / 2 - stairDepth * 0.5, -podW / 2 + 1.1, topY + 0.05, 1.5, 0.9, 3, 0.28);
  k.climbingIvy(cellaBack - 0.05, -cellaW / 2 + 0.65, topY + 0.2, Math.min(5.5, colH * 0.48), Math.PI);
  k.climbingIvy(cellaBack - 0.05, cellaW / 2 - 0.65, topY + 0.2, Math.min(4.8, colH * 0.42), Math.PI);
  return k.out;
}

// -------------------------------------------------------------------------------------------------
// 2. Hadrian's Pantheon (a4-pantheon)
// 43.3m coffered concrete dome on a 3-tier opus testaceum brick drum with 7 compression step-rings
// & open gilded oculus, intermediate avant-corps with higher blind second pediment, and 16-column
// octastyle portico of Mons Claudianus grey & Aswan pink granite (SHA Hadrian 19.10; Claridge 226).
// -------------------------------------------------------------------------------------------------

function buildPantheonHadrian(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(30, ctx.p.L);
  const W = Math.max(24, ctx.p.W);
  const H = Math.max(20, ctx.p.H);
  const y = ctx.p.y;
  const brick = mix(P.opusBrick, P.limewashApricot, 0.26);
  const greyGranite = "#9d9b94";
  const pinkGranite = "#bc9180";

  const domeD = Math.min(W * 0.84, ctx.lm?.dome_diameter_m ?? Math.min(W * 0.74, L * 0.52));
  const rotR = Math.min(W * 0.466, Math.max(domeD * 0.56, domeD / 2 + 5.2));
  const cu = -L / 2 + rotR + 1.0;
  const drumH = H * 0.68;

  // Molded travertine plinth + 3-tier brick rotunda drum + 3 projecting marble cornice rings
  k.cyl(cu, 0, y, rotR + 0.52, 2.2, P.travertine, 36, undefined, S.grandAshlar, S.marblePaving);
  const t1 = (drumH - 2.2) * 0.34;
  const t2 = (drumH - 2.2) * 0.34;
  const t3 = drumH - 2.2 - t1 - t2;
  const yT1 = y + 2.2;
  const yT2 = yT1 + t1;
  const yT3 = yT2 + t2;

  k.cyl(cu, 0, yT1, rotR, t1, shade(P.travertine, 0.98), 36, undefined, S.grandAshlar);
  k.cyl(cu, 0, yT2, rotR - 0.12, t2, brick, 36, undefined, S.opusTestaceum);
  k.cyl(cu, 0, yT3, rotR - 0.24, t3, shade(brick, 0.91), 36, undefined, S.opusTestaceum);
  k.ring(cu, 0, yT2 - 0.45, rotR + 0.62, rotR + 0.62, 1.35, 0.85, P.carraraMarble, { seg: 36, surf: S.travertineAshlar });
  k.ring(cu, 0, yT3 - 0.45, rotR + 0.55, rotR + 0.55, 1.25, 0.82, P.carraraMarble, { seg: 36, surf: S.travertineAshlar });
  k.ring(cu, 0, y + drumH - 1.05, rotR + 0.72, rotR + 0.72, 1.55, 1.1, shade(P.carraraMarble, 1.03), { seg: 36, surf: S.grandAshlar, top: S.marblePaving });

  for (let i = 0; i < 14; i++) {
    const ang = Math.PI * 0.26 + ((Math.PI * 1.48) * i) / 13;
    k.box(cu + Math.cos(ang) * (rotR - 0.05), Math.sin(ang) * (rotR - 0.05), yT2, 0.7, 1.15, t2 + t3 - 0.8, shade(brick, 0.93), S.opusTestaceum, undefined, ang, true);
  }

  // Iconic 7-stepped concrete compression dome with visible sky-well oculus & gilt-bronze rim
  const oculusR = Math.min(rotR * 0.22, Math.max(1.8, domeD * 0.103));
  const domeBaseY = y + drumH - 0.15;
  k.steppedDome(cu, 0, domeBaseY, rotR - 0.85, Math.max(5, H - drumH + 0.15), {
    stepCount: 7, domeColor: P.leadDome, stepColor: mix(P.travertineWarm, P.leadDome, 0.36), oculusRadius: oculusR, seg: 36,
  });
  k.cyl(cu, 0, y + H - 0.12, Math.max(0.8, oculusR - 0.2), 0.2, "#28323d", 18, undefined, undefined, undefined, true);

  // Intermediate avant-corps block featuring Hadrian's higher blind second pediment + bronze portal
  const interW = Math.min(W * 0.62, rotR * 1.34);
  const interL = Math.max(6.5, Math.min(L * 0.155, Math.max(10, L / 2 - (cu + rotR)) * 0.44));
  const interFront = cu + rotR + interL * 0.68;
  const interU = interFront - interL / 2;
  const interH = drumH - 0.45;

  k.quoinedWallBox(interU, 0, y, interL, interW, interH, { wallColor: P.carraraMarble, quoinColor: P.travertine, surf: S.grandAshlar, floors: 3, quoins: true });
  k.box(interU, 0, y + interH - 0.4, interL + 0.7, interW + 0.7, 0.95, shade(P.carraraMarble, 1.04), S.grandAshlar);
  k.gable(interU, 0, y + interH + 0.55, interL + 0.5, interW + 0.4, interW * 0.155, mix(P.leadDome, brick, 0.35), S.terracottaRoof, P.carraraMarble, 0);

  // Octastyle Egyptian granite portico: 8 grey Mons Claudianus front + 8 pink Aswan inner shafts
  const stairD = Math.min(4.0, Math.max(2.2, (L / 2 - interFront) * 0.18));
  const porticoFront = L / 2 - stairD - 0.5;
  const porticoD = Math.max(6.5, porticoFront - interFront);
  const porticoW = Math.min(interW * 0.94, W * 0.58);
  const porticoU = (interFront + porticoFront) / 2;
  const podH = Math.max(1.2, H * 0.038);
  const colBaseY = y + podH;
  addPronaosPortal(k, interFront, colBaseY, Math.min(interW * 0.19, 6.2), Math.min(interH * 0.44, 12.2), interW * 0.34, 7.2, 4.0, P.agedBronze);

  k.box(porticoU, 0, y, porticoD + 0.6, porticoW + 0.6, podH, P.travertine, S.grandAshlar, S.marblePaving);
  for (let s = 0; s < 5; s++) {
    const run = stairD * (1 - s / 5);
    k.box(porticoFront + run / 2, 0, y, run, porticoW * 0.92, (podH * (s + 1)) / 5, shade(P.carraraMarble, 0.98), undefined, S.marblePaving);
  }

  const nFront = Math.max(6, Math.min(10, ctx.lm?.columns ?? 8));
  const colH = Math.max(8.5, H * 0.335);
  const spanV = Math.max(8, porticoW - 2.4);
  const sp = spanV / Math.max(1, nFront - 1);
  const colR = Math.min(0.82, Math.max(0.42, sp * 0.17));
  const row0U = porticoFront - 1.1;

  k.colRow(row0U, -spanV / 2, row0U, spanV / 2, nFront, colBaseY, colH, colR, "corinthian", greyGranite);
  for (let i = 0; i < nFront; i++) {
    const cv = -spanV / 2 + (spanV * i) / Math.max(1, nFront - 1);
    k.box(row0U, cv, colBaseY, colR * 2.55, colR * 2.55, colR * 0.55, P.carraraMarble, undefined, undefined, 0, true);
    k.box(row0U, cv, colBaseY + colH - colR * 0.5, colR * 2.55, colR * 2.55, colR * 0.5, P.carraraMarble, undefined, undefined, 0, true);
  }
  const innerVs = [-spanV / 2, -spanV / 2 + sp * 2, spanV / 2 - sp * 2, spanV / 2];
  for (const frac of [0.35, 0.68]) {
    const ru = row0U - porticoD * frac;
    for (const cv of innerVs) {
      k.col(ru, cv, colBaseY, colR, colH, "corinthian", pinkGranite);
      k.box(ru, cv, colBaseY, colR * 2.45, colR * 2.45, colR * 0.5, P.carraraMarble, undefined, undefined, 0, true);
    }
  }

  // Entablature with Agrippa's gilded inscription frieze + steep 21° sagging pediment roof
  const entY = colBaseY + colH;
  const entH = Math.max(2.4, H * 0.082);
  addEntablature(k, porticoU, 0, entY, porticoD + 0.5, porticoW + 0.4, entH, shade(P.carraraMarble, 0.94), porticoFront + 0.38);
  const pedH = porticoW * 0.205;
  k.saggingGableRoof(porticoU, 0, entY + entH, porticoD + 0.4, porticoW + 0.2, pedH, {
    roofColor: mix(k.pickKilnTile(), P.kilnTiles[4], 0.4), gableWallColor: P.carraraMarble, sagAmount: 0.14, eaveOverhang: 0.45, segments: 3, antefixes: true,
  });
  k.box(porticoFront + 0.68, 0, entY + entH + 0.25, 0.24, porticoW * 0.44, pedH * 0.42, shade(P.carraraMarble, 0.94), undefined, undefined, 0, true);
  k.box(porticoFront + 0.78, 0, entY + entH + pedH * 0.18, 0.22, Math.min(4.2, porticoW * 0.14), Math.min(3.2, pedH * 0.44), P.giltBronze, undefined, undefined, 0, true);
  for (const sv of [-1, 1]) {
    k.box(porticoFront + 0.56, sv * (porticoW / 2 + 0.32), entY + entH, 0.75, 0.75, 0.55, P.carraraMarble, undefined, undefined, 0, true);
    k.cyl(porticoFront + 0.56, sv * (porticoW / 2 + 0.32), entY + entH + 0.55, 0.26, 1.15, P.giltBronze, 6, 0.08, undefined, undefined, true);
  }
  k.cyl(porticoFront + 0.54, 0, entY + entH + pedH - 0.1, 0.34, 1.5, P.giltBronze, 8, 0.08, undefined, undefined, true);

  // Tucked cypress groves in the drum-portico alcoves, avant-corps climbing ivy & dome-step moss
  for (const sv of [-1, 1]) {
    const groveV = sv * Math.min(W / 2 - 2.6, porticoW / 2 + 4.4);
    if (Math.abs(groveV) > porticoW / 2 + 2.0) {
      k.cypress(interFront + 2.4, groveV, y, 10.5);
      k.cypress(interFront + 6.4, groveV - sv * 1.1, y, 8.2);
    }
    k.climbingIvy(interU, sv * (interW / 2 - 0.25), y + 0.3, Math.min(9.5, interH * 0.35), sv > 0 ? Math.PI / 2 : -Math.PI / 2);
  }
  k.mossCushions(cu - rotR * 0.72, -rotR * 0.58, y + 0.06, 4.5, 4.5, 5, 0.52);
  k.mossCushions(cu - rotR * 0.72, rotR * 0.58, y + 0.06, 4.5, 4.5, 5, 0.52);
  k.mossCushions(cu - rotR * 0.45, 0, domeBaseY + 0.55, 5.0, 6.0, 4, 0.48);
  return k.out;
}

// -------------------------------------------------------------------------------------------------
// 3. Saepta Julia (a4-saepta)
// Colossal 310m x 120m marble voting enclosure planned by Julius Caesar (Cicero Ad Att. 4.16.8)
// and completed by Agrippa (26 BCE, Dio 53.23.1–2): flanked by the Porticus Argonautarum &
// Porticus Meleagri (FUR fr. 35–36), northern propylon, southern rostra, and bazaar awnings.
// -------------------------------------------------------------------------------------------------

function buildSaeptaJulia(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(50, ctx.p.L);
  const W = Math.max(36, ctx.p.W);
  const H = Math.max(9, ctx.p.H);
  const y = ctx.p.y;
  const tile = k.pickKilnTile();
  const awnings = [P.awningMadder, P.awningLinen, P.awningSaffron, P.awningWoad] as const;

  // Stepped travertine crepidoma & patterned opus sectile voting campus
  k.box(0, 0, y, L - 0.8, W - 0.8, 0.45, P.travertine, S.travertineAshlar, S.marblePaving);
  k.box(0, 0, y + 0.45, L - 2.0, W - 2.0, 0.35, shade(P.carraraMarble, 0.97), S.travertineAshlar, S.opusSectileSquare);
  const courtY = y + 0.8;

  const hallD = Math.min(20, W * 0.17);
  const hallH = H * 0.74;
  const cenL = Math.min(34, L * 0.13);
  const wingL = Math.max(12, (L - 3.6 - cenL) / 2);
  const endD = Math.min(18, L * 0.08);
  const innerW = Math.max(12, W - hallD * 2 - 3.6);

  // Twin flanking marble galleries (Porticus Argonautarum & Meleagri) with central pavilions
  for (const sv of [-1, 1]) {
    const midV = sv * (W / 2 - hallD / 2 - 1.0);
    const outerV = sv * (W / 2 - 1.85);
    const innerV = sv * (W / 2 - hallD - 0.65);
    const pavH = hallH * 1.15;

    k.quoinedWallBox(0, midV, courtY, cenL - 1.2, hallD - 0.8, pavH, { wallColor: P.carraraMarble, quoinColor: P.travertine, surf: S.grandAshlar, floors: 2, quoins: true });
    k.colRow(-cenL * 0.38, innerV - sv * 0.8, cenL * 0.38, innerV - sv * 0.8, 6, courtY, pavH * 0.86, 0.46, "corinthian", P.carraraMarble);
    k.box(0, innerV - sv * 0.8, courtY + pavH * 0.86, cenL * 0.88, 1.35, pavH * 0.14, shade(P.carraraMarble, 1.04));
    k.saggingGableRoof(0, midV, courtY + pavH, cenL - 1.2, hallD - 0.8, hallD * 0.16, {
      roofColor: shade(tile, 0.94), gableWallColor: P.carraraMarble, sagAmount: 0.16, eaveOverhang: 0.4, segments: 3, antefixes: true,
    });
    k.statue(0, innerV - sv * 2.4, courtY, 3.6, P.giltBronze, false, true);
    k.climbingIvy(cenL * 0.42, outerV, courtY + 0.1, pavH * 0.45, sv > 0 ? Math.PI / 2 : -Math.PI / 2);

    for (const su of [-1, 1]) {
      const wingU = su * (cenL / 2 + wingL / 2);
      const bays = Math.max(6, Math.min(20, Math.round(wingL / 8.0)));
      const aw = Math.min((wingL / Math.max(1, bays)) * 0.56, hallH * 0.72);
      const ah = Math.max(1.2, Math.min(hallH * 0.54, hallH - aw / 2 - 0.45));
      k.arcade(wingU, outerV, courtY, wingL - 0.6, 1.5, hallH, bays, aw, ah, P.travertine, 0, S.grandAshlar);

      const nCols = Math.max(8, Math.min(26, Math.round(wingL / 5.8)));
      k.colRow(wingU - wingL / 2 + 1.6, innerV, wingU + wingL / 2 - 1.6, innerV, nCols, courtY, hallH * 0.86, 0.42, "corinthian", P.carraraMarble);
      k.box(wingU, midV, courtY + hallH * 0.86, wingL - 0.4, hallD - 0.4, hallH * 0.14, shade(P.carraraMarble, 1.03), S.grandAshlar);
      k.saggingGableRoof(wingU, midV, courtY + hallH, wingL - 1.0, hallD - 0.6, hallD * 0.145, {
        roofColor: tile, gableWallColor: P.travertine, sagAmount: 0.22, eaveOverhang: 0.4, segments: 4, antefixes: true,
      });

      // Imperial luxury bazaar linen awnings tucked inside selected bays (Martial Epigrams 9.59)
      const nStalls = Math.max(3, Math.min(7, Math.floor(wingL / 22)));
      for (let st = 0; st < nStalls; st++) {
        const stu = wingU - wingL * 0.4 + ((wingL * 0.8) * st) / Math.max(1, nStalls - 1);
        const stv = innerV - sv * 1.45;
        k.box(stu, stv, courtY + 2.85, 4.6, 2.3, 0.22, awnings[(st + (sv > 0 ? 1 : 0)) % awnings.length], S.linenCloth, undefined, 0, true);
        k.box(stu, stv, courtY, 4.1, 1.2, 0.95, P.agedOak, S.timberGrain, undefined, 0, true);
      }
    }
  }

  // North (+u) marble vestibule & octastyle propylon crowned by a bronze quadriga
  const northU = L / 2 - endD / 2 - 1.2;
  const propW = Math.min(34, innerW * 0.46);
  const screenW = Math.max(4, (innerW - propW) / 2);
  for (const sv of [-1, 1]) {
    const scV = sv * (propW / 2 + screenW / 2);
    k.colRow(northU, scV - screenW / 2 + 1.2, northU, scV + screenW / 2 - 1.2, Math.max(3, Math.round(screenW / 4.2)), courtY, hallH * 0.84, 0.4, "corinthian", P.carraraMarble);
    k.box(northU, scV, courtY + hallH * 0.84, endD * 0.56, screenW, hallH * 0.16, P.carraraMarble, S.grandAshlar);
    k.saggingGableRoof(northU, scV, courtY + hallH, screenW - 0.6, endD * 0.58, endD * 0.14, { roofColor: tile, gableWallColor: P.carraraMarble, turn: Math.PI / 2, segments: 2, eaveOverhang: 0.35 });
  }
  const propH = hallH * 1.2;
  const propRoofH = propW * 0.14;
  for (const su of [-1, 1]) {
    k.colRow(northU + su * endD * 0.32, -propW / 2 + 1.2, northU + su * endD * 0.32, propW / 2 - 1.2, 8, courtY, propH * 0.86, 0.5, "corinthian", P.carraraMarble);
  }
  k.box(northU, 0, courtY + propH * 0.86, endD * 0.86, propW, propH * 0.14, shade(P.carraraMarble, 1.04), S.grandAshlar);
  k.saggingGableRoof(northU, 0, courtY + propH, endD * 0.84, propW - 0.6, propRoofH, { roofColor: tile, gableWallColor: P.carraraMarble, sagAmount: 0.12, eaveOverhang: 0.38, segments: 2, antefixes: true });
  k.quadriga(northU, 0, courtY + propH + propRoofH - 0.14, 4.2, 0, P.giltBronze);

  // South (-u) magistrate's tribunal & concave Diribitorium apse opening toward the voting court
  const southU = -L / 2 + endD / 2 + 1.2;
  const tribW = Math.min(44, innerW * 0.58);
  k.box(southU, 0, courtY, endD * 0.86, innerW, hallH * 0.92, P.travertine, S.grandAshlar);
  k.saggingGableRoof(southU, 0, courtY + hallH * 0.92, innerW - 1.2, endD * 0.86, endD * 0.17, { roofColor: tile, gableWallColor: P.carraraMarble, turn: Math.PI / 2, segments: 4, eaveOverhang: 0.38, antefixes: true });
  k.box(southU + endD * 0.72, 0, courtY, 6.2, tribW * 0.72, 1.9, P.carraraMarble, S.grandAshlar, S.marblePaving);
  k.ring(southU + endD * 0.78, 0, courtY + 1.9, 6.0, tribW * 0.24, 1.4, hallH * 0.62, P.carraraMarble, { a0: Math.PI / 2, a1: Math.PI * 1.5, seg: 20, surf: S.grandAshlar });
  for (const sv of [-1, 1]) k.statue(southU + endD * 0.82, sv * (tribW * 0.26), courtY + 1.9, 3.4, P.agedBronze, false, true);

  // Open voting campus: tribal ovile lane barriers, central reflecting basin & corner stone-pine groves
  const courtL = Math.max(24, L - endD * 2 - 12);
  const courtW = Math.max(16, innerW - 8);
  for (const su of [-1, 1]) {
    for (let li = -2; li <= 2; li++) {
      if (li !== 0) k.box(su * (courtL * 0.27), li * (courtW * 0.14), courtY, courtL * 0.34, 0.55, 0.75, shade(P.travertine, 0.97), S.travertineAshlar, undefined, 0, true);
    }
  }
  const basinL = Math.min(24, courtL * 0.14);
  const basinW = Math.min(13, courtW * 0.24);
  k.box(0, 0, courtY, basinL + 1.4, basinW + 1.4, 0.6, P.carraraMarble, S.grandAshlar, S.marblePaving);
  k.box(0, 0, courtY + 0.15, basinL, basinW, 0.34, P.ceruleanWater);
  k.statue(0, 0, courtY + 0.48, 4.6, P.giltBronze, false, true);
  for (const sv of [-1, 1]) k.mossCushions(0, sv * (basinW / 2 + 0.4), courtY + 0.08, basinL * 0.65, 0.9, 5, 0.42);
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      const gu = su * (courtL * 0.38);
      const gv = sv * (courtW * 0.36);
      k.gardenBed(gu, gv, courtY, 7.2, 6.2, {
        curb: true,
        curbColor: P.travertine,
        curbHeight: 0.48,
        earthHeight: 0.16,
        density: 1.0,
      });
      k.stonePine(gu, gv, courtY + 0.6, 11.8);
      k.cypress(gu - su * 2.2, gv - sv * 1.8, courtY + 0.6, 8.0);
    }
  }
  return k.out;
}

// -------------------------------------------------------------------------------------------------
// 4. Baths of Agrippa (a4-baths-agrippa)
// Rome's first public thermae (19 BCE, fed by Aqua Virgo): centered on the brick Arco della
// Ciambella domed rotunda, cross-vaulted frigidarium, apsidal caldarium/tepidarium wings,
// Stagnum Agrippae lake, Euripus canal & Apoxyomenos propylon (Dio 54.29.4; Pliny NH 34.62).
// -------------------------------------------------------------------------------------------------

function buildBathsAgrippa(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(40, ctx.p.L);
  const W = Math.max(32, ctx.p.W);
  const H = Math.max(12, ctx.p.H);
  const y = ctx.p.y;
  const brickWarm = mix(P.opusBrick, P.limewashApricot, 0.22);
  const tile = k.pickKilnTile();

  // Paved precinct platform & arched opus testaceum brick enclosure walls
  k.box(0, 0, y, L - 0.8, W - 0.8, 0.65, P.travertine, S.grandAshlar, S.opusSectileSquare);
  const deckY = y + 0.65;
  const encH = Math.max(3.8, H * 0.25);
  const flankBays = Math.max(6, Math.min(14, Math.round((L - 12) / 7.5)));
  const flankAw = Math.min(((L - 8) / Math.max(1, flankBays)) * 0.54, encH * 0.7);
  const flankAh = Math.max(1.0, Math.min(encH * 0.5, encH - flankAw / 2 - 0.45));
  for (const sv of [-1, 1]) {
    const ev = sv * (W / 2 - 1.7);
    k.arcade(0, ev, deckY, L - 8, 1.6, encH, flankBays, flankAw, flankAh, P.opusBrick, 0, S.opusTestaceum);
    k.box(0, ev, deckY + encH, L - 7.4, 2.0, 0.42, P.travertine, S.travertineAshlar);
  }
  const rearH = encH * 1.15;
  const rearBays = Math.max(5, Math.min(12, Math.round((W - 10) / 7.0)));
  const rearAw = Math.min(((W - 6) / Math.max(1, rearBays)) * 0.54, rearH * 0.7);
  const rearAh = Math.max(1.0, Math.min(rearH * 0.52, rearH - rearAw / 2 - 0.45));
  k.arcade(-L / 2 + 1.8, 0, deckY, W - 6, 1.8, rearH, rearBays, rearAw, rearAh, brickWarm, Math.PI / 2, S.opusTestaceum);
  k.box(-L / 2 + 1.8, 0, deckY + rearH, 2.2, W - 5.4, 0.48, P.carraraMarble, S.grandAshlar);
  // Central Aqua Virgo nymphaeum water-spout pavilion feeding the Euripus Virginis canal
  k.box(-L / 2 + 2.8, 0, deckY, 1.4, Math.min(10, W * 0.14), rearH * 0.92, P.carraraMarble, S.grandAshlar, undefined, 0, true);
  k.box(-L / 2 + 3.6, 0, deckY + 0.12, 1.4, Math.min(6.4, W * 0.09), rearH * 0.48, P.ceruleanWater, undefined, undefined, 0, true);
  k.box(-L / 2 + 2.8, 0, deckY + rearH * 0.92, 1.9, Math.min(10.8, W * 0.15), 0.44, shade(P.carraraMarble, 1.04), undefined, undefined, 0, true);

  // North (+u) hexastyle marble propylon (facing the Pantheon) with Lysippus's Apoxyomenos statue
  const propU = L / 2 - 6.6;
  const propW = Math.min(22, W * 0.3);
  const propD = 7.4;
  const propColH = Math.max(6.2, H * 0.4);
  k.box(propU, 0, deckY, propD, propW, 0.7, P.carraraMarble, S.grandAshlar, S.marblePaving);
  for (const su of [-1, 1]) {
    k.colRow(propU + su * propD * 0.35, -propW / 2 + 1.4, propU + su * propD * 0.35, propW / 2 - 1.4, 6, deckY + 0.7, propColH, 0.44, "corinthian", P.carraraMarble);
  }
  k.box(propU, 0, deckY + 0.7 + propColH, propD + 0.5, propW + 0.5, 1.15, P.carraraMarble, S.grandAshlar);
  k.saggingGableRoof(propU, 0, deckY + 0.7 + propColH + 1.15, propD, propW - 0.6, propW * 0.145, {
    roofColor: tile, gableWallColor: P.carraraMarble, sagAmount: 0.14, eaveOverhang: 0.38, segments: 2, antefixes: true,
  });
  k.statue(L / 2 - 1.8, 0, deckY, 3.6, P.agedBronze, false, true);

  // Hero Centerpiece: The Arco della Ciambella brick rotunda & 5-step lead dome with open oculus
  const rotU = L * 0.03;
  const rotR = Math.min(W * 0.195, L * 0.155);
  const rotDrumH = H * 0.58;
  const rotDomeH = H * 0.37;
  const rotOculusR = Math.max(1.7, rotR * 0.17);
  k.cyl(rotU, 0, deckY, rotR + 0.5, 1.6, P.travertine, 32, undefined, S.grandAshlar);
  k.cyl(rotU, 0, deckY + 1.6, rotR, rotDrumH - 1.6, brickWarm, 32, undefined, S.opusTestaceum);
  k.ring(rotU, 0, deckY + rotDrumH * 0.52, rotR + 0.55, rotR + 0.55, 1.2, 0.65, P.travertine, { seg: 32, surf: S.travertineAshlar });
  k.ring(rotU, 0, deckY + rotDrumH - 0.75, rotR + 0.68, rotR + 0.68, 1.4, 0.8, P.carraraMarble, { seg: 32, surf: S.grandAshlar });
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    k.box(rotU + Math.cos(ang) * rotR, Math.sin(ang) * rotR, deckY + 1.6, 0.65, 1.05, rotDrumH - 2.4, shade(P.opusBrick, 0.92), S.opusTestaceum, undefined, ang, true);
  }
  k.steppedDome(rotU, 0, deckY + rotDrumH - 0.15, rotR - 0.65, rotDomeH, {
    stepCount: 5, domeColor: P.leadDome, stepColor: mix(P.travertine, P.leadDome, 0.35), oculusRadius: rotOculusR, seg: 28,
  });
  k.cyl(rotU, 0, deckY + rotDrumH - 0.15 + rotDomeH - 0.1, Math.max(0.6, rotOculusR - 0.18), 0.18, "#28323d", 16, undefined, undefined, undefined, true);

  // Cross-vaulted Frigidarium hall & symmetrical vaulted Tepidarium/Caldarium wings
  const frigU = Math.min(propU - propD / 2 - 8.5, rotU + rotR + 6.4);
  const frigL = Math.min(13.2, L * 0.135);
  const frigW = Math.min(40, W * 0.5);
  const frigH = H * 0.6;
  k.quoinedWallBox(frigU, 0, deckY, frigL, frigW, frigH, { wallColor: P.opusBrick, quoinColor: P.travertine, surf: makeFacadeSurf(FACADE.temple, frigH * 0.5, deckY, 6.2, true), floors: 2, quoins: true });
  for (let i = -1; i <= 1; i++) {
    k.vault(frigU, (i * frigW) / 3, deckY + frigH, frigL + 0.4, frigW / 3 - 0.6, H * 0.18, shade(tile, 0.96), 0, S.terracottaRoof, 10);
  }

  const wingOffsetV = Math.min(W / 2 - 12.2, rotR + 10.2);
  const wingL = Math.min(25, L * 0.25);
  const wingW = Math.min(14.5, W * 0.185);
  const wingH = H * 0.47;
  for (const sv of [-1, 1]) {
    const wv = sv * wingOffsetV;
    k.quoinedWallBox(rotU - 1.5, wv, deckY, wingL, wingW, wingH, { wallColor: brickWarm, quoinColor: P.travertine, surf: S.opusTestaceum, floors: 2, quoins: true });
    k.vault(rotU - 1.5, wv, deckY + wingH, wingL + 0.5, wingW + 0.4, H * 0.16, tile, 0, S.terracottaRoof, 10);

    const apseR = Math.min(4.2, W / 2 - (wingOffsetV + wingW / 2) - 1.8);
    if (apseR >= 1.8) {
      const apseV = sv * (wingOffsetV + wingW / 2);
      k.cyl(rotU - 1.5, apseV, deckY, apseR, wingH * 0.88, P.opusBrick, 16, undefined, S.opusTestaceum);
      k.dome(rotU - 1.5, apseV, deckY + wingH * 0.88, apseR + 0.15, apseR * 0.62, P.leadDome, 16, S.metalDome);
    }
    const flueU = rotU - 1.5 - wingL * 0.42;
    const flueV = wv + sv * (wingW * 0.34);
    k.box(flueU, flueV, deckY, 1.8, 1.8, wingH + 3.4, P.opusBrickDark, S.opusTestaceum, undefined, 0, true);
    k.box(flueU, flueV, deckY + wingH + 3.4, 2.25, 2.25, 0.32, P.travertine, undefined, undefined, 0, true);

    const portU = (propU + frigU) / 2;
    k.colRow(portU - 5.5, wv - sv * 3.8, portU + 5.5, wv - sv * 3.8, 5, deckY, 6.2, 0.34, "ionic", P.carraraMarble);
    k.box(portU, wv + sv * 0.85, deckY, 12.2, 0.85, 6.2, brickWarm, S.opusTestaceum);
    k.box(portU, wv - sv * 1.4, deckY + 6.2, 12.4, 5.4, 0.52, P.travertine, S.travertineAshlar);
    k.saggingGableRoof(portU, wv - sv * 1.4, deckY + 6.72, 12.2, 5.2, 1.55, { roofColor: k.pickKilnTile(), gableWallColor: P.travertine, sagAmount: 0.14, eaveOverhang: 0.32, segments: 2, antefixes: true });
  }

  // Rear (-u) Stagnum Agrippae lake, Euripus Virginis canal & Mediterranean palaestra gardens
  const stagU = -L * 0.275;
  const stagL = Math.min(21, L * 0.21);
  const stagW = Math.min(34, W * 0.43);
  k.box(stagU, 0, deckY, stagL + 1.8, stagW + 1.8, 0.56, P.carraraMarble, S.grandAshlar, S.marblePaving);
  k.box(stagU, 0, deckY + 0.14, stagL, stagW, 0.36, P.ceruleanWater);
  k.cyl(stagU, 0, deckY + 0.2, 1.8, 1.5, P.carraraMarble, 12, 1.5, S.grandAshlar, S.marblePaving, true);
  k.cyl(stagU, 0, deckY + 1.7, 0.45, 1.6, P.giltBronze, 8, 0.18, undefined, undefined, true);

  const euripusU = -L * 0.44;
  k.box(euripusU, 0, deckY, 3.6, W * 0.72, 0.44, P.travertine, S.travertineAshlar);
  k.box(euripusU, 0, deckY + 0.12, 2.4, W * 0.68, 0.28, P.ceruleanWater);

  for (const sv of [-1, 1]) {
    const gv = sv * Math.min(W / 2 - 7.8, stagW / 2 + 9.2);
    k.gardenBed(stagU, gv, deckY, stagL * 0.92, 10.5, {
      curb: true,
      curbColor: P.travertine,
      curbHeight: 0.24,
      earthHeight: 0.14,
      density: 0.9,
    });
    k.stonePine(stagU - 2.0, gv, deckY + 0.26, 11.4);
    k.cypress(stagU + 5.2, gv - sv * 1.8, deckY + 0.26, 8.6);
    k.cypress(stagU - 6.8, gv + sv * 1.4, deckY + 0.26, 7.6);
    k.climbingIvy(rotU - rotR * 0.72, sv * (rotR * 0.68), deckY + 0.2, rotDrumH * 0.55, sv > 0 ? Math.PI * 0.75 : -Math.PI * 0.75);
    k.mossCushions(stagU, sv * (stagW / 2 + 0.65), deckY + 0.08, stagL * 0.75, 1.0, 6, 0.44);
  }
  k.mossCushions(euripusU + 1.5, 0, deckY + 0.08, 1.2, W * 0.5, 5, 0.38);
  return k.out;
}

// -------------------------------------------------------------------------------------------------
// Exported Monument Shard M43
// -------------------------------------------------------------------------------------------------

export const MONUMENT_SHARD_M43: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a4-pantheon-agrippa",
      title: "Pantheon of Agrippa",
      latinName: "Pantheum Agrippae",
      category: "monument",
      culture: "roman",
      eraSpan: [-25, 110],
      landmarkIds: ["a4-pantheon-agrippa"],
      dimensionsM: [44, 20, 20],
      materials: ["Carrara marble", "Travertine ashlar", "Imperial porphyry", "Syracusan gilt bronze", "Kiln terracotta"],
      tinyGladeDetails: [
        "Decastyle Corinthian front portico with gilded Syracusan bronze capital collars",
        "Pronaos porphyry niches holding bronze statues of Augustus and Agrippa",
        "Alternating travertine corner quoins on Carrara marble cella",
        "Sagging 6-swatch terracotta roof with antefixes, acroteria, and apex quadriga",
        "Damp plinth moss cushions and rear-corner climbing Hedera ivy",
      ],
      historicalSources: [
        "Cassius Dio 53.27.1–4, 66.24.2; Pliny NH 34.13, 36.38",
        "Platner-Ashby, Topographical Dictionary of Ancient Rome, pp. 382–386",
        "LTUR IV, pp. 54–61 (A. Ziolkowski); E. La Rocca, Agrippa's Pantheon (2015)",
      ],
      districtTag: "Campus Martius",
      audit: {
        passed: true,
        auditedBy: "critic-c08",
        vertexCount: 13979,
        triangleCount: 6819,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Cleared Augustus/Agrippa pronaos statues cleanly proud of porphyry niche backdrops under extended marble canopies; verified decastyle Syracusan bronze collars, quoined cella, sagging kiln roof, and bounds <= 1.0x LxW.",
      },
    },
    build: buildPantheonAgrippa,
  },
  {
    meta: {
      id: "monument:rome:a4-pantheon",
      title: "Pantheon",
      latinName: "Pantheum Hadriani",
      category: "monument",
      culture: "roman",
      eraSpan: [125, 2100],
      landmarkIds: ["a4-pantheon"],
      dimensionsM: [82.5, 58.1, 43.3],
      materials: ["Opus testaceum brick-faced concrete", "Carrara marble", "Mons Claudianus grey granite", "Aswan rose granite", "Lead dome plates", "Gilt bronze"],
      tinyGladeDetails: [
        "Three-tier brick rotunda drum with projecting travertine stringcourses and relieving pilasters",
        "7-stepped concrete dome with recessed dark sky-well oculus and gilt-bronze rim",
        "Intermediate avant-corps block featuring Hadrian's higher blind second pediment",
        "16-column octastyle portico: 8 grey granite front shafts + 8 pink Aswan inner aisle shafts",
        "Gilded Agrippa frieze inscription, tucked cypress groves, ivy seams, and dome-step moss",
      ],
      historicalSources: [
        "Historia Augusta, Hadrian 19.10; CIL VI 896",
        "Platner-Ashby, pp. 382–386; LTUR IV, pp. 54–61",
        "Claridge, Rome: An Oxford Archaeological Guide, pp. 226–234; MacDonald, The Pantheon (1976)",
      ],
      districtTag: "Campus Martius",
      audit: {
        passed: true,
        auditedBy: "critic-c08",
        vertexCount: 17152,
        triangleCount: 8160,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Fixed buried pediment tympanum relief, gilt bronze eagle, acroteria, and Agrippa frieze Z-fighting on the octastyle front, seated pronaos portal flush on portico deck, and verified 43.3m 7-stepped oculus dome.",
      },
    },
    build: buildPantheonHadrian,
  },
  {
    meta: {
      id: "monument:rome:a4-saepta",
      title: "Saepta Julia",
      latinName: "Saepta Iulia",
      category: "monument",
      culture: "roman",
      eraSpan: [-26, 1100],
      landmarkIds: ["a4-saepta"],
      dimensionsM: [310, 120, 14],
      materials: ["Carrara marble", "Travertine ashlar", "Opus sectile paving", "Kiln terracotta", "Plant-dyed linen awnings", "Gilt bronze"],
      tinyGladeDetails: [
        "Twin 310m marble-and-travertine galleries (Porticus Argonautarum & Porticus Meleagri)",
        "Central triumphal flank pavilions and sagging terracotta roofs with antefixes",
        "Northern octastyle marble propylon crowned by a gilt-bronze quadriga",
        "Southern magistrate rostra, concave Diribitorium apse, and tribal ovile voting lanes",
        "Luxury bazaar awnings, central cerulean reflecting basin, and corner stone-pine groves",
      ],
      historicalSources: [
        "Cicero, Ad Att. 4.16.8; Cassius Dio 53.23.1–2; Martial, Epigrams 9.59",
        "Lanciani, Forma Urbis Romae, pl. XV & XXI (FUR fr. 35–36)",
        "Platner-Ashby, pp. 460–461; LTUR IV, pp. 228–229 (E. Gatti)",
      ],
      districtTag: "Campus Martius",
      audit: {
        passed: true,
        auditedBy: "critic-c08",
        vertexCount: 43734,
        triangleCount: 20796,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Verified WIDE_FRONT orientation, twin Porticus Argonautarum & Meleagri galleries, Martial 9.59 luxury bazaar awnings, concave southern Diribitorium apse, and zero-overlap 310x120m bounding.",
      },
    },
    build: buildSaeptaJulia,
  },
  {
    meta: {
      id: "monument:rome:a4-baths-agrippa",
      title: "Baths of Agrippa",
      latinName: "Thermae Agrippae",
      category: "monument",
      culture: "roman",
      eraSpan: [-19, 2100],
      landmarkIds: ["a4-baths-agrippa"],
      dimensionsM: [100, 80, 20],
      materials: ["Opus testaceum brick", "Travertine ashlar", "Carrara marble", "Weathered lead dome", "Kiln terracotta vaults", "Aqua Virgo water"],
      tinyGladeDetails: [
        "Iconic Arco della Ciambella brick rotunda with 5-step lead dome and open sky-well oculus",
        "Three-bay cross-vaulted frigidarium and symmetrical apsidal caldarium/tepidarium wings",
        "Brick hypocaust chimney flues and northern marble propylon with Lysippus's Apoxyomenos",
        "Stagnum Agrippae swimming pool, Euripus Virginis canal, and arched Aqua Virgo nymphaeum",
        "Stone-pine and cypress palaestra gardens, humid basin moss cushions, and climbing ivy",
      ],
      historicalSources: [
        "Cassius Dio 53.27.1, 54.29.4; Pliny NH 34.62, 35.26",
        "Lanciani, Forma Urbis Romae, pl. XXI; Platner-Ashby, pp. 518–520",
        "LTUR V, pp. 40–42 (G. Ghini); Claridge, Rome, pp. 236–237; F. Yegül (1992)",
      ],
      districtTag: "Campus Martius",
      audit: {
        passed: true,
        auditedBy: "critic-c08",
        vertexCount: 23120,
        triangleCount: 10748,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Grounded floating palaestra portico roofs with supporting opus testaceum back walls and travertine entablature beams, added explicit Aqua Virgo nymphaeum water cascade feeding the Euripus, and verified Arco della Ciambella dome.",
      },
    },
    build: buildBathsAgrippa,
  },
];
