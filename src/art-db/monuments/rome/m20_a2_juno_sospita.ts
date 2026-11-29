// Rome Monument Shard m20 — Forum Holitorium & Forum Boarium / Velabrum
// Bespoke Tiny Glade 3D monument blueprints for:
//   1. `a2-juno-sospita`      — Temple of Juno Sospita in the Forum Holitorium (194 BCE)
//   2. `a2-spes`              — Temple of Spes in the Forum Holitorium (258 BCE)
//   3. `a2-janus-quadrifrons` — Arch of Janus / Ianus Quadrifrons in the Velabrum (AD 357)

import {
  TG_ROMAN_PALETTE,
  TG_SURF,
  TgCityKit,
} from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { mix, shade, type Solid } from "@/worlds/cities/engine/solids";

/**
 * 1. Temple of Juno Sospita in the Forum Holitorium (`a2-juno-sospita`)
 * Vowed 197 BCE by C. Cornelius Cethegus and dedicated 194 BCE (Livy 32.30.10, 34.53.3);
 * restored 90 BCE by L. Iulius Caesar after Caecilia Metella's dream and rededicated AD 17
 * by Tiberius (Tacitus Ann. 2.49). The central and grandest of the three Republican temples
 * of the vegetable market, later incorporated into the nave and crypt of San Nicola in Carcere:
 * an Ionic hexastyle peripteral temple (6 x 11 columns) of stuccoed Anio/peperino tufa on a
 * high vaulted podium with lateral crypt chambers (fornices) and frontal altar stairs.
 */
