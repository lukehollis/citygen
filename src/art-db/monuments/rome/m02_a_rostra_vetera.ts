// Central Tiny Glade Art Database — Rome Monument Shard `m02`
// Bespoke, archaeologically grounded Tiny Glade 3D blueprints for the Comitium & West Forum Romanum complex:
// 1. `a-rostra-vetera`  — Rostra Vetera (Republican arcuate speakers' platform & Graecostasis, 338–44 BCE)
// 2. `a-rostra-augusti` — Rostra of Caesar and Augustus (curved hemicycle, Actian marble platform & Rostra Vandalica, 42 BCE+)
// 3. `a-lapis-niger`    — Lapis Niger & Archaic Shrine of the Comitium (Nero Antico pavement, U-altar, lions & cippus, c. 570 BCE+)
// 4. `a-volcanal`       — Volcanal (rock-cut sanctuary of Vulcan, Ara Volcani, Romulus' quadriga & Cocles statue, c. 600 BCE+)

import {
  TG_ROMAN_PALETTE,
  TG_SURF,
  TgCityKit,
} from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import {
  beginLifeTable,
  MeshBuilder,
  meshSolid,
  mix,
  shade,
  type Solid,
} from "@/worlds/cities/engine/solids";

type LocalPoint = [number, number];

interface RostraAuditParts {
  platform: Solid[];
  core: Solid[];
  curved: Solid[];
  contacts: { label: string; part: Solid; support: Solid }[];
}

function addLocalPrism(
  k: TgCityKit,
  points: LocalPoint[],
  y: number,
  h: number,
  c: string,
  surf: Solid["surf"],
  top?: Solid["top"]
): Solid {
  return k.push({
    t: "ext",
    pts: points.map(([u, v]) => k.at(u, v)),
    y,
    h,
    c,
    surf,
    top,
  });
}

function collectContact(
  parts: RostraAuditParts | undefined,
  label: string,
  part: Solid,
  support: Solid
): void {
  parts?.contacts.push({ label, part, support });
}

/**
 * Adds alternating long-and-short stone corner quoins (`detail: true`) scaled cleanly to any podium,
 * bastion, or shrine orthostate height (including low 1.0–3.0 m Comitium platforms).
 */
function addCornerQuoins(
  k: TgCityKit,
  u: number,
  v: number,
  y: number,
  w: number,
  d: number,
  h: number,
  quoinColor: string,
  courseH = 0.36,
  turn = 0
): void {
  if (h < 0.72 || w < 0.9 || d < 0.9) return;
  const safeCourseH = Math.max(0.24, courseH);
  const nCourses = Math.max(2, Math.min(16, Math.floor((h - 0.12) / safeCourseH)));
  const actualH = (h - 0.12) / Math.max(1, nCourses);
  const ct = Math.cos(turn);
  const st = Math.sin(turn);
  const longSpan = Math.min(0.46, Math.min(w, d) * 0.24);
  const shortSpan = Math.min(0.28, Math.min(w, d) * 0.16);

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (let i = 0; i < nCourses; i++) {
        const longAlongU = i % 2 === 0;
        const qw = longAlongU ? longSpan : shortSpan;
        const qd = longAlongU ? shortSpan : longSpan;
        const lx = sx * (w / 2 - qw / 2 + 0.035);
        const lz = sz * (d / 2 - qd / 2 + 0.035);
        const tint = shade(quoinColor, 0.94 + ((i * 5 + sx + sz + 4) % 5) * 0.025);
        k.box(
          u + lx * ct - lz * st,
          v + lx * st + lz * ct,
          y + 0.06 + i * actualH,
          qw,
          qd,
          Math.max(0.12, actualH - 0.035),
          tint,
          TG_SURF.travertineAshlar,
          undefined,
          turn,
          true
        );
      }
    }
  }
}

/**
 * Sculpts a three-pronged Hellenistic / Republican bronze warship ram (*rostrum* of the Athlit & Egadi type,
 * as depicted on the 45 BCE denarius of M. Lollius Palikanus, RRC 473/1, and Hadrianic Forum reliefs).
 * Projects outward along `normalAngle` in the `(u, v)` plane from `(wallU, wallV)` at `mountY`.
 */
function sculptNavalRostrum(
  k: TgCityKit,
  wallU: number,
  wallV: number,
  mountY: number,
  normalAngle: number,
  scale = 1.0,
  bronzeColor: string = TG_ROMAN_PALETTE.agedBronze,
  bossStoneColor: string = TG_ROMAN_PALETTE.peperino
): void {
  const s = Math.max(0.45, scale);
  const nx = Math.cos(normalAngle);
  const nz = Math.sin(normalAngle);
  const atOut = (distOut: number): [number, number] => [
    wallU + nx * distOut,
    wallV + nz * distOut,
  ];

  // Carved stone mounting boss mortised into the podium ashlar
  const [bu, bv] = atOut(0.08 * s);
  k.box(
    bu,
    bv,
    mountY - 0.24 * s,
    0.18 * s,
    0.42 * s,
    0.48 * s,
    shade(bossStoneColor, 0.94),
    TG_SURF.travertineAshlar,
    undefined,
    normalAngle,
    true
  );

  // Bronze hull-collar flange with verdigris under-shadow
  const [fu, fv] = atOut(0.19 * s);
  k.box(
    fu,
    fv,
    mountY - 0.19 * s,
    0.12 * s,
    0.36 * s,
    0.38 * s,
    mix(bronzeColor, TG_ROMAN_PALETTE.verdigris, 0.22),
    TG_SURF.metalDome,
    undefined,
    normalAngle,
    true
  );

  // Tapered bronze ramming trunk (embolon casing)
  const [tu, tv] = atOut(0.44 * s);
  k.frustum(
    tu,
    tv,
    mountY - 0.15 * s,
    0.42 * s,
    0.32 * s,
    0.3 * s,
    0.22 * s,
    0.18 * s,
    bronzeColor,
    TG_SURF.metalDome,
    normalAngle
  );

  // Swept-upward proembolion / prow cutwater horn
  const [hu, hv] = atOut(0.32 * s);
  k.frustum(
    hu,
    hv,
    mountY + 0.13 * s,
    0.22 * s,
    0.16 * s,
    0.24 * s,
    0.1 * s,
    0.09 * s,
    shade(bronzeColor, 1.06),
    TG_SURF.metalDome,
    normalAngle,
    true
  );

  // Signature triple horizontal cutting fins (tridens) at the ram head
  const [ru, rv] = atOut(0.68 * s);
  for (const bladeIdx of [-1, 0, 1]) {
    k.box(
      ru,
      rv,
      mountY - 0.025 * s + bladeIdx * 0.075 * s,
      0.24 * s,
      0.27 * s,
      0.042 * s,
      shade(bronzeColor, bladeIdx === 0 ? 1.12 : 1.04),
      TG_SURF.metalDome,
      undefined,
      normalAngle,
      true
    );
  }
}

// ============================================================================
// 1. ROSTRA VETERA — Republican Speakers' Platform & Graecostasis (-338..-44)
// ============================================================================

