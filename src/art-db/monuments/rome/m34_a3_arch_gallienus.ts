// Tiny Glade Bespoke Rome Monument Shard `m34` — Esquiline & Porta Maggiore Classics:
//   1. Arch of Gallienus / Porta Esquilina (`a3-arch-gallienus`, AD 262 / Augustan travertine)
//   2. Nymphaeum of Alexander Severus / 'Trofei di Mario' (`a3-nymphaeum-alexander`, AD 226)
//   3. Tomb of Marcus Vergilius Eurysaces the Baker (`a3-eurysaces`, c. 30 BCE)

import { TG_ROMAN_PALETTE, TG_SURF, TgCityKit } from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { mix, shade, type Solid } from "@/worlds/cities/engine/solids";

/** Crisp projecting classical dentil tooth course along a cornice soffit. */
function addDentilRow(
  k: TgCityKit,
  u: number,
  v: number,
  y: number,
  span: number,
  count: number,
  color: string,
  turn = 0
): void {
  const n = Math.max(2, Math.round(count));
  const ct = Math.cos(turn);
  const st = Math.sin(turn);
  const usable = Math.max(0.4, span - 0.5);
  for (let i = 0; i < n; i++) {
    const lx = -usable / 2 + (usable * i) / Math.max(1, n - 1);
    k.box(u + lx * ct, v + lx * st, y, 0.16, 0.18, 0.18, color, undefined, undefined, turn, true);
  }
}

/**
 * Sculpted Domitianic marble Trophy of Arms (*tropaeum*) for the open arched bays of the
 * Nymphaeum of Alexander Severus (the 'Trofei di Mario', now on the Capitoline balustrade):
 * molded travertine pedestal, seated barbarian captives, cuirass, crossed shields & crested helm.
 */
function addMarbleTrophyOfArms(
  k: TgCityKit,
  u: number,
  v: number,
  baseY: number,
  totalH: number
): void {
  const trav = TG_ROMAN_PALETTE.travertine;
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const mShade = shade(marble, 0.93);
  const gilt = TG_ROMAN_PALETTE.giltBronze;
  const pedH = totalH * 0.28;
  const figH = totalH * 0.72;

  k.box(u, v, baseY, 2.0, 1.5, pedH * 0.22, shade(trav, 0.94), TG_SURF.travertineAshlar, undefined, 0, true);
  k.box(u, v, baseY + pedH * 0.22, 1.68, 1.24, pedH * 0.64, trav, TG_SURF.grandAshlar, undefined, 0, true);
  k.box(u, v, baseY + pedH * 0.86, 1.94, 1.46, pedH * 0.14, marble, undefined, undefined, 0, true);

  const ty = baseY + pedH;
  for (const su of [-1, 1]) {
    k.box(u + su * 0.56, v + 0.12, ty, 0.44, 0.44, figH * 0.26, mShade, undefined, undefined, 0, true);
    k.dome(u + su * 0.56, v + 0.12, ty + figH * 0.26, 0.17, 0.22, marble, 7, undefined, true);
    k.box(u + su * 0.68, v + 0.16, ty + figH * 0.28, 0.42, 0.16, figH * 0.34, marble, undefined, undefined, su * 0.24, true);
    k.cyl(u + su * 0.88, v - 0.06, ty + figH * 0.10, 0.05, figH * 0.74, gilt, 6, 0.02, undefined, undefined, true);
  }
  k.cyl(u, v, ty, 0.18, figH * 0.86, mShade, 8, 0.14, undefined, undefined, true);
  k.frustum(u, v, ty + figH * 0.28, 0.78, 0.54, figH * 0.36, 1.08, 0.62, marble, undefined, 0, true);
  k.box(u, v, ty + figH * 0.54, 1.50, 0.34, figH * 0.14, shade(marble, 1.03), undefined, undefined, 0, true);
  k.dome(u, v, ty + figH * 0.78, 0.28, figH * 0.16, marble, 8, undefined, true);
  k.box(u, v, ty + figH * 0.90, 0.12, 0.50, figH * 0.12, gilt, undefined, undefined, 0, true);
}

// -------------------------------------------------------------------------------------------------
// 1. Arch of Gallienus (Porta Esquilina) — `a3-arch-gallienus`
// -------------------------------------------------------------------------------------------------

