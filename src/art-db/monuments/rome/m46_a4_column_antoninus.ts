// Tiny Glade Bespoke Rome Monument Shard `m46` — Campus Martius Imperial Precinct
// 1. Column of Antoninus Pius (`a4-column-antoninus`, AD 161–1703)
// 2. Horologium of Augustus / Montecitorio Obelisk (`a4-horologium`, 10 BC–1748)
// 3. Ara Pacis Augustae on its original site (`a4-ara-pacis`, 9 BC–1938)

import { TgCityKit, TG_ROMAN_PALETTE, TG_SURF } from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { mix, shade, type Solid } from "@/worlds/cities/engine/solids";

const ASWAN_RED_GRANITE = "#b5745d";
const ASWAN_ROSE_LIGHT = "#c68971";
const LUNA_MARBLE_WARM = "#efe8da";
const RELIEF_SHADOW = "#ddd2bd";
const LAUREL_DARK = "#3f6334";
const LAUREL_BRIGHT = "#557d41";

/**
 * 1. Column of Antoninus Pius (*Columna Antonini Pii*, AD 161).
 * Unfluted monolithic Egyptian red Aswan granite shaft atop the Vatican-preserved white Luna marble
 * pedestal (Apotheosis of Antoninus & Faustina, twin *decursio* reliefs, dedicatory tabula),
 * crowned with a Corinthian marble capital and gilded bronze statue of Divus Antoninus Pius.
 */