function buildRostraVetera(ctx: MonumentBuildCtx, auditParts?: RostraAuditParts): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;

  const spanU = Math.max(10, L);
  const spanV = Math.max(6, W);
  const podH = Math.max(2.2, Math.min(4.8, H || 3.0));

  const tufa = mix(ctx.stone, TG_ROMAN_PALETTE.anisTufa, 0.65);
  const tufaDark = mix(tufa, TG_ROMAN_PALETTE.peperino, 0.45);
  const peperino = TG_ROMAN_PALETTE.peperino;
  const travertine = TG_ROMAN_PALETTE.travertineWarm;

  // 1. Grounded Grotta Oscura & Monteverde tufa stepped crepidoma apron (y..y + socleH)
  const socleH = podH * 0.16;
  k.box(
    0,
    0,
    y,
    spanU * 0.94,
    spanV * 0.88,
    socleH * 0.58,
    shade(tufaDark, 0.92),
    TG_SURF.rusticAshlar,
    TG_SURF.cobbleCourt
  );
  k.box(
    0,
    spanV * 0.02,
    y + socleH * 0.58,
    spanU * 0.98,
    spanV * 0.94,
    socleH * 0.42,
    tufaDark,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );

  // 2–3. Concave Comitium stairs and the arcuate tribunal share edges, never overlapping deck volumes.
  const dieY = y + socleH;
  const dieH = podH * 0.7;
  const corniceH = podH * 0.14;
  const deckY = y + podH;
  const centralSpanU = spanU * 0.4;
  const arcSagV = Math.min(spanV * 0.11, centralSpanU * 0.18);
  const nArcSegs = 5;
  const bodyDepth = Math.max(1.6, Math.min(spanV * 0.34, centralSpanU * 0.45));
  const deckDepth = bodyDepth + 0.24;
  const arcPoint = (t: number): LocalPoint => [
    t * centralSpanU,
    spanV * 0.06 + arcSagV * (1 - 4 * t * t),
  ];
  const arcOffset = (t: number, offset: number): LocalPoint => {
    const slope = (-8 * arcSagV * t) / centralSpanU;
    const length = Math.hypot(1, slope);
    const [u, v] = arcPoint(t);
    return [u - (slope / length) * offset, v + offset / length];
  };

  const stairSteps = 6;
  const arcRadius = (centralSpanU * centralSpanU) / Math.max(0.001, 8 * arcSagV);
  const stairRun = Math.min(
    (spanV * 0.34) / stairSteps,
    Math.max(0.12, (arcRadius - deckDepth * 0.5) * 0.12)
  );
  const stairRise = (deckY - dieY) / stairSteps;
  for (let sIdx = 0; sIdx < stairSteps; sIdx++) {
    const frontOffset = -deckDepth * 0.5 - (stairSteps - 1 - sIdx) * stairRun;
    for (let aIdx = 0; aIdx < nArcSegs; aIdx++) {
      const t0 = aIdx / nArcSegs - 0.5;
      const t1 = (aIdx + 1) / nArcSegs - 0.5;
      const step = addLocalPrism(
        k,
        [
          arcOffset(t0, frontOffset),
          arcOffset(t1, frontOffset),
          arcOffset(t1, frontOffset - stairRun),
          arcOffset(t0, frontOffset - stairRun),
        ],
        dieY,
        stairRise * (sIdx + 1),
        shade(peperino, 0.95 + sIdx * 0.015),
        TG_SURF.travertineAshlar,
        TG_SURF.marblePaving
      );
      auditParts?.curved.push(step);
    }
  }

  const ramScale = Math.min(1.0, Math.max(0.58, spanV / 10));
  for (let aIdx = 0; aIdx < nArcSegs; aIdx++) {
    const t0 = aIdx / nArcSegs - 0.5;
    const t1 = (aIdx + 1) / nArcSegs - 0.5;
    const u0 = t0 * centralSpanU;
    const u1 = t1 * centralSpanU;
    const v0 = spanV * 0.06 + arcSagV * (1 - 4 * t0 * t0);
    const v1 = spanV * 0.06 + arcSagV * (1 - 4 * t1 * t1);
    const uMid = (u0 + u1) * 0.5;
    const vMid = (v0 + v1) * 0.5;
    const segLen = Math.hypot(u1 - u0, v1 - v0);
    const turn = Math.atan2(v1 - v0, u1 - u0);

    const core = addLocalPrism(
      k,
      [
        arcOffset(t0, -bodyDepth * 0.41),
        arcOffset(t1, -bodyDepth * 0.41),
        arcOffset(t1, bodyDepth * 0.23),
        arcOffset(t0, bodyDepth * 0.23),
      ],
      dieY,
      dieH,
      shade(tufa, 0.92),
      TG_SURF.grandAshlar
    );
    auditParts?.core.push(core);

    const archW = Math.max(0.45, Math.min(segLen * 0.54, (dieH - 0.7) * 1.1));
    const archSpring = Math.max(0.3, Math.min(dieH * 0.44, dieH - archW * 0.5 - 0.38));
    if (dieH >= archW * 0.5 + 0.68 && segLen >= archW * 1.22) {
      const fOff = bodyDepth * 0.36;
      k.arcade(
        uMid - Math.sin(turn) * fOff,
        vMid + Math.cos(turn) * fOff,
        dieY,
        segLen * 0.985,
        Math.max(0.42, bodyDepth * 0.26),
        dieH,
        1,
        archW,
        archSpring,
        tufa,
        turn,
        TG_SURF.travertineAshlar
      );
    }

    const coping = addLocalPrism(
      k,
      [
        arcOffset(t0, -deckDepth * 0.5),
        arcOffset(t1, -deckDepth * 0.5),
        arcOffset(t1, deckDepth * 0.5),
        arcOffset(t0, deckDepth * 0.5),
      ],
      dieY + dieH,
      corniceH,
      mix(peperino, travertine, 0.38),
      TG_SURF.travertineAshlar,
      TG_SURF.marblePaving
    );
    auditParts?.platform.push(coping);
  }

  // Six captured Antiate bronze warship rams (338 BCE) mounted on the 6 pier joints along the convex +v face
  for (let pIdx = 0; pIdx <= nArcSegs; pIdx++) {
    const t = pIdx / nArcSegs - 0.5;
    const [pu, pv] = arcOffset(t, bodyDepth * 0.49);
    const tangentSlope = (-8 * arcSagV * t) / centralSpanU;
    const normalAng = Math.atan2(1, -tangentSlope);
    const nx = Math.cos(normalAng);
    const nz = Math.sin(normalAng);

    // The pier and ram share the same local normal, so the bronze boss is mortised into stone.
    k.box(
      pu - nx * 0.12,
      pv - nz * 0.12,
      dieY,
      0.46,
      0.38,
      dieH,
      peperino,
      TG_SURF.travertineAshlar,
      undefined,
      normalAng - Math.PI / 2,
      true
    );

    const ramBronze =
      pIdx % 2 === 0
        ? TG_ROMAN_PALETTE.agedBronze
        : mix(TG_ROMAN_PALETTE.giltBronze, TG_ROMAN_PALETTE.agedBronze, 0.38);
    sculptNavalRostrum(
      k,
      pu + nx * 0.07,
      pv + nz * 0.07,
      dieY + dieH * 0.52,
      normalAng,
      ramScale,
      ramBronze,
      peperino
    );
  }

  // 4. Twin Quoined Flank Bastions: West Graecostasis (-u) & East Columna Maenia Pier (+u)
  const wingW = spanU * 0.19;
  const wingD = spanV * 0.56;
  for (const side of [-1, 1] as const) {
    const wu = side * (spanU * 0.37);
    const wv = -spanV * 0.02;
    const wing = k.box(wu, wv, dieY, wingW, wingD, dieH, tufa, TG_SURF.grandAshlar);
    auditParts?.platform.push(wing);
    addCornerQuoins(k, wu, wv, dieY, wingW, wingD, dieH, peperino, 0.36);
    const wingCoping = k.box(
      wu,
      wv,
      dieY + dieH,
      wingW + 0.12,
      wingD + 0.12,
      corniceH,
      mix(peperino, travertine, 0.42),
      TG_SURF.travertineAshlar,
      TG_SURF.marblePaving
    );
    auditParts?.platform.push(wingCoping);
  }

  // 5. West Wing (-u): Raised Graecostasis & Cn. Flavius' Aedicula Concordiae Pavilion (Varro LL 5.155; Pliny NH 33.19)
  const graecoU = -spanU * 0.37;
  const graecoV = -spanV * 0.04;
  const graecoStepH = 0.24;
  const pavW = Math.max(2.2, wingW * 0.84);
  const pavD = Math.max(2.2, wingD * 0.72);
  const graecoStep = k.box(
    graecoU,
    graecoV,
    deckY,
    pavW + 0.24,
    pavD + 0.24,
    graecoStepH,
    travertine,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );
  // Rear dwarf parapet & ambassadors' bench
  const pavBaseY = deckY + graecoStepH;
  k.box(
    graecoU,
    graecoV - pavD * 0.36,
    pavBaseY,
    pavW * 0.9,
    0.34,
    0.88,
    tufa,
    TG_SURF.travertineAshlar
  );
  k.box(
    graecoU,
    graecoV - pavD * 0.16,
    pavBaseY,
    pavW * 0.76,
    0.44,
    0.44,
    peperino,
    TG_SURF.travertineAshlar,
    undefined,
    0,
    true
  );
  // Four Tuscan columns carry one continuous terracotta gable without overlapping roof shells.
  const pavColH = Math.max(1.55, podH * 0.58);
  const pavColR = Math.min(0.18, pavW * 0.055);
  for (const cu of [-1, 1]) {
    for (const cv of [-1, 1]) {
      const column = k.col(
        graecoU + cu * (pavW * 0.4),
        graecoV + cv * (pavD * 0.38),
        pavBaseY,
        pavColR,
        pavColH,
        "tuscan",
        travertine,
        TG_ROMAN_PALETTE.pompeianRed
      );
      collectContact(auditParts, `Graecostasis column ${cu}/${cv}`, column, graecoStep);
    }
  }
  const eaveY = pavBaseY + pavColH;
  k.box(
    graecoU,
    graecoV,
    eaveY,
    pavW + 0.12,
    pavD + 0.12,
    0.22,
    peperino,
    TG_SURF.travertineAshlar
  );
  const pavOverhang = Math.min(0.24, spanU * 0.012);
  k.gable(
    graecoU,
    graecoV,
    eaveY + 0.22,
    pavW + pavOverhang * 2,
    pavD + pavOverhang * 2,
    Math.max(0.62, pavD * 0.26),
    TG_ROMAN_PALETTE.kilnTiles[2],
    TG_SURF.terracottaRoof,
    tufa
  );

  // 6. East Wing (+u): Columna Maenia (338 BCE) & Bronze Twelve Tables Plaques (Pliny NH 34.20)
  const maeniaU = spanU * 0.37;
  const maeniaV = -spanV * 0.04;
  const pedW = Math.min(1.5, wingW * 0.48);
  const pedH = Math.max(0.68, podH * 0.26);
  const maeniaPedestal = k.box(
    maeniaU,
    maeniaV,
    deckY,
    pedW,
    pedW,
    pedH,
    travertine,
    TG_SURF.grandAshlar
  );
  // Bronze tablets of the Lex Duodecim Tabularum affixed to the front of the pier pedestal
  for (const tabSide of [-1, 1]) {
    k.box(
      maeniaU + tabSide * (pedW * 0.23),
      maeniaV + pedW * 0.51,
      deckY + pedH * 0.16,
      pedW * 0.36,
      0.06,
      pedH * 0.68,
      TG_ROMAN_PALETTE.agedBronze,
      TG_SURF.metalDome,
      undefined,
      0,
      true
    );
  }
  const maeniaColH = Math.max(2.6, podH * 1.05);
  const maeniaColumn = k.col(
    maeniaU,
    maeniaV,
    deckY + pedH,
    Math.min(0.28, pedW * 0.19),
    maeniaColH,
    "tuscan",
    travertine
  );
  collectContact(auditParts, "Columna Maenia", maeniaColumn, maeniaPedestal);
  k.statue(
    maeniaU,
    maeniaV,
    deckY + pedH + maeniaColH,
    Math.min(1.55, podH * 0.52),
    TG_ROMAN_PALETTE.giltBronze,
    false,
    false
  );

  // 7. Speaker's Suggestus Furniture: Tribunician Subsellium Bench, Pulpitum Lectern & Plutei Balustrades
  // Tribunician oak bench (subsellium on Palikanus' coin)
  k.box(
    0,
    spanV * 0.01,
    deckY,
    centralSpanU * 0.32,
    0.52,
    0.46,
    TG_ROMAN_PALETTE.agedOak,
    TG_SURF.timberGrain,
    undefined,
    0,
    true
  );
  // Forward orator's pulpitum at the apex of the curve
  k.box(
    0,
    spanV * 0.06 + arcSagV + spanV * 0.07,
    deckY,
    1.15,
    0.62,
    0.96,
    peperino,
    TG_SURF.travertineAshlar,
    TG_SURF.timberGrain,
    0,
    true
  );
  // Lateral pierced stone-and-timber plutei flanking the open orator's bay
  for (const bSide of [-1, 1]) {
    const bu = bSide * (centralSpanU * 0.32);
    const bv = spanV * 0.06 + arcSagV * 0.58 + spanV * 0.11;
    k.box(
      bu,
      bv,
      deckY,
      centralSpanU * 0.24,
      0.22,
      0.86,
      travertine,
      TG_SURF.travertineAshlar,
      undefined,
      -bSide * 0.12
    );
  }

  // Statues of the Three Sibyls (Tria Fata) & Furius Camillus along the Comitium-side piers (Pliny NH 34.22–24)
  const sibylH = Math.min(1.65, podH * 0.55);
  const sibylSpacing = Math.max(centralSpanU * 0.18, sibylH * 0.6);
  for (const [factor, bronze] of [
    [-2, TG_ROMAN_PALETTE.agedBronze],
    [-1, TG_ROMAN_PALETTE.giltBronze],
    [1.22, TG_ROMAN_PALETTE.agedBronze],
  ] as const) {
    k.statue(
      factor * sibylSpacing,
      spanV * 0.06 + arcSagV - bodyDepth * 0.25,
      deckY,
      sibylH,
      bronze,
      false,
      true
    );
  }

  // 8. Cozy Tiny Glade Moss Cushions & Climbing Hedera Ivy on Ancient Tufa Flanks
  k.mossCushions(-spanU * 0.36, spanV * 0.24, y + socleH + 0.04, 1.4, 0.7, 4, 0.34);
  k.mossCushions(spanU * 0.36, spanV * 0.24, y + socleH + 0.04, 1.4, 0.7, 4, 0.34);
  k.mossCushions(0, -spanV * 0.36, dieY + 0.26, spanU * 0.3, 0.5, 4, 0.3);
  const flankIvyInset = Math.max(0, spanU * 0.37 + wingW * 0.5 + 0.76 - spanU * 0.5);
  k.climbingIvy(
    -spanU * 0.37 - wingW * 0.5 + flankIvyInset,
    -spanV * 0.02,
    y + socleH,
    dieH * 0.88,
    Math.PI
  );
  k.climbingIvy(
    spanU * 0.37 + wingW * 0.5 - flankIvyInset,
    spanV * 0.04,
    y + socleH,
    dieH * 0.82,
    0
  );

  return k.out;
}

