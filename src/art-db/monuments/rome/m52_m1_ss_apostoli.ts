// Tiny Glade 3D Monument Blueprints — Rome Shard M52
// Early Christian & Medieval Roman Basilicas & Sanctuaries:
//   1. Santi Apostoli (`m1-ss-apostoli`) — Byzantine-foundation basilica with 1475 two-storey portico
//   2. San Teodoro al Palatino (`m1-s-teodoro`) — Brick rotunda church built in the Horrea Agrippiana ruins
//   3. San Paolo fuori le Mura (`m1-s-paolo-fuori`) — Colossal five-aisled imperial basilica & quadriporticus
//   4. San Lorenzo fuori le Mura (`m1-s-lorenzo-fuori`) — Fused Pelagian & Honorian double basilica + cloister

import { makeFacadeSurf, TG_ROMAN_PALETTE, TG_SURF, TgCityKit } from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { FACADE, mix, shade, type Solid } from "@/worlds/cities/engine/solids";

// --- Shared Roman Basilica Architectural Helpers --------------------------------------------------

/** Gilt-bronze Latin cross on an orb pedestal crowning basilica gables, domes, and campanili. */
function addCrossFinial(k: TgCityKit, u: number, v: number, y: number, scale = 1.0): void {
  const s = Math.max(0.5, scale);
  const gold = TG_ROMAN_PALETTE.giltBronze;
  k.cyl(u, v, y, 0.22 * s, 0.28 * s, gold, 8, 0.14 * s, undefined, undefined, true);
  k.box(u, v, y + 0.24 * s, 0.14 * s, 0.14 * s, 1.55 * s, gold, undefined, undefined, 0, true);
  k.box(u, v, y + 1.18 * s, 0.14 * s, 0.96 * s, 0.15 * s, gold, undefined, undefined, 0, true);
}

/** Stepped marble/travertine entry stairs descending outward toward `+u` from `baseU`. */
function addEntrySteps(k: TgCityKit, baseU: number, v: number, y: number, depth: number, width: number, height: number, steps: number, color: string): void {
  const n = Math.max(2, Math.round(steps));
  for (let i = 0; i < n; i++) {
    const run = depth * (1 - i / n);
    k.box(baseU + run * 0.5, v, y, run, width, (height * (i + 1)) / n, color, undefined, TG_SURF.marblePaving);
  }
}

