// Central Tiny Glade Art Database — Linear Shard L01: Republican & Imperial Tiber Bridges of Rome
// Bespoke Tiny Glade procedural bridges for Rome's five historic Tiber crossings:
// Pons Sublicius (640 BC), Pons Aemilius (179–142 BC), Pons Fabricius (62 BC),
// Pons Cestius (46 BC / AD 370), and Pons Aelius (AD 134).

import { TG_ROMAN_PALETTE, TG_SURF, TgCityKit } from "@/art-db/kit/tgCityKit";
import type { LinearMonumentBlueprint, LinearSample } from "@/art-db/types";
import type { Palette } from "@/worlds/cities/engine/palette";
import type { Rng } from "@/worlds/cities/engine/rng";
import { mix, shade, type Solid, type Surface } from "@/worlds/cities/engine/solids";
import type { Landmark, Order } from "@/worlds/cities/engine/types";

interface PathPoint { x: number; z: number; rot: number; y: number }
interface BridgePath {
  totalLen: number;
  minY: number;
  endY: number;
  atDist: (s: number) => PathPoint;
  atT: (t: number) => PathPoint;
}

function buildBridgePath(samples: LinearSample[]): BridgePath | null {
  if (samples.length < 2) return null;
  const cum: number[] = [0];
  let minY = samples[0].y;
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1];
    const b = samples[i];
    cum.push(cum[i - 1] + Math.hypot(b.p[0] - a.p[0], b.p[1] - a.p[1]));
    if (b.y < minY) minY = b.y;
  }
  const totalLen = cum[cum.length - 1];
  if (!Number.isFinite(totalLen) || totalLen < 2) return null;
  const endY = Math.max(samples[0].y, samples[samples.length - 1].y);

  const atDist = (s: number): PathPoint => {
    const d = Math.max(0, Math.min(totalLen, s));
    let i = 1;
    while (i < samples.length - 1 && cum[i] < d) i++;
    const a = samples[i - 1];
    const b = samples[i];
    const segLen = cum[i] - cum[i - 1];
    const f = segLen > 1e-4 ? Math.max(0, Math.min(1, (d - cum[i - 1]) / segLen)) : 0;
    const rot = segLen > 1e-4 ? Math.atan2(b.p[1] - a.p[1], b.p[0] - a.p[0]) : Math.atan2(a.dir[1], a.dir[0]);
    return { x: a.p[0] + (b.p[0] - a.p[0]) * f, z: a.p[1] + (b.p[1] - a.p[1]) * f, rot, y: a.y + (b.y - a.y) * f };
  };
  return { totalLen, minY, endY, atDist, atT: (t: number) => atDist(Math.max(0, Math.min(1, t)) * totalLen) };
}

function computeElevations(path: BridgePath, height: number, humpH: number) {
  const footY = path.endY - path.minY > 0.5 ? path.minY : path.minY - 1.6;
  const clearH = Math.max(6.5, Math.min(13.0, Number.isFinite(height) && height > 0 ? height : 11));
  const baseDeckY = Math.max(path.endY + 1.8, path.minY + clearH - humpH * 0.5);
  const deckAt = (t: number): number => baseDeckY + humpH * Math.sin(Math.PI * Math.max(0, Math.min(1, t)));
  return { footY, baseDeckY, deckAt };
}

function kitAt(pt: PathPoint, L: number, W: number, H: number, rng: Rng): TgCityKit {
  return new TgCityKit({ c: [pt.x, pt.z], L, W, H, rot: pt.rot, y: pt.y }, rng);
}

function emitJanusHerm(k: TgCityKit, u: number, v: number, y: number, trim: string): void {
  k.box(u, v, y, 0.88, 0.82, 1.3, trim, TG_SURF.travertineAshlar, undefined, 0, true);
  k.box(u, v, y + 1.3, 0.98, 0.92, 0.18, shade(trim, 1.06), undefined, undefined, 0, true);
  k.frustum(u, v, y + 1.48, 0.52, 0.52, 1.12, 0.43, 0.43, TG_ROMAN_PALETTE.carraraMarble, TG_SURF.grandAshlar, 0, true);
  k.box(u, v, y + 2.6, 0.5, 0.5, 0.44, TG_ROMAN_PALETTE.carraraMarble, undefined, undefined, 0, true);
  k.pyr(u, v, y + 3.04, 0.56, 0.56, 0.22, TG_ROMAN_PALETTE.agedBronze, undefined, 0, true);
}

function emitBankAbutments(
  out: Solid[],
  path: BridgePath,
  abutL: number,
  W: number,
  footY: number,
  baseDeckY: number,
  stone: string,
  trim: string,
  surf: Surface,
  rng: Rng
): void {
  const halfFrac = abutL / (2 * Math.max(1, path.totalLen));
  const h = Math.max(2.6, baseDeckY - 0.44 - footY);
  for (const tCenter of [halfFrac, 1 - halfFrac]) {
    const k = kitAt(path.atT(tCenter), abutL, W, h, rng);
    k.box(0, 0, footY, abutL, W + 1.25, Math.min(1.6, h * 0.22), shade(stone, 0.87), TG_SURF.rusticAshlar);
    k.box(0, 0, footY + Math.min(1.4, h * 0.2), abutL, W + 0.72, h - Math.min(1.4, h * 0.2), stone, surf);
    k.box(0, 0, baseDeckY - 0.78, abutL + 0.16, W + 1.02, 0.36, shade(trim, 1.04), TG_SURF.travertineAshlar);
    for (const sv of [-1, 1]) {
      k.mossCushions(0, sv * (W / 2 + 0.5), footY + 0.25, abutL * 0.7, 0.45, 3, 0.38);
      k.climbingIvy(0, sv * (W / 2 + 0.38), footY + 0.45, Math.min(h * 0.72, 5.2), sv > 0 ? Math.PI / 2 : -Math.PI / 2);
    }
    out.push(...k.out);
  }
}

interface StoneBridgeSpec {
  minW: number;
  defaultW: number;
  humpH: number;
  abutFrac: number;
  abutCap: number;
  pierFrac: number;
  pierMin: number;
  pierMax: number;
  weights: readonly number[];
  stone: string;
  trim: string;
  spandrelColor?: (idx: number) => string;
  spandrelSurf: Surface;
  archRatio?: (idx: number) => number;
  springFrac?: (idx: number) => number;
  inscriptionSpan?: (idx: number) => string | undefined;
  pierOrder?: Order;
  downstreamRound?: boolean;
  floodArch?: boolean;
  reliefNiche?: boolean;
  pedestalMode?: "none" | "herm" | "statue";
  parapetH: number;
  bronzeRails?: boolean;
  marbleCurbs?: boolean;
}

