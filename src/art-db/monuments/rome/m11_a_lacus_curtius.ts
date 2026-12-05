// Rome Monument Shard m11 — Central Forum Romanum & Sacra Via Shrines and Imperial Temples
// Bespoke Tiny Glade 3D blueprints for:
//   1. `a-lacus-curtius` — Lacus Curtius (sunken tufa pavement, 12-sided puteal, Marcus Curtius relief & sacred fig/olive/vine)
//   2. `a-cloacina` — Shrine of Venus Cloacina (round Luna marble sacellum, Mussidius Longus balustrade & twin cult statues)
//   3. `a-temple-antoninus-faustina` — Temple of Antoninus and Faustina (cipollino hexastyle porch, mid-stair altar, griffin frieze & quadriga)
//   4. `a-temple-romulus` — Temple of Divus Romulus (Maxentian brick rotunda, concave exedra, porphyry portal, bronze doors & apsed halls)

import {
  TG_ROMAN_PALETTE,
  TG_SURF,
  TgCityKit,
} from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { mix, shade, type Solid } from "@/worlds/cities/engine/solids";

// -------------------------------------------------------------------------------------------------
// 1. Lacus Curtius (`a-lacus-curtius`)
// -------------------------------------------------------------------------------------------------

function buildLacusCurtius(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;

  const effL = Math.max(2.5, L);
  const effW = Math.max(2.5, W);
  const curbH = Math.max(0.75, Math.min(1.45, H > 0 ? H * 1.05 : 1.05));

  const tufa = TG_ROMAN_PALETTE.anisTufa;
  const peperino = TG_ROMAN_PALETTE.peperino;
  const travertine = TG_ROMAN_PALETTE.travertine;
  const marble = TG_ROMAN_PALETTE.carraraMarble;

  // 1. Travertine Forum-level border curb & sunken Caesarian/Republican tufa precinct pavement (Boni 1903-1904)
  const outerL = effL * 0.94;
  const outerW = effW * 0.94;
  k.box(
    0,
    0,
    y,
    outerL,
    outerW,
    0.18,
    TG_ROMAN_PALETTE.travertineWarm,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );

  const paveL = outerL * 0.91;
  const paveW = outerW * 0.91;
  const paveTopY = y + 0.25;
  k.box(
    0,
    0,
    y,
    paveL,
    paveW,
    0.25,
    tufa,
    TG_SURF.rusticAshlar,
    TG_SURF.cobbleCourt
  );
  // Trapezoidal eastern oblique cappellaccio/peperino paving apron attested on Forma Urbis & Boni plan
  k.box(
    -paveL * 0.16,
    paveW * 0.1,
    y,
    paveL * 0.46,
    paveW * 0.56,
    0.26,
    mix(tufa, peperino, 0.45),
    TG_SURF.rusticAshlar,
    TG_SURF.cobbleCourt,
    0.2,
    true
  );

  // 2. Molded travertine & peperino saeptum balustrade enclosing the sacred marsh locus, open at +u threshold
  const wallTh = Math.max(0.24, Math.min(0.38, effW * 0.038));
  const railH = curbH * 0.76;
  const postH = curbH * 1.04;
  const halfU = paveL / 2 - wallTh / 2;
  const halfV = paveW / 2 - wallTh / 2;
  const gateW = Math.min(2.1, paveW * 0.28);
  const frontCheekW = Math.max(0.5, (paveW - gateW) / 2);

  // Rear (-u) & lateral (-v, +v) pluteus screen walls + molded coping
  k.box(-halfU, 0, paveTopY, wallTh, paveW, railH, peperino, TG_SURF.travertineAshlar);
  k.box(
    -halfU,
    0,
    paveTopY + railH,
    wallTh + 0.1,
    paveW + 0.08,
    0.1,
    travertine,
    TG_SURF.travertineAshlar,
    undefined,
    0,
    true
  );

  for (const sv of [-1, 1]) {
    const vz = sv * halfV;
    k.box(0, vz, paveTopY, paveL, wallTh, railH, peperino, TG_SURF.travertineAshlar);
    k.box(
      0,
      vz,
      paveTopY + railH,
      paveL + 0.08,
      wallTh + 0.1,
      0.1,
      travertine,
      TG_SURF.travertineAshlar,
      undefined,
      0,
      true
    );

    const cheekCenterV = sv * (gateW / 2 + frontCheekW / 2);
    k.box(
      halfU,
      cheekCenterV,
      paveTopY,
      wallTh,
      frontCheekW,
      railH,
      peperino,
      TG_SURF.travertineAshlar
    );
    k.box(
      halfU,
      cheekCenterV,
      paveTopY + railH,
      wallTh + 0.1,
      frontCheekW + 0.08,
      0.1,
      travertine,
      TG_SURF.travertineAshlar,
      undefined,
      0,
      true
    );
  }

  // Slotted travertine cippi posts around perimeter & flanking the +u threshold
  const postW = wallTh * 1.28;
  const perimeterPosts: [number, number][] = [
    [-halfU, -halfV],
    [-halfU, 0],
    [-halfU, halfV],
    [0, -halfV],
    [0, halfV],
    [halfU, -halfV],
    [halfU, halfV],
    [halfU, -gateW / 2],
    [halfU, gateW / 2],
  ];
  for (const [pu, pv] of perimeterPosts) {
    k.box(pu, pv, paveTopY, postW, postW, postH, travertine, TG_SURF.travertineAshlar);
    k.pyr(
      pu,
      pv,
      paveTopY + postH,
      postW * 1.12,
      postW * 1.12,
      0.16,
      shade(travertine, 1.04),
      undefined,
      0,
      true
    );
  }

  // 3. Twelve-sided (dodecagonal) tufa & peperino puteal well-curb over the ancient chasm (Varro LL 5.150; Suet. Aug. 57)
  const putealU = -paveL * 0.15;
  const putealV = paveW * 0.16;
  const putealR = Math.max(0.75, Math.min(1.42, Math.min(paveL, paveW) * 0.18));
  const putealTh = Math.max(0.26, putealR * 0.26);

  k.cyl(
    putealU,
    putealV,
    paveTopY,
    putealR * 1.16,
    0.18,
    peperino,
    12,
    putealR * 1.06,
    TG_SURF.rusticAshlar
  );
  k.ring(putealU, putealV, paveTopY + 0.18, putealR, putealR, putealTh, curbH * 0.64, tufa, {
    seg: 12,
    surf: TG_SURF.rusticAshlar,
  });
  k.ring(
    putealU,
    putealV,
    paveTopY + 0.18 + curbH * 0.64,
    putealR + 0.06,
    putealR + 0.06,
    putealTh + 0.12,
    0.12,
    travertine,
    { seg: 12, surf: TG_SURF.travertineAshlar, detail: true }
  );
  // Dark marsh memory pool & glinting Roman bronze/gold votive coins tossed for the emperor's health
  const innerPoolR = Math.max(0.24, putealR - putealTh * 0.9);
  k.cyl(
    putealU,
    putealV,
    paveTopY + 0.04,
    innerPoolR,
    0.26,
    shade(TG_ROMAN_PALETTE.ceruleanWater, 0.72),
    12
  );
  for (let cIdx = 0; cIdx < 5; cIdx++) {
    const ang = (cIdx / 5) * Math.PI * 2 + 0.4;
    const cr = innerPoolR * (0.28 + (cIdx % 3) * 0.2);
    k.cyl(
      putealU + Math.cos(ang) * cr,
      putealV + Math.sin(ang) * cr,
      paveTopY + 0.3,
      0.07,
      0.03,
      cIdx % 2 === 0 ? TG_ROMAN_PALETTE.giltBronze : TG_ROMAN_PALETTE.agedBronze,
      6,
      undefined,
      undefined,
      undefined,
      true
    );
  }

  // 4. Dry sacrificial altar ("siccas sustinet aras", Ovid Fasti 6.403) with corner pulvini bolsters
  const altarU = paveL * 0.14;
  const altarV = -paveW * 0.18;
  const altarW = Math.min(1.25, paveL * 0.15);
  const altarD = Math.min(0.98, paveW * 0.13);
  const altarH = curbH * 0.92;
  k.box(altarU, altarV, paveTopY, altarW * 1.24, altarD * 1.24, 0.16, travertine, TG_SURF.travertineAshlar);
  k.box(altarU, altarV, paveTopY + 0.16, altarW, altarD, altarH * 0.68, peperino, TG_SURF.grandAshlar);
  k.box(
    altarU,
    altarV,
    paveTopY + 0.16 + altarH * 0.68,
    altarW * 1.18,
    altarD * 1.18,
    0.14,
    travertine,
    TG_SURF.travertineAshlar
  );
  const altarTopY = paveTopY + 0.3 + altarH * 0.68;
  for (const sv of [-1, 1]) {
    k.box(
      altarU,
      altarV + sv * (altarD * 0.48),
      altarTopY,
      altarW * 1.12,
      0.16,
      0.16,
      shade(travertine, 1.04),
      undefined,
      undefined,
      0,
      true
    );
  }
  k.cyl(
    altarU,
    altarV,
    altarTopY,
    altarD * 0.24,
    0.1,
    TG_ROMAN_PALETTE.giltBronze,
    10,
    altarD * 0.18,
    undefined,
    undefined,
    true
  );

  // 5. Carved Luna marble relief stele of Marcus Curtius (found 1553) & bronze leaping-horseman votive
  const steleU = -paveL * 0.18;
  const steleV = -paveW * 0.2;
  k.box(steleU, steleV, paveTopY, 0.62, 1.32, 0.28, travertine, TG_SURF.travertineAshlar);
  k.box(steleU, steleV, paveTopY + 0.28, 0.28, 1.16, curbH * 1.08, marble, TG_SURF.grandAshlar);
  k.gable(
    steleU,
    steleV,
    paveTopY + 0.28 + curbH * 1.08,
    1.24,
    0.34,
    0.24,
    marble,
    TG_SURF.grandAshlar,
    shade(marble, 0.95),
    Math.PI / 2,
    true
  );
  // Low-relief sculpted horse & rider boss on the stele face
  k.box(
    steleU + 0.15,
    steleV,
    paveTopY + 0.42,
    0.08,
    0.84,
    curbH * 0.72,
    shade(marble, 0.93),
    undefined,
    undefined,
    0,
    true
  );

  // Compact heroic equestrian bronze votive of Marcus Curtius armed on horseback (Livy 7.6)
  k.statue(
    paveL * 0.04,
    0.02,
    paveTopY,
    Math.min(1.95, curbH * 1.65),
    TG_ROMAN_PALETTE.agedBronze,
    true,
    true
  );

  // 6. Pliny's three sacred Forum plants at the Lacus Curtius: fig (ficus), olive (olea), and vine (vitis) (Pliny HN 15.78)
  const treeU = paveL * 0.2;
  const treeV = paveW * 0.22;
  const treeH = Math.min(3.2, Math.max(2.3, curbH * 2.5));
  k.ring(treeU, treeV, paveTopY, 0.68, 0.68, 0.18, 0.22, tufa, {
    seg: 10,
    surf: TG_SURF.rusticAshlar,
    detail: true,
  });
  k.cyl(
    treeU,
    treeV,
    paveTopY + 0.1,
    0.13,
    treeH * 0.54,
    TG_ROMAN_PALETTE.darkTimber,
    7,
    0.09,
    TG_SURF.timberGrain,
    undefined,
    true
  );
  k.dome(
    treeU,
    treeV,
    paveTopY + treeH * 0.48,
    treeH * 0.34,
    treeH * 0.28,
    "#58753e",
    9,
    TG_SURF.shrubFoliage,
    true
  );
  k.dome(
    treeU - treeH * 0.14,
    treeV + treeH * 0.1,
    paveTopY + treeH * 0.55,
    treeH * 0.25,
    treeH * 0.22,
    "#6b864c",
    8,
    TG_SURF.pineCanopy,
    true
  );
  // Oak grapevine trellis (pergula) & climbing vitis foliage beside the sacred fig/olive
  const vineU = treeU - 0.85;
  const vineV = treeV + 0.32;
  k.box(
    vineU,
    vineV,
    paveTopY,
    0.12,
    0.68,
    curbH * 1.25,
    TG_ROMAN_PALETTE.agedOak,
    TG_SURF.timberGrain,
    undefined,
    0,
    true
  );
  k.climbingIvy(vineU, vineV, paveTopY + 0.18, curbH * 1.15, 0);

  // Damp Tiny Glade moss cushions round the ancient marsh puteal and north tufa curb
  k.mossCushions(putealU, putealV, paveTopY + 0.2, putealR * 1.8, putealR * 1.8, 5, 0.28);
  k.mossCushions(-halfU + 0.25, -paveW * 0.1, paveTopY + 0.04, 0.7, 1.8, 4, 0.24);

  return k.out;
}

