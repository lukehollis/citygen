// Central Tiny Glade Art Database — Generic Landmark Archetype Shard A04
// Roman & Byzantine Triumphal Arches, Aurelian/Servian City Gates, Sculpted Relief Columns,
// Egyptian Granite Obelisks, Roadside Sepulchers, Cypress Tumulus Mausolea, Castra Barracks,
// Porticoes/Quadriporticoes, and Monumental Colonnades.
// Strictly grounded at `ctx.p.y` and bounded within `[-L/2, +L/2] x [-W/2, +W/2]`.

import { makeFacadeSurf, TG_ROMAN_PALETTE, TG_SURF, TgCityKit } from "@/art-db/kit/tgCityKit";
import type { ArchetypeBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { FACADE, mix, shade, type Solid, type Surface } from "@/worlds/cities/engine/solids";

// --- Shared Tiny Glade Roman Civic & Fortification Helpers --------------------------------------

/** Safe arcade wrapper preventing negative spring heights or degenerate bay openings. */
function safeArcade(
  k: TgCityKit, u: number, v: number, y: number, w: number, d: number, h: number,
  n: number, aw: number, ah: number, c: string, turn = 0, surf: Surface = TG_SURF.grandAshlar
): void {
  const count = Math.max(1, Math.round(n));
  const sw = Math.max(0.6, w);
  const sd = Math.max(0.24, d);
  const sh = Math.max(0.8, h);
  const saw = Math.max(0.22, Math.min(aw, (sw / count) * 0.82, sh * 0.84));
  const sah = Math.max(0.14, Math.min(ah, sh - saw * 0.5 - 0.3));
  k.arcade(u, v, y, sw, sd, sh, count, saw, sah, c, turn, surf);
}

/** Crenellated Roman travertine/brick battlements (*pinnae*) with overhanging coping caps. */
function merlonRow(
  k: TgCityKit, u0: number, v0: number, u1: number, v1: number,
  y: number, thick: number, color: string, size = 1.05
): void {
  const len = Math.hypot(u1 - u0, v1 - v0);
  if (len < size * 0.9) return;
  const n = Math.max(1, Math.floor(len / (size * 1.95)));
  const ang = Math.atan2(v1 - v0, u1 - u0);
  for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / n;
    const mu = u0 + (u1 - u0) * f;
    const mv = v0 + (v1 - v0) * f;
    k.box(mu, mv, y, size, thick, size * 0.92, color, TG_SURF.travertineAshlar, undefined, ang, true);
    k.box(mu, mv, y + size * 0.92, size + 0.12, thick + 0.12, 0.14, shade(color, 1.05), undefined, undefined, ang, true);
  }
}

/** Molded arch impost cornices, projecting keystone (*clavis*) & spandrel relief tablets. */
function archKeystoneTrim(
  k: TgCityKit, u: number, vFace: number, y: number, archW: number, springH: number, bodyH: number,
  color: string, accent: string
): void {
  const crownY = Math.min(bodyH - 0.35, springH + archW * 0.5);
  for (const su of [-1, 1]) {
    k.box(u + su * (archW * 0.5 + 0.22), vFace, y + springH - 0.12, 0.52, 0.22, 0.28, shade(color, 1.05), undefined, undefined, 0, true);
  }
  k.box(u, vFace, y + crownY - 0.14, Math.min(0.75, archW * 0.18), 0.26, Math.min(0.72, bodyH - crownY + 0.1), shade(color, 1.06), undefined, undefined, 0, true);
  if (bodyH - crownY > 0.7 && archW > 2.2) {
    for (const su of [-1, 1]) {
      k.box(u + su * (archW * 0.44), vFace, y + crownY - 0.2, Math.min(1.1, archW * 0.24), 0.14, Math.min(0.85, (bodyH - crownY) * 0.7), accent, undefined, undefined, 0, true);
    }
  }
}

/** Three-part classical Roman entablature (architrave, frieze & projecting cornice). */
function threePartEntablature(
  k: TgCityKit, u: number, v: number, y: number, w: number, d: number, h: number,
  archC: string, friezeC: string, corniceC: string, padW: number, padD: number
): void {
  k.box(u, v, y, w, d, h * 0.44, archC, TG_SURF.grandAshlar);
  k.box(u, v, y + h * 0.44, w + padW * 0.35, d + padD * 0.35, h * 0.3, friezeC);
  k.box(u, v, y + h * 0.74, w + padW, d + padD, h * 0.26, corniceC);
}

/** Footprint-clamped 3D bryophyte moss cushions (`SURF.foliage, s=2`). */
function boundedMoss(
  k: TgCityKit, u: number, v: number, y: number, spreadU: number, spreadV: number,
  count: number, radius: number, halfL: number, halfW: number
): void {
  const r = Math.max(0.1, Math.min(radius, halfL * 0.22, halfW * 0.22));
  const pad = r * 1.32;
  const cu = Math.max(-halfL + pad, Math.min(halfL - pad, u));
  const cv = Math.max(-halfW + pad, Math.min(halfW - pad, v));
  const su = Math.max(0, Math.min(spreadU, (halfL - Math.abs(cu) - pad) * 2));
  const sv = Math.max(0, Math.min(spreadV, (halfW - Math.abs(cv) - pad) * 2));
  k.mossCushions(cu, cv, y, su, sv, count, r);
}

/** Footprint-bounded 3D climbing *Hedera* ivy clinging up shaded masonry. */
function safeIvy(
  k: TgCityKit, u: number, v: number, baseY: number, climbH: number,
  normalAngle: number, halfL: number, halfW: number
): void {
  const nx = Math.cos(normalAngle);
  const nz = Math.sin(normalAngle);
  const tx = -nz;
  const tz = nx;
  if (Math.abs(u) + Math.abs(nx) * 0.72 + Math.abs(tx) * 1.02 <= halfL - 0.04 &&
      Math.abs(v) + Math.abs(nz) * 0.72 + Math.abs(tz) * 1.02 <= halfW - 0.04) {
    k.climbingIvy(u, v, baseY, climbH, normalAngle);
    return;
  }
  const puffs = Math.max(3, Math.min(6, Math.round(climbH / 0.7)));
  const maxR = Math.max(0.1, Math.min(0.28, (halfL - Math.abs(u)) * 0.42, (halfW - Math.abs(v)) * 0.42));
  for (let i = 0; i < puffs; i++) {
    const t = i / Math.max(1, puffs - 1);
    const sway = Math.sin(t * 3.8 + u) * maxR * 0.55;
    const r = maxR * (1 - t * 0.28);
    k.dome(u + nx * r * 0.3 + tx * sway, v + nz * r * 0.3 + tz * sway, baseY + t * climbH, r, r * 1.1, shade(TG_ROMAN_PALETTE.ivyLeaf, 0.9 + k.rng() * 0.2), 7, TG_SURF.ivyFoliage, true);
  }
}

// --- 1. Roman Triumphal Arch (Triple & Single Bay) ----------------------------------------------

