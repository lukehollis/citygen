// Tiny Glade Bespoke Rome Monument Blueprints — Shard m31 (Colosseum Valley & Velian Summit)
// Landmarks: Meta Sudans, Colossus of Nero (Sol), Arch of Constantine, Arch of Titus.

import { TG_ROMAN_PALETTE, TG_SURF, TgCityKit } from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { mix, shade, SURF, type Solid, type Surface } from "@/worlds/cities/engine/solids";

const PLAIN_SURF: Surface = { k: SURF.plain };

// 1. Meta Sudans (the sweating cone) — Flavian conical crossroads fountain before the Colosseum
function buildMetaSudans(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;
  const R = Math.max(2.6, Math.min(L, W) * 0.495);
  const totalH = Math.max(6, H);

  const trav = TG_ROMAN_PALETTE.travertine;
  const marble = ctx.marble;
  const brick = mix(ctx.brick, TG_ROMAN_PALETTE.opusBrick, 0.5);
  const water = TG_ROMAN_PALETTE.ceruleanWater;
  const foam = "#9cd0d6";
  const bronze = TG_ROMAN_PALETTE.agedBronze;
  const gilt = TG_ROMAN_PALETTE.giltBronze;

  // Two-step circular travertine crepidoma & paved crossroads apron
  const step1H = Math.min(0.42, totalH * 0.025);
  const step2H = Math.min(0.38, totalH * 0.022);
  k.cyl(0, 0, y, R, step1H, shade(trav, 0.94), 32, undefined, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  k.cyl(0, 0, y + step1H, R * 0.93, step2H, trav, 32, undefined, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  const apronY = y + step1H + step2H;

  // Four travertine boundary cippi marking the meeting of Regiones II, III, IV, X
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const bx = Math.cos(a) * R * 0.94;
    const bz = Math.sin(a) * R * 0.94;
    const br = Math.min(0.34, R * 0.036);
    k.cyl(bx, bz, y + step1H, br, 1.05, shade(trav, 0.96), 8, br * 0.82, TG_SURF.travertineAshlar, undefined, true);
    k.dome(bx, bz, y + step1H + 1.04, br * 0.82, 0.16, marble, 8, PLAIN_SURF, true);
  }

  // Circular basin parapet (labrum) with bullnose coping & cerulean pool with splash ripples
  const basinR = R * 0.85;
  const wallTh = Math.max(0.55, R * 0.085);
  const wallH = Math.min(1.45, totalH * 0.09);
  k.ring(0, 0, apronY, basinR, basinR, wallTh, wallH, marble, { seg: 36, surf: TG_SURF.grandAshlar, top: TG_SURF.marblePaving });
  k.ring(0, 0, apronY + wallH - 0.16, basinR + 0.18, basinR + 0.18, wallTh + 0.34, 0.22, shade(marble, 1.04), {
    seg: 36,
    surf: TG_SURF.travertineAshlar,
    top: TG_SURF.marblePaving,
  });

  const poolR = Math.max(1.2, basinR - wallTh + 0.08);
  const waterH = wallH * 0.72;
  const waterTop = apronY + waterH;
  k.cyl(0, 0, apronY, poolR, waterH, water, 32, undefined, PLAIN_SURF, PLAIN_SURF);
  for (const [frac, th] of [[0.47, 0.24], [0.63, 0.16]] as const) {
    k.ring(0, 0, waterTop, poolR * frac, poolR * frac, th, 0.04, foam, { seg: 28, surf: PLAIN_SURF, detail: true });
  }

  // Central cylindrical podium drum with catch-shelf cornice & 4 cardinal statuary niches (RIC II.1 Titus 184)
  const drumR = R * 0.33;
  const drumH = totalH * 0.22;
  const drumTop = apronY + drumH;
  k.cyl(0, 0, apronY, drumR * 1.12, waterH + 0.45, shade(trav, 0.95), 24, drumR * 1.06, TG_SURF.travertineAshlar);
  k.cyl(0, 0, apronY + waterH + 0.42, drumR, Math.max(0.8, drumH - waterH - 0.2), marble, 24, undefined, TG_SURF.grandAshlar);
  k.cyl(0, 0, drumTop - 0.22, drumR * 1.14, 0.34, shade(marble, 1.05), 24, drumR * 1.04, TG_SURF.travertineAshlar, TG_SURF.marblePaving);

  const nicheY = apronY + waterH + 0.55;
  const nicheH = Math.max(1.2, drumH - waterH - 0.95);
  const jetFallH = Math.max(0.5, drumTop - waterTop - 0.14);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const nu = ca * (drumR - 0.04);
    const nv = sa * (drumR - 0.04);
    k.box(nu, nv, nicheY, 0.36, Math.min(1.15, drumR * 0.34), nicheH, shade(trav, 0.62), undefined, undefined, a, true);
    for (const side of [-1, 1]) {
      const off = Math.min(0.68, drumR * 0.2);
      k.col(nu - sa * off * side + ca * 0.16, nv + ca * off * side + sa * 0.16, nicheY, Math.min(0.14, drumR * 0.042), nicheH, "corinthian", marble, undefined, true);
    }
    k.box(nu + ca * 0.14, nv + sa * 0.14, nicheY + nicheH, 0.44, Math.min(1.5, drumR * 0.44), 0.22, shade(marble, 1.03), undefined, undefined, a, true);
    k.statue(nu + ca * 0.18, nv + sa * 0.18, nicheY + 0.1, nicheH * 0.72, bronze, false, false);
    // Verdigris bronze spout & falling water curtain pouring vertically into the splash ripples
    k.box(ca * (drumR * 1.15), sa * (drumR * 1.15), drumTop - 0.18, 0.52, 0.16, 0.16, TG_ROMAN_PALETTE.verdigris, undefined, undefined, a, true);
    k.cyl(ca * (drumR * 1.28), sa * (drumR * 1.28), waterTop, 0.14, jetFallH, mix(water, foam, 0.55), 8, 0.07, PLAIN_SURF, PLAIN_SURF, true);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    k.cyl(Math.cos(a) * (drumR * 1.18), Math.sin(a) * (drumR * 1.18), waterTop, 0.11, jetFallH, mix(water, foam, 0.45), 6, 0.06, PLAIN_SURF, PLAIN_SURF, true);
  }

  // Tall sweating conical shaft (meta) in 3 entasis courses with marble collars & wet glistening sheen rings
  const coneBaseY = drumTop + 0.1;
  const coneH = Math.max(3.5, totalH * 0.66 - (apronY - y));
  const r0 = drumR * 0.84;
  const r1 = drumR * 0.62;
  const r2 = drumR * 0.34;
  const rTop = Math.max(0.42, drumR * 0.16);
  k.cyl(0, 0, coneBaseY, r0, coneH * 0.22, mix(marble, trav, 0.4), 24, r1, TG_SURF.grandAshlar);
  k.cyl(0, 0, coneBaseY + coneH * 0.22, r1, coneH * 0.52, brick, 24, r2, TG_SURF.opusTestaceum);
  k.cyl(0, 0, coneBaseY + coneH * 0.74, r2, coneH * 0.26, mix(brick, marble, 0.45), 20, rTop, TG_SURF.opusTestaceum);
  k.cyl(0, 0, coneBaseY + coneH * 0.21, r1 + 0.12, 0.24, marble, 24, r1 + 0.08, TG_SURF.travertineAshlar, undefined, true);
  k.cyl(0, 0, coneBaseY + coneH * 0.73, r2 + 0.1, 0.22, marble, 20, r2 + 0.06, TG_SURF.travertineAshlar, undefined, true);
  const rAt04 = r0 + (r1 - r0) * (0.04 / 0.22);
  const rAt20 = r0 + (r1 - r0) * (0.20 / 0.22);
  k.cyl(0, 0, coneBaseY + coneH * 0.04, rAt04 + 0.04, coneH * 0.16, mix(water, foam, 0.4), 20, rAt20 + 0.04, PLAIN_SURF, PLAIN_SURF, true);
  k.cyl(0, 0, coneBaseY + coneH * 0.34, r1 * 0.88 + 0.04, coneH * 0.14, mix(water, foam, 0.32), 20, r1 * 0.74 + 0.04, PLAIN_SURF, PLAIN_SURF, true);

  // Crowning gilt-bronze lotus calyx, pinecone finial (pomum), and vertical foaming water plume
  const apexY = coneBaseY + coneH;
  const capH = Math.max(0.8, y + totalH - apexY);
  k.cyl(0, 0, apexY, rTop * 1.12, capH * 0.24, bronze, 14, rTop * 1.38, PLAIN_SURF, PLAIN_SURF);
  k.dome(0, 0, apexY + capH * 0.22, rTop * 1.25, capH * 0.48, gilt, 14, PLAIN_SURF);
  k.cyl(0, 0, apexY + capH * 0.66, rTop * 0.34, capH * 0.34, foam, 8, rTop * 0.1, PLAIN_SURF, PLAIN_SURF, true);

  // Damp-rim bryophyte moss cushions & shaded Hedera ivy on the outer basin wall
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.35;
    k.mossCushions(Math.cos(a) * basinR * 0.96, Math.sin(a) * basinR * 0.96, apronY + wallH + 0.06, 0.6, 0.6, 2, 0.32);
  }
  k.climbingIvy(-basinR * 0.96, basinR * 0.28, apronY + 0.06, wallH * 0.85, Math.PI * 0.85);
  k.climbingIvy(basinR * 0.72, -basinR * 0.68, apronY + 0.06, wallH * 0.75, -Math.PI * 0.25);
  return k.out;
}

