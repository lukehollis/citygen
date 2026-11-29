// Tiny Glade 3D Monument Blueprints — Rome Shard m36
// Landmarks: Castra Praetoria, Pavilion of the Horti Sallustiani, Basilica of the Saviour (St John Lateran)

import { FACADE, mix, shade, type Solid } from "@/worlds/cities/engine/solids";
import { makeFacadeSurf, TG_ROMAN_PALETTE, TG_SURF, TgCityKit } from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";

const P = TG_ROMAN_PALETTE;

/** Emits a well-proportioned arcade with strictly non-degenerate arch openings. */
function safeArcade(
  k: TgCityKit,
  u: number,
  v: number,
  y: number,
  w: number,
  d: number,
  h: number,
  bays: number,
  color: string,
  turn = 0,
  surf = TG_SURF.opusTestaceum,
  detail = false
): void {
  const n = Math.max(1, Math.round(bays));
  const bay = Math.max(0.8, w / n);
  const aw = Math.max(0.45, Math.min(bay * 0.66, h * 0.68));
  const ah = Math.max(0.35, Math.min(h * 0.54, h - aw * 0.5 - 0.35));
  k.arcade(u, v, y, w, d, h, n, aw, ah, color, turn, surf, detail);
}

// ---------------------------------------------------------------------------
// 1. Castra Praetoria (AD 23) — Fortress & Barracks of the Praetorian Guard
// ---------------------------------------------------------------------------

