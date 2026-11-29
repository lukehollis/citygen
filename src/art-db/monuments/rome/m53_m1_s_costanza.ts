// Tiny Glade Bespoke Rome Monument Shard `m53`:
// 1. `m1-s-costanza` — Santa Costanza (Mausoleum of Constantina, Via Nomentana, c. 350 CE)
// 2. `m1-s-stefano-rotondo` — Santo Stefano Rotondo al Celio (Caelian Hill, 468–483 CE)
// 3. `m1-s-gregorio-celio` — San Gregorio Magno al Celio (Caelian Hill / Clivus Scauri, 590 CE)

import { makeFacadeSurf, TG_ROMAN_PALETTE, TG_SURF, TgCityKit } from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { FACADE, mix, shade, type Solid } from "@/worlds/cities/engine/solids";

/** Arcaded masonry helper guaranteeing valid arch springing (`ah + aw/2 < h - 0.32`). */
function safeArcade(
  k: TgCityKit, u: number, v: number, y: number, w: number, d: number, h: number, n: number,
  color: string, turn = 0, surf = TG_SURF.opusTestaceum, awFrac = 0.6, ahFrac = 0.54, detail = false
): void {
  const count = Math.max(1, Math.round(n));
  const bay = Math.max(0.55, w / count);
  const aw = Math.max(0.22, Math.min(bay * awFrac, Math.max(0.24, (h - 0.52) * 1.45)));
  const ah = Math.max(0.18, Math.min(h * ahFrac, h - aw * 0.5 - 0.34));
  k.arcade(u, v, y, w, d, h, count, aw, ah, color, turn, surf, detail);
}

/** Gilded Early Christian / medieval bronze orb-and-cross finial (`detail: true`). */
function crossFinial(k: TgCityKit, u: number, v: number, y: number, h: number, turn = 0): void {
  const s = Math.max(0.8, h);
  const gold = TG_ROMAN_PALETTE.giltBronze;
  k.cyl(u, v, y, s * 0.14, s * 0.2, gold, 8, s * 0.08, undefined, undefined, true);
  k.box(u, v, y + s * 0.16, s * 0.09, s * 0.09, s * 0.84, gold, undefined, undefined, turn, true);
  k.box(u, v, y + s * 0.66, s * 0.09, s * 0.54, s * 0.09, gold, undefined, undefined, turn, true);
}

/** Stepped marble approach staircase along `+u` flanked by travertine cheek-walls, urns, and moss. */
function stairFlight(
  k: TgCityKit, startU: number, y: number, run: number, width: number, rise: number,
  steps: number, cheekW: number, urns = true
): void {
  const n = Math.max(3, Math.round(steps));
  const trav = TG_ROMAN_PALETTE.travertine;
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  for (let i = 0; i < n; i++) {
    const r = run * (1 - i / n);
    k.box(startU + r * 0.5, 0, y, r, width, (rise * (i + 1)) / n, shade(marble, 0.97), undefined, TG_SURF.marblePaving);
  }
  for (const sv of [-1, 1]) {
    const cv = sv * (width * 0.5 + cheekW * 0.54);
    k.box(startU + run * 0.48, cv, y, run, cheekW, rise + 0.3, trav, TG_SURF.grandAshlar, TG_SURF.marblePaving);
    if (urns) {
      k.box(startU + run * 0.82, cv, y + rise + 0.3, cheekW * 0.68, cheekW * 0.68, 0.32, marble, undefined, undefined, 0, true);
      k.cyl(startU + run * 0.82, cv, y + rise + 0.62, cheekW * 0.22, 0.48, TG_ROMAN_PALETTE.agedBronze, 8, cheekW * 0.14, undefined, undefined, true);
    }
    k.mossCushions(startU + run * 0.52, cv + sv * (cheekW * 0.58), y + 0.05, Math.min(2.2, run * 0.55), 0.55, 3, 0.36);
  }
}

/** Circular brick ambulatory drum with radial pilaster buttresses, travertine cornice, and annular roof. */
function pilasteredAmbDrum(
  k: TgCityKit, y: number, rAmb: number, rInner: number, h: number, roofH: number,
  pilasters: number, brick: string, roofC: string, porphyryBand = false
): void {
  const count = Math.max(4, pilasters);
  const seg = Math.max(32, count * 2);
  k.cyl(0, 0, y, rAmb, h, brick, seg, undefined, TG_SURF.opusTestaceum);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.PI / count;
    k.box(Math.cos(a) * (rAmb + 0.14), Math.sin(a) * (rAmb + 0.14), y, 0.54, 0.88, h - 0.35, shade(brick, 0.94), TG_SURF.opusTestaceum, undefined, a, true);
  }
  if (porphyryBand) {
    k.ring(0, 0, y + h * 0.78, rAmb + 0.22, rAmb + 0.22, 0.38, 0.34, TG_ROMAN_PALETTE.porphyry, { seg: 32, detail: true });
  }
  k.ring(0, 0, y + h - 0.36, rAmb + 0.38, rAmb + 0.38, 0.62, 0.38, TG_ROMAN_PALETTE.travertine, { seg, surf: TG_SURF.travertineAshlar });
  k.cyl(0, 0, y + h, rAmb + 0.48, roofH, roofC, seg, Math.max(1.0, rInner - 0.14), TG_SURF.terracottaRoof);
}

