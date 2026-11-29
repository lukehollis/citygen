// Central Tiny Glade Art Database — Rome Monument Shard m21
// Bespoke 3D Tiny Glade blueprints for Vallis Murcia & Forum Boarium / Velabrum landmarks:
// 1. `a2-arcus-argentariorum` — Arch of the Moneychangers (Arcus Argentariorum, AD 204)
// 2. `a2-circus-maximus`      — Circus Maximus (329 BCE – AD 1100, Trajanic/Severan state)
// 3. `a2-obelisk-ramesses`    — Obelisk of Ramesses II / Augustus in the Circus Maximus (10 BCE)
// 4. `a2-obelisk-thutmose`    — Obelisk of Thutmose III / Constantius II in the Circus Maximus (AD 357)

import {
  makeFacadeSurf,
  TG_ROMAN_PALETTE,
  TG_SURF,
  TgCityKit,
} from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { FACADE, mix, shade, type Solid } from "@/worlds/cities/engine/solids";

/**
 * 1. Arch of the Moneychangers (`a2-arcus-argentariorum`, AD 204)
 * Historically not a vaulted arch but a flat-linteled (trabeated) marble gateway dedicated by the
 * `argentarii et negotiatores boarii huius loci` (bankers and cattle-dealers of the Forum Boarium)
 * to Septimius Severus, Julia Domna, Caracalla, Geta, and Fulvia Plautilla (`CIL VI 1035`).
 * Features twin rectangular Pentelic/Proconnesian marble piers on travertine plinths, Composite
 * corner pilasters carved with military `signa` & acanthus scrolls, coffered flat lintel soffit,
 * sacrificial bull reliefs, and the chiselled `damnatio memoriae` erasure scar of Geta (AD 212).
 */
function buildArcusArgentariorum(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { y } = ctx.p;
  const L = Math.max(3.6, ctx.p.L);
  const W = Math.max(2.0, ctx.p.W);
  const H = Math.max(4.8, ctx.p.H);

  const marble = ctx.marble || TG_ROMAN_PALETTE.carraraMarble;
  const travertine = TG_ROMAN_PALETTE.travertine;
  const bronze = TG_ROMAN_PALETTE.agedBronze;
  const gilt = TG_ROMAN_PALETTE.giltBronze;
  const scarStone = shade(marble, 0.81);

  // `triumphal_arch` is in WIDE_FRONT: L runs across `u` (gateway width), W runs along `v` (passage depth).
  const openW = L * 0.33; // ~1.98 m clear trabeated doorway (exact archaeological span)
  const totalSpanU = L * 0.94;
  const pierW = Math.max(0.85, (totalSpanU - openW) / 2);
  const pierD = W * 0.82;
  const pierU = openW / 2 + pierW / 2;

  const socleH = H * 0.19; // ~1.33 m travertine base pedestals
  const shaftH = H * 0.49; // ~3.43 m Pentelic marble pier shafts
  const lintelY = y + socleH + shaftH; // ~4.76 m clear trabeated portal height
  const entH = H * 0.21; // ~1.47 m ornate Severan architrave + inscription frieze + dentil cornice
  const atticY = lintelY + entH;
  const atticH = Math.max(0.42, H - (socleH + shaftH + entH));

  // Silex basalt paved threshold road linking the Velabrum and Forum Boarium
  k.box(
    0,
    0,
    y,
    openW + 0.36,
    W * 0.96,
    0.12,
    TG_ROMAN_PALETTE.silexBasalt,
    undefined,
    TG_SURF.silexBasalt
  );

  // Two monumental piers on travertine plinths
  for (const su of [-1, 1] as const) {
    const pu = su * pierU;

    // Stepped travertine socle & molded base collar
    k.box(
      pu,
      0,
      y,
      pierW + 0.24,
      pierD + 0.24,
      socleH * 0.82,
      shade(travertine, 0.95),
      TG_SURF.travertineAshlar
    );
    k.box(
      pu,
      0,
      y + socleH * 0.82,
      pierW + 0.14,
      pierD + 0.14,
      socleH * 0.18,
      travertine,
      TG_SURF.travertineAshlar,
      TG_SURF.marblePaving
    );

    // Main white Pentelic marble pier body + base torus & upper necking molding
    k.box(
      pu,
      0,
      y + socleH,
      pierW + 0.08,
      pierD + 0.08,
      shaftH * 0.07,
      shade(marble, 1.02),
      TG_SURF.grandAshlar,
      undefined,
      0,
      true
    );
    k.box(
      pu,
      0,
      y + socleH + shaftH * 0.07,
      pierW,
      pierD,
      shaftH * 0.86,
      marble,
      TG_SURF.grandAshlar
    );
    k.box(
      pu,
      0,
      y + socleH + shaftH * 0.93,
      pierW + 0.08,
      pierD + 0.08,
      shaftH * 0.07,
      shade(marble, 1.03),
      TG_SURF.grandAshlar,
      undefined,
      0,
      true
    );

    // Four corner Composite pilasters carved with praetorian signa & acanthus scrolls
    const pilR = Math.max(0.11, Math.min(pierW, pierD) * 0.095);
    for (const cu of [-1, 1] as const) {
      for (const cv of [-1, 1] as const) {
        const colU = pu + cu * (pierW / 2 - pilR * 0.35);
        const colV = cv * (pierD / 2 - pilR * 0.35);
        k.col(
          colU,
          colV,
          y + socleH + shaftH * 0.05,
          pilR,
          shaftH * 0.9,
          "composite",
          shade(marble, 1.02),
          undefined,
          true
        );
      }
    }

    // Front (+v) & rear (-v) pier relief panels: lower cattle-sacrifice predella + upper imperial/signa panels
    for (const sv of [-1, 1] as const) {
      const faceV = sv * (pierD / 2 + 0.035);
      // Lower predella: Forum Boarium sacrificial bulls led to the altar
      k.box(
        pu,
        faceV,
        y + socleH + shaftH * 0.11,
        pierW * 0.64,
        0.07,
        shaftH * 0.19,
        shade(marble, 0.92),
        TG_SURF.travertineAshlar,
        undefined,
        0,
        true
      );
      // Main relief panel: togati / barbarian captives & military standards with gilt medallions
      k.box(
        pu,
        faceV,
        y + socleH + shaftH * 0.35,
        pierW * 0.64,
        0.08,
        shaftH * 0.5,
        shade(marble, 0.95),
        TG_SURF.grandAshlar,
        undefined,
        0,
        true
      );
      // Praetorian signum medallions on the flanking pilasters
      for (let m = 0; m < 3; m++) {
        k.cyl(
          pu + su * (pierW * 0.36),
          faceV + sv * 0.02,
          y + socleH + shaftH * (0.34 + m * 0.18),
          Math.max(0.06, pilR * 0.55),
          0.09,
          m === 2 ? gilt : bronze,
          8,
          undefined,
          undefined,
          undefined,
          true
        );
      }
    }

    // Outer flank relief panels (instrumenta sacra: lituus, patera, urceus)
    const outerU = pu + su * (pierW / 2 + 0.03);
    k.box(
      outerU,
      0,
      y + socleH + shaftH * 0.34,
      0.06,
      pierD * 0.62,
      shaftH * 0.48,
      shade(marble, 0.94),
      TG_SURF.grandAshlar,
      undefined,
      0,
      true
    );
  }

  // Famous interior passage jamb reliefs facing across the central portal:
  // West pier inner face (-u pier, +u jamb): Septimius Severus & Julia Domna sacrificing at a tripod altar
  const westJambU = -openW / 2 - 0.03;
  k.box(
    westJambU,
    0,
    y + socleH + shaftH * 0.32,
    0.07,
    pierD * 0.66,
    shaftH * 0.52,
    shade(marble, 0.95),
    TG_SURF.grandAshlar,
    undefined,
    0,
    true
  );
  // Sculpted high-relief figures of Severus, tripod, and Julia Domna
  k.box(
    westJambU + 0.04,
    -pierD * 0.18,
    y + socleH + shaftH * 0.36,
    0.06,
    pierD * 0.16,
    shaftH * 0.4,
    shade(marble, 1.02),
    undefined,
    undefined,
    0,
    true
  );
  k.box(
    westJambU + 0.04,
    0,
    y + socleH + shaftH * 0.36,
    0.06,
    pierD * 0.09,
    shaftH * 0.22,
    bronze,
    undefined,
    undefined,
    0,
    true
  );
  k.box(
    westJambU + 0.04,
    pierD * 0.18,
    y + socleH + shaftH * 0.36,
    0.06,
    pierD * 0.15,
    shaftH * 0.38,
    shade(marble, 1.01),
    undefined,
    undefined,
    0,
    true
  );

  // East pier inner face (+u pier, -u jamb): Caracalla sacrificing + chiselled damnatio memoriae scar of Geta!
  const eastJambU = openW / 2 + 0.03;
  k.box(
    eastJambU,
    0,
    y + socleH + shaftH * 0.32,
    0.07,
    pierD * 0.66,
    shaftH * 0.52,
    shade(marble, 0.95),
    TG_SURF.grandAshlar,
    undefined,
    0,
    true
  );
  // Surviving high-relief figure of young Caracalla at the sacrificial tripod
  k.box(
    eastJambU - 0.04,
    -pierD * 0.16,
    y + socleH + shaftH * 0.36,
    0.06,
    pierD * 0.16,
    shaftH * 0.39,
    shade(marble, 1.02),
    undefined,
    undefined,
    0,
    true
  );
  //Roughly hacked-out recessed stone scar where Geta was chiselled away after December AD 211
  k.box(
    eastJambU - 0.015,
    pierD * 0.16,
    y + socleH + shaftH * 0.35,
    0.05,
    pierD * 0.2,
    shaftH * 0.41,
    scarStone,
    TG_SURF.rusticAshlar,
    undefined,
    0,
    true
  );

  // --- Flat-Linteled Severan Trabeated Entablature ---
  // Coffered marble ceiling soffit spanning horizontally over the doorway
  k.box(
    0,
    0,
    lintelY,
    openW + 0.36,
    pierD * 0.94,
    entH * 0.12,
    shade(marble, 0.94),
    TG_SURF.grandAshlar
  );
  for (const cv of [-pierD * 0.24, 0, pierD * 0.24]) {
    k.box(
      0,
      cv,
      lintelY - 0.02,
      openW * 0.72,
      pierD * 0.2,
      0.04,
      shade(marble, 0.88),
      undefined,
      undefined,
      0,
      true
    );
    k.cyl(
      0,
      cv,
      lintelY - 0.03,
      0.08,
      0.04,
      gilt,
      6,
      undefined,
      undefined,
      undefined,
      true
    );
  }

  // Three-fascia marble architrave spanning full gateway width
  k.box(
    0,
    0,
    lintelY + entH * 0.08,
    totalSpanU + 0.12,
    pierD + 0.14,
    entH * 0.28,
    marble,
    TG_SURF.grandAshlar
  );

  // Sculpted Severan frieze & CIL VI 1035 dedicatory inscription block
  const friezeY = lintelY + entH * 0.36;
  const friezeH = entH * 0.38;
  k.box(
    0,
    0,
    friezeY,
    totalSpanU + 0.06,
    pierD + 0.08,
    friezeH,
    shade(marble, 0.97),
    TG_SURF.grandAshlar
  );

  for (const sv of [-1, 1] as const) {
    const tabV = sv * (pierD / 2 + 0.06);
    // Framed marble tabula carrying CIL VI 1035, flanked by Victories holding festoons
    k.box(
      0,
      tabV,
      friezeY + friezeH * 0.1,
      totalSpanU * 0.74,
      0.06,
      friezeH * 0.8,
      shade(marble, 1.02),
      undefined,
      undefined,
      0,
      true
    );
    // Gilt-bronze epigraphic lettering registers + recut erasure band over Geta's name
    k.box(
      0,
      tabV + sv * 0.02,
      friezeY + friezeH * 0.56,
      totalSpanU * 0.64,
      0.04,
      friezeH * 0.18,
      gilt,
      undefined,
      undefined,
      0,
      true
    );
    k.box(
      0,
      tabV + sv * 0.015,
      friezeY + friezeH * 0.24,
      totalSpanU * 0.52,
      0.04,
      friezeH * 0.18,
      scarStone,
      TG_SURF.rusticAshlar,
      undefined,
      0,
      true
    );
  }

  // Deeply projecting Severan dentil & modillion cornice (bounded within [-L/2, +L/2] x [-W/2, +W/2])
  const corniceW = Math.min(L * 0.99, totalSpanU + 0.34);
  const corniceD = Math.min(W * 0.98, pierD + 0.44);
  const corniceY = lintelY + entH * 0.74;
  const corniceH = entH * 0.26;
  k.box(
    0,
    0,
    corniceY,
    corniceW,
    corniceD,
    corniceH,
    shade(marble, 1.04),
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );

  // Carved dentil modillion teeth under the cornice soffit
  const nDentils = Math.max(6, Math.min(18, Math.round(corniceW / 0.36)));
  for (let i = 0; i < nDentils; i++) {
    const du =
      -corniceW * 0.45 +
      ((corniceW * 0.9) * i) / Math.max(1, nDentils - 1);
    for (const sv of [-1, 1] as const) {
      k.box(
        du,
        sv * (corniceD / 2 - 0.06),
        corniceY - 0.05,
        0.13,
        0.12,
        0.08,
        shade(marble, 0.93),
        undefined,
        undefined,
        0,
        true
      );
    }
  }

  // Stepped marble attic plinth & bronze imperial statuary bases
  k.box(
    0,
    0,
    atticY,
    totalSpanU * 0.92,
    pierD * 0.84,
    atticH * 0.76,
    shade(marble, 0.98),
    TG_SURF.grandAshlar
  );
  k.box(
    0,
    0,
    atticY + atticH * 0.76,
    totalSpanU * 0.96,
    pierD * 0.9,
    atticH * 0.24,
    shade(marble, 1.03),
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );

  // Imperial portrait statues atop the attic: Septimius Severus, Julia Domna, Caracalla — plus Geta's empty plinth!
  const topY = atticY + atticH;
  const statH = Math.min(1.45, H * 0.2);
  k.statue(-totalSpanU * 0.27, 0, topY, statH * 1.05, gilt, false, true);
  k.statue(-totalSpanU * 0.07, 0, topY, statH * 0.96, bronze, false, true);
  k.statue(totalSpanU * 0.13, 0, topY, statH * 0.98, gilt, false, true);
  // Empty chiselled marble statue pedestal on the right where Geta's bronze portrait was torn down
  k.box(
    totalSpanU * 0.31,
    0,
    topY,
    statH * 0.48,
    statH * 0.48,
    statH * 0.42,
    scarStone,
    TG_SURF.rusticAshlar,
    undefined,
    0,
    true
  );

  // Tiny Glade storytelling weathering: damp Velabrum moss cushions on exposed socle rim & attic + climbing ivy
  k.mossCushions(-pierU, pierD / 2 + 0.16, y + 0.04, pierW * 0.65, 0.14, 3, 0.2);
  k.mossCushions(0, 0, topY + 0.02, totalSpanU * 0.7, pierD * 0.5, 4, 0.2);
  k.climbingIvy(
    pierU + pierW * 0.48,
    -pierD * 0.12,
    y + socleH * 0.35,
    socleH + shaftH * 0.85,
    0
  );

  return k.out;
}

