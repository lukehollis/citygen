// Rome Monument Shard m55 — Lateran Patriarchium & Tiber Floating Mills (Mole Natanti)
// Bespoke Tiny Glade 3D procedural blueprints grounded in Lanciani FUR, Liber Pontificalis,
// Krautheimer, Armellini, Procopius (Gothic War V.19), and Nolli's 1748 Pianta Grande.

import { makeFacadeSurf, TG_ROMAN_PALETTE, TG_SURF, TgCityKit } from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { FACADE, mix, shade, SURF, type Solid, type Surface } from "@/worlds/cities/engine/solids";

const WATER_SURF: Surface = { k: SURF.paving, s: 1, a: 1.4 };
const PLAIN_GLASS: Surface = { k: SURF.glass, s: 0, a: 0.4 };

function safeArcadeDims(len: number, h: number, bays: number, awFrac = 0.65): [number, number] {
  const bayW = len / Math.max(1, bays);
  const aw = Math.max(0.35, Math.min(bayW * awFrac, h * 0.78));
  const ah = Math.max(0.35, Math.min(h * 0.48, h - aw * 0.5 - 0.35));
  return [aw, ah];
}

// ---------------------------------------------------------------------------
// 1. Lateran Patriarchium (Patriarchium Lateranense, 320–1586)
// ---------------------------------------------------------------------------