// ============================================================================
// 2. ROSTRA OF CAESAR AND AUGUSTUS — Imperial Forum Platform (-42..2100)
// ============================================================================

function buildRostraAugusti(ctx: MonumentBuildCtx, auditParts?: RostraAuditParts): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;

  const spanU = Math.max(12, L);
  const spanV = Math.max(8, W);
  const podH = Math.max(2.6, Math.min(5.4, H || 3.5));

  // In Mused `/rome` (`ctx.lm.footprint` defined), `p.rot` aligns `u` along the 24m NNW-SSE front wall
  // so `-v` faces ENE into the Forum Romanum and `+v` faces WSW toward the Capitoline hemicycle.
  // In standalone `/art-db` preview (`ctx.lm` undefined, `p.rot = 0`), `+v` faces the viewer camera.
  const fv = ctx.lm?.footprint ? -1 : 1;

  const carrara = TG_ROMAN_PALETTE.carraraMarble;
  const portaSanta = "#b87a6c";
  const africano = "#5b5350";
  const giallo = TG_ROMAN_PALETTE.gialloAntico;
  const brick = TG_ROMAN_PALETTE.opusBrick;
  const tufaCore = TG_ROMAN_PALETTE.anisTufa;
  const travertine = TG_ROMAN_PALETTE.travertine;

  // Layout along `u`: main Augustan platform shifted slightly +u to accommodate the 470 CE Rostra Vandalica on -u
  const vandalW = spanU * 0.12;
  const mainW = spanU * 0.8;
  const mainU = vandalW * 0.45;
  const rectD = spanV * 0.48;
  const rectV = fv * (spanV * 0.14);
  const frontWallV = rectV + fv * (rectD * 0.5);
  const normalToForum = fv > 0 ? Math.PI / 2 : -Math.PI / 2;

  const plinthH = podH * 0.17;
  const dieH = podH * 0.69;
  const corniceH = podH * 0.14;
  const deckY = y + podH;

  // 1. Grounded Travertine & Carrara Marble Base Plinth (y..y + plinthH)
  k.box(
    0,
    fv * (spanV * 0.03),
    y,
    spanU * 0.95,
    spanV * 0.86,
    plinthH * 0.56,
    shade(travertine, 0.95),
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );
  const upperPlinth = k.box(
    mainU,
    rectV,
    y + plinthH * 0.56,
    mainW,
    rectD,
    plinthH * 0.44,
    carrara,
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving
  );
  auditParts?.platform.push(upperPlinth);

  // 2. Caesar's curved hemicycle begins at the podium's rear edge and rises away from it (44–42 BCE).
  const hemiCenterV = rectV - fv * (rectD * 0.5 + 0.03);
  const hemiRx = mainW * 0.46;
  const hemiRz = Math.max(1.8, spanV * 0.31);
  const a0 = fv > 0 ? Math.PI : 0;
  const a1 = fv > 0 ? Math.PI * 2 : Math.PI;
  const nHemiSteps = 6;
  const hemiSegments = 28;
  const stepBaseY = y + plinthH * 0.56;
  const stepRise = (deckY - stepBaseY) / nHemiSteps;
  const tread = Math.min(0.56, hemiRx * 0.075, hemiRz * 0.11);
  const ringThickness = tread * 0.9;

  for (let i = 0; i < nHemiSteps; i++) {
    const ring = k.ring(
      mainU,
      hemiCenterV,
      stepBaseY,
      hemiRx - i * tread,
      hemiRz - i * tread,
      ringThickness,
      stepRise * (i + 1),
      i === nHemiSteps - 1 ? portaSanta : shade(travertine, 0.96 + i * 0.012),
      {
        a0,
        a1,
        seg: hemiSegments,
        surf: TG_SURF.travertineAshlar,
        top: TG_SURF.marblePaving,
      }
    );
    auditParts?.curved.push(ring);
  }

  // The solid core follows the inner half-ellipse of the highest step, with a narrow masonry joint.
  const topOuterRx = hemiRx - (nHemiSteps - 1) * tread;
  const topOuterRz = hemiRz - (nHemiSteps - 1) * tread;
  const coreRx = topOuterRx - ringThickness - 0.025;
  const coreRz = topOuterRz - ringThickness - 0.025;
  const corePoints: LocalPoint[] = [];
  for (let i = 0; i <= hemiSegments / 2; i++) {
    const angle = a0 + ((a1 - a0) * i) / (hemiSegments / 2);
    corePoints.push([
      mainU + Math.cos(angle) * coreRx,
      hemiCenterV + Math.sin(angle) * coreRz,
    ]);
  }
  const hemiCore = addLocalPrism(
    k,
    corePoints,
    stepBaseY,
    deckY - stepBaseY,
    shade(portaSanta, 0.96),
    TG_SURF.grandAshlar,
    TG_SURF.opusSectileSquare
  );
  auditParts?.core.push(hemiCore);

  // 3. Augustus' Rectangular Marble-Revetted Podium over Brick & Tufa Vaulted Substructure
  // The rear core and forward marble revetment meet at one vertical joint instead of sharing a volume.
  const coreD = rectD * 0.7 - 0.02;
  const facingD = rectD - coreD - 0.02;
  const podiumCore = k.box(
    mainU,
    rectV - fv * ((rectD - coreD) * 0.5),
    y + plinthH,
    mainW - 0.16,
    coreD,
    dieH,
    mix(brick, tufaCore, 0.35),
    TG_SURF.opusTestaceum
  );
  const facing = k.box(
    mainU,
    frontWallV - fv * (facingD * 0.5),
    y + plinthH,
    mainW,
    facingD,
    dieH,
    carrara,
    TG_SURF.grandAshlar
  );
  auditParts?.platform.push(podiumCore, facing);
  // South (+u) flank arched brick substructure bay revealing the internal pier arcade
  const flankBayD = Math.max(1.8, rectD * 0.62);
  const flankAw = Math.max(0.45, Math.min(flankBayD * 0.34, (dieH - 0.72) * 1.05));
  const flankAh = Math.max(0.28, Math.min(dieH * 0.42, dieH - flankAw * 0.5 - 0.38));
  if (dieH >= flankAw * 0.5 + 0.68 && flankBayD >= flankAw * 2.45) {
    k.arcade(
      mainU + mainW * 0.5 - 0.14,
      rectV,
      y + plinthH,
      flankBayD,
      0.34,
      dieH * 0.94,
      2,
      flankAw,
      flankAh,
      brick,
      Math.PI / 2,
      TG_SURF.opusTestaceum
    );
  }
  addCornerQuoins(k, mainU, rectV, y + plinthH, mainW, rectD, dieH, travertine, 0.4);

  // Polychrome Porta Santa & Africano marble vertical pilaster strips dividing the Forum facade
  const nBays = Math.max(6, Math.min(10, Math.round(mainW / 2.3)));
  const pilasterV = frontWallV + fv * 0.06;
  for (let pIdx = 0; pIdx <= nBays; pIdx++) {
    const pu = mainU - mainW * 0.46 + (pIdx / Math.max(1, nBays)) * (mainW * 0.92);
    k.box(
      pu,
      pilasterV,
      y + plinthH + 0.06,
      0.24,
      0.16,
      dieH - 0.12,
      pIdx % 2 === 0 ? portaSanta : africano,
      TG_SURF.grandAshlar,
      undefined,
      0,
      true
    );
  }

  // Heavy dentillated Luna marble architrave & crowning cornice + opus sectile speaker's floor
  const architrave = k.box(
    mainU,
    rectV + fv * 0.14,
    y + plinthH + dieH,
    mainW + 0.28,
    rectD + 0.28,
    corniceH * 0.45,
    shade(carrara, 0.96),
    TG_SURF.grandAshlar
  );
  const deckSlab = k.box(
    mainU,
    rectV + fv * 0.32,
    y + plinthH + dieH + corniceH * 0.45,
    mainW + 0.64,
    rectD + 0.64,
    corniceH * 0.55,
    shade(carrara, 1.03),
    TG_SURF.grandAshlar,
    TG_SURF.opusSectileSquare
  );
  auditParts?.platform.push(architrave, deckSlab);

  // 4. Two Staggered Tiers of Actian Bronze Warship Rams (31–29 BCE) on the Forum Facade
  const ramScale = Math.min(0.96, Math.max(0.55, (spanV * 0.09) / 0.85));
  for (let i = 0; i < nBays; i++) {
    const bayMidU =
      mainU - mainW * 0.46 + ((i + 0.5) / Math.max(1, nBays)) * (mainW * 0.92);
    // Lower tier: heavy trireme rams
    sculptNavalRostrum(
      k,
      bayMidU,
      frontWallV,
      y + plinthH + dieH * 0.34,
      normalToForum,
      ramScale,
      TG_ROMAN_PALETTE.agedBronze,
      portaSanta
    );
    // Upper staggered tier: gilt-bronze Actian liburnian prows
    if (i < nBays - 1) {
      const upperU =
        mainU - mainW * 0.46 + ((i + 1) / Math.max(1, nBays)) * (mainW * 0.92);
      sculptNavalRostrum(
        k,
        upperU,
        pilasterV + fv * 0.08,
        y + plinthH + dieH * 0.68,
        normalToForum,
        ramScale * 0.82,
        TG_ROMAN_PALETTE.giltBronze,
        carrara
      );
    }
  }

  // 5. Rostra Vandalica Northern Brick Extension (-u flank, AD 470, Ulpius Junius Valentinus)
  const vandU = mainU - mainW * 0.5 - vandalW * 0.5;
  const vandD = rectD * 0.86;
  const vandV = rectV + fv * (rectD * 0.05);
  const vandH = (dieH + corniceH) * 0.93;
  const vandalBody = k.box(
    vandU,
    vandV,
    y + plinthH * 0.56,
    vandalW,
    vandD,
    vandH * 0.84,
    brick,
    TG_SURF.opusTestaceum,
    TG_SURF.brickHerringbone
  );
  addCornerQuoins(k, vandU, vandV, y + plinthH * 0.56, vandalW, vandD, vandH * 0.84, travertine, 0.36);
  // The epistyle starts at the brick body's top; its coping no longer occupies the upper wall volume.
  const vandalCap = k.box(
    vandU,
    vandV,
    y + plinthH * 0.56 + vandH * 0.84,
    vandalW + 0.24,
    vandD + 0.24,
    vandH * 0.16,
    travertine,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );
  auditParts?.platform.push(vandalBody, vandalCap);
  for (const rOff of [-0.24, 0.24]) {
    sculptNavalRostrum(
      k,
      vandU + rOff * vandalW,
      vandV + fv * (vandD * 0.5),
      y + plinthH * 0.56 + vandH * 0.48,
      normalToForum,
      ramScale * 0.76,
      TG_ROMAN_PALETTE.agedBronze,
      brick
    );
  }

  // 6. Sculpted Marble Plutei (Anaglypha Traiani), Imperial Suggestus & Barrel-Vaulted Herald's Scrinium
  const pluteiH = Math.min(1.42, podH * 0.4);
  for (const side of [-1, 1] as const) {
    const pu = mainU + side * (mainW * 0.45);
    // Lateral sculpted relief screen (Suovetaurilia & burning of debt tabulae)
    k.box(pu, rectV, deckY, 0.28, rectD * 0.78, pluteiH, carrara, TG_SURF.grandAshlar);
    k.box(
      pu - side * 0.15,
      rectV,
      deckY + pluteiH * 0.16,
      0.06,
      rectD * 0.66,
      pluteiH * 0.64,
      shade(carrara, 0.92),
      undefined,
      undefined,
      0,
      true
    );
    k.box(
      pu,
      rectV,
      deckY + pluteiH,
      0.4,
      rectD * 0.82,
      0.14,
      shade(carrara, 1.04)
    );
    // Front return balustrade leaving wide central imperial speaking opening
    const retW = mainW * 0.28;
    const retU = mainU + side * (mainW * 0.45 - retW * 0.5);
    const retV = frontWallV - fv * 0.22;
    k.box(retU, retV, deckY, retW, 0.26, pluteiH * 0.82, carrara, TG_SURF.grandAshlar);
    k.box(retU, retV, deckY + pluteiH * 0.82, retW + 0.1, 0.36, 0.12, shade(carrara, 1.04));
  }

  // Central marble & gilt-bronze imperial lectern (suggestus)
  k.box(
    mainU,
    frontWallV - fv * 0.42,
    deckY,
    1.55,
    0.72,
    1.04,
    portaSanta,
    TG_SURF.grandAshlar,
    TG_SURF.marblePaving,
    0,
    true
  );

  // The booth's complete wall footprint sits on the solid rear core, not across a stair opening.
  const scrinU = mainU;
  const scrinV = hemiCenterV - fv * (coreRz * 0.5);
  const scrinW = Math.max(1.8, mainW * 0.12);
  const scrinD = Math.max(0.65, Math.min(1.9, coreRz * 0.72));
  const scrinWallH = Math.max(1.4, podH * 0.44);
  const scrinium = k.box(
    scrinU,
    scrinV,
    deckY,
    scrinW,
    scrinD,
    scrinWallH,
    carrara,
    TG_SURF.grandAshlar
  );
  collectContact(auditParts, "Herald's scrinium", scrinium, hemiCore);
  k.vault(
    scrinU,
    scrinV,
    deckY + scrinWallH,
    scrinW + 0.24,
    scrinD + 0.24,
    Math.max(0.52, scrinD * 0.28),
    TG_ROMAN_PALETTE.leadDome,
    0,
    TG_SURF.metalDome,
    10
  );

  // 7. Five Corinthian Honorific Columns & Gilt-Bronze Statuary (per Arch of Constantine Oratio Frieze, AD 315)
  const nCols = 5;
  const colSpan = mainW * 0.68;
  const colV = rectV - fv * (rectD * 0.06);
  const colPedH = Math.max(0.65, podH * 0.22);
  const colH = Math.max(3.4, podH * 1.18);
  const shaftPalette = [giallo, TG_ROMAN_PALETTE.porphyry, carrara, TG_ROMAN_PALETTE.porphyry, giallo];

  for (let cIdx = 0; cIdx < nCols; cIdx++) {
    const cu = mainU - colSpan * 0.5 + (cIdx / Math.max(1, nCols - 1)) * colSpan;
    const pedestal = k.box(
      cu,
      colV,
      deckY,
      0.88,
      0.88,
      colPedH,
      carrara,
      TG_SURF.grandAshlar,
      undefined,
      -ctx.p.rot
    );
    const column = k.col(
      cu,
      colV,
      deckY + colPedH,
      0.26,
      colH,
      "corinthian",
      shaftPalette[cIdx % shaftPalette.length]
    );
    collectContact(auditParts, `Honorific column ${cIdx + 1}`, column, pedestal);
    k.statue(
      cu,
      colV,
      deckY + colPedH + colH,
      Math.min(1.85, podH * 0.54),
      cIdx === 2 ? TG_ROMAN_PALETTE.giltBronze : TG_ROMAN_PALETTE.agedBronze,
      false,
      false
    );
  }

  // Flank honorific equestrian/standing bronze monument near the front balustrade
  k.statue(
    mainU - mainW * 0.3,
    rectV + fv * (rectD * 0.16),
    deckY,
    Math.min(1.75, podH * 0.5),
    TG_ROMAN_PALETTE.giltBronze,
    false,
    true
  );

  // 8. Tiny Glade Bryophyte Moss Cushions & Climbing Hedera Ivy on Ancient Brick/Marble Seams
  k.mossCushions(vandU, vandV + fv * (vandD * 0.44), y + plinthH * 0.56 + 0.04, 1.3, 0.6, 4, 0.34);
  k.mossCushions(mainU + mainW * 0.38, frontWallV, y + plinthH * 0.56 + 0.04, 1.8, 0.6, 4, 0.32);
  k.mossCushions(mainU, hemiCenterV - fv * (hemiRz * 0.78), stepBaseY + 0.22, 2.2, 0.7, 5, 0.3);
  const vandalIvyInset = Math.max(0, Math.abs(vandU - vandalW * 0.5) + 0.76 - spanU * 0.5);
  const forumIvyInset = Math.max(0, mainU + mainW * 0.5 + 0.76 - spanU * 0.5);
  k.climbingIvy(
    vandU - vandalW * 0.5 + vandalIvyInset,
    vandV,
    y + plinthH * 0.56,
    vandH * 0.86,
    Math.PI
  );
  k.climbingIvy(
    mainU + mainW * 0.5 - forumIvyInset,
    rectV - fv * (rectD * 0.22),
    y + plinthH,
    dieH * 0.9,
    0
  );

  return k.out;
}