/** Upper clerestory rotunda drum with shadowed lights, stepped Roman dome, and cupola lantern. */
function clerestoryDomeCrown(
  k: TgCityKit, baseY: number, rDrum: number, sockH: number, clH: number, domeH: number,
  bays: number, order: "corinthian" | "ionic", brick: string, roofC: string, withCross: boolean
): void {
  const trav = TG_ROMAN_PALETTE.travertine;
  const seg = Math.max(28, bays);
  k.cyl(0, 0, baseY, rDrum + 0.12, sockH, brick, seg, undefined, TG_SURF.opusTestaceum);
  k.ring(0, 0, baseY + sockH - 0.22, rDrum + 0.3, rDrum + 0.3, 0.48, 0.26, trav, { seg, surf: TG_SURF.travertineAshlar });
  const clY = baseY + sockH;
  k.cyl(0, 0, clY, Math.max(1.2, rDrum - 0.8), clH * 0.92, shade(TG_ROMAN_PALETTE.darkTimber, 0.55), 28);
  k.ellipseArcadeTier(0, 0, clY, rDrum, rDrum, clH, bays, 0.82, brick, {
    archW: 0.46, archH: 0.47, order, colColor: TG_ROMAN_PALETTE.carraraMarble, surf: TG_SURF.opusTestaceum,
  });
  const domeY = clY + clH;
  k.steppedDome(0, 0, domeY, rDrum + 0.28, domeH, {
    stepCount: 3, domeColor: mix(roofC, TG_ROMAN_PALETTE.kilnTiles[1], 0.38), stepColor: TG_ROMAN_PALETTE.travertineWarm, seg,
  });
  const lanY = domeY + domeH - 0.32;
  const lanR = Math.max(0.75, rDrum * 0.14);
  const lanH = Math.max(0.95, rDrum * 0.12);
  k.cyl(0, 0, lanY, lanR, lanH, trav, 12, undefined, TG_SURF.travertineAshlar, undefined, true);
  k.bellConicalRoof(0, 0, lanY + lanH - 0.03, lanR * 1.14, lanH * 1.05, roofC, TG_SURF.terracottaRoof, 12, TG_ROMAN_PALETTE.giltBronze);
  if (withCross) crossFinial(k, 0, 0, lanY + lanH * 2.02, 1.3);
}

/** Semicircular projecting Roman brick apse facing `-u` with radial pilasters & terracotta dome cap. */
function semicircularBrickApse(
  k: TgCityKit, u: number, groundY: number, baseY: number, r: number, h: number, brick: string, roofC: string
): void {
  const trav = TG_ROMAN_PALETTE.travertine;
  if (baseY > groundY + 0.05) k.cyl(u, 0, groundY, r + 0.3, baseY - groundY, trav, 16, undefined, TG_SURF.travertineAshlar);
  k.cyl(u, 0, baseY, r, h, brick, 18, undefined, TG_SURF.opusTestaceum);
  for (let i = 0; i < 5; i++) {
    const a = Math.PI * 0.62 + (Math.PI * 0.76 * i) / 4;
    k.box(u + Math.cos(a) * (r + 0.08), Math.sin(a) * (r + 0.08), baseY, 0.34, 0.46, h - 0.3, shade(brick, 0.93), TG_SURF.opusTestaceum, undefined, a, true);
  }
  k.cyl(u, 0, baseY + h, r + 0.24, 0.32, trav, 18, undefined, TG_SURF.travertineAshlar);
  k.dome(u, 0, baseY + h + 0.3, r + 0.25, r * 0.54, roofC, 18, TG_SURF.terracottaRoof);
}

/** Quoined Roman brick chapel arm with plinth and sagging 6-swatch kiln terracotta gable roof. */
function brickChapelArm(
  k: TgCityKit, u: number, v: number, y: number, podH: number, wU: number, dV: number, h: number,
  brick: string, roofC: string, roofTurn = 0
): void {
  const trav = TG_ROMAN_PALETTE.travertine;
  k.box(u, v, y, wU + 0.65, dV + 0.65, podH, trav, TG_SURF.travertineAshlar);
  k.quoinedWallBox(u, v, y + podH, wU, dV, h, { wallColor: brick, quoinColor: trav, surf: TG_SURF.opusTestaceum, floors: 2 });
  const ridgeLen = roofTurn === 0 ? wU : dV;
  const spanW = roofTurn === 0 ? dV : wU;
  k.saggingGableRoof(u, v, y + podH + h, ridgeLen, spanW, Math.max(1.5, spanW * 0.22), {
    roofColor: roofC, gableWallColor: brick, turn: roofTurn, eaveOverhang: 0.32, segments: 3, antefixes: true,
  });
}

// =================================================================================================
// 1. SANTA COSTANZA — Mausoleum of Constantina (`m1-s-costanza`, 29 × 29 × 19 m, c. 350 CE)
// =================================================================================================