// 2. Colossus of Nero (later of Sol) — 35m bronze sun-god statue on Hadrian's 7m marble pedestal
function buildColossusOfNero(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;
  const base = Math.max(2.6, Math.min(L, W));
  const halfB = base * 0.5;
  const totalH = Math.max(12, H);

  const trav = TG_ROMAN_PALETTE.travertine;
  const marble = ctx.marble;
  const porphyry = TG_ROMAN_PALETTE.porphyry;
  const gilt = TG_ROMAN_PALETTE.giltBronze;
  const bronze = TG_ROMAN_PALETTE.agedBronze;
  const brightBronze = mix(gilt, bronze, 0.32);
  const mantleC = mix(bronze, TG_ROMAN_PALETTE.verdigris, 0.38);

  // Hadrianic stepped travertine crepidoma & brick-cored marble pedestal (moved by Decrianus, 128 CE)
  const pedH = totalH * 0.23;
  const stepH = pedH * 0.16;
  k.box(0, 0, y, base * 0.98, base * 0.98, stepH * 0.52, shade(trav, 0.93), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  k.box(0, 0, y + stepH * 0.52, base * 0.9, base * 0.9, stepH * 0.48, trav, TG_SURF.travertineAshlar, TG_SURF.marblePaving);

  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      const bu = su * base * 0.42;
      const bv = sv * base * 0.42;
      k.cyl(bu, bv, y + stepH * 0.52, base * 0.042, stepH * 0.95, bronze, 8, base * 0.055, PLAIN_SURF, PLAIN_SURF, true);
      k.dome(bu, bv, y + stepH * 1.44, base * 0.05, stepH * 0.22, gilt, 8, PLAIN_SURF, true);
    }
  }

  const dieY = y + stepH;
  const dieH = pedH * 0.72;
  const dieW = base * 0.72;
  k.box(0, 0, dieY, dieW + 0.34, dieW + 0.34, dieH * 0.12, shade(marble, 0.96), TG_SURF.grandAshlar);
  k.box(0, 0, dieY + dieH * 0.12, dieW, dieW, dieH * 0.88, marble, TG_SURF.grandAshlar);
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      k.col(su * dieW * 0.48, sv * dieW * 0.48, dieY + dieH * 0.12, Math.max(0.16, dieW * 0.055), dieH * 0.86, "corinthian", shade(marble, 1.03), undefined, true);
    }
    k.box(su * (dieW * 0.5 + 0.05), 0, dieY + dieH * 0.3, 0.12, dieW * 0.56, dieH * 0.52, porphyry, undefined, undefined, 0, true);
    k.box(su * (dieW * 0.5 + 0.08), 0, dieY + dieH * 0.36, 0.08, dieW * 0.44, dieH * 0.38, shade(marble, 0.92), undefined, undefined, 0, true);
    k.box(0, su * (dieW * 0.5 + 0.05), dieY + dieH * 0.3, dieW * 0.56, 0.12, dieH * 0.52, porphyry, undefined, undefined, 0, true);
    k.box(0, su * (dieW * 0.5 + 0.08), dieY + dieH * 0.36, dieW * 0.44, 0.08, dieH * 0.38, shade(marble, 0.92), undefined, undefined, 0, true);
  }

  const cornY = dieY + dieH;
  const cornH = pedH - stepH - dieH;
  k.box(0, 0, cornY, dieW + 0.64, dieW + 0.64, cornH * 0.58, shade(marble, 1.04), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  k.box(0, 0, cornY + cornH * 0.58, dieW * 0.86, dieW * 0.86, cornH * 0.42, shade(bronze, 0.85), undefined, undefined, 0, false);

  // Colossal Bronze Statue of Sol (Zenodorus; contrapposto stance facing +u, bounded inside +-halfB)
  const statY = y + pedH;
  const sH = Math.max(6, totalH - pedH);
  const sR = Math.min(halfB * 0.72, sH * 0.092);
  const legH = sH * 0.45;
  const hipV = sR * 0.4;

  // Contrapposto legs + draped verdigris-patinated bronze chlamys strut on left flank (+v)
  k.cyl(-sR * 0.06, hipV, statY, sR * 0.28, legH * 0.46, brightBronze, 10, sR * 0.24, PLAIN_SURF, PLAIN_SURF);
  k.cyl(-sR * 0.04, hipV, statY + legH * 0.45, sR * 0.27, legH * 0.55, brightBronze, 10, sR * 0.34, PLAIN_SURF, PLAIN_SURF);
  k.cyl(sR * 0.2, -hipV, statY, sR * 0.27, legH * 0.46, brightBronze, 10, sR * 0.23, PLAIN_SURF, PLAIN_SURF);
  k.cyl(sR * 0.1, -hipV, statY + legH * 0.45, sR * 0.26, legH * 0.55, brightBronze, 10, sR * 0.33, PLAIN_SURF, PLAIN_SURF);
  k.frustum(-sR * 0.18, hipV + sR * 0.38, statY, sR * 0.58, sR * 0.46, sH * 0.7, sR * 0.44, sR * 0.36, mantleC, undefined, 0, true);

  // Celestial globe & ship's steering rudder (gubernaculum) on right side (Severan Colosseum medallions)
  const globeV = -Math.min(halfB * 0.66, sR * 0.92);
  const globeR = Math.max(0.24, Math.min(sR * 0.44, halfB - Math.abs(globeV) - 0.15));
  k.dome(sR * 0.18, globeV, statY + globeR * 0.3, globeR, globeR * 1.15, gilt, 14, PLAIN_SURF, true);
  k.cyl(sR * 0.18, globeV, statY, globeR * 0.55, globeR * 0.45, bronze, 10, globeR * 0.75, PLAIN_SURF, PLAIN_SURF, true);
  k.cyl(sR * 0.2, globeV, statY + globeR * 1.1, sR * 0.085, sH * 0.47, bronze, 8, sR * 0.065, PLAIN_SURF, PLAIN_SURF, true);

  // Heroic torso, pectoral accents, rounded deltoids, rudder-gripping right arm & orb-bearing left arm
  const torsoY = statY + legH;
  const torsoH = sH * 0.31;
  k.cyl(0, 0, torsoY - sH * 0.02, sR * 0.64, torsoH * 0.24, brightBronze, 12, sR * 0.56, PLAIN_SURF, PLAIN_SURF);
  k.frustum(0, 0, torsoY + torsoH * 0.2, sR * 0.92, sR * 1.16, torsoH * 0.78, sR * 1.06, sR * 1.56, brightBronze, PLAIN_SURF);
  k.box(sR * 0.36, 0, torsoY + torsoH * 0.66, sR * 0.38, sR * 1.24, torsoH * 0.26, gilt, undefined, undefined, 0, true);
  const shoulderY = torsoY + torsoH * 0.86;
  for (const sv of [-1, 1]) {
    k.dome(0, sv * sR * 0.82, shoulderY - sR * 0.1, sR * 0.34, sR * 0.42, brightBronze, 10, PLAIN_SURF, true);
  }
  const armR = sR * 0.19;
  const rudderGripY = statY + globeR * 1.1 + sH * 0.4;
  k.cyl(sR * 0.12, globeV * 0.96, rudderGripY, armR, Math.max(0.5, shoulderY - rudderGripY), brightBronze, 8, armR * 1.1, PLAIN_SURF, PLAIN_SURF);
  const orbV = Math.min(halfB * 0.72, sR * 1.02);
  const orbR = Math.max(0.18, Math.min(sR * 0.32, halfB - orbV - 0.1));
  k.cyl(sR * 0.18, orbV, shoulderY - sH * 0.06, armR, sH * 0.14, brightBronze, 8, armR * 0.88, PLAIN_SURF, PLAIN_SURF);
  k.dome(sR * 0.24, orbV, shoulderY + sH * 0.07, orbR, orbR * 1.45, gilt, 12, PLAIN_SURF, true);

  // Monumental neck, bronze head, diadem fillet & iconic 7-ray gilt-bronze Radiate Solar Crown
  const neckY = torsoY + torsoH;
  const headBaseY = neckY + sH * 0.032;
  const headR = sR * 0.4;
  k.cyl(0, 0, neckY - sH * 0.01, sR * 0.28, sH * 0.05, brightBronze, 10, sR * 0.25, PLAIN_SURF, PLAIN_SURF);
  k.cyl(0, 0, headBaseY, headR * 0.94, sH * 0.062, gilt, 12, headR * 0.98, PLAIN_SURF, PLAIN_SURF);
  k.dome(0, 0, headBaseY + sH * 0.058, headR, sH * 0.04, brightBronze, 12, PLAIN_SURF);
  const crownY = headBaseY + sH * 0.068;
  k.ring(0, 0, crownY, headR * 1.08, headR * 1.08, headR * 0.18, sH * 0.018, gilt, { seg: 14, surf: PLAIN_SURF, detail: true });

  const maxRayLen = Math.max(0.5, Math.min(sH * 0.13, halfB * 0.92 - headR));
  const rayTopCap = Math.max(0.5, y + totalH - crownY);
  for (let i = 0; i < 7; i++) {
    const t = (i - 3) / 3;
    const ang = t * 1.18;
    const len = Math.min(maxRayLen, rayTopCap * (0.78 + (1 - Math.abs(t)) * 0.22));
    for (let s = 0; s < 3; s++) {
      const f = (s + 0.5) / 3;
      const dist = headR + len * f;
      const rv = Math.sin(ang) * dist;
      const ry = crownY + headR * 0.32 + Math.cos(ang) * dist;
      const taper = 1 - s * 0.26;
      const segW = Math.max(0.14, (len / 3) * (0.28 + Math.abs(Math.sin(ang)) * 0.72) * taper);
      const segH = Math.max(0.16, (len / 3) * (0.28 + Math.cos(ang) * 0.72) * taper);
      if (Math.abs(rv) + segW * 0.5 <= halfB * 0.96) {
        k.box(0, rv, Math.max(crownY, ry - segH * 0.5), 0.16 * taper, segW, segH, gilt, undefined, undefined, 0, true);
      }
    }
  }

  k.mossCushions(base * 0.36, -base * 0.34, y + stepH * 0.54, 0.55, 0.55, 3, 0.28);
  k.mossCushions(-base * 0.36, base * 0.34, y + stepH + 0.04, 0.5, 0.5, 3, 0.26);
  k.climbingIvy(-dieW * 0.5, dieW * 0.22, dieY + 0.08, dieH * 0.62, Math.PI);
  return k.out;
}