function buildArchOfGallienus(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(4.5, ctx.p.L);
  const W = Math.max(2.4, ctx.p.W);
  const H = Math.max(5.0, ctx.p.H);
  const y = ctx.p.y;

  const trav = mix(ctx.stone, TG_ROMAN_PALETTE.travertine, 0.55);
  const travLight = shade(trav, 1.05);
  const travWarm = TG_ROMAN_PALETTE.travertineWarm;
  const tufa = TG_ROMAN_PALETTE.anisTufa;
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const bronze = TG_ROMAN_PALETTE.agedBronze;
  const gilt = TG_ROMAN_PALETTE.giltBronze;

  // WIDE_FRONT: span along `u` (8.8m), passage through `v` (3.5m)
  const coreL = L * 0.80;
  const coreD = W * 0.70;
  const archSpan = Math.min(coreL * 0.48, Math.max(1.8, coreL - 2.0));
  const pierW = Math.max(0.7, (coreL - archSpan) / 2);
  const bodyH = H * 0.68;
  const springH = Math.max(0.45, Math.min(bodyH * 0.46, bodyH - archSpan / 2 - 0.50));

  // Basalt Clivus Suburanus roadbed + main Augustan travertine opus quadratum arch
  k.box(0, 0, y, Math.min(L * 0.94, archSpan + 0.55), W * 0.96, 0.14, TG_ROMAN_PALETTE.silexBasalt, TG_SURF.silexBasalt, TG_SURF.silexBasalt);
  k.arcade(0, 0, y, coreL, coreD, bodyH, 1, archSpan, springH, trav, 0, TG_SURF.grandAshlar);

  // Pier plinths, imposts, paired Augustan Corinthian pilasters, passage lamps & Servian stubs
  const colR = Math.min(0.19, W * 0.052, pierW * 0.11);
  const colV = coreD / 2 + colR * 0.42;
  const pedH = bodyH * 0.14;
  const pilBaseY = y + H * 0.055;
  const pilShaftH = Math.max(colR * 4.2, bodyH - H * 0.055 - pedH);

  for (const su of [-1, 1]) {
    const pierU = su * (archSpan / 2 + pierW / 2);
    k.box(pierU, 0, y, pierW + 0.22, coreD + 0.34, H * 0.055, shade(trav, 0.94), TG_SURF.travertineAshlar);
    k.box(pierU, 0, pilBaseY, pierW + 0.12, coreD + 0.20, H * 0.07, travWarm, TG_SURF.travertineAshlar);
    k.box(pierU, 0, y + springH - 0.12, pierW + 0.24, coreD + 0.26, 0.24, travLight, TG_SURF.travertineAshlar, undefined, 0, true);

    for (const sv of [-1, 1]) {
      for (const f of [0.24, 0.78]) {
        const pu = su * (archSpan / 2 + pierW * f);
        k.box(pu, sv * colV, pilBaseY, colR * 2.4, colR * 2.2, pedH, shade(trav, 0.96), TG_SURF.travertineAshlar, undefined, 0, true);
        k.col(pu, sv * colV, pilBaseY + pedH, colR, pilShaftH, "corinthian", travLight, undefined, true);
      }
      // Stone wheel-guards (crepidines) & passage bronze oil-lamp brackets
      k.cyl(su * (archSpan / 2 - 0.12), sv * (coreD * 0.34), y + 0.12, 0.13, 0.58, travWarm, 8, 0.11, TG_SURF.travertineAshlar, undefined, true);
      k.box(su * (archSpan / 2 - 0.06), sv * (coreD * 0.24), y + springH * 0.64, 0.14, 0.10, 0.26, bronze, undefined, undefined, 0, true);
      k.cyl(su * (archSpan / 2 - 0.14), sv * (coreD * 0.24), y + springH * 0.64 - 0.14, 0.09, 0.16, gilt, 6, 0.05, undefined, undefined, true);
    }

    // Anio tufa Servian Wall abutment & stepped travertine 1477 side-arch springing courses
    const stubW = L * 0.055;
    const stubH = bodyH * 0.48;
    k.box(su * (coreL / 2 + stubW / 2), 0, y, stubW, coreD * 0.84, stubH, tufa, TG_SURF.rusticAshlar);
    for (let c = 0; c < 3; c++) {
      const cw = stubW * (0.78 + c * 0.16);
      k.box(su * (coreL / 2 + cw / 2), 0, y + stubH + c * 0.32, cw, coreD * 0.78, 0.28, c % 2 === 0 ? travWarm : trav, TG_SURF.travertineAshlar, undefined, 0, true);
    }
  }

  // Radial travertine arch voussoirs & bold central keystone on both faces
  const nVous = 11;
  const archR = archSpan / 2 + 0.14;
  for (const sv of [-1, 1]) {
    const faceV = sv * (coreD / 2 + 0.05);
    for (let i = 0; i < nVous; i++) {
      const ang = ((i + 0.5) / nVous) * Math.PI;
      const isKey = i === Math.floor(nVous / 2);
      k.box(
        Math.cos(ang) * archR,
        faceV,
        y + springH + Math.sin(ang) * archR - (isKey ? 0.18 : 0.12),
        isKey ? 0.42 : 0.30,
        isKey ? 0.18 : 0.11,
        isKey ? 0.54 : 0.30,
        isKey ? travLight : i % 2 === 0 ? trav : travWarm,
        TG_SURF.travertineAshlar,
        undefined,
        0,
        true
      );
    }
  }

  // Entablature with M. Aurelius Victor's AD 262 Gallienus & Salonina inscription (CIL VI 1106)
  const entY = y + bodyH;
  const archH = H * 0.055;
  const friezeH = H * 0.08;
  const cornH = H * 0.048;
  k.box(0, 0, entY, coreL + 0.24, coreD + 0.34, archH, trav, TG_SURF.grandAshlar);
  k.box(0, 0, entY + archH, coreL + 0.18, coreD + 0.28, friezeH, travWarm, TG_SURF.travertineAshlar);
  for (const sv of [-1, 1]) {
    const tabV = sv * ((coreD + 0.28) / 2 + 0.04);
    k.box(0, tabV, entY + archH + friezeH * 0.14, coreL * 0.74, 0.09, friezeH * 0.72, marble, undefined, undefined, 0, true);
    k.box(0, tabV + sv * 0.04, entY + archH + friezeH * 0.32, coreL * 0.64, 0.04, 0.07, shade(trav, 0.62), undefined, undefined, 0, true);
    k.box(0, tabV + sv * 0.04, entY + archH + friezeH * 0.56, coreL * 0.58, 0.04, 0.07, shade(trav, 0.62), undefined, undefined, 0, true);
    addDentilRow(k, 0, sv * ((coreD + 0.42) / 2), entY + archH + friezeH - 0.06, coreL + 0.20, 13, travLight, 0);
  }
  const cornY = entY + archH + friezeH;
  k.box(0, 0, cornY, Math.min(L * 0.96, coreL + 0.64), W * 0.94, cornH, travLight, TG_SURF.travertineAshlar);

  // Sangallo-attested front-facing triangular pedimented attic & 6-swatch kiln tile coping
  const atticY = cornY + cornH;
  const atticH = H * 0.052;
  const pedimentH = H * 0.085;
  k.box(0, 0, atticY, coreL * 0.92, coreD * 0.88, atticH, trav, TG_SURF.grandAshlar);
  k.saggingGableRoof(0, 0, atticY + atticH, coreD * 0.84, coreL * 0.90, pedimentH, {
    gableWallColor: travLight,
    turn: Math.PI / 2,
    eaveOverhang: 0.14,
    segments: 2,
    antefixes: false,
  });

  // Corner gilt-bronze acroteria & central honorific laurel apex finial
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      k.box(su * coreL * 0.43, sv * coreD * 0.40, atticY + atticH, 0.32, 0.32, 0.24, travLight, undefined, undefined, 0, true);
      k.cyl(su * coreL * 0.43, sv * coreD * 0.40, atticY + atticH + 0.24, 0.12, 0.42, gilt, 6, 0.03, undefined, undefined, true);
    }
  }
  k.cyl(0, 0, atticY + atticH + pedimentH - 0.05, 0.14, 0.44, gilt, 8, 0.05, undefined, undefined, true);
  k.dome(0, 0, atticY + atticH + pedimentH + 0.38, 0.14, 0.16, gilt, 8, undefined, true);

  // Tiny Glade moss cushions on cornice & abutment stubs + climbing Hedera ivy on west flank
  k.mossCushions(0, 0, atticY + 0.02, coreL * 0.62, coreD * 0.28, 5, 0.22);
  k.mossCushions(coreL / 2 + L * 0.02, 0, y + bodyH * 0.48 + 0.04, 0.18, coreD * 0.48, 3, 0.19);
  k.climbingIvy(-coreL / 2 - L * 0.055, 0, y + 0.16, bodyH * 0.46, Math.PI);

  return k.out;
}