/** Recessed bronze basilica portal with travertine doorcase, molded lintel, and center mullion. */
function addBasilicaPortal(k: TgCityKit, u: number, v: number, y: number, doorW: number, doorH: number, trimC: string): void {
  const dw = Math.max(1.2, doorW);
  const dh = Math.max(2.2, doorH);
  k.box(u + 0.12, v, y, 0.42, dw + 0.85, dh + 0.52, trimC, TG_SURF.travertineAshlar, undefined, 0, true);
  k.box(u + 0.22, v, y + dh + 0.36, 0.62, dw + 1.22, 0.34, shade(trimC, 1.05), TG_SURF.travertineAshlar, undefined, 0, true);
  k.box(u + 0.2, v, y + 0.08, 0.24, dw, dh, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
  k.box(u + 0.26, v, y + 0.08, 0.08, 0.1, dh, TG_ROMAN_PALETTE.agedBronze, undefined, undefined, 0, true);
}

/** Semicircular brick tribune apse with travertine cornice ring and kiln-terracotta half-dome. */
function addApseDrum(k: TgCityKit, u: number, v: number, y: number, r: number, h: number, brickC: string, trimC: string, roofC: string, seg = 20, giltBand = false): void {
  k.cyl(u, v, y, r, h, brickC, seg, undefined, TG_SURF.opusTestaceum);
  k.ring(u, v, y + h - 0.46, r + 0.3, r + 0.3, 0.54, 0.46, trimC, { a0: Math.PI * 0.5, a1: Math.PI * 1.5, seg, surf: TG_SURF.travertineAshlar });
  if (giltBand) {
    k.ring(u, v, y + h - 0.72, r + 0.12, r + 0.12, 0.24, 0.22, TG_ROMAN_PALETTE.giltBronze, { a0: Math.PI * 0.55, a1: Math.PI * 1.45, seg: 16, detail: true });
  }
  k.dome(u, v, y + h, r + 0.2, r * 0.42, shade(roofC, 0.92), seg, TG_SURF.terracottaRoof);
}

/** Quoined brick basilica nave with clerestory pilasters, sagging 6-swatch kiln roof & paired side aisles. */
function addBasilicaShell(
  k: TgCityKit,
  u0: number,
  u1: number,
  vC: number,
  baseY: number,
  naveW: number,
  naveH: number,
  naveRoofH: number,
  aisleTiers: readonly { w: number; hFrac: number; shadeF: number }[],
  brickC: string,
  trimC: string,
  roofC: string,
  gableWallC: string,
  clerestoryBays: number
): void {
  const len = Math.max(6, u1 - u0);
  const uM = (u0 + u1) * 0.5;
  const segs = len > 36 ? 4 : 3;

  k.quoinedWallBox(uM, vC, baseY, len, naveW, naveH, { wallColor: brickC, quoinColor: trimC, surf: TG_SURF.opusTestaceum, floors: 3, quoins: true });
  k.saggingGableRoof(uM, vC, baseY + naveH, len, naveW, naveRoofH, { roofColor: roofC, gableWallColor: gableWallC, segments: segs, eaveOverhang: 0.38, antefixes: true });

  // Clerestory pilasters, dark arched casement recesses, and travertine eaves cornice along both nave flanks
  const nB = Math.max(3, Math.round(clerestoryBays));
  const bayW = (len - 2.0) / nB;
  const winW = Math.max(0.7, Math.min(1.9, bayW * 0.36));
  for (const sv of [-1, 1]) {
    k.box(uM, vC + sv * (naveW * 0.5 + 0.16), baseY + naveH - 0.34, len + 0.24, 0.38, 0.32, trimC, TG_SURF.travertineAshlar, undefined, 0, true);
    for (let i = 0; i <= nB; i++) {
      const pu = u0 + 1.0 + i * bayW;
      k.box(pu, vC + sv * (naveW * 0.5 + 0.11), baseY + naveH * 0.44, 0.44, 0.24, naveH * 0.54, shade(brickC, 0.91), TG_SURF.opusTestaceum, undefined, 0, true);
      if (i < nB) {
        const wu = pu + bayW * 0.5;
        k.box(wu, vC + sv * (naveW * 0.5 + 0.06), baseY + naveH * 0.56, winW + 0.24, 0.14, naveH * 0.28 + 0.22, trimC, undefined, undefined, 0, true);
        k.box(wu, vC + sv * (naveW * 0.5 + 0.1), baseY + naveH * 0.57, winW, 0.14, naveH * 0.26, "#342d37", undefined, undefined, 0, true);
      }
    }
  }

  // Cascading lower side aisles (1 tier for 3-aisled basilicas, 2 tiers for 5-aisled imperial basilicas)
  let accOffset = naveW * 0.5;
  for (const tier of aisleTiers) {
    const ah = naveH * tier.hFrac;
    const aRoofH = Math.max(0.8, tier.w * 0.22);
    for (const sv of [-1, 1]) {
      const av = vC + sv * (accOffset + tier.w * 0.5);
      k.quoinedWallBox(uM, av, baseY, len * 0.97, tier.w, ah, { wallColor: shade(brickC, tier.shadeF), quoinColor: trimC, surf: TG_SURF.opusTestaceum, floors: 2, quoins: true });
      k.saggingGableRoof(uM, av, baseY + ah, len * 0.96, tier.w, aRoofH, { roofColor: shade(roofC, 0.94), gableWallColor: shade(brickC, tier.shadeF), segments: segs, eaveOverhang: 0.22 });
    }
    accOffset += tier.w;
  }
}

/** Medieval Roman brick campanile with travertine stringcourses, bifora/trifora belfries & tiled cap. */
function addRomanCampanile(
  k: TgCityKit,
  u: number,
  v: number,
  y: number,
  width: number,
  totalH: number,
  brickC: string,
  trimC: string,
  roofC: string,
  belfryTiers = 3,
  columnarLantern = false
): void {
  const tw = Math.max(3.6, width);
  const th = Math.max(12, totalH);
  const socleH = Math.min(1.5, th * 0.06);
  const shaftH = th * 0.48;
  const tiers = Math.max(2, Math.min(4, belfryTiers));
  const belfryH = th * 0.34;
  const tierH = belfryH / tiers;

  k.box(u, v, y, tw + 0.48, tw + 0.48, socleH, shade(trimC, 0.94), TG_SURF.travertineAshlar);
  k.quoinedWallBox(u, v, y + socleH, tw, tw, shaftH, { wallColor: brickC, quoinColor: trimC, surf: TG_SURF.opusTestaceum, floors: Math.max(2, Math.round(shaftH / 5.0)), quoins: true });

  const bBaseY = y + socleH + shaftH;
  const nArches = tw >= 6.0 ? 3 : 2;
  const baySpan = (tw * 0.88) / nArches;
  const aw = Math.max(0.55, baySpan * 0.56);
  const ah = Math.max(0.6, Math.min(tierH * 0.5, tierH - aw * 0.55 - 0.32));

  k.box(u, v, bBaseY, tw - 0.85, tw - 0.85, belfryH, "#382d2d");
  for (let t = 0; t < tiers; t++) {
    const ty = bBaseY + t * tierH;
    k.box(u, v, ty - 0.12, tw + 0.5, tw + 0.5, 0.26, trimC, TG_SURF.travertineAshlar, undefined, 0, true);
    const fOff = tw * 0.5 - 0.22;
    for (const [du, dv, turn] of [[0, fOff, 0], [0, -fOff, Math.PI], [fOff, 0, Math.PI / 2], [-fOff, 0, -Math.PI / 2]] as const) {
      k.arcade(u + du, v + dv, ty + 0.14, tw, 0.44, tierH - 0.18, nArches, aw, ah, brickC, turn, TG_SURF.opusTestaceum);
    }
    for (let m = 1; m < nArches; m++) {
      const mOff = -tw * 0.44 + m * baySpan;
      const colR = Math.max(0.11, tw * 0.022);
      k.col(u + mOff, v + fOff + 0.05, ty + 0.2, colR, ah + 0.12, "plain", TG_ROMAN_PALETTE.carraraMarble, undefined, true);
      k.col(u + mOff, v - fOff - 0.05, ty + 0.2, colR, ah + 0.12, "plain", TG_ROMAN_PALETTE.carraraMarble, undefined, true);
      k.col(u + fOff + 0.05, v + mOff, ty + 0.2, colR, ah + 0.12, "plain", TG_ROMAN_PALETTE.carraraMarble, undefined, true);
      k.col(u - fOff - 0.05, v + mOff, ty + 0.2, colR, ah + 0.12, "plain", TG_ROMAN_PALETTE.carraraMarble, undefined, true);
    }
  }

  const topY = bBaseY + belfryH;
  k.box(u, v, topY, tw + 0.62, tw + 0.62, 0.36, trimC, TG_SURF.travertineAshlar);
  const capH = Math.max(2.2, th * 0.12);
  if (columnarLantern) {
    const lanR = tw * 0.36;
    const lanH = capH * 0.72;
    k.cyl(u, v, topY + 0.36, lanR * 0.72, lanH, shade(trimC, 0.92), 12, undefined, TG_SURF.travertineAshlar);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      k.col(u + Math.cos(a) * lanR, v + Math.sin(a) * lanR, topY + 0.36, Math.max(0.14, tw * 0.03), lanH, "corinthian", TG_ROMAN_PALETTE.carraraMarble, undefined, true);
    }
    k.bellConicalRoof(u, v, topY + 0.36 + lanH, lanR * 1.12, capH * 0.85, roofC, TG_SURF.terracottaRoof, 16);
    addCrossFinial(k, u, v, topY + 0.36 + lanH + capH * 0.85, 0.85);
  } else {
    k.pyr(u, v, topY + 0.36, tw + 0.68, tw + 0.68, capH, roofC, TG_SURF.terracottaRoof);
    addCrossFinial(k, u, v, topY + 0.36 + capH, 0.85);
  }
}

// --- 1. Santi Apostoli (`m1-ss-apostoli`) ---------------------------------------------------------