// 3. Arch of Constantine — Triple-bay polychrome spolia triumphal arch (315 CE)
function buildArchOfConstantine(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;
  const archL = Math.max(10, L * 0.96);
  const coreD = Math.max(2.4, W * 0.6);
  const totalH = Math.max(8, H);
  const bodyH = totalH * 0.64;
  const entH = totalH * 0.075;
  const atticH = Math.max(2, totalH - bodyH - entH);

  const marble = ctx.marble;
  const warmMarble = mix(marble, TG_ROMAN_PALETTE.travertineWarm, 0.22);
  const giallo = TG_ROMAN_PALETTE.gialloAntico;
  const porphyry = TG_ROMAN_PALETTE.porphyry;
  const trav = TG_ROMAN_PALETTE.travertine;
  const gilt = TG_ROMAN_PALETTE.giltBronze;
  const bronze = TG_ROMAN_PALETTE.agedBronze;

  // Via Triumphalis silex basalt roadway threshold grounded at y
  k.box(0, 0, y, archL * 0.94, W * 0.92, 0.12, TG_ROMAN_PALETTE.silexBasalt, undefined, TG_SURF.silexBasalt);

  // Triple-bay open marble arcades: grand central fornix + two flanking lateral fornices
  const centerW = archL * 0.42;
  const sideW = archL * 0.29;
  const sideU = archL * 0.355;
  const mainAw = archL * 0.25;
  const mainAh = bodyH * 0.54;
  const sideH = bodyH * 0.62;
  const sideAw = archL * 0.135;
  const sideAh = sideH * 0.54;

  k.arcade(0, 0, y, centerW, coreD, bodyH, 1, mainAw, mainAh, marble, 0, TG_SURF.grandAshlar);
  for (const su of [-1, 1]) {
    k.arcade(su * sideU, 0, y, sideW, coreD, sideH, 1, sideAw, sideAh, marble, 0, TG_SURF.grandAshlar);
    k.box(su * sideU, 0, y + sideH, sideW, coreD, bodyH - sideH, warmMarble, TG_SURF.grandAshlar);
  }

  // Pier base socles & arch springing impost cornices
  const pierCenters = [-archL * 0.461, -archL * 0.206, archL * 0.206, archL * 0.461];
  const pierWidths = [archL * 0.078, archL * 0.16, archL * 0.16, archL * 0.078];
  for (let i = 0; i < 4; i++) {
    k.box(pierCenters[i], 0, y, pierWidths[i] + 0.18, coreD + 0.24, 0.65, shade(trav, 0.96), TG_SURF.travertineAshlar);
    k.box(pierCenters[i], 0, y + sideAh - 0.15, pierWidths[i] + 0.24, coreD + 0.22, 0.32, shade(marble, 1.04), undefined, undefined, 0, true);
  }
  for (const su of [-1, 1]) {
    k.box(su * archL * 0.206, 0, y + mainAh - 0.18, archL * 0.165, coreD + 0.28, 0.38, shade(marble, 1.04), undefined, undefined, 0, true);
  }

  // North & south spolia reliefs: Constantinian frieze, 8 Hadrianic hunting tondi in porphyry, keystones & Victories
  const faceV = coreD * 0.5 + 0.08;
  const tondoR = Math.min(0.95, archL * 0.036);
  const tondoY = y + sideH + (bodyH - sideH) * 0.56;
  for (const sv of [-1, 1]) {
    k.box(0, sv * faceV, y + mainAh + mainAw * 0.5 - 0.1, 0.72, 0.22, 1.05, shade(marble, 1.05), undefined, undefined, 0, true);
    for (const su of [-1, 1]) {
      k.box(su * (mainAw * 0.36), sv * faceV, y + mainAh + mainAw * 0.26, 1.25, 0.16, 1.25, shade(warmMarble, 0.94), undefined, undefined, 0, true);
      k.box(su * sideU, sv * faceV, y + sideH + 0.18, sideW * 0.86, 0.18, 0.96, shade(warmMarble, 0.91), undefined, undefined, 0, true);
      k.box(su * sideU, sv * (faceV - 0.01), tondoY - tondoR * 0.98, sideW * 0.78, 0.12, tondoR * 1.98, porphyry, undefined, undefined, 0, true);
      for (const du of [-1, 1]) {
        const tu = su * sideU + du * archL * 0.047;
        k.box(tu, sv * (faceV + 0.06), tondoY - tondoR * 0.82, tondoR * 1.62, 0.14, tondoR * 1.62, shade(marble, 1.02), undefined, undefined, 0, true);
        k.box(tu, sv * (faceV + 0.11), tondoY - tondoR * 0.56, tondoR * 1.08, 0.08, tondoR * 1.08, shade(warmMarble, 0.93), undefined, undefined, 0, true);
      }
    }
  }

  // Eight freestanding Giallo Antico fluted Corinthian columns on pedestals + resaulting entablature blocks
  const colV = W * 0.39;
  const pedBoxD = Math.min(1.42, (W * 0.5 - colV) * 1.95);
  const colPedH = bodyH * 0.25;
  const colShaftH = Math.max(2, bodyH - colPedH - 0.35);
  const colR = Math.min(0.46, pedBoxD * 0.31);
  for (const sv of [-1, 1]) {
    for (const cu of pierCenters) {
      k.box(cu, sv * colV, y, pedBoxD * 1.08, pedBoxD, colPedH, shade(marble, 0.96), TG_SURF.grandAshlar);
      k.box(cu, sv * colV, y + colPedH - 0.24, pedBoxD * 1.18, pedBoxD * 1.06, 0.24, shade(marble, 1.04), undefined, undefined, 0, true);
      k.col(cu, sv * colV, y + colPedH, colR, colShaftH, "corinthian", giallo);
      k.box(cu, sv * colV, y + bodyH - 0.2, pedBoxD * 1.24, pedBoxD * 1.08, entH + 0.2, shade(marble, 1.03), TG_SURF.grandAshlar);
    }
  }

  // Main continuous entablature & sculpted attic (CIL VI 1139, 8 Aurelian reliefs, 2 Trajanic ends, 8 Dacian captives)
  k.box(0, 0, y + bodyH, archL, coreD + 0.42, entH * 0.58, marble, TG_SURF.grandAshlar);
  k.box(0, 0, y + bodyH + entH * 0.58, L, W * 0.96, entH * 0.42, shade(marble, 1.05), TG_SURF.travertineAshlar, TG_SURF.marblePaving);

  const atticY = y + bodyH + entH;
  k.box(0, 0, atticY, archL, coreD, atticH - 0.48, warmMarble, TG_SURF.grandAshlar);
  k.box(0, 0, y + totalH - 0.48, archL + 0.65, coreD + 0.72, 0.48, shade(marble, 1.05), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  for (const sv of [-1, 1]) {
    k.box(0, sv * (coreD * 0.5 + 0.08), atticY + atticH * 0.14, centerW * 0.88, 0.2, atticH * 0.68, shade(marble, 1.04), undefined, undefined, 0, true);
    k.box(0, sv * (coreD * 0.5 + 0.14), atticY + atticH * 0.21, centerW * 0.78, 0.12, atticH * 0.54, "#dfd4be", undefined, undefined, 0, true);
    for (const su of [-1, 1]) {
      for (const du of [-1, 1]) {
        k.box(su * sideU + du * archL * 0.052, sv * (coreD * 0.5 + 0.08), atticY + atticH * 0.15, archL * 0.082, 0.18, atticH * 0.62, shade(warmMarble, 0.92), undefined, undefined, 0, true);
      }
    }
    for (const cu of pierCenters) {
      k.box(cu, sv * colV, atticY, pedBoxD * 0.86, pedBoxD * 0.84, atticH * 0.22, shade(marble, 0.97), TG_SURF.travertineAshlar, undefined, 0, true);
      k.statue(cu, sv * colV, atticY + atticH * 0.22, atticH * 0.74, shade(warmMarble, 0.96), false, false);
    }
  }
  for (const su of [-1, 1]) {
    k.box(su * (archL * 0.5 + 0.06), 0, atticY + atticH * 0.18, 0.14, coreD * 0.76, atticH * 0.58, shade(warmMarble, 0.91), undefined, undefined, 0, true);
  }

  // Gilt-bronze imperial quadriga facing +v along Via Triumphalis, flanked by bronze trophies + moss & ivy
  const roofY = y + totalH;
  k.quadriga(0, 0, roofY, Math.min(4.2, W * 0.58, archL * 0.18), Math.PI / 2, gilt);
  for (const su of [-1, 1]) {
    k.statue(su * archL * 0.35, 0, roofY, Math.min(3.2, totalH * 0.15), bronze, false, true);
  }
  k.mossCushions(-archL * 0.46, coreD * 0.42, y + 0.68, 0.9, 0.5, 3, 0.34);
  k.mossCushions(archL * 0.46, -coreD * 0.42, y + 0.68, 0.9, 0.5, 3, 0.34);
  k.climbingIvy(-archL * 0.475, -coreD * 0.5 + 0.04, y + 0.16, bodyH * 0.36, -Math.PI / 2);
  return k.out;
}

// 4. Arch of Titus — Single-bay Pentelic marble arch on the Summa Sacra Via (c. 82 CE)
function buildArchOfTitus(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;
  const archL = Math.max(6, L * 0.92);
  const coreD = Math.max(2.0, W * 0.72);
  const totalH = Math.max(7, H);
  const bodyH = totalH * 0.6;
  const entH = totalH * 0.105;
  const atticH = Math.max(1.8, totalH - bodyH - entH);

  // Golden-ivory Pentelic marble + Tivoli travertine plinths + Summa Sacra Via silex basalt threshold
  const pentelic = mix(ctx.marble, TG_ROMAN_PALETTE.travertineWarm, 0.26);
  const ivoryLight = shade(pentelic, 1.04);
  const trav = TG_ROMAN_PALETTE.travertine;
  const gilt = TG_ROMAN_PALETTE.giltBronze;
  const bronze = TG_ROMAN_PALETTE.agedBronze;

  k.box(0, 0, y, archL * 0.92, W * 0.94, 0.12, TG_ROMAN_PALETTE.silexBasalt, undefined, TG_SURF.silexBasalt);

  const aw = archL * 0.41;
  const ah = bodyH * 0.56;
  k.arcade(0, 0, y, archL, coreD, bodyH, 1, aw, ah, pentelic, 0, TG_SURF.grandAshlar);

  const pierW = (archL - aw) * 0.5;
  const pierCenterU = aw * 0.5 + pierW * 0.5;
  for (const su of [-1, 1]) {
    k.box(su * pierCenterU, 0, y, pierW + 0.18, coreD + 0.26, 0.82, shade(trav, 0.96), TG_SURF.travertineAshlar);
    k.box(su * pierCenterU, 0, y + ah - 0.14, pierW + 0.28, coreD + 0.3, 0.32, ivoryLight, undefined, undefined, 0, true);
  }

  // Interior passageway triumphal reliefs: Spoils of Jerusalem with golden Menorah (-u) & Triumph of Titus (+u)
  const relY = y + bodyH * 0.2;
  const relH = bodyH * 0.31;
  const relD = coreD * 0.74;
  for (const su of [-1, 1]) {
    const ju = su * (aw * 0.5 - 0.05);
    k.box(ju, 0, relY, 0.12, relD + 0.28, relH + 0.24, ivoryLight, undefined, undefined, 0, true);
    k.box(ju - su * 0.04, 0, relY + 0.12, 0.08, relD, relH, shade(pentelic, 0.91), undefined, undefined, 0, true);
  }
  const menorahU = -aw * 0.5 + 0.11;
  k.box(menorahU, 0, relY + relH * 0.24, 0.06, 0.12, relH * 0.56, gilt, undefined, undefined, 0, true);
  k.box(menorahU, 0, relY + relH * 0.52, 0.06, 0.72, 0.1, gilt, undefined, undefined, 0, true);
  for (const bv of [-0.33, -0.22, -0.11, 0.11, 0.22, 0.33]) {
    k.box(menorahU, bv, relY + relH * 0.56, 0.06, 0.06, relH * 0.24, gilt, undefined, undefined, 0, true);
  }

  // Eight engaged Composite half-columns (earliest in Rome) framing recessed blind aedicula windows
  const colV = coreD * 0.5;
  const colR = Math.min(0.32, (W * 0.5 - colV) * 0.72);
  const colPedH = bodyH * 0.2;
  const colH = Math.max(1.8, bodyH - colPedH - 0.12);
  const colUs = [-archL * 0.465, -archL * 0.245, archL * 0.245, archL * 0.465];
  for (const sv of [-1, 1]) {
    k.box(0, sv * (coreD * 0.5 + 0.08), y + ah + aw * 0.5 - 0.14, 0.58, 0.22, 0.88, ivoryLight, undefined, undefined, 0, true);
    for (const su of [-1, 1]) {
      k.box(su * (aw * 0.36), sv * (coreD * 0.5 + 0.06), y + ah + aw * 0.26, 0.96, 0.14, 0.96, shade(pentelic, 0.94), undefined, undefined, 0, true);
      const winU = su * archL * 0.355;
      const winY = y + bodyH * 0.34;
      const winH = bodyH * 0.38;
      k.box(winU, sv * (coreD * 0.5 + 0.04), winY, pierW * 0.42, 0.14, winH, shade(trav, 0.66), undefined, undefined, 0, true);
      k.box(winU, sv * (coreD * 0.5 + 0.08), winY - 0.14, pierW * 0.52, 0.24, 0.18, ivoryLight, undefined, undefined, 0, true);
      k.box(winU, sv * (coreD * 0.5 + 0.09), winY + winH, pierW * 0.54, 0.28, 0.24, ivoryLight, undefined, undefined, 0, true);
    }
    for (const cu of colUs) {
      k.box(cu, sv * colV, y, colR * 2.8, colR * 2.4, colPedH, shade(pentelic, 0.96), TG_SURF.travertineAshlar);
      k.col(cu, sv * colV, y + colPedH, colR, colH, "composite", pentelic);
    }
  }

  // Continuous 3-tier entablature, tall attic with CIL VI 945 DIVO TITO inscription & crowning quadriga
  k.box(0, 0, y + bodyH, archL + 0.24, coreD + 0.4, entH * 0.36, pentelic, TG_SURF.grandAshlar);
  k.box(0, 0, y + bodyH + entH * 0.36, archL + 0.34, coreD + 0.48, entH * 0.32, shade(pentelic, 0.93), TG_SURF.grandAshlar, undefined, 0, false);
  k.box(0, 0, y + bodyH + entH * 0.68, L, W * 0.98, entH * 0.32, ivoryLight, TG_SURF.travertineAshlar, TG_SURF.marblePaving);

  const atticY = y + bodyH + entH;
  k.box(0, 0, atticY, archL, coreD * 1.02, atticH - 0.42, pentelic, TG_SURF.grandAshlar);
  k.box(0, 0, y + totalH - 0.42, archL + 0.52, coreD + 0.66, 0.42, ivoryLight, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  for (const sv of [-1, 1]) {
    k.box(0, sv * (coreD * 0.51 + 0.07), atticY + atticH * 0.14, aw * 1.12, 0.18, atticH * 0.64, ivoryLight, undefined, undefined, 0, true);
    k.box(0, sv * (coreD * 0.51 + 0.12), atticY + atticH * 0.21, aw * 0.96, 0.1, atticH * 0.5, "#e2d6bc", undefined, undefined, 0, true);
    for (const su of [-1, 1]) {
      k.box(su * pierCenterU, sv * (coreD * 0.51 + 0.06), atticY + atticH * 0.18, pierW * 0.64, 0.14, atticH * 0.56, shade(pentelic, 0.94), undefined, undefined, 0, true);
    }
  }

  const roofY = y + totalH;
  k.quadriga(0, 0, roofY, Math.min(3.0, W * 0.64, archL * 0.24), Math.PI / 2, gilt);
  for (const su of [-1, 1]) {
    k.cyl(su * pierCenterU, 0, roofY, 0.14, 1.9, bronze, 6, 0.08, PLAIN_SURF, PLAIN_SURF, true);
    k.dome(su * pierCenterU, 0, roofY + 1.85, 0.24, 0.34, gilt, 8, PLAIN_SURF, true);
  }
  k.mossCushions(-pierCenterU, coreD * 0.4, y + 0.84, 0.7, 0.4, 3, 0.28);
  k.mossCushions(pierCenterU, -coreD * 0.4, y + 0.84, 0.7, 0.4, 3, 0.28);
  k.climbingIvy(archL * 0.5 - 0.04, -coreD * 0.18, y + 0.16, bodyH * 0.38, 0);
  return k.out;
}

export const MONUMENT_SHARD_M31: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a3-meta-sudans",
      title: "Meta Sudans (the sweating cone)",
      latinName: "Meta Sudans",
      category: "monument",
      culture: "roman",
      eraSpan: [90, 1936],
      landmarkIds: ["a3-meta-sudans"],
      dimensionsM: [21, 21, 17],
      materials: ["Opus testaceum brick core", "Carrara marble revetment", "Tivoli travertine basin", "Gilt & verdigris bronze"],
      tinyGladeDetails: [
        "Two-step circular travertine crepidoma with 4 Augustan regio boundary cippi",
        "Cerulean water basin with concentric whitewater splash ripples & 8 falling water jets",
        "Four cardinal drum statuary niches with Corinthian colonnettes & verdigris bronze spouts",
        "Three-tier entasis sweating cone crowned by gilt-bronze calyx & pinecone pomum, plus rim moss & ivy",
      ],
      historicalSources: [
        "C. Panella, Meta Sudans I: Un'area sacra in Palatio e la valle del Colosseo prima e dopo Nerone (1996)",
        "Platner & Ashby, A Topographical Dictionary of Ancient Rome (1929), s.v. Meta Sudans",
        "LTUR III (1996), s.v. Meta Sudans (C. Panella); Lanciani FUR pl. 29; RIC II.1 Titus 184",
        "A. Claridge, Rome: An Oxford Archaeological Guide (2010), Colosseum Valley",
      ],
      districtTag: "Colosseum Valley",
      audit: {
        passed: true,
        auditedBy: "critic-c06",
        vertexCount: 10306,
        triangleCount: 4818,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Conformal sweating-cone water sheen collars fixed to hug tapered shafts; grounded at y with 4 regio cippi, 8 water jets, 4 cardinal Corinthian niches, gilt pinecone finial, rim moss & ivy.",
      },
    },
    build: buildMetaSudans,
  },
  {
    meta: {
      id: "monument:rome:a3-colossus",
      title: "Colossus of Nero (later of Sol)",
      latinName: "Colossus Neronis / Colossus Solis",
      category: "monument",
      culture: "roman",
      eraSpan: [128, 1933],
      landmarkIds: ["a3-colossus"],
      dimensionsM: [7, 7, 37],
      materials: ["Gilded & patinated Zenodorus bronze", "Hadrianic marble-clad pedestal", "Imperial porphyry", "Tivoli travertine"],
      tinyGladeDetails: [
        "Stepped Hadrianic marble pedestal with corner Corinthian pilasters, porphyry plaques & 4 votive braziers",
        "Heroic contrapposto bronze Sol with verdigris-patinated chlamys mantle strut",
        "Gilded celestial globe & ship's steering rudder (gubernaculum) per Severan Colosseum medallions",
        "Solar orb in left hand, 7-ray tapered gilt-bronze radiate solar crown, base moss cushions & climbing ivy",
      ],
      historicalSources: [
        "Suetonius, Nero 31.1 & Vespasian 18; Pliny the Elder, Naturalis Historia 34.45-46",
        "Historia Augusta, Hadrian 19.12-13 (moved upright by Decrianus in 128 CE)",
        "Platner & Ashby, A Topographical Dictionary of Ancient Rome (1929), s.v. Colossus Neronis",
        "LTUR I (1993), s.v. Colossus: Nero (C. Lega); Claridge, Rome (2010), p. 308",
      ],
      districtTag: "Colosseum Valley",
      audit: {
        passed: true,
        auditedBy: "critic-c06",
        vertexCount: 5537,
        triangleCount: 2619,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Upgraded 7-ray solar crown to crisp 3-step tapered sun-rays bounded strictly within 7x7m pedestal footprint; verified contrapposto stance, rudder/globe & Hadrianic pedestal.",
      },
    },
    build: buildColossusOfNero,
  },
  {
    meta: {
      id: "monument:rome:a3-arch-constantine",
      title: "Arch of Constantine",
      latinName: "Arcus Constantini",
      category: "monument",
      culture: "roman",
      eraSpan: [315, 2100],
      landmarkIds: ["a3-arch-constantine"],
      dimensionsM: [25.9, 7.4, 21],
      materials: ["Carrara & Proconnesian marble", "Numidian Giallo Antico columns", "Imperial red porphyry", "Gilt & aged bronze"],
      tinyGladeDetails: [
        "Triple-bay open marble arcades over a silex basalt Via Triumphalis threshold",
        "Eight freestanding Giallo Antico Corinthian columns on sculpted pedestals with resaulting entablatures",
        "Eight Hadrianic hunting tondi set in imperial red porphyry above the Constantinian narrative frieze",
        "Eight Trajanic Dacian captive statues, CIL VI 1139 tablet, gilt quadriga, base moss & shaded ivy",
      ],
      historicalSources: [
        "Platner & Ashby, A Topographical Dictionary of Ancient Rome (1929), s.v. Arcus Constantini",
        "LTUR I (1993), s.v. Arcus Constantini (A. Melucco Vaccaro); Lanciani FUR pl. 29",
        "CIL VI 1139 (315 CE dedicatory inscription); Claridge, Rome (2010), pp. 308-312",
        "H.P. L'Orange & A. von Gerkan, Der spätantike Bildschmuck des Konstantinsbogens (1939)",
      ],
      districtTag: "Colosseum Valley",
      audit: {
        passed: true,
        auditedBy: "critic-c06",
        vertexCount: 7594,
        triangleCount: 3636,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Relocated climbing ivy off side-arch jamb onto solid outer pier; verified flush triple-bay arcades, 8 Giallo Antico columns, 8 porphyry tondi, 8 Dacian captives & quadriga.",
      },
    },
    build: buildArchOfConstantine,
  },
  {
    meta: {
      id: "monument:rome:a3-arch-titus",
      title: "Arch of Titus",
      latinName: "Arcus Titi (in Summa Sacra Via)",
      category: "monument",
      culture: "roman",
      eraSpan: [82, 2100],
      landmarkIds: ["a3-arch-titus"],
      dimensionsM: [13.5, 4.75, 15.4],
      materials: ["Warm Pentelic marble", "Tivoli travertine plinths", "Silex basalt Sacra Via paving", "Gilt & aged bronze"],
      tinyGladeDetails: [
        "Single soaring Pentelic marble fornix with scrolled keystone & Winged Victory spandrels",
        "Interior passageway relief panels depicting the golden seven-branched Temple Menorah & Triumph of Titus",
        "Eight engaged fluted Composite half-columns framing recessed blind aedicula window niches",
        "Tall attic with CIL VI 945 DIVO TITO inscription, gilt quadriga, aquila standards, moss & east-flank ivy",
      ],
      historicalSources: [
        "Platner & Ashby, A Topographical Dictionary of Ancient Rome (1929), s.v. Arcus Titi",
        "R. Lanciani, The Ruins and Excavations of Ancient Rome (1897), pp. 199-202 & FUR pl. 29",
        "LTUR I (1993), s.v. Arcus Titi (in Summa Sacra Via) (J. Arce); CIL VI 945",
        "Claridge, Rome: An Oxford Archaeological Guide (2010), pp. 121-123",
      ],
      districtTag: "Summa Sacra Via",
      audit: {
        passed: true,
        auditedBy: "critic-c06",
        vertexCount: 4745,
        triangleCount: 2299,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Upgraded interior spoils relief to authentic 7-branched golden Menorah and aligned east-flank ivy flush to exterior Pentelic ashlar; verified CIL VI 945 attic & Composite order.",
      },
    },
    build: buildArchOfTitus,
  },
];