/**
 * 2. Circus Maximus (`a2-circus-maximus`, 329 BCE – AD 1100)
 * Monumental Trajanic/Severan state of Rome's premier chariot-racing venue in the Vallis Murcia
 * between the Palatine and Aventine (`595.6 m × 149.9 m × 28 m`, 3 arcaded storeys).
 * Sculpted with:
 * - Three-tier travertine & opus testaceum arcaded façade housing ground-level `tabernae` & `vomitoria`
 * - Three banked `cavea` seating zones (`ima`, `media`, `summa`) crowned by a tiled `porticus` gallery
 * - Semicircular SE `sphendone` (-u) pierced axially by the Triple Triumphal Arch of Titus (AD 81) + quadriga
 * - NW `carceres` (+u) with 12 starting stalls, `porta pompae`, `tribunal editoris` quadriga, and twin `oppida` towers
 * - Imperial `Pulvinar` temple-box on the Palatine (+v) flank & `Temple of Sol & Luna` + `Tribunal Iudicum` on the Aventine (-v) flank
 * - Canted `spina` (`euripus`) with cerulean water basins, triple-cone gilt-bronze `metae`, `Ara Consi`, 7 `ova` & 7 `delphini`
 *   lap-counters, Cybele on a leaping lion, Shrine of Murcia, and miniature Red/White/Green/Blue racing quadrigae.
 */
