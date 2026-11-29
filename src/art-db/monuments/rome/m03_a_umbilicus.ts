// Rome Monument Shard m03 — Western Rostra & Capitoline Foot Sacred Precinct
// Bespoke Tiny Glade 3D blueprints for:
//   1. `a-umbilicus`        — Umbilicus Urbis Romae (the navel of Rome, Severan AD 203)
//   2. `a-miliarium-aureum` — Miliarium Aureum (the Golden Milestone of Augustus, 20 BCE)
//   3. `a-temple-saturn`    — Temple of Saturn & Aerarium Saturni (497 BCE / 42 BCE / 4th c. CE)

import {
  TG_ROMAN_PALETTE,
  TG_SURF,
  TgCityKit,
} from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { mix, shade, type Solid } from "@/worlds/cities/engine/solids";

// ---------------------------------------------------------------------------
// 1. Umbilicus Urbis Romae (`a-umbilicus`)
// ---------------------------------------------------------------------------

function buildUmbilicusUrbisRomae(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;

  const spanU = Math.max(2.6, L);
  const spanV = Math.max(2.6, W);
  const maxR = Math.min(spanU, spanV) * 0.5;
  const totalH = Math.max(2.6, H);

  const brickMain = ctx.brick || TG_ROMAN_PALETTE.opusBrick;
  const brickDark = TG_ROMAN_PALETTE.opusBrickDark;
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const travertine = TG_ROMAN_PALETTE.travertine;
  const giallo = TG_ROMAN_PALETTE.gialloAntico;
  const porphyry = TG_ROMAN_PALETTE.porphyry;
  const gilt = TG_ROMAN_PALETTE.giltBronze;

  // Circular travertine & silex precinct curb + Luna marble stylobate step
  const hCurb = totalH * 0.085;
  const hStep = totalH * 0.065;
  const rCurb = maxR * 0.94;
  const rStep = maxR * 0.85;

  k.cyl(
    0,
    0,
    y,
    rCurb,
    hCurb,
    travertine,
    28,
    undefined,
    TG_SURF.travertineAshlar,
    TG_SURF.silexBasalt
  );
  k.ring(0, 0, y, rCurb + 0.025, rCurb + 0.025, Math.max(0.14, maxR * 0.1), hCurb + 0.03, shade(travertine, 1.03), {
    seg: 28,
    surf: TG_SURF.travertineAshlar,
  });
  k.cyl(
    0,
    0,
    y + hCurb,
    rStep,
    hStep,
    marble,
    26,
    undefined,
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );

  // Cardinal compass boundary stones marking the symbolic center of the Roman world
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + Math.PI / 4;
    const cu = Math.cos(ang) * (rCurb * 0.88);
    const cv = Math.sin(ang) * (rCurb * 0.88);
    k.box(
      cu,
      cv,
      y + hCurb,
      maxR * 0.13,
      maxR * 0.13,
      hStep + totalH * 0.045,
      shade(travertine, 0.96),
      TG_SURF.travertineAshlar,
      undefined,
      ang,
      true
    );
  }

  const podTop = y + hCurb + hStep;

  // Tier 1: Lower Severan opus testaceum brick drum with surviving polychrome marble veneer arcs
  const r1 = maxR * 0.74;
  const t1H = totalH * 0.28;
  k.cyl(0, 0, podTop, r1, t1H, brickMain, 24, r1 * 0.96, TG_SURF.opusTestaceum);

  const veneerTh = Math.max(0.06, maxR * 0.04);
  k.ring(0, 0, podTop + 0.03, r1 + veneerTh * 0.7, r1 + veneerTh * 0.7, veneerTh, t1H * 0.8, marble, {
    a0: 0.46,
    a1: 1.82,
    seg: 24,
    surf: TG_SURF.grandAshlar,
    detail: true,
  });
  k.ring(
    0,
    0,
    podTop + 0.03,
    r1 + veneerTh * 0.7,
    r1 + veneerTh * 0.7,
    veneerTh,
    t1H * 0.72,
    mix(marble, giallo, 0.32),
    {
      a0: 2.38,
      a1: 3.66,
      seg: 24,
      surf: TG_SURF.grandAshlar,
      detail: true,
    }
  );
  k.ring(0, 0, podTop + 0.03, r1 + veneerTh * 0.7, r1 + veneerTh * 0.7, veneerTh, t1H * 0.78, marble, {
    a0: 4.38,
    a1: 5.78,
    seg: 24,
    surf: TG_SURF.grandAshlar,
    detail: true,
  });

  // Narrow entrance niche to the subterranean Mundus pit (opened thrice yearly: mundus patet)
  const doorW = Math.min(0.68, r1 * 0.44);
  const doorH = t1H * 0.74;
  const doorU = r1 * 0.95;
  k.box(
    doorU + 0.06,
    0,
    podTop,
    0.22,
    doorW + 0.26,
    0.08,
    travertine,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving,
    0,
    true
  );
  for (const sv of [-1, 1]) {
    k.box(
      doorU + 0.02,
      sv * (doorW * 0.5 + 0.06),
      podTop + 0.08,
      0.16,
      0.12,
      doorH,
      travertine,
      TG_SURF.travertineAshlar,
      undefined,
      0,
      true
    );
  }
  k.box(
    doorU + 0.04,
    0,
    podTop + 0.08 + doorH,
    0.2,
    doorW + 0.32,
    0.11,
    marble,
    TG_SURF.grandAshlar,
    undefined,
    0,
    true
  );
  // Recessed dark Mundus access chamber + radial brick relieving vault hood
  k.box(doorU - 0.02, 0, podTop + 0.08, 0.14, doorW, doorH, "#281d17", undefined, undefined, 0, true);
  k.vault(
    doorU + 0.03,
    0,
    podTop + 0.08 + doorH + 0.1,
    0.18,
    doorW + 0.28,
    Math.max(0.14, t1H * 0.15),
    brickDark,
    0,
    TG_SURF.opusTestaceum,
    8,
    true
  );

  // Molded white marble cornice crowning Tier 1
  k.ring(0, 0, podTop + t1H - 0.07, r1 + 0.08, r1 + 0.08, Math.max(0.16, r1 * 0.14), 0.12, shade(marble, 1.03), {
    seg: 24,
    surf: TG_SURF.travertineAshlar,
  });

  // Tier 2: Middle receding Severan brick drum with travertine pilasters & porphyry roundels
  const y2 = podTop + t1H;
  const r2 = maxR * 0.57;
  const t2H = totalH * 0.22;
  k.cyl(
    0,
    0,
    y2,
    r2,
    t2H,
    mix(brickMain, brickDark, 0.38),
    22,
    r2 * 0.95,
    TG_SURF.opusTestaceum
  );

  const pilCount = 8;
  for (let i = 0; i < pilCount; i++) {
    const ang = (i * Math.PI * 2) / Math.max(1, pilCount);
    const pu = Math.cos(ang) * (r2 * 0.98);
    const pv = Math.sin(ang) * (r2 * 0.98);
    k.box(
      pu,
      pv,
      y2 + 0.03,
      0.1,
      Math.min(0.18, r2 * 0.14),
      t2H * 0.84,
      travertine,
      TG_SURF.travertineAshlar,
      undefined,
      ang,
      true
    );
    if (i % 2 === 1) {
      const midAng = ang + Math.PI / pilCount;
      k.box(
        Math.cos(midAng) * (r2 * 0.99),
        Math.sin(midAng) * (r2 * 0.99),
        y2 + t2H * 0.34,
        0.08,
        Math.min(0.22, r2 * 0.18),
        Math.min(0.22, t2H * 0.26),
        porphyry,
        TG_SURF.grandAshlar,
        undefined,
        midAng,
        true
      );
    }
  }

  k.ring(0, 0, y2 + t2H - 0.06, r2 + 0.07, r2 + 0.07, Math.max(0.14, r2 * 0.15), 0.11, marble, {
    seg: 22,
    surf: TG_SURF.travertineAshlar,
  });

  // Tier 3: Upper receding opus testaceum drum & marble dentil collar
  const y3 = y2 + t2H;
  const r3 = maxR * 0.42;
  const t3H = totalH * 0.14;
  k.cyl(0, 0, y3, r3, t3H, brickDark, 20, r3 * 0.94, TG_SURF.opusTestaceum);
  k.ring(0, 0, y3 + t3H - 0.05, r3 + 0.06, r3 + 0.06, Math.max(0.12, r3 * 0.16), 0.09, shade(marble, 1.02), {
    seg: 20,
    surf: TG_SURF.travertineAshlar,
  });

  // Bell-flared kiln terracotta tholos cap & gilt-bronze omphalos finial
  const y4 = y3 + t3H;
  const capH = Math.max(0.45, totalH * 0.19);
  k.bellConicalRoof(
    0,
    0,
    y4,
    r3 * 1.04,
    capH,
    k.pickKilnTile(),
    TG_SURF.terracottaRoof,
    20,
    gilt
  );

  // Sacred carved Carrara marble Omphalos ("navel stone") with gilt-bronze strophia fillets on the fore-step
  const ompU = rStep * 0.62;
  const ompV = -rStep * 0.56;
  const ompR = Math.min(0.22, maxR * 0.1);
  k.cyl(ompU, ompV, podTop, ompR * 1.15, 0.12, travertine, 12, undefined, TG_SURF.travertineAshlar, undefined, true);
  k.dome(ompU, ompV, podTop + 0.12, ompR, ompR * 1.25, marble, 12, TG_SURF.grandAshlar, true);
  k.ring(ompU, ompV, podTop + 0.18, ompR * 1.03, ompR * 1.03, 0.04, 0.04, gilt, {
    seg: 12,
    detail: true,
  });

  // Cozy Tiny Glade bryophyte moss cushions on exposed step ledges & climbing Hedera ivy on outer Severan brick drums
  const ledge1R = (r1 + rStep) * 0.52;
  const ledge2R = (r2 + r1) * 0.5;
  k.mossCushions(-ledge1R * 0.82, ledge1R * 0.56, podTop + 0.02, 0.34, 0.34, 3, Math.min(0.18, maxR * 0.08));
  k.mossCushions(-ledge1R * 0.72, -ledge1R * 0.68, podTop + 0.02, 0.34, 0.34, 2, Math.min(0.18, maxR * 0.08));
  k.mossCushions(-ledge2R * 0.85, ledge2R * 0.52, y2 + 0.02, 0.24, 0.24, 3, Math.min(0.14, maxR * 0.062));
  k.climbingIvy(
    -(r1 + 0.04),
    -r1 * 0.14,
    podTop + 0.06,
    t1H * 0.9,
    Math.PI
  );
  k.climbingIvy(
    -(r2 + 0.04),
    r2 * 0.18,
    y2 + 0.05,
    t2H * 0.88,
    Math.PI
  );

  return k.out;
}

