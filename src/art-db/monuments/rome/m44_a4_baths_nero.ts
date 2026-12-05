// Tiny Glade 3D Monument Blueprints — Rome Shard m44 (Campus Martius Imperial Complex)
//   1. a4-baths-nero       — Baths of Nero and Alexander Severus (Thermae Neronianae / Alexandrinae)
//   2. a4-iseum            — Iseum Campense (Temple of Isis and Serapis)
//   3. a4-stadium-domitian — Stadium of Domitian (Stadium Domitiani / Piazza Navona)

import { TG_ROMAN_PALETTE, TG_SURF, TgCityKit, makeFacadeSurf } from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { FACADE, PAVING, SURF, mix, shade, type Solid } from "@/worlds/cities/engine/solids";

// -------------------------------------------------------------------------------------------------
// 1. Baths of Nero and Alexander Severus (a4-baths-nero)
// -------------------------------------------------------------------------------------------------

function buildBathsOfNero(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(48, ctx.p.L);
  const W = Math.max(36, ctx.p.W);
  const H = Math.max(14, ctx.p.H);
  const y = ctx.p.y;
  const P = TG_ROMAN_PALETTE;
  const brick = P.opusBrick;
  const trav = P.travertine;
  const marble = P.carraraMarble;
  const granite = "#b27260";

  // Stepped marble-paved imperial precinct terrace strictly inside [-L/2, +L/2] x [-W/2, +W/2]
  const baseH = 0.85;
  k.box(0, 0, y, L - 0.8, W - 0.8, baseH * 0.55, shade(trav, 0.94), TG_SURF.travertineAshlar);
  k.box(0, 0, y + baseH * 0.55, L - 1.6, W - 1.6, baseH * 0.45, trav, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  const by = y + baseH;

  // Brick opus testaceum perimeter enclosure & flanking semicircular garden exedrae (Palladio's plan)
  const wallH = Math.max(5.5, H * 0.28);
  const longSpan = Math.max(20, L - 26);
  const exR = Math.min(9.5, W * 0.085);
  for (const sv of [-1, 1]) {
    const pv = sv * (W / 2 - 2.3);
    k.box(0, pv, by, longSpan, 2.2, wallH, brick, TG_SURF.opusTestaceum);
    k.box(0, pv, by + wallH, longSpan + 0.5, 2.7, 0.45, trav, TG_SURF.travertineAshlar);
    const exV = sv * (W / 2 - 3.4);
    const a0 = sv > 0 ? Math.PI : 0;
    const a1 = sv > 0 ? Math.PI * 2 : Math.PI;
    for (const exU of [L * 0.26, -L * 0.28]) {
      k.ring(exU, exV, by, exR, exR, 1.7, wallH * 1.15, shade(brick, 0.96), { a0, a1, seg: 20, surf: TG_SURF.opusTestaceum });
      k.ring(exU, exV, by + wallH * 1.15, exR + 0.35, exR + 0.35, 2.2, 0.45, trav, { a0, a1, seg: 20, surf: TG_SURF.travertineAshlar });
    }
    k.climbingIvy(L * 0.16, sv * (W / 2 - 1.2), by + 0.1, wallH * 0.78, sv > 0 ? Math.PI / 2 : -Math.PI / 2);
    k.climbingIvy(-L * 0.16, sv * (W / 2 - 1.2), by + 0.1, wallH * 0.72, sv > 0 ? Math.PI / 2 : -Math.PI / 2);
  }

  // Rear (-u) perimeter wall & twin Aqua Alexandrina castellum aquae cistern pavilions
  const rearU = -(L / 2 - 2.5);
  k.box(rearU, 0, by, 2.4, Math.max(16, W - 26), wallH * 1.05, brick, TG_SURF.opusTestaceum);
  k.box(rearU, 0, by + wallH * 1.05, 2.9, Math.max(16, W - 25.5), 0.5, trav, TG_SURF.travertineAshlar);
  for (const sv of [-1, 1]) {
    const cu = -(L / 2 - 7.4);
    const cv = sv * W * 0.22;
    k.quoinedWallBox(cu, cv, by, 8.8, 10.4, H * 0.48, { wallColor: P.opusBrickDark, quoinColor: trav, surf: TG_SURF.opusTestaceum, floors: 2 });
    k.box(cu, cv, by + H * 0.48, 9.3, 10.9, 0.65, trav, TG_SURF.travertineAshlar);
    k.box(cu, cv, by + H * 0.48 + 0.65, 7.6, 9.0, 0.3, P.ceruleanWater);
    k.mossCushions(cu + 3.2, cv, by + H * 0.48 + 0.7, 1.8, 4.5, 3, 0.38);
  }

  // Four quoined corner library/auditoria pavilions crowned with sagging 6-swatch kiln terracotta roofs
  const pavW = Math.min(14.5, L * 0.085);
  const pavD = Math.min(14.5, W * 0.13);
  const pavH = H * 0.42;
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      const pu = su * (L / 2 - pavW / 2 - 2.2);
      const pv = sv * (W / 2 - pavD / 2 - 2.2);
      k.quoinedWallBox(pu, pv, by, pavW, pavD, pavH, {
        wallColor: mix(brick, P.limewashApricot, 0.22),
        quoinColor: trav,
        dadoColor: P.pompeianRed,
        surf: TG_SURF.opusTestaceum,
        floors: 2,
      });
      k.saggingGableRoof(pu, pv, by + pavH, pavW, pavD, pavD * 0.24, { roofColor: k.pickKilnTile(), gableWallColor: trav, eaveOverhang: 0.45, antefixes: true });
    }
  }

  // Front (+u) monumental arcaded entrance propylon with full-width marble entablature & central pediment
  const frontU = L / 2 - 4.4;
  const propSpan = W * 0.38;
  const propH = H * 0.44;
  const propAw = Math.min((propSpan / 5) * 0.56, propH * 0.68);
  k.arcade(frontU, 0, by, propSpan, 3.6, propH, 5, propAw, propH * 0.52, trav, Math.PI / 2, TG_SURF.travertineAshlar);
  k.colRow(frontU + 2.3, -propSpan * 0.44, frontU + 2.3, propSpan * 0.44, 6, by, propH, 0.46, "corinthian", marble);
  k.box(frontU + 1.15, 0, by + propH, 5.2, propSpan * 0.96, 1.05, marble, TG_SURF.grandAshlar, TG_SURF.marblePaving);
  k.pedimentedRoof(frontU + 0.6, 0, by + propH + 1.05, 5.0, propSpan * 0.58, 1.35, { marbleColor: marble, friezeColor: P.gialloAntico, roofColor: k.pickKilnTile(), pitch: 0.15, acroteria: true });

  // --- Central Imperial Bath Block (symmetric axial sequence) ---
  // 1. Open-air Natatio (grand cold swimming pool) on the +u axis
  const natU = L * 0.22;
  const natL = L * 0.13;
  const natW = W * 0.34;
  k.box(natU, 0, by, natL + 3.8, natW + 3.8, 0.62, marble, TG_SURF.grandAshlar, TG_SURF.marblePaving);
  k.box(natU, 0, by + 0.58, natL - 0.8, natW - 0.8, 0.16, P.ceruleanWater);
  const natColU = natU + natL / 2 + 1.55;
  k.colRow(natColU, -natW * 0.44, natColU, natW * 0.44, 8, by + 0.62, H * 0.34, 0.38, "corinthian", granite);
  k.box(natColU, 0, by + 0.62 + H * 0.34, 1.4, natW * 0.96, 1.1, marble, TG_SURF.grandAshlar);
  for (const sv of [-1, 1]) k.mossCushions(natU, sv * natW * 0.48, by + 0.66, natL * 0.75, 1.0, 5, 0.38);

  // 2. Great Frigidarium Basilica Hall — triple cross-vaulted hall with thermal clerestory & Nero's granite columns
  const frigU = L * 0.01;
  const frigL = L * 0.22;
  const frigW = W * 0.42;
  const frigH = H * 0.64;
  k.quoinedWallBox(frigU, 0, by, frigL, frigW, frigH, { wallColor: brick, quoinColor: trav, surf: TG_SURF.opusTestaceum, floors: 2, quoins: true });
  const clereH = frigH * 0.36;
  const clereY = by + frigH * 0.56;
  const clereBays = 5;
  const clereAw = Math.min(((frigW * 0.88) / clereBays) * 0.56, clereH * 0.72);
  for (const su of [-1, 1]) {
    k.arcade(frigU + su * (frigL / 2 + 0.15), 0, clereY, frigW * 0.88, 1.2, clereH, clereBays, clereAw, clereH * 0.44, shade(brick, 1.05), Math.PI / 2, TG_SURF.opusTestaceum);
    for (let i = 0; i < 4; i++) {
      const cv = -frigW * 0.42 + (frigW * 0.84 * i) / 3;
      const cu = frigU + su * (frigL / 2 + 1.4);
      // Structural load-bearing column pedestals (never detail:true, so columns stay grounded at far LOD)
      k.box(cu, cv, by, 2.2, 2.2, 2.0, trav, TG_SURF.grandAshlar, undefined, 0, false);
      k.col(cu, cv, by + 2.0, 0.68, frigH * 0.72, "corinthian", granite);
    }
  }
  k.box(frigU, 0, by + frigH, frigL + 1.2, frigW + 1.2, 0.85, trav, TG_SURF.travertineAshlar);
  const vaultY = by + frigH + 0.85;
  const vaultH = H * 0.24;
  // Step central barrel vault cleanly above flanking transverse groin bays to prevent coplanar z-fighting
  k.vault(frigU, 0, vaultY, frigL - 0.6, frigW * 0.44, vaultH * 1.04, P.leadDome, 0, TG_SURF.metalDome, 12);
  const baySpan = frigW / 3;
  for (let i = 0; i < 3; i++) {
    k.vault(frigU, (i - 1) * baySpan, vaultY, baySpan * 0.86, frigL * 0.90, vaultH * 0.82, shade(P.leadDome, 0.94 + i * 0.02), Math.PI / 2, TG_SURF.metalDome, 10);
  }

  // 3. Tepidarium warm vaulted chamber bridging Frigidarium to Caldarium
  const tepU = -L * 0.14;
  const tepL = L * 0.11;
  const tepW = W * 0.24;
  const tepH = H * 0.54;
  k.box(tepU, 0, by, tepL, tepW, tepH, shade(brick, 0.97), TG_SURF.opusTestaceum);
  k.box(tepU, 0, by + tepH, tepL + 0.8, tepW + 0.8, 0.6, trav, TG_SURF.travertineAshlar);
  k.vault(tepU, 0, by + tepH + 0.6, tepL + 0.4, tepW, H * 0.18, P.kilnTiles[2], 0, TG_SURF.terracottaRoof, 10);

  // 4. Sun-facing Caldarium Rotunda with stepped lead dome & gilded oculus, flanked by twin bell-roofed Sudatoria
  const calR = Math.min(L * 0.105, W * 0.175);
  const calU = -L * 0.27;
  const calH = H * 0.54;
  k.cyl(calU, 0, by, calR, calH, brick, 28, undefined, TG_SURF.opusTestaceum);
  k.ring(calU, 0, by + calH - 0.8, calR + 0.6, calR + 0.6, 1.6, 0.9, trav, { seg: 28, surf: TG_SURF.travertineAshlar });
  k.steppedDome(calU, 0, by + calH, calR, H * 0.34, { stepCount: 4, domeColor: P.leadDome, oculusRadius: calR * 0.17, seg: 28 });
  for (const sv of [-1, 1]) {
    const sudR = Math.min(L * 0.055, W * 0.092);
    const sudU = -L * 0.19;
    const sudV = sv * W * 0.21;
    const sudH = H * 0.44;
    k.cyl(sudU, sudV, by, sudR, sudH, shade(brick, 0.94), 20, undefined, TG_SURF.opusTestaceum);
    k.ring(sudU, sudV, by + sudH - 0.5, sudR + 0.4, sudR + 0.4, 1.1, 0.65, trav, { seg: 20, surf: TG_SURF.travertineAshlar });
    k.bellConicalRoof(sudU, sudV, by + sudH + 0.15, sudR, H * 0.22, k.pickKilnTile(), TG_SURF.terracottaRoof, 20, P.giltBronze);
  }

  // 5. Twin Symmetrical Palaestrae (colonnaded exercise courts with backed sagging kiln-terracotta galleries)
  const palU = L * 0.02;
  const palL = L * 0.28;
  const palW = W * 0.19;
  const portH = Math.max(5.0, H * 0.26);
  for (const sv of [-1, 1]) {
    const palV = sv * W * 0.335;
    // Warm sanded palaestra exercise court bordered by travertine kerbs (avoid flat bright-lime lawn slabs)
    k.box(palU, palV, by, palL + 0.8, palW + 0.8, 0.14, trav, TG_SURF.travertineAshlar, TG_SURF.travertineAshlar);
    k.box(palU, palV, by + 0.05, palL - 0.6, palW - 0.6, 0.14, "#c6ae86", undefined, { k: SURF.paving, s: PAVING.earth, a: 1.0 });
    k.gardenBed(palU, palV - sv * (palW * 0.24), by + 0.16, palL * 0.72, palW * 0.26, { earthHeight: 0.12, density: 0.8 });
    const colV = palV + sv * (palW / 2 - 2.2);
    k.colRow(palU - palL * 0.45, colV, palU + palL * 0.45, colV, 11, by + 0.16, portH, 0.34, "ionic", marble);
    k.box(palU, colV + sv * 3.1, by + 0.16, palL, 0.85, portH, shade(brick, 0.96), TG_SURF.opusTestaceum);
    k.box(palU, colV + sv * 1.4, by + 0.16 + portH, palL + 0.3, 4.4, 0.55, trav, TG_SURF.travertineAshlar);
    k.saggingGableRoof(palU, colV + sv * 1.4, by + 0.16 + portH + 0.55, palL, 4.4, 1.45, { roofColor: k.pickKilnTile(), gableWallColor: trav, eaveOverhang: 0.35, segments: 3, antefixes: true });
    k.statue(palU - palL * 0.26, palV, by + 0.16, 3.2, P.agedBronze, false, true);
    k.statue(palU + palL * 0.26, palV, by + 0.16, 3.2, marble, false, true);
    k.cypress(palU + palL * 0.42, palV - sv * (palW * 0.26), by + 0.16, 10.5);
    k.stonePine(palU - palL * 0.42, palV - sv * (palW * 0.24), by + 0.16, 12.5);
    k.stonePine(L * 0.35, sv * W * 0.27, by, 13.0);
    k.cypress(-L * 0.36, sv * W * 0.34, by, 10.8);
  }

  return k.out;
}

