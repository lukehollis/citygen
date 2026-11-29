// Central Tiny Glade Art Database — Generic Landmark Archetype Shard A05
// Post-Antique Roman Churches, Cathedrals, Monasteries, Baronial Towers, Castles, Civic Halls & Palazzi
// (`cultures: ['medieval', 'renaissance', 'early_modern', 'industrial']`).
// Grounded cleanly at `ctx.p.y` and strictly bounded within `[-L/2, +L/2] x [-W/2, +W/2]`.

import { makeFacadeSurf, TG_ROMAN_PALETTE, TG_SURF, TgCityKit } from "@/art-db/kit/tgCityKit";
import type { ArchetypeBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { FACADE, mix, shade, type Solid } from "@/worlds/cities/engine/solids";

const POST_ANTIQUE_CULTURES: ArchetypeBlueprint["cultures"] = [
  "medieval",
  "renaissance",
  "early_modern",
  "industrial",
];

// --- Shared Tiny Glade Post-Antique Roman Composites ---------------------------------------------

/** Climbing 3D *Hedera* ivy strictly bounded inside `[-halfL, +halfL] x [-halfW, +halfW]`. */
function safeClimbingIvy(
  k: TgCityKit, u: number, v: number, baseY: number, climbH: number, normalAngle: number, halfL: number, halfW: number
): void {
  const nx = Math.cos(normalAngle), nz = Math.sin(normalAngle), tx = -nz, tz = nx;
  const reqU = Math.abs(nx) * 0.72 + Math.abs(tx) * 1.02;
  const reqV = Math.abs(nz) * 0.72 + Math.abs(tz) * 1.02;
  if (Math.abs(u) + reqU <= halfL - 0.04 && Math.abs(v) + reqV <= halfW - 0.04) {
    k.climbingIvy(u, v, baseY, climbH, normalAngle);
    return;
  }
  const marginU = halfL - Math.abs(u) - 0.04, marginV = halfW - Math.abs(v) - 0.04;
  if (marginU < 0.16 || marginV < 0.16) return;
  const puffs = Math.max(3, Math.min(6, Math.round(climbH / 0.75)));
  const maxR = Math.max(0.1, Math.min(0.28, marginU * 0.42, marginV * 0.42));
  for (let i = 0; i < puffs; i++) {
    const t = i / Math.max(1, puffs - 1);
    const sway = Math.sin(t * 3.8 + u) * maxR * 0.55;
    const r = maxR * (1 - t * 0.3);
    k.dome(u + nx * r * 0.32 + tx * sway, v + nz * r * 0.32 + tz * sway, baseY + t * climbH, r, r * 1.12, shade(TG_ROMAN_PALETTE.ivyLeaf, 0.9 + k.rng() * 0.2), 7, TG_SURF.ivyFoliage, true);
  }
}

/** Sagging 6-swatch kiln terracotta gable roof strictly bounded within `(maxSpanU, maxSpanV)`. */
function safeSaggingGable(
  k: TgCityKit, u: number, v: number, y: number, maxSpanU: number, maxSpanV: number, h: number,
  opts: { roofColor: string; gableWallColor: string; turn?: number; antefixes?: boolean }
): void {
  const turn = opts.turn ?? 0;
  const rot = Math.abs(Math.sin(turn)) > 0.7;
  const ridgeCap = rot ? maxSpanV : maxSpanU;
  const spanCap = rot ? maxSpanU : maxSpanV;
  const overhang = Math.min(0.36, Math.min(ridgeCap, spanCap) * 0.065);
  const w = Math.max(0.5, ridgeCap - overhang * 2 - 0.14);
  const d = Math.max(0.5, spanCap - overhang * 2 - 0.04);
  k.saggingGableRoof(u, v, y, w, d, Math.max(0.4, h), {
    roofColor: opts.roofColor,
    gableWallColor: opts.gableWallColor,
    turn,
    sagAmount: Math.min(0.24, h * 0.085),
    eaveOverhang: overhang,
    segments: w > 18 ? 3 : 2,
    antefixes: opts.antefixes ?? w >= 5,
  });
}

/** Bounded arcade helper clamping arch width/springing height to prevent degenerate triangulation. */
function safeArcade(
  k: TgCityKit, u: number, v: number, y: number, w: number, d: number, h: number, bays: number,
  color: string, turn = 0, surf = TG_SURF.travertineAshlar
): void {
  const n = Math.max(1, Math.round(bays));
  const bay = w / n;
  const aw = Math.max(0.35, Math.min(bay * 0.66, h * 0.58));
  const ah = Math.max(0.2, Math.min(h * 0.56, h - aw * 0.52 - 0.34));
  k.arcade(u, v, y, w, d, h, n, aw, ah, color, turn, surf);
}

/** Framed travertine portal with dark oak leaves & cornice hood (`axis = 'u'` faces `+u`, `'v'` faces `+v`). */
function romanPortal(
  k: TgCityKit, u: number, v: number, y: number, doorW: number, doorH: number, stoneC: string, axis: "u" | "v"
): void {
  const w = Math.max(1.0, doorW), h = Math.max(1.8, doorH);
  const turn = axis === "u" ? Math.PI / 2 : 0;
  const du = axis === "u" ? 0.12 : 0, dv = axis === "v" ? 0.12 : 0;
  k.box(u + du * 0.5, v + dv * 0.5, y, w + 0.68, 0.28, h + 0.42, stoneC, TG_SURF.grandAshlar, undefined, turn);
  k.box(u + du, v + dv, y + h + 0.36, w + 1.1, 0.42, 0.36, shade(stoneC, 1.04), undefined, undefined, turn, true);
  k.box(u + du * 0.85, v + dv * 0.85, y + 0.04, w, 0.16, h, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, turn);
}

/** Corbelled machicolation parapet with travertine *beccatelli* brackets & Guelph merlons inside `(w, d)`. */
function crenellatedParapet(
  k: TgCityKit, u: number, v: number, y: number, w: number, d: number, wallC: string, stoneC: string, merlonH: number
): void {
  const parT = Math.max(0.32, Math.min(0.62, Math.min(w, d) * 0.12));
  const mH = Math.max(0.65, Math.min(1.65, merlonH));
  const nU = Math.max(3, Math.min(16, Math.floor(w / 1.9)));
  const nV = Math.max(3, Math.min(16, Math.floor(d / 1.9)));
  for (let i = 0; i < nU; i++) {
    const lu = -w / 2 + 0.55 + ((w - 1.1) * i) / Math.max(1, nU - 1);
    for (const sv of [-1, 1]) {
      k.box(u + lu, v + sv * (d / 2 - 0.18), y - 0.34, 0.24, 0.32, 0.36, stoneC, TG_SURF.travertineAshlar, undefined, 0, true);
      k.box(u + lu, v + sv * (d / 2 - parT / 2), y + 0.28 + mH * 0.42, Math.min(1.05, (w / nU) * 0.54), parT, mH * 0.58, wallC, TG_SURF.opusTestaceum, undefined, 0, true);
    }
  }
  for (let i = 0; i < nV; i++) {
    const lv = -d / 2 + 0.55 + ((d - 1.1) * i) / Math.max(1, nV - 1);
    for (const su of [-1, 1]) {
      k.box(u + su * (w / 2 - 0.18), v + lv, y - 0.34, 0.32, 0.24, 0.36, stoneC, TG_SURF.travertineAshlar, undefined, 0, true);
      k.box(u + su * (w / 2 - parT / 2), v + lv, y + 0.28 + mH * 0.42, parT, Math.min(1.05, (d / nV) * 0.54), mH * 0.58, wallC, TG_SURF.opusTestaceum, undefined, 0, true);
    }
  }
  k.box(u, v, y, w, d, 0.28, shade(stoneC, 0.96), TG_SURF.travertineAshlar);
  for (const sv of [-1, 1]) k.box(u, v + sv * (d / 2 - parT / 2), y + 0.28, w, parT, mH * 0.42, wallC, TG_SURF.opusTestaceum);
  for (const su of [-1, 1]) k.box(u + su * (w / 2 - parT / 2), v, y + 0.28, parT, Math.max(0.2, d - parT * 2), mH * 0.42, wallC, TG_SURF.opusTestaceum);
}

/** 12th-13th c. Roman brick campanile with stacked bifora and trifora belfry arcades & majolica bacini. */
function romanesqueCampanile(
  k: TgCityKit, u: number, v: number, y: number, tw: number, totalH: number, brickC: string, stoneC: string, roofC: string
): void {
  const safeTw = Math.max(2.2, tw), shaftW = Math.max(1.6, safeTw - 0.34);
  const baseH = Math.min(5.5, totalH * 0.14);
  const capH = Math.min(safeTw * 0.62, Math.max(1.5, totalH * 0.085));
  const tiers = totalH >= 42 ? 4 : totalH >= 24 ? 3 : 2;
  const belfryH = Math.min(totalH * 0.44, tiers * Math.max(2.6, safeTw * 0.58));
  const shaftH = Math.max(3.0, totalH - baseH - belfryH - capH);

  k.frustum(u, v, y, safeTw, safeTw, baseH, shaftW + 0.06, shaftW + 0.06, shade(stoneC, 0.94), TG_SURF.travertineAshlar);
  k.quoinedWallBox(u, v, y + baseH, shaftW, shaftW, shaftH, {
    wallColor: brickC, quoinColor: stoneC, surf: TG_SURF.opusTestaceum, floors: Math.max(2, Math.min(6, Math.round(shaftH / 4.2))),
  });

  const tierH = belfryH / Math.max(1, tiers), bays = safeTw >= 6.4 ? 3 : 2, belfryY = y + baseH + shaftH;
  k.box(u, v, belfryY, Math.max(0.6, shaftW - 0.72), Math.max(0.6, shaftW - 0.72), belfryH - 0.1, TG_ROMAN_PALETTE.darkTimber);
  for (let t = 0; t < tiers; t++) {
    const ty = belfryY + t * tierH;
    k.box(u, v, ty, shaftW + 0.24, shaftW + 0.24, 0.24, stoneC, TG_SURF.travertineAshlar);
    for (const sv of [-1, 1]) {
      safeArcade(k, u, v + sv * (shaftW / 2 - 0.18), ty + 0.24, shaftW, 0.36, tierH - 0.24, bays, brickC, 0, TG_SURF.opusTestaceum);
      k.cyl(u, v + sv * (shaftW / 2 + 0.02), ty + tierH - 0.45, Math.min(0.22, safeTw * 0.04), 0.12, t % 2 === 0 ? TG_ROMAN_PALETTE.ceruleanWater : TG_ROMAN_PALETTE.pompeianOchre, 8, undefined, undefined, undefined, true);
    }
    for (const su of [-1, 1]) safeArcade(k, u + su * (shaftW / 2 - 0.18), v, ty + 0.24, shaftW, 0.36, tierH - 0.24, bays, brickC, Math.PI / 2, TG_SURF.opusTestaceum);
  }
  const topY = belfryY + belfryH;
  k.box(u, v, topY, safeTw - 0.06, safeTw - 0.06, 0.36, shade(stoneC, 1.03), TG_SURF.travertineAshlar);
  k.pyr(u, v, topY + 0.36, safeTw - 0.04, safeTw - 0.04, capH, roofC, TG_SURF.terracottaRoof);
  k.cyl(u, v, topY + 0.36 + capH - 0.08, Math.min(0.16, safeTw * 0.03), Math.max(1.2, capH * 0.42), TG_ROMAN_PALETTE.giltBronze, 6, 0.03, undefined, undefined, true);
}

/** High Renaissance / Baroque columned *tamburo* drum, ribbed lead *cupola* & arched *lanterna*. */
function baroqueRibbedDome(
  k: TgCityKit, u: number, v: number, y: number, maxR: number, totalH: number, stoneC: string, leadC: string
): void {
  const safeR = Math.max(1.4, maxR), drumR = safeR * 0.86;
  const drumH = Math.max(2.2, totalH * 0.34), domeH = Math.max(2.4, totalH * 0.44), lanternH = Math.max(1.6, totalH * 0.22);

  k.cyl(u, v, y, drumR, drumH, stoneC, 24, undefined, makeFacadeSurf(FACADE.temple, drumH, y, 3.2, false));
  const nCols = Math.max(8, Math.min(20, Math.round((Math.PI * 2 * drumR) / Math.max(2.2, drumR * 0.45))));
  const colRingR = safeR * 0.92;
  const colR = Math.max(0.12, Math.min(0.46, (safeR - colRingR) / 1.45, drumH * 0.08));
  for (let i = 0; i < nCols; i++) {
    const a = (i / nCols) * Math.PI * 2;
    k.col(u + Math.cos(a) * colRingR, v + Math.sin(a) * colRingR, y + 0.15, colR, drumH * 0.84, "corinthian", shade(stoneC, 1.03), undefined, true);
  }
  k.ring(u, v, y + drumH * 0.88, safeR * 0.96, safeR * 0.96, safeR * 0.14, drumH * 0.12, shade(stoneC, 1.04), { seg: 24, surf: TG_SURF.travertineAshlar });

  const domeY = y + drumH, cupolaR = drumR * 0.97;
  k.steppedDome(u, v, domeY, cupolaR, domeH, { stepCount: 3, domeColor: leadC, stepColor: shade(stoneC, 0.95), seg: 24 });
  const ribN = safeR >= 10 ? 12 : 8;
  for (let i = 0; i < ribN; i++) {
    const a = (i / ribN) * Math.PI * 2;
    for (const phi of [0.28, 0.56, 0.82]) {
      const rr = Math.cos(phi * (Math.PI / 2)) * cupolaR * 0.98;
      k.box(u + Math.cos(a) * rr, v + Math.sin(a) * rr, domeY + Math.sin(phi * (Math.PI / 2)) * domeH * 0.94, Math.min(0.42, cupolaR * 0.06), Math.min(0.32, cupolaR * 0.045), domeH * 0.16, shade(stoneC, 1.02), undefined, undefined, a, true);
    }
  }
  const lantY = domeY + domeH * 0.94, lantR = Math.max(0.55, cupolaR * 0.22);
  k.cyl(u, v, lantY, lantR, lanternH * 0.58, stoneC, 12, undefined, TG_SURF.travertineAshlar);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    k.col(u + Math.cos(a) * lantR * 1.05, v + Math.sin(a) * lantR * 1.05, lantY + 0.1, Math.max(0.08, lantR * 0.12), lanternH * 0.52, "tuscan", shade(stoneC, 1.04), undefined, true);
  }
  k.bellConicalRoof(u, v, lantY + lanternH * 0.58, lantR * 0.96, lanternH * 0.42, leadC, TG_SURF.metalDome, 12, TG_ROMAN_PALETTE.giltBronze);
}

