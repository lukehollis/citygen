// Tiny Glade Bespoke Rome Monument Shard `m32`
// Oppian Hill Imperial Palatial & Thermal Complex:
//   1. Domus Aurea (Nero's Golden House, the Esquiline / Oppian Wing) — `a3-domus-aurea`
//   2. Baths of Titus (Thermae Titi)                                  — `a3-baths-titus`
//   3. Baths of Trajan (Thermae Traiani)                              — `a3-baths-trajan`

import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { TG_ROMAN_PALETTE, TG_SURF, TgCityKit, makeFacadeSurf } from "@/art-db/kit/tgCityKit";
import { FACADE, mix, shade, type Solid } from "@/worlds/cities/engine/solids";

// --- Shared Roman Imperial Thermal & Palatial Helpers -----------------------------------------------

const P = TG_ROMAN_PALETTE;
const S = TG_SURF;

/** Clamped arcade helper guaranteeing valid positive arch spans and zero degenerate triangulations. */
function safeArcade(
  k: TgCityKit, u: number, v: number, y: number, w: number, d: number, h: number,
  bays: number, color: string, turn = 0, surf = S.opusTestaceum
): void {
  const n = Math.max(1, Math.round(bays));
  const aw = Math.max(0.55, Math.min((w / n) * 0.62, h * 0.58));
  const ah = Math.max(0.4, Math.min(h * 0.54, h - aw * 0.52 - 0.35));
  k.arcade(u, v, y, w, d, h, n, aw, ah, color, turn, surf);
}

/**
 * Imperial triple-groin-vaulted Frigidarium oriented transversely (wide along `v`, deep along `u`),
 * with travertine-quoined exterior buttresses, thermal clerestory arcades, and intersecting concrete vaults.
 */
function buildImperialFrigidarium(
  k: TgCityKit, cu: number, cv: number, baseY: number, depthU: number, spanV: number,
  totalH: number, brickC: string, marbleC: string, travC: string
): void {
  const wallH = totalH * 0.72;
  const vaultH = Math.max(2.4, totalH - wallH);
  const bays = 3;
  const bayV = spanV / bays;
  const leadVault = mix(P.leadDome, brickC, 0.38);

  k.box(cu, cv, baseY, depthU + 0.8, spanV + 0.8, 0.8, travC, S.grandAshlar);
  k.box(cu, cv, baseY + 0.8, depthU, spanV, wallH - 0.8, brickC,
    makeFacadeSurf(FACADE.temple, Math.max(4.0, (wallH - 0.8) / 2), baseY + 0.8, Math.max(4.5, bayV * 0.45), true));
  k.box(cu, cv, baseY + wallH * 0.5, depthU + 0.5, spanV + 0.5, 0.42, travC, S.travertineAshlar);
  k.box(cu, cv, baseY + wallH - 0.7, depthU + 1.0, spanV + 1.0, 0.7, marbleC, S.grandAshlar);

  const clereH = Math.max(2.6, wallH * 0.34);
  for (const su of [-1, 1]) {
    safeArcade(k, cu + su * (depthU / 2 - 0.3), cv, baseY + wallH * 0.55, spanV * 0.88, 0.85, clereH, bays * 2, shade(travC, 0.96), Math.PI / 2, S.travertineAshlar);
  }
  const pierD = Math.min(2.4, depthU * 0.12);
  const pierW = Math.min(2.6, bayV * 0.18);
  for (let i = 0; i <= bays; i++) {
    const pv = cv - spanV / 2 + i * bayV;
    for (const su of [-1, 1]) {
      const pu = cu + su * (depthU / 2 + pierD * 0.42);
      k.box(pu, pv, baseY, pierD, pierW, wallH + vaultH * 0.32, shade(brickC, 0.94), S.opusTestaceum);
      k.box(pu, pv, baseY + wallH + vaultH * 0.32, pierD + 0.35, pierW + 0.35, 0.42, marbleC, S.travertineAshlar, undefined, 0, true);
    }
  }
  k.vault(cu, cv, baseY + wallH, spanV, depthU * 0.94, vaultH * 0.96, leadVault, Math.PI / 2, S.metalDome, 12);
  for (let i = 0; i < bays; i++) {
    k.vault(cu, cv - spanV / 2 + (i + 0.5) * bayV, baseY + wallH, depthU + 0.55, bayV * 0.82, vaultH, shade(leadVault, 1.03), 0, S.metalDome, 10);
  }
}

/** Symmetrical colonnaded palaestra court under sagging 6-swatch terracotta kiln roofs with antefixes. */
function buildPalaestraCourt(
  k: TgCityKit, cu: number, cv: number, baseY: number, courtL: number, courtW: number,
  porticoH: number, outSideV: -1 | 1, brickC: string, marbleC: string
): void {
  const walkW = Math.max(2.4, Math.min(courtL, courtW) * 0.21);
  const colH = porticoH * 0.72;
  const colR = Math.max(0.24, Math.min(0.42, colH * 0.065));
  const roofH = Math.max(1.1, walkW * 0.34);

  k.box(cu, cv, baseY, courtL, courtW, 0.22, P.travertineWarm, S.travertineAshlar);
  k.box(cu, cv, baseY + 0.22, Math.max(2, courtL - walkW * 1.9), Math.max(2, courtW - walkW * 1.9), 0.08, "#dcc89c");

  const outV = cv + outSideV * (courtW / 2 - walkW / 2);
  k.box(cu, cv + outSideV * (courtW / 2 - 0.55), baseY, courtL, 1.0, porticoH, brickC, S.opusTestaceum);
  k.colRow(cu - courtL / 2 + walkW, cv + outSideV * (courtW / 2 - walkW + 0.55), cu + courtL / 2 - walkW, cv + outSideV * (courtW / 2 - walkW + 0.55), Math.max(4, Math.round(courtL / 4.2)), baseY + 0.22, colH, colR, "corinthian", marbleC);
  k.box(cu, outV, baseY + 0.22 + colH, courtL, walkW, porticoH - colH - 0.22, marbleC, S.travertineAshlar);
  k.saggingGableRoof(cu, outV, baseY + porticoH, courtL - 0.7, walkW - 0.35, roofH, { roofColor: k.pickKilnTile(), gableWallColor: P.limewashCream, eaveOverhang: 0.32, antefixes: true });

  for (const su of [-1, 1]) {
    const armU = cu + su * (courtL / 2 - walkW / 2);
    const armColU = cu + su * (courtL / 2 - walkW + 0.55);
    const armLen = Math.max(4, courtW - walkW);
    const armCenterV = cv - outSideV * (walkW * 0.5);
    k.box(cu + su * (courtL / 2 - 0.55), armCenterV, baseY, 1.0, armLen, porticoH, shade(brickC, 0.97), S.opusTestaceum);
    k.colRow(armColU, armCenterV - armLen / 2 + 1.0, armColU, armCenterV + armLen / 2 - 1.0, Math.max(3, Math.round(armLen / 4.2)), baseY + 0.22, colH, colR, "corinthian", marbleC);
    k.box(armU, armCenterV, baseY + 0.22 + colH, walkW, armLen, porticoH - colH - 0.22, marbleC, S.travertineAshlar);
    k.saggingGableRoof(armU, armCenterV, baseY + porticoH, armLen - 0.7, walkW - 0.35, roofH, { roofColor: k.pickKilnTile(), gableWallColor: P.limewashCream, turn: Math.PI / 2, eaveOverhang: 0.32, antefixes: true });
  }
}

