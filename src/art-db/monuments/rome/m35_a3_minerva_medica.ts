// Rome Monument Shard m35 — Late Imperial & Severan Masterworks of the Esquiline & Quirinal
// 'Temple of Minerva Medica' (AD 320), Baths of Diocletian (AD 306),
// Baths of Constantine (AD 315), and Temple of Serapis (AD 215).

import {
  makeFacadeSurf,
  TG_ROMAN_PALETTE,
  TG_SURF,
  TgCityKit,
} from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { FACADE, mix, shade, type Solid } from "@/worlds/cities/engine/solids";

/** Stepped marble-coped cerulean pool (natatio / piscina) with damp moss accents. */
function buildMarblePool(
  k: TgCityKit,
  u: number,
  v: number,
  y: number,
  w: number,
  d: number,
  rimH: number,
  marble: string
): void {
  const sw = Math.max(1.2, w);
  const sd = Math.max(1.2, d);
  const curb = Math.min(0.85, Math.min(sw, sd) * 0.12);
  k.box(u, v, y, sw, sd, rimH, shade(marble, 0.96), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  k.box(u, v, y + rimH * 0.72, Math.max(0.5, sw - curb * 2), Math.max(0.5, sd - curb * 2), rimH * 0.36, TG_ROMAN_PALETTE.ceruleanWater);
  k.mossCushions(u, v - sd * 0.46, y + rimH * 0.3, sw * 0.52, 0.42, 3, 0.34);
}

/** Tripartite Roman groin-vaulted frigidarium (longitudinal spine + 3 cross-vaults + buttress piers). */
function buildGroinFrigidarium(
  k: TgCityKit,
  u: number,
  v: number,
  baseY: number,
  w: number,
  d: number,
  wallH: number,
  vaultH: number,
  brick: string,
  travertine: string,
  porphyry: string
): void {
  const sw = Math.max(6, w);
  const sd = Math.max(10, d);
  k.quoinedWallBox(u, v, baseY, sw, sd, wallH, {
    wallColor: brick,
    quoinColor: travertine,
    dadoColor: shade(brick, 0.86),
    surf: TG_SURF.opusTestaceum,
    floors: 3,
    quoins: true,
  });
  k.box(u, v, baseY + wallH - 0.65, sw + 1.4, sd + 1.4, 0.75, shade(travertine, 1.03), TG_SURF.travertineAshlar);
  const roofY = baseY + wallH;
  k.vault(u, v, roofY, sd + 0.6, sw * 0.94, vaultH, shade(brick, 0.92), Math.PI / 2, TG_SURF.terracottaRoof, 12);
  const bayStep = sd / 3;
  for (let i = -1; i <= 1; i++) {
    k.vault(u, v + i * bayStep * 0.94, roofY, sw + 2.6, bayStep * 0.88, vaultH * 0.98, mix(brick, k.pickKilnTile(), 0.55), 0, TG_SURF.terracottaRoof, 10);
  }
  for (let j = 0; j < 4; j++) {
    const pv = v - sd * 0.47 + (sd * 0.94 * j) / 3;
    for (const su of [-1, 1]) {
      const pu = u + su * (sw * 0.5 + 1.15);
      k.box(pu, pv, baseY, 2.3, 2.4, wallH * 0.96, shade(brick, 0.94), TG_SURF.opusTestaceum);
      k.box(pu, pv, baseY + wallH * 0.96, 2.7, 2.8, 0.55, travertine, TG_SURF.travertineAshlar, undefined, 0, true);
      k.col(pu + su * 1.15, pv, baseY + 0.35, Math.min(0.68, wallH * 0.036), wallH * 0.54, "corinthian", porphyry, undefined, true);
    }
  }
}

/** 1. 'Temple of Minerva Medica' — Decagonal ribbed-dome garden pavilion of the Horti Liciniani (AD 320). */
function buildMinervaMedica(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;
  const R = Math.max(4.5, Math.min(L, W) * 0.5);
  const brick = mix(ctx.brick, TG_ROMAN_PALETTE.opusBrick, 0.55);
  const brickWarm = shade(brick, 1.04);
  const travertine = TG_ROMAN_PALETTE.travertine;
  const marble = TG_ROMAN_PALETTE.carraraMarble;

  // Stepped decagonal travertine plinth
  const plinthH = Math.max(0.8, H * 0.045);
  k.cyl(0, 0, y, R * 0.96, plinthH * 0.55, shade(travertine, 0.94), 10, undefined, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  k.cyl(0, 0, y + plinthH * 0.55, R * 0.90, plinthH * 0.45, travertine, 10, undefined, TG_SURF.travertineAshlar, TG_SURF.marblePaving);

  const baseY = y + plinthH;
  const lowerH = Math.max(4.0, H * 0.34);
  const clereH = Math.max(3.5, H * 0.25);
  const drumR = R * 0.68;

  // Lower decagonal opus testaceum drum + 9 radiating terracotta-domed apses + 10 radial buttress piers
  k.cyl(0, 0, baseY, drumR, lowerH, brick, 10, undefined, TG_SURF.opusTestaceum);
  k.cyl(0, 0, baseY + lowerH - 0.55, drumR * 1.07, 0.58, travertine, 10, undefined, TG_SURF.travertineAshlar);

  const apseR = R * 0.21;
  for (let i = 1; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2;
    const au = Math.cos(ang) * drumR * 0.97;
    const av = Math.sin(ang) * drumR * 0.97;
    k.cyl(au, av, baseY, apseR, lowerH * 0.84, shade(brickWarm, 0.96 + (i % 3) * 0.03), 12, undefined, TG_SURF.opusTestaceum);
    k.cyl(au, av, baseY + lowerH * 0.84, apseR * 1.06, 0.36, travertine, 12, undefined, TG_SURF.travertineAshlar);
    k.dome(au, av, baseY + lowerH * 0.86, apseR * 1.04, apseR * 0.68, k.pickKilnTile(), 12, TG_SURF.terracottaRoof);
  }
  for (let i = 0; i < 10; i++) {
    const vAng = ((i + 0.5) / 10) * Math.PI * 2;
    const pu = Math.cos(vAng) * R * 0.76;
    const pv = Math.sin(vAng) * R * 0.76;
    k.box(pu, pv, baseY, R * 0.14, R * 0.11, lowerH * 1.02, shade(brick, 0.93), TG_SURF.opusTestaceum, undefined, vAng);
    k.box(pu, pv, baseY + lowerH * 0.5, R * 0.155, R * 0.125, 0.32, travertine, TG_SURF.travertineAshlar, undefined, vAng, true);
    k.box(pu, pv, baseY + lowerH, R * 0.16, R * 0.13, 0.42, shade(travertine, 1.04), TG_SURF.travertineAshlar, undefined, vAng, true);
  }

  // Bi-apsidal front entrance narthex (+u) with triple-arched travertine loggia & sagging kiln roof
  const narU = R * 0.74;
  const narW = R * 0.25;
  const narD = R * 0.54;
  const narH = lowerH * 0.74;
  k.box(narU, 0, baseY, narW, narD, narH, brickWarm, TG_SURF.opusTestaceum);
  k.arcade(narU + narW * 0.48, 0, baseY, narD * 0.92, Math.max(0.7, R * 0.075), narH, 3, Math.min(narD * 0.21, narH * 0.55), narH * 0.50, travertine, Math.PI / 2, TG_SURF.travertineAshlar);
  for (const sv of [-1, 1]) {
    const av = sv * (narD * 0.5 + R * 0.04);
    k.cyl(narU, av, baseY, R * 0.135, narH * 0.88, shade(brick, 0.97), 10, undefined, TG_SURF.opusTestaceum);
    k.dome(narU, av, baseY + narH * 0.88, R * 0.14, R * 0.11, k.pickKilnTile(), 10, TG_SURF.terracottaRoof);
  }
  k.saggingGableRoof(narU, 0, baseY + narH, narW, narD, lowerH * 0.18, {
    roofColor: TG_ROMAN_PALETTE.kilnTiles[2],
    gableWallColor: travertine,
    eaveOverhang: 0.34,
    segments: 2,
    antefixes: true,
  });

  // Upper 10-bay arched thermal clerestory & ribbed concrete/terracotta stepped dome
  const clereY = baseY + lowerH;
  k.cyl(0, 0, clereY, R * 0.58, clereH * 0.88, "#382f37", 10);
  k.ellipseArcadeTier(0, 0, clereY, R * 0.67, R * 0.67, clereH, 10, Math.max(0.8, R * 0.095), brickWarm, {
    archW: 0.62,
    archH: 0.50,
    order: "corinthian",
    colColor: travertine,
    surf: TG_SURF.opusTestaceum,
  });
  const domeY = clereY + clereH;
  const domeH = Math.max(4.5, H - (domeY - y) - 0.4);
  const domeR = R * 0.70;
  k.steppedDome(0, 0, domeY, domeR, domeH, {
    stepCount: 5,
    domeColor: mix(TG_ROMAN_PALETTE.kilnTiles[2], TG_ROMAN_PALETTE.leadDome, 0.34),
    stepColor: shade(brick, 0.94),
    oculusRadius: R * 0.10,
    seg: 20,
  });
  const capBaseY = domeY + domeH * 0.34 * 0.86;
  const capR = domeR * (1 - 5 * 0.042);
  const capH = Math.max(1.2, domeH - (capBaseY - domeY));
  for (let i = 0; i < 10; i++) {
    const vAng = ((i + 0.5) / 10) * Math.PI * 2;
    for (let s = 0; s < 3; s++) {
      const f = s / 3;
      const ry = domeY + domeH * (0.08 + f * 0.24);
      const ribH = domeH * 0.20;
      const midY = ry + ribH * 0.5;
      const sinPhi = Math.max(0, Math.min(0.92, (midY - capBaseY) / capH));
      const surfR = midY <= capBaseY ? domeR * (0.94 - f * 0.12) : capR * Math.cos(Math.asin(sinPhi));
      const rr = Math.max(R * 0.22, surfR - R * 0.015);
      k.box(Math.cos(vAng) * rr, Math.sin(vAng) * rr, ry, R * 0.085, R * 0.052, ribH, shade(brick, 0.9 + f * 0.06), TG_SURF.opusTestaceum, undefined, vAng, true);
    }
  }

  // Horti Liciniani garden reflection pools, marble nymph statues, cypresses, moss & ivy
  for (const sv of [-1, 1]) {
    buildMarblePool(k, R * 0.58, sv * R * 0.72, y, R * 0.24, R * 0.17, 0.55, marble);
    k.statue(R * 0.89, sv * R * 0.38, y, Math.min(2.3, H * 0.075), marble, false, true);
    for (const su of [-1, 1]) k.cypress(su * R * 0.84, sv * R * 0.84, y, Math.min(8.2, H * 0.26));
  }
  k.mossCushions(R * 0.65, 0, y + 0.04, R * 0.45, R * 0.9, 6, 0.36);
  k.mossCushions(-R * 0.72, 0, y + 0.04, R * 0.35, R * 0.8, 5, 0.38);
  for (const bIdx of [3, 5, 7]) {
    const bAng = ((bIdx + 0.5) / 10) * Math.PI * 2;
    k.climbingIvy(Math.cos(bAng) * R * 0.83, Math.sin(bAng) * R * 0.83, baseY, lowerH * 0.68, bAng);
  }
  return k.out;
}

/** 2. Baths of Diocletian — Largest imperial thermae with cross-vaulted frigidarium & great exedra (AD 306). */
function buildBathsDiocletian(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;
  const halfL = L * 0.5;
  const halfW = W * 0.5;
  const brick = mix(ctx.brick, TG_ROMAN_PALETTE.opusBrick, 0.6);
  const travertine = TG_ROMAN_PALETTE.travertine;
  const marble = TG_ROMAN_PALETTE.carraraMarble;

  // Opus sectile precinct terrace & arcaded brick peribolus enclosure + propylon gatehouse
  k.box(0, 0, y, L - 0.8, W - 0.8, 1.2, travertine, TG_SURF.travertineAshlar, TG_SURF.opusSectileSquare);
  const py = y + 1.2;
  const wallH = Math.max(5.5, H * 0.29);
  for (const sv of [-1, 1]) {
    const fv = sv * (halfW - 2.6);
    k.arcade(0, fv, py, L * 0.76, 2.8, wallH, 20, Math.min((L * 0.76) / 34, wallH * 0.72), wallH * 0.52, brick, 0, TG_SURF.opusTestaceum);
    k.box(0, fv, py + wallH, L * 0.77, 3.3, 0.55, travertine, TG_SURF.travertineAshlar);
  }
  const frontU = halfL - 2.6;
  k.arcade(frontU, 0, py, W * 0.74, 2.8, wallH, 18, Math.min((W * 0.74) / 30, wallH * 0.72), wallH * 0.52, brick, Math.PI / 2, TG_SURF.opusTestaceum);
  const gateSpan = Math.min(26, W * 0.14);
  k.quoinedWallBox(frontU - 1.2, 0, py, 6.4, gateSpan, wallH * 1.28, {
    wallColor: travertine,
    quoinColor: marble,
    surf: TG_SURF.grandAshlar,
    floors: 2,
  });
  k.saggingGableRoof(frontU - 1.2, 0, py + wallH * 1.28, gateSpan - 0.6, 6.2, 2.8, {
    roofColor: TG_ROMAN_PALETTE.kilnTiles[1],
    gableWallColor: marble,
    turn: Math.PI / 2,
    antefixes: true,
  });

  // Great Semicircular Garden Exedra (curve of Piazza della Repubblica) with two arcaded tiers & marble seating
  const exU = -L * 0.29;
  const exRx = L * 0.185;
  const exRz = W * 0.25;
  const exT1 = H * 0.26;
  k.ellipseArcadeTier(exU, 0, py, exRx, exRz, exT1, 22, 3.0, brick, {
    a0: Math.PI * 0.56,
    a1: Math.PI * 1.44,
    archW: 0.60,
    archH: 0.52,
    order: "tuscan",
    colColor: travertine,
    statuesInArches: true,
    surf: TG_SURF.opusTestaceum,
  });
  k.ellipseArcadeTier(exU, 0, py + exT1, exRx - 0.4, exRz - 0.4, H * 0.21, 22, 2.6, shade(brick, 1.03), {
    a0: Math.PI * 0.56,
    a1: Math.PI * 1.44,
    archW: 0.56,
    archH: 0.50,
    order: "corinthian",
    colColor: marble,
    surf: TG_SURF.opusTestaceum,
  });
  for (let i = 0; i < 4; i++) {
    k.ring(exU, 0, py, exRx - 3.6 - i * 2.2, exRz - 3.6 - i * 2.2, 2.4, (4 - i) * 0.95, shade(marble, 0.95 + i * 0.015), {
      a0: Math.PI * 0.58,
      a1: Math.PI * 1.42,
      seg: 24,
      surf: TG_SURF.travertineAshlar,
    });
  }

  // Twin corner rotundas (San Bernardo alle Terme) & dusk-lit flanking library halls
  const cornerR = Math.min(L, W) * 0.054;
  for (const sv of [-1, 1]) {
    const cu = -halfL + cornerR + 2.4;
    const cv = sv * (halfW - cornerR - 2.4);
    k.cyl(cu, cv, py, cornerR, H * 0.44, brick, 20, undefined, TG_SURF.opusTestaceum);
    k.cyl(cu, cv, py + H * 0.44 - 0.5, cornerR + 0.55, 0.6, travertine, 20, undefined, TG_SURF.travertineAshlar);
    k.steppedDome(cu, cv, py + H * 0.44, cornerR * 0.96, H * 0.22, { stepCount: 4, domeColor: TG_ROMAN_PALETTE.leadDome, stepColor: shade(brick, 0.92), oculusRadius: cornerR * 0.14, seg: 20 });
    const libU = -L * 0.40;
    const libV = sv * W * 0.31;
    k.quoinedWallBox(libU, libV, py, L * 0.125, W * 0.11, H * 0.38, {
      wallColor: mix(brick, TG_ROMAN_PALETTE.limewashOchre, 0.3),
      quoinColor: travertine,
      surf: makeFacadeSurf(FACADE.townhouse, H * 0.19, py, 4.4, true),
      floors: 2,
    });
    k.saggingGableRoof(libU, libV, py + H * 0.38, L * 0.125, W * 0.11, H * 0.11, { roofColor: k.pickKilnTile(), gableWallColor: travertine, antefixes: true });
  }

  // Central Bath Block (Corpus Thermarum): Frigidarium, Natatio, Tepidarium, Tri-Apsidal Caldarium & Palaestrae
  const blockU = L * 0.10;
  const bL = L * 0.48;
  const bW = W * 0.72;
  k.box(blockU, 0, py, bL, bW, 1.0, travertine, TG_SURF.grandAshlar, TG_SURF.marblePaving);
  const by = py + 1.0;

  const fW = bL * 0.32;
  const fD = bW * 0.48;
  const fWallH = H * 0.62;
  buildGroinFrigidarium(k, blockU, 0, by, fW, fD, fWallH, Math.max(4.5, H - (by - y) - fWallH), brick, travertine, TG_ROMAN_PALETTE.porphyry);

  // Open-air Natatio & columnar scaenae-frons facade (+u side)
  const natU = blockU + fW * 0.5 + bL * 0.20;
  buildMarblePool(k, natU, 0, by, bL * 0.24, bW * 0.42, 0.85, marble);
  const facU = blockU + fW * 0.5 + 3.4;
  k.colRow(facU, -bW * 0.19, facU, bW * 0.19, 10, by, H * 0.32, 0.55, "corinthian", marble);
  k.box(facU, 0, by + H * 0.32, 1.6, bW * 0.40, 1.4, travertine, TG_SURF.grandAshlar);
  for (let i = -1; i <= 1; i++) {
    k.statue(facU + 0.9, i * bW * 0.12, by, 3.2, i === 0 ? TG_ROMAN_PALETTE.giltBronze : marble, false, true);
  }
  for (const sv of [-1, 1]) {
    const pavV = sv * bW * 0.30;
    k.quoinedWallBox(natU, pavV, by, bL * 0.23, bW * 0.14, H * 0.42, { wallColor: brick, quoinColor: travertine, surf: TG_SURF.opusTestaceum, floors: 2 });
    k.saggingGableRoof(natU, pavV, by + H * 0.42, bL * 0.23, bW * 0.14, H * 0.10, { roofColor: k.pickKilnTile(), gableWallColor: travertine });
  }

  // Domed Tepidarium & projecting tri-apsidal Caldarium (-u side)
  const tepU = blockU - fW * 0.5 - bL * 0.11;
  const tepR = Math.min(bL * 0.11, bW * 0.12);
  k.cyl(tepU, 0, by, tepR, H * 0.48, brick, 18, undefined, TG_SURF.opusTestaceum);
  k.steppedDome(tepU, 0, by + H * 0.48, tepR * 0.96, H * 0.20, { stepCount: 4, domeColor: TG_ROMAN_PALETTE.leadDome, stepColor: TG_ROMAN_PALETTE.opusBrickDark, oculusRadius: tepR * 0.16 });

  const calU = blockU - fW * 0.5 - bL * 0.29;
  const calW = bL * 0.23;
  const calD = bW * 0.30;
  k.quoinedWallBox(calU, 0, by, calW, calD, H * 0.52, { wallColor: brick, quoinColor: travertine, surf: TG_SURF.opusTestaceum, floors: 2 });
  k.vault(calU, 0, by + H * 0.52, calD + 0.6, calW * 0.94, H * 0.20, shade(brick, 0.92), Math.PI / 2, TG_SURF.terracottaRoof, 12);
  const calApseR = calW * 0.36;
  for (const [au, av] of [[calU - calW * 0.5, 0], [calU, -calD * 0.5], [calU, calD * 0.5]] as const) {
    k.cyl(au, av, by, calApseR, H * 0.42, shade(brick, 0.96), 14, undefined, TG_SURF.opusTestaceum);
    k.dome(au, av, by + H * 0.42, calApseR * 1.04, H * 0.14, k.pickKilnTile(), 14, TG_SURF.terracottaRoof);
  }

  // Twin symmetrical Palaestra peristyle courts & sunlit Xystus stone-pine park
  for (const sv of [-1, 1]) {
    const palV = sv * bW * 0.38;
    const palW = bL * 0.42;
    const palD = bW * 0.20;
    const colH = H * 0.25;
    k.gardenBed(blockU, palV, by + 0.04, palW * 0.72, palD * 0.68, { earthHeight: 0.14, density: 0.85 });
    const innerColV = palV - sv * palD * 0.34;
    const outerColV = palV + sv * palD * 0.34;
    const rearWallV = palV + sv * palD * 0.50;
    const portD = Math.abs(rearWallV - outerColV) + 0.8;
    k.colRow(blockU - palW * 0.36, innerColV, blockU + palW * 0.36, innerColV, 8, by, colH, 0.44, "ionic", marble);
    k.box(blockU, innerColV, by + colH, palW * 0.78, 1.35, 0.65, travertine, TG_SURF.grandAshlar);
    k.saggingGableRoof(blockU, innerColV - sv * 0.55, by + colH + 0.65, palW * 0.78, 2.6, 1.05, { roofColor: k.pickKilnTile(), gableWallColor: travertine });
    k.colRow(blockU - palW * 0.36, outerColV, blockU + palW * 0.36, outerColV, 8, by, colH, 0.44, "ionic", marble);
    k.box(blockU, rearWallV, by, palW * 0.78, 0.9, colH, shade(brick, 0.96), TG_SURF.opusTestaceum);
    k.box(blockU, (outerColV + rearWallV) * 0.5, by + colH, palW * 0.79, portD, 0.65, travertine, TG_SURF.grandAshlar);
    k.saggingGableRoof(blockU, (outerColV + rearWallV) * 0.5, by + colH + 0.65, palW * 0.78, portD, 2.0, { roofColor: k.pickKilnTile(), gableWallColor: travertine });
    k.statue(blockU, palV, by + 0.18, 3.0, TG_ROMAN_PALETTE.agedBronze, false, true);
    k.stonePine(-L * 0.24, sv * W * 0.13, py, 13.5);
    k.stonePine(-L * 0.14, sv * W * 0.36, py, 12.0);
    k.cypress(-L * 0.32, sv * W * 0.20, py, 10.5);
    k.cypress(L * 0.39, sv * W * 0.34, py, 9.8);
    k.climbingIvy(-halfL + 2.4, sv * (halfW - cornerR - 2.4), py, H * 0.30, Math.PI);
  }
  k.mossCushions(-L * 0.28, 0, py + 0.04, L * 0.12, W * 0.28, 8, 0.55);
  return k.out;
}

/** 3. Baths of Constantine — Compact Quirinal terrace thermae with the Dioscuri & semicircular caldarium (AD 315). */
function buildBathsConstantine(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;
  const halfL = L * 0.5;
  const halfW = W * 0.5;
  const brick = mix(ctx.brick, TG_ROMAN_PALETTE.opusBrick, 0.62);
  const travertine = TG_ROMAN_PALETTE.travertine;
  const marble = TG_ROMAN_PALETTE.carraraMarble;

  // Artificial Quirinal vaulted brick substruction terrace
  const subH = Math.max(3.6, H * 0.20);
  k.box(0, 0, y, L - 2.6, W - 2.6, subH, shade(brick, 0.94), TG_SURF.opusTestaceum, TG_SURF.opusSectileSquare);
  for (const sv of [-1, 1]) {
    k.arcade(0, sv * (halfW - 1.5), y, L - 2.4, 2.0, subH, 16, Math.min((L - 2.4) / 26, subH * 0.72), subH * 0.48, brick, 0, TG_SURF.opusTestaceum);
  }
  k.arcade(halfL - 1.5, 0, y, W - 2.4, 2.0, subH, 8, Math.min((W - 2.4) / 14, subH * 0.72), subH * 0.48, travertine, Math.PI / 2, TG_SURF.travertineAshlar);
  k.box(0, 0, y + subH - 0.45, L - 0.8, W - 0.8, 0.5, travertine, TG_SURF.travertineAshlar, TG_SURF.opusSectileSquare);

  const ty = y + subH;
  const remH = Math.max(10, H - subH);

  // Curved forecourt screen & colossal marble Horse-Tamers (Dioscuri of the Quirinal)
  k.ellipseArcadeTier(L * 0.35, 0, ty, L * 0.125, W * 0.36, remH * 0.38, 11, 2.2, travertine, {
    a0: -Math.PI * 0.42,
    a1: Math.PI * 0.42,
    archW: 0.60,
    archH: 0.52,
    order: "corinthian",
    colColor: marble,
    surf: TG_SURF.grandAshlar,
  });
  for (const sv of [-1, 1]) {
    k.statue(L * 0.37, sv * W * 0.19, ty, Math.min(4.5, remH * 0.24), marble, true, true);
    k.statue(L * 0.37 + 2.0, sv * W * 0.19 + sv * 1.4, ty, Math.min(3.4, remH * 0.18), marble, false, false);
  }

  // Natatio, central groin-vaulted Frigidarium & tightly integrated sagging-roof wing halls
  const natU = L * 0.19;
  buildMarblePool(k, natU, 0, ty, L * 0.12, W * 0.42, 0.72, marble);
  k.colRow(natU - L * 0.068, -W * 0.21, natU - L * 0.068, W * 0.21, 7, ty, remH * 0.42, 0.46, "corinthian", marble);
  const frigWallH = remH * 0.68;
  buildGroinFrigidarium(k, L * 0.01, 0, ty, L * 0.18, W * 0.52, frigWallH, Math.max(3.2, remH - frigWallH), brick, travertine, TG_ROMAN_PALETTE.porphyry);

  for (const sv of [-1, 1]) {
    const wingV = sv * W * 0.36;
    k.quoinedWallBox(L * 0.04, wingV, ty, L * 0.34, W * 0.17, remH * 0.50, {
      wallColor: mix(brick, TG_ROMAN_PALETTE.limewashApricot, 0.22),
      quoinColor: travertine,
      surf: makeFacadeSurf(FACADE.townhouse, remH * 0.25, ty, 4.0, true),
      floors: 2,
    });
    k.saggingGableRoof(L * 0.04, wingV, ty + remH * 0.50, L * 0.34, W * 0.17, remH * 0.13, { roofColor: k.pickKilnTile(), gableWallColor: travertine, antefixes: true });
  }

  // Domed Tepidarium & Palladio's sweeping Semicircular Projecting Caldarium with 3 solar plunge apses
  const tepR = Math.min(L * 0.065, W * 0.14);
  k.cyl(-L * 0.13, 0, ty, tepR, remH * 0.56, brick, 16, undefined, TG_SURF.opusTestaceum);
  k.steppedDome(-L * 0.13, 0, ty + remH * 0.56, tepR * 0.96, remH * 0.24, { stepCount: 3, domeColor: TG_ROMAN_PALETTE.leadDome, stepColor: shade(brick, 0.92), oculusRadius: tepR * 0.16 });

  const calU = -L * 0.28;
  const calR = Math.min(L * 0.15, W * 0.33);
  k.cyl(calU, 0, ty, calR * 0.78, remH * 0.62, brick, 18, undefined, TG_SURF.opusTestaceum);
  k.ellipseArcadeTier(calU, 0, ty, calR * 0.80, calR * 0.80, remH * 0.62, 8, 2.2, shade(brick, 1.03), {
    a0: Math.PI * 0.56,
    a1: Math.PI * 1.44,
    archW: 0.58,
    archH: 0.50,
    order: "corinthian",
    colColor: travertine,
    surf: TG_SURF.opusTestaceum,
  });
  k.steppedDome(calU, 0, ty + remH * 0.62, calR * 0.78, remH * 0.32, {
    stepCount: 4,
    domeColor: mix(TG_ROMAN_PALETTE.kilnTiles[3], TG_ROMAN_PALETTE.leadDome, 0.4),
    stepColor: shade(brick, 0.94),
    oculusRadius: calR * 0.11,
    seg: 20,
  });
  const calApseR = calR * 0.24;
  for (const ang of [Math.PI, Math.PI - 0.72, Math.PI + 0.72]) {
    const au = calU + Math.cos(ang) * calR * 0.76;
    const av = Math.sin(ang) * calR * 0.76;
    k.cyl(au, av, ty, calApseR, remH * 0.46, shade(brick, 0.96), 12, undefined, TG_SURF.opusTestaceum);
    k.dome(au, av, ty + remH * 0.46, calApseR * 1.05, remH * 0.14, k.pickKilnTile(), 12, TG_SURF.terracottaRoof);
  }

  for (const sv of [-1, 1]) {
    k.stonePine(L * 0.39, sv * W * 0.36, ty, 8.8);
    k.cypress(-L * 0.42, sv * W * 0.36, ty, 8.5);
    k.climbingIvy(L * 0.18, sv * (halfW - 0.55), y, subH * 0.88, sv > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
    k.climbingIvy(-L * 0.22, sv * (halfW - 0.55), y, subH * 0.85, sv > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
  }
  k.mossCushions(L * 0.28, 0, ty + 0.04, L * 0.14, W * 0.44, 6, 0.42);
  return k.out;
}

/** 4. Temple of Serapis — Colossal 12-column Corinthian sanctuary & double hillside staircase on the Quirinal (AD 215). */
function buildTempleSerapis(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;
  const travertine = TG_ROMAN_PALETTE.travertine;
  const marble = mix(ctx.marble, TG_ROMAN_PALETTE.carraraMarble, 0.6);

  // Upper Quirinal sanctuary terrace & vaulted retaining flanks
  const terrH = Math.max(3.6, H * 0.14);
  const terrL = L * 0.73;
  const terrW = W - 1.4;
  const terrU = -L * 0.49 + terrL * 0.5;
  k.box(terrU, 0, y, terrL, terrW, terrH, travertine, TG_SURF.grandAshlar, TG_SURF.opusSectileSquare);
  for (const sv of [-1, 1]) {
    k.arcade(terrU, sv * (terrW * 0.5 - 0.9), y, terrL - 2.0, 1.8, terrH, 11, Math.min((terrL - 2.0) / 18, terrH * 0.72), terrH * 0.50, shade(travertine, 0.96), 0, TG_SURF.travertineAshlar);
  }
  const terrY = y + terrH;

  // Monumental Quirinal Double Staircase (+u) flanking an arched Nile grotto & twin Alexandrian red-granite obelisks
  const stairStartU = terrU + terrL * 0.5;
  const stairRun = Math.max(4.0, L * 0.49 - stairStartU);
  const flightW = W * 0.23;
  const stepsN = 14;
  for (const sv of [-1, 1]) {
    const fv = sv * W * 0.29;
    for (let i = 0; i < stepsN; i++) {
      const run = stairRun * (1 - i / stepsN);
      k.box(stairStartU + run * 0.5, fv, y, run, flightW, (terrH * (i + 1)) / stepsN, shade(marble, 0.97), undefined, TG_SURF.marblePaving);
    }
    const cheekV = sv * (W * 0.29 + flightW * 0.5 + 1.0);
    k.box(stairStartU + stairRun * 0.5, cheekV, y, stairRun, 2.0, terrH * 1.06, travertine, TG_SURF.grandAshlar, TG_SURF.marblePaving);
    k.statue(stairStartU + stairRun - 1.4, cheekV, y + terrH * 1.06, 2.8, TG_ROMAN_PALETTE.agedBronze, false, false);
  }
  const grottoW = stairRun * 0.68;
  const grottoD = W * 0.18;
  k.box(stairStartU + grottoW * 0.5, 0, y, grottoW, grottoD, terrH, travertine, TG_SURF.grandAshlar, TG_SURF.marblePaving);
  k.arcade(stairStartU + grottoW - 0.6, 0, y, grottoD * 0.88, 1.3, terrH * 0.94, 1, Math.min(grottoD * 0.46, terrH * 0.74), terrH * 0.48, marble, Math.PI / 2, TG_SURF.grandAshlar);
  buildMarblePool(k, stairStartU + grottoW + stairRun * 0.16, 0, y, stairRun * 0.26, grottoD * 0.92, 0.65, marble);
  for (const sv of [-1, 1]) {
    k.obelisk(stairStartU + stairRun * 0.82, sv * W * 0.13, y, Math.min(12.2, H * 0.34), "#b7735d");
  }

  // Colossal Stepped Marble Temple Podium & 12-column (Dodecastyle) 18m Corinthian order
  const templeL = L * 0.65;
  const templeW = W * 0.76;
  const templeU = terrU - terrL * 0.02;
  const { topY, stairDepth } = k.steppedPodium(templeU, 0, terrY, templeL, templeW, Math.max(2.6, H * 0.11), {
    stoneColor: travertine,
    marbleColor: marble,
    frontStairs: true,
    stairWidthFrac: 0.74,
    parotidStatues: true,
  });

  const nFront = Math.max(8, Math.min(12, ctx.lm?.columns ?? 12));
  const colH = Math.max(8.0, H * 0.50);
  const entH = Math.max(2.2, H * 0.11);
  const frontColU = templeU + templeL * 0.5 - stairDepth - 1.25;
  const colSpanV = Math.max(6.0, templeW - 2.4);
  const sp = colSpanV / Math.max(1, nFront - 1);
  const colR = Math.min(1.02, Math.max(0.42, sp * 0.26));

  k.colRow(frontColU, -colSpanV * 0.5, frontColU, colSpanV * 0.5, nFront, topY, colH, colR, "corinthian", marble);
  for (const sv of [-1, 1]) {
    const outerV = sv * colSpanV * 0.5;
    k.col(frontColU - sp * 1.3, outerV, topY, colR, colH, "corinthian", marble);
    k.col(frontColU - sp * 1.3, sv * (colSpanV * 0.5 - sp * 2), topY, colR, colH, "corinthian", marble);
    k.col(frontColU - sp * 2.6, outerV, topY, colR, colH, "corinthian", marble);
  }

  // Proconnesian marble cella with porphyry dado, monumental bronze doors & engaged flank half-columns
  const cellaFrontU = frontColU - sp * 3.45;
  const cellaBackU = templeU - templeL * 0.5 + 1.1;
  const cellaL = Math.max(10.0, cellaFrontU - cellaBackU);
  const cellaW = Math.max(8.0, templeW - 4.0);
  const cellaU = (cellaFrontU + cellaBackU) * 0.5;
  k.box(cellaU, 0, topY, cellaL, cellaW, colH, shade(marble, 0.97), TG_SURF.grandAshlar);
  k.box(cellaU, 0, topY + 0.06, cellaL + 0.16, cellaW + 0.16, Math.min(2.4, colH * 0.14), TG_ROMAN_PALETTE.porphyry, TG_SURF.travertineAshlar, undefined, 0, true);
  const doorW = Math.min(6.4, cellaW * 0.22);
  const doorH = colH * 0.66;
  k.box(cellaFrontU + 0.22, 0, topY, 0.45, doorW + 1.8, doorH + 1.2, marble, TG_SURF.grandAshlar);
  k.box(cellaFrontU + 0.34, 0, topY + doorH + 1.0, 0.78, doorW + 2.6, 0.72, shade(marble, 1.05));
  k.box(cellaFrontU + 0.38, 0, topY + 0.1, 0.24, doorW, doorH, TG_ROMAN_PALETTE.agedBronze);
  const nSide = Math.max(6, Math.round(cellaL / Math.max(1.5, sp)));
  for (const sv of [-1, 1]) {
    k.colRow(cellaBackU + 0.6, sv * (cellaW * 0.5 + 0.3), cellaFrontU - 0.6, sv * (cellaW * 0.5 + 0.3), nSide, topY, colH, colR * 0.86, "corinthian", marble);
  }

  // Colossal entablature, Colonna Gardens pediment corner blocks & apex gilt-bronze quadriga
  const roofL = templeL - stairDepth + 0.5;
  const roofU = templeU - stairDepth * 0.5;
  const roofW = templeW - 0.6;
  const apexY = k.pedimentedRoof(roofU, 0, topY + colH, roofL, roofW, entH, {
    marbleColor: marble,
    friezeColor: TG_ROMAN_PALETTE.gialloAntico,
    roofColor: TG_ROMAN_PALETTE.kilnTiles[2],
    pitch: 0.145,
    acroteria: true,
    apexQuadriga: false,
  });
  for (const sv of [-1, 1]) {
    k.box(roofU + roofL * 0.5 + 0.35, sv * (roofW * 0.5 + 0.25), topY + colH + entH * 0.68, 1.8, 1.8, entH * 0.55, shade(marble, 1.05), TG_SURF.grandAshlar, undefined, 0, true);
  }
  k.quadriga(roofU + roofL * 0.5 + 0.2, 0, apexY - 0.25, Math.min(4.2, templeW * 0.11), 0, TG_ROMAN_PALETTE.giltBronze);

  // Flanking Ionic terrace galleries, Quirinal cypresses, ivy & mossy grotto coping
  for (const sv of [-1, 1]) {
    const galV = sv * (W * 0.5 - 2.4);
    k.colRow(terrU - terrL * 0.42, galV, terrU + terrL * 0.40, galV, 11, terrY, H * 0.20, 0.36, "ionic", travertine);
    k.saggingGableRoof(terrU, galV, terrY + H * 0.20, terrL * 0.84, 2.8, 1.2, { roofColor: k.pickKilnTile(), gableWallColor: travertine, eaveOverhang: 0.25 });
    k.cypress(stairStartU + stairRun * 0.86, sv * (W * 0.455), y, 8.8);
    k.cypress(terrU - terrL * 0.45, sv * (W * 0.44), terrY, 8.8);
    k.climbingIvy(terrU + terrL * 0.18, sv * (terrW * 0.5), y, terrH * 0.85, sv > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
  }
  k.mossCushions(stairStartU + grottoW * 0.9, 0, y + 0.05, 2.2, grottoD * 0.9, 5, 0.38);
  return k.out;
}

export const MONUMENT_SHARD_M35: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a3-minerva-medica",
      title: "'Temple of Minerva Medica' (Garden Pavilion of the Horti Liciniani)",
      latinName: "Nymphaeum Hortorum Licinianorum",
      category: "monument",
      culture: "roman",
      eraSpan: [320, 2100],
      landmarkIds: ["a3-minerva-medica"],
      dimensionsM: [25, 25, 32],
      materials: ["Opus testaceum brick-faced concrete", "Ribbed terracotta stepped dome", "Tivoli travertine", "Carrara marble"],
      tinyGladeDetails: [
        "Decagonal garden pavilion with 9 radiating terracotta-domed apses and radial brick buttresses",
        "Bi-apsidal entrance narthex with triple-arched travertine loggia and sagging kiln-tile porch roof",
        "Ten-bay arched thermal clerestory with engaged Corinthian colonnettes and exterior brick dome ribs",
        "Horti Liciniani flanking reflection pools, marble nymph statues, corner cypresses, climbing ivy, and plinth moss",
      ],
      historicalSources: [
        "Platner & Ashby, Topographical Dictionary of Ancient Rome (1929), 'Nymphaeum (Minerva Medica)'",
        "LTUR III (1996), 'Horti Liciniani', pp. 64-66",
        "Claridge, Rome: An Oxford Archaeological Guide (2010), pp. 394-396",
        "Lanciani, Forma Urbis Romae (1893-1901), Tav. XXIV",
      ],
      districtTag: "Esquiline — Horti Liciniani",
      audit: {
        passed: true,
        auditedBy: "critic-c06",
        vertexCount: 17171,
        triangleCount: 7939,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Projected all 10x3 exterior brick dome ribs conformally onto the stepped dome spherical profile (eliminating floating upper ribs); widened reflection-pool clearance & anchored ivy flush on radial buttresses.",
      },
    },
    build: buildMinervaMedica,
  },
  {
    meta: {
      id: "monument:rome:a3-baths-diocletian",
      title: "Baths of Diocletian",
      latinName: "Thermae Diocletiani",
      category: "monument",
      culture: "roman",
      eraSpan: [306, 2100],
      landmarkIds: ["a3-baths-diocletian"],
      dimensionsM: [246.3, 244.3, 32],
      materials: ["Opus testaceum brick masonry", "Egyptian red granite & Imperial porphyry", "Tivoli travertine", "Carrara marble & kiln terracotta vaults"],
      tinyGladeDetails: [
        "Tripartite groin-vaulted frigidarium (future Santa Maria degli Angeli) with buttress piers and porphyry shafts",
        "Sweeping two-tier arcaded semicircular garden exedra (curve of Piazza della Repubblica) with marble seating",
        "Twin domed corner rotundas (San Bernardo alle Terme) and flanking dusk-lit library halls",
        "Columnar scaenae-frons natatio pool, tri-apsidal solar caldarium, twin palaestrae, and xystus stone-pine park",
      ],
      historicalSources: [
        "Platner & Ashby, Topographical Dictionary of Ancient Rome (1929), 'Thermae Diocletiani'",
        "LTUR V (1999), 'Thermae Diocletiani', pp. 53-58 (D. Candilio)",
        "Claridge, Rome: An Oxford Archaeological Guide (2010), pp. 388-393",
        "Lanciani, Forma Urbis Romae (1893-1901), Tav. X",
      ],
      districtTag: "Viminal & Quirinal — Alta Semita",
      audit: {
        passed: true,
        auditedBy: "critic-c06",
        vertexCount: 56994,
        triangleCount: 26552,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Upgraded two-tier Great Exedra from 16 to 22 bays for graceful classical arch spans and moved San Bernardo rotunda climbing ivy flush onto exterior masonry; verified groin frigidarium & xystus park.",
      },
    },
    build: buildBathsDiocletian,
  },
  {
    meta: {
      id: "monument:rome:a3-baths-constantine",
      title: "Baths of Constantine",
      latinName: "Thermae Constantinianae",
      category: "monument",
      culture: "roman",
      eraSpan: [315, 1621],
      landmarkIds: ["a3-baths-constantine"],
      dimensionsM: [150, 75, 24],
      materials: ["Opus testaceum brick", "Tivoli travertine", "Carrara marble & Imperial porphyry", "Lead-sheathed & terracotta vaults"],
      tinyGladeDetails: [
        "Artificial Quirinal vaulted brick substruction terrace with ivy-draped retaining arcades",
        "Curved forecourt portico framing twin colossal marble Dioscuri horse-tamers on molded plinths",
        "Compact tripartite groin-vaulted frigidarium and tightly integrated sagging-roof wing halls",
        "Palladio's iconic semicircular projecting caldarium with three radial solar plunge apses and stepped dome",
      ],
      historicalSources: [
        "Platner & Ashby, Topographical Dictionary of Ancient Rome (1929), 'Thermae Constantinianae'",
        "LTUR V (1999), 'Thermae Constantinianae', pp. 49-51 (S. Vilucchi)",
        "Andrea Palladio, Le Terme dei Romani (ed. Burlington 1732), Pls. XIV-XVI",
        "Lanciani, Forma Urbis Romae (1893-1901), Tav. XVI",
      ],
      districtTag: "Quirinal Hill — Alta Semita",
      audit: {
        passed: true,
        auditedBy: "critic-c06",
        vertexCount: 27956,
        triangleCount: 12852,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Refined curved forecourt arcade to 11 bays and positioned retaining-terrace climbing ivy flush on the outer brick substruction face; verified Dioscuri horse-tamers & Palladio semicircular caldarium.",
      },
    },
    build: buildBathsConstantine,
  },
  {
    meta: {
      id: "monument:rome:a3-serapis",
      title: "Temple of Serapis",
      latinName: "Templum Serapidis",
      category: "monument",
      culture: "roman",
      eraSpan: [215, 1630],
      landmarkIds: ["a3-serapis"],
      dimensionsM: [90, 50, 36],
      materials: ["Proconnesian & Carrara marble", "Tivoli travertine substructures", "Aswan red granite obelisks & Imperial porphyry", "Gilt bronze & kiln terracotta"],
      tinyGladeDetails: [
        "Monumental Quirinal double hillside staircase flanking an arched Nile grotto basin and twin red-granite obelisks",
        "Twelve-column (dodecastyle) colossal 18m Corinthian marble pronaos on a stepped podium with parotid statues",
        "Porphyry-dado marble cella, bronze portal, colossal Colonna Gardens corner cornice blocks, and apex gilt quadriga",
        "Flanking Ionic sanctuary terrace galleries, sacred cypress groves, climbing ivy, and mossy grotto coping",
      ],
      historicalSources: [
        "Platner & Ashby, Topographical Dictionary of Ancient Rome (1929), 'Serapis, Templum'",
        "LTUR IV (1999), 'Serapis, Templum', pp. 261-263 (C. Lega)",
        "Lanciani, The Destruction of Ancient Rome (1899), pp. 214-217; Forma Urbis Romae, Tav. XVI",
        "Claridge, Rome: An Oxford Archaeological Guide (2010), pp. 429-431",
      ],
      districtTag: "Quirinal Hill — Colonna Gardens",
      audit: {
        passed: true,
        auditedBy: "critic-c06",
        vertexCount: 20780,
        triangleCount: 9944,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Aligned terrace retaining-wall climbing ivy flush to exterior travertine arcades; verified 12-column 18m Corinthian pronaos, Colonna corner cornice blocks, double stair, Nile grotto & red-granite obelisks.",
      },
    },
    build: buildTempleSerapis,
  },
];