export interface RostraMeshAudit {
  id: "a-rostra-vetera" | "a-rostra-augusti";
  passed: boolean;
  vertexCount: number;
  triangleCount: number;
  bounds: { minU: number; maxU: number; minV: number; maxV: number };
  issues: string[];
}

type AuditPoint = [number, number, number];
type AuditTriangle = { points: [AuditPoint, AuditPoint, AuditPoint]; owner: number };

function footprintOf(solid: Solid): LocalPoint[] | null {
  if (solid.t === "ext") return solid.pts.map(([x, z]) => [x, z]);
  if (solid.t === "box" || solid.t === "arcade") {
    const c = Math.cos(solid.rot ?? 0);
    const s = Math.sin(solid.rot ?? 0);
    return ([
      [-solid.w / 2, -solid.d / 2],
      [solid.w / 2, -solid.d / 2],
      [solid.w / 2, solid.d / 2],
      [-solid.w / 2, solid.d / 2],
    ] as LocalPoint[]).map(([u, v]) => [
      solid.x + u * c - v * s,
      solid.z + u * s + v * c,
    ]);
  }
  if (solid.t === "column") {
    const r = solid.r * 1.35;
    return [
      [solid.x - r, solid.z - r],
      [solid.x + r, solid.z - r],
      [solid.x + r, solid.z + r],
      [solid.x - r, solid.z + r],
    ];
  }
  if (solid.t === "ring") {
    const a0 = solid.a0 ?? 0;
    const a1 = solid.a1 ?? Math.PI * 2;
    const n = Math.max(3, Math.round(((solid.seg ?? 40) * (a1 - a0)) / (Math.PI * 2)));
    const rot = solid.rot ?? 0;
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    const at = (angle: number, inset: number): LocalPoint => {
      const u = Math.cos(angle) * Math.max(0.1, solid.rx - inset);
      const v = Math.sin(angle) * Math.max(0.1, solid.rz - inset);
      return [solid.x + u * c - v * s, solid.z + u * s + v * c];
    };
    const outer: LocalPoint[] = [];
    const inner: LocalPoint[] = [];
    for (let i = 0; i <= n; i++) {
      const angle = a0 + ((a1 - a0) * i) / n;
      outer.push(at(angle, 0));
      inner.push(at(angle, solid.th));
    }
    return [...outer, ...inner.reverse()];
  }
  return null;
}