// --- 1. Domus Aurea (Nero's Golden House, Esquiline / Oppian Wing) ----------------------------------

function buildDomusAurea(ctx: MonumentBuildCtx): Solid[] {
  const { p } = ctx;
  const L = Math.max(48, p.L), W = Math.max(26, p.W), H = Math.max(10, p.H), y = p.y;
  const k = new TgCityKit(p, ctx.rng);
  const brick = mix(P.opusBrick, ctx.brick, 0.5);
  const podH = Math.min(2.6, H * 0.16), baseY = y + podH, storyH = Math.max(7.2, H - podH), balV = W * 0.475;

  // 1. Stepped Oppian terrace podium, balustrade & ceremonial south stairs overlooking Stagnum Neronis (+v)
  k.box(0, 0, y, L - 0.4, W - 0.4, podH * 0.42, shade(P.travertine, 0.93), S.rusticAshlar);
  k.box(0, 0, y + podH * 0.42, L - 1.0, W - 1.0, podH * 0.58, P.travertine, S.grandAshlar, S.opusSectileSquare);
  const stairW = Math.min(24, L * 0.11);
  for (const su of [-1, 1]) {
    const segL = L * 0.48 - stairW * 0.55;
    k.box(su * (stairW * 0.55 + segL / 2), balV, baseY, segL, 0.65, 1.05, P.carraraMarble, S.travertineAshlar);
  }
  const nSteps = Math.max(5, Math.min(10, Math.round(podH / 0.3)));
  for (let i = 0; i < nSteps; i++) {
    const run = Math.min(3.8, W * 0.055) * (1 - i / nSteps);
    k.box(0, W * 0.488 - run / 2, y, stairW, run, (podH * (i + 1)) / nSteps, shade(P.carraraMarble, 0.98), undefined, S.marblePaving);
  }

  // 2. North Cryptoporticus Backing Gallery (-v hillside wall)
  const cryptoD = W * 0.13;
  const cryptoV = -W * 0.405;
  k.quoinedWallBox(0, cryptoV, baseY, L * 0.94, cryptoD, storyH * 0.78, { wallColor: mix(brick, P.limewashApricot, 0.45), quoinColor: P.travertine, dadoColor: P.pompeianRed, floors: 2 });
  k.box(0, cryptoV, baseY + storyH * 0.78, L * 0.945, cryptoD + 0.5, 0.45, P.carraraMarble, S.grandAshlar);
  k.vault(0, cryptoV, baseY + storyH * 0.78 + 0.45, L * 0.93, cryptoD * 0.82, Math.min(2.2, storyH * 0.16), shade(brick, 0.96), 0, S.opusTestaceum, 10);

  // 3. West Wing: Peristyle Palace, Sala della Volta Dorata & South Colonnaded Porticus
  const westU = -L * 0.305;
  const westL = L * 0.335;
  const westWingD = Math.min(W * 0.15, westL * 0.22);
  const westCourtV = W * 0.04;
  const westCourtD = W * 0.42;
  const westBackV = westCourtV - westCourtD / 2 - westWingD / 2;
  const westFrontV = westCourtV + westCourtD / 2 + westWingD * 0.42;
  const portH = storyH * 0.88;

  k.quoinedWallBox(westU, westBackV, baseY, westL, westWingD, storyH * 0.86, { wallColor: P.limewashCream, quoinColor: P.travertine, dadoColor: P.pompeianRed, floors: 2 });
  k.saggingGableRoof(westU, westBackV, baseY + storyH * 0.86, westL - 0.8, westWingD - 0.3, Math.min(2.4, westWingD * 0.18), { roofColor: k.pickKilnTile(), gableWallColor: P.limewashCream, eaveOverhang: 0.35, antefixes: true });

  // Sala della Volta Dorata (Hall of the Gilded Vault) rising at north axis of the West Wing
  const goldL = westL * 0.28;
  const goldD = westWingD * 1.25;
  k.quoinedWallBox(westU, westBackV - 0.35, baseY, goldL, goldD, storyH * 1.02, { wallColor: P.limewashApricot, quoinColor: P.carraraMarble, dadoColor: P.pompeianRed, floors: 2 });
  k.box(westU, westBackV - 0.35, baseY + storyH * 1.02, goldL + 0.7, goldD + 0.7, 0.48, P.giltBronze, S.grandAshlar);
  k.vault(westU, westBackV - 0.35, baseY + storyH * 1.02 + 0.48, goldL, goldD * 0.92, Math.min(3.2, storyH * 0.24), mix(P.giltBronze, brick, 0.48), 0, S.metalDome, 12);

  for (const su of [-1, 1]) {
    const flankU = westU + su * (westL / 2 - westWingD * 0.45);
    k.quoinedWallBox(flankU, westCourtV, baseY, westWingD * 0.9, westCourtD, storyH * 0.84, { wallColor: P.limewashCream, quoinColor: P.travertine, dadoColor: P.pompeianRed, floors: 2 });
    k.saggingGableRoof(flankU, westCourtV, baseY + storyH * 0.84, westCourtD - 0.8, westWingD * 0.82, Math.min(2.1, westWingD * 0.16), { roofColor: k.pickKilnTile(), gableWallColor: P.limewashCream, turn: Math.PI / 2, eaveOverhang: 0.32 });
  }

  // West Peristyle Garden, Corinthian Colonnade with Pompeian Red Shafts & Cerulean Euripus Pool
  const periL = Math.max(6, westL - westWingD * 2.0);
  const periD = Math.max(6, westCourtD - 2.4);
  k.gardenBed(westU, westCourtV, baseY + 0.06, periL, periD, { earthHeight: 0.14, density: 0.85 });
  k.box(westU, westCourtV, baseY + 0.12, periL * 0.52, periD * 0.32, 0.42, P.carraraMarble, S.marblePaving);
  k.box(westU, westCourtV, baseY + 0.48, periL * 0.47, periD * 0.25, 0.12, P.ceruleanWater);
  k.statue(westU, westCourtV, baseY + 0.56, Math.min(3.0, storyH * 0.26), P.giltBronze, false, true);
  k.mossCushions(westU, westCourtV, baseY + 0.54, periL * 0.46, periD * 0.28, 6, 0.42);
  for (const sv of [-1, 1]) {
    k.colRow(westU - periL / 2 + 1.2, westCourtV + sv * (periD / 2 - 1.0), westU + periL / 2 - 1.2, westCourtV + sv * (periD / 2 - 1.0), Math.max(5, Math.round(periL / 4.8)), baseY + 0.18, storyH * 0.46, 0.3, "corinthian", P.carraraMarble, P.pompeianRed);
  }
  for (const su of [-1, 1]) {
    k.cypress(westU + su * periL * 0.36, westCourtV - periD * 0.24, baseY + 0.2, Math.min(7.8, storyH * 0.64));
    k.cypress(westU + su * periL * 0.36, westCourtV + periD * 0.24, baseY + 0.2, Math.min(7.2, storyH * 0.58));
  }

  // Shared South Double-Tiered Colonnaded Porticus for both West and East wings (+v)
  for (const portU of [westU, L * 0.305]) {
    k.colRow(portU - westL / 2 + 1.4, westFrontV + westWingD * 0.36, portU + westL / 2 - 1.4, westFrontV + westWingD * 0.36, Math.max(8, Math.round(westL / 5.0)), baseY, portH * 0.56, 0.38, "corinthian", P.carraraMarble, P.pompeianRed);
    k.box(portU, westFrontV, baseY + portH * 0.56, westL, westWingD * 0.84, 0.52, P.giltBronze, S.grandAshlar);
    k.quoinedWallBox(portU, westFrontV - westWingD * 0.08, baseY + portH * 0.56 + 0.52, westL, westWingD * 0.66, portH * 0.44 - 0.52, { wallColor: P.limewashCream, quoinColor: P.carraraMarble, floors: 1 });
    k.box(portU, westFrontV, baseY + portH, westL + 0.5, westWingD * 0.88, 0.5, P.carraraMarble, S.grandAshlar, S.marblePaving);
  }

  // 4. Iconic Central Five-Sided (Pentagonal) Recessed Garden Court (Ball 2003, Lanciani FUR Tav. 29)
  const pentNorthV = -W * 0.23;
  const pentNorthL = L * 0.12;
  k.quoinedWallBox(0, pentNorthV - W * 0.04, baseY, pentNorthL, W * 0.12, storyH * 0.96, { wallColor: P.limewashCream, quoinColor: P.carraraMarble, dadoColor: P.pompeianRed, floors: 2 });
  k.colRow(-pentNorthL * 0.42, pentNorthV + W * 0.04, pentNorthL * 0.42, pentNorthV + W * 0.04, 6, baseY, storyH * 0.62, 0.38, "corinthian", P.gialloAntico);
  // Pediment oriented to face +v south into the Pentagonal Court (turn = PI/2), covering wall & hexastyle pronaos
  k.pedimentedRoof(0, pentNorthV - W * 0.025, baseY + storyH * 0.96, W * 0.17, pentNorthL, Math.min(1.6, storyH * 0.13), { marbleColor: P.carraraMarble, friezeColor: P.giltBronze, roofColor: k.pickKilnTile(), pitch: 0.15, acroteria: true, apexQuadriga: true, turn: Math.PI / 2 });
  k.statue(0, pentNorthV + W * 0.075, baseY + 0.15, Math.min(3.6, storyH * 0.3), P.giltBronze, false, true);

  // Oblique diagonal flanking wings joining the recessed north pavilion seamlessly to the south porticus
  const obDu = L * 0.0775;
  const obDv = westFrontV - pentNorthV;
  const obLen = Math.hypot(obDu, obDv);
  const obAngle = Math.atan2(obDv, obDu);
  const obV = (pentNorthV + westFrontV) / 2;
  for (const su of [-1, 1]) {
    const obU = su * L * 0.09875;
    const turn = su > 0 ? obAngle : -obAngle;
    k.quoinedWallBox(obU, obV, baseY, obLen * 0.92, Math.min(7.4, W * 0.092), storyH * 0.84, { wallColor: P.limewashApricot, quoinColor: P.travertine, dadoColor: P.pompeianRed, floors: 2, turn });
    k.box(obU, obV, baseY + storyH * 0.84, obLen * 0.94, Math.min(8.0, W * 0.102), 0.46, P.carraraMarble, S.grandAshlar, S.marblePaving, turn);
  }

  k.gardenBed(0, W * 0.14, baseY + 0.06, L * 0.14, W * 0.44, { earthHeight: 0.14, density: 0.85 });
  const fR = Math.min(L * 0.032, W * 0.095);
  k.cyl(0, W * 0.16, baseY + 0.18, fR, 0.72, P.carraraMarble, 8, undefined, S.grandAshlar);
  k.cyl(0, W * 0.16, baseY + 0.76, fR * 0.84, 0.18, P.ceruleanWater, 8);
  k.cyl(0, W * 0.16, baseY + 0.92, fR * 0.16, Math.min(2.6, storyH * 0.22), P.giltBronze, 8, fR * 0.05, undefined, undefined, true);
  k.mossCushions(0, W * 0.16, baseY + 0.86, fR * 1.4, fR * 1.4, 5, 0.38);
  for (const su of [-1, 1]) {
    k.stonePine(su * L * 0.055, W * 0.25, baseY + 0.18, Math.min(9.2, W * 0.13));
    k.cypress(su * L * 0.042, W * 0.03, baseY + 0.18, Math.min(8.2, storyH * 0.68));
  }

  // 5. East Wing: Severus & Celer's Revolutionary Octagonal Hall (Sala Ottagona) & Belvedere Suites
  const octU = L * 0.255;
  const octV = W * 0.02;
  const octR = Math.min(L * 0.065, W * 0.185);
  const octWallH = storyH * 0.88;
  const octDomeH = Math.min(storyH * 0.42, octR * 0.62);

  k.cyl(octU, octV, baseY, octR, octWallH, mix(brick, P.limewashCream, 0.35), 8, undefined, S.opusTestaceum);
  k.cyl(octU, octV, baseY + octWallH - 0.65, octR + 0.45, 0.65, P.carraraMarble, 8, undefined, S.grandAshlar);
  k.cyl(octU, octV, baseY + octWallH * 0.5, octR + 0.28, 0.36, P.giltBronze, 8);
  k.steppedDome(octU, octV, baseY + octWallH, octR * 0.96, octDomeH, { stepCount: 4, domeColor: mix(P.leadDome, P.giltBronze, 0.36), stepColor: P.travertine, oculusRadius: Math.max(1.2, octR * 0.25), seg: 8 });

  // Five radiating vaulted triclinium alcoves & north water-cascade basin around the Octagonal Hall
  const alcD = octR * 0.72;
  const alcW = octR * 0.76;
  const alcH = octWallH * 0.74;
  for (const ang of [-Math.PI / 2, -Math.PI * 0.22, -Math.PI * 0.78, 0, Math.PI]) {
    const au = octU + Math.cos(ang) * (octR + alcD * 0.36);
    const av = octV + Math.sin(ang) * (octR + alcD * 0.36);
    k.box(au, av, baseY, alcD, alcW, alcH, shade(brick, 0.97), S.opusTestaceum, undefined, ang);
    k.vault(au, av, baseY + alcH, alcD, alcW * 0.94, Math.min(2.2, alcW * 0.24), shade(brick, 0.92), ang, S.opusTestaceum, 8);
  }
  k.box(octU, octV - octR * 1.32, baseY + 0.2, alcW * 0.58, alcD * 0.52, 0.48, P.ceruleanWater);

  // East Belvedere Suite & Outward-Facing Cantilevered Oak Maeniana Loggias (turn = -PI/2 -> +u)
  const eastEndU = L * 0.415;
  const eastEndL = L * 0.1;
  k.quoinedWallBox(eastEndU, W * 0.04, baseY, eastEndL, W * 0.54, storyH * 0.88, { wallColor: P.limewashCream, quoinColor: P.travertine, dadoColor: P.pompeianRed, floors: 2 });
  k.saggingGableRoof(eastEndU, W * 0.04, baseY + storyH * 0.88, W * 0.52, eastEndL - 0.6, Math.min(2.3, eastEndL * 0.18), { roofColor: k.pickKilnTile(), gableWallColor: P.limewashCream, turn: Math.PI / 2, eaveOverhang: 0.32, antefixes: true });
  k.maenianum(eastEndU + eastEndL / 2 + 0.55, -W * 0.08, baseY + storyH * 0.46, Math.min(7.0, W * 0.14), 1.15, -Math.PI / 2);
  k.maenianum(eastEndU + eastEndL / 2 + 0.55, W * 0.16, baseY + storyH * 0.46, Math.min(7.0, W * 0.14), 1.15, -Math.PI / 2);

  // Terrace statuary, climbing Hedera ivy on north retaining walls, and damp moss cushions
  for (const su of [-0.42, -0.22, 0.22, 0.42]) {
    k.statue(su * L, balV - 0.8, baseY + 0.05, Math.min(2.8, storyH * 0.22), P.giltBronze, false, true);
    k.climbingIvy(su * L, cryptoV - cryptoD / 2, baseY, storyH * 0.58, -Math.PI / 2);
  }
  for (const su of [-0.44, 0.44]) k.mossCushions(su * L, balV - 1.2, baseY + 0.04, 5.0, 2.0, 5, 0.46);
  return k.out;
}

