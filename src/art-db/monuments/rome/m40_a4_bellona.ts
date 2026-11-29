// Tiny Glade 3D Monument Shard M40 — Regio IX (Circus Flaminius / Southern Campus Martius)
// Bespoke archaeologically grounded blueprints for:
//   1. Temple of Bellona (Aedes Bellonae, 296 BCE / Augustan rebuilding + Columna Bellica)
//   2. Porticus of Octavia (Porticus Octaviae, 23 BCE / Severan Propylaeum, Curia & Libraries)
//   3. Theatre of Balbus (Theatrum Balbi, 13 BCE — 3-tier travertine cavea & four onyx stage columns)
//   4. Crypta Balbi (Crypta Balbi, 13 BCE — vaulted tufa cryptoporticus & monumental rear exedra)

import { makeFacadeSurf, TG_ROMAN_PALETTE, TG_SURF, TgCityKit } from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { FACADE, mix, shade, type Solid } from "@/worlds/cities/engine/solids";
import type { Order } from "@/worlds/cities/engine/types";

interface WingOpts {
  wallColor: string;
  colColor: string;
  trimColor: string;
  roofColor: string;
  order: Order;
  outerSign: -1 | 1;
  alongV?: boolean;
  doubleAisle?: boolean;
  vaultedCrypt?: boolean;
  wallSurf?: typeof TG_SURF.travertineAshlar;
}

/** Classical portico wing with stylobate, exterior wall/cryptoporticus vault, colonnade & sagging kiln roof. */
function buildPorticoWing(k: TgCityKit, u: number, v: number, y: number, span: number, depth: number, h: number, opts: WingOpts): void {
  const safeSpan = Math.max(4, span);
  const safeDepth = Math.max(4, depth);
  const alongV = opts.alongV ?? false;
  const turn = alongV ? Math.PI / 2 : 0;
  const wallH = Math.max(3.2, h * 0.68);
  const entH = Math.max(0.75, h * 0.12);
  const roofH = Math.max(1.2, safeDepth * 0.19);
  const colR = Math.min(0.44, Math.max(0.24, wallH * 0.052));
  const nCols = Math.max(3, Math.round(safeSpan / 3.8));
  const styloH = 0.42;
  const pt = (along: number, across: number): [number, number] =>
    alongV ? [u + across, v + along] : [u + along, v + across];

  k.box(u, v, y, safeSpan, safeDepth, styloH, opts.trimColor, TG_SURF.travertineAshlar, TG_SURF.marblePaving, turn);
  const deckY = y + styloH;
  const backOff = opts.outerSign * (safeDepth / 2 - 0.55);
  const frontOff = -opts.outerSign * (safeDepth / 2 - 0.85);
  const [bu, bv] = pt(0, backOff);
  k.box(bu, bv, deckY, safeSpan, 0.95, wallH, opts.wallColor, opts.wallSurf ?? TG_SURF.grandAshlar, undefined, turn);

  if (opts.vaultedCrypt) {
    const nArch = Math.max(4, Math.round(safeSpan / 4.4));
    const aw = Math.min((safeSpan / Math.max(1, nArch)) * 0.64, wallH * 0.55);
    const [au, av] = pt(0, backOff + opts.outerSign * 0.32);
    k.arcade(au, av, deckY, safeSpan, 0.55, wallH, nArch, aw, Math.max(0.6, wallH * 0.52), shade(opts.wallColor, 0.95), turn, TG_SURF.rusticAshlar, true);
    const [vu, vv] = pt(0, opts.outerSign * (safeDepth * 0.12));
    k.vault(vu, vv, deckY + wallH * 0.64, safeSpan - 0.8, safeDepth * 0.56, wallH * 0.34, shade(opts.wallColor, 0.92), turn, TG_SURF.opusTestaceum, 8);
  }

  const [f0u, f0v] = pt(-safeSpan / 2 + 1.1, frontOff);
  const [f1u, f1v] = pt(safeSpan / 2 - 1.1, frontOff);
  k.colRow(f0u, f0v, f1u, f1v, nCols, deckY, wallH, colR, opts.order, opts.colColor);
  if (opts.doubleAisle) {
    const midOff = -opts.outerSign * (safeDepth * 0.04);
    const [m0u, m0v] = pt(-safeSpan / 2 + 1.4, midOff);
    const [m1u, m1v] = pt(safeSpan / 2 - 1.4, midOff);
    k.colRow(m0u, m0v, m1u, m1v, Math.max(3, Math.round(nCols * 0.65)), deckY, wallH, colR * 0.94, opts.order, mix(opts.colColor, TG_ROMAN_PALETTE.cipollino, 0.45));
  }

  const entY = deckY + wallH;
  k.box(u, v, entY, safeSpan, safeDepth + 0.12, entH * 0.62, opts.trimColor, TG_SURF.grandAshlar, undefined, turn);
  k.box(u, v, entY + entH * 0.62, safeSpan + 0.24, safeDepth + 0.44, entH * 0.38, shade(opts.trimColor, 1.05), TG_SURF.travertineAshlar, undefined, turn);
  k.saggingGableRoof(u, v, entY + entH, safeSpan - 0.6, safeDepth - 0.1, roofH, {
    roofColor: opts.roofColor, gableWallColor: opts.trimColor, turn, eaveOverhang: 0.38, segments: safeSpan > 40 ? 4 : 3, antefixes: true,
  });
}

/** Quoined corner pavilion with stone cornice & hipped terracotta roof for quadriporticus ensembles. */
function buildCornerPavilion(
  k: TgCityKit, u: number, v: number, y: number, size: number, h: number,
  wallColor: string, trimColor: string, roofColor: string, surf: typeof TG_SURF.grandAshlar, dadoColor?: string
): void {
  k.quoinedWallBox(u, v, y, size, size, h, { wallColor, quoinColor: trimColor, dadoColor, surf, floors: 2 });
  k.box(u, v, y + h, size + 0.48, size + 0.48, 0.6, shade(trimColor, 1.04), TG_SURF.travertineAshlar);
  k.hip(u, v, y + h + 0.6, size + 0.85, size + 0.85, size * 0.22, mix(roofColor, k.pickKilnTile(), 0.32), TG_SURF.terracottaRoof);
}

// -------------------------------------------------------------------------------------------------
// 1. TEMPLE OF BELLONA (a4-bellona)
// -------------------------------------------------------------------------------------------------

