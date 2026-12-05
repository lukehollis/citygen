// Tiny Glade Bespoke Rome Monument Shard m47 — Northern Campus Martius & Via Lata
// Landmarks: Mausoleum of Augustus, Arch of Claudius (on the Aqua Virgo),
// Arco di Portogallo, and Aurelian's Temple of Sol Invictus.

import {
  TG_ROMAN_PALETTE,
  TG_SURF,
  TgCityKit,
} from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { mix, shade, type Solid, type Surface } from "@/worlds/cities/engine/solids";

// ---------------------------------------------------------------------------
// 1. Mausoleum of Augustus (`a4-mausoleum-augustus`)
// ---------------------------------------------------------------------------

function buildMausoleumAugustus(ctx: MonumentBuildCtx): Solid[] {
  const { p, rng } = ctx;
  const { L, W, H, y } = p;
  const k = new TgCityKit(p, rng);

  const trav = mix(ctx.stone, TG_ROMAN_PALETTE.travertine, 0.55);
  const marble = mix(ctx.marble, TG_ROMAN_PALETTE.carraraMarble, 0.55);
  const gilt = TG_ROMAN_PALETTE.giltBronze;
  const bronze = TG_ROMAN_PALETTE.agedBronze;

  const R = Math.max(8, Math.min(L, W) * 0.452);
  const hSafe = Math.max(12, H);

  // Two-step circular travertine crepidoma & outer travertine drum with engaged pilasters
  const stepH = hSafe * 0.022;
  k.cyl(0, 0, y, R * 1.045, stepH, shade(trav, 0.9), 44, undefined, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  k.cyl(0, 0, y + stepH, R * 1.022, stepH, shade(trav, 0.96), 44, undefined, TG_SURF.travertineAshlar, TG_SURF.marblePaving);

  const drum1Y = y + stepH * 2;
  const drum1H = hSafe * 0.255;
  k.cyl(0, 0, drum1Y, R, drum1H, trav, 44, undefined, TG_SURF.grandAshlar, TG_SURF.marblePaving);
  k.ring(0, 0, drum1Y, R * 1.015, R * 1.015, 0.85, hSafe * 0.018, shade(trav, 1.04), { seg: 44, surf: TG_SURF.travertineAshlar, detail: true });
  k.ring(0, 0, drum1Y + drum1H * 0.54, R * 1.014, R * 1.014, 0.72, 0.46, shade(trav, 1.05), { seg: 44, surf: TG_SURF.travertineAshlar, detail: true });

  const pilCount = 24;
  const pilR = Math.max(0.28, Math.min(0.58, R * 0.014));
  for (let i = 0; i < pilCount; i++) {
    const a = (i / Math.max(1, pilCount)) * Math.PI * 2;
    if (Math.cos(a) > 0.94) continue;
    k.col(Math.cos(a) * R * 1.005, Math.sin(a) * R * 1.005, drum1Y + 0.2, pilR, drum1H - 0.85, "tuscan", shade(trav, 1.03), undefined, true);
  }

  const drum1Top = drum1Y + drum1H;
  k.ring(0, 0, drum1Top - 0.52, R * 1.024, R * 1.024, 1.35, 0.62, shade(marble, 0.99), { seg: 44, surf: TG_SURF.travertineAshlar });
  k.ring(0, 0, drum1Top + 0.1, R * 0.992, R * 0.992, 0.92, 0.98, shade(trav, 1.02), { seg: 44, surf: TG_SURF.travertineAshlar, detail: true });

  // Southern (+u) entrance propylon, bronze sepulcher doors, Res Gestae pillars & twin Flavian obelisks
  const portD = Math.min(3.4, L * 0.04);
  const portW = Math.min(11.6, R * 0.295);
  const portU = R * 0.975;
  const portH = drum1H * 0.9;
  const doorFaceU = portU + portD * 0.5;
  k.box(portU, 0, drum1Y, portD, portW, portH, marble, TG_SURF.grandAshlar);
  k.gable(portU + 0.15, 0, drum1Y + portH, portD + 0.55, portW + 0.7, portW * 0.16, TG_ROMAN_PALETTE.kilnTiles[1], TG_SURF.terracottaRoof, marble, 0);
  k.box(doorFaceU + 0.06, 0, drum1Y, 0.28, portW * 0.36, portH * 0.68, bronze, undefined, undefined, 0, true);
  k.box(doorFaceU + 0.12, 0, drum1Y + portH * 0.68, 0.44, portW * 0.44, 0.42, shade(marble, 1.04), TG_SURF.travertineAshlar, undefined, 0, true);
  for (const sv of [-1, 1]) {
    k.col(doorFaceU + 0.35, sv * portW * 0.32, drum1Y, Math.max(0.28, portW * 0.036), portH * 0.92, "corinthian", marble, undefined, true);
  }
  for (let s = 0; s < 4; s++) {
    const run = 2.6 * (1 - s / 4);
    k.box(doorFaceU + run / 2, 0, y, run, portW * 0.78, (stepH * 2 * (s + 1)) / 4, shade(marble, 0.97), undefined, TG_SURF.marblePaving);
  }
  for (const sv of [-1, 1]) {
    const rgU = Math.min(L * 0.465, doorFaceU + 1.05);
    const rgV = sv * (portW * 0.56 + 1.15);
    k.box(rgU, rgV, y, 1.25, 1.25, 1.35, trav, TG_SURF.travertineAshlar, undefined, 0, true);
    k.cyl(rgU, rgV, y + 1.35, 0.34, 4.1, bronze, 10, 0.31, undefined, undefined, true);
    k.cyl(rgU, rgV, y + 5.45, 0.42, 0.28, gilt, 10, 0.22, undefined, undefined, true);
  }
  const obH = Math.min(14.8, hSafe * 0.37);
  const obU = Math.min(L * 0.425, R * 0.935);
  const obV = Math.min(W * 0.315, R * 0.695);
  for (const sv of [-1, 1]) {
    k.box(obU, sv * obV, y, 3.8, 3.8, 0.16, shade(trav, 0.95), TG_SURF.travertineAshlar, TG_SURF.marblePaving, 0, true);
    k.obelisk(obU, sv * obV, y + 0.16, obH, "#b97a63");
  }

  // Lower evergreen earthen tumulus terrace & ring of 20 spindle cypresses (Strabo 5.3.8)
  const tum1Y = drum1Top - 0.08;
  const tum1H = hSafe * 0.145;
  const R2 = R * 0.625;
  // Concentric structural concrete/brick drum inside the earthen tumulus supporting drum2
  k.cyl(0, 0, tum1Y, R2 * 1.01, tum1H * 0.92, shade(trav, 0.92), 28, R2 * 0.99, TG_SURF.opusTestaceum);
  k.cyl(0, 0, tum1Y, R * 0.955, tum1H, "#597538", 36, R2 * 1.03, TG_SURF.mossVelvet, TG_SURF.shrubFoliage);
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2 + 0.08;
    const rad = R * (0.78 + (i % 2) * 0.055);
    k.cypress(Math.cos(a) * rad, Math.sin(a) * rad, tum1Y + tum1H * (i % 2 === 0 ? 0.44 : 0.28), 7.2 + rng() * 2.6);
  }

  // Second concentric travertine sanctuary drum with engaged Corinthian colonnade
  const drum2Y = tum1Y + tum1H * 0.82;
  const drum2H = hSafe * 0.195;
  k.cyl(0, 0, drum2Y, R2, drum2H, shade(trav, 1.02), 36, undefined, TG_SURF.grandAshlar, TG_SURF.marblePaving);
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    k.col(Math.cos(a) * R2 * 1.012, Math.sin(a) * R2 * 1.012, drum2Y + 0.15, Math.max(0.24, R2 * 0.018), drum2H - 0.6, "corinthian", marble, undefined, true);
  }
  const drum2Top = drum2Y + drum2H;
  k.ring(0, 0, drum2Top - 0.42, R2 * 1.04, R2 * 1.04, 1.15, 0.54, shade(marble, 1.02), { seg: 36, surf: TG_SURF.travertineAshlar });

  // Upper conical tumulus, inner ring of 12 cypresses, summit marble tholos & gilt-bronze Augustus
  const tum2Y = drum2Top - 0.08;
  const tum2H = hSafe * 0.13;
  const R3 = R * 0.22;
  // Concentric structural brick retaining drum inside upper tumulus supporting the summit tholos
  k.cyl(0, 0, tum2Y, R3 * 1.02, tum2H * 0.92, shade(trav, 0.92), 20, R3 * 0.99, TG_SURF.opusTestaceum);
  k.cyl(0, 0, tum2Y, R2 * 0.95, tum2H, "#4f6d34", 32, R3 * 1.06, TG_SURF.mossVelvet, TG_SURF.shrubFoliage);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.18;
    k.cypress(Math.cos(a) * R * 0.43, Math.sin(a) * R * 0.43, tum2Y + tum2H * 0.36, 5.8 + rng() * 1.8);
  }

  const tholosY = tum2Y + tum2H * 0.84;
  const tholosH = hSafe * 0.088;
  k.cyl(0, 0, tholosY, R3, tholosH, marble, 24, undefined, TG_SURF.grandAshlar);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    k.col(Math.cos(a) * R3 * 1.045, Math.sin(a) * R3 * 1.045, tholosY + 0.1, Math.max(0.18, R3 * 0.032), tholosH - 0.35, "corinthian", shade(marble, 1.03), undefined, true);
  }
  k.ring(0, 0, tholosY + tholosH - 0.28, R3 * 1.12, R3 * 1.12, 0.85, 0.38, shade(marble, 1.04), { seg: 24 });

  const domeH = hSafe * 0.072;
  k.steppedDome(0, 0, tholosY + tholosH, R3 * 1.02, domeH, {
    stepCount: 3,
    domeColor: TG_ROMAN_PALETTE.verdigris,
    stepColor: TG_ROMAN_PALETTE.leadDome,
    seg: 24,
  });
  const apexY = tholosY + tholosH + domeH - 0.15;
  k.cyl(0, 0, apexY, R3 * 0.28, hSafe * 0.032, marble, 16, R3 * 0.24, TG_SURF.grandAshlar);
  k.statue(0, 0, apexY + hSafe * 0.032, Math.max(4.4, hSafe * 0.125), gilt, false, false);

  // Tiny Glade moss cushions on parapet coping & climbing ivy on shadowed drum arcs
  for (const ang of [1.1, 2.35, 3.65, 4.95]) {
    k.climbingIvy(Math.cos(ang) * R * 1.002, Math.sin(ang) * R * 1.002, drum1Y + 0.25, drum1H * 0.72, ang);
    k.mossCushions(Math.cos(ang + 0.35) * R * 0.98, Math.sin(ang + 0.35) * R * 0.98, drum1Top + 1.08, 0.9, 0.9, 3, 0.42);
  }
  for (const ang of [1.9, 4.1]) {
    k.climbingIvy(Math.cos(ang) * R2 * 1.005, Math.sin(ang) * R2 * 1.005, drum2Y + 0.2, drum2H * 0.65, ang);
  }

  return k.out;
}