// --- 2. Baths of Titus (Thermae Titi) ---------------------------------------------------------------

function buildBathsOfTitus(ctx: MonumentBuildCtx): Solid[] {
  const { p } = ctx;
  const L = Math.max(52, p.L), W = Math.max(44, p.W), H = Math.max(15, p.H), y = p.y;
  const k = new TgCityKit(p, ctx.rng);
  const brick = mix(P.opusBrick, ctx.brick, 0.55);
  const terrH = Math.min(4.6, H * 0.19), baseY = y + terrH, mainH = Math.max(11, H - terrH);

  // 1. High Vaulted Retaining Terrace & Palladio's Monumental Two-Flight Approach Stair (+u toward Colosseum)
  const platFrontU = L * 0.35;
  const platBackU = -L * 0.485;
  const platL = platFrontU - platBackU;
  const platCenterU = (platFrontU + platBackU) / 2;
  k.box(platCenterU, 0, y, platL, W * 0.96, terrH * 0.28, shade(P.travertine, 0.92), S.rusticAshlar);
  k.box(platCenterU, 0, y + terrH * 0.28, platL - 0.5, W * 0.94, terrH * 0.72, P.travertine, S.grandAshlar, S.marblePaving);

  const stairW = W * 0.34;
  const cheekW = Math.max(1.4, W * 0.032);
  const sideSpan = Math.max(4, (W * 0.94 - stairW - cheekW * 2) / 2);
  const stairD = L * 0.135;
  for (const sv of [-1, 1]) {
    const arcV = sv * (stairW / 2 + cheekW + sideSpan / 2);
    safeArcade(k, platFrontU + 0.4, arcV, y, sideSpan, 1.8, terrH, Math.max(3, Math.round(sideSpan / 4.2)), brick, Math.PI / 2, S.opusTestaceum);
    k.box(platFrontU + 0.45, arcV, baseY - 0.35, 2.1, sideSpan + 0.4, 0.42, P.carraraMarble, S.travertineAshlar);
    k.climbingIvy(platFrontU + 1.3, arcV, y + 0.1, terrH * 0.85, 0);
    const cv = sv * (stairW / 2 + cheekW / 2);
    k.box(platFrontU + stairD / 2, cv, y, stairD, cheekW, terrH, P.travertine, S.grandAshlar, S.marblePaving);
    k.statue(platFrontU + stairD * 0.72, cv, baseY, Math.min(2.8, terrH * 0.65), P.agedBronze, false, false);
    k.statue(platFrontU + 0.8, cv, baseY, Math.min(3.0, terrH * 0.72), P.giltBronze, false, false);
  }
  const nSteps = Math.max(8, Math.min(16, Math.round(terrH / 0.3)));
  for (let i = 0; i < nSteps; i++) {
    const run = stairD * (1 - i / nSteps);
    k.box(platFrontU + run / 2, 0, y, run, stairW, (terrH * (i + 1)) / nSteps, shade(P.carraraMarble, 0.97), undefined, S.marblePaving);
  }

  // 2. Central Triple-Groin-Vaulted Frigidarium & Vaulted Tepidarium Bridge Hall
  buildImperialFrigidarium(k, -L * 0.05, 0, baseY, L * 0.2, W * 0.42, mainH, brick, P.carraraMarble, P.travertine);
  const tepU = L * 0.105;
  const tepH = mainH * 0.56;
  k.quoinedWallBox(tepU, 0, baseY, L * 0.11, W * 0.22, tepH, { wallColor: brick, quoinColor: P.travertine, surf: S.opusTestaceum, floors: 2 });
  k.box(tepU, 0, baseY + tepH, L * 0.11 + 0.5, W * 0.22 + 0.5, 0.45, P.carraraMarble, S.grandAshlar);
  k.vault(tepU, 0, baseY + tepH + 0.45, L * 0.11, W * 0.2, mainH * 0.15, mix(P.leadDome, brick, 0.35), 0, S.metalDome, 10);

  // 3. Twin Projecting Apsidal Domed Caldaria & Pedimented Corinthian Vestibule (Palladio plan)
  const calU = L * 0.225;
  const calR = Math.min(L * 0.075, W * 0.095);
  const calH = mainH * 0.58;
  for (const sv of [-1, 1]) {
    const cv = sv * W * 0.145;
    k.quoinedWallBox(calU, cv, baseY, calR * 1.75, calR * 1.8, calH, { wallColor: brick, quoinColor: P.travertine, surf: S.opusTestaceum, floors: 2 });
    k.ring(calU + calR * 0.55, cv, baseY, calR * 0.78, calR * 0.78, calR * 0.75, calH * 0.88, shade(brick, 0.96), { a0: -Math.PI / 2, a1: Math.PI / 2, seg: 18, surf: S.opusTestaceum });
    k.steppedDome(calU, cv, baseY + calH, calR * 0.92, Math.min(mainH * 0.24, calR * 0.64), { stepCount: 3, domeColor: P.leadDome, stepColor: P.travertine, oculusRadius: Math.max(0.8, calR * 0.22), seg: 20 });
  }
  const porchW = W * 0.13;
  k.colRow(L * 0.26 + 1.5, -porchW / 2, L * 0.26 + 1.5, porchW / 2, 4, baseY, calH * 0.76, 0.4, "corinthian", P.carraraMarble);
  k.pedimentedRoof(L * 0.26, 0, baseY + calH * 0.76, L * 0.075, porchW + 1.0, Math.min(1.8, mainH * 0.1), { marbleColor: P.carraraMarble, friezeColor: P.gialloAntico, roofColor: k.pickKilnTile(), pitch: 0.18, acroteria: true });

  // 4. Symmetrical Flanking Palaestrae Courts & South Corner Apodyteria Pavilions
  for (const sv of [-1, 1] as const) {
    buildPalaestraCourt(k, -L * 0.02, sv * W * 0.335, baseY, L * 0.36, W * 0.23, mainH * 0.42, sv, brick, P.carraraMarble);
    k.quoinedWallBox(L * 0.235, sv * W * 0.35, baseY, L * 0.12, W * 0.16, mainH * 0.48, { wallColor: P.opusBrickDark, quoinColor: P.travertine, surf: S.opusTestaceum, floors: 2 });
    k.saggingGableRoof(L * 0.235, sv * W * 0.35, baseY + mainH * 0.48, L * 0.115, W * 0.155, Math.min(2.6, W * 0.036), { roofColor: k.pickKilnTile(), gableWallColor: P.travertine, eaveOverhang: 0.32, antefixes: true });
  }

  // 5. Northern Open-Air Natatio Pool, Curved Oppian Exedra Arcade & Cozy Mediterranean Greenery
  const natU = -L * 0.235;
  const natL = L * 0.12;
  const natW = W * 0.36;
  k.box(natU, 0, baseY, natL + 1.8, natW + 1.8, 0.55, P.carraraMarble, S.marblePaving);
  k.box(natU, 0, baseY + 0.44, natL, natW, 0.18, P.ceruleanWater);
  k.colRow(natU - natL / 2 - 0.6, -natW * 0.44, natU - natL / 2 - 0.6, natW * 0.44, 6, baseY + 0.55, mainH * 0.38, 0.34, "corinthian", P.cipollino);
  k.mossCushions(natU, 0, baseY + 0.56, natL * 0.9, natW * 0.9, 6, 0.42);

  const exWallD = Math.min(3.2, L * 0.032);
  const exR = Math.min(L * 0.135, W * 0.22);
  k.ellipseArcadeTier(-L * 0.465 + exR + exWallD * 0.5 + 0.6, 0, baseY, exR, exR, mainH * 0.46, 11, exWallD, brick, { a0: Math.PI / 2, a1: Math.PI * 1.5, order: "corinthian", colColor: P.carraraMarble, statuesInArches: true, surf: S.opusTestaceum });
  for (const sv of [-1, 1]) {
    k.cypress(-L * 0.41, sv * W * 0.34, baseY, Math.min(9.5, mainH * 0.48));
    k.cypress(-L * 0.36, sv * W * 0.41, baseY, Math.min(8.4, mainH * 0.42));
    k.stonePine(-L * 0.39, sv * W * 0.25, baseY, Math.min(10.2, Math.min(L, W) * 0.12));
    k.mossCushions(platFrontU - 1.2, sv * W * 0.36, baseY + 0.04, 3.2, 5.5, 4, 0.45);
  }
  return k.out;
}

