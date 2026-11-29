// Tiny Glade Roman Urban Vernacular Shard v16: Renaissance & Baroque Roman Palazzo
// Rusticated Tivoli travertine ground arcade & Tuscan-framed carriage portal, warm Roman ochre stucco
// piano nobile with alternating triangular/segmental pediments & Baroque balcony, Michelangelo-style
// bracketed cornicione, open 4-wing courtyard cortile with cloister & fountain, 6-swatch kiln roofs,
// brick comignoli chimneys, and sunlit open rooftop altana belvedere loggia.

import {
  makeFacadeSurf,
  TG_ROMAN_PALETTE,
  TG_SURF,
  TgCityKit,
} from "@/art-db/kit/tgCityKit";
import type { VernacularBlueprint, VernacularBuildCtx } from "@/art-db/types";
import { FACADE, mix, shade, type Solid, type Surface } from "@/worlds/cities/engine/solids";

const ROMAN_OCHRE_STUCCO = ["#e2b97a", "#d9a066", "#e4c38e", "#dfb176", "#d49861"] as const;
const BAROQUE_SIENNA_STUCCO = ["#d69a68", "#cf8758", "#d9a066", "#c97a4f", "#e2b97a"] as const;
const SHUTTER_TONES = ["#5b6d50", "#654e37", "#4f6249"] as const;
const AWNING_TONES = [TG_ROMAN_PALETTE.awningLinen, TG_ROMAN_PALETTE.awningSaffron, TG_ROMAN_PALETTE.awningMadder] as const;
const ANTIQUE_GLASS = "#35303d";

interface PalazzoResult {
  solids: Solid[];
  chimneys: [number, number, number][];
}

interface CourtyardMetrics {
  bodyW: number;
  bodyD: number;
  wingU: number;
  wingD: number;
  hasCortile: boolean;
}

/** Safe semicircular arch sizing guaranteeing positive piers and spandrel headroom. */
function safeArchMetrics(spanW: number, nBays: number, tierH: number, openFrac = 0.64, springFrac = 0.52) {
  const safeN = Math.max(1, Math.round(nBays));
  const bayW = Math.max(0.9, spanW / safeN);
  const aw = Math.max(0.42, Math.min(bayW * openFrac, Math.max(0.45, (tierH - 0.58) * 1.12)));
  const ah = Math.max(0.38, Math.min(tierH * springFrac, tierH - aw / 2 - 0.36));
  return { aw, ah, bayW };
}

/** Emits a solid horizontal slab or 4 courtyard-framing perimeter wing bands so the cortile stays open. */
function addPerimeterBand(
  k: TgCityKit,
  cm: CourtyardMetrics,
  outerW: number,
  outerD: number,
  baseY: number,
  h: number,
  color: string,
  surf?: Surface,
  top?: Surface,
  detail = false
): void {
  if (!cm.hasCortile) {
    k.box(0, 0, baseY, outerW, outerD, h, color, surf, top, 0, detail);
    return;
  }
  const bandD = Math.min(outerD * 0.48, cm.wingD + Math.max(0, (outerD - cm.bodyD) * 0.5) + 0.14);
  const bandU = Math.min(outerW * 0.48, cm.wingU + Math.max(0, (outerW - cm.bodyW) * 0.5) + 0.14);
  for (const sv of [-1, 1] as const) {
    k.box(0, sv * (outerD / 2 - bandD / 2), baseY, outerW, bandD, h, color, surf, top, 0, detail);
  }
  const midD = Math.max(0.4, outerD - bandD * 2);
  for (const su of [-1, 1] as const) {
    k.box(su * (outerW / 2 - bandU / 2), 0, baseY, bandU, midD, h, color, surf, top, 0, detail);
  }
}

/** Alternating long-and-short travertine corner quoins (*bugnato d'angolo*), strictly inside lot. */
function addCornerQuoins(
  k: TgCityKit,
  bodyW: number,
  bodyD: number,
  baseY: number,
  height: number,
  quoinC: string,
  maxOutU: number,
  maxOutV: number,
  heavy: boolean
): void {
  if (height < 2.2) return;
  const courseH = heavy ? 0.62 : 0.54;
  const nCourses = Math.max(2, Math.min(20, Math.floor((height - 0.16) / courseH)));
  const projU = Math.min(heavy ? 0.08 : 0.05, maxOutU * 0.35);
  const projV = Math.min(heavy ? 0.08 : 0.05, maxOutV * 0.35);
  const surf = heavy ? TG_SURF.rusticAshlar : TG_SURF.travertineAshlar;
  for (const su of [-1, 1] as const) {
    for (const sv of [-1, 1] as const) {
      for (let i = 0; i < nCourses; i++) {
        const longU = i % 2 === 0;
        const qw = longU ? (heavy ? 0.6 : 0.46) : heavy ? 0.34 : 0.28;
        const qd = longU ? (heavy ? 0.34 : 0.28) : heavy ? 0.6 : 0.46;
        const qc = shade(quoinC, 0.94 + ((i * 5 + su + sv + 8) % 5) * 0.022);
        k.box(su * (bodyW / 2 - qw / 2 + projU), sv * (bodyD / 2 - qd / 2 + projV), baseY + 0.08 + i * courseH, qw, qd, courseH - 0.05, qc, surf, undefined, 0, true);
      }
    }
  }
}

