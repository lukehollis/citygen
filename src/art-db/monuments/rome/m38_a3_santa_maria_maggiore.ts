// Rome Monument Shard M38 — Great Early Christian Basilicas (Esquiline, Oppian, Viminal & Caelian)
// Bespoke Tiny Glade blueprints for Santa Maria Maggiore, San Pietro in Vincoli,
// Santa Pudenziana, and San Clemente (the lower basilica).

import { TG_ROMAN_PALETTE, TG_SURF, TgCityKit, makeFacadeSurf } from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { FACADE, mix, shade, type Solid, type Surface } from "@/worlds/cities/engine/solids";

const P = TG_ROMAN_PALETTE;

/** Safe arcade emitter preventing degenerate arch triangulation on narrow bays or low clerestory bands. */
function safeArcade(
  k: TgCityKit, u: number, v: number, y: number, w: number, d: number, h: number, n: number,
  color: string, turn = 0, surf: Surface = TG_SURF.opusTestaceum, archWFrac = 0.6, archHFrac = 0.54, detail = false
): void {
  const count = Math.max(1, Math.round(n));
  const bay = Math.max(0.5, w / count);
  const aw = Math.min(bay * Math.min(0.76, archWFrac), Math.max(0.32, (h - 0.65) * 1.35));
  const ah = Math.max(0.25, Math.min(h * archHFrac, h - aw * 0.5 - 0.4));
  if (h <= aw * 0.5 + 0.44 || w < 0.8) {
    k.box(u, v, y, w, d, h, color, surf, undefined, turn, detail);
    return;
  }
  k.arcade(u, v, y, w, d, h, count, aw, ah, color, turn, surf, detail);
}