/** Iconic Roman rooftop *altana* belvedere loggia with open arches, balustrade & sagging terracotta roof. */
function altanaBelvedere(
  k: TgCityKit, u: number, v: number, y: number, maxW: number, maxD: number, h: number, wallC: string, stoneC: string, roofC: string
): void {
  const safeW = Math.max(2.6, maxW), safeD = Math.max(2.0, maxD);
  const baseH = Math.max(0.55, h * 0.2), logH = Math.max(1.5, h * 0.54);
  const logW = safeW - 0.52, logD = safeD - 0.52;
  k.box(u, v, y, safeW - 0.14, safeD - 0.14, baseH, stoneC, TG_SURF.travertineAshlar);
  k.box(u, v, y + baseH, Math.max(0.8, logW - 0.65), Math.max(0.8, logD - 0.65), logH - 0.1, TG_ROMAN_PALETTE.darkTimber);
  for (const sv of [-1, 1]) safeArcade(k, u, v + sv * (logD / 2 - 0.18), y + baseH, logW, 0.36, logH, Math.max(3, Math.min(7, Math.round(logW / 2.2))), wallC, 0, TG_SURF.travertineAshlar);
  for (const su of [-1, 1]) safeArcade(k, u + su * (logW / 2 - 0.18), v, y + baseH, logD, 0.36, logH, Math.max(2, Math.round(logD / 2.4)), wallC, Math.PI / 2, TG_SURF.travertineAshlar);
  safeSaggingGable(k, u, v, y + baseH + logH, safeW - 0.04, safeD - 0.04, Math.max(0.65, h * 0.26), { roofColor: roofC, gableWallColor: stoneC, antefixes: false });
}

// --- Archetype Builders --------------------------------------------------------------------------