function buildColumnOfAntoninusPius(ctx: MonumentBuildCtx): Solid[] {
  const { p, rng } = ctx;
  const L = Math.max(1.0, p.L);
  const W = Math.max(1.0, p.W);
  const H = Math.max(4.0, p.H);
  const y = p.y;
  const foot = Math.min(L, W);
  const k = new TgCityKit(p, rng);

  const trav = TG_ROMAN_PALETTE.travertine;
  const marb = TG_ROMAN_PALETTE.carraraMarble;
  const warm = LUNA_MARBLE_WARM;
  const gilt = TG_ROMAN_PALETTE.giltBronze;
  const bronze = TG_ROMAN_PALETTE.agedBronze;
  const granite = mix(ASWAN_RED_GRANITE, ctx.stone, 0.14);

  // Stepped travertine & marble precinct platform with corner *cippi* bollards & bronze rails
  const s1H = H * 0.024;
  const s2H = H * 0.02;
  const s3H = H * 0.018;
  k.box(0, 0, y, foot * 0.96, foot * 0.96, s1H, shade(trav, 0.94), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  k.box(0, 0, y + s1H, foot * 0.84, foot * 0.84, s2H, trav, TG_SURF.grandAshlar, TG_SURF.marblePaving);
  k.box(0, 0, y + s1H + s2H, foot * 0.72, foot * 0.72, s3H, warm, TG_SURF.travertineAshlar, TG_SURF.marblePaving);

  const cOff = foot * 0.425;
  const cW = Math.max(0.14, foot * 0.048);
  const cH = Math.min(0.88, H * 0.044);
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      k.box(su * cOff, sv * cOff, y + s1H, cW, cW, cH, marb, TG_SURF.travertineAshlar, undefined, 0, true);
      k.dome(su * cOff, sv * cOff, y + s1H + cH, cW * 0.45, cW * 0.35, bronze, 7, undefined, true);
    }
  }
  const railLen = Math.max(0.2, cOff * 2 - cW);
  for (const s of [-1, 1]) {
    k.box(0, s * cOff, y + s1H + cH * 0.62, railLen, 0.06, 0.07, bronze, undefined, undefined, 0, true);
    k.box(s * cOff, 0, y + s1H + cH * 0.62, 0.06, railLen, 0.07, bronze, undefined, undefined, 0, true);
  }

  // Molded Vatican Luna marble pedestal base, sculpted die & overhanging cornice
  const pedBaseY = y + s1H + s2H + s3H;
  const pedBaseH = H * 0.036;
  const pedDieH = H * 0.136;
  const pedCapH = H * 0.038;
  const dieW = foot * 0.54;
  const mouldW = foot * 0.63;

  k.box(0, 0, pedBaseY, mouldW, mouldW, pedBaseH * 0.56, shade(marb, 0.96), TG_SURF.grandAshlar);
  k.frustum(0, 0, pedBaseY + pedBaseH * 0.56, mouldW * 0.96, mouldW * 0.96, pedBaseH * 0.44, dieW * 1.03, dieW * 1.03, marb, TG_SURF.travertineAshlar);

  const dieY = pedBaseY + pedBaseH;
  k.box(0, 0, dieY, dieW, dieW, pedDieH, marb, TG_SURF.grandAshlar);

  const pilW = Math.max(0.12, dieW * 0.08);
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      k.box(su * (dieW / 2 - pilW * 0.35), sv * (dieW / 2 - pilW * 0.35), dieY + 0.06, pilW, pilW, pedDieH - 0.12, shade(marb, 1.04), undefined, undefined, 0, true);
    }
  }

  // Four carved relief faces: +u inscription tabula, -u winged Aion Apotheosis, +/-v Decursio parades
  const pSpan = dieW * 0.72;
  const pH = pedDieH * 0.74;
  const pY = dieY + pedDieH * 0.13;
  const fOff = dieW / 2 + 0.03;

  k.box(fOff, 0, pY, 0.08, pSpan, pH, RELIEF_SHADOW, undefined, undefined, 0, true);
  k.box(fOff + 0.04, 0, pY + pH * 0.08, 0.05, pSpan * 0.86, pH * 0.84, warm, undefined, undefined, 0, true);
  for (let row = 0; row < 4; row++) {
    k.box(fOff + 0.07, 0, pY + pH * (0.24 + row * 0.17), 0.03, pSpan * (0.7 - row * 0.06), 0.06, bronze, undefined, undefined, 0, true);
  }

  k.box(-fOff, 0, pY, 0.08, pSpan, pH, RELIEF_SHADOW, undefined, undefined, 0, true);
  k.box(-fOff - 0.05, 0, pY + pH * 0.18, 0.09, pSpan * 0.24, pH * 0.62, marb, undefined, undefined, 0, true);
  for (const sv of [-1, 1]) {
    k.box(-fOff - 0.05, sv * pSpan * 0.25, pY + pH * 0.56, 0.08, pSpan * 0.28, pH * 0.24, warm, undefined, undefined, 0, true);
    k.box(-fOff - 0.05, sv * pSpan * 0.3, pY + pH * 0.08, 0.09, pSpan * 0.22, pH * 0.22, shade(marb, 0.96), undefined, undefined, 0, true);
  }

  for (const sv of [-1, 1]) {
    const pv = sv * fOff;
    k.box(0, pv, pY, pSpan, 0.08, pH, RELIEF_SHADOW, undefined, undefined, 0, true);
    const nRiders = 5;
    for (let i = 0; i < nRiders; i++) {
      const a = (i / Math.max(1, nRiders)) * Math.PI * 2;
      k.box(Math.cos(a) * pSpan * 0.28, pv + sv * 0.05, pY + pH * 0.44 + Math.sin(a) * pH * 0.24, pSpan * 0.14, 0.08, pH * 0.22, warm, undefined, undefined, 0, true);
    }
    k.box(0, pv + sv * 0.05, pY + pH * 0.34, pSpan * 0.22, 0.09, pH * 0.34, marb, undefined, undefined, 0, true);
  }

  const capY = dieY + pedDieH;
  k.frustum(0, 0, capY, dieW * 1.02, dieW * 1.02, pedCapH * 0.42, mouldW * 1.02, mouldW * 1.02, shade(marb, 0.98), TG_SURF.travertineAshlar);
  k.box(0, 0, capY + pedCapH * 0.42, mouldW * 1.04, mouldW * 1.04, pedCapH * 0.36, shade(marb, 1.04), TG_SURF.grandAshlar, TG_SURF.marblePaving);
  k.box(0, 0, capY + pedCapH * 0.78, dieW * 0.84, dieW * 0.84, pedCapH * 0.22, marb);

  // Attic marble torus-scotia-torus base & smooth unfluted Aswan red-granite monolith
  const atticY = capY + pedCapH;
  const atticH = H * 0.036;
  const rShaft = Math.min(foot * 0.16, H * 0.048);
  k.cyl(0, 0, atticY, rShaft * 1.38, atticH * 0.36, marb, 20, rShaft * 1.32, TG_SURF.travertineAshlar);
  k.cyl(0, 0, atticY + atticH * 0.36, rShaft * 1.18, atticH * 0.32, shade(marb, 0.93), 20, rShaft * 1.24);
  k.cyl(0, 0, atticY + atticH * 0.68, rShaft * 1.24, atticH * 0.32, shade(marb, 1.03), 20, rShaft * 1.06);

  const shaftY = atticY + atticH;
  const shaftH = H * 0.5;
  const rMid = rShaft * 0.965;
  const rTop = rShaft * 0.86;
  k.cyl(0, 0, shaftY, rShaft, shaftH * 0.38, granite, 24, rMid, TG_SURF.grandAshlar);
  k.cyl(0, 0, shaftY + shaftH * 0.38, rMid, shaftH * 0.59, shade(granite, 1.03), 24, rTop, TG_SURF.grandAshlar);
  k.cyl(0, 0, shaftY + shaftH * 0.97, rTop * 1.09, shaftH * 0.03, gilt, 20, rTop * 1.09, undefined, undefined, true);

  // Corinthian marble capital, bronze parapet ring & gilded bronze Divus Antoninus Pius (RIC III 1269)
  const capColY = shaftY + shaftH;
  const capColH = H * 0.076;
  k.cyl(0, 0, capColY, rTop * 1.04, capColH * 0.38, warm, 16, rTop * 1.28, TG_SURF.travertineAshlar);
  k.cyl(0, 0, capColY + capColH * 0.38, rTop * 1.22, capColH * 0.36, marb, 16, rTop * 1.52, TG_SURF.travertineAshlar);
  const abacusW = Math.min(foot * 0.54, rTop * 3.15);
  k.box(0, 0, capColY + capColH * 0.74, abacusW, abacusW, capColH * 0.26, shade(marb, 1.04), TG_SURF.grandAshlar, TG_SURF.marblePaving);
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      k.dome(su * abacusW * 0.45, sv * abacusW * 0.45, capColY + capColH * 0.62, rTop * 0.24, rTop * 0.22, gilt, 7, undefined, true);
    }
  }

  const drumY = capColY + capColH;
  const drumH = H * 0.026;
  const statueH = Math.max(0.8, H - (drumY - y) - drumH);
  k.cyl(0, 0, drumY, rTop * 0.92, drumH, marb, 16, rTop * 0.86, TG_SURF.grandAshlar);
  k.ring(0, 0, drumY + drumH * 0.2, abacusW * 0.46, abacusW * 0.46, 0.08, drumH * 0.9, bronze, { seg: 16, detail: true });
  k.statue(0, 0, drumY + drumH, statueH, gilt, false, false);
  k.cyl(rTop * 0.34, 0, drumY + drumH + statueH * 0.16, 0.045, statueH * 0.76, gilt, 6, 0.04, undefined, undefined, true);
  k.dome(rTop * 0.34, 0, drumY + drumH + statueH * 0.92, 0.12, 0.14, gilt, 6, undefined, true);

  // Damp travertine step moss cushions (on exposed step 1 & step 3 ledges) & sheltered die Hedera ivy
  const mossR = Math.min(0.22, foot * 0.038);
  k.mossCushions(-foot * 0.445, -foot * 0.34, y + s1H + 0.02, foot * 0.05, foot * 0.16, 2, mossR);
  k.mossCushions(foot * 0.445, -foot * 0.34, y + s1H + 0.02, foot * 0.05, foot * 0.16, 2, mossR);
  k.mossCushions(-foot * 0.335, -foot * 0.335, pedBaseY + 0.02, foot * 0.05, foot * 0.05, 2, mossR * 0.88);
  if (foot >= 4.8) {
    k.climbingIvy(-dieW / 2 - 0.02, -dieW * 0.22, dieY + 0.06, pedDieH * 0.82, Math.PI);
  }

  return k.out;
}