// -------------------------------------------------------------------------------------------------
// 2. Shrine of Venus Cloacina (`a-cloacina`)
// -------------------------------------------------------------------------------------------------

function buildShrineOfVenusCloacina(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;

  const span = Math.max(2.0, Math.min(L, W));
  const totalH = Math.max(1.5, H > 0 ? H : 2.0);
  const R = span * 0.35;

  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const travertine = TG_ROMAN_PALETTE.travertine;
  const tufa = TG_ROMAN_PALETTE.anisTufa;

  // 1. Archaic 8-course Anio tufa & travertine substructure over the Cloaca Maxima duct (excavated 1899)
  const subH = totalH * 0.16;
  k.box(
    span * 0.05,
    0,
    y,
    R * 2.3,
    R * 2.14,
    subH,
    tufa,
    TG_SURF.rusticAshlar,
    TG_SURF.travertineAshlar
  );

  // Cloaca Maxima stone arch mouth & forged-iron drainage grate at the rear/side foot
  k.box(
    -R * 0.96,
    0,
    y,
    0.34,
    R * 0.88,
    subH * 1.12,
    travertine,
    TG_SURF.travertineAshlar,
    undefined,
    0,
    true
  );
  k.box(
    -R * 1.06,
    0,
    y + 0.02,
    0.18,
    R * 0.56,
    subH * 0.78,
    TG_ROMAN_PALETTE.silexBasalt,
    undefined,
    undefined,
    0,
    true
  );
  k.box(
    -R * 1.1,
    0,
    y,
    0.16,
    R * 0.48,
    0.08,
    shade(TG_ROMAN_PALETTE.ceruleanWater, 0.75),
    undefined,
    undefined,
    0,
    true
  );

  // 2. Surviving 2.40m circular Luna marble base ring, torus molding, die, and crowning cornice
  const socleY = y + subH;
  const socleH = totalH * 0.1;
  k.cyl(0, 0, socleY, R * 1.04, socleH, travertine, 24, R * 1.0, TG_SURF.travertineAshlar);

  const torusY = socleY + socleH;
  const torusH = totalH * 0.09;
  k.cyl(0, 0, torusY, R * 0.98, torusH, marble, 24, R * 0.92, TG_SURF.grandAshlar);

  const dieY = torusY + torusH;
  const dieH = totalH * 0.19;
  k.cyl(0, 0, dieY, R * 0.9, dieH, shade(marble, 0.98), 24, undefined, TG_SURF.grandAshlar);

  const cornY = dieY + dieH;
  const cornH = totalH * 0.08;
  k.cyl(
    0,
    0,
    cornY,
    R * 0.97,
    cornH,
    shade(marble, 1.03),
    24,
    undefined,
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );

  const deckY = cornY + cornH;

  // 3. Sacra Via front marble steps (+u) & projecting bird-perch pillar attested on Mussidius Longus's 42 BCE denarius (RRC 494/42)
  const stairStartU = R * 0.78;
  const stairDepth = R * 0.44;
  const stairW = R * 0.68;
  const cheekW = R * 0.18;
  const stepsN = 4;

  for (const sv of [-1, 1]) {
    const cv = sv * (stairW / 2 + cheekW / 2);
    k.box(
      stairStartU + stairDepth / 2,
      cv,
      socleY,
      stairDepth,
      cheekW,
      deckY - socleY,
      marble,
      TG_SURF.grandAshlar
    );
  }
  for (let i = 0; i < stepsN; i++) {
    const stepH = ((deckY - socleY) * (i + 1)) / stepsN;
    const run = stairDepth * (1 - i / stepsN);
    k.box(
      stairStartU + run / 2,
      0,
      socleY,
      run,
      stairW,
      stepH,
      shade(marble, 0.97),
      undefined,
      TG_SURF.marblePaving
    );
  }

  // Mussidius Longus coin detail: low cantilevered side platform holding a sacred bronze bird of Venus
  const perchU = R * 0.72;
  const perchV = R * 0.62;
  k.cyl(
    perchU,
    perchV,
    socleY,
    0.16,
    deckY - socleY + totalH * 0.16,
    marble,
    10,
    0.14,
    TG_SURF.grandAshlar,
    undefined,
    true
  );
  k.dome(
    perchU,
    perchV,
    deckY + totalH * 0.16,
    0.11,
    0.12,
    TG_ROMAN_PALETTE.giltBronze,
    8,
    undefined,
    true
  );

  // 4. Openwork circular marble & bronze balustrade (`CLOACIN` legend coin) with +u entrance opening
  const gapHalf = 0.44;
  const balR = R * 0.91;
  const balTh = Math.max(0.11, R * 0.1);
  const railH = totalH * 0.34;

  k.ring(0, 0, deckY, balR, balR, balTh, totalH * 0.08, marble, {
    a0: gapHalf,
    a1: Math.PI * 2 - gapHalf,
    seg: 24,
    surf: TG_SURF.grandAshlar,
  });

  const postCount = 10;
  const arcSpan = Math.PI * 2 - gapHalf * 2;
  for (let i = 0; i < postCount; i++) {
    const a = gapHalf + (arcSpan * i) / Math.max(1, postCount - 1);
    const pr = balR - balTh * 0.5;
    const px = Math.cos(a) * pr;
    const pz = Math.sin(a) * pr;
    const isTerminal = i === 0 || i === postCount - 1;
    k.cyl(
      px,
      pz,
      deckY + totalH * 0.08,
      isTerminal ? 0.065 : 0.045,
      railH - totalH * 0.12,
      TG_ROMAN_PALETTE.agedBronze,
      8,
      undefined,
      undefined,
      undefined,
      true
    );
    if (isTerminal) {
      k.dome(
        px,
        pz,
        deckY + railH + totalH * 0.01,
        0.075,
        0.1,
        TG_ROMAN_PALETTE.giltBronze,
        8,
        undefined,
        true
      );
    }
  }

  k.ring(0, 0, deckY + railH - totalH * 0.05, balR, balR, balTh, totalH * 0.055, TG_ROMAN_PALETTE.agedBronze, {
    a0: gapHalf,
    a1: Math.PI * 2 - gapHalf,
    seg: 24,
  });

  // 5. Twin cult statues of Venus Cloacina (Pliny HN 15.119; RRC 494/42) + round libation altar
  const statueH = Math.max(0.95, totalH * 0.56);
  for (const [sv, col] of [
    [-1, marble],
    [1, TG_ROMAN_PALETTE.giltBronze],
  ] as const) {
    const su = -R * 0.14;
    const sz = sv * R * 0.31;
    k.cyl(su, sz, deckY, R * 0.16, totalH * 0.09, travertine, 12, R * 0.14, TG_SURF.grandAshlar);
    k.statue(su, sz, deckY + totalH * 0.09, statueH, col, false, false);
  }

  // Miniature cylindrical marble incense ara between the twin goddesses
  k.cyl(R * 0.22, 0, deckY, R * 0.12, totalH * 0.2, marble, 12, R * 0.1, TG_SURF.grandAshlar, undefined, true);
  k.cyl(
    R * 0.22,
    0,
    deckY + totalH * 0.2,
    R * 0.1,
    0.05,
    TG_ROMAN_PALETTE.giltBronze,
    10,
    undefined,
    undefined,
    undefined,
    true
  );

  // 6. Sacred purifying myrtle shrubs (Myrtus communis, Pliny HN 15.119-120) & damp Cloaca moss cushions
  for (const sv of [-1, 1]) {
    const mu = -R * 0.72;
    const mv = sv * R * 0.72;
    k.dome(mu, mv, socleY - 0.02, R * 0.24, R * 0.22, "#3f6534", 8, TG_SURF.shrubFoliage, true);
    k.dome(
      mu + 0.06,
      mv - sv * 0.05,
      socleY + R * 0.16,
      0.06,
      0.05,
      marble,
      6,
      undefined,
      true
    );
  }
  k.mossCushions(0, 0, socleY + 0.02, R * 1.75, R * 1.75, 5, 0.2);

  return k.out;
}