function buildLateranPatriarchium(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;

  const brick = mix(ctx.brick, TG_ROMAN_PALETTE.opusBrick, 0.55);
  const brickDark = TG_ROMAN_PALETTE.opusBrickDark;
  const trav = mix(ctx.stone, TG_ROMAN_PALETTE.travertine, 0.65);
  const marble = mix(ctx.marble, TG_ROMAN_PALETTE.carraraMarble, 0.6);
  const plasterWarm = mix(ctx.plaster, TG_ROMAN_PALETTE.limewashOchre, 0.45);
  const plasterRose = TG_ROMAN_PALETTE.limewashRose;
  const tileMain = mix(ctx.roof, TG_ROMAN_PALETTE.kilnTiles[2], 0.5);
  const tileWarm = TG_ROMAN_PALETTE.kilnTiles[0];
  const tileDeep = TG_ROMAN_PALETTE.kilnTiles[4];

  const baseH = Math.min(1.2, Math.max(0.55, H * 0.05));
  const groundY = y + baseH;
  const mainH = Math.max(8, H * 0.78);
  const floors = Math.max(2, Math.min(4, ctx.lm?.levels ?? 3));

  // Stepped Campus Lateranensis compound plinth (strictly inset within [-L/2, L/2] x [-W/2, W/2])
  k.box(0, 0, y, L * 0.985, W * 0.985, baseH * 0.55, shade(trav, 0.92), TG_SURF.travertineAshlar, TG_SURF.cobbleCourt);
  k.box(0, 0, y + baseH * 0.55, L * 0.968, W * 0.968, baseH * 0.45, trav, TG_SURF.travertineAshlar, TG_SURF.cobbleCourt);
  k.box(0, W * 0.03, groundY, L * 0.46, W * 0.46, 0.14, shade(trav, 1.02), undefined, TG_SURF.opusSectileSquare, 0, true);

  // Rear Cloister & Papal Apartments Wing (-v, flanking Lateran Basilica side)
  const rearL = L * 0.84;
  const rearD = W * 0.21;
  const rearV = -W * 0.355;
  const rearH = mainH * 0.86;
  k.quoinedWallBox(0, rearV, groundY, rearL, rearD, rearH, {
    wallColor: plasterWarm,
    quoinColor: trav,
    dadoColor: shade(brick, 0.92),
    surf: makeFacadeSurf(FACADE.townhouse, rearH / floors, groundY, 3.8, true),
    floors,
  });
  k.saggingGableRoof(0, rearV, groundY + rearH, rearL - 0.8, rearD - 0.6, Math.min(4.6, rearD * 0.24), {
    roofColor: tileMain,
    gableWallColor: plasterWarm,
    eaveOverhang: 0.45,
    segments: 4,
    antefixes: true,
  });

  // Ground cloister arcade along inner courtyard face of the rear wing
  const clLen = L * 0.44;
  const clV = rearV + rearD * 0.5 + 2.4;
  const clH = Math.max(3.6, rearH * 0.38);
  const clBays = Math.max(6, Math.round(clLen / 5.4));
  const [clAw, clAh] = safeArcadeDims(clLen, clH, clBays, 0.66);
  k.arcade(0, clV, groundY, clLen, 1.15, clH, clBays, clAw, clAh, trav, 0, TG_SURF.travertineAshlar);
  k.colRow(-clLen * 0.47, clV + 0.7, clLen * 0.47, clV + 0.7, clBays + 1, groundY, clH - 0.25, 0.26, "ionic", marble);
  k.box(0, clV - 1.1, groundY + clH, clLen + 0.4, 3.2, 0.34, shade(trav, 1.03), TG_SURF.travertineAshlar);
  k.gable(0, clV - 1.1, groundY + clH + 0.34, clLen + 0.5, 3.5, 1.05, tileWarm, TG_SURF.terracottaRoof, plasterWarm);

  // East Wing: Aula Concilii & Leo III's Poly-Apsidal Triclinium Maius (c. 800, -u side)
  const tricU = -L * 0.335;
  const tricV = W * 0.03;
  const tricLenV = W * 0.68;
  const tricW = L * 0.175;
  const tricH = mainH * 1.04;
  k.quoinedWallBox(tricU, tricV, groundY, tricLenV, tricW, tricH, {
    wallColor: brick,
    quoinColor: trav,
    dadoColor: shade(brickDark, 0.94),
    surf: TG_SURF.opusTestaceum,
    floors,
    turn: Math.PI / 2,
  });
  k.box(tricU, tricV, groundY + tricH, tricW + 0.75, tricLenV + 0.75, 0.52, trav, TG_SURF.travertineAshlar);
  k.saggingGableRoof(tricU, tricV, groundY + tricH + 0.52, tricLenV - 0.5, tricW - 0.4, Math.min(5.4, tricW * 0.23), {
    roofColor: tileDeep,
    gableWallColor: brick,
    turn: Math.PI / 2,
    eaveOverhang: 0.45,
    segments: 3,
    antefixes: true,
  });

  // 5 lateral Triclinium apses (-u) + grand gilded Charlemagne-alliance north apse (+v)
  const apseR = Math.min(L * 0.042, W * 0.068, 5.2);
  const apseH = tricH * 0.68;
  for (let i = 0; i < 5; i++) {
    const av = tricV + (i / 4 - 0.5) * (tricLenV * 0.72);
    const au = tricU - tricW * 0.5;
    k.cyl(au, av, groundY, apseR, apseH, shade(brick, 0.95 + (i % 2) * 0.04), 14, apseR, TG_SURF.opusTestaceum);
    k.cyl(au, av, groundY + apseH - 0.28, apseR + 0.22, 0.34, trav, 14, apseR + 0.22, TG_SURF.travertineAshlar, undefined, true);
    k.dome(au, av, groundY + apseH + 0.04, apseR + 0.14, apseR * 0.56, mix(tileMain, tileWarm, (i % 3) * 0.25), 14, TG_SURF.terracottaRoof);
  }
  const northApseR = Math.min(L * 0.052, W * 0.072, 5.6);
  const northApseV = tricV + tricLenV * 0.5;
  k.cyl(tricU, northApseV, groundY, northApseR, tricH * 0.78, shade(brick, 0.98), 18, northApseR, TG_SURF.opusTestaceum);
  k.cyl(tricU, northApseV, groundY + tricH * 0.76, northApseR + 0.28, 0.42, marble, 18, northApseR + 0.28, TG_SURF.travertineAshlar, undefined, true);
  k.dome(tricU, northApseV, groundY + tricH * 0.78 + 0.12, northApseR + 0.18, northApseR * 0.62, TG_ROMAN_PALETTE.giltBronze, 18, TG_SURF.metalDome);

  // Inner courtyard portico along the East Wing with Ionic columns & terracotta gable roof
  const eastArcU = tricU + tricW * 0.5 + 1.8;
  const eastArcLen = tricLenV * 0.72;
  const eastBays = Math.max(5, Math.round(eastArcLen / 5.5));
  const [eastAw, eastAh] = safeArcadeDims(eastArcLen, clH, eastBays, 0.64);
  k.arcade(eastArcU, tricV, groundY, eastArcLen, 1.1, clH, eastBays, eastAw, eastAh, plasterRose, Math.PI / 2, TG_SURF.travertineAshlar);
  k.colRow(eastArcU + 0.65, tricV - eastArcLen * 0.46, eastArcU + 0.65, tricV + eastArcLen * 0.46, eastBays + 1, groundY, clH - 0.25, 0.24, "ionic", marble);
  k.box(eastArcU - 0.9, tricV, groundY + clH, 2.8, eastArcLen + 0.4, 0.32, trav, TG_SURF.travertineAshlar);
  k.gable(eastArcU - 0.9, tricV, groundY + clH + 0.32, eastArcLen + 0.5, 3.2, 1.0, tileWarm, TG_SURF.terracottaRoof, plasterRose, Math.PI / 2);

  // West Wing: Sancta Sanctorum (Private Papal Chapel) & Vaulted Scala Santa (+u side)
  const chapU = L * 0.345;
  const chapV = W * 0.02;
  const chapLenV = W * 0.66;
  const chapW = L * 0.165;
  const chapH = mainH * 0.98;
  k.quoinedWallBox(chapU, chapV, groundY, chapLenV, chapW, chapH, {
    wallColor: plasterRose,
    quoinColor: trav,
    dadoColor: shade(trav, 0.88),
    surf: makeFacadeSurf(FACADE.tower, chapH / floors, groundY, 3.6, true),
    floors,
    turn: Math.PI / 2,
  });
  k.saggingGableRoof(chapU, chapV, groundY + chapH, chapLenV - 0.6, chapW - 0.4, Math.min(4.8, chapW * 0.22), {
    roofColor: tileWarm,
    gableWallColor: plasterRose,
    turn: Math.PI / 2,
    eaveOverhang: 0.42,
    segments: 3,
    antefixes: true,
  });

  // Sancta Sanctorum octagonal marble drum, stepped lead cupola & gilt papal cross
  const sanctV = chapV + chapLenV * 0.24;
  const drumR = Math.min(chapW * 0.38, 6.2);
  k.cyl(chapU, sanctV, groundY + chapH + 0.4, drumR, 3.2, marble, 8, drumR * 0.96, TG_SURF.travertineAshlar);
  k.steppedDome(chapU, sanctV, groundY + chapH + 3.5, drumR * 1.04, 3.8, {
    stepCount: 3,
    domeColor: TG_ROMAN_PALETTE.leadDome,
    stepColor: shade(TG_ROMAN_PALETTE.leadDome, 0.9),
    seg: 16,
  });
  k.cyl(chapU, sanctV, groundY + chapH + 7.2, 0.28, 1.55, TG_ROMAN_PALETTE.giltBronze, 8, 0.08, undefined, undefined, true);
  k.box(chapU, sanctV, groundY + chapH + 8.1, 0.95, 0.16, 0.18, TG_ROMAN_PALETTE.giltBronze, undefined, undefined, 0, true);

  // Scala Santa ceremonial vaulted stair portico at +v end of West Wing (recessed stair hall behind open arcade)
  const scalaV = chapV + chapLenV * 0.5 + W * 0.065;
  const scalaD = W * 0.13;
  const scalaH = chapH * 0.72;
  const [scAw, scAh] = safeArcadeDims(chapW * 0.82, scalaH * 0.72, 3, 0.64);
  k.box(chapU, scalaV - 0.75, groundY, chapW * 0.88, Math.max(1.2, scalaD - 1.5), scalaH, trav, TG_SURF.grandAshlar);
  k.box(chapU, scalaV, groundY + scalaH * 0.72, chapW * 0.88, scalaD, scalaH * 0.28, trav, TG_SURF.grandAshlar);
  for (let st = 0; st < 5; st++) {
    const run = 1.65 * (1 - st / 5);
    k.box(chapU, scalaV + scalaD * 0.5 - 1.5 + run * 0.5, groundY, chapW * 0.72, run, (st + 1) * 0.28, shade(marble, 0.98), undefined, TG_SURF.marblePaving, 0, true);
  }
  k.arcade(chapU, scalaV + scalaD * 0.5 - 0.55, groundY, chapW * 0.82, 1.1, scalaH * 0.72, 3, scAw, scAh, marble, 0, TG_SURF.travertineAshlar);
  k.vault(chapU, scalaV, groundY + scalaH, scalaD, chapW * 0.88, Math.min(3.4, chapW * 0.16), tileMain, Math.PI / 2, TG_SURF.terracottaRoof, 10);

  // Front Central Focal Range: Boniface VIII's Loggia della Benedizione (1300)
  const loggU = -L * 0.045;
  const loggV = W * 0.335;
  const loggW = L * 0.31;
  const loggD = W * 0.175;
  const loggLowerH = mainH * 0.48;
  const loggUpperH = mainH * 0.46;
  const loggBays = Math.max(5, Math.round(loggW / 6.2));
  const [loggAw, loggAh] = safeArcadeDims(loggW, loggLowerH, loggBays, 0.65);

  k.box(loggU, loggV - loggD * 0.14, groundY, loggW - 0.8, loggD * 0.72, loggLowerH, shade(brick, 0.96), TG_SURF.opusTestaceum);
  k.arcade(loggU, loggV + loggD * 0.44, groundY, loggW, 1.5, loggLowerH, loggBays, loggAw, loggAh, trav, 0, TG_SURF.grandAshlar);
  k.box(loggU, loggV, groundY + loggLowerH, loggW + 0.65, loggD + 0.55, 0.55, marble, TG_SURF.travertineAshlar);

  const logg2Y = groundY + loggLowerH + 0.55;
  k.box(loggU, loggV - loggD * 0.2, logg2Y, loggW - 1.2, loggD * 0.52, loggUpperH, plasterWarm, makeFacadeSurf(FACADE.domus, loggUpperH, logg2Y, 4.2, false));
  k.box(loggU, loggV + loggD * 0.44, logg2Y, loggW - 0.4, 0.65, 1.25, marble, TG_SURF.grandAshlar, undefined, 0, false);
  k.colRow(loggU - loggW * 0.45, loggV + loggD * 0.44, loggU + loggW * 0.45, loggV + loggD * 0.44, loggBays + 1, logg2Y + 1.25, loggUpperH - 1.35, 0.34, ctx.order, marble);
  k.box(loggU, loggV, logg2Y + loggUpperH, loggW + 0.75, loggD + 0.65, 0.52, shade(marble, 0.96), TG_SURF.grandAshlar);
  k.saggingGableRoof(loggU, loggV, logg2Y + loggUpperH + 0.52, loggW - 0.4, loggD - 0.3, Math.min(4.4, loggD * 0.26), {
    roofColor: tileWarm,
    gableWallColor: marble,
    eaveOverhang: 0.44,
    segments: 3,
    antefixes: true,
  });
  k.maenianum(loggU, loggV + loggD * 0.5 + 0.62, logg2Y + 0.1, Math.min(7.5, loggW * 0.24), 1.15, 0);

  // Skyline Towers: (A) Torre di Papa Zaccaria, (B) Romanesque Campanile, (C) Bell-Flared Turret
  const zacU = L * 0.148;
  const zacV = W * 0.335;
  const zacW = Math.min(11.0, L * 0.082, W * 0.145);
  const zacH = Math.max(H * 1.42, mainH + 8.5);
  k.quoinedWallBox(zacU, zacV, groundY, zacW, zacW, zacH, {
    wallColor: brickDark,
    quoinColor: trav,
    dadoColor: shade(trav, 0.85),
    surf: TG_SURF.opusTestaceum,
    floors: 5,
  });
  k.box(zacU, zacV, groundY + zacH, zacW + 0.9, zacW + 0.9, 0.65, trav, TG_SURF.travertineAshlar);
  for (let i = 0; i < 4; i++) {
    const off = -zacW * 0.42 + (zacW * 0.84 * i) / 3;
    for (const sgn of [-1, 1]) {
      k.box(zacU + off, zacV + sgn * (zacW * 0.48), groundY + zacH + 0.65, 1.1, 0.52, 1.25, brick, TG_SURF.opusTestaceum, undefined, 0, true);
      k.box(zacU + sgn * (zacW * 0.48), zacV + off, groundY + zacH + 0.65, 0.52, 1.1, 1.25, brick, TG_SURF.opusTestaceum, undefined, 0, true);
    }
  }
  k.hip(zacU, zacV, groundY + zacH + 0.55, zacW * 0.72, zacW * 0.72, 2.4, tileDeep, TG_SURF.terracottaRoof);

  const campU = L * 0.425;
  const campV = -W * 0.34;
  const campW = Math.min(7.8, L * 0.058, W * 0.105);
  const campBaseH = mainH * 0.92;
  k.quoinedWallBox(campU, campV, groundY, campW, campW, campBaseH, {
    wallColor: brick,
    quoinColor: trav,
    surf: TG_SURF.opusTestaceum,
    floors: 3,
  });
  let campY = groundY + campBaseH;
  for (let tier = 0; tier < 3; tier++) {
    const th = 3.1;
    const tw = campW * (0.96 - tier * 0.04);
    const [bAw, bAh] = safeArcadeDims(tw, th - 0.3, 2, 0.62);
    k.box(campU, campV, campY, tw + 0.45, tw + 0.45, 0.3, marble, TG_SURF.travertineAshlar);
    k.box(campU, campV, campY + 0.3, tw * 0.76, tw * 0.76, th - 0.3, shade(brickDark, 0.75), TG_SURF.opusTestaceum);
    for (const sgn of [-1, 1]) {
      k.arcade(campU, campV + sgn * (tw * 0.44), campY + 0.3, tw, 0.55, th - 0.3, 2, bAw, bAh, brick, 0, TG_SURF.opusTestaceum);
      k.arcade(campU + sgn * (tw * 0.44), campV, campY + 0.3, tw, 0.55, th - 0.3, 2, bAw, bAh, brick, Math.PI / 2, TG_SURF.opusTestaceum);
    }
    campY += th;
  }
  k.pyr(campU, campV, campY, campW * 0.95, campW * 0.95, 3.6, tileMain, TG_SURF.terracottaRoof);
  k.cyl(campU, campV, campY + 3.5, 0.18, 1.6, TG_ROMAN_PALETTE.giltBronze, 6, 0.05, undefined, undefined, true);

  const swU = -L * 0.42;
  const swV = -W * 0.37;
  const swR = Math.min(4.6, L * 0.036, W * 0.064);
  const swH = mainH * 1.24;
  k.cyl(swU, swV, groundY, swR * 1.06, 2.2, trav, 16, swR, TG_SURF.grandAshlar);
  k.cyl(swU, swV, groundY + 2.2, swR, swH - 2.2, brick, 16, swR * 0.95, TG_SURF.opusTestaceum);
  k.cyl(swU, swV, groundY + swH - 0.35, swR * 1.04, 0.42, trav, 16, swR * 1.04, TG_SURF.travertineAshlar, undefined, true);
  k.bellConicalRoof(swU, swV, groundY + swH, swR * 1.06, swR * 1.35, tileDeep, TG_SURF.terracottaRoof, 18, TG_ROMAN_PALETTE.giltBronze);

  // Campus Lateranensis: Gilt-Bronze Equestrian Marcus Aurelius ("Constantine"), Cantharus & Gardens
  k.statue(L * 0.06, W * 0.09, groundY + 0.14, Math.min(5.8, H * 0.28), TG_ROMAN_PALETTE.giltBronze, true, true);

  const fnU = -L * 0.07;
  const fnV = -W * 0.06;
  const fnR = Math.min(3.4, L * 0.028, W * 0.05);
  k.cyl(fnU, fnV, groundY, fnR * 1.2, 0.36, trav, 8, fnR * 1.15, TG_SURF.travertineAshlar);
  k.ring(fnU, fnV, groundY + 0.36, fnR, fnR, 0.42, 0.92, marble, { seg: 8, surf: TG_SURF.grandAshlar });
  k.cyl(fnU, fnV, groundY + 0.36, fnR - 0.36, 0.68, TG_ROMAN_PALETTE.ceruleanWater, 8, fnR - 0.36, WATER_SURF, WATER_SURF);
  k.cyl(fnU, fnV, groundY + 0.36, 0.36, 1.85, marble, 8, 0.24, undefined, undefined, true);
  k.dome(fnU, fnV, groundY + 2.15, 0.55, 0.72, TG_ROMAN_PALETTE.agedBronze, 8, TG_SURF.metalDome, true);

  k.cypress(-L * 0.16, -W * 0.12, groundY, Math.min(10.5, H * 0.52));
  k.cypress(L * 0.16, -W * 0.12, groundY, Math.min(9.6, H * 0.48));
  k.cypress(L * 0.18, W * 0.16, groundY, Math.min(8.8, H * 0.44));
  k.stonePine(-L * 0.15, W * 0.11, groundY, Math.min(12.2, H * 0.6));
  k.stonePine(L * 0.02, -W * 0.14, groundY, Math.min(11.4, H * 0.56));

  k.mossCushions(fnU, fnV, groundY + 0.38, fnR * 2.2, fnR * 2.2, 6, 0.48);
  k.mossCushions(tricU - tricW * 0.52, tricV, groundY + 0.04, 1.4, tricLenV * 0.62, 7, 0.52);
  k.climbingIvy(zacU, zacV - zacW * 0.5, groundY + 0.2, Math.min(11, zacH * 0.45), -Math.PI / 2);
  k.climbingIvy(swU - swR * 0.98, swV, groundY + 0.2, Math.min(9.5, swH * 0.42), Math.PI);
  k.climbingIvy(campU + campW * 0.5, campV, groundY + 0.2, Math.min(9.0, campBaseH * 0.55), 0);

  return k.out;
}