// ---------------------------------------------------------------------------
// 2. Miliarium Aureum (`a-miliarium-aureum`)
// ---------------------------------------------------------------------------

function buildMiliariumAureum(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;

  const maxR = Math.max(1.2, Math.min(L, W) * 0.5);
  const totalH = Math.max(3.2, H);

  const marble = ctx.marble || TG_ROMAN_PALETTE.carraraMarble;
  const travertine = TG_ROMAN_PALETTE.travertine;
  const gilt = TG_ROMAN_PALETTE.giltBronze;
  const agedBronze = TG_ROMAN_PALETTE.agedBronze;
  const basalt = TG_ROMAN_PALETTE.silexBasalt;

  // Circular silex basalt consular road-head & travertine ring curb ("all roads lead to Rome")
  const paveH = 0.13;
  const rPave = maxR * 0.92;
  k.cyl(0, 0, y, rPave, paveH, basalt, 28, undefined, TG_SURF.silexBasalt, TG_SURF.silexBasalt);
  k.ring(0, 0, y, rPave + 0.025, rPave + 0.025, Math.max(0.14, maxR * 0.09), paveH + 0.03, travertine, {
    seg: 28,
    surf: TG_SURF.travertineAshlar,
  });

  // Eight radial Carrara marble direction rays pointing toward the consular gates of Rome
  for (let i = 0; i < 4; i++) {
    k.box(
      0,
      0,
      y + 0.01,
      rPave * 1.84,
      Math.min(0.22, maxR * 0.085),
      paveH + 0.012 + i * 0.002,
      shade(marble, 0.97),
      undefined,
      TG_SURF.marblePaving,
      (i * Math.PI) / 4,
      true
    );
  }

  // Four diagonal travertine road-boundary cippi capped with bronze milestone bosses
  const cippusR = Math.min(0.15, maxR * 0.055);
  const cippusDist = maxR * 0.74;
  for (let i = 0; i < 4; i++) {
    const ang = Math.PI / 4 + (i * Math.PI) / 2;
    const cu = Math.cos(ang) * cippusDist;
    const cv = Math.sin(ang) * cippusDist;
    const cippusH = totalH * 0.115;
    k.cyl(cu, cv, y + paveH, cippusR, cippusH, travertine, 10, cippusR * 0.92, TG_SURF.travertineAshlar, undefined, true);
    k.dome(cu, cv, y + paveH + cippusH, cippusR * 0.94, cippusR * 0.75, gilt, 10, TG_SURF.metalDome, true);
  }

  // Two-stepped Luna marble crepidoma (octagonal chamfered base + circular stylobate)
  const step1H = totalH * 0.045;
  const step1W = maxR * 1.02;
  k.box(0, 0, y + paveH, step1W, step1W, step1H, shade(marble, 0.98), TG_SURF.grandAshlar, TG_SURF.marblePaving);
  k.box(
    0,
    0,
    y + paveH,
    step1W * 0.96,
    step1W * 0.96,
    step1H + 0.012,
    marble,
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving,
    Math.PI / 4
  );

  const step2Y = y + paveH + step1H;
  const step2H = totalH * 0.045;
  k.cyl(0, 0, step2Y, maxR * 0.5, step2H, marble, 24, undefined, TG_SURF.grandAshlar, TG_SURF.marblePaving);

  // Archaeological circular Luna marble pedestal with palmette-acanthus anthemion collar & Lesbian kymation
  const pedY = step2Y + step2H;
  const pedH = totalH * 0.21;
  const pedR = Math.max(0.38, Math.min(0.88, maxR * 0.34));

  // Attic base torus & scotia
  k.cyl(0, 0, pedY, pedR * 1.18, pedH * 0.18, shade(marble, 1.02), 24, pedR * 1.04, TG_SURF.grandAshlar);
  // Cylindrical marble die
  k.cyl(0, 0, pedY + pedH * 0.18, pedR, pedH * 0.64, marble, 24, undefined, TG_SURF.grandAshlar);
  // Carved anthemion frieze collar + gilt-bronze acanthus rosette bosses
  k.ring(
    0,
    0,
    pedY + pedH * 0.54,
    pedR + 0.035,
    pedR + 0.035,
    0.07,
    pedH * 0.2,
    mix(marble, TG_ROMAN_PALETTE.travertineWarm, 0.35),
    { seg: 24, surf: TG_SURF.travertineAshlar, detail: true }
  );
  const rosetteCount = 8;
  for (let i = 0; i < rosetteCount; i++) {
    const ang = (i * Math.PI * 2) / Math.max(1, rosetteCount);
    if (i === 0) continue; // reserve +u front for Augustan dedication tabula
    k.box(
      Math.cos(ang) * (pedR + 0.03),
      Math.sin(ang) * (pedR + 0.03),
      pedY + pedH * 0.58,
      0.06,
      Math.min(0.14, pedR * 0.24),
      pedH * 0.12,
      gilt,
      TG_SURF.metalDome,
      undefined,
      ang,
      true
    );
  }
  // Augustan curator viarum dedication tabula ansata (20 BCE)
  k.box(
    pedR + 0.035,
    0,
    pedY + pedH * 0.32,
    0.08,
    pedR * 0.94,
    pedH * 0.36,
    gilt,
    TG_SURF.metalDome,
    undefined,
    0,
    true
  );
  // Crowning Lesbian-kymation pedestal cornice
  k.cyl(
    0,
    0,
    pedY + pedH * 0.82,
    pedR * 1.2,
    pedH * 0.18,
    shade(marble, 1.04),
    24,
    pedR * 1.24,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );

  // Monolithic Luna marble column core sheathed in gilded bronze drums with engraved distance lists
  const shaftY = pedY + pedH;
  const shaftH = totalH * 0.49;
  const shaftR = Math.max(0.24, Math.min(0.48, pedR * 0.56));

  k.col(0, 0, shaftY, shaftR, shaftH, "corinthian", marble);

  // Three stacked gilded-bronze sheathing drums & astragal seam bands between marble base and capital
  const sheathY0 = shaftY + shaftR * 0.52;
  const sheathTotalH = Math.max(0.55, shaftH - shaftR * 2.7);
  const drumCount = 3;
  const drumH = sheathTotalH / drumCount;
  for (let dIdx = 0; dIdx < drumCount; dIdx++) {
    const t0 = dIdx / drumCount;
    const t1 = (dIdx + 1) / drumCount;
    const rBot = shaftR * (1.03 - 0.14 * t0);
    const rTop = shaftR * (1.03 - 0.14 * t1);
    k.cyl(
      0,
      0,
      sheathY0 + dIdx * drumH,
      rBot,
      drumH - 0.015,
      shade(gilt, 0.97 + dIdx * 0.025),
      20,
      rTop,
      TG_SURF.metalDome
    );
    if (dIdx > 0) {
      k.ring(0, 0, sheathY0 + dIdx * drumH - 0.02, rBot + 0.025, rBot + 0.025, 0.05, 0.04, shade(gilt, 1.08), {
        seg: 20,
        surf: TG_SURF.metalDome,
        detail: true,
      });
    }
  }

  // Four cardinal raised bronze itinerarium plaques engraved with distances to provincial capitals
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2;
    const rMid = shaftR * 0.99;
    k.box(
      Math.cos(ang) * rMid,
      Math.sin(ang) * rMid,
      sheathY0 + sheathTotalH * 0.2,
      0.05,
      shaftR * 0.82,
      sheathTotalH * 0.56,
      shade(gilt, 1.06),
      TG_SURF.metalDome,
      undefined,
      ang,
      true
    );
  }

  // Molded Carrara marble abacus + bell-flared gilt-bronze milestone cap & Orbis Terrarum sphere
  const capY = shaftY + shaftH;
  const abacusH = totalH * 0.032;
  k.box(0, 0, capY, shaftR * 2.65, shaftR * 2.65, abacusH, shade(marble, 1.03), TG_SURF.grandAshlar);

  const coneY = capY + abacusH;
  const coneH = totalH * 0.095;
  k.bellConicalRoof(
    0,
    0,
    coneY,
    shaftR * 1.04,
    coneH,
    gilt,
    TG_SURF.metalDome,
    20,
    shade(gilt, 1.1)
  );
  const orbR = Math.max(0.14, shaftR * 0.42);
  k.dome(0, 0, coneY + coneH, orbR, orbR * 1.15, shade(gilt, 1.06), 14, TG_SURF.metalDome, true);

  // Cozy Tiny Glade storytelling: Mercury Viator road-herald statuette (clear of diagonal cippi), exposed moss & trailing ivy
  k.statue(
    0,
    -maxR * 0.72,
    y + paveH,
    Math.min(1.28, totalH * 0.25),
    agedBronze,
    false,
    true
  );
  k.mossCushions(-maxR * 0.68, maxR * 0.34, y + paveH + 0.02, 0.48, 0.48, 3, Math.min(0.18, maxR * 0.072));
  k.mossCushions(-maxR * 0.64, -maxR * 0.36, y + paveH + 0.02, 0.44, 0.44, 2, Math.min(0.18, maxR * 0.072));
  k.climbingIvy(-(pedR + 0.04), -pedR * 0.14, pedY + 0.04, pedH * 0.88, Math.PI);

  return k.out;
}