function buildStoneBridgeBase(
  samples: LinearSample[],
  width: number,
  height: number,
  rng: Rng,
  spec: StoneBridgeSpec
) {
  const path = buildBridgePath(samples);
  if (!path) return null;
  const W = Math.max(spec.minW, width || spec.defaultW);
  const { footY, baseDeckY, deckAt } = computeElevations(path, height, spec.humpH);
  const abutL = Math.min(spec.abutCap, path.totalLen * spec.abutFrac);
  const pierU = Math.max(spec.pierMin, Math.min(spec.pierMax, path.totalLen * spec.pierFrac));
  const out: Solid[] = [];

  emitBankAbutments(out, path, abutL, W, footY, baseDeckY, spec.stone, spec.trim, TG_SURF.grandAshlar, rng);

  // Resolve span & pier normalized intervals strictly inside [abutL, totalLen - abutL]
  const nSpans = Math.max(1, spec.weights.length);
  const nPiers = Math.max(0, nSpans - 1);
  const avail = Math.max(4, path.totalLen - 2 * abutL - nPiers * pierU);
  let wSum = 0;
  for (const w of spec.weights) wSum += Math.max(0.05, w);
  let cursor = abutL;

  for (let idx = 0; idx < nSpans; idx++) {
    const spanM = (avail * Math.max(0.05, spec.weights[idx])) / Math.max(0.05, wSum);
    const t0 = cursor / path.totalLen;
    const t1 = (cursor + spanM) / path.totalLen;
    const tm = (t0 + t1) / 2;
    const deckLow = Math.min(deckAt(t0), deckAt(t1));
    const deckMid = deckAt(tm);
    const spandrelTop = deckLow - 0.78;
    const wallH = Math.max(2.6, spandrelTop - footY);
    const spColor = spec.spandrelColor ? spec.spandrelColor(idx) : spec.stone;
    const sk = kitAt(path.atT(tm), spanM, W, wallH, rng);

    // Semicircular arch opening with guaranteed non-self-intersecting bounds
    const aw = Math.max(1.2, Math.min(spanM * (spec.archRatio?.(idx) ?? 0.82), Math.max(1.2, (wallH - 0.95) * 2)));
    const r = aw / 2;
    const ah = Math.max(0.45, Math.min(wallH - r - 0.45, wallH * (spec.springFrac?.(idx) ?? 0.3)));
    sk.arcade(0, 0, footY, spanM + 0.16, W, wallH, 1, aw, ah, spColor, 0, spec.spandrelSurf);
    const crestFill = Math.max(0, deckMid - 0.78 - spandrelTop);
    if (crestFill > 0.05) sk.box(0, 0, spandrelTop - 0.04, spanM * 0.9, W - 0.04, crestFill + 0.08, spColor, spec.spandrelSurf);

    // Sculpted radial travertine voussoir archivolts, crown keystones & optional epigraphic plaque
    const insc = spec.inscriptionSpan?.(idx);
    for (const sv of [-1, 1]) {
      const fv = sv * (W / 2 + 0.08);
      for (let vi = 0; vi < 7; vi++) {
        const ang = (0.14 + (0.72 * vi) / 6) * Math.PI;
        const isKey = vi === 3;
        const vh = isKey ? 0.68 : 0.44;
        const vc = isKey ? shade(spec.trim, 1.07) : shade(spec.trim, 0.97 + (vi % 2) * 0.05);
        const vy = Math.min(deckMid - 0.78 - vh, footY + ah + Math.sin(ang) * (r + 0.24) - vh * 0.5);
        sk.box(Math.cos(ang) * (r + 0.24), fv, vy, isKey ? 0.56 : 0.48, isKey ? 0.28 : 0.18, vh, vc, TG_SURF.travertineAshlar, undefined, 0, true);
      }
      if (insc) sk.box(0, sv * (W / 2 + 0.1), Math.min(deckMid - 1.22, footY + ah + r + 0.34), Math.min(spanM * 0.52, aw * 0.62), 0.16, 0.46, insc, TG_SURF.grandAshlar, undefined, 0, true);
    }
    out.push(...sk.out);
    cursor += spanM;

    if (idx < nPiers) {
      const tPier = (cursor + pierU / 2) / path.totalLen;
      const pDeck = deckAt(tPier);
      const pierH = Math.max(3.0, pDeck - 0.72 - footY);
      const pk = kitAt(path.atT(tPier), pierU, W, pierH, rng);
      const plinthH = Math.min(1.5, pierH * 0.18);
      const cutH = spec.floodArch ? Math.max(1.8, pierH * 0.36) : Math.max(1.8, pierH * 0.48);
      const cutSide = Math.min(W * 0.42, pierU * Math.SQRT1_2 * 0.96);
      const impY = footY + cutH + 0.05;

      pk.box(0, 0, footY, pierU + 0.9, W + 1.05, plinthH, shade(spec.stone, 0.88), TG_SURF.rusticAshlar);
      if (spec.floodArch) {
        // Tall vaulted flood-relief fornix seated cleanly ABOVE the impost wrap & starling hood (Pons Fabricius)
        const lowH = Math.max(1.4, impY - (footY + plinthH * 0.85));
        pk.box(0, 0, footY + plinthH * 0.85, pierU, W + 0.16, lowH, spec.stone, TG_SURF.grandAshlar);
        const upY = impY + 0.38;
        const upH = Math.max(2.6, pDeck - 0.72 - upY);
        const fAw = Math.max(1.2, Math.min(pierU * 0.54, (upH - 0.9) * 2, 3.1));
        const fAh = Math.max(0.55, Math.min(upH - fAw / 2 - 0.42, upH * 0.46));
        pk.arcade(0, 0, upY, pierU, W + 0.12, upH, 1, fAw, fAh, spec.stone, 0, TG_SURF.grandAshlar);
        for (const sv of [-1, 1]) {
          for (const su of [-1, 1]) pk.col(su * pierU * 0.38, sv * (W / 2 + 0.12), upY, 0.24, upH - 0.38, "tuscan", spec.trim, undefined, true);
          pk.box(0, sv * (W / 2 + 0.16), pDeck - 1.12, pierU + 0.3, 0.34, 0.38, shade(spec.trim, 1.04), TG_SURF.travertineAshlar, undefined, 0, true);
        }
      } else {
        pk.box(0, 0, footY + plinthH * 0.85, pierU, W + 0.16, pierH - plinthH * 0.85, spec.stone, TG_SURF.grandAshlar);
      }

      // 45° triangular upstream rostrum cutwater with pyramidal cap & mossy waterline shelf
      const capH = spec.floodArch ? Math.min(0.85, cutSide * 0.42) : Math.min(1.35, cutSide * 0.55);
      const cutShaftH = spec.floodArch ? Math.max(0.6, cutH - plinthH - capH) : cutH - plinthH;
      pk.box(0, -W / 2, footY, cutSide * 1.12, cutSide * 1.12, plinthH * 1.1, shade(spec.stone, 0.87), TG_SURF.rusticAshlar, undefined, Math.PI / 4);
      pk.frustum(0, -W / 2, footY + plinthH, cutSide * 1.02, cutSide * 1.02, cutShaftH, cutSide * 0.94, cutSide * 0.94, spec.stone, TG_SURF.grandAshlar, Math.PI / 4);
      pk.pyr(0, -W / 2, footY + plinthH + cutShaftH, cutSide * 1.04, cutSide * 1.04, capH, shade(spec.trim, 1.04), TG_SURF.travertineAshlar, Math.PI / 4);
      pk.mossCushions(0, -W / 2 - cutSide * 0.52, footY + plinthH + 0.08, cutSide * 0.65, 0.48, 3, 0.35);

      // Downstream semicircular drum buttress or stepped rectangular counterfort
      if (spec.downstreamRound) {
        const dr = Math.min(pierU * 0.44, 1.65);
        pk.cyl(0, W / 2, footY, dr * 1.08, plinthH, shade(spec.stone, 0.88), 14, dr * 1.04, TG_SURF.rusticAshlar);
        pk.cyl(0, W / 2, footY + plinthH, dr, cutShaftH, spec.stone, 14, dr * 0.94, TG_SURF.grandAshlar);
        pk.dome(0, W / 2, footY + plinthH + cutShaftH, dr * 0.96, Math.min(capH, dr * 0.48), shade(spec.trim, 1.04), 12, TG_SURF.travertineAshlar);
      } else {
        const bd = Math.min(1.35, W * 0.16);
        pk.box(0, W / 2 + bd * 0.45, footY, pierU * 0.82, bd, cutH, shade(spec.stone, 0.95), TG_SURF.grandAshlar);
        pk.frustum(0, W / 2 + bd * 0.4, footY + cutH, pierU * 0.86, bd * 1.05, 0.65, pierU * 0.6, bd * 0.35, shade(spec.trim, 1.03), TG_SURF.travertineAshlar);
      }
      pk.mossCushions(0, W / 2 + 0.62, footY + plinthH + 0.06, pierU * 0.45, 0.4, 2, 0.32);

      // Impost wrap, engaged classical columns flanking flood-relief niches (zero overlap!) & parapet pier sculptures
      pk.box(0, 0, impY, pierU + 0.46, W + 0.58, 0.38, shade(spec.trim, 1.05), TG_SURF.travertineAshlar);
      const colH = Math.max(1.2, pDeck - 1.08 - (impY + 0.38));
      if (spec.pierOrder && !spec.floodArch && colH > 1.3) {
        const colR = Math.min(0.24, pierU * 0.085, colH / 5.5);
        for (const sv of [-1, 1]) {
          if (spec.reliefNiche && pierU >= 2.2) {
            const nw = Math.min(1.12, pierU * 0.38);
            const nh = Math.min(2.1, colH * 0.68);
            const colOff = Math.min(pierU * 0.38, nw * 0.5 + colR * 1.25 + 0.14);
            for (const su of [-1, 1]) {
              pk.col(su * colOff, sv * (W / 2 + 0.14), impY + 0.38, colR, colH, spec.pierOrder, spec.trim, undefined, true);
            }
            pk.box(0, sv * (W / 2 + 0.08), impY + 0.55, nw + 0.22, 0.2, nh + 0.2, shade(spec.trim, 1.04), TG_SURF.travertineAshlar, undefined, 0, true);
            pk.box(0, sv * (W / 2 + 0.12), impY + 0.62, nw * 0.72, 0.14, nh * 0.82, shade(spec.stone, 0.72), undefined, undefined, 0, true);
            pk.box(0, sv * (W / 2 + 0.14), impY + 0.55 + nh + 0.2, nw + 0.38, 0.28, 0.2, shade(spec.trim, 1.06), TG_SURF.travertineAshlar, undefined, 0, true);
          } else {
            pk.col(0, sv * (W / 2 + 0.16), impY + 0.38, colR, colH, spec.pierOrder, spec.trim, undefined, true);
          }
        }
      }
      if (spec.pedestalMode && spec.pedestalMode !== "none") {
        for (const sv of [-1, 1]) {
          const pv = sv * (W / 2 - 0.18);
          if (spec.pedestalMode === "herm") {
            emitJanusHerm(pk, 0, pv, pDeck, spec.trim);
          } else {
            pk.box(0, pv, pDeck, 1.5, 1.24, 0.36, spec.trim, TG_SURF.travertineAshlar, undefined, 0, true);
            pk.box(0, pv, pDeck + 0.36, 1.22, 1.02, 1.48, TG_ROMAN_PALETTE.carraraMarble, TG_SURF.grandAshlar, undefined, 0, true);
            pk.box(0, pv, pDeck + 1.84, 1.44, 1.2, 0.24, shade(TG_ROMAN_PALETTE.carraraMarble, 1.03), undefined, undefined, 0, true);
            pk.statue(0, pv, pDeck + 2.08, 3.1, TG_ROMAN_PALETTE.carraraMarble, false, false);
            pk.box(0, pv + sv * 0.22, pDeck + 3.45, 0.6, 0.12, 0.85, TG_ROMAN_PALETTE.giltBronze, undefined, undefined, 0, true);
          }
        }
      }
      out.push(...pk.out);
      cursor += pierU;
    }
  }

  // Smooth cambered silex-basalt carriageway, overhanging cornice, crepidines curbs & stone/bronze parapets
  const steps = Math.max(14, Math.min(28, Math.round(path.totalLen / 4.2)));
  const curbW = Math.min(1.25, W * 0.16);
  for (let i = 0; i < steps; i++) {
    const tm = (i + 0.5) / steps;
    const segLen = path.totalLen / steps;
    const dy = deckAt(tm);
    const dk = kitAt(path.atT(tm), segLen, W, spec.parapetH + 1.2, rng);
    dk.box(0, 0, dy - 1.02, segLen + 0.18, W + 0.36, 0.24, shade(spec.stone, 0.88), TG_SURF.travertineAshlar);
    dk.box(0, 0, dy - 0.78, segLen + 0.2, W + 0.68, 0.34, shade(spec.trim, 1.05), TG_SURF.travertineAshlar);
    dk.box(0, 0, dy - 0.44, segLen + 0.18, W, 0.44, TG_ROMAN_PALETTE.silexBasalt, TG_SURF.travertineAshlar, TG_SURF.silexBasalt);
    for (const sv of [-1, 1]) {
      dk.box(0, sv * (W / 2 - curbW / 2 - 0.26), dy, segLen + 0.16, curbW, 0.22, spec.marbleCurbs ? TG_ROMAN_PALETTE.carraraMarble : shade(spec.trim, 1.02), TG_SURF.travertineAshlar, spec.marbleCurbs ? TG_SURF.marblePaving : TG_SURF.travertineAshlar, 0, true);
      const pv = sv * (W / 2 - 0.26);
      if (spec.bronzeRails) {
        dk.box(0, pv, dy, segLen + 0.16, 0.54, 0.42, spec.trim, TG_SURF.travertineAshlar);
        dk.box(0, pv, dy + 0.42 + spec.parapetH * 0.24, segLen + 0.14, 0.14, 0.14, TG_ROMAN_PALETTE.agedBronze, undefined, undefined, 0, true);
        dk.box(0, pv, dy + spec.parapetH - 0.14, segLen + 0.18, 0.38, 0.14, shade(spec.trim, 1.05), undefined, undefined, 0, true);
        if (i % 2 === 0) dk.box(0, pv, dy + 0.42, 0.36, 0.44, spec.parapetH - 0.56, spec.trim, TG_SURF.travertineAshlar, undefined, 0, true);
      } else {
        dk.box(0, pv, dy, segLen + 0.16, 0.52, spec.parapetH, spec.stone, TG_SURF.travertineAshlar);
        dk.box(0, pv, dy + spec.parapetH, segLen + 0.2, 0.66, 0.18, shade(spec.trim, 1.06), TG_SURF.travertineAshlar, undefined, 0, true);
      }
    }
    out.push(...dk.out);
  }
  return { path, W, footY, baseDeckY, deckAt, abutL, out };
}

