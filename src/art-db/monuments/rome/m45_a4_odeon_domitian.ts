// Tiny Glade 3D Monument Blueprints — Rome Shard M45 (Central Campus Martius Imperial Complex)
// Bespoke historical models for Odeon of Domitian, Hadrianeum, Temple of Matidia, and Column of Marcus Aurelius.

import {
  makeFacadeSurf,
  TG_ROMAN_PALETTE,
  TG_SURF,
  TgCityKit,
} from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { FACADE, mix, shade, type Solid } from "@/worlds/cities/engine/solids";

/**
 * 1. Odeon of Domitian (Odeum Domitiani, c. AD 86)
 * Semicircular roofed concert hall for the Capitoline Games: 2-tier travertine arcaded cavea
 * (traced today by Palazzo Massimo alle Colonne), stepped Carrara seating, watertight radial
 * 6-swatch kiln terracotta acoustic roof + cupola, polychrome columnar scaenae frons, quoined
 * versurae wings, and rear porticus post scaenam.
 */
function buildOdeonOfDomitian(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(24, ctx.p.L);
  const W = Math.max(16, ctx.p.W);
  const H = Math.max(12, ctx.p.H);
  const y = ctx.p.y;
  const trav = mix(ctx.stone, TG_ROMAN_PALETTE.travertine, 0.55);
  const travWarm = TG_ROMAN_PALETTE.travertineWarm;
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const roofC = ctx.roof;

  // Cavea diameter spans L (along u), depth spans W (along v); curved exterior sweeps toward -v
  const vCenter = W * 0.13;
  const rx = L * 0.455;
  const rz = W * 0.59;
  const wallTh = Math.min(2.6, Math.max(1.6, Math.min(rx, rz) * 0.065));
  const bays = Math.max(16, Math.min(34, Math.round((Math.PI * (rx + rz)) / 10.5)));

  // Grounded travertine plinth under semicircular cavea & paved stage precinct
  const plinthH = 1.15;
  k.ring(0, vCenter, y, rx + 0.5, rz + 0.5, wallTh + 1.2, plinthH, shade(trav, 0.93), {
    a0: Math.PI, a1: Math.PI * 2, seg: bays, surf: TG_SURF.travertineAshlar, top: TG_SURF.marblePaving,
  });
  const stagePadD = W * 0.35;
  k.box(0, vCenter + stagePadD * 0.48, y, L * 0.88, stagePadD, 0.85, shade(trav, 0.94), TG_SURF.travertineAshlar, TG_SURF.marblePaving);

  // Two-tier travertine arcaded cavea facade (Tuscan lower, Ionic upper with Muse statues) + attic
  const wallBaseY = y + plinthH;
  const tier1H = H * 0.34;
  const tier2H = H * 0.30;
  const atticH = Math.max(1.4, H * 0.09);
  const arcRx = rx - wallTh * 0.5;
  const arcRz = rz - wallTh * 0.5;
  k.ellipseArcadeTier(0, vCenter, wallBaseY, arcRx, arcRz, tier1H, bays, wallTh, trav, {
    a0: Math.PI, a1: Math.PI * 2, archW: 0.58, archH: 0.52, order: "tuscan", colColor: shade(trav, 1.04), surf: TG_SURF.travertineAshlar,
  });
  k.ellipseArcadeTier(0, vCenter, wallBaseY + tier1H, arcRx, arcRz, tier2H, bays, wallTh * 0.92, shade(trav, 1.02), {
    a0: Math.PI, a1: Math.PI * 2, archW: 0.56, archH: 0.50, order: "ionic", colColor: marble, statuesInArches: true, surf: TG_SURF.travertineAshlar,
  });
  const atticY = wallBaseY + tier1H + tier2H;
  k.ring(0, vCenter, atticY, rx, rz, wallTh * 0.85, atticH, travWarm, {
    a0: Math.PI, a1: Math.PI * 2, seg: bays, surf: makeFacadeSurf(FACADE.temple, atticH, atticY, 3.8, false),
  });
  k.ring(0, vCenter, atticY + atticH - 0.35, rx + 0.55, rz + 0.55, wallTh + 0.9, 0.48, shade(trav, 1.06), {
    a0: Math.PI, a1: Math.PI * 2, seg: bays, surf: TG_SURF.travertineAshlar,
  });

  // Interior stepped Carrara marble cavea & opus-sectile orchestra floor (cleanly beneath roof shell)
  const seatSteps = 7;
  const maxSeatH = Math.max(4.0, atticY - y - 1.4);
  for (let i = 0; i < seatSteps; i++) {
    const f = i / Math.max(1, seatSteps);
    const sRx = rx - wallTh - rx * 0.62 * f;
    const sRz = rz - wallTh - rz * 0.62 * f;
    const sTh = Math.max(0.8, Math.min(sRx, sRz) * 0.16);
    k.ring(0, vCenter, y + 0.3, sRx, sRz, sTh, 1.1 + maxSeatH * (1 - f), shade(marble, i === 3 ? 0.9 : 0.99 - f * 0.04), {
      a0: Math.PI, a1: Math.PI * 2, seg: 28, surf: TG_SURF.travertineAshlar, top: TG_SURF.marblePaving,
    });
  }
  const orchR = Math.max(3.5, Math.min(rx, rz) * 0.28);
  k.cyl(0, vCenter - orchR * 0.25, y, orchR, 0.42, TG_ROMAN_PALETTE.gialloAntico, 22, undefined, TG_SURF.opusSectileSquare, TG_SURF.opusSectileSquare);

  // Watertight stepped radial kiln-terracotta acoustic roof shell + central acoustic cupola monitor
  const roofBaseY = atticY + atticH;
  const roofShellH = Math.max(2.8, H * 0.19);
  const roofTiers = 6;
  for (let i = 0; i < roofTiers; i++) {
    const t0 = i / Math.max(1, roofTiers);
    const tRx = Math.max(4.5, (rx + 0.5) * (1 - t0 * 0.78));
    const tRz = Math.max(3.8, (rz + 0.5) * (1 - t0 * 0.78));
    const tTh = Math.max(1.2, Math.min(tRx, tRz) * 0.42);
    k.ring(0, vCenter, roofBaseY + t0 * roofShellH * 0.88, tRx, tRz, tTh, roofShellH / Math.max(1, roofTiers) + 0.28, mix(roofC, k.pickKilnTile(), 0.42), {
      a0: Math.PI, a1: Math.PI * 2, seg: 30, surf: TG_SURF.terracottaRoof, top: TG_SURF.terracottaRoof,
    });
  }
  const crownY = roofBaseY + roofShellH * 0.88;
  k.box(0, vCenter - rz * 0.14, crownY - 0.15, rx * 0.52, rz * 0.30, 0.45, shade(roofC, 0.96), TG_SURF.terracottaRoof, TG_SURF.terracottaRoof);
  k.cyl(0, vCenter - rz * 0.16, crownY + 0.25, Math.min(rx, rz) * 0.21, 1.15, travWarm, 20, undefined, TG_SURF.travertineAshlar);
  k.bellConicalRoof(0, vCenter - rz * 0.16, crownY + 1.4, Math.min(rx, rz) * 0.22, 1.95, shade(roofC, 0.94), TG_SURF.terracottaRoof, 20, TG_ROMAN_PALETTE.giltBronze);

  // Pulpitum stage, monumental two-story columnar Scaenae Frons, and quoined Versurae towers
  const stageHouseV = vCenter + W * 0.11;
  const stageHouseD = W * 0.17;
  const stageHouseW = L * 0.74;
  const stageH = H * 0.80;
  k.box(0, vCenter + W * 0.01, y + 0.85, stageHouseW * 0.88, W * 0.06, 1.25, marble, TG_SURF.grandAshlar, TG_SURF.marblePaving);
  k.box(0, stageHouseV, y + 0.85, stageHouseW, stageHouseD, stageH, trav, TG_SURF.grandAshlar);
  k.arcade(0, stageHouseV - stageHouseD * 0.5 + 0.5, y + 0.85, stageHouseW * 0.62, 1.4, stageH * 0.44, 3, Math.min(4.8, stageHouseW * 0.11), stageH * 0.22, marble, 0, TG_SURF.grandAshlar, true);

  const sfCols = Math.max(8, Math.min(16, Math.round(stageHouseW / 5.4)));
  const sfV = stageHouseV - stageHouseD * 0.5 - 0.55;
  const sfLowH = stageH * 0.38;
  const sfEntH = stageH * 0.06;
  const sfHighH = stageH * 0.34;
  k.colRow(-stageHouseW * 0.42, sfV, stageHouseW * 0.42, sfV, sfCols, y + 2.1, sfLowH, 0.42, "corinthian", TG_ROMAN_PALETTE.cipollino);
  k.box(0, sfV + 0.22, y + 2.1 + sfLowH, stageHouseW * 0.88, 1.25, sfEntH, marble, TG_SURF.grandAshlar);
  k.colRow(-stageHouseW * 0.42, sfV, stageHouseW * 0.42, sfV, sfCols, y + 2.1 + sfLowH + sfEntH, sfHighH, 0.36, "corinthian", TG_ROMAN_PALETTE.gialloAntico);
  k.box(0, sfV + 0.22, y + 2.1 + sfLowH + sfEntH + sfHighH, stageHouseW * 0.88, 1.25, sfEntH, shade(marble, 1.03), TG_SURF.grandAshlar);
  k.statue(0, vCenter + W * 0.01, y + 2.1, 3.2, TG_ROMAN_PALETTE.giltBronze, false, true);
  k.saggingGableRoof(0, stageHouseV, y + 0.85 + stageH, stageHouseW + 0.4, stageHouseD + 0.4, Math.max(2.6, stageHouseD * 0.32), {
    roofColor: roofC, gableWallColor: trav, segments: 4, antefixes: true,
  });

  const versW = L * 0.11;
  const versD = stageHouseD * 1.15;
  const versH = stageH * 0.94;
  for (const su of [-1, 1]) {
    const vu = su * (stageHouseW * 0.5 + versW * 0.46);
    k.quoinedWallBox(vu, stageHouseV - 0.4, y + 0.85, versW, versD, versH, {
      wallColor: travWarm, quoinColor: trav, dadoColor: TG_ROMAN_PALETTE.pompeianOchre, floors: 3,
    });
    k.hip(vu, stageHouseV - 0.4, y + 0.85 + versH, versW + 0.5, versD + 0.5, 2.2, k.pickKilnTile(), TG_SURF.terracottaRoof);
  }

  // Porticus post scaenam (rear travertine promenade facing Stadium of Domitian) + Tiny Glade accents
  const portV = stageHouseV + stageHouseD * 0.5 + W * 0.06;
  const portW = stageHouseW * 0.94;
  const portD = W * 0.105;
  const portH = H * 0.36;
  k.colRow(-portW * 0.48, portV + portD * 0.36, portW * 0.48, portV + portD * 0.36, Math.max(10, Math.min(20, Math.round(portW / 4.2))), y + 0.85, portH, 0.38, "ionic", trav);
  k.box(0, portV, y + 0.85 + portH, portW + 0.4, portD + 0.2, 0.75, marble, TG_SURF.travertineAshlar);
  k.saggingGableRoof(0, portV, y + 1.6 + portH, portW + 0.4, portD + 0.3, 1.85, {
    roofColor: shade(roofC, 0.95), gableWallColor: trav, segments: 3, antefixes: true,
  });

  for (const su of [-1, 1]) {
    k.cypress(su * (L * 0.43), W * 0.36, y, Math.min(11.5, H * 0.55));
    k.statue(su * (portW * 0.34), portV + portD * 0.52, y + 0.85, 2.6, TG_ROMAN_PALETTE.agedBronze, false, true);
    k.mossCushions(su * (L * 0.32), portV + portD * 0.4, y + 0.88, 3.2, 1.2, 4, 0.38);
    k.climbingIvy(su * rx * Math.SQRT1_2, vCenter - rz * Math.SQRT1_2, y + plinthH, tier1H * 0.78, su > 0 ? -Math.PI * 0.25 : -Math.PI * 0.75);
  }
  k.mossCushions(0, vCenter - rz + 0.2, y + plinthH + 0.05, 6.0, 0.8, 5, 0.42);
  return k.out;
}