// ---------------------------------------------------------------------------
// 3. Temple of Saturn (`a-temple-saturn`)
// ---------------------------------------------------------------------------

function buildTempleOfSaturn(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;

  const totalL = Math.max(16, L);
  const totalW = Math.max(10, W);
  const totalH = Math.max(11, H);

  const marble = ctx.marble || TG_ROMAN_PALETTE.carraraMarble;
  const travertine = TG_ROMAN_PALETTE.travertine;
  const tufa = TG_ROMAN_PALETTE.anisTufa;
  const giallo = TG_ROMAN_PALETTE.gialloAntico;
  const porphyry = TG_ROMAN_PALETTE.porphyry;
  const greyGranite = "#9e9a93"; // Mons Claudianus grey Egyptian granite (6 front shafts)
  const roseGranite = "#b98a7a"; // Aswan pink Egyptian granite (2 lateral pronaos shafts)
  const bronze = TG_ROMAN_PALETTE.agedBronze;
  const gilt = TG_ROMAN_PALETTE.giltBronze;
  const order = ctx.lm?.order ?? "ionic";

  // Envelope-safe podium footprint so base plinth (+0.6m), eaves & precinct cypress stay inside [-L/2..+L/2] x [-W/2..+W/2]
  const podL = Math.max(10, totalL - 2.2);
  const podW = Math.max(7, totalW - 2.2);

  // Vertical massing proportioned to real Temple of Saturn (~5m podium, ~10.2m Ionic order, entablature + gable)
  const podH = Math.max(2.6, totalH * 0.23);
  const entH = Math.max(1.5, totalH * 0.12);
  const roofH = Math.max(1.8, Math.min(totalH * 0.165, totalW * 0.165));
  const colH = Math.max(4.0, totalH - podH - entH - roofH - 0.65);

  // 1. Towering travertine podium with front steps & parotid statues
  const { topY, stairDepth } = k.steppedPodium(0, 0, y, podL, podW, podH, {
    stoneColor: travertine,
    marbleColor: marble,
    frontStairs: true,
    stairWidthFrac: 0.68,
    parotidStatues: true,
  });

  const uDie = -stairDepth * 0.5;
  const deckL = Math.max(6, podL - stairDepth);

  // Archaic Republican Anio tufa rusticated lower podium courses (497 BCE / 42 BCE Plancus core)
  k.box(
    uDie,
    0,
    y + podH * 0.18,
    deckL + 0.14,
    podW + 0.14,
    podH * 0.24,
    tufa,
    TG_SURF.rusticAshlar
  );

  // Rhythmic travertine ashlar podium buttress piers along flanks & rear
  const podBayN = Math.max(4, Math.round(deckL / 4.4));
  for (let i = 0; i < podBayN; i++) {
    const bu = uDie - deckL * 0.44 + (deckL * 0.88 * i) / Math.max(1, podBayN - 1);
    for (const sv of [-1, 1]) {
      k.box(
        bu,
        sv * (podW * 0.5 + 0.06),
        y + podH * 0.18,
        0.58,
        0.16,
        podH * 0.67,
        shade(travertine, 0.97),
        TG_SURF.grandAshlar,
        undefined,
        0,
        true
      );
    }
  }

  // Aerarium Saturni (State Treasury of Rome) vaulted strongroom built into the podium flank & forecourt
  const uAer = uDie + deckL * 0.31;
  const vAer = podW * 0.5 + 0.08;
  const aerW = Math.min(4.0, deckL * 0.15);
  const aerH = podH * 0.56;
  k.box(uAer, vAer, y + podH * 0.18, aerW + 0.6, 0.24, aerH, travertine, TG_SURF.grandAshlar);
  k.vault(
    uAer,
    vAer + 0.04,
    y + podH * 0.18 + aerH,
    0.34,
    aerW + 0.72,
    podH * 0.12,
    shade(travertine, 1.03),
    Math.PI / 2,
    TG_SURF.travertineAshlar,
    8,
    true
  );
  // Heavy bronze-bound Aerarium strongroom doors & barred bullion slit windows
  k.box(uAer, vAer + 0.11, y + podH * 0.2, aerW * 0.62, 0.1, aerH * 0.86, bronze, undefined, undefined, 0, true);
  k.box(uAer, vAer + 0.14, y + podH * 0.48, aerW * 0.66, 0.08, 0.1, gilt, TG_SURF.metalDome, undefined, 0, true);

  // Arcaded strongroom treasury windows & posted bronze public acta tablets along podium flanks
  const arcH = Math.max(1.35, podH * 0.38);
  const arcW = Math.min(0.82, arcH * 0.42);
  for (const sv of [-1, 1]) {
    k.arcade(
      uDie - deckL * 0.12,
      sv * (podW * 0.5 + 0.04),
      y + podH * 0.44,
      Math.min(11, deckL * 0.36),
      0.22,
      arcH,
      3,
      arcW,
      arcH * 0.45,
      travertine,
      0,
      TG_SURF.travertineAshlar,
      true
    );
  }
  for (let tIdx = 0; tIdx < 3; tIdx++) {
    const tu = uDie + deckL * 0.075 + tIdx * Math.min(1.45, deckL * 0.052);
    k.box(
      tu,
      podW * 0.5 + 0.12,
      y + podH * 0.48,
      0.95,
      0.06,
      0.68,
      gilt,
      TG_SURF.metalDome,
      undefined,
      0,
      true
    );
  }

  // Patterned opus sectile marble floor across the pronaos & stylobate deck
  k.box(
    uDie,
    0,
    topY - 0.04,
    deckL - 0.2,
    podW - 0.2,
    0.08,
    shade(marble, 0.99),
    undefined,
    TG_SURF.opusSectileSquare,
    0,
    true
  );

  // 2. Hexastyle Prostyle Ionic Pronaos (4th-century spolia: 6 grey Mons Claudianus + 2 rose Aswan granite columns)
  const nFront = Math.max(4, Math.min(10, ctx.lm?.columns ?? 6));
  const colSpanV = podW * 0.43;
  const spV = (colSpanV * 2) / Math.max(1, nFront - 1);
  const colR = Math.max(0.34, Math.min(0.74, spV * 0.18));
  const plinthH = Math.min(0.52, colH * 0.052);
  const shaftH = colH - plinthH;

  const uFrontCol = podL * 0.5 - stairDepth - colR * 1.45;
  const uRetCol = uFrontCol - Math.min(spV * 1.08, deckL * 0.17);

  for (let i = 0; i < nFront; i++) {
    const cv = -colSpanV + spV * i;
    k.box(uFrontCol, cv, topY, colR * 2.6, colR * 2.6, plinthH, marble, TG_SURF.grandAshlar);
    k.col(uFrontCol, cv, topY + plinthH, colR, shaftH, order, greyGranite);
  }
  for (const sv of [-1, 1]) {
    const cv = sv * colSpanV;
    k.box(uRetCol, cv, topY, colR * 2.6, colR * 2.6, plinthH, marble, TG_SURF.grandAshlar);
    k.col(uRetCol, cv, topY + plinthH, colR, shaftH, order, roseGranite);
  }

  // Sacrificial Ara Saturni marble & bronze altar centered in the front pronaos
  const araU = (uFrontCol + uRetCol) * 0.5;
  k.box(araU, 0, topY, 1.35, 1.95, 0.26, travertine, TG_SURF.travertineAshlar, undefined, 0, true);
  k.box(araU, 0, topY + 0.26, 1.05, 1.65, 0.78, marble, TG_SURF.grandAshlar, undefined, 0, true);
  k.box(araU, 0, topY + 1.04, 1.22, 1.82, 0.16, shade(marble, 1.04), undefined, undefined, 0, true);
  k.cyl(araU, 0, topY + 1.2, 0.34, 0.22, bronze, 10, 0.42, TG_SURF.metalDome, undefined, true);

  // 3. Quoined Carrara marble cella with giallo antico dado, engaged Ionic order & monumental bronze doors
  const pronaosClear = Math.max(spV * 1.95, deckL * 0.28);
  const cellaRearU = -podL * 0.5 + 0.8;
  const cellaFrontU = podL * 0.5 - stairDepth - pronaosClear;
  const cellaL = Math.max(4.5, cellaFrontU - cellaRearU);
  const cellaU = (cellaRearU + cellaFrontU) * 0.5;
  const cellaW = podW * 0.83;

  k.quoinedWallBox(cellaU, 0, topY, cellaL, cellaW, colH, {
    wallColor: shade(marble, 0.97),
    quoinColor: travertine,
    dadoColor: giallo,
    surf: TG_SURF.grandAshlar,
    floors: 2,
    quoins: true,
  });

  // Engaged Ionic half-columns along lateral flanks & rear cella wall
  const nFlank = Math.max(4, Math.round(cellaL / Math.max(2.2, spV)) + 1);
  for (const sv of [-1, 1]) {
    k.colRow(
      cellaRearU + 0.85,
      sv * (cellaW * 0.5 + 0.05),
      cellaFrontU - 0.85,
      sv * (cellaW * 0.5 + 0.05),
      nFlank,
      topY,
      colH,
      colR * 0.76,
      order,
      marble
    );
  }
  k.colRow(
    cellaRearU - 0.05,
    -cellaW * 0.35,
    cellaRearU - 0.05,
    cellaW * 0.35,
    Math.max(2, nFront - 2),
    topY,
    colH,
    colR * 0.74,
    order,
    marble
  );

  // Monumental cella portal housing the veiled cult statue of Saturn
  const doorW = Math.min(cellaW * 0.28, 4.8);
  const doorH = colH * 0.68;
  k.box(cellaFrontU + 0.18, 0, topY, 0.38, doorW + 1.15, doorH + 0.72, marble, TG_SURF.grandAshlar);
  k.box(
    cellaFrontU + 0.24,
    0,
    topY + doorH + 0.14,
    0.44,
    doorW + 0.9,
    0.34,
    porphyry,
    TG_SURF.grandAshlar,
    undefined,
    0,
    true
  );
  k.box(
    cellaFrontU + 0.32,
    0,
    topY + doorH + 0.52,
    0.62,
    doorW + 1.65,
    0.42,
    shade(marble, 1.04),
    TG_SURF.travertineAshlar
  );
  k.box(cellaFrontU + 0.3, 0, topY + 0.08, 0.22, doorW, doorH, bronze);
  for (let row = 0; row < 4; row++) {
    for (const sv of [-1, 1]) {
      k.box(
        cellaFrontU + 0.42,
        sv * (doorW * 0.24),
        topY + 0.8 + row * (doorH * 0.2),
        0.06,
        0.16,
        0.16,
        gilt,
        TG_SURF.metalDome,
        undefined,
        0,
        true
      );
    }
  }

  // 4. Spolia Entablature (CIL VI 937 inscription frieze) + Sagging 6-Swatch Kiln Terracotta Roof
  const superU = uDie;
  const superL = deckL - 0.3;
  const superW = podW * 0.92;
  const yEnt = topY + colH;

  // Two-fascia reused marble architrave
  k.box(superU, 0, yEnt, superL, superW, entH * 0.42, marble, TG_SURF.grandAshlar);
  // Pulvinated frieze + bronze-lettered SENATVS POPVLVSQVE ROMANVS INCENDIO CONSVMPTVM RESTITVIT band
  k.box(
    superU,
    0,
    yEnt + entH * 0.42,
    superL + 0.16,
    superW + 0.16,
    entH * 0.32,
    mix(marble, travertine, 0.28),
    TG_SURF.travertineAshlar
  );
  k.box(
    superU + superL * 0.5 + 0.1,
    0,
    yEnt + entH * 0.46,
    0.08,
    superW * 0.78,
    entH * 0.22,
    mix(marble, gilt, 0.36),
    undefined,
    undefined,
    0,
    true
  );
  // Projecting dentil & modillion cornice
  k.box(
    superU,
    0,
    yEnt + entH * 0.74,
    superL + 0.78,
    superW + 0.78,
    entH * 0.26,
    shade(marble, 1.04),
    TG_SURF.travertineAshlar
  );

  // Tiny Glade 3-span sagging 6-swatch kiln terracotta gable roof with terracotta antefixes
  const yRoof = yEnt + entH;
  k.saggingGableRoof(superU, 0, yRoof, superL, superW, roofH, {
    roofColor: ctx.roof,
    gableWallColor: marble,
    sagAmount: Math.min(0.26, roofH * 0.075),
    eaveOverhang: 0.38,
    segments: 3,
    antefixes: true,
  });

  // Sculpted pediment tympanum relief panels & gilded bronze Triton corner acroteria (Macrobius Sat. 1.8.4)
  for (const su of [-1, 1]) {
    const pedEndU = superU + su * (superL * 0.5 + 0.36);
    k.box(
      pedEndU,
      0,
      yRoof + 0.14,
      0.22,
      superW * 0.48,
      roofH * 0.44,
      shade(marble, 0.93),
      TG_SURF.grandAshlar,
      undefined,
      0,
      true
    );
    for (const sv of [-1, 1]) {
      const av = sv * (superW * 0.5 + 0.22);
      k.box(pedEndU, av, yRoof, 0.58, 0.58, 0.46, marble, TG_SURF.grandAshlar, undefined, 0, true);
      k.cyl(pedEndU, av, yRoof + 0.46, 0.24, 0.92, gilt, 7, 0.08, TG_SURF.metalDome, undefined, true);
    }
  }

  // Crowning gilded-bronze fastigium quadriga & horn-blowing Tritons on the front pediment apex
  k.quadriga(
    superU + superL * 0.5 - 0.35,
    0,
    yRoof + roofH * 0.88,
    Math.min(2.4, superW * 0.12),
    0,
    gilt
  );

  // 5. Cozy Tiny Glade bryophyte moss cushions on exposed plinth shelves, outer-wall climbing ivy & precinct cypress
  k.mossCushions(uDie, podW * 0.5 + 0.16, y + podH * 0.18, deckL * 0.62, 0.18, 5, 0.24);
  k.mossCushions(uDie, -(podW * 0.5 + 0.16), y + podH * 0.18, deckL * 0.62, 0.18, 5, 0.24);
  k.mossCushions(podL * 0.5 - stairDepth * 0.48, podW * 0.4, topY, stairDepth * 0.45, 0.55, 3, 0.22);

  k.climbingIvy(uDie - deckL * 0.22, -(podW * 0.5 + 0.04), y + podH * 0.18, podH * 0.72, -Math.PI / 2);
  k.climbingIvy(-(podL * 0.5 + 0.04), podW * 0.22, y + podH * 0.18, podH * 0.76, Math.PI);
  k.cypress(-(totalL * 0.5 - 0.35), -(totalW * 0.5 - 0.35), y, Math.min(7.8, totalH * 0.36));

  return k.out;
}

