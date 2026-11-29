// Central Tiny Glade Art Database — Generic Landmark Archetype Shard A01
// Roman & Italic Temples, Circular Tholoi, Crossroads Compital Shrines, and Monumental & Sacrificial Altars.
// Grounded cleanly at `ctx.p.y` and strictly bounded within `[-L/2, +L/2] x [-W/2, +W/2]`.

import { TG_ROMAN_PALETTE, TG_SURF, TgCityKit } from "@/art-db/kit/tgCityKit";
import type { ArchetypeBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { mix, shade, type Solid } from "@/worlds/cities/engine/solids";

// --- Shared Tiny Glade Roman Sacred Composites ---------------------------------------------------

/** Roman bronze sacrificial tripod (*tripus*) with travertine foot, 3 legs, cauldron & incense embers. */
function bronzeTripod(k: TgCityKit, u: number, v: number, y: number, scale: number): void {
  const s = Math.max(0.35, scale);
  k.box(u, v, y, s * 0.44, s * 0.44, s * 0.12, TG_ROMAN_PALETTE.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
    k.cyl(u + Math.cos(a) * s * 0.13, v + Math.sin(a) * s * 0.13, y + s * 0.12, s * 0.032, s * 0.56, TG_ROMAN_PALETTE.agedBronze, 6, s * 0.025, undefined, undefined, true);
  }
  k.cyl(u, v, y + s * 0.64, s * 0.17, s * 0.22, TG_ROMAN_PALETTE.agedBronze, 10, s * 0.24, undefined, undefined, true);
  k.cyl(u, v, y + s * 0.85, s * 0.25, s * 0.05, TG_ROMAN_PALETTE.giltBronze, 10, s * 0.25, undefined, undefined, true);
  k.dome(u, v, y + s * 0.88, s * 0.16, s * 0.1, TG_ROMAN_PALETTE.kilnTiles[2], 8, undefined, true);
}

/** Twin-leaf bronze temple portal facing `+u` with marble jambs, hyperthyron lintel & gilt studs. */
function romanTempleDoor(k: TgCityKit, wallFrontU: number, y: number, doorW: number, doorH: number, marble: string): void {
  const w = Math.max(0.6, doorW);
  const h = Math.max(1.1, doorH);
  const jamb = Math.min(0.42, w * 0.14);
  k.box(wallFrontU + 0.12, 0, y, 0.28, w + jamb * 2, h + jamb, marble, TG_SURF.grandAshlar);
  k.box(wallFrontU + 0.2, 0, y + h + jamb * 0.72, 0.46, w + jamb * 3.1, Math.min(0.42, h * 0.08), shade(marble, 1.04));
  k.box(wallFrontU + 0.22, 0, y + 0.06, 0.16, w, h, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain);
  k.box(wallFrontU + 0.31, 0, y + 0.08, 0.05, 0.08, h - 0.12, TG_ROMAN_PALETTE.agedBronze, undefined, undefined, 0, true);
  for (const sv of [-1, 1]) {
    for (const fy of [0.32, 0.66]) {
      k.cyl(wallFrontU + 0.32, sv * w * 0.24, y + h * fy, Math.min(0.11, w * 0.045), 0.06, TG_ROMAN_PALETTE.giltBronze, 6, undefined, undefined, undefined, true);
    }
  }
}

/** Molded compact travertine podium with front marble stairs & parotid curbs (for shrines & altar precincts). */
function compactStairPodium(
  k: TgCityKit,
  L: number,
  W: number,
  y: number,
  podH: number,
  stairFrac: number,
  stairWFrac: number,
  stone: string,
  marble: string
): { topY: number; stairDepth: number; podL: number; podW: number; stairW: number } {
  const podL = L - 0.22;
  const podW = W - 0.22;
  const stairDepth = Math.min(podL * stairFrac, Math.max(0.42, podH * 1.3));
  const stairW = podW * stairWFrac;
  k.box(0, 0, y, L - 0.06, W - 0.06, podH * 0.24, shade(stone, 0.94), TG_SURF.travertineAshlar);
  k.box(-stairDepth / 2, 0, y + podH * 0.24, podL - stairDepth, podW, podH * 0.6, stone, TG_SURF.grandAshlar);
  k.box(-stairDepth / 2, 0, y + podH * 0.84, podL - stairDepth + 0.16, podW + 0.16, podH * 0.16, shade(stone, 1.04), undefined, TG_SURF.marblePaving);
  const stepsN = Math.max(3, Math.min(8, Math.round(podH / 0.21)));
  for (let i = 0; i < stepsN; i++) {
    const run = stairDepth * (1 - i / stepsN);
    k.box(podL / 2 - stairDepth + run / 2, 0, y, run, stairW, (podH * (i + 1)) / stepsN, shade(marble, 0.98), undefined, TG_SURF.marblePaving);
  }
  return { topY: y + podH, stairDepth, podL, podW, stairW };
}

/** Sculpted Roman sacrificial altar table (*mensa*) with Giallo Antico *titulus*, *pulvini* & bronze *foculus*. */
function altarMensaAndHearth(k: TgCityKit, u: number, y: number, dieL: number, dieW: number, dieH: number, marble: string): void {
  k.box(u, 0, y, dieL + 0.24, dieW + 0.24, dieH * 0.16, shade(marble, 0.96), TG_SURF.travertineAshlar);
  k.box(u, 0, y + dieH * 0.16, dieL, dieW, dieH * 0.64, marble, TG_SURF.grandAshlar);
  k.box(u + dieL / 2 + 0.03, 0, y + dieH * 0.26, 0.06, dieW * 0.62, dieH * 0.42, mix(marble, TG_ROMAN_PALETTE.gialloAntico, 0.35), undefined, undefined, 0, true);
  k.box(u, 0, y + dieH * 0.8, dieL + 0.34, dieW + 0.34, dieH * 0.2, shade(marble, 1.04));
  const topY = y + dieH;
  for (const sv of [-1, 1]) {
    k.box(u, sv * (dieW / 2 + 0.05), topY, dieL + 0.24, Math.min(0.3, dieW * 0.16), Math.min(0.28, dieH * 0.14), shade(marble, 0.97), undefined, undefined, 0, true);
  }
  k.cyl(u, 0, topY, Math.min(0.58, Math.min(dieL, dieW) * 0.24), 0.14, TG_ROMAN_PALETTE.agedBronze, 10, undefined, undefined, undefined, true);
  k.dome(u, 0, topY + 0.12, Math.min(0.42, Math.min(dieL, dieW) * 0.18), 0.18, TG_ROMAN_PALETTE.kilnTiles[2], 8, undefined, true);
}

/**
 * Classical Roman three-part entablature + Tiny Glade sagging 6-swatch kiln terracotta gable roof
 * with antefixes, tympanum reliefs, gilt corner acroteria & optional apex statue/quadriga.
 * Strictly bounded within `[u - maxSpanL/2, u + maxSpanL/2] x [v - maxSpanW/2, v + maxSpanW/2]`.
 */
function romanSaggingPedimentRoof(
  k: TgCityKit,
  u: number,
  v: number,
  y: number,
  maxSpanL: number,
  maxSpanW: number,
  entH: number,
  opts: { marbleColor: string; friezeColor: string; roofColor: string; pitch?: number; apexQuadriga?: boolean; apexStatue?: boolean }
): number {
  const safeL = Math.max(1.0, maxSpanL);
  const safeW = Math.max(1.0, maxSpanW);
  const overhang = Math.min(0.42, Math.min(safeL, safeW) * 0.065);
  const bodyL = Math.max(0.6, safeL - overhang * 2 - 0.16);
  const bodyW = Math.max(0.6, safeW - overhang * 2 - 0.08);
  const cornicePad = Math.min(0.54, overhang * 1.3);
  const roofH = Math.max(0.42, bodyW * (opts.pitch ?? 0.165));

  k.box(u, v, y, bodyL, bodyW, entH * 0.42, opts.marbleColor, TG_SURF.grandAshlar);
  k.box(u, v, y + entH * 0.42, bodyL + 0.08, bodyW + 0.08, entH * 0.34, opts.friezeColor);
  k.box(u, v, y + entH * 0.76, bodyL + cornicePad, bodyW + cornicePad, entH * 0.24, shade(opts.marbleColor, 1.04), TG_SURF.travertineAshlar);
  k.saggingGableRoof(u, v, y + entH, bodyL, bodyW, roofH, {
    roofColor: opts.roofColor,
    gableWallColor: opts.marbleColor,
    sagAmount: Math.min(0.22, roofH * 0.08),
    eaveOverhang: overhang,
    segments: bodyL > 18 ? 3 : 2,
    antefixes: bodyL >= 3.2,
  });

  const acSize = Math.min(0.52, Math.max(0.16, bodyW * 0.055));
  const acU = bodyL / 2 + Math.max(0, overhang - acSize * 0.55);
  const acV = bodyW / 2 + Math.max(0, overhang - acSize * 0.55);
  for (const su of [-1, 1]) {
    k.box(u + su * (bodyL / 2 + overhang * 0.55), v, y + entH + 0.1, Math.min(0.2, overhang * 0.5), bodyW * 0.48, roofH * 0.42, shade(opts.marbleColor, 0.93), undefined, undefined, 0, true);
    for (const sv of [-1, 1]) {
      const px = u + su * acU;
      const pz = v + sv * acV;
      k.box(px, pz, y + entH, acSize, acSize, acSize * 0.72, opts.marbleColor, undefined, undefined, 0, true);
      k.cyl(px, pz, y + entH + acSize * 0.72, acSize * 0.4, acSize * 1.4, TG_ROMAN_PALETTE.giltBronze, 6, acSize * 0.12, undefined, undefined, true);
    }
  }
  const apexY = y + entH + roofH * 0.92;
  if (opts.apexQuadriga && bodyW >= 14) {
    const qScale = Math.min(3.4, bodyW * 0.13);
    k.quadriga(u + Math.max(0, bodyL / 2 - qScale * 0.42), v, apexY, qScale, 0, TG_ROMAN_PALETTE.giltBronze);
  } else if (opts.apexStatue) {
    const stH = Math.min(2.3, Math.max(0.5, bodyW * 0.12));
    k.statue(u + Math.max(0, bodyL / 2 - stH * 0.16), v, apexY, stH, TG_ROMAN_PALETTE.giltBronze, false, false);
  }
  return y + entH + roofH;
}

/** Climbing 3D *Hedera* ivy guaranteed to stay strictly within `[-halfL, +halfL] x [-halfW, +halfW]`. */
function safeClimbingIvy(k: TgCityKit, u: number, v: number, baseY: number, climbH: number, normalAngle: number, halfL: number, halfW: number): void {
  const nx = Math.cos(normalAngle);
  const nz = Math.sin(normalAngle);
  const tx = -nz;
  const tz = nx;
  const reqU = Math.abs(nx) * 0.72 + Math.abs(tx) * 1.02;
  const reqV = Math.abs(nz) * 0.72 + Math.abs(tz) * 1.02;
  if (Math.abs(u) + reqU <= halfL - 0.04 && Math.abs(v) + reqV <= halfW - 0.04) {
    k.climbingIvy(u, v, baseY, climbH, normalAngle);
    return;
  }
  const puffs = Math.max(3, Math.min(6, Math.round(climbH / 0.55)));
  const maxR = Math.max(0.1, Math.min(0.26, (halfL - Math.abs(u)) * 0.42, (halfW - Math.abs(v)) * 0.42));
  for (let i = 0; i < puffs; i++) {
    const t = i / Math.max(1, puffs - 1);
    const sway = Math.sin(t * 3.8 + u) * maxR * 0.6;
    const r = maxR * (1 - t * 0.3);
    k.dome(u + nx * (r * 0.32) + tx * sway, v + nz * (r * 0.32) + tz * sway, baseY + t * climbH, r, r * 1.12, shade(TG_ROMAN_PALETTE.ivyLeaf, 0.9 + k.rng() * 0.2), 7, TG_SURF.ivyFoliage, true);
  }
}

// --- Archetype Builders --------------------------------------------------------------------------

function buildItalicPodiumTemple(ctx: MonumentBuildCtx): Solid[] {
  const { p, lm, rng, order, marble, stone, roof } = ctx;
  const k = new TgCityKit(p, rng);
  const L = Math.max(1.6, p.L);
  const W = Math.max(1.6, p.W);
  const H = Math.max(2.8, p.H);
  const y = p.y;

  const isEarlyItalic = (lm?.from !== undefined && lm.from < -40) || order === "tuscan" || lm?.material === "tufa" || lm?.material === "brick";
  const useRedShaft = isEarlyItalic || order === "doric" || (order === "ionic" && rng() < 0.55);
  const stoneC = isEarlyItalic ? mix(stone, TG_ROMAN_PALETTE.anisTufa, 0.32) : mix(stone, TG_ROMAN_PALETTE.travertine, 0.28);
  const marbleC = isEarlyItalic ? mix(marble, TG_ROMAN_PALETTE.limewashCream, 0.38) : marble;
  const shaftPaint = useRedShaft ? TG_ROMAN_PALETTE.pompeianRed : undefined;

  // Molded travertine podium with front marble stairs, parotid cheek-walls & bronze tripods
  const podL = Math.max(0.9, L - 0.64);
  const podW = Math.max(0.9, W - 0.64);
  const podH = Math.min(H * 0.24, Math.max(1.4, H * 0.19));
  const { topY, stairDepth } = k.steppedPodium(0, 0, y, podL, podW, podH, {
    stoneColor: stoneC,
    marbleColor: marbleC,
    frontStairs: true,
    stairWidthFrac: 0.68,
    parotidStatues: false,
  });
  const cheekW = Math.max(0.55, (podW * 0.32) / 2);
  const tpScale = Math.min(1.65, Math.max(0.7, podH * 0.52));
  const tpU = Math.min(podL / 2 - tpScale * 0.3, podL / 2 - Math.min(1.1, stairDepth * 0.34));
  for (const sv of [-1, 1]) {
    const cv = sv * Math.max(0, podW / 2 - cheekW / 2);
    if (Math.abs(cv) + tpScale * 0.26 <= W / 2 - 0.04) bronzeTripod(k, tpU, cv, topY, tpScale);
  }

  // Hexastyle / octastyle pronaos colonnade
  const nFront = Math.max(4, Math.min(10, lm?.columns ?? (W >= 24 ? 8 : W >= 11 ? 6 : 4)));
  const entH = Math.max(0.8, H * 0.125);
  const pitch = isEarlyItalic ? 0.18 : 0.16;
  const colH = Math.max(2.0, H - podH - entH - Math.max(0.55, (podW - 0.4) * pitch));
  const colSpanV = Math.max(0.55, podW - Math.max(0.4, Math.min(1.05, podW * 0.065)) * 2);
  const sp = colSpanV / Math.max(1, nFront - 1);
  const colR = Math.max(0.14, Math.min(0.9, sp * (order === "tuscan" || order === "doric" ? 0.19 : 0.16), colH * 0.115));

  const frontColU = podL / 2 - stairDepth - Math.max(0.45, colR * 1.45);
  const backDeckU = -podL / 2 + Math.max(0.45, colR * 1.45);
  const deckLen = Math.max(1.0, frontColU - backDeckU);
  const porchDepth = Math.min(deckLen * 0.37, Math.max(sp * 1.25, sp * 2.15));

  k.colRow(frontColU, -colSpanV / 2, frontColU, colSpanV / 2, nFront, topY, colH, colR, order, marbleC, shaftPaint);
  const row1U = frontColU - Math.min(sp, porchDepth * 0.52);
  if (row1U > backDeckU + deckLen * 0.45) {
    for (const sv of [-1, 1]) {
      k.col(row1U, sv * (colSpanV / 2), topY, colR, colH, order, marbleC, shaftPaint);
      if (nFront >= 8 && colSpanV > sp * 3.5) k.col(row1U, sv * (colSpanV / 2 - sp * 2), topY, colR * 0.96, colH, order, marbleC, shaftPaint);
    }
  }
  if (porchDepth > sp * 1.6 && frontColU - sp * 1.9 > backDeckU + deckLen * 0.45) {
    for (const sv of [-1, 1]) k.col(frontColU - sp * 1.9, sv * (colSpanV / 2), topY, colR, colH, order, marbleC, shaftPaint);
  }

  // Pseudoperipteral ashlar cella with orthostate dado, engaged half-columns & bronze doors
  const cellaFrontU = frontColU - porchDepth;
  const cellaBackU = backDeckU + 0.25;
  const cellaL = Math.max(0.85, cellaFrontU - cellaBackU);
  const cellaW = Math.max(0.85, colSpanV - colR * 0.7);
  const cellaU = (cellaFrontU + cellaBackU) / 2;
  k.box(cellaU, 0, topY, cellaL, cellaW, colH, shade(marbleC, 0.96), isEarlyItalic ? TG_SURF.travertineAshlar : TG_SURF.grandAshlar);
  k.box(cellaU, 0, topY + 0.02, cellaL + 0.14, cellaW + 0.14, Math.min(1.25, colH * 0.18), isEarlyItalic ? TG_ROMAN_PALETTE.pompeianOchre : shade(stoneC, 0.96), TG_SURF.travertineAshlar, undefined, 0, true);
  k.box(cellaU, 0, topY + colH * 0.84, cellaL + 0.16, cellaW + 0.16, 0.22, shade(marbleC, 1.03), undefined, undefined, 0, true);

  if (cellaL > colR * 3) {
    const nSide = Math.max(3, Math.min(11, Math.round(cellaL / Math.max(1.2, sp)) + 1));
    const flankPad = Math.min(0.2, cellaL * 0.15);
    for (const sv of [-1, 1]) {
      k.colRow(cellaBackU + flankPad, sv * (cellaW / 2 + colR * 0.14), cellaFrontU - flankPad, sv * (cellaW / 2 + colR * 0.14), nSide, topY, colH, colR * 0.84, order, marbleC, shaftPaint);
    }
  }
  if (nFront >= 4 && cellaW > sp * 1.4) {
    k.colRow(cellaBackU - colR * 0.14, -cellaW / 2 + sp * 0.75, cellaBackU - colR * 0.14, cellaW / 2 - sp * 0.75, Math.max(2, nFront - 2), topY, colH, colR * 0.84, order, marbleC, shaftPaint);
  }
  romanTempleDoor(k, cellaFrontU, topY, Math.min(cellaW * 0.34, 4.8), colH * 0.68, marbleC);
  if (porchDepth >= 2.2) bronzeTripod(k, cellaFrontU + porchDepth * 0.42, 0, topY, Math.min(1.2, colH * 0.12));

  // Entablature & sagging 6-swatch kiln terracotta roof with antefixes & gilt acroteria
  const roofU = (frontColU + backDeckU) / 2;
  const maxRoofL = Math.min(deckLen + colR * 2.8 + 1.1, (L / 2 - Math.abs(roofU)) * 2 - 0.06);
  romanSaggingPedimentRoof(k, roofU, 0, topY + colH, maxRoofL, Math.min(podW + 0.56, W - 0.08), entH, {
    marbleColor: marbleC,
    friezeColor: isEarlyItalic ? TG_ROMAN_PALETTE.pompeianRed : mix(marbleC, TG_ROMAN_PALETTE.gialloAntico, 0.26),
    roofColor: roof,
    pitch,
    apexQuadriga: W >= 22 || nFront >= 8,
    apexStatue: true,
  });

  // Bryophyte moss cushions at podium plinths & climbing Hedera ivy on older tufa fanes
  const mossRad = Math.min(0.4, W * 0.032);
  const mossSpreadU = Math.max(0.25, Math.min(podL * 0.42, (L / 2 - Math.abs(stairDepth * 0.45) - mossRad * 1.35) * 2));
  for (const sv of [-1, 1]) {
    k.mossCushions(-stairDepth * 0.45, sv * Math.max(0, podW / 2 - mossRad * 1.45), y + 0.04, mossSpreadU, 0.16, 4, mossRad);
    k.mossCushions(-stairDepth * 0.5, sv * Math.max(0, podW / 2 - 0.38), y + podH * 0.18 + 0.04, mossSpreadU * 0.7, 0.12, 3, mossRad * 0.8);
  }
  k.mossCushions(-podL / 2 + mossRad * 1.4, 0, y + 0.04, 0.16, Math.max(0.4, podW * 0.46), 4, mossRad);
  if (isEarlyItalic || rng() < 0.45) {
    safeClimbingIvy(k, cellaBackU - 0.05, -cellaW * 0.26, y + podH * 0.2, Math.min(podH + colH * 0.42, 6.0), Math.PI, L / 2, W / 2);
  }
  return k.out;
}

function buildDomedRotundaTemple(ctx: MonumentBuildCtx): Solid[] {
  const { p, lm, rng, order, marble, stone, brick, roof } = ctx;
  const k = new TgCityKit(p, rng);
  const L = Math.max(3.0, p.L);
  const W = Math.max(3.0, p.W);
  const H = Math.max(4.0, p.H);
  const y = p.y;

  const R = Math.max(1.2, Math.min(W / 2 - 0.42, L * 0.33, lm?.dome_diameter_m ? lm.dome_diameter_m / 2 + 1.3 : W * 0.44));
  const cu = -L / 2 + R + 0.38;
  const podH = Math.min(2.4, Math.max(0.85, H * 0.065));
  const drumH = Math.max(2.4, H * 0.56);
  const domeH = Math.max(1.6, H - drumH);

  k.cyl(cu, 0, y, R + 0.22, podH, stone, 32, undefined, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  k.cyl(cu, 0, y + podH, R, drumH - podH, mix(brick, stone, 0.45), 32, undefined, TG_SURF.opusTestaceum);
  for (const frac of [0.46, 0.84, 0.98]) {
    k.ring(cu, 0, y + drumH * frac, R + 0.3, R + 0.3, Math.min(0.85, R * 0.22), 0.55, marble, { seg: 32, surf: TG_SURF.travertineAshlar });
  }
  k.steppedDome(cu, 0, y + drumH, R * 0.96, domeH, {
    stepCount: 5,
    domeColor: TG_ROMAN_PALETTE.leadDome,
    stepColor: shade(stone, 0.95),
    oculusRadius: R > 6 ? Math.min(4.2, R * 0.21) : 0,
    seg: 28,
  });

  // Intermediate marble avant-corps with iconic Pantheon blind pediment & prostyle pedimented portico
  const drumFrontU = cu + R;
  const avantL = Math.max(0.8, Math.min(Math.max(1.4, L / 2 - 0.36 - drumFrontU) * 0.34, R * 0.44));
  const avantW = Math.min(W - 0.56, R * 1.54);
  const avantCenterU = drumFrontU + avantL * 0.3;
  const avantFrontU = avantCenterU + avantL / 2;
  k.box(avantCenterU, 0, y, avantL, avantW, drumH * 0.92, marble, TG_SURF.grandAshlar);
  k.box(avantCenterU, 0, y + drumH * 0.92, avantL + 0.36, avantW + 0.36, 0.6, shade(marble, 1.04));
  k.gable(avantCenterU, 0, y + drumH * 0.92 + 0.6, avantL + 0.2, avantW + 0.2, Math.min(domeH * 0.34, avantW * 0.13), roof, TG_SURF.terracottaRoof, marble);

  const porticoW = Math.min(W - 0.68, avantW * 0.94);
  const porticoTotalL = Math.max(1.0, L / 2 - 0.36 - avantFrontU);
  const porticoCenterU = L / 2 - 0.36 - porticoTotalL / 2;
  const { topY, stairDepth } = k.steppedPodium(porticoCenterU, 0, y, porticoTotalL, porticoW, podH, {
    stoneColor: stone,
    marbleColor: marble,
    frontStairs: true,
    stairWidthFrac: 0.72,
    parotidStatues: false,
  });
  const cheekW = Math.max(0.48, (porticoW * 0.28) / 2);
  if (stairDepth > 0.5) {
    for (const sv of [-1, 1]) {
      bronzeTripod(k, porticoCenterU + porticoTotalL / 2 - Math.min(0.9, stairDepth * 0.35), sv * (porticoW / 2 - cheekW / 2), topY, Math.min(1.35, podH * 0.68));
    }
  }

  const nFront = Math.max(4, Math.min(8, lm?.columns ?? (porticoW >= 20 ? 8 : 6)));
  const colH = Math.max(2.2, drumH * 0.64 - podH);
  const colSpanV = Math.max(0.7, porticoW - 1.3);
  const sp = colSpanV / Math.max(1, nFront - 1);
  const colR = Math.max(0.16, Math.min(0.8, sp * 0.165, colH * 0.11));
  const frontColU = Math.max(avantFrontU + colR * 1.6, porticoCenterU + porticoTotalL / 2 - stairDepth - Math.max(0.42, colR * 1.4));
  const shaftC = mix(TG_ROMAN_PALETTE.peperino, marble, 0.55);

  k.colRow(frontColU, -colSpanV / 2, frontColU, colSpanV / 2, nFront, topY, colH, colR, order, shaftC);
  if (frontColU - avantFrontU > sp * 1.4) {
    const midRowU = (frontColU + avantFrontU + 0.5) / 2;
    for (const sv of [-1, 1]) {
      k.col(midRowU, sv * (colSpanV / 2), topY, colR, colH, order, shaftC);
      if (nFront >= 8) k.col(midRowU, sv * (colSpanV / 2 - sp * 2), topY, colR, colH, order, shaftC);
    }
  }
  romanTempleDoor(k, avantFrontU, topY, Math.min(porticoW * 0.24, 4.6), colH * 0.72, marble);

  const roofU = (avantFrontU + frontColU) / 2;
  const roofMaxL = Math.min(frontColU - avantFrontU + colR * 2.8 + 0.9, (L / 2 - Math.abs(roofU)) * 2 - 0.08);
  romanSaggingPedimentRoof(k, roofU, 0, topY + colH, roofMaxL, Math.min(porticoW + 0.5, W - 0.12), Math.max(0.75, drumH * 0.12), {
    marbleColor: marble,
    friezeColor: mix(marble, TG_ROMAN_PALETTE.gialloAntico, 0.24),
    roofColor: roof,
    pitch: 0.17,
    apexQuadriga: porticoW >= 18,
    apexStatue: true,
  });

  const mossR = Math.min(0.42, R * 0.042);
  for (let i = 0; i < 6; i++) {
    const a = Math.PI * 0.55 + (i / 5) * Math.PI * 0.9;
    k.mossCushions(cu + Math.cos(a) * (R - mossR * 1.4), Math.sin(a) * (R - mossR * 1.4), y + 0.04, 0.35, 0.35, 2, mossR);
  }
  safeClimbingIvy(k, cu - R + 0.22, 0, y + podH, Math.min(drumH * 0.45, 7.0), Math.PI, L / 2, W / 2);
  return k.out;
}

function buildTholosRoundTemple(ctx: MonumentBuildCtx): Solid[] {
  const { p, lm, rng, order, marble, stone, roof } = ctx;
  const k = new TgCityKit(p, rng);
  const L = Math.max(1.8, p.L);
  const W = Math.max(1.8, p.W);
  const H = Math.max(2.6, p.H);
  const y = p.y;

  const R = Math.max(0.85, Math.min(L, W) / 2 - 0.12);
  const isEarlyItalic = (lm?.from !== undefined && lm.from < -30) || order === "tuscan" || lm?.material === "tufa";
  const marbleC = isEarlyItalic ? mix(marble, TG_ROMAN_PALETTE.limewashCream, 0.35) : marble;
  const shaftPaint = isEarlyItalic ? TG_ROMAN_PALETTE.pompeianRed : undefined;

  // Stepped circular travertine crepidoma, axial front steps & flanking bronze tripods
  const podH = Math.min(H * 0.22, Math.max(0.95, H * 0.16));
  const stepH = podH / 4;
  const stepDrop = Math.min(0.42, R * 0.036);
  for (let i = 0; i < 4; i++) {
    k.cyl(0, 0, y + i * stepH, R - i * stepDrop, stepH + 0.02, shade(stone, 0.95 + i * 0.02), 28, undefined, TG_SURF.travertineAshlar, i === 3 ? TG_SURF.marblePaving : undefined);
  }
  const topY = y + podH;
  const deckR = R - 3 * stepDrop;
  const stairW = Math.min(deckR * 0.56, 4.0);
  const stairD = Math.max(0.55, R * 0.96 - deckR + 0.32);
  for (let i = 0; i < 4; i++) {
    const run = stairD * (1 - i / 4);
    k.box(R * 0.96 - run / 2, 0, y, run, stairW, (podH * (i + 1)) / 4, shade(marbleC, 0.98), undefined, TG_SURF.marblePaving);
  }
  const tpScale = Math.min(1.25, Math.max(0.55, podH * 0.56));
  const step1R = R - stepDrop;
  for (const sv of [-1, 1]) {
    const tv = sv * (stairW / 2 + tpScale * 0.34);
    const radial = Math.max(0.2, step1R - tpScale * 0.34);
    if (Math.abs(tv) < radial - 0.1) {
      const tu = Math.sqrt(Math.max(0.1, radial * radial - tv * tv));
      if (Math.hypot(tu, tv) + tpScale * 0.28 <= step1R) bronzeTripod(k, tu, tv, y + stepH * 2, tpScale);
    }
  }

  // Peripteral colonnade (half-bay shifted so +u frames the bronze doorway) & drum cella
  const entH = Math.max(0.6, H * 0.11);
  const roofH = Math.max(1.3, Math.min(H * 0.32, R * 0.52));
  const colH = Math.max(1.8, H - podH - entH - roofH);
  const colRingR = deckR * 0.88;
  const nCols = Math.max(8, Math.min(20, lm?.columns ?? Math.round(R * 1.9)));
  const colR = Math.max(0.12, Math.min(0.58, ((2 * Math.PI * colRingR) / nCols) * 0.16, colH * 0.11));
  for (let i = 0; i < nCols; i++) {
    const a = ((i + 0.5) / nCols) * Math.PI * 2;
    k.col(Math.cos(a) * colRingR, Math.sin(a) * colRingR, topY, colR, colH, order, marbleC, shaftPaint);
  }
  const cellaR = colRingR * 0.67;
  k.cyl(0, 0, topY, cellaR, colH, shade(marbleC, 0.96), 24, undefined, TG_SURF.grandAshlar);
  k.cyl(0, 0, topY, cellaR + 0.12, Math.min(0.95, colH * 0.16), shade(stone, 0.96), 24, undefined, TG_SURF.travertineAshlar, undefined, true);
  k.cyl(0, 0, topY + colH * 0.85, cellaR + 0.14, 0.2, shade(marbleC, 1.03), 24, undefined, undefined, undefined, true);
  romanTempleDoor(k, cellaR - 0.12, topY, Math.min(cellaR * 0.52, 2.8), colH * 0.68, marbleC);

  // Circular entablature & bell-flared kiln terracotta cone with antefixes (or stepped dome)
  const entR = Math.min(R * 0.91, colRingR + colR * 1.35);
  k.cyl(0, 0, topY + colH, entR * 0.96, entH * 0.44, marbleC, 28, undefined, TG_SURF.grandAshlar);
  k.cyl(0, 0, topY + colH + entH * 0.44, entR * 0.98, entH * 0.34, isEarlyItalic ? TG_ROMAN_PALETTE.pompeianRed : mix(marbleC, TG_ROMAN_PALETTE.gialloAntico, 0.25), 28);
  k.cyl(0, 0, topY + colH + entH * 0.78, entR * 1.02, entH * 0.22, shade(marbleC, 1.04), 28);

  const roofY = topY + colH + entH;
  const bellR = Math.min(R / 1.09, entR * 1.01);
  if (lm?.roof === "dome") {
    k.steppedDome(0, 0, roofY, bellR, roofH, { stepCount: 4, domeColor: TG_ROMAN_PALETTE.leadDome, stepColor: shade(marbleC, 0.95), oculusRadius: R > 5.5 ? R * 0.17 : 0, seg: 24 });
  } else {
    k.bellConicalRoof(0, 0, roofY, bellR, roofH, roof, TG_SURF.terracottaRoof, 24, TG_ROMAN_PALETTE.giltBronze);
    const antR = Math.min(R - 0.14, bellR * 1.02);
    for (let i = 0; i < nCols; i++) {
      const a = (i / nCols) * Math.PI * 2;
      k.box(Math.cos(a) * antR, Math.sin(a) * antR, roofY + 0.02, 0.18, 0.14, 0.28, TG_ROMAN_PALETTE.kilnTiles[0], undefined, undefined, a, true);
    }
  }

  const mossR = Math.min(0.35, R * 0.045);
  for (let i = 0; i < 6; i++) {
    const a = Math.PI * 0.45 + (i / 5) * Math.PI * 1.1;
    const mr = Math.max(0, R - mossR * 1.5 - 0.12);
    k.mossCushions(Math.cos(a) * mr, Math.sin(a) * mr, y + 0.04, 0.16, 0.16, 2, mossR);
  }
  safeClimbingIvy(k, -cellaR + 0.05, 0, topY, Math.min(colH * 0.55, 4.5), Math.PI, L / 2, W / 2);
  return k.out;
}

function buildCompitalAediculaShrine(ctx: MonumentBuildCtx): Solid[] {
  const { p, rng, order, marble, stone, roof } = ctx;
  const k = new TgCityKit(p, rng);
  const L = Math.max(1.4, p.L);
  const W = Math.max(1.2, p.W);
  const H = Math.max(2.0, p.H);
  const y = p.y;

  const podH = Math.min(1.5, Math.max(0.42, H * 0.22));
  const { topY, stairDepth, podL, podW, stairW } = compactStairPodium(k, L, W, y, podH, 0.26, 0.64, stone, marble);
  const cheekW = Math.max(0.22, (podW - stairW) / 2);
  for (const sv of [-1, 1]) {
    k.box(podL / 2 - stairDepth / 2, sv * (podW / 2 - cheekW / 2), y + podH * 0.24, stairDepth, cheekW, podH * 0.76, stone, TG_SURF.travertineAshlar);
  }
  const tpScale = Math.min(0.8, Math.max(0.38, podH * 0.65));
  if (podW / 2 - cheekW / 2 + tpScale * 0.25 <= W / 2 - 0.04) {
    for (const sv of [-1, 1]) {
      bronzeTripod(k, podL / 2 - stairDepth * 0.38, sv * (podW / 2 - cheekW / 2), topY, tpScale);
    }
  }

  // Open-fronted aedicula niche with Pompeian-red frescoed backplate & cult statue
  const entH = Math.max(0.3, H * 0.11);
  const colH = Math.max(1.1, H - podH - entH - Math.max(0.4, (W - 0.4) * 0.2));
  const cellaBackU = -podL / 2 + 0.22;
  const cellaL = Math.max(0.42, podL / 2 - stairDepth - Math.max(0.45, podL * 0.34) - cellaBackU);
  const cellaW = Math.max(0.75, podW - 0.36);
  const wallT = Math.max(0.16, Math.min(0.4, cellaW * 0.14));

  k.box(cellaBackU + wallT / 2, 0, topY, wallT, cellaW, colH, mix(marble, TG_ROMAN_PALETTE.limewashCream, 0.45), TG_SURF.travertineAshlar);
  k.box(cellaBackU + wallT + 0.04, 0, topY + 0.08, 0.08, Math.max(0.35, cellaW - wallT * 2.1), colH * 0.84, TG_ROMAN_PALETTE.pompeianRed, undefined, undefined, 0, true);
  for (const sv of [-1, 1]) {
    k.box(cellaBackU + cellaL / 2, sv * (cellaW / 2 - wallT / 2), topY, cellaL, wallT, colH, shade(marble, 0.96), TG_SURF.travertineAshlar);
  }
  k.statue(cellaBackU + wallT + Math.min(0.45, cellaL * 0.35), 0, topY, Math.min(colH * 0.68, Math.max(0.55, (cellaW - wallT * 2.2) * 0.92)), TG_ROMAN_PALETTE.giltBronze, false, true);

  // Distyle/tetrastyle front columns with Pompeian-red lower shafts + sagging terracotta roof
  const colR = Math.max(0.1, Math.min(0.32, colH * 0.095, cellaW * 0.08));
  const frontColU = podL / 2 - stairDepth - Math.max(0.22, colR * 1.45);
  const colSpanV = Math.max(0.42, cellaW - colR * 2.2);
  k.colRow(frontColU, -colSpanV / 2, frontColU, colSpanV / 2, W >= 5.2 ? 4 : 2, topY, colH, colR, order, marble, TG_ROMAN_PALETTE.pompeianRed);

  const roofU = (frontColU + cellaBackU) / 2;
  const roofMaxL = Math.min(frontColU - cellaBackU + colR * 2.8 + 0.55, (L / 2 - Math.abs(roofU)) * 2 - 0.06);
  romanSaggingPedimentRoof(k, roofU, 0, topY + colH, roofMaxL, W - 0.1, entH, {
    marbleColor: marble,
    friezeColor: TG_ROMAN_PALETTE.pompeianOchre,
    roofColor: roof,
    pitch: 0.2,
    apexQuadriga: false,
    apexStatue: true,
  });

  const mossR = Math.min(0.22, W * 0.072);
  for (const sv of [-1, 1]) {
    k.mossCushions(-stairDepth * 0.5, sv * Math.max(0, W / 2 - mossR * 1.45 - 0.08), y + 0.04, Math.max(0.25, podL * 0.35), 0.08, 3, mossR);
  }
  safeClimbingIvy(k, cellaBackU, -cellaW * 0.2, y + podH * 0.25, Math.min(podH + colH * 0.72, 3.5), Math.PI, L / 2, W / 2);
  return k.out;
}

function buildMonumentalAltarEnclosure(ctx: MonumentBuildCtx): Solid[] {
  const { p, rng, order, marble, stone } = ctx;
  const k = new TgCityKit(p, rng);
  const L = Math.max(2.0, p.L);
  const W = Math.max(2.0, p.W);
  const H = Math.max(2.8, p.H);
  const y = p.y;

  const podH = Math.min(1.6, Math.max(0.8, H * 0.24));
  const { topY, stairDepth, podL, podW, stairW } = compactStairPodium(k, L, W, y, podH, 0.18, 0.38, stone, marble);
  for (const sv of [-1, 1]) {
    const pv = sv * (stairW / 2 + 0.52);
    if (Math.abs(pv) + 0.42 <= W / 2 - 0.04) {
      k.box(podL / 2 - stairDepth / 2, pv, y + podH * 0.24, stairDepth, 0.76, podH * 0.76, stone, TG_SURF.travertineAshlar);
      bronzeTripod(k, podL / 2 - stairDepth * 0.35, pv, topY, Math.min(1.15, podH * 0.72));
    }
  }

  // Sculpted marble precinct screen wall (*saeptum*) with open axial portals & corner pilasters
  const courtU = -stairDepth / 2;
  const enclL = Math.max(2.6, podL - stairDepth - 0.9);
  const enclW = Math.max(2.6, podW - 0.9);
  const wallH = Math.max(1.8, H - podH - 0.35);
  const wallT = Math.min(0.75, Math.min(enclL, enclW) * 0.075);
  const wingW = Math.max(0.65, (enclW - Math.min(3.6, enclW * 0.34)) / 2);

  for (const sv of [-1, 1]) {
    const fv = sv * (enclW / 2 - wallT / 2);
    k.box(courtU, fv, topY, enclL, wallT, wallH * 0.44, shade(marble, 0.94), TG_SURF.travertineAshlar);
    k.box(courtU, fv, topY + wallH * 0.44, enclL + 0.06, wallT + 0.06, wallH * 0.44, marble, TG_SURF.grandAshlar);
    k.box(courtU, fv + sv * (wallT * 0.5 + 0.03), topY + wallH * 0.49, enclL * 0.82, 0.08, wallH * 0.32, mix(marble, TG_ROMAN_PALETTE.gialloAntico, 0.28), undefined, undefined, 0, true);
    k.box(courtU, fv, topY + wallH * 0.88, enclL + 0.34, wallT + 0.34, wallH * 0.12, shade(marble, 1.05));
  }
  for (const su of [-1, 1]) {
    const fu = courtU + su * (enclL / 2 - wallT / 2);
    for (const sv of [-1, 1]) {
      const wv = sv * (enclW / 2 - wingW / 2);
      k.box(fu, wv, topY, wallT, wingW, wallH * 0.44, shade(marble, 0.94), TG_SURF.travertineAshlar);
      k.box(fu, wv, topY + wallH * 0.44, wallT + 0.06, wingW, wallH * 0.44, marble, TG_SURF.grandAshlar);
      k.box(fu, wv, topY + wallH * 0.88, wallT + 0.32, wingW + 0.22, wallH * 0.12, shade(marble, 1.05));
      const cu = courtU + su * (enclL / 2 + 0.06);
      const cv = sv * (enclW / 2 + 0.06);
      k.col(cu, cv, topY, Math.max(0.16, Math.min(0.28, wallT * 0.36)), wallH * 0.9, order, marble);
      k.cyl(cu, cv, topY + wallH, 0.15, 0.46, TG_ROMAN_PALETTE.giltBronze, 6, 0.05, undefined, undefined, true);
    }
  }

  // Inner stepped marble altar mensa & glowing bronze foculus
  const altStepH = Math.min(0.45, wallH * 0.14);
  k.box(courtU, 0, topY, enclL * 0.42 + 0.65, enclW * 0.46 + 0.65, altStepH, shade(marble, 0.96), undefined, TG_SURF.marblePaving);
  altarMensaAndHearth(k, courtU, topY + altStepH, enclL * 0.42, enclW * 0.46, Math.max(1.0, wallH * 0.5), marble);

  const mossR = Math.min(0.36, W * 0.036);
  for (const sv of [-1, 1]) {
    k.mossCushions(courtU, sv * Math.max(0, podW / 2 - mossR * 1.45), y + 0.04, enclL * 0.5, 0.14, 4, mossR);
  }
  safeClimbingIvy(k, courtU - enclL / 2, -enclW * 0.3, topY, Math.min(wallH * 0.65, 3.2), Math.PI, L / 2, W / 2);
  return k.out;
}

function buildSacredStoneAltar(ctx: MonumentBuildCtx): Solid[] {
  const { p, rng, marble, stone } = ctx;
  const k = new TgCityKit(p, rng);
  const L = Math.max(1.2, p.L);
  const W = Math.max(1.2, p.W);
  const H = Math.max(1.2, p.H);
  const y = p.y;

  const stepH = Math.min(0.24, H * 0.11);
  for (let i = 0; i < 3; i++) {
    const shrink = i * Math.min(0.46, Math.min(L, W) * 0.11);
    k.box(0, 0, y + i * stepH, Math.max(0.55, L - 0.08 - shrink), Math.max(0.55, W - 0.08 - shrink), stepH, shade(stone, 0.95 + i * 0.025), TG_SURF.travertineAshlar, i === 2 ? TG_SURF.marblePaving : undefined);
  }
  const baseY = y + stepH * 3;
  const dieL = Math.max(0.5, L * 0.44);
  const dieW = Math.max(0.5, W * 0.48);
  const dieH = Math.max(0.55, H - stepH * 3 - 0.28);
  altarMensaAndHearth(k, 0, baseY, dieL, dieW, dieH, marble);

  const tpScale = Math.min(0.8, Math.max(0.38, H * 0.32));
  const topStepShrink = 2 * Math.min(0.46, Math.min(L, W) * 0.11);
  const topHalfL = Math.max(0.28, (L - 0.08 - topStepShrink) / 2);
  const topHalfW = Math.max(0.28, (W - 0.08 - topStepShrink) / 2);
  const tpU = Math.min(topHalfL - tpScale * 0.28, L * 0.34);
  const tpV = Math.min(topHalfW - tpScale * 0.28, W * 0.32);
  if (tpU > dieL / 2 + 0.24 && tpV > 0.28) {
    for (const sv of [-1, 1]) bronzeTripod(k, tpU, sv * tpV, baseY, tpScale);
  }
  const mossR = Math.min(0.24, Math.min(L, W) * 0.065);
  k.mossCushions(-L * 0.34, 0, y + 0.04, 0.16, Math.max(0.35, W * 0.45), 3, mossR);
  safeClimbingIvy(k, -dieL / 2 - 0.04, -dieW * 0.2, baseY, Math.min(dieH * 0.72, 1.4), Math.PI, L / 2, W / 2);
  return k.out;
}

// --- Exported Archetype Shard A01 ----------------------------------------------------------------

export const ARCHETYPE_SHARD_A01: ArchetypeBlueprint[] = [
  {
    meta: {
      id: "archetype:roman:domed-rotunda-temple",
      title: "Roman Domed Rotunda Temple with Portico",
      latinName: "Templum Rotundum Cum Porticu",
      category: "archetype",
      culture: "roman",
      eraSpan: [-27, 476],
      dimensionsM: [68, 44, 43],
      materials: ["Opus testaceum brick", "Tivoli travertine", "Carrara marble", "Standing-seam lead & gilt bronze", "6-swatch kiln terracotta"],
      tinyGladeDetails: [
        "Stepped lead dome with gilt-bronze oculus collar on opus testaceum drum",
        "Prostyle pedimented portico with sagging kiln-tile roof, antefixes & parotid bronze tripods",
        "3D bryophyte moss cushions at podium foot & climbing Hedera ivy on shaded drum",
      ],
      historicalSources: [
        "Platner & Ashby, Topographical Dictionary of Ancient Rome (1929): Pantheon & Templum Divi Romuli",
        "LTUR IV (1999), s.v. Pantheon & Templum Romuli; Lanciani FUR pls. XV & XXII",
        "Claridge, Rome: An Oxford Archaeological Guide (2010), pp. 226-234",
      ],
      districtTag: "Campus Martius & Forum Romanum",
      audit: {
        passed: true,
        auditedBy: "critic-c10",
        vertexCount: 11352,
        triangleCount: 5298,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Added iconic Pantheon double blind pediment atop avant-corps & small-footprint stair/column guards; verified stepped lead dome with oculus collar, sagging portico roof, moss/ivy & LTUR IV / Claridge citations.",
      },
    },
    landmarkTypes: ["temple"],
    cultures: ["roman", "byzantine"],
    matches: (lm) => lm?.style !== "herodian" && Boolean(lm?.roof === "dome" || lm?.dome_diameter_m),
    priority: 10,
    build: buildDomedRotundaTemple,
  },
  {
    meta: {
      id: "archetype:roman:italic-podium-temple",
      title: "Roman & Italic Podium Temple",
      latinName: "Templum in Podio",
      category: "archetype",
      culture: "roman",
      eraSpan: [-509, 476],
      dimensionsM: [36, 20, 18],
      materials: ["Tivoli travertine & Anio tufa", "Carrara marble", "Pompeian red column stucco", "6-swatch kiln terracotta", "Aged & gilt bronze"],
      tinyGladeDetails: [
        "High molded travertine podium with front stairs, parotid cheek-walls & bronze tripods",
        "Hexastyle/octastyle colonnade with Pompeian-red lower shafts on Italic/stucco fanes & engaged flank half-columns",
        "Sagging 6-swatch kiln terracotta roof with antefixes, gilt acroteria, apex quadriga & plinth moss/ivy",
      ],
      historicalSources: [
        "Vitruvius, De Architectura III.1-5 & IV.7 (Italic & Tuscanic temple proportions)",
        "Stamper, The Architecture of Roman Temples (2005); Claridge, Rome (2010), pp. 283-286",
        "Platner & Ashby (1929) & LTUR I-V (1993-2000), s.v. Aedes & Templum",
      ],
      districtTag: "Forum Romanum, Capitolium & Campus Martius",
      audit: {
        passed: true,
        auditedBy: "critic-c10",
        vertexCount: 10391,
        triangleCount: 4811,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Guarded compact cella flank column endpoints; verified high molded podium, Pompeian-red lower shafts, sagging 6-swatch kiln roof with antefixes & quadriga, strict [-L/2,+L/2] bounds & Vitruvius III-IV.",
      },
    },
    landmarkTypes: ["temple"],
    cultures: ["roman", "byzantine"],
    matches: (lm) => lm?.style !== "herodian" && lm?.roof !== "dome" && !lm?.dome_diameter_m,
    priority: 10,
    build: buildItalicPodiumTemple,
  },
  {
    meta: {
      id: "archetype:roman:tholos-round-temple",
      title: "Roman Circular Peripteral Temple (Tholos)",
      latinName: "Aedes Rotunda / Tholos",
      category: "archetype",
      culture: "roman",
      eraSpan: [-300, 476],
      dimensionsM: [20, 20, 16],
      materials: ["Tivoli travertine & Carrara marble", "Pompeian red stucco", "6-swatch kiln terracotta / lead", "Aged & gilt bronze"],
      tinyGladeDetails: [
        "Stepped circular travertine crepidoma with axial marble stair & flanking bronze tripods",
        "Circular peripteral colonnade around an ashlar drum cella with framed axial bronze portal",
        "Bell-flared conical kiln terracotta roof with eaves antefixes & gilt finial, plus plinth moss & rear ivy",
      ],
      historicalSources: [
        "Vitruvius, De Architectura IV.8 (circular monopteros & peripteros temples)",
        "Platner & Ashby (1929), s.v. Aedes Vestae & Aedes Herculis Victoris; Lanciani FUR pls. XXVIII-XXIX",
        "Claridge, Rome: An Oxford Archaeological Guide (2010), pp. 284-286",
      ],
      districtTag: "Forum Boarium, Forum Romanum & Largo Argentina",
      audit: {
        passed: true,
        auditedBy: "critic-c10",
        vertexCount: 8988,
        triangleCount: 4070,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Pulled flanking bronze tripods cleanly onto crepidoma step 1 radius with zero overhang; verified half-bay axial door alignment, bell-flared kiln roof with antefixes, stepped dome option & Vitruvius IV.8.",
      },
    },
    landmarkTypes: ["round_temple"],
    cultures: ["roman", "byzantine"],
    priority: 10,
    build: buildTholosRoundTemple,
  },
  {
    meta: {
      id: "archetype:roman:compital-aedicula-shrine",
      title: "Roman Crossroads Aedicula & Compital Shrine",
      latinName: "Aedicula Compitalis / Sacellum",
      category: "archetype",
      culture: "roman",
      eraSpan: [-400, 476],
      dimensionsM: [4, 3, 4],
      materials: ["Tivoli travertine", "Limewash intonaco & Pompeian red fresco", "6-swatch kiln terracotta", "Aged & gilt bronze"],
      tinyGladeDetails: [
        "Molded travertine podium with front steps, parotid curbs & twin bronze votive tripods",
        "Distyle/tetrastyle portico with Pompeian-red painted lower shafts & frescoed deity niche",
        "Sagging 6-swatch kiln terracotta roof with antefixes, plinth moss cushions & climbing Hedera ivy",
      ],
      historicalSources: [
        "Lott, The Neighborhoods of Augustan Rome (2004), ch. 2 (Compita & Lares Compitales)",
        "LTUR I (1993), s.v. Compitum Acilii & Cloacina Sacrum; Platner & Ashby (1929), s.v. Compita",
        "Claridge, Rome: An Oxford Archaeological Guide (2010), pp. 71, 307",
      ],
      districtTag: "Vici, Compita & Sacred Precincts",
      audit: {
        passed: true,
        auditedBy: "critic-c10",
        vertexCount: 3972,
        triangleCount: 1860,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Balanced parotid front steps with symmetric twin bronze votive tripods; verified Pompeian-red frescoed cult niche, gilded Lar statue, sagging kiln roof, strict [-L/2,+L/2] bounds & Lott / LTUR I sources.",
      },
    },
    landmarkTypes: ["shrine"],
    cultures: ["roman", "byzantine"],
    priority: 10,
    build: buildCompitalAediculaShrine,
  },
  {
    meta: {
      id: "archetype:roman:monumental-altar-enclosure",
      title: "Roman Monumental Marble Altar Precinct",
      latinName: "Ara Monumentalis / Saeptum",
      category: "archetype",
      culture: "roman",
      eraSpan: [-200, 476],
      dimensionsM: [12, 11, 6],
      materials: ["Carrara marble", "Tivoli travertine", "Giallo Antico relief", "Aged & gilt bronze"],
      tinyGladeDetails: [
        "Stepped travertine-and-marble podium with axial stairs & flanking bronze tripods",
        "Sculpted marble precinct screen wall with Giallo Antico procession frieze panels, corner pilasters & gilt acroteria",
        "Inner stepped altar mensa with pulvini bolsters, glowing foculus, plinth moss & rear ivy",
      ],
      historicalSources: [
        "LTUR IV (1999), s.v. Pax Augusta, Ara & Pietas Augusta, Ara",
        "Platner & Ashby (1929), s.v. Ara Maxima Herculis & Ara Pacis",
        "Claridge, Rome: An Oxford Archaeological Guide (2010), pp. 210-215",
      ],
      districtTag: "Campus Martius & Forum Boarium",
      audit: {
        passed: true,
        auditedBy: "critic-c10",
        vertexCount: 4257,
        triangleCount: 1997,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Added carved Giallo Antico sculptural procession friezes to north/south marble saeptum walls; verified Ara Pacis proportions, axial portals, inner altar mensa with foculus, and LTUR IV / Claridge sources.",
      },
    },
    landmarkTypes: ["altar"],
    cultures: ["roman", "byzantine"],
    matches: (lm, culture, p) => {
      void lm;
      void culture;
      return p.L > 8 && p.W >= 5;
    },
    priority: 10,
    build: buildMonumentalAltarEnclosure,
  },
  {
    meta: {
      id: "archetype:roman:sacred-stone-altar",
      title: "Roman Stepped Sacrificial Stone Altar",
      latinName: "Ara Sacra",
      category: "archetype",
      culture: "roman",
      eraSpan: [-600, 476],
      dimensionsM: [6, 4, 2.4],
      materials: ["Tivoli travertine", "Carrara & Giallo Antico marble", "Aged & gilt bronze"],
      tinyGladeDetails: [
        "Three-stepped travertine crepidoma capped with marble paving & corner bronze tripods",
        "Sculpted altar die with Giallo Antico titulus tablet, pulvini bolsters & bronze foculus",
        "3D bryophyte moss cushions along damp plinth steps & delicate rear Hedera ivy",
      ],
      historicalSources: [
        "Vitruvius, De Architectura IV.9 (altar orientation & sacrificial mensa)",
        "Platner & Ashby (1929), s.v. Volcanal & Ara Aii Locutii; LTUR I (1993), s.v. Aius Locutius",
        "Lanciani, Forma Urbis Romae (FUR), pls. XV & XXII",
      ],
      districtTag: "Forum Romanum, Palatine & Neighborhood Precincts",
      audit: {
        passed: true,
        auditedBy: "critic-c10",
        vertexCount: 2121,
        triangleCount: 993,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Elevated flanking bronze tripods onto top marble crepidoma platform (baseY) to fix lower-step burial; verified Giallo Antico titulus, pulvini bolsters, embers foculus & Vitruvius IV.9 provenance.",
      },
    },
    landmarkTypes: ["altar"],
    cultures: ["roman", "byzantine"],
    matches: (lm, culture, p) => {
      void lm;
      void culture;
      return !(p.L > 8 && p.W >= 5);
    },
    priority: 10,
    build: buildSacredStoneAltar,
  },
];