// --- 1. Pons Sublicius (640 BC): Sacred ironless oak pile-trestle bridge & Pontifical gate-shrine --

function buildPonsSublicius(
  samples: LinearSample[],
  width: number,
  height: number,
  pal: Palette,
  rng: Rng,
  lm?: Landmark
): Solid[] {
  const path = buildBridgePath(samples);
  if (!path) return [];
  const W = Math.max(4.5, width || 7);
  const { footY, baseDeckY, deckAt } = computeElevations(path, height, 0.55);
  const oak = lm?.color ?? TG_ROMAN_PALETTE.agedOak;
  const darkOak = TG_ROMAN_PALETTE.darkTimber;
  const tufa = mix(TG_ROMAN_PALETTE.anisTufa, pal.stone, 0.25);
  const out: Solid[] = [];

  const abutL = Math.min(7.2, path.totalLen * 0.085);
  emitBankAbutments(out, path, abutL, W, footY, baseDeckY, tufa, TG_ROMAN_PALETTE.travertineWarm, TG_SURF.rusticAshlar, rng);

  // 7 ironless pegged oak pile-trestle bays (sublicae) + pointed upstream timber flood-fender dolphins
  const nBays = 7;
  const clearStart = abutL / path.totalLen;
  const clearSpanT = 1 - 2 * clearStart;
  const bayLen = (clearSpanT * path.totalLen) / nBays;
  for (let b = 1; b < nBays; b++) {
    const t = clearStart + (clearSpanT * b) / nBays;
    const dy = deckAt(t);
    const bentH = Math.max(2.6, dy - 0.58 - footY);
    const k = kitAt(path.atT(t), 1.4, W, bentH, rng);
    for (let pi = 0; pi < 4; pi++) {
      k.cyl(0, -W * 0.42 + (W * 0.84 * pi) / 3, footY, 0.34, bentH, shade(oak, 0.86 + (pi % 2) * 0.08), 8, 0.28, TG_SURF.timberGrain);
    }
    k.box(0, 0, footY + bentH * 0.34, 0.72, W + 0.65, 0.34, darkOak, TG_SURF.timberGrain);
    k.box(0, 0, footY + bentH * 0.68, 0.68, W + 0.55, 0.32, darkOak, TG_SURF.timberGrain);
    k.box(0, 0, dy - 0.74, 0.78, W + 1.05, 0.46, oak, TG_SURF.timberGrain);
    for (const su of [-1, 1]) {
      for (const sv of [-0.36, 0.36]) k.box(su * Math.min(1.5, bayLen * 0.16), sv * W, dy - 1.24, Math.min(2.2, bayLen * 0.24), 0.34, 0.52, darkOak, TG_SURF.timberGrain, undefined, 0, true);
    }
    const fenV = -W / 2 - 1.0;
    k.cyl(0, fenV - 0.4, footY, 0.3, bentH * 0.62, darkOak, 7, 0.22, TG_SURF.timberGrain);
    k.cyl(-0.44, fenV + 0.18, footY, 0.28, bentH * 0.68, oak, 7, 0.22, TG_SURF.timberGrain);
    k.cyl(0.44, fenV + 0.18, footY, 0.28, bentH * 0.68, oak, 7, 0.22, TG_SURF.timberGrain);
    k.box(0, fenV, footY + bentH * 0.52, 1.22, 0.98, 0.28, darkOak, TG_SURF.timberGrain, undefined, Math.PI / 4, true);
    k.mossCushions(0, fenV - 0.12, footY + bentH * 0.56, 0.72, 0.6, 3, 0.34);
    out.push(...k.out);
  }

  // Removable pegged oak stringers, plank deck (tabulatum), and mortised post-and-rail balustrade
  for (let i = 0; i < 18; i++) {
    const tm = (i + 0.5) / 18;
    const segLen = path.totalLen / 18;
    const dy = deckAt(tm);
    const k = kitAt(path.atT(tm), segLen, W, 2.2, rng);
    for (const frac of [-0.42, -0.15, 0.15, 0.42]) k.box(0, frac * W, dy - 0.46, segLen + 0.14, 0.34, 0.34, darkOak, TG_SURF.timberGrain);
    k.box(0, 0, dy - 0.16, segLen + 0.12, W, 0.2, shade(oak, 0.94 + (i % 2) * 0.08), TG_SURF.timberGrain, TG_SURF.timberGrain);
    for (const sv of [-1, 1]) {
      const rv = sv * (W / 2 - 0.22);
      k.box(0, rv, dy + 0.04, segLen + 0.12, 0.3, 0.24, darkOak, TG_SURF.timberGrain);
      k.box(0, rv, dy + 0.58, segLen + 0.14, 0.16, 0.14, oak, TG_SURF.timberGrain, undefined, 0, true);
      k.box(0, rv, dy + 1.02, segLen + 0.16, 0.24, 0.18, shade(oak, 1.06), TG_SURF.timberGrain, undefined, 0, true);
      k.box(0, rv, dy + 0.04, 0.26, 0.28, 1.24, darkOak, TG_SURF.timberGrain, undefined, 0, true);
    }
    out.push(...k.out);
  }

  // Forum Boarium Pontifical gate-shrine (sagging 6-swatch terracotta roof), Horatius Cocles statue & cypress bastion
  const gk = kitAt(path.atDist(abutL * 0.55), 3.6, W, 6.4, rng);
  for (const sv of [-1, 1]) {
    const gv = sv * (W / 2 - 0.08);
    gk.box(0, gv, footY, 1.5, 1.35, baseDeckY - footY, tufa, TG_SURF.rusticAshlar);
    gk.box(0, gv, baseDeckY, 1.35, 1.15, 1.25, tufa, TG_SURF.rusticAshlar);
    gk.box(0, gv, baseDeckY + 1.25, 0.55, 0.55, 3.2, darkOak, TG_SURF.timberGrain);
  }
  gk.box(0, 0, baseDeckY + 4.3, 1.45, W + 1.1, 0.45, oak, TG_SURF.timberGrain);
  gk.saggingGableRoof(0, 0, baseDeckY + 4.75, W + 1.4, 3.4, 1.85, {
    roofColor: TG_ROMAN_PALETTE.kilnTiles[2],
    gableWallColor: TG_ROMAN_PALETTE.limewashOchre,
    turn: Math.PI / 2,
    antefixes: true,
    segments: 3,
  });
  gk.box(1.3, -(W / 2 - 0.06), footY, 1.35, 1.3, baseDeckY - footY, tufa, TG_SURF.rusticAshlar);
  gk.statue(1.3, -(W / 2 - 0.06), baseDeckY, 2.35, TG_ROMAN_PALETTE.agedBronze, false, true);
  gk.box(-0.9, W / 2 + 0.35, footY, 1.5, 1.1, Math.max(1.2, baseDeckY - footY - 1.2), tufa, TG_SURF.rusticAshlar);
  gk.cypress(-0.9, W / 2 + 0.35, baseDeckY - 1.2, 7.8);
  out.push(...gk.out);

  const wk = kitAt(path.atDist(path.totalLen - abutL * 0.52), 2.6, W, 3.8, rng);
  for (const sv of [-1, 1]) {
    const wv = sv * (W / 2 - 0.05);
    wk.box(0, wv, footY, 1.5, 1.35, baseDeckY - footY, tufa, TG_SURF.rusticAshlar);
    wk.box(0, wv, baseDeckY, 1.4, 1.25, 2.1, tufa, TG_SURF.rusticAshlar);
    wk.pyr(0, wv, baseDeckY + 2.1, 1.55, 1.4, 0.65, TG_ROMAN_PALETTE.kilnTiles[3], TG_SURF.terracottaRoof);
  }
  out.push(...wk.out);
  return out;
}