/** Axially aligned piano nobile pedimented windows (*timpani alternati*) & upper storeys on the street front. */
function addStreetFenestration(
  k: TgCityKit,
  opts: {
    bodyW: number; bodyD: number; fv: number; pianoNobileY: number; pnH: number;
    upperFloors: number; upperFloorH: number; nBays: number; portalIdx: number;
    hasBalcony: boolean; travertineC: string; baroque: boolean; insetV: number;
  }
): void {
  const { bodyW, bodyD, fv, pianoNobileY, pnH, upperFloors, upperFloorH, portalIdx, hasBalcony, travertineC, baroque, insetV } = opts;
  const safeBays = Math.max(1, opts.nBays);
  const bayW = bodyW / safeBays;
  const winW = Math.max(0.68, Math.min(1.14, bayW * 0.38));
  const pnWinH = Math.max(1.25, Math.min(1.95, pnH * 0.52));
  const faceV = fv * (bodyD / 2);
  const outProj = Math.min(0.18, insetV * 0.34);
  const pedD = Math.min(0.24, insetV * 0.42);
  const pedH = Math.min(0.4, pnH * 0.115);
  const shutterC = k.rng.pick(SHUTTER_TONES);

  for (let i = 0; i < safeBays; i++) {
    const bu = -bodyW / 2 + bayW * (i + 0.5);
    const sillY = pianoNobileY + Math.min(0.76, pnH * 0.2);
    const isPortalAxis = hasBalcony && i === portalIdx;
    const frameH = isPortalAxis ? pnWinH + 0.16 : pnWinH;
    const frameY = isPortalAxis ? sillY - 0.1 : sillY;

    // Molded sill, travertine window surround (*mostra*), and recessed antique slate pane
    k.box(bu, faceV + fv * (outProj * 0.55), sillY - 0.14, winW + 0.34, outProj * 1.1, 0.14, shade(travertineC, 1.03), TG_SURF.travertineAshlar, undefined, 0, true);
    k.box(bu, faceV + fv * (outProj * 0.26), frameY, winW + 0.22, outProj * 0.54, frameH + 0.14, travertineC, TG_SURF.travertineAshlar, undefined, 0, true);
    k.box(bu, faceV + fv * (outProj * 0.45), frameY + 0.04, winW * 0.82, 0.06, frameH * 0.92, ANTIQUE_GLASS, undefined, undefined, 0, true);

    // Louvered Roman shutters (*persiane*) flanking non-balcony bays
    if (!isPortalAxis && bayW >= 2.35) {
      const shW = Math.min(0.3, (bayW - winW - 0.6) * 0.34);
      if (shW >= 0.15) {
        for (const side of [-1, 1] as const) {
          k.box(bu + side * (winW / 2 + 0.13 + shW / 2), faceV + fv * (outProj * 0.42), frameY + 0.06, shW, 0.06, frameH * 0.9, shutterC, TG_SURF.timberGrain, undefined, 0, true);
        }
      }
    }

    // Alternating triangular (`gable`) & curved segmental (`vault`) travertine pediments facing outward
    const pedY = frameY + frameH + 0.12;
    const pedW = Math.min(bayW - 0.42, winW + 0.42);
    k.box(bu, faceV + fv * (pedD * 0.5), pedY, pedW, pedD, 0.11, shade(travertineC, 1.04), TG_SURF.travertineAshlar, undefined, 0, true);
    if (isPortalAxis || i % 2 === 0) {
      k.gable(bu, faceV + fv * (pedD * 0.48), pedY + 0.1, pedD * 0.9, pedW * 0.94, pedH, shade(travertineC, 1.02), TG_SURF.travertineAshlar, shade(travertineC, 0.96), Math.PI / 2, true);
    } else {
      k.vault(bu, faceV + fv * (pedD * 0.48), pedY + 0.08, pedD * 0.88, pedW * 0.92, pedH * 0.84, shade(travertineC, 1.01), Math.PI / 2, TG_SURF.travertineAshlar, 8, true);
    }

    // Baroque engaged travertine pilasters between piano nobile bays
    if (baroque && i < safeBays - 1 && bayW >= 2.55) {
      const pu = bu + bayW * 0.5;
      k.box(pu, faceV + fv * (outProj * 0.35), pianoNobileY + 0.12, 0.24, outProj * 0.72, pnH - 0.24, shade(travertineC, 0.98), TG_SURF.travertineAshlar, undefined, 0, true);
      k.box(pu, faceV + fv * (outProj * 0.48), pianoNobileY + pnH - 0.28, 0.36, outProj * 0.92, 0.2, shade(travertineC, 1.05), undefined, undefined, 0, true);
    }

    // Upper storeys (*piano secondo* & attic mezzanine)
    for (let fl = 0; fl < upperFloors; fl++) {
      const flY = pianoNobileY + pnH + fl * upperFloorH;
      const isAttic = fl === upperFloors - 1 && upperFloors >= 2;
      const uWinH = isAttic ? Math.max(0.82, upperFloorH * 0.42) : Math.max(1.16, upperFloorH * 0.54);
      const uWinW = isAttic ? winW * 0.86 : winW * 0.94;
      const uSillY = flY + (isAttic ? upperFloorH * 0.28 : upperFloorH * 0.22);
      k.box(bu, faceV + fv * (outProj * 0.24), uSillY, uWinW + 0.2, outProj * 0.48, uWinH + 0.1, travertineC, TG_SURF.travertineAshlar, undefined, 0, true);
      k.box(bu, faceV + fv * (outProj * 0.42), uSillY + 0.04, uWinW * 0.8, 0.05, uWinH * 0.9, ANTIQUE_GLASS, undefined, undefined, 0, true);
      k.box(bu, faceV + fv * (outProj * 0.45), uSillY + uWinH + 0.08, uWinW + 0.3, outProj * 0.84, 0.13, shade(travertineC, 1.03), TG_SURF.travertineAshlar, undefined, 0, true);
    }
  }
}