function buildTempleOfJunoSospita(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(12, ctx.p.L);
  const W = Math.max(8, ctx.p.W);
  const H = Math.max(8, ctx.p.H);
  const y = ctx.p.y;

  // Inset podium slightly so base plinth (+0.6m) & eaves stay strictly inside [-L/2..L/2, -W/2..W/2]
  const podL = Math.max(9.5, L - 0.8);
  const podW = Math.max(6.4, W - 0.8);
  const podH = Math.max(2.3, H * 0.22);

  const peperinoStone = mix(TG_ROMAN_PALETTE.peperino, TG_ROMAN_PALETTE.anisTufa, 0.55);
  const travertineTrim = TG_ROMAN_PALETTE.travertine;
  const stuccoedTufa = mix(TG_ROMAN_PALETTE.carraraMarble, TG_ROMAN_PALETTE.limewashCream, 0.42);
  const cellaWallColor = mix(TG_ROMAN_PALETTE.anisTufa, TG_ROMAN_PALETTE.limewashCream, 0.52);
  const kilnRoofBase = mix(TG_ROMAN_PALETTE.kilnTiles[1], ctx.roof, 0.35);
  const colOrder = ctx.lm?.order ?? "ionic";

  // 1. High Italic podium with frontal parotid cheek-walls & bronze guardian statues
  const { topY: podTopY, stairDepth } = k.steppedPodium(0, 0, y, podL, podW, podH, {
    stoneColor: peperinoStone,
    marbleColor: travertineTrim,
    frontStairs: true,
    stairWidthFrac: 0.7,
    parotidStatues: true,
  });

  const deckL = Math.max(6.5, podL - stairDepth);
  const deckCenterU = -stairDepth / 2;
  const deckFrontU = podL / 2 - stairDepth;
  const deckRearU = -podL / 2;

  // Vaulted lateral podium chambers (fornices / favissae preserved in San Nicola in Carcere crypt; turn = 0 runs along u!)
  const cryptSpanL = Math.max(4.0, deckL - 1.6);
  const cryptBays = Math.max(3, Math.min(7, Math.round(cryptSpanL / 2.8)));
  const cryptH = podH * 0.66;
  const cryptBayW = cryptSpanL / Math.max(1, cryptBays);
  const cryptAw = Math.min(cryptBayW * 0.58, Math.max(0.7, (cryptH - 0.55) * 1.15));
  const cryptAh = Math.max(0.35, Math.min(cryptH * 0.52, cryptH - cryptAw / 2 - 0.34));
  for (const sv of [-1, 1]) {
    k.arcade(
      deckCenterU,
      sv * (podW / 2 + 0.05),
      y + podH * 0.18,
      cryptSpanL,
      0.32,
      cryptH,
      cryptBays,
      cryptAw,
      cryptAh,
      shade(peperinoStone, 0.92),
      0,
      TG_SURF.rusticAshlar,
      true
    );
  }

  // Sacrificial tufa & travertine altar (ara Iunonis Sospitae) set into lower frontal stair landing
  const altarU = podL / 2 - stairDepth * 0.32;
  const landingH = podH * 0.34;
  k.box(
    altarU,
    0,
    y,
    Math.min(2.1, stairDepth * 0.42),
    Math.min(3.2, podW * 0.26),
    landingH,
    travertineTrim,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );
  k.box(
    altarU + 0.1,
    0,
    y + landingH,
    1.15,
    1.85,
    0.88,
    peperinoStone,
    TG_SURF.grandAshlar,
    undefined,
    0,
    true
  );
  k.box(
    altarU + 0.1,
    0,
    y + landingH + 0.88,
    1.32,
    2.04,
    0.18,
    travertineTrim,
    undefined,
    undefined,
    0,
    true
  );
  // Pulvini altar bolsters & bronze sacrificial focus bowl
  for (const sv of [-1, 1]) {
    k.cyl(
      altarU + 0.1,
      sv * 0.84,
      y + landingH + 1.06,
      0.16,
      0.2,
      travertineTrim,
      8,
      0.14,
      undefined,
      undefined,
      true
    );
  }
  k.cyl(
    altarU + 0.1,
    0,
    y + landingH + 1.06,
    0.26,
    0.16,
    TG_ROMAN_PALETTE.agedBronze,
    10,
    0.32,
    undefined,
    undefined,
    true
  );

  // 2. Molded travertine stylobate platform atop podium deck
  const stylobateH = Math.max(0.18, H * 0.015);
  k.box(
    deckCenterU,
    0,
    podTopY,
    deckL - 0.25,
    podW - 0.25,
    stylobateH,
    travertineTrim,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );
  const colBaseY = podTopY + stylobateH;

  // Vertical budget above stylobate
  const remH = Math.max(4.8, H - podH - stylobateH);
  const colH = remH * 0.61;
  const entH = remH * 0.16;
  const roofH = remH * 0.23;

  // 3. Hexastyle peripteral Ionic colonnade (6 front, 6 rear, 11 flank columns)
  const nFront = Math.max(4, Math.min(8, ctx.lm?.columns ?? 6));
  const colInsetU = 0.68;
  const colInsetV = 0.68;
  const frontColU = deckFrontU - colInsetU;
  const rearColU = deckRearU + colInsetU;
  const flankSpanU = Math.max(4.0, frontColU - rearColU);
  const frontSpanV = Math.max(4.0, podW - colInsetV * 2);

  const spacingV = frontSpanV / Math.max(1, nFront - 1);
  const nFlank = Math.max(7, Math.min(13, Math.round(flankSpanU / Math.max(1.2, spacingV * 0.86)) + 1));
  const spacingU = flankSpanU / Math.max(1, nFlank - 1);
  const colR = Math.max(0.26, Math.min(0.46, Math.min(spacingV, spacingU) * 0.2));

  // Front & rear hexastyle rows
  k.colRow(
    frontColU,
    -frontSpanV / 2,
    frontColU,
    frontSpanV / 2,
    nFront,
    colBaseY,
    colH,
    colR,
    colOrder,
    stuccoedTufa
  );
  k.colRow(
    rearColU,
    -frontSpanV / 2,
    rearColU,
    frontSpanV / 2,
    nFront,
    colBaseY,
    colH,
    colR,
    colOrder,
    stuccoedTufa
  );

  // Lateral peripteral colonnades (excluding corner columns already placed in front/rear rows)
  if (nFlank > 2) {
    for (const sv of [-1, 1]) {
      const fv = sv * (frontSpanV / 2);
      k.colRow(
        rearColU + spacingU,
        fv,
        frontColU - spacingU,
        fv,
        nFlank - 2,
        colBaseY,
        colH,
        colR,
        colOrder,
        stuccoedTufa
      );
    }
  }

  // Deep triple-row Ionic pronaos: two inner column pairs framing central cult axis
  const innerColV = spacingV * 1.0;
  for (const rowIdx of [1, 2]) {
    const rowU = frontColU - spacingU * rowIdx;
    if (rowU > rearColU + spacingU * 2.5) {
      for (const sv of [-1, 1]) {
        k.col(
          rowU,
          sv * innerColV,
          colBaseY,
          colR * 0.94,
          colH,
          colOrder,
          stuccoedTufa
        );
      }
    }
  }

  // 4. Stuccoed Anio-tufa cella with peperino corner quoins, Pompeian ochre socle & bronze doors
  const pronaosDepth = Math.min(flankSpanU * 0.34, spacingU * 2.8);
  const posticumDepth = Math.min(flankSpanU * 0.14, spacingU * 1.2);
  const cellaL = Math.max(4.2, flankSpanU - pronaosDepth - posticumDepth);
  const cellaW = Math.max(3.4, frontSpanV - spacingV * 1.75);
  const cellaCenterU = rearColU + posticumDepth + cellaL / 2;
  const cellaFrontU = cellaCenterU + cellaL / 2;

  k.quoinedWallBox(cellaCenterU, 0, colBaseY, cellaL, cellaW, colH, {
    wallColor: cellaWallColor,
    quoinColor: travertineTrim,
    dadoColor: TG_ROMAN_PALETTE.pompeianOchre,
    surf: TG_SURF.grandAshlar,
    floors: 1,
    quoins: true,
  });

  // Monumental travertine doorway frame, console cornice hood & aged-bronze valve doors
  const doorW = Math.min(cellaW * 0.42, 2.85);
  const doorH = colH * 0.72;
  k.box(
    cellaFrontU + 0.14,
    0,
    colBaseY,
    0.32,
    doorW + 0.82,
    doorH + 0.56,
    travertineTrim,
    TG_SURF.travertineAshlar
  );
  k.box(
    cellaFrontU + 0.24,
    0,
    colBaseY + doorH + 0.44,
    0.5,
    doorW + 1.28,
    0.34,
    shade(travertineTrim, 1.05),
    undefined,
    undefined,
    0,
    true
  );
  k.box(
    cellaFrontU + 0.24,
    0,
    colBaseY + 0.08,
    0.2,
    doorW,
    doorH,
    TG_ROMAN_PALETTE.agedBronze,
    undefined,
    undefined,
    0,
    true
  );
  // Central door mullion & gilt-bronze bosses
  k.box(
    cellaFrontU + 0.32,
    0,
    colBaseY + 0.08,
    0.1,
    0.12,
    doorH,
    shade(TG_ROMAN_PALETTE.agedBronze, 0.78),
    undefined,
    undefined,
    0,
    true
  );
  for (const rFrac of [0.28, 0.54, 0.78]) {
    for (const sv of [-1, 1]) {
      k.cyl(
        cellaFrontU + 0.35,
        sv * (doorW * 0.24),
        colBaseY + doorH * rFrac,
        0.09,
        0.08,
        TG_ROMAN_PALETTE.giltBronze,
        6,
        undefined,
        undefined,
        undefined,
        true
      );
    }
  }

  // 5. Classical Ionic entablature + sculpted pediments + Tiny Glade sagging 6-swatch kiln roof
  const entBaseY = colBaseY + colH;
  const entL = deckL - 0.35;
  const entW = podW - 0.35;

  // Three-fascia architrave, Ionic frieze, and dentilated cornice
  k.box(
    deckCenterU,
    0,
    entBaseY,
    entL,
    entW,
    entH * 0.42,
    stuccoedTufa,
    TG_SURF.grandAshlar
  );
  k.box(
    deckCenterU,
    0,
    entBaseY + entH * 0.42,
    entL + 0.14,
    entW + 0.14,
    entH * 0.32,
    TG_ROMAN_PALETTE.travertineWarm
  );
  k.box(
    deckCenterU,
    0,
    entBaseY + entH * 0.74,
    entL + 0.56,
    entW + 0.56,
    entH * 0.26,
    shade(travertineTrim, 1.04)
  );

  // Dentil molding blocks along front & rear cornices
  const nDentils = Math.max(6, Math.min(18, Math.floor(entW / 0.75)));
  for (const su of [-1, 1]) {
    const du = deckCenterU + su * (entL / 2 + 0.24);
    for (let i = 0; i < nDentils; i++) {
      const dv = -entW / 2 + 0.35 + ((entW - 0.7) * i) / Math.max(1, nDentils - 1);
      k.box(
        du,
        dv,
        entBaseY + entH * 0.68,
        0.18,
        0.24,
        0.16,
        stuccoedTufa,
        undefined,
        undefined,
        0,
        true
      );
    }
  }

  const roofBaseY = entBaseY + entH;
  k.saggingGableRoof(
    deckCenterU,
    0,
    roofBaseY,
    entL - 0.1,
    entW - 0.1,
    roofH,
    {
      roofColor: kilnRoofBase,
      gableWallColor: stuccoedTufa,
      sagAmount: Math.min(0.22, roofH * 0.085),
      eaveOverhang: 0.32,
      segments: 3,
      antefixes: true,
    }
  );

  // Front & rear pediment raking sima moldings, tympanum reliefs & gilt-bronze acroteria
  for (const su of [-1, 1]) {
    const pedU = deckCenterU + su * (entL / 2 + 0.22);
    k.box(
      pedU,
      0,
      roofBaseY + 0.12,
      0.24,
      entW * 0.52,
      roofH * 0.45,
      shade(travertineTrim, 0.93),
      undefined,
      undefined,
      0,
      true
    );
    // Central tympanum terracotta relief figure on the ceremonial front pediment
    if (su > 0) {
      k.statue(
        pedU + 0.12,
        0,
        roofBaseY + 0.14,
        Math.min(1.45, roofH * 0.58),
        TG_ROMAN_PALETTE.kilnTiles[0],
        false,
        false
      );
    }
    // Lateral corner acroteria pedestals & gilt palmettes
    for (const sv of [-1, 1]) {
      const av = sv * (entW / 2 + 0.14);
      k.box(pedU, av, roofBaseY, 0.52, 0.52, 0.4, travertineTrim, undefined, undefined, 0, true);
      k.cyl(
        pedU,
        av,
        roofBaseY + 0.4,
        0.22,
        0.82,
        TG_ROMAN_PALETTE.giltBronze,
        6,
        0.06,
        undefined,
        undefined,
        true
      );
    }
  }

  // Apex cult acroterion of Juno Sospita crowning the front pediment
  k.statue(
    deckCenterU + entL / 2 + 0.15,
    0,
    roofBaseY + roofH * 0.92,
    Math.min(2.3, H * 0.15),
    TG_ROMAN_PALETTE.giltBronze,
    false,
    false
  );

  // 6. Cozy Tiny Glade bryophyte moss cushions & climbing Hedera ivy on exposed plinth ledges & tufa podium
  k.mossCushions(deckRearU + 0.8, -podW / 2 - 0.18, y + podH * 0.18, 1.8, 0.22, 4, 0.3);
  k.mossCushions(podL / 2 - stairDepth * 0.5, podW / 2 + 0.18, y + podH * 0.18, 1.6, 0.22, 3, 0.28);
  k.mossCushions(deckCenterU, -entW / 2 + 0.25, roofBaseY + 0.04, 3.2, 0.4, 4, 0.28);
  k.climbingIvy(deckRearU - 0.04, podW * 0.24, y + 0.2, podH * 0.85, Math.PI);
  k.climbingIvy(cellaCenterU - cellaL * 0.28, -cellaW / 2 - 0.04, colBaseY + 0.2, colH * 0.62, -Math.PI / 2);

  return k.out;
}