function buildRomanesqueBrickBasilica(ctx: MonumentBuildCtx): Solid[] {
  const { p, lm, rng, order, marble, stone, brick, roof } = ctx;
  const k = new TgCityKit(p, rng);
  const L = Math.max(10, p.L), W = Math.max(8, p.W), H = Math.max(9, p.H), y = p.y;
  const isGothic = (lm?.style ?? "").toLowerCase().includes("gothic");
  const brickC = mix(brick, p.color ?? TG_ROMAN_PALETTE.opusBrick, 0.45);
  const stoneC = mix(stone, TG_ROMAN_PALETTE.travertine, 0.45);
  const podH = Math.min(1.3, Math.max(0.55, H * 0.055));

  k.box(0, 0, y, L - 0.16, W - 0.16, podH, shade(stoneC, 0.95), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  const topY = y + podH;
  const naveW = Math.max(3.8, W * (isGothic ? 0.38 : 0.44));
  const aisleW = Math.max(1.5, (W - 0.68 - naveW) / 2);
  const naveH = Math.max(5.2, H * 0.72 - podH), aisleH = naveH * 0.56;
  const apseR = Math.min(naveW * 0.46, L * 0.13, 8.5), porchD = Math.min(5.2, L * 0.14);
  const apseU = -L / 2 + apseR + 0.24, frontU = L / 2 - porchD - 0.24;
  const naveL = Math.max(4.0, frontU - apseU), naveU = (apseU + frontU) / 2;

  // High clerestory brick nave, golden mosaic pediment band, Gothic buttresses/rose & sagging terracotta roof
  k.quoinedWallBox(naveU, 0, topY, naveL, naveW, naveH, { wallColor: brickC, quoinColor: stoneC, surf: TG_SURF.opusTestaceum, floors: Math.max(2, Math.round(naveH / 4.8)) });
  k.box(frontU + 0.08, 0, topY + naveH * 0.64, 0.18, naveW * 0.72, naveH * 0.22, TG_ROMAN_PALETTE.gialloAntico, undefined, undefined, 0, true);
  if (isGothic) {
    const roseD = Math.min(naveW * 0.34, naveH * 0.24, 3.6);
    k.box(frontU + 0.1, 0, topY + naveH * 0.62, 0.14, roseD, roseD, stoneC, TG_SURF.grandAshlar, undefined, 0, true);
    k.box(frontU + 0.14, 0, topY + naveH * 0.62 + roseD * 0.14, 0.1, roseD * 0.72, roseD * 0.72, TG_ROMAN_PALETTE.awningWoad, undefined, undefined, 0, true);
  }
  safeSaggingGable(k, naveU, 0, topY + naveH, naveL + 0.7, naveW + 0.75, Math.max(1.4, naveW * (isGothic ? 0.36 : 0.23)), { roofColor: roof, gableWallColor: brickC, antefixes: true });

  for (const sv of [-1, 1]) {
    const av = sv * (naveW / 2 + aisleW / 2);
    k.box(naveU, av, topY, naveL - 0.2, aisleW, aisleH, shade(brickC, 0.96), TG_SURF.opusTestaceum);
    safeSaggingGable(k, naveU, av, topY + aisleH, naveL + 0.2, aisleW + 0.3, Math.max(0.8, aisleW * 0.22), { roofColor: shade(roof, 0.95), gableWallColor: shade(brickC, 0.95), antefixes: false });
    if (isGothic) {
      const nBut = Math.max(3, Math.min(8, Math.round(naveL / 7.5)));
      for (let i = 0; i < nBut; i++) {
        k.box(apseU + 1.2 + ((naveL - 2.4) * i) / Math.max(1, nBut - 1), sv * (naveW / 2 + aisleW - 0.45), topY, 0.85, 0.9, aisleH * 1.12, stoneC, TG_SURF.travertineAshlar, undefined, 0, true);
      }
    }
  }
  k.cyl(apseU, 0, topY, apseR, naveH * 0.82, brickC, 18, undefined, TG_SURF.opusTestaceum);
  k.ring(apseU, 0, topY + naveH * 0.8, apseR + 0.16, apseR + 0.16, 0.45, 0.38, stoneC, { seg: 18, surf: TG_SURF.travertineAshlar });
  k.dome(apseU, 0, topY + naveH * 0.82, apseR, apseR * 0.42, roof, 18, TG_SURF.terracottaRoof);

  // Columnar narthex portico across +u with Cosmatesque porphyry frieze & framed timber doors
  const porchW = Math.min(W - 0.56, naveW + aisleW * 1.65), porchH = Math.min(aisleH * 0.88, Math.max(3.4, naveH * 0.44));
  const porchColU = frontU + porchD - 0.65, nCols = Math.max(4, Math.min(10, Math.round(porchW / 2.8)));
  const colR = Math.max(0.18, Math.min(0.38, (porchW / Math.max(2, nCols)) * 0.13));
  k.colRow(porchColU, -porchW / 2 + 0.7, porchColU, porchW / 2 - 0.7, nCols, topY, porchH - 0.75, colR, order === "doric" ? "ionic" : order, marble);
  k.box(frontU + porchD / 2, 0, topY + porchH - 0.78, porchD + 0.1, porchW, 0.48, stoneC, TG_SURF.grandAshlar);
  k.box(porchColU + 0.18, 0, topY + porchH - 0.66, 0.14, porchW - 0.6, 0.24, TG_ROMAN_PALETTE.porphyry, undefined, undefined, 0, true);
  k.box(frontU + porchD / 2, 0, topY + porchH - 0.3, porchD + 0.24, porchW + 0.18, 0.3, shade(stoneC, 1.04));
  safeSaggingGable(k, frontU + porchD / 2, 0, topY + porchH, porchD + 0.24, porchW + 0.18, Math.max(0.7, porchD * 0.24), { roofColor: roof, gableWallColor: stoneC, turn: Math.PI / 2, antefixes: false });
  romanPortal(k, frontU, 0, topY, Math.min(naveW * 0.32, 3.4), Math.min(porchH * 0.76, 4.6), stoneC, "u");

  const nTowers = lm?.towers ?? 1;
  if (nTowers > 0) {
    const tw = Math.max(3.2, Math.min(aisleW * 1.05, W * 0.24, 7.6));
    const campU = Math.min(frontU - tw * 0.55, L / 2 - tw / 2 - 0.12);
    for (let i = 0; i < Math.min(2, nTowers); i++) {
      romanesqueCampanile(k, campU, (i === 0 ? 1 : -1) * Math.max(0, W / 2 - tw / 2 - 0.12), y, tw, Math.max(H * 1.28, naveH + 10), brickC, stoneC, roof);
    }
  }
  const mossR = Math.min(0.36, W * 0.032);
  for (const sv of [-1, 1]) {
    k.mossCushions(naveU, sv * Math.max(0, W / 2 - mossR * 1.4 - 0.16), y + 0.04, naveL * 0.55, 0.14, 4, mossR);
    if (aisleW >= 3.2 && apseR >= 2.8 && apseU - 1.3 > -L / 2 + 1.1) {
      k.cypress(Math.max(-L / 2 + 1.2, apseU - 1.35), sv * (W / 2 - 1.35), y, Math.min(8.5, aisleH * 0.92));
    }
  }
  safeClimbingIvy(k, apseU - apseR, 0, topY, Math.min(naveH * 0.55, 6.5), Math.PI, L / 2, W / 2);
  return k.out;
}

function buildBaroqueTravertineBasilica(ctx: MonumentBuildCtx): Solid[] {
  const { p, lm, rng, marble, stone, brick, plaster, roof } = ctx;
  const k = new TgCityKit(p, rng);
  const L = Math.max(12, p.L), W = Math.max(10, p.W), H = Math.max(12, p.H), y = p.y;
  const isVaultHall = lm?.roof === "vault" && !lm?.dome_diameter_m;
  const travC = mix(stone, TG_ROMAN_PALETTE.travertine, 0.52);
  const wallC = isVaultHall ? mix(brick, TG_ROMAN_PALETTE.opusBrick, 0.45) : mix(plaster, travC, 0.42);
  const podH = Math.min(1.8, Math.max(0.7, H * 0.048)), stairD = Math.min(3.8, L * 0.085);

  k.box(0, 0, y, L - 0.2, W - 0.2, podH * 0.35, shade(travC, 0.94), TG_SURF.travertineAshlar);
  k.box(-stairD / 2, 0, y + podH * 0.35, L - stairD - 0.2, W - 0.28, podH * 0.65, travC, TG_SURF.grandAshlar, TG_SURF.marblePaving);
  const stepsN = Math.max(4, Math.min(10, Math.round(podH / 0.22)));
  for (let i = 0; i < stepsN; i++) {
    const run = stairD * (1 - i / stepsN);
    k.box(L / 2 - 0.14 - stairD + run / 2, 0, y, run, Math.min(W * 0.64, W - 1.2), (podH * (i + 1)) / stepsN, shade(marble, 0.98), undefined, TG_SURF.marblePaving);
  }
  const topY = y + podH;

  if (isVaultHall) {
    const bodyL = L - stairD - 0.8, bodyW = W - 0.8, bodyU = -stairD / 2, bodyH = Math.max(6, H * 0.72 - podH);
    k.quoinedWallBox(bodyU, 0, topY, bodyL, bodyW, bodyH, { wallColor: wallC, quoinColor: travC, surf: TG_SURF.opusTestaceum, floors: 3 });
    crenellatedParapet(k, bodyU, 0, topY + bodyH, bodyL + 0.28, bodyW + 0.28, wallC, travC, 1.15);
    k.vault(bodyU, 0, topY + bodyH + 0.28, bodyL - 0.4, bodyW - 0.9, Math.min(H * 0.22, bodyW * 0.32), roof, 0, TG_SURF.terracottaRoof, 12);
    romanPortal(k, bodyU + bodyL / 2, 0, topY, Math.min(bodyW * 0.26, 3.6), Math.min(bodyH * 0.38, 5.2), travC, "u");
    safeClimbingIvy(k, bodyU - bodyL / 2, -bodyW * 0.2, topY, Math.min(bodyH * 0.52, 7.0), Math.PI, L / 2, W / 2);
    return k.out;
  }

  const hasDome = Boolean(lm?.dome_diameter_m) || lm?.roof === "dome" || lm === undefined;
  const frontU = L / 2 - stairD - 0.35, naveW = Math.max(4.4, W * 0.42), aisleW = Math.max(1.8, (W - 0.68 - naveW) / 2);
  const apseR = Math.min(naveW * 0.45, L * 0.11, 12), apseU = -L / 2 + apseR + 0.32;
  const naveL = Math.max(5.0, frontU - apseU), naveU = (apseU + frontU) / 2;
  const naveH = hasDome && H > 50 ? Math.min(46, H * 0.36) : Math.max(7.0, H * (hasDome ? 0.56 : 0.74) - podH);
  const aisleH = naveH * 0.56;

  k.quoinedWallBox(naveU, 0, topY, naveL, naveW, naveH, { wallColor: wallC, quoinColor: travC, surf: makeFacadeSurf(FACADE.temple, naveH * 0.5, topY, 5.0, true), floors: 2 });
  safeSaggingGable(k, naveU, 0, topY + naveH, naveL + 0.4, naveW + 0.55, Math.max(1.2, naveW * 0.19), { roofColor: roof, gableWallColor: travC, antefixes: false });
  for (const sv of [-1, 1]) {
    const av = sv * (naveW / 2 + aisleW / 2);
    k.box(naveU - 0.4, av, topY, naveL - 1.2, aisleW, aisleH, shade(wallC, 0.96), TG_SURF.travertineAshlar);
    safeSaggingGable(k, naveU - 0.4, av, topY + aisleH, naveL - 0.9, aisleW + 0.25, Math.max(0.7, aisleW * 0.18), { roofColor: shade(roof, 0.94), gableWallColor: travC, antefixes: false });
  }
  k.cyl(apseU, 0, topY, apseR, naveH * 0.84, wallC, 20, undefined, TG_SURF.travertineAshlar);
  k.dome(apseU, 0, topY + naveH * 0.84, apseR, apseR * 0.38, TG_ROMAN_PALETTE.leadDome, 20, TG_SURF.metalDome);

  const crossU = apseU + naveL * 0.34;
  if (hasDome) {
    const transL = Math.min(naveW * 1.15, (L / 2 - Math.abs(crossU)) * 1.8), transW = W - 0.48;
    k.box(crossU, 0, topY, transL, transW, naveH, wallC, TG_SURF.grandAshlar);
    safeSaggingGable(k, crossU, 0, topY + naveH, transL + 0.3, transW + 0.24, Math.max(1.2, transL * 0.18), { roofColor: roof, gableWallColor: travC, turn: Math.PI / 2, antefixes: false });
    const maxDomeR = Math.min(L / 2 - Math.abs(crossU) - 0.38, W / 2 - 0.38, lm?.dome_diameter_m ? lm.dome_diameter_m * 0.56 : Math.min(W * 0.34, naveW * 0.72));
    if (maxDomeR >= 1.6) baroqueRibbedDome(k, crossU, 0, topY + naveH, maxDomeR, Math.max(maxDomeR * 1.85, H - (topY - y) - naveH), travC, TG_ROMAN_PALETTE.leadDome);
  }

  // Two-storey Il Gesù / Maderno travertine façade with paired Corinthian columns, scroll volutes & forward pediment
  const facD = Math.min(2.6, Math.max(1.4, L * 0.045)), facU = frontU - facD * 0.35, facW = W - 0.48;
  const tier1H = naveH * 0.56, tier2H = naveH * 0.44;
  k.box(facU, 0, topY, facD, facW, tier1H, shade(travC, 1.02), TG_SURF.grandAshlar);
  k.box(facU, 0, topY + tier1H - 0.45, facD + 0.45, facW + 0.32, 0.52, shade(travC, 1.06));
  k.box(facU, 0, topY + tier1H, facD, naveW + 0.8, tier2H, shade(travC, 1.03), TG_SURF.grandAshlar);
  k.box(facU, 0, topY + naveH - 0.4, facD + 0.4, naveW + 1.15, 0.45, shade(travC, 1.06));
  for (const sv of [-1, 1]) {
    const volW = Math.max(0.6, (facW - (naveW + 0.8)) * 0.46);
    k.frustum(facU, sv * (naveW / 2 + 0.4 + volW * 0.48), topY + tier1H + 0.06, facD * 0.88, volW, tier2H * 0.68, facD * 0.78, volW * 0.22, travC, TG_SURF.travertineAshlar);
  }
  const facFrontU = facU + facD / 2, colR = Math.max(0.2, Math.min(0.55, facW * 0.018));
  k.colRow(facFrontU + colR * 0.35, -facW / 2 + 0.9, facFrontU + colR * 0.35, facW / 2 - 0.9, facW >= 32 ? 8 : 6, topY, tier1H - 0.48, colR, "corinthian", shade(marble, 0.98));
  k.colRow(facFrontU + colR * 0.35, -(naveW + 0.4) / 2 + 0.6, facFrontU + colR * 0.35, (naveW + 0.4) / 2 - 0.6, 4, topY + tier1H + 0.08, tier2H - 0.48, colR * 0.86, "corinthian", shade(marble, 0.99));
  romanPortal(k, facFrontU, 0, topY, Math.min(naveW * 0.3, 4.2), Math.min(tier1H * 0.66, 6.2), marble, "u");
  const pedH = Math.max(1.4, (naveW + 1.1) * 0.2);
  k.gable(facU, 0, topY + naveH, facD + 0.35, naveW + 1.1, pedH, roof, TG_SURF.terracottaRoof, shade(travC, 1.04), 0);
  k.cyl(facU, 0, topY + naveH + pedH, 0.14, Math.min(2.6, pedH * 0.65), TG_ROMAN_PALETTE.giltBronze, 6, 0.04, undefined, undefined, true);
  for (const sv of [-1, 1]) k.statue(facU, sv * (facW * 0.42), topY + tier1H + 0.08, Math.min(2.8, tier2H * 0.36), marble, false, false);

  const nTowers = lm?.towers ?? 0;
  if (nTowers > 0) {
    const tw = Math.max(3.0, Math.min(aisleW * 0.92, W * 0.18, 7.0)), tH = Math.max(naveH * 1.48, naveH + 8);
    const tu = Math.min(facU - 0.3, L / 2 - stairD - tw / 2 - 0.12);
    for (let i = 0; i < Math.min(2, nTowers); i++) {
      const tv = (i === 0 ? 1 : -1) * Math.max(0, W / 2 - tw / 2 - 0.26);
      k.quoinedWallBox(tu, tv, topY, tw - 0.3, tw - 0.3, tH * 0.62, { wallColor: travC, quoinColor: marble, surf: TG_SURF.grandAshlar, floors: 2 });
      const bY = topY + tH * 0.62, bH = tH * 0.22;
      for (const s2 of [-1, 1]) {
        safeArcade(k, tu, tv + s2 * tw * 0.4, bY, tw - 0.35, 0.35, bH, 1, travC, 0);
        safeArcade(k, tu + s2 * tw * 0.4, tv, bY, tw - 0.35, 0.35, bH, 1, travC, Math.PI / 2);
      }
      k.bellConicalRoof(tu, tv, bY + bH, tw * 0.44, tH * 0.18, TG_ROMAN_PALETTE.leadDome, TG_SURF.metalDome, 14, TG_ROMAN_PALETTE.giltBronze);
    }
  }
  const mossR = Math.min(0.38, W * 0.028);
  for (const sv of [-1, 1]) k.mossCushions(naveU, sv * Math.max(0, W / 2 - mossR * 1.4 - 0.2), y + 0.04, naveL * 0.45, 0.14, 4, mossR);
  safeClimbingIvy(k, apseU - apseR, 0, topY, Math.min(naveH * 0.48, 6.0), Math.PI, L / 2, W / 2);
  return k.out;
}

function buildRomanesqueMonasteryCloister(ctx: MonumentBuildCtx): Solid[] {
  const { p, rng, marble, stone, brick, plaster, roof } = ctx;
  const k = new TgCityKit(p, rng);
  const L = Math.max(24, p.L), W = Math.max(22, p.W), H = Math.max(12, p.H), y = p.y;
  const brickC = mix(brick, TG_ROMAN_PALETTE.opusBrick, 0.45);
  const stoneC = mix(stone, TG_ROMAN_PALETTE.travertine, 0.45);
  const wallC = mix(plaster, TG_ROMAN_PALETTE.limewashOchre, 0.35);

  const churchW = Math.max(8, Math.min(W * 0.3, 24)), churchV = W / 2 - churchW / 2 - 0.25;
  const naveW = churchW * 0.56, naveH = Math.max(7, H * 0.72), apseR = Math.min(naveW * 0.45, L * 0.08, 6.0);
  const churchL = L - apseR - 1.2, churchU = apseR * 0.5;
  k.quoinedWallBox(churchU, churchV, y, churchL, naveW, naveH, { wallColor: brickC, quoinColor: stoneC, surf: TG_SURF.opusTestaceum, floors: 2 });
  safeSaggingGable(k, churchU, churchV, y + naveH, churchL + 0.5, naveW + 0.6, Math.max(1.4, naveW * 0.24), { roofColor: roof, gableWallColor: brickC, antefixes: true });
  k.cyl(churchU - churchL / 2, churchV, y, apseR, naveH * 0.82, brickC, 16, undefined, TG_SURF.opusTestaceum);
  k.dome(churchU - churchL / 2, churchV, y + naveH * 0.82, apseR, apseR * 0.4, roof, 16, TG_SURF.terracottaRoof);
  const tw = Math.max(4.4, Math.min(churchW * 0.36, 7.4));
  romanesqueCampanile(k, L / 2 - tw / 2 - 0.25, W / 2 - tw / 2 - 0.25, y, tw, Math.max(H * 1.4, naveH + 10), brickC, stoneC, roof);

  const wingT = Math.max(5.5, Math.min(13, Math.min(L, W) * 0.16)), wingH = Math.max(6.0, H * 0.48);
  const southV = -W / 2 + wingT / 2 + 0.25, sideSpanV = Math.max(4, W - churchW - wingT - 0.6);
  const sideCenterV = -W / 2 + wingT + 0.25 + sideSpanV / 2;
  k.quoinedWallBox(0, southV, y, L - 0.5, wingT, wingH, { wallColor: wallC, quoinColor: stoneC, dadoColor: shade(brickC, 0.94), floors: 2 });
  safeSaggingGable(k, 0, southV, y + wingH, L - 0.15, wingT + 0.35, Math.max(1.2, wingT * 0.22), { roofColor: roof, gableWallColor: wallC, antefixes: false });
  for (const su of [-1, 1]) {
    const wu = su * (L / 2 - wingT / 2 - 0.25);
    k.quoinedWallBox(wu, sideCenterV, y, wingT, sideSpanV, wingH, { wallColor: wallC, quoinColor: stoneC, dadoColor: shade(brickC, 0.94), floors: 2 });
    safeSaggingGable(k, wu, sideCenterV, y + wingH, wingT + 0.35, sideSpanV + 0.2, Math.max(1.2, wingT * 0.22), { roofColor: shade(roof, 0.96), gableWallColor: wallC, turn: Math.PI / 2, antefixes: false });
  }

  // Cosmatesque cloister arcade walk, viridarium herb lawn, marble wellhead & four cypresses
  const walkD = Math.min(3.6, Math.min(L, W) * 0.06), courtL = Math.max(6, L - wingT * 2 - 0.8), courtW = Math.max(6, sideSpanV - 0.6);
  const walkH = Math.min(wingH * 0.52, 4.4), innerL = Math.max(3.5, courtL - walkD * 2), innerW = Math.max(3.5, courtW - walkD * 2);
  for (const sv of [-1, 1]) {
    safeArcade(k, 0, sideCenterV + sv * (innerW / 2 + 0.25), y, innerL + 0.6, 0.5, walkH, Math.max(4, Math.round(innerL / 3.2)), stoneC, 0);
    k.box(0, sideCenterV + sv * (innerW / 2 + walkD / 2), y + walkH, courtL, walkD + 0.2, 0.36, shade(roof, 0.95), TG_SURF.terracottaRoof);
  }
  for (const su of [-1, 1]) {
    safeArcade(k, su * (innerL / 2 + 0.25), sideCenterV, y, innerW + 0.6, 0.5, walkH, Math.max(4, Math.round(innerW / 3.2)), stoneC, Math.PI / 2);
    k.box(su * (innerL / 2 + walkD / 2), sideCenterV, y + walkH, walkD + 0.2, innerW + 0.6, 0.36, shade(roof, 0.95), TG_SURF.terracottaRoof);
  }
  k.box(0, sideCenterV, y, innerL - 0.4, innerW - 0.4, 0.14, TG_ROMAN_PALETTE.mossCrown, TG_SURF.shrubFoliage);
  k.box(0, sideCenterV, y + 0.06, innerL - 0.4, 1.5, 0.12, marble, undefined, TG_SURF.marblePaving);
  k.box(0, sideCenterV, y + 0.06, 1.5, innerW - 0.4, 0.12, marble, undefined, TG_SURF.marblePaving);
  const wellR = Math.min(1.6, Math.min(innerL, innerW) * 0.12);
  k.ring(0, sideCenterV, y + 0.16, wellR, wellR, 0.32, 1.05, marble, { seg: 8, surf: TG_SURF.grandAshlar });
  k.cyl(0, sideCenterV, y + 0.16, Math.max(0.25, wellR - 0.3), 0.72, TG_ROMAN_PALETTE.ceruleanWater, 8);
  if (innerL >= 8 && innerW >= 8) {
    for (const su of [-1, 1]) for (const sv of [-1, 1]) k.cypress(su * innerL * 0.28, sideCenterV + sv * innerW * 0.28, y + 0.14, Math.min(8.5, wingH * 0.95));
  }
  k.maenianum(0, southV + wingT / 2 + 0.55, y + wingH * 0.52, Math.min(6.4, innerL * 0.4), 1.05, 0);
  k.mossCushions(0, sideCenterV, y + 0.18, wellR * 2.2, wellR * 2.2, 5, 0.3);
  safeClimbingIvy(k, -L / 2 + 0.3, southV, y, Math.min(wingH * 0.78, 6.0), Math.PI, L / 2, W / 2);
  return k.out;
}

function buildBaronialBrickTower(ctx: MonumentBuildCtx): Solid[] {
  const { p, lm, rng, culture, stone, brick, roof } = ctx;
  const k = new TgCityKit(p, rng);
  const L = Math.max(5.5, p.L), W = Math.max(5.5, p.W), H = Math.max(14, p.H), y = p.y;
  const brickC = mix(brick, p.color ?? TG_ROMAN_PALETTE.opusBrick, 0.45);
  const stoneC = mix(stone, TG_ROMAN_PALETTE.travertine, 0.45);

  if (H >= 58 || /campanile/i.test(lm?.name ?? "")) {
    romanesqueCampanile(k, 0, 0, y, Math.min(L, W) - 0.12, H, brickC, stoneC, roof);
    k.mossCushions(0, Math.min(L, W) * 0.35, y + 0.04, L * 0.4, 0.2, 4, 0.32);
    safeClimbingIvy(k, -L / 2 + 0.35, 0, y + 0.5, Math.min(H * 0.22, 8.5), Math.PI, L / 2, W / 2);
    return k.out;
  }

  const scarpH = Math.min(7.5, H * 0.18), tier1L = Math.max(3.6, L - 0.92), tier1W = Math.max(3.6, W - 0.92);
  k.frustum(0, 0, y, L - 0.12, W - 0.12, scarpH, tier1L, tier1W, shade(brickC, 0.92), TG_SURF.opusTestaceum);
  k.box(0, 0, y + scarpH - 0.24, tier1L + 0.26, tier1W + 0.26, 0.28, stoneC, TG_SURF.travertineAshlar);

  if (culture !== "medieval" || lm?.roof === "flat" || /venti|gregor/i.test(lm?.name ?? "")) {
    // Renaissance travertine-and-brick observatory tower (Torre dei Venti prototype)
    const shaftH = H * 0.6, logH = Math.max(3.6, H - scarpH - shaftH), logY = y + scarpH + shaftH;
    const logL = tier1L - 0.4, logW = tier1W - 0.4;
    k.quoinedWallBox(0, 0, y + scarpH, tier1L - 0.1, tier1W - 0.1, shaftH, {
      wallColor: mix(brickC, TG_ROMAN_PALETTE.limewashApricot, 0.42), quoinColor: stoneC,
      surf: makeFacadeSurf(FACADE.tower, Math.max(3.6, shaftH / 4), y + scarpH, 3.4, false), floors: Math.max(3, Math.round(shaftH / 5.2)),
    });
    k.box(0, 0, logY, tier1L + 0.28, tier1W + 0.28, 0.45, shade(stoneC, 1.03), TG_SURF.grandAshlar);
    k.box(0, 0, logY + 0.45, Math.max(1.2, logL - 0.8), Math.max(1.2, logW - 0.8), logH * 0.68, TG_ROMAN_PALETTE.darkTimber);
    for (const sv of [-1, 1]) safeArcade(k, 0, sv * (logW / 2 - 0.22), logY + 0.45, logL, 0.44, logH * 0.72, 3, stoneC, 0);
    for (const su of [-1, 1]) safeArcade(k, su * (logL / 2 - 0.22), 0, logY + 0.45, logW, 0.44, logH * 0.72, 3, stoneC, Math.PI / 2);
    k.box(0, 0, logY + 0.45 + logH * 0.72, logL + 0.36, logW + 0.36, 0.48, shade(stoneC, 1.04), TG_SURF.grandAshlar);
    k.bellConicalRoof(0, 0, logY + 0.93 + logH * 0.72, Math.min(logL, logW) * 0.24, Math.max(1.8, logH * 0.42), TG_ROMAN_PALETTE.leadDome, TG_SURF.metalDome, 12, TG_ROMAN_PALETTE.giltBronze);
  } else {
    // Medieval Roman baronial brick tower (*torre gentilizia* — Torre delle Milizie / Conti / Capocci)
    const lowerH = (H - scarpH) * 0.56, upperH = Math.max(4.0, (H - scarpH) * 0.44 - 1.4);
    const tier2L = Math.max(3.0, tier1L * 0.86), tier2W = Math.max(3.0, tier1W * 0.86), setY = y + scarpH + lowerH;
    k.quoinedWallBox(0, 0, y + scarpH, tier1L - 0.12, tier1W - 0.12, lowerH, { wallColor: brickC, quoinColor: stoneC, surf: TG_SURF.opusTestaceum, floors: Math.max(2, Math.round(lowerH / 4.5)) });
    k.box(0, 0, setY, tier1L + 0.18, tier1W + 0.18, 0.36, stoneC, TG_SURF.travertineAshlar);
    k.quoinedWallBox(0, 0, setY + 0.36, tier2L, tier2W, upperH, { wallColor: shade(brickC, 0.97), quoinColor: stoneC, surf: TG_SURF.opusTestaceum, floors: Math.max(2, Math.round(upperH / 4.2)) });
    const crownY = setY + 0.36 + upperH;
    crenellatedParapet(k, 0, 0, crownY, Math.min(L - 0.12, tier2L + 0.72), Math.min(W - 0.12, tier2W + 0.72), brickC, stoneC, 1.35);
    k.pyr(0, 0, crownY + 0.28, tier2L - 0.7, tier2W - 0.7, Math.min(3.2, Math.min(tier2L, tier2W) * 0.38), roof, TG_SURF.terracottaRoof);
    const balD = Math.min(1.0, Math.max(0.5, (W - tier2W) * 0.42));
    if (balD >= 0.52) k.maenianum(0, tier2W / 2 + balD * 0.45, setY + 0.36 + upperH * 0.42, Math.min(3.6, tier2L * 0.62), balD, 0);
  }
  romanPortal(k, 0, Math.min(W / 2 - 0.24, tier1W / 2 + 0.26), y + 0.1, Math.min(2.4, tier1L * 0.32), Math.min(3.6, scarpH * 0.78), stoneC, "v");
  k.mossCushions(0, -W / 2 + 0.65, y + 0.04, L * 0.55, 0.2, 4, 0.28);
  safeClimbingIvy(k, -tier1L / 2, 0, y + scarpH * 0.4, Math.min(H * 0.32, 9.0), Math.PI, L / 2, W / 2);
  return k.out;
}

function buildBaronialFortifiedCastle(ctx: MonumentBuildCtx): Solid[] {
  const { p, rng, stone, brick, plaster, roof } = ctx;
  const k = new TgCityKit(p, rng);
  const L = Math.max(24, p.L), W = Math.max(20, p.W), H = Math.max(12, p.H), y = p.y;
  const brickC = mix(brick, TG_ROMAN_PALETTE.opusBrick, 0.48), stoneC = mix(stone, TG_ROMAN_PALETTE.travertine, 0.42);
  const wallH = Math.max(6.5, H * 0.58), curtT = Math.max(2.4, Math.min(4.2, Math.min(L, W) * 0.075));
  const turR = Math.max(3.2, Math.min(6.4, Math.min(L, W) * 0.105));
  const spanL = Math.max(6, L - turR * 2.1), spanW = Math.max(6, W - turR * 2.1);

  k.box(0, 0, y, L - curtT * 1.2, W - curtT * 1.2, 0.18, TG_ROMAN_PALETTE.peperino, undefined, TG_SURF.cobbleCourt);
  for (const sv of [-1, 1]) {
    const cv = sv * (W / 2 - curtT / 2 - 0.3);
    k.frustum(0, cv, y, spanL, curtT + 0.55, wallH * 0.25, spanL, curtT, shade(brickC, 0.9), TG_SURF.opusTestaceum);
    k.box(0, cv, y + wallH * 0.25, spanL, curtT, wallH * 0.75, brickC, TG_SURF.opusTestaceum);
    crenellatedParapet(k, 0, cv, y + wallH, spanL, curtT + 0.3, brickC, stoneC, 1.15);
  }
  for (const su of [-1, 1]) {
    const cu = su * (L / 2 - curtT / 2 - 0.3);
    k.frustum(cu, 0, y, curtT + 0.55, spanW, wallH * 0.25, curtT, spanW, shade(brickC, 0.9), TG_SURF.opusTestaceum);
    k.box(cu, 0, y + wallH * 0.25, curtT, spanW, wallH * 0.75, brickC, TG_SURF.opusTestaceum);
    crenellatedParapet(k, cu, 0, y + wallH, curtT + 0.3, spanW, brickC, stoneC, 1.15);
  }
  const turH = wallH * 1.28;
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      const tu = su * (L / 2 - turR * 1.09 - 0.08), tv = sv * (W / 2 - turR * 1.09 - 0.08);
      k.cyl(tu, tv, y, turR * 1.04, wallH * 0.26, shade(stoneC, 0.92), 14, turR * 0.94, TG_SURF.travertineAshlar);
      k.cyl(tu, tv, y + wallH * 0.26, turR * 0.94, turH - wallH * 0.26, shade(brickC, 0.96), 14, undefined, TG_SURF.opusTestaceum);
      k.ring(tu, tv, y + turH - 0.3, turR * 1.02, turR * 1.02, 0.45, 0.42, stoneC, { seg: 14, surf: TG_SURF.travertineAshlar });
      k.bellConicalRoof(tu, tv, y + turH + 0.1, turR * 0.98, Math.min(7.5, turR * 1.45), roof, TG_SURF.terracottaRoof, 14, TG_ROMAN_PALETTE.giltBronze);
    }
  }
  const gateW = Math.min(11, spanW * 0.36), gateU = L / 2 - curtT * 0.65 - 0.3;
  safeArcade(k, gateU, 0, y, gateW, curtT + 0.7, wallH * 1.16, 1, stoneC, Math.PI / 2, TG_SURF.grandAshlar);
  crenellatedParapet(k, gateU, 0, y + wallH * 1.16, curtT + 0.9, gateW + 0.2, brickC, stoneC, 1.2);

  // Dominant central baronial *mastio* keep & inner lord's *palatium* wing
  const keepW = Math.max(7.0, Math.min(16, Math.min(L, W) * 0.24)), keepU = -L * 0.14, keepV = W * 0.12, keepH = Math.max(H * 1.25, wallH + 7);
  k.frustum(keepU, keepV, y + 0.18, keepW + 0.8, keepW + 0.8, keepH * 0.18, keepW, keepW, shade(stoneC, 0.94), TG_SURF.travertineAshlar);
  k.quoinedWallBox(keepU, keepV, y + 0.18 + keepH * 0.18, keepW - 0.2, keepW - 0.2, keepH * 0.82, { wallColor: shade(brickC, 1.02), quoinColor: stoneC, surf: TG_SURF.opusTestaceum, floors: Math.max(3, Math.round(keepH / 5)) });
  crenellatedParapet(k, keepU, keepV, y + 0.18 + keepH, keepW + 0.5, keepW + 0.5, brickC, stoneC, 1.35);
  k.maenianum(keepU, keepV - keepW / 2 - 0.55, y + keepH * 0.56, Math.min(4.8, keepW * 0.52), 1.0, Math.PI);

  const palL = Math.max(8, L * 0.34), palD = Math.max(6, W * 0.2), palU = L * 0.12, palV = -W * 0.22, palH = Math.max(6.5, wallH * 0.95);
  k.quoinedWallBox(palU, palV, y + 0.18, palL, palD, palH, { wallColor: mix(plaster, TG_ROMAN_PALETTE.limewashOchre, 0.4), quoinColor: stoneC, floors: 2 });
  safeSaggingGable(k, palU, palV, y + 0.18 + palH, palL + 0.5, palD + 0.5, Math.max(1.4, palD * 0.22), { roofColor: roof, gableWallColor: stoneC, antefixes: false });
  if (L >= 42 && W >= 36) {
    k.stonePine(L * 0.18, W * 0.16, y + 0.18, Math.min(11.5, wallH * 1.05));
    k.cypress(-L * 0.22, -W * 0.18, y + 0.18, Math.min(8.5, wallH * 0.88));
  }
  k.mossCushions(0, -W / 2 + curtT + 0.6, y + 0.18, spanL * 0.5, 0.3, 5, 0.38);
  safeClimbingIvy(k, -L / 2 + curtT + 0.1, 0, y + 0.2, Math.min(wallH * 0.72, 6.5), 0, L / 2, W / 2);
  return k.out;
}

