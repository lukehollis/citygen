// Tiny Glade Roman Urban Vernacular Shard v04 — Roman Urban Pistrinum Bakery & Millhouse
// Archaeologically grounded in Ostia's Caseggiato dei Molini (I.III.1), Pompeii's Bakery of Modestus (VII.1.36)
// & Pistrinum of Popidius Priscus (VII.2.20), the Tomb of M. Vergilius Eurysaces (Porta Maggiore, c. 30 BCE),
// and the 254+ urban pistrina recorded in the Regionary Catalogues & Severan Forma Urbis Romae.

import {
  makeFacadeSurf,
  TG_ROMAN_PALETTE,
  TG_SURF,
  TgCityKit,
} from "@/art-db/kit/tgCityKit";
import type { VernacularBlueprint, VernacularBuildCtx } from "@/art-db/types";
import {
  FACADE,
  mix,
  shade,
  SURF,
  type Solid,
  type Surface,
} from "@/worlds/cities/engine/solids";

const PLAIN_SURF: Surface = { k: SURF.plain };

const BAKERY_COLORS = {
  basaltMill: "#4b4a4c",
  basaltLight: "#615f62",
  flourDust: "#efe5d1",
  wheatGold: "#d9b45b",
  crustLight: "#d99a4b",
  crustMid: "#c78039",
  crustDeep: "#ae652b",
  wicker: "#b78e52",
  emberCore: "#dd682d",
  emberGlow: "#e7913e",
  woodAsh: "#9b948b",
  ironDark: "#3e3a38",
  terracottaPot: "#c16b45",
  laurelLeaf: "#4d6d38",
} as const;

/**
 * Sculpts a Pompeian/Ostian volcanic basalt hourglass grain mill (*mola asinaria*):
 * brick *basis* pedestal dusted with flour, conical lower *meta*, biconical hourglass *catillus*
 * with wheat-filled upper hopper, and horizontal oak *molile* draft harness poles.
 */