/**
 * 2. Temple of Spes in the Forum Holitorium (`a2-spes`)
 * Vowed by A. Atilius Calatinus during the First Punic War ca. 258 BCE (Tacitus Ann. 2.49;
 * Livy 21.62.4, 24.47.15-16, 25.7.5-6), rebuilt after fires in 213 BCE and 31 BCE, and
 * rededicated by Germanicus in AD 17. Southernmost of the three vegetable-market temples;
 * six of its travertine-stuccoed columns and architrave survive embedded in the southern
 * exterior brick wall of San Nicola in Carcere. Sculpted with a lower heavy Monteverde-tufa
 * podium, Pompeian-tinted lower column shafts, distyle-in-antis porch, terracotta-revetted
 * Italic entablature, and deep russet sagging kiln-tile roof.
 */
function buildTempleOfSpes(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(12, ctx.p.L);
  const W = Math.max(8, ctx.p.W);
  const H = Math.max(8, ctx.p.H);
  const y = ctx.p.y;

  const podL = Math.max(9.5, L - 0.8);
  const podW = Math.max(6.4, W - 0.8);
  const podH = Math.max(2.0, H * 0.18);

  const monteverdeTufa = TG_ROMAN_PALETTE.anisTufa;
  const warmTravertine = TG_ROMAN_PALETTE.travertineWarm;
  const ochreStucco = mix(TG_ROMAN_PALETTE.limewashOchre, TG_ROMAN_PALETTE.travertine, 0.5);
  const shaftFootPaint = mix(TG_ROMAN_PALETTE.pompeianRed, TG_ROMAN_PALETTE.anisTufa, 0.42);
  const russetKilnRoof = mix(TG_ROMAN_PALETTE.kilnTiles[3], TG_ROMAN_PALETTE.kilnTiles[4], 0.45);
  const colOrder = ctx.lm?.order ?? "ionic";

  // 1. Solid Republican Monteverde-tufa podium with archaic double-torus base & crown moldings
  const { topY: podTopY, stairDepth } = k.steppedPodium(0, 0, y, podL, podW, podH, {
    stoneColor: shade(monteverdeTufa, 0.95),
    marbleColor: warmTravertine,
    frontStairs: true,
    stairWidthFrac: 0.66,
    parotidStatues: false,
  });

  const deckL = Math.max(6.5, podL - stairDepth);
  const deckCenterU = -stairDepth / 2;
  const deckFrontU = podL / 2 - stairDepth;
  const deckRearU = -podL / 2;

  // Heavy archaic Etrusco-Italic cyma-reversa belly molding wrapping the tufa podium
  k.box(
    deckCenterU,
    0,
    y + podH * 0.24,
    deckL + 0.34,
    podW + 0.34,
    podH * 0.12,
    shade(monteverdeTufa, 0.88),
    TG_SURF.rusticAshlar,
    undefined,
    0,
    true
  );

  // Pair of cylindrical garlanded votive altars / bronze incense braziers on front parotid piers
  const cheekW = Math.max(0.6, (podW * (1 - 0.66)) / 2);
  for (const sv of [-1, 1]) {
    const cv = sv * (podW / 2 - cheekW / 2);
    const bu = podL / 2 - Math.min(2.15, stairDepth * 0.62);
    k.cyl(
      bu,
      cv,
      podTopY,
      Math.min(0.44, cheekW * 0.36),
      0.86,
      warmTravertine,
      12,
      Math.min(0.4, cheekW * 0.33),
      TG_SURF.travertineAshlar,
      undefined,
      true
    );
    k.cyl(
      bu,
      cv,
      podTopY + 0.86,
      Math.min(0.36, cheekW * 0.3),
      0.24,
      TG_ROMAN_PALETTE.verdigris,
      10,
      Math.min(0.46, cheekW * 0.38),
      undefined,
      undefined,
      true
    );
  }

  // 2. Two-stepped tufa-and-travertine crepidoma / stylobate on podium deck
  const stylobateH = Math.max(0.22, H * 0.018);
  k.box(
    deckCenterU,
    0,
    podTopY,
    deckL - 0.18,
    podW - 0.18,
    stylobateH * 0.5,
    monteverdeTufa,
    TG_SURF.travertineAshlar
  );
  k.box(
    deckCenterU,
    0,
    podTopY + stylobateH * 0.5,
    deckL - 0.42,
    podW - 0.42,
    stylobateH * 0.5,
    warmTravertine,
    TG_SURF.travertineAshlar,
    TG_SURF.brickHerringbone
  );
  const colBaseY = podTopY + stylobateH;

  const remH = Math.max(5.0, H - podH - stylobateH);
  const colH = remH * 0.59;
  const entH = remH * 0.17;
  const roofH = remH * 0.24;

  // 3. Hexastyle peripteral colonnade (6 x 11 columns; six south flank columns survive in San Nicola in Carcere)
  const nFront = Math.max(4, Math.min(8, ctx.lm?.columns ?? 6));
  const colInsetU = 0.72;
  const colInsetV = 0.72;
  const frontColU = deckFrontU - colInsetU;
  const rearColU = deckRearU + colInsetU;
  const flankSpanU = Math.max(4.0, frontColU - rearColU);
  const frontSpanV = Math.max(4.0, podW - colInsetV * 2);

  const spacingV = frontSpanV / Math.max(1, nFront - 1);
  const nFlank = Math.max(7, Math.min(13, Math.round(flankSpanU / Math.max(1.2, spacingV * 0.86)) + 1));
  const spacingU = flankSpanU / Math.max(1, nFlank - 1);
  const colR = Math.max(0.24, Math.min(0.41, Math.min(spacingV, spacingU) * 0.185));

  // Front & rear hexastyle colonnades with Republican Pompeian-tinted lower shaft thirds
  k.colRow(
    frontColU,
    -frontSpanV / 2,
    frontColU,
    frontSpanV / 2,
    nFront,
    colBaseY,
    colH,
    colR,
    colOrder,
    warmTravertine,
    shaftFootPaint
  );
  k.colRow(
    rearColU,
    -frontSpanV / 2,
    rearColU,
    frontSpanV / 2,
    nFront,
    colBaseY,
    colH,
    colR,
    colOrder,
    warmTravertine,
    shaftFootPaint
  );

  if (nFlank > 2) {
    for (const sv of [-1, 1]) {
      const fv = sv * (frontSpanV / 2);
      k.colRow(
        rearColU + spacingU,
        fv,
        frontColU - spacingU,
        fv,
        nFlank - 2,
        colBaseY,
        colH,
        colR,
        colOrder,
        warmTravertine,
        shaftFootPaint
      );
    }
  }

  // 4. Narrower ochre-stuccoed tufa cella with projecting antae & distyle-in-antis inner porch
  const pronaosDepth = Math.min(flankSpanU * 0.3, spacingU * 2.4);
  const posticumDepth = Math.min(flankSpanU * 0.12, spacingU * 1.1);
  const cellaL = Math.max(4.0, flankSpanU - pronaosDepth - posticumDepth);
  const cellaW = Math.max(3.1, frontSpanV - spacingV * 2.05);
  const cellaCenterU = rearColU + posticumDepth + cellaL / 2;
  const cellaFrontU = cellaCenterU + cellaL / 2;

  k.quoinedWallBox(cellaCenterU, 0, colBaseY, cellaL, cellaW, colH, {
    wallColor: ochreStucco,
    quoinColor: monteverdeTufa,
    dadoColor: TG_ROMAN_PALETTE.pompeianRed,
    surf: TG_SURF.travertineAshlar,
    floors: 1,
    quoins: true,
  });

  // Projecting lateral anta spur-walls + two inner columns in antis
  const antaLen = Math.min(1.65, pronaosDepth * 0.48);
  const antaU = cellaFrontU + antaLen / 2;
  for (const sv of [-1, 1]) {
    const av = sv * (cellaW / 2 - 0.24);
    k.box(
      antaU,
      av,
      colBaseY,
      antaLen,
      0.48,
      colH,
      warmTravertine,
      TG_SURF.travertineAshlar
    );
  }
  const inAntisU = cellaFrontU + antaLen * 0.85;
  for (const sv of [-1, 1]) {
    k.col(
      inAntisU,
      sv * (cellaW * 0.23),
      colBaseY,
      colR * 0.92,
      colH,
      colOrder,
      warmTravertine,
      shaftFootPaint
    );
  }

  // Aged oak & verdigris-bronze sanctuary portal with tufa lintel hood
  const doorW = Math.min(cellaW * 0.4, 2.5);
  const doorH = colH * 0.68;
  k.box(
    cellaFrontU + 0.14,
    0,
    colBaseY,
    0.3,
    doorW + 0.72,
    doorH + 0.48,
    warmTravertine,
    TG_SURF.travertineAshlar
  );
  k.box(
    cellaFrontU + 0.24,
    0,
    colBaseY + doorH + 0.38,
    0.46,
    doorW + 1.15,
    0.3,
    monteverdeTufa,
    undefined,
    undefined,
    0,
    true
  );
  k.box(
    cellaFrontU + 0.22,
    0,
    colBaseY + 0.08,
    0.18,
    doorW,
    doorH,
    TG_ROMAN_PALETTE.darkTimber,
    TG_SURF.timberGrain,
    undefined,
    0,
    true
  );
  for (const rFrac of [0.25, 0.55, 0.82]) {
    k.box(
      cellaFrontU + 0.31,
      0,
      colBaseY + doorH * rFrac,
      0.06,
      doorW * 0.92,
      0.1,
      TG_ROMAN_PALETTE.verdigris,
      undefined,
      undefined,
      0,
      true
    );
  }

  // 5. Italic tufa architrave, terracotta-plaque frieze & deep russet sagging kiln-tile roof
  const entBaseY = colBaseY + colH;
  const entL = deckL - 0.4;
  const entW = podW - 0.4;

  // Surviving Anio-tufa/travertine architrave blocks + warm terracotta relief frieze + cornice
  k.box(
    deckCenterU,
    0,
    entBaseY,
    entL,
    entW,
    entH * 0.44,
    warmTravertine,
    TG_SURF.grandAshlar
  );
  k.box(
    deckCenterU,
    0,
    entBaseY + entH * 0.44,
    entL + 0.16,
    entW + 0.16,
    entH * 0.3,
    mix(TG_ROMAN_PALETTE.opusBrick, TG_ROMAN_PALETTE.pompeianOchre, 0.48)
  );
  k.box(
    deckCenterU,
    0,
    entBaseY + entH * 0.74,
    entL + 0.54,
    entW + 0.54,
    entH * 0.26,
    shade(warmTravertine, 1.04)
  );

  const roofBaseY = entBaseY + entH;
  k.saggingGableRoof(
    deckCenterU,
    0,
    roofBaseY,
    entL - 0.12,
    entW - 0.12,
    roofH,
    {
      roofColor: russetKilnRoof,
      gableWallColor: ochreStucco,
      sagAmount: Math.min(0.24, roofH * 0.09),
      eaveOverhang: 0.34,
      segments: 3,
      antefixes: true,
    }
  );

  // Pediment tympanum reliefs & gilt/verdigris bronze acroteria of Spes (Hope)
  for (const su of [-1, 1]) {
    const pedU = deckCenterU + su * (entL / 2 + 0.2);
    k.box(
      pedU,
      0,
      roofBaseY + 0.12,
      0.22,
      entW * 0.48,
      roofH * 0.42,
      shade(monteverdeTufa, 0.92),
      undefined,
      undefined,
      0,
      true
    );
    for (const sv of [-1, 1]) {
      const av = sv * (entW / 2 + 0.12);
      k.box(pedU, av, roofBaseY, 0.48, 0.48, 0.36, warmTravertine, undefined, undefined, 0, true);
      k.cyl(
        pedU,
        av,
        roofBaseY + 0.36,
        0.2,
        0.74,
        TG_ROMAN_PALETTE.verdigris,
        6,
        0.06,
        undefined,
        undefined,
        true
      );
    }
  }

  // Gilt-bronze cult statue of Spes at the front pediment apex
  k.statue(
    deckCenterU + entL / 2 + 0.14,
    0,
    roofBaseY + roofH * 0.92,
    Math.min(2.15, H * 0.14),
    TG_ROMAN_PALETTE.giltBronze,
    false,
    false
  );

  // 6. Cozy Tiny Glade storytelling: damp southern-flank moss, climbing ivy & open-sky votive laurel urns
  for (const sv of [-1, 1]) {
    const uv = sv * (podW / 2 - cheekW / 2);
    const uu = podL / 2 - 0.38;
    k.cyl(uu, uv, podTopY, 0.28, 0.36, TG_ROMAN_PALETTE.opusBrick, 10, 0.34, undefined, undefined, true);
    k.dome(uu, uv, podTopY + 0.34, 0.36, 0.42, TG_ROMAN_PALETTE.mossCrown, 9, TG_SURF.shrubFoliage, true);
  }
  k.mossCushions(deckCenterU, -podW / 2 - 0.18, y + podH * 0.18, deckL * 0.45, 0.22, 5, 0.3);
  k.mossCushions(podL / 2 - stairDepth * 0.4, -podW / 2 + 0.55, podTopY + 0.02, 1.4, 0.45, 3, 0.3);
  k.climbingIvy(deckCenterU - deckL * 0.22, -podW / 2 - 0.04, y + 0.15, podH * 0.92, -Math.PI / 2);
  k.climbingIvy(deckRearU - 0.04, -podW * 0.25, y + 0.15, podH + colH * 0.38, Math.PI);

  return k.out;
}