function buildCircusMaximus(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { y } = ctx.p;
  const L = Math.max(90, ctx.p.L);
  const W = Math.max(36, ctx.p.W);
  const H = Math.max(14, ctx.p.H);

  const travertine = ctx.stone || TG_ROMAN_PALETTE.travertine;
  const marble = ctx.marble || TG_ROMAN_PALETTE.carraraMarble;
  const brick = TG_ROMAN_PALETTE.opusBrick;
  const sand = "#dfc896";
  const gilt = TG_ROMAN_PALETTE.giltBronze;
  const bronze = TG_ROMAN_PALETTE.agedBronze;
  const water = TG_ROMAN_PALETTE.ceruleanWater;

  // Semicircular sphendone at -u, straight flanks along u, 12-gate carceres at +u
  const R = Math.min(W / 2, L * 0.34);
  const sphenU = -L / 2 + R;
  const carceresD = Math.min(13.5, L * 0.028);
  const uStart = sphenU;
  const uEnd = L / 2 - carceresD;
  const straightL = Math.max(16, uEnd - uStart);
  const straightMidU = (uStart + uEnd) / 2;

  const standD = Math.min(W * 0.238, 35.6); // ~35.6 m cavea depth -> ~78.7 m arena width
  const trackW = Math.max(12, W - standD * 2);

  // --- 1. Packed Harena Sand Track & Alba Linea Finish Line ---
  k.box(
    straightMidU,
    0,
    y,
    straightL + 3,
    trackW + 2.4,
    0.28,
    sand
  );
  k.cyl(sphenU, 0, y, Math.max(4, R - standD + 1.4), 0.28, sand, 36);

  // White chalk/travertine finish line (alba linea / calx) across the +v (Palatine finishing) track lane
  const finishU = straightMidU + straightL * 0.16;
  const laneSpan = Math.max(2, (trackW - Math.min(8.6, trackW * 0.12)) / 2 - 1.2);
  k.box(
    finishU,
    trackW * 0.26,
    y + 0.26,
    0.85,
    laneSpan,
    0.08,
    marble,
    undefined,
    TG_SURF.marblePaving
  );

  // --- 2. Three-Storey Travertine & Opus Testaceum Exterior Arcades (Long Flanks) ---
  const tier1H = H * 0.38;
  const tier2H = H * 0.33;
  const tier3H = H * 0.29;
  const nFlankBays = Math.max(8, Math.min(68, Math.round(straightL / 7.8)));
  const baySpan = straightL / Math.max(1, nFlankBays);

  for (const sv of [-1, 1] as const) {
    const outerV = sv * (W / 2 - 1.35);
    const shopBackV = sv * (W / 2 - 3.6);
    const faceTurn = sv > 0 ? 0 : Math.PI;

    // Ground storey: vaulted tabernae backing wall + travertine Tuscan pier arcade
    k.box(
      straightMidU,
      shopBackV,
      y,
      straightL - 0.6,
      2.2,
      tier1H * 0.92,
      brick,
      TG_SURF.opusTestaceum
    );
    k.arcade(
      straightMidU,
      outerV,
      y,
      straightL,
      2.5,
      tier1H * 0.92,
      nFlankBays,
      baySpan * 0.6,
      tier1H * 0.58,
      travertine,
      faceTurn,
      TG_SURF.travertineAshlar
    );
    // First-tier projecting travertine cornice belt
    k.box(
      straightMidU,
      outerV,
      y + tier1H * 0.92,
      straightL + 0.5,
      3.1,
      tier1H * 0.08,
      shade(travertine, 1.04),
      TG_SURF.travertineAshlar
    );

    // Second storey: travertine Ionic arcade + entablature belt
    k.arcade(
      straightMidU,
      outerV - sv * 0.15,
      y + tier1H,
      straightL,
      2.3,
      tier2H * 0.9,
      nFlankBays,
      baySpan * 0.55,
      tier2H * 0.56,
      shade(travertine, 1.02),
      faceTurn,
      TG_SURF.travertineAshlar
    );
    k.box(
      straightMidU,
      outerV - sv * 0.15,
      y + tier1H + tier2H * 0.9,
      straightL + 0.5,
      2.9,
      tier2H * 0.1,
      shade(travertine, 1.05),
      TG_SURF.travertineAshlar
    );

    // Third storey: Corinthian pilastered attic wall + crowning modillion cornice
    const atticY = y + tier1H + tier2H;
    k.box(
      straightMidU,
      outerV - sv * 0.3,
      atticY,
      straightL,
      2.2,
      tier3H * 0.88,
      mix(travertine, TG_ROMAN_PALETTE.travertineWarm, 0.35),
      makeFacadeSurf(FACADE.tower, tier3H * 0.88, atticY, baySpan, false)
    );
    k.box(
      straightMidU,
      outerV - sv * 0.25,
      atticY + tier3H * 0.88,
      straightL + 0.6,
      3.2,
      tier3H * 0.12,
      shade(travertine, 1.06),
      TG_SURF.travertineAshlar
    );

    // Engaged Tuscan/Ionic pier columns at rhythmic intervals (`detail: true`)
    const nColMarks = Math.max(6, Math.min(26, Math.round(nFlankBays / 3)));
    for (let cIdx = 0; cIdx < nColMarks; cIdx++) {
      const cu =
        uStart +
        baySpan * 0.5 +
        ((straightL - baySpan) * cIdx) / Math.max(1, nColMarks - 1);
      k.col(
        cu,
        outerV + sv * 1.18,
        y + 0.15,
        0.44,
        tier1H * 0.88,
        "tuscan",
        shade(travertine, 1.03),
        undefined,
        true
      );
      // Timber velarium awning masts along the top attic cornice
      k.cyl(
        cu,
        outerV + sv * 0.95,
        atticY + tier3H * 0.55,
        0.15,
        tier3H * 0.45 + 3.2,
        TG_ROMAN_PALETTE.agedOak,
        6,
        undefined,
        TG_SURF.timberGrain,
        undefined,
        true
      );
    }

    // --- Stepped Cavea Seating (Ima, Media, Summa Cavea) & Summa Porticus Roof ---
    const podiumH = Math.min(3.4, H * 0.12);
    const trackWallV = sv * (W / 2 - standD + 0.7);
    k.box(
      straightMidU,
      trackWallV,
      y,
      straightL,
      1.4,
      podiumH,
      marble,
      TG_SURF.grandAshlar,
      TG_SURF.marblePaving
    );

    const seatRows = 9;
    const innerSeatSpan = Math.max(4, standD - 7.2);
    const bandW = innerSeatSpan / seatRows;
    for (let rIdx = 0; rIdx < seatRows; rIdx++) {
      const frac = rIdx / seatRows; // 0 = top (outer), 1 = bottom (trackside)
      const isPraecinctio = rIdx === 3 || rIdx === 6;
      const seatH = podiumH + (H * 0.84 - podiumH) * (1 - frac);
      const bandV =
        sv * (W / 2 - 4.8 - bandW * (rIdx + 0.5));
      const rowColor = isPraecinctio
        ? shade(travertine, 0.9)
        : rIdx >= 6
          ? shade(marble, 0.99 - (rIdx - 6) * 0.015)
          : shade(mix(marble, travertine, 0.45), 0.98 - rIdx * 0.012);
      k.box(
        straightMidU,
        bandV,
        y,
        straightL - 0.8,
        bandW + 0.35,
        seatH,
        rowColor,
        TG_SURF.travertineAshlar,
        isPraecinctio ? TG_SURF.marblePaving : undefined
      );
    }

    // Continuous colonnaded summa porticus gallery roof along the top of the cavea (Dionysius 3.68)
    const porticusW = Math.min(5.2, standD * 0.16);
    const porticusV = sv * (W / 2 - 2.2 - porticusW / 2);
    const roofSegs = 5;
    const segLen = straightL / roofSegs;
    for (let sIdx = 0; sIdx < roofSegs; sIdx++) {
      const segU = uStart + segLen * (sIdx + 0.5);
      k.gable(
        segU,
        porticusV,
        y + H * 0.86,
        segLen + 0.25,
        porticusW + 0.7,
        porticusW * 0.24,
        k.pickKilnTile(),
        TG_SURF.terracottaRoof,
        travertine
      );
    }
  }

  // --- 3. Semicircular SE Sphendone (-u) Split Around the Arch of Titus ---
  const archHalfSpanV = Math.min(9.4, R * 0.22);
  const gapAngle = Math.asin(Math.min(0.45, archHalfSpanV / Math.max(10, R)));
  const sphenArcs: [number, number][] = [
    [Math.PI / 2, Math.PI - gapAngle],
    [Math.PI + gapAngle, Math.PI * 1.5],
  ];
  const arcBays = Math.max(6, Math.min(18, Math.round(((Math.PI / 2 - gapAngle) * R) / 7.8)));

  for (const [a0, a1] of sphenArcs) {
    k.ellipseArcadeTier(
      sphenU,
      0,
      y,
      R - 1.2,
      R - 1.2,
      tier1H,
      arcBays,
      2.6,
      travertine,
      { a0, a1, order: "tuscan", surf: TG_SURF.travertineAshlar }
    );
    k.ellipseArcadeTier(
      sphenU,
      0,
      y + tier1H,
      R - 1.35,
      R - 1.35,
      tier2H,
      arcBays,
      2.4,
      shade(travertine, 1.02),
      { a0, a1, order: "ionic", surf: TG_SURF.travertineAshlar }
    );
    k.ring(sphenU, 0, y + tier1H + tier2H, R - 0.3, R - 0.3, 2.5, tier3H * 0.88, travertine, {
      a0,
      a1,
      seg: arcBays * 2,
      surf: TG_SURF.travertineAshlar,
    });
    k.ring(
      sphenU,
      0,
      y + H - tier3H * 0.12,
      R - 0.05,
      R - 0.05,
      3.0,
      tier3H * 0.12,
      shade(travertine, 1.06),
      { a0, a1, seg: arcBays * 2, surf: TG_SURF.travertineAshlar }
    );

    // Curved sphendone cavea seating tiers
    const sphenRows = 6;
    const sphenSeatSpan = Math.max(4, standD - 4.2);
    for (let rIdx = 0; rIdx < sphenRows; rIdx++) {
      const frac = rIdx / sphenRows;
      const rad = R - 3.6 - sphenSeatSpan * frac;
      const th = sphenSeatSpan / sphenRows + 0.5;
      const sh = Math.min(3.4, H * 0.12) + (H * 0.84 - Math.min(3.4, H * 0.12)) * (1 - frac);
      k.ring(
        sphenU,
        0,
        y,
        Math.max(3, rad),
        Math.max(3, rad),
        th,
        sh,
        shade(marble, rIdx === 3 ? 0.91 : 0.98 - frac * 0.04),
        { a0, a1, seg: 20, surf: TG_SURF.travertineAshlar }
      );
    }
  }

  // --- Triple Triumphal Arch of Titus in the Sphendone (AD 81, excavated 2015) ---
  const titusW = archHalfSpanV * 1.92; // ~17.4 m across v
  const titusD = Math.min(7.6, standD * 0.38); // ~7.6 m deep along u
  const titusH = Math.min(H * 0.78, 21.5);
  const titusU = -L / 2 + titusD / 2 + 1.25;
  const titusBodyH = titusH * 0.72;

  // Central triumphal passage + two lower side passages (turned Math.PI/2 so arches open along u)
  k.arcade(
    titusU,
    0,
    y,
    titusW * 0.46,
    titusD,
    titusBodyH,
    1,
    titusW * 0.25,
    titusBodyH * 0.58,
    marble,
    Math.PI / 2,
    TG_SURF.grandAshlar
  );
  for (const sv of [-1, 1] as const) {
    k.arcade(
      titusU,
      sv * titusW * 0.36,
      y,
      titusW * 0.28,
      titusD,
      titusBodyH * 0.64,
      1,
      titusW * 0.14,
      titusBodyH * 0.38,
      marble,
      Math.PI / 2,
      TG_SURF.grandAshlar
    );
    k.box(
      titusU,
      sv * titusW * 0.36,
      y + titusBodyH * 0.64,
      titusD,
      titusW * 0.28,
      titusBodyH * 0.36,
      marble,
      TG_SURF.grandAshlar
    );
  }
  // Free-standing Corinthian columns on pedestals on both arena (+u) and Porta Capena (-u) façades
  for (const su of [-1, 1] as const) {
    for (const cv of [-0.44, -0.2, 0.2, 0.44]) {
      const cu = titusU + su * (titusD / 2 + 0.55);
      const colV = cv * titusW;
      k.box(cu, colV, y, 1.2, 1.2, titusBodyH * 0.22, shade(marble, 0.96), TG_SURF.travertineAshlar);
      k.col(cu, colV, y + titusBodyH * 0.22, 0.42, titusBodyH * 0.72, "corinthian", marble);
    }
  }
  // Arch cornice, Judaean triumphal attic, and crowning gilt-bronze quadriga facing +u down the spina
  k.box(
    titusU,
    0,
    y + titusBodyH,
    titusD + 0.9,
    titusW + 0.9,
    titusH * 0.05,
    shade(marble, 1.04),
    TG_SURF.grandAshlar
  );
  k.box(
    titusU,
    0,
    y + titusBodyH + titusH * 0.05,
    titusD * 0.92,
    titusW * 0.96,
    titusH * 0.23,
    shade(marble, 0.98),
    TG_SURF.grandAshlar
  );
  if (titusW >= 10) {
    k.quadriga(titusU, 0, y + titusH, Math.min(3.8, titusW * 0.22), 0, gilt);
  }

  // --- 4. Monumental Cavea Boxes: Imperial Pulvinar (+v Palatine), Temple of Sol & Tribunal Iudicum (-v/+v) ---
  if (straightL >= 60) {
    // A) Imperial Pulvinar on the Palatine (+v) flank (Augustus RG 19; rebuilt by Trajan)
    const pulvU = straightMidU - straightL * 0.08;
    const pulvW = Math.min(22, straightL * 0.08);
    const pulvD = Math.min(11.5, standD * 0.38);
    const pulvV = W / 2 - standD + pulvD / 2 + 2.2;
    const pulvBaseY = y + H * 0.34;
    const pulvColH = H * 0.32;

    k.box(
      pulvU,
      pulvV,
      y,
      pulvW + 1.2,
      pulvD + 1.0,
      H * 0.34,
      travertine,
      TG_SURF.grandAshlar,
      TG_SURF.marblePaving
    );
    // Cella & hexastyle Corinthian marble front facing -v onto the track
    k.box(
      pulvU,
      pulvV + pulvD * 0.14,
      pulvBaseY,
      pulvW * 0.86,
      pulvD * 0.68,
      pulvColH,
      shade(marble, 0.97),
      TG_SURF.grandAshlar
    );
    k.colRow(
      pulvU - pulvW * 0.42,
      pulvV - pulvD * 0.38,
      pulvU + pulvW * 0.42,
      pulvV - pulvD * 0.38,
      6,
      pulvBaseY,
      pulvColH,
      0.44,
      "corinthian",
      marble,
      TG_ROMAN_PALETTE.pompeianRed
    );
    k.box(
      pulvU,
      pulvV,
      pulvBaseY + pulvColH,
      pulvW + 0.6,
      pulvD + 0.6,
      H * 0.06,
      shade(marble, 1.03),
      TG_SURF.grandAshlar
    );
    // Ridge along v (`turn = Math.PI / 2`) so the pediment faces the track!
    k.saggingGableRoof(
      pulvU,
      pulvV,
      pulvBaseY + pulvColH + H * 0.06,
      pulvD + 0.4,
      pulvW + 0.4,
      pulvW * 0.14,
      {
        roofColor: TG_ROMAN_PALETTE.kilnTiles[1],
        gableWallColor: marble,
        turn: Math.PI / 2,
        antefixes: true,
      }
    );

    // B) Temple of Sol Indiges & Luna embedded in the Aventine (-v) cavea (Tacitus Ann. 15.74; FUR)
    const solU = straightMidU - straightL * 0.15;
    const solW = Math.min(16.5, straightL * 0.065);
    const solD = Math.min(10.5, standD * 0.35);
    const solV = -(W / 2 - standD + solD / 2 + 2.4);
    const solBaseY = y + H * 0.38;
    const solColH = H * 0.3;

    k.box(
      solU,
      solV,
      y,
      solW + 1.0,
      solD + 0.8,
      H * 0.38,
      travertine,
      TG_SURF.grandAshlar,
      TG_SURF.marblePaving
    );
    k.box(
      solU,
      solV - solD * 0.14,
      solBaseY,
      solW * 0.84,
      solD * 0.66,
      solColH,
      marble,
      TG_SURF.grandAshlar
    );
    k.colRow(
      solU - solW * 0.4,
      solV + solD * 0.36,
      solU + solW * 0.4,
      solV + solD * 0.36,
      4,
      solBaseY,
      solColH,
      0.42,
      "corinthian",
      TG_ROMAN_PALETTE.gialloAntico
    );
    k.box(
      solU,
      solV,
      solBaseY + solColH,
      solW + 0.5,
      solD + 0.5,
      H * 0.055,
      marble,
      TG_SURF.grandAshlar
    );
    const solRoofH = solW * 0.15;
    k.saggingGableRoof(
      solU,
      solV,
      solBaseY + solColH + H * 0.055,
      solD + 0.3,
      solW + 0.3,
      solRoofH,
      {
        roofColor: TG_ROMAN_PALETTE.kilnTiles[0],
        gableWallColor: marble,
        turn: Math.PI / 2,
        antefixes: true,
      }
    );
    // Blazing gilt-bronze solar disc acroterion of Sol on the pediment apex
    k.cyl(
      solU,
      solV + solD * 0.48,
      solBaseY + solColH + H * 0.055 + solRoofH,
      0.75,
      0.35,
      gilt,
      12,
      undefined,
      undefined,
      undefined,
      true
    );

    // C) Tribunal Iudicum (finish-line judges' loggia overlooking the alba linea on +v)
    const judW = Math.min(11, straightL * 0.045);
    const judD = Math.min(6.4, standD * 0.24);
    const judV = W / 2 - standD + judD / 2 + 1.0;
    const judY = y + H * 0.18;
    k.box(finishU, judV, y, judW, judD, H * 0.18, marble, TG_SURF.grandAshlar, TG_SURF.marblePaving);
    k.colRow(
      finishU - judW * 0.38,
      judV - judD * 0.38,
      finishU + judW * 0.38,
      judV - judD * 0.38,
      4,
      judY,
      H * 0.2,
      0.3,
      "corinthian",
      marble
    );
    k.saggingGableRoof(finishU, judV, judY + H * 0.2, judW, judD, judD * 0.22, {
      roofColor: TG_ROMAN_PALETTE.kilnTiles[3],
      gableWallColor: marble,
      turn: 0,
    });
  }

  // --- 5. NW Carceres (12 Starting Stalls), Porta Pompae, Tribunal Editoris & Oppida Towers (+u) ---
  const carcU = L / 2 - carceresD / 2 - 0.6;
  const oppidaW = Math.min(14.5, standD * 0.55);
  const gateSpanV = Math.max(12, W - oppidaW * 2);
  const portaW = Math.min(9.5, gateSpanV * 0.12);
  const wingSpanV = Math.max(4, (gateSpanV - portaW) / 2);
  const carcH = Math.min(11.5, H * 0.42);

  // Two slightly angled 6-stall starting gate wings (12 ostia total) with herm piers
  for (const sv of [-1, 1] as const) {
    const wingV = sv * (portaW / 2 + wingSpanV / 2);
    const cantTurn = Math.PI / 2 - sv * 0.045; // Subtle curve equalizing run distance to the spina!
    k.arcade(
      carcU - 0.6,
      wingV,
      y,
      wingSpanV,
      carceresD * 0.58,
      carcH,
      6,
      (wingSpanV / 6) * 0.68,
      carcH * 0.56,
      travertine,
      cantTurn,
      TG_SURF.travertineAshlar
    );
    k.box(
      carcU - 0.6,
      wingV,
      y + carcH,
      wingSpanV + 0.4,
      carceresD * 0.66,
      0.95,
      marble,
      TG_SURF.grandAshlar,
      TG_SURF.marblePaving,
      cantTurn
    );
    // Timber & bronze lattice starting gates (`detail: true`)
    for (let g = 0; g < 6; g++) {
      const gv =
        sv * (portaW / 2 + (wingSpanV * (g + 0.5)) / 6);
      k.box(
        carcU - 0.8,
        gv,
        y + 0.1,
        0.28,
        (wingSpanV / 6) * 0.6,
        carcH * 0.44,
        TG_ROMAN_PALETTE.verdigris,
        TG_SURF.timberGrain,
        undefined,
        0,
        true
      );
    }
  }

  // Central ceremonial Porta Pompae + Magistrate's Tribunal Editoris (mappa-dropping loggia) + Quadriga
  const portaH = carcH * 1.24;
  k.arcade(
    carcU,
    0,
    y,
    portaW,
    carceresD * 0.72,
    portaH,
    1,
    portaW * 0.56,
    portaH * 0.62,
    marble,
    Math.PI / 2,
    TG_SURF.grandAshlar
  );
  const tribH = Math.min(5.2, H * 0.19);
  k.box(
    carcU,
    0,
    y + portaH,
    carceresD * 0.68,
    portaW * 1.06,
    tribH,
    marble,
    TG_SURF.grandAshlar
  );
  // Crimson velum cloth banner & gilt-bronze quadriga facing -u down the arena
  k.box(
    carcU - carceresD * 0.36,
    0,
    y + portaH + 0.3,
    0.24,
    portaW * 0.65,
    1.15,
    TG_ROMAN_PALETTE.awningMadder,
    TG_SURF.linenCloth,
    undefined,
    0,
    true
  );
  k.quadriga(
    carcU,
    0,
    y + portaH + tribH,
    Math.min(3.8, portaW * 0.42),
    Math.PI,
    gilt
  );

  // Twin corner Oppida towers (Varro LL 5.153: turreted starting-gate bastions with Tiny Glade quoins & kiln roofs)
  const oppidaH = Math.min(H * 0.92, 24.5);
  for (const sv of [-1, 1] as const) {
    const ov = sv * (W / 2 - oppidaW / 2 - 0.4);
    k.quoinedWallBox(
      carcU,
      ov,
      y,
      carceresD * 0.92,
      oppidaW,
      oppidaH,
      {
        wallColor: mix(travertine, TG_ROMAN_PALETTE.limewashOchre, 0.35),
        quoinColor: travertine,
        dadoColor: TG_ROMAN_PALETTE.pompeianRed,
        floors: 3,
      }
    );
    // Crenellated cornice + sagging kiln-terracotta pavilion roof
    k.box(
      carcU,
      ov,
      y + oppidaH,
      carceresD * 0.98,
      oppidaW + 0.6,
      0.75,
      shade(travertine, 1.04),
      TG_SURF.travertineAshlar
    );
    k.saggingGableRoof(
      carcU,
      ov,
      y + oppidaH + 0.75,
      oppidaW * 0.88,
      carceresD * 0.86,
      carceresD * 0.26,
      {
        roofColor: k.pickKilnTile(),
        gableWallColor: travertine,
        turn: Math.PI / 2,
      }
    );
  }

  // --- 6. Central Barrier (Spina / Euripus) with Metae, Lap-Counters, Shrines & Racing Quadrigae ---
  const spinaL = Math.min(342, straightL * 0.66);
  const spinaW = Math.min(8.6, trackW * 0.115);
  const spinaH = 1.55;
  const spinaU = straightMidU - straightL * 0.03;
  const spinaTurn = 0.018; // Authentic slight oblique angle opening the right-hand break throat!
  const cs = Math.cos(spinaTurn);
  const sn = Math.sin(spinaTurn);
  const spinaAt = (lu: number, lv = 0): [number, number] => [
    spinaU + lu * cs - lv * sn,
    lu * sn + lv * cs,
  ];

  // Marble-revetted euripus podium with raised side coping curbs & recessed cerulean water channels
  k.box(
    spinaU,
    0,
    y + 0.25,
    spinaL,
    spinaW,
    spinaH * 0.78,
    marble,
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving,
    spinaTurn
  );
  // Continuous cerulean euripus water sheet inside the marble channel
  k.box(
    spinaU,
    0,
    y + 0.25 + spinaH * 0.78,
    spinaL * 0.94,
    spinaW * 0.72,
    spinaH * 0.15,
    water,
    undefined,
    undefined,
    spinaTurn
  );
  // Raised Carrara marble side coping walls & end bulkheads framing the water channel
  for (const sv of [-1, 1] as const) {
    const [curbU, curbV] = spinaAt(0, sv * (spinaW * 0.42));
    k.box(
      curbU,
      curbV,
      y + 0.25 + spinaH * 0.76,
      spinaL,
      spinaW * 0.16,
      spinaH * 0.24,
      marble,
      TG_SURF.grandAshlar,
      TG_SURF.marblePaving,
      spinaTurn
    );
  }
  for (const su of [-1, 1] as const) {
    const [endU, endV] = spinaAt(su * (spinaL * 0.48), 0);
    k.box(
      endU,
      endV,
      y + 0.25 + spinaH * 0.76,
      spinaL * 0.04,
      spinaW,
      spinaH * 0.24,
      marble,
      TG_SURF.grandAshlar,
      TG_SURF.marblePaving,
      spinaTurn
    );
  }

  // Meta Prima (-spinaL/2) & Meta Secunda (+spinaL/2): 3 gilt-bronze cones on semicircular marble drums
  for (const endSgn of [-1, 1] as const) {
    const [mu, mv] = spinaAt(endSgn * (spinaL / 2 + 4.4), 0);
    const drumR = Math.min(3.8, spinaW * 0.48);
    k.cyl(mu, mv, y + 0.25, drumR, 2.5, marble, 16, undefined, TG_SURF.grandAshlar, TG_SURF.marblePaving);
    for (const ci of [-1, 0, 1] as const) {
      const [cu, cv] = spinaAt(endSgn * (spinaL / 2 + 4.4), ci * drumR * 0.54);
      k.cyl(cu, cv, y + 2.75, 0.74, 6.2, gilt, 10, 0.14);
      k.dome(cu, cv, y + 8.95, 0.26, 0.42, gilt, 8, undefined, true);
    }
  }

  // Subterranean Altar of Consus (Ara Consi) curbed sacred pit beside Meta Prima
  const [consuU, consuV] = spinaAt(-spinaL / 2 - 9.8, 0);
  k.box(consuU, consuV, y + 0.25, 3.2, 2.8, 0.95, travertine, TG_SURF.travertineAshlar, TG_SURF.marblePaving, spinaTurn);
  k.box(consuU, consuV, y + 1.2, 1.5, 1.2, 0.85, marble, TG_SURF.grandAshlar, undefined, spinaTurn, true);

  if (spinaL >= 60) {
    const spinaTop = y + 0.25 + spinaH;
    const addIslandBridge = (lu: number, bridgeLen: number) => {
      const [bu, bv] = spinaAt(lu, 0);
      k.box(
        bu,
        bv,
        y + 0.25 + spinaH * 0.76,
        bridgeLen,
        spinaW * 0.96,
        spinaH * 0.24,
        marble,
        TG_SURF.grandAshlar,
        TG_SURF.marblePaving,
        spinaTurn
      );
    };

    // A) Seven Ova (Eggs, 174 BCE) lap-counter entablature frame
    addIslandBridge(-spinaL * 0.33, 6.4);
    const [ovaU, ovaV] = spinaAt(-spinaL * 0.33, 0);
    const [ovaC1U, ovaC1V] = spinaAt(-spinaL * 0.33 - 2.1, 0);
    const [ovaC2U, ovaC2V] = spinaAt(-spinaL * 0.33 + 2.1, 0);
    k.col(ovaC1U, ovaC1V, spinaTop, 0.34, 4.8, "corinthian", marble);
    k.col(ovaC2U, ovaC2V, spinaTop, 0.34, 4.8, "corinthian", marble);
    k.box(ovaU, ovaV, spinaTop + 4.8, 5.4, 1.35, 0.62, marble, TG_SURF.grandAshlar, undefined, spinaTurn);
    for (let o = 0; o < 7; o++) {
      const [ox, oz] = spinaAt(-spinaL * 0.33 - 2.1 + o * 0.7, 0);
      k.dome(ox, oz, spinaTop + 5.42, 0.22, 0.46, gilt, 7, undefined, true);
    }

    // B) Seven Delphini (Agrippa's Bronze Dolphins, 33 BCE) water-spout lap-counter frame
    addIslandBridge(spinaL * 0.33, 6.6);
    const [delU, delV] = spinaAt(spinaL * 0.33, 0);
    const [delC1U, delC1V] = spinaAt(spinaL * 0.33 - 2.2, 0);
    const [delC2U, delC2V] = spinaAt(spinaL * 0.33 + 2.2, 0);
    k.col(delC1U, delC1V, spinaTop, 0.34, 4.8, "corinthian", TG_ROMAN_PALETTE.cipollino);
    k.col(delC2U, delC2V, spinaTop, 0.34, 4.8, "corinthian", TG_ROMAN_PALETTE.cipollino);
    k.box(delU, delV, spinaTop + 4.8, 5.6, 1.4, 0.62, marble, TG_SURF.grandAshlar, undefined, spinaTurn);
    for (let dIdx = 0; dIdx < 7; dIdx++) {
      const [dx, dz] = spinaAt(spinaL * 0.33 - 2.1 + dIdx * 0.7, 0);
      k.box(
        dx,
        dz,
        spinaTop + 5.45,
        0.34,
        0.72,
        0.48,
        dIdx % 2 === 0 ? gilt : TG_ROMAN_PALETTE.verdigris,
        undefined,
        undefined,
        spinaTurn,
        true
      );
    }

    // C) Statue of Cybele (Magna Mater) seated on a leaping bronze lion
    addIslandBridge(-spinaL * 0.16, 4.6);
    const [cybU, cybV] = spinaAt(-spinaL * 0.16, 0);
    const [lionU, lionV] = spinaAt(-spinaL * 0.16 + 0.15, 0);
    k.box(cybU, cybV, spinaTop, 3.0, 2.1, 1.6, marble, TG_SURF.grandAshlar, undefined, spinaTurn);
    k.box(lionU, lionV, spinaTop + 1.6, 1.9, 0.75, 0.85, gilt, undefined, undefined, spinaTurn, true);
    k.cyl(cybU, cybV, spinaTop + 2.45, 0.34, 1.35, bronze, 8, 0.24, undefined, undefined, true);
    k.cyl(cybU, cybV, spinaTop + 3.8, 0.28, 0.35, gilt, 8, undefined, undefined, undefined, true);

    // D) Tetrastyle Spina Pavilion / Shrine with Tiny Glade sagging terracotta roof
    addIslandBridge(spinaL * 0.15, 5.8);
    const [pavU, pavV] = spinaAt(spinaL * 0.15, 0);
    for (const du of [-1.8, 1.8]) {
      for (const dv of [-1.4, 1.4]) {
        const [cu, cv] = spinaAt(spinaL * 0.15 + du, dv);
        k.col(cu, cv, spinaTop, 0.28, 3.8, "corinthian", marble);
      }
    }
    k.box(pavU, pavV, spinaTop + 3.8, 4.4, 3.6, 0.48, marble, TG_SURF.grandAshlar, undefined, spinaTurn);
    k.saggingGableRoof(pavU, pavV, spinaTop + 4.28, 4.5, 3.6, 1.05, {
      roofColor: TG_ROMAN_PALETTE.kilnTiles[2],
      gableWallColor: marble,
      turn: spinaTurn,
      antefixes: true,
    });
    k.statue(pavU, pavV, spinaTop, 2.5, gilt, false, false);

    // E) Winged Victory honorary columns & Shrine of Murcia with sacred myrtle/cypress trees
    for (const vu of [-spinaL * 0.24, spinaL * 0.24]) {
      addIslandBridge(vu, 3.2);
      const [colU, colV] = spinaAt(vu, 0);
      k.box(colU, colV, spinaTop, 1.6, 1.6, 1.1, marble, TG_SURF.grandAshlar, undefined, spinaTurn);
      k.col(colU, colV, spinaTop + 1.1, 0.38, 6.2, "corinthian", TG_ROMAN_PALETTE.gialloAntico);
      k.statue(colU, colV, spinaTop + 7.3, 2.3, gilt, false, false);
    }

    // Stepped marble spina station & sacred greenery (`detail: true`)
    addIslandBridge(-spinaL * 0.05, 6.8);
    const [murciaU, murciaV] = spinaAt(-spinaL * 0.05, 0);
    const [cyp1U, cyp1V] = spinaAt(-spinaL * 0.05 - 2.4, 1.3);
    const [cyp2U, cyp2V] = spinaAt(spinaL * 0.15 + 2.4, -1.3);
    k.box(murciaU, murciaV, spinaTop, 4.4, 4.0, 0.65, travertine, TG_SURF.travertineAshlar, TG_SURF.marblePaving, spinaTurn);
    k.cypress(cyp1U, cyp1V, spinaTop, 7.6);
    k.cypress(cyp2U, cyp2V, spinaTop, 7.2);

    // F) Four miniature racing faction quadrigae (`detail: true`) rounding the spina counter-clockwise:
    // Outbound (-v Aventine lane, heading -u): Greens (Prasina) leading Blues (Veneta)
    k.quadriga(spinaU + spinaL * 0.12, -trackW * 0.24, y + 0.28, 2.6, Math.PI, "#3e7a44");
    k.quadriga(spinaU + spinaL * 0.25, -trackW * 0.31, y + 0.28, 2.6, Math.PI, "#386294");
    // Inbound (+v Palatine finishing straight, heading +u): Reds (Russata) dueling Whites (Albata)
    k.quadriga(spinaU - spinaL * 0.06, trackW * 0.23, y + 0.28, 2.6, 0, "#b5372a");
    k.quadriga(spinaU - spinaL * 0.18, trackW * 0.3, y + 0.28, 2.6, 0, "#ede6d8");
  }

  // Tiny Glade bryophyte moss cushions on euripus water rims & climbing ivy on outer tufa/travertine piers
  k.mossCushions(spinaU, spinaW * 0.42, y + 0.25 + spinaH, 12, 0.8, 5, 0.34);
  k.climbingIvy(straightMidU - straightL * 0.32, -(W / 2 - 0.15), y + 0.4, tier1H * 0.82, -Math.PI / 2);
  k.climbingIvy(straightMidU + straightL * 0.28, W / 2 - 0.15, y + 0.4, tier1H * 0.78, Math.PI / 2);

  return k.out;
}