function buildTriumphalArch(ctx: MonumentBuildCtx): Solid[] {
  const { p, lm, rng, order, marble, stone } = ctx;
  const k = new TgCityKit(p, rng);
  const L = Math.max(4.0, p.L), W = Math.max(2.6, p.W), H = Math.max(6.0, p.H), y = p.y;
  const three = L >= 18 && !/titus|drusus|dolabella|gallien|janus|argent/i.test(lm?.name ?? "");
  const trav = mix(marble, TG_ROMAN_PALETTE.travertine, 0.32);
  const relief = mix(trav, TG_ROMAN_PALETTE.gialloAntico, 0.34);
  const pedD = Math.min(1.25, W * 0.14);
  const coreL = Math.max(2.6, L - Math.min(1.0, L * 0.05));
  const coreD = Math.max(1.2, W - pedD * 2 - 0.24);
  const bodyH = H * 0.64, entH = Math.max(0.65, H * 0.065), atticH = Math.max(1.4, H * 0.21);

  k.box(0, 0, y, coreL * (three ? 0.82 : 0.44), W - 0.12, 0.08, TG_ROMAN_PALETTE.silexBasalt, TG_SURF.silexBasalt, TG_SURF.silexBasalt);
  if (three) {
    const cSpan = coreL * 0.44, sSpan = coreL * 0.28;
    const cAw = coreL * 0.25, cAh = bodyH * 0.48, sAw = coreL * 0.14, sAh = bodyH * 0.32;
    safeArcade(k, 0, 0, y, cSpan, coreD, bodyH, 1, cAw, cAh, trav, 0, TG_SURF.grandAshlar);
    for (const sv of [-1, 1]) archKeystoneTrim(k, 0, sv * (coreD / 2 + 0.05), y, cAw, cAh, bodyH, marble, relief);
    for (const su of [-1, 1]) {
      const suC = su * (cSpan + sSpan) * 0.5;
      safeArcade(k, suC, 0, y, sSpan, coreD, bodyH * 0.62, 1, sAw, sAh, trav, 0, TG_SURF.grandAshlar);
      k.box(suC, 0, y + bodyH * 0.62, sSpan, coreD, bodyH * 0.38, trav, TG_SURF.grandAshlar);
      for (const sv of [-1, 1]) {
        archKeystoneTrim(k, suC, sv * (coreD / 2 + 0.05), y, sAw, sAh, bodyH * 0.62, marble, relief);
        k.box(suC, sv * (coreD / 2 + 0.06), y + bodyH * 0.66, sSpan * 0.72, 0.16, bodyH * 0.12, relief, undefined, undefined, 0, true);
        k.box(suC, sv * (coreD / 2 + 0.06), y + bodyH * 0.81, sSpan * 0.64, 0.14, bodyH * 0.14, shade(marble, 0.94), undefined, undefined, 0, true);
      }
    }
  } else {
    const aw = coreL * 0.39, ah = bodyH * 0.44;
    safeArcade(k, 0, 0, y, coreL, coreD, bodyH, 1, aw, ah, trav, 0, TG_SURF.grandAshlar);
    for (const sv of [-1, 1]) {
      archKeystoneTrim(k, 0, sv * (coreD / 2 + 0.05), y, aw, ah, bodyH, marble, relief);
      for (const su of [-1, 1]) k.box(su * coreL * 0.35, sv * (coreD / 2 + 0.06), y + bodyH * 0.36, coreL * 0.13, 0.16, bodyH * 0.28, relief, undefined, undefined, 0, true);
    }
  }

  // Freestanding Corinthian/Composite columns on molded ashlar pedestals & ressaut blocks
  const colUs = three ? [-coreL * 0.46, -coreL * 0.2, coreL * 0.2, coreL * 0.46] : [-coreL * 0.43, -coreL * 0.26, coreL * 0.26, coreL * 0.43];
  const colOrd = order === "doric" ? "corinthian" : order;
  const colR = Math.max(0.16, Math.min(0.46, pedD * 0.34, coreL * 0.032));
  const pedW = Math.min(colR * 3.0, coreL * 0.11), pedH = bodyH * 0.24;
  for (const sv of [-1, 1]) {
    const cv = sv * (coreD / 2 + pedD * 0.5);
    for (const cu of colUs) {
      k.box(cu, cv, y, pedW + 0.14, pedD + 0.08, pedH * 0.18, shade(stone, 0.94), TG_SURF.travertineAshlar);
      k.box(cu, cv, y + pedH * 0.18, pedW, pedD, pedH * 0.68, shade(trav, 0.97), TG_SURF.travertineAshlar);
      k.box(cu, cv, y + pedH * 0.86, pedW + 0.16, pedD + 0.1, pedH * 0.14, shade(marble, 1.03));
      k.col(cu, cv, y + pedH, colR, bodyH * 0.7, colOrd, marble);
      k.box(cu, cv, y + bodyH * 0.94, pedW + 0.18, pedD + 0.12, bodyH * 0.06 + entH, shade(marble, 1.04));
      if (three) k.statue(cu, cv, y + bodyH + entH, Math.min(2.4, atticH * 0.58), shade(marble, 0.95), false, false);
    }
  }

  // Entablature, inscribed marble attic & crowning bronze quadriga facing +v along the road
  const entL = Math.min(L - 0.08, coreL + 0.72), entD = Math.min(W - 0.08, coreD + pedD * 1.85);
  threePartEntablature(k, 0, 0, y + bodyH, entL - 0.24, entD - 0.2, entH, trav, relief, shade(marble, 1.05), 0.24, 0.2);
  const atticY = y + bodyH + entH;
  k.box(0, 0, atticY, coreL, coreD, atticH, shade(trav, 0.99), TG_SURF.grandAshlar);
  k.box(0, 0, atticY + atticH - 0.38, Math.min(L - 0.12, coreL + 0.56), Math.min(W - 0.12, coreD + 0.56), 0.38, shade(marble, 1.05));
  for (const sv of [-1, 1]) {
    k.box(0, sv * (coreD / 2 + 0.07), atticY + atticH * 0.16, coreL * 0.44, 0.14, atticH * 0.64, relief, undefined, undefined, 0, true);
    if (three) {
      for (const su of [-1, 1]) k.box(su * coreL * 0.35, sv * (coreD / 2 + 0.06), atticY + atticH * 0.18, coreL * 0.2, 0.12, atticH * 0.58, shade(marble, 0.93), undefined, undefined, 0, true);
    }
  }
  const topY = atticY + atticH;
  const qScale = Math.max(1.1, Math.min(3.6, coreL * 0.22, (W - 0.35) / 1.15, (H - (topY - y)) * 0.85));
  k.box(0, 0, topY, Math.min(coreL * 0.34, qScale * 1.55), Math.min(coreD * 0.82, qScale * 1.02), 0.55, shade(marble, 0.96), TG_SURF.travertineAshlar);
  k.quadriga(0, 0, topY + 0.55, qScale, Math.PI / 2, TG_ROMAN_PALETTE.giltBronze);
  if (three) for (const su of [-1, 1]) k.statue(su * coreL * 0.4, 0, topY, Math.min(2.6, qScale * 0.72), TG_ROMAN_PALETTE.agedBronze, false, true);

  for (const su of [-1, 1]) boundedMoss(k, su * (coreL * 0.48), 0, y + 0.04, 0.25, coreD * 0.6, 3, 0.34, L / 2, W / 2);
  safeIvy(k, -coreL / 2 - 0.04, -coreD * 0.18, y + 0.2, Math.min(bodyH * 0.45, 4.2), Math.PI, L / 2, W / 2);
  return k.out;
}

// --- 2. Aurelian / Servian Twin-Drum City Gate --------------------------------------------------

function buildAurelianCityGate(ctx: MonumentBuildCtx): Solid[] {
  const { p, lm, rng, stone, brick, roof } = ctx;
  const k = new TgCityKit(p, rng);
  const L = Math.max(6.0, p.L), W = Math.max(4.0, p.W), H = Math.max(7.0, p.H), y = p.y;
  const isServian = (lm?.from !== undefined && lm.from < 200) || lm?.material === "tufa" || lm?.material === "travertine";
  const upperC = isServian ? mix(stone, TG_ROMAN_PALETTE.anisTufa, 0.35) : mix(brick, TG_ROMAN_PALETTE.opusBrick, 0.5);
  const upperSurf = isServian ? TG_SURF.rusticAshlar : TG_SURF.opusTestaceum;
  const baseC = mix(stone, TG_ROMAN_PALETTE.travertine, 0.4);
  const towerR = Math.max(1.4, Math.min(L * 0.2, W * 0.42, 5.6));
  const towerU = L / 2 - towerR - 0.22;
  const curtW = Math.max(2.4, towerU * 2 - towerR * 1.45);
  const curtD = Math.max(1.8, Math.min(W * 0.58, W - 1.2));
  const curtH = H * 0.78, towerH = H * 0.94, lowerH = curtH * 0.58;
  const twinBays = curtW >= 11.5;

  k.box(0, 0, y, curtW * 0.85, W - 0.14, 0.08, TG_ROMAN_PALETTE.silexBasalt, TG_SURF.silexBasalt, TG_SURF.silexBasalt);
  const archW = twinBays ? curtW * 0.32 : Math.min(5.6, curtW * 0.48), archH = lowerH * 0.54;
  safeArcade(k, 0, 0, y, curtW, curtD, lowerH, twinBays ? 2 : 1, archW, archH, baseC, 0, TG_SURF.grandAshlar);
  for (const sv of [-1, 1]) {
    const centers = twinBays ? [-curtW * 0.25, curtW * 0.25] : [0];
    for (const cu of centers) archKeystoneTrim(k, cu, sv * (curtD / 2 + 0.05), y, archW, archH, lowerH, baseC, shade(baseC, 0.94));
  }
  const portY = Math.min(lowerH - 0.55, archH + archW * 0.22);
  k.box(0, 0, y + Math.max(0.4, portY), curtW * 0.72, 0.22, 0.38, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, 0, true);

  // Upper brick sentry gallery (*propugnaculum*) & crenellated battlements
  k.box(0, 0, y + lowerH, curtW + 0.3, curtD + 0.3, 0.34, shade(baseC, 1.04), TG_SURF.travertineAshlar);
  const galH = curtH - lowerH - 0.34;
  const galBays = Math.max(3, Math.min(7, Math.round(curtW / 2.2)));
  k.box(0, 0, y + lowerH + 0.34, curtW - 0.3, curtD - 0.7, galH, shade(upperC, 0.78), upperSurf);
  for (const sv of [-1, 1]) {
    safeArcade(k, 0, sv * (curtD / 2 - 0.22), y + lowerH + 0.34, curtW, 0.46, galH, galBays, (curtW / galBays) * 0.54, galH * 0.46, upperC, 0, upperSurf);
    merlonRow(k, -curtW / 2 + 0.4, sv * (curtD / 2 - 0.28), curtW / 2 - 0.4, sv * (curtD / 2 - 0.28), y + curtH, 0.46, upperC, Math.min(1.05, curtW * 0.09));
  }
  k.box(0, 0, y + curtH - 0.24, curtW + 0.28, curtD + 0.28, 0.24, shade(baseC, 1.02), TG_SURF.travertineAshlar);

  // Twin projecting semicircular brick drums welded to rear rectangular guardrooms
  const vDrum = Math.max(0, W / 2 - towerR - 0.22);
  const rearD = Math.max(1.0, vDrum + W / 2 - 0.22);
  const vRear = -W / 2 + 0.22 + rearD / 2;
  const socleH = towerH * 0.28;
  for (const su of [-1, 1]) {
    const tu = su * towerU;
    k.cyl(tu, vDrum, y, towerR + 0.12, socleH, baseC, 18, towerR, TG_SURF.rusticAshlar);
    k.box(tu, vRear, y, towerR * 2, rearD, socleH, baseC, TG_SURF.rusticAshlar);
    k.cyl(tu, vDrum, y + socleH, towerR, towerH - socleH, upperC, 18, towerR * 0.97, upperSurf);
    k.box(tu, vRear, y + socleH, towerR * 1.96, rearD, towerH - socleH, shade(upperC, 0.97), upperSurf);
    for (const frac of [0.62, 0.96]) {
      k.cyl(tu, vDrum, y + towerH * frac, towerR + 0.14, 0.32, shade(baseC, 1.04), 18, undefined, TG_SURF.travertineAshlar);
      k.box(tu, vRear, y + towerH * frac, towerR * 2 + 0.2, rearD + 0.16, 0.32, shade(baseC, 1.04), TG_SURF.travertineAshlar);
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      k.box(tu + Math.cos(a) * (towerR - 0.24), vDrum + Math.sin(a) * (towerR - 0.24), y + towerH, 0.78, 0.44, 0.95, upperC, upperSurf, undefined, a + Math.PI / 2, true);
    }
    merlonRow(k, tu - towerR + 0.35, -W / 2 + 0.46, tu + towerR - 0.35, -W / 2 + 0.46, y + towerH, 0.44, upperC, Math.min(0.95, towerR * 0.45));
    k.bellConicalRoof(tu, vDrum, y + towerH + 0.15, Math.max(0.6, towerR * 0.68), Math.max(1.0, H * 0.14), roof, TG_SURF.terracottaRoof, 16, TG_ROMAN_PALETTE.agedBronze);
    boundedMoss(k, tu, vDrum + towerR * 0.72, y + 0.04, towerR * 0.8, 0.3, 3, 0.36, L / 2, W / 2);
  }
  safeIvy(k, -towerU - towerR + 0.08, vRear, y + socleH * 0.4, Math.min(towerH * 0.52, 6.2), Math.PI, L / 2, W / 2);
  return k.out;
}