/**
 * 3. Arch of Janus / Ianus Quadrifrons (`a2-janus-quadrifrons`)
 * Monumental Late-Antique four-faced marble tetrapylon (Arcus Divi Constantini in Regio XI
 * Notitia Regionum Urbis Romae) erected ca. AD 357 under Constantius II over the Velabrum /
 * Forum Boarium crossroads above the Cloaca Maxima. Built of reused Carrara, Pentelic, and
 * Proconnesian marble spolia around a brick-faced concrete core (12m x 12m plan, 16m high):
 * four open round-headed archways intersecting in a central sheltered groin vault, 48 shell-
 * headed statue niches (2 registers x 3 niches per pier across all 8 pier faces), sculpted
 * arch keystones (Roma, Minerva, Juno, Ceres), projecting dentil cornice, and brick-and-marble
 * Constantinian attic recorded in Renaissance drawings prior to 1827.
 */
function buildArchOfJanusQuadrifrons(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const L = Math.max(8, ctx.p.L);
  const W = Math.max(8, ctx.p.W);
  const H = Math.max(10, ctx.p.H);
  const y = ctx.p.y;

  // Keep outer cornice projection strictly inside [-L/2..L/2, -W/2..W/2]
  const bL = Math.max(7.2, L - 0.75);
  const bW = Math.max(7.2, W - 0.75);
  const minSpan = Math.min(bL, bW);

  const carrara = TG_ROMAN_PALETTE.carraraMarble;
  const spoliaWarm = mix(TG_ROMAN_PALETTE.carraraMarble, TG_ROMAN_PALETTE.travertineWarm, 0.38);
  const spoliaCool = mix(TG_ROMAN_PALETTE.carraraMarble, TG_ROMAN_PALETTE.cipollino, 0.28);
  const nicheRecessC = shade(TG_ROMAN_PALETTE.travertine, 0.66);

  // 1. Paved Forum Boarium / Velabrum crossroads floor beneath the sheltered vault
  const paveH = 0.12;
  k.box(
    0,
    0,
    y,
    bL + 0.35,
    bW + 0.35,
    paveH,
    TG_ROMAN_PALETTE.silexBasalt,
    TG_SURF.travertineAshlar,
    TG_SURF.silexBasalt
  );
  // Central opus sectile marble crossroads threshold under the groin vault
  k.box(
    0,
    0,
    y + 0.02,
    bL * 0.48,
    bW * 0.48,
    paveH + 0.01,
    spoliaWarm,
    undefined,
    TG_SURF.opusSectileSquare,
    0,
    true
  );

  // Corner pier footprints (~3.1m square on 12m plan -> 46% central archway span)
  const pierU = bL * 0.27;
  const pierV = bW * 0.27;
  const archSpanU = Math.max(2.6, bL - pierU * 2);
  const archSpanV = Math.max(2.6, bW - pierV * 2);

  // Vertical proportions of the 16m tetrapylon
  const plinthH = H * 0.085;
  const bodyTotalH = H * 0.715; // rises from y + paveH to main cornice
  const archSpringH = bodyTotalH * 0.5; // arch crown reaches ~0.5*bodyTotalH + archSpan/2
  const mainCorniceY = y + paveH + bodyTotalH;
  const mainCorniceH = H * 0.062;
  const atticY = mainCorniceY + mainCorniceH;
  const atticH = H * 0.11;

  // 2. Molded spolia marble plinth socles wrapping ONLY the 4 corner piers (keeping all 4 archways open at grade!)
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      const pu = su * (bL / 2 - pierU / 2);
      const pv = sv * (bW / 2 - pierV / 2);
      k.box(
        pu,
        pv,
        y + paveH,
        pierU + 0.36,
        pierV + 0.36,
        plinthH * 0.38,
        shade(spoliaWarm, 0.94),
        TG_SURF.travertineAshlar
      );
      k.box(
        pu,
        pv,
        y + paveH + plinthH * 0.38,
        pierU + 0.2,
        pierV + 0.2,
        plinthH * 0.46,
        carrara,
        TG_SURF.grandAshlar
      );
      k.box(
        pu,
        pv,
        y + paveH + plinthH * 0.84,
        pierU + 0.3,
        pierV + 0.3,
        plinthH * 0.16,
        shade(carrara, 1.04),
        TG_SURF.travertineAshlar
      );

      // Molded impost & mid-pier stringcourse dividing lower and upper statue-niche registers
      k.box(
        pu,
        pv,
        y + paveH + archSpringH - 0.14,
        pierU + 0.28,
        pierV + 0.28,
        0.26,
        shade(carrara, 1.04),
        TG_SURF.travertineAshlar,
        undefined,
        0,
        true
      );
    }
  }

  // 3. Four-faced open marble arch body (two +-v facades and two +-u facades meeting at the 4 corner piers)
  for (const sv of [-1, 1]) {
    k.arcade(
      0,
      sv * (bW / 2 - pierV / 2),
      y + paveH,
      bL,
      pierV,
      bodyTotalH,
      1,
      archSpanU,
      archSpringH,
      carrara,
      0,
      TG_SURF.grandAshlar
    );
  }
  for (const su of [-1, 1]) {
    k.arcade(
      su * (bL / 2 - pierU / 2),
      0,
      y + paveH,
      bW,
      pierU,
      bodyTotalH,
      1,
      archSpanV,
      archSpringH,
      spoliaWarm,
      Math.PI / 2,
      TG_SURF.grandAshlar
    );
  }

  // Coffered marble ceiling cap above the 4 open arch crowns (keeps all 4 archways 100% clear!)
  const archCrownClearY =
    y + paveH + archSpringH + Math.max(archSpanU, archSpanV) * 0.5 + 0.06;
  const ceilingCapH = Math.max(0.35, mainCorniceY - archCrownClearY);
  k.box(
    0,
    0,
    archCrownClearY,
    archSpanU + 0.6,
    archSpanV + 0.6,
    ceilingCapH,
    spoliaCool,
    TG_SURF.grandAshlar
  );

  // Alternating reused-marble spolia corner quoins up all 4 exterior corners
  const quoinStart = y + paveH + plinthH;
  const quoinSpanH = bodyTotalH - plinthH - 0.15;
  const courseH = 0.62;
  const nCourses = Math.max(4, Math.min(16, Math.floor(quoinSpanH / courseH)));
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      for (let cIdx = 0; cIdx < nCourses; cIdx++) {
        const longU = cIdx % 2 === 0;
        const qw = longU ? 0.58 : 0.36;
        const qd = longU ? 0.36 : 0.58;
        const qc = cIdx % 3 === 0 ? spoliaCool : cIdx % 2 === 0 ? spoliaWarm : carrara;
        k.box(
          su * (bL / 2 - qw / 2 + 0.05),
          sv * (bW / 2 - qd / 2 + 0.05),
          quoinStart + cIdx * courseH,
          qw,
          qd,
          courseH - 0.05,
          qc,
          TG_SURF.travertineAshlar,
          undefined,
          0,
          true
        );
      }
    }
  }

  // 4. Sculpted arch keystones (Roma, Minerva, Juno, Ceres) on all 4 facades
  const crownYU = y + paveH + archSpringH + archSpanU * 0.48;
  const crownYV = y + paveH + archSpringH + archSpanV * 0.48;
  for (const sv of [-1, 1]) {
    const faceV = sv * (bW / 2 + 0.09);
    k.box(0, faceV, crownYU - 0.25, 0.68, 0.26, 1.08, shade(carrara, 1.05), undefined, undefined, 0, true);
    k.cyl(0, faceV + sv * 0.08, crownYU - 0.05, 0.18, 0.64, spoliaWarm, 7, 0.13, undefined, undefined, true);
  }
  for (const su of [-1, 1]) {
    const faceU = su * (bL / 2 + 0.09);
    k.box(faceU, 0, crownYV - 0.25, 0.26, 0.68, 1.08, shade(carrara, 1.05), undefined, undefined, 0, true);
    k.cyl(faceU + su * 0.08, 0, crownYV - 0.05, 0.18, 0.64, spoliaWarm, 7, 0.13, undefined, undefined, true);
  }

  // 5. The 48 semicircular shell-headed statue niches (2 tiers x 3 niches per pier face x 8 pier faces)
  const spoliaColColors = [
    TG_ROMAN_PALETTE.porphyry,
    TG_ROMAN_PALETTE.cipollino,
    TG_ROMAN_PALETTE.gialloAntico,
  ] as const;

  const lowerTierY = y + paveH + plinthH + (archSpringH - plinthH) * 0.16;
  const lowerTierH = Math.max(1.1, (archSpringH - plinthH) * 0.66);
  const upperTierY = y + paveH + archSpringH + 0.28;
  const upperTierH = Math.max(1.1, (bodyTotalH - archSpringH) * 0.64);
  const tierSpecs: [number, number, number][] = [
    [lowerTierY, lowerTierH, 0],
    [upperTierY, upperTierH, 1],
  ];

  // Helper to sculpt 3 shell-headed aedicula niches across a single pier face
  const sculptPierNiches = (
    pierCenterAlong: number,
    pierWidthAlong: number,
    faceOutCoord: number,
    outSign: number,
    alongIsU: boolean
  ): void => {
    const usableW = Math.max(0.9, pierWidthAlong - 0.88);
    const nNiches = pierWidthAlong >= 2.35 ? 3 : Math.max(1, Math.floor(usableW / 0.68));
    const slotW = usableW / Math.max(1, nNiches);
    const nicheW = Math.max(0.28, slotW * 0.58);
    const turn = alongIsU ? 0 : Math.PI / 2;

    for (const [ty, th, tierIdx] of tierSpecs) {
      // Continuous molded sill shelf under the 3 niches
      const sillU = alongIsU ? pierCenterAlong : faceOutCoord + outSign * 0.08;
      const sillV = alongIsU ? faceOutCoord + outSign * 0.08 : pierCenterAlong;
      k.box(sillU, sillV, ty - 0.12, usableW + 0.14, 0.22, 0.12, shade(carrara, 1.04), undefined, undefined, turn, true);

      // Symmetrical miniature spolia colonnettes framing all 3 niches on the pier face
      for (let ci = 0; ci <= nNiches; ci++) {
        const colC = spoliaColColors[(ci + tierIdx) % spoliaColColors.length];
        const colAlong = pierCenterAlong - usableW / 2 + slotW * ci;
        const cu = alongIsU ? colAlong : faceOutCoord + outSign * 0.09;
        const cv = alongIsU ? faceOutCoord + outSign * 0.09 : colAlong;
        k.cyl(cu, cv, ty, 0.062, th * 0.82, colC, 6, 0.056, undefined, undefined, true);
      }

      for (let ni = 0; ni < nNiches; ni++) {
        const offsetAlong = -usableW / 2 + slotW * (ni + 0.5);
        const posAlong = pierCenterAlong + offsetAlong;
        const nu = alongIsU ? posAlong : faceOutCoord + outSign * 0.04;
        const nv = alongIsU ? faceOutCoord + outSign * 0.04 : posAlong;

        // Dark recessed niche back + scalloped shell hood
        k.box(nu, nv, ty, nicheW, 0.12, th * 0.78, nicheRecessC, undefined, undefined, turn, true);
        k.dome(
          nu,
          nv,
          ty + th * 0.76,
          nicheW * 0.5,
          th * 0.22,
          shade(spoliaWarm, 0.86),
          8,
          undefined,
          true
        );

        // Heroic marble or bronze deity statuette inside central & alternating niches
        if (ni === Math.floor(nNiches / 2) || (tierIdx === 0 && ni % 2 === 0)) {
          const statC =
            (ni + tierIdx) % 2 === 0
              ? TG_ROMAN_PALETTE.carraraMarble
              : TG_ROMAN_PALETTE.agedBronze;
          const suPos = alongIsU ? posAlong : faceOutCoord + outSign * 0.07;
          const svPos = alongIsU ? faceOutCoord + outSign * 0.07 : posAlong;
          k.statue(suPos, svPos, ty + 0.04, th * 0.68, statC, false, false);
        }
      }
    }
  };

  for (const sv of [-1, 1]) {
    for (const su of [-1, 1]) {
      sculptPierNiches(su * (bL / 2 - pierU / 2), pierU, sv * (bW / 2), sv, true);
    }
  }
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      sculptPierNiches(sv * (bW / 2 - pierV / 2), pierV, su * (bL / 2), su, false);
    }
  }

  // 6. Bold Late-Antique reused-marble entablature & projecting dentilated cornice
  k.box(
    0,
    0,
    mainCorniceY,
    bL + 0.16,
    bW + 0.16,
    mainCorniceH * 0.36,
    spoliaWarm,
    TG_SURF.grandAshlar
  );
  k.box(
    0,
    0,
    mainCorniceY + mainCorniceH * 0.36,
    bL + 0.32,
    bW + 0.32,
    mainCorniceH * 0.28,
    shade(carrara, 0.95)
  );
  k.box(
    0,
    0,
    mainCorniceY + mainCorniceH * 0.64,
    bL + 0.72,
    bW + 0.72,
    mainCorniceH * 0.36,
    shade(carrara, 1.05),
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );

  // 7. Constantinian marble-revetted & opus-testaceum attic (attested before 1827 removal)
  const atticL = bL * 0.92;
  const atticW = bW * 0.92;
  k.quoinedWallBox(0, 0, atticY, atticL, atticW, atticH, {
    wallColor: spoliaWarm,
    quoinColor: carrara,
    dadoColor: TG_ROMAN_PALETTE.opusBrick,
    surf: TG_SURF.grandAshlar,
    floors: 1,
    quoins: true,
  });

  // Framed Arcus Divi Constantini dedicatory inscription tablets on all 4 attic faces
  for (const sv of [-1, 1]) {
    const fv = sv * (atticW / 2 + 0.06);
    k.box(0, fv, atticY + atticH * 0.2, atticL * 0.48, 0.14, atticH * 0.6, TG_ROMAN_PALETTE.gialloAntico, undefined, undefined, 0, true);
    k.box(0, fv + sv * 0.04, atticY + atticH * 0.26, atticL * 0.42, 0.1, atticH * 0.48, carrara, undefined, undefined, 0, true);
  }
  for (const su of [-1, 1]) {
    const fu = su * (atticL / 2 + 0.06);
    k.box(fu, 0, atticY + atticH * 0.2, 0.14, atticW * 0.48, atticH * 0.6, TG_ROMAN_PALETTE.gialloAntico, undefined, undefined, 0, true);
    k.box(fu + su * 0.04, 0, atticY + atticH * 0.26, 0.1, atticW * 0.42, atticH * 0.48, carrara, undefined, undefined, 0, true);
  }

  // Crowning attic cornice + low stepped lead-sheathed cupola extrados & corner bronze braziers
  const atticCapY = atticY + atticH;
  const atticCapH = H * 0.028;
  k.box(
    0,
    0,
    atticCapY,
    atticL + 0.44,
    atticW + 0.44,
    atticCapH,
    shade(carrara, 1.04),
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );

  const roofDeckY = atticCapY + atticCapH;
  // Crossed Roman barrel-vault extrados arms meeting the central stepped lead cupola
  const crossVaultRise = Math.max(0.45, H * 0.032);
  k.vault(
    0,
    0,
    roofDeckY,
    atticL * 0.84,
    archSpanV * 0.72,
    crossVaultRise,
    TG_ROMAN_PALETTE.leadDome,
    0,
    TG_SURF.metalDome,
    10
  );
  k.vault(
    0,
    0,
    roofDeckY,
    atticW * 0.84,
    archSpanU * 0.72,
    crossVaultRise,
    TG_ROMAN_PALETTE.leadDome,
    Math.PI / 2,
    TG_SURF.metalDome,
    10
  );
  k.steppedDome(0, 0, roofDeckY, minSpan * 0.26, Math.max(0.85, H * 0.058), {
    stepCount: 3,
    domeColor: TG_ROMAN_PALETTE.leadDome,
    stepColor: spoliaWarm,
    seg: 24,
  });

  // Four corner bronze civic trophies / tripods over the corner piers
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      const cu = su * (atticL / 2 - 0.55);
      const cv = sv * (atticW / 2 - 0.55);
      k.box(cu, cv, roofDeckY, 0.68, 0.68, 0.34, carrara, TG_SURF.travertineAshlar, undefined, 0, true);
      k.cyl(cu, cv, roofDeckY + 0.34, 0.24, 0.58, TG_ROMAN_PALETTE.giltBronze, 8, 0.32, undefined, undefined, true);
    }
  }

  // 8. Cozy Tiny Glade bryophyte moss cushions & climbing Hedera ivy on exposed plinth ledges & cornice
  k.mossCushions(bL / 2 + 0.1, bW / 2 - pierV * 0.5, y + paveH + plinthH, 0.16, pierV * 0.7, 4, 0.26);
  k.mossCushions(-bL / 2 - 0.1, -bW / 2 + pierV * 0.5, y + paveH + plinthH, 0.16, pierV * 0.7, 4, 0.26);
  k.mossCushions(0, bW / 2 - 0.2, mainCorniceY + mainCorniceH, bL * 0.55, 0.35, 5, 0.28);
  k.climbingIvy(bL / 2 + 0.04, bW / 2 - pierV * 0.55, y + paveH + plinthH, bodyTotalH * 0.65, 0);
  k.climbingIvy(-bL / 2 + pierU * 0.55, -bW / 2 - 0.04, y + paveH + plinthH, bodyTotalH * 0.52, -Math.PI / 2);

  return k.out;
}