// ---------------------------------------------------------------------------
// Shared Via Lata Single-Bay Triumphal Arch Core (Arches of Claudius & Portogallo)
// ---------------------------------------------------------------------------

interface ViaLataArchSpec {
  marble: string;
  socleColor: string;
  socleSurf: Surface;
  friezeColor: string;
  colColor: string;
  whiteAbacus: boolean;
  bodyFrac: number;
  entFrac: number;
  coreWFrac: number;
  archWFrac: number;
}

interface ViaLataArchMetrics {
  coreL: number;
  coreW: number;
  bodyH: number;
  entH: number;
  atticY: number;
  archW: number;
  archSpring: number;
  pierW: number;
  pierU: number;
}

function buildViaLataArchCore(
  k: TgCityKit,
  L: number,
  W: number,
  H: number,
  y: number,
  spec: ViaLataArchSpec
): ViaLataArchMetrics {
  const coreL = L * 0.94;
  const coreW = W * spec.coreWFrac;
  const bodyH = H * spec.bodyFrac;
  const entH = H * spec.entFrac;
  const archW = Math.min(coreL * spec.archWFrac, Math.max(2.4, coreL - 3.6));
  const archSpring = Math.max(1.2, Math.min(bodyH * 0.45, bodyH - archW / 2 - 0.55));
  const pierW = Math.max(1.2, (coreL - archW) / 2);
  const pierU = archW / 2 + pierW / 2;

  // Via Lata silex basalt roadway, wheel-guard curbs, pier plinths & arch imposts
  k.box(0, 0, y, archW + 0.26, W * 0.94, 0.08, TG_ROMAN_PALETTE.silexBasalt, TG_SURF.silexBasalt);
  for (const su of [-1, 1]) {
    k.box(su * (archW / 2 - 0.14), 0, y + 0.08, 0.26, coreW + 0.22, 0.35, shade(spec.socleColor, 0.92), spec.socleSurf, undefined, 0, true);
    k.box(su * pierU, 0, y, pierW + 0.24, coreW + 0.34, bodyH * 0.135, spec.socleColor, spec.socleSurf);
    k.box(su * pierU, 0, y + archSpring - 0.17, pierW + 0.26, coreW + 0.28, 0.34, shade(spec.marble, 1.04), TG_SURF.travertineAshlar, undefined, 0, true);
  }

  // Main marble archway (wide-front along u; street passes through along v) + keystones
  k.arcade(0, 0, y, coreL, coreW, bodyH, 1, archW, archSpring, spec.marble, 0, TG_SURF.grandAshlar);
  for (const sv of [-1, 1]) {
    k.box(0, sv * (coreW / 2 + 0.07), y + archSpring + archW / 2 - 0.17, 0.54, 0.23, 0.75, shade(spec.marble, 1.05), undefined, undefined, 0, true);
  }

  // Four detached Corinthian columns per facade on pedestals with ressaut entablature blocks
  const colPositions = [-coreL * 0.44, -(archW / 2 + 0.5), archW / 2 + 0.5, coreL * 0.44];
  const colV = W * 0.38;
  const colR = Math.max(0.18, Math.min(0.29, L * 0.024));
  const pedestalH = bodyH * 0.225;
  const colH = bodyH * 0.71;
  for (const sv of [-1, 1]) {
    for (const cu of colPositions) {
      k.box(cu, sv * colV, y, 0.98, 1.02, pedestalH, shade(spec.marble, 0.97), TG_SURF.travertineAshlar, undefined, 0, true);
      k.col(cu, sv * colV, y + pedestalH, colR, colH, "corinthian", spec.colColor);
      if (spec.whiteAbacus) {
        k.box(cu, sv * colV, y + pedestalH + colH - 0.22, 0.92, 0.92, 0.24, shade(spec.marble, 1.05), undefined, undefined, 0, true);
      }
      k.box(cu, sv * colV, y + pedestalH + colH, 1.02, 1.06, bodyH - pedestalH - colH + entH, shade(spec.marble, 1.03), TG_SURF.grandAshlar, undefined, 0, true);
    }
  }

  // Continuous architrave, frieze & projecting dentil cornice
  const entY = y + bodyH;
  k.box(0, 0, entY, coreL + 0.1, coreW + 0.2, entH * 0.36, spec.marble, TG_SURF.grandAshlar);
  k.box(0, 0, entY + entH * 0.36, coreL + 0.22, coreW + 0.3, entH * 0.34, spec.friezeColor);
  k.box(0, 0, entY + entH * 0.7, coreL + 0.54, W * 0.94, entH * 0.3, shade(spec.marble, 1.05), TG_SURF.travertineAshlar);

  return { coreL, coreW, bodyH, entH, atticY: entY + entH, archW, archSpring, pierW, pierU };
}

