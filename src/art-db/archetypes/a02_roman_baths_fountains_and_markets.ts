// Tiny Glade Generic Landmark Archetype Shard A02
// Roman & Byzantine civic water and commerce architecture: vaulted opus testaceum thermae,
// multi-tiered polychrome marble nymphaea, civic lacus street fountains, sculpted travertine
// putealia wellheads under timber canopies, and travertine-arcaded macella markets with tholos.

import { makeFacadeSurf, TG_ROMAN_PALETTE, TG_SURF, TgCityKit } from "@/art-db/kit/tgCityKit";
import type { ArchetypeBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { FACADE, mix, shade, type Solid } from "@/worlds/cities/engine/solids";

const MARKET_AWNINGS = [
  TG_ROMAN_PALETTE.awningLinen,
  TG_ROMAN_PALETTE.awningMadder,
  TG_ROMAN_PALETTE.awningSaffron,
  TG_ROMAN_PALETTE.awningWoad,
] as const;

const MARKET_WARES = ["#c8543a", "#d9aa42", "#6b8e3e", "#b8673e", "#e2d2a8", "#8b5a3c"] as const;

function safeColR(r: number, h: number): number {
  return Math.max(0.08, Math.min(r, Math.max(0.12, h / 4.4)));
}

function themePalette(ctx: MonumentBuildCtx, k: TgCityKit) {
  return {
    brick: mix(TG_ROMAN_PALETTE.opusBrick, ctx.brick, 0.45),
    travertine: mix(TG_ROMAN_PALETTE.travertine, ctx.stone, 0.35),
    marble: mix(TG_ROMAN_PALETTE.carraraMarble, ctx.marble, 0.35),
    plaster: mix(TG_ROMAN_PALETTE.limewashOchre, ctx.plaster, 0.4),
    roof: mix(k.pickKilnTile(), ctx.roof, 0.4),
  };
}

function safeArcade(
  k: TgCityKit,
  u: number,
  v: number,
  y: number,
  w: number,
  d: number,
  h: number,
  targetBay: number,
  color: string,
  turn = 0,
  surf = TG_SURF.travertineAshlar
): void {
  if (w < 1.4 || h < 1.4) {
    k.box(u, v, y, Math.max(0.4, w), Math.max(0.3, d), Math.max(0.4, h), color, surf, undefined, turn);
    return;
  }
  const n = Math.max(1, Math.round(w / Math.max(1.6, targetBay)));
  const bay = w / n;
  const aw = Math.max(0.38, Math.min(bay * 0.64, (h - 0.55) * 0.85));
  const ah = Math.max(0.28, Math.min(h * 0.5, h - aw * 0.52 - 0.38));
  k.arcade(u, v, y, w, d, h, n, aw, ah, color, turn, surf);
}

function steppedDeck(
  k: TgCityKit,
  L: number,
  W: number,
  y: number,
  podH: number,
  baseColor: string,
  topColor: string,
  topSurf: (typeof TG_SURF)[keyof typeof TG_SURF]
): number {
  const inset1 = Math.min(0.2, Math.min(L, W) * 0.03);
  const inset2 = Math.min(1.0, Math.min(L, W) * 0.08);
  k.box(0, 0, y, L - inset1, W - inset1, podH * 0.52, shade(baseColor, 0.94), TG_SURF.travertineAshlar);
  k.box(0, 0, y + podH * 0.52, L - inset2, W - inset2, podH * 0.48, topColor, TG_SURF.travertineAshlar, topSurf);
  return y + podH;
}

function buildMarketStall(k: TgCityKit, u: number, v: number, y: number, w: number, d: number, turn: number, awning: string): void {
  const ct = Math.cos(turn);
  const st = Math.sin(turn);
  const pt = (lx: number, lz: number): [number, number] => [u + lx * ct - lz * st, v + lx * st + lz * ct];
  k.box(u, v, y, w, d, 0.92, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, turn, true);
  k.box(u, v, y + 0.92, w + 0.1, d + 0.1, 0.1, shade(TG_ROMAN_PALETTE.agedOak, 1.12), TG_SURF.timberGrain, undefined, turn, true);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const [px, pz] = pt(sx * w * 0.46, sz * d * 0.44);
      k.box(px, pz, y, 0.11, 0.11, sz < 0 ? 2.45 : 2.18, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, turn, true);
    }
  }
  k.gable(u, v, y + 2.15, w + 0.45, d + 0.65, 0.48, awning, TG_SURF.linenCloth, awning, turn, true);
  const nGoods = Math.max(2, Math.min(4, Math.floor(w / 0.85)));
  for (let i = 0; i < nGoods; i++) {
    const [gx, gz] = pt(-w * 0.34 + (i * w * 0.68) / Math.max(1, nGoods - 1), 0);
    k.box(gx, gz, y + 1.02, 0.56, d * 0.62, 0.24, k.rng.pick(MARKET_WARES), undefined, undefined, turn, true);
  }
}

function buildMacellumWing(
  k: TgCityKit,
  u: number,
  v: number,
  topY: number,
  span: number,
  wingD: number,
  arcH: number,
  upperH: number,
  turn: number,
  arcadeSign: number,
  colors: { travertine: string; brick: string; plaster: string; roof: string },
  overhang: number,
  doubleArcade = false
): void {
  const ct = Math.cos(turn);
  const st = Math.sin(turn);
  const arcTh = Math.min(1.1, wingD * 0.26);
  const arcOff = arcadeSign * wingD * 0.36;
  safeArcade(k, u - arcOff * st, v + arcOff * ct, topY, span, arcTh, arcH, 4.4, colors.travertine, turn);
  if (doubleArcade) {
    safeArcade(k, u + arcOff * st, v - arcOff * ct, topY, span, arcTh, arcH, 4.2, colors.travertine, turn);
    k.box(u, v, topY, span, wingD * 0.44, arcH, colors.brick, TG_SURF.opusTestaceum, undefined, turn);
  } else {
    const backOff = -arcadeSign * wingD * 0.12;
    k.box(u - backOff * st, v + backOff * ct, topY, span, wingD * 0.72, arcH, colors.brick, TG_SURF.opusTestaceum, undefined, turn);
  }
  k.quoinedWallBox(u, v, topY + arcH, span, wingD, upperH, { wallColor: colors.plaster, quoinColor: colors.travertine, floors: 1, turn });
  k.saggingGableRoof(u, v, topY + arcH + upperH, Math.max(1.0, span - 0.12), Math.max(1.0, wingD - 0.12), Math.max(1.0, wingD * 0.22), {
    roofColor: colors.roof,
    gableWallColor: colors.travertine,
    turn,
    eaveOverhang: overhang,
    segments: span > 28 ? 3 : 2,
    antefixes: span >= 10,
  });
}