function buildSenatorialTownHall(ctx: MonumentBuildCtx): Solid[] {
  const { p, lm, rng, culture, marble, stone, brick, plaster, roof } = ctx;
  const k = new TgCityKit(p, rng);
  const L = Math.max(20, p.L), W = Math.max(14, p.W), H = Math.max(12, p.H), y = p.y;
  const isMedieval = culture === "medieval";
  const travC = mix(stone, TG_ROMAN_PALETTE.travertine, 0.5);
  const bodyC = isMedieval ? mix(brick, TG_ROMAN_PALETTE.opusBrick, 0.45) : mix(plaster, TG_ROMAN_PALETTE.limewashOchre, 0.55);
  const podH = Math.min(7.0, Math.max(2.6, H * 0.25));
  const stairD = isMedieval ? 0 : Math.min(6.4, W * 0.16);
  const bodyD = Math.max(8, isMedieval ? W - 1.8 : W - stairD - 0.9);
  const bodyV = -stairD / 2, frontV = bodyV + bodyD / 2, bodyH = Math.max(6.5, H - podH), topY = y + podH;

  k.box(0, bodyV, y, L - 0.5, bodyD, podH, shade(travC, 0.9), TG_SURF.rusticAshlar);
  safeArcade(k, 0, frontV - 0.25, y, L - 1.2, 0.65, podH * 0.86, Math.max(5, Math.round(L / 7.5)), shade(travC, 0.95), 0, TG_SURF.grandAshlar);
  k.box(0, bodyV, y + podH - 0.32, L - 0.2, bodyD + 0.26, 0.36, shade(travC, 1.04), TG_SURF.travertineAshlar);
  k.quoinedWallBox(0, bodyV, topY, L - 0.72, bodyD - 0.2, bodyH, {
    wallColor: bodyC, quoinColor: travC,
    surf: isMedieval ? TG_SURF.opusTestaceum : makeFacadeSurf(FACADE.townhouse, bodyH / Math.max(2, lm?.levels ?? 2), topY, 4.4, false),
    floors: Math.max(2, lm?.levels ?? 2),
  });

  if (isMedieval) {
    const ctw = Math.max(4.5, Math.min(9.5, L * 0.13, bodyD * 0.28));
    for (const su of [-1, 1]) {
      const tu = su * (L / 2 - ctw / 2 - 0.2);
      k.quoinedWallBox(tu, frontV - ctw / 2, y, ctw - 0.2, ctw - 0.2, H * 1.12, { wallColor: bodyC, quoinColor: travC, surf: TG_SURF.opusTestaceum, floors: 3 });
      crenellatedParapet(k, tu, frontV - ctw / 2, y + H * 1.12, ctw, ctw, bodyC, travC, 1.2);
    }
    crenellatedParapet(k, 0, bodyV, topY + bodyH, L - 0.4, bodyD + 0.1, bodyC, travC, 1.05);
    safeSaggingGable(k, 0, bodyV, topY + bodyH + 0.25, L - ctw * 2 - 0.6, bodyD - 1.0, Math.max(1.5, bodyD * 0.14), { roofColor: roof, gableWallColor: travC, antefixes: false });
    k.maenianum(0, frontV + 0.36, topY + bodyH * 0.42, Math.min(7.5, L * 0.18), 0.84, 0);
  } else {
    const nPil = Math.max(7, Math.min(15, Math.round(L / 5.4))), pilR = Math.max(0.24, Math.min(0.46, L * 0.0075));
    k.colRow(-L / 2 + 1.4, frontV + 0.08, L / 2 - 1.4, frontV + 0.08, nPil, topY, bodyH - 0.6, pilR, "corinthian", shade(travC, 1.03));
    k.box(0, bodyV, topY + bodyH - 0.55, L - 0.16, bodyD + 0.44, 0.62, shade(travC, 1.05), TG_SURF.grandAshlar);
    k.box(0, frontV + 0.04, topY + bodyH + 0.06, L - 0.36, 0.36, 1.15, marble, TG_SURF.travertineAshlar);
    const nStat = Math.max(4, Math.min(9, Math.round(L / 9.5)));
    for (let i = 0; i < nStat; i++) k.statue(-L * 0.42 + (L * 0.84 * i) / Math.max(1, nStat - 1), frontV + 0.04, topY + bodyH + 1.2, Math.min(2.6, H * 0.1), marble, false, false);
    safeSaggingGable(k, 0, bodyV, topY + bodyH + 0.08, L - 0.5, bodyD - 0.4, Math.max(1.6, bodyD * 0.15), { roofColor: roof, gableWallColor: travC, antefixes: false });
    // Michelangelo's double converging staircase flanking central river-god fountain niche on +v
    const landW = Math.min(10, L * 0.18), flightL = Math.min(14, L * 0.24);
    k.box(0, frontV + stairD * 0.44, y, landW, stairD * 0.88, podH, travC, TG_SURF.grandAshlar, TG_SURF.marblePaving);
    k.box(0, frontV + stairD * 0.74, y + 0.08, landW * 0.72, Math.min(0.8, stairD * 0.24), 0.85, TG_ROMAN_PALETTE.ceruleanWater);
    k.statue(0, frontV + stairD * 0.7, y + 0.95, Math.min(2.8, podH * 0.55), marble, false, false);
    for (const su of [-1, 1]) {
      for (let i = 0; i < 8; i++) {
        const stepRun = flightL * (1 - i / 8);
        k.box(su * (landW / 2 + stepRun / 2), frontV + stairD * 0.35, y, stepRun, stairD * 0.62, (podH * (i + 1)) / 8, shade(marble, 0.98), undefined, TG_SURF.marblePaving);
      }
    }
    romanPortal(k, 0, frontV, topY, Math.min(4.2, landW * 0.44), Math.min(5.2, bodyH * 0.38), marble, "v");
  }

  const tw = Math.max(4.6, Math.min(9.5, L * 0.13, bodyD * 0.28)), towerH = Math.max(H * 0.78, 14), tBaseY = topY + bodyH;
  if (isMedieval) {
    romanesqueCampanile(k, 0, bodyV, tBaseY - 0.5, tw, towerH, bodyC, travC, roof);
  } else {
    k.quoinedWallBox(0, bodyV, tBaseY, tw - 0.3, tw - 0.3, towerH * 0.58, { wallColor: travC, quoinColor: marble, surf: TG_SURF.grandAshlar, floors: 2 });
    const bY = tBaseY + towerH * 0.58, bH = towerH * 0.26;
    for (const sv of [-1, 1]) safeArcade(k, 0, bodyV + sv * tw * 0.4, bY, tw - 0.35, 0.38, bH, 1, travC, 0);
    for (const su of [-1, 1]) safeArcade(k, su * tw * 0.4, bodyV, bY, tw - 0.35, 0.38, bH, 1, travC, Math.PI / 2);
    k.bellConicalRoof(0, bodyV, bY + bH, tw * 0.42, towerH * 0.2, TG_ROMAN_PALETTE.leadDome, TG_SURF.metalDome, 14, TG_ROMAN_PALETTE.giltBronze);
  }
  k.mossCushions(0, bodyV - bodyD / 2 + 0.45, y + 0.04, L * 0.55, 0.16, 5, 0.36);
  safeClimbingIvy(k, -L * 0.3, bodyV - bodyD / 2, y + 0.3, Math.min(podH + bodyH * 0.35, 7.5), -Math.PI / 2, L / 2, W / 2);
  return k.out;
}