export const MONUMENT_SHARD_M20: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a2-juno-sospita",
      title: "Temple of Juno Sospita in the Forum Holitorium",
      latinName: "Aedes Iunonis Sospitae in Foro Holitorio",
      category: "monument",
      culture: "roman",
      eraSpan: [-194, 1100],
      landmarkIds: ["a2-juno-sospita"],
      dimensionsM: [26, 14, 15],
      materials: [
        "Peperino (lapis Albanus)",
        "Anio tufa",
        "Travertine",
        "Marble-dust opus tectorium stucco",
        "Kiln terracotta tiles",
      ],
      tinyGladeDetails: [
        "6-swatch sagging kiln terracotta gable roof with antefixes",
        "Vaulted lateral podium crypt chambers (fornices)",
        "Hexastyle 6x11 peripteral Ionic colonnade with triple-row pronaos",
        "Frontal stair sacrificial tufa altar with bolsters and bronze focus",
        "Alternating travertine corner quoins, moss cushions, and climbing Hedera ivy",
      ],
      historicalSources: [
        "Livy Ab Urbe Condita 32.30.10, 34.53.3",
        "Tacitus Annales 2.49",
        "Platner-Ashby (1929) pp. 291-292, s.v. Iuno Sospita, Aedes",
        "LTUR III (1996) pp. 128-129, s.v. Iuno Sospita, in Foro Holitorio, aedes (F. Coarelli)",
        "Claridge Rome (2010) pp. 279-282 (San Nicola in Carcere / Forum Holitorium)",
        "Lanciani FUR pl. 28; Vitruvius De Architectura 3.2.5",
      ],
      districtTag: "Forum Holitorium",
      audit: {
        passed: true,
        auditedBy: "critic-c04",
        vertexCount: 14551,
        triangleCount: 6961,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "CRITICAL FIX: rotated lateral podium fornices arcades from turn=PI/2 (which protruded 9m outside footprint!) to turn=0 flush along flanks with safe arch clamping; relocated buried plinth moss; refined Vitruvius 3.2.5 citation.",
      },
    },
    build: buildTempleOfJunoSospita,
  },
  {
    meta: {
      id: "monument:rome:a2-spes",
      title: "Temple of Spes in the Forum Holitorium",
      latinName: "Aedes Spei in Foro Holitorio",
      category: "monument",
      culture: "roman",
      eraSpan: [-258, 1100],
      landmarkIds: ["a2-spes"],
      dimensionsM: [26, 14, 15],
      materials: [
        "Monteverde & Anio tufa",
        "Warm travertine",
        "Ochre & Pompeian-red stucco",
        "Russet kiln terracotta tiles",
        "Aged oak & verdigris bronze",
      ],
      tinyGladeDetails: [
        "Deep russet 6-swatch sagging kiln terracotta gable roof with palmette antefixes",
        "Hexastyle 6x11 colonnade with Pompeian-red painted lower shaft thirds",
        "Distyle-in-antis pronaos and ochre-stuccoed tufa cella with tufa quoins",
        "Garlanded votive altars with verdigris braziers on front parotid piers",
        "Bryophyte moss cushions, climbing ivy, and terracotta votive laurel urns",
      ],
      historicalSources: [
        "Livy Ab Urbe Condita 21.62.4, 24.47.15-16, 25.7.5-6",
        "Tacitus Annales 2.49",
        "Platner-Ashby (1929) pp. 493-494, s.v. Spes, Aedes",
        "LTUR IV (1999) pp. 336-337, s.v. Spes, aedes (F. Coarelli)",
        "Claridge Rome (2010) pp. 279-282 (Forum Holitorium temples)",
        "Lanciani FUR pl. 28",
      ],
      districtTag: "Forum Holitorium",
      audit: {
        passed: true,
        auditedBy: "critic-c04",
        vertexCount: 14462,
        triangleCount: 7108,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Relocated buried southern podium moss cushions onto exposed projecting plinth ledge; verified 6x11 painted Ionic peristyle, distyle-in-antis porch, votive altars & exact rome.json dims [26,14,15].",
      },
    },
    build: buildTempleOfSpes,
  },
  {
    meta: {
      id: "monument:rome:a2-janus-quadrifrons",
      title: "Arch of Janus (Ianus Quadrifrons)",
      latinName: "Arcus Iani Quadrifrontis (Arcus Divi Constantini)",
      category: "monument",
      culture: "roman",
      eraSpan: [357, 2100],
      landmarkIds: ["a2-janus-quadrifrons"],
      dimensionsM: [12, 12, 16],
      materials: [
        "Reused Carrara, Pentelic, and Proconnesian marble spolia",
        "Porphyry, Cipollino, and Giallo Antico colonnettes",
        "Opus testaceum brick attic core",
        "Silex basalt crossroads paving",
        "Lead dome sheathing & gilt bronze",
      ],
      tinyGladeDetails: [
        "Four-way open marble tetrapylon intersecting in a sheltered central groin vault",
        "48 semicircular shell-headed statue niches across two registers on all eight pier faces",
        "Sculpted marble arch keystones (Roma, Minerva, Juno, Ceres) and spolia quoins",
        "Constantinian brick-and-marble attic with dedicatory tabulae ansatae and low lead extrados dome",
        "Paved Velabrum crossroads threshold, damp plinth moss cushions, and climbing Hedera ivy",
      ],
      historicalSources: [
        "Notitia Regionum Urbis Romae, Regio XI (Arcus Divi Constantini)",
        "Platner-Ashby (1929) p. 280, s.v. Ianus Quadrifrons",
        "LTUR III (1996) pp. 93-94, s.v. Ianus Quadrifrons (P. Pensabene)",
        "Claridge Rome (2010) pp. 290-291",
        "Lanciani FUR pl. 28",
      ],
      districtTag: "Forum Boarium",
      audit: {
        passed: true,
        auditedBy: "critic-c04",
        vertexCount: 23812,
        triangleCount: 11106,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes: "Tightened 48-niche colonnette spacing to stay clear of corner spolia quoins and moved buried corner-pier moss onto exposed outer plinth ledges; verified 4 clear open passages & exact rome.json dims [12,12,16].",
      },
    },
    build: buildArchOfJanusQuadrifrons,
  },
];