// 1. Roman & Byzantine Public Baths (Thermae Publicae / Balnea)
function buildRomanBaths(ctx: MonumentBuildCtx): Solid[] {
  const { p, rng, order } = ctx;
  const L = Math.max(1, p.L);
  const W = Math.max(1, p.W);
  const H = Math.max(4, p.H);
  const k = new TgCityKit(p, rng);
  const { brick, travertine, marble, roof } = themePalette(ctx, k);

  const podH = Math.min(1.4, Math.max(0.45, H * 0.045));
  const topY = steppedDeck(k, L, W, p.y, podH, travertine, travertine, TG_SURF.opusSectileSquare);
  const wallTh = Math.max(0.35, Math.min(2.8, Math.min(L, W) * 0.032));
  const wallH = Math.max(2.6, Math.min(9.2, H * 0.28));
  const inL = L - Math.min(1.4, L * 0.06);
  const inW = W - Math.min(1.4, W * 0.06);

  // Outer opus testaceum precinct walls, travertine coping & four corner quoined pavilions
  for (const sv of [-1, 1]) {
    const wv = sv * (inW / 2 - wallTh / 2);
    const span = Math.max(1.0, inL - wallTh * 2);
    if (sv === -1) safeArcade(k, 0, wv, topY, span, wallTh, wallH, 5.2, brick, 0, TG_SURF.opusTestaceum);
    else k.box(0, wv, topY, span, wallTh, wallH, brick, TG_SURF.opusTestaceum);
    k.box(0, wv, topY + wallH, span + 0.22, wallTh + 0.24, 0.36, travertine, TG_SURF.travertineAshlar);
  }
  if (inL >= 18) {
    const propW = Math.min(11.0, inL * 0.14);
    const propV = -inW / 2 + wallTh / 2;
    const propH = wallH * 1.18;
    k.box(0, propV, topY, propW, wallTh + 0.44, propH, travertine, TG_SURF.grandAshlar);
    k.gable(0, propV, topY + propH, wallTh + 0.56, propW + 0.5, Math.min(2.0, propW * 0.18), roof, TG_SURF.terracottaRoof, marble, Math.PI / 2);
  }
  for (const su of [-1, 1]) {
    const wu = su * (inL / 2 - wallTh / 2);
    const span = Math.max(1.0, inW - wallTh * 2);
    k.box(wu, 0, topY, wallTh, span, wallH, brick, TG_SURF.opusTestaceum);
    k.box(wu, 0, topY + wallH, wallTh + 0.24, span + 0.22, 0.36, travertine, TG_SURF.travertineAshlar);
  }

  const pavS = Math.max(0.9, Math.min(11.0, Math.min(L, W) * 0.11));
  const pavH = wallH * 1.26;
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      const pu = su * (inL / 2 - pavS / 2 - 0.14);
      const pv = sv * (inW / 2 - pavS / 2 - 0.14);
      k.quoinedWallBox(pu, pv, topY, pavS, pavS, pavH, { wallColor: shade(brick, 0.96), quoinColor: travertine, surf: TG_SURF.opusTestaceum, floors: 2 });
      k.hip(pu, pv, topY + pavH, pavS + 0.26, pavS + 0.26, pavS * 0.22, roof, TG_SURF.terracottaRoof);
    }
  }

  // Central vaulted frigidarium hall with clerestory, 3 transverse barrel vaults & external buttresses
  const clearL = Math.max(1.5, inL - wallTh * 2 - 1.2);
  const clearW = Math.max(1.5, inW - wallTh * 2 - 1.2);
  const bL = Math.min(clearL * 0.66, Math.max(1.5, L - pavS * 2.2 - 1.4));
  const bW = clearW * 0.52;
  const frigL = Math.max(1.2, bL * 0.62);
  const frigW = Math.max(1.0, bW * 0.48);
  const frigH = Math.max(3.6, H * 0.66);
  const frigV = -bW * 0.04;

  k.box(0, frigV, topY, frigL + 0.42, frigW + 0.42, frigH * 0.22, travertine, TG_SURF.grandAshlar);
  k.box(0, frigV, topY + frigH * 0.22, frigL, frigW, frigH * 0.78, brick, makeFacadeSurf(FACADE.temple, Math.max(3.2, frigH * 0.36), topY, Math.max(3.6, frigL / 6), true));
  k.box(0, frigV, topY + frigH - 0.45, frigL + 0.58, frigW + 0.58, 0.5, travertine, TG_SURF.travertineAshlar);

  const vaultH = Math.max(1.2, H * 0.22);
  const bayL = frigL / 3;
  for (let i = 0; i < 3; i++) {
    const vu = (i - 1) * bayL;
    k.vault(vu, frigV, topY + frigH, frigW * 0.96, bayL * 0.88, vaultH, mix(TG_ROMAN_PALETTE.opusBrickDark, roof, 0.45), Math.PI / 2, TG_SURF.terracottaRoof, 10);
  }
  const buttW = Math.min(1.4, bayL * 0.16);
  for (let b = 0; b <= 3; b++) {
    const bu = -frigL / 2 + buttW * 0.5 + ((frigL - buttW) * b) / 3;
    for (const sv of [-1, 1]) {
      k.box(bu, frigV + sv * (frigW / 2 + 0.4), topY, buttW, 0.8, frigH * 0.88, shade(brick, 0.92), TG_SURF.opusTestaceum);
    }
  }
  k.vault(0, frigV, topY + frigH, frigL * 0.94, frigW * 0.54, vaultH * 0.84, roof, 0, TG_SURF.terracottaRoof, 10);

  // Tepidarium link & Domed Caldarium Rotunda projecting toward +v (south sun)
  const northWall = inW / 2 - wallTh - 0.45;
  const caldAvail = Math.max(1.2, northWall - (frigV + frigW / 2));
  const caldR = Math.max(0.6, Math.min(bW * 0.3, caldAvail * 0.42, frigL * 0.28));
  const tepD = Math.max(0.5, Math.min(bW * 0.16, caldAvail - caldR * 1.9));
  const tepV = frigV + frigW / 2 + tepD / 2;
  const caldV = Math.min(northWall - caldR - 0.35, tepV + tepD / 2 + caldR * 0.72);
  const caldDrumH = Math.max(3.2, H * 0.55);

  if (tepD > 0.9) {
    k.box(0, tepV, topY, frigL * 0.34, tepD + 0.6, frigH * 0.62, shade(brick, 0.97), TG_SURF.opusTestaceum);
    k.vault(0, tepV, topY + frigH * 0.62, tepD + 0.5, frigL * 0.32, H * 0.11, roof, Math.PI / 2, TG_SURF.terracottaRoof);
  }
  k.cyl(0, caldV, topY, caldR + 0.24, caldDrumH * 0.2, travertine, 24, undefined, TG_SURF.grandAshlar);
  k.cyl(0, caldV, topY + caldDrumH * 0.2, caldR, caldDrumH * 0.8, brick, 24, undefined, TG_SURF.opusTestaceum);
  k.ring(0, caldV, topY + caldDrumH - 0.38, caldR + 0.32, caldR + 0.32, Math.min(0.64, caldR * 0.25), 0.46, travertine, { seg: 24, surf: TG_SURF.travertineAshlar });
  for (let pIdx = 0; pIdx < 8; pIdx++) {
    const a = (pIdx / 8) * Math.PI * 2 + Math.PI / 8;
    const pu = Math.cos(a) * (caldR - 0.05);
    const pv = caldV + Math.sin(a) * (caldR - 0.05);
    if (pv + 0.45 < northWall) k.box(pu, pv, topY, 0.7, 0.7, caldDrumH * 0.92, travertine, TG_SURF.travertineAshlar, undefined, a, true);
  }
  k.steppedDome(0, caldV, topY + caldDrumH, caldR * 0.96, Math.max(1.6, H * 0.28), {
    stepCount: 4,
    domeColor: TG_ROMAN_PALETTE.leadDome,
    stepColor: shade(travertine, 0.94),
    oculusRadius: caldR >= 3.0 ? Math.max(0.5, caldR * 0.18) : 0,
    seg: 24,
  });

  // Flanking vaulted apodyteria wings & sunlit peristyle palaestra courts (±u)
  const wingW = Math.max(1.0, Math.min((bL - frigL) * 0.52, (clearL - frigL) * 0.44));
  const wingH = Math.max(3.0, H * 0.48);
  for (const su of [-1, 1]) {
    const wu = su * (frigL / 2 + wingW / 2 - 0.24);
    k.box(wu, frigV, topY, wingW, bW * 0.8, wingH, shade(brick, 0.95), TG_SURF.opusTestaceum);
    k.box(wu, frigV, topY + wingH - 0.3, wingW + 0.32, bW * 0.8 + 0.32, 0.34, travertine, TG_SURF.travertineAshlar);
    k.vault(wu, frigV, topY + wingH, wingW * 0.92, bW * 0.78, H * 0.13, roof, 0, TG_SURF.terracottaRoof);

    const palEdge = inL / 2 - wallTh - 0.5;
    const palInner = frigL / 2 + wingW + 0.45;
    const palL = palEdge - palInner;
    if (palL >= 5.0) {
      const palU = su * ((palEdge + palInner) / 2);
      const palW = Math.min(clearW - 2.2, bW * 0.94);
      k.gardenBed(palU, 0, topY, palL - 0.7, palW - 0.7, { earthHeight: 0.14, density: 0.85 });
      const colH = Math.min(5.4, wingH * 0.54);
      const colU = su * (palInner + 0.85);
      k.colRow(colU, -palW * 0.38, colU, palW * 0.38, Math.max(3, Math.round((palW - 2) / 3.8)), topY, colH, safeColR(0.3, colH), order, marble);
      k.box(colU, 0, topY + colH - 0.22, 0.64, palW * 0.78, 0.26, travertine, TG_SURF.travertineAshlar);
      k.saggingGableRoof(colU - su * 0.85, 0, topY + colH, palW * 0.8, 2.0, 0.82, { roofColor: roof, gableWallColor: travertine, turn: Math.PI / 2, eaveOverhang: 0.2, segments: 2 });
      if (palL >= 8.5) {
        const pineH = Math.min(10.0, palL * 0.68, palW * 0.55);
        if (pineH >= 3.2) k.stonePine(palU, palW * 0.22, topY + 0.14, pineH);
        k.cypress(palU, -palW * 0.22, topY + 0.14, Math.min(8.0, palL * 0.66));
      } else {
        k.cypress(palU, 0, topY + 0.14, Math.min(7.2, palL * 0.7));
      }
      k.climbingIvy(su * (inL / 2 - wallTh - 0.15), -palW * 0.18, topY, Math.min(4.2, wallH * 0.78), su > 0 ? Math.PI : 0);
    }
  }

  // Open-air cerulean natatio swimming pool (-v side) with giallo antico screen, statues & moss
  const natAvail = frigV - frigW / 2 - (-inW / 2 + wallTh + 0.65);
  if (natAvail >= 3.0) {
    const natD = Math.max(1.8, Math.min(bW * 0.28, natAvail * 0.64));
    const natL = Math.max(3.6, frigL * 0.76);
    const natV = frigV - frigW / 2 - natD / 2 - Math.min(1.5, natAvail * 0.16);
    k.box(0, natV, topY, natL + 1.1, natD + 1.1, 0.5, marble, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
    k.box(0, natV, topY + 0.16, natL, natD, 0.36, TG_ROMAN_PALETTE.ceruleanWater);
    const sColH = Math.min(5.0, frigH * 0.34);
    k.colRow(-natL * 0.44, natV + natD / 2 + 0.4, natL * 0.44, natV + natD / 2 + 0.4, Math.max(4, Math.round(natL / 4.2)), topY + 0.5, sColH, safeColR(0.28, sColH), "corinthian", TG_ROMAN_PALETTE.gialloAntico);
    for (const su of [-1, 1]) {
      k.statue(su * natL * 0.42, natV - natD / 2 - 0.3, topY + 0.5, 2.1, marble, false, false);
      k.mossCushions(su * natL * 0.3, natV - natD / 2 - 0.2, topY + 0.5, Math.min(1.6, natL * 0.18), 0.32, 3, 0.26);
    }
  }
  return k.out;
}