function buildCastraPraetoria(ctx: MonumentBuildCtx): Solid[] {
  const { p, rng, brick, stone, marble, plaster } = ctx;
  const k = new TgCityKit(p, rng);
  const L = Math.max(40, p.L);
  const W = Math.max(40, p.W);
  const H = Math.max(6, p.H);
  const y = p.y;

  const halfL = L * 0.5 - Math.max(0.9, L * 0.008);
  const halfW = W * 0.5 - Math.max(0.9, W * 0.008);
  const brickC = mix(brick, P.opusBrick, 0.5);
  const brickDark = mix(P.opusBrickDark, brickC, 0.35);
  const travC = mix(stone, P.travertine, 0.55);
  const plasterC = mix(plaster, P.limewashOchre, 0.35);
  const wallT = Math.max(2.4, Math.min(4.8, Math.min(L, W) * 0.012));
  const cornerR = Math.min(halfL, halfW) * 0.095;
  const cu = halfL - cornerR;
  const cv = halfW - cornerR;

  // Grounded camp terrace, orthogonal basalt streets & Forum Castrorum assembly plaza
  k.box(0, 0, y, halfL * 1.98, halfW * 1.98, 0.36, shade(P.anisTufa, 0.94), TG_SURF.cobbleCourt, TG_SURF.cobbleCourt);
  const gy = y + 0.36;
  const gateSpan = Math.min(L, W) * 0.068;
  const gateHalf = gateSpan * 0.5;
  const roadW = Math.max(4.5, gateSpan * 0.46);
  k.box(0, 0, gy, halfL * 1.92, roadW, 0.14, P.silexBasalt, TG_SURF.silexBasalt, TG_SURF.silexBasalt);
  k.box(0, 0, gy, roadW, halfW * 1.92, 0.14, P.silexBasalt, TG_SURF.silexBasalt, TG_SURF.silexBasalt);
  k.box(0, 0, gy, L * 0.3, W * 0.28, 0.18, shade(travC, 0.96), TG_SURF.travertineAshlar, TG_SURF.marblePaving);

  // Playing-card rounded perimeter corners + corner bell-turrets
  const cornerSpecs: Array<[number, number, number, number]> = [
    [cu, cv, 0, Math.PI * 0.5],
    [-cu, cv, Math.PI * 0.5, Math.PI],
    [-cu, -cv, Math.PI, Math.PI * 1.5],
    [cu, -cv, Math.PI * 1.5, Math.PI * 2],
  ];
  const turretR = Math.min(wallT * 0.92, cornerR * 0.34);
  for (const [cx, cz, a0, a1] of cornerSpecs) {
    k.ring(cx, cz, gy, cornerR, cornerR, wallT, H, brickC, { a0, a1, seg: 20, surf: TG_SURF.opusTestaceum });
    k.ring(cx, cz, gy + H - 0.35, cornerR + 0.2, cornerR + 0.2, wallT + 0.4, 0.4, travC, { a0, a1, seg: 20, surf: TG_SURF.travertineAshlar, detail: true });
    const midA = (a0 + a1) * 0.5;
    const tu = cx + Math.cos(midA) * (cornerR - wallT - turretR * 0.72);
    const tv = cz + Math.sin(midA) * (cornerR - wallT - turretR * 0.72);
    k.cyl(tu, tv, gy, turretR, H * 1.48, brickDark, 12, undefined, TG_SURF.opusTestaceum);
    k.cyl(tu, tv, gy + H * 1.44, turretR * 1.08, 0.36, travC, 12, undefined, TG_SURF.travertineAshlar, undefined, true);
    k.bellConicalRoof(tu, tv, gy + H * 1.48, turretR * 1.12, H * 0.52, k.pickKilnTile(), TG_SURF.terracottaRoof, 14, P.giltBronze);
  }

  // Straight brick curtain walls with inner vaulted casemates, parapet merlons & watchtowers
  const emitWallFlank = (u: number, v: number, len: number, turn: number, inU: number, inV: number): void => {
    const ct = Math.cos(turn);
    const st = Math.sin(turn);
    const caseD = wallT * 1.15;
    k.box(u, v, gy, len, wallT, 1.1, travC, TG_SURF.rusticAshlar, undefined, turn);
    k.box(u, v, gy + 1.1, len, wallT, H - 1.1, brickC, TG_SURF.opusTestaceum, undefined, turn);
    k.box(u, v, gy + H - 0.35, len + 0.2, wallT + 0.35, 0.38, travC, TG_SURF.travertineAshlar, undefined, turn, true);
    safeArcade(k, u + inU * (wallT * 0.5 + caseD * 0.5), v + inV * (wallT * 0.5 + caseD * 0.5), gy, Math.max(4, len - 2.0), caseD, H * 0.68, Math.max(3, Math.min(12, Math.round(len / 12))), shade(brickC, 0.94), turn, TG_SURF.opusTestaceum, true);
    const nMerl = Math.max(4, Math.min(14, Math.floor(len / 9)));
    for (let i = 0; i < nMerl; i++) {
      const lx = -len * 0.45 + (len * 0.9 * i) / Math.max(1, nMerl - 1);
      k.box(u + lx * ct - inU * (wallT * 0.3), v + lx * st - inV * (wallT * 0.3), gy + H, 1.45, 0.68, 1.15, brickDark, TG_SURF.opusTestaceum, undefined, turn, true);
    }
    const towW = Math.max(4.4, wallT * 1.45);
    const towD = Math.max(4.4, wallT * 1.38);
    const towH = H * 1.52;
    for (const frac of [-0.26, 0.26]) {
      const lx = frac * len;
      const tu = u + lx * ct + inU * (towD * 0.5 - wallT * 0.5);
      const tv = v + lx * st + inV * (towD * 0.5 - wallT * 0.5);
      k.box(tu, tv, gy, towW, towD, towH, brickDark, TG_SURF.opusTestaceum, undefined, turn);
      k.box(tu, tv, gy + towH - 0.3, towW + 0.45, towD + 0.45, 0.34, travC, TG_SURF.travertineAshlar, undefined, turn, true);
      k.hip(tu, tv, gy + towH, towW + 0.65, towD + 0.65, towW * 0.34, k.pickKilnTile(), TG_SURF.terracottaRoof, turn);
      if (frac > 0) k.climbingIvy(tu + inU * (towD * 0.5), tv + inV * (towD * 0.5), gy + 0.4, towH * 0.62, Math.atan2(inV, inU));
    }
  };
  const flankV = Math.max(4, cv - gateHalf);
  const flankU = Math.max(4, cu - gateHalf);
  for (const s1 of [-1, 1]) {
    for (const s2 of [-1, 1]) {
      emitWallFlank(s1 * (halfL - wallT * 0.5), s2 * (gateHalf + flankV * 0.5), flankV, Math.PI * 0.5, -s1, 0);
      emitWallFlank(s2 * (gateHalf + flankU * 0.5), s1 * (halfW - wallT * 0.5), flankU, 0, 0, -s1);
    }
  }

  // Four cardinal twin-towered gateways (Porta Praetoria, Decumana, Principalis Dextra & Sinistra)
  const emitGatehouse = (u: number, v: number, turn: number, inU: number, inV: number): void => {
    const ct = Math.cos(turn);
    const st = Math.sin(turn);
    const towW = Math.max(5.2, gateSpan * 0.28);
    const towD = Math.max(5.5, wallT * 1.75);
    const towH = H * 1.72;
    const archSpan = Math.max(4.5, gateSpan - towW * 1.7);
    const gu = u + inU * (towD * 0.5 - wallT * 0.5);
    const gv = v + inV * (towD * 0.5 - wallT * 0.5);
    safeArcade(k, gu, gv, gy, archSpan, wallT * 1.1, H * 1.18, 2, travC, turn, TG_SURF.grandAshlar);
    k.box(gu, gv, gy + H * 1.18, archSpan + 0.5, wallT * 1.25, H * 0.24, brickC, TG_SURF.opusTestaceum, undefined, turn);
    k.box(gu, gv, gy + H * 1.42, archSpan + 0.85, wallT * 1.38, 0.36, travC, TG_SURF.travertineAshlar, undefined, turn, true);
    k.saggingGableRoof(gu, gv, gy + H * 1.44, archSpan * 0.96, wallT * 1.18, H * 0.28, { roofColor: k.pickKilnTile(), gableWallColor: travC, turn, segments: 2, eaveOverhang: 0.3 });
    const offset = archSpan * 0.5 + towW * 0.42;
    for (const side of [-1, 1]) {
      const tu = gu + side * offset * ct;
      const tv = gv + side * offset * st;
      k.quoinedWallBox(tu, tv, gy, towW, towD, towH, { wallColor: brickC, quoinColor: travC, dadoColor: shade(travC, 0.92), surf: TG_SURF.opusTestaceum, floors: 3, turn, quoins: true });
      k.hip(tu, tv, gy + towH, towW + 0.65, towD + 0.65, towW * 0.38, k.pickKilnTile(), TG_SURF.terracottaRoof, turn);
    }
    k.mossCushions(gu + inU * (towD * 0.75), gv + inV * (towD * 0.75), gy, 3.6, 3.6, 3, 0.45);
  };
  emitGatehouse(halfL - wallT * 0.5, 0, Math.PI * 0.5, -1, 0);
  emitGatehouse(-(halfL - wallT * 0.5), 0, Math.PI * 0.5, 1, 0);
  emitGatehouse(0, halfW - wallT * 0.5, 0, 0, -1);
  emitGatehouse(0, -(halfW - wallT * 0.5), 0, 0, 1);

  // Central Principia (Headquarters), apsed Aedes Signorum & Imperial Adlocutio Tribunal
  const princL = L * 0.11;
  const princW = W * 0.16;
  const pod = k.steppedPodium(0, 0, gy + 0.16, princL, princW, 1.5, { stoneColor: travC, marbleColor: marble, frontStairs: true, stairWidthFrac: 0.65, parotidStatues: true });
  const hallL = Math.max(6, princL - pod.stairDepth - 1.2);
  const hallU = -pod.stairDepth * 0.5 - 0.3;
  k.quoinedWallBox(hallU, 0, pod.topY, hallL * 0.76, princW * 0.9, H * 1.28, { wallColor: plasterC, quoinColor: travC, dadoColor: P.pompeianRed, surf: makeFacadeSurf(FACADE.temple, H * 0.64, pod.topY, 4.4, true), floors: 2, quoins: true });
  k.colRow(hallU + hallL * 0.46, -princW * 0.42, hallU + hallL * 0.46, princW * 0.42, 8, pod.topY, H * 1.12, 0.58, "corinthian", marble);
  k.saggingGableRoof(hallU, 0, pod.topY + H * 1.28, princW * 0.92, hallL * 0.92, H * 0.52, { roofColor: k.pickKilnTile(), gableWallColor: travC, turn: Math.PI * 0.5, segments: 3, antefixes: true });
  const apseR = Math.min(princW * 0.2, 10.5);
  k.cyl(hallU - hallL * 0.44, 0, pod.topY, apseR, H * 1.05, brickC, 18, undefined, TG_SURF.opusTestaceum);
  k.dome(hallU - hallL * 0.44, 0, pod.topY + H * 1.05, apseR * 1.02, apseR * 0.52, P.kilnTiles[2], 18, TG_SURF.terracottaRoof);
  k.cyl(hallU - hallL * 0.44, 0, pod.topY + H * 1.05 + apseR * 0.5, 0.35, 2.2, P.giltBronze, 8, 0.08, undefined, undefined, true);

  const tribU = L * 0.115;
  k.box(tribU, 0, gy + 0.16, L * 0.032, W * 0.052, 1.35, travC, TG_SURF.grandAshlar, TG_SURF.marblePaving);
  k.statue(tribU, 0, gy + 1.51, 4.4, P.giltBronze, true, true);
  for (const sv of [-1, 1]) {
    k.statue(tribU + L * 0.012, sv * W * 0.022, gy + 1.51, 3.0, P.agedBronze, false, false);
    k.cypress(L * 0.075, sv * W * 0.095, gy + 0.16, 10.2);
  }

  // Praetorium (Commandant's Peristyle Residence) with cerulean pool, cypresses & stone pines
  const praeU = -L * 0.155;
  const praeL = L * 0.095;
  const praeW = W * 0.155;
  k.box(praeU, 0, gy, praeL, praeW, 0.45, travC, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  k.box(praeU, 0, gy + 0.45, praeL * 0.38, praeW * 0.36, 0.5, marble, TG_SURF.travertineAshlar);
  k.box(praeU, 0, gy + 0.82, praeL * 0.32, praeW * 0.3, 0.16, P.ceruleanWater);
  k.mossCushions(praeU, 0, gy + 0.94, praeL * 0.32, praeW * 0.3, 5, 0.48);
  for (const sv of [-1, 1]) {
    k.quoinedWallBox(praeU, sv * praeW * 0.36, gy + 0.45, praeL * 0.94, praeW * 0.24, H * 0.88, { wallColor: P.limewashCream, quoinColor: travC, dadoColor: P.pompeianOchre, floors: 2, quoins: true });
    k.saggingGableRoof(praeU, sv * praeW * 0.36, gy + 0.45 + H * 0.88, praeL * 0.96, praeW * 0.26, H * 0.34, { roofColor: k.pickKilnTile(), gableWallColor: P.limewashCream, segments: 3, antefixes: true });
    k.stonePine(praeU + praeL * 0.22, sv * praeW * 0.14, gy + 0.45, 11.4);
    k.cypress(praeU - praeL * 0.22, sv * praeW * 0.14, gy + 0.45, 8.8);
  }

  // Quadripartite Centurial Barracks (Strigae / Contubernia) + Buttressed Military Horrea
  const emitBarrackBlock = (bu: number, bv: number, bLen: number, bWid: number, centDir: number): void => {
    const bH = H * 0.82;
    const centLen = Math.min(bLen * 0.22, bWid * 0.72);
    const bodyLen = Math.max(4, bLen - centLen);
    const bodyU = bu - centDir * (centLen * 0.5);
    const centU = bu + centDir * (bodyLen * 0.5);
    const verV = bv - Math.sign(bv) * (bWid * 0.46);
    k.quoinedWallBox(bodyU, bv, gy, bodyLen, bWid * 0.8, bH, { wallColor: mix(brickC, plasterC, 0.38), quoinColor: travC, dadoColor: P.pompeianRed, surf: makeFacadeSurf(FACADE.domus, bH * 0.5, gy, 3.6, true), floors: 2, quoins: false });
    k.saggingGableRoof(bodyU, bv, gy + bH, bodyLen, bWid * 0.84, H * 0.34, { roofColor: k.pickKilnTile(), gableWallColor: travC, segments: 3, antefixes: true });
    k.colRow(bodyU - bodyLen * 0.44, verV, bodyU + bodyLen * 0.44, verV, Math.max(5, Math.min(12, Math.round(bodyLen / 8.5))), gy, bH * 0.52, 0.32, "tuscan", travC);
    k.box(bodyU, verV, gy + bH * 0.52, bodyLen * 0.94, bWid * 0.16, 0.32, shade(k.pickKilnTile(), 0.92), TG_SURF.terracottaRoof, undefined, 0, true);
    k.quoinedWallBox(centU, bv, gy, centLen, bWid, bH * 1.14, { wallColor: P.limewashApricot, quoinColor: travC, dadoColor: P.pompeianRed, floors: 2, quoins: true });
    k.hip(centU, bv, gy + bH * 1.14, centLen + 0.8, bWid + 0.8, H * 0.38, k.pickKilnTile(), TG_SURF.terracottaRoof);
    k.maenianum(centU, bv - Math.sign(bv) * (bWid * 0.5 + 0.65), gy + bH * 0.56, Math.min(centLen * 0.65, 7.5), 1.25, bv > 0 ? Math.PI : 0);
  };

  for (const sv of [-1, 1]) {
    for (const vFrac of [0.18, 0.325]) {
      emitBarrackBlock(L * 0.285, sv * W * vFrac, L * 0.24, W * 0.078, 1);
      emitBarrackBlock(-L * 0.315, sv * W * vFrac, L * 0.19, W * 0.078, -1);
    }
    const horU = -L * 0.11;
    const horV = sv * W * 0.295;
    const horL = L * 0.115;
    const horW = W * 0.075;
    const horH = H * 0.92;
    k.quoinedWallBox(horU, horV, gy, horL, horW, horH, { wallColor: brickDark, quoinColor: travC, surf: TG_SURF.opusTestaceum, floors: 2, quoins: true });
    for (let bi = 0; bi < 6; bi++) {
      const bu = horU - horL * 0.42 + (horL * 0.84 * bi) / 5;
      for (const side of [-1, 1]) k.box(bu, horV + side * (horW * 0.5 + 0.35), gy, 0.9, 0.7, horH * 0.92, brickC, TG_SURF.opusTestaceum, undefined, 0, true);
    }
    k.saggingGableRoof(horU, horV, gy + horH, horL, horW + 0.4, H * 0.34, { roofColor: k.pickKilnTile(), gableWallColor: travC, segments: 2, antefixes: true });
    k.stonePine(L * 0.13, sv * W * 0.24, gy, 11.8);
  }

  return k.out;
}

// ---------------------------------------------------------------------------
// 2. Pavilion of the Horti Sallustiani (AD 126) — Hadrianic Domed Nymphaeum
// ---------------------------------------------------------------------------

function buildHortiSallustiani(ctx: MonumentBuildCtx): Solid[] {
  const { p, rng, brick, stone, marble, plaster } = ctx;
  const k = new TgCityKit(p, rng);
  const L = Math.max(24, p.L);
  const W = Math.max(24, p.W);
  const H = Math.max(10, p.H);
  const y = p.y;

  const brickC = mix(brick, P.opusBrick, 0.55);
  const brickWarm = mix(P.opusBrickDark, brickC, 0.4);
  const travC = mix(stone, P.travertine, 0.55);
  const marbleC = mix(marble, P.carraraMarble, 0.6);
  const plasterC = mix(plaster, P.limewashCream, 0.5);

  k.box(0, -W * 0.02, y, L * 0.95, W * 0.91, 0.48, shade(travC, 0.94), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  const gy = y + 0.48;

  // Rear Semicircular Quirinal Retaining Exedra (-v hillside) with pines, cypresses & ivy
  const exCenterV = -W * 0.04;
  const exRx = L * 0.4;
  const exRz = W * 0.38;
  const exTh = Math.max(2.0, Math.min(L, W) * 0.046);
  const exH1 = H * 0.5;
  const exH2 = H * 0.24;
  const a0 = Math.PI * 1.07;
  const a1 = Math.PI * 1.93;
  k.ring(0, exCenterV, gy, exRx, exRz, exTh, exH1, brickC, { a0, a1, seg: 36, surf: TG_SURF.opusTestaceum });
  k.ring(0, exCenterV, gy + exH1 - 0.35, exRx + 0.28, exRz + 0.28, exTh + 0.5, 0.42, travC, { a0, a1, seg: 36, surf: TG_SURF.travertineAshlar, detail: true });
  k.ring(0, exCenterV, gy + exH1, exRx - 0.3, exRz - 0.3, exTh * 0.78, exH2, shade(brickC, 0.95), { a0, a1, seg: 36, surf: TG_SURF.opusTestaceum });
  const nButt = 9;
  for (let i = 0; i < nButt; i++) {
    const a = a0 + ((a1 - a0) * i) / Math.max(1, nButt - 1);
    const tu = Math.cos(a) * (exRx - exTh * 0.55);
    const tv = exCenterV + Math.sin(a) * (exRz - exTh * 0.55);
    k.box(Math.cos(a) * (exRx - exTh * 0.45), exCenterV + Math.sin(a) * (exRz - exTh * 0.45), gy, 1.45, 2.1, exH1 + exH2 * 0.85, brickWarm, TG_SURF.opusTestaceum, undefined, a, true);
    if (i % 2 === 0) k.stonePine(tu, tv, gy + exH1 + exH2, 8.2 + (i % 3) * 0.7);
    else {
      k.cypress(tu, tv, gy + exH1 + exH2, 8.0);
      k.climbingIvy(Math.cos(a) * (exRx - exTh - 0.14), exCenterV + Math.sin(a) * (exRz - exTh - 0.14), gy + 0.5, exH1 * 0.85, a + Math.PI);
    }
  }

  // Central Hadrianic Pumpkin-Domed Rotunda (Aula Adrianea)
  const rotV = -W * 0.06;
  const rotR = Math.min(L * 0.165, W * 0.185);
  const rotSocleH = H * 0.08;
  const rotDrumH = H * 0.41;
  const clerH = H * 0.21;
  const domeBaseY = gy + rotSocleH + rotDrumH + clerH;
  const domeH = H * 0.35;

  k.cyl(0, rotV, gy, rotR * 1.08, rotSocleH, travC, 28, undefined, TG_SURF.grandAshlar, TG_SURF.marblePaving);
  k.cyl(0, rotV, gy + rotSocleH, rotR, rotDrumH, brickC, 28, undefined, TG_SURF.opusTestaceum);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    k.box(Math.cos(a) * (rotR + 0.36), rotV + Math.sin(a) * (rotR + 0.36), gy + rotSocleH, 1.0, 1.3, rotDrumH, brickWarm, TG_SURF.opusTestaceum, undefined, a, true);
    k.col(Math.cos(a) * (rotR + 0.82), rotV + Math.sin(a) * (rotR + 0.82), gy + rotSocleH, 0.36, rotDrumH * 0.94, "corinthian", P.gialloAntico, undefined, true);
  }
  k.cyl(0, rotV, gy + rotSocleH + rotDrumH - 0.35, rotR * 1.06, 0.55, travC, 28, undefined, TG_SURF.travertineAshlar);
  k.ellipseArcadeTier(0, rotV, gy + rotSocleH + rotDrumH + 0.15, rotR * 0.91, rotR * 0.91, clerH, 16, 1.15, plasterC, { archW: 0.54, archH: 0.44, order: "ionic", colColor: marbleC, surf: TG_SURF.opusTestaceum });
  k.steppedDome(0, rotV, domeBaseY, rotR * 0.94, domeH, { stepCount: 4, domeColor: mix(P.leadDome, P.kilnTiles[2], 0.34), stepColor: brickC, oculusRadius: rotR * 0.17, seg: 24 });
  // 12 sculptural radial terracotta ribs articulating Hadrian's pumpkin-vault lobes
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    k.frustum(Math.cos(a) * (rotR * 0.66), rotV + Math.sin(a) * (rotR * 0.66), domeBaseY + domeH * 0.12, rotR * 0.42, 0.52, domeH * 0.46, rotR * 0.18, 0.34, shade(P.kilnTiles[3], 0.94), TG_SURF.terracottaRoof, a, true);
  }
  k.cyl(0, rotV, domeBaseY + domeH - 0.1, rotR * 0.14, 1.15, P.giltBronze, 12, rotR * 0.04, undefined, undefined, true);

  // Projecting front vestibule portico on +v face of rotunda (pediment facing +v)
  const vestV = rotV + rotR + W * 0.045;
  const vestW = rotR * 0.92;
  const vestD = W * 0.09;
  k.box(0, vestV, gy, vestW, vestD, rotSocleH, travC, TG_SURF.grandAshlar, TG_SURF.marblePaving);
  k.colRow(-vestW * 0.42, vestV + vestD * 0.38, vestW * 0.42, vestV + vestD * 0.38, 4, gy + rotSocleH, rotDrumH * 0.92, 0.44, "corinthian", P.cipollino);
  k.pedimentedRoof(0, vestV, gy + rotSocleH + rotDrumH * 0.92, vestD + 0.5, vestW + 0.35, 1.25, { marbleColor: marbleC, friezeColor: P.gialloAntico, roofColor: k.pickKilnTile(), pitch: 0.22, acroteria: true, turn: Math.PI * 0.5 });

  // Symmetrical Multi-Storey Hadrianic Triclinium Wings (-u and +u)
  const wingW = L * 0.21;
  const wingD = W * 0.27;
  const wingH = H * 0.58;
  for (const su of [-1, 1]) {
    const wu = su * L * 0.3;
    const wv = W * 0.02;
    k.quoinedWallBox(wu, wv, gy, wingW, wingD, wingH, { wallColor: mix(brickC, plasterC, 0.45), quoinColor: travC, dadoColor: P.pompeianRed, surf: makeFacadeSurf(FACADE.domus, wingH / 3, gy, 3.2, true), floors: 3, quoins: true });
    safeArcade(k, wu, wv + wingD * 0.5 - 0.55, gy, wingW * 0.88, 1.1, wingH * 0.42, 3, travC, 0, TG_SURF.travertineAshlar, true);
    k.vault(wu + su * (wingW * 0.3), wv, gy + wingH * 0.48, wingW * 0.32, wingD * 0.52, wingD * 0.16, brickWarm, 0, TG_SURF.terracottaRoof, 10, true);
    k.maenianum(wu, wv + wingD * 0.5 + 0.58, gy + wingH * 0.52, wingW * 0.48, 1.15, 0);
    k.saggingGableRoof(wu, wv, gy + wingH, wingW, wingD, H * 0.18, { roofColor: k.pickKilnTile(), gableWallColor: plasterC, segments: 2, eaveOverhang: 0.36, antefixes: true });
    k.climbingIvy(wu - su * (wingW * 0.5), wv + wingD * 0.25, gy + 0.3, wingH * 0.65, su > 0 ? Math.PI : 0);
  }

  // Front Sunken Nymphaeum Reflecting Pool (Stagnum), Cipollino Porticoes & Sculptural Court (+v)
  const poolV = W * 0.275;
  const poolW = L * 0.46;
  const poolD = W * 0.19;
  k.box(0, poolV, gy, poolW, poolD, 0.72, marbleC, TG_SURF.grandAshlar, TG_SURF.marblePaving);
  k.box(0, poolV, gy + 0.58, poolW - 1.5, poolD - 1.5, 0.2, P.ceruleanWater);
  k.cyl(0, poolV, gy + 0.6, Math.min(poolW, poolD) * 0.22, 0.55, marbleC, 18, undefined, TG_SURF.grandAshlar);
  k.cyl(0, poolV, gy + 1.12, Math.min(poolW, poolD) * 0.17, 0.14, P.ceruleanWater, 16);
  k.cyl(0, poolV, gy + 1.18, 0.48, 1.75, P.gialloAntico, 10, 0.26, undefined, undefined, true);
  k.dome(0, poolV, gy + 2.9, 0.68, 0.55, P.giltBronze, 10, undefined, true);
  k.mossCushions(0, poolV, gy + 0.74, poolW * 0.84, poolD * 0.84, 7, 0.44);

  for (const su of [-1, 1]) {
    const portU = su * (poolW * 0.5 + L * 0.085);
    const portD = poolD + W * 0.11;
    k.box(portU, poolV, gy, L * 0.11, portD, 0.32, travC, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
    k.colRow(portU - su * (L * 0.036), poolV - portD * 0.42, portU - su * (L * 0.036), poolV + portD * 0.42, 5, gy + 0.32, H * 0.34, 0.34, "corinthian", P.cipollino);
    k.saggingGableRoof(portU, poolV, gy + 0.32 + H * 0.34, portD * 0.94, L * 0.1, H * 0.11, { roofColor: k.pickKilnTile(), gableWallColor: marbleC, turn: Math.PI * 0.5, segments: 2, eaveOverhang: 0.26 });
    k.statue(su * (poolW * 0.36), poolV - poolD * 0.58, gy, 3.1, marbleC, false, true);
    k.statue(su * (poolW * 0.44), poolV + poolD * 0.58, gy, 2.8, P.agedBronze, false, true);
    k.cypress(su * (L * 0.4), W * 0.385, gy, 9.2);
  }
  const stepStartV = W * 0.435;
  const stepDepth = Math.min(3.4, W * 0.052);
  for (let s = 0; s < 4; s++) {
    const frac = 1 - s / 4;
    k.box(0, stepStartV + (frac * stepDepth) * 0.5, y, L * 0.32, stepDepth * frac, 0.12 * (s + 1), marbleC, undefined, TG_SURF.marblePaving);
  }

  return k.out;
}

// ---------------------------------------------------------------------------
// 3. Basilica of the Saviour — St John Lateran (AD 324)
// ---------------------------------------------------------------------------

function buildLateranBasilica(ctx: MonumentBuildCtx): Solid[] {
  const { p, rng, brick, stone, marble, plaster } = ctx;
  const k = new TgCityKit(p, rng);
  const L = Math.max(48, p.L);
  const W = Math.max(36, p.W);
  const H = Math.max(16, p.H);
  const y = p.y;

  const brickC = mix(brick, P.opusBrick, 0.55);
  const brickDark = mix(P.opusBrickDark, brickC, 0.35);
  const travC = mix(stone, P.travertine, 0.6);
  const marbleC = mix(marble, P.carraraMarble, 0.65);
  const plasterC = mix(plaster, P.limewashCream, 0.5);

  const terrBackU = -L * 0.48;
  const terrFrontU = L * 0.4585;
  k.box((terrBackU + terrFrontU) * 0.5, 0, y, terrFrontU - terrBackU, W * 0.96, 0.52, shade(travC, 0.94), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  const gy = y + 0.52;

  // Constantinian 5-Aisle Basilica Plan (Central Nave + 2 Inner Aisles + 2 Outer Aisles)
  const basW = W * 0.48;
  const naveW = basW * 0.34;
  const inAisleW = basW * 0.17;
  const outAisleW = basW * 0.16;
  const naveL = L * 0.54;
  const naveU = -L * 0.02;
  const naveH = H * 0.68;
  const inAisleH = naveH * 0.56;
  const outAisleH = naveH * 0.38;
  const naveRoofH = Math.min(H * 0.29, naveW * 0.34);

  // Soaring Central Nave with clerestory arched window arcades & sagging kiln gable roof
  k.box(naveU, 0, gy, naveL, naveW, naveH * 0.6, brickC, TG_SURF.opusTestaceum);
  k.box(naveU, 0, gy + naveH * 0.6, naveL + 0.3, naveW + 0.3, 0.42, travC, TG_SURF.travertineAshlar, undefined, 0, true);
  k.box(naveU, 0, gy + naveH * 0.6, naveL, naveW * 0.96, naveH * 0.4, shade(brickC, 0.96), TG_SURF.opusTestaceum);
  const clerBays = Math.max(6, Math.min(14, Math.round(naveL / 6.5)));
  for (const sv of [-1, 1]) {
    safeArcade(k, naveU, sv * (naveW * 0.5 - 0.35), gy + naveH * 0.62, naveL * 0.94, 0.85, naveH * 0.34, clerBays, plasterC, 0, TG_SURF.opusTestaceum, true);
  }
  k.box(naveU, 0, gy + naveH - 0.35, naveL + 0.6, naveW + 0.6, 0.45, travC, TG_SURF.travertineAshlar, undefined, 0, true);
  k.saggingGableRoof(naveU, 0, gy + naveH, naveL, naveW + 0.3, naveRoofH, { roofColor: k.pickKilnTile(), gableWallColor: travC, segments: 4, eaveOverhang: 0.45, antefixes: true });

  // Four Stepped Side Aisles (2 Inner + 2 Outer) & exterior brick buttress pilasters
  for (const sv of [-1, 1]) {
    const inV = sv * (naveW * 0.5 + inAisleW * 0.5);
    k.box(naveU, inV, gy, naveL * 0.98, inAisleW, inAisleH, shade(brickC, 0.97), TG_SURF.opusTestaceum);
    k.box(naveU, inV, gy + inAisleH - 0.28, naveL * 0.99, inAisleW + 0.32, 0.32, travC, TG_SURF.travertineAshlar, undefined, 0, true);
    k.saggingGableRoof(naveU, inV, gy + inAisleH, naveL * 0.97, inAisleW, inAisleW * 0.24, { roofColor: shade(k.pickKilnTile(), 0.96), gableWallColor: travC, segments: 3, eaveOverhang: 0.24 });
    const outV = sv * (naveW * 0.5 + inAisleW + outAisleW * 0.5);
    k.quoinedWallBox(naveU, outV, gy, naveL * 0.96, outAisleW, outAisleH, { wallColor: shade(brickC, 0.93), quoinColor: travC, surf: TG_SURF.opusTestaceum, floors: 2, quoins: true });
    k.saggingGableRoof(naveU, outV, gy + outAisleH, naveL * 0.95, outAisleW, outAisleW * 0.22, { roofColor: shade(k.pickKilnTile(), 0.92), gableWallColor: travC, segments: 3, eaveOverhang: 0.24 });
    for (let bi = 0; bi < 8; bi++) {
      const bu = naveU - naveL * 0.43 + (naveL * 0.86 * bi) / 7;
      k.box(bu, sv * (basW * 0.5 + 0.25), gy, 0.95, 0.65, outAisleH * 0.96, brickDark, TG_SURF.opusTestaceum, undefined, 0, true);
    }
  }

  // Western Constantinian Transept Wings & Semicircular Vaulted Brick Apse (-u)
  const transU = naveU - naveL * 0.5 - L * 0.042;
  const transL = L * 0.095;
  const transW = basW * 1.12;
  k.quoinedWallBox(transU, 0, gy, transL, transW, naveH * 0.96, { wallColor: brickC, quoinColor: travC, surf: TG_SURF.opusTestaceum, floors: 3, quoins: true });
  k.saggingGableRoof(transU, 0, gy + naveH * 0.96, transW, transL + 0.3, naveRoofH * 0.86, { roofColor: k.pickKilnTile(), gableWallColor: travC, turn: Math.PI * 0.5, segments: 3, antefixes: true });
  const apseR = Math.min(naveW * 0.48, L * 0.068);
  const apseU = transU - transL * 0.46;
  const apseH = naveH * 0.78;
  k.cyl(apseU, 0, gy, apseR, apseH, brickC, 22, undefined, TG_SURF.opusTestaceum);
  k.cyl(apseU, 0, gy + apseH - 0.35, apseR * 1.05, 0.45, travC, 22, undefined, TG_SURF.travertineAshlar, undefined, true);
  k.dome(apseU, 0, gy + apseH, apseR * 1.03, apseR * 0.48, P.kilnTiles[2], 22, TG_SURF.terracottaRoof);
  for (let i = 0; i < 5; i++) {
    const a = Math.PI * 0.65 + (Math.PI * 0.7 * i) / 4;
    k.col(apseU + Math.cos(a) * (apseR + 0.32), Math.sin(a) * (apseR + 0.32), gy, 0.34, apseH * 0.92, "corinthian", travC, undefined, true);
  }

  // East-Facing Monumental Facade, 5-Bay Corinthian Narthex & Quadriporticus Atrium (+u)
  const facU = naveU + naveL * 0.5;
  k.box(facU + 0.6, 0, gy, 2.2, basW + 0.6, naveH * 0.62, travC, TG_SURF.grandAshlar);
  k.box(facU + 0.6, 0, gy + naveH * 0.62, 2.2, naveW * 1.15, naveH * 0.38, marbleC, TG_SURF.grandAshlar);
  k.gable(facU + 0.6, 0, gy + naveH, naveW * 1.18, 2.5, naveRoofH * 0.92, marbleC, TG_SURF.terracottaRoof, travC, Math.PI * 0.5);
  const apexY = gy + naveH + naveRoofH * 0.92;
  k.cyl(facU + 0.8, 0, apexY, 0.24, 3.2, P.giltBronze, 8, 0.16, undefined, undefined, true);
  k.box(facU + 0.8, 0, apexY + 2.0, 0.24, 1.9, 0.28, P.giltBronze, undefined, undefined, 0, true);
  for (let i = 0; i < 5; i++) {
    const sv = -basW * 0.42 + (basW * 0.84 * i) / 4;
    if (Math.abs(sv) > naveW * 0.56) k.statue(facU + 0.8, sv, gy + naveH * 0.62, 2.9, marbleC, false, false);
  }
  const nartD = L * 0.055;
  const nartU = facU + 1.5 + nartD * 0.5;
  k.box(nartU, 0, gy, nartD, basW * 0.96, 0.9, travC, TG_SURF.grandAshlar, TG_SURF.marblePaving);
  k.colRow(nartU + nartD * 0.36, -basW * 0.44, nartU + nartD * 0.36, basW * 0.44, 6, gy + 0.9, inAisleH * 0.92, 0.56, "corinthian", P.gialloAntico);
  k.box(nartU, 0, gy + 0.9 + inAisleH * 0.92, nartD + 0.6, basW * 0.98, 1.2, marbleC, TG_SURF.grandAshlar);
  k.saggingGableRoof(nartU, 0, gy + 2.1 + inAisleH * 0.92, basW * 0.98, nartD + 0.5, 2.2, { roofColor: k.pickKilnTile(), gableWallColor: marbleC, turn: Math.PI * 0.5, segments: 3, eaveOverhang: 0.3 });

  const atrStart = nartU + nartD * 0.5;
  const atrEnd = L * 0.452;
  const atrLen = Math.max(8, atrEnd - atrStart);
  const atrU = (atrStart + atrEnd) * 0.5;
  const atrW = basW * 0.92;
  const atrH = outAisleH * 0.78;
  for (const sv of [-1, 1]) {
    safeArcade(k, atrU, sv * (atrW * 0.5 - 1.2), gy, atrLen, 2.4, atrH, Math.max(4, Math.round(atrLen / 4.2)), travC, 0, TG_SURF.travertineAshlar);
    k.saggingGableRoof(atrU, sv * (atrW * 0.5 - 1.2), gy + atrH, atrLen, 2.8, 1.35, { roofColor: k.pickKilnTile(), gableWallColor: travC, segments: 2, eaveOverhang: 0.22 });
  }
  safeArcade(k, atrEnd - 1.2, 0, gy, atrW, 2.4, atrH * 1.15, 5, travC, Math.PI * 0.5, TG_SURF.grandAshlar);
  k.saggingGableRoof(atrEnd - 1.2, 0, gy + atrH * 1.15, atrW, 2.8, 1.6, { roofColor: k.pickKilnTile(), gableWallColor: marbleC, turn: Math.PI * 0.5, segments: 3, eaveOverhang: 0.24 });
  const eastStepRun = Math.min(3.0, L * 0.022);
  for (let s = 0; s < 4; s++) {
    const frac = 1 - s / 4;
    k.box(terrFrontU + frac * (eastStepRun * 0.5), 0, y, eastStepRun * frac, atrW * 0.45, 0.13 * (s + 1), marbleC, undefined, TG_SURF.marblePaving);
  }
  // Central octagonal marble Cantharus ablution fountain
  k.cyl(atrU, 0, gy, 3.6, 0.85, marbleC, 8, undefined, TG_SURF.grandAshlar, TG_SURF.marblePaving);
  k.cyl(atrU, 0, gy + 0.72, 2.9, 0.2, P.ceruleanWater, 8);
  k.cyl(atrU, 0, gy + 0.88, 0.65, 2.1, P.agedBronze, 8, 0.32, undefined, undefined, true);
  k.dome(atrU, 0, gy + 2.95, 0.72, 0.85, P.giltBronze, 8, undefined, true);
  k.mossCushions(atrU, 0, gy + 0.88, 6.2, 6.2, 5, 0.42);

  // Constantine's Octagonal Lateran Baptistery (San Giovanni in Fonte, -v flank)
  const bapU = -L * 0.16;
  const bapV = -W * 0.37;
  const bapR = Math.max(4.5, Math.min(W * 0.1, L * 0.082));
  const bapH = H * 0.36;
  const lantH = H * 0.17;
  k.cyl(bapU, bapV, gy, bapR * 1.08, 0.9, travC, 8, undefined, TG_SURF.grandAshlar, TG_SURF.marblePaving);
  k.cyl(bapU, bapV, gy + 0.9, bapR, bapH, brickC, 8, undefined, TG_SURF.opusTestaceum);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    k.col(bapU + Math.cos(a) * (bapR + 0.25), bapV + Math.sin(a) * (bapR + 0.25), gy + 0.9, 0.35, bapH * 0.92, "corinthian", marbleC, undefined, true);
  }
  k.cyl(bapU, bapV, gy + 0.9 + bapH - 0.3, bapR * 1.05, 0.42, travC, 8, undefined, TG_SURF.travertineAshlar, undefined, true);
  k.cyl(bapU, bapV, gy + 0.9 + bapH, bapR * 0.62, lantH, plasterC, 8, undefined, TG_SURF.opusTestaceum);
  k.bellConicalRoof(bapU, bapV, gy + 0.9 + bapH + lantH, bapR * 0.68, H * 0.18, k.pickKilnTile(), TG_SURF.terracottaRoof, 8, P.giltBronze);
  // Flush barrel-vaulted vestibule bridging outer basilica aisle to Baptistery drum
  const vestStart = -basW * 0.5;
  const vestEnd = bapV + bapR * 0.72;
  const vestMidV = (vestStart + vestEnd) * 0.5;
  const vestSpan = Math.max(1.8, Math.abs(vestStart - vestEnd) + 0.8);
  k.box(bapU, vestMidV, gy, bapR * 0.56, vestSpan, bapH * 0.62, brickDark, TG_SURF.opusTestaceum);
  k.vault(bapU, vestMidV, gy + bapH * 0.62, vestSpan, bapR * 0.58, bapR * 0.2, P.kilnTiles[2], Math.PI * 0.5, TG_SURF.terracottaRoof, 8, true);

  // Lateran Cloister & Papal Patriarchium Garden Court (+v flank) + Non-overlapping Campanile
  const cloU = L * 0.02;
  const cloV = W * 0.365;
  const cloL = L * 0.3;
  const cloW = W * 0.2;
  const cloH = outAisleH * 0.72;
  const walkW = 2.6;
  for (const sv of [-1, 1]) {
    safeArcade(k, cloU, cloV + sv * (cloW * 0.5 - walkW * 0.5), gy, cloL, walkW, cloH, 7, travC, 0, TG_SURF.travertineAshlar);
    k.saggingGableRoof(cloU, cloV + sv * (cloW * 0.5 - walkW * 0.5), gy + cloH, cloL, walkW + 0.4, 1.4, { roofColor: k.pickKilnTile(), gableWallColor: travC, segments: 3, eaveOverhang: 0.2 });
  }
  for (const su of [-1, 1]) {
    safeArcade(k, cloU + su * (cloL * 0.5 - walkW * 0.5), cloV, gy, cloW - walkW * 1.4, walkW, cloH, 4, travC, Math.PI * 0.5, TG_SURF.travertineAshlar);
    k.saggingGableRoof(cloU + su * (cloL * 0.5 - walkW * 0.5), cloV, gy + cloH, cloW - walkW * 1.4, walkW + 0.4, 1.4, { roofColor: k.pickKilnTile(), gableWallColor: travC, turn: Math.PI * 0.5, segments: 2, eaveOverhang: 0.2 });
  }
  k.cyl(cloU, cloV, gy, 1.55, 1.05, marbleC, 12, undefined, TG_SURF.grandAshlar);
  k.cyl(cloU, cloV, gy + 0.92, 1.15, 0.16, P.ceruleanWater, 10);
  k.mossCushions(cloU, cloV, gy + 1.05, 3.8, 3.8, 4, 0.38);
  for (const su of [-1, 1]) for (const sv of [-1, 1]) k.cypress(cloU + su * (cloL * 0.24), cloV + sv * (cloW * 0.22), gy, 8.8);
  k.stonePine(bapU + bapR * 1.45, bapV + bapR * 0.4, gy, 12.2);
  k.stonePine(cloU + cloL * 0.62, cloV, gy, 12.6);
  k.climbingIvy(cloU - cloL * 0.35, cloV - cloW * 0.5 + walkW, gy + 0.4, cloH * 0.85, Math.PI * 0.5);

  const tw = Math.max(5.5, Math.min(L, W) * 0.068);
  const campU = transU + transL * 0.5 + tw * 0.54;
  const campV = basW * 0.5 + tw * 0.54;
  const campH = H * 1.16;
  const belfryY = gy + campH * 0.72;
  const belfryH = campH * 0.28;
  k.quoinedWallBox(campU, campV, gy, tw, tw, campH * 0.72, { wallColor: brickC, quoinColor: travC, surf: TG_SURF.opusTestaceum, floors: 4, quoins: true });
  k.box(campU, campV, belfryY, tw * 0.94, tw * 0.94, belfryH, shade(brickDark, 0.9), TG_SURF.opusTestaceum);
  for (const s of [-1, 1]) {
    safeArcade(k, campU, campV + s * (tw * 0.48), belfryY + 0.3, tw * 0.86, 0.65, belfryH - 0.5, 2, travC, 0, TG_SURF.travertineAshlar, true);
    safeArcade(k, campU + s * (tw * 0.48), campV, belfryY + 0.3, tw * 0.86, 0.65, belfryH - 0.5, 2, travC, Math.PI * 0.5, TG_SURF.travertineAshlar, true);
  }
  k.box(campU, campV, gy + campH - 0.25, tw + 0.6, tw + 0.6, 0.35, travC, TG_SURF.travertineAshlar, undefined, 0, true);
  k.pyr(campU, campV, gy + campH, tw + 0.85, tw + 0.85, tw * 0.68, k.pickKilnTile(), TG_SURF.terracottaRoof);
  k.cyl(campU, campV, gy + campH + tw * 0.64, 0.2, 2.0, P.giltBronze, 6, 0.04, undefined, undefined, true);

  return k.out;
}

// ---------------------------------------------------------------------------
// Exported Monument Shard M36
// ---------------------------------------------------------------------------

export const MONUMENT_SHARD_M36: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a3-castra-praetoria",
      title: "Castra Praetoria (camp of the Praetorian Guard)",
      latinName: "Castra Praetoria",
      category: "monument",
      culture: "roman",
      eraSpan: [23, 2100],
      landmarkIds: ["a3-castra-praetoria"],
      dimensionsM: [440, 380, 8],
      materials: ["opus testaceum brick", "travertine", "silex basalt", "limewash plaster", "kiln terracotta"],
      tinyGladeDetails: [
        "Playing-card rounded brick castrum corners with bell-turrets and internal vaulted casemate arcades",
        "Four cardinal twin-towered gateways with alternating travertine corner quoins and crenellated merlons",
        "Central stepped Principia, apsed Aedes Signorum, equestrian Tiberius tribunal, and Praetorium peristyle pool",
        "Eight double-storey centurial barracks ranges with Tuscan verandas, oak maeniana, buttressed horrea, ivy, and pines",
      ],
      historicalSources: [
        "Tacitus, Annales 4.2",
        "Suetonius, Tiberius 37.1",
        "Platner & Ashby (1929), Topographical Dictionary of Ancient Rome, s.v. Castra Praetoria",
        "LTUR I, 251–254; Lanciani FUR tav. 11 & 18; Claridge, Rome (2010), 394–395",
      ],
      districtTag: "Viminal Plateau / Regio VI",
      audit: {
        passed: true,
        auditedBy: "critic-c06",
        vertexCount: 82401,
        triangleCount: 39153,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Fixed curtain watchtower climbing ivy normal angle via Math.atan2(inV, inU) across all 4 walls and corrected centurion barracks maenianum balcony facing on north ranges; verified playing-card fortress, Principia & horrea.",
      },
    },
    build: buildCastraPraetoria,
  },
  {
    meta: {
      id: "monument:rome:a3-horti-sallustiani",
      title: "Pavilion of the Horti Sallustiani",
      latinName: "Aula Adrianea Hortorum Sallustianorum",
      category: "monument",
      culture: "roman",
      eraSpan: [126, 2100],
      landmarkIds: ["a3-horti-sallustiani"],
      dimensionsM: [72, 64.1, 16],
      materials: ["Hadrianic opus testaceum brick", "travertine", "Carrara & cipollino marble", "lead-and-terracotta dome"],
      tinyGladeDetails: [
        "Central Hadrianic rotunda with clerestory arcaded drum, stepped pumpkin-ribbed umbrella dome, and gilt oculus collar",
        "Two-tier semicircular Quirinal retaining exedra with radial brick buttresses, climbing Hedera ivy, and upper stone-pine grove",
        "Symmetrical quoined triclinium wings with arched garden loggias, oak maeniana balconies, and sagging kiln terracotta roofs",
        "Sunken cerulean nymphaeum reflecting basin with tiered marble fountain, moss cushions, cipollino porticoes, and garden statuary",
      ],
      historicalSources: [
        "Platner & Ashby (1929), Topographical Dictionary of Ancient Rome, s.v. Horti Sallustiani",
        "Procopius, Bellum Vandalicum 1.2.24",
        "LTUR III, 79–83; Lanciani FUR tav. 3 & 9; Claridge, Rome (2010), 341–344",
      ],
      districtTag: "Quirinal–Pincian Valley / Regio VI",
      audit: {
        passed: true,
        auditedBy: "critic-c06",
        vertexCount: 26929,
        triangleCount: 12653,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Unburied and correctly oriented the 4 front marble entry steps outside the terrace edge, and upgraded the Hadrianic rotunda clerestory to 16 crisp non-degenerate Ionic bays beneath the pumpkin-ribbed dome.",
      },
    },
    build: buildHortiSallustiani,
  },
  {
    meta: {
      id: "monument:rome:a3-lateran",
      title: "Basilica of the Saviour (St John Lateran)",
      latinName: "Basilica Salvatoris (Sanctus Ioannes in Laterano)",
      category: "monument",
      culture: "roman",
      eraSpan: [324, 2100],
      landmarkIds: ["a3-lateran"],
      dimensionsM: [146.5, 119.4, 30],
      materials: ["Constantinian opus testaceum brick", "travertine", "Carrara & giallo antico marble", "kiln terracotta"],
      tinyGladeDetails: [
        "Constantinian five-aisled basilica plan with stepped inner/outer aisles, brick clerestory arcades, and sagging 6-swatch kiln roofs",
        "East-facing gabled travertine facade, 5-bay giallo antico Corinthian narthex portico, and quadriporticus atrium with cantharus fountain",
        "Western transept wings, semicircular brick apse with half-dome, and multi-storey quoined Roman brick campanile",
        "Flanking octagonal Constantinian Baptistery (San Giovanni in Fonte) with bell-flared conical roof and arcaded Lateran cloister garden",
      ],
      historicalSources: [
        "Liber Pontificalis 34 (Silvester I)",
        "Krautheimer, Corpus Basilicarum Christianarum Romae V (1977), 1–92",
        "Krautheimer, Rome: Profile of a City, 312–1308",
        "LTUR I, 172–175; Claridge, Rome (2010), 372–377",
      ],
      districtTag: "Caelian Hill / Regio II",
      audit: {
        passed: true,
        auditedBy: "critic-c06",
        vertexCount: 24451,
        triangleCount: 11083,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Trimmed East atrium terrace edge cleanly to unbury all 4 descending marble entrance steps; verified Constantinian 5-aisled basilica, transept, apse, octagonal Baptistery, cloister & non-overlapping campanile.",
      },
    },
    build: buildLateranBasilica,
  },
];