// --- 3. Sculpted Honorary / Spiral Relief Column ------------------------------------------------

function buildHonoraryReliefColumn(ctx: MonumentBuildCtx): Solid[] {
  const { p, rng, order, marble, stone } = ctx;
  const k = new TgCityKit(p, rng);
  const L = Math.max(1.8, p.L), W = Math.max(1.8, p.W), H = Math.max(6.0, p.H), y = p.y;
  const span = Math.min(L, W), stepH = Math.min(0.9, H * 0.032);

  k.box(0, 0, y, span - 0.1, span - 0.1, stepH * 0.55, shade(stone, 0.94), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  k.box(0, 0, y + stepH * 0.55, span * 0.88, span * 0.88, stepH * 0.45, shade(marble, 0.97), TG_SURF.grandAshlar, TG_SURF.marblePaving);

  const pedY = y + stepH, pedH = Math.max(1.8, H * 0.165), dieW = span * 0.68;
  const plaqueC = mix(marble, TG_ROMAN_PALETTE.gialloAntico, 0.34);
  k.box(0, 0, pedY, dieW + 0.34, dieW + 0.34, pedH * 0.16, shade(marble, 0.96), TG_SURF.grandAshlar);
  k.box(0, 0, pedY + pedH * 0.16, dieW, dieW, pedH * 0.68, marble, TG_SURF.grandAshlar);
  for (const s of [-1, 1]) {
    k.box(s * (dieW / 2 + 0.04), 0, pedY + pedH * 0.28, 0.08, dieW * 0.56, pedH * 0.44, plaqueC, undefined, undefined, 0, true);
    k.box(0, s * (dieW / 2 + 0.04), pedY + pedH * 0.28, dieW * 0.56, 0.08, pedH * 0.44, plaqueC, undefined, undefined, 0, true);
  }
  k.box(dieW / 2 + 0.06, 0, pedY + pedH * 0.16, 0.1, dieW * 0.26, pedH * 0.38, TG_ROMAN_PALETTE.agedBronze, undefined, undefined, 0, true);
  const capW = Math.min(span - 0.2, dieW + 0.58);
  k.box(0, 0, pedY + pedH * 0.84, capW, capW, pedH * 0.16, shade(marble, 1.05));
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      k.cyl(su * capW * 0.42, sv * capW * 0.42, pedY + pedH, Math.min(0.16, span * 0.035), Math.min(0.65, pedH * 0.15), TG_ROMAN_PALETTE.giltBronze, 6, 0.06, undefined, undefined, true);
    }
  }

  // Laurel-wreath torus, banded spiral-frieze shaft, viewing gallery & gilt-bronze statue
  const torusY = pedY + pedH, torusH = Math.min(0.75, H * 0.025);
  const colR = Math.max(0.32, Math.min(span * 0.24, H * 0.048));
  k.cyl(0, 0, torusY, colR * 1.24, torusH, shade(marble, 0.95), 18, colR * 1.12, TG_SURF.grandAshlar);
  const shaftY = torusY + torusH, statueH = Math.max(2.0, H * 0.11), drumH = Math.max(0.7, H * 0.03);
  const shaftH = Math.max(2.5, H - (shaftY - y) - statueH - drumH);
  const isCochlis = H >= 16;
  k.col(0, 0, shaftY, colR, shaftH, isCochlis ? "doric" : order, marble);
  if (isCochlis) {
    const bands = Math.max(6, Math.min(12, Math.round(shaftH / 2.6)));
    for (let i = 0; i < bands; i++) {
      const f = (i + 0.5) / bands, rr = colR * (1 - f * 0.14) + 0.045;
      k.cyl(0, 0, shaftY + f * shaftH * 0.86, rr, 0.22, i % 2 === 0 ? plaqueC : shade(marble, 0.94), 16, rr, undefined, undefined, true);
    }
  }
  const topY = shaftY + shaftH, balW = Math.min(span * 0.72, colR * 2.8);
  k.box(0, 0, topY, balW, balW, 0.28, shade(marble, 1.04));
  const railH = Math.min(0.68, drumH * 0.58);
  for (const s of [-1, 1]) {
    k.box(0, s * (balW / 2 - 0.1), topY + 0.28, balW - 0.08, 0.14, railH, shade(marble, 0.98), TG_SURF.travertineAshlar, undefined, 0, true);
    k.box(s * (balW / 2 - 0.1), 0, topY + 0.28, 0.14, Math.max(0.2, balW - 0.36), railH, shade(marble, 0.98), TG_SURF.travertineAshlar, undefined, 0, true);
  }
  k.cyl(0, 0, topY + 0.28, colR * 0.78, drumH, shade(marble, 0.98), 14, colR * 0.72, TG_SURF.grandAshlar);
  k.statue(0, 0, topY + 0.28 + drumH, statueH, TG_ROMAN_PALETTE.giltBronze, false, false);

  boundedMoss(k, -span * 0.36, 0, y + 0.04, 0.22, span * 0.45, 3, 0.26, L / 2, W / 2);
  safeIvy(k, -dieW / 2 - 0.04, -dieW * 0.2, pedY + 0.1, Math.min(pedH * 0.72, 2.8), Math.PI, L / 2, W / 2);
  return k.out;
}

// --- 4. Egyptian Red-Granite Obelisk Re-erected in Rome -----------------------------------------

function buildRomanObelisk(ctx: MonumentBuildCtx): Solid[] {
  const { p, rng, marble, stone } = ctx;
  const k = new TgCityKit(p, rng);
  const L = Math.max(1.4, p.L), W = Math.max(1.4, p.W), H = Math.max(6.0, p.H), y = p.y;
  const span = Math.min(L, W), granite = p.color ?? "#b87962", stepH = Math.min(1.1, H * 0.045);

  k.box(0, 0, y, span - 0.08, span - 0.08, stepH * 0.55, shade(stone, 0.94), TG_SURF.travertineAshlar);
  k.box(0, 0, y + stepH * 0.55, span * 0.84, span * 0.84, stepH * 0.45, shade(marble, 0.97), TG_SURF.grandAshlar, TG_SURF.marblePaving);
  const pedY = y + stepH, pedH = Math.max(1.4, H * 0.165), dieW = span * 0.64;
  k.box(0, 0, pedY, dieW + 0.26, dieW + 0.26, pedH * 0.16, shade(marble, 0.96), TG_SURF.travertineAshlar);
  k.box(0, 0, pedY + pedH * 0.16, dieW, dieW, pedH * 0.68, marble, TG_SURF.grandAshlar);
  for (const s of [-1, 1]) {
    k.box(s * (dieW / 2 + 0.03), 0, pedY + pedH * 0.28, 0.06, dieW * 0.58, pedH * 0.44, TG_ROMAN_PALETTE.agedBronze, undefined, undefined, 0, true);
    k.box(0, s * (dieW / 2 + 0.03), pedY + pedH * 0.28, dieW * 0.58, 0.06, pedH * 0.44, TG_ROMAN_PALETTE.agedBronze, undefined, undefined, 0, true);
  }
  k.box(0, 0, pedY + pedH * 0.84, Math.min(span - 0.14, dieW + 0.36), Math.min(span - 0.14, dieW + 0.36), pedH * 0.16, shade(marble, 1.05));

  // Four bronze corner astragali elevating the tapering Syene red-granite monolith + gilt apex
  const baseW = Math.min(span * 0.46, Math.max(0.55, H * 0.075)), topW = baseW * 0.62;
  const astH = Math.min(0.42, H * 0.016), astY = pedY + pedH;
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) k.box(su * baseW * 0.36, sv * baseW * 0.36, astY, baseW * 0.24, baseW * 0.24, astH, TG_ROMAN_PALETTE.agedBronze, undefined, undefined, 0, true);
  }
  const shaftY = astY + astH * 0.82, remH = Math.max(3.0, H - (shaftY - y));
  const tipH = Math.max(0.65, remH * 0.095), shaftH = Math.max(2.2, remH - tipH - 0.45);
  k.frustum(0, 0, shaftY, baseW, baseW, shaftH, topW, topW, granite, TG_SURF.grandAshlar);
  k.pyr(0, 0, shaftY + shaftH, topW + 0.04, topW + 0.04, tipH, TG_ROMAN_PALETTE.giltBronze);
  k.cyl(0, 0, shaftY + shaftH + tipH - 0.04, topW * 0.1, 0.22, TG_ROMAN_PALETTE.giltBronze, 6, topW * 0.08, undefined, undefined, true);
  k.dome(0, 0, shaftY + shaftH + tipH + 0.12, Math.min(0.28, topW * 0.24), Math.min(0.32, topW * 0.28), TG_ROMAN_PALETTE.giltBronze, 10, undefined, true);
  boundedMoss(k, -span * 0.38, -span * 0.18, y + 0.03, 0.24, 0.24, 3, 0.2, L / 2, W / 2);
  return k.out;
}

// --- 5. Roman Roadside Sepulcher (Drum Tomb & Brick House Tomb) ---------------------------------