// -------------------------------------------------------------------------------------------------
// 2. Iseum Campense — Temple of Isis and Serapis (a4-iseum)
// -------------------------------------------------------------------------------------------------

function buildIseumCampense(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(36, ctx.p.L);
  const W = Math.max(28, ctx.p.W);
  const H = Math.max(12, ctx.p.H);
  const y = ctx.p.y;
  const P = TG_ROMAN_PALETTE;
  const granite = "#a96e5d";
  const darkGranite = "#6a625c";
  const trav = P.travertine;
  const marble = P.carraraMarble;

  // Stepped sacred temenos stylobate in travertine & opus-sectile Carrara marble
  const baseH = 0.72;
  k.box(0, 0, y, L - 0.8, W - 0.8, baseH * 0.55, shade(trav, 0.93), TG_SURF.travertineAshlar);
  k.box(0, 0, y + baseH * 0.55, L - 1.5, W - 1.5, baseH * 0.45, marble, TG_SURF.grandAshlar, TG_SURF.opusSectileSquare);
  const by = y + baseH;

  // Flanking East & West Roman-Egyptian porticoes with painted lotus columns & sagging terracotta eaves
  const portH = H * 0.36;
  const portU0 = -L * 0.18;
  const portU1 = L * 0.32;
  const portLen = Math.max(8, portU1 - portU0);
  const portMidU = (portU0 + portU1) / 2;
  for (const sv of [-1, 1]) {
    const wallV = sv * (W / 2 - 1.7);
    const colV = sv * (W / 2 - 6.1);
    k.box(portMidU, wallV, by, portLen, 1.4, portH + 0.5, shade(granite, 0.92), TG_SURF.grandAshlar);
    k.box(portMidU, wallV, by + portH + 0.5, portLen + 0.4, 1.9, 0.4, trav, TG_SURF.travertineAshlar);
    k.colRow(portU0 + 1.2, colV, portU1 - 1.2, colV, 9, by, portH, 0.42, "egyptian", granite, P.pompeianRed);
    k.box(portMidU, colV, by + portH, portLen, 0.9, 0.65, trav, TG_SURF.grandAshlar);
    k.saggingGableRoof(portMidU, sv * (W / 2 - 3.9), by + portH + 0.55, portLen, 5.2, 1.35, { roofColor: k.pickKilnTile(), gableWallColor: trav, eaveOverhang: 0.35, segments: 3, antefixes: true });
    k.box(portMidU, colV - sv * 0.55, by + portH - 0.55, portLen * 0.86, 0.35, 0.65, sv > 0 ? P.awningSaffron : P.awningMadder, TG_SURF.linenCloth, undefined, 0, true);
    k.climbingIvy(portMidU + 4.0, sv * (W / 2 - 1.0), by + 0.1, portH * 0.72, sv > 0 ? Math.PI / 2 : -Math.PI / 2);
  }

  // Monumental battered Egyptian Pylon Gateway on the +u entrance front with flagstaffs & sun-disk lintel
  const pylU = L / 2 - 4.8;
  const pylH = H * 0.76;
  const pylW = Math.min(5.2, L * 0.08);
  const pylD = W * 0.32;
  for (const sv of [-1, 1]) {
    const pv = sv * (W * 0.25);
    k.frustum(pylU, pv, by, pylW, pylD, pylH, pylW * 0.78, pylD * 0.84, granite, TG_SURF.grandAshlar);
    k.box(pylU, pv, by + pylH, pylW * 0.84, pylD * 0.9, 0.38, P.giltBronze);
    k.box(pylU, pv, by + pylH + 0.38, pylW * 0.96, pylD * 0.98, 0.78, trav, TG_SURF.grandAshlar);
    k.cyl(pylU + pylW * 0.44, pv - sv * pylD * 0.16, by, 0.16, pylH * 1.12, P.darkTimber, 6, 0.11, TG_SURF.timberGrain, undefined, true);
    k.box(pylU + pylW * 0.5, pv - sv * pylD * 0.16, by + pylH * 0.92, 0.12, 1.35, 0.85, P.awningMadder, TG_SURF.linenCloth, undefined, 0, true);
  }
  const gateW = Math.max(4.5, W * 0.18);
  const gateH = pylH * 0.66;
  const gateAw = Math.min(gateW * 0.62, gateH * 0.68);
  k.arcade(pylU, 0, by, gateW, pylW * 0.82, gateH, 1, gateAw, gateH * 0.54, shade(trav, 0.98), Math.PI / 2, TG_SURF.grandAshlar);
  k.box(pylU, 0, by + gateH, pylW * 0.92, gateW + 1.2, 0.85, P.giltBronze);
  k.box(pylU, 0, by + gateH + 0.85, pylW * 1.04, gateW + 1.8, 0.7, trav, TG_SURF.grandAshlar);

  // Processional Dromos: authentic Egyptian red-granite obelisks, mossy Nile canals & couchant sphinxes
  k.obelisk(L * 0.22, 0, by, H * 0.84, granite);
  k.mossCushions(L * 0.22, 0, by + 0.08, 3.6, 3.6, 4, 0.34);
  for (const sv of [-1, 1]) {
    k.obelisk(L * 0.33, sv * W * 0.115, by, H * 0.54, shade(granite, 0.94));
    const bU = L * 0.22;
    const bV = sv * W * 0.225;
    k.box(bU, bV, by, L * 0.16, W * 0.11, 0.42, trav, TG_SURF.travertineAshlar);
    k.box(bU, bV, by + 0.42, L * 0.14, W * 0.09, 0.14, P.ceruleanWater);
    k.mossCushions(bU, bV - sv * W * 0.05, by + 0.45, L * 0.11, 0.7, 3, 0.3);
  }
  for (const sU of [L * 0.15, L * 0.255]) {
    for (const sv of [-1, 1]) {
      const sV = sv * W * 0.095;
      k.box(sU, sV, by, 2.8, 1.35, 0.85, trav, TG_SURF.travertineAshlar, undefined, 0, true);
      k.box(sU - 0.15, sV, by + 0.85, 1.9, 0.82, 0.78, darkGranite, undefined, undefined, 0, true);
      k.box(sU + 0.85, sV, by + 0.85, 0.75, 0.78, 0.28, darkGranite, undefined, undefined, 0, true);
      k.frustum(sU + 0.42, sV, by + 1.45, 0.78, 0.76, 0.62, 0.56, 0.58, darkGranite, undefined, 0, true);
      k.dome(sU + 0.42, sV, by + 2.05, 0.3, 0.34, darkGranite, 8, undefined, true);
    }
  }

  // Hexastyle Temple of Isis (Aedes Isidis): 6 Egyptian-order columns & flat cavetto roof (rome.json)
  const tU = -L * 0.05;
  const tL = L * 0.29;
  const tW = W * 0.44;
  const podH = Math.max(2.6, H * 0.18);
  const { topY, stairDepth } = k.steppedPodium(tU, 0, by, tL, tW, podH, {
    stoneColor: trav,
    marbleColor: marble,
    frontStairs: true,
    stairWidthFrac: 0.74,
    parotidStatues: true,
  });
  const colH = H * 0.54;
  const porchFrontU = tU + tL / 2 - stairDepth - 1.1;
  k.colRow(porchFrontU, -tW / 2 + 1.2, porchFrontU, tW / 2 - 1.2, 6, topY, colH, 0.58, "egyptian", granite, P.pompeianRed);
  for (const sv of [-1, 1]) k.col(porchFrontU - 2.8, sv * (tW / 2 - 1.2), topY, 0.58, colH, "egyptian", granite, P.pompeianRed);

  const cellaL = Math.max(5.5, tL - stairDepth - 5.6);
  const cellaU = tU - tL / 2 + cellaL / 2 + 0.5;
  k.quoinedWallBox(cellaU, 0, topY, cellaL, tW - 2.2, colH, { wallColor: shade(granite, 1.05), quoinColor: trav, dadoColor: P.pompeianOchre, surf: TG_SURF.grandAshlar, floors: 2 });
  const doorU = cellaU + cellaL / 2 + 0.16;
  k.box(doorU, 0, topY, 0.32, Math.min(4.8, tW * 0.24), colH * 0.72, P.agedBronze, undefined, undefined, 0, true);
  k.box(doorU + 0.12, 0, topY + colH * 0.72, 0.45, Math.min(5.6, tW * 0.28), 0.55, P.giltBronze, undefined, undefined, 0, true);

  // Flat Egyptian cavetto entablature, skylight lantern & four gilded corner acroteria urns
  const roofL = tL - stairDepth + 0.4;
  const roofU = tU - stairDepth / 2;
  const entY = topY + colH;
  k.box(roofU, 0, entY, roofL, tW + 0.4, 1.05, trav, TG_SURF.grandAshlar);
  k.box(roofU, 0, entY + 1.05, roofL + 0.35, tW + 0.75, 0.42, P.giltBronze);
  k.box(roofU, 0, entY + 1.47, roofL + 1.2, tW + 1.5, 0.95, shade(trav, 1.04), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  k.box(cellaU, 0, entY + 2.42, cellaL * 0.62, tW * 0.48, 1.15, marble, TG_SURF.grandAshlar);
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      k.cyl(roofU + su * (roofL * 0.48), sv * (tW * 0.48), entY + 2.42, 0.34, 1.15, P.giltBronze, 8, 0.12, undefined, undefined, true);
    }
  }

  // Semicircular Serapeum Exedra on the rear -u end (Forma Urbis Romae frr. 35m-u)
  const exR = Math.min(L * 0.21, W * 0.4);
  const exU = -(L / 2 - exR - 2.2);
  const exH = H * 0.44;
  k.ring(exU, 0, by, exR, exR, 2.0, exH, shade(granite, 0.94), { a0: Math.PI / 2, a1: Math.PI * 1.5, seg: 28, surf: TG_SURF.grandAshlar });
  k.ring(exU, 0, by + exH, exR + 0.4, exR + 0.4, 4.2, 0.75, trav, { a0: Math.PI / 2, a1: Math.PI * 1.5, seg: 28, surf: TG_SURF.travertineAshlar });
  k.ring(exU, 0, by + exH + 0.75, exR + 0.2, exR + 0.2, 3.8, 0.55, k.pickKilnTile(), { a0: Math.PI / 2, a1: Math.PI * 1.5, seg: 28, surf: TG_SURF.terracottaRoof });
  const colArcR = exR - 3.4;
  const arcCols = 9;
  for (let i = 0; i < arcCols; i++) {
    const a = Math.PI * 0.58 + (Math.PI * 0.84 * i) / Math.max(1, arcCols - 1);
    k.col(exU + Math.cos(a) * colArcR, Math.sin(a) * colArcR, by, 0.42, exH, "egyptian", marble, P.pompeianOchre);
  }
  k.cyl(exU - exR * 0.34, 0, by, exR * 0.34, 0.5, trav, 18, undefined, TG_SURF.travertineAshlar);
  k.cyl(exU - exR * 0.34, 0, by + 0.5, exR * 0.29, 0.14, P.ceruleanWater, 18);
  // Excavated marble Nile & Tiber river-god statues plus corner sacred cypresses & umbrella pines
  for (const sv of [-1, 1]) {
    k.statue(exU - exR * 0.5, sv * exR * 0.24, by, 3.0, marble, false, true);
    k.cypress(-L / 2 + 4.4, sv * (W / 2 - 4.4), by, 10.6);
    k.stonePine(-L / 2 + 6.8, sv * (W / 2 - 6.2), by, 9.6);
  }
  k.mossCushions(exU - exR * 0.34, 0, by + 0.54, exR * 0.46, exR * 0.46, 5, 0.34);

  return k.out;
}