// --- 2. Pons Aemilius / Ponte Rotto (179–142 BC): Rome's first stone bridge (6 arches) -------------

function buildPonsAemilius(samples: LinearSample[], width: number, height: number, pal: Palette, rng: Rng, lm?: Landmark): Solid[] {
  const stone = lm?.color ?? mix(TG_ROMAN_PALETTE.travertineWarm, pal.stone, 0.22);
  const trim = TG_ROMAN_PALETTE.travertine;
  const base = buildStoneBridgeBase(samples, width, height, rng, {
    minW: 6, defaultW: 9, humpH: 1.05, abutFrac: 0.08, abutCap: 8.2, pierFrac: 0.036, pierMin: 2.4, pierMax: 3.8,
    weights: [1, 1, 1, 1, 1, 1], stone, trim, spandrelSurf: TG_SURF.grandAshlar,
    archRatio: () => 0.84, springFrac: () => 0.34, pierOrder: "tuscan", reliefNiche: true, parapetH: 1.18,
  });
  if (!base) return [];
  for (const end of [0, 1]) {
    const k = kitAt(base.path.atDist(end === 0 ? base.abutL * 0.48 : base.path.totalLen - base.abutL * 0.48), 3.2, base.W, 5.2, rng);
    for (const sv of [-1, 1]) {
      const bv = sv * (base.W / 2 - 0.08);
      k.box(0, bv, base.footY, 2.45, 1.75, base.baseDeckY - base.footY, shade(stone, 0.94), TG_SURF.grandAshlar);
      k.quoinedWallBox(0, bv, base.baseDeckY, 2.2, 1.5, 2.45, { wallColor: stone, quoinColor: trim, surf: TG_SURF.grandAshlar, floors: 1 });
      k.box(0, bv, base.baseDeckY + 2.45, 2.42, 1.72, 0.28, shade(trim, 1.05), TG_SURF.travertineAshlar);
      if (end === 0) k.statue(0, bv, base.baseDeckY + 2.73, 2.55, TG_ROMAN_PALETTE.agedBronze, false, false);
      else k.pyr(0, bv, base.baseDeckY + 2.73, 1.7, 1.25, 0.72, trim, TG_SURF.travertineAshlar);
    }
    base.out.push(...k.out);
  }
  return base.out;
}