// ---------------------------------------------------------------------------
// 2. Arch of Claudius on the Aqua Virgo (`a4-arch-claudius`)
// ---------------------------------------------------------------------------

function buildArchClaudius(ctx: MonumentBuildCtx): Solid[] {
  const { p, rng } = ctx;
  const L = Math.max(8, p.L);
  const W = Math.max(4.5, p.W);
  const H = Math.max(9, p.H);
  const y = p.y;
  const k = new TgCityKit(p, rng);

  const marble = mix(ctx.marble, TG_ROMAN_PALETTE.carraraMarble, 0.55);
  const trav = TG_ROMAN_PALETTE.travertine;
  const gilt = TG_ROMAN_PALETTE.giltBronze;

  const m = buildViaLataArchCore(k, L, W, H, y, {
    marble,
    socleColor: shade(trav, 0.94),
    socleSurf: TG_SURF.travertineAshlar,
    friezeColor: shade(marble, 0.92),
    colColor: marble,
    whiteAbacus: false,
    bodyFrac: 0.56,
    entFrac: 0.115,
    coreWFrac: 0.62,
    archWFrac: 0.42,
  });

  // Spandrel victory reliefs & Claudian family portrait niches on the piers
  for (const sv of [-1, 1]) {
    const faceV = sv * (m.coreW / 2 + 0.07);
    for (const su of [-1, 1]) {
      k.box(su * (m.archW * 0.38), faceV, y + m.archSpring + m.archW * 0.34, 0.85, 0.14, 0.85, shade(marble, 0.93), undefined, undefined, 0, true);
      k.box(su * m.pierU, faceV, y + m.bodyH * 0.34, m.pierW * 0.44, 0.16, m.bodyH * 0.36, shade(trav, 0.95), undefined, undefined, 0, true);
      k.box(su * m.pierU, faceV, y + m.bodyH * 0.71, m.pierW * 0.52, 0.22, 0.22, shade(marble, 1.03), undefined, undefined, 0, true);
    }
  }

  // Monumental Aqua Virgo specus attic with CIL VI 920 British conquest tablets
  const atticH = H * 0.175;
  const atticL = m.coreL * 0.98;
  const atticW = m.coreW + 0.52;
  k.box(0, 0, m.atticY, atticL, atticW, atticH, shade(marble, 0.97), TG_SURF.grandAshlar);
  k.box(0, 0, m.atticY + atticH - 0.34, atticL + 0.36, atticW + 0.36, 0.34, shade(marble, 1.04), TG_SURF.travertineAshlar);

  // Express the Aqua Virgo vaulted water channel (specus) entering & exiting the ±u attic flanks
  const topY = m.atticY + atticH;
  const hoodH = H * 0.048;
  for (const su of [-1, 1]) {
    const endU = su * (atticL / 2 + 0.04);
    k.box(endU, 0, m.atticY + atticH * 0.14, 0.16, atticW * 0.44, atticH * 0.62, "#2f3a3e", undefined, undefined, 0, true);
    k.box(endU + su * 0.04, 0, m.atticY + atticH * 0.16, 0.14, atticW * 0.34, atticH * 0.22, TG_ROMAN_PALETTE.ceruleanWater, undefined, undefined, 0, true);
    k.gable(su * atticL * 0.35, 0, topY, atticL * 0.26, atticW * 0.68, hoodH, TG_ROMAN_PALETTE.kilnTiles[2], TG_SURF.terracottaRoof, trav, 0, true);
    k.box(su * atticL * 0.35, 0, topY + hoodH - 0.08, 0.68, 0.68, 0.24, marble, undefined, undefined, 0, true);
    k.statue(su * atticL * 0.35, 0, topY + hoodH + 0.16, Math.min(2.2, H * 0.15), TG_ROMAN_PALETTE.agedBronze, false, false);
  }
  for (const sv of [-1, 1]) {
    const tabV = sv * (atticW / 2 + 0.06);
    k.box(0, tabV, m.atticY + atticH * 0.16, atticL * 0.48, 0.14, atticH * 0.64, "#dfd4be", undefined, undefined, 0, true);
    k.box(0, tabV + sv * 0.04, m.atticY + atticH * 0.46, atticL * 0.42, 0.08, 0.1, gilt, undefined, undefined, 0, true);
  }

  // Triumphal gilt-bronze quadriga of Claudius facing +v along the Via Lata
  k.quadriga(0, 0, topY, Math.min(2.65, L * 0.22, W * 0.43), Math.PI / 2, gilt);

  // Damp Aqua Virgo patina: ivy on shadowed rear piers & exposed moss on cornice ledge and pier base
  for (const su of [-1, 1]) {
    k.climbingIvy(su * m.pierU, -(m.coreW / 2 - 0.02), y + 0.18, m.bodyH * 0.68, -Math.PI / 2);
    k.mossCushions(su * m.pierU, -(atticW / 2 + 0.28), m.atticY + 0.03, 1.3, 0.24, 3, 0.26);
  }
  k.mossCushions(-m.pierU, -(m.coreW / 2 + 0.34), y + 0.04, 1.1, 0.24, 3, 0.26);

  return k.out;
}