function cross2(a: LocalPoint, b: LocalPoint, c: LocalPoint): number {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

function pointInPolygon(point: LocalPoint, polygon: LocalPoint[], strict: boolean): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[j];
    const b = polygon[i];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const length = Math.hypot(dx, dz);
    const distance = length > 0 ? Math.abs(cross2(a, b, point)) / length : Infinity;
    if (
      distance <= 1e-7 &&
      point[0] >= Math.min(a[0], b[0]) - 1e-7 &&
      point[0] <= Math.max(a[0], b[0]) + 1e-7 &&
      point[1] >= Math.min(a[1], b[1]) - 1e-7 &&
      point[1] <= Math.max(a[1], b[1]) + 1e-7
    ) {
      return !strict;
    }
    if ((a[1] > point[1]) !== (b[1] > point[1])) {
      const x = a[0] + ((point[1] - a[1]) * dx) / (b[1] - a[1]);
      if (x > point[0]) inside = !inside;
    }
  }
  return inside;
}

function footprintsIntersect(a: LocalPoint[], b: LocalPoint[]): boolean {
  for (let i = 0; i < a.length; i++) {
    const a0 = a[i];
    const a1 = a[(i + 1) % a.length];
    for (let j = 0; j < b.length; j++) {
      const b0 = b[j];
      const b1 = b[(j + 1) % b.length];
      const aa = cross2(a0, a1, b0);
      const ab = cross2(a0, a1, b1);
      const ba = cross2(b0, b1, a0);
      const bb = cross2(b0, b1, a1);
      if (aa * ab < -1e-12 && ba * bb < -1e-12) return true;
    }
  }
  return (
    a.some((point) => pointInPolygon(point, b, true)) ||
    b.some((point) => pointInPolygon(point, a, true))
  );
}

function projected(point: AuditPoint, dropAxis: number): LocalPoint {
  return dropAxis === 0
    ? [point[1], point[2]]
    : dropAxis === 1
      ? [point[0], point[2]]
      : [point[0], point[1]];
}

function polygonArea(points: LocalPoint[]): number {
  let area = 0;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    area += points[j][0] * points[i][1] - points[i][0] * points[j][1];
  }
  return area / 2;
}

function triangleOverlapArea(a: AuditTriangle, b: AuditTriangle, dropAxis: number): number {
  let subject = a.points.map((point) => projected(point, dropAxis));
  const clip = b.points.map((point) => projected(point, dropAxis));
  if (polygonArea(clip) < 0) clip.reverse();
  for (let i = 0; i < clip.length && subject.length > 0; i++) {
    const edge0 = clip[i];
    const edge1 = clip[(i + 1) % clip.length];
    const input = subject;
    subject = [];
    for (let j = 0; j < input.length; j++) {
      const current = input[j];
      const next = input[(j + 1) % input.length];
      const currentD = cross2(edge0, edge1, current);
      const nextD = cross2(edge0, edge1, next);
      const currentInside = currentD >= -1e-9;
      const nextInside = nextD >= -1e-9;
      if (currentInside) subject.push(current);
      if (currentInside !== nextInside) {
        const t = currentD / (currentD - nextD);
        subject.push([
          current[0] + (next[0] - current[0]) * t,
          current[1] + (next[1] - current[1]) * t,
        ]);
      }
    }
  }
  return Math.abs(polygonArea(subject));
}

function coplanarDuplicates(triangles: AuditTriangle[]): { count: number; examples: string[] } {
  const groups = new Map<string, { triangles: AuditTriangle[]; dropAxis: number }>();
  for (const triangle of triangles) {
    const [a, b, c] = triangle.points;
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const length = Math.hypot(nx, ny, nz);
    if (length < 1e-9) continue;
    const normal = [nx / length, ny / length, nz / length];
    const distance = normal[0] * a[0] + normal[1] * a[1] + normal[2] * a[2];
    const key = [...normal, distance].map((value) => Math.round(value * 10000)).join("/");
    const dropAxis = normal.reduce(
      (best, value, index) => (Math.abs(value) > Math.abs(normal[best]) ? index : best),
      0
    );
    const group = groups.get(key);
    if (group) group.triangles.push(triangle);
    else groups.set(key, { triangles: [triangle], dropAxis });
  }

  let count = 0;
  const examples: string[] = [];
  for (const [plane, { triangles: group, dropAxis }] of groups) {
    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) {
        if (group[i].owner === group[j].owner) continue;
        const area = triangleOverlapArea(group[i], group[j], dropAxis);
        if (area > 1e-7) {
          count++;
          if (examples.length < 8) {
            examples.push(`solids ${group[i].owner}/${group[j].owner}, plane ${plane}, area ${area.toFixed(5)}`);
          }
        }
      }
    }
  }
  return { count, examples };
}

/** Meshes and audits the actual emitted geometry; no random sampling or renderer state is involved. */
export function auditRostraMesh(
  ctx: MonumentBuildCtx,
  id: "a-rostra-vetera" | "a-rostra-augusti"
): RostraMeshAudit {
  const parts: RostraAuditParts = { platform: [], core: [], curved: [], contacts: [] };
  const solids = id === "a-rostra-vetera"
    ? buildRostraVetera(ctx, parts)
    : buildRostraAugusti(ctx, parts);
  beginLifeTable();
  const builder = new MeshBuilder();
  const ranges: { first: number; end: number }[] = [];
  for (const solid of solids) {
    const first = builder.triangleCount;
    meshSolid(builder, solid);
    ranges.push({ first, end: builder.triangleCount });
  }
  const mesh = builder.build();
  const triangles: AuditTriangle[] = [];
  for (let owner = 0; owner < ranges.length; owner++) {
    for (let i = ranges[owner].first; i < ranges[owner].end; i++) {
      const pointAt = (corner: number): AuditPoint => {
        const index = mesh.indices[i * 3 + corner] * 3;
        return [mesh.positions[index], mesh.positions[index + 1], mesh.positions[index + 2]];
      };
      triangles.push({ points: [pointAt(0), pointAt(1), pointAt(2)], owner });
    }
  }
  const issues: string[] = [];
  const c = Math.cos(ctx.p.rot);
  const s = Math.sin(ctx.p.rot);
  const bounds = { minU: Infinity, maxU: -Infinity, minV: Infinity, maxV: -Infinity };
  let nonFinite = 0;
  for (let i = 0; i < mesh.positions.length; i += 3) {
    const x = mesh.positions[i];
    const height = mesh.positions[i + 1];
    const z = mesh.positions[i + 2];
    if (!Number.isFinite(x) || !Number.isFinite(height) || !Number.isFinite(z)) nonFinite++;
    const dx = x - ctx.p.c[0];
    const dz = z - ctx.p.c[1];
    const u = dx * c + dz * s;
    const v = -dx * s + dz * c;
    bounds.minU = Math.min(bounds.minU, u);
    bounds.maxU = Math.max(bounds.maxU, u);
    bounds.minV = Math.min(bounds.minV, v);
    bounds.maxV = Math.max(bounds.maxV, v);
  }
  if (nonFinite > 0) issues.push(`${nonFinite} non-finite mesh vertices`);
  if (
    bounds.minU < -ctx.p.L / 2 - 0.002 ||
    bounds.maxU > ctx.p.L / 2 + 0.002 ||
    bounds.minV < -ctx.p.W / 2 - 0.002 ||
    bounds.maxV > ctx.p.W / 2 + 0.002
  ) {
    issues.push(`vertices exceed the strict ${ctx.p.L} × ${ctx.p.W} m footprint`);
  }

  const duplicates = coplanarDuplicates(triangles);
  if (duplicates.count > 0) {
    issues.push(`${duplicates.count} overlapping same-facing coplanar triangle pairs: ${duplicates.examples.join("; ")}`);
  }

  for (const { label, part, support } of parts.contacts) {
    const supportTop = support.y + support.h;
    const supportFootprint = footprintOf(support);
    const partFootprint = footprintOf(part);
    if (
      Math.abs(part.y - supportTop) > 1e-6 ||
      !supportFootprint ||
      !partFootprint ||
      partFootprint.some((point) => !pointInPolygon(point, supportFootprint, false))
    ) {
      issues.push(
        `${label} lacks complete support contact (base ${part.y}, support top ${supportTop}, ` +
        `${partFootprint && supportFootprint ? partFootprint.filter((point) => !pointInPolygon(point, supportFootprint, false)).length : "unknown"} corners outside)`
      );
    }
  }

  let structuralIntersections = 0;
  const groups = [parts.platform, parts.core, parts.curved];
  for (let group = 0; group < groups.length; group++) {
    for (let other = group + 1; other < groups.length; other++) {
      for (const a of groups[group]) {
        for (const b of groups[other]) {
          if (Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) <= 1e-6) continue;
          const aFootprint = footprintOf(a);
          const bFootprint = footprintOf(b);
          if (aFootprint && bFootprint && footprintsIntersect(aFootprint, bFootprint)) {
            structuralIntersections++;
          }
        }
      }
    }
  }
  if (structuralIntersections > 0) {
    issues.push(`${structuralIntersections} platform/core/curved-masonry volume intersections`);
  }

  return {
    id,
    passed: issues.length === 0,
    vertexCount: mesh.positions.length / 3,
    triangleCount: mesh.indices.length / 3,
    bounds,
    issues,
  };
}