function buildTempleOfBellona(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;
  const { anisTufa: tufa, travertine: trav, carraraMarble: marble, agedBronze, giltBronze } = TG_ROMAN_PALETTE;
  const roofC = k.pickKilnTile();

  // Grounded travertine precinct terrace (area Bellonae)
  const areaH = 0.28;
  k.box(0, 0, y, L - 0.3, W - 0.3, areaH, trav, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  const areaY = y + areaH;

  // High Anio tufa podium with marble front stairs, parotid bronze statues & Claudian clipei shields
  const foreL = Math.min(6.8, L * 0.165);
  const podL = Math.max(10, L - foreL - 2.2);
  const podW = Math.max(7, W - 2.2);
  const podU = -foreL / 2 + 0.15;
  const podH = Math.max(2.8, H * 0.185);
  const { topY, stairDepth } = k.steppedPodium(podU, 0, areaY, podL, podW, podH, {
    stoneColor: tufa, marbleColor: marble, frontStairs: true, stairWidthFrac: 0.72, parotidStatues: true,
  });

  const deckL = Math.max(6, podL - stairDepth);
  const deckU = podU - stairDepth / 2;
  for (const sv of [-1, 1]) {
    for (let i = -2; i <= 2; i++) {
      const cu = deckU + i * (deckL * 0.16);
      k.box(cu, sv * (podW / 2 + 0.06), areaY + podH * 0.42, 0.72, 0.14, 0.72, agedBronze, undefined, undefined, 0, true);
      k.box(cu, sv * (podW / 2 + 0.1), areaY + podH * 0.48, 0.34, 0.16, 0.34, giltBronze, undefined, undefined, 0, true);
    }
  }

  // Hexastyle (6 x 9) peripteral Corinthian colonnade & deep Augustan pronaos
  const entH = Math.max(1.6, H * 0.125);
  const roofH = Math.max(2.1, podW * 0.175);
  const colH = Math.max(5.5, H - podH - entH - roofH - areaH);
  const nFront = Math.max(4, Math.min(8, ctx.lm?.columns ?? 6));
  const spanV = Math.max(3, podW - 1.9);
  const bayV = spanV / Math.max(1, nFront - 1);
  const colR = Math.min(0.62, Math.max(0.28, bayV * 0.185));
  const colFrontU = deckU + deckL / 2 - 0.95;
  const colBackU = deckU - deckL / 2 + 0.95;
  const nFlank = Math.max(6, Math.min(11, Math.round((colFrontU - colBackU) / Math.max(1.8, bayV)) + 1));

  k.colRow(colFrontU, -spanV / 2, colFrontU, spanV / 2, nFront, topY, colH, colR, "corinthian", marble);
  k.colRow(colFrontU - bayV, -spanV / 2, colFrontU - bayV, spanV / 2, 2, topY, colH, colR, "corinthian", marble);
  for (const sv of [-1, 1]) {
    k.colRow(colBackU, sv * (spanV / 2), colFrontU - bayV * 2, sv * (spanV / 2), Math.max(4, nFlank - 2), topY, colH, colR * 0.96, "corinthian", shade(marble, 0.98));
  }
  k.colRow(colBackU, -spanV / 2 + bayV, colBackU, spanV / 2 - bayV, Math.max(2, nFront - 2), topY, colH, colR * 0.94, "corinthian", shade(marble, 0.96));

  // Quoined tufa-and-stucco cella with Pompeian dado & monumental bronze war doors
  const cellaL = Math.max(5, deckL * 0.56);
  const cellaW = Math.max(4, podW * 0.58);
  const cellaU = deckU - deckL * 0.12;
  k.quoinedWallBox(cellaU, 0, topY, cellaL, cellaW, colH, {
    wallColor: mix(tufa, TG_ROMAN_PALETTE.limewashCream, 0.55), quoinColor: trav, dadoColor: TG_ROMAN_PALETTE.pompeianRed, surf: TG_SURF.grandAshlar, floors: 2,
  });
  const doorU = cellaU + cellaL / 2 + 0.14;
  const doorW = Math.min(3.8, cellaW * 0.36);
  const doorH = colH * 0.66;
  k.box(doorU, 0, topY, 0.32, doorW + 0.9, doorH + 0.55, marble, TG_SURF.travertineAshlar);
  k.box(doorU + 0.12, 0, topY + doorH + 0.45, 0.52, doorW + 1.45, 0.42, shade(marble, 1.04));
  k.box(doorU + 0.14, 0, topY + 0.08, 0.2, doorW, doorH, agedBronze, TG_SURF.timberGrain, undefined, 0, true);
  k.box(doorU + 0.2, 0, topY + doorH * 0.5, 0.12, 0.16, doorH * 0.85, giltBronze, undefined, undefined, 0, true);

  // Entablature, sagging 6-swatch kiln terracotta roof, tympanum reliefs, acroteria & Bellona quadriga
  const entY = topY + colH;
  const roofSpanU = deckL - 0.1;
  const roofSpanV = podW - 0.1;
  k.box(deckU, 0, entY, roofSpanU, roofSpanV, entH * 0.42, marble, TG_SURF.grandAshlar);
  k.box(deckU, 0, entY + entH * 0.42, roofSpanU + 0.14, roofSpanV + 0.14, entH * 0.34, mix(trav, tufa, 0.35));
  k.box(deckU, 0, entY + entH * 0.76, roofSpanU + 0.55, roofSpanV + 0.55, entH * 0.24, shade(marble, 1.04));
  k.saggingGableRoof(deckU, 0, entY + entH, roofSpanU - 0.15, roofSpanV - 0.15, roofH, {
    roofColor: roofC, gableWallColor: marble, eaveOverhang: 0.4, segments: 3, antefixes: true,
  });
  for (const su of [-1, 1]) {
    const pedU = deckU + su * (roofSpanU / 2 + 0.28);
    k.box(pedU, 0, entY + entH + 0.16, 0.24, roofSpanV * 0.46, roofH * 0.44, shade(marble, 0.93), undefined, undefined, 0, true);
    for (const sv of [-1, 1]) {
      const av = sv * (roofSpanV / 2 + 0.18);
      k.box(pedU, av, entY + entH, 0.55, 0.55, 0.45, marble, undefined, undefined, 0, true);
      k.cyl(pedU, av, entY + entH + 0.45, 0.22, 0.9, giltBronze, 6, 0.06, undefined, undefined, true);
    }
  }
  k.quadriga(deckU + roofSpanU / 2 - 0.4, 0, entY + entH + roofH * 0.88, Math.min(3.2, podW * 0.18), 0, giltBronze);

  // Columna Bellica (war-spear pillar on ager hostilis peperino cippus) & horned marble Ara Bellonae
  const foreU = L / 2 - Math.max(2.1, foreL * 0.46);
  const bellicaV = Math.min(W * 0.2, 3.2);
  k.box(foreU, bellicaV, areaY, 2.0, 2.0, 0.34, TG_ROMAN_PALETTE.peperino, TG_SURF.rusticAshlar);
  k.box(foreU, bellicaV, areaY + 0.34, 1.35, 1.35, 0.38, trav, TG_SURF.travertineAshlar);
  k.col(foreU, bellicaV, areaY + 0.72, 0.24, 2.65, "tuscan", tufa);
  k.cyl(foreU, bellicaV, areaY + 3.37, 0.08, 0.78, giltBronze, 6, 0.015, undefined, undefined, true);

  const altarV = -Math.min(W * 0.18, 2.8);
  k.box(foreU, altarV, areaY, 2.1, 2.5, 0.28, trav, TG_SURF.travertineAshlar);
  k.box(foreU, altarV, areaY + 0.28, 1.5, 1.85, 1.05, marble, TG_SURF.grandAshlar);
  k.box(foreU, altarV, areaY + 1.33, 1.68, 2.05, 0.22, shade(marble, 1.04));
  k.cyl(foreU, altarV, areaY + 1.55, 0.42, 0.26, agedBronze, 10, 0.5, undefined, undefined, true);

  for (const sv of [-1, 1]) {
    k.mossCushions(podU - podL * 0.15, sv * (podW / 2 + 0.22), areaY + 0.05, podL * 0.55, 0.45, 5, 0.42);
    k.climbingIvy(deckU - deckL / 2 - 0.08, sv * podW * 0.34, areaY, podH * 0.9, Math.PI);
    k.cypress(-L / 2 + 1.25, sv * (W / 2 - 1.25), areaY, Math.min(7.8, H * 0.39));
  }
  k.mossCushions(foreU, bellicaV, areaY + 0.05, 1.6, 1.6, 3, 0.3);
  return k.out;
}

// -------------------------------------------------------------------------------------------------
// 2. PORTICUS OF OCTAVIA (a4-porticus-octaviae)
// -------------------------------------------------------------------------------------------------

function buildPorticusOctaviae(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;
  const { carraraMarble: marble, travertine: trav, opusBrick: brick, cipollino: cip, giltBronze, agedBronze } = TG_ROMAN_PALETTE;
  const roofC = k.pickKilnTile();

  // Stepped marble crepidoma & opus sectile sanctuary esplanade
  const baseH = 0.55;
  k.box(0, 0, y, L - 0.4, W - 0.4, baseH * 0.5, trav, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  k.box(0, 0, y + baseH * 0.5, L - 1.1, W - 1.1, baseH * 0.5, marble, TG_SURF.grandAshlar, TG_SURF.opusSectileSquare);
  const courtY = y + baseH;

  // Perimeter quadriporticus inset by 3.2 m so Propylaeum pediment & acroteria remain strictly bounded
  const edgeInset = 3.2;
  const wingD = Math.min(11.2, Math.min(L, W) * 0.105);
  const pavS = wingD + 1.2;
  const ringU = L / 2 - edgeInset - wingD / 2;
  const ringV = W / 2 - edgeInset - wingD / 2;
  const portH = Math.max(8.5, H * 0.92);
  const pavU = L / 2 - edgeInset - pavS / 2;
  const pavV = W / 2 - edgeInset - pavS / 2;
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      buildCornerPavilion(k, su * pavU, sv * pavV, courtY, pavS, portH * 0.78, shade(marble, 0.97), trav, roofC, TG_SURF.grandAshlar);
    }
  }

  // East & West double-aisle Corinthian marble portico wings
  const sideSpan = Math.max(12, W - 2 * edgeInset - 2 * pavS + 0.4);
  for (const su of [-1, 1] as const) {
    buildPorticoWing(k, su * ringU, 0, courtY, sideSpan, wingD, portH, {
      wallColor: shade(marble, 0.95), colColor: marble, trimColor: marble,
      roofColor: su < 0 ? roofC : mix(roofC, k.pickKilnTile(), 0.35), order: "corinthian", outerSign: su, alongV: true, doubleAisle: true,
    });
  }

  // Front (+v) wings + iconic surviving Propylaeum of Octavia (tetrastyle-in-antis + Severan brick arch)
  const propW = Math.min(20.5, L * 0.175);
  const propD = wingD + 2.4;
  const frontSpan = Math.max(10, (L - 2 * edgeInset - 2 * pavS - propW) / 2);
  for (const su of [-1, 1]) {
    buildPorticoWing(k, su * (propW / 2 + frontSpan / 2), ringV, courtY, frontSpan, wingD, portH, {
      wallColor: shade(marble, 0.96), colColor: marble, trimColor: marble, roofColor: roofC, order: "corinthian", outerSign: 1, doubleAisle: true,
    });
  }
  const propV = ringV + 0.35;
  const propColH = Math.max(7.2, portH * 0.88);
  k.box(0, propV, courtY, propW + 1.2, propD + 0.6, 0.55, trav, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  const propDeckY = courtY + 0.55;
  for (const su of [-1, 1]) {
    const pu = su * (propW / 2 - 1.35);
    k.box(pu, propV, propDeckY, 2.5, propD - 0.8, propColH, shade(marble, 0.97), TG_SURF.grandAshlar);
    k.arcade(pu, propV, propDeckY, propD * 0.62, 2.65, propColH * 0.88, 1, Math.min(propD * 0.34, propColH * 0.6), propColH * 0.44, brick, Math.PI / 2, TG_SURF.opusTestaceum);
  }
  for (const dv of [-propD / 2 + 0.9, propD / 2 - 0.9]) {
    k.colRow(-propW * 0.32, propV + dv, propW * 0.32, propV + dv, 4, propDeckY, propColH, 0.56, "corinthian", marble);
  }
  const relH = propColH * 0.48;
  const relAw = Math.min(propW * 0.34, Math.max(1.2, (relH - 0.7) * 1.6));
  k.arcade(0, propV + propD / 2 - 0.9, propDeckY + propColH * 0.52, propW * 0.54, 0.85, relH, 1, relAw, Math.max(0.4, relH - relAw * 0.55 - 0.35), brick, 0, TG_SURF.opusTestaceum, true);
  const propApex = k.pedimentedRoof(0, propV, propDeckY + propColH, propD - 0.4, propW + 0.2, Math.max(1.5, portH * 0.18), {
    marbleColor: marble, friezeColor: shade(trav, 0.95), roofColor: roofC, pitch: 0.18, acroteria: true, turn: Math.PI / 2,
  });
  k.quadriga(0, propV + propD / 2 - 0.9, propApex - 0.35, 3.2, Math.PI / 2, giltBronze);

  // Rear (-v) wing: Curia Octaviae (stepped lead dome) flanked by Greek & Latin Libraries
  const curiaW = Math.min(24, L * 0.2);
  const libW = Math.min(18, L * 0.145);
  const rearCenter = curiaW + libW * 2 + 2.4;
  const rearSpan = Math.max(8, (L - 2 * edgeInset - 2 * pavS - rearCenter) / 2);
  for (const su of [-1, 1]) {
    buildPorticoWing(k, su * (rearCenter / 2 + rearSpan / 2), -ringV, courtY, rearSpan, wingD, portH, {
      wallColor: shade(marble, 0.95), colColor: marble, trimColor: marble, roofColor: roofC, order: "corinthian", outerSign: -1, doubleAisle: true,
    });
    const lu = su * (curiaW / 2 + libW / 2 + 0.6);
    const libH = portH * 0.88;
    k.quoinedWallBox(lu, -ringV + 0.8, courtY, libW, wingD + 1.8, libH, {
      wallColor: shade(marble, 0.98), quoinColor: trav, surf: makeFacadeSurf(FACADE.temple, libH / 2, courtY, 3.8, true), floors: 2,
    });
    k.colRow(lu - libW * 0.38, -ringV + wingD / 2 + 2.1, lu + libW * 0.38, -ringV + wingD / 2 + 2.1, 6, courtY, libH * 0.86, 0.36, "corinthian", cip);
    k.saggingGableRoof(lu, -ringV + 0.8, courtY + libH, libW - 0.2, wingD + 1.6, 2.2, { roofColor: k.pickKilnTile(), gableWallColor: marble, eaveOverhang: 0.36, antefixes: true });
  }
  const curiaH = portH * 1.05;
  k.box(0, -ringV + 1.2, courtY, curiaW, wingD + 2.4, curiaH, marble, TG_SURF.grandAshlar);
  k.colRow(-curiaW * 0.38, -ringV + wingD / 2 + 2.8, curiaW * 0.38, -ringV + wingD / 2 + 2.8, 6, courtY, curiaH * 0.88, 0.44, "corinthian", TG_ROMAN_PALETTE.gialloAntico);
  k.steppedDome(0, -ringV + 1.0, courtY + curiaH, Math.min(curiaW, wingD + 2.2) * 0.45, 4.4, {
    stepCount: 3, domeColor: TG_ROMAN_PALETTE.leadDome, stepColor: shade(marble, 0.94), oculusRadius: 1.4,
  });

  // Courtyard: Lysippus's Granicus Monument (Turma Alexandri), labra fountains, sanctuary terraces & gardens
  const granV = ringV - wingD * 0.5 - 12.5;
  k.box(0, granV, courtY, 16.5, 6.2, 0.72, marble, TG_SURF.grandAshlar, TG_SURF.marblePaving);
  k.statue(0, granV, courtY + 0.72, 4.4, giltBronze, true, true);
  const sanctV = -W * 0.06;
  for (const su of [-1, 1]) {
    k.statue(su * 5.2, granV, courtY + 0.72, 3.6, agedBronze, true, true);
    k.cyl(su * 17.5, granV, courtY, 3.2, 0.75, marble, 16, 3.0, TG_SURF.travertineAshlar);
    k.cyl(su * 17.5, granV, courtY + 0.62, 2.7, 0.22, TG_ROMAN_PALETTE.ceruleanWater, 16);
    k.cyl(su * 17.5, granV, courtY + 0.75, 0.55, 1.4, cip, 10, 0.85, undefined, undefined, true);
    k.mossCushions(su * 17.5, granV, courtY + 0.72, 4.8, 4.8, 4, 0.35);

    const tu = su * Math.min(20, L * 0.16);
    k.box(tu, sanctV, courtY, 24, 34, 0.52, shade(marble, 0.98), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
    k.box(tu, sanctV + 19.5, courtY, 2.8, 2.2, 1.35, marble, TG_SURF.grandAshlar);
    k.cyl(tu, sanctV + 19.5, courtY + 1.35, 0.45, 0.25, giltBronze, 8, 0.52, undefined, undefined, true);

    const gv = ringU - wingD * 0.5 - 5.2;
    k.box(su * gv, 0, courtY, 4.6, sideSpan * 0.72, 0.34, trav, TG_SURF.travertineAshlar);
    k.box(su * gv, 0, courtY + 0.3, 3.8, sideSpan * 0.7, 0.16, TG_ROMAN_PALETTE.mossCrown, TG_SURF.shrubFoliage);
    for (let i = -2; i <= 2; i++) {
      const tv = i * (sideSpan * 0.155);
      if (i % 2 === 0) k.cypress(su * gv, tv, courtY + 0.42, 8.8);
      else k.stonePine(su * gv, tv, courtY + 0.42, 11.4);
    }
    k.statue(su * (gv - 3.6), granV - 14, courtY, 3.4, marble, false, true);
    k.climbingIvy(su * (ringU + wingD / 2 + 0.06), W * 0.22, courtY, portH * 0.62, su > 0 ? 0 : Math.PI);
  }
  return k.out;
}

// -------------------------------------------------------------------------------------------------
// 3. THEATRE OF BALBUS (a4-theatre-balbus)
// -------------------------------------------------------------------------------------------------

function buildTheatreOfBalbus(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;
  const { travertine: trav, carraraMarble: marble, gialloAntico: onyx, opusBrick: brick, giltBronze } = TG_ROMAN_PALETTE;
  const roofC = k.pickKilnTile();

  const wallD = 2.4;
  const R = Math.max(14, Math.min(W * 0.445, L * 0.4));
  const cu = Math.max(-L / 2 + R + wallD / 2 + 1.8, -L * 0.03);
  const tiers = Math.max(2, Math.min(3, ctx.lm?.levels ?? 3));
  const baseH = 0.55;
  const facadeH = Math.max(12, H - baseH);
  const tierH = facadeH / tiers;
  const bays = Math.max(16, Math.min(28, Math.round((Math.PI * R) / 4.8)));

  // Semicircular travertine stylobate + 3 arcaded orders (Tuscan, statue-filled Ionic, Corinthian)
  k.ring(cu, 0, y, R + wallD / 2 + 0.55, R + wallD / 2 + 0.55, wallD + 1.8, baseH, shade(trav, 0.94), {
    a0: Math.PI / 2, a1: Math.PI * 1.5, seg: bays * 2, surf: TG_SURF.travertineAshlar, top: TG_SURF.marblePaving,
  });
  const orders: Order[] = ["tuscan", "ionic", "corinthian"];
  for (let i = 0; i < tiers; i++) {
    k.ellipseArcadeTier(cu, 0, y + baseH + i * tierH, R, R, tierH, bays, wallD, shade(trav, 0.98 + i * 0.02), {
      a0: Math.PI / 2, a1: Math.PI * 1.5, archW: 0.58, archH: 0.5, order: orders[Math.min(2, i)],
      colColor: shade(trav, 1.04), statuesInArches: i === 1, surf: i === 0 ? TG_SURF.grandAshlar : TG_SURF.travertineAshlar,
    });
  }

  // Summa cavea terracotta roof ring, oak velarium masts & sun-bleached linen awning canopy
  const topY = y + baseH + facadeH;
  const portDepth = Math.min(4.6, R * 0.14);
  k.ring(cu, 0, topY - 0.1, R + 0.3, R + 0.3, portDepth, 0.55, roofC, { a0: Math.PI / 2, a1: Math.PI * 1.5, seg: bays * 2, surf: TG_SURF.terracottaRoof });
  k.ring(cu, 0, topY - 1.35, R - portDepth * 0.4, R - portDepth * 0.4, R * 0.24, 0.28, TG_ROMAN_PALETTE.awningLinen, { a0: Math.PI / 2, a1: Math.PI * 1.5, seg: bays, surf: TG_SURF.linenCloth, detail: true });
  for (let i = 0; i <= bays; i += 2) {
    const a = Math.PI / 2 + (Math.PI * i) / Math.max(1, bays);
    k.cyl(cu + Math.cos(a) * (R + 0.55), Math.sin(a) * (R + 0.55), topY - 1.8, 0.14, 4.2, TG_ROMAN_PALETTE.agedOak, 5, 0.11, TG_SURF.timberGrain, undefined, true);
  }

  // Eleven tiered marble cavea rows with travertine praecinctiones aisles & opus sectile orchestra
  const innerR = R - wallD * 0.8;
  const orchR = Math.max(6.5, R * 0.31);
  const seatSpan = Math.max(4, innerR - orchR);
  const seatRows = 11;
  for (let i = 0; i < seatRows; i++) {
    const frac = i / seatRows;
    const isAisle = i === 3 || i === 7;
    k.ring(cu, 0, y + baseH, innerR - seatSpan * frac, innerR - seatSpan * frac, seatSpan / seatRows + 0.42, 2.0 + (facadeH - 4.6) * (1 - frac), isAisle ? shade(trav, 0.94) : shade(marble, 1 - frac * 0.05), {
      a0: Math.PI / 2, a1: Math.PI * 1.5, seg: 30, surf: TG_SURF.travertineAshlar,
    });
  }
  k.cyl(cu, 0, y, orchR + 0.6, baseH + 0.15, marble, 24, undefined, TG_SURF.travertineAshlar, TG_SURF.opusSectileSquare);
  k.cyl(cu, 0, y + baseH + 0.15, orchR * 0.62, 0.08, onyx, 20, undefined, TG_SURF.opusSectileSquare);

  // Oak-decked pulpitum & 3-storey Scaenae Frons with Balbus's four celebrated onyx columns (Pliny NH 36.60)
  const pulpStart = cu + orchR * 0.36;
  const pulpD = Math.min(7.6, R * 0.22);
  const scW = Math.min(W - 3.6, R * 1.94);
  const scD = Math.min(11.5, Math.max(6.5, L / 2 - (pulpStart + pulpD) - 8.5));
  const scU = pulpStart + pulpD + scD / 2;
  const scH = facadeH * 0.96;

  k.box(pulpStart + pulpD / 2, 0, y, pulpD, scW * 0.78, 1.55, marble, TG_SURF.grandAshlar, TG_SURF.timberGrain);
  for (let i = -3; i <= 3; i++) {
    k.box(pulpStart - 0.08, i * (scW * 0.095), y + 0.25, 0.25, 1.35, 1.05, shade(trav, 0.9), undefined, undefined, 0, true);
  }
  k.quoinedWallBox(scU, 0, y, scD, scW, scH, { wallColor: shade(trav, 0.98), quoinColor: marble, dadoColor: mix(brick, trav, 0.4), surf: TG_SURF.grandAshlar, floors: 3 });

  const fronsU = scU - scD / 2 - 0.45;
  const stageY = y + 1.55;
  const tierStageH = (scH - 2.6) / 3;
  k.box(fronsU + 0.25, 0, stageY, 0.6, 5.2, tierStageH * 1.35, TG_ROMAN_PALETTE.darkTimber);
  for (const sv of [-1, 1]) k.box(fronsU + 0.25, sv * (scW * 0.24), stageY, 0.55, 3.2, tierStageH * 1.1, TG_ROMAN_PALETTE.darkTimber);
  const wingEntSpan = Math.max(2.0, scW * 0.41 - 4.8);
  for (let tier = 0; tier < 3; tier++) {
    const ty = stageY + tier * tierStageH;
    const ch = tierStageH * 0.84;
    for (const sv of [-1, 1]) {
      k.colRow(fronsU - 0.55, sv * (scW * 0.14), fronsU - 0.55, sv * (scW * 0.36), 4, ty, ch, 0.42 - tier * 0.05, tier === 1 ? "ionic" : "corinthian", tier === 1 ? TG_ROMAN_PALETTE.cipollino : marble);
      if (tier < 2) {
        k.box(fronsU - 0.35, sv * (4.8 + wingEntSpan * 0.5), ty + ch, 1.45, wingEntSpan, tierStageH * 0.16, shade(marble, 1.03), TG_SURF.grandAshlar);
      }
    }
    if (tier === 2) {
      k.box(fronsU - 0.35, 0, ty + ch, 1.45, scW * 0.82, tierStageH * 0.16, shade(marble, 1.03), TG_SURF.grandAshlar);
    }
  }
  for (const dv of [-3.6, -1.9, 1.9, 3.6]) {
    k.col(fronsU - 0.95, dv, stageY, 0.48, tierStageH * 1.32, "corinthian", onyx, TG_ROMAN_PALETTE.pompeianOchre);
  }
  k.pedimentedRoof(fronsU - 0.65, 0, stageY + tierStageH * 1.32, 2.2, 8.8, 1.05, { marbleColor: marble, friezeColor: onyx, roofColor: giltBronze, pitch: 0.2, acroteria: false });
  k.statue(fronsU - 0.75, 0, stageY + tierStageH * 1.32 + 2.8, 2.8, giltBronze, false, false);
  k.saggingGableRoof(scU, 0, y + scH, scW - 1.2, scD + 0.6, 2.8, { roofColor: roofC, gableWallColor: trav, turn: Math.PI / 2, eaveOverhang: 0.4, segments: 4, antefixes: true });

  // Flanking Versurae (Basilicae) pavilions & rear Postscaenium colonnade toward Crypta Balbi (+u)
  const versU = (cu + scU) / 2;
  const versL = Math.max(6, scU - cu);
  const versW = Math.min(7.5, R * 0.21);
  for (const sv of [-1, 1]) {
    const vv = sv * (scW / 2 - versW / 2);
    k.quoinedWallBox(versU, vv, y, versL, versW, scH * 0.88, { wallColor: trav, quoinColor: marble, surf: TG_SURF.travertineAshlar, floors: 3 });
    k.saggingGableRoof(versU, vv, y + scH * 0.88, versL - 0.4, versW - 0.2, 1.9, { roofColor: mix(roofC, k.pickKilnTile(), 0.4), gableWallColor: trav, eaveOverhang: 0.35, antefixes: true });
    k.climbingIvy(versU - versL * 0.2, vv + sv * (versW / 2 + 0.08), y, scH * 0.42, sv > 0 ? Math.PI / 2 : -Math.PI / 2);
  }

  const postU = Math.min(L / 2 - 4.2, scU + scD / 2 + 3.6);
  const postD = Math.max(3.2, (postU - (scU + scD / 2)) * 2);
  if (postU + postD / 2 <= L / 2 - 0.6) {
    k.box(postU, 0, y, postD, scW * 0.9, baseH, trav, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
    k.colRow(postU + postD / 2 - 0.75, -scW * 0.42, postU + postD / 2 - 0.75, scW * 0.42, Math.max(8, Math.round((scW * 0.86) / 4.4)), y + baseH, tierH * 0.92, 0.38, "tuscan", trav);
    k.box(postU, 0, y + baseH + tierH * 0.92, postD + 0.2, scW * 0.9, 0.85, marble, TG_SURF.grandAshlar);
    k.saggingGableRoof(postU, 0, y + baseH + tierH * 0.92 + 0.85, scW * 0.88, postD, 1.35, { roofColor: roofC, gableWallColor: trav, turn: Math.PI / 2, eaveOverhang: 0.32 });
    if (postU + postD / 2 + 2.6 <= L / 2) {
      for (const sv of [-1, 1]) k.statue(postU + postD / 2 + 1.5, sv * (scW * 0.22), y, 3.0, TG_ROMAN_PALETTE.agedBronze, false, true);
    }
  }
  for (let i = 0; i < 5; i++) {
    const a = Math.PI * 0.65 + (i / 4) * Math.PI * 0.7;
    k.mossCushions(cu + Math.cos(a) * (R + 1.4), Math.sin(a) * (R + 1.4), y + 0.05, 1.4, 1.4, 3, 0.45);
  }
  return k.out;
}

// -------------------------------------------------------------------------------------------------
// 4. CRYPTA BALBI (a4-crypta-balbi)
// -------------------------------------------------------------------------------------------------

function buildCryptaBalbi(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;
  const { anisTufa: tufa, peperino, travertine: trav, opusBrick: brick, carraraMarble: marble } = TG_ROMAN_PALETTE;
  const roofC = k.pickKilnTile();

  const baseH = 0.45;
  k.box(0, 0, y, L - 0.4, W - 0.4, baseH, peperino, TG_SURF.rusticAshlar, TG_SURF.brickHerringbone);
  const courtY = y + baseH;

  // Perimeter recessed at -v so the giant semicircular rear Exedra (FUR fr. 30a-b) stays strictly inside [-W/2,+W/2]
  const edgeM = 2.0;
  const wingD = Math.min(9.4, Math.min(L, W) * 0.11);
  const exR = Math.min(14.5, L * 0.155, W * 0.175);
  const exWallD = 2.1;
  const exV = -W / 2 + edgeM + exR + exWallD / 2 + 0.8;
  const frontV = W / 2 - edgeM - wingD / 2;
  const sideU = L / 2 - edgeM - wingD / 2;
  const portH = Math.max(7.6, H * 0.94);
  const pavS = wingD + 1.0;
  const rearWingV = exV + wingD / 2;

  for (const su of [-1, 1]) {
    for (const pv of [rearWingV, frontV]) {
      buildCornerPavilion(k, su * (L / 2 - edgeM - pavS / 2), pv, courtY, pavS, portH * 0.82, mix(tufa, brick, 0.25), trav, roofC, TG_SURF.rusticAshlar, peperino);
    }
  }

  // East & West vaulted Anio tufa cryptoporticus wings
  const sideMidV = (rearWingV + frontV) / 2;
  const sideSpan = Math.max(12, frontV - rearWingV - pavS + 0.4);
  for (const su of [-1, 1] as const) {
    buildPorticoWing(k, su * sideU, sideMidV, courtY, sideSpan, wingD, portH, {
      wallColor: tufa, colColor: trav, trimColor: trav, roofColor: roofC, order: "tuscan", outerSign: su, alongV: true, vaultedCrypt: true, wallSurf: TG_SURF.rusticAshlar,
    });
  }

  // Front (+v) vaulted theatre-promenade portico + triple-arch travertine propylon
  const gateW = Math.min(16, L * 0.16);
  const frontSpan = Math.max(8, (L - 2 * edgeM - 2 * pavS - gateW) / 2);
  for (const su of [-1, 1]) {
    buildPorticoWing(k, su * (gateW / 2 + frontSpan / 2), frontV, courtY, frontSpan, wingD, portH, {
      wallColor: tufa, colColor: trav, trimColor: trav, roofColor: mix(roofC, k.pickKilnTile(), 0.3), order: "tuscan", outerSign: 1, vaultedCrypt: true, wallSurf: TG_SURF.rusticAshlar,
    });
  }
  const gateH = portH * 0.88;
  k.arcade(0, frontV + wingD / 2 - 0.9, courtY, gateW, 1.8, gateH, 3, gateW * 0.21, gateH * 0.52, trav, 0, TG_SURF.grandAshlar);
  k.arcade(0, frontV - wingD / 2 + 0.9, courtY, gateW, 1.6, gateH, 3, gateW * 0.21, gateH * 0.52, trav, 0, TG_SURF.travertineAshlar);
  k.vault(0, frontV, courtY + gateH * 0.72, gateW - 0.8, wingD - 1.2, 1.8, brick, 0, TG_SURF.opusTestaceum, 8);
  k.pedimentedRoof(0, frontV, courtY + gateH, wingD + 0.4, gateW + 0.4, 1.1, { marbleColor: trav, friezeColor: tufa, roofColor: roofC, pitch: 0.16, acroteria: true, turn: Math.PI / 2 });

  // Rear (-v) flanking wings + signature giant semicircular vaulted Exedra (angles PI..2*PI)
  const exSpan = exR * 2 - 1.0;
  const rearSpan = Math.max(8, (L - 2 * edgeM - 2 * pavS - exSpan) / 2);
  for (const su of [-1, 1]) {
    buildPorticoWing(k, su * (exSpan / 2 + rearSpan / 2), rearWingV, courtY, rearSpan, wingD, portH, {
      wallColor: tufa, colColor: trav, trimColor: trav, roofColor: roofC, order: "tuscan", outerSign: -1, vaultedCrypt: true, wallSurf: TG_SURF.rusticAshlar,
    });
  }
  const exH = portH * 1.02;
  k.ring(0, exV, courtY, exR + exWallD / 2 + 0.35, exR + exWallD / 2 + 0.35, exWallD + 1.2, 0.45, peperino, { a0: Math.PI, a1: Math.PI * 2, seg: 28, surf: TG_SURF.rusticAshlar, top: TG_SURF.marblePaving });
  k.ellipseArcadeTier(0, exV, courtY + 0.45, exR, exR, exH * 0.62, 11, exWallD, mix(tufa, brick, 0.35), {
    a0: Math.PI, a1: Math.PI * 2, archW: 0.56, archH: 0.48, order: "corinthian", colColor: trav, statuesInArches: true, surf: TG_SURF.opusTestaceum,
  });
  k.ring(0, exV, courtY + 0.45 + exH * 0.62, exR, exR, exWallD, exH * 0.34, tufa, { a0: Math.PI, a1: Math.PI * 2, seg: 28, surf: TG_SURF.rusticAshlar });
  k.ring(0, exV, courtY + 0.45 + exH * 0.96, exR + 0.45, exR + 0.45, exWallD + 1.1, 0.6, roofC, { a0: Math.PI, a1: Math.PI * 2, seg: 28, surf: TG_SURF.terracottaRoof });
  k.ring(0, exV, courtY, exR - exWallD * 0.45, exR - exWallD * 0.45, exR - exWallD * 0.45, 0.48, marble, { a0: Math.PI, a1: Math.PI * 2, seg: 28, surf: TG_SURF.travertineAshlar, top: TG_SURF.opusSectileSquare });
  k.colRow(-exR * 0.72, exV + 0.6, exR * 0.72, exV + 0.6, 6, courtY + 0.48, exH * 0.78, 0.42, "corinthian", marble);
  k.statue(0, exV - exR * 0.45, courtY + 0.48, 4.2, TG_ROMAN_PALETTE.giltBronze, false, true);

  // Courtyard promenade, Balbus's axial victory shrine base (FUR fr. 30), pine/cypress beds & artisan taberna
  const gardenV = sideMidV;
  const gardenW = Math.max(16, L - 2 * edgeM - 2 * wingD - 10);
  const gardenD = Math.max(14, frontV - rearWingV - wingD - 8);
  k.box(0, gardenV, courtY, gardenW, gardenD, 0.16, trav, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  k.box(0, gardenV, courtY + 0.16, 11.5, 11.5, 0.85, trav, TG_SURF.grandAshlar, TG_SURF.marblePaving);
  k.box(0, gardenV, courtY + 1.01, 7.6, 7.6, 1.35, marble, TG_SURF.grandAshlar);
  k.statue(0, gardenV, courtY + 2.36, 4.6, TG_ROMAN_PALETTE.agedBronze, true, true);
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      const bu = su * (gardenW * 0.31);
      const bv = gardenV + sv * (gardenD * 0.28);
      k.box(bu, bv, courtY + 0.16, gardenW * 0.28, gardenD * 0.26, 0.36, trav, TG_SURF.travertineAshlar);
      k.box(bu, bv, courtY + 0.48, gardenW * 0.25, gardenD * 0.23, 0.14, TG_ROMAN_PALETTE.mossVelvet, TG_SURF.shrubFoliage);
      k.stonePine(bu, bv, courtY + 0.56, 10.6);
      k.cypress(bu - su * 4.2, bv - sv * 2.4, courtY + 0.56, 8.2);
    }
  }
  const shopU = -sideU + wingD / 2 + 2.2;
  const shopV = gardenV + gardenD * 0.36;
  k.box(shopU, shopV, courtY, 3.6, 7.2, 2.8, TG_ROMAN_PALETTE.limewashOchre, TG_SURF.opusTestaceum);
  k.saggingGableRoof(shopU, shopV, courtY + 2.8, 7.0, 3.6, 1.05, { roofColor: TG_ROMAN_PALETTE.kilnTiles[3], gableWallColor: TG_ROMAN_PALETTE.limewashCream, turn: Math.PI / 2, eaveOverhang: 0.25, segments: 2 });
  k.maenianum(sideU - wingD / 2 - 0.65, gardenV - 6.0, courtY + portH * 0.45, 5.2, 1.2, Math.PI / 2);

  for (const su of [-1, 1]) {
    k.cypress(su * (exR + 5.5), -W / 2 + 4.4, courtY, 9.4);
    k.mossCushions(su * (exR * 0.72), exV - exR * 0.72, courtY + 0.06, 2.2, 2.2, 4, 0.42);
    k.climbingIvy(su * (sideU + wingD / 2 + 0.08), sideMidV, courtY, portH * 0.65, su > 0 ? 0 : Math.PI);
  }
  return k.out;
}

// -------------------------------------------------------------------------------------------------
// SHARD EXPORT — M40
// -------------------------------------------------------------------------------------------------

export const MONUMENT_SHARD_M40: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a4-bellona",
      title: "Temple of Bellona",
      latinName: "Aedes Bellonae",
      category: "monument",
      culture: "roman",
      eraSpan: [-296, 2100],
      landmarkIds: ["a4-bellona"],
      dimensionsM: [42.2, 18.4, 20],
      materials: ["Anio tufa podium ashlar", "Luna marble Corinthian colonnade", "Travertine precinct paving", "Kiln terracotta roof tiles", "Aged & gilt bronze"],
      tinyGladeDetails: [
        "Freestanding Columna Bellica war-spear pillar on peperino ager hostilis cippus",
        "Horned marble Ara Bellonae forecourt altar with bronze libation bowl",
        "High Anio tufa podium with parotid bronze statues & Claudian portrait clipei shields",
        "Sagging 6-swatch kiln terracotta roof with antefixes & gilt Bellona war-chariot quadriga",
        "Damp tufa plinth moss cushions, climbing Hedera ivy & flanking sacred cypresses",
      ],
      historicalSources: [
        "Livy 10.19.17; Ovid, Fasti 6.199-208 (Columna Bellica); Pliny NH 35.12 (Claudian clipei)",
        "Platner-Ashby, pp. 82-83; LTUR I, pp. 190-192 (A. Viscogliosi); Lanciani FUR, tav. 29; Claridge, Rome, pp. 277-278",
      ],
      districtTag: "Campus Martius (Circus Flaminius)",
      audit: {
        passed: true,
        auditedBy: "critic-c07",
        vertexCount: 11634,
        triangleCount: 5674,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Upgraded 10 Claudian clipei portrait shields on podium flanks from flat cylinders to vertical bronze plaques with gilded central bosses; verified Columna Bellica, Ara Bellonae, Bellona quadriga, and strict bounds.",
      },
    },
    build: buildTempleOfBellona,
  },
  {
    meta: {
      id: "monument:rome:a4-porticus-octaviae",
      title: "Porticus of Octavia",
      latinName: "Porticus Octaviae",
      category: "monument",
      culture: "roman",
      eraSpan: [-23, 2100],
      landmarkIds: ["a4-porticus-octaviae"],
      dimensionsM: [132, 119, 12],
      materials: ["Carrara & Cipollino marble", "Travertine crepidoma & quoins", "Severan opus testaceum brick", "Giallo antico columns", "Kiln terracotta & lead dome"],
      tinyGladeDetails: [
        "Tetrastyle-in-antis Corinthian Propylaeum with Severan brick relieving arch & apex quadriga",
        "Double-aisle marble quadriporticus with sagging 6-swatch terracotta gable roofs & hipped corner pavilions",
        "Rear apsed Curia Octaviae with stepped lead dome flanked by Greek & Latin Libraries",
        "Lysippus's Granicus Monument bronze equestrian troop (Turma Alexandri) & cerulean marble labra fountains",
        "Twin low sanctuary stylobate terraces, peristyle cypress/stone-pine gardens, moss cushions & ivy",
      ],
      historicalSources: [
        "Cassius Dio 49.43.8; Velleius Paterculus 1.11.3-4; Pliny NH 34.31, 34.64, 36.15-35",
        "Forma Urbis Romae fr. 31u-cc; Lanciani FUR, tav. 29; Platner-Ashby, p. 427; LTUR IV, pp. 141-145; Claridge, Rome, pp. 251-254",
      ],
      districtTag: "Campus Martius (Circus Flaminius)",
      audit: {
        passed: true,
        auditedBy: "critic-c07",
        vertexCount: 46062,
        triangleCount: 22620,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Verified WIDE_FRONT +v Severan Propylaeum orientation, safe brick relieving-arch ratios, Curia Octaviae stepped lead dome, flanking libraries, Granicus Monument, and strictly bounded crepidoma.",
      },
    },
    build: buildPorticusOctaviae,
  },
  {
    meta: {
      id: "monument:rome:a4-theatre-balbus",
      title: "Theatre of Balbus",
      latinName: "Theatrum Balbi",
      category: "monument",
      culture: "roman",
      eraSpan: [-13, 1100],
      landmarkIds: ["a4-theatre-balbus"],
      dimensionsM: [90, 75, 25],
      materials: ["Travertine 3-tier arcaded ashlar", "Carrara marble cavea seating", "Banded onyx / giallo antico stage columns", "Opus testaceum brick & oak pulpitum", "Kiln terracotta & linen velarium"],
      tinyGladeDetails: [
        "Three-tier semicircular travertine arcade (Tuscan, statue-filled Ionic, Corinthian gallery)",
        "Velarium timber masts & linen canopy shading the summa cavea colonnade",
        "Eleven tiered marble cavea rows descending to a polychrome opus sectile orchestra",
        "Three-storey scaenae frons showcasing Balbus's four celebrated onyx columns around the Valva Regia",
        "Flanking versurae pavilions with sagging kiln roofs, rear postscaenium portico, ivy & pier moss",
      ],
      historicalSources: [
        "Cassius Dio 54.25.2; Suetonius, Aug. 29.5; Pliny NH 36.60 (four onyx columns); Vitruvius 5.6",
        "Forma Urbis Romae fr. 30a-b; Lanciani FUR, tav. 21; Platner-Ashby, p. 513; LTUR V, pp. 30-31; Claridge, Rome, pp. 249-250",
      ],
      districtTag: "Campus Martius (Circus Flaminius)",
      audit: {
        passed: true,
        auditedBy: "critic-c07",
        vertexCount: 43626,
        triangleCount: 20596,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Split Tier 0 & Tier 1 scaenae frons entablatures around the central Valva Regia so Balbus's four onyx columns and pedimented royal aedicula rise completely unobstructed; verified 3-tier travertine arcades and bounds.",
      },
    },
    build: buildTheatreOfBalbus,
  },
  {
    meta: {
      id: "monument:rome:a4-crypta-balbi",
      title: "Crypta Balbi (the portico of the Theatre of Balbus)",
      latinName: "Crypta Balbi",
      category: "monument",
      culture: "roman",
      eraSpan: [-13, 2100],
      landmarkIds: ["a4-crypta-balbi"],
      dimensionsM: [101.2, 91.7, 10],
      materials: ["Rusticated Anio tufa & peperino ashlar", "Opus testaceum brick vaulting", "Travertine Tuscan colonnades & quoins", "Herringbone opus spicatum courtyard brick", "Kiln terracotta gable roofs & aged oak"],
      tinyGladeDetails: [
        "Enclosed vaulted tufa cryptoporticus with exterior blind arcading, brick barrel vaults & sagging kiln roofs",
        "Signature giant semicircular rear vaulted exedra with niche statuary & Corinthian screen",
        "Triple-arched travertine front propylon connecting to the Theatre of Balbus postscaenium",
        "Axial victory monument pedestal, four pine-and-cypress garden beds, artisan taberna & timber maenianum",
        "Lush bryophyte moss cushions on peperino plinths & climbing Hedera ivy along tufa piers",
      ],
      historicalSources: [
        "Forma Urbis Romae fr. 30a-b; Vitruvius 5.9 (porticus post scaenam); Regionary Catalogues Regio IX",
        "Platner-Ashby, pp. 141-142; LTUR I, pp. 326-329 (D. Manacorda); Lanciani FUR, tav. 21; Claridge, Rome, pp. 248-250",
      ],
      districtTag: "Campus Martius (Circus Flaminius)",
      audit: {
        passed: true,
        auditedBy: "critic-c07",
        vertexCount: 35890,
        triangleCount: 16758,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Verified FUR fr. 30a-b semicircular rear exedra recessed strictly inside [-W/2,+W/2], vaulted tufa cryptoporticus arcade ratios, courtyard taberna clearance, and grounded herringbone terrace.",
      },
    },
    build: buildCryptaBalbi,
  },
];
