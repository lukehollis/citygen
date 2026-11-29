// Central Tiny Glade Art Database — Rome Monument Shard m39
// Southern Campus Martius (`Regio IX Circus Flaminius`):
//   1. Circus Flaminius (`a4-circus-flaminius`) — Republican civic muster plaza, Ludi Plebeii & triumphal assembly square
//   2. Theatre of Marcellus (`a4-theatre-marcellus`) — Augustan 3-tier travertine theatre, scaenae frons & postscaenium exedra
//   3. Temple of Apollo Sosianus (`a4-apollo-sosianus`) — High-podium pycnostyle hexastyle Corinthian marble temple

import { makeFacadeSurf, TG_ROMAN_PALETTE, TG_SURF, TgCityKit } from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { FACADE, mix, shade, type Solid } from "@/worlds/cities/engine/solids";

// ---------------------------------------------------------------------------
// 1. Circus Flaminius (`a4-circus-flaminius`)
// ---------------------------------------------------------------------------

function buildCircusFlaminius(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(50, ctx.p.L);
  const W = Math.max(30, ctx.p.W);
  const y = ctx.p.y;
  const halfL = L / 2;
  const halfW = W / 2;

  const tufa = mix(ctx.stone, TG_ROMAN_PALETTE.anisTufa, 0.55);
  const trav = TG_ROMAN_PALETTE.travertine;
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const gravel = mix(TG_ROMAN_PALETTE.anisTufa, TG_ROMAN_PALETTE.limewashOchre, 0.52);

  // Grounded Republican tufa-and-travertine open civic esplanade (NOT a permanent masonry stadium)
  k.box(0, 0, y, L - 0.6, W - 0.6, 0.28, tufa, TG_SURF.travertineAshlar, TG_SURF.cobbleCourt);
  const plazaY = y + 0.28;

  // Compacted Prata Flaminia ceremonial gravel court framed by molded travertine curbing
  const innerL = Math.max(20, L - 6);
  const innerW = Math.max(14, W - 8);
  k.box(0, 0, plazaY, innerL, innerW, 0.08, gravel, undefined, TG_SURF.cobbleCourt);
  for (const sv of [-1, 1]) {
    k.box(0, sv * (innerW / 2 + 0.45), plazaY, innerL + 1.8, 0.9, 0.24, trav, TG_SURF.travertineAshlar);
  }
  for (const su of [-1, 1]) {
    k.box(su * (innerL / 2 + 0.45), 0, plazaY, 0.9, innerW + 1.8, 0.24, trav, TG_SURF.travertineAshlar);
  }

  // Central Via Triumphalis basalt-and-travertine processional avenue for assembling triumphs
  const ribbonL = Math.max(18, L - 28);
  const ribbonW = Math.min(11.5, W * 0.13);
  k.box(0, 0, plazaY + 0.05, ribbonL, ribbonW, 0.1, TG_ROMAN_PALETTE.silexBasalt, undefined, TG_SURF.silexBasalt);
  for (const sv of [-1, 1]) {
    k.box(0, sv * (ribbonW / 2 + 0.4), plazaY + 0.06, ribbonL, 0.8, 0.14, trav, TG_SURF.travertineAshlar);
  }

  // Four discontinuous Republican flanking portico wings (echoing Porticus Octavia / Philippi / Metelli)
  const portD = Math.min(9.8, W * 0.11);
  const wingL = Math.min(L * 0.28, Math.max(16, (L - 54) * 0.36));
  const portH = 6.4;
  const wingOffsetU = Math.min(halfL - wingL / 2 - 18, L * 0.22);
  const portCenterV = halfW - portD / 2 - 1.4;

  for (const sv of [-1, 1]) {
    const pv = sv * portCenterV;
    const innerEdgeV = pv - sv * (portD / 2 - 0.85);
    const backWallV = pv + sv * (portD / 2 - 0.75);
    for (const su of [-1, 1]) {
      const pu = su * wingOffsetU;
      k.box(pu, pv, plazaY, wingL + 0.8, portD + 0.6, 0.65, tufa, TG_SURF.rusticAshlar, TG_SURF.marblePaving);
      const deckY = plazaY + 0.65;
      k.quoinedWallBox(pu, backWallV, deckY, wingL - 0.6, 1.35, portH, {
        wallColor: TG_ROMAN_PALETTE.limewashCream,
        quoinColor: trav,
        dadoColor: sv > 0 ? TG_ROMAN_PALETTE.pompeianRed : TG_ROMAN_PALETTE.pompeianOchre,
        surf: TG_SURF.travertineAshlar,
        floors: 2,
      });
      const colCount = Math.max(6, Math.min(18, Math.round(wingL / 4.4)));
      k.colRow(pu - wingL / 2 + 1.4, innerEdgeV, pu + wingL / 2 - 1.4, innerEdgeV, colCount, deckY, portH - 0.65, 0.34, "doric", trav);
      k.box(pu, innerEdgeV, deckY + portH - 0.65, wingL, 0.9, 0.65, shade(trav, 1.03), TG_SURF.travertineAshlar);
      k.saggingGableRoof(pu, pv, deckY + portH, wingL - 0.2, portD - 0.2, 2.2, {
        roofColor: ctx.roof,
        gableWallColor: tufa,
        eaveOverhang: 0.36,
        segments: 3,
        antefixes: true,
      });
      // Quoined end-pavilion tower with cantilevered timber maenianum balcony overlooking the games
      const pavU = pu - su * (wingL / 2 - 2.6);
      k.quoinedWallBox(pavU, pv, deckY + portH, 5.2, portD * 0.72, 3.2, {
        wallColor: TG_ROMAN_PALETTE.limewashOchre,
        quoinColor: trav,
        floors: 1,
      });
      k.saggingGableRoof(pavU, pv, deckY + portH + 3.2, 5.2, portD * 0.72, 1.5, {
        roofColor: k.pickKilnTile(),
        gableWallColor: trav,
        eaveOverhang: 0.32,
        segments: 1,
      });
      k.maenianum(pavU, pv - sv * (portD * 0.36 + 0.55), deckY + portH + 0.35, 3.8, 1.15, sv > 0 ? Math.PI : 0);
      k.climbingIvy(pavU + su * 2.55, backWallV + sv * 0.65, plazaY + 0.2, 5.2, sv > 0 ? Math.PI / 2 : -Math.PI / 2);
    }
  }

  // +u Triumphal Assembly Arch (Arcus Flaminius / Germanici) crowned by a gilt-bronze quadriga
  const archU = halfL - Math.min(13.5, L * 0.08);
  const archSpanV = Math.min(24, W * 0.26);
  const archDepthU = 6.0;
  const archH = 10.6;
  k.box(archU, 0, plazaY, archDepthU + 1.4, archSpanV + 1.4, 0.75, trav, TG_SURF.grandAshlar);
  k.arcade(archU, 0, plazaY + 0.75, archSpanV, archDepthU, archH, 3, archSpanV * 0.22, archH * 0.52, marble, Math.PI / 2, TG_SURF.grandAshlar);
  for (const su of [-1, 1]) {
    k.colRow(archU + su * (archDepthU / 2 + 0.25), -archSpanV / 2 + 0.7, archU + su * (archDepthU / 2 + 0.25), archSpanV / 2 - 0.7, 4, plazaY + 0.75, archH * 0.9, 0.42, "corinthian", shade(marble, 1.03));
  }
  k.box(archU, 0, plazaY + 0.75 + archH, archDepthU + 1.3, archSpanV + 1.3, 0.9, shade(marble, 1.04), TG_SURF.grandAshlar);
  k.box(archU, 0, plazaY + 1.65 + archH, archDepthU - 0.4, archSpanV - 1.2, 2.8, marble, TG_SURF.travertineAshlar);
  k.box(archU + archDepthU / 2 - 0.1, 0, plazaY + 2.1 + archH, 0.28, archSpanV * 0.52, 1.8, TG_ROMAN_PALETTE.pompeianRed, undefined, undefined, 0, true);
  k.quadriga(archU, 0, plazaY + 4.45 + archH, 4.0, 0, TG_ROMAN_PALETTE.giltBronze);
  for (const sv of [-1, 1]) {
    k.statue(archU, sv * (archSpanV * 0.38), plazaY + 4.45 + archH, 2.6, TG_ROMAN_PALETTE.giltBronze, false, true);
    k.cypress(archU - 1.2, sv * Math.min(halfW - 4, archSpanV / 2 + 5.5), plazaY, 9.2);
  }

  // -u Republican Speaker's Tribune (Suggestum) for Plebeian Contiones & Sacred Altar of Prata Flaminia
  const tribU = -halfL + Math.min(18, L * 0.11);
  const tribW = Math.min(24, W * 0.26);
  const tribD = 8.4;
  const tribH = 2.4;
  k.steppedPodium(tribU, 0, plazaY, tribD, tribW, tribH, {
    stoneColor: tufa,
    marbleColor: trav,
    frontStairs: true,
    stairWidthFrac: 0.46,
    parotidStatues: true,
  });
  for (const sv of [-1, 1]) {
    k.box(tribU + tribD / 2 + 0.06, sv * (tribW * 0.36), plazaY + 0.5, 0.22, tribW * 0.22, tribH * 0.62, TG_ROMAN_PALETTE.pompeianRed, undefined, undefined, 0, true);
  }
  k.colRow(tribU - tribD / 2 + 1.0, -tribW * 0.4, tribU - tribD / 2 + 1.0, tribW * 0.4, 6, plazaY + tribH, 5.2, 0.34, "ionic", trav);
  k.saggingGableRoof(tribU - tribD / 2 + 1.1, 0, plazaY + tribH + 5.2, tribW * 0.86, 3.2, 1.4, {
    roofColor: k.pickKilnTile(),
    gableWallColor: trav,
    turn: Math.PI / 2,
    eaveOverhang: 0.3,
    segments: 2,
  });
  k.box(tribU + tribD / 2 + 4.2, 0, plazaY, 2.8, 4.0, 1.35, marble, TG_SURF.grandAshlar, TG_SURF.marblePaving);
  k.cyl(tribU + tribD / 2 + 4.2, 0, plazaY + 1.35, 0.48, 0.55, TG_ROMAN_PALETTE.giltBronze, 10, 0.62, undefined, undefined, true);
  for (const sv of [-1, 1]) {
    k.stonePine(-halfL + 6.5, sv * Math.min(halfW - 7, 15), plazaY, 12.2);
    k.cypress(-halfL + 9.2, sv * Math.min(halfW - 5, 22), plazaY, 8.8);
  }

  // Ritual Ludi Taurii turning posts (metae) set directly in the open esplanade (no permanent spina)
  const metaU = Math.min(L * 0.25, halfL - 36);
  for (const su of [-1, 1]) {
    const mu = su * metaU;
    k.cyl(mu, 0, plazaY + 0.1, 2.4, 1.35, trav, 14, 2.2, TG_SURF.grandAshlar, TG_SURF.marblePaving);
    for (const mv of [-1.05, 0, 1.05]) {
      k.cyl(mu, mv, plazaY + 1.45, 0.42, 4.1, TG_ROMAN_PALETTE.giltBronze, 8, 0.08, undefined, undefined, true);
    }
  }

  // Temporary oak-timber viewing bleachers (spectacula lignea) for the Ludi Plebeii along the -v gap
  const standL = Math.min(34, L * 0.14);
  const standV = -(halfW - 11.5);
  for (let tier = 0; tier < 3; tier++) {
    k.box(0, standV - tier * 1.65, plazaY, standL, 1.6, 0.95 + tier * 0.9, shade(TG_ROMAN_PALETTE.agedOak, 0.94 + tier * 0.05), TG_SURF.timberGrain);
  }
  k.box(0, standV - 2.0, plazaY + 4.8, standL + 0.6, 5.2, 0.18, TG_ROMAN_PALETTE.awningSaffron, TG_SURF.linenCloth, undefined, 0, true);
  for (let i = 0; i < 6; i++) {
    const postU = -standL / 2 + 1.2 + ((standL - 2.4) * i) / 5;
    k.cyl(postU, standV - 4.1, plazaY, 0.14, 4.9, TG_ROMAN_PALETTE.darkTimber, 6, 0.12, TG_SURF.timberGrain, undefined, true);
    k.cyl(postU, standV + 0.55, plazaY, 0.12, 4.8, TG_ROMAN_PALETTE.darkTimber, 6, 0.1, TG_SURF.timberGrain, undefined, true);
  }

  // Open-air Campus Martius market booths with striped linen awnings along the +v central gap
  const awnings = [TG_ROMAN_PALETTE.awningMadder, TG_ROMAN_PALETTE.awningLinen, TG_ROMAN_PALETTE.awningSaffron, TG_ROMAN_PALETTE.awningWoad] as const;
  const boothCount = 5;
  const boothSpan = Math.min(32, L * 0.14);
  const boothV = halfW - 11.2;
  for (let i = 0; i < boothCount; i++) {
    const bu = -boothSpan / 2 + (boothSpan * (i + 0.5)) / boothCount;
    k.box(bu, boothV, plazaY, 4.2, 2.4, 1.0, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0, true);
    k.box(bu, boothV, plazaY + 2.75, 4.6, 3.0, 0.18, awnings[i % awnings.length], TG_SURF.linenCloth, undefined, 0, true);
    for (const du of [-1.9, 1.9]) {
      k.cyl(bu + du, boothV - 1.0, plazaY, 0.1, 2.75, TG_ROMAN_PALETTE.darkTimber, 5, 0.1, TG_SURF.timberGrain, undefined, true);
    }
  }

  // Triumphal bronze statues flanking the processional avenue + grounded Tiber-side moss cushions
  for (let i = -2; i <= 2; i++) {
    const su = i * Math.min(36, L * 0.13);
    k.statue(su, -(ribbonW / 2 + 3.2), plazaY, i === 0 ? 4.2 : 3.4, i === 0 ? TG_ROMAN_PALETTE.giltBronze : TG_ROMAN_PALETTE.agedBronze, i === 0, true);
    if (i !== 0) k.statue(su, ribbonW / 2 + 3.2, plazaY, 3.2, TG_ROMAN_PALETTE.agedBronze, false, true);
  }
  k.mossCushions(-halfL + 10, halfW - 4.5, plazaY + 0.02, 14, 3.5, 6, 0.62);
  k.mossCushions(halfL - 12, -halfW + 4.5, plazaY + 0.02, 14, 3.5, 6, 0.62);

  return k.out;
}