// ============================================================================
// 3. LAPIS NIGER & ARCHAIC SHRINE OF THE COMITIUM (-570..2100)
// ============================================================================

function buildLapisNiger(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;

  const spanU = Math.max(4.4, L);
  const spanV = Math.max(3.2, W);
  const shrineH = Math.max(1.7, Math.min(3.6, H || 2.0));

  const neroAntico = "#26282e";
  const neroVein = "#33363e";
  const carrara = TG_ROMAN_PALETTE.carraraMarble;
  const travertine = TG_ROMAN_PALETTE.travertine;
  const grottaTufa = TG_ROMAN_PALETTE.anisTufa;
  const peperino = TG_ROMAN_PALETTE.peperino;

  // 1. Stepped Travertine & Grotta Oscura Tufa Sacred Precinct Curb (y..y + sillTop)
  const baseH = shrineH * 0.09;
  const sillH = shrineH * 0.08;
  const floorY = y + baseH + sillH;

  k.box(
    0,
    0,
    y,
    spanU * 0.94,
    spanV * 0.92,
    baseH,
    shade(travertine, 0.94),
    TG_SURF.travertineAshlar,
    TG_SURF.cobbleCourt
  );
  k.box(
    -spanU * 0.03,
    0,
    y + baseH,
    spanU * 0.86,
    spanV * 0.84,
    sillH,
    peperino,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );
  // Front Comitium ritual threshold step (+u)
  k.box(
    spanU * 0.42,
    0,
    y,
    spanU * 0.1,
    spanV * 0.48,
    baseH + sillH * 0.65,
    travertine,
    TG_SURF.travertineAshlar,
    TG_SURF.marblePaving
  );

  // 2. Gleaming Polished Black Marble Pavement — The Lapis Niger (Festus p. 177L; Boni 1899)
  const blackU = spanU * 0.12;
  const blackW = spanU * 0.46;
  const blackD = spanV * 0.7;
  const slabH = 0.09;
  k.box(
    blackU,
    0,
    floorY,
    blackW,
    blackD,
    slabH,
    neroAntico,
    TG_SURF.grandAshlar,
    TG_SURF.opusSectileSquare
  );
  // Individual fitted Nero Antico slabs with bronze cramp dowels
  const slabRows = 3;
  const slabCols = 3;
  for (let r = 0; r < slabRows; r++) {
    for (let c = 0; c < slabCols; c++) {
      const su = blackU + ((r - 1) * blackW) / Math.max(1, slabRows);
      const sv = ((c - 1) * blackD) / Math.max(1, slabCols);
      k.box(
        su,
        sv,
        floorY + slabH,
        (blackW / slabRows) * 0.9,
        (blackD / slabCols) * 0.9,
        0.03,
        (r + c) % 2 === 0 ? neroAntico : neroVein,
        undefined,
        TG_SURF.opusSectileSquare,
        0,
        true
      );
    }
  }

  // 3. Upright White Luna Marble Plutei Enclosure Slabs Socketed into Grooved Travertine Sills
  const pluteiH = shrineH * 0.42;
  const wallTh = 0.16;
  for (const sv of [-1, 1] as const) {
    const pv = sv * (spanV * 0.38);
    k.box(
      spanU * 0.08,
      pv,
      floorY,
      spanU * 0.6,
      wallTh,
      pluteiH,
      carrara,
      TG_SURF.grandAshlar
    );
    k.box(
      spanU * 0.08,
      pv,
      floorY + pluteiH,
      spanU * 0.62,
      wallTh + 0.07,
      0.08,
      shade(carrara, 1.04)
    );
    // Front flanking plutei cheeks leaving central ritual sightline open
    k.box(
      spanU * 0.37,
      sv * (spanV * 0.26),
      floorY,
      wallTh,
      spanV * 0.24,
      pluteiH * 0.88,
      carrara,
      TG_SURF.grandAshlar
    );
    // Quoined travertine corner anta piers
    const pierU = spanU * 0.37;
    k.box(pierU, pv, floorY, 0.28, 0.28, pluteiH + 0.14, travertine, TG_SURF.travertineAshlar);
  }

  // 4. Archaic 6th-Century BCE Sanctuary Ensemble (U-Shaped Tufa Altar, Twin Lions, Cone Column & Cippus)
  const sanctFloorY = floorY + slabH;

  // (a) U-shaped Grotta Oscura tufa altar (Ara G–H) centered cleanly inside the sacellum canopy
  const altarU = -spanU * 0.18;
  const altarV = 0;
  const altarW = spanU * 0.25;
  const altarD = spanV * 0.42;
  const altarH = shrineH * 0.34;
  k.frustum(
    altarU,
    altarV,
    floorY,
    altarW * 1.08,
    altarD * 1.06,
    altarH * 0.36,
    altarW * 0.94,
    altarD * 0.94,
    shade(grottaTufa, 0.94),
    TG_SURF.travertineAshlar
  );
  // Rear cross-body of the U-altar
  k.box(
    altarU - altarW * 0.24,
    altarV,
    floorY + altarH * 0.36,
    altarW * 0.48,
    altarD * 0.96,
    altarH * 0.64,
    grottaTufa,
    TG_SURF.grandAshlar
  );
  // Two projecting lateral wings (antennae) carrying recumbent archaic tufa lions (Dionysius 1.87.2)
  for (const wSide of [-1, 1] as const) {
    const wingV = altarV + wSide * (altarD * 0.34);
    const wingU = altarU + altarW * 0.18;
    k.box(
      wingU,
      wingV,
      floorY + altarH * 0.36,
      altarW * 0.56,
      altarD * 0.28,
      altarH * 0.64,
      grottaTufa,
      TG_SURF.travertineAshlar
    );
    // Stylized crouching Etrusco-Archaic stone lion guardian atop each altar wing
    const lionY = floorY + altarH;
    const lionC = mix(grottaTufa, TG_ROMAN_PALETTE.gialloAntico, 0.35);
    k.box(wingU - 0.04, wingV, lionY, 0.44, 0.22, 0.18, lionC, undefined, undefined, 0, true);
    k.box(wingU + 0.14, wingV, lionY + 0.06, 0.2, 0.24, 0.22, shade(lionC, 1.04), undefined, undefined, 0, true);
    k.dome(wingU + 0.2, wingV, lionY + 0.18, 0.11, 0.13, shade(lionC, 1.06), 8, undefined, true);
  }

  // (b) Truncated conical tufa column base (Oikos pedestal) + bronze augural votive offering
  const coneU = spanU * 0.05;
  const coneV = spanV * 0.17;
  k.box(coneU, coneV, sanctFloorY, 0.58, 0.58, 0.14, peperino, TG_SURF.travertineAshlar);
  const coneH = shrineH * 0.38;
  k.cyl(
    coneU,
    coneV,
    sanctFloorY + 0.14,
    0.25,
    coneH,
    grottaTufa,
    14,
    0.18,
    TG_SURF.travertineAshlar
  );
  k.dome(
    coneU,
    coneV,
    sanctFloorY + 0.14 + coneH,
    0.15,
    0.1,
    TG_ROMAN_PALETTE.giltBronze,
    10,
    TG_SURF.metalDome,
    true
  );

  // (c) Inscribed Boustrophedon Pyramidal Tufa Cippus (CIL I² 1, c. 570–550 BCE: RECEI / SAKROS ESED)
  const cipU = spanU * 0.21;
  const cipV = spanV * 0.18;
  const cipH = shrineH * 0.36;
  k.box(cipU, cipV, sanctFloorY, 0.5, 0.5, 0.12, peperino, TG_SURF.travertineAshlar);
  k.frustum(
    cipU,
    cipV,
    sanctFloorY + 0.12,
    0.4,
    0.4,
    cipH,
    0.3,
    0.3,
    shade(grottaTufa, 0.97),
    TG_SURF.grandAshlar
  );
  // Vertical incised boustrophedon inscription channels on front & flank faces
  for (const groove of [-0.08, 0, 0.08]) {
    k.box(
      cipU + 0.18,
      cipV + groove,
      sanctFloorY + 0.18,
      0.03,
      0.035,
      cipH * 0.78,
      shade(peperino, 0.68),
      undefined,
      undefined,
      0,
      true
    );
  }

  // 5. Archaic Timber & Sagging 6-Swatch Kiln-Terracotta Sacellum Canopy over the Rear Altar (-u)
  const canU = -spanU * 0.22;
  const canW = Math.max(1.5, spanU * 0.36);
  const canD = Math.max(1.8, spanV * 0.68);
  const rearWallH = shrineH * 0.64;

  // Rear tufa ashlar sanctuary wall with corner quoins
  k.box(
    canU - canW * 0.42,
    0,
    floorY,
    0.26,
    canD,
    rearWallH,
    grottaTufa,
    TG_SURF.rusticAshlar
  );
  addCornerQuoins(k, canU - canW * 0.42, 0, floorY, 0.3, canD, rearWallH, peperino, 0.28);

  // Forward Tuscan columns supporting the archaic terracotta roof (clear of both U-altar wings)
  for (const cs of [-1, 1] as const) {
    k.col(
      canU + canW * 0.42,
      cs * (canD * 0.44),
      floorY,
      0.13,
      rearWallH,
      "tuscan",
      travertine,
      TG_ROMAN_PALETTE.pompeianRed
    );
  }
  const canEaveY = floorY + rearWallH;
  // Painted Etrusco-Italic terracotta frieze beam
  k.box(
    canU,
    0,
    canEaveY,
    canW + 0.12,
    canD + 0.12,
    0.16,
    TG_ROMAN_PALETTE.pompeianRed,
    TG_SURF.terracottaRoof
  );
  k.saggingGableRoof(
    canU,
    0,
    canEaveY + 0.16,
    canW,
    canD,
    Math.max(0.45, shrineH * 0.24),
    {
      gableWallColor: grottaTufa,
      eaveOverhang: Math.min(0.18, spanU * 0.03),
      segments: 2,
      antefixes: true,
    }
  );

  // 6. Cozy Tiny Glade Moss Cushions & Climbing Hedera Ivy
  k.mossCushions(spanU * 0.34, -spanV * 0.36, y + baseH + 0.04, 0.9, 0.45, 3, 0.24);
  k.mossCushions(-spanU * 0.32, spanV * 0.34, y + baseH + 0.04, 0.9, 0.45, 3, 0.24);
  k.climbingIvy(
    canU - canW * 0.42 - 0.13,
    -canD * 0.18,
    floorY,
    rearWallH * 0.9,
    Math.PI
  );

  return k.out;
}