// -------------------------------------------------------------------------------------------------
// 3. Stadium of Domitian (a4-stadium-domitian) — Modern Piazza Navona
// -------------------------------------------------------------------------------------------------

function buildStadiumOfDomitian(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(80, ctx.p.L);
  const W = Math.max(40, ctx.p.W);
  const H = Math.max(12, ctx.p.H);
  const y = ctx.p.y;
  const P = TG_ROMAN_PALETTE;
  const trav = P.travertine;
  const travWarm = P.travertineWarm;
  const marble = P.carraraMarble;
  const sand = "#e2cca0";

  // Hairpin U-plan metrics strictly bounded inside [-L/2, +L/2] x [-W/2, +W/2]
  const outerR = Math.max(18, W / 2 - 1.5);
  const sphArcR = outerR - 1.25;
  const sphU = -L / 2 + outerR + 1.5;
  const endU = L / 2 - 3.6;
  const straightL = Math.max(24, endU - sphU);
  const midU = (sphU + endU) / 2;
  const caveaD = Math.min(outerR * 0.5, 25.5);
  const arenaR = Math.max(8, outerR - caveaD);

  const plinthH = 0.55;
  const by = y + plinthH;
  const tier1H = H * 0.44;
  const tier2H = H * 0.38;
  const atticH = H * 0.11;
  const wallTopY = by + tier1H + tier2H;

  // Travertine stylobate apron & golden-sand Greek athletic track (stade, without chariot spina)
  k.box(midU, 0, y, straightL + 2.4, outerR * 2 + 1.2, plinthH, shade(trav, 0.94), TG_SURF.travertineAshlar);
  k.cyl(sphU, 0, y, outerR + 0.6, plinthH, shade(trav, 0.94), 36, undefined, TG_SURF.travertineAshlar);
  const trackEndU = endU - caveaD * 0.38;
  const trackL = Math.max(12, trackEndU - sphU);
  const trackMidU = (sphU + trackEndU) / 2;
  k.box(trackMidU, 0, y, trackL, arenaR * 2, plinthH + 0.1, sand, undefined, { k: SURF.paving, s: PAVING.earth, a: 1.0 });
  k.cyl(sphU, 0, y, arenaR, plinthH + 0.1, sand, 28, undefined, undefined, { k: SURF.paving, s: PAVING.earth, a: 1.0 });

  // --- Two-Tier Travertine Arcaded Exterior (levels: 2; Ionic lower, Corinthian upper) ---
  // 1. Semicircular northern Sphendone (-u curved end, centerline flush with straight flanks)
  const sphBays = Math.max(12, Math.min(24, Math.round((Math.PI * outerR) / 7.5)));
  k.ellipseArcadeTier(sphU, 0, by, sphArcR, sphArcR, tier1H, sphBays, 2.6, trav, { a0: Math.PI / 2, a1: Math.PI * 1.5, archW: 0.58, archH: 0.52, order: "ionic", colColor: shade(trav, 1.03), surf: TG_SURF.travertineAshlar });
  k.ellipseArcadeTier(sphU, 0, by + tier1H, sphArcR, sphArcR, tier2H, sphBays, 2.4, shade(trav, 1.02), { a0: Math.PI / 2, a1: Math.PI * 1.5, archW: 0.56, archH: 0.5, order: "corinthian", colColor: marble, statuesInArches: true, surf: TG_SURF.travertineAshlar });
  k.ring(sphU, 0, wallTopY, outerR + 0.2, outerR + 0.2, 2.6, atticH, travWarm, { a0: Math.PI / 2, a1: Math.PI * 1.5, seg: Math.max(24, sphBays), surf: makeFacadeSurf(FACADE.tower, atticH, wallTopY, 7.2, false) });
  k.ring(sphU, 0, wallTopY + atticH, outerR + 0.55, outerR + 0.55, 3.2, 0.65, shade(trav, 1.05), { a0: Math.PI / 2, a1: Math.PI * 1.5, seg: Math.max(24, sphBays), surf: TG_SURF.travertineAshlar });

  // 2. Long Straight Arcaded Flanks with Engaged Columns, Upper-Arch Statues & Lateral Entrances
  const nSideBays = Math.max(14, Math.min(34, Math.round(straightL / 7.2)));
  const sideBayW = straightL / Math.max(1, nSideBays);
  const t1Aw = Math.min(sideBayW * 0.58, tier1H * 0.65);
  const t2Aw = Math.min(sideBayW * 0.56, tier2H * 0.65);
  for (const sv of [-1, 1]) {
    const faceV = sv * (outerR - 1.25);
    const colV = sv * (outerR + 0.15);
    k.arcade(midU, faceV, by, straightL, 2.6, tier1H * 0.9, nSideBays, t1Aw, tier1H * 0.5, trav, 0, TG_SURF.travertineAshlar);
    k.box(midU, faceV, by + tier1H * 0.9, straightL + 0.6, 3.3, tier1H * 0.1, shade(trav, 1.05), TG_SURF.travertineAshlar);
    k.colRow(sphU + 0.4, colV, endU - 0.4, colV, nSideBays + 1, by + 0.2, tier1H * 0.88, 0.44, "ionic", shade(trav, 1.03));

    k.arcade(midU, faceV, by + tier1H, straightL, 2.4, tier2H * 0.9, nSideBays, t2Aw, tier2H * 0.48, shade(trav, 1.02), 0, TG_SURF.travertineAshlar);
    k.box(midU, faceV, by + tier1H + tier2H * 0.9, straightL + 0.8, 3.2, tier2H * 0.1, shade(trav, 1.06), TG_SURF.travertineAshlar);
    k.colRow(sphU + 0.4, colV, endU - 0.4, colV, nSideBays + 1, by + tier1H + 0.2, tier2H * 0.88, 0.4, "corinthian", marble);

    k.box(midU, faceV, wallTopY, straightL + 0.4, 2.5, atticH, travWarm, makeFacadeSurf(FACADE.tower, atticH, wallTopY, sideBayW, false));
    k.box(midU, faceV, wallTopY + atticH, straightL + 1.0, 3.2, 0.65, shade(trav, 1.06), TG_SURF.travertineAshlar);
    for (let i = 1; i < nSideBays; i += 3) {
      k.statue(sphU + (i + 0.5) * sideBayW, faceV, by + tier1H + 0.35, 2.6, marble, false, false);
    }

    // Archaeological mid-flank marble entrance loggia
    const logV = sv * (outerR - 0.3);
    k.box(midU, logV, by, 14.5, 2.1, tier1H + tier2H * 0.55, marble, TG_SURF.grandAshlar);
    k.colRow(midU - 5.8, sv * (outerR + 0.45), midU + 5.8, sv * (outerR + 0.45), 4, by, tier1H * 0.92, 0.46, "corinthian", marble);
    k.statue(midU, logV, by + tier1H + tier2H * 0.55, 3.2, P.giltBronze, false, false);
  }

  // 3. Straight Southern Entrance Facade (+u end) with Central Triumphal Portico & Gilt Quadriga
  const endSpan = outerR * 2;
  const endBays = Math.max(8, Math.min(18, Math.round(endSpan / 7.2)));
  const endBayW = endSpan / Math.max(1, endBays);
  k.arcade(endU, 0, by, endSpan, 2.8, tier1H * 0.9, endBays, Math.min(endBayW * 0.58, tier1H * 0.65), tier1H * 0.5, trav, Math.PI / 2, TG_SURF.travertineAshlar);
  k.box(endU, 0, by + tier1H * 0.9, 3.4, endSpan + 0.8, tier1H * 0.1, shade(trav, 1.05), TG_SURF.travertineAshlar);
  k.arcade(endU, 0, by + tier1H, endSpan, 2.5, tier2H * 0.9, endBays, Math.min(endBayW * 0.56, tier2H * 0.65), tier2H * 0.48, shade(trav, 1.02), Math.PI / 2, TG_SURF.travertineAshlar);
  k.box(endU, 0, wallTopY, 2.7, endSpan + 0.6, atticH, travWarm, TG_SURF.travertineAshlar);
  k.box(endU, 0, wallTopY + atticH, 3.3, endSpan + 1.2, 0.65, shade(trav, 1.06), TG_SURF.travertineAshlar);
  const portU = endU + 0.4;
  k.colRow(portU + 1.6, -7.8, portU + 1.6, 7.8, 4, by, tier1H + tier2H * 0.45, 0.58, "corinthian", marble);
  const portApexY = k.pedimentedRoof(portU - 0.6, 0, by + tier1H + tier2H * 0.45, 4.6, 17.6, 1.6, { marbleColor: marble, friezeColor: P.gialloAntico, roofColor: k.pickKilnTile(), pitch: 0.16, acroteria: true });
  k.quadriga(portU + 0.6, 0, portApexY - 0.2, 4.0, 0, P.giltBronze);

  // --- Stepped Marble Cavea Seating Bowls & Crowning Terracotta Porticus in Summa Cavea ---
  const podiumH = 2.6;
  const caveaTopH = tier1H + tier2H * 0.78;
  const seatSteps = 6;
  const stepD = Math.max(0.8, (caveaD - 2.8) / seatSteps);
  for (let i = 0; i < seatSteps; i++) {
    const t = i / Math.max(1, seatSteps - 1);
    const sh = podiumH + (caveaTopH - podiumH) * (1 - t);
    const seatC = shade(marble, i === 2 ? 0.9 : 0.99 - t * 0.05);
    const rOut = outerR - 2.6 - i * stepD;
    k.ring(sphU, 0, by, rOut, rOut, stepD + 0.35, sh, seatC, { a0: Math.PI / 2, a1: Math.PI * 1.5, seg: 30, surf: TG_SURF.travertineAshlar });
    for (const sv of [-1, 1]) k.box(midU, sv * (rOut - stepD / 2), by, straightL - 2.6, stepD + 0.35, sh, seatC, TG_SURF.travertineAshlar);
  }
  k.ring(sphU, 0, by, arenaR + 1.1, arenaR + 1.1, 1.1, podiumH, shade(marble, 0.93), { a0: Math.PI / 2, a1: Math.PI * 1.5, seg: 32, surf: TG_SURF.grandAshlar });
  for (const sv of [-1, 1]) k.box(trackMidU, sv * (arenaR + 0.55), by, trackL, 1.1, podiumH, shade(marble, 0.93), TG_SURF.grandAshlar);
  k.box(trackEndU + 0.7, 0, by, 1.4, arenaR * 2 + 2.2, podiumH, shade(marble, 0.93), TG_SURF.grandAshlar);

  // Crowning Corinthian Porticus in Summa Cavea (straight flanks + curved sphendone) & linen velarium
  const galleryY = by + caveaTopH;
  const galColH = Math.max(3.6, H * 0.18);
  const galRoofW = 5.4;
  for (const sv of [-1, 1]) {
    k.colRow(sphU + 2.0, sv * (outerR - 6.8), endU - 2.0, sv * (outerR - 6.8), 24, galleryY, galColH, 0.32, "corinthian", marble);
    k.saggingGableRoof(midU, sv * (outerR - 4.4), galleryY + galColH, straightL - 3.0, galRoofW, 1.45, { roofColor: k.pickKilnTile(), gableWallColor: trav, eaveOverhang: 0.35, segments: 4, antefixes: true });
    k.box(midU, sv * (outerR - 9.2), galleryY + galColH - 0.25, straightL - 10.0, 4.4, 0.24, P.awningLinen, TG_SURF.linenCloth, undefined, 0, true);
  }
  const sphGalCols = 16;
  const sphGalR = outerR - 6.8;
  for (let i = 0; i < sphGalCols; i++) {
    const ang = Math.PI * 0.54 + (Math.PI * 0.92 * i) / Math.max(1, sphGalCols - 1);
    k.col(sphU + Math.cos(ang) * sphGalR, Math.sin(ang) * sphGalR, galleryY, 0.32, galColH, "corinthian", marble);
  }
  k.ring(sphU, 0, galleryY + galColH, outerR - 1.8, outerR - 1.8, galRoofW, 1.25, k.pickKilnTile(), { a0: Math.PI / 2, a1: Math.PI * 1.5, seg: 30, surf: TG_SURF.terracottaRoof });
  k.ring(sphU, 0, galleryY + galColH - 0.25, outerR - 7.0, outerR - 7.0, 4.2, 0.24, P.awningLinen, { a0: Math.PI / 2, a1: Math.PI * 1.5, seg: 28, surf: TG_SURF.linenCloth, detail: true });

  // Imperial Pulvinar Box & Authentic Greek Athletic Track Markers (balbis start sill, kampteres, prize tripod)
  const pulvV = -(arenaR + 3.4);
  k.box(midU, pulvV, by + podiumH, 16.0, 5.2, 4.8, marble, TG_SURF.grandAshlar);
  k.colRow(midU - 6.4, pulvV + 2.2, midU + 6.4, pulvV + 2.2, 4, by + podiumH, 4.4, 0.38, "corinthian", marble);
  k.box(midU, pulvV + 2.5, by + podiumH + 0.1, 14.5, 0.35, 1.1, P.porphyry, TG_SURF.linenCloth, undefined, 0, true);
  k.saggingGableRoof(midU, pulvV, by + podiumH + 4.8, 16.4, 5.8, 1.5, { roofColor: P.kilnTiles[1], gableWallColor: marble, eaveOverhang: 0.35 });

  const balbisU = trackEndU - 14.0;
  k.box(balbisU, 0, by + 0.1, 1.4, arenaR * 1.42, 0.22, marble, TG_SURF.marblePaving, undefined, 0, true);
  for (const kampU of [sphU + 4.0, balbisU - 4.0]) {
    k.cyl(kampU, 0, by + 0.1, 0.72, 0.55, marble, 10, undefined, TG_SURF.grandAshlar, undefined, true);
    k.cyl(kampU, 0, by + 0.65, 0.34, 3.2, shade(marble, 1.03), 10, 0.24, undefined, undefined, true);
    k.dome(kampU, 0, by + 3.85, 0.3, 0.38, P.giltBronze, 8, undefined, true);
  }
  k.box(midU, -arenaR * 0.72, by + 0.1, 2.4, 1.3, 1.15, marble, TG_SURF.grandAshlar, undefined, 0, true);
  k.cyl(midU, -arenaR * 0.72, by + 1.25, 0.38, 0.75, P.giltBronze, 8, 0.18, undefined, undefined, true);

  // Cozy Tiny Glade pocket gardens in the two outer spandrel corners beyond the curving sphendone
  for (const sv of [-1, 1]) {
    const gU = -L / 2 + 8.5;
    const gV = sv * (W / 2 - 8.5);
    k.stonePine(gU, gV, y, 13.5);
    k.cypress(gU + 5.8, sv * (W / 2 - 5.6), y, 10.5);
    k.mossCushions(gU + 1.5, gV - sv * 1.5, y + 0.08, 4.5, 4.5, 4, 0.42);
    k.climbingIvy(sphU - outerR * 0.68, sv * (outerR * 0.68), by + 0.1, tier1H * 0.75, sv > 0 ? Math.PI * 0.75 : -Math.PI * 0.75);
    k.mossCushions(midU, sv * (arenaR + 1.0), by + 0.15, 24.0, 0.8, 5, 0.36);
  }

  return k.out;
}