// 2. Multi-Tiered Polychrome Marble Nymphaeum (Nymphaeum Monumentale — WIDE_FRONT, faces +v)
function buildRomanNymphaeum(ctx: MonumentBuildCtx): Solid[] {
  const { p, rng, order } = ctx;
  const L = Math.max(2, p.L);
  const W = Math.max(2, p.W);
  const H = Math.max(3.5, p.H);
  const k = new TgCityKit(p, rng);
  const { brick, travertine, marble, roof } = themePalette(ctx, k);

  const podH = Math.min(1.05, Math.max(0.35, H * 0.08));
  const topY = steppedDeck(k, L, W, p.y, podH, travertine, marble, TG_SURF.marblePaving);

  // Rear two-storey scaenae frons wall (-v side): brick core + arched marble niches + porphyry attic
  const backD = Math.max(0.6, Math.min(3.2, W * 0.26));
  const backV = -W / 2 + backD / 2 + Math.min(0.4, W * 0.08);
  const bodyL = L - Math.min(1.0, L * 0.08);
  const tier1H = (H - podH) * 0.46;
  const tier2H = (H - podH) * 0.36;
  const atticH = (H - podH) * 0.18;
  const bays = Math.max(3, Math.min(7, Math.round(bodyL / 5.2)));

  k.box(0, backV - backD * 0.24, topY, bodyL, backD * 0.5, tier1H + tier2H + 0.2, brick, TG_SURF.opusTestaceum);
  safeArcade(k, 0, backV + backD * 0.14, topY, bodyL, backD * 0.54, tier1H, bodyL / bays, marble, 0, TG_SURF.grandAshlar);
  k.box(0, backV + 0.14, topY + tier1H - 0.18, bodyL + 0.32, backD + 0.46, 0.4, shade(marble, 1.03), TG_SURF.grandAshlar);

  const t2Y = topY + tier1H + 0.2;
  safeArcade(k, 0, backV + backD * 0.12, t2Y, bodyL * 0.94, backD * 0.48, tier2H, (bodyL * 0.94) / bays, shade(marble, 0.98), 0, TG_SURF.grandAshlar);

  const attY = t2Y + tier2H;
  k.box(0, backV, attY, bodyL * 0.96, backD + 0.36, 0.36, shade(marble, 1.04), TG_SURF.travertineAshlar);
  k.box(0, backV, attY + 0.36, bodyL * 0.62, backD * 0.82, Math.max(0.55, atticH - 0.36), marble, TG_SURF.grandAshlar);
  k.box(0, backV + backD * 0.42, attY + 0.5, bodyL * 0.42, 0.14, Math.max(0.35, (atticH - 0.5) * 0.68), TG_ROMAN_PALETTE.porphyry, undefined, undefined, 0, true);

  const pedW = Math.min(bodyL * 0.34, 9.2);
  const pedH = Math.min(2.0, pedW * 0.2);
  k.gable(0, backV + 0.2, attY + atticH, backD + 0.56, pedW, pedH, roof, TG_SURF.terracottaRoof, marble, Math.PI / 2);
  k.statue(0, backV + 0.28, attY + atticH + pedH * 0.86, Math.min(2.3, H * 0.18), TG_ROMAN_PALETTE.giltBronze, false, false);

  // Polychrome Corinthian colonnades (giallo antico & cipollino) + classical niche statuary
  const colV = backV + backD * 0.54 + Math.min(0.26, W * 0.04);
  const colR1 = safeColR(0.32, tier1H * 0.8);
  const colR2 = safeColR(0.24, tier2H * 0.84);
  for (let i = 0; i <= bays; i++) {
    const cu = -bodyL / 2 + 0.4 + (i * Math.max(0.4, bodyL - 0.8)) / Math.max(1, bays);
    const colC = i % 2 === 0 ? TG_ROMAN_PALETTE.gialloAntico : TG_ROMAN_PALETTE.cipollino;
    k.box(cu, colV, topY, colR1 * 2.6, colR1 * 2.6, tier1H * 0.18, travertine, TG_SURF.travertineAshlar, undefined, 0, true);
    k.col(cu, colV, topY + tier1H * 0.18, colR1, tier1H * 0.8, order, colC);
    if (Math.abs(cu) <= bodyL * 0.47) {
      k.col(cu, colV - 0.08, t2Y, colR2, tier2H * 0.92, "corinthian", i % 2 === 0 ? marble : TG_ROMAN_PALETTE.gialloAntico);
    }
    if (i < bays) {
      const nu = cu + Math.max(0.4, bodyL - 0.8) / Math.max(1, bays) / 2;
      const isCenter = i === Math.floor(bays / 2);
      k.statue(nu, backV + backD * 0.3, topY + 0.3, Math.min(isCenter ? 3.0 : 2.2, tier1H * 0.6), isCenter ? TG_ROMAN_PALETTE.giltBronze : marble, false, true);
      if (i % 2 === 1) k.statue(nu, backV + backD * 0.26, t2Y + 0.2, Math.min(1.9, tier2H * 0.54), marble, false, false);
    }
  }

  // Cascading two-tier cerulean water basins (+v front) with curved marble parapet curb & moss
  const basinRearV = colV + colR1 * 1.4 + 0.1;
  const frontLimitV = W / 2 - Math.min(0.36, W * 0.06);
  const basinDepth = Math.max(0.6, frontLimitV - basinRearV);
  const basinMidV = basinRearV + basinDepth * 0.44;
  const rx = Math.max(0.5, Math.min(bodyL * 0.44, L / 2 - 0.45));
  const rz = Math.max(0.35, Math.min(basinDepth * 0.64, frontLimitV - basinMidV));
  const curbH = Math.min(1.0, Math.max(0.48, H * 0.08));

  k.box(0, basinRearV + basinDepth * 0.14, topY, rx * 1.48, basinDepth * 0.3, 0.78, marble, TG_SURF.travertineAshlar);
  k.box(0, basinRearV + basinDepth * 0.14, topY + 0.54, rx * 1.36, basinDepth * 0.22, 0.28, TG_ROMAN_PALETTE.ceruleanWater);
  k.box(0, basinMidV - rz * 0.14, topY, rx * 1.84, rz * 0.82, curbH, marble, TG_SURF.travertineAshlar);
  k.ring(0, basinMidV, topY, rx, rz, Math.min(0.56, rz * 0.28), curbH, shade(marble, 1.02), { a0: 0, a1: Math.PI, seg: 28, surf: TG_SURF.travertineAshlar });
  k.box(0, basinMidV, topY + 0.12, rx * 1.6, rz * 0.84, curbH * 0.72, TG_ROMAN_PALETTE.ceruleanWater);
  k.cyl(0, basinMidV + rz * 0.12, topY + 0.12, Math.min(rx * 0.82, rz * 0.74), curbH * 0.72, TG_ROMAN_PALETTE.ceruleanWater, 20);

  const mossR = Math.min(0.24, rz * 0.18);
  for (const su of [-1, 1]) {
    k.mossCushions(su * rx * 0.56, basinMidV + rz * 0.32, topY + curbH, Math.min(1.1, rx * 0.22), Math.min(0.28, rz * 0.16), 3, mossR);
    if (L >= 10) k.climbingIvy(su * bodyL * 0.42, backV + backD * 0.4, topY, Math.min(4.6, tier1H * 0.9), Math.PI / 2);
    if (L >= 14 && W >= 7) k.cypress(su * (L / 2 - 1.3), backV + 0.3, topY, Math.min(7.0, H * 0.62));
  }
  return k.out;
}