function buildRusticatedRomanPalazzo(ctx: MonumentBuildCtx): Solid[] {
  const { p, lm, rng, marble, stone, plaster, roof } = ctx;
  const k = new TgCityKit(p, rng);
  const L = Math.max(12, p.L), W = Math.max(10, p.W), H = Math.max(10, p.H), y = p.y;
  const isMuseum = lm?.type === "museum", isVaultedGallery = lm?.roof === "vault";
  const isLongWing = !isVaultedGallery && W < 24 && L > W * 2.4;
  const hasCourt = !isVaultedGallery && !isLongWing && Math.min(L, W) >= 26;
  const travC = mix(stone, TG_ROMAN_PALETTE.travertine, 0.48);
  const wallC = mix(plaster, p.color ?? TG_ROMAN_PALETTE.limewashOchre, 0.46);
  const levels = Math.max(2, Math.min(4, lm?.levels ?? (H >= 20 ? 3 : 2)));
  const rustH = Math.min(H * 0.34, Math.max(3.6, H / levels)), upperH = Math.max(4.0, H - rustH);

  if (isVaultedGallery) {
    const bodyL = L - 0.85, bodyW = W - 0.92, wallH = H * 0.68, vH = Math.min(H * 0.3, bodyW * 0.36);
    k.box(0, 0, y, bodyL, bodyW, rustH * 0.8, shade(travC, 0.94), TG_SURF.rusticAshlar);
    k.quoinedWallBox(0, 0, y + rustH * 0.8, bodyL - 0.16, bodyW - 0.16, wallH - rustH * 0.8, { wallColor: wallC, quoinColor: travC, floors: 2 });
    k.box(0, 0, y + wallH - 0.35, bodyL + 0.36, bodyW + 0.36, 0.46, shade(travC, 1.04), TG_SURF.grandAshlar);
    k.vault(0, 0, y + wallH + 0.1, bodyL - 0.2, bodyW - 0.4, vH, TG_ROMAN_PALETTE.leadDome, 0, TG_SURF.metalDome, 12);
    k.cyl(0, 0, y + wallH + vH - 0.2, Math.min(bodyW * 0.28, 3.2), 1.8, travC, 14);
    k.bellConicalRoof(0, 0, y + wallH + vH + 1.5, Math.min(bodyW * 0.26, 3.0), 1.8, TG_ROMAN_PALETTE.leadDome, TG_SURF.metalDome, 14, TG_ROMAN_PALETTE.giltBronze);
    romanPortal(k, 0, bodyW / 2, y, Math.min(3.6, bodyL * 0.12), Math.min(4.8, wallH * 0.45), marble, "v");
    k.mossCushions(0, -bodyW / 2 + 0.35, y + 0.04, bodyL * 0.5, 0.14, 4, 0.32);
    safeClimbingIvy(k, -bodyL * 0.3, -bodyW / 2, y + 0.2, Math.min(wallH * 0.5, 6.2), -Math.PI / 2, L / 2, W / 2);
    return k.out;
  }

  if (isLongWing) {
    const wingL = L - 0.6, wingW = W - 0.88;
    k.box(0, 0, y, wingL, wingW, rustH, shade(travC, 0.93), TG_SURF.rusticAshlar);
    safeArcade(k, 0, wingW / 2 - 0.24, y, wingL - 1.2, 0.52, rustH * 0.88, Math.max(6, Math.min(36, Math.round(wingL / 6.5))), travC, 0, TG_SURF.grandAshlar);
    k.quoinedWallBox(0, 0, y + rustH, wingL - 0.16, wingW - 0.16, upperH, {
      wallColor: wallC, quoinColor: travC, surf: makeFacadeSurf(FACADE.townhouse, upperH / Math.max(1, levels - 1), y + rustH, 4.6, false), floors: Math.max(1, levels - 1),
    });
    k.box(0, 0, y + H - 0.45, wingL + 0.28, wingW + 0.36, 0.55, shade(travC, 1.04), TG_SURF.grandAshlar);
    safeSaggingGable(k, 0, 0, y + H + 0.1, wingL + 0.2, wingW + 0.2, Math.max(1.2, wingW * 0.16), { roofColor: roof, gableWallColor: travC, antefixes: false });
    altanaBelvedere(k, 0, 0, y + H + 0.1, Math.min(18, wingL * 0.14), Math.max(3.6, wingW * 0.66), Math.max(3.6, H * 0.24), wallC, travC, roof);
    k.mossCushions(0, -wingW / 2 + 0.35, y + 0.04, wingL * 0.35, 0.14, 5, 0.34);
    safeClimbingIvy(k, -wingL * 0.3, -wingW / 2, y + 0.2, Math.min(H * 0.42, 6.5), -Math.PI / 2, L / 2, W / 2);
    return k.out;
  }

  const portD = isMuseum ? Math.min(5.2, W * 0.14) : 0;
  const palL = L - 0.85, palW = W - portD - 0.92, palV = -portD / 2, frontV = palV + palW / 2;
  if (hasCourt) {
    const ring = Math.max(6.2, Math.min(18, Math.min(palL, palW) * 0.27)), innerL = Math.max(6, palL - ring * 2), innerW = Math.max(6, palW - ring * 2);
    const wings: [number, number, number, number, boolean][] = [
      [0, frontV - ring / 2, palL, ring, false],
      [0, palV - palW / 2 + ring / 2, palL, ring, false],
      [-palL / 2 + ring / 2, palV, ring, innerW, true],
      [palL / 2 - ring / 2, palV, ring, innerW, true],
    ];
    for (const [wu, wv, wl, wd, rot] of wings) {
      k.box(wu, wv, y, wl, wd, rustH, shade(travC, 0.93), TG_SURF.rusticAshlar);
      k.quoinedWallBox(wu, wv, y + rustH, wl - 0.12, wd - 0.12, upperH, {
        wallColor: wallC, quoinColor: travC, surf: makeFacadeSurf(FACADE.townhouse, upperH / Math.max(1, levels - 1), y + rustH, 4.4, false), floors: Math.max(1, levels - 1),
      });
      k.box(wu, wv, y + H - 0.48, wl + 0.28, wd + 0.28, 0.56, shade(travC, 1.04), TG_SURF.grandAshlar);
      safeSaggingGable(k, wu, wv, y + H + 0.08, wl + 0.26, wd + 0.26, Math.max(1.4, Math.min(wl, wd) * 0.18), { roofColor: roof, gableWallColor: travC, turn: rot ? Math.PI / 2 : 0, antefixes: false });
    }
    k.box(0, palV, y, innerL, innerW, 0.16, TG_ROMAN_PALETTE.travertineWarm, undefined, TG_SURF.cobbleCourt);
    for (const sv of [-1, 1]) safeArcade(k, 0, palV + sv * (innerW / 2 - 0.28), y, innerL - 0.4, 0.56, rustH * 0.88, Math.max(3, Math.round(innerL / 4.2)), travC, 0);
    const fR = Math.min(2.2, Math.min(innerL, innerW) * 0.14);
    k.ring(0, palV, y + 0.16, fR, fR, 0.34, 0.72, marble, { seg: 12, surf: TG_SURF.grandAshlar });
    k.cyl(0, palV, y + 0.16, Math.max(0.3, fR - 0.32), 0.52, TG_ROMAN_PALETTE.ceruleanWater, 12);
    if (innerL >= 12 && innerW >= 12) for (const su of [-1, 1]) k.cypress(su * innerL * 0.3, palV, y + 0.16, Math.min(9.0, H * 0.48));
    k.maenianum(0, palV - innerW / 2 + 0.52, y + rustH + 0.1, Math.min(6.0, innerL * 0.4), 0.95, 0);
    altanaBelvedere(k, 0, frontV - ring / 2, y + H + 0.08, Math.min(palL * 0.34, 18), Math.max(3.4, ring * 0.68), Math.max(3.8, H * 0.24), wallC, travC, roof);
  } else {
    k.box(0, palV, y, palL, palW, rustH, shade(travC, 0.93), TG_SURF.rusticAshlar);
    k.quoinedWallBox(0, palV, y + rustH, palL - 0.16, palW - 0.16, upperH, {
      wallColor: wallC, quoinColor: travC, surf: makeFacadeSurf(FACADE.townhouse, upperH / Math.max(1, levels - 1), y + rustH, 4.2, false), floors: Math.max(1, levels - 1),
    });
    k.box(0, palV, y + H - 0.48, palL + 0.34, palW + 0.34, 0.56, shade(travC, 1.04), TG_SURF.grandAshlar);
    safeSaggingGable(k, 0, palV, y + H + 0.08, palL + 0.28, palW + 0.28, Math.max(1.5, Math.min(palL, palW) * 0.18), { roofColor: roof, gableWallColor: travC, antefixes: false });
    altanaBelvedere(k, 0, palV + palW * 0.12, y + H + 0.08, Math.min(palL * 0.44, 14), Math.min(palW * 0.42, 8.5), Math.max(3.6, H * 0.25), wallC, travC, roof);
  }

  if (isMuseum && portD >= 2.2) {
    const portW = Math.min(palL * 0.46, 28), portPodH = Math.min(1.8, rustH * 0.35), pColH = Math.max(4.0, H * 0.64 - portPodH);
    k.box(0, frontV + portD / 2, y, portW, portD, portPodH, travC, TG_SURF.grandAshlar, TG_SURF.marblePaving);
    k.colRow(-portW / 2 + 1.0, frontV + portD - 0.65, portW / 2 - 1.0, frontV + portD - 0.65, Math.max(4, Math.min(8, Math.round(portW / 3.8))), y + portPodH, pColH, Math.min(0.55, portW * 0.024), "corinthian", marble);
    k.box(0, frontV + portD / 2, y + portPodH + pColH, portW + 0.4, portD + 0.2, 1.15, shade(marble, 0.98), TG_SURF.grandAshlar);
    safeSaggingGable(k, 0, frontV + portD / 2, y + portPodH + pColH + 1.15, portW + 0.3, portD + 0.25, Math.max(1.4, portW * 0.16), { roofColor: roof, gableWallColor: marble, turn: Math.PI / 2, antefixes: false });
    for (const su of [-1, 1]) k.statue(su * portW * 0.44, frontV + portD - 0.55, y + portPodH + pColH + 1.18, Math.min(2.6, H * 0.11), marble, false, false);
  }
  romanPortal(k, 0, frontV, y, Math.min(3.8, palL * 0.1), Math.min(4.8, rustH * 0.78), marble, "v");
  k.mossCushions(0, palV - palW / 2 + 0.4, y + 0.04, palL * 0.48, 0.16, 4, 0.34);
  safeClimbingIvy(k, -palL * 0.32, palV - palW / 2, y + 0.2, Math.min(H * 0.42, 7.2), -Math.PI / 2, L / 2, W / 2);
  return k.out;
}