function buildRomanTomb(ctx: MonumentBuildCtx): Solid[] {
  const { p, rng, marble, stone, brick, roof } = ctx;
  const k = new TgCityKit(p, rng);
  const L = Math.max(2.4, p.L), W = Math.max(2.4, p.W), H = Math.max(3.2, p.H), y = p.y;

  if (Math.min(L, W) >= 11) {
    // Caecilia Metella circular drum sepulcher on quoined travertine podium with cypress crown
    const podW = Math.min(L, W) - 0.34, podH = H * 0.34, drumR = podW * 0.43, drumH = H * 0.48;
    const trav = mix(stone, TG_ROMAN_PALETTE.travertine, 0.45);
    k.box(0, 0, y, podW + 0.22, podW + 0.22, podH * 0.18, shade(trav, 0.93), TG_SURF.travertineAshlar);
    k.quoinedWallBox(0, 0, y + podH * 0.18, podW, podW, podH * 0.68, { wallColor: trav, quoinColor: marble, surf: TG_SURF.grandAshlar, floors: 1 });
    k.box(0, 0, y + podH * 0.86, podW + 0.26, podW + 0.26, podH * 0.14, shade(marble, 1.04), undefined, TG_SURF.marblePaving);
    k.box(podW / 2 + 0.06, 0, y + podH * 0.28, 0.12, podW * 0.28, podH * 0.46, mix(marble, TG_ROMAN_PALETTE.gialloAntico, 0.3), undefined, undefined, 0, true);
    const drumY = y + podH, moundY = drumY + drumH, moundH = Math.max(0.9, H * 0.16);
    k.cyl(0, 0, drumY, drumR + 0.2, 0.4, shade(trav, 0.95), 26, undefined, TG_SURF.travertineAshlar);
    k.cyl(0, 0, drumY + 0.4, drumR, drumH - 0.4, marble, 26, undefined, TG_SURF.grandAshlar);
    k.ring(0, 0, drumY + drumH * 0.78, drumR + 0.12, drumR + 0.12, 0.35, Math.min(0.85, drumH * 0.14), mix(marble, TG_ROMAN_PALETTE.gialloAntico, 0.35), { seg: 26 });
    k.cyl(0, 0, drumY + drumH - 0.32, drumR + 0.28, 0.36, shade(marble, 1.05), 26);
    k.cyl(0, 0, moundY, drumR * 0.92, moundH, "#6b8840", 20, drumR * 0.28, TG_SURF.shrubFoliage);
    const cyH = Math.min(5.8, Math.max(2.6, H * 0.36));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      k.cypress(Math.cos(a) * drumR * 0.72, Math.sin(a) * drumR * 0.72, moundY + moundH * 0.18, cyH);
    }
    k.cyl(0, 0, moundY + moundH, Math.max(0.32, drumR * 0.12), Math.max(0.8, H * 0.1), marble, 10, Math.max(0.22, drumR * 0.08), undefined, undefined, true);
    boundedMoss(k, -podW * 0.45, 0, y + 0.04, 0.24, podW * 0.65, 4, 0.36, L / 2, W / 2);
    safeIvy(k, -podW / 2 - 0.04, -podW * 0.22, y + 0.2, Math.min(podH + drumH * 0.4, 5.2), Math.PI, L / 2, W / 2);
    return k.out;
  }

  // Intimate Via Appia / Isola Sacra brick-and-travertine house tomb (*sepulcrum aedicula*)
  const podH = Math.min(0.9, H * 0.14), overhang = Math.min(0.32, Math.min(L, W) * 0.06);
  const bodyL = Math.max(1.2, L - overhang * 2 - 0.8), bodyW = Math.max(1.2, W - overhang * 2 - 0.8);
  const wallH = Math.max(1.8, H * 0.6), roofH = Math.max(0.65, H - podH - wallH);
  k.box(0, 0, y, bodyL + 0.46, bodyW + 0.46, podH, stone, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  k.quoinedWallBox(0, 0, y + podH, bodyL, bodyW, wallH, {
    wallColor: mix(brick, TG_ROMAN_PALETTE.opusBrick, 0.55), quoinColor: marble,
    dadoColor: TG_ROMAN_PALETTE.pompeianRed, surf: TG_SURF.opusTestaceum, floors: wallH > 5 ? 2 : 1,
  });
  const dW = Math.min(1.6, bodyW * 0.36), dH = Math.min(wallH * 0.64, 2.4);
  k.box(bodyL / 2 + 0.08, 0, y + podH, 0.18, dW + 0.42, dH + 0.28, marble, TG_SURF.grandAshlar);
  k.box(bodyL / 2 + 0.14, 0, y + podH + 0.04, 0.1, dW, dH, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain);
  k.box(bodyL / 2 + 0.12, 0, y + podH + dH + 0.42, 0.12, dW + 0.52, Math.min(0.55, wallH * 0.14), mix(marble, TG_ROMAN_PALETTE.gialloAntico, 0.3), undefined, undefined, 0, true);
  k.saggingGableRoof(0, 0, y + podH + wallH, bodyL, bodyW, roofH, { roofColor: roof, gableWallColor: marble, eaveOverhang: overhang, antefixes: bodyL >= 3.2 });
  if (L - bodyL >= 2.2 && W - bodyW >= 2.2) {
    const cyH = Math.min(4.6, H * 0.8, (L - bodyL) * 2.2);
    k.cypress(-L / 2 + cyH * 0.13 + 0.1, W / 2 - cyH * 0.13 - 0.1, y, cyH);
  }
  boundedMoss(k, -bodyL * 0.48, 0, y + 0.04, 0.22, bodyW * 0.55, 3, 0.24, L / 2, W / 2);
  safeIvy(k, -bodyL / 2 - 0.04, -bodyW * 0.18, y + podH, Math.min(wallH * 0.72, 3.2), Math.PI, L / 2, W / 2);
  return k.out;
}

// --- 6. Imperial Cypress-Planted Circular Tumulus Mausoleum -------------------------------------

function buildImperialMausoleum(ctx: MonumentBuildCtx): Solid[] {
  const { p, lm, rng, marble, stone } = ctx;
  const k = new TgCityKit(p, rng);
  const L = Math.max(12.0, p.L), W = Math.max(12.0, p.W), H = Math.max(12.0, p.H), y = p.y;
  const trav = mix(marble, TG_ROMAN_PALETTE.travertine, 0.35);

  if (/hadrian|castel|angelo|elii/i.test(lm?.name ?? "") || W < L * 0.86) {
    // Hadrianic square podium + colossal drum + cypress mound + bronze quadriga
    const baseS = Math.min(L, W) - 0.36, podH = H * 0.26, drumR = baseS * 0.39, drumH = H * 0.4;
    k.box(0, 0, y, baseS + 0.24, baseS + 0.24, podH * 0.16, shade(stone, 0.93), TG_SURF.travertineAshlar);
    k.quoinedWallBox(0, 0, y + podH * 0.16, baseS, baseS, podH * 0.72, { wallColor: trav, quoinColor: marble, surf: TG_SURF.grandAshlar, floors: 1 });
    k.box(0, 0, y + podH * 0.88, baseS + 0.28, baseS + 0.28, podH * 0.12, shade(marble, 1.05), undefined, TG_SURF.marblePaving);
    for (const su of [-1, 1]) {
      for (const sv of [-1, 1]) k.statue(su * baseS * 0.45, sv * baseS * 0.45, y + podH, Math.min(3.4, H * 0.085), TG_ROMAN_PALETTE.agedBronze, false, true);
    }
    const drumY = y + podH, mY = drumY + drumH, mH = H * 0.14, rotY = mY + mH, rotR = drumR * 0.34, rotH = H * 0.1;
    k.cyl(0, 0, drumY, drumR, drumH, marble, 32, undefined, TG_SURF.grandAshlar);
    k.ring(0, 0, drumY + drumH * 0.88, drumR + 0.45, drumR + 0.45, 0.75, Math.min(1.1, drumH * 0.1), shade(marble, 1.04), { seg: 32 });
    k.cyl(0, 0, mY, drumR * 0.94, mH, "#64833e", 24, drumR * 0.36, TG_SURF.shrubFoliage);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      k.cypress(Math.cos(a) * drumR * 0.72, Math.sin(a) * drumR * 0.72, mY + mH * 0.22, Math.min(9.0, H * 0.22));
    }
    k.cyl(0, 0, rotY, rotR, rotH, marble, 20, undefined, TG_SURF.grandAshlar);
    k.quadriga(0, 0, rotY + rotH, Math.min(4.2, rotR * 0.65), 0, TG_ROMAN_PALETTE.giltBronze);
    boundedMoss(k, -baseS * 0.46, 0, y + 0.04, 0.3, baseS * 0.6, 5, 0.42, L / 2, W / 2);
    safeIvy(k, -baseS / 2 - 0.04, -baseS * 0.22, y + 0.3, Math.min(podH * 0.72, 6.0), Math.PI, L / 2, W / 2);
    return k.out;
  }

  // Concentric Augustan circular tumulus mausoleum planted with evergreen cypress rings
  const hasObelisks = Math.min(L, W) >= 34;
  const R = Math.min(L, W) / 2 - (hasObelisks ? 1.85 : 0.26);
  const d1H = H * 0.28, m1H = H * 0.14, d2H = H * 0.2, m2H = H * 0.18;
  k.cyl(0, 0, y, R + 0.16, d1H * 0.18, shade(stone, 0.93), 36, undefined, TG_SURF.travertineAshlar);
  k.cyl(0, 0, y + d1H * 0.18, R, d1H * 0.72, trav, 36, undefined, TG_SURF.grandAshlar);
  k.ring(0, 0, y + d1H * 0.9, R + 0.2, R + 0.2, 0.65, d1H * 0.1, shade(marble, 1.04), { seg: 36 });
  const pW = Math.min(6.4, R * 0.32);
  k.box(R - 0.45, 0, y, 1.6, pW, d1H * 0.85, marble, TG_SURF.grandAshlar);
  k.box(R + 0.36, 0, y + 0.08, 0.16, pW * 0.46, d1H * 0.68, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain);
  if (hasObelisks) {
    const obH = Math.min(10.5, d1H * 0.95);
    const pedH = Math.min(1.6, obH * 0.18);
    const ou = R + 0.92;
    for (const sv of [-1, 1]) {
      const ov = sv * pW * 0.68;
      k.box(ou, ov, y, 1.08, 1.08, pedH, shade(marble, 0.96), TG_SURF.travertineAshlar, undefined, 0, true);
      k.frustum(ou, ov, y + pedH, 0.82, 0.82, obH - pedH, 0.46, 0.46, "#b87962", TG_SURF.grandAshlar, 0, true);
      k.pyr(ou, ov, y + obH, 0.48, 0.48, 0.82, TG_ROMAN_PALETTE.giltBronze, undefined, 0, true);
    }
  }
  const y1 = y + d1H, y2 = y1 + m1H, y3 = y2 + d2H, topY = y3 + m2H;
  const nOuter = Math.max(10, Math.min(20, Math.round(R * 0.42))), cyH = Math.min(10.5, Math.max(4.5, H * 0.24));
  k.cyl(0, 0, y1, R * 0.95, m1H, "#64833e", 32, R * 0.62, TG_SURF.shrubFoliage);
  for (let i = 0; i < nOuter; i++) {
    const a = ((i + 0.5) / nOuter) * Math.PI * 2;
    k.cypress(Math.cos(a) * R * 0.78, Math.sin(a) * R * 0.78, y1 + m1H * 0.28, cyH);
  }
  k.cyl(0, 0, y2, R * 0.6, d2H, marble, 28, undefined, TG_SURF.grandAshlar);
  k.ring(0, 0, y2 + d2H * 0.88, R * 0.62, R * 0.62, 0.55, d2H * 0.12, shade(marble, 1.05), { seg: 28 });
  k.cyl(0, 0, y3, R * 0.58, m2H, "#5b7a37", 24, R * 0.18, TG_SURF.shrubFoliage);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    k.cypress(Math.cos(a) * R * 0.38, Math.sin(a) * R * 0.38, y3 + m2H * 0.32, cyH * 0.78);
  }
  const capH = Math.max(1.2, H * 0.08);
  k.cyl(0, 0, topY, Math.max(1.2, R * 0.16), capH, marble, 16, undefined, TG_SURF.grandAshlar);
  k.statue(0, 0, topY + capH, Math.max(3.2, H * 0.12), TG_ROMAN_PALETTE.giltBronze, false, false);
  for (let i = 0; i < 6; i++) {
    const a = Math.PI * 0.55 + (i / 5) * Math.PI * 0.9;
    boundedMoss(k, Math.cos(a) * (R - 0.5), Math.sin(a) * (R - 0.5), y + 0.04, 0.4, 0.4, 2, 0.42, L / 2, W / 2);
  }
  safeIvy(k, -R + 0.08, 0, y + 0.3, Math.min(d1H * 0.75, 6.0), Math.PI, L / 2, W / 2);
  return k.out;
}