// ---------------------------------------------------------------------------
// Exported Monument Blueprints (`MONUMENT_SHARD_M03`)
// ---------------------------------------------------------------------------

export const MONUMENT_SHARD_M03: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a-umbilicus",
      title: "Umbilicus Urbis Romae (the navel of Rome)",
      latinName: "Umbilicus Urbis Romae",
      category: "monument",
      culture: "roman",
      eraSpan: [203, 2100],
      landmarkIds: ["a-umbilicus"],
      dimensionsM: [4.5, 4.5, 4],
      materials: [
        "Severan opus testaceum brick",
        "Luna Carrara marble veneer",
        "Travertine curb & plinth",
        "Giallo antico & porphyry inlays",
        "6-swatch kiln terracotta & gilt bronze finial",
      ],
      tinyGladeDetails: [
        "Three receding Severan opus testaceum circular brick drums on a stepped travertine & marble plinth",
        "Partially spoliated Luna & giallo antico marble revetment arcs revealing warm brick courses beneath",
        "Subterranean Mundus chamber doorway with travertine jambs & radial brick relieving arch",
        "Bell-flared kiln-terracotta tholos cap & carved marble Omphalos navel-stone with gilt fillets",
        "Bryophyte moss cushions & climbing Hedera ivy up the shaded Severan brickwork",
      ],
      historicalSources: [
        "Platner-Ashby (1929), A Topographical Dictionary of Ancient Rome, pp. 543-544 (s.v. Umbilicus Romae)",
        "Notitia Regionum Urbis Romae, Regio VIII Forum Romanum",
        "LTUR V, pp. 96-97, s.v. Umbilicus Romae (P. Verduchi)",
        "Claridge, Rome: An Oxford Archaeological Guide (2nd ed., 2010), pp. 84-85",
        "Lanciani, Forma Urbis Romae (FUR), pl. 29",
      ],
      districtTag: "Forum Romanum",
      audit: {
        passed: true,
        auditedBy: "critic-c01",
        vertexCount: 5398,
        triangleCount: 2542,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Unburied moss cushions and climbing ivy from inside the Severan brick drums by seating cushions on the exposed Tier-1/Tier-2 circular ledges and running ivy along the outer cylindrical faces; verified Mundus vault orientation.",
      },
    },
    build: buildUmbilicusUrbisRomae,
  },
  {
    meta: {
      id: "monument:rome:a-miliarium-aureum",
      title: "Miliarium Aureum (the Golden Milestone)",
      latinName: "Miliarium Aureum",
      category: "monument",
      culture: "roman",
      eraSpan: [-20, 800],
      landmarkIds: ["a-miliarium-aureum"],
      dimensionsM: [6, 6, 5],
      materials: [
        "Luna Carrara marble",
        "Gilded bronze shaft sheathing",
        "Travertine boundary cippi",
        "Silex basalt consular paving",
        "Aged bronze votive statuary",
      ],
      tinyGladeDetails: [
        "Circular silex basalt road-head inlaid with eight radial Carrara marble consular road axes",
        "Archaeological Luna marble circular pedestal with palmette-acanthus collar & Lesbian kymation",
        "Marble column sheathed in three seamed gilt-bronze drums with cardinal engraved distance tablets",
        "Bell-flared gilt-bronze milestone cap & Orbis Terrarum finial",
        "Votive Mercury Viator bronze statuette, milestone cippi, moss cushions & trailing ivy",
      ],
      historicalSources: [
        "Cassius Dio, Historia Romana 54.8.4 (Augustus as curator viarum, 20 BCE)",
        "Pliny the Elder, Naturalis Historia 3.66; Tacitus, Historiae 1.27; Plutarch, Galba 24",
        "Platner-Ashby (1929), A Topographical Dictionary of Ancient Rome, pp. 342-343 (s.v. Milliarium Aureum)",
        "LTUR III, pp. 250-251, s.v. Miliarium Aureum (Z. Mari)",
        "Claridge, Rome: An Oxford Archaeological Guide (2nd ed., 2010), p. 85; Lanciani, FUR, pl. 29",
      ],
      districtTag: "Forum Romanum",
      audit: {
        passed: true,
        auditedBy: "critic-c01",
        vertexCount: 5887,
        triangleCount: 2743,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Eliminated Mercury Viator collision with the SE road-boundary cippus, moved moss cushions out from inside the octagonal base onto the exposed basalt ring, and started climbing ivy cleanly at pedY on the outer marble pedestal face.",
      },
    },
    build: buildMiliariumAureum,
  },
  {
    meta: {
      id: "monument:rome:a-temple-saturn",
      title: "Temple of Saturn",
      latinName: "Aedes Saturni (Aerarium Populi Romani)",
      category: "monument",
      culture: "roman",
      eraSpan: [-497, 1440],
      landmarkIds: ["a-temple-saturn"],
      dimensionsM: [40, 22.5, 22],
      materials: [
        "Luna Carrara marble",
        "Grey Mons Claudianus & rose Aswan Egyptian granite",
        "Travertine & Anio tufa podium ashlar",
        "6-swatch kiln terracotta roof tiles",
        "Aged & gilt bronze",
      ],
      tinyGladeDetails: [
        "High travertine-over-tufa podium housing the vaulted Aerarium Saturni state treasury & bronze acta tablets",
        "Hexastyle prostyle Ionic pronaos (6 grey Mons Claudianus + 2 rose Aswan reused granite shafts on marble plinths)",
        "Quoined marble cella with giallo antico dado, engaged Ionic pilasters & bronze-bossed cult doors",
        "4th-century spolia entablature (CIL VI 937) & 3-span sagging 6-swatch kiln terracotta gable roof with antefixes",
        "Gilded bronze pediment fastigium quadriga & Triton acroteria, Ara Saturni altar, moss cushions, ivy & cypress",
      ],
      historicalSources: [
        "Livy, Ab Urbe Condita 2.21.1-2 (497 BCE dedication); Suetonius, Augustus 29 (L. Munatius Plancus rebuild, 42 BCE)",
        "CIL VI 937 (SENATVS POPVLVSQVE ROMANVS INCENDIO CONSVMPTVM RESTITVIT); Macrobius, Saturnalia 1.8.1-5",
        "Platner-Ashby (1929), A Topographical Dictionary of Ancient Rome, pp. 463-465 (s.v. Saturnus, Aedes)",
        "LTUR IV, pp. 234-236, s.v. Saturnus, aedes (F. Coarelli); P. Pensabene, Tempio di Saturno (1984)",
        "Vitruvius, De Architectura 3.2-3.5; Claridge, Rome (2010), pp. 83-84; Lanciani, FUR, pl. 22 & 29",
      ],
      districtTag: "Forum Romanum",
      audit: {
        passed: true,
        auditedBy: "critic-c01",
        vertexCount: 13928,
        triangleCount: 6800,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Fixed Aerarium Saturni relieving vault orientation (turn = PI/2), cleared bronze acta tablets off the treasury window arcade, moved the buried rear cypress outside the stone podium plinth within bounds, and seated moss/ivy cleanly on exposed outer podium ledges.",
      },
    },
    build: buildTempleOfSaturn,
  },
];