// -------------------------------------------------------------------------------------------------
// Exported Shard Registry Payload
// -------------------------------------------------------------------------------------------------

export const MONUMENT_SHARD_M44: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a4-baths-nero",
      title: "Baths of Nero and Alexander Severus",
      latinName: "Thermae Neronianae et Alexandrinae",
      category: "monument",
      culture: "roman",
      eraSpan: [62, 1600],
      landmarkIds: ["a4-baths-nero"],
      dimensionsM: [190, 120, 24],
      materials: [
        "Opus testaceum fired brick",
        "Tivoli travertine ashlar",
        "Egyptian red granite monoliths",
        "Carrara marble & giallo antico",
        "Lead-sheathed concrete vaults & 6-swatch kiln terracotta",
      ],
      tinyGladeDetails: [
        "Triple cross-vaulted frigidarium with clerestory thermal arcades & colossal granite columns",
        "Sun-facing stepped-dome caldarium rotunda flanked by bell-roofed sudatoria",
        "Open-air cerulean natatio with mossy marble coping & Corinthian screen",
        "Symmetrical colonnaded palaestrae under sagging 6-swatch kiln terracotta roofs with antefixes",
        "Quoined corner library pavilions, semicircular exedrae, climbing ivy & Mediterranean stone pines",
      ],
      historicalSources: [
        "Suetonius, Nero 12.3; Tacitus, Annales 14.47 (dedication AD 62)",
        "Martial, Epigrammata 7.34 ('Quid Nerone peius? Quid thermis melius Neronianis?')",
        "Historia Augusta, Severus Alexander 25.3-4 (AD 227 rebuilding & Aqua Alexandrina)",
        "Andrea Palladio, RIBA drawings of the symmetric axial Thermae Neronianae-Alexandrinae",
        "Platner-Ashby (1929), pp. 531-532; LTUR V (1999), s.v. Thermae Neronianae; Claridge, Rome (2010)",
      ],
      districtTag: "Campus Martius",
      audit: {
        passed: true,
        auditedBy: "critic-c08",
        vertexCount: 36426,
        triangleCount: 17540,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Added dimension floors, continuous full-width propylon entablature capping all 6 columns, quoined Frigidarium walls, and supporting brick back walls & entablature beams beneath both palaestra terracotta roofs.",
      },
    },
    build: buildBathsOfNero,
  },
  {
    meta: {
      id: "monument:rome:a4-iseum",
      title: "Iseum Campense (Temple of Isis and Serapis)",
      latinName: "Iseum et Serapeum in Campo Martio",
      category: "monument",
      culture: "roman",
      eraSpan: [-43, 1100],
      landmarkIds: ["a4-iseum"],
      dimensionsM: [70, 50, 18],
      materials: [
        "Aswan rose granite",
        "Egyptian grey granodiorite",
        "Tivoli travertine & opus-sectile Carrara marble",
        "Gilded bronze & 6-swatch kiln terracotta portico tiles",
      ],
      tinyGladeDetails: [
        "Battered twin-tower Egyptian pylon gateway with gilded torus, flagstaffs & festival banners",
        "Processional dromos lined with real-scale granite obelisks, four couchant sphinxes & mossy Nile basins",
        "Hexastyle Temple of Isis on stepped podium with 6 painted Egyptian-order columns & flat cavetto roof",
        "Semicircular Serapeum hemicycle colonnade with Nile & Tiber river-god fountain statues",
        "Flanking porticoes with sagging terracotta eaves, climbing Hedera ivy & sacred cypresses",
      ],
      historicalSources: [
        "Cassius Dio, Historia Romana 47.15.4 (43 BC decree) & 66.24.2 (Domitianic reconstruction post-AD 80)",
        "Forma Urbis Romae (Severan Marble Plan) frr. 35m-u; Lanciani FUR pl. XV & XXI",
        "Platner-Ashby (1929), pp. 283-286; LTUR III (1996), s.v. Iseum et Serapeum in Campo Martio",
        "K. Lembke (1994), Das Iseum Campense in Rom (excavated obelisks & Nile/Tiber sculptures)",
      ],
      districtTag: "Campus Martius",
      audit: {
        passed: true,
        auditedBy: "critic-c08",
        vertexCount: 14196,
        triangleCount: 6856,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Resolved dromos sphinx/side-obelisk plinth overlap, widened Serapeum hemicycle entablature and roof rings to fully cap the 9 curved Egyptian columns, and added safe dimension guards.",
      },
    },
    build: buildIseumCampense,
  },
  {
    meta: {
      id: "monument:rome:a4-stadium-domitian",
      title: "Stadium of Domitian",
      latinName: "Stadium Domitiani",
      category: "monument",
      culture: "roman",
      eraSpan: [86, 1450],
      landmarkIds: ["a4-stadium-domitian"],
      dimensionsM: [275, 106, 25],
      materials: [
        "Tivoli travertine ashlar",
        "Carrara marble seating & Corinthian capitals",
        "Golden athletic arena sand & 6-swatch kiln terracotta",
        "Gilded bronze quadriga & woven linen velarium",
      ],
      tinyGladeDetails: [
        "Two-tier travertine hairpin arcades with Ionic lower & Corinthian upper engaged columns",
        "Semicircular northern sphendone with marble athlete statues in alternating upper arches",
        "Straight southern entrance facade with pedimented Corinthian portico & gilt triumphal quadriga",
        "Stepped Carrara marble cavea crowned by sagging kiln-terracotta porticus in summa cavea & velarium",
        "Authentic Greek athletic track with marble balbis start sill, kampteres pillars, imperial pulvinar & corner pines",
      ],
      historicalSources: [
        "Suetonius, Domitianus 5 (inaugurated AD 86 for the Certamen Capitolinum)",
        "Historia Augusta, Severus Alexander 24.3; Ammianus Marcellinus 16.10.14",
        "Platner-Ashby (1929), pp. 495-496; LTUR IV (1999), s.v. Stadium Domitiani (P. Virgili)",
        "A. M. Colini (1943), Stadium Domitiani; Claridge, Rome (2010), pp. 240-242 (Piazza Navona footprint)",
      ],
      districtTag: "Campus Martius",
      audit: {
        passed: true,
        auditedBy: "critic-c08",
        vertexCount: 81374,
        triangleCount: 37772,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Eliminated 1.3m radial seam jump between curved sphendone and straight flank arcades (sphArcR = outerR - 1.25), added 16 curved Corinthian gallery columns supporting the sphendone porticus roof, and verified Piazza Navona track proportions.",
      },
    },
    build: buildStadiumOfDomitian,
  },
];