// --- 3. Pons Fabricius / Ponte dei Quattro Capi (62 BC): 2 colossal arches & central flood-fornix ---

function buildPonsFabricius(samples: LinearSample[], width: number, height: number, pal: Palette, rng: Rng, lm?: Landmark): Solid[] {
  const trav = lm?.color ?? mix(TG_ROMAN_PALETTE.travertine, pal.stone, 0.15);
  const brick = mix(TG_ROMAN_PALETTE.opusBrick, TG_ROMAN_PALETTE.anisTufa, 0.34);
  const base = buildStoneBridgeBase(samples, width, height, rng, {
    minW: 5, defaultW: 6, humpH: 1.45, abutFrac: 0.095, abutCap: 6.4, pierFrac: 0.11, pierMin: 4.6, pierMax: 7.0,
    weights: [1, 1], stone: trav, trim: shade(trav, 1.04), spandrelColor: () => brick, spandrelSurf: TG_SURF.opusTestaceum,
    archRatio: () => 0.85, springFrac: () => 0.18, inscriptionSpan: () => TG_ROMAN_PALETTE.carraraMarble,
    downstreamRound: true, floodArch: true, pedestalMode: "herm", parapetH: 1.22, bronzeRails: true,
  });
  if (!base) return [];
  for (const sPos of [base.abutL * 0.55, base.path.totalLen - base.abutL * 0.55]) {
    const k = kitAt(base.path.atDist(sPos), 2.2, base.W, 3.6, rng);
    for (const sv of [-1, 1]) emitJanusHerm(k, 0, sv * (base.W / 2 - 0.18), base.baseDeckY, trav);
    base.out.push(...k.out);
  }
  return base.out;
}