// ---------------------------------------------------------------------------
// 2–4. Floating Mills on the Tiber (Mole Natanti, Belisarius 537 – 1870)
// ---------------------------------------------------------------------------

type TiberMillVariant = "san-bartolomeo" | "regola-hooded" | "ripa-double";

function buildUndershotPaddlewheel(
  k: TgCityKit,
  wheelU: number,
  wheelV: number,
  waterY: number,
  wheelR: number,
  wheelW: number,
  vMainAxle: number,
  vOutAxle: number,
  oak: string,
  darkOak: string,
  iron: string
): void {
  const axleY = waterY + wheelR + 0.08;
  const blades = 10;

  // Heavy oak main axle beam spanning from millhouse gear room out to the outrigger trestle
  k.box(wheelU, (vMainAxle + vOutAxle) * 0.5, axleY - 0.16, 0.32, Math.max(0.8, vOutAxle - vMainAxle), 0.32, darkOak, TG_SURF.timberGrain);
  k.box(wheelU, wheelV, axleY - 0.24, 0.48, wheelW * 0.88, 0.48, iron, undefined, undefined, 0, true);

  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    for (const frac of [0.34, 0.62, 0.86]) {
      const su = wheelU + ca * wheelR * frac;
      const sy = Math.max(waterY + 0.04, axleY + sa * wheelR * frac - 0.07);
      for (const side of [-1, 1]) {
        k.box(su, wheelV + side * (wheelW * 0.43), sy, 0.14, 0.1, 0.14, oak, TG_SURF.timberGrain, undefined, 0, false);
      }
    }
    const rimA = a + Math.PI / blades;
    const ru = wheelU + Math.cos(rimA) * wheelR * 0.84;
    const ry = Math.max(waterY + 0.04, axleY + Math.sin(rimA) * wheelR * 0.84 - 0.09);
    for (const side of [-1, 1]) {
      k.box(ru, wheelV + side * (wheelW * 0.44), ry, 0.22, 0.09, 0.18, darkOak, TG_SURF.timberGrain, undefined, 0, false);
    }
    const padU = Math.max(0.11, Math.abs(ca) * 0.32);
    const padH = Math.max(0.11, Math.abs(sa) * 0.32);
    const py = Math.max(waterY + 0.04, axleY + sa * wheelR * 0.94 - padH * 0.5);
    k.box(wheelU + ca * wheelR * 0.94, wheelV, py, padU, wheelW, padH, i % 2 === 0 ? oak : shade(oak, 0.9), TG_SURF.timberGrain);
  }

  for (let s = -2; s <= 2; s++) {
    k.dome(wheelU + s * (wheelR * 0.34), wheelV + (s % 2) * 0.16, waterY, 0.22 + (s === 0 ? 0.08 : 0), 0.1, s % 2 === 0 ? "#dce9ea" : TG_ROMAN_PALETTE.ceruleanWater, 7, WATER_SURF, true);
  }
}