// --- 3. Baths of Trajan (Thermae Traiani — Apollodorus of Damascus) ---------------------------------

function buildBathsOfTrajan(ctx: MonumentBuildCtx): Solid[] {
  const { p } = ctx;
  const L = Math.max(96, p.L), W = Math.max(88, p.W), H = Math.max(20, p.H), y = p.y;
  const k = new TgCityKit(p, ctx.rng);
  const brick = mix(P.opusBrick, ctx.brick, 0.55), brickWarm = shade(brick, 1.05);
  const podH = Math.min(2.6, H * 0.085), baseY = y + podH, bathH = Math.max(16, H - podH), periH = bathH * 0.32;

  // 1. Terraced Precinct Platform over the Buried Domus Aurea & Sunlit Green Xystus Park
  k.box(0, 0, y, L - 0.6, W - 0.6, podH * 0.45, shade(P.travertine, 0.93), S.rusticAshlar);
  k.box(0, 0, y + podH * 0.45, L - 1.4, W - 1.4, podH * 0.55, P.travertine, S.grandAshlar, S.marblePaving);
  k.gardenBed(L * 0.04, 0, baseY + 0.02, L * 0.78, W * 0.78, { earthHeight: 0.14, density: 0.65 });
  k.box(0, 0, baseY + 0.1, L * 0.86, W * 0.07, 0.12, P.travertine, undefined, S.marblePaving);
  k.box(-L * 0.05, 0, baseY + 0.1, L * 0.06, W * 0.78, 0.12, P.travertine, undefined, S.marblePaving);

  // 2. Peribolus Enclosure Walls, NE Propylaeum, SW Theatre-Exedra, Corner Libraries & Lateral Exedrae
  const wallT = Math.min(4.0, Math.min(L, W) * 0.02);
  const neWallU = -L * 0.455;
  const swWallU = L * 0.345;
  const latWallV = W * 0.405;
  const gateW = W * 0.24;

  // NE Entrance Front (-u) with Octastyle Corinthian Propylaeum & Quadriga Pediment
  for (const sv of [-1, 1]) {
    const segW = Math.max(6, latWallV - gateW * 0.52);
    const segV = sv * (gateW * 0.52 + segW / 2);
    k.quoinedWallBox(neWallU, segV, baseY, wallT * 1.35, segW, periH, { wallColor: brick, quoinColor: P.travertine, surf: S.opusTestaceum, floors: 2 });
    k.saggingGableRoof(neWallU, segV, baseY + periH, segW - 0.8, wallT * 1.3, Math.min(2.2, wallT * 0.5), { roofColor: k.pickKilnTile(), gableWallColor: P.travertine, turn: Math.PI / 2, eaveOverhang: 0.3 });
  }
  k.colRow(neWallU - wallT * 0.92, -gateW * 0.42, neWallU - wallT * 0.92, gateW * 0.42, 8, baseY, periH * 0.92, 0.48, "corinthian", P.carraraMarble);
  k.pedimentedRoof(neWallU, 0, baseY + periH * 0.92, wallT * 2.1, gateW, Math.min(2.2, periH * 0.2), { marbleColor: P.carraraMarble, friezeColor: P.gialloAntico, roofColor: k.pickKilnTile(), pitch: 0.17, acroteria: true, apexQuadriga: true, turn: Math.PI });

  // Great South-West Theatre-Exedra (Hemicyclium / Cavea, springing cleanly from `swWallU` toward +u)
  const hemR = Math.min(L * 0.122, W * 0.2);
  const hemWallD = Math.min(3.6, hemR * 0.12);
  k.ellipseArcadeTier(swWallU, 0, baseY, hemR, hemR, periH * 1.24, 15, hemWallD, brick, { a0: -Math.PI / 2, a1: Math.PI / 2, order: "corinthian", colColor: P.carraraMarble, statuesInArches: true, surf: S.opusTestaceum });
  for (let tier = 0; tier < 3; tier++) {
    const tr = hemR - hemWallD * 0.7 - tier * (hemR * 0.11);
    k.ring(swWallU, 0, baseY, tr, tr, hemR * 0.115, periH * (0.48 - tier * 0.13), shade(P.carraraMarble, 0.96 - tier * 0.03), { a0: -Math.PI / 2, a1: Math.PI / 2, seg: 26, surf: S.travertineAshlar });
  }
  k.climbingIvy(swWallU + hemR + 0.4, 0, baseY, periH * 0.85, 0);
  k.mossCushions(swWallU + hemR * 0.45, 0, baseY + 0.18, hemR * 0.4, hemR * 1.0, 6, 0.5);

  // SW Flanking Peribolus Links, Twin Extant Domed Library Rotundas & NW/SE Lateral Lecture Exedrae
  const libR = Math.min(L, W) * 0.062;
  const libU = swWallU + libR * 0.45;
  const latR = Math.min(L * 0.09, W * 0.068);
  for (const sv of [-1, 1]) {
    const linkStartV = hemR * 0.95;
    const linkEndV = latWallV - libR * 0.75;
    if (linkEndV > linkStartV + 2) {
      k.box(swWallU, sv * ((linkStartV + linkEndV) / 2), baseY, wallT, linkEndV - linkStartV, periH, brick, S.opusTestaceum);
    }
    // Corner Domed Library Rotunda (Greek & Latin Bibliothecae)
    k.cyl(libU, sv * latWallV, baseY, libR, periH * 1.15, brickWarm, 22, undefined, S.opusTestaceum);
    k.cyl(libU, sv * latWallV, baseY + periH * 1.15 - 0.55, libR + 0.45, 0.55, P.carraraMarble, 22, undefined, S.grandAshlar);
    k.steppedDome(libU, sv * latWallV, baseY + periH * 1.15, libR * 0.96, libR * 0.58, { stepCount: 4, domeColor: P.leadDome, stepColor: P.travertine, oculusRadius: Math.max(0.9, libR * 0.22), seg: 22 });
    k.climbingIvy(libU + libR * 0.72, sv * (latWallV + libR * 0.72), baseY, periH * 0.78, sv > 0 ? Math.PI * 0.25 : -Math.PI * 0.25);

    // Semicircular Lateral Lecture Exedra springing directly from `latWallV` and bulging outward
    k.ellipseArcadeTier(-L * 0.04, sv * latWallV, baseY, latR, latR, periH * 1.08, 11, wallT, brick, { a0: sv > 0 ? 0 : Math.PI, a1: sv > 0 ? Math.PI : Math.PI * 2, order: "corinthian", colColor: P.carraraMarble, statuesInArches: true, surf: S.opusTestaceum });
    const northLen = Math.max(8, -L * 0.04 - latR * 0.95 - neWallU);
    const southLen = Math.max(8, libU - libR * 0.75 - (-L * 0.04 + latR * 0.95));
    k.box(neWallU + northLen / 2, sv * latWallV, baseY, northLen, wallT, periH, brick, S.opusTestaceum);
    k.box(-L * 0.04 + latR * 0.95 + southLen / 2, sv * latWallV, baseY, southLen, wallT, periH, brick, S.opusTestaceum);
  }

  // 3. The Colossal Central Bath Block (Corpus Thermarum)
  const blkBaseY = baseY + 0.65;
  k.box(-L * 0.05, 0, baseY, L * 0.56, W * 0.68, 0.65, P.travertine, S.grandAshlar, S.marblePaving);

  // Open-Air Cerulean Natatio Swimming Basin & Two-Tier Columnar Nymphaeum Screen (-u)
  const natU = -L * 0.245;
  const natL = L * 0.11;
  const natW = W * 0.34;
  k.box(natU, 0, blkBaseY, natL + 2.2, natW + 2.2, 0.6, P.carraraMarble, S.marblePaving);
  k.box(natU, 0, blkBaseY + 0.48, natL, natW, 0.2, P.ceruleanWater);
  const scrU = natU - natL / 2 - 1.6;
  k.box(scrU, 0, blkBaseY, 1.8, natW + 3.0, bathH * 0.56, brickWarm, S.opusTestaceum);
  k.colRow(scrU + 1.4, -natW * 0.46, scrU + 1.4, natW * 0.46, 10, blkBaseY + 0.5, bathH * 0.3, 0.38, "corinthian", P.cipollino);
  k.box(scrU + 0.8, 0, blkBaseY + 0.5 + bathH * 0.3, 2.2, natW + 3.2, 0.55, P.carraraMarble, S.grandAshlar);
  k.colRow(scrU + 1.3, -natW * 0.42, scrU + 1.3, natW * 0.42, 8, blkBaseY + 1.05 + bathH * 0.3, bathH * 0.22, 0.3, "corinthian", P.gialloAntico);
  for (const sv of [-0.32, 0, 0.32]) k.statue(scrU + 1.6, sv * natW, blkBaseY + 0.6, Math.min(3.2, bathH * 0.14), P.giltBronze, false, true);
  k.mossCushions(natU, 0, blkBaseY + 0.6, natL * 0.9, natW * 0.9, 6, 0.48);

  // Soaring Triple-Groin-Vaulted Frigidarium & Tepidarium
  buildImperialFrigidarium(k, -L * 0.07, 0, blkBaseY, L * 0.18, W * 0.4, bathH - 0.65, brick, P.carraraMarble, P.travertine);
  const tepU = L * 0.068;
  k.quoinedWallBox(tepU, 0, blkBaseY, L * 0.095, W * 0.19, bathH * 0.58, { wallColor: brick, quoinColor: P.travertine, surf: S.opusTestaceum, floors: 2 });
  k.vault(tepU, 0, blkBaseY + bathH * 0.58, L * 0.095, W * 0.175, bathH * 0.14, mix(P.leadDome, brick, 0.36), 0, S.metalDome, 10);

  // Revolutionary Sun-Facing Projecting SW Trilobed Domed Caldarium (Apollodorus's innovation!)
  const calU = L * 0.165;
  const calR = Math.min(L * 0.08, W * 0.098);
  const calWallH = bathH * 0.6;
  k.cyl(calU, 0, baseY, calR + 0.75, 0.65, P.travertine, 24, undefined, S.grandAshlar, S.marblePaving);
  k.cyl(calU, 0, blkBaseY, calR, calWallH, brick, 24, undefined, S.opusTestaceum);
  k.cyl(calU, 0, blkBaseY + calWallH - 0.65, calR + 0.6, 0.65, P.carraraMarble, 24, undefined, S.grandAshlar);
  for (const ang of [0, Math.PI / 2, -Math.PI / 2]) {
    const lu = calU + Math.cos(ang) * calR * 0.72;
    const lv = Math.sin(ang) * calR * 0.72;
    k.cyl(lu, lv, baseY, calR * 0.52 + 0.5, 0.65, P.travertine, 14, undefined, S.grandAshlar);
    k.cyl(lu, lv, blkBaseY, calR * 0.52, calWallH * 0.84, shade(brick, 0.96), 14, undefined, S.opusTestaceum);
    k.dome(lu, lv, blkBaseY + calWallH * 0.84, calR * 0.52, calR * 0.28, P.leadDome, 12, S.metalDome);
  }
  k.steppedDome(calU, 0, blkBaseY + calWallH, calR * 0.96, Math.min(bathH * 0.28, calR * 0.66), { stepCount: 5, domeColor: P.leadDome, stepColor: P.travertine, oculusRadius: Math.max(1.2, calR * 0.22), seg: 24 });

  // Flanking Heliocaminus SW Heated Wings & Symmetrical Palaestrae Courts
  for (const sv of [-1, 1] as const) {
    const wingV = sv * W * 0.175;
    k.quoinedWallBox(L * 0.145, wingV, blkBaseY, L * 0.13, W * 0.12, bathH * 0.48, { wallColor: brickWarm, quoinColor: P.travertine, surf: S.opusTestaceum, floors: 2 });
    k.vault(L * 0.145, wingV, blkBaseY + bathH * 0.48, L * 0.125, W * 0.115, bathH * 0.12, shade(brick, 0.93), 0, S.opusTestaceum, 8);
    safeArcade(k, L * 0.21, wingV, blkBaseY, W * 0.11, 1.4, bathH * 0.44, 3, P.travertine, Math.PI / 2, S.travertineAshlar);
    buildPalaestraCourt(k, -L * 0.075, sv * W * 0.275, blkBaseY, L * 0.27, W * 0.13, bathH * 0.38, sv, brick, P.carraraMarble);
  }

  // 4. Imperial Xystus Park Groves (Umbrella Stone Pines & Spindle Cypresses) & Statuary
  const pineH = Math.min(11.5, Math.min(L, W) * 0.065);
  const cypH = Math.min(10.5, bathH * 0.42);
  for (const sv of [-1, 1]) {
    k.stonePine(L * 0.27, sv * W * 0.27, baseY + 0.12, pineH);
    k.stonePine(-L * 0.36, sv * W * 0.32, baseY + 0.12, pineH * 0.96);
    k.cypress(L * 0.29, sv * W * 0.17, baseY + 0.12, cypH);
    k.cypress(-L * 0.24, sv * W * 0.36, baseY + 0.12, cypH * 0.92);
    k.cypress(L * 0.12, sv * W * 0.35, baseY + 0.12, cypH * 0.88);
    k.statue(L * 0.28, sv * W * 0.075, baseY + 0.12, Math.min(3.2, bathH * 0.13), P.giltBronze, false, true);
  }
  return k.out;
}