// --- 4. Pons Cestius / Pons Gratiani (46 BC / AD 370): Tripartite arch & marble dedication aediculae

function buildPonsCestius(samples: LinearSample[], width: number, height: number, pal: Palette, rng: Rng, lm?: Landmark): Solid[] {
  const stone = lm?.color ?? mix(TG_ROMAN_PALETTE.travertine, pal.stone, 0.2);
  const trim = shade(stone, 1.05);
  const base = buildStoneBridgeBase(samples, width, height, rng, {
    minW: 5.5, defaultW: 8, humpH: 1.15, abutFrac: 0.088, abutCap: 6.8, pierFrac: 0.062, pierMin: 3.2, pierMax: 4.8,
    weights: [0.27, 0.46, 0.27], stone, trim, spandrelColor: (i) => (i === 1 ? stone : shade(stone, 0.96)),
    spandrelSurf: TG_SURF.grandAshlar, archRatio: (i) => (i === 1 ? 0.85 : 0.78), springFrac: (i) => (i === 1 ? 0.24 : 0.34),
    pierOrder: "ionic", reliefNiche: true, parapetH: 1.24,
  });
  if (!base) return [];

  // Mid-span AD 370 Pons Gratiani marble dedication tablets (CIL VI.1175) inside pedimental parapet aediculae
  const midDeck = base.deckAt(0.5);
  const mk = kitAt(base.path.atT(0.5), 4.2, base.W, 3.8, rng);
  for (const sv of [-1, 1]) {
    const mv = sv * (base.W / 2 - 0.14);
    mk.box(0, mv, midDeck, 3.6, 0.78, 1.38, stone, TG_SURF.travertineAshlar);
    mk.box(0, mv, midDeck + 1.38, 3.1, 0.56, 1.55, TG_ROMAN_PALETTE.carraraMarble, TG_SURF.grandAshlar, undefined, 0, true);
    for (const su of [-1.42, 1.42]) mk.col(su, mv, midDeck + 1.38, 0.16, 1.55, "corinthian", trim, undefined, true);
    mk.gable(0, mv, midDeck + 2.93, 3.45, 0.82, 0.68, TG_ROMAN_PALETTE.kilnTiles[1], TG_SURF.terracottaRoof, TG_ROMAN_PALETTE.carraraMarble, 0, true);
    mk.cyl(0, mv, midDeck + 3.6, 0.12, 0.45, TG_ROMAN_PALETTE.giltBronze, 6, 0.03, undefined, undefined, true);
  }
  base.out.push(...mk.out);

  // Tiber Island votive bronze statues + grounded Transtiberim customs kiosk bastion with sagging terracotta roof
  const ek = kitAt(base.path.atDist(base.abutL * 0.52), 2.4, base.W, 4.0, rng);
  for (const sv of [-1, 1]) ek.statue(0, sv * (base.W / 2 - 0.18), base.baseDeckY, 2.5, TG_ROMAN_PALETTE.agedBronze, false, true);
  base.out.push(...ek.out);

  const wk = kitAt(base.path.atDist(base.path.totalLen - base.abutL * 0.52), 3.6, base.W, 4.8, rng);
  const kv = -(base.W / 2 - 0.12);
  wk.box(0, kv, base.footY, 3.2, 2.25, base.baseDeckY - base.footY, shade(stone, 0.93), TG_SURF.grandAshlar);
  wk.quoinedWallBox(0, kv, base.baseDeckY, 2.9, 1.95, 2.95, {
    wallColor: TG_ROMAN_PALETTE.limewashCream, quoinColor: trim, dadoColor: TG_ROMAN_PALETTE.pompeianOchre, floors: 1,
  });
  wk.saggingGableRoof(0, kv, base.baseDeckY + 2.95, 3.0, 2.05, 1.15, {
    roofColor: TG_ROMAN_PALETTE.kilnTiles[0], gableWallColor: TG_ROMAN_PALETTE.limewashCream, segments: 2, antefixes: true,
  });
  wk.box(0, base.W / 2 - 0.14, base.footY, 1.75, 1.45, base.baseDeckY - base.footY, shade(stone, 0.94), TG_SURF.grandAshlar);
  wk.box(0, base.W / 2 - 0.14, base.baseDeckY, 1.5, 1.2, 2.1, stone, TG_SURF.grandAshlar);
  wk.pyr(0, base.W / 2 - 0.14, base.baseDeckY + 2.1, 1.6, 1.3, 0.55, trim, TG_SURF.travertineAshlar);
  base.out.push(...wk.out);
  return base.out;
}

// --- 5. Pons Aelius / Ponte Sant'Angelo (AD 134): Hadrian's 5-arch triumphal Mausoleum approach ----