// ============================================================================
// 4. VOLCANAL — Archaic Open-Air Sanctuary of Vulcan (-600..2100)
// ============================================================================

function buildVolcanal(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H, y } = ctx.p;

  const spanU = Math.max(5.4, L);
  const spanV = Math.max(3.8, W);
  const altH = Math.max(1.4, Math.min(3.4, H || 1.5));

  const cappellaccio = mix(TG_ROMAN_PALETTE.peperino, TG_ROMAN_PALETTE.silexBasalt, 0.28);
  const grottaTufa = TG_ROMAN_PALETTE.anisTufa;
  const travertine = TG_ROMAN_PALETTE.travertineWarm;
  const carrara = TG_ROMAN_PALETTE.carraraMarble;

  // 1. Living Rock-Cut Capitoline Cappellaccio Shelf & Stepped Area Volcani Terrace (y..terraceY)
  const shelf1H = altH * 0.18;
  const shelf2H = altH * 0.18;
  const terraceY = y + shelf1H + shelf2H;

  k.box(
    0,
    0,
    y,
    spanU * 0.95,
    spanV * 0.92,
    shelf1H,
    cappellaccio,
    TG_SURF.rusticAshlar,
    TG_SURF.cobbleCourt
  );
  k.box(
    -spanU * 0.05,
    0,
    y + shelf1H,
    spanU * 0.82,
    spanV * 0.84,
    shelf2H,
    mix(cappellaccio, grottaTufa, 0.48),
    TG_SURF.rusticAshlar,
    TG_SURF.travertineAshlar
  );

  // Rock-cut steps on +u descending toward the Comitium (where early Roman kings addressed the assembly)
  for (let sIdx = 0; sIdx < 3; sIdx++) {
    const run = spanU * 0.13 * (1 - sIdx * 0.26);
    k.box(
      spanU * 0.36 + (2 - sIdx) * 0.12,
      0,
      y,
      Math.max(0.28, run),
      spanV * 0.52,
      ((shelf1H + shelf2H) * (sIdx + 1)) / 3,
      shade(cappellaccio, 0.96 + sIdx * 0.03),
      TG_SURF.travertineAshlar,
      TG_SURF.marblePaving
    );
  }

  // Low archaic tufa temenos orthostate curbs along -v and +v with quoined corner piers
  const curbH = altH * 0.42;
  for (const sideV of [-1, 1] as const) {
    const cv = sideV * (spanV * 0.38);
    k.box(
      -spanU * 0.04,
      cv,
      terraceY,
      spanU * 0.72,
      0.24,
      curbH,
      grottaTufa,
      TG_SURF.rusticAshlar
    );
    const pierU = spanU * 0.32;
    k.box(pierU, cv, terraceY, 0.42, 0.42, curbH + 0.16, cappellaccio, TG_SURF.travertineAshlar);
  }
  addCornerQuoins(
    k,
    -spanU * 0.05,
    0,
    y + shelf1H,
    spanU * 0.82,
    spanV * 0.84,
    shelf2H + curbH * 0.8,
    cappellaccio,
    0.26
  );

  // 2. Open-Air Archaic Altar of Vulcan (Ara Volcani — Hourglass Cushion Moldings & Augustus' 9 BCE Plaque CIL VI 457)
  const araU = spanU * 0.06;
  const araV = -spanV * 0.14;
  const araW = Math.max(1.5, spanU * 0.26);
  const araD = Math.max(1.0, spanV * 0.26);
  const araH = altH * 0.62;

  // Lower echinus/cyma-reversa tufa base
  k.frustum(
    araU,
    araV,
    terraceY,
    araW * 1.08,
    araD * 1.08,
    araH * 0.36,
    araW * 0.86,
    araD * 0.86,
    grottaTufa,
    TG_SURF.travertineAshlar
  );
  // Stuccoed waist die with Augustus' 9 BCE marble dedicatory inscription ("VOLCANO EX STIPE", CIL VI 457)
  k.box(
    araU,
    araV,
    terraceY + araH * 0.36,
    araW * 0.86,
    araD * 0.86,
    araH * 0.32,
    TG_ROMAN_PALETTE.limewashOchre,
    TG_SURF.grandAshlar
  );
  k.box(
    araU + araW * 0.44,
    araV,
    terraceY + araH * 0.4,
    0.05,
    araD * 0.56,
    araH * 0.24,
    carrara,
    undefined,
    undefined,
    0,
    true
  );
  // Flaring upper cushion cornice table
  k.frustum(
    araU,
    araV,
    terraceY + araH * 0.68,
    araW * 0.86,
    araD * 0.86,
    araH * 0.32,
    araW * 1.06,
    araD * 1.06,
    travertine,
    TG_SURF.travertineAshlar
  );
  const araTopY = terraceY + araH;
  // Twin lateral bolster scrolls (pulvini) flanking the sacrificial fire-hearth
  for (const pvSide of [-1, 1] as const) {
    k.vault(
      araU,
      araV + pvSide * (araD * 0.42),
      araTopY,
      araW * 0.96,
      0.26,
      0.16,
      TG_ROMAN_PALETTE.pompeianRed,
      0,
      TG_SURF.terracottaRoof,
      8,
      true
    );
  }
  // Bronze sacrificial fire-pan (foculus) with warm glowing coals of Vulcan
  k.cyl(
    araU,
    araV,
    araTopY,
    Math.min(0.36, araD * 0.22),
    0.14,
    TG_ROMAN_PALETTE.agedBronze,
    12,
    Math.min(0.42, araD * 0.26),
    TG_SURF.metalDome,
    undefined,
    true
  );
  k.dome(
    araU,
    araV,
    araTopY + 0.12,
    Math.min(0.3, araD * 0.18),
    0.12,
    "#cf5e34",
    10,
    undefined,
    true
  );
  k.dome(
    araU + 0.03,
    araV - 0.02,
    araTopY + 0.17,
    Math.min(0.18, araD * 0.11),
    0.09,
    "#e39640",
    8,
    undefined,
    true
  );

  // 3. Rear Rock-Cut Capitoline Votive Niche with 6-Swatch Sagging Kiln-Terracotta Hood (-u)
  const nicheU = -spanU * 0.31;
  const nicheV = -spanV * 0.14;
  const nicheW = Math.max(1.25, spanU * 0.2);
  const nicheD = Math.max(1.35, spanV * 0.34);
  const nicheH = Math.max(1.05, altH * 0.78);

  k.box(
    nicheU - nicheW * 0.34,
    nicheV,
    terraceY,
    nicheW * 0.36,
    nicheD,
    nicheH,
    cappellaccio,
    TG_SURF.rusticAshlar
  );
  for (const ns of [-1, 1] as const) {
    k.col(
      nicheU + nicheW * 0.34,
      nicheV + ns * (nicheD * 0.38),
      terraceY,
      0.12,
      nicheH,
      "tuscan",
      grottaTufa
    );
  }
  k.box(
    nicheU,
    nicheV,
    terraceY + nicheH,
    nicheW + 0.1,
    nicheD + 0.1,
    0.14,
    grottaTufa,
    TG_SURF.travertineAshlar
  );
  k.saggingGableRoof(
    nicheU,
    nicheV,
    terraceY + nicheH + 0.14,
    nicheW,
    nicheD,
    Math.max(0.42, nicheD * 0.24),
    {
      gableWallColor: grottaTufa,
      eaveOverhang: Math.min(0.16, spanU * 0.024),
      segments: 2,
      antefixes: true,
    }
  );

  // 4. Literary Monuments of the Volcanal:
  // (a) Romulus' Gilt-Bronze Triumphal Quadriga from Cameria (Dionysius 2.50.3; Plutarch Rom. 24.3)
  const quadU = -spanU * 0.04;
  const quadV = spanV * 0.19;
  const quadScale = Math.min(0.86, Math.min(spanU * 0.13, spanV * 0.18));
  k.box(
    quadU,
    quadV,
    terraceY,
    quadScale * 1.08,
    quadScale * 1.52,
    0.34,
    cappellaccio,
    TG_SURF.travertineAshlar
  );
  k.quadriga(
    quadU,
    quadV,
    terraceY + 0.34,
    quadScale,
    0,
    TG_ROMAN_PALETTE.giltBronze
  );

  // (b) Bronze Statue of Horatius Cocles moved up from the Comitium (Aulus Gellius 4.5; Pliny NH 34.22)
  k.statue(
    spanU * 0.25,
    -spanV * 0.24,
    terraceY,
    Math.min(1.42, altH * 0.92),
    TG_ROMAN_PALETTE.agedBronze,
    false,
    true
  );

  // (c) Ancient Sacred Tree of the Volcanal older than the City (Pliny NH 16.236) in curbed rock cleft
  const treeU = -spanU * 0.3;
  const treeV = spanV * 0.22;
  k.ring(treeU, treeV, terraceY, 0.42, 0.42, 0.15, 0.26, cappellaccio, {
    seg: 12,
    surf: TG_SURF.rusticAshlar,
    detail: true,
  });
  k.cypress(treeU, treeV, terraceY + 0.08, Math.min(4.2, altH * 2.55));

  // 5. Tiny Glade Bryophyte Moss Cushions & Climbing Hedera Ivy on the Volcanic Rock Ledges
  k.mossCushions(spanU * 0.28, spanV * 0.34, y + shelf1H + 0.04, 1.1, 0.5, 4, 0.28);
  k.mossCushions(-spanU * 0.22, -spanV * 0.36, y + shelf1H + 0.04, 1.2, 0.5, 4, 0.28);
  k.climbingIvy(
    nicheU - nicheW * 0.52,
    nicheV,
    terraceY,
    nicheH * 0.88,
    Math.PI
  );

  return k.out;
}