// -------------------------------------------------------------------------------------------------
// 3. Temple of Antoninus and Faustina / San Lorenzo in Miranda (`a-temple-antoninus-faustina`)
// -------------------------------------------------------------------------------------------------

function buildTempleOfAntoninusAndFaustina(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;

  const effL = Math.max(6.0, L);
  const effW = Math.max(5.0, W);
  const effH = Math.max(6.0, H);

  const carrara = TG_ROMAN_PALETTE.carraraMarble;
  const peperino = mix(TG_ROMAN_PALETTE.peperino, TG_ROMAN_PALETTE.anisTufa, 0.3);
  const cipollino = TG_ROMAN_PALETTE.cipollino;
  const travertine = TG_ROMAN_PALETTE.travertine;

  const podL = effL * 0.91;
  const podW = effW * 0.89;
  const podH = Math.max(3.2, effH * 0.22);
  const entH = effH * 0.11;
  const roofH = Math.min(effH * 0.16, podW * 0.185);
  const colH = Math.max(5.5, effH - podH - entH - roofH);

  // 1. High marble-clad peperino podium with 21 steps & parotid cheek-walls facing the Sacra Via (+u)
  const { topY, stairDepth } = k.steppedPodium(0, 0, y, podL, podW, podH, {
    stoneColor: peperino,
    marbleColor: carrara,
    frontStairs: true,
    stairWidthFrac: 0.72,
    parotidStatues: true,
  });

  // Molded Carrara marble podium veneer panels along the flanks
  const dieBodyL = podL - stairDepth;
  const dieCenterU = -stairDepth / 2;
  for (const sv of [-1, 1]) {
    const flankV = sv * (podW / 2 + 0.04);
    k.box(
      dieCenterU,
      flankV,
      y + podH * 0.18,
      dieBodyL * 0.96,
      0.14,
      podH * 0.66,
      shade(carrara, 0.97),
      TG_SURF.grandAshlar,
      undefined,
      0,
      true
    );
  }

  // Excavated mid-stair sacrificial altar (ara) grounded solidly through the front staircase down to y (Claridge Rome p. 112)
  const altarU = podL / 2 - stairDepth * 0.42;
  const altarBaseY = y + podH * 0.34;
  const altarW = Math.min(2.2, stairDepth * 0.32);
  const altarD = Math.min(3.4, podW * 0.2);
  const altarH = Math.max(1.15, podH * 0.28);
  k.box(
    altarU,
    0,
    y,
    altarW * 1.28,
    altarD * 1.24,
    altarBaseY - y + altarH * 0.24,
    carrara,
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );
  k.box(
    altarU,
    0,
    altarBaseY + altarH * 0.24,
    altarW,
    altarD,
    altarH * 0.58,
    shade(carrara, 0.98),
    TG_SURF.grandAshlar
  );
  k.box(
    altarU,
    0,
    altarBaseY + altarH * 0.82,
    altarW * 1.16,
    altarD * 1.16,
    altarH * 0.18,
    shade(carrara, 1.04),
    TG_SURF.grandAshlar
  );
  for (const sv of [-1, 1]) {
    k.box(
      altarU,
      sv * (altarD * 0.5),
      altarBaseY + altarH,
      altarW * 1.08,
      0.24,
      0.22,
      carrara,
      undefined,
      undefined,
      0,
      true
    );
  }
  k.cyl(
    altarU,
    0,
    altarBaseY + altarH,
    0.34,
    0.16,
    TG_ROMAN_PALETTE.giltBronze,
    10,
    0.26,
    undefined,
    undefined,
    true
  );

  // Forecourt marble & bronze cancelli screen posts at the foot of the stairs (attested on Antonine coins)
  const fenceU = podL / 2 + 0.32;
  const fenceSpanV = podW * 0.7;
  const nFencePosts = 6;
  for (let i = 0; i < nFencePosts; i++) {
    const fv = -fenceSpanV / 2 + (fenceSpanV * i) / Math.max(1, nFencePosts - 1);
    if (Math.abs(fv) < podW * 0.12) continue;
    k.box(fenceU, fv, y, 0.26, 0.26, 1.05, carrara, TG_SURF.grandAshlar, undefined, 0, true);
  }

  // 2. Prostyle hexastyle pronaos of 10 monolithic Carystian cipollino shafts (6 front + 2×2 flank returns)
  const nFront = Math.max(4, Math.min(8, ctx.lm?.columns ?? 6));
  const colSpanV = podW - 2.2;
  const sp = colSpanV / Math.max(1, nFront - 1);
  const colR = Math.min(0.78, Math.max(0.36, sp * 0.175));
  const frontColU = podL / 2 - stairDepth - colR * 1.35;

  const placeCipollinoCol = (cu: number, cv: number): void => {
    // White Carrara marble Attic plinth beneath the sea-green cipollino shaft (non-detail structural base)
    k.box(
      cu,
      cv,
      topY,
      colR * 2.7,
      colR * 2.7,
      colH * 0.045,
      carrara,
      TG_SURF.grandAshlar,
      undefined,
      0,
      false
    );
    k.col(cu, cv, topY + colH * 0.04, colR, colH * 0.92, "corinthian", cipollino);
    // White Carrara marble Corinthian abacus & capital crown
    k.box(
      cu,
      cv,
      topY + colH * 0.94,
      colR * 2.65,
      colR * 2.65,
      colH * 0.06,
      carrara,
      TG_SURF.grandAshlar,
      undefined,
      0,
      false
    );
  };

  for (let i = 0; i < nFront; i++) {
    const cv = -colSpanV / 2 + sp * i;
    placeCipollinoCol(frontColU, cv);
  }
  // Two deep porch return columns along each flank (6 front + 4 flank = 10 cipollino columns)
  for (let rIdx = 1; rIdx <= 2; rIdx++) {
    const ru = frontColU - sp * rIdx;
    for (const sv of [-1, 1]) {
      placeCipollinoCol(ru, sv * (colSpanV / 2));
    }
  }

  // 3. Drafted Alban peperino ashlar cella with Carrara marble socle, corner anta pilasters & bronze portal
  const cellaFrontU = frontColU - sp * 2.58;
  const cellaBackU = -podL / 2 + 1.05;
  const cellaL = Math.max(6.0, cellaFrontU - cellaBackU);
  const cellaMidU = (cellaFrontU + cellaBackU) / 2;
  const cellaW = podW - 1.85;

  k.quoinedWallBox(cellaMidU, 0, topY, cellaL, cellaW, colH, {
    wallColor: peperino,
    quoinColor: travertine,
    dadoColor: carrara,
    surf: TG_SURF.grandAshlar,
    floors: 1,
    quoins: true,
  });

  // Fluted white Carrara marble corner antae & rhythmic lateral pilaster strips
  const nFlankPilasters = Math.max(4, Math.round(cellaL / Math.max(2.6, sp)));
  for (const sv of [-1, 1]) {
    const pv = sv * (cellaW / 2 + 0.08);
    for (let i = 0; i < nFlankPilasters; i++) {
      const pu =
        cellaBackU + 0.45 + ((cellaL - 0.9) * i) / Math.max(1, nFlankPilasters - 1);
      const isCorner = i === 0 || i === nFlankPilasters - 1;
      k.box(
        pu,
        pv,
        topY,
        isCorner ? colR * 1.65 : colR * 1.15,
        0.24,
        colH,
        carrara,
        TG_SURF.grandAshlar,
        undefined,
        0,
        !isCorner
      );
    }
  }

  // Monumental pronaos doorway with Carrara marble console hood & coffered bronze double doors
  const doorW = Math.min(4.5, cellaW * 0.27);
  const doorH = colH * 0.66;
  k.box(
    cellaFrontU + 0.18,
    0,
    topY,
    0.42,
    doorW + 1.25,
    doorH + 0.78,
    carrara,
    TG_SURF.grandAshlar
  );
  k.box(
    cellaFrontU + 0.32,
    0,
    topY + doorH + 0.56,
    0.66,
    doorW + 1.85,
    0.48,
    shade(carrara, 1.04),
    TG_SURF.grandAshlar
  );
  k.box(
    cellaFrontU + 0.3,
    0,
    topY + 0.12,
    0.24,
    doorW,
    doorH,
    TG_ROMAN_PALETTE.agedBronze
  );
  // Central bronze door meeting stile & twin gilt-bronze ring pulls
  k.box(
    cellaFrontU + 0.42,
    0,
    topY + 0.14,
    0.08,
    0.16,
    doorH - 0.08,
    shade(TG_ROMAN_PALETTE.agedBronze, 0.78),
    undefined,
    undefined,
    0,
    true
  );
  // Vertical gilt-bronze lion-head boss plates & hanging knock-rings flush on the bronze door valves
  for (const sv of [-1, 1]) {
    const rv = sv * (doorW * 0.2);
    k.box(
      cellaFrontU + 0.44,
      rv,
      topY + doorH * 0.42,
      0.08,
      0.34,
      0.34,
      TG_ROMAN_PALETTE.giltBronze,
      undefined,
      undefined,
      0,
      true
    );
    k.box(
      cellaFrontU + 0.48,
      rv,
      topY + doorH * 0.42 - 0.22,
      0.06,
      0.24,
      0.24,
      shade(TG_ROMAN_PALETTE.giltBronze, 0.92),
      undefined,
      undefined,
      0,
      true
    );
  }

  // Subtle recessed San Lorenzo in Miranda upper brick gable accent set just behind the pronaos ceiling line
  k.box(
    cellaFrontU - 0.35,
    0,
    topY + colH * 0.84,
    0.55,
    cellaW * 0.68,
    colH * 0.16,
    TG_ROMAN_PALETTE.limewashOchre,
    TG_SURF.opusTestaceum,
    undefined,
    0,
    true
  );

  // 4. Two-line inscribed architrave (`DIVO ANTONINO ET DIVAE FAVSTINAE`), griffin/candelabra frieze, pediment & kiln roof
  const superFrontU = frontColU + colR * 1.32;
  const superBackU = cellaBackU - 0.35;
  const superL = superFrontU - superBackU;
  const superMidU = (superFrontU + superBackU) / 2;
  const superW = podW - 0.55;
  const entBaseY = topY + colH;

  // Two-fascia Carrara marble architrave + gilt-bronze dedicatory inscription band on +u front
  k.box(superMidU, 0, entBaseY, superL, superW, entH * 0.44, carrara, TG_SURF.grandAshlar);
  k.box(
    superFrontU + 0.06,
    0,
    entBaseY + entH * 0.12,
    0.08,
    superW * 0.76,
    entH * 0.22,
    mix(carrara, TG_ROMAN_PALETTE.giltBronze, 0.38),
    undefined,
    undefined,
    0,
    true
  );

  // Celebrated sculpted Carrara marble frieze of confronted griffins, acanthus scrolls & ritual candelabra
  const friezeY = entBaseY + entH * 0.44;
  const friezeH = entH * 0.32;
  k.box(
    superMidU,
    0,
    friezeY,
    superL + 0.14,
    superW + 0.14,
    friezeH,
    shade(carrara, 0.95),
    TG_SURF.grandAshlar
  );
  const nGriffinPanels = Math.max(6, Math.round(superL / 2.8));
  for (const sv of [-1, 1]) {
    const fv = sv * (superW / 2 + 0.1);
    for (let i = 0; i < nGriffinPanels; i++) {
      const fu =
        superBackU + 1.1 + ((superL - 2.2) * i) / Math.max(1, nGriffinPanels - 1);
      k.box(
        fu,
        fv,
        friezeY + friezeH * 0.16,
        1.45,
        0.1,
        friezeH * 0.68,
        carrara,
        undefined,
        undefined,
        0,
        true
      );
    }
  }

  // Projecting dentil & modillion cornice
  k.box(
    superMidU,
    0,
    entBaseY + entH * 0.76,
    superL + 0.9,
    superW + 0.9,
    entH * 0.24,
    shade(carrara, 1.04),
    TG_SURF.grandAshlar
  );

  // Classical Carrara marble front/rear pediment frames + Tiny Glade sagging 6-swatch kiln terracotta roof
  const roofBaseY = entBaseY + entH;
  const kilnBase = k.pickKilnTile();
  k.saggingGableRoof(superMidU, 0, roofBaseY, superL - 0.3, superW - 0.2, roofH, {
    roofColor: kilnBase,
    gableWallColor: carrara,
    sagAmount: Math.min(0.26, roofH * 0.075),
    eaveOverhang: 0.42,
    segments: 4,
    antefixes: true,
  });

  // Sculpted front & rear pediment raking cornices, tympanum apotheosis relief, corner acroteria & apex quadriga
  for (const su of [-1, 1]) {
    const pedU = superMidU + su * (superL / 2 + 0.34);
    k.gable(
      pedU,
      0,
      roofBaseY,
      0.48,
      superW + 0.92,
      roofH + 0.12,
      shade(kilnBase, 0.96),
      TG_SURF.terracottaRoof,
      carrara
    );
    k.box(
      pedU + su * 0.16,
      0,
      roofBaseY + 0.16,
      0.22,
      superW * 0.48,
      roofH * 0.46,
      shade(carrara, 0.93),
      undefined,
      undefined,
      0,
      true
    );
    for (const sv of [-1, 1]) {
      const av = sv * (superW / 2 + 0.28);
      k.box(pedU, av, roofBaseY, 0.62, 0.62, 0.48, carrara, undefined, undefined, 0, true);
      k.statue(
        pedU,
        av,
        roofBaseY + 0.48,
        Math.min(1.85, roofH * 0.52),
        TG_ROMAN_PALETTE.giltBronze,
        false,
        false
      );
    }
  }

  // Triumphal gilt-bronze apex quadriga over the Sacra Via front pediment (RIC III Faustina I / Antoninus Pius)
  k.quadriga(
    superFrontU - 0.35,
    0,
    roofBaseY + roofH * 0.92,
    Math.min(3.1, effW * 0.145),
    0,
    TG_ROMAN_PALETTE.giltBronze
  );

  // 5. Tiny Glade micro-weathering: damp moss cushions on peperino podium joints & climbing ivy on cella ashlar
  k.mossCushions(dieCenterU, -podW / 2 + 0.2, y + podH * 0.18, dieBodyL * 0.6, 0.5, 5, 0.32);
  k.mossCushions(podL / 2 - stairDepth * 0.2, podW * 0.42, y + podH * 0.18, 1.4, 0.8, 3, 0.28);
  k.climbingIvy(cellaMidU - cellaL * 0.22, -cellaW / 2 - 0.08, topY + 0.4, colH * 0.58, -Math.PI / 2);
  k.climbingIvy(cellaBackU - 0.06, cellaW * 0.22, topY + 0.3, colH * 0.52, Math.PI);

  return k.out;
}