function buildSantiApostoli(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const [L, W, H, y] = [Math.max(28, ctx.p.L), Math.max(18, ctx.p.W), Math.max(14, ctx.p.H), ctx.p.y];
  const brick = mix(TG_ROMAN_PALETTE.opusBrick, TG_ROMAN_PALETTE.limewashApricot, 0.22);
  const trav = TG_ROMAN_PALETTE.travertine;
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const plaster = TG_ROMAN_PALETTE.limewashCream;
  const roofC = k.pickKilnTile();
  const plinthH = Math.min(1.05, H * 0.044);
  const topY = y + plinthH;

  // Grounded travertine precinct podium & Piazza Santi Apostoli steps (+u)
  k.box(0, 0, y, L * 0.96, W * 0.92, plinthH, shade(trav, 0.95), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  addEntrySteps(k, L * 0.435, 0, y, L * 0.05, W * 0.84, plinthH, 4, shade(marble, 0.96));

  // Signature 1475 two-storey nine-bay Renaissance portico loggia (Baccio Pontelli / Sixtus IV)
  const [portD, portU, portW] = [L * 0.13, L * 0.37, W * 0.86];
  const portFrontU = portU + portD * 0.5;
  const [lowerH, upperH, bays] = [H * 0.34, H * 0.28, 9];
  const bayW = portW / bays;
  const aw = Math.max(0.9, bayW * 0.62);
  const lowerAh = Math.max(1.2, Math.min(lowerH * 0.56, lowerH - aw * 0.55 - 0.45));
  const upperAh = Math.max(1.0, Math.min(upperH * 0.52, upperH - aw * 0.55 - 0.4));

  k.box(portU - portD * 0.18, 0, topY, portD * 0.62, portW * 0.96, lowerH, shade(plaster, 0.78), TG_SURF.travertineAshlar);
  k.arcade(portFrontU - 0.55, 0, topY, portW, 1.1, lowerH, bays, aw, lowerAh, trav, Math.PI / 2, TG_SURF.grandAshlar);
  k.colRow(portFrontU + 0.05, -portW * 0.48, portFrontU + 0.05, portW * 0.48, bays + 1, topY, lowerH * 0.92, Math.max(0.24, bayW * 0.075), "corinthian", shade(trav, 1.03));
  k.box(portU, 0, topY + lowerH, portD + 0.75, portW + 0.75, 0.65, shade(trav, 1.04), TG_SURF.travertineAshlar);

  const upperY = topY + lowerH + 0.65;
  k.box(portU - portD * 0.08, 0, upperY, portD * 0.82, portW * 0.98, upperH, plaster, makeFacadeSurf(FACADE.domus, upperH, upperY, bayW, false));
  k.arcade(portFrontU - 0.42, 0, upperY, portW, 0.84, upperH, bays, aw * 0.86, upperAh, shade(trav, 1.02), Math.PI / 2, TG_SURF.travertineAshlar);
  k.box(portU, 0, upperY + upperH, portD + 0.9, portW + 0.9, 0.72, shade(trav, 1.06), TG_SURF.grandAshlar);

  // Crowning parapet balustrade with Apostle statues + central Valadier pediment & Christ statue
  const balY = upperY + upperH + 0.72;
  k.box(portFrontU - 0.1, 0, balY, 0.48, portW + 0.2, 1.0, marble, TG_SURF.travertineAshlar, undefined, 0, true);
  k.gable(portU, 0, balY, portD * 0.88, portW * 0.28, H * 0.13, roofC, TG_SURF.terracottaRoof, marble);
  k.statue(portFrontU - 0.05, 0, balY + H * 0.13, Math.min(2.3, H * 0.095), TG_ROMAN_PALETTE.giltBronze, false, false);
  for (let i = 0; i < bays; i++) {
    if (i >= 3 && i <= 5) continue;
    k.statue(portFrontU - 0.05, -portW * 0.44 + (i * portW * 0.88) / Math.max(1, bays - 1), balY + 1.0, Math.min(2.15, H * 0.09), marble, false, false);
  }

  // Three bronze portals behind portico + three-aisled brick nave & Colonna/Bessarion side chapels
  const naveFrontU = portU - portD * 0.5;
  addBasilicaPortal(k, naveFrontU, 0, topY, Math.min(3.8, W * 0.09), lowerH * 0.72, marble);
  for (const sv of [-1, 1]) addBasilicaPortal(k, naveFrontU, sv * W * 0.27, topY, Math.min(2.4, W * 0.06), lowerH * 0.56, trav);

  const apseJoinU = -L * 0.34;
  const naveL = Math.max(8, naveFrontU - apseJoinU);
  const naveU = (naveFrontU + apseJoinU) * 0.5;
  const [naveW, aisleW, naveH] = [W * 0.42, W * 0.2, H * 0.72];
  const naveRoofH = Math.min(H * 0.24, naveW * 0.22);
  addBasilicaShell(k, apseJoinU, naveFrontU, 0, topY, naveW, naveH, naveRoofH, [{ w: aisleW, hFrac: 0.52, shadeF: 0.97 }], brick, trav, roofC, brick, Math.round(naveL / 6.2));
  addCrossFinial(k, naveFrontU - 0.2, 0, topY + naveH + naveRoofH, 0.95);

  for (const sv of [-1, 1]) {
    for (let c = 0; c < 3; c++) {
      const cu = apseJoinU + naveL * (0.22 + c * 0.28);
      const chapW = Math.min(L * 0.11, naveL * 0.2);
      const chapV = sv * (naveW * 0.5 + aisleW + W * 0.024);
      k.box(cu, chapV, topY, chapW, W * 0.052, naveH * 0.45, shade(brick, 0.93), TG_SURF.opusTestaceum);
      k.hip(cu, chapV, topY + naveH * 0.45, chapW + 0.3, W * 0.064, aisleW * 0.15, k.pickKilnTile(), TG_SURF.terracottaRoof);
    }
  }

  // Semicircular Byzantine-Renaissance tribune apse, flanking sacristies, campanile & cozy flora
  const apseR = Math.min(naveW * 0.45, L * 0.13);
  addApseDrum(k, apseJoinU, 0, topY, apseR, naveH * 0.82, brick, trav, roofC, 20);
  for (const sv of [-1, 1]) {
    k.quoinedWallBox(apseJoinU - L * 0.045, sv * W * 0.27, topY, L * 0.11, W * 0.2, naveH * 0.46, { wallColor: shade(brick, 0.95), quoinColor: trav, surf: TG_SURF.opusTestaceum, floors: 2 });
    k.hip(apseJoinU - L * 0.045, sv * W * 0.27, topY + naveH * 0.46, L * 0.116, W * 0.21, aisleW * 0.16, k.pickKilnTile(), TG_SURF.terracottaRoof);
  }
  addRomanCampanile(k, -L * 0.315, W * 0.38, topY, Math.min(W * 0.135, L * 0.082), H * 1.24, brick, trav, roofC, 2, false);
  k.mossCushions(apseJoinU - apseR * 0.65, 0, topY, 2.4, apseR * 1.2, 6, 0.48);
  k.climbingIvy(naveU - naveL * 0.2, -(naveW * 0.5 + aisleW + 0.14), topY, naveH * 0.42, -Math.PI / 2);
  k.climbingIvy(naveU + naveL * 0.18, -(naveW * 0.5 + aisleW + 0.14), topY, naveH * 0.36, -Math.PI / 2);
  for (const sv of [-1, 1]) k.cypress(-L * 0.43, sv * W * 0.4, topY, Math.min(8.2, H * 0.34));
  return k.out;
}

// --- 2. San Teodoro al Palatino (`m1-s-teodoro`) --------------------------------------------------

function buildSanTeodoro(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const [L, W, H, y] = [Math.max(20, ctx.p.L), Math.max(12, ctx.p.W), Math.max(9, ctx.p.H), ctx.p.y];
  const [brick, brickDark, trav, marble, limewash] = [TG_ROMAN_PALETTE.opusBrick, TG_ROMAN_PALETTE.opusBrickDark, TG_ROMAN_PALETTE.travertine, TG_ROMAN_PALETTE.carraraMarble, TG_ROMAN_PALETTE.limewashOchre];
  const roofC = k.pickKilnTile();
  const plinthH = Math.min(0.65, H * 0.045);
  const topY = y + plinthH;

  // Grounded cobble-and-travertine sanctuary terrace tucked below the Palatine
  k.box(0, 0, y, L * 0.96, W * 0.92, plinthH, shade(trav, 0.92), TG_SURF.travertineAshlar, TG_SURF.cobbleCourt);

  // Columnless brick rotunda drum (order: none, columns: 0) with external buttresses & clerestory
  const rotR = Math.min(W * 0.41, L * 0.215);
  const rotU = -L * 0.14;
  const socleH = Math.min(1.0, H * 0.072);
  const drumH = H * 0.53;
  const drumTopY = topY + socleH + drumH;

  k.cyl(rotU, 0, topY, rotR + 0.4, socleH, shade(trav, 0.96), 28, undefined, TG_SURF.travertineAshlar);
  k.cyl(rotU, 0, topY + socleH, rotR, drumH, brick, 28, undefined, TG_SURF.opusTestaceum);
  for (let i = 0; i < 12; i++) {
    if (i === 0 || i === 6) continue;
    const a = (i / 12) * Math.PI * 2;
    k.box(rotU + Math.cos(a) * (rotR + 0.08), Math.sin(a) * (rotR + 0.08), topY + socleH, 0.52, 0.4, drumH * 0.94, shade(brick, 0.91), TG_SURF.opusTestaceum, undefined, a, true);
  }
  k.ellipseArcadeTier(rotU, 0, topY + socleH + drumH * 0.58, rotR + 0.16, rotR + 0.16, drumH * 0.34, 12, 0.3, shade(brick, 0.95), { archW: 0.32, archH: 0.38, surf: TG_SURF.opusTestaceum });
  k.ring(rotU, 0, drumTopY - 0.34, rotR + 0.48, rotR + 0.48, 0.76, 0.44, trav, { seg: 28, surf: TG_SURF.travertineAshlar });

  // Stepped lead-and-terracotta dome & Rossellino octagonal lantern with bell-flared cap
  const domeH = H * 0.29;
  k.steppedDome(rotU, 0, drumTopY + 0.05, rotR * 0.94, domeH, { stepCount: 3, domeColor: mix(TG_ROMAN_PALETTE.leadDome, roofC, 0.28), stepColor: shade(brick, 0.96), seg: 28 });
  const [lanY, lanR, lanH] = [drumTopY + domeH - 0.2, Math.max(1.2, rotR * 0.22), Math.max(1.4, H * 0.14)];
  k.cyl(rotU, 0, lanY, lanR, lanH, limewash, 8, undefined, makeFacadeSurf(FACADE.tower, lanH, lanY, 1.5, false));
  k.bellConicalRoof(rotU, 0, lanY + lanH, lanR * 1.15, lanH * 0.72, roofC, TG_SURF.terracottaRoof, 12);
  addCrossFinial(k, rotU, 0, lanY + lanH + lanH * 0.72, 0.65);

  // 6th-century Byzantine mosaic semicircular eastern apse (-u) & rear brick bell-cote
  const apseR = Math.min(rotR * 0.44, L * 0.11);
  const apseU = rotU - rotR * 0.86;
  addApseDrum(k, apseU, 0, topY + socleH * 0.7, apseR, drumH * 0.82, brickDark, trav, roofC, 18, true);
  k.arcade(rotU - rotR * 0.68, rotR * 0.52, drumTopY, 2.2, 0.48, 2.4, 1, 1.0, 1.15, brick, Math.PI * 0.25, TG_SURF.opusTestaceum, true);
  k.gable(rotU - rotR * 0.68, rotR * 0.52, drumTopY + 2.4, 2.4, 0.68, 0.65, roofC, TG_SURF.terracottaRoof, brick, Math.PI * 0.25, true);

  // Entrance vestibule porch & sunken forecourt atrium in the Horrea Agrippiana granary ruins (+u)
  const [porchU, porchD, porchW, porchH] = [rotU + rotR + L * 0.032, L * 0.075, rotR * 0.76, H * 0.36];
  k.quoinedWallBox(porchU, 0, topY, porchD, porchW, porchH, { wallColor: limewash, quoinColor: trav, dadoColor: TG_ROMAN_PALETTE.pompeianOchre, surf: TG_SURF.opusTestaceum, floors: 1 });
  k.saggingGableRoof(porchU, 0, topY + porchH, porchD, porchW, porchW * 0.18, { roofColor: roofC, gableWallColor: trav, segments: 2, eaveOverhang: 0.26 });
  addBasilicaPortal(k, porchU + porchD * 0.5, 0, topY, Math.min(2.4, porchW * 0.36), porchH * 0.72, marble);

  const [courtStartU, courtEndU, courtW, wallH] = [porchU + porchD * 0.5, L * 0.452, W * 0.84, Math.min(3.6, H * 0.25)];
  const courtL = Math.max(4, courtEndU - courtStartU);
  const courtU = (courtStartU + courtEndU) * 0.5;
  k.box(courtU, 0, topY + 0.04, courtL, courtW - 1.2, 0.14, shade(trav, 0.98), undefined, TG_SURF.opusSectileSquare);
  const nGranBays = Math.max(3, Math.round(courtL / 4.2));
  const granBayW = courtL / nGranBays;
  for (const sv of [-1, 1]) {
    const wv = sv * (courtW * 0.5 - 0.45);
    k.arcade(courtU, wv, topY, courtL, 0.9, wallH, nGranBays, granBayW * 0.56, wallH * 0.52, brickDark, 0, TG_SURF.opusTestaceum);
    k.box(courtU, wv, topY + wallH, courtL + 0.24, 1.1, 0.28, trav, TG_SURF.travertineAshlar, undefined, 0, true);
  }
  const gateAw = Math.min(3.0, courtW * 0.18);
  const gateAh = Math.max(0.45, Math.min(wallH * 0.56, wallH * 1.18 - gateAw * 0.5 - 0.35));
  k.arcade(courtEndU - 0.5, 0, topY, courtW, 1.0, wallH * 1.18, 3, gateAw, gateAh, limewash, Math.PI / 2, TG_SURF.travertineAshlar);
  k.saggingGableRoof(courtEndU - 0.5, 0, topY + wallH * 1.18, courtW * 0.44, 1.45, 1.0, { roofColor: roofC, gableWallColor: trav, turn: Math.PI / 2, segments: 2, eaveOverhang: 0.2 });
  addEntrySteps(k, courtEndU, 0, y, L * 0.036, courtW * 0.46, plinthH, 3, trav);

  // Ancient Roman pagan marble altar (ara), Palatine cypresses, stone pine, ruin ivy & moss
  k.box(courtU, 0, topY + 0.16, 2.2, 2.2, 0.34, shade(trav, 0.94), TG_SURF.travertineAshlar, undefined, 0, true);
  k.box(courtU, 0, topY + 0.5, 1.25, 1.25, 1.35, marble, TG_SURF.grandAshlar, undefined, 0, true);
  k.box(courtU, 0, topY + 1.85, 1.48, 1.48, 0.26, shade(marble, 1.04), undefined, undefined, 0, true);
  k.mossCushions(courtU, 0, topY + 0.16, 3.0, 3.0, 5, 0.36);
  k.mossCushions(apseU - apseR * 0.4, 0, topY, 2.2, apseR * 1.3, 5, 0.42);
  k.climbingIvy(courtU - courtL * 0.2, -(courtW * 0.5 - 0.05), topY, wallH * 0.92, -Math.PI / 2);
  k.climbingIvy(rotU - rotR * 0.25, -(rotR + 0.12), topY + socleH, drumH * 0.72, -Math.PI / 2);
  k.cypress(courtU + courtL * 0.26, -courtW * 0.34, topY, Math.min(7.8, H * 0.55));
  k.cypress(courtU + courtL * 0.26, courtW * 0.34, topY, Math.min(7.4, H * 0.52));
  k.stonePine(-L * 0.37, W * 0.32, topY, Math.min(7.2, W * 0.32));
  return k.out;
}

// --- 3. San Paolo fuori le Mura (`m1-s-paolo-fuori`) ----------------------------------------------

function buildSanPaoloFuori(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const [L, W, H, y] = [Math.max(48, ctx.p.L), Math.max(28, ctx.p.W), Math.max(18, ctx.p.H), ctx.p.y];
  const [brick, trav, marble, ochreMosaic] = [TG_ROMAN_PALETTE.opusBrick, TG_ROMAN_PALETTE.travertine, TG_ROMAN_PALETTE.carraraMarble, TG_ROMAN_PALETTE.gialloAntico];
  const roofC = k.pickKilnTile();
  const plinthH = Math.min(1.35, H * 0.045);
  const topY = y + plinthH;

  // Imperial travertine sanctuary terrace on Via Ostiensis
  k.box(0, 0, y, L * 0.97, W * 0.95, plinthH, shade(trav, 0.94), TG_SURF.travertineAshlar, TG_SURF.marblePaving);

  // Monumental Corinthian Quadriporticus Atrium (+u forecourt) with central statue of St. Paul
  const [atrStartU, atrEndU, atrW] = [L * 0.16, L * 0.45, W * 0.86];
  const [atrL, atrU] = [atrEndU - atrStartU, (atrStartU + atrEndU) * 0.5];
  const [galD, galH] = [Math.min(W * 0.095, L * 0.055), H * 0.28];
  const colR = Math.max(0.28, galD * 0.068);

  k.box(atrU, 0, topY + 0.04, atrL - galD * 1.6, atrW - galD * 2.1, 0.14, marble, undefined, TG_SURF.opusSectileSquare);
  k.box(atrU, 0, topY + 0.16, 4.6, 4.6, 0.22, trav, TG_SURF.travertineAshlar, undefined, 0, true);
  k.statue(atrU, 0, topY + 0.18, Math.min(6.4, H * 0.21), marble, false, true);

  const nLongCols = Math.max(6, Math.round((atrL - galD * 2) / 3.8));
  for (const sv of [-1, 1]) {
    const [outerV, innerV] = [sv * (atrW * 0.5 - 0.55), sv * (atrW * 0.5 - galD)];
    k.box(atrU, outerV, topY, atrL, 1.1, galH, brick, TG_SURF.opusTestaceum);
    k.colRow(atrStartU + 1.4, innerV, atrEndU - galD, innerV, nLongCols, topY, galH * 0.88, colR, "corinthian", marble);
    k.box(atrU, innerV, topY + galH * 0.88, atrL - galD * 0.8, 0.9, galH * 0.12, trav, TG_SURF.grandAshlar);
    k.saggingGableRoof(atrU, (outerV + innerV) * 0.5, topY + galH, atrL, galD + 0.45, galD * 0.26, { roofColor: shade(roofC, 0.96), gableWallColor: trav, segments: 3, eaveOverhang: 0.26 });
  }
  const nFrontCols = Math.max(6, Math.round((atrW - galD * 2) / 4.2));
  k.box(atrEndU - 0.55, 0, topY, 1.1, atrW, galH, trav, TG_SURF.grandAshlar);
  k.colRow(atrEndU - galD, -atrW * 0.5 + galD, atrEndU - galD, atrW * 0.5 - galD, nFrontCols, topY, galH * 0.88, colR, "corinthian", marble);
  k.box(atrEndU - galD, 0, topY + galH * 0.88, 0.9, atrW - galD * 1.5, galH * 0.12, trav, TG_SURF.grandAshlar);
  k.saggingGableRoof(atrEndU - galD * 0.5, 0, topY + galH, atrW - 0.6, galD + 0.45, galD * 0.26, { roofColor: roofC, gableWallColor: trav, turn: Math.PI / 2, segments: 3, eaveOverhang: 0.24 });
  k.arcade(atrEndU + 0.05, 0, topY, atrW * 0.34, 1.2, galH * 1.15, 3, Math.min(3.8, atrW * 0.08), galH * 0.66, trav, Math.PI / 2, TG_SURF.grandAshlar);
  addEntrySteps(k, atrEndU + 0.6, 0, y, L * 0.03, atrW * 0.36, plinthH, 4, marble);

  // Columned narthex porch & gleaming gold-mosaic upper basilica façade
  const [naveFrontU, narthexH, narthexW] = [L * 0.1, H * 0.35, W * 0.86];
  const [narthexD, narthexU] = [atrStartU - naveFrontU, (naveFrontU + atrStartU) * 0.5];
  k.colRow(atrStartU - 0.6, -narthexW * 0.46, atrStartU - 0.6, narthexW * 0.46, 10, topY, narthexH * 0.86, Math.max(0.34, colR * 1.12), "corinthian", marble);
  k.box(narthexU, 0, topY + narthexH * 0.86, narthexD + 0.6, narthexW + 0.4, narthexH * 0.14, trav, TG_SURF.grandAshlar);
  k.box(atrStartU - 0.45, 0, topY + narthexH * 0.91, 0.28, narthexW * 0.92, narthexH * 0.07, TG_ROMAN_PALETTE.porphyry, undefined, undefined, 0, true);
  k.saggingGableRoof(narthexU, 0, topY + narthexH, narthexW, narthexD, narthexD * 0.22, { roofColor: shade(roofC, 0.93), gableWallColor: marble, turn: Math.PI / 2, segments: 3, eaveOverhang: 0.22 });
  addBasilicaPortal(k, naveFrontU, 0, topY, Math.min(4.6, W * 0.075), narthexH * 0.72, marble);
  for (const sv of [-1, 1]) addBasilicaPortal(k, naveFrontU, sv * W * 0.22, topY, Math.min(2.8, W * 0.048), narthexH * 0.58, trav);

  // Colossal five-aisled imperial basilica body (central nave + stepped inner & outer aisles)
  const [trFrontU, naveW, innerW, outerW, naveH] = [-L * 0.24, W * 0.33, W * 0.145, W * 0.13, H * 0.76];
  const naveRoofH = Math.min(H * 0.23, naveW * 0.28);
  addBasilicaShell(
    k, trFrontU, naveFrontU, 0, topY, naveW, naveH, naveRoofH,
    [{ w: innerW, hFrac: 0.56, shadeF: 0.97 }, { w: outerW, hFrac: 0.38, shadeF: 0.93 }],
    brick, trav, roofC, ochreMosaic, 10
  );
  k.box(naveFrontU + 0.16, 0, topY + narthexH + 0.8, 0.34, naveW * 0.88, naveH - narthexH - 1.4, ochreMosaic, TG_SURF.travertineAshlar, undefined, 0, true);
  k.box(naveFrontU + 0.26, 0, topY + naveH * 0.62, 0.22, naveW * 0.68, naveH * 0.28, TG_ROMAN_PALETTE.giltBronze, undefined, undefined, 0, true);
  addCrossFinial(k, naveFrontU + 0.2, 0, topY + naveH + naveRoofH, 1.3);

  // Continuous Early Christian cross-transept (T-plan), semicircular apse (-u) & south-east campanile
  const [trBackU, trW, trH] = [-L * 0.36, W * 0.9, naveH * 0.96];
  const [trD, trU] = [trFrontU - trBackU, (trFrontU + trBackU) * 0.5];
  const trRoofH = Math.min(naveRoofH * 0.92, trD * 0.32);
  k.quoinedWallBox(trU, 0, topY, trD, trW, trH, { wallColor: brick, quoinColor: trav, surf: TG_SURF.opusTestaceum, floors: 3 });
  k.saggingGableRoof(trU, 0, topY + trH, trW, trD, trRoofH, { roofColor: roofC, gableWallColor: brick, turn: Math.PI / 2, segments: 4, eaveOverhang: 0.4, antefixes: true });
  for (const sv of [-1, 1]) addCrossFinial(k, trU, sv * (trW * 0.5 + 0.1), topY + trH + trRoofH, 1.0);

  const apseR = Math.min(naveW * 0.44, L * 0.108);
  addApseDrum(k, trBackU, 0, topY, apseR, trH * 0.78, brick, trav, roofC, 24);
  addRomanCampanile(k, -L * 0.42, W * 0.34, topY, Math.min(W * 0.115, L * 0.065), H * 1.44, brick, trav, roofC, 3, true);

  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) k.cypress(atrU + su * (atrL * 0.25), sv * (atrW * 0.26), topY + 0.18, Math.min(9.2, H * 0.3));
  }
  k.stonePine(-L * 0.41, -W * 0.33, topY, Math.min(10.5, W * 0.18));
  k.mossCushions(trBackU - apseR * 0.6, 0, topY, 3.6, apseR * 1.4, 7, 0.52);
  k.climbingIvy(trBackU - apseR * 0.72, -apseR * 0.65, topY, trH * 0.42, Math.PI * 1.22);
  k.climbingIvy((naveFrontU + trFrontU) * 0.5, -(naveW * 0.5 + innerW + outerW + 0.14), topY, naveH * 0.32, -Math.PI / 2);
  return k.out;
}