/**
 * 3. Obelisk of Ramesses II in the Circus Maximus (`a2-obelisk-ramesses`, 10 BCE – AD 1587)
 * Aswan rose-granite monolith (~24 m shaft) begun by Seti I and completed by Ramesses II at Heliopolis,
 * transported to Rome by Augustus in 10 BCE after the annexation of Egypt and dedicated to Sol (`CIL VI 701`:
 * `AEGYPTO IN POTESTATEM POPVLI ROMANI REDACTA SOLI DONVM DEDIT`; Pliny `NH` 36.71). Re-erected in Piazza del Popolo (1589).
 */
function buildObeliskRamesses(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { y } = ctx.p;
  const L = Math.max(2.6, ctx.p.L);
  const W = Math.max(2.6, ctx.p.W);
  const H = Math.max(12, ctx.p.H);

  // Respect compact Placed footprint (DEFAULT_SIZE.obelisk = [3, 3, 25]) while scaling smoothly if larger
  const maxSpan = Math.min(Math.min(L, W) * 0.96, H * 0.22);
  const travertine = TG_ROMAN_PALETTE.travertine;
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const roseGranite = "#be7058"; // Warm Syene (Aswan) Heliopolis rose-red granite
  const bronze = TG_ROMAN_PALETTE.agedBronze;
  const gilt = TG_ROMAN_PALETTE.giltBronze;

  // 1. Euripus spina travertine plinth & molded Luna marble base step (0 .. 0.06 H)
  const step1H = H * 0.035;
  const step2H = H * 0.025;
  k.box(
    0,
    0,
    y,
    maxSpan,
    maxSpan,
    step1H,
    travertine,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );
  k.box(
    0,
    0,
    y + step1H,
    maxSpan * 0.88,
    maxSpan * 0.88,
    step2H,
    shade(marble, 0.97),
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );

  // 2. Augustan Luna Marble Dedicatory Pedestal (`CIL VI 701`, 0.06 H .. 0.195 H)
  const dieY = y + step1H + step2H;
  const dieH = H * 0.135;
  const dieW = maxSpan * 0.76;

  // Base torus molding, main inscribed die, and projecting dentil cornice
  k.box(0, 0, dieY, dieW * 1.08, dieW * 1.08, dieH * 0.12, shade(marble, 1.02), TG_SURF.grandAshlar);
  k.box(0, 0, dieY + dieH * 0.12, dieW, dieW, dieH * 0.74, marble, TG_SURF.grandAshlar);
  k.box(
    0,
    0,
    dieY + dieH * 0.86,
    dieW * 1.12,
    dieW * 1.12,
    dieH * 0.14,
    shade(marble, 1.04),
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );

  // Four framed CIL VI 701 inscription panels (`SOLI DONVM DEDIT`) with gilt solar discs (`detail: true`)
  for (const [du, dv, w, d] of [
    [0, dieW / 2 + 0.03, dieW * 0.74, 0.05],
    [0, -dieW / 2 - 0.03, dieW * 0.74, 0.05],
    [dieW / 2 + 0.03, 0, 0.05, dieW * 0.74],
    [-dieW / 2 - 0.03, 0, 0.05, dieW * 0.74],
  ] as const) {
    k.box(du, dv, dieY + dieH * 0.22, w, d, dieH * 0.52, shade(marble, 0.93), undefined, undefined, 0, true);
    k.box(
      du * 1.02,
      dv * 1.02,
      dieY + dieH * 0.54,
      w * 0.82 + 0.02,
      d * 0.82 + 0.02,
      dieH * 0.12,
      gilt,
      undefined,
      undefined,
      0,
      true
    );
  }

  // 3. Four Cast-Bronze Astragal Corner Supports raising the granite monolith above the marble die
  const astY = dieY + dieH;
  const astH = H * 0.015;
  const footW = dieW * 0.8;
  const topW = footW * 0.65;
  const cornerOff = footW * 0.36;
  const padW = footW * 0.26;
  // Recessed dark core + 4 bronze corner astragals
  k.box(0, 0, astY, footW * 0.58, footW * 0.58, astH, shade(travertine, 0.72));
  for (const su of [-1, 1] as const) {
    for (const sv of [-1, 1] as const) {
      k.box(
        su * cornerOff,
        sv * cornerOff,
        astY,
        padW,
        padW,
        astH,
        bronze,
        undefined,
        undefined,
        0,
        true
      );
    }
  }

  // 4. Multi-Register Tapered Aswan Rose-Granite Shaft (Seti I & Ramesses II, 0.21 H .. 0.91 H)
  const shaftY = astY + astH;
  const shaftH = H * 0.7;
  const segs = 3;
  for (let s = 0; s < segs; s++) {
    const t0 = s / segs;
    const t1 = (s + 1) / segs;
    const w0 = footW + (topW - footW) * t0;
    const w1 = footW + (topW - footW) * t1;
    const segC = shade(roseGranite, 0.97 + s * 0.03);
    k.frustum(
      0,
      0,
      shaftY + shaftH * t0,
      w0,
      w0,
      (shaftH / segs) + 0.02,
      w1,
      w1,
      segC,
      TG_SURF.grandAshlar
    );

    // Sunken vertical hieroglyphic cartouche registers on all 4 faces (`detail: true`)
    const midW = (w0 + w1) * 0.5;
    const bandY = shaftY + shaftH * (t0 + 0.08 / segs);
    const bandH = (shaftH / segs) * 0.82;
    const glyphC = shade(roseGranite, 0.8);
    k.box(0, midW / 2 + 0.015, bandY, midW * 0.32, 0.03, bandH, glyphC, undefined, undefined, 0, true);
    k.box(0, -midW / 2 - 0.015, bandY, midW * 0.32, 0.03, bandH, glyphC, undefined, undefined, 0, true);
    k.box(midW / 2 + 0.015, 0, bandY, 0.03, midW * 0.32, bandH, glyphC, undefined, undefined, 0, true);
    k.box(-midW / 2 - 0.015, 0, bandY, 0.03, midW * 0.32, bandH, glyphC, undefined, undefined, 0, true);
  }

  // 5. Benben Pyramidion & Augustan Gilt-Bronze Solar Sphere (`Pila`) + Spike (Pliny NH 36.71–72)
  const pyrY = shaftY + shaftH;
  const pyrH = H * 0.06;
  k.pyr(0, 0, pyrY, topW, topW, pyrH, shade(roseGranite, 1.06), TG_SURF.grandAshlar);
  // Gilt-bronze cap collar, solar globe, and radiate gnomon/finial spike reaching y + H
  const finY = pyrY + pyrH * 0.92;
  const finH = H - (finY - y);
  k.cyl(0, 0, finY, topW * 0.16, finH * 0.22, bronze, 8, topW * 0.1, undefined, undefined, true);
  k.dome(0, 0, finY + finH * 0.18, topW * 0.22, finH * 0.42, gilt, 10);
  k.cyl(0, 0, finY + finH * 0.55, topW * 0.06, finH * 0.45, gilt, 6, 0.01);

  // Tiny Glade bryophyte moss cushions on exposed Step 1 perimeter ledges & climbing ivy from marble die foot
  k.mossCushions(0, maxSpan * 0.46, y + step1H, maxSpan * 0.65, 0.1, 2, 0.16);
  k.mossCushions(-maxSpan * 0.46, 0, y + step1H, 0.1, maxSpan * 0.65, 2, 0.16);
  k.climbingIvy(-dieW * 0.5, -dieW * 0.2, dieY, dieH * 0.82, Math.PI);

  return k.out;
}