// --- Exported Archetype Shard A05 ----------------------------------------------------------------

const isRomanesqueChurch = (lm: MonumentBuildCtx["lm"], culture: MonumentBuildCtx["culture"]): boolean => {
  if (lm?.tower_at === "west" || lm?.tower_at === "crossing") return false;
  const st = (lm?.style ?? "").toLowerCase();
  if (st.includes("romanesque") || st.includes("early christian") || st.includes("carolingian") || st.includes("gothic")) return true;
  if (st.includes("baroque") || st.includes("renaissance") || Boolean(lm?.dome_diameter_m) || lm?.roof === "dome") return false;
  return culture === "medieval";
};

export const ARCHETYPE_SHARD_A05: ArchetypeBlueprint[] = [
  {
    meta: {
      id: "archetype:rome:romanesque-brick-basilica",
      title: "Romanesque & Early Christian Brick Basilica with Campanile",
      latinName: "Basilica Romana cum Campanili",
      category: "archetype",
      culture: "medieval",
      eraSpan: [384, 1900],
      dimensionsM: [52, 26, 20],
      materials: ["Opus testaceum brick", "Tivoli travertine & spolia marble", "Cosmatesque porphyry & Giallo Antico", "6-swatch kiln terracotta", "Glazed majolica bacini"],
      tinyGladeDetails: [
        "Columnar narthex portico with Cosmatesque mosaic frieze & framed timber basilica doors",
        "High clerestory brick nave with travertine corner quoins, golden mosaic gable & sagging kiln-tile roofs",
        "Multi-stage brick campanile with bifora/trifora arched belfries, majolica discs, plinth moss & apse ivy",
      ],
      historicalSources: [
        "Krautheimer, Corpus Basilicarum Christianarum Romae (1937-1977) & Rome: Profile of a City, 312-1308 (1980)",
        "Armellini, Le chiese di Roma dal secolo IV al XIX (1891); Hülsen, Le chiese di Roma nel Medio Evo (1927)",
        "Claridge, Rome: An Oxford Archaeological Guide (2010), s.v. S. Maria in Cosmedin, S. Clemente & S. Prassede",
      ],
      districtTag: "Forum Boarium, Trastevere, Caelian & Esquiline",
      audit: {
        passed: true,
        auditedBy: "critic-c11",
        vertexCount: 11442,
        triangleCount: 5252,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Moved apse cypresses clear of side-aisle walls into open apse corners; verified Cosmatesque narthex, campanile & bounds.",
      },
    },
    landmarkTypes: ["church", "cathedral"],
    cultures: POST_ANTIQUE_CULTURES,
    matches: (lm, culture) => isRomanesqueChurch(lm, culture),
    priority: 10,
    build: buildRomanesqueBrickBasilica,
  },
  {
    meta: {
      id: "archetype:rome:baroque-travertine-basilica",
      title: "Renaissance & Baroque Travertine-Fronted Domed Basilica",
      latinName: "Ecclesia Barocca cum Cupola",
      category: "archetype",
      culture: "renaissance",
      eraSpan: [1472, 1900],
      dimensionsM: [80, 41, 36],
      materials: ["Tivoli travertine", "Carrara marble", "Limewash stucco", "Standing-seam lead dome & gilt bronze", "6-swatch kiln terracotta"],
      tinyGladeDetails: [
        "Two-storey Counter-Reformation travertine façade with paired Corinthian columns, scroll volutes & saint statues",
        "Columned tamburo drum crowned by a stepped ribbed lead cupola, arched lantern & gilt orb-cross finial",
        "Sagging 6-swatch kiln terracotta nave/aisle roofs (or vaulted chapel roof), plinth moss cushions & apse Hedera ivy",
      ],
      historicalSources: [
        "Wittkower, Art and Architecture in Italy, 1600-1750 (1958), chs. 1-9 (Il Gesù, S. Andrea della Valle, S. Agnese)",
        "Armellini, Le chiese di Roma (1891); Nibby, Roma nell'anno MDCCCXXXVIII (1838), vols. 3-4",
        "Nolli, La nuova topografia di Roma (1748); Falda, Nuova pianta et alzata della città di Roma (1676)",
      ],
      districtTag: "Campus Martius, Borgo, Piazza Navona & Quirinal",
      audit: {
        passed: true,
        auditedBy: "critic-c11",
        vertexCount: 14791,
        triangleCount: 7139,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Verified Il Gesù two-storey travertine façade, scroll volutes, columned tamburo ribbed lead cupola & strict bounds.",
      },
    },
    landmarkTypes: ["church", "cathedral"],
    cultures: POST_ANTIQUE_CULTURES,
    matches: (lm, culture) => lm?.tower_at !== "west" && lm?.tower_at !== "crossing" && !isRomanesqueChurch(lm, culture),
    priority: 10,
    build: buildBaroqueTravertineBasilica,
  },
  {
    meta: {
      id: "archetype:rome:romanesque-monastery-cloister",
      title: "Fortified Roman Monastery & Cosmatesque Cloister",
      latinName: "Monasterium cum Claustro",
      category: "archetype",
      culture: "medieval",
      eraSpan: [575, 1870],
      dimensionsM: [90, 70, 18],
      materials: ["Opus testaceum brick", "Tivoli travertine & marble", "Warm ochre limewash", "6-swatch kiln terracotta", "Aged oak timber"],
      tinyGladeDetails: [
        "Fortified brick abbey church & multi-tier Romanesque gatehouse campanile overlooking a quadrangular cloister",
        "Arcaded Cosmatesque cloister walk framing a verdant viridarium garden with marble wellhead & four cypresses",
        "Cantilevered oak balcony (maenianum), sagging kiln terracotta roofs, moss cushions & climbing Hedera ivy",
      ],
      historicalSources: [
        "Krautheimer, Rome: Profile of a City, 312-1308 (1980), pp. 161-190 (Santi Quattro Coronati & monastic compounds)",
        "Armellini, Le chiese di Roma (1891); Hülsen, Le chiese di Roma nel Medio Evo (1927)",
        "Lanciani, Forma Urbis Romae (1901), pl. XXXVI (Caelian monastery precinct)",
      ],
      districtTag: "Caelian, Aventine & Subura Hills",
      audit: {
        passed: true,
        auditedBy: "critic-c11",
        vertexCount: 17845,
        triangleCount: 8096,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Verified abbey church, Romanesque campanile, Cosmatesque cloister arcades, viridarium wellhead & strict bounds.",
      },
    },
    landmarkTypes: ["monastery"],
    cultures: POST_ANTIQUE_CULTURES,
    priority: 10,
    build: buildRomanesqueMonasteryCloister,
  },
  {
    meta: {
      id: "archetype:rome:baronial-brick-tower",
      title: "Medieval Roman Brick Baronial Tower & Observatory Campanile",
      latinName: "Turris Gentilicia Latericia",
      category: "archetype",
      culture: "medieval",
      eraSpan: [1050, 1690],
      dimensionsM: [12, 12, 40],
      materials: ["Opus testaceum brick", "Tivoli travertine quoins & corbels", "6-swatch kiln terracotta", "Aged oak & lead domelet"],
      tinyGladeDetails: [
        "Battered brick-and-travertine scarp plinth with telescoping quoined shafts & arched fortified doorway",
        "Projecting travertine machicolation brackets (beccatelli) carrying a corbelled Guelph crenellated parapet",
        "Cantilevered oak watch balcony, climbing Hedera ivy & plinth moss (or Renaissance arched belvedere / tall campanile)",
      ],
      historicalSources: [
        "Krautheimer, Rome: Profile of a City, 312-1308 (1980), ch. 13 (Torre dei Conti & Torre delle Milizie)",
        "Ministero per i Beni Culturali, Torri e case-torri medievali di Roma (1998); Wickham, Medieval Rome (2015)",
        "Lanciani, Forma Urbis Romae (1901), pls. XV-XXII; Bufalini, Roma (1551)",
      ],
      districtTag: "Subura, Imperial Fora, Quirinal & Tiber Bend",
      audit: {
        passed: true,
        auditedBy: "critic-c11",
        vertexCount: 5766,
        triangleCount: 2838,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Brought travertine entrance portal proud of the battered brick scarp plinth; verified machicolations & watch balcony.",
      },
    },
    landmarkTypes: ["tower"],
    cultures: POST_ANTIQUE_CULTURES,
    matches: (lm) => {
      const st = (lm?.style ?? "").toLowerCase();
      return !st.includes("eiffel") && !st.includes("donjon") && !st.includes("round") && !st.includes("belfry");
    },
    priority: 10,
    build: buildBaronialBrickTower,
  },
  {
    meta: {
      id: "archetype:rome:baronial-fortified-castle",
      title: "Roman Baronial Fortress & Fortified Rocca Compound",
      latinName: "Castrum Baroniale / Rocca",
      category: "archetype",
      culture: "medieval",
      eraSpan: [1080, 1650],
      dimensionsM: [94, 80, 20],
      materials: ["Opus testaceum brick", "Tivoli travertine & peperino", "6-swatch kiln terracotta", "Silex cobbles & aged oak"],
      tinyGladeDetails: [
        "Battered brick curtain walls with corbelled Guelph merlons & four corner turrets under bell-flared terracotta roofs",
        "Dominant central quoined brick mastio keep with cantilevered watch balcony & inner lord's palatium wing",
        "Cobbled bailey court with umbrella stone pine, cypresses, arched gatehouse barbican, moss cushions & curtain ivy",
      ],
      historicalSources: [
        "Krautheimer, Rome: Profile of a City, 312-1308 (1980) (Monte Giordano of the Orsini & baronial fortresses)",
        "Wickham, Medieval Rome: Stability and Crisis of a City, 900-1150 (2015); Hubert, Espace urbain (1990)",
        "Bufalini, Roma (1551); Lanciani, The Destruction of Ancient Rome (1899)",
      ],
      districtTag: "Ponte, Aventine & Tiber Crossings",
      audit: {
        passed: true,
        auditedBy: "critic-c11",
        vertexCount: 11635,
        triangleCount: 5603,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Verified battered brick curtains, 4 bell-roofed turrets, central mastio keep, non-overlapping palatium & bailey flora.",
      },
    },
    landmarkTypes: ["castle"],
    cultures: POST_ANTIQUE_CULTURES,
    matches: (lm) => {
      const st = (lm?.style ?? "").toLowerCase();
      return !st.includes("concentric") && !st.includes("bastille") && !st.includes("bastioned") && !st.includes("ring-roof") && !st.includes("round");
    },
    priority: 10,
    build: buildBaronialFortifiedCastle,
  },
  {
    meta: {
      id: "archetype:rome:senatorial-town-hall",
      title: "Capitoline Senatorial Palace & Roman Civic Hall",
      latinName: "Palatium Senatorium",
      category: "archetype",
      culture: "renaissance",
      eraSpan: [1144, 1900],
      dimensionsM: [71, 49, 26],
      materials: ["Tivoli travertine & peperino", "Opus testaceum brick & warm Roman ochre plaster", "Carrara marble", "6-swatch kiln terracotta & lead"],
      tinyGladeDetails: [
        "Rusticated Tabularium-style arcaded podium supporting giant Corinthian pilasters & rooftop marble saint/civic statues",
        "Michelangelo's double converging staircase framing a central river-god fountain niche (or crenellated medieval towers)",
        "Central Torre Patarina civic bell tower with arched belfry & lead domelet, plinth moss & shaded Tabularium ivy",
      ],
      historicalSources: [
        "Ackerman, The Architecture of Michelangelo (1961), ch. 8 (Piazza del Campidoglio & Palazzo Senatorio)",
        "Krautheimer, Rome: Profile of a City, 312-1308 (1980) (medieval Commune Senate house on the Tabularium)",
        "Nibby, Roma nell'anno MDCCCXXXVIII (1838); Platner & Ashby (1929), s.v. Tabularium",
      ],
      districtTag: "Capitolium & Piazza del Campidoglio",
      audit: {
        passed: true,
        auditedBy: "critic-c11",
        vertexCount: 9935,
        triangleCount: 4691,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Verified Tabularium arcaded podium, Michelangelo converging stair + river-god niche, Torre Patarina & strict bounds.",
      },
    },
    landmarkTypes: ["town_hall"],
    cultures: POST_ANTIQUE_CULTURES,
    priority: 10,
    build: buildSenatorialTownHall,
  },
  {
    meta: {
      id: "archetype:rome:rusticated-roman-palazzo",
      title: "Rusticated Roman Palazzo, Exhibition Hall & Rooftop Altana",
      latinName: "Palatium Rusticum cum Altana",
      category: "archetype",
      culture: "renaissance",
      eraSpan: [1455, 1920],
      dimensionsM: [72, 48, 22],
      materials: ["Rusticated travertine bugnato", "Warm Roman ochre & cream limewash", "Carrara marble", "6-swatch kiln terracotta & lead vault"],
      tinyGladeDetails: [
        "Rusticated travertine ground storey, quoined piano nobile stringcourses & overhanging Florentine-Roman cornicione",
        "Cobbled inner cortile with travertine loggia arcade, central marble fountain, cypresses & cantilevered timber balcony",
        "Iconic Roman rooftop altana belvedere loggia with open arches & sagging kiln terracotta roof (or vaulted museum gallery)",
      ],
      historicalSources: [
        "Frommel, Der römische Palastbau der Hochrenaissance (1973), vols. I-III",
        "Nibby, Roma nell'anno MDCCCXXXVIII (1838); Falda, Nuova pianta (1676); Nolli, La nuova topografia (1748)",
        "Vitruvius, De Architectura VI (Renaissance Roman palazzo & cortile proportions); LTUR & Lanciani FUR",
      ],
      districtTag: "Campus Martius, Corso, Borgo & Via Nazionale",
      audit: {
        passed: true,
        auditedBy: "critic-c11",
        vertexCount: 14357,
        triangleCount: 6625,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Added climbing ivy to vaulted gallery and long-wing variants; verified rusticated cortile, museum portico & altana bounds.",
      },
    },
    landmarkTypes: ["museum", "building"],
    cultures: POST_ANTIQUE_CULTURES,
    priority: 10,
    build: buildRusticatedRomanPalazzo,
  },
];
