// Tiny Glade Roman Urban Vernacular Shard v08 — Emporium & Testaccio Merchant Horrea & Cellae Vinariae
// River-port brick storage warehouses and vaulted wine/olive-oil amphora depots of Regio XIII (Emporium & Testaccio),
// grounded in Lanciani FUR tav. 34/40, Horrea Galbana, Porticus Aemilia, Cellae Vinariae Novae et Arruntianae,
// Monte Testaccio (Rodríguez Almeida 1984), and Vitruvius De Architectura VI.6.2–4.

import { TG_ROMAN_PALETTE, TG_SURF, TgCityKit } from "@/art-db/kit/tgCityKit";
import type { VernacularBlueprint, VernacularBuildCtx } from "@/art-db/types";
import { mix, shade } from "@/worlds/cities/engine/solids";

const AMPHORA_CLAYS = ["#c97a4d", "#b9643e", "#d38e5b", "#ae5738", "#c68658"] as const;
const SLIT_SHADOW = "#231d24";
const DOOR_TIMBER = "#5e412a";
const IRON_DARK = "#323034";
const HEMP_ROPE = "#bfa475";

interface WarehouseFrame {
  k: TgCityKit;
  fv: 1 | -1;
  rearDir: 1 | -1;
  w: number;
  d: number;
  y: number;
  fh: number;
  sidePad: number;
  rearPad: number;
  dockD: number;
  bodyW: number;
  bodyD: number;
  bodyCenterV: number;
  bodyFrontV: number;
  bodyRearV: number;
}

function makeWarehouseFrame(ctx: VernacularBuildCtx, dockRatio: number): WarehouseFrame {
  const w = Math.max(1, ctx.w || 14);
  const d = Math.max(1, ctx.d || 16);
  const fh = Math.max(2.7, Math.min(3.8, ctx.floorH || 3.4));
  const k = new TgCityKit(
    { c: ctx.c, L: w, W: d, H: Math.max(1, ctx.floors || 3) * fh, rot: ctx.rot, y: ctx.y },
    ctx.rng
  );
  const fv: 1 | -1 =
    -Math.sin(ctx.rot) * ctx.front[0] + Math.cos(ctx.rot) * ctx.front[1] >= 0 ? 1 : -1;
  const frontPad = Math.min(0.1, d * 0.02);
  const sidePad = Math.min(0.56, w * 0.08);
  const rearPad = Math.min(0.56, d * 0.08);
  const dockD = Math.min(2.2, Math.max(1.15, d * dockRatio));
  const bodyW = Math.max(1.8, w - sidePad * 2);
  const bodyD = Math.max(1.8, d - dockD - rearPad - frontPad);
  const bodyCenterV = -fv * ((dockD + frontPad - rearPad) / 2);
  return {
    k,
    fv,
    rearDir: fv > 0 ? -1 : 1,
    w,
    d,
    y: ctx.y,
    fh,
    sidePad,
    rearPad,
    dockD,
    bodyW,
    bodyD,
    bodyCenterV,
    bodyFrontV: bodyCenterV + fv * (bodyD / 2),
    bodyRearV: bodyCenterV - fv * (bodyD / 2),
  };
}

/** Sculpted Dressel 20 (globular olive-oil) or Dressel 2-4 (tall wine) Roman transport amphora. */
function addAmphora(
  k: TgCityKit,
  u: number,
  v: number,
  baseY: number,
  scale: number,
  clayHex: string,
  globular: boolean
): void {
  const s = Math.max(0.55, scale);
  const rB = (globular ? 0.21 : 0.145) * s;
  const hF = (globular ? 0.16 : 0.22) * s;
  const hB = (globular ? 0.34 : 0.42) * s;
  const hN = (globular ? 0.15 : 0.24) * s;
  const rN = (globular ? 0.085 : 0.068) * s;
  k.cyl(u, v, baseY, rB * 0.46, hF, shade(clayHex, 0.9), 7, rB, undefined, undefined, true);
  k.cyl(u, v, baseY + hF, rB, hB, clayHex, 8, rN * 1.15, undefined, undefined, true);
  k.cyl(u, v, baseY + hF + hB, rN, hN, shade(clayHex, 1.04), 7, rN * 0.95, undefined, undefined, true);
  k.cyl(u, v, baseY + hF + hB + hN - 0.02 * s, rN * 1.32, 0.055 * s, shade(clayHex, 0.94), 7, rN * 1.25, undefined, undefined, true);
  const hy = baseY + hF + hB + hN * 0.22;
  for (const side of [-1, 1]) {
    k.box(u + side * (rN + 0.045 * s), v, hy, 0.06 * s, 0.045 * s, hN * 0.72, shade(clayHex, 0.88), undefined, undefined, 0, true);
  }
}