/** Michelangelo-inspired bold bracketed travertine *cornicione a mensole*, keeping courtyard open. */
function addBracketedCornicione(
  k: TgCityKit,
  cm: CourtyardMetrics,
  lotW: number,
  lotD: number,
  topY: number,
  insetU: number,
  insetV: number,
  travertineC: string,
  terrace: boolean
): number {
  const friezeH = 0.34;
  const modH = 0.26;
  const coronaH = 0.28;
  const sideOverU = terrace ? Math.min(0.16, insetU * 0.72) : Math.min(0.46, insetU * 0.86);
  const frontOverV = Math.min(0.48, insetV * 0.86);

  // Architrave & sculpted frieze band around perimeter wings
  addPerimeterBand(k, cm, Math.min(lotW - 0.08, cm.bodyW + sideOverU * 0.45), Math.min(lotD - 0.08, cm.bodyD + frontOverV * 0.45), topY, friezeH, shade(travertineC, 0.95), TG_SURF.travertineAshlar);

  // Sculpted travertine modillion brackets (*mensole*) along front, rear & freestanding side eaves
  const nModU = Math.max(4, Math.min(20, Math.round(cm.bodyW / 1.05)));
  const modProjV = Math.min(0.36, frontOverV * 0.82);
  for (let i = 0; i < nModU; i++) {
    const mu = -cm.bodyW / 2 + 0.45 + ((cm.bodyW - 0.9) * i) / Math.max(1, nModU - 1);
    for (const sv of [-1, 1] as const) {
      k.box(mu, sv * (cm.bodyD / 2 + modProjV * 0.46), topY + friezeH - 0.04, 0.2, modProjV, modH, shade(travertineC, 0.91), TG_SURF.travertineAshlar, undefined, 0, true);
    }
  }
  if (!terrace && sideOverU >= 0.2) {
    const nModV = Math.max(3, Math.min(16, Math.round(cm.bodyD / 1.15)));
    const modProjU = Math.min(0.32, sideOverU * 0.8);
    for (let i = 0; i < nModV; i++) {
      const mv = -cm.bodyD / 2 + 0.55 + ((cm.bodyD - 1.1) * i) / Math.max(1, nModV - 1);
      for (const su of [-1, 1] as const) {
        k.box(su * (cm.bodyW / 2 + modProjU * 0.46), mv, topY + friezeH - 0.04, modProjU, 0.2, modH, shade(travertineC, 0.91), TG_SURF.travertineAshlar, undefined, 0, true);
      }
    }
  }

  // Wide overhanging crowning corona slab (*cornicione*), open over cortile
  addPerimeterBand(k, cm, Math.min(lotW - 0.04, cm.bodyW + sideOverU * 2), Math.min(lotD - 0.04, cm.bodyD + frontOverV * 2), topY + friezeH + modH - 0.04, coronaH, shade(travertineC, 1.05), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  return topY + friezeH + modH + coronaH - 0.04;
}

/** Sunlit open rooftop Roman *altana* belvedere loggia (after Palazzo Altemps & Palazzo Borghese). */
function addRooftopAltana(
  k: TgCityKit,
  opts: {
    centerU: number; centerV: number; fv: number; roofBaseY: number; ridgeClearH: number;
    altW: number; altD: number; stuccoC: string; travertineC: string; roofC: string; baroqueFinials: boolean;
  }
): void {
  const { centerU, centerV, fv, roofBaseY, ridgeClearH, altW, altD, stuccoC, travertineC, roofC, baroqueFinials } = opts;
  const podiumH = Math.max(0.55, ridgeClearH + 0.16);
  const deckY = roofBaseY + podiumH;
  const loggiaH = Math.max(2.35, Math.min(3.05, 2.25 + altW * 0.075));
  const nBays = altW >= 7.6 ? 3 : altW >= 4.4 ? 2 : 1;
  const parapetH = 0.78;
  const wallT = 0.34;

  // Solid belvedere drum rising cleanly through the tiled roof ridge + molded terrace floor
  k.box(centerU, centerV, roofBaseY, altW, altD, podiumH, stuccoC, makeFacadeSurf(FACADE.temple, 3.0, roofBaseY, 3.0, false), TG_SURF.brickHerringbone);
  k.box(centerU, centerV, deckY - 0.12, altW + 0.26, altD + 0.26, 0.16, shade(travertineC, 1.04), TG_SURF.travertineAshlar, TG_SURF.brickHerringbone);

  // Open arched travertine loggia walls on all four sides with low balustrade parapet
  const frontArc = safeArchMetrics(altW, nBays, loggiaH, 0.72, 0.5);
  for (const sv of [-1, 1] as const) {
    const av = centerV + sv * (altD / 2 - wallT / 2);
    k.arcade(centerU, av, deckY, altW, wallT, loggiaH, nBays, frontArc.aw, frontArc.ah, travertineC, 0, TG_SURF.travertineAshlar);
    k.box(centerU, av, deckY, altW - 0.12, wallT * 0.72, parapetH, shade(travertineC, 0.96), TG_SURF.travertineAshlar, undefined, 0, true);
  }
  const sideSpan = Math.max(1.2, altD - wallT * 1.8);
  const sideArc = safeArchMetrics(sideSpan, 1, loggiaH, 0.7, 0.5);
  for (const su of [-1, 1] as const) {
    const au = centerU + su * (altW / 2 - wallT / 2);
    k.arcade(au, centerV, deckY, sideSpan, wallT, loggiaH, 1, sideArc.aw, sideArc.ah, travertineC, Math.PI / 2, TG_SURF.travertineAshlar);
    k.box(au, centerV, deckY, wallT * 0.72, Math.max(0.9, altD - wallT * 2), parapetH, shade(travertineC, 0.96), TG_SURF.travertineAshlar, undefined, 0, true);
  }

  // Slender Ionic Carrara marble columns framing the open arcade bays
  const colR = Math.min(0.15, altW * 0.024);
  for (let i = 0; i <= nBays; i++) {
    const cu = centerU - altW / 2 + 0.16 + ((altW - 0.32) * i) / Math.max(1, nBays);
    for (const sv of [-1, 1] as const) {
      k.col(cu, centerV + sv * (altD / 2 - wallT * 0.35), deckY + 0.04, colR, loggiaH - 0.22, "ionic", TG_ROMAN_PALETTE.carraraMarble, undefined, true);
    }
  }

  // Crowning entablature & sagging 6-swatch kiln terracotta roof over the altana
  const entY = deckY + loggiaH;
  const altRoofH = Math.max(0.62, Math.min(1.3, altD * 0.31));
  k.box(centerU, centerV, entY, altW + 0.34, altD + 0.34, 0.26, shade(travertineC, 1.04), TG_SURF.travertineAshlar);
  k.saggingGableRoof(centerU, centerV, entY + 0.24, altW + 0.04, altD + 0.04, altRoofH, {
    roofColor: roofC, gableWallColor: travertineC, turn: 0, sagAmount: 0.09, eaveOverhang: 0.22, segments: nBays >= 3 ? 3 : 2, antefixes: false,
  });

  // Baroque ridge-end obelisk acroteria (clear of eaves), deck terracotta planters, moss & climbing ivy
  if (baroqueFinials) {
    const ridgeTopY = entY + 0.24 + altRoofH - 0.04;
    for (const su of [-1, 1] as const) {
      const fu = centerU + su * (altW / 2 - 0.12);
      k.box(fu, centerV, ridgeTopY, 0.28, 0.28, 0.24, travertineC, undefined, undefined, 0, true);
      k.pyr(fu, centerV, ridgeTopY + 0.24, 0.2, 0.2, 0.46, shade(travertineC, 1.06), undefined, 0, true);
    }
  }
  const plantInU = Math.min(0.58, altW * 0.24);
  const plantInV = Math.min(0.62, altD * 0.3);
  for (const sv of [-1, 1] as const) {
    const pu = centerU + (altW / 2 - plantInU);
    const pv = centerV + sv * (altD / 2 - plantInV);
    k.cyl(pu, pv, deckY + 0.04, 0.19, 0.34, TG_ROMAN_PALETTE.opusBrick, 8, 0.24, undefined, undefined, true);
    k.dome(pu, pv, deckY + 0.36, 0.24, 0.26, TG_ROMAN_PALETTE.mossCrown, 7, TG_SURF.shrubFoliage, true);
  }
  k.mossCushions(centerU - altW * 0.24, centerV - fv * (altD * 0.26), deckY + 0.06, 0.45, 0.32, 3, 0.18);
  k.climbingIvy(centerU - altW / 2 + 0.22, centerV - fv * (altD / 2 - 0.22), deckY + 0.1, loggiaH * 0.86, fv > 0 ? -Math.PI * 0.5 : Math.PI * 0.5);
}

/** Traditional Roman brick chimneys (*comignoli a cappuccio*) emitting world-space smoke tops. */
function addRomanChimneys(
  k: TgCityKit,
  specs: Array<{ u: number; v: number; baseY: number; h: number }>,
  roofC: string
): [number, number, number][] {
  const tops: [number, number, number][] = [];
  for (const sp of specs) {
    const stackH = Math.max(1.2, sp.h);
    k.box(sp.u, sp.v, sp.baseY, 0.64, 0.64, stackH, TG_ROMAN_PALETTE.opusBrick, TG_SURF.opusTestaceum, undefined, 0, true);
    k.box(sp.u, sp.v, sp.baseY + stackH - 0.08, 0.78, 0.78, 0.12, TG_ROMAN_PALETTE.travertineWarm, undefined, undefined, 0, true);
    for (const su of [-0.24, 0.24]) {
      k.box(sp.u + su, sp.v, sp.baseY + stackH + 0.04, 0.12, 0.5, 0.34, TG_ROMAN_PALETTE.opusBrickDark, undefined, undefined, 0, true);
    }
    k.gable(sp.u, sp.v, sp.baseY + stackH + 0.36, 0.84, 0.74, 0.24, roofC, TG_SURF.terracottaRoof, TG_ROMAN_PALETTE.opusBrick, 0, true);
    const [wx, wz] = k.at(sp.u, sp.v);
    tops.push([wx, sp.baseY + stackH + 0.56, wz]);
  }
  return tops;
}

/** Shared core builder for both grand courtyard Palazzi and street-front Roman Palazzetti. */
function buildRomanPalazzo(ctx: VernacularBuildCtx, mode: "palazzo" | "palazzetto"): PalazzoResult {
  const floors = Math.max(2, Math.min(6, Math.round(ctx.floors || 4)));
  const floorH = Math.max(2.9, Math.min(4.2, ctx.floorH || 3.4));
  const k = new TgCityKit({ c: ctx.c, L: ctx.w, W: ctx.d, H: floors * floorH, rot: ctx.rot, y: ctx.y }, ctx.rng);

  const fv = -Math.sin(ctx.rot) * ctx.front[0] + Math.cos(ctx.rot) * ctx.front[1] >= 0 ? 1 : -1;
  const y = ctx.y;
  const w = Math.max(4.0, ctx.w);
  const d = Math.max(4.0, ctx.d);
  const isBaroque = ctx.culture === "early_modern" || ctx.wealth >= 0.68;

  // Envelope insets keeping projecting cornices, portals, balconies & eaves strictly inside [-w/2, +w/2] x [-d/2, +d/2]
  const insetU = ctx.terrace ? Math.min(0.24, w * 0.03) : Math.min(0.56, w * 0.055);
  const insetV = Math.min(0.58, d * 0.055);
  const bodyW = Math.max(2.6, w - insetU * 2);
  const bodyD = Math.max(2.6, d - insetV * 2);

  // Warm Roman ochre / Baroque sienna stucco + Tivoli travertine + 6-swatch kiln tile
  const baseStucco = mode === "palazzo" ? k.rng.pick(ROMAN_OCHRE_STUCCO) : k.rng.pick(BAROQUE_SIENNA_STUCCO);
  const stuccoC = mix(baseStucco, ctx.wallColor, 0.22);
  const travertineC = mode === "palazzo" ? TG_ROMAN_PALETTE.travertine : TG_ROMAN_PALETTE.travertineWarm;
  const roofC = mix(k.pickKilnTile(), ctx.roofColor, 0.25);

  // Classical Roman vertical diminution: tall rusticated ground storey > lofty piano nobile > upper storeys
  const gfH = Math.min(4.4, Math.max(3.4, floorH * (mode === "palazzo" ? 1.18 : 1.08)));
  const pnH = Math.min(4.1, Math.max(3.15, floorH * (mode === "palazzo" ? 1.12 : 1.04)));
  const upperFloors = Math.max(0, floors - 2);
  const upperFloorH = Math.max(2.65, floorH * 0.88);
  const upperTotalH = pnH + upperFloors * upperFloorH;
  const pianoNobileY = y + gfH;
  const wallTopY = pianoNobileY + upperTotalH;

  // Open Renaissance *cortile* on wider/deeper palazzi
  const hasCortile = mode === "palazzo" && bodyW >= 11.2 && bodyD >= 11.2;
  const wingD = hasCortile ? Math.max(3.0, Math.min(4.35, bodyD * 0.29)) : bodyD;
  const wingU = hasCortile ? Math.max(2.8, Math.min(4.15, bodyW * 0.25)) : bodyW;
  const cm: CourtyardMetrics = { bodyW, bodyD, wingU, wingD, hasCortile };

  const rawBays = Math.max(1, Math.min(7, Math.round(bodyW / 3.25)));
  const nBays = mode === "palazzo" && rawBays >= 3 && rawBays % 2 === 0 ? Math.min(7, rawBays + 1) : rawBays;
  const portalIdx = Math.floor(nBays / 2);

  const frontFaceV = fv * (bodyD / 2);
  const arcDepth = Math.min(1.05, Math.max(0.55, wingD * 0.26));
  const socleH = 0.54;

  // --- 1. Grounded Tivoli Travertine Plinth (*Zoccolo*), open over cortile ---
  addPerimeterBand(k, cm, Math.min(w - 0.06, bodyW + Math.min(0.24, insetU * 0.7)), Math.min(d - 0.06, bodyD + Math.min(0.24, insetV * 0.7)), y, socleH, shade(travertineC, 0.92), TG_SURF.rusticAshlar);

  // --- 2. Rusticated Travertine Ground Storey & Street Arcade ---
  const streetArc = safeArchMetrics(bodyW, nBays, gfH, 0.62, 0.52);
  k.arcade(0, fv * (bodyD / 2 - arcDepth / 2), y, bodyW, arcDepth, gfH, nBays, streetArc.aw, streetArc.ah, travertineC, 0, TG_SURF.rusticAshlar);

  const backCoreD = Math.max(0.8, wingD - arcDepth);
  if (hasCortile) {
    k.box(0, fv * (bodyD / 2 - arcDepth - backCoreD / 2), y, bodyW - 0.06, backCoreD, gfH, shade(travertineC, 0.8), TG_SURF.travertineAshlar);
    k.box(0, -fv * (bodyD / 2 - wingD / 2), y, bodyW, wingD, gfH, travertineC, TG_SURF.rusticAshlar);
    const sideSpanD = Math.max(1.2, bodyD - wingD * 2);
    for (const su of [-1, 1] as const) {
      k.box(su * (bodyW / 2 - wingU / 2), 0, y, wingU, sideSpanD, gfH, travertineC, TG_SURF.rusticAshlar);
    }
  } else {
    k.box(0, -fv * (arcDepth / 2), y, bodyW - 0.04, Math.max(1.4, bodyD - arcDepth), gfH, shade(travertineC, 0.86), TG_SURF.rusticAshlar);
  }

  // Monumental carriage portal (*portone / androne*) framed by Tuscan columns, bollards & heraldic *stemma*
  const portalW = Math.max(1.5, Math.min(streetArc.aw * 0.94, 2.35));
  const portalH = Math.max(2.3, Math.min(streetArc.ah + streetArc.aw * 0.36, gfH - 0.45));
  const portalU = -bodyW / 2 + streetArc.bayW * (portalIdx + 0.5);

  k.box(portalU, fv * (bodyD / 2 - arcDepth * 0.65), y + 0.08, portalW * 0.88, 0.16, portalH * 0.92, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);
  const colR = Math.min(0.19, insetV * 0.27);
  const colOutV = frontFaceV + fv * Math.min(0.22, insetV * 0.4);
  for (const su of [-1, 1] as const) {
    const cu = portalU + su * (portalW / 2 + colR * 1.15);
    if (Math.abs(cu) < bodyW / 2 - 0.4) {
      k.col(cu, colOutV, y, colR, Math.min(gfH - 0.22, portalH + 0.28), "tuscan", shade(travertineC, 1.04), undefined, true);
      k.cyl(cu + su * 0.25, frontFaceV + fv * Math.min(0.26, insetV * 0.44), y, 0.12, 0.56, TG_ROMAN_PALETTE.peperino, 8, 0.09, undefined, undefined, true);
    }
  }
  k.box(portalU, frontFaceV + fv * Math.min(0.2, insetV * 0.38), y + gfH - 0.52, 0.56, Math.min(0.24, insetV * 0.44), 0.48, shade(travertineC, 1.06), TG_SURF.travertineAshlar, undefined, 0, true);
  k.box(portalU, frontFaceV + fv * Math.min(0.25, insetV * 0.45), y + gfH - 0.44, 0.32, 0.08, 0.32, isBaroque ? TG_ROMAN_PALETTE.porphyry : TG_ROMAN_PALETTE.giltBronze, undefined, undefined, 0, true);

  // Flanking *bottega* shop awnings & counters OR *panca di via* stone street benches
  const awnProj = Math.min(0.46, insetV * 0.82);
  for (let i = 0; i < nBays; i++) {
    if (i === portalIdx) continue;
    const bu = -bodyW / 2 + streetArc.bayW * (i + 0.5);
    if (ctx.shop && mode === "palazzetto") {
      k.box(bu, frontFaceV + fv * (awnProj * 0.5), y + Math.min(gfH - 0.45, streetArc.ah + 0.28), Math.max(1.1, streetArc.aw * 0.96), awnProj, 0.1, k.rng.pick(AWNING_TONES), TG_SURF.linenCloth, undefined, 0, true);
      k.box(bu, fv * (bodyD / 2 - arcDepth * 0.6), y + 0.08, Math.max(0.9, streetArc.aw * 0.84), 0.38, 0.88, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, 0, true);
    } else if (insetV >= 0.32) {
      const benchD = Math.min(0.32, insetV * 0.58);
      k.box(bu, frontFaceV + fv * (benchD * 0.5), y, Math.max(0.9, streetArc.aw * 0.72), benchD, 0.46, shade(travertineC, 0.96), TG_SURF.travertineAshlar, undefined, 0, true);
    }
  }

  // --- 3. Warm Roman Ochre Stucco *Piano Nobile* & Upper Storeys ---
  const frontSkinSurf = makeFacadeSurf(FACADE.temple, pnH, pianoNobileY, 3.1, false);
  const sideWinSurf = makeFacadeSurf(FACADE.townhouse, upperFloorH, pianoNobileY, 3.0, false);

  if (hasCortile) {
    k.box(0, fv * (bodyD / 2 - wingD / 2), pianoNobileY, bodyW, wingD, upperTotalH, stuccoC, frontSkinSurf);
    k.box(0, -fv * (bodyD / 2 - wingD / 2), pianoNobileY, bodyW, wingD, upperTotalH, stuccoC, sideWinSurf);
    const sideSpanD = Math.max(1.2, bodyD - wingD * 2);
    for (const su of [-1, 1] as const) {
      k.box(su * (bodyW / 2 - wingU / 2), 0, pianoNobileY, wingU, sideSpanD, upperTotalH, stuccoC, sideWinSurf);
    }
  } else {
    const frontWallT = Math.min(0.28, bodyD * 0.12);
    k.box(0, -fv * (frontWallT * 0.5), pianoNobileY, bodyW, Math.max(1.6, bodyD - frontWallT), upperTotalH, stuccoC, sideWinSurf);
    k.box(0, fv * (bodyD / 2 - frontWallT * 0.5), pianoNobileY, bodyW, frontWallT, upperTotalH, stuccoC, frontSkinSurf);
  }

  // Travertine *marcapiano* stringcourse belts framing the wings (open over cortile!)
  addPerimeterBand(k, cm, Math.min(w - 0.08, bodyW + Math.min(0.32, insetU * 0.9)), Math.min(d - 0.08, bodyD + Math.min(0.34, insetV * 0.9)), pianoNobileY - 0.12, 0.28, shade(travertineC, 1.04), TG_SURF.travertineAshlar);
  addPerimeterBand(k, cm, Math.min(w - 0.1, bodyW + Math.min(0.24, insetU * 0.7)), Math.min(d - 0.1, bodyD + Math.min(0.26, insetV * 0.7)), pianoNobileY + pnH - 0.08, 0.2, travertineC, TG_SURF.travertineAshlar, undefined, true);
  for (let fl = 1; fl < upperFloors; fl++) {
    addPerimeterBand(k, cm, Math.min(w - 0.12, bodyW + Math.min(0.18, insetU * 0.55)), Math.min(d - 0.12, bodyD + Math.min(0.2, insetV * 0.55)), pianoNobileY + pnH + fl * upperFloorH - 0.06, 0.14, shade(travertineC, 0.98), TG_SURF.travertineAshlar, undefined, true);
  }

  // Projecting Baroque travertine balcony (*balcone con balaustra*) centered over portal, clear of quoins
  const maxBalcW = Math.max(0, (bodyW / 2 - Math.abs(portalU) - 0.44) * 2);
  const hasBalcony = insetV >= 0.28 && bodyW >= 5.2 && maxBalcW >= 1.85;
  if (hasBalcony) {
    const balcW = Math.max(1.85, Math.min(maxBalcW, portalW + 1.2, bodyW * 0.42));
    const balcD = Math.min(0.48, insetV * 0.84);
    const balcV = frontFaceV + fv * (balcD * 0.5);
    k.box(portalU, balcV, pianoNobileY + 0.02, balcW, balcD, 0.2, shade(travertineC, 1.04), TG_SURF.travertineAshlar, undefined, 0, true);
    for (const su of [-1, 1] as const) {
      k.box(portalU + su * (balcW * 0.36), frontFaceV + fv * (balcD * 0.36), pianoNobileY - 0.34, 0.18, balcD * 0.7, 0.36, shade(travertineC, 0.92), undefined, undefined, 0, true);
      k.box(portalU + su * (balcW / 2 - 0.07), balcV, pianoNobileY + 0.22, 0.14, balcD, 0.84, travertineC, TG_SURF.travertineAshlar, undefined, 0, true);
    }
    k.box(portalU, frontFaceV + fv * (balcD - 0.08), pianoNobileY + 0.22, balcW, 0.14, 0.84, travertineC, TG_SURF.travertineAshlar, undefined, 0, true);
    k.box(portalU, frontFaceV + fv * (balcD - 0.08), pianoNobileY + 1.02, balcW + 0.1, 0.2, 0.1, shade(travertineC, 1.06), undefined, undefined, 0, true);
    k.box(portalU, frontFaceV + fv * (balcD - 0.12), pianoNobileY + 1.1, Math.min(1.4, balcW * 0.42), 0.2, 0.18, TG_ROMAN_PALETTE.opusBrick, undefined, undefined, 0, true);
    k.box(portalU, frontFaceV + fv * (balcD - 0.12), pianoNobileY + 1.26, Math.min(1.3, balcW * 0.38), 0.18, 0.16, TG_ROMAN_PALETTE.mossVelvet, TG_SURF.shrubFoliage, undefined, 0, true);
  }

  addStreetFenestration(k, { bodyW, bodyD, fv, pianoNobileY, pnH, upperFloors, upperFloorH, nBays, portalIdx, hasBalcony, travertineC, baroque: isBaroque, insetV });
  addCornerQuoins(k, bodyW, bodyD, y + socleH, gfH - socleH, travertineC, insetU, insetV, true);
  addCornerQuoins(k, bodyW, bodyD, pianoNobileY + 0.14, upperTotalH - 0.2, travertineC, insetU, insetV, false);

  // --- 4. Open Internal Courtyard (*Cortile Porticato*) with Fountain, Statue, Cypress & Ivy ---
  if (hasCortile) {
    const cw = Math.max(2.6, bodyW - wingU * 2);
    const cd = Math.max(2.6, bodyD - wingD * 2);
    k.box(0, 0, y, cw + 0.1, cd + 0.1, 0.22, TG_ROMAN_PALETTE.travertineWarm, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
    k.box(0, 0, y + 0.22, Math.max(1.2, cw - 0.9), Math.max(1.2, cd - 0.9), 0.04, "#d2c3a6", undefined, TG_SURF.brickHerringbone);

    const cBays = Math.max(2, Math.min(5, Math.round(cw / 2.6)));
    const cArc = safeArchMetrics(cw, cBays, gfH - 0.2, 0.68, 0.52);
    for (const sv of [-1, 1] as const) {
      const arcV = sv * (cd / 2 - 0.28);
      k.arcade(0, arcV, y + 0.22, cw, 0.54, gfH - 0.22, cBays, cArc.aw, cArc.ah, travertineC, 0, TG_SURF.travertineAshlar);
      for (let i = 0; i <= cBays; i++) {
        const cu =
          i === 0 ? -cw / 2 + 0.2
          : i === cBays ? cw / 2 - 0.2
          : -cw / 2 + (cw * i) / Math.max(1, cBays);
        k.col(cu, arcV - sv * 0.28, y + 0.22, 0.14, gfH - 0.42, "tuscan", TG_ROMAN_PALETTE.carraraMarble, undefined, true);
      }
    }

    const fR = Math.max(0.75, Math.min(1.25, Math.min(cw, cd) * 0.19));
    k.cyl(0, 0, y + 0.24, fR * 1.04, 0.14, shade(travertineC, 0.94), 12, fR, TG_SURF.travertineAshlar, undefined, true);
    k.ring(0, 0, y + 0.36, fR * 1.04, fR * 1.04, 0.2, 0.52, travertineC, { seg: 12, surf: TG_SURF.travertineAshlar, detail: true });
    k.ring(0, 0, y + 0.84, fR * 1.1, fR * 1.1, 0.24, 0.08, shade(travertineC, 1.05), { seg: 12, detail: true });
    k.cyl(0, 0, y + 0.72, fR * 0.86, 0.1, TG_ROMAN_PALETTE.ceruleanWater, 12, fR * 0.86, undefined, undefined, true);
    k.mossCushions(fR * 0.92, 0, y + 0.92, 0.12, 0.12, 1, 0.17);
    k.mossCushions(-fR * 0.65, fR * 0.65, y + 0.92, 0.12, 0.12, 1, 0.16);
    k.statue(0, 0, y + 0.38, Math.min(1.9, gfH * 0.46), TG_ROMAN_PALETTE.carraraMarble, false, true);

    if (cw >= 5.2 && cd >= 4.6) {
      for (const su of [-1, 1] as const) {
        const tu = su * (cw / 2 - 0.95);
        const tv = -fv * (cd / 2 - 1.25);
        k.cyl(tu, tv, y + 0.24, 0.34, 0.5, TG_ROMAN_PALETTE.opusBrick, 8, 0.4, undefined, undefined, true);
        k.cypress(tu, tv, y + 0.68, Math.min(4.2, gfH * 1.05));
      }
    }
    k.climbingIvy(-cw / 2 + 0.22, fv * (cd / 2 - 0.85), y + 0.26, Math.min(6.4, gfH + pnH * 0.65), 0);
  }

  // --- 5. Bold Bracketed Cornicione & 6-Swatch Kiln Terracotta Roofscape ---
  const roofBaseY = addBracketedCornicione(k, cm, w, d, wallTopY, insetU, insetV, travertineC, ctx.terrace);
  const chimneysSpec: Array<{ u: number; v: number; baseY: number; h: number }> = [];
  let altCenterV = fv * Math.min(bodyD * 0.08, 0.5);
  let altRidgeClearH = 1.2;

  if (hasCortile) {
    const eave = Math.min(0.24, insetU * 0.45, insetV * 0.45);
    const wingRoofH = Math.max(0.85, Math.min(1.65, wingD * 0.28));
    const frontRearW = Math.min(w - eave * 2 - 0.18, bodyW + eave * 0.4);
    for (const sv of [-1, 1] as const) {
      k.saggingGableRoof(0, sv * (bodyD / 2 - wingD / 2), roofBaseY - 0.04, frontRearW, Math.max(2.0, wingD - 0.08), wingRoofH, {
        roofColor: roofC, gableWallColor: stuccoC, turn: 0, sagAmount: 0.12, eaveOverhang: eave, segments: 3, antefixes: false,
      });
    }
    const sideWingLen = Math.max(1.6, bodyD - wingD * 1.7);
    for (const su of [-1, 1] as const) {
      k.saggingGableRoof(su * (bodyW / 2 - wingU / 2), 0, roofBaseY - 0.14, sideWingLen, Math.max(1.8, wingU - 0.16), wingRoofH * 0.9, {
        roofColor: roofC, gableWallColor: stuccoC, turn: Math.PI / 2, sagAmount: 0.08, eaveOverhang: eave * 0.85, segments: 2, antefixes: false,
      });
    }
    altCenterV = fv * (bodyD / 2 - wingD / 2);
    altRidgeClearH = wingRoofH;
    chimneysSpec.push(
      { u: -bodyW * 0.34, v: -fv * (bodyD / 2 - wingD * 0.52), baseY: roofBaseY + wingRoofH * 0.35, h: 1.7 },
      { u: bodyW * 0.34, v: -fv * (bodyD / 2 - wingD * 0.52), baseY: roofBaseY + wingRoofH * 0.35, h: 1.55 }
    );
  } else {
    const eave = Math.min(0.28, insetU * 0.55, insetV * 0.55);
    const mainRoofW = Math.max(2.0, Math.min(w - eave * 2 - 0.18, bodyW));
    const mainRoofD = Math.max(2.0, Math.min(d - eave * 2 - 0.12, bodyD));
    const mainRoofH = Math.max(0.95, Math.min(2.4, mainRoofD * 0.24));
    k.saggingGableRoof(0, 0, roofBaseY - 0.04, mainRoofW, mainRoofD, mainRoofH, {
      roofColor: roofC, gableWallColor: stuccoC, turn: 0, sagAmount: Math.min(0.18, mainRoofH * 0.08), eaveOverhang: eave, segments: mainRoofW >= 11 ? 3 : 2, antefixes: false,
    });
    altCenterV = fv * Math.min(mainRoofD * 0.08, 0.5);
    altRidgeClearH = mainRoofH;
    chimneysSpec.push({
      u: (k.rng.chance(0.5) ? 1 : -1) * Math.min(mainRoofW * 0.35, Math.max(0.4, bodyW / 2 - 0.85)),
      v: -fv * Math.min(mainRoofD * 0.3, Math.max(0.4, bodyD / 2 - 0.85)),
      baseY: roofBaseY + mainRoofH * 0.36,
      h: 1.65,
    });
  }

  // --- 6. Signature Open Rooftop *Altana* Belvedere Loggia ---
  if (bodyW >= 4.2 && bodyD >= 4.2) {
    const altW = Math.max(2.4, Math.min(9.2, bodyW - 0.9, hasCortile ? bodyW * 0.55 : bodyW * 0.64));
    const altD = Math.max(2.0, Math.min(3.6, hasCortile ? wingD - 0.65 : bodyD * 0.42));
    addRooftopAltana(k, { centerU: 0, centerV: altCenterV, fv, roofBaseY: roofBaseY - 0.04, ridgeClearH: altRidgeClearH, altW, altD, stuccoC, travertineC, roofC, baroqueFinials: isBaroque });
  }

  // --- 7. Subtle Damp Moss by Street Portal Plinth & Smoking Roman Brick Chimneys ---
  if (insetV >= 0.42) {
    for (const su of [-1, 1] as const) {
      const mu = portalU + su * (portalW / 2 + 0.58);
      if (Math.abs(mu) < bodyW / 2 - 0.45) {
        k.mossCushions(mu, frontFaceV + fv * 0.14, y + 0.05, 0.22, 0.1, 2, 0.15);
      }
    }
  }
  return { solids: k.out, chimneys: addRomanChimneys(k, chimneysSpec, roofC) };
}

export const VERNACULAR_SHARD_V16: VernacularBlueprint[] = [
  {
    meta: {
      id: "vernacular:rome:v16-renaissance-baroque-palazzo",
      title: "Renaissance & Baroque Roman Palazzo",
      latinName: "Palazzo Nobile con Cortile e Altana",
      category: "vernacular",
      culture: "renaissance",
      eraSpan: [1455, 1870],
      dimensionsM: [18, 16, 17],
      materials: [
        "Rusticated Tivoli travertine ashlar (bugnato)",
        "Warm Roman ochre limewash stucco (giallo romano)",
        "Carrara marble Tuscan & Ionic columns",
        "6-swatch kiln-fired terracotta coppi tiles",
        "Aged oak carriage doors & Roman opus testaceum chimney brick",
      ],
      tinyGladeDetails: [
        "Rusticated travertine street arcade with Tuscan-framed carriage portal, paracarro bollards & heraldic stemma",
        "Warm Roman ochre stucco piano nobile with alternating triangular & segmental travertine pediments and Baroque balustraded balcony",
        "Michelangelo-inspired bold modillion-bracketed travertine cornicione framing the open courtyard",
        "Open internal cortile with ground cloister arcade, moss-rimmed travertine fountain, antique marble statue, potted cypresses & climbing ivy",
        "Sunlit open rooftop altana loggia with Ionic columns, terracotta planters, sagging kiln roof & smoking brick comignoli",
      ],
      historicalSources: [
        "Christoph Luitpold Frommel, Der römische Palastbau der Hochrenaissance (1973)",
        "Rudolf Wittkower, Art and Architecture in Italy, 1600–1750 (1958)",
        "James S. Ackerman, The Architecture of Michelangelo (1961)",
        "Giovanni Battista Falda, Nuova pianta et alzata della città di Roma (1676)",
        "Giovanni Battista Nolli, La nuova topografia di Roma (1748)",
        "Rodolfo Lanciani, The Destruction of Ancient Rome (1899) & Forma Urbis Romae (1893–1901)",
        "Vitruvius, De Architectura VI.3–5 (classical atrium/peristyle proportions revived in the Roman cortile)",
      ],
      districtTag: "Campus Martius, Parione & Regola (Via Giulia / Piazza Farnese)",
      audit: {
        passed: true,
        auditedBy: "critic-c14",
        vertexCount: 14090,
        triangleCount: 7040,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Cleared piano nobile pediment peaks below marcapiano stringcourse, moved Baroque altana obelisks onto gable ridge acroteria clear of eaves, rebuilt cortile fountain with hollow travertine ring rim and recessed cerulean pool with rim-mounted moss, and aligned inner cloister columns to arcade piers.",
      },
    },
    cultures: ["renaissance", "early_modern"],
    matches: (ctx) => ctx.w >= 9.5 && ctx.d >= 9.0 && ctx.floors >= 2,
    weight: 3.2,
    build: (ctx) => buildRomanPalazzo(ctx, "palazzo"),
  },
  {
    meta: {
      id: "vernacular:rome:v16-baroque-roman-palazzetto",
      title: "Roman Baroque Palazzetto & Botteghe",
      latinName: "Palazzetto Romano a Botteghe con Altana",
      category: "vernacular",
      culture: "early_modern",
      eraSpan: [1475, 1870],
      dimensionsM: [11, 12, 13.6],
      materials: [
        "Rusticated Tivoli travertine ground-floor arcade & corner quoins",
        "Warm Roman sienna & ochre intonaco stucco",
        "Sun-faded striped linen bottega shop awnings",
        "6-swatch kiln-fired terracotta roof tiles & Roman brick comignoli",
      ],
      tinyGladeDetails: [
        "Rusticated travertine arched ground arcade with bottega timber counters & striped linen awnings",
        "Warm Roman ochre/sienna piano nobile with alternating pedimented windows, louvered persiane & central Baroque balcony",
        "Projecting bracketed travertine cornicione & alternating corner quoins",
        "Sagging kiln-tiled gable roof crowned by a cozy open rooftop altana loggia with climbing Hedera ivy & smoking brick chimney",
      ],
      historicalSources: [
        "Leonardo Bufalini, Roma (1551)",
        "Giovanni Battista Nolli, La nuova topografia di Roma (1748)",
        "Antonio Nibby, Roma nell'anno MDCCCXXXVIII, Parte moderna (1838)",
        "Christoph Luitpold Frommel, Der römische Palastbau der Hochrenaissance (1973)",
        "Amanda Claridge, Rome: An Oxford Archaeological Guide (2nd ed., 2010)",
      ],
      districtTag: "Ponte, Borgo & Trastevere (Via dei Coronari / Via del Corso)",
      audit: {
        passed: true,
        auditedBy: "critic-c14",
        vertexCount: 7570,
        triangleCount: 3800,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Cleared piano nobile pediments under marcapiano at short palazzetto floor heights, moved altana Baroque finials to ridge acroteria clear of roof eaves, tightened portal bollard quoin clearance, and verified strict lot grounding and bounds.",
      },
    },
    cultures: ["renaissance", "early_modern"],
    matches: (ctx) => ctx.w >= 4.2 && ctx.d >= 4.5,
    weight: 2.2,
    build: (ctx) => buildRomanPalazzo(ctx, "palazzetto"),
  },
];