// 3. Roman Civic Street Fountain (Lacus Publicus / Salientes)
function buildRomanFountain(ctx: MonumentBuildCtx): Solid[] {
  const { p, rng } = ctx;
  const L = Math.max(1.5, p.L);
  const W = Math.max(1.5, p.W);
  const H = Math.max(1.6, p.H);
  const k = new TgCityKit(p, rng);
  const { travertine, marble } = themePalette(ctx, k);

  const R = Math.min(L, W) * 0.46;
  const step1H = 0.2;
  const step2H = 0.22;
  k.cyl(0, 0, p.y, R, step1H, TG_ROMAN_PALETTE.silexBasalt, 8, R * 0.98, TG_SURF.silexBasalt, TG_SURF.silexBasalt);
  k.cyl(0, 0, p.y + step1H, R * 0.89, step2H, travertine, 8, R * 0.88, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  const baseY = p.y + step1H + step2H;

  // Molded Carrara marble basin ring & cerulean water pool
  const basinR = R * 0.78;
  const wallTh = Math.max(0.14, basinR * 0.16);
  const basinH = Math.min(1.12, Math.max(0.6, H * 0.26));
  k.ring(0, 0, baseY, basinR, basinR, wallTh, basinH, marble, { seg: 16, surf: TG_SURF.travertineAshlar, top: TG_SURF.marblePaving });
  k.ring(0, 0, baseY + basinH - 0.12, basinR + 0.06, basinR + 0.06, wallTh + 0.1, 0.14, shade(marble, 1.05), { seg: 16, detail: true });
  k.cyl(0, 0, baseY + 0.08, basinR - wallTh * 0.75, basinH * 0.72, TG_ROMAN_PALETTE.ceruleanWater, 16);

  // Central porphyry-stemmed marble tazza (labrum), bronze spouts & gilt pigna / nymph finial
  const spireH = Math.max(1.2, H - (step1H + step2H));
  const pedR = Math.max(0.16, basinR * 0.25);
  k.cyl(0, 0, baseY, pedR * 1.16, basinH * 0.95, travertine, 8, pedR, TG_SURF.travertineAshlar);
  k.cyl(0, 0, baseY + basinH * 0.95, pedR * 0.62, spireH * 0.42, TG_ROMAN_PALETTE.porphyry, 12, pedR * 0.48);

  const bowlY = baseY + basinH * 0.95 + spireH * 0.4;
  const bowlR = Math.min(basinR * 0.52, Math.max(0.32, R * 0.36));
  const bowlH = Math.max(0.22, spireH * 0.14);
  k.cyl(0, 0, bowlY, pedR * 0.55, bowlH, marble, 16, bowlR, TG_SURF.travertineAshlar);
  k.cyl(0, 0, bowlY + bowlH * 0.78, bowlR * 0.86, 0.08, TG_ROMAN_PALETTE.ceruleanWater, 16);

  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    k.box(Math.cos(a) * pedR * 0.86, Math.sin(a) * pedR * 0.86, baseY + basinH * 0.95 + spireH * 0.16, 0.15, 0.15, 0.15, TG_ROMAN_PALETTE.agedBronze, undefined, undefined, a, true);
  }
  const finY = bowlY + bowlH;
  const finH = Math.max(0.45, spireH * 0.32);
  if (H >= 4.2 && R >= 2.2) {
    k.statue(0, 0, finY, Math.min(1.6, finH), TG_ROMAN_PALETTE.giltBronze, false, false);
  } else {
    k.cyl(0, 0, finY, pedR * 0.4, finH * 0.26, marble, 10, pedR * 0.26, undefined, undefined, true);
    k.dome(0, 0, finY + finH * 0.24, pedR * 0.45, finH * 0.74, TG_ROMAN_PALETTE.giltBronze, 10, TG_SURF.metalDome, true);
  }
  const mossR = Math.min(0.22, R * 0.075);
  for (const ang of [0.35, 2.25, 4.1]) {
    k.mossCushions(Math.cos(ang) * basinR * 0.92, Math.sin(ang) * basinR * 0.92, baseY + basinH, 0.2, 0.2, 2, mossR);
  }
  return k.out;
}