// --- Exported Shard M32 Blueprint Registry ----------------------------------------------------------

export const MONUMENT_SHARD_M32: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a3-domus-aurea",
      title: "Domus Aurea (Nero's Golden House, the Esquiline Wing)",
      latinName: "Domus Aurea — Pavilio Oppius",
      category: "monument",
      culture: "roman",
      eraSpan: [68, 104],
      landmarkIds: ["a3-domus-aurea"],
      dimensionsM: [300, 90, 15],
      materials: ["Opus testaceum brick-faced concrete", "Carrara & Giallo Antico marble revetment", "Gilt bronze & stucco friezes", "Pompeian cinnabar plaster", "Six-swatch kiln terracotta tiles"],
      tinyGladeDetails: [
        "Iconic central five-sided (pentagonal) recessed garden court with oblique angled portico wings",
        "Severus & Celer's octagonal pavilion crowned by a stepped cloister-dome and gilt-rimmed oculus",
        "Full-length south colonnaded porticus with Pompeian red painted shafts facing the Stagnum Neronis",
        "Western peristyle courtyard with cerulean euripus reflecting pool and vaulted Sala della Volta Dorata",
        "Cantilevered timber maeniana belvederes, stone pines, spindle cypresses, damp moss cushions, and climbing ivy",
      ],
      historicalSources: ["Suetonius, Nero 31.1-2", "Tacitus, Annales 15.42", "Larry F. Ball, The Domus Aurea and the Roman Architectural Revolution (2003)", "Platner-Ashby, pp. 166-172", "LTUR II, pp. 49-64", "Lanciani FUR Tav. 29", "Claridge, Rome, pp. 299-308"],
      districtTag: "Mons Oppius (Esquiline)",
      audit: {
        passed: true,
        auditedBy: "critic-c06",
        vertexCount: 45910,
        triangleCount: 22578,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Aligned central Pentagonal Court pedimented roof cleanly over both north pavilion wall and giallo antico pronaos; verified Sala Ottagona dome, oblique wings, south porticus & maeniana.",
      },
    },
    build: buildDomusAurea,
  },
  {
    meta: {
      id: "monument:rome:a3-baths-titus",
      title: "Baths of Titus",
      latinName: "Thermae Titi",
      category: "monument",
      culture: "roman",
      eraSpan: [80, 1600],
      landmarkIds: ["a3-baths-titus"],
      dimensionsM: [105, 120, 24],
      materials: ["Opus testaceum Roman brick", "Travertine ashlar terrace & quoins", "Carrara & Cipollino marble colonnades", "Lead-sheathed concrete vaults & domes", "Six-swatch kiln terracotta tiles"],
      tinyGladeDetails: [
        "Palladio-documented two-flight monumental axial staircase climbing from the Colosseum piazza",
        "Vaulted brick retaining substructures draped with climbing Hedera ivy and damp bryophyte moss",
        "First symmetrical imperial bath block: triple-groin-vaulted Frigidarium, Tepidarium, and twin domed Caldaria",
        "Paired Corinthian-colonnaded Palaestrae under sagging 6-swatch terracotta kiln roofs with antefixes",
        "Northern curved exedra nymphaeum arcade with gilded statuary, cerulean natatio pool, and Oppian cypresses",
      ],
      historicalSources: ["Suetonius, Divus Titus 7.3", "Martial, De Spectaculis 2.7", "Andrea Palladio, RIBA Plan of the Thermae Titi", "Platner-Ashby, pp. 533-534", "LTUR V, pp. 66-67", "Lanciani FUR Tav. 29", "Claridge, Rome, pp. 308-309"],
      districtTag: "Mons Oppius (Above Colosseum)",
      audit: {
        passed: true,
        auditedBy: "critic-c06",
        vertexCount: 36132,
        triangleCount: 17034,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Synchronized dimensionsM [105, 120, 24] with rome.json oriented footprint & Platner; verified Palladio approach stair, groin Frigidarium, twin domed Caldaria & non-overlapping Palaestrae.",
      },
    },
    build: buildBathsOfTitus,
  },
  {
    meta: {
      id: "monument:rome:a3-baths-trajan",
      title: "Baths of Trajan",
      latinName: "Thermae Traiani",
      category: "monument",
      culture: "roman",
      eraSpan: [109, 2100],
      landmarkIds: ["a3-baths-trajan"],
      dimensionsM: [210, 280, 30],
      materials: ["Opus testaceum imperial brick", "Travertine buttress piers & stringcourses", "Carrara, Cipollino & Giallo Antico marble", "Lead-sheathed concrete vaults & domes", "Six-swatch kiln terracotta roofs"],
      tinyGladeDetails: [
        "Apollodorus of Damascus's pioneering walled xystus garden park enclosing the central bath block",
        "Iconic south-west semicircular theatre-exedra (cavea hemicycle) with stepped marble seating and arcaded gallery",
        "Twin corner domed library rotundas (Greek & Latin Bibliothecae) with stepped lead domes and oculus rims",
        "Colossal triple-groin-vaulted Frigidarium, sun-facing SW trilobed domed Caldarium, and cerulean Natatio with two-tier columnar nymphaeum",
        "Symmetrical Palaestrae under sagging kiln-tile porticoes, stone pines, cypresses, damp moss cushions, and climbing ivy",
      ],
      historicalSources: ["Fasti Ostienses (22 June AD 109)", "Cassius Dio 69.4.1 (Apollodorus of Damascus)", "Forma Urbis Romae (frr. 10g-o)", "Platner-Ashby, pp. 534-536", "LTUR V, pp. 67-69", "Lanciani FUR Tav. 29-30", "Claridge, Rome, pp. 309-312"],
      districtTag: "Mons Oppius (Above Domus Aurea)",
      audit: {
        passed: true,
        auditedBy: "critic-c06",
        vertexCount: 55273,
        triangleCount: 26035,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Synchronized dimensionsM [210, 280, 30] with rome.json oriented footprint (Platner 280x210m core); verified SW theatre-exedra, twin library rotundas, trilobed Caldarium & xystus park.",
      },
    },
    build: buildBathsOfTrajan,
  },
];