/** Gilt bronze Early Christian cross finial mounted atop a travertine apex plinth. */
function apexCross(k: TgCityKit, u: number, v: number, y: number, h = 2.0): void {
  k.box(u, v, y, 0.5, 0.5, 0.32, P.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
  k.cyl(u, v, y + 0.32, 0.08, h, P.giltBronze, 6, 0.06, undefined, undefined, true);
  k.box(u, v, y + 0.32 + h * 0.66, 0.14, h * 0.56, 0.14, P.giltBronze, undefined, undefined, 0, true);
}

/** Marble Early Christian atrium *cantharus* ablution fountain with cerulean water and moss rim. */
function cantharusFountain(k: TgCityKit, u: number, v: number, y: number, r = 2.0): void {
  k.cyl(u, v, y, r * 1.18, 0.3, P.travertine, 8, r * 1.12, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  k.cyl(u, v, y + 0.3, r, 0.7, P.carraraMarble, 8, r, TG_SURF.grandAshlar);
  k.cyl(u, v, y + 0.36, r * 0.82, 0.66, P.ceruleanWater, 8);
  k.cyl(u, v, y + 0.36, r * 0.2, 1.3, P.carraraMarble, 10, r * 0.13, undefined, undefined, true);
  k.dome(u, v, y + 1.62, r * 0.23, 0.44, P.agedBronze, 8, undefined, true);
  k.mossCushions(u, v, y + 0.34, r * 1.6, r * 1.6, 4, 0.32);
}

/** Projecting semicircular brick apse (`-u`) with radial buttress pilasters, cornice ring, and tiled half-dome. */
function ribbedBrickApse(
  k: TgCityKit, uCenter: number, vCenter: number, y: number, radius: number, wallH: number,
  brickC: string, roofC: string, ribs = 5, giltRim = false
): void {
  const r = Math.max(1.2, radius);
  k.cyl(uCenter, vCenter, y, r, wallH, brickC, 20, undefined, TG_SURF.opusTestaceum);
  const rimC = giltRim ? mix(P.travertine, P.giltBronze, 0.25) : P.travertine;
  k.ring(uCenter, vCenter, y, r + 0.26, r + 0.26, 0.4, Math.min(1.0, wallH * 0.09), P.travertine, {
    a0: Math.PI * 0.5, a1: Math.PI * 1.5, seg: 18, surf: TG_SURF.travertineAshlar,
  });
  k.ring(uCenter, vCenter, y + wallH - 0.52, r + 0.3, r + 0.3, 0.5, 0.52, rimC, {
    a0: Math.PI * 0.5, a1: Math.PI * 1.5, seg: 18, surf: TG_SURF.travertineAshlar,
  });
  const ribCount = Math.max(3, ribs);
  for (let i = 0; i < ribCount; i++) {
    const a = Math.PI * 0.62 + (Math.PI * 0.76 * i) / Math.max(1, ribCount - 1);
    k.box(uCenter + Math.cos(a) * (r + 0.08), vCenter + Math.sin(a) * (r + 0.08), y + 0.2, 0.46, 0.56, wallH - 0.52, shade(brickC, 0.92), TG_SURF.opusTestaceum, undefined, a, true);
  }
  k.dome(uCenter, vCenter, y + wallH, r + 0.24, Math.max(1.8, r * 0.44), roofC, 20, TG_SURF.terracottaRoof);
}

/** Multi-tier Roman brick campanile with travertine stringcourses, mullioned belfry arcades, and tiled roof cap. */
function brickCampanile(
  k: TgCityKit, u: number, v: number, y: number, tw: number, shaftH: number,
  tiers: number, tierH: number, bays: number, brickC: string, roofC: string, conicalSpire: boolean
): void {
  k.quoinedWallBox(u, v, y, tw, tw, shaftH, {
    wallColor: brickC, quoinColor: P.travertine, surf: TG_SURF.opusTestaceum, floors: Math.max(2, Math.round(shaftH / 5.5)),
  });
  let curY = y + shaftH;
  const count = Math.max(1, tiers);
  for (let t = 0; t < count; t++) {
    k.box(u, v, curY, tw + 0.46, tw + 0.46, 0.34, P.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
    const stageY = curY + 0.34;
    const sh = Math.max(2.1, tierH - 0.34);
    const faceW = Math.max(1.8, tw - 0.16);
    k.box(u, v, stageY, tw * 0.62, tw * 0.62, sh, shade(brickC, 0.52), undefined, undefined, 0, true);
    for (const sgn of [-1, 1]) {
      safeArcade(k, u, v + sgn * (tw * 0.5 - 0.24), stageY, faceW, 0.44, sh, bays, brickC, 0, TG_SURF.opusTestaceum, 0.64, 0.58);
      safeArcade(k, u + sgn * (tw * 0.5 - 0.24), v, stageY, faceW, 0.44, sh, bays, brickC, Math.PI / 2, TG_SURF.opusTestaceum, 0.64, 0.58);
    }
    curY += tierH;
  }
  k.box(u, v, curY, tw + 0.6, tw + 0.6, 0.44, shade(P.travertine, 1.03), TG_SURF.travertineAshlar);
  const capY = curY + 0.44;
  if (conicalSpire) {
    k.bellConicalRoof(u, v, capY, tw * 0.56, Math.max(3.6, tw * 0.92), roofC, TG_SURF.terracottaRoof, 16, P.giltBronze);
  } else {
    const pyrH = Math.max(1.8, tw * 0.44);
    k.pyr(u, v, capY, tw + 0.7, tw + 0.7, pyrH, roofC, TG_SURF.terracottaRoof);
    apexCross(k, u, v, capY + pyrH - 0.12, 1.5);
  }
}

/** Shared Early Christian three-aisle clerestory basilica body with sagging 6-swatch kiln roofs & buttressed flanks. */
function basilicaCore(
  k: TgCityKit, u: number, y0: number, bodyL: number, naveW: number, naveH: number, aisleW: number, aisleH: number,
  opts: { brickC: string; aisleC?: string; roofC: string; gableC: string; clerestoryBays: number; buttresses: number; roofH: number; relievingArches?: number }
): void {
  const aisleC = opts.aisleC ?? shade(opts.brickC, 0.96);
  k.quoinedWallBox(u, 0, y0, bodyL, naveW, naveH, {
    wallColor: opts.brickC, quoinColor: P.travertine, surf: TG_SURF.opusTestaceum, floors: naveH > 16 ? 3 : 2,
  });
  for (const sv of [-1, 1]) {
    safeArcade(k, u, sv * (naveW * 0.5 - 0.15), y0 + naveH * 0.55, bodyL - 1.8, 0.66, naveH * 0.36, opts.clerestoryBays, shade(opts.brickC, 1.05), 0, TG_SURF.opusTestaceum, 0.54, 0.55);
    k.box(u, sv * (naveW * 0.5 + 0.16), y0 + naveH * 0.52, bodyL + 0.3, 0.44, 0.34, P.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
  }
  k.box(u, 0, y0 + naveH - 0.44, bodyL + 0.6, naveW + 0.6, 0.48, P.travertine, TG_SURF.travertineAshlar);
  k.saggingGableRoof(u, 0, y0 + naveH, bodyL, naveW, opts.roofH, {
    roofColor: opts.roofC, gableWallColor: opts.gableC, segments: bodyL > 40 ? 4 : 3, antefixes: true, eaveOverhang: 0.38,
  });
  for (const sv of [-1, 1]) {
    const av = sv * (naveW * 0.5 + aisleW * 0.5);
    const vOut = sv * (naveW * 0.5 + aisleW);
    k.box(u, av, y0, bodyL - 0.8, aisleW, aisleH, aisleC, TG_SURF.opusTestaceum);
    if (opts.relievingArches) {
      safeArcade(k, u, vOut - sv * 0.18, y0 + 0.38, bodyL - 2.0, 0.5, aisleH * 0.84, opts.relievingArches, shade(aisleC, 1.07), 0, TG_SURF.opusTestaceum, 0.68, 0.58, true);
    } else {
      const nBut = Math.max(2, opts.buttresses);
      for (let i = 0; i < nBut; i++) {
        const bu = u - bodyL * 0.44 + (bodyL * 0.88 * i) / Math.max(1, nBut - 1);
        k.box(bu, vOut, y0, 0.52, 0.5, aisleH - 0.24, shade(aisleC, 0.93), TG_SURF.opusTestaceum, undefined, 0, true);
        k.box(bu, vOut, y0 + aisleH - 0.26, 0.66, 0.62, 0.24, P.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
      }
    }
    k.saggingGableRoof(u, av, y0 + aisleH, bodyL - 1.0, aisleW - 0.2, Math.min(2.4, aisleW * 0.21), {
      roofColor: shade(opts.roofC, 0.94), gableWallColor: aisleC, segments: bodyL > 34 ? 3 : 2, eaveOverhang: 0.25,
    });
  }
}

// --- 1. Santa Maria Maggiore (a3-santa-maria-maggiore) -------------------------------------------

function buildSantaMariaMaggiore(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;
  const brick = mix(P.opusBrick, ctx.brick, 0.45);
  const brickWarm = shade(brick, 1.06);
  const roofC = k.pickKilnTile();

  // Raised Cispius hill travertine stylobate & monumental entrance stairs (+u)
  const plinthH = Math.min(1.6, H * 0.055);
  const y0 = y + plinthH;
  k.box(0, 0, y, L - 0.8, W - 0.8, plinthH * 0.46, shade(P.travertine, 0.94), TG_SURF.travertineAshlar);
  k.box(0, 0, y + plinthH * 0.46, L - 1.5, W - 1.5, plinthH * 0.54, P.travertineWarm, TG_SURF.grandAshlar, TG_SURF.marblePaving);
  const stairW = W * 0.5;
  const stairD = L * 0.055;
  for (let i = 0; i < 5; i++) {
    const run = stairD * (1 - i / 5);
    k.box(L * 0.43 + run * 0.5, 0, y, run, stairW, (plinthH * (i + 1)) / 5, P.carraraMarble, undefined, TG_SURF.marblePaving);
  }
  for (const sv of [-1, 1]) {
    k.box(L * 0.455, sv * (stairW * 0.5 + 0.65), y, stairD + 0.5, 1.25, plinthH + 0.45, P.travertine, TG_SURF.grandAshlar);
    k.statue(L * 0.455, sv * (stairW * 0.5 + 0.65), y0 + 0.45, 2.5, P.agedBronze, false, false);
  }

  // Forecourt esplanade (+u) with opus sectile carpet, central cantharus, Ionic porticoes & Cispius garden beds
  const courtU = L * 0.345;
  const courtL = L * 0.145;
  k.box(courtU, 0, y0, courtL, W * 0.46, 0.14, P.carraraMarble, undefined, TG_SURF.opusSectileSquare);
  cantharusFountain(k, courtU + 0.6, 0, y0 + 0.14, Math.min(2.4, W * 0.032));
  const portH = H * 0.25;
  for (const sv of [-1, 1]) {
    const pv = sv * W * 0.265;
    k.colRow(L * 0.28, pv, L * 0.41, pv, 6, y0, portH, 0.36, "ionic", P.carraraMarble);
    k.box(courtU, pv + sv * 1.4, y0 + portH, courtL + 0.6, 3.6, 0.55, P.travertine, TG_SURF.travertineAshlar);
    k.saggingGableRoof(courtU, pv + sv * 1.4, y0 + portH + 0.55, courtL, 3.2, 1.05, { roofColor: shade(roofC, 0.96), gableWallColor: P.travertine, segments: 2, eaveOverhang: 0.28 });
    const gv = sv * W * 0.375;
    k.box(courtU, gv, y0, courtL * 0.9, W * 0.13, 0.24, "#77684c", TG_SURF.beatenEarth, TG_SURF.beatenEarth);
    for (let bi = 0; bi < 4; bi++) {
      const bu = courtU - courtL * 0.34 + (courtL * 0.68 * bi) / 3;
      k.dome(bu, gv, y0 + 0.22, 0.62 + (bi % 2) * 0.14, 0.45 + (bi % 3) * 0.1, bi % 2 === 0 ? "#597445" : "#4d673b", 7, TG_SURF.shrubFoliage, true);
    }
    k.cypress(L * 0.305, gv, y0 + 0.3, Math.min(9.6, H * 0.32));
    k.stonePine(L * 0.375, gv, y0 + 0.3, Math.min(11.0, W * 0.14));
  }

  // Five-bay Papal Benediction Loggia & Narthex Front (+u)
  const narU = L * 0.23;
  const narD = L * 0.072;
  const narW = W * 0.46;
  const narH1 = H * 0.31;
  const narH2 = H * 0.27;
  k.box(narU - narD * 0.18, 0, y0, narD * 0.64, narW - 0.6, narH1 + narH2, P.limewashCream, makeFacadeSurf(FACADE.temple, narH1, y0, 4.2, true));
  safeArcade(k, narU + narD * 0.36, 0, y0, narW, 1.35, narH1, 5, P.travertine, Math.PI / 2, TG_SURF.grandAshlar, 0.62, 0.58);
  k.colRow(narU + narD * 0.48, -narW * 0.46, narU + narD * 0.48, narW * 0.46, 6, y0, narH1 - 0.4, 0.46, "ionic", P.carraraMarble);
  k.box(narU, 0, y0 + narH1, narD + 0.7, narW + 0.7, 0.65, shade(P.travertine, 1.04), TG_SURF.grandAshlar);
  safeArcade(k, narU + narD * 0.34, 0, y0 + narH1 + 0.65, narW * 0.68, 1.2, narH2, 3, P.travertine, Math.PI / 2, TG_SURF.grandAshlar, 0.64, 0.58);
  k.maenianum(narU + narD * 0.52, 0, y0 + narH1 + 0.65, Math.min(12, narW * 0.36), 1.15, -Math.PI / 2);
  const narTop = y0 + narH1 + narH2 + 0.65;
  k.box(narU, 0, narTop, narD + 0.9, narW + 0.9, 0.72, P.carraraMarble, TG_SURF.grandAshlar);
  k.gable(narU + narD * 0.25, 0, narTop + 0.72, narW * 0.58, 2.2, narW * 0.085, roofC, TG_SURF.terracottaRoof, P.carraraMarble, Math.PI / 2);
  apexCross(k, narU + narD * 0.25, 0, narTop + 0.72 + narW * 0.085, 2.4);
  for (const frac of [-0.44, -0.28, 0.28, 0.44]) k.statue(narU + narD * 0.3, narW * frac, narTop + 0.72, 2.8, P.carraraMarble, false, false);

  // Three-aisle 5th-century clerestory nave, aisles & symmetrical domed papal chapels (Sistine & Pauline)
  const bodyL = L * 0.54;
  const bodyU = -L * 0.07;
  const naveW = W * 0.24;
  const naveH = H * 0.71;
  const aisleW = W * 0.125;
  const aisleH = H * 0.42;
  basilicaCore(k, bodyU, y0, bodyL, naveW, naveH, aisleW, aisleH, {
    brickC: brick, roofC, gableC: P.travertineWarm, clerestoryBays: 11, buttresses: 8, roofH: Math.min(H * 0.23, naveW * 0.25),
  });
  const chapW = W * 0.185;
  const chapU = -L * 0.155;
  const chapH = H * 0.44;
  for (const sv of [-1, 1]) {
    const chV = sv * (naveW * 0.5 + aisleW + chapW * 0.47);
    k.quoinedWallBox(chapU, chV, y0, chapW, chapW, chapH, { wallColor: brickWarm, quoinColor: P.travertine, surf: TG_SURF.opusTestaceum, floors: 2 });
    const drumR = chapW * 0.38;
    const drumH = H * 0.14;
    const domeH = H * 0.23;
    k.cyl(chapU, chV, y0 + chapH, drumR * 1.04, drumH, P.limewashCream, 18, undefined, makeFacadeSurf(FACADE.tower, drumH, y0 + chapH, 2.8, false));
    k.ring(chapU, chV, y0 + chapH + drumH - 0.35, drumR * 1.09, drumR * 1.09, 0.55, 0.4, P.travertine, { seg: 18 });
    k.steppedDome(chapU, chV, y0 + chapH + drumH, drumR, domeH, { stepCount: 3, domeColor: P.leadDome, stepColor: shade(P.leadDome, 0.92), seg: 20 });
    const lanY = y0 + chapH + drumH + domeH - 0.25;
    k.cyl(chapU, chV, lanY, drumR * 0.22, 2.2, P.travertine, 10, undefined, undefined, undefined, true);
    k.bellConicalRoof(chapU, chV, lanY + 2.2, drumR * 0.24, 1.8, P.leadDome, TG_SURF.metalDome, 10, P.giltBronze);
  }

  // Tall Esquiline Brick Campanile (+v), Octagonal Baptistery (-v), Rear Apse (-u) & Sacristies
  const campW = Math.min(7.8, W * 0.095);
  const campV = naveW * 0.5 + aisleW + campW * 0.45;
  brickCampanile(k, L * 0.115, campV, y0, campW, H * 0.58, 3, H * 0.135, 2, brickWarm, k.pickKilnTile(), true);
  const bapR = Math.min(6.2, W * 0.078);
  const bapV = -(naveW * 0.5 + aisleW + bapR * 0.85);
  k.cyl(L * 0.11, bapV, y0, bapR, H * 0.36, brick, 8, undefined, TG_SURF.opusTestaceum);
  k.ring(L * 0.11, bapV, y0 + H * 0.36 - 0.35, bapR + 0.35, bapR + 0.35, 0.55, 0.42, P.travertine, { seg: 8 });
  k.bellConicalRoof(L * 0.11, bapV, y0 + H * 0.36, bapR + 0.25, H * 0.15, roofC, TG_SURF.terracottaRoof, 8, P.giltBronze);

  const apseU = bodyU - bodyL * 0.5;
  const apseR = Math.max(1.8, Math.min(naveW * 0.5, L * 0.5 - Math.abs(apseU) - 0.65));
  ribbedBrickApse(k, apseU, 0, y0, apseR, naveH * 0.84, brick, roofC, 5, true);
  for (const sv of [-1, 1]) {
    const pv = sv * (naveW * 0.5 + aisleW * 0.55);
    k.quoinedWallBox(apseU - apseR * 0.25, pv, y0, apseR * 0.72, aisleW * 0.92, aisleH * 0.85, { wallColor: shade(brick, 0.95), quoinColor: P.travertine, surf: TG_SURF.opusTestaceum, floors: 2 });
    k.hip(apseU - apseR * 0.25, pv, y0 + aisleH * 0.85, apseR * 0.76, aisleW * 0.96, 1.8, roofC, TG_SURF.terracottaRoof);
    k.mossCushions(L * 0.43, sv * stairW * 0.42, y0 + 0.05, 3.2, 2.2, 4, 0.36);
  }
  k.climbingIvy(L * 0.11, bapV - bapR * 0.95, y0 + 0.5, H * 0.24, -Math.PI / 2);
  k.climbingIvy(chapU + chapW * 0.48, W * 0.35, y0 + 0.5, chapH * 0.55, 0);
  return k.out;
}

// --- 2. San Pietro in Vincoli (a3-san-pietro-vincoli) --------------------------------------------

function buildSanPietroInVincoli(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;
  const brick = mix(P.opusBrick, ctx.brick, 0.4);
  const roofC = k.pickKilnTile();

  // Oppian Hill travertine retaining podium + front steps ascending from the Subura side
  const { topY: y0 } = k.steppedPodium(0, 0, y, L - 1.0, W - 1.0, Math.min(1.8, H * 0.082), {
    stoneColor: P.travertine, marbleColor: P.carraraMarble, frontStairs: true, stairWidthFrac: 0.62, parotidStatues: false,
  });

  // Iconic 5-bay arched travertine entrance loggia & upper ochre piano nobile facade (+u)
  const narU = L * 0.325;
  const narD = L * 0.105;
  const narW = W * 0.84;
  const narH1 = H * 0.34;
  const narH2 = H * 0.27;
  k.box(narU - narD * 0.16, 0, y0, narD * 0.66, narW - 0.5, narH1, shade(brick, 0.92), TG_SURF.opusTestaceum);
  safeArcade(k, narU + narD * 0.38, 0, y0, narW, 1.15, narH1, 5, P.travertine, Math.PI / 2, TG_SURF.grandAshlar, 0.64, 0.6);
  k.colRow(narU + narD * 0.46, -narW * 0.47, narU + narD * 0.46, narW * 0.47, 6, y0, narH1 - 0.35, 0.38, "tuscan", P.carraraMarble);
  k.box(narU, 0, y0 + narH1, narD + 0.65, narW + 0.65, 0.56, shade(P.travertine, 1.05), TG_SURF.grandAshlar);
  k.quoinedWallBox(narU, 0, y0 + narH1 + 0.56, narD, narW, narH2, {
    wallColor: P.limewashOchre, quoinColor: P.travertine, surf: makeFacadeSurf(FACADE.domus, narH2, y0 + narH1 + 0.56, narW / 5, false), floors: 1,
  });
  safeArcade(k, narU + narD * 0.46, 0, y0 + narH1 + 1.15, narW * 0.84, 0.42, narH2 * 0.68, 5, P.travertineWarm, Math.PI / 2, TG_SURF.travertineAshlar, 0.46, 0.52, true);
  const narRoofH = Math.min(2.6, narD * 0.34);
  k.saggingGableRoof(narU, 0, y0 + narH1 + narH2 + 0.56, narW - 0.3, narD - 0.2, narRoofH, {
    roofColor: shade(roofC, 0.96), gableWallColor: P.travertine, turn: Math.PI / 2, segments: 3, eaveOverhang: 0.32,
  });
  apexCross(k, narU + narD * 0.2, 0, y0 + narH1 + narH2 + 0.56 + narRoofH, 1.9);

  // Three-aisle nave (20 Greek Doric columns) + projecting cruciform transept & crossing bell lantern
  const naveL = L * 0.415;
  const naveU = L * 0.068;
  const naveW = W * 0.38;
  const naveH = H * 0.7;
  const aisleH = H * 0.42;
  basilicaCore(k, naveU, y0, naveL, naveW, naveH, W * 0.2, aisleH, {
    brickC: brick, roofC, gableC: P.travertineWarm, clerestoryBays: 9, buttresses: 6, roofH: Math.min(H * 0.22, naveW * 0.26),
  });
  const trU = -L * 0.235;
  const trD = L * 0.195;
  const trW = W * 0.88;
  const trH = naveH * 0.98;
  k.quoinedWallBox(trU, 0, y0, trD, trW, trH, { wallColor: shade(brick, 1.02), quoinColor: P.travertine, surf: TG_SURF.opusTestaceum, floors: 2 });
  const trRoofH = Math.min(H * 0.22, trD * 0.26);
  k.saggingGableRoof(trU, 0, y0 + trH, trW - 0.4, trD - 0.2, trRoofH, {
    roofColor: k.pickKilnTile(), gableWallColor: P.travertineWarm, turn: Math.PI / 2, segments: 3, antefixes: true, eaveOverhang: 0.34,
  });
  const crY = y0 + trH + trRoofH - 0.35;
  k.cyl(trU, 0, crY, 1.45, 2.3, P.travertine, 8, undefined, TG_SURF.travertineAshlar, undefined, true);
  k.bellConicalRoof(trU, 0, crY + 2.3, 1.62, 2.4, P.leadDome, TG_SURF.metalDome, 8, P.giltBronze);

  // Tripartite semicircular rear apses + cloister wellhead (*puteal*) & Oppian terrace cypresses
  const apseU = trU - trD * 0.5;
  ribbedBrickApse(k, apseU, 0, y0, Math.max(1.6, Math.min(naveW * 0.48, L * 0.5 - Math.abs(apseU) - 0.6)), trH * 0.82, brick, roofC, 5, false);
  const subR = Math.max(1.2, Math.min(W * 0.105, L * 0.5 - Math.abs(apseU) - 0.7));
  for (const sv of [-1, 1]) {
    ribbedBrickApse(k, apseU, sv * W * 0.305, y0, subR, aisleH * 1.12, shade(brick, 0.95), shade(roofC, 0.94), 3, false);
    k.climbingIvy(trU + trD * 0.48, sv * W * 0.38, y0 + 0.5, trH * 0.44, 0);
  }
  const wellU = L * 0.08;
  const wellV = -W * 0.432;
  k.cyl(wellU, wellV, y0, 1.05, 0.95, P.carraraMarble, 10, 0.98, TG_SURF.grandAshlar, undefined, true);
  k.cyl(wellU, wellV, y0 + 0.2, 0.78, 0.82, P.ceruleanWater, 10, undefined, undefined, undefined, true);
  for (const du of [-0.85, 0.85]) k.col(wellU + du, wellV, y0 + 0.9, 0.16, 2.3, "ionic", P.carraraMarble, undefined, true);
  k.box(wellU, wellV, y0 + 3.2, 2.2, 0.44, 0.36, P.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
  k.mossCushions(wellU, wellV, y0 + 0.06, 2.2, 1.4, 4, 0.28);
  k.cypress(L * 0.18, W * 0.432, y0, Math.min(8.2, H * 0.38));
  k.cypress(L * 0.01, W * 0.432, y0, Math.min(7.4, H * 0.34));
  k.mossCushions(L * 0.39, -W * 0.36, y0 + 0.06, 2.4, 2.0, 3, 0.32);
  return k.out;
}

// --- 3. Santa Pudenziana (a3-santa-pudenziana) ---------------------------------------------------

function buildSantaPudenziana(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;
  const bathBrick = mix(P.opusBrickDark, P.opusBrick, 0.45);
  const upperBrick = mix(P.opusBrick, ctx.brick, 0.4);
  const roofC = k.pickKilnTile();

  // Sunken Viminal forecourt floor framed by raised Vicus Patricius retaining parapets (+u) & descending stairs
  const y0 = y + 0.28;
  k.box(0, 0, y, L - 0.8, W - 0.8, 0.28, P.travertineWarm, TG_SURF.travertineAshlar, TG_SURF.cobbleCourt);
  const wallU = L * 0.455;
  const retainH = 1.45;
  const gateW = W * 0.26;
  const sideWallW = Math.max(2.0, (W - 1.4 - gateW) * 0.5);
  for (const sv of [-1, 1]) {
    const swV = sv * (gateW * 0.5 + sideWallW * 0.5);
    k.box(wallU, swV, y0, 1.05, sideWallW, retainH, bathBrick, TG_SURF.opusTestaceum);
    k.box(wallU, swV, y0 + retainH, 1.28, sideWallW + 0.1, 0.26, P.travertine, TG_SURF.travertineAshlar);
    k.box(L * 0.335, sv * W * 0.462, y0, L * 0.235, 0.95, retainH, bathBrick, TG_SURF.opusTestaceum);
    k.box(L * 0.335, sv * W * 0.462, y0 + retainH, L * 0.24, 1.18, 0.26, P.travertine, TG_SURF.travertineAshlar);
  }
  safeArcade(k, wallU, 0, y0, gateW, 1.25, 4.1, 1, P.travertine, Math.PI / 2, TG_SURF.grandAshlar, 0.56, 0.58);
  k.box(wallU, 0, y0 + 4.1, 1.55, gateW + 0.6, 0.46, shade(P.travertine, 1.04), TG_SURF.grandAshlar);
  for (const sv of [-1, 1]) k.cyl(wallU, sv * gateW * 0.46, y0 + 4.56, 0.28, 0.72, P.carraraMarble, 8, 0.14, undefined, undefined, true);
  for (let i = 0; i < 4; i++) {
    const run = 2.6 * (1 - i / 4);
    k.box(wallU - 0.65 - run * 0.5, 0, y0, run, gateW * 0.78, (1.15 * (i + 1)) / 4, P.carraraMarble, undefined, TG_SURF.marblePaving);
  }

  // Converted 2nd-century Antonine Thermae Novatianae hall with blocked thermal relieving arcades
  const bodyL = L * 0.54;
  const bodyU = -L * 0.05;
  const naveW = W * 0.36;
  const naveH = H * 0.73;
  const aisleH = H * 0.46;
  const naveRoofH = Math.min(H * 0.23, naveW * 0.27);
  basilicaCore(k, bodyU, y0, bodyL, naveW, naveH, W * 0.165, aisleH, {
    brickC: upperBrick, aisleC: bathBrick, roofC, gableC: P.limewashApricot, clerestoryBays: 7, buttresses: 5, roofH: naveRoofH, relievingArches: 5,
  });

  // Marble-columned Lamb-of-God portal & frescoed apricot/ochre front facade (+u)
  const facU = bodyU + bodyL * 0.5;
  k.box(facU + 0.12, 0, y0, 0.42, naveW + 0.3, naveH, P.limewashOchre, makeFacadeSurf(FACADE.temple, naveH * 0.5, y0, 3.6, true));
  for (const sv of [-1, 1]) k.col(facU + 0.58, sv * 1.85, y0, 0.28, 4.1, "corinthian", P.carraraMarble, undefined, true);
  k.box(facU + 0.52, 0, y0 + 4.1, 0.92, 4.8, 0.68, P.carraraMarble, TG_SURF.grandAshlar, undefined, 0, true);
  k.box(facU + 0.25, 0, y0 + 0.08, 0.55, 2.75, 4.0, P.agedOak, TG_SURF.timberGrain, undefined, 0, true);
  k.box(facU + 0.32, 0, y0 + naveH * 0.52, 0.68, naveW + 0.65, 0.44, P.travertine, TG_SURF.travertineAshlar);
  k.box(facU + 0.28, 0, y0 + naveH * 0.58, 0.32, naveW * 0.72, naveH * 0.24, P.limewashApricot, undefined, undefined, 0, true);
  safeArcade(k, facU + 0.36, 0, y0 + naveH * 0.58, naveW * 0.74, 0.34, naveH * 0.28, 5, P.travertineWarm, Math.PI / 2, TG_SURF.travertineAshlar, 0.52, 0.52, true);
  apexCross(k, facU + 0.15, 0, y0 + naveH + naveRoofH - 0.15, 1.8);

  // Vaulted thermal side chapel (+v), 5-stage Romanesque trifore brick campanile (-v) & exedra apse (-u)
  const capU = -L * 0.1;
  const capV = W * 0.365;
  const capL = L * 0.22;
  const capW = W * 0.17;
  k.quoinedWallBox(capU, capV, y0, capL, capW, aisleH * 0.92, { wallColor: bathBrick, quoinColor: P.travertine, surf: TG_SURF.opusTestaceum, floors: 1 });
  k.vault(capU, capV, y0 + aisleH * 0.92, capL - 0.3, capW - 0.3, 1.9, shade(roofC, 0.92), 0, TG_SURF.terracottaRoof, 10);
  k.dome(capU, capV, y0 + aisleH * 0.92 + 1.5, Math.min(capL, capW) * 0.3, 1.8, P.leadDome, 14, TG_SURF.metalDome);
  brickCampanile(k, -L * 0.2, -W * 0.388, y0, Math.min(5.2, W * 0.13), H * 0.45, 3, H * 0.185, 3, upperBrick, k.pickKilnTile(), false);

  const apseU = bodyU - bodyL * 0.5;
  ribbedBrickApse(k, apseU, 0, y0, Math.max(1.5, Math.min(naveW * 0.48, L * 0.5 - Math.abs(apseU) - 0.6)), naveH * 0.82, bathBrick, roofC, 5, true);
  for (const sv of [-1, 1]) {
    k.cypress(L * 0.29, sv * W * 0.37, y0, Math.min(7.8, H * 0.43));
    k.mossCushions(L * 0.35, sv * W * 0.41, y0 + 0.05, 3.0, 1.4, 3, 0.32);
    k.climbingIvy(L * 0.34, sv * W * 0.44, y0 + 0.45, retainH * 1.15, sv > 0 ? -Math.PI / 2 : Math.PI / 2);
  }
  k.stonePine(L * 0.36, -W * 0.24, y0, Math.min(8.2, W * 0.21));
  k.climbingIvy(capU + capL * 0.48, capV, y0 + 0.5, aisleH * 0.65, 0);
  return k.out;
}

// --- 4. San Clemente — The Lower Basilica (a3-san-clemente-lower) --------------------------------

function buildSanClementeLower(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;
  const brick = mix(P.opusBrick, ctx.brick, 0.5);
  const roofC = k.pickKilnTile();
  const spolia = [P.carraraMarble, P.cipollino, P.gialloAntico, P.porphyry] as const;

  // Stratified 1st-c. tufa horreum & 2nd-c. Mithraeum brick substructure podium with exposed front stair zone
  const subH = Math.min(1.85, H * 0.115);
  const y0 = y + subH;
  const proU = L * 0.445;
  const subFrontU = Math.min(L * 0.5 - 2.3, proU + 1.15);
  const subBackU = -L * 0.5 + 0.5;
  const subL = Math.max(8, subFrontU - subBackU);
  const subCenterU = (subFrontU + subBackU) * 0.5;
  k.box(subCenterU, 0, y, subL, W - 1.0, subH * 0.58, P.anisTufa, TG_SURF.rusticAshlar);
  k.box(subCenterU, 0, y + subH * 0.58, subL - 0.4, W - 1.4, subH * 0.42, P.opusBrickDark, TG_SURF.opusTestaceum, TG_SURF.travertineAshlar);
  for (const sv of [-1, 1]) {
    safeArcade(k, -L * 0.12, sv * (W * 0.5 - 0.65), y + 0.12, L * 0.42, 0.42, subH - 0.18, 7, P.peperino, 0, TG_SURF.rusticAshlar, 0.52, 0.5, true);
  }

  // Via Labicana gabled *prothyron* entrance canopy (+u) & exposed ascending travertine stairs
  const proW = W * 0.3;
  const proH = H * 0.34;
  const wallW = Math.max(2.0, (W - 1.8 - proW) * 0.5);
  for (const sv of [-1, 1]) {
    k.box(proU, sv * (proW * 0.5 + wallW * 0.5), y0, 0.9, wallW, proH * 0.85, brick, TG_SURF.opusTestaceum);
    k.box(proU, sv * (proW * 0.5 + wallW * 0.5), y0 + proH * 0.85, 1.15, wallW + 0.1, 0.28, P.travertine, TG_SURF.travertineAshlar);
  }
  const stairDepth = Math.max(1.4, Math.min(2.6, L * 0.5 - subFrontU - 0.3));
  for (let i = 0; i < 4; i++) {
    const run = stairDepth * (1 - i / 4);
    k.box(subFrontU + run * 0.5, 0, y, run, proW * 0.86, (subH * (i + 1)) / 4, P.travertine, undefined, TG_SURF.marblePaving);
  }
  k.colRow(proU + 0.9, -proW * 0.42, proU + 0.9, proW * 0.42, 4, y0, proH, 0.28, "ionic", P.carraraMarble);
  k.box(proU + 0.3, 0, y0 + proH, 2.5, proW + 0.5, 0.45, P.travertine, TG_SURF.travertineAshlar);
  k.saggingGableRoof(proU + 0.3, 0, y0 + proH + 0.45, 2.4, proW, 1.45, { roofColor: roofC, gableWallColor: P.travertine, segments: 1, eaveOverhang: 0.28 });

  // Full enclosed 4th-century *quadriporticus* atrium seamlessly joining prothyron wall and narthex
  const atU = L * 0.298;
  const atL = L * 0.296;
  const atW = W - 1.8;
  const portD = Math.min(3.8, W * 0.12);
  const portH = H * 0.31;
  k.box(atU, 0, y0, atL - portD, atW - portD * 2, 0.12, P.travertineWarm, undefined, TG_SURF.opusSectileSquare);
  cantharusFountain(k, atU, 0, y0 + 0.12, Math.min(2.0, W * 0.065));
  for (const sv of [-1, 1]) {
    const outerV = sv * (atW * 0.5 - 0.45);
    const colV = sv * (atW * 0.5 - portD + 0.45);
    const roofV = sv * (atW * 0.5 - portD * 0.5);
    k.box(atU, outerV, y0, atL, 0.85, portH + 0.5, brick, TG_SURF.opusTestaceum);
    for (let i = 0; i < 7; i++) k.col(atU - atL * 0.44 + (atL * 0.88 * i) / 6, colV, y0, 0.26, portH, "ionic", spolia[(i + (sv > 0 ? 1 : 0)) % spolia.length]);
    k.box(atU, roofV, y0 + portH, atL + 0.4, portD + 0.3, 0.42, P.travertine, TG_SURF.travertineAshlar);
    k.saggingGableRoof(atU, roofV, y0 + portH + 0.42, atL - 0.2, portD - 0.2, 0.95, { roofColor: shade(roofC, 0.95), gableWallColor: P.travertine, segments: 2, eaveOverhang: 0.22 });
    for (const su of [-1, 1]) k.cypress(atU + su * atL * 0.28, sv * (atW * 0.5 - portD - 2.1), y0 + 0.1, Math.min(7.2, H * 0.45));
  }

  // Open 5-bay spolia columned narthex + wide 4th-c. basilica nave + early medieval *campanile a vela*
  const narU = L * 0.12;
  const narD = L * 0.062;
  const narW = W * 0.86;
  const narH = H * 0.38;
  safeArcade(k, narU + narD * 0.36, 0, y0, narW, 0.82, narH, 5, brick, Math.PI / 2, TG_SURF.opusTestaceum, 0.64, 0.58);
  for (let i = 0; i < 6; i++) k.col(narU + narD * 0.46, -narW * 0.46 + (narW * 0.92 * i) / 5, y0, 0.28, narH * 0.82, "corinthian", spolia[i % spolia.length]);
  k.saggingGableRoof(narU, 0, y0 + narH, narW - 0.4, narD - 0.2, 1.25, { roofColor: shade(roofC, 0.94), gableWallColor: P.travertineWarm, turn: Math.PI / 2, segments: 2, eaveOverhang: 0.24 });

  const naveL = L * 0.425;
  const naveU = -L * 0.12;
  const naveW = W * 0.42;
  const naveH = H * 0.66;
  const aisleW = W * 0.22;
  const aisleH = H * 0.4;
  const naveRoofH = Math.min(H * 0.24, naveW * 0.24);
  basilicaCore(k, naveU, y0, naveL, naveW, naveH, aisleW, aisleH, {
    brickC: brick, roofC, gableC: P.limewashCream, clerestoryBays: 9, buttresses: 7, roofH: naveRoofH,
  });
  const bcU = naveU + naveL * 0.48;
  const bcY = y0 + naveH + naveRoofH - 0.4;
  safeArcade(k, bcU, 0, bcY, 3.8, 0.62, 2.7, 2, brick, Math.PI / 2, TG_SURF.opusTestaceum, 0.62, 0.56);
  for (const bv of [-0.95, 0.95]) k.cyl(bcU, bv, bcY + 1.15, 0.24, 0.52, P.agedBronze, 8, 0.1, undefined, undefined, true);
  k.gable(bcU, 0, bcY + 2.7, 4.1, 0.9, 0.95, roofC, TG_SURF.terracottaRoof, brick, Math.PI / 2);
  apexCross(k, bcU, 0, bcY + 3.6, 1.3);
  k.maenianum(naveU + 1.5, naveW * 0.5 + aisleW + 0.55, y0 + aisleH * 0.54, 6.2, 1.1, 0);

  // Deep semicircular brick apse (-u) directly above the 2nd-c. Mithraeum + moss & climbing ivy
  const apseU = naveU - naveL * 0.5;
  const apseR = Math.max(1.5, Math.min(naveW * 0.48, L * 0.5 - Math.abs(apseU) - 0.6));
  ribbedBrickApse(k, apseU, 0, y0, apseR, naveH * 0.82, brick, roofC, 5, false);
  k.mossCushions(proU - 1.8, 0, y0 + 0.06, 2.8, proW * 0.7, 4, 0.34);
  k.climbingIvy(naveU - naveL * 0.25, -(naveW * 0.5 + aisleW + 0.05), y + 0.5, subH + aisleH * 0.68, -Math.PI / 2);
  k.climbingIvy(apseU - apseR * 0.72, apseR * 0.72, y + 0.5, subH + naveH * 0.44, Math.PI * 0.75);
  return k.out;
}

export const MONUMENT_SHARD_M38: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a3-santa-maria-maggiore",
      title: "Santa Maria Maggiore",
      latinName: "Basilica Sanctae Mariae Maioris (Basilica Liberiana)",
      category: "monument",
      culture: "roman",
      eraSpan: [440, 2100],
      landmarkIds: ["a3-santa-maria-maggiore"],
      dimensionsM: [101.5, 83.5, 30],
      materials: ["opus testaceum brick", "Roman travertine", "Carrara & Proconnesian marble", "kiln terracotta tiles", "lead sheet", "gilt bronze"],
      tinyGladeDetails: [
        "Five-bay travertine & Ionic marble entrance loggia with papal benediction balcony and parapet statues",
        "Clerestory brick nave with travertine quoins, 11-bay arched windows, and sagging 6-swatch terracotta roof",
        "Symmetrical flanking domed chapel wings with arcaded drums and stepped lead cupolas",
        "Esquiline brick campanile with 3 mullioned belfry tiers and bell-flared conical terracotta spire",
        "Forecourt marble cantharus fountain, cypresses, umbrella stone pines, moss cushions, and climbing ivy",
      ],
      historicalSources: [
        "Liber Pontificalis I, 232–235 (Vita Xysti III, 432–440 CE)",
        "R. Krautheimer, Corpus Basilicarum Christianarum Romae III (1967), 1–60",
        "R. Krautheimer, Rome: Profile of a City, 312–1308 (1980), 46–54",
        "R. Lanciani, Forma Urbis Romae (1893–1901), pl. 17; Claridge Rome (2010), 341–346",
      ],
      districtTag: "Esquiline (Cispius)",
      audit: {
        passed: true,
        auditedBy: "critic-c07",
        vertexCount: 31398,
        triangleCount: 14606,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Closed 0.41m narthex-to-nave seam and anchored the Esquiline campanile and octagonal baptistery flush against the aisle flanks; verified safeArcade guards, stepped papal chapel domes, and Cispius citations.",
      },
    },
    build: buildSantaMariaMaggiore,
  },
  {
    meta: {
      id: "monument:rome:a3-san-pietro-vincoli",
      title: "San Pietro in Vincoli",
      latinName: "Basilica Eudoxiana (Titulus Apostolorum ad Vincula)",
      category: "monument",
      culture: "roman",
      eraSpan: [439, 2100],
      landmarkIds: ["a3-san-pietro-vincoli"],
      dimensionsM: [66.1, 36.8, 22],
      materials: ["opus testaceum brick", "Roman travertine", "Greek & Carrara marble", "ochre limewash plaster", "kiln terracotta tiles", "lead sheathing"],
      tinyGladeDetails: [
        "Stepped Oppian hillside travertine podium ascending to the iconic 5-bay arched portico and ochre upper facade",
        "Three-aisle brick clerestory nave with quoins, buttress pilasters, and sagging terracotta roofs with antefixes",
        "Projecting cruciform transept under cross-axis sagging gable roof with octagonal crossing bell lantern",
        "Tripartite semicircular rear apse ensemble (grand central apse flanked by twin brick apsidioles)",
        "Cloister marble wellhead (puteal) with cerulean water, flanking cypresses, moss cushions, and climbing ivy",
      ],
      historicalSources: [
        "Liber Pontificalis I, 235 (Empress Licinia Eudoxia & Pope Sixtus III, c. 439 CE)",
        "R. Krautheimer, Corpus Basilicarum Christianarum Romae III (1967), 178–231",
        "LTUR II, 222–223; Lanciani FUR pl. 23; Claridge Rome (2010), 332–334",
      ],
      districtTag: "Oppian Hill (Fagutal)",
      audit: {
        passed: true,
        auditedBy: "critic-c07",
        vertexCount: 16244,
        triangleCount: 7558,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Verified seamless narthex-nave-transept-tripartite-apse articulation, Oppian steppedPodium grounding, safeArcade ratios, and cloister puteal wellhead clearance.",
      },
    },
    build: buildSanPietroInVincoli,
  },
  {
    meta: {
      id: "monument:rome:a3-santa-pudenziana",
      title: "Santa Pudenziana",
      latinName: "Titulus Pudentis (Ecclesia Sanctae Pudentianae)",
      category: "monument",
      culture: "roman",
      eraSpan: [400, 2100],
      landmarkIds: ["a3-santa-pudenziana"],
      dimensionsM: [49.8, 40.1, 18],
      materials: ["Antonine bath brick", "Roman travertine", "Carrara marble", "ochre & apricot fresco plaster", "kiln terracotta tiles", "lead cupola"],
      tinyGladeDetails: [
        "Sunken Viminal forecourt enclosed by raised Vicus Patricius retaining parapets, arched gateway, and descending marble stairs",
        "Converted 2nd-century Thermae Novatianae bath hall with giant blocked brick relieving arcades",
        "Marble-columned Lamb-of-God portal beneath a frescoed apricot-and-ochre gabled facade",
        "Five-stage Romanesque brick campanile with three stacked triple-arched (trifore) belfry tiers",
        "Wide semicircular thermal-exedra apse, vaulted side chapel, stone pine, cypresses, moss, and climbing ivy",
      ],
      historicalSources: [
        "R. Krautheimer, Corpus Basilicarum Christianarum Romae III (1967), 277–302",
        "R. Krautheimer, Rome: Profile of a City (1980), 40–44",
        "Platner-Ashby (1929), s.v. Thermae Novatianae; Lanciani FUR pl. 17; Claridge Rome (2010), 337–339",
      ],
      districtTag: "Viminal Valley (Vicus Patricius)",
      audit: {
        passed: true,
        auditedBy: "critic-c07",
        vertexCount: 17324,
        triangleCount: 7672,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Separated forecourt stonePine from the south cypress to eliminate canopy clipping; verified descending Vicus Patricius stair direction, blocked bath relieving arcades, and 3-tier trifore campanile.",
      },
    },
    build: buildSantaPudenziana,
  },
  {
    meta: {
      id: "monument:rome:a3-san-clemente-lower",
      title: "San Clemente (the lower basilica)",
      latinName: "Titulus Clementis (Basilica Inferior Sancti Clementis)",
      category: "monument",
      culture: "roman",
      eraSpan: [390, 1099],
      landmarkIds: ["a3-san-clemente-lower"],
      dimensionsM: [76.3, 33.5, 16],
      materials: ["1st-century rusticated Anio tufa", "Antonine & 4th-c. brick", "spolia Carrara, cipollino, giallo antico & porphyry marble", "travertine", "kiln terracotta", "aged oak"],
      tinyGladeDetails: [
        "Stratified 1st-century tufa horreum & 2nd-century Mithraeum brick substructure with vaulted cellar light-wells",
        "Via Labicana four-column gabled prothyron canopy leading into a full enclosed quadriporticus atrium",
        "Spolia marble atrium colonnades framing a central marble cantharus fountain and courtyard cypresses",
        "Wide 4th-century three-aisle brick nave with clerestory arcades, monastic timber maenianum, and twin-arched bell-cote",
        "Deep projecting semicircular brick apse over the Mithraeum, draped with moss cushions and climbing ivy",
      ],
      historicalSources: [
        "R. Krautheimer, Corpus Basilicarum Christianarum Romae I (1937), 117–136",
        "R. Krautheimer, Rome: Profile of a City (1980), 35–39, 161–165",
        "LTUR I, 278–280; Lanciani FUR pl. 30; Claridge Rome (2010), 317–323",
      ],
      districtTag: "Caelian Valley (Via Labicana)",
      audit: {
        passed: true,
        auditedBy: "critic-c07",
        vertexCount: 17034,
        triangleCount: 7850,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Fixed buried Via Labicana entrance stairs by recessing the stratified substructure front edge to subFrontU and closed the 1.07m atrium-to-prothyron wall gap; verified 390-1099 eraSpan and spolia colonnades.",
      },
    },
    build: buildSanClementeLower,
  },
];