// --- 4. San Lorenzo fuori le Mura (`m1-s-lorenzo-fuori`) ------------------------------------------

function buildSanLorenzoFuori(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const [L, W, H, y] = [Math.max(36, ctx.p.L), Math.max(22, ctx.p.W), Math.max(14, ctx.p.H), ctx.p.y];
  const brickHon = TG_ROMAN_PALETTE.opusBrick;
  const brickPel = mix(TG_ROMAN_PALETTE.opusBrick, TG_ROMAN_PALETTE.opusBrickDark, 0.48);
  const [trav, marble, roofC] = [TG_ROMAN_PALETTE.travertine, TG_ROMAN_PALETTE.carraraMarble, k.pickKilnTile()];
  const plinthH = Math.min(0.95, H * 0.043);
  const topY = y + plinthH;

  // Grounded Campo Verano precinct terrace; basilica offset to -v so 12th-c. cloister nests on +v
  k.box(0, 0, y, L * 0.97, W * 0.94, plinthH, shade(trav, 0.93), TG_SURF.travertineAshlar, TG_SURF.cobbleCourt);
  const vB = -W * 0.16;

  // Honorius III's 13th-century Romanesque nave (+u half) joined end-to-end onto Pelagius II's church
  const [joinU, honFrontU, honNaveW, honAisleW, honH] = [-L * 0.02, L * 0.3, W * 0.27, W * 0.135, H * 0.74];
  const honTotalW = honNaveW + honAisleW * 2;
  const honRoofH = Math.min(H * 0.22, honNaveW * 0.28);
  addBasilicaShell(k, joinU, honFrontU, vB, topY, honNaveW, honH, honRoofH, [{ w: honAisleW, hFrac: 0.52, shadeF: 0.96 }], brickHon, trav, roofC, brickHon, Math.round((honFrontU - joinU) / 5.4));
  k.box(honFrontU + 0.12, vB, topY + honH * 0.88, 0.22, honNaveW * 0.92, 0.52, TG_ROMAN_PALETTE.gialloAntico, undefined, undefined, 0, true);
  for (const dv of [-0.28, 0, 0.28]) k.box(honFrontU + 0.14, vB + dv * honNaveW, topY + honH * 0.6, 0.22, 1.05, honH * 0.22, "#352e38", undefined, undefined, 0, true);
  addCrossFinial(k, honFrontU + 0.15, vB, topY + honH + honRoofH, 1.0);

  // Vassalletto's iconic 13th-century six-column Ionic portico with Cosmatesque porphyry frieze & lions
  const [portD, portW, portH] = [L * 0.075, honTotalW * 0.94, H * 0.34];
  const portU = honFrontU + portD * 0.5;
  k.box(portU, vB, topY, portD + 0.8, portW + 0.8, 0.55, marble, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  k.colRow(honFrontU + portD - 0.55, vB - portW * 0.44, honFrontU + portD - 0.55, vB + portW * 0.44, 6, topY + 0.55, portH * 0.76, Math.max(0.26, portW * 0.015), "ionic", marble);
  const entY = topY + 0.55 + portH * 0.76;
  k.box(portU, vB, entY, portD + 0.35, portW + 0.3, portH * 0.12, marble, TG_SURF.grandAshlar);
  k.box(honFrontU + portD - 0.22, vB, entY + portH * 0.12, 0.38, portW + 0.22, portH * 0.09, TG_ROMAN_PALETTE.porphyry, undefined, undefined, 0, true);
  k.box(honFrontU + portD - 0.15, vB, entY + portH * 0.15, 0.18, portW * 0.92, portH * 0.04, TG_ROMAN_PALETTE.giltBronze, undefined, undefined, 0, true);
  k.box(portU, vB, entY + portH * 0.21, portD + 0.65, portW + 0.6, portH * 0.08, shade(marble, 1.05), TG_SURF.travertineAshlar);
  k.saggingGableRoof(portU, vB, entY + portH * 0.29, portW + 0.2, portD + 0.2, portD * 0.22, { roofColor: k.pickKilnTile(), gableWallColor: marble, turn: Math.PI / 2, segments: 2, eaveOverhang: 0.2 });
  addBasilicaPortal(k, honFrontU, vB, topY + 0.55, Math.min(3.4, honNaveW * 0.25), portH * 0.68, marble);
  for (const sv of [-1, 1]) k.box(honFrontU + 1.15, vB + sv * Math.min(2.3, honNaveW * 0.18), topY + 0.55, 1.15, 0.52, 0.85, shade(marble, 0.96), undefined, undefined, 0, true);
  addEntrySteps(k, honFrontU + portD + 0.4, vB, topY, 2.2, portW * 0.65, 0.55, 3, marble);

  // Piazza di San Lorenzo forecourt & monolithic granite Honorary Column of St. Lawrence (+u)
  const [colU, colH] = [L * 0.435, Math.min(9.5, H * 0.44)];
  k.box(colU, vB, topY, 3.2, 3.2, 0.8, trav, TG_SURF.travertineAshlar);
  k.box(colU, vB, topY + 0.8, 2.2, 2.2, 1.8, marble, TG_SURF.grandAshlar);
  k.col(colU, vB, topY + 2.6, 0.44, colH, "corinthian", "#9e8f86");
  k.statue(colU, vB, topY + 2.6 + colH, 2.2, TG_ROMAN_PALETTE.agedBronze, false, false);

  // Pelagius II's narrower, stepped-down 6th-century Byzantine basilica (-u half) & eastern sanctuary
  const [pelBackU, pelNaveW, pelAisleW, pelH] = [-L * 0.42, W * 0.225, W * 0.105, H * 0.63];
  const pelRoofH = Math.min(H * 0.19, pelNaveW * 0.27);
  addBasilicaShell(k, pelBackU, joinU, vB, topY, pelNaveW, pelH, pelRoofH, [{ w: pelAisleW, hFrac: 0.58, shadeF: 0.95 }], brickPel, shade(trav, 0.94), shade(roofC, 0.91), brickPel, Math.round((joinU - pelBackU) / 5.2));
  k.quoinedWallBox(pelBackU - L * 0.024, vB, topY, L * 0.048, pelNaveW * 0.78, pelH * 0.84, { wallColor: brickPel, quoinColor: trav, surf: TG_SURF.opusTestaceum, floors: 2 });
  k.hip(pelBackU - L * 0.024, vB, topY + pelH * 0.84, L * 0.056, pelNaveW * 0.82, pelRoofH * 0.65, shade(roofC, 0.88), TG_SURF.terracottaRoof);
  addRomanCampanile(k, -L * 0.35, W * 0.175, topY, Math.min(W * 0.12, L * 0.06), H * 1.46, brickHon, trav, roofC, 3, false);

  // Adjacent 12th-century Monastic Cloister (`Chiostro di San Lorenzo`, 1187-1191, +v flank)
  const [clU0, clU1, clV0, clV1] = [-L * 0.25, L * 0.24, W * 0.135, W * 0.445];
  const [clL, clU, clW, clV] = [clU1 - clU0, (clU0 + clU1) * 0.5, clV1 - clV0, (clV0 + clV1) * 0.5];
  const [clGal, clH] = [Math.min(3.5, clW * 0.23), Math.min(4.5, H * 0.21)];

  k.gardenBed(clU, clV, topY + 0.04, clL - clGal * 2, clW - clGal * 2, { earthHeight: 0.12, density: 0.9 });
  k.ring(clU, clV, topY + 0.16, 1.35, 1.35, 0.38, 1.05, trav, { seg: 8, surf: TG_SURF.travertineAshlar, detail: true });
  k.cyl(clU, clV, topY + 0.16, 0.98, 0.68, TG_ROMAN_PALETTE.ceruleanWater, 12, undefined, undefined, undefined, true);
  const clBays = Math.max(5, Math.round((clL - clGal) / 3.4));
  const clEndBays = Math.max(3, Math.round(clW / 3.5));
  const clEndAw = Math.min(1.5, ((clW - clGal) / clEndBays) * 0.62);
  for (const walkV of [clV0 + clGal, clV1 - clGal]) {
    k.arcade(clU, walkV, topY, clL - clGal * 1.2, 0.62, clH, clBays, 1.6, clH * 0.55, brickHon, 0, TG_SURF.opusTestaceum);
  }
  k.saggingGableRoof(clU, clV0 + clGal * 0.5, topY + clH, clL - clGal * 0.4, clGal, clGal * 0.24, { roofColor: shade(roofC, 0.95), gableWallColor: brickHon, segments: 3, eaveOverhang: 0.18 });
  k.quoinedWallBox(clU, clV1 - clGal * 0.5, topY, clL, clGal, clH * 1.65, { wallColor: shade(brickHon, 0.96), quoinColor: trav, surf: makeFacadeSurf(FACADE.domus, clH * 0.82, topY, 3.4, true), floors: 2 });
  k.saggingGableRoof(clU, clV1 - clGal * 0.5, topY + clH * 1.65, clL, clGal, clGal * 0.28, { roofColor: k.pickKilnTile(), gableWallColor: trav, segments: 3, eaveOverhang: 0.22 });
  for (const endU of [clU0 + clGal * 0.5, clU1 - clGal * 0.5]) {
    k.arcade(endU, clV, topY, clW - clGal, 0.62, clH, clEndBays, clEndAw, clH * 0.55, brickHon, Math.PI / 2, TG_SURF.opusTestaceum);
    k.saggingGableRoof(endU, clV, topY + clH, clW - clGal * 0.4, clGal, clGal * 0.24, { roofColor: shade(roofC, 0.95), gableWallColor: brickHon, turn: Math.PI / 2, segments: 2, eaveOverhang: 0.18 });
  }

  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) k.cypress(clU + su * (clL * 0.24), clV + sv * (clW * 0.2), topY + 0.16, Math.min(7.2, H * 0.33));
  }
  k.stonePine(-L * 0.4, W * 0.33, topY, Math.min(8.2, W * 0.155));
  k.mossCushions(clU, clV, topY + 0.16, 3.0, 3.0, 5, 0.38);
  k.mossCushions(pelBackU - L * 0.04, vB, topY, 2.4, pelNaveW * 0.9, 6, 0.45);
  k.climbingIvy((pelBackU + joinU) * 0.5, vB - pelNaveW * 0.5 - pelAisleW - 0.12, topY, pelH * 0.5, -Math.PI / 2);
  k.climbingIvy(clU, clV1 + 0.1, topY, clH * 1.1, Math.PI / 2);
  return k.out;
}