function buildRiverBoatHull(
  k: TgCityKit,
  vCenter: number,
  bodyLen: number,
  prowLen: number,
  beam: number,
  hullH: number,
  waterY: number,
  tarredHull: string,
  oakDeck: string
): void {
  k.frustum(0, vCenter, waterY, bodyLen * 0.92, beam * 0.74, hullH * 0.55, bodyLen, beam * 0.94, shade(tarredHull, 0.84), TG_SURF.timberGrain);
  k.frustum(0, vCenter, waterY + hullH * 0.55, bodyLen, beam * 0.94, hullH * 0.45, bodyLen * 1.02, beam, tarredHull, TG_SURF.timberGrain);
  k.box(0, vCenter, waterY + hullH - 0.14, bodyLen * 0.98, beam * 0.92, 0.16, oakDeck, TG_SURF.timberGrain);
  for (const sv of [-1, 1]) {
    k.box(0, vCenter + sv * (beam * 0.46), waterY + hullH, bodyLen * 1.01, 0.14, 0.24, shade(oakDeck, 0.88), TG_SURF.timberGrain, undefined, 0, true);
  }
  for (const su of [-1, 1]) {
    const prowU = su * (bodyLen * 0.5 + prowLen * 0.48);
    k.frustum(prowU, vCenter, waterY + 0.04, prowLen * 0.78, beam * 0.34, hullH * 0.96, prowLen, beam * 0.64, tarredHull, TG_SURF.timberGrain);
    k.box(su * (bodyLen * 0.5 + prowLen * 0.92), vCenter, waterY + hullH * 0.25, 0.2, beam * 0.22, hullH * 0.95, shade(tarredHull, 0.78), TG_SURF.timberGrain, undefined, 0, true);
  }
}