// ---------------------------------------------------------------------------
// 3. Arco di Portogallo (`a4-arco-portogallo`)
// ---------------------------------------------------------------------------

function buildArcoPortogallo(ctx: MonumentBuildCtx): Solid[] {
  const { p, rng } = ctx;
  const L = Math.max(8, p.L);
  const W = Math.max(5, p.W);
  const H = Math.max(9, p.H);
  const y = p.y;
  const k = new TgCityKit(p, rng);

  const marble = mix(ctx.marble, TG_ROMAN_PALETTE.carraraMarble, 0.55);
  const trav = TG_ROMAN_PALETTE.travertineWarm;
  const peperino = TG_ROMAN_PALETTE.peperino;
  const verdeAntico = mix(TG_ROMAN_PALETTE.cipollino, "#7e9a83", 0.42);
  const gilt = TG_ROMAN_PALETTE.giltBronze;

  const m = buildViaLataArchCore(k, L, W, H, y, {
    marble,
    socleColor: shade(peperino, 1.06),
    socleSurf: TG_SURF.rusticAshlar,
    friezeColor: trav,
    colColor: verdeAntico,
    whiteAbacus: true,
    bodyFrac: 0.53,
    entFrac: 0.105,
    coreWFrac: 0.6,
    archWFrac: 0.44,
  });

  // Twin Hadrianic historical reliefs (Apotheosis of Sabina & Adlocutio) framed between pier columns
  for (const sv of [-1, 1]) {
    const faceV = sv * (m.coreW / 2 + 0.07);
    for (const su of [-1, 1]) {
      k.box(su * m.pierU, faceV, y + m.bodyH * 0.26, m.pierW * 0.56, 0.18, m.bodyH * 0.44, shade(trav, 0.96), TG_SURF.travertineAshlar, undefined, 0, true);
      k.box(su * m.pierU, faceV + sv * 0.05, y + m.bodyH * 0.3, m.pierW * 0.42, 0.12, m.bodyH * 0.36, TG_ROMAN_PALETTE.limewashOchre, undefined, undefined, 0, true);
      k.box(su * m.pierU, faceV + sv * 0.04, y + m.bodyH * 0.71, m.pierW * 0.62, 0.24, 0.22, shade(marble, 1.04), undefined, undefined, 0, true);
    }
  }

  // Signature central projecting triangular Classical pediments (Sangallo & Fontana pre-1662 drawings)
  const pedSpan = Math.min(m.coreL * 0.68, m.archW + 2.2);
  const pedimentH = H * 0.095;
  for (const sv of [-1, 1]) {
    k.gable(0, sv * (m.coreW / 2 + 0.22), m.atticY, 1.12, pedSpan, pedimentH, TG_ROMAN_PALETTE.kilnTiles[1], TG_SURF.terracottaRoof, marble, Math.PI / 2);
    k.box(0, sv * (m.coreW / 2 + 0.8), m.atticY + pedimentH * 0.26, 0.65, 0.14, 0.65, gilt, undefined, undefined, 0, true);
    for (const su of [-1, 1]) {
      k.cyl(su * (pedSpan / 2 - 0.1), sv * (m.coreW / 2 + 0.45), m.atticY, 0.18, 0.68, gilt, 6, 0.06, undefined, undefined, true);
    }
  }

  // Tall travertine-quoined attic with blind niche bays, sagging 6-swatch kiln roof & Hadrian statue
  const atticH = H * 0.205;
  const atticL = m.coreL * 0.92;
  const atticW = m.coreW * 0.88;
  k.quoinedWallBox(0, 0, m.atticY, atticL, atticW, atticH, {
    wallColor: trav,
    quoinColor: marble,
    surf: TG_SURF.travertineAshlar,
    floors: 1,
    quoins: true,
  });
  for (const sv of [-1, 1]) {
    for (const su of [-1, 1]) {
      k.box(su * atticL * 0.33, sv * (atticW / 2 + 0.06), m.atticY + atticH * 0.22, atticL * 0.16, 0.14, atticH * 0.54, shade(peperino, 0.92), undefined, undefined, 0, true);
    }
  }

  const roofH = H * 0.088;
  k.saggingGableRoof(0, 0, m.atticY + atticH, atticL * 0.92, atticW * 0.92, roofH, {
    roofColor: ctx.roof,
    gableWallColor: marble,
    sagAmount: 0.14,
    eaveOverhang: 0.3,
    segments: 2,
    antefixes: true,
  });
  k.box(0, 0, m.atticY + atticH + roofH - 0.12, 1.55, 1.25, 0.42, marble, TG_SURF.travertineAshlar, undefined, 0, true);
  k.statue(0, 0, m.atticY + atticH + roofH + 0.28, Math.min(2.4, H * 0.145), gilt, false, false);

  // Cozy Tiny Glade ivy on shadowed pier backs & exposed moss cushions on cornice ledge and pier base
  for (const su of [-1, 1]) {
    k.climbingIvy(su * m.pierU, -(m.coreW / 2 - 0.02), y + 0.16, m.bodyH * 0.66, -Math.PI / 2);
    k.mossCushions(su * m.pierU, atticW / 2 + 0.38, m.atticY + 0.03, 1.3, 0.3, 3, 0.28);
  }
  k.mossCushions(m.pierU, -(m.coreW / 2 + 0.34), y + 0.04, 1.2, 0.24, 3, 0.26);

  return k.out;
}