/**
 * 2. Temple of the Deified Hadrian — Hadrianeum (Templum Divi Hadriani, dedicated AD 145)
 * Octastyle peripteral Corinthian temple (8 × 13 Proconnesian marble columns) on a 4m peperino-and-marble
 * podium with alternating Province & Trophy relief panels, convex pulvinated Antonine frieze, coffered
 * vault cella hint, pedimented kiln roof, apex gilt quadriga, and east sacrificial forecourt.
 */
function buildHadrianeum(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(20, ctx.p.L);
  const W = Math.max(14, ctx.p.W);
  const H = Math.max(12, ctx.p.H);
  const y = ctx.p.y;
  const marble = mix(ctx.marble, TG_ROMAN_PALETTE.carraraMarble, 0.6);
  const peperino = mix(TG_ROMAN_PALETTE.peperino, TG_ROMAN_PALETTE.travertine, 0.58);
  const roofC = ctx.roof;

  // Grounded marble precinct apron + 4m marble-clad peperino podium with east stairs & parotids
  const apronH = 0.28;
  k.box(0, 0, y, L - 0.5, W - 0.5, apronH, shade(marble, 0.94), TG_SURF.travertineAshlar, TG_SURF.marblePaving);

  const podL = L - 4.6;
  const podW = W - 1.4;
  const uPod = -1.4;
  const podH = Math.max(3.2, H * 0.185);
  const { topY, stairDepth } = k.steppedPodium(uPod, 0, y + apronH, podL, podW, podH, {
    stoneColor: peperino, marbleColor: marble, frontStairs: true, stairWidthFrac: 0.72, parotidStatues: true,
  });

  const dieL = Math.max(8, podL - stairDepth);
  const dieW = podW;
  const uDie = uPod - stairDepth * 0.5;
  const uBack = uDie - dieL * 0.5;
  const uFront = uDie + dieL * 0.5;

  // Signature Hadrianeum sculpted Province & Trophy relief slabs along both podium flanks
  const nPanels = 12;
  const panelSpan = Math.max(4, dieL - 2.6);
  for (const sv of [-1, 1]) {
    const pv = sv * (dieW * 0.5 + 0.06);
    for (let i = 0; i < nPanels; i++) {
      const pu = uBack + 1.3 + (panelSpan * (i + 0.5)) / Math.max(1, nPanels);
      k.box(pu, pv, y + apronH + podH * 0.24, Math.max(0.8, (panelSpan / Math.max(1, nPanels)) * 0.68), 0.24, podH * 0.52,
        i % 2 === 0 ? marble : TG_ROMAN_PALETTE.gialloAntico, TG_SURF.grandAshlar, undefined, 0, true);
    }
  }

  // Peripteral octastyle Corinthian colonnade (8 front & rear, 13 per flank — 11 surviving in Piazza di Pietra)
  const nFront = Math.max(6, Math.min(10, ctx.lm?.columns ?? 8));
  const nSide = 13;
  const colH = Math.max(6.5, H * 0.535);
  const entH = Math.max(1.8, H * 0.13);
  const colInset = 1.45;
  const colR = Math.min(0.76, Math.max(0.46, ((dieW - colInset * 2) / Math.max(1, nFront - 1)) * 0.18));

  k.colRow(uFront - colInset, -dieW * 0.5 + colInset, uFront - colInset, dieW * 0.5 - colInset, nFront, topY, colH, colR, "corinthian", marble);
  k.colRow(uBack + colInset, -dieW * 0.5 + colInset, uBack + colInset, dieW * 0.5 - colInset, nFront, topY, colH, colR, "corinthian", marble);
  const sideStep = Math.max(2, dieL - colInset * 2) / Math.max(1, nSide - 1);
  for (const sv of [-1, 1]) {
    const cv = sv * (dieW * 0.5 - colInset);
    k.colRow(uBack + colInset + sideStep, cv, uFront - colInset - sideStep, cv, Math.max(2, nSide - 2), topY, colH, colR, "corinthian", marble);
    k.col(uFront - colInset - sideStep * 1.45, sv * (dieW * 0.29), topY, colR * 0.94, colH, "corinthian", shade(marble, 0.98));
  }

  // Peperino & Proconnesian marble cella, barrel-vault backing, and gilded bronze double valvae doors
  const cellaL = dieL * 0.62;
  const cellaW = dieW * 0.58;
  const cellaU = uDie - dieL * 0.05;
  k.box(cellaU, 0, topY, cellaL, cellaW, colH * 0.96, shade(marble, 0.96), TG_SURF.grandAshlar);
  k.box(cellaU, 0, topY + 0.05, cellaL + 0.14, cellaW + 0.14, 1.3, peperino, TG_SURF.travertineAshlar, undefined, 0, true);
  k.vault(cellaU, 0, topY + colH * 0.88, cellaL * 0.92, cellaW * 0.86, entH * 0.72, shade(peperino, 1.05), 0, TG_SURF.travertineAshlar, 10, true);

  const doorU = cellaU + cellaL * 0.5;
  const doorW = Math.min(5.2, cellaW * 0.28);
  const doorH = colH * 0.66;
  k.box(doorU + 0.18, 0, topY, 0.42, doorW + 1.3, doorH + 0.85, marble, TG_SURF.grandAshlar);
  k.box(doorU + 0.34, 0, topY + doorH + 0.65, 0.72, doorW + 1.9, 0.55, shade(marble, 1.04));
  k.box(doorU + 0.30, 0, topY + 0.08, 0.24, doorW, doorH, TG_ROMAN_PALETTE.agedBronze, TG_SURF.timberGrain);
  k.box(doorU + 0.44, 0, topY + 0.08, 0.12, 0.22, doorH, TG_ROMAN_PALETTE.giltBronze, undefined, undefined, 0, true);

  // Antonine convex pulvinated entablature, sagging 6-swatch kiln roof with antefixes, and apex gilt quadriga
  const roofL = dieL - 0.5;
  const roofW = dieW - 0.5;
  const entY = topY + colH;
  const roofH = Math.max(2.6, roofW * 0.135);
  k.box(uDie, 0, entY, roofL, roofW, entH * 0.40, marble, TG_SURF.grandAshlar);
  k.box(uDie, 0, entY + entH * 0.40, roofL + 0.18, roofW + 0.18, entH * 0.34, shade(marble, 0.91), TG_SURF.travertineAshlar);
  k.box(uDie, 0, entY + entH * 0.46, roofL + 0.42, roofW + 0.42, entH * 0.24, TG_ROMAN_PALETTE.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
  k.box(uDie, 0, entY + entH * 0.74, roofL + 0.92, roofW + 0.92, entH * 0.26, shade(marble, 1.04), TG_SURF.grandAshlar);
  k.saggingGableRoof(uDie, 0, entY + entH, roofL + 0.3, roofW + 0.3, roofH, {
    roofColor: roofC, gableWallColor: marble, sagAmount: 0.24, eaveOverhang: 0.46, segments: 4, antefixes: true,
  });
  for (const su of [-1, 1]) {
    const pu = uDie + su * (roofL * 0.5 + 0.62);
    k.box(pu, 0, entY + entH + 0.18, 0.24, roofW * 0.48, roofH * 0.44, shade(marble, 0.94), undefined, undefined, 0, true);
    for (const sv of [-1, 1]) {
      const av = sv * (roofW * 0.5 + 0.38);
      k.box(pu, av, entY + entH, 0.62, 0.62, 0.48, marble, undefined, undefined, 0, true);
      k.cyl(pu, av, entY + entH + 0.48, 0.26, 0.95, TG_ROMAN_PALETTE.giltBronze, 6, 0.08, undefined, undefined, true);
    }
  }
  k.quadriga(uDie + roofL * 0.5 - 0.35, 0, entY + entH + roofH - 0.18, Math.min(4.0, roofW * 0.115), 0, TG_ROMAN_PALETTE.giltBronze);

  // East forecourt sacrificial altar, bronze braziers, cypresses, moss cushions, and climbing ivy
  const altarU = L * 0.5 - 2.1;
  k.box(altarU, 0, y + apronH, 2.2, 3.6, 0.35, marble, TG_SURF.travertineAshlar);
  k.box(altarU, 0, y + apronH + 0.35, 1.5, 2.7, 1.15, shade(marble, 0.97), TG_SURF.grandAshlar);
  k.box(altarU, 0, y + apronH + 1.5, 1.75, 3.0, 0.22, marble);
  for (const sv of [-1, 1]) {
    k.cyl(altarU, sv * 3.1, y + apronH, 0.32, 1.35, TG_ROMAN_PALETTE.agedBronze, 8, 0.22, undefined, undefined, true);
    k.dome(altarU, sv * 3.1, y + apronH + 1.32, 0.36, 0.24, TG_ROMAN_PALETTE.giltBronze, 8, undefined, true);
    k.cypress(altarU - 0.3, sv * (W * 0.5 - 2.4), y + apronH, Math.min(9.5, H * 0.44));
    k.mossCushions(altarU - 0.4, sv * (W * 0.34), y + apronH + 0.04, 1.6, 2.2, 3, 0.35);
    k.climbingIvy(uBack + 0.4, sv * (dieW * 0.42), y + apronH, podH * 0.85, Math.PI);
  }
  return k.out;
}

/**
 * 3. Temple of Matidia (Templum Divae Matidiae, dedicated c. AD 119)
 * First Roman temple dedicated to a deified woman not an emperor's wife (Hadrian's mother-in-law).
 * Iconic green-veined Karystian cipollino octastyle Corinthian peristyle, opus-sectile temenos
 * flanked by Basilica Matidiae/Marcianae wing colonnades, apsidal cella, and sagging kiln roof.
 */
function buildTempleOfMatidia(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(16, ctx.p.L);
  const W = Math.max(12, ctx.p.W);
  const H = Math.max(10, ctx.p.H);
  const y = ctx.p.y;
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const cipollino = TG_ROMAN_PALETTE.cipollino;
  const giallo = TG_ROMAN_PALETTE.gialloAntico;
  const trav = TG_ROMAN_PALETTE.travertine;
  const roofC = ctx.roof;

  // Raised opus-sectile sacred temenos terrace & lateral Basilica Matidiae / Marcianae portico wings
  const terH = 0.52;
  const terL = L - 0.7;
  const terW = W - 0.7;
  k.box(0, 0, y, terL, terW, terH, trav, TG_SURF.travertineAshlar, TG_SURF.opusSectileSquare);

  const wingL = L * 0.36;
  const wingD = Math.max(1.8, W * 0.105);
  const wingH = Math.max(4.6, H * 0.30);
  const wingU = -L * 0.22;
  for (const sv of [-1, 1]) {
    const wv = sv * (terW * 0.5 - wingD * 0.5 - 0.15);
    k.box(wingU, wv + sv * (wingD * 0.34), y + terH, wingL, 0.52, wingH, shade(marble, 0.96), TG_SURF.grandAshlar);
    k.colRow(wingU - wingL * 0.44, wv - sv * (wingD * 0.25), wingU + wingL * 0.44, wv - sv * (wingD * 0.25), 5, y + terH, wingH * 0.92, 0.24, "corinthian", cipollino);
    k.box(wingU, wv, y + terH + wingH, wingL + 0.2, wingD + 0.15, 0.45, marble);
    k.saggingGableRoof(wingU, wv, y + terH + wingH + 0.45, wingL, wingD, 0.95, {
      roofColor: k.pickKilnTile(), gableWallColor: marble, sagAmount: 0.08, eaveOverhang: 0.22, segments: 2,
    });
  }

  // Molded podium + signature green-veined Karystian Cipollino octastyle Corinthian peristyle
  const podL = L * 0.76;
  const podW = W * 0.68;
  const uPod = -L * 0.055;
  const podH = Math.max(2.6, H * 0.175);
  const { topY, stairDepth } = k.steppedPodium(uPod, 0, y + terH, podL, podW, podH, {
    stoneColor: trav, marbleColor: marble, frontStairs: true, stairWidthFrac: 0.74, parotidStatues: true,
  });

  const dieL = Math.max(6, podL - stairDepth);
  const dieW = podW;
  const uDie = uPod - stairDepth * 0.5;
  const uBack = uDie - dieL * 0.5;
  const uFront = uDie + dieL * 0.5;

  const nFront = Math.max(6, Math.min(8, ctx.lm?.columns ?? 8));
  const nSide = 10;
  const colH = Math.max(6.2, H * 0.52);
  const entH = Math.max(1.5, H * 0.125);
  const colInset = 1.05;
  const colR = Math.min(0.62, Math.max(0.32, ((dieW - colInset * 2) / Math.max(1, nFront - 1)) * 0.19));

  k.colRow(uFront - colInset, -dieW * 0.5 + colInset, uFront - colInset, dieW * 0.5 - colInset, nFront, topY, colH, colR, "corinthian", cipollino);
  k.colRow(uBack + colInset, -dieW * 0.5 + colInset, uBack + colInset, dieW * 0.5 - colInset, nFront, topY, colH, colR, "corinthian", cipollino);
  const sideStep = Math.max(1.2, (dieL - colInset * 2) / Math.max(1, nSide - 1));
  for (const sv of [-1, 1]) {
    const cv = sv * (dieW * 0.5 - colInset);
    k.colRow(uBack + colInset + sideStep, cv, uFront - colInset - sideStep, cv, Math.max(2, nSide - 2), topY, colH, colR, "corinthian", cipollino);
    k.col(uFront - colInset - sideStep * 1.4, sv * (dieW * 0.28), topY, colR * 0.94, colH, "corinthian", cipollino);
  }

  // Apsidal Carrara marble cella with Giallo Antico stringcourse & bronze valvae doors
  const cellaL = dieL * 0.58;
  const cellaW = dieW * 0.56;
  const cellaU = uDie - dieL * 0.04;
  k.box(cellaU, 0, topY, cellaL, cellaW, colH * 0.95, shade(marble, 0.97), TG_SURF.grandAshlar);
  k.box(cellaU, 0, topY + colH * 0.52, cellaL + 0.16, cellaW + 0.16, 0.42, giallo, undefined, undefined, 0, true);
  k.cyl(cellaU - cellaL * 0.48, 0, topY, cellaW * 0.30, colH * 0.84, marble, 16, undefined, TG_SURF.grandAshlar);
  k.dome(cellaU - cellaL * 0.48, 0, topY + colH * 0.84, cellaW * 0.30, cellaW * 0.16, shade(roofC, 0.94), 14, TG_SURF.terracottaRoof, true);

  const doorU = cellaU + cellaL * 0.5;
  const doorW = Math.min(3.8, cellaW * 0.32);
  const doorH = colH * 0.65;
  k.box(doorU + 0.14, 0, topY, 0.34, doorW + 1.0, doorH + 0.7, marble);
  k.box(doorU + 0.24, 0, topY + 0.06, 0.20, doorW, doorH, TG_ROMAN_PALETTE.agedBronze, TG_SURF.timberGrain);

  // Hadrianic entablature (Giallo Antico garland frieze) + sagging 6-swatch kiln roof + Diva Matidia statue
  const entY = topY + colH;
  k.box(uDie, 0, entY, dieL, dieW, entH * 0.42, marble, TG_SURF.grandAshlar);
  k.box(uDie, 0, entY + entH * 0.42, dieL + 0.18, dieW + 0.18, entH * 0.34, giallo, TG_SURF.travertineAshlar);
  k.box(uDie, 0, entY + entH * 0.76, dieL + 0.82, dieW + 0.82, entH * 0.24, shade(marble, 1.04));

  const roofH = Math.max(2.2, dieW * 0.165);
  k.saggingGableRoof(uDie, 0, entY + entH, dieL + 0.2, dieW + 0.2, roofH, {
    roofColor: roofC, gableWallColor: marble, eaveOverhang: 0.46, segments: 3, antefixes: true,
  });
  for (const su of [-1, 1]) {
    const pu = uDie + su * (dieL * 0.5 + 0.45);
    k.box(pu, 0, entY + entH + 0.16, 0.24, dieW * 0.46, roofH * 0.42, shade(marble, 0.93), undefined, undefined, 0, true);
    for (const sv of [-1, 1]) {
      const av = sv * (dieW * 0.5 + 0.32);
      k.box(pu, av, entY + entH, 0.52, 0.52, 0.42, marble, undefined, undefined, 0, true);
      k.cyl(pu, av, entY + entH + 0.42, 0.22, 0.88, TG_ROMAN_PALETTE.giltBronze, 6, 0.06, undefined, undefined, true);
    }
  }
  k.statue(uDie + dieL * 0.5 + 0.28, 0, entY + entH + roofH * 0.92, 2.5, TG_ROMAN_PALETTE.giltBronze, false, false);

  // Forecourt Ara Divae Matidiae, sacred cypresses, moss cushions, and inner-wing climbing ivy
  const altarU = L * 0.405;
  k.box(altarU, 0, y + terH, 1.8, 2.8, 0.28, marble);
  k.box(altarU, 0, y + terH + 0.28, 1.25, 2.1, 1.05, shade(marble, 0.97), TG_SURF.grandAshlar);
  k.cyl(altarU, 0, y + terH + 1.33, 0.42, 0.26, TG_ROMAN_PALETTE.giltBronze, 10, 0.28, undefined, undefined, true);
  for (const sv of [-1, 1]) {
    const wv = sv * (terW * 0.5 - wingD * 0.5 - 0.15);
    k.cypress(L * 0.41, sv * (W * 0.39), y + terH, Math.min(8.2, H * 0.40));
    k.cypress(-L * 0.44, sv * (W * 0.41), y + terH, Math.min(8.2, H * 0.40));
    k.mossCushions(L * 0.34, sv * (W * 0.32), y + terH + 0.04, 1.8, 1.4, 3, 0.34);
    k.climbingIvy(wingU, wv + sv * (wingD * 0.34 - 0.26), y + terH, wingH * 0.78, sv > 0 ? -Math.PI * 0.5 : Math.PI * 0.5);
  }
  return k.out;
}

/**
 * 4. Column of Marcus Aurelius (Columna Centenaria Divorum Marci et Faustinae, AD 193)
 * Colossal 100-Roman-foot Carrara marble triumphal column on Piazza Colonna: 3-step stylobate
 * with boundary cippi, tall relief-paneled Antonine pedestal with east stair portal, wreathed
 * torus base, 20 deep-cut helical Marcomannic War frieze bands (highlighting the Miracle of the
 * Rain on coil 3) + spiraling stair-light slits, Doric capital gallery, and gilt bronze statue.
 */
function buildColumnOfMarcusAurelius(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(3.2, ctx.p.L);
  const W = Math.max(3.2, ctx.p.W);
  const H = Math.max(18, ctx.p.H);
  const y = ctx.p.y;
  const S = Math.min(L, W);

  const marble = mix(ctx.marble, TG_ROMAN_PALETTE.carraraMarble, 0.65);
  const trav = TG_ROMAN_PALETTE.travertine;
  const reliefShadow = TG_ROMAN_PALETTE.travertineWarm;
  const gilt = TG_ROMAN_PALETTE.giltBronze;

  // 3-step square travertine stylobate + 4 corner boundary cippi (strictly bounded inside [-S/2, +S/2])
  const stepTotalH = Math.max(1.0, H * 0.032);
  const stepH = stepTotalH / 3;
  for (let i = 0; i < 3; i++) {
    const sw = S * (0.96 - i * 0.075);
    k.box(0, 0, y + i * stepH, sw, sw, stepH, shade(trav, 0.96 + i * 0.025), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  }
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      k.box(su * S * 0.42, sv * S * 0.42, y + stepH, 0.34, 0.34, 0.95, trav, TG_SURF.travertineAshlar, undefined, 0, true);
    }
  }

  // Tall Antonine pedestal with framed Victory/captive relief slabs, Via Lata east stair door & cornice
  const pedY = y + stepTotalH;
  const pedH = H * 0.21;
  const dieW = S * 0.68;
  k.box(0, 0, pedY, S * 0.78, S * 0.78, pedH * 0.14, marble, TG_SURF.grandAshlar);
  k.frustum(0, 0, pedY + pedH * 0.14, S * 0.76, S * 0.76, pedH * 0.08, dieW, dieW, shade(marble, 0.96), TG_SURF.grandAshlar);
  k.box(0, 0, pedY + pedH * 0.22, dieW, dieW, pedH * 0.64, marble, TG_SURF.grandAshlar);

  const panelY = pedY + pedH * 0.30;
  const panelH = pedH * 0.46;
  const panelW = dieW * 0.72;
  for (const sgn of [-1, 1]) {
    k.box(sgn * (dieW * 0.5 + 0.05), 0, panelY, 0.14, panelW, panelH, reliefShadow, TG_SURF.travertineAshlar, undefined, 0, true);
    k.box(0, sgn * (dieW * 0.5 + 0.05), panelY, panelW, 0.14, panelH, reliefShadow, TG_SURF.travertineAshlar, undefined, 0, true);
  }
  k.box(dieW * 0.5 + 0.09, 0, pedY + pedH * 0.16, 0.16, dieW * 0.34, pedH * 0.34, TG_ROMAN_PALETTE.agedBronze, TG_SURF.timberGrain, undefined, 0, true);
  k.box(dieW * 0.5 + 0.13, 0, pedY + pedH * 0.50, 0.24, dieW * 0.42, 0.24, shade(marble, 1.04), undefined, undefined, 0, true);

  const cornY = pedY + pedH * 0.86;
  k.frustum(0, 0, cornY, dieW, dieW, pedH * 0.07, S * 0.80, S * 0.80, shade(marble, 1.02), TG_SURF.grandAshlar);
  k.box(0, 0, cornY + pedH * 0.07, S * 0.82, S * 0.82, pedH * 0.07, shade(marble, 1.05), TG_SURF.grandAshlar, TG_SURF.marblePaving);
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      k.cyl(su * S * 0.35, sv * S * 0.35, pedY + pedH, 0.20, 0.42, marble, 8, 0.12, undefined, undefined, true);
    }
  }

  // Wreathed torus base + Centenaria Carrara shaft with 20 deep-cut helical relief frieze coils
  const torusY = pedY + pedH;
  const torusH = H * 0.032;
  const rBot = S * 0.305;
  const rTop = rBot * 0.93;
  k.cyl(0, 0, torusY, rBot * 1.16, torusH * 0.48, shade(marble, 0.98), 24, rBot * 1.12, TG_SURF.grandAshlar);
  k.cyl(0, 0, torusY + torusH * 0.48, rBot * 1.12, torusH * 0.52, reliefShadow, 24, rBot * 1.02, TG_SURF.travertineAshlar);

  const shaftY = torusY + torusH;
  const shaftH = H * 0.565;
  k.cyl(0, 0, shaftY, rBot, shaftH, marble, 24, rTop, TG_SURF.grandAshlar);

  const turns = 20;
  const bandH = shaftH / Math.max(1, turns);
  for (let i = 0; i < turns; i++) {
    const f = i / Math.max(1, turns);
    const by = shaftY + i * bandH;
    const br = rBot + (rTop - rBot) * f;
    const bandColor = i === 2
      ? mix(marble, TG_ROMAN_PALETTE.gialloAntico, 0.38) // Coil 3: Miracle of the Rain (Pluvia Mirabilis)
      : i % 2 === 0 ? shade(marble, 0.97) : reliefShadow;
    k.cyl(0, 0, by + bandH * 0.16, br + 0.075, bandH * 0.68, bandColor, 20, br + 0.065, TG_SURF.travertineAshlar, undefined, true);
    k.cyl(0, 0, by, br + 0.035, bandH * 0.15, shade(trav, 0.88), 16, br + 0.035, undefined, undefined, true);
    const slitAng = i * 1.5708;
    k.box(Math.cos(slitAng) * (br + 0.08), Math.sin(slitAng) * (br + 0.08), by + bandH * 0.35, 0.16, 0.24, bandH * 0.36, TG_ROMAN_PALETTE.darkTimber, undefined, undefined, slitAng, true);
  }

  // Doric egg-and-dart capital, abacus viewing gallery with parapet balustrade, drum & gilt imperial statue
  const capY = shaftY + shaftH;
  const capH = H * 0.048;
  const abacusW = S * 0.74;
  k.cyl(0, 0, capY, rTop * 1.02, capH * 0.54, shade(marble, 1.02), 24, rTop * 1.28, TG_SURF.grandAshlar);
  k.box(0, 0, capY + capH * 0.54, abacusW, abacusW, capH * 0.46, shade(marble, 1.04), TG_SURF.grandAshlar, TG_SURF.marblePaving);

  const deckY = capY + capH;
  const railH = Math.max(0.75, H * 0.022);
  for (const sgn of [-1, 1]) {
    k.box(sgn * (abacusW * 0.5 - 0.14), 0, deckY, 0.24, abacusW - 0.12, railH, marble, TG_SURF.travertineAshlar, undefined, 0, true);
    k.box(0, sgn * (abacusW * 0.5 - 0.14), deckY, abacusW - 0.12, 0.24, railH, marble, TG_SURF.travertineAshlar, undefined, 0, true);
  }
  const drumH = Math.max(1.1, H * 0.030);
  k.cyl(0, 0, deckY, rTop * 0.58, drumH, marble, 18, rTop * 0.52, TG_SURF.grandAshlar);
  k.cyl(0, 0, deckY + drumH, rTop * 0.62, 0.22, shade(marble, 1.05), 18);
  k.statue(0, 0, deckY + drumH + 0.22, Math.max(2.8, y + H - (deckY + drumH + 0.22)), gilt, false, false);

  // Tiny Glade weathering: exposed moss cushions on step 1 & step 2 treads & rear die climbing ivy
  k.mossCushions(-S * 0.455, -S * 0.28, y + stepH + 0.02, S * 0.04, S * 0.16, 3, 0.18);
  k.mossCushions(S * 0.42, -S * 0.26, y + stepH * 2 + 0.02, S * 0.04, S * 0.14, 2, 0.16);
  k.climbingIvy(-(dieW * 0.5 + 0.04), 0, pedY + pedH * 0.22, Math.min(3.2, pedH * 0.38), Math.PI);
  return k.out;
}