function buildFloatingTiberMill(ctx: MonumentBuildCtx, variant: TiberMillVariant): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;

  const tarred = TG_ROMAN_PALETTE.darkTimber;
  const oak = TG_ROMAN_PALETTE.agedOak;
  const oakLight = shade(oak, 1.16);
  const iron = "#4b4b4d";
  const stone = TG_ROMAN_PALETTE.peperino;
  const plaster =
    variant === "san-bartolomeo"
      ? TG_ROMAN_PALETTE.limewashOchre
      : variant === "regola-hooded"
        ? TG_ROMAN_PALETTE.limewashCream
        : TG_ROMAN_PALETTE.limewashApricot;
  const roofColor =
    variant === "san-bartolomeo"
      ? TG_ROMAN_PALETTE.kilnTiles[2]
      : variant === "regola-hooded"
        ? TG_ROMAN_PALETTE.kilnTiles[4]
        : TG_ROMAN_PALETTE.kilnTiles[1];

  const hullH = Math.min(1.12, Math.max(0.65, H * 0.22));
  const deckY = y + hullH;

  // Twin moored Belisarian river barges: main millhouse sandalone (-v) + outrigger barchetta (+v)
  const vMain = -W * 0.175;
  const mainBeam = W * 0.56;
  const mainBodyL = L * 0.66;
  const mainProwL = L * 0.145;
  buildRiverBoatHull(k, vMain, mainBodyL, mainProwL, mainBeam, hullH, y, tarred, oak);

  const vOut = W * 0.37;
  const outBeam = W * 0.21;
  const outBodyL = L * 0.56;
  const outProwL = L * 0.125;
  buildRiverBoatHull(k, vOut, outBodyL, outProwL, outBeam, hullH * 0.88, y, shade(tarred, 0.94), oak);

  const bridgeSpanV = vOut - vMain + outBeam * 0.25;
  const bridgeCenterV = (vMain + vOut) * 0.5;
  for (const bu of [-L * 0.33, -L * 0.24, L * 0.24, L * 0.33]) {
    k.box(bu, bridgeCenterV, deckY - 0.14, 0.26, bridgeSpanV, 0.24, tarred, TG_SURF.timberGrain);
  }
  for (const su of [-1, 1]) {
    k.box(su * L * 0.285, bridgeCenterV, deckY + 0.08, L * 0.11, bridgeSpanV * 0.94, 0.12, oakLight, TG_SURF.timberGrain, undefined, 0, true);
  }

  // Undershot oak paddlewheel(s) spinning in the open water chute between the two hulls
  const vWheel = W * 0.185;
  const wheelW = Math.max(0.55, W * 0.142);
  if (variant === "ripa-double") {
    const wheelR = Math.min(L * 0.122, H * 0.3);
    const postH = Math.max(0.5, wheelR + 0.48 - hullH);
    for (const wu of [-L * 0.155, L * 0.155]) {
      buildUndershotPaddlewheel(k, wu, vWheel, y, wheelR, wheelW, vMain, vOut, oakLight, tarred, iron);
      for (const du of [-0.32, 0.32]) {
        k.box(wu + du, vOut, deckY - 0.12, 0.18, 0.24, postH, tarred, TG_SURF.timberGrain, undefined, 0, true);
      }
      k.box(wu, vOut, y + wheelR + 0.12, 0.92, 0.34, 0.2, oak, TG_SURF.timberGrain, undefined, 0, true);
    }
  } else {
    const wheelR = Math.min(L * 0.15, H * 0.34);
    const wheelU = variant === "regola-hooded" ? L * 0.02 : 0;
    buildUndershotPaddlewheel(k, wheelU, vWheel, y, wheelR, wheelW, vMain, vOut, oakLight, tarred, iron);
    const trestleH = Math.max(0.65, y + wheelR + 0.18 - deckY);
    for (const du of [-0.42, 0.42]) {
      k.box(wheelU + du, vOut, deckY - 0.12, 0.2, 0.26, trestleH + 0.12, tarred, TG_SURF.timberGrain, undefined, 0, true);
    }
    k.box(wheelU, vOut, deckY + trestleH - 0.1, 1.15, 0.38, 0.22, oak, TG_SURF.timberGrain, undefined, 0, true);

    if (variant === "regola-hooded") {
      const hoodY = y + wheelR * 1.48;
      const hoodL = wheelR * 2.15;
      k.box(wheelU, vWheel, hoodY, hoodL, wheelW + 0.12, 0.14, tarred, TG_SURF.timberGrain, undefined, 0, true);
      k.gable(wheelU, vWheel, hoodY + 0.14, hoodL + 0.1, wheelW + 0.16, 0.58, shade(oak, 0.85), TG_SURF.timberGrain, oak);
    }
  }

  // Timber-framed & limewashed millhouse cabin (Casupola del Mugnaio)
  const houseU = variant === "san-bartolomeo" ? -L * 0.04 : variant === "regola-hooded" ? -L * 0.06 : -L * 0.01;
  const houseL = variant === "ripa-double" ? L * 0.54 : L * 0.49;
  const houseW = mainBeam * 0.84;
  const wallH = Math.max(1.85, H * (variant === "ripa-double" ? 0.46 : 0.43));
  const roofH = Math.max(1.2, H * 0.34);

  k.box(houseU, vMain, deckY, houseL, houseW, wallH * 0.36, oak, TG_SURF.timberGrain);
  k.box(houseU, vMain, deckY + wallH * 0.36, houseL - 0.08, houseW - 0.08, wallH * 0.64, plaster, makeFacadeSurf(FACADE.timber, wallH * 0.64, deckY + wallH * 0.36, 2.0, false));
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      k.box(houseU + su * (houseL * 0.5 - 0.08), vMain + sv * (houseW * 0.5 - 0.08), deckY, 0.18, 0.18, wallH + 0.06, tarred, TG_SURF.timberGrain, undefined, 0, true);
    }
  }
  k.box(houseU, vMain - houseW * 0.5 - 0.02, deckY + wallH * 0.48, 0.72, 0.1, 0.78, "#f0c86d", PLAIN_GLASS, undefined, 0, true);
  k.box(houseU, vMain - houseW * 0.5 - 0.04, deckY + wallH * 0.44, 0.88, 0.14, 0.1, tarred, TG_SURF.timberGrain, undefined, 0, true);

  k.saggingGableRoof(houseU, vMain, deckY + wallH, houseL, houseW, roofH, {
    roofColor,
    gableWallColor: plaster,
    eaveOverhang: 0.22,
    sagAmount: 0.14,
    segments: 3,
  });

  // Variant-specific architectural & riverine craft signatures
  if (variant === "san-bartolomeo") {
    const bowDeckU = houseU + houseL * 0.5 + 0.85;
    k.box(houseU + houseL * 0.5 + 0.45, vMain, deckY + wallH + roofH * 0.62, 1.15, 0.14, 0.16, tarred, TG_SURF.timberGrain, undefined, 0, true);
    k.cyl(Math.min(mainBodyL * 0.5 - 0.32, bowDeckU + 0.32), vMain, deckY, 0.22, 0.88, tarred, 8, 0.18, TG_SURF.timberGrain, undefined, true);
    k.cyl(bowDeckU - 0.12, vMain - mainBeam * 0.2, deckY, 0.46, 0.26, stone, 12, 0.46, TG_SURF.rusticAshlar, undefined, true);
    k.cyl(bowDeckU - 0.12, vMain - mainBeam * 0.2, deckY + 0.24, 0.12, 0.05, iron, 8, 0.12, undefined, undefined, true);
  } else if (variant === "regola-hooded") {
    k.gable(houseU + houseL * 0.12, vMain - houseW * 0.16, deckY + wallH + roofH * 0.22, houseW * 0.72, 1.5, 0.88, mix(roofColor, TG_ROMAN_PALETTE.kilnTiles[0], 0.4), TG_SURF.terracottaRoof, plaster, Math.PI / 2);
    const chimU = houseU - houseL * 0.36;
    const chimV = vMain - houseW * 0.3;
    k.box(chimU, chimV, deckY + wallH * 0.7, 0.48, 0.48, roofH * 1.15, TG_ROMAN_PALETTE.opusBrick, TG_SURF.opusTestaceum, undefined, 0, true);
    k.box(chimU, chimV, deckY + wallH * 0.7 + roofH * 1.15, 0.6, 0.6, 0.14, TG_ROMAN_PALETTE.travertine, undefined, undefined, 0, true);
    const awnU = houseU + houseL * 0.5 + 0.78;
    for (const sv of [-1, 1]) {
      k.box(Math.min(mainBodyL * 0.5 - 0.24, awnU + 0.52), vMain + sv * (houseW * 0.38), deckY, 0.1, 0.1, wallH * 0.76, tarred, TG_SURF.timberGrain, undefined, 0, true);
    }
    k.gable(awnU, vMain, deckY + wallH * 0.76, 1.42, houseW * 0.9, 0.36, TG_ROMAN_PALETTE.awningMadder, TG_SURF.linenCloth, TG_ROMAN_PALETTE.awningLinen);
  } else {
    k.maenianum(houseU - houseL * 0.5 - 0.36, vMain, deckY + wallH * 0.38, Math.min(2.3, houseW * 0.8), 0.72, Math.PI / 2);
    k.box(L * 0.38, bridgeCenterV, y, 0.68, bridgeSpanV * 0.62, hullH * 0.84, stone, TG_SURF.rusticAshlar, undefined, 0, true);
    k.box(houseU + houseL * 0.5 + 0.55, vMain, deckY + wallH + roofH * 0.58, 1.35, 0.16, 0.16, tarred, TG_SURF.timberGrain, undefined, 0, true);
    k.cyl(houseU + houseL * 0.5 + 1.05, vMain, deckY + 0.9, 0.04, Math.max(0.4, wallH + roofH * 0.58 - 0.9), TG_ROMAN_PALETTE.awningLinen, 6, 0.04, undefined, undefined, true);
  }

  // Stacked flour sacks, Belisarian anchor bollards, eaves lantern, river moss & climbing ivy
  const sackBaseU = houseU + houseL * 0.5 + 0.48;
  for (let i = 0; i < 3; i++) {
    const su = sackBaseU + (i === 2 ? 0.36 : 0);
    const sv = vMain + (i - 1) * 0.36;
    const sc = i % 2 === 0 ? TG_ROMAN_PALETTE.awningLinen : TG_ROMAN_PALETTE.limewashOchre;
    k.cyl(su, sv, deckY, 0.21, 0.44, sc, 8, 0.16, TG_SURF.linenCloth, undefined, true);
    k.dome(su, sv, deckY + 0.43, 0.16, 0.1, shade(sc, 0.95), 8, TG_SURF.linenCloth, true);
  }
  for (const su of [-1, 1]) {
    k.cyl(su * (mainBodyL * 0.5 + mainProwL * 0.35), vMain, deckY, 0.14, 0.58, iron, 8, 0.16, undefined, undefined, true);
    k.cyl(su * (outBodyL * 0.5 + outProwL * 0.25), vOut, y + hullH * 0.88, 0.11, 0.46, iron, 6, 0.13, undefined, undefined, true);
  }
  k.box(houseU + houseL * 0.5 + 0.14, vMain + houseW * 0.28, deckY + wallH * 0.72, 0.2, 0.2, 0.3, "#f7ca62", PLAIN_GLASS, undefined, 0, true);
  k.mossCushions(0, vOut, y + hullH * 0.88, outBodyL * 0.65, outBeam * 0.55, 4, 0.22);
  k.mossCushions(-L * 0.26, vMain - mainBeam * 0.42, deckY + 0.06, 1.4, 0.25, 3, 0.2);
  if (variant === "ripa-double") {
    k.climbingIvy(houseU - houseL * 0.3, vMain - houseW * 0.46, deckY + 0.1, wallH * 0.82, -Math.PI / 2);
  } else {
    k.climbingIvy(houseU - houseL * 0.5, vMain - houseW * 0.36, deckY + 0.1, wallH * 0.85, Math.PI);
  }

  return k.out;
}