/**
 * 2. Horologium of Augustus (*Solarium Augusti* / Obelisk of Psamtik II, 10 BC).
 * Heliopolitan red Aswan granite obelisk erected as the Campus Martius meridian gnomon (Pliny
 * NH 36.71–73; Buchner 1982): travertine meridian pavement with gilt-bronze meridian line &
 * solstice ticks, CIL VI 702 marble pedestal, bronze astragal supports, hieroglyph-banded shaft,
 * burnished pyramidion, and Novius Facundus's gilt-bronze solar globe (*pila*).
 */
function buildHorologiumAugusti(ctx: MonumentBuildCtx): Solid[] {
  const { p, rng } = ctx;
  const L = Math.max(1.0, p.L);
  const W = Math.max(1.0, p.W);
  const H = Math.max(5.0, p.H);
  const y = p.y;
  const foot = Math.min(L, W);
  const k = new TgCityKit(p, rng);

  const trav = TG_ROMAN_PALETTE.travertine;
  const marb = TG_ROMAN_PALETTE.carraraMarble;
  const gilt = TG_ROMAN_PALETTE.giltBronze;
  const bronze = TG_ROMAN_PALETTE.agedBronze;
  const granite = mix(ASWAN_RED_GRANITE, ASWAN_ROSE_LIGHT, 0.22);

  // Buchner-excavated travertine meridian pavement with recessed rain channel & bronze dial inlays
  const paveH = Math.min(0.45, H * 0.02);
  const paveW = L * 0.96;
  const paveD = W * 0.96;
  k.box(0, 0, y, paveW, paveD, paveH, trav, TG_SURF.travertineAshlar, TG_SURF.marblePaving);

  const curbT = Math.min(paveW * 0.08, Math.max(0.1, foot * 0.04));
  for (const sv of [-1, 1]) {
    k.box(0, sv * (paveD / 2 - curbT / 2), y + paveH, paveW, curbT, 0.07, shade(trav, 0.88), TG_SURF.travertineAshlar, undefined, 0, true);
  }
  for (const su of [-1, 1]) {
    k.box(su * (paveW / 2 - curbT / 2), 0, y + paveH, curbT, Math.max(0.1, paveD - curbT * 2), 0.07, shade(trav, 0.88), TG_SURF.travertineAshlar, undefined, 0, true);
  }

  // Longitudinal gilt-bronze meridian axis (+u/-u) & 7 solstice/equinox transverse graduations
  const lineLen = Math.max(0.4, paveW - curbT * 2.4);
  k.box(0, 0, y + paveH + 0.01, lineLen, Math.max(0.06, foot * 0.022), 0.05, gilt, undefined, undefined, 0, true);
  const tickCount = 7;
  const tickSpan = Math.min(paveD * 0.72, foot * 0.76);
  for (let i = 0; i < tickCount; i++) {
    const t = i / Math.max(1, tickCount - 1) - 0.5;
    const tu = t * (lineLen * 0.86);
    const major = i === 0 || i === 3 || i === 6;
    k.box(tu, 0, y + paveH + 0.015, major ? 0.09 : 0.06, major ? tickSpan : tickSpan * 0.62, 0.045, major ? gilt : bronze, undefined, undefined, 0, true);
    if (foot >= 4.2 && Math.abs(t) > 0.16) {
      for (const sv of [-1, 1]) {
        k.box(tu, sv * (tickSpan * 0.42), y + paveH + 0.015, 0.24, 0.16, 0.04, bronze, undefined, undefined, 0, true);
      }
    }
  }

  // Stepped travertine plinth & inscribed Augustan Luna marble pedestal (CIL VI 702)
  const stepH = H * 0.042;
  const pedDieH = H * 0.115;
  const pedCapH = H * 0.026;
  const step1W = Math.min(foot * 0.74, 4.4);
  const step2W = step1W * 0.86;
  const dieW = step1W * 0.72;

  const s1Y = y + paveH;
  k.box(0, 0, s1Y, step1W, step1W, stepH * 0.54, shade(trav, 0.96), TG_SURF.grandAshlar, TG_SURF.marblePaving);
  k.box(0, 0, s1Y + stepH * 0.54, step2W, step2W, stepH * 0.46, LUNA_MARBLE_WARM, TG_SURF.travertineAshlar, TG_SURF.marblePaving);

  const dieY = s1Y + stepH;
  k.box(0, 0, dieY, dieW, dieW, pedDieH, marb, TG_SURF.grandAshlar);

  const tabW = dieW * 0.68;
  const tabH = pedDieH * 0.66;
  const tabY = dieY + pedDieH * 0.17;
  for (const s of [-1, 1]) {
    k.box(s * (dieW / 2 + 0.025), 0, tabY, 0.06, tabW, tabH, RELIEF_SHADOW, undefined, undefined, 0, true);
    k.box(0, s * (dieW / 2 + 0.025), tabY, tabW, 0.06, tabH, RELIEF_SHADOW, undefined, undefined, 0, true);
    k.box(s * (dieW / 2 + 0.05), 0, tabY + tabH * 0.52, 0.03, tabW * 0.76, 0.07, gilt, undefined, undefined, 0, true);
    k.box(0, s * (dieW / 2 + 0.05), tabY + tabH * 0.52, tabW * 0.76, 0.03, 0.07, gilt, undefined, undefined, 0, true);
  }

  // Molded pedestal cornice & four Roman bronze corner *astragali* supporting the monolith
  const pedTopY = dieY + pedDieH;
  k.frustum(0, 0, pedTopY, dieW * 1.02, dieW * 1.02, pedCapH * 0.45, step2W * 0.95, step2W * 0.95, shade(marb, 1.02));
  k.box(0, 0, pedTopY + pedCapH * 0.45, step2W * 0.97, step2W * 0.97, pedCapH * 0.55, shade(marb, 1.05), TG_SURF.travertineAshlar, TG_SURF.marblePaving);

  const shaftBot = Math.min(dieW * 0.74, 2.25);
  const shaftTop = shaftBot * 0.64;
  const astY = pedTopY + pedCapH;
  const astH = Math.max(0.18, H * 0.015);
  const astSize = Math.max(0.14, shaftBot * 0.22);
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      k.box(su * shaftBot * 0.36, sv * shaftBot * 0.36, astY, astSize, astSize, astH, bronze, undefined, undefined, 0, true);
    }
  }
  k.box(0, 0, astY, shaftBot * 0.62, shaftBot * 0.62, astH, shade(marb, 0.92), undefined, undefined, 0, true);

  // Monolithic red Aswan granite shaft of Psamtik II with vertical hieroglyphic cartouche bands
  const shaftY = astY + astH;
  const pyrH = H * 0.088;
  const globeZoneH = H * 0.054;
  const shaftH = Math.max(2.0, H - (shaftY - y) - pyrH - globeZoneH);
  k.frustum(0, 0, shaftY, shaftBot, shaftBot, shaftH, shaftTop, shaftTop, granite, TG_SURF.grandAshlar);

  const bandC = mix(granite, TG_ROMAN_PALETTE.gialloAntico, 0.26);
  k.frustum(0, 0, shaftY + shaftH * 0.04, shaftBot + 0.05, shaftBot * 0.24, shaftH * 0.9, shaftTop + 0.05, shaftTop * 0.24, bandC, undefined, 0, true);
  k.frustum(0, 0, shaftY + shaftH * 0.04, shaftBot * 0.24, shaftBot + 0.05, shaftH * 0.9, shaftTop * 0.24, shaftTop + 0.05, bandC, undefined, 0, true);

  // Bronze collar, burnished pyramidion & Novius Facundus's gilt-bronze solar globe (*pila*)
  const pyrY = shaftY + shaftH;
  k.box(0, 0, pyrY - 0.08, shaftTop * 1.08, shaftTop * 1.08, 0.14, bronze, undefined, undefined, 0, true);
  k.pyr(0, 0, pyrY, shaftTop, shaftTop, pyrH, mix(gilt, ASWAN_ROSE_LIGHT, 0.24), TG_SURF.metalDome);

  const globeR = Math.max(0.18, Math.min(0.42, shaftTop * 0.34));
  const stemY = pyrY + pyrH - 0.06;
  const orbY = stemY + globeZoneH * 0.22;
  k.cyl(0, 0, stemY, globeR * 0.26, globeZoneH * 0.24, bronze, 8, globeR * 0.2, undefined, undefined, true);
  k.cyl(0, 0, orbY, globeR * 0.56, globeR * 0.62, shade(gilt, 0.92), 14, globeR, TG_SURF.metalDome, undefined, true);
  k.dome(0, 0, orbY + globeR * 0.58, globeR, globeR * 0.92, gilt, 14, TG_SURF.metalDome, true);
  k.cyl(0, 0, orbY + globeR * 1.44, globeR * 0.12, Math.max(0.28, globeZoneH * 0.36), gilt, 6, 0.02, undefined, undefined, true);

  // Corner *termini* boundary markers, Campus Martius moss cushions & sheltered ivy
  const cornerU = Math.max(0.2, paveW / 2 - curbT * 1.4);
  const cornerV = Math.max(0.2, paveD / 2 - curbT * 1.4);
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      k.box(su * cornerU, sv * cornerV, y + paveH, 0.2, 0.2, 0.4, trav, TG_SURF.travertineAshlar, undefined, 0, true);
      k.dome(su * cornerU, sv * cornerV, y + paveH + 0.4, 0.08, 0.07, bronze, 6, undefined, true);
    }
  }
  const mossR = Math.min(0.18, foot * 0.04);
  const mossOff = (step1W / 2 + Math.max(step1W / 2 + 0.08, foot * 0.48 - curbT)) * 0.5;
  for (const [mu, mv] of [[-mossOff, -mossOff], [mossOff, mossOff]] as const) {
    k.mossCushions(mu, mv, y + paveH + 0.02, foot * 0.05, foot * 0.05, 2, mossR);
  }
  if (foot >= 4.8) {
    k.climbingIvy(-dieW / 2 - 0.02, -dieW * 0.18, dieY + 0.06, pedDieH * 0.72, Math.PI);
  }

  return k.out;
}