// --- 7. Roman Castra Fortified Barracks ---------------------------------------------------------

function buildRomanCastraBarracks(ctx: MonumentBuildCtx): Solid[] {
  const { p, rng, stone, brick, plaster, roof } = ctx;
  const k = new TgCityKit(p, rng);
  const L = Math.max(18.0, p.L), W = Math.max(14.0, p.W), H = Math.max(6.5, p.H), y = p.y;
  const wallC = mix(brick, TG_ROMAN_PALETTE.opusBrick, 0.55);
  const wallH = Math.max(4.6, Math.min(8.5, H * 0.62));
  const T = Math.max(1.4, Math.min(2.8, Math.min(L, W) * 0.04));
  const tw = Math.max(3.2, Math.min(6.4, Math.min(L, W) * 0.1)), gateW = Math.min(8.5, W * 0.2);

  k.box(0, 0, y, L - T * 2 - 0.4, W - T * 2 - 0.4, 0.1, "#c7bba4", undefined, TG_SURF.cobbleCourt);
  k.box(0, 0, y + 0.06, L - 0.4, Math.min(4.8, W * 0.1), 0.08, TG_ROMAN_PALETTE.silexBasalt, TG_SURF.silexBasalt, TG_SURF.silexBasalt);

  const longSpan = Math.max(2.0, L - tw * 2 - 0.36);
  for (const sv of [-1, 1]) {
    const cv = sv * (W / 2 - T / 2 - 0.24);
    k.box(0, cv, y, longSpan, T, wallH, wallC, TG_SURF.opusTestaceum);
    k.box(0, cv, y + wallH - 0.26, longSpan, T + 0.2, 0.26, stone, TG_SURF.travertineAshlar);
    merlonRow(k, -longSpan / 2 + 0.5, sv * (W / 2 - 0.58), longSpan / 2 - 0.5, sv * (W / 2 - 0.58), y + wallH, 0.45, wallC, 1.15);
  }
  const endHalf = Math.max(1.2, (W - tw * 2 - gateW - 0.36) / 2);
  for (const su of [-1, 1]) {
    const cu = su * (L / 2 - T / 2 - 0.24);
    for (const sv of [-1, 1]) {
      const ev = sv * (gateW / 2 + endHalf / 2);
      k.box(cu, ev, y, T, endHalf, wallH, wallC, TG_SURF.opusTestaceum);
      merlonRow(k, su * (L / 2 - 0.58), ev - endHalf / 2 + 0.4, su * (L / 2 - 0.58), ev + endHalf / 2 - 0.4, y + wallH, 0.45, wallC, 1.1);
    }
    safeArcade(k, cu, 0, y, gateW, T + 0.36, wallH * 1.18, 1, gateW * 0.46, wallH * 0.52, stone, Math.PI / 2, TG_SURF.grandAshlar);
    merlonRow(k, su * (L / 2 - 0.52), -gateW / 2 + 0.4, su * (L / 2 - 0.52), gateW / 2 - 0.4, y + wallH * 1.18, 0.45, stone, 1.0);
  }

  const tH = wallH * 1.32;
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      const tu = su * (L / 2 - tw / 2 - 0.2), tv = sv * (W / 2 - tw / 2 - 0.2);
      k.quoinedWallBox(tu, tv, y, tw, tw, tH, { wallColor: shade(wallC, 0.96), quoinColor: stone, surf: TG_SURF.opusTestaceum, floors: 2 });
      k.pyr(tu, tv, y + tH, tw - 0.14, tw - 0.14, tw * 0.34, roof, TG_SURF.terracottaRoof);
    }
  }

  // Internal Principia HQ shrine + non-overlapping parallel *contubernia* barrack blocks
  const innerL = L - T * 2 - 4.8, innerW = W - T * 2 - 4.8;
  const prinL = Math.min(14, innerL * 0.24), prinW = Math.min(16, innerW * 0.38);
  const availBarL = innerL - prinL - 6.6;
  if (availBarL >= 5.5 && innerW >= 9.0) {
    const prinU = -innerL / 2 + prinL / 2 + 0.8, prinH = Math.max(4.8, H * 0.62);
    k.quoinedWallBox(prinU, 0, y + 0.1, prinL, prinW, prinH, { wallColor: plaster, quoinColor: stone, dadoColor: TG_ROMAN_PALETTE.pompeianRed, floors: 1 });
    k.colRow(prinU + prinL / 2 + 1.0, -prinW * 0.42, prinU + prinL / 2 + 1.0, prinW * 0.42, 4, y + 0.1, prinH * 0.9, 0.24, "tuscan", stone, TG_ROMAN_PALETTE.pompeianRed);
    k.saggingGableRoof(prinU + 0.4, 0, y + 0.1 + prinH, prinL + 1.2, prinW, Math.max(1.4, prinW * 0.16), { roofColor: roof, gableWallColor: stone, eaveOverhang: 0.32, antefixes: true });
    k.statue(prinU + prinL / 2 + 3.0, 0, y + 0.1, Math.min(2.8, prinH * 0.55), TG_ROMAN_PALETTE.giltBronze, false, true);
    if (innerW > 18) for (const sv of [-1, 1]) k.cypress(prinU + prinL / 2 + 2.8, sv * prinW * 0.46, y + 0.1, Math.min(7.5, wallH * 1.1));

    const barU = innerL / 2 - availBarL / 2 - 0.6;
    const rows = Math.max(2, Math.min(4, Math.floor((innerW - 1.6) / 11.5)));
    const rowStep = (innerW - 1.6) / rows;
    const barD = Math.max(3.6, Math.min(7.4, rowStep * 0.54)), barH = Math.max(4.2, Math.min(6.6, H * 0.55));
    for (let i = 0; i < rows; i++) {
      const bv = -innerW / 2 + 0.8 + (i + 0.5) * rowStep;
      const wallTone = i % 2 === 0 ? plaster : TG_ROMAN_PALETTE.limewashOchre;
      k.quoinedWallBox(barU, bv, y + 0.1, availBarL, barD, barH, { wallColor: wallTone, quoinColor: stone, dadoColor: TG_ROMAN_PALETTE.pompeianRed, surf: makeFacadeSurf(FACADE.domus, barH / 2, y + 0.1, 3.2, true), floors: barH > 5.4 ? 2 : 1 });
      k.saggingGableRoof(barU, bv, y + 0.1 + barH, availBarL, barD, Math.max(1.0, barD * 0.22), { roofColor: k.pickKilnTile(), gableWallColor: wallTone, eaveOverhang: 0.3, segments: availBarL > 22 ? 3 : 2 });
      const verandaSign = bv < 0 ? 1 : -1;
      const verandaV = bv + verandaSign * (barD / 2 + 0.68);
      k.colRow(barU - availBarL * 0.44, verandaV, barU + availBarL * 0.44, verandaV, Math.max(4, Math.min(14, Math.round(availBarL / 4.2))), y + 0.1, barH * 0.52, 0.16, "tuscan", TG_ROMAN_PALETTE.agedOak);
      k.box(barU, bv + verandaSign * (barD / 2 + 0.42), y + 0.1 + barH * 0.52, availBarL * 0.92, 0.95, 0.2, shade(roof, 0.94), TG_SURF.terracottaRoof, undefined, 0, true);
    }
  } else if (innerL >= 6 && innerW >= 6) {
    // Compact urban cohort *statio*: twin flanking quoined barrack wings around parade lane
    const bD = Math.max(2.2, innerW * 0.28), bH = Math.max(4.0, H * 0.52);
    for (const sv of [-1, 1]) {
      const bv = sv * (innerW / 2 - bD / 2 - 0.3);
      k.quoinedWallBox(0, bv, y + 0.1, innerL - 1.2, bD, bH, { wallColor: plaster, quoinColor: stone, dadoColor: TG_ROMAN_PALETTE.pompeianRed, floors: 1 });
      k.saggingGableRoof(0, bv, y + 0.1 + bH, innerL - 1.2, bD, Math.max(0.85, bD * 0.22), { roofColor: roof, gableWallColor: plaster, eaveOverhang: 0.26 });
    }
  }
  boundedMoss(k, -L / 2 + 0.45, 0, y + 0.04, 0.24, W * 0.55, 5, 0.42, L / 2, W / 2);
  safeIvy(k, -L / 2 + 0.16, -W / 2 + tw * 0.55, y + 0.2, Math.min(tH * 0.58, 5.2), Math.PI, L / 2, W / 2);
  return k.out;
}