// ---------------------------------------------------------------------------
// Exported Monument Blueprints for Rome Shard m55
// ---------------------------------------------------------------------------

export const MONUMENT_SHARD_M55: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:m1-patriarchium",
      title: "Lateran Patriarchium (Medieval Papal Palace)",
      latinName: "Patriarchium Lateranense",
      category: "monument",
      culture: "medieval",
      eraSpan: [320, 1586],
      landmarkIds: ["m1-patriarchium"],
      dimensionsM: [150, 80, 20],
      materials: [
        "opus testaceum brick",
        "travertine quoins & spolia columns",
        "warm Roman limewash plaster",
        "6-swatch kiln terracotta roof tiles",
        "lead & gilt-bronze cupola",
      ],
      tinyGladeDetails: [
        "Leo III poly-apsidal Triclinium Maius with golden-mosaic north conch",
        "Boniface VIII 1300 Benediction Loggia with Corinthian marble colonnade & maenianum",
        "Torre di Papa Zaccaria crenellated brick keep, Romanesque campanile & bell-flared corner turret",
        "Sancta Sanctorum octagonal lead cupola & vaulted Scala Santa portico",
        "Campus Lateranensis gilt-bronze equestrian Marcus Aurelius ('Constantine') & octagonal cantharus",
        "Cloister cypresses, umbrella stone pines, bryophyte moss cushions & climbing Hedera ivy",
      ],
      historicalSources: [
        "Liber Pontificalis (ed. L. Duchesne, 1886–1892): Vitae of Zacharias, Leo III & Nicholas III",
        "Richard Krautheimer, Rome: Profile of a City, 312–1308 (1980)",
        "Mariano Armellini, Le chiese di Roma dal secolo IV al XIX (1891)",
        "Rodolfo Lanciani, Forma Urbis Romae (FUR, sheets 37 & 43)",
        "LTUR IV s.v. Patriarchium Lateranense; Philippe Lauer, Le Palais de Latran (1911)",
      ],
      districtTag: "Caelian / Lateran",
      audit: {
        passed: true,
        auditedBy: "critic-c10",
        vertexCount: 31346,
        triangleCount: 14552,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Recessed Scala Santa stair hall with ascending marble treads to clear front arcade z-fighting; added East cloister Ionic columns & kiln roof; cleared Loggia/Zaccaria cornice join; exact Liber Pontificalis & rome.json provenance.",
      },
    },
    build: buildLateranPatriarchium,
  },
  {
    meta: {
      id: "monument:rome:m1-tiber-mills-1",
      title: "Floating Mill on the Tiber — San Bartolomeo",
      latinName: "Mola Natans ad Insulam Tiberinam",
      category: "monument",
      culture: "medieval",
      eraSpan: [537, 1870],
      landmarkIds: ["m1-tiber-mills-1"],
      dimensionsM: [12, 6, 5],
      materials: [
        "tarred oak river-barge planking",
        "aged oak timber framing & paddlewheel",
        "warm ochre limewash plaster",
        "6-swatch kiln terracotta roof tiles",
        "peperino basalt millstone & forged iron",
      ],
      tinyGladeDetails: [
        "Twin moored Belisarian hulls (sandalone & barchetta) lashed by oak traverse cross-beams",
        "10-blade undershot spoked oak paddlewheel turning in central river chute with foam wake",
        "Sagging kiln terracotta gable millhouse with warm eaves lantern & hoist jib (argano)",
        "Spare peperino basalt grindstone, stacked linen flour sacks & iron mooring bollards",
        "River-damp bryophyte moss cushions & climbing Hedera ivy along cabin post",
      ],
      historicalSources: [
        "Procopius of Caesarea, History of the Wars (Gothic War) V.19.19–22 (537 CE)",
        "Giovanni Battista Nolli, La nuova topografia di Roma (1748), Isola Tiberina & Pons Cestius reach",
        "Rodolfo Lanciani, Forma Urbis Romae (FUR, sheet 28)",
      ],
      districtTag: "Tiber / Isola Tiberina",
      audit: {
        passed: true,
        auditedBy: "critic-c10",
        vertexCount: 5806,
        triangleCount: 2792,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Centered bow windlass squarely on main foredeck; verified clean paddlewheel chute clearance, water grounding at y, and Procopius V.19 / Nolli 1748 historical provenance.",
      },
    },
    build: (ctx) => buildFloatingTiberMill(ctx, "san-bartolomeo"),
  },
  {
    meta: {
      id: "monument:rome:m1-tiber-mills-2",
      title: "Floating Mill on the Tiber — Regola",
      latinName: "Mola Natans ad Arenulam",
      category: "monument",
      culture: "medieval",
      eraSpan: [537, 1870],
      landmarkIds: ["m1-tiber-mills-2"],
      dimensionsM: [12, 6, 5],
      materials: [
        "tarred oak hull & weatherboard splash-hood",
        "cream limewash plaster & opus testaceum brick chimney",
        "6-swatch kiln terracotta roof tiles",
        "madder-red & cream linen awning",
      ],
      tinyGladeDetails: [
        "Twin moored river barges with pitched timber splash-hood (cappotta) sheltering the paddlewheel",
        "Cross-gabled grain-loft dormer & warm brick miller's hearth chimney",
        "Madder-red linen sun-awning over foredeck flour weigh-station & stacked sacks",
        "River-damp moss cushions on wet outrigger gunwales & warm leaded cabin window",
      ],
      historicalSources: [
        "Procopius of Caesarea, History of the Wars (Gothic War) V.19.19–22 (537 CE)",
        "Giovanni Battista Nolli, La nuova topografia di Roma (1748), Rione Regola Tiber reach",
        "LTUR V s.v. Tiberis; Claridge, Rome: An Oxford Archaeological Guide",
      ],
      districtTag: "Tiber / Regola",
      audit: {
        passed: true,
        auditedBy: "critic-c10",
        vertexCount: 5732,
        triangleCount: 2766,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Shifted cabin & clamped foredeck linen-awning posts strictly onto flat sandalone deck; verified splash-hood clearance, sagging roof, moss/ivy craft, and Nolli/Procopius citations.",
      },
    },
    build: (ctx) => buildFloatingTiberMill(ctx, "regola-hooded"),
  },
  {
    meta: {
      id: "monument:rome:m1-tiber-mills-3",
      title: "Floating Mill on the Tiber — Ripa Grande",
      latinName: "Mola Natans Duplex ad Ripam Maiorem",
      category: "monument",
      culture: "medieval",
      eraSpan: [537, 1870],
      landmarkIds: ["m1-tiber-mills-3"],
      dimensionsM: [12, 6, 5],
      materials: [
        "tarred oak double-barge hulls & timber crane jib",
        "apricot limewash plaster & aged oak framing",
        "rustic peperino stone bow breakwater crib",
        "6-swatch kiln terracotta roof tiles",
      ],
      tinyGladeDetails: [
        "Tandem twin undershot oak paddlewheels turning in the swift Aventine narrows chute",
        "Stone-ballasted bow driftwood fender crib protecting the twin prows",
        "Cantilevered stern timber maenianum balcony with oak corbels & flowerbox",
        "Sagging kiln terracotta granary roof with bow sack-hoist jib, flour sacks & moss cushions",
      ],
      historicalSources: [
        "Procopius of Caesarea, History of the Wars (Gothic War) V.19.19–22 (537 CE)",
        "Giovanni Battista Nolli, La nuova topografia di Roma (1748), Porto di Ripa Grande reach",
        "Rodolfo Lanciani, Forma Urbis Romae (FUR, sheet 34); Platner & Ashby s.v. Emporium",
      ],
      districtTag: "Tiber / Ripa Grande",
      audit: {
        passed: true,
        auditedBy: "critic-c10",
        vertexCount: 8357,
        triangleCount: 4061,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Grounded stone bow breakwater crib at waterline y and tucked hull climbing ivy within [-W/2,+W/2]; verified tandem paddlewheels, stern maenianum, and Nolli/FUR provenance.",
      },
    },
    build: (ctx) => buildFloatingTiberMill(ctx, "ripa-double"),
  },
];