// -------------------------------------------------------------------------------------------------
// 4. Temple of Divus Romulus — Rotunda on the Sacra Via (`a-temple-romulus`)
// -------------------------------------------------------------------------------------------------

function buildTempleOfDivusRomulus(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;

  const effL = Math.max(6.0, L);
  const effW = Math.max(6.0, W);
  const effH = Math.max(6.0, H);

  const brick = TG_ROMAN_PALETTE.opusBrick;
  const brickDark = TG_ROMAN_PALETTE.opusBrickDark;
  const travertine = TG_ROMAN_PALETTE.travertine;
  const carrara = TG_ROMAN_PALETTE.carraraMarble;
  const porphyry = TG_ROMAN_PALETTE.porphyry;
  const cipollino = TG_ROMAN_PALETTE.cipollino;
  const ancientBronze = mix(TG_ROMAN_PALETTE.agedBronze, TG_ROMAN_PALETTE.verdigris, 0.48);

  const podH = Math.max(1.05, effH * 0.085);
  const drumH = effH * 0.5;
  const corniceH = effH * 0.045;
  const domeH = effH * 0.265;
  const lanternH = effH * 0.105;

  const rotundaU = -effL * 0.05;
  const rotundaR = Math.min(effL * 0.3, effW * 0.31);

  // 1. Central Maxentian opus testaceum brick rotunda drum on molded travertine socle
  k.cyl(
    rotundaU,
    0,
    y,
    rotundaR + 0.32,
    podH,
    TG_ROMAN_PALETTE.travertineWarm,
    28,
    rotundaR + 0.2,
    TG_SURF.travertineAshlar
  );
  k.cyl(
    rotundaU,
    0,
    y + podH,
    rotundaR,
    drumH,
    brick,
    28,
    undefined,
    TG_SURF.opusTestaceum
  );

  // Rear rectangular connector block tying the rotunda into the Templum Pacis / SS. Cosma e Damiano hall (-u)
  const rearTieL = Math.max(1.8, effL * 0.16);
  const rearTieU = rotundaU - rotundaR - rearTieL * 0.32;
  k.box(
    rearTieU,
    0,
    y,
    rearTieL,
    rotundaR * 1.18,
    podH + drumH * 0.88,
    shade(brick, 0.95),
    TG_SURF.opusTestaceum
  );

  // Mid-drum travertine belt course & upper clerestory windows with dark-brick relieving voussoir arches
  const beltY = y + podH + drumH * 0.58;
  k.ring(rotundaU, 0, beltY, rotundaR + 0.18, rotundaR + 0.18, 0.42, 0.26, travertine, {
    seg: 28,
    surf: TG_SURF.travertineAshlar,
    detail: true,
  });

  const nDrumWins = 8;
  for (let i = 0; i < nDrumWins; i++) {
    const a = (i / nDrumWins) * Math.PI * 2 + Math.PI / nDrumWins;
    if (Math.cos(a) > 0.75 || Math.cos(a) < -0.82) continue;
    const wu = rotundaU + Math.cos(a) * (rotundaR + 0.04);
    const wv = Math.sin(a) * (rotundaR + 0.04);
    const wTurn = a;
    k.box(
      wu,
      wv,
      beltY + drumH * 0.08,
      0.18,
      0.92,
      drumH * 0.22,
      "#3c2f28",
      undefined,
      undefined,
      wTurn,
      true
    );
    k.box(
      wu,
      wv,
      beltY + drumH * 0.3,
      0.24,
      1.16,
      0.24,
      brickDark,
      TG_SURF.opusTestaceum,
      undefined,
      wTurn,
      true
    );
  }

  // Crowning travertine & corbelled brick rotunda cornice
  const drumTopY = y + podH + drumH;
  k.ring(
    rotundaU,
    0,
    drumTopY,
    rotundaR + 0.3,
    rotundaR + 0.3,
    0.65,
    corniceH,
    travertine,
    { seg: 28, surf: TG_SURF.travertineAshlar }
  );

  // 2. Stepped Roman concrete/lead dome & crowning cylindrical oculus lantern cupola
  const domeBaseY = drumTopY + corniceH * 0.85;
  k.steppedDome(rotundaU, 0, domeBaseY, rotundaR + 0.1, domeH, {
    stepCount: 4,
    domeColor: TG_ROMAN_PALETTE.leadDome,
    stepColor: mix(brick, travertine, 0.38),
    oculusRadius: rotundaR * 0.18,
    seg: 28,
  });

  const cupBaseY = domeBaseY + domeH - 0.28;
  const cupR = Math.max(0.72, rotundaR * 0.2);
  k.cyl(
    rotundaU,
    0,
    cupBaseY,
    cupR,
    lanternH * 0.58,
    brick,
    14,
    cupR * 0.94,
    TG_SURF.opusTestaceum
  );
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    k.cyl(
      rotundaU + Math.cos(a) * (cupR + 0.05),
      Math.sin(a) * (cupR + 0.05),
      cupBaseY + 0.04,
      0.07,
      lanternH * 0.52,
      carrara,
      6,
      undefined,
      undefined,
      undefined,
      true
    );
  }
  k.bellConicalRoof(
    rotundaU,
    0,
    cupBaseY + lanternH * 0.56,
    cupR * 1.12,
    lanternH * 0.48,
    TG_ROMAN_PALETTE.leadDome,
    TG_SURF.metalDome,
    14,
    TG_ROMAN_PALETTE.giltBronze
  );

  // 3. Two flanking apsed side halls (aulae) with cipollino columns on high travertine pedestals
  const hallW = effW * 0.205;
  const hallV = effW * 0.355;
  const hallL = effL * 0.52;
  const hallU = -effL * 0.02;
  const hallH = drumH * 0.64;

  for (const sv of [-1, 1]) {
    const hv = sv * hallV;
    k.box(hallU, hv, y, hallL + 0.25, hallW + 0.2, podH, travertine, TG_SURF.travertineAshlar);
    k.quoinedWallBox(hallU, hv, y + podH, hallL, hallW, hallH, {
      wallColor: shade(brick, 0.97),
      quoinColor: travertine,
      surf: TG_SURF.opusTestaceum,
      floors: 1,
      quoins: true,
    });

    // Semicircular brick apse at the rear (-u) under a warm kiln-terracotta half-dome
    const apseU = hallU - hallL / 2;
    const apseR = hallW * 0.46;
    k.cyl(apseU, hv, y, apseR + 0.14, podH, travertine, 14, undefined, TG_SURF.travertineAshlar);
    k.cyl(apseU, hv, y + podH, apseR, hallH * 0.86, brickDark, 14, undefined, TG_SURF.opusTestaceum);
    k.dome(
      apseU,
      hv,
      y + podH + hallH * 0.86,
      apseR + 0.14,
      apseR * 0.68,
      k.pickKilnTile(),
      14,
      TG_SURF.terracottaRoof
    );

    // Sagging 6-swatch kiln terracotta gable roof over each flanking hall
    k.saggingGableRoof(hallU, hv, y + podH + hallH, hallL, hallW, hallW * 0.28, {
      roofColor: k.pickKilnTile(),
      gableWallColor: brick,
      eaveOverhang: 0.22,
      segments: 2,
      antefixes: true,
    });

    // Sacra Via (+u) entrance of each side hall: two high travertine pedestals + cipollino Corinthian columns
    const colFrontU = hallU + hallL / 2 + Math.min(1.15, effL * 0.068);
    const pedColH = podH + hallH * 0.22;
    const cipColH = hallH * 0.72;
    const colOffsetV = hallW * 0.32;
    for (const cvSign of [-1, 1]) {
      const cv = hv + cvSign * colOffsetV;
      k.box(
        colFrontU,
        cv,
        y,
        0.74,
        0.74,
        pedColH * 0.88,
        travertine,
        TG_SURF.grandAshlar
      );
      k.box(
        colFrontU,
        cv,
        y + pedColH * 0.88,
        0.84,
        0.84,
        pedColH * 0.12,
        carrara,
        TG_SURF.grandAshlar
      );
      k.col(
        colFrontU,
        cv,
        y + pedColH,
        Math.max(0.24, hallW * 0.085),
        cipColH,
        "corinthian",
        cipollino
      );
    }
    // Marble architrave lintel spanning the pair of cipollino columns back to the side hall
    const spanBeamL = colFrontU - (hallU + hallL / 2) + 0.48;
    k.box(
      (colFrontU + hallU + hallL / 2) / 2,
      hv,
      y + pedColH + cipColH,
      spanBeamL,
      hallW * 0.92,
      hallH * 0.1,
      carrara,
      TG_SURF.grandAshlar
    );
  }

  // 4. Concave opus testaceum brick façade exedra embracing the Sacra Via (+u) with 4 arched statue niches
  const portalU = rotundaU + rotundaR - 0.12;
  const wingFrontU = hallU + hallL / 2 + Math.min(1.05, effL * 0.062);
  const sagitta = Math.max(0.55, wingFrontU - portalU);
  const halfChord = Math.max(1.4, hallV - hallW * 0.45);
  const exedraR = (halfChord * halfChord + sagitta * sagitta) / Math.max(0.2, 2 * sagitta);
  const exedraTh = Math.max(0.58, effL * 0.042);
  const exedraCenterU = portalU + exedraR - exedraTh;
  const exedraH = drumH * 0.78;

  const wingAng = Math.asin(Math.min(0.92, Math.max(0.22, halfChord / Math.max(0.2, exedraR))));
  const portalHalfV = Math.min(halfChord * 0.44, 1.9);
  const portalGapAng = Math.asin(
    Math.min(wingAng - 0.12, Math.max(0.08, portalHalfV / Math.max(0.2, exedraR)))
  );

  for (const [a0, a1] of [
    [Math.PI - wingAng, Math.PI - portalGapAng],
    [Math.PI + portalGapAng, Math.PI + wingAng],
  ] as const) {
    if (a1 <= a0 + 0.05) continue;
    k.ring(exedraCenterU, 0, y, exedraR + 0.12, exedraR + 0.12, exedraTh + 0.2, podH, travertine, {
      a0,
      a1,
      seg: 32,
      surf: TG_SURF.travertineAshlar,
    });
    k.ring(exedraCenterU, 0, y + podH, exedraR, exedraR, exedraTh, exedraH, brick, {
      a0,
      a1,
      seg: 32,
      surf: TG_SURF.opusTestaceum,
    });
    k.ring(
      exedraCenterU,
      0,
      y + podH + exedraH,
      exedraR + 0.16,
      exedraR + 0.16,
      exedraTh + 0.32,
      0.38,
      travertine,
      { a0, a1, seg: 32, surf: TG_SURF.travertineAshlar }
    );
  }

  // Four arched statue niches (two tiers on each concave brick wing) facing the Sacra Via
  const nicheAng = (portalGapAng + wingAng) * 0.52;
  const nicheFaceR = Math.max(0.4, exedraR - exedraTh - 0.05);
  for (const sv of [-1, 1]) {
    const nu = exedraCenterU - nicheFaceR * Math.cos(nicheAng);
    const nv = sv * nicheFaceR * Math.sin(nicheAng);
    const nTurn = -sv * nicheAng;

    for (let tier = 0; tier < 2; tier++) {
      const ny = y + podH + (tier === 0 ? exedraH * 0.12 : exedraH * 0.54);
      const nh = exedraH * 0.3;
      k.box(nu, nv, ny - 0.1, 0.28, 1.08, 0.12, travertine, undefined, undefined, nTurn, true);
      k.box(nu, nv, ny, 0.2, 0.92, nh, "#472920", undefined, undefined, nTurn, true);
      k.box(
        nu,
        nv,
        ny + nh,
        0.26,
        1.08,
        0.2,
        brickDark,
        TG_SURF.opusTestaceum,
        undefined,
        nTurn,
        true
      );
      if (tier === 0) {
        k.statue(nu, nv, ny + 0.04, nh * 0.82, carrara, false, false);
      }
    }
  }

  // 5. Central Sacra Via travertine stairs, twin red porphyry Corinthian columns, Severan marble lintel & original 309 CE bronze doors
  const stairDepth = Math.min(2.3, effL * 0.14);
  const stairW = portalHalfV * 2.05;
  const nSteps = 5;
  for (let i = 0; i < nSteps; i++) {
    const sh = (podH * (i + 1)) / nSteps;
    const run = stairDepth * (1 - i / nSteps);
    k.box(
      portalU + stairDepth - run / 2,
      0,
      y,
      run,
      stairW,
      sh,
      shade(travertine, 0.98),
      undefined,
      TG_SURF.marblePaving
    );
  }

  const doorW = Math.min(2.45, portalHalfV * 1.32);
  const doorH = exedraH * 0.68;
  const colPorU = portalU + 0.42;
  const colPorV = doorW / 2 + 0.46;
  const porColH = doorH + 0.55;
  const porColR = Math.max(0.24, Math.min(0.36, effW * 0.022));

  // Molded Severan white marble door frame & reutilized ornate entablature hood
  k.box(
    portalU + 0.14,
    0,
    y + podH,
    0.42,
    doorW + 0.78,
    doorH + 0.52,
    carrara,
    TG_SURF.grandAshlar
  );
  for (const sv of [-1, 1]) {
    const pv = sv * colPorV;
    k.box(colPorU, pv, y + podH, porColR * 2.7, porColR * 2.7, 0.34, carrara, TG_SURF.grandAshlar);
    k.col(colPorU, pv, y + podH + 0.34, porColR, porColH - 0.52, "corinthian", porphyry);
    k.box(
      colPorU,
      pv,
      y + podH + porColH - 0.2,
      porColR * 2.65,
      porColR * 2.65,
      0.22,
      carrara,
      TG_SURF.grandAshlar,
      undefined,
      0,
      true
    );
  }
  // Ornate projecting Carrara marble cornice over the porphyry portal
  k.box(
    colPorU - 0.08,
    0,
    y + podH + porColH,
    0.82,
    colPorV * 2 + porColR * 2.8,
    0.48,
    carrara,
    TG_SURF.grandAshlar
  );
  k.box(
    colPorU - 0.04,
    0,
    y + podH + porColH + 0.48,
    0.98,
    colPorV * 2 + porColR * 3.2,
    0.26,
    shade(carrara, 1.04),
    TG_SURF.grandAshlar
  );

  // Original green-patinated Roman bronze double doors (still locking with their ancient 4th-century mechanism!)
  k.box(portalU + 0.28, 0, y + podH + 0.08, 0.2, doorW, doorH, ancientBronze);
  k.box(
    portalU + 0.39,
    0,
    y + podH + 0.1,
    0.06,
    0.14,
    doorH - 0.04,
    shade(ancientBronze, 0.76),
    undefined,
    undefined,
    0,
    true
  );
  // Ancient bronze lock-plate escutcheon & twin coffered door ring bosses
  k.box(
    portalU + 0.42,
    0.18,
    y + podH + doorH * 0.42,
    0.07,
    0.24,
    0.28,
    TG_ROMAN_PALETTE.giltBronze,
    undefined,
    undefined,
    0,
    true
  );
  // Vertical gilt-bronze lion-head ring bosses & hanging knock-rings flush on the original 309 CE bronze valves
  for (const sv of [-1, 1]) {
    const rv = sv * (doorW * 0.24);
    k.box(
      portalU + 0.41,
      rv,
      y + podH + doorH * 0.45,
      0.07,
      0.28,
      0.28,
      TG_ROMAN_PALETTE.giltBronze,
      undefined,
      undefined,
      0,
      true
    );
    k.box(
      portalU + 0.44,
      rv,
      y + podH + doorH * 0.45 - 0.18,
      0.05,
      0.2,
      0.2,
      shade(TG_ROMAN_PALETTE.giltBronze, 0.92),
      undefined,
      undefined,
      0,
      true
    );
  }

  // 6. Tiny Glade micro-weathering: bryophyte moss cushions on dome steps & pedestals + climbing ivy on brick rotunda
  k.mossCushions(rotundaU, rotundaR * 0.72, domeBaseY + 0.12, 1.4, 1.0, 4, 0.26);
  k.mossCushions(hallU - hallL * 0.3, -hallV, y + podH + hallH + 0.05, 1.0, 0.7, 3, 0.22);
  k.climbingIvy(rotundaU - rotundaR * 0.65, rotundaR * 0.72, y + podH + 0.2, drumH * 0.62, Math.PI * 0.72);
  k.climbingIvy(rotundaU - rotundaR * 0.68, -rotundaR * 0.7, y + podH + 0.18, drumH * 0.54, -Math.PI * 0.74);

  return k.out;
}