function buildHourglassMola(
  k: TgCityKit,
  u: number,
  v: number,
  floorY: number,
  scale: number
): void {
  const s = Math.max(0.7, Math.min(1.12, scale));
  const pedR = 0.68 * s;
  const pedH = 0.42 * s;

  // Circular brick masonry pedestal with flour-catching stone curb & flour dust lip
  k.cyl(u, v, floorY, pedR, pedH, TG_ROMAN_PALETTE.opusBrick, 12, pedR * 0.96, TG_SURF.opusTestaceum, TG_SURF.travertineAshlar, true);
  k.ring(u, v, floorY + pedH - 0.04, pedR + 0.08 * s, pedR + 0.08 * s, 0.1 * s, 0.09 * s, TG_ROMAN_PALETTE.travertine, {
    seg: 12,
    surf: TG_SURF.travertineAshlar,
    detail: true,
  });
  k.cyl(u, v, floorY + pedH, pedR * 0.88, 0.04 * s, BAKERY_COLORS.flourDust, 10, pedR * 0.84, PLAIN_SURF, PLAIN_SURF, true);

  // Conical stationary lower millstone (*meta*) in dark leucititic basalt
  const metaY = floorY + pedH + 0.03 * s;
  k.cyl(u, v, metaY, 0.5 * s, 0.56 * s, BAKERY_COLORS.basaltMill, 10, 0.16 * s, TG_SURF.silexBasalt, PLAIN_SURF, true);

  // Hourglass rotating upper runner (*catillus*): lower flared bell + upper grain-hopper cone
  const catBaseY = metaY + 0.18 * s;
  const waistH = 0.44 * s;
  const waistY = catBaseY + waistH;
  const hopperH = 0.46 * s;
  k.cyl(u, v, catBaseY, 0.54 * s, waistH, BAKERY_COLORS.basaltMill, 10, 0.25 * s, PLAIN_SURF, PLAIN_SURF, true);
  k.cyl(u, v, waistY, 0.25 * s, hopperH, BAKERY_COLORS.basaltLight, 10, 0.52 * s, PLAIN_SURF, PLAIN_SURF, true);
  k.dome(u, v, waistY + hopperH - 0.05 * s, 0.4 * s, 0.14 * s, BAKERY_COLORS.wheatGold, 8, PLAIN_SURF, true);

  // Projecting basalt lugs + oak *molile* draft beam frame turned by mule/donkey
  k.box(u, v, waistY - 0.06 * s, 1.38 * s, 0.16 * s, 0.16 * s, BAKERY_COLORS.basaltLight, undefined, undefined, 0, true);
  k.box(u, v, waistY - 0.03 * s, 1.88 * s, 0.11 * s, 0.12 * s, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0.28, true);
  for (const side of [-1, 1]) {
    k.box(u + side * 0.62 * s, v, waistY + 0.04 * s, 0.1 * s, 0.1 * s, 0.66 * s, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
  }
  k.box(u, v, waistY + 0.66 * s, 1.36 * s, 0.12 * s, 0.1 * s, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0, true);
}

/**
 * Mechanical Roman kneading basin (*machina pistoria*) & mule water trough (*labrum*)
 * documented on the Tomb of Eurysaces and in Pompeii VII.1.36.
 */
function buildKneaderAndTrough(
  k: TgCityKit,
  kneaderU: number,
  kneaderV: number,
  troughU: number,
  troughV: number,
  floorY: number
): void {
  k.cyl(kneaderU, kneaderV, floorY, 0.58, 0.2, TG_ROMAN_PALETTE.travertine, 10, 0.56, TG_SURF.travertineAshlar, PLAIN_SURF, true);
  k.ring(kneaderU, kneaderV, floorY + 0.2, 0.54, 0.54, 0.12, 0.62, BAKERY_COLORS.basaltMill, { seg: 12, detail: true });
  k.cyl(kneaderU, kneaderV, floorY + 0.22, 0.42, 0.42, BAKERY_COLORS.flourDust, 10, 0.41, PLAIN_SURF, PLAIN_SURF, true);
  k.cyl(kneaderU, kneaderV, floorY + 0.24, 0.07, 1.18, TG_ROMAN_PALETTE.agedOak, 7, 0.06, TG_SURF.timberGrain, PLAIN_SURF, true);
  k.box(kneaderU, kneaderV, floorY + 1.24, 1.16, 0.1, 0.1, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0.4, true);

  // Travertine tempering & watering trough (*labrum*) filled with cerulean water
  k.box(troughU, troughV, floorY, 0.72, 1.52, 0.66, TG_ROMAN_PALETTE.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
  k.box(troughU, troughV, floorY + 0.56, 0.5, 1.3, 0.12, TG_ROMAN_PALETTE.ceruleanWater, undefined, undefined, 0, true);
}

/**
 * Domed *opus testaceum* brick bread oven (*furnus*) with arched *cinerarium* ash-pit,
 * glowing *praefurnium* mouth, wooden baker's peel (*pala*), and full-height brick flue stack
 * piercing the roof to emit feathered baking smoke.
 */
function buildDomedFurnus(
  k: TgCityKit,
  u: number,
  v: number,
  rearV: number,
  fv: 1 | -1,
  floorY: number,
  chimTopY: number,
  ovenW: number,
  ovenD: number
): [number, number, number] {
  const hearthH = 1.02;
  const hearthY = floorY + hearthH;

  // Raised brick plinth (*basis furni*) with recessed ash-pit & split oak firewood logs
  k.box(u, v, floorY, ovenW, ovenD, hearthH, TG_ROMAN_PALETTE.opusBrick, TG_SURF.opusTestaceum);
  const mouthV = v + fv * (ovenD * 0.5);
  k.box(u, mouthV - fv * 0.14, floorY + 0.04, ovenW * 0.48, 0.34, hearthH * 0.66, BAKERY_COLORS.ironDark, undefined, undefined, 0, true);
  k.box(u, mouthV + fv * 0.04, floorY + 0.04, ovenW * 0.44, 0.28, 0.16, BAKERY_COLORS.woodAsh, undefined, undefined, 0, true);
  for (let i = 0; i < 3; i++) {
    const logC = i % 2 === 0 ? TG_ROMAN_PALETTE.agedOak : TG_ROMAN_PALETTE.darkTimber;
    k.box(u - ovenW * 0.34 + i * 0.13, mouthV + fv * 0.08, floorY + 0.06 + (i % 2) * 0.11, 0.11, 0.46, 0.11, logC, TG_SURF.timberGrain, undefined, 0, true);
  }

  // Projecting travertine hearth slab (*mensa furni*) & hemispherical brick dome
  k.box(u, v + fv * 0.14, hearthY - 0.06, ovenW + 0.24, ovenD + 0.36, 0.14, TG_ROMAN_PALETTE.travertine, TG_SURF.travertineAshlar, TG_SURF.travertineAshlar, 0, true);
  const domeR = Math.max(0.76, Math.min(ovenW, ovenD) * 0.46);
  const domeH = domeR * 0.96;
  k.ring(u, v, hearthY + 0.06, domeR + 0.08, domeR + 0.08, 0.18, 0.24, TG_ROMAN_PALETTE.opusBrickDark, {
    seg: 14,
    surf: TG_SURF.opusTestaceum,
    detail: true,
  });
  k.dome(u, v, hearthY + 0.12, domeR, domeH, TG_ROMAN_PALETTE.opusBrickDark, 14, TG_SURF.opusTestaceum);

  // Arched brick *praefurnium* mouth facing the street + warm wood-fire ember glow
  const hoodV = v + fv * (domeR * 0.72);
  const mouthH = Math.max(0.82, domeH * 0.94);
  const mouthAW = Math.min(domeR * 0.66, (mouthH - 0.44) * 1.45);
  const mouthAH = Math.max(0.18, Math.min(domeH * 0.34, mouthH - mouthAW * 0.5 - 0.34));
  k.arcade(u, hoodV, hearthY + 0.08, domeR * 1.18, 0.46, mouthH, 1, mouthAW, mouthAH, TG_ROMAN_PALETTE.opusBrick, 0, TG_SURF.opusTestaceum, true);
  k.box(u, hoodV - fv * 0.12, hearthY + 0.1, mouthAW * 0.88, 0.3, 0.16, BAKERY_COLORS.emberCore, undefined, undefined, 0, true);
  k.dome(u, hoodV - fv * 0.14, hearthY + 0.2, mouthAW * 0.35, 0.16, BAKERY_COLORS.emberGlow, 8, PLAIN_SURF, true);

  // Tapered brick smoke-gathering hood & wooden baker's peel (*pala*) leaning beside the cheek
  k.frustum(u, hoodV - fv * 0.1, hearthY + domeH * 0.85, domeR * 1.12, 0.72, 0.72, 0.78, 0.66, TG_ROMAN_PALETTE.opusBrick, TG_SURF.opusTestaceum, 0, true);
  const peelU = u + ovenW * 0.48;
  k.box(peelU, mouthV + fv * 0.18, floorY + 0.04, 0.07, 0.07, 1.85, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0.06, true);
  k.box(peelU, mouthV + fv * 0.18, floorY + 1.82, 0.34, 0.05, 0.38, TG_ROMAN_PALETTE.limewashOchre, TG_SURF.timberGrain, undefined, 0.06, true);

  // Full-height square brick *fumarium* flue uniting rear wall, oven crown & roof chimney cap
  const chimU = u + Math.min(0.24, ovenW * 0.1);
  const chimV = rearV + fv * 0.78;
  const flueBaseY = hearthY + domeH * 0.52;
  const flueH = Math.max(2.0, chimTopY - flueBaseY);
  k.box(chimU, chimV, flueBaseY, 0.84, 0.84, flueH, TG_ROMAN_PALETTE.opusBrick, TG_SURF.opusTestaceum);
  k.box(chimU, chimV, chimTopY - 0.18, 1.04, 1.04, 0.18, TG_ROMAN_PALETTE.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      k.box(chimU + su * 0.32, chimV + sv * 0.32, chimTopY, 0.16, 0.16, 0.34, TG_ROMAN_PALETTE.opusBrickDark, TG_SURF.opusTestaceum, undefined, 0, true);
    }
  }
  k.pyr(chimU, chimV, chimTopY + 0.34, 1.08, 1.08, 0.34, k.pickKilnTile(), TG_SURF.terracottaRoof, 0, true);

  const [wx, wz] = k.at(chimU, chimV);
  return [wx, chimTopY + 0.72, wz];
}

/**
 * Street-front timber bakery counter (*taberna panaria*) with display slab,
 * scored round Roman *panis quadratus* loaves, wicker bread baskets, flour sacks,
 * and hanging painted baker's guild trade sign.
 */
function buildBreadCounterAndLoaves(
  k: TgCityKit,
  u: number,
  v: number,
  fv: 1 | -1,
  floorY: number,
  counterW: number,
  frontMargin: number,
  signPierU: number,
  groundH: number
): void {
  const cw = Math.max(1.75, counterW);
  const cd = 0.72;
  const ch = 0.94;

  // Oak retail counter cabinet with recessed kickboard & warm counter slab
  k.box(u, v, floorY, cw, cd, ch - 0.1, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0, true);
  k.box(u, v + fv * (cd * 0.48), floorY + 0.12, cw - 0.16, 0.06, ch - 0.3, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
  k.box(u, v, floorY + ch - 0.1, cw + 0.14, cd + 0.14, 0.1, TG_ROMAN_PALETTE.travertineWarm, TG_SURF.timberGrain, undefined, 0, true);

  // Freshly baked *panis quadratus* round loaves in warm crust tones along the counter
  const topY = floorY + ch;
  const loafCount = Math.max(4, Math.min(8, Math.floor(cw / 0.36)));
  const loafColors = [BAKERY_COLORS.crustLight, BAKERY_COLORS.crustMid, BAKERY_COLORS.crustDeep];
  for (let i = 0; i < loafCount; i++) {
    const t = loafCount === 1 ? 0 : i / Math.max(1, loafCount - 1) - 0.5;
    const lu = u + t * (cw - 0.5);
    const lv = v + fv * (i % 2 === 0 ? 0.12 : -0.1);
    const lr = 0.14 + (i % 3) * 0.014;
    k.dome(lu, lv, topY, lr, lr * 0.68, loafColors[i % loafColors.length], 8, PLAIN_SURF, true);
    if (i % 3 === 1) {
      k.dome(lu + 0.02, lv - fv * 0.04, topY + lr * 0.58, lr * 0.86, lr * 0.58, BAKERY_COLORS.crustLight, 8, PLAIN_SURF, true);
    }
  }

  // Woven wicker bread basket & tied flour sack strictly inside the street-front apron
  const propOut = Math.max(0.24, Math.min(cd * 0.5 + 0.22, frontMargin - 0.32));
  const baskU = u - cw * 0.36;
  const baskV = v + fv * propOut;
  k.cyl(baskU, baskV, floorY, 0.19, 0.34, BAKERY_COLORS.wicker, 9, 0.25, TG_SURF.timberGrain, PLAIN_SURF, true);
  k.dome(baskU, baskV, floorY + 0.32, 0.21, 0.13, BAKERY_COLORS.crustMid, 8, PLAIN_SURF, true);

  const sackU = u + cw * 0.35;
  const sackV = v + fv * propOut;
  k.cyl(sackU, sackV, floorY, 0.21, 0.56, TG_ROMAN_PALETTE.awningLinen, 8, 0.15, TG_SURF.linenCloth, PLAIN_SURF, true);
  k.dome(sackU, sackV, floorY + 0.54, 0.14, 0.09, BAKERY_COLORS.flourDust, 7, PLAIN_SURF, true);

  // Hanging wrought-iron & Pompeian ochre baker's trade sign (*insigne pistoris*)
  const signProj = Math.max(0.38, Math.min(0.68, frontMargin - 0.16));
  const signY = floorY + Math.min(2.72, groundH * 0.72);
  k.box(signPierU, v + fv * (signProj * 0.56), signY + 0.44, 0.08, signProj, 0.07, BAKERY_COLORS.ironDark, undefined, undefined, 0, true);
  k.box(signPierU, v + fv * (signProj * 0.76), signY, 0.08, signProj * 0.78, 0.42, TG_ROMAN_PALETTE.pompeianOchre, TG_SURF.timberGrain, undefined, 0, true);
  k.cyl(signPierU, v + fv * (signProj * 0.76), signY + 0.13, 0.12, 0.14, TG_ROMAN_PALETTE.giltBronze, 8, 0.11, PLAIN_SURF, PLAIN_SURF, true);
}

/**
 * Builds the complete Tiny Glade Roman urban *pistrinum*:
 * basalt-paved open arched ground-floor mill bay with hourglass *molae*, domed brick *furnus*
 * bread oven with smoking roof flue, street-front timber bread counter & striped linen awning,
 * 3-storey limewashed miller's quarters (*cenacula*) with cantilevered *maenianum* balcony,
 * upper grain-hoist beam, and sagging 6-swatch kiln terracotta roof.
 */
function buildRomanPistrinum(ctx: VernacularBuildCtx): {
  solids: Solid[];
  chimneys: [number, number, number][];
} {
  const k = new TgCityKit(
    { c: ctx.c, L: ctx.w, W: ctx.d, H: ctx.floors * ctx.floorH, rot: ctx.rot, y: ctx.y },
    ctx.rng
  );
  const fv: 1 | -1 =
    -Math.sin(ctx.rot) * ctx.front[0] + Math.cos(ctx.rot) * ctx.front[1] >= 0 ? 1 : -1;

  const w = Math.max(5.5, ctx.w);
  const d = Math.max(5.5, ctx.d);
  const y = ctx.y;

  // Bounded footprint margins so eaves, quoins, awning, counter & balcony remain inside [-w/2, +w/2] x [-d/2, +d/2]
  const sideMargin = Math.min(0.46, w * 0.065);
  const bodyW = Math.max(4.4, w - sideMargin * 2);
  const frontMargin = Math.min(1.48, d * 0.14);
  const rearMargin = Math.min(0.56, d * 0.075);
  const bodyD = Math.max(4.0, d - frontMargin - rearMargin);
  const bodyCenterV = fv * ((rearMargin - frontMargin) * 0.5);
  const frontV = bodyCenterV + fv * (bodyD * 0.5);
  const rearV = bodyCenterV - fv * (bodyD * 0.5);
  const eaveOverhang = Math.max(0.16, Math.min(0.36, sideMargin - 0.06, rearMargin - 0.06));
  const cornicePad = Math.min(0.34, sideMargin * 1.4, rearMargin * 1.4);

  // Vertical storey cadence: tall vaulted mill bay + 3-storey miller's quarters above (2 on very low lots)
  const groundH = Math.max(3.65, ctx.floorH * 1.14);
  const upperFloors = ctx.floors <= 2 ? 2 : 3;
  const upperFH = Math.max(2.65, ctx.floorH * 0.84);
  const upperH = upperFloors * upperFH;
  const upperBaseY = y + groundH;
  const eaveY = upperBaseY + upperH;
  const roofH = Math.max(1.15, Math.min(2.25, Math.min(bodyW, bodyD) * 0.16));

  const wallColor = mix(ctx.wallColor, TG_ROMAN_PALETTE.limewashOchre, 0.42);
  const brickColor = mix(TG_ROMAN_PALETTE.opusBrick, TG_ROMAN_PALETTE.opusBrickDark, 0.25);
  const roofColor = mix(ctx.roofColor, k.pickKilnTile(), 0.52);

  // 1. Grounded travertine plinth & basalt silex mill-floor apron (cleanly at y)
  const plinthH = 0.24;
  const floorY = y + plinthH;
  k.box(0, 0, y, Math.min(w - 0.08, bodyW + 0.44), d - 0.12, plinthH, TG_ROMAN_PALETTE.travertine, TG_SURF.travertineAshlar, TG_SURF.silexBasalt);
  k.box(0, frontV + fv * Math.min(0.3, frontMargin * 0.45), y + 0.02, bodyW * 0.94, Math.min(0.54, frontMargin * 0.65), plinthH, TG_ROMAN_PALETTE.travertineWarm, TG_SURF.travertineAshlar, TG_SURF.travertineAshlar, 0, true);

  // 2. Ground-floor open mill bay perimeter: opus testaceum brick side/rear walls + 2/3-bay street arcade
  const wallT = 0.54;
  const arcadeD = 0.66;
  const arcadeH = Math.max(2.8, groundH - plinthH);
  const arcadeV = frontV - fv * (arcadeD * 0.5);
  const archBays = bodyW >= 10.2 ? 3 : 2;
  const bayW = bodyW / Math.max(1, archBays);
  const archW = Math.min(bayW * 0.74, 3.15, (arcadeH - 1.15) * 1.8);
  const archSpringH = Math.max(0.85, Math.min(arcadeH * 0.52, arcadeH - archW * 0.5 - 0.36));

  k.arcade(0, arcadeV, floorY, bodyW, arcadeD, arcadeH, archBays, archW, archSpringH, brickColor, 0, TG_SURF.opusTestaceum);

  // Sculpted Tivoli travertine arcade piers with plinth shoes & arch impost capitals
  for (let i = 0; i <= archBays; i++) {
    const pu = -bodyW * 0.5 + i * bayW;
    const isOuter = i === 0 || i === archBays;
    const pw = isOuter ? 0.58 : 0.48;
    const pierU = pu + (i === 0 ? pw * 0.42 : i === archBays ? -pw * 0.42 : 0);
    k.box(pierU, arcadeV + fv * 0.04, floorY, pw, arcadeD + 0.1, arcadeH, TG_ROMAN_PALETTE.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
    k.box(pierU, arcadeV + fv * 0.05, floorY, pw + 0.14, arcadeD + 0.18, 0.34, shade(TG_ROMAN_PALETTE.travertine, 0.94), TG_SURF.travertineAshlar, undefined, 0, true);
    k.box(pierU, arcadeV + fv * 0.05, floorY + archSpringH - 0.08, pw + 0.18, arcadeD + 0.2, 0.18, TG_ROMAN_PALETTE.carraraMarble, undefined, undefined, 0, true);
  }

  // Left, right, and rear opus testaceum enclosing walls + shadowed timber mill ceiling & joists
  const sideLen = Math.max(2.0, bodyD - arcadeD - wallT);
  const sideCenterV = (rearV + fv * wallT + (frontV - fv * arcadeD)) * 0.5;
  for (const sx of [-1, 1]) {
    k.box(sx * (bodyW * 0.5 - wallT * 0.5), sideCenterV, floorY, wallT, sideLen, arcadeH, brickColor, TG_SURF.opusTestaceum);
    k.box(sx * (bodyW * 0.5 + 0.02), bodyCenterV, floorY, 0.06, bodyD - 0.2, 1.12, TG_ROMAN_PALETTE.pompeianRed, undefined, undefined, 0, true);
  }
  k.box(0, rearV + fv * (wallT * 0.5), floorY, bodyW, wallT, arcadeH, brickColor, TG_SURF.opusTestaceum);
  k.box(0, bodyCenterV, upperBaseY - 0.22, bodyW - 0.2, bodyD - 0.2, 0.22, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain);
  const nJoists = Math.max(3, Math.min(7, Math.floor(bodyW / 2.2)));
  for (let i = 0; i < nJoists; i++) {
    const ju = -bodyW * 0.4 + ((bodyW * 0.8) * i) / Math.max(1, nJoists - 1);
    k.box(ju, bodyCenterV, upperBaseY - 0.36, 0.18, bodyD - 0.7, 0.16, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0, true);
  }

  // 3. Open Mill Bay Interior: basalt hourglass *molae*, kneader, water *labrum*, shaping bench & domed brick *furnus*
  const archCenter = (idx: number) => -bodyW * 0.5 + bayW * (idx + 0.5);
  const rearInV = rearV + fv * (wallT + 0.12);
  const millScale = Math.min(1.06, Math.max(0.76, Math.min(bodyW, bodyD) / 10.5));

  buildHourglassMola(k, archCenter(0) + (archBays === 2 ? -0.12 : 0.15), bodyCenterV + fv * (bodyD * 0.1), floorY, millScale);
  if (archBays >= 3) {
    buildHourglassMola(k, archCenter(1) - 0.1, bodyCenterV - fv * (bodyD * 0.04), floorY, millScale * 0.96);
  } else if (bodyD >= 7.2) {
    buildHourglassMola(k, archCenter(0) + 0.1, rearInV + fv * 1.45, floorY, millScale * 0.88);
  }
  if (bodyW >= 8.4 && bodyD >= 7.6) {
    const kneaderU = archBays >= 3 ? archCenter(0) + 0.3 : 0.15;
    buildKneaderAndTrough(k, kneaderU, rearInV + fv * 1.35, -bodyW * 0.5 + wallT + 0.52, bodyCenterV - fv * (bodyD * 0.12), floorY);
  }

  // Domed brick *furnus* bread oven in rear-right bay + full-height smoking roof chimney
  const ovenW = Math.min(2.65, Math.max(1.75, bodyW * 0.24));
  const ovenD = Math.min(2.45, Math.max(1.7, bodyD * 0.26));
  const ovenU = Math.min(bodyW * 0.5 - wallT - ovenW * 0.5 - 0.2, archCenter(archBays - 1) - 0.35);
  const ovenV = rearInV + fv * (ovenD * 0.5 + 0.12);
  const chimTopY = eaveY + roofH + 0.85;
  const chimneyTop = buildDomedFurnus(k, ovenU, ovenV, rearV, fv, floorY, chimTopY, ovenW, ovenD);

  // Oak dough-shaping bench with unbaked pale dough rounds beside the *furnus*
  if (bodyW >= 9.6 && bodyD >= 7.0) {
    const benchU = ovenU - ovenW * 0.72;
    const benchV = ovenV + fv * 0.2;
    k.box(benchU, benchV, floorY, 1.12, 0.68, 0.82, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0, true);
    for (const du of [-0.28, 0.0, 0.28]) {
      k.dome(benchU + du, benchV, floorY + 0.82, 0.11, 0.07, BAKERY_COLORS.flourDust, 7, PLAIN_SURF, true);
    }
  }

  // 4. Street-front timber bread counter with loaves, baskets, flour sack & hanging baker's sign
  const counterBayU = archCenter(archBays - 1);
  const counterW = Math.min(2.65, archW * 0.86);
  const signPierU = -bodyW * 0.5 + (archBays - 1) * bayW;
  buildBreadCounterAndLoaves(k, counterBayU, frontV - fv * 0.06, fv, floorY, counterW, frontMargin, signPierU, groundH);

  // Street-front terracotta pent-roof over mill arches + striped linen shop awning over bread counter
  const canopyProj = Math.min(1.06, Math.max(0.42, frontMargin - 0.2));
  const canopyV = frontV + fv * (canopyProj * 0.5);
  const millSpanW = Math.max(2.2, bodyW - bayW - 0.35);
  const millSpanU = -bodyW * 0.5 + millSpanW * 0.5 + 0.15;
  k.box(millSpanU, canopyV, upperBaseY - 0.26, millSpanW, canopyProj, 0.14, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0, true);
  k.gable(millSpanU, canopyV, upperBaseY - 0.12, millSpanW, canopyProj + 0.08, 0.34, roofColor, TG_SURF.terracottaRoof, TG_ROMAN_PALETTE.agedOak, 0, true);

  const awningColor = ctx.rng.chance(0.55) ? TG_ROMAN_PALETTE.awningMadder : TG_ROMAN_PALETTE.awningSaffron;
  const awningW = bayW * 0.92;
  const awningStripes = 4;
  const stripeW = awningW / awningStripes;
  for (let i = 0; i < awningStripes; i++) {
    const su = counterBayU - awningW * 0.5 + (i + 0.5) * stripeW;
    const sc = i % 2 === 0 ? awningColor : TG_ROMAN_PALETTE.awningLinen;
    k.box(su, canopyV, upperBaseY - 0.36, stripeW + 0.01, canopyProj + 0.06, 0.1, sc, TG_SURF.linenCloth, TG_SURF.linenCloth, 0, true);
  }
  for (const side of [-1, 1]) {
    const postU = counterBayU + side * (bayW * 0.42);
    const postV = frontV + fv * (canopyProj - 0.06);
    const postH = Math.max(1.8, upperBaseY - 0.36 - (floorY + 0.18));
    k.box(postU, postV, floorY, 0.2, 0.2, 0.18, TG_ROMAN_PALETTE.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
    k.box(postU, postV, floorY + 0.18, 0.09, 0.09, postH, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
    k.box(postU, frontV + fv * (canopyProj * 0.5), upperBaseY - 0.44, 0.09, canopyProj, 0.09, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0, true);
  }

  // 5. Three-storey Miller's Quarters (*Cenacula*) above travertine belt cornice
  k.box(0, bodyCenterV, upperBaseY - 0.06, bodyW + cornicePad, bodyD + cornicePad, 0.22, TG_ROMAN_PALETTE.travertine, TG_SURF.travertineAshlar);
  k.quoinedWallBox(0, bodyCenterV, upperBaseY + 0.14, bodyW, bodyD, upperH - 0.14, {
    wallColor,
    quoinColor: TG_ROMAN_PALETTE.travertine,
    surf: makeFacadeSurf(FACADE.insula, upperFH, upperBaseY + 0.14, 2.85, false),
    floors: upperFloors,
    quoins: true,
  });

  // Sculpted travertine window sills & brick lintels across the upper street facade
  const winCols = Math.max(2, Math.min(4, Math.round(bodyW / 3.1)));
  for (let fl = 0; fl < upperFloors; fl++) {
    const sillY = upperBaseY + 0.14 + fl * upperFH + 0.88;
    for (let cIdx = 0; cIdx < winCols; cIdx++) {
      const wu = -bodyW * 0.36 + ((bodyW * 0.72) * cIdx) / Math.max(1, winCols - 1);
      k.box(wu, frontV + fv * 0.08, sillY, 1.06, 0.18, 0.1, TG_ROMAN_PALETTE.travertineWarm, TG_SURF.travertineAshlar, undefined, 0, true);
      k.box(wu, frontV + fv * 0.06, sillY + 1.24, 1.08, 0.14, 0.12, TG_ROMAN_PALETTE.opusBrick, TG_SURF.opusTestaceum, undefined, 0, true);
    }
  }

  // Cantilevered wooden *maenianum* balcony on the 2nd floor + upper grain-hoist *trochlea* beam
  const balcD = Math.min(1.04, Math.max(0.48, frontMargin - 0.24));
  const balcW = Math.min(5.6, bodyW * 0.48);
  k.maenianum(-bodyW * 0.14, frontV + fv * (balcD * 0.5), upperBaseY + upperFH, balcW, balcD, fv > 0 ? 0 : Math.PI);

  const hoistProj = Math.min(0.92, Math.max(0.45, frontMargin - 0.28));
  const hoistY = eaveY - 0.55;
  const pulleyV = frontV + fv * (hoistProj - 0.12);
  k.box(counterBayU, frontV + fv * (hoistProj * 0.5), hoistY, 0.16, hoistProj, 0.18, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
  k.box(counterBayU, pulleyV, hoistY - 0.24, 0.18, 0.18, 0.28, BAKERY_COLORS.ironDark, undefined, undefined, 0, true);
  k.cyl(counterBayU, pulleyV, hoistY - 0.26, 0.13, 0.24, TG_ROMAN_PALETTE.agedOak, 8, 0.13, TG_SURF.timberGrain, PLAIN_SURF, true);
  const ropeH = Math.max(0.6, upperFH * 0.46);
  k.cyl(counterBayU, pulleyV, hoistY - 0.26 - ropeH, 0.028, ropeH, TG_ROMAN_PALETTE.awningLinen, 6, 0.028, PLAIN_SURF, PLAIN_SURF, true);
  k.box(counterBayU, pulleyV, hoistY - 0.26 - ropeH - 0.42, 0.42, 0.36, 0.44, TG_ROMAN_PALETTE.awningLinen, TG_SURF.linenCloth, undefined, 0.12, true);

  // Crowning travertine eaves cornice + Tiny Glade sagging 6-swatch kiln terracotta roof
  k.box(0, bodyCenterV, eaveY - 0.18, bodyW + cornicePad, bodyD + cornicePad, 0.2, TG_ROMAN_PALETTE.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
  k.saggingGableRoof(0, bodyCenterV, eaveY, bodyW, bodyD, roofH, {
    roofColor,
    gableWallColor: wallColor,
    sagAmount: Math.min(0.24, roofH * 0.1),
    eaveOverhang,
    segments: bodyW > 11 ? 3 : 2,
    antefixes: true,
  });

  // 6. Cozy Tiny Glade botanical & hearth-life storytelling touches (strictly anchored on solid masonry)
  k.climbingIvy(
    -bodyW * 0.5,
    bodyCenterV - fv * (bodyD * 0.15),
    floorY + 0.2,
    Math.min(groundH + upperFH * 0.85, 6.2),
    Math.PI
  );
  k.mossCushions(-bodyW * 0.5 + 0.04, bodyCenterV, floorY + 0.04, 0.08, bodyD * 0.62, 4, 0.22);
  k.mossCushions(millSpanU, canopyV, upperBaseY + 0.18, millSpanW * 0.7, 0.22, 3, 0.22);

  // Potted Mediterranean sweet laurel (*Laurus nobilis*) flanking the left shop pier
  const potU = -bodyW * 0.5 + 0.28;
  const potV = frontV + fv * Math.max(0.26, Math.min(0.6, frontMargin - 0.34));
  k.cyl(potU, potV, floorY, 0.19, 0.38, BAKERY_COLORS.terracottaPot, 8, 0.26, PLAIN_SURF, PLAIN_SURF, true);
  k.dome(potU, potV, floorY + 0.36, 0.3, 0.44, BAKERY_COLORS.laurelLeaf, 8, TG_SURF.shrubFoliage, true);

  return {
    solids: k.out,
    chimneys: [chimneyTop],
  };
}

export const VERNACULAR_SHARD_V04: VernacularBlueprint[] = [
  {
    meta: {
      id: "vernacular:rome:v04-roman-pistrinum-bakery",
      title: "Roman Urban Pistrinum Bakery & Millhouse",
      latinName: "Pistrinum cum Furno et Cenaculis",
      category: "vernacular",
      culture: "roman",
      eraSpan: [-171, 476],
      dimensionsM: [13.6, 12.6, 14.0],
      materials: [
        "Opus testaceum fired Roman brick",
        "Tivoli travertine piers, thresholds & corner quoins",
        "Vesicular leucititic basalt hourglass molae & silex paving",
        "Warm ochre limewash intonaco stucco",
        "6-swatch Campanian kiln-fired tegulae terracotta",
        "Aged oak timber beams, bread counter & maenianum balcony",
      ],
      tinyGladeDetails: [
        "Open street-front brick & travertine pier arcade looking directly into basalt-paved mill bay",
        "Multi-part volcanic basalt hourglass molae asinariae with flour-dusted brick pedestals & oak draft bars",
        "Domed opus testaceum furnus bread oven with arched ash-pit, glowing embers, wooden peel & smoking roof chimney",
        "Timber taberna bread counter stacked with round panis quadratus loaves, wicker baskets & hanging baker's guild sign",
        "3-storey quoined miller's quarters with cantilevered maenianum balcony, grain-hoist trochlea & sagging 6-swatch kiln roof",
        "Climbing Hedera ivy on corner quoins, damp plinth bryophyte moss cushions & potted laurel",
      ],
      historicalSources: [
        "Ostia Antica Caseggiato dei Molini (Regio I, Insula III, 1; Hadrianic c. 120–130 CE)",
        "Pompeii Bakery of Modestus (VII.1.36–37) & Pistrinum of Popidius Priscus (VII.2.20)",
        "Tomb of M. Vergilius Eurysaces, Porta Maggiore (c. 30–20 BCE; CIL VI 1958; Claridge Rome; LTUR IV s.v. Pistrina)",
        "Lanciani FUR; Platner-Ashby (Topographical Dictionary of Ancient Rome); Regionary Catalogues (254–274 urban pistrina)",
        "Vitruvius, De Architectura 2.8 & 10.5.2 (opus latericium masonry & rotary grain mills)",
      ],
      districtTag: "Subura / Emporium / Transtiberim",
      audit: {
        passed: true,
        auditedBy: "critic-c12",
        vertexCount: 10984,
        triangleCount: 5220,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Grounded previously floating awning posts onto travertine padstones with oak wall brackets and alternating linen stripes; resolved 2-bay rear mola vs machina pistoria kneader collision; joined upper grain-hoist trochlea with iron clevis and suspended wheat sack; moved climbing ivy onto solid left masonry flank clear of open mill arches.",
      },
    },
    cultures: ["roman"],
    matches: (ctx) =>
      ctx.w >= 5.5 &&
      ctx.d >= 5.5 &&
      (ctx.trade === "pistrinum" ||
        ctx.trade === "baker" ||
        (!ctx.trade &&
          (ctx.shop || ctx.use === "commercial" || ctx.use === "market"))),
    weight: 4.5,
    build: buildRomanPistrinum,
  },
];