/** Timber sleeper rack loaded with Baetican oil & Campanian wine amphorae on the travertine dock. */
function addAmphoraRack(k: TgCityKit, u: number, v: number, deckY: number, rackW: number, globularBias: number): void {
  const rw = Math.max(0.85, rackW);
  const count = Math.max(2, Math.min(6, Math.floor(rw / 0.48)));
  k.box(u, v, deckY, rw, 0.5, 0.08, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
  k.box(u, v, deckY + 0.28, rw, 0.42, 0.06, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0, true);
  for (const end of [-1, 1]) {
    k.box(u + end * (rw / 2 - 0.05), v, deckY + 0.08, 0.08, 0.44, 0.34, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
  }
  const span = Math.max(0.2, rw - 0.44);
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    addAmphora(k, u - span / 2 + t * span, v + (i % 2 === 0 ? -0.04 : 0.04), deckY + 0.06, k.rng.range(0.88, 1.06), k.rng.pick(AMPHORA_CLAYS), k.rng() < globularBias);
  }
}

/** Narrow high splayed ventilation slits (fenestrae rimosae) centered across bay spans (Vitruvius VI.6.4). */
function addSlitRow(
  k: TgCityKit,
  wallU: number,
  wallV: number,
  span: number,
  sillY: number,
  slitH: number,
  nBays: number,
  outDir: 1 | -1,
  alongU: boolean,
  trimColor: string,
  lintelColor: string
): void {
  const bays = Math.max(1, nBays);
  const h = Math.max(0.55, Math.min(1.08, slitH));
  const turn = alongU ? 0 : Math.PI / 2;
  const du = alongU ? 0 : outDir * 0.05;
  const dv = alongU ? outDir * 0.05 : 0;
  const usable = Math.max(0.6, span - 0.55);
  const baySpan = usable / bays;
  for (let i = 0; i < bays; i++) {
    const off = -usable / 2 + baySpan * (i + 0.5);
    const u = alongU ? wallU + off : wallU;
    const v = alongU ? wallV : wallV + off;
    k.box(u + du * 0.4, v + dv * 0.4, sillY + 0.08, 0.24, 0.08, h, SLIT_SHADOW, undefined, undefined, turn, true);
    k.box(u + du, v + dv, sillY, 0.44, 0.14, 0.1, trimColor, TG_SURF.travertineAshlar, undefined, turn, true);
    k.box(u + du, v + dv, sillY + 0.08 + h, 0.48, 0.14, 0.14, lintelColor, TG_SURF.opusTestaceum, undefined, turn, true);
  }
}

/** Projecting thick opus testaceum brick pilasters with travertine plinth feet and impost caps. */
function addPilasterLine(
  k: TgCityKit,
  wallU: number,
  wallV: number,
  span: number,
  baseY: number,
  wallH: number,
  nBays: number,
  outDir: 1 | -1,
  alongU: boolean,
  brickColor: string,
  stoneColor: string,
  pilW: number,
  pilProj: number
): void {
  const bays = Math.max(1, nBays);
  const turn = alongU ? 0 : Math.PI / 2;
  const usable = Math.max(0.5, span - pilW);
  for (let i = 0; i <= bays; i++) {
    const off = -usable / 2 + (usable * i) / bays;
    const pu = alongU ? wallU + off : wallU + outDir * (pilProj * 0.5);
    const pv = alongU ? wallV + outDir * (pilProj * 0.5) : wallV + off;
    k.box(pu, pv, baseY, pilW + 0.06, pilProj + 0.05, 0.42, stoneColor, TG_SURF.travertineAshlar, undefined, turn, true);
    k.box(pu, pv, baseY + 0.42, pilW, pilProj, Math.max(0.4, wallH - 0.62), shade(brickColor, i % 2 === 0 ? 0.94 : 0.98), TG_SURF.opusTestaceum, undefined, turn);
    k.box(pu, pv, baseY + wallH - 0.2, pilW + 0.12, pilProj + 0.08, 0.2, shade(stoneColor, 1.03), TG_SURF.travertineAshlar, undefined, turn, true);
  }
}

function addFourWallPilasters(
  f: WarehouseFrame,
  baseY: number,
  wallH: number,
  nFrontBays: number,
  nFlankBays: number,
  brickColor: string,
  stoneColor: string
): void {
  const pilW = Math.min(0.54, f.bodyW * 0.082);
  const pilProj = Math.min(0.24, f.sidePad * 0.45);
  addPilasterLine(f.k, 0, f.bodyFrontV, f.bodyW, baseY, wallH, nFrontBays, f.fv, true, brickColor, stoneColor, pilW, pilProj);
  addPilasterLine(f.k, 0, f.bodyRearV, f.bodyW, baseY, wallH, nFrontBays, f.rearDir, true, brickColor, stoneColor, pilW, pilProj);
  addPilasterLine(f.k, -f.bodyW / 2, f.bodyCenterV, f.bodyD, baseY, wallH, nFlankBays, -1, false, brickColor, stoneColor, pilW, pilProj);
  addPilasterLine(f.k, f.bodyW / 2, f.bodyCenterV, f.bodyD, baseY, wallH, nFlankBays, 1, false, brickColor, stoneColor, pilW, pilProj);
}

/** Ground-floor recessed arched warehouse bay wall (fornices) backed by shaded interior plane. */
function addArchedGroundStorey(
  f: WarehouseFrame,
  baseY: number,
  groundH: number,
  nFrontBays: number,
  coreColor: string,
  coreSurf: typeof TG_SURF.opusTestaceum | typeof TG_SURF.opusReticulatum,
  arcadeColor: string,
  recessColor: string
): void {
  const arcadeD = Math.min(0.74, f.bodyD * 0.24);
  const coreD = Math.max(0.9, f.bodyD - arcadeD);
  f.k.box(0, f.bodyCenterV - f.fv * (arcadeD / 2), baseY, f.bodyW, coreD, groundH, coreColor, coreSurf);
  f.k.box(0, f.bodyFrontV - f.fv * (arcadeD - 0.1), baseY, Math.max(1.1, f.bodyW - 0.36), 0.14, groundH - 0.22, recessColor, TG_SURF.timberGrain);
  const bayW = f.bodyW / Math.max(1, nFrontBays);
  const archW = Math.max(0.9, Math.min(bayW * 0.66, groundH * 0.54));
  const archH = Math.max(0.62, Math.min(groundH * 0.46, groundH - archW / 2 - 0.42));
  f.k.arcade(0, f.bodyFrontV - f.fv * (arcadeD / 2), baseY, f.bodyW, arcadeD, groundH, nFrontBays, archW, archH, arcadeColor, 0, TG_SURF.opusTestaceum);
}

/** Raised travertine loading dock with opus spicatum deck, carved right-side steps, bollards & non-overlapping cargo. */
function addLoadingDock(
  f: WarehouseFrame,
  dockH: number,
  globularBias: number,
  includeTallyCounter: boolean,
  includeDolia: boolean
): void {
  const { k, w, y, fv, bodyFrontV, dockD } = f;
  const dockW = Math.max(1.4, w - 0.16);
  const stepW = dockW >= 5.2 ? Math.min(2.0, dockW * 0.22) : 0;
  const mainW = Math.max(1.2, dockW - stepW);
  const mainU = -stepW / 2;
  const leftEdge = mainU - mainW / 2;
  const rightEdge = mainU + mainW / 2;
  const dockCenterV = bodyFrontV + fv * (dockD / 2);
  const dockOuterV = bodyFrontV + fv * dockD;
  const deckY = y + dockH;
  const footH = Math.min(0.28, dockH * 0.3);

  k.box(mainU, dockCenterV, y, mainW, dockD, footH, shade(TG_ROMAN_PALETTE.peperino, 0.92), TG_SURF.rusticAshlar);
  k.box(mainU, dockCenterV, y + footH, mainW, dockD, Math.max(0.22, dockH - footH - 0.12), TG_ROMAN_PALETTE.travertineWarm, TG_SURF.travertineAshlar);
  k.box(mainU, dockCenterV, deckY - 0.12, mainW + 0.04, dockD + 0.04, 0.12, TG_ROMAN_PALETTE.travertine, TG_SURF.travertineAshlar, TG_SURF.brickHerringbone);
  k.box(mainU, dockOuterV - fv * 0.14, deckY - 0.1, mainW + 0.04, 0.26, 0.13, shade(TG_ROMAN_PALETTE.travertine, 1.03), TG_SURF.travertineAshlar, TG_SURF.marblePaving, 0, true);

  if (stepW > 0.6) {
    const stepU = dockW / 2 - stepW / 2;
    const stepsN = 4;
    for (let s = 0; s < stepsN; s++) {
      const sh = (dockH * (s + 1)) / stepsN;
      const run = dockD * (1 - s / stepsN);
      k.box(stepU, bodyFrontV + fv * (run / 2), y, stepW, run, sh, shade(TG_ROMAN_PALETTE.travertine, 0.95 + s * 0.02), TG_SURF.travertineAshlar, TG_SURF.marblePaving, 0, true);
    }
  }

  for (const bu of [leftEdge + 0.22, rightEdge - 0.22]) {
    k.cyl(bu, dockOuterV - fv * 0.24, deckY, 0.15, 0.54, shade(TG_ROMAN_PALETTE.travertineWarm, 0.94), 8, 0.12, TG_SURF.travertineAshlar, undefined, true);
  }

  // Non-overlapping u-zones along dock: [crate] | [left rack] | [hoist lane u=0] | [right rack or tally stall]
  const hasCrate = mainW >= 7.8;
  if (hasCrate) {
    const cu = leftEdge + 0.66;
    const cv = bodyFrontV + fv * Math.min(dockD * 0.48, 0.68);
    k.box(cu, cv, deckY, 0.64, 0.56, 0.52, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0.14, true);
    k.box(cu + 0.06, cv - fv * 0.05, deckY + 0.52, 0.5, 0.42, 0.28, TG_ROMAN_PALETTE.awningLinen, TG_SURF.linenCloth, undefined, -0.2, true);
  }

  const rackV = bodyFrontV + fv * Math.min(dockD * 0.44, 0.62);
  const leftStart = leftEdge + (hasCrate ? 1.24 : 0.36);
  const leftEnd = includeDolia && mainW >= 8.5 ? -1.62 : -0.78;
  const leftSpan = leftEnd - leftStart;
  if (leftSpan >= 0.85) {
    const lw = Math.min(2.25, leftSpan);
    addAmphoraRack(k, leftStart + lw / 2, rackV, deckY, lw, globularBias);
  } else if (mainW >= 2.2) {
    addAmphoraRack(k, mainU, rackV, deckY, Math.min(1.6, mainW * 0.52), globularBias);
  }

  // Bulbous terracotta dolia flanking the central hoist lane in Cella Vinaria depots
  if (includeDolia && mainW >= 8.5 && dockD >= 1.25) {
    const dv = bodyFrontV + fv * 0.42;
    for (const du of [-1.14, 1.18]) {
      if (du + 0.38 < rightEdge - 0.35) {
        k.cyl(du, dv, deckY, 0.32, 0.54, "#b45c3c", 10, 0.21, undefined, undefined, true);
        k.dome(du, dv, deckY + 0.5, 0.23, 0.12, shade("#b45c3c", 0.9), 8, undefined, true);
      }
    }
  }

  const rightStart = includeDolia && mainW >= 8.5 ? 1.72 : 0.82;
  const rightSpan = rightEdge - 0.34 - rightStart;
  if (includeTallyCounter && rightSpan >= 1.65 && dockD >= 1.3) {
    const awW = Math.min(2.05, rightSpan);
    const tu = rightEdge - 0.34 - awW / 2;
    const tv = bodyFrontV + fv * (dockD * 0.48);
    k.box(tu, tv, deckY, awW * 0.78, 0.54, 0.82, TG_ROMAN_PALETTE.travertineWarm, TG_SURF.travertineAshlar, TG_SURF.marblePaving, 0, true);
    for (const su of [-1, 1]) {
      k.box(tu + su * (awW * 0.42), tv + fv * 0.2, deckY, 0.09, 0.09, 2.22, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
    }
    k.box(
      tu,
      tv + fv * 0.06,
      deckY + 2.2,
      awW,
      Math.min(1.12, dockD * 0.74),
      0.08,
      k.rng.pick([TG_ROMAN_PALETTE.awningMadder, TG_ROMAN_PALETTE.awningSaffron, TG_ROMAN_PALETTE.awningLinen]),
      TG_SURF.linenCloth,
      undefined,
      0,
      true
    );
  } else if (rightSpan >= 0.95) {
    const rw = Math.min(1.85, rightSpan);
    addAmphoraRack(k, rightStart + rw / 2, rackV, deckY, rw, globularBias);
  }
}

/** Cantilevered aged-oak gable hoist beam (tignum) flush with street-facing gable tympanum. */
function addGableHoistBeam(
  k: TgCityKit,
  u: number,
  gableFaceV: number,
  eaveY: number,
  gableSpan: number,
  gableH: number,
  fv: 1 | -1,
  remainingDockD: number,
  dockTopY: number
): void {
  const reach = Math.max(0.58, Math.min(1.26, remainingDockD - 0.24));
  const hatchW = Math.max(0.82, Math.min(1.42, gableSpan * 0.25));
  const hatchH = Math.max(0.82, Math.min(1.38, gableH * 0.52));
  const hatchY = eaveY + 0.08;

  k.box(u, gableFaceV + fv * 0.02, hatchY, hatchW, 0.1, hatchH, SLIT_SHADOW, undefined, undefined, 0, true);
  k.box(u, gableFaceV + fv * 0.07, hatchY - 0.08, hatchW + 0.34, 0.2, 0.1, TG_ROMAN_PALETTE.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
  k.box(u, gableFaceV + fv * 0.06, hatchY + hatchH, hatchW + 0.36, 0.2, 0.14, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0, true);
  const leafW = hatchW * 0.48;
  for (const side of [-1, 1]) {
    k.box(u + side * (hatchW / 2 + leafW * 0.34), gableFaceV + fv * 0.15, hatchY + 0.04, leafW, 0.07, hatchH - 0.06, DOOR_TIMBER, TG_SURF.timberGrain, undefined, side * fv * 0.36, true);
  }

  const beamY = eaveY + Math.min(gableH * 0.72, hatchH + 0.26);
  const anchorIn = 0.62;
  k.box(u, gableFaceV + fv * ((reach - anchorIn) / 2), beamY, 0.24, reach + anchorIn, 0.24, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0, true);
  for (const side of [-1, 1]) {
    k.box(u + side * 0.16, gableFaceV + fv * (reach * 0.24), beamY - 0.32, 0.1, reach * 0.48, 0.32, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
  }
  const tipV = gableFaceV + fv * (reach - 0.16);
  k.box(u, tipV, beamY - 0.26, 0.24, 0.22, 0.28, IRON_DARK, undefined, undefined, 0, true);
  k.cyl(u, tipV, beamY - 0.22, 0.1, 0.2, TG_ROMAN_PALETTE.agedBronze, 8, 0.1, undefined, undefined, true);

  const slingY = Math.max(dockTopY + 1.05, eaveY - 1.15);
  k.cyl(u, tipV, slingY, 0.032, Math.max(0.48, beamY - 0.26 - slingY), HEMP_ROPE, 6, 0.032, undefined, undefined, true);
  k.box(u, tipV, slingY - 0.5, 0.62, 0.54, 0.5, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0.16, true);
  k.box(u, tipV, slingY - 0.52, 0.66, 0.1, 0.54, HEMP_ROPE, undefined, undefined, 0.16, true);
}

/** Brick brazier flue & terracotta pot returning its smoke-emitter world coordinate. */
function addBrickChimney(
  k: TgCityKit,
  u: number,
  v: number,
  baseY: number,
  chimH: number,
  brickColor: string,
  stoneColor: string
): [number, number, number] {
  k.box(u, v, baseY, 0.6, 0.6, chimH, brickColor, TG_SURF.opusTestaceum, undefined, 0, true);
  k.box(u, v, baseY + chimH, 0.72, 0.72, 0.12, stoneColor, TG_SURF.travertineAshlar, undefined, 0, true);
  k.cyl(u, v, baseY + chimH + 0.12, 0.17, 0.32, TG_ROMAN_PALETTE.kilnTiles[2], 7, 0.13, undefined, undefined, true);
  const [cx, cz] = k.at(u, v);
  return [cx, baseY + chimH + 0.48, cz];
}

/** Damp plinth 3D bryophyte moss cushions & climbing Hedera ivy strictly bounded inside lot. */
function addDampPlinthMossAndIvy(f: WarehouseFrame, dockH: number, wallH: number): void {
  const { k, w, d, y, fv, bodyW, bodyD, bodyCenterV, bodyFrontV, dockD } = f;
  const rMoss = Math.min(0.24, w * 0.04, d * 0.04);
  const maxU = Math.max(0.1, w / 2 - rMoss * 1.45 - 0.08);
  const maxV = Math.max(0.1, d / 2 - rMoss * 1.45 - 0.08);

  const frontV = fv * Math.min(maxV, Math.max(0.1, d / 2 - 0.4));
  const spreadU = Math.min(1.4, Math.max(0.2, maxU * 0.42));
  for (const su of [-1, 1]) {
    const mu = su * Math.max(0, Math.min(maxU - spreadU / 2, w * 0.27));
    k.mossCushions(mu, frontV, y + 0.04, spreadU, 0.12, 3, rMoss);
  }
  k.mossCushions(0, bodyFrontV + fv * Math.min(0.22, dockD * 0.2), y + dockH + 0.04, Math.min(bodyW * 0.62, maxU * 1.5), 0.12, 4, rMoss * 0.85);

  const sideU = Math.min(maxU, bodyW / 2 + 0.08);
  const flankSpreadV = Math.min(bodyD * 0.52, Math.max(0.2, maxV * 1.1));
  for (const su of [-1, 1]) {
    k.mossCushions(su * sideU, bodyCenterV, y + 0.04, 0.08, flankSpreadV, 3, rMoss * 0.9);
  }

  // Climb solid flank brick masonry rather than open front arched loading doorways
  if (bodyD >= 3.2) {
    const ivySide = k.rng.chance(0.5) ? -1 : 1;
    const ivyV = bodyCenterV - fv * (bodyD * 0.14);
    k.climbingIvy(ivySide * (bodyW / 2), ivyV, y + dockH * 0.25, Math.min(wallH * 0.72, 5.2), ivySide > 0 ? 0 : Math.PI);
  }
}

export const VERNACULAR_SHARD_V08: VernacularBlueprint[] = [
  {
    meta: {
      id: "vernacular:rome:v08-emporium-horreum",
      title: "Emporium Brick Horreum",
      latinName: "Horreum Privatum Emporii",
      category: "vernacular",
      culture: "roman",
      eraSpan: [-193, 476],
      dimensionsM: [14, 16, 12.8],
      materials: [
        "Opus testaceum Roman brick",
        "Tivoli travertine ashlar",
        "Opus spicatum herringbone brick paving",
        "6-swatch Campanian kiln terracotta tegulae",
        "Aged oak hoist timber",
        "Baetican & Campanian amphora terracotta",
      ],
      tinyGladeDetails: [
        "Thick brick-pilastered storage bays with travertine plinth feet and impost caps",
        "Narrow high splayed ventilation slits (fenestrae rimosae) between pilasters",
        "Raised travertine loading dock with carved stone steps, bollards & Dressel 20/2-4 amphora racks",
        "Cantilevered aged-oak timber gable hoist beam with pulley sheave, hemp rope & mid-hoist cargo crate",
        "Sagging 6-swatch kiln terracotta gable roof with oak eaves fascia and antefixes",
        "3D bryophyte moss cushions along damp river plinth and climbing Hedera ivy",
      ],
      historicalSources: [
        "Lanciani FUR tav. 40 (Emporium, Horrea Galbana & Testaccio riverfront warehouses)",
        "Platner-Ashby, Topographical Dictionary of Ancient Rome, s.v. Emporium & Horrea Galbae (1929)",
        "LTUR III, s.v. Horrea & Emporium (E. Rodríguez Almeida; C. Mocchegiani Carpano)",
        "Vitruvius, De Architectura VI.6.4 (dry elevated horrea with high narrow ventilation slits)",
        "G. Rickman, Roman Granaries and Store Buildings (Cambridge, 1971)",
        "Claridge Rome, pp. 402–406 (Emporium quay, Porticus Aemilia & Monte Testaccio)",
      ],
      districtTag: "Regio XIII (Emporium & Testaccio)",
      audit: {
        passed: true,
        auditedBy: "critic-c12",
        vertexCount: 9026,
        triangleCount: 4302,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Relocated climbing ivy onto solid brick flank masonry clear of open front arched loading doors; seated hemp rope sling cleanly around mid-hoist crate; guarded floorH/floors against degenerate inputs; verified pilaster rhythm, splayed ventilation slits, dock cargo lanes, and lot bounds.",
      },
    },
    cultures: ["roman"],
    matches: (ctx) =>
      ctx.use === "port" || ctx.use === "warehouse" || ctx.trade === "merchant" || ctx.trade === "lignarius",
    weight: 2.4,
    build: (ctx) => {
      const f = makeWarehouseFrame(ctx, 0.17);
      const { k, fv, rearDir, y, fh, sidePad, rearPad, dockD, bodyW, bodyD, bodyCenterV, bodyFrontV, bodyRearV } = f;
      const floors = Math.max(2, Math.min(4, Math.round(ctx.floors || 3)));
      const plinthH = 1.05;
      const groundH = Math.max(2.9, fh * 1.04);
      const upperFloors = floors - 1;
      const upperFloorH = fh * 0.92;
      const wallH = groundH + upperFloors * upperFloorH;
      const wallTopY = y + plinthH + wallH;

      const brickMain = mix(TG_ROMAN_PALETTE.opusBrick, ctx.wallColor, 0.16);
      const brickUpper = mix(TG_ROMAN_PALETTE.opusBrickDark, brickMain, 0.62);
      const travertine = TG_ROMAN_PALETTE.travertine;
      const roofColor = mix(k.pickKilnTile(), ctx.roofColor, 0.25);

      // 1. Damp travertine foundation plinth & raised loading dock with amphora cargo
      k.box(0, bodyCenterV, y, bodyW + 0.32, bodyD + 0.32, plinthH, TG_ROMAN_PALETTE.travertineWarm, TG_SURF.travertineAshlar);
      addLoadingDock(f, plinthH, 0.55, f.w >= 9.6, false);

      // 2. Ground-floor arched storage bays & travertine stringcourse
      const nFrontBays = Math.max(2, Math.min(5, Math.round(bodyW / 3.4)));
      const nFlankBays = Math.max(2, Math.min(5, Math.round(bodyD / 3.6)));
      addArchedGroundStorey(f, y + plinthH, groundH, nFrontBays, brickMain, TG_SURF.opusTestaceum, brickMain, DOOR_TIMBER);
      k.box(0, bodyCenterV, y + plinthH + groundH - 0.14, bodyW + 0.34, bodyD + 0.34, 0.22, travertine, TG_SURF.travertineAshlar, undefined, 0, true);

      // 3. Upper storage storeys with narrow high splayed ventilation slits on all four facades
      for (let fl = 0; fl < upperFloors; fl++) {
        const fy = y + plinthH + groundH + fl * upperFloorH;
        const flColor = fl === upperFloors - 1 ? mix(brickUpper, TG_ROMAN_PALETTE.limewashApricot, 0.18) : brickUpper;
        k.box(0, bodyCenterV, fy, bodyW, bodyD, upperFloorH, flColor, TG_SURF.opusTestaceum);
        k.box(0, bodyCenterV, fy + upperFloorH - 0.1, bodyW + 0.3, bodyD + 0.3, 0.18, travertine, TG_SURF.travertineAshlar, undefined, 0, true);
        const slitY = fy + upperFloorH * 0.52;
        const slitH = Math.min(0.95, upperFloorH * 0.32);
        addSlitRow(k, 0, bodyFrontV, bodyW, slitY, slitH, nFrontBays, fv, true, travertine, brickMain);
        addSlitRow(k, 0, bodyRearV, bodyW, slitY, slitH, nFrontBays, rearDir, true, travertine, brickMain);
        addSlitRow(k, -bodyW / 2, bodyCenterV, bodyD, slitY, slitH, nFlankBays, -1, false, travertine, brickMain);
        addSlitRow(k, bodyW / 2, bodyCenterV, bodyD, slitY, slitH, nFlankBays, 1, false, travertine, brickMain);
      }

      // 4. Full-height thick brick pilasters on all four elevations + eaves cornice
      addFourWallPilasters(f, y + plinthH, wallH, nFrontBays, nFlankBays, brickMain, travertine);
      k.box(0, bodyCenterV, wallTopY - 0.16, bodyW + 0.44, bodyD + 0.44, 0.22, shade(travertine, 0.96), TG_SURF.travertineAshlar, undefined, 0, true);

      // 5. Sagging 6-swatch kiln terracotta roof + street-facing hoist gable with oak hoist beam
      const eaveOver = Math.max(0.12, Math.min(0.32, sidePad - 0.14, rearPad - 0.14));
      let roofTopH: number;
      if (bodyW <= bodyD * 1.18) {
        roofTopH = Math.max(1.5, Math.min(3.4, bodyW * 0.25));
        k.saggingGableRoof(0, bodyCenterV, wallTopY, bodyD, bodyW, roofTopH, {
          roofColor,
          gableWallColor: mix(brickUpper, travertine, 0.28),
          turn: Math.PI / 2,
          eaveOverhang: eaveOver,
          segments: bodyD > 11 ? 3 : 2,
          antefixes: true,
        });
        addGableHoistBeam(k, 0, bodyFrontV + fv * (eaveOver + 0.02), wallTopY, bodyW, roofTopH, fv, dockD - eaveOver, y + plinthH);
      } else {
        roofTopH = Math.max(1.5, Math.min(3.2, bodyD * 0.25));
        k.saggingGableRoof(0, bodyCenterV, wallTopY, bodyW, bodyD, roofTopH, {
          roofColor,
          gableWallColor: mix(brickUpper, travertine, 0.28),
          turn: 0,
          eaveOverhang: eaveOver,
          segments: bodyW > 13 ? 3 : 2,
          antefixes: true,
        });
        const dormW = Math.max(2.6, Math.min(4.6, bodyW * 0.36));
        const dormD = Math.max(2.0, bodyD * 0.56);
        const dormH = Math.max(1.4, Math.min(roofTopH * 0.92, dormW * 0.44));
        const dormEave = Math.min(0.22, eaveOver);
        k.saggingGableRoof(0, bodyFrontV - fv * (dormD / 2), wallTopY + 0.04, dormD, dormW, dormH, {
          roofColor: shade(roofColor, 0.97),
          gableWallColor: mix(brickMain, travertine, 0.24),
          turn: Math.PI / 2,
          eaveOverhang: dormEave,
          segments: 2,
          antefixes: false,
        });
        addGableHoistBeam(k, 0, bodyFrontV + fv * (dormEave + 0.02), wallTopY + 0.04, dormW, dormH, fv, dockD - dormEave, y + plinthH);
      }

      // 6. Damp plinth moss cushions, climbing ivy & rear watchman's brazier chimney
      addDampPlinthMossAndIvy(f, plinthH, wallH);
      const chimU = (k.rng.chance(0.5) ? 1 : -1) * Math.min(bodyW * 0.28, Math.max(0.45, bodyW / 2 - 1.05));
      const chimV = bodyRearV + fv * Math.min(1.4, bodyD * 0.28);
      return {
        solids: k.out,
        chimneys: [addBrickChimney(k, chimU, chimV, wallTopY + 0.1, roofTopH * 0.72 + 1.1, brickMain, travertine)],
      };
    },
  },
  {
    meta: {
      id: "vernacular:rome:v08-cella-vinaria",
      title: "Testaccio Cella Vinaria & Amphora Depot",
      latinName: "Cella Vinaria et Olearia",
      category: "vernacular",
      culture: "roman",
      eraSpan: [-108, 455],
      dimensionsM: [13, 15, 10.6],
      materials: [
        "Opus mixtum Roman brick & tufa opus reticulatum",
        "Rustic Anio tufa & travertine ashlar plinth",
        "Vaulted concrete & terracotta cellar aisles",
        "6-swatch kiln terracotta tegulae",
        "Aged oak timber hoist jib & sleeper racks",
        "Terracotta dolia & Dressel 20 oil amphorae",
      ],
      tinyGladeDetails: [
        "Thick brick-pilastered opus mixtum storage bays with arched cellar fornices",
        "High clerestory ventilation slits shielding wine & oil amphorae from midday sun",
        "Raised travertine loading dock with sunken dolia, amphora racks & linen-shaded tally stall",
        "Barrel-vaulted rear cellar wings paired with front sagging gable hoist head-house",
        "Cantilevered oak gable hoist beam with pulley sheave, hemp rope & mid-hoist amphora crate",
        "3D bryophyte moss cushions on damp river plinth and vault eaves plus climbing ivy",
      ],
      historicalSources: [
        "CIL VI.8826 & Lanciani FUR tav. 34 (Cellae Vinariae Novae et Arruntianae)",
        "E. Rodríguez Almeida, Il Monte Testaccio: ambiente, storia, materiali (Rome, 1984)",
        "LTUR I, s.v. Cellae Vinariae & LTUR III, s.v. Horrea Lolliana",
        "Vitruvius, De Architectura VI.6.2 (cool ventilated wine & oil cellars facing away from midday glare)",
        "Platner-Ashby, Topographical Dictionary of Ancient Rome, s.v. Cellae Vinariae & Mons Testaceus",
        "Claridge Rome, pp. 404–406 (Testaccio amphora depots & Emporium river trade)",
      ],
      districtTag: "Regio XIII (Emporium & Testaccio)",
      audit: {
        passed: true,
        auditedBy: "critic-c12",
        vertexCount: 8741,
        triangleCount: 4137,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Relocated climbing ivy onto solid brick flank wall clear of arched cellar fornices; seated mid-hoist crate hemp sling cleanly around crate; shifted vault-eaves moss cushions onto outer eave ledge on single-aisle narrow lots so cushions are never buried under a single barrel vault.",
      },
    },
    cultures: ["roman"],
    matches: (ctx) =>
      ctx.use === "port" ||
      ctx.use === "warehouse" ||
      ctx.trade === "merchant" ||
      ctx.trade === "vinarius" ||
      ctx.trade === "olearius",
    weight: 1.8,
    build: (ctx) => {
      const f = makeWarehouseFrame(ctx, 0.18);
      const { k, fv, rearDir, w, y, fh, sidePad, rearPad, dockD, bodyW, bodyD, bodyCenterV, bodyFrontV, bodyRearV } = f;
      const plinthH = 1.12;
      const cellarH = Math.max(3.1, fh * 1.1);
      const loftH = Math.max(2.4, fh * 0.84);
      const brickC = mix(TG_ROMAN_PALETTE.opusBrick, TG_ROMAN_PALETTE.opusBrickDark, 0.32);
      const tufaC = mix(TG_ROMAN_PALETTE.anisTufa, ctx.wallColor, 0.35);
      const travertine = TG_ROMAN_PALETTE.travertine;
      const roofColor = mix(k.pickKilnTile(), ctx.roofColor, 0.22);

      // 1. Rustic tufa flood plinth & loading dock with amphora racks, sunken dolia & tally counter
      k.box(0, bodyCenterV, y, bodyW + 0.34, bodyD + 0.34, plinthH, TG_ROMAN_PALETTE.anisTufa, TG_SURF.rusticAshlar);
      addLoadingDock(f, plinthH, 0.72, w >= 8.8, true);

      // 2. Lower opus mixtum vaulted cellar bays with brick pilasters & high ventilation slits
      const nFrontBays = Math.max(2, Math.min(4, Math.round(bodyW / 3.5)));
      const nFlankBays = Math.max(2, Math.min(4, Math.round(bodyD / 3.6)));
      addArchedGroundStorey(f, y + plinthH, cellarH, nFrontBays, tufaC, TG_SURF.opusReticulatum, brickC, SLIT_SHADOW);
      addFourWallPilasters(f, y + plinthH, cellarH, nFrontBays, nFlankBays, brickC, travertine);
      k.box(0, bodyCenterV, y + plinthH + cellarH - 0.14, bodyW + 0.38, bodyD + 0.38, 0.22, travertine, TG_SURF.travertineAshlar, undefined, 0, true);

      const cellarSlitY = y + plinthH + cellarH * 0.62;
      addSlitRow(k, -bodyW / 2, bodyCenterV, bodyD, cellarSlitY, 0.78, nFlankBays, -1, false, travertine, brickC);
      addSlitRow(k, bodyW / 2, bodyCenterV, bodyD, cellarSlitY, 0.78, nFlankBays, 1, false, travertine, brickC);
      addSlitRow(k, 0, bodyRearV, bodyW, cellarSlitY, 0.78, nFrontBays, rearDir, true, travertine, brickC);

      // 3. Stepped roofscape: rear barrel-vaulted wine aisles + front gabled loft head-house & hoist beam
      const cellarTopY = y + plinthH + cellarH;
      const eaveOver = Math.max(0.12, Math.min(0.3, sidePad - 0.14, rearPad - 0.14));
      const splitVault = bodyD >= 6.4;
      const headD = splitVault ? Math.max(3.2, bodyD * 0.52) : bodyD;
      const headCenterV = splitVault ? bodyFrontV - fv * (headD / 2) : bodyCenterV;
      const loftTopY = cellarTopY + loftH;
      const pilW = Math.min(0.48, bodyW * 0.078);
      const pilProj = Math.min(0.21, sidePad * 0.4);

      k.box(0, headCenterV, cellarTopY, bodyW, headD, loftH, brickC, TG_SURF.opusTestaceum);
      addPilasterLine(k, 0, bodyFrontV, bodyW, cellarTopY, loftH, nFrontBays, fv, true, brickC, travertine, pilW, pilProj);
      addPilasterLine(k, -bodyW / 2, headCenterV, headD, cellarTopY, loftH, Math.max(1, Math.round(headD / 3.4)), -1, false, brickC, travertine, pilW, pilProj);
      addPilasterLine(k, bodyW / 2, headCenterV, headD, cellarTopY, loftH, Math.max(1, Math.round(headD / 3.4)), 1, false, brickC, travertine, pilW, pilProj);
      k.box(0, headCenterV, loftTopY - 0.14, bodyW + 0.36, headD + 0.36, 0.2, travertine, TG_SURF.travertineAshlar, undefined, 0, true);
      addSlitRow(k, 0, bodyFrontV, bodyW, cellarTopY + loftH * 0.44, Math.min(0.88, loftH * 0.34), nFrontBays, fv, true, travertine, brickC);

      const headGableH = Math.max(1.45, Math.min(3.1, bodyW * 0.24));
      k.saggingGableRoof(0, headCenterV, loftTopY, headD, bodyW, headGableH, {
        roofColor,
        gableWallColor: mix(TG_ROMAN_PALETTE.limewashOchre, brickC, 0.38),
        turn: Math.PI / 2,
        eaveOverhang: eaveOver,
        segments: 2,
        antefixes: true,
      });
      addGableHoistBeam(k, 0, bodyFrontV + fv * (eaveOver + 0.02), loftTopY, bodyW, headGableH, fv, dockD - eaveOver, y + plinthH);

      if (splitVault) {
        const vaultD = Math.max(2.0, bodyD - headD + 0.2);
        const vaultCenterV = bodyRearV + fv * (vaultD / 2);
        const nAisles = bodyW >= 8.5 ? 2 : 1;
        const aisleW = (bodyW - 0.12) / Math.max(1, nAisles);
        const vaultH = Math.max(1.2, Math.min(2.3, aisleW * 0.32));
        for (let a = 0; a < nAisles; a++) {
          const au = -(bodyW - 0.12) / 2 + aisleW * (a + 0.5);
          k.vault(au, vaultCenterV, cellarTopY + 0.04, vaultD, aisleW - 0.12, vaultH, shade(roofColor, a % 2 === 0 ? 0.96 : 1.02), Math.PI / 2, TG_SURF.terracottaRoof, 10);
        }
        const mossU = nAisles >= 2 ? 0 : bodyW / 2 - 0.22;
        const mossSpreadU = nAisles >= 2 ? Math.max(0.2, Math.min(0.32, w / 2 - 0.6)) : 0.16;
        k.mossCushions(mossU, vaultCenterV, cellarTopY + 0.08, mossSpreadU, Math.max(0.2, vaultD * 0.5), 3, 0.22);
      }

      // 4. Damp plinth moss cushions, climbing ivy & pitch-sealing (picatio) hearth chimney
      addDampPlinthMossAndIvy(f, plinthH, cellarH + loftH * 0.5);
      const chimU = -Math.min(bodyW * 0.24, Math.max(0.45, bodyW / 2 - 1.05));
      const chimV = headCenterV - fv * Math.min(0.85, headD * 0.22);
      return {
        solids: k.out,
        chimneys: [addBrickChimney(k, chimU, chimV, loftTopY + 0.1, headGableH * 0.68 + 1.05, brickC, travertine)],
      };
    },
  },
];