function buildPonsAelius(samples: LinearSample[], width: number, height: number, pal: Palette, rng: Rng, lm?: Landmark): Solid[] {
  const stone = lm?.color ?? mix(TG_ROMAN_PALETTE.travertine, pal.marble, 0.24);
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const base = buildStoneBridgeBase(samples, width, height, rng, {
    minW: 7.5, defaultW: 10, humpH: 1.35, abutFrac: 0.072, abutCap: 8.4, pierFrac: 0.04, pierMin: 2.9, pierMax: 4.6,
    weights: [0.15, 0.233, 0.234, 0.233, 0.15], stone, trim: marble, spandrelSurf: TG_SURF.grandAshlar,
    archRatio: (i) => (i >= 1 && i <= 3 ? 0.84 : 0.74), springFrac: (i) => (i >= 1 && i <= 3 ? 0.28 : 0.38),
    inscriptionSpan: (i) => (i === 2 ? marble : undefined),
    pierOrder: "corinthian", downstreamRound: true, reliefNiche: true, pedestalMode: "statue",
    parapetH: 1.28, bronzeRails: true, marbleCurbs: true,
  });
  if (!base) return [];

  // 4 paired Hadrianic triumphal bridgehead pylons on full-height bastions with gilt-bronze Victories & sentinel cypresses
  for (const end of [0, 1]) {
    const pk = kitAt(base.path.atDist(end === 0 ? base.abutL * 0.44 : base.path.totalLen - base.abutL * 0.44), 3.4, base.W, 7.2, rng);
    for (const sv of [-1, 1]) {
      const pv = sv * (base.W / 2 - 0.08);
      pk.box(0, pv, base.footY, 2.7, 2.15, base.baseDeckY - base.footY, shade(stone, 0.94), TG_SURF.grandAshlar);
      pk.quoinedWallBox(0, pv, base.baseDeckY, 2.35, 1.85, 3.4, { wallColor: marble, quoinColor: stone, surf: TG_SURF.grandAshlar, floors: 1 });
      for (const du of [-0.95, 0.95]) pk.col(du, pv + sv * 0.72, base.baseDeckY + 0.12, 0.18, 3.15, "corinthian", marble, undefined, true);
      pk.box(0, pv, base.baseDeckY + 3.4, 2.65, 2.15, 0.42, shade(marble, 1.04), TG_SURF.grandAshlar);
      pk.gable(0, pv, base.baseDeckY + 3.82, 2.55, 2.05, 0.72, TG_ROMAN_PALETTE.kilnTiles[0], TG_SURF.terracottaRoof, marble, 0, true);
      pk.statue(0, pv, base.baseDeckY + 4.46, 2.45, TG_ROMAN_PALETTE.giltBronze, false, false);
      if (end === 1) {
        const cv = sv * (base.W / 2 + 1.05);
        pk.box(0, cv, base.footY, 1.8, 1.4, Math.max(1.2, base.baseDeckY - base.footY - 1.4), stone, TG_SURF.grandAshlar);
        pk.cypress(0, cv, base.baseDeckY - 1.4, 8.8);
      }
    }
    base.out.push(...pk.out);
  }
  return base.out;
}