// 4. Sculpted Roman Travertine Wellhead & Timber Canopy (Puteal Publicum)
function buildRomanWell(ctx: MonumentBuildCtx): Solid[] {
  const { p, rng } = ctx;
  const L = Math.max(1.5, p.L);
  const W = Math.max(1.5, p.W);
  const H = Math.max(1.2, p.H);
  const k = new TgCityKit(p, rng);
  const { travertine, marble, roof } = themePalette(ctx, k);

  const R = Math.min(L, W) * 0.44;
  const plinthH = 0.22;
  k.cyl(0, 0, p.y, R, plinthH, travertine, 8, R * 0.97, TG_SURF.travertineAshlar, TG_SURF.cobbleCourt);
  const baseY = p.y + plinthH;

  // Molded cylindrical marble puteal curb over shadowed cistern water
  const curbR = Math.max(0.32, R * 0.56);
  const curbH = Math.min(0.95, Math.max(0.62, H * 0.38));
  const curbTh = Math.max(0.12, curbR * 0.28);
  k.ring(0, 0, baseY, curbR + 0.05, curbR + 0.05, curbTh + 0.04, 0.14, shade(travertine, 0.94), { seg: 16, surf: TG_SURF.travertineAshlar });
  k.ring(0, 0, baseY + 0.14, curbR, curbR, curbTh, curbH - 0.26, marble, { seg: 16, surf: TG_SURF.travertineAshlar });
  k.ring(0, 0, baseY + curbH - 0.12, curbR + 0.06, curbR + 0.06, curbTh + 0.06, 0.14, shade(marble, 1.04), { seg: 16, top: TG_SURF.marblePaving });
  k.cyl(0, 0, baseY + 0.1, curbR - curbTh * 0.85, curbH * 0.46, shade(TG_ROMAN_PALETTE.ceruleanWater, 0.65), 14);

  // Twin knee-braced oak timber posts, windlass axle, wooden bucket & sagging kiln-tile roof canopy
  const postU = Math.min(R * 0.72, curbR + 0.18);
  const postH = Math.max(2.05, Math.min(3.1, H * 0.72 + 1.0));
  for (const su of [-1, 1]) {
    k.box(su * postU, 0, baseY, 0.15, 0.15, postH, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain);
    k.box(su * (postU - 0.11), 0, baseY + postH - 0.42, 0.2, 0.1, 0.3, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
  }
  k.box(0, 0, baseY + curbH + 0.52, postU * 2.1, 0.1, 0.1, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
  k.cyl(0, 0, baseY + curbH + 0.24, 0.024, 0.32, TG_ROMAN_PALETTE.awningLinen, 6, 0.024, undefined, undefined, true);
  k.cyl(0, 0, baseY + curbH + 0.02, 0.12, 0.24, TG_ROMAN_PALETTE.agedOak, 8, 0.1, TG_SURF.timberGrain, undefined, true);

  const overhang = Math.min(0.14, R * 0.1);
  const roofW = Math.max(0.8, Math.min(L - overhang * 2 - 0.24, postU * 2.12));
  const roofD = Math.max(0.8, Math.min(W - overhang * 2 - 0.24, curbR * 2.18));
  k.saggingGableRoof(0, 0, baseY + postH, roofW, roofD, Math.max(0.45, roofD * 0.34), {
    roofColor: roof,
    gableWallColor: TG_ROMAN_PALETTE.agedOak,
    eaveOverhang: overhang,
    segments: 2,
    sagAmount: 0.05,
  });

  k.cyl(curbR * 0.74, curbR * 0.66, baseY, 0.13, 0.4, TG_ROMAN_PALETTE.opusBrick, 8, 0.07, undefined, undefined, true);
  k.mossCushions(-curbR * 0.68, curbR * 0.58, baseY, 0.22, 0.22, 3, Math.min(0.16, R * 0.1));
  return k.out;
}

// 5. Travertine-Arcaded Roman Macellum Market & Central Tholos (Macellum Publicum — WIDE_FRONT)
function buildRomanMacellum(ctx: MonumentBuildCtx): Solid[] {
  const { p, rng, order } = ctx;
  const L = Math.max(6, p.L);
  const W = Math.max(6, p.W);
  const H = Math.max(4.5, p.H);
  const k = new TgCityKit(p, rng);
  const colors = themePalette(ctx, k);
  const { travertine, marble, plaster, roof } = colors;

  const topY = steppedDeck(k, L, W, p.y, 0.45, travertine, travertine, TG_SURF.cobbleCourt);
  const wingD = Math.max(1.4, Math.min(10.0, Math.min(L, W) * 0.2));
  const innerL = Math.max(2.0, L - wingD * 2 - 0.8);
  const innerW = Math.max(2.0, W - wingD * 2 - 0.8);
  k.box(0, 0, topY, innerL, innerW, 0.14, travertine, undefined, TG_SURF.opusSectileSquare);
  const courtY = topY + 0.14;

  const wingH = Math.max(4.5, Math.min(11.5, H * 0.86));
  const arcH = wingH * 0.54;
  const upperH = wingH - arcH;
  const overhang = Math.min(0.22, wingD * 0.08);
  const spanL = Math.max(2.4, L - 0.7 - overhang * 2);

  // Rear (-v) wing & Front (+v) double-arcaded street wing flanking marble gateway
  const rearV = -W / 2 + wingD / 2 + 0.35;
  const frontV = W / 2 - wingD / 2 - 0.35;
  buildMacellumWing(k, 0, rearV, topY, spanL, wingD, arcH, upperH, 0, 1, colors, overhang);

  const gateW = Math.max(1.8, Math.min(10.5, spanL * 0.22));
  const segL = Math.max(0.8, (spanL - gateW) / 2);
  for (const su of [-1, 1]) {
    buildMacellumWing(k, su * (gateW / 2 + segL / 2), frontV, topY, segL, wingD, arcH, upperH, 0, -1, colors, overhang, true);
  }
  const gateH = wingH * 1.14;
  safeArcade(k, 0, frontV, topY, gateW + 0.25, wingD * 0.88, gateH * 0.78, gateW + 1, marble, 0, TG_SURF.grandAshlar);
  k.box(0, frontV, topY + gateH * 0.78, gateW + 0.7, wingD * 0.94, gateH * 0.22, shade(marble, 1.03), TG_SURF.grandAshlar);
  k.gable(0, frontV, topY + gateH, wingD + 0.16, gateW + 0.8, Math.min(2.1, gateW * 0.2), roof, TG_SURF.terracottaRoof, marble, Math.PI / 2);

  // Side (±u) arcaded wings with inward-facing cantilevered oak maeniana & climbing Hedera ivy
  const sideSpan = Math.max(1.4, W - wingD * 2 - 1.0);
  const sideColors = { ...colors, plaster: mix(plaster, TG_ROMAN_PALETTE.limewashApricot, 0.35) };
  for (const su of [-1, 1]) {
    const sideU = su * (L / 2 - wingD / 2 - 0.35);
    buildMacellumWing(k, sideU, 0, topY, sideSpan, wingD, arcH, upperH, Math.PI / 2, su, sideColors, overhang);
    if (sideSpan >= 11) {
      k.maenianum(sideU - su * (wingD / 2 + 0.52), 0, topY + arcH + 0.12, Math.min(9.0, sideSpan * 0.4), 1.0, su > 0 ? Math.PI / 2 : -Math.PI / 2);
    }
    if (innerL >= 8 && innerW >= 8) {
      k.climbingIvy(su * (innerL / 2 - 0.2), -innerW * 0.36, courtY, Math.min(4.6, arcH * 0.9), su > 0 ? Math.PI : 0);
    }
  }

  // Central Circular Tholos Pavilion (fish & provision rotunda) with cerulean basin & bell-flared roof
  const tholosR = Math.max(0.85, Math.min(8.0, Math.min(innerL, innerW) * 0.22));
  const thPodH = 0.7;
  k.cyl(0, 0, courtY, tholosR + 0.55, thPodH * 0.5, travertine, 20, undefined, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  k.cyl(0, 0, courtY + thPodH * 0.5, tholosR + 0.2, thPodH * 0.5, marble, 20, undefined, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  const thBaseY = courtY + thPodH;

  const fR = Math.max(0.32, tholosR * 0.42);
  k.ring(0, 0, thBaseY, fR, fR, Math.max(0.12, fR * 0.22), 0.72, marble, { seg: 16, surf: TG_SURF.travertineAshlar });
  k.cyl(0, 0, thBaseY + 0.08, fR * 0.76, 0.52, TG_ROMAN_PALETTE.ceruleanWater, 14);
  k.mossCushions(0, fR * 0.84, thBaseY + 0.72, 0.55, 0.28, 3, Math.min(0.2, fR * 0.16));

  const thColH = Math.max(2.6, Math.min(7.0, wingH * 0.74));
  const thCols = Math.max(8, Math.min(16, Math.round((Math.PI * 2 * tholosR) / 2.6)));
  const thColR = safeColR(tholosR * 0.075, thColH);
  for (let i = 0; i < thCols; i++) {
    const a = (i / thCols) * Math.PI * 2;
    k.col(Math.cos(a) * (tholosR - 0.28), Math.sin(a) * (tholosR - 0.28), thBaseY, thColR, thColH, order, marble);
  }
  k.ring(0, 0, thBaseY + thColH, tholosR + 0.1, tholosR + 0.1, Math.min(0.8, tholosR * 0.26), 0.64, shade(marble, 1.03), { seg: 24, surf: TG_SURF.grandAshlar });
  k.bellConicalRoof(0, 0, thBaseY + thColH + 0.62, tholosR + 0.2, Math.max(1.6, tholosR * 0.62), roof, TG_SURF.terracottaRoof, 24, TG_ROMAN_PALETTE.giltBronze);

  // Plant-dyed striped linen market stalls around clear courtyard aisles & rear framing cypresses
  const stallSpanU = innerL - 4.2;
  const stallSpanV = innerW - 4.2;
  if (stallSpanU >= 6 && stallSpanV >= 6) {
    const cols = Math.max(2, Math.min(6, Math.floor(stallSpanU / 5.4)));
    const rows = Math.max(2, Math.min(5, Math.floor(stallSpanV / 5.4)));
    let idx = 0;
    for (let r = 0; r < rows; r++) {
      const sv = -stallSpanV / 2 + (r * stallSpanV) / Math.max(1, rows - 1);
      for (let c = 0; c < cols; c++) {
        const su = -stallSpanU / 2 + (c * stallSpanU) / Math.max(1, cols - 1);
        if (Math.hypot(su, sv) < tholosR + 2.7) continue;
        if (sv > 0 && Math.abs(su) < Math.max(2.5, gateW * 0.42)) continue;
        buildMarketStall(k, su, sv, courtY, 2.7, 1.55, sv > 0 ? Math.PI : 0, MARKET_AWNINGS[idx++ % MARKET_AWNINGS.length]);
      }
    }
  }
  if (innerL >= 18 && innerW >= 14) {
    for (const su of [-1, 1]) k.cypress(su * (innerL / 2 - 1.5), -innerW / 2 + 1.5, courtY, Math.min(7.6, wingH * 0.82));
  }
  return k.out;
}

export const ARCHETYPE_SHARD_A02: ArchetypeBlueprint[] = [
  {
    meta: {
      id: "archetype:roman:thermae-baths",
      title: "Imperial Opus Testaceum Thermae",
      latinName: "Thermae Publicae",
      category: "archetype",
      culture: "roman",
      eraSpan: [-25, 537],
      dimensionsM: [110, 84, 24],
      materials: ["Opus testaceum brick", "Tivoli travertine", "Carrara marble", "Giallo antico", "Lead concrete dome", "Kiln terracotta"],
      tinyGladeDetails: [
        "Three-bay cross-vaulted brick frigidarium with external thrust piers",
        "Stepped lead-sheathed caldarium dome with gilt-bronze oculus rim",
        "Cerulean open-air natatio pool with bryophyte moss cushions and marble statuary",
        "Peristyle palaestra courts with sagging kiln-tile porticoes, stone pines, cypresses, and Hedera ivy",
      ],
      historicalSources: [
        "Vitruvius, De Architectura 5.10 (De balnearum dispositionibus)",
        "Lanciani, Forma Urbis Romae (FUR), Tav. 21, 29, 42",
        "Platner-Ashby, Topographical Dictionary of Ancient Rome, s.v. Thermae",
        "LTUR V, s.v. Thermae Agrippae, Thermae Titi, Thermae Traiani, Thermae Antoninianae",
        "Claridge, Rome: An Oxford Archaeological Guide (Imperial Bath Typology)",
      ],
      districtTag: "Campus Martius & Imperial Regiones",
      audit: {
        passed: true,
        auditedBy: "critic-c11",
        vertexCount: 17940,
        triangleCount: 8508,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Upgraded with 4 symmetrical frigidarium buttresses, palaestra architraves, pedimented street propylon & clamped stone-pine canopy clearance.",
      },
    },
    landmarkTypes: ["baths"],
    cultures: ["roman", "byzantine"],
    priority: 10,
    build: buildRomanBaths,
  },
  {
    meta: {
      id: "archetype:roman:monumental-nymphaeum",
      title: "Polychrome Marble Nymphaeum",
      latinName: "Nymphaeum Monumentale",
      category: "archetype",
      culture: "roman",
      eraSpan: [14, 537],
      dimensionsM: [30, 12, 13],
      materials: ["Carrara marble", "Giallo antico & cipollino", "Imperial porphyry", "Opus testaceum brick", "Tivoli travertine", "Kiln terracotta"],
      tinyGladeDetails: [
        "Two-storey arched scaenae frons with alternating giallo antico and cipollino Corinthian columns",
        "Central pedimented aedicula with imperial porphyry attic tablet and gilt crest statue",
        "Cascading two-tier cerulean water basins enclosed by a curved marble parapet curb",
        "3D bryophyte moss cushions on damp rims, climbing Hedera ivy, and framing cypresses",
      ],
      historicalSources: [
        "Lanciani, Forma Urbis Romae (FUR), Tav. 23–24 (Nymphaeum Alexandri)",
        "Platner-Ashby, Topographical Dictionary of Ancient Rome, s.v. Nymphaeum Alexandri, Septizonium",
        "LTUR III, s.v. Nymphaeum Alexandri; LTUR IV, s.v. Septizodium",
        "Claridge, Rome: An Oxford Archaeological Guide (Esquiline & Palatine Nymphaea)",
      ],
      districtTag: "Esquiline & Palatine",
      audit: {
        passed: true,
        auditedBy: "critic-c11",
        vertexCount: 8706,
        triangleCount: 4050,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Fixed central attic pediment orientation to face +v forward and closed 0.2m upper brick core gap behind tier-2 arcade.",
      },
    },
    landmarkTypes: ["nymphaeum"],
    cultures: ["roman", "byzantine"],
    priority: 10,
    build: buildRomanNymphaeum,
  },
  {
    meta: {
      id: "archetype:roman:street-fountain",
      title: "Civic Marble Lacus Fountain",
      latinName: "Lacus Publicus",
      category: "archetype",
      culture: "roman",
      eraSpan: [-144, 537],
      dimensionsM: [8, 8, 4.4],
      materials: ["Carrara marble", "Tivoli travertine", "Imperial porphyry", "Silex basalt", "Aged & gilt bronze"],
      tinyGladeDetails: [
        "Octagonal silex basalt and travertine stepped splash apron",
        "Molded Carrara marble basin ring filled with cerulean water",
        "Porphyry-stemmed marble labrum bowl with four bronze spouts and gilt pigna finial",
        "Velvet 3D bryophyte moss cushions nestled along the wet marble coping",
      ],
      historicalSources: [
        "Frontinus, De Aquaeductu Urbis Romae 78 (591 public lacus of Rome)",
        "Platner-Ashby, Topographical Dictionary of Ancient Rome, s.v. Lacus, Meta Sudans",
        "LTUR III, s.v. Lacus Iuturnae, Meta Sudans, Pigna",
        "Claridge, Rome: An Oxford Archaeological Guide (Aqueducts & Street Fountains)",
      ],
      districtTag: "Crossroads & Vici",
      audit: {
        passed: true,
        auditedBy: "critic-c11",
        vertexCount: 2166,
        triangleCount: 1010,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Verified octagonal basalt-travertine apron, molded marble basin, porphyry labrum, bronze spouts, moss & clean grounding.",
      },
    },
    landmarkTypes: ["fountain"],
    cultures: ["roman", "byzantine"],
    priority: 10,
    build: buildRomanFountain,
  },
  {
    meta: {
      id: "archetype:roman:civic-wellhead",
      title: "Sculpted Travertine Puteal Well",
      latinName: "Puteal Publicum",
      category: "archetype",
      culture: "roman",
      eraSpan: [-300, 537],
      dimensionsM: [4.2, 4.2, 3.6],
      materials: ["Tivoli travertine", "Carrara marble puteal", "Aged oak timber", "Kiln terracotta tiles"],
      tinyGladeDetails: [
        "Octagonal cobblestone-paved travertine well plinth",
        "Molded cylindrical marble puteal curb over shadowed cistern water",
        "Knee-braced oak timber canopy with windlass roller, hanging bucket, and sagging kiln-tile gable roof",
        "Terracotta water amphora and damp bryophyte moss cushions at the curb foot",
      ],
      historicalSources: [
        "Vitruvius, De Architectura 8.6.12–15 (Cisterns and public wells)",
        "Platner-Ashby, Topographical Dictionary of Ancient Rome, s.v. Puteal Libonis",
        "LTUR IV, s.v. Puteal Libonis / Scribonianum",
        "Claridge, Rome: An Oxford Archaeological Guide (Forum & Insula Cisterns)",
      ],
      districtTag: "Forum & Residential Vici",
      audit: {
        passed: true,
        auditedBy: "critic-c11",
        vertexCount: 1508,
        triangleCount: 718,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Added hemp windlass rope connecting axle to hanging oak bucket; verified sagging canopy & puteal grounding.",
      },
    },
    landmarkTypes: ["well"],
    cultures: ["roman", "byzantine"],
    priority: 10,
    build: buildRomanWell,
  },
  {
    meta: {
      id: "archetype:roman:macellum-market",
      title: "Travertine-Arcaded Macellum & Tholos",
      latinName: "Macellum Publicum",
      category: "archetype",
      culture: "roman",
      eraSpan: [-179, 537],
      dimensionsM: [58, 46, 12],
      materials: ["Tivoli travertine", "Opus testaceum brick", "Limewash ochre plaster", "Carrara marble", "Plant-dyed linen awnings", "Kiln terracotta"],
      tinyGladeDetails: [
        "Two-storey travertine-arcaded tabernae quadrangle with quoined upper galleries and sagging kiln-tile roofs",
        "Inward-facing cantilevered oak maeniana balconies and climbing Hedera ivy on courtyard piers",
        "Central peripteral marble tholos pavilion with cerulean fish basin and bell-flared conical roof",
        "Striped plant-dyed linen market stalls laden with produce and wares around clear courtyard aisles",
      ],
      historicalSources: [
        "Lanciani, Forma Urbis Romae (FUR), Tav. 36 (Macellum Magnum on the Caelian)",
        "Platner-Ashby, Topographical Dictionary of Ancient Rome, s.v. Macellum, Macellum Liviae, Macellum Magnum",
        "LTUR III, s.v. Macellum, Macellum Liviae, Macellum Magnum",
        "Vitruvius, De Architectura 5.1 (Civic markets and tabernae)",
        "Claridge, Rome: An Oxford Archaeological Guide (Commercial Markets)",
      ],
      districtTag: "Caelian, Esquiline & Subura",
      audit: {
        passed: true,
        auditedBy: "critic-c11",
        vertexCount: 19010,
        triangleCount: 8792,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Fixed front marble gateway pediment orientation (+v) and reversed inverted courtyard maenianum railing directions.",
      },
    },
    landmarkTypes: ["market"],
    cultures: ["roman", "byzantine"],
    priority: 10,
    build: buildRomanMacellum,
  },
];