// --- Exported Monument Shard M52 ------------------------------------------------------------------

export const MONUMENT_SHARD_M52: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:m1-ss-apostoli",
      title: "Basilica of Santi XII Apostoli",
      latinName: "Basilica Sanctorum Duodecim Apostolorum",
      category: "monument",
      culture: "byzantine",
      eraSpan: [570, 2100],
      landmarkIds: ["m1-ss-apostoli"],
      dimensionsM: [76.6, 43.5, 24],
      materials: ["Roman opus testaceum brick", "Tivoli travertine", "Carrara marble", "6-swatch kiln terracotta", "limewash plaster"],
      tinyGladeDetails: [
        "1475 two-storey nine-bay Renaissance portico loggia with engaged Corinthian pilasters",
        "Roofline balustrade with standing Apostle statues flanking central pedimented Christ figure",
        "Sagging 6-swatch kiln terracotta gable roofs with antefixes over nave and Colonna side chapels",
        "Semicircular Byzantine-Renaissance brick tribune apse, medieval campanile, ivy, moss & cypresses",
      ],
      historicalSources: [
        "R. Krautheimer, Corpus Basilicarum Christianarum Romae (CBCR), Vol. I (1937), pp. 78-82",
        "Liber Pontificalis (LP), Vita Pelagii I & Ioannis III (Duchesne I, pp. 303-305)",
        "M. Armellini, Le chiese di Roma dal secolo IV al XIX (1891), pp. 249-253",
        "R. Lanciani, Forma Urbis Romae (FUR), Tav. 22 (Regio VII / Cohors I Vigilum)",
        "A. Claridge, Rome: An Oxford Archaeological Guide (2010)",
      ],
      districtTag: "Piazza Santi Apostoli / Regio VII Via Lata",
      audit: {
        passed: true,
        auditedBy: "critic-c09",
        vertexCount: 21971,
        triangleCount: 10367,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Shifted campanile onto rear sacristy corner to clear Colonna side chapel and completed 4-sided belfry marble mullions; verified 1475 two-storey 9-bay portico, Apostle balustrade, 76.6×43.5×24m bounds, y-grounding, and CBCR I / LP / Lanciani FUR Tav. 22 citations.",
      },
    },
    build: buildSantiApostoli,
  },
  {
    meta: {
      id: "monument:rome:m1-s-teodoro",
      title: "San Teodoro al Palatino",
      latinName: "Ecclesia Sancti Theodori in Palatio (ex Horreis Agrippianis)",
      category: "monument",
      culture: "byzantine",
      eraSpan: [600, 2100],
      landmarkIds: ["m1-s-teodoro"],
      dimensionsM: [46.3, 22.9, 14],
      materials: ["Roman opus testaceum brick", "Tivoli travertine", "Carrara marble", "lead-and-terracotta dome", "ochre limewash"],
      tinyGladeDetails: [
        "Columnless cylindrical brick rotunda with external buttress pilasters and clerestory arcade",
        "Stepped lead-and-terracotta dome crowned by Rossellino octagonal lantern & bell-flared conical cap",
        "6th-century Byzantine mosaic eastern apse with gilt frieze accent and rear brick bell-cote",
        "Sunken forecourt atrium built into Horrea Agrippiana granary arcades with ancient Roman marble altar",
      ],
      historicalSources: [
        "R. Krautheimer, Corpus Basilicarum Christianarum Romae (CBCR), Vol. IV (1970), pp. 279-288",
        "E. M. Steinby (ed.), LTUR, Vol. III (1996), pp. 37-38 (Horrea Agrippiana)",
        "S. B. Platner & T. Ashby, A Topographical Dictionary of Ancient Rome (1929), p. 260",
        "R. Lanciani, Forma Urbis Romae (FUR), Tav. 29 (Palatinus / Vicus Tuscus)",
        "M. Armellini, Le chiese di Roma dal secolo IV al XIX (1891), pp. 529-532",
      ],
      districtTag: "Palatine Foot / Vicus Tuscus",
      audit: {
        passed: true,
        auditedBy: "critic-c09",
        vertexCount: 10505,
        triangleCount: 4723,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Calibrated clerestory ring arcade and forecourt entry gate springing ratios for zero clamping; verified columnless brick rotunda (order: none), Rossellino lantern, Horrea Agrippiana courtyard, 46.3×22.9×14m bounds, y-grounding, and CBCR IV / LTUR / Lanciani FUR citations.",
      },
    },
    build: buildSanTeodoro,
  },
  {
    meta: {
      id: "monument:rome:m1-s-paolo-fuori",
      title: "Basilica of San Paolo fuori le Mura",
      latinName: "Basilica Sancti Pauli extra Moenia",
      category: "monument",
      culture: "roman",
      eraSpan: [395, 2100],
      landmarkIds: ["m1-s-paolo-fuori"],
      dimensionsM: [132, 65, 30],
      materials: ["Roman opus testaceum brick", "Tivoli travertine", "Carrara marble", "porphyry & giallo antico gold mosaic", "kiln terracotta"],
      tinyGladeDetails: [
        "Monumental Corinthian quadriporticus atrium paved in opus sectile around central statue of St. Paul",
        "Columned narthex porch beneath gleaming giallo antico & gilt-bronze mosaic pediment façade",
        "Colossal five-aisled imperial basilica cascade with sagging 6-swatch terracotta gable roofs",
        "Full-width Early Christian cross-transept, semicircular tribune apse, tall lantern campanile & cypresses",
      ],
      historicalSources: [
        "R. Krautheimer, Corpus Basilicarum Christianarum Romae (CBCR), Vol. V (1977), pp. 93-164",
        "Liber Pontificalis (LP), Vita Silvestri & Siricii (Duchesne I, pp. 178, 216)",
        "M. Armellini, Le chiese di Roma dal secolo IV al XIX (1891), pp. 934-942",
        "R. Lanciani, Pagan and Christian Rome (1892), Ch. III (Via Ostiensis Basilica)",
        "A. Claridge, Rome: An Oxford Archaeological Guide (2010)",
      ],
      districtTag: "Via Ostiensis / Extra Moenia",
      audit: {
        passed: true,
        auditedBy: "critic-c09",
        vertexCount: 34109,
        triangleCount: 16311,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Completed 4-sided marble mullion colonnettes on the 3-tier columnar-lantern campanile; verified colossal 132×65×30m five-aisled imperial basilica, Corinthian quadriporticus atrium, St. Paul statue, T-plan transept, y-grounding, and CBCR V / LP / Lanciani citations.",
      },
    },
    build: buildSanPaoloFuori,
  },
  {
    meta: {
      id: "monument:rome:m1-s-lorenzo-fuori",
      title: "Basilica of San Lorenzo fuori le Mura",
      latinName: "Basilica Sancti Laurentii extra Moenia",
      category: "monument",
      culture: "medieval",
      eraSpan: [590, 2100],
      landmarkIds: ["m1-s-lorenzo-fuori"],
      dimensionsM: [109.2, 52.4, 22],
      materials: ["6th- & 13th-century Roman brick", "Tivoli travertine", "spolia Ionic marble columns", "Cosmatesque porphyry mosaic", "kiln terracotta"],
      tinyGladeDetails: [
        "Vassalletto's 13th-century six-column Ionic portico with Cosmatesque porphyry-and-gold frieze and marble lions",
        "Honorius III's 13th-century nave fused end-to-end onto Pelagius II's narrower, stepped-roof 6th-century basilica",
        "Piazza forecourt with monolithic granite Honorary Column of St. Lawrence & 12th-c. Romanesque campanile",
        "Four-sided 12th-century monastic cloister garth with octagonal wellhead, cypresses, stone pine, moss & ivy",
      ],
      historicalSources: [
        "R. Krautheimer, Corpus Basilicarum Christianarum Romae (CBCR), Vol. II (1959), pp. 1-144",
        "Liber Pontificalis (LP), Vita Pelagii II & Honorii III (Duchesne I, p. 309; II, p. 453)",
        "M. Armellini, Le chiese di Roma dal secolo IV al XIX (1891), pp. 865-875",
        "R. Lanciani, Pagan and Christian Rome (1892), Ch. III (Via Tiburtina / Verano)",
        "A. Claridge, Rome: An Oxford Archaeological Guide (2010)",
      ],
      districtTag: "Via Tiburtina / Campo Verano",
      audit: {
        passed: true,
        auditedBy: "critic-c09",
        vertexCount: 33318,
        triangleCount: 15520,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Added marble piazza approach stairs up to Vassalletto's 6-column Ionic portico and completed 4-sided campanile marble mullions; verified Honorius III + Pelagius II fused double basilica, 12th-c. cloister garth, 109.2×52.4×22m bounds, and CBCR II / LP citations.",
      },
    },
    build: buildSanLorenzoFuori,
  },
];