// -------------------------------------------------------------------------------------------------
// 2. Nymphaeum of Alexander Severus ('Trofei di Mario') — `a3-nymphaeum-alexander`
// -------------------------------------------------------------------------------------------------

function buildNymphaeumAlexander(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(16, ctx.p.L);
  const W = Math.max(12, ctx.p.W);
  const H = Math.max(10, ctx.p.H);
  const y = ctx.p.y;

  const brick = TG_ROMAN_PALETTE.opusBrick;
  const brickDark = TG_ROMAN_PALETTE.opusBrickDark;
  const trav = TG_ROMAN_PALETTE.travertine;
  const travLight = shade(trav, 1.05);
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const giallo = TG_ROMAN_PALETTE.gialloAntico;
  const porphyry = TG_ROMAN_PALETTE.porphyry;
  const water = TG_ROMAN_PALETTE.ceruleanWater;
  const foam = mix(water, marble, 0.46);
  const gilt = TG_ROMAN_PALETTE.giltBronze;
  const bronze = TG_ROMAN_PALETTE.agedBronze;

  // WIDE_FRONT: faces +v toward the Via Labicana / Via Tiburtina Esquiline road fork
  const platH = 0.34;
  const baseY = y + platH;
  k.box(0, 0, y, L * 0.96, W * 0.95, platH, trav, TG_SURF.travertineAshlar, TG_SURF.opusSectileSquare);
  k.box(0, W * 0.455, y, L * 0.86, W * 0.04, 0.22, TG_ROMAN_PALETTE.silexBasalt, TG_SURF.silexBasalt, TG_SURF.silexBasalt);

  // Two-tier semicircular cascading cerulean-jade basins (+v)
  const lowerRx = L * 0.42;
  const lowerRz = W * 0.39;
  const poolV = W * 0.03;
  const waterRz = lowerRz - 0.85;
  k.ring(0, poolV, baseY, lowerRx, lowerRz, 0.95, 1.15, trav, { a0: 0, a1: Math.PI, seg: 32, surf: TG_SURF.grandAshlar, top: TG_SURF.marblePaving });
  k.ring(0, poolV, baseY + 1.08, lowerRx + 0.14, lowerRz + 0.14, 1.16, 0.16, marble, { a0: 0, a1: Math.PI, seg: 32, detail: true });
  k.ring(0, poolV, baseY, lowerRx - 0.85, waterRz, Math.max(0.5, waterRz * 0.78), 0.78, water, { a0: 0, a1: Math.PI, seg: 28 });
  k.box(0, poolV + waterRz * 0.22, baseY, L * 0.36, waterRz * 0.40, 0.78, water);

  const upperH = H * 0.14;
  const upperRx = L * 0.27;
  const upperRz = W * 0.21;
  const upWaterRz = upperRz - 0.65;
  k.ring(0, W * 0.02, baseY, upperRx, upperRz, Math.max(0.6, upperRz * 0.80), upperH, trav, { a0: 0, a1: Math.PI, seg: 24, surf: TG_SURF.grandAshlar });
  k.ring(0, W * 0.02, baseY + upperH - 0.12, upperRx + 0.16, upperRz + 0.16, 0.72, 0.54, marble, { a0: 0, a1: Math.PI, seg: 24, surf: TG_SURF.travertineAshlar, top: TG_SURF.marblePaving });
  k.ring(0, W * 0.02, baseY + upperH - 0.04, upperRx - 0.65, upWaterRz, Math.max(0.4, upWaterRz * 0.75), 0.34, water, { a0: 0, a1: Math.PI, seg: 22 });
  k.box(0, W * 0.02 + upWaterRz * 0.22, baseY + upperH - 0.04, L * 0.22, upWaterRz * 0.38, 0.34, water);

  // Five cascading water curtains, bronze spouts & frothy splash cushions
  const fallH = Math.max(0.35, upperH - 0.50);
  for (let i = 0; i < 5; i++) {
    const ang = (0.18 + i * 0.16) * Math.PI;
    const su = Math.cos(ang) * (upperRx + 0.08);
    const sv = W * 0.02 + Math.sin(ang) * (upperRz + 0.08);
    k.box(su, sv, baseY + upperH + 0.06, 0.36, 0.44, 0.32, bronze, undefined, undefined, ang - Math.PI / 2, true);
    k.box(su + Math.cos(ang) * 0.22, sv + Math.sin(ang) * 0.22, baseY + 0.72, 0.58, 0.26, fallH, water, undefined, undefined, ang - Math.PI / 2, true);
    k.dome(su + Math.cos(ang) * 0.46, sv + Math.sin(ang) * 0.46, baseY + 0.74, 0.68, 0.26, foam, 8, undefined, true);
  }

  // Lower hydraulic brick substructure + 3 arched water-discharge sluices
  const facV = -W * 0.08;
  const facD = W * 0.24;
  const subH = H * 0.25;
  const tier1Y = baseY + subH;
  const sluiceH = Math.max(0.42, (subH - upperH) * 0.64);
  k.box(0, facV, baseY, L * 0.86, facD, subH, brick, TG_SURF.opusTestaceum);
  k.box(0, facV, tier1Y - 0.46, L * 0.88, facD + 0.65, 0.46, travLight, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  for (const sluiceU of [-L * 0.26, 0, L * 0.26]) {
    const sv = facV + facD / 2;
    k.box(sluiceU, sv - 0.08, baseY + upperH + 0.16, L * 0.09, 0.34, sluiceH, "#2f2723", undefined, undefined, 0, true);
    k.cyl(sluiceU, sv + 0.12, baseY + upperH + 0.38, 0.22, 0.30, bronze, 8, 0.14, undefined, undefined, true);
    k.box(sluiceU, sv + 0.26, baseY + upperH + 0.14, 0.52, 0.22, Math.max(0.32, sluiceH * 0.86), foam, undefined, undefined, 0, true);
  }

  // Main Piano Nobile Tripartite Facade: central exedra apse + two open 'Trofei di Mario' bays
  const tier1H = H * 0.40;
  const atticY = tier1Y + tier1H;
  const apseV = facV + facD * 0.38;
  const centAw = Math.min(L * 0.23, Math.max(1.8, tier1H * 1.02));
  const centAh = Math.max(0.45, Math.min(tier1H * 0.42, tier1H - centAw / 2 - 0.42));

  k.ring(0, apseV, tier1Y, L * 0.165, W * 0.145, 1.35, tier1H, brick, { a0: Math.PI, a1: Math.PI * 2, seg: 22, surf: TG_SURF.opusTestaceum });
  k.ring(0, apseV, tier1Y, L * 0.132, W * 0.114, 0.45, tier1H * 0.94, giallo, { a0: Math.PI, a1: Math.PI * 2, seg: 18 });
  k.arcade(0, facV + facD * 0.40, tier1Y, L * 0.34, W * 0.085, tier1H, 1, centAw, centAh, marble, 0, TG_SURF.grandAshlar);
  k.dome(0, facV + facD * 0.16, tier1Y + tier1H * 0.72, Math.min(L * 0.14, W * 0.13), tier1H * 0.28, shade(giallo, 0.94), 16, TG_SURF.metalDome);

  // Imperial Severus Alexander & Oceanus river-god group on porphyry dais inside central apse
  const daisV = facV + facD * 0.30;
  k.box(0, daisV, tier1Y, L * 0.14, W * 0.09, tier1H * 0.22, porphyry, TG_SURF.grandAshlar, TG_SURF.marblePaving, 0, true);
  k.statue(0, daisV, tier1Y + tier1H * 0.22, tier1H * 0.42, gilt, false, false);
  for (const su of [-1, 1]) {
    k.box(su * L * 0.055, daisV + 0.35, tier1Y + tier1H * 0.18, 1.25, 0.68, 0.80, marble, undefined, undefined, 0, true);
    k.dome(su * L * 0.055, daisV + 0.35, tier1Y + tier1H * 0.18 + 0.80, 0.24, 0.30, marble, 7, undefined, true);
  }

  // Flanking open arched Trophy Bays & outer quoined Severan brick corner wing piers
  const sideAw = Math.min(L * 0.135, Math.max(1.4, tier1H * 0.82));
  const sideAh = Math.max(0.45, Math.min(tier1H * 0.46, tier1H - sideAw / 2 - 0.42));
  for (const su of [-1, 1]) {
    const bayU = su * L * 0.27;
    k.arcade(bayU, facV + facD * 0.22, tier1Y, L * 0.22, W * 0.14, tier1H, 1, sideAw, sideAh, brick, 0, TG_SURF.opusTestaceum);
    addMarbleTrophyOfArms(k, bayU, facV + facD * 0.26, tier1Y, tier1H * 0.68);
    k.quoinedWallBox(su * L * 0.405, facV + facD * 0.06, tier1Y, L * 0.075, facD * 0.94, tier1H, {
      wallColor: brick,
      quoinColor: trav,
      surf: TG_SURF.opusTestaceum,
      floors: 2,
      quoins: true,
    });
    k.box(su * L * 0.405, facV + facD * 0.54, tier1Y + tier1H * 0.22, L * 0.042, 0.18, tier1H * 0.48, marble, undefined, undefined, 0, true);
  }

  // Projecting Corinthian column screen across the triumphal fountain front
  const colScreenV = facV + facD * 0.56;
  const colR = Math.min(0.44, L * 0.013);
  const colPedH = tier1H * 0.16;
  const colH = Math.max(colR * 4.5, tier1H * 0.80);
  for (const cu of [-L * 0.42, -L * 0.36, -L * 0.17, L * 0.17, L * 0.36, L * 0.42]) {
    k.box(cu, colScreenV, tier1Y, colR * 3.0, colR * 2.8, colPedH, trav, TG_SURF.travertineAshlar, undefined, 0, true);
    k.col(cu, colScreenV, tier1Y + colPedH, colR, colH, "corinthian", marble, porphyry, true);
    k.box(cu, colScreenV, tier1Y + colPedH + colH, colR * 3.1, colR * 3.1, tier1H * 0.06 + 0.52, travLight, TG_SURF.grandAshlar, undefined, 0, true);
  }

  // Main entablature, Severan brick-and-marble attic & AD 226 coin Triumphal Quadriga
  const entH = H * 0.075;
  k.box(0, facV + facD * 0.08, atticY, L * 0.88, facD + 0.85, entH * 0.36, trav, TG_SURF.grandAshlar);
  k.box(0, facV + facD * 0.08, atticY + entH * 0.36, L * 0.87, facD + 0.72, entH * 0.30, porphyry);
  addDentilRow(k, 0, facV + facD * 0.58 + 0.42, atticY + entH * 0.64, L * 0.86, 26, travLight, 0);
  k.box(0, facV + facD * 0.08, atticY + entH * 0.66, L * 0.90, facD + 1.25, entH * 0.34, travLight, TG_SURF.travertineAshlar);

  const atticWallY = atticY + entH;
  const atticWallH = H * 0.115;
  k.box(0, facV + facD * 0.06, atticWallY, L * 0.84, facD * 0.88, atticWallH, brick, TG_SURF.opusTestaceum);
  k.box(0, facV + facD * 0.06, atticWallY + atticWallH, L * 0.86, facD * 0.96, H * 0.028, travLight, TG_SURF.travertineAshlar);
  k.box(0, facV + facD * 0.50 + 0.05, atticWallY + atticWallH * 0.18, L * 0.28, 0.16, atticWallH * 0.64, marble, undefined, undefined, 0, true);
  for (const su of [-1, 1]) {
    k.box(su * L * 0.27, facV + facD * 0.50 + 0.04, atticWallY + atticWallH * 0.22, L * 0.16, 0.14, atticWallH * 0.56, shade(marble, 0.94), undefined, undefined, 0, true);
  }

  const summitY = atticWallY + atticWallH + H * 0.028;
  k.box(0, facV + facD * 0.08, summitY, L * 0.18, facD * 0.52, 0.52, marble, TG_SURF.grandAshlar, undefined, 0, true);
  k.quadriga(0, facV + facD * 0.10, summitY + 0.52, Math.min(3.4, L * 0.105), Math.PI / 2, gilt);
  for (const su of [-1, 1]) {
    k.statue(su * L * 0.27, facV + facD * 0.16, summitY, Math.min(2.4, H * 0.12), gilt, false, false);
  }

  // Trapezoidal rear Castellum Aquae cisterns, kiln roofs & Aqua Julia intake aqueduct stub (-v)
  const cisV = -W * 0.30;
  const cisL = L * 0.54;
  const cisD = W * 0.22;
  const cisH = H * 0.66;
  k.box(0, cisV, baseY, cisL, cisD, cisH, brickDark, TG_SURF.opusTestaceum);
  k.box(0, cisV, baseY + cisH * 0.52, cisL + 0.35, cisD + 0.35, 0.32, trav, TG_SURF.travertineAshlar, undefined, 0, true);
  for (const bu of [-cisL * 0.38, -cisL * 0.14, cisL * 0.14, cisL * 0.38]) {
    k.box(bu, cisV - cisD / 2 - 0.32, baseY, 1.05, 0.72, cisH * 0.92, brick, TG_SURF.opusTestaceum, undefined, 0, true);
  }
  k.saggingGableRoof(0, cisV, baseY + cisH, cisL - 0.4, cisD - 0.3, H * 0.12, {
    gableWallColor: brick,
    eaveOverhang: 0.32,
    segments: 3,
    antefixes: true,
  });
  for (const su of [-1, 1]) {
    k.vault(su * L * 0.33, -W * 0.24, baseY + H * 0.48, L * 0.12, W * 0.12, H * 0.08, k.pickKilnTile(), 0, TG_SURF.terracottaRoof, 8);
  }

  const aqV = -W * 0.44;
  const aqLen = W * 0.10;
  const aqH = H * 0.54;
  k.arcade(0, aqV, baseY, aqLen, L * 0.11, aqH, 1, aqLen * 0.56, aqH * 0.52, brick, Math.PI / 2, TG_SURF.opusTestaceum);
  k.box(0, aqV, baseY + aqH, L * 0.115, aqLen, 0.34, trav, TG_SURF.travertineAshlar, undefined, 0, true);
  k.box(0, aqV, baseY + aqH + 0.34, L * 0.065, aqLen, 0.24, water, undefined, undefined, 0, true);

  // Cozy Tiny Glade botanical framing (moss on damp basins, ivy on brick cistern, Esquiline pines & cypresses)
  k.mossCushions(0, poolV + lowerRz - 0.45, baseY + 1.18, L * 0.42, 0.85, 6, 0.36);
  k.mossCushions(0, W * 0.02 + upperRz - 0.35, baseY + upperH + 0.40, L * 0.30, 0.65, 5, 0.30);
  for (const su of [-1, 1]) {
    k.climbingIvy(su * (cisL * 0.46), cisV - cisD / 2, baseY + 0.2, cisH * 0.60, -Math.PI / 2);
  }
  k.stonePine(-L * 0.36, -W * 0.32, baseY, Math.min(6.8, W * 0.29));
  k.cypress(-L * 0.33, -W * 0.42, baseY, Math.min(6.2, H * 0.31));
  k.cypress(L * 0.39, -W * 0.33, baseY, Math.min(8.4, H * 0.42));
  k.cypress(L * 0.33, -W * 0.41, baseY, Math.min(6.6, H * 0.33));

  return k.out;
}

// -------------------------------------------------------------------------------------------------
// 3. Tomb of Eurysaces the Baker — `a3-eurysaces`
// -------------------------------------------------------------------------------------------------

function buildTombOfEurysaces(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(6.0, ctx.p.L);
  const W = Math.max(5.0, ctx.p.W);
  const H = Math.max(5.5, ctx.p.H);
  const y = ctx.p.y;

  const trav = mix(ctx.stone, TG_ROMAN_PALETTE.travertine, 0.60);
  const travLight = shade(trav, 1.05);
  const travDark = shade(trav, 0.89);
  const tufa = TG_ROMAN_PALETTE.anisTufa;
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const shadowHole = "#2c241e";
  const bronze = TG_ROMAN_PALETTE.agedBronze;
  const terra = TG_ROMAN_PALETTE.opusBrick;

  // Deep-front tomb facing +u (East portrait facade & Atistia's panarium urn at +u)
  const bodyU = -L * 0.04;
  const coreL = L * 0.72;
  const coreD = W * 0.74;

  // Basalt Via Praenestina / Labicana trivium apron & stepped travertine curb
  k.box(0, 0, y, L * 0.96, W * 0.96, 0.16, TG_ROMAN_PALETTE.silexBasalt, TG_SURF.silexBasalt, TG_SURF.silexBasalt);
  k.box(bodyU, 0, y, coreL + 0.84, coreD + 0.84, 0.28, travDark, TG_SURF.travertineAshlar, TG_SURF.marblePaving);

  // Zone 1: Solid Anio tufa podium with alternating travertine corner quoins & cornice
  const z1Y = y + 0.28;
  const z2Y = y + H * 0.30;
  const podCornH = 0.32;
  const podDieH = Math.max(0.5, z2Y - z1Y - podCornH);
  k.box(bodyU, 0, z1Y, coreL + 0.20, coreD + 0.20, podDieH, tufa, TG_SURF.grandAshlar);
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      for (let c = 0; c < 4; c++) {
        const qw = c % 2 === 0 ? 0.56 : 0.34;
        const qd = c % 2 === 0 ? 0.34 : 0.56;
        k.box(
          bodyU + su * ((coreL + 0.20) / 2 - qw / 2 + 0.04),
          sv * ((coreD + 0.20) / 2 - qd / 2 + 0.04),
          z1Y + 0.08 + c * (podDieH / 4.2),
          qw,
          qd,
          podDieH / 4.8,
          shade(trav, 0.96 + (c % 2) * 0.04),
          TG_SURF.travertineAshlar,
          undefined,
          0,
          true
        );
      }
    }
  }
  k.box(bodyU, 0, z2Y - podCornH, coreL + 0.56, coreD + 0.56, podCornH, travLight, TG_SURF.travertineAshlar);

  // Zone 2: Engaged vertical kneading-vat travertine drums + CIL VI 1958 inscription band
  const drumH = H * 0.185;
  const insH = H * 0.055;
  const z3Y = z2Y + drumH + insH;
  const drumR = Math.min(0.42, coreL * 0.050, coreD * 0.062);
  k.box(bodyU, 0, z2Y, coreL - 0.24, coreD - 0.24, drumH, travDark, TG_SURF.travertineAshlar);

  for (const sv of [-1, 1]) {
    const faceV = sv * (coreD / 2 - drumR * 0.25);
    for (const baySign of [-1, 1]) {
      const bayCenterU = bodyU + baySign * (coreL * 0.235);
      for (let i = -1; i <= 1; i++) {
        const du = bayCenterU + i * (coreL * 0.118);
        k.cyl(du, faceV, z2Y, drumR, drumH, i === 0 ? travLight : trav, 12, undefined, TG_SURF.travertineAshlar);
        k.cyl(du, faceV, z2Y + drumH - 0.12, drumR * 1.08, 0.12, travLight, 12, undefined, undefined, undefined, true);
      }
    }
    k.box(bodyU, sv * (coreD / 2 + 0.04), z2Y, 0.42, 0.34, drumH, travLight, TG_SURF.travertineAshlar, undefined, 0, true);
  }
  for (let i = 0; i < 4; i++) {
    const dv = ((i + 0.5) / 4 - 0.5) * (coreD * 0.76);
    k.cyl(bodyU - coreL / 2 + drumR * 0.25, dv, z2Y, drumR, drumH, i % 2 === 0 ? trav : travLight, 12, undefined, TG_SURF.travertineAshlar);
  }
  k.box(bodyU, 0, z2Y + drumH, coreL + 0.34, coreD + 0.34, insH, trav, TG_SURF.grandAshlar);
  for (const sv of [-1, 1]) {
    k.box(bodyU, sv * ((coreD + 0.34) / 2 + 0.03), z2Y + drumH + insH * 0.34, coreL * 0.90, 0.05, insH * 0.24, shade(trav, 0.64), undefined, undefined, 0, true);
  }

  // Zone 3: Iconic 3-row horizontal recessed circular "dough-vat" openings
  const tier3H = H * 0.24;
  const rowH = tier3H / 3;
  const z4Y = z3Y + tier3H;
  k.box(bodyU, 0, z3Y, coreL - 0.62, coreD - 0.62, tier3H, shadowHole);

  const longBayW = coreL * 0.43;
  const maxSpan = Math.max(0.18, (rowH - 0.34) * 1.80);
  const longAw = Math.max(0.18, Math.min(0.56, (longBayW / 3) * 0.64, maxSpan));
  const longAh = Math.max(0.05, Math.min(0.16, rowH - longAw / 2 - 0.31));
  const westSpan = coreD * 0.84;
  const westAw = Math.max(0.18, Math.min(0.56, (westSpan / 4) * 0.64, maxSpan));
  const westAh = Math.max(0.05, Math.min(0.16, rowH - westAw / 2 - 0.31));

  for (let row = 0; row < 3; row++) {
    const ry = z3Y + row * rowH;
    for (const sv of [-1, 1]) {
      for (const baySign of [-1, 1]) {
        const bayU = bodyU + baySign * (coreL * 0.235);
        k.arcade(bayU, sv * (coreD / 2 - 0.16), ry, longBayW, 0.36, rowH, 3, longAw, longAh, trav, 0, TG_SURF.travertineAshlar);
        k.box(bayU, sv * (coreD / 2 - 0.08), ry, longBayW, 0.22, 0.11, travLight, TG_SURF.travertineAshlar, undefined, 0, true);
      }
    }
    k.arcade(bodyU - coreL / 2 + 0.16, 0, ry, westSpan, 0.36, rowH, 4, westAw, westAh, trav, Math.PI / 2, TG_SURF.travertineAshlar);
    k.box(bodyU - coreL / 2 + 0.08, 0, ry, 0.22, westSpan, 0.11, travLight, TG_SURF.travertineAshlar, undefined, 0, true);
  }
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      k.box(bodyU + su * (coreL / 2), sv * (coreD / 2), z2Y, 0.48, 0.48, drumH, travLight, TG_SURF.travertineAshlar, undefined, 0, true);
      k.box(bodyU + su * (coreL / 2), sv * (coreD / 2), z3Y, 0.48, 0.48, tier3H, travLight, TG_SURF.travertineAshlar, undefined, 0, true);
    }
  }
  for (const sv of [-1, 1]) {
    k.box(bodyU, sv * (coreD / 2 + 0.03), z3Y, 0.44, 0.34, tier3H, travLight, TG_SURF.travertineAshlar, undefined, 0, true);
  }

  // Zone 4: Continuous Carrara marble bakery narrative frieze, dentil cornice & sagging tiled coping
  const friezeH = H * 0.082;
  const cornH = H * 0.045;
  k.box(bodyU, 0, z4Y, coreL + 0.24, coreD + 0.24, friezeH, marble, TG_SURF.grandAshlar);
  const nScenes = 7;
  for (const sv of [-1, 1]) {
    const fv = sv * ((coreD + 0.24) / 2 + 0.04);
    for (let i = 0; i < nScenes; i++) {
      const su = bodyU - coreL * 0.40 + (coreL * 0.80 * i) / Math.max(1, nScenes - 1);
      if (i % 3 === 1) {
        k.dome(su, fv, z4Y + friezeH * 0.16, 0.22, friezeH * 0.52, shade(terra, 1.12), 7, undefined, true);
      } else {
        k.box(su, fv, z4Y + friezeH * 0.14, 0.34, 0.09, friezeH * 0.62, shade(marble, 0.90), undefined, undefined, 0, true);
      }
    }
    addDentilRow(k, bodyU, sv * ((coreD + 0.48) / 2), z4Y + friezeH - 0.04, coreL + 0.24, 15, travLight, 0);
  }

  const corY = z4Y + friezeH;
  const atticY = corY + cornH;
  const atticH = H * 0.028;
  k.box(bodyU, 0, corY, coreL + 0.72, coreD + 0.72, cornH, travLight, TG_SURF.travertineAshlar);
  k.box(bodyU, 0, atticY, coreL * 0.94, coreD * 0.94, atticH, trav, TG_SURF.grandAshlar);
  k.saggingGableRoof(bodyU, 0, atticY + atticH, coreL * 0.90, coreD * 0.90, H * 0.072, {
    gableWallColor: travLight,
    eaveOverhang: 0.18,
    segments: 2,
    antefixes: true,
  });

  // East (+u) Facade: Corinthian pedimented portrait relief of Eurysaces & Atistia + Panarium altar
  const eastU = bodyU + coreL / 2;
  const nicheH = z4Y - z2Y;
  const aedColR = Math.min(0.22, coreD * 0.036);
  const aedColH = Math.max(aedColR * 4.5, nicheH * 0.68);
  k.box(eastU - 0.08, 0, z2Y, 0.36, coreD * 0.74, nicheH, trav, TG_SURF.travertineAshlar);
  k.box(eastU + 0.06, 0, z2Y + 0.25, 0.16, coreD * 0.44, nicheH * 0.76, shadowHole, undefined, undefined, 0, true);
  for (const sv of [-1, 1]) {
    k.box(eastU + 0.18, sv * (coreD * 0.26), z2Y, 0.44, 0.44, nicheH * 0.12, travLight, undefined, undefined, 0, true);
    k.col(eastU + 0.18, sv * (coreD * 0.26), z2Y + nicheH * 0.12, aedColR, aedColH, "corinthian", marble, undefined, true);
    k.statue(eastU + 0.12, sv * 0.56, z2Y + 0.42, Math.min(2.05, nicheH * 0.44), marble, false, false);
  }
  k.box(eastU + 0.16, 0, z2Y + nicheH * 0.12 + aedColH, 0.52, coreD * 0.62, 0.28, marble, undefined, undefined, 0, true);
  // Ridge along `u` (turn = 0) so the triangular Carrara marble pediment faces directly +u
  k.gable(eastU + 0.16, 0, z2Y + nicheH * 0.12 + aedColH + 0.28, 0.54, coreD * 0.64, 0.62, travLight, TG_SURF.travertineAshlar, marble, 0, true);

  // Atistia's carved marble bread-basket (panarium) cinerary urn altar on the eastern step
  const urnU = Math.min(L * 0.41, L / 2 - 0.62);
  k.box(urnU, 0, z1Y, 1.06, 1.06, 0.24, travDark, TG_SURF.travertineAshlar, undefined, 0, true);
  k.box(urnU, 0, z1Y + 0.24, 0.82, 0.82, 0.72, trav, TG_SURF.grandAshlar, undefined, 0, true);
  k.cyl(urnU, 0, z1Y + 0.96, 0.36, 0.58, marble, 12, 0.44, undefined, undefined, true);
  k.dome(urnU, 0, z1Y + 1.54, 0.44, 0.24, shade(marble, 0.96), 10, undefined, true);
  for (const sv of [-1, 1]) {
    k.box(urnU, sv * 0.44, z1Y + 1.24, 0.14, 0.10, 0.18, bronze, undefined, undefined, 0, true);
  }

  // Cozy Tiny Glade botanical framing (western funerary cypresses, moss cushions & climbing ivy)
  for (const sv of [-1, 1]) {
    k.cypress(-L * 0.42, sv * W * 0.38, y + 0.16, Math.min(6.2, H * 0.62));
  }
  k.mossCushions(bodyU, 0, z2Y + 0.02, coreL * 0.68, coreD * 0.68, 5, 0.24);
  k.mossCushions(urnU, 0, z1Y + 0.02, 0.42, 0.92, 3, 0.18);
  k.climbingIvy(bodyU - coreL * 0.32, -coreD * 0.48, z1Y + 0.05, H * 0.32, -Math.PI / 2);

  return k.out;
}