/**
 * 3. Ara Pacis Augustae on its original Via Flaminia site (9 BC).
 * Open-air Luna marble precinct enclosure on a stepped podium with western 9-step ceremonial
 * flight + parotids and eastern 3-step Via Flaminia threshold, two-register sculpted exterior
 * (acanthus dado, swastika-meander stringcourse, Imperial Procession & Aeneas/Tellus reliefs),
 * interior *palizzata* ribs & garland/bucrania frieze, Corinthian corner & portal pilasters,
 * dentil cornice with corner palmette acroteria, and the inner stepped U-shaped altar (*ara*).
 */
function buildAraPacisAugustae(ctx: MonumentBuildCtx): Solid[] {
  const { p, rng } = ctx;
  const L = Math.max(2.0, p.L);
  const W = Math.max(2.0, p.W);
  const H = Math.max(2.0, p.H);
  const y = p.y;
  const k = new TgCityKit(p, rng);

  const trav = TG_ROMAN_PALETTE.travertine;
  const marb = TG_ROMAN_PALETTE.carraraMarble;
  const warm = LUNA_MARBLE_WARM;
  const gilt = TG_ROMAN_PALETTE.giltBronze;
  const bronze = TG_ROMAN_PALETTE.agedBronze;
  const friezeTint = mix(marb, TG_ROMAN_PALETTE.gialloAntico, 0.16);
  const polychromeRed = mix(TG_ROMAN_PALETTE.pompeianRed, warm, 0.45);

  // Travertine floodplain apron & Luna marble sanctuary podium (slightly offset east for west 9-step flight)
  const apronH = Math.min(0.18, H * 0.04);
  const podH = H * 0.24;
  const u0 = -L * 0.018;
  const podL = L * 0.78;
  const podW = W * 0.88;
  k.box(0, 0, y, L * 0.98, W * 0.96, apronH, shade(trav, 0.93), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  k.box(u0, 0, y + apronH, podL + 0.34, podW + 0.34, podH * 0.22, trav, TG_SURF.travertineAshlar);
  k.box(u0, 0, y + apronH + podH * 0.22, podL, podW, podH * 0.62, warm, TG_SURF.grandAshlar);
  k.box(u0, 0, y + apronH + podH * 0.84, podL + 0.3, podW + 0.3, podH * 0.16, shade(marb, 1.03), TG_SURF.travertineAshlar, TG_SURF.opusSectileSquare);
  const deckY = y + apronH + podH;

  // West (+u) 9-step ceremonial flight with parotid cheek-walls & East (-u) 3-step Via Flaminia threshold
  const westEdge = u0 + podL / 2;
  const eastEdge = u0 - podL / 2;
  const westRun = Math.max(0.25, L * 0.48 - westEdge);
  const eastRun = Math.max(0.2, eastEdge - -L * 0.48);
  const doorW = podW * 0.32;
  const cheekW = Math.max(0.16, podW * 0.05);

  for (let i = 0; i < 9; i++) {
    const run = westRun * (1 - i / 9);
    k.box(westEdge + run / 2, 0, y + apronH, run, doorW, (podH * (i + 1)) / 9, shade(marb, 0.97 + i * 0.005), undefined, TG_SURF.marblePaving);
  }
  for (const sv of [-1, 1]) {
    const cv = sv * (doorW / 2 + cheekW / 2);
    k.box(westEdge + westRun / 2, cv, y + apronH, westRun, cheekW, podH, marb, TG_SURF.grandAshlar, TG_SURF.marblePaving);
    k.box(westEdge + westRun / 2, cv, deckY, westRun + 0.06, cheekW + 0.06, 0.09, shade(marb, 1.05), undefined, undefined, 0, true);
  }
  for (let i = 0; i < 3; i++) {
    const run = eastRun * (1 - i / 3);
    k.box(eastEdge - run / 2, 0, y + apronH, run, doorW * 1.04, (podH * (i + 1)) / 3, shade(marb, 0.96), undefined, TG_SURF.marblePaving);
  }

  // Two-register Luna marble precinct walls (acanthus dado, meander belt, sculpted friezes, interior garlands)
  const encL = podL * 0.91;
  const encW = podW * 0.91;
  const wallT = Math.min(0.62, Math.min(encL, encW) * 0.078);
  const wallH = H * 0.62;
  const dadoH = wallH * 0.45;
  const meanderH = wallH * 0.085;
  const friezeH = wallH * 0.465;
  const wallU = encL / 2 - wallT / 2;
  const wallV = encW / 2 - wallT / 2;

  const addWallSeg = (su: number, sv: number, sw: number, sd: number, alongU: boolean, outS: number): void => {
    const fY = deckY + dadoH + meanderH;
    k.box(su, sv, deckY, sw, sd, dadoH, warm, TG_SURF.grandAshlar);
    k.box(su, sv, deckY + dadoH, sw + (alongU ? 0.04 : 0.14), sd + (alongU ? 0.14 : 0.04), meanderH, friezeTint, TG_SURF.travertineAshlar);
    k.box(su, sv, fY, sw, sd, friezeH, marb, TG_SURF.grandAshlar);

    const span = alongU ? sw : sd;
    const extOff = (alongU ? sd / 2 : sw / 2) + 0.035;
    const intOff = (alongU ? sd / 2 : sw / 2) + 0.03;
    const nFigs = Math.max(2, Math.round(span / 0.68));
    for (let i = 0; i < nFigs; i++) {
      const f = ((i + 0.5) / nFigs - 0.5) * (span * 0.84);
      const fu = alongU ? su + f : su + outS * extOff;
      const fv = alongU ? sv + outS * extOff : sv + f;
      const fw = alongU ? 0.24 : 0.07;
      const fd = alongU ? 0.07 : 0.24;
      const figC = i % 3 === 0 ? shade(marb, 1.03) : i % 3 === 1 ? warm : mix(warm, polychromeRed, 0.22);
      k.box(fu, fv, fY + friezeH * 0.1, fw, fd, friezeH * 0.78, figC, undefined, undefined, 0, true);
      k.box(fu, fv, deckY + dadoH * 0.24, fw * 1.15, fd * 1.15, dadoH * 0.5, RELIEF_SHADOW, undefined, undefined, 0, true);
      // Interior lower fluted *palizzata* vertical slat
      const iu = alongU ? su + f : su - outS * intOff;
      const iv = alongU ? sv - outS * intOff : sv + f;
      k.box(iu, iv, deckY + dadoH * 0.08, alongU ? 0.12 : 0.05, alongU ? 0.05 : 0.12, dadoH * 0.84, shade(warm, 0.94), undefined, undefined, 0, true);
    }

    const nGar = Math.max(1, Math.round(span / 1.35));
    for (let i = 0; i < nGar; i++) {
      const f = ((i + 0.5) / nGar - 0.5) * (span * 0.78);
      const gu = alongU ? su + f : su - outS * intOff;
      const gv = alongU ? sv - outS * intOff : sv + f;
      const gLen = Math.min(0.85, (span * 0.65) / nGar);
      k.box(gu, gv, fY + friezeH * 0.34, alongU ? gLen : 0.06, alongU ? 0.06 : gLen, friezeH * 0.26, friezeTint, undefined, undefined, 0, true);
      k.box(gu, gv, fY + friezeH * 0.56, 0.14, 0.14, 0.2, shade(marb, 1.04), undefined, undefined, 0, true);
    }
  };

  for (const sv of [-1, 1]) addWallSeg(u0, sv * wallV, encL, wallT, true, sv);
  const wingW = Math.max(0.4, (encW - doorW) / 2);
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) addWallSeg(u0 + su * wallU, sv * (doorW / 2 + wingW / 2), wallT, wingW, false, su);
    k.box(u0 + su * wallU, 0, deckY + wallH - H * 0.085, wallT + 0.14, doorW + 0.34, H * 0.085, shade(marb, 1.02), TG_SURF.grandAshlar);
  }

  // Eight fluted Corinthian corner & doorway pilasters + dentil cornice & corner palmette acroteria
  const pilR = Math.max(0.1, wallT * 0.28);
  const cornY = deckY + wallH;
  const cornH = H * 0.085;
  const over = Math.min(0.24, Math.min(L, W) * 0.024);
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      k.col(u0 + su * (encL / 2), sv * (encW / 2), deckY, pilR, wallH, "corinthian", shade(marb, 1.03), undefined, true);
      k.col(u0 + su * (encL / 2), sv * (doorW / 2 + pilR * 0.5), deckY, pilR * 0.85, wallH, "corinthian", marb, undefined, true);
    }
    k.box(u0 + su * wallU, 0, cornY, wallT + over * 2, encW + over * 2, cornH * 0.55, shade(marb, 1.04), TG_SURF.travertineAshlar);
    k.box(u0 + su * wallU, 0, cornY + cornH * 0.55, wallT + over * 2.5, encW + over * 2.5, cornH * 0.45, marb, undefined, TG_SURF.marblePaving);
  }
  for (const sv of [-1, 1]) {
    k.box(u0, sv * wallV, cornY, encL + over * 2, wallT + over * 2, cornH * 0.55, shade(marb, 1.04), TG_SURF.travertineAshlar);
    k.box(u0, sv * wallV, cornY + cornH * 0.55, encL + over * 2.5, wallT + over * 2.5, cornH * 0.45, marb, undefined, TG_SURF.marblePaving);
  }
  const acroY = cornY + cornH;
  const acroH = Math.max(0.18, H - (acroY - y));
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      const au = u0 + su * (encL / 2 + 0.05);
      const av = sv * (encW / 2 + 0.05);
      k.box(au, av, acroY, 0.34, 0.34, acroH * 0.45, marb, undefined, undefined, 0, true);
      k.pyr(au, av, acroY + acroH * 0.45, 0.3, 0.3, acroH * 0.55, gilt, undefined, 0, true);
    }
  }

  // Inner 3-stepped dais, priest's stair, U-shaped sacrificial altar (*ara* with *pulvini*) & bronze tripods
  const innerL = Math.max(1.0, encL - wallT * 2);
  const innerW = Math.max(1.0, encW - wallT * 2);
  const daisL = innerL * 0.56;
  const daisW = innerW * 0.62;
  const daisH = wallH * 0.24;
  for (let s = 0; s < 3; s++) {
    const shrink = s * Math.min(0.44, daisL * 0.12);
    k.box(u0 - s * 0.05, 0, deckY + (s * daisH) / 3, Math.max(0.6, daisL - shrink), Math.max(0.6, daisW - shrink), daisH / 3, shade(marb, 0.98 + s * 0.015), TG_SURF.travertineAshlar, TG_SURF.marblePaving);
  }

  const altarY = deckY + daisH;
  const altarH = wallH * 0.34;
  const aL = Math.max(0.6, daisL * 0.54);
  const aW = Math.max(0.7, daisW * 0.62);
  const priestRun = Math.max(0.25, daisL * 0.24);
  for (let i = 0; i < 4; i++) {
    const run = priestRun * (1 - i / 4);
    k.box(u0 + aL * 0.3 + run / 2, 0, altarY, run, aW * 0.58, (altarH * 0.72 * (i + 1)) / 4, warm, undefined, TG_SURF.marblePaving, 0, true);
  }
  k.box(u0 - aL * 0.14, 0, altarY, aL * 0.72, aW, altarH * 0.82, marb, TG_SURF.grandAshlar);
  k.box(u0 - aL * 0.14, 0, altarY + altarH * 0.82, aL * 0.78, aW * 1.06, altarH * 0.18, shade(marb, 1.04));
  for (const sv of [-1, 1]) {
    k.box(u0 - aL * 0.12, sv * aW * 0.44, altarY + altarH, aL * 0.72, aW * 0.18, altarH * 0.24, warm, undefined, undefined, 0, true);
    k.cyl(u0 + innerL * 0.34, sv * innerW * 0.34, deckY, 0.14, 0.95, bronze, 6, 0.08, undefined, undefined, true);
    k.cyl(u0 + innerL * 0.34, sv * innerW * 0.34, deckY + 0.95, 0.22, 0.14, gilt, 8, 0.16, undefined, undefined, true);
  }
  k.box(u0 - aL * 0.14, 0, altarY + altarH, aL * 0.36, aW * 0.46, 0.08, bronze, undefined, undefined, 0, true);
  k.dome(u0 - aL * 0.14, 0, altarY + altarH + 0.08, 0.22, 0.16, TG_ROMAN_PALETTE.kilnTiles[0], 7, undefined, true);

  // Sacred Augustan laurel planters (clear of rear podium corners), Tiber-damp moss cushions & Hedera ivy
  const shrubR = Math.min(0.32, Math.min(L, W) * 0.032);
  const pU = eastEdge - Math.max(0.48, eastRun * 0.6);
  const pV = Math.min(W * 0.42, doorW / 2 + 0.78);
  for (const sv of [-1, 1]) {
    k.cyl(pU, sv * pV, y + apronH, shrubR * 0.72, 0.42, trav, 10, shrubR * 0.84, TG_SURF.travertineAshlar, undefined, true);
    k.dome(pU, sv * pV, y + apronH + 0.4, shrubR, shrubR * 1.35, LAUREL_DARK, 8, TG_SURF.shrubFoliage, true);
    k.dome(pU + 0.06, sv * pV - sv * 0.05, y + apronH + 0.68, shrubR * 0.74, shrubR * 1.05, LAUREL_BRIGHT, 7, TG_SURF.shrubFoliage, true);
  }
  const mossR = Math.min(0.2, Math.min(L, W) * 0.02);
  const lateralMossV = Math.min(W * 0.47, podW * 0.5 + 0.22);
  for (const [mu, mv] of [
    [westEdge + westRun * 0.4, -(doorW / 2 + cheekW + 0.34)],
    [westEdge + westRun * 0.4, doorW / 2 + cheekW + 0.34],
    [u0 - podL * 0.32, -lateralMossV],
    [u0 + podL * 0.26, lateralMossV],
  ] as const) {
    k.mossCushions(mu, mv, y + apronH + 0.02, 0.42, 0.16, 3, mossR);
  }
  if (Math.min(L, W) >= 7.0) {
    k.climbingIvy(u0 - encL / 2, -encW * 0.34, deckY + 0.06, dadoH * 0.92, Math.PI);
  }

  return k.out;
}