// ============================================================================
// EXPORTED SHARD `MONUMENT_SHARD_M02`
// ============================================================================

export const MONUMENT_SHARD_M02: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a-rostra-vetera",
      title: "Rostra (Republican speakers' platform)",
      latinName: "Rostra Vetera (et Graecostasis)",
      category: "monument",
      culture: "roman",
      eraSpan: [-338, -44],
      landmarkIds: ["a-rostra-vetera"],
      dimensionsM: [22, 10, 3],
      materials: [
        "Grotta Oscura & Monteverde tufa ashlar",
        "Peperino cornice & curved Comitium steps",
        "Captured Antiate bronze warship rams (rostra)",
        "Aged oak tribunician subsellium & kiln-terracotta Graecostasis roof",
      ],
      tinyGladeDetails: [
        "Arcuate 5-bay Palikanus-type tufa facade with peperino corner quoins",
        "Six sculpted 3-blade Antiate bronze naval rams on the Forum piers",
        "Raised West Graecostasis pavilion with a continuous kiln-terracotta gable roof",
        "Columna Maenia with Twelve Tables bronze plaques, Three Sibyls & Camillus bronzes, moss & climbing ivy",
      ],
      historicalSources: [
        "Livy, Ab Urbe Condita 8.14.12 (affixing of Antium warship prows by C. Maenius, 338 BCE)",
        "Pliny the Elder, Naturalis Historia 33.19 & 34.20–24 (Aedicula Concordiae, Columna Maenia, Tria Fata)",
        "Varro, De Lingua Latina 5.155; Denarius of M. Lollius Palikanus (RRC 473/1, 45 BCE)",
        "Platner-Ashby (1929), s.v. 'Rostra', pp. 450–451; F. Coarelli, LTUR IV (1999), pp. 212–214",
        "Claridge, Rome (2010), pp. 75–83; Lanciani FUR Sheet 29",
      ],
      districtTag: "Forum Romanum",
      audit: {
        passed: true,
        auditedBy: "critic-c01",
        vertexCount: 8000,
        triangleCount: 3842,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Mesh-audited non-overlapping curved stair/coping prisms, normal-aligned ram mounts, fully supported pavilion and Maenia columns, a continuous Graecostasis roof, and strict footprint bounds.",
      },
    },
    build: buildRostraVetera,
  },
  {
    meta: {
      id: "monument:rome:a-rostra-augusti",
      title: "Rostra of Caesar and Augustus",
      latinName: "Rostra Augusti (et Rostra Iulia)",
      category: "monument",
      culture: "roman",
      eraSpan: [-42, 2100],
      landmarkIds: ["a-rostra-augusti"],
      dimensionsM: [24, 19, 3.5],
      materials: [
        "Luna (Carrara), Porta Santa & Africano polychrome marble revetment",
        "Opus testaceum brick & Grotta Oscura tufa vaulted core",
        "Actian gilt & patinated bronze warship rams (rostra)",
        "Giallo Antico & Imperial Porphyry Corinthian honorific columns",
      ],
      tinyGladeDetails: [
        "Caesar's curved 6-step travertine hemicycle stair (Porticus Curva) & Porta Santa drum",
        "Two staggered tiers of sculpted 3-blade Actian bronze naval rams between polychrome marble pilasters",
        "AD 470 Rostra Vandalica opus testaceum north wing with travertine quoins & naval prows",
        "Pentelic marble Plutei (Anaglypha Traiani), 5 Corinthian honorific columns, vaulted scrinium, moss & ivy",
      ],
      historicalSources: [
        "Cassius Dio, Roman History 43.49.1–2 (relocation of the Rostra by Julius Caesar, 44–42 BCE)",
        "Platner-Ashby (1929), s.v. 'Rostra Augusti', pp. 451–455; P. Verduchi, LTUR IV (1999), pp. 214–217",
        "Claridge, Rome (2010), pp. 83–86; Lanciani FUR Sheet 22/29; Giacomo Boni excavations (1900–1904)",
        "Vitruvius, De Architectura 5.1.1–2; Arch of Constantine Oratio/Liberalitas Frieze (AD 315)",
      ],
      districtTag: "Forum Romanum",
      audit: {
        passed: true,
        auditedBy: "critic-c01",
        vertexCount: 10117,
        triangleCount: 4905,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Mesh-audited disjoint rear hemicycle, stepped rings and solid core; non-overlapping podium/core/cornice elevations; fully supported scrinium and five column bases; aligned Actian mounts and a structurally separate Rostra Vandalica cap.",
      },
    },
    build: buildRostraAugusti,
  },
  {
    meta: {
      id: "monument:rome:a-lapis-niger",
      title: "Lapis Niger and the archaic shrine of the Comitium",
      latinName: "Lapis Niger (Sepulcrum Romuli in Comitio)",
      category: "monument",
      culture: "roman",
      eraSpan: [-570, 2100],
      landmarkIds: ["a-lapis-niger"],
      dimensionsM: [6, 4, 2],
      materials: [
        "Polished Nero Antico / Lucullan black marble slabs (Lapis Niger)",
        "Luna white marble vertical curbing orthostates (plutei)",
        "Grotta Oscura tufa U-shaped archaic altar, truncated cone & inscribed cippus",
        "Tuscan timber & 6-swatch kiln-terracotta protective sacellum canopy",
      ],
      tinyGladeDetails: [
        "Fitted gleaming black marble Lapis Niger slabs enclosed by grooved travertine sills & white marble plutei",
        "Archaic U-shaped Grotta Oscura tufa altar with twin recumbent Etruscan stone guardian lions",
        "Truncated conical tufa oikos shaft & boustrophedon-inscribed pyramidal cippus (CIL I² 1)",
        "6-swatch sagging kiln-terracotta sacellum hood with antefixes, corner quoins, moss cushions & climbing ivy",
      ],
      historicalSources: [
        "Festus, De Verborum Significatu s.v. 'Niger Lapis' (p. 177L); Dionysius of Halicarnassus 1.87.2 (twin stone lions)",
        "CIL I² 1 (Archaic Latin boustrophedon lex sacra cippus, c. 570–550 BCE); Giacomo Boni, Notizie degli Scavi (1899)",
        "Platner-Ashby (1929), s.v. 'Sepulcrum Romuli / Niger Lapis', pp. 482–484; F. Coarelli, LTUR IV (1999), pp. 295–296",
        "Claridge, Rome (2010), pp. 79–81; Lanciani FUR Sheet 29",
      ],
      districtTag: "Forum Romanum",
      audit: {
        passed: true,
        auditedBy: "critic-c01",
        vertexCount: 3551,
        triangleCount: 1719,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Centered the archaic U-shaped tufa altar symmetrically under the sacellum canopy and widened the Tuscan support columns to eliminate column-to-altar wing intersection; verified CIL I² 1 cippus & Nero Antico slab grounding.",
      },
    },
    build: buildLapisNiger,
  },
  {
    meta: {
      id: "monument:rome:a-volcanal",
      title: "Volcanal (shrine of Vulcan)",
      latinName: "Volcanal (Area Volcani)",
      category: "monument",
      culture: "roman",
      eraSpan: [-600, 2100],
      landmarkIds: ["a-volcanal"],
      dimensionsM: [8, 5, 1.5],
      materials: [
        "Rock-cut Capitoline cappellaccio & Grotta Oscura tufa ledges",
        "Ochre-stuccoed archaic hourglass Ara Volcani & painted terracotta bolsters",
        "Gilt-bronze quadriga of Romulus & aged-bronze statue of Horatius Cocles",
        "Sacred cypress & 6-swatch kiln-terracotta rock-niche votive hood",
      ],
      tinyGladeDetails: [
        "Stepped living cappellaccio rock-cut terrace & Comitium overlook stairs with tufa quoins",
        "Open-air hourglass Ara Volcani with Augustus' 9 BCE marble plaque, terracotta pulvini & glowing bronze brazier",
        "Gilt-bronze triumphal quadriga of Romulus, Horatius Cocles bronze statue & sacred curbed cypress",
        "Rear rock-cut Tuscan votive niche with 6-swatch sagging kiln-terracotta roof, moss cushions & climbing ivy",
      ],
      historicalSources: [
        "Dionysius of Halicarnassus, Roman Antiquities 2.50.2–3; Plutarch, Romulus 24.3 (Romulus' bronze quadriga)",
        "Pliny the Elder, Naturalis Historia 16.236 & 34.22; Aulus Gellius, Noctes Atticae 4.5 (Horatius Cocles statue)",
        "CIL VI 457 (Augustus' 9 BCE dedication to Volcanus); Platner-Ashby (1929), s.v. 'Volcanal', pp. 583–584",
        "F. Coarelli, LTUR V (1999), pp. 209–211; Claridge, Rome (2010), pp. 86–87; Lanciani FUR Sheet 22/29",
      ],
      districtTag: "Forum Romanum",
      audit: {
        passed: true,
        auditedBy: "critic-c01",
        vertexCount: 4279,
        triangleCount: 2035,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Re-spaced Ara Volcani, rear rock-cut votive niche, Romulus' gilt-bronze quadriga plinth, and the curbed sacred cypress so every element sits with clean clearance inside the temenos orthostate curbs.",
      },
    },
    build: buildVolcanal,
  },
];