/**
 * 4. Obelisk of Thutmose III in the Circus Maximus (`a2-obelisk-thutmose`, AD 357 – 1587)
 * The tallest standing Egyptian obelisk in the world (32 m Karnak red granite monolith, ~455 tons),
 * quarried for Thutmose III and erected at Karnak by Thutmose IV, brought to Alexandria for Constantine,
 * and barged up the Tiber and raised on the Circus Maximus spina by Constantius II in AD 357 (`Ammianus
 * Marcellinus` 17.4.6–23; 24-hexameter verse inscription `CIL VI 1163`). Re-erected at the Lateran (1588).
 * Features a Late-Antique Proconnesian marble & Imperial porphyry pedestal, 4 bronze corner astragals,
 * triple-column 18th-Dynasty hieroglyphs, and Ammianus's gilt-bronze blazing torch finial (`figura facis`).
 */
function buildObeliskThutmose(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { y } = ctx.p;
  const L = Math.max(2.8, ctx.p.L);
  const W = Math.max(2.8, ctx.p.W);
  const H = Math.max(16, ctx.p.H);

  // Bounded cleanly within [-L/2, +L/2] x [-W/2, +W/2] (DEFAULT_SIZE.obelisk = [3, 3, 25], Karnak base = 2.77 m)
  const maxSpan = Math.min(Math.min(L, W) * 0.98, H * 0.2);
  const travertine = TG_ROMAN_PALETTE.travertine;
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const porphyry = TG_ROMAN_PALETTE.porphyry;
  const giallo = TG_ROMAN_PALETTE.gialloAntico;
  const karnakGranite = "#ac5b46"; // Deep warm Aswan porphyritic red granite from Karnak
  const gilt = TG_ROMAN_PALETTE.giltBronze;
  const bronze = TG_ROMAN_PALETTE.agedBronze;

  // 1. Heavy Travertine & Giallo Antico Stepped Foundation Socle (0 .. 0.054 H)
  const step1H = H * 0.032;
  const step2H = H * 0.022;
  k.box(
    0,
    0,
    y,
    maxSpan,
    maxSpan,
    step1H,
    travertine,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );
  k.box(
    0,
    0,
    y + step1H,
    maxSpan * 0.91,
    maxSpan * 0.91,
    step2H,
    giallo,
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );

  // 2. Constantinian Proconnesian Marble & Imperial Porphyry Pedestal (`CIL VI 1163`, AD 357)
  const dieY = y + step1H + step2H;
  const dieH = H * 0.116;
  const dieW = maxSpan * 0.82;

  // Lower Imperial porphyry collar, Proconnesian marble die, upper porphyry necking, and modillion cornice
  k.box(0, 0, dieY, dieW * 1.07, dieW * 1.07, dieH * 0.12, porphyry, TG_SURF.grandAshlar);
  k.box(0, 0, dieY + dieH * 0.12, dieW, dieW, dieH * 0.68, marble, TG_SURF.grandAshlar);
  k.box(0, 0, dieY + dieH * 0.8, dieW * 1.04, dieW * 1.04, dieH * 0.07, porphyry, TG_SURF.grandAshlar);
  k.box(
    0,
    0,
    dieY + dieH * 0.87,
    dieW * 1.1,
    dieW * 1.1,
    dieH * 0.13,
    shade(marble, 1.03),
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );

  // Four Constantinian 24-hexameter verse inscription & capstan-raising relief panels (`detail: true`)
  for (const [du, dv, w, d] of [
    [0, dieW / 2 + 0.03, dieW * 0.78, 0.05],
    [0, -dieW / 2 - 0.03, dieW * 0.78, 0.05],
    [dieW / 2 + 0.03, 0, 0.05, dieW * 0.78],
    [-dieW / 2 - 0.03, 0, 0.05, dieW * 0.78],
  ] as const) {
    // Upper hexameter epigraphic tablet (`PATRIS OPVS MVNVSQVE TVVM...`)
    k.box(du, dv, dieY + dieH * 0.44, w, d, dieH * 0.3, shade(marble, 0.94), undefined, undefined, 0, true);
    k.box(
      du * 1.02,
      dv * 1.02,
      dieY + dieH * 0.56,
      w * 0.84 + 0.02,
      d * 0.84 + 0.02,
      dieH * 0.11,
      gilt,
      undefined,
      undefined,
      0,
      true
    );
    // Lower relief register recalling the timber capstans & 300-oar Tiber transport (Ammianus 17.4.12–15)
    k.box(du, dv, dieY + dieH * 0.17, w, d, dieH * 0.21, shade(travertine, 0.94), TG_SURF.travertineAshlar, undefined, 0, true);
  }

  // 3. Four Massive Cast Gilt-Bronze Corner Astragal Blocks Bearing the 455-Ton Shaft
  const astY = dieY + dieH;
  const astH = H * 0.015;
  const footW = dieW * 0.84;
  const topW = footW * 0.68; // Exact Karnak taper ratio (1.88 m / 2.77 m = 0.68)
  const cornerOff = footW * 0.36;
  const padW = footW * 0.28;
  k.box(0, 0, astY, footW * 0.6, footW * 0.6, astH, shade(porphyry, 0.78));
  for (const su of [-1, 1] as const) {
    for (const sv of [-1, 1] as const) {
      k.box(
        su * cornerOff,
        sv * cornerOff,
        astY,
        padW,
        padW,
        astH,
        gilt,
        undefined,
        undefined,
        0,
        true
      );
    }
  }

  // 4. Colossal 32-Meter Karnak Red Granite Shaft in 4 Tapered Registers (0.185 H .. 0.91 H)
  const shaftY = astY + astH;
  const shaftH = H * 0.725;
  const segs = 4;
  for (let s = 0; s < segs; s++) {
    const t0 = s / segs;
    const t1 = (s + 1) / segs;
    const w0 = footW + (topW - footW) * t0;
    const w1 = footW + (topW - footW) * t1;
    const segC = shade(karnakGranite, 0.96 + s * 0.028);
    k.frustum(
      0,
      0,
      shaftY + shaftH * t0,
      w0,
      w0,
      (shaftH / segs) + 0.02,
      w1,
      w1,
      segC,
      TG_SURF.grandAshlar
    );

    // Triple vertical hieroglyphic columns per face (central Thutmose III + flanking Thutmose IV, `detail: true`)
    const midW = (w0 + w1) * 0.5;
    const bandY = shaftY + shaftH * (t0 + 0.07 / segs);
    const bandH = (shaftH / segs) * 0.84;
    const glyphC = shade(karnakGranite, 0.78);
    for (const off of [-0.24, 0, 0.24] as const) {
      const stripW = off === 0 ? midW * 0.14 : midW * 0.1;
      k.box(off * midW, midW / 2 + 0.015, bandY, stripW, 0.03, bandH, glyphC, undefined, undefined, 0, true);
      k.box(off * midW, -midW / 2 - 0.015, bandY, stripW, 0.03, bandH, glyphC, undefined, undefined, 0, true);
      k.box(midW / 2 + 0.015, off * midW, bandY, 0.03, stripW, bandH, glyphC, undefined, undefined, 0, true);
      k.box(-midW / 2 - 0.015, off * midW, bandY, 0.03, stripW, bandH, glyphC, undefined, undefined, 0, true);
    }
  }

  // 5. Tall 18th-Dynasty Karnak Pyramidion & Ammianus's Golden Blazing Torch (`Figura Facis`, 17.4.15)
  const pyrY = shaftY + shaftH;
  const pyrH = H * 0.062;
  k.pyr(0, 0, pyrY, topW, topW, pyrH, shade(karnakGranite, 1.07), TG_SURF.grandAshlar);

  // Molded bronze calyx cup + gilt-bronze blazing torch flame replacing the lightning-struck sphere
  const torchY = pyrY + pyrH * 0.92;
  const torchH = H - (torchY - y);
  k.cyl(0, 0, torchY, topW * 0.14, torchH * 0.36, bronze, 8, topW * 0.24, undefined, undefined, true);
  k.cyl(0, 0, torchY + torchH * 0.34, topW * 0.22, torchH * 0.42, gilt, 8, topW * 0.08);
  k.cyl(0, 0, torchY + torchH * 0.72, topW * 0.11, torchH * 0.28, "#ecc254", 7, 0.01);

  // Tiny Glade storytelling: damp spina moss cushions on exposed Step 1 rims & trailing ivy on Constantinian die
  k.mossCushions(0, -maxSpan * 0.46, y + step1H, maxSpan * 0.7, 0.1, 3, 0.18);
  k.mossCushions(maxSpan * 0.46, 0, y + step1H, 0.1, maxSpan * 0.7, 2, 0.18);
  k.climbingIvy(dieW * 0.5, dieW * 0.18, dieY, dieH * 0.85, 0);

  return k.out;
}