// -------------------------------------------------------------------------------------------------
// Exported Rome Monument Shard `m11`
// -------------------------------------------------------------------------------------------------

export const MONUMENT_SHARD_M11: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a-lacus-curtius",
      title: "Lacus Curtius",
      latinName: "Lacus Curtius",
      category: "monument",
      culture: "roman",
      eraSpan: [-362, 2100],
      landmarkIds: ["a-lacus-curtius"],
      dimensionsM: [10, 9, 1],
      materials: [
        "Anio tufa & cappellaccio Forum paving",
        "Peperino (lapis Albanus) 12-sided puteal & plutei",
        "Tiburtine travertine slotted cippi",
        "Luna Carrara marble relief stele",
        "Aged & gilt bronze votive statuary",
      ],
      tinyGladeDetails: [
        "Sunken Republican Anio tufa & trapezoidal cappellaccio Forum paving",
        "Slotted travertine & peperino saeptum balustrade with pyramidion cippi",
        "Twelve-sided tufa puteal rim over dark marsh pool with glinting votive coins",
        "Dry sacrificial altar with pulvini, Marcus Curtius relief stele & rearing bronze rider",
        "Pliny's sacred Forum fig, olive & trellis grapevine with damp bryophyte moss cushions",
      ],
      historicalSources: [
        "Platner-Ashby 1929, s.v. 'Lacus Curtius', pp. 310-311",
        "LTUR III, s.v. 'Lacus Curtius' (C. F. Giuliani), pp. 166-167",
        "Lanciani FUR, pl. 29",
        "Claridge Rome, pp. 86-87",
        "Livy, Ab Urbe Condita 1.12-13, 7.6; Pliny, HN 15.78; Suetonius, Aug. 57.1; Varro, Ling. 5.148-150",
      ],
      districtTag: "Forum Romanum",
      audit: {
        passed: true,
        auditedBy: "critic-c02",
        vertexCount: 4097,
        triangleCount: 1936,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Verified dodecagonal puteal with votive coins, dry altar, 1553 Marcus Curtius stele, Pliny's fig/olive/vine triad, strict TS, grounding, and bounds. Centered tufa pavement cleanly under the +u balustrade to eliminate step lip offset.",
      },
    },
    build: buildLacusCurtius,
  },
  {
    meta: {
      id: "monument:rome:a-cloacina",
      title: "Shrine of Venus Cloacina",
      latinName: "Sacellum Cloacinae",
      category: "monument",
      culture: "roman",
      eraSpan: [-500, 2100],
      landmarkIds: ["a-cloacina"],
      dimensionsM: [4, 4, 2],
      materials: [
        "Luna Carrara marble circular sacellum",
        "Tiburtine travertine socle & steps",
        "Anio tufa Cloaca Maxima substructure",
        "Aged & gilt bronze balustrade & cult statuary",
      ],
      tinyGladeDetails: [
        "Archaic Anio tufa substructure with forged-iron Cloaca Maxima drainage grate",
        "Molded 2.4m circular Luna marble podium ring and four Sacra Via steps",
        "Openwork bronze & marble circular balustrade from the 42 BCE CLOACIN denarius",
        "Twin standing cult statues of Venus Cloacina, round incense ara & cantilevered bird-perch",
        "Purifying sacred myrtle shrubs in blossom and damp bryophyte moss cushions",
      ],
      historicalSources: [
        "Platner-Ashby 1929, s.v. 'Cloacina, Sacellum', pp. 126-127",
        "LTUR I, s.v. 'Cloacina, Sacellum' (F. Coarelli), pp. 290-291",
        "Lanciani FUR, pl. 29",
        "Claridge Rome, pp. 74-75",
        "Livy, Ab Urbe Condita 3.48.5; Pliny, HN 15.119-120; Crawford RRC 494/42 (Mussidius Longus denarius, 42 BCE)",
      ],
      districtTag: "Forum Romanum",
      audit: {
        passed: true,
        auditedBy: "critic-c02",
        vertexCount: 4496,
        triangleCount: 2072,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Verified Crawford RRC 494/42 coin elevation (openwork balustrade, twin Venus statues, bird-perch pillar, blossoming purifying myrtle shrubs), strict TS, and 4x4x2m bounds. Widened tufa substructure so front steps sit 100% supported.",
      },
    },
    build: buildShrineOfVenusCloacina,
  },
  {
    meta: {
      id: "monument:rome:a-temple-antoninus-faustina",
      title: "Temple of Antoninus and Faustina (San Lorenzo in Miranda)",
      latinName: "Templum Divi Antonini et Divae Faustinae",
      category: "monument",
      culture: "roman",
      eraSpan: [141, 2100],
      landmarkIds: ["a-temple-antoninus-faustina"],
      dimensionsM: [37, 21, 24],
      materials: [
        "Carrara (Luna) marble podium veneer, capitals & griffin frieze",
        "Monolithic Carystian cipollino Corinthian columns",
        "Drafted Alban peperino ashlar cella",
        "Tiburtine travertine corner quoins",
        "Aged & gilt bronze doors & apex quadriga",
        "6-swatch kiln terracotta roof tiles",
      ],
      tinyGladeDetails: [
        "High marble-veneered peperino podium with parotid statues & excavated mid-stair sacrificial altar",
        "Prostyle hexastyle pronaos of 10 monolithic sea-green Carystian cipollino Corinthian columns",
        "Drafted Alban peperino ashlar cella with Carrara marble pilasters & coffered bronze doors",
        "Two-line dedicatory architrave and sculpted Carrara marble frieze of confronted griffins & candelabra",
        "Sagging 6-swatch kiln terracotta roof with antefixes, winged Victory acroteria, apex quadriga, moss & ivy",
      ],
      historicalSources: [
        "Platner-Ashby 1929, s.v. 'Antoninus et Faustina, Templum', pp. 13-14",
        "LTUR I, s.v. 'Antoninus et Faustina, Templum' (A. Cassatella), pp. 46-47",
        "Lanciani FUR, pl. 29",
        "Claridge Rome, pp. 111-113",
        "Vitruvius, De Architectura 3.2.3; CIL VI 1005; Historia Augusta, Antoninus Pius 6.7",
      ],
      districtTag: "Forum Romanum",
      audit: {
        passed: true,
        auditedBy: "critic-c02",
        vertexCount: 10589,
        triangleCount: 5153,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes:
          "Verified 10 monolithic cipollino columns, CIL VI 1005 two-line architrave, griffin-candelabra frieze, and apex quadriga. Grounded mid-stair altar sub-plinth cleanly down to y (zero step overhang) and fixed door ring bosses to vertical orientation.",
      },
    },
    build: buildTempleOfAntoninusAndFaustina,
  },
  {
    meta: {
      id: "monument:rome:a-temple-romulus",
      title: "Temple of Divus Romulus (rotunda on the Sacra Via)",
      latinName: "Templum Divi Romuli",
      category: "monument",
      culture: "roman",
      eraSpan: [309, 2100],
      landmarkIds: ["a-temple-romulus"],
      dimensionsM: [17, 15, 17],
      materials: [
        "Maxentian opus testaceum brick",
        "Tiburtine travertine socle, cornice & pedestals",
        "Imperial red porphyry portal columns",
        "Carystian cipollino side-hall columns",
        "Reused Severan Carrara marble entablature",
        "Original 309 CE patinated bronze doors & lead-clad dome",
      ],
      tinyGladeDetails: [
        "Maxentian opus testaceum brick rotunda with clerestory relieving arches, stepped lead dome & cupola lantern",
        "Concave brick Sacra Via exedra screen wall with four arched imperial statue niches",
        "Twin red porphyry Corinthian columns & reused Severan marble entablature framing the 4th-century bronze doors",
        "Two flanking apsed brick side halls fronted by cipollino Corinthian columns on high travertine pedestals",
        "Sagging 6-swatch kiln terracotta side-hall roofs, terracotta apse half-domes, moss cushions & climbing ivy",
      ],
      historicalSources: [
        "Platner-Ashby 1929, s.v. 'Romulus, Divus, Templum', pp. 450-451",
        "LTUR IV, s.v. 'Romulus, Divus, Templum' (E. Papi), pp. 210-212",
        "Lanciani FUR, pl. 29",
        "Claridge Rome, pp. 113-115",
        "CIL VI 1147; Liber Pontificalis, Felix IV (527 CE)",
      ],
      districtTag: "Forum Romanum",
      audit: {
        passed: true,
        auditedBy: "critic-c02",
        vertexCount: 11236,
        triangleCount: 5366,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes:
          "Verified exact concave exedra geometry and niche normal rotation, stepped lead dome with lantern cupola, flanking apsed cipollino halls, porphyry portal, strict TS, grounding, and bounds. Fixed 309 CE bronze door knock-rings to vertical orientation.",
      },
    },
    build: buildTempleOfDivusRomulus,
  },
];