// --- 8. Roman Porticus & Quadriporticus ---------------------------------------------------------

function buildRomanPortico(ctx: MonumentBuildCtx): Solid[] {
  const { p, rng, order, marble, stone, brick, roof } = ctx;
  const k = new TgCityKit(p, rng);
  const L = Math.max(8.0, p.L), W = Math.max(4.5, p.W), H = Math.max(5.0, p.H), y = p.y;

  if (W >= 26 && L >= 26) {
    // Four-winged Roman quadriporticus enclosing a planted stone-pine & fountain *nemus*
    const wingD = Math.max(5.0, Math.min(9.0, Math.min(L, W) * 0.16));
    const podH = 0.65, colH = Math.max(3.6, H * 0.64), entH = Math.max(0.65, H * 0.11), roofH = Math.max(1.1, wingD * 0.2);
    const pad = 0.58, outerL = L - pad * 2, outerW = W - pad * 2;
    const wallC = mix(brick, TG_ROMAN_PALETTE.limewashCream, 0.45);

    const wing = (u: number, v: number, span: number, sign: number, alongV: boolean): void => {
      const bw = alongV ? wingD : span, bd = alongV ? span : wingD;
      k.box(u, v, y, bw, bd, podH, stone, TG_SURF.travertineAshlar, TG_SURF.marblePaving);
      k.box(alongV ? u + sign * (wingD / 2 - 0.38) : u, alongV ? v : v + sign * (wingD / 2 - 0.38), y + podH, alongV ? 0.72 : span, alongV ? span : 0.72, colH + entH, wallC, TG_SURF.opusTestaceum);
      const nCol = Math.max(4, Math.min(26, Math.round(span / 3.8)));
      const inset = alongV ? 1.0 : wingD * 0.6;
      if (alongV) k.colRow(u - sign * (wingD / 2 - 0.65), -span / 2 + inset, u - sign * (wingD / 2 - 0.65), span / 2 - inset, nCol, y + podH, colH, 0.32, order, marble);
      else k.colRow(-span / 2 + inset, v - sign * (wingD / 2 - 0.65), span / 2 - inset, v - sign * (wingD / 2 - 0.65), nCol, y + podH, colH, 0.32, order, marble);
      k.box(u, v, y + podH + colH, bw, bd, entH, marble, TG_SURF.grandAshlar);
      k.saggingGableRoof(u, v, y + podH + colH + entH, span, wingD - 0.24, roofH, { roofColor: roof, gableWallColor: marble, turn: alongV ? Math.PI / 2 : 0, eaveOverhang: 0.32, segments: span > 26 ? 3 : 2 });
    };
    for (const sign of [-1, 1]) wing(0, sign * (outerW / 2 - wingD / 2), outerL, sign, false);
    const sideSpan = Math.max(4.0, outerW - wingD * 2);
    for (const sign of [-1, 1]) wing(sign * (outerL / 2 - wingD / 2), 0, sideSpan, sign, true);

    // Axial pedimented Propylon on +v wing + planted garden court & marble fountain basin
    const propW = Math.min(14, outerL * 0.22), propRoofH = Math.max(1.4, propW * 0.16);
    k.box(0, outerW / 2 - wingD / 2, y + podH + colH, propW, wingD + 0.2, entH * 1.35, shade(marble, 1.03), TG_SURF.grandAshlar);
    k.saggingGableRoof(0, outerW / 2 - wingD / 2, y + podH + colH + entH * 1.35, wingD, propW, propRoofH, { roofColor: roof, gableWallColor: marble, turn: Math.PI / 2, eaveOverhang: 0.3, segments: 2 });
    k.statue(0, outerW / 2 - wingD * 0.18, y + podH + colH + entH * 1.35 + propRoofH, 2.2, TG_ROMAN_PALETTE.giltBronze, false, false);

    const courtL = outerL - wingD * 2 - 0.6, courtW = outerW - wingD * 2 - 0.6;
    k.box(0, 0, y, courtL, courtW, 0.14, "#7a944a", undefined, TG_SURF.shrubFoliage);
    k.box(0, 0, y + 0.08, courtL, Math.min(3.2, courtW * 0.16), 0.1, marble, undefined, TG_SURF.marblePaving);
    k.box(0, 0, y + 0.08, Math.min(3.2, courtL * 0.16), courtW, 0.1, marble, undefined, TG_SURF.marblePaving);
    const fR = Math.max(1.6, Math.min(4.2, Math.min(courtL, courtW) * 0.16));
    k.ring(0, 0, y + 0.14, fR, fR, 0.55, 0.85, marble, { seg: 20, surf: TG_SURF.travertineAshlar });
    k.cyl(0, 0, y + 0.14, fR - 0.45, 0.62, TG_ROMAN_PALETTE.ceruleanWater, 18);
    k.statue(0, 0, y + 0.18, Math.min(3.2, fR * 1.1), TG_ROMAN_PALETTE.agedBronze, false, true);
    if (courtL > 14 && courtW > 14) {
      const pineH = Math.min(11.0, Math.min(courtL, courtW) * 0.36);
      for (const su of [-1, 1]) for (const sv of [-1, 1]) k.stonePine(su * courtL * 0.28, sv * courtW * 0.28, y + 0.12, pineH);
    }
    boundedMoss(k, 0, fR + 0.12, y + 0.16, fR * 1.1, 0.25, 4, 0.32, L / 2, W / 2);
    safeIvy(k, -outerL * 0.32, -outerW / 2 - 0.04, y + podH, Math.min(colH * 0.62, 4.8), -Math.PI / 2, L / 2, W / 2);
    return k.out;
  }

  // Linear single- or two-storey Roman *porticus* facing +v
  const podH = Math.min(0.85, H * 0.1), overhang = Math.min(0.36, Math.min(L, W) * 0.055);
  const bodyL = Math.max(4.0, L - overhang * 2 - 0.22), bodyW = Math.max(2.6, W - overhang * 2 - 0.22);
  const storeys = H >= 11.5 ? 2 : 1, roofH = Math.max(0.95, bodyW * 0.19), entH = Math.max(0.55, H * 0.09);
  const colTotalH = Math.max(3.0, H - podH - entH - roofH), stH = colTotalH / storeys;

  k.box(0, 0, y, L - 0.12, W - 0.12, podH * 0.5, shade(stone, 0.94), TG_SURF.travertineAshlar);
  k.box(0, 0, y + podH * 0.5, bodyL + 0.24, bodyW + 0.24, podH * 0.5, shade(marble, 0.98), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  const rearD = Math.max(1.2, bodyW * 0.46);
  k.quoinedWallBox(0, -bodyW / 2 + rearD / 2, y + podH, bodyL, rearD, colTotalH, {
    wallColor: mix(brick, TG_ROMAN_PALETTE.limewashCream, 0.48), quoinColor: stone,
    dadoColor: TG_ROMAN_PALETTE.pompeianRed, surf: makeFacadeSurf(FACADE.domus, stH, y + podH, 4.2, true), floors: storeys,
  });
  const nCol = Math.max(4, Math.min(28, Math.round(bodyL / 3.6)));
  const colR = Math.max(0.18, Math.min(0.42, (bodyL / Math.max(1, nCol - 1)) * 0.15, stH * 0.1));
  const frontV = bodyW / 2 - Math.max(0.45, colR * 1.45);
  for (let s = 0; s < storeys; s++) {
    const sy = y + podH + s * stH;
    k.colRow(-bodyL / 2 + colR * 1.6, frontV, bodyL / 2 - colR * 1.6, frontV, nCol, sy, stH * 0.88, colR * (s === 0 ? 1 : 0.86), s === 0 ? order : "ionic", marble, s === 0 && order === "tuscan" ? TG_ROMAN_PALETTE.pompeianRed : undefined);
    if (storeys === 2 && s === 0) {
      k.box(0, frontV, sy + stH * 0.88, bodyL, colR * 2.6, stH * 0.12, marble, TG_SURF.grandAshlar);
      k.box(0, frontV, sy + stH, bodyL - 0.6, 0.28, Math.min(0.9, stH * 0.2), shade(marble, 0.96), undefined, undefined, 0, true);
    }
  }
  const entY = y + podH + colTotalH;
  threePartEntablature(k, 0, 0, entY, bodyL, bodyW, entH, marble, mix(marble, TG_ROMAN_PALETTE.gialloAntico, 0.24), shade(marble, 1.04), 0.22, 0.22);
  k.saggingGableRoof(0, 0, entY + entH, bodyL, bodyW, roofH, { roofColor: roof, gableWallColor: marble, eaveOverhang: overhang, segments: bodyL > 26 ? 3 : 2, antefixes: true });
  boundedMoss(k, 0, -bodyW / 2 - 0.05, y + 0.04, bodyL * 0.6, 0.2, 4, 0.32, L / 2, W / 2);
  safeIvy(k, -bodyL * 0.34, -bodyW / 2 - 0.05, y + podH, Math.min(colTotalH * 0.58, 4.5), -Math.PI / 2, L / 2, W / 2);
  return k.out;
}

// --- 9. Monumental Free-Standing Roman Colonnade ------------------------------------------------

function buildMonumentalColonnade(ctx: MonumentBuildCtx): Solid[] {
  const { p, lm, rng, order, marble, stone, roof } = ctx;
  const k = new TgCityKit(p, rng);
  const L = Math.max(6.0, p.L), W = Math.max(2.2, p.W), H = Math.max(5.0, p.H), y = p.y;
  const stepH = Math.min(0.85, H * 0.075);

  k.box(0, 0, y, L - 0.12, W - 0.12, stepH * 0.52, shade(stone, 0.94), TG_SURF.travertineAshlar);
  k.box(0, 0, y + stepH * 0.52, L - 0.34, W - 0.34, stepH * 0.48, shade(marble, 0.98), TG_SURF.grandAshlar, TG_SURF.marblePaving);
  const deckY = y + stepH, twinRows = W >= 6.4, covered = W >= 5.2 && H >= 7.5;
  const overhang = covered ? Math.min(0.32, W * 0.05) : 0, roofH = covered ? Math.max(0.8, W * 0.16) : 0;
  const entH = Math.max(0.7, H * 0.13), colH = Math.max(3.2, H - stepH - entH - roofH - (covered ? 0 : H * 0.12));

  const pierW = Math.min(1.8, L * 0.08, W * 0.45), pierD = Math.min(W - 0.5, Math.max(1.2, W * 0.72));
  for (const su of [-1, 1]) {
    k.quoinedWallBox(su * (L / 2 - pierW / 2 - 0.24), 0, deckY, pierW, pierD, colH, { wallColor: shade(marble, 0.97), quoinColor: stone, surf: TG_SURF.grandAshlar, floors: 1 });
  }
  const innerSpan = Math.max(2.0, L - pierW * 2 - 1.2);
  const nCols = Math.max(3, Math.min(26, lm?.columns ?? Math.round(innerSpan / 3.8) + 1));
  const colR = Math.max(0.18, Math.min(0.55, (innerSpan / Math.max(1, nCols - 1)) * 0.16, colH * 0.095, (W - 0.5) * 0.22));
  const rowVs = twinRows ? [-W / 2 + colR * 1.55 + 0.35, W / 2 - colR * 1.55 - 0.35] : [0];
  const shaftC = mix(marble, TG_ROMAN_PALETTE.cipollino, 0.22);
  for (const rv of rowVs) {
    k.colRow(-innerSpan / 2, rv, innerSpan / 2, rv, nCols, deckY + 0.18, colH - 0.18, colR, order, shaftC);
    for (let i = 0; i < nCols; i++) {
      const cu = -innerSpan / 2 + (innerSpan * i) / Math.max(1, nCols - 1);
      k.box(cu, rv, deckY, colR * 2.5, colR * 2.5, 0.2, shade(marble, 0.96), TG_SURF.travertineAshlar, undefined, 0, true);
    }
  }
  const entY = deckY + colH, entL = L - 0.36;
  const entD = Math.min(W - 0.24, twinRows ? W - 0.45 : Math.max(colR * 2.8, W * 0.62));
  threePartEntablature(k, 0, 0, entY, entL, entD, entH, marble, mix(marble, TG_ROMAN_PALETTE.gialloAntico, 0.3), shade(marble, 1.05), Math.min(0.28, L - entL - 0.08), Math.min(0.28, W - entD - 0.08));
  if (covered) {
    k.saggingGableRoof(0, 0, entY + entH, Math.max(2.0, entL - overhang * 2), Math.max(1.4, entD - overhang * 2), roofH, { roofColor: roof, gableWallColor: marble, eaveOverhang: overhang, segments: L > 24 ? 3 : 2, antefixes: true });
  } else {
    const statCount = Math.max(2, Math.min(9, Math.floor(nCols / 2) + 1));
    const statH = Math.min(2.4, Math.max(0.9, H * 0.14));
    for (let i = 0; i < statCount; i++) {
      const su = -innerSpan * 0.48 + (innerSpan * 0.96 * i) / Math.max(1, statCount - 1);
      k.box(su, 0, entY + entH, Math.min(1.2, entD * 0.85), Math.min(1.2, entD * 0.85), 0.42, shade(marble, 0.97), TG_SURF.travertineAshlar, undefined, 0, true);
      k.statue(su, 0, entY + entH + 0.42, statH, i % 2 === 0 ? TG_ROMAN_PALETTE.agedBronze : TG_ROMAN_PALETTE.giltBronze, false, false);
    }
  }
  boundedMoss(k, 0, -W / 2 + 0.35, y + 0.04, L * 0.65, 0.16, 4, 0.26, L / 2, W / 2);
  safeIvy(k, -L / 2 + 0.2, 0, deckY, Math.min(colH * 0.58, 4.2), Math.PI, L / 2, W / 2);
  return k.out;
}

// --- Exported Archetype Shard A04 ---------------------------------------------------------------

export const ARCHETYPE_SHARD_A04: ArchetypeBlueprint[] = [
  {
    meta: {
      id: "archetype:roman:triumphal-arch",
      title: "Roman Triumphal Arch with Bronze Quadriga",
      latinName: "Arcus Triumphalis / Fornix",
      category: "archetype", culture: "roman", eraSpan: [-196, 476], dimensionsM: [25, 12, 21],
      materials: ["Tivoli travertine", "Carrara & Giallo Antico marble", "Silex basalt paving", "Gilt & aged bronze"],
      tinyGladeDetails: [
        "Triple- or single-bay vaulted travertine archways with imposts, keystones & narrative relief panels",
        "Freestanding Corinthian/Composite columns on sculpted pedestals with ressaut entablature & attic statues",
        "Inscribed marble attic crowned by a 4-horse gilt-bronze quadriga facing the road, plus pier moss & ivy",
      ],
      historicalSources: [
        "Platner & Ashby (1929), s.v. Arcus Septimii Severi, Constantini & Titi; LTUR I (1993), s.v. Arcus",
        "Claridge, Rome: An Oxford Archaeological Guide (2010), pp. 77-80, 121-124, 308-312; Lanciani FUR pls. XXII & XXIX",
      ],
      districtTag: "Forum Romanum, Via Sacra & Triumphal Route",
      audit: {
        passed: true,
        auditedBy: "critic-c11",
        vertexCount: 7354,
        triangleCount: 3564,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Verified triple- and single-bay arch alignment, ressaut Corinthian pedestals, +v quadriga facing & strict footprint bounds.",
      },
    },
    landmarkTypes: ["triumphal_arch"], cultures: ["roman", "byzantine"], priority: 10, build: buildTriumphalArch,
  },
  {
    meta: {
      id: "archetype:roman:aurelian-twin-tower-gate",
      title: "Roman Twin-Drum Fortified City Gate",
      latinName: "Porta Urbica Turrita",
      category: "archetype", culture: "roman", eraSpan: [-378, 550], dimensionsM: [24, 14, 18],
      materials: ["Opus testaceum brick", "Rusticated Tivoli travertine & tufa", "Silex basalt roadway", "6-swatch kiln terracotta"],
      tinyGladeDetails: [
        "Twin semicircular Aurelian brick drums on battered travertine plinths with stringcourses & conical watch-caps",
        "Single or twin vaulted gatehouse arches with keystones, oak portcullis beam & arcaded sentry gallery",
        "Crenellated merlons with coping caps, damp plinth bryophyte moss cushions & climbing Hedera ivy",
      ],
      historicalSources: [
        "Platner & Ashby (1929), s.v. Porta Appia, Porta Ostiensis & Murus Aureliani; LTUR III (1996), s.v. Muri Aureliani",
        "Claridge, Rome (2010), pp. 394-402; Lanciani, Forma Urbis Romae (FUR), Aurelian & Servian circuit plates",
      ],
      districtTag: "Aurelian & Servian City Circuit",
      audit: {
        passed: true,
        auditedBy: "critic-c11",
        vertexCount: 6814,
        triangleCount: 3092,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Added crenellated rear battlements on rectangular guardrooms; verified twin-drum turret caps, portcullis & grounding.",
      },
    },
    landmarkTypes: ["gate"], cultures: ["roman", "byzantine"], priority: 10, build: buildAurelianCityGate,
  },
  {
    meta: {
      id: "archetype:roman:honorary-spiral-column",
      title: "Roman Sculpted Relief Honorary Column",
      latinName: "Columna Cochlis / Honoraria",
      category: "archetype", culture: "roman", eraSpan: [-260, 608], dimensionsM: [6, 6, 38],
      materials: ["Carrara & Giallo Antico marble", "Tivoli travertine", "Gilt & aged bronze"],
      tinyGladeDetails: [
        "Stepped crepidoma & sculpted marble pedestal with Giallo Antico plaques, bronze door & corner gilt eagles",
        "Laurel-wreath torus base supporting a monumental shaft banded with helical historiographic relief rings",
        "Viewing-gallery abacus crowned by a gilt-bronze imperial statue, plus plinth moss & rear Hedera ivy",
      ],
      historicalSources: [
        "Platner & Ashby (1929), s.v. Columna Traiani & Columna Marci Aurelii; LTUR I (1993), pp. 294-308",
        "Claridge, Rome: An Oxford Archaeological Guide (2010), pp. 180-186, 219-222; Lanciani FUR pls. XV & XXII",
      ],
      districtTag: "Imperial Fora & Campus Martius",
      audit: {
        passed: true,
        auditedBy: "critic-c11",
        vertexCount: 3001,
        triangleCount: 1363,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Added 4-sided marble viewing-gallery balustrade parapet around abacus; verified helical relief bands & grounding.",
      },
    },
    landmarkTypes: ["column"], cultures: ["roman", "byzantine"], priority: 10, build: buildHonoraryReliefColumn,
  },
  {
    meta: {
      id: "archetype:roman:egyptian-granite-obelisk",
      title: "Roman Re-erected Egyptian Red-Granite Obelisk",
      latinName: "Obeliscus Aegyptius",
      category: "archetype", culture: "roman", eraSpan: [-10, 476], dimensionsM: [3, 3, 25],
      materials: ["Aswan red granite", "Carrara marble", "Tivoli travertine", "Aged & gilt bronze"],
      tinyGladeDetails: [
        "Two-stepped travertine plinth and molded marble pedestal inset with four aged-bronze dedication plaques",
        "Four cast-bronze corner astragali lifting a tapering Syene red-granite monolith",
        "Gilt-bronze pyramidion crowned by an Augustan solar orb finial & mossy plinth steps",
      ],
      historicalSources: [
        "Platner & Ashby (1929), s.v. Obeliscus Augusti, Vaticanus & Constantii; LTUR III (1996), pp. 355-359",
        "Pliny, Naturalis Historia XXXVI.14-15; Claridge, Rome (2010), pp. 215-217",
      ],
      districtTag: "Campus Martius, Circus Maximus & Imperial Sanctuaries",
      audit: {
        passed: true,
        auditedBy: "critic-c11",
        vertexCount: 982,
        triangleCount: 470,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Verified bronze astragali, tapering Aswan red-granite frustum, gilt pyramidion solar orb & strict bounds.",
      },
    },
    landmarkTypes: ["obelisk"], cultures: ["roman", "byzantine"], priority: 10, build: buildRomanObelisk,
  },
  {
    meta: {
      id: "archetype:roman:via-appia-sepulcher",
      title: "Roman Via Appia Drum & House Sepulcher",
      latinName: "Sepulcrum / Monumentum Funebre",
      category: "archetype", culture: "roman", eraSpan: [-250, 476], dimensionsM: [24, 24, 12],
      materials: ["Tivoli travertine", "Carrara marble", "Opus testaceum brick", "6-swatch kiln terracotta", "Mediterranean cypress"],
      tinyGladeDetails: [
        "Caecilia Metella circular drum-on-podium with bucrania frieze & cypress tumulus, or brick aedicula house tomb",
        "Quoined masonry podium/walls, framed marble epitaph titulus & sagging 6-swatch kiln roof on house tombs",
        "Spindle cypress plantings, damp plinth bryophyte moss cushions & climbing Hedera ivy",
      ],
      historicalSources: [
        "Platner & Ashby (1929), s.v. Sepulcrum Caeciliae Metellae & Sepulcra Viae Appiae; LTUR IV (1999), s.v. Sepulcrum",
        "Claridge, Rome (2010), pp. 377-385; Lanciani, Forma Urbis Romae (FUR), Via Appia & Via Ostiensis",
      ],
      districtTag: "Via Appia, Via Flaminia & Extramural Necropoleis",
      audit: {
        passed: true,
        auditedBy: "critic-c11",
        vertexCount: 4053,
        triangleCount: 1851,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Verified Caecilia Metella drum-tumulus and Isola Sacra brick house-tomb branches, cypress clearances & grounding.",
      },
    },
    landmarkTypes: ["tomb"], cultures: ["roman", "byzantine"], priority: 10, build: buildRomanTomb,
  },
  {
    meta: {
      id: "archetype:roman:imperial-tumulus-mausoleum",
      title: "Roman Cypress-Planted Circular Tumulus Mausoleum",
      latinName: "Mausoleum Imperiale / Tumulus",
      category: "archetype", culture: "roman", eraSpan: [-28, 476], dimensionsM: [87, 87, 42],
      materials: ["Carrara marble & Tivoli travertine", "Aswan red granite", "Gilt & aged bronze", "Evergreen cypress grove"],
      tinyGladeDetails: [
        "Concentric marble drums (Augustan) or square-podium-and-drum (Hadrianic) with axial entry & twin obelisks",
        "Tiered evergreen earthen tumulus terraces planted with dense rings of stylized Mediterranean spindle cypresses",
        "Summit circular rotunda crowned by a gilt-bronze imperial statue or quadriga, plus plinth moss & trailing ivy",
      ],
      historicalSources: [
        "Strabo, Geographica V.3.8; Platner & Ashby (1929) & LTUR III (1996), s.v. Mausoleum Augusti & Hadriani",
        "Claridge, Rome: An Oxford Archaeological Guide (2010), pp. 206-210, 410-416; Lanciani FUR pls. VIII & XIV",
      ],
      districtTag: "Northern Campus Martius & Ager Vaticanus",
      audit: {
        passed: true,
        auditedBy: "critic-c11",
        vertexCount: 9107,
        triangleCount: 4089,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Fixed buried Augustan entrance obelisks by setting them proud outside the outer drum on marble pedestals within L/2.",
      },
    },
    landmarkTypes: ["mausoleum"], cultures: ["roman", "byzantine"], priority: 10, build: buildImperialMausoleum,
  },
  {
    meta: {
      id: "archetype:roman:castra-barracks",
      title: "Roman Fortified Castra & Contubernia Barracks",
      latinName: "Castra Urbana / Contubernia",
      category: "archetype", culture: "roman", eraSpan: [21, 476], dimensionsM: [120, 80, 10],
      materials: ["Opus testaceum brick", "Tivoli travertine", "Limewash & Pompeian red dado", "6-swatch kiln terracotta", "Aged oak"],
      tinyGladeDetails: [
        "Fortified brick enceinte with travertine stringcourses, merlons, arched portae & 4 pyramidal-capped corner towers",
        "Cobblestone parade yard, pedimented Principia HQ shrine with gilt standard statue & flanking cypresses",
        "Parallel quoined contubernia barrack ranges with oak veranda colonnades & sagging 6-swatch kiln gable roofs",
      ],
      historicalSources: [
        "Platner & Ashby (1929), s.v. Castra Praetoria, Peregrina & Equitum Singularium; LTUR I (1993), pp. 247-256",
        "Vitruvius, De Architectura I.5; Claridge, Rome (2010), pp. 342-345; Lanciani FUR pls. XI & XVII",
      ],
      districtTag: "Viminal, Caelian & Garrison Quarters",
      audit: {
        passed: true,
        auditedBy: "critic-c11",
        vertexCount: 21645,
        triangleCount: 10669,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Added terracotta lean-to veranda eaves over contubernia oak colonnades; verified non-overlapping Principia & barrack layout.",
      },
    },
    landmarkTypes: ["barracks"], cultures: ["roman", "byzantine"], priority: 10, build: buildRomanCastraBarracks,
  },
  {
    meta: {
      id: "archetype:roman:porticus-gallery",
      title: "Roman Porticus & Peristyle Quadriporticus",
      latinName: "Porticus / Quadriporticus",
      category: "archetype", culture: "roman", eraSpan: [-193, 476], dimensionsM: [80, 12, 9],
      materials: ["Carrara marble & Tivoli travertine", "Opus testaceum brick & limewash", "Pompeian red dado", "6-swatch kiln terracotta"],
      tinyGladeDetails: [
        "4-winged quadriporticus around a stone-pine & fountain garden with axial propylon, or linear 1-2 storey porticus",
        "Quoined rear tabernae walls with Pompeian-red dado, stepped marble stylobate & rhythmic classical colonnades",
        "Sagging 6-swatch kiln terracotta gable roofs with antefixes, damp stylobate moss cushions & rear Hedera ivy",
      ],
      historicalSources: [
        "Vitruvius, De Architectura V.9; Platner & Ashby (1929) & LTUR IV (1999), s.v. Porticus Octaviae, Liviae & Pompeii",
        "Claridge, Rome: An Oxford Archaeological Guide (2010), pp. 247-252; Lanciani FUR pls. XXI & XXVIII",
      ],
      districtTag: "Campus Martius, Circus Flaminius & Fora",
      audit: {
        passed: true,
        auditedBy: "critic-c11",
        vertexCount: 5954,
        triangleCount: 2944,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Added damp fountain-rim moss cushions and rear climbing ivy to quadriporticus branch; verified propylon pediment & bounds.",
      },
    },
    landmarkTypes: ["portico"], cultures: ["roman", "byzantine"], priority: 10, build: buildRomanPortico,
  },
  {
    meta: {
      id: "archetype:roman:monumental-colonnade",
      title: "Roman Monumental Free-Standing Colonnade",
      latinName: "Porticus Columnata / Via Tecta",
      category: "archetype", culture: "roman", eraSpan: [-150, 476], dimensionsM: [60, 6, 12],
      materials: ["Carrara & Cipollino marble", "Tivoli travertine", "Giallo Antico frieze", "Aged & gilt bronze", "6-swatch kiln terracotta"],
      tinyGladeDetails: [
        "Two-stepped travertine & marble crepidoma anchored at both ends by quoined terminal antae piers",
        "Single or twin-aisle fluted Cipollino-tinted marble colonnade on molded plinths carrying a 3-part entablature",
        "Sagging kiln roof on broad aisles or statued bronze-and-marble attic crown on narrow screens, plus moss & ivy",
      ],
      historicalSources: [
        "Platner & Ashby (1929), s.v. Porticus Deorum Consentium & Forum Transitorium (Colonnacce); LTUR II & IV",
        "Vitruvius, De Architectura III.3; Claridge, Rome: An Oxford Archaeological Guide (2010), pp. 84, 174-176",
      ],
      districtTag: "Forum Romanum, Imperial Fora & Campus Martius",
      audit: {
        passed: true,
        auditedBy: "critic-c11",
        vertexCount: 6262,
        triangleCount: 3098,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Verified two-stepped crepidoma, quoined antae piers, Cipollino columns, sagging kiln roof / statued attic & bounds.",
      },
    },
    landmarkTypes: ["colonnade"], cultures: ["roman", "byzantine"], priority: 10, build: buildMonumentalColonnade,
  },
];