// -------------------------------------------------------------------------------------------------
// Exported Monument Blueprint Shard (`m34`)
// -------------------------------------------------------------------------------------------------

export const MONUMENT_SHARD_M34: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a3-arch-gallienus",
      title: "Arch of Gallienus (Porta Esquilina)",
      latinName: "Arcus Gallieni (Porta Esquilina)",
      category: "monument",
      culture: "roman",
      eraSpan: [262, 2100],
      landmarkIds: ["a3-arch-gallienus"],
      dimensionsM: [8.8, 3.5, 8.8],
      materials: [
        "Tivoli travertine (lapis Tiburtinus)",
        "Anio tufa Servian Wall abutments",
        "Silex basalt roadway",
        "Carrara marble inscription tablet",
        "Kiln-fired terracotta coping",
      ],
      tinyGladeDetails: [
        "Radial travertine arch voussoirs with bold carved keystone",
        "Paired Augustan Corinthian pilasters (parastatae) on stepped plinths",
        "Severed Anio tufa Servian Wall & 1477 side-arch springing stubs",
        "AD 262 Gallienus & Salonina dedicatory frieze (CIL VI 1106) with dentil cornice",
        "Sangallo-attested triangular pedimented attic & gilt-bronze acroteria",
        "Passage stone wheel-guards, bronze oil-lamp brackets, moss cushions & climbing Hedera ivy",
      ],
      historicalSources: [
        "CIL VI 1106 = ILS 548 (AD 262 dedication by M. Aurelius Victor to Gallienus and Salonina)",
        "Platner-Ashby, A Topographical Dictionary of Ancient Rome (1929), s.v. 'Arcus Gallieni' & 'Porta Esquilina'",
        "LTUR I (1993), s.v. 'Arcus Gallieni' (M. P. Muzzioli), pp. 93-94",
        "Lanciani, Forma Urbis Romae (1893-1901), pl. 23; Claridge, Rome (2010), pp. 335-336",
      ],
      districtTag: "Esquiline (Regio V Esquiliae — Clivus Suburanus)",
      audit: {
        passed: true,
        auditedBy: "critic-c06",
        vertexCount: 5599,
        triangleCount: 2673,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Relocated west climbing ivy onto the exterior face of the Anio tufa Servian Wall stub (no longer buried); verified radial voussoirs, CIL VI 1106 frieze, dentils & Sangallo pediment.",
      },
    },
    build: buildArchOfGallienus,
  },
  {
    meta: {
      id: "monument:rome:a3-nymphaeum-alexander",
      title: "Nymphaeum of Alexander Severus ('Trofei di Mario')",
      latinName: "Nymphaeum Alexandri (Castellum Aquae Iuliae)",
      category: "monument",
      culture: "roman",
      eraSpan: [226, 2100],
      landmarkIds: ["a3-nymphaeum-alexander"],
      dimensionsM: [33.7, 23.9, 20],
      materials: [
        "Severan opus testaceum brick-faced concrete",
        "Tivoli travertine",
        "Carrara marble & Giallo Antico revetment",
        "Imperial porphyry",
        "Gilt bronze statuary",
        "6-swatch kiln terracotta cistern roofs",
      ],
      tinyGladeDetails: [
        "Two-tier semicircular cascading cerulean-jade basins with five waterfalls & bronze spouts",
        "Deep central exedra apse with Giallo Antico lining, imperial Severus Alexander & Oceanus group",
        "Flanking arched bays holding sculpted marble Trophies of Arms ('Trofei di Mario') with kneeling captives",
        "Freestanding Corinthian column screen, porphyry frieze, dentil cornice & Severan attic",
        "Summit gilt-bronze Triumphal Quadriga & flanking Victories attested on AD 226 coinage",
        "Trapezoidal rear castellum aquae with sagging kiln-tiled roof, Aqua Julia intake arch, pines, cypresses, moss & ivy",
      ],
      historicalSources: [
        "Severus Alexander Sestertius & Aureus of AD 226 (RIC IV.2 Alex. Sev. 58, 449: tripartite nymphaeum with quadriga)",
        "G. Tedeschi Grisanti, I 'Trofei di Mario': Il ninfeo dell'acqua Giulia sull'Esquilino (1977)",
        "Platner-Ashby, A Topographical Dictionary of Ancient Rome (1929), s.v. 'Nymphaeum Alexandri'",
        "LTUR III (1996), s.v. 'Nymphaeum Alexandri' (G. Tedeschi Grisanti), pp. 351-352",
        "Lanciani, Forma Urbis Romae (1893-1901), pl. 24; Claridge, Rome (2010), pp. 342-343",
      ],
      districtTag: "Esquiline (Regio V Esquiliae — Via Labicana / Tiburtina Fork)",
      audit: {
        passed: true,
        auditedBy: "critic-c06",
        vertexCount: 16815,
        triangleCount: 8057,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Adjusted marble Trophy of Arms height inside flanking open arched bays for crisp headroom beneath the brick arch crowns; verified cascading semicircular pools, AD 226 quadriga & Aqua Julia cistern.",
      },
    },
    build: buildNymphaeumAlexander,
  },
  {
    meta: {
      id: "monument:rome:a3-eurysaces",
      title: "Tomb of Eurysaces the baker",
      latinName: "Sepulcrum Marci Vergilii Eurysacis",
      category: "monument",
      culture: "roman",
      eraSpan: [-30, 2100],
      landmarkIds: ["a3-eurysaces"],
      dimensionsM: [11.3, 9.2, 10],
      materials: [
        "Tivoli travertine (opus quadratum)",
        "Anio tufa podium masonry",
        "Carrara marble narrative frieze & portrait relief",
        "Silex basalt trivium paving",
        "Kiln-fired terracotta coping cap",
      ],
      tinyGladeDetails: [
        "High Anio tufa podium with alternating travertine corner quoins on basalt trivium paving",
        "Engaged vertical travertine kneading-vat drums & CIL VI 1958 inscription architrave",
        "Three stacked rows of deep 3D recessed horizontal circular dough-vat openings on three facades",
        "Continuous Carrara marble bakery narrative frieze (mills, vats, beehive ovens & loaves) beneath dentil cornice",
        "East Corinthian pedimented portrait aedicula of Eurysaces & Atistia with her marble panarium bread-basket urn",
        "Sagging 6-swatch kiln terracotta roof coping with antefixes, funerary cypresses, moss & climbing ivy",
      ],
      historicalSources: [
        "CIL I² 1203-1205 = CIL VI 1958 (epitaph of M. Vergilius Eurysaces, pistor redemptor) & CIL VI 1958a (Atistia panarium)",
        "P. Ciancio Rossetto, Il sepolcro del fornaio Marco Virgilio Eurisace a Porta Maggiore (1973)",
        "Platner-Ashby, A Topographical Dictionary of Ancient Rome (1929), s.v. 'Sepulcrum Eurysacis'",
        "LTUR IV (1999), s.v. 'Sepulcrum: M. Vergilius Eurysaces' (P. Ciancio Rossetto), pp. 301-302",
        "Lanciani, Forma Urbis Romae (1893-1901), pl. 25; Claridge, Rome (2010), pp. 394-396",
      ],
      districtTag: "Porta Maggiore (Via Praenestina / Via Labicana Trivium)",
      audit: {
        passed: true,
        auditedBy: "critic-c06",
        vertexCount: 13495,
        triangleCount: 5857,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Hardened Zone 3 dough-vat arcade span clamps across height bounds; verified Anio tufa quoined podium, vertical drums, Carrara bakery frieze, east portrait aedicula & Atistia's panarium urn.",
      },
    },
    build: buildTombOfEurysaces,
  },
];