function buildSantaCostanza(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(12, ctx.p.L);
  const W = Math.max(12, ctx.p.W);
  const H = Math.max(9, ctx.p.H);
  const y = ctx.p.y;
  const R = Math.min(L, W) * 0.5;

  const brick = mix(ctx.brick, TG_ROMAN_PALETTE.opusBrick, 0.55);
  const trav = TG_ROMAN_PALETTE.travertine;
  const spolia = mix(TG_ROMAN_PALETTE.cipollino, TG_ROMAN_PALETTE.travertineWarm, 0.45);
  const roofC = mix(ctx.roof, TG_ROMAN_PALETTE.kilnTiles[2], 0.5);

  const rPlinth = R * 0.865;
  const rPeri = R * 0.785;
  const rAmb = R * 0.68;
  const rDrum = R * 0.425;
  const podH = Math.max(0.75, H * 0.045);

  // Two-step circular travertine stylobate grounded at `y`
  k.cyl(0, 0, y, rPlinth, podH * 0.52, shade(trav, 0.94), 36, undefined, TG_SURF.travertineAshlar);
  k.cyl(0, 0, y + podH * 0.52, rPlinth * 0.955, podH * 0.48, trav, 36, undefined, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  const baseY = y + podH;

  // Constantinian outer peristyle ring colonnade (flanking the narthex and rear sarcophagus exedra)
  const periH = H * 0.255;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    if (Math.min(Math.abs(a), Math.abs(a - Math.PI * 2)) < 0.46 || Math.abs(a - Math.PI) < 0.24) continue;
    k.col(Math.cos(a) * rPeri, Math.sin(a) * rPeri, baseY, Math.max(0.22, R * 0.017), periH, "corinthian", spolia);
  }
  for (const [a0, a1] of [[0.44, Math.PI - 0.23], [Math.PI + 0.23, Math.PI * 2 - 0.44]] as const) {
    k.ring(0, 0, baseY + periH, rPeri + 0.36, rPeri + 0.36, rPeri - rAmb + 0.55, 0.44, TG_ROMAN_PALETTE.carraraMarble, { a0, a1, seg: 32, surf: TG_SURF.travertineAshlar });
    k.ring(0, 0, baseY + periH + 0.44, rPeri + 0.48, rPeri + 0.48, rPeri - rAmb + 0.58, 0.28, shade(roofC, 0.94), { a0, a1, seg: 32, surf: TG_SURF.terracottaRoof, top: TG_SURF.terracottaRoof });
  }

  // Lower mosaic-vault ambulatory brick drum + upper 12-light clerestory drum & stepped dome
  const ambH = H * 0.415;
  const ambRoofH = H * 0.115;
  pilasteredAmbDrum(k, baseY, rAmb, rDrum, ambH, ambRoofH, 12, brick, roofC, true);
  const drumBaseY = baseY + ambH + ambRoofH * 0.42;
  const sockH = H * 0.1;
  const clH = H * 0.195;
  clerestoryDomeCrown(k, drumBaseY, rDrum, sockH, clH, Math.max(2.2, y + H - (drumBaseY + sockH + clH) - 0.35), 12, "corinthian", brick, roofC, false);

  // Iconic bi-apsidal *forcipe* narthex vestibule on the `+u` entrance front
  const narD = R * 0.195;
  const narW = R * 0.54;
  const narH = H * 0.37;
  const narU = rAmb + narD * 0.4;
  k.box(narU, 0, y, narD + 0.6, narW + 0.8, podH, trav, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  k.box(narU - 0.2, 0, baseY, narD * 0.65, narW - 0.8, narH * 0.88, shade(TG_ROMAN_PALETTE.opusBrickDark, 0.62));
  k.box(narU - narD * 0.42, 0, baseY, 0.65, narW, narH, brick, TG_SURF.opusTestaceum);
  safeArcade(k, narU + narD * 0.36, 0, baseY, narW * 0.92, 0.72, narH * 0.84, 3, brick, Math.PI / 2, TG_SURF.opusTestaceum, 0.62, 0.56);
  k.box(narU + narD * 0.36, 0, baseY + narH * 0.84, 0.96, narW + 0.28, narH * 0.16, trav, TG_SURF.travertineAshlar);
  k.colRow(narU + narD * 0.5, -narW * 0.42, narU + narD * 0.5, narW * 0.42, 4, baseY, narH * 0.82, Math.max(0.2, R * 0.017), "corinthian", spolia);

  const apseR = narD * 0.47;
  for (const sv of [-1, 1]) {
    const av = sv * (narW * 0.5);
    k.cyl(narU, av, y, apseR + 0.25, podH, trav, 14, undefined, TG_SURF.travertineAshlar);
    k.cyl(narU, av, baseY, apseR, narH * 0.9, brick, 14, undefined, TG_SURF.opusTestaceum);
    k.cyl(narU, av, baseY + narH * 0.9, apseR + 0.18, 0.24, trav, 14, undefined, TG_SURF.travertineAshlar);
    k.dome(narU, av, baseY + narH * 0.9 + 0.22, apseR + 0.16, apseR * 0.68, roofC, 14, TG_SURF.terracottaRoof);
  }
  k.saggingGableRoof(narU, 0, baseY + narH, narW * 0.96, narD + 0.24, Math.max(0.85, narD * 0.36), {
    roofColor: roofC, gableWallColor: brick, turn: Math.PI / 2, eaveOverhang: 0.28, segments: 3, antefixes: true,
  });
  const stairStart = narU + narD * 0.5;
  stairFlight(k, stairStart, y, Math.max(0.9, Math.min(1.65, L * 0.5 - stairStart - 0.35)), narW * 0.72, podH, 4, 0.62);

  // Rear porphyry-dado rectangular exedra at `-u` (housing Constantina's imperial porphyry sarcophagus)
  const exD = R * 0.145;
  const exW = R * 0.32;
  const exH = ambH * 0.86;
  const exU = -(rAmb + exD * 0.32);
  k.box(exU, 0, y, exD + 0.4, exW + 0.5, podH, trav, TG_SURF.travertineAshlar);
  k.quoinedWallBox(exU, 0, baseY, exD, exW, exH, { wallColor: brick, quoinColor: trav, dadoColor: TG_ROMAN_PALETTE.porphyry, surf: TG_SURF.opusTestaceum, floors: 2 });
  k.saggingGableRoof(exU, 0, baseY + exH, exD + 0.15, exW + 0.15, exW * 0.19, { roofColor: roofC, gableWallColor: brick, eaveOverhang: 0.24, segments: 2 });

  // Via Nomentana precinct cypresses, climbing Hedera vine runs (echoing the vine mosaics), & moss
  for (const su of [-1, 1]) for (const sv of [-1, 1]) k.cypress(su * R * 0.77, sv * R * 0.77, y, Math.min(9.2, H * 0.46));
  for (const ang of [0.95, 2.15, 4.15, 5.35]) {
    k.climbingIvy(Math.cos(ang) * (rAmb + 0.08), Math.sin(ang) * (rAmb + 0.08), baseY + 0.1, ambH * 0.62, ang);
  }
  k.mossCushions(exU - exD * 0.5, 0, y + 0.05, 0.5, exW * 0.7, 4, 0.38);

  return k.out;
}

// =================================================================================================
// 2. SANTO STEFANO ROTONDO — Concentric Cruciform Church (`m1-s-stefano-rotondo`, 70.4 × 57.8 × 22 m)
// =================================================================================================

function buildSantoStefanoRotondo(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(24, ctx.p.L);
  const W = Math.max(22, ctx.p.W);
  const H = Math.max(12, ctx.p.H);
  const y = ctx.p.y;
  const minSpan = Math.min(L, W);

  const brick = mix(ctx.brick, TG_ROMAN_PALETTE.opusBrick, 0.55);
  const trav = TG_ROMAN_PALETTE.travertine;
  const granite = mix(TG_ROMAN_PALETTE.peperino, TG_ROMAN_PALETTE.travertineWarm, 0.45);
  const roofC = mix(ctx.roof, TG_ROMAN_PALETTE.kilnTiles[2], 0.45);

  const rOuter = Math.min(W * 0.44, L * 0.365);
  const rAmb = rOuter * 0.745;
  const rInner = Math.min(minSpan * 0.195, Math.max(4.4, (ctx.lm?.dome_diameter_m ?? 22) * 0.5));
  const podH = Math.max(0.9, H * 0.046);

  // Circular Caelian terrace plinth & cobbled monastic precinct (grounded at `y`)
  k.cyl(0, 0, y, rOuter + 0.85, podH * 0.54, shade(trav, 0.93), 48, undefined, TG_SURF.travertineAshlar);
  k.cyl(0, 0, y + podH * 0.54, rOuter + 0.36, podH * 0.46, trav, 48, undefined, TG_SURF.travertineAshlar, TG_SURF.cobbleCourt);
  const baseY = y + podH;

  // Outer concentric ring wall & 4 sunlit open cloister-garden quadrants (Holy Sepulchre plan)
  const ringH = H * 0.275;
  for (let q = 0; q < 4; q++) {
    const a0 = q * Math.PI * 0.5 + 0.28;
    const a1 = (q + 1) * Math.PI * 0.5 - 0.28;
    const midA = (a0 + a1) * 0.5;
    k.ring(0, 0, baseY, rOuter, rOuter, 1.15, ringH, brick, { a0, a1, seg: 44, surf: TG_SURF.opusTestaceum });
    k.ring(0, 0, baseY + ringH, rOuter + 0.18, rOuter + 0.18, 1.48, 0.34, trav, { a0, a1, seg: 44, surf: TG_SURF.travertineAshlar });
    k.ring(0, 0, baseY + ringH + 0.34, rOuter + 0.22, rOuter + 0.22, 1.52, 0.24, shade(roofC, 0.92), { a0, a1, seg: 44, surf: TG_SURF.terracottaRoof, top: TG_SURF.terracottaRoof });
    const colR = rOuter - 2.35;
    for (let c = 0; c < 5; c++) {
      const ca = a0 + 0.08 + ((a1 - a0 - 0.16) * c) / 4;
      k.col(Math.cos(ca) * colR, Math.sin(ca) * colR, baseY, 0.28, ringH * 0.72, "ionic", granite);
    }
    k.ring(0, 0, baseY + ringH * 0.72, rOuter - 0.9, rOuter - 0.9, 1.75, 0.38, trav, { a0: a0 + 0.04, a1: a1 - 0.04, seg: 36, surf: TG_SURF.travertineAshlar });
    const courtR = (rAmb + colR) * 0.5;
    k.stonePine(Math.cos(midA) * courtR, Math.sin(midA) * courtR, baseY, Math.min(6.4, (rOuter - rAmb) * 0.92));
    k.cypress(Math.cos(midA - 0.16) * (courtR - 0.25), Math.sin(midA - 0.16) * (courtR - 0.25), baseY, Math.min(7.8, H * 0.35));
    k.cypress(Math.cos(midA + 0.16) * (courtR - 0.25), Math.sin(midA + 0.16) * (courtR - 0.25), baseY, Math.min(7.2, H * 0.32));
    k.climbingIvy(Math.cos(midA) * (rOuter + 0.06), Math.sin(midA) * (rOuter + 0.06), baseY + 0.1, ringH * 0.74, midA);
  }

  // Middle concentric brick ambulatory drum (`~40 m` dia) + central 22-meter 22-window rotunda drum
  const ambH = H * 0.395;
  const ambRoofH = H * 0.135;
  pilasteredAmbDrum(k, baseY, rAmb, rInner, ambH, ambRoofH, 24, brick, roofC, false);
  const drumBaseY = baseY + ambH + ambRoofH * 0.52;
  const sockH = H * 0.09;
  const clH = H * 0.22;
  clerestoryDomeCrown(k, drumBaseY, rInner, sockH, clH, Math.max(2.6, y + H - (drumBaseY + sockH + clH) + 0.4), 22, "ionic", brick, roofC, true);

  // Four projecting Greek-Cross cruciform chapels intersecting the middle & outer rings
  const armH = H * 0.43;
  const armW = Math.min(10.6, minSpan * 0.182);
  const armStart = rAmb - 1.4;
  const latEnd = Math.min(W * 0.5 - 0.85, rOuter + 1.45);
  const latLen = Math.max(4.0, latEnd - armStart);
  for (const sv of [-1, 1]) {
    brickChapelArm(k, 0, sv * (armStart + latEnd) * 0.5, y, podH, armW, latLen, armH, brick, roofC, Math.PI / 2);
    safeArcade(k, 0, sv * (latEnd - 0.25), baseY + armH * 0.48, armW * 0.76, 0.55, armH * 0.4, 3, brick, 0, TG_SURF.opusTestaceum, 0.54, 0.52);
  }

  // East (`-u`) cross-arm: 7th-century Chapel of SS. Primo e Feliciano with semicircular mosaic apse
  const eastEnd = Math.min(L * 0.5 - 5.8, rOuter + 2.1);
  const apseR = Math.max(2.2, Math.min(armW * 0.42, L * 0.5 - eastEnd - 0.75));
  brickChapelArm(k, -((armStart + eastEnd) * 0.5), 0, y, podH, Math.max(4.5, eastEnd - armStart), armW, armH * 1.04, brick, roofC, 0);
  semicircularBrickApse(k, -eastEnd, y, baseY, apseR, armH * 0.86, brick, roofC);
  k.mossCushions(-eastEnd - apseR * 0.85, 0, y + 0.05, 0.7, apseR * 1.2, 4, 0.42);

  // West (`+u`) entrance arm & Bernardo Rossellino's famous 5-bay granite-columned portico loggia
  const westEnd = Math.min(L * 0.5 - 7.8, rOuter + 0.9);
  brickChapelArm(k, (armStart + westEnd) * 0.5, 0, y, podH, Math.max(4.0, westEnd - armStart), armW * 1.04, armH * 1.04, brick, roofC, 0);

  const logD = Math.min(4.2, Math.max(2.4, (L * 0.5 - westEnd) * 0.52));
  const logW = Math.min(W * 0.26, armW * 1.28);
  const logH = H * 0.31;
  const logU = westEnd + logD * 0.48;
  k.box(logU, 0, y, logD + 0.5, logW + 0.7, podH, trav, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  k.box(logU - logD * 0.16, 0, baseY, logD * 0.52, logW - 0.8, logH * 0.9, shade(TG_ROMAN_PALETTE.darkTimber, 0.6));
  safeArcade(k, logU + logD * 0.4, 0, baseY, logW, 0.82, logH, 5, trav, Math.PI / 2, TG_SURF.travertineAshlar, 0.64, 0.56);
  k.colRow(logU + logD * 0.52, -logW * 0.46, logU + logD * 0.52, logW * 0.46, 6, baseY, logH * 0.86, 0.26, "ionic", granite);
  k.box(logU, 0, baseY + logH, logD + 0.45, logW + 0.5, 0.46, TG_ROMAN_PALETTE.carraraMarble, TG_SURF.travertineAshlar);
  k.saggingGableRoof(logU, 0, baseY + logH + 0.46, logW, logD, Math.max(1.0, logD * 0.34), {
    roofColor: roofC, gableWallColor: trav, turn: Math.PI / 2, eaveOverhang: 0.3, segments: 3, antefixes: true,
  });
  const stepStart = logU + logD * 0.5;
  stairFlight(k, stepStart, y, Math.max(1.2, Math.min(3.1, L * 0.5 - stepStart - 0.45)), logW * 0.76, podH, 6, 0.76, false);

  return k.out;
}

// =================================================================================================
// 3. SAN GREGORIO MAGNO AL CELIO — Caelian Monastery Basilica (`m1-s-gregorio-celio`, 69.3 × 25.3 × 20 m)
// =================================================================================================

function buildSanGregorioCelio(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(30, ctx.p.L);
  const W = Math.max(14, ctx.p.W);
  const H = Math.max(11, ctx.p.H);
  const y = ctx.p.y;

  const brick = mix(ctx.brick, TG_ROMAN_PALETTE.opusBrick, 0.55);
  const trav = TG_ROMAN_PALETTE.travertine;
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const limewash = TG_ROMAN_PALETTE.limewashCream;
  const spolia = mix(TG_ROMAN_PALETTE.cipollino, TG_ROMAN_PALETTE.peperino, 0.35);
  const roofC = mix(ctx.roof, TG_ROMAN_PALETTE.kilnTiles[2], 0.45);

  // 1. Caelian Hill brick substruction terrace podium with recessed Clivus Scauri blind flank arches
  const podH = Math.max(1.4, H * 0.105);
  const podFront = L * 0.382;
  const podBack = -L * 0.482;
  const podLen = podFront - podBack;
  const podMid = (podFront + podBack) * 0.5;
  const podW = W * 0.91;
  k.box(podMid, 0, y, podLen, podW - 0.45, podH * 0.85, shade(TG_ROMAN_PALETTE.opusBrickDark, 0.62));
  k.box(podMid, 0, y + podH * 0.85, podLen + 0.4, podW + 0.36, podH * 0.15, trav, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  for (const sv of [-1, 1]) {
    safeArcade(k, podMid, sv * (podW * 0.5 - 0.2), y, podLen, 0.46, podH * 0.85, Math.max(6, Math.round(podLen / 4.8)), brick, 0, TG_SURF.opusTestaceum, 0.56, 0.44);
  }
  const topY = y + podH;

  // 2. Grand ceremonial Caelian approach staircase climbing from Via di San Gregorio (`+u`)
  stairFlight(k, podFront, y, Math.max(2.4, L * 0.5 - podFront - 0.65), W * 0.58, podH, 10, 1.05, true);

  // 3. Two-storey three-bay travertine entrance screen facade crowned by classical pediment
  const scrU = podFront - 1.35;
  const scrW = W * 0.85;
  const scrD = 2.1;
  const scrT1 = H * 0.27;
  const scrT2 = H * 0.25;
  safeArcade(k, scrU, 0, topY, scrW, scrD, scrT1, 3, trav, Math.PI / 2, TG_SURF.grandAshlar, 0.58, 0.54);
  k.colRow(scrU + scrD * 0.52, -scrW * 0.44, scrU + scrD * 0.52, scrW * 0.44, 4, topY, scrT1 * 0.92, 0.34, "ionic", marble);
  k.box(scrU, 0, topY + scrT1, scrD + 0.45, scrW + 0.6, 0.52, shade(trav, 1.03), TG_SURF.travertineAshlar);
  const scrU2Y = topY + scrT1 + 0.52;
  k.box(scrU - 0.18, 0, scrU2Y, scrD * 0.55, scrW * 0.82, scrT2 * 0.94, limewash, makeFacadeSurf(FACADE.domus, scrT2, scrU2Y, 3.6, false));
  safeArcade(k, scrU + 0.18, 0, scrU2Y, scrW * 0.84, 0.95, scrT2, 3, trav, Math.PI / 2, TG_SURF.travertineAshlar, 0.52, 0.5);
  k.colRow(scrU + 0.68, -scrW * 0.38, scrU + 0.68, scrW * 0.38, 4, scrU2Y, scrT2 * 0.92, 0.28, "corinthian", marble);
  const pedApexY = k.pedimentedRoof(scrU, 0, scrU2Y + scrT2, scrD + 0.4, scrW * 0.82, 0.95, {
    marbleColor: trav, friezeColor: shade(trav, 0.93), roofColor: roofC, pitch: 0.14, acroteria: true, turn: 0,
  });
  crossFinial(k, scrU + (scrD + 0.4) * 0.48, 0, pedApexY - 0.1, 1.6);

  // 4. Sunlit Monastic Quadriporticus Atrium Cloister with carved cantharus fountain & oak maeniana
  const atrFront = scrU - scrD * 0.5;
  const atrBack = L * 0.11;
  const atrLen = Math.max(6.0, atrFront - atrBack);
  const atrMid = (atrFront + atrBack) * 0.5;
  const wingD = W * 0.145;
  const wingH = H * 0.36;
  const wingL = atrLen - 0.2;
  k.box(atrMid, 0, topY, atrLen - 0.4, W * 0.58, 0.14, shade(marble, 0.95), undefined, TG_SURF.opusSectileSquare);
  const fR = Math.min(2.1, W * 0.085);
  k.ring(atrMid, 0, topY + 0.14, fR, fR, 0.38, 0.72, trav, { seg: 16, surf: TG_SURF.travertineAshlar });
  k.cyl(atrMid, 0, topY + 0.14, fR - 0.32, 0.52, TG_ROMAN_PALETTE.ceruleanWater, 16);
  k.cyl(atrMid, 0, topY + 0.14, 0.24, 1.35, marble, 10, 0.16, undefined, undefined, true);
  k.cyl(atrMid, 0, topY + 1.45, 0.62, 0.24, marble, 12, 0.32, undefined, undefined, true);
  k.mossCushions(atrMid, 0, topY + 0.86, fR * 1.4, fR * 1.4, 4, 0.28);

  for (const sv of [-1, 1]) {
    const wv = sv * (W * 0.445 - wingD * 0.5);
    const innerV = sv * (W * 0.445 - wingD);
    safeArcade(k, atrMid, innerV + sv * 0.22, topY, wingL, 0.68, wingH * 0.52, 5, trav, 0, TG_SURF.travertineAshlar, 0.62, 0.56);
    k.box(atrMid, wv + sv * 0.35, topY, wingL, wingD * 0.76, wingH * 0.52, brick, TG_SURF.opusTestaceum);
    k.quoinedWallBox(atrMid, wv, topY + wingH * 0.52, wingL, wingD, wingH * 0.48, {
      wallColor: limewash, quoinColor: trav, surf: makeFacadeSurf(FACADE.domus, wingH * 0.48, topY + wingH * 0.52, 3.2, false), floors: 1,
    });
    k.saggingGableRoof(atrMid, wv, topY + wingH, wingL, wingD, wingD * 0.34, { roofColor: roofC, gableWallColor: limewash, eaveOverhang: 0.26, segments: 3 });
    k.maenianum(atrMid, innerV - sv * 0.52, topY + wingH * 0.54, Math.min(4.2, wingL * 0.28), 0.95, sv > 0 ? Math.PI : 0);
    for (const su of [-1, 1]) k.cypress(atrMid + su * (atrLen * 0.32), sv * (W * 0.22), topY + 0.14, Math.min(6.8, H * 0.34));
  }

  // 5. Three-Aisled Early Christian Brick Basilica + 5-bay spolia narthex porch
  const basFront = atrBack;
  const basBack = -L * 0.355;
  const basLen = Math.max(12, basFront - basBack);
  const basMid = (basFront + basBack) * 0.5;
  const naveW = W * 0.43;
  const aisleW = W * 0.23;
  const naveH = H * 0.66;
  const aisleH = H * 0.35;

  const narthexD = 2.6;
  k.colRow(basFront + narthexD * 0.72, -W * 0.37, basFront + narthexD * 0.72, W * 0.37, 6, topY, aisleH * 0.78, 0.28, "corinthian", spolia);
  k.box(basFront + narthexD * 0.35, 0, topY + aisleH * 0.78, narthexD, W * 0.82, 0.44, trav, TG_SURF.travertineAshlar);
  k.saggingGableRoof(basFront + narthexD * 0.35, 0, topY + aisleH * 0.78 + 0.44, W * 0.8, narthexD, 0.95, {
    roofColor: roofC, gableWallColor: trav, turn: Math.PI / 2, eaveOverhang: 0.24, segments: 2,
  });

  k.quoinedWallBox(basMid, 0, topY, basLen, naveW, naveH * 0.64, { wallColor: brick, quoinColor: trav, surf: TG_SURF.opusTestaceum, floors: 2 });
  const clY = topY + naveH * 0.64;
  const clH = naveH * 0.36;
  k.box(basMid, 0, clY, basLen - 0.6, naveW - 1.1, clH * 0.94, shade(TG_ROMAN_PALETTE.darkTimber, 0.58));
  for (const sv of [-1, 1]) safeArcade(k, basMid, sv * (naveW * 0.5 - 0.32), clY, basLen, 0.64, clH, 8, brick, 0, TG_SURF.opusTestaceum, 0.52, 0.52);
  safeArcade(k, basFront - 0.32, 0, clY, naveW * 0.84, 0.64, clH, 3, brick, Math.PI / 2, TG_SURF.opusTestaceum, 0.52, 0.5);
  k.box(basBack + 0.32, 0, clY, 0.64, naveW, clH, brick, TG_SURF.opusTestaceum);
  k.box(basMid, 0, topY + naveH - 0.36, basLen + 0.48, naveW + 0.56, 0.38, trav, TG_SURF.travertineAshlar);
  const naveRoofH = Math.max(2.1, naveW * 0.245);
  k.saggingGableRoof(basMid, 0, topY + naveH, basLen, naveW, naveRoofH, { roofColor: roofC, gableWallColor: brick, eaveOverhang: 0.38, segments: 4, antefixes: true });
  crossFinial(k, basFront + 0.2, 0, topY + naveH + naveRoofH - 0.1, 1.45);

  for (const sv of [-1, 1]) {
    const av = sv * (naveW * 0.5 + aisleW * 0.5);
    k.quoinedWallBox(basMid, av, topY, basLen * 0.97, aisleW, aisleH, { wallColor: shade(brick, 0.97), quoinColor: trav, surf: TG_SURF.opusTestaceum, floors: 1 });
    k.saggingGableRoof(basMid, av, topY + aisleH, basLen * 0.97, aisleW, aisleW * 0.22, { roofColor: shade(roofC, 0.96), gableWallColor: brick, eaveOverhang: 0.28, segments: 4 });
  }

  // 6. Semicircular brick apse, flanking monastic oratory chapels, & Caelian stone pines
  const apseR = Math.min(naveW * 0.44, Math.max(2.2, basBack - podBack - 1.2));
  semicircularBrickApse(k, basBack, topY, topY, apseR, naveH * 0.78, brick, roofC);
  const chapLen = Math.min(5.2, Math.max(2.6, (basBack - podBack) * 0.56));
  const chapW = aisleW * 0.84;
  const chapH = aisleH * 0.82;
  const chapU = basBack - chapLen * 0.5;
  const pineH = Math.min(7.0, W * 0.27, H * 0.35);
  for (const sv of [-1, 1]) {
    const cv = sv * (naveW * 0.5 + chapW * 0.52);
    k.quoinedWallBox(chapU, cv, topY, chapLen, chapW, chapH, { wallColor: brick, quoinColor: trav, surf: TG_SURF.opusTestaceum, floors: 1 });
    k.saggingGableRoof(chapU, cv, topY + chapH, chapLen, chapW, chapW * 0.26, { roofColor: roofC, gableWallColor: brick, eaveOverhang: 0.22, segments: 2 });
    k.stonePine(Math.max(-L * 0.5 + pineH * 0.44 + 0.4, podBack + 2.2), sv * Math.min(W * 0.5 - pineH * 0.44 - 0.4, Math.abs(cv)), topY, pineH);
  }

  // 7. Slender Romanesque Brick Campanile (3 stacked *bifora* belfry tiers + pyramidal tile spire)
  const campW = Math.min(4.4, W * 0.175);
  const campU = basBack + campW * 0.72;
  const campV = W * 0.445 - campW * 0.5;
  const campShaftH = H * 0.54;
  k.quoinedWallBox(campU, campV, topY, campW, campW, campShaftH, { wallColor: brick, quoinColor: trav, surf: TG_SURF.opusTestaceum, floors: 3 });
  let tierY = topY + campShaftH;
  const tierH = H * 0.145;
  for (let t = 0; t < 3; t++) {
    k.box(campU, campV, tierY, campW + 0.44, campW + 0.44, 0.28, trav, TG_SURF.travertineAshlar);
    tierY += 0.28;
    k.box(campU, campV, tierY, campW - 0.85, campW - 0.85, tierH * 0.94, shade(TG_ROMAN_PALETTE.darkTimber, 0.52));
    for (const s of [-1, 1]) {
      safeArcade(k, campU, campV + s * (campW * 0.5 - 0.22), tierY, campW, 0.44, tierH, 2, brick, 0, TG_SURF.opusTestaceum, 0.54, 0.52);
      k.col(campU, campV + s * (campW * 0.5 - 0.04), tierY + 0.12, 0.1, tierH * 0.58, "plain", marble, undefined, true);
      safeArcade(k, campU + s * (campW * 0.5 - 0.22), campV, tierY, campW, 0.44, tierH, 2, brick, Math.PI / 2, TG_SURF.opusTestaceum, 0.54, 0.52);
      k.col(campU + s * (campW * 0.5 - 0.04), campV, tierY + 0.12, 0.1, tierH * 0.58, "plain", marble, undefined, true);
    }
    tierY += tierH;
  }
  k.box(campU, campV, tierY, campW + 0.52, campW + 0.52, 0.34, trav, TG_SURF.travertineAshlar);
  const spireH = campW * 0.56;
  k.pyr(campU, campV, tierY + 0.34, campW + 0.64, campW + 0.64, spireH, roofC, TG_SURF.terracottaRoof);
  crossFinial(k, campU, campV, tierY + 0.34 + spireH - 0.08, 1.5);

  // 8. Climbing *Hedera* ivy & bryophyte moss cushions on the weathered Caelian brickwork
  k.climbingIvy(atrMid, podW * 0.5 - 0.04, y + 0.15, podH + wingH * 0.55, Math.PI * 0.5);
  k.climbingIvy(basMid - 3.5, -(podW * 0.5 - 0.04), y + 0.15, podH + aisleH * 0.65, -Math.PI * 0.5);
  k.climbingIvy(campU, campV + campW * 0.5 + 0.04, topY + 0.1, campShaftH * 0.68, Math.PI * 0.5);
  k.mossCushions(basBack - apseR * 0.9, 0, topY + 0.04, 0.7, apseR * 1.1, 4, 0.36);

  return k.out;
}

// =================================================================================================
// SHARD EXPORT (`MONUMENT_SHARD_M53`)
// =================================================================================================

export const MONUMENT_SHARD_M53: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:m1-s-costanza",
      title: "Santa Costanza (Mausoleum of Constantina)",
      latinName: "Mausoleum Constantinae",
      category: "monument",
      culture: "roman",
      eraSpan: [350, 2100],
      landmarkIds: ["m1-s-costanza"],
      dimensionsM: [29, 29, 19],
      materials: ["Roman opus testaceum brick", "Tivoli travertine", "Carrara & cipollino marble spolia", "Egyptian imperial red porphyry", "Campanian kiln terracotta tiles"],
      tinyGladeDetails: [
        "Bi-apsidal forcipe narthex with triple-arched spolia colonnade and sagging kiln-tile gable roof",
        "Telescopic brick ambulatory drum with porphyry frieze band, 12 radial pilasters, and annular terracotta roof",
        "12-bay arched clerestory drum backed by deep interior shadow and crowned by a stepped terracotta dome and cupola lantern",
        "Constantinian circular outer peristyle ring on stepped travertine stylobate with climbing Hedera ivy vines, moss cushions, and corner cypresses",
      ],
      historicalSources: [
        "R. Krautheimer, Corpus Basilicarum Christianarum Romae (CBCR) I, pp. 14-39",
        "M. Armellini, Le chiese di Roma dal secolo IV al XIX (1891)",
        "A. Claridge, Rome: An Oxford Archaeological Guide (Via Nomentana / S. Costanza)",
        "LTUR I, Coemeterium Agnetis / Mausoleum Constantinae",
      ],
      districtTag: "Via Nomentana",
      audit: {
        passed: true,
        auditedBy: "critic-c09",
        vertexCount: 19030,
        triangleCount: 8926,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Verified Constantinian circular peristyle, bi-apsidal forcipe narthex, porphyry-banded ambulatory drum, 12-light clerestory & stepped dome, rear sarcophagus exedra, 29×29×19m bounds, y-grounding, vine ivy, and CBCR I / LTUR / Claridge citations.",
      },
    },
    build: buildSantaCostanza,
  },
  {
    meta: {
      id: "monument:rome:m1-s-stefano-rotondo",
      title: "Santo Stefano Rotondo",
      latinName: "Ecclesia Sancti Stephani in Coelio Monte",
      category: "monument",
      culture: "roman",
      eraSpan: [483, 2100],
      landmarkIds: ["m1-s-stefano-rotondo"],
      dimensionsM: [70.4, 57.8, 22],
      materials: ["Late Antique opus testaceum brick", "Tivoli travertine", "Grey granite & marble Ionic spolia", "Campanian kiln terracotta tiles", "Gilded bronze finial"],
      tinyGladeDetails: [
        "Concentric 3-ring Holy Sepulchre rotunda plan inscribed with 4 projecting Greek-cross brick chapels",
        "22-meter central drum pierced by 22 arched clerestory lights with Ionic colonnettes under a stepped terracotta dome and belfry lantern",
        "5-bay Rossellino granite-column entrance loggia with broad approach stairs and projecting 7th-century apse of SS. Primo e Feliciano",
        "Four sunlit open outer cloister-garden quadrants with stone pines, cypresses, climbing ivy, and bryophyte moss cushions",
      ],
      historicalSources: [
        "R. Krautheimer, Corpus Basilicarum Christianarum Romae (CBCR) IV, pp. 199-254",
        "Liber Pontificalis, Vita Simplicii (XLIX) & Vita Theodori (LXXV)",
        "M. Armellini, Le chiese di Roma dal secolo IV al XIX (1891)",
        "A. Claridge, Rome: An Oxford Archaeological Guide (Caelian Hill / S. Stefano Rotondo)",
      ],
      districtTag: "Caelian Hill (Mons Caelius)",
      audit: {
        passed: true,
        auditedBy: "critic-c09",
        vertexCount: 33592,
        triangleCount: 15864,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Verified concentric 3-ring Holy Sepulchre rotunda with 4 Greek-cross chapels, 22m 22-window central drum, Rossellino 5-bay granite loggia, 7th-c. apse of SS. Primo e Feliciano, 70.4×57.8×22m bounds, y-grounding, and CBCR IV / LP / Claridge citations.",
      },
    },
    build: buildSantoStefanoRotondo,
  },
  {
    meta: {
      id: "monument:rome:m1-s-gregorio-celio",
      title: "San Gregorio Magno al Celio",
      latinName: "Monasterium Sancti Andreae et Gregorii in Clivo Scauri",
      category: "monument",
      culture: "roman",
      eraSpan: [590, 2100],
      landmarkIds: ["m1-s-gregorio-celio"],
      dimensionsM: [69.3, 25.3, 20],
      materials: ["Roman opus testaceum brick", "Tivoli travertine ashlar", "Carrara & cipollino spolia columns", "Warm limewash intonaco plaster", "Campanian kiln terracotta tiles"],
      tinyGladeDetails: [
        "Terraced Caelian Hill brick substruction podium with recessed Clivus Scauri arches and grand axial travertine staircase",
        "Two-storey three-bay travertine entrance screen crowned by a classical pediment and gilded cross finial",
        "Sunlit quadriporticus monastic atrium with carved travertine cantharus fountain, limewash dormitory wings, oak maeniana balconies, and corner cypresses",
        "Three-aisled brick basilica with 8-bay clerestory, sagging 6-swatch kiln roofs, semicircular apse, flanking oratory chapels, and 3-tier bifora brick campanile",
      ],
      historicalSources: [
        "R. Krautheimer, Corpus Basilicarum Christianarum Romae (CBCR) I, pp. 319-322",
        "M. Armellini, Le chiese di Roma dal secolo IV al XIX (1891)",
        "Bede, Historia Ecclesiastica Gentis Anglorum I.23 (Mission of Augustine, 596 CE)",
        "R. Lanciani, Forma Urbis Romae (FUR tab. 35, Clivus Scauri)",
      ],
      districtTag: "Caelian Hill (Clivus Scauri)",
      audit: {
        passed: true,
        auditedBy: "critic-c09",
        vertexCount: 30306,
        triangleCount: 13820,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Upgraded 3-tier Romanesque brick campanile with 4-sided marble bifora mullion colonnettes; verified Clivus Scauri substruction podium, axial approach stairs, 2-storey travertine screen, cloister atrium with oak maeniana, 69.3×25.3×20m bounds, and CBCR I / Bede / Lanciani FUR tab. 35 citations.",
      },
    },
    build: buildSanGregorioCelio,
  },
];