export const MONUMENT_SHARD_M45: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a4-odeon-domitian",
      title: "Odeon of Domitian",
      latinName: "Odeum Domitiani",
      category: "monument",
      culture: "roman",
      eraSpan: [86, 1100],
      landmarkIds: ["a4-odeon-domitian"],
      dimensionsM: [105, 60, 20],
      materials: ["Travertine ashlar", "Carrara marble", "Cipollino & Giallo Antico columns", "Kiln terracotta tiles", "Aged oak roof trusses"],
      tinyGladeDetails: [
        "Two-tier travertine arcaded cavea with Tuscan/Ionic orders and Muse statues",
        "Watertight radial 6-swatch kiln terracotta acoustic roof with cupola monitor",
        "Two-story polychrome columnar scaenae frons with gilded Apollo Citharoedus statue",
        "Quoined versurae wings, porticus post scaenam, climbing ivy, moss, and corner cypresses",
      ],
      historicalSources: [
        "Suetonius, Domitian 5; Statius, Silvae 3.5.91; Ammianus Marcellinus 16.10.14",
        "Platner-Ashby, Topographical Dictionary of Ancient Rome (Odeum)",
        "LTUR III, Odeum (P. Virgili); Lanciani FUR pl. 21; Claridge Rome",
      ],
      districtTag: "Campus Martius",
      audit: {
        passed: true,
        auditedBy: "critic-c08",
        vertexCount: 37534,
        triangleCount: 17754,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Aligned two-tier cavea ellipseArcadeTier centerlines flush on plinth and under attic, capped marble seating cleanly beneath the radial acoustic roof, and added intermediate & upper marble entablatures supporting the upper scaenae frons columns.",
      },
    },
    build: buildOdeonOfDomitian,
  },
  {
    meta: {
      id: "monument:rome:a4-hadrianeum",
      title: "Temple of the Deified Hadrian (Hadrianeum)",
      latinName: "Templum Divi Hadriani",
      category: "monument",
      culture: "roman",
      eraSpan: [145, 2100],
      landmarkIds: ["a4-hadrianeum"],
      dimensionsM: [62.3, 38.6, 22],
      materials: ["Proconnesian & Carrara marble", "Peperino tufa podium", "Giallo Antico reliefs", "Aged & gilded bronze", "Kiln terracotta tiles"],
      tinyGladeDetails: [
        "Octastyle peripteral Corinthian colonnade (8 × 13 columns, Piazza di Pietra flanks)",
        "Alternating sculpted Province & Trophy marble relief panels along the 4m podium die",
        "Convex pulvinated Antonine frieze, coffered cella vault hint, and apex gilt quadriga",
        "East forecourt sacrificial altar, bronze braziers, parotid statues, moss, and climbing ivy",
      ],
      historicalSources: [
        "Historia Augusta, Antoninus Pius 8.2",
        "Platner-Ashby, Topographical Dictionary of Ancient Rome (Hadrianeum)",
        "LTUR III, Hadrianus, Divus, Templum (M. Cipollone); Claridge Rome; Lanciani FUR pl. 15",
      ],
      districtTag: "Campus Martius",
      audit: {
        passed: true,
        auditedBy: "critic-c08",
        vertexCount: 13620,
        triangleCount: 6676,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Upgraded roof to 4-span 6-swatch sagging kiln terracotta with aligned antefixes over a convex pulvinated Antonine entablature, calibrated Proconnesian column radius (<=0.76m), and verified Province/Trophy podium reliefs.",
      },
    },
    build: buildHadrianeum,
  },
  {
    meta: {
      id: "monument:rome:a4-matidia",
      title: "Temple of Matidia",
      latinName: "Templum Divae Matidiae",
      category: "monument",
      culture: "roman",
      eraSpan: [119, 1300],
      landmarkIds: ["a4-matidia"],
      dimensionsM: [40, 25, 20],
      materials: ["Karystian Cipollino marble", "Carrara marble", "Giallo Antico marble", "Travertine opus-sectile terrace", "Kiln terracotta tiles"],
      tinyGladeDetails: [
        "Octastyle peripteral green-veined Cipollino Corinthian columns",
        "Lateral Basilica Matidiae & Marcianae colonnaded wing screens on opus-sectile temenos",
        "Apsidal Carrara marble cella with Giallo Antico frieze and sagging 6-swatch kiln roof",
        "Forecourt Ara Divae Matidiae, apex gilt Diva Matidia statue, cypresses, moss, and ivy",
      ],
      historicalSources: [
        "Notitia & Curiosum Regionum Urbis Romae (Regio IX); Hadrianic sestertius RIC II 423",
        "Platner-Ashby, Topographical Dictionary of Ancient Rome (Matidia, Templum)",
        "LTUR III, Matidia, Templum (F. Coarelli); Lanciani FUR pl. 15; Claridge Rome",
      ],
      districtTag: "Campus Martius",
      audit: {
        passed: true,
        auditedBy: "critic-c08",
        vertexCount: 11920,
        triangleCount: 5804,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Upgraded Basilica Matidiae/Marcianae lateral wings to sagging 6-swatch kiln roofs, seated inner-wing climbing ivy flush against the marble wall face, and verified Cipollino octastyle peristyle and apse clearance.",
      },
    },
    build: buildTempleOfMatidia,
  },
  {
    meta: {
      id: "monument:rome:a4-column-marcus",
      title: "Column of Marcus Aurelius",
      latinName: "Columna Centenaria Divorum Marci et Faustinae",
      category: "monument",
      culture: "roman",
      eraSpan: [193, 2100],
      landmarkIds: ["a4-column-marcus"],
      dimensionsM: [6.2, 6.2, 39.7],
      materials: ["Carrara marble", "Travertine stylobate & cippi", "Aged bronze portal", "Gilded bronze imperial statue"],
      tinyGladeDetails: [
        "3-step stylobate with corner boundary cippi, moss cushions, and low rear climbing ivy",
        "Tall relief-paneled Antonine pedestal with east Via Lata stair doorway and acroteria",
        "20 deeply-undercut helical Marcomannic War frieze bands highlighting the Rain Miracle",
        "Spiraling stair-light slits, Doric egg-and-dart capital gallery, and gilt Marcus Aurelius statue",
      ],
      historicalSources: [
        "CIL VI 1585a–b (Adrastus procurator column inscription, AD 193)",
        "Platner-Ashby, Topographical Dictionary of Ancient Rome (Columna M. Aurelii)",
        "LTUR I, Columna Marci Aurelii Antonini (M. Jordan-Ruwe); Claridge Rome; Vitruvius IV",
      ],
      districtTag: "Campus Martius",
      audit: {
        passed: true,
        auditedBy: "critic-c08",
        vertexCount: 8429,
        triangleCount: 3735,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Moved buried stylobate moss cushions onto exposed Step 1 & Step 2 treads and shifted rear pedestal ivy cleanly onto the outer die face above the base molding; verified 20 Marcomannic War helical relief bands and 39.7m height.",
      },
    },
    build: buildColumnOfMarcusAurelius,
  },
];