// ---------------------------------------------------------------------------
// 4. Temple of Sol Invictus (`a4-temple-sol`)
// ---------------------------------------------------------------------------

function buildTempleSolInvictus(ctx: MonumentBuildCtx): Solid[] {
  const { p, rng, lm } = ctx;
  const L = Math.max(24, p.L);
  const W = Math.max(18, p.W);
  const H = Math.max(14, p.H);
  const y = p.y;
  const k = new TgCityKit(p, rng);

  const marble = mix(ctx.marble, TG_ROMAN_PALETTE.carraraMarble, 0.55);
  const trav = TG_ROMAN_PALETTE.travertine;
  const porph = TG_ROMAN_PALETTE.porphyry;
  const giallo = TG_ROMAN_PALETTE.gialloAntico;
  const gilt = TG_ROMAN_PALETTE.giltBronze;
  const order = ctx.order;
  const nFront = Math.max(6, Math.min(10, lm?.columns ?? 8));

  const podH = Math.max(2.8, H * 0.17);
  const entH = H * 0.115;
  const roofH = Math.min(H * 0.24, W * 0.135);
  const colH = Math.max(6.0, H - podH - entH - roofH);

  // Molded Roman temple podium inset cleanly inside L x W with sacred flank cypress verges
  const podL = Math.max(16, L - 1.2);
  const podW = Math.max(12, W - 4.4);
  const { topY, stairDepth } = k.steppedPodium(0, 0, y, podL, podW, podH, {
    stoneColor: trav,
    marbleColor: marble,
    frontStairs: true,
    stairWidthFrac: 0.68,
    parotidStatues: true,
  });

  // Porphyry parotid incense braziers & axial marble-and-gilt Altar of Sol Invictus (clear of central shafts)
  const cheekW = Math.max(0.8, (podW * 0.32) / 2);
  for (const sv of [-1, 1]) {
    const cv = sv * (podW / 2 - cheekW / 2);
    k.box(podL / 2 - stairDepth + 1.2, cv, topY, 1.15, 1.15, 1.25, porph, TG_SURF.grandAshlar, undefined, 0, true);
    k.cyl(podL / 2 - stairDepth + 1.2, cv, topY + 1.25, 0.42, 0.42, gilt, 8, 0.55, undefined, undefined, true);
  }
  const altarU = podL / 2 - stairDepth - 0.15;
  k.box(altarU, 0, topY, 1.55, 2.2, 1.15, marble, TG_SURF.grandAshlar, undefined, 0, true);
  k.box(altarU, 0, topY + 1.15, 1.25, 1.9, 0.24, gilt, undefined, undefined, 0, true);

  // Octastyle Corinthian peripteral colonnade with Palmyrene-spoils porphyry & giallo antico pronaos
  const uMin = -podL / 2 + 1.85;
  const uMax = podL / 2 - stairDepth - 1.85;
  const vHalf = podW / 2 - 1.45;
  const sp = (vHalf * 2) / Math.max(1, nFront - 1);
  const colR = Math.max(0.36, Math.min(0.82, sp * 0.165));

  k.colRow(uMax, -vHalf, uMax, vHalf, nFront, topY, colH, colR, order, marble);
  for (const rowIdx of [1, 2]) {
    const ru = uMax - sp * rowIdx;
    if (ru < uMin + sp * 2) continue;
    for (const sv of [-1, 1]) {
      k.col(ru, sv * (vHalf - sp), topY, colR * 0.96, colH, order, rowIdx === 1 ? porph : giallo);
      if (nFront >= 8) {
        k.col(ru, sv * (vHalf - sp * 2), topY, colR * 0.96, colH, order, rowIdx === 1 ? giallo : porph);
      }
    }
  }
  const nSide = Math.max(5, Math.round((uMax - uMin) / Math.max(1, sp)));
  for (const sv of [-1, 1]) {
    k.colRow(uMin, sv * vHalf, uMax - sp, sv * vHalf, nSide, topY, colH, colR, order, marble);
  }
  k.colRow(uMin, -vHalf + sp, uMin, vHalf - sp, Math.max(2, nFront - 2), topY, colH, colR, order, marble);

  // Polychrome Aurelianic cella, porphyry dado, gilded-bronze sanctuary doors & gilt-domed cult apse
  const cellaFront = uMax - sp * 2.45;
  const cellaBack = uMin + sp * 1.2;
  const cellaL = Math.max(8, cellaFront - cellaBack);
  const cellaU = (cellaFront + cellaBack) / 2;
  const cellaW = Math.max(8, (vHalf - sp * 1.05) * 2);

  k.box(cellaU, 0, topY, cellaL, cellaW, colH, shade(marble, 0.96), TG_SURF.grandAshlar);
  k.box(cellaU, 0, topY + 0.04, cellaL + 0.14, cellaW + 0.14, colH * 0.17, porph, TG_SURF.grandAshlar, undefined, 0, true);
  k.box(cellaU, 0, topY + colH * 0.58, cellaL + 0.18, cellaW + 0.18, 0.45, giallo, TG_SURF.travertineAshlar, undefined, 0, true);
  const nPil = Math.max(4, Math.round(cellaL / Math.max(1, sp)));
  for (const sv of [-1, 1]) {
    k.colRow(cellaBack + 1.2, sv * (cellaW / 2 + 0.08), cellaFront - 1.2, sv * (cellaW / 2 + 0.08), nPil, topY + colH * 0.17, colH * 0.83, colR * 0.52, order, shade(marble, 1.02));
  }

  const doorW = Math.min(5.8, cellaW * 0.26);
  const doorH = colH * 0.72;
  k.box(cellaFront + 0.22, 0, topY, 0.42, doorW + 1.35, doorH + 0.85, marble, TG_SURF.grandAshlar, undefined, 0, true);
  k.box(cellaFront + 0.34, 0, topY + doorH + 0.65, 0.72, doorW + 2.1, 0.52, shade(marble, 1.04), undefined, undefined, 0, true);
  k.box(cellaFront + 0.36, 0, topY + 0.1, 0.22, doorW, doorH, TG_ROMAN_PALETTE.agedBronze, undefined, undefined, 0, true);
  k.box(cellaFront + 0.44, 0, topY + doorH * 0.52, 0.12, doorW * 0.82, 0.26, gilt, undefined, undefined, 0, true);
  for (const sv of [-1, 1]) {
    k.col(cellaFront + 0.68, sv * (doorW / 2 + 0.72), topY, 0.26, doorH + 0.65, "corinthian", porph, undefined, true);
  }

  const apseR = Math.min(cellaW * 0.33, sp * 0.88);
  k.cyl(cellaBack, 0, topY, apseR, colH * 0.86, shade(marble, 0.97), 18, undefined, TG_SURF.grandAshlar);
  k.dome(cellaBack, 0, topY + colH * 0.86, apseR * 0.98, apseR * 0.5, gilt, 18, TG_SURF.metalDome);

  // Three-part Aurelianic entablature (marble architrave, porphyry & gilt solar frieze, dentil cornice)
  const entU = (uMin + uMax) / 2;
  const entL = uMax - uMin + colR * 2.5;
  const entW = vHalf * 2 + colR * 2.5;
  const entY = topY + colH;
  k.box(entU, 0, entY, entL, entW, entH * 0.38, marble, TG_SURF.grandAshlar);
  k.box(entU, 0, entY + entH * 0.38, entL + 0.16, entW + 0.16, entH * 0.34, porph);
  k.box(entU, 0, entY + entH * 0.72, entL + 0.82, entW + 0.82, entH * 0.28, shade(marble, 1.04), TG_SURF.travertineAshlar);

  const nBoss = Math.max(5, nFront * 2 - 1);
  for (let i = 0; i < nBoss; i++) {
    const bv = -entW * 0.44 + (entW * 0.88 * i) / Math.max(1, nBoss - 1);
    k.box(entU + entL / 2 + 0.14, bv, entY + entH * 0.47, 0.16, 0.38, 0.38, gilt, undefined, undefined, 0, true);
  }

  // Sagging 6-swatch kiln terracotta roof, radiate Sol Invictus tympanum & apex Solar Quadriga
  const roofY = entY + entH;
  k.saggingGableRoof(entU, 0, roofY, entL + 0.25, entW + 0.25, roofH, {
    roofColor: ctx.roof,
    gableWallColor: marble,
    sagAmount: 0.26,
    eaveOverhang: 0.42,
    segments: 4,
    antefixes: true,
  });

  const pedFaceDist = (entL + 1.09) / 2;
  for (const su of [-1, 1]) {
    const pu = entU + su * (pedFaceDist + 0.08);
    k.box(pu, 0, roofY + 0.22, 0.22, entW * 0.48, roofH * 0.42, shade(marble, 0.94), undefined, undefined, 0, true);
    if (su > 0) {
      k.box(pu + 0.14, 0, roofY + roofH * 0.24, 0.2, 2.2, 2.2, gilt, undefined, undefined, 0, true);
      k.box(pu + 0.18, 0, roofY + roofH * 0.14, 0.16, 4.4, 0.32, gilt, undefined, undefined, 0, true);
      k.box(pu + 0.18, 0, roofY + roofH * 0.22, 0.16, 0.32, 3.1, gilt, undefined, undefined, 0, true);
    }
    for (const sv of [-1, 1]) {
      const av = sv * (entW / 2 + 0.32);
      k.box(pu, av, roofY, 0.68, 0.68, 0.52, marble, undefined, undefined, 0, true);
      k.cyl(pu, av, roofY + 0.52, 0.28, 1.05, gilt, 6, 0.08, undefined, undefined, true);
    }
  }
  k.quadriga(entU + pedFaceDist - 0.15, 0, roofY + roofH - 0.16, Math.min(3.6, W * 0.092), 0, gilt);

  // Sacred flanking cypress grove & Tiny Glade weathering along the travertine podium flanks
  const vergeV = W / 2 - 1.15;
  for (const sv of [-1, 1]) {
    k.cypress(-L * 0.34, sv * vergeV, y, 8.6 + rng() * 1.4);
    k.cypress(L * 0.34, sv * vergeV, y, 8.4 + rng() * 1.2);
    k.climbingIvy(-podL * 0.38, sv * (podW / 2 + 0.04), y + 0.18, podH * 0.78, sv > 0 ? Math.PI / 2 : -Math.PI / 2);
    k.mossCushions(0, sv * (podW / 2 + 0.36), y + 0.06, podL * 0.55, 0.55, 4, 0.38);
  }

  return k.out;
}