export const LINEAR_SHARD_L01: LinearMonumentBlueprint[] = [
  {
    meta: {
      id: "linear:rome:a4-pons-sublicius",
      title: "Pons Sublicius (The Wooden Bridge)",
      latinName: "Pons Sublicius",
      category: "linear",
      culture: "roman",
      eraSpan: [-640, 500],
      landmarkIds: ["a4-pons-sublicius"],
      dimensionsM: [110, 7, 9.5],
      materials: ["aged oak timber (ironless mortise-and-tenon)", "Grotta Oscura tufa abutments", "kiln terracotta shrine tiles"],
      tinyGladeDetails: [
        "7 battered timber pile-trestle bents (sublicae) with pegged oak cap-beams & knee-braces",
        "pointed upstream wooden flood-fender dolphins dressed with 3D bryophyte moss cushions",
        "removable pegged plank tabulatum & open timber post-and-rail balustrade",
        "Forum Boarium Pontifical gate-shrine with sagging 6-swatch terracotta roof & Horatius Cocles bronze statue",
      ],
      historicalSources: [
        "Livy, Ab Urbe Condita 1.33.6 & 2.10 (Ancus Marcius; Horatius Cocles defense)",
        "Dionysius of Halicarnassus, Roman Antiquities 3.45.2 & 5.24.1 (ironless timber joinery)",
        "Vitruvius, De Architectura 2.9.14–16 (water-pile timbers)",
        "Platner-Ashby, Topographical Dictionary of Ancient Rome, s.v. Pons Sublicius",
        "LTUR IV, s.v. Pons Sublicius (F. Coarelli); Lanciani FUR pl. 28, 34",
      ],
      districtTag: "Forum Boarium — Transtiberim",
      audit: {
        passed: true,
        auditedBy: "critic-c10",
        vertexCount: 16152,
        triangleCount: 7704,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Tucked east cypress bastion closer to abutment wingwall; verified ironless oak trestle bents, sagging terracotta Pontifical gate-shrine, Horatius statue, and Livy / Dionysius / LTUR citations.",
      },
    },
    linearKind: "bridge",
    landmarkIds: ["a4-pons-sublicius"],
    buildLinear: buildPonsSublicius,
  },
  {
    meta: {
      id: "linear:rome:a4-pons-aemilius",
      title: "Pons Aemilius (Ponte Rotto)",
      latinName: "Pons Aemilius",
      category: "linear",
      culture: "roman",
      eraSpan: [-179, 1598],
      landmarkIds: ["a4-pons-aemilius"],
      dimensionsM: [120, 9, 12],
      materials: ["Tivoli travertine ashlar", "Anio tufa masonry core", "silex basalt paving", "aged bronze statuary"],
      tinyGladeDetails: [
        "6 monumental Republican semicircular stone arches with radial travertine voussoir rings & proud keystones",
        "5 piers with 45° upstream triangular rostra cutwaters, pyramidal caps, and waterline moss cushions",
        "paired engaged Tuscan half-columns framing recessed arched flood-relief spandrel niches",
        "quoined Republican bridgehead bastions crowned with bronze censorial statues & climbing Hedera ivy",
      ],
      historicalSources: [
        "Livy, Ab Urbe Condita 40.51.4 (179 BC piers by M. Aemilius Lepidus & M. Fulvius Nobilior; 142 BC arches)",
        "Platner-Ashby, Topographical Dictionary of Ancient Rome, s.v. Pons Aemilius",
        "LTUR IV, s.v. Pons Aemilius (F. Coarelli); Claridge Rome, Pons Aemilius",
        "Lanciani FUR pl. 28",
      ],
      districtTag: "Forum Boarium — Transtiberim",
      audit: {
        passed: true,
        auditedBy: "critic-c10",
        vertexCount: 20498,
        triangleCount: 9926,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Resolved pier column/niche overlap with paired flanking Tuscan columns & molded lintel hood; clamped arch voussoirs below cornice; verified 6-arch Livy 40.51.4 geometry & rome.json provenance.",
      },
    },
    linearKind: "bridge",
    landmarkIds: ["a4-pons-aemilius"],
    buildLinear: buildPonsAemilius,
  },
  {
    meta: {
      id: "linear:rome:a4-pons-fabricius",
      title: "Pons Fabricius (Ponte dei Quattro Capi)",
      latinName: "Pons Fabricius",
      category: "linear",
      culture: "roman",
      eraSpan: [-62, 2026],
      landmarkIds: ["a4-pons-fabricius"],
      dimensionsM: [65.9, 6, 11.5],
      materials: ["Tivoli travertine ashlar", "peperino & opus testaceum brick spandrels", "Carrara marble herms", "silex basalt"],
      tinyGladeDetails: [
        "2 colossal semicircular Tiber arches contrasting warm brick spandrels against pale travertine archivolts",
        "monumental central pier pierced by unobstructed vaulted flood-relief fornix framed by paired Tuscan pilasters",
        "CIL VI.1305 L. Fabricius marble epigraphic band across both arch crowns",
        "Quattro Capi four-faced marble Janus herm pilasters, pierced bronze-and-stone balustrade & mossy cutwater",
      ],
      historicalSources: [
        "CIL VI.1305 = ILS 5892 (L. Fabricius, curator viarum, 62 BC); Cassius Dio 37.45.3",
        "Platner-Ashby, Topographical Dictionary of Ancient Rome, s.v. Pons Fabricius",
        "LTUR IV, s.v. Pons Fabricius (F. Coarelli); Claridge Rome, Tiber Island",
        "Lanciani FUR pl. 28",
      ],
      districtTag: "Campus Martius — Insula Tiberina",
      audit: {
        passed: true,
        auditedBy: "critic-c10",
        vertexCount: 12036,
        triangleCount: 5811,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Fixed central pier impost/starling obstruction so the vaulted flood-relief fornix sits cleanly above the cutwater hood & impost cornice; verified Quattro Capi Janus herms & CIL VI.1305 accuracy.",
      },
    },
    linearKind: "bridge",
    landmarkIds: ["a4-pons-fabricius"],
    buildLinear: buildPonsFabricius,
  },
  {
    meta: {
      id: "linear:rome:a4-pons-cestius",
      title: "Pons Cestius (Ponte Cestio)",
      latinName: "Pons Cestius / Pons Gratiani",
      category: "linear",
      culture: "roman",
      eraSpan: [-46, 2026],
      landmarkIds: ["a4-pons-cestius"],
      dimensionsM: [81.2, 8, 11],
      materials: ["Tivoli travertine spolia ashlar", "Carrara marble tablets", "silex basalt", "limewash & kiln terracotta"],
      tinyGladeDetails: [
        "tripartite Roman arch profile with broad soaring central arch flanked by two narrower side spans",
        "2 cutwater piers with paired engaged Ionic half-columns framing blind relief niches & mossy starling hoods",
        "mid-span AD 370 Pons Gratiani marble dedication tablets (CIL VI.1175) inside pedimental parapet aediculae",
        "cozy quoined Transtiberim customs kiosk with sagging terracotta roof & Tiber Island bronze votive statues",
      ],
      historicalSources: [
        "CIL VI.1175 = ILS 771 (AD 370 rebuild by Valentinian, Valens & Gratian)",
        "Platner-Ashby, Topographical Dictionary of Ancient Rome, s.v. Pons Cestius",
        "LTUR IV, s.v. Pons Cestius (F. Coarelli); Claridge Rome, Pons Cestius",
        "Lanciani FUR pl. 28",
      ],
      districtTag: "Insula Tiberina — Transtiberim",
      audit: {
        passed: true,
        auditedBy: "critic-c10",
        vertexCount: 14586,
        triangleCount: 6966,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Cleared Ionic pier column/niche overlap with paired flanking columns & clamped arch voussoirs; verified Pons Gratiani CIL VI.1175 aediculae, sagging-roof customs kiosk, and rome.json dims.",
      },
    },
    linearKind: "bridge",
    landmarkIds: ["a4-pons-cestius"],
    buildLinear: buildPonsCestius,
  },
  {
    meta: {
      id: "linear:rome:a4-pons-aelius",
      title: "Pons Aelius (Ponte Sant'Angelo)",
      latinName: "Pons Aelius",
      category: "linear",
      culture: "roman",
      eraSpan: [134, 2026],
      landmarkIds: ["a4-pons-aelius"],
      dimensionsM: [125.4, 10, 14],
      materials: ["Tivoli travertine ashlar", "Carrara marble sculpture & curbing", "gilt bronze", "silex basalt"],
      tinyGladeDetails: [
        "graduated Hadrianic 5-arch ceremonial rhythm (3 great Tiber arches + 2 bank approach arches)",
        "4 paired Corinthian-columned cutwater piers with semicircular downstream buttresses & bryophyte moss cushions",
        "8 heroic Carrara marble pier statues on tiered marble pedestals along pierced bronze-and-marble balustrades",
        "4 paired Hadrianic triumphal bridgehead pylons crowned by gilt-bronze Victories & sentinel Mausoleum cypresses",
      ],
      historicalSources: [
        "Historia Augusta, Vita Hadriani 19.11 (AD 134 Hadrianic approach to Mausoleum)",
        "CIL VI.973 = ILS 319; Cassius Dio, Roman History 69.23.1",
        "Platner-Ashby, Topographical Dictionary of Ancient Rome, s.v. Pons Aelius",
        "LTUR IV, s.v. Pons Aelius (F. Coarelli); Claridge Rome, Pons Aelius",
        "Lanciani FUR pl. 14",
      ],
      districtTag: "Campus Martius — Ager Vaticanus",
      audit: {
        passed: true,
        auditedBy: "critic-c10",
        vertexCount: 26558,
        triangleCount: 12545,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Upgraded piers to paired flanking Corinthian columns around spandrel niches with clamped voussoirs; verified graduated 5-arch Hadrianic rhythm, 8 marble pier statues, 4 triumphal pylons & CIL VI.973.",
      },
    },
    linearKind: "bridge",
    landmarkIds: ["a4-pons-aelius"],
    buildLinear: buildPonsAelius,
  },
];