export const MONUMENT_SHARD_M46: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a4-column-antoninus",
      title: "Column of Antoninus Pius",
      latinName: "Columna Antonini Pii",
      category: "monument",
      culture: "roman",
      eraSpan: [161, 1703],
      landmarkIds: ["a4-column-antoninus"],
      dimensionsM: [6, 6, 20],
      materials: [
        "Egyptian red Aswan granite (marmor Syenites)",
        "Carrara / Luna white marble",
        "Tivoli travertine",
        "gilded bronze",
      ],
      tinyGladeDetails: [
        "Stepped travertine & marble precinct platform with corner marble cippi and bronze rails",
        "Four-sided sculpted Vatican marble pedestal (dedicatory tabula, winged Aion Apotheosis, twin Decursio cavalry parades)",
        "Two-tier entasis unfluted red Aswan granite monolith with Attic torus-scotia-torus base",
        "Corinthian marble capital with gilt corner volutes, bronze parapet ring, and scepter-bearing Divus Antoninus Pius statue",
        "Bryophyte moss cushions on damp plinth steps and sheltered Hedera ivy accent",
      ],
      historicalSources: [
        "Platner-Ashby, Topographical Dictionary of Ancient Rome, p. 131 (Columna Antonini Pii)",
        "LTUR I, pp. 298–300 (L. Vogel / F. Coarelli)",
        "L. Vogel, The Column of Antoninus Pius (Harvard, 1973)",
        "Claridge, Rome: An Oxford Archaeological Guide, p. 219",
        "Lanciani, Forma Urbis Romae, tav. 15; RIC III Marcus Aurelius 1269",
      ],
      districtTag: "Campus Martius",
      audit: {
        passed: true,
        auditedBy: "critic-c08",
        vertexCount: 5017,
        triangleCount: 2345,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Moved buried step moss cushions onto exposed Step 1 corner ledges and Step 3 deck, started rear die climbing ivy cleanly above the pedestal base molding, and verified all 4 Vatican pedestal relief faces and red Aswan monolith entasis.",
      },
    },
    build: buildColumnOfAntoninusPius,
  },
  {
    meta: {
      id: "monument:rome:a4-horologium",
      title: "Horologium of Augustus (the obelisk sundial)",
      latinName: "Horologium / Solarium Augusti",
      category: "monument",
      culture: "roman",
      eraSpan: [-10, 1748],
      landmarkIds: ["a4-horologium"],
      dimensionsM: [6, 6, 21.8],
      materials: [
        "Egyptian red Aswan granite (Psamtik II obelisk)",
        "Tivoli travertine meridian slabs",
        "Carrara / Luna white marble",
        "gilded bronze inlays & solar sphere",
      ],
      tinyGladeDetails: [
        "Buchner-excavated travertine meridian pavement with recessed rain channel and gilt-bronze meridian ruler",
        "Transverse solstice/equinox bronze calendar bars and flanking Greek zodiac inlay plaques",
        "Inscribed Luna marble dedicatory pedestal (CIL VI 702) with four bronze astragal corner supports",
        "Tapered Aswan granite shaft of Psamtik II with vertical hieroglyphic cartouche inlay strips",
        "Gilded pyramidion topped by Novius Facundus's gilt-bronze solar globe (pila) and gnomon spike",
      ],
      historicalSources: [
        "Pliny the Elder, Naturalis Historia 36.71–73",
        "Platner-Ashby, Topographical Dictionary of Ancient Rome, pp. 366–367 (Obeliscus Augusti in Campo Martio)",
        "E. Buchner, Die Sonnenuhr des Augustus (Mainz, 1982)",
        "L. Haselberger, 'A Debate on the Horologium of Augustus', JRA 24 (2011), pp. 47–73",
        "LTUR III, pp. 35–37; Claridge, Rome, pp. 215–218; CIL VI 702",
      ],
      districtTag: "Campus Martius",
      audit: {
        passed: true,
        auditedBy: "critic-c08",
        vertexCount: 2879,
        triangleCount: 1379,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Relocated buried moss cushions onto the dynamically computed exposed meridian pavement strip (valid at both 3x3m runtime and 6x6m showcase footprints), seated rear ivy flush on die face, and verified Buchner meridian ruler, bronze astragali, and solar pila.",
      },
    },
    build: buildHorologiumAugusti,
  },
  {
    meta: {
      id: "monument:rome:a4-ara-pacis",
      title: "Ara Pacis Augustae (on its original site)",
      latinName: "Ara Pacis Augustae",
      category: "monument",
      culture: "roman",
      eraSpan: [-9, 1938],
      landmarkIds: ["a4-ara-pacis"],
      dimensionsM: [11.6, 10.6, 4.6],
      materials: [
        "Carrara / Luna white marble",
        "Tivoli travertine",
        "gilded & aged liturgical bronze",
        "Augustan ochre & Pompeian madder polychromy traces",
      ],
      tinyGladeDetails: [
        "Stepped travertine & marble podium with 9-step western ceremonial stair + parotids and 3-step Via Flaminia east threshold",
        "Two-register exterior marble precinct walls: acanthus scroll dado, swastika-meander belt, and Imperial Procession / Aeneas / Tellus relief panels",
        "Interior fluted palizzata dado, garland & bucrania upper frieze, and eight Corinthian corner & portal pilasters",
        "Dentil cornice with corner palmette acroteria framing an open-air court with the stepped U-shaped sacrificial altar (pulvini, hearth & bronze tripods)",
        "Potted Augustan sacred laurel shrubs, Tiber-floodplain bryophyte moss cushions, and sheltered lower-dado Hedera ivy",
      ],
      historicalSources: [
        "Augustus, Res Gestae Divi Augusti 12.2",
        "Ovid, Fasti 1.709–722",
        "Platner-Ashby, Topographical Dictionary of Ancient Rome, pp. 30–32 (Ara Pacis Augustae)",
        "G. Moretti, Ara Pacis Augustae (Rome, 1948); LTUR IV, pp. 70–74",
        "Claridge, Rome: An Oxford Archaeological Guide, pp. 208–215; Lanciani FUR tav. 8",
      ],
      districtTag: "Campus Martius",
      audit: {
        passed: true,
        auditedBy: "critic-c08",
        vertexCount: 9014,
        triangleCount: 4402,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Cleared east sacred laurel planters cleanly outside the marble podium base and relocated buried lateral moss cushions onto the exposed floodplain apron; verified 9-step west / 3-step east stairs, two-register reliefs, palizzata, and inner U-shaped altar.",
      },
    },
    build: buildAraPacisAugustae,
  },
];