export const MONUMENT_SHARD_M21: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a2-arcus-argentariorum",
      title: "Arch of the Moneychangers (Arcus Argentariorum)",
      latinName: "Arcus Argentariorum (Monumentum Argentariorum)",
      category: "monument",
      culture: "roman",
      eraSpan: [204, 2100],
      landmarkIds: ["a2-arcus-argentariorum"],
      dimensionsM: [6, 3, 7],
      materials: [
        "Pentelic & Proconnesian white marble",
        "Travertine base pedestals",
        "Silex basalt threshold paving",
        "Gilt & aged bronze imperial statuary and signa medallions",
      ],
      tinyGladeDetails: [
        "Authentic flat-linteled (trabeated) Severan marble portal with coffered ceiling soffit",
        "Composite corner pilasters adorned with praetorian signa medallions",
        "Interior jamb reliefs including the chiselled damnatio memoriae scar of Geta (AD 212)",
        "Imperial bronze portrait group with Geta's empty chiselled pedestal on the attic",
        "Damp Velabrum bryophyte moss cushions and climbing Hedera ivy on the eastern pier",
      ],
      historicalSources: [
        "CIL VI 1035 (Severan dedicatory inscription of AD 204 recut after AD 212)",
        "Platner-Ashby 1929, A Topographical Dictionary of Ancient Rome, s.v. Arcus Septimii Severi (in Foro Boario), p. 54",
        "LTUR I, s.v. Arcus Septimii Severi (Forum Boarium) (M. Andreussi)",
        "M. Pallottino 1946, L'Arco degli Argentari",
        "Lanciani FUR pl. 29; Claridge Rome (2010)",
      ],
      districtTag: "Forum Boarium / Velabrum",
      audit: {
        passed: true,
        auditedBy: "critic-c04",
        vertexCount: 5876,
        triangleCount: 2818,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Relocated buried west-pier moss cushions onto exposed Velabrum socle edge; verified authentic flat-linteled trabeated portal, CIL VI 1035, Geta damnatio memoriae scar & empty attic plinth, and exact rome.json dims [6,3,7].",
      },
    },
    build: buildArcusArgentariorum,
  },
  {
    meta: {
      id: "monument:rome:a2-circus-maximus",
      title: "Circus Maximus",
      latinName: "Circus Maximus",
      category: "monument",
      culture: "roman",
      eraSpan: [-329, 1100],
      landmarkIds: ["a2-circus-maximus"],
      dimensionsM: [595.6, 149.9, 28],
      materials: [
        "Travertine three-storey exterior arcades",
        "Opus testaceum brick-faced tabernae vaults",
        "Carrara marble cavea seating, Pulvinar, and Arch of Titus",
        "Kiln-fired 6-swatch terracotta porticus & shrine roofs",
        "Gilt-bronze metae, quadrigae, ova, and delphini",
      ],
      tinyGladeDetails: [
        "Three-tier travertine Tuscan/Ionic/Corinthian façade with recessed brick tabernae & velarium masts",
        "Semicircular sphendone split axially for the Triple Triumphal Arch of Titus (AD 81) & bronze quadriga",
        "Twelve canted carceres starting gates flanked by quoined oppida towers & Tribunal Editoris quadriga",
        "Palatine hexastyle Pulvinar & Aventine Temple of Sol Indiges with sagging 6-swatch kiln roofs",
        "Oblique euripus water-basin spina with triple gilt metae, Ara Consi, 7 ova, 7 delphini, Cybele on lion, and 4 Red/White/Green/Blue racing quadrigae",
      ],
      historicalSources: [
        "Livy 8.20.2 (carceres of 329 BCE) & 41.27.6 (ova of 174 BCE)",
        "Dionysius of Halicarnassus, Antiquitates Romanae 3.68; Pliny NH 36.102",
        "Procopius, De Bello Gothico 7.37.4 (last chariot races held by Totila in AD 549)",
        "John H. Humphrey 1986, Roman Circuses: Arenas for Chariot Racing, ch. 3–5",
        "Platner-Ashby 1929, p. 114–120; LTUR I, s.v. Circus Maximus (P. Ciancio Rossetto)",
        "Lanciani FUR pl. 35 & Forma Urbis Romae fr. 7a–e; Claridge Rome (2010)",
      ],
      districtTag: "Vallis Murcia (Palatine–Aventine)",
      audit: {
        passed: true,
        auditedBy: "critic-c04",
        vertexCount: 79553,
        triangleCount: 35195,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Clean audit pass on 595.6x149.9x28m Trajanic/Severan Circus Maximus: verified all 3-tier arcades, sphendone Arch of Titus, 12 canted carceres, oppida, Pulvinar, Temple of Sol, oblique euripus spina, 4 racing quadrigae & exact rome.json metadata.",
      },
    },
    build: buildCircusMaximus,
  },
  {
    meta: {
      id: "monument:rome:a2-obelisk-ramesses",
      title: "Obelisk of Ramesses II in the Circus Maximus",
      latinName: "Obeliscus Augusti in Circo Maximo",
      category: "monument",
      culture: "roman",
      eraSpan: [-10, 1587],
      landmarkIds: ["a2-obelisk-ramesses"],
      dimensionsM: [3, 3, 24],
      materials: [
        "Syene (Aswan) Heliopolis rose-red granite monolith",
        "Luna (Carrara) marble Augustan dedicatory pedestal",
        "Travertine spina plinth",
        "Gilt & cast aged bronze astragal supports and solar pila finial",
      ],
      tinyGladeDetails: [
        "Stepped travertine & Luna marble pedestal inscribed to Sol (`CIL VI 701`, 10 BCE)",
        "Four cast-bronze corner astragal blocks raising the monolith foot with a crisp shadow gap",
        "Three-register tapered Heliopolis rose-granite shaft with sunken Seti I & Ramesses II hieroglyphic bands",
        "Augustan gilt-bronze solar sphere (pila) and radiate gnomon spike atop the benben pyramidion",
        "Bryophyte moss cushions on the spina plinth and delicate climbing Hedera ivy",
      ],
      historicalSources: [
        "Pliny, Naturalis Historia 36.71–72",
        "CIL VI 701 (`AEGYPTO IN POTESTATEM POPVLI ROMANI REDACTA SOLI DONVM DEDIT`, 10 BCE)",
        "John H. Humphrey 1986, Roman Circuses, p. 269–272",
        "Platner-Ashby 1929, s.v. Obeliscus Augusti in Circo Maximo, p. 366–367",
        "LTUR III, s.v. Obeliscus Augusti: Circus Maximus; Claridge Rome (2010)",
      ],
      districtTag: "Vallis Murcia (Circus Maximus Spina)",
      audit: {
        passed: true,
        auditedBy: "critic-c04",
        vertexCount: 1969,
        triangleCount: 945,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Relocated moss cushions out of Step 2 onto exposed Step 1 perimeter ledges and started climbing ivy cleanly at dieY; verified CIL VI 701 pedestal, 4 bronze astragals, solar pila finial & exact rome.json dims [3,3,24].",
      },
    },
    build: buildObeliskRamesses,
  },
  {
    meta: {
      id: "monument:rome:a2-obelisk-thutmose",
      title: "Obelisk of Thutmose III in the Circus Maximus",
      latinName: "Obeliscus Constantii in Circo Maximo",
      category: "monument",
      culture: "roman",
      eraSpan: [357, 1587],
      landmarkIds: ["a2-obelisk-thutmose"],
      dimensionsM: [3, 3, 32],
      materials: [
        "Karnak (Aswan) deep red porphyritic granite monolith",
        "Proconnesian marble, Imperial purple porphyry, and Giallo Antico pedestal",
        "Travertine spina foundation",
        "Gilt-bronze corner astragals and blazing torch finial",
      ],
      tinyGladeDetails: [
        "Late-Antique Proconnesian marble pedestal collared in Imperial purple porphyry & Giallo Antico",
        "24-hexameter Constantinian verse tablets (`CIL VI 1163`) & lower capstan-raising relief panels",
        "Four-register 32 m Karnak red-granite shaft with triple-column Thutmose III & IV hieroglyphic strips",
        "Ammianus Marcellinus's gilt-bronze blazing torch finial (`figura facis`, 17.4.15) crowning the benben",
        "Damp spina moss cushions and trailing Hedera ivy on the Constantinian socle",
      ],
      historicalSources: [
        "Ammianus Marcellinus, Res Gestae 17.4.6–23 (eyewitness account of the AD 357 transport & erection)",
        "CIL VI 1163 (24-line Latin hexameter dedication of Constantius II)",
        "John H. Humphrey 1986, Roman Circuses, p. 282–287",
        "Platner-Ashby 1929, s.v. Obeliscus Constantii, p. 367–368",
        "LTUR III, s.v. Obeliscus Constantii; Claridge Rome (2010)",
      ],
      districtTag: "Vallis Murcia (Circus Maximus Spina)",
      audit: {
        passed: true,
        auditedBy: "critic-c04",
        vertexCount: 2834,
        triangleCount: 1374,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Relocated moss cushions out of Step 2 onto exposed Step 1 perimeter ledges and raised climbing ivy start to dieY; verified porphyry-collared CIL VI 1163 pedestal, triple hieroglyphs, blazing torch finial & exact rome.json dims [3,3,32].",
      },
    },
    build: buildObeliskThutmose,
  },
];