// ---------------------------------------------------------------------------
// 2. Theatre of Marcellus (`a4-theatre-marcellus`)
// ---------------------------------------------------------------------------

function buildTheatreOfMarcellus(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(54, ctx.p.L);
  const W = Math.max(48, ctx.p.W);
  const H = Math.max(18, ctx.p.H);
  const y = ctx.p.y;
  const halfL = L / 2;
  const halfW = W / 2;

  const trav = mix(ctx.stone, TG_ROMAN_PALETTE.travertine, 0.65);
  const travWarm = TG_ROMAN_PALETTE.travertineWarm;
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const brick = TG_ROMAN_PALETTE.opusBrick;

  // Semicircular cavea bounded strictly within [-L/2, +L/2] x [-W/2, +W/2]
  const R = Math.min(halfW - 2.6, halfL * 0.78);
  const centerU = -L * 0.08;
  const baseY = y + 0.85;
  const facadeH = H - 0.85;
  const wallD = Math.min(3.2, R * 0.065);
  const bays = Math.max(16, Math.min(34, Math.round((Math.PI * R) / 5.4)));

  // Grounding semicircular travertine stylobate
  k.ring(centerU, 0, y, R + 1.4, R + 1.4, wallD + 3.6, 0.85, shade(trav, 0.93), {
    a0: Math.PI / 2,
    a1: Math.PI * 1.5,
    seg: bays,
    surf: TG_SURF.grandAshlar,
    top: TG_SURF.marblePaving,
  });

  // Three iconic superimposed travertine tiers: Doric ground, Ionic middle with statues, Corinthian attic
  const t1H = facadeH * 0.34;
  const t2H = facadeH * 0.33;
  const t3H = facadeH * 0.33;

  k.ellipseArcadeTier(centerU, 0, baseY, R, R, t1H, bays, wallD, trav, {
    a0: Math.PI / 2,
    a1: Math.PI * 1.5,
    archW: 0.58,
    archH: 0.54,
    order: "doric",
    colColor: shade(trav, 1.04),
    surf: TG_SURF.grandAshlar,
  });
  k.ring(centerU, 0, baseY, R - wallD - 2.2, R - wallD - 2.2, 1.5, t1H + t2H * 0.94, shade(brick, 0.88), {
    a0: Math.PI / 2,
    a1: Math.PI * 1.5,
    seg: Math.max(18, Math.round(bays * 0.8)),
    surf: TG_SURF.opusTestaceum,
  });
  k.ellipseArcadeTier(centerU, 0, baseY + t1H, R, R, t2H, bays, wallD * 0.94, shade(trav, 1.02), {
    a0: Math.PI / 2,
    a1: Math.PI * 1.5,
    archW: 0.58,
    archH: 0.52,
    order: "ionic",
    colColor: marble,
    statuesInArches: true,
    surf: TG_SURF.travertineAshlar,
  });

  // Third storey: Corinthian pilastered attic, gilded theatrical clipei & oak velarium masts
  const atticY = baseY + t1H + t2H;
  const bayArc = (Math.PI * R) / Math.max(1, bays);
  k.ring(centerU, 0, atticY, R, R, wallD * 0.85, t3H * 0.88, travWarm, {
    a0: Math.PI / 2,
    a1: Math.PI * 1.5,
    seg: bays,
    surf: makeFacadeSurf(FACADE.tower, t3H * 0.44, atticY, bayArc, true),
  });
  for (let i = 0; i <= bays; i++) {
    const a = Math.PI / 2 + (Math.PI * i) / Math.max(1, bays);
    k.col(centerU + Math.cos(a) * (R + 0.16), Math.sin(a) * (R + 0.16), atticY + 0.15, 0.34, t3H * 0.84, "corinthian", shade(trav, 1.05), undefined, true);
    if (i < bays && i % 2 === 0) {
      const am = a + (Math.PI * 0.5) / Math.max(1, bays);
      k.cyl(centerU + Math.cos(am) * (R + 0.22), Math.sin(am) * (R + 0.22), atticY + t3H * 0.42, 0.55, 0.3, TG_ROMAN_PALETTE.giltBronze, 8, 0.55, undefined, undefined, true);
      k.cyl(centerU + Math.cos(am) * (R + 0.4), Math.sin(am) * (R + 0.4), atticY + t3H * 0.55, 0.15, t3H * 0.45 + 3.0, TG_ROMAN_PALETTE.agedOak, 6, 0.1, TG_SURF.timberGrain, undefined, true);
    }
  }
  k.ring(centerU, 0, atticY + t3H * 0.88, R + 0.65, R + 0.65, wallD + 1.1, t3H * 0.12, shade(trav, 1.06), {
    a0: Math.PI / 2,
    a1: Math.PI * 1.5,
    seg: bays,
    surf: TG_SURF.travertineAshlar,
  });

  // Interior Cavea: three stepped maeniana seating tiers + Corinthian porticus in summa cavea + velarium
  const orchR = R * 0.3;
  const caveaOuterR = R - wallD - 1.0;
  const caveaSpan = Math.max(6, caveaOuterR - orchR);
  const rows = 11;
  const seatTopH = facadeH * 0.82;
  const podiumH = 1.9;
  for (let i = 0; i < rows; i++) {
    const t = i / rows;
    const rowR = caveaOuterR - caveaSpan * t;
    const rowH = podiumH + (seatTopH - podiumH) * (1 - t);
    const seatColor = i === 3 || i === 7 ? shade(travWarm, 0.9) : i >= 8 ? marble : shade(mix(marble, trav, 0.35), 1 - t * 0.04);
    k.ring(centerU, 0, y, rowR, rowR, caveaSpan / rows + 0.45, rowH, seatColor, {
      a0: Math.PI / 2,
      a1: Math.PI * 1.5,
      seg: 28,
      surf: TG_SURF.travertineAshlar,
    });
  }
  const portRimR = caveaOuterR - 2.6;
  const portCols = 19;
  const portBaseY = y + seatTopH;
  const portColH = Math.max(3.6, H - seatTopH - 1.6);
  for (let i = 0; i <= portCols; i++) {
    const a = Math.PI / 2 + (Math.PI * i) / portCols;
    k.col(centerU + Math.cos(a) * portRimR, Math.sin(a) * portRimR, portBaseY, 0.32, portColH, "corinthian", marble, undefined, true);
  }
  k.ring(centerU, 0, portBaseY + portColH, R - 1.4, R - 1.4, 5.2, 0.9, ctx.roof, {
    a0: Math.PI / 2,
    a1: Math.PI * 1.5,
    seg: 28,
    surf: TG_SURF.terracottaRoof,
  });
  k.ring(centerU, 0, portBaseY + portColH - 0.3, portRimR - 0.2, portRimR - 0.2, caveaSpan * 0.34, 0.28, TG_ROMAN_PALETTE.awningLinen, {
    a0: Math.PI / 2,
    a1: Math.PI * 1.5,
    seg: 26,
    surf: TG_SURF.linenCloth,
    detail: true,
  });

  // Semicircular opus-sectile marble Orchestra & low senatorial balteus curb
  k.ring(centerU, 0, y, orchR, orchR, Math.max(0.5, orchR - 0.2), 0.42, marble, {
    a0: Math.PI / 2,
    a1: Math.PI * 1.5,
    seg: 24,
    top: TG_SURF.opusSectileSquare,
  });
  k.ring(centerU, 0, y + 0.42, orchR + 0.4, orchR + 0.4, 0.8, 1.35, shade(marble, 0.96), {
    a0: Math.PI / 2,
    a1: Math.PI * 1.5,
    seg: 24,
    surf: TG_SURF.grandAshlar,
  });

  // Stage (Pulpitum), 3-tier polychrome Scaenae Frons, flanking Basilica Versurae & Postscaenium Exedra
  const availFront = Math.max(18, halfL - 2.2 - centerU);
  const pulpD = Math.min(10.5, availFront * 0.16);
  const pulpU = centerU + pulpD / 2;
  const stageW = R * 1.44;
  const fronsD = 6.2;
  const fronsU = centerU + pulpD + fronsD / 2;
  const fronsH = H * 0.94;

  k.box(pulpU, 0, y, pulpD, stageW, 1.65, marble, TG_SURF.grandAshlar, TG_SURF.marblePaving);
  for (let i = -2; i <= 2; i++) {
    k.box(centerU + 0.12, i * (stageW * 0.17), y + 0.25, 0.28, stageW * 0.1, 1.15, TG_ROMAN_PALETTE.pompeianRed, undefined, undefined, 0, true);
  }

  k.box(fronsU, 0, y, fronsD, stageW, fronsH, shade(trav, 1.02), TG_SURF.grandAshlar);
  const fronsFaceU = fronsU - fronsD / 2 - 0.65;
  const tierColors = [marble, TG_ROMAN_PALETTE.gialloAntico, TG_ROMAN_PALETTE.cipollino] as const;
  const tierOrders = ["corinthian", "ionic", "corinthian"] as const;
  const fronsTierH = (fronsH - 2.4) / 3;
  for (let tier = 0; tier < 3; tier++) {
    const ty = y + 1.65 + tier * fronsTierH;
    k.colRow(fronsFaceU, -stageW * 0.44, fronsFaceU, stageW * 0.44, 12, ty, fronsTierH * 0.84, 0.42 - tier * 0.04, tierOrders[tier], tierColors[tier]);
    k.box(fronsFaceU + 0.55, 0, ty + fronsTierH * 0.84, 1.6, stageW * 0.94, fronsTierH * 0.16, marble, TG_SURF.grandAshlar);
  }
  k.box(fronsFaceU + 0.4, 0, y + 1.65, 0.8, 5.2, fronsTierH * 0.78, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
  k.statue(fronsFaceU - 0.15, 0, y + 1.65 + fronsTierH, 3.2, TG_ROMAN_PALETTE.giltBronze, false, false);
  for (const sv of [-1, 1]) {
    k.box(fronsFaceU + 0.4, sv * (stageW * 0.26), y + 1.65, 0.7, 3.4, fronsTierH * 0.65, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
  }
  k.saggingGableRoof(fronsU - 0.5, 0, y + fronsH, stageW - 0.8, fronsD + 2.2, 3.1, {
    roofColor: ctx.roof,
    gableWallColor: marble,
    turn: Math.PI / 2,
    eaveOverhang: 0.42,
    segments: 3,
    antefixes: true,
  });

  // Flanking Basilica Halls (Versurae / Aulae from Forma Urbis Romae frag. 31a-c) with royal tribunal balconies
  const versuraW = Math.min(13.2, Math.max(5.5, halfW - stageW / 2 - 2.0));
  const versuraL = Math.min(24, availFront * 0.38);
  const versuraU = fronsU + 4.2;
  const versuraH = H * 0.64;
  for (const sv of [-1, 1]) {
    const vv = sv * (stageW / 2 + versuraW / 2 - 0.3);
    k.quoinedWallBox(versuraU, vv, y, versuraL, versuraW, versuraH, {
      wallColor: trav,
      quoinColor: shade(trav, 1.06),
      surf: TG_SURF.travertineAshlar,
      floors: 3,
    });
    k.saggingGableRoof(versuraU, vv, y + versuraH, versuraL - 0.4, versuraW - 0.4, 2.8, {
      roofColor: k.pickKilnTile(),
      gableWallColor: trav,
      eaveOverhang: 0.38,
      segments: 2,
      antefixes: true,
    });
    k.maenianum(versuraU - versuraL / 2 + 3.6, sv * (stageW / 2 - 0.9), y + 5.8, 5.0, 1.25, sv > 0 ? Math.PI : 0);
  }

  // Curved Postscaenium Garden Exedra facing the Tiber (FUR frag. 31a-c)
  const postU = fronsU + fronsD / 2;
  const postRx = Math.min(halfL - 3.4 - postU, R * 0.68);
  const postRz = stageW * 0.46;
  if (postRx > 6) {
    const postBays = Math.max(10, Math.min(20, Math.round((Math.PI * (postRx + postRz) * 0.5) / 5.8)));
    k.ring(postU, 0, y, postRx, postRz, Math.max(0.8, Math.min(postRx, postRz) - 0.4), 0.5, travWarm, {
      a0: -Math.PI / 2,
      a1: Math.PI / 2,
      seg: postBays,
      top: TG_SURF.marblePaving,
    });
    k.ellipseArcadeTier(postU, 0, y + 0.5, postRx, postRz, 7.6, postBays, 2.0, trav, {
      a0: -Math.PI / 2,
      a1: Math.PI / 2,
      archW: 0.6,
      archH: 0.54,
      order: "ionic",
      colColor: marble,
      surf: TG_SURF.travertineAshlar,
    });
    k.ring(postU, 0, y + 8.1, postRx + 0.35, postRz + 0.35, 3.2, 0.75, k.pickKilnTile(), {
      a0: -Math.PI / 2,
      a1: Math.PI / 2,
      seg: postBays,
      surf: TG_SURF.terracottaRoof,
    });
    k.statue(postU + postRx * 0.46, 0, y + 0.5, 4.2, TG_ROMAN_PALETTE.agedBronze, true, true);
    for (const sv of [-1, 1]) {
      k.stonePine(postU + postRx * 0.42, sv * (postRz * 0.45), y + 0.5, 11.4);
      k.cypress(postU + postRx * 0.68, sv * (postRz * 0.28), y + 0.5, 8.6);
    }
  }

  // Grounded bryophyte moss cushions & climbing Hedera ivy at the weathered travertine stylobate foot
  for (const sv of [-1, 1]) {
    k.mossCushions(centerU - (R + 1.6) * 0.72, sv * (R + 1.6) * 0.68, y + 0.04, 2.2, 2.2, 5, 0.52);
  }
  k.climbingIvy(centerU - R - 0.15, 0, y + 0.85, 6.2, Math.PI);
  k.climbingIvy(versuraU + versuraL / 2, stageW / 2 + versuraW / 2, y + 0.2, 5.8, 0);

  return k.out;
}

// ---------------------------------------------------------------------------
// 3. Temple of Apollo Sosianus (`a4-apollo-sosianus`)
// ---------------------------------------------------------------------------

function buildTempleOfApolloSosianus(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(18, ctx.p.L);
  const W = Math.max(12, ctx.p.W);
  const H = Math.max(12, ctx.p.H);
  const y = ctx.p.y;
  const halfL = L / 2;
  const halfW = W / 2;

  const marble = mix(ctx.marble, TG_ROMAN_PALETTE.carraraMarble, 0.7);
  const trav = TG_ROMAN_PALETTE.travertine;
  const giallo = TG_ROMAN_PALETTE.gialloAntico;
  const cipollino = TG_ROMAN_PALETTE.cipollino;

  // Grounding marble-paved sanctuary apron bounded inside [-L/2, +L/2] x [-W/2, +W/2]
  k.box(0, 0, y, L - 0.4, W - 0.4, 0.24, TG_ROMAN_PALETTE.travertineWarm, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  const apronY = y + 0.24;

  // Lofty Augustan podium shifted slightly back to frame the forecourt altar & healing basin
  const podOffsetU = -Math.min(0.8, L * 0.022);
  const podL = L - 3.4;
  const podW = W - 2.6;
  const podH = Math.max(2.6, Math.min(5.0, H * 0.22));
  const pod = k.steppedPodium(podOffsetU, 0, apronY, podL, podW, podH, {
    stoneColor: trav,
    marbleColor: marble,
    frontStairs: true,
    stairWidthFrac: 0.66,
    parotidStatues: true,
  });

  // Twin lateral stair flights beside the Theatre-crowded front (Viscogliosi 1996), rising flush to deckFrontU
  const deckFrontU = podOffsetU + podL / 2 - pod.stairDepth;
  for (const sv of [-1, 1]) {
    const sideV = sv * (podW / 2 + 0.48);
    for (let s = 0; s < 5; s++) {
      const sh = (podH * (s + 1)) / 5;
      const runU = 3.2 * (1 - s / 5);
      k.box(deckFrontU + runU / 2, sideV, apronY, runU, 0.85, sh, shade(marble, 0.96), undefined, TG_SURF.marblePaving, 0, true);
    }
  }

  // Hexastyle pycnostyle fluted Carrara Corinthian pronaos grounded strictly on the podium deck
  const nFront = Math.max(4, Math.min(8, ctx.lm?.columns ?? 6));
  const templeLen = Math.max(8, podL - pod.stairDepth);
  const templeCenterU = podOffsetU - pod.stairDepth / 2;
  const entH = H * 0.135;
  const roofPitch = 0.175;
  const roofH = podW * roofPitch;
  const colH = Math.max(5.5, H - 0.24 - podH - entH - roofH);

  const spanV = Math.max(4, podW - 1.9);
  const sp = spanV / Math.max(1, nFront - 1);
  const colR = Math.min(0.76, sp * 0.21);
  const frontColU = deckFrontU - 0.85;

  k.colRow(frontColU, -spanV / 2, frontColU, spanV / 2, nFront, pod.topY, colH, colR, "corinthian", marble);
  for (let row = 1; row <= 2; row++) {
    const ru = frontColU - sp * row;
    if (ru > templeCenterU - templeLen * 0.15) {
      k.colRow(ru, -spanV / 2, ru, spanV / 2, 2, pod.topY, colH, colR, "corinthian", marble);
    }
  }
  k.colRow(frontColU - sp, -spanV / 2 + sp, frontColU - sp, spanV / 2 - sp, 2, pod.topY, colH, colR * 0.95, "corinthian", shade(marble, 0.98));

  // Pseudoperipteral Carrara cella: Cipollino orthostate socle, ashlar wall & Giallo Antico Actium frieze
  const porchD = Math.min(templeLen * 0.44, sp * 2.45);
  const cellaL = Math.max(6, templeLen - porchD - 0.5);
  const cellaW = Math.max(5, podW - 1.5);
  const cellaBackU = podOffsetU - podL / 2 + 0.45;
  const cellaCenterU = cellaBackU + cellaL / 2;
  const cellaFrontU = cellaBackU + cellaL;

  k.box(cellaCenterU, 0, pod.topY, cellaL + 0.16, cellaW + 0.16, colH * 0.14, cipollino, TG_SURF.grandAshlar);
  k.box(cellaCenterU, 0, pod.topY + colH * 0.14, cellaL, cellaW, colH * 0.72, shade(marble, 0.97), TG_SURF.grandAshlar);
  k.box(cellaCenterU, 0, pod.topY + colH * 0.86, cellaL + 0.14, cellaW + 0.14, colH * 0.14, mix(marble, giallo, 0.38), TG_SURF.travertineAshlar);

  const nSide = Math.max(3, Math.round(cellaL / Math.max(2.2, sp)));
  for (const sv of [-1, 1]) {
    k.colRow(cellaBackU + 0.5, sv * (cellaW / 2 + 0.08), cellaFrontU - 0.4, sv * (cellaW / 2 + 0.08), nSide, pod.topY, colH, colR * 0.85, "corinthian", marble);
  }
  k.colRow(cellaBackU - 0.08, -cellaW * 0.36, cellaBackU - 0.08, cellaW * 0.36, 4, pod.topY, colH, colR * 0.84, "corinthian", marble);

  // Monumental gilded-bronze cedar doors framed by a pedimented marble portal
  const doorW = Math.min(4.4, cellaW * 0.28);
  const doorH = colH * 0.68;
  k.box(cellaFrontU + 0.18, 0, pod.topY, 0.38, doorW + 1.1, doorH + 0.65, marble, TG_SURF.grandAshlar);
  k.box(cellaFrontU + 0.32, 0, pod.topY + 0.08, 0.24, doorW, doorH, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain);
  k.box(cellaFrontU + 0.4, 0, pod.topY + doorH * 0.52, 0.12, doorW * 0.84, 0.16, TG_ROMAN_PALETTE.giltBronze, undefined, undefined, 0, true);
  k.gable(cellaFrontU + 0.32, 0, pod.topY + doorH + 0.65, 0.85, doorW + 1.7, 0.95, shade(marble, 1.04), undefined, marble, 0, true);

  // Entablature, Greek Amazonomachy tympanum figures, kiln terracotta roof & gilded Apollo apex
  const apexY = k.pedimentedRoof(templeCenterU, 0, pod.topY + colH, templeLen, podW, entH, {
    marbleColor: marble,
    friezeColor: mix(marble, giallo, 0.32),
    roofColor: ctx.roof,
    pitch: roofPitch,
    acroteria: true,
    apexQuadriga: false,
  });
  const tympU = deckFrontU + 0.66;
  const tympBaseY = pod.topY + colH + entH + 0.14;
  for (let i = -2; i <= 2; i++) {
    const figH = Math.max(0.75, roofH * (0.64 - Math.abs(i) * 0.15));
    k.cyl(tympU, i * (podW * 0.13), tympBaseY, 0.22, figH, shade(marble, 1.03), 7, 0.16, undefined, undefined, true);
  }
  k.statue(deckFrontU + 0.45, 0, apexY - 0.12, 2.7, TG_ROMAN_PALETTE.giltBronze, false, false);
  const nAnt = Math.max(5, Math.min(12, Math.round(templeLen / 2.6)));
  for (let i = 0; i < nAnt; i++) {
    const au = templeCenterU - templeLen / 2 + 0.6 + ((templeLen - 1.2) * i) / Math.max(1, nAnt - 1);
    for (const sv of [-1, 1]) {
      k.box(au, sv * (podW / 2 + 0.52), pod.topY + colH + entH + 0.04, 0.24, 0.18, 0.34, TG_ROMAN_PALETTE.kilnTiles[0], undefined, undefined, 0, true);
    }
  }

  // Forecourt Altar of Apollo Medicus, healing Perirrhanterion basin, sacred cypresses, ivy & moss
  const foreU = Math.min(halfL - 1.05, podOffsetU + podL / 2 + 1.05);
  k.box(foreU, 0, apronY, 1.25, 2.2, 1.15, marble, TG_SURF.grandAshlar, TG_SURF.marblePaving, 0, true);
  k.cyl(foreU, 0, apronY + 1.15, 0.34, 0.32, TG_ROMAN_PALETTE.giltBronze, 8, 0.42, undefined, undefined, true);
  const basinV = Math.min(halfW - 2.4, podW * 0.28);
  k.cyl(foreU - 0.1, basinV, apronY, 0.85, 0.72, marble, 14, 0.92, TG_SURF.grandAshlar, undefined, true);
  k.cyl(foreU - 0.1, basinV, apronY + 0.58, 0.7, 0.16, TG_ROMAN_PALETTE.ceruleanWater, 14, 0.7, undefined, undefined, true);
  for (const sv of [-1, 1]) {
    k.cypress(foreU - 0.15, sv * (halfW - 1.3), apronY, 7.6);
  }
  k.climbingIvy(podOffsetU - podL / 2 - 0.1, podW * 0.26, apronY + 0.2, podH * 0.88, Math.PI);
  k.mossCushions(podOffsetU - podL / 2 - 0.15, 0, apronY + 0.03, 0.9, podW * 0.65, 5, 0.42);

  return k.out;
}

// ---------------------------------------------------------------------------
// Exported Monument Shard M39
// ---------------------------------------------------------------------------

export const MONUMENT_SHARD_M39: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a4-circus-flaminius",
      title: "Circus Flaminius",
      latinName: "Circus Flaminius",
      category: "monument",
      culture: "roman",
      eraSpan: [-221, 1100],
      landmarkIds: ["a4-circus-flaminius"],
      dimensionsM: [300, 100, 14],
      materials: [
        "Anio & Grotta Oscura tufa ashlar",
        "Travertine curbing & Doric/Ionic colonnades",
        "Silex basalt processional paving",
        "Aged oak timber bleachers & linen market awnings",
        "6-swatch kiln terracotta portico roofs",
      ],
      tinyGladeDetails: [
        "Open Prata Flaminia gravel muster esplanade bisected by a basalt Via Triumphalis ribbon",
        "Four flanking Republican portico wings with Pompeian dados, stone corner quoins, sagging terracotta roofs & cantilevered timber maeniana",
        "Triple-bay Triumphal Assembly Arch crowned with a gilt-bronze quadriga & flanking cypresses",
        "Republican speaker's tribune (suggestum), sacred altar, ritual Ludi Taurii metae, timber Ludi Plebeii bleachers & striped linen market stalls",
        "Bryophyte moss cushions, climbing Hedera ivy & Prata Flaminia umbrella stone pines",
      ],
      historicalSources: [
        "Livy, Ab Urbe Condita 3.54.15, 27.21.1, 40.52",
        "Varro, De Lingua Latina 5.154",
        "Forma Urbis Romae (Severan Marble Plan), frags. 31a-e (Gatti 1960)",
        "Platner & Ashby, Topographical Dictionary of Ancient Rome (1929), s.v. Circus Flaminius",
        "LTUR I (1993), s.v. Circus Flaminius (A. Viscogliosi)",
        "Claridge, Rome: An Oxford Archaeological Guide (2010), pp. 244-248",
      ],
      districtTag: "Campus Martius (Circus Flaminius)",
      audit: {
        passed: true,
        auditedBy: "critic-c07",
        vertexCount: 30522,
        triangleCount: 14614,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Added front-row oak support posts to ground the Ludi Plebeii bleacher linen canopy; verified historically authentic open Prata Flaminia muster square (no masonry stadium), Via Triumphalis ribbon, portico maeniana, and strict bounds.",
      },
    },
    build: buildCircusFlaminius,
  },
  {
    meta: {
      id: "monument:rome:a4-theatre-marcellus",
      title: "Theatre of Marcellus",
      latinName: "Theatrum Marcelli",
      category: "monument",
      culture: "roman",
      eraSpan: [-13, 2100],
      landmarkIds: ["a4-theatre-marcellus"],
      dimensionsM: [130, 110, 33],
      materials: [
        "Tibur travertine grand ashlar",
        "Carrara, Giallo Antico & Cipollino marbles",
        "Opus testaceum brick interior ambulacra",
        "6-swatch kiln terracotta roofs & oak velarium masts",
        "Linen awning canopy & gilt-bronze statuary",
      ],
      tinyGladeDetails: [
        "Canonical 3-tier semicircular travertine facade: Doric ground arcade, Ionic middle arcade with marble arch statues, and Corinthian pilastered attic with bronze clipei & velarium masts",
        "Stepped 3-maeniana marble-and-travertine cavea crowned by a Corinthian porticus in summa cavea, terracotta roof ring & linen velarium",
        "Opus-sectile marble orchestra, Pompeian-red niched pulpitum & 3-storey polychrome marble Scaenae Frons with Valva Regia",
        "Flanking quoined basilica versurae with sagging kiln-terracotta roofs and wooden tribunal maeniana balconies",
        "Curved Tiber-facing postscaenium arcaded garden exedra with stone pines, cypresses, bronze equestrian statue, moss & climbing ivy",
      ],
      historicalSources: [
        "Augustus, Res Gestae Divi Augusti 21",
        "Cassius Dio, Roman History 54.26.1",
        "Vitruvius, De Architectura 5.6",
        "Forma Urbis Romae, frags. 31a-c; Lanciani FUR, tav. 29",
        "Platner & Ashby (1929), s.v. Theatrum Marcelli",
        "LTUR V (1999), s.v. Theatrum Marcelli (P. Ciancio Rossetto)",
        "Claridge, Rome (2010), pp. 273-276",
      ],
      districtTag: "Campus Martius (Circus Flaminius)",
      audit: {
        passed: true,
        auditedBy: "critic-c07",
        vertexCount: 51387,
        triangleCount: 24189,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Verified canonical Doric-Ionic-Corinthian 3-tier semicircular travertine cavea, safe ellipseArcadeTier ratios, FUR frag. 31a-c basilica versurae & curved postscaenium exedra, grounded stylobate, and Lanciani FUR tav. 29 citation.",
      },
    },
    build: buildTheatreOfMarcellus,
  },
  {
    meta: {
      id: "monument:rome:a4-apollo-sosianus",
      title: "Temple of Apollo Sosianus",
      latinName: "Aedes Apollinis Sosiani",
      category: "monument",
      culture: "roman",
      eraSpan: [-25, 2100],
      landmarkIds: ["a4-apollo-sosianus"],
      dimensionsM: [35.6, 21.7, 22],
      materials: [
        "Carrara white marble (fluted pycnostyle columns & cella)",
        "Travertine podium core & terrace paving",
        "Cipollino dado & Giallo Antico Actium triumph frieze",
        "Kiln terracotta roof tiles & antefixes",
        "Cedarwood & gilded bronze doors and Delphic acroteria",
      ],
      tinyGladeDetails: [
        "Lofty Augustan marble-faced podium with cheek-wall parotid bronzes plus twin Theatre-crowded lateral staircases",
        "Pycnostyle hexastyle fluted Carrara Corinthian pronaos & pseudoperipteral engaged half-columns around the cella",
        "Layered Cipollino orthostate socle, Giallo Antico Actium triumph frieze band & pedimented bronze-studded sanctuary portal",
        "Classical Greek Amazonomachy sculptural silhouettes in the marble tympanum, terracotta eaves antefixes & gilded Apollo apex statue",
        "Forecourt Altar of Apollo Medicus, cerulean-water Perirrhanterion healing basin, sacred cypresses, bryophyte moss & climbing ivy",
      ],
      historicalSources: [
        "Livy, Ab Urbe Condita 4.25.3, 4.29.7",
        "Pliny the Elder, Naturalis Historia 13.53, 36.28, 36.34",
        "Platner & Ashby (1929), s.v. Apollo, Aedes; Lanciani FUR, tav. 29",
        "LTUR I (1993), s.v. Apollo, Aedes in Circo (A. Viscogliosi)",
        "Viscogliosi, Il tempio di Apollo in Circo e la formazione del linguaggio architettonico augusteo (1996)",
        "Claridge, Rome (2010), pp. 276-279",
      ],
      districtTag: "Campus Martius (Circus Flaminius)",
      audit: {
        passed: true,
        auditedBy: "critic-c07",
        vertexCount: 9499,
        triangleCount: 4623,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Verified Viscogliosi twin lateral stair flights, pycnostyle hexastyle Carrara Corinthian pronaos, Cipollino/Giallo Antico cella layering, Amazonomachy tympanum figures, healing Perirrhanterion basin, and strict footprint bounds.",
      },
    },
    build: buildTempleOfApolloSosianus,
  },
];