// ---------------------------------------------------------------------------
// Exported Monument Blueprint Shard (`m47`)
// ---------------------------------------------------------------------------

export const MONUMENT_SHARD_M47: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a4-mausoleum-augustus",
      title: "Mausoleum of Augustus",
      latinName: "Mausoleum Augusti",
      category: "monument",
      culture: "roman",
      eraSpan: [-23, 2100],
      landmarkIds: ["a4-mausoleum-augustus"],
      dimensionsM: [87, 87, 40],
      materials: ["Tivoli travertine", "Carrara marble", "Egyptian red granite", "gilt bronze", "verdigris lead", "cypress turf"],
      tinyGladeDetails: [
        "Concentric travertine drums with engaged pilasters, stringcourses, and cornice parapets",
        "South entrance propylon with recessed bronze doors, twin Res Gestae bronze pillars, and Flavian obelisks",
        "Two terraced evergreen earthen tumuli planted with 32 spindle cypresses and summit stepped verdigris cupola",
        "Colossal gilt-bronze Augustus crowning the marble tholos, plus climbing ivy and parapet moss cushions",
      ],
      historicalSources: [
        "Strabo, Geography 5.3.8; Suetonius, Divus Augustus 100.4 & 101.4",
        "Platner-Ashby, Topographical Dictionary of Ancient Rome (Mausoleum Augusti, pp. 332-336)",
        "LTUR III, pp. 234-239; Claridge, Rome, pp. 204-208; Lanciani FUR pl. 8",
      ],
      districtTag: "Campus Martius (Regio IX)",
      audit: {
        passed: true,
        auditedBy: "critic-c08",
        vertexCount: 26418,
        triangleCount: 12460,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Elevated drum parapet moss cushions onto the travertine parapet coping clear of the tumulus slope; verified Strabo 5.3.8 concentric drums, 32 spindle cypresses, Res Gestae pillars, twin Flavian obelisks, and gilt Augustus.",
      },
    },
    build: buildMausoleumAugustus,
  },
  {
    meta: {
      id: "monument:rome:a4-arch-claudius",
      title: "Arch of Claudius (on the Aqua Virgo)",
      latinName: "Arcus Claudii (Aqua Virgo)",
      category: "monument",
      culture: "roman",
      eraSpan: [52, 1100],
      landmarkIds: ["a4-arch-claudius"],
      dimensionsM: [12, 6, 14],
      materials: ["Carrara marble", "Tivoli travertine", "silex basalt", "kiln terracotta specus cap", "gilt and aged bronze"],
      tinyGladeDetails: [
        "Single-bay marble triumphal arch over a silex basalt Via Lata roadbed with eight detached Corinthian columns",
        "Monumental Aqua Virgo vaulted water specus expressed on the attic flanks with terracotta hoods",
        "Framed CIL VI 920 British conquest tabula ansata inscription with gilt trim",
        "Gilt-bronze quadriga of Claudius flanked by British trophies, plus damp-fed ivy and cornice moss",
      ],
      historicalSources: [
        "CIL VI 920 (ILS 216, Capitoline Museums); Cassius Dio 60.22",
        "Platner-Ashby (Arcus Claudii, pp. 35-36); LTUR I, pp. 85-86",
        "Claridge, Rome, pp. 214-215; Lanciani FUR pl. 15",
      ],
      districtTag: "Via Lata (Regio VII / IX)",
      audit: {
        passed: true,
        auditedBy: "critic-c08",
        vertexCount: 6096,
        triangleCount: 2936,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Added dimension floors and relocated buried cornice and ground moss cushions onto the exposed cornice ledge and pier base; verified Aqua Virgo vaulted water specus, CIL VI 920 inscription, and Via Lata quadriga.",
      },
    },
    build: buildArchClaudius,
  },
  {
    meta: {
      id: "monument:rome:a4-arco-portogallo",
      title: "Arco di Portogallo",
      latinName: "Arcus Hadriani (Arco di Portogallo)",
      category: "monument",
      culture: "roman",
      eraSpan: [130, 1662],
      landmarkIds: ["a4-arco-portogallo"],
      dimensionsM: [12, 7, 15],
      materials: ["Carrara marble", "Cipollino / Verde Antico marble", "peperino tufa", "travertine", "kiln terracotta", "gilt bronze"],
      tinyGladeDetails: [
        "Paired Cipollino / Verde Antico Corinthian columns on Carrara pedestals with white marble abaci",
        "Framed Hadrianic historical reliefs (Apotheosis of Sabina and Adlocutio) set between pier columns",
        "Central projecting triangular Classical pediments recorded in Sangallo's and Fontana's pre-1662 drawings",
        "Travertine-quoined attic under a sagging 6-swatch kiln roof with Hadrian summit statue, ivy, and moss",
      ],
      historicalSources: [
        "Platner-Ashby (Arcus de Portogallo, p. 33); Lanciani, Destruction of Ancient Rome & FUR pl. 15",
        "LTUR I, pp. 77-79; Claridge, Rome, pp. 210 & 268",
        "Giuliano da Sangallo & Carlo Fontana pre-1662 drawings; Capitoline Hadrianic reliefs",
      ],
      districtTag: "Via Lata (Regio VII / IX)",
      audit: {
        passed: true,
        auditedBy: "critic-c08",
        vertexCount: 6192,
        triangleCount: 2988,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Added dimension floors and relocated buried attic and pier-socle moss cushions onto exposed cornice ledges and ground verges; verified Sangallo/Fontana triangular pediments, verde antico shafts, and quoined sagging-roof attic.",
      },
    },
    build: buildArcoPortogallo,
  },
  {
    meta: {
      id: "monument:rome:a4-temple-sol",
      title: "Temple of Sol Invictus",
      latinName: "Templum Solis Invicti",
      category: "monument",
      culture: "roman",
      eraSpan: [274, 1600],
      landmarkIds: ["a4-temple-sol"],
      dimensionsM: [60, 40, 25],
      materials: ["Carrara marble", "Egyptian porphyry", "giallo antico marble", "travertine", "kiln terracotta", "gilt bronze"],
      tinyGladeDetails: [
        "Stepped podium with parotid bronze statues, porphyry braziers, and axial marble-and-gilt Solar Altar",
        "Octastyle Corinthian peristyle with polychrome Palmyrene-spoils porphyry and giallo antico pronaos shafts",
        "Aurelianic cella with porphyry dado, gilded-bronze sanctuary doors, and gilt-domed rear cult apse",
        "Porphyry-and-gilt rosette frieze, sagging 6-swatch kiln roof with antefixes, Sol tympanum, and Solar Quadriga",
      ],
      historicalSources: [
        "Historia Augusta, Vita Aureliani 25.6, 35.3 & 39.2; Zosimus 1.61; Chronographer of 354 (25 Dec)",
        "Platner-Ashby (Sol, Templum, pp. 491-493); LTUR IV, pp. 331-333",
        "Andrea Palladio 16th-century measured reconstruction; Lanciani FUR pl. 15",
      ],
      districtTag: "Campus Agrippae (Regio VII Via Lata)",
      audit: {
        passed: true,
        auditedBy: "critic-c08",
        vertexCount: 16704,
        triangleCount: 8188,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Added dimension floors and cleared axial Solar Altar cleanly between the two central Corinthian column bases on the upper stair landing; verified Palmyrene polychrome pronaos, radiate Sol tympanum, and gilt apse dome.",
      },
    },
    build: buildTempleSolInvictus,
  },
];
